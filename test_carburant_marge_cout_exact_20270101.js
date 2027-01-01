'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : épreuves du CHEMIN DE COÛT EXACT de nexus-carburant-marge.js (agregerExact, analyserExact, coutsParVente), avec MUTANTS.
// Décision du gérant du 01/01, arbitrage A (ii) : l'écran doit égaler l'outil AU CENTIME, par mois et par carburant, GNR compris. Précision de calcul, pas de méthode.
// Données FICTIVES (docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json). Aucune base, aucun réseau.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const I = require('./nexus-carburant-cout-instantane.js');

const FICHIER = path.join(__dirname, 'nexus-carburant-marge.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
const EXEMPLE = JSON.parse(fs.readFileSync(path.join(__dirname, 'docs', 'conception', 'marge-cout-stock-debut-mois-exemple-fictif.json'), 'utf8'));
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); return m.exports; }
const PRIX = 150000;   // 1,50000 €/L, un prix de vente entier (cent-millièmes) : le prix n'est pas l'objet de ces épreuves

function intervallesDuMois(MG, calcul, cle, mois) {
  const c = MG.coutsParVente(calcul, cle), l = calcul.lignes.find((x) => x.mois === mois && x.carburant === cle).resultat;
  return l.ventes.filter((v) => v.litres > 0).map((v) => ({ litres: v.litres, prixVente: PRIX, coutExact: c.parVente[v.id].coutExact, coutEstime: c.parVente[v.id].estime }));
}
const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : le coût de l\'écran égale celui de l\'outil AU CENTIME, exactement, par mois et par carburant (GO et GNR, GNR en prix moyen compris)', (MG) => {
  const calcul = I.calculer(EXEMPLE); let n = 0;
  calcul.lignes.forEach((l) => {
    if (l.resultat.statut !== 'ok') return;
    const syn = l.resultat.synthese, ag = MG.agregerExact(intervallesDuMois(MG, calcul, l.carburant, l.mois));
    const ex = syn.exact.coutCalcule;   // Fr (euros) de la fonction pure
    assert.ok(ag.K.egal(new (ag.K.constructor)(BigInt(ex.n), BigInt(ex.d)).fois(new (ag.K.constructor)(100000n))), l.mois + ' ' + l.carburant + ' : coût exact (fraction) égal à celui de l\'outil');
    assert.strictEqual(Math.round(ag.K.euros() * 100), Math.round(syn.coutCalcule * 100), l.mois + ' ' + l.carburant + ' : égal au centime');
    assert.ok(ag.marge.plus(ag.K).egal(ag.R), l.mois + ' ' + l.carburant + ' : marge = ventes moins coût, exactement');
    n++;
  });
  assert.strictEqual(n, 4, 'GO et GNR, novembre et décembre');
});
ep('2 : pourquoi le chemin exact : le coût par litre arrondi à 5 décimales (ancien chemin) s\'écarte de l\'outil sur le GNR en prix moyen (décembre)', (MG) => {
  const calcul = I.calculer(EXEMPLE), l = calcul.lignes.find((x) => x.mois === '2026-12' && x.carburant === 'gnr').resultat;
  const ex = l.synthese.exact.coutCalcule;
  const ancien = MG.agreger(l.ventes.filter((v) => v.litres > 0).map((v) => ({ litres: v.litres, prixVente: PRIX, cout: Math.round(v.coutParLitre.n * 100000n / v.coutParLitre.d > 0n ? Number(v.coutParLitre.n * 100000n) / Number(v.coutParLitre.d) : 0) })));
  assert.notStrictEqual(ancien.K, BigInt(ex.n) * 100000n / BigInt(ex.d), 'l\'ancien chemin n\'est pas exact sur ce mois');
  assert.ok(Math.abs(Number(ancien.K) / 100000 - l.synthese.coutCalcule) > 0, 'écart non nul');
});
ep('3 : précision, pas méthode : avec des coûts déjà entiers, analyserExact rend EXACTEMENT ce que rend analyser (mêmes champs, mêmes états, mêmes identités)', (MG) => {
  const base = [{ litres: 3000, prixVente: 160000, cout: 120000 }, { litres: 2500, prixVente: 160000, cout: 125000, coutEstime: true, cas: 'livraison_dans_le_quart' }];
  const ref = [{ litres: 2000, prixVente: 155000, cout: 118000 }, { litres: 1000, prixVente: 155000, cout: 118000, prixEstime: true }];
  const exact = (l) => l.map((i) => Object.assign({}, i, { coutExact: new (MG.analyser({}).margePer.constructor)(BigInt(i.litres) * BigInt(i.cout)) }));
  const a = MG.analyser({ go: { ref, per: base } }), b = MG.analyserExact({ go: { ref: exact(ref), per: exact(base) } });
  ['margePer', 'margeRef', 'variation', 'sommeEffets', 'sommeAPart', 'ecartReference'].forEach((k) => assert.ok(a[k].egal(b[k]), k));
  assert.strictEqual(a.litresPer, BigInt(b.litresPer.n / b.litresPer.d)); assert.strictEqual(b.litresPer.d, 1n, 'litres entiers : fraction entière'); assert.strictEqual(a.litresRef, BigInt(b.litresRef.n / b.litresRef.d)); assert.strictEqual(a.ctParLitre, b.ctParLitre);
  const norm = (e) => JSON.parse(JSON.stringify(e, (k, v) => (typeof v === 'bigint' ? String(v) : (v && typeof v === 'object' && v.n !== undefined ? String(v.n / v.d) : v)))); assert.deepStrictEqual(norm(b.etats), norm(a.etats));
  assert.strictEqual(b.parCarburant.go.statut, a.parCarburant.go.statut);
  assert.deepStrictEqual(Object.keys(b).sort(), Object.keys(a).sort());
});
ep('4 : coutsParVente : un mois « estimé » rend toutes ses ventes estimées ; seuls les cas déjà connus sont des cas d\'estimation ; les causes nouvelles sont TRANSMISES sans être des cas ; un mois non calculable n\'a aucun coût inventé', (MG) => {
  const calcul = JSON.parse(JSON.stringify({ lignes: [] }));
  const fr = (n, d) => ({ n: BigInt(n), d: BigInt(d) });
  calcul.lignes = [
    { mois: '2026-12', carburant: 'go', resultat: { statut: 'ok', synthese: { etat: 'estime', causesEstime: ['chaine_interrompue', 'origine_prix_a_confirmer'] }, ventes: [{ id: '2026-12-05#1', litres: 10, cas: ['livraison_dans_le_quart', 'ecart_inconnu'], exact: { cout: fr(12, 1) } }, { id: '2026-12-06#1', litres: 10, cas: [], exact: { cout: fr(11, 1) } }] } },
    { mois: '2027-01', carburant: 'go', resultat: { statut: 'non_calculable', motif: 'stock_du_1er_absent' } },
    { mois: '2026-12', carburant: 'gnr', resultat: { statut: 'ok', synthese: { etat: 'calcule', causesEstime: [] }, ventes: [{ id: '2026-12-05#1', litres: 5, cas: [], exact: { cout: fr(5, 1) } }] } },
  ];
  const c = MG.coutsParVente(calcul, 'go');
  assert.strictEqual(c.parVente['2026-12-06#1'].estime, true, 'mois estimé : la vente sans cas propre l\'est aussi');
  assert.deepStrictEqual(c.parVente['2026-12-05#1'].cas, ['livraison_dans_le_quart'], 'seul le cas connu est un cas d\'estimation');
  assert.ok(c.parVente['2026-12-05#1'].causes.indexOf('chaine_interrompue') >= 0 && c.parVente['2026-12-05#1'].causes.indexOf('ecart_inconnu') >= 0, 'causes transmises');
  assert.deepStrictEqual(c.moisNonCalculables, { '2027-01': 'stock_du_1er_absent' });
  assert.ok(!('2027-01' in c.causesParMois), 'aucun coût ni cause inventés pour un mois non calculable');
  assert.strictEqual(MG.coutsParVente(calcul, 'gnr').parVente['2026-12-05#1'].estime, false);
  assert.ok(c.parVente['2026-12-06#1'].coutExact.egal(new (c.parVente['2026-12-06#1'].coutExact.constructor)(1100000n)), 'coût en cent-millièmes : 11 € x 100 000');
});

