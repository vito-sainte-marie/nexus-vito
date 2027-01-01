#!/usr/bin/env node
'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, incrément 1 : TABLEAU du coût des ventes par mois et par carburant, calculé à partir du stock du 1er.
// OUTIL DE LECTURE SEULE, SANS AUCUNE CONNEXION : il ne se connecte à aucune base, n'ouvre aucun réseau, n'exécute aucune commande.
// Il lit UN fichier JSON, l'INSTANTANÉ, que Guardian produit par des requêtes de lecture seule, FILTRÉES PAR SITE, et qu'il garde HORS DU DÉPÔT.
// Il applique la fonction pure coutDesVentesDuMois (nexus-carburant-cout-couches.js) : aucune seconde formule de coût ici.
//
// USAGE
//   node outils/tableau-cout-stock-debut-mois.js <instantane.json> [--sortie <tableau.txt>] [--json <detail.json>]
//   node outils/tableau-cout-stock-debut-mois.js --aide
//
// FORMAT DE L'INSTANTANÉ : docs/conception/marge-cout-stock-debut-mois-instantane.md (champs, types, unités, origine des colonnes).
// Exemple FICTIF (Station A, fictive) : docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json.
// Un instantané mal formé est REFUSÉ avec un message clair (code de sortie 2) : rien n'est calculé à moitié.
//
// CE QUE L'OUTIL NE FAIT PAS : il n'écrit rien en base, ne branche aucun écran, ne lit pas les déclarations d'origine d'un écart (E = 0 : lot suivant),
// La mesure à la livraison (jaugeage_avant_l, facultative) ne sert qu'au CONTRÔLE de la chaîne du GNR : jamais au calcul du coût.
const fs = require('fs');
const path = require('path');
const C = require('../nexus-carburant-cout-couches.js');

const FORMAT = 'nexus-cout-stock-debut-mois/1';
const CARBURANTS = ['go', 'sp95', 'gnr'];
const COLONNE_VENTES = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon'];   // même liste que le code de lecture de la marge
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/, RE_MOIS = /^\d{4}-\d{2}$/, RE_HEURE = /^\d{1,2}:\d{2}$/;

// ---------- lecture et validation (messages clairs, aucun calcul tant que l'instantané n'est pas valide) ----------
const nombreValide = (x) => { if (x === null || x === undefined || x === '') return false; try { C.fr(x); return true; } catch (e) { return false; } };
const dateValide = (s) => typeof s === 'string' && RE_DATE.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const instantValide = (s) => typeof s === 'string' && !isNaN(Date.parse(s));
function fuseauValide(f) { try { new Intl.DateTimeFormat('en-CA', { timeZone: f }); return true; } catch (e) { return false; } }

