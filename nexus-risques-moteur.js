// ============================================================
// NEXUS Risques — moteur de qualification du risque (11/08/2026)
//
// Vision de Frédéric (verbatim, en substance) : NEXUS ne doit jamais
// appeler "risque" quelque chose qui n'est qu'un écart, une anomalie ou
// une tendance faible. Il faut d'abord CLASSIFIER le signal, puis
// seulement décider s'il mérite de remonter dans Brief ou Rapport.
//
// 4 niveaux, du moins au plus grave :
//   1. anomalie       — fait inhabituel observé, risque pas encore connu.
//   2. signal_faible  — plusieurs éléments vont dans le même sens, sans
//                        preuve suffisante d'un risque avéré.
//   3. exposition     — une situation connue PEUT produire une perte si
//                        elle perdure, même si l'impact n'est pas encore
//                        constaté.
//   4. risque_avere   — l'impact existe déjà ou la situation est
//                        suffisamment démontrée.
//
// Principe fondamental : comparer chaque signal à SA PROPRE référence
// (médiane de son groupe économique, sa propre moyenne historique, son
// propre quart habituel...) — jamais à une moyenne générale. Voir
// NEXUS-Cartographie-Moteur-Risques-2026.md pour l'inventaire complet de
// ce qui existait déjà avant ce fichier.
//
// DÉCISIONS D'ARCHITECTURE (les 3 points laissés ouverts par la
// cartographie, tranchés ici pour ne pas refaire ce travail plus tard) :
//
// 1. Contradiction marge/rayon : `nexus-marge.js` compare chaque produit à
//    la médiane de SA famille économique (avec exclusions tabac/gaz/
//    presse) — c'est LE patron de référence propre à généraliser.
//    `nexus-rayon-moteur.js` compare au contraire chaque rayon à la
//    moyenne pondérée de tout le magasin, sans ces exclusions — ce fichier
//    ne le corrige PAS (`nexus-rayon-moteur.js` n'est pas touché, aucun
//    calcul existant n'est modifié), mais `qualifierMargeCategorie`
//    ci-dessous n'utilise QUE la propre référence historique de la
//    catégorie, jamais une moyenne du magasin — donc le nouveau moteur ne
//    reproduit pas le biais. Migrer le chapitre Risques du Rapport de
//    Direction vers ce moteur est une étape ultérieure, pas faite ici.
//
// 2. Couche SQL (advisor_messages/advisor_rules/v_caisse_ecart_recurrent)
//    vs moteur JS : ce fichier suit la convention dominante de NEXUS
//    (moteur JS pur + fichier -donnees.js séparé, consommé par plusieurs
//    pages — Brief/Cockpit/Rapport/secteurs), comme tous les autres
//    moteurs (nexus-marge.js, nexus-fdj-moteur.js, nexus-coach-fdj-
//    moteur.js...). La couche SQL existante n'est PAS dupliquée : pour le
//    domaine Caisse, ce moteur réutilise directement
//    `NexusVerifyMoteur.agregerAudits()` (déjà extrait le 11/08/2026, zéro
//    accès réseau) comme source de vérité du calcul d'écart — il ne
//    réécrit pas une 2e classification de gravité caisse.
//
// 3. Domaine pilote : Marge et Caisse, les deux domaines où la
//    cartographie a trouvé le plus de matière déjà exploitable (référence
//    propre pour la marge, agrégation + seuils gradués pour la caisse).
//    Stock/Carburant/FDJ suivront une fois ce pilote validé par Frédéric.
//
// Ce fichier ne fait AUCUN accès Supabase (voir nexus-risques-donnees.js
// pour le chargement des données et la mémoire du signal dans le temps,
// table nexus_risk_signals).
//
// Inclure après nexus-marge.js et nexus-verify-moteur.js :
// <script src="nexus-risques-moteur.js?v=20260904-0104"></script>
// ------------------------------------------------------------

