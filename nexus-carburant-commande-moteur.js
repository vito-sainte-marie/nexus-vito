// NEXUS — Moteur Commande Carburant (24/08/2026)
//
// Origine : cahier fonctionnel/technique complet transmis par Frédéric
// ("NEXUS — Moteur Commande Carburant"), 38 sections. Décisions de portée
// actées avec Frédéric avant tout code (AskUserQuestion) :
//   - Construction complète dès ce lot (§37 "Phase 3"), pas de phase
//     d'observation silencieuse préalable.
//   - §17-19 (optimisation tarifaire mensuelle) explicitement REPORTÉE à un
//     lot séparé — ce moteur ne compare jamais un prix futur à un prix
//     actuel, il n'en a même pas connaissance en entrée.
//   - GNR posé dès maintenant comme un 3ᵉ carburant à part entière du
//     moteur (même logique que SP95/GO), mais désactivé
//     (station_config.cuves_carburants.gnr.actif = false, migration
//     carburant_commande_schema_v1) — pompe indisponible. Le jour où elle
//     redevient active, aucune modification de CE fichier n'est nécessaire.
//
// Fichier PUR (Article 11 : un moteur ne touche jamais Supabase/le DOM) —
// toutes les fonctions reçoivent des données déjà chargées par l'appelant
// (nexus-carburant-commande-donnees.js) et ne font que calculer. Réutilise
// directement NexusCarburantMoteur (nexus-carburant-moteur.js, doit être
// chargé AVANT ce fichier) pour tout ce qui existe déjà : autonomie
// (calculerAutonomieJours/statutAutonomie), capacité/remplissage
// (pourcentageRemplissage/capaciteTotale), fuseau horaire
// (instantLocalVersUTC) — jamais une deuxième version de ces calculs ici.
//
// Principe cadre (§1/§38 du cahier) : NEXUS ne réagit pas à un stock
// devenu faible — il identifie À L'AVANCE le meilleur moment pour
// commander, en tenant compte du stock réel, des ventes attendues, des
// jours de livraison, de la réserve de sécurité, des capacités
// disponibles et des commandes déjà engagées. Le moteur recommande, le
// manager décide (§1, §31-33 côté écran — pas dans ce fichier).
//
// Article 5 rappelé explicitement pour ce lot : chaque seuil marqué
// "provisoire" ci-dessous est une estimation raisonnable documentée, pas
// une valeur validée par plusieurs semaines de recul réel (le moteur
// n'existait pas avant ce jour) — à recalibrer avec Frédéric une fois
// l'historique de décisions réelles disponible (§35, mesure de
// performance future).
// ------------------------------------------------------------