function validerInstantane(o) {
  const err = [];
  const pose = (chemin, attendu) => err.push('champ « ' + chemin + ' » manquant ou mal formé (attendu : ' + attendu + ')');
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['l\'instantané doit être un objet JSON'];
  if (o.format !== FORMAT) err.push('champ « format » : attendu « ' + FORMAT + ' », trouvé « ' + (o.format === undefined ? 'absent' : String(o.format)) + ' »');
  if (typeof o.site !== 'string' || !o.site.trim()) pose('site', 'le code du site, texte non vide');
  if (typeof o.fuseau !== 'string' || !fuseauValide(o.fuseau)) pose('fuseau', 'un fuseau horaire IANA, par exemple America/Martinique');
  if (!Array.isArray(o.mois) || !o.mois.length || !o.mois.every((m) => typeof m === 'string' && RE_MOIS.test(m) && Number(m.slice(5, 7)) >= 1 && Number(m.slice(5, 7)) <= 12)) pose('mois', 'liste non vide de mois AAAA-MM');
  else if (o.mois.some((m, i) => i > 0 && m <= o.mois[i - 1])) err.push('champ « mois » : les mois doivent être strictement croissants, sans doublon');
  if (o.carburants !== undefined && (!Array.isArray(o.carburants) || !o.carburants.length || !o.carburants.every((c) => CARBURANTS.indexOf(c) >= 0))) pose('carburants', 'sous-liste de go, sp95, gnr');
  if (o.jusqu_au !== undefined && !dateValide(o.jusqu_au)) pose('jusqu_au', 'une date AAAA-MM-JJ');
  if (o.quarts !== undefined) {
    if (!o.quarts || typeof o.quarts !== 'object' || Array.isArray(o.quarts)) pose('quarts', 'objet { "1": { "debut": "HH:MM", "fin": "HH:MM" } }');
    else Object.keys(o.quarts).forEach((k) => { const q = o.quarts[k]; if (!q || !RE_HEURE.test(q.debut || '') || !RE_HEURE.test(q.fin || '')) pose('quarts.' + k, '{ "debut": "HH:MM", "fin": "HH:MM" }'); });
  }
  if (o.pointZero !== undefined && o.pointZero !== null) {
    if (!o.pointZero || !dateValide(o.pointZero.date)) pose('pointZero.date', 'une date AAAA-MM-JJ');
    else if (o.pointZero.mesure_le !== undefined && o.pointZero.mesure_le !== null) {
      if (!instantValide(o.pointZero.mesure_le)) pose('pointZero.mesure_le', 'instant ISO 8601 en UTC, ou null');
      else if (typeof o.fuseau === 'string' && fuseauValide(o.fuseau) && C.heureLocale(o.pointZero.mesure_le, o.fuseau).date !== o.pointZero.date) err.push('champ « pointZero.mesure_le » : en heure locale (' + o.fuseau + ') cet instant tombe le ' + C.heureLocale(o.pointZero.mesure_le, o.fuseau).date + ', pas le ' + o.pointZero.date + ' (date du point zéro)');
    }
    const carbs = Array.isArray(o.carburants) ? o.carburants : CARBURANTS;
    carbs.forEach((c) => { const l = o.pointZero && o.pointZero.lignes && o.pointZero.lignes[c]; if (l && (!nombreValide(l.litres) || !nombreValide(l.cout))) pose('pointZero.lignes.' + c, '{ "litres": nombre, "cout": nombre en euros par litre }'); });
  }
  const liste = (nom, ctrl) => {
    if (!Array.isArray(o[nom])) { pose(nom, 'liste (peut être vide)'); return; }
    o[nom].forEach((r, i) => {
      if (!r || typeof r !== 'object') { pose(nom + '[' + i + ']', 'objet'); return; }
      if (r.site !== undefined && r.site !== o.site) err.push('champ « ' + nom + '[' + i + '].site » : « ' + r.site + ' » n\'est pas le site de l\'instantané (« ' + o.site + ' ») : l\'extraction doit être filtrée par site');
      ctrl(r, nom + '[' + i + ']');
    });
  };
  liste('releves', (r, ch) => {
    if (!dateValide(r.date)) pose(ch + '.date', 'AAAA-MM-JJ');
    ['mesure_le', 'created_at'].forEach((k) => { if (r[k] != null && !instantValide(r[k])) pose(ch + '.' + k, 'instant ISO 8601 (UTC) ou null'); });
    ['stock_reel_go_cuve1', 'stock_reel_go_cuve2', 'stock_reel_sp95', 'stock_reel_gnr'].forEach((k) => { if (r[k] != null && !nombreValide(r[k])) pose(ch + '.' + k, 'nombre de litres ou null'); });
  });
  liste('ventes', (r, ch) => {
    if (!dateValide(r.date)) pose(ch + '.date', 'AAAA-MM-JJ');
    if (r.quart === undefined || r.quart === null || String(r.quart).trim() === '') pose(ch + '.quart', 'numéro du quart, texte ou nombre');
    Object.keys(COLONNE_VENTES).forEach((c) => { const v = r[COLONNE_VENTES[c]]; if (v != null && !nombreValide(v)) pose(ch + '.' + COLONNE_VENTES[c], 'nombre de litres ou null (null = litrage non renseigné)'); });
  });
  liste('receptions', (r, ch) => {
    if (typeof r.id !== 'string' || !r.id) pose(ch + '.id', 'identifiant de la ligne de réception, texte');
    if (!dateValide(r.date_visite)) pose(ch + '.date_visite', 'AAAA-MM-JJ');
    if (r.heure_debut != null && !RE_HEURE.test(String(r.heure_debut))) pose(ch + '.heure_debut', 'HH:MM en heure locale, ou null');
    if (CARBURANTS.indexOf(r.carburant) < 0) pose(ch + '.carburant', 'go, sp95 ou gnr');
    if (!nombreValide(r.quantite_mesuree_l)) pose(ch + '.quantite_mesuree_l', 'nombre de litres');
    if (r.jaugeage_avant_l != null && !nombreValide(r.jaugeage_avant_l)) pose(ch + '.jaugeage_avant_l', 'nombre de litres mesuré juste avant la livraison, ou null');
    if (r.cout_achat_par_litre != null && !nombreValide(r.cout_achat_par_litre)) pose(ch + '.cout_achat_par_litre', 'nombre en euros par litre, ou null (livraison sans coût)');
  });
  liste('tarifs', (r, ch) => {
    if (typeof r.id !== 'string' || !r.id) pose(ch + '.id', 'identifiant du tarif, texte');
    if (CARBURANTS.indexOf(r.carburant) < 0) pose(ch + '.carburant', 'go, sp95 ou gnr');
    if (!dateValide(r.date_effet)) pose(ch + '.date_effet', 'AAAA-MM-JJ');
    if (r.date_fin != null && !dateValide(r.date_fin)) pose(ch + '.date_fin', 'AAAA-MM-JJ ou null');
    if (!nombreValide(r.prix_achat_par_litre)) pose(ch + '.prix_achat_par_litre', 'nombre en euros par litre');
    if (['facture_fournisseur', 'bareme', 'saisie_manager', 'autre'].indexOf(r.source_type) < 0) pose(ch + '.source_type', 'facture_fournisseur, bareme, saisie_manager ou autre');
  });
  liste('traces', (r, ch) => {
    if (['tarif_achat', 'ligne_reception'].indexOf(r.cible_type) < 0) pose(ch + '.cible_type', 'tarif_achat ou ligne_reception');
    if (r.cible_type === 'tarif_achat' && (typeof r.tarif_id !== 'string' || !r.tarif_id)) pose(ch + '.tarif_id', 'identifiant du tarif');
    if (r.cible_type === 'ligne_reception' && (typeof r.ligne_id !== 'string' || !r.ligne_id)) pose(ch + '.ligne_id', 'identifiant de la ligne de réception');
    if (['facture', 'tarif', 'lettre_fournisseur', 'correction_tarif', 'retour', 'non_precise'].indexOf(r.source) < 0) pose(ch + '.source', 'facture, tarif, lettre_fournisseur, correction_tarif, retour ou non_precise');
    if (!instantValide(r.created_at)) pose(ch + '.created_at', 'instant ISO 8601 (UTC)');
  });
  if (o.niveaux_derives !== undefined) liste('niveaux_derives', (r, ch) => {
    if (!dateValide(r.date)) pose(ch + '.date', 'AAAA-MM-JJ');
    CARBURANTS.forEach((c) => { if (r[c] != null && !nombreValide(r[c])) pose(ch + '.' + c, 'nombre de litres ou null'); });
  });
  return err;
}
function lireInstantane(texte) {
  let o;
  try { o = JSON.parse(texte); } catch (e) { return { ok: false, erreurs: ['le fichier n\'est pas du JSON valide : ' + e.message] }; }
  const erreurs = validerInstantane(o);
  return erreurs.length ? { ok: false, erreurs } : { ok: true, instantane: o };
}

