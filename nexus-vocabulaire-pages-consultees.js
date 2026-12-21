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
    // Écrans connus par leur nom dans le menu (registre nexus-navigation.js ; Pulse : barre mobile de nexus-desktop.js et titre de NEXUS-App-v1.html).
    // Identifiant = nom du fichier sans « .html », comme l'écrit nexusNoterPageConsultee.
    pagesMenu: {
      'NEXUS-Achats-v1': 'Optima',
      'NEXUS-Admin-Sites-v1': 'Administration multi-site',
      'NEXUS-App-v1': 'Pulse',
      'NEXUS-Apprentissage-v1': 'Ce que NEXUS a appris sur moi',
      'NEXUS-Assignations-v1': 'Assignations',
      'NEXUS-Boite-Reception-v1': 'Boîte de réception',
      'NEXUS-Brief-v1': 'Brief NEXUS',
      'NEXUS-Campagne-v2-Achats': 'Campagnes : opportunités d\'achat',
      'NEXUS-Campagne-v2-Livraison': 'Campagnes : livraison',
      'NEXUS-Campagne-v2-Ventes': 'Campagnes : suivi des ventes',
      'NEXUS-Campagne-v2': 'Campagnes',
      'NEXUS-Capital-v1': 'Capital NEXUS',
      'NEXUS-Carburant-Reception-v1': 'Réception carburant',
      'NEXUS-Carburants-Pilotage-v1': 'Carburants Performance',
      'NEXUS-Carburants-v1': 'Carburants',
      'NEXUS-Centre-Intelligence-v1': 'Centre d\'Intelligence',
      'NEXUS-Coach-FDJ-v1': 'Coach FDJ',
      'NEXUS-Cockpit-v2': 'Cockpit',
      'NEXUS-Comptes-Clients-v1': 'Comptes Clients',
      'NEXUS-Dates-Courtes-Releve-v1': 'Relevé des dates courtes',
      'NEXUS-Dates-Courtes-v1': 'Dates courtes',
      'NEXUS-Debug-Createur-v1': 'Debug créateur',
      'NEXUS-Documentation-v1': 'Comprendre NEXUS',
      'NEXUS-Evaluation-Employe-v1': 'Évaluations',
      'NEXUS-FDJ-Analyse-v1': 'FDJ Performance',
      'NEXUS-FDJ-Manager-v1': 'FDJ Opérations',
      'NEXUS-FDJ-Parametres-v1': 'Paramètres FDJ',
      'NEXUS-FDJ-v1': 'FDJ',
      'NEXUS-Import-v1': 'Imports',
      'NEXUS-Inventaire-Manager-v1': 'Contrôle inventaire',
      'NEXUS-Inventaire-v1': 'Inventaire',
      'NEXUS-Journal-v1': 'Journal',
      'NEXUS-Missions-v1': 'Missions',
      'NEXUS-Mon-Planning-v1': 'Mon Planning',
      'NEXUS-Objectifs-Station-v1': 'Objectifs de la station',
      'NEXUS-Parametres-Comptes-Clients-v1': 'Paramètres Comptes Clients',
      'NEXUS-Parametres-Inventaire-v1': 'Paramètres Inventaire',
      'NEXUS-Parametres-Rappels-v1': 'Rappels',
      'NEXUS-Parametres-Station-v1': 'Paramètres',
      'NEXUS-Paye-v1': 'Paye',
      'NEXUS-Planning-v1': 'Planning',
      'NEXUS-Pointage-v1': 'Pointage',
      'NEXUS-Produits-v1': 'Produits',
      'NEXUS-Progression-v1': 'Ma Progression',
      'NEXUS-Radar-Manager-v1': 'Radar du Manager',
      'NEXUS-Rapport-v1': 'Rapport NEXUS',
      'NEXUS-Rayon-v1': 'Rayon',
      'NEXUS-Resultats-Equipe-v1': 'Résultats',
      'NEXUS-Scanner-Stock-v1': 'Scanner Stock',
      'NEXUS-Scanner-v1': 'Scanner NEXUS',
      'NEXUS-Tempo-v2': 'Tempo',
      'NEXUS-Tracabilite-v1': 'Traçabilité',
      'NEXUS-Verify-v1': 'Verify',
    },
    // Écrans absents du menu : le titre de la page, sans le préfixe « NEXUS ».
    pagesTitre: {
      'NEXUS-Admin-API-v1': 'Administration API',
      'NEXUS-Analyse-Ecarts-v1': 'Analyse des écarts',
      'NEXUS-Campagne-v1': 'Campagne',
      'NEXUS-Campagne-v2-Objectifs': 'Objectifs de vente',
      'NEXUS-Debug-v1': 'Debug',
      'NEXUS-Import-Remplacement-v1': 'Remplacer des périodes d\'import',
      'NEXUS-Mise-En-Route-v1': 'Mise en route',
      'NEXUS-Mon-Evolution-v1': 'Mon Évolution',
      'NEXUS-Pages-Consultees-v1': 'Pages consultées',
      'NEXUS-Prise-De-Poste-v1': 'Prise de poste',
      'NEXUS-Releves-Piste-v1': 'Relevés piste',
      'NEXUS-Stock-Localise-v1': 'Stock par emplacement',
      'NEXUS-Tempo-v1': 'Tempo',
      'NEXUS-Tempo-v2-Jours': 'Tempo · Jours',
      'NEXUS-Tempo-v2-Mois': 'Tempo · Mois',
      'NEXUS-Tempo-v2-PisteBoutique': 'Tempo · Piste et boutique',
      'NEXUS-Tempo-v2-Pompistes': 'Tempo · Pompistes',
      'NEXUS-Tempo-v2-Quarts': 'Tempo · Quarts',
      'NEXUS-Tempo-v2-Vacances': 'Tempo · Vacances',
    },
    // Libellé d'un identifiant de page ; null si inconnu (l'écran affiche alors l'identifiant tel quel, en texte secondaire).
    libellePage: function (id) {
      var p = NexusVocabPagesConsultees.pagesMenu, t = NexusVocabPagesConsultees.pagesTitre;
      if (typeof id !== 'string') return null;
      if (Object.prototype.hasOwnProperty.call(p, id)) return p[id];
      if (Object.prototype.hasOwnProperty.call(t, id)) return t[id];
      return null;
    },
    erreur: 'Les consultations n’ont pas pu être lues.',
    reessayer: 'Réessayer',
    reserve: 'Cet écran est réservé au gérant de la station.',
    menu: '☰ Menu',
    lienParametres: { titre: 'Pages consultées', texte: 'Qui a ouvert NEXUS, et quand, sur 7, 30 ou 90 jours.', action: 'Ouvrir' },
  };
  global.NexusVocabPagesConsultees = NexusVocabPagesConsultees;
})(typeof window !== 'undefined' ? window : globalThis);
