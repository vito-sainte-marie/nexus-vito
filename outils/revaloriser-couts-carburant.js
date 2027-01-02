#!/usr/bin/env node
'use strict';
// LOT D, option B (arbitrage du gérant, 30/12) : SCRIPT D'OPÉRATEUR de revalorisation des coûts d'achat carburant. Jamais lancé par la CI, jamais par l'application.
// Les valeurs réelles (factures, arrêtés, lettres, prix) vivent dans un fichier CSV HORS DÉPÔT que Guardian fournit : aucune valeur réelle ne figure dans le dépôt.
//
//   node outils/revaloriser-couts-carburant.js --fichier <csv> --site <site_id>                       SIMULATION (défaut) : lecture seule, rapport avant / après, rien n'est écrit
//   node outils/revaloriser-couts-carburant.js --fichier <csv> --site <site_id> --ecrire \
//        --empreinte <sha256 du fichier> --lignes <nombre de lignes de données>                        ÉCRITURE : une seule transaction, les deux valeurs retapées doivent être exactes
//   node outils/revaloriser-couts-carburant.js --retour <lot> --site <site_id> [--ecrire --empreinte <sha256 de la trace du lot> --lignes <n>]
//   node outils/revaloriser-couts-carburant.js --sql --fichier <csv> --instantane <json> --site <site_id> [--essai] [--compact]      MODE --sql : GÉNÈRE un SQL (aucune connexion), voir revaloriser-couts-carburant-sql.js et la fiche d.2 bis
//
// Connexion (écriture ou lecture réelle) : variable d'environnement NEXUS_REVALORISATION_DATABASE_URL (jamais en argument, jamais affichée, jamais dans le dépôt).
// Le module `pg` n'est PAS une dépendance du dépôt : l'adaptateur le charge à la demande ; absent, le script le dit et s'arrête. La logique ci-dessous est éprouvée contre un PORT EN MÉMOIRE.
//
// FORMAT DU CSV (séparateur « ; », première ligne = en-têtes, lignes « # » ignorées, virgule ou point décimal, dates AAAA-MM-JJ) :
//   lot ; cible ; carburant ; date ; bon_livraison_reference ; cout_5_decimales ; vente ; source ; reference_piece ; reference_tarif ; date_achat ; motif
//   cible = tarif | ligne | stock_initial
//     tarif          date = date d'effet ; cout = prix d'achat ; vente = prix de vente (reprise d'un prix de vente archivé) ; source = lettre_fournisseur (nouvelle ligne) | correction_tarif (nouvelle ligne
//                    de MÊME date d'effet, le prix de vente existant est recopié et jamais modifié) ; reference_tarif = arrêté du mois ET date de la lettre du fournisseur
//     ligne          date = date de la visite ; bon_livraison_reference = clé avec la date et le carburant (UNE seule ligne retenue, sinon tout le lot est refusé) ;
//                    source = facture ; reference_piece = la facture de la RÉCEPTION (obligatoire)
//     stock_initial  date = date du point zéro ; cout = coût de la DERNIÈRE FACTURE de ce carburant ; date_achat = date de cette facture ; reference_piece = cette facture ; source = facture. Décision du gérant (30/12, 19:58) : le stock
//                    d'avant NEXUS est valorisé EN TOTALITÉ à ce coût, comme coût confirmé ; UNE seule ligne par carburant, aucune part estimée. Motif conseillé : « décision du gérant : stock entier au prix de la dernière facture »
// Auteur enregistré : « Opérateur : Guardian ». L'ordre d'exécution ne dépend PAS de l'ordre du fichier : (1) tarifs, (2) lignes de réception, (3) stock initial.
// EXEMPLE FICTIF (aucune valeur réelle) : voir docs/conception/lot-d-exemple-fichier-fictif.csv
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const AUTEUR = 'Opérateur : Guardian';
const COLONNES = ['lot', 'cible', 'carburant', 'date', 'bon_livraison_reference', 'cout_5_decimales', 'vente', 'source', 'reference_piece', 'reference_tarif', 'date_achat', 'motif'];
const CARBURANTS = ['go', 'sp95', 'gnr'];
const SOURCES = { tarif: ['lettre_fournisseur', 'correction_tarif'], ligne: ['facture'], stock_initial: ['facture'] };
const STATUTS_EXCLUS = ['en_cours', 'annulee_doublon'];
const PARAMETRES = {
  carburant_revaloriser_ligne: ['site', 'ligne_id', 'cout', 'tarif_id', 'lot', 'auteur', 'source', 'reference_piece', 'reference_tarif', 'motif'],
  carburant_poser_tarif_lot: ['site', 'carburant', 'date_effet', 'prix_achat', 'prix_vente', 'reference_tarif', 'lot', 'auteur', 'source', 'motif', 'source_type'],
  carburant_poser_stock_initial: ['site', 'stock_ligne_id', 'cout', 'date_achat', 'reference_piece', 'lot', 'auteur', 'source', 'motif'],
};
const STATUTS_OK = ['applique', 'deja_fait', 'egal'];

class ErreurRevalorisation extends Error { constructor(code, detail) { super(code + (detail ? ' : ' + detail : '')); this.code = code; } }

