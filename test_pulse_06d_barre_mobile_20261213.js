'use strict';
// PULSE-06 lot D (fiche acceptée) : barre mobile alignée sur le conteneur en vue mobile forcée, pleine largeur sur un téléphone. Présentation seule.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const D = fs.readFileSync('nexus-desktop.js', 'utf8'), APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8');
const src = (nom) => { const i = D.indexOf('function ' + nom + '('); let d = 0, j = D.indexOf('{', i); for (let k = j; k < D.length; k++) { if (D[k] === '{') d++; else if (D[k] === '}') { d--; if (d === 0) return D.slice(i, k + 1); } } };
const marges = new Function(src('nexusBarreMarges') + '; return nexusBarreMarges;')();

// Vue mobile forcée sur ordinateur : conteneur de 520 px centré dans une fenêtre plus large
[[1280, 520], [1440, 520], [900, 520], [800, 520]].forEach(([w, c]) => {
  const left = (w - c) / 2, m = marges(w, { left, right: left + c, width: c });
  ok(m.gauche === Math.round(left) && m.droite === Math.round(left) && w - m.gauche - m.droite === c, 'fenêtre de ' + w + ' px : barre de ' + (w - m.gauche - m.droite) + ' px, centrée sur le conteneur (marges ' + m.gauche + ' / ' + m.droite + ')');
});
// Téléphone réel : le conteneur occupe la fenêtre
[375, 390, 430, 360].forEach(w => { const m = marges(w, { left: 0, right: w, width: w }); ok(m.gauche === 0 && m.droite === 0, 'téléphone de ' + w + ' px : barre pleine largeur'); });
// Fenêtre à peine plus large (arrondi, barre de défilement) : pas de décalage parasite
ok(JSON.stringify(marges(521, { left: 0.5, right: 521, width: 520.5 })) === '{"gauche":0,"droite":0}', 'écart de 1 px (arrondi) : pleine largeur, pas de décalage parasite');
// Page sans conteneur .app, ou mesure impossible : comportement d'avant
ok(JSON.stringify(marges(1280, null)) === '{"gauche":0,"droite":0}' && JSON.stringify(marges(0, { left: 0, right: 0, width: 0 })) === '{"gauche":0,"droite":0}', 'sans conteneur mesurable : pleine largeur, comme avant');

// CSS : variables lues par la barre ; zones de sécurité conservées ; bouton de vue qui suit la barre
ok(/#nexus-barre-mobile\{position:fixed; left:var\(--nx-barre-gauche,0px\); right:var\(--nx-barre-droite,0px\); bottom:0;/.test(D), 'la barre lit ses marges dans --nx-barre-gauche et --nx-barre-droite (0 par défaut)');
ok(/padding-bottom:env\(safe-area-inset-bottom\)/.test(D) && /body\.nexus-barre-mobile\{padding-bottom:calc\(64px \+ env\(safe-area-inset-bottom\)\);\}/.test(D), 'zone de sécurité du bas (iOS) conservée, pour la barre et pour le contenu');
ok(/viewport-fit=cover/.test(APP), 'viewport-fit=cover déjà posé par la page');
ok(/nexus-vue-bureau-flottant\{bottom:calc\(64px \+ env\(safe-area-inset-bottom\) \+ 12px\); z-index:8100; right:calc\(var\(--nx-barre-droite,0px\) \+ 18px\);\}/.test(D), 'le bouton « Vue bureau » (F4) reste au-dessus de la barre et suit son bord droit');
ok(/nexusAlignerBarreMobile\(\); window\.addEventListener\('resize', nexusAlignerBarreMobile\); window\.addEventListener\('orientationchange'/.test(D), 'l\'alignement est recalculé au redimensionnement et à la rotation');
ok(/document\.querySelector\('\.app'\)/.test(src('nexusAlignerBarreMobile')) && /getBoundingClientRect/.test(src('nexusAlignerBarreMobile')), 'la largeur est mesurée sur le conteneur réel de la page (.app), jamais écrite en dur');
// Destinations inchangées
const entrees = [...D.slice(D.indexOf('const NEXUS_BARRE_ENTREES'), D.indexOf('];', D.indexOf('const NEXUS_BARRE_ENTREES'))).matchAll(/id: '(\w+)'/g)].map(m => m[1]);
ok(JSON.stringify(entrees) === '["pulse","cockpit","tempo","equipe"]', 'destinations de la barre inchangées : Pulse, Cockpit, Tempo, Équipe (+ Menu)');
ok(/body\.nexus-barre-mobile\{padding-bottom/.test(D) && !/\.app\{[^}]*padding-bottom/.test(D), 'contenu : même marge basse qu\'avant, la barre ne masque pas le bas de page');

// MUTANTS
const mut = (nom, re, rep, f) => { const M = D.replace(re, rep); assert.notStrictEqual(M, D, 'mutant sans effet : ' + nom); ok(f(M), 'mutant « ' + nom + ' » : détecté'); };
mut('barre de nouveau pleine largeur', /left:var\(--nx-barre-gauche,0px\); right:var\(--nx-barre-droite,0px\);/, 'left:0; right:0;', (M) => !/--nx-barre-gauche/.test(M.slice(M.indexOf('#nexus-barre-mobile{position:fixed'), M.indexOf('#nexus-barre-mobile{position:fixed') + 120)));
mut('zone de sécurité perdue', /padding-bottom:env\(safe-area-inset-bottom\);}\n/, ';}\n', (M) => !/#nexus-barre-mobile\{[^}]*padding-bottom:env/.test(M));
mut('alignement jamais appelé', /\n    nexusAlignerBarreMobile\(\); window\.addEventListener/, '\n    window.addEventListener', (M) => !/nexusAlignerBarreMobile\(\); window\.addEventListener\('resize'/.test(M));
const faux = new Function(src('nexusBarreMarges').replace('gauche + droite < 2', 'false') + '; return nexusBarreMarges;')();
ok(JSON.stringify(faux(521, { left: 0.5, right: 521, width: 520.5 })) !== '{"gauche":0,"droite":0}', 'mutant « seuil d\'arrondi retiré » : un décalage parasite de 1 px apparaît, détecté');
console.log(n + ' épreuves OK');
