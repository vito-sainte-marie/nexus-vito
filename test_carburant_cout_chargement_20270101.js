'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : épreuves du CHARGEMENT EN MÉMOIRE (nexus-carburant-cout-chargement.js), avec leurs MUTANTS.
// Données FICTIVES (Station A, fictive, docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json). Aucune base, aucun réseau : le client est une maquette en mémoire.
// Ce que ces épreuves NE prouvent PAS : les politiques (RLS) réelles ni la forme exacte des colonnes en base (lues dans les migrations du dépôt, non exécutées).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
// La qualification des journées (même code que l'écran) : le chargeur la lit sur l'objet global, comme la page
global.NexusCarburantsQualification = require('./marge-outils-epreuves.js').chargerMoteurEtQualification().Q;

const FICHIER = path.join(__dirname, 'nexus-carburant-cout-chargement.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
const I = require('./nexus-carburant-cout-instantane.js');
require('./nexus-carburant-moteur.js'); const MOTEUR = globalThis.NexusCarburantMoteur;   // la MÊME source des bornes de quart que l'écran Carburants (fenetreQuartLarge)
const EXEMPLE = JSON.parse(fs.readFileSync(path.join(__dirname, 'docs', 'conception', 'marge-cout-stock-debut-mois-exemple-fictif.json'), 'utf8'));
const copie = (x) => JSON.parse(JSON.stringify(x));
let COURANT = SRC;
function charger(texte) { COURANT = texte; const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); return m.exports; }

// Lignes « de la base » déduites de l'exemple fictif (le chemin inverse de construireInstantane)
function lignesDepuisExemple(ex) {
  const o = copie(ex), pz = o.pointZero;
  const references = [{ id: 'ref1', date: pz.date, heure: '05:00:00', statut: 'valide' }];
  const referenceLignes = Object.keys(pz.lignes).map((c) => ({ id: 'rl-' + c, reference_id: 'ref1', carburant: c, stock_reel: pz.lignes[c].litres, cout_initial_par_litre: pz.lignes[c].cout }));
  const visites = o.receptions.map((r) => ({ id: 'v-' + r.id, date_visite: r.date_visite, statut: r.statut, heure_debut: r.heure_debut ? r.heure_debut + ':00' : null }));
  const lignesReception = o.receptions.map((r) => ({ id: r.id, visite_id: 'v-' + r.id, carburant: r.carburant, quantite_mesuree_l: r.quantite_mesuree_l, cout_achat_par_litre: r.cout_achat_par_litre }));
  const mesures = o.receptions.filter((r) => r.jaugeage_avant_l != null).map((r) => ({ visite_id: 'v-' + r.id, carburant: r.carburant, jaugeage_avant_l: r.jaugeage_avant_l }));
  return { site: o.site, fuseau: o.fuseau, jusquAu: '2026-12-31', carburants: o.carburants, quarts: o.quarts, references, referenceLignes, releves: o.releves, ventes: o.ventes, visites, lignesReception, mesures, tarifs: o.tarifs, traces: o.traces };
}