// ---------- lecture du fichier ----------
const empreinte = (texte) => crypto.createHash('sha256').update(texte, 'utf8').digest('hex');
function nombre(v, colonne, ligne, erreurs, optionnel) {
  const t = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') { if (!optionnel) erreurs.push('ligne ' + ligne + ' : ' + colonne + ' obligatoire'); return null; }
  if (!/^\d+(\.\d+)?$/.test(t)) { erreurs.push('ligne ' + ligne + ' : ' + colonne + ' n\'est pas un nombre positif'); return null; }
  return Number(t);
}
function lireCsv(texte) {
  const erreurs = [], lignes = [];
  const brutes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.trim() !== '' && !x.l.trim().startsWith('#'));
  if (!brutes.length) return { lignes, erreurs: ['fichier vide'] };
  const entetes = brutes[0].l.split(';').map((c) => c.trim());
  const manquantes = COLONNES.filter((c) => entetes.indexOf(c) < 0), inconnues = entetes.filter((c) => COLONNES.indexOf(c) < 0);
  if (manquantes.length || inconnues.length) return { lignes, erreurs: ['en-têtes : manquants [' + manquantes.join(', ') + '], inconnus [' + inconnues.join(', ') + ']'] };
  brutes.slice(1).forEach(({ l, n }) => {
    const c = l.split(';').map((x) => x.trim());
    if (c.length !== entetes.length) { erreurs.push('ligne ' + n + ' : ' + c.length + ' colonnes au lieu de ' + entetes.length); return; }
    const r = {}; entetes.forEach((e, i) => { r[e] = c[i]; });
    const e0 = erreurs.length, o = { n, lot: r.lot, cible: r.cible, carburant: r.carburant, date: r.date, motif: r.motif, source: r.source };
    if (!r.lot) erreurs.push('ligne ' + n + ' : lot obligatoire');
    if (!SOURCES[r.cible]) erreurs.push('ligne ' + n + ' : cible inconnue « ' + r.cible + ' »');
    else if (SOURCES[r.cible].indexOf(r.source) < 0) erreurs.push('ligne ' + n + ' : source « ' + r.source + ' » invalide pour ' + r.cible);
    if (CARBURANTS.indexOf(r.carburant) < 0) erreurs.push('ligne ' + n + ' : carburant inconnu');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) erreurs.push('ligne ' + n + ' : date AAAA-MM-JJ obligatoire');
    if (!r.motif) erreurs.push('ligne ' + n + ' : motif obligatoire');
    o.cout = nombre(r.cout_5_decimales, 'cout_5_decimales', n, erreurs, false);
    if (o.cout != null && Math.abs(o.cout * 100000 - Math.round(o.cout * 100000)) > 1e-6) erreurs.push('ligne ' + n + ' : plus de 5 décimales');
    o.vente = nombre(r.vente, 'vente', n, erreurs, true);
    o.bon = r.bon_livraison_reference; o.referencePiece = r.reference_piece; o.referenceTarif = r.reference_tarif; o.dateAchat = r.date_achat;
    if (r.cible === 'ligne') {
      if (!r.bon_livraison_reference) erreurs.push('ligne ' + n + ' : bon_livraison_reference obligatoire pour une ligne de réception');
      if (!r.reference_piece) erreurs.push('ligne ' + n + ' : reference_piece (facture de la réception) obligatoire');
    }
    if (r.cible === 'tarif' && !r.reference_tarif) erreurs.push('ligne ' + n + ' : reference_tarif (arrêté et date de la lettre) obligatoire');
    if (r.cible === 'stock_initial') {
      if (!r.reference_piece) erreurs.push('ligne ' + n + ' : reference_piece (la dernière facture) obligatoire pour le stock initial');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date_achat)) erreurs.push('ligne ' + n + ' : date_achat obligatoire pour le stock initial');
    }
    if (erreurs.length === e0) lignes.push(o);
  });
  return { lignes, erreurs };
}

