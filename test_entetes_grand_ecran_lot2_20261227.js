// ENTETES-GRAND-ECRAN, lot de code 2 (27/12/2026, GO du gérant relayé par Guardian, commentaire 8135535746 de #409) : Campagne et ses quatre sous-pages (Ventes, Achats, Objectifs, Livraison).
// Elles passent à la feuille partagée nexus-entete-photo.css : volet de Tempo dès 900 px d'en-tête, 260 px de haut, texte en haut ; sous 900 px, la disposition d'AVANT est conservée par la variante
// du composant « nx-entete--photo-plein » (photo pleine, voile dégradé, texte en pied, plancher de 190 px, 210 px en fenêtre étroite), DÉCLARÉE par la classe de l'en-tête : aucune règle de bannière par page.
// Règle 12.10 du référentiel : chaque épreuve a au moins un mutant.
//  A. LECTURE (toujours exécutée) : règles de la variante, pages (markup, feuilles, absence de règle de bannière propre), pages qui déclarent la variante, pages gelées.
//  B. GÉOMÉTRIE DU DOM (Chromium sans tête via Playwright) : pour CHAQUE page Campagne, avec ses vraies feuilles et son vrai markup : à 390, 1 100, 1 280, 1 728 et 2 560 px (hauteur de l'en-tête,
//     largeur du volet, titre en haut, aucun débordement) ; et, de 320 à 899 px, les valeurs de PRODUCTION (mesurées le 27/12/2026 sur origin/production avec le même banc : hauteur de l'en-tête
//     et rectangles du surtitre, du titre, du sous-titre et du bouton Menu) comparées à la tête.
// Aucune photo de station, aucun nom réel : textes du lexique de la page (nexus-vocabulaire.js, campagne).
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
const PAGES = [['campagne', 'NEXUS-Campagne-v2.html'], ['ventes', 'NEXUS-Campagne-v2-Ventes.html'], ['achats', 'NEXUS-Campagne-v2-Achats.html'], ['objectifs', 'NEXUS-Campagne-v2-Objectifs.html'], ['livraison', 'NEXUS-Campagne-v2-Livraison.html']];
const SRC = Object.fromEntries(PAGES.map(([k, f]) => [k, lire(f)]));

