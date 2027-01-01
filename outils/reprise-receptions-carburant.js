#!/usr/bin/env node
'use strict';
// REPRISE-RECEPTIONS-CARBURANT : OUTIL D'OPÉRATEUR qui GÉNÈRE un SQL de reprise de réceptions carburant jamais saisies (visites « regularisation »).
// Il n'a AUCUNE connexion à une base : il lit un CSV privé, vérifie, puis imprime un SQL (et un plan en clair). Guardian lit ce SQL, l'exécute sur Test,
// puis sur Production seulement sur GO écrit du gérant. Jamais lancé par la CI, jamais par l'application. Aucune migration, aucun droit, aucun moteur touché.
//
//   node outils/reprise-receptions-carburant.js --fichier <csv hors dépôt> --site <site_id> --motif <texte> --par <uuid employé> --par-nom <nom affiché> [options]
//        --essai             le PLAN EN CLAIR puis le SQL, sur la sortie standard. Rien n'est exécuté (comme le mode par défaut).
//        (défaut)            le SQL seul sur la sortie standard, le plan sur la sortie d'erreur. Rien n'est exécuté ni écrit : rediriger la sortie vers un fichier HORS dépôt.
//        --retour            le SQL de RETOUR ARRIÈRE des mêmes bons (statut annulee_doublon : la visite et sa trace restent en base, rien n'est supprimé).
//        --quantite-mesuree absente|egale-bl   voir la procédure : « absente » (défaut) est ce que l'écran pose sans jaugeage ; « egale-bl » pose les litres du bon,
//                                              ce qui fait entrer la livraison dans le coût moyen de la marge, MAIS déclare une quantité mesurée que personne n'a mesurée.
//        --identite-service  déclare le rôle service_role pour la transaction (set_config), seule façon de passer la garde de régularisation en connexion directe. Jamais par défaut.
//        --rattacher-reference --visite <uuid>   MODE À PART : pose la référence d'un bon sur UNE visite existante sans référence (UN SEUL UPDATE, gardes, contrôles avant et après, --retour pour l'annuler). Voir la procédure.
//        --serie <texte>     facultatif : change la clé d'idempotence pour refaire volontairement une reprise annulée (jamais par défaut).
//
// FORMAT DU CSV (séparateur « ; », première ligne = en-têtes, lignes « # » ignorées, virgule ou point décimal, date AAAA-MM-JJ) :
//   date;bl;facture;go_l;sp95_l;commentaire
//   go_l et sp95_l = litres NETS du bon (un avoir réduit les litres : l'outil ne calcule rien). Vide ou 0 = ce carburant n'est pas sur le bon.
//   commentaire = NOTE LIBRE du bon, écrite dans regularisation_motif (motif du lot + « : » + note), visible dans « Relevé de réception » de Pilotage. Vide = rien d'ajouté. 500 caractères au plus.
//   facture ne va PAS en base (aucune colonne ne la porte) : elle figure seulement dans le plan et en commentaire du SQL, pour la revalorisation. Les litres sont ceux fournis : l'outil ne calcule aucun écart.
// Procédure complète : docs/deploiement/procedure-reprise-receptions-carburant.md. Exemple fictif : outils/exemple-reprise-receptions-fictif.csv.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NOTE_MAX = 500;   // limite de l'OUTIL (la colonne est un text sans longueur maximale) : une note plus longue est refusée, jamais tronquée
// Note libre par bon : colonne « commentaire » du CSV, ajoutée au motif du bon (colonne regularisation_motif, affichée dans « Relevé de réception » de Pilotage). Vide = motif seul.
// Avec --quantite-mesuree egale-bl, la mention ci-dessous est ajoutée AUTOMATIQUEMENT à la note de chaque visite : la quantité mesurée posée est celle du bon, personne ne l'a mesurée.
const MENTION_BON_NON_MESURE = 'quantité du bon, non mesurée à la livraison';
function motifDuBon(motif, note, egaleBl) {
  const m = String(motif).trim(), n = String(note == null ? '' : note).trim();
  const note2 = [n, egaleBl ? MENTION_BON_NON_MESURE : ''].filter(Boolean).join(' ; ');
  return note2 ? m + ' : ' + note2 : m;
}
const COLONNES = ['date', 'bl', 'facture', 'go_l', 'sp95_l', 'commentaire'];
const CARBURANTS = [['go', 'go_l'], ['sp95', 'sp95_l']];
const LITRES_MAX = 100000;
const QUANTITES_MESUREES = ['absente', 'egale-bl'];
// Espace de noms FIXE de la clé d'idempotence (UUID v5). Ne jamais le changer : la clé d'un bon repris en dépend.
const ESPACE_CLE = '6f0c2b8e-3a41-5d7e-9b52-1c4a8e6f7d30';
const SITE_FORME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_FORME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CARACTERES_REFUSES = /[\u0000-\u001f\u007f]/;

class ErreurReprise extends Error { constructor(code, detail) { super(code + (detail ? ' : ' + detail : '')); this.code = code; } }

// ---------- clé d'idempotence déterministe (UUID v5 : site + référence du bon) ----------
const normaliserBl = (bl) => String(bl == null ? '' : bl).trim().replace(/\s+/g, ' ').toUpperCase();
function uuidV5(espace, nom) {
  const octets = Buffer.from(espace.replace(/-/g, ''), 'hex');
  const h = crypto.createHash('sha1').update(Buffer.concat([octets, Buffer.from(nom, 'utf8')])).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20, 32)].join('-');
}
function cleIdempotence(site, bl, serie) { return uuidV5(ESPACE_CLE, ['reprise-receptions-carburant', site, normaliserBl(bl), serie || ''].join('|')); }

