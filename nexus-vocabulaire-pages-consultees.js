// Lexique de l'écran « Pages consultées » (SUIVI-PAGES-CONSULTEES, incrément 3 ; fiche docs/conception/suivi-pages-consultees-ecran-fiche.md).
// Fichier à part, sur le modèle de nexus-vocabulaire-stock-controle.js : nexus-vocabulaire.js pèse 88 Ko et n'est pas chargé par cet écran.
// Tout le texte visible de l'écran vit ici, une seule fois. Aucun mot qui juge : pas de « actif », « inactif », « peu », « classement ». Ce fichier ne calcule rien.
(function (global) {
  'use strict';
  const pluriel = function (n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); };
  const NexusVocabPagesConsultees = {
    titre: 'Pages consultées',
    surtitre: 'NEXUS · Station',
    sous: 'Qui a ouvert NEXUS, et quand.',
    periode: { groupe: 'Période', 7: '7 jours', 30: '30 jours', 90: '90 jours' },
    // « 11 personnes sur 14 ont ouvert NEXUS sur les 30 derniers jours. »
    synthese: function (ouvert, total, jours) {
      return (ouvert > 1 ? ouvert + ' personnes sur ' + total + ' ont' : ouvert + ' personne sur ' + total + ' a') + ' ouvert NEXUS sur les ' + jours + ' derniers jours.';
    },
    portee: 'Le suivi garde 90 jours. Il ne dit pas combien de temps une page reste ouverte.',
    minimum: 'Une ouverture dont l’écriture échoue n’est pas comptée : les chiffres sont des minimums.',
    debut: function (date) { return 'Le suivi a commencé le ' + date + '. Avant cette date, rien n’est enregistré.'; },
    vide: function (date) { return 'Le suivi a commencé le ' + date + '. Aucune consultation n’est enregistrée avant cette date.'; },
    videSansLigne: 'Le suivi n’a encore enregistré aucune page ouverte sur cette station.',
    ligne: {
      jours: function (n) { return pluriel(n, 'jour', 'jours') + ' avec une page ouverte'; },
      derniere: function (date) { return 'dernière ouverture ' + date; },
      aucune: 'Aucune page ouverte sur la période',
      voir: 'Voir', masquer: 'Masquer',
    },
    detail: {
      region: function (nom) { return 'Pages ouvertes par ' + nom; },
      titre: 'Pages ouvertes',
      limite: 'Les 100 plus récentes de la période.',
      vide: 'Aucune page ouverte sur la période.',
      erreur: 'Les pages ouvertes n’ont pas pu être lues.',
    },
    erreur: 'Les consultations n’ont pas pu être lues.',
    reessayer: 'Réessayer',
    reserve: 'Cet écran est réservé au gérant de la station.',
    menu: '☰ Menu',
    lienParametres: { titre: 'Pages consultées', texte: 'Qui a ouvert NEXUS, et quand, sur 7, 30 ou 90 jours.', action: 'Ouvrir' },
  };
  global.NexusVocabPagesConsultees = NexusVocabPagesConsultees;
})(typeof window !== 'undefined' ? window : globalThis);
