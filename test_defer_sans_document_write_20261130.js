'use strict';
// Incident #448/#450 : document.write est ignoré dans un script chargé avec defer.
// Le cœur de la commande carburant n'était donc jamais chargé (NexusCarburantCommandeDonnees indéfini).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const lire = p => fs.readFileSync(path.join(D, p), 'utf8');
const sansCommentaires = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const DW = /\bdocument\s*\.\s*write(ln)?\s*\(/;

function differes(html) {
  return (html.match(/<script\b[^>]*>/g) || []).filter(b => /\bdefer\b/.test(b))
    .map(b => (/\bsrc="([^"?]+)/.exec(b) || [])[1]).filter(s => s && !/^https?:/.test(s));
}
const pages = fs.readdirSync(D).filter(f => f.endsWith('.html'));
const DEFERES = new Set();
pages.forEach(p => differes(lire(p)).forEach(s => DEFERES.add(s)));

t('aucun script chargé avec defer ne contient document.write', () => {
  const fautifs = [...DEFERES].filter(s => fs.existsSync(path.join(D, s)) && DW.test(sansCommentaires(lire(s))));
  assert.deepStrictEqual(fautifs, [], 'document.write ignoré sous defer : ' + fautifs.join(', '));
});
t('mutation : la détection voit un document.write et ignore les commentaires', () => {
  assert.ok(DW.test(sansCommentaires("var a=1;\ndocument.write('x');")));
  assert.ok(!DW.test(sansCommentaires("// document.write(x)\n/* document.write(y) */")));
});
pages.forEach(p => {
  const d = differes(lire(p)), i = d.indexOf('nexus-carburant-commande-donnees.js');
  if (i < 0) return;
  t(p + ' : le cœur est une balise defer juste après le chargeur', () => {
    assert.strictEqual(d[i + 1], 'nexus-carburant-commande-donnees-core.js');
  });
});
t('Carburants Performance : le correctif de cohérence suit le cœur', () => {
  const d = differes(lire('NEXUS-Carburants-Pilotage-v1.html'));
  assert.strictEqual(d[d.indexOf('nexus-carburant-commande-donnees-core.js') + 1], 'nexus-carburant-commande-coherence-v1.js');
});
console.log('\n' + n + ' épreuves passées');
