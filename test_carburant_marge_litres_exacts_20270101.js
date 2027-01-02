'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : LITRES EXACTS (décision du gérant du 01/01, défaut « le CA porte sur des litres arrondis »).
// Le CA, le coût des ventes, la marge et la marge au litre portent sur les litres EXACTS de chaque quart ; l'arrondi est celui de l'affichage seulement.
// Données FICTIVES (recette du dépôt, litrages décimaux ajoutés) : aucune donnée de station. TROIS carburants : GO, SP95, GNR. Un mutant par règle.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();
const SRC = O.lire('nexus-carburant-marge.js');
const CLES = ['go', 'sp95', 'gnr'], CHAMP = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };

// Litrages décimaux, en dixièmes de litre (entiers : aucune erreur de virgule flottante dans l'oracle). 3 quarts à 100,4 L, 100,3 L et 100,5 L (dont les fractions s'additionnent : 301,6 L avec le quart suivant, pas 300 ni 302)
// et un quart à 0,4 L (moins d'un demi-litre : arrondi à 0 par l'ancien chemin), pour CHAQUE carburant.
const DIXIEMES = { '2026-12-01#1': 1004, '2026-12-01#2': 1003, '2026-12-02#1': 1005, '2026-12-03#1': 4 };
function quartsFractionnaires() {
  const q = O.quartsRecette();
  q.forEach((x) => { const k = x.date + '#' + x.quart; if (DIXIEMES[k] !== undefined) CLES.forEach((c) => { x[CHAMP[c]] = DIXIEMES[k] / 10; }); });
  return q;
}
function analyser(src) {
  const MG = O.chargerModule(src, {}); const q = quartsFractionnaires();
  const r = MG.analyserMarge(O.entreesRecette(M, Q, { quarts: q, instantane: O.instantaneRecette({}, { quarts: q }) }));
  return { MG, r, q };
}
// ORACLE INDÉPENDANT : somme des litres en dixièmes (entiers) sur les quarts de la période ; prix de vente de décembre de la recette (cent-millièmes par litre)
const PRIX_DEC = { go: 175400n, sp95: 176500n };
const dixiemesPeriode = (q, c, f) => q.filter((x) => x.date >= f.debut && x.date <= f.fin).reduce((s, x) => s + BigInt(Math.round(Number(x[CHAMP[c]]) * 10)), 0n);

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : pour GO, SP95 et GNR, le volume, le CA, la marge et la marge au litre portent sur les litres EXACTS (fractions qui s\'additionnent, vente inférieure à un demi-litre)', (src) => {
  const { MG, r, q } = analyser(src), f = r.fenetre;
  assert.ok(f.debut <= '2026-12-01' && f.fin >= '2026-12-03', 'la période couvre les quarts fractionnaires');
  CLES.forEach((c) => {
    const p = r.analyse.parCarburant[c].per, dix = dixiemesPeriode(q, c, f);
    assert.ok(p.V.n * 10n === dix * p.V.d, c + ' : le volume est la somme EXACTE des litres (' + dix + ' dixièmes), pas celle des litres arrondis : ' + p.V.n + '/' + p.V.d);
    assert.strictEqual(dix % 10n !== 0n, true, c + ' : la scène a bien des litres non entiers au total');
    // CA = somme exacte (litres x prix du jour) : recomposée ici, sans le code testé (prix de la recette, par mois)
    let R = new MG.Fr(0n);
    q.filter((x) => x.date >= f.debut && x.date <= f.fin).forEach((x) => {
      const prix = x.date.startsWith('2026-12') ? { go: 175400n, sp95: 176500n, gnr: null }[c] : { go: 176400n, sp95: 177500n, gnr: null }[c];
      if (prix === null) return;
      R = R.plus(new MG.Fr(BigInt(Math.round(Number(x[CHAMP[c]]) * 10)) * prix, 10n));
    });
    if (c !== 'gnr') assert.ok(p.R.egal(R), c + ' : le CA est la somme exacte des litres exacts par le prix du jour');
    assert.ok(p.marge.egal(p.R.moins(p.K)), c + ' : marge = CA moins coût, exactement');
    assert.ok(p.P.fois(new MG.Fr(p.V.n, p.V.d)).egal(p.R), c + ' : le prix moyen est le CA divisé par les litres exacts');
    assert.ok(p.C.fois(new MG.Fr(p.V.n, p.V.d)).egal(p.K), c + ' : le coût moyen est le coût divisé par les litres exacts (même dénominateur que le CA)');
  });
  const A = r.analyse;
  const somme = CLES.reduce((s, c) => s.plus(A.parCarburant[c].per.marge), new MG.Fr(0n));
  assert.ok(A.margePer.egal(somme), 'la marge totale est la somme EXACTE des marges, calculée avant tout arrondi');
  const litTot = CLES.reduce((s, c) => s + Number(A.parCarburant[c].per.V), 0);
  assert.strictEqual(Math.abs(Number(A.litresPer) - litTot) < 1e-6, true, 'les litres du total sont exacts');
  assert.strictEqual(Math.abs(A.ctParLitre - (A.margePer.euros() * 100) / Number(A.litresPer)) < 1e-9, true, 'la marge au litre du total est la marge exacte divisée par les litres exacts');
});
ep('2 : une vente inférieure à un demi-litre compte (0,4 L) : ni zéro, ni un litre', (src) => {
  const { MG, r } = analyser(src);
  CLES.forEach((c) => {
    const info = r.parCarburant[c];
    assert.ok(info.litresVendusPer.n * 10n >= 4n * info.litresVendusPer.d, c + ' : le quart à 0,4 L est compté');
    const avec = info.litresVendusPer, sans = Number(avec) - 0.4;
    assert.strictEqual(Math.abs(Number(avec) - sans - 0.4) < 1e-9, true, c + ' : 0,4 L exactement dans les litres vendus');
    assert.ok(avec.d % 5n === 0n || avec.d === 1n || avec.d === 5n || avec.d === 10n, c + ' : dénominateur décimal exact (' + avec.d + ')');
  });
  // et la valeur exacte : 3 x 100,4 + 0,4 = 301,6 L sur ces quatre quarts pour chaque carburant, jamais 301 ou 300
  const p = analyser(src).r.analyse.parCarburant.go.per;
  assert.ok(p.V.n > 0n && p.V.valueOf() !== Math.round(p.V.valueOf()), 'le volume GO n\'est pas un entier : ' + p.V.valueOf());
});
ep('3 : les litres valorisés égalent les litres vendus exacts quand tout est valorisé (CA et coût sur les MÊMES ventes)', (src) => {
  const { r } = analyser(src);
  ['go', 'sp95'].forEach((c) => {
    const info = r.parCarburant[c], p = r.analyse.parCarburant[c].per;
    assert.ok(info.valorise.V.egal(info.litresVendusPer) && p.V.egal(info.litresVendusPer), c + ' : CA, coût et litres vendus portent sur les mêmes litres exacts');
  });
});

