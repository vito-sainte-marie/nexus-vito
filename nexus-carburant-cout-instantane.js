'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : ASSEMBLAGE PUR de l'instantané vers la fonction pure (validation, entrées d'un mois, calcul de la série de mois).
// Module PUR et PARTAGÉ : l'outil de lecture seule (outils/tableau-cout-stock-debut-mois.js) et le chargement en mémoire de l'écran l'utilisent TOUS LES DEUX,
// si bien que l'écran et l'outil ne peuvent pas diverger. Aucune lecture, aucune écriture, aucun réseau, aucune horloge, aucun DOM.
// Format de l'instantané : docs/conception/marge-cout-stock-debut-mois-instantane.md.
(function (global) {
const C = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./nexus-carburant-cout-couches.js') : global.NexusCarburantCoutCouches;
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
  if (o.quarts_attendus !== undefined && (!Array.isArray(o.quarts_attendus) || !o.quarts_attendus.length || !o.quarts_attendus.every((q) => typeof q === 'string' && /^\d+$/.test(q)))) pose('quarts_attendus', 'liste non vide de numéros de quart en texte, par exemple ["1", "2"]');
  if (o.fermetures !== undefined) {   // FERMETURES DÉCLARÉES (table station_fermetures, lignes non annulées), facultatif : [{ du, au, motif }]
    if (!Array.isArray(o.fermetures)) pose('fermetures', 'liste de { "du": "AAAA-MM-JJ", "au": "AAAA-MM-JJ", "motif": "ferie" }');
    else o.fermetures.forEach((f, i) => { if (!f || !dateValide(f.du) || !dateValide(f.au) || f.du > f.au || typeof f.motif !== 'string' || !f.motif.trim()) pose('fermetures.' + i, '{ "du": "AAAA-MM-JJ", "au": "AAAA-MM-JJ" (au moins du), "motif": texte }'); });
  }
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
    carbs.forEach((c) => { const l = o.pointZero && o.pointZero.lignes && o.pointZero.lignes[c]; if (l !== undefined && l !== null && typeof l !== 'object') pose('pointZero.lignes.' + c, '{ "litres": nombre, "cout": nombre } (un stock de départ aux valeurs incohérentes ne refuse PAS l\'instantané : ce carburant seul devient non calculable)'); });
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
// TARIFS EN VIGUEUR un jour donné (pied « Tarifs en vigueur » de Pilotage, Brief, Rapport) : par carburant, le tarif d'achat le plus récent à cette date (même règle de choix que tarifDuMois), avec sa date d'effet
// et sa SOURCE (même fonction que l'effet des changements de tarif : sourceDuTarif). Une lecture, aucun coût moyen, aucune valeur de stock. Carburant sans tarif : { disponible: false }.
function tarifsEnVigueur(o, jour, cles) {
  return (cles || CARBURANTS).map((c) => {
    const c0 = (o.tarifs || []).filter((t) => t.carburant === c && t.date_effet <= jour && (t.date_fin == null || t.date_fin >= jour));
    if (!c0.length) return { cle: c, disponible: false, prix: null, dateEffet: null, source: null };
    const m = c0.slice().sort((x, y) => (x.date_effet === y.date_effet ? String(y.created_at || '').localeCompare(String(x.created_at || '')) : y.date_effet.localeCompare(x.date_effet)))[0];   // le plus récent d'abord
    const trace = plusRecent((o.traces || []).filter((t) => t.cible_type === 'tarif_achat' && t.tarif_id === m.id), 'created_at');
    return { cle: c, disponible: true, prix: m.prix_achat_par_litre, dateEffet: m.date_effet, source: C.sourceDuTarif({ sourceType: m.source_type, traceSource: trace ? trace.source : null, referenceTarif: (trace && trace.reference_tarif) || m.reference_tarif || null }) };
  });
}
// Livraison du jour du point zéro : comparée à l'instant de la mesure (borne incluse : une livraison à l'instant exact de la mesure est postérieure). Sans heure de mesure ou sans heure de livraison : inconnue.
function positionLivraison(o, graine, r) {
  if (!graine || r.date_visite !== graine.date || !o.pointZero.mesure_le || r.heure_debut == null) return null;
  const m = C.heureLocale(o.pointZero.mesure_le, o.fuseau).minutes, h = C.minutesDe(r.heure_debut);
  return h >= m ? 'apres' : 'avant';
}
const dateSuivante = (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const moisPrecedent = (m) => { const [a, b] = m.split('-').map(Number); return b === 1 ? (a - 1) + '-12' : a + '-' + String(b - 1).padStart(2, '0'); };
// Stock de départ incohérent : litres absents, non numériques ou nuls ou négatifs ; coût absent, non numérique ou négatif. Le carburant concerné est non calculable le mois du point zéro (motif stock_depart_incoherent) ; la chaîne est alors interrompue à ce mois et la Q18 s'applique aux mois suivants (relevé mesuré du 1er au tarif du mois précédent, estimé) ; les autres carburants restent calculés.
// Jours de FERMETURE DÉCLARÉE : { 'AAAA-MM-JJ': motif }. Un jour fermé n'a ni caisse, ni shift, ni relevé : il n'est PAS un quart manquant (aucune caisse à zéro n'est créée) ; des ventes ce jour-là sont une CONTRADICTION signalée.
function joursFermes(o) {
  const out = {};
  ((o && o.fermetures) || []).forEach((f) => { let d = f.du, n = 0; while (d <= f.au && n < 45) { if (!out[d]) out[d] = f.motif; d = dateSuivante(d); n++; } });
  return out;
}
const stockDepartIncoherentLigne = (l) => !nombreValide(l.litres) || !nombreValide(l.cout) || C.fr(l.litres).signe() <= 0 || C.fr(l.cout).signe() < 0;
// QUARTS ATTENDUS (décision du gérant du 01/01 : « Marge partielle » tant que le quart n'est pas justifié, journée exclue avec le premier quart saisi mais HORS marge, dans l'écran ET dans l'outil).
// La règle est CELLE DE L'ÉCRAN, par le MÊME code : qualifierJourVentes (nexus-carburants-p0-fixes.js), reçu en paramètre. Une journée que cette qualification écarte pour un carburant
// (quart attendu absent ou en double, litrage absent, deux quarts identiques) ne fournit AUCUNE vente de ce carburant : elle devient « ventes manquantes », jamais des ventes reconstituées.
function qualificationDesJournees(o, options) {
  if (!o.quarts_attendus) return null;
  const q = (options && options.qualifier) || (global.NexusCarburantsQualification && global.NexusCarburantsQualification.qualifierJourVentes) || null;
  if (!q) throw new Error('quarts_attendus présent : la qualification des journées (nexus-carburants-p0-fixes.js) est requise, la même que celle de l\'écran');
  return q;
}
function entreesDuMois(o, c, mois, etat, qualifier) {
  const fuseau = o.fuseau, premier = mois + '-01';
  const pzBrut = o.pointZero && o.pointZero.lignes && o.pointZero.lignes[c] ? o.pointZero.lignes[c] : null;
  const stockDepartIncoherent = !!pzBrut && stockDepartIncoherentLigne(pzBrut) && !!o.pointZero.date && o.pointZero.date.slice(0, 7) === mois;   // le refus ne vaut QUE pour le mois du point zéro : la chaîne est interrompue là, la Q18 reprend aux mois suivants
  const pz = !stockDepartIncoherent && o.pointZero && o.pointZero.lignes && o.pointZero.lignes[c] ? { date: o.pointZero.date, litres: o.pointZero.lignes[c].litres, cout: o.pointZero.lignes[c].cout } : null;
  const graine = pz && pz.date.slice(0, 7) === mois ? Object.assign({}, pz, { avecHeure: !!(o.pointZero.mesure_le) }) : null;
  const jusqu = o.jusqu_au || '9999-12-31';
  const fermes = joursFermes(o);
  const joursAttendus = joursDuMois(mois).filter((d) => d <= jusqu && !fermes[d]);   // un jour de fermeture déclarée n'est pas attendu : il ne devient jamais « ventes manquantes »
  // relevé du 1er : le plus récent enregistré à cette date ; à défaut, le niveau dérivé d'un jour non travaillé (valeur fournie, aucun instant de mesure)
  const relevesDuJour = (o.releves || []).filter((r) => r.date === premier && niveauDuReleve(r, c) !== null);
  const rel = plusRecent(relevesDuJour, 'mesure_le') || plusRecent(relevesDuJour, 'created_at');
  const derive = (o.niveaux_derives || []).find((r) => r.date === premier && r[c] != null);
  let releve = null, classement;
  const ventesDuMois = (o.ventes || []).filter((r) => r.date.slice(0, 7) === mois), jourEcarte = {};
  if (qualifier) { const parDate = {}; ventesDuMois.forEach((r) => { (parDate[r.date] = parDate[r.date] || []).push(r); }); Object.keys(parDate).forEach((d) => { if (qualifier(parDate[d], o.quarts_attendus).ventes[c] == null) jourEcarte[d] = true; }); }
  const lignesVentes = ventesDuMois.map((r) => ({ id: r.date + '#' + r.quart, date: r.date, quart: String(r.quart), litres: jourEcarte[r.date] || r[COLONNE_VENTES[c]] == null ? null : r[COLONNE_VENTES[c]] }));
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
    grainePointZero: graine, stockDepartIncoherent,
    // chaîne des coûts interrompue (décision du gérant du 01/01) : pas de couches venues du mois précédent et pas de point zéro ce mois-là
    chaineInterrompue: !graine && !(etat.couchesFin && etat.couchesFin.length) ? { mois: etat.interruptionMois || mois, prixMoisPrecedent: (tarifDuMois(o, c, moisPrecedent(mois)) || {}).prix } : null,
    livraisons: receptions.map((r) => ({ date: r.date_visite, litres: r.quantite_mesuree_l, cout: r.cout_achat_par_litre == null ? null : r.cout_achat_par_litre, cas: r.cas || null, ligneId: r.id, position: positionLivraison(o, graine, r), jaugeAvantL: r.jaugeage_avant_l == null ? null : r.jaugeage_avant_l })),
    ventes: classement.ventes, tracesLignes, joursAttendus, tarifDuMois: tarifDuMois(o, c, mois),
  };
}
function calculer(o, options) {
  const qualifier = qualificationDesJournees(o, options);
  const carbs = o.carburants || CARBURANTS, lignes = [], ignores = [];
  const pzMois = o.pointZero && o.pointZero.date ? o.pointZero.date.slice(0, 7) : null;
  const etat = {}; carbs.forEach((c) => { etat[c] = { couchesFin: null, couchesFinEnregistrees: null, chaineEnregistreeComplete: true, historique: [] }; });
  const cumuls = {}; carbs.forEach((c) => { cumuls[c] = { coutEur: C.fr(0), moisCalcules: 0, moisSansEffetTarif: [] }; });
  o.mois.forEach((mois) => {
    if (pzMois && mois < pzMois) { ignores.push({ mois, motif: 'avant_le_point_zero' }); return; }
    carbs.forEach((c) => {
      const entree = entreesDuMois(o, c, mois, etat[c], qualifier);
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

const API = { joursFermes, stockDepartIncoherentLigne, FORMAT, CARBURANTS, COLONNE_VENTES, validerInstantane, lireInstantane, entreesDuMois, calculer, joursDuMois, tarifDuMois, tarifsEnVigueur, moisPrecedent };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.NexusCarburantCoutInstantane = API;
})(typeof window !== 'undefined' ? window : globalThis);
