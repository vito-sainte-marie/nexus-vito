// RP-1a : lecture mensuelle commune. Valeurs attendues écrites à la main ; aucune base, aucun réseau (client simulé).
const assert = require('assert');
require('./nexus-rapport-mensuel.js');
const M = global.NexusRapportMensuel;
let n = 0; const ok = (nom, f) => { f(); n++; console.log('OK', nom); };
const L = (indicateur, dimension, valeur, etat, unite) => ({ indicateur, dimension, valeur, etat: etat || 'mesure', unite: unite || '€' });
const rep = (mois, lignes, jc, jm) => ({ mois, error: null, data: { generation: 1, publie_le: '2026-12-01T00:00:00Z', lignes: lignes.concat([
  L('jours_couverts', '@station', jc, 'mesure', 'jours'), L('jours_du_mois', '@station', jm, 'mesure', 'jours'), L('chevauchements_imports', '@station', 0, 'mesure', 'paires')]) } });

ok('moisDe : juillet à décembre = 6 mois civils, ordre croissant', () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(M.moisDe('2026-07', '2026-12'))), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepStrictEqual(M.moisDe('2026-11', '2027-02').length, 4);
  assert.deepStrictEqual(M.moisDe('2026-13', '2026-12'), []);
});
ok('évolution entre deux mois complets : 100 -> 110 = +10,0 %', () => {
  const e = M.evolution({ valeur: 100, partiel: false, unite: '€' }, { valeur: 110, partiel: false, unite: '€' });
  assert.strictEqual(e.etat, 'mesure'); assert.strictEqual(e.valeur, 10); assert.strictEqual(e.base, 'total'); assert.strictEqual(e.unite, '%');
});
ok('évolution : mois de référence à zéro = non calculable, jamais l\'infini', () => {
  assert.strictEqual(M.evolution({ valeur: 0, partiel: false }, { valeur: 5, partiel: false }).etat, 'non_calculable');
});
ok('mois partiel contre mois complet : moyenne par jour couvert, libellée (100 sur 31 j, 60 sur 10 j = +86,0 %)', () => {
  const e = M.evolution({ valeur: 100, partiel: false, joursCouverts: 31, joursDuMois: 31 }, { valeur: 60, partiel: true, joursCouverts: 10, joursDuMois: 31 });
  assert.strictEqual(e.etat, 'mesure'); assert.strictEqual(e.base, 'moyenne_par_jour'); assert.strictEqual(e.valeur, 86);
  assert.ok(/moyenne par jour couvert/.test(M.phraseEvolution(e)));
});
ok('mois partiel sans nombre de jours : « non comparable : mois partiel »', () => {
  const e = M.evolution({ valeur: 100, partiel: false }, { valeur: 60, partiel: true });
  assert.strictEqual(e.etat, 'non_comparable'); assert.strictEqual(M.phraseEvolution(e), 'non comparable : mois partiel');
});
ok('un taux se compare en points : 24,1 % -> 26,4 % = +2,3 pt', () => {
  const e = M.evolution({ valeur: 24.1, partiel: false, unite: '%' }, { valeur: 26.4, partiel: false, unite: '%' });
  assert.strictEqual(e.unite, 'pt'); assert.strictEqual(e.valeur, 2.3); assert.strictEqual(M.phraseEvolution(e), '+2,3 pt');
});
ok('phrases : signe moins typographique, donnée insuffisante, non mesuré', () => {
  assert.strictEqual(M.phraseEvolution({ etat: 'mesure', valeur: -4.2, unite: '%', base: 'total' }), '−4,2 %');
  assert.strictEqual(M.phraseEvolution({ etat: 'donnee_insuffisante' }), 'donnée insuffisante');
  assert.strictEqual(M.phraseEvolution({ etat: 'non_calculable' }), 'non mesuré');
});

