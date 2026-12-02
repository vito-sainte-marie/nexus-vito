'use strict';
// Parité S2 Produits : le moteur navigateur (NexusProduitsMesure.mesurer) et l'épreuve SQL (produits_mesurer)
// lisent LE MÊME jeu, supabase/epreuves/produits_s2_jeu.json. Ce test :
//  1. exécute le vrai moteur navigateur sur ce jeu et agrège par article avec les règles d'état de la SQL ;
//  2. exige que la sortie égale les valeurs figées (quantité, CA HT, coût PMP, marge estimée, état et taux de TVA,
//     non_mesure) ;
//  3. exige que les blocs littéraux de supabase/epreuves/produits_s2.sql (jeu, js, att) égalent le JSON ;
//  4. fait rougir chaque comparaison par un mutant sur une valeur figée (une garde qui ne rougit pas ne garde rien).
// Données fictives uniquement.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const D = __dirname;
let n = 0;
const t = (nom, f) => { f(); n++; console.log('OK ' + nom); };
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');

const JEU = JSON.parse(lire('supabase/epreuves/produits_s2_jeu.json'));
const SQL = lire('supabase/epreuves/produits_s2.sql');

const sb = { console };
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js']
  .forEach(f => vm.runInContext(lire(f), sb, { filename: f }));
const PM = sb.NexusProduitsMesure;

// Arrondi de la SQL (produits_arrondi) : demi vers le haut.
const arr = v => (v === null ? null : Math.floor(v * 100 + 0.5) / 100);

function executerMoteur(jeu) {
  const products = jeu.jeu.map(r => Object.assign({ site: jeu.site, periode_debut: jeu.periodeDebut, periode_fin: jeu.periodeFin, code_barres: null }, r));
  const conf = (jeu.tvaConfirmations || []).map((c, i) => Object.assign({ id: i + 1, confirme_par: 'test' }, c));
  const r = PM.mesurer({ products, site: jeu.site, periodeDebut: jeu.periodeDebut, periodeFin: jeu.periodeFin, natures: [], tvaConfirmations: conf, justifications: [], precedent: [], stockReleves: [], dateReference: jeu.periodeFin });
  assert.strictEqual(r.mesures.length, products.length, 'une mesure par ligne');
  return { products, mesures: r.mesures };
}

// Agrège par article comme produits_mesurer (SQL) et rend {article: {indicateur: {valeur, etat, unite}}}.
function agreger({ products, mesures }) {
  const par = {};
  mesures.forEach((m, i) => {
    const p = products[i];
    const a = par[p.article] = par[p.article] || { nature: null, lignes: [] };
    a.lignes.push({ p, m });
  });
  const sortie = {};
  for (const [art, a] of Object.entries(par)) {
    const hors = a.lignes.filter(x => x.m.exclue_indicateurs);
    const gardees = a.lignes.filter(x => !x.m.exclue_indicateurs);
    const o = sortie[art] = { nature: a.lignes[0].m.nature.cle, ind: {} };
    const nn = gardees.length;
    if (hors.length && !nn) continue;
    const qte = gardees.reduce((s, x) => s + x.m.eligibilite.unites, 0);
    const ca = gardees.reduce((s, x) => s + x.p.ca, 0);
    const avecCout = gardees.filter(x => x.m.pmp.valeur !== null && x.m.pmp.valeur !== undefined && x.m.eligibilite.unites !== null);
    const cout = avecCout.reduce((s, x) => s + x.m.eligibilite.unites * x.m.pmp.valeur, 0);
    const avecMarge = gardees.filter(x => x.m.marge_totale.valeur !== null && x.m.marge_totale.valeur !== undefined);
    const marge = avecMarge.reduce((s, x) => s + x.m.marge_totale.valeur, 0);
    const caMarge = avecMarge.reduce((s, x) => s + x.p.ca, 0);
    o.ind.quantite_vendue = { valeur: nn ? arr(qte) : null, etat: nn ? 'mesure' : 'non_mesure', unite: 'unités' };
    o.ind.ca_ht = { valeur: nn ? arr(ca) : null, etat: nn ? 'mesure' : 'non_mesure', unite: '€' };
    const ec = !avecCout.length ? 'non_mesure' : (avecCout.length < nn ? 'partiel' : 'mesure');
    o.ind.cout_pmp = { valeur: ec === 'non_mesure' ? null : arr(cout), etat: ec, unite: '€' };
    const em = (!avecMarge.length || caMarge <= 0) ? 'non_mesure' : (avecMarge.length < nn ? 'partiel' : 'mesure');
    o.ind.marge_estimee_pmp = { valeur: em === 'non_mesure' ? null : arr(marge), etat: em, unite: '€' };
    // TVA : état de la déclaration la plus forte parmi les lignes (incohérente > confirmée > importée).
    const etats = gardees.map(x => x.m.tva.etat);
    const et = etats.includes('incoherente') ? 'incoherente' : (etats.includes('confirmee') ? 'confirmee' : 'importee');
    const taux = et === 'incoherente' ? null : gardees.find(x => x.m.tva.etat === et).m.tva.taux_retenu;
    o.ind.tva_taux = { valeur: taux, etat: et === 'incoherente' ? 'non_mesure' : 'mesure', unite: '%:' + et };
  }
  return sortie;
}

