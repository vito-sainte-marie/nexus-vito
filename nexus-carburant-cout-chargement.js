'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : CHARGEMENT EN MÉMOIRE de l'équivalent de l'instantané, avec la SESSION du compte connecté.
// LECTURE SEULE : uniquement des SELECT, jamais d'écriture, jamais de rpc, JAMAIS de clé de service (le client reçu est celui de la page).
// Droits et isolation multisite INCHANGÉS : chaque lecture est filtrée par site ET soumise aux politiques (RLS) du compte. Aucun privilège nouveau.
// Tables lues : station_config (horaires, fuseau), audits_caisse, carburant_releves, carburant_reception_visites, carburant_reception_visite_lignes, carburant_reception_mesures,
// carburant_tarifs_achat, carburant_cout_revalorisations (trace du lot D : lecture_manager_gerant_meme_site), carburant_stock_references(+_lignes), station_config.
// Deux parties : construireInstantane (PURE : des lignes lues vers l'instantané, même format que l'outil) et chargerInstantane (les lectures).
// L'instantané construit est validé par le MÊME module que l'outil (nexus-carburant-cout-instantane.js) : l'écran et l'outil ne peuvent pas diverger.
(function (global) {
const CC = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./nexus-carburant-cout-couches.js') : global.NexusCarburantCoutCouches;   // fractions exactes (comparaison de stocks sans tolérance)
const I = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./nexus-carburant-cout-instantane.js') : global.NexusCarburantCoutInstantane;
const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon'];
const PAGE = 1000, MAX_PAGES = 60, LOT_IDS = 100;

// heure locale « HH:MM[:SS] » (colonne time de la base) vers « HH:MM », ou null
const heureCourte = (h) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(h == null ? '' : h)); return m ? m[1].padStart(2, '0') + ':' + m[2] : null; };
// date locale + heure locale + fuseau vers l'instant UTC (ISO). Aucun décalage fixe : la règle du fuseau à cette date.
function instantDepuisHeureLocale(date, heure, fuseau) {
  const h = heureCourte(heure); if (!h) return null;
  const [a, mo, j] = date.split('-').map(Number), [hh, mm] = h.split(':').map(Number);
  const voulu = Date.UTC(a, mo - 1, j, hh, mm);
  const local = (t) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).reduce((o, x) => { o[x.type] = x.value; return o; }, {}); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute); };
  let t = voulu; for (let k = 0; k < 2; k++) t += voulu - local(t);
  return new Date(t).toISOString().replace('.000Z', 'Z');
}
const moisDe = (d) => d.slice(0, 7);
// jour local (AAAA-MM-JJ) d'un instant ISO, avec la règle du fuseau à cet instant ; null si l'instant est illisible
function jourLocalDe(iso, fuseau) {
  const t = Date.parse(iso); if (!iso || Number.isNaN(t) || !fuseau) return null;
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)), g = (k) => p.find((x) => x.type === k).value;
  return g('year') + '-' + g('month') + '-' + g('day');
}
// niveau d'un relevé pour un carburant, en fraction exacte : GO = les DEUX cuves (jamais une somme partielle), absent : null
function niveauReleve(r, c) {
  const v = c === 'go' ? (r.stock_reel_go_cuve1 != null && r.stock_reel_go_cuve2 != null ? CC.fr(r.stock_reel_go_cuve1).plus(CC.fr(r.stock_reel_go_cuve2)) : null) : (r[c === 'sp95' ? 'stock_reel_sp95' : 'stock_reel_gnr'] != null ? CC.fr(r[c === 'sp95' ? 'stock_reel_sp95' : 'stock_reel_gnr']) : null);
  return v;
}
// HEURE DE MESURE DU POINT ZÉRO, sans rien inventer, dans cet ordre :
//  1. la colonne `heure` de la référence (heure locale, avec sa date et le fuseau) ;
//  2. sinon `mesure_le` du RELEVÉ DU MÊME JOUR dont les stocks sont ÉGAUX (égalité exacte, tolérance nulle) aux lignes de la référence, pour CHAQUE carburant de la référence (GO : les deux cuves) ;
//     s'il y en a PLUSIEURS, ou si un stock diffère, ou si ce relevé n'a pas de mesure_le : on n'en choisit pas un, on passe au 3 ;
//  3. sinon `created_at` de la référence, s'il tombe le même jour local que sa date ;
//  4. sinon l'heure reste INCONNUE (pas de mesure_le).
function heureDuPointZero(ref, lignesRef, releves, fuseau) {
  if (ref.heure) return instantDepuisHeureLocale(ref.date, ref.heure, fuseau);
  const lignes = (lignesRef || []).filter((x) => ['go', 'sp95', 'gnr'].indexOf(x.carburant) >= 0 && x.stock_reel != null);
  if (lignes.length) {
    const egaux = (releves || []).filter((r) => r.date === ref.date && lignes.every((x) => { const n = niveauReleve(r, x.carburant); return n !== null && n.egal(CC.fr(x.stock_reel)); }));
    if (egaux.length === 1 && egaux[0].mesure_le && !Number.isNaN(Date.parse(egaux[0].mesure_le))) return new Date(Date.parse(egaux[0].mesure_le)).toISOString().replace('.000Z', 'Z');
  }
  if (ref.created_at && jourLocalDe(ref.created_at, fuseau) === ref.date) return new Date(Date.parse(ref.created_at)).toISOString().replace('.000Z', 'Z');
  return null;
}
function moisEntre(debut, fin) { const o = []; let [a, m] = debut.split('-').map(Number); const [fa, fm] = fin.split('-').map(Number); while (a < fa || (a === fa && m <= fm)) { o.push(a + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; a++; } } return o; }

