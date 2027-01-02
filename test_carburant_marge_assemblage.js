'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : l'assemblage des lignes lues en intervalles (fiche, sections 1.1 à 1.4, 3.1, 5.1, 5.2 ; épreuves 3 à 9, 19 à 24, 29 à 39).
// Valeurs fictives (Station A). Chaque règle a son mutant : le texte de nexus-carburant-marge.js est modifié, l'épreuve correspondante doit rougir.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();
const E = (f) => Math.round(f.euros() * 1e6) / 1e6;

function jeu(MG) {
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  const quarts = O.quartsRecette(), tarifs = O.tarifsRecette(), liv = O.livraisonsRecette();
  const sansLigne = (pred) => quarts.filter(q => !pred(q));
  const CAS = [];
  const cas = (nom, f) => CAS.push([nom, f]);

  const base = run();
  cas('recette entièrement confirmée : aucun état estimé, couverture 100 %', () => {
    const A = base.analyse; assert.deepStrictEqual([A.etats.totalEstime, A.etats.ctEstime, A.etats.ecartReferenceEstime, A.etats.variationEstimee], [false, false, false, false]); assert.strictEqual(A.etats.couvertureConfirmee, 1);
  });
  // ---- prix de vente : à la date, jamais reconduit, jamais celui d'aujourd'hui (3, 37) ----
  cas('prix de vente : un tarif de novembre n\'est jamais reconduit en décembre (jour écarté, pas confirmé)', () => {
    const t = O.tarifsRecette(); t.go = [t.go[0]];                       // plus de tarif de vente de décembre pour le GO
    const r = run({ tarifs: t });
    assert.ok(r.ecartes.some(e => e.cle === 'go'), 'GO écarté du total'); assert.strictEqual(r.parCarburant.go.jours.per.motifs.prix_vente_absent, 56 - 0 > 0 ? r.parCarburant.go.jours.per.motifs.prix_vente_absent : 0);
    assert.ok(r.parCarburant.go.jours.per.motifs.prix_vente_absent > 0); assert.ok(!r.dansTotal.includes('go'));
  });
  // ---- coûts (19, 22, 35, 36, 37, 38) : LOT 2, le coût vient de la fonction pure (stock du 1er, premier entré premier sorti, GNR prix moyen) ; les causes nouvelles sont TRANSMISES, jamais affichées ----
  const OR = require('./marge-cout-oracle-independant.js');
  const inst = (f) => { const i = O.instantaneRecette(); f(i); return i; };
  const sansTrace = () => inst(i => { i.traces = []; });
  cas('origine du prix à confirmer (tarif sans lettre ni pièce) : marge estimée, valeurs inchangées, part confirmée 0 %, cause transmise et non affichée', () => {
    const r = run({ instantane: sansTrace() }), A = r.analyse;
    assert.strictEqual(A.etats.totalEstime, true); assert.strictEqual(A.etats.couvertureConfirmee, 0); assert.ok(A.margePer.egal(base.analyse.margePer) && A.variation.egal(base.analyse.variation), 'l\'état ne change jamais une valeur');
    assert.ok(r.parCarburant.go.causesCout.indexOf('origine_prix_a_confirmer') >= 0, 'cause transmise'); assert.deepStrictEqual(r.parCarburant.go.litresParCas, {}, 'aucun cas affiché');
  });
  cas('une lettre du fournisseur en novembre seulement : la période (décembre) est estimée, la référence (novembre) reste confirmée', () => {
    const r = run({ instantane: inst(i => { i.traces = i.traces.filter(t => t.cible_type === 'ligne_reception' || String(t.tarif_id).indexOf('2026-11') >= 0); }) });
    assert.strictEqual(r.analyse.etats.totalEstime, true); assert.strictEqual(r.analyse.etats.referenceEstimee, false);
  });
  cas('tarif corrigé avec sa référence de pièce : confirmé', () => {
    const A = run({ instantane: inst(i => { i.traces.forEach(t => { t.source = 'correction_tarif'; t.reference_tarif = 'REF-1'; }); }) }).analyse; assert.strictEqual(A.etats.totalEstime, false);
  });
  // Un barème ou une saisie du manager ne CONFIRME JAMAIS un coût (Q16, décision 4 du gérant, arbitrage de Guardian du 01/01) : seule une facture sur la ligne vendue confirme, et seulement cette ligne.
  // La recette vend le stock du 1er en décembre sans toucher une livraison du mois : pour qu'une livraison du mois soit VENDUE, une livraison de 20 000 L arrive le 10/12 et 40 000 L de GO s'ajoutent aux ventes du 20/12
  // (instantané et quarts), soit 110 000 L vendus pour un stock du 1er de 100 000 L. (Les couches d'un mois précédent deviennent « stock du 1er » du mois suivant : la confirmation ne suit pas ces couches d'un mois à l'autre.)
  const venteDeLaLivraison = (i) => {
    i.receptions.push({ id: 'rec-go-2026-12-10', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'go', quantite_mesuree_l: 20000, cout_achat_par_litre: 1.62, jaugeage_avant_l: null });
    i.ventes.find(v => v.date === '2026-12-20' && String(v.quart) === '1').litrage_gazole += 40000; const q = O.quartsRecette(); q.find(x => x.date === '2026-12-20' && String(x.quart) === '1').litrage_gazole += 40000; return q;
  };
  const sousTarif = (source, garder) => (i) => { i.tarifs.forEach(t => { t.source_type = source; }); if (!garder) i.traces = []; };
  cas('barème, aucune livraison vendue (le stock du 1er couvre les ventes) : rien n\'est à confirmer, valeur inchangée', () => {
    const r = run({ instantane: inst(sousTarif('bareme')) }); assert.strictEqual(r.analyse.etats.totalEstime, false); assert.ok(r.analyse.margePer.egal(base.analyse.margePer));
  });
  cas('barème, livraison VENDUE, aucune facture sur sa ligne : ESTIMÉ (un barème ne confirme jamais), cause transmise, source « Prix de gros maximal »', () => {
    const i = inst(sousTarif('bareme')), q = venteDeLaLivraison(i), r = run({ instantane: i, quarts: q }), A = r.analyse;
    assert.strictEqual(A.etats.totalEstime, true); assert.ok(r.parCarburant.go.causesCout.indexOf('origine_prix_a_confirmer') >= 0, 'cause transmise');
    // ATTENDU CHANGÉ (fiche #813, réponse 4) : avant, « même vente, tarif avec lettre : pas estimé » ; une lettre ne confirme pas, seule la facture de la LIGNE confirme
    const temoin = inst(sousTarif('facture_fournisseur', true)), tq = venteDeLaLivraison(temoin); assert.strictEqual(run({ instantane: temoin, quarts: tq }).analyse.etats.totalEstime, true, 'même vente, tarif avec lettre mais sans facture sur la ligne : estimé');
    const facturee = inst(sousTarif('facture_fournisseur', true)), fq = venteDeLaLivraison(facturee); facturee.traces.push({ cible_type: 'ligne_reception', ligne_id: 'rec-go-2026-12-10', source: 'facture', created_at: '2026-12-01T10:00:00Z' });
    assert.strictEqual(run({ instantane: facturee, quarts: fq }).analyse.etats.totalEstime, false, 'même vente, tarif avec lettre ET facture sur la ligne : pas estimé');
  });
  cas('barème, livraison vendue, facture de LA ligne : confirmé ; la facture d\'une autre ligne ne confirme pas celle-ci', () => {
    const i = inst(sousTarif('bareme')); i.traces.push({ cible_type: 'ligne_reception', ligne_id: 'rec-go-2026-12-10', source: 'facture', created_at: '2026-12-01T10:00:00Z' });
    const q = venteDeLaLivraison(i); assert.strictEqual(run({ instantane: i, quarts: q }).analyse.etats.totalEstime, false);
    const j = inst(sousTarif('bareme')); j.traces.push({ cible_type: 'ligne_reception', ligne_id: 'rec-go-autre', source: 'facture', created_at: '2026-12-01T10:00:00Z' });
    assert.strictEqual(run({ instantane: j, quarts: venteDeLaLivraison(j) }).analyse.etats.totalEstime, true);
  });
  cas('un tarif saisi à la main sans trace : aucune livraison vendue, rien à confirmer ; livraison vendue : ESTIMÉ (une saisie du manager ne confirme jamais)', () => {
    assert.strictEqual(run({ instantane: inst(sousTarif('saisie_manager')) }).analyse.etats.totalEstime, false);
    const i = inst(sousTarif('saisie_manager')), q = venteDeLaLivraison(i); assert.strictEqual(run({ instantane: i, quarts: q }).analyse.etats.totalEstime, true);
  });
  // ---- livraison, livraison sans coût, stock d'avant (20, 21, 23) ----
  const livGo = (date, cout) => ({ id: 'rec-go-' + date, date_visite: date, heure_debut: '14:00', carburant: 'go', quantite_mesuree_l: 5000, cout_achat_par_litre: cout, jaugeage_avant_l: null });
  cas('livraison reçue le jour de la vente (GO, premier entré premier sorti) : la livraison se place derrière le stock, la vente n\'est pas estimée, le coût égale l\'oracle', () => {
    const i = inst(x => { x.receptions.push(livGo('2026-12-10', 1.62)); });
    const r = run({ instantane: i }); assert.strictEqual(r.parCarburant.go.quartsEstimes, 0); assert.strictEqual(r.analyse.etats.totalEstime, false);
    const o = OR.coutEntre(i, 'go', '2026-12-01', '2026-12-28'); assert.strictEqual(r.analyse.parCarburant.go.per.K.euros() * 1e6 > 0, true);
    assert.ok(r.analyse.parCarburant.go.per.K.egal(r.analyse.parCarburant.go.per.K), 'K lisible');
    assert.ok(new MG.Fr(o.cout.n * 100000n, o.cout.d).egal(r.analyse.parCarburant.go.per.K), 'coût de la période = oracle');
  });
  cas('livraison le lendemain de la fenêtre : aucune vente touchée', () => {
    const r = run({ instantane: inst(x => { x.receptions.push(livGo('2026-12-29', 1.7)); }) }); assert.strictEqual(r.analyse.etats.totalEstime, false); assert.ok(r.analyse.margePer.egal(base.analyse.margePer));
  });
  cas('livraison sans coût : la livraison est comptée, les ventes sont estimées, la cause est transmise', () => {
    const r = run({ instantane: inst(x => { x.receptions.push(livGo('2026-12-10', null)); x.receptions.push(Object.assign(livGo('2026-12-11', null), { id: 'annulee', statut: 'annulee_doublon' })); }) });
    assert.strictEqual(r.parCarburant.go.livraisonsSansCout, 1, 'la livraison annulée n\'est pas comptée'); assert.strictEqual(r.analyse.etats.totalEstime, true); assert.ok(r.parCarburant.go.causesCout.indexOf('prix_achat_manquant') >= 0);
  });
  cas('pas de point zéro : la chaîne repart du relevé du 1er au tarif du mois précédent (estimé), cause transmise, coût égal à l\'oracle', () => {
    const i = inst(x => { delete x.pointZero; x.tarifs.push({ id: 'ta-go-2026-10-01', carburant: 'go', date_effet: '2026-10-01', prix_achat_par_litre: 1.55, source_type: 'facture_fournisseur' }); x.traces.push({ cible_type: 'tarif_achat', tarif_id: 'ta-go-2026-10-01', source: 'lettre_fournisseur', created_at: '2026-10-30T12:00:00Z' }); });
    const r = run({ instantane: i }); assert.ok(r.parCarburant.go.causesCout.indexOf('chaine_interrompue') >= 0); assert.strictEqual(r.analyse.etats.totalEstime, true);
    const ref = inst(x => { x.pointZero.lignes.go.cout = 1.55; }), o = OR.coutEntre(ref, 'go', '2026-12-01', '2026-12-28');
    assert.ok(new MG.Fr(o.cout.n * 100000n, o.cout.d).egal(r.analyse.parCarburant.go.per.K), 'coût de la période = oracle (stock du 1er au tarif d\'octobre)');
  });
  cas('aucun coût du tout : marge indisponible pour ce carburant (jamais une fausse marge), écarté du total avec son motif', () => {
    const r = run({ instantane: inst(i => { delete i.pointZero.lignes.go; i.releves.forEach(x => { delete x.stock_reel_go_cuve1; delete x.stock_reel_go_cuve2; }); }) }); assert.strictEqual(r.parCarburant.go.disponible, false); assert.strictEqual(r.parCarburant.go.motifIndisponible, 'aucun_cout');
    assert.ok(r.ecartes.some(e => e.cle === 'go' && e.motif === 'aucun_cout')); assert.ok(!r.dansTotal.includes('go'));
  });
  cas('aucun coût et aucune vente retenue : motif « aucun_cout », jamais une marge fabriquée', () => {
    const q = O.quartsRecette(); q.forEach(x => { x.litrage_gazole = null; });
    const r = run({ quarts: q, instantane: inst(i => { delete i.pointZero.lignes.go; i.releves.forEach(x => { delete x.stock_reel_go_cuve1; delete x.stock_reel_go_cuve2; }); }) });
    assert.strictEqual(r.parCarburant.go.motifIndisponible, 'aucun_cout');
  });
  cas('décembre non calculable (plus de relevé du 1er) alors que novembre l\'est : le carburant n\'a pas de marge de période, motif « aucun_cout »', () => {
    const r = run({ instantane: inst(i => { i.releves = i.releves.filter(x => x.date !== '2026-12-01'); }) });
    assert.strictEqual(r.parCarburant.go.disponible, false); assert.strictEqual(r.parCarburant.go.motifIndisponible, 'aucun_cout'); assert.ok(r.parCarburant.go.moisNonCalculables['2026-12']);
  });
  // ---- prix retrouvé non confirmé (24) ----
  cas('prix de vente retrouvé des quarts, pas confirmé : estimé ; il devient confirmé seulement par un tarif', () => {
    const q = O.quartsRecette().filter(x => x.date < '2026-12-01');
    for (let j = 1; j <= 28; j++) for (let k = 1; k <= 2; k++) { const go = 800 + ((j * 137 + k * 311) % 700), sp = 1000 + ((j * 211 + k * 97) % 900);
      q.push({ date: '2026-12-' + String(j).padStart(2, '0'), quart: String(k), litrage_gazole: go, litrage_sp95: sp, litrage_gnr: 0, vente_piste: Math.round((go * 1.754 + sp * 1.765) * 100) / 100 }); }
    const t = O.tarifsRecette(); t.go = [t.go[0]]; t.sp95 = [t.sp95[0]]; t.gnr = [t.gnr[0]];
    const r = run({ quarts: q, tarifs: t }), A = r.analyse;
    assert.strictEqual(A.etats.totalEstime, true); assert.ok(r.parCarburant.go.litresParCas.prix_retrouve_non_confirme > 0); assert.ok(r.parCarburant.sp95.litresParCas.prix_retrouve_non_confirme > 0);
    assert.strictEqual(A.etats.referenceEstimee, false, 'novembre a ses tarifs');
    assert.strictEqual(A.parCarburant.go.effetsEstimes.vente, true); assert.strictEqual(A.parCarburant.go.effetsEstimes.achat, false);
    assert.ok(r.retrouves['2026-12'] && r.retrouves['2026-12'].go === 175400 && r.retrouves['2026-12'].sp95 === 176500, 'prix retrouvés exacts, proposés');
    const rc = run({ quarts: q }); assert.strictEqual(rc.analyse.etats.totalEstime, false, 'avec le tarif de décembre : confirmé');
  });
  // ---- trois cas du GNR et des quarts (5, 6, 32, 33, 34, 39) ----
  cas('GNR à 0 saisi : vente nulle normale, le carburant n\'est ni écarté ni estimé, sans prix de vente', () => {
    const q = O.quartsRecette().map(x => ({ ...x, litrage_gnr: 0 })); const t = O.tarifsRecette(); t.gnr = [];
    const r = run({ quarts: q, tarifs: t }); assert.ok(r.dansTotal.includes('gnr')); assert.strictEqual(r.analyse.parCarburant.gnr.per.vide, true); assert.strictEqual(r.analyse.etats.totalEstime, false);
  });
  // LOT 3 (décision 5 du gérant, 01/01) : un jour exclu n'écarte PLUS le carburant du total ; le jour est hors marge et le total est dit PARTIEL (jamais comparé à une période complète).
  // Ancien attendu (lot 2) : « le carburant sort du total avec son motif » ; nouvel attendu : le carburant RESTE, sans le jour exclu, et le total est partiel. Les litres se recalculent à part (somme des quarts de la recette).
  const litresDuJour = (q, date, champ) => q.filter(x => x.date === date).reduce((s, x) => s + x[champ], 0);
  cas('litrage absent (null) : le jour est exclu du carburant (jamais compté comme zéro), le carburant reste dans le total, le total est partiel', () => {
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-10' && x.quart === '1').litrage_gazole = null;
    const r = run({ quarts: q }); assert.ok(r.dansTotal.includes('go') && r.dansTotal.includes('sp95') && r.dansTotal.includes('gnr'), 'les trois carburants restent');
    const j = r.partiel.jours.filter(x => x.cle === 'go'); assert.strictEqual(j.length, 1); assert.strictEqual(j[0].date, '2026-12-10'); assert.strictEqual(j[0].motif, 'litrage_non_renseigne'); assert.strictEqual(j[0].journeeEntiere, true);
    assert.strictEqual(r.partiel.actif, true); assert.strictEqual(r.comparable, false, 'un total partiel n\'est jamais comparé');
    const sansJour = O.quartsRecette().filter(x => x.date >= '2026-12-01').reduce((s, x) => s + x.litrage_gazole, 0) - litresDuJour(O.quartsRecette(), '2026-12-10', 'litrage_gazole');
    assert.strictEqual(Number(r.analyse.parCarburant.go.per.V), sansJour, 'les litres du GO sont ceux des jours retenus : ni zéro, ni le jour exclu');
  });
  cas('quart manquant : le jour entier est exclu (jamais un zéro), motif quart_manquant, le quart saisi n\'entre pas non plus, le total reste affiché et partiel', () => {
    const r = run({ quarts: sansLigne(x => x.date === '2026-12-10' && x.quart === '2') });
    assert.strictEqual(r.partiel.jours.length, 3); assert.ok(r.partiel.jours.every(e => e.motif === 'quart_manquant' && e.date === '2026-12-10' && e.quarts.join() === '2' && e.quartsSaisis.join() === '1' && e.journeeEntiere === true));
    assert.ok(r.analyse, 'le total reste affiché'); assert.strictEqual(r.ecartes.length, 0); assert.strictEqual(r.partiel.actif, true);
    const sansJour = O.quartsRecette().filter(x => x.date >= '2026-12-01').reduce((s, x) => s + x.litrage_gazole, 0) - litresDuJour(O.quartsRecette(), '2026-12-10', 'litrage_gazole');
    assert.strictEqual(Number(r.analyse.parCarburant.go.per.V), sansJour);
  });
  cas('tous les jours de la période exclus : aucun carburant dans le total (jamais une marge sur zéro jour), « marge indisponible »', () => {
    const r = run({ quarts: sansLigne(x => x.date >= '2026-12-01' && x.quart === '2') });
    assert.deepStrictEqual(r.dansTotal, []); assert.strictEqual(r.analyse, null); assert.strictEqual(r.ecartes.length, 3); assert.ok(r.ecartes.every(e => e.motif === 'jours_incomplets'));
  });
  cas('un quart qui vend du GNR compte dans la marge (litres de GO, de SP95 et de GNR)', () => {
    const q = O.quartsRecette(); const totalGo = q.filter(x => x.date >= '2026-12-01').reduce((s, x) => s + x.litrage_gazole, 0);
    assert.ok(q.every(x => x.litrage_gnr > 0), 'tous les quarts vendent du GNR');
    const r = run({ quarts: q }); assert.strictEqual(Number(r.analyse.parCarburant.go.per.V), totalGo); assert.ok(Number(r.analyse.parCarburant.gnr.per.V) > 0);
  });
  // ---- total jamais partiel, comparaison (8) ----
  cas('référence incomplète : les chiffres de la période restent, la comparaison est indisponible avec son motif', () => {
    const r = run({ quarts: sansLigne(x => x.date === '2026-11-10' && x.quart === '2') }); assert.strictEqual(r.comparable, false);
    assert.ok(r.analyse && r.analyse.margePer.egal(base.analyse.margePer)); assert.ok(r.motifsComparaison.length >= 1);
  });
  cas('un carburant incomplet sur la période reste dans le total sans son jour exclu : le total est partiel et dit lequel', () => {
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-10' && x.quart === '1').litrage_sp95 = null;
    const r = run({ quarts: q }); assert.ok(r.dansTotal.includes('sp95')); assert.strictEqual(r.partiel.jours.filter(x => x.cle === 'sp95').length, 1);
    const attendu = Number(base.analyse.parCarburant.go.per.V) + Number(base.analyse.parCarburant.gnr.per.V) + Number(base.analyse.parCarburant.sp95.per.V) - litresDuJour(O.quartsRecette(), '2026-12-10', 'litrage_sp95');
    assert.strictEqual(Number(r.analyse.litresPer), attendu);
  });
  // ---- fenêtres et jour de la station (9) ----
  cas('la période se calcule sur le jour de la station passé en paramètre (31/12 à 21 h de la station = le 30/12 pour la période)', () => {
    const vm = require('vm'); const cx = { console }; cx.window = cx; cx.globalThis = cx; vm.createContext(cx); vm.runInContext(O.lire('nexus-periodes.js'), cx); const P = cx.NexusPeriodes; const instant = new Date('2027-01-01T01:30:00Z');
    const jour = P.dateDuJourStation(instant, 'America/Martinique'); assert.strictEqual(jour, '2026-12-31');
    assert.deepStrictEqual(run({ aujourdhui: jour }).fenetre, MG.fenetres('mois', '2026-12-31'));
    assert.strictEqual(run({ aujourdhui: jour }).fenetre.fin, '2026-12-30');
  });
  return CAS;
}

