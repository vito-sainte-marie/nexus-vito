// Banc de fumée, volet statique : chaque contrôle doit MORDRE. On construit un arbre minimal,
// on vérifie qu'il est conforme, puis on y rejoue les incidents #448 et #410 et quelques mutants :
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
ok('#410 : config absente', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('<script src="nexus-config.js"></script>', ''); }))), 'CONFIG_ABSENTE'));
ok('#410 : config après auth', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('<script src="nexus-config.js"></script>', '').replace('<script src="nexus-modele.js">', '<script src="nexus-config.js"></script><script src="nexus-modele.js">'); }))), 'CONFIG_APRES_AUTH'));
ok('#410 : config en defer, auth synchrone', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'defer src="nexus-config.js"'); }))), 'CONFIG_DEFER_AUTH_SYNC'));
ok('config en defer avant auth en defer : accepté', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'defer src="nexus-config.js"').replace('src="nexus-auth.js?v=1"', 'defer src="nexus-auth.js?v=1"'); }))), ''));
ok('config en async', () => assert.strictEqual(codes(S.configAvantAuth(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-config.js"', 'async src="nexus-config.js"'); }))), 'CONFIG_ASYNC'));
ok('#448 : document.write dans un script defer', () => assert.strictEqual(codes(S.documentWriteSousDefer(arbre(f => { f['nexus-modele.js'] = "document.write('<script src=\"x.js\"><\\/script>');"; f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('src="nexus-modele.js"', 'defer src="nexus-modele.js"'); }))), 'DOCUMENT_WRITE_SOUS_DEFER'));
ok('document.write dans un script synchrone : toléré', () => assert.strictEqual(codes(S.documentWriteSousDefer(arbre(f => { f['nexus-modele.js'] = "document.write('<script src=\"x.js\"><\\/script>');"; }))), ''));
ok('script local absent', () => assert.strictEqual(codes(S.scriptsPresents(arbre(f => { delete f['nexus-modele.js']; }))), '' + 'SCRIPT_ABSENT' === 'SCRIPT_ABSENT' ? 'SCRIPT_ABSENT' : ''));
ok('lien cassé', () => assert.strictEqual(codes(S.liens(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('NEXUS-Autre-v1.html?x=1', 'NEXUS-Disparue-v1.html?x=1'); }))), 'LIEN_CASSE'));
ok('navigation littérale cassée', () => assert.strictEqual(codes(S.liens(arbre(f => { f['NEXUS-A-v1.html'] = f['NEXUS-A-v1.html'].replace('</body>', "<script>location.href='NEXUS-Fantome-v1.html'</script></body>"); }))), 'LIEN_CASSE'));
ok('build d\'un autre commit', () => assert.strictEqual(codes(S.buildCorrespond(arbre(), 'ffffffffffff0000')), 'BUILD_AUTRE_COMMIT'));
ok('build absent', () => assert.strictEqual(codes(S.buildCorrespond(arbre(f => { delete f['nexus-build.js']; }), 'abcdef123456789')), 'BUILD_ABSENT'));

// Critère de renvoi par rôle (guardian #409) : jugé sur des observations simulées, sans navigateur.
const { evaluerRenvoi } = require('./outils/banc-fumee/roles.js');
const renvoiOK = { urlFinale: 'https://x.pages.dev/NEXUS-App-v1?garde=gestion', cheminFinal: '/NEXUS-App-v1', cible: 'NEXUS-Paye-v1.html', titreCible: 'NEXUS Paye', titre: 'NEXUS', bannierePresente: true, nomsBase: ['employees'], nomsPage: [] };
ok('renvoi : garde=gestion dans l\'URL, rien de la page interdite : accepté', () => assert.strictEqual(evaluerRenvoi(renvoiOK).etat, 'RENVOYE'));
ok('renvoi : Accueil sans paramètre mais avec #nexus-message-garde : accepté', () => assert.strictEqual(evaluerRenvoi({ ...renvoiOK, urlFinale: 'https://x.pages.dev/NEXUS-App-v1' }).etat, 'RENVOYE'));
ok('renvoi : Accueil sans bannière ni paramètre : ROLE_ACCES_OUVERT', () => assert.deepStrictEqual(evaluerRenvoi({ ...renvoiOK, urlFinale: 'https://x.pages.dev/NEXUS-App-v1', bannierePresente: false }).codes, ['ROLE_ACCES_OUVERT']));
ok('renvoi : requête propre à la page interdite avant le renvoi : ROLE_REQUETE_AVANT_RENVOI', () => assert.deepStrictEqual(evaluerRenvoi({ ...renvoiOK, nomsPage: ['employees', 'paye_periodes'] }).codes, ['ROLE_REQUETE_AVANT_RENVOI']));
ok('renvoi : prise de poste requise = ni vert ni rouge', () => assert.strictEqual(evaluerRenvoi({ ...renvoiOK, urlFinale: 'https://x/NEXUS-Prise-De-Poste-v1?retour=x', cheminFinal: '/NEXUS-Prise-De-Poste-v1' }).etat, 'PRISE_DE_POSTE_REQUISE'));
// MUTANT : garde nexusRequireGestion retirée sur Paye -> la page reste affichée, ses requêtes partent : le banc doit rougir.
ok('MUTANT garde retirée sur Paye : le banc rougit', () => {
  const r = evaluerRenvoi({ urlFinale: 'https://x.pages.dev/NEXUS-Paye-v1', cheminFinal: '/NEXUS-Paye-v1', cible: 'NEXUS-Paye-v1.html', titreCible: 'NEXUS Paye', titre: 'NEXUS Paye', bannierePresente: false, nomsBase: ['employees'], nomsPage: ['employees', 'paye_periodes'] });
  assert.strictEqual(r.etat, 'ROUGE'); assert.deepStrictEqual(r.codes.sort(), ['ROLE_ACCES_OUVERT', 'ROLE_CONTENU_GESTION_AFFICHE', 'ROLE_REQUETE_AVANT_RENVOI']);
});
// Sonde d'origine : 403 = parcours non exécutés (VERT PARTIEL), jamais vert, jamais rouge pour des droits.
const { evaluerSonde, jouer } = require('./outils/banc-fumee/roles.js');
const { evaluerPageModifiee } = require('./outils/banc-fumee/roles.js');
const cc = r => r.map(x => x.code).join(',');
const sain = { globauxManquants: [], erreursJs: [], erreursTolerees: [], contenus: [{ selecteur: '#a', justification: 'j', taille: 12, absentPresent: false }] };
ok('page modifiée saine : aucun écart', () => assert.strictEqual(cc(evaluerPageModifiee(sain)), ''));
ok('page modifiée : global absent', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, globauxManquants: ['NexusX'] })), 'PAGE_MODIFIEE_GLOBAL_ABSENT'));
ok('page modifiée : erreur JS non tolérée', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, erreursJs: ['boom'] })), 'PAGE_MODIFIEE_ERREUR_JS'));
ok('page modifiée : erreur JS tolérée par reference.json', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, erreursJs: ['boom ici'], erreursTolerees: ['boom'] })), ''));
ok('page modifiée : sélecteur introuvable', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, contenus: [{ ...sain.contenus[0], taille: -1 }] })), 'PAGE_MODIFIEE_CONTENU_ABSENT'));
ok('page modifiée : sélecteur vide', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, contenus: [{ ...sain.contenus[0], taille: 0 }] })), 'PAGE_MODIFIEE_CONTENU_ABSENT'));
ok('page modifiée : indicateur de chargement encore présent', () => assert.strictEqual(cc(evaluerPageModifiee({ ...sain, contenus: [{ ...sain.contenus[0], absent: '.l', absentPresent: true }] })), 'PAGE_MODIFIEE_CONTENU_ABSENT'));
ok('sonde : 403 = ORIGINE_NON_AUTORISEE', () => assert.strictEqual(evaluerSonde(403).etat, 'ORIGINE_NON_AUTORISEE'));
ok('sonde : 204 = ORIGINE_AUTORISEE', () => assert.strictEqual(evaluerSonde(204).etat, 'ORIGINE_AUTORISEE'));
ok('sonde : 500 ou absence de réponse = inconclusive (les parcours sont joués)', () => { assert.strictEqual(evaluerSonde(500).etat, 'SONDE_INCONCLUSIVE'); assert.strictEqual(evaluerSonde(undefined).etat, 'SONDE_INCONCLUSIVE'); });
console.log(n + ' épreuves passées');
(async () => {
  const orig = global.fetch; global.fetch = async (u, o) => (o && o.method === 'OPTIONS') ? { status: 403 } : { text: async () => 'window.X="https://abcdefgh.supabase.co"' };
  try { const r = await jouer(null, 'https://x.nexus-test-ddf.pages.dev', { NEXUS_TEST_MANAGER_PIN: 'x' }); assert.strictEqual(r.ecarts.length, 0); assert.strictEqual(r.lignes.filter(l => l.includes('origine non autorisée') && l.includes(' : SAUTÉ')).length, 5); } finally { global.fetch = orig; }
  console.log('  ok — sonde 403 : les 5 parcours sont SAUTÉ « origine non autorisée », aucun écart rouge');
  // Mutant « origine retirée » (option A, #409) : le serveur local est sur http://127.0.0.1:4173 ; si cette origine sort de
  // ORIGINES_AUTORISEES, la sonde rend 403 → 4 parcours SAUTÉS, aucun écart, donc le verdict du banc est VERT PARTIEL (ni vert, ni rouge).
  const orig2 = global.fetch; let origineSondee = null;
  global.fetch = async (u, o) => { if (o && o.method === 'OPTIONS') { origineSondee = o.headers.Origin; return { status: 403 }; } return { text: async () => 'window.X="https://abcdefgh.supabase.co"' }; };
  try {
    const r = await jouer(null, 'http://127.0.0.1:4173', { NEXUS_TEST_MANAGER_PIN: 'x', NEXUS_TEST_CREATEUR_PIN: 'x', NEXUS_TEST_EMPLOYEE_A_PIN: 'x', NEXUS_TEST_EMPLOYEE_B_PIN: 'x' });
    assert.strictEqual(origineSondee, 'http://127.0.0.1:4173');
    assert.strictEqual(r.ecarts.length, 0);
    const sautes = r.lignes.filter(l => l.includes(' : SAUTÉ')).length; assert.strictEqual(sautes, 5);
    // même règle de verdict que banc-fumee.js : écarts → ROUGE ; sinon SAUTÉ → VERT PARTIEL ; sinon VERT
    const verdict = r.ecarts.length ? 'ROUGE' : (sautes ? 'VERT PARTIEL' : 'VERT'); assert.strictEqual(verdict, 'VERT PARTIEL');
  } finally { global.fetch = orig2; }
  console.log('  ok — mutant « origine 127.0.0.1:4173 retirée » : VERT PARTIEL (5 parcours SAUTÉS, 0 écart)');
  const src = require('fs').readFileSync(require('path').join(__dirname, 'outils/banc-fumee/banc-fumee.js'), 'utf8');
  const yml = require('fs').readFileSync(require('path').join(__dirname, '.github/workflows/banc-fumee.yml'), 'utf8');
  assert.ok(/--port/.test(src) && /listen\(port \|\| 0/.test(src), 'banc-fumee.js : --port absent');
  assert.ok(/jouer\(browser, base,/.test(src) && /sansParcours/.test(src), 'banc-fumee.js : les parcours doivent être joués sur la base servie (base), sauf --sans-parcours');
  assert.ok(/--dir "\$RUNNER_TEMP\/arbre" --port 4173/.test(yml), 'workflow : volet 1 sans --port 4173');
  assert.ok(/--base "\$ALIAS_CONNEXION" --sans-parcours/.test(yml), 'workflow : volet 2 doit passer --sans-parcours');
  console.log('  ok — port 4173 fixé au volet 1, volet 2 sans rejeu des parcours');
})().catch(e => { console.error('ÉCHEC sonde 403 :', e.message); process.exit(1); });
