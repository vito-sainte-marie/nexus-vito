// OPTIMA-PERF (Guardian 7789099940) : lecture des sources paginées d'Optima (products, catalogue du mode 1, relevé
// de stock) en une première page qui porte le compte, puis les pages restantes en parallèle, au plus 4 à la fois.
// Épreuves de forme (profondeur du chemin critique en allers-retours, concurrence bornée, products sans attente du
// stock, catalogue sans attente des lignes du relevé) et épreuves de résultat (mêmes lignes, même ordre, mêmes agrégats au
// centime que la lecture page après page, sur le banc et avec l'outil de recette).
// Client Supabase simulé en mémoire (celui de l'outil de recette), latence simulée constante par requête : la
// profondeur compte des allers-retours, jamais une durée réelle. Aucune base, aucun outil Supabase, aucune donnée
// réelle : jeu fictif généré (jeuFictif). Règle 12.10 : chaque règle a son épreuve et son mutant.
// Guardian 7790987837 : repli. Si le serveur refuse le filtre des périodes (400 ou PGRST100), le catalogue est relu
// une seule fois sans ce filtre, avec un avertissement nommé ; toute autre erreur remonte (épreuves P4 à P5c).
// Guardian 7790312309, point 2 : le mode 1 ne lit que les colonnes qu'il utilise et que les périodes utiles (épreuves
// P1 à P3) ; le client simulé ne rend que les colonnes demandées et applique le filtre logique, comme la base.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const D = __dirname;
const R = require(path.join(D, 'outils', 'recette', 'optima-mode1-recette.js'));
const FICHIER = 'nexus-achats-import.js';
const SOURCE_IMPORT = fs.readFileSync(path.join(D, FICHIER), 'utf8');
const LAT = 2; // ms par requête simulée

// Référence « page après page » : le même adaptateur, une page à la fois et sans compte (l'enchaînement d'avant).
function serie(src) {
  const a = 'const CONCURRENCE_PAGES = 4;', b = 'const total = Number.isInteger(r0.count) ? r0.count : null;';
  if (src.split(a).length !== 2 || src.split(b).length !== 2) throw new Error('ancre de la référence en série introuvable');
  return src.replace(a, 'const CONCURRENCE_PAGES = 1;').replace(b, 'const total = null;');
}
const charger = src => R.chargerModules({ [FICHIER]: src });

// Client instrumenté : chaque requête répond après LAT ms. Profondeur d'une requête = 1 + la plus grande profondeur
// des requêtes déjà terminées quand elle part (avec une latence constante, c'est son rang en allers-retours).
function instrumente(tables, o) {
  o = o || {};
  const base = R.client(tables);
  const J = { requetes: [], enVol: new Map(), maxEnVol: new Map(), profTerminee: 0, stockFini: false };
  J.profondeur = filtre => J.requetes.filter(filtre || (() => true)).reduce((m, r) => Math.max(m, r.prof), 0);
  J.max = source => J.maxEnVol.get(source) || 0;
  // Pseudo-requête longue (l'état du stock) : n allers-retours.
  J.retarder = (n, valeur) => new Promise(ok => setTimeout(() => { J.stockFini = true; ok(valeur); }, n * LAT));
  const client = { J, rpc: base.rpc, from(table) {
    const q = base.from(table), w = {}, info = { table, cols: '', ops: [], filtres: [] };
    ['eq', 'in', 'gte', 'lte', 'or', 'order', 'limit', 'maybeSingle'].forEach(k => { w[k] = (...a) => { q[k](...a); info.ops.push(k + ':' + a[0]); info.filtres.push([k].concat(a)); return w; }; });
    w.range = (x, y) => { q.range(x, y); info.de = x; return w; };
    w.select = (cols, opt) => { info.cols = String(cols); info.compte = !!(opt && opt.count); q.select(cols, o.sansCompte ? undefined : opt); return w; };
    ['insert', 'update', 'upsert', 'delete'].forEach(k => { w[k] = (...a) => q[k](...a); });
    w.then = (ok, ko) => {
      const source = table + '|' + info.cols + '|' + info.ops.filter(x => /^(lte|gte|eq):/.test(x)).sort().join(',');
      const r = { table, source, cols: info.cols, filtres: info.filtres, de: info.de, compte: info.compte, prof: J.profTerminee + 1, apresStock: J.stockFini };
      J.requetes.push(r);
      J.enVol.set(source, (J.enVol.get(source) || 0) + 1);
      J.maxEnVol.set(source, Math.max(J.max(source), J.enVol.get(source)));
      return new Promise(fin => setTimeout(fin, LAT)).then(() => q).then(res => {
        J.enVol.set(source, J.enVol.get(source) - 1);
        J.profTerminee = Math.max(J.profTerminee, r.prof);
        if (o.erreurA !== undefined && info.de === o.erreurA && table === o.erreurTable) return { data: null, error: { message: 'page simulée en échec' } };
        const filtre = info.filtres.some(x => x[0] === 'or'), catalogue = table === 'products' && info.ops.includes('lte:periode_fin');
        // Serveur qui ne sait pas lire le filtre logique : 400, avec ou sans code PGRST100 (statut porté par la réponse).
        if (o.refusOr && table === 'products' && filtre) { J.refus = (J.refus || 0) + 1;
          return { data: null, count: null, status: 400, error: Object.assign({ message: 'failed to parse logic tree (simulé)' }, o.refusOr.code ? { code: o.refusOr.code } : {}) }; }
        // Erreur sans rapport avec le filtre, sur la première page du catalogue filtré ou non, au plus `fois` fois.
        const ec = o.erreurCatalogue;
        if (ec && catalogue && info.de === 0 && filtre === !!ec.filtre && (J.echecsCatalogue || 0) < ec.fois) { J.echecsCatalogue = (J.echecsCatalogue || 0) + 1;
          return { data: null, count: null, status: ec.status, error: Object.assign({ message: 'erreur simulée sans rapport avec le filtre' }, ec.code ? { code: ec.code } : {}) }; }
        if (o.compteDecale && res && typeof res.count === 'number') return Object.assign({}, res, { count: Math.max(0, res.count - o.compteDecale) });
        return res;
      }).then(ok, ko);
    };
    return w;
  } };
  return client;
}

