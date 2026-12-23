'use strict';
// ICONES-CATALOGUE-PAGES : charte des deux icônes fournies par le gérant le 22/12/2026 (Contrôle catalogue, Pages consultées), au format du kit v2.
// Règles : (1) enregistrées dans nexus-icones.js avec leur libellé ; (2) tous les fichiers du kit existent, aux bonnes tailles (png 48, webp 48/96/144) ;
// (3) les SVG ne contiennent ni script, ni ressource externe, ni gestionnaire d'événement ; (4) chaque endroit d'usage les référence (MENU : Pages consultées) ;
// (5) le libellé affiché n'est pas perdu. Ce que ce test NE prouve PAS : le rendu (aucun navigateur), le contraste en Jour et Nuit (captures de Guardian).
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const IDS = { 'mod-controle-catalogue': 'Contrôle catalogue', 'mod-pages-consultees': 'Pages consultées' };
const SRC0 = { icones: lire('nexus-icones.js'), nav: lire('nexus-navigation.js') };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };

function dimensions(buf, type) {
  if (type === 'png') return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf.toString('latin1', 12, 16) === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (buf.toString('latin1', 12, 16) === 'VP8L') { const b = buf.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
  return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]; // VP8
}

function epreuve(src, fichiers) {
  const r = []; const ko = m => r.push(m);
  const g = { console }; g.window = g; vm.createContext(g);
  try { vm.runInContext(src.icones, g); } catch (e) { ko('nexus-icones.js ne se charge pas : ' + e.message); return r; }
  const N = g.NexusIcones;
  for (const [id, lib] of Object.entries(IDS)) {
    if (!N || !N.MODULES[id]) { ko(id + ' non enregistré'); continue; }
    if (N.MODULES[id].libelle !== lib) ko(id + ' : libellé ' + N.MODULES[id].libelle);
    const c = N.chemins(id), a = N.attributs(id, 24, { decoratif: false });
    const attendus = { simplifie: 'assets/icones/v2/' + id + '/' + id + '-24.svg', detail1x: 'assets/icones/v2/' + id + '/' + id + '@1x.webp', detail2x: 'assets/icones/v2/' + id + '/' + id + '@2x.webp', detail3x: 'assets/icones/v2/' + id + '/' + id + '@3x.webp' };
    for (const k of Object.keys(attendus)) if (c[k] !== attendus[k]) ko(id + ' : chemin ' + k);
    if (a.alt !== lib) ko(id + ' : alt = libellé');
    const f = fichiers || {};
    const lis = p => (f[p] !== undefined ? f[p] : (fs.existsSync(path.join(__dirname, p)) ? fs.readFileSync(path.join(__dirname, p)) : null));
    for (const p of [id + '/' + id + '.svg', id + '/' + id + '-24.svg', id + '/' + id + '-24.png', id + '/' + id + '@1x.webp', id + '/' + id + '@2x.webp', id + '/' + id + '@3x.webp']) {
      const buf = lis('assets/icones/v2/' + p);
      if (!buf) { ko('fichier absent : ' + p); continue; }
      const type = p.endsWith('.png') ? 'png' : p.endsWith('.webp') ? 'webp' : 'svg';
      if (type === 'svg') {
        const t = buf.toString('utf8').replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
        if (/<script|<foreignObject|\son[a-z]+\s*=|<image|<use[^>]*href|@import/i.test(t) || /(https?:)?\/\/[a-z]/i.test(t) || /(?:xlink:)?href\s*=/i.test(t)) ko('SVG non sûr (script, ressource externe ou gestionnaire) : ' + p);
        if (!/<svg[\s>]/.test(t)) ko('SVG illisible : ' + p);
        for (const m of t.matchAll(/url\(([^)]*)\)/g)) if (!/^#/.test(m[1].replace(/['"]/g, ''))) ko('SVG : url() hors fragment local : ' + p);
        if (p.endsWith('-24.svg') && !new RegExp('id="' + id + '-24-').test(t)) ko('SVG -24 : identifiants non préfixés : ' + p);
      } else {
        const d = dimensions(buf, type), att = /@1x|-24\.png/.test(p) ? 48 : /@2x/.test(p) ? 96 : 144;
        if (d[0] !== att || d[1] !== att) ko(p + ' : ' + d.join('x') + ' au lieu de ' + att);
      }
    }
  }
  // Usage : le MENU (registre de navigation) porte l'icône du module Pages consultées, libellé conservé.
  const ligne = (src.nav.match(/\{id:'mod-pages-consultees',[^\n]*/) || [''])[0];
  if (!/libelle:'Pages consultées'/.test(ligne)) ko('MENU : libellé « Pages consultées » perdu');
  if (!/icon:'assets\/icones\/v2\/mod-pages-consultees\/mod-pages-consultees-24\.png'/.test(ligne) || !/iconeV2:true/.test(ligne)) ko('MENU : Pages consultées ne porte pas son icône v2');
  if (/sansIconeV2/.test(ligne)) ko('MENU : Pages consultées marquée « sans icône v2 »');
  const png = (ligne.match(/icon:'([^']+)'/) || [])[1];
  if (!png || !(fichiers && fichiers[png] !== undefined ? fichiers[png] : fs.existsSync(path.join(__dirname, png)))) ko('MENU : fichier d\'icône absent : ' + png);
  return r;
}

const rep = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('ancre absente : ' + a.slice(0, 60)); return s.replace(a, b); };
const SVG = 'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.svg';
const MUTANTS = [
  ['icône Contrôle catalogue non enregistrée', () => [Object.assign({}, SRC0, { icones: rep(SRC0.icones, "    'mod-controle-catalogue':  { libelle: 'Contrôle catalogue' },\n", '') })]],
  ['icône Pages consultées non enregistrée', () => [Object.assign({}, SRC0, { icones: rep(SRC0.icones, "    'mod-pages-consultees':    { libelle: 'Pages consultées' },\n", '') })]],
  ['identifiant faux', () => [Object.assign({}, SRC0, { icones: rep(SRC0.icones, "'mod-pages-consultees':    {", "'mod-pages-consultee':     {") })]],
  ['libellé perdu (registre)', () => [Object.assign({}, SRC0, { icones: rep(SRC0.icones, "{ libelle: 'Contrôle catalogue' }", "{ libelle: '' }") })]],
  ['fichier absent (webp @2x)', () => [SRC0, { 'assets/icones/v2/mod-controle-catalogue/mod-controle-catalogue@2x.webp': null }]],
  ['fichier absent (png 48)', () => [SRC0, { 'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png': null }]],
  ['SVG avec script', () => [SRC0, { [SVG]: Buffer.from(fs.readFileSync(path.join(__dirname, SVG), 'utf8').replace('</svg>', '<script>alert(1)</script></svg>')) }]],
  ['SVG avec ressource externe', () => [SRC0, { [SVG]: Buffer.from(fs.readFileSync(path.join(__dirname, SVG), 'utf8').replace('</svg>', '<image href="https://exemple.invalide/x.png"/></svg>')) }]],
  ['SVG avec gestionnaire', () => [SRC0, { [SVG]: Buffer.from(fs.readFileSync(path.join(__dirname, SVG), 'utf8').replace('<svg', '<svg onload="x()"')) }]],
  ['MENU : retour à l\'ancienne icône', () => [Object.assign({}, SRC0, { nav: rep(SRC0.nav, "icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png',iconeV2:true", "icon:'assets/icons/historique.png',iconeV2:false") })]],
  ['MENU : libellé perdu', () => [Object.assign({}, SRC0, { nav: rep(SRC0.nav, "libelle:'Pages consultées',desc:'Qui a ouvert", "libelle:'',desc:'Qui a ouvert") })]],
  ['MENU : fichier d\'icône inexistant', () => [Object.assign({}, SRC0, { nav: rep(SRC0.nav, 'mod-pages-consultees-24.png', 'mod-pages-consultees-25.png') })]],
  ['MENU : marquée sans icône v2', () => [Object.assign({}, SRC0, { nav: rep(SRC0.nav, "rangRecherche:49}", "rangRecherche:49,'sansIconeV2':true}") })]],
];
const base = epreuve(SRC0); ok(base.length === 0, 'enregistrement, fichiers, SVG sûrs, usage au MENU : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
for (const [nom, f] of MUTANTS) { let t; try { const [s, fich] = f(); t = epreuve(s, fich).length > 0; } catch (e) { t = false; ok(false, e.message); } ok(t, 'mutant tué : ' + nom); }
console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
