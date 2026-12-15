#!/usr/bin/env node
// NEXUS, Cockpit R4 : mesure du CLS (Cumulative Layout Shift) lu par PerformanceObserver, rien d'autre.
//   node outils/recette/cockpit-cls/mesure-cls.js --dir <arbre construit> --banc <dossier cockpit-banc> [--jeux zero,cinq,...] [--largeurs 320,390,1280] [--themes sombre,jour] [--attente 9000]
// Sert la vraie page de l'arbre construit avec le client simulé du banc (jamais Supabase), ouvre chaque combinaison dans Chromium et lit les `layout-shift` (sans entrée récente de l'utilisateur) jusqu'à la fin de l'attente.
// Ce script MESURE ; il n'affirme rien de l'apparence. Sortie : une ligne JSON par combinaison, puis le maximum.
'use strict';
const path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const dir = path.resolve(arg('dir', '.')), banc = path.resolve(arg('banc', path.join(dir, 'outils', 'recette', 'cockpit-banc')));
const jeux = arg('jeux', 'zero,cinq,quinze,montants,stock-lent').split(','), largeurs = arg('largeurs', '320,390,1280').split(',').map(Number), themes = arg('themes', 'sombre,jour').split(','), attente = Number(arg('attente', '9000'));
const revisite = arg('revisite', '0') === '1', parallele = Number(arg('parallele', '3')), cpu = Number(arg('cpu', '1'));
const S = require(path.join(banc, 'serveur.js'));
let pw; for (const t of [() => require('playwright'), () => require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright'))]) { try { pw = t(); break; } catch (e) { /* suivant */ } }
if (!pw) { console.error('Playwright introuvable'); process.exit(2); }
(async () => {
  const srv = await S.demarrer({ dir, horsLigne: true }), base = 'http://127.0.0.1:' + srv.port + '/NEXUS-Cockpit-v2.html';
  const nav = await pw.chromium.launch(); const taches = [];
  for (const j of jeux) for (const w of largeurs) for (const t of themes) taches.push({ j, w, t });
  const res = [];
  const une = async ({ j, w, t }) => {
    const ctx = await nav.newContext({ viewport: { width: w, height: w >= 1280 ? 900 : 844 } });
    await ctx.addInitScript(({ th, bureau }) => { try { localStorage.setItem('nexus_theme', th); if (bureau) localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ }
      window.__cls = 0; window.__sauts = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__sauts.push(+e.value.toFixed(4) + ' ' + Math.round(e.startTime) + 'ms ' + (e.sources || []).slice(0, 2).map((x) => { const n = x.node, r = (o) => o ? [o.x, o.y, o.width, o.height].map(Math.round).join(',') : ''; return (n ? ((n.id ? '#' + n.id : '') + (n.className && n.className.baseVal === undefined ? '.' + String(n.className).split(' ')[0] : '') || n.nodeName) : '?') + ' ' + r(x.previousRect) + '>' + r(x.currentRect); }).join(' | ')); } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { window.__clsErr = String(e); } }, { th: t, bureau: w >= 1280 });
    const p = await ctx.newPage();
    if (cpu > 1) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
    const adr = base + '?jeu=' + j + '&role=manager&marque=0'; await p.goto(adr, { waitUntil: 'load' }); await p.waitForTimeout(revisite ? Math.min(attente, 6000) : attente);
    if (revisite) { await p.goto(adr, { waitUntil: 'load' }); await p.waitForTimeout(attente); } // 2e visite : l'historique de la dernière visite (nombre d'urgences, hauteurs) est en place
    const r = await p.evaluate(() => ({ cls: window.__cls, sauts: window.__sauts, err: window.__clsErr || null, theme: document.documentElement.getAttribute('data-theme'), cartes: document.querySelectorAll('.urg-carte').length }));
    await ctx.close(); res.push({ jeu: j, largeur: w, theme: t, ...r }); console.log(JSON.stringify({ jeu: j, largeur: w, theme: t, cls: +r.cls.toFixed(4), themeApplique: r.theme, cartes: r.cartes, sauts: r.sauts.slice(0, 8), err: r.err }));
  };
  const file = taches.slice(); await Promise.all(Array.from({ length: parallele }, async () => { while (file.length) await une(file.shift()); }));
  console.log('MAX ' + Math.max(...res.map((r) => r.cls)).toFixed(4)); await nav.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
