// Preuve Reveal V2 du Brief (#446, guardian #409 7299001955 et 7299286567) — LECTURE SEULE, aucune écriture en base.
// Compare deux arbres CONSTRUITS, servis l'un après l'autre sur http://127.0.0.1:4173 (origine autorisée de Test) :
//   V1 = arbre de `production`, V2 = arbre de #446. Même compte (Manager Test), deux mesures rapprochées.
// 1. IDENTITÉ : l'objet BRIEF produit par construireBrief (lu via window.__NEXUS_BRIEF__, injecté par page.route sur le HTML
//    servi, rien n'est modifié sur disque), sérialisé canoniquement, SHA-256. Les deux seuls champs d'horloge
//    (mentionBas, periodeLabel) sont neutralisés ; en cas d'écart le script liste les chemins qui diffèrent.
// 2. CAPTURES : 375×812 et 1280×800, Jour et Nuit, avant (V1) / après (V2).
// 3. MESURES (item 9 de la fiche), médiane de 5 chargements, en local : ce n'est PAS le CDN. Seuil appliqué à V2 ; un
//    dépassement REFUSE le lot, le seuil ne se règle pas. V1 sert de référence : l'écart V2 − V1 est rapporté.
// Usage : node preuve-brief-reveal.js --v1 <arbre> --v2 <arbre> --sortie <dossier> [--port 4173]
// Env : NEXUS_TEST_MANAGER_NOM, NEXUS_TEST_MANAGER_PIN (jamais imprimé). Sans PIN : ROUGE, jamais « sauté ».
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { connecter } = require('../recette-navigateur-test.js');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'))); }

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const PORT = Number(arg('port', 4173)), SORTIE = path.resolve(arg('sortie', 'sortie-preuve-brief'));
const DIRS = { V1: arg('v1'), V2: arg('v2') };
const BRIEF_PAGE = 'NEXUS-Brief-v1.html';
const SEUILS = { premierRendu: 200, indicateur: 1000, cls: 0, tachesLongues: 0, ajoutPage: 600 };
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

// Sérialisation canonique : clés triées, volatiles neutralisés par NOM de clé (pas par valeur).
const VOLATILES = new Set(['mentionBas', 'periodeLabel', 'fenetreFin']); // fenetreFin = horodatage « maintenant » de la fenêtre carburants (écart observé en CI : 32 s entre V1 et V2, seul chemin différent)
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') return Object.keys(v).sort().reduce((o, k) => { o[k] = VOLATILES.has(k) ? '<volatile>' : canon(v[k]); return o; }, {});
  return v === undefined ? null : v;
}
const empreinte = (b) => crypto.createHash('sha256').update(JSON.stringify(canon(b))).digest('hex');
function ecarts(a, b, chemin = '', sortie = []) {
  if (sortie.length > 40) return sortie;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!VOLATILES.has(k)) ecarts(a[k], b[k], chemin + '/' + k, sortie); }
  else if (JSON.stringify(a) !== JSON.stringify(b)) sortie.push(chemin + ' : ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
  return sortie;
}
const mediane = (t) => { const s = [...t].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// Observateurs posés avant tout script de la page.
const INIT = `(() => {
  const m = window.__mesure = { cls: 0, clsBrief: 0, clsAutre: 0, longues: 0, indicateur: null, indicVisible: null, pret: null };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { m.cls += e.value; const duBrief = (e.sources || []).some(x => x.node && x.node.nodeType === 1 && x.node.closest && x.node.closest('#briefRoot, #briefFooter')); if (duBrief) m.clsBrief += e.value; else m.clsAutre += e.value; (m.sources = m.sources || []).push({ v: +e.value.toFixed(4), t: Math.round(e.startTime), b: duBrief, n: (e.sources || []).slice(0, 3).map(x => { const n = x.node; return n ? (n.nodeName || '') + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ')[0] : '') : '?'; }) }); } }).observe({ type: 'layout-shift', buffered: true }); } catch (_) {}
  try { new PerformanceObserver(l => { m.longues += l.getEntries().length; }).observe({ type: 'longtask', buffered: true }); } catch (_) {}
  const verifie = () => {
    if (m.indicVisible === null) { const sk = document.getElementById('briefLoadingMsg') || document.querySelector('#briefRoot .dc-check-item'); const r = sk && sk.getBoundingClientRect(); if (r && r.width > 0 && r.height > 0 && getComputedStyle(sk).visibility !== 'hidden') m.indicVisible = performance.now(); }
    const el = document.querySelector('.brief-indice-value');
    if (el && m.indicateur === null && el.textContent.trim() !== '') m.indicateur = performance.now();
    const racine = document.getElementById('briefRoot');
    if (m.indicateur !== null && m.pret === null && racine && racine.getAttribute('aria-busy') !== 'true') m.pret = performance.now();
  };
  new MutationObserver(verifie).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const t = setInterval(() => { verifie(); if (m.pret !== null) clearInterval(t); }, 16);
})();`;

async function mesurer(ctx, base) {
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  await page.goto(new URL(BRIEF_PAGE, base).href, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__mesure && window.__mesure.pret !== null, null, { timeout: 30000 });
  await page.waitForTimeout(1500); // laisse passer un décalage tardif avant de lire CLS et tâches longues
  const r = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByType('paint').find(p => p.name === 'first-contentful-paint');
    const m = window.__mesure;
    return { responseEnd: nav.responseEnd, fcp: fcp ? fcp.startTime : null, indicateur: m.indicateur, indicVisible: m.indicVisible, pret: m.pret, cls: m.cls, clsBrief: m.clsBrief, clsAutre: m.clsAutre, sources: m.sources || [], longues: m.longues };
  });
  await page.close();
  return r;
}

