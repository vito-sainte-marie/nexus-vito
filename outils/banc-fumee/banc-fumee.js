#!/usr/bin/env node
// Banc de fumée NEXUS — volet navigateur (Playwright) + volet statique.
//   node outils/banc-fumee/banc-fumee.js --dir <arbre construit> [--sha <commit>] [--sortie <dossier>]
//   node outils/banc-fumee/banc-fumee.js --base <url du commit> --dir <arbre construit> [--sha <commit>]
// --dir sert l'arbre construit en local ; avec --base, le navigateur visite l'URL donnée (aperçu du
// commit) et --dir sert seulement à dresser la liste des pages et les contrôles statiques.
// Au plus UNE reprise par page, puis rouge. Échec : captures et journal console dans --sortie.
// Les contrôles qui exigent des comptes (parcours par rôle) sont annoncés « SAUTÉ », jamais verts.
// Lecture seule : aucune écriture, aucun contact avec Production (l'URL visitée est celle qu'on donne).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const statique = require('./statique.js');
const colonnesSites = require('./colonnes-sites.js');

function arg(n, d) { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; }
const dir = path.resolve(arg('dir', '.'));
const base0 = arg('base', null);
// --port : port fixe du serveur local (volet 1). L'origine http://127.0.0.1:<port> est inscrite dans ORIGINES_AUTORISEES (Test)
// pour que les parcours par rôle se connectent depuis l'arbre construit du commit. Sans --port : port libre, parcours SAUTÉS (sonde 403).
const portFixe = arg('port', null) ? parseInt(arg('port'), 10) : 0;
// --sans-parcours : volet 2, les parcours ont déjà été joués sur l'arbre du commit ; l'aperçu ne prouve que « il sert ce commit ».
const sansParcours = process.argv.includes('--sans-parcours');
const modifiees = String(arg('pages-modifiees', process.env.PAGES_MODIFIEES || '')).split(/[\s,]+/).filter(p => /\.html$/.test(p));
const sha = arg('sha', undefined);
const sortie = path.resolve(arg('sortie', 'artefacts-banc-fumee'));
const refPath = path.resolve(arg('reference', path.join(__dirname, 'reference.json')));
const ecrireRef = process.argv.includes('--ecrire-reference');
const filtre = arg('pages', null);

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'));
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function servir(racine, port) {
  return new Promise(res => {
    const s = http.createServer((rq, rp) => {
      let p = decodeURIComponent(rq.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(racine, path.normalize(p));
      if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rp.writeHead(404); return rp.end('absent'); }
      rp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); rp.end(fs.readFileSync(f));
    }).listen(port || 0, '127.0.0.1', () => res({ s, url: 'http://127.0.0.1:' + s.address().port }));
  });
}

// Globaux attendus d'une page : ceux que ses scripts locaux affectent (window.NexusX = / global.NexusX =).
function globauxAttendus(page, exclus) {
  const html = fs.readFileSync(path.join(dir, page), 'utf8');
  const out = new Set();
  for (const sc of statique.scripts(html)) {
    if (!sc.local || sc.json) continue;
    const f = path.join(dir, sc.src);
    if (!fs.existsSync(f)) continue;
    const re = /\b(?:window|global|globalThis|self)\.(Nexus\w+)\s*=(?!=)/g; let m;
    const t = fs.readFileSync(f, 'utf8');
    while ((m = re.exec(t))) out.add(m[1]);
  }
  return [...out].filter(g => !exclus.some(x => typeof x === 'string' ? x === g : (x.global === g && x.page === page))).sort();
}

async function visiter(browser, base, page, ref) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const origine = new URL(base).origin;
  const journal = [], erreurs = [], locales = [];
  p.on('console', m => { journal.push(m.type() + ': ' + m.text()); if (m.type() === 'error') erreurs.push(m.text()); });
  p.on('pageerror', e => { journal.push('pageerror: ' + e.message); erreurs.push('pageerror: ' + e.message + (e.stack ? ' @ ' + (e.stack.match(/([\w.\-]+\.js:\d+)/) || [''])[0] : '')); });
  p.on('response', r => { if (r.url().startsWith(origine)) locales.push({ u: r.url().slice(origine.length), s: r.status() }); });
  const ecarts = [];
  // Banc strict sur `sites` : une colonne inconnue dans une requête vers /rest/v1/sites est un écart (42703), plus un silence.
  colonnesSites.brancher(p, ecarts, () => page);
  try { await p.goto(base + '/' + page, { waitUntil: 'networkidle', timeout: 30000 }); }
  catch (e) { ecarts.push({ page, code: 'CHARGEMENT', detail: e.message.split('\n')[0] }); }
  await p.waitForTimeout(300);
  const finale = new URL(p.url()).pathname.replace(/^\//, '').replace(/\.html$/, '') + '.html';  // Cloudflare Pages sert les pages sans extension (308) : normaliser avant de comparer
  const session = finale === 'NEXUS-Login-v1.html' && page !== 'NEXUS-Login-v1.html';
  for (const r of locales) if (r.s >= 400 && !(ref.reponsesLocalesTolerees || []).includes(r.u)) ecarts.push({ page, code: 'REQUETE_LOCALE_' + r.s, detail: r.u });
  const html = fs.readFileSync(path.join(dir, page), 'utf8');
  for (const s of ['nexus-config.js', 'nexus-auth.js']) {
    if (statique.scripts(html).some(x => x.src === s) && !locales.some(r => r.u.split('?')[0] === '/' + s && r.s === 200)) ecarts.push({ page, code: 'REQUETE_CRITIQUE', detail: s + ' non servi (200) ' });
  }
  if (!session) {
    const attendus = globauxAttendus(page, ref.globauxExclus || []);
    const absents = await p.evaluate(l => l.filter(g => typeof window[g] === 'undefined'), attendus);
    for (const g of absents) ecarts.push({ page, code: 'GLOBAL_ABSENT', detail: g });
  }
  const connues = (ref.erreursConnues || []).filter(e => !e.page || e.page === page).map(e => e.motif);
  const inconnues = erreurs.filter(e => !connues.some(c => e.includes(c)));
  for (const e of inconnues) ecarts.push({ page, code: 'ERREUR_JS', detail: e.slice(0, 300) });
  if (ecarts.length) {
    fs.mkdirSync(sortie, { recursive: true });
    const n = page.replace(/\.html$/, '');
    try { await p.screenshot({ path: path.join(sortie, n + '.png'), fullPage: false }); } catch (e) {}
    fs.writeFileSync(path.join(sortie, n + '.console.log'), journal.join('\n') + '\n');
  }
  await ctx.close();
  return { page, session, ecarts, erreurs, finale };
}

