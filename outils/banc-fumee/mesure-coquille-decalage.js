// Mesure du décalage de la coquille HTML (guardian #409, 7300275732, étape 1) — LECTURE SEULE, aucun code applicatif.
// Pour chaque page (App, Brief, Carburants-Pilotage) et chaque arbre (V1 = production, V2 = #446), 5 chargements, même montage
// local que preuve-brief-reveal.js (http://127.0.0.1:4173, Manager Test). Pour chaque décalage de mise en page :
//   quel élément (sélecteur court), à quel instant, de combien, et la cause candidate :
//   POLICE (décalage dans les 150 ms après un chargement de police), EN-TETE_INJECTE / BANDEAU_ENV (élément ajouté par script
//   après le premier rendu dont l'id ou la classe évoque l'en-tête ou le bandeau d'environnement), AUTRE.
// Usage : node mesure-coquille-decalage.js --v1 <arbre> --v2 <arbre> --sortie <dossier> [--port 4173]
// Env : NEXUS_TEST_MANAGER_NOM, NEXUS_TEST_MANAGER_PIN (jamais imprimé). Sans PIN : ROUGE, jamais « sauté ».
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { connecter } = require('../recette-navigateur-test.js');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'))); }

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const PORT = Number(arg('port', 4173)), SORTIE = path.resolve(arg('sortie', 'sortie-mesure-coquille'));
const DIRS = { V1: arg('v1'), V2: arg('v2') };
const PAGES = arg('pages', 'NEXUS-App-v1.html,NEXUS-Brief-v1.html,NEXUS-Carburants-Pilotage-v1.html').split(',');
const VUES = arg('vues', '1280x800').split(',').map(v => v.split('x').map(Number));
const N = 5;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

function servir(racine) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    const f = path.join(racine, p);
    if (!f.startsWith(path.resolve(racine) + path.sep) && f !== path.resolve(racine)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(b); });
  });
  return new Promise((ok, ko) => { srv.once('error', ko); srv.listen(PORT, '127.0.0.1', () => ok(srv)); });
}
const mediane = (t) => { if (!t.length) return 0; const s = [...t].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const INIT = `(() => {
  const m = window.__coq = { chg: [], polices: [], ajouts: [] };
  const court = (n) => { if (!n || n.nodeType !== 1) return n && n.nodeType === 3 ? '#texte<' + (n.parentElement ? court(n.parentElement) : '?') + '>' : '?';
    const cl = typeof n.className === 'string' ? n.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    return n.nodeName.toLowerCase() + (n.id ? '#' + n.id : '') + (cl ? '.' + cl : ''); };
  const chemin = (n) => { const p = []; let e = n && n.nodeType === 3 ? n.parentElement : n; for (let i = 0; e && i < 3; i++, e = e.parentElement) p.push(court(e)); return p.join(' < '); };
  const rect = (r) => r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null;
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) m.chg.push({ v: e.value, t: Math.round(e.startTime), src: (e.sources || []).slice(0, 4).map(s => ({ n: chemin(s.node), av: rect(s.previousRect), ap: rect(s.currentRect) })) }); }).observe({ type: 'layout-shift', buffered: true }); } catch (_) {}
  try { document.fonts.addEventListener('loadingdone', (ev) => { m.polices.push({ t: Math.round(performance.now()), n: (ev.fontfaces || []).map(f => f.family + ' ' + f.weight).slice(0, 4) }); }); } catch (_) {}
  new MutationObserver(l => { const t = Math.round(performance.now()); for (const r of l) for (const a of r.addedNodes) if (a.nodeType === 1 && a.parentElement && (a.parentElement === document.body || a.parentElement === document.documentElement)) m.ajouts.push({ t, n: court(a) }); }).observe(document, { subtree: true, childList: true });
})();`;

// Cause candidate d'un décalage, d'après les observations de la page (pas d'après une hypothèse).
function cause(c, ajouts, polices) {
  const noms = c.src.map(s => s.n).join(' | ');
  if (polices.some(p => c.t >= p.t - 20 && c.t <= p.t + 150)) return 'POLICE';
  const aj = ajouts.filter(a => a.t <= c.t + 20 && noms.includes(a.n));
  if (aj.length || /header|entete|en-tete|topbar|navbar|nav\b/i.test(noms)) return /env|banni|banner|test|staging/i.test(noms) ? 'BANDEAU_ENV' : 'EN-TETE_INJECTE';
  if (/env|banni|banner|staging/i.test(noms)) return 'BANDEAU_ENV';
  return 'AUTRE';
}

async function charger(ctx, base, page) {
  const p = await ctx.newPage();
  await p.addInitScript(INIT);
  await p.goto(new URL(page, base).href, { waitUntil: 'load' });
  await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ url: location.pathname, ...window.__coq, fontsStatut: document.fonts ? document.fonts.status : null }));
  await p.close();
  return r;
}

