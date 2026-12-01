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
const DIRS = { [arg('nom2', 'ETAPE3')]: arg('v2'), [arg('nom1', 'ETAPE2')]: arg('v1') };
const PAGES = arg('pages', 'NEXUS-Carburants-Pilotage-v1.html').split(',');
const N = 5;
const VUES = [[1280, 800], [375, 812]];
const VARIANTES = arg('variantes', 'base,sans-bandeau,pastille-masquee,sans-mono700,pastille-masquee+sans-mono700,sans-statut').split(',');
const VARIANTES_ANCIENNES = ['base', 'sans-bandeau', 'sans-statut', 'sans-rattrapage', 'reserve-zones', 'reserve-tout', 'reserve-situation', 'reserve-pleine', 'sbd+situation', 'sbd+pleine'];
const RES = '#situationZone{min-height:135px}#lectureNexusZone{min-height:120px}#commandeCarburantZone{min-height:120px}#livraisonZone{min-height:60px}';
const CSS_NEUTRE = { 'pastille-masquee': '#releveStatutJour.lecture{display:none!important}', 'pastille-masquee+sans-mono700': '#releveStatutJour.lecture{display:none!important}', 'sans-statut': '#releveStatutJour{display:none!important}', 'sans-rattrapage': '#rattrapageZone{display:none!important}',
  'reserve-zones': RES,
  'sbd+situation': '#situationZone{min-height:1322px}',
  'sbd+pleine': '#situationZone{min-height:1322px}#rattrapageZone{min-height:295px}@media(max-width:600px){#rattrapageZone{min-height:333px}}#releveStatutJour{display:inline-block;min-width:143px;min-height:31px}',
  'reserve-situation': '#situationZone{min-height:1322px}',
  'reserve-pleine': '#situationZone{min-height:1322px}#rattrapageZone{min-height:295px}@media(max-width:600px){#rattrapageZone{min-height:333px}}#releveStatutJour{display:inline-block;min-width:143px;min-height:31px}',
  'reserve-tout': RES + '#releveStatutJour{display:inline-block;min-width:11em;min-height:1.3em}#rattrapageZone{min-height:96px}#heroCarburants #texte,#heroCarburants .entete-texte{min-height:96px}' };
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
  m.zones = [];
  const h = (id) => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().height) : null; };
  const nav = () => { const e = document.querySelector('nav.quick-nav'); return e ? Math.round(e.getBoundingClientRect().y) : null; };
  const suivre = (l) => { const t = Math.round(performance.now()); for (const r of l) { const cible = r.target && r.target.nodeType === 1 ? r.target : (r.target && r.target.parentElement); if (!cible) continue;
    const zone = cible.closest ? cible.closest('#rattrapageZone,#situationZone,#sec-situation,header,#marqueurCalendrier,.selecteurs') : null; if (!zone) continue;
    const ajouts = [...r.addedNodes].map(a => a.nodeType === 1 ? court(a) + '[h=' + Math.round(a.getBoundingClientRect().height) + ']' : '#texte').slice(0, 6);
    const retires = [...r.removedNodes].map(a => a.nodeType === 1 ? court(a) : '#texte').slice(0, 4);
    if (!ajouts.length && !retires.length) continue;
    m.zones.push({ t, zone: court(zone), ajouts, retires, hRatt: h('rattrapageZone'), hSit: h('situationZone'), navY: nav() }); } };
  new MutationObserver(suivre).observe(document, { subtree: true, childList: true });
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
  const r = await p.evaluate(() => ({ url: location.pathname, ...window.__coq, tailles: Object.fromEntries(['releveStatutJour','rattrapageZone','situationZone','lectureNexusZone','commandeCarburantZone','livraisonSousTitre'].map(i => { const e = document.getElementById(i); const r = e && e.getBoundingClientRect(); return [i, r ? [Math.round(r.width), Math.round(r.height)] : null]; })), fontsStatut: document.fonts ? document.fonts.status : null }));
  await p.close();
  return r;
}