(async () => {
  const ref = fs.existsSync(refPath) ? JSON.parse(fs.readFileSync(refPath, 'utf8')) : { erreursConnues: [], pagesSession: [], globauxExclus: [] };
  let pagesAll = statique.pages(dir); if (filtre) pagesAll = pagesAll.filter(p => new RegExp(filtre).test(p));
  const ecarts = statique.tout(dir, sha);
  console.log('statique : ' + (ecarts.length ? ecarts.length + ' écart(s)' : 'conforme (' + pagesAll.length + ' pages)'));
  let srv = null, base = base0;
  if (!base) { srv = await servir(dir, portFixe); base = srv.url; }
  const browser = await chromium.launch();
  const resultats = [];
  for (const page of pagesAll) {
    let r = await visiter(browser, base, page, ref);
    if (r.ecarts.length) { const r2 = await visiter(browser, base, page, ref); r2.reprise = true; r = r2; }  // une seule reprise
    resultats.push(r);
    ecarts.push(...r.ecarts);
  }
  const rolesRes = (ecrireRef || sansParcours) ? { lignes: [], ecarts: [] } : await require('./roles.js').jouer(browser, base, process.env, (ref.erreursConnues || []).map(e => e.motif), { pagesModifiees: modifiees, contenuAttendu: ref.contenuAttendu || {}, globaux: pg => globauxAttendus(pg, ref.globauxExclus || []) });
  ecarts.push(...rolesRes.ecarts);
  await browser.close(); if (srv) srv.s.close();

  const observeesSession = resultats.filter(r => r.session).map(r => r.page).sort();
  const attenduesSession = [...(ref.pagesSession || [])].sort();
  if (ecrireRef) {
    const inconnues = {};
    for (const r of resultats) for (const e of r.erreurs) (inconnues[r.page] = inconnues[r.page] || []).push(e);
    const out = { _doc: 'Référence versionnée du banc de fumée. erreursConnues : erreurs console tolérées (motif en sous-chaîne, page facultative). pagesSession : pages qui renvoient à la connexion sans session. globauxExclus : globaux affectés sous condition.',
      erreursConnues: Object.entries(inconnues).flatMap(([page, l]) => [...new Set(l.map(e => e.slice(0, 160)))].map(motif => ({ page, motif }))),
      pagesSession: observeesSession, globauxExclus: ref.globauxExclus || [], reponsesLocalesTolerees: ref.reponsesLocalesTolerees || [] };
    fs.writeFileSync(refPath, JSON.stringify(out, null, 2) + '\n'); console.log('référence écrite : ' + refPath);
    process.exit(0);
  }
  for (const p of observeesSession.filter(x => !attenduesSession.includes(x))) ecarts.push({ page: p, code: 'SESSION_NON_DECLAREE', detail: 'renvoie à la connexion sans figurer dans pagesSession' });
  for (const p of attenduesSession.filter(x => pagesAll.includes(x) && !observeesSession.includes(x))) ecarts.push({ page: p, code: 'SESSION_DISPARUE', detail: 'figure dans pagesSession mais ne renvoie plus à la connexion (protection levée ?)' });
  const perimees = (ref.erreursConnues || []).filter(e => !resultats.some(r => (!e.page || e.page === r.page) && r.erreurs.some(x => x.includes(e.motif))));
  if (perimees.length) { console.log('avertissement : ' + perimees.length + ' erreur(s) de référence périmée(s) (à retirer de reference.json)'); for (const e of perimees) console.log('  périmée : ' + (e.page || '*') + ' · ' + e.motif.slice(0, 100)); }
  for (const l of rolesRes.lignes) console.log(l);
  console.log(pagesAll.length + ' pages visitées, ' + observeesSession.length + ' derrière session, ' + resultats.filter(r => r.reprise).length + ' reprise(s).');
  if (ecarts.length) {
    for (const e of ecarts) console.log('ROUGE ' + e.code + ' · ' + e.page + ' · ' + e.detail);
    process.exit(1);
  }
  const sautes = rolesRes.lignes.filter(l => l.includes(' : SAUTÉ')).length;
  console.log(sautes ? 'VERT PARTIEL : ' + sautes + ' parcours non exécutés' : 'VERT');
})().catch(e => { console.error(e); process.exit(2); });
