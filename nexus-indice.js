// ============================================================
// NEXUS Indice — moteur unique de calcul de l'Indice NEXUS.
//
// Correctif du 24/07/2026 (audit doublons de données) : l'Indice NEXUS a
// été calculé une première fois dans NEXUS-Cockpit-v2.html (calculerIndiceNexus
// + INDICE_FACTEURS, pondération PROVISOIRE basée sur la marge et
// l'évolution du CA), puis re-câblé à l'identique dans
// NEXUS-Radar-Manager-v1.html pour remplacer le SANTE_SCORE=74 codé en dur
// du domaine "Résultats" — deux copies du même calcul, exactement le
// même risque de divergence que celui déjà corrigé pour les périodes
// (nexus-periodes.js) et la marge (nexus-marge.js). Ce fichier en fait la
// source unique de vérité, utilisée par toutes les pages qui affichent
// l'Indice NEXUS.
//
// Dépend de nexus-periodes.js — l'inclure AVANT ce fichier dans la page :
//   <script src="nexus-periodes.js?v=20260904-0104"></script>
//   <script src="nexus-indice.js?v=20260904-0104"></script>
// ============================================================

(function (global) {
  // Pondération PROVISOIRE, non recalibrée (voir NEXUS-Cockpit-v2.html) :
  //   - margeReelle : point neutre = cible de marge saisie (score 50), ±1 point
  //     d'Indice par ±1 point de marge autour de ce point neutre.
  //   - evolutionReelle : pondérée à moitié (±50 points pour ±100 %
  //     d'évolution du CA), car elle n'est pas toujours disponible
  //     (absence de paire de périodes comparables).
  // Retourne null si la marge réelle n'est pas mesurable — jamais un
  // chiffre inventé (Article 5 de la Constitution NEXUS).
  // A4-1 : cible de marge lue dans tarif_seuils (facteurs.cibleMarge, valide seulement).
  // Sans cible (ou hors Produits, cible « non évaluée ») : null, jamais un chiffre inventé.
  function calculerIndiceNexus(facteurs) {
    if (!facteurs || facteurs.margeReelle == null || facteurs.cibleMarge == null) return null;
    let score = 50 + (facteurs.margeReelle - facteurs.cibleMarge) * 100;
    if (facteurs.evolutionReelle != null) score += facteurs.evolutionReelle * 50;
    return Math.max(0, Math.min(100, Math.round(score)));
  }

  // Calcule les facteurs (margeReelle, evolutionReelle, periodeEnCours) à
  // partir de lignes brutes portant chacune ca/marge/periode_debut/
  // periode_fin (typiquement la table `products`) — même dérivation que
  // celle historiquement utilisée dans construirePlansAction() du
  // Cockpit. Ne fait AUCUNE requête réseau : l'appelant fournit rowsBrut
  // (déjà chargé, filtré par site) pour rester compatible avec le
  // pattern fetchAllRows() propre à chaque écran.
  function calculerFacteurs(rowsBrut, options) {
    const optPaire = Object.assign({}, options || {}, { appariement: 'dernieres' });
    const { periodeAffichage, rowsAffichage, paire, rowsPaireActuelle, rowsPairePrecedente, periodesTriees } =
      global.NexusPeriodes.analyserPeriodes(rowsBrut, optPaire);
    // Lot A0 (Brief v4) : la marge de la station est le RÉSULTAT OFFICIEL (options.margeOfficielle, lu par
    // NexusMargeOfficielle.charger), jamais un calcul sur les lignes de `products`. Sans résultat exploitable : null, aucun repli.
    const margeOfficielle = options && options.margeOfficielle ? options.margeOfficielle : null;
    const margeReelle = global.NexusMargeOfficielle ? global.NexusMargeOfficielle.taux(margeOfficielle) : null;
    const cibleMarge = options && options.cibleMarge != null ? options.cibleMarge : null;
    // Sans période d'import, la marge officielle reste lisible : seuls le CA évolutif et la période en cours manquent.
    if (!periodeAffichage) {
      return margeOfficielle ? { margeReelle, margeOfficielle, cibleMarge, evolutionReelle: null, periodeEnCours: false } : null;
    }

    // MP-C1 : le CA de pilotage (évolution) vient de NexusProduitsMesure.margeDirectrice (lignes commerciales, hors opérations de caisse
    // et démarques). Lot A0 : la MARGE de la station ne vient plus d'ici (résultat officiel, ci-dessus). Le Commerce reste hors lot.
    const PM = global.NexusProduitsMesure;
    // MP-C2 : natures === null = lecture des déclarations en échec -> CA non calculable (jamais un calcul partiel).
    const natures = options && options.natures === null ? null : ((options && options.natures) || []);
    const directrice = (rows) => (PM && PM.margeDirectrice ? PM.margeDirectrice(rows, natures) : null);
    // Sans le moteur de mesure : non calculable (null), jamais une somme de toutes les lignes.
    const caCommercial = (rows) => { const d = directrice(rows); return d ? d.ca_commercial : null; };
    const caPaireActuelleTotal = caCommercial(rowsPaireActuelle);
    const caPairePrecedenteTotal = caCommercial(rowsPairePrecedente);

    return {
      margeReelle,
      // Lot A0 : l'état officiel complet (mois, partiel, jours couverts, état sans chiffre), pour que chaque écran le dise.
      margeOfficielle,
      // A4-1 : cible lue dans tarif_seuils (NexusCibleMarge), null = pas de cible valide.
      cibleMarge,
      // Ventes moyennes par jour (T1 et T2 n'ont pas la même durée) et paire
      // fraîche (21 j) — règle commune NexusPeriodes (lot 1 Produits, PR B).
      // Pas de plancher de volume ici : c'est un indice magasin.
      evolutionReelle: (paire && caPaireActuelleTotal != null && caPairePrecedenteTotal != null && global.NexusPeriodes.paireFraiche(paire, optPaire))
        ? global.NexusPeriodes.evolutionVentesMoyennes(
            caPaireActuelleTotal, paire.actuelle.duree, caPairePrecedenteTotal, paire.precedente.duree)
        : null,
      // Lot A : date réelle de la donnée Commerce = fin de la dernière période comparée (jamais le jour de la station).
      dateFinPaire: paire ? paire.actuelle.fin : null,
      // Lot R2 : valeur déjà calculée ci-dessus (somme sur laquelle repose l'évolution) et période de la paire actuelle, exposées sans calcul nouveau.
      caPaireActuelleTotal,
      paireActuelle: paire ? { debut: paire.actuelle.debut, fin: paire.actuelle.fin } : null,
      periodeEnCours: paire
        ? (periodeAffichage.debut !== paire.actuelle.debut || periodeAffichage.fin !== paire.actuelle.fin)
        : periodesTriees.length > 0,
    };
  }

  // Raccourci pratique : calcule directement le score à partir des lignes
  // brutes, sans exposer les facteurs intermédiaires à l'appelant.
  // Lot A0 : le score exige le résultat officiel de la marge (options.margeOfficielle, cible dans options.cibleMarge) ;
  // sans lui, la marge est null donc le score est null, jamais un score calculé sur les lignes de products.
  function calculerScore(rowsBrut, options) {
    const facteurs = calculerFacteurs(rowsBrut, options);
    return facteurs ? calculerIndiceNexus(facteurs) : null;
  }

  global.NexusIndice = { calculerIndiceNexus, calculerFacteurs, calculerScore };
})(window);