// ---------- lecture et validation du CSV ----------
const empreinte = (texte) => crypto.createHash('sha256').update(texte, 'utf8').digest('hex');
function dateValide(t) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(t + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
}
function litres(v, colonne, n, erreurs) {
  const t = String(v == null ? '' : v).trim().replace(/[\s\u00a0\u202f]/g, '');
  if (t === '') return null;
  if (/^-/.test(t)) { erreurs.push('ligne ' + n + ' : ' + colonne + ' est négatif (litres NETS attendus, jamais négatifs)'); return undefined; }
  if (!/^\d+([.,]\d{1,3})?$/.test(t)) { erreurs.push('ligne ' + n + ' : ' + colonne + ' n\'est pas un nombre de litres (chiffres, virgule ou point, trois décimales au plus)'); return undefined; }
  const x = Number(t.replace(',', '.'));
  if (x > LITRES_MAX) { erreurs.push('ligne ' + n + ' : ' + colonne + ' dépasse ' + LITRES_MAX + ' L (erreur de saisie probable)'); return undefined; }
  return x === 0 ? null : x;
}
// Rend { bons, erreurs, empreinte, nbLignes }. Une seule erreur refuse TOUT le fichier : aucune reprise partielle.
function lireCsv(texte, options) {
  const maintenant = (options && options.maintenant) || new Date();
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  const erreurs = [], bons = [];
  const brutes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.trim() !== '' && !x.l.trim().startsWith('#'));
  const sortie = { bons, erreurs, empreinte: empreinte(String(texte)), nbLignes: Math.max(0, brutes.length - 1) };
  if (!brutes.length) { erreurs.push('fichier vide'); return sortie; }
  const entetes = brutes[0].l.split(';').map((c) => c.trim());
  const manquantes = COLONNES.filter((c) => entetes.indexOf(c) < 0), inconnues = entetes.filter((c) => COLONNES.indexOf(c) < 0);
  if (manquantes.length || inconnues.length || entetes.length !== COLONNES.length) { erreurs.push('en-têtes attendus : ' + COLONNES.join(';') + ' (manquants [' + manquantes.join(', ') + '], inconnus [' + inconnues.join(', ') + '])'); return sortie; }
  if (brutes.length === 1) { erreurs.push('aucune ligne de données'); return sortie; }
  const vus = {};
  brutes.slice(1).forEach(({ l, n }) => {
    if (CARACTERES_REFUSES.test(l)) { erreurs.push('ligne ' + n + ' : caractère de contrôle refusé'); return; }
    const c = l.split(';').map((x) => x.trim());
    if (c.length !== entetes.length) { erreurs.push('ligne ' + n + ' : ' + c.length + ' colonnes au lieu de ' + entetes.length + ' (CSV mal formé)'); return; }
    const r = {}; entetes.forEach((e, i) => { r[e] = c[i]; });
    const e0 = erreurs.length;
    if (!dateValide(r.date)) erreurs.push('ligne ' + n + ' : date invalide « ' + r.date + ' » (AAAA-MM-JJ, jour du calendrier)');
    else if (r.date > aujourdhui) erreurs.push('ligne ' + n + ' : date dans le futur');
    const noteMax = NOTE_MAX - (options && options.egaleBl ? MENTION_BON_NON_MESURE.length + 3 : 0);
    if (r.commentaire && r.commentaire.length > noteMax) erreurs.push('ligne ' + n + ' : la note (commentaire) dépasse ' + noteMax + ' caractères (refusée, jamais tronquée' + (options && options.egaleBl ? ' ; la mention automatique « ' + MENTION_BON_NON_MESURE + ' » est comprise dans les ' + NOTE_MAX : '') + ')');
    if (!r.bl) erreurs.push('ligne ' + n + ' : référence du bon (bl) obligatoire');
    const lit = {};
    CARBURANTS.forEach(([cle, colonne]) => { lit[cle] = litres(r[colonne], colonne, n, erreurs); });
    if (CARBURANTS.every(([cle]) => lit[cle] === null)) erreurs.push('ligne ' + n + ' : bon vide (aucun litre ni en go_l ni en sp95_l)');
    if (r.bl) {
      const k = normaliserBl(r.bl);
      if (vus[k]) erreurs.push('ligne ' + n + ' : le bon est déjà sur la ligne ' + vus[k] + ' (deux lignes de même bon)'); else vus[k] = n;
    }
    if (erreurs.length === e0) bons.push({ n, date: r.date, bl: r.bl.replace(/\s+/g, ' '), facture: r.facture, commentaire: r.commentaire, litres: { go: lit.go, sp95: lit.sp95 } });
  });
  // Deux bons du même jour avec les mêmes litres : le lecteur de commande les prendrait pour un doublon et refuserait de les sommer. Alerte, pas un refus.
  const alertes = [], empreintes = {};
  bons.forEach((b) => { const k = b.date + '#' + CARBURANTS.filter(([c]) => b.litres[c] != null).map(([c]) => c + ':' + b.litres[c]).join('|'); (empreintes[k] = empreintes[k] || []).push(b); });
  Object.keys(empreintes).forEach((k) => { if (empreintes[k].length > 1) alertes.push('lignes ' + empreintes[k].map((b) => b.n).join(', ') + ' : même date et mêmes litres, le lecteur de commande les lirait comme un doublon et ne les sommerait pas'); });
  sortie.alertes = alertes;
  return sortie;
}

// ---------- paramètres ----------
function validerParametres(p) {
  const erreurs = [];
  if (!p.site) erreurs.push('site obligatoire (--site) : aucune reprise sans site vérifié');
  else if (!SITE_FORME.test(p.site)) erreurs.push('site invalide « ' + p.site + ' » (minuscules, chiffres et tirets)');
  if (!p.motif || !String(p.motif).trim()) erreurs.push('motif de régularisation obligatoire (--motif)');
  else if (CARACTERES_REFUSES.test(p.motif)) erreurs.push('motif : caractère de contrôle refusé');
  if (!p.par) erreurs.push('identifiant de l\'employé qui régularise obligatoire (--par, uuid)');
  else if (!UUID_FORME.test(String(p.par).toLowerCase())) erreurs.push('--par n\'est pas un uuid');
  if (!p.parNom || !String(p.parNom).trim()) erreurs.push('nom affiché de l\'employé qui régularise obligatoire (--par-nom)');
  else if (CARACTERES_REFUSES.test(p.parNom)) erreurs.push('--par-nom : caractère de contrôle refusé');
  if (p.quantiteMesuree && QUANTITES_MESUREES.indexOf(p.quantiteMesuree) < 0) erreurs.push('--quantite-mesuree : « absente » ou « egale-bl »');
  if (p.serie != null && (CARACTERES_REFUSES.test(p.serie) || String(p.serie).length > 40)) erreurs.push('--serie invalide');
  return erreurs;
}

