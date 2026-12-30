'use strict';
// LOT D, décision 5 du gérant (30/12) : le noyau de marge compte le coût et le prix à 5 décimales (cent-millièmes d'euro par litre) au lieu de 3.
// Règle 12.10 : une règle, un mutant. Données FICTIVES (recette du dépôt), aucune donnée de station.
//
//   1. UN COÛT À 5 DÉCIMALES EST CONSERVÉ : une marge calculée sur un coût de 1,61025 €/L n'est pas arrondie au millième.
//   2. AUCUN RÉSULTAT NE CHANGE QUAND LES COÛTS N'ONT QUE 3 DÉCIMALES : deux jeux de plus que les 13 scénarios de la référence (test_carburant_marge_detail_20261231.js, test 3),
//      rejoués par le noyau d'AVANT le lot D (millièmes), en euros exacts : marge-resultats-avant-trois-decimales-20261231.json. Égalité exacte des totaux, marges, compteurs, états.
//      Limite DITE : l'égalité vaut quand le coût moyen est exact au millième (coût d'une livraison reprise telle quelle, stock avant livraison nul). Un coût moyen PONDÉRÉ entre
//      deux livraisons n'a plus 3 décimales : il est alors arrondi au cent-millième et non plus au millième, et c'est le but du changement (point 3).
//   3. UN COÛT MOYEN PONDÉRÉ N'EST PLUS ARRONDI AU MILLIÈME : écart borné par un demi cent-millième d'euro par litre.
// Régénérer la référence : node test_carburant_marge_cinq_decimales_20261231.js --regenerer-reference <nexus-carburant-marge.js d'avant le lot D>
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

const liv = (date, cout, extra) => O.livraison(date, cout, extra);
// Jeu 1 : coûts à trois décimales, une livraison par mois, sans livraison dans un quart de vente. Jeu 2 : idem plus une livraison le 10/12 (un quart estimé).
function jeux() {
  const base = () => ({ go: [liv('2026-10-31', 1.234), liv('2026-11-30', 1.245)], sp95: [liv('2026-10-31', 1.567), liv('2026-11-30', 1.578)], gnr: [liv('2026-10-31', 0.987), liv('2026-11-30', 0.998)] });
  const avecLiv = base(); avecLiv.go.push(liv('2026-12-10', 1.255)); avecLiv.sp95.push(liv('2026-12-10', 1.589));
  return { troisDecimales: { livraisons: base() }, troisDecimalesAvecLivraison: { livraisons: avecLiv } };
}
function rejouer(src, unite) {
  const MG = O.chargerModule(src, {});
  const out = {}; const j = jeux();
  Object.keys(j).forEach((n) => { out[n] = O.serEuros(MG.analyserMarge(O.entreesRecette(M, Q, j[n])), unite || MG.UNITE || 1000); });
  return out;
}
const NOYAU = O.SRC.noyau;

if (process.argv.includes('--regenerer-reference')) {
  console.log(JSON.stringify(rejouer(fs.readFileSync(process.argv[process.argv.indexOf('--regenerer-reference') + 1], 'utf8')))); process.exit(0);
}