// Colonnes RÉELLES de la table des traces (migration 20261230200000) : l'horodatage s'appelle cree_le, pas created_at. Un select hors de cette liste échoue comme PostgREST (42703).
const COLONNES_REELLES = { carburant_cout_revalorisations: ['id', 'site', 'cible_type', 'ligne_id', 'stock_reference_ligne_id', 'tarif_id', 'visite_id', 'date_visite', 'date_effet', 'carburant', 'cout_avant', 'cout_apres', 'vente_avant', 'vente_apres', 'override_avant', 'override_apres', 'source_avant_id', 'source_apres_id', 'detail_avant', 'detail_apres', 'source', 'reference_piece', 'reference_tarif', 'motif', 'auteur_id', 'auteur_libelle', 'lot', 'annule_la_correction_id', 'cree_le'] };
// Client maquette : reproduit eq, neq, lte, in, not, order, range ; enregistre chaque appel (pour prouver lecture seule et filtre par site)
function client(tables, journal, plus) {
  plus = plus || {};
  return {
    from(nom) {
      journal.push({ from: nom });
      const etat = { filtres: [] };
      const q = {
        select(cols) { journal.push({ select: nom }); q._cols = cols; return q; },
        eq(c, v) { etat.filtres.push((r) => r[c] === v); journal.push({ eq: nom + '.' + c }); return q; },
        neq(c, v) { etat.filtres.push((r) => r[c] !== v); return q; },
        lte(c, v) { etat.filtres.push((r) => r[c] <= v); return q; },
        in(c, vs) { etat.filtres.push((r) => vs.indexOf(r[c]) >= 0); return q; },
        not() { return q; }, order() { return q; },
        maybeSingle() { return Promise.resolve({ data: (tables[nom] || []).filter((r) => etat.filtres.every((f) => f(r)))[0] || null, error: plus.erreur === nom ? { message: 'refus' } : null }); },
        range(a, b) { q._r = [a, b]; return q; },
        then(ok, ko) {
          if (plus.erreur === nom) return Promise.resolve({ data: null, error: { message: 'refus' } }).then(ok, ko);
          if (plus.silence && plus.silence.indexOf(nom) >= 0) return Promise.resolve({ data: [], error: null }).then(ok, ko);   // la RLS ne renvoie PAS d'erreur : 0 ligne, en silence
          const reel = COLONNES_REELLES[nom], absentes = reel && q._cols ? String(q._cols).split(',').map((c) => c.trim()).filter((c) => reel.indexOf(c) < 0) : [];
          if (absentes.length) return Promise.resolve({ data: null, error: { code: '42703', message: 'colonne absente : ' + absentes.join(',') } }).then(ok, ko);
          let l = (tables[nom] || []).filter((r) => etat.filtres.every((f) => f(r)));
          if (q._r) l = l.slice(q._r[0], q._r[1] + 1);
          if (q._cols && q._cols !== '*') { const cols = String(q._cols).split(',').map((c) => c.trim()); l = l.map((r) => { const o = {}; cols.forEach((c) => { o[c] = r[c]; }); return o; }); }   // comme PostgREST : seules les colonnes demandées reviennent
          return Promise.resolve({ data: l, error: null }).then(ok, ko);
        },
      };
      return q;
    },
  };
}
// La table réelle nomme l'horodatage de la trace cree_le (migration 20261230200000) ; l'instantané le nomme created_at.
const GERANT_A = { role: 'gerant', site_id: 'station-a', consultation_externe: false };
const traceEnBase = (site) => (x) => { const o = Object.assign({ site }, x); o.cree_le = o.created_at; delete o.created_at; return o; };
const tablesDe = (l, site) => ({
  carburant_stock_references: l.references.map((x) => Object.assign({ site }, x)), carburant_stock_reference_lignes: l.referenceLignes.map((x) => Object.assign({ site }, x)),
  carburant_reception_visites: l.visites.map((x) => Object.assign({ site }, x)), carburant_reception_visite_lignes: l.lignesReception, carburant_reception_mesures: l.mesures,
  carburant_releves: l.releves.map((x) => Object.assign({ site }, x)), audits_caisse: l.ventes.map((x) => Object.assign({ site }, x)),
  carburant_tarifs_achat: l.tarifs.map((x) => Object.assign({ site }, x)), carburant_cout_revalorisations: l.traces.map(traceEnBase(site)),
  station_config: [{ site, fuseau_horaire: l.fuseau, horaires: { quart1: { normal: l.quarts['1'].debut, fin_normal: l.quarts['1'].fin } } }],
});

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : les lignes de la base donnent l\'instantané de l\'outil : MÊMES résultats que l\'outil sur l\'exemple fictif, par mois et par carburant', (L) => {
  const l = lignesDepuisExemple(EXEMPLE), o = L.construireInstantane(l);
  assert.strictEqual(I.validerInstantane(o).length, 0, I.validerInstantane(o).join(' | '));
  assert.strictEqual(JSON.stringify(I.calculer(o)), JSON.stringify(I.calculer(EXEMPLE)), 'même série de mois que l\'outil');
  assert.deepStrictEqual(o.mois, ['2026-11', '2026-12']);
  assert.strictEqual(o.pointZero.mesure_le, EXEMPLE.pointZero.mesure_le, 'heure de la mesure du point zéro (05:00 locale = 09:00Z)');
});
ep('2 : l\'heure de la mesure du point zéro : heure locale convertie avec le fuseau (règle du fuseau, pas un décalage fixe) ; absente : aucune heure inventée', (L) => {
  assert.strictEqual(L.instantDepuisHeureLocale('2026-11-01', '05:00:00', 'America/Martinique'), '2026-11-01T09:00:00Z');
  assert.strictEqual(L.instantDepuisHeureLocale('2026-07-01', '13:30', 'Europe/Paris'), '2026-07-01T11:30:00Z');
  assert.strictEqual(L.instantDepuisHeureLocale('2026-12-01', '13:30', 'Europe/Paris'), '2026-12-01T12:30:00Z', 'l\'hiver n\'a pas le décalage de l\'été');
  const l = lignesDepuisExemple(EXEMPLE); l.references[0].heure = null;
  assert.strictEqual(L.construireInstantane(l).pointZero.mesure_le, undefined);
  assert.strictEqual(L.heureCourte('13:30:00'), '13:30'); assert.strictEqual(L.heureCourte(null), null);
});
ep('3 : réceptions : visite en cours ou annulée écartée ; heure de début en HH:MM locale (jamais un instant) ; jaugeage avant livraison pour le GNR seulement', (L) => {
  const l = lignesDepuisExemple(EXEMPLE);
  l.visites.push({ id: 'v-x', date_visite: '2026-12-05', statut: 'en_cours', heure_debut: '10:00:00' }); l.lignesReception.push({ id: 'lr-x', visite_id: 'v-x', carburant: 'go', quantite_mesuree_l: 999, cout_achat_par_litre: 1 });
  l.visites.push({ id: 'v-y', date_visite: '2026-12-06', statut: 'annulee_doublon', heure_debut: null }); l.lignesReception.push({ id: 'lr-y', visite_id: 'v-y', carburant: 'go', quantite_mesuree_l: 999, cout_achat_par_litre: 1 });
  l.mesures.push({ visite_id: 'v-lr-gnr-1', carburant: 'gnr', jaugeage_avant_l: 2300 }, { visite_id: 'v-lr-go-3', carburant: 'go', jaugeage_avant_l: 7000 });
  const o = L.construireInstantane(l);
  assert.ok(!o.receptions.some((r) => r.id === 'lr-x' || r.id === 'lr-y'), 'une visite en cours ou annulée en doublon n\'est pas une livraison');
  assert.strictEqual(o.receptions.find((r) => r.id === 'lr-gnr-1').jaugeage_avant_l, 2300);
  assert.strictEqual(o.receptions.find((r) => r.id === 'lr-go-3').jaugeage_avant_l, undefined, 'le GO n\'est pas contrôlé');
  o.receptions.filter((r) => r.heure_debut).forEach((r) => assert.ok(/^\d{2}:\d{2}$/.test(r.heure_debut)));
  assert.strictEqual(I.validerInstantane(o).length, 0);
});
ep('4 : lecture seule, filtrée par site, session du compte : uniquement des select ; chaque table lue est filtrée par le site ; les lignes d\'un autre site ne passent pas', async (L) => {
  const l = lignesDepuisExemple(EXEMPLE), tables = tablesDe(l, 'station-a');
  tables.audits_caisse = tables.audits_caisse.concat([{ site: 'station-b', date: '2026-12-02', quart: '1', litrage_gazole: 123456, litrage_sp95: null, litrage_gnr: 0 }]);
  tables.carburant_cout_revalorisations = tables.carburant_cout_revalorisations.concat([{ site: 'station-b', cible_type: 'tarif_achat', tarif_id: 't-go-11', source: 'lettre_fournisseur', cree_le: '2026-12-31T00:00:00Z' }, { site: 'station-a', cible_type: 'stock_initial', tarif_id: null, ligne_id: null, source: 'facture', reference_tarif: null, cree_le: '2026-12-30T00:00:00Z' }]);
  const journal = [], r = await L.chargerInstantane(client(tables, journal), 'station-a', { jusquAu: '2026-12-31', carburants: EXEMPLE.carburants, moteur: MOTEUR, compte: GERANT_A });
  assert.deepStrictEqual(r.erreurs, []); assert.ok(r.instantane);
  const lues = journal.filter((j) => j.from).map((j) => j.from).sort();
  assert.deepStrictEqual(Array.from(new Set(lues)).sort(), ['station_config', 'audits_caisse', 'carburant_cout_revalorisations', 'carburant_releves', 'carburant_reception_mesures', 'carburant_reception_visite_lignes', 'carburant_reception_visites', 'carburant_stock_reference_lignes', 'carburant_stock_references', 'carburant_tarifs_achat', 'station_fermetures'].sort());
  assert.ok(!r.instantane.ventes.some((v) => v.litrage_gazole === 123456), 'le litrage d\'un autre site n\'entre pas');
  assert.ok(!r.instantane.traces.some((t) => t.created_at === '2026-12-31T00:00:00Z'), 'la trace d\'un autre site n\'entre pas');
  assert.ok(!r.instantane.traces.some((t) => t.cible_type === 'stock_initial'), 'une trace de stock initial (écrite par l\'outil) ne fait pas refuser l\'instantané et n\'y entre pas');
  ['station_config', 'audits_caisse', 'carburant_releves', 'carburant_reception_visites', 'carburant_tarifs_achat', 'carburant_cout_revalorisations', 'carburant_stock_references', 'carburant_stock_reference_lignes', 'station_fermetures'].forEach((t) => assert.ok(journal.some((j) => j.eq === t + '.site'), 'filtre par site sur ' + t));
  assert.strictEqual(JSON.stringify(I.calculer(r.instantane)), JSON.stringify(I.calculer(EXEMPLE)), 'lu par la maquette : mêmes résultats que l\'outil');
  const sans = COURANT.replace(/\/\/[^\n]*/g, '');
  assert.ok(!/\.(insert|update|upsert|delete|rpc)\s*\(/.test(sans), 'aucune écriture ni rpc');
  assert.ok(!/service_role|SERVICE_ROLE|serviceKey|process\.env/.test(sans), 'jamais de clé de service');
});
ep('5 : une lecture refusée (droit) ou en erreur : aucun instantané partiel, l\'erreur est rendue avec le nom de la lecture', async (L) => {
  const l = lignesDepuisExemple(EXEMPLE), tables = tablesDe(l, 'station-a');
  const r = await L.chargerInstantane(client(tables, [], { erreur: 'carburant_cout_revalorisations' }), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: GERANT_A });
  assert.strictEqual(r.instantane, null); assert.deepStrictEqual(r.erreurs, ['traces']);
});
ep('5 ter : station_fermetures refusée ou en erreur : aucun instantané partiel, l\'erreur est nommée « fermetures » ; table lue avec le filtre de site ; fermeture active transportée, annulée ignorée', async (L) => {
  const l = lignesDepuisExemple(EXEMPLE), tables = tablesDe(l, 'station-a');
  const r = await L.chargerInstantane(client(tables, [], { erreur: 'station_fermetures' }), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: GERANT_A });
  assert.strictEqual(r.instantane, null); assert.deepStrictEqual(r.erreurs, ['fermetures']);
  tables.station_fermetures = [
    { id: 'f1', site: 'station-a', date_debut: '2026-12-20', date_fin: '2026-12-20', motif: 'ferie', annule_de: null },
    { id: 'f2', site: 'station-a', date_debut: '2026-12-22', date_fin: '2026-12-22', motif: 'ferie', annule_de: null }, { id: 'f3', site: 'station-a', date_debut: '2026-12-22', date_fin: '2026-12-22', motif: 'ferie', annule_de: 'f2' },
    { id: 'f4', site: 'station-b', date_debut: '2026-12-10', date_fin: '2026-12-10', motif: 'ferie', annule_de: null }];
  const journal = [], ok = await L.chargerInstantane(client(tables, journal), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: GERANT_A });
  assert.deepStrictEqual(ok.erreurs, []); assert.deepStrictEqual(ok.instantane.fermetures, [{ du: '2026-12-20', au: '2026-12-20', motif: 'ferie' }]);
  assert.ok(journal.some((j) => j.eq === 'station_fermetures.site'), 'filtre par site sur station_fermetures');
  assert.strictEqual(JSON.stringify(ok.instantane.quarts_attendus), JSON.stringify(global.NexusCarburantsQualification.quartsAttendusDepuisHoraires(tables.station_config[0].horaires)), 'quarts attendus : la MÊME fonction que l\'écran, sur les mêmes horaires');
  const sansQ = global.NexusCarburantsQualification; delete global.NexusCarburantsQualification;
  try { const e = await L.chargerInstantane(client(tables, []), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: GERANT_A }); assert.deepStrictEqual(e.erreurs, ['qualification']); assert.strictEqual(e.instantane, null); } finally { global.NexusCarburantsQualification = sansQ; }
});

