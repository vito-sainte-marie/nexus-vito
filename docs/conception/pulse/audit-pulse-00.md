# PULSE-00 et PULSE-01 : audit, maquettes, découpage (synthèse pour contre-audit)

Chantier NEXUS PULSE (ex NEXUS HOME V2). Branche `claude/home-v2-audit` (nom Pulse indiqué dans la PR). Base : `origin/production`. Audit en lecture seule du dépôt : aucune lecture de Production, aucune requête, aucune implémentation, aucune migration créée.
Référentiel appliqué : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` et skill `nexus-design-experience` (canevas A à E, charte, Jour et Nuit, 375 x 812 et 1280 x 800).

Ce document est l'index des onze livrables de la section 18 du plan. Le détail, avec les références fichier:ligne, est dans :
- `audit-partie-a.md` : accueil actuel, sources, section 10, dépendances, performance, service et reprise.
- `audit-partie-b.md` : navigation, bascule, préférences, favoris, recherche, icônes, habilitations.
- `maquette-pulse.html` : maquettes (voir section 8).
- `plan-pulse.md` : le plan du gérant, recopié, avec l'arbitrage Pulse en tête.

Légende des natures (les cinq distinctions demandées) : **[ER]** existe et réutilisable ; **[PS]** présentation seulement ; **[EF]** évolution fonctionnelle ; **[DO]** modification des données ou de leur persistance ; **[AM]** arbitrage métier.

## Constats principaux

1. L'accueil actuel n'a pas six cartes : une carte « Votre entreprise aujourd'hui » porte six pastilles d'axes, une phrase de synthèse et un compteur (`NEXUS-App-v1.html:913-927`). Manager et Gérant suivent le même code (`:3737`).
2. « Un seul calcul, une seule voix » est tenu à moitié : Commerce, Marge et Équipe viennent de `nexus-boussole-moteur.js`, comme Brief ; Carburants, FDJ et Opérations sont recomposés dans l'accueil (`construireAxes`, `:1856-1900`) avec des règles plus pauvres que `nexus-secteurs-moteur.js`, que l'accueil ne charge pas. Les rappels sont aussi deux voix (calendrier fournisseurs codé en dur et `localStorage` contre la table `rappels` lue par Cockpit et Brief).
3. Aucune liste de modules n'est canonique : quatre listes manuscrites qui divergent (menu latéral `nexus-desktop.js:52`, « Explorer NEXUS » dans `NEXUS-App-v1.html`, `PAGES_INDEX` de `nexus-recherche.js`, `nexus-raccourcis-catalogue.js`), plus une cinquième pour l'employé (`nexus-menu-accueil.js`). Les identifiants stables `mod-*` existent déjà dans `nexus-icones.js` (45).
4. Aucun mécanisme existant ne convient à des favoris multi-appareils. `station_config.raccourcis` est par station (4 au plus) ; `employees` n'a pas de politique UPDATE ; `localStorage` est par appareil.
5. Aucune barre de navigation inférieure n'existe. « Équipe » n'a pas de page cible, « Menu » est à construire, Tempo exige gestion et forfait Professional.
6. La recherche actuelle ne remonte que 1 des 6 exemples du plan (« caisse ») ; pas de clavier ; un `innerHTML` non échappé dans le message « aucune page ».

## 1. Audit technique de l'accueil existant

Voir `audit-partie-a.md` sections 1 et 7, `audit-partie-b.md` sections 1 à 8. Points saillants :
- Photo de station : uniquement pour le site de la liste `vito-sainte-marie` ; nom de station codé en dur dans le pied de page (`NEXUS-App-v1.html:1616`).
- L'accueil écrit en base dans trois cas (rappel de prix carburants, clôture automatique de services obsolètes, journal de fraîcheur des secteurs) : à préserver ou isoler [AM].
- Convention « 2 contrôles Verify par jour » codée en dur (`nexus-conseiller-donnees.js:289`), contraire à la section 11 du plan (pas d'horaires ni de conventions universels) [AM].
- Mois du rappel carburants calculé en UTC (`NEXUS-App-v1.html:4040`) alors que l'application date en fuseau de station [EF].

## 2. Cartographie des composants et dépendances

Tableau des blocs : `audit-partie-a.md` section 1.2. Dépendances avec Cockpit, Brief, Radar du Manager, Journal, Assignations, Rappels : section 4. Le Radar du Manager recalcule ses scores dans la page même et ne porte aucune liste d'actions : il n'est pas une source de priorités. Journal est de l'historique : source possible seulement pour « décisions validées ».

## 3. Sources légitimes des données de Pulse

### 3.1 Les six cartes d'état (maquette) : source proposée

| Carte | Source existante (fichier, fonction) | Aujourd'hui sur l'accueil | Nature |
|---|---|---|---|
| Carburants | `NexusCarburantMoteur.statutGlobalControle` (`nexus-carburant-moteur.js:299`) via `NexusBriefDonnees.chargerCarburantsBriefAvecFallback`; pour la voix unique, le secteur Carburants de `nexus-secteurs-moteur.js` | recomposé dans l'accueil | [ER] + [AM] (voix Brief ou voix simple) |
| Commerce | `NexusBoussoleMoteur.statutCommerce` (`nexus-boussole-moteur.js:38`) ; secteur Commerce de `nexus-secteurs-moteur.js` (statut « Maîtrise non mesurée » existant) | même fonction que Brief | [ER] |
| Marge | `NexusBoussoleMoteur.statutValeur` (`:44`) ; marge officielle `NexusMargeOfficielle.charger` | même fonction que Brief | [ER] |
| FDJ | secteur FDJ de `nexus-secteurs-moteur.js` (écarts de caisse FDJ) ; l'accueil n'utilise que le compteur `fdj_alertes` non vues (`:1860`) | deux voix | [ER] + [AM] (alertes non vues, écarts, ou les deux) |
| Opérations | `NexusConseillerDonnees.calculerStatutOperations` (`nexus-conseiller-donnees.js:201`) ; secteur Opérations de Brief | moyenne sur tout l'historique | [ER] + [AM] |
| Équipe | `NexusBoussoleMoteur.statutEquipe` (`:54`) : « Non noté » par décision du 27/11/2026 | idem | [ER] |

La maquette n'emploie que des états qui existent dans ces moteurs : Sous contrôle, À surveiller, À actualiser, À corriger, Maîtrise non mesurée, Non noté, Données insuffisantes. Les valeurs chiffrées sont illustratives ; un indicateur n'est affiché que si le moteur le fournit (jamais pour Commerce ni Équipe, aujourd'hui).

### 3.2 Mes priorités : un moteur existe pour chaque type, aucun n'est exposé en liste

| Type (plan 5.4) | Source légitime | Nature |
|---|---|---|
| Contrôles Verify restants | `NexusConseillerDonnees.chargerControlesVerifyRestants` + `NexusVerifyMoteur.statutValidationQuart`, la convention des 2 quarts est à arbitrer | [ER] + [AM] |
| Écarts FDJ à examiner | alertes non vues (`fdj_alertes`) ou `NexusFdjMoteur.calculerCandidatsFdj` (écarts validés) : deux notions | [AM] |
| Tournées Dates courtes à certifier | RPC `dates_courtes_suivi_controles` (`tournees`, `a_certifier_total`) | [ER] |
| Contrôles inventaire en attente | `NexusBriefDonnees.chargerAlertesInventaireOuvertes` (table `inventaire_alertes`) | [ER] |
| Missions non réalisées | `NexusBriefDonnees.chargerMissionsRestantes` | [ER] + [AM] (« pas faites aujourd'hui » ou « en retard ») |
| Décisions à valider | `NexusConseiller.fusionnerEtSelectionner` (Cockpit et Brief valident, l'accueil ne le fait plus depuis le 10/08/2026) | [ER] |
| Imports à traiter | RPC `import_cadence_etat` (déjà utilisée par l'accueil, Produits, Paramètres Station) | [ER] |

Aucun type n'est exposé avec domaine, action, niveau de priorité, échéance et lien direct. Les niveaux de priorité n'existent pas normalisés pour Verify, Dates courtes, Inventaire et Missions ; la maquette utilise donc les libellés d'urgence existants des risques (Immédiate, Moyenne, Faible, `LABEL_URGENCE`) à titre illustratif [AM]. Aucun nouveau moteur n'est créé : Pulse a besoin, au mieux, d'un module de présentation qui rassemble ces sorties (PULSE-04, soumis à arbitrage).

### 3.3 Pilotage, Mes outils

Pilotage : liens seulement (Cockpit, Brief NEXUS, Rapport NEXUS, Tempo), filtrés par habilitation [PS]. Mes outils : favoris de l'utilisateur (section 5), aucune liste en dur.

## 4. Mécanismes existants de préférences utilisateur

Inventaire complet dans `audit-partie-b.md` section 3 : `localStorage` (`nexus_vue_bureau`, `nexus_theme`, menu), `station_config.raccourcis` (par station), aucune table de préférences par utilisateur, `employees` sans UPDATE. Il n'existe pas de rubrique Personnalisation dans les Paramètres ; un ancrage `#secAccueil` existe dans Paramètres Station.

