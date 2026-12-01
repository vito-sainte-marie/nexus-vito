// Étape 3 coquille Carburants-Pilotage (#409) : la pastille de statut occupe sa place dès le
// premier rendu avec le libellé du vocabulaire ; une lecture en cours ou en erreur n'est jamais « Non saisi ».
const assert = require('assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
const vocabSrc = fs.readFileSync(path.join(__dirname, 'nexus-vocabulaire.js'), 'utf8');
const w = {}; new Function('window', vocabSrc)(w);
const lib = w.NexusVocab.statutReleve.lecture;
assert.strictEqual(lib, 'Lecture du relevé…');
assert.notStrictEqual(lib, 'Non saisi');
const m = html.match(/<span class="relever-statut lecture" id="releveStatutJour">([^<]*)<\/span>/);
assert.ok(m, 'la pastille doit exister avec un contenu initial');
assert.strictEqual(m[1], lib, 'le libellé du HTML suit nexus-vocabulaire.js');
assert.ok(/<script src="nexus-vocabulaire\.js[^"]*"><\/script>/.test(html), 'le vocabulaire est chargé par la page');
assert.ok(/\.relever-statut\.lecture\{/.test(html), 'style neutre de la lecture');
assert.ok(!/id="releveStatutJour"[^>]*>Non saisi</.test(html), 'jamais « Non saisi » au premier rendu');
console.log('6 vérifications passées.');