// ---------- jeux fictifs ----------
const N = 4500; // 8 335 lignes de catalogue (9 pages), 4 500 lignes de relevé (5 pages), 4 001 lignes products de la période (5 pages)
const JEU = R.jeuFictif(N);
const SITE = JEU.site, ANALYSE = JEU.date_analyse;
// Période publiée close entre le relevé (30/11) et la date d'analyse (10/12), aux quantités énormes : le catalogue,
// borné au jour du relevé, ne la lit pas ; le moteur la nomme parmi les périodes écartées.
function jeuAvecPeriodeApresReleve() {
  const t = JSON.parse(JSON.stringify(JEU));
  t.import_batches.push({ id: 'vApres', site: SITE, intention: 'ventes_catalogue', statut: 'published', periode_debut: '2026-12-01', periode_fin: '2026-12-05', publie_le: '2026-12-06T08:00:00Z' });
  for (let i = 1; i <= 50; i++) t.products.push({ id: 'pz' + i, site: SITE, categorie: 'Catégorie 1', article: 'Article fictif ' + String(i).padStart(5, '0'), ca: 9999, marge: 999,
    prix_achat: 77, prix_vente: 99, tva: 20, quantite: 5000, periode_debut: '2026-12-01', periode_fin: '2026-12-05', code_barres: String(3000000000000 + i) });
  return t;
}
const JEU_APRES = jeuAvecPeriodeApresReleve();
// Point 2 : périodes avec lot mais sans lot publié (brouillon, annulé) closes avant le relevé, aux prix et quantités
// énormes : inutiles au mode 1, elles ne sont pas lues. Une période à la fois brouillon et publiée reste lue ; un
// brouillon clos après le relevé n'entre pas dans le filtre (la borne au jour du relevé l'écarte déjà).
const INUTILES = [['2026-09-01', '2026-09-30', 'draft'], ['2026-07-01', '2026-07-31', 'cancelled']];
function jeuAvecPeriodesInutiles() {
  const t = JSON.parse(JSON.stringify(JEU));
  INUTILES.forEach(([d, f, st], j) => {
    t.import_batches.push({ id: 'vI' + j, site: SITE, intention: 'ventes_catalogue', statut: st, periode_debut: d, periode_fin: f, publie_le: null });
    for (let i = 1; i <= 40; i++) t.products.push({ id: 'pi' + j + '-' + i, site: SITE, categorie: 'Catégorie 1', article: 'Article fictif ' + String(i * 7).padStart(5, '0'),
      ca: 9999, marge: 999, prix_achat: 88, prix_vente: 99, tva: 20, quantite: 4000, periode_debut: d, periode_fin: f, code_barres: String(3000000000000 + i * 7) });
  });
  t.import_batches.push({ id: 'vI9', site: SITE, intention: 'ventes_catalogue', statut: 'draft', periode_debut: '2026-11-01', periode_fin: '2026-11-29', publie_le: null });
  t.import_batches.push({ id: 'vI8', site: SITE, intention: 'ventes_catalogue', statut: 'draft', periode_debut: '2026-12-01', periode_fin: '2026-12-03', publie_le: null });
  return t;
}
const JEU_INUTILES = jeuAvecPeriodesInutiles();
// Lecture d'avant le point 2 (192b1c42) : identifiant du catalogue et doublons complets, aucune période écartée.
function large(src) {
  const r = [["const COLONNES_CATALOGUE_MODE1 = 'categorie,", "const COLONNES_CATALOGUE_MODE1 = 'id, categorie,"],
    ["const COLONNES_DOUBLONS = 'valeurs,", "const COLONNES_DOUBLONS = 'numero_ligne, cle_metier, valeurs,"],
    ['const PERIODES_EXCLUES_MAX = 50;', 'const PERIODES_EXCLUES_MAX = 0;']];
  return r.reduce((x, [a, b]) => { if (x.split(a).length !== 2) throw new Error('ancre de la lecture large introuvable'); return x.replace(a, b); }, src);
}
const COLONNES_UTILES = ['article', 'categorie', 'code_barres', 'periode_debut', 'periode_fin', 'prix_achat', 'prix_vente', 'quantite'];
// Relevé d'exactement 2 000 lignes (multiple de la taille de page) et compte exact.
const JEU_2000 = R.jeuFictif(2000);

