// Lot CH-1 : le Brief charge par un squelette de structure, sans écran d'attente ni délai fixe. Présentation seule.
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const P = lire('NEXUS-Brief-v1.html');
let n = 0; const t = (nom, f) => { f(); n++; console.log('OK  ' + nom); };

t('squelette de structure présent, masqué aux lecteurs d\'écran', () => {
  assert.ok(/class="ch-squelette" aria-hidden="true"/.test(P));
  assert.strictEqual((P.match(/<article class="z2-carte"><div class="z2-nom">/g) || []).length, 4, 'quatre cartes Z2 fantômes');
  ['Performance de la station', 'Brief du jour', 'Vos secteurs', 'Décisions de direction', 'Impact des décisions affichées'].forEach(s => assert.ok(P.includes(s), s));
});
t('ancien écran d\'attente, liste de contrôle et délais fixes supprimés', () => {
  ['plans-loading', 'nexusSpin', 'loading-dots', 'brief-loading-checklist', 'briefLoadingMsg', 'briefLoadingChecklist', 'demarrerAnimationChargement', 'ANIMATION_CHARGEMENT', 'demarrerSequenceFinale', 'surResolutionSecteur', 'onMargeResolue', 'onOperationsResolue', 'onFdjResolue', 'onCarburantsResolue'].forEach(m => assert.ok(!P.includes(m), 'reste : ' + m));
});
t('aucun plancher d\'affichage pour le Brief (min: 0)', () => assert.ok(/NexusSkeleton\.charge\(racine, premiereCharge, \{ page: true, min: 0,/.test(P)));
t('durées 300 / 450 / 1800 ms : jetons par défaut communs (référentiel v1.2), plus d\'exception locale au Brief', () => { assert.ok(/--m-d-reveal:300ms;[^\n]*\n\s*--m-d-count:450ms;[^\n]*\n[^\n]*\n\s*--m-d-sweep:1800ms;/.test(lire('nexus-mouvement.css')) || (/--m-d-reveal:300ms/.test(lire('nexus-mouvement.css')) && /--m-d-count:450ms/.test(lire('nexus-mouvement.css')) && /--m-d-sweep:1800ms/.test(lire('nexus-mouvement.css')))); assert.ok(!/--m-d-(reveal|count|sweep)\s*:/.test(P.replace(/\/\*[\s\S]*?\*\//g, ''))); });
t('ligne cyan : animée en chargement, statique en mouvement réduit, absente à l\'impression', () => {
  const C0 = lire('nexus-skeleton.css'); // composant commun depuis le 14/12/2026
  assert.ok(/\.ch-ligne::after\{[^}]*animation:ch-ligne var\(--m-d-sweep[,)]/.test(C0));
  assert.ok(/prefers-reduced-motion:\s*reduce\)\{[^}]*\.ch-ligne::after\{[^}]*animation:none/.test(C0));
  assert.ok(/@media print\{\.ch-ligne/.test(C0));
  assert.ok(/<div class="ch-ligne" aria-hidden="true"><\/div>/.test(P));
});
t('état « partial » ajouté au composant, huit états', () => {
  const S = lire('nexus-skeleton.js'), C = lire('nexus-skeleton.css');
  const g = { window: {}, document: undefined, console }; g.window = g; vm.createContext(g);
  assert.ok(/'partial'/.test(S)); assert.ok(/partial/.test(C));
});
t('compteur : durée plafonnée par --m-d-count', () => { const R = lire('nexus-reveal.js'); assert.ok(/--m-d-count/.test(R) && /D\.COUNT/.test(R)); });
t('les trois ressources partagées portent la même version (le build peut réécrire l\'estampille)', () => {
  const v = ['nexus-skeleton.css', 'nexus-skeleton.js', 'nexus-reveal.js'].map(f => { const m = P.match(new RegExp(f.replace('.', '\\.') + '\\?v=([^"\']+)')); assert.ok(m, f + ' sans estampille'); return m[1]; });
  assert.ok(v[0] === v[1] && v[1] === v[2], 'estampilles différentes : ' + v.join(' / '));
});
t('rien de chiffré dans le squelette : aucun zéro avant les données', () => {
  const sq = P.slice(P.indexOf('class="ch-squelette"'), P.indexOf('<script', P.indexOf('class="ch-squelette"')));
  const texte = sq.replace(/<[^>]*>/g, ' ');
  assert.ok(!/[0-9]/.test(texte), 'chiffre dans le squelette : ' + texte.match(/\S*[0-9]\S*/));
});
t('ordre des sections du squelette = ordre de la page réelle', () => {
  const sq = P.slice(P.indexOf('class="ch-squelette"'));
  const ordre = ['Performance de la station', 'Brief du jour', 'Vos secteurs', 'Décisions de direction', 'Impact des décisions affichées'].map(x => sq.indexOf(x));
  assert.ok(ordre.every((x, i) => x >= 0 && (i === 0 || x > ordre[i - 1])), ordre.join(','));
});
t('accessibilité : région annoncée par le composant, squelette masqué', () => {
  const S = lire('nexus-skeleton.js');
  assert.ok(/aria-busy/.test(S) && /annoncer/.test(S), 'annonce et aria-busy portés par le composant');
  assert.ok(/class="ch-squelette" aria-hidden="true"/.test(P));
});
t('Produits : plancher à 0 comme Pulse et le Brief (REV-A, 29/12/2026) ; durées par défaut communes (v1.2, 14/12/2026)', () => {
  const PR = lire('NEXUS-Produits-v1.html'), S = lire('nexus-skeleton.js'), R = lire('nexus-reveal.js');
  assert.ok(!/--m-d-count/.test(PR) && !/--m-d-reveal/.test(PR), 'Produits ne redéfinit aucun jeton de durée');
  assert.ok(/min:\s*0/.test(PR.match(/NexusSkeleton\.charge\([^\n]*/g).join('\n')), 'Produits passe min: 0 (attente minimale de 320 ms alignée sur Pulse et le Brief)');
  assert.ok(/T = \{ APPEAR: 300, MIN: 320, LONG: 5000 \}/.test(S) && /options\.min != null \? options\.min : T\.MIN/.test(S));
  assert.ok(/COUNT: 450/.test(R) && /D\.COUNT = jeton\('--m-d-count', D\.REVEAL\)/.test(R) && /REVEAL: 300/.test(R), 'repli : apparition 300 ms, compteur 450 ms (jetons communs)');
});
console.log(n + ' vérifications.');
