// PULSE-02 : la règle « date des données la plus récente » vit à un seul endroit et Brief l'appelle depuis ce module.
// Épreuve avant/après : la règle d'origine de Brief (copiée de la version de production, db22042) et le module partagé
// rendent le même résultat sur les mêmes entrées ; la page Brief n'en garde aucune copie.
const fs = require('fs'), path = require('path'), assert = require('assert');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const g = {}; new Function('window', 'global', lire('nexus-date-donnees.js'))(g, g);
const M = g.NexusDateDonnees;
// Règle d'origine, telle qu'elle figurait dans NEXUS-Brief-v1.html avant PULSE-02 (référence figée de l'épreuve).
function avant(brief) {
  const dates = ((brief && brief.axes) || []).filter(x => x.confiance === 'RÉEL').map(x => x.lecture && x.lecture.donnees && (x.lecture.donnees.dateVentes || x.lecture.donnees.date)).filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || '')).map(d => d.slice(0, 10)).sort();
  return dates.length ? dates[dates.length - 1] : null;
}
const ax = (c, d) => ({ confiance: c, lecture: { donnees: d } });
const cas = [
  null, {}, { axes: [] },
  { axes: [ax('RÉEL', { date: '2026-12-10' }), ax('RÉEL', { date: '2026-12-12', dateVentes: '2026-12-11' }), ax('RÉEL', { date: '2026-12-09' })] },
  { axes: [ax('ESTIMÉ', { date: '2026-12-13' }), ax('RÉEL', { date: '2026-12-08' })] },
  { axes: [ax('RÉEL', { date: 'hier' }), ax('RÉEL', { date: null }), ax('RÉEL', {}), { confiance: 'RÉEL' }] },
  { axes: [ax('RÉEL', { date: '2026-12-10T08:00:00Z' })] },
];
let n = 0;
cas.forEach((b, i) => { assert.strictEqual(M.recente(b && b.axes), avant(b), 'cas ' + i); n++; });
console.log('OK ' + n + ' entrées : le module rend le résultat de la règle d\'origine');
assert.strictEqual(M.formater('2026-12-13'), '13/12/2026'); assert.strictEqual(M.formater('hier'), null); assert.strictEqual(M.formater(null), null);
console.log('OK formatage jj/mm/aaaa, repli null');
const brief = lire('NEXUS-Brief-v1.html');
assert(/function dateDonneesRecente\(brief\)\s*\{\s*return NexusDateDonnees\.recente\(/.test(brief), 'Brief doit déléguer au module');
assert(!/\.filter\(x => x\.confiance === 'RÉEL'\)\.map\(x => x\.lecture && x\.lecture\.donnees && \(x\.lecture\.donnees\.dateVentes/.test(brief), 'aucune copie de la règle dans Brief');
assert(/nexus-date-donnees\.js\?v=/.test(brief), 'Brief charge le module');
console.log('OK Brief délègue et ne garde aucune copie');
// Mutant : une règle qui prend la plus ancienne au lieu de la plus récente doit être détectée.
const mut = lire('nexus-date-donnees.js').replace('dates[dates.length - 1]', 'dates[0]');
const gm = {}; new Function('window', 'global', mut)(gm, gm);
assert.notStrictEqual(gm.NexusDateDonnees.recente(cas[3].axes), avant(cas[3]), 'le mutant doit être tué');
console.log('OK mutant « plus ancienne date » tué');