const json = x => JSON.parse(JSON.stringify(x));
// Une même source chargée sur le même jeu, sans option, rend la même vue : elle n'est calculée qu'une fois (le moteur
// du mode 1 coûte environ une seconde de calcul par chargement ; la suite borne chaque fichier à 30 s).
const VUES = new Map();
function vue(src, tables, o, extra) {
  if (o || extra) return vueNeuve(src, tables, o, extra);
  if (!VUES.has(tables)) VUES.set(tables, new Map());
  const m = VUES.get(tables);
  if (!m.has(src)) m.set(src, vueNeuve(src, tables));
  return m.get(src);
}
async function vueNeuve(src, tables, o, extra) {
  const M = charger(src);
  const c = instrumente(tables, o);
  const v = await M.adaptateur.chargerVue(c, { site_id: tables.site }, Object.assign({ mesure: M.mesure, mode1: true, horizon: 30, aujourdhui: tables.date_analyse,
    dateAnalyse: tables.date_analyse }, extra || {}));
  return { v, J: c.J, L: v.lectures };
}
// avecLots : les lots de ventes du site sont transmis comme chargerVue les transmet (lecture des périodes utiles).
async function brutMode1(src, tables, o, avecLots) {
  const M = charger(src);
  const c = instrumente(tables, o);
  const L = M.adaptateur.compteursMode1 ? M.adaptateur.compteursMode1() : {};
  const lots = avecLots ? Promise.resolve(tables.import_batches.filter(l => l.site === tables.site && l.intention === 'ventes_catalogue')) : undefined;
  const b = await M.adaptateur.chargerMode1(c, tables.site, tables.date_analyse, { lectures: L, lots });
  return { b, J: c.J, L };
}
// Avertissements émis pendant f (console.warn remplacé le temps de l'appel, puis rendu).
const NOM_REPLI = 'NexusAchatsImport.repli_filtre_periodes';
async function avecWarns(f) {
  const vus = [], avant = console.warn;
  console.warn = (...a) => { vus.push(a.map(String).join(' ')); };
  try { const r = await f(); return { r, vus, repli: vus.filter(x => x.includes(NOM_REPLI)) }; }
  catch (e) { e.warns = vus; e.repli = vus.filter(x => x.includes(NOM_REPLI)); throw e; }
  finally { console.warn = avant; }
}
async function erreurDe(f) { try { await f(); } catch (e) { return e; } return null; }
const premieresPages = J => J.requetes.filter(r => estCatalogue(r) && r.de === 0);
const estCatalogue = r => r.table === 'products' && /lte:periode_fin/.test(r.source);
const estReleve = r => r.table === 'stock_releves' && /quantite_theorique/.test(r.source);
const estProducts2 = r => r.table === 'products' && /eq:periode_debut/.test(r.source);

