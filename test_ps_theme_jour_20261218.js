// Test — PS-THEME : mode Jour sur Paramètres Station et Tempo v1 (Guardian 7827612360 §2, lot de présentation).
// Règles (référentiel v1.3, NEXUS-REFERENTIEL-CONCEPTION ; skill nexus-design-experience) :
//   R1 le thème est posé avant le premier rendu : nexus-theme.js, synchrone, dans le <head>, avant le premier <style> ;
//   R2 aucune couleur en dur dans le CSS (hexadécimal, rgb(, rgba(, hsl() hors blocs de jetons ; la meta theme-color est réécrite par le thème ;
//   R3 la Nuit ne change pas : chaque jeton de page garde la valeur Nuit d'avant, chaque littéral remplacé est retrouvé à l'identique ;
//   R4 la Jour est définie pour tout jeton utilisé (nexus-theme.js ou bloc Jour de la page) et ses paires texte / fond atteignent 4,5:1 ;
//   R5 l'ancre #cardLocalisationSite ne passe pas sous le bandeau fixe de la base de recette.
const assert = require('assert'), fs = require('fs'), path = require('path');
const T = require('./nexus-theme.js');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const PAGES = ['NEXUS-Parametres-Station-v1.html', 'NEXUS-Tempo-v1.html'];
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };

function lum(hex) { const v = parseInt(hex.slice(1), 16); const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }

// Valeurs Nuit des jetons ajoutés : l'ancien littéral de la page, épinglé.
const NUIT_AJOUTES = { '--cyan-rgb': '79,195,217', '--green-rgb': '52,211,153', '--gold-rgb': '212,175,55', '--on-cyan': '#04141A', '--gold': '#D4AF37', '--gold-dim': '#332B12' };
// Jetons de page que nexus-theme.js ne connaît pas : Jour propre à la page (Tempo).
const JOUR_PAGE = { '--cyan-dim': '#D6EDF2', '--violet': '#5B4BC4', '--violet-dim': '#EDE9FE' };
const NUIT_PAGE = { '--cyan-dim': '#123138', '--violet': '#8B7FE8', '--violet-dim': '#241F3D' };

const blocRoot = h => /:root\{[^}]*\}/.exec(h)[0];
const blocJourPage = h => { const m = /:root\[data-theme="jour"\]\{[^}]*\}/.exec(h); return m ? m[0] : ''; };
const jetons = bloc => { const o = {}; bloc.replace(/(--[a-z0-9-]+):\s*([^;}]+?)\s*(?=[;}])/g, (_, k, v) => { o[k] = v; }); return o; };
function css(h) { return /<style>([\s\S]*?)<\/style>/.exec(h)[1]; }
function sansJetons(h) { return h.replace(blocRoot(h), '').replace(blocJourPage(h), '').replace(/<meta name="theme-color"[^>]*>/, ''); }   // tout le fichier : CSS, styles en ligne et scripts

