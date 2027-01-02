'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : le calcul de production est IDENTIQUE à la référence de la fiche (docs/conception/maquettes/marge-stock-carburant-calculs.js).
// Deux preuves indépendantes : (1) le TEXTE des blocs de référence figure à l'identique dans nexus-carburant-marge.js ; (2) les RÉSULTATS des mêmes cas
// (les douze de la fiche et le cas de recette) sont égaux, valeur par valeur. Chaque mutant du calcul doit faire échouer la partie (2) à lui seul.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
const { assemblageAncien } = require('./marge-assemblage-ancien-reference.js');
const REF_CHEMIN = path.join(__dirname, 'docs', 'conception', 'maquettes', 'marge-stock-carburant-calculs.js');
const REF_TXT = fs.readFileSync(REF_CHEMIN, 'utf8').split('\n');
const REF = require(REF_CHEMIN);
const { M, Q } = O.chargerMoteurEtQualification();

// (1) blocs de la référence repris tels quels : fractions à fenetres ; qualifierPeriode ; cmpAuxVentes ; intervallesDepuisQuarts à ajusterRobuste
const BLOCS = [[13, 190], [199, 214], [226, 248], [250, 336]];
// LOT D (décision 5) : le noyau compte en cent-millièmes d'euro par litre (UNITE = 100000), la référence en millièmes. Les SEULES lignes qui diffèrent sont ces cinq substitutions d'échelle
// (euros(), son commentaire, arrondirEuros, 14 ct/L, le commentaire des prix de intervallesDepuisQuarts) ; chacune doit exister exactement une fois dans la référence.
const ECHELLE = [
  ["  // valeur en euros (le calcul interne est en millièmes d'euro) ; pour l'AFFICHAGE seulement\n  euros() { return Number(this.n) / Number(this.d) / 1000; }", "  // valeur en euros (le calcul interne est en cent-millièmes d'euro) ; pour l'AFFICHAGE seulement\n  euros() { return Number(this.n) / Number(this.d) / UNITE; }"],
  ["function arrondirEuros(f) { // f en millièmes d'euro (Fr) -> euros entiers (BigInt), demi vers l'extérieur de zéro\n  const num = f.n, den = f.d * 1000n,", "function arrondirEuros(f) { // f en cent-millièmes d'euro (Fr) -> euros entiers (BigInt), demi vers l'extérieur de zéro\n  const num = f.n, den = f.d * BigInt(UNITE),"],
  ["* 10n; // 14 ct/L = 140 millièmes d'euro par litre", "* BigInt(UNITE / 100); // 14 ct/L = 14 000 cent-millièmes d'euro par litre"],
  ["prix et cout : { go, sp95, gnr } en millièmes d'euro par litre (valeur unique pour le rejeu).", "prix et cout : { go, sp95, gnr } dans l'unité du noyau, le cent-millième d'euro par litre (valeur unique pour le rejeu)."],
];
const substituer = (t) => ECHELLE.reduce((x, [de, vers]) => (x.includes(de) ? x.replace(de, vers) : x), t);
ECHELLE.forEach(([de]) => assert.strictEqual(REF_TXT.join('\n').split(de).length - 1, 1, 'substitution d\'échelle : motif de la référence trouvé une fois : ' + de.slice(0, 50)));
BLOCS.forEach(([a, b]) => {
  const texte = substituer(REF_TXT.slice(a - 1, b).join('\n'));
  assert.ok(texte.length > 200, 'bloc de référence lu');
  assert.ok(O.SRC.noyau.includes(texte), 'le bloc de la référence (lignes ' + a + ' à ' + b + ') figure à l\'identique dans nexus-carburant-marge.js');
});
console.log('OK texte : les 4 blocs de la référence (lignes 13-190, 199-214, 226-248, 250-336) sont repris à l\'identique');