// ---------- épreuves ----------
const EPREUVES = [
  ['F1. chemin critique de la page (mode 1 et mode 2) : au plus 4 allers-retours ; le catalogue part au deuxième, avec le relevé', async ({ src }) => {
    const { J } = await vue(src, JEU);
    const p = J.profondeur();
    // Borne : jour du relevé (1), première page avec le compte (2), puis 8 pages restantes du catalogue par vagues de
    // 4 au plus (3 et 4). Page après page, le même jeu en demande 10.
    assert.ok(p <= 4, 'profondeur ' + p + ' > 4');
    const c0 = J.requetes.filter(estCatalogue).reduce((m, r) => Math.min(m, r.prof), Infinity);
    assert.strictEqual(c0, 2, 'première page du catalogue au rang ' + c0 + ' (attendu : juste après le jour du relevé)');
    assert.strictEqual(J.requetes.filter(estCatalogue).length, 9, 'pages du catalogue');
  }],
  ['F1b. la référence page après page dépasse la borne sur le même jeu (l\'épreuve F1 mord)', async ({ src }) => {
    const { J } = await vue(serie(src), JEU);
    assert.ok(J.profondeur() >= 9, 'profondeur en série ' + J.profondeur());
  }],
  ['F2. concurrence : jamais plus de 4 requêtes en vol par source, et au moins 2 (lecture parallèle effective)', async ({ src }) => {
    const { J } = await vue(src, JEU);
    const sources = Array.from(J.maxEnVol.keys());
    sources.forEach(s => assert.ok(J.max(s) <= 4, s + ' : ' + J.max(s) + ' en vol'));
    const cat = J.requetes.find(estCatalogue).source;
    assert.ok(J.max(cat) >= 2 && J.max(cat) <= 4, 'catalogue : ' + J.max(cat));
  }],
  ['R1. lignes lues : mêmes lignes, même ordre que page après page (catalogue, relevé)', async ({ src }) => {
    const a = await brutMode1(src, JEU), b = await brutMode1(serie(src), JEU);
    // Comparaison par chaîne : le message de différence d'un tableau de 4 500 lignes coûte plusieurs secondes.
    const cle = l => JSON.stringify(l);
    assert.ok(cle(a.b.products.map(r => r.article + r.periode_fin)) === cle(b.b.products.map(r => r.article + r.periode_fin)), 'ordre du catalogue');
    assert.ok(cle(a.b.releve.map(r => r.article)) === cle(b.b.releve.map(r => r.article)), 'ordre du relevé');
    assert.strictEqual(a.b.releve.length, N);
    assert.deepStrictEqual(json(a.b), json(b.b));
  }],
  ['R2. mêmes agrégats au centime (mode 1 et vue mode 2) que la lecture page après page', async ({ src }) => {
    const a = await vue(src, JEU), b = await vue(serie(src), JEU);
    assert.deepStrictEqual(json(a.v), json(b.v));
    const ag = a.v.mode1.agregat;
    assert.ok(ag.valeur_stock.valeur > 0 && ag.references_retenues > 0, 'agrégat vide');
  }],
  ['R3. outil de recette : même sortie (agrégats, exclusions, taux, lectures) avant et après', async ({ src }) => {
    const a = await R.recette(JEU, { sources: { [FICHIER]: src } }), b = await R.recette(JEU, { sources: { [FICHIER]: serie(src) } });
    delete a.duree_ms; delete b.duree_ms;
    assert.deepStrictEqual(json(a), json(b));
  }],
  ['R4. sans compte (en-tête absent) : lecture page après page, mêmes lignes', async ({ src }) => {
    const a = await brutMode1(src, JEU, { sansCompte: true }), b = await brutMode1(serie(src), JEU);
    assert.deepStrictEqual(json(a.b), json(b.b));
    assert.strictEqual(a.L.products_mode1, 9);
  }],
  ['R5. multiple exact de 1 000 : 2 000 lignes de relevé lues, la page vide finale aussi', async ({ src }) => {
    const a = await brutMode1(src, JEU_2000), b = await brutMode1(serie(src), JEU_2000);
    assert.strictEqual(a.b.releve.length, 2000);
    assert.deepStrictEqual(json(a.b), json(b.b));
    assert.strictEqual(a.J.requetes.filter(estReleve).length, 3);
  }],
  ['R6. compte périmé (lignes ajoutées entre le compte et la lecture) : la lecture va jusqu\'au bout', async ({ src }) => {
    const a = await brutMode1(src, JEU, { compteDecale: 2500 }), b = await brutMode1(serie(src), JEU);
    assert.strictEqual(a.b.products.length, b.b.products.length);
    assert.strictEqual(a.b.releve.length, N);
    assert.deepStrictEqual(json(a.b), json(b.b));
  }],
  ['R7. une page en échec fait échouer le chargement (jamais un catalogue partiel)', async ({ src }) => {
    let err = null;
    try { await brutMode1(src, JEU, { erreurA: 3000, erreurTable: 'products' }); } catch (e) { err = e; }
    assert.ok(err && /page simulée en échec/.test(err.message || ''), 'aucune erreur');
  }],
  ['F3. products (mode 2) n\'attendent pas l\'état du stock ; stock toujours rendu', async ({ src }) => {
    const M = charger(src);
    const c = instrumente(JEU);
    const etat = [{ fictif: true }];
    const stock = { chargerEtat: () => c.J.retarder(60, etat), stockPourUsage: () => null, invaliderCache() {} };
    const d = await M.adaptateur.charger(c, SITE, null, { stock, mesure: M.mesure });
    const p2 = c.J.requetes.filter(estProducts2);
    assert.strictEqual(p2.length, 5, 'pages products');
    p2.forEach(r => assert.strictEqual(r.apresStock, false, 'page products ' + r.de + ' partie après le stock'));
    assert.ok(Math.max(...p2.map(r => r.prof)) <= 3, 'profondeur products');
    assert.strictEqual(d.etatsStock, etat);
    assert.strictEqual(d.products.length, 4001);
  }],
  ['B1. date d\'analyse après le relevé : la période close entre les deux n\'est pas lue, agrégats inchangés', async ({ src }) => {
    const a = await brutMode1(src, JEU_APRES);
    assert.ok(!a.b.products.some(r => r.periode_fin === '2026-12-05'), 'le catalogue lit une période close après le relevé');
    const avec = await vue(src, JEU_APRES), sans = await vue(src, JEU);
    // Seule différence admise : la période close après le relevé est nommée parmi les périodes écartées.
    assert.ok(/"debut":"2026-12-01","fin":"2026-12-05","motif":"lot_apres_releve"/.test(JSON.stringify(avec.v.mode1)), 'période non signalée');
    ['agregat', 'lignes', 'references'].forEach(k => assert.deepStrictEqual(json(avec.v.mode1[k]), json(sans.v.mode1[k]), k));
    assert.ok(json(avec.v.mode1.lignes).length > 0);
  }],
  ['P1. forme : le catalogue lit les 8 colonnes utiles, borné au jour du relevé, sans borne basse, et n\'écarte que les périodes à lot non publié', async ({ src }) => {
    const { J } = await brutMode1(src, JEU_INUTILES, undefined, true);
    const cat = J.requetes.filter(estCatalogue);
    assert.ok(cat.length > 0, 'catalogue non lu');
    cat.forEach(r => {
      assert.deepStrictEqual(r.cols.split(',').map(x => x.trim()).sort(), COLONNES_UTILES, 'colonnes du catalogue : ' + r.cols);
      const f = r.filtres.filter(x => ['eq', 'lte', 'gte', 'or', 'in'].includes(x[0])).map(x => x.slice(0, 3).join(':'));
      assert.deepStrictEqual(f, ['eq:site:' + SITE, 'lte:periode_fin:2026-11-30',
        'or:and(or(periode_debut.neq.2026-07-01,periode_fin.neq.2026-07-31),or(periode_debut.neq.2026-09-01,periode_fin.neq.2026-09-30))'], 'filtres du catalogue');
    });
    const dbl = J.requetes.filter(r => r.table === 'import_row_results');
    assert.strictEqual(dbl.length, 1);
    assert.strictEqual(dbl[0].cols, 'valeurs, import_batches!inner(site, intention, statut, date_releve)', 'colonnes des doublons');
    // Sur le jeu sans période inutile, aucun filtre logique n'est envoyé.
    const sans = await brutMode1(src, JEU, undefined, true);
    sans.J.requetes.filter(estCatalogue).forEach(r => assert.ok(!r.filtres.some(x => x[0] === 'or'), 'filtre envoyé sans période inutile'));
  }],
  ['P1b. la vue transmet au mode 1 les lots déjà lus : filtre envoyé, lots lus une seule fois', async ({ src }) => {
    const { J } = await vue(src, JEU_INUTILES);
    const cat = J.requetes.filter(estCatalogue);
    assert.ok(cat.length > 0 && cat.every(r => r.filtres.some(x => x[0] === 'or')), 'filtre des périodes absent de la vue');
    assert.strictEqual(J.requetes.filter(r => r.table === 'import_batches').length, 1, 'lots relus');
  }],
  ['P2. périodes : aucune ligne d\'une période à lot non publié n\'est lue ; publiées, brouillon republié et hors circuit le sont', async ({ src }) => {
    const { b } = await brutMode1(src, JEU_INUTILES, undefined, true);
    const lues = new Set(b.products.map(r => r.periode_debut + '_' + r.periode_fin));
    INUTILES.forEach(([d, f]) => assert.ok(!lues.has(d + '_' + f), 'période inutile lue ' + d));
    ['2026-06-01_2026-06-30', '2026-10-01_2026-10-31', '2026-11-01_2026-11-29', '2026-05-01_2026-05-31'].forEach(k => assert.ok(lues.has(k), 'période utile non lue ' + k));
    const L = await brutMode1(large(src), JEU_INUTILES, undefined, true);
    assert.strictEqual(L.b.products.length - b.products.length, 80, 'lignes en moins');
  }],
  ['P3. mêmes agrégats au centime que la lecture d\'avant (colonnes et périodes complètes), sur le banc et avec l\'outil de recette', async ({ src }) => {
    const a0 = await vue(src, JEU_INUTILES), b0 = await vue(large(src), JEU_INUTILES);
    assert.deepStrictEqual(json(a0.v), json(b0.v));
    assert.ok(a0.v.mode1.agregat.valeur_stock.valeur > 0);
    const a = await R.recette(JEU_INUTILES, { sources: { [FICHIER]: src } }), b = await R.recette(JEU_INUTILES, { sources: { [FICHIER]: large(src) } });
    delete a.duree_ms; delete b.duree_ms;
    assert.deepStrictEqual(json(a), json(b));
  }],
  // Repli (Guardian 7790987837) : un serveur qui refuse le filtre des périodes ne fait jamais échouer la page.
  ['P4. filtre refusé (400, PGRST100) : catalogue relu une fois sans le filtre, vue identique au centime, avertissement nommé', async ({ src }) => {
    // Référence : la source livrée sur un serveur qui lit le filtre (vue calculée une fois pour toutes).
    const { r: a, repli } = await avecWarns(() => vueNeuve(src, JEU_INUTILES, { refusOr: { code: 'PGRST100' } }));
    const ref = await vue(SOURCE_IMPORT, JEU_INUTILES);
    Object.keys(ref.v).filter(k => k !== 'lectures').forEach(k => assert.deepStrictEqual(json(a.v[k]), json(ref.v[k]), k));
    assert.ok(a.v.mode1.agregat.valeur_stock.valeur > 0);
    assert.strictEqual(a.J.refus, 1, 'requêtes refusées');
    const cat = a.J.requetes.filter(estCatalogue);
    assert.ok(cat.filter(r => !r.filtres.some(x => x[0] === 'or')).length >= 9, 'catalogue non relu sans filtre');
    assert.strictEqual(premieresPages(a.J).length, 2, 'première page du catalogue lue ' + premieresPages(a.J).length + ' fois');
    assert.strictEqual(repli.length, 1, 'avertissements ' + NOM_REPLI + ' : ' + repli.length);
    assert.ok(/PGRST100/.test(repli[0]), repli[0]);
  }],
  ['P4b. filtre refusé par un 400 sans code : même repli (le statut de la réponse accompagne l\'erreur)', async ({ src }) => {
    const { r: a, repli } = await avecWarns(() => brutMode1(src, JEU_INUTILES, { refusOr: {} }, true));
    const L = await brutMode1(large(src), JEU_INUTILES, undefined, true);
    assert.strictEqual(a.b.products.length, L.b.products.length, 'catalogue relu sans le filtre');
    assert.strictEqual(a.J.refus, 1);
    assert.strictEqual(repli.length, 1);
  }],
  ['P5. erreur sans rapport (500) sur la lecture filtrée : remontée telle quelle, aucun repli', async ({ src }) => {
    let vus;
    const e = await erreurDe(async () => { try { await avecWarns(() => brutMode1(src, JEU_INUTILES, { erreurCatalogue: { status: 500, code: 'XX000', fois: 1, filtre: true } }, true)); }
      catch (x) { vus = x.repli; throw x; } });
    assert.ok(e && /sans rapport/.test(e.message || ''), 'erreur non remontée : ' + (e && e.message));
    assert.strictEqual(e.code, 'XX000');
    assert.deepStrictEqual(vus, [], 'repli sur une erreur sans rapport');
  }],
  ['P5b. filtre refusé puis relecture sans filtre en échec : une seule relecture, l\'erreur de la relecture remonte', async ({ src }) => {
    let vus, J;
    const e = await erreurDe(async () => { try { await avecWarns(() => brutMode1(src, JEU_INUTILES, { refusOr: { code: 'PGRST100' }, erreurCatalogue: { status: 400, fois: 5, filtre: false } }, true)); }
      catch (x) { vus = x.repli; throw x; } });
    assert.ok(e && /sans rapport/.test(e.message || ''), 'erreur de la relecture non remontée : ' + (e && e.message));
    assert.strictEqual(vus.length, 1, 'avertissements : ' + vus.length);
  }],
  ['P5c. aucun filtre envoyé : un 400 sur le catalogue remonte, aucun repli', async ({ src }) => {
    let vus;
    const e = await erreurDe(async () => { try { await avecWarns(() => brutMode1(src, JEU, { erreurCatalogue: { status: 400, fois: 1, filtre: false } }, true)); }
      catch (x) { vus = x.repli; throw x; } });
    assert.ok(e && /sans rapport/.test(e.message || ''), 'erreur non remontée');
    assert.deepStrictEqual(vus, []);
  }],
];

