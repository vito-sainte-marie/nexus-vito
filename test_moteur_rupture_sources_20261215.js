// Lot « moteur de dépendances », incrément 2 (fiche docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md ; request-47) :
// la carte rupture réelle (R-STOCK-REEL-RUPTURE) déclare ses dépendances dans `sources`.
//
// Ce qu'elle prouve, sur des relevés FICTIFS et un jour FIXE (2026-12-14), avec les chargeurs réels et un client simulé :
//   - chaque carte porte DEUX entrées au schéma de la fiche (§1, huit clés exactement, rien d'autre) : `releve_stock`, date la plus récente du groupe
//     (celle de `stock_date`), et `releve_stock_plus_ancien`, date la plus ancienne du groupe (arbitrage A5) ;
//   - `fraicheur` reprend le verdict existant (NexusClassement.ruptureRecente, rendu par le chargeur) : 'fraiche' sur la carte récente, 'ancienne' sur
//     l'autre ; 'inconnue' si aucune date n'est lue, ou si le jour de la station est inconnu (jamais 'ancienne', classement inchangé) ; null avec un référentiel null si le module de classement manque (règle 2) ;
//   - le référentiel est LU sur la constante existante RUPTURE_FRAICHEUR_JOURS (la changer dans le contexte change le référentiel), jamais recopié ;
//   - `date_lecture` est celle de l'incrément 1 (réponse de nexus_stock_lire_etat), recopiée par le chargeur sur les deux entrées des deux cartes ;
//   - témoin : retirer la ligne `sources` du normaliseur laisse toutes les autres clés de la carte identiques, octet pour octet.
// Ce qu'elle NE mesure PAS : le rendu de Cockpit (aucun écran ne lit encore `sources`), le calcul du jour de la station (simulé ici : fixe, ou inconnu), la lecture réelle du Stock Engine
// en base. L'identité à l'octet des autres champs sur la référence `.avant.json` est éprouvée par test_moteur_dependances_identite_20261215.js.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const SITE = 'site-fictif', AUJ = '2026-12-14';
const jm = (k) => new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString();
const jour = (k) => jm(k).slice(0, 10);
const etat = (id, k) => ({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon ' + (id % 3), actif: true, stock_reference_nature: 'reel', stock_reference: 0, stock_reel_observe: 0, stock_reel_observe_le: jm(k), stock_reference_le: jm(k), stock_reel_source: 'inventaire' });
const MODS = ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-conseiller-donnees.js', 'nexus-stock-moteur.js', 'nexus-conseiller-stock-v3.js'];
const CLES = 'cle,date_donnee,date_lecture,disponibilite,fraicheur,nature,referentiel,source';
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function contexte(sources, sansClassement, jourInconnu) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout });
  g.window = g; g.globalThis = g;
  MODS.filter((f) => !(sansClassement && f === 'nexus-conseiller-classement.js')).forEach((f) => vm.runInContext(sources[f], g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusAujourdhuiStation: async () => (jourInconnu ? null : AUJ), nexusFuseauSite: async () => 'America/Martinique' });
  return g;
}
function client(etats) {
  const rpcs = { nexus_stock_lire_etat: etats, stock_releves_derniers: [] };
  const b = (data) => { const o = {}; ['select', 'eq', 'order', 'limit', 'range', 'in', 'or', 'is', 'not', 'gte', 'lte', 'neq'].forEach((m) => { o[m] = () => o; }); o.then = (r, j) => Promise.resolve({ data: data.slice(), error: null }).then(r, j); return o; };
  return { rpc: (nom) => { if (!(nom in rpcs)) throw new Error('rpc non prévue : ' + nom); return b(rpcs[nom]); }, from: (nom) => { throw new Error('table non prévue : ' + nom); } };
}
const parCle = (c) => Object.fromEntries((c.sources || []).map((s) => [s.cle, s]));