// (2) les cas
let K = 1;   // facteur d'échelle des entrées : 1 pour la référence (millièmes), UNITE / 1000 pour le noyau (cent-millièmes) ; posé avant chaque rejeu
const eur = (f) => Math.round(f.euros() * 1e6) / 1e6;
const mk = (litres, vente, cout) => [{ litres, prixVente: vente * K, cout: cout * K }];
const recetteDe = () => ({ go: { ref: mk(70000, 1764, 1600), per: mk(70000, 1754, 1610) }, sp95: { ref: mk(80000, 1775, 1650), per: mk(88000, 1765, 1630) }, gnr: { ref: mk(2000, 1200, 1060), per: mk(2000, 1200, 1100) } });
const jolis = (n, pGo, pSp) => { const out = []; for (let j = 1; j <= n; j++) for (let q = 1; q <= 2; q++) { const go = 800 + ((j * 137 + q * 311) % 700), sp = 1000 + ((j * 211 + q * 97) % 900); out.push({ date: '2026-12-' + String(j).padStart(2, '0'), quart: q, go_l: go, sp95_l: sp, gnr_l: 0, montant: Math.round((go * (typeof pGo === 'function' ? pGo(j) : pGo) + sp * (typeof pSp === 'function' ? pSp(j) : pSp)) * 100) / 100 }); } return out; };
const L = (quart, go, sp95, gnr) => ({ quart: String(quart), litrage_gazole: go, litrage_sp95: sp95, litrage_gnr: gnr });
const liv = [
  { date: '2026-12-02', quartDuJour: null, stockAvantL: 10000, quantiteL: 10000, cout: 1.2 }, { date: '2026-12-05', quartDuJour: 2, stockAvantL: 12000, quantiteL: 10000, cout: 1.1 },
  { date: '2026-12-09', quartDuJour: null, stockAvantL: 9000, quantiteL: 10000, cout: null }];
const ventesCmp = [{ date: '2026-12-03', quart: 1, litres: 8000 }, { date: '2026-12-05', quart: 1, litres: 4000 }, { date: '2026-12-05', quart: 2, litres: 4000 }, { date: '2026-12-06', quart: 1, litres: 6000 }, { date: '2026-12-10', quart: 1, litres: 5000 }];
const attendus = ['1', '2'];

