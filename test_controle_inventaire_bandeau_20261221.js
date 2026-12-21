// CONTROLE-INVENTAIRE-BANDEAU (21/12/2026) : l'en-tête de l'écran Contrôle inventaire (NEXUS-Inventaire-Manager-v1.html) porte le bandeau fourni par le gérant
// (assets/controle/controle-banniere-{jour,nuit}-{800,1200,1600}.webp, ratio 3:1) à la place de inventaire-banniere-claire / -sombre.
// Règles : NEXUS-REFERENTIEL-CONCEPTION v1.3 (icônes et images : fichiers du dépôt, jamais recréés ; Jour et Nuit ; lot de présentation : rien d'autre ne bouge).
// Mécanisme de thème inchangé : NexusBanniereStation.html(..., { photos: { jour, nuit } }) pose l'image du thème actif (data-theme) et nexus-banniere-station.js la remplace au changement de thème.
// Chaque règle a ses mutants : une copie modifiée de la source qui doit faire échouer l'épreuve.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const PAGE = 'NEXUS-Inventaire-Manager-v1.html';
const SRC = { page: lire(PAGE), module: lire('nexus-banniere-station.js') };
const LARGEURS = [800, 1200, 1600];
const NOUVEAUX = ['jour', 'nuit'].map((t) => LARGEURS.map((w) => 'assets/controle/controle-banniere-' + t + '-' + w + '.webp'));
const ANCIENS = ['assets/inventaire/inventaire-banniere-claire.webp', 'assets/inventaire/inventaire-banniere-sombre.webp'];
const existe = (f) => fs.existsSync(path.join(__dirname, f));
// Dimensions d'un WebP « VP8 » (avec perte) : largeur et hauteur sur 14 bits à l'octet 26 et 28.
function dimensions(f) { const b = fs.readFileSync(path.join(__dirname, f)); assert.strictEqual(b.toString('latin1', 0, 4), 'RIFF'); assert.strictEqual(b.toString('latin1', 8, 12), 'WEBP'); assert.strictEqual(b.toString('latin1', 12, 16), 'VP8 ');
  return { l: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, octets: b.length }; }