// ---------- assemblage des entrées de la fonction pure (aucune formule de coût) ----------
const joursDuMois = (m) => { const [a, b] = m.split('-').map(Number), n = new Date(Date.UTC(a, b, 0)).getUTCDate(); const o = []; for (let j = 1; j <= n; j++) o.push(m + '-' + String(j).padStart(2, '0')); return o; };
const plusRecent = (lignes, cle) => lignes.slice().sort((a, b) => (String(a[cle] || '') < String(b[cle] || '') ? 1 : String(a[cle] || '') > String(b[cle] || '') ? -1 : 0))[0] || null;
function niveauDuReleve(r, c) {
  if (!r) return null;
  if (c === 'go') return r.stock_reel_go_cuve1 != null && r.stock_reel_go_cuve2 != null ? C.fr(r.stock_reel_go_cuve1).plus(C.fr(r.stock_reel_go_cuve2)) : null;   // GO : les deux cuves, jamais une somme partielle
  const v = c === 'sp95' ? r.stock_reel_sp95 : r.stock_reel_gnr;
  return v != null ? C.fr(v) : null;
}
function tarifDuMois(o, c, mois) {
  const premier = mois + '-01', dernier = joursDuMois(mois).slice(-1)[0];
  const c0 = o.tarifs.filter((t) => t.carburant === c && t.date_effet <= dernier && (t.date_fin == null || t.date_fin >= premier));
  if (!c0.length) return null;
  const meilleure = c0.slice().sort((a, b) => (a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1 : String(a.created_at || '') < String(b.created_at || '') ? 1 : -1))[0];
  const trace = plusRecent(o.traces.filter((t) => t.cible_type === 'tarif_achat' && t.tarif_id === meilleure.id), 'created_at');
  return { prix: meilleure.prix_achat_par_litre, sourceType: meilleure.source_type, traceSource: trace ? trace.source : null, referenceTarif: (trace && trace.reference_tarif) || meilleure.reference_tarif || null };
}
// Livraison du jour du point zéro : comparée à l'instant de la mesure (borne incluse : une livraison à l'instant exact de la mesure est postérieure). Sans heure de mesure ou sans heure de livraison : inconnue.
function positionLivraison(o, graine, r) {
  if (!graine || r.date_visite !== graine.date || !o.pointZero.mesure_le || r.heure_debut == null) return null;
  const m = C.heureLocale(o.pointZero.mesure_le, o.fuseau).minutes, h = C.minutesDe(r.heure_debut);
  return h >= m ? 'apres' : 'avant';
}
const moisPrecedent = (m) => { const [a, b] = m.split('-').map(Number); return b === 1 ? (a - 1) + '-12' : a + '-' + String(b - 1).padStart(2, '0'); };
function entreesDuMois(o, c, mois, etat) {
  const fuseau = o.fuseau, premier = mois + '-01';
  const pz = o.pointZero && o.pointZero.lignes && o.pointZero.lignes[c] ? { date: o.pointZero.date, litres: o.pointZero.lignes[c].litres, cout: o.pointZero.lignes[c].cout } : null;
  const graine = pz && pz.date.slice(0, 7) === mois ? Object.assign({}, pz, { avecHeure: !!(o.pointZero.mesure_le) }) : null;
  const jusqu = o.jusqu_au || '9999-12-31';
  const joursAttendus = joursDuMois(mois).filter((d) => d <= jusqu);
  // relevé du 1er : le plus récent enregistré à cette date ; à défaut, le niveau dérivé d'un jour non travaillé (valeur fournie, aucun instant de mesure)
  const relevesDuJour = (o.releves || []).filter((r) => r.date === premier && niveauDuReleve(r, c) !== null);
  const rel = plusRecent(relevesDuJour, 'mesure_le') || plusRecent(relevesDuJour, 'created_at');
  const derive = (o.niveaux_derives || []).find((r) => r.date === premier && r[c] != null);
  let releve = null, classement;
  const lignesVentes = (o.ventes || []).filter((r) => r.date.slice(0, 7) === mois).map((r) => ({ id: r.date + '#' + r.quart, date: r.date, quart: String(r.quart), litres: r[COLONNE_VENTES[c]] == null ? null : r[COLONNE_VENTES[c]] }));
  if (graine) classement = C.classerVentes(lignesVentes, { mesureLe: o.pointZero.mesure_le || null, dateReleve: graine.date, fuseau, quarts: o.quarts });
  else if (rel) {
    releve = { litres: niveauDuReleve(rel, c), date: rel.date };
    classement = C.classerVentes(lignesVentes, { mesureLe: rel.mesure_le || rel.created_at || null, dateReleve: rel.date, fuseau, quarts: o.quarts });
    releve.dateMesure = classement.dateMesure;
  } else if (derive) {
    releve = { litres: C.fr(derive[c]), date: premier, dateMesure: premier };
    classement = C.classerVentes(lignesVentes, { mesureLe: null, dateReleve: premier, fuseau, quarts: o.quarts });
  } else classement = C.classerVentes(lignesVentes, { mesureLe: null, dateReleve: premier, fuseau, quarts: o.quarts });
  const receptions = (o.receptions || []).filter((r) => r.carburant === c && r.date_visite.slice(0, 7) === mois && STATUTS_VISITE_EXCLUS.indexOf(r.statut) < 0);
  const tracesLignes = {};
  (o.traces || []).filter((t) => t.cible_type === 'ligne_reception').forEach((t) => { const ex = tracesLignes[t.ligne_id]; if (!ex || t.created_at > ex.at) tracesLignes[t.ligne_id] = { source: t.source, at: t.created_at }; });
  Object.keys(tracesLignes).forEach((k) => { tracesLignes[k] = tracesLignes[k].source; });
  return {
    carburant: c, mois, methode: C.METHODES_COUT_CARBURANT[c],
    couchesAttendues: graine ? null : (etat.couchesFin || null), couchesEnregistrees: graine ? null : (etat.couchesFinEnregistrees || null),
    chaineEnregistreeComplete: etat.chaineEnregistreeComplete, historiqueSoldes: etat.historique || [],
    releveDu1er: releve ? { litres: releve.litres, date: releve.date, dateMesure: releve.dateMesure } : null,
    grainePointZero: graine,
    // chaîne des coûts interrompue (décision du gérant du 01/01) : pas de couches venues du mois précédent et pas de point zéro ce mois-là
    chaineInterrompue: !graine && !(etat.couchesFin && etat.couchesFin.length) ? { mois: etat.interruptionMois || mois, prixMoisPrecedent: (tarifDuMois(o, c, moisPrecedent(mois)) || {}).prix } : null,
    livraisons: receptions.map((r) => ({ date: r.date_visite, litres: r.quantite_mesuree_l, cout: r.cout_achat_par_litre == null ? null : r.cout_achat_par_litre, cas: r.cas || null, ligneId: r.id, position: positionLivraison(o, graine, r), jaugeAvantL: r.jaugeage_avant_l == null ? null : r.jaugeage_avant_l })),
    ventes: classement.ventes, tracesLignes, joursAttendus, tarifDuMois: tarifDuMois(o, c, mois),
  };
}
function calculer(o) {
  const carbs = o.carburants || CARBURANTS, lignes = [], ignores = [];
  const pzMois = o.pointZero && o.pointZero.date ? o.pointZero.date.slice(0, 7) : null;
  const etat = {}; carbs.forEach((c) => { etat[c] = { couchesFin: null, couchesFinEnregistrees: null, chaineEnregistreeComplete: true, historique: [] }; });
  const cumuls = {}; carbs.forEach((c) => { cumuls[c] = { coutEur: C.fr(0), moisCalcules: 0, moisSansEffetTarif: [] }; });
  o.mois.forEach((mois) => {
    if (pzMois && mois < pzMois) { ignores.push({ mois, motif: 'avant_le_point_zero' }); return; }
    carbs.forEach((c) => {
      const entree = entreesDuMois(o, c, mois, etat[c]);
      const resultat = C.coutDesVentesDuMois(entree);
      lignes.push({ mois, carburant: c, resultat });
      if (resultat.statut === 'ok') {
        etat[c] = { couchesFin: resultat.couchesFin, couchesFinEnregistrees: resultat.couchesFinEnregistrees, chaineEnregistreeComplete: resultat.chaineEnregistreeComplete, historique: resultat.synthese.soldeAExpliquer.historique };
        const et = resultat.synthese.effetTarif;
        if (et.disponible) { cumuls[c].coutEur = cumuls[c].coutEur.plus(et.exact.coutEur); cumuls[c].moisCalcules++; } else cumuls[c].moisSansEffetTarif.push(mois);
      } else etat[c] = { couchesFin: null, couchesFinEnregistrees: null, chaineEnregistreeComplete: false, historique: etat[c].historique, interruptionMois: etat[c].interruptionMois || mois };   // une chaîne rompue : le mois suivant n'invente pas ses couches
    });
  });
  return { site: o.site, lignes, ignores, cumuls };
}