// ---------- mutants ----------
const MUTANTS = [
  // [nom, avant, après, épreuve jouée en premier (les autres suivent si elle ne le tue pas)]
  ['retour à la lecture en série', 'const CONCURRENCE_PAGES = 4;', 'const CONCURRENCE_PAGES = 1;', 'F1.'],
  ['concurrence non bornée', 'Math.min(CONCURRENCE_PAGES, debuts.length)', 'debuts.length', 'F2.'],
  ['compte ignoré', 'const total = Number.isInteger(r0.count) ? r0.count : null;', 'const total = null;', 'F1.'],
  ['boucle de complétude retirée', 'while (pages[pages.length - 1].length === TAILLE_PAGE) {', 'while (false) {', 'R1.'],
  ['ordre des pages perdu', 'lues.forEach(p => pages.push(p));', 'lues.reverse().forEach(p => pages.push(p));', 'R1.'],
  ['erreur de page avalée', 'if (r && r.error) throw r.error;\n      return r || {};', 'return r || {};', 'R7.'],
  ['products attendent le stock', 'pLots.then(suite)]);', 'Promise.all([pLots, lireStock()]).then(([l]) => suite(l))]);', 'F3.'],
  ['catalogue attend les lignes du relevé', '    const [releve, products, doublons] = await Promise.all([',
    '    await paginer(\'stock_releves\', (option) => client.from(\'stock_releves\').select(COLONNES_RELEVE, option).eq(\'site\', site)'
    + '.gte(\'releve_le\', jour + \'T00:00:00.000Z\').lte(\'releve_le\', jour + \'T23:59:59.999Z\').order(\'id\', { ascending: true }));\n'
    + '    const [releve, products, doublons] = await Promise.all([', 'F1.'],
  ['catalogue borné à l\'analyse', ".lte('periode_fin', jour)).order('id', { ascending: true }))", ".lte('periode_fin', analyse)).order('id', { ascending: true }))", 'B1.'],
  // Point 2 (Guardian 7790312309) : lecture d'une colonne ou d'une période inutile.
  ['identifiant du catalogue relu', "const COLONNES_CATALOGUE_MODE1 = 'categorie,", "const COLONNES_CATALOGUE_MODE1 = 'id, categorie,", 'P1.'],
  ['colonne ca relue', "prix_vente, quantite, periode_debut, periode_fin, code_barres';", "prix_vente, quantite, ca, periode_debut, periode_fin, code_barres';", 'P1.'],
  ['clé métier des doublons relue', "const COLONNES_DOUBLONS = 'valeurs,", "const COLONNES_DOUBLONS = 'cle_metier, valeurs,", 'P1.'],
  ['périodes à lot non publié relues', 'const PERIODES_EXCLUES_MAX = 50;', 'const PERIODES_EXCLUES_MAX = 0;', 'P2.'],
  ['brouillon au-delà du relevé dans le filtre', ".filter(([, fin]) => fin <= jour)", ".filter(() => true)", 'P1.'],
  ['borne basse sur le catalogue', ".lte('periode_fin', jour)).order('id', { ascending: true }))", ".lte('periode_fin', jour).gte('periode_debut', debutFenetre)).order('id', { ascending: true }))", 'P1.'],
  ['période publiée écartée à la lecture', '.filter(c => !k.publiees.has(c))', '.filter(() => true)', 'P2.'],
  ['lots non transmis au mode 1', 'lots: lotsMode1 }', 'lots: null }', 'P1b.'],
  // Repli (Guardian 7790987837).
  ['pas de repli', 'if (!filtrerPeriodes || repli || !erreurDeFiltre(e)) throw e;', 'throw e;', 'P4.'],
  ['repli sur toute erreur', "return !!(e && typeof e === 'object' && (e.code === 'PGRST100' || e.status === 400));", 'return true;', 'P5.'],
  ['repli sans filtre envoyé', 'if (!filtrerPeriodes || repli || !erreurDeFiltre(e)) throw e;', 'if (repli || !erreurDeFiltre(e)) throw e;', 'P5c.'],
  ['repli en boucle', 'if (!filtrerPeriodes || repli || !erreurDeFiltre(e)) throw e;\n        repli = true;', 'if (!filtrerPeriodes || !erreurDeFiltre(e)) throw e;\n        repli = true; return avecRepli(lecture);', 'P5b.'],
  ['statut de la réponse non transmis', 'if (r && r.error && typeof r.error === \'object\' && r.status', 'if (false && r.status', 'P4b.'],
  ['avertissement absent', 'if (typeof console !== \'undefined\' && console.warn) console.warn(REPLI_FILTRE_PERIODES', 'if (false) console.warn(REPLI_FILTRE_PERIODES', 'P4.'],
  ['avertissement renommé', "const REPLI_FILTRE_PERIODES = 'NexusAchatsImport.repli_filtre_periodes';", "const REPLI_FILTRE_PERIODES = 'NexusAchatsImport.repli';", 'P4.'],
];