const reponses = [
  rep('2026-08', [L('ca_commercial_ht', '@station', 100), L('taux_marge', '@station', 24, 'mesure', '%'), L('articles_vendus', '@station', 40, 'mesure', 'articles'),
    L('ca_ht_par_taux_tva', 'tva:8.50', 70), L('ca_ht_par_taux_tva', 'tva:2.10', 30), L('ca_ht_total_tva', '@station', 100),
    L('ca_ht_par_categorie', 'categorie:Boissons', 60), L('ca_ht_par_categorie', 'categorie:Snacking', 40)], 31, 31),
  rep('2026-09', [L('ca_commercial_ht', '@station', 110), L('taux_marge', '@station', 26, 'mesure', '%'), L('articles_vendus', '@station', 44, 'mesure', 'articles'),
    L('ca_ht_par_taux_tva', 'tva:8.50', 80), L('ca_ht_par_taux_tva', 'tva:2.10', 30), L('ca_ht_total_tva', '@station', 110),
    L('ca_ht_par_categorie', 'categorie:Boissons', 50), L('ca_ht_par_categorie', 'categorie:Snacking', 60)], 30, 30),
  rep('2026-10', [L('ca_commercial_ht', '@station', 33, 'partiel'), L('taux_marge', '@station', 25, 'partiel', '%')], 10, 31),
  { mois: '2026-07', data: null, error: null }
];
const r = M.construire(reponses);
ok('construire : mois triés, juillet sans résultat publié = non mesuré avec sa raison, jamais zéro', () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.mois)), ['2026-07', '2026-08', '2026-09', '2026-10']);
  const ca = r.boutique[0];
  assert.strictEqual(ca.mois[0].valeur, null); assert.strictEqual(ca.mois[0].etat, 'non_mesure');
  assert.ok(/aucun résultat officiel publié/.test(ca.mois[0].raison));
});
ok('ventilation sans import limité au mois : la raison écrite le dit (octobre sans lignes, juillet sans résultat)', () => {
  const oct = M.cellule({ etat: 'ok', lignes: [], joursCouverts: 10, joursDuMois: 31 }, 'ca_ht_total_tva', '@station', '€');
  assert.ok(/aucun import limité à ce mois civil/.test(oct.raison)); assert.strictEqual(oct.valeur, null);
  const jul = M.cellule({ etat: 'attente' }, 'ca_ht_par_taux_tva', 'tva:8.50', '€');
  assert.ok(/aucun import limité à ce mois civil/.test(jul.raison));
  const ca = M.cellule({ etat: 'ok', lignes: [], joursCouverts: 1, joursDuMois: 31 }, 'ca_commercial_ht', '@station', '€');
  assert.ok(!/import limité/.test(ca.raison));
});
ok('CA HT boutique : octobre partiel (10 j sur 31) et évolution = août -> septembre complets = +10,0 %', () => {
  const ca = r.boutique[0];
  assert.strictEqual(ca.mois[3].partiel, true); assert.strictEqual(ca.mois[3].valeur, 33);
  assert.strictEqual(ca.evolution.valeur, 10); assert.strictEqual(ca.evolution.de, '2026-08'); assert.strictEqual(ca.evolution.a, '2026-09');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.moisPartiels)), ['2026-10']);
});
ok('taux de marge : +2,0 pt entre août et septembre', () => {
  const t = r.boutique[1]; assert.strictEqual(t.evolution.unite, 'pt'); assert.strictEqual(t.evolution.valeur, 2);
});
ok('articles vendus : 40 -> 44 = +10,0 %', () => { assert.strictEqual(r.boutique[2].evolution.valeur, 10); });
ok('TVA : taux découverts dans les lignes publiées, du plus petit au plus grand ; total HT', () => {
  assert.deepStrictEqual(r.tva.map(l => l.libelle), ['TVA 2,1 %', 'TVA 8,5 %']);
  assert.strictEqual(r.tva[1].mois[1].valeur, 70); assert.strictEqual(r.totalTva.mois[2].valeur, 110);
  assert.strictEqual(r.tva[1].evolution.valeur, 14.3);
});
ok('catégories : triées par le dernier CA complet décroissant (Snacking 60 avant Boissons 50), libellés tels qu\'importés', () => {
  assert.deepStrictEqual(r.categories.map(l => l.libelle), ['Snacking', 'Boissons']);
});
ok('N-1 : « donnée insuffisante » tant que l\'année précédente n\'a aucun résultat', () => {
  assert.strictEqual(r.boutique[0].n1.etat, 'donnee_insuffisante'); assert.strictEqual(M.phraseEvolution(r.boutique[0].n1), 'donnée insuffisante');
});
ok('N-1 : calculé dès que le mois de l\'an passé est un résultat officiel (2025-09 = 100, 2026-09 = 110 : +10,0 %)', () => {
  const s = M.construire([rep('2025-09', [L('ca_commercial_ht', '@station', 100)], 30, 30), rep('2026-09', [L('ca_commercial_ht', '@station', 110)], 30, 30)]);
  assert.strictEqual(s.boutique[0].n1.etat, 'mesure'); assert.strictEqual(s.boutique[0].n1.valeur, 10);
});
ok('lignes sans source (transactions, panier moyen) : jamais de valeur, la raison est écrite', () => {
  assert.deepStrictEqual(r.sansSource.map(l => l.id), ['transactions', 'panier_moyen']);
  r.sansSource.forEach(l => { assert.ok(l.raison.length > 10); l.mois.forEach(c => assert.strictEqual(c.valeur, null)); assert.strictEqual(M.phraseEvolution(l.evolution), 'non mesuré'); });
});
ok('B2 « Autres catégories » : un mois complet reste complet quand une catégorie du reste est absente de ses ventes ; B3 absente ≠ non mesuré', () => {
  const C = (n, v) => ({ indicateur: 'ca_ht_par_categorie', dimension: 'categorie:' + n, valeur: v, etat: 'mesure', unite: '€' });
  const noms = 'ABCDEFGHIJKL'.split('');
  const complet = noms.slice(0, 11).map((n, i) => C(n, 100 - i)); // juillet : la catégorie L est absente des ventes
  const aout = noms.map((n, i) => C(n, 100 - i));
  const s = M.construire([rep('2026-07', complet, 31, 31), rep('2026-08', aout, 31, 31), rep('2026-09', [], 0, 30)]);
  const autres = s.categoriesTop.find(l => l.id === 'autres_categories');
  assert.ok(autres, 'ligne Autres catégories');
  const jul = autres.mois[0];
  assert.strictEqual(jul.partiel, false, 'juillet est complet : pas de « partiel 31/31 »'); assert.strictEqual(jul.etat, 'mesure');
  assert.strictEqual(jul.valeur, 90, 'juillet : K seul, L est absente');
  assert.strictEqual(autres.mois[1].valeur, 90 + 89, 'août : K + L');
  const l = s.categories.find(x => x.libelle === 'L');
  assert.strictEqual(l.mois[0].etat, 'absente'); assert.strictEqual(l.mois[0].valeur, null);
  assert.ok(/absente des ventes importées/.test(l.mois[0].raison));
  assert.notStrictEqual(l.mois[2].etat, 'absente', 'un mois sans résultat reste « non mesuré »'); assert.strictEqual(l.mois[2].etat, 'non_mesure');
  // un mois dont une cellule est réellement partielle donne un reste partiel
  const p = M.construire([rep('2026-07', noms.map((n, i) => C(n, 100 - i)), 15, 31)]);
  assert.strictEqual(p.categoriesTop.find(x => x.id === 'autres_categories').mois[0].partiel, true);
});
ok('M1 : évolution depuis un mois de référence à 0 L = « non calculable (mois de référence à 0 L) », jamais « non mesuré »', () => {
  const e = M.evolution({ valeur: 0, partiel: false, unite: 'L', joursDuMois: 31 }, { valeur: 500, partiel: false, unite: 'L', joursDuMois: 30 });
  assert.strictEqual(e.etat, 'non_calculable');
  assert.strictEqual(M.phraseEvolution(e), 'non calculable (mois de référence à 0\u00a0L)');
  assert.strictEqual(M.phraseEvolution({ etat: 'non_calculable', valeur: null, motif: 'une des deux valeurs n\'est pas mesurée' }), 'non mesuré');
});
ok('RP-1d bons clients en compte (piste) : valeur publiée, couverture en quarts, partiel sans zéro, non mesuré sans quart validé', () => {
  const B = (v, etat) => ({ indicateur: 'bons_clients_compte_piste', dimension: '@station', valeur: v, etat, unite: '€' });
  const Q = (i, v) => ({ indicateur: i, dimension: '@station', valeur: v, etat: 'mesure', unite: 'quarts' });
  const s = M.construire([
    rep('2026-08', [B(200, 'mesure'), Q('quarts_valides_piste', 3), Q('quarts_piste', 3)], 31, 31),
    rep('2026-09', [B(250, 'partiel'), Q('quarts_valides_piste', 3), Q('quarts_piste', 4)], 20, 30),
    rep('2026-10', [B(null, 'non_mesure'), Q('quarts_valides_piste', 0), Q('quarts_piste', 2)], 31, 31),
    rep('2026-11', [], 30, 30)]);
  const l = s.boutique.find(x => x.id === 'achats_compte');
  assert.strictEqual(l.libelle, 'Bons clients en compte (piste)');
  assert.strictEqual(l.mois[0].valeur, 200); assert.strictEqual(l.mois[0].partiel, false);
  assert.strictEqual(l.mois[1].partiel, true); assert.strictEqual(l.mois[1].joursCouverts, 3); assert.strictEqual(l.mois[1].joursDuMois, 4); assert.strictEqual(l.mois[1].couvertureUnite, 'quarts');
  assert.strictEqual(l.mois[2].valeur, null); assert.ok(/aucun quart piste validé/.test(l.mois[2].raison));
  assert.strictEqual(l.mois[3].valeur, null); assert.ok(/bons non publiés/.test(l.mois[3].raison));
});
ok('RP-1d-bis bons : raison du partiel = jours couverts, sinon quarts validés, sinon mois en cours ; évolution seulement entre deux mois « mesure »', () => {
  const B = (v, etat) => ({ indicateur: 'bons_clients_compte_piste', dimension: '@station', valeur: v, etat, unite: '€' });
  const N = (i, v, u) => ({ indicateur: i, dimension: '@station', valeur: v, etat: 'mesure', unite: u });
  const mois = (v, etat, qv, q, jp, jm) => [B(v, etat), N('quarts_valides_piste', qv, 'quarts'), N('quarts_piste', q, 'quarts'), N('jours_piste', jp, 'jours'), N('jours_du_mois_piste', jm, 'jours')];
  const s = M.construire([
    rep('2026-07', mois(140, 'partiel', 14, 14, 14, 31), 14, 31),
    rep('2026-08', mois(310, 'mesure', 31, 31, 31, 31), 31, 31),
    rep('2026-09', mois(290, 'partiel', 59, 60, 30, 30), 30, 30),
    rep('2026-10', mois(400, 'mesure', 31, 31, 31, 31), 31, 31),
    rep('2026-12', mois(100, 'partiel', 11, 11, 11, 11), 11, 31)]);
  const l = s.boutique.find(x => x.id === 'achats_compte');
  assert.strictEqual(l.mois[0].raisonPartiel, '14 jours sur 31'); assert.strictEqual(l.mois[0].couvertureUnite, 'jours');
  assert.strictEqual(l.mois[1].partiel, false); assert.strictEqual(l.mois[1].raisonPartiel, null);
  assert.strictEqual(l.mois[2].raisonPartiel, '59 quarts validés sur 60'); assert.strictEqual(l.mois[2].couvertureUnite, 'quarts');
  assert.strictEqual(l.mois[4].raisonPartiel, 'mois en cours');
  assert.strictEqual(l.evolution.de, '2026-08'); assert.strictEqual(l.evolution.a, '2026-10');
  assert.strictEqual(l.evolution.valeur, 29.0);
});
ok('droit refusé (42501) : toutes les cellules non mesurées, accesRefuse vrai, aucune valeur', () => {
  const s = M.construire([{ mois: '2026-09', data: null, error: { code: '42501' } }]);
  assert.strictEqual(s.accesRefuse, true); assert.strictEqual(s.boutique[0].mois[0].valeur, null);
  assert.ok(/réservée aux managers/.test(s.boutique[0].mois[0].raison));
});
ok('imports qui se chevauchent : valeur nulle, raison « aucune somme »', () => {
  const x = rep('2026-09', [L('ca_commercial_ht', '@station', null, 'non_mesure')], 30, 30);
  x.data.lignes.find(l => l.indicateur === 'chevauchements_imports').valeur = 1;
  const s = M.construire([x]);
  assert.strictEqual(s.boutique[0].mois[0].valeur, null); assert.ok(/aucune somme/.test(s.boutique[0].mois[0].raison));
});
ok('charger : un appel par mois civil de juillet à la fin, moteur « produits », sans exception en cas de panne', async () => {});
(async () => {
  const appels = [];
  const client = { rpc: (nom, args) => { appels.push([nom, args.p_moteur, args.p_periode]); return args.p_periode === '2026-09' ? Promise.reject(new Error('panne')) : Promise.resolve({ data: null, error: null }); } };
  const s = await M.charger(client, { debut: '2026-07', fin: '2026-10' });
  assert.deepStrictEqual(appels.map(a => a[2]).sort(), ['2026-07', '2026-08', '2026-09', '2026-10']);
  assert.ok(appels.every(a => a[0] === 'resultats_lire_courant' && a[1] === 'produits'));
  assert.strictEqual(s.mois.length, 4);
  assert.strictEqual((await M.charger(null, {})).mois.length, 0);
  n++; console.log('OK charger : quatre appels, une panne ne lève rien');
  const src = require('fs').readFileSync(__dirname + '/nexus-rapport-mensuel.js', 'utf8');
  assert.ok(!/\.from\(\s*['"]products['"]/.test(src), 'aucune lecture directe de products');
  n++; console.log('OK aucune lecture de `products` : une seule voix');
  console.log('\n' + n + ' épreuves passées');
})().catch(e => { console.error('KO', e.message); process.exit(1); });

// ---- Carburant par mois civil -----------------------------------------------------------------------------------------------------
(async () => {
  const sommer = ls => { const r = {}; [['go', 'litrage_gazole'], ['sp95', 'litrage_sp95'], ['gnr', 'litrage_gnr']].forEach(([k, ch]) => { let s = 0, t = false; ls.forEach(l => { if (l[ch] != null) { s += l[ch]; t = true; } }); r[k] = t ? s : null; }); return r; };
  const jours = (mois, nb, go, sp) => Array.from({ length: nb }, (_, i) => ({ date: mois + '-' + String(i + 1).padStart(2, '0'), litrage_gazole: go, litrage_sp95: sp, litrage_gnr: null }));
  const c = M.construireCarburant([
    { mois: '2026-09', lignes: jours('2026-09', 30, 100, 80) },    // complet : GO 3000, SP95 2400
    { mois: '2026-08', lignes: jours('2026-08', 31, 100, 50) },    // complet : GO 3100, SP95 1550
    { mois: '2026-10', lignes: jours('2026-10', 11, 100, 80) },    // partiel : 11 j sur 31
    { mois: '2026-07', lignes: [], erreur: true }
  ], { sommer });
  const go = c.produits.find(p => p.id === 'go');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.mois)), ['2026-07', '2026-08', '2026-09', '2026-10']);
  assert.strictEqual(go.mois[1].valeur, 3100); assert.strictEqual(go.mois[2].valeur, 3000); assert.strictEqual(go.mois[3].valeur, 1100);
  n++; console.log('OK carburant : litres par mois civil, mois triés');
  assert.strictEqual(go.mois[3].partiel, true); assert.strictEqual(go.mois[3].joursCouverts, 11); assert.strictEqual(go.mois[3].joursDuMois, 31); assert.strictEqual(go.mois[3].etat, 'partiel');
  assert.strictEqual(go.mois[0].valeur, null); assert.ok(/indisponible/.test(go.mois[0].raison));
  n++; console.log('OK carburant : octobre partiel (11 j sur 31), juillet en panne = non mesuré avec sa raison');
  assert.strictEqual(go.evolution.valeur, -3.2); assert.strictEqual(go.evolution.de, '2026-08'); assert.strictEqual(go.evolution.a, '2026-09');
  assert.strictEqual(c.total.mois[2].valeur, 5400); assert.strictEqual(c.total.mois[1].valeur, 4650); assert.strictEqual(c.total.evolution.valeur, 16.1);
  n++; console.log('OK carburant : évolution commune (GO 3100 -> 3000 = −3,2 % ; total 4650 -> 5400 = +16,1 %), mois complets seulement');
  const gnr = c.produits.find(p => p.id === 'gnr');
  assert.strictEqual(gnr.mois[2].valeur, null); assert.strictEqual(gnr.mois[2].etat, 'non_mesure'); assert.strictEqual(M.phraseEvolution(gnr.evolution), 'donnée insuffisante');
  n++; console.log('OK carburant : un produit sans litrage n\'est jamais zéro');
  assert.strictEqual(c.margeCarburant.etat, 'non_disponible'); assert.ok(/D4/.test(c.margeCarburant.raison));
  n++; console.log('OK carburant : marge « non disponible » (D4)');
  assert.strictEqual(M.joursDuMois('2026-02'), 28); assert.strictEqual(M.joursDuMois('2028-02'), 29);
  const appels = [];
  const donnees = { chargerVentesPeriode: async (cl, site, d, f) => { appels.push([site, d, f]); return { lignes: jours(d.slice(0, 7), 3, 10, 10) }; } };
  const r = await M.chargerCarburant({}, 'site-x', ['2026-11', '2026-12'], { donnees, veille: '2026-12-11', sommer });
  assert.deepStrictEqual(appels, [['site-x', '2026-11-01', '2026-11-30'], ['site-x', '2026-12-01', '2026-12-11']]);
  assert.strictEqual(r.produits[0].mois[1].partiel, true);
  n++; console.log('OK chargerCarburant : un appel du module carburant par mois, jour en cours exclu (borne = veille)');
  console.log('\n' + n + ' épreuves passées (avec carburant)');
})().catch(e => { console.error('KO', e.stack || e.message); process.exit(1); });

