// PA-3 mode 1 « projection depuis le dernier relevé de stock » (Guardian 7779088042, 7779295170, 7780203099).
// Épreuves du moteur (fonctions pures) et de l'adaptateur (lectures, rapprochement, doublons contradictoires).
// Client Supabase simulé en mémoire : aucune lecture de base, aucun outil Supabase. Écritures et RPC lèvent une erreur.
// Magasin fictif : deux sites fictifs, articles et code-barres inventés, valeurs fictives. Aucun montant ni nom réel.
// Règle 12.10 : chaque règle a son épreuve et son mutant ; un mutant porte sur le moteur (M) ou sur l'adaptateur (I).
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const D = __dirname;
const lireFichier = f => fs.readFileSync(path.join(D, f), 'utf8');
const SOURCE_IMPORT = lireFichier('nexus-achats-import.js');
const SOURCE_MOTEUR = lireFichier('nexus-achats-moteur.js');

function chargerPage() {
  const sb = { console };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  ['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js', 'nexus-stock-moteur.js']
    .forEach(f => vm.runInContext(lireFichier(f), sb, { filename: f }));
  return { mesure: sb.NexusProduitsMesure, stock: sb.NexusStock };
}
const PAGE = chargerPage();

function chargerMoteur(src) {
  const m = { exports: {} };
  new Function('module', 'exports', 'require', 'window', src)(m, m.exports, p => require(path.join(D, p)), {});
  return m.exports;
}
function chargerAdaptateur(src, moteur) {
  const m = { exports: {} };
  new Function('module', 'exports', 'require', 'window', src)(m, m.exports, p => require(path.join(D, p)), { NexusAchatsMoteur: moteur });
  return m.exports;
}

const eq = (a, b, m) => assert.strictEqual(a, b, m);
const deq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);

// ---------- magasin fictif ----------
const A = 'site-fictif-a', B = 'site-fictif-b';
const JOUR = '2026-12-16';
const V0 = ['2026-11-10', '2026-11-30'], V1 = ['2026-12-01', '2026-12-15']; // 21 + 15 = 36 jours jointifs avant le relevé
const CB = { certain: '3000000000011', tarif: '3000000000028', negatif: '3000000000035', nul: '3000000000042', pavide: '3000000000059',
  amb1: '3000000000066', amb2: '3000000000073', hors: '3000000000080', egal: '3000000000097', diff: '3000000000103', absent: '3000000000110',
  ancien: '3000000000127', brouillon: '3000000000134', inneg: '3000000000141', innul: '3000000000158', hc: '3000000000165', futur: '3000000000172' };
let nId = 0;
const vente = (site, per, article, cb, qte, pa, pv) => ({ id: ++nId, site, categorie: 'Rayon fictif', article, code_barres: cb,
  quantite: qte, prix_achat: pa, prix_vente: pv, ca: qte * pv, marge: qte * ((pv || 0) - (pa || 0)), tva: 20, periode_debut: per[0], periode_fin: per[1] });
function ventesDe(site, k) {
  return [
    vente(site, V1, 'Article Certain', CB.certain, 15 * k, 2, 3),
    vente(site, V1, 'Article Lent', null, 4, 5, 6),
    vente(site, V1, 'Article Sans Vente', null, 0, 4, 6),
    vente(site, V1, 'Article Tarif', CB.tarif, 15, 5, 4),
    vente(site, V1, 'Article Ambigu', CB.amb1, 3, 1, 2),
    vente(site, V1, 'Article Ambigu', CB.amb2, 2, 1, 2),
    vente(site, V1, 'Article Negatif', CB.negatif, 2, 1, 2),
    vente(site, V1, 'Article Nul', CB.nul, 2, 1, 2),
    vente(site, V1, 'Article PA vide', CB.pavide, 2, null, 2),
    vente(site, V1, 'Article Doublon Egal', CB.egal, 15, 1, 2),
    vente(site, V1, 'Article Doublon Diff', CB.diff, 15, 1, 2),
    vente(site, V1, 'Service fictif', null, 4, 1, 5),
    vente(site, V1, 'Article Hors Releve', CB.hors, 5, 1, 2),
    vente(site, V0, 'Article Certain', CB.certain, 21 * k, 1.8, 2.9),
    vente(site, V0, 'Article Lent', null, 5, 5, 6),
    vente(site, V0, 'Article Sans Vente', null, 0, 4, 6),
    vente(site, V0, 'Article Tarif', CB.tarif, 21, 5, 4),
    vente(site, V0, 'Article Doublon Egal', CB.egal, 21, 1, 2),
  ];
}
let nR = 0;
const rel = (site, releve_le, article, cb, q, importe_le) => ({ id: 'r' + String(++nR).padStart(3, '0'), site, releve_le, importe_le: importe_le || releve_le,
  categorie: 'Rayon fictif', article, code_barres: cb, quantite_theorique: q });
function relevesDe() {
  const t = JOUR + 'T07:00:00Z';
  return [
    rel(A, t, 'Article Certain', CB.certain, 40, JOUR + 'T08:00:00Z'),
    rel(A, t, 'Article Certain', CB.certain, 99, JOUR + 'T06:00:00Z'), // import plus ancien du même jour : écarté
    rel(A, t, 'Article Lent', null, 20), rel(A, t, 'Article Sans Vente', null, 5), rel(A, t, 'Article Tarif', CB.tarif, 10),
    rel(A, t, 'Article Ambigu', null, 7), rel(A, t, 'Article Absent', CB.absent, 9), rel(A, t, 'Article Negatif', CB.negatif, -3),
    rel(A, t, 'Article Nul', CB.nul, 0), rel(A, t, 'Article PA vide', CB.pavide, 4), rel(A, t, 'Service fictif', null, 1),
    rel(A, t, 'Article Doublon Egal', CB.egal, 6), rel(A, t, 'Article Doublon Diff', CB.diff, 8),
    rel(A, '2026-12-01T07:00:00Z', 'Article Certain', CB.certain, 500), // relevé plus ancien : jamais lu
    rel(A, '2026-12-20T07:00:00Z', 'Article Certain', CB.certain, 700), // relevé après la date d'analyse : jamais lu
    rel(B, JOUR + 'T09:00:00Z', 'Article Certain', CB.certain, 300),
  ];
}
const lot = (id, site, intention, statut, x) => Object.assign({ id, site, intention, statut, publie_le: '2026-12-16T10:00:00Z' }, x || {});
const doublon = (batch_id, numero_ligne, cb, article, q, statut) => ({ batch_id, numero_ligne, statut: statut || 'doublon_fichier',
  cle_metier: cb, valeurs: { code_barres: cb, article, quantite_theorique: q } });