ep('6 : heures des quarts : la MÊME source que l\'écran Carburants (bornes larges de fenetreQuartLarge : normal = début, fin_normal = fin, étendu prioritaire) ; horaires absents ou incomplets : aucune heure inventée', (L) => {
  const H = { quart1: { normal: '05:45', fin_normal: '12:40' }, quart2: { normal: '12:40', fin_normal: '20:00', etendu: '12:30', fin_etendu: '20:15' }, autre: { normal: '01:00' } };
  assert.deepStrictEqual(L.quartsDepuisHoraires(H, 'America/Martinique', MOTEUR), { 1: { debut: '05:45', fin: '12:40' }, 2: { debut: '12:30', fin: '20:15' } });
  assert.strictEqual(L.quartsDepuisHoraires(null, 'America/Martinique', MOTEUR), null);
  assert.strictEqual(L.quartsDepuisHoraires({ quart1: { normal: '05:45' } }, 'America/Martinique', MOTEUR), null, 'sans fin : le moteur ne reconnaît pas le quart, rien n\'est inventé');
  assert.strictEqual(L.quartsDepuisHoraires(H, null, MOTEUR), null, 'sans fuseau : aucune heure');
  assert.strictEqual(L.quartsDepuisHoraires(H, 'Pas/Un_Fuseau', MOTEUR), null, 'fuseau inconnu : le moteur ne reconnaît aucun quart, rien n\'est inventé');
  const l = lignesDepuisExemple(EXEMPLE), o = L.construireInstantane(Object.assign({}, l, { quarts: L.quartsDepuisHoraires(H, l.fuseau, MOTEUR) }));
  assert.deepStrictEqual(o.quarts, { 1: { debut: '05:45', fin: '12:40' }, 2: { debut: '12:30', fin: '20:15' } });
  const sans = L.construireInstantane(Object.assign({}, l, { quarts: null }));
  assert.strictEqual(sans.quarts, undefined, 'horaires absents : pas de quarts, ventes « inconnues », mois « estimé » par la fonction pure');
  const mixte = L.quartsDepuisHoraires({ quart1: { normal: '05:45', fin_normal: '12:40' }, quart2: { normal: '12:40' } }, 'America/Martinique', MOTEUR);
  assert.deepStrictEqual(mixte, { 1: { debut: '05:45', fin: '12:40' } }, 'un quart incomplet est ignoré, l\'autre reste');
});