const CAS = {
  '1 cas de recette (novembre 21 760, décembre 22 160, 160 000 L, 13,85 ct/L, -240, +400, effets)': (m) => m.analyser(recetteDe()),
  '2 carburant sans vente en période ou en référence': (m) => [m.analyser({ go: recetteDe().go, gnr: { ref: mk(2000, 1200, 1060), per: [] } }), m.analyser({ go: recetteDe().go, gnr: { ref: [], per: mk(2000, 1200, 1100) } })],
  '3 plusieurs prix de vente et de coût dans la période (moyenne pondérée exacte)': (m) => m.analyser({ go: { ref: mk(70000, 1764, 1600), per: [{ litres: 30000, prixVente: 1754 * K, cout: 1610 * K }, { litres: 40000, prixVente: 1790 * K, cout: 1612 * K }] } }),
  '4 périodes (mois, mois clos, plafonné, 3, 6, 12 mois, année, bissextile, 1er janvier)': (m) => [['mois', '2026-12-29'], ['mois', '2026-12-01'], ['mois', '2026-03-31'], ['3m', '2026-12-29'], ['6m', '2026-12-29'], ['12m', '2026-12-29'], ['annee', '2026-12-29'], ['annee', '2024-03-01'], ['annee', '2027-01-01'], ['3m', '2027-01-15']].map(([t, d]) => m.fenetres(t, d)).concat([m.libelleDates('2026-12-01', '2026-12-28')]),
  '5 qualité des ventes : quart manquant, litrage non renseigné, zéro saisi': (m) => m.qualifierPeriode(Q, { '2026-12-01': [L(1, 900, 1000, 20), L(2, 800, 900, 10)], '2026-12-02': [L(1, 900, 1000, 20)], '2026-12-03': [L(1, 900, 1000, null), L(2, 800, 900, null)], '2026-12-04': [L(1, 900, 1000, 0), L(2, 800, 900, 0)] }, attendus),
  '6 CMP à chaque vente (livraison dans le quart, livraison sans coût)': (m) => m.cmpAuxVentes(M, liv, ventesCmp),
  '7 prix du mois déduits : propre, quart GNR, prix changé, aberrant, un seul quart, colinéarité': (m) => {
    const aber = jolis(28, 1.754, 1.765); aber[10].montant += 300; const avecGnr = jolis(28, 1.754, 1.765); avecGnr[5].gnr_l = 40; avecGnr[5].montant += 48;
    return [m.deduirePrixDuMois(jolis(28, 1.754, 1.765)), m.deduirePrixDuMois(avecGnr), m.deduirePrixDuMois(jolis(28, j => (j < 15 ? 1.754 : 1.80), j => (j < 15 ? 1.765 : 1.81))), m.deduirePrixDuMois(aber),
      m.deduirePrixDuMois(jolis(1, 1.754, 1.765).slice(0, 1)), m.deduirePrixDuMois(jolis(10, 1.754, 1.765).map(q => ({ ...q, sp95_l: q.go_l * 1.25, montant: Math.round((q.go_l * 1.754 + q.go_l * 1.25 * 1.765) * 100) / 100 })))];
  },
  '8 état « estimée » : les six cas d\'estimation, côté période et côté référence': (m) => Object.keys(REF.CAS_ESTIMATION).map(cas => [
    m.analyser({ go: { ref: recetteDe().go.ref, per: [m.intervalleDepuisCas({ litres: 10000, prixVente: 1754 * K, cout: 1610 * K }, cas), { litres: 60000, prixVente: 1754 * K, cout: 1610 * K }] }, sp95: recetteDe().sp95, gnr: recetteDe().gnr }),
    m.analyser({ go: { ref: [m.intervalleDepuisCas({ litres: 10000, prixVente: 1764 * K, cout: 1600 * K }, cas), { litres: 60000, prixVente: 1764 * K, cout: 1600 * K }], per: recetteDe().go.per }, sp95: recetteDe().sp95, gnr: recetteDe().gnr })]),
  '9 arrondi : une seule fois, total = arrondi du total exact, écart libellé': (m) => {
    const F = m.Fr; const d = m.detailArrondi({ go: new F(10400n * BigInt(K)), sp95: new F(10400n * BigInt(K)), gnr: new F(10400n * BigInt(K)) }, new F(31200n * BigInt(K))); const d2 = m.detailArrondi({ a: new F(10600n * BigInt(K)), b: new F(10600n * BigInt(K)) }, new F(21200n * BigInt(K)));
    return [d, d2, m.libelleEcartArrondi(d.ecartArrondi), m.libelleEcartArrondi(d2.ecartArrondi), m.libelleEcartArrondi(0n), m.arrondirEuros(new F(-10500n * BigInt(K))), m.arrondirEuros(new F(10500n * BigInt(K)))];
  },
  '10 GNR : 0 saisi, litrage absent, quart manquant': (m) => { const b = jolis(28, 1.754, 1.765); const absent = b.map(q => ({ ...q })); absent[7].gnr_l = null; return [m.deduirePrixDuMois(b), m.deduirePrixDuMois(absent), m.deduirePrixDuMois(b.filter((_, i) => i !== 7))]; },
  '11 repli sur le prix de référence du fournisseur : marge estimée, valeur inchangée': (m) => m.analyser({ go: { ref: recetteDe().go.ref, per: [m.intervalleDepuisCas({ litres: 70000, prixVente: 1754 * K, cout: 1610 * K }, 'cout_repli_reference_fournisseur')] }, sp95: recetteDe().sp95, gnr: recetteDe().gnr }),
  '12 un quart qui vend du GNR compte dans la marge (litres de GO, SP95 et GNR)': (m) => {
    const qm = [{ date: '2026-12-01', quart: 1, go_l: 900, sp95_l: 1000, gnr_l: 0 }, { date: '2026-12-01', quart: 2, go_l: 800, sp95_l: 900, gnr_l: 40 }, { date: '2026-12-02', quart: 1, go_l: 700, sp95_l: 1100, gnr_l: 25 }, { date: '2026-12-02', quart: 2, go_l: 650, sp95_l: 950, gnr_l: null }];
    const iv = m.intervallesDepuisQuarts(qm, { go: 1754 * K, sp95: 1765 * K, gnr: 1200 * K }, { go: 1610 * K, sp95: 1630 * K, gnr: 1100 * K });
    const ivMilliemes = {}; Object.keys(iv).forEach(c => { ivMilliemes[c] = iv[c].map(x => ({ ...x, prixVente: x.prixVente / K, cout: x.cout / K })); });   // les intervalles rendus sont à l'échelle du noyau : ramenés aux millièmes de la référence
    return [ivMilliemes, m.analyser({ go: { ref: [], per: iv.go }, sp95: { ref: [], per: iv.sp95 }, gnr: { ref: [], per: iv.gnr } })];
  },
  '14 un cas d\'estimation hors de la liste fermée est refusé': (m) => { try { m.intervalleDepuisCas({ litres: 1, prixVente: 1 * K, cout: 1 * K }, 'cas_invente'); return 'accepté'; } catch (e) { return e.message; } },
};

