// ENTETES-GRAND-ECRAN, lot de code 1 (27/12/2026, GO du gérant relayé par Guardian, commentaires 8133221247 et 8133708441 de #409).
// Règle unique dans nexus-entete-photo.css : le volet photo de Tempo, généralisé. Journal et Capital l'adoptent ; Mise en route et Paramètres Station la reçoivent.
// Deux couches, toutes deux avec mutants (règle 12.10 du référentiel) :
//  A. LECTURE DES RÈGLES (toujours exécutée) : seuil 900 px de conteneur, volet clamp(560px, 55%, 900px), plancher 260 px, texte en haut avec les marges de Tempo
//     (nexus-entete.css, .nx-entete : padding 28px 28px 22px), fondu, téléphone inchangé (bande 3:1 de 170 px au plus), pages sans règle de bannière propre ;
//  B. GÉOMÉTRIE DU DOM (Chromium sans tête via Playwright ; sans Playwright : message et la couche A seule) : hauteur de l'en-tête et largeur du volet à 390, 1 100, 1 280,
//     1 728 et 2 560 px de fenêtre, texte en haut, aucun débordement horizontal, seuil à 899 / 900 px de conteneur, repli sans image.
// Les en-têtes sont posés sur un banc qui charge les VRAIES feuilles du dépôt (nexus-entete.css puis nexus-entete-photo.css) ; seule la feuille photo est mutée.
// Aucune photo de station : l'image du banc est le visuel générique de Mise en route. Aucun nom réel.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };
const sansComm = s => s.replace(/\/\*[^]*?\*\//g, '');

const PHOTO = lire('nexus-entete-photo.css'), ENTETE = lire('nexus-entete.css');
const JOURNAL = lire('NEXUS-Journal-v1.html'), CAPITAL = lire('NEXUS-Capital-v1.html'), MER = lire('NEXUS-Mise-En-Route-v1.html'), PS = lire('NEXUS-Parametres-Station-v1.html');
const style = h => (h.match(/<style>[^]*?<\/style>/g) || []).join('\n');

// ---------------- A. Lecture des règles ----------------
const blocLarge = css => { const s = sansComm(css), i = s.indexOf('@container (min-width:'); if (i < 0) return ''; const j = s.indexOf('@container (max-width:', i); return j < 0 ? s.slice(i) : s.slice(i, j); };
const blocSur = css => { const s = sansComm(css), i = s.indexOf('@container (max-width:899px){'); return i < 0 ? '' : s.slice(i); };
function regles(css) {
  const L = blocLarge(css), E = sansComm(css).slice(0, Math.max(0, sansComm(css).indexOf('@container (min-width:')));
  assert.ok(/^@container \(min-width:900px\)\{/.test(L), 'seuil du volet : 900 px de largeur d\'en-tête (conteneur)');
  assert.ok(!/@media/.test(sansComm(css)), 'disposition choisie par @container, jamais par @media de fenêtre');
  assert.ok(/\.nx-photo\{position:absolute; top:0; right:0; bottom:0; left:auto;[^}]*width:clamp\(560px, 55%, 900px\);/.test(L), 'volet à droite, largeur clamp(560px, 55%, 900px) (celle de Tempo)');
  assert.ok(/\.nx-photo:not\(:empty\) \+ \.nx-corps\{min-height:258px;\}/.test(L), 'plancher de hauteur de 260 px bordure comprise (258 + 2 de bordure ; celui de Tempo), seulement quand une image est posée');
  assert.ok(/-webkit-mask-image:linear-gradient\(to right, transparent 0, black 35%\); mask-image:linear-gradient\(to right, transparent 0, black 35%\)/.test(L), 'fondu vers l\'aplat à gauche (le masque de Tempo)');
  assert.ok(/\.nx-photo img\{object-position:var\(--nx-photo-cadrage, 50% 50%\);\}/.test(L), 'image centrée dans le volet (le volet est au rapport des sources : cover garde 86 à 89 % de l\'image)');
  assert.ok(!/flex-end|justify-content|align-items:\s*(flex-end|end)/.test(L), 'texte EN HAUT : aucun calage en bas');
  const pad = (ENTETE.match(/\.nx-entete\{[^}]*padding:(\d+px \d+px \d+px)/) || [])[1];
  assert.ok(pad === '28px 28px 22px' && new RegExp('\\.nx-corps\\{[^}]*padding:' + pad.replace(/ /g, ' ')).test(L), 'marges du texte = celles de .nx-entete (Tempo) : ' + pad);
  assert.ok(/max-width:min\(45%, 600px\)/.test(L), 'colonne de texte : 45 % au plus, 600 px au plus (max-width:600px de Tempo)');
  assert.ok(/\.nx-photo\{position:relative; z-index:0; display:block; width:100%; aspect-ratio:3 \/ 1; max-height:170px;/.test(E) && /object-position:0% 50%/.test(E), 'téléphone inchangé : bande 3:1, 170 px au plus, cadrage 0% 50%');
  assert.ok(/\.nx-photo:empty\{display:none;\}/.test(E), 'sans image, le cadre disparaît');
  assert.ok(/\.nx-photo > \.am-banniere\{position:absolute; inset:0; overflow:hidden;\}/.test(E), 'image du composant partagé posée dans le cadre');
}
// Variante « sur » : sous 900 px d'en-tête, les valeurs d'avant le lot (NEXUS-Journal-v1.html et NEXUS-Capital-v1.html sur production, l.53-61).
function regleSur(css) {
  const B = blocSur(css);
  assert.ok(/^@container \(max-width:899px\)\{/.test(B), 'variante sur : sous 900 px de conteneur');
  assert.ok(/\.nx-photo\{max-height:none; min-height:112px; margin-bottom:-1px; background:transparent;\}/.test(B), 'sur : bande 3:1 sans plafond, min-height:112px (.eh), liseré compris');
  assert.ok(/\.nx-photo img\{object-position:100% 50%;\}/.test(B), 'sur : image cover cadrée à 100% 50% (.eh .ph .am-banniere img)');
  assert.ok(/\.nx-corps\{position:absolute; top:0; right:0; bottom:0; left:0; z-index:1; box-sizing:border-box; max-width:50%; padding:12px 12px 12px 16px; display:flex; flex-direction:column; justify-content:center;\}/.test(B), 'sur : texte POSÉ SUR l\'image, moitié gauche, marges 12 12 12 16, centré (.eh .corps)');
  assert.ok(/\.nx-surtitre\{[^}]*font:600 12px\/1\.2[^}]*margin:0;\}/.test(B) && /\.nx-titre\{font:600 22px\/1\.2[^}]*margin:4px 0 0;\}/.test(B) && /\.nx-signature\{font:500 12\.5px\/1\.35[^}]*margin:3px 0 0;/.test(B), 'sur : surtitre 600 12px, titre 600 22px marge 4px, sous-titre 500 12,5px marge 3px (.surtitre, .titre, .sstitre)');
}
regleSur(PHOTO); ok(true, 'A0 variante « sur » : valeurs d\'avant le lot sous 900 px');
tue('sur : texte posé en dessous', () => regleSur(muter(PHOTO, 'position:absolute; top:0; right:0; bottom:0; left:0; z-index:1;', 'position:relative; z-index:1;')));
tue('sur : hauteur de téléphone différente', () => regleSur(muter(PHOTO, 'min-height:112px; margin-bottom:-1px;', 'min-height:140px; margin-bottom:-1px;')));
tue('sur : liseré non compris dans les 3:1', () => regleSur(muter(PHOTO, ' margin-bottom:-1px;', '')));
tue('sur : colonne de texte pleine largeur', () => regleSur(muter(PHOTO, 'max-width:50%; padding:12px', 'max-width:100%; padding:12px')));
tue('sur : titre en 52 px', () => regleSur(muter(PHOTO, 'font:600 22px/1.2', 'font:600 52px/1.2')));
tue('sur : image cadrée à gauche', () => regleSur(muter(PHOTO, '.nx-photo img{object-position:100% 50%;}', '.nx-photo img{object-position:0% 50%;}')));
regles(PHOTO); ok(true, 'A1 règles de la feuille partagée : seuil 900 px, clamp(560px, 55%, 900px), plancher 260 px, texte en haut, fondu, téléphone inchangé');
tue('texte recalé en bas', () => regles(muter(PHOTO, '.nx-photo:not(:empty) + .nx-corps{min-height:258px;}', '.nx-photo:not(:empty) + .nx-corps{min-height:258px; display:flex; flex-direction:column; justify-content:flex-end;}')));
tue('plancher de 200 px', () => regles(muter(PHOTO, 'min-height:258px;', 'min-height:198px;')));
tue('volet sans clamp', () => regles(muter(PHOTO, 'width:clamp(560px, 55%, 900px);', 'width:55%;')));
tue('clamp à 1200 px', () => regles(muter(PHOTO, 'clamp(560px, 55%, 900px)', 'clamp(560px, 55%, 1200px)')));
tue('seuil à 640 px', () => regles(muter(PHOTO, '@container (min-width:900px){', '@container (min-width:640px){')));
tue('seuil par @media de fenêtre', () => regles(muter(PHOTO, '@container (min-width:900px){', '@media (min-width:900px){')));
tue('marges du texte différentes de Tempo', () => regles(muter(PHOTO, 'max-width:min(45%, 600px); padding:28px 28px 22px;', 'max-width:min(45%, 600px); padding:58px 28px 22px;')));
tue('image cadrée à gauche dans le volet', () => regles(muter(PHOTO, 'var(--nx-photo-cadrage, 50% 50%)', '0% 50%')));
tue('fondu retiré', () => regles(muter(PHOTO, 'mask-image:linear-gradient(to right, transparent 0, black 35%);', '')));
tue('téléphone modifié (bande 4:1)', () => regles(muter(PHOTO, 'aspect-ratio:3 / 1; max-height:170px;', 'aspect-ratio:4 / 1; max-height:170px;')));
tue('cadre vide qui reste affiché', () => regles(muter(PHOTO, '.nx-photo:empty{display:none;}', '')));

// Pages : la règle est dans la feuille partagée, jamais dans la page (pas de CSS par page).
function pageSansRegle(nom, h, titre) {
  const css = style(h);
  assert.ok(/<header class="nx-entete nx-entete--grand nx-entete--photo nx-entete--photo-sur" id="entete">\s*<div class="nx-photo" id="bandeau" aria-hidden="true"><\/div>/.test(h), nom + ' : en-tête photo partagé, variante « sur » DÉCLARÉE, cadre vide au départ (repli sans image)');
  assert.ok(new RegExp('<h1 class="nx-titre">' + titre + '</h1>').test(h), nom + ' : titre de l\'en-tête partagé');
  assert.ok(h.indexOf('href="nexus-entete-photo.css') > h.indexOf('href="nexus-entete.css') && h.indexOf('href="nexus-entete.css') > 0, nom + ' : feuille photo chargée après nexus-entete.css');
  assert.ok(!/\.eh\b|\.ph\b|object-fit|object-position|aspect-ratio|am-banniere|\.nx-photo|\.nx-corps/.test(css), nom + ' : aucune règle de bannière dans la page');
  assert.ok(/#entete\{margin:0; border-width:0 0 1px; border-radius:0\}/.test(css) && /@media \(min-width:960px\)\{\s*#entete\{margin:12px 28px 0; border-width:1px; border-radius:16px\}/.test(css), nom + ' : seul le cadre de l\'en-tête dans la page (pleine largeur sur téléphone comme avant, carte dès 960 px)');
  assert.ok(/@media \(max-width:359px\)\{\s*\.nx-signature\.in\{display:none\}\s*\.sstitre\.sous\{display:block;padding:8px 16px 0;margin:0\}/.test(css), nom + ' : le sous-titre passe sous le bandeau sous 360 px, comme avant');
  assert.ok(/NexusBanniereStation\.html\(siteId/.test(h) && /photos: \{ jour: 'assets\/(journal|capital)\/\w+-banniere-jour-1600\.webp', nuit: 'assets\/(journal|capital)\/\w+-banniere-nuit-1600\.webp' \}/.test(h), nom + ' : bannières Jour et Nuit actuelles par le composant partagé (repli siteAvecBanniere : html() vide hors liste)');
}
pageSansRegle('Journal', JOURNAL, 'Journal'); pageSansRegle('Capital', CAPITAL, 'Capital NEXUS'); ok(true, 'A2 Journal et Capital : variante partagée, aucune règle de bannière propre, bannières actuelles');
tue('règle de bannière réintroduite dans Journal', () => pageSansRegle('Journal', muter(JOURNAL, '  #entete{margin:0; border-width:0 0 1px; border-radius:0}', '  #entete{margin:0; border-width:0 0 1px; border-radius:0}\n  .eh .ph .am-banniere img{object-fit:cover}'), 'Journal'));
tue('hauteur 3:1 réintroduite dans Capital', () => pageSansRegle('Capital', muter(CAPITAL, '  #entete{margin:0; border-width:0 0 1px; border-radius:0}', '  #entete{margin:0; border-width:0 0 1px; border-radius:0}\n  #entete{aspect-ratio:3/1}'), 'Capital NEXUS'));
tue('variante « sur » non déclarée par Journal', () => pageSansRegle('Journal', muter(JOURNAL, ' nx-entete--photo-sur" id="entete"', '" id="entete"'), 'Journal'));
tue('variante « sur » non déclarée par Capital', () => pageSansRegle('Capital', muter(CAPITAL, ' nx-entete--photo-sur" id="entete"', '" id="entete"'), 'Capital NEXUS'));
tue('sous-titre qui ne passe plus sous le bandeau', () => pageSansRegle('Journal', muter(JOURNAL, '.sstitre.sous{display:block;padding:8px 16px 0;margin:0}', '.sstitre.sous{display:none}'), 'Journal'));
ok(!/nx-entete--photo-sur/.test(MER) && !/nx-entete--photo-sur/.test(PS), 'A3b Mise en route et Paramètres Station ne déclarent PAS la variante « sur » : bande puis texte, inchangés');
tue('Mise en route déclare la variante « sur »', () => assert.ok(!/nx-entete--photo-sur/.test(muter(MER, 'nx-entete--grand nx-entete--photo"', 'nx-entete--grand nx-entete--photo nx-entete--photo-sur"'))));
tue('feuille photo non chargée par Journal', () => pageSansRegle('Journal', muter(JOURNAL, '<link rel="stylesheet" href="nexus-entete-photo.css?v=20261220ph2">', ''), 'Journal'));
// Mise en route et Paramètres Station reçoivent la règle sans autre changement : leur en-tête est celui de la feuille partagée.
ok(/class="header nx-entete nx-entete--grand nx-entete--photo"/.test(MER) && /class="header nx-entete nx-entete--grand nx-entete--photo"/.test(PS) && /nexus-entete-photo\.css/.test(MER) && /nexus-entete-photo\.css/.test(PS), 'A3 Mise en route et Paramètres Station : même variante, aucune règle à eux');
// Qui charge la feuille partagée : les quatre pages et aucune page gelée.
const CHARGENT = fs.readdirSync(D).filter(f => /\.html$/.test(f) && /nexus-entete-photo\.css/.test(lire(f))).sort();
// ÉCART NOMMÉ (lot 2, 27/12/2026) : la liste s'allonge des cinq pages Campagne (lot ENTETES-GRAND-ECRAN 2) ; test_entetes_grand_ecran_lot2_20261227.js porte leur épreuve.
ok(JSON.stringify(CHARGENT) === JSON.stringify(['NEXUS-Achats-v1.html', 'NEXUS-Campagne-v2-Achats.html', 'NEXUS-Campagne-v2-Livraison.html', 'NEXUS-Campagne-v2-Objectifs.html', 'NEXUS-Campagne-v2-Ventes.html', 'NEXUS-Campagne-v2.html', 'NEXUS-Capital-v1.html', 'NEXUS-Journal-v1.html', 'NEXUS-Mise-En-Route-v1.html', 'NEXUS-Parametres-Station-v1.html']), 'A4 pages qui chargent nexus-entete-photo.css : Achats (lot 3, 27/12/2026), Campagne et ses quatre sous-pages, Capital, Journal, Mise en route, Paramètres Station (aucune page gelée : ' + CHARGENT.join(', ') + ')');
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js'];
ok(GELEES.every(f => !/nexus-entete-photo/.test(lire(f))), 'A5 aucune page gelée ne référence la feuille partagée');
tue('une page gelée charge la feuille', () => assert.ok(GELEES.every(f => !/nexus-entete-photo/.test(f === 'NEXUS-Dates-Courtes-v1.html' ? lire(f) + 'nexus-entete-photo.css' : lire(f)))));

// ---------------- B. Géométrie du DOM ----------------
(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) {
    try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP couche B : Playwright indisponible'); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  }
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/photo.css') { res.setHeader('content-type', 'text/css'); return res.end(srv.photoCss); }
    const f = path.join(D, u.replace(/^\//, ''));
    if (!f.startsWith(D) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port;
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche B : Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  const IMG = '<picture class="nx-photo" aria-hidden="true"><img src="/assets/mise-en-route/mise-en-route-entete-1600.webp" width="1600" height="533" alt=""></picture>';
  // Banc : mêmes marges de page que Journal et Capital (#entete) ; l'en-tête est celui de la page (surtitre, titre, phrase).
  const banc = (photo, marge) => '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/nexus-entete.css"><link rel="stylesheet" href="/photo.css">'
    + '<style>:root{--t-bg:#07131E;--t-panel:#0D202E;--t-line:#254354;--t-text:#EDF1F5;--t-mid:#9AA8B6;--t-cyan:#24D8E3;--t-sans:Arial,sans-serif;--t-mono:monospace}body{margin:0;background:var(--t-bg);color:var(--t-text);font-family:var(--t-sans)}'
    + (marge === 'page' ? '#entete{margin:12px 16px 0}@media(min-width:900px){#entete{margin:12px 28px 0}}' : '#entete{margin:0}') + '</style>'
    + '<header class="nx-entete nx-entete--grand nx-entete--photo" id="entete">' + photo + '<div class="nx-corps"><p class="nx-surtitre">NEXUS · PILOTER</p><h1 class="nx-titre">Titre</h1><p class="nx-signature in">Une phrase d\'exemple.</p></div></header>';
  async function mesurer(css, w, opt) {
    opt = opt || {}; srv.photoCss = css;
    const ctx = await nav.newContext({ viewport: { width: opt.fenetre || w, height: 900 } }); const page = await ctx.newPage();
    await page.setContent(banc(opt.sansImage ? '<div class="nx-photo" id="bandeau"></div>' : IMG, opt.marge || 'page').replace(/href="\//g, 'href="http://localhost:' + port + '/').replace(/src="\//g, 'src="http://localhost:' + port + '/'));
    if (opt.largeurEnTete) await page.addStyleTag({ content: '#entete{width:' + opt.largeurEnTete + 'px}' });
    await page.waitForLoadState('load'); await page.waitForTimeout(120);
    const m = await page.evaluate(() => {
      const h = document.getElementById('entete'), p = h.querySelector('.nx-photo'), t = h.querySelector('.nx-titre'), hb = h.getBoundingClientRect(), pb = p.getBoundingClientRect(), tb = t.getBoundingClientRect(), cs = getComputedStyle(p);
      return { entete: Math.round(hb.height), enteteL: Math.round(hb.width), volet: Math.round(pb.width), voletH: Math.round(pb.height), pos: cs.position, disp: cs.display, imgPos: getComputedStyle(p.querySelector('img') || p).objectPosition,
        titreHaut: Math.round(tb.top - hb.top), defilDoc: document.documentElement.scrollWidth > document.documentElement.clientWidth, defilEntete: h.scrollWidth > h.clientWidth + 1, paddingBox: Math.round(h.clientWidth) };
    });
    await ctx.close(); return m;
  }
  // Attendus tirés de la règle, pas de l'implémentation : volet = clamp(560, 55 % du cadre de l'en-tête, 900) ; plancher 260 ; texte à moins de 90 px du haut.
  const voletAttendu = pb => Math.min(900, Math.max(560, Math.round(pb * 0.55)));
  async function epreuveGeometrie(css, nom, details) {
    const lignes = [];
    for (const w of [390, 1100, 1280, 1728, 2560]) {
      const m = await mesurer(css, w);
      if (w >= 900 + 2 * 28 + 2) {
        assert.ok(m.pos === 'absolute' && Math.abs(m.volet - voletAttendu(m.paddingBox)) <= 1, nom + ' ' + w + ' : volet ' + m.volet + ' px, attendu ' + voletAttendu(m.paddingBox) + ' (clamp(560, 55 %, 900))');
        assert.ok(m.volet >= 560 && m.volet <= 900, nom + ' ' + w + ' : volet entre 560 et 900 px (' + m.volet + ')');
        assert.ok(m.entete === 260, nom + ' ' + w + ' : hauteur d\'en-tête ' + m.entete + ' px, plancher de 260 px (texte plus court que le plancher)');
        assert.ok(m.titreHaut <= 90, nom + ' ' + w + ' : titre à ' + m.titreHaut + ' px du haut de l\'en-tête (texte en haut)');
        assert.ok(m.imgPos === '50% 50%', nom + ' ' + w + ' : cadrage de l\'image centré (' + m.imgPos + ')');
      } else {
        assert.ok(m.pos === 'relative' && m.volet === m.paddingBox && Math.abs(m.voletH - Math.min(170, m.paddingBox / 3)) <= 1 && m.entete > m.voletH, nom + ' ' + w + ' : téléphone inchangé, bande ' + m.volet + ' x ' + m.voletH + ' (3:1, 170 au plus) puis le texte, en-tête ' + m.entete);
        assert.ok(m.imgPos === '0% 50%', nom + ' ' + w + ' : cadrage de la bande à gauche (' + m.imgPos + ')');
      }
      assert.ok(!m.defilDoc && !m.defilEntete, nom + ' ' + w + ' : aucun débordement horizontal');
      lignes.push(w + ' px : en-tête ' + m.enteteL + ' x ' + m.entete + ', volet ' + m.volet + ' x ' + m.voletH + (m.pos === 'relative' ? ' (bande)' : ''));
    }
    // seuil : en-tête de 899 px (bande) puis de 900 px de contenu (volet), marges nulles, fenêtre large
    const a = await mesurer(css, 0, { marge: 'zero', fenetre: 1400, largeurEnTete: 901 }), b = await mesurer(css, 0, { marge: 'zero', fenetre: 1400, largeurEnTete: 902 });
    assert.ok(a.pos === 'relative' && b.pos === 'absolute', nom + ' : seuil de 900 px de conteneur (899 : ' + a.pos + ', 900 : ' + b.pos + ')');
    // repli sans image : cadre masqué, pas de plancher
    const v = await mesurer(css, 1280, { sansImage: true });
    assert.ok(v.disp === 'none' && v.entete < 260, nom + ' : sans image, le cadre disparaît et l\'en-tête reste une carte de texte (' + v.entete + ' px)');
    if (details) return lignes;
  }
  const lignes = await epreuveGeometrie(PHOTO, 'règle', true); ok(true, 'B1 géométrie du DOM, mesures : ' + lignes.join(' | '));
  const mutantsB = [
    ['texte recalé en bas (géométrie)', c => muter(c, '.nx-photo:not(:empty) + .nx-corps{min-height:258px;}', '.nx-photo:not(:empty) + .nx-corps{min-height:258px; display:flex; flex-direction:column; justify-content:flex-end;}')],
    ['plancher de 200 px (géométrie)', c => muter(c, 'min-height:258px;', 'min-height:198px;')],
    ['volet sans clamp (géométrie)', c => muter(c, 'width:clamp(560px, 55%, 900px);', 'width:55%;')],
    ['seuil à 640 px (géométrie)', c => muter(c, '@container (min-width:900px){', '@container (min-width:640px){')],
    ['volet qui déborde de l\'en-tête', c => muter(c, 'top:0; right:0; bottom:0; left:auto;', 'top:0; right:-300px; bottom:0; left:auto;')],
    ['téléphone : bande 2:1', c => muter(c, 'aspect-ratio:3 / 1; max-height:170px;', 'aspect-ratio:2 / 1; max-height:170px;')],
    ['sans image le cadre reste', c => muter(c, '.nx-photo:empty{display:none;}', '')],
  ];
  for (const [nom, mut] of mutantsB) await tueA(nom, () => epreuveGeometrie(mut(PHOTO), 'mutant'));
  // ---- Téléphone de Journal et Capital : comparé à la page d'AVANT le lot ----
  // AVANT : mesuré sur origin/production (NEXUS-Journal-v1.html et NEXUS-Capital-v1.html, styles et markup de production, image 1 600 de nuit, mêmes bancs), le 27/12/2026.
  // Pour chaque fenêtre : [largeur, hauteur] de l'en-tête, rectangle [x, y, largeur, hauteur] relatif à l'en-tête du surtitre, du titre, du sous-titre, affichage du sous-titre
  // placé sous le bandeau (.sous), taille du titre.
  const AVANT = {"journal": {"320": {"entete": [320, 112], "titre": [16, 52, 132, 26], "sur": [16, 33, 132, 14], "ss": "masqué", "sous": "block", "tfs": "22px"}, "360": {"entete": [360, 120], "titre": [16, 37, 152, 26], "sur": [16, 19, 152, 14], "ss": [16, 67, 152, 34], "sous": "none", "tfs": "22px"}, "390": {"entete": [390, 130], "titre": [16, 42, 167, 26], "sur": [16, 24, 167, 14], "ss": [16, 72, 167, 34], "sous": "none", "tfs": "22px"}, "599": {"entete": [599, 200], "titre": [16, 85, 272, 26], "sur": [16, 67, 272, 14], "ss": [16, 115, 272, 17], "sous": "none", "tfs": "22px"}, "800": {"entete": [800, 267], "titre": [16, 119, 372, 26], "sur": [16, 101, 372, 14], "ss": [16, 148, 372, 17], "sous": "none", "tfs": "22px"}, "899": {"entete": [899, 300], "titre": [16, 135, 422, 26], "sur": [16, 117, 422, 14], "ss": [16, 165, 422, 17], "sous": "none", "tfs": "22px"}}, "capital": {"320": {"entete": [320, 112], "titre": [16, 38, 132, 53], "sur": [16, 20, 132, 14], "ss": "masqué", "sous": "block", "tfs": "22px"}, "360": {"entete": [360, 120], "titre": [16, 37, 152, 26], "sur": [16, 19, 152, 14], "ss": [16, 67, 152, 34], "sous": "none", "tfs": "22px"}, "390": {"entete": [390, 130], "titre": [16, 42, 167, 26], "sur": [16, 24, 167, 14], "ss": [16, 72, 167, 34], "sous": "none", "tfs": "22px"}, "599": {"entete": [599, 200], "titre": [16, 85, 272, 26], "sur": [16, 67, 272, 14], "ss": [16, 115, 272, 17], "sous": "none", "tfs": "22px"}, "800": {"entete": [800, 267], "titre": [16, 119, 372, 26], "sur": [16, 101, 372, 14], "ss": [16, 148, 372, 17], "sous": "none", "tfs": "22px"}, "899": {"entete": [899, 300], "titre": [16, 135, 422, 26], "sur": [16, 117, 422, 14], "ss": [16, 165, 422, 17], "sous": "none", "tfs": "22px"}}};
  const pageBanc = (html, nom) => {
    const styles = (html.match(/<style>[^]*?<\/style>/g) || []).join('\n'), corps = html.match(/<div class="app" id="app">[^]*?<main/)[0] + ' class="x"></main></div>';
    return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="http://localhost:' + port + '/nexus-entete.css"><link rel="stylesheet" href="http://localhost:' + port + '/photo.css">' + styles + '<body>' + corps.replace(/id="bandeau"[^>]*><\/div>/, 'id="bandeau" aria-hidden="true"><div class="am-banniere"><img src="http://localhost:' + port + '/assets/' + nom + '/' + nom + '-banniere-nuit-1600.webp" width="1600" height="533" alt=""></div></div>') + '</body>';
  };
  async function mesurerTel(css, html, nom, w) {
    srv.photoCss = css; const ctx = await nav.newContext({ viewport: { width: w, height: 900 } }), page = await ctx.newPage();
    await page.setContent(pageBanc(html, nom)); await page.waitForLoadState('load'); await page.waitForTimeout(120);
    const m = await page.evaluate(() => { const h = document.querySelector('header'), q = s => h.querySelector(s), hb = h.getBoundingClientRect(), r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left - hb.left), Math.round(b.top - hb.top), Math.round(b.width), Math.round(b.height)]; };
      const ss = q('.nx-signature'), so = document.querySelector('.sstitre.sous'); return { entete: [Math.round(hb.width), Math.round(hb.height)], titre: r(q('.nx-titre')), sur: r(q('.nx-surtitre')), ss: getComputedStyle(ss).display !== 'none' ? r(ss) : 'masqué', sous: getComputedStyle(so).display, tfs: getComputedStyle(q('.nx-titre')).fontSize }; });
    await ctx.close(); return m;
  }
  async function epreuveTelephone(css, pages) {
    for (const [nom, html] of pages) for (const w of [320, 360, 390, 599, 800, 899]) {
      const a = AVANT[nom][String(w)], m = await mesurerTel(css, html, nom, w);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(m)), JSON.parse(JSON.stringify({ entete: a.entete, titre: a.titre, sur: a.sur, ss: a.ss, sous: a.sous, tfs: a.tfs })), nom + ' ' + w + ' : en-tête, titre, surtitre, sous-titre comme avant le lot');
    }
  }
  await epreuveTelephone(PHOTO, [['journal', JOURNAL], ['capital', CAPITAL]]);
  ok(true, 'B2 téléphone de Journal et Capital identique à production à 320, 360, 390, 599, 800 et 899 px (hauteur de l\'en-tête 112, 120, 130, 200, 267, 300 ; position du titre ; sous-titre sous le bandeau à 320)');
  await tueA('téléphone : variante non déclarée', () => epreuveTelephone(PHOTO, [['journal', muter(JOURNAL, ' nx-entete--photo-sur" id="entete"', '" id="entete"')]]));
  await tueA('téléphone : hauteur différente', () => epreuveTelephone(muter(PHOTO, 'min-height:112px; margin-bottom:-1px;', 'min-height:112px; margin-bottom:0;'), [['journal', JOURNAL]]));
  await tueA('téléphone : titre posé en dessous', () => epreuveTelephone(muter(PHOTO, 'position:absolute; top:0; right:0; bottom:0; left:0; z-index:1;', 'position:relative; z-index:1;'), [['capital', CAPITAL]]));
  await tueA('téléphone : sous-titre qui ne passe pas dessous à 320 px', () => epreuveTelephone(PHOTO, [['journal', muter(JOURNAL, '.sstitre.sous{display:block;padding:8px 16px 0;margin:0}', '.sstitre.sous{display:none}')]]));
  await tueA('téléphone : règle de bannière réintroduite et titre en 38 px', () => epreuveTelephone(muter(PHOTO, 'font:600 22px/1.2', 'font:600 38px/1.2'), [['journal', JOURNAL]]));
  await tueA('téléphone : colonne de texte pleine largeur', () => epreuveTelephone(muter(PHOTO, 'max-width:50%; padding:12px', 'max-width:100%; padding:12px'), [['capital', CAPITAL]]));
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