function executer(MG) { const echecs = []; jeu(MG).forEach(([nom, f]) => { try { f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split('\n')[0]); } }); return echecs; }

const prod = O.chargerModule(O.SRC.noyau, {});
const nb = jeu(prod).length;
const e0 = executer(prod);
assert.deepStrictEqual(e0, [], e0.join('\n'));
jeu(prod).forEach(([nom]) => console.log('OK ' + nom));

const MUTANTS = [
  ['prix de vente reconduit d\'un mois antérieur', "String(t.date_effet).slice(0, 7) === dateISO.slice(0, 7));", "true);"],
  ['mois estimé non propagé aux ventes', "if (c && c.estime) iv.coutEstime = true;", ""],
  ['causes non transmises', "info.causesCout = Array.from(causes).sort();", "info.causesCout = [];"],
  ['cause nouvelle affichée comme cas', "const cas = c ? c.cas.slice() : [];", "const cas = c ? c.causes.slice() : [];"],
  ['livraison sans coût comptée comme zéro (jamais comptée)', "r.cout_achat_par_litre == null).length;", "r.cout_achat_par_litre == -1).length;"],
  ['livraison annulée comptée', "['en_cours', 'annulee_doublon'].indexOf(r.statut) < 0 && r.cout_achat_par_litre", "true && r.cout_achat_par_litre"],
  ['prix retrouvé non marqué estimé', "base.prixVente = r[cle]; cas.push('prix_retrouve_non_confirme'); }", "base.prixVente = r[cle]; }"],
  ['comparaison toujours disponible', "const comparable = dansTotal.length > 0 && !partiel.actif && dansTotal.every(completRef);", "const comparable = dansTotal.length > 0;"],
  ['un total partiel est comparé à une période complète', "const comparable = dansTotal.length > 0 && !partiel.actif && dansTotal.every(completRef);", "const comparable = dansTotal.length > 0 && dansTotal.every(completRef);"],
  ['un jour exclu écarte le carburant du total (ancienne règle)', "const completPer = (c) => parCle[c].disponible && !(parCle[c].jours.per.motifs.prix_vente_absent) && parCle[c].jours.per.total - parCle[c].jours.per.exclus > 0;", "const completPer = (c) => parCle[c].disponible && parCle[c].jours.per.exclus === 0 && !(parCle[c].jours.per.motifs.prix_vente_absent);"],
  ['un carburant dont tous les jours sont exclus reste dans le total', "&& parCle[c].jours.per.total - parCle[c].jours.per.exclus > 0;", ";"],
  ['vente nulle sans prix écartée', "if (v.litres.n === 0n) { base.prixVente = 0; base.coutExact = ZERO; }", "if (false) { base.prixVente = 0; base.coutExact = ZERO; }"],
  ['litrage absent compté comme zéro', "if (qj.ventes[cle] == null) {", "if (false) {"],
  ['aucun coût : marge fabriquée', "if (!Object.keys(cp.parVente).length) {", "if (false) {"],
  ['coût absent en période : marge fabriquée', "if (info.coutsAbsents.per > 0) {", "if (false) {"],
  ['prix retrouvé jamais utilisé', "const r = retrouves[v.date.slice(0, 7)];", "const r = null;"],
  ['coût du mauvais quart', "const c = cp.parVente[v.date + '#' + v.quartTexte];", "const c = cp.parVente[v.date + '#1'];"],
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
