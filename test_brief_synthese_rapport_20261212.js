// RP-1a, retour de recette de Guardian (#409, 7661577363) : textes du Brief repris dans le rapport de direction.
// B1 : aucune évolution chiffrée dans la synthèse du rapport ; I5 : formats français. Fonctions extraites de NEXUS-Brief-v1.html.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
function extraire(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0; for (let j = PAGE.indexOf('{', i); j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const { textePdf, sansEvolution } = new Function(extraire('textePdf') + '\n' + extraire('sansEvolution') + '\nreturn { textePdf, sansEvolution };')();
let n = 0; const ok = (m, f) => { f(); n++; console.log('OK ' + m); };

ok('B1 : une phrase qui chiffre une évolution est retirée, les autres restent', () => {
  const t = 'Marge en hausse de 12 % sur la période (340 € de marge). Un écart de caisse reste ouvert.';
  assert.strictEqual(sansEvolution(t), 'Un écart de caisse reste ouvert.');
  assert.strictEqual(sansEvolution('+8 % sur 7 jours, soit environ 400 €.'), '');
  assert.strictEqual(sansEvolution('Litrage en baisse de 3,5 % contre les 7 jours précédents.'), '');
});
ok('B1 : une fenêtre glissante écrite en toutes lettres et sans pourcentage reste', () => {
  const t = 'Écart constaté sur les 7 derniers jours, 14 jours sans relevé complet.';
  assert.strictEqual(sansEvolution(t), t);
  assert.strictEqual(sansEvolution('Marge de 24,8 % : à surveiller.'), 'Marge de 24,8 % : à surveiller.');
});
ok('I5 : virgule décimale, milliers sur les litres, pas de tiret cadratin, singulier ou pluriel', () => {
  assert.strictEqual(textePdf('Marge 12.5 % en 3.2 jours'), 'Marge 12,5 % en 3,2 jours');
  assert.strictEqual(textePdf('Stock 12480 L et 950 L'), 'Stock 12 480 L et 950 L');
  assert.strictEqual(textePdf('Critique — à traiter'), 'Critique, à traiter');
  assert.strictEqual(textePdf('3 clôture(s)'), '3 clôtures');
  assert.strictEqual(textePdf('1 clôture(s)'), '1 clôture');
  assert.strictEqual(textePdf('0 clôture(s)'), '0 clôture');
  assert.ok(!/—/.test(textePdf('a — b — c')));
});
ok('I4 : « marge estimée si vous attendez » négative devient « vous passeriez environ n jour(s) sous la réserve de sécurité »', () => {
  const base = 'Commander maintenant évite de passer sous la réserve de sécurité avant le prochain créneau de livraison (';
  assert.strictEqual(textePdf(base + 'marge estimée si vous attendez : -1.2 j).'), base + 'environ 1,2 jour sous la réserve sinon).');
  assert.strictEqual(textePdf(base + 'marge estimée si vous attendez : -3 j).'), base + 'environ 3 jours sous la réserve sinon).');
  assert.strictEqual(textePdf(base + 'marge estimée si vous attendez : −0.5 j).'), base + 'environ 0,5 jour sous la réserve sinon).');
  assert.ok(!/marge estimée si vous attendez/.test(textePdf(base + 'marge estimée si vous attendez : -2.0 j).')));
});
ok('R1 : un séparateur final orphelin est retiré après le retrait des évolutions', () => {
  assert.strictEqual(sansEvolution('Objectifs : 2 sur 3 atteints ; Carburants en hausse de +4,2 % ; objectif à définir ;'), 'Objectifs : 2 sur 3 atteints ; objectif à définir');
  assert.strictEqual(sansEvolution('Chiffre en baisse de −3,0 %.'), '');
  assert.strictEqual(sansEvolution('Commerce : 1 200 €.'), 'Commerce : 1 200 €.');
});
ok('R2 : la phrase de commande ne répète plus « sous la réserve de sécurité »', () => {
  const t = textePdf('Commander évite de passer sous la réserve de sécurité (marge estimée si vous attendez : -2.4 j).');
  assert.strictEqual((t.match(/réserve de sécurité/g) || []).length, 1, t);
});
ok('I6 : le nom interne d\'un moteur ne sort pas dans le rapport', () => {
  assert.ok(!/NexusRisques|moteurs actifs/.test(textePdf('2 catégories confirmées par NexusRisques ; moteurs actifs : élevée')));
});
console.log(n + ' épreuves passées');