// Chemin de bout en bout : les lignes lues (quarts, livraisons, tarifs) passent par l'assemblage de production et retrouvent les valeurs de la fiche.
function recetteDeBoutEnBout(prod) {
  const r = assemblageAncien(prod)(O.entreesRecetteAncienne(M, Q));   // l'ANCIEN assemblage (déplacé hors de la production au lot 2) : ce cas protège l'ancien noyau, ses attentes sont celles d'avant
  const A = r.analyse, e = (f) => Math.round(f.euros() * 1e6) / 1e6;
  return { ref: e(A.margeRef), per: e(A.margePer), litres: String(A.litresPer), ct: Math.round(A.ctParLitre * 100) / 100, ecart: e(A.ecartReference), variation: e(A.variation),
    go: [e(A.parCarburant.go.per.marge), e(A.parCarburant.go.effets.vente), e(A.parCarburant.go.effets.achat), e(A.parCarburant.go.effets.volume)],
    sp95: [e(A.parCarburant.sp95.per.marge), e(A.parCarburant.sp95.effets.vente), e(A.parCarburant.sp95.effets.achat), e(A.parCarburant.sp95.effets.volume)],
    gnr: [e(A.parCarburant.gnr.per.marge), e(A.parCarburant.gnr.effets.vente), e(A.parCarburant.gnr.effets.achat), e(A.parCarburant.gnr.effets.volume)], confirmee: !A.etats.totalEstime };
}
const ATTENDU_RECETTE = { ref: 21760, per: 22160, litres: '160000', ct: 13.85, ecart: -240, variation: 400, go: [10080, -700, -700, 0], sp95: [11880, -880, 1760, 1000], gnr: [200, 0, -80, 0], confirmee: true };

// Rend la liste des cas qui diffèrent de la référence ; vide = identique.
function ecarts(prod) {
  const out = [];
  Object.keys(CAS).forEach(nom => {
    let a, b;
    try { K = 1; a = O.serEuros(CAS[nom](REF), 1000); K = (prod.UNITE || 1000) / 1000; b = O.serEuros(CAS[nom](prod), prod.UNITE || 1000); } catch (e) { out.push(nom + ' (exception : ' + e.message + ')'); return; }
    try { assert.deepStrictEqual(b, a); } catch (e) { out.push(nom); }
  });
  try { assert.deepStrictEqual(recetteDeBoutEnBout(prod), ATTENDU_RECETTE); } catch (e) { out.push('13 cas de recette de bout en bout (lignes lues -> assemblage -> noyau)'); }
  return out;
}

const prod = O.chargerModule(O.SRC.noyau, {});
const e0 = ecarts(prod);
assert.deepStrictEqual(e0, [], 'production = référence sur tous les cas : ' + e0.join(' | '));
Object.keys(CAS).forEach(n => console.log('OK identique à la référence : ' + n));
console.log('OK identique à la référence : 13 cas de recette de bout en bout (novembre 21 760, décembre 22 160, 160 000 L, 13,85 ct/L, -240, +400 ; GO 10 080 (-700, -700, 0), SP95 11 880 (-880, +1 760, +1 000), GNR 200 (0, -80, 0))');

