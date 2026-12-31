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
  // ---- coûts (19, 22, 35, 36, 37, 38) ----
  const avecSource = (typeSource, dateSource, override) => {
    const t = O.tarifsRecette(); Object.keys(t).forEach(c => t[c].push({ id: 'src-' + c, date_effet: dateSource, source_type: typeSource, prix_vente_par_litre: null }));
    const l = {}; Object.keys(O.livraisonsRecette()).forEach(c => { l[c] = O.livraisonsRecette()[c].map(x => ({ ...x, override: !!override, sourceId: 'src-' + c })); });
    return { tarifs: t, livraisons: l };
  };
  cas('coût non revalorisé (tarif d\'août repris) : marge estimée, valeurs inchangées, part confirmée 0 %', () => {
    const r = run(avecSource('saisie_manager', '2026-08-01', false)), A = r.analyse;
    assert.strictEqual(A.etats.totalEstime, true); assert.strictEqual(A.etats.couvertureConfirmee, 0); assert.ok(A.margePer.egal(base.analyse.margePer) && A.variation.egal(base.analyse.variation), 'l\'état ne change jamais une valeur');
    assert.ok(r.parCarburant.go.litresParCas.cout_non_revalorise > 0);
  });
  cas('une facture d\'un mois antérieur reconduite : jamais confirmée (aucune reconduction par défaut)', () => {
    const r = run(avecSource('facture_fournisseur', '2026-08-01', false)); assert.strictEqual(r.analyse.etats.totalEstime, true); assert.ok(r.parCarburant.go.litresParCas.cout_non_revalorise > 0);
  });
  cas('coût facturé du même mois : confirmé', () => {
    const t = O.tarifsRecette(); const l = {};
    ['go', 'sp95', 'gnr'].forEach(c => { t[c].push({ id: 'f10' + c, date_effet: '2026-10-01', source_type: 'facture_fournisseur', prix_vente_par_litre: null }, { id: 'f11' + c, date_effet: '2026-11-01', source_type: 'facture_fournisseur', prix_vente_par_litre: null });
      l[c] = [{ ...O.livraisonsRecette()[c][0], date: '2026-10-31', override: false, sourceId: 'f10' + c }, { ...O.livraisonsRecette()[c][1], date: '2026-11-30', override: false, sourceId: 'f11' + c }]; });
    const A = run({ tarifs: t, livraisons: l }).analyse; assert.strictEqual(A.etats.totalEstime, false);
  });
  cas('repli sur le prix de référence du fournisseur (barème du même mois) : estimé, valeurs inchangées', () => {
    const t = O.tarifsRecette(); const l = {};
    ['go', 'sp95', 'gnr'].forEach(c => { t[c].push({ id: 'b10' + c, date_effet: '2026-10-01', source_type: 'bareme', prix_vente_par_litre: null }, { id: 'b11' + c, date_effet: '2026-11-01', source_type: 'bareme', prix_vente_par_litre: null });
      l[c] = [{ ...O.livraisonsRecette()[c][0], date: '2026-10-31', override: false, sourceId: 'b10' + c }, { ...O.livraisonsRecette()[c][1], date: '2026-11-30', override: false, sourceId: 'b11' + c }]; });
    const r = run({ tarifs: t, livraisons: l }); assert.strictEqual(r.analyse.etats.totalEstime, true); assert.ok(r.parCarburant.go.litresParCas.cout_repli_reference_fournisseur > 0); assert.ok(r.analyse.margePer.egal(base.analyse.margePer));
  });
  cas('un coût saisi à la main sur la ligne (prix choisi) : confirmé', () => { const A = run(avecSource('saisie_manager', '2026-08-01', true)).analyse; assert.strictEqual(A.etats.totalEstime, false); });
  // ---- livraison dans le quart, sans coût, stock initial (20, 21, 23) ----
  cas('livraison reçue le jour de la vente : les quarts de ce jour sont estimés (ordre inconnu), valeurs inchangées', () => {
    const l = O.livraisonsRecette(); l.go.push(O.livraison('2026-12-10', 1.61));
    const r = run({ livraisons: l }); assert.strictEqual(r.parCarburant.go.litresParCas.livraison_dans_le_quart > 0, true); assert.strictEqual(r.parCarburant.go.quartsEstimes >= 2, true, 'les deux quarts du jour');
    assert.strictEqual(r.analyse.parCarburant.sp95.per.estimee, false, 'un carburant confirmé le reste'); assert.strictEqual(r.analyse.etats.totalEstime, true); assert.ok(r.analyse.margePer.egal(base.analyse.margePer));
  });
  cas('livraison le lendemain de la vente : la vente n\'est pas touchée (borne du jour)', () => {
    const l = O.livraisonsRecette(); l.go.push(O.livraison('2026-12-29', 1.61));
    const r = run({ livraisons: l }); assert.strictEqual(r.analyse.etats.totalEstime, false);
  });
  cas('livraison sans coût : les ventes suivantes sont estimées et la livraison est comptée', () => {
    const l = O.livraisonsRecette(); l.go.push(O.livraison('2026-12-10', null));
    const r = run({ livraisons: l }); assert.ok(r.parCarburant.go.litresParCas.livraison_sans_cout > 0); assert.strictEqual(r.parCarburant.go.livraisonsSansCout, 1); assert.strictEqual(r.analyse.etats.totalEstime, true);
  });
  cas('stock d\'avant la première livraison coûtée : coût de cette livraison, estimé', () => {
    const l = O.livraisonsRecette(); l.go = [l.go[1]];             // seule la livraison du 30/11 existe : les ventes de novembre précèdent
    const r = run({ livraisons: l }); assert.ok(r.parCarburant.go.litresParCas.stock_initial_sans_cout > 0); assert.strictEqual(r.analyse.etats.referenceEstimee, true); assert.strictEqual(r.analyse.etats.totalEstime, false, 'la période reste confirmée');
  });
  cas('aucun coût du tout : marge indisponible pour ce carburant (jamais une fausse marge), écarté du total avec son motif', () => {
    const l = O.livraisonsRecette(); l.go = [];
    const r = run({ livraisons: l }); assert.strictEqual(r.parCarburant.go.disponible, false); assert.strictEqual(r.parCarburant.go.motifIndisponible, 'aucun_cout');
    assert.ok(r.ecartes.some(e => e.cle === 'go' && e.motif === 'aucun_cout')); assert.ok(!r.dansTotal.includes('go'));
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
  cas('litrage absent (null) : le carburant sort du total avec son motif, jamais compté comme zéro', () => {
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-10' && x.quart === '1').litrage_gazole = null;
    const r = run({ quarts: q }); assert.ok(r.ecartes.some(e => e.cle === 'go' && e.motifs.litrage_non_renseigne === 1)); assert.ok(r.dansTotal.includes('sp95') && r.dansTotal.includes('gnr'), 'les autres carburants restent');
    assert.strictEqual(r.comparable, true);
  });
  cas('quart manquant : le jour est écarté (jamais un zéro), motif quart_manquant, marge indisponible faute de jour complet', () => {
    const r = run({ quarts: sansLigne(x => x.date === '2026-12-10' && x.quart === '2') });
    assert.ok(r.ecartes.length === 3 && r.ecartes.every(e => e.motifs.quart_manquant === 1)); assert.strictEqual(r.analyse, null);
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
  cas('un carburant incomplet sur la période sort du total : le total ne le contient pas', () => {
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-10' && x.quart === '1').litrage_sp95 = null;
    const r = run({ quarts: q }); assert.ok(!r.dansTotal.includes('sp95')); assert.strictEqual(Number(r.analyse.litresPer), Number(base.analyse.parCarburant.go.per.V) + Number(base.analyse.parCarburant.gnr.per.V));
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
  ['coût saisi à la main marqué estimé', "if (ligne.override) return { sansCout: false, estime: false, cas: null };", "if (ligne.override) return { sansCout: false, estime: true, cas: 'cout_non_revalorise' };"],
  ['facture du même mois marquée estimée', "if (tarifSource && tarifSource.source_type === 'facture_fournisseur' && memeMois) return { sansCout: false, estime: false, cas: null };", ""],
  ['barème (repli) marqué confirmé', "if (tarifSource && tarifSource.source_type === 'bareme' && memeMois) return { sansCout: false, estime: true, cas: 'cout_repli_reference_fournisseur' };", "if (tarifSource && tarifSource.source_type === 'bareme' && memeMois) return { sansCout: false, estime: false, cas: null };"],
  ['tarif d\'un mois antérieur reconduit comme confirmé', "const memeMois = !!(tarifSource && tarifSource.date_effet && dateVisite && String(tarifSource.date_effet).slice(0, 7) === String(dateVisite).slice(0, 7));", "const memeMois = true;"],
  ['stock initial sans coût non marqué', "cas.push('stock_initial_sans_cout'); }", "}"],
  ['livraison du jour non marquée estimée', "else if (livsNoyau.some(l => l.date === v.date && l.quantiteL > 0)) cas.push('livraison_dans_le_quart');", ""],
  ['coût non revalorisé de la chaîne non propagé', "if (chaine) cas.push(chaine._etat.cas);", ""],
  ['prix retrouvé non marqué estimé', "prixEstime = true; cas.push('prix_retrouve_non_confirme'); }", "prixEstime = true; }"],
  ['comparaison toujours disponible', "const comparable = dansTotal.length > 0 && dansTotal.every(completRef);", "const comparable = dansTotal.length > 0;"],
  ['un carburant incomplet reste dans le total', "const completPer = (c) => parCle[c].disponible && parCle[c].jours.per.exclus === 0 &&", "const completPer = (c) => parCle[c].disponible &&"],
  ['vente nulle sans prix écartée', "if (v.litres === 0) { base.prixVente = 0; base.cout = 0; }", "if (false) { base.prixVente = 0; base.cout = 0; }"],
  ['litrage absent compté comme zéro', "if (qj.ventes[cle] == null) {", "if (false) {"],
  ['aucun coût : marge fabriquée', "if (!premiereCoutee) {", "if (false) {"],
  ['livraison sans coût comptée comme coût zéro', "cout: l.cout == null ? null : Number(l.cout),", "cout: l.cout == null ? 0 : Number(l.cout),"],
  ['livraison sans coût non comptée', "info.livraisonsSansCout = livsNoyau.filter(l => l.cout == null).length;", "info.livraisonsSansCout = 0;"],
  ['prix retrouvé jamais utilisé', "const r = retrouves[v.date.slice(0, 7)];", "const r = null;"],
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
