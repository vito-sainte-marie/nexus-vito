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

const OR = require('./marge-cout-oracle-independant.js');
// LOT 2 : les jeux sont des instantanés (stock du 31/10, livraisons) ; les attentes viennent de l'oracle indépendant (marge-cout-oracle-independant.js), jamais de la sortie du code.
// Jeu 1 : coûts à trois décimales, une livraison le 30/11, aucune le jour d'une vente. Jeu 2 : idem plus une livraison le 10/12.
function jeux() {
  const couts = { go: 1.234, sp95: 1.567, gnr: 0.987 };
  const base = { go: [['2026-11-30', 10000, 1.245]], sp95: [['2026-11-30', 10000, 1.578]], gnr: [] };
  const avecLiv = { go: base.go.concat([['2026-12-10', 10000, 1.255]]), sp95: base.sp95.concat([['2026-12-10', 10000, 1.589]]), gnr: [] };
  const mk = (liv) => ({ instantane: O.instantaneRecette({}, { livraisons: liv, couts, depart: { go: 200000, sp95: 200000, gnr: 20000 } }) });
  return { troisDecimales: mk(base), troisDecimalesAvecLivraison: mk(avecLiv) };
}
const egalFr = (f, x) => f.n * x.d === x.n * f.d;
const enEuros = (f) => OR.sur(OR.fr(f.n), OR.fr(f.d * 100000n));
const NOYAU = O.SRC.noyau;

const eurosExacts = (f, unite) => O.euroExact(f.n, f.d, unite);
function epreuves(src) {
  const L = []; const t = (n, f) => L.push([n, f]);
  const MGde = () => O.chargerModule(src, {});
  const unGo = (cout, extra) => O.entreesRecette(M, Q, Object.assign({ cles: ['go'], instantane: O.instantaneRecette({}, { livraisons: { go: [], sp95: [], gnr: [] }, couts: { go: cout }, depart: { go: 200000 } }) }, extra || {}));
  t('1 : un coût à 5 décimales est conservé (marge = litres x (prix - coût), sans arrondi au millième)', () => {
    const MG = MGde();
    const A = MG.analyserMarge(unGo(1.61025)).analyse.parCarburant.go.per;
    // coût moyen = 1,61025 pour toutes les ventes ; prix décembre 1,754 : marge par litre = 0,14375 ; litres de la période (28 jours de décembre, jours retenus)
    assert.strictEqual(eurosExacts(A.C, MG.UNITE), O.euroExact(161025n, 100000n, 1));
    assert.strictEqual(eurosExacts(A.marge, MG.UNITE), O.euroExact((A.V.n / A.V.d) * 14375n, 100000n, 1), 'marge = litres x 0,14375 exactement');
    assert.ok(A.V > 0n);
    assert.ok(Math.abs(A.marge.euros() - Number(A.V) * 0.14375) < 1e-6, 'euros() lit la bonne échelle : ' + A.marge.euros());
  });
  t('2 : coûts à 3 décimales, deux jeux : le coût de la période et de la référence égale l\'oracle indépendant, exactement (le coût exact ne dépend plus de l\'arrondi du coût par litre)', () => {
    const MG = MGde(), j = jeux();
    Object.keys(j).forEach((n) => {
      const r = MG.analyserMarge(O.entreesRecette(M, Q, j[n]));
      ['go', 'sp95', 'gnr'].forEach((c) => {
        const a = r.analyse.parCarburant[c], per = OR.coutEntre(j[n].instantane, c, '2026-12-01', '2026-12-28'), ref = OR.coutEntre(j[n].instantane, c, '2026-11-01', '2026-11-28');
        assert.ok(egalFr(enEuros(a.per.K), per.cout) && egalFr(enEuros(a.ref.K), ref.cout), n + ' ' + c + ' : coût exact');
      });
    });
  });
  t('3 : un coût moyen PONDÉRÉ n\'est plus arrondi du tout (GNR, prix moyen) : le coût de la période égale l\'oracle exactement, et n\'est pas le coût arrondi au millième', () => {
    const MG = MGde();
    // GNR : 6 000 L à 1,2 au 31/10 ; une livraison de 10 000 L à 1,3 le 20/11 : le prix moyen d'après n'a pas 3 décimales
    const i = O.instantaneRecette({}, { livraisons: { go: [], sp95: [], gnr: [['2026-11-20', 10000, 1.3]] }, couts: { gnr: 1.2 }, depart: { go: 200000, sp95: 200000, gnr: 6000 } });
    const A = MG.analyserMarge(O.entreesRecette(M, Q, { cles: ['gnr'], instantane: i })).analyse.parCarburant.gnr.per;
    const o = OR.coutEntre(i, 'gnr', '2026-12-01', '2026-12-28'), moyen = Number(o.cout.n) / Number(o.cout.d) / (Number(o.litres.n) / Number(o.litres.d));
    assert.ok(Math.abs(moyen * 1000 - Math.round(moyen * 1000)) > 1e-6, 'le prix moyen de décembre n\'a pas 3 décimales : ' + moyen);
    assert.ok(egalFr(enEuros(A.K), o.cout), 'coût exact de la période = oracle');
    const arrondi = OR.fr(Math.round(moyen * 1000) * Number(o.litres.n), 1000 * Number(o.litres.d));
    assert.ok(!egalFr(enEuros(A.K), arrondi), 'ce n\'est pas le coût arrondi au millième');
  });
  t('4 : l\'arrondi à l\'euro de l\'affichage lit la bonne échelle (marge exacte arrondie une seule fois, en euros entiers)', () => {
    const MG = MGde();
    const A = MG.analyserMarge(unGo(1.61025)).analyse.parCarburant.go.per;
    assert.strictEqual(MG.arrondirEuros(A.marge), (2n * (A.V.n / A.V.d) * 14375n + 100000n) / 200000n);   // demi vers l'extérieur de zéro, en entiers exacts
  });
  return L;
}
const jouer = (src) => { const E = []; epreuves(src).forEach(([n, f]) => { try { f(); } catch (e) { E.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } }); return E; };

const e0 = jouer(NOYAU); assert.deepStrictEqual(e0, [], e0.join('\n'));
epreuves(NOYAU).forEach(([n]) => console.log('OK ' + n));
// Mutants : un par règle.
const MUT = [
  ['échelle d\'euros() non changée (résultats multipliés par 100)', 'Number(this.d) / UNITE; }', 'Number(this.d) / 1000; }'],
  ['le prix de vente n\'est pas mis à l\'échelle', "return t ? enUnite(t.prix_vente_par_litre) : null;", "return t ? Math.round(Number(t.prix_vente_par_litre) * 1000) : null;"],
  ['l\'arrondi du montant en euros reste en millièmes', 'den = f.d * BigInt(UNITE),', 'den = f.d * 1000n,'],
  ['le coût exact d\'une vente est arrondi au millième d\'euro', "const ex = v.exact.cout, coutExact = new Fr(BigInt(ex.n), BigInt(ex.d)).fois(E(UNITE));", "const ex = v.exact.cout, coutExact = new Fr(BigInt(Math.round(Number(ex.n) / Number(ex.d) * 1000)) * BigInt(UNITE / 1000), 1n);"],
];
const surv = [];
MUT.forEach(([nom, a, b]) => { assert.strictEqual(NOYAU.split(a).length - 1, 1, 'mutant « ' + nom + ' » : motif trouvé ' + (NOYAU.split(a).length - 1) + ' fois'); let tue; try { tue = jouer(NOYAU.replace(a, b)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); });
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + MUT.length + ' mutants tués');
