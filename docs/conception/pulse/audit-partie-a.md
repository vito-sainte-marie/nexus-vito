# HOME-00 : Audit en lecture seule, partie A (accueil Manager et Gérant actuel)

Dépôt : worktree /private/tmp/wt-home, branche claude/home-v2-audit, base origin/production, HEAD 30b5d43f.
Périmètre : code du dépôt uniquement. Aucune requête Supabase, aucune base consultée, aucune mesure en direct. Aucun fichier du dépôt modifié hors ce rapport.
Fichier audité : `NEXUS-App-v1.html` (4168 lignes, 297 501 octets), plus les scripts qu'il charge, `NEXUS-Home-Concept-v1.html` et `NEXUS-Centre-Intelligence-v1.html`.

Légende des qualifications (comme demandé en section 18 du plan) :

- [ER] existant réutilisable
- [PS] présentation seulement
- [EF] évolution fonctionnelle
- [MD] modification des données ou de leur persistance
- [AM] arbitrage métier

Remarque de lecture : tout nombre de lignes cité ci-dessous est celui du dépôt à HEAD. Les mentions « mesuré » ne désignent que des chiffres déjà écrits dans des commentaires du code par d'autres lots ; aucune mesure n'a été faite dans cet audit.

---

## 0. Constats de synthèse (à lire d'abord)

