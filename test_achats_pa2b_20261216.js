// PA-2b « Pilotage des achats » : agrégats de la vue d'ensemble, calculés par le moteur seul.
// Consignes Guardian #409 : 7768930257 (A1, A2, A3, A5, A7) et 7769198220 (Q1, Q2, définitions dans VOCABULAIRE).
// Règle → épreuve → mutants : chaque règle a au moins un mutant du moteur, appliqué en mémoire, qui doit être tué.
// Montants fictifs uniquement ; aucune lecture de base.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const FICHIER = path.join(__dirname, 'nexus-achats-moteur.js');
const SOURCE = fs.readFileSync(FICHIER, 'utf8');
const PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Achats-v1.html'), 'utf8');
require(path.join(__dirname, 'nexus-achats-jeu-fictif.js'));
const J = globalThis.JEU_FICTIF_ACHATS_V1;

function charger(src) {
  const m = { exports: {} };
  const fn = new Function('module', 'exports', 'require', 'window', src);
  fn(m, m.exports, p => require(path.join(__dirname, p)), undefined);
  return m.exports;
}
const eq = (a, b, m) => assert.strictEqual(a, b, m + ' : attendu ' + JSON.stringify(b) + ', obtenu ' + JSON.stringify(a));
const nd = (r, motif, m) => { eq(r.fiabilite, 'non_disponible', m + ' fiabilité'); eq(r.valeur, null, m + ' valeur'); if (motif) eq(r.motif, motif, m + ' motif'); };

// Lignes d'entrée construites depuis le jeu, comme la page les construit (mêmes champs).
const lignesJeu = (cat, per) => J.references.filter(x => cat === 'toutes' || x.categorie === cat).map(x => ({
  id: x.id,
  achat_ht: x.commande ? x.commande.achat_ht : null,
  ca_attribuable_ht: x.commande ? { valeur: x.commande.ca_ht, fiabilite: x.couverture.f } : null,
  stock: x.stock === null || x.stock === undefined ? null : { valeur: x.stock, fiabilite: x.valeur_stock ? x.valeur_stock.f : 'estime', hypotheses: ['stock théorique'] },
  pa_ht: x.prix_achat_ht, pv_ht: x.prix_vente_ht,
  quantite_vendue: x.ventes_unites[per], ventes_fenetre: x.ventes_unites['30j'],
}));
const lignesAutonomie = (cat) => J.references.filter(x => cat === 'toutes' || x.categorie === cat)
  .map(x => ({ id: x.id, stock: x.stock, pa_ht: x.prix_achat_ht, ventes_fenetre: x.ventes_unites['30j'] }));

// Valeurs du jeu fictif, retrouvées au centime (référentiel v1.3, consigne 7768930257).
const ATTENDU = {
  toutes: { couv: 101.44, couvert: true, besoin: 377.6, solde: 30, stock: 1346.2, sansVente: 44, mois: 636.6, annee: 7002.6, autonomie: 45.78, ventes30: 882.2 },
  A: { couv: 97.26, couvert: false, besoin: 72, solde: -12, stock: 233, sansVente: 44, mois: 153, annee: 1683 },
  B: { couv: 98.39, couvert: false, besoin: 200, solde: -16.5, stock: 643.9, sansVente: 0, mois: 263.5, annee: 2898.5 },
  C: { couv: 109.35, couvert: true, besoin: 105.6, solde: 58.5, stock: 469.3, sansVente: 0, mois: 220.1, annee: 2421.1 },
};

const SERIE_ENTREE = { quantite: 100, pa_ht: 1.5, pv_ht: 3, stock_initial: 0, ventes_observees: 35, jours_periode: 15 };