// ---------- le tableau : une ligne par mois et par carburant ----------
const NOMS = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
const ETATS = { calcule: 'calculé', estime: 'estimé', non_calculable: 'non calculable' };
const groupe = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fE = (x) => { if (x === null || x === undefined) return 'n. d.'; const [e, c] = Math.abs(x).toFixed(2).split('.'); return (x < 0 ? '−' : x > 0 ? '+' : '') + groupe(e) + ',' + c + ' €'; };
const fL = (x) => { if (x === null || x === undefined) return 'n. d.'; const [e, c] = String(Math.round(Math.abs(x) * 1000) / 1000).split('.'); return (x > 0 ? '+' : x < 0 ? '−' : '') + groupe(e) + (c ? ',' + c : '') + ' L'; };
const fD = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
function ligneTableau(l) {
  const s = l.resultat.synthese, ee = s.effetEcart, et = s.effetTarif, so = s.soldeAExpliquer, cv = s.couverture;
  const motifs = s.etat === 'non_calculable' ? [s.libelleMotif || s.motifs[0]] : (s.libellesCauses || []);
  const couvert = cv.de ? fD(cv.de) + ' au ' + fD(cv.a) + ' (' + cv.joursCouverts + '/' + cv.joursAttendus + ' jours)' : 'aucun jour couvert';
  let ecart = 'aucun écart calculé';
  if (ee && ee.disponible) {
    if (ee.intervalle) ecart = 'écart entre ' + fL(ee.ecartL.min) + ' et ' + fL(ee.ecartL.max) + (ee.phrase ? ' ; ' + ee.phrase.texte : '');
    else ecart = fL(ee.ecartL) + ' (' + (ee.ecartPct === null ? 'n. d.' : String(ee.ecartPct).replace('.', ',') + ' %') + ')' + (ee.jaugeageAVerifier ? ' ; ' + C.LIBELLE_JAUGEAGE : '') + (ee.phrase ? ' ; ' + ee.phrase.texte : '')
      + (l.carburant === 'gnr' && typeof ee.niveauAttenduL === 'number' ? ' ; stock attendu ' + fL(ee.niveauAttenduL) + ' pour un niveau mesuré de ' + fL(ee.niveauMesureL) : '');   // GNR (décision du gérant du 01/01, question 19) : le stock attendu s\'affiche à côté du calcul sur le niveau mesuré
  } else if (ee && ee.motif) ecart = 'écart non déterminé (' + ee.motif + ')';
  // contrôle du GNR : jaugeage juste avant chaque livraison comparé au stock de la chaîne (jamais dans le coût)
  (s.controleJaugeAvantLivraison || []).forEach((k) => { ecart += ' ; contrôle avant la livraison du ' + fD(k.date) + ' : jaugé ' + fL(k.jaugeAvantL) + ', chaîne ' + fL(k.stockChaineL) + ', écart ' + fL(k.ecartL) + (k.approximatif ? ' (ventes le jour de la livraison : approximatif)' : ''); });
  return {
    mois: l.mois, carburant: NOMS[l.carburant], etat: ETATS[s.etat], motifs: motifs.join(' ; ') || '-', couvert,
    sourceTarif: et && et.disponible ? et.sourceTarif.libelle : '-', effetTarif: et && et.disponible ? fE(et.margeEur) + ' de marge (' + fE(et.coutEur) + ' sur le coût)' : 'non disponible',
    ecart, litresAExpliquer: l.resultat.litresAExpliquer === null || l.resultat.litresAExpliquer === undefined ? 'n. d.' : fL(l.resultat.litresAExpliquer),
    solde: so && so.litres !== null ? fL(so.litres) + ' (nouveau : ' + fL(so.ecartNouveauL) + ')' : 'n. d.' + (so && so.motif ? ' (' + so.motif + ')' : ''),
    manquantes: s.ventesManquantes.jours.length ? s.ventesManquantes.jours.map(fD).join(', ') + ' : marge partielle' : 'aucune',
  };
}
const COLONNES = [['mois', 'Mois'], ['carburant', 'Carburant'], ['etat', 'État'], ['motifs', 'Motifs'], ['couvert', 'Dates couvertes'], ['sourceTarif', 'Source du tarif'], ['effetTarif', 'Effet des changements de tarif'],
  ['ecart', 'Écart de jauge et effet possible'], ['litresAExpliquer', 'Litres à vérifier'], ['solde', 'Solde à expliquer'], ['manquantes', 'Dates manquantes']];
