// Lexique du Contrôle catalogue (CONTROLE-CATALOGUE, CC-3, 21/12/2026). Fichier à part, sur le modèle de nexus-vocabulaire-stock-controle.js.
// Ce fichier ne calcule rien : le module nexus-controle-catalogue.js décide du cas, ici seulement les phrases.
// Tous les libellés sont des propositions à valider par Guardian et le gérant (liste rendue dans le corps de la PR).
// Règles de langue : aucune phrase n'annonce une correction faite dans Decenium ; « catégorie de l'import » et « catégorie proposée »
// restent deux libellés distincts ; aucun mot de certification ; aucune quantité.
(function (global) {
  'use strict';
  const NexusVocabControleCatalogue = {
    page: { titre: 'Contrôle catalogue', surtitre: 'Produits', retour: 'Retour à Produits' },
    entree: {
      question: 'Que voulez-vous faire ?',
      scanner: 'Scanner un produit',
      regles: [
        ['Aucune quantité n’est saisie.', 'Un scan de contrôle catalogue ne vaut pas comptage.'],
        ['NEXUS n’écrit pas dans Decenium.', 'Les corrections se font dans Decenium, par le gérant.'],
      ],
      verification: 'Vérification de votre accès…',
    },
    scan: {
      quitter: 'Quitter',
      lus: function (n) { return n + ' référence' + (n > 1 ? 's' : '') + ' lue' + (n > 1 ? 's' : ''); },
      aideCamera: 'Placez le code-barres dans le cadre.',
      aideDouchette: 'Douchette prête : scannez le produit.',
      aideBas: 'La douchette fonctionne aussi. Aucune quantité n’est demandée.',
      codeNonReconnu: 'Code non reconnu. Réessayez ou cherchez par nom.',
      codeIllisible: 'Code illisible : la clé de contrôle est fausse. Relisez ou ressaisissez le code.',
      codeIncomplet: 'Code incomplet, à vérifier. Rapprochez-vous ou saisissez le code.',
      champCode: 'Saisir le code',
      validerCode: 'Valider le code',
      champNom: 'Rechercher par nom',
      placeholderNom: 'Nom du produit',
      aucunProduit: 'Aucun produit trouvé.',
      choisir: 'Quel produit correspond ?',
      fin: 'Fin des scans',
      modeCamera: 'Caméra',
      modeDouchette: 'Douchette',
      enregistre: 'Enregistré pour validation.',
      lectureImpossible: 'Recherche impossible pour l’instant. Réessayez.',
    },
    // Une seule réponse à l’écran après chaque lecture.
    cas: {
      A: { etiquette: 'Reconnu', ligne: function (cat) { return 'Catégorie actuelle : ' + cat + '. Aucune anomalie détectée.'; } },
      B: {
        etiquette: 'Classement à vérifier',
        importLibelle: 'Catégorie de l’import',
        motif: 'Le même code porte plusieurs catégories dans les imports.',
        aucune: 'aucune',
        suite: 'Scan suivant',
        note: 'Anomalie enregistrée, la tournée continue.',
      },
      C: {
        etiquette: 'Sans catégorie',
        importLibelle: 'Catégorie de l’import',
        propositionLibelle: 'Catégorie existante proposée',
        aucune: 'aucune',
        ligne: 'Cas soumis au manager ou au gérant.',
        suite: 'Scan suivant',
        note: 'Anomalie enregistrée, la tournée continue.',
      },
      D: {
        etiquette: 'Non identifié',
        codeLu: function (code) { return 'Code lu : ' + code; },
        aucun: 'Code absent du catalogue. C’est peut-être un autre code d’un article existant.',
        suggestionsTitre: 'Articles du même fabricant',
        champDesignation: 'Désignation saisie',
        placeholderDesignation: 'Nom du produit',
        correspondances: 'Correspondances potentielles',
        aucuneCorrespondance: 'Aucune correspondance pour cette désignation.',
        rapprocher: 'Proposer ce rapprochement',
        memeProduit: 'Même produit que cet article ?',
        gestionSeule: 'Seul un manager ou le gérant peut rattacher ce code. Votre proposition est enregistrée, la tournée continue.',
        signaler: 'Signaler comme non identifié',
        note: 'Un rapprochement n’est que proposé tant qu’un manager ou le gérant ne l’a pas confirmé. Aucune fiche n’est créée.',
        motifRapprochement: function (libelle) { return 'Rapprochement proposé : ' + libelle; },
      },
      E: {
        etiquette: 'Plusieurs correspondances',
        codeLu: function (code) { return 'Code lu : ' + code; },
        ambiguite: 'Ce code correspond à plusieurs articles : l’ambiguïté est dans le code, aucun n’est choisi.',
        valider: 'Soumettre à validation',
        note: 'Aucun rapprochement automatique. Le cas est soumis au manager ou au gérant.',
        motif: function (libelles) { return 'Plusieurs articles pour ce code : ' + libelles.join(', '); },
      },
    },
    // Variantes d’affichage, pas des cas.
    variante: {
      codeRattache: 'Code rattaché à cet article.',
      dejaDansTournee: 'Déjà signalé dans cette tournée.',
      dejaSignalee: function (statut) { return 'Déjà signalé' + (statut ? ' (statut : ' + statut + ')' : '') + '.'; },
    },
    statuts: {
      detecte: 'Détecté',
      proposition_a_examiner: 'Proposition à examiner',
      correction_approuvee: 'Correction approuvée',
      correction_declaree_appliquee: 'Correction déclarée appliquée',
    },
    recap: {
      titre: 'Tournée terminée',
      question: 'Qu’avez-vous lu pendant cette tournée ?',
      lus: function (n) { return n + ' référence' + (n > 1 ? 's' : '') + ' lue' + (n > 1 ? 's' : ''); },
      anomalies: function (n) { return n === 0 ? 'Aucune anomalie enregistrée' : n + ' anomalie' + (n > 1 ? 's' : '') + ' enregistrée' + (n > 1 ? 's' : ''); },
      parCas: { A: 'Reconnus', B: 'Classement à vérifier', C: 'Sans catégorie', D: 'Non identifiés', E: 'Plusieurs correspondances' },
      nouveau: 'Nouvelle tournée',
      // « N références lues » = reconnues + signalées ; les signalées se détaillent en B, C, D, E. Les trois nombres viennent du serveur, aucun n'est recalculé.
      unefois: 'Une référence lue plusieurs fois n’est comptée qu’une fois.',
      signalees: 'Signalées',
    },
    // Erreurs : le texte du serveur est toujours affiché sous la phrase ; il n’est jamais remplacé.
    erreurs: {
      non_authentifie: 'Votre session a expiré. Reconnectez-vous.',
      droit_refuse: 'Prenez votre poste de renfort pour scanner.',
      valeur_invalide: 'Cette lecture n’a pas pu être enregistrée.',
      introuvable: 'Cet élément est introuvable.',
      transition_refusee: 'Ce changement n’est pas possible.',
      relecture: 'Le rattachement est posé, mais le produit n’a pas été retrouvé. Scannez à nouveau.',
      deja_rattache: 'Ce code est déjà rattaché.',
      cle_invalide: 'Ce code ne peut pas être rattaché à cet article.',
      type_inconnu: 'Ce rattachement n’est pas possible.',
      reseau: 'Le réseau ne répond pas. Rien n’a été enregistré pour cette lecture.',
      inconnue: 'Une erreur est survenue. Rien n’a été enregistré pour cette lecture.',
      reessayer: 'Réessayer',
      verification: 'Impossible de vérifier votre accès, réessayez.',
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabControleCatalogue;
  global.NexusVocabControleCatalogue = NexusVocabControleCatalogue;
})(typeof window !== 'undefined' ? window : globalThis);
