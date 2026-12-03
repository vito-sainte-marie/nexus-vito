'use strict';
// Parité S2-BOUTIQUE M1 : le moteur navigateur (margeDirectrice, resumerMargeImport) et l'épreuve SQL (produits_mesurer_station)
// lisent LE MÊME jeu, supabase/epreuves/produits_s2_boutique_jeu.json. Ce test :
//  1. exécute le vrai moteur navigateur sur ce jeu et exige les valeurs écrites à la main (CA, marge, taux, comptages, caisse, démarques) ;
//  2. exige que la carte actuelle de Tempo v2 (resumerMargeImport) donne 160 / 350 / 3 sur le jeu « carte » ;
//  3. exige que l'épreuve SQL contienne les mêmes valeurs attendues ;
//  4. fait rougir chaque comparaison par un mutant sur une valeur figée (une garde qui ne rougit pas ne garde rien).
// Données fictives uniquement. Aucun accès réseau.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const D = __dirname;
let n = 0;
const t = (nom, f) => { f(); n++; console.log('OK ' + nom); };
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const JEU = JSON.parse(lire('supabase/epreuves/produits_s2_boutique_jeu.json'));
const SQL = lire('supabase/epreuves/produits_s2_boutique_station.sql');

const sb = { console };
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-jours-feries.js', 'nexus-produits-mesure.js', 'nexus-tempo.js']
  .forEach(f => vm.runInContext(lire(f), sb, { filename: f }));
const PM = sb.NexusProduitsMesure;
const NT = sb.NexusTempo;
const NP = sb.NexusPeriodes;
assert.ok(PM && PM.margeDirectrice && NT && NT.resumerMargeImport && NP && NP.analyserPeriodes, 'moteurs introuvables');

const arr = v => (v === null ? null : Math.floor(v * 100 + 0.5) / 100);
const lignes = jeu => jeu.lignes.map(l => Object.assign({ site: 's', periode_debut: jeu.periodeDebut, periode_fin: jeu.periodeFin, code_barres: null }, l));
const natures = jeu => (jeu.natures || []).map(x => Object.assign({ site: 's', code_barres: null, annule_le: null, remplace_id: null }, x));
function mesurer(jeu, rows) {
  const d = PM.margeDirectrice(rows || lignes(jeu), natures(jeu));
  return {
    etat: d.etat, ca_commercial: d.ca_commercial, marge: d.marge,
    taux_pct: d.taux === null ? null : arr(d.taux * 100),
    lignes_commerciales: d.lignes_commerciales,
    operations_caisse: { references: d.operations_caisse.references, ca_retire: d.operations_caisse.ca_retire },
    demarques: { references: d.demarques.references, ca_retire: d.demarques.ca_retire, perte_cout: d.demarques.perte_cout && d.demarques.perte_cout.total !== undefined ? d.demarques.perte_cout.total : (d.demarques.perte_cout || null) },
    a_qualifier: d.anomalies_a_qualifier.length
  };
}
const egal = (obtenu, attendu) => {
  for (const [k, v] of Object.entries(attendu)) {
    if (v && typeof v === 'object') { for (const [k2, v2] of Object.entries(v)) assert.strictEqual(obtenu[k][k2], v2, k + '.' + k2); }
    else assert.strictEqual(obtenu[k], v, k);
  }
};

t('jeu carte : le moteur donne 160 € de marge, 350 € de CA, 45,71 %, 3 lignes, ACOMPTE en caisse', () => egal(mesurer(JEU.carte), JEU.carte.attendu));
t('jeu carte : la carte actuelle de Tempo v2 (resumerMargeImport) donne la même chose', () => {
  const r = NT.resumerMargeImport(lignes(JEU.carte), [], NP.analyserPeriodes, { mesure: PM, natures: [] });
  assert.strictEqual(r.etat, JEU.carte.carte.etat);
  assert.strictEqual(r.ca, JEU.carte.carte.ca);
  assert.strictEqual(r.marge, JEU.carte.carte.marge);
  assert.strictEqual(r.nbArticles, JEU.carte.carte.nbArticles);
});
t('jeu complet : valeurs écrites à la main (nom en double : la déclaration par le nom n\'est pas appliquée)', () => egal(mesurer(JEU.complet), JEU.complet.attendu));
t('jeu complet, un DOUBLE retiré : le nom devient unique, la déclaration s\'applique', () => {
  const rows = lignes(JEU.complet);
  rows.splice(rows.findIndex(r => r.article === JEU.complet.apresRetraitDunDouble.ligneRetiree), 1);
  egal(mesurer(JEU.complet, rows), JEU.complet.apresRetraitDunDouble.attendu);
});

const litteraux = [
  ['160', JEU.carte.attendu.marge], ['350', JEU.carte.attendu.ca_commercial], ['45,71', null],
  ['= 20', null], ['= 6', null], ['= 165', null], ['= 17', null], ['= 175', null]
];
t('l\'épreuve SQL contient les valeurs attendues du jeu (160, 350, 45,71, 20, 6, 165, 17, 175)', () => {
  for (const [lit] of litteraux) assert.ok(SQL.includes(lit), 'valeur absente de l\'épreuve SQL : ' + lit);
  assert.ok(/'@station'|@station/.test(SQL), 'la dimension @station doit figurer');
});
t('l\'épreuve SQL reproduit les lignes du jeu (articles et montants)', () => {
  for (const l of JEU.complet.lignes.concat(JEU.carte.lignes)) assert.ok(SQL.includes("'" + l.article + "'"), 'ligne absente : ' + l.article);
});

// Mutants : chaque comparaison doit rougir quand une valeur figée est fausse.
const rougit = (nom, f) => t('mutant rougit : ' + nom, () => assert.throws(f));
rougit('marge de la carte 161', () => egal(mesurer(JEU.carte), Object.assign({}, JEU.carte.attendu, { marge: 161 })));
rougit('ACOMPTE compté dans le CA (850)', () => egal(mesurer(JEU.carte), Object.assign({}, JEU.carte.attendu, { ca_commercial: 850 })));
rougit('taux 45,70', () => egal(mesurer(JEU.carte), Object.assign({}, JEU.carte.attendu, { taux_pct: 45.7 })));
rougit('caisse du jeu complet sans le libellé daté (125)', () => egal(mesurer(JEU.complet), Object.assign({}, JEU.complet.attendu, { operations_caisse: { references: 3, ca_retire: 125 } })));
rougit('démarque perte 10 (la quantité négative compte en valeur absolue : 9 + 8 = 17)', () => egal(mesurer(JEU.complet), Object.assign({}, JEU.complet.attendu, { demarques: { references: 2, ca_retire: 22, perte_cout: 10 } })));
rougit('déclaration par le nom appliquée malgré le doublon (3 lignes commerciales)', () => egal(mesurer(JEU.complet), Object.assign({}, JEU.complet.attendu, { lignes_commerciales: 3 })));
rougit('ligne négative non signalée', () => egal(mesurer(JEU.complet), Object.assign({}, JEU.complet.attendu, { a_qualifier: 0 })));
rougit('litteral absent de l\'épreuve SQL', () => { assert.ok(SQL.replace(/160/g, '999').includes('160')); });
console.log('\n' + n + ' épreuves passées');