async function jouer(src, arret, premiere) {
  const echecs = [];
  const ordre = premiere ? EPREUVES.filter(([n]) => n.startsWith(premiere)).concat(EPREUVES.filter(([n]) => !n.startsWith(premiere))) : EPREUVES;
  if (ordre.length !== EPREUVES.length || (premiere && !ordre[0][0].startsWith(premiere))) throw new Error('épreuve ' + premiere + ' introuvable');
  for (const [nom, f] of ordre) {
    try { await f({ src }); } catch (e) { echecs.push(nom + ' : ' + (e && e.message || e)); if (arret) return echecs; }
  }
  return echecs;
}

(async () => {
  const echecs = await jouer(SOURCE_IMPORT, false);
  if (echecs.length) { echecs.forEach(e => console.error('ÉCHEC ' + e)); process.exit(1); }
  const survivants = [];
  for (const [nom, avant, apres, premiere] of MUTANTS) {
    const n = SOURCE_IMPORT.split(avant).length - 1;
    if (n !== 1) { console.error('ANCRE ' + nom + ' : ' + n + ' occurrence(s)'); process.exit(1); }
    const mute = SOURCE_IMPORT.replace(avant, () => apres);
    let e;
    try { e = await jouer(mute, true, premiere); } catch (x) { e = ['chargement : ' + x.message]; }
    if (!e.length) survivants.push(nom);
    else if (!e[0].startsWith(premiere)) console.log('mutant « ' + nom + ' » tué par ' + e[0].slice(0, 3) + ', pas par ' + premiere);
  }
  if (survivants.length) { survivants.forEach(s => console.error('MUTANT SURVIVANT ' + s)); process.exit(1); }
  // Relevé de banc (latence simulée constante, jamais une durée réelle) : allers-retours sur le chemin critique.
  const apres = await vue(SOURCE_IMPORT, JEU), avant = await vue(serie(SOURCE_IMPORT), JEU);
  console.log('banc (jeu fictif ' + N + ' références) : chemin critique ' + avant.J.profondeur() + ' allers-retours page après page, '
    + apres.J.profondeur() + ' après ; ' + apres.J.requetes.length + ' requêtes dans les deux cas : ' + (avant.J.requetes.length === apres.J.requetes.length));
  console.log('PASS test_achats_optima_perf_20261216 : ' + EPREUVES.length + ' épreuves vertes, ' + MUTANTS.length + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
