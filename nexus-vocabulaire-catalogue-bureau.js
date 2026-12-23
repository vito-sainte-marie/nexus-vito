// Lexique de l'écran « Contrôle catalogue » du bureau (CONTROLE-CATALOGUE, lot 1, CC-4 ; contrat docs/conception/controle-catalogue-cc1-contrat.md).
// Tout le texte visible de l'écran vit ici, une seule fois, sur le modèle de nexus-vocabulaire-pages-consultees.js.
// Règles de langue : « catégorie de l'import » et « catégorie suggérée » sont deux choses distinctes. NEXUS n'écrit jamais dans Decenium :
// aucun libellé n'annonce une correction faite là-bas ; « déclarée appliquée par le gérant » est la déclaration du gérant, rien de plus.
// Ce lot ne produit que les types B, C, D, E et les quatre statuts ci-dessous : les cas F, G, « vérifiée par import » et « doublon possible » n'ont aucun libellé ici.
(function (global) {
  'use strict';
  const pluriel = function (n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); };
  const NexusVocabCatalogueBureau = {
    titre: 'Anomalies du catalogue',
    menu: 'Produits',
    reserve: 'Cet écran est réservé au gérant et au manager.',
    // Une seule ligne discrète, en bas de liste (le premier écran est pour la situation et la liste).
    regle: 'Aucune quantité n’est saisie : on signale un produit, on ne le compte pas. NEXUS n’écrit pas dans Decenium : les corrections s’y font, ici on les suit.',
    onglets: { groupe: 'Vue', anomalies: 'Anomalies', corrections: 'Corrections Decenium' },
    types: { B: 'Classement à vérifier', C: 'Sans catégorie', D: 'Non identifié', E: 'Plusieurs correspondances' },
    statuts: {
      detecte: 'Détecté',
      proposition_a_examiner: 'Proposition à examiner',
      correction_approuvee: 'Correction approuvée',
      correction_declaree_appliquee: 'Correction déclarée appliquée par le gérant'
    },
    filtres: {
      groupe: 'Filtres',
      recherche: 'Désignation ou code',
      type: 'Type', statut: 'Statut', categorie: 'Catégorie', tri: 'Trier',
      bouton: 'Filtrer',
      boutonActifs: function (n) { return 'Filtrer (' + n + ')'; },
      tous: 'Tous', toutes: 'Toutes',
      // Filtre de statut, visible sur téléphone : la liste de travail laisse l'historique à part.
      aTraiter: 'À traiter', tousStatuts: 'Tous, historique compris', historique: 'Historique : déclarées appliquées',
      triRecent: 'Plus récentes', triNom: 'Nom du produit'
    },
    // Une seule phrase de situation : le nombre de signalements puis, pour chacun des quatre statuts réels (disjoints), combien en sont là. Aucun total n'est déduit des statuts.
    // « 14 signalements · 4 nouveaux · 4 en examen · 3 approuvées · 3 appliquées »
    synthese: function (total, c) {
      const morceaux = [];
      if (c.detecte) morceaux.push(c.detecte + ' ' + (c.detecte > 1 ? 'nouveaux' : 'nouveau'));
      if (c.proposition_a_examiner) morceaux.push(c.proposition_a_examiner + ' en examen');
      if (c.correction_approuvee) morceaux.push(c.correction_approuvee + ' ' + (c.correction_approuvee > 1 ? 'approuvées' : 'approuvée'));
      if (c.correction_declaree_appliquee) morceaux.push(c.correction_declaree_appliquee + ' ' + (c.correction_declaree_appliquee > 1 ? 'appliquées' : 'appliquée'));
      return [pluriel(total, 'signalement', 'signalements')].concat(morceaux).join(' · ');
    },
    // Corrections Decenium : « À faire » et « Historique » ne se mélangent pas ; le texte dit ce que chaque vue compte et sur quel périmètre.
    corrections: {
      groupe: 'Corrections',
      afaire: 'À faire', historique: 'Historique',
      sens: {
        afaire: 'À faire : corrections approuvées, pas encore déclarées appliquées dans Decenium.',
        historique: 'Historique : corrections que le gérant a déclarées appliquées. NEXUS ne le vérifie pas dans Decenium.'
      },
      porteeStation: 'Toute la station.',
      porteeType: 'Seulement le type choisi dans Filtrer.'
    },
    tronque: function (n) { return 'Seules les ' + n + ' plus récentes sont affichées. Filtrez par type pour voir le reste.'; },
    vide: 'Aucune anomalie signalée. Cela ne dit pas que le catalogue est sans défaut : seuls les produits scannés sont contrôlés.',
    videFiltre: 'Aucune anomalie ne correspond à ces filtres.',
    videCorrections: { afaire: 'Aucune correction approuvée n’attend d’être appliquée dans Decenium.', historique: 'Aucune correction n’a encore été déclarée appliquée.' },
    afficherSuite: function (reste) { return 'Afficher la suite (' + reste + ')'; },
    ligne: {
      // Ce que compte ce nombre : les observations, c'est-à-dire les lectures du même signalement au scan, pas des produits distincts.
      observations: function (n) { return pluriel(n, 'observation', 'observations'); },
      voir: 'Voir', masquer: 'Masquer',
      sansDesignation: 'Désignation inconnue',
      sansCode: 'Code non lu',
      // Types B, D, E : un code est en cause, « non lu » serait faux ; le signalement n'a simplement pas conservé le code.
      codeNonConserve: 'Code non conservé dans ce signalement'
    },
    detail: {
      designation: 'Désignation exacte',
      code: 'Code lu',
      codeArticle: 'Code de l’article',
      categorieImport: 'Catégorie de l’import',
      categorieSuggeree: 'Catégorie suggérée',
      motif: 'Motif',
      statut: 'Statut',
      signaleLe: 'Signalée le',
      statutLe: 'Statut posé le',
      aucune: 'Aucune',
      aucuneSuggestion: 'Aucune suggestion'
    },
    // Décision exacte montrée avant « Approuver » : sans changement précis, pas d'approbation.
    decision: {
      titre: 'Décision à approuver',
      article: 'Article',
      categorieImport: 'Catégorie de l’import',
      categorieProposee: 'Catégorie proposée',
      codeLu: 'Code lu',
      articlePropose: 'Article proposé',
      prefixeRapprochement: 'Rapprochement proposé : ',
      aPreciser: 'Correction à préciser dans Decenium'
    },
    gestes: {
      proposer: 'Mettre à l’examen',
      approuver: 'Approuver la correction',
      declarer: 'Déclarer appliquée',
      noteDeclarer: 'Déclarer une correction appliquée, c’est dire que vous l’avez faite dans Decenium. NEXUS ne l’y fait pas.',
      enCours: 'Enregistrement…',
      fait: 'Enregistré.',
      dejaFait: 'Déjà enregistré.'
    },
    // Rattachement « même produit que… » : geste d'un manager ou du gérant, posé par Dates courtes (dates_courtes_poser_correspondance), jamais automatique.
    // Mêmes mots que l'écran de scan (nexus-vocabulaire-controle-catalogue.js). L'anomalie reste à statuer par le gérant.
    rattachement: {
      titre: 'Rapprocher ce code d’un article',
      champ: 'Désignation de l’article',
      chercher: 'Chercher l’article',
      trop_court: 'Saisissez au moins deux caractères.',
      aucun: 'Aucun article du catalogue ne correspond.',
      memeProduit: 'Même produit que cet article ?',
      enCours: 'Enregistrement…',
      fait: 'Rattachement posé. L’anomalie reste à statuer par le gérant.',
      dejaRattache: 'Ce code est déjà rattaché.',
      rattache: 'Reconnu par rattachement',
      sansCode: 'Cet article n’a pas de code utilisable pour le rattachement.',
      note: 'Un rapprochement n’est que proposé tant qu’un manager ou le gérant ne l’a pas confirmé. Aucune fiche n’est créée.',
      erreurs: {
        droit_refuse: 'Seul un manager ou le gérant peut rattacher ce code.',
        deja_rattache: 'Ce code est déjà rattaché.',
        cle_invalide: 'Ce code ne peut pas être rattaché à cet article.',
        type_inconnu: 'Ce rattachement n’est pas possible.',
        non_authentifie: 'Votre session a expiré. Reconnectez-vous.',
        valeur_invalide: 'Cette recherche n’est pas valide.'
      },
      erreurRecherche: 'La recherche n’a pas pu être faite.'
    },
    erreurs: {
      non_authentifie: 'Votre session a expiré. Reconnectez-vous.',
      droit_refuse: 'Votre rôle ne permet pas ce geste.',
      valeur_invalide: 'Cette demande n’est pas valide.',
      introuvable: 'Cette anomalie n’existe plus sur cette station.',
      transition_refusee: 'Ce statut ne peut pas être posé maintenant : l’ordre est détecté, à examiner, approuvée, puis déclarée appliquée.',
      inconnue: 'Le geste n’a pas pu être enregistré.'
    },
    erreur: 'La liste des anomalies n’a pas pu être lue.',
    reessayer: 'Réessayer'
  };
  global.NexusVocabCatalogueBureau = NexusVocabCatalogueBureau;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabCatalogueBureau;
})(typeof window !== 'undefined' ? window : globalThis);
