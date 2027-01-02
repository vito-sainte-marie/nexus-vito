'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : les valeurs que l'écran calcule (analyserMarge) sont EGALES, au centime et par mois et par carburant, à un ORACLE INDÉPENDANT
// (marge-cout-oracle-independant.js : premier entré, premier sorti pour GO et SP95, prix moyen pondéré pour le GNR, écrit sans une ligne du code testé), ET à l'outil de lecture seule.
// Valeurs fictives (Station A). Chaque règle a son mutant : le texte de nexus-carburant-marge.js est modifié, l'épreuve doit rougir.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const OR = require('./marge-cout-oracle-independant.js');
const I = require('./nexus-carburant-cout-instantane.js');
const { M, Q } = O.chargerMoteurEtQualification();
const VENTE = { go: { nov: '1.764', dec: '1.754' }, sp95: { nov: '1.775', dec: '1.765' }, gnr: { nov: '1.2', dec: '1.2' } };   // prix de vente de tarifsRecette()
const CHAMP = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
const fx = (a) => ({ n: a.n, d: a.d });
const egalFr = (x, y) => x.n * y.d === y.n * x.d;        // deux fractions { n, d } ou Fr du noyau
const enEuros = (f) => OR.sur(OR.fr(f.n), OR.fr(f.d * 100000n));   // Fr du noyau (cent-millièmes) -> euros exacts