(function (global) {
  'use strict';

  // ============================================================
  // A. CALENDRIER — jours de livraison, cutoff, jours fériés (§4 du cahier)
  // ============================================================

  function ajouterJoursISO(dateISO, n) {
    const d = new Date(`${dateISO}T12:00:00Z`); // midi UTC : jamais de bascule de jour par arrondi de fuseau
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  // Liste des dates [debutISOInclus, finISOExclu) — jamais plus de 400
  // jours d'un coup (filet de sécurité, évite une boucle quasi infinie sur
  // une paire de dates inversée par erreur d'appelant).
  function joursEntre(debutISOInclus, finISOExclu) {
    const dates = [];
    let cursor = debutISOInclus;
    let garde = 0;
    while (cursor < finISOExclu && garde < 400) {
      dates.push(cursor);
      cursor = ajouterJoursISO(cursor, 1);
      garde++;
    }
    return dates;
  }

  // 1=lundi ... 7=dimanche (convention ISO déjà utilisée ailleurs dans
  // NEXUS, ex. inventaire_categories.jours_rotation).
  function jourSemaineIso(dateISO) {
    const dow = new Date(`${dateISO}T12:00:00Z`).getUTCDay();
    return dow === 0 ? 7 : dow;
  }

  // `config` = station_config.carburant_commande_config ({ jours_livraison_iso,
  // cutoff_heure, ... }). `joursFeriesISO` = dates (YYYY-MM-DD) déjà lues
  // dans inventaire_calendrier_site (table générique de jours fériés/
  // vacances du site, réutilisée telle quelle — Article 11, jamais une
  // deuxième table de jours fériés créée pour ce lot).
  function estJourLivraisonPossible(dateISO, config, joursFeriesISO) {
    if (!config || !config.jours_livraison_iso) return false;
    if (!config.jours_livraison_iso.includes(jourSemaineIso(dateISO))) return false;
    if ((joursFeriesISO || []).includes(dateISO)) return false;
    return true;
  }

  // Premier jour de livraison possible STRICTEMENT après `dateDepartISO` —
  // jamais le jour même (le camion n'arrive jamais le jour de la commande,
  // §4 : "commande avant 11h -> livraison le PROCHAIN jour de livraison
  // disponible"). Borné à 21 jours de recherche : au-delà, la config est
  // probablement incohérente (aucun jour de livraison autorisé) — retourne
  // null plutôt qu'une boucle qui tournerait longtemps pour rien.
  function prochainJourLivraisonPossible(dateDepartISO, config, joursFeriesISO) {
    let cursor = dateDepartISO;
    for (let i = 0; i < 21; i++) {
      cursor = ajouterJoursISO(cursor, 1);
      if (estJourLivraisonPossible(cursor, config, joursFeriesISO)) return cursor;
    }
    return null;
  }

  // 06/09/2026 — décision-2.md (précision canonique de Frédéric) : un jour
  // de LIVRAISON n'est pas un jour de COMMANDE. `config.jours_commande_iso`
  // est un champ OPTIONNEL distinct de `jours_livraison_iso` (audit
  // CARBURANTS-PERFORMANCE-AUDIT-COMMANDE-20260906, §E1/point non prouvé :
  // "ne doit pas devenir un if(samedi) codé en dur"). Retourne `null` quand
  // le champ est absent — c'est le signal explicite de compatibilité
  // ascendante utilisé par `calculerFenetreLivraison` ci-dessous pour
  // préserver, INCHANGÉ, le comportement historique de tout site qui n'a
  // pas encore ce champ (decision-2.md condition 3 : "si absent, préserver
  // le comportement historique plutôt que modifier silencieusement tous les
  // sites").
  function estJourCommandePossible(dateISO, config, joursFeriesISO) {
    if (!config || config.jours_commande_iso == null) return null;
    if (!config.jours_commande_iso.includes(jourSemaineIso(dateISO))) return false;
    if ((joursFeriesISO || []).includes(dateISO)) return false;
    return true;
  }

  // Premier jour de commande possible STRICTEMENT après `dateDepartISO` —
  // même garde-fou de recherche (21 jours) que `prochainJourLivraisonPossible`
  // ci-dessus, jamais une boucle qui tournerait longtemps pour une config
  // incohérente.
  function prochainJourCommandePossibleApres(dateDepartISO, config, joursFeriesISO) {
    let cursor = dateDepartISO;
    for (let i = 0; i < 21; i++) {
      cursor = ajouterJoursISO(cursor, 1);
      if (estJourCommandePossible(cursor, config, joursFeriesISO) === true) return cursor;
    }
    return null;
  }

  // Fenêtre "fin de mois" (25/08/2026, retour de Frédéric : "Mode normal du
  // mois" vs "Mode fin de mois") — les JOURS_FIN_MOIS derniers jours
  // calendaires du mois, quelle que soit sa longueur (28/29/30/31 j).
  // Valeur provisoire (Frédéric a choisi cette option plutôt qu'un champ
  // configurable par site, 25/08/2026) — à recalibrer si un site a un cycle
  // fournisseur différent. Calculée en LOCAL, jamais en UTC (une date-only
  // ISO comme 'YYYY-MM-DD' n'a pas de fuseau propre — traitée comme un
  // calendrier civil, cohérent avec `ajouterJoursISO`/`jourSemaineIso`
  // ci-dessus, qui utilisent déjà midi UTC pour ne jamais basculer de jour).
  const JOURS_FIN_MOIS = 5;
  function nombreJoursDansLeMois(dateISO) {
    const [an, mo] = dateISO.split('-').map(Number);
    // Jour 0 du mois SUIVANT = dernier jour du mois courant (astuce classique,
    // fiable même pour février/années bissextiles — Date gère déjà ça).
    return new Date(Date.UTC(an, mo, 0)).getUTCDate();
  }
  function estFinDeMois(dateISO, joursFinMois) {
    if (!dateISO) return false;
    const jours = joursFinMois || JOURS_FIN_MOIS;
    const jourDuMois = Number(dateISO.split('-')[2]);
    const dernierJour = nombreJoursDansLeMois(dateISO);
    return jourDuMois > dernierJour - jours;
  }

  // Fenêtre de livraison si une commande est passée à `dateCommandeISO`
  // `heureCommandeHHMM` (§4, exemple vendredi §13 ; précisé par decision-2.md
  // du 06/09/2026 — CARBURANTS-PERFORMANCE-CORRECTION-COMMANDE-20260906).
  //
  // Compatibilité ascendante stricte (decision-2.md condition 3) : quand
  // `config.jours_commande_iso` est absent, ce bloc reproduit EXACTEMENT la
  // formule historique (avant le cutoff, la recherche part du jour de
  // commande lui-même ; après le cutoff, la commande est traitée comme si
  // elle avait été passée le lendemain) — aucun site déjà en production
  // n'est affecté par ce lot.
  //
  // Quand `jours_commande_iso` est configuré, la commandabilité du jour
  // lui-même est vérifiée EN PLUS du cutoff (audit E1 : un jour de livraison
  // n'est pas nécessairement un jour où l'on peut encore passer commande) :
  // - jour de commande valide + avant cutoff -> jour effectif = ce jour ;
  // - jour de commande valide mais cutoff dépassé, OU jour non commandable
  //   (week-end/férié) -> jour effectif = le PROCHAIN jour de commande
  //   ouvrable (jamais un simple jour calendaire +1, jamais le jour même).
  // La livraison se calcule ensuite normalement, à partir de ce jour effectif
  // (§4 : jamais le jour même).
  // Jours qui bloquent commande ET livraison : fériés plus fermetures saisies. Liste de fermetures
  // absente ou vide : exactement la liste des fériés (comportement historique).
  function unionJours(a, b) {
    if (!b || !b.length) return a;
    return Array.from(new Set([...(a || []), ...b]));
  }

  function calculerFenetreLivraison({ dateCommandeISO, heureCommandeHHMM, config, joursFeriesISO: joursFeriesBruts, joursFermesISO }) {
    const joursFeriesISO = unionJours(joursFeriesBruts, joursFermesISO);
    if (!config) return { avantCutoff: null, dateEffective: null, livraisonISO: null, commandableMaintenant: null, motifNonCommandable: null };

    const heure = heureCommandeHHMM || '00:00';
    const cutoff = config.cutoff_heure || '11:00';
    const avantCutoff = heure < cutoff;

    if (config.jours_commande_iso == null) {
      // Comportement historique inchangé — aucune gate de commandabilité.
      const dateEffective = avantCutoff ? dateCommandeISO : ajouterJoursISO(dateCommandeISO, 1);
      const livraisonISO = prochainJourLivraisonPossible(dateEffective, config, joursFeriesISO);
      return { avantCutoff, dateEffective, livraisonISO, commandableMaintenant: null, motifNonCommandable: null };
    }

    const jourEstCommandable = estJourCommandePossible(dateCommandeISO, config, joursFeriesISO) === true;
    const commandableMaintenant = jourEstCommandable && avantCutoff;
    let dateEffective, motifNonCommandable;
    if (commandableMaintenant) {
      dateEffective = dateCommandeISO;
      motifNonCommandable = null;
    } else if (!jourEstCommandable) {
      dateEffective = prochainJourCommandePossibleApres(dateCommandeISO, config, joursFeriesISO);
      motifNonCommandable = 'jour_non_commandable';
    } else {
      dateEffective = prochainJourCommandePossibleApres(dateCommandeISO, config, joursFeriesISO);
      motifNonCommandable = 'cutoff_depasse';
    }
    const livraisonISO = dateEffective ? prochainJourLivraisonPossible(dateEffective, config, joursFeriesISO) : null;
    return { avantCutoff, dateEffective, livraisonISO, commandableMaintenant, motifNonCommandable };
  }

  // ============================================================
  // B. PRÉVISION PONDÉRÉE DE CONSOMMATION (§8 du cahier)
  // ============================================================

  // Sous ce nombre de points same-jour-de-semaine, la prévision reste
  // "à confirmer" plutôt que "fiable" (provisoire — §28/§29).
  const SEUIL_POINTS_JOUR_SEMAINE_FIABLE = 3;

  // Exclusion des journées manifestement atypiques (27/08/2026, nouvelle
  // règle de Frédéric §5 : "exclusion des journées manifestement
  // atypiques") — jamais une exclusion arbitraire : une valeur n'est
  // écartée que si elle s'écarte fortement (moins de 40% ou plus de 250% de
  // la médiane du groupe comparé) de ce que les autres jours comparables
  // montrent. Seuils provisoires (même discipline que les autres constantes
  // "à recalibrer" de ce fichier, Article 5). Appliquée UNIQUEMENT à partir
  // de 3 points disponibles — en dessous, exclure quoi que ce soit
  // reviendrait à choisir arbitrairement quelle valeur croire ; avec moins
  // de 3 points, toutes les valeurs sont conservées telles quelles.
  function exclureJoursAtypiques(valeurs) {
    if (!valeurs || valeurs.length < 3) return valeurs || [];
    const med = median(valeurs);
    if (!med) return valeurs;
    const retenues = valeurs.filter(v => v >= med * 0.4 && v <= med * 2.5);
    return retenues.length ? retenues : valeurs; // jamais une liste vide par excès de filtrage
  }

  // Moyenne "haute" prudente (27/08/2026, nouvelle règle de Frédéric §5 —
  // méthode choisie avec Frédéric : moyenne des 2 valeurs les plus hautes
  // parmi les jours comparables retenus) — jamais une moyenne symétrique
  // qui sous-estimerait une tendance à la hausse (ex. cahier de Frédéric :
  // mardis SP 2850/3100/3250/3300/3450 -> retient (3300+3450)/2 = 3375,
  // pas la moyenne plate ~3190). Avec un seul point retenu, c'est ce point
  // qui sert de prévision ; avec zéro point, null (Article 5, jamais un
  // chiffre inventé).
  function moyenneHauteDeuxMeilleures(valeurs) {
    if (!valeurs || !valeurs.length) return null;
    const top = [...valeurs].sort((a, b) => b - a).slice(0, 2);
    return top.reduce((s, v) => s + v, 0) / top.length;
  }

  // `historiqueParJour` = [{ date: 'YYYY-MM-DD', ventes: { go, sp95, gnr } }],
  // déjà chargé et agrégé par l'appelant (une ligne par jour, litrage
  // sommé — même granularité que sommerVentesPeriode côté moteur
  // Carburants existant). Prévision "prudente" du MÊME jour de semaine que
  // `dateCibleISO`, strictement antérieure à cette date, sur les N dernières
  // occurrences (priorité aux semaines récentes, §5), après exclusion des
  // journées atypiques, en retenant la moyenne des 2 meilleures plutôt
  // qu'une moyenne plate — priorité 1 du cahier §8/§5 ("il vaut mieux
  // regarder les derniers samedis comparables que la moyenne lundi->
  // dimanche", et ne jamais sous-estimer par prudence excessive).
  function moyennePondereeMemeJourSemaine(historiqueParJour, carburant, dateCibleISO, maxOccurrences) {
    const max = maxOccurrences || 8;
    const jourCible = jourSemaineIso(dateCibleISO);
    const candidats = (historiqueParJour || [])
      .filter(j => j && j.date < dateCibleISO && j.ventes && j.ventes[carburant] != null && jourSemaineIso(j.date) === jourCible)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, max);
    if (!candidats.length) return { moyenne: null, nbPoints: 0 };
    const valeurs = candidats.map(j => j.ventes[carburant]);
    const retenues = exclureJoursAtypiques(valeurs);
    return { moyenne: moyenneHauteDeuxMeilleures(retenues), nbPoints: candidats.length };
  }

  // Moyenne simple des N derniers jours AVEC donnée (jamais diluée par des
  // jours sans litrage — même discipline que chargerConsommationJournaliereMoyenne
  // déjà existant dans nexus-carburant-donnees.js) — priorité 2 du cahier
  // §8 ("comportement récent").
  function moyenneRecente(historiqueParJour, carburant, dateCibleISO, joursFenetre) {
    const fenetre = joursFenetre || 7;
    const candidats = (historiqueParJour || [])
      .filter(j => j && j.date < dateCibleISO && j.ventes && j.ventes[carburant] != null)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, fenetre);
    if (!candidats.length) return { moyenne: null, nbPoints: 0 };
    const somme = candidats.reduce((s, j) => s + j.ventes[carburant], 0);
    return { moyenne: somme / candidats.length, nbPoints: candidats.length };
  }

  // Moyenne des jours fériés historiques connus (priorité 4 du cahier §8) —
  // `joursFeriesHistoriquesISO` : toutes les dates fériées passées connues
  // (pas seulement à venir). Retourne null si aucun jour férié passé n'a de
  // litrage capté — cas normal pour un site jeune (Article 5, jamais une
  // estimation inventée faute de mieux).
  function moyenneJoursFeries(historiqueParJour, carburant, joursFeriesHistoriquesISO) {
    const set = new Set(joursFeriesHistoriquesISO || []);
    const candidats = (historiqueParJour || []).filter(j => j && set.has(j.date) && j.ventes && j.ventes[carburant] != null);
    if (!candidats.length) return { moyenne: null, nbPoints: 0 };
    const somme = candidats.reduce((s, j) => s + j.ventes[carburant], 0);
    return { moyenne: somme / candidats.length, nbPoints: candidats.length };
  }

  // Prévision d'UN jour. Un jour férié avec au moins un point d'historique
  // férié utilise CETTE moyenne en priorité (jamais mélangée au calcul
  // jour-de-semaine normal — un férié n'est structurellement pas comparable
  // à un mardi ordinaire), confiance plafonnée à 'a_confirmer' (peu de
  // points en pratique). Sinon (27/08/2026, nouvelle règle de Frédéric §5 —
  // remplace l'ancien blend 65%/35% avec une tendance récente TOUS JOURS
  // CONFONDUS) : le jour-de-semaine comparable est utilisé SEUL dès qu'il
  // existe, jamais dilué par "la moyenne de tous les jours" (citation
  // explicite de Frédéric : "NEXUS ne prend pas la moyenne globale de tous
  // les jours. Il regarde les mardis comparables.") — la tendance récente
  // générale (`moyenneRecente`) ne sert plus que de DERNIER REPLI, quand
  // aucun historique du même jour de semaine n'existe encore pour ce
  // carburant (site jeune) ; si aucun des deux n'existe, la prévision est
  // 'non_calculable' — jamais un chiffre à partir de rien (Article 5).
  function prevoirConsommationJour({ historiqueParJour, carburant, dateCibleISO, estJourFerie, joursFeriesHistoriquesISO }) {
    if (estJourFerie) {
      const ferie = moyenneJoursFeries(historiqueParJour, carburant, joursFeriesHistoriquesISO);
      if (ferie.moyenne != null) {
        return { prevision: ferie.moyenne, methode: 'moyenne_jours_feries', confiance: 'a_confirmer', detail: { ferie } };
      }
      // Aucun historique férié -> repli sur le calcul normal ci-dessous,
      // mais jamais présenté comme 'fiable' (un jour férié reste
      // structurellement différent d'un jour ordinaire).
    }
    const memeJour = moyennePondereeMemeJourSemaine(historiqueParJour, carburant, dateCibleISO);
    if (memeJour.moyenne != null) {
      const confiance = memeJour.nbPoints >= SEUIL_POINTS_JOUR_SEMAINE_FIABLE && !estJourFerie ? 'fiable' : 'a_confirmer';
      return { prevision: memeJour.moyenne, methode: 'meme_jour_semaine_prudent', confiance, detail: { memeJour } };
    }
    const recent = moyenneRecente(historiqueParJour, carburant, dateCibleISO);
    if (recent.moyenne == null) {
      return { prevision: null, methode: 'aucune_donnee', confiance: 'non_calculable' };
    }
    return { prevision: recent.moyenne, methode: 'moyenne_recente_seule', confiance: 'a_confirmer' };
  }

  // Somme des prévisions jour par jour sur une fenêtre de dates (typiquement
  // "aujourd'hui jusqu'à la livraison exclue", §9). Strictement honnête :
  // si UN SEUL jour de la fenêtre est non calculable, la fenêtre entière
  // l'est aussi (jamais une somme partielle présentée comme complète,
  // même discipline que resoudreVentesFenetre côté moteur Carburants
  // existant). La confiance retenue est la PIRE des jours de la fenêtre.
  function prevoirConsommationFenetre({ historiqueParJour, carburant, datesCiblesISO, joursFeriesISO, joursFeriesHistoriquesISO, joursFermesISO }) {
    const dates = datesCiblesISO || [];
    if (!dates.length) return { total: 0, confiance: 'fiable' };
    const ordreConfiance = { fiable: 0, a_confirmer: 1, non_calculable: 2 };
    let total = 0, confiance = 'fiable';
    for (let i = 0; i < dates.length; i++) {
      const dateISO = dates[i];
      // Fermeture saisie par la station : aucune vente ce jour-là (déclaré, pas estimé).
      if (joursFermesISO && joursFermesISO.includes(dateISO)) continue;
      const estFerie = (joursFeriesISO || []).includes(dateISO);
      const p = prevoirConsommationJour({
        historiqueParJour, carburant, dateCibleISO: dateISO,
        estJourFerie: estFerie, joursFeriesHistoriquesISO: joursFeriesHistoriquesISO || joursFeriesISO,
      });
      if (p.prevision == null) return { total: null, confiance: 'non_calculable' };
      total += p.prevision;
      if (ordreConfiance[p.confiance] > ordreConfiance[confiance]) confiance = p.confiance;
    }
    return { total, confiance };
  }

  // ============================================================
  // COUVERTURE ESTIMÉE PAR QUART (28/08/2026, retour de Frédéric sur
  // v2.259 — "je supprimerais presque complètement le langage décimal
  // (4,3 j) de la vue principale [...] GO — Couverture estimée : mardi
  // Q2 [...] NEXUS projette les ventes jour par jour puis détermine le
  // dernier quart entièrement couvert. C'est beaucoup plus métier.").
  //
  // Réutilise `prevoirConsommationJour` TEL QUEL (Article 11, aucun
  // second calcul de prévision) — la seule différence est qu'on lui donne
  // un historique PAR QUART (`chargerHistoriqueVentesParQuart`, déjà
  // chargé depuis v2.246 pour l'estimation d'un quart en cours) au lieu
  // d'un historique par jour agrégé, une fois pour Q1 et une fois pour
  // Q2. La valeur décimale (jours) n'est jamais supprimée : elle reste
  // calculée séparément par `calculerAutonomieJours`
  // (nexus-carburant-moteur.js) pour "Voir les calculs" — cette fonction
  // ne fait qu'ajouter une lecture complémentaire, plus lisible pour la
  // vue principale.
  //
  // `quartDepart` ('Q1' ou 'Q2', obligatoire) : le premier quart encore à
  // venir à `dateDebutISO` — jamais Q1 par défaut si le quart 1 du jour
  // est déjà clôturé (l'appelant le détermine à partir de l'heure
  // courante et des horaires du site, même logique que
  // `quartsAEstimerDansFenetre`, Article 11).
  //
  // Honnêteté (Article 5) : dès que la prévision d'un quart est
  // `non_calculable` (aucune donnée), la projection s'arrête et renvoie
  // le DERNIER quart réellement couvert jusque-là — jamais une couverture
  // fabriquée au-delà de ce que les données permettent réellement de
  // projeter. `confiance` porte la PIRE confiance rencontrée sur les
  // quarts effectivement utilisés dans le calcul.
  const MAX_JOURS_RECHERCHE_COUVERTURE_QUART = 21; // même horizon que prochainJourLivraisonPossible
  function estimerCouvertureParQuart({ stockDisponibleL, dateDebutISO, quartDepart, historiqueQuart1, historiqueQuart2, carburant, joursFeriesISO }) {
    if (stockDisponibleL == null || !dateDebutISO || !quartDepart) {
      return { dateISO: null, quart: null, epuise: false, auDela: false, confiance: 'non_calculable' };
    }
    if (stockDisponibleL <= 0) {
      return { dateISO: dateDebutISO, quart: null, epuise: true, auDela: false, confiance: 'fiable' };
    }
    const HIST_PAR_QUART = { Q1: historiqueQuart1, Q2: historiqueQuart2 };
    const ordreConfiance = { fiable: 0, a_confirmer: 1, non_calculable: 2 };
    let stockRestant = stockDisponibleL;
    let dernierCouvert = null;
    let pireConfiance = 'fiable';

    for (let j = 0; j < MAX_JOURS_RECHERCHE_COUVERTURE_QUART; j++) {
      const dateISO = ajouterJoursISO(dateDebutISO, j);
      const estFerie = (joursFeriesISO || []).includes(dateISO);
      const quartsDuJour = (j === 0 && quartDepart === 'Q2') ? ['Q2'] : ['Q1', 'Q2'];
      for (let k = 0; k < quartsDuJour.length; k++) {
        const quart = quartsDuJour[k];
        const p = prevoirConsommationJour({
          historiqueParJour: HIST_PAR_QUART[quart], carburant, dateCibleISO: dateISO,
          estJourFerie: estFerie, joursFeriesHistoriquesISO: joursFeriesISO,
        });
        if (p.prevision == null) {
          return {
            dateISO: dernierCouvert ? dernierCouvert.dateISO : null,
            quart: dernierCouvert ? dernierCouvert.quart : null,
            epuise: false, auDela: false,
            confiance: dernierCouvert ? pireConfiance : 'non_calculable',
          };
        }
        if (ordreConfiance[p.confiance] > ordreConfiance[pireConfiance]) pireConfiance = p.confiance;
        stockRestant -= p.prevision;
        if (stockRestant < 0) {
          return {
            dateISO: dernierCouvert ? dernierCouvert.dateISO : dateDebutISO,
            quart: dernierCouvert ? dernierCouvert.quart : null,
            epuise: !dernierCouvert, auDela: false, confiance: pireConfiance,
          };
        }
        dernierCouvert = { dateISO, quart };
      }
    }
    // Stock couvre au-delà de l'horizon de recherche (21 j) — dernier point
    // connu renvoyé avec `auDela: true`, jamais un horizon plus lointain
    // inventé (Article 5).
    return { dateISO: dernierCouvert.dateISO, quart: dernierCouvert.quart, epuise: false, auDela: true, confiance: pireConfiance };
  }

  // ============================================================
  // C. STOCK PRÉVISIONNEL À LA LIVRAISON (§9-10 du cahier)
  // ============================================================

  function stockPrevuLivraison({ dernierStockFiable, livraisonsIntermediaires, ventesPrevuesJusquaLivraison }) {
    if (dernierStockFiable == null || ventesPrevuesJusquaLivraison == null) return null;
    return dernierStockFiable + (livraisonsIntermediaires || 0) - ventesPrevuesJusquaLivraison;
  }

  // Jamais négative (une capacité disponible ne peut pas être "en dette" à
  // l'affichage — un stock prévu déjà au-delà de la limite signale plutôt
  // une incohérence à faire remonter, pas une capacité négative).
  function capaciteDisponibleLivraison(limiteRemplissage, stockPrevuLivraisonL) {
    if (limiteRemplissage == null || stockPrevuLivraisonL == null) return null;
    return Math.max(0, limiteRemplissage - stockPrevuLivraisonL);
  }

  // Intègre une commande déjà en cours (§10, exemple exact du cahier :
  // "SP95 physique 12 600 L, commande déjà passée 15 000 L, livraison
  // prévue demain -> stock estimé avant réception 10 900 L, après réception
  // 25 900 L"). `commandeEnCours` = { volumeL, livraisonPrevueLe } ou null.
  function integrerCommandeEnCours({ stockActuelL, commandeEnCours, ventesPrevuesJusquaReception }) {
    if (!commandeEnCours) return null;
    const stockAvantReception = (stockActuelL != null && ventesPrevuesJusquaReception != null)
      ? stockActuelL - ventesPrevuesJusquaReception : null;
    const stockApresReception = stockAvantReception != null ? stockAvantReception + commandeEnCours.volumeL : null;
    return {
      volumeL: commandeEnCours.volumeL, livraisonPrevueLe: commandeEnCours.livraisonPrevueLe,
      stockAvantReception, stockApresReception,
    };
  }

  // ============================================================
  // D. STOCK DE SÉCURITÉ, SCÉNARIOS, 4 ÉTATS, COÛT DE L'ATTENTE
  //    (§7, 11-13, 21 du cahier)
  // ============================================================

  function stockSecuriteLitres(consommationMoyenneJour, stockSecuriteJours) {
    if (consommationMoyenneJour == null || stockSecuriteJours == null) return null;
    return consommationMoyenneJour * stockSecuriteJours;
  }

  // Réserve cible DYNAMIQUE (27/08/2026, nouvelle règle de Frédéric) —
  // remplace la réserve FIXE de 3 jours (`config.stock_securite_jours`,
  // toujours acceptée en repli explicite pour un site qui n'aurait pas
  // encore les nouvelles clés de config) par une cible qui dépend de la
  // position dans le mois, réutilisant `estFinDeMois` ci-dessus (Article 11
  // — jamais un second calcul de "fin de mois") : ~2 jours de vente après
  // livraison en cours de mois (souplesse, camions bien chargés), ~1 jour
  // seulement en fin de mois (éviter de basculer du stock sur le mois
  // suivant plutôt que de l'écouler). Valeurs provisoires (même discipline
  // que les autres constantes "à recalibrer" de ce fichier, Article 5) —
  // configurables par site via `carburant_commande_config.stock_securite_
  // jours_normal`/`..._fin_mois` si Frédéric souhaite un jour ajuster sans
  // toucher au code (même pattern que minimum/maximum_camion_litres).
  const RESERVE_CIBLE_JOURS_NORMAL = 2;
  const RESERVE_CIBLE_JOURS_FIN_MOIS = 1;
  function reserveCibleJours(dateISO, config) {
    const normal = (config && config.stock_securite_jours_normal != null) ? config.stock_securite_jours_normal : RESERVE_CIBLE_JOURS_NORMAL;
    const finMois = (config && config.stock_securite_jours_fin_mois != null) ? config.stock_securite_jours_fin_mois : RESERVE_CIBLE_JOURS_FIN_MOIS;
    // Repli ultime sur l'ancienne clé fixe si ni les nouvelles clés ni les
    // constantes provisoires ne s'appliquent (ne devrait jamais arriver en
    // pratique, gardé par honnêteté — Article 5, jamais un null silencieux
    // là où une valeur explicite existe déjà en base).
    if (normal == null && finMois == null) return config ? config.stock_securite_jours : null;
    return estFinDeMois(dateISO) ? finMois : normal;
  }

  // "Pont de mois" (27/08/2026, spécification détaillée de Frédéric) — une
  // commande dont la LIVRAISON franchit la frontière du mois (mois de
  // `livraisonISO` ≠ mois de `dateCommandeISO`) n'est plus une commande
  // "fin de mois" classique : Frédéric explique qu'il ne veut alors PAS
  // sécuriser plusieurs jours de réserve par principe, mais uniquement le
  // strict nécessaire pour "franchir le changement de mois sans rupture" —
  // citation exacte : "à la dernière livraison possible du mois, conserver
  // uniquement le volume nécessaire pour tenir jusqu'à la fin de la
  // première journée où une livraison du mois suivant peut effectivement
  // être reçue [...] c'est le mot fin de journée qui est essentiel, NEXUS
  // ne doit jamais raisonner comme si le camion arrivait à 8h du matin."
  // Détecté simplement en comparant le mois calendaire des deux dates
  // (jamais une redite d'estFinDeMois — Article 11 : une commande peut très
  // bien être fin de mois sans franchir le mois, si la livraison reste
  // dans les jours restants du mois courant, cf. v2.257).
  function estPontDeMois(dateCommandeISO, livraisonISO) {
    if (!dateCommandeISO || !livraisonISO) return false;
    return dateCommandeISO.slice(0, 7) !== livraisonISO.slice(0, 7);
  }

  // Marge opérationnelle en pont de mois — Frédéric est explicite : pas un
  // jour entier de réserve ("pas 3, 4 ou 5 jours de stock"), mais "quelques
  // heures de ventes". Valeur provisoire (même discipline que les autres
  // constantes "à recalibrer" de ce fichier, Article 5) calibrée sur
  // l'exemple chiffré qu'il donne lui-même : GO prévu à 4 000 L/j, marge
  // souhaitée 1 000 L, soit 25 % de la prévision du jour de livraison —
  // jamais un pourcentage inventé sans point de départ réel. Configurable
  // par site via `carburant_commande_config.marge_operationnelle_fraction_
  // pont_mois` (même pattern que stock_securite_jours_normal/_fin_mois) si
  // Frédéric souhaite un jour l'ajuster sans toucher au code.
  const MARGE_OPERATIONNELLE_FRACTION_PONT_MOIS = 0.25;
  function margeOperationnelleFraction(config) {
    return (config && config.marge_operationnelle_fraction_pont_mois != null)
      ? config.marge_operationnelle_fraction_pont_mois : MARGE_OPERATIONNELLE_FRACTION_PONT_MOIS;
  }

  // Évalue UN scénario de commande (§12 : scénario A/B/C du cahier — cette
  // fonction calcule un seul scénario, l'appelant la rejoue avec des
  // dates/heures différentes pour comparer). Retourne la fenêtre de
  // livraison, le stock prévu à la livraison, la marge au-dessus de la
  // réserve de sécurité (en L et en jours) et la confiance de la prévision
  // sous-jacente — jamais un chiffre affiché sans sa confiance associée.
  //
  // `ancreStockISO` (optionnel, défaut = dateCommandeISO) : date du dernier
  // stock physique FIABLE connu (`stockActuelL`), distincte de
  // `dateCommandeISO` quand on évalue un scénario "attendre" — la
  // consommation entre AUJOURD'HUI et la livraison compte en entier, même
  // si la commande elle-même n'est simulée que plus tard (§13 : le stock
  // continue de baisser qu'on commande aujourd'hui ou dans 3 jours, seule
  // la date de LIVRAISON change selon quand on déclenche la commande).
  //
  // Pont de mois (voir `estPontDeMois` ci-dessus) : quand la livraison
  // franchit le mois, la référence de sécurité change de nature — au lieu
  // de "stock prévu au DÉBUT du jour de livraison" comparé à N jours de
  // réserve, NEXUS compare "stock prévu à la FIN du jour de livraison"
  // (la prévision du jour de livraison lui-même, day-of-week fiable via
  // `prevoirConsommationJour`, jamais une deuxième moyenne inventée —
  // Article 11) à une simple marge opérationnelle. `stockPrevuLivraisonL`
  // porte alors cette nouvelle référence (fin de journée) — c'est ce même
  // champ qui pilote déjà `besoinMinimumSecuriteL`/`capaciteDisponibleL`
  // dans `evaluerCarburant` ci-dessous, aucun second champ à brancher
  // ailleurs (Article 11).
  // DIR-4b : une commande en cours n'est comptée dans un scénario que si sa livraison tombe AU PLUS TARD le jour de la livraison
  // de ce scénario (une date passée est donc comptée, comme avant). Date absente ou illisible : NON comptée (repli prudent, rien ne
  // prouve qu'elle arrive avant la rupture). La confirmation du fournisseur n'est pas lue : sans effet sur le calcul.
  // COMMANDE-ECHUE : une commande est ÉCHUE quand sa date prévue est passée, ou égale à aujourd'hui à partir de l'heure limite (20:00,
  // heure de la STATION, jamais celle de l'appareil). Heure ou fuseau de la station inconnus : pas d'échéance le jour même, seulement
  // à partir du lendemain. Une commande échue sans réception n'est plus comptée (motif reception_a_verifier) : ses litres ne sont
  // ajoutés ni au stock prévu ni à la recherche de rupture. Sans maintenantISO, la règle est inactive (comportement historique).
  function commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu }) {
    if (!maintenantISO || !date) return false;
    if (date < maintenantISO) return true;
    if (date !== maintenantISO || fuseauStationConnu === false) return false;
    if (!/^\d{2}:\d{2}$/.test(String(heureMaintenantHHMM || ''))) return false;
    return heureMaintenantHHMM >= (heureLimiteRetardHHMM || '20:00');
  }
  function commandeEnCoursComptee({ volumeL, livraisonPrevueLe, livraisonScenarioISO, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu }) {
    if (!(Number(volumeL) > 0)) return { comptee: false, motif: 'aucune_commande', volumeL: 0, livraisonPrevueLe: null };
    const date = livraisonPrevueLe ? String(livraisonPrevueLe).slice(0, 10) : null;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { comptee: false, motif: 'date_inconnue', volumeL: Number(volumeL), livraisonPrevueLe: null };
    if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return { comptee: false, motif: 'reception_a_verifier', volumeL: Number(volumeL), livraisonPrevueLe: date };
    if (!livraisonScenarioISO) return { comptee: false, motif: 'livraison_scenario_inconnue', volumeL: Number(volumeL), livraisonPrevueLe: date };
    if (date <= livraisonScenarioISO) return { comptee: true, motif: 'comptee', volumeL: Number(volumeL), livraisonPrevueLe: date };
    return { comptee: false, motif: 'livraison_apres_scenario', volumeL: Number(volumeL), livraisonPrevueLe: date };
  }

  function evaluerScenarioCommande({
    dateCommandeISO, heureCommandeHHMM, config, joursFeriesISO,
    stockActuelL, consommationMoyenneJour, historiqueParJour, carburant,
    commandesEnCoursVolumeL, commandeEnCoursLivraisonPrevueLe, ancreStockISO, joursFermesISO,
    maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu,
  }) {
    const fenetre = calculerFenetreLivraison({ dateCommandeISO, heureCommandeHHMM, config, joursFeriesISO, joursFermesISO });
    if (!fenetre.livraisonISO) return null;
    const dates = joursEntre(ancreStockISO || dateCommandeISO, fenetre.livraisonISO);
    const commandeComptee = commandeEnCoursComptee({ volumeL: commandesEnCoursVolumeL, livraisonPrevueLe: commandeEnCoursLivraisonPrevueLe, livraisonScenarioISO: fenetre.livraisonISO, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu });
    const ventesPrevues = prevoirConsommationFenetre({ historiqueParJour, carburant, datesCiblesISO: dates, joursFeriesISO, joursFermesISO });
    const stockPrevuDebutJourLivraison = stockPrevuLivraison({
      dernierStockFiable: stockActuelL,
      livraisonsIntermediaires: commandeComptee.comptee ? commandeComptee.volumeL : 0,
      ventesPrevuesJusquaLivraison: ventesPrevues.total,
    });

    const pontDeMois = estPontDeMois(dateCommandeISO, fenetre.livraisonISO);
    let stockPrevu = stockPrevuDebutJourLivraison;
    let securiteL;
    let previsionJourLivraisonL = null;
    let margeOperationnelleL = null;
    if (pontDeMois) {
      const estFerieLivraison = (joursFeriesISO || []).includes(fenetre.livraisonISO);
      const previsionJour = prevoirConsommationJour({
        historiqueParJour, carburant, dateCibleISO: fenetre.livraisonISO,
        estJourFerie: estFerieLivraison, joursFeriesHistoriquesISO: joursFeriesISO,
      });
      // Repli sur la moyenne récente si le jour de livraison lui-même n'a
      // pas encore de prévision fiable (site jeune) — jamais un blocage
      // total, mais jamais non plus une valeur day-of-week fabriquée
      // (Article 5) : `previsionJour.prevision` reste `null` si vraiment
      // aucune donnée n'existe, et la marge devient alors `null` en aval.
      previsionJourLivraisonL = previsionJour.prevision != null ? previsionJour.prevision : consommationMoyenneJour;
      margeOperationnelleL = previsionJourLivraisonL != null ? previsionJourLivraisonL * margeOperationnelleFraction(config) : null;
      stockPrevu = (stockPrevuDebutJourLivraison != null && previsionJourLivraisonL != null)
        ? stockPrevuDebutJourLivraison - previsionJourLivraisonL : stockPrevuDebutJourLivraison;
      securiteL = margeOperationnelleL;
    } else {
      securiteL = stockSecuriteLitres(consommationMoyenneJour, reserveCibleJours(dateCommandeISO, config));
    }
    const margeL = (stockPrevu != null && securiteL != null) ? stockPrevu - securiteL : null;
    const margeJours = (margeL != null && consommationMoyenneJour) ? margeL / consommationMoyenneJour : null;
    return {
      ...fenetre, dates, ventesPrevuesL: ventesPrevues.total, confiance: ventesPrevues.confiance,
      stockPrevuLivraisonL: stockPrevu, securiteL, margeL, margeJours,
      // Exposés pour l'écran/les tests — transparence sur le mode utilisé
      // (Article 5, jamais un mode caché qui changerait silencieusement le
      // sens de stockPrevuLivraisonL/securiteL).
      pontDeMois, previsionJourLivraisonL, margeOperationnelleL,
      stockPrevuDebutJourLivraisonL: stockPrevuDebutJourLivraison,
      // DIR-4b : champ additif, ce que le scénario a compté de la commande en cours (la carte le lit, jamais de comparaison de dates dans la page).
      commandeEnCoursComptee: commandeComptee,
    };
  }

  // ============================================================
  // RÉGIME DE GESTION (28/08/2026, retour de Frédéric sur v2.259 —
  // "un badge dynamique indiquant immédiatement dans quel régime de
  // gestion NEXUS se trouve [...] le badge doit expliquer pourquoi les
  // règles de commande du moment sont différentes"). Volontairement
  // limité à 4 états (Frédéric : "il faut éviter d'en créer dix") :
  //   - PONT_DE_FIN_DE_MOIS : la livraison de référence franchit le mois
  //     (estPontDeMois) — marge opérationnelle au lieu d'une réserve de
  //     plusieurs jours (v2.258). TOUJOURS prioritaire sur les 3 autres,
  //     même si un week-end/férié s'y superpose (choix explicite de
  //     Frédéric, 28/08/2026 : "pont de fin de mois toujours prioritaire"
  //     — le régime le plus englobant l'emporte, jamais un badge qui
  //     changerait plusieurs fois dans la même semaine).
  //   - APPROCHE_FIN_DE_MOIS : dans la fenêtre des derniers jours du mois
  //     (modeFinDeMois, estFinDeMois) mais la livraison de référence reste
  //     dans le mois courant — pas encore le pont, mais déjà le climat
  //     "ne pas sur-stocker avant la bascule".
  //   - WEEKEND_FERIE_A_COUVRIR : hors fin de mois, mais au moins un jour
  //     non livrable (week-end ou férié) s'intercale avant le prochain
  //     créneau — détecté simplement via la longueur de la fenêtre
  //     `dateEffective -> livraisonISO` (> 1 jour = au moins un jour
  //     sauté), jamais une deuxième détection de jour férié/week-end
  //     dupliquée (Article 11, `estJourLivraisonPossible` fait déjà ce
  //     travail en amont dans `prochainJourLivraisonPossible`).
  //   - MODE_NORMAL : aucun des trois régimes ci-dessus.
  // ============================================================
  const REGIME_GESTION = {
    PONT_DE_FIN_DE_MOIS: {
      libelle: 'PONT DE FIN DE MOIS',
      objectif: "Objectif : couvrir jusqu'au premier créneau exploitable du nouveau mois avec le minimum de stock.",
    },
    APPROCHE_FIN_DE_MOIS: {
      libelle: 'APPROCHE FIN DE MOIS',
      objectif: "Objectif : anticiper la transition de fin de mois, sans sécuriser un stock excédentaire avant l'heure.",
    },
    WEEKEND_FERIE_A_COUVRIR: {
      libelle: 'WEEK-END / FÉRIÉ À COUVRIR',
      objectif: 'Objectif : couvrir la période sans livraison jusqu\'au prochain créneau exploitable.',
    },
    MODE_NORMAL: {
      libelle: 'MODE NORMAL',
      objectif: 'Objectif : maintenir la couverture courante sans sur-stocker.',
    },
  };

  function determinerRegimeGestion({ modeFinDeMois, scenarioMaintenant }) {
    const pontDeMois = !!(scenarioMaintenant && scenarioMaintenant.pontDeMois);
    let cle;
    if (pontDeMois) {
      cle = 'PONT_DE_FIN_DE_MOIS';
    } else if (modeFinDeMois) {
      cle = 'APPROCHE_FIN_DE_MOIS';
    } else if (scenarioMaintenant && scenarioMaintenant.dateEffective && scenarioMaintenant.livraisonISO
      && joursEntre(scenarioMaintenant.dateEffective, scenarioMaintenant.livraisonISO).length > 1) {
      cle = 'WEEKEND_FERIE_A_COUVRIR';
    } else {
      cle = 'MODE_NORMAL';
    }
    return { cle, ...REGIME_GESTION[cle] };
  }

  // Correctif 28/08/2026 (retour de Frédéric, capture d'écran réelle du
  // 31/08/2026) : "Livraison prévue (nouveau mois) lundi 31 août" est FAUX —
  // le 31 août est encore en août. Le suffixe "(nouveau mois)" avait été
  // câblé sur `enRegimeTransition` (le régime de gestion), qui décrit
  // pourquoi NEXUS anticipe, jamais sur quel mois calendaire tombe
  // RÉELLEMENT la livraison — deux réalités différentes que Frédéric a
  // explicitement demandé de ne plus confondre : "le badge APPROCHE FIN DE
  // MOIS reste indépendant : il décrit le contexte de décision, pas la date
  // comptable de la livraison." Comparaison de mois par simple préfixe
  // "YYYY-MM" (dates déjà de la forme YYYY-MM-DD partout dans ce moteur,
  // Article 11 — même convention que `estFinDeMois`/`joursEntre` : jamais un
  // objet Date pour une comparaison calendaire, pour ne jamais introduire un
  // décalage de fuseau sur une date sans heure).
  function livraisonChangeDeMois(dateCommandeISO, livraisonISO) {
    if (!dateCommandeISO || !livraisonISO) return false;
    return dateCommandeISO.slice(0, 7) !== livraisonISO.slice(0, 7);
  }

  // Marge (en jours) au-delà de laquelle un carburant a une vraie marge de
  // manœuvre, pas seulement "pas de souci immédiat" (provisoire — §35).
  const SEUIL_MARGE_JOURS_CONFORTABLE = 5;

  // Les 4 états NEXUS (§11) : compare le scénario "commander maintenant" et
  // le scénario "attendre le prochain créneau" (typiquement demain) —
  // exactement la logique de l'exemple vendredi (§13) : l'autonomie brute
  // seule ne suffit pas, ce qui compte est ce qui se passe si on attend.
  function determinerEtatCommande({ scenarioMaintenant, scenarioAttente }) {
    if (!scenarioMaintenant) return { etat: 'non_calculable' };
    if (scenarioMaintenant.margeJours != null && scenarioMaintenant.margeJours < 0) {
      return { etat: 'securite', scenarioMaintenant, scenarioAttente };
    }
    if (scenarioAttente && scenarioAttente.margeJours != null && scenarioAttente.margeJours < 0) {
      return { etat: 'moment_ideal', scenarioMaintenant, scenarioAttente };
    }
    if (scenarioMaintenant.margeJours != null && scenarioMaintenant.margeJours < SEUIL_MARGE_JOURS_CONFORTABLE) {
      return { etat: 'a_anticiper', scenarioMaintenant, scenarioAttente };
    }
    if (scenarioMaintenant.margeJours == null) return { etat: 'non_calculable', scenarioMaintenant, scenarioAttente };
    return { etat: 'confortable', scenarioMaintenant, scenarioAttente };
  }

  // evaluerAttenteCommande() (§21, fonction explicitement demandée par le
  // cahier) — compare "maintenant" vs "attendre" du seul point de vue
  // sécurité (l'angle tarifaire, §17-19, est explicitement hors périmètre
  // de ce lot). Utilisable directement par le simulateur manuel (§30).
  function evaluerAttenteCommande({ scenarioMaintenant, scenarioAttente }) {
    if (!scenarioMaintenant) return { recommandation: 'non_calculable' };
    if (scenarioAttente && scenarioAttente.margeJours != null && scenarioAttente.margeJours < 0) {
      return {
        recommandation: 'commander_maintenant',
        // Formulation orientée décision (25/08/2026, retour de Frédéric :
        // "plus orienté décision") — même information (marge estimée si le
        // manager attend), reformulée autour de l'action à prendre plutôt
        // que de la conséquence à éviter.
        motif: `Commander maintenant évite de passer sous la réserve de sécurité avant le prochain créneau de livraison (marge estimée si vous attendez : ${arrondi1(scenarioAttente.margeJours)} j).`,
        scenarioMaintenant, scenarioAttente,
      };
    }
    return {
      recommandation: 'attendre_possible',
      motif: scenarioAttente && scenarioAttente.margeJours != null
        ? `Attendre reste compatible avec la réserve de sécurité (marge estimée : ${arrondi1(scenarioAttente.margeJours)} j).`
        : 'Attendre reste possible (donnée de marge insuffisante pour un chiffre précis).',
      scenarioMaintenant, scenarioAttente,
    };
  }

  function arrondi1(n) { return n == null ? null : Math.round(n * 10) / 10; }

  // ============================================================
  // E. MINIMUM CAMION, COMPARTIMENTS, OPTIMISATION MULTI-CARBURANT
  //    (§6, 14-16 du cahier)
  // ============================================================

  // Arrondit un besoin théorique au millier de litres (§6, exemple exact :
  // "besoin 13 200 L -> commande potentielle 13 000 L ou 14 000 L") —
  // inférieur par défaut (évite l'immobilisation inutile de trésorerie),
  // supérieur si l'appelant signale explicitement que l'inférieur ne
  // maintiendrait pas la sécurité (`margeSecuriteOk === false`).
  function arrondirVolumeCommande(volumeTheorique, { margeSecuriteOk, pasArrondi } = {}) {
    if (volumeTheorique == null) return null;
    const pas = pasArrondi || 1000;
    const inferieur = Math.floor(volumeTheorique / pas) * pas;
    const superieur = inferieur + pas;
    if (margeSecuriteOk === false) return superieur;
    return inferieur > 0 ? inferieur : superieur;
  }

  function verifierMinimumCamion(volumeTotalL, minimumCamionL) {
    if (volumeTotalL == null || minimumCamionL == null) return { valide: null, manqueL: null };
    return { valide: volumeTotalL >= minimumCamionL, manqueL: Math.max(0, minimumCamionL - volumeTotalL) };
  }

  // Carburant PRIORITAIRE du cycle (27/08/2026, nouvelle règle de
  // Frédéric §2) — jamais codé en dur (SP95 aujourd'hui, mais purement
  // conjoncturel, "demain si le GO dépasse durablement le SP, la logique
  // s'inverse automatiquement") : classe TOUS les carburants transmis par
  // consommation journalière prévisionnelle DÉCROISSANTE. Le premier de la
  // liste est le "carburant prioritaire du cycle" ; l'ordre complet sert
  // ensuite à la construction séquentielle du camion (§3, étape A
  // prioritaire puis étape B complément) plutôt qu'une répartition au
  // prorata. Un carburant sans consommation moyenne connue (0/null) est
  // naturellement classé en dernier — jamais une priorité inventée faute de
  // donnée (Article 5).
  function ordrePrioriteCarburants(parCarburant) {
    return Object.keys(parCarburant || {})
      .sort((a, b) => (parCarburant[b].consommationMoyenneJour || 0) - (parCarburant[a].consommationMoyenneJour || 0));
  }

  // Un carburant n'est avancé pour compléter le camion que si son propre
  // besoin arrive sous ce nombre de jours (§15 : ne jamais remplir un
  // camion en avançant un carburant confortable pendant encore 8 jours) —
  // provisoire, à recalibrer avec Frédéric (§35).
  const SEUIL_ANTICIPATION_MAX_JOURS = 3;

  // Capacité maximale du camion de référence (§3 du cahier développeur,
  // 25/08/2026) — repli si `config.maximum_camion_litres` n'est pas encore
  // renseigné en base (migration `carburant_commande_config_maximum_camion`,
  // même valeur pour le site pilote). "Aucune recommandation ne peut
  // dépasser 36 000 L au total" — un plafond dur, distinct du minimum
  // camion (10 000 L).
  const MAXIMUM_CAMION_LITRES = 36000;

  // Plafond d'autonomie après réception pour la phase de complétion "camion
  // complet" (voir plus bas) — un carburant n'est jamais complété au point
  // que son stock après livraison dépasserait ce nombre de jours de vente
  // (25/08/2026, retour de Frédéric : "sans surcharger inutilement un
  // carburant" — le garde-fou explicite qui rend "viser 36 000 L" compatible
  // avec "pas nécessairement 36 000 L à tout prix"). Provisoire, à
  // recalibrer avec Frédéric une fois plusieurs semaines de recommandations
  // "camion complet" observées (même esprit que SEUIL_ANTICIPATION_MAX_JOURS
  // ci-dessus, jamais présenté comme une règle métier définitive).
  const SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION = 20;

  // Cœur du §14-16 : construit la commande multi-carburant optimale, ou
  // recommande d'attendre. `parCarburant` = { sp95: {etat, besoinMinimumSecuriteL,
  // joursAvantBesoin, consommationMoyenneJour, stockPrevuLivraisonL}, go: {...},
  // gnr: {...} } — carburants INACTIFS déjà exclus par l'appelant (jamais un
  // besoin GNR pris en compte tant que cuves_carburants.gnr.actif = false).
  // `capacitesDisponiblesL` = capacité encore disponible à la livraison par
  // carburant (pour compléter en dernier recours sur un carburant déjà
  // urgent, §16, plutôt que d'inventer un besoin sur un carburant confortable
  // sans rapport).
  //
  // `viserCamionComplet` (25/08/2026, retour de Frédéric — "philosophie de
  // volume", deux modes) : booléen OPTIONNEL, PAR DÉFAUT absent/falsy =
  // comportement HISTORIQUE strictement inchangé (s'arrête dès le minimum
  // camion atteint, jamais plus) — rétrocompatible avec tous les appels
  // existants (Article 11, même précédent que le paramètre `fenetreIsolable`
  // de `qualiteChaineCarburant`, v2.205). Quand `true` ("mode normal du
  // mois", hors fin de mois — voir `estFinDeMois` ci-dessus), une phase
  // supplémentaire cherche ensuite à approcher `maximumCamionL` en
  // complétant avec TOUS les carburants actifs éligibles (pas seulement ceux
  // "à anticiper sous 3 jours", restriction qui ne s'applique qu'à l'atteinte
  // du MINIMUM ci-dessus), au prorata de leur consommation moyenne, jamais
  // au-delà de leur capacité disponible ni du plafond de surstock
  // (`SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION`).
  function optimiserCommandeMultiCarburant({ parCarburant, minimumCamionL, maximumCamionL, capacitesDisponiblesL, viserCamionComplet }) {
    const cles = Object.keys(parCarburant || {});
    const urgents = cles.filter(c => parCarburant[c] && (parCarburant[c].etat === 'securite' || parCarburant[c].etat === 'moment_ideal'));

    if (!urgents.length) {
      return {
        decision: 'attendre',
        motif: "Aucun carburant n'est dans sa fenêtre de commande aujourd'hui — avancer un achat maintenant immobiliserait du stock sans nécessité (§15).",
        volumesRetenus: {}, total: 0,
      };
    }

    const volumesRetenus = {};
    urgents.forEach(c => { volumesRetenus[c] = parCarburant[c].besoinMinimumSecuriteL || 0; });
    let total = urgents.reduce((s, c) => s + volumesRetenus[c], 0);
    let carburantsAnticipes = [];
    let optimise = false;
    let motif = null;

    if (total >= minimumCamionL) {
      // Rien à faire ici : déjà au-dessus du minimum via les seuls urgents.
    } else {
      const candidats = cles
        .filter(c => !urgents.includes(c) && parCarburant[c] && parCarburant[c].etat === 'a_anticiper'
          && parCarburant[c].joursAvantBesoin != null && parCarburant[c].joursAvantBesoin <= SEUIL_ANTICIPATION_MAX_JOURS)
        .sort((a, b) => parCarburant[a].joursAvantBesoin - parCarburant[b].joursAvantBesoin);

      candidats.forEach(c => {
        if (total >= minimumCamionL) return;
        const v = parCarburant[c].besoinMinimumSecuriteL || 0;
        if (v <= 0) return;
        volumesRetenus[c] = v;
        total += v;
        carburantsAnticipes.push(c);
      });

      if (total >= minimumCamionL) {
        optimise = carburantsAnticipes.length > 0;
        motif = carburantsAnticipes.length
          ? `Complète le camion avec ${carburantsAnticipes.join(', ')}, dont le besoin approche (sous ${SEUIL_ANTICIPATION_MAX_JOURS} j).`
          : null;
      } else {
        // Toujours sous le minimum : la sécurité prime (§20) — on rapproche
        // le(s) carburant(s) déjà urgent(s) de leur capacité disponible
        // plutôt que de forcer un carburant confortable sans rapport avec le
        // besoin réel.
        const manque = minimumCamionL - total;
        if (urgents.length === 1 && capacitesDisponiblesL && capacitesDisponiblesL[urgents[0]] != null) {
          const c = urgents[0];
          const capaciteRestante = Math.max(0, capacitesDisponiblesL[c] - volumesRetenus[c]);
          const ajout = Math.min(manque, capaciteRestante);
          volumesRetenus[c] += ajout;
          total += ajout;
        } else if (urgents.length > 1 && capacitesDisponiblesL) {
          // Plusieurs carburants urgents, total sous le minimum camion (besoin nul ou non nul) :
          // le complément se répartit entre TOUS les urgents, au prorata de leur consommation
          // moyenne, dans la limite de la capacité disponible de chacun. Un carburant plafonné
          // par sa capacité rend son surplus aux autres (répartition répétée jusqu'à épuisement).
          // Consommations inconnues ou nulles : parts égales. Capacité inconnue : carburant ignoré.
          const restantCap = {};
          urgents.forEach(c => {
            restantCap[c] = capacitesDisponiblesL[c] != null ? Math.max(0, capacitesDisponiblesL[c] - volumesRetenus[c]) : 0;
          });
          let reste = manque;
          let actifs = urgents.filter(c => restantCap[c] > 0.01);
          let garde = 0;
          while (reste > 0.01 && actifs.length && garde++ < 10) {
            const poids = {};
            let sommePoids = 0;
            actifs.forEach(c => { const p = Number(parCarburant[c].consommationMoyenneJour) || 0; poids[c] = p; sommePoids += p; });
            if (sommePoids <= 0) { actifs.forEach(c => { poids[c] = 1; }); sommePoids = actifs.length; }
            let distribue = 0;
            actifs.forEach(c => {
              const part = Math.min(reste * poids[c] / sommePoids, restantCap[c]);
              volumesRetenus[c] += part; restantCap[c] -= part; distribue += part;
            });
            reste -= distribue; total += distribue;
            actifs = actifs.filter(c => restantCap[c] > 0.01);
          }
        }
        if (total >= minimumCamionL) {
          optimise = true;
          motif = 'Volume complété sur le(s) carburant(s) déjà urgent(s), au plus près de la limite de remplissage, pour atteindre le minimum de commande.';
        } else {
          // Le motif « capacités insuffisantes » n'est dit que s'il est vrai : la
          // somme des capacités disponibles des urgents est sous le minimum camion.
          const capaciteUrgents = urgents.reduce((a, c) => a + ((capacitesDisponiblesL && capacitesDisponiblesL[c] != null) ? Math.max(0, capacitesDisponiblesL[c]) : 0), 0);
          const capacitesConnues = !!capacitesDisponiblesL && urgents.every(c => capacitesDisponiblesL[c] != null);
          const motifInsuffisant = (capacitesConnues && capaciteUrgents < minimumCamionL)
            ? ' — capacités disponibles insuffisantes, à vérifier manuellement.'
            : ', à vérifier manuellement.';
          return {
            decision: 'insuffisant_meme_optimise', carburantsAnticipes, volumesRetenus, total,
            manqueL: minimumCamionL - total,
            motif: `Même optimisé, le besoin (${Math.round(total).toLocaleString('fr-FR')} L) reste sous le minimum de commande (${Math.round(minimumCamionL).toLocaleString('fr-FR')} L)${motifInsuffisant}`,
          };
        }
      }
    }

    // Phase "camion complet" (mode normal uniquement, opt-in) — cf.
    // commentaire de la fonction ci-dessus.
    let carburantsCompletes = [];
    let motifsNonCompletion = {};
    if (viserCamionComplet) {
      const complement = completerVersCamionPlein({ parCarburant, volumesRetenus, total, cles, maximumCamionL, capacitesDisponiblesL });
      total = complement.total;
      carburantsCompletes = complement.carburantsCompletes;
      motifsNonCompletion = complement.motifsNonCompletion;
      if (carburantsCompletes.length) {
        optimise = true;
        motif = `Camion complété vers ${Math.round(total).toLocaleString('fr-FR')} L (${carburantsCompletes.join(', ')}), au prorata de la consommation, sans dépasser la capacité disponible ni un stock immobilisé disproportionné.`;
      }
    }

    return { decision: 'commander', optimise, carburantsAnticipes, carburantsCompletes, motifsNonCompletion, volumesRetenus, total, motif };
  }

  // Phase de complétion "camion complet" (25/08/2026, retour de Frédéric ;
  // révisée le 27/08/2026 — nouvelle règle de construction séquentielle par
  // priorité, §3) — comble l'écart entre `total` déjà retenu et
  // `maximumCamionL` (ou la somme des capacités disponibles si elle est
  // plus petite) en DEUX ÉTAPES séquentielles, jamais au prorata :
  //   Étape A — le carburant PRIORITAIRE du cycle (`ordrePrioriteCarburants`,
  //   plus forte consommation journalière prévisionnelle, §2) reçoit en
  //   premier tout ce qu'il peut raisonnablement recevoir (borné par sa
  //   capacité disponible ET son plafond de surstock/autonomie après
  //   réception, `plafondAdditionnelL` inchangée).
  //   Étape B — le(s) carburant(s) suivant(s), dans le même ordre de
  //   priorité, complètent avec ce qu'il reste jusqu'au plafond du camion,
  //   sans jamais dépasser leur propre capacité réelle.
  // Reproduit fidèlement la méthode manuelle de Frédéric ("30000 - stock SP
  // du matin, puis compléter avec le GO"), en substituant le stock du matin
  // par le stock PROJETÉ à la livraison (déjà `ev.stockPrevuLivraisonL`,
  // Article 11 — aucun second calcul de projection ici).
  function completerVersCamionPlein({ parCarburant, volumesRetenus, total, cles, maximumCamionL, capacitesDisponiblesL }) {
    const maxCamion = maximumCamionL || MAXIMUM_CAMION_LITRES;
    const capaciteTotaleDisponible = cles.reduce((s, c) => s + ((capacitesDisponiblesL && capacitesDisponiblesL[c] != null) ? capacitesDisponiblesL[c] : 0), 0);
    const cible = Math.min(maxCamion, capaciteTotaleDisponible);
    const besoinInitial = { ...volumesRetenus };

    // Volume ADDITIONNEL maximal qu'un carburant peut encore recevoir sans
    // dépasser sa capacité disponible NI le plafond de surstock (autonomie
    // après réception). Un carburant sans consommation moyenne connue n'est
    // borné que par la capacité (jamais bloqué sur une donnée manquante,
    // Article 5 — mais jamais non plus servi en priorité si sa consommation
    // est inconnue : `ordrePrioriteCarburants` le classe naturellement en
    // dernier).
    function plafondAdditionnelL(c) {
      const ev = parCarburant[c] || {};
      const capaciteRestante = Math.max(0, ((capacitesDisponiblesL && capacitesDisponiblesL[c] != null) ? capacitesDisponiblesL[c] : 0) - (volumesRetenus[c] || 0));
      if (!ev.consommationMoyenneJour || ev.stockPrevuLivraisonL == null) return capaciteRestante;
      const stockMaxAutorise = ev.consommationMoyenneJour * SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION;
      const margeAutonomie = Math.max(0, stockMaxAutorise - (ev.stockPrevuLivraisonL + (volumesRetenus[c] || 0)));
      return Math.min(capaciteRestante, margeAutonomie);
    }

    let restant = cible - total;
    const ordre = ordrePrioriteCarburants(parCarburant).filter(c => cles.includes(c));
    ordre.forEach(c => {
      if (restant <= 0.01) return;
      const ajout = Math.min(restant, plafondAdditionnelL(c));
      if (ajout <= 0) return;
      volumesRetenus[c] = (volumesRetenus[c] || 0) + ajout;
      total += ajout;
      restant -= ajout;
    });

    const carburantsCompletes = cles.filter(c => (volumesRetenus[c] || 0) > (besoinInitial[c] || 0) + 0.01);

    // Motif structuré de non-complétion (06/09/2026, audit E2 :
    // "exposer une raison structurée de non-complétion" — jamais recalculé
    // côté écran, Article 11). Diagnostiqué uniquement quand le camion
    // reste sous le plafond visé (`maxCamion`, la cible produit, pas
    // `cible` déjà réduite par la capacité — sinon le cas "capacité
    // insuffisante" ne se distinguerait jamais du cas "cible atteinte").
    const motifsNonCompletion = {};
    if (total < maxCamion - 0.5) {
      ordre.forEach(c => {
        const capaciteRestante = Math.max(0, ((capacitesDisponiblesL && capacitesDisponiblesL[c] != null) ? capacitesDisponiblesL[c] : 0) - (volumesRetenus[c] || 0));
        if (capaciteRestante <= 0.5) { motifsNonCompletion[c] = 'capacite_insuffisante'; return; }
        if (plafondAdditionnelL(c) <= 0.5) motifsNonCompletion[c] = 'plafond_anti_surstock';
      });
    }
    return { total, carburantsCompletes, motifsNonCompletion };
  }

  // ============================================================
  // F. QUALITÉ DES DONNÉES (§28-29 du cahier)
  // ============================================================

  // 27/08/2026, point 15 — "fraîcheur du jaugeage", l'un des 6 facteurs
  // demandés par Frédéric. Comparaison en JOURS CALENDAIRES (pas en
  // heures) : `jaugeageOuvertureLe` est un horodatage réel UTC (colonne
  // `mesure_le`), tandis que `maintenantISO` circule dans tout ce fichier
  // comme une date locale du site — les mélanger pour un calcul en heures
  // exigerait de connaître le fuseau ici, que ce moteur pur ne reçoit pas
  // (Article 11, le fuseau reste un problème de la couche données ailleurs
  // dans ce projet). Précision volontairement grossière (jour près) plutôt
  // qu'un calcul silencieusement faux de quelques heures (Article 5).
  const SEUIL_JAUGEAGE_FRAIS_JOURS = 1;
  function jaugeageEstFrais(jaugeageOuvertureLe, maintenantISO) {
    if (!jaugeageOuvertureLe || !maintenantISO) return null;
    const dateJaugeage = String(jaugeageOuvertureLe).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateJaugeage)) return null;
    if (dateJaugeage > maintenantISO) return null; // horloge incohérente -> inconnu, jamais fabriqué
    return joursEntre(dateJaugeage, maintenantISO).length <= SEUIL_JAUGEAGE_FRAIS_JOURS;
  }

  // "Cohérence des livraisons" (point 15) — une commande en cours dont la
  // livraison prévue est déjà dépassée sans avoir été rapprochée (jamais
  // marquée 'livree') est un signal réel d'incohérence à vérifier, pas une
  // simple donnée manquante.
  function livraisonEnCoursCoherente(livraisonPrevueLe, maintenantISO) {
    if (!livraisonPrevueLe || !maintenantISO) return true; // pas de commande en cours -> rien d'incohérent à signaler
    const dateLivraison = String(livraisonPrevueLe).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateLivraison)) return true;
    return dateLivraison >= maintenantISO;
  }

  // 3 niveaux du cahier §28. `stockFiable` : le dernier stock physique
  // utilisé comme ancre est-il lui-même fiable (voir NexusCarburantMoteur.
  // qualiteChaineCarburant, réutilisé par l'appelant, Article 11 — jamais
  // un 2ᵉ calcul de fiabilité de la chaîne physique ici).
  //
  // 27/08/2026, refonte qualitative (point 15, demande de Frédéric) :
  // "Chaque recommandation doit avoir un niveau de confiance [...] La
  // fiabilité dépend de : fraîcheur du jaugeage, couverture des ventes,
  // qualité de l'historique, cohérence des livraisons, présence d'un point
  // zéro fiable, absence d'anomalie majeure." Le niveau à 3 valeurs
  // (fiable/a_confirmer/non_calculable) reste EXACTEMENT le même — c'est
  // lui qui alimente déjà toute la page (badges "Fiabilité : Élevée/
  // Moyenne/Faible", texte "à confirmer", etc.) et le faire varier
  // reviendrait à casser un vocabulaire déjà validé par Frédéric (§28-29).
  // Ce qui change, c'est le NOMBRE de signaux considérés pour y arriver :
  // 2 auparavant (stockFiable, previsionConfiance), 6 désormais.
  //
  // Portée assumée (à documenter, pas une "fausse précision", Article 5) :
  // - Les 2 signaux historiques (stock_fiable, historique_fiable) restent
  //   seuls capables de produire `non_calculable` — inchangé, c'est la
  //   même barre bloquante qu'avant.
  // - previsionConfiance==='a_confirmer' reste seul suffisant pour
  //   déclasser en `a_confirmer` — inchangé.
  // - `anomalieMajeure` (jaugeage incohérent — écart physique/théorique
  //   confirmé au-delà du seuil de tolérance, statut carburant 'À corriger')
  //   déclasse SEUL en `a_confirmer` (28/08/2026, §23 — scénario explicite
  //   de Frédéric : "jaugeage incohérent -> confiance dégradée/suspension").
  //   Ce n'est PAS un signal cosmétique comme les 4 ci-dessous : c'est un
  //   écart RÉELLEMENT MESURÉ et confirmé, pas une simple absence de
  //   fraîcheur ou de point zéro — il mérite une dégradation immédiate,
  //   jamais noyé dans une règle "il en faut 2".
  // - Les 4 AUTRES signaux secondaires (jaugeage_frais, couverture_ventes,
  //   point_zero_fiable, livraisons_coherentes) ne déclassent JAMAIS
  //   `fiable` en `a_confirmer` seuls : il en faut AU MOINS 2 négatifs
  //   simultanés. Sans ce seuil, un site qui n'a simplement jamais eu
  //   besoin de point zéro (chaîne saine depuis toujours) verrait CHAQUE
  //   recommandation déclassée pour un motif purement cosmétique — un vrai
  //   risque d'alarme disproportionnée que Frédéric n'a pas demandé (il
  //   demande une fiabilité plus JUSTE, pas plus anxiogène).
  //
  // `detailQualiteDonneesCommande` porte le détail complet (6 facteurs +
  // raison) pour un futur "Voir le détail de la fiabilité" ; cette
  // fonction-ci ne change pas de signature ni de type de retour (toujours
  // une chaîne), pour ne casser aucun appelant existant.
  function qualiteDonneesCommande(args) {
    return detailQualiteDonneesCommande(args).niveau;
  }

  function detailQualiteDonneesCommande({
    stockFiable, previsionConfiance,
    jaugeageFrais, couvertureVentesComplete, pointZeroFiable, livraisonsCoherentes, anomalieMajeure,
  } = {}) {
    const facteurs = {
      stock_fiable: !!stockFiable,
      historique_fiable: previsionConfiance !== 'non_calculable',
      jaugeage_frais: jaugeageFrais !== false,
      couverture_ventes: couvertureVentesComplete !== false,
      point_zero_fiable: pointZeroFiable !== false,
      livraisons_coherentes: livraisonsCoherentes !== false,
      aucune_anomalie_majeure: anomalieMajeure !== true,
    };
    // 28/08/2026, retour de Frédéric (refonte qualitative v2.260) —
    // "'À confirmer' doit TOUJOURS être accompagné de la ou des raisons
    // précises [...] jamais affiché seul". `raison` (prose, inchangé pour
    // ne casser aucun appelant existant) reste la version lisible ;
    // `causes` (nouveau, additif) est la version MACHINE de la même
    // information — une clé stable par signal négatif réellement en
    // cause, consommée par `actionsResolutionFiabilite` ci-dessous pour
    // garantir qu'une action concrète existe TOUJOURS pour chaque cause
    // affichée (jamais une raison sans action correspondante).
    if (!facteurs.stock_fiable) {
      return { niveau: 'non_calculable', facteurs, causes: ['stock_fiable'], raison: 'Stock de référence non fiable ou indisponible.' };
    }
    if (!facteurs.historique_fiable) {
      return { niveau: 'non_calculable', facteurs, causes: ['historique_fiable'], raison: 'Historique de ventes insuffisant pour établir une prévision.' };
    }
    if (previsionConfiance === 'a_confirmer') {
      return { niveau: 'a_confirmer', facteurs, causes: ['prevision_incertaine'], raison: 'Prévision de ventes encore incertaine (historique insuffisant ou jour atypique).' };
    }
    // Jaugeage incohérent (écart physique/théorique confirmé, statut 'À
    // corriger') : seul suffisant, voir le commentaire ci-dessus (§23).
    if (!facteurs.aucune_anomalie_majeure) {
      return { niveau: 'a_confirmer', facteurs, causes: ['anomalie_majeure'], raison: 'Une anomalie majeure détectée sur ce carburant (écart physique/théorique au-delà du seuil de tolérance) — jaugeage à vérifier avant de suivre cette recommandation.' };
    }
    const CLES_SECONDAIRES = ['jaugeage_frais', 'couverture_ventes', 'point_zero_fiable', 'livraisons_coherentes'];
    const negatifs = CLES_SECONDAIRES.filter(cle => !facteurs[cle]);
    if (negatifs.length >= 2) {
      const LIBELLE = {
        jaugeage_frais: 'jaugeage ancien', couverture_ventes: 'ventes non couvertes en totalité',
        point_zero_fiable: 'aucun point zéro fiable établi', livraisons_coherentes: 'livraison en cours incohérente (retard non résolu)',
      };
      return { niveau: 'a_confirmer', facteurs, causes: negatifs.slice(), raison: `Plusieurs signaux à vérifier : ${negatifs.map(c => LIBELLE[c]).join(', ')}.` };
    }
    return { niveau: 'fiable', facteurs, causes: [], raison: null };
  }

  // Actions de résolution (28/08/2026, retour de Frédéric — refonte
  // qualitative v2.260 : "'À confirmer' doit toujours être accompagné [...]
  // de l'action ou des actions permettant de la résoudre [...] Vérifier
  // les écarts / Ouvrir Verify →"). Traduit `detail.causes` (ci-dessus) en
  // une liste d'actions concrètes — une par cause réellement en jeu,
  // jamais une action générique qui ne dirait rien de précis (Article 5).
  // Seule 'anomalie_majeure' porte une cible d'écran connue avec
  // certitude aujourd'hui (Verify, le jour où l'écart a été détecté) —
  // reprise du même deep-link `?ouvrir_date=` déjà utilisé ailleurs dans
  // NEXUS (NEXUS-Carburants-v1.html, nexus-conseiller.js — Article 11,
  // aucun 2ᵉ mécanisme de lien inventé) ; l'URL elle-même est construite
  // côté écran (ce moteur pur ne connaît aucune URL), cette fonction ne
  // fournit que `cible: 'verify_jour'` comme indication au gabarit HTML.
  // Les autres causes n'ont pas d'écran cible désigné par Frédéric à ce
  // jour : leur action reste une instruction textuelle, jamais un lien
  // fabriqué vers un écran non confirmé.
  const ACTIONS_FIABILITE = {
    stock_fiable: { libelle: 'Stock de référence non fiable ou indisponible', action: 'Vérifier le dernier relevé de jaugeage', cta: null, cible: null },
    historique_fiable: { libelle: 'Historique de ventes insuffisant', action: "Laisser NEXUS accumuler quelques jours de ventes supplémentaires", cta: null, cible: null },
    prevision_incertaine: { libelle: 'Prévision de ventes encore incertaine', action: "Vérifier qu'aucun jour atypique récent ne fausse la moyenne", cta: null, cible: null },
    anomalie_majeure: { libelle: 'Anomalie détectée (écart physique/théorique au-delà du seuil de tolérance)', action: 'Vérifier les écarts', cta: 'Ouvrir Verify →', cible: 'verify_jour' },
    jaugeage_frais: { libelle: 'Jaugeage ancien (plus d\'un jour)', action: 'Prendre un relevé de jaugeage à jour', cta: null, cible: null },
    couverture_ventes: { libelle: 'Ventes non couvertes en totalité', action: 'Vérifier que le quart en cours a bien été clôturé dans Verify', cta: null, cible: null },
    point_zero_fiable: { libelle: 'Aucun point zéro fiable établi', action: 'Certifier un point zéro pour ce carburant', cta: 'Certifier le point zéro', cible: 'point_zero_panel' },
    livraisons_coherentes: { libelle: 'Livraison en cours incohérente (retard non résolu)', action: 'Rapprocher la livraison en retard', cta: null, cible: null },
  };
  function actionsResolutionFiabilite(detail) {
    if (!detail || !detail.causes || !detail.causes.length) return [];
    return detail.causes.map(cle => ACTIONS_FIABILITE[cle]).filter(Boolean);
  }

  // Actions CONTEXTUELLES au diagnostic d'écart (28/08/2026, nouvelle
  // demande de Frédéric) — remplacent le texte statique et unique
  // d'ACTIONS_FIABILITE.anomalie_majeure ("Vérifier les écarts / Ouvrir
  // Verify →") par une action qui dépend de l'étape RÉELLE où le diagnostic
  // s'arrête (NexusCarburantMoteur.diagnostiquerEcartCarburant, Article 11 —
  // aucun second diagnostic recalculé ici, seulement traduit en libellés).
  // Point 4 : "NEXUS ne doit jamais envoyer automatiquement vers Verify
  // simplement parce qu'il existe un écart" — Verify n'apparaît donc QUE
  // pour le cas 'verify_incomplet', jamais pour 'releve_non_valide' (qui
  // renvoie valider le relevé) ni pour 'anomalie_a_investiguer' (qui renvoie
  // analyser les mouvements, un écran distinct de Verify).
  const ACTIONS_DIAGNOSTIC_ECART = {
    releve_non_valide: {
      libelle: 'Relevé non encore validé par un manager',
      action: 'Valider ou corriger le relevé de jaugeage',
      cta: 'Valider le relevé →', cible: 'releve_jour',
    },
    verify_incomplet: {
      libelle: 'Analyse incomplète — contrôle(s) de caisse manquant(s)',
      action: 'Compléter le(s) contrôle(s) Verify manquant(s) avant de qualifier cet écart',
      cta: 'Ouvrir Verify →', cible: 'verify_jour',
    },
    anomalie_a_investiguer: {
      libelle: 'Anomalie de litrage à investiguer (contrôles de caisse complets, écart persistant)',
      action: 'Analyser les mouvements carburant (jaugeages, livraisons, ventes, corrections, points zéro)',
      cta: 'Analyser les mouvements →', cible: 'historique_mouvements',
    },
  };

  // Résumé des causes "à confirmer", agrégé TOUS carburants confondus
  // (28/08/2026, retour de Frédéric — v2.263) : *"'à confirmer' ne doit
  // jamais être un état sans sortie [...] le manager doit voir
  // immédiatement N éléments à résoudre"*. Une entrée par carburant non
  // fiable, portant sa cause la plus sévère (`detail.causes[0]` — même
  // priorité déjà décidée par `detailQualiteDonneesCommande`, Article 11,
  // aucune 2ᵉ hiérarchie inventée ici). Quand la cause est une anomalie de
  // jaugeage ET que l'écart physique/théorique réel est connu, l'entrée
  // porte ce chiffre exact (`ecartL`) — jamais un texte vague qui
  // masquerait l'ampleur du problème ; sinon `ecartL` reste `null` et
  // l'écran retombe sur le libellé générique de la cause (Article 5,
  // jamais une valeur inventée). Le formatage (signe, séparateur de
  // milliers, nom d'affichage du carburant) reste entièrement à la charge
  // de l'écran — ce moteur ne renvoie que des données structurées.
  // `carburantsInclus` (28/08/2026, v2.264, point 2 — retour de Frédéric :
  // "Une anomalie ne doit bloquer la recommandation que si elle peut
  // réellement modifier la décision. Le GNR non évalué ne doit pas
  // nécessairement bloquer une commande GO.") — filtre optionnel : quand
  // fourni (tableau des clés carburant réellement retenues dans la
  // commande, `Object.keys(commandeRecommandee.volumes)`), un carburant NON
  // inclus dans la décision (ex. GNR non évalué alors que seul GO est
  // commandé) n'apparaît plus dans le résumé — sa donnée insuffisante reste
  // vraie et visible ailleurs (badge par carburant, "Voir les calculs"),
  // mais elle ne doit plus faire dire à la carte "la commande n'est pas
  // confirmable" alors que la commande réelle (GO) n'a, elle, aucun
  // problème. Quand `carburantsInclus` est omis/`null` (aucune commande
  // n'a pu être établie du tout), TOUS les carburants non fiables comptent
  // — c'est précisément ce qui explique l'absence de recommandation
  // (comportement historique, inchangé).
  function resumerCausesConfirmationCommande(parCarburantDetails, carburantsInclus) {
    if (!parCarburantDetails) return [];
    const filtrerParInclusion = Array.isArray(carburantsInclus);
    return Object.keys(parCarburantDetails)
      .filter(carburant => !filtrerParInclusion || carburantsInclus.includes(carburant))
      .map(carburant => {
        const info = parCarburantDetails[carburant];
        const detail = info && info.detailConfiance;
        if (!detail || detail.niveau === 'fiable' || !detail.causes || !detail.causes.length) return null;
        const causePrincipale = detail.causes[0];
        // 28/08/2026, nouvelle demande de Frédéric — quand la cause est
        // 'anomalie_majeure', l'action affichée ne doit plus être le texte
        // statique "Ouvrir Verify" (ACTIONS_FIABILITE) mais celle qui
        // correspond à l'étape RÉELLE où le diagnostic d'écart s'arrête
        // (`info.diagnosticEcart`, déjà calculé par
        // NexusCarburantCommandeDonnees.evaluerCommandeCarburantSite,
        // Article 11 — aucun second diagnostic ici). Repli sur
        // ACTIONS_FIABILITE si `diagnosticEcart` manque (robustesse
        // Article 5, ex. anciens appelants/tests qui ne le fournissent pas
        // encore) — jamais une exception.
        const diagEcart = causePrincipale === 'anomalie_majeure' ? info.diagnosticEcart : null;
        const actionDiag = diagEcart ? ACTIONS_DIAGNOSTIC_ECART[diagEcart.cas] : null;
        const action = actionDiag || ACTIONS_FIABILITE[causePrincipale];
        if (!action) return null;
        const ecartConnu = causePrincipale === 'anomalie_majeure' && info.ecartPhysiqueTheoriqueL != null;
        return {
          carburant, cause: causePrincipale, niveau: detail.niveau,
          // `action` (28/08/2026, v2.264, point 7 — retour de Frédéric :
          // "Chaque statut « à confirmer » doit dire exactement ce qu'il
          // faut faire pour obtenir la confirmation.") — jusqu'ici cette
          // fonction exposait `libelle` (le PROBLÈME) mais jamais l'action
          // concrète pour le résoudre, alors qu'ACTIONS_FIABILITE la porte
          // déjà pour toutes les causes (Article 11, aucune nouvelle
          // donnée : simple oubli de relais, corrigé ici).
          libelle: action.libelle, action: action.action, cta: action.cta, cible: action.cible,
          ecartL: ecartConnu ? info.ecartPhysiqueTheoriqueL : null,
          // Diagnostic complet transmis pour que l'écran puisse détailler
          // (point 5 — "Verify : Quart 2 du 27/08 manquant") sans avoir à
          // le redemander/recalculer (Article 11).
          diagnosticEcart: diagEcart || null,
        };
      })
      .filter(Boolean);
  }

  // Trois états de confirmation de la commande, mutuellement exclusifs
  // (28/08/2026, v2.264, point 1 — retour de Frédéric : "Ne jamais afficher
  // simultanément « CALCUL SUSPENDU » et « Commande recommandée ». Créer
  // trois états : Confirmée / Proposition à confirmer / Calcul impossible.")
  // — 'confirmee' : aucune cause à résoudre parmi les carburants retenus.
  // 'proposition_a_confirmer' : une commande réelle existe (au moins un
  // volume > 0 dans `commandeRecommandee.volumes`) MAIS au moins un
  // carburant qu'elle inclut a une cause à résoudre — la proposition
  // s'affiche quand même, jamais masquée, avec ses réserves explicites.
  // 'calcul_impossible' : aucune commande n'a pu être établie ET des causes
  // documentées expliquent pourquoi — jamais les deux affichages
  // contradictoires en même temps. Pure, aucune dépendance Verify (Article
  // 5/11 : ne fait que lire commandeRecommandee/causesAConfirmer déjà
  // calculés ailleurs).
  function etatConfirmationCommande({ commandeRecommandee, causesAConfirmer }) {
    const causes = causesAConfirmer || [];
    if (!causes.length) return 'confirmee';
    const aUneCommandeReelle = !!(commandeRecommandee && commandeRecommandee.volumes
      && Object.values(commandeRecommandee.volumes).some(v => v > 0));
    return aUneCommandeReelle ? 'proposition_a_confirmer' : 'calcul_impossible';
  }

  // ============================================================
  // G. ÉVALUATION COMPLÈTE D'UN CARBURANT, PUIS DE TOUS LES CARBURANTS
  //    (§27, l'objet de sortie du moteur)
  // ============================================================

  // Recherche bornée (14 jours, horizon de planification raisonnable pour
  // ce cahier — au-delà, "confortable" suffit comme réponse, jamais un
  // calcul de précision inutile sur un horizon lointain) du premier jour où
  // ce carburant entrerait lui-même dans sa fenêtre de commande (moment
  // idéal ou sécurité) — alimente l'optimisation multi-carburant (§14-16)
  // et le message "à anticiper" (§11, "SP95 — commande probablement
  // nécessaire demain avant 11h").
  function joursAvantBesoinCarburant(args) {
    for (let j = 1; j <= 14; j++) {
      const dISO = ajouterJoursISO(args.maintenantISO, j);
      const prochainCreneau = prochainJourLivraisonPossible(dISO, args.config, unionJours(args.joursFeriesISO, args.joursFermesISO));
      // `ancreStockISO` reste TOUJOURS args.maintenantISO ici : le seul stock
      // physique fiable connu est celui d'aujourd'hui — on simule "et si on
      // décidait de commander dans j jours", pas "et si on avait un nouveau
      // relevé dans j jours" (qu'on n'a évidemment pas encore).
      const sc = evaluerScenarioCommande({ ...args, dateCommandeISO: dISO, heureCommandeHHMM: '00:00', ancreStockISO: args.maintenantISO });
      const scAttente = prochainCreneau
        ? evaluerScenarioCommande({ ...args, dateCommandeISO: prochainCreneau, heureCommandeHHMM: '00:00', ancreStockISO: args.maintenantISO })
        : null;
      const e = determinerEtatCommande({ scenarioMaintenant: sc, scenarioAttente: scAttente });
      if (e.etat === 'moment_ideal' || e.etat === 'securite') return j;
    }
    return null;
  }

  // Évaluation complète d'UN carburant — l'entrée que l'écran/le chargeur
  // consomment directement pour construire la carte "Prochaine commande"
  // (§22) et alimenter l'optimisation multi-carburant.
  // Écart ORDINAIRE maximal entre deux livraisons, en jours calendaires, déduit
  // des seuls `jours_livraison_iso` de la station (aucun férié) : lundi à
  // vendredi donne 3 (vendredi vers lundi). Tout écart plus long entre la
  // livraison retenue et la suivante est un pont (férié, jour sauté) : seul
  // cas où le besoin doit couvrir jusqu'à la livraison suivante. Rien n'est
  // fixé en dur : une autre station, d'autres jours, un autre écart ordinaire.
  function ecartLivraisonOrdinaireMaxJours(config) {
    let max = 0;
    for (let i = 0; i < 7; i++) {
      const jour = ajouterJoursISO('2024-01-01', i); // un lundi, semaine type sans férié
      if (!estJourLivraisonPossible(jour, config, [])) continue;
      const suivant = prochainJourLivraisonPossible(jour, config, []);
      if (suivant) max = Math.max(max, joursEntre(jour, suivant).length);
    }
    return max;
  }

  // Besoin d'un carburant dont la livraison retenue précède un PONT (28/12/2026,
  // défaut du moteur de commande) : ventes prévues de la livraison retenue
  // jusqu'à la livraison possible SUIVANTE (exclue), plus la réserve de
  // sécurité du scénario, moins le stock prévu au début du jour de livraison.
  // Retourne null hors pont (écart <= écart ordinaire) ou si une donnée manque :
  // l'appelant garde alors son besoin historique, strictement inchangé.
  // `livraisonSuivanteForceeISO` (lot Ponts) : couvrir jusqu'à CETTE livraison, quel que soit l'écart (la veille du
  // dernier créneau avant un pont). Absent : comportement de #747, strictement inchangé.
  function besoinCouvrantLivraisonSuivante({ scenario, config, joursFeriesISO, historiqueParJour, carburant, joursFermesISO, livraisonSuivanteForceeISO }) {
    if (!scenario || !scenario.livraisonISO || scenario.securiteL == null) return null;
    const debut = scenario.stockPrevuDebutJourLivraisonL;
    if (debut == null) return null;
    const suivante = livraisonSuivanteForceeISO
      || prochainJourLivraisonPossible(scenario.livraisonISO, config, unionJours(joursFeriesISO, joursFermesISO));
    if (!suivante) return null;
    const dates = joursEntre(scenario.livraisonISO, suivante);
    // DIR-4d, volet 3 : en fin de mois (hors « pont de mois » et hors livraison suivante forcée), la couverture jusqu'à la livraison
    // suivante commence dès que l'écart dépasse la RÉSERVE de fin de mois (1 jour par défaut), et non l'écart ordinaire : un jeudi
    // livré le vendredi couvre alors le week-end. Ailleurs le seuil reste l'écart ordinaire, strictement inchangé. Le test de fin de mois
    // porte sur `dateEffective` (le jour où la commande est réellement passée, après la coupure) ; la réserve de `securiteL` suit la date de
    // commande demandée : les deux ne diffèrent que pour une commande passée après la coupure le dernier jour d'un mois.
    const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))
      ? reserveCibleJours(scenario.dateEffective, config) : null;
    const seuilJours = (typeof reserveFinMoisJours === 'number' && isFinite(reserveFinMoisJours)) ? reserveFinMoisJours : ecartLivraisonOrdinaireMaxJours(config);
    if (!livraisonSuivanteForceeISO && dates.length <= seuilJours) return null;
    const ventes = prevoirConsommationFenetre({ historiqueParJour, carburant, datesCiblesISO: dates, joursFeriesISO, joursFermesISO });
    if (ventes.total == null) return null;
    return Math.max(0, ventes.total + scenario.securiteL - debut);
  }

  // Paramètre de station `jours_sans_livraison_pont_min` (N, en jours SANS livraison) : entier >= 1, sinon la règle
  // d'anticipation est ÉTEINTE (absent, nul, texte, négatif).
  function joursSansLivraisonPontMin(config) {
    const n = config ? config.jours_sans_livraison_pont_min : null;
    return (typeof n === 'number' && Number.isInteger(n) && n >= 1) ? n : null;
  }

  // Premier pont à venir : une livraison L suivie d'au moins N jours sans livraison avant la livraison possible suivante.
  // Retourne le dernier jour de commande qui livre L (d*), le jour de commande conseillé (la veille, d_ant : le jour de
  // commande possible juste avant d*), L et la livraison d'après le pont. Recherche bornée à 14 jours de commande.
  // Fonction pure, éteinte (null) sans N.
  function creneauAvantPont({ dateEffectiveISO, config, joursFeriesISO, joursFermesISO }) {
    const N = joursSansLivraisonPontMin(config);
    if (N == null || !dateEffectiveISO || !config) return null;
    const bloques = unionJours(joursFeriesISO, joursFermesISO);
    const commandable = (d) => (config.jours_commande_iso == null ? true : estJourCommandePossible(d, config, bloques) === true);
    // Jours de commande possibles à partir de la date effective, avec leur livraison.
    const jours = [];
    let d = dateEffectiveISO;
    for (let i = 0; i < 28 && jours.length < 14; i++) {
      if (commandable(d)) {
        const liv = prochainJourLivraisonPossible(d, config, bloques);
        if (liv) jours.push({ jourISO: d, livraisonISO: liv });
      }
      d = ajouterJoursISO(d, 1);
    }
    for (let k = 0; k < jours.length; k++) {
      const L = jours[k].livraisonISO;
      const suivante = prochainJourLivraisonPossible(L, config, bloques);
      if (!suivante) continue;
      const sansLivraison = joursEntre(L, suivante).length - 1;
      if (sansLivraison < N) continue;
      // d* = dernier jour de commande de ce groupe (même livraison L).
      let kd = k;
      while (kd + 1 < jours.length && jours[kd + 1].livraisonISO === L) kd++;
      // Annonce limitée aux cinq prochains jours de commande : un pont plus lointain ne dit rien encore (pas de bruit une semaine avant).
      if (kd > 4) return null;
      // Jour conseillé : le jour de commande possible juste avant le groupe, dont la livraison tombe AVANT L (créneau de
      // rattrapage réel). Absent si d* est le premier jour de commande possible.
      const veille = k > 0 ? jours[k - 1] : null;
      return {
        dernierJourCommandeISO: jours[kd].jourISO,
        jourConseilleISO: veille ? veille.jourISO : null,
        livraisonConseilleeISO: veille ? veille.livraisonISO : null,
        livraisonDernierISO: L,
        livraisonApresPontISO: suivante,
        joursSansLivraison: sansLivraison,
      };
    }
    return null;
  }

  // ------------------------------------------------------------
  // DIR-4d, volets 1 et 2 : la carte DIT quand la cuve ne suffit pas. Ces calculs EXPOSENT un constat, ils ne changent ni l'état ni le
  // volume proposé. Le plafond de capacité est la limite de remplissage (une capacité calculée sur un stock prévu négatif la dépasse :
  // ce défaut du calcul de capacité est un lot séparé, il n'est plafonné ici que pour les messages).
  // ------------------------------------------------------------
  const PAS_MESSAGE_L = 1000;
  function plafonnerCapacitePourMessageL(capaciteL, limiteRemplissageL) {
    if (capaciteL == null || limiteRemplissageL == null) return null;
    return Math.floor(Math.min(Math.max(0, capaciteL), limiteRemplissageL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;
  }

  // Volet 1. Manque de couverture du pont : besoin brut jusqu'à la livraison d'après le pont moins ce que la cuve peut recevoir, arrondi au
  // millier supérieur. Seulement le jour conseillé et le dernier créneau, états « sécurité » et « moment idéal ». Null sinon (ou si le manque est nul).
  function evaluerCouverturePont({ etat, avantPont, scenarioMaintenant, limiteRemplissageL, config, joursFeriesISO, joursFermesISO, historiqueParJour, carburant }) {
    if (!avantPont || !scenarioMaintenant || (etat !== 'securite' && etat !== 'moment_ideal')) return null;
    const jour = scenarioMaintenant.dateEffective;
    if (!jour || (jour !== avantPont.jourConseilleISO && jour !== avantPont.dernierJourCommandeISO)) return null;
    const besoinL = besoinCouvrantLivraisonSuivante({ scenario: scenarioMaintenant, config, joursFeriesISO, historiqueParJour, carburant, joursFermesISO, livraisonSuivanteForceeISO: avantPont.livraisonApresPontISO });
    if (besoinL == null || !(besoinL > 0) || limiteRemplissageL == null || scenarioMaintenant.stockPrevuLivraisonL == null) return null;
    const capaciteL = plafonnerCapacitePourMessageL(capaciteDisponibleLivraison(limiteRemplissageL, scenarioMaintenant.stockPrevuLivraisonL), limiteRemplissageL);
    const manqueCouverturePontL = Math.ceil(Math.max(0, besoinL - capaciteL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;
    if (!(manqueCouverturePontL > 0)) return null;
    return { manqueCouverturePontL, capaciteL, besoinL, jusquAuISO: avantPont.livraisonApresPontISO };
  }

  // Volet 2. Commande impossible aujourd'hui : état « sécurité » ou « moment idéal » mais capacité à la livraison sous le minimum camion.
  // Prochaine possibilité : premier jour de commande ultérieur (14 jours au plus) où la capacité à la livraison atteint le minimum.
  // Rupture estimée : premier jour où le stock, sans livraison nouvelle (la commande en cours DATÉE reste comptée), passerait sous zéro.
  function evaluerCommandeImpossible({ etat, scenarioMaintenant, capaciteDisponibleL, limiteRemplissageL, config, argsScenario, maintenantISO, joursFeriesISO, joursFermesISO, historiqueParJour, carburant, stockActuelL, consommationMoyenneJour, commandeEnCoursVolumeL, commandeEnCoursLivraisonPrevueLe }) {
    const minimumL = config ? config.minimum_camion_litres : null;
    if (!scenarioMaintenant || !scenarioMaintenant.livraisonISO || !(minimumL > 0) || capaciteDisponibleL == null || limiteRemplissageL == null) return null;
    if ((etat !== 'securite' && etat !== 'moment_ideal') || !(capaciteDisponibleL < minimumL)) return null;
    const joursBloquesMessage = unionJours(joursFeriesISO, joursFermesISO);
    let prochaine = null;
    for (let i = 1; i <= 14 && !prochaine; i++) {
      const d = ajouterJoursISO(maintenantISO, i);
      if (config.jours_commande_iso != null && estJourCommandePossible(d, config, joursBloquesMessage) !== true) continue;
      const sc = evaluerScenarioCommande({ ...argsScenario, dateCommandeISO: d, heureCommandeHHMM: '00:00', ancreStockISO: maintenantISO });
      if (!sc || !sc.livraisonISO || sc.stockPrevuLivraisonL == null) continue;
      const capa = Math.min(limiteRemplissageL, Math.max(0, limiteRemplissageL - sc.stockPrevuLivraisonL));
      if (capa >= minimumL) prochaine = { commandeLe: d, livraisonLe: sc.livraisonISO, capaciteL: Math.floor(capa / PAS_MESSAGE_L) * PAS_MESSAGE_L };
    }
    let ruptureEstimeeLe = null;
    if (stockActuelL != null) {
      const dateLivEnCours = commandeEnCoursLivraisonPrevueLe ? String(commandeEnCoursLivraisonPrevueLe).slice(0, 10) : null;
      let stock = stockActuelL;
      for (let i = 0; i < 21 && !ruptureEstimeeLe; i++) {
        const d = ajouterJoursISO(maintenantISO, i);
        if (Number(commandeEnCoursVolumeL) > 0 && dateLivEnCours && /^\d{4}-\d{2}-\d{2}$/.test(dateLivEnCours) && d === dateLivEnCours && !commandeEchue({ date: dateLivEnCours, maintenantISO, heureMaintenantHHMM: argsScenario.heureMaintenantHHMM, heureLimiteRetardHHMM: argsScenario.heureLimiteRetardHHMM, fuseauStationConnu: argsScenario.fuseauStationConnu })) stock += Number(commandeEnCoursVolumeL);
        const p = prevoirConsommationJour({ historiqueParJour, carburant, dateCibleISO: d, estJourFerie: (joursFeriesISO || []).includes(d), joursFeriesHistoriquesISO: joursFeriesISO });
        const vente = (joursFermesISO || []).includes(d) ? 0 : (p.prevision != null ? p.prevision : consommationMoyenneJour);
        if (vente == null) { ruptureEstimeeLe = null; break; }
        stock -= vente;
        if (stock < 0) ruptureEstimeeLe = d;
      }
    }
    return {
      commandeImpossibleMotif: 'capacite_sous_minimum_camion',
      capaciteDisponibleL: plafonnerCapacitePourMessageL(capaciteDisponibleL, limiteRemplissageL),
      minimumCamionL: minimumL, livraisonLe: scenarioMaintenant.livraisonISO, prochaine, ruptureEstimeeLe,
      tropTard: !!(prochaine && ruptureEstimeeLe && ruptureEstimeeLe < prochaine.livraisonLe),
    };
  }

  // Textes des deux messages : UNE voix, utilisée par la page, la fiche et les épreuves. `nom` (nom du carburant) seulement quand il y en a plusieurs à la fois.
  function fmtMessageL(n) { return Math.round(n).toLocaleString('fr-FR'); }
  function jjmmMessage(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
  // UNE table de noms : celle du moteur Carburants (NOM_CARBURANT_COURT : GO, SP95, GNR), déjà lue plus bas par calculerCandidatCommande.
  // Jamais la clé brute (« sp95 ») dans un texte affiché ; une clé inconnue est écrite en majuscules.
  function nomCarburantMessage(cle) {
    const T = (global.NexusCarburantMoteur && global.NexusCarburantMoteur.NOM_CARBURANT_COURT) || { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
    return T[cle] || String(cle).toUpperCase();
  }
  function libelleCouverturePont(c, nom) {
    if (!c || !(c.manqueCouverturePontL > 0)) return null;
    return 'Couverture du pont insuffisante' + (nom ? ' (' + nom + ')' : '') + ' : il manque environ ' + fmtMessageL(c.manqueCouverturePontL) + ' L pour tenir jusqu\'au ' + jjmmMessage(c.jusquAuISO) + '. La cuve ne peut recevoir que ' + fmtMessageL(c.capaciteL) + ' L.';
  }
  function libellesCommandeImpossible(ci, nom) {
    if (!ci) return null;
    const p = ci.prochaine;
    const l1 = 'Commande impossible aujourd\'hui' + (nom ? ' (' + nom + ')' : '') + ' : la cuve ne pourra recevoir que ' + fmtMessageL(ci.capaciteDisponibleL) + ' L le ' + jjmmMessage(ci.livraisonLe) + ', sous le minimum de commande de ' + fmtMessageL(ci.minimumCamionL) + ' L. '
      + (p ? 'Prochaine possibilité : commande du ' + jjmmMessage(p.commandeLe) + ', livraison le ' + jjmmMessage(p.livraisonLe) + '.' : 'Aucune possibilité dans les 14 jours.');
    const l2 = ci.tropTard
      ? 'Trop tard pour éviter la rupture : rupture estimée le ' + jjmmMessage(ci.ruptureEstimeeLe) + ', avant cette livraison.'
      : 'Pas de rupture attendue avant cette livraison.';
    return [l1, l2];
  }

  function evaluerCarburant({
    carburant, maintenantISO, heureMaintenantHHMM, config, joursFeriesISO,
    stockActuelL, limiteRemplissageL, consommationMoyenneJour, historiqueParJour,
    commandeEnCoursVolumeL, stockFiable,
    // 27/08/2026, point 15 — signaux bruts optionnels pour la fiabilité à 6
    // facteurs (voir detailQualiteDonneesCommande) : chacun reste `null`/
    // `undefined` par défaut si l'appelant ne les fournit pas encore, ce
    // qui NE PÉNALISE JAMAIS la fiabilité (Article 5 — l'absence
    // d'information n'est pas une anomalie constatée).
    jaugeageOuvertureLe, ventesDepuisJaugeageL, pointZeroExiste,
    commandeEnCoursLivraisonPrevueLe, anomalieMajeure, heureLimiteRetardHHMM, fuseauStationConnu,
    // Fermetures exceptionnelles A VENIR de la station (liste de dates ISO). Absente : comportement historique.
    joursFermesISO,
  }) {
    const args = { config, joursFeriesISO, joursFermesISO, stockActuelL, consommationMoyenneJour, historiqueParJour, carburant, commandesEnCoursVolumeL: commandeEnCoursVolumeL, commandeEnCoursLivraisonPrevueLe, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu };
    const scenarioMaintenant = evaluerScenarioCommande({ ...args, dateCommandeISO: maintenantISO, heureCommandeHHMM: heureMaintenantHHMM });
    // "Attendre" = rater le cutoff d'aujourd'hui et agir au PROCHAIN créneau
    // valide (le prochain jour de livraison autorisé, jamais simplement
    // "demain" — un samedi/dimanche/férié ne change rien à la fenêtre par
    // rapport à aujourd'hui, exactement l'exemple vendredi du cahier §13 :
    // attendre jusqu'à samedi ne change rien, la vraie perte vient de rater
    // le cutoff du jour ouvré lui-même).
    const prochainCreneauISO = prochainJourLivraisonPossible(maintenantISO, config, unionJours(joursFeriesISO, joursFermesISO));
    const scenarioAttente = prochainCreneauISO
      ? evaluerScenarioCommande({ ...args, dateCommandeISO: prochainCreneauISO, heureCommandeHHMM: '00:00', ancreStockISO: maintenantISO })
      : null;
    const etatInfo = determinerEtatCommande({ scenarioMaintenant, scenarioAttente });
    const attente = evaluerAttenteCommande({ scenarioMaintenant, scenarioAttente });

    // Besoin minimum de sécurité (§5 du cahier développeur "NEXUS — Règles
    // du moteur de commande carburant", 25/08/2026) : max(0, réserve cible -
    // stock prévu à la livraison) — JAMAIS la capacité disponible de la
    // cuve. Corrige une confusion identifiée par l'audit développeur : ce
    // champ (alors nommé besoinTheoriqueL) valait auparavant
    // capaciteDisponibleLivraison(...), transformant directement "capacité
    // restante" en "volume à commander" — exactement la "Règle absolue"
    // interdite en page 2 du cahier ("Le moteur ne doit jamais transformer
    // directement « capacité restante dans la cuve » en « volume à
    // commander ». Il doit d'abord calculer le besoin de sécurité, la
    // capacité disponible, les scénarios de livraison, puis choisir une
    // quantité optimale entre ces bornes."). C'est ce bug précis qui
    // produisait une recommandation automatiquement égale à la capacité
    // disponible (ex. 23 170 L pour SP95 sur vito-sainte-marie, cas cité
    // nommément par l'audit comme exemple à ne jamais reproduire) au lieu du
    // besoin réel de sécurité, généralement bien inférieur.
    let besoinMinimumSecuriteL = null;
    if (scenarioMaintenant && scenarioMaintenant.securiteL != null && scenarioMaintenant.stockPrevuLivraisonL != null) {
      besoinMinimumSecuriteL = Math.max(0, scenarioMaintenant.securiteL - scenarioMaintenant.stockPrevuLivraisonL);
    }
    // Pont : couvrir jusqu'à la livraison possible suivante, plafonné à la
    // capacité disponible (jamais remplacé par elle). Ne s'applique qu'aux
    // états qui déclenchent une commande ; le besoin historique reste un plancher.
    if ((etatInfo.etat === 'moment_ideal' || etatInfo.etat === 'securite') && besoinMinimumSecuriteL != null) {
      const besoinPont = besoinCouvrantLivraisonSuivante({ scenario: scenarioMaintenant, config, joursFeriesISO, historiqueParJour, carburant, joursFermesISO });
      if (besoinPont != null) {
        const capacite = (limiteRemplissageL != null && scenarioMaintenant.stockPrevuLivraisonL != null)
          ? capaciteDisponibleLivraison(limiteRemplissageL, scenarioMaintenant.stockPrevuLivraisonL) : null;
        const plafonne = capacite != null ? Math.min(besoinPont, Math.max(0, capacite)) : besoinPont;
        besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL, plafonne);
      }
    }
    // Dernier créneau avant un pont (lot Ponts) : éteint sans `jours_sans_livraison_pont_min`. L'annonce (`avantPont`) est
    // faite dès qu'un pont approche ; l'ANTICIPATION (état moment idéal un jour de commande plus tôt) n'a lieu que le jour
    // de commande conseillé ET si le besoin de pont est POSITIF (couvrir jusqu'à la livraison d'après le pont).
    let avantPont = null;
    if (scenarioMaintenant && scenarioMaintenant.dateEffective) {
      const cr = creneauAvantPont({ dateEffectiveISO: scenarioMaintenant.dateEffective, config, joursFeriesISO, joursFermesISO });
      if (cr) {
        avantPont = { ...cr, anticipation: false, besoinPontL: null };
        const jourConseille = cr.jourConseilleISO && scenarioMaintenant.dateEffective === cr.jourConseilleISO;
        if (jourConseille && etatInfo.etat !== 'securite' && etatInfo.etat !== 'moment_ideal' && etatInfo.etat !== 'non_calculable') {
          const besoinPont = besoinCouvrantLivraisonSuivante({ scenario: scenarioMaintenant, config, joursFeriesISO, historiqueParJour, carburant, joursFermesISO, livraisonSuivanteForceeISO: cr.livraisonApresPontISO });
          avantPont.besoinPontL = besoinPont;
          if (besoinPont != null && besoinPont > 0) {
            const capacite = (limiteRemplissageL != null && scenarioMaintenant.stockPrevuLivraisonL != null)
              ? capaciteDisponibleLivraison(limiteRemplissageL, scenarioMaintenant.stockPrevuLivraisonL) : null;
            const plafonne = capacite != null ? Math.min(besoinPont, Math.max(0, capacite)) : besoinPont;
            besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL == null ? 0 : besoinMinimumSecuriteL, plafonne);
            etatInfo.etat = 'moment_ideal';
            avantPont.anticipation = true;
          }
        }
      }
    }
    // Capacité disponible à la livraison — plafond dur DISTINCT du besoin
    // (§11 de l'audit : "la carte doit distinguer « capacité disponible » et
    // « volume conseillé »"), exposée ici pour que l'écran l'affiche sans la
    // recalculer (Article 11 — même formule que celle utilisée par le
    // chargeur pour capacitesDisponiblesL, jamais un second calcul divergent).
    let capaciteDisponibleL = null;
    if (scenarioMaintenant && limiteRemplissageL != null && scenarioMaintenant.stockPrevuLivraisonL != null) {
      capaciteDisponibleL = capaciteDisponibleLivraison(limiteRemplissageL, scenarioMaintenant.stockPrevuLivraisonL);
    }

    const joursAvantBesoin = (etatInfo.etat === 'moment_ideal' || etatInfo.etat === 'securite')
      ? 0
      : joursAvantBesoinCarburant(args);

    // DIR-4d : constats exposés (aucun effet sur l'état ni sur le volume).
    const couverturePont = evaluerCouverturePont({ etat: etatInfo.etat, avantPont, scenarioMaintenant, limiteRemplissageL, config, joursFeriesISO, joursFermesISO, historiqueParJour, carburant });
    const commandeImpossible = evaluerCommandeImpossible({ etat: etatInfo.etat, scenarioMaintenant, capaciteDisponibleL, limiteRemplissageL, config, argsScenario: args, maintenantISO, joursFeriesISO, joursFermesISO, historiqueParJour, carburant, stockActuelL, consommationMoyenneJour, commandeEnCoursVolumeL, commandeEnCoursLivraisonPrevueLe });

    const previsionConfiance = scenarioMaintenant ? scenarioMaintenant.confiance : 'non_calculable';

    // 27/08/2026, point 15 — les 4 signaux secondaires dérivés des valeurs
    // brutes reçues ci-dessus (Article 11 : chaque calcul de dérivation
    // vit dans SA propre fonction pure déjà réutilisable ailleurs, jamais
    // recopié ici).
    const jaugeageFrais = jaugeageEstFrais(jaugeageOuvertureLe, maintenantISO);
    const couvertureVentesComplete = (ventesDepuisJaugeageL === undefined) ? undefined : ventesDepuisJaugeageL != null;
    const livraisonsCoherentes = livraisonEnCoursCoherente(commandeEnCoursLivraisonPrevueLe, maintenantISO);
    const detailQualite = detailQualiteDonneesCommande({
      stockFiable, previsionConfiance, jaugeageFrais, couvertureVentesComplete,
      pointZeroFiable: pointZeroExiste, livraisonsCoherentes, anomalieMajeure,
    });

    return {
      carburant, etat: etatInfo.etat, scenarioMaintenant, scenarioAttente, attente, avantPont,
      commandeEnCoursComptee: scenarioMaintenant ? scenarioMaintenant.commandeEnCoursComptee : null,
      besoinMinimumSecuriteL, capaciteDisponibleL, joursAvantBesoin,
      // DIR-4d (champs additifs) : manque de couverture du pont (volet 1) et commande impossible (volet 2), null quand ils ne s'appliquent pas.
      couverturePont, manqueCouverturePontL: couverturePont ? couverturePont.manqueCouverturePontL : null,
      commandeImpossible, commandeImpossibleMotif: commandeImpossible ? commandeImpossible.commandeImpossibleMotif : null,
      confiance: detailQualite.niveau,
      // Détail des 6 facteurs (point 15) — exposé pour un futur "Voir le
      // détail de la fiabilité" côté écran, jamais recalculé une 2ᵉ fois
      // si l'écran en a besoin plus tard (Article 11).
      detailConfiance: detailQualite,
    };
  }

  // Pire état parmi tous les carburants actifs (jamais une moyenne — un
  // seul carburant en sécurité doit dominer l'affichage, même règle que
  // statutGlobalControle dans le moteur Carburants existant, Article 11).
  const ORDRE_ETAT_GLOBAL = ['securite', 'moment_ideal', 'a_anticiper', 'confortable', 'non_calculable'];
  function determinerEtatGlobal(parCarburant) {
    const etats = Object.values(parCarburant || {}).map(e => e.etat);
    return ORDRE_ETAT_GLOBAL.find(e => etats.includes(e)) || 'non_calculable';
  }

  // Construit l'objet complet §27 : évaluation par carburant + décision
  // multi-carburant + volumes arrondis finaux. `evaluationsParCarburant` =
  // { sp95: evaluerCarburant(...), go: ..., gnr: ... si actif } — construit
  // par l'appelant (la boucle sur les carburants actifs appartient à la
  // couche données, ce moteur reste pur et ne sait rien de la config des
  // cuves du site).
  // `viserCamionComplet` (25/08/2026, retour de Frédéric) : transmis tel
  // quel à `optimiserCommandeMultiCarburant` — calculé par l'appelant
  // (couche données, via `estFinDeMois`), ce moteur reste pur et ne connaît
  // pas la date du jour par lui-même (Article 11, même discipline que
  // `maintenantISO` déjà injecté partout ailleurs dans ce fichier).
  // CTA structuré (06/09/2026, decision-2.md condition 6 + audit E3) —
  // pilote le bouton d'action de l'écran à partir des seuls états déjà
  // calculés par ce moteur, jamais un second calcul métier côté HTML
  // (Article 11). `Préparer ma commande` seulement si une commande a pu
  // être établie ET que le créneau est réellement commandable maintenant
  // (ou que la commandabilité n'est pas configurée pour ce site — repli
  // historique, decision-2.md condition 3) ET qu'aucun arbitrage
  // quantité/calendrier ne subsiste (`motifsNonCompletion`) ; sinon
  // `Simuler ma commande`.
  function determinerCtaCommande(evaluationGlobale) {
    if (!evaluationGlobale || !evaluationGlobale.commandeRecommandee) {
      return { action: 'simuler', motif: 'aucune_commande_directement_preparable' };
    }
    if (evaluationGlobale.commandableMaintenant === false) {
      return { action: 'simuler', motif: 'creneau_non_commandable' };
    }
    const motifsNonCompletion = (evaluationGlobale.optimisation && evaluationGlobale.optimisation.motifsNonCompletion) || {};
    if (Object.keys(motifsNonCompletion).length) {
      return { action: 'simuler', motif: 'arbitrage_quantite' };
    }
    return { action: 'preparer', motif: null };
  }

  function construireEvaluationGlobale({ evaluationsParCarburant, config, capacitesDisponiblesL, viserCamionComplet }) {
    const pourOptimisation = {};
    Object.entries(evaluationsParCarburant || {}).forEach(([c, ev]) => {
      pourOptimisation[c] = {
        etat: ev.etat, besoinMinimumSecuriteL: ev.besoinMinimumSecuriteL, joursAvantBesoin: ev.joursAvantBesoin,
        // Nécessaires à la phase "camion complet" (complétion au prorata de
        // la consommation, plafond de surstock) — déjà calculés ailleurs,
        // jamais un second calcul (Article 11).
        consommationMoyenneJour: ev.consommationMoyenneJour,
        stockPrevuLivraisonL: ev.scenarioMaintenant ? ev.scenarioMaintenant.stockPrevuLivraisonL : null,
      };
    });

    const optim = optimiserCommandeMultiCarburant({
      parCarburant: pourOptimisation,
      minimumCamionL: config ? config.minimum_camion_litres : null,
      maximumCamionL: (config && config.maximum_camion_litres) || MAXIMUM_CAMION_LITRES,
      capacitesDisponiblesL,
      viserCamionComplet,
    });

    let commandeRecommandee = null;
    if (optim.decision === 'commander') {
      // Compartiments camion en m³ complets (25/08/2026, retour de Frédéric :
      // "les compartiments du camion sont en m3 complet et non au litre") —
      // TOUT volume final recommandé doit être un multiple de 1000 L, y
      // compris quand il est plafonné par la capacité physique disponible.
      // Déclaré avant son premier usage (avant, seulement défini plus bas,
      // dupliqué implicitement par le Math.floor() nu du plafond ci-dessous).
      const pasArrondi = 1000;
      const volumesArrondis = {};
      let totalArrondi = 0;
      Object.entries(optim.volumesRetenus).forEach(([c, v]) => {
        const ev = evaluationsParCarburant[c];
        const margeSecuriteOk = ev && ev.scenarioMaintenant && ev.scenarioMaintenant.margeJours != null
          ? ev.scenarioMaintenant.margeJours >= 0 : null;
        let arrondi = arrondirVolumeCommande(v, { margeSecuriteOk });
        // P0 (25/08/2026, retour de Frédéric — cas réel vito-sainte-marie :
        // SP95 stock prévu 5 591 L, limite de remplissage 28 761 L, capacité
        // disponible 23 170 L, mais recommandation affichée 24 000 L,
        // dépassant la capacité physique de 830 L). arrondirVolumeCommande
        // arrondit AU-DESSUS quand la marge de sécurité est insuffisante
        // (margeSecuriteOk === false) sans jamais savoir ce que la cuve peut
        // physiquement recevoir — l'arrondi de sécurité ne doit cependant
        // jamais dépasser la capacité disponible à la livraison. Priorité
        // explicite du cahier : "sécurité > capacité physique > réserve 3
        // jours [...]" — la capacité physique reste un plafond dur, même si
        // cela signifie rester en-dessous de l'arrondi "sécurité".
        //
        // Correctif (25/08/2026, retour de Frédéric sur v2.245 : "sa
        // recommandation doit être par exemple 24000 ou 23000 et non
        // 23470") — le plafond de capacité physique (ex. 23 170 L restants
        // en cuve) n'est PAS lui-même un multiple de 1000 L ; l'ancien
        // Math.floor(capacitesDisponiblesL[c]) ne faisait que supprimer les
        // décimales, laissant passer un plafond comme 23 170 tel quel. Un
        // camion ne livre que des compartiments pleins (unités de 1000 L,
        // "m³ complet") : le plafond physique doit donc lui-même être
        // arrondi AU MULTIPLE DE 1000 INFÉRIEUR avant de brider `arrondi` —
        // rester en dessous de la capacité réelle est toujours sûr (jamais
        // l'inverse), cohérent avec la priorité "sécurité > capacité
        // physique" déjà actée ci-dessus.
        if (capacitesDisponiblesL && capacitesDisponiblesL[c] != null) {
          const plafond = Math.floor(capacitesDisponiblesL[c] / pasArrondi) * pasArrondi;
          if (arrondi > plafond) arrondi = plafond;
        }
        volumesArrondis[c] = arrondi;
        totalArrondi += arrondi || 0;
      });
      // Filet de sécurité : si l'arrondi (toujours au multiple de 1000
      // inférieur par défaut) repasse sous le minimum camion, on remonte le
      // plus gros volume d'un cran — mais JAMAIS au-delà de sa propre
      // capacité disponible (même plafond dur que ci-dessus, désormais lui
      // aussi arrondi au multiple de 1000 inférieur). Si aucun carburant
      // retenu n'a plus de marge de capacité, la commande reste honnêtement
      // sous le minimum camion plutôt que de proposer un volume
      // matériellement impossible à recevoir (Article 5).
      if (config && totalArrondi < config.minimum_camion_litres) {
        const tri = Object.entries(volumesArrondis).sort((a, b) => b[1] - a[1]);
        for (const [cle] of tri) {
          const plafondCle = (capacitesDisponiblesL && capacitesDisponiblesL[cle] != null)
            ? Math.floor(capacitesDisponiblesL[cle] / pasArrondi) * pasArrondi : Infinity;
          if (volumesArrondis[cle] + pasArrondi <= plafondCle) {
            volumesArrondis[cle] += pasArrondi;
            totalArrondi += pasArrondi;
            break;
          }
        }
      }
      // CARB-004 (06/09/2026, decision-4.md) — RÉCUPÉRATION DU RELIQUAT
      // D'ARRONDI. Ce qui plafonnait la recommandation à 35 000 L n'était
      // AUCUNE garde métier : c'était l'arrondi ci-dessus.
      //
      // `optimiserCommandeMultiCarburant` atteint réellement le maximum
      // camion — cas de référence mesuré : sp95 28 761 + go 7 239 = 36 000 L.
      // L'arrondi au millier INFÉRIEUR, appliqué carburant par carburant,
      // rabote chacun et fait retomber le total à 35 000 L. Le filet de
      // rattrapage existant ne regardait que le `minimum_camion_litres` :
      // au-dessus du minimum, le reliquat était perdu en silence.
      //
      // `maximum_camion_litres` est une CIBLE d'optimisation, pas un volume
      // obligatoire : on ne remonte donc un pas que s'il est à la fois
      // physiquement sûr et absorbable, et jamais au-delà de ce que
      // l'optimiseur avait lui-même jugé nécessaire (`optim.total`) — on
      // récupère ce que l'arrondi a retiré, on n'invente pas un besoin.
      //
      // Les gardes ne sont pas réécrites, elles sont réutilisées : plafond de
      // capacité déjà arrondi au millier inférieur, et plafond d'autonomie
      // `SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION` — le même que celui de
      // `completerVersCamionPlein`.
      //
      // Différence assumée avec `plafondAdditionnelL` : lorsqu'une donnée
      // d'absorption manque, cette phase-ci NE complète PAS. La décision est
      // explicite — « si les données nécessaires à cette absorption sont
      // insuffisantes, le moteur n'invente pas de ventes futures ». Une
      // récupération d'arrondi est un gain marginal : elle ne justifie pas
      // d'être permissive sur une donnée absente.
      const reliquatArrondi = { recupereL: 0, parCarburant: {}, motifs: {} };
      if (viserCamionComplet && optim && optim.decision === 'commander') {
        const cibleRecuperation = Math.min(
          (config && config.maximum_camion_litres) || MAXIMUM_CAMION_LITRES,
          Math.floor((optim.total || 0) / pasArrondi) * pasArrondi
        );
        const ordre = ordrePrioriteCarburants(evaluationsParCarburant)
          .filter(c => Object.prototype.hasOwnProperty.call(volumesArrondis, c));
        for (const c of ordre) {
          if (totalArrondi + pasArrondi > cibleRecuperation) break;
          const ev = evaluationsParCarburant[c] || {};
          const capacite = (capacitesDisponiblesL && capacitesDisponiblesL[c] != null)
            ? Math.floor(capacitesDisponiblesL[c] / pasArrondi) * pasArrondi : Infinity;
          const vise = (volumesArrondis[c] || 0) + pasArrondi;
          if (vise > capacite) {
            reliquatArrondi.motifs[c] = 'Capacité disponible à la livraison insuffisante pour un compartiment de plus.';
            continue;
          }
          // CARB-004 / Q65 (07/09/2026, traversée P0 exigée par decision-1.md
          // de CARBURANTS-PERFORMANCE-OPTIMISATION-CAMION-20260906) — bug
          // trouvé en écrivant le test de contrat : `evaluerCarburant` ne
          // pose JAMAIS `stockPrevuLivraisonL` au niveau racine de l'objet
          // qu'il retourne, seulement sous `scenarioMaintenant.stockPrevuLivraisonL`
          // (cf. ligne ~1451 ci-dessus, où `pourOptimisation` fait déjà ce
          // même aplatissement pour `optimiserCommandeMultiCarburant`). Cette
          // phase de récupération lisait `ev.stockPrevuLivraisonL` au niveau
          // racine — absent pour toute évaluation réelle — et tombait donc
          // TOUJOURS sur "rotation inconnue", jamais observé par le test
          // moteur isolé (fixture déjà plate, sans `scenarioMaintenant`).
          // Même repli que `pourOptimisation`, jamais un second calcul.
          const stockPrevuLivraisonL = ev.scenarioMaintenant ? ev.scenarioMaintenant.stockPrevuLivraisonL : ev.stockPrevuLivraisonL;
          if (!ev.consommationMoyenneJour || stockPrevuLivraisonL == null) {
            reliquatArrondi.motifs[c] = 'Rotation prévisionnelle inconnue — aucun complément proposé plutôt qu\'une absorption supposée.';
            continue;
          }
          const stockApresReception = stockPrevuLivraisonL + vise;
          if (stockApresReception > ev.consommationMoyenneJour * SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION) {
            reliquatArrondi.motifs[c] = `Non absorbable : ${Math.round(stockApresReception / ev.consommationMoyenneJour)} j de stock après réception, au-delà du plafond de ${SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION} j.`;
            continue;
          }
          volumesArrondis[c] = vise;
          totalArrondi += pasArrondi;
          reliquatArrondi.recupereL += pasArrondi;
          reliquatArrondi.parCarburant[c] = (reliquatArrondi.parCarburant[c] || 0) + pasArrondi;
        }
      }

      // Plafond camion (§3/§15-16 du cahier développeur : "Camion recommandé
      // 38 000 L -> Refus : maximum 36 000 L. Recomposition obligatoire.") —
      // aucune recommandation ne peut dépasser la capacité maximale du
      // camion, quelle que soit la somme des besoins de sécurité individuels
      // (deux carburants peuvent chacun être en déficit sans que leur somme
      // tienne dans un seul camion). Recompose en réduisant par pas de
      // 1000 L le volume le plus élevé jusqu'à repasser sous le plafond —
      // jamais un simple refus silencieux (le manager doit voir un volume
      // réellement livrable, quitte à ce qu'il soit incomplet).
      const maximumCamionL = (config && config.maximum_camion_litres) || MAXIMUM_CAMION_LITRES;
      if (totalArrondi > maximumCamionL) {
        let exces = totalArrondi - maximumCamionL;
        while (exces > 0) {
          const candidats = Object.entries(volumesArrondis).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
          if (!candidats.length) break;
          const [cle] = candidats[0];
          const retrait = Math.min(pasArrondi, volumesArrondis[cle], exces);
          if (retrait <= 0) break;
          volumesArrondis[cle] -= retrait;
          totalArrondi -= retrait;
          exces -= retrait;
        }
      }
      commandeRecommandee = { volumes: volumesArrondis, total: totalArrondi, reliquatArrondi };
    }

    // Commandabilité du créneau (06/09/2026, decision-2.md) — un seul
    // calendrier de commande par site : tous les carburants actifs
    // partagent la même `config`/date/heure, donc `commandableMaintenant`
    // ne varie pas d'un carburant à l'autre ; relevé sur le premier
    // scénario disponible plutôt que recalculé (Article 11).
    const premiereEvalAvecScenario = Object.values(evaluationsParCarburant || {}).find(ev => ev && ev.scenarioMaintenant);
    const commandableMaintenant = premiereEvalAvecScenario ? premiereEvalAvecScenario.scenarioMaintenant.commandableMaintenant : null;
    const motifNonCommandable = premiereEvalAvecScenario ? premiereEvalAvecScenario.scenarioMaintenant.motifNonCommandable : null;

    // DIR-4d : constats par carburant relayés à l'écran (aucun second calcul). « Commande impossible » ne vaut que pour un carburant qui n'a
    // reçu AUCUN litre dans la commande recommandée. Quand il y en a un, son message remplace le motif générique « Même optimisé… »
    // (Q5) ; le motif d'origine reste lisible dans `optimisation.motifGenerique`.
    const manqueCouverturePontL = {};
    const commandeImpossible = {};
    Object.entries(evaluationsParCarburant || {}).forEach(([c, ev]) => {
      if (ev && ev.couverturePont) manqueCouverturePontL[c] = ev.couverturePont;
      if (ev && ev.commandeImpossible && !(commandeRecommandee && commandeRecommandee.volumes && commandeRecommandee.volumes[c] > 0)) commandeImpossible[c] = ev.commandeImpossible;
    });
    if (optim.decision === 'insuffisant_meme_optimise' && Object.keys(commandeImpossible).length) {
      optim.motifGenerique = optim.motif;
      optim.motif = Object.entries(commandeImpossible).map(([c, ci]) => libellesCommandeImpossible(ci, Object.keys(commandeImpossible).length > 1 ? nomCarburantMessage(c) : null).join(' ')).join(' ');
    }

    const evaluationGlobale = {
      parCarburant: evaluationsParCarburant, optimisation: optim, commandeRecommandee, manqueCouverturePontL, commandeImpossible,
      etatGlobal: determinerEtatGlobal(evaluationsParCarburant),
      // Exposé pour l'écran (25/08/2026, retour de Frédéric) — permet de
      // reformuler "pourquoi un carburant n'est pas inclus" selon le mode
      // réellement appliqué, jamais un texte qui suppose le mauvais mode.
      viserCamionComplet: !!viserCamionComplet,
      commandableMaintenant, motifNonCommandable,
    };
    evaluationGlobale.cta = determinerCtaCommande(evaluationGlobale);
    return evaluationGlobale;
  }

  // ============================================================
  // G bis. JOURNAL HORODATÉ DES RECOMMANDATIONS (27/08/2026, refonte
  // qualitative demandée par Frédéric, point 20) : "quand une
  // recommandation change, conserver : ancienne recommandation, nouvelle
  // recommandation, timestamp, raison principale du recalcul." Fonction
  // PURE (Article 11, même discipline que resoudreEntreeJournalFraicheur
  // de nexus-carburant-moteur.js — pas d'accès Supabase ici) : décide
  // seulement SI la nouvelle valeur mérite une ligne d'historique, et
  // formule un motif basé sur des signaux déjà connus, jamais une cause
  // inventée (Article 5). Écrire en base appartient à la couche données
  // (nexus-carburant-commande-donnees.js, fonction
  // enregistrerRecommandationCarburant).
  // ============================================================
  function resoudreEntreeJournalRecommandation({ existant, recommandationL, etat, ventesPrevuesL, stockAncreCommandeL }) {
    const maintenant = new Date().toISOString();
    const snapshot = {
      date: maintenant, recommandation_l: recommandationL, etat,
      ventes_prevues_l: (typeof ventesPrevuesL === 'number') ? ventesPrevuesL : null,
      stock_ancre_l: (typeof stockAncreCommandeL === 'number') ? stockAncreCommandeL : null,
      motif: null,
    };
    if (!existant || !existant.historique || !existant.historique.length) {
      return { estNouveau: !existant, inchange: false, snapshot };
    }
    const dernier = existant.historique[existant.historique.length - 1];
    const inchange = dernier.recommandation_l === recommandationL && dernier.etat === etat;
    if (inchange) return { estNouveau: false, inchange: true, snapshot: null };

    // Motif = le signal observable qui explique le mieux l'écart entre les
    // deux dernières évaluations connues (jamais une cause non vérifiable) :
    // priorité aux ventes prévues révisées, puis au stock de référence
    // (jaugeage) mis à jour, sinon un motif générique de recalcul.
    let motif = 'Recalcul automatique (nouvelle évaluation du jour).';
    if (dernier.ventes_prevues_l != null && snapshot.ventes_prevues_l != null && dernier.ventes_prevues_l !== snapshot.ventes_prevues_l) {
      motif = snapshot.ventes_prevues_l < dernier.ventes_prevues_l
        ? `Ventes prévues révisées à la baisse (${Math.round(dernier.ventes_prevues_l).toLocaleString('fr-FR')} L → ${Math.round(snapshot.ventes_prevues_l).toLocaleString('fr-FR')} L).`
        : `Ventes prévues révisées à la hausse (${Math.round(dernier.ventes_prevues_l).toLocaleString('fr-FR')} L → ${Math.round(snapshot.ventes_prevues_l).toLocaleString('fr-FR')} L).`;
    } else if (dernier.stock_ancre_l != null && snapshot.stock_ancre_l != null && dernier.stock_ancre_l !== snapshot.stock_ancre_l) {
      motif = `Stock de référence mis à jour (${Math.round(dernier.stock_ancre_l).toLocaleString('fr-FR')} L → ${Math.round(snapshot.stock_ancre_l).toLocaleString('fr-FR')} L).`;
    }
    snapshot.motif = motif;
    return { estNouveau: false, inchange: false, snapshot };
  }

  // ============================================================
  // H. NOTIFICATION COCKPIT/BRIEF (§24-25 du cahier) — au plus UNE
  // notification par appel : `evaluation.etatGlobal` est un état unique
  // (jamais deux à la fois), donc ce moteur ne contribue jamais plus d'un
  // candidat au tri fusionné de Cockpit/Brief — satisfait trivialement le
  // plafond "2 notifications maximum (anticipation + action)" du cahier.
  // Aucun calcul ici (Article 11) : relit l'évaluation déjà construite par
  // construireEvaluationGlobale() (chargée une seule fois par
  // NexusCarburantCommandeDonnees.evaluerCommandeCarburantSite, réutilisée
  // telle quelle par la carte "Prochaine commande" ET par cette
  // notification — jamais un second calcul de statut).
  // ============================================================
  function fmtLCandidat(v) { return v == null ? '—' : `${Math.round(v).toLocaleString('fr-FR')} L`; }
  const CONFIANCE_TEXTE = { fiable: 'Élevée', a_confirmer: 'Moyenne', non_calculable: 'Faible' };

  function calculerCandidatCommande(evaluation) {
    if (!evaluation || evaluation.ok === false) return null;
    const etat = evaluation.etatGlobal;
    if (etat !== 'securite' && etat !== 'moment_ideal' && etat !== 'a_anticiper') return null;

    const NOM = (global.NexusCarburantMoteur && global.NexusCarburantMoteur.NOM_CARBURANT_COURT) || {};
    const parCarburant = evaluation.parCarburant || {};
    const clesRecommandees = evaluation.commandeRecommandee ? Object.keys(evaluation.commandeRecommandee.volumes) : [];
    const clesAnticipees = Object.keys(parCarburant).filter(c => parCarburant[c].etat === 'a_anticiper');
    const cles = clesRecommandees.length ? clesRecommandees : clesAnticipees;
    const cleRef = cles[0] || Object.keys(parCarburant)[0];
    const evRef = cleRef ? parCarburant[cleRef] : null;
    if (!evRef) return null;

    const noms = (cles.length ? cles : [cleRef]).map(c => NOM[c] || c).join(', ');
    let decision, constat, impactAttendu, preuve;
    if (evaluation.commandeRecommandee) {
      // 06/09/2026, decision-2.md/audit E3 : Cockpit/Directeur relit le même
      // état `cta` structuré que la carte "Prochaine commande" (Article 11 —
      // jamais un second calcul ici). Si le moteur juge que le créneau n'est
      // pas réellement commandable ou qu'un arbitrage quantité subsiste,
      // cette notification reste non affirmative elle aussi. `evaluation.cta`
      // absent (appelant historique qui construit sa propre évaluation sans
      // passer par construireEvaluationGlobale) préserve le libellé d'origine.
      const ctaSimulation = evaluation.cta && evaluation.cta.action === 'simuler';
      decision = ctaSimulation
        ? `Simulez la commande carburant : ${noms} — ${fmtLCandidat(evaluation.commandeRecommandee.total)} calculé, à confirmer avant préparation.`
        : `Préparez la commande carburant : ${noms} — ${fmtLCandidat(evaluation.commandeRecommandee.total)} recommandé.`;
      preuve = evRef.scenarioMaintenant && evRef.scenarioMaintenant.margeJours != null
        ? `Marge estimée avant réserve de sécurité : ${Math.round(evRef.scenarioMaintenant.margeJours * 10) / 10} j.`
        : null;
    } else if (evaluation.optimisation && evaluation.optimisation.decision === 'insuffisant_meme_optimise') {
      decision = `Vérifiez la commande carburant : ${noms} approche sa fenêtre de commande, mais le volume reste sous le minimum camion même optimisé.`;
      preuve = evaluation.optimisation.motif || null;
    } else {
      decision = `Anticipez la commande carburant : ${noms} entrera dans sa fenêtre de commande dans ${evRef.joursAvantBesoin != null ? `${evRef.joursAvantBesoin} j` : 'quelques jours'}.`;
      preuve = null;
    }
    constat = (evRef.attente && evRef.attente.motif) || 'Recommandation calculée à partir du stock actuel, de la consommation prévue et du calendrier de livraison.';
    impactAttendu = "Livraison au bon moment — évite une rupture de stock carburant ou une commande précipitée sous le minimum camion.";

    return {
      id: `COMMANDE-CARBURANT-${evaluation.dateISO || ''}`,
      type: etat === 'securite' ? 'critique' : (etat === 'moment_ideal' ? 'attention' : 'attention'),
      niveau: etat === 'securite' ? 'critique' : 'attention',
      // rang plus favorable (0) pour les 2 états réellement actionnables
      // (moment_ideal/sécurité) que pour la simple anticipation (1) — même
      // logique que RANG_FDJ (nexus-conseiller.js), jamais un rang inventé.
      rangInterne: (etat === 'a_anticiper') ? 1 : 0,
      titre: 'Commande carburant',
      decision, constat, impactAttendu, preuve,
      limites: "Recommandation calculée automatiquement par NEXUS — vérifiez la disponibilité fournisseur avant de valider la commande.",
      cible: 'NEXUS-Carburants-Pilotage-v1.html',
      confiance: CONFIANCE_TEXTE[evRef.confiance] || 'Moyenne',
    };
  }

  // ============================================================
  // I. CONTEXTE HISTORIQUE DE PLAUSIBILITÉ (25/08/2026, retour de Frédéric,
  //    cahier "NEXUS Carburants / moteur de recommandation" — "historique de
  //    commandes réel comme référence de plausibilité"). Jamais une règle
  //    rigide : ce contexte ne bloque et ne force aucune décision du moteur
  //    (§ explicite du cahier), c'est un simple repère pour juger si une
  //    recommandation est cohérente avec ce qui s'est réellement passé sur
  //    ce site — affiché, jamais appliqué en coupe-circuit. Noms de champs
  //    en français, alignés sur le reste du fichier (Article 11) — mapping
  //    vers le vocabulaire du cahier documenté ci-dessous :
  //      average_order_volume        -> volumeMoyenL
  //      median_order_volume         -> volumeMedianL
  //      typical_sp_volume           -> volumeSpTypiqueL
  //      typical_go_volume           -> volumeGoTypiqueL
  //      average_days_between_orders -> intervalleMoyenJours
  //      projected_days_until_next_order -> joursAvantProchaineCommandeEstimee
  //      deviation_from_historical_pattern -> ecartAuPattern
  // ============================================================

  function median(valeurs) {
    if (!valeurs || !valeurs.length) return null;
    const tri = [...valeurs].sort((a, b) => a - b);
    const milieu = Math.floor(tri.length / 2);
    return tri.length % 2 === 0 ? (tri[milieu - 1] + tri[milieu]) / 2 : tri[milieu];
  }

  function moyenneListe(valeurs) {
    if (!valeurs || !valeurs.length) return null;
    return valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
  }

  // historique : lignes brutes carburant_commandes (quel que soit `source`
  // — Article 11, jamais un second calcul selon l'origine des lignes ; le
  // filtrage éventuel par source/statut est la responsabilité du chargeur,
  // pas du moteur). volumeProposeL : volume total de la recommandation
  // actuelle, optionnel — si fourni, calcule l'écart au pattern.
  function construireContextePlausibilite(historique, volumeProposeL, maintenant) {
    const commandes = (historique || [])
      .filter(c => c && c.volume_total_l != null && c.proposee_le)
      .map(c => ({
        timestamp: new Date(c.proposee_le).getTime(),
        volumeTotal: Number(c.volume_total_l),
        sp95: c.carburants && c.carburants.sp95 && c.carburants.sp95.volumeL != null ? Number(c.carburants.sp95.volumeL) : null,
        go: c.carburants && c.carburants.go && c.carburants.go.volumeL != null ? Number(c.carburants.go.volumeL) : null,
      }))
      .filter(c => !isNaN(c.timestamp) && !isNaN(c.volumeTotal))
      .sort((a, b) => a.timestamp - b.timestamp);

    if (commandes.length === 0) {
      return {
        nombreCommandes: 0, volumeMoyenL: null, volumeMedianL: null,
        volumeSpTypiqueL: null, volumeGoTypiqueL: null,
        intervalleMoyenJours: null, joursDepuisDerniereCommande: null,
        joursAvantProchaineCommandeEstimee: null, ecartAuPattern: null,
      };
    }

    const volumes = commandes.map(c => c.volumeTotal);
    const volumesSp = commandes.map(c => c.sp95).filter(v => v != null);
    const volumesGo = commandes.map(c => c.go).filter(v => v != null);

    const intervallesJours = [];
    for (let i = 1; i < commandes.length; i++) {
      intervallesJours.push((commandes[i].timestamp - commandes[i - 1].timestamp) / 86400000);
    }

    const volumeMoyenL = moyenneListe(volumes);
    const volumeMedianL = median(volumes);
    const intervalleMoyenJours = intervallesJours.length ? moyenneListe(intervallesJours) : null;
    const derniere = commandes[commandes.length - 1];
    const nowTs = maintenant ? new Date(maintenant).getTime() : Date.now();
    const joursDepuisDerniereCommande = (nowTs - derniere.timestamp) / 86400000;
    const joursAvantProchaineCommandeEstimee = intervalleMoyenJours != null
      ? intervalleMoyenJours - joursDepuisDerniereCommande : null;

    // Écart au pattern habituel — seuils indicatifs (±15%/±30% autour de la
    // médiane), un repère de lecture NEXUS, jamais une règle métier validée
    // par Frédéric contrairement aux autres seuils de ce fichier.
    let ecartAuPattern = null;
    if (volumeProposeL != null && volumeMedianL) {
      const ecartPct = (volumeProposeL - volumeMedianL) / volumeMedianL;
      let niveau = 'dans_la_norme';
      if (Math.abs(ecartPct) > 0.3) niveau = 'inhabituel';
      else if (Math.abs(ecartPct) > 0.15) niveau = 'a_surveiller';
      ecartAuPattern = { ecartPct, niveau };
    }

    return {
      nombreCommandes: commandes.length,
      volumeMoyenL, volumeMedianL,
      volumeSpTypiqueL: moyenneListe(volumesSp),
      volumeGoTypiqueL: moyenneListe(volumesGo),
      intervalleMoyenJours,
      joursDepuisDerniereCommande,
      joursAvantProchaineCommandeEstimee,
      ecartAuPattern,
    };
  }

  global.NexusCarburantCommandeMoteur = {
    // DIR-4d : textes des messages et calculs exposés.
    nomCarburantMessage, libelleCouverturePont, libellesCommandeImpossible, evaluerCouverturePont, evaluerCommandeImpossible,
    // Calendrier
    ajouterJoursISO, joursEntre, jourSemaineIso, estJourLivraisonPossible,
    prochainJourLivraisonPossible, calculerFenetreLivraison,
    estJourCommandePossible, prochainJourCommandePossibleApres,
    JOURS_FIN_MOIS, estFinDeMois,
    // Prévision
    SEUIL_POINTS_JOUR_SEMAINE_FIABLE,
    exclureJoursAtypiques, moyenneHauteDeuxMeilleures,
    moyennePondereeMemeJourSemaine, moyenneRecente, moyenneJoursFeries,
    prevoirConsommationJour, prevoirConsommationFenetre,
    // Stock prévisionnel
    stockPrevuLivraison, capaciteDisponibleLivraison, integrerCommandeEnCours,
    // États / fenêtre idéale / attente
    stockSecuriteLitres, SEUIL_MARGE_JOURS_CONFORTABLE,
    RESERVE_CIBLE_JOURS_NORMAL, RESERVE_CIBLE_JOURS_FIN_MOIS, reserveCibleJours,
    estPontDeMois, MARGE_OPERATIONNELLE_FRACTION_PONT_MOIS,
    evaluerScenarioCommande, commandeEnCoursComptee, determinerEtatCommande, evaluerAttenteCommande,
    // Régime de gestion (badge) + couverture par quart
    REGIME_GESTION, determinerRegimeGestion, livraisonChangeDeMois, estimerCouvertureParQuart,
    // Camion / multi-carburant
    arrondirVolumeCommande, verifierMinimumCamion, SEUIL_ANTICIPATION_MAX_JOURS,
    MAXIMUM_CAMION_LITRES, SEUIL_AUTONOMIE_MAX_JOURS_COMPLETION, optimiserCommandeMultiCarburant,
    ordrePrioriteCarburants,
    // Qualité des données
    qualiteDonneesCommande, detailQualiteDonneesCommande, actionsResolutionFiabilite, resumerCausesConfirmationCommande,
    etatConfirmationCommande,
    SEUIL_JAUGEAGE_FRAIS_JOURS, jaugeageEstFrais, livraisonEnCoursCoherente,
    // Évaluation complète
    evaluerCarburant, determinerEtatGlobal, construireEvaluationGlobale,
    ecartLivraisonOrdinaireMaxJours, besoinCouvrantLivraisonSuivante, creneauAvantPont, joursSansLivraisonPontMin, unionJours,
    determinerCtaCommande,
    // Journal horodaté des recommandations
    resoudreEntreeJournalRecommandation,
    // Notification Cockpit/Brief
    calculerCandidatCommande,
    // Contexte historique de plausibilité
    construireContextePlausibilite,
  };
})(typeof window !== 'undefined' ? window : globalThis);
