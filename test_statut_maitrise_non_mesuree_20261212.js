// Décision du gérant (12/12/2026, #409, Guardian 7661705048) : « Sous contrôle » seulement si la maîtrise est mesurée.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const g = { console }; g.window = g; new Function('window', 'global', fs.readFileSync(path.join(__dirname, 'nexus-boussole-moteur.js'), 'utf8'))(g, g);
const B = g.NexusBoussole || g.NexusBoussoleMoteur || Object.values(g).find(v => v && typeof v.statutMetier === 'function');
let n = 0; const ok = (m, f) => { f(); n++; console.log('OK ' + m); };
const S = (perfBucket, maitriseBucket) => B.statutMetier({ perfBucket, maitriseBucket });

ok('cas 1 : maîtrise mauvaise = « À corriger », quelle que soit la performance', () => {
  ['positive', 'neutre', 'negative', 'inconnue'].forEach(p => assert.strictEqual(S(p, 'mauvaise'), 'À corriger'));
});
ok('cas 2 : maîtrise mitigée = « À confirmer »', () => {
  ['positive', 'neutre', 'negative', 'inconnue'].forEach(p => assert.strictEqual(S(p, 'mitigee'), 'À confirmer'));
});
ok('cas 3 : maîtrise bonne, la performance décide (À relancer, En progression, Sous contrôle)', () => {
  assert.strictEqual(S('negative', 'bonne'), 'À relancer');
  assert.strictEqual(S('positive', 'bonne'), 'En progression');
  assert.strictEqual(S('neutre', 'bonne'), 'Sous contrôle');
  assert.strictEqual(S('inconnue', 'bonne'), 'Sous contrôle');
});
ok('cas 4 : maîtrise inconnue, « À relancer » et « En progression » ne changent pas ; « Sous contrôle » devient « Maîtrise non mesurée »', () => {
  assert.strictEqual(S('negative', 'inconnue'), 'À relancer');
  assert.strictEqual(S('positive', 'inconnue'), 'En progression');
  assert.strictEqual(S('neutre', 'inconnue'), 'Maîtrise non mesurée');
});
ok('cas 5 : tout inconnu = « Données insuffisantes » (inchangé)', () => {
  assert.strictEqual(S('inconnue', 'inconnue'), 'Données insuffisantes');
  assert.strictEqual(S(null, 'inconnue'), 'Données insuffisantes');
});
ok('la note sur 100 ne change pas : une maîtrise inconnue compte 0', () => {
  assert.strictEqual(B.assemblerScoreSecteur(0, null), 50);
  assert.strictEqual(B.assemblerScoreSecteur(5, null), 55);
  assert.strictEqual(B.assemblerScoreSecteur(0, 15), 65);
});
ok('la couleur du nouveau libellé est neutre (gris), jamais verte', () => {
  assert.strictEqual(B.couleurAxe('Maîtrise non mesurée').hex, '#57626F');
  assert.strictEqual(B.couleurAxe('Sous contrôle').hex, '#34D399');
});
ok('le Brief affiche le nouveau libellé en badge neutre : il n\'est ni dans les statuts « conformes » ni dans les verts', () => {
  const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
  assert.ok(!/'Maîtrise non mesurée'\s*:\s*'conforme'/.test(html));
  assert.ok(!/'Maîtrise non mesurée'\s*:\s*['"]var\(--green\)/.test(html));
  const bloc = html.slice(html.indexOf('const GRAVITE_STATUT'), html.indexOf('function etatStatut'));
  assert.ok(!/Maîtrise non mesurée/.test(bloc), 'absent de la table des gravités : retombe sur le badge neutre');
  assert.ok(/return \{ badge: NexusBadgeEtat\.neutre\(statut\), couleur: 'var\(--text-dim\)' \};/.test(html), 'repli neutre pour un statut inconnu de la table');
});
console.log(n + ' épreuves passées');