// Le Stock Engine lit `nexusClient` (global de la page) : le client simulé y est posé avant chaque lecture.
const lireRupture = (g, etats) => { g.nexusClient = client(etats); return g.NexusConseillerDonnees.chargerCandidatsRuptureReelle(g.nexusClient, SITE, { attenteMs: 0 }); };
async function controles(sources) {
  const echecs = [], verifies = [];
  const verif = (c, m) => { verifies.push(m); if (!c) echecs.push(m); };
  // 1. Groupe mixte : deux récents (J-2, J-5), deux anciens (J-19, J-30)
  const g = contexte(sources);
  const cartes = await lireRupture(g, [etat(1, 5), etat(2, 2), etat(3, 30), etat(4, 19)]);
  const rec = cartes.find((c) => c.candidate_id === 'STOCK-REEL-RUPTURE-AGREGE-RECENT'), anc = cartes.find((c) => c.candidate_id === 'STOCK-REEL-RUPTURE-AGREGE-ANCIEN');
  verif(cartes.length === 2 && rec && anc, 'deux cartes : récente et ancienne');
  const toutes = cartes.map((c) => c.sources || []).flat();
  verif(cartes.every((c) => Array.isArray(c.sources) && c.sources.length === 2) && toutes.every((s) => Object.keys(s).sort().join() === CLES), 'chaque carte : deux entrées, huit clés exactement (schéma §1, règle 5)');
  verif(toutes.every((s) => s.source === 'nexus_stock_lire_etat' && s.nature === 'determinante' && s.disponibilite === 'lue'), 'source nexus_stock_lire_etat, déterminante, lue');
  const R = parCle(rec || {}), A = parCle(anc || {});
  verif(R.releve_stock && R.releve_stock.date_donnee === jour(2) && R.releve_stock.date_donnee === rec.stock_date, 'récente : releve_stock = date la plus récente du groupe (= stock_date)');
  verif(R.releve_stock_plus_ancien && R.releve_stock_plus_ancien.date_donnee === jour(5), 'récente : releve_stock_plus_ancien = date la plus ancienne du groupe (A5)');
  verif(A.releve_stock && A.releve_stock.date_donnee === jour(19) && A.releve_stock_plus_ancien && A.releve_stock_plus_ancien.date_donnee === jour(30), 'ancienne : J-19 la plus récente, J-30 la plus ancienne');
  verif(Object.values(R).every((s) => s.fraicheur === 'fraiche') && Object.values(A).every((s) => s.fraicheur === 'ancienne'), 'fraîcheur : verdict existant, fraiche sur la carte récente, ancienne sur l’autre');
  verif(toutes.every((s) => s.referentiel && s.referentiel.nom === 'RUPTURE_FRAICHEUR_JOURS' && s.referentiel.jours === g.NexusClassement.RUPTURE_FRAICHEUR_JOURS && Object.keys(s.referentiel).sort().join() === 'jours,nom'), 'référentiel : { nom, jours } de la constante RUPTURE_FRAICHEUR_JOURS');
  const dl = cartes.dates_lecture && cartes.dates_lecture.nexus_stock_lire_etat;
  verif(ISO.test(dl || '') && toutes.every((s) => s.date_lecture === dl), 'date_lecture : celle de l’incrément 1 (réponse de nexus_stock_lire_etat), sur les quatre entrées');
  // 2. Une seule date : les deux bornes coïncident
  const u = await lireRupture(contexte(sources), [etat(7, 3), etat(8, 3)]);
  verif(u.length === 1 && parCle(u[0]).releve_stock.date_donnee === jour(3) && parCle(u[0]).releve_stock_plus_ancien.date_donnee === jour(3), 'une seule date dans le groupe : les deux entrées la portent');
  // 3. Sans date lue : 'inconnue', jamais une date inventée (règle 2 : le référentiel existe)
  const sd = g.NexusConseiller.normaliserRuptureReelle([{ article: 'Article 9', categorie: null, stock_date: null }], false);
  verif(sd.sources.every((s) => s.date_donnee === null && s.fraicheur === 'inconnue' && s.referentiel && s.date_lecture === null), 'aucune date lue : date_donnee null, fraîcheur inconnue ; normaliseur seul : date_lecture null');
  // 4. Classement absent : ni référentiel, ni fraîcheur (règle 2)
  const gs = contexte(sources, true);
  const ss = gs.NexusConseiller.normaliserRuptureReelle([{ article: 'Article 9', categorie: null, stock_date: jour(1) }], true);
  verif(ss.sources.every((s) => s.referentiel === null && s.fraicheur === null), 'module de classement absent : référentiel null, fraîcheur null');
  // 5. Le référentiel est lu, pas recopié
  const gl = contexte(sources); const jours0 = gl.NexusClassement.RUPTURE_FRAICHEUR_JOURS;
  let lu = true; try { gl.NexusClassement.RUPTURE_FRAICHEUR_JOURS = jours0 + 2; lu = gl.NexusConseiller.normaliserRuptureReelle([{ article: 'A', stock_date: jour(1) }], true).sources[0].referentiel.jours === jours0 + 2; } catch (e) { lu = false; }
  verif(lu, 'référentiel lu sur la constante existante (la changer dans le contexte le change)');
  // 6. Jour de la station inconnu (fuseau indéterminé) : le classement existant range tout en « à compter », inchangé ; `sources` ne dit pas 'ancienne'
  const gi = contexte(sources, false, true);
  const ci = await lireRupture(gi, [etat(1, 5), etat(2, 2), etat(3, 30)]);
  const ti = ci.map((c) => c.sources || []).flat();
  verif(ci.length === 1 && ci[0].candidate_id === 'STOCK-REEL-RUPTURE-AGREGE-ANCIEN', 'jour de la station inconnu : classement existant inchangé (une carte « ancienne »)');
  verif(ti.length === 2 && ti.every((s) => s.fraicheur === 'inconnue' && s.referentiel && s.referentiel.nom === 'RUPTURE_FRAICHEUR_JOURS'), 'jour de la station inconnu : fraîcheur inconnue sur les deux entrées, jamais ancienne (référentiel conservé)');
  return { echecs, verifies };
}
function variante(base, remplacements) {
  const s = Object.assign({}, base);
  Object.keys(remplacements).forEach((f) => remplacements[f].forEach(([a, b]) => { if (s[f].indexOf(a) < 0) throw new Error('ancre absente dans ' + f + ' : ' + a); s[f] = s[f].split(a).join(b); }));
  return s;
}
const rapatrier = (x) => JSON.parse(JSON.stringify(x));