function tableau(calcul) {
  const out = ['Tableau du coût des ventes à partir du stock du 1er. Site : ' + calcul.site + '. Lecture seule, aucune valeur écrite en base.', ''];
  calcul.lignes.forEach((l) => {
    const t = ligneTableau(l);
    out.push(COLONNES.map(([k, nom]) => nom + ' : ' + t[k]).join('\n  ').replace(/^/, '- '));
    out.push('');
  });
  if (calcul.ignores.length) out.push('Mois ignorés : ' + calcul.ignores.map((i) => i.mois + ' (' + i.motif + ')').join(', '), '');
  Object.keys(calcul.cumuls).forEach((c) => {
    const x = calcul.cumuls[c];
    out.push('Cumul de l\'effet des changements de tarif, ' + NOMS[c] + ' : ' + fE(x.coutEur.oppose().euros()) + ' de marge sur ' + x.moisCalcules + ' mois calculé(s) (addition des mois, chacun au tarif de son mois)' + (x.moisSansEffetTarif.length ? ' ; sans tarif : ' + x.moisSansEffetTarif.join(', ') : '') + '.');
  });
  return out.join('\n') + '\n';
}
const enJson = (calcul) => JSON.stringify({ format: 'nexus-cout-stock-debut-mois/sortie-1', site: calcul.site, ignores: calcul.ignores, cumuls: Object.fromEntries(Object.keys(calcul.cumuls).map((c) => [c, { coutEur: calcul.cumuls[c].coutEur.euros(), margeEur: calcul.cumuls[c].coutEur.oppose().euros(), moisCalcules: calcul.cumuls[c].moisCalcules }])),
  lignes: calcul.lignes.map((l) => ({ mois: l.mois, carburant: l.carburant, statut: l.resultat.statut, motif: l.resultat.motif, synthese: l.resultat.synthese })) }, (k, v) => (k === 'exact' ? undefined : v), 2);

