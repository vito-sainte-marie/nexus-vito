/* nexus-achats-moteur.js : PA-2 « Pilotage des achats », moteur de calcul pur.
 *
 * Aucun DOM, aucun réseau, aucune base. Le module se charge sous Node (require) et comme script de page
 * (window.NexusAchatsMoteur), après nexus-mesure.js, nexus-campagne-stock.js et nexus-campagne-bilan.js.
 *
 * Doctrine :
 *  - tout est HORS TAXES ; le moteur ne lit que des champs *_ht et n'intègre jamais la TVA ;
 *  - une donnée absente n'est jamais 0 : le résultat est alors « non_disponible » ;
 *  - chaque résultat porte { valeur, fiabilite, hypotheses[] }, avec quatre états : 'mesure', 'estime',
 *    'simule', 'non_disponible' (libellés dans LIBELLES_ETATS) ;
 *  - toute valeur qui dépend d'une saisie du simulateur ou d'une quantité de scénario est 'simule',
 *    et l'analyse porte alors simulation: true ;
 *  - un nombre nu est une mesure ; l'appelant qualifie ses entrées. Le moteur ne devine pas d'où vient
 *    une valeur : un nombre ou une chaîne numérique est lu comme 'mesure'. Pour qu'une saisie du simulateur
 *    soit Simulé, l'appelant transmet un objet { valeur, fiabilite: 'simule', hypotheses } :
 *      echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: 45 })
 *        -> fiabilite 'mesure'
 *      echeanceFournisseur({ date_depart: '2026-01-01', delai_jours: { valeur: 45, fiabilite: 'simule' } })
 *        -> fiabilite 'simule'
 *    Même règle pour delai_fournisseur_jours dans analyserCommande et pour toute autre entrée ;
 *  - chaque non_disponible porte un motif et une explication lisible (LIBELLES_MOTIFS) : ce qui manque
 *    et comment l'obtenir ;
 *  - attribution des ventes : attribution économique FIFO (stock antérieur d'abord, puis livraisons dans
 *    l'ordre chronologique), par NexusCampagneBilan.imputerFifo ; c'est une convention de calcul ;
 *  - aucun seuil d'orientation, aucun score, aucune recommandation de retrait ;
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

  const MESURE = 'mesure', ESTIME = 'estime', SIMULE = 'simule', ND = 'non_disponible';
  const RANG = { mesure: 0, estime: 1, simule: 2, non_disponible: 3 };
  const ETATS = [MESURE, ESTIME, SIMULE, ND];
  const LIBELLES_ETATS = { mesure: 'Mesuré', estime: 'Estimé', simule: 'Simulé', non_disponible: 'Non disponible' };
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
  // Libellés des agrégats de la vue d'ensemble (PA-2b). La page les lit ici, jamais dans une chaîne locale.
  const LIBELLES_AGREGATS = {
    couverture_globale: 'Couverture des achats par les ventes HT',
    besoin_cumule: 'Besoin cumulé à couvrir',
    solde_apres_compensation: 'Solde commercial après compensation',
    autonomie_globale: 'Autonomie du stock',
    marge_brute: 'Marge brute HT hors services',
  };
  // Définitions des agrégats, au format d'entrée du futur référentiel (fiche #633, section 3) pour être reprises
  // telles quelles par le lot R5. Aucun nombre dans un texte. revision et valideePar : un texte ne change pas
  // sans nouvelle référence ; valideePar null signale un texte proposé, pas encore validé par le gérant.
  const DEFINITIONS_AGREGATS = Object.freeze({
    besoin_cumule: Object.freeze({
      id: 'besoin_cumule', domaine: 'Achats', libelle: LIBELLES_AGREGATS.besoin_cumule,
      definition: 'Somme des montants restant à couvrir, référence par référence, avant compensation par les excédents des autres.',
      moteur: Object.freeze([Object.freeze({ fichier: 'nexus-achats-moteur.js', fonction: 'agregerCommandes', role: 'règle appliquée' })]),
      revision: 1, valideePar: '409#7768930257', fait: 'besoin_cumule_sans_compensation',
    }),
    solde_apres_compensation: Object.freeze({
      id: 'solde_apres_compensation', domaine: 'Achats', libelle: LIBELLES_AGREGATS.solde_apres_compensation,
      definition: 'Ventes attribuables moins montant des achats, sur l\'ensemble des références : les excédents des unes compensent les insuffisances des autres.',
      moteur: Object.freeze([Object.freeze({ fichier: 'nexus-achats-moteur.js', fonction: 'agregerCommandes', role: 'règle appliquée' })]),
      revision: 1, valideePar: null, fait: 'solde_signe_apres_compensation',
    }),
    autonomie_globale: Object.freeze({
      id: 'autonomie_globale', domaine: 'Achats', libelle: LIBELLES_AGREGATS.autonomie_globale,
      definition: 'Valeur du stock au coût d\'achat divisée par le coût d\'achat des ventes d\'une journée, sur les mêmes références. Ce n\'est pas une moyenne des autonomies de chaque référence.',
      moteur: Object.freeze([Object.freeze({ fichier: 'nexus-achats-moteur.js', fonction: 'autonomieGlobale', role: 'règle appliquée' })]),
      revision: 1, valideePar: null, fait: 'autonomie_rapport_des_sommes',
    }),
    // Même calcul que margesPeriode, inchangé : seul le libellé dit qu'il ne s'agit pas de la marge de Produits.
    marge_brute: Object.freeze({
      id: 'marge_brute', domaine: 'Achats', libelle: LIBELLES_AGREGATS.marge_brute,
      definition: 'Prix de vente HT moins prix moyen pondéré d\'achat, multiplié par les quantités vendues, services exclus. Elle diffère de la marge brute de la page Produits, qui compte aussi les services.',
      moteur: Object.freeze([Object.freeze({ fichier: 'nexus-achats-moteur.js', fonction: 'margesPeriode', role: 'règle appliquée' })]),
      revision: 1, valideePar: null, fait: 'marge_brute_hors_services',
    }),
  });
  VOCABULAIRE.definitions = DEFINITIONS_AGREGATS;
  // Règle unique « achat couvert par les ventes » : couverture d'au moins 100 %. La page ne compare jamais
  // un pourcentage à ce seuil, elle lit achat_couvert_par_les_ventes.
  const SEUIL_COUVERTURE = 100;
  function estCouvert(t) { return t >= SEUIL_COUVERTURE; }
  const LIBELLE_METHODE_FIFO = 'attribution économique FIFO';
  const METHODE_FIFO = LIBELLE_METHODE_FIFO + " : les ventes sont attribuées d'abord au stock antérieur, puis aux "
    + "livraisons successives dans l'ordre chronologique ; c'est une convention de calcul, elle ne décrit pas "
    + "quel produit a quitté le rayon";

  // Motifs de « non disponible » : ce qui manque, et comment l'obtenir. Chaque motif émis doit figurer ici.
  const LIBELLES_MOTIFS = {
    prix_achat_absent: "Le prix d'achat hors taxes manque. Saisissez-le depuis la facture ou le tarif du fournisseur.",
    prix_vente_absent: "Le prix de vente hors taxes manque. Saisissez le prix de vente en rayon, hors taxes.",
    prix_achat_negatif: "Le prix d'achat est négatif. Corrigez la saisie d'après la facture.",
    prix_vente_nul: "Le prix de vente est à zéro : aucune marge ni aucun délai ne peut se calculer. Saisissez le prix de vente réel.",
    prix_vente_negatif: "Le prix de vente est négatif. Corrigez la saisie.",
    remise_achat_incoherente: "La remise d'achat n'a ni taux ni montant, ou dépasse le prix d'achat. Vérifiez-la sur la facture.",
    remise_vente_incoherente: "La remise de vente n'a ni taux ni montant, ou dépasse le prix de vente. Vérifiez la remise saisie.",
    ca_absent: "Le chiffre d'affaires hors taxes manque. Il se lit dans les ventes de caisse de la période.",
    cout_ventes_absent: "Le coût d'achat des produits vendus manque. Il faut le prix d'achat et les quantités vendues.",
    cout_achat_non_positif: "Le coût d'achat des ventes est nul ou négatif, le taux de marge ne peut pas se calculer. Vérifiez le prix d'achat et les quantités.",
    ca_non_positif: "Le chiffre d'affaires est nul ou négatif, le taux de marque ne peut pas se calculer. Vérifiez les ventes de la période.",
    ventes_absentes: "Les ventes de la période manquent. Importez les ventes de caisse de cet article.",
    historique_insuffisant: "Il n'y a pas assez de jours de ventes connus pour calculer une moyenne. Importez les ventes de caisse de la période et indiquez son nombre de jours.",
    disponibilite_inconnue: "On ne sait pas quels jours l'article était en rayon. Indiquez les jours de rupture, ou lisez la moyenne calendaire.",
    aucun_jour_disponible: "L'article n'a été en rayon aucun jour de la période : la moyenne sur les jours de présence ne peut pas se calculer.",
    date_reference_absente: "La date de référence du calcul manque : le jour jusqu'auquel lire les ventes, ou le jour de la livraison. Indiquez-la.",
    stock_absent: "Le stock manque. Faites un relevé de stock de l'article.",
    stock_negatif: "Le stock est négatif, ce qui signale une erreur de saisie ou de relevé. Refaites un relevé.",
    ventes_negatives: "Les ventes de la période sont négatives, souvent parce que les retours clients dépassent les ventes. Vérifiez les ventes de caisse.",
    rotation_non_mesurable: "Le stock et les ventes sont à zéro : la rotation ne peut pas se mesurer. Elle le sera après une livraison et les premières ventes.",
    aucune_vente_observee: "Aucune vente n'a été observée alors que l'article était en rayon : la couverture et le délai ne peuvent pas se calculer.",
    disponibilite_a_verifier: "Aucune vente n'a été observée, et on ne sait pas si l'article était en rayon. Vérifiez sa présence en rayon sur la période.",
    quantite_absente: "La quantité commandée manque. Saisissez-la depuis le bon de commande.",
    quantite_negative: "La quantité commandée est négative. Saisissez un retour dans le champ prévu, pas comme une commande négative.",
    quantite_fractionnee_non_autorisee: "La quantité comporte des décimales alors que l'article se compte à l'unité. Corrigez la quantité, ou déclarez l'article comme fractionnable.",
    montant_absent: "Le montant de la commande manque. Il faut la quantité et le prix d'achat.",
    montant_non_positif: "Le montant de la commande est nul ou négatif. Vérifiez la quantité, le prix d'achat et les avoirs.",
    ca_attribuable_absent: "Le chiffre d'affaires attribuable à la commande manque. Il faut les ventes, le prix de vente et le stock présent avant la livraison.",
    date_depart_absente: "La date de la commande ou de la facture manque. Saisissez-la pour calculer l'échéance fournisseur.",
    delai_incoherent: "Le délai de paiement fournisseur n'est pas un nombre entier de jours positif. Corrigez-le d'après les conditions du fournisseur.",
    seuil_absent: "Le seuil d'autofinancement manque. Il faut le montant de la commande et le prix de vente.",
    stock_initial_absent: "Le stock présent avant la livraison n'est pas connu. Sans lui, NEXUS ne peut pas dire quelles ventes reviennent à cette livraison. Faites un relevé de stock le jour de la livraison, ou partez du dernier relevé dans le simulateur.",
    stock_initial_negatif: "Le stock présent avant la livraison est négatif. Refaites un relevé, ou corrigez la valeur dans le simulateur.",
    date_origine_absente: "La date de livraison manque. Saisissez-la pour compter les jours de ventes à partir d'elle.",
    seuil_non_atteint: "Les ventes connues ne couvrent pas encore le montant de la commande. Le résultat apparaîtra quand le seuil sera atteint.",
    historique_incomplet: "Un jour de ventes manque après la livraison, le cumul s'arrête là. Importez les ventes de ce jour.",
    impossible_a_determiner: "La date de couverture ou l'échéance fournisseur manque, l'écart ne peut pas se calculer. Complétez d'abord l'indicateur qui manque.",
    quantite_recue_absente: "La quantité reçue manque. Saisissez-la depuis le bon de livraison.",
    ventes_attribuables_absentes: "Les ventes attribuables à la livraison manquent. Il faut les ventes de la période et le stock présent avant la livraison.",
    stock_residuel_negatif: "Le calcul donne un stock restant négatif : les ventes et les sorties dépassent la quantité reçue. Vérifiez les sorties et refaites un relevé.",
    ventes_previsionnelles_absentes: "Les ventes prévues manquent. Saisissez une hypothèse de ventes dans le simulateur.",
    prix_achat_non_positif: "Le prix d'achat est nul ou négatif, le plafond ne peut pas se calculer. Saisissez le prix d'achat réel.",
    marge_reference_absente: "La marge de référence manque. Saisissez le volume vendu et les prix actuels, ou la marge totale de la période.",
    nouveau_prix_vente_absent: "Le nouveau prix de vente manque. Saisissez le prix envisagé, hors taxes.",
    nouvelle_marge_unitaire_non_positive: "Au nouveau prix, chaque vente ne rapporte rien ou fait perdre de l'argent : aucun volume ne retrouve la marge actuelle. Choisissez un prix supérieur au prix d'achat.",
    marge_reference_non_positive: "La marge de référence est nulle ou négative, il n'y a rien à retrouver. Vérifiez les prix et le volume de référence.",
    ecart_non_calculable: "L'écart avec le scénario précédent ne peut pas se calculer, car l'un des deux montants manque.",
    livraison_negative: "Une autre livraison a une quantité négative. Saisissez les retours dans le champ prévu, pas en quantité négative.",
    quantite_livraison_absente: "La quantité d'une autre livraison manque. Saisissez-la depuis son bon de livraison.",
    retour_superieur_a_la_livraison: "Le retour au fournisseur dépasse la quantité livrée. Vérifiez le bon de retour.",
    retour_incoherent: "Le retour au fournisseur est négatif ou illisible. Corrigez-le d'après le bon de retour.",
    avoir_superieur_a_la_livraison: "L'avoir dépasse le montant de la livraison. Vérifiez l'avoir du fournisseur.",
    avoir_incoherent: "L'avoir est négatif ou illisible. Corrigez-le d'après le document du fournisseur.",
    date_livraison_absente: "Une date de livraison manque alors que plusieurs livraisons se suivent : l'ordre d'attribution des ventes ne peut pas être établi. Saisissez la date de chaque livraison.",
    releve_absent: "Aucun relevé de stock n'existe pour cet article. Faites un relevé, ou saisissez vous-même le stock initial dans le simulateur.",
    date_releve_absente: "Le dernier relevé de stock n'a pas de date, son ancienneté est donc inconnue. Refaites un relevé daté, ou saisissez le stock initial vous-même.",
    serie_non_calculable: "La courbe de couverture ne peut pas être tracée : le montant de la commande ou les ventes par jour manquent.",
    releve_posterieur_a_la_reference: "Le dernier relevé est postérieur à la livraison, il ne dit rien du stock présent avant elle. Saisissez vous-même le stock initial dans le simulateur.",
    // PA-3 : motifs de l'adaptateur Import (fiche #639).
    aucun_import_ventes: "Aucun import de ventes publié pour cette période : importez le fichier des ventes dans Import.",
    jours_manquants: "Des jours manquent dans les ventes importées de cette période : les ventes par jour sont estimées.",
    periode_remplacee: "Cette période a été remplacée dans Import : les chiffres viennent du nouveau fichier.",
    qualite_degradee: "L'import de cette période a été publié alors que sa publication était déconseillée : les chiffres sont estimés.",
    lots_concurrents: "Deux imports publiés se recouvrent sur cette période : seules les lignes de cette période sont comptées, sans double comptage.",
    lot_introuvable: "Période chargée avant l'assistant d'import, sans rapport de qualité.",
    // PA-3 mode 1 : projection depuis le dernier relevé de stock Decenium (Guardian 7779088042, consigne 7778890386).
    aucun_releve_stock: "Aucun relevé de stock Decenium importé à cette date pour ce site. Importez un relevé dans Import.",
    lot_vide: "Import publié sans aucune ligne de ventes : la période n'est pas observée.",
    lot_apres_releve: "Période postérieure au relevé de stock : ses ventes ne disent rien du stock relevé.",
    lot_doublon: "Même période importée deux fois : elle n'est comptée qu'une fois.",
    lot_chevauchant: "Période qui recouvre une période déjà retenue : elle n'est pas comptée, pour ne pas compter deux fois les mêmes ventes.",
    lot_qualite_degradee: "Période incomplète ou publiée contre l'avis de l'import : elle n'est pas retenue pour les ventes par jour.",
    observation_courte: "Moins de 28 jours de ventes exploitables avant le relevé : les ventes par jour sont estimées sur une période plus courte.",
    observation_discontinue: "Les périodes de ventes retenues ne se suivent pas : les ventes par jour sont estimées sur un historique discontinu.",
    observation_insuffisante: "Moins de 7 jours de ventes exploitables avant le relevé : la projection n'est pas disponible.",
    couverture_impossible_tarif: "Couverture impossible aux conditions tarifaires retenues : même en vendant tout le stock, les ventes ne couvrent pas sa valeur d'achat.",
    aucune_vente_periode: "Aucune vente observée sur la période.",
    delai_non_determinable: "Délai non déterminable : aucune vente observée, ou couverture impossible aux conditions tarifaires retenues.",
    autonomie_non_calculable: "Autonomie non calculable : aucune vente observée sur la période.",
    // Décision du gérant (Guardian 7787641990) : un montant de recharge de carte prépayée, déclaré « Service commercial »
    // dans la fiche Produits, sort du calcul comme un service. Aucun libellé, prix ni catégorie n'est deviné ici.
    service_ou_caisse: "Service, montant de recharge (cartes prépayées), opération de caisse ou démarque : ce n'est pas du stock à financer.",
    quantites_contradictoires: "Le relevé importé portait cette référence plusieurs fois avec des quantités différentes : elle est classée ambiguë et n'entre dans aucun calcul.",
    rapprochement_ambigu: "Plusieurs articles des ventes correspondent à cette ligne du relevé : elle n'entre dans aucun calcul.",
    rapprochement_absent: "Aucun article des ventes ne correspond à cette ligne du relevé.",
    stock_nul: "Stock nul au relevé : rien à financer.",
    prix_achat_inexploitable: "Prix d'achat à compléter : absent, nul ou négatif dans l'import.",
    prix_vente_inexploitable: "Prix de vente absent, nul ou négatif dans l'import : les ventes prévues ne peuvent pas se valoriser.",
    horizon_invalide: "L'horizon de financement doit être un nombre entier de jours, au moins 1.",
  };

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
    return resultat(null, ND, hypotheses, Object.assign({ motif, explication: LIBELLES_MOTIFS[motif] || '' }, extra || {}));
  }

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
      { unite: '%', achat_couvert_par_les_ventes: estCouvert(t), terme: VOCABULAIRE.achat_couvert });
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
    const hyp = [].concat(s.hypotheses, v.hypotheses, si.hypotheses, 'ventes journalières constantes sur la période');
    if (si.v > 0) hyp.push(METHODE_FIFO);
    const extra = { unite: 'jours', jours_exacts: exacts, jour_de_couverture: jour, projection: true,
      unites_a_ecouler: unites, methode: si.v > 0 ? 'attribution_economique_fifo' : 'sans_stock_initial' };
    if (si.v > 0) extra.libelle_methode = LIBELLE_METHODE_FIFO;
    if (lireDate(e.date_origine) !== null) extra.date_couverture = ajouterJours(e.date_origine, jour);
    return resultat(deuxDecimales(exacts), pire(ESTIME, s.fiabilite, v.fiabilite, si.fiabilite), hyp, extra);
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
        return resultat(n, pire(si.v > 0 ? ESTIME : MESURE, s.fiabilite, si.fiabilite),
          [].concat(si.hypotheses, si.v > 0 ? [METHODE_FIFO] : []),
          { unite: 'jours', jour_de_couverture: n, date_couverture: j, projection: false,
            methode: si.v > 0 ? 'attribution_economique_fifo' : 'sans_stock_initial',
            libelle_methode: si.v > 0 ? LIBELLE_METHODE_FIFO : null });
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
    if (si.v !== null && si.v < 0) return nonDisponible('stock_initial_negatif', [], extra);
    // Sans stock initial connu, le plafond reste affiché sous sa forme simple (toutes les ventes prévues) : c'est un majorant.
    const disponibles = si.v === null ? v.v : Math.max(0, v.v - si.v);
    const hyp = [].concat(v.hypotheses, si.hypotheses, 'ventes prévisionnelles fournies en hypothèse');
    if (si.v === null) hyp.push('stock initial inconnu : plafond simple, sans déduction du stock présent avant la livraison');
    else if (si.v > 0) hyp.push('stock initial écoulé avant la commande');
    return resultat(uniteInf(disponibles * pv.v / pa.v, !!e.fractionnable),
      pire(SIMULE, v.fiabilite, pv.fiabilite, pa.fiabilite, si.v === null ? MESURE : si.fiabilite), hyp,
      Object.assign(extra, { arrondi: 'inferieur', ventes_attribuables: disponibles,
        plafond: si.v === null ? 'simple' : 'net_du_stock_initial', majorant: si.v === null }));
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
    return resultat(volume, pire(SIMULE, ref.fiabilite), hyp, Object.assign(extra, out));
  }

  // ---------- stock initial du simulateur ----------
  // Pré-remplissage depuis le dernier relevé : { dernier_releve: { quantite, date_releve }, date_reference }.
  // La valeur est « Estimé », avec la date du relevé et son ancienneté en jours.
  function stockInitialEstime(entree) {
    const e = copier(entree || {});
    const r = e.dernier_releve;
    if (!r || typeof r !== 'object') return nonDisponible('releve_absent');
    const q = lire(r.quantite);
    if (q.v === null) return nonDisponible('releve_absent');
    if (lireDate(r.date_releve) === null) return nonDisponible('date_releve_absente');
    if (lireDate(e.date_reference) === null) return nonDisponible('date_reference_absente');
    const age = ecartJours(r.date_releve, e.date_reference);
    if (age < 0) return nonDisponible('releve_posterieur_a_la_reference', [], { date_releve: r.date_releve });
    if (q.v < 0) return nonDisponible('stock_negatif');
    const hyp = ['stock initial repris du dernier relevé du ' + r.date_releve + ' (' + age + ' jours)'];
    if (age > 0) hyp.push('ventes et entrées entre le relevé et la livraison non déduites');
    return resultat(q.v, ESTIME, hyp, { source: 'dernier_releve', modifiable: true,
      mention: LIBELLES_ETATS.estime, date_releve: r.date_releve, anciennete_jours: age });
  }

  // Modification du stock initial dans le simulateur : toute valeur saisie rend le résultat « simule ».
  function modifierStockInitial(prerempli, quantite) {
    const p = copier(prerempli || {});
    const q = lire(quantite);
    if (q.v === null) return nonDisponible('stock_initial_absent');
    if (q.v < 0) return nonDisponible('stock_initial_negatif');
    if (p.fiabilite !== ND && p.valeur === q.v) return p;
    return resultat(q.v, SIMULE, ['stock initial saisi dans le simulateur'],
      { source: 'saisie', modifiable: true, modifie: true, mention: LIBELLES_ETATS.simule,
        valeur_estimee: p.fiabilite === ND ? null : (p.valeur === undefined ? null : p.valeur),
        date_releve: p.date_releve || null, anciennete_jours: p.anciennete_jours === undefined ? null : p.anciennete_jours });
  }

  // ---------- composite ----------
  // Analyse d'une commande. Ventes : `ventes_observees` (réalisées) OU `ventes_previsionnelles` (simulation) sur
  // `jours_periode`. Attribution économique FIFO par NexusCampagneBilan.imputerFifo : stock initial d'abord, puis
  // `autres_livraisons` [{ quantite, retour_unites?, date_livraison, ordre?, pa_ht? }] et la commande, dans l'ordre
  // chronologique. Le jour de la livraison, l'ordre saisi (`ordre`, `ordre_livraison` pour la commande) départage ;
  // sans ordre, la commande passe après les autres livraisons du même jour (hypothèse prudente, résultat estimé).
  // Retours au fournisseur (`retours_fournisseur_unites`) et avoir (`avoir_ht`) sont déduits avant l'attribution.
  function analyserCommande(entree) {
    const e = copier(entree || {});
    const observe = e.ventes_observees !== undefined;
    const ventes = lire(observe ? e.ventes_observees : e.ventes_previsionnelles);
    const si = lire(e.stock_initial);
    const q0 = lire(e.quantite);
    const simulation = !observe || q0.fiabilite === SIMULE || si.fiabilite === SIMULE;
    const base = simulation ? SIMULE : MESURE;
    const hypBase = [];
    if (!observe) hypBase.push('simulation : ventes prévisionnelles fournies en hypothèse');
    if (q0.fiabilite === SIMULE) hypBase.push('quantité saisie dans le simulateur');
    if (si.fiabilite === SIMULE) hypBase.push('stock initial saisi dans le simulateur');
    const fr = !!e.fractionnable;
    const entier = x => fr || Math.abs(x - Math.round(x)) < EPS;

    const cmd = montantCommande({ quantite: e.quantite, pa_ht: e.pa_ht, conditionnement: e.conditionnement, fractionnable: e.fractionnable });
    const out = { simulation, montant_commande: cmd };
    const pv = lire(e.pv_ht), pa = lire(e.pa_ht);
    const nd = motif => nonDisponible(motif, hypBase, simulation ? { simulation } : {});

    // Indicateurs calculables sans stock initial : toujours affichés.
    out.marge_unitaire = margeUnitaire({ pa_ht: e.pa_ht, pv_ht: e.pv_ht });
    out.taux_marge_unitaire = tauxMarge({ ca_ht: e.pv_ht, cout_ventes_ht: e.pa_ht });
    out.taux_marque_unitaire = tauxMarque({ ca_ht: e.pv_ht, cout_ventes_ht: e.pa_ht });
    const j = lire(e.jours_periode);
    if (ventes.v === null) out.ventes_journalieres = nd(observe ? 'ventes_absentes' : 'ventes_previsionnelles_absentes');
    else if (ventes.v < 0) out.ventes_journalieres = nd('ventes_negatives');
    else if (j.v === null || !(j.v > 0)) out.ventes_journalieres = nd('historique_insuffisant');
    else out.ventes_journalieres = resultat(ventes.v / j.v, pire(base, ventes.fiabilite, j.fiabilite),
      [].concat(hypBase, ventes.hypotheses), { unite: 'unites_par_jour', jours: j.v });

    // Commande nette des retours au fournisseur et de l'avoir.
    const rtvL = e.retours_fournisseur_unites === undefined ? lire(0) : lire(e.retours_fournisseur_unites);
    const avvL = e.avoir_ht === undefined ? lire(0) : lire(e.avoir_ht);
    const q = cmd.quantite_commandee;
    let motifCommande = null;
    if (cmd.fiabilite === ND) motifCommande = cmd.motif;
    else if (rtvL.v === null || rtvL.v < 0) motifCommande = 'retour_incoherent';
    else if (rtvL.v > q + EPS) motifCommande = 'retour_superieur_a_la_livraison';
    else if (!entier(rtvL.v)) motifCommande = 'quantite_fractionnee_non_autorisee';
    else if (avvL.v === null || avvL.v < 0) motifCommande = 'avoir_incoherent';
    else if (avvL.v > propre(q - rtvL.v) * pa.v + EPS) motifCommande = 'avoir_superieur_a_la_livraison';
    const rtv = rtvL.v, avv = avvL.v;
    let qNet = null, paNet = pa.v, netCmd;
    if (motifCommande) netCmd = nd(motifCommande);
    else {
      qNet = propre(q - rtv);
      const montantNet = qNet * pa.v - avv;
      paNet = avv > 0 && qNet > 0 ? montantNet / qNet : pa.v;
      const hypNet = cmd.hypotheses.concat(rtvL.hypotheses, avvL.hypotheses);
      if (rtv > 0) hypNet.push('retour au fournisseur déduit de la quantité livrée');
      if (avv > 0) hypNet.push('avoir du fournisseur déduit du montant');
      netCmd = montant(montantNet, pire(cmd.fiabilite, rtvL.fiabilite, avvL.fiabilite), hypNet,
        { quantite_nette: qNet, retours_unites: rtv, avoir_ht: avv });
    }
    out.montant_net_commande = netCmd;

    // Autres livraisons du même article, et ordre d'attribution.
    const autres = Array.isArray(e.autres_livraisons) ? e.autres_livraisons : [];
    let motifLivraison = null, fiabLivraisons = MESURE, hypLivraisons = [];
    const items = [];
    autres.forEach((l, i) => {
      const x = l || {};
      const ql = lire(x.quantite);
      const rl = x.retour_unites === undefined ? lire(0) : lire(x.retour_unites);
      let m = null;
      if (ql.v === null) m = 'quantite_livraison_absente';
      else if (ql.v < 0) m = 'livraison_negative';
      else if (rl.v === null || rl.v < 0) m = 'retour_incoherent';
      else if (rl.v > ql.v + EPS) m = 'retour_superieur_a_la_livraison';
      else if (!entier(ql.v) || !entier(rl.v)) m = 'quantite_fractionnee_non_autorisee';
      else if (lireDate(x.date_livraison) === null) m = 'date_livraison_absente';
      if (m && !motifLivraison) motifLivraison = m;
      if (m) return;
      fiabLivraisons = pire(fiabLivraisons, ql.fiabilite, rl.fiabilite);
      hypLivraisons = hypLivraisons.concat(ql.hypotheses, rl.hypotheses);
      const pl = lire(x.pa_ht);
      items.push({ unites: propre(ql.v - rl.v), date: x.date_livraison, ordre: Number.isFinite(x.ordre) ? x.ordre : null,
        indice: i, pa: pl.v, commande: false });
    });
    if (autres.length && !motifLivraison && lireDate(e.date_livraison) === null) motifLivraison = 'date_livraison_absente';
    let ordreSuppose = false;
    if (!motifLivraison && !motifCommande) {
      items.push({ unites: qNet, date: e.date_livraison || null, ordre: Number.isFinite(e.ordre_livraison) ? e.ordre_livraison : null,
        indice: autres.length, pa: paNet, commande: true });
      const parDate = {};
      items.forEach(it => { (parDate[it.date || ''] = parDate[it.date || ''] || []).push(it); });
      Object.keys(parDate).forEach(d => {
        const groupe = parDate[d];
        const tousOrdonnes = groupe.every(x => x.ordre !== null);
        if (groupe.length > 1 && !tousOrdonnes && groupe.some(x => x.commande)) ordreSuppose = true;
        groupe.forEach(it => {
          it.cle_tri = tousOrdonnes ? it.ordre : it.indice;
        });
      });
      items.sort((a, b) => ((a.date || '') !== (b.date || '') ? ((a.date || '') < (b.date || '') ? -1 : 1)
        : (a.cle_tri !== b.cle_tri ? a.cle_tri - b.cle_tri : a.indice - b.indice)));
    }
    if (ordreSuppose) hypLivraisons.push('livraisons du même jour sans ordre saisi : la commande est placée après les autres livraisons du jour');

    let motif = null;
    if (motifCommande) motif = motifCommande;
    else if (ventes.v === null) motif = observe ? 'ventes_absentes' : 'ventes_previsionnelles_absentes';
    else if (ventes.v < 0) motif = 'ventes_negatives';
    else if (si.v === null) motif = 'stock_initial_absent';
    else if (si.v < 0) motif = 'stock_initial_negatif';
    else if (pv.v === null) motif = 'prix_vente_absent';
    else if (pv.v === 0) motif = 'prix_vente_nul';
    else if (motifLivraison) motif = motifLivraison;

    // Stock présent avant la commande = stock initial + livraisons positives classées avant elle.
    let avant = null, prefixe = 0;
    if (!motifCommande && !motifLivraison && si.v !== null && si.v >= 0) {
      const ic = items.findIndex(it => it.commande);
      items.slice(0, ic).forEach(it => { if (it.unites > 0) prefixe += it.unites; });
      avant = propre(si.v + prefixe);
    }
    const fiabAvant = pire(si.fiabilite, fiabLivraisons, ordreSuppose ? ESTIME : MESURE);
    const hypAvant = [].concat(si.hypotheses, hypLivraisons,
      prefixe > 0 ? ['livraisons antérieures du même article comptées avec le stock initial'] : []);

    let unitesAttribuees = null, fifo = null;
    if (!motif) {
      fifo = BILAN.imputerFifo({
        stockDepart: { unites: si.v, pmp: e.pmp_stock_initial_ht === undefined ? null : e.pmp_stock_initial_ht },
        livraisons: items.map((it, rang) => ({ unites: it.unites, pa_ht_facture: it.pa, date_livraison: it.date || null,
          cree_le: String(rang).padStart(6, '0') })),
        unitesVendues: ventes.v,
      });
      // Part de la commande : livraisons consommées au-delà de celles classées avant elle, bornée à sa quantité nette.
      const livrees = fifo.consommes.filter(c => c.origine === 'livraison').reduce((s, c) => s + c.unites, 0);
      unitesAttribuees = propre(Math.min(qNet, Math.max(0, livrees - prefixe)));
    }
    const fiab = pire(base, netCmd.fiabilite, ventes.fiabilite, pv.fiabilite, fiabAvant,
      (avant > 0 || ordreSuppose) ? ESTIME : MESURE);
    const hyp = [].concat(hypBase, netCmd.hypotheses, ventes.hypotheses, hypAvant, avant > 0 ? [METHODE_FIFO] : []);
    if (fifo && fifo.excedent_unites > 0) hyp.push('ventes supérieures au stock disponible : excédent non attribué');

    out.ventes_attribuees = motif ? nd(motif) : resultat(unitesAttribuees, fiab, hyp,
      { unite: 'unites', methode: 'attribution_economique_fifo', libelle_methode: LIBELLE_METHODE_FIFO });
    out.ca_attribuable = motif ? nd(motif) : montant(unitesAttribuees * pv.v, fiab, hyp);
    out.cout_ventes_attribuees = motif ? nd(motif) : montant(unitesAttribuees * paNet, fiab, hyp);
    out.marge_realisee = motif ? nd(motif) : Object.assign(margeRealisee({
      ca_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp },
      cout_ventes_ht: { valeur: unitesAttribuees * paNet, fiabilite: fiab, hypotheses: hyp },
    }), simulation ? { nature: 'projetee' } : {});
    out.taux_autofinancement = motif ? nd(motif)
      : tauxAutofinancement({ ca_attribuable_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp }, montant_ht: netCmd });
    out.besoin_financement = motif ? nd(motif)
      : besoinResiduel({ ca_attribuable_ht: { valeur: unitesAttribuees * pv.v, fiabilite: fiab, hypotheses: hyp }, montant_ht: netCmd });
    out.stock_residuel = motif ? nd(motif)
      : stockResiduel({ quantite_recue: qNet, ventes_attribuables: { valeur: unitesAttribuees, fiabilite: fiab, hypotheses: hyp },
        autres_sorties: e.autres_sorties === undefined ? 0 : e.autres_sorties });
    out.valeur_residuelle = out.stock_residuel.fiabilite === ND ? nd(out.stock_residuel.motif)
      : valeurResiduelle({ stock: out.stock_residuel, pa_ht: paNet });
    out.marge_potentielle = out.stock_residuel.fiabilite === ND ? nd(out.stock_residuel.motif)
      : margePotentielle({ stock: out.stock_residuel, pa_ht: paNet, pv_ht: e.pv_ht });
    out.seuil_autofinancement = seuilAutofinancement({ montant_ht: netCmd, pv_ht: e.pv_ht, fractionnable: e.fractionnable });
    if (motifCommande) out.seuil_autofinancement = nd(motifCommande);

    const siAvant = avant === null ? e.stock_initial : { valeur: avant, fiabilite: fiabAvant, hypotheses: hypAvant };
    if (motifCommande || motifLivraison) out.delai_autofinancement = nonDisponible(motifCommande || motifLivraison, hypBase,
      Object.assign({ projection: true }, simulation ? { simulation } : {}));
    else out.delai_autofinancement = delaiAutofinancement({ seuil: out.seuil_autofinancement,
      ventes_journalieres: out.ventes_journalieres, stock_initial: siAvant, date_origine: e.date_livraison });
    if (e.date_livraison !== undefined) {
      out.echeance_fournisseur = echeanceFournisseur({ date_depart: e.date_livraison, delai_jours: e.delai_fournisseur_jours });
      out.avance_retard = avanceRetard({ couverture: out.delai_autofinancement, echeance: out.echeance_fournisseur });
    }
    out.plafond_financable = plafondFinancable({
      ventes_previsionnelles: ventes.v === null ? null : { valeur: ventes.v, fiabilite: ventes.fiabilite, hypotheses: ventes.hypotheses },
      pv_ht: e.pv_ht, pa_ht: e.pa_ht, stock_initial: motifLivraison ? undefined : siAvant, fractionnable: e.fractionnable });
    return out;
  }

  // Compare plusieurs quantités sur la même base ; les écarts se lisent par différence de centimes.
  function comparerScenarios(base, quantites) {
    const b = copier(base || {});
    const champs = ['montant_commande', 'ca_attribuable', 'marge_realisee', 'besoin_financement', 'valeur_residuelle'];
    let precedent = null;
    return (quantites || []).map(q => {
      const r = analyserCommande(Object.assign(copier(b),
        { quantite: { valeur: q, fiabilite: SIMULE, hypotheses: ['quantité de scénario'] } }));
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

  // ---------- PA-2b : agrégats de la vue d'ensemble (consigne Guardian #409, 7768930257) ----------
  // Chaque agrégat est recalculé depuis les entrées, jamais lu dans un jeu de données ni recomposé depuis une
  // valeur déjà arrondie. Libellés : LIBELLES_AGREGATS ; définitions : VOCABULAIRE.definitions.
  const FENETRE_AUTONOMIE = 30, HISTORIQUE_MINIMAL = 7;

  // Lit une ligne et la range dans « retenues » ou dans « exclusions » (motif compté, jamais un zéro).
  function exclure(exclusions, id, m) { exclusions.push({ id: id === undefined ? null : id, motif: m }); }
  function bilanExclusions(exclusions) {
    const par_motif = {};
    exclusions.forEach(x => { par_motif[x.motif] = (par_motif[x.motif] || 0) + 1; });
    return { nombre: exclusions.length, ids: exclusions.map(x => x.id), par_motif };
  }

  // A1. Agrégats d'un périmètre (consignes 7768930257 et 7769198220, Q1). La page ne fait aucune somme.
  // Ligne : { id, achat_ht, ca_attribuable_ht, stock, pa_ht, pv_ht, quantite_vendue, ventes_fenetre }.
  //  - couverture_globale = Σ CA attribuable / Σ achat × 100 (les excédents compensent les insuffisances) ;
  //    achat_couvert_par_les_ventes suit la règle unique estCouvert ;
  //  - besoin_cumule = Σ max(0, achat − CA), référence par référence, sans compensation ;
  //  - solde_apres_compensation = Σ CA − Σ achat, signé ;
  //  - marge_brute = margesPeriode sur les quantités vendues et les prix ;
  //  - valeur_stock = Σ stock × prix d'achat ; valeur_stock_sans_vente = la part des références sans vente
  //    sur la fenêtre (« dont X € sans vente »).
  // Chaque agrégat a sa fiabilité (la moins fiable de ses entrées retenues) et ses exclusions comptées : une
  // référence sans commande sort de la couverture, pas de la valeur du stock.
  function agregerCommandes(lignes) {
    const L = copier(Array.isArray(lignes) ? lignes : []);
    const exclusions = [];
    let achat = 0, ca = 0, besoin = 0, n = 0, f = MESURE, hyp = [];
    L.forEach(l => {
      const x = l || {};
      const a = lire(x.achat_ht), c = lire(x.ca_attribuable_ht);
      let m = null;
      if (a.v === null) m = 'montant_absent';
      else if (!(a.v > 0)) m = 'montant_non_positif';
      else if (c.v === null) m = 'ca_attribuable_absent';
      if (m) { exclure(exclusions, x.id, m); return; }
      achat += a.v; ca += c.v; besoin += Math.max(0, a.v - c.v); n += 1;
      f = pire(f, a.fiabilite, c.fiabilite);
      hyp = hyp.concat(a.hypotheses, c.hypotheses);
    });
    const exc = bilanExclusions(exclusions);
    const commun = (cle) => ({ libelle: LIBELLES_AGREGATS[cle], definition_id: cle, references_retenues: n, exclusions: exc });
    const stock = valeurStockPerimetre(L);
    const marge = margesPeriode(L.map(x => { const y = x || {}; return { id: y.id, quantite_vendue: y.quantite_vendue, pa_ht: y.pa_ht, pv_ht: y.pv_ht }; })).totale;
    const autres = { marge_brute: marge, valeur_stock: stock.valeur_stock, valeur_stock_sans_vente: stock.valeur_stock_sans_vente };
    if (n === 0) {
      return Object.assign({
        couverture_globale: nonDisponible('montant_absent', [], commun('couverture_globale')),
        besoin_cumule: nonDisponible('montant_absent', [], commun('besoin_cumule')),
        solde_apres_compensation: nonDisponible('montant_absent', [], commun('solde_apres_compensation')),
        references_retenues: 0, exclusions: exc,
      }, autres);
    }
    const taux = deuxDecimales(ca / achat * 100);
    return Object.assign({
      couverture_globale: resultat(taux, f, hyp, Object.assign(commun('couverture_globale'),
        { unite: '%', achat_couvert_par_les_ventes: estCouvert(taux) })),
      besoin_cumule: montant(besoin, f, hyp, commun('besoin_cumule')),
      solde_apres_compensation: montant(ca - achat, f, hyp, commun('solde_apres_compensation')),
      achat_total: montant(achat, f, hyp),
      ca_attribuable_total: montant(ca, f, hyp),
      references_retenues: n,
      exclusions: exc,
    }, autres);
  }

  // Valeur du stock d'un périmètre au coût d'achat. Sans prix d'achat ou sans stock exploitable, la référence
  // sort du total et est comptée ; une référence sans vente reste dans le total et forme aussi
  // valeur_stock_sans_vente (ventes_fenetre égal à zéro ; inconnu, elle n'y figure pas).
  function valeurStockPerimetre(L) {
    const exclusions = [];
    let valeur = 0, sansVente = 0, n = 0, f = MESURE, hyp = [];
    L.forEach(l => {
      const x = l || {};
      if (x.stock === undefined && x.pa_ht === undefined) return;
      const pa = lire(x.pa_ht), st = lire(x.stock), ve = lire(x.ventes_fenetre);
      let m = null;
      if (pa.v === null) m = 'prix_achat_absent';
      else if (pa.v < 0) m = 'prix_achat_negatif';
      else if (st.v === null) m = 'stock_absent';
      else if (st.v < 0) m = 'stock_negatif';
      if (m) { exclure(exclusions, x.id, m); return; }
      valeur += st.v * pa.v; n += 1;
      if (ve.v === 0) sansVente += st.v * pa.v;
      f = pire(f, pa.fiabilite, st.fiabilite);
      hyp = hyp.concat(pa.hypotheses, st.hypotheses);
    });
    const exc = bilanExclusions(exclusions);
    if (exc.nombre > 0) { f = pire(f, ESTIME); hyp.push('références sans prix d\'achat ou sans stock exclues'); }
    const extra = { references_retenues: n, exclusions: exc };
    if (n === 0) {
      const nd = nonDisponible(exc.nombre ? Object.keys(exc.par_motif)[0] : 'stock_absent', [], extra);
      return { valeur_stock: nd, valeur_stock_sans_vente: nonDisponible(nd.motif, [], extra) };
    }
    return {
      valeur_stock: montant(valeur, f, hyp, extra),
      valeur_stock_sans_vente: montant(sansVente, f, hyp, Object.assign({ libelle: 'dont sans vente sur la période' }, extra)),
    };
  }

  // A2. Autonomie du stock d'un périmètre : valeur du stock au coût d'achat divisée par le coût d'achat des
  // ventes d'une journée, sur le même ensemble de références. Jamais une moyenne des autonomies.
  // Ligne : { id, stock, pa_ht, ventes_fenetre } ; options : { jours_historique }.
  //  - fenêtre = 30 jours, ou la durée réelle de l'historique si elle est plus courte ; moins de 7 jours : non disponible ;
  //  - sans prix d'achat ou sans stock : la référence sort des deux côtés, comptée dans exclusions ;
  //  - stock sans vente : reste au numérateur, exposé dans dont_sans_vente ;
  //  - rupture (stock nul, ventes positives) : reste au dénominateur, comptée dans ruptures ;
  //  - fiabilité au mieux « estime » (rythme passé prolongé).
  function autonomieGlobale(lignes, options) {
    const L = copier(Array.isArray(lignes) ? lignes : []);
    const o = copier(options || {});
    const jh = lire(o.jours_historique);
    const base = { libelle: LIBELLES_AGREGATS.autonomie_globale, definition_id: 'autonomie_globale', unite: 'jours' };
    if (jh.v === null || jh.v < HISTORIQUE_MINIMAL) return nonDisponible('historique_insuffisant', [], base);
    const fenetre = Math.min(FENETRE_AUTONOMIE, jh.v);
    const exclusions = [];
    let valeur = 0, coutVentes = 0, sansVente = 0, ruptures = 0, n = 0, f = pire(ESTIME, jh.fiabilite), hyp = [];
    const idsRupture = [];
    let ventesSansPrix = false;   // des ventes existent, mais sur une référence sans prix d'achat exploitable
    L.forEach(l => {
      const x = l || {};
      const pa = lire(x.pa_ht), st = lire(x.stock), ve = lire(x.ventes_fenetre);
      let m = null;
      if (pa.v === null) m = 'prix_achat_absent';
      else if (pa.v < 0) m = 'prix_achat_negatif';
      else if (st.v === null) m = 'stock_absent';
      else if (st.v < 0) m = 'stock_negatif';
      else if (ve.v === null) m = 'ventes_absentes';
      else if (ve.v < 0) m = 'ventes_negatives';
      if (m) { if ((m === 'prix_achat_absent' || m === 'prix_achat_negatif') && ve.v !== null && ve.v > 0) ventesSansPrix = true; exclure(exclusions, x.id, m); return; }
      valeur += st.v * pa.v;
      coutVentes += ve.v * pa.v;
      if (ve.v === 0) sansVente += st.v * pa.v;
      if (st.v === 0 && ve.v > 0) { ruptures += 1; idsRupture.push(x.id === undefined ? null : x.id); }
      n += 1;
      f = pire(f, pa.fiabilite, st.fiabilite, ve.fiabilite);
      hyp = hyp.concat(pa.hypotheses, st.hypotheses, ve.hypotheses);
    });
    const hypFenetre = 'rythme de ventes des ' + fenetre + ' derniers jours prolongé';
    const extra = Object.assign({}, base, {
      fenetre_jours: fenetre,
      references_retenues: n,
      exclusions: bilanExclusions(exclusions),
      ruptures: { nombre: ruptures, ids: idsRupture },
      valeur_stock: montant(valeur, f, []),
      dont_sans_vente: montant(sansVente, f, []),
      ventes_fenetre: Object.assign(montant(coutVentes, f, []), { libelle: 'Ventes sur ' + fenetre + ' jours', precision: 'au coût d\'achat HT' }),
    });
    // Un coût de ventes nul parce que les ventes portent sur des références sans prix d'achat n'est pas une absence de vente : le motif est l'absence de prix.
    if (!(coutVentes > 0)) return nonDisponible(ventesSansPrix ? 'prix_achat_absent' : 'aucune_vente_observee', [hypFenetre], extra);
    return resultat(deuxDecimales(valeur * fenetre / coutVentes), f, [hypFenetre].concat(hyp), extra);
  }

  // A3. Marge brute de la période, par référence et au total, depuis les quantités vendues et les prix
  // (jamais depuis une marge unitaire ou un total déjà arrondis). Ligne : { id, quantite_vendue, pa_ht, pv_ht }.
  // Chaque marge passe par margeRealisee. Une ligne sans prix exploitable sort du total, comptée dans exclusions.
  function margesPeriode(lignes) {
    const L = copier(Array.isArray(lignes) ? lignes : []);
    const exclusions = [], par_reference = [];
    let ca = 0, cout = 0, n = 0, f = MESURE, hyp = [];
    L.forEach(l => {
      const x = l || {};
      const q = lire(x.quantite_vendue), pa = lire(x.pa_ht), pv = lire(x.pv_ht);
      let m = null;
      if (pa.v === null) m = 'prix_achat_absent';
      else if (pa.v < 0) m = 'prix_achat_negatif';
      else if (pv.v === null) m = 'prix_vente_absent';
      else if (pv.v === 0) m = 'prix_vente_nul';
      else if (pv.v < 0) m = 'prix_vente_negatif';
      else if (q.v === null) m = 'ventes_absentes';
      if (m) { exclure(exclusions, x.id, m); par_reference.push({ id: x.id, marge: nonDisponible(m) }); return; }
      const fl = pire(q.fiabilite, pa.fiabilite, pv.fiabilite), hl = [].concat(q.hypotheses, pa.hypotheses, pv.hypotheses);
      const r = margeRealisee({ ca_ht: { valeur: q.v * pv.v, fiabilite: fl, hypotheses: hl }, cout_ventes_ht: { valeur: q.v * pa.v, fiabilite: fl } });
      par_reference.push({ id: x.id, marge: r });
      ca += q.v * pv.v; cout += q.v * pa.v; n += 1; f = pire(f, fl); hyp = hyp.concat(hl);
    });
    const exc = bilanExclusions(exclusions);
    if (exc.nombre > 0) { f = pire(f, ESTIME); hyp.push('références sans prix exploitable exclues'); }
    const totale = n === 0 ? nonDisponible('ventes_absentes')
      : margeRealisee({ ca_ht: { valeur: ca, fiabilite: f, hypotheses: hyp }, cout_ventes_ht: { valeur: cout, fiabilite: f } });
    return { totale: Object.assign(totale, { references_retenues: n, exclusions: exc }), par_reference };
  }

  // A5. Filtres de la vue d'ensemble. Un seul seuil chiffré : 100 % de couverture. Aucun autre seuil, aucune
  // catégorie de décision (pas de « conserver », « retrait », etc.).
  const FILTRES = Object.freeze([
    Object.freeze({ id: 'couverts', libelle: 'Couverts', regle: 'Couverture des achats par les ventes HT supérieure ou égale à 100 %.', seuil_couverture: 100 }),
    Object.freeze({ id: 'partiellement_couverts', libelle: 'Partiellement couverts', regle: 'Couverture des achats par les ventes HT inférieure à 100 %.', seuil_couverture: 100 }),
    Object.freeze({ id: 'donnees_a_completer', libelle: 'Données à compléter', regle: 'Au moins une valeur de la référence est non disponible.' }),
    // PA-3 mode 1 (Guardian 7779088042, règle 7) : la référence dont le prix d'achat manque ou n'est pas positif.
    Object.freeze({ id: 'prix_achat_a_completer', libelle: 'Prix d\'achat à compléter', regle: 'Le prix d\'achat importé est absent, nul ou négatif.' }),
    Object.freeze({ id: 'sans_vente_observee', libelle: 'Sans vente observée', regle: 'La référence porte le motif « Aucune vente observée ».' }),
    Object.freeze({ id: 'ruptures_identifiees', libelle: 'Ruptures identifiées', regle: 'Stock nul alors que des ventes ont été observées.' }),
  ]);
  const MOTIFS_PRIX_ACHAT_A_COMPLETER = Object.freeze(['prix_achat_absent', 'prix_achat_negatif', 'prix_achat_non_positif', 'prix_achat_inexploitable']);
  // Entrée : { couverture (résultat du moteur, avec achat_couvert_par_les_ventes), etats: [fiabilités], motifs: [codes], stock, ventes_fenetre }. Renvoie les ids des filtres.
  function classerReference(entree) {
    const e = copier(entree || {});
    const ids = [];
    const c = lire(e.couverture);
    // Le statut rendu par le moteur prime ; à défaut, la même règle unique estCouvert.
    const statut = e.couverture && typeof e.couverture.achat_couvert_par_les_ventes === 'boolean'
      ? e.couverture.achat_couvert_par_les_ventes : (c.v === null ? null : estCouvert(c.v));
    if (statut === true) ids.push('couverts');
    if (statut === false) ids.push('partiellement_couverts');
    const etats = (e.etats || []).concat(c.fiabilite === ND && e.couverture !== undefined ? [ND] : []);
    if (etats.indexOf(ND) >= 0) ids.push('donnees_a_completer');
    if ((e.motifs || []).indexOf('aucune_vente_observee') >= 0) ids.push('sans_vente_observee');
    const st = lire(e.stock), ve = lire(e.ventes_fenetre);
    if (st.v !== null && st.v === 0 && ve.v !== null && ve.v > 0) ids.push('ruptures_identifiees');
    if ((e.motifs || []).some(m => MOTIFS_PRIX_ACHAT_A_COMPLETER.indexOf(m) >= 0)) ids.push('prix_achat_a_completer');
    return ids;
  }

  // A7. Délai fournisseur d'un périmètre : une seule valeur s'il est commun, sinon « Délais variables ».
  // Entrée : liste de délais en jours, null quand aucune condition n'est enregistrée (délai supposé).
  function delaisPerimetre(delais) {
    const L = copier(Array.isArray(delais) ? delais : []);
    if (!L.length) return { commun: null, variable: false, suppose: true, libelle: '' };
    let suppose = false;
    const jours = L.map(d => { const x = lire(d); if (x.v === null) { suppose = true; return DELAI_FOURNISSEUR_SUPPOSE; } return x.v; });
    const distincts = uniques(jours.map(String)).map(Number).sort((a, b) => a - b);
    if (distincts.length === 1) {
      return { commun: distincts[0], variable: false, suppose, libelle: 'délai fournisseur ' + (suppose ? 'supposé' : 'connu') + ' : ' + distincts[0] + ' jours' };
    }
    return { commun: null, variable: true, suppose, min: distincts[0], max: distincts[distincts.length - 1], libelle: 'Délais variables' };
  }

  // Q2 (7769198220). Série de couverture d'une commande : CA HT cumulé attribuable, jour par jour depuis la
  // livraison, jusqu'à l'échéance fournisseur. Chaque point est le ca_attribuable rendu par analyserCommande
  // pour les ventes cumulées à ce jour : la page trace la série, elle ne calcule rien.
  //  - entrée : celle d'analyserCommande, avec les ventes observées depuis la livraison et jours_periode ;
  //  - options : { pas (jours entre deux points, 5 par défaut), jours_ecoules (jours déjà réalisés) } ;
  //  - realise (j ≤ jours_ecoules) et projection (j ≥ jours_ecoules) sont deux séries séparées, la seconde
  //    prolonge le rythme observé et vaut au mieux « estime » ;
  //  - point_couverture.j est le jour_de_couverture de delaiAutofinancement, jamais lu sur la courbe ;
  //  - couverture_a_echeance : tauxAutofinancement au dernier point.
  const HORIZON_MAX_JOURS = 365;
  function serieCouverture(entree, options) {
    const e = copier(entree || {});
    const o = copier(options || {});
    const pas = Number.isInteger(o.pas) && o.pas > 0 ? o.pas : 5;
    const ecoules = Number.isFinite(o.jours_ecoules) && o.jours_ecoules > 0 ? o.jours_ecoules : 0;
    const base = analyserCommande(e);
    if (base.montant_net_commande.fiabilite === ND) return nonDisponible(base.montant_net_commande.motif || 'serie_non_calculable');
    if (base.ventes_journalieres.fiabilite === ND) return nonDisponible(base.ventes_journalieres.motif || 'serie_non_calculable');
    if (base.ca_attribuable.fiabilite === ND) return nonDisponible(base.ca_attribuable.motif || 'serie_non_calculable');
    let horizon, fiabHorizon, hypHorizon, delaiSuppose;
    const ech = base.echeance_fournisseur;
    if (ech && ech.fiabilite !== ND) {
      horizon = ech.delai_jours; fiabHorizon = ech.fiabilite; hypHorizon = ech.hypotheses; delaiSuppose = ech.delai_suppose;
    } else if (ech && ech.motif !== 'date_depart_absente') {
      return nonDisponible(ech.motif);
    } else {
      const d = lire(e.delai_fournisseur_jours);
      if (d.v === null) {
        horizon = DELAI_FOURNISSEUR_SUPPOSE; fiabHorizon = ESTIME; delaiSuppose = true;
        hypHorizon = ['délai fournisseur inconnu : ' + DELAI_FOURNISSEUR_SUPPOSE + ' jours supposés'];
      } else if (d.v < 0 || d.v !== Math.round(d.v)) {
        return nonDisponible('delai_incoherent');
      } else {
        horizon = d.v; fiabHorizon = d.fiabilite; hypHorizon = d.hypotheses; delaiSuppose = false;
      }
    }
    if (!(horizon >= 1)) return nonDisponible('serie_non_calculable');
    horizon = Math.min(horizon, HORIZON_MAX_JOURS);
    const vj = base.ventes_journalieres.valeur;
    const champ = e.ventes_observees !== undefined ? 'ventes_observees' : 'ventes_previsionnelles';
    const v0 = lire(e[champ]);
    const jours = [];
    for (let j = 0; j < horizon; j += pas) jours.push(j);
    jours.push(horizon);
    const ec = Math.min(ecoules, horizon);
    if (ec > 0 && jours.indexOf(ec) < 0) { jours.push(ec); jours.sort((a, b) => a - b); }
    const point = (j, f0) => {
      const x = copier(e);
      x[champ] = { valeur: vj * j, fiabilite: f0, hypotheses: v0.hypotheses };
      x.jours_periode = { valeur: Math.max(j, 1), fiabilite: f0 };
      const r = analyserCommande(x).ca_attribuable;
      return r.fiabilite === ND ? { j, ca: null, fiabilite: ND } : { j, ca: r.valeur, fiabilite: r.fiabilite };
    };
    // Le point du jour écoulé porte la fiabilité des ventes observées ; les points intermédiaires du réalisé
    // répartissent ces ventes également sur les jours (estimé), ceux de la projection prolongent le rythme (estimé).
    const fj = j => (j === ec && ec > 0 ? v0.fiabilite : pire(ESTIME, v0.fiabilite));
    const realise = ec > 0 ? jours.filter(j => j <= ec).map(j => point(j, fj(j))) : [];
    const projection = jours.filter(j => j >= ec).map(j => point(j, fj(j)));
    const achat = base.montant_net_commande.valeur;
    const dc = base.delai_autofinancement;
    const jc = dc && dc.fiabilite !== ND ? dc.jour_de_couverture : null;
    const pointCouverture = jc !== null && jc <= horizon
      ? { j: jc, ca: achat, texte: 'Couverture commerciale atteinte vers le ' + jc + 'e jour', jour_de_couverture: jc } : null;
    const dernier = projection[projection.length - 1];
    const aEcheance = tauxAutofinancement({ ca_attribuable_ht: { valeur: dernier.ca, fiabilite: dernier.fiabilite }, montant_ht: base.montant_net_commande });
    const fiab = pire(fiabHorizon, ...realise.concat(projection).map(p => p.fiabilite));
    const hyp = [].concat(base.ca_attribuable.hypotheses, hypHorizon,
      ec > 0 ? ['ventes observées depuis la livraison, réparties également sur les jours écoulés'] : [],
      'ventes journalières constantes sur la période');
    return resultat({ realise, projection }, fiab, hyp, {
      achat_ht: achat, echeance_jour: horizon, delai_suppose: !!delaiSuppose, jours_ecoules: ec,
      realise, projection, point_couverture: pointCouverture, couverture_a_echeance: aEcheance, simulation: base.simulation,
    });
  }

  // ---------- PA-3 mode 1 : projection depuis le dernier relevé de stock (Guardian 7779088042) ----------
  // Formules de la consigne 7778890386, référence par référence. Tout est « Estimé » : c'est une projection.
  // Aucune lecture, aucun DOM : les entrées sont qualifiées ({ valeur, fiabilite, hypotheses }) ou nues (« mesuré »).
  const HORIZON_MODE1_DEFAUT = 30, HORIZONS_MODE1 = Object.freeze([15, 30, 45, 60]);
  const OBSERVATION_MINIMALE = 28, OBSERVATION_ESTIMEE = 7;
  // Ordre de priorité des motifs d'exclusion : un seul motif par référence, le premier qui s'applique.
  // Guardian 7782495493 (B2) : le stock est lu avant le rapprochement ; un stock négatif ou nul est compté comme tel, jamais comme « absent ».
  const ORDRE_EXCLUSIONS_MODE1 = Object.freeze(['service_ou_caisse', 'stock_negatif', 'stock_nul', 'quantites_contradictoires', 'rapprochement_ambigu',
    'rapprochement_absent', 'prix_achat_inexploitable', 'prix_vente_inexploitable']);
  const LIBELLES_EXCLUSIONS_MODE1 = Object.freeze({
    service_ou_caisse: 'Services, montants de recharge (cartes prépayées) et opérations de caisse',
    quantites_contradictoires: 'Quantités contradictoires dans le relevé importé',
    rapprochement_ambigu: 'Rapprochement ambigu',
    rapprochement_absent: 'Sans article correspondant dans les ventes',
    stock_negatif: 'Anomalie de stock à examiner',
    stock_nul: 'Stock nul',
    prix_achat_inexploitable: 'Prix d\'achat à compléter',
    prix_vente_inexploitable: 'Prix de vente à compléter',
  });
  const NATURES_HORS_STOCK = ['service_commercial', 'operation_caisse', 'demarque_perime_casse'];

  function horizonMode1(h) {
    if (h === undefined || h === null || h === '') return HORIZON_MODE1_DEFAUT;
    const n = Number(h);
    return Number.isInteger(n) && n >= 1 ? n : null;
  }
  function periodeJours(p) { return ecartJours(p.debut, p.fin) + 1; }

  // M1-3. Périodes de ventes retenues pour les ventes par jour.
  // e : { date_releve, periodes: [{ debut, fin, lignes (nombre de lignes importées), statut, qualite_degradee }] }.
  // Une période est exclue si elle finit après le relevé, si elle est un doublon, si elle est vide, si elle est
  // dégradée, ou si elle recouvre une période déjà retenue. On remonte depuis le relevé ; on s'arrête dès que
  // 28 jours sont atteints. Une période qui ne touche pas la précédente rend l'historique discontinu.
  function selectionnerPeriodesMode1(e) {
    const x = copier(e || {});
    const dr = typeof x.date_releve === 'string' ? x.date_releve.slice(0, 10) : null;
    if (!lireDate(dr)) return nonDisponible('aucun_releve_stock', [], { retenues: [], exclues: [], duree_jours: 0 });
    const exclues = [], vues = new Set(), candidates = [];
    (x.periodes || []).filter(p => p && lireDate(String(p.debut || '').slice(0, 10)) && lireDate(String(p.fin || '').slice(0, 10)))
      .map(p => Object.assign({}, p, { debut: p.debut.slice(0, 10), fin: p.fin.slice(0, 10) }))
      .sort((a, b) => b.fin.localeCompare(a.fin) || b.debut.localeCompare(a.debut))
      .forEach(p => {
        const cle = p.debut + '_' + p.fin;
        let m = null;
        if (p.fin < p.debut) m = 'lot_vide';
        else if (p.fin > dr) m = 'lot_apres_releve';
        else if (vues.has(cle)) m = 'lot_doublon';
        else if (!(Number(p.lignes) > 0)) m = 'lot_vide';
        else if (p.qualite_degradee) m = 'lot_qualite_degradee';
        vues.add(cle);
        if (m) exclues.push({ debut: p.debut, fin: p.fin, motif: m });
        else candidates.push(p);
      });
    const retenues = [];
    let total = 0, discontinue = false;
    for (const p of candidates) {
      if (total >= OBSERVATION_MINIMALE) break;
      if (retenues.some(r => p.debut <= r.fin && p.fin >= r.debut)) { const m = 'lot_chevauchant'; exclues.push({ debut: p.debut, fin: p.fin, motif: m }); continue; }
      const prec = retenues[retenues.length - 1];
      if (prec && ecartJours(p.fin, prec.debut) !== 1) discontinue = true;
      retenues.push({ debut: p.debut, fin: p.fin, jours: periodeJours(p) });
      total += periodeJours(p);
    }
    const extra = { retenues, exclues, duree_jours: total, debut: retenues.length ? retenues[retenues.length - 1].debut : null,
      fin: retenues.length ? retenues[0].fin : null, date_releve: dr };
    if (total < OBSERVATION_ESTIMEE) return nonDisponible('observation_insuffisante', [], extra);
    const motif = discontinue ? 'observation_discontinue' : (total < OBSERVATION_MINIMALE ? 'observation_courte' : null);
    const hyp = ['ventes observées sur ' + total + ' jours avant le relevé'];
    if (motif) hyp.push(LIBELLES_MOTIFS[motif]);
    return resultat(total, ESTIME, hyp, Object.assign(extra, { motif, unite: 'jours' }));
  }

  // M1-4. Prix d'une référence : ceux de la dernière période retenue qui finit au plus tard au relevé et jamais
  // après la date d'analyse. lignes : [{ fin, pa_ht, pv_ht }] (prix tels qu'importés, HT).
  // Décision du gérant (Guardian 7783603140) : une ligne { hors_circuit: true, debut } vient d'une période
  // products sans lot de ventes ; elle n'identifie la référence et ne donne son prix que si aucune période
  // publiée n'en donne un. Son prix est alors « Estimé », avec l'hypothèse de la période hors circuit.
  function prixMode1(e) {
    const x = copier(e || {});
    const borne = [x.date_releve, x.date_analyse].filter(d => lireDate(d)).sort()[0] || null;
    const valides = (x.lignes || []).filter(y => y && typeof y.fin === 'string' && (!borne || y.fin.slice(0, 10) <= borne))
      .sort((a, b) => b.fin.localeCompare(a.fin));
    const l = valides.filter(y => !y.hors_circuit)[0] || valides[0] || null;
    if (!l) return { pa_ht: nonDisponible('prix_achat_inexploitable'), pv_ht: nonDisponible('prix_vente_inexploitable'), fin: null, hors_circuit: false };
    const hc = !!l.hors_circuit;
    const jj = d => String(d || '').slice(0, 10).split('-').reverse().join('/');
    const h = hc ? ['prix d\'achat d\'une période du ' + jj(l.debut) + ' au ' + jj(l.fin) + ' importée hors circuit d\'import, sans rapport de qualité']
      : ['prix importés de la période finissant le ' + l.fin.slice(0, 10)];
    const f = hc ? ESTIME : MESURE;
    const pa = M.valeurMesuree(l.pa_ht), pv = M.valeurMesuree(l.pv_ht);
    return {
      pa_ht: pa === null ? nonDisponible('prix_achat_inexploitable', h) : resultat(pa, f, h),
      pv_ht: pv === null ? nonDisponible('prix_vente_inexploitable', h) : resultat(pv, f, h),
      fin: l.fin.slice(0, 10), debut: l.debut ? String(l.debut).slice(0, 10) : null, hors_circuit: hc,
    };
  }

  // M1-7. Un seul motif d'exclusion, dans l'ordre de priorité. e : { nature, classe, stock, pa_ht, pv_ht }.
  function exclusionMode1(e) {
    const x = e || {};
    if (x.nature && NATURES_HORS_STOCK.includes(x.nature)) return 'service_ou_caisse';
    const st = lire(x.stock), pa = lire(x.pa_ht), pv = lire(x.pv_ht);
    if (st.v !== null && st.v < 0) return 'stock_negatif';
    if (st.v === null || st.v === 0) return 'stock_nul';
    // Guardian 7780203099 : une clé du relevé dont un doublon du fichier porte une autre quantité est ambiguë.
    if (x.classe === 'ambigu' && x.contradiction) return 'quantites_contradictoires';
    if (x.classe === 'ambigu') return 'rapprochement_ambigu';
    if (x.classe !== 'certain') return 'rapprochement_absent';
    if (pa.v === null || !(pa.v > 0)) return 'prix_achat_inexploitable';
    if (pv.v === null || !(pv.v > 0)) return 'prix_vente_inexploitable';
    return null;
  }

  // M1-1 à M1-8. Projection d'une référence éligible. e : { stock, pa_ht, pv_ht, quantite_vendue, duree_jours,
  // horizon, fractionnable }. Formules de la consigne 7778890386 ; une référence sans vente garde sa valeur entière.
  function projectionMode1(e) {
    const x = copier(e || {});
    const h = horizonMode1(x.horizon);
    if (h === null) return nonDisponible('horizon_invalide');
    const st = lire(x.stock), pa = lire(x.pa_ht), pv = lire(x.pv_ht), q = lire(x.quantite_vendue), d = lire(x.duree_jours);
    const motif = exclusionMode1({ classe: 'certain', stock: x.stock, pa_ht: x.pa_ht, pv_ht: x.pv_ht });
    if (motif) return nonDisponible(motif);
    if (q.v === null || q.v < 0) return nonDisponible('ventes_absentes');
    if (d.v === null || d.v < OBSERVATION_ESTIMEE) return nonDisponible('observation_insuffisante');
    const fr = !!x.fractionnable;
    const hyp = [].concat(st.hypotheses, pa.hypotheses, pv.hypotheses, q.hypotheses, d.hypotheses,
      ['projection : ventes par jour constantes sur ' + h + ' jours (hypothèse)']);
    const valeur = st.v * pa.v;
    const vj = q.v / d.v;
    const sansVente = vj === 0;
    const qte = Math.min(st.v, propre(vj * h));
    const ca = qte * pv.v;
    const seuil = uniteSup(propre(valeur / pv.v), fr);
    const impossible = seuil > st.v + EPS;
    const R = (v, extra) => resultat(v, ESTIME, hyp, extra);
    const delai = sansVente ? nonDisponible('delai_non_determinable', hyp)
      : impossible ? nonDisponible('couverture_impossible_tarif', hyp)
      : R(Math.ceil(propre(seuil / vj) - EPS), { unite: 'jours' });
    return resultat(deuxDecimales(ca / valeur * 100), ESTIME, hyp, {
      unite: '%', horizon: h, sans_vente: sansVente, couverture_impossible: impossible,
      libelle_sans_vente: sansVente ? LIBELLES_MOTIFS.aucune_vente_periode : null,
      motif_tarif: impossible ? 'couverture_impossible_tarif' : null,
      // Valeurs non arrondies, pour que les agrégats n'arrondissent qu'une fois, à la fin.
      brut: { valeur, ca, besoin: Math.max(0, valeur - ca), marge: qte * (pv.v - pa.v), vj, cout_jour: vj * pa.v },
      valeur_stock: montant(valeur, ESTIME, hyp),
      ventes_par_jour: R(propre(vj), { unite: 'unités par jour', duree_jours: d.v }),
      quantite_prevue: R(propre(qte), { unite: 'unités' }),
      ca_prevu: montant(ca, ESTIME, hyp),
      seuil: R(seuil, { unite: 'unités' }),
      delai,
      besoin_residuel: montant(Math.max(0, valeur - ca), ESTIME, hyp),
      stock_residuel: R(propre(st.v - qte), { unite: 'unités' }),
      marge_prevue: montant(qte * (pv.v - pa.v), ESTIME, hyp),
      autonomie: sansVente ? nonDisponible('autonomie_non_calculable', hyp) : R(deuxDecimales(st.v / vj), { unite: 'jours' }),
    });
  }

  // M1-agrégats. lignes : [{ id, exclusion (motif ou null), stock, pa_ht, pv_ht, quantite_vendue, duree_jours, fractionnable }].
  // Σ CA prévu / Σ valeur sur le périmètre éligible commun (jamais une moyenne) ; Σ besoins résiduels avant compensation
  // à part ; une référence exclue est comptée avec sa quantité, jamais valorisée à 0 €.
  function agregerMode1(lignes, options) {
    const o = options || {};
    const h = horizonMode1(o.horizon);
    if (h === null) return nonDisponible('horizon_invalide');
    const exclusions = [], quantites = {}, refs = [];
    let valeur = 0, ca = 0, besoin = 0, marge = 0, coutJour = 0, sansVente = 0, nSansVente = 0, nImpossible = 0, n = 0, hyp = [];
    let horsCircuit = 0, nHorsCircuit = 0;
    (Array.isArray(lignes) ? lignes : []).forEach(l => {
      const x = l || {};
      let m = x.exclusion || null;
      let p = null;
      if (!m) {
        p = projectionMode1(Object.assign({}, x, { horizon: h }));
        if (p.fiabilite === ND) m = p.motif;
      }
      if (m) {
        exclure(exclusions, x.id, m);
        const q = lire(x.stock).v;
        quantites[m] = propre((quantites[m] || 0) + (q === null ? 0 : q));
        refs.push({ id: x.id, exclusion: m, projection: null });
        return;
      }
      const b = p.brut;
      valeur += b.valeur; ca += b.ca; besoin += b.besoin; marge += b.marge; coutJour += b.cout_jour;
      if (p.sans_vente) { sansVente += b.valeur; nSansVente += 1; }
      if (p.couverture_impossible) nImpossible += 1;
      if (x.hors_circuit) { horsCircuit += b.valeur; nHorsCircuit += 1; }
      n += 1; hyp = hyp.concat(p.hypotheses);
      refs.push({ id: x.id, exclusion: null, projection: p });
    });
    const exc = Object.assign(bilanExclusions(exclusions), { quantites });
    const commun = { references_retenues: n, exclusions: exc, horizon: h };
    const base = { references: refs, references_retenues: n, exclusions: exc, horizon: h,
      sans_vente: { nombre: nSansVente }, couverture_impossible: { nombre: nImpossible },
      hors_circuit: { nombre: nHorsCircuit, valeur: deuxDecimales(horsCircuit) } };
    if (n === 0) {
      const nd = nonDisponible(exc.nombre ? Object.keys(exc.par_motif)[0] : 'stock_absent', [], commun);
      return Object.assign(base, { valeur_stock: nd, ca_prevu: nd, couverture_globale: nd, besoin_cumule: nd, solde: nd,
        marge_prevue: nd, autonomie_globale: nd, valeur_sans_vente: nd });
    }
    return Object.assign(base, {
      valeur_stock: montant(valeur, ESTIME, hyp, commun),
      ca_prevu: montant(ca, ESTIME, hyp, commun),
      couverture_globale: resultat(deuxDecimales(ca / valeur * 100), ESTIME, hyp, Object.assign({ unite: '%' }, commun)),
      besoin_cumule: montant(besoin, ESTIME, hyp, Object.assign({ libelle: 'Somme des besoins résiduels avant compensation' }, commun)),
      solde: montant(ca - valeur, ESTIME, hyp, commun),
      marge_prevue: montant(marge, ESTIME, hyp, commun),
      autonomie_globale: coutJour > 0 ? resultat(deuxDecimales(valeur / coutJour), ESTIME, hyp, Object.assign({ unite: 'jours' }, commun))
        : nonDisponible('autonomie_non_calculable', hyp, commun),
      valeur_sans_vente: montant(sansVente, ESTIME, hyp, Object.assign({ libelle: 'Dont sans vente observée', nombre: nSansVente }, commun)),
    });
  }

  // M1-graphique. Série cumulée depuis la date du relevé : CA prévu cumulé jour par jour, plafonné à la valeur
  // du stock ; une ligne horizontale à la valeur ; le marqueur de fin est l'horizon (hypothèse), jamais une échéance.
  // lignes : celles d'agregerMode1 ; o : { date_releve, horizon }.
  function serieMode1(lignes, options) {
    const o = options || {};
    const h = horizonMode1(o.horizon);
    if (h === null) return nonDisponible('horizon_invalide');
    if (!lireDate(o.date_releve)) return nonDisponible('aucun_releve_stock');
    const ag = agregerMode1(lignes, { horizon: h });
    if (ag.valeur_stock.fiabilite === ND) return nonDisponible('serie_non_calculable', [], { agregat: ag });
    // Guardian 7783579709 (règle 4) : o.reference restreint la série à une seule référence (couverture
    // économique de la référence choisie) ; la ligne horizontale est alors la valeur de cette référence.
    const ref = o.reference === undefined || o.reference === null ? null : o.reference;
    const ri = ref === null ? -1 : ag.references.findIndex(r => r.id === ref);
    if (ref !== null && (ri < 0 || !ag.references[ri].projection)) {
      return nonDisponible(ri < 0 ? 'serie_non_calculable' : ag.references[ri].exclusion, [], { agregat: ag });
    }
    const elig = (Array.isArray(lignes) ? lignes : []).filter((l, i) => ag.references[i] && ag.references[i].projection && (ri < 0 || i === ri))
      .map(l => ({ st: lire(l.stock).v, pv: lire(l.pv_ht).v, vj: lire(l.quantite_vendue).v / lire(l.duree_jours).v }));
    const pRef = ri < 0 ? null : ag.references[ri].projection;
    const plafond = pRef ? pRef.valeur_stock.valeur : ag.valeur_stock.valeur;
    const points = [];
    let couvert = null;
    for (let j = 0; j <= h; j++) {
      const brut = elig.reduce((s, r) => s + Math.min(r.st, propre(r.vj * j)) * r.pv, 0);
      const v = deuxDecimales(Math.min(plafond, brut));
      if (couvert === null && brut >= plafond - EPS) couvert = j;
      points.push({ jour: j, date: ajouterJours(o.date_releve, j), ca_cumule: v });
    }
    return resultat(points, ESTIME, pRef ? pRef.hypotheses : ag.valeur_stock.hypotheses, {
      date_origine: o.date_releve, horizon: h, ligne_valeur: plafond, points, reference: ref,
      synthese: pRef ? { valeur: pRef.valeur_stock, ca_prevu: pRef.ca_prevu, marge_prevue: pRef.marge_prevue,
        stock_residuel: pRef.stock_residuel, besoin: pRef.besoin_residuel } : null,
      point_couverture: couvert === null ? null : { jour: couvert, date: ajouterJours(o.date_releve, couvert) },
      marqueur_fin: { jour: h, date: ajouterJours(o.date_releve, h), libelle: 'Horizon de ' + h + ' jours (hypothèse)' },
      agregat: ag,
    });
  }

  // M1-vue (Guardian 7783579709, règles 3 et 5). Lecture du mode 1 pour la vue d'ensemble, une ligne par
  // référence du relevé, analysable ou exclue avec son motif. Situation et filtres sont décidés ici, jamais
  // dans la page ; les compteurs sont ceux des filtres sur ces lignes, jamais sur des lignes de ventes.
  //  - couvert : ventes prévues ≥ valeur ; partiel : ventes prévues < valeur ; sans_vente ; couverture_impossible ;
  //    non_determinee : la référence est exclue, avec son motif ;
  //  - a_examiner : références à besoin résiduel > 0 (sans vente comprises), par valeur immobilisée décroissante.
  const SITUATIONS_MODE1 = Object.freeze({
    couvert: 'Couvert', partiel: 'Partiel', sans_vente: 'Aucune vente observée',
    couverture_impossible: 'Couverture impossible', non_determinee: 'Non déterminée',
  });
  // Guardian 7783579709 : le stock négatif reste visible au périmètre, avec ce libellé.
  const LIBELLE_STOCK_NEGATIF_MODE1 = 'anomalie de stock à examiner.';
  // Simulateur prérempli depuis le relevé : ventes de la période d'observation ramenées à 30 jours (Estimé).
  // Entrée : { quantite_vendue, duree_jours }. Renvoie un nombre à deux décimales, ou null si non calculable.
  function ventes30jMode1(e) {
    const x = e || {};
    const q = lire(x.quantite_vendue).v, d = lire(x.duree_jours).v;
    if (q === null || d === null || !(d > 0) || q < 0) return null;
    return deuxDecimales(q / d * 30);
  }
  const FILTRES_MODE1 = Object.freeze(['couverts', 'partiellement_couverts', 'donnees_a_completer', 'prix_achat_a_completer', 'sans_vente_observee']);
  function phraseMode1(code, h) {
    const a = 'à l\'horizon de ' + h + ' jours';
    if (code === 'sans_vente') return 'Aucune vente observée sur la période : ' + a + ', la valeur du stock relevé reste entière.';
    if (code === 'couverture_impossible') return 'Le prix de vente ne permet pas de couvrir la valeur du stock relevé ' + a + '.';
    if (code === 'partiel') return 'Les ventes prévues ne couvrent qu\'une partie de la valeur du stock relevé ' + a + '.';
    if (code === 'couvert') return 'Les ventes prévues couvrent la valeur du stock relevé ' + a + '.';
    return '';
  }
  // PA-6 (Guardian 7788792425, E) : UN SEUL ordre pour la liste « À examiner » et le tableau : valeur immobilisée décroissante, puis besoin
  // résiduel décroissant, puis libellé normalisé (sans casse, sans accents, espaces réduits), puis identifiant (ordre total, stable).
  // La page n'a aucun tri propre pour ces égalités : elle appelle cette fonction.
  const LIBELLE_REGLE_A_EXAMINER_MODE1 = 'Références dont le besoin résiduel est supérieur à zéro, classées par valeur immobilisée décroissante.';
  function libelleNormalise(t) { return String(t === null || t === undefined ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function comparerReferencesMode1(a, b) {
    const x = a || {}, y = b || {};
    const d1 = (y.valeur_brute || 0) - (x.valeur_brute || 0); if (Math.abs(d1) > EPS) return d1 < 0 ? -1 : 1;
    const d2 = (y.besoin_brut || 0) - (x.besoin_brut || 0); if (Math.abs(d2) > EPS) return d2 < 0 ? -1 : 1;
    const l1 = libelleNormalise(x.libelle), l2 = libelleNormalise(y.libelle);
    if (l1 !== l2) return l1 < l2 ? -1 : 1;
    const i1 = String(x.id), i2 = String(y.id); return i1 < i2 ? -1 : i1 > i2 ? 1 : 0;
  }
  // Fiabilités des valeurs préremplies du simulateur depuis le relevé : UNE lecture, la même pour le champ et pour la phrase de préremplissage.
  // Le stock relevé est un stock théorique importé : Estimé (jamais Mesuré) ; le prix d'achat est Estimé s'il vient d'une période hors circuit d'import.
  function fiabilitesSimulateurMode1(ligne) {
    const l = ligne || {};
    return { stock_initial: 'estime', prix_achat_ht: l.hors_circuit ? 'estime' : 'mesure', prix_vente_ht: 'mesure', ventes_30j: 'estime' };
  }
  /* Diagnostic GLOBAL de la Vue d'ensemble (Guardian 7792179740) : une phrase du moteur, sans causalité inventée, avec les valeurs des cartes et du tableau.
     X = couverture globale (carte Financement), N = références à examiner (compteur de Décider), S = parmi elles, celles sans vente observée. */
  function diagnosticGlobalMode1(agregat, vue) {
    const cv = agregat && agregat.couverture_globale, v = vue || {};
    if (!cv || cv.fiabilite === 'non_disponible' || cv.valeur === null || cv.valeur === undefined || !Number.isFinite(cv.valeur) || !v.horizon) return null;
    const r = Math.round(cv.valeur * 10) / 10, x = r.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 });
    const liste = v.a_examiner || [], n = liste.length, sv = liste.filter(l => l.situation && l.situation.code === 'sans_vente').length;
    const NB = '\u00a0', debut = 'À l\'horizon de ' + v.horizon + NB + 'jours, les ventes prévues couvrent ' + x + NB + '% de la valeur du stock relevé. ';
    const phrase = n === 0 ? debut + 'Aucune référence n\'a de besoin résiduel.'
      : debut + n + NB + (n > 1 ? 'références ont' : 'référence a') + ' un besoin résiduel' + (sv > 0 ? ', dont ' + sv + NB + 'sans vente observée' : '') + '.';
    return { phrase, couverture: cv.valeur, a_examiner: n, sans_vente: sv, horizon: v.horizon };
  }
  function vueMode1(agregat, libelles) {
    const ag = agregat || {}, L = libelles || {};
    const h = ag.horizon;
    const lignes = (ag.references || []).map(r => {
      const p = r.projection;
      if (!p) {
        const m = r.exclusion;
        const filtres = [];
        if (m === 'rapprochement_ambigu' || m === 'quantites_contradictoires') filtres.push('donnees_a_completer');
        if (MOTIFS_PRIX_ACHAT_A_COMPLETER.indexOf(m) >= 0) filtres.push('prix_achat_a_completer');
        return { id: r.id, libelle: L[r.id] || '', exclusion: m, situation: { code: 'non_determinee', libelle: SITUATIONS_MODE1.non_determinee,
          motif: LIBELLES_EXCLUSIONS_MODE1[m] || LIBELLES_MOTIFS[m] || m }, filtres, besoin_brut: 0, valeur_brute: 0 };
      }
      const code = p.sans_vente ? 'sans_vente' : p.couverture_impossible ? 'couverture_impossible'
        : (p.brut.ca >= p.brut.valeur - EPS ? 'couvert' : 'partiel');
      const filtres = code === 'couvert' ? ['couverts'] : code === 'sans_vente' ? ['sans_vente_observee'] : ['partiellement_couverts'];
      return { id: r.id, libelle: L[r.id] || '', exclusion: null, situation: { code, libelle: SITUATIONS_MODE1[code], motif: null }, filtres,
        valeur: p.valeur_stock, ca_prevu: p.ca_prevu, marge_prevue: p.marge_prevue, besoin: p.besoin_residuel,
        stock_residuel: p.stock_residuel, autonomie: p.autonomie, couverture: resultat(p.valeur, p.fiabilite, p.hypotheses, { unite: '%' }),
        phrase: phraseMode1(code, h), besoin_brut: p.brut.besoin, valeur_brute: p.brut.valeur };
    });
    const compteurs = {};
    FILTRES_MODE1.forEach(f => { compteurs[f] = lignes.filter(l => l.filtres.indexOf(f) >= 0).length; });
    const aExaminer = lignes.filter(l => !l.exclusion && l.besoin_brut > EPS)
      .sort(comparerReferencesMode1);
    return { horizon: h, lignes, compteurs, a_examiner: aExaminer, prioritaire: aExaminer[0] || null };
  }

  // M1-2. Contexte du relevé : date, âge en jours (sans seuil de couleur), période couverte, analyse historique.
  function contexteMode1(e) {
    const x = e || {};
    const h = horizonMode1(x.horizon);
    if (!lireDate(x.date_releve)) return nonDisponible('aucun_releve_stock');
    const auj = lireDate(x.aujourdhui) ? x.aujourdhui : null;
    const fin = h === null ? null : ajouterJours(x.date_releve, h);
    const age = auj ? ecartJours(x.date_releve, auj) : null, jj = x.date_releve.split('-').reverse().join('/');
    // Guardian 7782495493 (B5) : un relevé du jour n'est pas un stock ancien ; l'avertissement porte l'âge dès un jour.
    const libelle = age === 0 ? 'Stock relevé aujourd\'hui (' + jj + ')'
      : age !== null && age >= 1 ? 'Stock relevé le ' + jj + ', il y a ' + age + ' jour' + (age > 1 ? 's' : '') + ' : ce n\'est pas le stock d\'aujourd\'hui'
        : 'Stock relevé le ' + jj + ', ce n\'est pas le stock d\'aujourd\'hui';
    return resultat(x.date_releve, MESURE, [], {
      date_releve: x.date_releve, age_jours: age,
      horizon: h, fin_horizon: fin, historique: !!(auj && fin && fin < auj), libelle,
    });
  }

  const api = {
    MESURE, ESTIME, SIMULE, NON_DISPONIBLE: ND, ETATS, LIBELLES_ETATS, LIBELLES_MOTIFS,
    LIBELLES_AGREGATS, FILTRES, SEUIL_COUVERTURE, FENETRE_AUTONOMIE, HISTORIQUE_MINIMAL,
    agregerCommandes, autonomieGlobale, margesPeriode, classerReference, delaisPerimetre, serieCouverture, estCouvert,
    VOCABULAIRE, LIBELLES_SITUATION, LIBELLES_STATUT, LIBELLE_METHODE_FIFO, METHODE_FIFO, DELAI_FOURNISSEUR_SUPPOSE,
    versCentimes, uniteSup, uniteInf,
    margeUnitaire, margeRealisee, tauxMarge, tauxMarque,
    ventesJournalieres, lecturesVentes,
    couvertureStock, valeurStock, margePotentielle,
    montantCommande, seuilAutofinancement, tauxAutofinancement, besoinResiduel,
    echeanceFournisseur, delaiAutofinancement, couvertureReelle, avanceRetard,
    stockResiduel, valeurResiduelle, plafondFinancable, volumeMargeEgale,
    stockInitialEstime, modifierStockInitial,
    analyserCommande, comparerScenarios,
    HORIZON_MODE1_DEFAUT, HORIZONS_MODE1, OBSERVATION_MINIMALE, OBSERVATION_ESTIMEE, ORDRE_EXCLUSIONS_MODE1,
    LIBELLES_EXCLUSIONS_MODE1, NATURES_HORS_STOCK,
    horizonMode1, selectionnerPeriodesMode1, prixMode1, exclusionMode1, projectionMode1, agregerMode1, serieMode1, contexteMode1,
    SITUATIONS_MODE1, FILTRES_MODE1, vueMode1, comparerReferencesMode1, diagnosticGlobalMode1, libelleNormalise, fiabilitesSimulateurMode1, LIBELLE_REGLE_A_EXAMINER_MODE1, ventes30jMode1, LIBELLE_STOCK_NEGATIF_MODE1,
  };
  global.NexusAchatsMoteur = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
