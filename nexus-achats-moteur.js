/* nexus-achats-moteur.js — PA-2 « Pilotage des achats » : moteur de calcul pur.
 *
 * Aucun DOM, aucun réseau, aucune base. Le module se charge sous Node (require) et comme script de page
 * (window.NexusAchatsMoteur), après nexus-mesure.js, nexus-campagne-stock.js et nexus-campagne-bilan.js.
 *
 * Doctrine :
 *  - tout est HORS TAXES ; le moteur ne lit que des champs *_ht et n'intègre jamais la TVA ;
 *  - une donnée absente n'est jamais 0 : le résultat est alors « non_disponible », avec un motif ;
 *  - chaque résultat porte { valeur, fiabilite ('mesure' | 'estime' | 'non_disponible'), hypotheses[] } ;
 *  - une simulation porte simulation: true ;
 *  - aucun seuil d'orientation, aucun score, aucune recommandation de retrait, aucune phrase d'explication :
 *    seulement des champs structurés et des codes de situation ;
 *  - les entrées ne sont jamais modifiées (copie profonde à l'entrée de chaque fonction publique).
 *
 * Arrondis :
 *  - montants : calcul en pleine précision, arrondi au centime une seule fois, à la fin (demi-centime
 *    arrondi en s'éloignant de zéro, après nettoyage du bruit flottant à 12 chiffres significatifs) ;
 *    chaque montant porte aussi `centimes` (entier) ;
 *  - prix unitaires jamais arrondis ;
 *  - seuil d'autofinancement et volume à marge égale : arrondi à l'unité SUPÉRIEURE ;
 *  - plafond théorique finançable : arrondi à l'unité INFÉRIEURE ;
 *  - articles fractionnables (fractionnable: true) : pas de 0,001 au lieu de l'unité ;
 *  - pourcentages et jours : 2 décimales ;
 *  - tolérance de comparaison des quantités : 1e-9.
 */