// ---------- ce que l'écran poserait : mêmes champs, même ordre que NEXUS-Carburant-Reception-v1.html (soumettreVisite, mode régularisation) ----------
// Les valeurs qu'une réception sans jaugeage ni heure ne peut pas porter sont NULL, jamais inventées (voir la procédure, section « Forme exacte »).
const SQL_MAINTENANT = Object.freeze({ sql: 'now()' });
function construireReprise(bons, p) {
  const quantiteMesuree = p.quantiteMesuree || 'absente';
  return bons.map((b) => {
    const carburants = CARBURANTS.map(([c]) => c).filter((c) => b.litres[c] != null);
    const cle = cleIdempotence(p.site, b.bl, p.serie);
    const visite = {
      site: p.site,
      date_visite: b.date,
      heure_debut: null,
      heure_fin: null,
      transporteur: null,
      chauffeur: null,
      immatriculation: null,
      bon_livraison_reference: b.bl,
      employe_id: String(p.par).toLowerCase(),
      nombre_compartiments: carburants.length,
      statut: 'terminee',
      idempotency_key: cle,
      mode_saisie: 'regularisation',
      regularisation_motif: motifDuBon(p.motif, b.commentaire, p.quantiteMesuree === 'egale-bl'),
      regularisation_par: String(p.par).toLowerCase(),
      regularisation_par_nom: String(p.parNom).trim(),
      regularisation_le: SQL_MAINTENANT,
      controle_terrain_par: null,
      justificatif_url: null,
    };
    const lignes = carburants.map((c) => ({
      carburant: c,
      quantite_bl_l: b.litres[c],
      quantite_compartiments_l: b.litres[c],
      quantite_mesuree_l: quantiteMesuree === 'egale-bl' ? b.litres[c] : null,
      delta_l: null,
      delta_ratio: null,
      statut: 'a_completer',
    }));
    const compartiments = carburants.map((c, i) => ({
      numero: i + 1,
      carburant: c,
      quantite_declaree_l: b.litres[c],
      cuve_destination_id: null,
      statut: 'receptionne',
      motif_non_receptionne: null,
      receptionne_le: null,
    }));
    return { bon: b, visite, lignes, compartiments, mesures: [], anomalies: [] };
  });
}

// ---------- rendu SQL ----------
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const COLONNES_UUID = ['employe_id', 'regularisation_par', 'idempotency_key'];
function lit(v, colonne) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'object' && v.sql) return v.sql;
  if (typeof v === 'number') return String(v);
  if (COLONNES_UUID.indexOf(colonne) >= 0) return q(v) + '::uuid';
  return q(v);
}
const commentaire = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
function ensembleCles(reprise) { return reprise.map((r) => q(r.visite.idempotency_key) + '::uuid').join(', '); }
function totauxParCarburant(reprise) {
  const t = { go: 0, sp95: 0 };
  reprise.forEach((r) => r.lignes.forEach((l) => { t[l.carburant] = Math.round((t[l.carburant] + l.quantite_bl_l) * 1000) / 1000; }));
  return t;
}

function controlesAvant(reprise, p) {
  const S = q(p.site), jours = Array.from(new Set(reprise.map((r) => r.visite.date_visite))).map(q).join(', ');
  const refs = reprise.map((r) => q(normaliserBl(r.visite.bon_livraison_reference))).join(', ');
  return [
    '-- CONTRÔLES AVANT (lecture seule). 1 : ces références existent-elles déjà sur le site ? Attendu : AUCUNE ligne.',
    'select id, date_visite, bon_livraison_reference, statut, mode_saisie from public.carburant_reception_visites',
    '  where site = ' + S + ' and upper(btrim(bon_livraison_reference)) in (' + refs + ') order by date_visite;',
    '-- 2 : visites déjà présentes aux mêmes dates (mêmes litres le même jour = doublon pour le lecteur de commande). À lire à l\'œil.',
    'select v.id, v.date_visite, v.bon_livraison_reference, v.statut, v.mode_saisie, l.carburant, l.quantite_bl_l from public.carburant_reception_visites v',
    '  left join public.carburant_reception_visite_lignes l on l.visite_id = v.id where v.site = ' + S + ' and v.date_visite in (' + jours + ') order by v.date_visite, v.created_at;',
    '-- 3 : les clés d\'idempotence de cette reprise existent-elles déjà ? Attendu : AUCUNE ligne.',
    'select id, bon_livraison_reference, statut from public.carburant_reception_visites where idempotency_key in (' + ensembleCles(reprise) + ');',
    '-- 4 : tarifs d\'achat déjà posés (le déclencheur en copiera un sur chaque ligne dont le coût est vide ; sans tarif à la date, le coût reste vide).',
    'select carburant, date_effet, prix_achat_par_litre, source_type from public.carburant_tarifs_achat where site = ' + S + ' order by carburant, date_effet;',
    '-- 5 : commandes encore ouvertes (cette reprise ne les ferme pas : le rapprochement commande / réception est un geste de l\'écran).',
    'select id, carburants, livraison_prevue_le, statut from public.carburant_commandes where site = ' + S + ' and statut in (\'validee\', \'modifiee\', \'confirmee_fournisseur\', \'hors_nexus\') order by livraison_prevue_le;',
  ];
}

