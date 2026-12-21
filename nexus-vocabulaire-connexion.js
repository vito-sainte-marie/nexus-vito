// Lexique de l'écran de connexion (SUIVI-PAGES-CONSULTEES, A9 tranché par le gérant, commentaire 7899557776).
// Fichier à part, sur le modèle de nexus-vocabulaire-stock-controle.js : nexus-vocabulaire.js pèse 88 Ko et n'est pas chargé par l'écran de connexion.
// La phrase d'information vit ici, à un seul endroit ; les écrans de connexion la lisent, aucun ne la recopie.
(function (global) {
  'use strict';
  const NexusVocabConnexion = {
    // Qui : chaque compte. Quoi : les pages ouvertes. Pourquoi : le suivi de l'activité. Sans case à cocher, sans fenêtre, toujours visible.
    mentionSuivi: 'NEXUS enregistre les pages ouvertes par chaque compte, pour le suivi de l’activité.',
  };
  global.NexusVocabConnexion = NexusVocabConnexion;
})(typeof window !== 'undefined' ? window : globalThis);