// ---------- état de la base et règles (miroir JS des fonctions SQL de la migration 20261230200000) ----------
const copie = (x) => JSON.parse(JSON.stringify(x));
const TABLES = ['audits_caisse', 'carburant_tarifs_achat', 'carburant_reception_visites', 'carburant_reception_visite_lignes', 'carburant_reception_mesures', 'carburant_stock_references', 'carburant_stock_reference_lignes', 'station_config', 'carburant_cout_revalorisations', 'carburant_releves', 'station_fermetures'];
// Applique UNE opération sur un jeu de tables (le port en mémoire et la simulation). Mêmes refus, mêmes codes que le SQL. Rend { statut, ... } ou lève ErreurRevalorisation.
function appliquerOperation(tables, nom, p, ctx) {
  const T = tables, trace = T.carburant_cout_revalorisations, obligatoires = () => { if (!String(p.lot || '').trim() || !String(p.auteur || '').trim() || !String(p.motif || '').trim()) throw new ErreurRevalorisation('lot_auteur_motif_obligatoires'); };
  const ajouter = (l) => { trace.push(Object.assign({ ligne_id: null, stock_reference_ligne_id: null, tarif_id: null, reference_tarif: null, id: 'trace-' + (++ctx.compteur), site: p.site, auteur_libelle: p.auteur, lot: p.lot, motif: p.motif, cree_le: ctx.horloge ? ctx.horloge() : '2026-12-30T00:00:00Z' }, l)); };
  if (nom === 'carburant_revaloriser_ligne') {
    if ((p.cout == null && p.source !== 'retour') || p.cout < 0) throw new ErreurRevalorisation('cout_invalide');
    obligatoires();
    if (['facture', 'retour', 'tarif'].indexOf(p.source) < 0) throw new ErreurRevalorisation('source_invalide');
    if (p.source === 'facture' && !String(p.reference_piece || '').trim()) throw new ErreurRevalorisation('reference_piece_obligatoire');
    const l = T.carburant_reception_visite_lignes.find((x) => x.id === p.ligne_id && x.site === p.site);
    if (!l) throw new ErreurRevalorisation('ligne_introuvable_pour_ce_site');
    const v = T.carburant_reception_visites.find((x) => x.id === l.visite_id && x.site === p.site);
    if (!v || STATUTS_EXCLUS.indexOf(v.statut) >= 0) throw new ErreurRevalorisation('visite_non_retenue');
    if (p.tarif_id != null && !T.carburant_tarifs_achat.some((t) => t.id === p.tarif_id && t.site === p.site && t.carburant === l.carburant)) throw new ErreurRevalorisation('tarif_hors_site_ou_carburant');
    if (trace.some((x) => x.lot === p.lot && x.cible_type === 'ligne_reception' && x.ligne_id === p.ligne_id)) return { statut: 'deja_fait', ligne_id: p.ligne_id };
    const override = p.tarif_id == null && p.cout != null;
    if (l.cout_achat_par_litre === (p.cout == null ? null : p.cout) && (l.prix_achat_source_id || null) === (p.tarif_id || null) && !!l.prix_achat_override === override) return { statut: 'egal', ligne_id: p.ligne_id };
    const avant = { cout: l.cout_achat_par_litre == null ? null : l.cout_achat_par_litre, over: !!l.prix_achat_override, src: l.prix_achat_source_id || null };
    l.cout_achat_par_litre = p.cout; l.prix_achat_source_id = p.tarif_id || null; l.prix_achat_override = override; l.prix_achat_override_motif = override ? p.motif : null; l.cout_saisi_par = p.auteur;
    ajouter({ cible_type: 'ligne_reception', ligne_id: l.id, visite_id: l.visite_id, date_visite: v.date_visite, carburant: l.carburant, cout_avant: avant.cout, cout_apres: p.cout, override_avant: avant.over, override_apres: override, source_avant_id: avant.src, source_apres_id: p.tarif_id || null, source: p.source, reference_piece: p.reference_piece || null, reference_tarif: p.reference_tarif || null });
    return { statut: 'applique', ligne_id: p.ligne_id, cout_avant: avant.cout, cout_apres: p.cout };
  }
  if (nom === 'carburant_poser_tarif_lot') {
    if (CARBURANTS.indexOf(p.carburant) < 0) throw new ErreurRevalorisation('carburant_invalide');
    if (!p.date_effet || p.prix_achat == null || p.prix_achat < 0 || (p.prix_vente != null && p.prix_vente < 0)) throw new ErreurRevalorisation('tarif_invalide');
    obligatoires();
    if (['lettre_fournisseur', 'correction_tarif', 'retour'].indexOf(p.source) < 0) throw new ErreurRevalorisation('source_invalide');
    if (p.source !== 'retour' && !String(p.reference_tarif || '').trim()) throw new ErreurRevalorisation('reference_tarif_obligatoire');
    const type = p.source_type || 'facture_fournisseur';
    if (trace.some((x) => x.lot === p.lot && x.cible_type === 'tarif_achat' && x.site === p.site && x.carburant === p.carburant && x.date_effet === p.date_effet)) return { statut: 'deja_fait', carburant: p.carburant, date_effet: p.date_effet };
    const memes = T.carburant_tarifs_achat.filter((t) => t.site === p.site && t.carburant === p.carburant && t.date_effet === p.date_effet).sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : (a.id < b.id ? 1 : -1)));
    const prec = memes[0] || null;
    if (p.source === 'lettre_fournisseur' && prec) throw new ErreurRevalorisation('tarif_existant_declarer_une_correction');
    if ((p.source === 'correction_tarif' || p.source === 'retour') && !prec) throw new ErreurRevalorisation('aucun_tarif_a_corriger');
    let vente = p.prix_vente == null ? null : p.prix_vente;
    if (p.source === 'correction_tarif') {
      if (vente == null) vente = prec.prix_vente_par_litre == null ? null : prec.prix_vente_par_litre;
      else if (prec.prix_vente_par_litre != null && prec.prix_vente_par_litre !== vente) throw new ErreurRevalorisation('prix_de_vente_existant_different');
    }
    if (['facture_fournisseur', 'bareme', 'saisie_manager', 'autre'].indexOf(type) < 0) throw new ErreurRevalorisation('source_type_invalide');
    const id = 'tarif-lot-' + (++ctx.compteur);
    T.carburant_tarifs_achat.push({ id, site: p.site, carburant: p.carburant, date_effet: p.date_effet, date_fin: null, prix_achat_par_litre: p.prix_achat, prix_vente_par_litre: vente, source_type: type, source_reference: p.source === 'retour' ? (String(p.reference_tarif || '').trim() || prec.source_reference) : p.reference_tarif, created_at: '2026-12-30T00:00:' + String(ctx.compteur).padStart(2, '0') + 'Z' });
    ajouter({ cible_type: 'tarif_achat', tarif_id: id, carburant: p.carburant, date_effet: p.date_effet, cout_avant: prec ? prec.prix_achat_par_litre : null, cout_apres: p.prix_achat, vente_avant: prec ? prec.prix_vente_par_litre : null, vente_apres: vente, source_avant_id: prec ? prec.id : null, source_apres_id: id, source: p.source, reference_tarif: p.source === 'retour' ? null : p.reference_tarif });
    return { statut: 'applique', tarif_id: id, remplace_id: prec ? prec.id : null, carburant: p.carburant, date_effet: p.date_effet };
  }
  if (nom === 'carburant_poser_stock_initial') {
    obligatoires();
    if (['facture', 'retour'].indexOf(p.source) < 0) throw new ErreurRevalorisation('source_invalide');
    if (p.source === 'facture' && (p.cout == null || p.cout < 0 || !p.date_achat)) throw new ErreurRevalorisation('stock_initial_invalide');
    if (p.source === 'facture' && !String(p.reference_piece || '').trim()) throw new ErreurRevalorisation('reference_piece_obligatoire');
    const l = T.carburant_stock_reference_lignes.find((x) => x.id === p.stock_ligne_id && x.site === p.site);
    if (!l) throw new ErreurRevalorisation('ligne_point_zero_introuvable_pour_ce_site');
    if (trace.some((x) => x.lot === p.lot && x.cible_type === 'stock_initial' && x.stock_reference_ligne_id === p.stock_ligne_id)) return { statut: 'deja_fait', stock_reference_ligne_id: p.stock_ligne_id };
    const nv = (x) => (x == null || x === '' ? null : x), ref = nv(p.reference_piece);
    if (nv(l.cout_initial_par_litre) === nv(p.cout) && nv(l.cout_initial_date) === nv(p.date_achat) && nv(l.cout_initial_reference_piece) === ref) return { statut: 'egal', stock_reference_ligne_id: p.stock_ligne_id };
    const avant = { cout: nv(l.cout_initial_par_litre), detail: { date: nv(l.cout_initial_date), reference_piece: nv(l.cout_initial_reference_piece), stock_reel: l.stock_reel } };
    l.cout_initial_par_litre = nv(p.cout); l.cout_initial_date = nv(p.date_achat); l.cout_initial_reference_piece = ref;
    ajouter({ cible_type: 'stock_initial', stock_reference_ligne_id: l.id, carburant: l.carburant, cout_avant: avant.cout, cout_apres: nv(p.cout), detail_avant: avant.detail, detail_apres: { date: nv(p.date_achat), reference_piece: ref, stock_reel: l.stock_reel }, source: p.source, reference_piece: ref });
    return { statut: 'applique', stock_reference_ligne_id: p.stock_ligne_id, cout_avant: avant.cout, cout_apres: nv(p.cout) };
  }
  throw new ErreurRevalorisation('operation_inconnue', nom);
}