// LOT 2 : la base REFUSE EN SILENCE. Ces épreuves SIMULENT la RLS (un client qui rend 0 ligne sans erreur pour les tables refusées) d'après le test de rôles de Guardian sur Test (01/01) ; elles ne prouvent pas la RLS elle-même.
const RLS_EMPLOYE = ['audits_caisse', 'carburant_cout_revalorisations'];                                     // caissier, pompiste : ventes et traces à 0 ligne
const RLS_CREATEUR_AUTRE_SITE = ['carburant_reception_visites', 'carburant_reception_visite_lignes', 'carburant_reception_mesures', 'audits_caisse', 'carburant_cout_revalorisations'];   // relevés et tarifs lisibles, le reste à 0
const mondeA = () => tablesDe(lignesDepuisExemple(EXEMPLE), 'station-a');
ep('7 : un compte qui n\'est ni gérant ni manager : REFUS (code stable), jamais « aucune vente » ; aucune lecture n\'est même tentée', async (L) => {
  for (const role of ['caissier', 'pompiste', 'renfort', 'employe', '', null, undefined]) {
    const journal = [], r = await L.chargerInstantane(client(mondeA(), journal, { silence: RLS_EMPLOYE }), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: { role, site_id: 'station-a', consultation_externe: false } });
    assert.strictEqual(r.instantane, null, 'rôle ' + role); assert.deepStrictEqual(r.erreurs, ['lecture_non_autorisee']); assert.strictEqual(r.refus, true); assert.strictEqual(r.tronque, false);
    assert.deepStrictEqual(journal, [], 'aucune table lue pour un refus');
  }
  const sans = await L.chargerInstantane(client(mondeA(), []), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR });
  assert.deepStrictEqual(sans.erreurs, ['lecture_non_autorisee'], 'sans compte : refus (jamais une lecture par défaut)');
  // ce que la base aurait répondu à ce compte : 0 vente, 0 trace, sans erreur : le chargeur NE LE LIT PAS comme une absence de ventes
  const silencieux = client(mondeA(), [], { silence: RLS_EMPLOYE }), lu = await silencieux.from('audits_caisse').select('date').eq('site', 'station-a');
  assert.deepStrictEqual(lu.data, []); assert.strictEqual(lu.error, null);
});
ep('8 : un créateur qui consulte un AUTRE site, ou un compte d\'un autre site : REFUS, jamais un instantané partiel (relevés et tarifs lus, ni réceptions, ni ventes, ni traces)', async (L) => {
  const cas = [['créateur en consultation externe', { role: 'manager', site_id: 'station-a', consultation_externe: true }], ['compte d\'un autre site', { role: 'manager', site_id: 'station-b', consultation_externe: false }], ['gérant d\'un autre site', { role: 'gerant', site_id: 'station-b', consultation_externe: false }]];
  for (const [nom, compte] of cas) {
    const journal = [], r = await L.chargerInstantane(client(mondeA(), journal, { silence: RLS_CREATEUR_AUTRE_SITE }), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte });
    assert.strictEqual(r.instantane, null, nom); assert.deepStrictEqual(r.erreurs, ['lecture_non_autorisee'], nom); assert.strictEqual(r.refus, true); assert.deepStrictEqual(journal, [], nom + ' : aucune lecture');
  }
});
ep('9 : à l\'inverse, un gérant ou un manager du site lu dont les ventes sont réellement VIDES (un mois sans vente) n\'est PAS refusé : instantané rendu, ventes vides', async (L) => {
  for (const role of ['gerant', 'manager']) {
    const T = mondeA(); T.audits_caisse = []; T.carburant_cout_revalorisations = [];
    const r = await L.chargerInstantane(client(T, []), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: { role, site_id: 'station-a', consultation_externe: false } });
    assert.deepStrictEqual(r.erreurs, [], role); assert.ok(r.instantane, role + ' : pas de refus à tort'); assert.deepStrictEqual(r.instantane.ventes, []); assert.notStrictEqual(r.refus, true);
  }
  assert.strictEqual(L.lectureAutorisee({ role: 'manager', site_id: 'station-a', consultation_externe: false }, 'station-a'), true);
  assert.strictEqual(L.lectureAutorisee({ role: 'gerant', site_id: 'station-a' }, 'station-a'), true, 'consultation_externe absent : site du compte');
});

