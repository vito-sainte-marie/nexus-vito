// PA-2 « Pilotage des achats » : épreuves du moteur pur nexus-achats-moteur.js.
// Témoins des sections 2 et 12 du cahier, cas de la section 38 applicables au moteur, mutants (un au moins par formule).
// Montants fictifs uniquement.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FICHIER = path.join(__dirname, 'nexus-achats-moteur.js');
const SOURCE = fs.readFileSync(FICHIER, 'utf8');
const CODE = SOURCE.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

function charger(src) {
  const m = { exports: {} };
  const fn = new Function('module', 'exports', 'require', 'window', src);
  fn(m, m.exports, p => require(path.join(__dirname, p)), undefined);
  return m.exports;
}

function gelerProfond(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.values(o).forEach(gelerProfond);
    Object.freeze(o);
  }
  return o;
}
const eq = (a, b, m) => assert.strictEqual(a, b, m);
const nd = (r, motif, m) => {
  eq(r.fiabilite, 'non_disponible', (m || '') + ' fiabilite');
  eq(r.valeur, null, (m || '') + ' valeur nulle');
  if (motif) eq(r.motif, motif, (m || '') + ' motif');
};
const valeursFinies = (o, chemin) => {
  if (typeof o === 'number') assert.ok(Number.isFinite(o), 'nombre non fini en ' + chemin);
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => valeursFinies(o[k], chemin + '.' + k));
};

const BASE12 = gelerProfond({ pa_ht: 1.5, pv_ht: 3, ventes_previsionnelles: 60, jours_periode: 30, stock_initial: 0 });
const TEMOIN2 = gelerProfond({ quantite: 100, pa_ht: 1.5, pv_ht: 3, ventes_observees: 70, jours_periode: 30,
  stock_initial: 0, date_livraison: '2026-01-01', delai_fournisseur_jours: 30 });