(function (global) {
  const NIVEAUX = ['anomalie', 'signal_faible', 'exposition', 'risque_avere'];
  const RANG_NIVEAU = { anomalie: 0, signal_faible: 1, exposition: 2, risque_avere: 3 };
  const LABEL_NIVEAU = {
    anomalie: 'Anomalie',
    signal_faible: 'Signal faible',
    exposition: 'Exposition',
    risque_avere: 'Risque avéré',
  };

  // ------------------------------------------------------------
  // CŒUR DU MOTEUR — matrice de matérialité explicite (pas un score
  // opaque). 4 dimensions, exactement celles demandées par Frédéric :
  // impact, récurrence, confiance des données, urgence (dérivée de
  // l'ampleur + l'ancienneté). Chaque règle est lisible et nommée, pas un
  // calcul pondéré caché.
  //
  // Entrée normalisée (chaque domaine construit cet objet à sa manière,
  // voir qualifierEcartCaisse/qualifierMargeCategorie plus bas) :
  //   impactMesureEur    : montant déjà constaté (perte/écart réel), ou
  //                        null si rien n'est encore mesurable.
  //   impactPotentielEur : montant que la situation POURRAIT produire si
  //                        elle perdure, ou null si non estimable.
  //   recurrenceCount    : nombre d'occurrences du signal dans la fenêtre
  //                        d'observation (1 = première fois vue).
  //   tailleEchantillon  : nombre total d'observations disponibles pour
  //                        juger (ex: nb de quarts, nb de périodes) — sert
  //                        à calculer le niveau de confiance, jamais à
  //                        remplacer la question "est-ce significatif ?".
  //   ancienneteJours    : depuis combien de jours ce signal (même
  //                        cle_signal) est-il observé.
  //
  // Sortie : { niveau, niveauConfiance, motif } — motif est une phrase
  // courte expliquant la règle déclenchée (jamais un score sans
  // explication, demande explicite de Frédéric).
  // ------------------------------------------------------------

  // Confiance des données (échelle reprise d'advisor_messages, A/B/C/D) :
  // dépend UNIQUEMENT de la taille de l'échantillon disponible, jamais de
  // l'ampleur du signal — un gros écart mesuré une seule fois reste peu
  // fiable statistiquement.
  function niveauConfiance(tailleEchantillon) {
    if (tailleEchantillon >= 10) return 'A';
    if (tailleEchantillon >= 5) return 'B';
    if (tailleEchantillon >= 2) return 'C';
    return 'D';
  }

  // Seuils de matérialité — calibrés directement sur les exemples chiffrés
  // donnés par Frédéric (voir les tests unitaires, qui rejouent chacun de
  // ces exemples mot pour mot) plutôt que choisis arbitrairement. À
  // ajuster avec lui une fois le pilote en usage réel.
  //
  // Deux chemins INDÉPENDANTS mènent à risque_avere (règle A ci-dessous) :
  // - un impact déjà mesuré, même modeste, mais RÉPÉTÉ un nombre
  //   suffisant de fois ("6 écarts non justifiés sur 18 quarts, cumul
  //   84,30 €" — le montant est petit, c'est la répétition qui démontre
  //   le risque) ;
  // - un impact déjà mesuré et matériel en lui-même, même sur une seule
  //   période ("catégorie passée de 18 % à 12 %, CA stable, perte de
  //   marge de 740 €" — pas besoin de récurrence quand le fait est déjà
  //   suffisamment démontré).
  // Important : "3 occurrences" ne suffit PAS seule à atteindre
  // risque_avere (exemple de Frédéric : "écart caisse > seuil sur 3
  // quarts en 10 jours" reste Signal faible/Exposition) — le seuil de
  // récurrence pour l'avéré est volontairement plus haut que celui du
  // signal faible.
  const SEUIL_IMPACT_MESURE_MATERIEL_EUR = 500; // impact isolé mais assez gros pour être démontré seul (ex. marge 740€)
  const SEUIL_IMPACT_POTENTIEL_SIGNIFICATIF_EUR = 200; // impact futur, jugé significatif s'il perdure
  const SEUIL_RECURRENCE_SIGNAL_FAIBLE = 2; // occurrences minimum pour sortir du simple constat isolé (ex. "3 périodes de suite")
  const SEUIL_RECURRENCE_RISQUE_AVERE = 5; // occurrences minimum pour parler de risque avéré par répétition seule (ex. "6 écarts sur 18 quarts")

  // ------------------------------------------------------------
  // EXPOSITION NON FINANCIÈRE — cadrage risques Phase 4 (18/08/2026, tâche
  // #233, "Exposition non financière (impact qualitatif)"). Question de
  // cadrage posée à Frédéric avant d'écrire ce code (Règles A/B ci-dessus
  // exigent TOUTES DEUX un montant en € — un domaine dont l'impact ne se
  // monétise pas proprement ne pouvait donc jamais dépasser signal_faible,
  // quelle que soit sa gravité réelle) : il a choisi d'étendre
  // `classifierNiveau` MAINTENANT plutôt que d'attendre la Phase 5
  // (Carburants), en infrastructure prête avant le besoin — l'exemple de
  // Frédéric cité dans le commentaire de Règle B plus bas ("autonomie
  // carburant faible") ne se traduit pas naturellement en perte constatée
  // en €, c'est le premier cas réel visé.
  //
  // Nouveau champ d'entrée OPTIONNEL, en plus de impactMesureEur/
  // impactPotentielEur : `severiteQualitative` — un jugement de gravité
  // posé par le domaine appelant lui-même (lui seul connaît le sens de sa
  // propre mesure, ex. Carburants Phase 5 jugera "autonomie < 24h" majeure
  // et "autonomie < 3 jours" significative) :
  //   'majeure'       — assez grave pour être démontré seul, même sans
  //                      récurrence (miroir qualitatif de la branche
  //                      "impact matériel à lui seul" de la Règle A).
  //   'significative' — pourrait devenir un risque avéré si elle se répète,
  //                      ou constitue déjà une exposition isolée (miroir
  //                      qualitatif de la Règle B).
  //   'mineure'/absent — n'apporte AUCUNE escalade qualitative ; le niveau
  //                      retombe sur les règles € puis la récurrence seule
  //                      (Règles C/D), comportement STRICTEMENT INCHANGÉ.
  // Les deux domaines déjà branchés (`qualifierEcartCaisse`,
  // `qualifierMargeCategorie`) ne renseignent jamais ce champ — il vaut
  // donc toujours `undefined` pour eux, les nouvelles Règles A2/B2
  // ci-dessous ne se déclenchent jamais, zéro changement de comportement
  // pour l'existant (vérifié par la suite de tests déjà en place,
  // ré-exécutée sans modification après ce lot).
  const RANG_SEVERITE_QUALITATIVE = { mineure: 0, significative: 1, majeure: 2 };

  function classifierNiveau(input) {
    const impactMesure = input.impactMesureEur != null ? Number(input.impactMesureEur) : null;
    const impactPotentiel = input.impactPotentielEur != null ? Number(input.impactPotentielEur) : null;
    const recurrence = Math.max(1, Number(input.recurrenceCount || 1));
    const echantillon = Math.max(1, Number(input.tailleEchantillon || 1));
    const confiance = niveauConfiance(echantillon);

    // Règle A — Risque avéré : un impact réellement mesuré (pas juste
    // potentiel) ET (répété suffisamment de fois OU matériel à lui seul).
    if (impactMesure != null && impactMesure > 0
      && (recurrence >= SEUIL_RECURRENCE_RISQUE_AVERE || impactMesure >= SEUIL_IMPACT_MESURE_MATERIEL_EUR)) {
      const parRecurrence = recurrence >= SEUIL_RECURRENCE_RISQUE_AVERE;
      return {
        niveau: 'risque_avere', niveauConfiance: confiance,
        motif: parRecurrence
          ? `Impact mesuré (${impactMesure.toFixed(0)} €) sur ${recurrence} occurrences — la répétition démontre le risque, même si le montant unitaire reste modeste.`
          : `Impact mesuré de ${impactMesure.toFixed(0)} € — suffisamment matériel pour être démontré même sans récurrence.`,
      };
    }

    // Règle B — Exposition : la situation pourrait produire une perte si
    // elle perdure (impact potentiel significatif), même si rien n'est
    // encore mesuré comme perte réelle. Exemple de Frédéric : "produit
    // moteur en rupture, autonomie carburant faible".
    if (impactPotentiel != null && impactPotentiel >= SEUIL_IMPACT_POTENTIEL_SIGNIFICATIF_EUR) {
      return {
        niveau: 'exposition', niveauConfiance: confiance,
        motif: `Impact potentiel estimé à ${impactPotentiel.toFixed(0)} € si la situation perdure — aucun impact mesuré à ce stade.`,
      };
    }

    // Règles A2/B2 — Exposition non financière (Phase 4, tâche #233) :
    // miroir qualitatif des Règles A/B ci-dessus, pour un domaine dont
    // l'impact ne se traduit pas proprement en €. Évaluées seulement si
    // `severiteQualitative` est renseigné ET qu'aucune Règle A/B € n'a déjà
    // conclu (jamais un doublon d'évaluation — un impact déjà mesuré en €
    // prime toujours sur un jugement qualitatif, plus concret). Les deux
    // domaines existants ne renseignent jamais ce champ : ces deux blocs
    // sont un no-op garanti pour eux (`severite` reste `undefined`, aucune
    // des deux conditions ne peut être vraie).
    const severite = input.severiteQualitative;
    if (severite === 'majeure') {
      // Miroir de la branche "matériel à lui seul" de la Règle A : assez
      // grave pour être démontré même sans récurrence.
      return {
        niveau: 'risque_avere', niveauConfiance: confiance,
        motif: `Situation jugée majeure par le domaine — suffisamment grave pour être démontrée même sans récurrence, sans qu'un montant en € soit disponible pour la chiffrer.`,
      };
    }
    if (severite === 'significative' && recurrence >= SEUIL_RECURRENCE_RISQUE_AVERE) {
      // Miroir de la branche récurrence de la Règle A : la répétition
      // démontre le risque même si chaque occurrence, prise seule, ne
      // suffirait qu'à une exposition.
      return {
        niveau: 'risque_avere', niveauConfiance: confiance,
        motif: `Situation jugée significative par le domaine et observée sur ${recurrence} occurrences — la répétition démontre le risque, sans qu'un montant en € soit disponible pour la chiffrer.`,
      };
    }
    if (severite === 'significative') {
      // Miroir de la Règle B : pourrait produire une perte si elle
      // perdure, même sans récurrence suffisante pour l'avéré.
      return {
        niveau: 'exposition', niveauConfiance: confiance,
        motif: `Situation jugée significative par le domaine si elle perdure — aucun montant en € disponible pour la chiffrer à ce stade.`,
      };
    }

    // Règle C — Signal faible : plusieurs occurrences vont dans le même
    // sens, mais ni l'impact mesuré ni l'impact potentiel ne sont encore
    // assez significatifs pour parler d'exposition ou de risque avéré.
    // Exemples de Frédéric : "baisse de marge sur 3 périodes", "−60/−80/
    // −75 L sur 3 relevés".
    if (recurrence >= SEUIL_RECURRENCE_SIGNAL_FAIBLE) {
      return {
        niveau: 'signal_faible', niveauConfiance: confiance,
        motif: `${recurrence} occurrences vont dans le même sens — pas encore une preuve suffisante d'un risque avéré.`,
      };
    }

    // Règle D — par défaut, un fait inhabituel isolé reste une anomalie à
    // expliquer : NEXUS ne sait pas encore s'il représente un risque.
    // Exemple de Frédéric : "écart caisse de 2 € une fois".
    return {
      niveau: 'anomalie', niveauConfiance: confiance,
      motif: 'Fait inhabituel observé une seule fois — pas encore assez d\'éléments pour conclure.',
    };
  }

  // ------------------------------------------------------------
  // CYCLE DE VIE — un signal peut monter (anomalie -> ... -> risque
  // avéré) ou redescendre (signal_faible -> résolu/non confirmé), jamais
  // changer d'état silencieusement. Utilisé par nexus-risques-donnees.js
  // au moment d'écrire une nouvelle observation sur un signal déjà connu.
  // ------------------------------------------------------------
  function determinerTransition(ancienNiveau, nouveauNiveau) {
    const ancienRang = RANG_NIVEAU[ancienNiveau];
    const nouveauRang = RANG_NIVEAU[nouveauNiveau];
    if (ancienRang == null || nouveauRang == null || ancienNiveau === nouveauNiveau) {
      return { type: 'stable', ancienNiveau, nouveauNiveau };
    }
    return { type: nouveauRang > ancienRang ? 'escalade' : 'desescalade', ancienNiveau, nouveauNiveau };
  }

  // Phrase de contexte lisible par un dirigeant, jamais un simple voyant
  // rouge — demande explicite de Frédéric ("beaucoup plus crédible qu'un
  // simple voyant rouge"). `domaineLabel`/`sujet` sont fournis par
  // l'appelant (ex: "Marge", "Boissons énergisantes").
  function genererPhraseContexte({ domaineLabel, sujet, niveau, motif }) {
    const entete = `${LABEL_NIVEAU[niveau] || niveau} — ${domaineLabel}${sujet ? ' / ' + sujet : ''}`;
    return `${entete}\n${motif}`;
  }

  // ------------------------------------------------------------
  // DOMAINE PILOTE 1 — CAISSE
  //
  // Réutilise NexusVerifyMoteur.agregerAudits() tel quel (aucune 2e
  // classification de gravité écrite ici) : `agregation` est directement
  // son résultat pour une fenêtre d'audits déjà chargée par l'appelant
  // (ex: les N derniers audits du même quart — "à sa propre référence",
  // comme le fait déjà le Conseiller NEXUS Verify).
  //
  // cle attendue par l'appelant pour nexus_risk_signals :
  // `caisse:quart:${quart}` (ou `caisse:site` pour une vue globale).
  // ------------------------------------------------------------
  // RQ-C1 (points 7 et 9). Impact = manques non justifiés, SANS compensation
  // par les excédents (les excédents sont un indicateur séparé). Fréquence =
  // audits non conformes. Un seul événement grave (manque unique au-delà du
  // seuil de gravité, inchangé jusqu'à RQ-C2) suffit pour « risque avéré »
  // avec urgence immédiate. Les écarts signés viennent de `agregation.audits`
  // (valeur validée prioritaire) ; sans audits, repli sur l'ancien cumul.
  function decomposerManquesExcedents(agregation) {
    // RQ-C1 : résultat officiel du moteur Écarts (mêmes lignes que Paye) ;
    // jamais recalculé ici, jamais compensé.
    const off = agregation && agregation.officiel;
    if (off && isFinite(Number(off.manquesEur))) {
      return { manques: Number(off.manquesEur), excedents: Number(off.excedentsEur) || 0, pireManque: Number(off.pireManqueEur) || 0 };
    }
    const audits = Array.isArray(agregation.audits) ? agregation.audits : null;
    if (!audits) return null;
    let manques = 0, excedents = 0, pireManque = 0;
    audits.forEach(a => {
      const piste = a.ecart_piste_valide != null ? a.ecart_piste_valide : a.ecart_piste;
      const boutique = a.ecart_boutique_valide != null ? a.ecart_boutique_valide : a.ecart_boutique;
      let manqueAudit = 0;
      [piste, boutique].forEach(v => {
        const n = Number(v);
        if (!isFinite(n) || v == null) return;
        if (n < 0) { manques += -n; manqueAudit += -n; } else if (n > 0) { excedents += n; }
      });
      if (manqueAudit > pireManque) pireManque = manqueAudit;
    });
    return { manques, excedents, pireManque };
  }

  function qualifierEcartCaisse(agregation) {
    const nbNonConformes = (agregation.parStatut.anomalie || 0) + (agregation.parStatut.critique || 0);
    const dec = decomposerManquesExcedents(agregation);
    const impact = dec ? dec.manques : (agregation.ecartCumule || 0);
    let classification = classifierNiveau({
      impactMesureEur: impact,
      impactPotentielEur: null, // la caisse n'a pas d'impact "futur", l'écart est déjà un fait constaté
      recurrenceCount: nbNonConformes,
      tailleEchantillon: agregation.total,
    });
    const evenementGrave = !!(dec && dec.pireManque >= SEUIL_IMPACT_MESURE_MATERIEL_EUR);
    if (evenementGrave && RANG_NIVEAU[classification.niveau] < RANG_NIVEAU.risque_avere) {
      classification = { ...classification, niveau: 'risque_avere',
        motif: 'Un seul écart dépasse le seuil de gravité : risque avéré dès la première occurrence.' };
    }
    return {
      ...classification,
      impactMesureEur: impact,
      impactPotentielEur: null,
      recurrenceCount: nbNonConformes,
      tailleEchantillon: agregation.total,
      evenementGrave,
      preuve: {
        ecartCumule: agregation.ecartCumule,
        manquesNonJustifiesEur: dec ? dec.manques : null,
        excedentsEur: dec ? dec.excedents : null, // indicateur séparé, jamais compensé
        pireManqueEur: dec ? dec.pireManque : null,
        evenementGrave,
        nbNonConformes,
        totalAudits: agregation.total,
        pireEcart: agregation.pireEcart ? { date: agregation.pireEcart.date, quart: agregation.pireEcart.quart, montant: agregation.pireEcart.ecartMax } : null,
        composantePlusTouchee: agregation.composantePlusTouchee,
      },
    };
  }

  // RQ-C1 (point 8). FDJ : impact = solde NÉGATIF après compensation
  // autorisée dans le mois. `soldesMensuels` = soldes déjà calculés par le
  // moteur FDJ (jamais recalculés ici). Un seul solde mensuel négatif
  // au-delà du seuil de gravité = événement grave.
  function qualifierEcartFdj(agregation, soldeApresCompensationEur) {
    const base = baseOccurrencesFdj(agregation);
    if (soldeApresCompensationEur == null || !isFinite(Number(soldeApresCompensationEur))) {
      return { ...base, preuve: { ...base.preuve, soldeApresCompensationEur: null } };
    }
    const manque = Number(soldeApresCompensationEur) < 0 ? -Number(soldeApresCompensationEur) : 0;
    const nbNonConformes = base.recurrenceCount;
    let c = classifierNiveau({ impactMesureEur: manque, impactPotentielEur: null, recurrenceCount: nbNonConformes, tailleEchantillon: agregation.total });
    const grave = manque >= SEUIL_IMPACT_MESURE_MATERIEL_EUR;
    if (grave && RANG_NIVEAU[c.niveau] < RANG_NIVEAU.risque_avere) c = { ...c, niveau: 'risque_avere', motif: 'Solde négatif après compensation autorisée au-delà du seuil de gravité.' };
    return { ...base, ...c, impactMesureEur: manque, evenementGrave: grave,
      preuve: { ...base.preuve, soldeApresCompensationEur: Number(soldeApresCompensationEur), evenementGrave: grave } };
  }

  // ------------------------------------------------------------
  // DOMAINE PILOTE 2 — MARGE (comparaison à SA PROPRE référence
  // historique, complémentaire de NexusMarge.detecterEcartsMarge qui
  // compare à la médiane du groupe SUR UNE SEULE période — ici on compare
  // la catégorie à elle-même, dans le temps).
  //
  // input :
  //   categorie            : nom de la catégorie/famille observée.
  //   margePctActuelle     : marge % de la période en cours.
  //   margeHistorique      : tableau des marge % des N périodes
  //                          précédentes (la propre référence).
  //   caActuel             : CA de la période en cours.
  //   caHistoriqueMoyen    : CA moyen des périodes précédentes (pour
  //                          vérifier que le CA reste stable — sinon
  //                          l'écart de marge peut s'expliquer autrement,
  //                          ex: un changement de mix produit).
  //   seuilCaStablePct     : au-delà de cet écart de CA (défaut 15%), le
  //                          signal est dégradé (voir plus bas) — un CA
  //                          qui bouge fortement peut expliquer la marge
  //                          sans qu'il s'agisse d'un risque de marge.
  //
  // cle attendue par l'appelant pour nexus_risk_signals :
  // `marge:categorie:${categorie}`.
  // ------------------------------------------------------------
  function qualifierMargeCategorie(input) {
    const seuilCaStablePct = input.seuilCaStablePct != null ? input.seuilCaStablePct : 0.15;
    const historique = (input.margeHistorique || []).filter(v => v != null && !isNaN(v));
    // RQ-C1 (point 10) : marge inconnue, non calculable ou périodes non
    // comparables => données insuffisantes, jamais « normal ».
    const periodesOk = !input.periodeActuelle || !input.periodePrecedente
      || (global.NexusPeriodes && global.NexusPeriodes.paireValide
          ? global.NexusPeriodes.paireValide(input.periodeActuelle, input.periodePrecedente) : true);
    if (input.etatMarge === 'non_calculable' || input.margePctActuelle == null || !periodesOk) {
      return {
        niveau: 'anomalie', niveauConfiance: 'D', etatObservation: 'donnees_insuffisantes',
        motif: 'Marge non calculable ou périodes non comparables — aucune conclusion tirée.',
        impactMesureEur: null, impactPotentielEur: null, recurrenceCount: 1, tailleEchantillon: 0,
        preuve: { margePctActuelle: input.margePctActuelle == null ? null : input.margePctActuelle, margeHistorique: [], periodesComparables: periodesOk },
      };
    }
    if (!historique.length) {
      return {
        niveau: 'anomalie', niveauConfiance: 'D', etatObservation: 'donnees_insuffisantes',
        motif: 'Aucun historique disponible pour cette catégorie — comparaison à sa propre référence impossible pour l\'instant.',
        impactMesureEur: null, impactPotentielEur: null, recurrenceCount: 1, tailleEchantillon: 0,
        preuve: { margePctActuelle: input.margePctActuelle, margeHistorique: [] },
      };
    }

    const margeMoyenneHistorique = historique.reduce((s, v) => s + v, 0) / historique.length;
    const deltaPoints = margeMoyenneHistorique - input.margePctActuelle;
    const caStable = input.caHistoriqueMoyen ? Math.abs((input.caActuel - input.caHistoriqueMoyen) / input.caHistoriqueMoyen) <= seuilCaStablePct : null;
    // Nombre de périodes historiques déjà EN DESSOUS de la moyenne globale
    // (elle-même incluse) — sert de récurrence : une dégradation vue sur
    // plusieurs périodes de suite, pas juste la période en cours.
    const recurrence = historique.filter(v => v < margeMoyenneHistorique).length + (deltaPoints > 0 ? 1 : 0);

    // Impact mesuré : uniquement si la marge recule réellement (deltaPoints
    // > 0) ET que le CA est resté stable (sinon la baisse de marge peut
    // simplement refléter un changement de mix produit, pas une perte de
    // rentabilité — Frédéric : "CA stable, perte de marge de 740€").
    const impactMesureEur = (deltaPoints > 0 && caStable !== false) ? (deltaPoints / 100) * input.caActuel : null;
    // Impact potentiel : la marge recule mais le CA a trop bougé pour
    // conclure avec certitude — l'impact reste une hypothèse tant que le
    // CA ne s'est pas stabilisé sur une prochaine période.
    const impactPotentielEur = (deltaPoints > 0 && caStable === false) ? (deltaPoints / 100) * input.caActuel : null;

    const classification = classifierNiveau({
      impactMesureEur, impactPotentielEur,
      recurrenceCount: recurrence,
      tailleEchantillon: historique.length,
    });

    return {
      ...classification,
      impactMesureEur, impactPotentielEur,
      recurrenceCount: recurrence,
      tailleEchantillon: historique.length,
      preuve: {
        margePctActuelle: input.margePctActuelle,
        margeMoyenneHistorique,
        deltaPoints,
        caActuel: input.caActuel,
        caHistoriqueMoyen: input.caHistoriqueMoyen,
        caStable,
      },
    };
  }

  // ------------------------------------------------------------
  // Assemblage de l'historique marge d'UNE catégorie à partir de lignes
  // `products` déjà en mémoire (categorie, ca, marge, periode_debut) —
  // ajouté le 12/08/2026 pour brancher Brief NEXUS sans requête Supabase
  // supplémentaire : Brief charge déjà l'intégralité de `products` du site
  // (toutes périodes confondues, voir NexusConseillerDonnees.
  // chargerProduitsBrut) pour ses propres besoins (Marge+, secteurs...) —
  // recalculer la même chose par une requête ciblée serait un doublon
  // d'accès réseau, pas un doublon de RÈGLE (Article 11 porte sur les
  // règles de calcul, pas sur la source des lignes). Regroupe par période,
  // exclut la période actuelle et les périodes à CA nul, garde les
  // `nbPeriodes` plus récentes — même forme de sortie que
  // NexusRisquesDonnees.chargerHistoriqueMargeCategorie() (requête
  // Supabase ciblée, utilisée par les appelants qui n'ont pas `rowsBrut`
  // déjà en mémoire, ex. un futur contrôle isolé depuis Rapport/Cockpit) :
  // { margeHistorique: [pct...], caHistoriqueMoyen }.
  function assemblerHistoriqueMargeCategorie(rowsBrut, categorie, periodeActuelleDebut, nbPeriodes) {
    const parPeriode = {};
    (rowsBrut || []).forEach(r => {
      if (r.categorie !== categorie || r.periode_debut === periodeActuelleDebut) return;
      const cle = r.periode_debut;
      if (!parPeriode[cle]) parPeriode[cle] = { ca: 0, marge: 0 };
      parPeriode[cle].ca += Number(r.ca) || 0;
      parPeriode[cle].marge += Number(r.marge) || 0;
    });
    const periodesTriees = Object.keys(parPeriode)
      .filter(debut => parPeriode[debut].ca > 0)
      .sort((a, b) => (a < b ? 1 : -1)) // décroissant (plus récent d'abord)
      .slice(0, nbPeriodes || 3);
    const valides = periodesTriees.map(debut => ({
      ca: parPeriode[debut].ca, margePct: (parPeriode[debut].marge / parPeriode[debut].ca) * 100,
    }));
    if (!valides.length) return { margeHistorique: [], caHistoriqueMoyen: null };
    return {
      margeHistorique: valides.map(v => v.margePct),
      caHistoriqueMoyen: valides.reduce((s, v) => s + v.ca, 0) / valides.length,
    };
  }

  // ------------------------------------------------------------
  // URGENCE — 2e dimension du signal (cadrage développeur "Évolution du
  // moteur Risques NEXUS", 12/08/2026, §9) : *"Séparer gravité et urgence
  // ... Brief doit montrer en priorité l'urgence, tout en conservant la
  // gravité. Une exposition immédiate peut être plus importante aujourd'hui
  // qu'un risque avéré de moyen terme."* Gravité (`niveau`, ci-dessus)
  // répond à "est-ce grave/démontré ?" ; urgence répond à "faut-il agir
  // maintenant ?" — deux questions différentes, jamais un simple mapping
  // 1:1 de l'une vers l'autre, sinon ce ne serait pas une 2e dimension.
  //
  // Dérivée du niveau seul (RQ-C1 point 6 : l'ancienneté n'abaisse plus l'urgence).
  //
  // Calculée par l'appelant à l'écriture/lecture en mémoire
  // (nexus-risques-donnees.js), jamais ici (ce fichier ne connaît pas
  // l'horloge ni la base) — voir joursDepuisISO() + chargerSignauxSite().
  const URGENCES = ['faible', 'moyenne', 'immediate'];
  const RANG_URGENCE = { faible: 0, moyenne: 1, immediate: 2 };
  const LABEL_URGENCE = { immediate: 'Immédiate', moyenne: 'Moyenne', faible: 'Faible' };

  // RQ-C1 (point 6) : l'ancienneté ne baisse plus l'urgence. Un risque avéré
  // ancien n'est pas moins urgent : il l'est autant, et depuis plus longtemps.

  // Exemples du cadrage §9 (RQ-C1 : plus de baisse liée à l'ancienneté) :
  // - Marge en baisse depuis 6 mois (risque_avere, ancien) -> Immédiate
  // - Autonomie GO sous délai de livraison (exposition)    -> Immédiate
  // - Écart caisse isolé (anomalie)                        -> Faible
  // - 3 écarts de marge dans le même sens (signal_faible)  -> Moyenne
  function classifierUrgence({ niveau }) {
    if (niveau === 'exposition') {
      // Une exposition est par nature une fenêtre qui se referme : agir
      // avant que l'impact ne devienne réel est tout le sens du mot.
      return 'immediate';
    }
    if (niveau === 'risque_avere') {
      return 'immediate';
    }
    if (niveau === 'signal_faible') {
      // Tendance qui se dessine : à ne pas ignorer, mais rien ne démontre
      // encore qu'une action immédiate change l'issue.
      return 'moyenne';
    }
    // Anomalie : fait isolé, rien ne dit qu'il se reproduira.
    return 'faible';
  }

  // ------------------------------------------------------------
  // DOMAINE PILOTE 3 — CARBURANTS (autonomie de stock, cadrage risques
  // Phase 5, tâche #234, 18/08/2026). Premier consommateur RÉEL de la voie
  // qualitative posée en Phase 4 (`severiteQualitative`) : l'autonomie en
  // jours ne se traduit pas proprement en €, exactement le cas cité dans le
  // commentaire d'origine de la Règle B ("produit moteur en rupture,
  // autonomie carburant faible").
  //
  // Ce fichier ne dépend JAMAIS d'un autre moteur de domaine (même
  // discipline que qualifierEcartCaisse/qualifierMargeCategorie, qui
  // reçoivent des agrégats déjà calculés par l'appelant, jamais une
  // référence à NexusVerifyMoteur ou NexusMarge) : les seuils
  // (SEUIL_AUTONOMIE_ALERTE_JOURS/VIGILANCE_JOURS de
  // NexusCarburantMoteur, déjà en production depuis le 13/08/2026 pour
  // colorer la jauge de Carburants Pilotage) sont fournis par l'appelant,
  // pas relus ici — une seule définition de ces seuils, dans
  // nexus-carburant-moteur.js (Article 11).
  //
  // input :
  //   autonomieJours            : NexusCarburantMoteur.calculerAutonomieJours(stock actuel, conso moyenne) — peut être null.
  //   seuilAlerteJours          : NexusCarburantMoteur.SEUIL_AUTONOMIE_ALERTE_JOURS.
  //   seuilVigilanceJours       : NexusCarburantMoteur.SEUIL_AUTONOMIE_VIGILANCE_JOURS.
  //   historiqueAutonomieJours  : autonomies des jours précédents (même
  //                        carburant, même consommation moyenne récente
  //                        appliquée rétroactivement — approximation
  //                        assumée et documentée par l'appelant : NEXUS ne
  //                        recalcule pas une consommation glissante propre
  //                        à chaque jour passé, ce serait une fausse
  //                        précision. Voir Constitution NEXUS, complément
  //                        "fait/calcul/décision" du 18/08/2026, point 3).
  //
  // cle attendue par l'appelant pour nexus_risk_signals :
  // `carburant:autonomie:${carburant}` (carburant = 'go'/'sp95'/'gnr').
  // ------------------------------------------------------------
  function qualifierAutonomieCarburant(input) {
    const jours = input.autonomieJours != null ? Number(input.autonomieJours) : null;
    if (jours == null) {
      return {
        niveau: 'anomalie', niveauConfiance: 'D', etatObservation: 'mesure_absente',
        motif: 'Autonomie non calculable — stock physique ou consommation moyenne récente indisponible pour ce carburant.',
        impactMesureEur: null, impactPotentielEur: null, recurrenceCount: 1, tailleEchantillon: 0,
        preuve: { autonomieJours: null },
      };
    }

    const seuilAlerte = input.seuilAlerteJours;
    const seuilVigilance = input.seuilVigilanceJours;
    let severite = 'mineure';
    if (seuilAlerte != null && jours < seuilAlerte) severite = 'majeure';
    else if (seuilVigilance != null && jours < seuilVigilance) severite = 'significative';

    // Récurrence = aujourd'hui + nombre de jours récents déjà sous le seuil
    // de vigilance (miroir du principe déjà appliqué par
    // qualifierMargeCategorie : une dégradation vue sur plusieurs jours de
    // suite pèse plus qu'un instantané, sans jamais suffire seule si elle
    // n'est vue qu'une fois — Règle C, seuil de récurrence 2).
    const historique = (input.historiqueAutonomieJours || []).filter(v => v != null);
    const recurrence = 1 + (seuilVigilance != null ? historique.filter(v => v < seuilVigilance).length : 0);

    const classification = classifierNiveau({
      severiteQualitative: severite,
      recurrenceCount: recurrence,
      tailleEchantillon: historique.length + 1,
    });

    // Point 12 : une rupture PRÉVUE est une exposition ; seule une rupture
    // OBSERVÉE (input.ruptureObservee) est un risque avéré.
    const ruptureObservee = input.ruptureObservee === true;
    if (!ruptureObservee && classification.niveau === 'risque_avere') {
      classification.niveau = 'exposition';
    }
    if (ruptureObservee) classification.niveau = 'risque_avere';
    return {
      ...classification,
      impactMesureEur: null, impactPotentielEur: null,
      recurrenceCount: recurrence, tailleEchantillon: historique.length + 1,
      ruptureObservee,
      preuve: { ruptureObservee, autonomieJours: jours, joursRecentsSousVigilance: recurrence - 1, fenetreJours: historique.length },
    };
  }

  // ------------------------------------------------------------
  // DOMAINE PILOTE 4 — INVENTAIRE (Cadrage risques Phase 6, tâche #235,
  // 18/08/2026 — motivé directement par l'incident "Glaçons Crystal" du
  // 18/08/2026, cité dans le complément de Constitution fait/calcul/
  // décision de la même date : une fiche produit dupliquée avait fait
  // perdre 11 jours d'historique de comptage sans qu'aucun signal ne le
  // signale nulle part).
  //
  // Zéro dépendance à un autre moteur de domaine (même discipline que les
  // 3 domaines précédents) : `inventaire_alertes` qualifie déjà chaque
  // alerte avec un champ `gravite` ('critique'/'attention') posé par le
  // moteur Inventaire au moment de la détection (écart d'ouverture,
  // anomalie répétée, clôture en retard) — ce fichier ne réévalue jamais
  // cette gravité, il la traduit simplement en `severiteQualitative`
  // (Article 11 : la gravité métier de l'alerte a déjà été décidée une
  // fois, par le domaine qui connaît le contexte du comptage).
  //
  // input :
  //   gravite            : 'critique' / 'attention' / autre valeur/absent.
  //   nbAlertesRecentes   : nombre d'alertes (même produit) sur la fenêtre
  //                         d'observation de l'appelant (récurrence).
  //   valeurEstimeeTotal  : somme des `valeur_estimee` (€) des alertes de
  //                         la fenêtre, si le domaine Inventaire a pu
  //                         l'estimer — jamais un montant mesuré avec
  //                         certitude (d'où `impactPotentielEur`, jamais
  //                         `impactMesureEur`, Article 5 : une estimation
  //                         reste une estimation).
  //
  // cle attendue par l'appelant pour nexus_risk_signals :
  // `inventaire:produit:${designation}`.
  // ------------------------------------------------------------
  // RQ-C1 (point 11). Une estimation ne change JAMAIS un niveau (ni à la
  // hausse ni à la baisse) : elle reste un indicateur. Confirmation physique
  // = `natureConfirmee === 'ecart_stock_reel'` uniquement (jamais le statut).
  // « Avéré » dès la première occurrence : confirmation ET gravité critique
  // (ou valeur confirmée au seuil de gravité inchangé). Confirmé mais non
  // critique => exposition. `erreur_comptage` = régularisation ponctuelle,
  // jamais résolution d'un problème récurrent.
  function qualifierAlerteInventaire(input) {
    const recurrence = Math.max(1, Number(input.nbAlertesRecentes || 1));
    const valeurEstimee = input.valeurEstimeeTotal != null ? Number(input.valeurEstimeeTotal) : null;
    const nature = input.natureConfirmee || null;
    const confirme = nature === 'ecart_stock_reel';
    const erreurComptage = nature === 'erreur_comptage';
    const incoherences = [];
    if (input.controleManagerRequis && !nature) {
      incoherences.push('controle_manager_requis sans nature_confirmee : confirmation physique absente');
    }
    // Une estimation ne baisse jamais un niveau : la base reste celle de la gravité
    // et de l'estimation ; seule une confirmation physique peut le relever.
    let severite = input.gravite === 'critique' ? 'majeure' : input.gravite === 'attention' ? 'significative' : undefined;
    if (confirme && valeurEstimee != null && valeurEstimee >= SEUIL_IMPACT_MESURE_MATERIEL_EUR) severite = 'majeure';
    let classification = classifierNiveau({
      impactPotentielEur: valeurEstimee,
      severiteQualitative: severite, recurrenceCount: recurrence, tailleEchantillon: recurrence,
    });
    // Une estimation chiffrée ne doit jamais abaisser ce que la gravité seule établit
    // (classifierNiveau évalue l'estimation avant la gravité) : on retient le plus haut.
    const parGravite = classifierNiveau({ severiteQualitative: severite, recurrenceCount: recurrence, tailleEchantillon: recurrence });
    if (RANG_NIVEAU[parGravite.niveau] > RANG_NIVEAU[classification.niveau]) classification = parGravite;
    return {
      ...classification,
      impactMesureEur: null, impactPotentielEur: valeurEstimee,
      recurrenceCount: recurrence, tailleEchantillon: recurrence,
      regularisationPonctuelle: erreurComptage,
      preuve: {
        gravite: input.gravite || null, nbAlertesRecentes: recurrence, valeurEstimeeTotal: valeurEstimee,
        natureConfirmee: nature, confirmationPhysique: confirme, incoherences,
        regularisationPonctuelle: erreurComptage,
      },
    };
  }

  // ------------------------------------------------------------
  // RQ-C1 — Statut du risque, état d'observation, fermeture, récidive
  // ------------------------------------------------------------
  // Deux notions distinctes : le STATUT du risque (cycle de vie) et l'ÉTAT
  // D'OBSERVATION du cycle courant (ce que la mesure dit aujourd'hui).
  // Rien n'est « résolu » par défaut ; l'absence de donnée n'est jamais
  // « normale » ; un signal non rafraîchi montre sa dernière observation.
  const STATUTS_RISQUE = ['actif', 'en_traitement', 'sous_surveillance', 'non_evalue', 'resolu'];
  const ETATS_OBSERVATION = ['cause_presente', 'aggravation', 'amelioration', 'normale_observee', 'donnees_insuffisantes', 'mesure_absente'];
  const LABEL_ETAT_OBSERVATION = {
    cause_presente: 'Cause toujours présente', aggravation: 'Aggravation', amelioration: 'Amélioration',
    normale_observee: 'Normale observée', donnees_insuffisantes: 'Données insuffisantes', mesure_absente: 'Mesure absente',
  };
  // Libellé d'affichage unique du STATUT du risque. Les clés ne changent pas
  // (`non_evalue` est contrainte par un CHECK en base) ; seul le texte montré
  // l'est. Brief v4 lot D, quatre états lisibles : « Actif » ; « À vérifier »
  // (`en_traitement` : action déclarée sans preuve ; `sous_surveillance` : une
  // mesure sous le seuil, pas encore confirmée) ; « Résolu » ; « Sans mesure
  // récente » (`non_evalue` : aucune mesure dans le délai du domaine — jamais
  // une résolution). Toute page qui montre le statut passe par cette table.
  const LABEL_STATUT_RISQUE = {
    actif: 'Actif', en_traitement: 'À vérifier', sous_surveillance: 'À vérifier',
    non_evalue: 'Sans mesure récente', resolu: 'Résolu',
  };
  // Précision affichée sous « À vérifier » : ce qui reste à prouver.
  const PRECISION_STATUT_RISQUE = {
    en_traitement: 'Action déclarée, sans preuve de mesure',
    sous_surveillance: 'Une mesure sous le seuil, pas encore confirmée',
  };
  // Comment un risque a été résolu : par la mesure, ou par décision du manager (FDJ).
  const LABEL_RESOLUTION = { mesure: 'Résolu par mesure', decision_manager: 'Résolu par décision du manager' };
  // Délais « sans mesure récente » (décision du gérant, 04/12/2026), en jours.
  // Dupliqués du serveur (`risque_delai_sans_mesure_jours`), gardés par un test
  // d'identité. null = aucun délai (équipe, hors lot).
  const DELAIS_SANS_MESURE_JOURS = { caisse: 3, fdj: 3, carburant: 3, marge: 45 };
  const DELAI_INVENTAIRE_DEFAUT_PRODUIT_JOURS = 7; // standard, quand la fiche produit n'en dit rien
  const DELAI_INVENTAIRE_MIN_JOURS = 3;
  function delaiSansMesureJours(domaine, preuve) {
    if (domaine === 'inventaire') {
      const p = preuve && preuve.delai_max_jours_sans_controle;
      const propre = p != null && p !== '' && Number.isFinite(Number(p)) ? Number(p) : DELAI_INVENTAIRE_DEFAUT_PRODUIT_JOURS;
      return Math.max(DELAI_INVENTAIRE_MIN_JOURS, 2 * propre);
    }
    return Object.prototype.hasOwnProperty.call(DELAIS_SANS_MESURE_JOURS, domaine) ? DELAIS_SANS_MESURE_JOURS[domaine] : null;
  }
  // Mesures consécutives, de dates distinctes, pour résoudre par la mesure.
  const SEUIL_MESURES_CONSECUTIVES_DEFAUT = 2;
  // Conformités consécutives exigées pour fermer (points 4).
  const SEUIL_CONFORMES_CONSECUTIFS = 10;
  function seuilMesuresConsecutives(domaine) {
    return domaine === 'caisse' || domaine === 'fdj' ? SEUIL_CONFORMES_CONSECUTIFS : SEUIL_MESURES_CONSECUTIVES_DEFAUT;
  }

  function determinerEtatObservation({ qualification, niveauPrecedent, observeConforme }) {
    const q = qualification || {};
    if (q.etatObservation && ETATS_OBSERVATION.indexOf(q.etatObservation) >= 0) return q.etatObservation;
    if (!q.niveau) return 'mesure_absente';
    if (observeConforme === true) return 'normale_observee';
    if (q.niveau === 'anomalie' && (q.niveauConfiance === 'D' || q.tailleEchantillon === 0)) return 'donnees_insuffisantes';
    const rang = RANG_NIVEAU[q.niveau];
    const prec = niveauPrecedent && RANG_NIVEAU[niveauPrecedent] != null ? RANG_NIVEAU[niveauPrecedent] : null;
    if (prec != null && rang > prec) return 'aggravation';
    if (prec != null && rang < prec) return 'amelioration';
    return 'cause_presente';
  }

  // Conditions de fermeture par domaine. `ctx` vient des moteurs officiels
  // (jamais recalculé ici). Retour : {ferme, motifs[], champPrepare?}.
  function evaluerConditionFermeture(domaine, ctx) {
    const c = ctx || {};
    const ok = (ferme, motif) => ({ ferme: !!ferme, motifs: [motif] });
    if (domaine === 'caisse') {
      return ok((c.conformesConsecutifs || 0) >= SEUIL_CONFORMES_CONSECUTIFS,
        `${c.conformesConsecutifs || 0}/${SEUIL_CONFORMES_CONSECUTIFS} audits conformes consécutifs`);
    }
    if (domaine === 'fdj') {
      const regul = c.ecartsRegularises === true;
      const n = c.conformesConsecutifs || 0;
      return { ferme: n >= SEUIL_CONFORMES_CONSECUTIFS && regul,
        motifs: [`${n}/${SEUIL_CONFORMES_CONSECUTIFS} contrôles conformes consécutifs`, regul ? 'écarts régularisés' : 'régularisation des écarts non vérifiée'] };
    }
    if (domaine === 'carburant') {
      const sur = c.autonomieSuffisante === true && c.donneesFiables === true;
      return ok(sur, sur ? 'autonomie suffisante confirmée par données fiables' : 'autonomie suffisante non confirmée par des données fiables');
    }
    if (domaine === 'inventaire') {
      // `erreur_comptage` ne ferme jamais un problème récurrent.
      const recompte = c.recompteConforme === true;
      const explique = c.ecartExpliqueEtRegularisationVerifiee === true;
      const recurrent = (c.recurrence || 0) >= SEUIL_RECURRENCE_SIGNAL_FAIBLE;
      if (c.natureConfirmee === 'erreur_comptage' && recurrent && !recompte) {
        return ok(false, 'erreur de comptage : régularisation ponctuelle, pas une résolution du problème récurrent');
      }
      return ok(recompte || explique, recompte ? 'recomptage conforme' : explique ? 'écart expliqué et régularisation vérifiée' : 'ni recomptage conforme ni régularisation vérifiée');
    }
    if (domaine === 'marge') {
      const n = c.periodesComparablesConformesConsecutives || 0;
      return ok(n >= 2, `${n}/2 périodes comparables conformes consécutives`);
    }
    if (domaine === 'produits_appel') {
      return { ferme: false, motifs: ['champ préparé, condition non encore définie'], champPrepare: true };
    }
    return ok(false, 'aucune condition de fermeture définie pour ce domaine');
  }

  // Récidive : réapparition après une résolution. Compteur, lien (date de la
  // dernière résolution) et délai lisibles depuis l'historique du signal.
  function calculerRecidive(signal) {
    const hist = Array.isArray(signal && signal.historique_transitions) ? signal.historique_transitions : [];
    const resolutions = hist.filter(h => h && h.nouveau_niveau === 'resolu');
    const reapparitions = hist.filter(h => h && (h.ancien_niveau === 'resolu' || h.reapparition === true));
    const nb = Math.max(reapparitions.length, 0);
    const derniere = resolutions.length ? resolutions[resolutions.length - 1] : null;
    const reap = reapparitions.length ? reapparitions[reapparitions.length - 1] : null;
    let delaiJours = null;
    if (derniere && reap && derniere.date && reap.date) {
      delaiJours = Math.max(0, Math.floor((new Date(reap.date) - new Date(derniere.date)) / 86400000));
    }
    return { recidive: nb > 0, nbRecidives: nb, derniereResolutionLe: derniere ? derniere.date : null, reapparuLe: reap ? reap.date : null, delaiJours };
  }

  // Fonction de lecture unique (point 13) : Brief, Cockpit et Rapport
  // l'appellent, aucun ne recalcule de son côté.
  function qualifierSignalPourLecture(signal, maintenant, contexteFermeture) {
    const s = signal || {};
    const preuve = s.preuve || {};
    const now = maintenant ? new Date(maintenant) : new Date();
    const derniere = s.observation_le || s.derniere_detection_le || s.updated_at || null;
    const jours = derniere ? Math.floor((now - new Date(derniere)) / 86400000) : null;
    // Délai propre au domaine ; marge : il court après la fin de la dernière période mesurée.
    const delai = delaiSansMesureJours(s.domaine, preuve);
    const refMarge = s.domaine === 'marge' && /^\d{4}-\d{2}-\d{2}/.test(String(preuve.periode_fin || '')) ? String(preuve.periode_fin).slice(0, 10) : null;
    const joursRef = refMarge ? Math.floor((now - new Date(refMarge + 'T00:00:00Z')) / 86400000) : jours;
    const nonActualise = delai == null ? false : (joursRef == null || joursRef > delai);
    const etatBrut = s.etat_observation || preuve.etat_observation;
    let etat = etatBrut && ETATS_OBSERVATION.indexOf(etatBrut) >= 0 ? etatBrut : null;
    if (!etat) etat = s.niveau ? 'cause_presente' : 'mesure_absente';
    const fermeture = evaluerConditionFermeture(s.domaine, contexteFermeture);
    const resolu = s.statut === 'resolu';
    const statutBrut = s.statut_risque || preuve.statut_risque;
    let statut = statutBrut && STATUTS_RISQUE.indexOf(statutBrut) >= 0 ? statutBrut : null;
    if (resolu) statut = 'resolu';
    else if (!statut) statut = etat === 'mesure_absente' ? 'non_evalue' : 'actif';
    // Passé le délai du domaine, un signal non résolu est « sans mesure récente » à la lecture,
    // sans attendre le prochain cycle serveur ; l'absence de mesure ne le résout jamais.
    if (!resolu && nonActualise && delai != null) statut = 'non_evalue';
    const modeBrut = s.resolution_mode || null;
    const resolution = resolu ? (modeBrut === 'mesure' || modeBrut === 'decision_manager' ? modeBrut : null) : null;
    return {
      statut, etatObservation: etat,
      labelStatut: LABEL_STATUT_RISQUE[statut], precisionStatut: PRECISION_STATUT_RISQUE[statut] || null,
      resolution, labelResolution: resolution ? LABEL_RESOLUTION[resolution] : (resolu ? LABEL_STATUT_RISQUE.resolu : null),
      delaiSansMesureJours: delai, mesuresConsecutives: Number(s.mesures_conformes_consecutives) || 0,
      seuilMesures: seuilMesuresConsecutives(s.domaine), labelEtat: LABEL_ETAT_OBSERVATION[etat],
      derniereObservationLe: derniere, joursDepuisObservation: jours, nonActualise,
      urgence: s.niveau ? classifierUrgence({ niveau: s.niveau }) : null,
      fermeture, recidive: calculerRecidive(s),
      incoherences: Array.isArray(preuve.incoherences) ? preuve.incoherences : [],
    };
  }

  // Tri d'affichage (correction 1) : urgence, puis niveau, puis observation la plus récente.
  function comparerSignauxPourAffichage(a, b) {
    const ua = RANG_URGENCE[a.urgence] != null ? RANG_URGENCE[a.urgence] : -1;
    const ub = RANG_URGENCE[b.urgence] != null ? RANG_URGENCE[b.urgence] : -1;
    if (ua !== ub) return ub - ua;
    const na = RANG_NIVEAU[a.niveau] != null ? RANG_NIVEAU[a.niveau] : -1;
    const nb = RANG_NIVEAU[b.niveau] != null ? RANG_NIVEAU[b.niveau] : -1;
    if (na !== nb) return nb - na;
    return String(b.derniereObservationLe || '').localeCompare(String(a.derniereObservationLe || ''));
  }

  // Requalification d'un signal existant au premier cycle (points 7 et 14) :
  // jamais supprimé. Un signal sans observation récente (fenêtre de fraîcheur
  // dépassée) n'est PAS déclaré « actif / cause présente » : il devient
  // non_evalue / mesure_absente, daté de sa dernière détection.
  const FENETRE_REQUALIFICATION_JOURS = 30; // paramètre de lecture, pas un seuil de risque
  function requalifierSignalExistant(signal, maintenant) {
    const s = signal || {};
    const preuve = s.preuve || {};
    const now = maintenant ? new Date(maintenant) : new Date();
    const derniere = s.derniere_detection_le || s.updated_at || null;
    const jours = derniere ? Math.floor((now - new Date(derniere)) / 86400000) : null;
    const frais = jours != null && jours <= FENETRE_REQUALIFICATION_JOURS;
    const requalifiable = !!(s.niveau && s.domaine && Object.keys(preuve).length > 0) && frais;
    const resolu = s.statut === 'resolu';
    return {
      id: s.id || null,
      supprime: false,
      etatObservation: resolu ? null : (requalifiable ? 'cause_presente' : 'mesure_absente'),
      statutRisque: resolu ? 'resolu' : (requalifiable ? 'actif' : 'non_evalue'),
      observationLe: derniere,
      preuve: { ...preuve, etat_observation: requalifiable ? 'cause_presente' : 'mesure_absente',
        requalifie_le_premier_cycle: true },
    };
  }


  // ------------------------------------------------------------
  // DOMAINE PILOTE 5 — ÉQUIPE (ponctualité, Cadrage risques Phase 6,
  // 18/08/2026). Reprend EXACTEMENT le seuil déjà utilisé par
  // `nexus-brief-donnees.js`/`nexus-secteurs-moteur.js` pour distinguer un
  // collaborateur "à surveiller" (`SEUIL_RETARDS_RECURRENTS`, ex-littéral
  // `3` codé en dur dans `chargerDomaineEquipe`) — une seule définition
  // désormais, jamais un 2e seuil qui pourrait diverger (Article 11).
  //
  // Volontairement PAR COLLABORATEUR (jamais un signal de site agrégé) :
  // le garde-fou du 18/08/2026 formulé par Frédéric pour la Constitution
  // ("le manager ne doit voir que ce qui nécessite réellement sa
  // décision") et la règle de portée déjà posée en P1.4
  // (`classifierPorteeEquipe`, "ne jamais conclure à un besoin de
  // formation collective à partir d'un seul collaborateur") exigent que
  // chaque collaborateur reste un fait distinct, jamais mélangé aux
  // autres avant que NEXUS n'ait vu la récurrence individuelle ou
  // collective se former dans le temps (persistée signal par signal).
  //
  // input :
  //   nbRetards               : nombre de retards du collaborateur sur la
  //                             fenêtre (récurrence).
  //   totalPointages          : nombre total de pointages du collaborateur
  //                             sur la même fenêtre (taille d'échantillon).
  //
  // cle attendue par l'appelant pour nexus_risk_signals :
  // `equipe:collaborateur:${nomCollaborateur}`.
  // ------------------------------------------------------------
  const SEUIL_RETARDS_RECURRENTS = 3;
  function qualifierPonctualiteCollaborateur(input) {
    const nbRetards = Math.max(1, Number(input.nbRetards || 1));
    const severite = nbRetards >= SEUIL_RETARDS_RECURRENTS ? 'majeure' : undefined;
    const classification = classifierNiveau({
      severiteQualitative: severite,
      recurrenceCount: nbRetards,
      tailleEchantillon: Math.max(nbRetards, Number(input.totalPointages || nbRetards)),
    });
    return {
      ...classification,
      impactMesureEur: null, impactPotentielEur: null,
      recurrenceCount: nbRetards, tailleEchantillon: Number(input.totalPointages || nbRetards),
      preuve: { nbRetards, totalPointages: input.totalPointages != null ? input.totalPointages : null },
    };
  }

  // ------------------------------------------------------------
  // LIBELLÉS PAR DOMAINE — un seul mapping domaine/cle_signal -> libellé
  // lisible, désormais partagé par Brief/Cockpit/Rapport (Cadrage risques
  // Phase 5, 18/08/2026). Avant ce lot, ce mapping était DUPLIQUÉ en 3
  // exemplaires (un ternaire binaire `s.domaine === 'marge' ? 'Marge' :
  // 'Caisse'` par fichier) — jamais un problème tant que seuls 2 domaines
  // existaient, mais l'ajout de Carburants comme 3e domaine aurait fait
  // AFFICHER À TORT tout signal carburant comme "Caisse" (le ternaire
  // binaire retombe sur la branche `else`) dans les 3 écrans si ce mapping
  // n'avait pas été centralisé ici avant d'ajouter le domaine (Article 11 —
  // 3 copies qui auraient divergé silencieusement dès qu'un domaine change).
  // Étendu en Phase 6 (18/08/2026) pour Inventaire/FDJ/Équipe — même
  // mécanisme, aucun changement de forme.
  const LABEL_DOMAINE = { marge: 'Marge', caisse: 'Caisse', carburant: 'Carburants', inventaire: 'Inventaire', fdj: 'FDJ', equipe: 'Équipe' };
  const NOM_CARBURANT_RISQUE = { go: 'Gazole', sp95: 'SP95', gnr: 'GNR' };
  const PREFIXES_CLE_SIGNAL = {
    marge: 'marge:categorie:', caisse: 'caisse:quart:', carburant: 'carburant:autonomie:',
    inventaire: 'inventaire:produit:', fdj: 'fdj:quart:', equipe: 'equipe:collaborateur:',
  };

  function domaineLabelSignal(s) {
    return LABEL_DOMAINE[s.domaine] || s.domaine;
  }

  function sujetSignal(s) {
    const prefixe = PREFIXES_CLE_SIGNAL[s.domaine];
    const brut = prefixe ? (s.cle_signal || '').replace(prefixe, '') : (s.cle_signal || '');
    if (s.domaine === 'caisse' || s.domaine === 'fdj') return `Quart ${brut}`;
    if (s.domaine === 'carburant') return NOM_CARBURANT_RISQUE[brut] || brut;
    return brut; // marge, inventaire, equipe, et tout domaine futur non encore mappé : identifiant brut (déjà un nom lisible pour ces 3 domaines).
  }

  // Voix unique Pulse/Brief (14/12/2026) : signaux de risque qualifiés par domaine et phrases associées, au même endroit pour le Brief et pour Pulse
  // (ces règles vivaient dans NEXUS-Brief-v1.html). Aucun signal de niveau « anomalie » n'est remonté ; la Marge et la Caisse sont séparées.
  function qualifierSignauxPourSecteurs(signauxRisqueBruts) {
    const bruts = Array.isArray(signauxRisqueBruts) ? signauxRisqueBruts : [];
    const signauxRisqueMargeQualifies = bruts
      .filter(s => s.domaine === 'marge' && s.niveau !== 'anomalie')
      .map(s => ({ categorie: (s.cle_signal || '').replace('marge:categorie:', ''), niveau: s.niveau,
        impact_mesure_eur: s.impact_mesure_eur, recurrence_count: s.recurrence_count, premiere_detection_le: s.premiere_detection_le }));
    const signauxRisqueCaisseQualifies = bruts
      .filter(s => s.domaine === 'caisse' && s.niveau !== 'anomalie')
      .map(s => ({ quart: (s.cle_signal || '').replace('caisse:quart:', ''), niveau: s.niveau }));
    const phrasesRisqueMarge = signauxRisqueMargeQualifies.map(s => `${LABEL_NIVEAU[s.niveau] || s.niveau} — ${s.categorie}.`);
    const phrasesRisqueCaisse = signauxRisqueCaisseQualifies.map(s => `${LABEL_NIVEAU[s.niveau] || s.niveau} — Quart ${s.quart}.`);
    return { signauxRisqueMargeQualifies, signauxRisqueCaisseQualifies, phrasesRisqueMarge, phrasesRisqueCaisse };
  }

  // RISQUES-FDJ-OCCURRENCES (409#7781718962, 409#7781902572). Une occurrence FDJ
  // est un contrôle dont le verdict du manager est « à régulariser »
  // (`fdj_cash_controls.statut = 'a_regulariser'`), quel que soit le montant et
  // le sens de l'écart ; un contrôle versé continue de compter. Ce nombre est
  // celui de la FDJ seule : la caisse garde `anomalie + critique`
  // (`qualifierEcartCaisse` n'est pas modifiée).
  function compterOccurrencesFdj(agregation) {
    const ps = (agregation && agregation.parStatut) || {};
    return Number(ps.a_regulariser) || 0;
  }

  // Base de `qualifierEcartFdj` : la classification générique de la caisse, nourrie
  // du nombre d'occurrences de la FDJ. La preuve garde le vrai compte, zéro compris.
  function baseOccurrencesFdj(agregation) {
    const nb = compterOccurrencesFdj(agregation);
    const b = qualifierEcartCaisse({ ...agregation, parStatut: { anomalie: nb, critique: 0 } });
    return { ...b, preuve: { ...b.preuve, nbOccurrencesFdj: nb } };
  }

  // Nombre d'occurrences à AFFICHER sur une carte. Pour la FDJ, le vrai compte
  // porté par la preuve ; zéro reste zéro (le plancher à un du moteur et de la
  // base ne s'applique pas à l'affichage : jamais « 1 occurrence » inventé). Une
  // ligne FDJ enregistrée avant ce lot n'affiche aucun nombre jusqu'à la
  // prochaine ouverture de FDJ Analyse.
  function occurrencesAffichables(signal) {
    const s = signal || {};
    if (s.domaine === 'fdj') {
      const n = Number((s.preuve || {}).nbOccurrencesFdj);
      return isFinite(n) && n > 0 ? n : 0;
    }
    return Number(s.recurrence_count) || 0;
  }

  global.NexusRisques = {
    qualifierSignauxPourSecteurs,
    STATUTS_RISQUE, ETATS_OBSERVATION, LABEL_ETAT_OBSERVATION, LABEL_STATUT_RISQUE, PRECISION_STATUT_RISQUE, LABEL_RESOLUTION, DELAIS_SANS_MESURE_JOURS, delaiSansMesureJours, seuilMesuresConsecutives, SEUIL_CONFORMES_CONSECUTIFS,
    determinerEtatObservation, evaluerConditionFermeture, calculerRecidive, qualifierSignalPourLecture,
    comparerSignauxPourAffichage, requalifierSignalExistant,
    NIVEAUX, RANG_NIVEAU, LABEL_NIVEAU,
    URGENCES, RANG_URGENCE, LABEL_URGENCE,
    classifierNiveau, determinerTransition, genererPhraseContexte, classifierUrgence,
    qualifierEcartCaisse, qualifierEcartFdj, compterOccurrencesFdj, occurrencesAffichables, decomposerManquesExcedents, qualifierMargeCategorie, assemblerHistoriqueMargeCategorie,
    qualifierAutonomieCarburant,
    qualifierAlerteInventaire, qualifierPonctualiteCollaborateur, SEUIL_RETARDS_RECURRENTS,
    niveauConfiance,
    SEUIL_IMPACT_MESURE_MATERIEL_EUR, SEUIL_IMPACT_POTENTIEL_SIGNIFICATIF_EUR,
    SEUIL_RECURRENCE_SIGNAL_FAIBLE, SEUIL_RECURRENCE_RISQUE_AVERE,
    RANG_SEVERITE_QUALITATIVE,
    LABEL_DOMAINE, domaineLabelSignal, sujetSignal,
  };
})(typeof window !== 'undefined' ? window : globalThis);