// Compare la sortie du moteur aux valeurs figées ; rend la liste des écarts (vide = parité).
function comparer(jeu, sortie) {
  const ecarts = [];
  for (const nat of jeu.natures) {
    const s = sortie[nat.article];
    if (!s) { ecarts.push('article absent du moteur : ' + nat.article); continue; }
    if (s.nature !== nat.nature) ecarts.push(nat.article + ' nature ' + s.nature + ' ≠ ' + nat.nature);
    if (nat.nature === 'produit_commercial') {
      const tv = s.ind.tva_taux;
      if (!tv) { ecarts.push(nat.article + ' attendu commercial mais exclu par le moteur'); continue; }
      if (tv.unite.split(':')[1] !== nat.etat_tva) ecarts.push(nat.article + ' état TVA ' + tv.unite + ' ≠ ' + nat.etat_tva);
      if (tv.valeur !== nat.taux) ecarts.push(nat.article + ' taux ' + tv.valeur + ' ≠ ' + nat.taux);
    } else if (Object.keys(s.ind).length) ecarts.push(nat.article + ' exclu mais mesuré');
  }
  for (const a of jeu.attendus) {
    const s = sortie[a.article];
    const g = s && s.ind[a.indicateur];
    if (!g) {
      // Article absent du jeu : la SQL rend non_mesure, valeur nulle.
      if (a.etat !== 'non_mesure' || a.valeur !== null) ecarts.push(a.article + '/' + a.indicateur + ' absent mais attendu ' + a.etat);
      continue;
    }
    if (g.valeur !== a.valeur) ecarts.push(a.article + '/' + a.indicateur + ' valeur ' + g.valeur + ' ≠ ' + a.valeur);
    if (g.etat !== a.etat) ecarts.push(a.article + '/' + a.indicateur + ' état ' + g.etat + ' ≠ ' + a.etat);
    if (g.unite !== a.unite) ecarts.push(a.article + '/' + a.indicateur + ' unité ' + g.unite + ' ≠ ' + a.unite);
  }
  return ecarts;
}

// Lit les tuples littéraux d'un bloc « insert into <table> values ... ; » de l'épreuve SQL.
function tuples(nomTable) {
  const m = SQL.match(new RegExp('insert into ' + nomTable + ' values\\s*([\\s\\S]*?);\\s*\\n'));
  assert.ok(m, 'bloc ' + nomTable + ' introuvable dans produits_s2.sql');
  const res = [];
  const re = /\(((?:'[^']*'|[^()'])*)\)/g;
  let x;
  while ((x = re.exec(m[1]))) {
    res.push(x[1].match(/'[^']*'|[^,\s][^,]*/g).map(v => {
      v = v.trim();
      if (v === 'null') return null;
      if (v[0] === "'") return v.slice(1, -1);
      return Number(v);
    }));
  }
  return res;
}

const execution = executerMoteur(JEU);
const sortie = agreger(execution);

t('le jeu partagé est non vide et couvre exclusions, partiel, incohérent, confirmé, article absent', () => {
  assert.ok(JEU.jeu.length >= 13 && JEU.natures.length >= 11 && JEU.attendus.length >= 18);
  const nat = new Set(JEU.natures.map(x => x.nature));
  assert.ok(nat.has('operation_caisse') && nat.has('demarque_perime_casse') && nat.has('produit_commercial'));
  assert.ok(JEU.attendus.some(a => a.etat === 'partiel') && JEU.attendus.some(a => a.unite === '%:incoherente') && JEU.attendus.some(a => a.unite === '%:confirmee'));
  assert.ok(JEU.attendus.some(a => a.article === 'FANTOME' && a.etat === 'non_mesure'));
});