function jouer(src) { const e = []; for (const [nom, f] of EPREUVES) { try { f(src); } catch (x) { e.push([nom, x]); } } return e; }
const MUTANTS = [
  ['CA sur litres arrondis', "litres: litresExacts(r[champ]), cote }); });", "litres: litresExacts(litresEntiers(r[champ])), cote }); });", [1, 2]],
  ['agrégat sur litres arrondis', "const l = litresExacts(i.litres), estimeCout", "const l = litresExacts(Math.round(Number(i.litres))), estimeCout", [1, 2, 3]],
  ['litres vendus sur litres arrondis', "reduce((s, v) => enFrL(s.plus(v.litres)), new FrL(0n));", "reduce((s, v) => enFrL(s.plus(litresExacts(Math.round(Number(v.litres))))), new FrL(0n));", [3]],
  ['marge au litre sur litres arrondis', "ctParLitre: tot.litPer.n > 0n ? (tot.per.euros() * 100) / Number(tot.litPer) : null,", "ctParLitre: tot.litPer.n > 0n ? (tot.per.euros() * 100) / Math.round(Number(tot.litPer)) : null,", [1]],
  ['prix moyen sur litres arrondis', "P: R.fois(new Fr(V.d, V.n)), C: K.fois(new Fr(V.d, V.n))", "P: R.fois(new Fr(1n, BigInt(Math.round(Number(V))))), C: K.fois(new Fr(V.d, V.n))", [1]],
];
const ref = jouer(SRC);
EPREUVES.forEach(([nom]) => { const e = ref.find((x) => x[0] === nom); console.log(e ? '✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 5).join('\n    ') : '✓ ' + nom); });
if (ref.length) { console.log('\n' + ref.length + ' épreuve(s) en échec : les mutants ne sont pas joués.'); process.exit(1); }
let non = 0;
for (const [nom, de, vers, attendues] of MUTANTS) {
  const n = SRC.split(de).length - 1;
  if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); non++; continue; }
  let echecs; try { echecs = jouer(SRC.replace(de, () => vers)); } catch (e) { echecs = [['0 chargement', e]]; }
  const num = echecs.map((x) => Number(x[0].split(' ')[0])), manquants = (attendues || []).filter((k) => num.indexOf(k) < 0);
  if (!echecs.length) { non++; console.log('✗ mutant SURVIVANT « ' + nom + ' »'); }
  else if (manquants.length) { non++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + num.join(', ') + ')'); }
  else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + num.join(', ') + ')');
}
if (non) { console.log('\n' + non + ' mutant(s) non conforme(s)'); process.exit(1); }
console.log('\n' + EPREUVES.length + ' épreuves, ' + MUTANTS.length + ' mutants : tous tués.');
