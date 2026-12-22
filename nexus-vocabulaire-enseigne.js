// Lexique de la section « Enseigne » de Paramètres station (MULTISITE lot E). Tout le texte visible de la section vit ici, une seule fois.
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 1.
// `enseignes` : la liste fermée du CHECK de station_config.enseigne (migration 20261223090000). Elle porte la même clé, le même libellé et le même
// préfixe de photo que ENSEIGNES dans nexus-banniere-station.js : l'épreuve test_multisite_e_enseigne_20261224.js les compare (la page ne charge pas
// le module de bannière, dont les feuilles de style changeraient son en-tête).
(function (global) {
  'use strict';
  const NexusVocabEnseigne = {
    titre: 'Enseigne',
    question: 'Quelle enseigne affiche cette station ?',
    enseignes: { vito: { libelle: 'ViTO', photo: 'assets/accueil/accueil-station-vito' } },
    aucune: 'Aucune enseigne',
    videDit: 'Aucune enseigne choisie, la station n’affiche pas de bandeau.',
    apercuTitre: function (libelle) { return 'Bandeau ' + libelle; },
    apercuNote: 'Aperçu du bandeau, thème actif',
    bandeauNote: 'Le bandeau apparaît en haut des pages qui en portent un.',
    enregistrer: 'Enregistrer l’enseigne',
    reessayer: 'Réessayer',
    enCours: 'Enregistrement…',
    enregistre: 'Enseigne enregistrée',
    erreurEcriture: 'L’enseigne n’a pas été enregistrée, réessayez.',
    illisible: 'L’enseigne n’a pas pu être lue. Rien n’est affiché à sa place, réessayez.',
    lectureSeule: 'Vous pouvez consulter ce réglage, pas le modifier.'
  };
  global.NexusVocabEnseigne = NexusVocabEnseigne;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabEnseigne;
})(typeof window !== 'undefined' ? window : globalThis);
