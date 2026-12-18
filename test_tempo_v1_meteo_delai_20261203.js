// Lot BANC-GERANT-TEMPO-V1 (guardian #409, 7392686407) : une réponse Open-Meteo qui ne vient jamais ne doit pas laisser
// NEXUS-Tempo-v1.html en chargement. On extrait recupererMeteo de la page telle qu'elle est servie, on lui donne un fetch
// qui ne répond jamais (sauf à l'annulation) et une horloge simulée, et on vérifie : annulation au délai, repli null,
// message « Météo indisponible ». Le mutant « délai retiré » doit rougir.
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const HTML = 'NEXUS-Tempo-v1.html';
let n = 0; const ok = async (nom, f) => { await f(); n++; console.log('  ok —', nom); };

function extraire(src) {
  const i = src.indexOf('const DELAI_METEO_MS'), j = src.indexOf('async function recupererMeteo');
  const debut = i >= 0 && i < j ? i : j;
  const fin = src.indexOf('// Jour le plus rentable (26/07/2026)', j);
  assert.ok(j > 0 && fin > j, 'recupererMeteo introuvable dans la page');
  return src.slice(debut, fin);
}
const Tempo = (() => { const ctx = { window: {}, console }; ctx.global = ctx.window; vm.createContext(ctx); vm.runInContext(fs.readFileSync('nexus-tempo.js', 'utf8'), ctx); return ctx.NexusTempo || ctx.window.NexusTempo; })();

// Horloge simulée : les minuteries ne partent que quand on les déclenche.
function monde(src, fetchImpl) {
  const minuteries = []; const effacees = [];
  const ctx = { NexusTempo: Tempo, AbortController, encodeURIComponent, console: { error() {} },
    setTimeout: (f, ms) => { minuteries.push({ f, ms }); return minuteries.length; }, clearTimeout: id => effacees.push(id), fetch: fetchImpl };
  vm.createContext(ctx);
  vm.runInContext(extraire(src) + '\nthis.recupererMeteo = recupererMeteo;', ctx);
  return { ctx, minuteries, effacees };
}
const jours = [{ date: '2026-11-01' }, { date: '2026-11-02' }];
// ÉCART DÉCLARÉ (MULTISITE-B1, 18/12/2026) : recupererMeteo reçoit la localisation du site (plus de constante de coordonnées). Valeurs fictives.
const LOC = { latitude: 12.3456, longitude: -45.6789, timezone: 'Europe/Paris' };
// fetch qui ne répond jamais, mais honore l'annulation comme un vrai navigateur.
const fetchMuet = (url, o) => new Promise((_, rej) => { if (o && o.signal) o.signal.addEventListener('abort', () => rej(new Error('annulé'))); });

(async () => {
  const src = fs.readFileSync(HTML, 'utf8');
  await ok('Open-Meteo ne répond jamais : la requête est annulée au délai et le repli null s\'applique', async () => {
    const { ctx, minuteries } = monde(src, fetchMuet);
    const p = ctx.recupererMeteo(jours, LOC);
    await Promise.resolve();
    assert.strictEqual(minuteries.length, 1, 'un délai doit être armé');
    assert.ok(minuteries[0].ms > 0 && minuteries[0].ms <= 8000, 'délai maximal 8 s, trouvé : ' + minuteries[0].ms);
    minuteries[0].f();
    assert.strictEqual(await p, null);
  });
  await ok('la page affiche « Météo indisponible » quand la météo est nulle', async () => {
    const r = Tempo.analyserMeteo(Tempo.croiserMeteo(jours.map(j => Object.assign({ total: 100 }, j)), null));
    assert.strictEqual(r.disponible, false); assert.ok(/Météo indisponible/.test(r.message), r.message);
  });
  await ok('Open-Meteo répond : les données sont rendues et le délai est effacé', async () => {
    const rep = { ok: true, json: async () => ({ daily: { time: ['2026-11-01'], precipitation_sum: [1.5], temperature_2m_max: [30], temperature_2m_min: [24] } }) };
    const { ctx, effacees } = monde(src, async () => rep);
    const m = await ctx.recupererMeteo(jours, LOC);
    assert.strictEqual(m['2026-11-01'].precipitationMm, 1.5); assert.strictEqual(effacees.length, 1, 'minuterie non effacée');
  });
  await ok('le signal d\'annulation est bien transmis à fetch', async () => {
    let signal; const { ctx } = monde(src, async (u, o) => { signal = o && o.signal; return { ok: false, status: 500 }; });
    await ctx.recupererMeteo(jours, LOC); assert.ok(signal && typeof signal.aborted === 'boolean');
  });
  await ok('mutant « délai retiré » : la page resterait en attente (épreuve rouge)', async () => {
    const mut = src.replace("const minuteur = setTimeout(() => ctrl.abort(), DELAI_METEO_MS);", 'const minuteur = 0;');
    assert.notStrictEqual(mut, src, 'mutation sans effet');
    const { ctx, minuteries } = monde(mut, fetchMuet);
    const p = ctx.recupererMeteo(jours, LOC); await Promise.resolve();
    assert.strictEqual(minuteries.length, 0, 'sans délai, rien ne vient annuler');
    const etat = await Promise.race([p.then(() => 'termine'), new Promise(r => setImmediate(() => r('bloque')))]);
    assert.strictEqual(etat, 'bloque');
  });
  await ok('mutant « signal non transmis » : l\'annulation n\'atteint pas fetch', async () => {
    const mut = src.replace('fetch(url, { signal: ctrl.signal })', 'fetch(url)'); assert.notStrictEqual(mut, src);
    const { ctx, minuteries } = monde(mut, fetchMuet);
    const p = ctx.recupererMeteo(jours, LOC); await Promise.resolve(); minuteries[0].f();
    assert.strictEqual(await Promise.race([p.then(() => 'termine'), new Promise(r => setImmediate(() => r('bloque')))]), 'bloque');
  });
  console.log(n + ' contrôles, 0 KO');
})().catch(e => { console.error('KO', e.message); process.exit(1); });
