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
ok('lignes sans source (transactions, panier moyen, bons en compte) : jamais de valeur, la raison est écrite', () => {
  assert.deepStrictEqual(r.sansSource.map(l => l.id), ['transactions', 'panier_moyen', 'achats_compte']);
  r.sansSource.forEach(l => { assert.ok(l.raison.length > 10); l.mois.forEach(c => assert.strictEqual(c.valeur, null)); assert.strictEqual(M.phraseEvolution(l.evolution), 'non mesuré'); });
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
