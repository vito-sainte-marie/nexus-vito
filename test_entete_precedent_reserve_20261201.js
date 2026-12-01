// Coquille #409, étape 2 : le bouton « Précédent » de l'en-tête Pilotage est hors flux (opt-in) et la place est réservée
// par la page ; les autres pages gardent l'injection dans le flux.
const assert = require('assert'), fs = require('fs'), path = require('path');
const nav = fs.readFileSync(path.join(__dirname, 'nexus-header-nav.js'), 'utf8');
const page = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
assert.ok(/data-nexus-retour="reserve"/.test(page.match(/<header[^>]*id="heroCarburants"[^>]*>/)[0]), 'opt-in posé sur l\'en-tête Pilotage');
assert.ok(/max-width:899px\)\{#heroCarburants\[data-nexus-retour="reserve"\]>\.entete-texte\{margin-top:38px\}/.test(page), 'réserve statique sous 900 px');
assert.ok(/nexus-retour-btn--reserve\{position:absolute/.test(nav), 'classe hors flux');
assert.ok(/getAttribute\('data-nexus-retour'\) === 'reserve'/.test(nav), 'opt-in lu');
assert.ok(/nexus-retour-btn--absolu\{display:inline-flex; margin:0 0 10px;\}/.test(nav), 'comportement par défaut inchangé');
const autres = fs.readdirSync(__dirname).filter(f => /^NEXUS-.*\.html$/.test(f) && f !== 'NEXUS-Carburants-Pilotage-v1.html' && /data-nexus-retour/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
assert.deepStrictEqual(autres, [], 'aucune autre page n\'opte');
console.log('6 vérifications passées.');