const CAS = [
  // ---------- A1 : couverture globale, besoin cumulé, solde après compensation ----------
  ['A1 valeurs du jeu au centime (quatre périmètres)', M => {
    Object.keys(ATTENDU).forEach(cat => {
      const a = M.agregerCommandes(lignesJeu(cat, 'mois')), t = ATTENDU[cat];
      eq(a.couverture_globale.valeur, t.couv, cat + ' couverture');
      eq(a.couverture_globale.achat_couvert_par_les_ventes, t.couvert, cat + ' statut couvert');
      eq(a.besoin_cumule.valeur, t.besoin, cat + ' besoin cumulé');
      eq(a.solde_apres_compensation.valeur, t.solde, cat + ' solde');
    });
  }],
  ['A1 fiabilité = la moins fiable des entrées retenues', M => {
    const a = M.agregerCommandes([{ id: 'x', achat_ht: 100, ca_attribuable_ht: { valeur: 80, fiabilite: 'estime' } }, { id: 'y', achat_ht: 50, ca_attribuable_ht: 60 }]);
    eq(a.couverture_globale.fiabilite, 'estime', 'couverture'); eq(a.besoin_cumule.fiabilite, 'estime', 'besoin'); eq(a.solde_apres_compensation.fiabilite, 'estime', 'solde');
    const b = M.agregerCommandes([{ id: 'x', achat_ht: 100, ca_attribuable_ht: 80 }]);
    eq(b.couverture_globale.fiabilite, 'mesure', 'tout mesuré');
  }],
  ['A1 exclusions comptées, jamais un zéro', M => {
    const a = M.agregerCommandes([{ id: 'x', achat_ht: 100, ca_attribuable_ht: 80 }, { id: 'y', achat_ht: 50, ca_attribuable_ht: null }, { id: 'z', achat_ht: null, ca_attribuable_ht: 10 }]);
    eq(a.couverture_globale.valeur, 80, 'couverture sur la seule ligne retenue');
    eq(a.besoin_cumule.valeur, 20, 'besoin sur la seule ligne retenue');
    eq(a.exclusions.nombre, 2, 'deux exclusions'); eq(a.couverture_globale.exclusions.par_motif.ca_attribuable_absent, 1, 'motif CA absent');
    eq(a.references_retenues, 1, 'références retenues');
    nd(M.agregerCommandes([]).couverture_globale, 'montant_absent', 'périmètre vide');
  }],
  ['A1 libellés lus dans le moteur, sans trésorerie', M => {
    eq(M.LIBELLES_AGREGATS.besoin_cumule, 'Besoin cumulé à couvrir', 'libellé besoin');
    eq(M.LIBELLES_AGREGATS.solde_apres_compensation, 'Solde commercial après compensation', 'libellé solde');
    const a = M.agregerCommandes(lignesJeu('toutes', 'mois'));
    eq(a.besoin_cumule.libelle, M.LIBELLES_AGREGATS.besoin_cumule, 'libellé porté par le résultat');
    eq(a.besoin_cumule.definition_id, 'besoin_cumule', 'definition_id');
    Object.values(M.LIBELLES_AGREGATS).forEach(l => assert.ok(!/tr[ée]sorerie/i.test(l), 'libellé sans trésorerie : ' + l));
  }],
  ['A1 statut couvert : règle unique à 100 % inclus', M => {
    eq(M.estCouvert(100), true, '100 %'); eq(M.estCouvert(99.99), false, '99,99 %'); eq(M.SEUIL_COUVERTURE, 100, 'seuil');
    eq(M.agregerCommandes([{ id: 'x', achat_ht: 100, ca_attribuable_ht: 100 }]).couverture_globale.achat_couvert_par_les_ventes, true, 'exactement couvert');
  }],
  // ---------- Q1 : marge brute et valeur du stock rendues par agregerCommandes ----------
  ['Q1 marge brute et valeur du stock du jeu, au centime', M => {
    Object.keys(ATTENDU).forEach(cat => {
      const t = ATTENDU[cat], m = M.agregerCommandes(lignesJeu(cat, 'mois')), an = M.agregerCommandes(lignesJeu(cat, 'annee'));
      eq(m.marge_brute.valeur, t.mois, cat + ' marge du mois'); eq(an.marge_brute.valeur, t.annee, cat + ' marge de l\'année');
      eq(m.valeur_stock.valeur, t.stock, cat + ' valeur du stock'); eq(m.valeur_stock_sans_vente.valeur, t.sansVente, cat + ' dont sans vente');
    });
    const a = M.agregerCommandes(lignesJeu('toutes', 'mois'));
    eq(a.valeur_stock.exclusions.nombre, 1, 'référence sans prix d\'achat comptée');
    eq(a.valeur_stock.exclusions.par_motif.prix_achat_absent, 1, 'motif prix d\'achat absent');
    eq(a.valeur_stock.fiabilite, 'estime', 'stock théorique : estimé');
    eq(a.valeur_stock_sans_vente.libelle, 'dont sans vente sur la période', 'libellé dont sans vente');
    eq(a.marge_brute.fiabilite, 'estime', 'marge : une référence exclue rend l\'ensemble estimé');
    eq(M.agregerCommandes(lignesJeu('B', 'mois')).marge_brute.fiabilite, 'mesure', 'marge B mesurée');
  }],
  ['Q1 exclusions de la valeur du stock', M => {
    const a = M.agregerCommandes([{ id: 'x', stock: 10, pa_ht: 2, ventes_fenetre: 5 }, { id: 'y', stock: 10, pa_ht: null }]);
    eq(a.valeur_stock.valeur, 20, 'valeur sans la ligne sans prix'); eq(a.valeur_stock.fiabilite, 'estime', 'exclusion : estimé');
    eq(a.valeur_stock.exclusions.nombre, 1, 'exclusion comptée');
    eq(M.agregerCommandes([{ id: 'x', stock: 10, pa_ht: 2, ventes_fenetre: 5 }]).valeur_stock.fiabilite, 'mesure', 'sans exclusion : mesuré');
    eq(a.couverture_globale.fiabilite, 'non_disponible', 'sans commande : couverture non disponible, stock calculé');
  }],
  // ---------- A2 : autonomie globale ----------
  ['A2 cas calculé à la main', M => {
    // Stock : 10 × 2 + 20 × 1 = 40 €. Ventes sur 30 jours : 30 × 2 + 15 × 1 = 75 €, soit 2,50 € par jour. 40 / 2,5 = 16 jours.
    // Moyenne des autonomies (à ne pas faire) : (10 / 1 + 20 / 0,5) / 2 = 25 jours.
    const r = M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 30 }, { id: 'b', stock: 20, pa_ht: 1, ventes_fenetre: 15 }], { jours_historique: 30 });
    eq(r.valeur, 16, 'autonomie'); eq(r.fenetre_jours, 30, 'fenêtre'); eq(r.ventes_fenetre.valeur, 75, 'ventes sur 30 jours');
    eq(r.ventes_fenetre.libelle, 'Ventes sur 30 jours', 'libellé secondaire'); eq(r.libelle, 'Autonomie du stock', 'libellé'); eq(r.definition_id, 'autonomie_globale', 'definition_id');
  }],
  ['A2 jeu fictif', M => {
    const r = M.autonomieGlobale(lignesAutonomie('toutes'), { jours_historique: J.historique_ventes_jours });
    eq(r.valeur, ATTENDU.toutes.autonomie, 'autonomie'); eq(r.ventes_fenetre.valeur, ATTENDU.toutes.ventes30, 'ventes sur 30 jours');
    eq(r.valeur_stock.valeur, ATTENDU.toutes.stock, 'même valeur de stock que la carte'); eq(r.dont_sans_vente.valeur, ATTENDU.toutes.sansVente, 'dont sans vente');
  }],
  ['A2 sans prix d\'achat : sort des deux côtés, compté', M => {
    const r = M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 30 }, { id: 'p', stock: 50, pa_ht: null, ventes_fenetre: 1 }], { jours_historique: 30 });
    eq(r.valeur, 10, 'autonomie sur la seule ligne avec prix'); eq(r.exclusions.nombre, 1, 'exclusion'); eq(r.exclusions.par_motif.prix_achat_absent, 1, 'motif');
    eq(r.references_retenues, 1, 'retenues');
  }],
  ['A2 stock sans vente : reste au numérateur, exposé', M => {
    const r = M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 30 }, { id: 's', stock: 5, pa_ht: 4, ventes_fenetre: 0 }], { jours_historique: 30 });
    eq(r.valeur, 20, '(20 + 20) / 2 par jour'); eq(r.dont_sans_vente.valeur, 20, 'dont sans vente');
  }],
  ['A2 rupture : reste au dénominateur, comptée à part', M => {
    const r = M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 30 }, { id: 'r', stock: 0, pa_ht: 2, ventes_fenetre: 30 }], { jours_historique: 30 });
    eq(r.valeur, 5, '20 / 4 par jour'); eq(r.ruptures.nombre, 1, 'rupture comptée'); eq(r.ruptures.ids[0], 'r', 'rupture identifiée');
  }],
  ['A2 fenêtre courte : durée réelle', M => {
    const r = M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 15 }], { jours_historique: 15 });
    eq(r.fenetre_jours, 15, 'fenêtre réelle'); eq(r.valeur, 10, '20 / 2 par jour'); eq(r.ventes_fenetre.libelle, 'Ventes sur 15 jours', 'libellé');
    eq(M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 7 }], { jours_historique: 7 }).valeur, 10, 'sept jours suffisent');
  }],
  ['A2 non disponible : historique < 7 jours, coût nul', M => {
    nd(M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 6 }], { jours_historique: 6 }), 'historique_insuffisant', 'six jours');
    nd(M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 0 }], { jours_historique: 30 }), 'aucune_vente_observee', 'aucune vente');
    nd(M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 0, ventes_fenetre: 5 }], { jours_historique: 30 }), 'aucune_vente_observee', 'coût nul');
  }],
  ['A2 fiabilité au mieux estimée', M => {
    eq(M.autonomieGlobale([{ id: 'a', stock: 10, pa_ht: 2, ventes_fenetre: 30 }], { jours_historique: 30 }).fiabilite, 'estime', 'entrées mesurées : estimé');
  }],
  // ---------- A3 : marge brute de période ----------
  ['A3 marge par référence via margeRealisee, jamais depuis un arrondi', M => {
    // Trois références à 0,40 € de marge : 1,20 € au total ; une somme d'arrondis à l'euro donnerait 0.
    const L = [1, 2, 3].map(i => ({ id: 'r' + i, quantite_vendue: 1, pa_ht: 0.6, pv_ht: 1 }));
    const r = M.margesPeriode(L);
    eq(r.totale.valeur, 1.2, 'marge totale'); eq(r.par_reference.length, 3, 'par référence'); eq(r.par_reference[0].marge.valeur, 0.4, 'marge d\'une référence');
    const ref = M.margeRealisee({ ca_ht: 1, cout_ventes_ht: 0.6 });
    eq(r.par_reference[0].marge.valeur, ref.valeur, 'même règle que margeRealisee');
  }],
  ['A3 exclusion d\'une référence sans prix', M => {
    const r = M.margesPeriode([{ id: 'a', quantite_vendue: 2, pa_ht: 1, pv_ht: 2 }, { id: 'b', quantite_vendue: 2, pa_ht: 1, pv_ht: null }]);
    eq(r.totale.valeur, 2, 'marge sans la ligne exclue'); eq(r.totale.fiabilite, 'estime', 'exclusion : estimé'); eq(r.totale.exclusions.nombre, 1, 'comptée');
    eq(r.par_reference[1].marge.fiabilite, 'non_disponible', 'ligne exclue non disponible');
  }],
  // ---------- A5 : filtres ----------
  ['A5 définitions de filtres, sans seuil inventé', M => {
    eq(M.FILTRES.map(f => f.id).join(','), 'couverts,partiellement_couverts,donnees_a_completer,prix_achat_a_completer,sans_vente_observee,ruptures_identifiees', 'six filtres (PA-3 : prix d\'achat à compléter)');
    eq(M.FILTRES.map(f => f.libelle).join(','), 'Couverts,Partiellement couverts,Données à compléter,Prix d\'achat à compléter,Sans vente observée,Ruptures identifiées', 'libellés');
    M.FILTRES.forEach(f => {
      Object.keys(f).filter(k => /seuil/.test(k)).forEach(k => eq(f[k], M.SEUIL_COUVERTURE, f.id + ' : seul seuil admis'));
      assert.ok(!/conserver|[ée]tudier|retrait|\btest\b|fid[ée]lisation|stock [àa] examiner/i.test(JSON.stringify(f)), 'catégorie de décision interdite dans ' + f.id);
      assert.ok(Object.isFrozen(f), f.id + ' gelé');
    });
  }],
  ['A5 classement : statut du moteur, jamais une comparaison locale', M => {
    eq(M.classerReference({ couverture: { valeur: 100, fiabilite: 'estime', achat_couvert_par_les_ventes: true } }).join(), 'couverts', '100 % couvert');
    eq(M.classerReference({ couverture: { valeur: 120, fiabilite: 'estime', achat_couvert_par_les_ventes: false } }).join(), 'partiellement_couverts', 'le statut du moteur prime');
    eq(M.classerReference({ couverture: 99.5 }).join(), 'partiellement_couverts', 'sans statut : même règle');
    eq(M.classerReference({ etats: ['mesure', 'non_disponible'] }).join(), 'donnees_a_completer', 'au moins une valeur ND');
    eq(M.classerReference({ motifs: ['aucune_vente_observee'] }).join(), 'sans_vente_observee', 'sans vente');
    eq(M.classerReference({ stock: 0, ventes_fenetre: 4 }).join(), 'ruptures_identifiees', 'rupture');
    eq(M.classerReference({ stock: 0, ventes_fenetre: 0 }).join(), '', 'stock nul sans vente : pas une rupture');
  }],
  // ---------- A7 : délais fournisseurs ----------
  ['A7 délai commun ou « Délais variables »', M => {
    const c = M.delaisPerimetre([20, 20]); eq(c.commun, 20, 'commun'); eq(c.libelle, 'délai fournisseur connu : 20 jours', 'libellé commun');
    const s = M.delaisPerimetre([null, null]); eq(s.commun, 30, 'supposé'); eq(s.suppose, true, 'supposé');
    const v = M.delaisPerimetre([20, null]); eq(v.variable, true, 'variable'); eq(v.libelle, 'Délais variables', 'libellé variable');
    eq(M.delaisPerimetre(J.references.map(x => x.delai_fournisseur_jours)).libelle, 'Délais variables', 'jeu fictif : cas de délais variables');
    eq(M.delaisPerimetre(J.references.filter(x => x.categorie === 'A').map(x => x.delai_fournisseur_jours)).libelle, 'délai fournisseur supposé : 30 jours', 'catégorie A : délai commun');
  }],
  // ---------- Q2 : série de couverture ----------
  ['Q2 réalisé et projection séparés, valeurs', M => {
    const s = M.serieCouverture(SERIE_ENTREE, { jours_ecoules: 15 });
    eq(s.realise.map(p => p.j + ':' + p.ca).join(' '), '0:0 5:35 10:70 15:105', 'réalisé');
    eq(s.projection.map(p => p.j + ':' + p.ca).join(' '), '15:105 20:140 25:175 30:210', 'projection');
    assert.ok(s.realise.every(p => p.j <= s.jours_ecoules) && s.projection.every(p => p.j >= s.jours_ecoules), 'séparation au jour écoulé');
    eq(s.realise[s.realise.length - 1].fiabilite, 'mesure', 'jour écoulé mesuré');
    assert.ok(s.projection.slice(1).every(p => p.fiabilite === 'estime'), 'projection estimée');
    eq(s.echeance_jour, 30, 'échéance supposée'); eq(s.delai_suppose, true, 'délai supposé'); eq(s.achat_ht, 150, 'achat');
    eq(s.couverture_a_echeance.valeur, 140, 'couverture à l\'échéance'); eq(s.couverture_a_echeance.achat_couvert_par_les_ventes, true, 'statut');
    eq(s.fiabilite, 'estime', 'fiabilité de la série');
  }],
  ['Q2 point de couverture identique à jour_de_couverture', M => {
    const s = M.serieCouverture(SERIE_ENTREE, { jours_ecoules: 15 });
    const jc = M.analyserCommande(SERIE_ENTREE).delai_autofinancement.jour_de_couverture;
    eq(jc, 22, 'jour de couverture du moteur'); eq(s.point_couverture.j, jc, 'point du graphe'); eq(s.point_couverture.jour_de_couverture, jc, 'champ explicite');
    eq(s.point_couverture.texte, 'Couverture commerciale atteinte vers le 22e jour', 'texte');
    eq(s.point_couverture.ca, s.achat_ht, 'à hauteur de l\'achat');
  }],
  ['Q2 jeu fictif : entrées seulement, courbe calculée', M => {
    const g = J.graphique;
    ['points', 'point_couverture', 'achat_ht', 'echeance_jour', 'realise', 'projection'].forEach(k => eq(g[k], undefined, 'le jeu ne porte pas ' + k));
    const ref = J.references.find(r => r.id === g.ref);
    const s = M.serieCouverture({ quantite: ref.commande.quantite, pa_ht: ref.prix_achat_ht, pv_ht: ref.prix_vente_ht, stock_initial: g.stock_initial, ventes_observees: g.ventes_observees, jours_periode: g.jours_ecoules, delai_fournisseur_jours: ref.delai_fournisseur_jours }, { jours_ecoules: g.jours_ecoules });
    eq(s.couverture_a_echeance.valeur, ref.couverture.v, 'cohérent avec la couverture de la référence');
    eq(s.point_couverture.j, 22, 'point de couverture');
  }],
  ['Q2 non disponible sans ventes', M => {
    const r = M.serieCouverture({ quantite: 100, pa_ht: 1.5, pv_ht: 3 }, { jours_ecoules: 5 });
    eq(r.fiabilite, 'non_disponible', 'ND'); assert.ok(M.LIBELLES_MOTIFS[r.motif], 'motif documenté : ' + r.motif);
  }],
  // ---------- Définitions exportées dans VOCABULAIRE (format fiche #633) ----------
  ['Définitions : concordance et format', M => {
    const D = M.VOCABULAIRE.definitions;
    eq(Object.keys(D).sort().join(), 'autonomie_globale,besoin_cumule,marge_brute,solde_apres_compensation', 'quatre définitions');
    // C3 (revue de Guardian sur PA-3) : la marge d'Optima dit qu'elle exclut les services et se distingue de celle de Produits.
    eq(D.marge_brute.libelle, 'Marge brute HT hors services', 'libellé de la marge d\'Optima');
    assert.ok(/services exclus/.test(D.marge_brute.definition) && /page Produits/.test(D.marge_brute.definition), 'définition de la marge : services exclus, différence avec Produits');
    assert.ok(D.marge_brute.moteur.some(x => x.fonction === 'margesPeriode'), 'marge : renvoi au calcul inchangé (margesPeriode)');
    Object.keys(D).forEach(k => {
      const d = D[k];
      eq(d.id, k, k + ' id'); eq(d.libelle, M.LIBELLES_AGREGATS[k], k + ' libellé concordant'); eq(d.domaine, 'Achats', k + ' domaine');
      assert.ok(typeof d.definition === 'string' && d.definition.length > 40 && !/\d/.test(d.definition), k + ' : texte sans nombre');
      assert.ok(!/tr[ée]sorerie|b[ée]n[ée]fice net|FEFO|rotation physique|premier p[ée]rim|—/i.test(d.definition + d.libelle), k + ' : mot interdit');
      assert.ok(Array.isArray(d.moteur) && d.moteur.length && d.moteur.every(x => x.fichier === 'nexus-achats-moteur.js' && typeof M[x.fonction] === 'function'), k + ' : renvoi au moteur');
      assert.ok(Number.isInteger(d.revision) && d.revision >= 1, k + ' révision');
      assert.ok(d.valideePar === null || /^409#\d+$/.test(d.valideePar), k + ' valideePar');
      assert.ok(typeof d.fait === 'string' && d.fait.length, k + ' fait');
      assert.ok(Object.isFrozen(d) && Object.isFrozen(d.moteur), k + ' gelé');
    });
    eq(D.besoin_cumule.definition, 'Somme des montants restant à couvrir, référence par référence, avant compensation par les excédents des autres.', 'texte arbitré du besoin cumulé');
    eq(M.VOCABULAIRE.besoin, 'besoin de financement commercial estimé', 'texte existant « à migrer » inchangé');
    const a = M.agregerCommandes(lignesJeu('toutes', 'mois'));
    ['besoin_cumule', 'solde_apres_compensation'].forEach(k => assert.ok(D[a[k].definition_id], k + ' : definition_id résolu'));
    assert.ok(D[M.autonomieGlobale(lignesAutonomie('toutes'), { jours_historique: 30 }).definition_id], 'autonomie : definition_id résolu');
  }],
];