// lignes : { site, fuseau, jusquAu, quarts, references: [{id,date,heure,created_at,statut?}], referenceLignes: [{reference_id,carburant,stock_reel,cout_initial_par_litre}],
//            releves, ventes, visites: [{id,date_visite,statut,heure_debut}], lignesReception: [{id,visite_id,carburant,quantite_mesuree_l,cout_achat_par_litre}],
//            mesures: [{visite_id,carburant,jaugeage_avant_l}], tarifs, traces }
function construireInstantane(l) {
  const refs = (l.references || []).filter((r) => !r.statut || r.statut === 'valide' || r.statut === 'actif');
  const lignesParRef = {}; (l.referenceLignes || []).forEach((x) => { (lignesParRef[x.reference_id] = lignesParRef[x.reference_id] || []).push(x); });
  // point zéro actif : la référence valide la plus récente qui porte une valeur initiale (coût) ; une seule, comme pour les lecteurs existants
  const candidates = refs.filter((r) => (lignesParRef[r.id] || []).some((x) => x.cout_initial_par_litre != null)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  let pointZero = null;
  if (candidates.length) {
    const r = candidates[0], lignes = {};
    (lignesParRef[r.id] || []).forEach((x) => { if (x.cout_initial_par_litre != null && ['go', 'sp95', 'gnr'].indexOf(x.carburant) >= 0) lignes[x.carburant] = { litres: Number(x.stock_reel), cout: Number(x.cout_initial_par_litre) }; });
    // heure de la mesure : voir heureDuPointZero (heure de la référence, relevé identique du même jour, created_at du même jour local, sinon inconnue : jamais inventée)
    const mesure = heureDuPointZero(r, lignesParRef[r.id], l.releves, l.fuseau);
    pointZero = { date: r.date, lignes };
    if (mesure) pointZero.mesure_le = mesure;
  }
  const mesParVisite = {}; (l.mesures || []).forEach((m) => { if (m.jaugeage_avant_l == null) return; const k = m.visite_id + '|' + m.carburant; mesParVisite[k] = (mesParVisite[k] || 0) + Number(m.jaugeage_avant_l); });
  const visites = {}; (l.visites || []).forEach((v) => { visites[v.id] = v; });
  const receptions = [];
  (l.lignesReception || []).forEach((x) => {
    const v = visites[x.visite_id]; if (!v || STATUTS_VISITE_EXCLUS.indexOf(v.statut) >= 0) return;
    const r = { id: x.id, date_visite: v.date_visite, statut: v.statut, carburant: x.carburant, quantite_mesuree_l: x.quantite_mesuree_l == null ? 0 : Number(x.quantite_mesuree_l), cout_achat_par_litre: x.cout_achat_par_litre == null ? null : Number(x.cout_achat_par_litre) };
    const h = heureCourte(v.heure_debut); if (h) r.heure_debut = h;
    const j = mesParVisite[x.visite_id + '|' + x.carburant]; if (j != null && x.carburant === 'gnr') r.jaugeage_avant_l = j;
    receptions.push(r);
  });
  const debut = pointZero ? moisDe(pointZero.date) : moisDe((l.ventes || []).map((v) => v.date).sort()[0] || l.jusquAu);
  const o = {
    format: I.FORMAT, site: l.site, fuseau: l.fuseau, carburants: l.carburants || ['go', 'sp95', 'gnr'], mois: moisEntre(debut, moisDe(l.jusquAu)),
    jusqu_au: l.jusquAu, pointZero, releves: l.releves || [], ventes: l.ventes || [], receptions, tarifs: l.tarifs || [], traces: l.traces || [],
  };
  if (l.quarts) o.quarts = l.quarts;
  if (l.quartsAttendus) o.quarts_attendus = l.quartsAttendus;
  const fermetures = fermeturesActives(l.fermetures, l.site);
  if (fermetures.length) o.fermetures = fermetures;
  return o;
}

// FERMETURES DÉCLARÉES : station_fermetures est en AJOUT SEUL ; une ligne dont annule_de désigne une autre l'ANNULE (les deux sortent). Seules les lignes de CE site comptent (le filtre de la requête ne dispense pas de le redire ici).
function fermeturesActives(lignes, site) {
  const rows = Array.isArray(lignes) ? lignes.filter((r) => r && r.site === site) : [];
  const annulees = new Set(rows.filter((r) => r.annule_de).map((r) => r.annule_de));
  return rows.filter((r) => !r.annule_de && !annulees.has(r.id) && r.date_debut && r.date_fin).map((r) => ({ du: r.date_debut, au: r.date_fin, motif: r.motif || 'autre' }));
}

// Heures des quarts : MÊME source que l'écran Carburants (décision de Guardian du 01/01 : une seule source). station_config.horaires : quartN.normal = DÉBUT, quartN.fin_normal = FIN,
// `etendu` / `fin_etendu` prioritaires quand ils existent : ce sont les bornes LARGES de nexus-carburant-moteur.js (fenetreQuartLarge, qui les convertit en instants avec le fuseau du site).
// Rien n'est dérivé ici : un quart que fenetreQuartLarge ne reconnaît pas n'a pas d'heures (ses ventes seront « inconnues », le mois « estimé »).
function quartsDepuisHoraires(horaires, fuseau, Moteur) {
  if (!horaires || !fuseau || !Moteur || typeof Moteur.fenetreQuartLarge !== 'function') return null;
  const out = {};
  Object.keys(horaires).forEach((k) => {
    const m = /^quart(\d+)$/i.exec(k); if (!m) return;
    if (!Moteur.fenetreQuartLarge(horaires, k, '2026-01-15', fuseau)) return;
    const q = horaires[k], debut = heureCourte(q.etendu || q.normal), fin = heureCourte(q.fin_etendu || q.fin_normal);
    if (debut && fin) out[m[1]] = { debut, fin };
  });
  return Object.keys(out).length ? out : null;
}

// ---------- lectures (session du compte, filtrées par site) ----------
async function lirePages(construire) {
  const out = [];
  for (let p = 0; p < MAX_PAGES; p++) {
    const { data, error } = await construire().range(p * PAGE, p * PAGE + PAGE - 1);
    if (error) return { data: out, erreur: error, tronque: false };
    const l = data || []; out.push.apply(out, l);
    if (l.length < PAGE) return { data: out, erreur: null, tronque: false };
  }
  return { data: out, erreur: null, tronque: true };
}
async function lireParLots(ids, lire) {
  const out = [];
  for (let i = 0; i < ids.length; i += LOT_IDS) { const { data, error } = await lire(ids.slice(i, i + LOT_IDS)); if (error) return { data: out, erreur: error }; out.push.apply(out, data || []); }
  return { data: out, erreur: null };
}
// LECTURE AUTORISÉE ? La base REFUSE EN SILENCE (0 ligne, pas une erreur) les ventes et les traces à tout compte qui n'est ni gérant ni manager du site lu, et un créateur qui consulte un AUTRE site ne lit ni réceptions, ni ventes, ni traces
// alors que relevés et tarifs lui sont lisibles (test de rôles de Guardian sur Test, 01/01). Sans cette garde, ce refus serait pris pour une absence de ventes, ou donnerait un instantané PARTIEL.
// Le compte vient de la page (nexusRequireAuth : ligne `employees` du compte connecté : role, site_id, consultation_externe) ; il est vérifié AVANT toute lecture. Sans compte : refus.
const ROLES_LECTURE = ['gerant', 'manager'];
function lectureAutorisee(compte, siteId) {
  const refus = !compte
    || ROLES_LECTURE.indexOf(compte.role) < 0
    || compte.consultation_externe === true
    || compte.site_id !== siteId;
  return !refus;
}
// options : { jusquAu: 'AAAA-MM-JJ' (jour de la station, jour en cours EXCLU par l'appelant), compte: { role, site_id, consultation_externe } (obligatoire), fuseau, quarts (facultatif), carburants (facultatif : les trois par défaut) }
// Un refus rend { instantane: null, erreurs: ['lecture_non_autorisee'], tronque: false, refus: true } sans aucune lecture : l'écran dit « lecture impossible (lecture_non_autorisee) », jamais « aucune vente ».
async function chargerInstantane(client, siteId, options) {
  const { jusquAu } = options;
  if (!lectureAutorisee(options.compte, siteId)) return { instantane: null, erreurs: ['lecture_non_autorisee'], tronque: false, refus: true };
  const erreurs = []; let tronque = false;
  const lire = async (nom, p) => { const r = await p; if (r.erreur) erreurs.push(nom); if (r.tronque) tronque = true; return r.data || []; };
  const config = await client.from('station_config').select('horaires,fuseau_horaire').eq('site', siteId).maybeSingle();
  if (config.error) erreurs.push('configuration');
  const fuseau = options.fuseau || (config.data && config.data.fuseau_horaire) || null;
  if (!fuseau) erreurs.push('fuseau');
  // Quarts attendus : la MÊME fonction que l'écran (quartsAttendusDepuisHoraires de nexus-carburants-p0-fixes.js), sur les mêmes horaires
  const qualification = options.qualification || global.NexusCarburantsQualification;
  if (!qualification) erreurs.push('qualification');
  const quartsAttendus = qualification ? qualification.quartsAttendusDepuisHoraires(config.data && config.data.horaires) : null;
  const quarts = options.quarts || quartsDepuisHoraires(config.data && config.data.horaires, fuseau, options.moteur || global.NexusCarburantMoteur);
  const references = await lire('references', lirePages(() => client.from('carburant_stock_references').select('id,date,heure,statut,created_at').eq('site', siteId).order('date', { ascending: true }).order('id', { ascending: true })));
  const referenceLignes = await lire('lignes_references', lirePages(() => client.from('carburant_stock_reference_lignes').select('id,reference_id,carburant,stock_reel,cout_initial_par_litre').eq('site', siteId).order('id', { ascending: true })));
  const visites = await lire('visites', lirePages(() => STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites').select('id,date_visite,statut,heure_debut').eq('site', siteId).lte('date_visite', jusquAu)).order('date_visite', { ascending: true }).order('id', { ascending: true })));
  const ids = visites.map((v) => v.id);
  const lignesReception = await lire('lignes_reception', lireParLots(ids, (lot) => client.from('carburant_reception_visite_lignes').select('id,visite_id,carburant,quantite_mesuree_l,cout_achat_par_litre').in('visite_id', lot)));
  const mesures = await lire('mesures', lireParLots(ids, (lot) => client.from('carburant_reception_mesures').select('visite_id,carburant,jaugeage_avant_l').in('visite_id', lot)));
  const releves = await lire('releves', lirePages(() => client.from('carburant_releves').select('date,mesure_le,created_at,stock_reel_go_cuve1,stock_reel_go_cuve2,stock_reel_sp95,stock_reel_gnr').eq('site', siteId).lte('date', jusquAu).order('date', { ascending: true })));
  const ventes = await lire('ventes', lirePages(() => client.from('audits_caisse').select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr').eq('site', siteId).lte('date', jusquAu).order('date', { ascending: true }).order('quart', { ascending: true })));
  const fermetures = await lire('fermetures', lirePages(() => client.from('station_fermetures').select('id,site,date_debut,date_fin,motif,annule_de').eq('site', siteId).order('date_debut', { ascending: true }).order('id', { ascending: true })));
  const tarifs = await lire('tarifs', lirePages(() => client.from('carburant_tarifs_achat').select('id,carburant,date_effet,date_fin,source_type,prix_achat_par_litre,created_at').eq('site', siteId).order('date_effet', { ascending: true }).order('id', { ascending: true })));
  // La colonne de la table s'appelle cree_le (migration 20261230200000) ; l'instantané la nomme created_at comme les autres horodatages : renommée ici, une seule fois.
  const tracesBrutes = await lire('traces', lirePages(() => client.from('carburant_cout_revalorisations').select('cible_type,tarif_id,ligne_id,source,reference_tarif,cree_le').eq('site', siteId).order('cree_le', { ascending: true })));
  // La table porte aussi des traces « stock_initial » (l'outil de revalorisation du point zéro) : elles ne décident d'aucun coût de vente (le coût du point zéro se lit sur la ligne de référence) et le format de l'instantané ne les connaît pas.
  const traces = tracesBrutes.filter((t) => t.cible_type === 'tarif_achat' || t.cible_type === 'ligne_reception').map((t) => ({ cible_type: t.cible_type, tarif_id: t.tarif_id, ligne_id: t.ligne_id, source: t.source, reference_tarif: t.reference_tarif, created_at: t.cree_le }));
  if (erreurs.length) return { instantane: null, erreurs, tronque };
  const instantane = construireInstantane({ site: siteId, fuseau, jusquAu, carburants: options.carburants || null, quarts, references, referenceLignes, releves, ventes, visites, lignesReception, mesures, tarifs, traces, fermetures, quartsAttendus });
  const verdict = I.lireInstantane(JSON.stringify(instantane));
  if (!verdict.ok) return { instantane: null, erreurs: ['instantané refusé : ' + verdict.erreurs.slice(0, 3).join(' ; ')], tronque };
  return { instantane: verdict.instantane, erreurs: [], tronque };
}

const API = { fermeturesActives, heureDuPointZero, jourLocalDe, lectureAutorisee, ROLES_LECTURE, quartsDepuisHoraires, construireInstantane, chargerInstantane, instantDepuisHeureLocale, heureCourte, moisEntre };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.NexusCarburantCoutChargement = API;
})(typeof window !== 'undefined' ? window : globalThis);