function genererSql(reprise, p, meta) {
  const S = q(p.site), N = reprise.length, tot = totauxParCarburant(reprise), nbLignes = reprise.reduce((s, r) => s + r.lignes.length, 0);
  const sql = [];
  sql.push('-- REPRISE-RECEPTIONS-CARBURANT : SQL GÉNÉRÉ (outils/reprise-receptions-carburant.js). Aucune valeur ne vient du dépôt. À LIRE avant d\'exécuter.');
  sql.push('-- site : ' + p.site + ' ; bons : ' + N + ' ; lignes : ' + nbLignes + ' ; litres go : ' + tot.go + ' ; litres sp95 : ' + tot.sp95 + ' ; --quantite-mesuree : ' + (p.quantiteMesuree || 'absente'));
  sql.push('-- empreinte sha256 du CSV : ' + meta.empreinte + ' (' + meta.nbLignes + ' lignes de données). Exécuter Test d\'abord ; Production seulement sur GO écrit du gérant.');
  sql.push('-- Exécution : une seule connexion, ce fichier entier. S\'il échoue, la transaction est annulée (ROLLBACK) et rien ne reste. Ne JAMAIS en exécuter une partie seule.');
  sql.push(p.identiteService
    ? '-- Rôle : --identite-service demandée. La garde de régularisation (migration 20260919103000) exempte service_role ; la ligne set_config ci-dessous déclare ce rôle pour la transaction (usage des scripts de recette, voir la migration).'
    : '-- Rôle : sans --identite-service, la garde de régularisation (migration 20260919103000) REFUSE toute connexion qui n\'est pas service_role ni un manager / gérant connecté (erreur 42501, transaction annulée). Régénérer avec --identite-service si Guardian l\'exécute en direct.');
  reprise.forEach((r) => sql.push('-- bon ligne ' + r.bon.n + ' : ' + r.visite.date_visite + ' ; ' + r.visite.bon_livraison_reference + (r.bon.facture ? ' ; facture ' + commentaire(r.bon.facture) : '') + (r.bon.commentaire ? ' ; ' + commentaire(r.bon.commentaire) : '')));
  sql.push('');
  controlesAvant(reprise, p).forEach((l) => sql.push(l));
  sql.push('');
  sql.push('begin;');
  sql.push('set local lock_timeout = \'3s\';');
  if (p.identiteService) sql.push('select set_config(\'request.jwt.claims\', \'{"role":"service_role"}\', true);');
  sql.push('');
  sql.push('-- GARDE : site connu, employé connu, aucune référence déjà saisie sur ce site, aucune clé déjà posée. Une seule exception annule TOUT (le COMMIT final devient un ROLLBACK).');
  sql.push('do $garde$');
  sql.push('declare r record;');
  sql.push('begin');
  sql.push('  if not exists (select 1 from public.sites where site_id = ' + S + ') then raise exception \'reprise_receptions : site inconnu\' using errcode = \'P0001\'; end if;');
  sql.push('  if not exists (select 1 from public.employees where id = ' + q(String(p.par).toLowerCase()) + '::uuid) then raise exception \'reprise_receptions : employé de régularisation inconnu\' using errcode = \'P0001\'; end if;');
  sql.push('  for r in select * from (values ' + reprise.map((x) => '(' + q(x.visite.bon_livraison_reference) + ', ' + q(x.visite.idempotency_key) + '::uuid)').join(', ') + ') as t(bl, cle) loop');
  sql.push('    if exists (select 1 from public.carburant_reception_visites v where v.site = ' + S + ' and upper(btrim(v.bon_livraison_reference)) = upper(btrim(r.bl)) and v.statut <> \'annulee_doublon\') then');
  sql.push('      raise exception \'reprise_receptions : le bon % existe déjà sur ce site\', r.bl using errcode = \'P0001\';');
  sql.push('    end if;');
  sql.push('    if exists (select 1 from public.carburant_reception_visites v where v.idempotency_key = r.cle) then');
  sql.push('      raise exception \'reprise_receptions : le bon % a déjà été repris (clé d\'\'idempotence présente)\', r.bl using errcode = \'P0001\';');
  sql.push('    end if;');
  sql.push('  end loop;');
  sql.push('end $garde$;');
  sql.push('');
  sql.push('-- 1) EN-TÊTES, statut en_cours d\'abord (comme soumettreVisiteComplete : le statut final n\'est posé qu\'après les lignes et les compartiments).');
  reprise.forEach((r) => {
    const cols = Object.keys(r.visite), vals = cols.map((c) => (c === 'statut' ? q('en_cours') : lit(r.visite[c], c)));
    sql.push('insert into public.carburant_reception_visites (' + cols.join(', ') + ')');
    sql.push('  values (' + vals.join(', ') + ');');
  });
  sql.push('');
  sql.push('-- 2) LIGNES par carburant. Le déclencheur carburant_resoudre_prix_achat_snapshot copie le tarif d\'achat actif à la date de la visite (cout_saisi_par = \'Tarif actif (auto)\') s\'il en existe un.');
  reprise.forEach((r) => r.lignes.forEach((l) => {
    const cols = Object.keys(l);
    sql.push('insert into public.carburant_reception_visite_lignes (visite_id, site, ' + cols.join(', ') + ')');
    sql.push('  select id, site, ' + cols.map((c) => lit(l[c], c)).join(', ') + ' from public.carburant_reception_visites where idempotency_key = ' + q(r.visite.idempotency_key) + '::uuid and site = ' + S + ';');
  }));
  sql.push('');
  sql.push('-- 3) COMPARTIMENTS : un par carburant du bon (le bon ne donne pas le détail du camion).');
  reprise.forEach((r) => r.compartiments.forEach((c) => {
    const cols = Object.keys(c);
    sql.push('insert into public.carburant_reception_compartiments (visite_id, site, ' + cols.join(', ') + ')');
    sql.push('  select id, site, ' + cols.map((k) => lit(c[k], k)).join(', ') + ' from public.carburant_reception_visites where idempotency_key = ' + q(r.visite.idempotency_key) + '::uuid and site = ' + S + ';');
  }));
  sql.push('');
  sql.push('-- 4) MESURES : aucune. jaugeage_avant_l et jaugeage_avant_le sont NOT NULL en base : une réception sans jaugeage ne peut pas porter de mesure. Aucune anomalie non plus.');
  sql.push('');
  sql.push('-- 5) STATUT FINAL, posé seulement après les lignes et les compartiments.');
  sql.push('update public.carburant_reception_visites set statut = \'terminee\' where site = ' + S + ' and statut = \'en_cours\' and idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('');
  sql.push('-- VÉRIFICATION DANS LA TRANSACTION : comptes et litres exacts, sinon exception (rien n\'est validé).');
  sql.push('do $verif$');
  sql.push('declare v_n int; v_l int; v_c int; v_go numeric; v_sp numeric;');
  sql.push('begin');
  sql.push('  select count(*) into v_n from public.carburant_reception_visites where site = ' + S + ' and statut = \'terminee\' and mode_saisie = \'regularisation\' and idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('  if v_n <> ' + N + ' then raise exception \'reprise_receptions : % visites terminées au lieu de ' + N + '\', v_n using errcode = \'P0001\'; end if;');
  sql.push('  select count(*), coalesce(sum(l.quantite_bl_l) filter (where l.carburant = \'go\'), 0), coalesce(sum(l.quantite_bl_l) filter (where l.carburant = \'sp95\'), 0) into v_l, v_go, v_sp');
  sql.push('    from public.carburant_reception_visite_lignes l join public.carburant_reception_visites v on v.id = l.visite_id where v.idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('  if v_l <> ' + nbLignes + ' or v_go <> ' + tot.go + ' or v_sp <> ' + tot.sp95 + ' then raise exception \'reprise_receptions : lignes ou litres inattendus (% lignes, go %, sp95 %)\', v_l, v_go, v_sp using errcode = \'P0001\'; end if;');
  sql.push('  select count(*) into v_c from public.carburant_reception_compartiments c join public.carburant_reception_visites v on v.id = c.visite_id where v.idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('  if v_c <> ' + reprise.reduce((s, r) => s + r.compartiments.length, 0) + ' then raise exception \'reprise_receptions : % compartiments inattendus\', v_c using errcode = \'P0001\'; end if;');
  sql.push('end $verif$;');
  sql.push('');
  sql.push('commit;');
  sql.push('');
  sql.push('-- CONTRÔLES APRÈS (lecture seule). Attendu : ' + N + ' visites terminees, mode regularisation, ' + nbLignes + ' lignes, go ' + tot.go + ' L, sp95 ' + tot.sp95 + ' L, zéro mesure.');
  sql.push('select v.id, v.date_visite, v.bon_livraison_reference, v.statut, v.mode_saisie, v.regularisation_par_nom, v.regularisation_le, v.created_at from public.carburant_reception_visites v where v.idempotency_key in (' + ensembleCles(reprise) + ') order by v.date_visite;');
  sql.push('select v.bon_livraison_reference, l.id as ligne_id, l.carburant, l.quantite_bl_l, l.quantite_mesuree_l, l.statut, l.cout_achat_par_litre, l.cout_saisi_par, l.prix_achat_source_id from public.carburant_reception_visite_lignes l join public.carburant_reception_visites v on v.id = l.visite_id where v.idempotency_key in (' + ensembleCles(reprise) + ') order by v.date_visite, l.carburant;');
  sql.push('select count(*) as mesures_attendues_zero from public.carburant_reception_mesures m join public.carburant_reception_visites v on v.id = m.visite_id where v.idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('-- Pour la revalorisation du lot D : la clé d\'une ligne est (date_visite, bon_livraison_reference, carburant) ; ligne_id ci-dessus est l\'identifiant à contrôler.');
  return sql.join('\n') + '\n';
}

function genererRetour(reprise, p, meta) {
  const S = q(p.site), N = reprise.length;
  const sql = [];
  sql.push('-- REPRISE-RECEPTIONS-CARBURANT : RETOUR ARRIÈRE GÉNÉRÉ. Passe les visites reprises en annulee_doublon : elles ET leur trace restent en base, aucun lecteur ne les compte plus.');
  sql.push('-- Rien n\'est supprimé (jamais de DELETE : les clés étrangères en cascade effaceraient lignes et compartiments). Les revalorisations du lot D déjà posées restent dans leur trace immuable.');
  sql.push('-- site : ' + p.site + ' ; bons : ' + N + ' ; empreinte sha256 du CSV : ' + meta.empreinte);
  sql.push('');
  sql.push('-- CONTRÔLE AVANT. Attendu : ' + N + ' visites terminees en mode regularisation.');
  sql.push('select id, date_visite, bon_livraison_reference, statut, mode_saisie from public.carburant_reception_visites where site = ' + S + ' and idempotency_key in (' + ensembleCles(reprise) + ') order by date_visite;');
  sql.push('');
  sql.push('-- Rôle : voir --identite-service (la garde de régularisation de la migration 20260919103000 s\'applique aussi à ce UPDATE).');
  sql.push('begin;');
  sql.push('set local lock_timeout = \'3s\';');
  if (p.identiteService) sql.push('select set_config(\'request.jwt.claims\', \'{"role":"service_role"}\', true);');
  sql.push('do $garde$');
  sql.push('declare v_n int;');
  sql.push('begin');
  sql.push('  select count(*) into v_n from public.carburant_reception_visites where site = ' + S + ' and mode_saisie = \'regularisation\' and statut = \'terminee\' and idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('  if v_n <> ' + N + ' then raise exception \'reprise_receptions retour : % visites à annuler au lieu de ' + N + ' (déjà annulées ou absentes)\', v_n using errcode = \'P0001\'; end if;');
  sql.push('end $garde$;');
  sql.push('update public.carburant_reception_visites set statut = \'annulee_doublon\' where site = ' + S + ' and mode_saisie = \'regularisation\' and statut = \'terminee\' and idempotency_key in (' + ensembleCles(reprise) + ');');
  sql.push('commit;');
  sql.push('');
  sql.push('-- CONTRÔLE APRÈS. Attendu : ' + N + ' visites annulee_doublon, leurs lignes toujours présentes.');
  sql.push('select v.date_visite, v.bon_livraison_reference, v.statut, (select count(*) from public.carburant_reception_visite_lignes l where l.visite_id = v.id) as lignes from public.carburant_reception_visites v where v.idempotency_key in (' + ensembleCles(reprise) + ') order by v.date_visite;');
  return sql.join('\n') + '\n';
}

// ---------- plan en clair ----------
const fmtL = (x) => (x == null ? '-' : String(x).replace('.', ',') + ' L');
function planEnClair(reprise, p, meta) {
  const tot = totauxParCarburant(reprise), L = [];
  L.push('PLAN DE REPRISE (rien n\'est exécuté ; l\'outil n\'a aucune connexion)');
  L.push('site : ' + p.site + ' ; régularisé par : ' + p.parNom + ' ; motif : ' + p.motif);
  L.push('CSV : empreinte sha256 ' + meta.empreinte + ' ; ' + meta.nbLignes + ' lignes de données ; bons repris : ' + reprise.length);
  L.push('mode : ' + (p.retour ? 'RETOUR ARRIÈRE' : 'reprise') + ' ; --quantite-mesuree : ' + (p.quantiteMesuree || 'absente') + ' ; identité de service : ' + (p.identiteService ? 'déclarée (set_config)' : 'non déclarée'));
  reprise.forEach((r) => {
    L.push('- ' + r.visite.date_visite + ' ; bon ' + r.visite.bon_livraison_reference + (r.bon.facture ? ' ; facture ' + commentaire(r.bon.facture) : '') + ' ; clé ' + r.visite.idempotency_key);
    r.lignes.forEach((l) => L.push('    ' + l.carburant + ' : ' + fmtL(l.quantite_bl_l) + ' nets, 1 compartiment, quantité mesurée ' + fmtL(l.quantite_mesuree_l) + ', statut ' + l.statut));
  });
  L.push('totaux : go ' + fmtL(tot.go) + ' ; sp95 ' + fmtL(tot.sp95));
  L.push('posé par chaque visite : mode_saisie regularisation, statut terminee, heures ABSENTES (null), aucun jaugeage ni mesure, regularisation_le = l\'instant d\'exécution.');
  L.push('coût d\'achat : laissé vide ; le déclencheur copie le tarif actif à la date s\'il existe. La revalorisation du lot D vient ensuite (facture par ligne).');
  L.push('refus à l\'exécution : une référence déjà saisie sur le site, une clé déjà posée, un site ou un employé inconnu (garde dans le SQL, transaction annulée).');
  return L.join('\n');
}


// ---------- MODE --rattacher-reference : poser la référence d'un bon sur une visite EXISTANTE qui n'en a pas ----------
// Sert à ce que la revalorisation du lot D (clé : date_visite, bon_livraison_reference, carburant) retrouve la ligne. UN SEUL UPDATE, sur UNE visite désignée par son IDENTIFIANT.
// CSV : mêmes en-têtes, UNE seule ligne ; date = date ATTENDUE de la visite ; bl = la référence, écrite TELLE QUELLE (espaces des extrémités retirés, casse conservée) ;
// go_l et sp95_l doivent rester vides (ce mode n'écrit aucun litre). facture et commentaire : plan et commentaires du SQL seulement.
// Aucune colonne ne trace qui, quand ni pourquoi : la trace est le SQL généré (empreinte, auteur, motif) et ses contrôles avant et après.
function lireCsvRattachement(texte, options) {
  const maintenant = (options && options.maintenant) || new Date(), aujourdhui = maintenant.toISOString().slice(0, 10);
  const erreurs = [];
  const brutes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.trim() !== '' && !x.l.trim().startsWith('#'));
  const sortie = { ligne: null, erreurs, empreinte: empreinte(String(texte)), nbLignes: Math.max(0, brutes.length - 1) };
  if (!brutes.length) { erreurs.push('fichier vide'); return sortie; }
  const entetes = brutes[0].l.split(';').map((c) => c.trim());
  if (entetes.join(';') !== COLONNES.join(';')) { erreurs.push('en-têtes attendus : ' + COLONNES.join(';') + ' (reçus : ' + entetes.join(';') + ')'); return sortie; }
  if (brutes.length === 1) { erreurs.push('aucune ligne de données'); return sortie; }
  if (brutes.length > 2) { erreurs.push('une seule ligne de données attendue (une visite, une référence), ' + (brutes.length - 1) + ' reçues'); return sortie; }
  const { l, n } = brutes[1];
  if (CARACTERES_REFUSES.test(l)) { erreurs.push('ligne ' + n + ' : caractère de contrôle refusé'); return sortie; }
  const c = l.split(';').map((x) => x.trim());
  if (c.length !== COLONNES.length) { erreurs.push('ligne ' + n + ' : ' + c.length + ' colonnes au lieu de ' + COLONNES.length + ' (CSV mal formé)'); return sortie; }
  const r = {}; entetes.forEach((e, i) => { r[e] = c[i]; });
  const dateOk = dateValide(r.date);
  if (!dateOk) erreurs.push('ligne ' + n + ' : date invalide « ' + r.date + ' » (AAAA-MM-JJ, jour du calendrier)');
  else if (r.date > aujourdhui) erreurs.push('ligne ' + n + ' : date dans le futur');
  if (!r.bl) erreurs.push('ligne ' + n + ' : référence du bon (bl) obligatoire');
  if (r.go_l || r.sp95_l) erreurs.push('ligne ' + n + ' : go_l et sp95_l doivent rester vides (ce mode ne pose aucun litre)');
  if (!erreurs.length) sortie.ligne = { n, date: r.date, reference: r.bl, facture: r.facture, commentaire: r.commentaire };
  return sortie;
}
function validerRattachement(p) {
  const erreurs = validerParametres(p);
  if (!p.visite) erreurs.push('identifiant de la visite obligatoire (--visite, uuid)');
  else if (!UUID_FORME.test(String(p.visite).toLowerCase())) erreurs.push('--visite n\'est pas un uuid');
  if (p.quantiteMesuree) erreurs.push('--quantite-mesuree n\'a aucun sens avec --rattacher-reference');
  if (p.serie != null) erreurs.push('--serie n\'a aucun sens avec --rattacher-reference');
  return erreurs;
}
const CONDITION_REF_VIDE = '(bon_livraison_reference is null or btrim(bon_livraison_reference) = \'\')';
function controlesRattachement(ligne, p, apres, retour) {
  const S = q(p.site), V = q(String(p.visite).toLowerCase()) + '::uuid', REF = q(ligne.reference), D = q(ligne.date) + '::date';
  const L = [];
  L.push('-- CONTRÔLES ' + (apres ? 'APRÈS' : 'AVANT') + ' (lecture seule).');
  L.push('-- 1 : la visite désignée. ' + (apres ? (retour ? 'Attendu : la référence est VIDE, tout le reste identique à l\'avant.' : 'Attendu : la référence est posée, tout le reste identique à l\'avant.') : (retour ? 'Attendu : UNE ligne, de ce site, à cette date, portant exactement la référence à retirer.' : 'Attendu : UNE ligne, de ce site, à cette date, référence VIDE, statut terminee ou terminee_avec_derogation.')));
  L.push('select id, site, date_visite, statut, mode_saisie, bon_livraison_reference, idempotency_key from public.carburant_reception_visites where id = ' + V + ';');
  L.push('-- 2 : visites du site portant cette référence (comparaison upper(btrim()), hors annulee_doublon comme l\'outil de reprise). ' + ((apres !== !!retour) ? 'Attendu : UNE ligne, la visite désignée.' : 'Attendu : AUCUNE ligne.'));
  L.push('select id, date_visite, statut, mode_saisie, bon_livraison_reference from public.carburant_reception_visites where site = ' + S + ' and statut <> \'annulee_doublon\' and upper(btrim(bon_livraison_reference)) = upper(btrim(' + REF + '));');
  L.push('-- 3 : résolution de la clé du lot D (date_visite, bon_livraison_reference, carburant), égalité STRICTE comme outils/revaloriser-couts-carburant.js. ' + ((apres !== !!retour) ? 'Attendu : lignes_retenues = 1 pour chaque carburant de la visite.' : 'Attendu : AUCUNE ligne.'));
  L.push('select v.date_visite, l.carburant, count(*) as lignes_retenues from public.carburant_reception_visites v join public.carburant_reception_visite_lignes l on l.visite_id = v.id where v.site = ' + S + ' and v.date_visite = ' + D + ' and v.bon_livraison_reference = ' + REF + ' and v.statut not in (\'en_cours\', \'annulee_doublon\') group by v.date_visite, l.carburant order by l.carburant;');
  L.push('-- 4 : les lignes de la visite (elles ne doivent pas changer).');
  L.push('select l.id, l.carburant, l.quantite_bl_l, l.quantite_mesuree_l, l.statut, l.cout_achat_par_litre from public.carburant_reception_visite_lignes l where l.visite_id = ' + V + ' order by l.carburant;');
  return L;
}
function genererRattachement(ligne, p, meta) {
  const S = q(p.site), V = q(String(p.visite).toLowerCase()) + '::uuid', REF = q(ligne.reference), D = q(ligne.date) + '::date', retour = !!p.retour, opt = !!p.identiteService;
  const sql = [];
  sql.push('-- REPRISE-RECEPTIONS-CARBURANT, MODE ' + (retour ? 'RETOUR de --rattacher-reference' : '--rattacher-reference') + ' : SQL GÉNÉRÉ. Rien n\'a été exécuté par l\'outil.');
  sql.push('-- site : ' + p.site + ' ; visite : ' + String(p.visite).toLowerCase() + ' ; date attendue : ' + ligne.date + ' ; empreinte sha256 du CSV : ' + meta.empreinte);
  sql.push('-- auteur (uuid) : ' + p.par + ' ; nom affiché : ' + String(p.parNom).replace(/[\r\n]/g, ' ') + ' ; motif : ' + String(p.motif).replace(/[\r\n]/g, ' '));
  sql.push('-- TRACE : aucune colonne de carburant_reception_visites ne garde qui, quand ni pourquoi. La trace est ce fichier, son empreinte et les contrôles avant et après.');
  sql.push('-- Référence écrite TELLE QUELLE (espaces des extrémités retirés, casse conservée) : le CSV du lot D doit porter exactement la même chaîne.');
  sql.push('-- Identité de service : ' + (opt ? 'DÉCLARÉE (--identite-service) ; le SQL REFUSE si la visite n\'est PAS en mode regularisation (droit inutile, jamais élargi en silence).' : 'non déclarée ; le SQL REFUSE si la visite est en mode regularisation (la garde trg_garde_regularisation_reception exigerait alors --identite-service).'));
  sql.push('');
  controlesRattachement(ligne, p, false, retour).forEach((x) => sql.push(x));
  sql.push('');
  sql.push('begin;');
  sql.push('set local lock_timeout = \'3s\';');
  if (opt) sql.push('select set_config(\'request.jwt.claims\', \'{"role":"service_role"}\', true);');
  sql.push('do $rattacher$');
  sql.push('declare v public.carburant_reception_visites%rowtype; v_n int; v_lignes int; v_lignes_apres int;');
  sql.push('begin');
  sql.push('  if not exists (select 1 from public.sites where site_id = ' + S + ') then raise exception \'rattacher_reference : site inconnu\' using errcode = \'P0001\'; end if;');
  sql.push('  select * into v from public.carburant_reception_visites where id = ' + V + ' and site = ' + S + ' for update;');
  sql.push('  if not found then raise exception \'rattacher_reference : visite inconnue pour ce site\' using errcode = \'P0001\'; end if;');
  sql.push('  if v.date_visite <> ' + D + ' then raise exception \'rattacher_reference : la visite est datée du %, pas du ' + ligne.date + '\', v.date_visite using errcode = \'P0001\'; end if;');
  sql.push('  if v.statut in (\'en_cours\', \'annulee_doublon\') then raise exception \'rattacher_reference : visite non retenue (statut %)\', v.statut using errcode = \'P0001\'; end if;');
  sql.push('  if v.mode_saisie = \'regularisation\' and not ' + (opt ? 'true' : 'false') + ' then raise exception \'rattacher_reference : visite en mode regularisation : regénérer avec --identite-service (la garde de régularisation l\'\'exige en connexion directe)\' using errcode = \'P0001\'; end if;');
  sql.push('  if v.mode_saisie <> \'regularisation\' and ' + (opt ? 'true' : 'false') + ' then raise exception \'rattacher_reference : visite en mode % : --identite-service est inutile et ne doit pas être passé (regénérer sans)\', v.mode_saisie using errcode = \'P0001\'; end if;');
  if (retour) {
    sql.push('  if v.bon_livraison_reference is distinct from ' + REF + ' then raise exception \'rattacher_reference retour : la référence actuelle (%) n\'\'est pas celle à retirer\', v.bon_livraison_reference using errcode = \'P0001\'; end if;');
  } else {
    sql.push('  if not ' + CONDITION_REF_VIDE.replace(/bon_livraison_reference/g, 'v.bon_livraison_reference') + ' then raise exception \'rattacher_reference : la visite porte déjà la référence % : jamais de remplacement\', v.bon_livraison_reference using errcode = \'P0001\'; end if;');
    sql.push('  select count(*) into v_n from public.carburant_reception_visites where site = ' + S + ' and id <> ' + V + ' and statut <> \'annulee_doublon\' and upper(btrim(bon_livraison_reference)) = upper(btrim(' + REF + '));');
    sql.push('  if v_n <> 0 then raise exception \'rattacher_reference : % autre(s) visite(s) du site portent déjà cette référence\', v_n using errcode = \'P0001\'; end if;');
  }
  sql.push('  select count(*) into v_lignes from public.carburant_reception_visite_lignes where visite_id = ' + V + ';');
  sql.push('  if v_lignes = 0 then raise exception \'rattacher_reference : la visite n\'\'a aucune ligne\' using errcode = \'P0001\'; end if;');
  if (retour) sql.push('  update public.carburant_reception_visites set bon_livraison_reference = null where id = ' + V + ' and site = ' + S + ' and bon_livraison_reference = ' + REF + ';');
  else sql.push('  update public.carburant_reception_visites set bon_livraison_reference = ' + REF + ' where id = ' + V + ' and site = ' + S + ' and ' + CONDITION_REF_VIDE + ';');
  sql.push('  get diagnostics v_n = row_count;');
  sql.push('  if v_n <> 1 then raise exception \'rattacher_reference : % visite(s) modifiée(s) au lieu d\'\'UNE seule : rien n\'\'est validé\', v_n using errcode = \'P0001\'; end if;');
  sql.push('  select count(*) into v_lignes_apres from public.carburant_reception_visite_lignes where visite_id = ' + V + ';');
  sql.push('  if v_lignes_apres <> v_lignes then raise exception \'rattacher_reference : le nombre de lignes a changé\' using errcode = \'P0001\'; end if;');
  if (retour) sql.push('  if exists (select 1 from public.carburant_reception_visites where id = ' + V + ' and bon_livraison_reference is not null) then raise exception \'rattacher_reference retour : la référence est encore là\' using errcode = \'P0001\'; end if;');
  else {
    sql.push('  select count(*) into v_n from public.carburant_reception_visites where site = ' + S + ' and statut <> \'annulee_doublon\' and upper(btrim(bon_livraison_reference)) = upper(btrim(' + REF + '));');
    sql.push('  if v_n <> 1 or not exists (select 1 from public.carburant_reception_visites where id = ' + V + ' and bon_livraison_reference = ' + REF + ') then raise exception \'rattacher_reference : la référence n\'\'est pas posée exactement une fois\' using errcode = \'P0001\'; end if;');
  }
  sql.push('end $rattacher$;');
  sql.push('commit;');
  sql.push('');
  controlesRattachement(ligne, p, true, retour).forEach((x) => sql.push(x));
  return sql.join('\n') + '\n';
}
function planRattachement(ligne, p, meta) {
  const L = [];
  L.push('PLAN ' + (p.retour ? 'DE RETOUR ' : '') + 'RATTACHER-REFERENCE (rien n\'est exécuté ; l\'outil n\'a aucune connexion)');
  L.push('site : ' + p.site + ' ; visite : ' + String(p.visite).toLowerCase() + ' ; date attendue : ' + ligne.date + ' ; auteur : ' + p.parNom + ' ; motif : ' + p.motif);
  L.push('CSV : empreinte sha256 ' + meta.empreinte + (ligne.facture ? ' ; facture ' + commentaire(ligne.facture) : '') + (ligne.commentaire ? ' ; commentaire ' + commentaire(ligne.commentaire) : ''));
  L.push((p.retour ? 'retire' : 'pose') + ' la référence « ' + ligne.reference + ' » (telle quelle, casse conservée) sur UNE visite, par UN SEUL UPDATE qui doit toucher EXACTEMENT UNE ligne.');
  L.push('refus : visite inconnue ou d\'un autre site, date différente, statut en_cours ou annulee_doublon, référence déjà posée (jamais de remplacement), référence déjà portée par une autre visite du site, visite sans ligne.');
  L.push('identité de service : ' + (p.identiteService ? 'déclarée (refus si la visite n\'est pas en mode regularisation)' : 'non déclarée (refus si la visite est en mode regularisation)') + '. Aucun litre, aucune ligne, aucune idempotency_key n\'est touchée.');
  L.push('trace : aucune colonne de la visite ; le SQL généré et ses contrôles avant et après.');
  return L.join('\n');
}