// L'appel de la page, évalué tel qu'il est écrit, avec le module et un thème simulé.
function bandeauRendu(S, theme) {
  const m = /NexusBanniereStation\.html\(siteId, \{apercu: NexusBanniereStation\.apercuDemande\(\), photos: (\{[^}]*\}), alt: '([^']*)'\}\)/.exec(S.page); assert.ok(m, 'appel du bandeau introuvable');
  const ctx = { document: { documentElement: { getAttribute: (k) => (k === 'data-theme' ? theme : null) } }, window: {}, location: { search: '' } }; vm.createContext(ctx);
  const N = vm.runInContext(S.module + '\n;NexusBanniereStation', ctx); const photos = vm.runInContext('(' + m[1] + ')', ctx);
  return { photos, html: N.html('nexus-station-test', { apercu: true, photos, alt: m[2] }) };
}
function epreuves(S) {
  const E = []; const ep = (n, f) => E.push([n, f]);
  ep('B1 l\'en-tête référence les nouveaux fichiers Jour et Nuit (1600) ; aucune référence à l\'ancien bandeau dans l\'écran', () => {
    const { photos } = bandeauRendu(S, 'nuit');
    assert.strictEqual(photos.jour, 'assets/controle/controle-banniere-jour-1600.webp'); assert.strictEqual(photos.nuit, 'assets/controle/controle-banniere-nuit-1600.webp');
    assert.ok(!/inventaire-banniere/.test(S.page), 'ancien bandeau encore référencé');
    assert.strictEqual((S.page.match(/NexusBanniereStation\.html\(/g) || []).length, 1, 'un seul appel de bandeau'); });
  ep('B2 les six fichiers du gérant existent, en WebP 3:1 (800×267, 1200×400, 1600×533) ; l\'image référencée est celle de la largeur de l\'attribut width (1600)', () => {
    NOUVEAUX.forEach((liste) => liste.forEach((f, i) => { assert.ok(existe(f), 'fichier absent : ' + f); const d = dimensions(f); assert.strictEqual(d.l, LARGEURS[i], f); assert.ok(Math.abs(d.l / d.h - 3) < 0.02, 'ratio 3:1 : ' + f + ' ' + d.l + '×' + d.h); }));
    const { photos } = bandeauRendu(S, 'jour'); [photos.jour, photos.nuit].forEach((f) => { assert.ok(existe(f), 'référencé mais absent : ' + f); assert.strictEqual(dimensions(f).l, 1600, f); }); });
  ep('B3 thème : Jour pose l\'image jour, Nuit pose l\'image nuit (mécanisme de nexus-banniere-station.js), et les deux sont portées pour le changement de thème', () => {
    const j = bandeauRendu(S, 'jour').html, n = bandeauRendu(S, 'nuit').html;
    assert.ok(j.includes('src="assets/controle/controle-banniere-jour-1600.webp"'), 'Jour : image jour'); assert.ok(n.includes('src="assets/controle/controle-banniere-nuit-1600.webp"'), 'Nuit : image nuit');
    [j, n].forEach((h) => { assert.ok(h.includes('data-photo-jour="assets/controle/controle-banniere-jour-1600.webp"') && h.includes('data-photo-nuit="assets/controle/controle-banniere-nuit-1600.webp"')); assert.ok(/width="1600" height="533"/.test(h), 'ratio 3:1 du gabarit'); }); });
  ep('B4 les anciens fichiers restent dans le dépôt (non supprimés)', () => { ANCIENS.forEach((f) => { assert.ok(existe(f), f); assert.ok(fs.statSync(path.join(__dirname, f)).size > 10000, f); }); });
  ep('B5 le bandeau nouveau est plus léger que l\'ancien à largeur égale (1600) : poids relevé, pas de régression de chargement', () => {
    const nouveau = ['jour', 'nuit'].map((t) => dimensions('assets/controle/controle-banniere-' + t + '-1600.webp').octets), ancien = ANCIENS.map((f) => fs.statSync(path.join(__dirname, f)).size);
    assert.ok(nouveau[0] <= ancien[0] && nouveau[1] <= ancien[1], 'poids : ' + nouveau + ' contre ' + ancien); });
  ep('B6 cadrage : à gauche (0% 58%) sur téléphone seulement ; la vue bureau garde 85% 58% ; le composant partagé n\'est pas touché', () => {
    const base = /\n  \.header\{--banniere-cadrage:(\d+% \d+%)\}/.exec(S.page), tel = /\n  (body:not\(\.nexus-desktop\) \.header)\{--banniere-cadrage:(\d+% \d+%)\}/.exec(S.page);
    assert.ok(base && tel, 'règles de cadrage introuvables'); assert.strictEqual(base[1], '85% 58%', 'cadrage de la vue bureau'); assert.strictEqual(tel[2], '0% 58%', 'cadrage téléphone');
    assert.ok(S.page.indexOf(tel[0]) > S.page.indexOf(base[0]), 'la règle téléphone suit la règle de base');
    assert.ok(/object-position:var\(--banniere-cadrage,85% 58%\)/.test(S.module), 'le module lit la variable'); });
  ep('B7 bouton Menu : fond opaque en Nuit (jeton --bg), le Jour inchangé, le composant partagé non modifié', () => {
    assert.ok(/:root:not\(\[data-theme="jour"\]\) \.header>\.menu-btn\{background:var\(--bg\)\}/.test(S.page), 'fond opaque du bouton Menu en Nuit absent');
    assert.ok(!/\.header>\.menu-btn\{[^}]*background:(?:rgba|transparent)/.test(S.page), 'fond translucide sur le bouton Menu');
    assert.ok(!/:root\[data-theme="jour"\] \.header>\.menu-btn/.test(S.page), 'le Jour est réécrit par la page'); });
  return E;
}
function jouer(S) { const r = []; for (const [n, f] of epreuves(S)) { try { f(); } catch (e) { r.push(n.split(' ')[0] + ' :: ' + String(e.message).split('\n')[0].slice(0, 120)); } } return r; }
const echecs = []; const rouges = jouer(SRC); const nb = epreuves(SRC).length; let nMut = 0;
rouges.forEach((r) => { echecs.push('épreuve rouge : ' + r); console.log('ÉCHEC ' + r); });
function mut(nom, cle, de, vers) {
  const S = Object.assign({}, SRC); if (S[cle].indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
  S[cle] = S[cle].replace(de, vers); nMut++; let r; try { r = jouer(S); } catch (e) { r = ['(exception)']; }
  if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + r[0].slice(0, 44) + ']');
}
const J = "jour: 'assets/controle/controle-banniere-jour-1600.webp'", N = "nuit: 'assets/controle/controle-banniere-nuit-1600.webp'";
mut('ancien fichier référencé (Jour)', 'page', J, "jour: 'assets/inventaire/inventaire-banniere-claire.webp'");
mut('ancien fichier référencé (Nuit)', 'page', N, "nuit: 'assets/inventaire/inventaire-banniere-sombre.webp'");
mut('fichier jour manquant', 'page', J, "jour: 'assets/controle/controle-banniere-jour-1700.webp'");
mut('fichier nuit manquant', 'page', N, "nuit: 'assets/controle/controle-banniere-nuit-1700.webp'");
mut('thème inversé (Jour et Nuit échangés)', 'page', J + ', ' + N, "jour: 'assets/controle/controle-banniere-nuit-1600.webp', nuit: 'assets/controle/controle-banniere-jour-1600.webp'");
mut('même image pour les deux thèmes', 'page', N, "nuit: 'assets/controle/controle-banniere-jour-1600.webp'");
mut('mauvaise largeur (800 au lieu de 1600)', 'page', J, "jour: 'assets/controle/controle-banniere-jour-800.webp'");
mut('mécanisme de thème inversé dans le module', 'module', "getAttribute('data-theme') !== 'jour'", "getAttribute('data-theme') === 'jour'");
mut('cadrage téléphone retiré', 'page', 'body:not(.nexus-desktop) .header{--banniere-cadrage:0% 58%}', '');
mut('cadrage téléphone changé (85% 58%)', 'page', 'body:not(.nexus-desktop) .header{--banniere-cadrage:0% 58%}', 'body:not(.nexus-desktop) .header{--banniere-cadrage:85% 58%}');
mut('cadrage appliqué aussi à la vue bureau', 'page', 'body:not(.nexus-desktop) .header{--banniere-cadrage:0% 58%}', 'body .header{--banniere-cadrage:0% 58%}');
mut('cadrage de base (bureau) changé', 'page', '.header{--banniere-cadrage:85% 58%}', '.header{--banniere-cadrage:0% 58%}');
mut('bouton Menu : fond opaque retiré', 'page', ':root:not([data-theme="jour"]) .header>.menu-btn{background:var(--bg)}', '');
mut('bouton Menu : fond translucide remis', 'page', ':root:not([data-theme="jour"]) .header>.menu-btn{background:var(--bg)}', ':root:not([data-theme="jour"]) .header>.menu-btn{background:rgba(86,199,220,.075)}');
mut('bouton Menu : fond opaque aussi réécrit en Jour', 'page', ':root:not([data-theme="jour"]) .header>.menu-btn{background:var(--bg)}', ':root:not([data-theme="jour"]) .header>.menu-btn{background:var(--bg)}\n  :root[data-theme="jour"] .header>.menu-btn{background:var(--bg)}');
mut('module partagé modifié (valeur de repli)', 'module', 'object-position:var(--banniere-cadrage,85% 58%)', 'object-position:var(--banniere-cadrage,0% 58%)');
mut('un second appel de bandeau ajouté', 'page', "    if (banniere) document.querySelector('.header')", "    const ancienne = NexusBanniereStation.html(siteId, {});\n    if (banniere) document.querySelector('.header')");
console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nb + ' épreuves, ' + nMut + ' mutants');
if (echecs.length) { echecs.forEach((e) => console.log(' - ' + e)); process.exit(1); }