// Port en mémoire : mêmes méthodes que l'adaptateur réel. transaction(fn) travaille sur une COPIE ; elle n'est adoptée que si fn réussit ET rend true pour « valider ».
function portMemoire(tablesInitiales, options) {
  let etat = copie(tablesInitiales), compteur = 0; const journal = [];
  TABLES.forEach((t) => { if (!etat[t]) etat[t] = []; });
  return {
    journal,
    etat: () => etat,
    async lireTables(site) { const e = copie(etat); Object.keys(e).forEach((t) => { if (Array.isArray(e[t]) && e[t].length && e[t][0].site !== undefined) e[t] = e[t].filter((r) => r.site === site); }); return e; },
    async transaction(fn) {
      const travail = copie(etat), ctx = { compteur, horloge: options && options.horloge };
      const tx = { async appeler(nom, p) { journal.push(nom); if (options && options.echecApres != null && journal.length > options.echecApres) throw new ErreurRevalorisation('panne_simulee'); return appliquerOperation(travail, nom, p, ctx); }, async lireTables(site) { const e = copie(travail); Object.keys(e).forEach((t) => { if (Array.isArray(e[t]) && e[t].length && e[t][0].site !== undefined) e[t] = e[t].filter((r) => r.site === site); }); return e; } };
      const valider = await fn(tx);
      if (valider === true) { etat = travail; compteur = ctx.compteur; }
      return valider === true;
    },
  };
}

// Adaptateur RÉEL (PostgreSQL). Non éprouvé ici : aucune base. Le module `pg` est chargé à la demande.
function adaptateurPg(url) {
  let pg; try { pg = require('pg'); } catch (e) { throw new ErreurRevalorisation('pg_absent', 'le module « pg » n\'est pas installé (npm install --no-save pg dans un dossier HORS dépôt)'); }
  const SITE_COL = { audits_caisse: 'site', carburant_tarifs_achat: 'site', carburant_reception_visites: 'site', carburant_reception_visite_lignes: 'site', carburant_stock_references: 'site', carburant_stock_reference_lignes: 'site', station_config: 'site', carburant_cout_revalorisations: 'site', carburant_releves: 'site', station_fermetures: 'site' };   // station_fermetures : lue par le rapport (jours de fermeture déclarée), jamais écrite ; carburant_releves : lue par le rapport (instantané du coût des ventes), jamais écrite
  async function lire(client, site) {
    const out = {};
    for (const t of Object.keys(SITE_COL)) out[t] = (await client.query('select * from public.' + t + ' where ' + SITE_COL[t] + ' = $1', [site])).rows;
    const ids = out.carburant_reception_visites.map((v) => v.id);
    out.carburant_reception_mesures = ids.length ? (await client.query('select * from public.carburant_reception_mesures where visite_id = any($1::uuid[])', [ids])).rows : [];
    return out;
  }
  return {
    async lireTables(site) { const c = new pg.Client({ connectionString: url }); await c.connect(); try { await c.query('begin read only'); const r = await lire(c, site); await c.query('rollback'); return r; } finally { await c.end(); } },
    async transaction(fn) {
      const c = new pg.Client({ connectionString: url }); await c.connect();
      try {
        await c.query('begin');
        const tx = {
          async appeler(nom, p) { const cles = PARAMETRES[nom]; const r = await c.query('select public.' + nom + '(' + cles.map((_, i) => '$' + (i + 1)).join(', ') + ') as r', cles.map((k) => (p[k] === undefined ? null : p[k]))); return r.rows[0].r; },
          lireTables: (site) => lire(c, site),
        };
        const valider = await fn(tx);
        await c.query(valider === true ? 'commit' : 'rollback');
        return valider === true;
      } catch (e) { try { await c.query('rollback'); } catch (_) { /* déjà fermée */ } throw e; } finally { await c.end(); }
    },
  };
}