function jeu(MG) {
  const CAS = []; const cas = (nom, f) => CAS.push([nom, f]);
  const inst = O.instantaneRecette();
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  const base = run();
  // marge attendue d'un carburant sur une fenêtre : ventes x prix de vente moins coût de l'oracle (exact)
  const margeOracle = (cle, d1, d2, mois) => {
    const { cout, litres } = OR.coutEntre(inst, cle, d1, d2);
    const pv = OR.decimal(VENTE[cle][mois]);
    return { marge: OR.moins(OR.fois(litres, pv), cout), cout, litres };
  };
  cas('GO, SP95 et GNR : la marge de la période et celle de la référence égalent l\'oracle, exactement', () => {
    ['go', 'sp95', 'gnr'].forEach((cle) => {
      const a = base.analyse.parCarburant[cle];
      const per = margeOracle(cle, '2026-12-01', '2026-12-28', 'dec'), ref = margeOracle(cle, '2026-11-01', '2026-11-28', 'nov');
      assert.ok(egalFr(enEuros(a.per.marge), per.marge), cle + ' période : ' + enEuros(a.per.marge).n + '/' + enEuros(a.per.marge).d + ' attendu ' + per.marge.n + '/' + per.marge.d);
      assert.ok(egalFr(enEuros(a.ref.marge), ref.marge), cle + ' référence');
      assert.ok(egalFr(enEuros(a.per.K), per.cout) && egalFr(enEuros(a.ref.K), ref.cout), cle + ' coût exact');
    });
  });
  cas('la marge totale de la période égale la somme des trois marges de l\'oracle, au centime', () => {
    let tot = OR.fr(0); ['go', 'sp95', 'gnr'].forEach((c) => { tot = OR.plus(tot, margeOracle(c, '2026-12-01', '2026-12-28', 'dec').marge); });
    assert.ok(egalFr(enEuros(base.analyse.margePer), tot));
    assert.strictEqual(O.serEuros(base.analyse.margePer, 100000) !== undefined, true);
    assert.strictEqual(MG.arrondirEuros(base.analyse.margePer), BigInt(Math.round(Number(tot.n) / Number(tot.d))));
  });
  cas('l\'écran égale l\'OUTIL (calculer) : même coût, vente par vente, GNR compris', () => {
    const calcul = I.calculer(inst);
    ['go', 'sp95', 'gnr'].forEach((cle) => {
      const cp = MG.coutsParVente(calcul, cle), o = OR.coutsDesVentes(inst, cle);
      Object.keys(o).forEach((id) => { if (id.slice(0, 7) > '2026-10') assert.ok(cp.parVente[id] && egalFr(enEuros(cp.parVente[id].coutExact), o[id]), cle + ' ' + id); });
    });
  });
  cas('un mois « estimé » par la fonction pure (ici des ventes manquantes : cause de QUANTITÉ) rend la marge « estimée » sans changer une valeur ; la part confirmée, qui ne dépend que de l\'origine du prix, ne tombe pas', () => {
    const i = O.instantaneRecette(); i.jusqu_au = '2026-12-31';        // 29, 30 et 31 décembre attendus mais sans vente : ventes manquantes
    const r = run({ instantane: i });
    assert.ok(r.analyse.etats.totalEstime, 'période estimée');
    assert.ok(egalFr(enEuros(r.analyse.margePer), enEuros(base.analyse.margePer)), 'valeur inchangée');
    assert.strictEqual(Number(r.analyse.etats.litresConfirmes), Number(base.analyse.etats.litresConfirmes), 'part confirmée inchangée par une cause de quantité'); assert.ok(r.parCarburant.go.causesQuantite.indexOf('ventes_manquantes') >= 0, 'cause de quantité dite à part');
    assert.ok(r.parCarburant.go.causesCout.length > 0, 'la cause est TRANSMISE');
    assert.deepStrictEqual(Object.keys(r.parCarburant.go.litresParCas), [], 'et n\'est pas un cas affiché');
  });
  cas('aucune vente de GNR n\'a de coût (pas de stock de départ) : marge indisponible, motif existant « aucun_cout »', () => {
    const i = O.instantaneRecette(); delete i.pointZero.lignes.gnr; i.releves.forEach((r) => { delete r.stock_reel_gnr; });
    const r = run({ instantane: i });
    assert.strictEqual(r.parCarburant.gnr.disponible, false); assert.strictEqual(r.parCarburant.gnr.motifIndisponible, 'aucun_cout');
    assert.ok(r.ecartes.some((e) => e.cle === 'gnr' && e.motif === 'aucun_cout')); assert.ok(r.dansTotal.includes('go') && r.dansTotal.includes('sp95'));
  });
  cas('un mois non calculable dans la période : jamais un coût inventé, le carburant sort du total', () => {
    const i = O.instantaneRecette(); i.releves = i.releves.filter((r) => r.date !== '2026-12-01');   // plus de relevé du 1er décembre : stock du 1er absent
    const r = run({ instantane: i });
    assert.ok(r.parCarburant.go.moisNonCalculables['2026-12'], 'mois non calculable transmis'); assert.ok(!r.dansTotal.includes('go'));
    assert.strictEqual(r.parCarburant.go.motifIndisponible, 'aucun_cout');
  });
  cas('une livraison un jour sans vente (GNR, prix moyen) : le coût suit le prix moyen pondéré de l\'oracle', () => {
    const liv = { go: [['2026-11-30', 100000, 1.61]], sp95: [['2026-11-30', 100000, 1.63]], gnr: [['2026-11-30', 5000, 1.1], ['2026-12-14', 6000, 1.2]] };
    const i = O.instantaneRecette({}, { livraisons: liv });
    i.ventes.forEach((v) => { if (v.date === '2026-12-14') v.litrage_gnr = 0; });      // aucune vente de GNR ce jour-là : la livraison n'est pas un jour de vente de GNR
    const quarts = O.quartsRecette(); quarts.forEach((q) => { if (q.date === '2026-12-14') q.litrage_gnr = 0; });
    const r = run({ instantane: i, quarts });
    assert.strictEqual(r.parCarburant.gnr.disponible, true);
    const o = OR.coutsDesVentes(i, 'gnr'); let somme = OR.fr(0);
    Object.keys(o).forEach((id) => { if (id >= '2026-12-01' && id <= '2026-12-28#9') somme = OR.plus(somme, o[id]); });
    const calc = r.parCarburant.gnr.valorise;
    assert.ok(egalFr(enEuros(calc.K), somme), 'GNR prix moyen : ' + enEuros(calc.K).n + '/' + enEuros(calc.K).d + ' attendu ' + somme.n + '/' + somme.d);
    const sansLivraison = OR.coutsDesVentes(Object.assign({}, i, { receptions: i.receptions.filter((x) => !(x.carburant === 'gnr' && x.date_visite === '2026-12-14')) }), 'gnr'); let s2 = OR.fr(0);
    Object.keys(sansLivraison).forEach((id) => { if (id >= '2026-12-01' && id <= '2026-12-28#9') s2 = OR.plus(s2, sansLivraison[id]); });
    assert.ok(!egalFr(s2, somme), 'la livraison du 14/12 change bien le prix moyen (l\'épreuve ne serait pas discriminante sinon)');
  });
  cas('référence sans coût (novembre non calculable) : la comparaison est indisponible, la période repart du relevé du 1er et devient estimée', () => {
    const i = O.instantaneRecette(); i.releves = i.releves.filter((r) => r.date !== '2026-11-01');
    const r = run({ instantane: i });
    assert.strictEqual(r.comparable, false); assert.ok(r.analyse); assert.strictEqual(r.parCarburant.go.coutsAbsents.ref > 0, true); assert.strictEqual(r.parCarburant.go.coutsAbsents.per, 0);
    assert.strictEqual(r.analyse.etats.totalEstime, true, 'sans novembre, la chaîne de décembre repart du relevé du 1er : période estimée (règle Q18)'); assert.ok(r.parCarburant.go.causesCout.indexOf('chaine_interrompue') >= 0);
  });
  cas('aucun coût et aucune vente retenue pour un carburant : motif « aucun_cout », pas de marge fabriquée', () => {
    const i = O.instantaneRecette(); delete i.pointZero.lignes.gnr; i.releves.forEach((r) => { delete r.stock_reel_gnr; });
    const quarts = O.quartsRecette(); quarts.forEach((q) => { q.litrage_gnr = null; });
    const r = run({ instantane: i, quarts });
    assert.strictEqual(r.parCarburant.gnr.disponible, false); assert.strictEqual(r.parCarburant.gnr.motifIndisponible, 'aucun_cout');
  });
  cas('règle d\'origine : l\'oracle et le calcul disent les mêmes mois « estimés par l\'origine du prix » (un barème ou une saisie du manager ne confirme jamais ; seule la facture de la ligne confirme)', () => {
    const vendre = (i) => { i.receptions.push({ id: 'rec-go-2026-12-10', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'go', quantite_mesuree_l: 20000, cout_achat_par_litre: 1.62, jaugeage_avant_l: null }); i.ventes.find((v) => v.date === '2026-12-20' && String(v.quart) === '1').litrage_gazole += 40000; return i; };
    const sous = (source, f) => { const i = O.instantaneRecette(); i.tarifs.forEach((t) => { t.source_type = source; }); i.traces = []; return f ? f(i) : i; };
    const factureLigne = (id) => (i) => { i.traces.push({ cible_type: 'ligne_reception', ligne_id: id, source: 'facture', created_at: '2026-12-01T10:00:00Z' }); return i; };
    const scenes = [
      ['barème, livraison vendue', sous('bareme', vendre), { '2026-12': 'bareme' }],
      ['saisie du manager, livraison vendue', sous('saisie_manager', vendre), { '2026-12': 'saisie_manager' }],
      ['barème, livraison vendue, facture de LA ligne', sous('bareme', (i) => factureLigne('rec-go-2026-12-10')(vendre(i))), {}],
      ['barème, facture d\'une AUTRE ligne', sous('bareme', (i) => factureLigne('rec-go-autre')(vendre(i))), { '2026-12': 'bareme' }],
      ['barème, aucune livraison vendue', sous('bareme'), {}],
      ['lettre du fournisseur, livraison vendue SANS facture (décision du gérant, fiche #813, réponse 4 : une lettre ne confirme pas ; avant : règle inchangée, {})', vendre(O.instantaneRecette()), { '2026-12': 'lettre_fournisseur' }],
      ['lettre du fournisseur, livraison vendue, facture de LA ligne', factureLigne('rec-go-2026-12-10')(vendre(O.instantaneRecette())), {}],
    ];
    scenes.forEach(([nom, i, attendu]) => {
      assert.deepStrictEqual(OR.moisEstimesParOrigine(i, 'go'), attendu, 'oracle : ' + nom);
      const calc = I.calculer(i), moisCalc = {};
      calc.lignes.filter((l) => l.carburant === 'go' && l.resultat.statut === 'ok' && l.resultat.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0).forEach((l) => { moisCalc[l.mois] = true; });
      assert.deepStrictEqual(Object.keys(moisCalc).sort(), Object.keys(attendu).sort(), 'calcul : ' + nom);
    });
  });
  return CAS;
}
function executer(MG) { const echecs = []; jeu(MG).forEach(([nom, f]) => { try { f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split('\n')[0]); } }); return echecs; }

