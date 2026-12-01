// Coquille #409, étape 1 : pendant le chargement, le bandeau de recette pose sa marge par une feuille synchrone
// (sinon la page naît à 0 px puis descend de 30 px / 46 px). Jamais hors de l'environnement « test ».
const assert = require('assert'), fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, 'nexus-bandeau-environnement.js'), 'utf8');

function piste(env, etat) {
  const styles = [], racine = { style: {} };
  const doc = { readyState: etat, documentElement: racine, body: null, head: { appendChild(n) { styles.push(n); } },
    getElementById: () => null, addEventListener: () => {}, createElement: () => ({ style: {}, setAttribute() {}, textContent: '' }) };
  const fen = { NEXUS_CONFIG: env ? { environnement: env } : null, addEventListener: () => {} };
  fen.window = fen;
  new Function('window', 'document', SRC)(fen, doc);
  return styles;
}

const t = piste('test', 'loading');
assert.strictEqual(t.length, 1, 'une feuille posée pendant le chargement en « test »');
assert.ok(/html\{margin-top:30px\}/.test(t[0].textContent), 'marge de 30 px en large');
assert.ok(/max-width:480px\)\{html\{margin-top:46px\}/.test(t[0].textContent), 'marge de 46 px en étroit');
assert.strictEqual(piste('test', 'complete').length, 0, 'page déjà chargée : la mesure suffit');
assert.strictEqual(piste('production', 'loading').length, 0, 'rien en production');
assert.strictEqual(piste(null, 'loading').length, 0, 'rien sans configuration');
assert.strictEqual(piste('staging', 'loading').length, 0, 'égalité stricte à « test »');
console.log('6 vérifications passées.');

// La piste doit aussi exister dans <head> au build (les balises du bandeau sont en fin de <body>, après le premier rendu).
(function () {
  const g = require('fs').readFileSync(require('path').join(__dirname, 'outils', 'generer-config.js'), 'utf8');
  const assert = require('assert');
  assert(/PISTE_BANDEAU/.test(g) && /env !== 'test'/.test(g), 'generer-config doit poser la piste en test seulement');
  assert(/replace\('<\/head>'/.test(g), 'la piste doit être posée dans <head>');
  console.log('2 vérifications de génération passées.');
})();