## 5. Architecture proposée pour les favoris (texte seulement)

Détail : `audit-partie-b.md` section 4. En résumé :
- Un favori est un identifiant `mod-*` dans une liste ordonnée ; filtrage par habilitation à la lecture (masqué, jamais supprimé) ; état vide « Personnalisez votre espace de travail. » avec « Configurer mes favoris ».
- Table propriétaire `preferences_utilisateur` (`employee_id` PK, `favoris jsonb`, `version`, `updated_at`), RLS propriétaire strict, sans lecture par manager ni créateur, `revoke` de `anon` et `public`, retour arrière par `drop table`. **Proposition seulement** : aucun fichier de migration n'est créé.
- Un seul module de lecture et d'écriture partagé par l'accueil bureau, l'accueil mobile et le menu latéral, avec cache local par utilisateur purgé à la déconnexion.
- Réordonnancement : glisser-déposer au bureau, boutons monter et descendre sur mobile et au clavier (patron existant dans Paramètres Station, ordre de jaugeage).

## 6. Besoins de migration ou de modification Supabase

| Besoin | Nature | Statut |
|---|---|---|
| Table `preferences_utilisateur` + RLS propriétaire | [DO] | proposition, arbitrage requis (question 3 de la partie B) |
| Aucune autre migration pour PULSE-02 à PULSE-04 | | sauf décision de normaliser les priorités |
| Éventuelle donnée de « reprise » (opération interrompue) | [DO] | hors périmètre, PULSE-05 après validation |