// ---------- résolution des clés et plan ----------
function lignesRetenues(T, site) {
  const visites = {}; T.carburant_reception_visites.forEach((v) => { if (v.site === site && STATUTS_EXCLUS.indexOf(v.statut) < 0) visites[v.id] = v; });
  return T.carburant_reception_visite_lignes.filter((l) => l.site === site && visites[l.visite_id]).map((l) => ({ ligne: l, visite: visites[l.visite_id] }));
}
// Rend { operations, erreurs }. Une clé qui ne désigne pas exactement UNE ligne retenue refuse TOUT le lot (aucune écriture partielle).
function planifier(T, site, lignes) {
  const erreurs = [], tarifs = [], reception = [], stocks = [];
  const retenues = lignesRetenues(T, site);
  lignes.forEach((r) => {
    if (r.cible === 'tarif') tarifs.push({ type: 'tarif', csv: r });
    else if (r.cible === 'ligne') {
      const trouvees = retenues.filter((x) => x.visite.date_visite === r.date && x.ligne.carburant === r.carburant && x.visite.bon_livraison_reference === r.bon);
      if (trouvees.length !== 1) erreurs.push('ligne ' + r.n + ' : la clé (' + r.date + ', ' + r.carburant + ', bon de livraison) désigne ' + trouvees.length + ' ligne(s) retenue(s) au lieu d\'une seule');
      else reception.push({ type: 'ligne', csv: r, ligne: trouvees[0].ligne, visite: trouvees[0].visite });
    } else {
      const refs = T.carburant_stock_references.filter((x) => x.site === site && x.date === r.date).map((x) => x.id);
      const ls = T.carburant_stock_reference_lignes.filter((x) => x.site === site && refs.indexOf(x.reference_id) >= 0 && x.carburant === r.carburant);
      if (ls.length !== 1) erreurs.push('ligne ' + r.n + ' : le point zéro du ' + r.date + ' pour ' + r.carburant + ' désigne ' + ls.length + ' ligne(s) au lieu d\'une seule');
      else stocks.push({ type: 'stock_initial', csv: r, stock: ls[0] });
    }
  });
  const doublons = {}; lignes.forEach((r) => { const k = [r.lot, r.cible, r.carburant, r.date, r.bon || ''].join('|'); if (doublons[k]) erreurs.push('ligne ' + r.n + ' : même cible que la ligne ' + doublons[k]); else doublons[k] = r.n; });
  return { operations: tarifs.concat(reception, stocks), erreurs };
}
// Tarif qui s'applique à une ligne : le plus récent dont la date d'effet est antérieure ou égale à la visite (le plus récemment créé à date égale), comme le déclencheur de snapshot.
function tarifApplicable(T, site, carburant, dateVisite) {
  const c = T.carburant_tarifs_achat.filter((t) => t.site === site && t.carburant === carburant && t.date_effet <= dateVisite).sort((a, b) => (a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1 : (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : (a.id < b.id ? 1 : -1))));
  return c[0] || null;
}
async function appliquer(tx, site, plan, lecture) {
  const resultats = [];
  const appel = async (nom, p, op) => { const r = await tx.appeler(nom, p); resultats.push({ n: op.csv.n, cible: op.type, statut: r.statut }); if (STATUTS_OK.indexOf(r.statut) < 0) throw new ErreurRevalorisation('statut_inattendu', JSON.stringify(r)); };
  for (const op of plan.operations.filter((o) => o.type === 'tarif')) {
    const r = op.csv;
    await appel('carburant_poser_tarif_lot', { site, carburant: r.carburant, date_effet: r.date, prix_achat: r.cout, prix_vente: r.vente, reference_tarif: r.referenceTarif, lot: r.lot, auteur: AUTEUR, source: r.source, motif: r.motif, source_type: 'facture_fournisseur' }, op);
  }
  for (const op of plan.operations.filter((o) => o.type === 'ligne')) {
    const r = op.csv, T = await lecture(), t = tarifApplicable(T, site, r.carburant, op.visite.date_visite);
    const lie = t && Math.abs(Number(t.prix_achat_par_litre) - r.cout) < 1e-9 ? t.id : null;
    await appel('carburant_revaloriser_ligne', { site, ligne_id: op.ligne.id, cout: r.cout, tarif_id: lie, lot: r.lot, auteur: AUTEUR, source: r.source, reference_piece: r.referencePiece, reference_tarif: r.referenceTarif || null, motif: r.motif }, op);
  }
  for (const op of plan.operations.filter((o) => o.type === 'stock_initial')) {
    const r = op.csv;
    await appel('carburant_poser_stock_initial', { site, stock_ligne_id: op.stock.id, cout: r.cout, date_achat: r.dateAchat, reference_piece: r.referencePiece, lot: r.lot, auteur: AUTEUR, source: r.source, motif: r.motif }, op);
  }
  return resultats;
}