// ---------- ligne de commande ----------
const AIDE = 'Usage : node outils/tableau-cout-stock-debut-mois.js <instantane.json> [--sortie <tableau.txt>] [--json <detail.json>]\n'
  + 'Lecture seule, sans connexion. Format de l\'instantané : docs/conception/marge-cout-stock-debut-mois-instantane.md\n';
function main(argv, io) {
  io = io || { lire: (f) => fs.readFileSync(f, 'utf8'), ecrire: (f, t) => fs.writeFileSync(f, t, 'utf8'), sortie: (t) => process.stdout.write(t), erreur: (t) => process.stderr.write(t) };
  const args = argv.slice(), opts = {}; let entree = null;
  while (args.length) {
    const a = args.shift();
    if (a === '--aide' || a === '-h') { io.sortie(AIDE); return 0; }
    if (a === '--sortie' || a === '--json') { const v = args.shift(); if (!v) { io.erreur('option ' + a + ' sans valeur\n'); return 2; } opts[a.slice(2)] = v; }
    else if (a.startsWith('--')) { io.erreur('option inconnue : ' + a + '\n' + AIDE); return 2; }
    else if (entree === null) entree = a;
    else { io.erreur('un seul fichier d\'entrée est attendu\n'); return 2; }
  }
  if (!entree) { io.erreur('aucun fichier d\'instantané donné\n' + AIDE); return 2; }
  for (const k of ['sortie', 'json']) if (opts[k] && path.resolve(opts[k]) === path.resolve(entree)) { io.erreur('refus : le fichier de sortie est le fichier d\'entrée\n'); return 2; }
  let texte;
  try { texte = io.lire(entree); } catch (e) { io.erreur('lecture impossible : ' + e.message + '\n'); return 2; }
  const lu = lireInstantane(texte);
  if (!lu.ok) { io.erreur('Instantané refusé (' + lu.erreurs.length + ' erreur(s)) :\n' + lu.erreurs.map((e) => ' - ' + e).join('\n') + '\n'); return 2; }
  const calcul = calculer(lu.instantane), t = tableau(calcul);
  io.sortie(t);
  if (opts.sortie) io.ecrire(opts.sortie, t);
  if (opts.json) io.ecrire(opts.json, enJson(calcul));
  return 0;
}

module.exports = { FORMAT, validerInstantane, lireInstantane, entreesDuMois, calculer, tableau, ligneTableau, enJson, main };
if (require.main === module) process.exit(main(process.argv.slice(2)));