// ---- Catégories : dix premières + « Autres catégories (k) », CA sans catégorie --------------------------------------------------
(function () {
  // 12 catégories Cat01..Cat12 : août = 100 - i, septembre = 50 - i (Cat01 la plus forte).
  const cats = (base) => Array.from({ length: 12 }, (_, i) => L('ca_ht_par_categorie', 'categorie:Cat' + String(i + 1).padStart(2, '0'), base - i));
  const s = M.construire([
    rep('2026-08', cats(100).concat([L('ca_ht_sans_categorie', '@station', 0)]), 31, 31),
    rep('2026-09', cats(50).concat([L('ca_ht_sans_categorie', '@station', 7)]), 30, 30)]);
  assert.strictEqual(s.categories.length, 12);
  assert.strictEqual(s.categoriesTop.length, 12, 'dix catégories + autres + sans catégorie = 12 lignes');
  assert.deepStrictEqual(s.categoriesTop.slice(0, 10).map(l => l.libelle), Array.from({ length: 10 }, (_, i) => 'Cat' + String(i + 1).padStart(2, '0')));
  const autres = s.categoriesTop[10];
  assert.strictEqual(autres.libelle, 'Autres catégories (2)');
  // août : Cat11 = 90, Cat12 = 89 -> 179 ; septembre : 40 + 39 = 79 ; évolution commune 179 -> 79 = -55,9 %
  assert.strictEqual(autres.mois[0].valeur, 179); assert.strictEqual(autres.mois[1].valeur, 79); assert.strictEqual(autres.evolution.valeur, -55.9);
  assert.strictEqual(s.categoriesAutres.length, 2);
  n++; console.log('OK catégories : dix premières, « Autres catégories (2) » = 179 puis 79, même ordre de lignes sur tous les mois');
  assert.strictEqual(s.categoriesTop[11].libelle, 'CA HT sans catégorie'); assert.strictEqual(s.categoriesTop[11].mois[1].valeur, 7);
  assert.ok(s.sansCategorie);
  const t = M.construire([rep('2026-09', cats(50).slice(0, 3).concat([L('ca_ht_sans_categorie', '@station', 0)]), 30, 30)]);
  assert.strictEqual(t.sansCategorie, null); assert.strictEqual(t.categoriesTop.length, 3); assert.ok(!t.categoriesTop.some(l => /Autres/.test(l.libelle)));
  n++; console.log('OK catégories : « sans catégorie » affichée seulement si non nulle ; moins de dix catégories : pas de ligne « Autres »');
})();

