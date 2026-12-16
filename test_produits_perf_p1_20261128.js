// P1 (28/11/2026) : budget de requêtes de l'écran Produits, mesuré sur la page réelle avec un client simulé.
// Le client répond après 40 ms (réel) ; les durées sont ramenées à 300 ms par requête (ECHELLE = 7,5), l'ordre de grandeur
// d'un aller-retour depuis la Martinique. On compte les requêtes, les vagues (chaîne de dépendances la plus longue),
// les doublons et le maximum de requêtes simultanées, et on compare les VALEURS au cliché pris sur la page d'avant.
//   P1_PAGE=<fichier>  page à mesurer (défaut : NEXUS-Produits-v1.html)   P1_REF=ecrire  réécrit le cliché de référence.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const R = __dirname, LAT = 40, ECHELLE = 300 / LAT, SITE = 'nexus-station-test';
const FIGE = Date.parse('2026-11-28T16:00:00Z');
const REF = path.join(R, 'test_produits_perf_p1_ref_20261128.json');

// --- jeu de données déterministe -------------------------------------------------------------
let graine = 7; const alea = () => (graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648;
const jour = (d0, n) => new Date(Date.parse(d0 + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const NOMS = Array.from({ length: 400 }, (_, i) => 'ARTICLE ' + String(i % 390).padStart(3, '0')); // 10 doublons de nom
function donnees() {
  const T = {}; let id = 0;
  T.products = [];
  for (let p = 0; p < 9; p++) {
    const debut = jour('2026-11-23', -28 * p), fin = jour(debut, 27);
    NOMS.forEach((a, i) => T.products.push({ id: 'p' + String(++id).padStart(6, '0'), site: SITE, article: a, rayon: ['Gaz', 'Boutique', 'Boissons', 'Épicerie'][i % 4], categorie: 'C' + (i % 12), code_barres: '3' + String(100000 + i),
      ca_ht: Math.round(alea() * 50000) / 100, marge_ht: Math.round(alea() * 9000) / 100, quantite: Math.floor(alea() * 90), tva: [5.5, 8.5, 2.1][i % 3], periode_debut: debut, periode_fin: fin }));
  }
  T.stock_releves = Array.from({ length: 2500 }, (_, i) => ({ id: 's' + String(i).padStart(6, '0'), site: SITE, categorie: 'C' + (i % 12), article: NOMS[i % 400], code_barres: '3' + String(100000 + (i % 400)),
    quantite_theorique: i % 50, quantite_reelle: (i * 7) % 50, releve_le: jour('2026-10-30', Math.floor(i / 100)) }));
  T.inventaire_zone_produit = Array.from({ length: 1200 }, (_, i) => ({ id: 'z' + String(i).padStart(5, '0'), site: SITE, designation: NOMS[i % 400] }));
  T.inventaire_comptages = Array.from({ length: 1500 }, (_, i) => ({ id: 'c' + String(i).padStart(5, '0'), site: SITE, produit_id: 'z' + String((i * 7) % 1200).padStart(5, '0'), quantite: i % 40, compte_le: jour('2026-09-01', i % 80), statut: 'valide' }));
  T.campagnes_nexus = [{ id: 'k1', site: SITE, nom: 'PETROMIX', date_debut: '2026-11-01', date_fin: '2026-12-31', produits_concernes: [] }, { id: 'k2', site: SITE, nom: 'RENTRÉE', date_debut: '2026-08-01', date_fin: '2026-09-30', produits_concernes: [] }];
  T.campagne_objectifs_produits = [
    { id: 'o1', site: SITE, campagne_id: 'k1', article: NOMS[3], version: 1, seuil_unites: 10, objectif_valide_jour: 5, pa_promo_ht: 1.2 },
    { id: 'o2', site: SITE, campagne_id: 'k1', article: NOMS[4], version: 1, seuil_unites: 12, objectif_valide_jour: 6, pa_promo_ht: 1.5 },
    { id: 'o3', site: SITE, campagne_id: 'k2', article: NOMS[5], version: 1, seuil_unites: 8, objectif_valide_jour: 4, pa_promo_ht: 0.9 }];
  T.campagne_ventes_points = [{ id: 'v1', site: SITE, campagne_id: 'k1', batch_id: 'b1', article: NOMS[3], date_fin: '2026-11-20', importe_le: '2026-11-21T08:00:00Z', quantite: 14, ca_ht: 40, ca_estime: 40, absent_du_fichier: false }];
  T.campagne_ventes_annulations = [];
  T.product_photos = [{ id: 'ph1', site: SITE, categorie: 'C1', article: NOMS[1], photo_url: 'http://x/p.jpg', source: 'm', verifie_le: '2026-11-01' }];
  T.produits_nature_reference = [{ id: 'n1', site: SITE, article: NOMS[2], nature: 'gaz' }];
  T.produits_justifications_marge = [{ id: 'j1', site: SITE, article: NOMS[6], motif: 'promo' }];
  T.produits_tva_confirmations = [{ id: 't1', site: SITE, article: NOMS[7], tva: 8.5 }];
  T.produits_appel = [{ id: 'a1', site: SITE, article: NOMS[8] }];
  T.marge_exceptions = [{ id: 'm1', site: SITE, article: NOMS[9] }];
  T.journal_decisions = [{ id: 'd1', site: SITE, article: NOMS[10], decision: 'x' }];
  return T;
}

// --- client simulé -------------------------------------------------------------------------------
function creerClient(T, trace) {
  const t0 = process.hrtime.bigint(); const maintenant = () => Number(process.hrtime.bigint() - t0) / 1e6;
  const etat = { enVol: 0, maxVol: 0 };
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function executer(q) {
    let rows = (T[q.table] || []).filter(r => q.f.every(([op, c, v]) => op === 'eq' ? r[c] === v : op === 'lt' ? r[c] < v : op === 'gte' ? r[c] >= v : op === 'in' ? v.includes(r[c]) : true));
    rows = rows.map((r, i) => [r, i]).sort((x, y) => { for (const [c, asc] of q.o) { const k = cmp(x[0][c], y[0][c]); if (k) return asc ? k : -k; } return x[1] - y[1]; }).map(x => x[0]);
    const total = rows.length;
    if (q.range) rows = rows.slice(q.range[0], q.range[1] + 1);
    if (q.lim != null) rows = rows.slice(0, q.lim);
    const res = { data: q.head ? null : rows.map(r => ({ ...r })), error: null };
    if (q.count) res.count = total;
    return res;
  }
  const from = table => {
    const q = { table, f: [], o: [], range: null, lim: null, count: null, head: false, cols: '*' };
    const b = {
      select(cols, opt) { q.cols = cols; if (opt) { q.count = opt.count || null; q.head = !!opt.head; } return b; },
      eq(c, v) { q.f.push(['eq', c, v]); return b; }, lt(c, v) { q.f.push(['lt', c, v]); return b; }, gte(c, v) { q.f.push(['gte', c, v]); return b; }, in(c, v) { q.f.push(['in', c, v]); return b; },
      order(c, o) { q.o.push([c, !(o && o.ascending === false)]); return b; }, limit(n) { q.lim = n; return b; }, range(a, z) { q.range = [a, z]; return b; },
      then(ok, ko) {
        const cle = JSON.stringify([q.table, q.cols, q.f, q.o, q.range, q.lim, q.count, q.head]);
        const e = { table, cle, debut: maintenant(), fin: 0 }; trace.push(e);
        etat.enVol++; etat.maxVol = Math.max(etat.maxVol, etat.enVol);
        return new Promise(res => setTimeout(() => { e.fin = maintenant(); etat.enVol--; res(executer(q)); }, LAT)).then(ok, ko);
      },
    };
    return b;
  };
  return { client: { from, storage: { from: () => from('x') }, functions: { invoke: () => Promise.resolve({ data: null, error: null }) } }, etat };
}
function vagues(trace) {
  const niv = trace.map(() => 1);
  trace.forEach((a, i) => trace.forEach((b, j) => { if (b.fin && b.fin <= a.debut) niv[i] = Math.max(niv[i], niv[j] + 1); }));
  // niv est calculé dans l'ordre d'arrivée : on itère jusqu'à stabilité (les chaînes sont courtes).
  for (let k = 0; k < 40; k++) { let ch = false; trace.forEach((a, i) => trace.forEach((b, j) => { if (b.fin <= a.debut && niv[j] + 1 > niv[i]) { niv[i] = niv[j] + 1; ch = true; } })); if (!ch) break; }
  return Math.max(0, ...niv);
}
function doublons(trace) { const m = new Map(); trace.forEach(e => m.set(e.cle, (m.get(e.cle) || 0) + 1)); return [...m.values()].filter(n => n > 1).reduce((s, n) => s + n - 1, 0); }

// --- exécution de la page réelle -------------------------------------------------------------------
const figer = v => JSON.stringify(v, (k, x) => x instanceof Map ? { __map: [...x.entries()] } : x instanceof Set ? { __set: [...x] } : x);
const empreinte = v => { const s = figer(v); return { sha: crypto.createHash('sha1').update(s || 'undefined').digest('hex'), n: (s || '').length }; };

function executer(html) {
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let code = scripts[scripts.length - 1];
  // Reveal V1-B : les annexes (comptages, promotions, photos) arrivent après l'accueil ; la capture se fait quand elles sont toutes posées.
  const CAPTURE = '.then(() => { ANNEXES_OK = true; });';
  assert.strictEqual(code.split(CAPTURE).length, 2, 'point de capture introuvable (ou multiple)');
  code = code.replace(CAPTURE, '.then(() => { ANNEXES_OK = true; __fini({ SYNTHESE_PRODUITS, RESUME_PRODUITS, MESURES_PRODUITS, COMPTAGES_PRODUITS, PROMOTIONS_BRUTES, PRODUCT_PHOTOS }); });');
  const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : mk(), apply: () => mk(), construct: () => mk(), set: () => true, has: () => true });
  const errs = [], win = {}, trace = [];
  const ctx = vm.createContext(new Proxy(win, { get: (t, k) => k in t ? t[k] : (k === 'undefined' ? undefined : mk()), set: (t, k, v) => { t[k] = v; return true; }, has: () => true }));
  class DateFigee extends Date { constructor(...a) { if (a.length) super(...a); else super(FIGE); } static now() { return FIGE; } }
  Object.assign(ctx, { URLSearchParams, Promise, console: { ...console, error() {}, warn() {} }, Date: DateFigee, Math, Number, String, Array, Object, JSON, Set, Map, Intl, Error, RegExp, isNaN, parseFloat, parseInt, Boolean, encodeURIComponent });
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.nexusRequireAuth = () => Promise.resolve({ id: 'e1', site_id: SITE, role: 'manager', nom: 'T' });
  ctx.nexusFuseauSite = async () => 'America/Martinique';
  ctx.NexusSkeleton = undefined; ctx.nexusEstManager = () => true;
  const { client, etat } = creerClient(donnees(), trace); ctx.nexusClient = client;
  const els = {};
  const elem = id => els[id] || (els[id] = new Proxy({ innerHTML: '', textContent: '', value: '' }, { get: (t, k) => k in t ? t[k] : mk(), set: (t, k, v) => { t[k] = v; return true; } }));
  ctx.document = { getElementById: elem, querySelector: () => mk(), querySelectorAll: () => [], addEventListener() {}, createElement: () => mk(), body: mk(), documentElement: mk() };
  ctx.location = { search: '', href: 'http://x/', pathname: '/x' };
  for (const f of ['nexus-periodes.js', 'nexus-conseiller.js', 'nexus-marge.js', 'nexus-produits-mesure.js', 'nexus-campagne-outils.js', 'nexus-campagne-ventes.js', 'nexus-produits-vues.js', 'nexus-scanner-tarifaire.js', 'nexus-badge-etat.js', 'nexus-politique-tarifaire.js', 'nexus-politique-tarifaire-registres.js', 'nexus-politique-tarifaire-ecran.js', 'nexus-produits-securite.js']) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx, { filename: f });
  ctx.setTimeout = f => { try { f(); } catch (e) { errs.push(e); } };
  const pu = e => errs.push(e); process.on('unhandledRejection', pu);
  return new Promise(resolve => {
    const debut = Date.now.call(Date); const h0 = process.hrtime.bigint();
    let capture = null, ms = null;
    ctx.__fini = c => { ms = Number(process.hrtime.bigint() - h0) / 1e6; capture = c; setImmediate(() => setImmediate(() => { process.off('unhandledRejection', pu); resolve({ errs, capture, ms, trace, etat, ecrans: Object.fromEntries(Object.entries(els).filter(([k, e]) => !(k === 'impBanniere' && e.innerHTML === '' && e.textContent === '') /* bannière d'import libérée : touchée par le script, mais elle n'affiche aucune valeur */).map(([k, e]) => [k, { h: e.innerHTML.replace(/ data-ind>/g, '>').replace(/<span data-count="[^"]*" data-dec="\d+">([^<]*)<\/span>/g, '$1') /* Reveal V1-C : les marqueurs data-count et l'attribut data-ind enveloppent le chiffre déjà formaté ; une fois retirés, le HTML est identique à celui d'avant */, t: e.textContent }])) }); })); };
    try { vm.runInContext(code, ctx, { filename: 'page.js' }); } catch (e) { errs.push(e); }
    setTimeout(() => { if (!capture) { process.off('unhandledRejection', pu); resolve({ errs, capture: null, ms: null, trace, etat, ecrans: {} }); } }, 20000);
  });
}

(async () => {
  const page = process.env.P1_PAGE || path.join(R, 'NEXUS-Produits-v1.html');
  const r = await executer(fs.readFileSync(page, 'utf8'));
  assert.deepStrictEqual(r.errs.map(e => String(e && e.message)), [], 'erreur à l\'exécution de la page');
  assert.ok(r.capture, 'le chargement de la page n\'est pas allé au bout');
  const c = r.capture;
  if (process.env.P1_DUMP) fs.writeFileSync(process.env.P1_DUMP, JSON.stringify(c.MESURES_PRODUITS, null, 1));
  assert.ok(c.MESURES_PRODUITS && Object.keys(c.MESURES_PRODUITS).length, 'aucune mesure produite');
  assert.ok(c.COMPTAGES_PRODUITS instanceof Map && c.COMPTAGES_PRODUITS.size > 0, 'aucun comptage');
  assert.ok(c.PROMOTIONS_BRUTES && c.PROMOTIONS_BRUTES.campagnes.length === 2, 'promotions absentes');
  if (process.env.P1_ECRAN) fs.writeFileSync(process.env.P1_ECRAN, JSON.stringify(r.ecrans, null, 1));
  const mesure = {
    requetes: r.trace.length, vagues: vagues(r.trace), doublons: doublons(r.trace), maxSimultanees: r.etat.maxVol,
    msSimules: Math.round(r.ms * ECHELLE),
    valeurs: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, empreinte(v)])), ecran: empreinte(r.ecrans),
  };
  if (process.env.P1_TRACE) r.trace.forEach(e => console.log(String(Math.round(e.debut)).padStart(5), String(Math.round(e.fin)).padStart(5), e.cle.slice(0, 150)));
  console.log('mesure :', JSON.stringify({ ...mesure, valeurs: undefined, ecran: undefined }));
  if (process.env.P1_REF === 'ecrire') { fs.writeFileSync(REF, JSON.stringify(mesure, null, 2) + '\n'); console.log('référence écrite :', REF); process.exit(0); }
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  // 0. PA-3a : `ventes_par_jour` est exposé hors du bloc stock. Sans ce seul champ, les mesures restent celles d'avant PA-3a,
  //    au bit près (empreinte de MESURES_PRODUITS au commit c4ba9d6b). Toute autre modification de sortie fait rougir ici.
  const AVANT_PA3A = { sha: '1233c6e2d09000c2a7cc6c7acd5b2d8f8f5842ba', n: 1570338 };
  const sansVentesParJour = c.MESURES_PRODUITS.map(e => { const { ventes_par_jour, ...reste } = e.m; return { ...e, m: reste }; });
  assert.deepStrictEqual(empreinte(sansVentesParJour), AVANT_PA3A, 'PA-3a : sans ventes_par_jour, les mesures diffèrent de celles d\'avant');
  // 1. Les valeurs sont identiques au cliché d'avant, au bit près.
  for (const k of Object.keys(ref.valeurs)) assert.deepStrictEqual(mesure.valeurs[k], ref.valeurs[k], 'valeur modifiée : ' + k);
  assert.deepStrictEqual(mesure.ecran, ref.ecran, 'texte de l\'écran modifié');
  console.log('OK  valeurs identiques : ' + Object.keys(ref.valeurs).join(', ') + ' + texte de l\'écran');
  // 2. Budget de requêtes.
  assert.strictEqual(mesure.doublons, 0, 'requêtes en double : ' + mesure.doublons);
  assert.ok(mesure.maxSimultanees <= 6, 'plus de 6 requêtes simultanées : ' + mesure.maxSimultanees);
  // Avec 6 requêtes en vol au plus, 26 requêtes de 300 ms ne tiennent pas en moins de ceil(26/6)=5 créneaux : le plafond fixe ce plancher.
  // La profondeur de dépendances (la chaîne qui ne peut pas être raccourcie) se lit donc sans plafond : c'est elle que la cible de 4 vagues borne.
  const sansPlafond = await executer(fs.readFileSync(page, 'utf8').replace('const LIMITE_REQUETES = 6;', 'const LIMITE_REQUETES = 99;'));
  const profondeur = vagues(sansPlafond.trace);
  console.log('profondeur de dépendances (sans plafond) :', profondeur, '; avec plafond de 6 :', mesure.vagues);
  assert.ok(profondeur <= 4, 'plus de 4 vagues de dépendances : ' + profondeur);
  assert.ok(mesure.vagues <= Math.ceil(mesure.requetes / 6) + 1, 'files d\'attente anormales : ' + mesure.vagues + ' vagues');
  assert.ok(mesure.msSimules < ref.msSimules, 'pas plus rapide que la référence');
  console.log(`OK  budget : ${mesure.requetes} requêtes (avant ${ref.requetes}), ${mesure.vagues} vagues (avant ${ref.vagues}), 0 doublon, ${mesure.maxSimultanees} simultanées max, ${mesure.msSimules} ms simulés (avant ${ref.msSimules})`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