const CAS = [
  ['section 2 : témoin 100 u, PA 1,50, PV 3,00, 70 vendues, délai 30 j', A => {
    const r = A.analyserCommande(TEMOIN2);
    eq(r.simulation, false);
    eq(r.montant_commande.centimes, 15000);
    eq(r.ca_attribuable.centimes, 21000);
    eq(r.cout_ventes_attribuees.centimes, 10500);
    eq(r.marge_realisee.centimes, 10500);
    eq(r.marge_realisee.fiabilite, 'mesure');
    eq(r.stock_residuel.valeur, 30);
    eq(r.valeur_residuelle.centimes, 4500);
    eq(r.marge_potentielle.centimes, 4500);
    eq(r.marge_potentielle.nature, 'potentielle');
    eq(r.marge_potentielle.additionnable_a_realisee, false);
    eq(r.seuil_autofinancement.valeur, 50);
    eq(r.taux_autofinancement.valeur, 140);
    eq(r.besoin_financement.centimes, 0);
  }],
  ['section 2 : délai = 50 / (70/30), règle d\'arrondi (pas un témoin J22)', A => {
    const r = A.analyserCommande(TEMOIN2);
    const d = r.delai_autofinancement;
    assert.ok(Math.abs(d.jours_exacts - 50 / (70 / 30)) < 1e-12, 'jours exacts');
    eq(d.valeur, 21.43, 'deux décimales');
    eq(d.jour_de_couverture, Math.ceil(50 / (70 / 30)), 'jour = arrondi supérieur');
    eq(d.fiabilite, 'estime');
    eq(d.projection, true);
    eq(d.date_couverture, '2026-01-23');
    eq(r.echeance_fournisseur.valeur, '2026-01-31');
    eq(r.avance_retard.statut, 'couvert_avant_echeance');
    eq(r.avance_retard.jours, 30 - Math.ceil(50 / (70 / 30)));
    eq(r.avance_retard.projection, true);
  }],
  ['section 12 : 60 / 100 / 150 unités, 75,00 par différence', A => {
    const s = A.comparerScenarios(BASE12, [60, 100, 150]);
    const att = {
      montant_commande: [9000, 15000, 22500], ca_attribuable: [18000, 18000, 18000], marge_realisee: [9000, 9000, 9000],
      valeur_residuelle: [0, 6000, 13500], besoin_financement: [0, 0, 4500],
    };
    Object.keys(att).forEach(k => s.forEach((x, i) => eq(x.resultat[k].centimes, att[k][i], k + ' ' + x.quantite)));
    eq(s.map(x => x.resultat.taux_autofinancement.valeur).join('/'), '200/120/80');
    eq(s.map(x => x.resultat.stock_residuel.valeur).join('/'), '0/40/90');
    s.forEach(x => { eq(x.simulation, true); eq(x.resultat.marge_realisee.fiabilite, 'simule'); eq(x.resultat.montant_commande.fiabilite, 'simule'); });
    eq(s[0].ecart_precedent, null);
    eq(s[2].ecart_precedent.montant_commande.centimes, 7500, '75,00 par différence des montants');
    eq(s[2].ecart_precedent.montant_commande.centimes, s[2].resultat.montant_commande.centimes - s[1].resultat.montant_commande.centimes);
    eq(s[2].ecart_precedent.besoin_financement.centimes, 4500);
  }],
  ['section 12 : plafond théorique finançable séparé de la quantité', A => {
    const p = A.plafondFinancable(BASE12);
    eq(p.valeur, 120); eq(p.simulation, true); eq(p.arrondi, 'inferieur'); eq(p.distinct_de_la_quantite_recommandee, true);
    eq(A.plafondFinancable({ ventes_previsionnelles: 7, pv_ht: 3, pa_ht: 2, stock_initial: 0 }).valeur, 10, '10,5 → 10');
    eq(A.plafondFinancable(Object.assign({}, BASE12, { stock_initial: 20 })).valeur, 80, 'stock initial écoulé d\'abord');
    eq(A.plafondFinancable(Object.assign({}, BASE12, { stock_initial: 90 })).valeur, 0);
    const simple = A.plafondFinancable(Object.assign({}, BASE12, { stock_initial: null }));
    eq(simple.valeur, 120); eq(simple.plafond, 'simple'); eq(simple.majorant, true); eq(simple.fiabilite, 'simule');
  }],
  ['marges unitaires, taux de marge et taux de marque distincts', A => {
    const mu = A.margeUnitaire({ pa_ht: 1.5, pv_ht: 3 });
    eq(mu.valeur, 1.5); eq(mu.fiabilite, 'mesure'); eq(mu.alertes.length, 0);
    const tm = A.tauxMarge({ ca_ht: 210, cout_ventes_ht: 105 });
    const tq = A.tauxMarque({ ca_ht: 210, cout_ventes_ht: 105 });
    eq(tm.valeur, 100); eq(tm.definition, 'marge_sur_cout_achat');
    eq(tq.valeur, 50); eq(tq.definition, 'marge_sur_ca_ht');
    nd(A.tauxMarge({ ca_ht: 10, cout_ventes_ht: 0 }), 'cout_achat_non_positif');
    nd(A.tauxMarque({ ca_ht: 0, cout_ventes_ht: 5 }), 'ca_non_positif');
  }],
  ['seuil, taux et besoin : arrondi supérieur, pas de plafond à 100 %, max(0)', A => {
    eq(A.seuilAutofinancement({ montant_ht: 100, pv_ht: 3 }).valeur, 34, '33,33 → 34');
    eq(A.seuilAutofinancement({ montant_ht: 150, pv_ht: 3 }).valeur, 50, 'entier exact non relevé');
    eq(A.seuilAutofinancement({ montant_ht: 0.3, pv_ht: 0.1 }).valeur, 3, 'bruit flottant 2,9999… → 3');
    nd(A.seuilAutofinancement({ montant_ht: 0, pv_ht: 3 }), 'montant_non_positif');
    eq(A.tauxAutofinancement({ ca_attribuable_ht: 450, montant_ht: 150 }).valeur, 300, 'non plafonné');
    eq(A.besoinResiduel({ ca_attribuable_ht: 200, montant_ht: 150 }).centimes, 0);
    eq(A.besoinResiduel({ ca_attribuable_ht: 100, montant_ht: 150 }).centimes, 5000);
  }],
  ['ventes journalières : 30 j, tendance 120 j, calendaire contre disponibilité', A => {
    const serie = [];
    for (let i = 0; i < 120; i++) {
      const d = new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10);
      serie.push({ jour: d, quantite: i % 2 ? 0 : 4, disponible: i % 2 === 0 });
    }
    gelerProfond(serie);
    const ref = serie[119].jour;
    const l = A.lecturesVentes({ serie, date_reference: ref });
    eq(l.moyenne_30j.valeur, 2); eq(l.moyenne_30j.fiabilite, 'mesure');
    eq(l.tendance_120j.valeur, 2); eq(l.tendance_120j.fiabilite, 'mesure');
    eq(l.moyenne_disponibilite_30j.valeur, 4);
    const partielle = A.lecturesVentes({ serie: serie.slice(100), date_reference: ref });
    nd(partielle.tendance_120j, 'historique_insuffisant');
    const trous = A.lecturesVentes({ serie: serie.filter((x, i) => i !== 119 && i !== 117), date_reference: ref });
    eq(trous.moyenne_30j.fiabilite, 'estime');
    eq(trous.moyenne_30j.valeur, 60 / 28, 'jour absent ≠ 0 : moyenne sur 28 jours connus');
    const sansDispo = A.lecturesVentes({ serie: serie.map(x => ({ jour: x.jour, quantite: x.quantite })), date_reference: ref });
    nd(sansDispo.moyenne_disponibilite_30j, 'disponibilite_inconnue');
    const vj = A.ventesJournalieres({ quantite: 70, jours: 30, jours_disponibles: 20 });
    eq(vj.calendaire.valeur, 70 / 30); eq(vj.disponibilite.valeur, 3.5);
    nd(A.ventesJournalieres({ quantite: 70, jours: 30 }).disponibilite, 'disponibilite_inconnue');
  }],
  ['couverture de stock : ventes nulles = situation explicite, jamais infini ni 0', A => {
    eq(A.couvertureStock({ stock: 30, ventes_journalieres: 2 }).valeur, 15);
    const s = (e) => A.couvertureStock(e).situation;
    eq(s({ stock: 30, ventes_journalieres: 0, historique_jours: 60, disponibilite_connue: true }), 'aucune_vente_observee');
    eq(s({ stock: 30, ventes_journalieres: 0, historique_jours: 60 }), 'disponibilite_a_verifier');
    eq(s({ stock: 0, ventes_journalieres: 0 }), 'rotation_non_mesurable');
    eq(s({ stock: 30, ventes_journalieres: 0, historique_jours: 10 }), 'historique_insuffisant');
    eq(s({ stock: 30, ventes_journalieres: null }), 'historique_insuffisant');
    const r = A.couvertureStock({ stock: 30, ventes_journalieres: 0, historique_jours: 60, disponibilite_connue: true });
    nd(r); eq(r.libelle, 'Aucune vente observée');
  }],
  ['avance ou retard : quatre statuts', A => {
    const st = (dc, de) => A.avanceRetard({ date_couverture: dc, date_echeance: de });
    eq(st('2026-01-20', '2026-01-31').statut, 'couvert_avant_echeance');
    eq(st('2026-01-20', '2026-01-31').jours, 11);
    eq(st('2026-01-31', '2026-01-31').statut, 'couvert_le_jour_de_l_echeance');
    eq(st('2026-02-05', '2026-01-31').statut, 'couverture_apres_echeance');
    eq(st('2026-02-05', '2026-01-31').jours, 5);
    eq(st(null, '2026-01-31').statut, 'impossible_a_determiner');
    eq(st(null, '2026-01-31').fiabilite, 'non_disponible');
  }],
  ['couverture réelle cumulée depuis la série (mesure sans stock initial)', A => {
    const serie = [];
    for (let i = 1; i <= 30; i++) serie.push({ jour: '2026-01-' + String(1 + i).padStart(2, '0'), quantite: 3 });
    const r = A.couvertureReelle({ serie, date_origine: '2026-01-01', seuil: 50, stock_initial: 0 });
    eq(r.jour_de_couverture, 17); eq(r.date_couverture, '2026-01-18'); eq(r.fiabilite, 'mesure');
    const f = A.couvertureReelle({ serie, date_origine: '2026-01-01', seuil: 50, stock_initial: 10 });
    eq(f.jour_de_couverture, 20); eq(f.fiabilite, 'estime'); eq(f.methode, 'attribution_economique_fifo');
    nd(A.couvertureReelle({ serie: serie.filter((x, i) => i !== 4), date_origine: '2026-01-01', seuil: 50, stock_initial: 0 }), 'historique_incomplet');
  }],
  ['volume à marge égale : arrondi supérieur, aucune hausse supposée', A => {
    const r = A.volumeMargeEgale({ volume_reference: 100, pa_ht: 1.5, pv_ht: 3, nouveau_pv_ht: 2.8 });
    eq(r.valeur, 116, 'marge de référence 150 / nouvelle marge 1,30 = 115,38 → 116');
    eq(r.simulation, true);
    assert.ok(r.hypotheses.includes('aucune hausse des ventes supposée'));
    eq(r.volume_projete, undefined);
    const v = A.volumeMargeEgale({ volume_reference: 100, pa_ht: 1.5, pv_ht: 3, nouveau_pv_ht: 2.8, variation_ventes_pct: 10 });
    eq(v.volume_projete, 110); eq(v.volume_projete_suffit, false);
    const z = A.volumeMargeEgale({ marge_reference_totale_ht: 150, pa_ht: 1.5, nouveau_pv_ht: 1.5 });
    nd(z, 'nouvelle_marge_unitaire_non_positive');
    nd(A.volumeMargeEgale({ marge_reference_totale_ht: 150, pa_ht: 1.5, nouveau_pv_ht: 1.2 }), 'nouvelle_marge_unitaire_non_positive');
  }],
  // ----- section 38 -----
  ['§38 prix d\'achat absent', A => {
    nd(A.margeUnitaire({ pv_ht: 3 }), 'prix_achat_absent');
    nd(A.margeUnitaire({ pa_ht: '', pv_ht: 3 }), 'prix_achat_absent');
    nd(A.valeurStock({ stock: 10 }), 'prix_achat_absent');
    nd(A.montantCommande({ quantite: 10 }), 'prix_achat_absent');
    nd(A.analyserCommande(Object.assign({}, BASE12, { quantite: 100, pa_ht: null })).ca_attribuable, 'prix_achat_absent');
  }],
  ['§38 prix de vente nul', A => {
    nd(A.margeUnitaire({ pa_ht: 1.5, pv_ht: 0 }), 'prix_vente_nul');
    nd(A.seuilAutofinancement({ montant_ht: 150, pv_ht: 0 }), 'prix_vente_nul');
    nd(A.plafondFinancable(Object.assign({}, BASE12, { pv_ht: 0 })), 'prix_vente_nul');
    const r = A.analyserCommande(Object.assign({}, BASE12, { quantite: 100, pv_ht: 0 }));
    nd(r.ca_attribuable, 'prix_vente_nul'); nd(r.seuil_autofinancement, 'prix_vente_nul');
    valeursFinies(r, 'analyse');
  }],
  ['§38 produit sans vente', A => {
    const r = A.analyserCommande(Object.assign({}, BASE12, { quantite: 100, ventes_previsionnelles: 0 }));
    eq(r.ca_attribuable.centimes, 0);
    eq(r.besoin_financement.centimes, 15000);
    eq(r.delai_autofinancement.situation, 'aucune_vente_observee');
    nd(r.delai_autofinancement);
    valeursFinies(r, 'analyse');
  }],
  ['§38 marge négative : champ d\'alerte structuré', A => {
    const mu = A.margeUnitaire({ pa_ht: 3, pv_ht: 2.5 });
    eq(mu.valeur, -0.5); eq(mu.alertes[0].code, 'marge_negative');
    eq(A.margeRealisee({ ca_ht: 100, cout_ventes_ht: 120 }).alertes[0].code, 'marge_negative');
    const p = A.margePotentielle({ stock: 10, pa_ht: 3, pv_ht: 2.5 });
    eq(p.centimes, -500); eq(p.alertes[0].code, 'marge_negative');
  }],
  ['§38 remise commerciale', A => {
    const r = A.margeUnitaire({ pa_ht: 2, pv_ht: 3, remise_achat: { pct: 25 } });
    eq(r.valeur, 1.5); eq(r.pa_net_ht, 1.5);
    assert.ok(r.hypotheses.includes('remise commerciale déduite du prix'));
    eq(A.margeUnitaire({ pa_ht: 1.5, pv_ht: 3, remise_vente: { montant_ht: 0.5 } }).valeur, 1);
    nd(A.margeUnitaire({ pa_ht: 1.5, pv_ht: 3, remise_achat: { montant_ht: 2 } }), 'remise_achat_incoherente');
    nd(A.margeUnitaire({ pa_ht: 1.5, pv_ht: 3, remise_vente: { pct: 100 } }), 'prix_vente_nul');
  }],
  ['§38 historique incomplet', A => {
    nd(A.lecturesVentes({ serie: [], date_reference: '2026-03-01' }).moyenne_30j, 'historique_insuffisant');
    nd(A.ventesJournalieres({ quantite: 10 }).calendaire, 'historique_insuffisant');
  }],
  ['§38 délai fournisseur inconnu : 30 jours supposés en hypothèse', A => {
    const e = A.echeanceFournisseur({ date_depart: '2026-01-01' });
    eq(e.valeur, '2026-01-31'); eq(e.fiabilite, 'estime'); eq(e.delai_suppose, true);
    assert.ok(e.hypotheses[0].indexOf('30 jours supposés') >= 0);
    eq(A.echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: 45 }).fiabilite, 'mesure');
    nd(A.echeanceFournisseur({ delai_jours: 30 }), 'date_depart_absente');
  }],
  ['délai fournisseur supposé exporté : la page lit 30 jours dans le moteur', A => {
    eq(A.DELAI_FOURNISSEUR_SUPPOSE, 30, 'DELAI_FOURNISSEUR_SUPPOSE exporté, valeur 30');
    const e = A.echeanceFournisseur({ date_depart: '2026-01-01' });
    eq(e.delai_jours, A.DELAI_FOURNISSEUR_SUPPOSE, 'l\'échéance utilise la constante exportée');
    assert.ok(e.hypotheses[0].indexOf(A.DELAI_FOURNISSEUR_SUPPOSE + ' jours supposés') >= 0);
  }],
  ['délai fournisseur saisi dans le simulateur : Simulé ; réinitialiser rétablit le défaut du moteur', A => {
    const s = A.echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: { valeur: 45, fiabilite: 'simule', hypotheses: ['délai saisi dans le simulateur'] } });
    eq(s.valeur, '2026-02-15'); eq(s.fiabilite, 'simule', 'délai saisi : Simulé'); eq(s.delai_suppose, false);
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { date_livraison: '2026-01-01', delai_fournisseur_jours: { valeur: 45, fiabilite: 'simule' } }));
    eq(r.echeance_fournisseur.fiabilite, 'simule', 'analyse : échéance simulée');
    const z = A.analyserCommande(Object.assign({}, TEMOIN2, { date_livraison: '2026-01-01', delai_fournisseur_jours: null }));
    eq(z.echeance_fournisseur.delai_jours, A.DELAI_FOURNISSEUR_SUPPOSE, 'réinitialisé : défaut du moteur');
    eq(z.echeance_fournisseur.fiabilite, 'estime'); eq(z.echeance_fournisseur.delai_suppose, true);
  }],
  ['convention d\'entrée : un nombre nu est une mesure, l\'appelant qualifie ses entrées', A => {
    const nu = A.echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: 45 });
    eq(nu.fiabilite, 'mesure', 'nombre nu : Mesuré'); eq(nu.valeur, '2026-02-15');
    eq(A.echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: '45' }).fiabilite, 'mesure', 'chaîne numérique : Mesuré');
    const sim = A.echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: { valeur: 45, fiabilite: 'simule' } });
    eq(sim.fiabilite, 'simule', 'objet qualifié simulé : Simulé'); eq(sim.valeur, '2026-02-15');
    const rNu = A.analyserCommande(Object.assign({}, TEMOIN2, { date_livraison: '2026-01-01', delai_fournisseur_jours: 45 }));
    eq(rNu.echeance_fournisseur.fiabilite, 'mesure', 'analyse, nombre nu : échéance mesurée');
    const rSim = A.analyserCommande(Object.assign({}, TEMOIN2, { date_livraison: '2026-01-01', delai_fournisseur_jours: { valeur: 45, fiabilite: 'simule' } }));
    eq(rSim.echeance_fournisseur.fiabilite, 'simule', 'analyse, objet simulé : échéance simulée');
  }],
  ['§38 plusieurs livraisons et retours : pas de double comptage', A => {
    const r = A.montantCommande({ lignes: [{ quantite: 60, pa_ht: 1.5 }, { quantite: 40, pa_ht: 1.5 }, { quantite: -10, pa_ht: 1.5 }] });
    eq(r.centimes, 13500); eq(r.quantite_commandee, 90);
    assert.ok(r.hypotheses.includes('retour ou avoir déduit'));
    eq(A.margeRealisee({ ca_ht: -30, cout_ventes_ht: -15 }).centimes, -1500, 'avoir : valeurs négatives admises');
  }],
  ['§38 stock initial avant livraison : FIFO, estimé', A => {
    const r = A.analyserCommande(Object.assign({}, BASE12, { quantite: 100, stock_initial: 20, pmp_stock_initial_ht: 1.4 }));
    eq(r.ventes_attribuees.valeur, 40, '60 ventes − 20 en stock initial');
    eq(r.ca_attribuable.centimes, 12000);
    eq(r.stock_residuel.valeur, 60);
    eq(r.ca_attribuable.fiabilite, 'simule', 'prévision : simulé');
    assert.ok(r.ca_attribuable.hypotheses.includes(A.METHODE_FIFO));
    const d = r.delai_autofinancement;
    eq(d.unites_a_ecouler, 70); eq(d.methode, 'attribution_economique_fifo'); eq(d.jour_de_couverture, 35);
    nd(A.analyserCommande(Object.assign({}, BASE12, { quantite: 100, stock_initial: undefined })).ca_attribuable, 'stock_initial_absent');
  }],
  ['§38 conditionnement imposé : arrondi au multiple', A => {
    const r = A.montantCommande({ quantite: 95, pa_ht: 1.5, conditionnement: { source: 'carton', unitesParCarton: 12 } });
    eq(r.quantite_commandee, 96); eq(r.centimes, 14400);
    const a = A.montantCommande({ quantite: 95, pa_ht: 1.5, conditionnement: { aRenseigner: true } });
    eq(a.fiabilite, 'estime');
  }],
  ['§38 modification d\'une simulation : entrées jamais modifiées', A => {
    const e = gelerProfond({ quantite: 100, pa_ht: { valeur: 1.5, fiabilite: 'mesure', hypotheses: ['x'] }, pv_ht: 3,
      ventes_previsionnelles: 60, jours_periode: 30, stock_initial: 0, conditionnement: { source: 'carton', unitesParCarton: 12 } });
    const avant = JSON.stringify(e);
    A.analyserCommande(e); A.comparerScenarios(e, [60, 100]); A.montantCommande(e);
    eq(JSON.stringify(e), avant);
    const r1 = A.analyserCommande(BASE12);
    const r2 = A.analyserCommande(Object.assign({}, BASE12, { quantite: 150 }));
    assert.notStrictEqual(r1.montant_commande, r2.montant_commande);
  }],
  ['§38 unités fractionnées', A => {
    nd(A.montantCommande({ quantite: 2.5, pa_ht: 4 }), 'quantite_fractionnee_non_autorisee');
    eq(A.montantCommande({ quantite: 2.5, pa_ht: 4, fractionnable: true }).centimes, 1000);
    eq(A.seuilAutofinancement({ montant_ht: 10, pv_ht: 3, fractionnable: true }).valeur, 3.334);
    eq(A.seuilAutofinancement({ montant_ht: 10, pv_ht: 3 }).valeur, 4);
  }],
  ['§38 centimes et arrondis : entiers de centimes, arrondi final unique', A => {
    eq(A.montantCommande({ quantite: 1, pa_ht: 1.005 }).centimes, 101, 'demi-centime vers le haut');
    eq(A.montantCommande({ quantite: 3, pa_ht: 0.1 }).centimes, 30);
    eq(A.montantCommande({ lignes: [{ quantite: 3, pa_ht: 0.333 }, { quantite: 3, pa_ht: 0.333 }] }).centimes, 200, 'arrondi une seule fois : 1,998 → 2,00');
    eq(A.versCentimes(-1.005), -101, 'symétrique');
    const r = A.montantCommande({ quantite: 7, pa_ht: 1.13 });
    assert.ok(Number.isInteger(r.centimes)); eq(r.valeur, r.centimes / 100);
  }],
  ['doctrine : vocabulaire, HT seul, aucun seuil ni score, aucune phrase', A => {
    assert.ok(!/trésorerie disponible/i.test(SOURCE));
    assert.ok(!/bénéfice net/i.test(SOURCE));
    assert.ok(!/(Conserver|Étudier|Retrait)/.test(CODE));
    assert.ok(!/score/i.test(CODE));
    assert.ok(!/document\.|fetch\(|supabase\.|XMLHttpRequest/.test(CODE));
    assert.ok(!/_ttc|\btva\b|1\.2\b|1\.055/i.test(CODE));
    nd(A.margeUnitaire({ pa_ttc: 1.8, pv_ttc: 3.6 }), 'prix_achat_absent');
    eq(A.VOCABULAIRE.besoin, 'besoin de financement commercial estimé');
  }],
  ['robustesse : aucune valeur NaN ni infinie, quelles que soient les entrées', A => {
    const entrees = [{}, null, { quantite: 'abc' }, Object.assign({}, BASE12, { quantite: 100, jours_periode: 0 }),
      Object.assign({}, BASE12, { quantite: 0 }), Object.assign({}, BASE12, { quantite: 100, ventes_previsionnelles: -5 })];
    entrees.forEach((e, i) => valeursFinies(A.analyserCommande(e), 'entrée ' + i));
    ['margeUnitaire', 'margeRealisee', 'tauxMarge', 'tauxMarque', 'couvertureStock', 'valeurStock', 'margePotentielle',
      'montantCommande', 'seuilAutofinancement', 'tauxAutofinancement', 'besoinResiduel', 'delaiAutofinancement',
      'stockResiduel', 'plafondFinancable', 'volumeMargeEgale'].forEach(f => {
      const r = A[f]({});
      nd(r, null, f);
      valeursFinies(r, f);
    });
  }],  // ----- arbitrages du gérant sur PA-2 -----
  ['quatre états, chacun avec son libellé', A => {
    assert.deepStrictEqual(A.ETATS.slice().sort(), ['estime', 'mesure', 'non_disponible', 'simule']);
    eq(A.MESURE, 'mesure'); eq(A.ESTIME, 'estime'); eq(A.SIMULE, 'simule'); eq(A.NON_DISPONIBLE, 'non_disponible');
    A.ETATS.forEach(x => assert.ok(typeof A.LIBELLES_ETATS[x] === 'string' && A.LIBELLES_ETATS[x].length > 0, 'libellé de ' + x));
    eq(A.LIBELLES_ETATS.estime, 'Estimé'); eq(A.LIBELLES_ETATS.simule, 'Simulé'); eq(A.LIBELLES_ETATS.non_disponible, 'Non disponible');
  }],
  ['aucun motif sans libellé : chaque non_disponible porte une explication lisible', A => {
    const motifs = new Set();
    const ajouter = re => { let m; while ((m = re.exec(CODE))) for (let i = 1; i < m.length; i++) if (m[i]) motifs.add(m[i]); };
    ajouter(/nonDisponible\(\s*'([a-z_]+)'/g);
    ajouter(/\bnd\(\s*'([a-z_]+)'/g);
    ajouter(/\bnd\(observe \? '([a-z_]+)' : '([a-z_]+)'\)/g);
    ajouter(/(?:\bmotif\w*|\bm|\bsituation) = (?:observe \? )?'([a-z_]+)'(?: : '([a-z_]+)')?/g);
    assert.ok(motifs.size >= 40, 'énumération des motifs trop courte : ' + motifs.size);
    assert.ok(!/motif\s*:\s*'/.test(CODE), 'motif littéral hors des points d\'émission énumérés');
    motifs.forEach(x => assert.ok(typeof A.LIBELLES_MOTIFS[x] === 'string' && A.LIBELLES_MOTIFS[x].trim().length > 20,
      'motif sans libellé : ' + x));
    Object.keys(A.LIBELLES_MOTIFS).forEach(x => assert.ok(!/\u2014/.test(A.LIBELLES_MOTIFS[x]), 'tiret cadratin : ' + x));
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { stock_initial: undefined }));
    [r.ventes_attribuees, r.ca_attribuable, r.delai_autofinancement, A.margeUnitaire({}), A.couvertureStock({ stock: 0, ventes_journalieres: 0 })]
      .forEach(x => { eq(x.fiabilite, 'non_disponible'); eq(x.explication, A.LIBELLES_MOTIFS[x.motif]); assert.ok(x.explication.length > 0); });
  }],
  ['attribution économique FIFO : libellé exact, aucune confusion avec un ordre de sortie', A => {
    eq(A.LIBELLE_METHODE_FIFO, 'attribution économique FIFO');
    assert.ok(A.METHODE_FIFO.indexOf(A.LIBELLE_METHODE_FIFO) === 0);
    const interdit = /FEFO|physique|FIFO analytique|premier p[ée]rim|p[ée]remption/i;
    assert.ok(!interdit.test(SOURCE), 'vocabulaire interdit dans la source');
    const textes = [A.LIBELLE_METHODE_FIFO, A.METHODE_FIFO].concat(Object.values(A.LIBELLES_MOTIFS), Object.values(A.LIBELLES_ETATS),
      Object.values(A.VOCABULAIRE), Object.values(A.LIBELLES_SITUATION), Object.values(A.LIBELLES_STATUT));
    textes.forEach(t => assert.ok(!interdit.test(String(t)), 'texte : ' + t));
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { stock_initial: 10, autres_livraisons: [{ quantite: 20, date_livraison: '2025-12-20' }] }));
    eq(r.ventes_attribuees.libelle_methode, 'attribution économique FIFO');
    assert.ok(!interdit.test(JSON.stringify(r)), 'texte produit à l\'exécution');
  }],
  ['stock initial pré-rempli depuis le dernier relevé : Estimé, date et ancienneté', A => {
    const p = A.stockInitialEstime({ dernier_releve: { quantite: 20, date_releve: '2026-01-01' }, date_reference: '2026-01-11' });
    eq(p.valeur, 20); eq(p.fiabilite, 'estime'); eq(p.mention, 'Estimé'); eq(p.date_releve, '2026-01-01');
    eq(p.anciennete_jours, 10); eq(p.modifiable, true);
    nd(A.stockInitialEstime({ date_reference: '2026-01-11' }), 'releve_absent');
    nd(A.stockInitialEstime({ dernier_releve: { quantite: 20, date_releve: '2026-02-01' }, date_reference: '2026-01-11' }), 'releve_posterieur_a_la_reference');
    eq(A.modifierStockInitial(p, 20).fiabilite, 'estime', 'valeur inchangée : reste estimée');
    const s = A.modifierStockInitial(p, 25);
    eq(s.valeur, 25); eq(s.fiabilite, 'simule'); eq(s.mention, 'Simulé'); eq(s.valeur_estimee, 20); eq(s.anciennete_jours, 10);
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { stock_initial: s }));
    eq(r.simulation, true); eq(r.ventes_attribuees.fiabilite, 'simule'); eq(r.ca_attribuable.fiabilite, 'simule');
    eq(r.delai_autofinancement.fiabilite, 'simule');
    const e = A.analyserCommande(Object.assign({}, TEMOIN2, { stock_initial: p }));
    eq(e.simulation, false); eq(e.ca_attribuable.fiabilite, 'estime', 'pré-rempli non modifié : estimé, pas mesuré');
  }],
  ['toute valeur saisie ou hypothétique est simulée', A => {
    const s = A.comparerScenarios(TEMOIN2, [100]);
    eq(s[0].simulation, true, 'scénario sur ventes réelles');
    ['montant_commande', 'ca_attribuable', 'marge_realisee', 'ventes_attribuees', 'stock_residuel'].forEach(k =>
      eq(s[0].resultat[k].fiabilite, 'simule', k));
    const q = A.analyserCommande(Object.assign({}, TEMOIN2, { quantite: { valeur: 120, fiabilite: 'simule', hypotheses: [] } }));
    eq(q.simulation, true); eq(q.montant_commande.fiabilite, 'simule'); eq(q.seuil_autofinancement.fiabilite, 'simule');
    eq(A.analyserCommande(TEMOIN2).ca_attribuable.fiabilite, 'mesure', 'témoin réel inchangé');
  }],
  ['analyse réelle sans stock initial : non disponible motivé, le reste affiché', A => {
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { stock_initial: undefined }));
    eq(r.simulation, false);
    ['ventes_attribuees', 'ca_attribuable', 'marge_realisee', 'taux_autofinancement', 'besoin_financement', 'stock_residuel',
      'delai_autofinancement'].forEach(k => nd(r[k], 'stock_initial_absent', k));
    eq(r.avance_retard.statut, 'impossible_a_determiner');
    eq(r.marge_unitaire.valeur, 1.5); eq(r.marge_unitaire.fiabilite, 'mesure');
    eq(r.taux_marge_unitaire.valeur, 100); eq(r.taux_marque_unitaire.valeur, 50);
    eq(r.ventes_journalieres.valeur, 70 / 30); eq(r.ventes_journalieres.fiabilite, 'mesure');
    eq(r.montant_commande.centimes, 15000); eq(r.seuil_autofinancement.valeur, 50);
    eq(r.plafond_financable.plafond, 'simple'); eq(r.plafond_financable.majorant, true); eq(r.plafond_financable.fiabilite, 'simule');
  }],
  ['plusieurs livraisons : ordre chronologique, même jour départagé par l\'ordre saisi', A => {
    const base = Object.assign({}, TEMOIN2, { ventes_observees: 50 });
    const avantCmd = A.analyserCommande(Object.assign({}, base, { autres_livraisons: [{ quantite: 30, date_livraison: '2025-12-20' }] }));
    eq(avantCmd.ventes_attribuees.valeur, 20, '50 ventes : 30 à la livraison antérieure, 20 à la commande');
    const apres = A.analyserCommande(Object.assign({}, base, { autres_livraisons: [{ quantite: 30, date_livraison: '2026-01-05' }] }));
    eq(apres.ventes_attribuees.valeur, 50, 'livraison postérieure servie après la commande');
    const ordonne = A.analyserCommande(Object.assign({}, base, { ordre_livraison: 1,
      autres_livraisons: [{ quantite: 30, date_livraison: '2026-01-01', ordre: 2 }] }));
    eq(ordonne.ventes_attribuees.valeur, 50, 'même jour, commande saisie en premier');
    eq(ordonne.ventes_attribuees.fiabilite, 'mesure');
    const libre = A.analyserCommande(Object.assign({}, base, { autres_livraisons: [{ quantite: 30, date_livraison: '2026-01-01' }] }));
    eq(libre.ventes_attribuees.valeur, 20, 'sans ordre, la commande passe après');
    eq(libre.ventes_attribuees.fiabilite, 'estime');
    assert.ok(libre.ventes_attribuees.hypotheses.some(h => h.indexOf('sans ordre saisi') >= 0));
    nd(A.analyserCommande(Object.assign({}, base, { autres_livraisons: [{ quantite: 30 }] })).ventes_attribuees, 'date_livraison_absente');
  }],
  ['retours au fournisseur et avoir déduits avant l\'attribution', A => {
    const r = A.analyserCommande(Object.assign({}, TEMOIN2, { ventes_observees: 60, retours_fournisseur_unites: 10 }));
    eq(r.montant_net_commande.quantite_nette, 90); eq(r.montant_net_commande.centimes, 13500);
    eq(r.stock_residuel.valeur, 30); eq(r.ventes_attribuees.valeur, 60);
    eq(r.montant_commande.centimes, 15000, 'montant commandé inchangé');
    const a = A.analyserCommande(Object.assign({}, TEMOIN2, { avoir_ht: 15 }));
    eq(a.montant_net_commande.centimes, 13500); eq(a.cout_ventes_attribuees.centimes, 9450);
    eq(a.seuil_autofinancement.valeur, 45);
    const rl = A.analyserCommande(Object.assign({}, TEMOIN2, { ventes_observees: 50,
      autres_livraisons: [{ quantite: 30, retour_unites: 10, date_livraison: '2025-12-20' }] }));
    eq(rl.ventes_attribuees.valeur, 30, 'livraison antérieure nette de son retour : 20');
    nd(A.analyserCommande(Object.assign({}, TEMOIN2, { retours_fournisseur_unites: 120 })).ventes_attribuees, 'retour_superieur_a_la_livraison');
    nd(A.analyserCommande(Object.assign({}, TEMOIN2, { avoir_ht: 500 })).ventes_attribuees, 'avoir_superieur_a_la_livraison');
  }],
  ['unités fractionnées : admises si l\'article est fractionnable', A => {
    const f = A.analyserCommande(Object.assign({}, TEMOIN2, { fractionnable: true, quantite: 10.5, ventes_observees: 4.25,
      retours_fournisseur_unites: 0.5 }));
    eq(f.montant_net_commande.quantite_nette, 10); eq(f.ventes_attribuees.valeur, 4.25); eq(f.stock_residuel.valeur, 5.75);
    nd(A.analyserCommande(Object.assign({}, TEMOIN2, { retours_fournisseur_unites: 2.5 })).ventes_attribuees, 'quantite_fractionnee_non_autorisee');
  }],
];