ep('10 : heure du point zéro SANS colonne heure : relevé du même jour aux stocks ÉGAUX (exact), sinon created_at du même jour local, sinon inconnue ; jamais un choix entre plusieurs relevés', async (L) => {
  const base = lignesDepuisExemple(EXEMPLE), D = '2026-11-01', dep = base.referenceLignes.find((x) => x.carburant === 'go').stock_reel, gnr = base.referenceLignes.find((x) => x.carburant === 'gnr').stock_reel;
  const releve = (o) => Object.assign({ date: D, mesure_le: D + 'T09:00:00Z', created_at: D + 'T09:05:00Z', stock_reel_go_cuve1: dep - 100, stock_reel_go_cuve2: 100, stock_reel_sp95: 7, stock_reel_gnr: gnr }, o || {});
  const mesure = (ref, releves) => { const l = copie(base); l.references = [Object.assign({ id: 'ref1', date: D, statut: 'valide', heure: null, created_at: null }, ref || {})]; l.releves = releves || []; return L.construireInstantane(l).pointZero.mesure_le; };
  assert.strictEqual(mesure({ heure: '05:00:00' }, [releve({ mesure_le: D + 'T10:30:00Z' })]), D + 'T09:00:00Z', 'la colonne heure de la référence passe avant tout');
  assert.strictEqual(mesure({}, [releve({ mesure_le: D + 'T09:20:00Z' })]), D + 'T09:20:00Z', 'référence sans heure, relevé identique (GO = les deux cuves, exact) : l\'heure du relevé est reprise');
  assert.strictEqual(mesure({}, [releve({ stock_reel_gnr: gnr + 1 })]), undefined, 'relevé aux stocks différents (même d\'un seul litre, pour un seul carburant) : ignoré');
  assert.strictEqual(mesure({}, [releve({ stock_reel_go_cuve1: dep - 99 })]), undefined, 'GO : la somme des deux cuves doit être égale, exactement');
  assert.strictEqual(mesure({}, [releve({ stock_reel_go_cuve2: null })]), undefined, 'GO : une cuve seule n\'est jamais une somme partielle');
  assert.strictEqual(mesure({}, [releve({ date: '2026-11-02' })]), undefined, 'relevé d\'un AUTRE jour : ignoré, même aux stocks égaux');
  assert.strictEqual(mesure({}, [releve({ mesure_le: D + 'T09:20:00Z' }), releve({ mesure_le: D + 'T11:00:00Z' })]), undefined, 'plusieurs relevés identiques : ambigu, on n\'en choisit pas un');
  assert.strictEqual(mesure({}, [releve({ mesure_le: null })]), undefined, 'relevé identique sans mesure_le : pas d\'heure à reprendre');
  assert.strictEqual(mesure({}, [releve({ stock_reel_gnr: gnr + 1, mesure_le: D + 'T09:20:00Z' }), releve({ mesure_le: D + 'T11:00:00Z' })]), D + 'T11:00:00Z', 'deux relevés dont UN SEUL est identique : celui-là');
  // created_at de la référence : le même JOUR LOCAL (fuseau), pas le même jour UTC
  assert.strictEqual(mesure({ created_at: D + 'T12:30:00Z' }), D + 'T12:30:00Z', 'created_at du même jour local');
  assert.strictEqual(mesure({ created_at: '2026-11-02T02:00:00Z' }), '2026-11-02T02:00:00Z', 'le 02/11 à 02:00 UTC est le 01/11 à 22:00 à la Martinique : même jour local');
  assert.strictEqual(mesure({ created_at: '2026-11-02T12:00:00Z' }), undefined, 'created_at d\'un autre jour : ignoré');
  assert.strictEqual(mesure({ created_at: '2026-11-01T02:00:00Z' }), undefined, 'le 01/11 à 02:00 UTC est le 31/10 au soir à la Martinique : autre jour local');
  assert.strictEqual(mesure({ created_at: D + 'T12:30:00Z' }, [releve({ mesure_le: D + 'T09:20:00Z' })]), D + 'T09:20:00Z', 'le relevé identique passe avant created_at');
  assert.strictEqual(mesure({ created_at: D + 'T12:30:00Z' }, [releve({ stock_reel_gnr: gnr + 1 })]), D + 'T12:30:00Z', 'relevé différent ignoré : created_at du même jour');
  assert.strictEqual(mesure({}, []), undefined, 'aucune heure : inconnue, jamais inventée');
  assert.ok(L.construireInstantane(Object.assign(copie(base), { references: [{ id: 'ref1', date: D, statut: 'valide', heure: null, created_at: null }], releves: [] })).pointZero, 'le point zéro existe, seule son heure est inconnue');
  return (async () => {
    // par le chargeur : created_at est bien DEMANDÉ dans la requête des références (le client ne rend que les colonnes demandées)
    const l = copie(base); l.references = [{ id: 'ref1', date: D, statut: 'valide', heure: null, created_at: D + 'T12:30:00Z' }]; l.releves = [];
    const r = await L.chargerInstantane(client(tablesDe(l, 'station-a'), []), 'station-a', { jusquAu: '2026-12-31', moteur: MOTEUR, compte: GERANT_A });
    assert.deepStrictEqual(r.erreurs, []); assert.strictEqual(r.instantane.pointZero.mesure_le, D + 'T12:30:00Z', 'created_at lu dans la requête des références');
  })();
});