function executer(M) {
  const echecs = [];
  CAS.forEach(([nom, f]) => { try { f(M); } catch (err) { echecs.push(nom + ' : ' + err.message); } });
  return echecs;
}

const echecs = executer(charger(SOURCE));
if (echecs.length) { console.error('Épreuves en échec :\n' + echecs.join('\n')); process.exit(1); }
CAS.forEach(([nom]) => console.log('  ok  ' + nom));

// ---------- Page et jeu : lecture seule de ce que rend le moteur ----------
const PAGE_OK = [
  ['la page lit la définition du besoin dans le moteur', /const DEF = \(\) => MOT\(\)\.VOCABULAIRE\.definitions;/.test(PAGE) && /D\.besoin_cumule\.definition/.test(PAGE)],
  ['aucun texte de définition local dans la page', !/Somme de ce qui reste à couvrir|Somme des montants restant à couvrir/.test(PAGE)],
  ['un seul appel agrégé (agregerCommandes) pour les cartes', (PAGE.match(/M\.agregerCommandes\(/g) || []).length === 1 && (PAGE.match(/M\.autonomieGlobale\(/g) || []).length === 1 && !/M\.margesPeriode\(/.test(PAGE)],
  ['la courbe vient de serieCouverture', /(?:MOT\(\)|M)\.serieCouverture\(/.test(PAGE) && !/g\.points|JEU\.graphique\.points|point_couverture\.texte\s*:/.test(PAGE)],
  ['le jeu ne porte aucune valeur agrégée', J.agregats === undefined],
];
const pageKo = PAGE_OK.filter(x => !x[1]).map(x => x[0]);
if (pageKo.length) { console.error('Page ou jeu :\n' + pageKo.join('\n')); process.exit(1); }
PAGE_OK.forEach(([nom]) => console.log('  ok  ' + nom));

// ---------- Mutants du moteur : un au moins par règle ----------
const MUTANTS = [
  // C3
  ['libellé de marge sans « hors services »', [["marge_brute: 'Marge brute HT hors services',", "marge_brute: 'Marge brute HT',"]]],
  ['définition de marge muette sur les services', [['services exclus. Elle diffère', 'Elle diffère']]],
  // A1
  ['couverture = moyenne des couvertures', [['const taux = deuxDecimales(ca / achat * 100);',
    'const taux = deuxDecimales(L.filter(x => x && lire(x.achat_ht).v > 0 && lire(x.ca_attribuable_ht).v !== null).reduce((s, x) => s + lire(x.ca_attribuable_ht).v / lire(x.achat_ht).v, 0) / n * 100);']]],
  ['besoin compensé', [['besoin += Math.max(0, a.v - c.v);', 'besoin += a.v - c.v;']]],
  ['besoin compensé puis borné à zéro', [['besoin_cumule: montant(besoin, f, hyp,', 'besoin_cumule: montant(Math.max(0, achat - ca), f, hyp,']]],
  ['solde inversé', [['solde_apres_compensation: montant(ca - achat, f,', 'solde_apres_compensation: montant(achat - ca, f,']]],
  ['fiabilité du CA ignorée', [['f = pire(f, a.fiabilite, c.fiabilite);', 'f = pire(f, a.fiabilite);']]],
  ['CA absent compté comme zéro', [["else if (c.v === null) m = 'ca_attribuable_absent';", '']]],
  ['seuil couvert strict', [['return t >= SEUIL_COUVERTURE;', 'return t > SEUIL_COUVERTURE;']]],
  ['seuil couvert déplacé', [['const SEUIL_COUVERTURE = 100;', 'const SEUIL_COUVERTURE = 95;']]],
  ['statut couvert absent du résultat', [['{ unite: \'%\', achat_couvert_par_les_ventes: estCouvert(taux) }', '{ unite: \'%\' }']]],
  // Q1
  ['marge sur la mauvaise quantité', [['quantite_vendue: y.quantite_vendue, pa_ht: y.pa_ht', 'quantite_vendue: y.ventes_fenetre, pa_ht: y.pa_ht']]],
  ['valeur du stock en unités', [['valeur += st.v * pa.v; n += 1;', 'valeur += st.v; n += 1;']]],
  ['dont sans vente oublié', [['if (ve.v === 0) sansVente += st.v * pa.v;\n      f = pire(f, pa.fiabilite, st.fiabilite);', 'f = pire(f, pa.fiabilite, st.fiabilite);']]],
  ['exclusion du stock sans effet sur la fiabilité', [["if (exc.nombre > 0) { f = pire(f, ESTIME); hyp.push('références sans prix d\\'achat ou sans stock exclues'); }", '']]],
  // A2
  ['autonomie = moyenne des autonomies', [
    ['coutVentes += ve.v * pa.v;', 'coutVentes += ve.v * pa.v; if (ve.v > 0) (o.__a = o.__a || []).push(st.v * fenetre / ve.v);'],
    ['return resultat(deuxDecimales(valeur * fenetre / coutVentes), f,', 'return resultat(deuxDecimales(o.__a.reduce((s, x) => s + x, 0) / o.__a.length), f,']]],
  ['sans prix exclu sans être compté', [["if (pa.v === null) m = 'prix_achat_absent';\n      else if (pa.v < 0) m = 'prix_achat_negatif';\n      else if (st.v === null) m = 'stock_absent';\n      else if (st.v < 0) m = 'stock_negatif';\n      else if (ve.v === null)",
    "if (pa.v === null) return;\n      if (pa.v < 0) m = 'prix_achat_negatif';\n      else if (st.v === null) m = 'stock_absent';\n      else if (st.v < 0) m = 'stock_negatif';\n      else if (ve.v === null)"]]],
  ['stock sans vente retiré du numérateur', [['valeur += st.v * pa.v;\n      coutVentes', 'if (ve.v > 0) valeur += st.v * pa.v;\n      coutVentes']]],
  ['dont sans vente de l\'autonomie oublié', [['if (ve.v === 0) sansVente += st.v * pa.v;\n      if (st.v === 0', 'if (st.v === 0']]],
  ['rupture retirée du dénominateur', [['coutVentes += ve.v * pa.v;', 'if (st.v > 0) coutVentes += ve.v * pa.v;']]],
  ['rupture non comptée', [['if (st.v === 0 && ve.v > 0) { ruptures += 1;', 'if (false) { ruptures += 1;']]],
  ['fenêtre toujours 30 jours', [['const fenetre = Math.min(FENETRE_AUTONOMIE, jh.v);', 'const fenetre = FENETRE_AUTONOMIE;']]],
  ['historique minimal ignoré', [['if (jh.v === null || jh.v < HISTORIQUE_MINIMAL)', 'if (jh.v === null || jh.v < 1)']]],
  ['coût nul non traité', [["if (!(coutVentes > 0)) return nonDisponible(ventesSansPrix", "if (false) return nonDisponible(ventesSansPrix"]]],
  ['autonomie présentée comme mesurée', [['f = pire(ESTIME, jh.fiabilite)', 'f = pire(MESURE, jh.fiabilite)']]],
  // A3
  ['marge totale depuis des marges arrondies', [[': margeRealisee({ ca_ht: { valeur: ca, fiabilite: f, hypotheses: hyp }, cout_ventes_ht: { valeur: cout, fiabilite: f } });',
    ': montant(par_reference.filter(p => p.marge.valeur !== null).reduce((s, p) => s + Math.round(p.marge.valeur), 0), f, hyp);']]],
  ['exclusion de marge sans effet sur la fiabilité', [["if (exc.nombre > 0) { f = pire(f, ESTIME); hyp.push('références sans prix exploitable exclues'); }", '']]],
  // A5
  ['couvert comparé localement à 100', [["if (statut === true) ids.push('couverts');", "if (c.v > 100) ids.push('couverts');"]]],
  ['statut du moteur ignoré', [["const statut = e.couverture && typeof e.couverture.achat_couvert_par_les_ventes === 'boolean'", 'const statut = false']]],
  ['rupture sans condition de vente', [['if (st.v !== null && st.v === 0 && ve.v !== null && ve.v > 0)', 'if (st.v === 0)']]],
  ['données à compléter oubliées', [["if (etats.indexOf(ND) >= 0) ids.push('donnees_a_completer');", '']]],
  ['seuil de filtre inventé', [["regle: 'Stock nul alors que des ventes ont été observées.' }", "regle: 'Stock nul alors que des ventes ont été observées.', seuil_jours: 7 }"]]],
  // A7
  ['délais variables confondus', [['if (distincts.length === 1) {', 'if (distincts.length >= 1) {']]],
  // Q2
  ['point de couverture lu sur la courbe', [['const jc = dc && dc.fiabilite !== ND ? dc.jour_de_couverture : null;', 'const jc = (projection.find(p => p.ca >= achat) || {}).j || null;']]],
  ['point de couverture décalé d\'un jour', [['? { j: jc, ca: achat,', '? { j: jc + 1, ca: achat,']]],
  ['projection présentée comme mesurée', [['const fj = j => (j === ec && ec > 0 ? v0.fiabilite : pire(ESTIME, v0.fiabilite));', 'const fj = j => v0.fiabilite;']]],
  ['réalisé et projection mêlés', [['const realise = ec > 0 ? jours.filter(j => j <= ec)', 'const realise = ec > 0 ? jours.filter(j => j <= horizon)']]],
  // Définitions
  ['libellé de définition divergent', [["id: 'solde_apres_compensation', domaine: 'Achats', libelle: LIBELLES_AGREGATS.solde_apres_compensation,", "id: 'solde_apres_compensation', domaine: 'Achats', libelle: 'Solde après compensation',"]]],
  ['définition chiffrée', [["sur les mêmes références. Ce n\\'est pas", "sur les mêmes références, sur 30 jours. Ce n\\'est pas"]]],
  ['définition qui parle de trésorerie', [["les excédents des unes compensent les insuffisances des autres.'", "les excédents des unes compensent les insuffisances des autres, en trésorerie.'"]]],
  ['définitions non exportées', [['VOCABULAIRE.definitions = DEFINITIONS_AGREGATS;', '']]],
];

const survivants = [];
MUTANTS.forEach(([nom, remplacements]) => {
  let src = SOURCE;
  remplacements.forEach(([avant, apres]) => {
    const n = src.split(avant).length - 1;
    assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    src = src.replace(avant, () => apres);
  });
  assert.notStrictEqual(src, SOURCE);
  let tues;
  try { tues = executer(charger(src)).length > 0; } catch (err) { tues = true; }
  if (!tues) survivants.push(nom); else console.log('  ok  mutant tué : ' + nom);
});
if (survivants.length) { console.error('Mutants survivants :\n' + survivants.join('\n')); process.exit(1); }

console.log('test_achats_pa2b_20261216 : ' + CAS.length + ' épreuves vertes, ' + PAGE_OK.length + ' vérifications de page, ' + MUTANTS.length + ' mutants tués');