t('parité : le moteur navigateur égale les valeurs figées (quantité, CA HT, coût PMP, marge, TVA, non_mesure)', () => {
  assert.deepStrictEqual(comparer(JEU, sortie), []);
});

t('parité : les lignes exclues (opération de caisse, démarque datée) ne produisent aucun indicateur', () => {
  for (const nat of JEU.natures.filter(x => x.nature !== 'produit_commercial')) assert.deepStrictEqual(sortie[nat.article].ind, {});
});

t('parité : le jeu littéral de produits_s2.sql égale le JSON partagé', () => {
  const lit = tuples('jeu');
  const att = JEU.jeu.map(r => [r.article, r.categorie, r.quantite, r.prix_achat, r.prix_vente, r.tva, r.ca, r.marge]);
  assert.deepStrictEqual(lit, att);
});

t('parité : les natures et états TVA littéraux de produits_s2.sql égalent le JSON partagé', () => {
  const lit = tuples('js');
  const att = JEU.natures.map(r => [r.article, r.nature, r.etat_tva, r.taux]);
  assert.deepStrictEqual(lit, att);
});

t('parité : les valeurs figées littérales de produits_s2.sql égalent le JSON partagé', () => {
  const lit = tuples('att');
  const att = JEU.attendus.map(r => [r.article, r.indicateur, r.valeur, r.etat, r.unite]);
  assert.deepStrictEqual(lit, att);
});

t('parité : la confirmation de TVA et le périmètre de l\'épreuve SQL sont ceux du JSON', () => {
  const c = JEU.tvaConfirmations[0];
  assert.ok(SQL.includes("('s2-a','" + c.article + "'," + c.taux_confirme + ","), 'confirmation absente de la SQL');
  assert.ok(SQL.includes("'" + c.confirme_le + "'"));
  assert.ok(SQL.includes("values ('s2-a','" + JEU.perimetre[0] + "')"), 'périmètre absent de la SQL');
});

// Mutants : chacun change UNE valeur figée (ou une donnée du jeu) et doit faire rougir la comparaison.
const clone = o => JSON.parse(JSON.stringify(o));
const MUTANTS = [
  ['quantité figée', j => { j.attendus.find(a => a.article === 'CAFE 250G' && a.indicateur === 'quantite_vendue').valeur = 16; }],
  ['CA HT figé', j => { j.attendus.find(a => a.article === 'CAFE 250G' && a.indicateur === 'ca_ht').valeur = 52.4; }],
  ['coût PMP figé', j => { j.attendus.find(a => a.article === 'PAIN' && a.indicateur === 'cout_pmp').valeur = 2.5; }],
  ['marge estimée figée', j => { j.attendus.find(a => a.article === 'SODA' && a.indicateur === 'marge_estimee_pmp').valeur = 5; }],
  ['état partiel figé', j => { j.attendus.find(a => a.article === 'MIXTE' && a.indicateur === 'cout_pmp').etat = 'mesure'; }],
  ['état TVA figé', j => { j.attendus.find(a => a.article === 'BIERE 33CL').unite = '%:importee'; }],
  ['taux de TVA figé', j => { j.attendus.find(a => a.article === 'JOURNAL' && a.indicateur === 'tva_taux').valeur = 5.5; }],
  ['non_mesure figé', j => { j.attendus.find(a => a.article === 'JOURNAL' && a.indicateur === 'cout_pmp').etat = 'mesure'; }],
  ['article absent figé', j => { const a = j.attendus.find(x => x.article === 'FANTOME' && x.indicateur === 'quantite_vendue'); a.valeur = 0; a.etat = 'mesure'; }],
  ['nature figée', j => { j.natures.find(x => x.article === 'ACOMPTE').nature = 'produit_commercial'; }],
  ['donnée du jeu', j => { j.jeu[0].quantite = 11; }]
];
for (const [nom, mut] of MUTANTS) {
  t('mutant rougit : ' + nom, () => {
    const j = clone(JEU);
    mut(j);
    assert.notDeepStrictEqual(j, JEU, 'le mutant ne change rien');
    const s = agreger(executerMoteur(j));
    assert.ok(comparer(JEU, s).length > 0 || comparer(j, s).length > 0, 'la comparaison ne rougit pas');
  });
}
t('mutant rougit : un écart entre le JSON et la SQL littérale', () => {
  const j = clone(JEU);
  j.attendus[0].valeur = 99;
  const att = j.attendus.map(r => [r.article, r.indicateur, r.valeur, r.etat, r.unite]);
  assert.notDeepStrictEqual(tuples('att'), att);
});
console.log('\n' + n + ' épreuves passées');
