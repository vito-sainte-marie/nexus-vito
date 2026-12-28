// ENTETES-GRAND-ECRAN, lot de code 3 (27/12/2026, GO de code de Guardian, commentaire 8150277636 de #409) : Achats (Optima), NEXUS-Achats-v1.html.
// L'en-tête d'Achats n'est plus une copie privée (.ach-entete, .ach-photo, .ach-station, --ach-photo-*) mais le composant partagé nexus-entete-photo.css, variante PAR DÉFAUT (ni « sur » ni « plein ») :
// bande photo 3:1 puis texte dessous sous 900 px d'en-tête (disposition d'avant, valeurs de production inchangées), volet photo à droite et texte en haut à partir de 900 px.
// Décisions du gérant relayées par Guardian : Jour = en-tête clair qui SUIT LE THÈME (changement visible, voulu) ; Nuit = couleurs du composant ; cadrage 100% 50% porté par --nx-photo-cadrage
// dans le bloc :root de la page ; la fenêtre de 900 à 925 px reste en bande (la page a 12 px de marge de chaque côté) : acceptée.
// Règle 12.10 du référentiel : chaque épreuve a au moins un mutant.
//  A. LECTURE (toujours exécutée) : markup, feuilles, absence de toute règle de bannière propre à la page, pages qui chargent la feuille, pages gelées.
//  B. GÉOMÉTRIE DU DOM (Chromium sans tête via Playwright), avec les vraies feuilles et le vrai markup de la page, nexus-theme.js compris : de 320 à 899 px, les valeurs de PRODUCTION (mesurées le 27/12/2026
//     sur origin/production avec le même banc : hauteur de l'en-tête et rectangles du surtitre, du titre, de la station, de la signature et du bouton Menu) comparées à la tête ; à 390, 1 100, 1 280, 1 728 et 2 560 px
//     et en vue bureau (barre latérale) à 1 280, 1 728 et 2 560 px : hauteur, volet, titre en haut, aucun débordement ; Jour contre Nuit ; cadrage.
// Aucun nom réel, aucune photo de station : le texte est celui de la page (Optima, accroche), la ligne de station reste vide comme au premier rendu.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };
const sansComm = s => s.replace(/\/\*[^]*?\*\//g, '');
const style = h => (h.match(/<style>[^]*?<\/style>/g) || []).join('\n');

const PHOTO = lire('nexus-entete-photo.css');
const PAGE = lire('NEXUS-Achats-v1.html');

// ---------------- A. Lecture ----------------
const ENTETE = /<header class="header nx-entete nx-entete--grand nx-entete--photo" id="achEntete">\s*<picture class="nx-photo" aria-hidden="true">\s*<img src="assets\/achats\/achats-banniere-1200\.webp" srcset="assets\/achats\/achats-banniere-800\.webp 800w, assets\/achats\/achats-banniere-1200\.webp 1200w, assets\/achats\/achats-banniere-1600\.webp 1600w" sizes="[^"]+" width="1600" height="533" alt="">\s*<\/picture>\s*<div class="nx-corps">\s*<p class="nx-surtitre">[^<]+<\/p>\s*<h1 class="nx-titre">Optima<\/h1>\s*<p class="nx-station" id="achStation" data-station="1">&nbsp;<\/p>\s*<p class="nx-signature">[^<]+<\/p>\s*<\/div>\s*<a href="NEXUS-App-v1\.html" class="menu-btn" aria-label="Menu NEXUS">/;
function page(h) {
  const css = sansComm(style(h));
  assert.ok(ENTETE.test(h), 'en-tête du composant partagé, variante par défaut DÉCLARÉE (nx-entete--photo seul), ids achEntete et achStation et data-station conservés, photo 800/1200/1600 et dimensions conservées');
  assert.ok(!/nx-entete--photo-(sur|plein)/.test(h), 'ni la variante « sur » ni la variante « plein » : disposition par défaut');
  assert.ok(/<link rel="stylesheet" href="nexus-entete\.css\?v=[^"]+">\s*<link rel="stylesheet" href="nexus-entete-photo\.css\?v=[^"]+">/.test(h), 'feuilles partagées chargées, dans l\'ordre');
  assert.ok(/family=Manrope:wght@500/.test(h), 'Manrope 500 chargée (titre large du composant)');
  assert.ok(!/ach-entete|ach-photo|ach-station/.test(h) , 'plus aucune trace de la copie privée (.ach-entete, .ach-photo, .ach-station, --ach-photo-*) dans la page');
  assert.ok(!/\.header\b|\.nx-entete|\.nx-photo|\.nx-corps|\.nx-surtitre|\.nx-titre|\.nx-signature|\.nx-station|img\.entete/.test(css), 'aucune règle de bannière propre à la page');
  assert.ok(!/#achEntete\b/.test(css), 'aucune règle de cadre propre à l\'en-tête (hauteur, fond, seuil) : le composant décide');
  assert.ok(/:root\{--nx-photo-cadrage:100% 50%;\}/.test(css), 'cadrage de la photo : 100% 50% par la variable du composant, dans le bloc :root de la page (volet à droite)');
  assert.ok(!/\.menu-btn\{[^}]*(?<![-\w])(position|top|left|right):/.test(css), 'le positionnement du bouton Menu est porté par le composant');
}
page(PAGE); ok(true, 'A1 Achats : en-tête de la feuille partagée, aucune règle de bannière propre');
tue('variante non déclarée', () => page(muter(PAGE, ' nx-entete--photo" id="achEntete"', '" id="achEntete"')));
tue('variante « plein » déclarée à tort', () => page(muter(PAGE, ' nx-entete--photo" id="achEntete"', ' nx-entete--photo nx-entete--photo-plein" id="achEntete"')));
tue('variante « sur » déclarée à tort', () => page(muter(PAGE, ' nx-entete--photo" id="achEntete"', ' nx-entete--photo nx-entete--photo-sur" id="achEntete"')));
tue('copie privée .ach-entete réintroduite', () => page(muter(PAGE, '  /* Onglets */', '  .ach-entete{background:#0D202E;}\n  /* Onglets */')));
tue('classe .ach-entete remise sur l\'en-tête', () => page(muter(PAGE, ' nx-entete--photo" id="achEntete"', ' nx-entete--photo ach-entete" id="achEntete"')));
tue('--ach-photo-* réintroduits', () => page(muter(PAGE, ':root{--nx-photo-cadrage:100% 50%;}', ':root{--nx-photo-cadrage:100% 50%; --ach-photo-fond:#0D202E;}')));
tue('classe .ach-photo remise sur la photo', () => page(muter(PAGE, '<picture class="nx-photo"', '<picture class="ach-photo"')));
tue('classe .ach-station remise sur la station', () => page(muter(PAGE, '<p class="nx-station" id="achStation"', '<p class="ach-station" id="achStation"')));
tue('id achStation perdu (lu par la page)', () => page(muter(PAGE, 'id="achStation" data-station="1"', 'id="station" data-station="1"')));
tue('data-station perdu', () => page(muter(PAGE, ' data-station="1"', '')));
tue('id achEntete perdu', () => page(muter(PAGE, 'nx-entete--photo" id="achEntete"', 'nx-entete--photo" id="entete"')));
tue('feuille photo non chargée', () => page(muter(PAGE, '<link rel="stylesheet" href="nexus-entete-photo.css?v=', '<link rel="x" href="nexus-entete-photo.css?v=')));
tue('feuille photo chargée avant la feuille de base', () => page(muter(PAGE, '<link rel="stylesheet" href="nexus-entete.css?v=20261214-1300">\n<link rel="stylesheet" href="nexus-entete-photo.css?v=20261220ph2">', '<link rel="stylesheet" href="nexus-entete-photo.css?v=20261220ph2">\n<link rel="stylesheet" href="nexus-entete.css?v=20261214-1300">')));
tue('cadrage perdu', () => page(muter(PAGE, ':root{--nx-photo-cadrage:100% 50%;}', ':root{}')));
tue('cadrage au centre', () => page(muter(PAGE, '--nx-photo-cadrage:100% 50%;', '--nx-photo-cadrage:50% 50%;')));
tue('règle de hauteur par page', () => page(muter(PAGE, '  /* Onglets */', '  #achEntete{min-height:300px;}\n  /* Onglets */')));
tue('règle de bannière par page (.nx-titre)', () => page(muter(PAGE, '  /* Onglets */', '  .nx-titre{font-size:30px;}\n  /* Onglets */')));
tue('photo : une taille retirée du srcset', () => page(muter(PAGE, ', assets/achats/achats-banniere-1600.webp 1600w', '')));
tue('position du Menu remise dans la page', () => page(muter(PAGE, '  .menu-btn{margin-left:auto;', '  .menu-btn{position:absolute; top:12px; left:12px; margin-left:auto;')));

// Pages qui chargent la feuille ; pages gelées ; composant partagé de bannière intact.
const TOUTES = fs.readdirSync(D).filter(f => /\.html$/.test(f));
const CHARGENT = TOUTES.filter(f => /nexus-entete-photo\.css/.test(lire(f))).sort();
const ATTENDUES = ['NEXUS-Achats-v1.html', 'NEXUS-Campagne-v2-Achats.html', 'NEXUS-Campagne-v2-Livraison.html', 'NEXUS-Campagne-v2-Objectifs.html', 'NEXUS-Campagne-v2-Ventes.html', 'NEXUS-Campagne-v2.html', 'NEXUS-Capital-v1.html', 'NEXUS-Journal-v1.html', 'NEXUS-Mise-En-Route-v1.html', 'NEXUS-Parametres-Station-v1.html'];
ok(JSON.stringify(CHARGENT) === JSON.stringify(ATTENDUES), 'A2 dix pages chargent la feuille partagée : Achats, Campagne et ses quatre sous-pages, Capital, Journal, Mise en route, Paramètres Station (' + CHARGENT.join(', ') + ')');
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js', 'NEXUS-Produits-v1.html', 'NEXUS-Campagne-v1.html'];
const gelees = (surcharge) => GELEES.forEach(f => assert.ok(!/nexus-entete-photo/.test(surcharge[f] !== undefined ? surcharge[f] : (fs.existsSync(path.join(D, f)) ? lire(f) : '')), 'page gelée qui charge la feuille : ' + f));
gelees({}); ok(true, 'A3 aucune page gelée (Contrôle inventaire, Contrôle catalogue, Anomalies, Dates courtes, lecteur de code, Produits, Campagne V1) ne charge la feuille');
tue('une page gelée charge la feuille (Produits)', () => gelees({ 'NEXUS-Produits-v1.html': lire('NEXUS-Produits-v1.html') + '<link rel="stylesheet" href="nexus-entete-photo.css">' }));
tue('une page gelée charge la feuille (Contrôle catalogue)', () => gelees({ 'NEXUS-Controle-Catalogue-v1.html': '<link rel="stylesheet" href="nexus-entete-photo.css?v=1">' }));
const SUR = TOUTES.filter(f => /nx-entete--photo-sur/.test(lire(f))).sort(), PLEIN = TOUTES.filter(f => /nx-entete--photo-plein/.test(lire(f))).sort();
ok(JSON.stringify(SUR) === JSON.stringify(['NEXUS-Capital-v1.html', 'NEXUS-Journal-v1.html']) && PLEIN.length === 5 && !PLEIN.includes('NEXUS-Achats-v1.html'), 'A4 les variantes « sur » (Journal, Capital) et « plein » (Campagne et ses quatre sous-pages) ne changent pas ; Achats n\'en déclare aucune');
ok(!/ach-photo|ach-entete/.test(lire('nexus-entete-photo.css')) && !/ach-photo|ach-entete/.test(lire('nexus-entete.css')), 'A5 les feuilles partagées ne portent aucune trace de la copie privée d\'Achats');

// ---------------- B. Géométrie du DOM ----------------
// AVANT : mesuré sur origin/production (c154630a), NEXUS-Achats-v1.html avec ses styles et son markup, image 1 200, mêmes bancs, 27/12/2026.
// Pour chaque fenêtre : entete = [largeur, hauteur] ; les autres = [x, y, largeur, hauteur] relatifs à l'en-tête.
const AVANT = {"320":{"entete":[296,244],"sur":[19,113,258,13],"titre":[19,134,258,40],"station":[19,176,258,17],"signature":[19,204,258,23],"menu":[214,11,71,31]},"360":{"entete":[336,257],"sur":[19,126,298,13],"titre":[19,147,298,40],"station":[19,189,298,17],"signature":[19,218,298,23],"menu":[254,11,71,31]},"390":{"entete":[366,267],"sur":[19,136,328,13],"titre":[19,157,328,40],"station":[19,199,328,17],"signature":[19,228,328,23],"menu":[284,11,71,31]},"599":{"entete":[575,316],"sur":[19,185,537,13],"titre":[19,206,537,40],"station":[19,248,537,17],"signature":[19,276,520,23],"menu":[493,11,71,31]},"800":{"entete":[776,330],"sur":[19,185,738,13],"titre":[19,206,738,54],"station":[19,262,738,17],"signature":[19,291,520,23],"menu":[694,11,71,31]},"899":{"entete":[875,330],"sur":[19,185,837,13],"titre":[19,206,837,54],"station":[19,262,837,17],"signature":[19,291,520,23],"menu":[793,11,71,31]}};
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
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.js') ? 'text/javascript' : 'text/html'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port, base = 'http://localhost:' + port + '/';
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche B : Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  const banc = (html, bureau) => {
    const entete = html.match(/<header[^>]*id="achEntete"[^]*?<\/header>/)[0].replace(/(src|href)="(assets|NEXUS)/g, '$1="' + base + '$2').replace(/srcset="[^"]*"/, m => m.replace(/assets\//g, base + 'assets/'));
    const liens = '<link rel="stylesheet" href="' + base + 'nexus-entete.css">' + (/nexus-entete-photo\.css/.test(html) ? '<link rel="stylesheet" href="' + base + 'photo.css">' : '');
    return '<!doctype html><html lang="fr"' + (bureau ? ' class="nexus-bureau-pre"' : '') + '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + liens + '<script src="' + base + 'nexus-theme.js"></script>' + style(html) + '</head><body' + (bureau ? ' class="nexus-desktop"' : '') + '><div class="app">' + entete + '</div></body></html>';
  };
  async function mesurer(css, html, w, opt) {
    opt = opt || {}; srv.photoCss = css; const ctx = await nav.newContext({ viewport: { width: w, height: 900 } }), p = await ctx.newPage();
    await p.setContent(banc(html, opt.bureau)); await p.waitForLoadState('load');
    if (opt.theme) await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), opt.theme);
    await p.waitForTimeout(150);
    const m = await p.evaluate(() => {
      const h = document.getElementById('achEntete'), hb = h.getBoundingClientRect(), r = el => { const b = el.getBoundingClientRect(); return [Math.round(b.left - hb.left), Math.round(b.top - hb.top), Math.round(b.width), Math.round(b.height)]; };
      const q = s => h.querySelector(s), pic = q('picture'), pb = pic.getBoundingClientRect(), lum = c => { const v = c.match(/\d+/g).map(Number).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      return { entete: [Math.round(hb.width), Math.round(hb.height)], sur: r(q('.nx-surtitre')), titre: r(q('.nx-titre')), station: r(document.getElementById('achStation')), signature: r(q('.nx-signature')), menu: r(q('.menu-btn')),
        volet: Math.round(pb.width), voletH: Math.round(pb.height), defil: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        lumFond: lum(getComputedStyle(h).backgroundColor), lumTitre: lum(getComputedStyle(q('.nx-titre')).color), cadrage: getComputedStyle(h.querySelector('img')).objectPosition };
    });
    await ctx.close(); return m;
  }
  const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
  async function epreuveTelephone(css, html) {
    for (const w of [320, 360, 390, 599, 800, 899]) {
      const m = await mesurer(css, html, w);
      // Les valeurs AVANT sont des entiers mesurés sur UNE machine. Le rendu du texte (polices, arrondi des hauteurs de ligne) peut décaler une position ou une hauteur VERTICALE de 1 px d'une machine à l'autre :
      // la recette de Guardian mesure sur production même 243 px à 320 (ici 244) et un titre à 133 px (ici 134), tandis que la PR et production y sont identiques entre elles. Les abscisses et les largeurs restent exactes ;
      // les hauteurs et ordonnées admettent 1 px. Les mutants de l'épreuve (hauteur imposée, bande, marge, Menu) restent tous tués après ce réglage.
      const ref = AVANT[String(w)], mes = { entete: m.entete, sur: m.sur, titre: m.titre, station: m.station, signature: m.signature, menu: m.menu };
      for (const k of Object.keys(ref)) {
        const a = mes[k], b = ref[k], vert = k === 'entete' ? [1] : [1, 3];
        assert.strictEqual(a.length, b.length, w + ' ' + k + ' : forme');
        a.forEach((v, i) => assert.ok(vert.includes(i) ? Math.abs(v - b[i]) <= 1 : v === b[i], w + ' : ' + k + ' [' + i + '] = ' + v + ' (production ' + b[i] + (vert.includes(i) ? ', 1 px de tolérance verticale' : ', exact') + ') : en-tête, surtitre, titre, station, signature et Menu comme sur production'));
      }
    }
  }
  const voletAttendu = largeur => Math.min(900, Math.max(560, Math.round(0.55 * (largeur - 2))));
  async function epreuveLarge(css, html) {
    for (const [w, bureau, largeur] of [[1100, false, 1076], [1280, false, 1076], [1728, false, 1076], [2560, false, 1076], [1280, true, 1026], [1728, true, 1434], [2560, true, 2266]]) {
      const m = await mesurer(css, html, w, { bureau }), id = w + (bureau ? ' (vue bureau)' : '');
      assert.strictEqual(m.entete[1], 260, id + ' : en-tête de 260 px (Tempo)');
      assert.strictEqual(m.entete[0], largeur, id + ' : en-tête de ' + largeur + ' px (colonne de la page, marges de 12 px)');
      assert.strictEqual(m.volet, voletAttendu(m.entete[0]), id + ' : volet clamp(560px, 55%, 900px)');
      assert.strictEqual(m.voletH, 258, id + ' : volet sur toute la hauteur de l\'en-tête');
      assert.ok(m.titre[1] < 70 && m.sur[1] < 40, id + ' : texte en haut (surtitre à ' + m.sur[1] + ' px, titre à ' + m.titre[1] + ' px)');
      assert.ok(!m.defil, id + ' : aucun débordement horizontal');
    }
  }
  await epreuveTelephone(PHOTO, PAGE);
  ok(true, 'B1 téléphone identique à production à 320, 360, 390, 599, 800 et 899 px (en-tête, surtitre, titre, station, signature, Menu : abscisses et largeurs exactes, hauteurs et ordonnées à 1 px)');
  await epreuveLarge(PHOTO, PAGE);
  ok(true, 'B2 grand écran à 1 100, 1 280, 1 728 et 2 560 px, et en vue bureau (barre latérale) à 1 280, 1 728 et 2 560 px : en-tête 260 px, volet clamp(560, 55 %, 900), texte en haut, aucun débordement');
  // Seuil : la page a 12 px de marge et l'en-tête 1 px de bordure : contenu = fenêtre moins 26 px ; 900 px de contenu = 926 px de fenêtre. 900 à 925 px de fenêtre restent en bande (fenêtre acceptée par Guardian).
  async function epreuveSeuil(css, html) { const a = await mesurer(css, html, 925), b = await mesurer(css, html, 926);
    assert.ok(a.entete[1] > 260 && b.entete[1] === 260, 'seuil : 925 px de fenêtre (899 px de contenu d\'en-tête) en bande, 926 px (900 px) en volet (' + a.entete[1] + ' puis ' + b.entete[1] + ')'); }
  await epreuveSeuil(PHOTO, PAGE);
  ok(true, 'B3 seuil : le volet commence à 926 px de fenêtre (900 px de contenu d\'en-tête) ; la fenêtre de 900 à 925 px reste en bande, comme décidé');
  // Thème : l'en-tête suit le thème (Jour clair avec texte sombre, Nuit sombre avec texte clair) ; cadrage 100% 50% au volet, 0% 50% en bande (comme avant).
  for (const w of [390, 1280]) {
    const j = await mesurer(PHOTO, PAGE, w, { theme: 'jour' }), nu = await mesurer(PHOTO, PAGE, w, { theme: 'sombre' });
    assert.ok(j.lumFond > 0.8 && j.lumTitre < 0.2, w + ' : Jour, fond clair et titre sombre (fond ' + j.lumFond.toFixed(2) + ', titre ' + j.lumTitre.toFixed(2) + ')');
    assert.ok(nu.lumFond < 0.2 && nu.lumTitre > 0.6, w + ' : Nuit, fond sombre et titre clair (fond ' + nu.lumFond.toFixed(2) + ', titre ' + nu.lumTitre.toFixed(2) + ')');
  }
  ok(true, 'B4 Jour : l\'en-tête suit le thème (fond clair, titre sombre) à 390 et 1 280 px ; Nuit : fond sombre, titre clair (couleurs du composant)');
  { const e = await mesurer(PHOTO, PAGE, 1280), s = await mesurer(PHOTO, PAGE, 390);
    assert.strictEqual(e.cadrage, '100% 50%', 'cadrage au volet : 100% 50%'); assert.strictEqual(s.cadrage, '0% 50%', 'cadrage en bande : 0% 50% (production)'); }
  ok(true, 'B5 cadrage : 100% 50% au volet (--nx-photo-cadrage), 0% 50% en bande comme sur production');
  // Mutants géométriques.
  const dec = muter(PAGE, ' nx-entete--photo" id="achEntete"', '" id="achEntete"');
  await tueA('téléphone : variante non déclarée', () => epreuveTelephone(PHOTO, dec));
  await tueA('grand écran : variante non déclarée', () => epreuveLarge(PHOTO, dec));
  await tueA('téléphone : règle de hauteur par page qui s\'ajoute', () => epreuveTelephone(PHOTO, muter(PAGE, '  /* Onglets */', '  #achEntete{min-height:300px;}\n  /* Onglets */')));
  await tueA('grand écran : règle de hauteur par page qui s\'ajoute', () => epreuveLarge(PHOTO, muter(PAGE, '  /* Onglets */', '  #achEntete{min-height:320px;}\n  /* Onglets */')));
  await tueA('téléphone : marge du texte différente', () => epreuveTelephone(muter(PHOTO, '.nx-entete--photo > .nx-corps{--nx-ph-t:var(--h-texte); --nx-ph-m:var(--h-mid); --nx-ph-c:var(--h-cyan); min-width:0; padding:14px 18px 16px;}', '.nx-entete--photo > .nx-corps{--nx-ph-t:var(--h-texte); --nx-ph-m:var(--h-mid); --nx-ph-c:var(--h-cyan); min-width:0; padding:10px 18px 16px;}'), PAGE));
  await tueA('téléphone : bande plus haute', () => epreuveTelephone(muter(PHOTO, 'aspect-ratio:3 / 1; max-height:170px; background:var(--nx-photo-fond);}', 'aspect-ratio:3 / 1; max-height:120px; background:var(--nx-photo-fond);}'), PAGE));
  await tueA('téléphone : Menu hors de sa position', () => epreuveTelephone(muter(PHOTO, 'position:absolute; top:10px; right:10px; z-index:2; margin:0; color:var(--nx-photo-texte);', 'position:absolute; top:60px; right:10px; z-index:2; margin:0; color:var(--nx-photo-texte);'), PAGE));
  await tueA('seuil différent (1 000 px)', () => epreuveSeuil(muter(PHOTO, '@container (min-width:900px){', '@container (min-width:1000px){'), PAGE));
  await tueA('seuil différent (800 px)', () => epreuveSeuil(muter(PHOTO, '@container (min-width:900px){', '@container (min-width:800px){'), PAGE));
  await tueA('grand écran : plancher de 260 px perdu', () => epreuveLarge(muter(PHOTO, '.nx-photo:not(:empty) + .nx-corps{min-height:258px;}', '.nx-photo:not(:empty) + .nx-corps{min-height:200px;}'), PAGE));
  await tueA('grand écran : volet de largeur différente', () => epreuveLarge(muter(PHOTO, 'width:clamp(560px, 55%, 900px);', 'width:clamp(560px, 40%, 900px);'), PAGE));
  await tueA('grand écran : texte calé en bas', () => epreuveLarge(muter(PHOTO, '.nx-entete--photo > .nx-corps{box-sizing:border-box; max-width:min(45%, 600px); padding:28px 28px 22px;}', '.nx-entete--photo > .nx-corps{box-sizing:border-box; max-width:min(45%, 600px); padding:150px 28px 22px;}'), PAGE));
  await tueA('Jour : en-tête resté sombre (copie privée)', async () => { const m = await mesurer(PHOTO, muter(PAGE, '  /* Onglets */', '  #achEntete.nx-entete{background:#0D202E;} #achEntete .nx-titre{color:#EDF1F5;}\n  /* Onglets */'), 390, { theme: 'jour' }); assert.ok(m.lumFond > 0.8 && m.lumTitre < 0.2, 'jour clair'); });
  await tueA('cadrage au centre', async () => { const m = await mesurer(PHOTO, muter(PAGE, '--nx-photo-cadrage:100% 50%;', '--nx-photo-cadrage:50% 50%;'), 1280); assert.strictEqual(m.cadrage, '100% 50%'); });
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
