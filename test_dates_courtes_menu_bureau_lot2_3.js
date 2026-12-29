'use strict';
// Lot 2.3 : Dates courtes dans le menu latéral bureau, la recherche et le catalogue des raccourcis.
const NAVSRC = require('./test_nav_source_20261213.js'); // PULSE-03a : listes de navigation reconstituées depuis le registre
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const desktop = NAVSRC.lireNav('nexus-desktop.js'), recherche = NAVSRC.lireNav('nexus-recherche.js'), catalogue = NAVSRC.lireNav('nexus-raccourcis-catalogue.js');

t('menu bureau : entrée dans Performer, juste après Produits, module v2', () => {
  const i = desktop.indexOf("label: 'Produits', module: 'mod-produits'");
  const j = desktop.indexOf("label: 'Dates courtes', module: 'mod-dates-courtes'");
  assert.ok(i > 0 && j > i);
  assert.ok(desktop.slice(i, j).split('\n').length === 2, 'Dates courtes doit suivre Produits immédiatement');
  const ligne = desktop.slice(j, desktop.indexOf('\n', j));
  assert.ok(ligne.includes("href: 'NEXUS-Dates-Courtes-v1.html'"));
  assert.ok(!/emoji/.test(ligne));
});
t('menu bureau : l\'ancien rendu (si ICONES_V2 = false) reste l\'icône v2, jamais un emoji', () => {
  const m = desktop.match(/label: 'Dates courtes'[^\n]*icon: '([^']+)'/);
  assert.ok(m && fs.existsSync(path.join(D, m[1])), 'icône absente');
  assert.ok(m[1].startsWith('assets/icones/v2/mod-dates-courtes/'));
});
t('le rendu passe par NexusIcones.img(item.module) comme les voisins', () => {
  assert.ok(/NexusIcones\.img\(item\.module, 16/.test(desktop));
  assert.ok(/'mod-dates-courtes':/.test(lire('nexus-icones.js')));
});
t('recherche : deux entrées, pages existantes, rôle manager', () => {
  [['Dates courtes', 'NEXUS-Dates-Courtes-v1.html'], ['Relevé des dates courtes', 'NEXUS-Dates-Courtes-Releve-v1.html']].forEach(([l, h]) => {
    const r = new RegExp("label: '" + l + "'[^\\n]*href: '" + h + "', role: 'manager' \\}");
    assert.ok(r.test(recherche), l);
    assert.ok(fs.existsSync(path.join(D, h)), h + ' absente');
  });
});
t('raccourcis : entrée au catalogue, hors RACCOURCIS_DEFAUT', () => {
  assert.ok(/'NEXUS-Dates-Courtes-v1\.html': \{ label: 'Dates courtes', module: 'mod-dates-courtes'/.test(catalogue));
  const def = catalogue.match(/RACCOURCIS_DEFAUT = \[([^\]]*)\]/)[1];
  assert.ok(!def.includes('Dates-Courtes'));
});
t('menu bureau : pas de filtre de rôle propre à Produits à répliquer', () => {
  assert.ok(!/role/.test(desktop.slice(desktop.indexOf("label: 'Dates courtes'"), desktop.indexOf('\n', desktop.indexOf("label: 'Dates courtes'")))));
});
t('les deux pages chargent nexus-desktop.js, même balise et même ?v= que Produits', () => {
  // REV-0 (option B) : ces deux pages sont gelées, elles gardent l'ancien ?v= de nexus-desktop.js ; Produits porte le nouveau. Même balise ailleurs : une seule fois, même script.
  const bal = (h) => lire(h).match(/<script src="nexus-desktop\.js\?v=[^"]+"><\/script>/)[0];
  ['NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html'].forEach(h => {
    assert.strictEqual(lire(h).split(bal(h)).length - 1, 1, h);
    assert.strictEqual(bal(h), bal('NEXUS-Dates-Courtes-v1.html'), h + ' : même balise que Dates courtes');
  });
  assert.ok(/nexus-desktop\.js\?v=(20261229-1200|[0-9a-f]{12})/.test(bal('NEXUS-Produits-v1.html')));
});
t('menu : la page courante est active via item.href === pageActuelle', () => {
  assert.ok(/item\.href === pageActuelle \? ' active'/.test(desktop));
});
console.log(n + '/' + n);
