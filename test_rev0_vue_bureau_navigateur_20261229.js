// REV-0, banc navigateur de la condition préalable (fiche #763, « GO CODE » sous condition du gérant) : avant de retirer le bouton flottant, prouver qu'un EMPLOYÉ
// sur un écran de 900 px ou plus, sur une page SANS barre inférieure, peut revenir à la vue bureau. RÉEL : les vraies pages, leurs vrais scripts, un vrai Chromium
// (Playwright). SIMULÉ : le client Supabase (une seule fiche d'employé fictive au rôle choisi), supabase-js (script CDN remplacé). Aucune base, aucun réseau.
// Résultat mesuré (balayage des 64 pages qui chargent nexus-desktop.js, 1 280 px, vue mobile) : l'employé n'a jamais de barre inférieure (0 page sur 64) et n'a pas de
// profil sur Pulse : le bouton flottant est son SEUL chemin, il est donc conservé sur toutes les pages. La gestion a la barre sur 53 pages non gelées (la feuille « Menu »
// porte la ligne, 44 px) et garde le bouton sur les 6 pages sans barre.
// Usage : node test_rev0_vue_bureau_navigateur_20261229.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
  catch (e2) { console.log('SAUTÉ : Playwright indisponible : ' + e2.message.split('\n')[0]); process.exit(0); }
}
const racine = __dirname;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const serveur = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (rel === 'nexus-config.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.NEXUS_CONFIG={supabaseUrl:'http://127.0.0.1:1',supabaseCle:'cle-fictive',environnement:'test'};"); }
  if (rel === 'nexus-build-stub.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.NexusBuild={id:'recette',versionner:function(u){return u;}};"); }
  const f = path.join(racine, rel);
  if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  if (/\.html$/.test(rel)) {
    const h = fs.readFileSync(f, 'utf8').replace(/<script( defer)? src="nexus-auth\.js/, (m, d) => '<script' + (d || '') + ' src="nexus-build-stub.js"></script>\n<script' + (d || '') + ' src="nexus-config.js"></script>\n<script' + (d || '') + ' src="nexus-page.js"></script>\n' + m);
    res.writeHead(200, { 'content-type': MIME['.html'] }); return res.end(h);
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
const SHIM = `(function(){
  const R=window.__ROLE||'employe';
  const EMP={id:'u-1',username:'recette.test',nom:'Recette',role:R,est_createur:false,site_id:'nexus-station-test',actif:true};
  function q(table){const o={_t:table};
    ['select','eq','neq','lt','lte','gt','gte','in','is','not','or','order','limit','range','filter','match','contains','ilike','like','textSearch'].forEach(m=>o[m]=()=>o);
    const rows=()=>table==='employees'?[EMP]:[];
    o.single=async()=>({data:table==='employees'?EMP:null,error:null});
    o.maybeSingle=async()=>({data:table==='employees'?EMP:null,error:null});
    o.then=(res,rej)=>Promise.resolve({data:rows(),error:null}).then(res,rej);
    o.insert=o.upsert=o.update=o.delete=()=>o; return o;}
  const client={auth:{getSession:async()=>({data:{session:{user:{id:'u-1'}}}}),signOut:async()=>({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),getUser:async()=>({data:{user:{id:'u-1'}}})},
    from:q,rpc:async()=>({data:[],error:null}),channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},functions:{invoke:async()=>({data:null,error:null})},storage:{from:()=>({upload:async()=>({error:null}),getPublicUrl:()=>({data:{publicUrl:''}})})}};
  window.supabase={createClient:()=>client};
})();`;
const atteint = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
  if (b.width <= 0 || b.height <= 0 || cs.visibility === 'hidden' || cs.display === 'none') return false;
  const x = b.left + b.width / 2, y = b.top + b.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };

let ok = 0, ko = 0; const assert = require('assert');
async function t(nom, fn) { try { await fn(); ok++; console.log('OK  ' + nom); } catch (e) { ko++; console.log('ROUGE ' + nom + ' : ' + String(e.message).split('\n')[0]); } }
async function ouvrir(browser, role, largeur, bureau, fichier, base) {
  const ctx = await browser.newContext({ viewport: { width: largeur, height: 800 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => (/supabase/i.test(r.request().url()) && r.request().resourceType() === 'script' ? r.fulfill({ contentType: 'application/javascript', body: SHIM }) : r.abort()));
  await ctx.addInitScript(([r, b]) => { window.__ROLE = r; if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('nexus_vue_bureau', b ? 'on' : 'off'); } }, [role, bureau]);
  const page = await ctx.newPage(); const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(base + fichier, { waitUntil: 'load', timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('.nexus-vue-bureau-flottant') || document.getElementById('nexus-barre-mobile') || document.getElementById('nexus-sidebar-principal'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  return { ctx, page, erreurs };
}
(async () => {
  await new Promise((r) => serveur.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + serveur.address().port + '/';
  const browser = await chromium.launch();
  try {
    // 1. EMPLOYÉ, vue mobile, 900 px et plus : le bouton flottant est atteint (dans la fenêtre, rien dessus) sur chaque page, aucune barre inférieure.
    const EMPLOYE = ['NEXUS-App-v1.html', 'NEXUS-Pointage-v1.html', 'NEXUS-Coach-FDJ-v1.html', 'NEXUS-FDJ-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Missions-v1.html', 'NEXUS-Progression-v1.html', 'NEXUS-Carburants-v1.html'];
    for (const f of EMPLOYE) for (const w of [900, 1280, 1600]) await t(`employé ${w} px, ${f.replace('NEXUS-', '').replace('.html', '')} : pas de barre, bouton « Vue bureau » atteint, le clic passe en vue bureau`, async () => {
      const { ctx, page, erreurs } = await ouvrir(browser, 'employe', w, false, f, base);
      try {
        assert.strictEqual(await page.evaluate(() => !!document.getElementById('nexus-barre-mobile')), false, 'un employé n\'a pas de barre inférieure');
        assert.strictEqual(await page.evaluate(`(${atteint.toString()})('.nexus-vue-bureau-flottant')`), true, 'bouton flottant non atteint');
        await Promise.all([page.waitForNavigation({ timeout: 6000 }).catch(() => {}), page.click('.nexus-vue-bureau-flottant')]);
        assert.strictEqual(await page.evaluate(() => localStorage.getItem('nexus_vue_bureau')), 'on');
        // Les pages tournent sur des données fictives vides : on ne juge que les erreurs qui touchent la bascule.
        assert.deepStrictEqual(erreurs.filter((m) => /Vue|vue_bureau|NexusTheme|nexusBasculer|nexusBoutonFlottant|nexusPageGelee|nexusBloc|nexusBrancher/.test(m)), []);
      } finally { await ctx.close(); }
    });
    // 2. GESTION, vue mobile : barre posée => pas de bouton flottant, la feuille « Menu » porte la ligne (44 px, atteinte) ; sans barre => le bouton reste.
    for (const f of ['NEXUS-Planning-v1.html', 'NEXUS-Produits-v1.html', 'NEXUS-Verify-v1.html', 'NEXUS-Tempo-v2.html']) await t(`gestion 1 280 px, ${f.replace('NEXUS-', '').replace('.html', '')} : pas de bouton flottant, la feuille « Menu » porte la ligne « Vue bureau »`, async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', 1280, false, f, base);
      try {
        assert.strictEqual(await page.evaluate(() => !!document.getElementById('nexus-barre-mobile')), true, 'barre absente');
        assert.strictEqual(await page.evaluate(() => !!document.querySelector('.nexus-vue-bureau-flottant')), false, 'le bouton flottant devrait avoir disparu');
        await page.evaluateHandle(() => [...document.querySelectorAll('#nexus-barre-mobile button, #nexus-barre-mobile a')].find((b) => /Menu/.test(b.textContent))).then((h) => h.asElement().click());
        await page.waitForSelector('#nexus-menu-mobile [data-vue-bascule]', { timeout: 3000 });
        const r = await page.evaluate(() => { const e = document.querySelector('#nexus-menu-mobile [data-vue-bascule]'); const b = e.getBoundingClientRect(); return { h: Math.round(b.height), txt: e.textContent.trim(), ancien: !!document.getElementById('nexus-menu-vue-bureau'), bloc: !!e.closest('[data-groupe="theme"]') }; });
        assert.strictEqual(r.txt, 'Vue bureau'); assert.ok(r.h >= 44, 'hauteur ' + r.h); assert.strictEqual(r.ancien, false); assert.strictEqual(r.bloc, true, 'la ligne est dans le bloc Affichage');
        await Promise.all([page.waitForNavigation({ timeout: 6000 }).catch(() => {}), page.click('#nexus-menu-mobile [data-vue-bascule]')]);
        assert.strictEqual(await page.evaluate(() => localStorage.getItem('nexus_vue_bureau')), 'on');
      } finally { await ctx.close(); }
    });
    for (const f of ['NEXUS-Pointage-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Missions-v1.html']) await t(`gestion 1 280 px, ${f.replace('NEXUS-', '').replace('.html', '')} (sans barre) : le bouton flottant reste atteint`, async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', 1280, false, f, base);
      try {
        assert.strictEqual(await page.evaluate(() => !!document.getElementById('nexus-barre-mobile')), false);
        assert.strictEqual(await page.evaluate(`(${atteint.toString()})('.nexus-vue-bureau-flottant')`), true);
      } finally { await ctx.close(); }
    });
    // 3. PULSE, gestion : le profil porte la ligne dans « Apparence » (900, 1 280, 1 600 px), plus d'entrée à part.
    for (const w of [900, 1280, 1600]) await t(`gestion ${w} px, Pulse : le profil porte la ligne dans « Apparence », atteinte, 44 px, plus d'entrée à part`, async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', w, false, 'NEXUS-App-v1.html', base);
      try {
        await page.click('#pulseSession', { timeout: 4000 }); await page.waitForTimeout(400);
        const r = await page.evaluate(() => { const e = document.querySelector('#pulseAffichage [data-vue-bascule]'); if (!e) return null; const b = e.getBoundingClientRect(); const x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { h: Math.round(b.height), dedans: b.top >= 0 && b.bottom <= innerHeight, atteint: x === e || e.contains(x), ancien: !!document.getElementById('pulseVueBureau'), flottant: !!document.querySelector('.nexus-vue-bureau-flottant') }; });
        assert.ok(r, 'ligne absente'); assert.ok(r.h >= 44 && r.dedans && r.atteint, JSON.stringify(r)); assert.strictEqual(r.ancien, false); assert.strictEqual(r.flottant, false);
      } finally { await ctx.close(); }
    });
    // 4. VUE BUREAU : la ligne « Vue mobile » est dans le bloc de la barre latérale ; le bouton du pied n'existe plus ; une page sans nexus-theme.js a le bloc réduit.
    for (const [f, theme] of [['NEXUS-Produits-v1.html', true], ['NEXUS-Planning-v1.html', false]]) await t(`gestion 1 280 px, vue bureau, ${f.replace('NEXUS-', '').replace('.html', '')} : ligne « Vue mobile » dans le bloc ${theme ? 'Affichage' : 'réduit'}, plus de bouton au pied`, async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', 1280, true, f, base);
      try {
        await page.waitForSelector('#nexus-sidebar-principal [data-vue-bascule]', { timeout: 5000 });
        const r = await page.evaluate(() => { const e = document.querySelector('#nexus-sidebar-principal [data-vue-bascule]'); const b = e.getBoundingClientRect(); return { txt: e.textContent.trim(), h: Math.round(b.height), ancien: !!document.querySelector('.nexus-sidebar-toggle'), themes: document.querySelectorAll('#nexus-sidebar-principal [data-theme-reglage]').length, titre: (e.closest('[data-groupe="theme"]').querySelector('.mm-titre') || {}).textContent }; });
        assert.strictEqual(r.txt, 'Vue mobile'); assert.ok(r.h >= 44); assert.strictEqual(r.ancien, false); assert.strictEqual(r.titre, 'Affichage'); assert.strictEqual(r.themes, theme ? 3 : 0);
        await Promise.all([page.waitForNavigation({ timeout: 6000 }).catch(() => {}), page.click('#nexus-sidebar-principal [data-vue-bascule]')]);
        assert.strictEqual(await page.evaluate(() => localStorage.getItem('nexus_vue_bureau')), 'off');
      } finally { await ctx.close(); }
    });
    // 5. PAGES GELÉES : comportement d'avant (bouton flottant, bouton de la feuille « Menu », bouton au pied), aucune ligne nouvelle.
    for (const f of ['NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html']) await t(`page gelée ${f.replace('NEXUS-', '').replace('.html', '')} : le bouton flottant reste, pas de ligne nouvelle dans la feuille`, async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', 1280, false, f, base);
      try {
        assert.strictEqual(await page.evaluate(`(${atteint.toString()})('.nexus-vue-bureau-flottant')`), true);
        if (await page.evaluate(() => !!document.getElementById('nexus-barre-mobile'))) {
          await page.evaluateHandle(() => [...document.querySelectorAll('#nexus-barre-mobile button, #nexus-barre-mobile a')].find((b) => /Menu/.test(b.textContent))).then((h) => h.asElement().click());
          await page.waitForSelector('#nexus-menu-vue-bureau', { timeout: 3000 });
          assert.strictEqual(await page.evaluate(() => !!document.querySelector('#nexus-menu-mobile [data-vue-bascule]')), false);
        }
      } finally { await ctx.close(); }
    });
    await t('page gelée, vue bureau : le bouton « Repasser en vue mobile » du pied reste, aucune ligne nouvelle', async () => {
      const { ctx, page } = await ouvrir(browser, 'manager', 1280, true, 'NEXUS-Catalogue-Anomalies-v1.html', base);
      try {
        await page.waitForSelector('#nexus-sidebar-principal .nexus-sidebar-toggle', { timeout: 5000 });
        assert.strictEqual(await page.evaluate(() => !!document.querySelector('#nexus-sidebar-principal [data-vue-bascule]')), false);
      } finally { await ctx.close(); }
    });
  } finally { await browser.close(); serveur.close(); }
  console.log(ok + ' épreuves OK, ' + ko + ' rouges');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('ROUGE : ' + e.message); process.exit(1); });