(async () => {
  const sources = {}; MODS.forEach((f) => { sources[f] = lire(f); });
  console.log('Incrément 2 : dépendances de la carte rupture');
  const R = await controles(sources);
  R.verifies.forEach((m) => ok(R.echecs.indexOf(m) < 0, m));

  console.log('Témoin : `sources` ne change aucune autre clé de la carte');
  const temoin = variante(sources, { 'nexus-conseiller.js': [['      sources: sourcesRuptureReelle(dates, recent),\n', '']] });
  const etats = [etat(1, 5), etat(2, 2), etat(3, 30), etat(4, 19), etat(5, 8), etat(6, 7)];
  const avec = rapatrier(await lireRupture(contexte(sources), etats));
  const sans = rapatrier(await lireRupture(contexte(temoin), etats));
  ok(sans.every((c) => !('sources' in c)) && avec.every((c) => 'sources' in c), 'témoin bien neutralisé (aucune entrée `sources`)');
  avec.forEach((c) => { delete c.sources; });
  let egal = true; try { assert.deepStrictEqual(avec, sans); } catch (e) { egal = false; }
  ok(egal && JSON.stringify(avec) === JSON.stringify(sans), 'sans `sources`, les cartes sont identiques (deepStrictEqual et JSON)');

  console.log('Mutants : l’épreuve doit rougir');
  const mutants = [
    ['bornes inversées (A5)', { 'nexus-conseiller.js': [["entree('releve_stock', dates[dates.length - 1]), entree('releve_stock_plus_ancien', dates[0])", "entree('releve_stock', dates[0]), entree('releve_stock_plus_ancien', dates[dates.length - 1])"]] }],
    ['fraîcheur sans le verdict existant', { 'nexus-conseiller.js': [[": recent ? 'fraiche' : 'ancienne'", ": 'fraiche'"]] }],
    ['référentiel recopié', { 'nexus-conseiller.js': [["typeof K.RUPTURE_FRAICHEUR_JOURS === 'number' ? K.RUPTURE_FRAICHEUR_JOURS : null", "typeof K.RUPTURE_FRAICHEUR_JOURS === 'number' ? 7 : null"]] }],
    ['date de lecture non recopiée', { 'nexus-conseiller-donnees.js': [['      s.date_lecture = porteur.date_lecture;\n', '']] }],
    ['jour inconnu jugé ancien', { 'nexus-conseiller-donnees.js': [["if (!porteur.jour_connu && s.fraicheur !== null) s.fraicheur = 'inconnue';", '']] }],
  ];
  for (const [nom, r] of mutants) {
    const m = await controles(variante(sources, r));
    ok(m.echecs.length > 0, 'mutant « ' + nom + ' » : rouge (' + m.echecs.length + ' contrôle(s), dont « ' + m.echecs[0] + ' »)');
  }
  console.log(n + ' épreuves');
})().catch((e) => { console.error(e && e.message); process.exitCode = 1; });
