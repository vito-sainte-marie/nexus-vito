// Banc de fumée, volet statique : chaque contrôle doit MORDRE. On construit un arbre minimal,
// on vérifie qu'il est conforme, puis on y rejoue les incidents #410 et #448 et quelques mutants :
// chaque mutation doit produire exactement le code d'écart attendu. Sans cette preuve, un
// contrôle vert ne prouverait rien.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const S = require('./outils/banc-fumee/statique.js');

let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };
function arbre(mod) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'banc-'));
  const f = { 'nexus-config.js': 'window.NEXUS_CONFIG={};', 'nexus-auth.js': 'window.NexusAuth={};', 'nexus-build.js': "global.NEXUS_BUILD={commit:'abcdef123456789'};",
    'nexus-modele.js': 'window.NexusModele={};', 'NEXUS-Autre-v1.html': '<html></html>',
    'NEXUS-A-v1.html': '<html><head><script src="nexus-build.js"></script><script src="nexus-config.js"></script><script src="nexus-auth.js?v=1"></script><script src="nexus-modele.js"></script></head><body><a href="NEXUS-Autre-v1.html?x=1">ok</a><a href="https://exemple.fr/x.html">ext</a></body></html>' };
  if (mod) mod(f);
  for (const k of Object.keys(f)) fs.writeFileSync(path.join(d, k), f[k]);
  return d;
}
const codes = e => e.map(x => x.code).sort().join(',');

ok('arbre sain : aucun écart', () => assert.strictEqual(codes(S.tout(arbre(), 'abcdef123456789')), ''));
ok('#448 : config absente', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('<script src="nexus-config.js"></script>', ''); }))), 'CONFIG_ABSENTE'));
ok('#448 : config après auth', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('<script src="nexus-config.js"></script>', '').replace('<script src="nexus-modele.js">', '<script src="nexus-config.js"></script><script src="nexus-modele.js">'); }))), 'CONFIG_APRES_AUTH'));
ok('#448 : config en defer, auth synchrone', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'defer src="nexus-config.js"'); }))), 'CONFIG_DEFER_AUTH_SYNC'));
ok('config en defer avant auth en defer : accepté', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'defer src="nexus-config.js"').replace('src="nexus-auth.js?v=1"', 'defer src="nexus-auth.js?v=1"'); }))), ''));
ok('config en async', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'async src="nexus-config.js"'); }))), 'CONFIG_ASYNC'));
ok('#410 : document.write dans un script defer', () => assert.strictEqual(codes(S.documentWriteSousDefer(arbre(f => { f['nexus-modele.js'] = "document.write('<script src=\"x.js\"><\\/script>');"; f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-modele.js"', 'defer src="nexus-modele.js"'); }))), 'DOCUMENT_WRITE_SOUS_DEFER'));
ok('document.write dans un script synchrone : toléré', () => assert.strictEqual(codes(S.documentWriteSousDefer(arbre(f => { f['nexus-modele.js'] = "document.write('<script src=\"x.js\"><\\/script>');"; }))), ''));
ok('script local absent', () => assert.strictEqual(codes(S.scriptsPresents(arbre(f => { delete f['nexus-modele.js']; }))), '' + 'SCRIPT_ABSENT' === 'SCRIPT_ABSENT' ? 'SCRIPT_ABSENT' : ''));
ok('lien cassé', () => assert.strictEqual(codes(S.liens(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('NEXUS-Autre-v1.html?x=1', 'NEXUS-Disparue-v1.html?x=1'); }))), 'LIEN_CASSE'));
ok('navigation littérale cassée', () => assert.strictEqual(codes(S.liens(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('</body>', "<script>location.href='NEXUS-Fantome-v1.html'</script></body>"); }))), 'LIEN_CASSE'));
ok('build d\'un autre commit', () => assert.strictEqual(codes(S.buildCorrespond(arbre(), 'ffffffffffff0000')), 'BUILD_AUTRE_COMMIT'));
ok('build absent', () => assert.strictEqual(codes(S.buildCorrespond(arbre(f => { delete f['nexus-build.js']; }), 'abcdef123456789')), 'BUILD_ABSENT'));
console.log(n + ' épreuves passées');