// ---------------- A. Lecture des règles ----------------
const blocPlein = css => { const s = sansComm(css), i = s.indexOf('.nx-entete--photo-plein .nx-photo{'); return i < 0 ? '' : s.slice(Math.max(0, s.lastIndexOf('@container', i))); };
function reglePlein(css) {
  const B = blocPlein(css);
  assert.ok(/^@container \(max-width:899px\)\{/.test(B), 'plein : sous 900 px de conteneur');
  assert.ok(/\.nx-photo\{position:absolute; top:0; right:0; bottom:0; left:0; z-index:0; width:auto; aspect-ratio:auto; max-height:none;\}/.test(B), 'plein : la photo remplit tout le cadre (production : img absolute inset 0)');
  assert.ok(/\.nx-photo img\{object-position:var\(--nx-photo-cadrage, 50% 50%\);\}/.test(B), 'plein : cadrage par --nx-photo-cadrage (production : --banniere-cadrage)');
  assert.ok(/\.nx-corps\{[^}]*position:relative; z-index:1; box-sizing:border-box; width:100%; min-height:188px; padding:18px; display:flex; flex-direction:column; justify-content:flex-end;\}/.test(B), 'plein : texte EN PIED, marge 18 px, plancher 188 px + 2 de bordure = 190 px (production : .header min-height:190px, .header-texte padding:18px)');
  assert.ok(/\.nx-surtitre\{display:block; font:400 11px\/normal [^;]*; letter-spacing:\.12em; text-transform:uppercase; margin:0;\}/.test(B), 'plein : surtitre 11 px, majuscules, espacement .12em (.eyebrow)');
  assert.ok(/\.nx-titre\{font:600 26px\/normal [^;]*; letter-spacing:normal; margin:4px 0 0;\}/.test(B), 'plein : titre 600 26 px, marge haute 4 px (.title)');
  assert.ok(/\.nx-signature\{font:400 14px\/normal [^;]*; color:var\(--nx-ph-m\); max-width:none; margin:4px 0 0;\}/.test(B), 'plein : sous-titre 14 px, marge haute 4 px (.subtitle)');
  assert.ok(/--nx-ph-t:var\(--nx-photo-texte\); --nx-ph-m:var\(--nx-photo-texte-mid\); --nx-ph-c:var\(--nx-photo-oeil\);/.test(B), 'plein : textes clairs posés sur la photo, en Jour comme en Nuit (#EDF1F5, #C9D3DC, #7FE9F0)');
  assert.ok(/\.nx-photo::after\{content:""; position:absolute; top:0; right:0; bottom:0; left:0; background:linear-gradient\(0deg, color-mix\(in srgb, var\(--nx-photo-voile\) 86%, transparent\) 0%, color-mix\(in srgb, var\(--nx-photo-voile\) 55%, transparent\) 45%, color-mix\(in srgb, var\(--nx-photo-voile\) 15%, transparent\) 100%\);\}/.test(B), 'plein : voile Nuit .86 / .55 / .15 (production : .header::after)');
  assert.ok(/data-theme="jour"\] \.nx-entete--photo-plein \.nx-photo::after\{background:linear-gradient\(0deg, color-mix\(in srgb, var\(--nx-photo-voile\) 78%[^;]*45%[^;]*8%/.test(B), 'plein : voile Jour .78 / .45 / .08');
  assert.ok(/@container \(max-width:565px\)\{\s*\.nx-entete--photo-plein > \.nx-corps\{min-height:208px;\}/.test(B) && /94%[^;]*82%[^;]*50%/.test(B), 'plein : fenêtre étroite (<= 599 px, soit 565 px de contenu) : plancher 210 px et voile .94 / .82 / .5');
  assert.ok(/> \.menu-btn\{top:12px; left:12px; right:auto;/.test(B), 'plein : bouton Menu en haut à gauche à 12 px (production : .menu-btn top:12px; left:12px)');
  assert.ok(/:root\{[^}]*--nx-photo-voile:#07131E; --nx-photo-oeil:#7FE9F0;\}/.test(PHOTO) || /--nx-photo-voile:#07131E; --nx-photo-oeil:#7FE9F0;/.test(css), 'plein : jetons de couleur dans le bloc :root');
  assert.ok(!/@media/.test(sansComm(css)), 'disposition choisie par @container, jamais par @media de fenêtre');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(sansComm(css).replace(/:root\{[^}]*\}/g, '')), 'aucune couleur en dur hors du bloc de jetons :root');
}
reglePlein(PHOTO); ok(true, 'A0 variante « plein » : valeurs d\'avant le lot sous 900 px');
tue('plein : texte calé en haut', () => reglePlein(muter(PHOTO, 'display:flex; flex-direction:column; justify-content:flex-end;}', 'display:flex; flex-direction:column; justify-content:flex-start;}')));
tue('plein : plancher de téléphone différent', () => reglePlein(muter(PHOTO, 'min-height:188px;', 'min-height:170px;')));
tue('plein : plancher de fenêtre étroite perdu', () => reglePlein(muter(PHOTO, 'min-height:208px;', 'min-height:188px;')));
tue('plein : photo en bande 3:1', () => reglePlein(muter(PHOTO, 'z-index:0; width:auto; aspect-ratio:auto; max-height:none;}', 'z-index:0; width:100%; aspect-ratio:3 / 1; max-height:170px;}')));
tue('plein : voile supprimé', () => reglePlein(muter(PHOTO, '.nx-entete--photo-plein .nx-photo::after{content:"";', '.nx-entete--photo-plein .nx-photo::before{content:"";')));
tue('plein : titre en 52 px', () => reglePlein(muter(PHOTO, 'font:600 26px/normal', 'font:600 52px/normal')));
tue('plein : cadrage perdu', () => reglePlein(muter(PHOTO, '.nx-photo img{object-position:var(--nx-photo-cadrage, 50% 50%);}\n  .nx-entete--photo-plein .nx-photo::after', '.nx-photo img{object-position:0% 50%;}\n  .nx-entete--photo-plein .nx-photo::after')));
tue('plein : bouton Menu à droite', () => reglePlein(muter(PHOTO, '> .menu-btn{top:12px; left:12px; right:auto;', '> .menu-btn{top:10px; right:10px;')));
tue('plein : couleur en dur dans la feuille', () => reglePlein(muter(PHOTO, 'color:var(--nx-ph-m); max-width:none; margin:4px 0 0;', 'color:#C9D3DC; max-width:none; margin:4px 0 0;')));
tue('plein : @media de fenêtre', () => reglePlein(PHOTO + '\n@media (max-width:599px){.nx-entete--photo-plein{min-height:210px;}}'));

// Pages : markup, feuilles, absence de règle de bannière propre.
const ENTETE_HTML = /<header class="nx-entete nx-entete--grand nx-entete--photo nx-entete--photo-plein" id="entete">\s*<div class="nx-photo" aria-hidden="true"><img src="assets\/campagne\/campagne-entete-1200\.webp"\s*srcset="assets\/campagne\/campagne-entete-800\.webp 800w, assets\/campagne\/campagne-entete-1200\.webp 1200w, assets\/campagne\/campagne-entete-1600\.webp 1600w"\s*sizes="\(min-width:1100px\) 1100px, 100vw" width="1600" height="533" alt=""><\/div>\s*<div class="nx-corps">\s*<p class="nx-surtitre" id="hEyebrow"><\/p>\s*<h1 class="nx-titre" id="hTitre"><\/h1>\s*<p class="nx-signature" id="hSous"><\/p>\s*<\/div>\s*<a href="NEXUS-App-v1\.html" class="menu-btn" id="lienMenu"><\/a>\s*<\/header>/;
function page(nom, h) {
  const css = style(h);
  assert.ok(ENTETE_HTML.test(h), nom + ' : en-tête du composant partagé, variante « plein » DÉCLARÉE, images 800/1200/1600 conservées, ids lus par la page conservés (hEyebrow, hTitre, hSous, lienMenu)');
  assert.ok(/<link rel="stylesheet" href="nexus-entete\.css\?v=[^"]+">\s*<link rel="stylesheet" href="nexus-entete-photo\.css\?v=[^"]+">/.test(h), nom + ' : feuilles partagées chargées, dans l\'ordre');
  assert.ok(/family=Manrope:wght@500/.test(h), nom + ' : Manrope 500 chargée (titre large du composant)');
  assert.ok(!/\.header\b|img\.entete|header-texte|\.eyebrow\{|\.title\{|\.subtitle\{|--banniere-cadrage|\.nx-photo|\.nx-corps/.test(css), nom + ' : aucune règle de bannière propre à la page');
  assert.ok(/--nx-photo-cadrage:70% 50%;/.test(css), nom + ' : cadrage de la photo déclaré par la variable du composant (valeur de production : 70% 50%)');
  assert.ok(/#entete\{border-radius:14px; border-color:var\(--t-line\);\}/.test(css), nom + ' : seul le cadre de la page reste (arrondi de 14 px et filet de la page)');
  assert.ok(!/\.menu-btn\{[^}]*\b(position|top|left):/.test(css), nom + ' : le positionnement du bouton Menu est porté par le composant');
}
for (const [k, f] of PAGES) { page(f, SRC[k]); ok(true, 'A1 ' + f + ' : en-tête de la feuille partagée'); }
const [JC, JV, JA, JO, JL] = PAGES.map(([k]) => SRC[k]);
tue('variante non déclarée (Campagne)', () => page('Campagne', muter(JC, ' nx-entete--photo-plein" id="entete"', '" id="entete"')));
tue('variante non déclarée (Livraison)', () => page('Livraison', muter(JL, ' nx-entete--photo-plein" id="entete"', '" id="entete"')));
tue('règle de bannière par page réintroduite (Ventes)', () => page('Ventes', muter(JV, '#entete{border-radius:14px;', '.header img.entete{object-fit:cover}\n#entete{border-radius:14px;')));
tue('règle de hauteur par page réintroduite (Achats)', () => page('Achats', muter(JA, '#entete{border-radius:14px;', '.header{min-height:210px}\n#entete{border-radius:14px;')));
tue('--banniere-cadrage restaurée (Objectifs)', () => page('Objectifs', muter(JO, '--nx-photo-cadrage:70% 50%;', '--banniere-cadrage:70% 50%;')));
tue('feuille photo non chargée (Campagne)', () => page('Campagne', muter(JC, '<link rel="stylesheet" href="nexus-entete-photo.css?v=', '<link rel="x" href="nexus-entete-photo.css?v=')));
tue('image conservée : une taille retirée du srcset', () => page('Ventes', muter(JV, ', assets/campagne/campagne-entete-1600.webp 1600w', '')));
tue('position du Menu remise dans la page', () => page('Achats', muter(JA, '.menu-btn{text-decoration:none;', '.menu-btn{position:absolute; top:12px; left:12px; text-decoration:none;')));

// Pages qui déclarent la variante / chargent la feuille ; pages gelées.
const TOUTES = fs.readdirSync(D).filter(f => /\.html$/.test(f));
const PLEIN = TOUTES.filter(f => /nx-entete--photo-plein/.test(lire(f))).sort();
ok(JSON.stringify(PLEIN) === JSON.stringify(PAGES.map(p => p[1]).sort()), 'A2 pages qui déclarent la variante « plein » : Campagne et ses quatre sous-pages (' + PLEIN.join(', ') + ')');
const SUR = TOUTES.filter(f => /nx-entete--photo-sur/.test(lire(f))).sort();
ok(JSON.stringify(SUR) === JSON.stringify(['NEXUS-Capital-v1.html', 'NEXUS-Journal-v1.html']), 'A3 la variante « sur » reste à Journal et Capital seuls');
const CHARGENT = TOUTES.filter(f => /nexus-entete-photo\.css/.test(lire(f))).sort();
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js', 'NEXUS-Produits-v1.html', 'NEXUS-Campagne-v1.html'];
ok(CHARGENT.length === 10 && GELEES.every(f => !CHARGENT.includes(f)) && GELEES.every(f => !/nexus-entete-photo/.test(fs.existsSync(path.join(D, f)) ? lire(f) : '')), 'A4 dix pages chargent la feuille (Achats depuis le lot 3 du 27/12/2026), aucune page gelée ni Produits ou Campagne V1 ne la référence');
tue('une page gelée charge la feuille', () => assert.ok(GELEES.every(f => !/nexus-entete-photo/.test(f === 'NEXUS-Dates-Courtes-v1.html' ? lire(f) + 'nexus-entete-photo.css' : (fs.existsSync(path.join(D, f)) ? lire(f) : '')))));
tue('Mise en route déclare la variante « plein »', () => assert.ok(!/nx-entete--photo-plein/.test(muter(lire('NEXUS-Mise-En-Route-v1.html'), 'nx-entete--grand nx-entete--photo"', 'nx-entete--grand nx-entete--photo nx-entete--photo-plein"'))));
ok(!/nx-entete--photo-plein/.test(lire('NEXUS-Mise-En-Route-v1.html')) && !/nx-entete--photo-plein/.test(lire('NEXUS-Parametres-Station-v1.html')), 'A5 Mise en route et Paramètres Station ne déclarent pas la variante (bande puis texte, inchangés)');

// ---------------- B. Géométrie du DOM ----------------
// AVANT : mesuré sur origin/production (9b3ee962), pages NEXUS-Campagne-v2*.html avec leurs styles et leur markup, image 1 600, mêmes bancs, 27/12/2026.
// Pour chaque fenêtre : entete = [largeur, hauteur] ; sur, titre, sous, menu = [x, y, largeur, hauteur] relatifs à l'en-tête.
const AVANT = {"campagne":{"320":{"entete":[288,210],"sur":[19,123,250,13],"titre":[19,140,250,30],"sous":[19,174,250,17],"menu":[13,13,73,44]},"360":{"entete":[328,210],"sur":[19,123,290,13],"titre":[19,140,290,30],"sous":[19,174,290,17],"menu":[13,13,73,44]},"390":{"entete":[358,210],"sur":[19,123,320,13],"titre":[19,140,320,30],"sous":[19,174,320,17],"menu":[13,13,73,44]},"599":{"entete":[567,210],"sur":[19,123,529,13],"titre":[19,140,529,30],"sous":[19,174,529,17],"menu":[13,13,73,44]},"800":{"entete":[768,190],"sur":[19,103,730,13],"titre":[19,120,730,30],"sous":[19,154,730,17],"menu":[13,13,73,44]},"899":{"entete":[867,190],"sur":[19,103,829,13],"titre":[19,120,829,30],"sous":[19,154,829,17],"menu":[13,13,73,44]}},"ventes":{"320":{"entete":[288,210],"sur":[19,76,250,13],"titre":[19,93,250,60],"sous":[19,157,250,34],"menu":[13,13,73,44]},"360":{"entete":[328,210],"sur":[19,106,290,13],"titre":[19,123,290,30],"sous":[19,157,290,34],"menu":[13,13,73,44]},"390":{"entete":[358,210],"sur":[19,106,320,13],"titre":[19,123,320,30],"sous":[19,157,320,34],"menu":[13,13,73,44]},"599":{"entete":[567,210],"sur":[19,123,529,13],"titre":[19,140,529,30],"sous":[19,174,529,17],"menu":[13,13,73,44]},"800":{"entete":[768,190],"sur":[19,103,730,13],"titre":[19,120,730,30],"sous":[19,154,730,17],"menu":[13,13,73,44]},"899":{"entete":[867,190],"sur":[19,103,829,13],"titre":[19,120,829,30],"sous":[19,154,829,17],"menu":[13,13,73,44]}},"achats":{"320":{"entete":[288,210],"sur":[19,59,250,13],"titre":[19,76,250,60],"sous":[19,140,250,51],"menu":[13,13,73,44]},"360":{"entete":[328,210],"sur":[19,59,290,13],"titre":[19,76,290,60],"sous":[19,140,290,51],"menu":[13,13,73,44]},"390":{"entete":[358,210],"sur":[19,89,320,13],"titre":[19,106,320,30],"sous":[19,140,320,51],"menu":[13,13,73,44]},"599":{"entete":[567,210],"sur":[19,106,529,13],"titre":[19,123,529,30],"sous":[19,157,529,34],"menu":[13,13,73,44]},"800":{"entete":[768,190],"sur":[19,103,730,13],"titre":[19,120,730,30],"sous":[19,154,730,17],"menu":[13,13,73,44]},"899":{"entete":[867,190],"sur":[19,103,829,13],"titre":[19,120,829,30],"sous":[19,154,829,17],"menu":[13,13,73,44]}},"objectifs":{"320":{"entete":[288,210],"sur":[19,76,250,13],"titre":[19,93,250,60],"sous":[19,157,250,34],"menu":[13,13,73,44]},"360":{"entete":[328,210],"sur":[19,106,290,13],"titre":[19,123,290,30],"sous":[19,157,290,34],"menu":[13,13,73,44]},"390":{"entete":[358,210],"sur":[19,106,320,13],"titre":[19,123,320,30],"sous":[19,157,320,34],"menu":[13,13,73,44]},"599":{"entete":[567,210],"sur":[19,123,529,13],"titre":[19,140,529,30],"sous":[19,174,529,17],"menu":[13,13,73,44]},"800":{"entete":[768,190],"sur":[19,103,730,13],"titre":[19,120,730,30],"sous":[19,154,730,17],"menu":[13,13,73,44]},"899":{"entete":[867,190],"sur":[19,103,829,13],"titre":[19,120,829,30],"sous":[19,154,829,17],"menu":[13,13,73,44]}},"livraison":{"320":{"entete":[288,210],"sur":[19,89,250,13],"titre":[19,106,250,30],"sous":[19,140,250,51],"menu":[13,13,73,44]},"360":{"entete":[328,210],"sur":[19,106,290,13],"titre":[19,123,290,30],"sous":[19,157,290,34],"menu":[13,13,73,44]},"390":{"entete":[358,210],"sur":[19,106,320,13],"titre":[19,123,320,30],"sous":[19,157,320,34],"menu":[13,13,73,44]},"599":{"entete":[567,210],"sur":[19,123,529,13],"titre":[19,140,529,30],"sous":[19,174,529,17],"menu":[13,13,73,44]},"800":{"entete":[768,190],"sur":[19,103,730,13],"titre":[19,120,730,30],"sous":[19,154,730,17],"menu":[13,13,73,44]},"899":{"entete":[867,190],"sur":[19,103,829,13],"titre":[19,120,829,30],"sous":[19,154,829,17],"menu":[13,13,73,44]}}};
const TEXTES = {"main":["Campagne NEXUS","Campagne NEXUS","Vos promotions, en clair"],"ventesPage":["Campagne","Actualiser mes ventes","Un fichier de ventes, une date de fin, et le suivi se met à jour."],"achatsPage":["Campagne","Mes opportunités d’achat","Ce qu’il reste à commander pour tenir la promotion, article par article. Rien n’est envoyé au fournisseur."],"objectifsPage":["Campagne","Mes objectifs de vente","Un volume à tenir par produit, calculé sur vos prix."],"livraisonPage":["Campagne","Nouvelle livraison","Ce qui est arrivé, en cartons ou en unités, et le stock théorique se met à jour."],"menu":"☰ Menu"};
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
  const port = srv.address().port, base = 'http://localhost:' + port + '/';
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche B : Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  const banc = (html, tx) => {
    const corps = html.match(/<div class="app" id="app">\s*<header[^]*?<\/header>/)[0] + '</div>';
    const rempli = corps.replace(/(id="hEyebrow"[^>]*>)(<\/(?:div|p)>)/, '$1' + tx[0] + '$2').replace(/(id="hTitre"[^>]*>)(<\/(?:div|h1)>)/, '$1' + tx[1] + '$2').replace(/(id="hSous"[^>]*>)(<\/(?:div|p)>)/, '$1' + tx[2] + '$2').replace(/(id="lienMenu"[^>]*>)<\/a>/, '$1' + tx[3] + '</a>')
      .replace(/(src|href)="(assets|nexus-)/g, '$1="' + base + '$2').replace(/srcset="[^"]*"/, m => m.replace(/assets\//g, base + 'assets/'));
    const liens = '<link rel="stylesheet" href="' + base + 'nexus-entete.css"><link rel="stylesheet" href="' + base + 'photo.css">';
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + liens + style(html) + '</head><body>' + rempli + '</body></html>';
  };
  async function mesurer(css, html, tx, w) {
    srv.photoCss = css; const ctx = await nav.newContext({ viewport: { width: w, height: 900 } }), p = await ctx.newPage();
    await p.setContent(banc(html, tx)); await p.waitForLoadState('load'); await p.waitForTimeout(120);
    const m = await p.evaluate(() => { const h = document.querySelector('header'), hb = h.getBoundingClientRect(), r = id => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left - hb.left), Math.round(b.top - hb.top), Math.round(b.width), Math.round(b.height)]; };
      const ph = h.querySelector('.nx-photo'), pb = ph.getBoundingClientRect(); return { entete: [Math.round(hb.width), Math.round(hb.height)], sur: r('hEyebrow'), titre: r('hTitre'), sous: r('hSous'), menu: r('lienMenu'), volet: Math.round(pb.width), voletH: Math.round(pb.height), defil: document.documentElement.scrollWidth > document.documentElement.clientWidth || h.scrollWidth > h.clientWidth + 1 }; });
    await ctx.close(); return m;
  }
  const CLE = { campagne: 'main', ventes: 'ventesPage', achats: 'achatsPage', objectifs: 'objectifsPage', livraison: 'livraisonPage' };
  const txDe = k => TEXTES[CLE[k]].concat([TEXTES.menu]);
  const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
  async function epreuveTelephone(css, pages) {
    for (const [k, html] of pages) for (const w of [320, 360, 390, 599, 800, 899]) {
      const a = AVANT[k][String(w)], m = await mesurer(css, html, txDe(k), w);
      eq({ entete: m.entete, sur: m.sur, titre: m.titre, sous: m.sous, menu: m.menu }, a, k + ' ' + w + ' : en-tête, surtitre, titre, sous-titre et Menu comme sur production');
    }
  }
  async function epreuveLarge(css, pages) {
    for (const [k, html] of pages) for (const w of [1100, 1280, 1728, 2560]) {
      const m = await mesurer(css, html, txDe(k), w);
      assert.strictEqual(m.entete[1], 260, k + ' ' + w + ' : en-tête de 260 px (Tempo)');
      assert.strictEqual(m.entete[0], 1068, k + ' ' + w + ' : en-tête de 1 068 px (page de 1 100 px, marges de 16 px)');
      assert.strictEqual(m.volet, Math.min(900, Math.max(560, Math.round(0.55 * (m.entete[0] - 2)))), k + ' ' + w + ' : volet clamp(560px, 55%, 900px)');
      assert.strictEqual(m.voletH, 258, k + ' ' + w + ' : volet sur toute la hauteur de l\'en-tête');
      assert.ok(m.titre[1] < 70 && m.sur[1] < 40, k + ' ' + w + ' : texte en haut (surtitre à ' + m.sur[1] + ' px, titre à ' + m.titre[1] + ' px)');
      assert.ok(!m.defil, k + ' ' + w + ' : aucun débordement horizontal');
    }
  }
  await epreuveTelephone(PHOTO, PAGES.map(([k]) => [k, SRC[k]]));
  ok(true, 'B1 téléphone des CINQ pages Campagne identique à production à 320, 360, 390, 599, 800 et 899 px (en-tête 210 jusqu\'à 599 px, 190 au-delà ; titre, surtitre, sous-titre, Menu)');
  await epreuveLarge(PHOTO, PAGES.map(([k]) => [k, SRC[k]]));
  ok(true, 'B2 grand écran des CINQ pages à 1 100, 1 280, 1 728 et 2 560 px : en-tête 260 px, volet clamp(560, 55 %, 900), texte en haut, aucun débordement');
  // 390 px : mêmes valeurs d'avant, déjà couvertes en B1 ; les largeurs de fenêtre 933 et 934 donnent 899 et 900 px de contenu d'en-tête (seuil du volet).
  for (const [k] of PAGES.slice(0, 2)) {
    const a = await mesurer(PHOTO, SRC[k], txDe(k), 933), b = await mesurer(PHOTO, SRC[k], txDe(k), 934);
    assert.ok(a.entete[1] === 190 && b.entete[1] === 260, k + ' : 933 px de fenêtre = 899 px de contenu : disposition d\'avant (190) ; 934 px = 900 px : volet (260)');
  }
  ok(true, 'B3 seuil : 899 px de contenu d\'en-tête (fenêtre 933) en disposition d\'avant, 900 px (fenêtre 934) en volet');
  // Mutants géométriques.
  const dec = html => muter(html, ' nx-entete--photo-plein" id="entete"', '" id="entete"');
  await tueA('téléphone : variante non déclarée (Campagne)', () => epreuveTelephone(PHOTO, [['campagne', dec(SRC.campagne)]]));
  await tueA('téléphone : variante non déclarée (Livraison)', () => epreuveTelephone(PHOTO, [['livraison', dec(SRC.livraison)]]));
  await tueA('téléphone : plancher de hauteur différent', () => epreuveTelephone(muter(PHOTO, 'min-height:188px;', 'min-height:150px;'), [['ventes', SRC.ventes]]));
  await tueA('téléphone : plancher de fenêtre étroite perdu', () => epreuveTelephone(muter(PHOTO, 'min-height:208px;', 'min-height:188px;'), [['achats', SRC.achats]]));
  await tueA('téléphone : texte hors de sa position (calé en haut)', () => epreuveTelephone(muter(PHOTO, 'display:flex; flex-direction:column; justify-content:flex-end;}', 'display:flex; flex-direction:column; justify-content:flex-start;}'), [['objectifs', SRC.objectifs]]));
  await tueA('téléphone : marge du texte différente', () => epreuveTelephone(muter(PHOTO, 'min-height:188px; padding:18px;', 'min-height:188px; padding:14px;'), [['campagne', SRC.campagne]]));
  await tueA('téléphone : bouton Menu à droite', () => epreuveTelephone(muter(PHOTO, '> .menu-btn{top:12px; left:12px; right:auto;', '> .menu-btn{top:10px; right:10px;'), [['livraison', SRC.livraison]]));
  await tueA('téléphone : règle de hauteur par page qui s\'ajoute', () => epreuveTelephone(PHOTO, [['ventes', muter(SRC.ventes, '#entete{border-radius:14px;', '#entete{min-height:240px;')]]));
  await tueA('grand écran : en-tête qui ne déclare plus le composant photo', () => epreuveLarge(PHOTO, [['campagne', muter(SRC.campagne, 'nx-entete--grand nx-entete--photo nx-entete--photo-plein', 'nx-entete--grand')]]));
  await tueA('grand écran : plancher de 260 px perdu', () => epreuveLarge(muter(PHOTO, '.nx-photo:not(:empty) + .nx-corps{min-height:258px;}', '.nx-photo:not(:empty) + .nx-corps{min-height:200px;}'), [['achats', SRC.achats]]));
  await tueA('grand écran : volet de largeur différente', () => epreuveLarge(muter(PHOTO, 'width:clamp(560px, 55%, 900px);', 'width:clamp(560px, 40%, 900px);'), [['objectifs', SRC.objectifs]]));
  await tueA('grand écran : texte calé en bas', () => epreuveLarge(muter(PHOTO, '.nx-entete--photo > .nx-corps{box-sizing:border-box; max-width:min(45%, 600px); padding:28px 28px 22px;}', '.nx-entete--photo > .nx-corps{box-sizing:border-box; max-width:min(45%, 600px); padding:150px 28px 22px;}'), [['livraison', SRC.livraison]]));
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