// ---- FDJ -----------------------------------------------------------------------------------------------------------------------
(async () => {
  const f = M.construireFdj([{ mois_debut: '2026-08-01', ca_grattage: 100, nb_quarts: 62, nb_quarts_valides: 62 }, { mois_debut: '2026-09-01', ca_grattage: 110, nb_quarts: 60, nb_quarts_valides: 60 },
    { mois_debut: '2026-10-01', ca_grattage: 50, nb_quarts: 60, nb_quarts_valides: 58 }, { mois_debut: '2026-12-01', ca_grattage: 40, nb_quarts: 20, nb_quarts_valides: 20 }],
    { mois: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-12'], moisCourant: '2026-12' });
  assert.strictEqual(f.mois[0].valeur, null); assert.strictEqual(f.mois[0].etat, 'non_mesure');
  assert.strictEqual(f.mois[3].partiel, true); assert.strictEqual(f.mois[4].partiel, true); assert.strictEqual(f.mois[2].partiel, false);
  assert.strictEqual(f.evolution.valeur, 10); assert.strictEqual(f.evolution.de, '2026-08'); assert.strictEqual(f.evolution.a, '2026-09');
  const ev = M.evolution(f.mois[2], f.mois[4]);
  assert.strictEqual(ev.etat, 'non_comparable');
  n++; console.log('OK FDJ : mois en cours et quarts non validés = partiel, évolution commune +10,0 %, partiel sans jours = non comparable');
  const e = await M.chargerFdj(null, 's', ['2026-08'], {});
  assert.strictEqual(e.mois[0].valeur, null); assert.ok(/indisponible/.test(e.mois[0].raison));
  n++; console.log('OK FDJ : sans client ou en panne, non mesuré avec sa raison');
})().catch(e => { console.error('KO', e.stack || e.message); process.exit(1); });
