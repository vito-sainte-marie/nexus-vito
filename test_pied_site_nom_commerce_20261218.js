// MULTISITE-B1 (18/12/2026) : le pied de page ne nomme que le commerce du site courant, lu une seule fois ; sans nom, « NEXUS … » seul.
// Règle : jamais le nom ni l'identifiant d'un autre site ; chargement, erreur, ligne absente ou nom vide = pied sans nom ni séparateur.
// Épreuve : les fonctions de nexus-auth.js sont exécutées telles quelles dans un contexte vm avec un faux DOM et un faux client (référentiel v1.3, 12.10 : règle, épreuve, mutants).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const auth = lire('nexus-auth.js');
const a = auth.indexOf('function nexusNomPourPied'), b = auth.indexOf('// ════', a);
const BLOC = auth.slice(a, b);
ok(a > 0 && b > a, 'le bloc du pied de page est présent dans nexus-auth.js');

async function scenario(bloc, reponse, appels = 1) {
  const nom = { textContent: 'AVANT' }, groupe = { hidden: true };
  let requetes = 0;
  const doc = { querySelectorAll: s => s === '.nexus-nom-commerce' ? [nom] : s === '.nexus-pied-site' ? [groupe] : [] };
  const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { requetes++; return reponse; } }) }) }) };
  const ctx = vm.createContext({ document: doc, nexusClient: client, console: { error() {}, warn() {} } });
  vm.runInContext(bloc, ctx);
  ctx.employeeTest = { site_id: 'site-fictif' };
  for (let i = 0; i < appels; i++) await vm.runInContext('nexusRemplirNomDuCommerce(employeeTest)', ctx);
  return { texte: nom.textContent, cache: groupe.hidden, requetes };
}
async function epreuves(bloc) {
  let r = await scenario(bloc, { data: { nom_entreprise: 'Commerce Fictif' }, error: null });
  assert.deepStrictEqual(r, { texte: 'Commerce Fictif', cache: false, requetes: 1 }, 'nom présent');
  r = await scenario(bloc, { data: { nom_entreprise: 'Commerce Fictif' }, error: null }, 3);
  assert.strictEqual(r.requetes, 1, 'une seule lecture par chargement');
  for (const reponse of [{ data: null, error: null }, { data: { nom_entreprise: '' }, error: null }, { data: { nom_entreprise: '   ' }, error: null }, { data: { nom_entreprise: null }, error: null }, { data: null, error: { message: 'panne' } }, { data: { nom_entreprise: 'Nom Partiel' }, error: { message: 'panne' } }]) {
    r = await scenario(bloc, reponse);
    assert.strictEqual(r.texte, '', 'sans nom, aucun texte : ' + JSON.stringify(reponse));
    assert.strictEqual(r.cache, true, 'sans nom, le groupe (séparateur compris) reste masqué : ' + JSON.stringify(reponse));
    assert.ok(!/site-fictif|Commerce non identifié/.test(r.texte), 'jamais l\'identifiant du site');
  }
}
const pages = ['Apprentissage', 'Assignations', 'Campagne', 'Carburant-Reception', 'Carburants-Pilotage', 'Carburants', 'Centre-Intelligence', 'FDJ-Analyse', 'FDJ-Manager', 'FDJ', 'Home-Concept', 'Inventaire-Manager', 'Inventaire', 'Mon-Evolution', 'Parametres-Inventaire', 'Parametres-Rappels', 'Progression', 'Radar-Manager', 'Rapport', 'Rayon', 'Resultats-Equipe', 'Tempo', 'Tracabilite', 'Produits', 'Pointage', 'Prise-De-Poste'].map(p => `NEXUS-${p}-v1.html`);
const GROUPE = /<span class="nexus-pied-site" hidden> · <span class="nexus-nom-commerce"><\/span><\/span>/;
function pagesOk(lirePage) {
  pages.forEach(p => {
    const h = lirePage(p), m = /<footer[^>]*>([\s\S]*?)<\/footer>/.exec(h);
    assert.ok(m && GROUPE.test(m[1]), p + ' : le pied porte le groupe .nexus-pied-site masqué par défaut');
    assert.ok((m[1].match(/nexus-nom-commerce/g) || []).length === 1, p + ' : un seul élément de nom dans le pied');
    if (p !== 'NEXUS-Home-Concept-v1.html') assert.ok(/nexus-auth\.js\?v=[0-9a-z-]+/.test(h), p + ' : nexus-auth.js chargé et versionné');
  });
}
(async () => {
  await epreuves(BLOC); ok(true, 'nom présent, sans nom (absent, vide, espaces, nul, erreur) : « NEXUS … » seul, une seule lecture');
  pagesOk(lire); ok(true, 'les 23 pages de la liste (le Journal a quitté la liste le 26/12/2026 : le nom est sur sa ligne d identité) et trois pages déjà équipées portent le même balisage');
  ok(!/\|\|\s*siteId|Commerce non identifié/.test(BLOC), 'plus aucun repli sur l\'identifiant du site dans nexus-auth.js');
  // Mutants
  const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x); return s.replace(x, y); };
  const muter = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
  await muter('le repli sur l\'identifiant du site est rétabli', () => epreuves(sans(BLOC, "return '';\n}\nfunction nexusAfficher", "return 'site-fictif';\n}\nfunction nexusAfficher")));
  await muter('le groupe n\'est jamais masqué', () => epreuves(sans(BLOC, 'el.hidden = !nom;', 'el.hidden = false;')));
  await muter('le groupe n\'est jamais affiché', () => epreuves(sans(BLOC, 'el.hidden = !nom;', 'el.hidden = true;')));
  await muter('le cache de la promesse est retiré (deux lectures)', () => epreuves(sans(BLOC, 'if (!NEXUS_NOM_COMMERCE_PROMESSE) {', 'if (true) {')));
  await muter('un nom d\'espaces est affiché', () => epreuves(sans(BLOC, 'return data.nom_entreprise.trim();', 'return data.nom_entreprise;')));
  await muter('une erreur de lecture affiche un nom', () => epreuves(sans(BLOC, 'if (error || !data ||', 'if (!data ||')));
  await muter('un pied revient en texte brut', () => pagesOk(p => p === 'NEXUS-Tempo-v1.html' ? lire(p).replace(/<span class="nexus-pied-site" hidden>[\s\S]*?<\/span><\/span>/, ' · Commerce Fictif') : lire(p)));
  await muter('le séparateur sort du groupe masqué', () => pagesOk(p => p === 'NEXUS-Inventaire-v1.html' ? lire(p).replace('<span class="nexus-pied-site" hidden> · ', ' · <span class="nexus-pied-site" hidden>') : lire(p)));
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