// (3) mutants du calcul : chacun doit faire échouer la partie comportement (2), sans l'aide du contrôle de texte
const MUTANTS = [
  ['effet Achat de signe inversé', 'const achat = V1.fois(ref.C.moins(per.C));', 'const achat = V1.fois(per.C.moins(ref.C));'],
  ['effet Vente calculé sur les litres de la référence', 'const vente = V1.fois(per.P.moins(ref.P));', 'const vente = V0.fois(per.P.moins(ref.P));'],
  ['effet Volume sans la marge unitaire de la référence', 'const volume = V1.moins(V0).fois(ref.P.moins(ref.C));', 'const volume = V1.moins(V0).fois(per.P.moins(per.C));'],
  ['marge = ventes moins ventes (coût ignoré)', 'marge: new Fr(R - K), P:', 'marge: new Fr(R), P:'],
  ['total affiché = somme des arrondis', 'const totalAffiche = arrondirEuros(total);', 'const totalAffiche = somme;'],
  ['arrondi vers zéro au lieu de vers l\'extérieur', 'const q = (2n * a + den) / (2n * den);', 'const q = (2n * a) / (2n * den);'],
  ['état estimé jamais propagé au total', 'estimeePer = estimeePer || a1.estimee;', 'estimeePer = false;'],
  ['effet Achat jamais marqué estimé', "achat: per.coutEstime || ref.coutEstime,", 'achat: false,'],
  ['variation estimée seulement par la période', 'variationEstimee: per.estimee || ref.estimee };', 'variationEstimee: per.estimee };'],
  ['mois de référence plus court non plafonné', 'const jourRef = Math.min(jourFin, finRefMois);', 'const jourRef = jourFin;'],
  ['premier du mois : mois courant au lieu du dernier clos', 'if (J === 1) {', 'if (false) {'],
  ['horloge de l\'appareil au lieu du jour de la station', "const [A, M, J] = aujourdhui.split('-').map(Number);", "const _n = new Date(); const [A, M, J] = [_n.getFullYear(), _n.getMonth() + 1, _n.getDate()];"],
  ['null converti en zéro dans le GNR', "if (q[champ[c]] == null) return;", "if (false) return;"],
  ['quart à GNR exclu de la marge', "if (q[champ[c]] == null) return;", "if (q[champ[c]] == null || Number(q.gnr_l) > 0) return;"],
  ['CMP figé à la première livraison coûtée', "cmp = M.calculerCmpApresLivraison({ cmpPrecedent: cmp,", "cmp = cmp != null ? cmp : M.calculerCmpApresLivraison({ cmpPrecedent: cmp,"],
  ['livraison dans le quart non estimée', "const memeQuart = parQuart[e.date + '|' + e.quart];", "const memeQuart = null;"],
  ['livraison sans coût non estimée', "sansCoutDepuis > 0, motif:", "false, motif:"],
  ['quart à GNR = 0 écarté de la déduction des prix', "else if (Number(q.gnr_l) > 0) ecartes.push({ ...id, motif: 'vend_du_gnr' });", "else if (Number(q.gnr_l) >= 0) ecartes.push({ ...id, motif: 'vend_du_gnr' });"],
  ['colinéarité non détectée', 'if (!(colin > SEUIL_COLINEARITE)) return', 'if (false) return'],
  ['quart GNR non retiré de la déduction', "else if (Number(q.gnr_l) > 0) ecartes.push({ ...id, motif: 'vend_du_gnr' });", "else if (false) ecartes.push({ ...id, motif: 'vend_du_gnr' });"],
  ['aberrant jamais retiré', 'if (res[pire] <= TOLERANCE_EUROS || util.length <= 2) break;', 'break;'],
  ['quart manquant compté comme zéro (qualité)', "if (q.ventes[cle] == null) {", "if (false) {"],
  ['cas d\'estimation inconnu accepté', "if (!CAS_ESTIMATION[cas]) throw new Error('cas d\\'estimation inconnu : ' + cas);", ""],
  ['échelle : euros() reste en millièmes', 'Number(this.d) / UNITE; }', 'Number(this.d) / 1000; }'],
  ['échelle : l\'arrondi du montant reste en millièmes', 'den = f.d * BigInt(UNITE),', 'den = f.d * 1000n,'],
  ['échelle : 14 ct/L comptés en millièmes', '* BigInt(UNITE / 100);', '* 10n;'],
  ['le total ignore le litrage estimé', 'if (!i.coutEstime && !i.prixEstime) Vconf += l;', 'Vconf += l;'],
];
const survivants = [];
MUTANTS.forEach(([nom, avant, apres]) => {
  const n = O.SRC.noyau.split(avant).length - 1;
  assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  let tue;
  try { tue = ecarts(O.chargerModule(O.SRC.noyau.replace(avant, apres), {})).length > 0; } catch (err) { tue = true; }
  if (!tue) survivants.push(nom);
});
assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' | '));
console.log('OK ' + MUTANTS.length + ' mutants du calcul, tous tués par la comparaison de comportement');