function verifier(f, h) {
  // R1
  const iHead = h.indexOf('<head>'), iFinHead = h.indexOf('</head>'), iScript = h.search(/<script src="nexus-theme\.js\?v=[0-9a-z-]+"><\/script>/), iStyle = h.indexOf('<style>');
  ok(iHead >= 0 && iScript > iHead && iScript < iFinHead && iScript < iStyle, f + ' : nexus-theme.js synchrone dans le <head>, avant le premier <style>');
  ok(!/nexus-theme\.js[^>]*\b(defer|async)\b/.test(h), f + ' : jamais defer ni async (anti-flash)');
  // R2
  const reste = sansJetons(h).replace(/rgba\(var\(--[a-z]+-rgb\)\s*,/g, 'rgba(');   // rgba(var(--x-rgb), a) est un jeton, pas un littéral
  const dur = (reste.match(/#[0-9A-Fa-f]{3,8}\b|\brgba?\(\s*\d[^)]*\)|\brgba?\(\s*[^)v][^)]*\)|\bhsla?\([^)]*\)/g) || []).filter(l => !/^rgba\(\s*(0?\.\d+|\d+)\s*\)$/.test(l));
  assert.deepStrictEqual(dur, [], f + ' : couleurs en dur hors jetons : ' + dur.join(' '));
  ok(!/var\(--[a-z-]+,\s*#/.test(reste), f + ' : aucun repli de couleur en dur dans var()'); // var(--x, #...)
  // R3
  const nuit = jetons(blocRoot(h));
  for (const [k, v] of Object.entries(T.SOMBRE)) if (k in nuit) assert.strictEqual(nuit[k].toUpperCase(), v.toUpperCase(), f + ' : ' + k + ' Nuit changé');
  for (const [k, v] of Object.entries(NUIT_AJOUTES)) if (css(h).includes('var(' + k + ')') || k in nuit) assert.strictEqual((nuit[k] || '').toUpperCase(), v.toUpperCase(), f + ' : ' + k + ' Nuit = ancien littéral');
  if (f.includes('Tempo')) for (const [k, v] of Object.entries(NUIT_PAGE)) assert.strictEqual(nuit[k].toUpperCase(), v, f + ' : ' + k + ' Nuit');
  n++;
  // R4
  // Les jetons de zone --nx-ph-* sont définis par la feuille partagée nexus-entete-photo.css (PS-ENTETE), pas par le thème : leur contraste par thème et largeur est éprouvé dans test_mise_en_route_entete_contraste_20261218.js.
  const ZONE = jetons((/\.nx-entete--photo > \.nx-corps\{[^}]*\}/g.exec(require('fs').readFileSync(require('path').join(__dirname, 'nexus-entete-photo.css'), 'utf8')) || [''])[0]);
  const J = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT, ZONE, jetons(blocJourPage(h)));
  const utilises = [...new Set((h.match(/var\((--[a-z0-9-]+)/g) || []).map(x => x.slice(4)))].filter(x => x !== '--mono' && x !== '--sans');
  for (const k of utilises) ok(k in J, f + ' : jeton ' + k + ' sans valeur Jour');
  for (const k of Object.keys(jetons(blocJourPage(h)))) ok(k in nuit, f + ' : ' + k + ' (Jour de page) a une valeur Nuit dans :root');
  // R5
  if (f.includes('Parametres')) ok(/#cardLocalisationSite\{[^}]*scroll-margin-top:calc\(72px \+ env\(safe-area-inset-top,0px\)\)/.test(h), f + ' : scroll-margin-top sur #cardLocalisationSite');
}
function contrastes() {
  const h = lire(PAGES[1]), J = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT, jetons(blocJourPage(h)));
  for (const [t, f] of [['--violet', '--violet-dim'], ['--violet', '--panel'], ['--violet', '--bg'], ['--violet', '--panel-raised'], ['--cyan', '--cyan-dim'], ['--text', '--cyan-dim'], ['--text', '--violet-dim'], ['--on-cyan', '--cyan'], ['--gold', '--gold-dim']]) {
    const r = ratio(J[t], J[f]); ok(r >= 4.5, 'Jour : ' + t + ' ' + J[t] + ' sur ' + f + ' ' + J[f] + ' = ' + r.toFixed(2) + ':1 < 4,5:1');
  }
}
const src = Object.fromEntries(PAGES.map(f => [f, lire(f)]));
for (const f of PAGES) verifier(f, src[f]);
contrastes();
// Les jetons Tempo hors thème : mêmes noms en Nuit et en Jour, valeurs épinglées.
assert.deepStrictEqual(jetons(blocJourPage(src[PAGES[1]])), JOUR_PAGE); n++;
console.log('PS-THEME : ' + n + ' contrôles (script, couleurs en dur, Nuit inchangée, Jour définie, contrastes, ancre)');

// ── Mutants ──
const P = PAGES[0], Tm = PAGES[1];
mutantTue('nexus-theme.js retiré (Paramètres)', () => verifier(P, sans(src[P], '<script src="nexus-theme.js?v=20261214-1600"></script>\n', '')));
mutantTue('nexus-theme.js après le <style> (Tempo)', () => { const s = '<script src="nexus-theme.js?v=20261214-1600"></script>\n'; verifier(Tm, sans(src[Tm], s, '').replace('</style>', '</style>\n' + s)); });
mutantTue('nexus-theme.js en defer', () => verifier(P, sans(src[P], '<script src="nexus-theme.js?', '<script defer src="nexus-theme.js?')));
mutantTue('une couleur hexadécimale en dur (Paramètres)', () => verifier(P, sans(src[P], '.section{padding:16px 20px;', '.section{color:#fff; padding:16px 20px;')));
mutantTue('un rgba en dur (Tempo)', () => verifier(Tm, sans(src[Tm], 'rgba(var(--gold-rgb),0.3)', 'rgba(212,175,55,0.3)')));
mutantTue('un repli de couleur en dur dans var()', () => verifier(P, sans(src[P], 'border:1px solid var(--amber);', 'border:1px solid var(--amber, #d9a441);')));
mutantTue('le littéral cyan Nuit change', () => verifier(P, sans(src[P], '--cyan-rgb:79,195,217', '--cyan-rgb:79,195,218')));
mutantTue('la valeur Nuit d\'un jeton de thème change', () => verifier(Tm, sans(src[Tm], '--panel:#141B22', '--panel:#141B23')));
mutantTue('jeton utilisé sans valeur Jour', () => verifier(P, sans(src[P], '.section{padding:16px 20px;', '.section{color:var(--inconnu); padding:16px 20px;')));
mutantTue('bloc Jour de la page retiré (Tempo)', () => verifier(Tm, sans(src[Tm], blocJourPage(src[Tm]), '')));
mutantTue('violet Jour trop clair', () => { const h = sans(src[Tm], '--violet:#5B4BC4', '--violet:#9B8FF0'); verifier(Tm, h); fs.writeFileSync; const J = Object.assign({}, T.JOUR, jetons(blocJourPage(h))); assert.ok(ratio(J['--violet'], J['--violet-dim']) >= 4.5, 'violet'); });
mutantTue('scroll-margin-top retiré', () => verifier(P, sans(src[P], 'scroll-margin-top:calc(72px + env(safe-area-inset-top,0px));', '')));
console.log('PS-THEME : ' + n + ' contrôles et mutants OK');