// ---------- rapport avant / après, par mois et carburant (le vrai noyau de marge, via un client de lecture en mémoire) ----------
function chargerNoyau(racine) {
  const o = require(path.join(racine, 'marge-outils-epreuves.js'));
  const { M, Q } = o.chargerMoteurEtQualification();
  const W = { NexusCarburantsQualification: Q }; const noyau = o.chargerModule(o.SRC.noyau, W);
  const donnees = o.chargerModule(o.SRC.donnees, W);
  const chargement = require(path.join(racine, 'nexus-carburant-cout-chargement.js')), I = require(path.join(racine, 'nexus-carburant-cout-instantane.js'));   // LOT 2 : le coût vient de l'instantané
  return { M, Q, noyau, donnees, chargement, I };
}
async function rapportMarge(T, site, mois, racine) {
  const { M, Q, noyau, donnees, chargement, I } = chargerNoyau(racine || path.join(__dirname, '..'));
  const { clientLecture } = require('./client-lecture-memoire.js');
  const client = clientLecture(copie(T)), lignes = [];
  for (const m of mois) {
    const [a, mm] = m.split('-').map(Number), suivant = mm === 12 ? (a + 1) + '-01-01' : a + '-' + String(mm + 1).padStart(2, '0') + '-01';
    const f = noyau.fenetres('mois', suivant), d = await donnees.chargerDonneesMarge(client, site, f);
    if (d.erreurs.length || d.tronque) { lignes.push({ mois: m, erreur: 'lecture impossible (' + d.erreurs.join(', ') + (d.tronque ? ' tronquée' : '') + ')' }); continue; }
    const inst = await chargement.chargerInstantane(client, site, { jusquAu: f.fin, moteur: M, qualification: Q, compte: { role: 'gerant', site_id: site, consultation_externe: false } });   // l'outil lit en connexion directe (aucune RLS) : compte d'opérateur du site
    if (!inst.instantane) { lignes.push({ mois: m, erreur: 'instantané illisible (' + inst.erreurs.join(', ') + ')' }); continue; }
    const r = noyau.analyserMarge({ aujourdhui: suivant, type: 'mois', quarts: d.quarts, quartsAttendus: d.quartsAttendus, tarifs: d.tarifs, instantane: inst.instantane, I, cles: M.CLES_CARBURANT, M, Q });
    if (!r.analyse) { lignes.push({ mois: m, erreur: 'période non comparable (' + (r.motifsComparaison || []).map((x) => x.code || x).join(', ') + ')' }); continue; }
    M.CLES_CARBURANT.forEach((cle) => { const a1 = r.analyse && r.analyse.parCarburant[cle] && r.analyse.parCarburant[cle].per; if (a1) lignes.push({ mois: m, carburant: cle, litres: Number(a1.V), marge: a1.marge.euros(), estimee: !!a1.estimee, litresConfirmes: Number(a1.litresConfirmes) }); });
  }
  return lignes;
}
const fmt = (x) => (x == null ? 'n/d' : x.toFixed(2).replace('.', ','));
function formaterRapport(avant, apres) {
  const out = ['mois      carburant  litres        marge avant    marge après    écart        estimée (après)  litres confirmés (après)'];
  // Rapprochement par (mois, carburant), JAMAIS par rang : un carburant sans coût avant (ou après) n'a pas de ligne de ce côté, et un rang décalé ferait comparer deux lignes qui n'ont rien à voir.
  const cle = (x) => x.mois + '|' + (x.carburant || '');
  const deAvant = {}; avant.forEach((b) => { deAvant[cle(b)] = b; });
  const vus = {};
  apres.forEach((a) => {
    const b = deAvant[cle(a)]; vus[cle(a)] = true;
    if (a.erreur || (b && b.erreur)) { out.push(a.mois + '  ' + (a.erreur || b.erreur)); return; }
    const ligne = (marge) => fmt(marge).padStart(14);
    out.push([a.mois, a.carburant.padEnd(9), String(a.litres).padStart(8), ligne(b ? b.marge : null), ligne(a.marge), (b ? fmt(a.marge - b.marge) : 'n/d').padStart(12), (a.estimee ? 'oui' : 'non').padEnd(15), a.litresConfirmes === undefined ? 'n/d' : String(a.litresConfirmes)].join('  '));   // part confirmée (origine du prix) : une cause de quantité ne l'efface pas
  });
  // une ligne qui n'existe plus après (un coût qui disparaît) reste visible
  avant.forEach((b) => { if (!b.erreur && !vus[cle(b)]) out.push([b.mois, b.carburant.padEnd(9), String(b.litres).padStart(8), fmt(b.marge).padStart(14), fmt(null).padStart(14), 'n/d'.padStart(12), 'n/d'].join('  ')); });
  return out.join('\n');
}
function moisConcernes(lignes) {
  const dates = lignes.map((l) => l.date).sort(); if (!dates.length) return [];
  const out = []; let [a, m] = dates[0].split('-').map(Number); let [fa, fm] = dates[dates.length - 1].split('-').map(Number); fm++; if (fm > 12) { fm = 1; fa++; }   // le mois SUIVANT la dernière date : un coût de fin de mois joue sur le mois d'après
  while (a < fa || (a === fa && m <= fm)) { out.push(a + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; a++; } }
  return out;
}