// ---------- ligne de commande ----------
const OPTIONS = { '--fichier': 'fichier', '--site': 'site', '--motif': 'motif', '--par': 'par', '--par-nom': 'parNom', '--quantite-mesuree': 'quantiteMesuree', '--serie': 'serie', '--visite': 'visite' };
function lireArgs(argv) {
  const a = { essai: false, retour: false, identiteService: false, rattacherReference: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--essai') a.essai = true; else if (k === '--retour') a.retour = true; else if (k === '--identite-service') a.identiteService = true; else if (k === '--rattacher-reference') a.rattacherReference = true;
    else if (OPTIONS[k]) { if (i + 1 >= argv.length) throw new ErreurReprise('argument', k + ' attend une valeur'); a[OPTIONS[k]] = argv[++i]; }
    else throw new ErreurReprise('argument', 'option inconnue ' + k);
  }
  return a;
}
// io.maintenant : horloge injectable pour les épreuves. Rend le code de sortie. Aucune écriture de fichier, aucune connexion.
function main(argv, io) {
  const sortie = io || { out: (s) => process.stdout.write(s + '\n'), err: (s) => process.stderr.write(s + '\n') };
  let a; try { a = lireArgs(argv); } catch (e) { sortie.err(e.message); return 2; }
  if (!a.fichier) { sortie.err('usage : --fichier <csv hors dépôt> --site <id> --motif <texte> --par <uuid> --par-nom <nom> [--essai] [--retour] [--quantite-mesuree absente|egale-bl] [--identite-service] [--serie <texte>]'); return 2; }
  if (a.visite && !a.rattacherReference) { sortie.err('--visite n\'a de sens qu\'avec --rattacher-reference'); return 2; }
  const racine = path.resolve(path.join(__dirname, '..'));
  const chemin = path.resolve(a.fichier);
  if (chemin.startsWith(racine + path.sep) && !path.basename(chemin).startsWith('exemple-')) { sortie.err('le fichier CSV doit rester HORS du dépôt'); return 2; }
  const params = { site: a.site, motif: a.motif, par: a.par, parNom: a.parNom, quantiteMesuree: a.quantiteMesuree, serie: a.serie, retour: a.retour, identiteService: a.identiteService };
  if (a.rattacherReference) {
    const pr = Object.assign({}, params, { visite: a.visite });
    const erreursR = validerRattachement(pr); let t; try { t = fs.readFileSync(chemin, 'utf8'); } catch (e) { erreursR.push('fichier illisible'); }
    const luR = t != null ? lireCsvRattachement(t, { maintenant: io && io.maintenant }) : { ligne: null, erreurs: [] };
    const toutes = erreursR.concat(luR.erreurs);
    if (toutes.length) { toutes.forEach((e) => sortie.err('REFUS : ' + e)); sortie.err('Rien n\'est généré.'); return 1; }
    const metaR = { empreinte: luR.empreinte, nbLignes: luR.nbLignes }, planR = planRattachement(luR.ligne, pr, metaR), sqlR = genererRattachement(luR.ligne, pr, metaR);
    if (a.essai) { sortie.out(planR); sortie.out(''); sortie.out('-- ESSAI : rien n\'a été exécuté. SQL qui serait remis à Guardian :'); sortie.out(sqlR); } else { sortie.err(planR); sortie.out(sqlR); }
    return 0;
  }
  const erreursP = validerParametres(params);
  let texte; try { texte = fs.readFileSync(chemin, 'utf8'); } catch (e) { erreursP.push('fichier illisible'); }
  const lu = texte != null ? lireCsv(texte, { maintenant: io && io.maintenant, egaleBl: a.quantiteMesuree === 'egale-bl' }) : { bons: [], erreurs: [] };
  const erreurs = erreursP.concat(lu.erreurs);
  if (erreurs.length) { erreurs.forEach((e) => sortie.err('REFUS : ' + e)); sortie.err('Rien n\'est généré.'); return 1; }
  const reprise = construireReprise(lu.bons, params), meta = { empreinte: lu.empreinte, nbLignes: lu.nbLignes };
  const plan = planEnClair(reprise, params, meta);
  (lu.alertes || []).forEach((x) => sortie.err('ALERTE : ' + x));
  const sql = a.retour ? genererRetour(reprise, params, meta) : genererSql(reprise, params, meta);
  if (a.essai) { sortie.out(plan); sortie.out(''); sortie.out('-- ESSAI : rien n\'a été exécuté. SQL qui serait remis à Guardian :'); sortie.out(sql); }
  else { sortie.err(plan); sortie.out(sql); }
  return 0;
}

module.exports = { lireCsvRattachement, validerRattachement, genererRattachement, planRattachement, controlesRattachement, MENTION_BON_NON_MESURE, COLONNES, ESPACE_CLE, LITRES_MAX, ErreurReprise, normaliserBl, uuidV5, cleIdempotence, empreinte, lireCsv, validerParametres, construireReprise, genererSql, genererRetour, planEnClair, controlesAvant, main };
if (require.main === module) process.exit(main(process.argv.slice(2)));
