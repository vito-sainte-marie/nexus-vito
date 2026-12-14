// Refonte Brief R2-b (fiche #409 7460870532, validée 7460888762) : le bloc Impact ventile par nature, ne somme jamais entre natures,
// ne dit plus « 0 € » quand rien n'est chiffré. Vrai module, vrai rendu de la page, données fictives.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, ko = 0;
const t = (n, f) => { try { f(); ok++; console.log('  ok   ' + n); } catch (e) { ko++; process.exitCode = 1; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(lire('nexus-impact-natures.js'), g);
const N = g.NexusImpactNatures;
const d = (moteur, ruleId, impact_eur) => ({ moteur, ruleId, impact_eur });
const CONNUES = [['produits', 'R4-RENFORT-A'], ['produits', 'R3-HAUSSE'], ['produits', 'R2-BAISSE'], ['marge', 'R5-MARGE-ECART'], ['caisse', 'R-CAISSE-ECART'], ['stock', 'R-STOCK-RAYON'],
  ['scanner_tarifaire', 'S1-VENTE-PERTE'], ['scanner_tarifaire', 'S1-HAUSSE-PA'], ['fdj', 'FDJ-ECART-CAISSE'], ['fdj', 'FDJ-CROISSANCE'], ['fdj', 'FDJ-JOUR-RECUL'], ['fdj', 'FDJ-STOCK-RUPTURE'], ['fdj', 'FDJ-STOCK-VIGILANCE']];
t('libellés validés par Guardian, un par nature', () => {
  const lib = (m, r) => N.nature(d(m, r)).libelle;
  assert.strictEqual(lib('produits', 'R4-RENFORT-A'), "Chiffre d'affaires à sécuriser"); assert.strictEqual(lib('produits', 'R3-HAUSSE'), 'Hausse de CA constatée');
  assert.strictEqual(lib('marge', 'R5-MARGE-ECART'), 'Marge récupérable (hypothèse)'); assert.strictEqual(lib('produits', 'R2-BAISSE'), "Baisse de chiffre d'affaires");
  assert.strictEqual(lib('caisse', 'R-CAISSE-ECART'), 'Écarts de caisse'); assert.strictEqual(lib('stock', 'R-STOCK-RAYON'), 'Risque stock estimé, valorisé au prix de vente, avant comptage');
  assert.ok(/^Impact FDJ : écart de caisse$/.test(lib('fdj', 'FDJ-ECART-CAISSE')), 'la nature FDJ est écrite');
});
t('aucune nature connue ne tombe dans « Autres décisions chiffrées »', () => {
  CONNUES.forEach(([m, r]) => assert.notStrictEqual(N.nature(d(m, r)).cle, N.AUTRES_CLE, m + '|' + r + ' est tombée dans Autres'));
  assert.strictEqual(N.nature(d('inconnu', 'X')).libelle, 'Autres décisions chiffrées'); assert.strictEqual(N.nature(d('coach', 'COACH-X')).cle, N.AUTRES_CLE);
});
t('les règles FDJ du moteur sont toutes nommées (une nouvelle règle FDJ fait échouer ce test)', () => {
  const src = lire('nexus-fdj-moteur.js'); const types = [...new Set([...src.matchAll(/type: '(FDJ-[A-Z-]+)'/g)].map(m => m[1]))];
  assert.ok(types.length >= 5, 'règles FDJ non trouvées'); types.forEach(r => assert.notStrictEqual(N.nature(d('fdj', r)).cle, N.AUTRES_CLE, r + ' non nommée'));
});
t('les règles produits du Conseiller sont toutes connues', () => {
  const src = lire('nexus-conseiller.js'); const r = [...new Set([...src.matchAll(/rule_id: '(R\d-[A-Z-]+)'/g)].map(m => m[1]))];
  r.filter(x => !/^R5/.test(x)).forEach(x => assert.notStrictEqual(N.nature(d('produits', x)).cle, N.AUTRES_CLE, x));
});
t('chaque ligne = somme de ses seules décisions sources ; aucune somme entre natures', () => {
  const ds = [d('produits', 'R4-RENFORT-A', 1000), d('produits', 'R4-RENFORT-A', 250), d('marge', 'R5-MARGE-ECART', 400), d('stock', 'R-STOCK-RAYON', 90), d('caisse', 'R-CAISSE-ECART', 12.5), d('fdj', 'FDJ-CROISSANCE', 0), d('x', 'y', -5)];
  const l = N.ventiler(ds), par = k => l.find(x => x.cle === k);
  assert.strictEqual(par('ca_a_securiser').total, 1250); assert.strictEqual(par('ca_a_securiser').nb, 2); assert.strictEqual(par('marge_recuperable').total, 400);
  assert.strictEqual(par('risque_stock').total, 90); assert.strictEqual(par('ecarts_caisse').total, 12.5);
  assert.strictEqual(l.length, 4, 'montants nuls ou négatifs : jamais chiffrés');
  assert.ok(!('total' in l) && !l.some(x => x.cle === 'total' || x.libelle === 'Total'), 'pas de total général');
});
t('rendu de la page : une ligne par nature, aucun total, message du « 0 € »', () => {
  const page = lire('NEXUS-Brief-v1.html');
  const i = page.indexOf('function renderImpact'), j = page.indexOf('// RAPPORT PDF', i);
  const src = page.slice(i, j).replace(/\n\s*\/\/ -+\s*$/, '');
  const f = vm.runInContext('(' + src.replace(/^function renderImpact/, 'function') .replace(/\}\s*$/, '}') + ')', Object.assign(g, {}));
  const html = f({ impact: { natures: N.ventiler([d('produits', 'R4-RENFORT-A', 1000), d('marge', 'R5-MARGE-ECART', 400)]), delai: 'Cette semaine', confianceGlobale: 'x' } });
  assert.ok(/data-nature="ca_a_securiser"[^]*1[\s\u202f\u00a0]000 €/.test(html) && /data-nature="marge_recuperable"[^]*400 €/.test(html));
  assert.ok(!/1[\s\u202f\u00a0]?400/.test(html), 'somme entre natures rendue'); assert.ok(!/Gain potentiel|Risque financier non traité/.test(html));
  const vide = f({ impact: { natures: [], delai: 'Cette semaine', confianceGlobale: 'x' } });
  assert.ok(vide.includes("Aucune des décisions affichées ne porte de montant chiffré. Ce n'est pas une absence de risque.") && !/0 €/.test(vide));
});
t('PDF : une ligne par nature, plus de « Gain potentiel » ni « Risque identifié »', () => {
  const page = lire('NEXUS-Brief-v1.html');
  assert.ok(!/ligneCle\('Gain potentiel'|ligneCle\('Risque identifié'/.test(page)); assert.ok(/brief\.impact\.natures\.forEach\(n => c\.ligneCle\(n\.libelle \+ \(n\.qualif/.test(page));
});
t('aucune formule : gain, risque et le partage par état restent calculés comme avant', () => {
  const page = lire('NEXUS-Brief-v1.html');
  assert.ok(/const gain = decisions\.filter\(p => NexusEtatsConseiller\.gain\(p\.etat\)\)\.reduce\(\(s, p\) => s \+ \(p\.impact_eur \|\| 0\), 0\);/.test(page));
  assert.ok(/<script defer src="nexus-impact-natures\.js[^"]*"><\/script>/.test(page));
});
t('risque stock : mention « valorisé au prix de vente, avant comptage » dans le moteur des secteurs', () => {
  const s = lire('nexus-secteurs-moteur.js'); assert.ok((s.match(/valorisé au prix de vente, avant comptage/g) || []).length === 2);
});
t('qualification par ligne (RÉEL / ESTIMÉ), plus de badge global ni de phrase « estimations » fausse', () => {
  const q = ds => N.ventiler(ds).map(l => l.qualif).join(',');
  assert.strictEqual(q([d('produits', 'R4-RENFORT-A', 1), d('produits', 'R3-HAUSSE', 1), d('produits', 'R2-BAISSE', 1), d('caisse', 'R-CAISSE-ECART', 1), d('fdj', 'FDJ-ECART-CAISSE', 1)]), 'reel,reel,reel,reel,reel');
  assert.strictEqual(q([d('marge', 'R5-MARGE-ECART', 1), d('stock', 'R-STOCK-RAYON', 1), d('scanner_tarifaire', 'S1-HAUSSE-PA', 1)]), 'estime,estime,estime');
  assert.strictEqual(N.ventiler([d('x', 'y', 5)])[0].qualif, null, 'Autres : pas d\'étiquette');
  const page = lire('NEXUS-Brief-v1.html'), i = page.indexOf('function renderImpact'), rend = page.slice(i, page.indexOf('// RAPPORT PDF', i));
  assert.ok(!/badge-estime">estimé<\/span><\/div>\s*<div id="impactNatures"/.test(rend) && !/Ce sont des estimations/.test(rend), 'badge global ou phrase « estimations » encore là');
  const f = vm.runInContext('(' + rend.replace(/\n\s*\/\/ -+\s*$/, '').replace(/^function renderImpact/, 'function') + ')', g);
  const h = f({ impact: { natures: N.ventiler([d('produits', 'R4-RENFORT-A', 1000), d('marge', 'R5-MARGE-ECART', 400)]), delai: 'x', confianceGlobale: 'x' } });
  assert.ok(/ca_a_securiser[^]*badge-real">réel/.test(h) && /marge_recuperable[^]*badge-estime">estimé/.test(h)); assert.ok(/elles ne s'additionnent pas/.test(h));
  assert.ok(!/elles ne s'additionnent pas/.test(f({ impact: { natures: [], delai: 'x', confianceGlobale: 'x' } })), 'cas vide : la phrase de pied n\'a pas de sens');
});
t('toute nature connue porte une étiquette (seule « Autres » n\'en a pas)', () => {
  CONNUES.forEach(([m, r]) => { const n = N.nature(d(m, r)); assert.ok(N.qualification(n.cle) === 'reel' || N.qualification(n.cle) === 'estime', m + '|' + r + ' (' + n.cle + ') sans étiquette'); });
  assert.strictEqual(N.qualification(N.AUTRES_CLE), null);
  const q = r => N.qualification(N.nature(d('fdj', r)).cle);
  assert.strictEqual(q('FDJ-CROISSANCE'), 'reel'); assert.strictEqual(q('FDJ-JOUR-RECUL'), 'reel'); assert.strictEqual(q('FDJ-STOCK-RUPTURE'), 'estime');
  assert.strictEqual(N.qualification(N.nature(d('scanner_tarifaire', 'S1-VENTE-PERTE')).cle), 'reel');
});
console.log(`\n${ok} réussies, ${ko} en échec`);
