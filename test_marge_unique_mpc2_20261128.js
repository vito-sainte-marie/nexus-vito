// Lot MP-C2 « une seule marge de station » (Guardian 7248465020, 28/11/2026). Test seulement, aucune migration.
// Vrais modules, données fictives. Même jeu (produit d'appel + démarque + opération de caisse) dans Produits, Indice
// (Accueil, Radar), Brief et Tempo : même marge, même taux. Les recommandations gardent leur filtre.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let n = 0;
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const sb = { console }; sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js', 'nexus-indice.js', 'nexus-tempo.js', 'nexus-conseiller-donnees.js', 'nexus-brief-donnees.js']
  .forEach(f => vm.runInContext(lire(f), sb, { filename: f }));
const PM = sb.NexusProduitsMesure, IDX = sb.NexusIndice, CD = sb.NexusConseillerDonnees, BD = sb.NexusBriefDonnees;
const T = sb.NexusTempo || sb.NEXUS_TEMPO || sb.window.NexusTempo;
const D = '2026-10-05', F = '2026-11-09';
const L = (article, ca, marge, qte, extra) => Object.assign({ site: 'vito', periode_debut: D, periode_fin: F, categorie: 'Rayon A', article, code_barres: null, ca, marge, quantite: qte, prix_achat: null, tva: 20 }, extra || {});
const jeu = () => [
  L('Article A', 1000, 300, 100),
  L('Article B', 500, 100, 50),
  L('APPEL Lait', 200, 10, 200),                        // produit d'appel (commerce)
  L('12-10-2026 ACOMPTE client', 400, 400, 1),          // opération de caisse
  L('10-11-2026 PERIMES YAOURTS', 80, 20, 40, { prix_achat: 1.5 }), // démarque
];
const t = async (nom, f) => { await f(); n++; console.log('OK ' + nom); };

(async () => {
  const d = PM.margeDirectrice(jeu(), []);
  await t('Produits : le produit d\'appel est dans la marge, caisse et démarque dehors', () => {
    assert.strictEqual(d.etat, 'calculable');
    assert.strictEqual(d.ca_commercial, 1700);
    assert.strictEqual(d.marge, 410);
  });
  await t('Indice (Accueil, Radar) et Brief : même taux que Produits', () => {
    const f = IDX.calculerFacteurs(jeu(), { natures: [] });
    assert.ok(Math.abs(f.margeReelle - d.taux) < 1e-12, f.margeReelle + ' vs ' + d.taux);
  });
  await t('Tempo : même CA, même marge, même taux', () => {
    const an = r => sb.NexusPeriodes.analyserPeriodes(r, { appariement: 'dernieres' });
    const r = T.resumerMargeImport(jeu(), ['APPEL Lait'], an, { mesure: PM, natures: [] });
    assert.strictEqual(r.etat, 'ok');
    assert.strictEqual(r.ca, d.ca_commercial);
    assert.strictEqual(r.marge, d.marge);
    assert.ok(Math.abs(r.taux - d.taux) < 1e-12);
  });
  await t('natures en échec (null) : non calculable partout', () => {
    const nc = PM.margeDirectrice(jeu(), null);
    assert.strictEqual(nc.etat, 'non_calculable'); assert.strictEqual(nc.taux, null);
    assert.strictEqual(IDX.calculerFacteurs(jeu(), { natures: null }).margeReelle, null);
    const an = r => sb.NexusPeriodes.analyserPeriodes(r, { appariement: 'dernieres' });
    assert.notStrictEqual(T.resumerMargeImport(jeu(), [], an, { mesure: PM, natures: null }).etat, 'ok');
  });
  await t('chargerProduitsLignes : une seule lecture products, toutes + sansAppel', async () => {
    const vus = [];
    const client = { from: tb => {
      vus.push(tb);
      const q = { select: () => q, eq: () => q, order: () => q,
        range: () => Promise.resolve({ data: tb === 'products' ? jeu() : [{ article: 'APPEL Lait' }], error: null }) };
      q.then = undefined;
      if (tb === 'produits_appel') { const p = Promise.resolve({ data: [{ article: 'APPEL Lait' }], error: null }); return { select: () => ({ eq: () => p }) }; }
      return q;
    } };
    const l = await CD.chargerProduitsLignes(client, 'vito');
    assert.strictEqual(vus.filter(x => x === 'products').length, 1);
    assert.strictEqual(l.toutes.length, 5);
    assert.strictEqual(l.sansAppel.length, 4);
    assert.ok(!l.sansAppel.some(r => r.article === 'APPEL Lait'));
    assert.strictEqual(typeof BD.chargerProductsLignes, 'function');
    const dd = PM.margeDirectrice(l.toutes, []);
    assert.strictEqual(dd.marge, 410);
    assert.notStrictEqual(PM.margeDirectrice(l.sansAppel, []).marge, 410, 'le jeu filtré (recommandations) reste distinct');
  });
  await t('recommandations : le moteur continue de recevoir le jeu sans produit d\'appel', () => {
    const src = lire('nexus-app-donnees.js');
    assert.ok(/calculerCandidatsProduits\(rowsBrut/.test(src) && /rowsBrut = lignes\.sansAppel/.test(src));
    assert.ok(/calculerFacteurs\(lignes\.toutes/.test(src));
    assert.ok(/calculerFacteurs\(lignesProduits\.toutes/.test(lire('NEXUS-Brief-v1.html')));
  });
  console.log(n + ' tests OK');
})().catch(e => { console.error(e); process.exit(1); });