const prod = O.chargerModule(O.SRC.noyau, {});
const e0 = executer(prod);
assert.deepStrictEqual(e0, [], e0.join('\n'));
jeu(prod).forEach(([nom]) => console.log('OK ' + nom));
const nb = jeu(prod).length;
const MUTANTS = [
  ['coût ignoré (marge = ventes)', "coutExact: c ? c.coutExact : null };", "coutExact: ZERO };"],
  ['mois estimé non propagé aux ventes', "if (c && c.estime) iv.coutEstime = true;", ""],
  ['vente sans coût comptée à zéro', "else { info.coutsAbsents[v.cote]++; return; }", "else base.coutExact = ZERO;"],
  ['aucun coût du tout non détecté', "if (!Object.keys(cp.parVente).length) {", "if (false) {"],
  ['coût absent en période ignoré', "if (info.coutsAbsents.per > 0) {", "if (false) {"],
  ['coût absent en référence ignoré', " && !parCle[c].coutsAbsents.ref;", ";"],
  ['causes non transmises', "info.causesCout = Array.from(causes).sort();", "info.causesCout = [];"],
  ['mois non calculables non transmis', "info.moisNonCalculables = cp.moisNonCalculables;", "info.moisNonCalculables = {};"],
  ['cause nouvelle affichée comme cas', "const cas = c ? c.cas.slice() : [];", "const cas = c ? c.causes.slice() : [];"],
  ['clé de vente sans le quart', "const c = cp.parVente[v.date + '#' + v.quartTexte];", "const c = cp.parVente[v.date + '#1'];"],
];
const survivants = [];
MUTANTS.forEach(([nom, avant, apres]) => {
  const n = O.SRC.noyau.split(avant).length - 1;
  assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  let tue; try { tue = executer(O.chargerModule(O.SRC.noyau.replace(avant, apres), {})).length > 0; } catch (err) { tue = true; }
  if (!tue) survivants.push(nom);
});
assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' | '));
console.log('OK ' + nb + ' épreuves, ' + MUTANTS.length + ' mutants tués');
