// H1 : l'accueil ne dépend plus d'une lecture de cible ; toute page qui appelle NexusCibleMarge le charge. Node pur, aucune base.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
let n = 0;
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const scripts = f => [...lire(f).matchAll(/<script[^>]+src="([^"?]+)/g)].map(m => m[1]);
const ok = (nom, f) => { f(); n++; };

// 1. Dépendances : une page qui charge nexus-cible-marge.js a ses deux dépendances, et le module précède ses lecteurs.
const PAGES = ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Radar-Manager-v1.html', 'NEXUS-Rayon-v1.html', 'NEXUS-Produits-v1.html'];
PAGES.forEach(p => ok(p, () => {
  const s = scripts(p), i = s.indexOf('nexus-cible-marge.js');
  assert(i >= 0, p + ' ne charge pas nexus-cible-marge.js');
  if (p !== 'NEXUS-App-v1.html') {
    assert(s.includes('nexus-politique-tarifaire.js'), p + ' sans nexus-politique-tarifaire.js');
    assert(s.includes('nexus-politique-tarifaire-registres.js'), p + ' sans registres');
  }
  ['nexus-indice.js', 'nexus-app-donnees.js', 'nexus-brief-donnees.js'].forEach(l => {
    const j = s.indexOf(l); if (j >= 0) assert(i < j, p + ' : cible-marge doit précéder ' + l);
  });
}));

// 2. L'accueil n'appelle plus de lecture réseau de la cible.
ok('app-donnees sans charger', () => assert(!/NexusCibleMarge\.charger\(/.test(lire('nexus-app-donnees.js'))));

// 3. Exécution : calculerCandidatsHome rend non_evalue, sans réseau.
ok('calculerCandidatsHome non_evalue', () => {
  const ctx = { console };
  ctx.global = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lire('nexus-cible-marge.js'), ctx);
  let cibleRecue = 'jamais';
  ctx.NexusConseillerDonnees = { chargerProduitsLignes: async () => ({ toutes: [{ id: 1 }], sansAppel: [{ id: 1 }] }) };
  ctx.NexusMargeOfficielle = { charger: async () => ({ etat: 'attente' }) };
  ctx.NexusIndice = { calculerFacteurs: (rows, o) => { cibleRecue = o.cibleMarge; return { ok: true }; } };
  ctx.NexusConseiller = { calculerCandidatsProduits: () => [], normaliserProduit: x => x };
  vm.runInContext(lire('nexus-app-donnees.js'), ctx);
  return ctx.NexusAppDonnees.calculerCandidatsHome({}, 'S1', 'manager').then(r => {
    assert.strictEqual(r.cibleRes.etat, 'non_evalue');
    assert.strictEqual(cibleRecue, null);
    console.log('OK ' + n + ' vérifications (+ exécution)');
  });
});
