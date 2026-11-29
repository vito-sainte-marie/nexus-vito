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
    if (!periodeAffichage) return null;

    // MP-C1 : une seule voix. La marge et le CA de pilotage viennent de NexusProduitsMesure.margeDirectrice
    // (marge Decenium des lignes commerciales, hors opérations de caisse et démarques). Marge inconnue = null, jamais 0.
    const PM = global.NexusProduitsMesure;
    // MP-C2 : natures === null = lecture des déclarations en échec -> marge non calculable (jamais un calcul partiel).
    const natures = options && options.natures === null ? null : ((options && options.natures) || []);
    const directrice = (rows) => (PM && PM.margeDirectrice ? PM.margeDirectrice(rows, natures) : null);
    const dAff = directrice(rowsAffichage);
    // Sans le moteur de mesure : non calculable (null), jamais une somme de toutes les lignes.
    const caCommercial = (rows) => { const d = directrice(rows); return d ? d.ca_commercial : null; };
    const caPaireActuelleTotal = caCommercial(rowsPaireActuelle);
    const caPairePrecedenteTotal = caCommercial(rowsPairePrecedente);

    return {
      margeReelle: dAff && dAff.etat === 'calculable' ? dAff.taux : null,
      // A4-1 : cible lue dans tarif_seuils (NexusCibleMarge), null = pas de cible valide.
      cibleMarge: options && options.cibleMarge != null ? options.cibleMarge : null,
      // Ventes moyennes par jour (T1 et T2 n'ont pas la même durée) et paire
      // fraîche (21 j) — règle commune NexusPeriodes (lot 1 Produits, PR B).
      // Pas de plancher de volume ici : c'est un indice magasin.
      evolutionReelle: (paire && caPaireActuelleTotal != null && caPairePrecedenteTotal != null && global.NexusPeriodes.paireFraiche(paire, optPaire))
        ? global.NexusPeriodes.evolutionVentesMoyennes(
            caPaireActuelleTotal, paire.actuelle.duree, caPairePrecedenteTotal, paire.precedente.duree)
        : null,
      periodeEnCours: paire
        ? (periodeAffichage.debut !== paire.actuelle.debut || periodeAffichage.fin !== paire.actuelle.fin)
        : periodesTriees.length > 0,
    };
  }

  // Raccourci pratique : calcule directement le score à partir des lignes
  // brutes, sans exposer les facteurs intermédiaires à l'appelant.
  function calculerScore(rowsBrut) {
    const facteurs = calculerFacteurs(rowsBrut);
    return facteurs ? calculerIndiceNexus(facteurs) : null;
  }

  global.NexusIndice = { calculerIndiceNexus, calculerFacteurs, calculerScore };
})(window);