async function passe(etiquette, racine, env) {
  const srv = await servir(racine), base = 'http://127.0.0.1:' + PORT + '/';
  const browser = await chromium.launch();
  const sortie = {};
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p0 = await ctx.newPage();
    await connecter(p0, base, env.NEXUS_TEST_MANAGER_NOM || 'Manager Test', env.NEXUS_TEST_MANAGER_PIN);
    await p0.evaluate(() => localStorage.setItem('nexus_theme', 'jour'));
    await p0.close();
    await ctx.storageState({ path: path.join(require('os').tmpdir(), 'etat-coq-' + etiquette + '.json') });
    await ctx.close();
    for (const [w, h] of VUES) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, storageState: path.join(require('os').tmpdir(), 'etat-coq-' + etiquette + '.json') });
      for (const page of PAGES) {
        const mesures = [];
        for (let i = 0; i < N; i++) mesures.push(await charger(c2, base, page));
        sortie[page + ' @' + w + 'x' + h] = mesures;
      }
      await c2.close();
    }
  } finally { await browser.close(); await new Promise(r => srv.close(r)); }
  return sortie;
}

function synthese(mesures) {
  const cls = mesures.map(m => m.chg.reduce((a, c) => a + c.v, 0));
  const groupes = {};
  mesures.forEach(m => m.chg.forEach(c => {
    const cle = c.src.map(s => s.n.split(' < ')[0]).join(' + ') || '?';
    const g = groupes[cle] = groupes[cle] || { v: [], t: [], cause: {}, chargements: new Set(), ex: c.src[0] };
    g.v.push(c.v); g.t.push(c.t);
    const ca = cause(c, m.ajouts, m.polices); g.cause[ca] = (g.cause[ca] || 0) + 1;
  }));
  mesures.forEach((m, i) => m.chg.forEach(c => { const cle = c.src.map(s => s.n.split(' < ')[0]).join(' + ') || '?'; groupes[cle].chargements.add(i); }));
  const lignes = Object.entries(groupes).map(([cle, g]) => ({ element: cle, chemin: g.ex ? g.ex.n : '', avant: g.ex ? g.ex.av : null, apres: g.ex ? g.ex.ap : null, chargements: g.chargements.size, valeurMediane: mediane(g.v), instantMedian: mediane(g.t), causes: g.cause }));
  lignes.sort((a, b) => b.valeurMediane * b.chargements - a.valeurMediane * a.chargements);
  return { clsMedian: mediane(cls), cls, polices: mesures[0].polices, ajoutsCorps: mesures[0].ajouts.slice(0, 12), lignes };
}

(async () => {
  if (!DIRS.V1 || !DIRS.V2) { console.error('--v1 et --v2 requis'); process.exit(2); }
  const env = process.env;
  if (!env.NEXUS_TEST_MANAGER_PIN) { console.error('ROUGE : NEXUS_TEST_MANAGER_PIN absent. Mesure non faite, ce n\'est pas un vert.'); process.exit(1); }
  fs.mkdirSync(SORTIE, { recursive: true });
  const brut = {};
  for (const [et, dir] of Object.entries(DIRS)) brut[et] = await passe(et, dir, env);
  const rapport = {};
  const sortieTexte = [];
  for (const page of Object.keys(brut.V1)) {
    rapport[page] = {};
    sortieTexte.push('\n=== ' + page + ' ===');
    for (const et of ['V1', 'V2']) {
      const s = rapport[page][et] = synthese(brut[et][page]);
      sortieTexte.push(et + ' : CLS médian ' + s.clsMedian.toFixed(4) + ' (5 chargements : ' + s.cls.map(x => x.toFixed(4)).join(' ') + ')');
      sortieTexte.push('  polices chargées (1er chargement) : ' + (s.polices.map(p => p.t + ' ms ' + p.n.join(',')).join(' ; ') || 'aucun événement'));
      sortieTexte.push('  ajouts directs au corps (1er chargement) : ' + (s.ajoutsCorps.map(a => a.t + ' ms ' + a.n).join(' ; ') || 'aucun'));
      if (!s.lignes.length) sortieTexte.push('  aucun décalage');
      for (const l of s.lignes) sortieTexte.push('  - ' + l.element + ' : ' + l.valeurMediane.toFixed(4) + ' à ~' + l.instantMedian + ' ms, vu dans ' + l.chargements + '/5 ; rect ' + JSON.stringify(l.avant) + ' → ' + JSON.stringify(l.apres) + ' ; causes ' + JSON.stringify(l.causes) + ' ; chemin ' + l.chemin);
    }
  }
  try { fs.unlinkSync(path.join(require('os').tmpdir(), 'etat-coq-V1.json')); fs.unlinkSync(path.join(require('os').tmpdir(), 'etat-coq-V2.json')); } catch (_) {}
  fs.writeFileSync(path.join(SORTIE, 'mesure-coquille.json'), JSON.stringify({ rapport, brut }, null, 1));
  fs.writeFileSync(path.join(SORTIE, 'mesure-coquille.txt'), sortieTexte.join('\n'));
  console.log(sortieTexte.join('\n'));
})().catch(e => { console.error('ROUGE : ' + String(e.message).split('\n')[0]); process.exit(1); });