async function passe(etiquette, racine, env) {
  const srv = await servir(racine), base = 'http://127.0.0.1:' + PORT + '/';
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await connecter(page, base, env.NEXUS_TEST_MANAGER_NOM || 'Manager Test', env.NEXUS_TEST_MANAGER_PIN);
    // Lecture de BRIEF : on injecte une ligne dans le HTML servi, jamais dans l'arbre sur disque.
    let injecte = 0;
    await ctx.route('**/' + BRIEF_PAGE + '*', async (route) => {
      const rep = await route.fetch();
      let corps = await rep.text();
      corps = corps.replace(/BRIEF = (brief|b);/, (s, v) => { injecte++; return s + ' window.__NEXUS_BRIEF__ = BRIEF;'; });
      await route.fulfill({ response: rep, body: corps });
    });
    const sortie = { etiquette, captures: [], mesures: [] };
    await page.addInitScript(INIT);
    await page.goto(new URL(BRIEF_PAGE, base).href, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__NEXUS_BRIEF__ && window.__mesure && window.__mesure.pret !== null, null, { timeout: 30000 });
    if (!injecte) throw new Error(etiquette + ' : ancre « BRIEF = brief|b; » introuvable, BRIEF illisible');
    sortie.brief = await page.evaluate(() => JSON.parse(JSON.stringify(window.__NEXUS_BRIEF__)));
    // Captures : 4 combinaisons. Le thème passe par le réglage mémorisé, comme pour un utilisateur.
    for (const theme of ['jour', 'sombre']) for (const [w, h] of [[375, 812], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate((t) => localStorage.setItem('nexus_theme', t), theme);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__mesure && window.__mesure.pret !== null, null, { timeout: 30000 });
      await page.waitForTimeout(1500);
      const f = path.join(SORTIE, etiquette + '-' + theme + '-' + w + 'x' + h + '.png');
      await page.screenshot({ path: f, fullPage: false });
      sortie.captures.push(path.basename(f));
    }
    await page.evaluate(() => localStorage.setItem('nexus_theme', 'jour'));
    await page.close();
    // Mesures : 5 chargements, contexte partagé (même session), thème Jour, 1280×800.
    await ctx.unroute('**/' + BRIEF_PAGE + '*');
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await ctx2.newPage();
    await connecter(p2, base, env.NEXUS_TEST_MANAGER_NOM || 'Manager Test', env.NEXUS_TEST_MANAGER_PIN);
    await p2.evaluate(() => localStorage.setItem('nexus_theme', 'jour'));
    await p2.close();
    for (let i = 0; i < 5; i++) sortie.mesures.push(await mesurer(ctx2, base));
    await ctx2.close();
    return sortie;
  } finally { await browser.close(); await new Promise(r => srv.close(r)); }
}

function resume(mesures) {
  return {
    premierRendu: mediane(mesures.map(m => m.fcp - m.responseEnd)),
    indicateur: mediane(mesures.map(m => m.indicateur)),
    indicVisible: mediane(mesures.map(m => m.indicVisible)),
    cls: mediane(mesures.map(m => m.cls)),
    clsBrief: mediane(mesures.map(m => m.clsBrief)),
    clsAutre: mediane(mesures.map(m => m.clsAutre)),
    tachesLongues: mediane(mesures.map(m => m.longues)),
    pagePleine: mediane(mesures.map(m => m.pret)),
  };
}

