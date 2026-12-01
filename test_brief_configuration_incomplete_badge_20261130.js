// Lot ⚪ (Guardian #409, 7299995677) : la branche configurationIncomplete du Brief n'affiche plus un emoji
// mais le badge d'état partagé, dont le sens est écrit (« À vérifier »). Référentiel de conception v1.1 :
// le sens ne repose jamais sur un emoji ni sur la couleur seule.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const BRIEF = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
const B = require('./nexus-badge-etat.js');
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{26AA}]/u;
const i = BRIEF.indexOf('BRIEF.configurationIncomplete) {');
assert.ok(i > 0, 'branche configurationIncomplete introuvable');
const branche = BRIEF.slice(i, BRIEF.indexOf('return;', i));
t('la branche n\'embarque aucun emoji', () => assert.ok(!EMOJI.test(branche)));
t('la branche appelle le badge partagé (gravité À vérifier)', () => assert.ok(branche.includes("NexusBadgeEtat.gravite('a-verifier')")));
t('le titre « Configuration métier incomplète » reste écrit', () => assert.ok(branche.includes('Configuration métier incomplète')));
t('le badge rend le sens en texte, pictogramme masqué', () => {
  const h = B.gravite('a-verifier');
  assert.ok(h.includes('À vérifier'));
  assert.ok(/<svg[^>]*aria-hidden="true"/.test(h));
  assert.ok(!EMOJI.test(h));
});
t('mutant : remettre le ⚪ rougit la garde', () => {
  const m = branche.replace("${NexusBadgeEtat.gravite('a-verifier')}", '⚪');
  assert.ok(EMOJI.test(m));
});
t('les deux statuts passent par la même branche', () => {
  assert.ok(branche.includes("'metier_non_outille'") && branche.includes('type de commerce non configuré'));
});
console.log(n + ' tests passent');
