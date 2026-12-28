// COCKPIT-ENTETE-TELEPHONE (28/12/2026, GO du gérant relayé par Guardian, commentaire 8150277636 de #409) : option A de la maquette de #741.
// Sur téléphone, l'en-tête de Cockpit montre la photo en bande 3:1 ENTIÈRE en haut, sans dégradé latéral ni fondu, puis surtitre, titre, salutation et poste DESSOUS ; Menu et Précédent forment un groupe
// dans le coin haut droit, 44 x 44 px chacun, sur une ligne. Les règles vivent dans le cadre de page de NEXUS-Cockpit-v2.html, scopées body:not(.nexus-desktop) #nexus-header.cockpit-bandeau :
// l'identifiant l'emporte sur CSS_ENTETE (nexus-banniere-station.js, partagé par 20 pages) SANS le modifier ; le bureau de Cockpit et les autres pages ne bougent pas.
// Règle 12.10 du référentiel : chaque épreuve a au moins un mutant.
//  A. LECTURE (toujours exécutée) : règles de la page, périmètre (une seule page porte le sélecteur), CSS_ENTETE intact, bureau non touché, pages gelées.
//  B. GÉOMÉTRIE ET CONTRASTE (Chromium sans tête via Playwright, vraie page Cockpit avec ses vraies feuilles et ses vraies images Jour et Nuit) : 360, 390 et 599 px, Nuit et Jour (hauteur de l'en-tête,
//     image visible à 100 %, boutons regroupés à 44 x 44 px dans un coin, aucun recouvrement du titre, aucun débordement horizontal, première carte) ; contraste AA 4,5:1 au PIRE pixel sous chaque texte,
//     lu sur les pixels réels de la photo ; BUREAU identique à production (valeurs mesurées sur origin/production b1e51eea, 28/12/2026) à 1 100, 1 280 et 1 728 px.
// Textes fictifs : « Bonjour Alex », « Station exemple ». Aucune photo de station autre que les images du dépôt.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };
const sansComm = s => s.replace(/\/\*[^]*?\*\//g, '');

const CK = lire('NEXUS-Cockpit-v2.html'), BAN = lire('nexus-banniere-station.js'), NAV = lire('nexus-header-nav.js');
const SC = 'body:not(.nexus-desktop) #nexus-header.cockpit-bandeau';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------- A. Lecture des règles ----------------
// Les règles du téléphone : toutes les lignes de la page qui portent le sélecteur scopé.
const lignesTel = css => sansComm(css).split('\n').filter(l => l.includes(SC));
function regles(css) {
  const L = lignesTel(css).join('\n');
  assert.ok(new RegExp(esc(SC) + '\\{padding:0; min-height:0;\\}').test(L), 'cadre : sans marge interne ni plancher de 176 px (la photo ouvre l\'en-tête)');
  assert.ok(new RegExp(esc(SC) + ' > \\.am-banniere\\{position:relative; inset:auto; width:100%; height:auto; aspect-ratio:3 / 1; -webkit-mask-image:none; mask-image:none;\\}').test(L), 'photo : bande 3:1 dans le flux, sans masque ni fondu bas');
  assert.ok(new RegExp(esc(SC) + ' > \\.am-banniere::after\\{content:none;\\}').test(L), 'photo : plus de dégradé latéral (le ::after de CSS_ENTETE est supprimé)');
  assert.ok(new RegExp(esc(SC) + ' > \\.am-banniere img\\{object-position:50% 50%;\\}').test(L), 'photo : cadrage centré (image entière, rapport 3:1 identique à la bande)');
  assert.ok(new RegExp(esc(SC) + ' \\.entete-texte\\{padding:14px 18px 14px;\\}').test(L), 'texte : sous la bande, sur le fond du thème');
  assert.ok(new RegExp(esc(SC) + ' \\.nx-surtitre\\{padding-right:0;\\}').test(L), 'surtitre : la réserve de 96 px pour Menu disparaît (le groupe est sur la photo)');
  assert.ok(new RegExp(esc(SC) + ' \\.menu-btn\\{top:10px; right:18px; min-width:84px; min-height:44px; box-sizing:border-box; justify-content:center; padding:0 14px; font-size:11px;\\}').test(L), 'Menu : 84 x 44 px, coin haut droit');
  assert.ok(new RegExp(esc(SC) + ' \\.nexus-retour-btn\\{top:10px; right:110px; width:44px; min-height:44px; padding:0; box-sizing:border-box;\\}').test(L), 'Précédent : 44 x 44 px, à gauche de Menu (18 + 84 + 8 = 110), même ligne');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(L), 'aucune couleur en dur dans les règles du téléphone');
  assert.ok(!/@media/.test(L), 'le scope est body:not(.nexus-desktop), jamais un @media de fenêtre');
  // Toute règle du téléphone porte le sélecteur scopé en entier (rien de global, rien au bureau).
  assert.ok(sansComm(css).split('\n').filter(l => /\.am-banniere|\.menu-btn|\.nexus-retour-btn/.test(l) && l.includes('cockpit-bandeau') && !l.includes(SC) && !/^\s*(#nexus-header\.cockpit-bandeau \.nexus-retour-btn\{position:absolute; top:70px|@media \(max-width:1024px\)\{ #nexus-header\.cockpit-bandeau \.nexus-retour-btn)/.test(l)).length === 0, 'aucune autre règle de bannière ou de bouton propre à Cockpit hors scope');
}
regles(CK); ok(true, 'A0 règles du téléphone en place dans le cadre de page de Cockpit');
const MUT_A = [
  ['dégradé latéral réintroduit', '> .am-banniere::after{content:none;}', '> .am-banniere::after{background:linear-gradient(to right,var(--bg) 40%,transparent 80%);}'],
  ['image recadrée à 170 px', 'height:auto; aspect-ratio:3 / 1;', 'height:170px; aspect-ratio:3 / 1;'],
  ['image recadrée à droite', '> .am-banniere img{object-position:50% 50%;}', '> .am-banniere img{object-position:85% 58%;}'],
  ['masque de fondu bas conservé', '-webkit-mask-image:none; mask-image:none;}', '}'],
  ['photo derrière le texte (hors flux)', '{position:relative; inset:auto; width:100%;', '{position:absolute; inset:0; width:100%;'],
  ['bouton Menu sous 44 px', 'min-width:84px; min-height:44px;', 'min-width:84px; min-height:30px;'],
  ['Précédent sous 44 px', 'right:110px; width:44px; min-height:44px;', 'right:110px; width:40px; min-height:44px;'],
  ['Précédent sous Menu (non regroupés)', '.nexus-retour-btn{top:10px; right:110px;', '.nexus-retour-btn{top:48px; right:18px;'],
  ['plancher de 176 px conservé', '{padding:0; min-height:0;}', '{padding:0; min-height:176px;}'],
  ['réserve du surtitre conservée', '.nx-surtitre{padding-right:0;}', '.nx-surtitre{padding-right:96px;}'],
  ['règle hors du scope téléphone (bureau touché)', SC + ' > .am-banniere{position:relative; inset:auto;', '#nexus-header.cockpit-bandeau > .am-banniere{position:relative; inset:auto;'],
  ['@media de fenêtre à la place du scope', SC + ' .menu-btn{top:10px;', '@media (max-width:599px){#nexus-header .menu-btn{top:10px;}} ' + SC + ' .menu-btn{top:10px;'],
];
for (const [nom, a, r] of MUT_A) tue(nom, () => regles(muter(CK, a, r)));

// Périmètre : CSS_ENTETE reste tel quel (production) ; une seule page porte le sélecteur de Cockpit.
function banniereIntacte(src) {
  assert.ok(src.includes("'body:not(.nexus-desktop) .header>.am-banniere{inset:0 0 auto 0;height:170px}'"), 'CSS_ENTETE : bande de 170 px du téléphone inchangée');
  assert.ok(/var\(--bg\) 0%,var\(--bg\) 40%,transparent 80%/.test(src), 'CSS_ENTETE : aplat de 40 % inchangé');
  assert.ok(src.includes("'body.nexus-desktop .header{min-height:260px}'"), 'CSS_ENTETE : plancher du bureau inchangé');
  assert.ok(src.includes("object-position:var(--banniere-cadrage,85% 58%)"), 'CSS_ENTETE : cadrage par défaut inchangé');
}
banniereIntacte(BAN); ok(true, 'A1 nexus-banniere-station.js : CSS_ENTETE inchangé (20 pages qui le chargent)');
tue('CSS_ENTETE modifié (bande de 170 px)', () => banniereIntacte(muter(BAN, '{inset:0 0 auto 0;height:170px}', '{inset:0 0 auto 0;height:110px}')));
tue('CSS_ENTETE modifié (aplat de 40 %)', () => banniereIntacte(muter(BAN, 'var(--bg) 0%,var(--bg) 40%,transparent 80%', 'var(--bg) 0%,var(--bg) 10%,transparent 20%')));
tue('CSS_ENTETE modifié (plancher du bureau)', () => banniereIntacte(muter(BAN, 'body.nexus-desktop .header{min-height:260px}', 'body.nexus-desktop .header{min-height:176px}')));
const TOUTES = fs.readdirSync(D).filter(f => /\.html$/.test(f));
const PORTE = TOUTES.filter(f => /#nexus-header\.cockpit-bandeau/.test(lire(f))).sort();
ok(JSON.stringify(PORTE) === JSON.stringify(['NEXUS-Cockpit-v2.html']), 'A2 une seule page porte #nexus-header.cockpit-bandeau : Cockpit (' + PORTE.join(', ') + ')');
const CHARGENT = TOUTES.filter(f => /nexus-banniere-station\.js/.test(lire(f))).sort();
ok(CHARGENT.length >= 15 && CHARGENT.includes('NEXUS-Cockpit-v2.html') && CHARGENT.includes('NEXUS-Inventaire-Manager-v1.html'), 'A3 pages qui chargent nexus-banniere-station.js (' + CHARGENT.length + ') : leurs règles de téléphone ne sont pas écrites ici');
ok(CHARGENT.filter(f => f !== 'NEXUS-Cockpit-v2.html').every(f => !/cockpit-bandeau/.test(lire(f))), 'A4 aucune autre page ne porte les règles de Cockpit (Contrôle inventaire gelée comprise)');
tue('une autre page porte le sélecteur de Cockpit', () => assert.ok(CHARGENT.filter(f => f !== 'NEXUS-Cockpit-v2.html').every(f => !/cockpit-bandeau/.test(f === 'NEXUS-Journal-v1.html' ? lire(f) + '#nexus-header.cockpit-bandeau' : lire(f)))));
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html'];
ok(GELEES.every(f => !fs.existsSync(path.join(D, f)) || !/cockpit-bandeau/.test(lire(f))), 'A5 les pages gelées ne portent pas les règles de Cockpit');

// ---------------- B. Géométrie, contraste, bureau ----------------
// AVANT (bureau) : mesuré sur origin/production b1e51eea, NEXUS-Cockpit-v2.html avec ses vraies feuilles, classes de la vue bureau, le 28/12/2026, mêmes bancs.
// entete = [largeur, hauteur] ; ban = [x, largeur, hauteur] de la photo, relatifs à l'en-tête ; sur, titre, id, menu, retour = [x, y, largeur, hauteur] relatifs à l'en-tête.
const AVANT_BUREAU = {"1100":{"entete":[845,176],"ban":[284,560,174],"sur":[19,19,807,13],"titre":[19,40,807,54.1],"id":[19,106.1,807,44],"menu":[-242,-12,0,0],"retour":[-242,-12,0,0]},"1280":{"entete":[1025,176],"ban":[461.4,562.6,174],"sur":[19,19,987,13],"titre":[19,40,987,54.1],"id":[19,106.1,987,44],"menu":[-242,-12,0,0],"retour":[-242,-12,0,0]},"1728":{"entete":[1433,176],"ban":[645,787,174],"sur":[19,19,1395,13],"titre":[19,40,1395,54.1],"id":[19,106.1,1395,44],"menu":[-282,-12,0,0],"retour":[-282,-12,0,0]}};
const CONTRASTE_MIN = 4.5;
(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) {
    try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP couche B : Playwright indisponible'); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  }
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    const f = path.join(D, u.replace(/^\//, ''));
    if (!f.startsWith(D) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html'); res.end(fs.readFileSync(f));
  }).listen(0);
  const base = 'http://localhost:' + srv.address().port + '/';
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche B : Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  const CSS_ENTETE = eval(BAN.match(/const CSS_ENTETE = (\[[^]*?\]\.join\('\\n'\));/)[1]);
  const CSS_RETOUR = eval(NAV.match(/style\.textContent =\s*([^]*?);\n\s*document\.head\.appendChild/)[1]);
  // Banc : styles et markup statique de la page jusqu'à la section Urgences, scripts retirés ; en-tête rempli de textes fictifs ; photo et bouton Précédent posés comme poserPhotoEntete et nexus-header-nav.js.
  function banc(page, theme) {
    const styles = (page.match(/<style>[^]*?<\/style>/g) || []).join('\n');
    const liens = (page.match(/<link rel="stylesheet"[^>]*>/g) || []).join('').replace(/href="(nexus-)/g, 'href="' + base + '$1');
    let c = page.match(/<div class="phone">[^]*?<div class="urgences" id="urgencesSection"[^>]*><\/div>/)[0].replace(/<script>[^]*?<\/script>/g, '');
    c = c.replace(/<div class="logo-frame"><span class="nsk ck-sq-logo" data-k="block"><\/span><\/div>/, '<div class="logo-frame"><img class="logo" alt="" src="' + base + 'assets/icons/icon-campagne-nexus.png"></div>')
      .replace(/<div class="greet"><span class="nsk ck-sq-greet" data-k="txt">&nbsp;<\/span><\/div>/, '<div class="greet">Bonjour Alex<span class="role-badge">Gérant</span></div>')
      .replace(/<div class="station"><span class="nsk ck-sq-station" data-k="txt">&nbsp;<\/span><\/div>/, '<div class="station">Station exemple</div>');
    const photo = 'assets/cockpit/cockpit-entete-' + (theme === 'jour' ? 'jour' : 'nuit') + '-1200.webp';
    const ouv = c.match(/<div class="header nx-entete[^>]*>/)[0];
    c = c.replace(ouv, ouv + '<button type="button" class="nexus-retour-btn nexus-retour-btn--absolu" aria-label="Précédent">‹ Précédent</button><div class="am-banniere"><img src="' + base + photo + '" width="1600" height="533" decoding="async" alt=""></div>');
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + liens + '<script src="' + base + 'nexus-theme.js"></script>' + styles + '<style id="nexus-entete-banniere">' + CSS_ENTETE + '</style><style id="nexus-retour-css">' + CSS_RETOUR + '</style></head><body>' + c + '</body></html>';
  }
  async function ouvrir(page, theme, w, bureau) {
    const ctx = await nav.newContext({ viewport: { width: w, height: bureau ? 900 : 812 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(t => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, theme === 'jour' ? 'jour' : 'sombre');
    const p = await ctx.newPage();
    await p.route('**/page.html', r => r.fulfill({ contentType: 'text/html', body: banc(page, theme) }));
    await p.goto(base + 'page.html'); await p.waitForLoadState('load'); await p.waitForTimeout(250);
    if (bureau) { await p.evaluate(() => { document.documentElement.classList.add('nexus-bureau-pre'); document.body.classList.add('nexus-desktop'); }); await p.waitForTimeout(150); }
    return { ctx, p };
  }
  const MESURE = () => {
    const h = document.getElementById('nexus-header'), hb = h.getBoundingClientRect();
    const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round((b.left - hb.left) * 10) / 10, Math.round((b.top - hb.top) * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10]; };
    const txt = s => { const e = h.querySelector(s), g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return [b.left - hb.left, b.top - hb.top, b.width, b.height]; };
    const ban = h.querySelector('.am-banniere'), img = ban.querySelector('img'), bb = ban.getBoundingClientRect();
    const nw = img.naturalWidth, nh = img.naturalHeight, sc = Math.max(bb.width / nw, bb.height / nh);
    const part = Math.min(1, bb.width / (nw * sc)) * Math.min(1, bb.height / (nh * sc));
    const q = s => h.querySelector(s);
    const rect = a => ({ l: a[0], t: a[1], r: a[0] + a[2], b: a[1] + a[3] });
    const inter = (a, b) => !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
    const zs = { sur: txt('.nx-surtitre'), titre: txt('.nx-titre'), greet: txt('.greet'), station: txt('.station') };
    const bt = [r(q('.menu-btn')), r(q('.nexus-retour-btn'))].map(rect);
    const cs = getComputedStyle(h.querySelector('.am-banniere'), '::after');
    return { entete: [Math.round(hb.width), Math.round(hb.height)], ban: [Math.round((bb.left - hb.left) * 10) / 10, Math.round(bb.width * 10) / 10, Math.round(bb.height * 10) / 10], part: Math.round(part * 1000) / 10,
      sur: r(q('.nx-surtitre')), titre: r(q('.nx-titre')), id: r(q('.cockpit-id')), menu: r(q('.menu-btn')), retour: r(q('.nexus-retour-btn')),
      recouvre: bt.some(b => [zs.sur, zs.titre].some(z => inter(b, { l: z[0], t: z[1], r: z[0] + z[2], b: z[1] + z[3] }))),
      defil: document.documentElement.scrollWidth > document.documentElement.clientWidth, debordeTexte: Object.values(zs).some(z => z[0] + z[2] > hb.width + 0.5),
      urg: Math.round(document.getElementById('urgencesReserve').getBoundingClientRect().top), urgBrut: document.getElementById('urgencesReserve').getBoundingClientRect().top, enteteBrut: hb.height, pilot: Math.round(document.getElementById('titrePilotage').getBoundingClientRect().top),
      ombreHaute: cs.content, bgImage: cs.backgroundImage, photoPos: getComputedStyle(img).objectPosition, maskImage: getComputedStyle(h.querySelector('.am-banniere')).webkitMaskImage };
  };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  async function contrastes(p, w) {
    await p.addStyleTag({ content: '#nexus-header .entete-texte *{color:transparent !important; text-shadow:none !important; border-color:transparent !important; background:transparent !important} #nexus-header .logo-frame, #nexus-header .menu-btn, #nexus-header .nexus-retour-btn{visibility:hidden !important}' });
    const info = await p.evaluate(() => { const h = document.getElementById('nexus-header'), hb = h.getBoundingClientRect(), o = { z: {}, c: {} };
      for (const [k, s] of [['sur', '.nx-surtitre'], ['titre', '.nx-titre'], ['greet', '.greet'], ['station', '.station']]) { const e = h.querySelector(s), g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); o.z[k] = [b.left - hb.left, b.top - hb.top, b.width, b.height]; }
      return { z: o.z, hb: [hb.left, hb.top, hb.width, hb.height] }; });
    // Couleurs réelles des textes (lues AVANT de les rendre transparents : on recharge la valeur depuis la feuille).
    return info;
  }
  async function mesurerTel(page, theme, w) {
    const { ctx, p } = await ouvrir(page, theme, w, false);
    const m = await p.evaluate(MESURE);
    const cols = await p.evaluate(() => { const h = document.getElementById('nexus-header'), o = {}; for (const [k, s] of [['sur', '.nx-surtitre'], ['titre', '.nx-titre'], ['greet', '.greet'], ['station', '.station']]) o[k] = getComputedStyle(h.querySelector(s)).color; return o; });
    const info = await contrastes(p, w);
    const buf = await p.screenshot({ clip: { x: info.hb[0], y: info.hb[1], width: info.hb[2], height: info.hb[3] } });
    const px = await p.evaluate(async ({ b64, z }) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const o = {};
      for (const k in z) { const [x, y, ww, hh] = z[k]; const d = g.getImageData(Math.max(0, Math.floor(x)), Math.max(0, Math.floor(y)), Math.max(1, Math.floor(ww)), Math.max(1, Math.floor(hh))).data; const a = []; for (let i = 0; i < d.length; i += 4) a.push([d[i], d[i + 1], d[i + 2]]); o[k] = a; } return o; }, { b64: buf.toString('base64'), z: info.z });
    const parse = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    m.contraste = {}; for (const k in px) { const tc = parse(cols[k]); m.contraste[k] = Math.round(Math.min(...px[k].map(c => ratio(tc, c))) * 100) / 100; }
    await ctx.close(); return m;
  }
  // Ce que la page doit montrer sur téléphone, pour CHAQUE largeur et CHAQUE thème.
  const ATTENDU = { 360: { entete: [334, 257], ban: [332, 111] }, 390: { entete: [364, 267], ban: [362, 121] }, 599: { entete: [404, 281], ban: [402, 134] } };
  async function epreuveTelephone(page, largeurs, themes) {
    for (const th of themes) for (const w of largeurs) {
      const m = await mesurerTel(page, th, w), a = ATTENDU[w], k = th + ' ' + w + ' : ';
      assert.strictEqual(m.entete[0], a.entete[0], k + 'largeur de l\'en-tête (colonne de 430 px au plus)');
      assert.ok(Math.abs(m.entete[1] - a.entete[1]) <= 3, k + 'hauteur de l\'en-tête ' + m.entete[1] + ' px (attendu ' + a.entete[1] + ' +/- 3)');
      assert.ok(m.ban[0] === 0 || m.ban[0] === 1, k + 'la bande part du bord gauche de l\'en-tête');
      assert.ok(Math.abs(m.ban[1] - a.ban[0]) <= 1 && Math.abs(m.ban[2] - Math.round(m.ban[1] / 3)) <= 1, k + 'bande ' + m.ban[1] + ' x ' + m.ban[2] + ' px au rapport 3:1 sur toute la largeur');
      assert.ok(m.part >= 99, k + 'image visible à ' + m.part + ' % (100 % attendu)');
      assert.ok(m.ombreHaute === 'none', k + 'aucun dégradé latéral sur la photo : le pseudo-élément ::after n\'est pas généré (content ' + m.ombreHaute + ')');
      assert.ok(m.photoPos === '50% 50%', k + 'cadrage centré');
      assert.ok(m.menu[2] === 84 && m.menu[3] === 44, k + 'Menu ' + m.menu[2] + ' x ' + m.menu[3] + ' px');
      assert.ok(m.retour[2] === 44 && m.retour[3] === 44, k + 'Précédent ' + m.retour[2] + ' x ' + m.retour[3] + ' px (44 x 44 attendu)');
      assert.ok(Math.abs(m.menu[1] - m.retour[1]) < 0.6 && m.menu[1] <= 12, k + 'Menu et Précédent sur la même ligne (y ' + m.menu[1] + ' et ' + m.retour[1] + '), dans le coin haut');
      assert.ok(m.retour[0] + m.retour[2] <= m.menu[0] - 7.9 && m.retour[0] + m.retour[2] >= m.menu[0] - 8.1, k + 'écart de 8 px entre Précédent et Menu');
      assert.ok(Math.abs((m.entete[0] - 2) - (m.menu[0] + m.menu[2]) - 18) <= 1.5, k + 'Menu à 18 px du bord droit');
      assert.ok(m.menu[1] + m.menu[3] <= m.ban[2], k + 'le groupe de boutons reste dans la bande de la photo');
      assert.ok(!m.recouvre, k + 'aucun recouvrement du surtitre ni du titre par les boutons');
      assert.ok(m.sur[1] >= m.ban[2] - 1 && m.titre[1] >= m.ban[2], k + 'surtitre et titre SOUS la bande (y ' + m.sur[1] + ' et ' + m.titre[1] + ' pour une bande de ' + m.ban[2] + ' px)');
      assert.ok(!m.defil && !m.debordeTexte, k + 'aucun débordement horizontal');
      for (const t of ['sur', 'titre', 'greet', 'station']) assert.ok(m.contraste[t] >= CONTRASTE_MIN, k + 'contraste ' + t + ' ' + m.contraste[t] + ' >= 4,5 au pire pixel');
    }
  }
  await epreuveTelephone(CK, [360, 390, 599], ['nuit', 'jour']);
  ok(true, 'B1 téléphone, Nuit et Jour, 360, 390 et 599 px : bande 3:1 entière (image 100 %), texte dessous, groupe Menu et Précédent 44 x 44 en un coin sans recouvrir le titre, aucun débordement, AA 4,5:1 au pire pixel de chaque texte sur les vraies photos');
  // Première carte (Urgences) à 390 x 812 : le décalage d'Urgences est celui de la hauteur de l'en-tête.
  // La référence « production » n'est plus un nombre écrit en dur (731 et 176 dépendaient des polices et de l'arrondi de la machine qui avait mesuré) :
  // c'est la même page privée des seules règles de téléphone ajoutées par cette PR (lignes commençant par SC), mesurée dans la même exécution, avec les valeurs non arrondies.
  const PROD_CK = CK.replace(/^[ \t]*body:not\(\.nexus-desktop\) #nexus-header\.cockpit-bandeau[^\n]*\n/gm, '');
  assert.notStrictEqual(PROD_CK, CK, 'B2 : la page sans les règles de téléphone doit différer de la page de la PR');
  const m390 = await mesurerTel(CK, 'nuit', 390), p390 = await mesurerTel(PROD_CK, 'nuit', 390);
  ok(Math.abs((m390.urgBrut - p390.urgBrut) - (m390.enteteBrut - p390.enteteBrut)) < 0.01 && m390.enteteBrut - p390.enteteBrut > 60, 'B2 390 x 812 : Urgences passe de ' + p390.urg + ' px (page sans les règles de la PR, en-tête ' + p390.entete[1] + ' px) à ' + m390.urg + ' px (en-tête ' + m390.entete[1] + ' px) ; le décalage est exactement la hauteur gagnée par l\'en-tête');
  // Bureau identique à production.
  async function mesurerBureau(page, w) { const { ctx, p } = await ouvrir(page, 'nuit', w, true); const m = await p.evaluate(MESURE); await ctx.close(); return { entete: m.entete, ban: m.ban, sur: m.sur, titre: m.titre, id: m.id, menu: m.menu, retour: m.retour }; }
  async function epreuveBureau(page) { for (const w of [1100, 1280, 1728]) assert.deepStrictEqual(JSON.parse(JSON.stringify(await mesurerBureau(page, w))), AVANT_BUREAU[String(w)], 'bureau ' + w + ' : en-tête, photo, surtitre, titre, identité, Menu et Précédent comme sur production'); }
  await epreuveBureau(CK);
  ok(true, 'B3 BUREAU identique à production à 1 100, 1 280 et 1 728 px (en-tête, photo, surtitre, titre, identité, Menu, Précédent)');
  // Mutants géométriques.
  const MUT_B = [
    ['dégradé latéral réintroduit', '> .am-banniere::after{content:none;}', '> .am-banniere::after{content:""; position:absolute; inset:0; background:linear-gradient(to right,var(--bg) 40%,transparent 80%);}'],
    ['image recadrée (bande de 170 px)', 'height:auto; aspect-ratio:3 / 1;', 'height:170px; aspect-ratio:3 / 1;'],
    ['boutons non regroupés (Précédent sous Menu)', '.nexus-retour-btn{top:10px; right:110px;', '.nexus-retour-btn{top:48px; right:18px;'],
    ['cible de Menu sous 44 px', 'min-width:84px; min-height:44px;', 'min-width:84px; min-height:30px;'],
    ['cible de Précédent sous 44 px', 'right:110px; width:44px; min-height:44px;', 'right:110px; width:36px; min-height:36px;'],
    ['règle hors du scope téléphone (bureau touché)', SC + ' > .am-banniere{position:relative; inset:auto;', '#nexus-header.cockpit-bandeau > .am-banniere{position:relative; inset:auto;'],
  ];
  for (const [nom, a, r] of MUT_B) {
    const mut = muter(CK, a, r);
    if (nom.startsWith('règle hors du scope')) await tueA(nom, () => epreuveBureau(mut));
    else await tueA(nom, () => epreuveTelephone(mut, [390], ['nuit']));
  }
  await tueA('texte posé sur la photo (retour à l\'option B) : contraste ou position perdus', () => epreuveTelephone(muter(CK, SC + ' > .am-banniere{position:relative; inset:auto;', SC + ' > .am-banniere{position:absolute; inset:0;'), [390], ['jour']));
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
