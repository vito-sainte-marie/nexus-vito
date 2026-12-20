// Lexique du contrôle du stock avant réassort (OPTIMA-CONTROLE-STOCK, fiche #674, incrément 2 ; reprend le bloc de #671).
// Fichier à part, sur le modèle de nexus-vocabulaire-tarif.js : nexus-vocabulaire.js pèse 88 Ko et n'est plus chargé pour cela.
// Ce fichier ne calcule rien : le moteur de stock donne le nombre n, ici seulement les phrases.
// Chargé à la demande par les pages qui affichent la ligne, la carte Conseiller ou l'état « ambigu » (liste figée par test).
(function (global) {
  'use strict';
  const NexusVocabStockControle = {
    // Un seul libellé pour l'état « ambigu ». Les autres valeurs de `rapprochement` n'ont pas de libellé visible.
    ambigu: 'Stock théorique non rapproché : ce code-barres correspond à plusieurs articles vendus.',
    // La ligne en tête du Simulateur d'Optima. Affichée seulement si n > 0.
    ligne: {
      texte: function (n) { return n + ' produit' + (n > 1 ? 's' : '') + ' à contrôler avant réassort'; },
      voir: 'Voir',
      masquer: 'Masquer',
    },
    // Le dépli sur place, sous la ligne.
    depli: {
      titre: 'Produits à contrôler',
      explication: 'Pour ces produits, NEXUS ne connaît qu’un stock calculé, pas un stock compté. Contrôlez-les physiquement avant de décider d’un réassort.',
    },
    // Lecture impossible : une phrase discrète, jamais un silence qui passerait pour « rien à contrôler ».
    erreur: 'Le contrôle du stock n’a pas pu être lu. La préparation de commande reste possible.',
    // Une seule carte Conseiller pour tous les produits qui n'ont qu'un stock théorique.
    carteTheoriqueSeul: {
      etat: 'CONTRÔLE PHYSIQUE',
      titre: function (n) { return n + ' produit' + (n > 1 ? 's' : '') + ' à contrôler physiquement avant de décider d’un réassort'; },
      decision: 'Contrôlez physiquement ces produits avant de décider d’un réassort.',
      pourquoi: 'NEXUS ne dispose que d’un stock théorique pour ces produits : aucune commande n’est proposée sans contrôle physique.',
      impact: 'Ne pas décider d’un réassort sur une donnée de stock qui n’a pas été vérifiée.',
    },
    // Liste du détail : au plus 10 lignes visibles ; recherche et tri au-delà de 10 produits.
    liste: {
      titre: 'Produits à contrôler',
      rechercher: 'Rechercher un produit',
      trierPar: 'Trier par',
      parArticle: 'Article',
      parCategorie: 'Catégorie',
      aucun: 'Aucun produit ne correspond.',
      sansCategorie: 'Sans catégorie',
      premiers: function (v, n) { return v + ' premiers produits sur ' + n + '. Utilisez la recherche pour affiner.'; },
    },
  };

  global.NexusVocabStockControle = NexusVocabStockControle;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabStockControle;
})(typeof window !== 'undefined' ? window : globalThis);