function jouer(MG) { const e = []; for (const [nom, f] of EPREUVES) { try { f(MG); } catch (x) { e.push([nom, x]); } } return e; }
const MUTANTS = [
  ['coût par litre arrondi à l\'unité (ancien chemin)', 'K = K.plus(i.coutExact);', 'K = K.plus(new Fr(BigInt(i.litres) * BigInt(Math.round(i.coutExact.euros() * UNITE / i.litres))));', [1]],
  ['coût ignoré dans la marge exacte', 'marge: R.moins(K), P: R.fois(new Fr(V.d, V.n)), C: K.fois', 'marge: R, P: R.fois(new Fr(V.d, V.n)), C: K.fois', [1, 3]],
  ['marge de la période prise sur la référence', 'tot.per = tot.per.plus(r1.marge);', 'tot.per = tot.per.plus(r0.marge);', [3]],
  ['litres confirmés comptés même estimés', "if (!estimeCout && !estimePrix) litresSurs = enFrL(litresSurs.plus(l));", "litresSurs = enFrL(litresSurs.plus(l));", [3]],
  ['mois estimé non propagé aux ventes', "estime: syn.etat === 'estime' || (v.cas || []).length > 0", "estime: (v.cas || []).length > 0", [4]],
  ['causes nouvelles prises pour des cas d\'estimation affichables', "const cas = (v.cas || []).filter(c => CAS_ESTIMATION[c]);", "const cas = (v.cas || []);", [4]],
  ['causes du mois non transmises', "const causes = Array.from(new Set(syn.causesEstime.concat(v.cas || [])));", "const causes = (v.cas || []).slice();", [4]],
  ['coût inventé pour un mois non calculable', "if (r.statut !== 'ok') { out.moisNonCalculables[l.mois] = r.motif || 'non_calculable'; return; }", "if (r.statut !== 'ok') { out.moisNonCalculables[l.mois] = r.motif || 'non_calculable'; }", [4]],
];
const ref = jouer(charger(SRC));
EPREUVES.forEach(([nom]) => { const e = ref.find((x) => x[0] === nom); console.log(e ? '✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 4).join('\n    ') : '✓ ' + nom); });
if (ref.length) { console.log('\n' + ref.length + ' épreuve(s) en échec : les mutants ne sont pas joués.'); process.exit(1); }
let non = 0;
for (const [nom, de, vers, attendues] of MUTANTS) {
  const n = SRC.split(de).length - 1;
  if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); non++; continue; }
  let echecs; try { echecs = jouer(charger(SRC.replace(de, () => vers))); } catch (e) { echecs = [['0 chargement', e]]; }
  const num = echecs.map((x) => Number(x[0].split(' ')[0])), manquants = (attendues || []).filter((k) => num.indexOf(k) < 0);
  if (!echecs.length) { non++; console.log('✗ mutant SURVIVANT « ' + nom + ' »'); }
  else if (manquants.length) { non++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + num.join(', ') + ')'); }
  else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + num.join(', ') + ')');
}
if (non) { console.log('\n' + non + ' mutant(s) non conforme(s)'); process.exit(1); }
console.log('\n' + EPREUVES.length + ' épreuves, ' + MUTANTS.length + ' mutants : tous tués.');