1. L'accueil Manager et Gérant actuel n'a pas « six cartes d'état » au sens du plan. Il a une carte « Votre entreprise aujourd'hui » (NEXUS-App-v1.html:913-927) qui porte une phrase de synthèse, six boutons d'axes (Carburants, Commerce, Marge, FDJ, Opérations, Équipe) qui ouvrent une mini-fiche, et un compteur « N sujets méritent votre attention ». Les six axes existent, mais comme des pastilles, pas comme des cartes.
2. Manager et Gérant empruntent exactement le même chemin de code (`estNiveauManager`, :3737). Aucune différence d'affichage n'a été trouvée sur l'accueil entre les deux. Une seule nuance de texte : `NexusCibleMarge.mentionSansCible(..., role)` (nexus-cible-marge.js:63-66), qui traite manager, gerant et « gérant » de la même façon.
3. Le principe « un seul calcul, une seule voix » est tenu à moitié. Les statuts Commerce, Marge et Équipe viennent bien de `nexus-boussole-moteur.js`, comme Brief. Mais les statuts Carburants, FDJ et Opérations de l'accueil sont composés dans l'accueil lui-même (`construireAxes`, :1856-1900) avec des règles plus pauvres que celles que Brief applique via `nexus-secteurs-moteur.js` (non chargé par l'accueil). Les deux écrans peuvent donc dire deux choses du même domaine (voir 2.3 et 3.5).
4. La coexistence « Votre activité reste stable, sans point de vigilance identifié aujourd'hui. » et « 3 sujets méritent votre attention. » vient de l'accueil (deux phrases calculées sur deux périmètres différents, dont l'une sur-affirme), pas d'un moteur défectueux. Détail en section 3.
5. Aucun chargement de l'accueil n'est mesuré dans le dépôt. Inventaire statique en section 5 : environ 1,28 Mo de JavaScript non compressé chargé avant le script principal, au moins 20 lectures réseau distinctes dans le chemin manager (plus des lectures paginées), et une page entièrement masquée tant que la plus lente des dix lectures de `initPosteManager` n'est pas revenue (ou 8 s).
6. L'accueil écrit en base dans trois cas : le formulaire de rappel des prix carburants (station_config.prix_carburants, :4020-4023), la clôture automatique de services obsolètes (nexus-auth.js:1075), et le journal de fraîcheur du secteur Carburants (journal_fraicheur_secteurs, via nexus-brief-donnees.js:271-300). À préserver ou à isoler dans la refonte, à arbitrer.
7. Il n'existe ni mécanisme de « modules récemment consultés », ni préférence utilisateur serveur pour les favoris. Les « raccourcis » actuels sont par station (station_config.raccourcis, maximum 4), pas par utilisateur. Hors périmètre strict de la partie A, signalé car il conditionne les sections 5.6 et 7 du plan.

---

## 1. Composants de l'accueil Manager et Gérant actuel

### 1.1 Structure générale

La page est un seul fichier HTML, `NEXUS-App-v1.html`, partagé par trois populations. Le contrôle d'affichage se fait par `data-role` (`manager`, `employe`, `createur`) révélé en JavaScript (:3884-3886, :3918-3920). Le script principal est stocké dans un `<script type="text/plain" id="nexus-script-principal">` (:1676-4165) puis injecté par `nexus-demarrer-principal.js` (925 octets) après tous les scripts différés.

Mobile/bureau : la vue bureau est une préférence locale (`localStorage 'nexus_vue_bureau'`, nexus-desktop.js:20-31) qui ajoute `body.nexus-desktop` et une barre latérale ; le bouton flottant « Vue bureau » est créé ligne 1011-1016 de nexus-desktop.js. Le basculement recharge la page. [ER pour la bascule ; PS pour son repositionnement]

### 1.2 Tableau des blocs

| # | Bloc | Fichier et lignes | Alimentation | Manager et Gérant | Employé | Qualification |
|---|---|---|---|---|---|---|
| 1 | En-tête : bouton ☰, mot NEXUS, logo, nom de station, logo du commerce | NEXUS-App-v1.html:843-861 (HTML) ; CSS .header :780 et suivantes ; nom lu par `chargerMarqueSite` :3929-3963 | sites(nom_entreprise, logo_url), libellé neutre « Ma station » par défaut, jamais le nom d'un autre site (:3933-3956) | identique | identique (en-tête commun) | [PS] |
| 2 | Rangée « Connecté » + « Décisions recalculées à HH:MM:SS » | :863-866 ; `afficherHeureRecalcul` :2107-2112 | « Connecté » est un libellé statique (aucune vérification de connexion). L'heure est `new Date()` de l'appareil à la fin de `initPosteManager` | affichée (le recalcul n'existe que pour le manager, commentaire :2105-2106) | « Connecté » seulement | [PS] pour le déplacement ; [EF] pour un vrai indicateur de fraîcheur |
| 3 | Texte promotionnel « Le Centre d'Intelligence NEXUS analyse votre commerce et hiérarchise vos priorités » + points animés | :867 (HTML), texte réécrit :3880-3882 ; déplacé sur la photo si bannière (`sloganSurPhoto` :3574-3580) | texte fixe selon le rôle | texte manager | texte « Le Coach NEXUS prépare votre journée... » (à ne pas toucher) | [PS] suppression demandée par le plan 5.2 |
| 4 | Ligne « Bonjour {nom} · Se déconnecter » | `#sessionInfo` :868 ; rempli :3842-3847 | employee.nom (innerHTML sans échappement) | présent | présent | [PS] ; la déconnexion existe aussi dans le menu ☰ (`menuLogout`, :2764-2765) |
| 5 | Menu ☰ de l'accueil | `#menuAccueilPanneau` :870 ; `monterMenuAccueil` :2747-2766 ; contenu nexus-menu-accueil.js:42-90 (Carburant, Inventaire, Mon travail, Caisse, Moi : Progression, Changer de poste, Se déconnecter) | faits fournis par l'accueil (:3908) | manager : entrées Réception, Jaugeage, Index, Inventaire, Missions, FDJ, Coach FDJ, Progression, Changer de poste | menu selon service du jour | [ER] ; [AM] sur le sort du doublon avec la barre latérale bureau |
| 6 | Bannières de consultation, forfait, rappel carburants | `#banniereConsultation` :871, `#banniereForfait` :876, `#banniereCarburants` :877 ; remplies :3849-3865, :3436-3469 et :3523-3540, :3966-4058 | consultation externe (créateur), paramètre d'URL `forfait_requis` / `brief_nexus_non_inclus`, station_config.prix_carburants | manager et gérant (rappel carburants : `estNiveauManager` :3967) | non | [ER] ; le rappel carburants est un formulaire d'écriture (voir 5.4) |
| 7 | Photo de station (bandeau) + date du jour | injectés dans `#prisePosteHote` par `renderPrisePoste` :3562-3658 (branche manager :3614-3635) ; `NexusBanniereStation.html` nexus-banniere-station.js:95-110 ; date `dateStationHtml` :3596-3602 ; CSS :449-495 (hauteur 140 px mobile, 220 px bureau, :450 et :484) | photo : seulement pour la liste explicite `SITES_BANNIERE_VITO = ['vito-sainte-marie']` (nexus-banniere-station.js:10, :30) ; webp 51 à 141 Ko selon la taille servie (assets/accueil, 800/1200/1600 px, jour et nuit) | présent, la photo seulement si site de la liste | `renderPrisePoste` suit une autre branche (:3641-3657) | [PS] ; liste de sites en dur : [AM] pour la généralisation |
| 8 | Bouton / carte de service opérationnel | même fonction :3614-3635 ; « Commencer mon service opérationnel » (lien vers NEXUS-Prise-De-Poste-v1.html, :3629-3631) ou carte « Service en cours, rôle · quart » avec lien « Changer de rôle / refaire ma prise de poste » (:3619-3627) | `nexusServiceCourant` (nexus-auth.js:963-974, 992-1086), voir section 6 | identique manager et gérant | l'employé a une branche propre, `NexusPriseDePoste.monter` (:3657) | [ER] ; libellés : voir 6 |
| 9 | Bloc « parcours » du manager en service pompiste ou caissière | `initParcoursManager` :2952-2991, `modeleParcoursManager` :2917-2950 | shifts, inventaire_quart_employes, carburant_index_releves, jaugeage | uniquement si service du jour en pompiste ou caissière | (autre implémentation, `initAccueilEmploye`) | [ER] |
| 10 | Lien « Ma progression » | `afficherMaProgressionManager` :3546-3553, appelé :3840 | aucun (lien seul) | affiché sous la carte de service, toujours | tuile propre à l'employé | [ER] |
| 11 | Carte « Votre entreprise aujourd'hui » : phrase de synthèse | HTML :913-927 ; `syntheseEtatGlobal` :1802-1819 ; `renderEntrepriseAujourdhui` :1941-1965 | boussole + constatTempo (section 3) | oui | non | [ER] avec correction de formulation : [EF] |
| 12 | Six axes (Carburants, Commerce, Marge, FDJ, Opérations, Équipe) et mini-fiche | `construireAxes` :1856-1900 ; `renderAxesEntreprise` :1908-1916 ; `renderFicheAxe` :1930-1939 ; emoji de statut :1824-1838 | section 2.1 | oui | non | [ER] pour les données ; [PS] pour la mise en cartes |
| 13 | Compteur « N sujets / décisions méritent votre attention » + lien « Voir mon Brief » | :919-922 ; texte :1961-1964 ; `nbDecisions` :2177 | `NexusConseiller.fusionnerEtSelectionner` | oui | non | [ER] ; trompeur tel quel, voir 3 |
| 14 | Cartes d'orientation « Que voulez-vous faire ? » (six cartes + « Vous ne savez pas où commencer ? ») | :938-975 ; liens `NEXUS-Documentation-v1.html?intention=...` ; commentaire de maintenance :927-937 | statique, aucune donnée | oui | non | [PS] ; redondance avec menu, raccourcis, recherche relevée par le plan section 1 |
| 15 | « Vos raccourcis » (grille de 4 cartes maximum) | :995-996 ; `renderOutilsGrid` :2072-2086 ; catalogue nexus-raccourcis-catalogue.js ; lecture `chargerRaccourcisHome` :2091-2098 | station_config.raccourcis (par station), repli RACCOURCIS_DEFAUT = Cockpit, Verify, Tempo, Produits (catalogue :54-55), MAX = 4 | oui | non | [ER] ; passage au favori par utilisateur : [MD] et [AM] |
| 16 | Recherche « Que cherchez-vous à faire ? » (en bas) | `#zoneRecherche` :1132-1143 ; `initRechercheNexus` :3470-3472, appel :4111 ; index nexus-recherche.js (PAGES_INDEX, 17 023 octets) | liste statique de pages avec rôle et forfait (déterministe) | oui, filtrée par forfait et rôle | oui (filtrage par rôle dans le module), zone masquée jusqu'au premier choix de poste (:1130-1131) | [ER] |
| 17 | « Explorer NEXUS » (accordéon des 7 groupes Piloter, Performer, Exécuter, Équipe, Administrer, Aide, créateur) | :1144-1146 (conteneur), groupes :1171-1604 ; déplacés dans `#plusZone` :3896-3900 ; repli par `initGroupes` :4120-4155 | HTML statique + verrous forfait/Brief (:3410-3469) | oui | non | [ER] ; repli tardif (voir 5.5) |
| 18 | Pied de page | `<footer>NEXUS · Vito Sainte-Marie Usine</footer>` :1616 ; estampille de génération ajoutée par nexus-build.js (stub commité 1 187 octets, remplacé au déploiement par outils/poser-build-id.js, `reglerEstampille` :298-330 qui réserve l'estampille au manager et au gérant) | libellé en dur du nom d'un site client | affiché pour tous, Vito en dur | idem | [PS] ; libellé de site en dur : défaut à corriger [AM] |
| 19 | Bloc Conseiller employé, progression de service, prochaine action, outils du quart | :1006-1100 | employé | masqué (:3885) | oui | à ne pas toucher |

Compléments :

- `NEXUS-Home-Concept-v1.html` (439 lignes) est une maquette statique : aucun `nexusClient`, aucune donnée réelle (en-tête de fichier). Elle n'est pas servie par un chemin fonctionnel (seule mention : liste de pages dans nexus-auth.js:327). Réutilisable comme référence graphique seulement. `NEXUS-Refonte-Accueil-Note-Conception.md` (24/07/2026) décrit une architecture en quatre niveaux jamais mise en production telle quelle.
- `NEXUS-Centre-Intelligence-v1.html` (1101 lignes) est un module distinct : advisor_messages, advisor_message_evidence, journal_decisions, recommandations_validees, products, audits_caisse, caisse_sante_historique, rpc calculer_caisse_sante. L'accueil n'en dépend que par advisor_messages (voir 2.4).

### 1.3 Différences Manager, Gérant, Employé, Créateur

| Sujet | Manager | Gérant | Employé | Créateur |
|---|---|---|---|---|
| Chemin d'accueil | `estNiveauManager` vrai (:3737) | identique | `initAccueilEmploye` (:2993) | identique manager, plus `data-role="createur"` (:3918-3920) |
| Garde des écrans de gestion | `nexusEstManager` (nexus-auth.js:421-423) | identique | refusé | selon l'écran |
| Dates courtes (poste du jour) | menu inchangé | menu inchangé | `datesCourtesApplicable` (:3167-3168) | oui |
| Consultation externe | non | non | non | oui, bandeau ambre (:3849-3865), pas de proposition de service (:3609) |
| Pointage requis | `chargerPointageRequisManager` (:2213-2216), défaut faux | idem | `pointage_actif` | idem |

Conclusion : aucune différence Manager/Gérant détectée sur l'accueil. La délégation Manager/Gérant évoquée au plan 5.4 n'existe pas dans le code de l'accueil ; elle devra être cherchée module par module (non fait dans cette partie). [AM] à confirmer par le gérant : y a-t-il une règle de délégation à respecter dans les priorités ?

### 1.4 Éléments communs à ne pas toucher (zone Employé)

À ne pas modifier dans le chantier, sauf dépendance explicitement validée : `#conseillerEmployeWrap` (:1006-1100), `#accueilPisteHote` (:1007), `nexus-accueil-piste.js`, `nexus-prise-de-poste.js` (branche employé de `renderPrisePoste`, :3637-3657), les fonctions `initAccueilEmploye`, `determinerProchaineActionEmploye`, `calculerProgressionService`, `choisirTuilesOutilsQuart`, et la logique `body.accueil-piste`. Dépendances partagées avec le manager : `#prisePosteHote`, `#zoneRecherche`, l'en-tête, `body.accueil-attente`. Toute refonte du bandeau devra donc isoler la branche manager de `renderPrisePoste` (:3614-3635) sans toucher la branche employé.

---

## 2. Sources des cartes d'état et des priorités

### 2.1 Les six axes : moteur source exact

Chargement : `initPosteManager` (NEXUS-App-v1.html:2114-2203), dix lectures lancées ensemble par `Promise.all` (:2122-2144).

| Axe | Statut calculé par | Donnée / détail | Tables ou RPC lues | Recalcul par l'accueil ? | Qualification |
|---|---|---|---|---|---|
| Carburants | `NexusCarburantMoteur.statutGlobalControle(parCarburant)` (nexus-carburant-moteur.js:299-303) puis `texteControleJour` (:308), appelés par `NexusAppDonnees.chargerStatutCarburantsHome` (nexus-app-donnees.js:148-159), qui délègue à `NexusBriefDonnees.chargerCarburantsBriefAvecFallback` (nexus-brief-donnees.js:331) | Statut de maîtrise du contrôle jaugeage/ventes uniquement. Libellés possibles : Sous contrôle, À surveiller, À corriger, Référence certifiée, Données insuffisantes | cuves, prix, livraisons par carburant, historique de relevés sur 14 jours, contrôles en plage, ventes de la période, journal_fraicheur_secteurs (lecture et écriture best-effort) | Non pour la donnée. Oui pour le statut d'axe : Brief n'utilise pas `statutGlobalControle` seul mais `construireSecteurCarburants` + `statutMetier` (nexus-secteurs-moteur.js:202-292), qui ajoute la performance (volumes sur 7 jours) et les états « À relancer », « À confirmer », « À actualiser » | [ER] pour la donnée ; [EF] pour aligner le statut sur le secteur de Brief |
| Commerce | `NexusBoussoleMoteur.statutCommerce(facteurs)` (nexus-boussole-moteur.js:38-43) : seuil plus ou moins 5 % d'évolution du CA | `facteurs.evolutionReelle` issu de `NexusIndice.calculerFacteurs` (appelé nexus-app-donnees.js:56) | products (toutes pages), produits_appel, produits_nature_reference, rpc `resultats_lire_courant` (nexus-marge-officielle.js:99) | Non. Même fonction que Brief | [ER] |
| Marge | `NexusBoussoleMoteur.statutValeur(facteurs, margePlusResultat)` (:44-50) | « Non évaluée » si pas de cible valide (facteurs.cibleMarge nul), « À surveiller » si des écarts Marge+ existent, sinon « Sous contrôle ». Détail : marge réelle, nombre d'écarts, mention sans cible | products (2e lecture dédiée par `chargerMargePlusHome`, nexus-app-donnees.js:174-209), marge_exceptions, journal_decisions (rule R5-MARGE-ECART), produits_appel | Non pour le statut. Mais `chargerMargePlusHome` est une copie divergente de `NexusBriefDonnees.chargerMargePlus`, documentée comme telle (nexus-app-donnees.js:21-33, champ `contexte` en plus) | [ER] ; l'écart de copie est une dette documentée : [AM] |
| FDJ | Construit dans l'accueil, :1860 : `alertesFdjNonVues == null ? 'Données insuffisantes' : (> 0 ? 'À surveiller' : 'Sous contrôle')` | Compteur d'alertes FDJ non vues (fdj_alertes, vue = faux, resolue_automatiquement = faux) : `chargerAlertesFdjNonVuesHome` (nexus-app-donnees.js:164-169) | fdj_alertes (count head) ; la même requête est refaite par nexus-desktop.js:541-559 en vue bureau | Oui : le statut d'axe est une règle locale à l'accueil. Ce n'est pas le statut FDJ de Brief (CA 7 jours + écarts de caisse FDJ non nuls, `construireSecteurFdj`, nexus-secteurs-moteur.js:504-571, via `statutMetier`) | Risque de deux voix : [EF] |
| Opérations | `NexusConseillerDonnees.calculerStatutOperations(moyenne, nbJours)` (nexus-conseiller-donnees.js:201-204) : Stable si moyenne d'écart de caisse par jour exploitable inférieure ou égale à 15 EUR (`SEUIL_ECART_OPERATIONS_EUR`, nexus-boussole-moteur.js:32), sinon À surveiller, Données insuffisantes si aucun jour | Moyenne par jour exploitable sur tout l'historique exploitable (nexus-tempo.js:1352-1355, écart d'un quart = piste + boutique en valeur absolue, `NexusEcartsMoteur`). Le texte ajoute « N contrôles caisse en attente aujourd'hui » (:1890) | audits_caisse (tout l'historique, pagination séquentielle, nexus-conseiller-donnees.js:212-214) + products (3e lecture, :215), audits_caisse du jour (contrôles restants) | Statut d'axe composé dans l'accueil à partir de deux sources. Brief utilise `construireSecteurOperations` (nexus-secteurs-moteur.js:581 et suivantes) qui agrège aussi les écarts critiques, les alertes inventaire et les contrôles Verify | Risque de deux voix : [EF] ; la pastille d'Opérations est neutre pour « Stable » (la table d'emoji la rend grise, :1825), alors que le texte peut dire « 2 contrôles en attente » |
| Équipe | `NexusBoussoleMoteur.statutEquipe` (:54-56) : renvoie toujours « Non noté » (décision du gérant du 27/11/2026) | Texte : ponctualité sur N pointages (30 jours glissants), `NexusPonctualite` (nexus-ponctualite.js) via `chargerDomainesRadarHome` (nexus-app-donnees.js:74-109) | pointages (30 jours), mission_completions (toutes lignes du site, sans filtre de date, :83) | Non pour le statut. La requête mission_completions charge tout l'historique pour calculer un `devScore` que l'accueil ne consomme pas (seuls `equipeScore`, `totalPointages` servent) | [ER] ; lecture inutile à supprimer : [PS] ou [EF] technique |

Remarque transversale : la table d'emoji de statut (:1824-1838) et la table de couleurs de la fiche (:1918-1923) ne connaissent pas « À confirmer », « À relancer », « À actualiser », « Maîtrise non mesurée », « Stable » (gris), « Non noté ». Un statut inconnu retombe sur une pastille grise. Si le statut des axes est un jour aligné sur Brief, ces tables devront être étendues. [PS]

### 2.2 Phrase de synthèse et compteur

| Élément | Source exacte | Qualification |
|---|---|---|
| Phrase de synthèse | `syntheseEtatGlobal` (:1802-1819), entrées : statut Commerce, statut Marge (`statutValeur`), statut Opérations ; le 4e paramètre (stock) est toujours nul (:1948) | [ER] avec reformulation : [EF] |
| Compteur « N sujets » | `candidatsConseiller.length` (:2177), voir 3.3 | [ER] |

### 2.3 Les « décisions », priorités et recommandations affichées

| Ce qui est affiché | Moteur source | Table ou vue | Recalcul local ? |
|---|---|---|---|
| Sélection du Conseiller (3 au plus), jamais affichée en détail sur l'accueil ; seul le nombre l'est | `NexusConseiller.fusionnerEtSelectionner` (nexus-conseiller.js:1187-1212) avec trois files : produits (`calculerCandidatsProduits` :315-440 puis `normaliserProduit` :734-781), Marge+ (`normaliserMarge` :789-804, alimenté par `chargerMargePlusHome`), signaux Advisor (`normaliserAdvisor` :874-889, `chargerMessagesAdvisor` nexus-conseiller-donnees.js:231-245) | products, produits_appel, marge_exceptions, journal_decisions, advisor_messages (+ advisor_rules) | Non. Le tri et la rotation à graine du jour sont dans le moteur |
| Détail « N contrôles caisse en attente aujourd'hui » et description du raccourci Verify (« N contrôles à effectuer » / « Audits du jour à jour ») | `NexusConseillerDonnees.chargerControlesVerifyRestants` (nexus-conseiller-donnees.js:272-290) : `Math.max(0, 2 - quartsValides.size)` sur audits_caisse du jour, classification `NexusVerifyMoteur.statutValidationQuart` (nexus-verify-moteur.js) | audits_caisse (date du jour de la station) | Le « 2 » est une convention codée en dur (deux quarts par jour) : risque contraire au principe de la section 11 du plan (« pas d'horaires universels en dur ») : [AM] |
| Description et tri du raccourci Cockpit (« N priorités », « N à surveiller », « Meilleure opportunité : +X EUR ») | comptages locaux `NexusEtatsConseiller.est(c.etat, 'agir' / 'surveiller' / 'opportunite')` sur `candidatsDisponibles` (:2193-2196) | idem produits | Comptage local du résultat du moteur : acceptable, mais ce chiffre ne couvre que les candidats Produits, pas le Cockpit complet (le Cockpit fusionne aussi caisse, stock, rappels, voir 4). Un utilisateur peut donc lire « Cockpit : 2 priorités » ici et en voir plus dans le Cockpit : deux voix potentielles [EF] |
| Description et tri du raccourci Produits (« N priorités produit aujourd'hui ») | `nbPriorites` : même comptage (:2200) | produits | idem |
| Description du raccourci Tempo | `NexusTempo.calculerConstatTempo` (nexus-tempo.js, constat en litres), `descriptionTempoHome` (:1971-1976) | audits_caisse + products (via `chargerConstatTempo`) | Non, mais décision G8 : constat, jamais urgence (:2056) |
| Ordre des raccourcis par urgence du jour | `urgenceRaccourci` (:2046-2058), `trierParUrgenceDuJour` (:2059-2064) | signaux ci-dessus | Règle d'ordre locale : Verify 2 si contrôle > 0, Carburants 3 si À corriger ou 2 si À surveiller, FDJ 2 si alerte non vue, Produits 1 si priorité. Composition propre à l'accueil. [AM] : est-ce une règle métier de priorité ? |
| Rappels : badge « Urgent » dans le menu | `compterRappelsUrgents` (:1720-1730) | lit un calendrier fournisseurs codé en dur dans la page (CAL_FOURNISSEURS :1684-1717, 26 dates jusqu'au 05/02/2027), `localStorage 'nexus_rappels_manuels'` (par appareil), et IMPORT_DECENIUM_RAPPEL | Recalcul local et source locale à l'appareil. Cockpit et Brief lisent la table `rappels` (nexus-conseiller-donnees.js:182-189) : deux voix sur les rappels : à traiter en priorité [EF] [MD] |
| Rappel système d'import Decenium | rpc `import_cadence_etat` (:4097), la même est lue par NEXUS-Produits-v1.html:526 et NEXUS-Parametres-Station-v1.html:3275 ; migration 20261129160000_import_cadence.sql | RPC serveur | Non (mise en forme du texte seulement :4101-4104) |
| Rappel mensuel des prix carburants | lecture station_config.prix_carburants, comparaison au mois courant (:4038-4051) | station_config | Mois calculé en UTC (`new Date().toISOString().slice(0, 7)`, :4040) alors que le reste de l'application date en fuseau de station : défaut de datation [EF] |

### 2.4 Types d'information du plan (section 5.4) : moteur légitime ou non

| Type de priorité du plan | Moteur légitime identifié ? | Candidats (fichier, fonction) | Déjà branché sur l'accueil ? | Qualification |
|---|---|---|---|---|
| Contrôles Verify restants | Oui, avec réserve | `NexusConseillerDonnees.chargerControlesVerifyRestants` (nexus-conseiller-donnees.js:272), classification `NexusVerifyMoteur.statutValidationQuart` (nexus-verify-moteur.js) ; partagé avec Brief (nexus-brief-donnees.js:~825-828) | Oui (compteur) | [ER] ; la convention « 2 quarts par jour » est à arbitrer [AM] ; échéance et priorité n'existent pas dans ce compteur [EF] |
| Écarts FDJ à examiner | Partiellement. Deux notions distinctes : (a) alertes FDJ non vues (stock initial corrigé par un employé), (b) écarts de caisse FDJ non nuls et risques de stock | (a) fdj_alertes (accueil, nexus-desktop.js:548) ; (b) `NexusFdjMoteur.calculerCandidatsFdj` (nexus-fdj-moteur.js:~280-300) via `NexusBriefDonnees.chargerCandidatsFdj` (nexus-brief-donnees.js:~500-640), normalisé par `NexusConseiller.normaliserFdj` (nexus-conseiller.js:1056) ; page NEXUS-FDJ-Analyse-v1.html (Conseiller de la page, :1240, :1306) ; Coach FDJ : `NexusCoachFdj.calculerCandidatsCoachEquipe` (nexus-coach-fdj-moteur.js, normaliserCoach :1085) | (a) seulement | [ER] pour (a) et (b) ; mais utiliser (a) seul sous le titre « écarts FDJ » serait impropre : [AM] sur le libellé |
| Tournées Dates courtes à certifier | Oui, côté serveur | rpc `dates_courtes_suivi_controles` (NEXUS-Dates-Courtes-v1.html:450 et suivantes, lignes 495-497 : champs `tournees` et `a_certifier_total`), états `TERMINEE_A_CERTIFIER` et `CORRECTION_DEMANDEE` (:452-458) | Non | [ER] pour la RPC. La page recalcule seule la fenêtre de dates (`plageSv`, :460-463, avec la timezone Martinique codée en dur, `jourMq` :459) : à ne pas copier dans l'accueil, le jour de la station existe (`nexusAujourdhuiStation`) [EF] |
| Contrôles inventaire en attente | Oui | alertes : `NexusBriefDonnees.chargerAlertesInventaireOuvertes` et `...CritiquesOuvertes` (nexus-brief-donnees.js:793-815, statuts ouverte et controle_manager_requis), table inventaire_alertes ; écran NEXUS-Inventaire-Manager-v1.html (inventaire_alertes, inventaire_comptages, inventaire_corrections, inventaire_modes_controle) ; moteurs nexus-inventaire-moteur.js, nexus-inventaire-manager-donnees.js, nexus-inventaire-plan-donnees.js | Non (les chargeurs d'alertes d'inventaire de l'accueil ont été supprimés le 10/08/2026, commentaire :977-993) | [ER] pour les alertes. « Comptages manquants » : aucun compteur partagé identifié ; à vérifier dans nexus-inventaire-manager-donnees.js (non lu en détail) |
| Missions non réalisées | Oui, côté Brief | `NexusBriefDonnees.chargerMissionsRestantes` (nexus-brief-donnees.js:820 et suivantes : mission_catalog actives non ponctuelles moins les mission_completions du jour) ; missions assignées : table mission_assignments (NEXUS-Missions-v1.html:991-1010, NEXUS-Assignations-v1.html) | Non (chargeur supprimé de l'accueil le 10/08/2026) | [ER] ; la notion « non réalisée » se limite à « pas encore faites aujourd'hui », pas à « en retard » : [AM] |
| Décisions nécessitant une validation | Oui | candidats `candidatsDisponibles` = candidats Produits moins ceux déjà dans journal_decisions (:2147), Marge+ (R5), signaux advisor (non validables, `validable: false`, nexus-conseiller.js:884) ; pages Cockpit et Brief pour la validation | Oui, uniquement le nombre | [ER] ; la validation est volontairement retirée de l'accueil depuis le 10/08/2026 (:1767-1785). Le plan 5.4 interdit de clore artificiellement depuis l'accueil : cohérent |
| Imports nécessitant une intervention | Oui | rpc `import_cadence_etat` (statuts a_faire, en_retard, jamais, :4098-4099) | Oui (badge du menu Rappels et bouton Explorer, :4075-4079) | [ER] |
| Rappels (non listé au plan, mais le menu actuel en porte) | Oui, mais deux sources | table `rappels` via `NexusConseillerDonnees.chargerCandidatsRappels` (nexus-conseiller-donnees.js:182-189) et `NexusConseiller.normaliserRappel` (nexus-conseiller.js:1013) ; paramétrage NEXUS-Parametres-Rappels-v1.html (localStorage 'nexus_rappels_manuels', :404-405) | Non pour la table ; oui pour la source locale | Voir 2.3 |
| Caisse : écarts à traiter | Oui | vue v_caisse_ecart_a_traiter via `chargerCandidatsCaisse` (nexus-conseiller-donnees.js:125-129), `normaliserCaissePersonne` (nexus-conseiller.js:910) | Non | [ER] ; hors liste du plan mais présent dans Cockpit et Brief |
| Stock par rayon | Oui | `chargerCandidatsStock` (nexus-conseiller-donnees.js:164-178), `normaliserStockRayon` | Non | [ER] |
| Commande carburant | Oui | `NexusBriefDonnees.chargerCandidatCommandeCarburant` (nexus-brief-donnees.js:~699), `normaliserCommandeCarburant` | Non | [ER] |

Conclusion de 2.4 : aucun type du plan n'est dépourvu de source, mais aucun n'est exposé aujourd'hui comme « liste de priorités avec domaine, action, priorité, échéance et lien direct ». La seule fusion existante est `fusionnerEtSelectionner` (Cockpit et Brief), qui sélectionne trois éléments et ne porte ni échéance ni lien direct systématique. Pour les champs « niveau de priorité existant » (`rang`, `urgence`, `nature`) le contrat normalisé du Conseiller est réutilisable (nexus-conseiller.js:719-770 pour `urgence` et `nature`, `cible` pour le lien). Une liste « Mes priorités » complète exigerait d'étendre ce contrat à Verify, Dates courtes, Inventaire et Missions, ce qui est une évolution fonctionnelle [EF] et non une présentation.

Les candidats cités par le sujet comme sources possibles :

- Radar du Manager (NEXUS-Radar-Manager-v1.html) : ne convient pas. Il calcule huit scores de « domaines » dans la page même (résultats, développement, équipe nulle, cinq domaines sans donnée, :226-246) et ne porte aucune liste d'actions. Il recalcule aussi l'indice marge (`calculerFacteursIndice` :165-181) et le développement (`calculerDeveloppement` :205-225). Source de signaux : non. Dépendance de l'accueil : aucune autre que le lien de menu (:1235) et la liste de recherche.
- Assignations (NEXUS-Assignations-v1.html) : mission_assignments, mission_catalog, employees. Utile pour « missions assignées non réalisées » mais pas de moteur partagé : lecture directe dans la page.
- Rappels : voir plus haut.
- Missions : `chargerMissionsRestantes` et mission_assignments.
- Journal (NEXUS-Journal-v1.html) : lit employees, mission_completions, journal_decisions, pointages, audits_caisse, rappels pour afficher ce qui a été fait. C'est de l'historique : ne convient pas pour des priorités, sauf pour « décisions validées ».

---

## 3. Section 10 du plan : diagnostic de la coexistence des deux phrases

### 3.1 Phrase A : « Votre activité reste stable, sans point de vigilance identifié aujourd'hui. »

- Fichier et fonction : NEXUS-App-v1.html, `syntheseEtatGlobal` :1802-1819 ; appelée par `renderEntrepriseAujourdhui` :1948 (`syntheseEl.textContent = syntheseEtatGlobal(statutCommerceVal, statutValeurVal, statutOperationsVal, null)`) ; affichée dans `#entrepriseSynthese` (:915).
- Chaîne de construction : le début « Votre activité reste stable » est choisi quand `statutCommerce === 'Stable'` (:1810) ; la fin « sans point de vigilance identifié aujourd'hui » (:1815) est produite quand le tableau `concerns` est vide.
- `concerns` n'est rempli que dans trois cas (:1803-1806) : `statutValeur === 'À surveiller'`, `statutOperations === 'À surveiller'`, `statutStock === 'À surveiller'`. Le quatrième paramètre est toujours `null` (:1948), donc le stock n'est jamais examiné.
- Données qui produisent « Stable » : `NexusBoussoleMoteur.statutCommerce` (nexus-boussole-moteur.js:38-43) : évolution réelle du CA comprise entre moins 5 % et plus 5 %, mesurée par `NexusIndice.calculerFacteurs` (appelé nexus-app-donnees.js:56) sur la paire de périodes comparables, avec la marge officielle `NexusMargeOfficielle.charger` (:55).
- Données qui laissent `concerns` vide :
  - Marge : `statutValeur` rend « À surveiller » seulement si `margePlusResultat.nbEcarts > 0` ; il rend « Non évaluée » sans cible de marge valide (nexus-boussole-moteur.js:44-50), et « Données insuffisantes » sans marge réelle. Ces deux états ne déclenchent aucune vigilance.
  - Opérations : `calculerStatutOperations` (nexus-conseiller-donnees.js:201-204) rend « Stable » si la moyenne d'écart de caisse par jour exploitable est inférieure ou égale à 15 EUR, « Données insuffisantes » sans jour exploitable. Seul « À surveiller » déclenche la vigilance.
- Ce que cette phrase n'examine pas : Carburants (donc un axe « À corriger » n'altère pas la phrase), FDJ (alertes non vues), Équipe, contrôles Verify en attente, rappels, alertes inventaire, écarts de caisse critiques, signaux advisor, candidats produits, stock.
- Conséquence : la phrase peut afficher « sans point de vigilance » alors que la marge n'est pas évaluée ou que les données sont insuffisantes. C'est contraire à la règle du plan section 10 : « Ne pas assimiler une absence de données à un état normal ». [EF] correction de formulation et de logique de la phrase ; [AM] sur la formule retenue.

### 3.2 Phrase B : « 3 sujets méritent votre attention. »

- Fichier et fonction : NEXUS-App-v1.html, `renderEntrepriseAujourdhui` :1953-1964 ; `nbDecisions: candidatsConseiller.length` (:2177) ; mot « sujet » si `contientSignalGenerique` (:2178 : `candidatsConseiller.some(c => c.moteur === 'advisor')`), « décision » sinon ; affichée dans `#entrepriseDecisions` (:919).
- `candidatsConseiller` = `NexusConseiller.fusionnerEtSelectionner([candidatsDisponibles, [candidatMarge], candidatsAdvisor], { site, n: 3, jour })` (:2166-2169). Le plafond n vaut 3 : le nombre affiché ne peut jamais dépasser 3. « 3 sujets » signifie donc au moins 3 candidats disponibles, pas exactement 3.
- Règle de sélection (nexus-conseiller.js:1187-1212) : une file par moteur, triée par rang puis rotation à graine (site, jour), un seul candidat par moteur et par tour. Avec les trois moteurs actifs (produits, marge, advisor), on obtient un candidat par moteur.
- Déduction (à confirmer par une lecture de données, qui n'a pas été faite) : le mot « sujets » n'est employé que s'il y a au moins un signal advisor dans la sélection (:1961). « 3 sujets » correspond donc très probablement à : un candidat Produits, un écart Marge+ (R5-MARGE-ECART), un signal advisor_messages (Qualité ou Caisse).

### 3.3 Pourquoi les deux phrases coexistent

1. Elles ne partagent pas leurs entrées. A repose sur trois statuts (Commerce, Marge, Opérations). B repose sur trois moteurs de recommandations (Produits, Marge+, Advisor).
2. Marge entre dans les deux avec des sens différents : A teste `nbEcarts > 0` (donne « À surveiller » donc une vigilance), mais seulement si une cible de marge existe. Sans cible (« Non évaluée »), A ne voit rien, alors que B peut quand même proposer un écart Marge+ (R5) calculé sans cible (`chargerMargePlusHome` n'utilise pas la cible).
3. B compte des candidats de nature hétérogène (voir 3.4) ; A ne reconnaît que des vigilances d'état.
4. A ignore volontairement le stock, les contrôles Verify, Carburants et FDJ.
5. Le plafond à 3 fait que B est presque toujours positif dès que trois moteurs ont un candidat ; l'absence de « 0 sujet » ne prouve rien de plus qu'une disponibilité de candidats.

### 3.4 Classement des « sujets » selon les distinctions de la section 10

| Candidat possible dans les 3 sujets | Nature réelle d'après le moteur | Catégorie de la section 10 | Source |
|---|---|---|---|
| Produit R4-RENFORT-A (« À AGIR ») | Une référence pèse 15 % ou plus du CA de son rayon (nexus-conseiller.js:197, :335-355) ; texte : « vous sécurisez environ X EUR de CA déjà généré » ; urgence « Maintenant » (:759-760) | Action opérationnelle ou point de vigilance de dépendance. Pas un risque avéré, bien que l'étiquette dise « À AGIR » | `normaliserProduit` |
| Produit R3-HAUSSE (« OPPORTUNITÉ ») | Hausse des ventes moyennes par jour de 20 % ou plus (SEUIL_HAUSSE :198) ; urgence « Cette semaine » | Opportunité commerciale | idem |
| Produit R2-BAISSE (« À SURVEILLER ») | Baisse de 30 % ou plus (SEUIL_BAISSE :199), non vérifiée (« aucune conclusion tant que le stock n'est pas confirmé », :371-372) ; prudence saisonnière (:754-757) | Point de vigilance non confirmé (pas un risque avéré) | idem |
| Marge+ R5-MARGE-ECART (« RECOMMANDATION ») | Écart de marge d'un article contre la médiane de son groupe comparable ; « hypothèse, pas une garantie » (nexus-app-donnees.js:204) | Opportunité commerciale (gain potentiel) | `normaliserMarge` |
| Signal advisor (« SIGNAL ») | Texte libre du Centre d'Intelligence, rang selon priority (critique, haute, a_surveiller...) (nexus-conseiller.js:696, :877) ; non validable ; destination Verify ou Missions selon le domaine (:869) | Peut être un risque avéré (priorité critique), un point de vigilance, ou une action opérationnelle, selon le message ; le moteur d'accueil ne les distingue pas à l'affichage | `normaliserAdvisor` |
| Donnée indisponible | Si `calculerCandidatsHome` ne lit aucune ligne products, `candidats` est vide (nexus-app-donnees.js:57) : l'accueil dit alors « Rien ne nécessite votre attention immédiate aujourd'hui » (:1964) | Une absence de données devient « rien à signaler » : contraire au plan section 10 | accueil |
| Donnée obsolète | Les candidats Produits viennent de la dernière paire de périodes importées, quelle que soit leur ancienneté. `NexusPeriodes.tendanceArticle` exige une paire fraîche de 21 jours pour R2 et R3 (nexus-conseiller.js:418-423), mais R4 est évalué sur la période affichée sans contrôle d'âge | Obsolescence non signalée par l'accueil | moteur et accueil |

### 3.5 L'incohérence vient-elle de l'accueil ou d'un moteur ?

- Principalement de l'accueil : composition de deux phrases sur deux périmètres, formulation affirmative (« sans point de vigilance identifié ») pour un périmètre de trois statuts, et mélange sous un seul compteur de natures différentes. Les moteurs eux-mêmes (boussole, conseiller) se comportent comme documenté.
- Deux points de moteur à documenter pour correction séparée (plan section 10, dernier alinéa) : (a) `statutValeur` rend « Sous contrôle » dès qu'une cible existe et qu'il n'y a aucun écart Marge+, sans exiger que la marge ait été mesurée sur une période suffisante ; (b) `calculerStatutOperations` moyenne les écarts de caisse sur tout l'historique exploitable (nexus-tempo.js:1352-1355) : un mauvais passé récent peut être dilué, un bon passé masque une dérive récente. Ces deux points sont des choix de calcul à arbitrer [AM], pas des défauts prouvés.
- Divergence avec Brief : l'accueil affiche pour Carburants, FDJ et Opérations des statuts différents de ceux du secteur correspondant dans Brief (voir 2.1). Un utilisateur peut donc voir, par exemple, « FDJ sous contrôle » sur l'accueil alors que Brief calcule un statut FDJ à partir des écarts de caisse FDJ. C'est une incohérence de deux voix créée par l'accueil [EF]. À vérifier sur données par la partie suivante de l'audit ; non testable en lecture seule du dépôt.

---

## 4. Dépendances avec Cockpit, Brief, Radar du Manager, Journal, Assignations, Rappels

| Module | Nature de la dépendance dans l'accueil | Détail et lignes | Risque pour la refonte |
|---|---|---|---|
| Brief NEXUS | Lien et verrou ; moteur de données partagé | Liens :923 et :971 et :1174 (`data-brief-nexus`, verrouillés par `verrouillerNavBriefNexus` :3430-3469 si `sites.brief_nexus_inclus` est faux). Code partagé : `NexusBoussoleMoteur`, `NexusBriefDonnees.chargerCarburantsBriefAvecFallback` (appelé par nexus-app-donnees.js:154), `nexus-brief-donnees.js` (54 199 octets) chargé uniquement pour cette fonction (commentaire :1657-1661). Le commentaire :1767-1785 pose « Brief devient la vérité du diagnostic dirigeant » | Ne pas reproduire les tableaux de Brief ; unifier les statuts d'axes si les cartes d'état sont affichées côté accueil |
| Cockpit | Raccourci par défaut ; description et tri du raccourci Cockpit calculés par l'accueil ; code partagé | `NEXUS-Cockpit-v2.html` dans RACCOURCIS_DEFAUT (catalogue :54), `descriptionCockpitHome` (:1989-1998), moteur `NexusConseiller` partagé ; groupe Piloter :1195 | Le chiffre « N priorités » du raccourci Cockpit est un comptage restreint aux produits, pas la vue du Cockpit |
| Radar du Manager | Entrée de menu et de recherche uniquement | :1235 ; PAGES_INDEX. Aucune donnée partagée avec l'accueil. L'accueil reprend seulement des formules d'équipe « façon Radar » (nexus-app-donnees.js:70-73) | Aucun à ce stade ; ne pas en faire une source de priorités (voir 2.4) |
| Journal | Filtre de décisions déjà validées et entrée de menu | `chargerValideesHome` lit journal_decisions pour exclure les décisions déjà validées (nexus-app-donnees.js:64-68) et `chargerMargePlusHome` la relit (:181) ; entrée de menu :1211 (professional) | Lectures redondantes de journal_decisions (voir 5) |
| Assignations | Entrée de menu seule | :1460 (professional) | Aucun couplage de données |
| Rappels | Badge de menu ; source de données divergente | `#navRappels` :1555, `majRappelsMenu` :4062-4091, `compterRappelsUrgents` :1720-1730 (calendrier fournisseurs en dur dans la page, rappels manuels du localStorage, rappel d'import) ; la table `rappels` n'est jamais lue par l'accueil | Deux voix : l'accueil ignore les rappels enregistrés en base que Cockpit et Brief affichent |
| Missions | Entrée de menu, entrée du menu ☰, mission requise pour parcours | :1452, nexus-menu-accueil.js:61 ; l'accueil manager ne lit plus mission_completions pour afficher des missions (chargeurs supprimés :977-993) mais lit encore toutes les lignes pour un score inutilisé (2.1) | Lecture inutile à retirer |
| Tempo | Raccourci et constat | `descriptionTempoHome`, `NexusTempo.calculerConstatTempo` (nexus-tempo.js, 202 305 octets, chargé en entier) | Poids du script pour une seule description de raccourci |
| Verify | Raccourci, axe Opérations | `descriptionRaccourci` :2019, `chargerControlesVerifyRestants` | Voir 2.3 |

---

## 5. Performance : inventaire statique (aucune mesure en direct)

**Aucune mesure en temps réel n'a été faite et aucun chiffre de temps n'est avancé ici. La mesure avant refonte (plan section 14) reste à faire**, en conditions équivalentes, avec les outils existants : `?diag=perf` active `nexus-diag-perf.js` (13 903 octets, chargé :1622), qui compte les requêtes, les vagues, les doublons exacts et les attentes de plus de 8 s dans un panneau, sans écriture ailleurs (en-tête du fichier). C'est le mécanisme à réutiliser pour la mesure avant et après. Un seul chiffre mesuré apparaît dans le code, pour la page Brief et non l'accueil : « 164 requêtes, dernière réponse à 19,9 s » (commentaire nexus-brief-donnees.js, corps de `chargerCarburantsBriefAvecFallback`), antérieur au lot B0-perf ; non transférable à l'accueil, mais l'accueil appelle la même fonction.

### 5.1 Scripts et ressources chargés

Taille non compressée des fichiers du dépôt (`wc -c`), avant éventuelle compression Brotli ou gzip servie par GitHub Pages (non mesurée).

| Ressource | Octets (dépôt) | Remarque |
|---|---|---|
| NEXUS-App-v1.html (HTML + CSS en ligne :22-839 + script principal :1676-4165) | 297 501 | |
| 44 scripts locaux distincts (liste :16-17 et :1619-1675), total | 1 277 768 | dont `nexus-boussole-moteur.js` référencé deux fois (:1645-1646), téléchargé une fois |
| nexus-tempo.js | 202 305 | pour une description de raccourci |
| nexus-carburant-moteur.js | 106 990 | |
| nexus-inventaire-moteur.js | 106 300 | commentaire :1647-1649 : « aucun autre usage sur cet écran » que l'invitation à l'inventaire de l'employé |
| nexus-carburant-donnees.js | 103 703 | |
| nexus-conseiller.js | 78 120 | |
| nexus-desktop.js | 70 650 | |
| nexus-auth.js | 66 321 | |
| nexus-brief-donnees.js | 54 199 | pour une seule fonction (:1657-1661) |
| nexus-produits-mesure.js | 38 444 | |
| nexus-verify-moteur.js | 36 439 | |
| nexus-prise-de-poste.js | 35 227 | branche employé seulement |
| nexus-accueil-piste.js, nexus-fil-*.js, nexus-pilotes-inventaire.js, nexus-inventaire-mission-rules-donnees.js, nexus-releves-piste.js | 24 429, 6 538, 5 613, 8 774, 2 193, 8 040, 16 776 | surtout employé ou parcours |
| Bibliothèque Supabase (cdn.jsdelivr.net, `@supabase/supabase-js@2`) | non mesurable dans le dépôt | tiers, version flottante `@2` |
| Polices Google (IBM Plex Mono et Sans, Inter) | non mesurable | deux feuilles de style bloquantes depuis un tiers (:19-21) |
| Photo de station (si site de la liste) | 51 514 à 141 088 (jour), 51 010 à 134 558 (nuit) | `loading="lazy"`, `width`/`height` déclarés, hauteur CSS fixe : pas de saut |

Tous les scripts sont `defer` sauf `nexus-theme.js` (synchrone, :16). Le script principal ne démarre qu'après tous les scripts différés. Une grande partie du poids (inventaire, accueil piste, prise de poste, fils de quart) ne sert pas au manager : [PS] ou [EF] technique (chargement conditionnel), à arbitrer avec le principe du plan section 14 (« ne pas charger intégralement les moteurs de tous les modules uniquement pour afficher des raccourcis »).

### 5.2 Requêtes réseau au chargement (chemin manager, inventaire statique)

| Phase | Appels | Source |
|---|---|---|
| Authentification | `auth.getSession` ; employees (id, username, nom, role, est_createur, site_id) | nexus-auth.js:114-116 |
| Fuseau de la station | sites(timezone), mémoïsé et partagé | nexus-auth.js:910-935, nexus-station.js:98-120 |
| Service courant | shifts (statut en_cours, limit 5) ; écritures UPDATE possibles si des services d'un autre jour sont ouverts (clôture automatique) | nexus-auth.js:997-1076 |
| Avant le calcul manager | station_config(pointage_actif) ; station_config(manager_pointage_requis) ; sites(nom_entreprise, logo_url) | NEXUS-App-v1.html:3747, :2213-2216, :3929-3963 |
| `initPosteManager` : dix lectures parallèles | voir ci-dessous | :2122-2144 |
| Après | sites(forfait) ; sites(brief_nexus_inclus) ; station_config(pointage_actif) une seconde fois ; station_config(prix_carburants) puis toutes les heures ; rpc `import_cadence_etat` | :3905-3907, :3969-4051 (`setInterval` :4056), :4097 |
| Si le manager est en service pompiste ou caissière | inventaire_quart_employes, carburant_index_releves, jaugeage, relevés du jour | `lirePourParcours` :2770-2795 |
| Vue bureau seulement | employees (trois fois : nexus-desktop.js:546, 578, 952, 964, selon les fonctions appelées), fdj_alertes (count, doublon exact avec la lecture de l'accueil), campagnes_nexus, campagne_achats_reglages, et jusqu'à cinq scripts chargés dynamiquement si une campagne est proche (nexus-desktop.js:573-609) | nexus-desktop.js:986-1009 |

Les dix lectures de `initPosteManager` :

| # | Chargeur | Requêtes principales |
|---|---|---|
| a | `calculerCandidatsHome` | products (paginé par pages de 1000, pages suivantes en parallèle, nexus-conseiller-donnees.js:61-76 et :93-102) ; produits_appel ; produits_nature_reference ; rpc resultats_lire_courant |
| b | `chargerValideesHome` | journal_decisions (candidate_id, tout le site) |
| c | `chargerDomainesRadarHome` | mission_completions (toutes lignes du site, sans fenêtre) ; pointages (30 jours) |
| d | `chargerControlesVerifyRestants` | audits_caisse (jour de la station) |
| e | `chargerMargePlusHome` | products (2e lecture, pagination séquentielle) ; produits_appel (2e) ; marge_exceptions ; journal_decisions (2e, filtrée R5) |
| f | `chargerConstatTempo` | audits_caisse (tout l'historique, pagination séquentielle) ; products (3e lecture) |
| g | `chargerMessagesAdvisor` | advisor_messages + advisor_rules |
| h | `chargerRaccourcisHome` | station_config(raccourcis) |
| i | `chargerStatutCarburantsHome` | chaîne carburants : historique de relevés 14 jours, cuves, prix, livraisons par carburant, contrôles en plage, ventes, journal_fraicheur_secteurs (lecture, puis insertion ou mise à jour possible) ; nombre exact non déterminable statiquement (dépend des jours incomplets) |
| j | `chargerAlertesFdjNonVuesHome` | fdj_alertes (count) |

### 5.3 Requêtes redondantes et recalculs (relevés statiques)

| Redondance | Occurrences | Lignes | Qualification |
|---|---|---|---|
| products lue en entier | 3 fois (a, e, f), avec colonnes et pagination différentes | nexus-app-donnees.js:46, :176 ; nexus-conseiller-donnees.js:215 | [EF] technique : une lecture partagée |
| produits_appel | 2 fois | nexus-conseiller-donnees.js:78-82, nexus-app-donnees.js:179 | [EF] technique |
| journal_decisions | 2 fois | nexus-app-donnees.js:65 et :181 | [EF] technique |
| audits_caisse | 2 fois (jour, tout l'historique) | nexus-conseiller-donnees.js:277 et :212 | légitime en partie |
| station_config | 6 lectures séparées de colonnes différentes (pointage_actif x2, manager_pointage_requis, raccourcis, prix_carburants, et horaires via nexus-station en parcours) | NEXUS-App-v1.html:2092, 2214, 2229, 3747, 3907, 3971 | [EF] technique : un select unique |
| sites | 4 lectures (timezone, nom et logo, forfait, brief_nexus_inclus) | nexus-auth.js, :3931, nexus-forfait.js:101 et :133 | [EF] technique |
| `chargerPointageActif` | appelée deux fois pour le manager | :3747 et :3907 | doublon exact : [EF] technique |
| fdj_alertes | 2 lectures identiques en vue bureau (accueil et barre latérale) | nexus-app-donnees.js:165 ; nexus-desktop.js:548 | idem |
| mission_completions | lecture complète pour un score non utilisé | nexus-app-donnees.js:83, :88-92 | [PS] suppression sans effet visible, à confirmer |
| Recalcul de comptages produits | trois filtres successifs sur `candidatsDisponibles` | :2193-2196 | négligeable |
| Détail des axes | chaînes composées par `construireAxes` à chaque rendu | :1856-1900 | négligeable |

Écritures déclenchées par l'ouverture de l'accueil : journal_fraicheur_secteurs (nexus-brief-donnees.js:271-300, via carburants), UPDATE shifts de services obsolètes (nexus-auth.js:1075), et station_config sur clic du formulaire de prix (:4021-4023). À prendre en compte pour la comparaison avant/après (deux mesures concurrentes dans une même session faussent le résultat).

### 5.4 Déplacements de mise en page (relevé statique)

- Le mécanisme `body.accueil-attente` (:771-772) cache en `visibility:hidden` tout sauf l'en-tête, pour éviter les sauts, et est levé par `accueilPret()` (:3729) appelé après `await initPosteManager`, `initParcoursManager`, `verrouillerNavForfait`, `verrouillerNavBriefNexus` (:3903-3916), ou au bout de 8 s (:3730). Conséquence : pas de saut visible, mais une page quasi vide tant que la plus lente des lectures de `initPosteManager` n'est pas revenue. Le temps d'apparition des priorités est donc le temps de la plus lente : à mesurer.
- Après la levée : rappel carburants injecté (`#banniereCarburants`, carte pleine largeur avec trois champs, :3999-4010), ligne « Import Decenium » ajoutée au menu (:4081-4091), repli `initGroupes` (:4120-4155) déclenché au plus tard 2,5 s après (:4116-4117), bouton « Vue bureau » flottant, remplacement des polices (display=swap). Ces éléments se produisent après le dévoilement : saut possible.
- Les cartes de la mini-fiche (`#entrepriseFiche`) ouvrent et ferment sous la grille d'axes : déplacement des blocs suivants, intentionnel.
- Texte provisoire « Analyse en cours… » (:915) puis remplacement : hauteur variable, le plan section 12 demande des squelettes de dimensions stables.
- Animations permanentes : point de statut `statutPulse` (:105), points animés `.dots-anim` du slogan : à supprimer selon le plan section 12. [PS]

---

## 6. Prise de poste, service opérationnel, reprise d'une opération interrompue

### 6.1 Où l'accueil lit l'état du service

| Étape | Fichier et fonction | Table | Notes |
|---|---|---|---|
| Lecture du service ouvert | `nexusServiceCourant` (nexus-auth.js:963-974, avec mémoire de 3 s) et `nexusServiceCourantSansMemo` (:992-1086) | shifts (id, role, quart, heure_debut, site_id, statut), filtre statut `en_cours`, 5 lignes au plus | Ne retient que les services du jour de la station (:1043-1045). Un service ouvert d'un autre jour est refermé automatiquement (:1050-1075). Retour : `{ service }`, `{ aucun: true }` ou `{ erreur: true }` |
| Appel dans l'accueil | NEXUS-App-v1.html:3793-3803 | | `consultation_externe` du créateur exclu (:3793) |
| Rendu | `renderPrisePoste` :3562-3658, branche manager :3614-3635 | | Aucune écriture, ne décide d'aucun droit (commentaire :3830-3841) |
| Règle d'accès | `nexusCategorieAcces` et `nexusPageExigeServiceOperationnel` (nexus-auth.js:355-373) : l'accueil est classé « consultation » (aucune redirection vers la prise de poste) ; les managers sont exemptés des gardes sur les écrans opérationnels (`nexusEcranOperationnelAtteignable` :400-414) | | À ne pas modifier (plan 6.5) |
| Dernier service terminé | `nexusDernierServiceTermine` (nexus-auth.js:979-991) | shifts statut `termine`, 1 ligne | Défini pour l'employé (accueil piste) ; non appelé dans la branche manager de l'accueil |
| Écriture du service | `NexusPriseDePoste.confirmerPriseDePoste` (nexus-prise-de-poste.js:546), rpc `fdj_ouvrir_quart_depuis_prise_de_poste` (:374) et `nexus_changer_de_quart` (:394) | shifts, fdj_shifts | Seule écriture de `shifts` du dépôt selon le commentaire :3654-3656 |

### 6.2 Libellés possibles, déductibles de l'état existant

| Libellé du plan 6.5 | État déductible | Existe aujourd'hui ? | Qualification |
|---|---|---|---|
| Commencer mon service | `nexusServiceCourant` renvoie `{ aucun: true }` | Oui : « Commencer mon service opérationnel » (:3630) | [ER] |
| Accéder à mon service en cours | `service` non nul | En partie : la carte « Service en cours, rôle · quart » (:3619-3627) ne mène qu'à « Changer de rôle / refaire ma prise de poste » (lien vers NEXUS-Prise-De-Poste-v1.html), pas au travail en cours. Un lien « accéder » exigerait de désigner une destination (par exemple Missions ou le fil du quart) : aucune page « mon service » n'existe | [PS] pour le libellé ; [EF] et [AM] pour la destination |
| Reprendre mon service | Aucun état « service interrompu » n'existe dans shifts : un service est `en_cours` ou `termine`. « Reprendre » après une fin de service reviendrait à créer un nouveau service (prise de poste), pas à reprendre l'ancien. Indices partiels : `nexusDernierServiceTermine` (service terminé le jour même) ; le fil « début de quart » mémorise l'étape atteinte localement | Non, sauf pour le pompiste et la caissière en service : le bloc « parcours » montre « Faire mon début de quart (pompiste) » avec « N étapes sur M faites » (:2927) ou « Faire ma fermeture » (:2933, :2941), qui joue un rôle de « reprise » | [EF] et [AM] : définir ce que « reprendre » désigne avant de coder |

Le libellé varierait donc entre deux états réellement distincts (aucun service / service en cours) ; un troisième état « reprendre » n'est déductible que pour le parcours pompiste et caissière (progression d'un fil), pas pour le manager qui prend un autre rôle (`renfort` : `initParcoursManager` retourne sans bloc, :2955).

Contraintes à respecter (plan 6.5 : ne pas modifier les règles de prise de poste, polyvalence, changement de rôle) : le manager conserve les trois routes : prise de poste, changement via `nexus_changer_de_quart` (avec avertissements FDJ brouillon et comptage en cours, nexus-prise-de-poste.js:405-441), et accès par le menu ☰ (« Changer de poste », nexus-menu-accueil.js:72).

### 6.3 Ce qui existe pour « Reprendre mon activité »

| Mécanisme | Où | Nature | Utilisable par l'accueil | Qualification |
|---|---|---|---|---|
| Brouillon local de comptage d'inventaire | NEXUS-Inventaire-v1.html:560-600 (clé `nexus_inventaire_draft_{employé}_{quart}_{phase}`) | localStorage, par appareil, sans valeur officielle, effacé à la validation | Pas lisible sans connaître la clé exacte ; non multi-appareils | [MD] pour une reprise fiable |
| Brouillon local FDJ | NEXUS-FDJ-v1.html:590-625 (clé `nexus_fdj_draft_{employé}_{shift}`) | localStorage | idem | idem |
| Brouillon FDJ enregistré côté serveur | fdj_shifts.statut = `brouillon` (NEXUS-FDJ-v1.html:1959-1996 ; rpc `fdj_enregistrer_brouillon_caisse` :2452 ; lu aussi par nexus-prise-de-poste.js:427 et par nexus-fdj-analyse-donnees.js:151-179 pour compter les « quarts problème » par statut) | table | Oui, comme « opération réellement enregistrée inachevée » | [ER] |
| Session d'inventaire non terminée | inventaire_quart_employes avec inventaire_quarts.statut dans (ouverture_en_cours, ouvert, cloture_en_cours), `cloture_le` nul, hors simulation (nexus-prise-de-poste.js:411-419, :431) | table | Oui | [ER] |
| Tournée Dates courtes en cours | rpc `dates_courtes_lire_tournees` (NEXUS-Dates-Courtes-Releve-v1.html:316), états dans `dates_courtes_suivi_controles` (EN_COURS) | serveur | Oui, en lecture | [ER] |
| Étape atteinte des fils « début de quart » et « fermeture » | nexus-fil-debut-quart.js (en-tête : « mémorisée sur l'appareil, par employé et par jour »), `atteindre` (nexus-fil-fin-quart.js:81) | localStorage | Déjà utilisée par `initParcoursManager` pour pompiste et caissière | [ER] |
| Brouillons Réception carburant et Relevés piste | NEXUS-Carburant-Reception-v1.html:501-515, NEXUS-Releves-Piste-v1.html:122-154 | localStorage | par appareil | [MD] pour reprendre |
| Modules récemment consultés | Aucun mécanisme trouvé dans nexus-*.js ni NEXUS-*.html (recherche « récemment », « recents », « dernier module ») | | | [EF] et [MD] : nouveau mécanisme à valider |

Distinction demandée par le plan section 11 : une consultation récente n'est enregistrée nulle part. Les opérations réellement inachevées enregistrées en base sont : FDJ brouillon, session d'inventaire en cours, tournée Dates courtes en cours, service ouvert. Les brouillons locaux sont des filets de sécurité par appareil, non fiables pour une reprise multi-appareils.

---

## 7. Risques de régression

1. **Zone Employé partagée** : `#prisePosteHote`, `renderPrisePoste`, `#zoneRecherche`, `body.accueil-attente` et l'en-tête sont communs aux trois populations. Toute refonte du bandeau, de l'en-tête ou de la recherche doit être testée pour l'Employé (pompiste, caissière, renfort, avec et sans service) sans le modifier. Des épreuves existent (par exemple test_accueil_hors_service_20260918.js, test_connexion_nest_pas_presence_20260916.js cité :3836-3838) : à lancer.
2. **Chemin de prise de poste** : le libellé du bouton (« Commencer mon service opérationnel ») est exigé « mot pour mot » par une règle d'accès (commentaire :3830-3841) et probablement par des épreuves. Ne pas le renommer sans lire ces épreuves.
3. **Statuts d'axes** : si l'accueil adopte les statuts de Brief (Carburants, FDJ, Opérations), des libellés nouveaux (« À relancer », « À confirmer », « À actualiser », « Maîtrise non mesurée ») apparaîtront : tables d'emoji et de couleurs à étendre (:1824-1838, :1918-1923) ; la phrase de synthèse (:1802-1819) ne les connaît pas.
4. **Compteur et phrase** : changer la logique de `syntheseEtatGlobal` ou de `nbDecisions` modifie des comportements couverts par des épreuves du dépôt ; chercher les tests référencant ces fonctions avant toute modification (non fait ici).
5. **Écritures liées à l'ouverture** : rappel des prix carburants (formulaire dans `#banniereCarburants`), journal de fraîcheur Carburants, clôture automatique des services obsolètes. Les supprimer ou les déplacer change des comportements métier.
6. **Raccourcis** : leur persistance est par station (station_config.raccourcis, Paramètres Station), pas par utilisateur. Passer aux favoris personnels sans migration ni lecture de l'existant ferait disparaître la configuration actuelle de chaque station : [MD] [AM].
7. **Forfait et verrous** : `verrouillerNavForfait` et `verrouillerNavBriefNexus` agissent par attributs `data-forfait` et `data-brief-nexus` sur les éléments du DOM. Toute nouvelle structure doit porter les mêmes attributs ou un équivalent, sinon des modules Professional deviennent cliquables sans verrou (la RLS reste la vraie barrière, mais l'expérience change).
8. **Recherche** : l'index PAGES_INDEX (nexus-recherche.js) filtre par rôle et forfait ; la déplacer en en-tête (plan section 9) ne doit pas contourner ce filtrage ; les mots-clés d'exemple du plan (« Caisse → Verify », « DLC → Dates courtes ») ne sont pas vérifiés contre l'index (non lu en détail).
9. **Vue bureau** : le chargement de la barre latérale (nexus-desktop.js, 70 650 octets) se superpose à l'en-tête de l'accueil (`body.nexus-desktop`, CSS :483-490) ; elle porte des lectures supplémentaires (employees, fdj_alertes, campagnes). Le plan section 8 la refond ; coordonner avec la partie B.
10. **Texte injecté en innerHTML** : `employee.nom` (:3842), détails des axes (:1937), noms de produits : le risque est faible pour un fichier alimenté par la base, mais à garder en tête si de nouveaux champs libres sont affichés.
11. **Footer à nom de site en dur** (« Vito Sainte-Marie Usine », :1616) : visible pour tous les clients. À corriger dans la refonte, mais c'est un changement visible pour tous les sites.
12. **Chiffres du plan non vérifiables en lecture seule** : le plan cite un maximum de 80 % d'opérations sans passer par le menu, des hauteurs de bandeau, etc. Aucune mesure n'a été faite ici.

---

## 8. Questions pour le gérant

1. Phrase de synthèse : acceptez-vous que la phrase « sans point de vigilance identifié » disparaisse tant que Carburants, FDJ, Opérations ou le stock ne sont pas tous mesurés et sains, et qu'elle soit remplacée par un message du type « N domaines non mesurés » ? Quels domaines doivent obligatoirement la nuancer (Carburants, FDJ, Verify, rappels, inventaire) ?
2. Compteur « N sujets » : faut-il le scinder en risques avérés, points de vigilance, opportunités et actions, ou l'abandonner au profit de la liste des priorités ? Le plafond de trois (n = 3) doit-il être levé ou affiché comme « 3 sur au moins N » ?
3. Statuts des six domaines sur l'accueil : doivent-ils reprendre exactement les secteurs de Brief (Carburants, FDJ, Opérations avec « À relancer », « À confirmer », « À actualiser »), ou garder les statuts plus simples actuels ? Il y a deux voix possibles tant que ce n'est pas tranché.
4. FDJ : sous « écarts FDJ », voulez-vous les alertes non vues (stock initial corrigé), les écarts de caisse FDJ non nuls, ou les deux ?
5. Rappels : le calendrier fournisseurs codé dans la page et les rappels manuels du navigateur doivent-ils rester la source du badge « Urgent », ou l'accueil doit-il lire la table `rappels` comme Cockpit et Brief ?
6. Verify : la convention de deux contrôles de caisse par jour (`2 - quartsValides`) reste-t-elle valable pour toutes les stations, ou doit-elle suivre les quarts configurés de la station ?
7. Missions : « non réalisées » signifie-t-il « pas encore faites aujourd'hui » (périmètre actuel de Brief) ou « en retard par rapport à l'échéance » ?
8. Priorité et échéance : quel niveau de priorité existant doit être affiché pour Verify, Dates courtes, Inventaire et Missions, qui n'ont pas de rang normalisé aujourd'hui ?
9. Délégation Manager/Gérant : existe-t-il une règle de délégation à respecter dans les priorités (plan 5.4) ? Le code de l'accueil n'en contient aucune.
10. Service : que doit signifier « Reprendre mon service » ? Aucun état d'interruption n'existe dans shifts. Souhaitez-vous le limiter au parcours pompiste et caissière, ou ouvrir un chantier de données séparé ? Que doit ouvrir « Accéder à mon service en cours » ?
11. Reprise d'activité : souhaitez-vous limiter « Reprendre mon activité » aux opérations réellement enregistrées (FDJ brouillon, inventaire en cours, tournée Dates courtes en cours), sans « modules récents », qui exigeraient un nouveau stockage ?
12. Favoris : les raccourcis actuels sont réglés par station dans Paramètres Station (4 au plus). Les favoris personnels les remplacent-ils, les complètent-ils, ou la station fournit-elle une valeur par défaut ? Quelle migration pour les stations déjà configurées ?
13. Photo : la bannière n'existe que pour le site de la liste (`vito-sainte-marie`). Faut-il l'ouvrir à d'autres sites ou à un réglage par site ?
14. Informations techniques (recalcul, génération, connexion) : à quel emplacement secondaire (menu profil, pied de page) et pour quels rôles ? L'heure « Décisions recalculées à » est celle de l'appareil, pas la fraîcheur des données sources : voulez-vous qu'elle soit remplacée par la date réelle des dernières données (imports, relevés) ?
15. Cartes d'orientation « Que voulez-vous faire ? » : supprimées, ou intégrées à la recherche universelle (elles renvoient vers NEXUS-Documentation-v1.html?intention=...) ?
16. Pied de page : confirmez-vous qu'un nom de station codé en dur (« Vito Sainte-Marie Usine ») doit être remplacé par le nom du commerce courant ?

---

## 9. Ce qui reste à faire (hors partie A)

- Mesure réelle de l'accueil actuel (nombre de requêtes, temps d'apparition des priorités, doublons, déplacements de mise en page) avec `?diag=perf` sur Test, conditions équivalentes avant et après. Non fait, aucun chiffre avancé.
- Vérification sur données réelles ou de test de la coexistence des deux phrases (contenu exact des trois « sujets »).
- Comparaison, sur un même jeu de données, entre les statuts de l'accueil et ceux des secteurs de Brief (Carburants, FDJ, Opérations).
- Relevé des épreuves existantes qui verrouillent les fonctions touchées (`syntheseEtatGlobal`, `renderPrisePoste`, `nexusServiceCourant`).
- Étude des Paramètres et de la persistance de préférences utilisateur (partie B).