// ---------- exécution ----------
// options : { texte, site, ecrire, empreinteSaisie, lignesSaisies, port (lecture et écriture), racine }. Rend { ok, mode, erreurs, empreinte, nbLignes, resultats, rapport }.
async function executer(options) {
  const { texte, site, port } = options, ecrire = !!options.ecrire;
  const sortie = { ok: false, mode: ecrire ? 'ecriture' : 'simulation', erreurs: [], empreinte: empreinte(texte), nbLignes: 0, resultats: [], rapport: '' };
  if (!site) { sortie.erreurs.push('--site obligatoire'); return sortie; }
  const csv = lireCsv(texte); sortie.nbLignes = csv.lignes.length;
  if (csv.erreurs.length) { sortie.erreurs = csv.erreurs; return sortie; }
  if (!csv.lignes.length) { sortie.erreurs.push('aucune ligne de données'); return sortie; }
  if (ecrire && (options.empreinteSaisie !== sortie.empreinte || Number(options.lignesSaisies) !== csv.lignes.length)) { sortie.erreurs.push('écriture refusée : retaper l\'empreinte du fichier (' + sortie.empreinte + ') ET le nombre de lignes (' + csv.lignes.length + ')'); return sortie; }
  const T0 = await port.lireTables(site), plan = planifier(T0, site, csv.lignes);
  if (plan.erreurs.length) { sortie.erreurs = plan.erreurs; return sortie; }
  const mois = moisConcernes(csv.lignes), avant = await rapportMarge(T0, site, mois, options.racine);
  // Simulation : toujours, sur une copie en mémoire. L'écriture réelle ne part que si la simulation a réussi.
  const sim = portMemoire(T0); let simOk = false, apresSim = null;
  try { await sim.transaction(async (tx) => { sortie.resultats = await appliquer(tx, site, plan, () => tx.lireTables(site)); apresSim = await tx.lireTables(site); simOk = true; return false; }); } catch (e) { sortie.erreurs.push('simulation refusée : ' + e.message); return sortie; }
  if (!ecrire) { sortie.rapport = formaterRapport(avant, await rapportMarge(apresSim, site, mois, options.racine)); sortie.ok = simOk; return sortie; }
  let apresReel = null;
  try {
    const valide = await port.transaction(async (tx) => { sortie.resultats = await appliquer(tx, site, plan, () => tx.lireTables(site)); apresReel = await tx.lireTables(site); return true; });
    if (!valide) { sortie.erreurs.push('transaction non validée'); return sortie; }
  } catch (e) { sortie.erreurs.push('écriture annulée (rien n\'est resté) : ' + e.message); sortie.resultats = []; return sortie; }
  sortie.rapport = formaterRapport(avant, await rapportMarge(apresReel, site, mois, options.racine)); sortie.ok = true; return sortie;
}

// Retour d'un lot : rejoue la trace À L'ENVERS (stock initial, lignes, tarifs), sous un lot « retour-<lot> ». Un tarif NEUF (sans prédécesseur) ne se retire pas : il est rendu en « restent ».
function operationsDeRetour(T, site, lot) {
  const lignes = T.carburant_cout_revalorisations.filter((t) => t.site === site && t.lot === lot);
  const ops = [], restent = [], lotRetour = 'retour-' + lot;
  const tarif = (id) => T.carburant_tarifs_achat.find((t) => t.id === id) || null;
  const rang = (t) => ({ stock_initial: 0, ligne_reception: 1, tarif_achat: 2 }[t.cible_type]);
  lignes.sort((a, b) => rang(a) - rang(b)).forEach((t) => {
    const motif = 'Retour du lot ' + lot;
    if (t.cible_type === 'ligne_reception') ops.push({ nom: 'carburant_revaloriser_ligne', p: { site, ligne_id: t.ligne_id, cout: t.cout_avant, tarif_id: t.override_avant ? null : t.source_avant_id, lot: lotRetour, auteur: AUTEUR, source: 'retour', reference_piece: null, reference_tarif: null, motif } });
    else if (t.cible_type === 'stock_initial') { const d = t.detail_avant || {}; ops.push({ nom: 'carburant_poser_stock_initial', p: { site, stock_ligne_id: t.stock_reference_ligne_id, cout: t.cout_avant, date_achat: d.date || null, reference_piece: d.reference_piece || null, lot: lotRetour, auteur: AUTEUR, source: 'retour', motif } }); }
    else if (t.cible_type === 'tarif_achat') {
      const prec = t.source_avant_id && tarif(t.source_avant_id);
      if (!prec) restent.push('tarif neuf du ' + t.date_effet + ' (' + t.carburant + ') : aucun tarif d\'avant à rétablir, le retirer exige une décision (jamais une suppression)');
      else ops.push({ nom: 'carburant_poser_tarif_lot', p: { site, carburant: t.carburant, date_effet: t.date_effet, prix_achat: t.cout_avant, prix_vente: t.vente_avant, reference_tarif: prec.source_reference, lot: lotRetour, auteur: AUTEUR, source: 'retour', motif, source_type: prec.source_type } });
    }
  });
  return { ops, restent, lotRetour };
}
async function executerRetour(options) {
  const { lot, site, port } = options, ecrire = !!options.ecrire;
  const sortie = { ok: false, mode: ecrire ? 'ecriture' : 'simulation', erreurs: [], restent: [], resultats: [], empreinte: null, nbLignes: 0 };
  if (!site || !lot) { sortie.erreurs.push('--site et --retour obligatoires'); return sortie; }
  const T0 = await port.lireTables(site), r = operationsDeRetour(T0, site, lot);
  sortie.restent = r.restent; sortie.nbLignes = r.ops.length;
  sortie.empreinte = empreinte(JSON.stringify(T0.carburant_cout_revalorisations.filter((t) => t.site === site && t.lot === lot).map((t) => t.id).sort()));
  if (!r.ops.length && !r.restent.length) { sortie.erreurs.push('aucune trace pour le lot « ' + lot + ' » sur ce site'); return sortie; }
  if (ecrire && (options.empreinteSaisie !== sortie.empreinte || Number(options.lignesSaisies) !== r.ops.length)) { sortie.erreurs.push('écriture refusée : retaper l\'empreinte (' + sortie.empreinte + ') ET le nombre d\'opérations (' + r.ops.length + ')'); return sortie; }
  const jouer = (tx) => (async () => { for (const o of r.ops) { const x = await tx.appeler(o.nom, o.p); sortie.resultats.push({ nom: o.nom, statut: x.statut }); if (STATUTS_OK.indexOf(x.statut) < 0) throw new ErreurRevalorisation('statut_inattendu', JSON.stringify(x)); } })();
  const sim = portMemoire(T0);
  try { await sim.transaction(async (tx) => { await jouer(tx); return false; }); } catch (e) { sortie.erreurs.push('simulation refusée : ' + e.message); sortie.resultats = []; return sortie; }
  if (!ecrire) { sortie.ok = true; return sortie; }
  sortie.resultats = [];
  try { await port.transaction(async (tx) => { await jouer(tx); return true; }); } catch (e) { sortie.erreurs.push('écriture annulée (rien n\'est resté) : ' + e.message); sortie.resultats = []; return sortie; }
  sortie.ok = true; return sortie;
}