function executer(A) {
  const echecs = [];
  CAS.forEach(([nom, f]) => { try { f(A); } catch (err) { echecs.push(nom + ' : ' + err.message); } });
  return echecs;
}

// 1. Module réel sous Node.
const REEL = require('./nexus-achats-moteur.js');
const echecs = executer(REEL);
if (echecs.length) { console.error(echecs.join('\n')); process.exit(1); }

// 2. Chargement comme script de page (UMD), après ses trois dépendances.
{
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  ['nexus-mesure.js', 'nexus-campagne-stock.js', 'nexus-campagne-bilan.js', 'nexus-achats-moteur.js']
    .forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f }));
  assert.strictEqual(typeof ctx.NexusAchatsMoteur.analyserCommande, 'function');
  assert.strictEqual(ctx.NexusAchatsMoteur.analyserCommande(TEMOIN2).marge_realisee.centimes, 10500);
}

// 3. Mutants : chacun doit être unique dans la source et faire rougir au moins une épreuve.
const MUTANTS = [
  ['seuil arrondi inférieur', 'return resultat(uniteSup(m.v / pv.v', 'return resultat(uniteInf(m.v / pv.v'],
  ['plafond arrondi supérieur', 'return resultat(uniteInf(disponibles', 'return resultat(uniteSup(disponibles'],
  ['volume marge égale arrondi inférieur', 'const volume = uniteSup(', 'const volume = uniteInf('],
  ['taux d\'autofinancement plafonné à 100 %', 'const t = deuxDecimales(ca.v / m.v * 100);', 'const t = Math.min(100, deuxDecimales(ca.v / m.v * 100));'],
  ['besoin sans max(0)', 'Math.max(0, m.v - ca.v)', '(m.v - ca.v)'],
  ['absent devient 0', 'const v = M.valeurMesuree(x);', 'const v = M.valeurMesuree(x) === null ? 0 : M.valeurMesuree(x);'],
  ['TVA mêlée au CA', 'montant(unitesAttribuees * pv.v, fiab, hyp)', 'montant(unitesAttribuees * pv.v * 1.2, fiab, hyp)'],
  ['TVA mêlée à la valeur du stock', 'return montant(s.v * pa.v,', 'return montant(s.v * pa.v * 1.2,'],
  ['marge potentielle ajoutée à la réalisée', '    out.seuil_autofinancement = seuilAutofinancement(',
    '    if (out.marge_potentielle.fiabilite !== ND) out.marge_realisee = montant(out.marge_realisee.valeur + out.marge_potentielle.valeur, ESTIME, []);\n    out.seuil_autofinancement = seuilAutofinancement('],
  ['marge unitaire inversée', 'const m = propre(rv.prix - ra.prix);', 'const m = propre(ra.prix - rv.prix);'],
  ['marge réalisée inversée', 'const m = ca.v - cout.v;', 'const m = cout.v - ca.v;'],
  ['taux de marge calculé sur le CA', 'deuxDecimales((ca.v - cout.v) / cout.v * 100)', 'deuxDecimales((ca.v - cout.v) / ca.v * 100)'],
  ['taux de marque calculé sur le coût', 'deuxDecimales((ca.v - cout.v) / ca.v * 100)', 'deuxDecimales((ca.v - cout.v) / cout.v * 100)'],
  ['couverture : ventes nulles → infini', 'if (v.v === 0) {', 'if (false) {'],
  ['couverture = ventes / stock', 'deuxDecimales(s.v / v.v)', 'deuxDecimales(v.v / s.v)'],
  ['délai : jour arrondi inférieur', 'const jour = Math.ceil(exacts - EPS);', 'const jour = Math.floor(exacts + EPS);'],
  ['délai : stock initial ignoré', 'const unites = si.v + s.v;', 'const unites = s.v;'],
  ['plafond : stock initial non déduit', 'Math.max(0, v.v - si.v)', 'v.v'],
  ['FIFO : toutes les ventes attribuées à la commande', "c.origine === 'livraison'", 'true'],
  ['délai fournisseur supposé présenté comme mesuré', 'DELAI_FOURNISSEUR_SUPPOSE), ESTIME,', 'DELAI_FOURNISSEUR_SUPPOSE), MESURE,'],
  ['avance/retard de signe inversé', 'const ecart = ecartJours(dc, ech.valeur);', 'const ecart = ecartJours(ech.valeur, dc);'],
  ['centimes sans nettoyage flottant', 'Math.round(propre(Math.abs(euros) * 100))', 'Math.round(Math.abs(euros) * 100)'],
  ['jour absent compté 0 (30 j)', 'resultat(f30.somme / f30.connus.length, ESTIME', 'resultat(f30.somme / FENETRE_COURTE, ESTIME'],
  ['tendance 120 j sur historique partiel', 'const t120 = f120.connus.length === FENETRE_TENDANCE', 'const t120 = f120.connus.length > 0'],
  ['conditionnement ignoré', 'quantite = r.unites;', 'quantite = q.v;'],
  ['entrées non copiées', 'function copier(x) {', 'function copier(x) { return x;'],
  ['garde nouvelle marge ≤ 0 retirée', 'if (!(nm > 0)) return', 'if (false) return'],
  ['alerte marge négative retirée', 'const alertes = m < 0 ?', 'const alertes = false ?'],
  ['seuil : PV nul accepté', "if (pv.v === 0) return nonDisponible('prix_vente_nul');\n    if (pv.v < 0) return nonDisponible('prix_vente_negatif');\n    if (!(m.v > 0))",
    "if (pv.v < 0) return nonDisponible('prix_vente_negatif');\n    if (!(m.v > 0))"],
  ['marge potentielle additionnable', 'additionnable_a_realisee: false', 'additionnable_a_realisee: true'],
  ['simulation non identifiée', 'const simulation = !observe || q0.fiabilite === SIMULE || si.fiabilite === SIMULE;', 'const simulation = false;'],
  // Arbitrages du gérant sur PA-2.
  ['saisie non marquée simulée', 'const simulation = !observe || q0.fiabilite === SIMULE || si.fiabilite === SIMULE;', 'const simulation = !observe;'],
  ['simulation marquée estimée', 'const base = simulation ? SIMULE : MESURE;', 'const base = simulation ? ESTIME : MESURE;'],
  ['scénario marqué mesuré', "fiabilite: SIMULE, hypotheses: ['quantité de scénario']", "fiabilite: MESURE, hypotheses: ['quantité de scénario']"],
  ['stock initial saisi marqué estimé', "return resultat(q.v, SIMULE, ['stock initial saisi", "return resultat(q.v, ESTIME, ['stock initial saisi"],
  ['motif sans libellé', 'stock_initial_absent: ', 'stock_initial_absent_retire: '],
  ['confusion FIFO/FEFO dans le libellé', "const LIBELLE_METHODE_FIFO = 'attribution économique FIFO';", "const LIBELLE_METHODE_FIFO = 'rotation physique FIFO';"],
  ['confusion FIFO/FEFO dans l\'explication', 'quel produit a quitté le rayon', 'quel produit a quitté le rayon (FEFO)'],
  ['retour au fournisseur ignoré', 'qNet = propre(q - rtv);', 'qNet = propre(q);'],
  ['avoir ignoré', 'const montantNet = qNet * pa.v - avv;', 'const montantNet = qNet * pa.v;'],
  ['ordre saisi du même jour ignoré', 'it.cle_tri = tousOrdonnes ? it.ordre : it.indice;', 'it.cle_tri = it.indice;'],
  ['pré-remplissage présenté comme mesuré', 'return resultat(q.v, ESTIME, hyp, { source: \'dernier_releve\'', 'return resultat(q.v, MESURE, hyp, { source: \'dernier_releve\''],
  ['délai fournisseur supposé non exporté', 'METHODE_FIFO, DELAI_FOURNISSEUR_SUPPOSE,', 'METHODE_FIFO,'],
  ['délai fournisseur supposé de valeur différente', 'const DELAI_FOURNISSEUR_SUPPOSE = 30;', 'const DELAI_FOURNISSEUR_SUPPOSE = 45;'],
  ['nombre nu traité comme simulé', 'fiabilite: v === null ? ND : MESURE, hypotheses: [] };', 'fiabilite: v === null ? ND : SIMULE, hypotheses: [] };'],
  ['délai saisi non marqué simulé', 'return resultat(ajouterJours(e.date_depart, d.v), d.fiabilite, d.hypotheses,', 'return resultat(ajouterJours(e.date_depart, d.v), MESURE, d.hypotheses,'],
];

const survivants = [];
MUTANTS.forEach(([nom, avant, apres]) => {
  const n = SOURCE.split(avant).length - 1;
  assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  const src = SOURCE.replace(avant, apres);
  assert.notStrictEqual(src, SOURCE);
  let tues;
  try { tues = executer(charger(src)).length > 0; } catch (err) { tues = true; }
  if (!tues) survivants.push(nom);
});
if (survivants.length) { console.error('Mutants survivants :\n' + survivants.join('\n')); process.exit(1); }

console.log('test_achats_moteur_20261216 : ' + CAS.length + ' épreuves vertes, ' + MUTANTS.length + ' mutants tués');