async function passe(etiquette, racine, env) {
  const srv = await servir(racine), base = 'http://127.0.0.1:' + PORT + '/';
  const browser = await chromium.launch();
  const sortie = {};
  try {
    for (const [w, hh] of VUES) for (const v of VARIANTES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: hh } });
      const info = { cssBlocsRetires: 0 };
      if (v === 'sans-bandeau' || v.startsWith('sbd+')) await ctx.route('**/nexus-bandeau-environnement.js*', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '/* neutralisé (mesure) */' }));
      if (v === 'sans-polices') await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      if (v === 'sans-mono700' || v === 'pastille-masquee+sans-mono700') await ctx.route(/fonts\.googleapis\.com/, async r => { const rep = await r.fetch(); let t = await rep.text();
        t = t.replace(/(\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*font-family:\s*'IBM Plex Mono';[^}]*font-weight:\s*700;[^}]*\}/g, () => { info.cssBlocsRetires++; return ''; });
        await r.fulfill({ response: rep, body: t }); });
      if (CSS_NEUTRE[v]) await ctx.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }); }, CSS_NEUTRE[v]);
      const p0 = await ctx.newPage();
      await connecter(p0, base, env.NEXUS_TEST_MANAGER_NOM || 'Manager Test', env.NEXUS_TEST_MANAGER_PIN);
      await p0.evaluate(() => localStorage.setItem('nexus_theme', 'jour'));
      await p0.close();
      for (const page of PAGES) {
        if (CSS_NEUTRE[v] && !/Pilotage/.test(page)) continue;
        const mesures = [];
        for (let i = 0; i < N; i++) mesures.push(await charger(ctx, base, page));
        sortie[etiquette + ' | ' + w + 'x' + hh + ' | ' + v + ' | ' + page] = { mesures, info };
      }
      await ctx.close();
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
  return { clsMedian: mediane(cls), cls, polices: mesures[0].polices, lignes };
}

function ligneZones(m) { return m.zones.map(z => z.t + ' ms ' + z.zone + ' +[' + z.ajouts.join(',') + '] -[' + z.retires.join(',') + '] hRatt=' + z.hRatt + ' hSit=' + z.hSit + ' navY=' + z.navY).join('\n      '); }

(async () => {
  const env = process.env;
  
  if (!env.NEXUS_TEST_MANAGER_PIN) { console.error('ROUGE : NEXUS_TEST_MANAGER_PIN absent. Mesure non faite, ce n\'est pas un vert.'); process.exit(1); }
  fs.mkdirSync(SORTIE, { recursive: true });
  const brut = {};
  for (const [et, dir] of Object.entries(DIRS)) { if (!dir) { console.error('--v1 et --v2 requis'); process.exit(2); } Object.assign(brut, await passe(et, dir, env)); }
  const txt = [], rapport = {};
  for (const [cle, { mesures, info }] of Object.entries(brut)) {
    const s = rapport[cle] = synthese(mesures);
    txt.push('\n=== ' + cle + ' ===' + (info.cssBlocsRetires ? ' (blocs @font-face Plex Mono 700 retirés : ' + info.cssBlocsRetires + ')' : ''));
    txt.push('CLS médian ' + s.clsMedian.toFixed(4) + ' (' + s.cls.map(x => x.toFixed(4)).join(' ') + ')');
    txt.push('  polices : ' + (s.polices.map(p => p.t + ' ms ' + p.n.join(',')).join(' ; ') || 'aucun événement'));
    if (!s.lignes.length) txt.push('  aucun décalage');
    for (const l of s.lignes) txt.push('  - ' + l.element + ' : ' + l.valeurMediane.toFixed(4) + ' à ~' + l.instantMedian + ' ms, vu dans ' + l.chargements + '/' + N + ' ; rect ' + JSON.stringify(l.avant) + ' → ' + JSON.stringify(l.apres) + ' ; causes ' + JSON.stringify(l.causes));
    if (/Pilotage/.test(cle) && mesures[0].tailles) txt.push('  tailles finales [l,h] (1er chargement) : ' + JSON.stringify(mesures[0].tailles));
    if (/Pilotage/.test(cle) && /base|sans-bandeau/.test(cle)) txt.push('  mutations (zones suivies, 1er chargement) :\n      ' + ligneZones(mesures[0]));
  }
  fs.writeFileSync(path.join(SORTIE, 'mesure-coquille-2.json'), JSON.stringify({ rapport, brut }, null, 1));
  fs.writeFileSync(path.join(SORTIE, 'mesure-coquille-2.txt'), txt.join('\n'));
  console.log(txt.join('\n'));
})().catch(e => { console.error('ROUGE : ' + String(e.message).split('\n')[0]); process.exit(1); });