(function (global) {
  'use strict';

  const NODE = typeof require === 'function' && typeof module !== 'undefined';
  const M = NODE ? require('./nexus-mesure.js') : global.NexusMesure;
  const STOCK = NODE ? require('./nexus-campagne-stock.js') : global.NexusCampagneStock;
  const BILAN = NODE ? require('./nexus-campagne-bilan.js') : global.NexusCampagneBilan;

  const MESURE = 'mesure', ESTIME = 'estime', ND = 'non_disponible';
  const RANG = { mesure: 0, estime: 1, non_disponible: 2 };
  const EPS = 1e-9;
  const JOUR_MS = 86400000;
  const DELAI_FOURNISSEUR_SUPPOSE = 30;
  const FENETRE_COURTE = 30, FENETRE_TENDANCE = 120;

  const LIBELLES_SITUATION = {
    aucune_vente_observee: 'Aucune vente observée',
    disponibilite_a_verifier: 'Disponibilité à vérifier',
    rotation_non_mesurable: 'Rotation non mesurable',
    historique_insuffisant: 'Historique insuffisant',
  };
  const LIBELLES_STATUT = {
    couvert_avant_echeance: 'Échéance fournisseur couverte en projection',
    couvert_le_jour_de_l_echeance: 'Couvert le jour de l\'échéance',
    couverture_apres_echeance: 'Couverture prévue après l\'échéance',
    impossible_a_determiner: 'Impossible à déterminer',
  };
  const VOCABULAIRE = {
    couverture: 'couverture commerciale',
    besoin: 'besoin de financement commercial estimé',
    achat_couvert: 'achat couvert par les ventes',
    echeance_couverte: 'échéance fournisseur couverte en projection',
  };
  const METHODE_FIFO = 'FIFO analytique : le stock présent avant la livraison s\'écoule en premier ; '
    + 'seules les ventes au-delà sont attribuées à la commande';

  // ---------- outils ----------
  function copier(x) {
    if (Array.isArray(x)) return x.map(copier);
    if (x && typeof x === 'object') {
      const o = {};
      Object.keys(x).forEach(k => { o[k] = copier(x[k]); });
      return o;
    }
    return x;
  }
  function propre(x) { return Number(Number(x).toPrecision(12)); }
  function versCentimes(euros) {
    const s = euros < 0 ? -1 : 1;
    const c = s * Math.round(propre(Math.abs(euros) * 100));
    return c === 0 ? 0 : c;
  }
  function deuxDecimales(x) { return versCentimes(x) / 100; }
  function uniteSup(x, fractionnable) {
    return fractionnable ? Math.ceil(propre(x * 1000) - EPS) / 1000 : Math.ceil(x - EPS);
  }
  function uniteInf(x, fractionnable) {
    return fractionnable ? Math.floor(propre(x * 1000) + EPS) / 1000 : Math.floor(x + EPS);
  }
  function pire() {
    let f = MESURE;
    for (let i = 0; i < arguments.length; i++) {
      const g = arguments[i];
      if (g && RANG[g] > RANG[f]) f = g;
    }
    return f;
  }
  function uniques(liste) { return Array.from(new Set(liste.filter(Boolean))); }

  // Lit une entrée : nombre, chaîne numérique, ou { valeur, fiabilite, hypotheses } (résultat d'une autre fonction).
  function lire(x) {
    if (x && typeof x === 'object' && !Array.isArray(x)) {
      const fiab = x.fiabilite || MESURE;
      const v = fiab === ND ? null : M.valeurMesuree(x.valeur);
      return { v, fiabilite: v === null ? ND : fiab, hypotheses: (x.hypotheses || []).slice() };
    }
    const v = M.valeurMesuree(x);
    return { v, fiabilite: v === null ? ND : MESURE, hypotheses: [] };
  }

  function resultat(valeur, fiabilite, hypotheses, extra) {
    return Object.assign({ valeur, fiabilite, hypotheses: uniques(hypotheses || []) }, extra || {});
  }
  function montant(euros, fiabilite, hypotheses, extra) {
    const c = versCentimes(euros);
    return resultat(c / 100, fiabilite, hypotheses, Object.assign({ centimes: c }, extra || {}));
  }
  function nonDisponible(motif, hypotheses, extra) {
    return resultat(null, ND, hypotheses, Object.assign({ motif }, extra || {}));
  }
  function absents(entrees) {
    return Object.keys(entrees).filter(k => entrees[k].v === null);
  }
  function motifAbsence(nom) { return nom + '_absent'; }

  function jourIso(d) { return new Date(d).toISOString().slice(0, 10); }
  function lireDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const t = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    return Number.isFinite(t) && jourIso(t) === s ? t : null;
  }
  function ajouterJours(s, n) { return jourIso(lireDate(s) + n * JOUR_MS); }
  function ecartJours(a, b) { return Math.round((lireDate(b) - lireDate(a)) / JOUR_MS); }

  // Remise : { pct } ou { montant_ht } ; renvoie le prix net ou null si incohérente.
  function appliquerRemise(prix, remise) {
    if (!remise) return { prix, hyp: null };
    const pct = M.valeurMesuree(remise.pct);
    const mt = M.valeurMesuree(remise.montant_ht);
    let net;
    if (pct !== null) net = prix * (1 - pct / 100);
    else if (mt !== null) net = prix - mt;
    else return { prix: null, hyp: 'remise sans taux ni montant' };
    if (net < 0) return { prix: null, hyp: 'remise supérieure au prix' };
    return { prix: net, hyp: 'remise commerciale déduite du prix' };
  }

  // ---------- marges ----------
  function margeUnitaire(entree) {
    const e = copier(entree || {});
    const pa = lire(e.pa_ht), pv = lire(e.pv_ht);
    if (pa.v === null) return nonDisponible('prix_achat_absent');
    if (pv.v === null) return nonDisponible('prix_vente_absent');
    if (pa.v < 0) return nonDisponible('prix_achat_negatif');
    if (pv.v === 0) return nonDisponible('prix_vente_nul');
    if (pv.v < 0) return nonDisponible('prix_vente_negatif');
    const ra = appliquerRemise(pa.v, e.remise_achat), rv = appliquerRemise(pv.v, e.remise_vente);
    if (ra.prix === null) return nonDisponible('remise_achat_incoherente', [ra.hyp]);
    if (rv.prix === null) return nonDisponible('remise_vente_incoherente', [rv.hyp]);
    if (rv.prix === 0) return nonDisponible('prix_vente_nul', [rv.hyp]);
    const m = propre(rv.prix - ra.prix);
    const alertes = m < 0 ? [{ code: 'marge_negative' }] : [];
    return resultat(m, pire(pa.fiabilite, pv.fiabilite), [].concat(pa.hypotheses, pv.hypotheses, ra.hyp, rv.hyp),
      { pa_net_ht: propre(ra.prix), pv_net_ht: propre(rv.prix), alertes });
  }

  // Marge brute réalisée = CA HT − coût des marchandises vendues. Retours et avoirs : valeurs négatives admises.
  function margeRealisee(entree) {
    const e = copier(entree || {});
    const ca = lire(e.ca_ht), cout = lire(e.cout_ventes_ht);
    if (ca.v === null) return nonDisponible('ca_absent');
    if (cout.v === null) return nonDisponible('cout_ventes_absent');
    const m = ca.v - cout.v;
    return montant(m, pire(ca.fiabilite, cout.fiabilite), ca.hypotheses.concat(cout.hypotheses),
      { nature: 'realisee', alertes: versCentimes(m) < 0 ? [{ code: 'marge_negative' }] : [] });
  }

  // Taux de marge : marge / coût d'achat × 100.
  function tauxMarge(entree) {
    const e = copier(entree || {});
    const ca = lire(e.ca_ht), cout = lire(e.cout_ventes_ht);
    if (ca.v === null) return nonDisponible('ca_absent', [], { definition: 'marge_sur_cout_achat' });
    if (cout.v === null) return nonDisponible('cout_ventes_absent', [], { definition: 'marge_sur_cout_achat' });
    if (!(cout.v > 0)) return nonDisponible('cout_achat_non_positif', [], { definition: 'marge_sur_cout_achat' });
    return resultat(deuxDecimales((ca.v - cout.v) / cout.v * 100), pire(ca.fiabilite, cout.fiabilite),
      ca.hypotheses.concat(cout.hypotheses), { definition: 'marge_sur_cout_achat', unite: '%' });
  }

  // Taux de marque : marge / CA HT × 100.
  function tauxMarque(entree) {
    const e = copier(entree || {});
    const ca = lire(e.ca_ht), cout = lire(e.cout_ventes_ht);
    if (ca.v === null) return nonDisponible('ca_absent', [], { definition: 'marge_sur_ca_ht' });
    if (cout.v === null) return nonDisponible('cout_ventes_absent', [], { definition: 'marge_sur_ca_ht' });
    if (!(ca.v > 0)) return nonDisponible('ca_non_positif', [], { definition: 'marge_sur_ca_ht' });
    return resultat(deuxDecimales((ca.v - cout.v) / ca.v * 100), pire(ca.fiabilite, cout.fiabilite),
      ca.hypotheses.concat(cout.hypotheses), { definition: 'marge_sur_ca_ht', unite: '%' });
  }

  // ---------- ventes ----------
  // Agrégat : { quantite, jours, jours_disponibles? }.
  function ventesJournalieres(entree) {
    const e = copier(entree || {});
    const q = lire(e.quantite), j = lire(e.jours), jd = lire(e.jours_disponibles);
    let calendaire;
    if (q.v === null) calendaire = nonDisponible('ventes_absentes');
    else if (j.v === null || !(j.v > 0)) calendaire = nonDisponible('historique_insuffisant');
    else calendaire = resultat(q.v / j.v, pire(q.fiabilite, j.fiabilite), q.hypotheses, { base: 'calendaire', jours: j.v });
    let dispo;
    if (q.v === null) dispo = nonDisponible('ventes_absentes', [], { base: 'disponibilite' });
    else if (jd.v === null) dispo = nonDisponible('disponibilite_inconnue', [], { base: 'disponibilite' });
    else if (!(jd.v > 0)) dispo = nonDisponible('aucun_jour_disponible', [], { base: 'disponibilite' });
    else dispo = resultat(q.v / jd.v, pire(q.fiabilite, jd.fiabilite), q.hypotheses, { base: 'disponibilite', jours: jd.v });
    return { calendaire, disponibilite: dispo };
  }

  // Série journalière : { serie: [{ jour: 'AAAA-MM-JJ', quantite, disponible? }], date_reference }.
  // Un jour absent de la série est inconnu, jamais 0.
  function lecturesVentes(entree) {
    const e = copier(entree || {});
    const ref = lireDate(e.date_reference);
    if (ref === null) {
      const nd = nonDisponible('date_reference_absente');
      return { moyenne_30j: nd, tendance_120j: nd, moyenne_disponibilite_30j: nd };
    }
    const parJour = {};
    (e.serie || []).forEach(l => {
      const q = M.valeurMesuree(l && l.quantite);
      if (l && lireDate(l.jour) !== null && q !== null) parJour[l.jour] = { q, disponible: l.disponible };
    });
    function fenetre(n) {
      const jours = [];
      for (let i = n - 1; i >= 0; i--) jours.push(jourIso(ref - i * JOUR_MS));
      const connus = jours.filter(j => parJour[j]);
      return { n, connus, somme: connus.reduce((s, j) => s + parJour[j].q, 0) };
    }
    const f30 = fenetre(FENETRE_COURTE), f120 = fenetre(FENETRE_TENDANCE);
    let m30;
    if (f30.connus.length === 0) m30 = nonDisponible('historique_insuffisant', [], { situation: 'historique_insuffisant' });
    else if (f30.connus.length === FENETRE_COURTE) m30 = resultat(f30.somme / FENETRE_COURTE, MESURE, [], { jours: FENETRE_COURTE });
    else m30 = resultat(f30.somme / f30.connus.length, ESTIME,
      [f30.connus.length + ' jours connus sur ' + FENETRE_COURTE + ' : moyenne sur les jours connus'], { jours: f30.connus.length });
    const t120 = f120.connus.length === FENETRE_TENDANCE
      ? resultat(f120.somme / FENETRE_TENDANCE, MESURE, [], { jours: FENETRE_TENDANCE, lecture: 'tendance' })
      : nonDisponible('historique_insuffisant', [f120.connus.length + ' jours connus sur ' + FENETRE_TENDANCE],
        { situation: 'historique_insuffisant', lecture: 'tendance' });
    let md;
    if (f30.connus.length === 0) md = nonDisponible('historique_insuffisant');
    else if (f30.connus.some(j => typeof parJour[j].disponible !== 'boolean')) md = nonDisponible('disponibilite_inconnue');
    else {
      const dispo = f30.connus.filter(j => parJour[j].disponible);
      if (dispo.length === 0) md = nonDisponible('aucun_jour_disponible');
      else md = resultat(dispo.reduce((s, j) => s + parJour[j].q, 0) / dispo.length,
        f30.connus.length === FENETRE_COURTE ? MESURE : ESTIME,
        f30.connus.length === FENETRE_COURTE ? [] : [f30.connus.length + ' jours connus sur ' + FENETRE_COURTE],
        { jours_disponibles: dispo.length });
    }
    return { moyenne_30j: m30, tendance_120j: t120, moyenne_disponibilite_30j: md };
  }

  // ---------- stock ----------
  // Couverture de stock (jours) = stock / ventes journalières. Ventes nulles : situation explicite, jamais l'infini ni 0.
  function couvertureStock(entree) {
    const e = copier(entree || {});
    const s = lire(e.stock), v = lire(e.ventes_journalieres);
    const h = lire(e.historique_jours);
    if (s.v === null) return nonDisponible('stock_absent');
    if (s.v < 0) return nonDisponible('stock_negatif');
    if (v.v === null) return nonDisponible('historique_insuffisant', v.hypotheses,
      { situation: 'historique_insuffisant', libelle: LIBELLES_SITUATION.historique_insuffisant });
    if (v.v < 0) return nonDisponible('ventes_negatives');
    if (v.v === 0) {
      let situation;
      if (s.v === 0) situation = 'rotation_non_mesurable';
      else if (h.v !== null && h.v < FENETRE_COURTE) situation = 'historique_insuffisant';
      else if (e.disponibilite_connue !== true) situation = 'disponibilite_a_verifier';
      else situation = 'aucune_vente_observee';
      return nonDisponible(situation, [], { situation, libelle: LIBELLES_SITUATION[situation] });
    }
    return resultat(deuxDecimales(s.v / v.v), pire(s.fiabilite, v.fiabilite), s.hypotheses.concat(v.hypotheses),
      { unite: 'jours', terme: VOCABULAIRE.couverture });
  }

  function valeurStock(entree) {
    const e = copier(entree || {});
    const s = lire(e.stock), pa = lire(e.pa_ht);
    if (s.v === null) return nonDisponible('stock_absent');
    if (pa.v === null) return nonDisponible('prix_achat_absent');
    if (s.v < 0) return nonDisponible('stock_negatif');
    return montant(s.v * pa.v, pire(s.fiabilite, pa.fiabilite), s.hypotheses.concat(pa.hypotheses));
  }

  // Marge potentielle du stock restant : jamais additionnable à la marge réalisée.
  function margePotentielle(entree) {
    const e = copier(entree || {});
    const s = lire(e.stock);
    const mu = margeUnitaire(e);
    const extra = { nature: 'potentielle', additionnable_a_realisee: false };
    if (s.v === null) return nonDisponible('stock_absent', [], extra);
    if (s.v < 0) return nonDisponible('stock_negatif', [], extra);
    if (mu.fiabilite === ND) return nonDisponible(mu.motif, mu.hypotheses, extra);
    return montant(s.v * mu.valeur, pire(ESTIME, s.fiabilite, mu.fiabilite),
      [].concat(s.hypotheses, mu.hypotheses, 'stock vendu au prix de vente actuel'),
      Object.assign(extra, { alertes: mu.alertes }));
  }

  // ---------- commande ----------
  // { quantite, pa_ht, conditionnement?, fractionnable? } ou { lignes: [{ quantite, pa_ht }] } (quantités négatives = retours/avoirs).
  function montantCommande(entree) {
    const e = copier(entree || {});
    if (Array.isArray(e.lignes)) {
      let total = 0, fiab = MESURE, hyp = [], qte = 0;
      for (let i = 0; i < e.lignes.length; i++) {
        const q = lire(e.lignes[i].quantite), pa = lire(e.lignes[i].pa_ht);
        if (q.v === null) return nonDisponible('quantite_absente', [], { ligne: i });
        if (pa.v === null) return nonDisponible('prix_achat_absent', [], { ligne: i });
        total += q.v * pa.v; qte += q.v;
        fiab = pire(fiab, q.fiabilite, pa.fiabilite); hyp = hyp.concat(q.hypotheses, pa.hypotheses);
        if (q.v < 0) hyp.push('retour ou avoir déduit');
      }
      return montant(total, fiab, hyp, { quantite_commandee: propre(qte) });
    }
    const q = lire(e.quantite), pa = lire(e.pa_ht);
    if (q.v === null) return nonDisponible('quantite_absente');
    if (pa.v === null) return nonDisponible('prix_achat_absent');
    if (q.v < 0) return nonDisponible('quantite_negative');
    if (pa.v < 0) return nonDisponible('prix_achat_negatif');
    let quantite = e.fractionnable ? uniteSup(q.v, true) : q.v, fiab = pire(q.fiabilite, pa.fiabilite);
    const hyp = q.hypotheses.concat(pa.hypotheses);
    if (e.conditionnement) {
      const r = STOCK.arrondirAchat(q.v, e.conditionnement);
      quantite = r.unites;
      if (r.mention) { fiab = pire(fiab, ESTIME); hyp.push(r.mention); }
      else if (r.cartons !== null && quantite !== q.v) hyp.push('quantité arrondie au conditionnement imposé');
    } else if (!e.fractionnable && quantite !== Math.round(quantite)) {
      return nonDisponible('quantite_fractionnee_non_autorisee');
    }
    return montant(quantite * pa.v, fiab, hyp, { quantite_commandee: quantite });
  }

  // Seuil d'autofinancement = montant HT / PV HT, arrondi à l'unité supérieure.
  function seuilAutofinancement(entree) {
    const e = copier(entree || {});
    const m = lire(e.montant_ht), pv = lire(e.pv_ht);
    if (m.v === null) return nonDisponible('montant_absent');
    if (pv.v === null) return nonDisponible('prix_vente_absent');
    if (pv.v === 0) return nonDisponible('prix_vente_nul');
    if (pv.v < 0) return nonDisponible('prix_vente_negatif');
    if (!(m.v > 0)) return nonDisponible('montant_non_positif');
    return resultat(uniteSup(m.v / pv.v, !!e.fractionnable), pire(m.fiabilite, pv.fiabilite),
      m.hypotheses.concat(pv.hypotheses), { unite: e.fractionnable ? 'quantite' : 'unites', arrondi: 'superieur' });
  }

  // Taux d'autofinancement = CA HT attribuable / montant × 100, NON plafonné.
  function tauxAutofinancement(entree) {
    const e = copier(entree || {});
    const ca = lire(e.ca_attribuable_ht), m = lire(e.montant_ht);
    if (ca.v === null) return nonDisponible('ca_attribuable_absent');
    if (m.v === null) return nonDisponible('montant_absent');
    if (!(m.v > 0)) return nonDisponible('montant_non_positif');
    const t = deuxDecimales(ca.v / m.v * 100);
    return resultat(t, pire(ca.fiabilite, m.fiabilite), ca.hypotheses.concat(m.hypotheses),
      { unite: '%', achat_couvert_par_les_ventes: t >= 100, terme: VOCABULAIRE.achat_couvert });
  }

  // Besoin de financement commercial estimé = max(0, montant − CA attribuable).
  function besoinResiduel(entree) {
    const e = copier(entree || {});
    const ca = lire(e.ca_attribuable_ht), m = lire(e.montant_ht);
    if (ca.v === null) return nonDisponible('ca_attribuable_absent');
    if (m.v === null) return nonDisponible('montant_absent');
    return montant(Math.max(0, m.v - ca.v), pire(ca.fiabilite, m.fiabilite), ca.hypotheses.concat(m.hypotheses),
      { terme: VOCABULAIRE.besoin });
  }

  // Échéance fournisseur = date de la commande (ou de la facture) + délai. Délai inconnu : 30 jours SUPPOSÉS, en hypothèse.
  function echeanceFournisseur(entree) {
    const e = copier(entree || {});
    if (lireDate(e.date_depart) === null) return nonDisponible('date_depart_absente');
    const d = lire(e.delai_jours);
    if (d.v === null) {
      return resultat(ajouterJours(e.date_depart, DELAI_FOURNISSEUR_SUPPOSE), ESTIME,
        ['délai fournisseur inconnu : ' + DELAI_FOURNISSEUR_SUPPOSE + ' jours supposés'],
        { delai_jours: DELAI_FOURNISSEUR_SUPPOSE, delai_suppose: true });
    }
    if (d.v < 0 || d.v !== Math.round(d.v)) return nonDisponible('delai_incoherent');
    return resultat(ajouterJours(e.date_depart, d.v), d.fiabilite, d.hypotheses, { delai_jours: d.v, delai_suppose: false });
  }

  // Délai d'autofinancement (projection) = (stock initial + seuil) / ventes journalières.
  // Règle d'arrondi : jours exacts à 2 décimales ; jour_de_couverture = arrondi SUPÉRIEUR (le seuil est atteint
  // au cours de ce jour) ; date_couverture = date_origine + jour_de_couverture jours.
  function delaiAutofinancement(entree) {
    const e = copier(entree || {});
    const s = lire(e.seuil), v = lire(e.ventes_journalieres), si = lire(e.stock_initial);
    if (s.v === null) return nonDisponible('seuil_absent', s.hypotheses, { projection: true });
    if (si.v === null) return nonDisponible('stock_initial_absent', [], { projection: true });
    if (si.v < 0) return nonDisponible('stock_initial_negatif', [], { projection: true });
    if (v.v === null) return nonDisponible('historique_insuffisant', v.hypotheses,
      { situation: 'historique_insuffisant', projection: true });
    if (!(v.v > 0)) return nonDisponible('rotation_non_mesurable', [],
      { situation: v.v === 0 ? 'aucune_vente_observee' : 'rotation_non_mesurable', projection: true });
    const unites = si.v + s.v;
    const exacts = unites / v.v;
    const jour = Math.ceil(exacts - EPS);
    const hyp = [].concat(s.hypotheses, v.hypotheses, 'ventes journalières constantes sur la période');
    if (si.v > 0) hyp.push(METHODE_FIFO);
    const extra = { unite: 'jours', jours_exacts: exacts, jour_de_couverture: jour, projection: true,
      unites_a_ecouler: unites, methode: si.v > 0 ? 'fifo_stock_initial_d_abord' : 'sans_stock_initial' };
    if (lireDate(e.date_origine) !== null) extra.date_couverture = ajouterJours(e.date_origine, jour);
    return resultat(deuxDecimales(exacts), ESTIME, hyp, extra);
  }

  // Date réelle de couverture cumulée, depuis la série journalière (préférée quand l'historique existe).
  // Les jours suivent date_origine ; un jour manquant interrompt la mesure.
  function couvertureReelle(entree) {
    const e = copier(entree || {});
    const s = lire(e.seuil), si = lire(e.stock_initial);
    if (s.v === null) return nonDisponible('seuil_absent');
    if (si.v === null) return nonDisponible('stock_initial_absent');
    if (lireDate(e.date_origine) === null) return nonDisponible('date_origine_absente');
    const parJour = {};
    (e.serie || []).forEach(l => {
      const q = M.valeurMesuree(l && l.quantite);
      if (l && lireDate(l.jour) !== null && q !== null) parJour[l.jour] = q;
    });
    const derniers = Object.keys(parJour).sort();
    if (!derniers.length) return nonDisponible('historique_insuffisant', [], { situation: 'historique_insuffisant' });
    let cumul = 0;
    for (let n = 1; ; n++) {
      const j = ajouterJours(e.date_origine, n);
      if (j > derniers[derniers.length - 1]) {
        return nonDisponible('seuil_non_atteint', [], { unites_attribuees: Math.max(0, cumul - si.v), jusqu_au: derniers[derniers.length - 1] });
      }
      if (!(j in parJour)) return nonDisponible('historique_incomplet', [], { jour_manquant: j });
      cumul += parJour[j];
      if (cumul - si.v >= s.v - EPS) {
        return resultat(n, si.v > 0 ? ESTIME : MESURE, si.v > 0 ? [METHODE_FIFO] : [],
          { unite: 'jours', jour_de_couverture: n, date_couverture: j, projection: false,
            methode: si.v > 0 ? 'fifo_stock_initial_d_abord' : 'sans_stock_initial' });
      }
    }
  }

  // Avance ou retard = échéance − date de couverture (jours).
  function avanceRetard(entree) {
    const e = copier(entree || {});
    const c = e.couverture || {};
    const dc = c.date_couverture || e.date_couverture;
    const projection = c.projection !== false;
    const ech = e.echeance && typeof e.echeance === 'object' ? e.echeance : { valeur: e.date_echeance };
    if (lireDate(dc) === null || lireDate(ech.valeur) === null || c.fiabilite === ND || ech.fiabilite === ND) {
      return nonDisponible('impossible_a_determiner', [].concat(c.hypotheses || [], ech.hypotheses || []),
        { statut: 'impossible_a_determiner', libelle: LIBELLES_STATUT.impossible_a_determiner, projection });
    }
    const ecart = ecartJours(dc, ech.valeur);
    let statut = 'couvert_le_jour_de_l_echeance';
    if (ecart > 0) statut = 'couvert_avant_echeance';
    else if (ecart < 0) statut = 'couverture_apres_echeance';
    return resultat(ecart, pire(projection ? ESTIME : MESURE, c.fiabilite, ech.fiabilite),
      [].concat(c.hypotheses || [], ech.hypotheses || []),
      { statut, libelle: (statut === 'couvert_avant_echeance' && !projection) ? 'Échéance fournisseur couverte' : LIBELLES_STATUT[statut],
        jours: Math.abs(ecart), projection, unite: 'jours' });
  }

  // Stock résiduel = quantité reçue − ventes attribuables − autres sorties.
  function stockResiduel(entree) {
    const e = copier(entree || {});
    const r = lire(e.quantite_recue), v = lire(e.ventes_attribuables), a = lire(e.autres_sorties);
    if (r.v === null) return nonDisponible('quantite_recue_absente');
    if (v.v === null) return nonDisponible('ventes_attribuables_absentes');
    const hyp = r.hypotheses.concat(v.hypotheses);
    let fiab = pire(r.fiabilite, v.fiabilite), autres = 0;
    if (a.v === null) { fiab = pire(fiab, ESTIME); hyp.push('autres sorties non renseignées : stock résiduel majorant'); }
    else { autres = a.v; fiab = pire(fiab, a.fiabilite); }
    const reste = propre(r.v - v.v - autres);
    if (reste < -EPS) return nonDisponible('stock_residuel_negatif', hyp);
    return resultat(Math.max(0, reste), fiab, hyp, { unite: 'unites' });
  }

  function valeurResiduelle(entree) {
    return valeurStock(entree);
  }

  // Plafond théorique finançable = ventes prévisionnelles (au-delà du stock initial) × PV / PA, arrondi INFÉRIEUR.
  // Présenté séparément de toute quantité recommandée.
  function plafondFinancable(entree) {
    const e = copier(entree || {});
    const v = lire(e.ventes_previsionnelles), pv = lire(e.pv_ht), pa = lire(e.pa_ht), si = lire(e.stock_initial);
    const extra = { simulation: true, nature: 'plafond_theorique', distinct_de_la_quantite_recommandee: true };
    if (v.v === null) return nonDisponible('ventes_previsionnelles_absentes', [], extra);
    if (pv.v === null) return nonDisponible('prix_vente_absent', [], extra);
    if (pv.v === 0) return nonDisponible('prix_vente_nul', [], extra);
    if (pa.v === null) return nonDisponible('prix_achat_absent', [], extra);
    if (!(pa.v > 0)) return nonDisponible('prix_achat_non_positif', [], extra);
    if (si.v === null) return nonDisponible('stock_initial_absent', [], extra);
    const disponibles = Math.max(0, v.v - si.v);
    const hyp = [].concat(v.hypotheses, 'ventes prévisionnelles fournies en hypothèse');
    if (si.v > 0) hyp.push('stock initial écoulé avant la commande');
    return resultat(uniteInf(disponibles * pv.v / pa.v, !!e.fractionnable), ESTIME, hyp,
      Object.assign(extra, { arrondi: 'inferieur', ventes_attribuables: disponibles }));
  }

  // Baisse de prix à marge égale : volume = marge brute totale de référence / nouvelle marge unitaire, arrondi SUPÉRIEUR.
  // Aucune hausse des ventes n'est supposée ; une variation n'entre qu'en hypothèse d'entrée.
  function volumeMargeEgale(entree) {
    const e = copier(entree || {});
    const extra = { simulation: true };
    const pa = lire(e.pa_ht), npv = lire(e.nouveau_pv_ht);
    let ref = lire(e.marge_reference_totale_ht);
    const vr = lire(e.volume_reference);
    if (ref.v === null && vr.v !== null) {
      const mu = margeUnitaire({ pa_ht: e.pa_ht, pv_ht: e.pv_ht });
      if (mu.fiabilite !== ND) ref = { v: mu.valeur * vr.v, fiabilite: pire(mu.fiabilite, vr.fiabilite), hypotheses: [] };
    }
    if (ref.v === null) return nonDisponible('marge_reference_absente', [], extra);
    if (pa.v === null) return nonDisponible('prix_achat_absent', [], extra);
    if (npv.v === null) return nonDisponible('nouveau_prix_vente_absent', [], extra);
    if (npv.v === 0) return nonDisponible('prix_vente_nul', [], extra);
    const nm = propre(npv.v - pa.v);
    if (!(nm > 0)) return nonDisponible('nouvelle_marge_unitaire_non_positive', [], Object.assign(extra, { nouvelle_marge_unitaire: nm }));
    if (!(ref.v > 0)) return nonDisponible('marge_reference_non_positive', [], extra);
    const volume = uniteSup(ref.v / nm, !!e.fractionnable);
    const hyp = [].concat(ref.hypotheses, 'marge brute totale de référence conservée');
    const out = { nouvelle_marge_unitaire: nm, arrondi: 'superieur' };
    const varp = lire(e.variation_ventes_pct);
    if (varp.v === null) hyp.push('aucune hausse des ventes supposée');
    else if (vr.v !== null) {
      hyp.push('variation des ventes en hypothèse d\'entrée : ' + varp.v + ' %');
      out.volume_projete = propre(vr.v * (1 + varp.v / 100));
      out.volume_projete_suffit = out.volume_projete >= volume - EPS;
    }
    return resultat(volume, pire(ESTIME, ref.fiabilite), hyp, Object.assign(extra, out));
  }

  // ---------- composite ----------
  // Analyse d'une commande. Ventes : `ventes_observees` (réalisées, mesure) OU `ventes_previsionnelles` (simulation)
  // sur `jours_periode`. Le stock initial s'écoule en premier (FIFO, via NexusCampagneBilan.imputerFifo).
  function analyserCommande(entree) {
    const e = copier(entree || {});
    const observe = e.ventes_observees !== undefined;
    const ventes = lire(observe ? e.ventes_observees : e.ventes_previsionnelles);
    const si = lire(e.stock_initial);
    const simulation = !observe;
    const base = simulation ? ESTIME : MESURE;
    const hypBase = simulation ? ['simulation : ventes prévisionnelles fournies en hypothèse'] : [];

    const cmd = montantCommande({ quantite: e.quantite, pa_ht: e.pa_ht, conditionnement: e.conditionnement, fractionnable: e.fractionnable });
    const out = { simulation, montant_commande: cmd };
    const pv = lire(e.pv_ht), pa = lire(e.pa_ht);
    const nd = motif => nonDisponible(motif, hypBase, simulation ? { simulation } : {});
    let motif = null;
    if (cmd.fiabilite === ND) motif = cmd.motif;
    else if (ventes.v === null) motif = observe ? 'ventes_absentes' : 'ventes_previsionnelles_absentes';
    else if (ventes.v < 0) motif = 'ventes_negatives';
    else if (si.v === null) motif = 'stock_initial_absent';
    else if (si.v < 0) motif = 'stock_initial_negatif';
    else if (pv.v === null) motif = 'prix_vente_absent';
    else if (pv.v === 0) motif = 'prix_vente_nul';

    const q = cmd.quantite_commandee;
    let unitesAttribuees = null, fifo = null;
    if (!motif) {
      fifo = BILAN.imputerFifo({
        stockDepart: { unites: si.v, pmp: e.pmp_stock_initial_ht === undefined ? null : e.pmp_stock_initial_ht },
        livraisons: [{ unites: q, pa_ht_facture: pa.v, date_livraison: e.date_livraison || null }],
        unitesVendues: ventes.v,
      });
      unitesAttribuees = fifo.consommes.filter(c => c.origine === 'livraison').reduce((s, c) => s + c.unites, 0);
    }
    const fiab = pire(base, cmd.fiabilite, ventes.fiabilite, pv.fiabilite, si.v > 0 ? ESTIME : MESURE);
    const hyp = [].concat(hypBase, cmd.hypotheses, ventes.hypotheses, si.v > 0 ? [METHODE_FIFO] : []);
    if (fifo && fifo.excedent_unites > 0) hyp.push('ventes supérieures au stock disponible : excédent non attribué');

    out.ventes_attribuees = motif ? nd(motif) : resultat(unitesAttribuees, fiab, hyp, { unite: 'unites' });
    out.ca_attribuable = motif ? nd(motif) : montant(unitesAttribuees * pv.v, fiab, hyp);
    out.cout_ventes_attribuees = motif ? nd(motif) : montant(unitesAttribuees * pa.v, fiab, hyp);
    out.marge_realisee = motif ? nd(motif) : Object.assign(margeRealisee({
      ca_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp },
      cout_ventes_ht: { valeur: unitesAttribuees * pa.v, fiabilite: fiab, hypotheses: hyp },
    }), simulation ? { nature: 'projetee' } : {});
    out.taux_autofinancement = motif ? nd(motif)
      : tauxAutofinancement({ ca_attribuable_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp }, montant_ht: cmd });
    out.besoin_financement = motif ? nd(motif)
      : besoinResiduel({ ca_attribuable_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp }, montant_ht: cmd });
    out.stock_residuel = motif ? nd(motif)
      : stockResiduel({ quantite_recue: q, ventes_attribuables: { valeur: unitesAttribuees, fiabilite: fiab, hypotheses: hyp },
        autres_sorties: e.autres_sorties === undefined ? 0 : e.autres_sorties });
    out.valeur_residuelle = out.stock_residuel.fiabilite === ND ? nd(out.stock_residuel.motif)
      : valeurResiduelle({ stock: out.stock_residuel, pa_ht: e.pa_ht });
    out.marge_potentielle = out.stock_residuel.fiabilite === ND ? nd(out.stock_residuel.motif)
      : margePotentielle({ stock: out.stock_residuel, pa_ht: e.pa_ht, pv_ht: e.pv_ht });
    out.seuil_autofinancement = seuilAutofinancement({ montant_ht: cmd, pv_ht: e.pv_ht, fractionnable: e.fractionnable });

    const j = lire(e.jours_periode);
    const vj = (ventes.v === null || j.v === null || !(j.v > 0)) ? { valeur: null, fiabilite: ND }
      : { valeur: ventes.v / j.v, fiabilite: pire(ESTIME, ventes.fiabilite), hypotheses: ventes.hypotheses };
    out.delai_autofinancement = delaiAutofinancement({ seuil: out.seuil_autofinancement, ventes_journalieres: vj,
      stock_initial: e.stock_initial, date_origine: e.date_livraison });
    if (e.date_livraison !== undefined) {
      out.echeance_fournisseur = echeanceFournisseur({ date_depart: e.date_livraison, delai_jours: e.delai_fournisseur_jours });
      out.avance_retard = avanceRetard({ couverture: out.delai_autofinancement, echeance: out.echeance_fournisseur });
    }
    out.plafond_financable = plafondFinancable({ ventes_previsionnelles: ventes.v === null ? null : ventes.v,
      pv_ht: e.pv_ht, pa_ht: e.pa_ht, stock_initial: e.stock_initial, fractionnable: e.fractionnable });
    return out;
  }

  // Compare plusieurs quantités sur la même base ; les écarts se lisent par différence de centimes.
  function comparerScenarios(base, quantites) {
    const b = copier(base || {});
    const champs = ['montant_commande', 'ca_attribuable', 'marge_realisee', 'besoin_financement', 'valeur_residuelle'];
    let precedent = null;
    return (quantites || []).map(q => {
      const r = analyserCommande(Object.assign(copier(b), { quantite: q }));
      const ecarts = {};
      if (precedent) {
        champs.forEach(c => {
          const a = precedent[c], n = r[c];
          ecarts[c] = (a && n && Number.isInteger(a.centimes) && Number.isInteger(n.centimes))
            ? montant((n.centimes - a.centimes) / 100, pire(a.fiabilite, n.fiabilite), [])
            : nonDisponible('ecart_non_calculable');
        });
      }
      precedent = r;
      return { quantite: q, simulation: r.simulation, resultat: r, ecart_precedent: Object.keys(ecarts).length ? ecarts : null };
    });
  }

  const api = {
    VOCABULAIRE, LIBELLES_SITUATION, LIBELLES_STATUT, METHODE_FIFO, DELAI_FOURNISSEUR_SUPPOSE,
    versCentimes, uniteSup, uniteInf,
    margeUnitaire, margeRealisee, tauxMarge, tauxMarque,
    ventesJournalieres, lecturesVentes,
    couvertureStock, valeurStock, margePotentielle,
    montantCommande, seuilAutofinancement, tauxAutofinancement, besoinResiduel,
    echeanceFournisseur, delaiAutofinancement, couvertureReelle, avanceRetard,
    stockResiduel, valeurResiduelle, plafondFinancable, volumeMargeEgale,
    analyserCommande, comparerScenarios,
  };
  global.NexusAchatsMoteur = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
