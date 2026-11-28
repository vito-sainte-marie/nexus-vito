// Lot M0 : module partagé nexus-diag-perf.js. Sans ?diag=perf il ne fait rien ; avec, il compte exactement.
const assert = require('assert'), fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'nexus-diag-perf.js');
function charger(search) {
  delete require.cache[SRC];
  global.window = global; global.location = { search: search, pathname: '/NEXUS-Produits-v1.html' };
  delete global.NexusDiagPerf;
  return require(SRC);
}
let n = 0; const ok = (m) => { n++; console.log('OK ' + m); };

// 1. Sans paramètre : inactif, fetch intact, aucun document touché.
const f0 = async () => ({ status: 200 }); global.fetch = f0;
let D = charger('');
assert.strictEqual(D.actif, false); assert.strictEqual(global.fetch, f0);
assert.strictEqual(D.rapport(), null); const c = {}; assert.strictEqual(D.envelopperClient(c), c);
assert.strictEqual(typeof D.marque, 'function'); D.marque('x'); D.joindre('a', 1);
ok('sans ?diag=perf : inactif, fetch inchangé, fonctions vides');

// 2. Fonctions pures : vagues et doublons.
const R = (cle, debut, fin) => ({ cle, debut, fin });
assert.strictEqual(D.calculerVagues([R('a', 0, 300), R('b', 0, 300), R('c', 0, 300)]), 1);
assert.strictEqual(D.calculerVagues([R('a', 0, 300), R('b', 300, 600), R('c', 600, 900)]), 3);
assert.strictEqual(D.calculerVagues([R('a', 0, 300), R('b', 0, 300), R('c', 300, 600), R('d', 300, 600)]), 2);
assert.strictEqual(D.doublons([R('a'), R('a'), R('a'), R('b')]).total, 2);
assert.strictEqual(D.cle('get', 'https://x.supabase.co/rest/v1/t?b=2&a=1'), D.cle('GET', '/rest/v1/t?a=1&b=2'));
const s = D.synthese([R('a', 0, 9000), R('a', 0, 100)], 9500);
assert.strictEqual(s.attentesPlus8s.length, 1); assert.strictEqual(s.doublons, 1);
ok('vagues, doublons, clé, attentes > 8 s');

// 3. Avec le paramètre : faux client où chaque requête met 300 ms (temps simulé par date injectée).
(async () => {
  let t = 0; const perf = { now: () => t, mark() {}, getEntriesByType: () => [], setResourceTimingBufferSize() {} };
  global.performance = perf; global.document = undefined; delete global.PerformanceObserver; delete global.MutationObserver;
  D = charger('?diag=perf');
  assert.strictEqual(D.actif, true);
  const faux = {
    from(table) { const b = { filtres: [], eq(k, v) { this.filtres.push(k + v); return this; }, select() { return this; },
      then(ok2) { const r = { data: [], error: null }; return new Promise((res) => setTimeout(() => res(ok2 ? ok2(r) : r), 0)); } }; return b; }
  };
  // temps simulé : chaque then avance l'horloge de 300 ms à la résolution
  const orig = faux.from; faux.from = function (tb) { const b = orig(tb), th = b.then; b.then = function (o, k) { return th.call(b, (x) => { t += 0; return o ? o(x) : x; }, k); }; return b; };
  const cl = D.envelopperClient(faux);
  const vague = async (liste) => { const debut = t; await Promise.all(liste.map((x) => cl.from(x).select().eq('site', 'a'))); t = debut + 300; };
  // Les débuts et fins sont pris sur l'horloge injectée : on les pilote à la main.
  const appel = async (tb, t1, t2) => { t = t1; const p = cl.from(tb).select().eq('site', 'a').then((x) => x); t = t2; await p; };
  await Promise.all([appel('a', 0, 300), appel('b', 0, 300), appel('c', 0, 300)]);
  await Promise.all([appel('d', 300, 600), appel('a', 300, 600)]);
  await appel('e', 600, 900);
  const r = D.rapport();
  assert.strictEqual(r.requetes, 6);
  assert.strictEqual(r.vagues, 3, 'vagues ' + r.vagues);
  assert.deepStrictEqual(r.parVague, { 1: 3, 2: 2, 3: 1 });
  assert.strictEqual(r.doublons, 1);
  assert.strictEqual(r.doublonsDetail[0].fois, 2);
  assert.strictEqual(r.attentesPlus8s.length, 0);
  D.joindre('chargeurs', [1]); assert.deepStrictEqual(D.rapport().chargeurs, [1]);
  ok('avec ?diag=perf : 6 requêtes, 3 vagues, 1 doublon');

  // 4. Les pages équipées chargent le module avant nexus-auth.js.
  ['NEXUS-App-v1','NEXUS-Brief-v1','NEXUS-Produits-v1','NEXUS-Cockpit-v2','NEXUS-Radar-Manager-v1','NEXUS-Rapport-v1','NEXUS-Carburants-Pilotage-v1','NEXUS-Tempo-v2','NEXUS-Paye-v1','NEXUS-Inventaire-Manager-v1','NEXUS-FDJ-Manager-v1','NEXUS-Campagne-v2'].forEach((p) => {
    const h = fs.readFileSync(path.join(__dirname, p + '.html'), 'utf8');
    const a = h.search(/nexus-diag-perf\.js\?v=/), b = h.search(/nexus-auth\.js\?v=/);
    assert(a > 0 && a < b, p + ' : diag avant auth');
  });
  ok('12 pages équipées, module avant nexus-auth.js');
  console.log(n + ' vérifications OK');
})().catch((e) => { console.error(e); process.exit(1); });