## 7. Risques de régression

Listes complètes : `audit-partie-a.md` section 7 (12 risques) et `audit-partie-b.md` section 8 (16 risques). Les plus importants :
1. Prise de poste et fils employés (`nexus-fil-*.js`, `nexus-menu-accueil.js`) : l'accueil Employé n'est pas touché ; les routes `NEXUS-App-v1.html` restent.
2. Les trois fils de sortie (`nexus-fil-debut-quart.js:18`, `nexus-fil-fin-quart.js:13`, `nexus-fil-caisse.js:24`) portent le libellé « Quitter et revenir à l'Accueil » : à traiter avec la bascule des libellés.
3. 60 pages chargent `nexus-desktop.js` : toute modification du menu latéral se répercute partout (tests `test_menu_bureau_survol_20261107.js`, `test_icones_modules_v2_20261107.js`, tests d'accueil).
4. Les gardes d'accès (`nexusRequireGestion`, `nexusRequireProfessional`, `data-role`) ne doivent pas être remplacées par les favoris.
5. Deux voix sur les statuts (section 3.1) : changer la voix change des valeurs visibles ; non-régression sur les valeurs affichées exigée.
6. Performance : environ 1,28 Mo de JavaScript non compressé (44 scripts) avant le script principal, au moins 20 lectures distinctes, `products` lue 3 fois, `station_config` 6 fois, `sites` 4 fois ; page masquée jusqu'à la plus lente des 10 lectures ou 8 s. **Mesure en conditions réelles non faite** (outil existant : `?diag=perf`) ; aucune valeur de temps n'est annoncée.

## 8. Maquettes haute fidélité (PULSE-01)

`maquette-pulse.html`, ouvrable depuis le dépôt (liens relatifs vers `nexus-entete.css` et `assets/`), sans réseau hors polices. Commandes : Jour et Nuit ; écrans Pulse, menu déployé, menu réduit, Paramètres Mes favoris, sans favoris ; états normal, chargement (squelettes de dimensions stables), données indisponibles ; formats 320, 375, 390, 430, 768, 1024, 1280 x 720, 1440 x 900, 1536 x 864, 1920 x 1080. Paramètres d'URL possibles : `?theme=jour&fmt=375x812&ecran=pulse&etat=normal`.
- Les mises en page changent selon la largeur du cadre (requêtes de conteneur), pas selon la fenêtre : mobile (barre inférieure Pulse, Cockpit, Tempo, Équipe, Menu ; état en grille 3 x 2 ; priorités avant les outils ; bouton de service au pouce), tablette (rail d'icônes), bureau (menu accordéon ou réduit avec infobulles, en-tête avec recherche ⌘ K, bandeau, six cartes, priorités à gauche et pilotage à droite, outils, reprise).
- Toutes les données sont illustratives et le disent en tête de page.
- Cadres pointillés : icônes à produire (recherche, notifications, Équipe, Menu, favoris) et fonctions à valider (notifications, reprise d'activité).
- Vérification : la mise en page n'a pas pu être contrôlée visuellement dans le navigateur intégré (il refuse les fichiers locaux) ; le rendu a été exécuté sur 270 combinaisons sans erreur de script. La recette visuelle et cognitive revient à Guardian.

### Identité typographique (arbitrage Pulse)
- Le titre « Pulse » est un `h1.nx-titre` dans `header.nx-entete.nx-entete--standard`, comme Brief (`NEXUS-Brief-v1.html:2467`, variante standard) ; Tempo utilise `.nx-entete--grand` (`NEXUS-Tempo-v2.html:261, 276`).
- Règles exactes, `nexus-entete.css:27-33, 65-67` : famille `var(--h-police-titre)` (Manrope 500, repli IBM Plex Sans), graisse 500, espacement des lettres -0,035 em, interligne 1,04, couleur `var(--h-texte)` ; taille 52 px par défaut, 40 px en `--standard`, 30 px en `--compact` ; 38, 32 et 26 px sous le point de rupture mobile. Surtitre `.nx-surtitre` (11 px, 600, 0,16 em, majuscules, `--h-cyan`), signature `.nx-signature` (15 px).
- Écart à noter : sur Brief, la variante `--direction` (`nexus-brief-zones.css:24`) surcharge le titre (56 px, graisse 700) pour la zone de direction ; Pulse suit la variante standard, pas cette surcharge.
- **Erratum (13/12/2026, constaté en codant PULSE-02)** : Brief ne porte pas la variante `--standard`. Son en-tête est `div.header.nx-entete.nx-entete--direction` (`NEXUS-Brief-v1.html:404`, titre `h1.nx-titre`, surchargé à 56 px et graisse 700 par `nexus-brief-zones.css`), Tempo porte `.nx-entete--grand` (52 px, graisse 500). La variante `--standard` (40 px, 32 px en mobile) existe dans la feuille partagée mais aucune page ne l'utilisait avant Pulse. Ce que les trois partagent : la classe de titre `.nx-titre` (Manrope 500, -0,035 em, interligne 1,04, jeton `--h-police-titre`). Pulse l'emploie dans la variante `--standard`, la seule dont la hauteur (148 px) tient la cible du plan (bandeau de 110 à 150 px) ; la variante `--grand` de Tempo ferait 52 px et porte une illustration. À confirmer par Guardian.
- La maquette n'ajoute aucune classe de titre, aucun logo, aucun pictogramme propre à Pulse.

## 9. Découpage définitif des lots et critères de recette

| Lot | Contenu | Prérequis | Recette |
|---|---|---|---|
| PULSE-00 | Audit (ce document) | | contre-audit Guardian |
| PULSE-01 | Maquettes | PULSE-00 | recette visuelle et cognitive Guardian, validation du gérant |
| PULSE-02 Socle | En-tête, bandeau (classes Brief et Tempo), cartes d'état, typographie, interactions ; libellé « Pulse » | décisions 3, 14, 16 | 375 x 812 et 1280 x 800 sans défilement pour l'essentiel ; Jour et Nuit ; aucun débordement horizontal ; valeurs identiques à Brief ; `test_charte_interface.js` ; mesure avant/après (`?diag=perf`) |
| PULSE-03 Navigation et favoris | Menu accordéon et réduit, barre inférieure, recherche ⌘ K, Mes favoris dans les Paramètres, migration `preferences_utilisateur` (sur Test seulement, Production sur GO distinct) | question 3 (table), référentiel unique des modules | favoris par utilisateur et multi-appareils ; masqués si habilitation retirée ; aucun favori en dur ; recherche : les 6 exemples du plan aboutissent ; épreuves RLS (propriétaire seul, `anon` fermé) |
| PULSE-04 Priorités | Module de présentation des priorités depuis les sources existantes, sans nouveau moteur | décisions 1, 2, 4 à 9 | chaque ligne cite son moteur ; aucune clôture depuis Pulse ; nombre de priorités limité avec accès à la liste complète |
| PULSE-05 Extensions | Accueil contextuel, notifications, reprise d'activité | validation fonctionnelle préalable | selon ce qui est validé |
| PULSE-06 Certification | Tests fonctionnels, responsive, habilitations, performance, non-régression | | Guardian |

Cible ergonomique du plan (80 % des opérations courantes sans parcourir le menu) : à mesurer sur des parcours représentatifs, pas à déclarer acquise.

## 10. Cohérence des états métier (section 10 du plan)

Diagnostic complet : `audit-partie-a.md` section 3, avec la source de chaque phrase.
- « Votre activité reste stable, sans point de vigilance identifié aujourd'hui. » : `syntheseEtatGlobal` (`NEXUS-App-v1.html:1802-1819`, appelée `:1948`). Elle ne regarde que Commerce, Marge et Opérations ; « Non évaluée » et « Données insuffisantes » y sont lus comme « rien à signaler », contrairement à la règle « ne pas assimiler une absence de données à un état normal ».
- « 3 sujets méritent votre attention. » : `candidatsConseiller.length` (`:2177`), `fusionnerEtSelectionner` plafonné à 3 sur Produits, Marge+ et signaux Advisor (`nexus-conseiller.js:1187-1212`). Le mot « sujets » implique au moins un signal Advisor (`:2178`).
- Les deux phrases ne partagent pas leurs entrées : elles coexistent par construction. L'incohérence vient de l'accueil, pas d'un moteur (deux points de moteur à documenter pour une correction séparée : `statutValeur` sans exigence de période mesurée, `calculerStatutOperations` moyenné sur tout l'historique) [AM].
- Les « sujets » sont de natures mélangées : action opérationnelle ou vigilance de dépendance (R4), opportunité (R3, Marge+), vigilance non confirmée (R2), signal Advisor (risque, vigilance ou action selon le message). Pulse les distingue (risque avéré, point de vigilance, opportunité, action opérationnelle, donnée indisponible, donnée obsolète) au lieu de les compter ensemble.
- Constat de Guardian à intégrer : le nombre d'écarts FDJ diffère entre la Situation du rapport (« 4 écarts non nuls ») et la piste 2 (« 3 écarts validés sur 7 jours ») ; deux moteurs, deux fenêtres, chaque phrase dit sa fenêtre. Pulse doit nommer la fenêtre ou la nature de chaque nombre FDJ.

## 11. Le libellé « Accueil » : où il apparaît, décision proposée

Tous les libellés visibles changent en « Pulse » pour Manager et Gérant ; aucun fichier ni aucune URL ne change (`NEXUS-App-v1.html` reste la route).

| Emplacement | Fichier et ligne | Décision proposée |
|---|---|---|
| Menu latéral bureau, titre | `nexus-desktop.js:236` « Accueil » ; `:229` title « Retour à l'accueil NEXUS » | « Pulse » ; title « Retour à Pulse » (manager et gérant) |
| Libellé d'icône | `nexus-icones.js:51` `mod-accueil` : « Accueil » | libellé accessible « Pulse », identifiant `mod-accueil` conservé (icône maison conservée) |
| Barre mobile | n'existe pas | créée avec « Pulse » |
| Sortie des fils employé | `nexus-fil-debut-quart.js:18`, `nexus-fil-fin-quart.js:13`, `nexus-fil-caisse.js:24` : « Quitter et revenir à l'Accueil » | **à ne pas changer sans arbitrage** : ces fils concernent l'Employé, dont l'accueil n'est pas touché |
| Menu ☰ employé | `nexus-menu-accueil.js` (« Accueil » de l'employé) | inchangé (zone Employé) |
| Documentation | `NEXUS-Documentation-v1.html:702` « Retour à l'accueil NEXUS → » | « Retour à Pulse » pour manager et gérant ; à arbitrer pour l'employé |
| FDJ Manager | `NEXUS-FDJ-Manager-v1.html:7119` « Retour à l'accueil FDJ Opérations », `:7180` « Retour à l'accueil » | `:7180` vers `NEXUS-App-v1.html` : « Retour à Pulse » ; `:7119` désigne l'accueil du module FDJ : inchangé |
| Pages légales et publiques | FAQ (`:409`, `:815`), API (`:241`, `:666`), CGU (`:109`, `:361`), vers `index.html` | inchangé : accueil du site public, pas l'accueil connecté |
| Cockpit | `NEXUS-Cockpit-v2.html:462, 592` : « L'accueil est le premier rayon de votre commerce » | inchangé : métaphore de la boutique |
| Vocabulaire et Conseiller | `nexus-vocabulaire.js` : aucune occurrence ; commentaires de `nexus-conseiller.js` seulement | aucun libellé visible |
| Aide, FAQ connectées | à relever page par page en PULSE-02 (les captures d'aide ne font pas partie de l'audit statique) | décision en PULSE-02 |
| Tests qui citent « Accueil » | nombreux (`test_accueil_dirigeant_v1_20261103.js`, `test_icones_modules_v2_20261107.js`, etc.) | à mettre à jour avec les libellés, sans toucher aux routes |

## 12. Arbitrages nécessitant une décision du Gérant

Les 32 questions détaillées sont dans `audit-partie-a.md` section 8 (1 à 16) et `audit-partie-b.md` « Questions pour le gérant » (1 à 16). Celles qui bloquent un lot :

**Avant PULSE-02**
1. Phrase de synthèse : disparition de « sans point de vigilance identifié » tant que des domaines ne sont pas mesurés, et par quoi la remplacer (A1).
2. Compteur « N sujets » : scinder par nature ou l'abandonner au profit de la liste des priorités ; plafond de trois (A2).
3. Voix unique des six domaines : reprendre les secteurs de Brief ou garder les statuts simples (A3).
4. Informations techniques (recalcul, génération, connexion) : emplacement et rôles ; remplacer l'heure de recalcul par la date réelle des dernières données (A14).
5. Cartes « Que voulez-vous faire ? » : supprimées ou intégrées à la recherche (A15, B14).
6. Photo : ouverte à d'autres sites ou réglage par site ; nom de station en dur (A13, A16).
7. Icônes à produire (B15) et famille de jetons à utiliser (B16).

**Avant PULSE-03**
8. Table `preferences_utilisateur` : validée ou non, rubrique dédiée ou section de Paramètres Station, limite de favoris, devenir de `station_config.raccourcis` (A12, B1 à B4).
9. Barre inférieure : cible de « Équipe », comportement de « Tempo » pour un site Essential, contenu de « Menu » (B5 à B7). Tempo est décrit dans le plan comme « objectifs et projections » alors que le produit le décrit comme « jours et périodes à renforcer » : lequel doit figurer (B6).
10. Référentiel unique : état attendu des écarts entre listes (Boîte de réception, Objectifs, Rayon, Centre d'Intelligence, Paye sans garde de forfait, Comptes clients) (B10).
11. Sélecteur de station : un manager ou gérant n'a qu'un site ; sélecteur pour le créateur seul, ou manager multi-sites (lot de données distinct) (B9).
12. Bascule mobile et bureau, thème, état du menu : par appareil ou par compte (B12, B13).

**Avant PULSE-04**
13. Sources des priorités : FDJ (alertes ou écarts), rappels (table ou calendrier local), Verify (2 contrôles par jour), missions, niveaux de priorité, règle de délégation (A4 à A9).

**Avant PULSE-05**
14. Sens de « Reprendre mon service » (aucun état d'interruption dans `shifts`) et périmètre de « Reprendre mon activité » (A10, A11).

## 13. Décisions du gérant du 13/12/2026 (relayées par Guardian, #409)

| Question | Décision |
|---|---|
| A3 voix unique | Les six états de Pulse reprennent les secteurs du Brief (`nexus-secteurs-moteur.js`, boussole pour Commerce, Marge et Équipe). Les recompositions de `construireAxes` disparaissent. Épreuve : pour les mêmes entrées, statut Pulse égal statut Brief. |
| A1 et A2 synthèse et compteur | La phrase ne dit « sans point de vigilance » que si tous les domaines sont mesurés et sains ; sinon elle cite les domaines non mesurés. Le compteur « N sujets » disparaît au profit de « Mes priorités », classée par nature : risques avérés, vigilance, actions, données indisponibles ou obsolètes. |
| Favoris | Table `preferences_utilisateur` validée (RLS propriétaire strict, `anon` et `public` révoqués, retour arrière par `drop`). `station_config.raccourcis` retiré : aucun import, départ à l'état vide « Configurer mes favoris ». La lecture de `raccourcis` est retirée du code ; la colonne reste en base jusqu'à un lot de nettoyage distinct. |
| Barre mobile | Pulse, Cockpit, Tempo, Équipe, Menu. « Équipe » mène au Planning (`NEXUS-Planning-v1.html`). « Tempo » est grisé avec la mention du forfait sur un site Essential, comme la Paye. |
| Sources des priorités | Rappels : table `rappels` (le calendrier codé en dur et le localStorage ne sont plus sources). Verify : quarts configurés de la station (la convention « 2 par jour » est retirée de la source de Pulse). FDJ (non tranché) : voix unique, écarts de caisse du secteur FDJ du Brief ; les alertes non vues restent dans le module FDJ. Missions (non tranché) : périmètre actuel du Brief, missions pas encore faites aujourd'hui. |
| Reprise d'activité (PULSE-05) | Seulement les opérations enregistrées comme inachevées (brouillon FDJ, inventaire en cours, tournée Dates courtes). Pas de « modules récents ». |
| E8 Paye | Réservée au forfait Professional : garde de page, registre `forfait:'professional'`. En navigation, tout module Professional reste visible, grisé et non navigable sur un site Essential, infobulle « Disponible avec le forfait Professional » au survol, même message en toast au toucher. Garde de page : PULSE-03a (a) ; rendu grisé du menu : (c) ; recherche : (b). |

Ordre de travail : 03a (a, b, c), puis PULSE-03b (table sur Test, Mes favoris dans les Paramètres, barre inférieure), puis PULSE-04 (six états, synthèse, priorités), puis PULSE-05. Fiche courte avant le code pour 03b et 04. La migration de 03b est appliquée sur Test d'abord ; Production sur le GO du gérant pour Pulse, après contrôle de Guardian.