function magasin() {
  return {
    products: ventesDe(A, 1).concat(ventesDe(B, 3)),
    stock_releves: relevesDe(),
    import_batches: [
      lot('v0', A, 'ventes_catalogue', 'published', { periode_debut: V0[0], periode_fin: V0[1] }),
      lot('v1', A, 'ventes_catalogue', 'published', { periode_debut: V1[0], periode_fin: V1[1] }),
      lot('sA', A, 'stock_theorique', 'published', { date_releve: JOUR }),
      lot('sAold', A, 'stock_theorique', 'published', { date_releve: '2026-12-01' }),
      lot('sAbrouillon', A, 'stock_theorique', 'draft', { date_releve: JOUR }),
      lot('b0', B, 'ventes_catalogue', 'published', { periode_debut: V0[0], periode_fin: V0[1] }),
      lot('b1', B, 'ventes_catalogue', 'published', { periode_debut: V1[0], periode_fin: V1[1] }),
      lot('sB', B, 'stock_theorique', 'published', { date_releve: JOUR }),
      lot('vR', A, 'ventes_catalogue', 'published', { date_releve: JOUR }), // lot de ventes daté du jour du relevé, sans période
    ],
    import_quality_reports: [
      { batch_id: 'v0', decision_recommandee: 'publication_recommandee', jours_manquants: [] },
      { batch_id: 'v1', decision_recommandee: 'publication_recommandee', jours_manquants: [] },
      // Relevé déconseillé (références inconnues) : jamais un déclassement du mode 1 (Guardian 7780203099).
      { batch_id: 'sA', decision_recommandee: 'publication_deconseillee', jours_manquants: [], references_inconnues: 3 },
    ],
    import_row_results: [
      doublon('sA', 5, CB.egal, 'Article Doublon Egal', '6'),      // même quantité : pas d'ambiguïté
      doublon('sA', 9, CB.diff, 'Article Doublon Diff', '5'),      // quantité différente : ambigu
      doublon('sA', 11, CB.certain, 'Article Certain', '1', 'valide'), // pas un doublon : ignoré
      doublon('sAold', 3, CB.certain, 'Article Certain', '99'),    // autre relevé : ignoré
      doublon('sAbrouillon', 4, CB.certain, 'Article Certain', '2'), // lot non publié : ignoré
      doublon('v1', 7, CB.certain, 'Article Certain', '3'),        // lot de ventes : ignoré
      doublon('vR', 8, CB.certain, 'Article Certain', '3'),        // lot de ventes du même jour : ignoré
      doublon('sB', 2, CB.egal, 'Article Doublon Egal', '1'),      // autre site : ignoré
    ],
    produits_nature_reference: [A, B].map(s => ({ id: 'n-' + s, site: s, article: 'Service fictif', nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' })),
    sites: [{ site_id: A, nom_entreprise: 'Station fictive Alpha' }, { site_id: B, nom_entreprise: 'Station fictive Beta' }],
    import_remplacements: [],
  };
}

// Guardian 7782495493 (B1, B2) : catalogue de toutes les périodes de ventes publiées closes au plus tard le jour du
// relevé. « Article Ancien » est vendu en août et au début de septembre (avant la fenêtre d'observation), jamais
// pendant ; « Article Brouillon » n'existe que dans une période non publiée ; deux références inconnues ont un stock
// négatif et nul.
const VA = ['2026-08-01', '2026-08-31'], VS = ['2026-09-01', '2026-09-10'], VB = ['2026-07-01', '2026-07-31'];
const VH = ['2026-06-01', '2026-06-30'], VH2 = ['2026-11-20', '2026-11-25'];
function magasinB1() {
  const d = magasin(), t = JOUR + 'T07:00:00Z';
  d.products.push(vente(A, VA, 'Article Ancien', CB.ancien, 3, 1.5, 2.5), vente(A, VS, 'Article Ancien', CB.ancien, 2, 2, 3),
    vente(A, VB, 'Article Brouillon', CB.brouillon, 4, 1, 2));
  d.import_batches.push(lot('vA', A, 'ventes_catalogue', 'published', { periode_debut: VA[0], periode_fin: VA[1] }),
    lot('vS', A, 'ventes_catalogue', 'published', { periode_debut: VS[0], periode_fin: VS[1] }),
    lot('vB', A, 'ventes_catalogue', 'draft', { periode_debut: VB[0], periode_fin: VB[1] }));
  d.stock_releves.push(rel(A, t, 'Article Ancien', CB.ancien, 6), rel(A, t, 'Article Brouillon', CB.brouillon, 3),
    rel(A, t, 'Article Inconnu Negatif', CB.inneg, -2), rel(A, t, 'Article Inconnu Nul', CB.innul, 0));
  // Guardian 7783603140 : deux périodes products sans aucun lot (« hors circuit d'import »). VH ne contient que
  // « Article Hors Circuit » ; VH2 recouvre la fenêtre d'observation avec des quantités énormes et un prix plus récent
  // que la dernière période publiée d'« Article Ancien » : ni ses ventes ni son prix ne doivent compter.
  d.products.push(vente(A, VH, 'Article Hors Circuit', CB.hc, 2, 1.5, 2.5),
    vente(A, VH2, 'Article Ancien', CB.ancien, 1000, 9, 10), vente(A, VH2, 'Article Certain', CB.certain, 1000, 9, 10));
  d.stock_releves.push(rel(A, t, 'Article Hors Circuit', CB.hc, 4));
  return d;
}

Object.assign(CB, { saisonPub: '3000000000189', saisonHors: '3000000000196', renomme: '3000000000202', datee: '3000000000219' });
// Construction directe du mode 1 sur le magasin B1 du site A, complété par ajout(d) qui rend des lignes de relevé.
function construireB(I, ajout, natures) {
  const d = magasinB1();
  const plus = ajout(d) || [];
  const brut = { site: A, date_analyse: JOUR, date_releve: JOUR, debut_fenetre: '2026-09-17',
    releve: d.stock_releves.filter(r => r.site === A && r.releve_le.startsWith(JOUR)).concat(plus),
    products: d.products.filter(r => r.site === A), doublons: [] };
  return I.construireMode1(brut, { lots: d.import_batches.filter(l => l.site === A), qualites: [], natures: natures || [], mesure: PAGE.mesure, horizon: 30, aujourdhui: JOUR });
}

// Décision du gérant (Guardian 7787641990) : deux montants de recharge et une carte physique d'une même catégorie fictive.
// Seuls les montants de recharge sont déclarés « Service commercial », par leur code-barres, comme le fait la fiche Produits.
Object.assign(CB, { rechargeA: '3000000000226', rechargeB: '3000000000233', carte: '3000000000240' });
const CAT_CARTES = 'Cartes prépayées fictives';
function ajoutCartes(d) {
  const t = JOUR + 'T07:00:00Z', c = (x) => Object.assign(x, { categorie: CAT_CARTES });
  d.products.push(c(vente(A, V1, 'Recharge fictive A', CB.rechargeA, 400, 0.99, 1)), c(vente(A, V1, 'Recharge fictive B', CB.rechargeB, 150, 0.99, 1)),
    c(vente(A, V1, 'Carte fictive', CB.carte, 6, 4, 5)));
  return [rel(A, t, 'Recharge fictive A', CB.rechargeA, -1500), rel(A, t, 'Recharge fictive B', CB.rechargeB, 200), rel(A, t, 'Carte fictive', CB.carte, 10)];
}
const NATURES_RECHARGE = [CB.rechargeA, CB.rechargeB].map((cb, i) => ({ id: 'nr' + i, site: A, article: 'Recharge fictive', code_barres: cb, nature: 'service_commercial',
  commentaire: null, declare_le: '2026-12-10T10:00:00Z' }));

function fauxClient(donnees, siteRls) {
  const journal = [];
  const interdit = nom => () => { throw new Error('écriture interdite : ' + nom); };
  const lotDe = id => (donnees.import_batches || []).find(l => l.id === id);
  const siteDe = r => r.site !== undefined ? r.site : r.site_id !== undefined ? r.site_id : (lotDe(r.batch_id) || {}).site;
  const champ = (r, k) => k.split('.').reduce((o, x) => (o === null || o === undefined ? undefined : o[x]), r);
  const executer = q => {
    if (!donnees[q.table]) throw new Error('table inconnue ' + q.table);
    let rows = donnees[q.table].filter(r => !siteRls || siteDe(r) === siteRls).map(r => Object.assign({}, r));
    const sel = (q.ops.find(o => o[0] === 'select') || [])[1] || '';
    if (/import_batches!inner\(/.test(sel)) rows = rows.filter(r => lotDe(r.batch_id)).map(r => Object.assign(r, { import_batches: Object.assign({}, lotDe(r.batch_id)) }));
    let debut = 0, fin = Infinity;
    const selOp = q.ops.find(o => o[0] === 'select') || [];
    const avecCompte = !!(selOp[2] && selOp[2].count === 'exact');
    q.ops.forEach(([op, k, v]) => {
      if (op === 'eq') rows = rows.filter(r => champ(r, k) === v);
      else if (op === 'in') rows = rows.filter(r => v.includes(r[k]));
      else if (op === 'gte') rows = rows.filter(r => champ(r, k) !== null && champ(r, k) !== undefined && String(champ(r, k)) >= v);
      else if (op === 'lte') rows = rows.filter(r => champ(r, k) !== null && champ(r, k) !== undefined && String(champ(r, k)) <= v);
      else if (op === 'order') rows = rows.slice().sort((x, y) => (String(x[k]) < String(y[k]) ? -1 : String(x[k]) > String(y[k]) ? 1 : 0) * (v && v.ascending === false ? -1 : 1));
      else if (op === 'range') { debut = k; fin = v + 1; }
      else if (op === 'limit') { fin = debut + k; }
    });
    // count: 'exact' : le nombre de lignes filtrées avant la plage, comme l'en-tête Content-Range de PostgREST.
    return avecCompte ? { lignes: rows.slice(debut, fin), compte: rows.length } : rows.slice(debut, fin);
  };
  const reponse = (q, unique) => {
    try {
      const x = executer(q);
      const data = Array.isArray(x) ? x : x.lignes;
      if (!unique) return Array.isArray(x) ? { data, error: null } : { data, count: x.compte, error: null };
      return data.length > 1 ? { data: null, error: { message: 'plusieurs lignes' } } : { data: data[0] || null, error: null };
    } catch (e) { return { data: null, error: { message: e.message } }; }
  };
  return {
    journal,
    rpc: interdit('rpc'),
    from(table) {
      const q = { table, ops: [] };
      journal.push(q);
      const b = {};
      // « or » est noté sans être appliqué : ces épreuves jugent le tri de construireMode1 seul (filtre JS qui reste
      // juge) ; l'exclusion des périodes à la lecture est éprouvée par test_achats_optima_perf_20261216.js.
      ['select', 'eq', 'in', 'gte', 'lte', 'or', 'order', 'range', 'limit'].forEach(op => { b[op] = (...a) => { q.ops.push([op].concat(a)); return b; }; });
      b.maybeSingle = () => { q.ops.push(['maybeSingle']); return Promise.resolve(reponse(q, true)); };
      b.insert = interdit('insert'); b.update = interdit('update'); b.upsert = interdit('upsert'); b.delete = interdit('delete');
      b.then = (ok, ko) => Promise.resolve(reponse(q, false)).then(ok, ko);
      return b;
    },
  };
}
const fauxStock = () => ({ invaliderCache() {}, stockPourUsage: PAGE.stock.stockPourUsage, chargerEtat: async () => [] });
async function vueMode1(I, siteRls, donnees, extra) {
  const client = fauxClient(donnees || magasin(), siteRls);
  const v = await I.chargerVue(client, { site_id: A }, Object.assign({ stock: fauxStock(), mesure: PAGE.mesure, mode1: true,
    dateAnalyse: JOUR, aujourdhui: JOUR, horizon: 30 }, extra || {}));
  return { client, v, m: v.mode1 };
}
const refDe = (m, libelle) => {
  const r = m.references.find(x => x.libelle === libelle);
  assert.ok(r, 'référence ' + libelle);
  const a = m.agregat.references.find(x => x.id === r.id);
  return Object.assign({}, r, { agregee: a });
};
const val = q => q && q.valeur;
const P = (debut, fin, lignes, extra) => Object.assign({ debut, fin, lignes: lignes === undefined ? 5 : lignes }, extra || {});
const entree = (stock, pa, pv, q, d, h) => ({ stock, pa_ht: pa, pv_ht: pv, quantite_vendue: q, duree_jours: d, horizon: h });

// ---------- épreuves ----------
const EPREUVES = [
  // Moteur : périodes d'observation (règle 3)
  ['M3a. 01/12–15/12 et 10/11–30/11 se chaînent : 36 jours continus, « Estimé » sans motif', ({ Mo }) => {
    const s = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [P(V0[0], V0[1]), P(V1[0], V1[1])] });
    eq(s.valeur, 36); eq(s.fiabilite, Mo.ESTIME); eq(s.motif, null); eq(s.retenues.length, 2); eq(s.debut, V0[0]); eq(s.fin, V1[1]);
  }],
  ['M3b. arrêt dès 28 jours atteints : une période plus ancienne n\'est pas ajoutée', ({ Mo }) => {
    const s = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [P(V1[0], V1[1]), P(V0[0], V0[1]), P('2026-10-01', '2026-11-09')] });
    eq(s.valeur, 36); eq(s.retenues.length, 2);
  }],
  ['M3c. exclusions : après le relevé, doublon, vide, dégradée, chevauchante', ({ Mo }) => {
    const s = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [
      P('2026-12-10', '2026-12-20'), P(V1[0], V1[1]), P(V1[0], V1[1]), P('2026-11-25', '2026-12-05'),
      P(V0[0], V0[1], 0), P('2026-10-20', '2026-11-09', 5, { qualite_degradee: true })] });
    const motifs = s.exclues.map(e => e.motif).sort();
    deq(motifs, ['lot_apres_releve', 'lot_chevauchant', 'lot_doublon', 'lot_qualite_degradee', 'lot_vide']);
    eq(s.valeur, 15); eq(s.motif, 'observation_courte');
  }],
  ['M3d. 20 jours : « Estimé » motif observation_courte ; discontinu : observation_discontinue ; moins de 7 jours : ND', ({ Mo }) => {
    const c = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [P('2026-11-26', '2026-12-15')] });
    eq(c.valeur, 20); eq(c.fiabilite, Mo.ESTIME); eq(c.motif, 'observation_courte');
    const d = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [P(V1[0], V1[1]), P('2026-11-01', '2026-11-20')] });
    eq(d.valeur, 35); eq(d.motif, 'observation_discontinue');
    const n = Mo.selectionnerPeriodesMode1({ date_releve: JOUR, periodes: [P('2026-12-10', '2026-12-15')] });
    eq(n.fiabilite, Mo.NON_DISPONIBLE); eq(n.motif, 'observation_insuffisante');
  }],
  // Moteur : prix (règle 4)
  ['M4. prix de la dernière période finie au relevé, jamais après la date d\'analyse', ({ Mo }) => {
    const l = [{ fin: '2026-12-15', pa_ht: 2, pv_ht: 3 }, { fin: '2026-12-31', pa_ht: 9, pv_ht: 9 }, { fin: '2026-11-30', pa_ht: 1, pv_ht: 1 }];
    const p = Mo.prixMode1({ date_releve: JOUR, date_analyse: '2027-01-10', lignes: l });
    eq(p.pa_ht.valeur, 2); eq(p.pv_ht.valeur, 3); eq(p.fin, '2026-12-15');
    eq(Mo.prixMode1({ date_releve: JOUR, date_analyse: '2026-12-01', lignes: l }).fin, '2026-11-30');
  }],
  // Moteur : formules (règles 4, 8 et formules de la consigne)
  ['M-F1. référence ordinaire : valeur, CA, couverture, seuil, délai, besoin, marge, stock résiduel ; horizon 45', ({ Mo }) => {
    const p = Mo.projectionMode1(entree(40, 2, 3, 36, 36, 30));
    eq(p.fiabilite, Mo.ESTIME); eq(p.valeur, 112.5); eq(p.brut.valeur, 80); eq(p.brut.ca, 90); eq(p.seuil.valeur, 27); eq(p.delai.valeur, 27);
    eq(p.besoin_residuel.valeur, 0); eq(p.marge_prevue.valeur, 30); eq(p.stock_residuel.valeur, 10); eq(p.quantite_prevue.valeur, 30);
    const p45 = Mo.projectionMode1(entree(40, 2, 3, 36, 36, 45));
    eq(p45.brut.ca, 120); eq(p45.valeur, 150); eq(p45.quantite_prevue.valeur, 40);
  }],
  ['M-F2. vente lente : besoin résiduel 55, délai 68', ({ Mo }) => {
    const p = Mo.projectionMode1(entree(20, 5, 6, 9, 36, 30));
    eq(p.brut.ca, 45); eq(p.valeur, 45); eq(p.besoin_residuel.valeur, 55); eq(p.seuil.valeur, 17); eq(p.delai.valeur, 68);
  }],
  ['M8. sans vente : couverture 0, besoin = valeur, délai et autonomie ND, libellé', ({ Mo }) => {
    const p = Mo.projectionMode1(entree(5, 4, 6, 0, 36, 30));
    eq(p.valeur, 0); eq(p.besoin_residuel.valeur, 20); eq(p.sans_vente, true);
    eq(p.delai.fiabilite, Mo.NON_DISPONIBLE); eq(p.autonomie.fiabilite, Mo.NON_DISPONIBLE);
    eq(p.libelle_sans_vente, 'Aucune vente observée sur la période.');
  }],
  ['M4b. PV < PA : couverture impossible aux conditions tarifaires, délai ND, marge négative', ({ Mo }) => {
    const p = Mo.projectionMode1(entree(10, 5, 4, 36, 36, 30));
    eq(p.couverture_impossible, true); eq(p.motif_tarif, 'couverture_impossible_tarif'); eq(p.seuil.valeur, 13);
    eq(p.delai.motif, 'couverture_impossible_tarif'); eq(p.brut.ca, 40); eq(p.besoin_residuel.valeur, 10); eq(p.marge_prevue.valeur, -10);
  }],
  // Moteur : exclusions (règle 7)
  ['M7. un seul motif, dans l\'ordre de priorité', ({ Mo }) => {
    const x = (o) => Mo.exclusionMode1(Object.assign({ classe: 'certain', stock: 5, pa_ht: 1, pv_ht: 2 }, o));
    eq(x({ nature: 'service_commercial', classe: 'ambigu', contradiction: true }), 'service_ou_caisse');
    eq(x({ classe: 'ambigu', contradiction: true }), 'quantites_contradictoires');
    eq(x({ classe: 'ambigu' }), 'rapprochement_ambigu');
    eq(x({ classe: 'absent' }), 'rapprochement_absent');
    eq(x({ stock: -3, pa_ht: null }), 'stock_negatif');
    // B2 : le stock passe avant le rapprochement ; un stock négatif ou nul n'est jamais « absent » ni « ambigu ».
    eq(x({ classe: 'absent', stock: -2 }), 'stock_negatif'); eq(x({ classe: 'absent', stock: 0 }), 'stock_nul');
    eq(x({ classe: 'ambigu', contradiction: true, stock: -1 }), 'stock_negatif'); eq(x({ classe: 'ambigu', stock: null }), 'stock_nul');
    eq(x({ nature: 'service_commercial', stock: -4 }), 'service_ou_caisse');
    deq(Mo.ORDRE_EXCLUSIONS_MODE1, ['service_ou_caisse', 'stock_negatif', 'stock_nul', 'quantites_contradictoires', 'rapprochement_ambigu',
      'rapprochement_absent', 'prix_achat_inexploitable', 'prix_vente_inexploitable']);
    eq(x({ stock: 0, pa_ht: null }), 'stock_nul');
    eq(x({ pa_ht: null }), 'prix_achat_inexploitable');
    eq(x({}), null);
    eq(Mo.LIBELLES_EXCLUSIONS_MODE1.stock_negatif, 'Anomalie de stock à examiner');
    eq(Mo.LIBELLES_EXCLUSIONS_MODE1.prix_achat_inexploitable, 'Prix d\'achat à compléter');
  }],
  ['M7b. filtre d\'Assortiment « Prix d\'achat à compléter » : règle du moteur, motifs mode 1 et mode 2', ({ Mo }) => {
    const f = Mo.FILTRES.find(x => x.id === 'prix_achat_a_completer');
    eq(f && f.libelle, 'Prix d\'achat à compléter');
    ['prix_achat_absent', 'prix_achat_negatif', 'prix_achat_non_positif', 'prix_achat_inexploitable'].forEach(m =>
      assert.ok(Mo.classerReference({ motifs: [m] }).indexOf('prix_achat_a_completer') >= 0, m));
    eq(Mo.classerReference({ motifs: ['aucune_vente_observee'] }).indexOf('prix_achat_a_completer'), -1, 'autre motif : hors filtre');
  }],
  // Moteur : agrégats (Σ, jamais une moyenne)
  ['M-A. agrégats : Σ CA / Σ valeur, Σ besoins avant compensation, dont sans vente, exclus comptés avec leur quantité', ({ Mo }) => {
    const ag = Mo.agregerMode1([
      Object.assign({ id: 'a' }, entree(40, 2, 3, 36, 36)), Object.assign({ id: 'b' }, entree(20, 5, 6, 9, 36)),
      Object.assign({ id: 'c' }, entree(5, 4, 6, 0, 36)), { id: 'd', exclusion: 'stock_negatif', stock: -3 }, { id: 'e', exclusion: 'rapprochement_absent', stock: 9 }],
      { horizon: 30 });
    eq(ag.valeur_stock.valeur, 200); eq(ag.ca_prevu.valeur, 135); eq(ag.couverture_globale.valeur, 67.5);
    eq(ag.besoin_cumule.valeur, 75); eq(ag.besoin_cumule.libelle, 'Somme des besoins résiduels avant compensation');
    eq(ag.valeur_sans_vente.valeur, 20); eq(ag.valeur_sans_vente.nombre, 1);
    deq(ag.exclusions.quantites, { stock_negatif: -3, rapprochement_absent: 9 }); eq(ag.exclusions.nombre, 2);
  }],
  // Moteur : graphique et contexte (règles 2 et graphique)
  ['M-G. série : origine au relevé, CA cumulé plafonné à la valeur, marqueur « Horizon de N jours (hypothèse) »', ({ Mo }) => {
    const s = Mo.serieMode1([Object.assign({ id: 'a' }, entree(40, 2, 3, 36, 36))], { date_releve: JOUR, horizon: 45 });
    eq(s.points.length, 46); eq(s.points[0].date, JOUR); eq(s.points[0].ca_cumule, 0); eq(s.ligne_valeur, 80);
    eq(s.points[45].ca_cumule, 80); assert.ok(s.points.every(p => p.ca_cumule <= 80));
    eq(s.point_couverture.jour, 27); eq(s.marqueur_fin.libelle, 'Horizon de 45 jours (hypothèse)'); eq(s.marqueur_fin.date, '2027-01-30');
  }],
  ['M2. contexte : date, âge, jamais « stock d\'aujourd\'hui », historique si relevé + horizon < aujourd\'hui', ({ Mo }) => {
    const c = Mo.contexteMode1({ date_releve: JOUR, horizon: 30, aujourdhui: '2027-02-01' });
    eq(c.age_jours, 47); eq(c.historique, true); eq(c.fin_horizon, '2027-01-15');
    assert.ok(/ce n'est pas le stock d'aujourd'hui/.test(c.libelle));
    eq(Mo.contexteMode1({ date_releve: JOUR, horizon: 60, aujourdhui: '2027-02-01' }).historique, false);
  }],
  ['M2b. B5 : relevé du jour « Stock relevé aujourd\'hui (JJ/MM/AAAA) » ; dès un jour, l\'avertissement porte l\'âge', ({ Mo }) => {
    const c0 = Mo.contexteMode1({ date_releve: JOUR, horizon: 30, aujourdhui: JOUR });
    eq(c0.age_jours, 0); eq(c0.libelle, 'Stock relevé aujourd\'hui (16/12/2026)');
    eq(Mo.contexteMode1({ date_releve: JOUR, horizon: 30, aujourdhui: '2026-12-17' }).libelle,
      'Stock relevé le 16/12/2026, il y a 1 jour : ce n\'est pas le stock d\'aujourd\'hui');
    eq(Mo.contexteMode1({ date_releve: JOUR, horizon: 30, aujourdhui: '2026-12-25' }).libelle,
      'Stock relevé le 16/12/2026, il y a 9 jours : ce n\'est pas le stock d\'aujourd\'hui');
  }],
  ['M6. horizon : 30 par défaut, raccourcis 15/30/45/60, saisie libre, saisie invalide ND', ({ Mo }) => {
    eq(Mo.horizonMode1(undefined), 30); deq(Mo.HORIZONS_MODE1, [15, 30, 45, 60]); eq(Mo.horizonMode1('21'), 21); eq(Mo.horizonMode1('0'), null);
    eq(Mo.agregerMode1([], { horizon: -2 }).motif, 'horizon_invalide');
  }],

  // Adaptateur : de bout en bout sur le magasin fictif
  ['I1. dernier relevé du site ≤ date d\'analyse ; lignes du jour, la plus récente par référence', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    eq(m.date_releve, JOUR); eq(m.references_releve, 12);
    eq(val(refDe(m, 'Article Certain').stock), 40);
  }],
  ['I1b. filtre de site sur le choix du jour de relevé (compte créateur)', async ({ I }) => {
    const d = magasin(); d.stock_releves = d.stock_releves.filter(r => !(r.site === A && r.releve_le.startsWith(JOUR)));
    const { m } = await vueMode1(I, null, d);
    eq(m.date_releve, '2026-12-01'); eq(val(refDe(m, 'Article Certain').stock), 500);
  }],
  ['I3. ventes par jour sur 36 jours (deux périodes jointives), Estimé ; le relevé déconseillé ne déclasse rien', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null);
    eq(m.perimetre.observation.valeur, 36); eq(m.perimetre.observation.motif, null);
    const c = refDe(m, 'Article Certain');
    eq(val(c.quantite_vendue), 36); eq(c.agregee.projection.ventes_par_jour.valeur, 1); eq(c.agregee.projection.fiabilite, Mo.ESTIME);
    eq(m.agregat.couverture_globale.fiabilite, Mo.ESTIME);
  }],
  ['I3b. relevé déconseillé (références inconnues) : la qualité du lot de stock ne déclasse aucune période', ({ I, Mo }) => {
    const d = magasin();
    const brut = { site: A, date_analyse: JOUR, date_releve: JOUR, debut_fenetre: '2026-09-18', releve: d.stock_releves.filter(r => r.site === A && r.releve_le.startsWith(JOUR)),
      products: d.products.filter(r => r.site === A), doublons: [] };
    const lots = d.import_batches.filter(l => l.site === A);
    const m = I.construireMode1(brut, { lots, qualites: d.import_quality_reports, natures: [], mesure: PAGE.mesure, horizon: 30, aujourdhui: JOUR });
    eq(m.perimetre.observation.valeur, 36); eq(m.agregat.couverture_globale.fiabilite, Mo.ESTIME);
  }],
  ['I3c. lot brouillon de la même période sans effet', ({ I }) => {
    const d = magasin();
    const brut = { site: A, date_analyse: JOUR, date_releve: JOUR, debut_fenetre: '2026-09-18', releve: d.stock_releves.filter(r => r.site === A && r.releve_le.startsWith(JOUR)),
      products: d.products.filter(r => r.site === A), doublons: [] };
    const lots = d.import_batches.filter(l => l.site === A && l.id !== 'v0').concat([lot('vd', A, 'ventes_catalogue', 'draft', { periode_debut: V0[0], periode_fin: V0[1] })]);
    const m = I.construireMode1(brut, { lots, qualites: [], natures: [], mesure: PAGE.mesure, horizon: 30, aujourdhui: JOUR });
    eq(m.perimetre.observation.valeur, 15); eq(m.perimetre.observation.motif, 'observation_courte');
  }],
  ['I-F. références du magasin : projections attendues à 30 jours', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    const p = l => refDe(m, l).agregee.projection;
    eq(p('Article Certain').valeur, 112.5); eq(p('Article Certain').brut.valeur, 80); // prix de la période 01/12–15/12
    eq(p('Article Lent').delai.valeur, 68); eq(p('Article Lent').besoin_residuel.valeur, 55);
    eq(p('Article Sans Vente').sans_vente, true); eq(p('Article Tarif').couverture_impossible, true);
    eq(p('Article Doublon Egal').brut.valeur, 6);
  }],
  ['I7. exclusions par motif, avec leur quantité ; aucune valorisée à 0 €', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    deq(m.perimetre.par_motif, { rapprochement_ambigu: 1, rapprochement_absent: 1, stock_negatif: 1, stock_nul: 1,
      prix_achat_inexploitable: 1, service_ou_caisse: 1, quantites_contradictoires: 1 });
    deq(m.perimetre.quantites_par_motif, { rapprochement_ambigu: 7, rapprochement_absent: 9, stock_negatif: -3, stock_nul: 0,
      prix_achat_inexploitable: 4, service_ou_caisse: 1, quantites_contradictoires: 8 });
    m.agregat.references.filter(r => r.exclusion).forEach(r => eq(r.projection, null));
  }],
  ['I-A. agrégats du magasin : Σ valeur 256, Σ CA 187, couverture 73,05 %, besoins 85, dont 20 sans vente', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    eq(m.agregat.valeur_stock.valeur, 256); eq(m.agregat.ca_prevu.valeur, 187); eq(m.agregat.couverture_globale.valeur, 73.05);
    eq(m.agregat.besoin_cumule.valeur, 85); eq(m.agregat.valeur_sans_vente.valeur, 20); eq(m.agregat.couverture_impossible.nombre, 1);
  }],
  ['I9. périmètre analysé : deux taux calculés, classes, aucun chiffre en dur', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    eq(m.perimetre.references_releve, 12); eq(m.perimetre.references_valorisees, 5);
    // B3 : dénominateur = références à stock positif (10 : « Article Negatif » et « Article Nul » n'ont rien à valoriser).
    eq(m.perimetre.references_stock_positif, 10); eq(m.perimetre.taux_valorisation_stock, 50);
    deq(m.perimetre.stock_releve, { positif: 10, nul: 1, negatif: 1 });
    eq(m.perimetre.lignes_vendues, 15); eq(m.perimetre.lignes_vendues_rapprochees, 11); eq(m.perimetre.taux_rapprochement_ventes, 73.33);
    eq(m.perimetre.classes.ambigu, 2); eq(m.perimetre.classes.absent, 1);
  }],
  ['I6. horizon recalculé sans relecture : tous les indicateurs ensemble', async ({ I }) => {
    const { client, m } = await vueMode1(I, null);
    const n = client.journal.length;
    const m45 = I.projeterMode1(m, 45, JOUR);
    eq(client.journal.length, n); eq(m45.horizon, 45); eq(m45.serie.marqueur_fin.libelle, 'Horizon de 45 jours (hypothèse)');
    eq(refDe(m45, 'Article Certain').agregee.projection.brut.ca, 120); eq(m45.contexte.horizon, 45);
  }],
  // Guardian 7782495493 : B1 à B5 sur le magasin fictif
  ['B1a. vendue avant la fenêtre, pas pendant : certaine, « Aucune vente observée », valorisée au prix de la dernière période', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const r = refDe(m, 'Article Ancien'), p = r.agregee.projection;
    eq(r.classe, 'certain'); eq(r.exclusion, null); eq(val(r.quantite_vendue), 0);
    eq(val(r.pa_ht), 2); eq(val(r.pv_ht), 3); eq(r.prix_fin, VS[1]);
    eq(p.sans_vente, true); eq(p.valeur, 0); eq(p.brut.valeur, 12); eq(p.besoin_residuel.valeur, 12);
    eq(p.delai.fiabilite, Mo.NON_DISPONIBLE); eq(p.autonomie.fiabilite, Mo.NON_DISPONIBLE);
    eq(p.libelle_sans_vente, 'Aucune vente observée sur la période.');
    // « Article Hors Circuit » (B6, 4 × 1,50 = 6) s'ajoute à la valeur, aux sans-vente et aux besoins.
    eq(m.agregat.valeur_stock.valeur, 274); eq(m.agregat.valeur_sans_vente.valeur, 38); eq(m.agregat.valeur_sans_vente.nombre, 3);
    eq(m.agregat.besoin_cumule.valeur, 103);
    // Les lignes hors circuit sont comptées à part (B6) : le catalogue publié ne change pas.
    deq(m.perimetre.catalogue, { lignes: 20, periodes: 4, sans_vente: 3 });
    eq(m.perimetre.observation.valeur, 36); // la fenêtre d'observation ne change pas
  }],
  ['B1b. jamais vendue (ou seulement dans une période non publiée) : « absente »', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    eq(refDe(m, 'Article Absent').exclusion, 'rapprochement_absent');
    const b = refDe(m, 'Article Brouillon'); eq(b.classe, 'absent'); eq(b.exclusion, 'rapprochement_absent');
    eq(m.perimetre.par_motif.rapprochement_absent, 2); eq(m.perimetre.classes.absent, 2);
  }],
  ['B1c. prix postérieur au relevé refusé ; catalogue lu en une requête paginée, filtrée sur le site, close à la date d\'analyse (ici le jour du relevé)', async ({ I }) => {
    const d = magasinB1();
    const { client } = await vueMode1(I, null, d);
    const q = client.journal.filter(x => x.table === 'products' && x.ops.some(o => o[0] === 'lte' && o[1] === 'periode_fin'));
    eq(q.length, 1);
    assert.ok(q[0].ops.some(([o, k, v]) => o === 'eq' && k === 'site' && v === A));
    assert.ok(q[0].ops.some(([o, k, v]) => o === 'lte' && k === 'periode_fin' && v === JOUR));
    assert.ok(!q[0].ops.some(([o, k]) => o === 'gte' && k === 'periode_debut'), 'aucune borne basse : tout l\'historique publié');
    // Une ligne d'une période publiée close après le relevé, même présente dans les lignes lues, n'entre pas au catalogue.
    const VT = ['2026-12-10', '2026-12-20'];
    const brut = { site: A, date_analyse: '2027-01-10', date_releve: JOUR, debut_fenetre: '2026-09-17',
      releve: d.stock_releves.filter(r => r.site === A && r.releve_le.startsWith(JOUR)),
      products: d.products.filter(r => r.site === A).concat([vente(A, VT, 'Article Ancien', CB.ancien, 9, 50, 60)]), doublons: [] };
    const lots = d.import_batches.filter(l => l.site === A).concat([lot('vT', A, 'ventes_catalogue', 'published', { periode_debut: VT[0], periode_fin: VT[1] })]);
    const m = I.construireMode1(brut, { lots, qualites: [], natures: [], mesure: PAGE.mesure, horizon: 30, aujourdhui: JOUR });
    const r = m.references.find(x => x.libelle === 'Article Ancien');
    eq(val(r.pa_ht), 2); eq(r.prix_fin, VS[1]); eq(val(r.quantite_vendue), 0);
    eq(m.perimetre.catalogue.lignes, 20); eq(m.perimetre.catalogue.periodes, 4);
    assert.ok(m.perimetre.observation.exclues.some(e => e.debut === VT[0] && e.motif === 'lot_apres_releve'));
  }],
  // Décision du gérant (Guardian 7783603140) : périodes de products sans lot de ventes_catalogue
  ['B6a. référence vue seulement dans une période sans lot : « Aucune vente observée », prix « Estimé » avec son hypothèse', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const r = refDe(m, 'Article Hors Circuit'), p = r.agregee.projection;
    eq(r.classe, 'certain'); eq(r.exclusion, null); eq(r.prix_hors_circuit, true); eq(val(r.quantite_vendue), 0);
    eq(val(r.pa_ht), 1.5); eq(r.pa_ht.fiabilite, Mo.ESTIME);
    assert.ok(/prix d'achat d'une période du 01\/06\/2026 au 30\/06\/2026 importée hors circuit d'import, sans rapport de qualité/.test(r.pa_ht.hypotheses.join(' ')));
    eq(p.sans_vente, true); eq(p.valeur, 0); eq(p.brut.valeur, 6); eq(p.besoin_residuel.valeur, 6);
    deq(m.perimetre.hors_circuit, { periodes: 2, lignes: 3, nombre: 1, valeur: 6 });
  }],
  ['B6b. référence vue dans une période publiée et une période sans lot : prix de la période publiée', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const r = refDe(m, 'Article Ancien');
    eq(val(r.pa_ht), 2); eq(r.pa_ht.fiabilite, Mo.MESURE); eq(r.prix_hors_circuit, false); eq(r.prix_fin, VS[1]);
  }],
  ['B6c. une période sans lot ne change jamais les ventes par jour ni la fenêtre', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    eq(val(refDe(m, 'Article Certain').quantite_vendue), 36); eq(val(refDe(m, 'Article Ancien').quantite_vendue), 0);
    eq(m.perimetre.observation.valeur, 36);
  }],
  ['B6d. période sans lot close après le relevé refusée', ({ I }) => {
    const d = magasinB1();
    const VF = ['2026-12-10', '2026-12-20'];
    const brut = { site: A, date_analyse: '2027-01-10', date_releve: JOUR, debut_fenetre: '2026-09-17',
      releve: d.stock_releves.filter(r => r.site === A && r.releve_le.startsWith(JOUR)).concat([rel(A, JOUR + 'T08:00:00Z', 'Article Futur', CB.futur, 3)]),
      products: d.products.filter(r => r.site === A).concat([vente(A, VF, 'Article Futur', CB.futur, 0, 4, 5)]), doublons: [] };
    const lots = d.import_batches.filter(l => l.site === A);
    const m = I.construireMode1(brut, { lots, qualites: [], natures: [], mesure: PAGE.mesure, horizon: 30, aujourdhui: JOUR });
    const r = m.references.find(x => x.libelle === 'Article Futur');
    eq(r.classe, 'absent'); eq(r.exclusion, 'rapprochement_absent');
    eq(m.perimetre.hors_circuit.periodes, 2); eq(m.perimetre.hors_circuit.lignes, 3);
  }],
  // Guardian 7787424248 (BLOQUANTS 2 et 3) : une période hors circuit ne sert qu'aux références absentes des périodes
  // publiées ; une ligne au libellé daté (démarque, acompte) n'identifie rien et ne donne aucun prix.
  ['HC-A. même libellé, un code publié et un autre code hors circuit, relevé sans code : la référence reste « certain »', ({ I, Mo }) => {
    const m = construireB(I, d => {
      d.products.push(vente(A, VA, 'Article Saison', CB.saisonPub, 3, 1, 2), vente(A, VH, 'Article Saison', CB.saisonHors, 3, 7, 8));
      return [rel(A, JOUR + 'T07:00:00Z', 'Article Saison', null, 10)];
    });
    const r = m.references.find(x => x.libelle === 'Article Saison');
    eq(r.classe, 'certain'); eq(val(r.pa_ht), 1); eq(r.pa_ht.fiabilite, Mo.MESURE); eq(r.prix_hors_circuit, false); eq(r.identifiee_hors_circuit, false);
  }],
  ['HC-B. même code, un libellé hors circuit et un libellé publié : « certain », prix et ventes publiés', ({ I, Mo }) => {
    const m = construireB(I, d => {
      d.products.push(vente(A, VH, 'Article Ancien Nom', CB.renomme, 3, 7, 8), vente(A, VH2, 'Article Ancien Nom', CB.renomme, 1000, 7, 8),
        vente(A, V1, 'Article Nouveau Nom', CB.renomme, 15, 1, 2));
      return [rel(A, JOUR + 'T07:00:00Z', 'Article Nouveau Nom', CB.renomme, 10)];
    });
    const r = m.references.find(x => x.libelle === 'Article Nouveau Nom');
    eq(r.classe, 'certain'); eq(val(r.pa_ht), 1); eq(val(r.pv_ht), 2); eq(r.pa_ht.fiabilite, Mo.MESURE);
    eq(r.prix_hors_circuit, false); eq(r.identifiee_hors_circuit, false); eq(val(r.quantite_vendue), 15);
  }],
  ['HC-C. ligne au libellé daté : jamais source de prix ; le compte hors circuit suit le chemin d\'identification', ({ I, Mo }) => {
    const m = construireB(I, d => {
      d.products.push(vente(A, VH, 'Article Demarque Cible', CB.datee, 2, 1.5, 2.5), vente(A, V1, '10-12-2026 Article Demarque Cible', CB.datee, 1, 0.01, 0.01));
      return [rel(A, JOUR + 'T07:00:00Z', 'Article Demarque Cible', CB.datee, 4)];
    });
    const r = m.references.find(x => x.libelle === 'Article Demarque Cible');
    eq(r.classe, 'certain'); eq(val(r.pv_ht), 2.5); eq(val(r.pa_ht), 1.5); eq(r.pv_ht.fiabilite, Mo.ESTIME);
    eq(r.prix_hors_circuit, true); eq(r.identifiee_hors_circuit, true); eq(val(r.quantite_vendue), 0);
    eq(I.libelleDate('10-12-2026 Article Demarque Cible'), true); eq(I.libelleDate('Article 10-12'), false);
    const entrees = m.references.filter(x => x.identifiee_hors_circuit && !x.exclusion).map(x => x.libelle).sort();
    deq(entrees, ['Article Demarque Cible', 'Article Hors Circuit']);
    eq(m.perimetre.hors_circuit.nombre, entrees.length); eq(m.perimetre.hors_circuit.valeur, 12);
  }],
  ['HC-M. moteur : un prix publié l\'emporte sur un prix hors circuit plus récent', ({ Mo }) => {
    const p = Mo.prixMode1({ date_releve: JOUR, date_analyse: JOUR, lignes: [
      { debut: VH2[0], fin: VH2[1], pa_ht: 9, pv_ht: 10, hors_circuit: true }, { debut: VS[0], fin: VS[1], pa_ht: 2, pv_ht: 3 }] });
    eq(p.pa_ht.valeur, 2); eq(p.pa_ht.fiabilite, Mo.MESURE); eq(p.hors_circuit, false); eq(p.fin, VS[1]);
  }],
  ['R1. montant de recharge déclaré « Service commercial » : exclu avec son motif et compté au périmètre ; la carte physique de la même catégorie reste calculée', ({ I, Mo }) => {
    const m = construireB(I, ajoutCartes, NATURES_RECHARGE), m0 = construireB(I, () => [], NATURES_RECHARGE);
    const ref = (l) => m.references.find(x => x.libelle === l);
    eq(ref('Recharge fictive A').exclusion, 'service_ou_caisse'); eq(ref('Recharge fictive B').exclusion, 'service_ou_caisse');
    const lib = Mo.LIBELLES_EXCLUSIONS_MODE1.service_ou_caisse;
    assert.ok(/Montants de recharge \(cartes prépayées\)/i.test(lib), lib);
    ['Recharge fictive A', 'Recharge fictive B'].forEach(l => eq(m.vue.lignes.find(x => x.id === ref(l).id).situation.motif, lib));
    eq(m.perimetre.par_motif.service_ou_caisse, (m0.perimetre.par_motif.service_ou_caisse || 0) + 2);
    eq(m.perimetre.quantites_par_motif.service_ou_caisse, (m0.perimetre.quantites_par_motif.service_ou_caisse || 0) - 1500 + 200);
    const carte = refDe(m, 'Carte fictive');
    eq(carte.exclusion, null); assert.ok(carte.agregee.projection, 'carte physique sans projection'); eq(val(carte.pa_ht), 4); eq(val(carte.pv_ht), 5);
    const sans = construireB(I, ajoutCartes, []);
    eq(sans.references.find(x => x.libelle === 'Recharge fictive B').exclusion, null);
  }],
  ['B2. stock compté avant le rapprochement ; « absent » ne compte que le stock positif', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    eq(refDe(m, 'Article Inconnu Negatif').exclusion, 'stock_negatif'); eq(refDe(m, 'Article Inconnu Nul').exclusion, 'stock_nul');
    deq(m.perimetre.stock_releve, { positif: 13, nul: 2, negatif: 2 }); eq(m.perimetre.references_releve, 17);
    deq(m.perimetre.classes, { certain: 9, ambigu: 2, absent: 2 });
    eq(m.perimetre.par_motif.stock_negatif, 2); eq(m.perimetre.par_motif.stock_nul, 2);
    eq(m.perimetre.references_valorisees, 7); eq(m.perimetre.taux_valorisation_stock, 53.85); // B3 : 7 / 13
  }],
  ['B4. stock du relevé « Estimé » (stock théorique Decenium), jamais « Mesuré »', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null);
    m.references.filter(r => r.stock && r.stock.valeur !== undefined && r.stock.fiabilite !== Mo.NON_DISPONIBLE).forEach(r => eq(r.stock.fiabilite, Mo.ESTIME, r.libelle));
    assert.ok(/stock théorique du relevé Decenium du 16\/12\/2026/.test(refDe(m, 'Article Certain').stock.hypotheses.join(' ')));
  }],
  ['B5. relevé du jour sur la page : « Stock relevé aujourd\'hui (16/12/2026) »', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    eq(m.contexte.libelle, 'Stock relevé aujourd\'hui (16/12/2026)');
    eq(I.projeterMode1(m, 30, '2026-12-19').contexte.libelle, 'Stock relevé le 16/12/2026, il y a 3 jours : ce n\'est pas le stock d\'aujourd\'hui');
  }],
  // Guardian 7783579709 : le mode 1 pilote la vue d'ensemble (situations, filtres, à examiner, couverture d'une référence)
  ['V1. une ligne par référence du relevé, analysable ou exclue avec son motif', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const v = m.vue; deq(v, Mo.vueMode1(m.agregat, Object.fromEntries(m.references.map(r => [r.id, r.libelle]))));
    eq(v.lignes.length, m.perimetre.references_releve); eq(v.lignes.length, 17);
    const ex = v.lignes.filter(l => l.exclusion);
    eq(ex.length, m.agregat.exclusions.nombre);
    ex.forEach(l => { eq(l.situation.code, 'non_determinee'); assert.ok(l.situation.motif && l.situation.motif !== l.exclusion, l.exclusion); });
    const neg = v.lignes.find(l => l.id === refDe(m, 'Article Inconnu Negatif').id); eq(neg.exclusion, 'stock_negatif');
  }],
  ['V2. situations et compteurs des filtres : comptés sur les références du relevé, égaux aux décomptes du moteur', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const v = m.vue, pm = m.perimetre.par_motif;
    const sit = (lib) => v.lignes.find(l => l.id === refDe(m, lib).id).situation.code;
    eq(sit('Article Certain'), 'couvert'); eq(sit('Article Ancien'), 'sans_vente'); eq(sit('Article Hors Circuit'), 'sans_vente');
    eq(sit('Article Absent'), 'non_determinee');
    deq(v.compteurs, { couverts: 2, partiellement_couverts: 2, donnees_a_completer: 2, prix_achat_a_completer: 1, sans_vente_observee: 3 });
    eq(v.compteurs.sans_vente_observee, m.agregat.valeur_sans_vente.nombre);
    eq(v.compteurs.donnees_a_completer, (pm.rapprochement_ambigu || 0) + (pm.quantites_contradictoires || 0));
    eq(v.compteurs.prix_achat_a_completer, pm.prix_achat_inexploitable || 0);
    eq(v.compteurs.couverts + v.compteurs.partiellement_couverts + v.compteurs.sans_vente_observee, m.agregat.references_retenues);
  }],
  ['V3. « À examiner » : besoin résiduel > 0, sans-vente comprises, par valeur immobilisée décroissante ; la première est prioritaire', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const v = m.vue;
    assert.ok(v.a_examiner.length > 0);
    eq(v.a_examiner.length, v.lignes.filter(l => !l.exclusion && l.besoin_brut > 0).length);
    for (let i = 1; i < v.a_examiner.length; i++) assert.ok(v.a_examiner[i - 1].valeur_brute >= v.a_examiner[i].valeur_brute);
    assert.ok(v.a_examiner.some(l => l.id === refDe(m, 'Article Hors Circuit').id));
    assert.ok(v.a_examiner.some(l => l.situation.code === 'sans_vente'));
    eq(v.prioritaire, v.a_examiner[0]); eq(v.prioritaire.valeur_brute, 100);
  }],
  ['V4. phrases du moteur « à l\'horizon de N jours », jamais « échéance »', async ({ I }) => {
    const { m } = await vueMode1(I, null, magasinB1());
    const ph = m.vue.lignes.filter(l => !l.exclusion).map(l => l.phrase);
    assert.ok(ph.length && ph.every(p => /à l'horizon de 30 jours/.test(p)), ph.join(' | '));
    assert.ok(!/[ée]ch[ée]ance/i.test(JSON.stringify(m.vue)));
    assert.ok(!/[ée]ch[ée]ance/i.test(JSON.stringify(I.projeterMode1(m, 45, JOUR).vue)));
  }],
  ['V5. couverture économique d\'une référence : valeur, ventes prévues cumulées plafonnées, marqueur, synthèse', ({ Mo }) => {
    const lignes = [Object.assign({ id: 'a' }, entree(40, 2, 3, 36, 36)), Object.assign({ id: 'b' }, entree(10, 1, 2, 3, 36))];
    const s = Mo.serieMode1(lignes, { date_releve: JOUR, horizon: 45, reference: 'b' });
    eq(s.reference, 'b'); eq(s.ligne_valeur, 10);
    assert.ok(s.points.every(p => p.ca_cumule <= 10));
    eq(s.marqueur_fin.libelle, 'Horizon de 45 jours (hypothèse)');
    eq(s.synthese.valeur.valeur, 10); eq(s.synthese.ca_prevu.valeur, 7.5); eq(s.synthese.besoin.valeur, 2.5);
    eq(s.points[45].ca_cumule, 7.5);
    const g = Mo.serieMode1(lignes, { date_releve: JOUR, horizon: 45 }); eq(g.synthese, null); eq(g.ligne_valeur, 90);
    eq(Mo.serieMode1(lignes.concat([{ id: 'c', exclusion: 'stock_nul' }]), { date_releve: JOUR, horizon: 45, reference: 'c' }).fiabilite, Mo.NON_DISPONIBLE);
  }],
  ['V6. simulateur prérempli : ventes ramenées à 30 jours par le moteur, jamais par la page ; libellé du stock négatif', ({ Mo }) => {
    eq(Mo.ventes30jMode1({ quantite_vendue: 9, duree_jours: 45 }), 6);
    eq(Mo.ventes30jMode1({ quantite_vendue: 1, duree_jours: 3 }), 10);
    eq(Mo.ventes30jMode1({ quantite_vendue: 0, duree_jours: 45 }), 0);
    eq(Mo.ventes30jMode1({ quantite_vendue: 9, duree_jours: 0 }), null);
    eq(Mo.ventes30jMode1({ quantite_vendue: null, duree_jours: 45 }), null);
    eq(Mo.LIBELLE_STOCK_NEGATIF_MODE1, 'anomalie de stock à examiner.');
  }],
  // Doublons contradictoires (Guardian 7780203099)
  ['D1. quantités identiques : pas d\'ambiguïté', async ({ I }) => {
    const { m } = await vueMode1(I, null);
    const r = refDe(m, 'Article Doublon Egal'); eq(r.classe, 'certain'); eq(r.exclusion, null);
  }],
  ['D2. quantités différentes : ambigu, motif « quantités contradictoires », compté dans le périmètre', async ({ I, Mo }) => {
    const { m } = await vueMode1(I, null);
    const r = refDe(m, 'Article Doublon Diff'); eq(r.classe, 'ambigu'); eq(r.exclusion, 'quantites_contradictoires'); eq(r.par, 'quantites_contradictoires');
    eq(m.perimetre.doublons_releve.references_contradictoires, 1); eq(m.perimetre.par_motif.quantites_contradictoires, 1);
    eq(Mo.LIBELLES_EXCLUSIONS_MODE1.quantites_contradictoires, 'Quantités contradictoires dans le relevé importé');
  }],
  ['D3. filtre de site par la jointure sur import_batches : un doublon de B ne touche pas A (compte créateur)', async ({ I }) => {
    const { client, m } = await vueMode1(I, null);
    const q = client.journal.find(x => x.table === 'import_row_results');
    assert.ok(/import_batches!inner\(/.test(q.ops.find(o => o[0] === 'select')[1]));
    assert.ok(q.ops.some(([o, k, v]) => o === 'eq' && k === 'import_batches.site' && v === A));
    eq(m.perimetre.doublons_releve.lus, 2); // sA seulement : ni brouillon, ni ancien relevé, ni ventes, ni ligne valide, ni B
    eq(refDe(m, 'Article Certain').classe, 'certain');
  }],
  ['D4. une seule requête de doublons par ouverture ; sans mode 1, aucune lecture du mode 1', async ({ I }) => {
    const { client, v } = await vueMode1(I, A);
    eq(client.journal.filter(x => x.table === 'import_row_results').length, 1); eq(v.lectures.import_row_results, 1);
    const c2 = fauxClient(magasin(), A);
    const v2 = await I.chargerVue(c2, { site_id: A }, { stock: fauxStock(), mesure: PAGE.mesure, dateAnalyse: JOUR });
    eq(v2.mode1, undefined); assert.ok(!c2.journal.some(x => x.table === 'stock_releves' || x.table === 'import_row_results'));
  }],
  ['D5. aucune écriture ; manager (RLS de A) et créateur rendent le même mode 1', async ({ I }) => {
    const a = await vueMode1(I, A), c = await vueMode1(I, null);
    deq(a.m.agregat, c.m.agregat); deq(a.m.perimetre, c.m.perimetre);
  }],
];

// ---------- mutants (règle 12.10) ----------
const MUTANTS = [
  ['M', 'M3 arrêt à 28 jours retiré', 'if (total >= OBSERVATION_MINIMALE) break;', ''],
  ['M', 'M3 lot après relevé gardé', "else if (p.fin > dr) m = 'lot_apres_releve';", ''],
  ['M', 'M3 doublon de période gardé', "else if (vues.has(cle)) m = 'lot_doublon';", ''],
  ['M', 'M3 lot vide gardé', "else if (!(Number(p.lignes) > 0)) m = 'lot_vide';", ''],
  ['M', 'M3 période dégradée gardée', "else if (p.qualite_degradee) m = 'lot_qualite_degradee';", ''],
  ['M', 'M3 chevauchement gardé', 'if (retenues.some(r => p.debut <= r.fin && p.fin >= r.debut))', 'if (false)'],
  ['M', 'M3 discontinuité ignorée', 'if (prec && ecartJours(p.fin, prec.debut) !== 1) discontinue = true;', ''],
  ['M', 'M3 moins de 7 jours calculé', "if (total < OBSERVATION_ESTIMEE) return nonDisponible('observation_insuffisante', [], extra);", ''],
  ['M', 'M4 prix postérieurs au relevé', '(!borne || y.fin.slice(0, 10) <= borne)', 'true'],
  ['M', 'M4 couverture impossible ignorée', 'const impossible = seuil > st.v + EPS;', 'const impossible = false;'],
  ['M', 'M7 stock négatif non exclu', "if (st.v !== null && st.v < 0) return 'stock_negatif';", ''],
  ['M', 'M7 contradiction ignorée par le moteur', "if (x.classe === 'ambigu' && x.contradiction) return 'quantites_contradictoires';", ''],
  ['M', 'F quantité non plafonnée au stock', 'const qte = Math.min(st.v, propre(vj * h));', 'const qte = propre(vj * h);'],
  ['M', 'M7b filtre prix d\'achat jamais rempli', "if ((e.motifs || []).some(m => MOTIFS_PRIX_ACHAT_A_COMPLETER.indexOf(m) >= 0)) ids.push('prix_achat_a_completer');", ''],
  ['M', 'M7b motif mode 1 oublié', "'prix_achat_non_positif', 'prix_achat_inexploitable']);", "'prix_achat_non_positif']);"],
  ['M', 'M8 délai calculé sans vente', "const delai = sansVente ? nonDisponible('delai_non_determinable', hyp)", 'const delai = false ? null'],
  ['M', 'A moyenne des couvertures', 'couverture_globale: resultat(deuxDecimales(ca / valeur * 100)',
    'couverture_globale: resultat(deuxDecimales(refs.filter(r => r.projection).reduce((s, r) => s + r.projection.valeur, 0) / n)'],
  ['M', 'A besoins compensés', 'besoin += b.besoin;', 'besoin += b.valeur - b.ca;'],
  ['M', 'M8 sans vente non compté', 'if (p.sans_vente) { sansVente += b.valeur; nSansVente += 1; }', ''],
  ['M', 'M7 exclus valorisés à 0', 'quantites[m] = propre((quantites[m] || 0) + (q === null ? 0 : q));', 'quantites[m] = 0;'],
  ['M', 'G plafond retiré', 'const v = deuxDecimales(Math.min(plafond, brut));', 'const v = deuxDecimales(brut);'],
  ['M', 'G origine décalée', 'points.push({ jour: j, date: ajouterJours(o.date_releve, j)', 'points.push({ jour: j, date: ajouterJours(o.date_releve, j + 1)'],
  ['M', 'G marqueur en échéance', "libelle: 'Horizon de ' + h + ' jours (hypothèse)'", "libelle: 'Échéance'"],
  ['M', 'B2 rapprochement avant le stock', "    const st = lire(x.stock), pa = lire(x.pa_ht), pv = lire(x.pv_ht);\n    if (st.v !== null && st.v < 0)",
    "    if (x.classe === 'absent') return 'rapprochement_absent';\n    const st = lire(x.stock), pa = lire(x.pa_ht), pv = lire(x.pv_ht);\n    if (st.v !== null && st.v < 0)"],
  ['M', 'B2 ordre affiché ancien', "'service_ou_caisse', 'stock_negatif', 'stock_nul', 'quantites_contradictoires', 'rapprochement_ambigu',\n    'rapprochement_absent',",
    "'service_ou_caisse', 'quantites_contradictoires', 'rapprochement_ambigu',\n    'rapprochement_absent', 'stock_negatif', 'stock_nul',"],
  ['M', 'B5 relevé du jour en avertissement', 'const libelle = age === 0 ?', 'const libelle = false ?'],
  ['M', 'B5 âge absent de l\'avertissement', "', il y a ' + age + ' jour' + (age > 1 ? 's' : '') + ' : ce n", "' : ce n"],
  ['M', 'B5 pluriel faux', "(age > 1 ? 's' : '')", "'s'"],
  ['M', 'M2 historique jamais signalé', 'historique: !!(auj && fin && fin < auj)', 'historique: false'],
  ['I', 'I1 jour de relevé sans filtre de site', "client.from('stock_releves').select('releve_le').eq('site', site)", "client.from('stock_releves').select('releve_le')"],
  ['I', 'I1 relevé postérieur à l\'analyse', ".lte('releve_le', analyse + 'T23:59:59.999Z')", ''],
  ['I', 'I1 lignes du relevé sans filtre de site', "client.from('stock_releves').select(COLONNES_RELEVE, option).eq('site', site)", "client.from('stock_releves').select(COLONNES_RELEVE, option)"],
  ['I', 'I1 import du jour non dédoublonné', "if (k === 'lib:' || vues.has(k)) return;", "if (k === 'lib:') return;"],
  ['I', 'I3 brouillon lu comme publié', "const lotsVentes = (o.lots || []).filter(l => l && l.intention === INTENTION_VENTES && l.statut === 'published' &&", "const lotsVentes = (o.lots || []).filter(l => l && l.intention === INTENTION_VENTES && l.statut !== 'superseded' &&"],
  ['I', 'I3 qualité d\'un autre lot appliquée', 'q.batch_id === id && (', '('],
  ['I', 'I9 lignes de service comptées', 'if (n && M.NATURES_HORS_STOCK.includes(n)) return;', ''],
  ['I', 'I9 ligne contradictoire comptée rapprochée', 'if (g && !contradictoires.has(cleReleve(releve[g.index]))) base.ventes.rapprochees += 1;', 'if (g) base.ventes.rapprochees += 1;'],
  ['I', 'B1 catalogue limité à la fenêtre', "jourIso(r.periode_fin) && jourIso(r.periode_fin) <= dr\n", "jourIso(r.periode_fin) && jourIso(r.periode_fin) <= dr && jourIso(r.periode_debut) >= brut.debut_fenetre\n"],
  ['I', 'I3 catalogue sans filtre de site (B1)', "client.from('products').select(COLONNES_CATALOGUE_MODE1, option).eq('site', site)", "client.from('products').select(COLONNES_CATALOGUE_MODE1, option)"],
  ['I', 'B1 catalogue au-delà du relevé', "jourIso(r.periode_fin) && jourIso(r.periode_fin) <= dr\n", "jourIso(r.periode_fin)\n"],
  ['I', 'B1 période non publiée au catalogue', "(publiees.has(cleP(r)) || !avecLot.has(cleP(r))));", "true);"],
  ['I', 'B6 période sans lot ignorée', "(publiees.has(cleP(r)) || !avecLot.has(cleP(r))));", "publiees.has(cleP(r)));"],
  ['I', 'B6 lot brouillon ignoré pour « avec lot »', "avecLot: new Set(ventes.map(clePeriode))",
    "avecLot: new Set(ventes.filter(l => l.statut === 'published').map(clePeriode))"],
  ['I', 'B6 lots lus sur les seuls statuts publiés', ".eq('intention', INTENTION_VENTES));", ".eq('intention', INTENTION_VENTES).in('statut', ['published', 'superseded']));"],
  ['I', 'B6 période sans lot dans la fenêtre', 'const dansFenetre = catalogue.map(r => retenues.has(cleP(r)));', 'const dansFenetre = catalogue.map((r, j) => horsCircuit[j] || retenues.has(cleP(r)));'],
  ['I', 'B6 prix hors circuit non signalé', 'pv_ht: num(l.prix_vente), hors_circuit: horsCircuit[j] }', 'pv_ht: num(l.prix_vente), hors_circuit: false }'],
  ['I', 'R1 exclusion par catégorie entière', 'let nature = natureReleve(r, g.index);',
    'let nature = natureReleve(r, g.index); if (!nature && lignesCatalogue.length) { const cat = catalogue[lignesCatalogue[0]].categorie; const k = catalogue.findIndex((l, j) => l.categorie === cat && natureDe(l, j)); if (k >= 0) nature = natureDe(catalogue[k], k); }'],
  ['M', 'R1 motif sans les montants de recharge', "service_ou_caisse: 'Services, montants de recharge (cartes prépayées) et opérations de caisse',", "service_ou_caisse: 'Services et opérations de caisse',"],
  ['M', 'R1 recharge au stock négatif comptée comme stock négatif', "if (x.nature && NATURES_HORS_STOCK.includes(x.nature)) return 'service_ou_caisse';",
    "const st0 = lire(x.stock); if (st0.v !== null && st0.v < 0) return 'stock_negatif'; if (x.nature && NATURES_HORS_STOCK.includes(x.nature)) return 'service_ou_caisse';"],
  ['I', 'HC catalogue fusionné avant rapprochement', '(horsCircuit[j] ? indicesHors : indicesPub).push(j);', 'indicesPub.push(j);'],
  ['I', 'HC période hors circuit appliquée aux références résolues', "const absents = rapPub.gauche.filter(g => g.classe === 'absent')", 'const absents = rapPub.gauche.filter(g => true)'],
  ['I', 'HC ligne datée admise comme source de prix', 'if (datee[j]) return; ', ''],
  ['I', 'HC compte hors circuit sans le chemin d\'identification', 'const parHors = classe === \'certain\' && g.par_hors_circuit;', 'const parHors = false;'],
  ['M', 'B6 prix hors circuit préféré au publié', 'valides.filter(y => !y.hors_circuit)[0] || valides[0]', 'valides[0]'],
  ['M', 'B6 prix hors circuit « Mesuré »', 'const f = hc ? ESTIME : MESURE;', 'const f = MESURE;'],
  ['M', 'B6 hypothèse hors circuit muette', "importée hors circuit d", "importée d"],
  ['M', 'B6 hors circuit non compté', 'if (x.hors_circuit) { horsCircuit += b.valeur; nHorsCircuit += 1; }', ''],
  ['I', 'B1 prix lus dans la fenêtre seule', 'lignes: lignesCatalogue.map(j =>', 'lignes: lignesVentes.map(j =>'],
  ['I', 'B1 ventes hors fenêtre comptées', 'const vendu = lignesVentes.reduce(', 'const vendu = lignesCatalogue.reduce('],
  ['I', 'B1 sans vente non compté', 'if (!entree.exclusion && vendu === 0) base.catalogue.sans_vente += 1;', ''],
  ['I', 'B2 classes sur tout le relevé', 'else { base.stock_releve.positif += 1; base.classes[classe] += 1; }', 'else base.stock_releve.positif += 1;\n      base.classes[classe] += 1;'],
  ['I', 'B2 stock négatif compté nul', 'else if (stock < 0) base.stock_releve.negatif += 1;', 'else if (stock < 0) base.stock_releve.nul += 1;'],
  ['I', 'B3 taux sur tout le relevé', 'taux_valorisation_stock: taux(valorisees, base.stock_releve ? base.stock_releve.positif : 0)', 'taux_valorisation_stock: taux(valorisees, base.references_releve)'],
  ['I', 'B4 stock du relevé « Mesuré »', "qualifie(stock, ESTIME, ['stock théorique", "qualifie(stock, MESURE, ['stock théorique"],
  ['I', 'D1 identiques déclarées contradictoires', 'if (q !== gardees.get(k)) cles.add(k);', 'cles.add(k);'],
  ['I', 'D2 contradiction sans effet sur la classe', "const classe = contradiction ? 'ambigu' : g.classe;", 'const classe = g.classe;'],
  ['I', 'D2 contradiction absente du périmètre', 'if (contradiction) base.doublons.references_contradictoires += 1;', ''],
  ['I', 'D3 jointure sans filtre de site', ".eq('import_batches.site', site).eq('import_batches.intention', 'stock_theorique')", ".eq('import_batches.intention', 'stock_theorique')"],
  ['I', 'D3 statut doublon non filtré', ".eq('statut', 'doublon_fichier')", ''],
  ['I', 'D3 lot non publié lu', ".eq('import_batches.statut', 'published')", ''],
  ['I', 'D3 autre relevé lu', ".eq('import_batches.date_releve', jour)", ''],
  ['I', 'D3 lot de ventes lu', ".eq('import_batches.intention', 'stock_theorique')", ''],
  ['I', 'D4 seconde requête de doublons', '.limit(TAILLE_DOUBLONS)),',
    ".limit(TAILLE_DOUBLONS)),\n      lire('import_row_results', () => client.from('import_row_results').select('valeurs').eq('statut', 'doublon_fichier')),"],
  ['I', 'D4 mode 1 lu sans demande', 'd.mode1 ? chargerMode1(', 'true ? chargerMode1('],
  ['I', 'V vue d\'ensemble non branchée', 'const vue = agregat && agregat.references ? M.vueMode1(agregat, libelles) : null;', 'const vue = null;'],
  ['M', 'V lignes exclues retirées', 'const lignes = (ag.references || []).map(r => {', 'const lignes = (ag.references || []).filter(r => r.projection).map(r => {'],
  ['M', 'V motif d\'exclusion absent', 'motif: LIBELLES_EXCLUSIONS_MODE1[m] || LIBELLES_MOTIFS[m] || m }', 'motif: m }'],
  ['M', 'V données à compléter non comptées', "if (m === 'rapprochement_ambigu' || m === 'quantites_contradictoires') filtres.push('donnees_a_completer');", ''],
  ['M', 'V prix d\'achat à compléter non compté', "if (MOTIFS_PRIX_ACHAT_A_COMPLETER.indexOf(m) >= 0) filtres.push('prix_achat_a_completer');", ''],
  ['M', 'V couvert jamais reconnu', "? 'couvert' : 'partiel')", "? 'partiel' : 'partiel')"],
  ['M', 'V sans vente hors filtre', "code === 'sans_vente' ? ['sans_vente_observee']", "code === 'sans_vente' ? ['partiellement_couverts']"],
  ['M', 'V à examiner sans les sans-vente', 'lignes.filter(l => !l.exclusion && l.besoin_brut > EPS)', "lignes.filter(l => !l.exclusion && l.besoin_brut > EPS && l.situation.code !== 'sans_vente')"],
  ['M', 'V à examiner tri croissant', 'const d1 = (y.valeur_brute || 0) - (x.valeur_brute || 0);', 'const d1 = (x.valeur_brute || 0) - (y.valeur_brute || 0);'],
  ['M', 'V phrase en échéance', "' + h + ' jours';", "' + h + ' jours, échéance';"],
  ['M', 'V série d\'une référence sur tout le stock', 'const plafond = pRef ? pRef.valeur_stock.valeur : ag.valeur_stock.valeur;', 'const plafond = ag.valeur_stock.valeur;'],
  ['M', 'V série d\'une référence cumulant les autres', '(ri < 0 || i === ri)', 'true'],
  ['M', 'V référence exclue tracée', 'if (ref !== null && (ri < 0 || !ag.references[ri].projection)) {', 'if (false) {'],
  ['M', 'V synthèse absente', 'synthese: pRef ? {', 'synthese: false ? {'],
  ['M', 'V6 ventes ramenées à 31 jours', 'return deuxDecimales(q / d * 30);', 'return deuxDecimales(q / d * 31);'],
  ['M', 'V6 durée nulle acceptée', 'if (q === null || d === null || !(d > 0) || q < 0) return null;', 'if (q === null || d === null) return null;'],
];

async function jouer(srcImport, srcMoteur) {
  const Mo = chargerMoteur(srcMoteur);
  const I = chargerAdaptateur(srcImport, Mo);
  const echecs = [];
  for (const [nom, f] of EPREUVES) {
    try { await f({ I, Mo }); } catch (e) { echecs.push(nom + ' : ' + (e && e.message)); }
  }
  return echecs;
}

(async () => {
  const echecs = await jouer(SOURCE_IMPORT, SOURCE_MOTEUR);
  if (echecs.length) { echecs.forEach(e => console.error('ÉCHEC ' + e)); process.exit(1); }
  const survivants = [];
  for (const [cible, nom, avant, apres] of MUTANTS) {
    const src = cible === 'M' ? SOURCE_MOTEUR : SOURCE_IMPORT;
    const n = src.split(avant).length - 1;
    if (n !== 1) { console.error('ANCRE ' + nom + ' : ' + n + ' occurrence(s)'); process.exit(1); }
    const mute = src.replace(avant, () => apres);
    let e;
    try { e = await jouer(cible === 'I' ? mute : SOURCE_IMPORT, cible === 'M' ? mute : SOURCE_MOTEUR); } catch (x) { e = ['chargement : ' + x.message]; }
    if (!e.length) survivants.push(nom);
  }
  if (survivants.length) { survivants.forEach(s => console.error('MUTANT SURVIVANT ' + s)); process.exit(1); }
  // Outil de recette : il fait tourner le vrai adaptateur et le vrai moteur sur un jeu fictif, en lecture seule, sous 2 s.
  const R = require(path.join(__dirname, 'outils', 'recette', 'optima-mode1-recette.js'));
  const jeu = R.jeuFictif(200);
  const r = await R.recette(jeu, {});
  const cl = r.classes || {};
  const ko = [];
  const sr = r.stock_releve || {};
  // B2 : les classes ne comptent que le stock positif ; nul et négatif sont comptés avant le rapprochement.
  if ((cl.certain || 0) + (cl.ambigu || 0) + (cl.absent || 0) !== sr.positif || sr.positif + sr.nul + sr.negatif !== 200 || !(sr.negatif > 0)) ko.push('classes ' + JSON.stringify(cl) + ' ' + JSON.stringify(sr));
  if (cl.absent !== r.cas_particuliers.absents.length) ko.push('absents ' + cl.absent + ' / ' + r.cas_particuliers.absents.length);
  if (r.taux.references_stock_positif !== sr.positif) ko.push('dénominateur du taux');
  // B1 : la période publiée close avant la fenêtre entre au catalogue ; ses références sont valorisées sans vente.
  if (!(r.catalogue && r.catalogue.periodes === 3 && r.cas_particuliers.sans_vente.includes('Article fictif 00018'))) ko.push('catalogue ' + JSON.stringify(r.catalogue));
  if (!r.cas_particuliers.absents.includes('Article fictif 00009')) ko.push('jamais vendue non absente');
  if (!r.exclusions.some(e => e.motif === 'quantites_contradictoires' && e.references === 1)) ko.push('contradiction absente des exclusions');
  if (r.cas_particuliers.contradictions.length !== 1) ko.push('cas contradictoire');
  // Guardian 7787641990 : seul le montant de recharge déclaré sort du calcul, avec un motif qui dit ce qu'il est.
  const svc = r.exclusions.find(e => e.motif === 'service_ou_caisse');
  if (!(svc && svc.references === 1 && /recharge/.test(svc.libelle))) ko.push('recharge déclarée ' + JSON.stringify(svc || null));
  // Guardian 7787424248 : l'article 1 vendu en période publiée n'est pas compté hors circuit ; la ligne datée n'ajoute pas d'ambiguïté.
  if (!(r.hors_circuit && r.hors_circuit.nombre === 4 && r.hors_circuit.lignes === 5)) ko.push('hors circuit ' + JSON.stringify(r.hors_circuit));
  if (cl.ambigu !== 1) ko.push('ligne datée source d\'identification ' + JSON.stringify(cl));
  if (!r.cas_particuliers.sans_vente.length) ko.push('aucun sans vente');
  if (r.observation.fiabilite !== 'estime') ko.push('observation ' + r.observation.fiabilite);
  if (!(r.agregats.valeur_stock > 0) || !(r.agregats.ca_prevu >= 0)) ko.push('agrégats');
  if (!(typeof r.taux.valorisation_stock === 'number' && typeof r.taux.rapprochement_ventes === 'number')) ko.push('taux');
  if (!(r.duree_ms.apres_avec_mode1 < 2000)) ko.push('durée ' + r.duree_ms.apres_avec_mode1 + ' ms');
  let ecrit = false;
  try { R.client(jeu).from('products').insert({}); ecrit = true; } catch (_) { /* attendu */ }
  if (ecrit) ko.push('écriture acceptée');
  if (ko.length) { ko.forEach(k => console.error('RECETTE ' + k)); process.exit(1); }
  console.log('PASS test_achats_pa3_mode1_20261216 : ' + EPREUVES.length + ' épreuves vertes, ' + MUTANTS.length + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
