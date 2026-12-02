#!/usr/bin/env node
// Essai ponctuel (02/12/2026) — LECTURE sur l'arbre construit, contre la connexion de Test.
//   node outils/essai-menu-missions-tempo.js --dir <arbre construit> [--port 4173]
// 1. Menu : liens de NEXUS-App-v1.html en Manager et en Gérant ; aucun ne doit mener à NEXUS-Tempo-v1.html.
// 2. Missions (a) : Manager de Test SANS service du jour -> renvoi vers Prise-De-Poste, aucun appel de données Missions.
//    Missions (b) : après une prise de poste (service du jour créé sur Test) -> page chargée, globaux présents.
// 3. Tempo v2 en Manager : erreurs console et rendu de la carte Boutique (natures).
// Écrit sur Test seulement (une prise de poste du compte Manager Test). Aucun contact avec Production.
// N'est PAS un contrôle de PR : sans PIN, il sort en code 0 en le disant.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const dir = path.resolve(arg('dir', '.')), port = Number(arg('port', 4173));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const sortie = [];
const dire = (...a) => { const l = a.join(' '); sortie.push(l); console.log(l); };

function servir() {
  return new Promise(res => {
    const s = http.createServer((rq, rp) => {
      let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(dir, path.normalize(p));
      if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rp.writeHead(404); return rp.end('absent'); }
      rp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); rp.end(fs.readFileSync(f));
    }).listen(port, '127.0.0.1', () => res({ s, url: 'http://127.0.0.1:' + port }));
  });
}

async function connecter(page, base, nom, pin) {
  await page.goto(base + '/NEXUS-Login-v1.html', { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="text"], input:not([type])').first().fill(nom);
  await page.locator('input[type="password"]').first().fill(pin);
  await page.getByRole('button', { name: /se connecter/i }).click();
  await page.waitForURL(u => !/NEXUS-Login/i.test(u.href), { timeout: 30000 });
}

function globauxMissions() {
  const html = fs.readFileSync(path.join(dir, 'NEXUS-Missions-v1.html'), 'utf8');
  const out = new Set(); let m; const reS = /<script[^>]*\ssrc="([^"?]+)[^"]*"/g;
  while ((m = reS.exec(html))) {
    if (/^https?:/.test(m[1])) continue;
    const f = path.join(dir, m[1]); if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, 'utf8'), re = /\b(?:window|global|globalThis|self)\.(Nexus\w+)\s*=(?!=)/g; let g;
    while ((g = re.exec(t))) out.add(g[1]);
  }
  return [...out].sort();
}

async function ouvrir(browser, base, nom, pin) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const etat = { erreurs: [], requetes: [] };
  page.on('console', m => { if (m.type() === 'error') etat.erreurs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => etat.erreurs.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('request', r => { const m = r.url().match(/\/rest\/v1\/(?:rpc\/)?([\w_]+)/); if (m) etat.requetes.push(m[1]); });
  await connecter(page, base, nom, pin);
  return { ctx, page, etat };
}

async function menu(browser, base, role, nom, pin) {
  const { ctx, page } = await ouvrir(browser, base, nom, pin);
  try {
    await page.goto(base + '/NEXUS-App-v1.html', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const cibles = new Set();
      document.querySelectorAll('a[href]').forEach(a => cibles.add(a.getAttribute('href')));
      document.querySelectorAll('[data-href],[data-page],[data-url],[onclick]').forEach(e => {
        const t = (e.getAttribute('data-href') || e.getAttribute('data-page') || e.getAttribute('data-url') || e.getAttribute('onclick') || '');
        (t.match(/NEXUS-[\w-]+\.html/g) || []).forEach(x => cibles.add(x));
      });
      return { url: location.pathname, cibles: [...cibles], htmlTempoV1: document.documentElement.outerHTML.includes('NEXUS-Tempo-v1.html') };
    });
    const html = r.cibles.filter(c => /\.html/.test(c));
    const v1 = html.filter(c => /NEXUS-Tempo-v1\.html/.test(c));
    dire(`MENU ${role} : page ${r.url} ; ${html.length} liens .html ; vers Tempo v1 : ${v1.length ? v1.join(', ') : 'AUCUN'} ; DOM rendu mentionne Tempo v1 : ${r.htmlTempoV1}`);
    dire(`MENU ${role} liens : ${html.map(h => h.replace(/^.*\//, '')).sort().join(' ')}`);
  } finally { await ctx.close(); }
}

async function prendreLePoste(page, base) {
  const alertes = []; page.on('dialog', async d => { alertes.push(d.message()); await d.dismiss().catch(() => {}); });
  let etape = 'ouverture';
  const vue = async () => ({ url: new URL(page.url()).pathname, texte: (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500) });
  try {
    await page.goto(base + '/NEXUS-Prise-De-Poste-v1.html', { waitUntil: 'domcontentloaded' });
    etape = 'cartes de rôle'; const cartes = page.locator('.pdp-carte[data-role]:not([aria-disabled="true"])');
    await cartes.first().waitFor({ timeout: 30000 });
    const manager = page.locator('.pdp-carte[data-role="manager"]');
    const cible = (await manager.count()) ? manager.first() : cartes.first();
    const role = await cible.getAttribute('data-role');
    etape = 'clic carte ' + role; await cible.click();
    etape = 'confirmation';
    const chg = page.locator('#btnConfirmerChangement');
    await Promise.race([chg.waitFor({ timeout: 20000 }).catch(() => {}), page.waitForURL(u => !/Prise-De-Poste/i.test(u.pathname), { timeout: 20000 }).catch(() => {})]);
    if (await chg.isVisible().catch(() => false)) { etape = 'changement de quart'; await chg.click(); await page.waitForURL(u => !/Prise-De-Poste/i.test(u.pathname), { timeout: 20000 }).catch(() => {}); }
    etape = 'fin'; await page.waitForTimeout(1500);
    const fin = await vue();
    return { atteint: /Prise-De-Poste/i.test(fin.url) ? 'bloque' : 'confirme', role, alertes, vue: fin, etape };
  } catch (e) { return { atteint: 'bloque', etape, alertes, vue: await vue() }; }
}

