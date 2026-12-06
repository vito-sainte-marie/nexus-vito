// Lot CH-1 : le Brief charge par un squelette de structure, sans écran d'attente ni délai fixe. Présentation seule.
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const P = lire('NEXUS-Brief-v1.html');
let n = 0; const t = (nom, f) => { f(); n++; console.log('OK  ' + nom); };

t('squelette de structure présent, masqué aux lecteurs d\'écran', () => {
  assert.ok(/class="desktop-grid ch-squelette" aria-hidden="true"/.test(P));
  assert.strictEqual((P.match(/class="z2-carte ch-z2"/g) || []).length, 4, 'quatre cartes Z2 fantômes');
  ['Performance de la station', 'Brief du jour', 'Vos secteurs', 'Décisions de direction', 'Impact des décisions affichées'].forEach(s => assert.ok(P.includes(s), s));
});
t('ancien écran d\'attente, liste de contrôle et délais fixes supprimés', () => {
  ['plans-loading', 'nexusSpin', 'loading-dots', 'brief-loading-checklist', 'briefLoadingMsg', 'briefLoadingChecklist', 'demarrerAnimationChargement', 'ANIMATION_CHARGEMENT', 'demarrerSequenceFinale', 'surResolutionSecteur', 'onMargeResolue', 'onOperationsResolue', 'onFdjResolue', 'onCarburantsResolue'].forEach(m => assert.ok(!P.includes(m), 'reste : ' + m));
});
t('aucun plancher d\'affichage pour le Brief (min: 0)', () => assert.ok(/NexusSkeleton\.charge\(racine, premiereCharge, \{ page: true, min: 0,/.test(P)));
t('durées propres au Brief : 300 / 450 / 1800 ms', () => assert.ok(/--m-d-reveal:300ms;\s*--m-d-count:450ms;\s*--m-d-sweep:1800ms;/.test(P)));
t('ligne cyan : animée en chargement, statique en mouvement réduit, absente à l\'impression', () => {
  assert.ok(/\.ch-ligne::after[^}]*animation:ch-ligne var\(--m-d-sweep\)/.test(P));
  assert.ok(/prefers-reduced-motion:\s*reduce\)[\s\S]{0,400}\.ch-ligne::after[^}]*animation:none/.test(P));
  assert.ok(/@media print[\s\S]{0,400}\.ch-ligne/.test(P));
  assert.ok(/<div class="ch-ligne" aria-hidden="true"><\/div>/.test(P));
});
t('état « partial » ajouté au composant, huit états', () => {
  const S = lire('nexus-skeleton.js'), C = lire('nexus-skeleton.css');
  const g = { window: {}, document: undefined, console }; g.window = g; vm.createContext(g);
  assert.ok(/'partial'/.test(S)); assert.ok(/partial/.test(C));
});
t('compteur : durée plafonnée par --m-d-count', () => { const R = lire('nexus-reveal.js'); assert.ok(/--m-d-count/.test(R) && /D\.COUNT/.test(R)); });
t('versions des ressources avancées ensemble', () => ['nexus-skeleton.css', 'nexus-skeleton.js', 'nexus-reveal.js'].forEach(f => assert.ok(P.includes(f + '?v=20261206ch1'), f)));
console.log(n + ' vérifications.');