// ---------- ligne de commande ----------
function lireArgs(argv) {
  const a = { ecrire: false }; for (let i = 0; i < argv.length; i++) { const k = argv[i]; if (k === '--ecrire') a.ecrire = true; else if (k === '--sql') a.sql = true; else if (k === '--essai') a.essai = true; else if (k === '--compact') a.compact = true; else if (['--fichier', '--site', '--empreinte', '--lignes', '--retour', '--instantane'].indexOf(k) >= 0) a[k.slice(2)] = argv[++i]; else throw new ErreurRevalorisation('option_inconnue', k); }
  return a;
}
async function main(argv, env, io) {
  const sortie = io || { log: (s) => console.log(s), err: (s) => console.error(s) };
  let a; try { a = lireArgs(argv); } catch (e) { sortie.err(e.message); return 2; }
  if (!a.fichier && !a.retour) { sortie.err('usage : --fichier <csv> --site <id> [--ecrire --empreinte <sha256> --lignes <n>] | --retour <lot> --site <id> [...]'); return 2; }
  if (a.fichier && a.retour) { sortie.err('--fichier et --retour s\'excluent'); return 2; }
  if (a.fichier && path.resolve(a.fichier).startsWith(path.resolve(path.join(__dirname, '..')) + path.sep)) { sortie.err('le fichier CSV doit rester HORS du dépôt'); return 2; }
  if (a.sql) return require('./revaloriser-couts-carburant-sql.js').mainSql(a, io);   // mode --sql : AUCUNE connexion, lecture de fichiers seulement
  if (a.essai || a.instantane || a.compact) { sortie.err('--essai, --instantane et --compact n\'existent qu\'avec --sql'); return 2; }
  const url = env.NEXUS_REVALORISATION_DATABASE_URL;
  if (!url) { sortie.err('NEXUS_REVALORISATION_DATABASE_URL absente (jamais en argument, jamais dans le dépôt)'); return 2; }
  let port; try { port = adaptateurPg(url); } catch (e) { sortie.err(e.message); return 2; }
  const r = a.retour
    ? await executerRetour({ lot: a.retour, site: a.site, ecrire: a.ecrire, empreinteSaisie: a.empreinte, lignesSaisies: a.lignes, port })
    : await executer({ texte: fs.readFileSync(a.fichier, 'utf8'), site: a.site, ecrire: a.ecrire, empreinteSaisie: a.empreinte, lignesSaisies: a.lignes, port });
  sortie.log('mode : ' + r.mode + (r.empreinte ? ' ; empreinte : ' + r.empreinte : '') + ' ; lignes : ' + r.nbLignes);
  if (r.rapport) sortie.log(r.rapport);
  (r.restent || []).forEach((x) => sortie.log('RESTE : ' + x));
  if (!r.ok) { r.erreurs.forEach((e) => sortie.err('ERREUR : ' + e)); return 1; }
  sortie.log(r.mode === 'simulation' ? 'SIMULATION réussie : rien n\'a été écrit.' : 'ÉCRITURE validée.');
  return 0;
}
module.exports = { AUTEUR, COLONNES, PARAMETRES, ErreurRevalorisation, empreinte, lireCsv, appliquerOperation, portMemoire, adaptateurPg, planifier, tarifApplicable, rapportMarge, formaterRapport, moisConcernes, executer, operationsDeRetour, executerRetour, appliquer, STATUTS_OK_EXPORT: STATUTS_OK, lireArgs, main };
if (require.main === module) main(process.argv.slice(2), process.env).then((c) => process.exit(c), (e) => { console.error('ERREUR : ' + e.message); process.exit(1); });