(async () => {
  const pinM = process.env.NEXUS_TEST_MANAGER_PIN, pinG = process.env.NEXUS_TEST_GERANT_PIN;
  const nomM = process.env.NEXUS_TEST_MANAGER_NOM || 'Manager Test', nomG = process.env.NEXUS_TEST_GERANT_NOM || 'Gérant Test';
  if (!pinM) { dire('SAUTÉ : NEXUS_TEST_MANAGER_PIN absent'); return; }
  const { chromium } = require('playwright');
  const { s, url } = await servir(); const browser = await chromium.launch();
  const essai = async (titre, f) => { try { await f(); } catch (e) { dire(`${titre} : ERREUR D'ESSAI ${String(e.message).split('\n')[0]}`); } };
  try {
    await essai('MENU Manager', () => menu(browser, url, 'Manager', nomM, pinM));
    if (pinG) await essai('MENU Gérant', () => menu(browser, url, 'Gérant', nomG, pinG)); else dire('MENU Gérant : SAUTÉ (PIN absent)');

    // Missions (a) : sans service du jour. Si un service du jour préexiste, on le dit : ce n'est pas l'essai attendu.
    await essai('MISSIONS (a)', async () => {
      const { ctx, page, etat } = await ouvrir(browser, url, nomM, pinM);
      try {
        etat.requetes.length = 0;
        await page.goto(url + '/NEXUS-Missions-v1.html', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
        await page.waitForTimeout(2000);
        const fin = new URL(page.url()).pathname.replace(/^\//, '');
        const reqs = [...new Set(etat.requetes)];
        dire(`MISSIONS (a) sans service : page finale ${fin} ; requêtes de données vues : ${reqs.join(',') || 'aucune'} ; erreurs console : ${etat.erreurs.length}`);
        dire(`MISSIONS (a) lecture : ${/Prise-De-Poste/i.test(fin) ? 'RENVOI vers Prise-De-Poste (attendu)' : 'PAS de renvoi : un service du jour préexistait, ou le renvoi est cassé'}`);
      } finally { await ctx.close(); }
    });

    // Missions (b) : prise de poste (écrit un service sur Test), puis Missions.
    await essai('MISSIONS (b)', async () => {
      const { ctx, page, etat } = await ouvrir(browser, url, nomM, pinM);
      try {
        const pp = await prendreLePoste(page, url);
        dire(`PRISE DE POSTE Manager : ${pp.atteint}${pp.role ? ' (rôle ' + pp.role + ')' : ''}${pp.etape ? ' ; bloquée à l\'étape ' + pp.etape : ''} ; alertes : ${pp.alertes.join(' | ') || 'aucune'}${pp.vue ? ' ; page ' + pp.vue.url + ' ; texte « ' + pp.vue.texte + ' »' : ''}`);
        etat.requetes.length = 0; etat.erreurs.length = 0;
        await page.goto(url + '/NEXUS-Missions-v1.html', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
        await page.waitForTimeout(2500);
        const fin = new URL(page.url()).pathname.replace(/^\//, '');
        const attendus = globauxMissions();
        const presents = await page.evaluate(g => g.filter(n => typeof window[n] !== 'undefined'), attendus);
        const manquants = attendus.filter(g => !presents.includes(g));
        dire(`MISSIONS (b) avec service : page finale ${fin} ; globaux attendus ${attendus.length} (${attendus.join(',')}) ; présents ${presents.length} ; manquants : ${manquants.join(',') || 'aucun'}`);
        dire(`MISSIONS (b) requêtes de données : ${[...new Set(etat.requetes)].join(',') || 'aucune'} ; erreurs console : ${etat.erreurs.length}${etat.erreurs.length ? ' → ' + etat.erreurs.slice(0, 5).join(' || ') : ''}`);
      } finally { await ctx.close(); }
    });

    // Tempo v2 en Manager (service ouvert ou non, sans incidence sur cette page).
    await essai('TEMPO v2', async () => {
      const { ctx, page, etat } = await ouvrir(browser, url, nomM, pinM);
      try {
        await page.goto(url + '/NEXUS-Tempo-v2.html', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
        await page.waitForTimeout(6000);
        const r = await page.evaluate(() => {
          const c = document.getElementById('indBoutique');
          return { url: location.pathname, carte: c ? c.innerText.replace(/\s+/g, ' ').slice(0, 600) : null,
                   siteDefini: typeof SITE_ACTUEL !== 'undefined', mesure: typeof window.NexusProduitsMesure !== 'undefined' };
        });
        dire(`TEMPO v2 Manager : page ${r.url} ; SITE_ACTUEL défini : ${r.siteDefini} ; NexusProduitsMesure présent : ${r.mesure}`);
        dire(`TEMPO v2 carte Boutique : ${r.carte === null ? 'ABSENTE' : '« ' + r.carte + ' »'}`);
        dire(`TEMPO v2 erreurs console : ${etat.erreurs.length}${etat.erreurs.length ? ' → ' + etat.erreurs.slice(0, 6).join(' || ') : ''}`);
        dire(`TEMPO v2 requêtes de données : ${[...new Set(etat.requetes)].join(',') || 'aucune'}`);
      } finally { await ctx.close(); }
    });
  } finally { await browser.close(); s.close(); }
})().catch(e => { dire('ERREUR FATALE ' + e.message); process.exit(1); });
