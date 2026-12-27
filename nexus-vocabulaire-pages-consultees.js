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
    // « 8 / 12 utilisateurs · ouverture enregistrée » : le dénominateur est défini dans l'aide (comptes actifs de la station, hors comptes de test).
    synthese: function (ouvert, total) { return ouvert + ' / ' + total + ' ' + (total > 1 ? 'utilisateurs' : 'utilisateur') + ' · ouverture enregistrée'; },
    // Période réellement couverte : « depuis le 10/12 » quand le suivi a commencé après le début de la période, jamais « 30 jours » dans ce cas.
    couverture: function (jours, couverte, depuisJM) { return (!couverte && depuisJM) ? 'Depuis le ' + depuisJM : 'Sur les ' + jours + ' derniers jours'; },
    aide: {
      titre: 'À savoir',
      utilisateurs: 'Utilisateurs : les comptes actifs de la station, hors comptes de test.',
      retention: 'Le suivi garde 90 jours.',
      duree: 'Il ne dit pas combien de temps une page reste ouverte.',
      minimum: 'Une ouverture dont l’écriture échoue n’est pas comptée : les chiffres sont des minimums.',
      tranche: 'Une même page ouverte plusieurs fois dans la même tranche de 5 minutes compte une fois.',
      premiere: function (date) { return 'Première ouverture enregistrée sur la station : ' + date + '.'; },
      aucunePremiere: 'Aucune ouverture n’est encore enregistrée sur la station.',
    },
    vide: function (date) { return 'Le suivi a commencé le ' + date + '. Aucune ouverture n’est enregistrée avant cette date.'; },
    videSansLigne: 'Le suivi n’a encore enregistré aucune ouverture sur cette station.',
    ligne: {
      jours: function (n) { return pluriel(n, 'jour', 'jours') + ' avec une ouverture enregistrée'; },
      ouvertures: function (n) { return pluriel(n, 'ouverture', 'ouvertures'); },
      derniere: function (date) { return 'dernière ouverture ' + date; },
      aucune: 'Aucune ouverture enregistrée sur la période',
      voir: 'Voir', masquer: 'Masquer',
    },
    detail: {
      region: function (nom) { return 'Pages ouvertes par ' + nom; },
      titre: 'Pages ouvertes',
      // Même source et même période que le nombre de jours et la dernière ouverture ; le total d'ouvertures vient de la fonction. Sans total (fonction ancienne), la phrase reste vraie.
      limite: function (n, plafond) {
        if (n === null || n === undefined) return 'Jusqu’à ' + plafond + ' ouvertures, les plus récentes d’abord.';
        return n > plafond ? 'Les ' + plafond + ' plus récentes, sur ' + n + ' ouvertures de la période.' : pluriel(n, 'ouverture', 'ouvertures') + ' sur la période.';
      },
      vide: 'Aucune ouverture enregistrée sur la période.',
      erreur: 'Les pages ouvertes n’ont pas pu être lues.',
    },
    // Écrans connus par leur nom dans le menu (registre nexus-navigation.js ; Pulse : barre mobile de nexus-desktop.js et titre de NEXUS-App-v1.html).
    // Clé = identifiant que note nexusNoterPageConsultee (nom du fichier sans « .html »), SANS le préfixe « NEXUS- » que libellePage ajoute :
    // ce lexique ne porte aucun lien, et les épreuves de liens (Tempo v2, Campagne v2) cherchent la chaîne complète des noms de page.
    pagesMenu: {
      'Achats-v1': 'Optima',
      'Admin-Sites-v1': 'Administration multi-site',
      'App-v1': 'Pulse',
      'Apprentissage-v1': 'Ce que NEXUS a appris sur moi',
      'Assignations-v1': 'Assignations',
      'Boite-Reception-v1': 'Boîte de réception',
      'Brief-v1': 'Brief NEXUS',
      'Campagne-v2-Achats': 'Campagnes : opportunités d\'achat',
      'Campagne-v2-Livraison': 'Campagnes : livraison',
      'Campagne-v2-Ventes': 'Campagnes : suivi des ventes',
      'Campagne-v2': 'Campagnes',
      'Capital-v1': 'Capital NEXUS',
      'Carburant-Reception-v1': 'Réception carburant',
      'Carburants-Pilotage-v1': 'Carburants Performance',
      'Carburants-v1': 'Carburants',
      'Coach-FDJ-v1': 'Coach FDJ',
      'Cockpit-v2': 'Cockpit',
      'Comptes-Clients-v1': 'Comptes Clients',
      'Dates-Courtes-Releve-v1': 'Relevé des dates courtes',
      'Dates-Courtes-v1': 'Dates courtes',
      'Debug-Createur-v1': 'Debug créateur',
      'Documentation-v1': 'Comprendre NEXUS',
      'Evaluation-Employe-v1': 'Évaluations',
      'FDJ-Analyse-v1': 'FDJ Performance',
      'FDJ-Manager-v1': 'FDJ Opérations',
      'FDJ-Parametres-v1': 'Paramètres FDJ',
      'FDJ-v1': 'FDJ',
      'Import-v1': 'Imports',
      'Inventaire-Manager-v1': 'Contrôle inventaire',
      'Inventaire-v1': 'Inventaire',
      'Journal-v1': 'Journal',
      'Missions-v1': 'Missions',
      'Mon-Planning-v1': 'Mon Planning',
      'Objectifs-Station-v1': 'Objectifs de la station',
      'Parametres-Comptes-Clients-v1': 'Paramètres Comptes Clients',
      'Parametres-Inventaire-v1': 'Paramètres Inventaire',
      'Parametres-Rappels-v1': 'Rappels',
      'Parametres-Station-v1': 'Paramètres',
      'Paye-v1': 'Paye',
      'Planning-v1': 'Planning',
      'Pointage-v1': 'Pointage',
      'Produits-v1': 'Produits',
      'Progression-v1': 'Ma Progression',
      'Radar-Manager-v1': 'Radar du Manager',
      'Rapport-v1': 'Rapport NEXUS',
      'Resultats-Equipe-v1': 'Résultats',
      'Tempo-v2': 'Tempo',
      'Tracabilite-v1': 'Traçabilité',
      'Verify-v1': 'Verify',
    },
    // Quatre pages de modules retirés (Centre d'Intelligence, Scanner NEXUS, Scanner Stock, Rayon depuis le 27/12/2026) n'ont volontairement aucun libellé : un module retiré n'est plus nommé
    // (test_libelles_modules_retires_20261217). Leur identifiant s'affiche tel quel, en texte secondaire.
    // Écrans absents du menu : le titre de la page, sans le préfixe « NEXUS ».
    pagesTitre: {
      'Controle-Catalogue-v1': 'Contrôle catalogue',
      'Admin-API-v1': 'Administration API',
      'Analyse-Ecarts-v1': 'Analyse des écarts',
      'Campagne-v1': 'Campagne',
      'Campagne-v2-Objectifs': 'Objectifs de vente',
      'Debug-v1': 'Debug',
      'Import-Remplacement-v1': 'Remplacer des périodes d\'import',
      'Mise-En-Route-v1': 'Mise en route',
      'Mon-Evolution-v1': 'Mon Évolution',
      'Catalogue-Anomalies-v1': 'Anomalies du catalogue',
      'Pages-Consultees-v1': 'Pages consultées',
      'Prise-De-Poste-v1': 'Prise de poste',
      'Releves-Piste-v1': 'Relevés piste',
      'Stock-Localise-v1': 'Stock par emplacement',
      'Tempo-v1': 'Tempo',
      'Tempo-v2-Jours': 'Tempo · Jours',
      'Tempo-v2-Mois': 'Tempo · Mois',
      'Tempo-v2-PisteBoutique': 'Tempo · Piste et boutique',
      'Tempo-v2-Pompistes': 'Tempo · Pompistes',
      'Tempo-v2-Quarts': 'Tempo · Quarts',
      'Tempo-v2-Vacances': 'Tempo · Vacances',
    },
    // Libellé d'un identifiant de page ; null si inconnu (l'écran affiche alors l'identifiant tel quel, en texte secondaire).
    libellePage: function (id) {
      var p = NexusVocabPagesConsultees.pagesMenu, t = NexusVocabPagesConsultees.pagesTitre;
      if (typeof id !== 'string' || id.slice(0, 6) !== 'NEXUS-') return null;
      id = id.slice(6);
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