(async () => {
  if (!DIRS.V1 || !DIRS.V2) { console.error('--v1 et --v2 requis'); process.exit(2); }
  if (!process.env.NEXUS_TEST_MANAGER_PIN) { console.error('ROUGE : NEXUS_TEST_MANAGER_PIN absent — la preuve n\'est pas sautable pour ce lot.'); process.exit(1); }
  fs.mkdirSync(SORTIE, { recursive: true });
  const r1 = await passe('V1', DIRS.V1, process.env), r2 = await passe('V2', DIRS.V2, process.env);
  const h1 = empreinte(r1.brief), h2 = empreinte(r2.brief);
  const s1 = resume(r1.mesures), s2 = resume(r2.mesures);
  const ajout = s2.pagePleine - s1.pagePleine;
  const cpu = os.cpus();
  const verdicts = [
    ['identité BRIEF (SHA-256)', h1 === h2, h1 === h2 ? h1 : 'V1 ' + h1 + ' ≠ V2 ' + h2],
    ['premier rendu ≤ responseEnd + ' + SEUILS.premierRendu + ' ms', s2.premierRendu <= SEUILS.premierRendu, s2.premierRendu.toFixed(0) + ' ms (V1 ' + s1.premierRendu.toFixed(0) + ')'],
    ['(a) indicateur de chargement visible < ' + SEUILS.indicateur + ' ms (absolu)', s2.indicVisible < SEUILS.indicateur, s2.indicVisible.toFixed(0) + ' ms (V1 ' + s1.indicVisible.toFixed(0) + ')'],
    ['(b) première valeur : V2 pas plus lente que V1', s2.indicateur <= s1.indicateur, s2.indicateur.toFixed(0) + ' ms (V1 ' + s1.indicateur.toFixed(0) + ')'],
    ['CLS dû au Brief (#briefRoot, #briefFooter) = 0 (absolu)', s2.clsBrief === SEUILS.cls, s2.clsBrief.toFixed(4) + ' (V1 ' + s1.clsBrief.toFixed(4) + ')'],
    ['aucune tâche longue ajoutée', s2.tachesLongues <= s1.tachesLongues, s2.tachesLongues + ' (V1 ' + s1.tachesLongues + ')'],
    ['page pleine : ajout ≤ ' + SEUILS.ajoutPage + ' ms', ajout <= SEUILS.ajoutPage, (ajout >= 0 ? '+' : '') + ajout.toFixed(0) + ' ms (V1 ' + s1.pagePleine.toFixed(0) + ', V2 ' + s2.pagePleine.toFixed(0) + ')'],
  ];
  const rapport = { machine: { os: os.type() + ' ' + os.release(), cpu: cpu[0].model + ' ×' + cpu.length, memoireGo: Math.round(os.totalmem() / 1e9), node: process.version }, note: 'Mesures LOCALES (127.0.0.1:' + PORT + '), médiane de 5 : ce n\'est pas le CDN. L\'écart V1/V2 compte ; les seuils s\'appliquent à V2.', seuils: SEUILS, v1: s1, v2: s2, empreintes: { V1: h1, V2: h2 }, mesuresBrutes: { V1: r1.mesures, V2: r2.mesures }, captures: [...r1.captures, ...r2.captures], verdicts: verdicts.map(([n, ok, d]) => ({ controle: n, ok, detail: d })) };
  fs.writeFileSync(path.join(SORTIE, 'rapport.json'), JSON.stringify(rapport, null, 2));
  console.log('Machine : ' + rapport.machine.os + ', ' + rapport.machine.cpu + ', ' + rapport.machine.memoireGo + ' Go, node ' + rapport.machine.node);
  console.log(rapport.note);
  for (const [n, ok, d] of verdicts) console.log((ok ? 'OK    ' : 'ROUGE ') + n + ' : ' + d);
  if (h1 !== h2) for (const l of ecarts(r1.brief, r2.brief)) console.log('  écart BRIEF ' + l);
  for (const [et, r] of [['V1', r1], ['V2', r2]]) r.mesures.forEach((m, i) => { if (m.cls) console.log('  décalages ' + et + ' #' + (i + 1) + ' : ' + JSON.stringify(m.sources)); });
  console.log('  CLS hors Brief (coque HTML, lot à part, sans verdict) : V1 ' + s1.clsAutre.toFixed(4) + ' | V2 ' + s2.clsAutre.toFixed(4));
  console.log('  indicateur par chargement V1 : ' + r1.mesures.map(m => Math.round(m.indicateur)).join(', ') + ' | V2 : ' + r2.mesures.map(m => Math.round(m.indicateur)).join(', '));
  const rouge = verdicts.some(v => !v[1]);
  console.log(rouge ? 'LOT REFUSÉ : au moins un contrôle dépasse son seuil ou diffère (le seuil ne se règle pas).' : 'PREUVE VERTE : identité et seuils tenus par V2.');
  process.exit(rouge ? 1 : 0);
})().catch(e => { console.error('ROUGE preuve : ' + String(e.message || e).split('\n')[0]); process.exit(1); });