const eurosExacts = (f, unite) => O.euroExact(f.n, f.d, unite);
function epreuves(src) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('1 : un coût à 5 décimales est conservé (marge = litres x (prix - coût), sans arrondi au millième)', () => {
    const MG = O.chargerModule(src, {});
    const r = MG.analyserMarge(O.entreesRecette(M, Q, { cles: ['go'], livraisons: { go: [liv('2026-10-31', 1.61025)], sp95: [], gnr: [] } }));
    const A = r.analyse.parCarburant.go.per;
    // coût moyen = 1,61025 pour toutes les ventes ; prix décembre 1,754 : marge par litre = 0,14375 ; litres de la période (28 jours de décembre, jours retenus)
    assert.strictEqual(eurosExacts(A.C, MG.UNITE), O.euroExact(161025n, 100000n, 1));
    assert.strictEqual(eurosExacts(A.marge, MG.UNITE), O.euroExact(A.V * 14375n, 100000n, 1), 'marge = litres x 0,14375 exactement');
    assert.ok(A.V > 0n);
  });
  t('2 : aucun résultat ne change quand les coûts n\'ont que 3 décimales (deux jeux, coût moyen exact au millième) : égalité exacte avec le noyau d\'avant', () => {
    const ref = JSON.parse(fs.readFileSync(path.join(__dirname, 'marge-resultats-avant-trois-decimales-20261231.json'), 'utf8'));
    const apres = rejouer(src);
    assert.deepStrictEqual(Object.keys(apres).sort(), Object.keys(ref).sort());
    Object.keys(ref).forEach((n) => { const a = JSON.parse(JSON.stringify(apres[n])), b = ref[n]; ['signaux'].forEach((k) => { delete a[k]; delete b[k]; });
      ['go', 'sp95', 'gnr'].forEach((c) => ['valorise', 'joursEcartes', 'litresVendusPer', 'joursValorises', 'moisSansPrix'].forEach((k) => { if (a.parCarburant[c]) delete a.parCarburant[c][k]; if (b.parCarburant[c]) delete b.parCarburant[c][k]; }));
      assert.deepStrictEqual(a, b, 'résultat modifié : ' + n); });
  });
  t('3 : un coût moyen PONDÉRÉ n\'est plus arrondi au millième : l\'écart avec le calcul exact reste sous un demi cent-millième d\'euro par litre', () => {
    const MG = O.chargerModule(src, {});
    // deux livraisons de coûts 1,2 et 1,3 avec un stock de 3 000 L avant la seconde (10 000 L livrés) : CMP exact = (3000 x 1,2 + 10000 x 1,3) / 13000 = 1,276923...
    const l = [liv('2026-10-31', 1.2, { stockAvantL: 0, quantiteL: 10000 }), liv('2026-11-20', 1.3, { stockAvantL: 3000, quantiteL: 10000 })];
    const r = MG.analyserMarge(O.entreesRecette(M, Q, { cles: ['go'], livraisons: { go: l, sp95: [], gnr: [] }, aujourdhui: '2026-12-29' }));
    const C = r.analyse.parCarburant.go.per.C, cout = Number(C.n) / Number(C.d) / MG.UNITE;
    assert.ok(Math.abs(cout - 1.2769230769) < 0.000005 + 1e-12, 'coût moyen ' + cout);
    assert.ok(Math.abs(cout - 1.277) > 1e-7, 'pas arrondi au millième : ' + cout);
  });
  t('4 : l\'arrondi à l\'euro de l\'affichage lit la bonne échelle (marge exacte arrondie une seule fois, en euros entiers)', () => {
    const MG = O.chargerModule(src, {});
    const r = MG.analyserMarge(O.entreesRecette(M, Q, { cles: ['go'], livraisons: { go: [liv('2026-10-31', 1.61025)], sp95: [], gnr: [] } }));
    const A = r.analyse.parCarburant.go.per;
    assert.strictEqual(MG.arrondirEuros(A.marge), (2n * A.V * 14375n + 100000n) / 200000n);   // demi vers l'extérieur de zéro, en entiers exacts
  });
  return L;
}
const jouer = (src) => { const E = []; epreuves(src).forEach(([n, f]) => { try { f(); } catch (e) { E.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } }); return E; };

const e0 = jouer(NOYAU); assert.deepStrictEqual(e0, [], e0.join('\n'));
epreuves(NOYAU).forEach(([n]) => console.log('OK ' + n));
// Mutants : un par règle.
const MUT = [
  ['le coût est arrondi au millième après la conversion', "const enUnite = (euros) => Math.round(Number(euros) * UNITE);", "const enUnite = (euros) => Math.round(Math.round(Number(euros) * 1000) * (UNITE / 1000));"],
  ['échelle d\'euros() non changée (résultats multipliés par 100)', 'Number(this.d) / UNITE; }', 'Number(this.d) / 1000; }'],
  ['le prix de vente n\'est pas mis à l\'échelle', "return t ? enUnite(t.prix_vente_par_litre) : null;", "return t ? Math.round(Number(t.prix_vente_par_litre) * 1000) : null;"],
  ['l\'arrondi du montant en euros reste en millièmes', 'den = f.d * BigInt(UNITE),', 'den = f.d * 1000n,'],
  ['le coût moyen est arrondi au millième', "else base.cout = enUnite(s.cmp);", "else base.cout = Math.round(Math.round(s.cmp * 1000) * (UNITE / 1000));"],
];
const surv = [];
MUT.forEach(([nom, a, b]) => { assert.strictEqual(NOYAU.split(a).length - 1, 1, 'mutant « ' + nom + ' » : motif trouvé ' + (NOYAU.split(a).length - 1) + ' fois'); let tue; try { tue = jouer(NOYAU.replace(a, b)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); });
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + MUT.length + ' mutants tués');
