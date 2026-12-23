// ------------------------------------------------------------
// NEXUS — Registre canonique des modules (PULSE-03a, fiche acceptée par Guardian sur #409, B10).
//
// UNE source pour savoir quels modules existent, comment ils s'appellent, où ils mènent, qui les voit et sous quel forfait.
// Les vues historiques en dérivent : menu latéral (nexus-desktop.js), index de recherche (nexus-recherche.js),
// catalogue de raccourcis (nexus-raccourcis-catalogue.js). « Explorer NEXUS » (HTML de NEXUS-App-v1.html) reste écrit à la main :
// une épreuve (test_navigation_registre_20261213.js) le compare à ce registre champ par champ.
//
// Ce module DÉCRIT, il n'AUTORISE rien : les gardes de page (nexusRequireGestion, nexusRequireProfessional) et la RLS ne changent pas.
// Module pur : aucun accès réseau, aucune lecture de base.
//
// Champs : id (mod-*, clé stable ; jamais un libellé ni une URL), libelle, desc, href, acces ('gestion' | 'tous' | 'createur' | 'gerant' : gérant du site ou créateur, jamais le manager),
// forfait ('professional' | null), brief (vrai : exige le Brief NEXUS), groupe (menu latéral, null = absent du menu), icon / emoji (repli
// d'icône du menu), iconeV2 (le registre d'icônes nexus-icones.js porte cet id), rangMenu / rangRecherche (ordres des vues),
// recherche ('manager' | 'all' | 'createur' | 'gerant' : rôle de l'index, absent = pas dans la recherche), descRecherche / libelleRecherche (formulations
// propres à la recherche), danger, raccourci (entrée du catalogue des raccourcis de la station), explorer (entrée « Explorer NEXUS »).
// ------------------------------------------------------------
(function (global) {
  'use strict';
  const MODULES = [
    {id:'mod-brief',libelle:'Brief NEXUS',desc:'Synthèse des priorités et décisions du moment.',href:'NEXUS-Brief-v1.html',acces:'gestion',forfait:null,brief:true,groupe:'Piloter',icon:'assets/icons/icon-brief-nexus.png',iconeV2:true,rangMenu:0,recherche:'manager',rangRecherche:0,descRecherche:'La synthèse du dirigeant : 5 axes, 3 décisions, un chiffre',raccourci:{rang:5,emoji:'🧭',desc:'La synthèse du dirigeant'},explorer:{groupe:'piloter',role:'manager',rang:0}},
    {id:'mod-rapport',libelle:'Rapport NEXUS',desc:'Compare une période choisie à une référence pour l’entreprise.',href:'NEXUS-Rapport-v1.html',acces:'gestion',forfait:null,groupe:'Piloter',icon:null,emoji:'📑',iconeV2:true,rangMenu:1,recherche:'manager',rangRecherche:1,descRecherche:'CA, marge et décisions sur une période choisie, comparés à une référence',raccourci:{rang:6,emoji:'📑',desc:'CA, marge et décisions sur une période choisie'},explorer:{groupe:'piloter',role:'manager',rang:1}},
    {id:'mod-cockpit',libelle:'Cockpit',desc:'Votre plan d’action opérationnel du jour.',href:'NEXUS-Cockpit-v2.html',acces:'gestion',forfait:null,groupe:'Piloter',icon:'assets/icons/icon-home.png',iconeV2:true,rangMenu:2,recherche:'manager',rangRecherche:2,descRecherche:'Le brief du matin, en un coup d\'œil',raccourci:{rang:0,icone:'assets/icons/icon-home.png',desc:'Le brief du matin, en un coup d\'œil'},explorer:{groupe:'piloter',role:'manager',rang:2}},
    {id:'mod-centre-intelligence',retire:true,retireLe:'2026-12-17',libelle:'Centre d\'Intelligence',desc:'Que détecte NEXUS dans mon commerce ?',href:'NEXUS-Centre-Intelligence-v1.html',acces:'gestion',forfait:null,groupe:'Piloter',emoji:'🧠',iconeV2:true,rangMenu:2.5,recherche:'manager',rangRecherche:3,raccourci:{rang:17,emoji:'🧠',desc:'Que détecte NEXUS dans mon commerce ?'},explorer:{groupe:'piloter',role:'manager',rang:3,apercu:true}},
    {id:'mod-journal',libelle:'Journal',desc:'Historique des faits, actions et événements NEXUS.',href:'NEXUS-Journal-v1.html',acces:'gestion',forfait:'professional',groupe:'Piloter',icon:'assets/icons/icon-journal-nexus.png',iconeV2:true,rangMenu:3,recherche:'manager',rangRecherche:4,descRecherche:'Qu\'est-ce qui a été fait aujourd\'hui ?',raccourci:{rang:13,emoji:'📓',desc:'Qu\'est-ce qui a été fait aujourd\'hui ?'},explorer:{groupe:'piloter',role:'manager',rang:4,forfait:'professional'}},
    {id:'mod-capital',libelle:'Capital NEXUS',desc:'Valeur économique générée ou sécurisée par vos décisions.',href:'NEXUS-Capital-v1.html',acces:'gestion',forfait:'professional',groupe:'Piloter',icon:'assets/icons/icon-capital.png',iconeV2:true,rangMenu:4,recherche:'manager',rangRecherche:5,descRecherche:'La valeur créée par vos décisions',raccourci:{rang:14,emoji:'💎',desc:'La valeur créée par vos décisions'},explorer:{groupe:'piloter',role:'manager',rang:5,forfait:'professional'}},
    {id:'mod-scanner',retire:true,retireLe:'2026-12-17',libelle:'Scanner NEXUS',desc:'Détecte les anomalies, écarts et opportunités commerciales.',href:'NEXUS-Scanner-v1.html',acces:'gestion',forfait:'professional',groupe:'Piloter',icon:'assets/icons/icon-scanner.png',iconeV2:true,rangMenu:6,recherche:'manager',rangRecherche:6,descRecherche:'CA, marge et répartition ABC du magasin',raccourci:{rang:15,emoji:'🔎',desc:'CA, marge et répartition ABC'},explorer:{groupe:'piloter',role:'manager',rang:6,forfait:'professional'}},
    {id:'mod-radar',libelle:'Radar du Manager',desc:'Vue rapide des zones qui nécessitent votre attention.',href:'NEXUS-Radar-Manager-v1.html',acces:'gestion',forfait:'professional',groupe:'Piloter',icon:'assets/icons/icon-radar.png',iconeV2:true,rangMenu:7,recherche:'manager',rangRecherche:7,descRecherche:'8 domaines de responsabilité',raccourci:{rang:16,emoji:'🧭',desc:'8 domaines de responsabilité'},explorer:{groupe:'piloter',role:'manager',rang:7,forfait:'professional'}},
    {id:'mod-controle-inventaire',libelle:'Contrôle inventaire',desc:'Analyse les écarts, anomalies et comptages à traiter.',href:'NEXUS-Inventaire-Manager-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-inventaire-24.png',iconeV2:true,rangMenu:18,recherche:'manager',rangRecherche:8,descRecherche:'Écarts, comptages manquants et décisions du jour',raccourci:{rang:18,emoji:'🧮',desc:'Écarts, comptages manquants'},explorer:{groupe:'executer',role:'manager',rang:20,forfait:'professional'}},
    {id:'mod-fdj',libelle:'FDJ',desc:'Grattage, tirages et caisse FDJ du quart.',href:'NEXUS-FDJ-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-fdj-24.png',iconeV2:true,rangMenu:19,recherche:'all',rangRecherche:9,descRecherche:'Grattage, tirages et caisse FDJ — écart toujours calculé',explorer:{groupe:'executer',role:'manager',rang:21,forfait:'professional'}},
    {id:'mod-fdj-operations',libelle:'FDJ Opérations',desc:'Gère quarts, caisse, carnets et mouvements FDJ.',href:'NEXUS-FDJ-Manager-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-fdj-24.png',iconeV2:true,rangMenu:20,recherche:'manager',rangRecherche:10,descRecherche:'Historique, écarts et correction de n\'importe quel quart',explorer:{groupe:'executer',role:'manager',rang:22,forfait:'professional'}},
    {id:'mod-fdj-performance',libelle:'FDJ Performance',desc:'Analyse ventes, jeux, écarts et tendances FDJ.',href:'NEXUS-FDJ-Analyse-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:null,emoji:'📊',iconeV2:true,rangMenu:21,recherche:'manager',rangRecherche:11,descRecherche:'Tendances, jeux, équipe, stock et écarts — ce qui mérite l\'attention',raccourci:{rang:10,emoji:'📊',desc:'Tendances, jeux, équipe, stock et écarts'},explorer:{groupe:'executer',role:'manager',rang:23,forfait:'professional'}},
    {id:'mod-coach-fdj',libelle:'Coach FDJ',desc:'Donne à l’employé une priorité FDJ claire et contextualisée.',href:'NEXUS-Coach-FDJ-v1.html',acces:'tous',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-avatar-coach-24.png',iconeV2:true,rangMenu:22,recherche:'all',rangRecherche:12,descRecherche:'Votre conseil du jour, en une phrase',explorer:{groupe:'executer',role:'all',rang:24,forfait:'professional'}},
    {id:'mod-tracabilite',libelle:'Traçabilité',desc:'Lots, retours fournisseurs et échéances (SDD, presse)',href:'NEXUS-Tracabilite-v1.html',acces:'gestion',forfait:'professional',groupe:null,recherche:'manager',rangRecherche:13},
    {id:'mod-parametres-inventaire',libelle:'Paramètres Inventaire',desc:'Configure les règles et seuils de l’inventaire.',href:'NEXUS-Parametres-Inventaire-v1.html',acces:'gestion',forfait:'professional',groupe:'Administrer',icon:'assets/icons/icon-parametres-24.png',iconeV2:false,rangMenu:35,recherche:'manager',rangRecherche:14,descRecherche:'Produits comptés, parcours, règles, alertes et traçabilité',explorer:{groupe:'administrer',role:'manager',rang:33,forfait:'professional'},'sansIconeV2':true},
    {id:'mod-parametres-fdj',libelle:'Paramètres FDJ',desc:'Configure les seuils et réglages du module FDJ.',href:'NEXUS-FDJ-Parametres-v1.html',acces:'gestion',forfait:'professional',groupe:'Administrer',icon:'assets/icons/icon-parametres-24.png',iconeV2:false,rangMenu:36,recherche:'manager',rangRecherche:15,descRecherche:'Organisation, catalogue des jeux et emplacements',explorer:{groupe:'administrer',role:'manager',rang:34,forfait:'professional'},'sansIconeV2':true},
    {id:'mod-comptes-clients',libelle:'Comptes Clients',desc:'Gère les comptes clients à crédit et leurs mouvements.',href:'NEXUS-Comptes-Clients-v1.html',acces:'gestion',forfait:'professional',groupe:'Comptes Clients',icon:null,emoji:'👥',iconeV2:true,rangMenu:29,recherche:'manager',rangRecherche:16,descRecherche:'Facturation, justificatifs et relation clients sous contrôle',explorer:{groupe:'piloter',role:'manager',rang:8,forfait:'professional'}},
    {id:'mod-parametres-comptes-clients',libelle:'Paramètres Comptes Clients',desc:'Configure les règles et plafonds des comptes clients.',href:'NEXUS-Parametres-Comptes-Clients-v1.html',acces:'gestion',forfait:'professional',groupe:'Comptes Clients',icon:'assets/icons/icon-parametres-24.png',iconeV2:false,rangMenu:31,recherche:'manager',rangRecherche:17,descRecherche:'Identité, signature, modèle d\'e-mail, tolérances de rapprochement','sansIconeV2':true},
    {id:'mod-rayon',libelle:'Rayon',desc:'CA, marge, top ventes par catégorie',href:'NEXUS-Rayon-v1.html',acces:'gestion',forfait:null,groupe:'Performer',emoji:'🗂️',iconeV2:true,rangMenu:7.5,recherche:'manager',rangRecherche:18,raccourci:{rang:7,emoji:'🗂️',desc:'CA, marge, top ventes par catégorie'},explorer:{groupe:'performer',role:'manager',rang:9,apercu:true}},
    {id:'mod-produits',libelle:'Produits',desc:'Analyse les ventes, rotations et performances produits.',href:'NEXUS-Produits-v1.html',acces:'gestion',forfait:null,groupe:'Performer',icon:'assets/icons/icon-produits.png',iconeV2:true,rangMenu:8,recherche:'manager',rangRecherche:19,descRecherche:'Fiche complète par référence',raccourci:{rang:3,icone:'assets/icons/icon-produits.png',desc:'Fiche complète par référence'},explorer:{groupe:'performer',role:'manager',rang:10}},
    {id:'mod-achats',libelle:'Optima',desc:'Pilotage des achats : acheter juste, vendre mieux.',href:'NEXUS-Achats-v1.html',acces:'gestion',forfait:null,icon:'assets/icons/icon-produits.png'},
    {id:'mod-dates-courtes',libelle:'Dates courtes',desc:'Produits à date proche et pertes à prévenir.',href:'NEXUS-Dates-Courtes-v1.html',acces:'gestion',forfait:null,groupe:'Performer',icon:'assets/icones/v2/mod-dates-courtes/mod-dates-courtes-24.png',iconeV2:true,rangMenu:9,recherche:'manager',rangRecherche:20,descRecherche:'Produits à date proche, pertes à prévenir',raccourci:{rang:4,icone:'assets/icones/v2/mod-dates-courtes/mod-dates-courtes-24.png',desc:'Produits à date proche, pertes à prévenir'},explorer:{groupe:'performer',role:'manager',rang:11}},
    {id:'mod-dates-courtes-releve',libelle:'Relevé des dates courtes',desc:'Relever les produits à date proche',href:'NEXUS-Dates-Courtes-Releve-v1.html',acces:'gestion',forfait:null,groupe:null,recherche:'manager',rangRecherche:21,'sansIconeV2':true},
    {id:'mod-tempo',libelle:'Tempo',desc:'Repère les jours et périodes à renforcer.',href:'NEXUS-Tempo-v2.html',acces:'gestion',forfait:'professional',groupe:'Performer',icon:'assets/icons/icon-nexus-tempo.png',iconeV2:true,rangMenu:10,recherche:'manager',rangRecherche:22,descRecherche:'Les jours qui portent votre station, ceux qui la ralentissent',raccourci:{rang:2,icone:'assets/icons/icon-nexus-tempo.png',desc:'Les jours qui portent votre station',sansForfait:true},explorer:{groupe:'performer',role:'manager',rang:12,forfait:'professional'}},
    {id:'mod-campagnes',libelle:'Campagnes',desc:'Suit la performance de vos actions commerciales.',href:'NEXUS-Campagne-v2.html',acces:'gestion',forfait:'professional',groupe:'Performer',icon:'assets/icons/icon-campagne-nexus.png',iconeV2:true,rangMenu:11,recherche:'manager',rangRecherche:23,descRecherche:'Déclarer une promotion, mesurer son impact',explorer:{groupe:'performer',role:'manager',rang:13,forfait:'professional'}},
    {id:'mod-campagnes-ventes',libelle:'Campagnes : suivi des ventes',desc:'Actualiser les ventes d\'une promotion avec un fichier',href:'NEXUS-Campagne-v2-Ventes.html',acces:'gestion',forfait:'professional',groupe:null,recherche:'manager',rangRecherche:24,'sansIconeV2':true},
    {id:'mod-campagnes-livraison',libelle:'Campagnes : livraison',desc:'Saisir la livraison reçue pour une promotion',href:'NEXUS-Campagne-v2-Livraison.html',acces:'gestion',forfait:'professional',groupe:null,recherche:'manager',rangRecherche:25,'sansIconeV2':true},
    {id:'mod-campagnes-achats',libelle:'Campagnes : opportunités d\'achat',desc:'Préparer les achats avant la promotion',href:'NEXUS-Campagne-v2-Achats.html',acces:'gestion',forfait:'professional',groupe:null,recherche:'manager',rangRecherche:26,'sansIconeV2':true},
    {id:'mod-scanner-stock',retire:true,retireLe:'2026-12-17',libelle:'Scanner Stock',desc:'Repère les écarts et références à recompter.',href:'NEXUS-Scanner-Stock-v1.html',acces:'gestion',forfait:null,groupe:'Performer',icon:'assets/icons/icon-scanner-stock.png',iconeV2:true,rangMenu:12,recherche:'manager',rangRecherche:27,descRecherche:'Où vous perdez de l\'argent, quoi recompter',raccourci:{rang:11,emoji:'📦',desc:'Où vous perdez de l\'argent, quoi recompter'},explorer:{groupe:'performer',role:'manager',rang:14}},
    {id:'mod-verify',libelle:'Verify',desc:'Contrôle les caisses et rapproche les moyens de paiement.',href:'NEXUS-Verify-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:'assets/icons/icon-nexus-verify.png',iconeV2:true,rangMenu:13,recherche:'manager',rangRecherche:28,descRecherche:'Contrôle caisse et écarts',raccourci:{rang:1,icone:'assets/icons/icon-nexus-verify.png',filtreIcone:'filter:grayscale(1) brightness(1.05) contrast(1.05) sepia(1) hue-rotate(152deg) saturate(4);',desc:'Contrôle caisse et écarts'},explorer:{groupe:'executer',role:'manager',rang:15}},
    {id:'mod-carburants',libelle:'Carburants',desc:'Saisie et suivi des jaugeages carburant.',href:'NEXUS-Carburants-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:null,emoji:'⛽',iconeV2:true,rangMenu:14,recherche:'manager',rangRecherche:29,descRecherche:'Jaugeage à l\'ouverture, théorique et écart calculés',raccourci:{rang:8,emoji:'⛽',desc:'Jaugeage à l\'ouverture, théorique et écart'},explorer:{groupe:'executer',role:'manager',rang:16}},
    {id:'mod-carburants-performance',libelle:'Carburants Performance',desc:'Analyse volumes, autonomie, écarts et tendances carburant.',href:'NEXUS-Carburants-Pilotage-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:null,emoji:'📈',iconeV2:true,rangMenu:16,recherche:'manager',rangRecherche:30,descRecherche:'Volumes, mix et moteurs de performance sur une période choisie',raccourci:{rang:9,emoji:'📈',desc:'Volumes, mix et moteurs de performance'},explorer:{groupe:'executer',role:'manager',rang:18}},
    {id:'mod-reception-carburant',libelle:'Réception carburant',desc:'Contrôle les livraisons et les volumes réellement reçus.',href:'NEXUS-Carburant-Reception-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:'assets/icons/icon-reception-carburant-24.png',iconeV2:true,rangMenu:15,recherche:'all',rangRecherche:31,descRecherche:'Livraison, jaugeage avant/après et calcul NEXUS',explorer:{groupe:'executer',role:'manager',rang:17}},
    {id:'mod-missions',libelle:'Missions',desc:'Crée et suit les tâches opérationnelles.',href:'NEXUS-Missions-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:'assets/icons/icon-missions.png',iconeV2:true,rangMenu:23,recherche:'all',rangRecherche:32,descRecherche:'55 procédures · checklist interactive',raccourci:{rang:12,emoji:'✅',desc:'55 procédures · checklist interactive'},explorer:{groupe:'executer',role:'manager',rang:25,apercu:true}},
    {id:'mod-inventaire',libelle:'Inventaire',desc:'Guide les comptages terrain de l’équipe.',href:'NEXUS-Inventaire-v1.html',acces:'gestion',forfait:null,groupe:'Exécuter',icon:'assets/icons/icon-inventaire-24.png',iconeV2:true,rangMenu:17,recherche:'all',rangRecherche:33,descRecherche:'Comptages d\'ouverture et de clôture de quart',explorer:{groupe:'executer',role:'manager',rang:19}},
    {id:'mod-assignations',libelle:'Assignations',desc:'Répartit les actions entre les membres de l’équipe.',href:'NEXUS-Assignations-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-assignations.png',iconeV2:true,rangMenu:24,recherche:'manager',rangRecherche:34,descRecherche:'Assigner, suivre, valider une mission',explorer:{groupe:'executer',role:'manager',rang:26,forfait:'professional'}},
    {id:'mod-planning',libelle:'Planning',desc:'Organise la présence et les horaires de l’équipe.',href:'NEXUS-Planning-v1.html',acces:'gestion',forfait:'professional',groupe:'Exécuter',icon:'assets/icons/icon-planner.png',iconeV2:true,rangMenu:25,recherche:'manager',rangRecherche:35,descRecherche:'Le bon collaborateur, au bon endroit, au bon moment',explorer:{groupe:'executer',role:'manager',rang:27,forfait:'professional'}},
    {id:'mod-paye',libelle:'Paye',desc:'Prépare les variables de paye du mois pour la comptabilité.',href:'NEXUS-Paye-v1.html',acces:'gestion',forfait:'professional',groupe:'Équipe',icon:null,emoji:'💶',iconeV2:true,rangMenu:28,recherche:'manager',rangRecherche:36,descRecherche:'Variables mensuelles fiabilisées pour la comptabilité',explorer:{groupe:'executer',role:'manager',rang:28,forfait:'professional'}},
    {id:'mod-evaluations',libelle:'Évaluations',desc:'Évalue la réalisation et la qualité du travail.',href:'NEXUS-Evaluation-Employe-v1.html',acces:'gestion',forfait:'professional',groupe:'Équipe',icon:'assets/icons/icon-evaluation.png',iconeV2:true,rangMenu:26,recherche:'manager',rangRecherche:37,descRecherche:'Contrôle tenue + grille de prime',explorer:{groupe:'equipe',role:'manager',rang:29,apercu:true,forfait:'professional'}},
    {id:'mod-resultats',libelle:'Résultats',desc:'Suit la progression et les performances de l’équipe.',href:'NEXUS-Resultats-Equipe-v1.html',acces:'gestion',forfait:'professional',groupe:'Équipe',icon:'assets/icons/icon-resultats-equipe.png',iconeV2:true,rangMenu:27,recherche:'manager',rangRecherche:38,descRecherche:'Progression réelle par employé',explorer:{groupe:'equipe',role:'manager',rang:30,forfait:'professional'}},
    {id:'mod-imports',libelle:'Imports',desc:'Importe vos données externes dans NEXUS.',href:'NEXUS-Import-v1.html',acces:'gestion',forfait:null,groupe:'Administrer',icon:'assets/icons/icon-import.png',iconeV2:true,rangMenu:33,recherche:'manager',rangRecherche:39,descRecherche:'Ventes, catalogue ou stock instantané',raccourci:{rang:19,label:'Import',emoji:'⬆️',desc:'Ventes, catalogue ou stock instantané'},explorer:{groupe:'administrer',role:'manager',rang:31,apercu:true}},
    {id:'mod-parametres',libelle:'Paramètres',desc:'Configure les réglages généraux de la station.',href:'NEXUS-Parametres-Station-v1.html',acces:'gestion',forfait:null,groupe:'Administrer',icon:'assets/icons/icon-parametres-24.png',iconeV2:true,rangMenu:34,recherche:'manager',rangRecherche:40,descRecherche:'Horaires de service, prix carburants',explorer:{groupe:'administrer',role:'manager',rang:32}},
    {id:'mod-rappels',libelle:'Rappels',desc:'Gère les rappels officiels FDJ à traiter.',href:'NEXUS-Parametres-Rappels-v1.html',acces:'gestion',forfait:null,groupe:'Administrer',icon:'assets/icons/icon-rappels.png',iconeV2:true,rangMenu:37,recherche:'manager',rangRecherche:41,descRecherche:'Commandes fournisseurs, carburant',explorer:{groupe:'administrer',role:'manager',rang:35}},
    {id:'mod-pages-consultees',libelle:'Pages consultées',desc:'Qui a ouvert NEXUS, et quand.',href:'NEXUS-Pages-Consultees-v1.html',acces:'gerant',forfait:null,groupe:'Administrer',icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png',iconeV2:true,rangMenu:38,recherche:'gerant',rangRecherche:49},
    {id:'mod-admin',libelle:'Administration multi-site',desc:'Nom, logo et création de nouveaux sites',href:'NEXUS-Admin-Sites-v1.html',acces:'createur',forfait:null,groupe:null,recherche:'createur',rangRecherche:42,explorer:{groupe:'administrer-createur',role:'createur',rang:37}},
    {id:'mod-debug-createur',libelle:'Debug créateur',desc:'Outils techniques multi-site — agit directement sur Supabase',href:'NEXUS-Debug-Createur-v1.html',acces:'createur',forfait:null,groupe:null,recherche:'createur',rangRecherche:43,danger:true,explorer:{groupe:'administrer-createur',role:'createur',rang:38},'sansIconeV2':true},
    {id:'mod-pointage',libelle:'Pointage',desc:'Arrivée, pause, départ',href:'NEXUS-Pointage-v1.html',acces:'tous',forfait:null,groupe:null,recherche:'all',rangRecherche:44},
    {id:'mod-mon-planning',libelle:'Mon Planning',desc:'Vos jours de travail, votre rôle, vos repos',href:'NEXUS-Mon-Planning-v1.html',acces:'tous',forfait:null,groupe:null,recherche:'all',rangRecherche:45,'sansIconeV2':true},
    {id:'mod-progression',libelle:'Ma Progression',desc:'Votre coach personnel NEXUS',href:'NEXUS-Progression-v1.html',acces:'tous',forfait:null,groupe:null,recherche:'all',rangRecherche:46},
    {id:'mod-apprentissage',libelle:'Ce que NEXUS a appris sur moi',desc:'Qualités, habitudes et progrès observés par le Coach',href:'NEXUS-Apprentissage-v1.html',acces:'tous',forfait:null,groupe:null,recherche:'all',rangRecherche:47},
    {id:'mod-aide',libelle:'Comprendre NEXUS',desc:'Explique à quoi sert chaque écran NEXUS.',href:'NEXUS-Documentation-v1.html',acces:'gestion',forfait:null,groupe:'Aide',icon:'assets/icons/icon-aide-24.png',iconeV2:true,rangMenu:32,recherche:'all',rangRecherche:48,descRecherche:'Quel moteur utiliser selon ce que vous voulez faire',explorer:{groupe:'aide',role:'manager',rang:36}},
    {id:'mod-objectifs-station',libelle:'Objectifs de la station',desc:'Objectifs de l’année, situation à la date et reste à réaliser.',href:'NEXUS-Objectifs-Station-v1.html',acces:'gestion',forfait:null,groupe:'Piloter',icon:'assets/icones/v2/mod-capital/mod-capital-24.png',iconeV2:true,rangMenu:5,recherche:'manager',rangRecherche:999},
    {id:'mod-boite-reception',libelle:'Boîte de réception',desc:'Centralise les demandes des comptes clients.',href:'NEXUS-Boite-Reception-v1.html',acces:'gestion',forfait:'professional',groupe:'Comptes Clients',icon:null,emoji:'📥',iconeV2:true,rangMenu:30,recherche:'manager',rangRecherche:998},
  ];


  // PULSE-03a (b) : mots-clés métier de la recherche, un seul endroit. Aucun mot-clé sans module réel derrière (une épreuve le vérifie) ;
  // un mot n'est porté que par un module dont l'écran traite réellement du sujet. Le premier mot d'un module est son mot principal : à égalité, il passe devant.
  const MOTS_CLES = {
    'mod-verify': ['caisse', 'caisses', 'ecart de caisse', 'controle caisse', 'justificatif'],
    'mod-produits': ['marge', 'prix de vente', 'rentabilite', 'reference', 'fiche produit'],
    'mod-scanner': ['marge+', 'marge', 'rentabilite', 'abc', 'potentiel'],
    'mod-rapport': ['rentabilite', 'marge', 'chiffre d\'affaires', 'ca'],
    'mod-dates-courtes': ['dlc', 'ddm', 'peremption', 'date limite', 'date courte'],
    'mod-dates-courtes-releve': ['releve', 'dlc', 'ddm', 'peremption', 'date limite'],
    'mod-carburants-performance': ['litrage', 'litres', 'volume', 'cuve', 'mix'],
    'mod-carburants': ['jaugeage', 'litrage', 'litres', 'cuve'],
    'mod-inventaire': ['stock', 'comptage', 'rupture'],
    'mod-controle-inventaire': ['stock', 'ecarts', 'comptage', 'rupture'],
    'mod-scanner-stock': ['stock', 'recompter', 'rupture', 'perte'],
    'mod-pointage': ['arrivee', 'retard', 'retards', 'ponctualite'],
    'mod-resultats': ['retard', 'retards', 'ponctualite'],
  };
  // Les six intentions de l'ancienne zone « Que voulez-vous faire ? » : chacune mène à ses modules de destination (jamais à une page intermédiaire).
  const INTENTIONS = [
    { id: 'comprendre-activite', libelle: 'Comprendre mon activité', cibles: ['mod-brief', 'mod-cockpit', 'mod-centre-intelligence'] },
    { id: 'augmenter-ventes', libelle: 'Augmenter mes ventes', cibles: ['mod-scanner', 'mod-rayon', 'mod-produits', 'mod-tempo', 'mod-campagnes'] },
    { id: 'ameliorer-marge', libelle: 'Améliorer ma marge', cibles: ['mod-scanner', 'mod-produits', 'mod-capital'] },
    { id: 'controler-caisses', libelle: 'Contrôler mes caisses', cibles: ['mod-verify', 'mod-journal', 'mod-cockpit', 'mod-fdj'] },
    { id: 'maitriser-stocks', libelle: 'Maîtriser mes stocks', cibles: ['mod-inventaire', 'mod-controle-inventaire', 'mod-scanner-stock', 'mod-rappels', 'mod-fdj'] },
    { id: 'piloter-equipe', libelle: 'Piloter mon équipe', cibles: ['mod-resultats', 'mod-radar', 'mod-planning', 'mod-missions', 'mod-assignations', 'mod-evaluations'] },
  ];
  const sansAccent = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function motsDe(m) {
    const mots = (MOTS_CLES[m.id] || []).slice();
    INTENTIONS.forEach(i => { if (i.cibles.indexOf(m.id) !== -1) mots.push(sansAccent(i.libelle)); });
    return mots;
  }

  const ORDRE_GROUPES = ['Piloter', 'Performer', 'Exécuter', 'Équipe', 'Comptes Clients', 'Aide', 'Administrer'];
  const nettoyer = (o) => { Object.keys(o).forEach(k => { if (o[k] === undefined) delete o[k]; }); return o; };

  // SUIVI-PAGES-MENU (21/12/2026) : visibilité d'AFFICHAGE d'une entrée `acces:'gerant'` (« Pages consultées »). Même règle que la page
  // et que la fonction suivi_pages_resume : gérant du site ou créateur, jamais le manager. Ce n'est pas un droit : la garde réelle reste
  // la fonction côté base, qui refuse les autres rôles. Sans fiche employé, l'entrée est masquée.
  const estGerantOuCreateur = (employee) => !!employee && (employee.role === 'gerant' || employee.est_createur === true);
  const visiblePour = (m, employee) => !m || m.acces !== 'gerant' || estGerantOuCreateur(employee);
  // Menu latéral : groupes { nom, items[{ label, module?, href, icon?, emoji?, desc }] }, même forme qu'avant.
  // `employee` ({ role, est_createur }) : sans lui, les entrées réservées au gérant sont absentes.
  function groupesMenu(employee) {
    return ORDRE_GROUPES.map(nom => ({
      nom,
      items: MODULES.filter(m => !m.retire && m.groupe === nom).filter(m => visiblePour(m, employee)).sort((a, b) => a.rangMenu - b.rangMenu).map(m => nettoyer({
        label: m.libelle, module: m.iconeV2 ? m.id : undefined, href: m.href, icon: m.icon, emoji: m.emoji, desc: m.desc,
      })),
    })).filter(g => g.items.length);
  }
  // Index de recherche : { label, desc, href, role, forfait?, danger? }.
  function indexRecherche() {
    return MODULES.filter(m => !m.retire && m.recherche).sort((a, b) => a.rangRecherche - b.rangRecherche).map(m => nettoyer({
      label: m.libelleRecherche || m.libelle, desc: m.descRecherche || m.desc, href: m.href, role: m.recherche,
      forfait: m.forfait || undefined, danger: m.danger ? true : undefined, mots: motsDe(m),
    }));
  }
  // Catalogue des raccourcis de la station : objet indexé par href, dans l'ordre historique.
  function catalogueRaccourcis() {
    const o = {};
    MODULES.filter(m => !m.retire && m.raccourci).sort((a, b) => a.raccourci.rang - b.raccourci.rang).forEach(m => {
      const r = m.raccourci;
      o[m.href] = nettoyer({ label: r.label || m.libelle, module: m.id, icone: r.icone, emoji: r.emoji, filtreIcone: r.filtreIcone, desc: r.desc,
        forfait: r.sansForfait ? undefined : (m.forfait || undefined) });
    });
    return o;
  }
  // MODULES-RETRAIT (17/12/2026) : un module `retire: true` sort du menu, de la recherche, des raccourcis et des favoris AFFICHÉS.
  // Son entrée, son id et sa page restent (adresse directe accessible, droits inchangés) ; les préférences enregistrées ne sont jamais touchées.
  // Retour arrière : supprimer `retire` (et `retireLe`) de l'entrée.
  const estRetire = (m) => !!(m && m.retire);
  // Masque les éléments d'une page marqués data-retire="<id de module>" dont le module est retiré (tuiles écrites à la main).
  function masquerRetires(racine) {
    if (!racine || !racine.querySelectorAll) return 0;
    let n = 0;
    racine.querySelectorAll('[data-retire]').forEach(el => { if (estRetire(parId(el.getAttribute('data-retire')))) { el.hidden = true; el.style.setProperty('display', 'none', 'important'); el.setAttribute('aria-hidden', 'true'); n++; } });
    return n;
  }
  const parHref = (href) => MODULES.find(m => m.href === href) || null;
  const parId = (id) => MODULES.find(m => m.id === id) || null;

  global.NexusNavigation = { MODULES, MOTS_CLES, INTENTIONS, ORDRE_GROUPES, groupesMenu, indexRecherche, estGerantOuCreateur, visiblePour, catalogueRaccourcis, parHref, parId, estRetire, masquerRetires };
})(typeof window !== 'undefined' ? window : globalThis);