async function jouer(L) {
  const echecs = [];
  for (const [nom, f] of EPREUVES) { try { await f(L); } catch (e) { echecs.push([nom, e]); } }
  return echecs;
}
const MUTANTS = [
  ['une lecture sans filtre de site', ".from('carburant_cout_revalorisations').select('cible_type,tarif_id,ligne_id,source,reference_tarif,cree_le').eq('site', siteId)", ".from('carburant_cout_revalorisations').select('cible_type,tarif_id,ligne_id,source,reference_tarif,cree_le')", [4]],
  ['les ventes d\'un autre site lues', ".select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr').eq('site', siteId)", ".select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr')", [4]],
  ['visite en cours comptée comme livraison', "if (!v || STATUTS_VISITE_EXCLUS.indexOf(v.statut) >= 0) return;", "if (!v) return;", [3]],
  ['heure locale lue comme un instant UTC', "if (ref.heure) return instantDepuisHeureLocale(ref.date, ref.heure, fuseau);", "if (ref.heure) return ref.date + 'T' + heureCourte(ref.heure) + ':00Z';", [1]],
  ['décalage fixe au lieu de la règle du fuseau', "let t = voulu; for (let k = 0; k < 2; k++) t += voulu - local(t);", "let t = voulu + 4 * 3600000;", [2]],
  ['jaugeage avant livraison aussi pour le GO', "if (j != null && x.carburant === 'gnr') r.jaugeage_avant_l = j;", "if (j != null) r.jaugeage_avant_l = j;", [3]],
  ['traces du lot D non lues', ".from('carburant_cout_revalorisations')", ".from('carburant_tarifs_achat')", [4]],
  ['erreur de lecture avalée', "if (erreurs.length) return { instantane: null, erreurs, tronque };", "if (false) return { instantane: null, erreurs, tronque };", [5]],
  ['étendu non prioritaire', 'const q = horaires[k], debut = heureCourte(q.etendu || q.normal), fin = heureCourte(q.fin_etendu || q.fin_normal);', 'const q = horaires[k], debut = heureCourte(q.normal), fin = heureCourte(q.fin_normal);', [6]],
  ['quart non reconnu par le moteur accepté', 'if (!Moteur.fenetreQuartLarge(horaires, k, \'2026-01-15\', fuseau)) return;', '', [6]],
  ['la trace lue sur created_at (colonne absente de la table, qui la nomme cree_le)', ".select('cible_type,tarif_id,ligne_id,source,reference_tarif,cree_le').eq('site', siteId).order('cree_le', { ascending: true })", ".select('cible_type,tarif_id,ligne_id,source,reference_tarif,created_at').eq('site', siteId).order('created_at', { ascending: true })", [4]],
  ['les traces de stock initial ne sont pas écartées (le format les refuse)', "filter((t) => t.cible_type === 'tarif_achat' || t.cible_type === 'ligne_reception').map(", "map(", [4]],
  ['refus présenté comme absence de ventes (le rôle n\'est plus vérifié)', "    || ROLES_LECTURE.indexOf(compte.role) < 0\n", "", [7]],
  ['sans compte, la lecture passe', "const refus = !compte\n", "const refus = false\n", [7]],
  ['créateur sur un autre site lu comme un compte du site', "    || compte.consultation_externe === true\n", "", [8]],
  ['compte d\'un autre site lu comme un compte du site', "    || compte.site_id !== siteId;", ";", [8]],
  ['un manager refusé à tort', "const ROLES_LECTURE = ['gerant', 'manager'];", "const ROLES_LECTURE = ['gerant'];", [9]],
  ['tout le monde refusé', "if (!lectureAutorisee(options.compte, siteId)) return", "if (!lectureAutorisee(options.compte, siteId) || true) return", [4, 9]],
  ['des ventes vides prises pour un refus', "if (erreurs.length) return { instantane: null, erreurs, tronque };", "if (erreurs.length || !ventes.length) return { instantane: null, erreurs: ['lecture_non_autorisee'], tronque };", [9]],
  ['la reprise de l\'heure du relevé identique disparaît', "if (egaux.length === 1 && egaux[0].mesure_le &&", "if (false && egaux[0].mesure_le &&", [10]],
  ['relevé aux stocks différents accepté (tolérance de 5 L)', "n.egal(CC.fr(x.stock_reel))", "Math.abs(n.nombre() - Number(x.stock_reel)) < 5", [10]],
  ['relevé d\'un autre jour accepté', "releves || []).filter((r) => r.date === ref.date && lignes.every(", "releves || []).filter((r) => lignes.every(", [10]],
  ['plusieurs relevés identiques : le premier est choisi', "egaux.length === 1 && egaux[0].mesure_le", "egaux.length >= 1 && egaux[0].mesure_le", [10]],
  ['created_at repris sans regarder le jour local', "ref.created_at && jourLocalDe(ref.created_at, fuseau) === ref.date", "ref.created_at", [10]],
  ['jour de created_at pris en UTC', "jourLocalDe(ref.created_at, fuseau) === ref.date", "ref.created_at.slice(0, 10) === ref.date", [10]],
  ['created_at passe avant le relevé identique', "  if (ref.heure) return instantDepuisHeureLocale(ref.date, ref.heure, fuseau);\n", "  if (ref.heure) return instantDepuisHeureLocale(ref.date, ref.heure, fuseau);\n  if (ref.created_at && jourLocalDe(ref.created_at, fuseau) === ref.date) return new Date(Date.parse(ref.created_at)).toISOString().replace('.000Z', 'Z');\n", [10]],
  ['GO : une cuve seule comptée comme le niveau', "c === 'go' ? (r.stock_reel_go_cuve1 != null && r.stock_reel_go_cuve2 != null ? CC.fr(r.stock_reel_go_cuve1).plus(CC.fr(r.stock_reel_go_cuve2)) : null)", "c === 'go' ? (r.stock_reel_go_cuve1 != null ? CC.fr(r.stock_reel_go_cuve1) : null)", [10]],
  ['created_at non demandé dans la requête des références', "select('id,date,heure,statut,created_at')", "select('id,date,heure,statut')", [10]],
  ['fermetures : une lecture sans filtre de site', ".from('station_fermetures').select('id,site,date_debut,date_fin,motif,annule_de').eq('site', siteId)", ".from('station_fermetures').select('id,site,date_debut,date_fin,motif,annule_de')", [5]],
  ['fermetures : erreur de lecture prise pour aucune fermeture', "const fermetures = await lire('fermetures',", "const fermetures = await lire('fermetures_ignorees',", [5]],
  ['quarts attendus non transportés dans l\'instantané', "  if (l.quartsAttendus) o.quarts_attendus = l.quartsAttendus;", "  void l.quartsAttendus;", [5]],
  ['écriture ajoutée', "const STATUTS_VISITE_EXCLUS", "const ecrire = (c) => c.from('x').insert({}); const STATUTS_VISITE_EXCLUS", [4]],
  ['clé de service lue', "const PAGE = 1000,", "const cle = process.env.SUPABASE_SERVICE_ROLE_KEY; const PAGE = 1000,", [4]],
];
(async () => {
  const ref = await jouer(charger(SRC));
  EPREUVES.forEach(([nom]) => { const e = ref.find((x) => x[0] === nom); console.log(e ? '✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 4).join('\n    ') : '✓ ' + nom); });
  if (ref.length) { console.log('\n' + ref.length + ' épreuve(s) en échec : les mutants ne sont pas joués.'); process.exit(1); }
  let non = 0;
  for (const [nom, de, vers, attendues] of MUTANTS) {
    const n = SRC.split(de).length - 1;
    if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); non++; continue; }
    let echecs; try { echecs = await jouer(charger(SRC.replace(de, () => vers))); } catch (e) { echecs = [['0 chargement', e]]; }
    const num = echecs.map((x) => Number(x[0].split(' ')[0])), manquants = (attendues || []).filter((k) => num.indexOf(k) < 0);
    if (!echecs.length) { non++; console.log('✗ mutant SURVIVANT « ' + nom + ' »'); }
    else if (manquants.length) { non++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + num.join(', ') + ')'); }
    else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + num.join(', ') + ')');
  }
  if (non) { console.log('\n' + non + ' mutant(s) non conforme(s)'); process.exit(1); }
  console.log('\n' + EPREUVES.length + ' épreuves, ' + MUTANTS.length + ' mutants : tous tués.');
})();
