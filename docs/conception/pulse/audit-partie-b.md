# HOME V2, audit partie B : navigation, préférences, recherche, icônes, habilitations

Audit en lecture seule, branche `claude/home-v2-audit` (base `origin/production`). Aucun accès à Supabase ni à une base : seuls le code et les migrations du dépôt ont été lus. Aucune implémentation.

Légende de la colonne « Nature » et des étiquettes entre crochets, reprise du plan (section 18) :

- **ER** : existant réutilisable
- **PS** : présentation seulement
- **EF** : évolution fonctionnelle
- **MD** : modification des données ou de leur persistance
- **AM** : arbitrage métier

## Synthèse

1. Il n'existe pas de référentiel de navigation. Le même catalogue de modules est écrit à la main dans quatre endroits qui divergent (menu latéral bureau, « Explorer NEXUS » de l'accueil, index de recherche, catalogue de raccourcis du site), plus une cinquième liste pour l'employé. Les identifiants stables `mod-*` existent déjà, mais seulement dans le registre d'icônes.
2. Il existe déjà des « raccourcis » configurables, mais **par station** (`station_config.raccourcis`, limite 4, réglés dans Paramètres Station). Ce n'est pas un favori par utilisateur et il faudra arbitrer son sort.
3. Aucun mécanisme de préférence par utilisateur n'est stocké côté serveur. Toutes les préférences d'affichage (vue bureau, état du menu, thème) sont dans `localStorage`, donc par appareil et non par compte. Aucun mécanisme existant n'est adapté à des favoris multi-appareils. Une table dédiée avec RLS propriétaire est nécessaire (proposition en 4).
4. Il n'y a ni barre de navigation inférieure, ni page « Équipe », ni page « Menu » complète sur mobile. Accueil, Cockpit et Tempo ont une destination réelle ; Équipe et Menu sont à définir.
5. La recherche (`nexus-recherche.js`) est déterministe, partagée avec Ma Progression, mais sans mots-clés (elle cherche dans libellé et description), limitée à 8 résultats, sans navigation au clavier. Sur les six exemples du plan, seul « caisse → Verify » aboutit ; « DLC », « litrage », « retard » ne donnent rien et « marge → Produits » ne remonte pas Produits.
6. Manager et gérant sont traités de façon identique partout dans la navigation. La séparation réelle est Employé / gestion (manager + gérant) / créateur. Il n'y a pas de sélecteur de station pour un manager ou un gérant (un seul `site_id`) ; seul le créateur peut consulter un autre site, avec consentement.
7. Un défaut existant relevé en passant : l'icône `mod-objectifs-station` est déclarée dans le registre mais son dossier d'assets n'existe pas.

---

## 1. Navigation et routes

### 1.1 Les listes de modules existantes (aucune n'est dérivée d'une autre)

| # | Liste | Fichier:ligne | Structure | Taille | Consommateur | Nature |
|---|---|---|---|---|---|---|
| L1 | Menu latéral bureau, `NEXUS_SIDEBAR_GROUPES` | `nexus-desktop.js:52` | 7 groupes `{nom, items[{label, module, href, icon, emoji, desc}]}` | 38 entrées | Barre latérale de 42 pages (toutes celles qui chargent `nexus-desktop.js`), rendue par `nexusConstruireSidebarHTML` (`:198`) | ER (données), PS (rendu) |
| L2 | « Explorer NEXUS » de l'accueil, HTML statique | `NEXUS-App-v1.html:1171` à `:1620` (blocs `.groupe-wrap`) | `<a class="nav-item" data-role data-forfait data-preview href>` dans 7 groupes (+ un groupe créateur) ; déplacés dans `#plusZone` à l'exécution (`:3899`) | 37 manager + 2 créateur | Accueil manager/gérant (replié derrière « Explorer NEXUS », `:1145`) | ER |
| L3 | Index de recherche, `PAGES_INDEX` | `nexus-recherche.js:6` | `{label, desc, href, role, forfait?, danger?}` | 49 | Accueil (`NEXUS-App-v1.html:3468`) et Ma Progression | ER |
| L4 | Catalogue de raccourcis, `RACCOURCIS_CATALOGUE` | `nexus-raccourcis-catalogue.js:38` | clé = nom de fichier `.html` ; `{label, module, icone, emoji, desc, forfait?}` | 20 | « Vos raccourcis » (`NEXUS-App-v1.html:2072`) et sélecteur de Paramètres Station (`NEXUS-Parametres-Station-v1.html:633`) | ER |
| L5 | Menu employé, `NexusMenuAccueil.groupes()` | `nexus-menu-accueil.js:31` | groupes `{code, titre, entrees[{code, libelle, href}]}`, URL en table `URL` (`:12`) | 11 codes | Menu ☰ de l'accueil (`NEXUS-App-v1.html:2747`, `:3908`) et menu latéral employé via `nexus-menu-faits.js` | ER |

Les cinq listes ont chacune leur propre vocabulaire (label/libelle/titre), leur propre notion de rôle (`data-role`, `role:'manager'|'all'|'createur'`, absence de rôle dans L1) et leur propre notion de forfait. Le plan (7.3) interdit une seconde liste manuelle : en l'état, « Mes favoris » en ajouterait une sixième.

### 1.2 Écarts constatés entre L1, L2, L3, L4 (calcul sur les `href`)

| Constat | Détail | Nature |
|---|---|---|
| Absents de l'accueil (L2) et de la recherche (L3), présents dans le menu latéral (L1) | Boîte de réception (`NEXUS-Boite-Reception-v1.html`), Objectifs de la station (`NEXUS-Objectifs-Station-v1.html`) | AM (voulu ou oubli ?) |
| Présents en L2 et L3, absents de L1 | Centre d'Intelligence, Rayon, Administration multi-site, Debug créateur | AM |
| Présents en L3 seulement | Traçabilité, Relevé des dates courtes, 3 sous-pages Campagnes, Pointage, Mon Planning, Ma Progression, Apprentissage | ER |
| Regroupement différent | Comptes Clients : dans « Piloter » en L2, groupe propre « Comptes clients » en L1. Paye et Planning/Assignations/Missions : dans « Exécuter » en L1 et L2 ; Équipe ne contient que Évaluations, Résultats (+ Paye en L1 seulement) | AM |
| Fonctions sans entrée de menu | Jaugeage et Relevés d'index (`NEXUS-Releves-Piste-v1.html`, `?ecran=jauge`) n'existent que dans le menu ☰ (L5) | ER |
| Paramètres éclatés | Paramètres Station, Inventaire, FDJ, Comptes Clients, Rappels sont cinq entrées sans identifiant commun ; trois n'ont pas de `module` en L1 | ER |
| Aide | « Comprendre NEXUS » : dans le groupe Aide en L1 et L2 | ER |

### 1.3 Identifiants stables

- Les identifiants stables **existent déjà** : `mod-*`, 45 déclarés dans `nexus-icones.js:27` (`MODULES`). Ils sont déjà portés par L1 (champ `module`, 32 entrées sur 38) et L4 (champ `module`). Ils sont indépendants des libellés (un renommage ne les touche pas). [ER]
- Non couverts : Paramètres Inventaire, Paramètres FDJ, Paramètres Comptes Clients (pas de `module`), Jaugeage, Relevés d'index, Relevé des dates courtes, Debug créateur, Mon Planning, Pointage côté menu manager. À créer pour un référentiel complet. [EF]
- `mod-objectifs-station` est déclaré (`nexus-icones.js:38`) mais `assets/icones/v2/mod-objectifs-station/` n'existe pas. Le menu latéral demande donc des fichiers 404 pour cette entrée et retombe sur une puce « • » via `nexusInstallerReplisIconesSidebar` (`nexus-desktop.js:~815`). L1 déclare à la fois `module:'mod-objectifs-station'` et `icon:` vers `mod-capital-24.png` ; seul `module` est utilisé dès que le registre est chargé. Défaut existant à corriger avec l'icône manquante. [PS]
- Aujourd'hui l'identité réellement persistée est le **nom de fichier** : `station_config.raccourcis` stocke `["NEXUS-Cockpit-v2.html", ...]` (migration `20260811042645_ajouter_raccourcis_station_config.sql`) et un alias de lecture `NEXUS-Tempo-v1.html` → `NEXUS-Tempo-v2.html` (`NEXUS-App-v1.html:2096`). Un nom de fichier n'est pas une identité stable (le Tempo l'a déjà montré). Pour les favoris : stocker l'id `mod-*`, jamais le href. [MD]

### 1.4 Habilitations appliquées par module : trois couches distinctes

| Couche | Où | Ce qu'elle fait | Limite |
|---|---|---|---|
| Affichage de la navigation | L2 : attributs `data-role` mis en `display:none`, levés par `initRechercheNexus` (`NEXUS-App-v1.html:3470`, `:3892`) ; `data-forfait="professional"` → classe `locked-forfait` + toast via `verrouillerNavForfait` (`:3410`) ; `data-brief-nexus` via `verrouillerNavBriefNexus` (`:3430`). L1 : `nexusRoleGestion()` (`nexus-desktop.js:947`) donne la liste complète à manager/gérant/créateur, sinon la liste employé par faits réels (`nexusGroupesPourRole` `:968`). L3 : filtre `role` et `forfait` (`nexus-recherche.js:129`). | Règle d'affichage uniquement ; les entrées manager sont dans le DOM des employés (cachées par CSS). Le menu latéral gestion ne verrouille pas les modules Professional (aucun badge, aucun toast). | ER |
| Garde de page | `nexusRequireGestion(employee, {createur})` (`nexus-auth.js:428`), appelé par 50 écrans ; renvoie vers `NEXUS-App-v1.html?garde=gestion`. `NexusForfait.nexusRequireProfessional(page, site)` (`nexus-forfait.js:115`). `nexusRequireBriefNexus` pour le Brief. | Redirection de navigation, pas une autorisation de données (`nexus-auth.js:~203`). | ER |
| RLS Supabase | `current_employee_role()`, `current_employee_site_id()`, `je_suis_createur()` (migrations 20260728140338 et suivantes) | Seule vraie autorisation des données. | ER |

Classement d'accès aux écrans (`nexus-auth.js:233`, `:238`, `:293`, `:325`, `nexusCategorieAcces` `:347`) : séquence obligatoire (Pointage, Prise de poste), consultation (n'exige pas de service ouvert : Cockpit, Verify, Radar, Rapport, Journal, Paye, Planning, Paramètres...), opérationnelle (exige un service ouvert **pour un employé** : Produits, Inventaire, Tempo, Dates courtes, Comptes Clients, FDJ...), publique. Un manager ou un gérant est exempté des deux portes (`nexusPriseDePosteManquante` `nexus-auth.js:1088`, `nexusPointageArriveeManquant` `:452`, sauf `manager_pointage_requis`). Un favori vers une page « opérationnelle » ne change donc rien pour manager/gérant, mais **un employé qui aurait un favori** rebondirait vers la prise de poste. Les favoris du plan ne visent que manager et gérant, ce qui élimine ce cas ; à rappeler si l'accueil Employé est un jour concerné. [ER]

Incohérences d'habilitation entre l'affichage et la garde réelle (constatées) :

| Page | Menu et recherche | Garde réelle de la page | Nature |
|---|---|---|---|
| Paye | Marquée Professional (L2, L3) | `nexusRequireGestion` seulement (`NEXUS-Paye-v1.html:1746`) : aucun contrôle de forfait, ouverte en accès direct sur un site Essential | AM |
| FDJ Performance, Paramètres FDJ, Coach FDJ | Marquées Professional | Gardées Professional chacune par un appel dans la page (`NEXUS-FDJ-Analyse-v1.html:1922`, `NEXUS-FDJ-Parametres-v1.html:485`, `NEXUS-Coach-FDJ-v1.html:189`) mais **absentes** de `PAGES_PROFESSIONAL` (`nexus-forfait.js:39`), qui est une liste documentaire | EF |
| Objectifs de la station, Boîte de réception | Pas de pastille | Boîte de réception exige Professional (`:180`) ; Objectifs : gestion seule | AM |

Conséquence pour les favoris : l'habilitation d'un module ne peut pas se déduire d'une seule liste. Le référentiel devra porter, par module, `acces` (employé / gestion / créateur), `forfait`, `brief`, `exigeService`, alimentés une seule fois et testés contre les gardes de page.

### 1.5 Routes existantes

Toutes les routes sont des pages statiques `NEXUS-*-v1.html` / `-v2.html` à la racine (60 sur 78 fichiers HTML embarquent `nexus-desktop.js` ; absents : pages publiques, Login, Debug, Import-Remplacement, Mon-Evolution, Mon-Planning, Parametres-Rappels, Rayon, Releves-Piste, Centre-Intelligence). Pas de routeur applicatif : chaque page recharge. Paramètres de requête significatifs : `?retour=` (prise de poste, pointage), `?garde=gestion`, `?forfait_requis=`, `?brief_nexus_non_inclus=1`, `?ecran=jauge`, `?intention=` (Documentation), `?ouvrir_date=&ouvrir_quart=` (Verify), `?date=&quart=` (FDJ Opérations), `?test_role=` (Inventaire, manager seulement). Paramètres Station accepte un ancrage (`#secAccueil`) : `NEXUS-Parametres-Station-v1.html:1142` ouvre la section visée, ce qui permet un lien direct « Configurer mes favoris ». [ER]

Identification de la page courante : le menu latéral compare `window.location.pathname.split('/').pop()` à un `href` avec `.html` (`nexus-desktop.js:~199` et `:214`). Sur un hébergeur qui retire l'extension (Cloudflare Pages), l'entrée active n'est jamais mise en évidence ; `nexus-page.js` (`NexusPage.identifiant`) existe précisément pour cela. « Ouverture automatique de la catégorie contenant le module actif » (plan 8) doit utiliser `NexusPage.identifiant`. [EF]

### 1.6 Barre de navigation mobile : état actuel et pertinence des cinq entrées

Il n'existe **aucune barre de navigation inférieure**. En mobile, la navigation est : bouton ☰ de l'accueil (`NEXUS-App-v1.html:846`, panneau `#menuAccueilPanneau` `:870`, entrées de `NexusMenuAccueil` : orientées service du jour, pas catalogue manager), bouton « ☰ Menu » codé en dur dans l'en-tête de chaque page (renvoie à l'accueil), bouton « ‹ Précédent » injecté par `nexus-header-nav.js` (masqué en vue bureau). Le catalogue complet du manager n'existe en mobile que dans « Explorer NEXUS » (accordéon en bas de l'accueil).

| Entrée proposée | Destination réelle | Garde de page | Habilitations | Verdict |
|---|---|---|---|---|
| Accueil | `NEXUS-App-v1.html` | catégorie consultation | tous rôles | OK. ER |
| Cockpit | `NEXUS-Cockpit-v2.html` | `nexusRequireGestion(employee, {createur:true})` (`NEXUS-Cockpit-v2.html:1682`) ; catégorie consultation | manager, gérant, créateur ; pas de forfait Professional requis | OK pour la cible. ER |
| Tempo | `NEXUS-Tempo-v2.html` (hub, sept sous-pages `NEXUS-Tempo-v2-*.html`) | `nexusRequireGestion` puis `nexusRequireProfessional` (`NEXUS-Tempo-v2.html:726-730`) ; catégorie « opérationnelle » (manager exempté) | manager, gérant ; **Professional** : sur un site Essential l'entrée mène à un renvoi vers l'accueil avec toast | À adapter : masquer l'entrée si le site n'est pas Professional, ou la verrouiller comme le font L2/L3. Aucune page nommée « Contrôles » n'existe (les contrôles sont Verify, Contrôle inventaire, FDJ Opérations) : le remplacement par Tempo ne casse rien. À noter : le plan (section 4) décrit Tempo comme « objectifs et projections », or le code le décrit comme « jours et périodes à renforcer » (`nexus-desktop.js:78`) ; les objectifs sont dans `NEXUS-Objectifs-Station-v1.html`. AM |
| Équipe | **Aucune page « Équipe »**. Le groupe « Équipe » regroupe Évaluations, Résultats, Paye (L1) ; Planning et Assignations sont en « Exécuter » | Résultats : gestion + Professional ; Évaluations : idem ; Planning : idem ; Paye : gestion seulement | manager, gérant | **Destination à décider.** Le plan interdit une page intermédiaire redondante ; l'alternative est un panneau (feuille) listant les modules du groupe, issu du référentiel. EF + AM |
| Menu | **Aucune page**. Il faut un composant (feuille ou plein écran) rendant le référentiel en accordéon, comme le menu latéral bureau | Aucune (le composant ne donne aucun droit) | filtré par rôle, forfait, brief | À construire à partir du référentiel (1.7). EF |

Contraintes de coexistence d'une barre fixe en bas (mesurées) : le toast de forfait est positionné en bas (`NEXUS-App-v1.html:217`, `bottom:calc(24px + env(safe-area-inset-bottom))`) ; 19 fichiers posent des éléments `position:fixed|sticky` ancrés en bas (Accueil, Capital, Centre d'Intelligence, Cockpit, Comptes Clients, Dates courtes relevé, Inventaire, Inventaire Manager, Paye, Paramètres Comptes Clients, Relevés piste, Stock localisé, Analyse écarts, pages légales...) ; `nexus-politique-tarifaire-ecran.js:1724` et `:1826` placent des barres d'action sticky en bas ; le bouton flottant « Vue bureau » est en bas à droite (`nexus-desktop.js:443`, seulement à partir de 900 px). La barre devra réserver sa hauteur en `padding-bottom` du contenu et déplacer toast et barres d'action au-dessus d'elle (`env(safe-area-inset-bottom)` n'est géré que dans `NEXUS-App-v1.html:46` et quelques écrans). Elle doit être injectée par un script commun (comme `nexus-header-nav.js` et `nexus-desktop.js`), faute de coquille unique : les pages sont des documents distincts, il n'y a pas de rendu persistant d'une page à l'autre. [EF]

### 1.7 Ce qu'il faut pour que « Mes favoris » consomme un référentiel sans seconde liste

1. Un module pur `nexus-navigation.js` (sans accès Supabase, même discipline que `nexus-raccourcis-catalogue.js` et `nexus-menu-accueil.js`) qui devient **la** source : par module `{ id:'mod-…', libelle, desc, href, groupe, icone (id NexusIcones), acces:'tous'|'gestion'|'createur', forfait:'professional'|null, brief:bool, exigeService:bool, motsCles:[…], anciensHref:[…] }`. [EF]
2. Les quatre consommateurs deviennent des vues dérivées : L1 (`NEXUS_SIDEBAR_GROUPES`), L2 (génération du HTML des groupes), L3 (`PAGES_INDEX`), L4 (`RACCOURCIS_CATALOGUE`). Changer L2 (HTML statique de 450 lignes) en rendu généré est la partie la plus lourde et la plus risquée. [EF]
3. Les `id` `mod-*` existants sont repris tels quels (registre d'icônes déjà en production, déjà dans L1 et L4). Les ids manquants (1.3) sont ajoutés. Une table `anciensHref` convertit les `station_config.raccourcis` et les anciens noms (`Tempo-v1`) si le sort de L4 est de migrer. [EF]
4. Une épreuve de cohérence, dans le style de `test_acces_hors_service_20260916.js` : chaque `href` du référentiel est classé dans `nexus-auth.js`, chaque module `acces:'gestion'` appelle `nexusRequireGestion`, chaque module `forfait:'professional'` appelle `nexusRequireProfessional`, chaque `id` a des assets. Elle verrait immédiatement les divergences du tableau 1.2 et de 1.4. [EF]
5. Décision préalable sur le périmètre : le référentiel contient-il aussi les modules employés (L5) ? Les favoris du plan sont pour manager et gérant ; L5 peut rester séparé dans un premier temps. [AM]

Tests actuels qui verrouillent ces listes (à adapter, à ne pas casser) : 5 épreuves lisent `NEXUS_SIDEBAR_GROUPES` (`test_nav_paye_sidebar_20261009.js`, `test_nav_renommage_tooltips_v2235.js`, `test_nav_repli_icones_v2236.js`, `test_menu_lateral_faits_reels_20261124.js`, `test_garde_gestion_employe_20261124.js`) ; 30 épreuves chargent `nexus-desktop.js`.

---

## 2. Bascule mobile / bureau

Mécanisme : **bouton manuel, préférence locale, mobile par défaut sur tous les appareils** (décision du 02/08/2026, `nexus-desktop.js:2-6`). Aucune détection automatique par largeur d'écran pour la coquille.

| Élément | Où | Détail | Nature |
|---|---|---|---|
| Clé | `localStorage['nexus_vue_bureau']` = `'on'` / `'off'` (`nexus-desktop.js:21`) | Lue par `nexusEstVueBureau()` (`:23`) ; écrite par `nexusBasculerVueBureau()` (`:27`), qui **recharge la page** | ER |
| Portée | Par navigateur et par appareil, **indépendante du compte** (commentaire `:15-18`) | Un collègue qui se connecte sur le même poste retrouve la vue du précédent | ER |
| Bouton vers bureau | « 🖥️ Vue bureau », flottant en bas à droite, visible seulement si largeur ≥ 900 px (`nexus-desktop.js:440-452`, injecté `:1012-1016`) | Invisible sur téléphone et tablette en portrait | ER |
| Bouton retour | « 📱 Repasser en vue mobile », pied de la barre latérale (`:241`) ; masqué en mode rail (`:385`) | Disparaît quand le menu est réduit ou masqué | ER |
| Effet | Classe `body.nexus-desktop` + insertion de `#nexus-sidebar-principal` (`:990-1001`) ; l'accueil réagit via `body.nexus-desktop` (`NEXUS-App-v1.html:372`, `:478-490`, `:523`, `:745-758`, `:832`) ; quelques `@media (min-width:768px / 900px)` isolés (`:480`, `:489`, `:831`) | La mise en page suit la **vue**, pas la fenêtre (commentaire `:478`, `:3581`) | ER |
| Lecteurs externes | `nexus-theme.js` : `CLE_VUE_BUREAU`, `lireVueBureau` (`:36`, `:98`) : en vue bureau sans réglage de thème explicite, le thème par défaut est Sombre (pas d'automatisme jour/nuit) | Lien caché entre vue et thème | ER |
| Pages sans bascule | 18 pages n'embarquent pas `nexus-desktop.js` (Login, légales, Debug, Import-Remplacement, Mon-Evolution, Mon-Planning, Parametres-Rappels, Rayon, Releves-Piste, Centre-Intelligence...) | Elles restent en mise en page mobile même en vue bureau, sans barre latérale. Parametres-Rappels, Rayon et Centre-Intelligence sont des pages du menu manager | EF |

Pour HOME V2 :
- Déplacer la bascule dans « préférences d'affichage » (plan 8) est faisable (PS) ; garder la clé locale est cohérent (un même compte utilise un iPhone et un Mac, la vue est une propriété de l'appareil). La faire suivre le compte serait un changement de comportement (MD + AM).
- Passer à une bascule automatique (matchMedia) changerait la décision de Frédéric du 02/08 « mobile par défaut partout » (AM).
- La barre inférieure doit se déclencher sur la **vue** (classe), pas sur une largeur fixe : un ordinateur en vue mobile aurait une colonne de 520 px sans barre latérale. [EF]

---

## 3. Préférences utilisateur : inventaire complet

### 3.1 Préférences d'affichage, côté navigateur

| Clé / mécanisme | Où | Valeurs | Suit l'utilisateur ? | Suit l'appareil ? | Usage | Nature |
|---|---|---|---|---|---|---|
| `localStorage nexus_vue_bureau` | `nexus-desktop.js:21` | `on` / `off` | Non (par navigateur) | Non | Vue bureau (2) | ER |
| `localStorage nexus_menu_etat_v1` | `nexus-desktop.js:833` | `ouvert` / `rail` / `cache` | Non, malgré le commentaire « mémorisés par personne » (`:829`) : c'est par navigateur | Non | État du menu latéral (déjà des modes rail et masqué, avec Ctrl+\ et Maj+Ctrl+\) | ER |
| `localStorage nexus_theme`, `nexus_theme_fuseau` | `nexus-theme.js:23-24` | `sombre` / `jour` / `auto` ; fuseau de la station | Non | Non | Thème ; **le sélecteur n'est que dans le menu ☰ de l'accueil** (`menuHtml`/`brancherMenu`, `NEXUS-App-v1.html:2753`), pas dans les Paramètres | ER |
| `localStorage nexus_site_consulte_createur` | `nexus-auth.js:120`, `NEXUS-Admin-Sites-v1.html:413` | `site_id` | Créateur seulement | Non | Consultation d'un autre site | ER |
| `localStorage nexus_login_prenom` | `NEXUS-Login-v1.html:353` | prénom | Non | Non | Pré-remplissage du login | ER |
| `localStorage nexus.brief.z2h.<site>.<tranche>`, `nexus_scanner_axe` | `NEXUS-Brief-v1.html:2115`, `nexus-politique-tarifaire-ecran.js:1621` | largeurs de colonnes, axe | Non | Non | Confort d'écran | ER |
| `sessionStorage` (période d'analyse, message FDJ) | `NEXUS-Analyse-Ecarts-v1.html:476`, `nexus-prise-de-poste.js:365` | JSON | Non | Non | Éphémère, une session d'onglet | ER |
| `localStorage` métier (files de pointage, tentative en cours, brouillons, rappels manuels, retards, recommandations validées, journal de décisions, jaugeage historique) | `NEXUS-Pointage-v1.html:315`, `NEXUS-App-v1.html:1726`, etc. | JSON | Non | Non | État d'opération local, pas des préférences | ER |

Aucune de ces clés n'est purgée à la déconnexion : `nexusLogout()` ne fait que `signOut` puis redirige (`nexus-auth.js:1142`). Un favori mis en cache local devra donc être clé par `employee.id` et purgé à la déconnexion, faute de quoi il apparaîtrait à l'utilisateur suivant sur le même poste.

### 3.2 Préférences et paramètres côté Supabase (migrations)

| Table / colonne | Migration | Colonnes utiles | Portée | RLS | Multi-appareils ? | Adapté aux favoris ? |
|---|---|---|---|---|---|---|
| `station_config.raccourcis` (jsonb, tableau de noms de fichier) | `20260811042645_ajouter_raccourcis_station_config.sql` | `site` (clé), `raccourcis` | **Station** : une liste pour tous les managers du site | select : même site ou créateur consenti ; insert et update : rôle manager ou gérant du même site (`20260728140338`, lignes 479-488) | Oui, mais partagé entre tous les managers | **Non** : n'est pas propre à l'utilisateur, limite 4, identité = nom de fichier, écriture par n'importe quel manager du site |
| `apprentissage_snapshots` | `20260727214223_apprentissage_snapshots.sql` | `employee_id` (PK, FK `employees` on delete cascade), `site_id`, jsonb divers, `updated_at` | **Par employé** | select, insert, update `employee_id = auth.uid()` ; lecture en plus par manager du site et créateur consenti | Oui | Précédent de **modèle** (une ligne par utilisateur, RLS propriétaire), pas réutilisable tel quel (contenu spécifique, lecture par le manager) |
| `employees` | baseline, `20260101000000` (colonnes `id, username, nom, role, actif, est_createur, site_id, compte_test`) | aucune colonne JSON ni préférence | Par employé | select : soi-même, manager du site, créateur ; **aucune politique UPDATE** (table d'écriture unique, `NEXUS-Data-Dictionary-v2.md:2007`) | Oui | **Non** : y ajouter une colonne de préférences imposerait une politique UPDATE sur `employees`, et la RLS ne masque pas les colonnes (un utilisateur pourrait alors modifier `role` ou `est_createur`) |
| `fdj_site_settings`, `progression_site_settings`, `nexus_paye_employee_settings`, `client_preferences`, `client_comptes_parametres`, `nexus_connexion.parametres` | migrations 20260810, 20260819, 20260902, 20260807, 20261126 | divers | Station, employé (données de paye), client ou sécurité | variées | n/a | **Non** : réglages métier ou sécurité, pas des préférences d'interface |

**Conclusion : aucun mécanisme existant n'est adapté à des favoris par utilisateur, multi-appareils.** `localStorage` n'est pas multi-appareils (le plan 7.2 l'interdit en exclusivité) ; `station_config.raccourcis` est par station ; `employees` n'est pas inscriptible par son propriétaire. Il faut une nouvelle table (4.2). [MD]

Pas de rubrique « Personnalisation » : la recherche du mot dans les pages et scripts ne renvoie que des emplois de l'adjectif « personnalisé » (aucune section, aucune table).

### 3.3 Pages « Paramètres »

| Page | Rôle | Garde | Sections | Remarque |
|---|---|---|---|---|
| `NEXUS-Parametres-Station-v1.html` | Réglages de **la station** (menu : « Paramètres », module `mod-parametres`) | `nexusRequireGestion` (`:1152`) | 9 accordéons : Général (ouvert), Équipe et horaires, Comptes de l'équipe (`nexusEstManager`, `:3384`), **Accueil et raccourcis** (`#secAccueil`, `:610`, carte `#cardRaccourcis` `:633`), Carburants, Progression et récompenses, Imports Decenium, Intégrations, Réglages avancés ; barre de puces `.pnav-chip` (`:314-325`) ; accordéon `initAccordeonParametres` (`:1100`) ; ancrage par `location.hash` (`:1142`) | Page de réglages **de station** : tout s'y écrit dans `station_config`. Une rubrique personnelle y mélange deux portées. |
| `NEXUS-Parametres-Inventaire-v1.html`, `NEXUS-FDJ-Parametres-v1.html`, `NEXUS-Parametres-Comptes-Clients-v1.html`, `NEXUS-Parametres-Rappels-v1.html` | Réglages par module | gestion (+ Professional pour les trois premières) | propres à chaque module | Entrées séparées dans le menu, sans identifiant commun |
| (aucune) | Réglages **personnels** (thème, vue, favoris) | | | Le thème n'est modifiable que dans le menu ☰ de l'accueil ; la vue bureau dans le bouton flottant ; l'état du menu par raccourcis clavier |

Où ajouter « Mes favoris » (deux options) :
- **Option A (conforme au libellé du plan)** : nouvelle section `#secPersonnalisation` dans `NEXUS-Parametres-Station-v1.html` (puce dans la barre, accordéon, ancrage `#secPersonnalisation` déjà pris en charge). Coût faible, mais mélange des réglages de station et des réglages personnels, et la page n'est accessible qu'à manager et gérant (suffisant pour ce chantier). [EF, AM]
- **Option B** : page dédiée `NEXUS-Mes-Preferences-v1.html` (favoris, thème, vue, affichage du menu), liée depuis le menu du profil et le menu. Sépare proprement les portées, mais crée une page de plus (le plan évite les pages intermédiaires pour la barre de navigation, pas pour les paramètres). Doit être classée dans `NEXUS_PAGES_CONSULTATION` et couverte par l'épreuve qui exige que tout écran soit classé. [EF, AM]

Sort de l'existant « Accueil et raccourcis » (4 raccourcis par station) : à trancher (remplacé, conservé comme « proposition de la station » en lecture seule, ou supprimé après migration). [AM]

---

## 4. Proposition d'architecture des favoris (texte seulement, aucun fichier de migration créé)

### 4.1 Principes

- Un favori est un **identifiant de module** (`mod-*`) dans une liste ordonnée, jamais un libellé ni une URL. [ER, concept]
- Les favoris sont de la navigation, jamais une autorisation (plan 15) : à la lecture, chaque identifiant est résolu dans le référentiel, puis filtré par les mêmes règles que le menu (rôle, forfait, brief, pointage, créateur) ; un identifiant inconnu ou non autorisé est **masqué, pas supprimé** (plan 7.4 : préserver les préférences). Les gardes de page et la RLS restent inchangées. [EF]
- Pas de liste par défaut injectée (plan 7.5).

### 4.2 Modèle de données proposé (à soumettre avant toute création, plan 7.2)

Table `public.preferences_utilisateur` (nom à valider), une ligne par employé :

| Colonne | Type | Note |
|---|---|---|
| `employee_id` | `uuid` PK, FK `employees(id)` `on delete cascade` | même schéma que `apprentissage_snapshots` |
| `favoris` | `jsonb not null default '[]'` avec `check (jsonb_typeof(favoris) = 'array' and jsonb_array_length(favoris) <= N)` | tableau ordonné d'ids `mod-*` ; N à arbitrer (le site a aujourd'hui 4) |
| `version` | `int not null default 1` | version du schéma du JSON |
| `updated_at` | `timestamptz not null default now()` | dernier écrit gagne ; sert de jeton de cache |

Pas de `site_id` : un identifiant de module n'est lié à aucune station, et le filtrage par station se fait à la lecture. Réserver une colonne jsonb `affichage` pour plus tard (menu, thème) n'est pas nécessaire maintenant ; ne pas l'ajouter sans besoin.

RLS (propriétaire strict, **sans** lecture par manager ni créateur, contrairement à `apprentissage_snapshots`, puisque des favoris sont privés) :
- `enable row level security`
- select : `employee_id = (select auth.uid())`
- insert : `with check (employee_id = (select auth.uid()))`
- update : `using` et `with check` identiques
- delete : même prédicat (c'est la « réinitialisation » du plan 7.1)
- `revoke all on table ... from anon, public` puis `grant select, insert, update, delete ... to authenticated` (la leçon du dépôt : `revoke from public` ne ferme pas `anon`, et les privilèges par défaut ouvrent les nouvelles tables)
- un upsert exige `select`, `insert` et `update` et valide la ligne proposée avant le conflit : le prévoir dans le code d'écriture.

Retour arrière (texte) : `drop table if exists public.preferences_utilisateur;` précédé de la suppression des politiques (sans objet si la table est supprimée) ; aucune autre table touchée ; le code de lecture traite l'absence de table ou de ligne comme « aucun favori ». Fournir la reconstruction par script de retour dans `outils/recette/`, selon l'usage des lots précédents (`outils/recette/connexion_lot1/99b_retour_arriere_etape2.sql`). Aucune fonction SECURITY DEFINER n'est nécessaire : l'écriture directe sous RLS suffit, ce qui évite d'ajouter une fonction à la liste des DEFINER à auditer.

Alternative écartée : colonne sur `employees` (voir 3.2). Alternative écartée : `station_config` (portée station). Alternative de repli sans table : aucune ne satisfait 7.2 (multi-appareils).

### 4.3 Identifiants stables et catalogue

Voir 1.3 et 1.7. Les `mod-*` sont la clé ; `anciensHref` couvre la migration éventuelle de `station_config.raccourcis`. Aucun nouveau doublon de liste.

### 4.4 Filtrage à la lecture et état vide

1. Charger la ligne de l'employé connecté (1 requête).
2. Pour chaque id : présent dans le référentiel ? `acces` compatible avec le rôle de l'employé (`nexusEstManager`, `est_createur`) ? forfait Professional de la station si requis ? Brief inclus ? pointage actif pour Pointage ? Sinon masqué.
3. Si la liste résolue est vide, **ou** si aucune ligne n'existe : état vide « Personnalisez votre espace de travail. » + bouton « Configurer mes favoris » → `NEXUS-Parametres-Station-v1.html#secPersonnalisation` (option A) ou la page dédiée (option B). Distinguer « jamais configuré » de « tous les favoris sont devenus inaccessibles » pour ne pas afficher un état vide trompeur (message distinct possible). [EF]
4. Les modules `exigeService` ne posent aucun problème pour manager et gérant (exemptés). Le catalogue de choix, dans Paramètres, est le même référentiel filtré (7.1 : « consulter les modules auxquels il est habilité »).

### 4.5 Synchronisation entre accueil bureau, accueil mobile et menu latéral

- Un seul module de lecture/écriture `nexus-favoris.js` (nom à valider) : `charger(client, employee)` → liste résolue ; `enregistrer(ids)` ; `reinitialiser()`.
- Le menu latéral est sur 60 pages : une requête réseau par page serait un coût (plan 14). Mettre en cache dans `localStorage` sous la clé `nexus_favoris_v1:<employee.id>` avec `updated_at` (lecture immédiate, revalidation en arrière-plan une fois par session ou après un délai), et **purger à la déconnexion**. L'événement `storage` (autres onglets) ou `BroadcastChannel` met à jour la barre latérale et l'accueil sans rechargement ; sur un autre appareil, la revalidation au chargement suffit (dernier écrit gagne, `updated_at`).
- L'accueil bureau, l'accueil mobile et la section « Mes favoris » du menu latéral appellent la même fonction ; seul le rendu (grille 4 colonnes, grille 3-4 icônes, liste) diffère. [PS pour le rendu, EF pour le module]
- Les préférences purement d'affichage du menu (accordéon ouvert, mode rail) restent locales (par appareil) : plan 8 demande de les « mémoriser », pas de les synchroniser ; les faire suivre le compte exigerait une colonne de plus. [AM]

### 4.6 Réordonnancement et accessibilité

Glisser-déposer au bureau et boutons « monter/descendre » (existent déjà sur Paramètres Station pour l'ordre de jaugeage : `NEXUS-Parametres-Station-v1.html`, section Réception carburant, commentaire du Data Dictionary v2.99). Réutilisable comme patron. [ER pour le patron]

---

## 5. Recherche actuelle (en bas de l'accueil)

| Élément | Détail | Nature |
|---|---|---|
| Champ | `#rechercheNexusInput` dans `#zoneRecherche` (`NEXUS-App-v1.html:1132-1141`), libellé « Que cherchez-vous à faire ? », icône `icon-recherche-24.png` | ER |
| Module | `nexus-recherche.js` : `PAGES_INDEX` (`:6`, 49 entrées), `normaliserRecherche` (sans accent, minuscules), `initRechercheNexus` (`:114`), `exempleRecherche` ; chargé aussi par Ma Progression ; l'accueil n'en est que le câblage (`NEXUS-App-v1.html:3468-3471`) | ER |
| Source des données | Tableau écrit à la main (L3), avec `role` (`manager`, `all`, `createur`), `forfait`, `danger`, `desc` ; pas de champ mots-clés ni d'identifiant de module | ER |
| Algorithme | Sous-chaîne (`includes`) de la requête normalisée dans `label + ' ' + desc` ; 8 résultats maximum (`slice(0, 8)`, `:149`) ; aucun classement, aucune pondération, aucun accent d'intention ; déclenché à chaque frappe (`:200`) | ER |
| Habilitations | Filtre au chargement : `role` (`estNiveauManager`, `est_createur`), pointage masqué si désactivé, Inventaire masqué au renfort ; forfait Professional : le résultat est affiché avec un badge et le clic ouvre le toast au lieu de naviguer ; Brief non inclus : idem ; `Pointage` grisé pour un manager si non requis (`:155-160`) | ER |
| Clavier | Aucun raccourci global ; aucune navigation par flèches ni sélection par Entrée ; pas de rôle ARIA `listbox`/`combobox` ; pas de fermeture par Échap (seul le menu ☰ en a une, `NEXUS-App-v1.html:2765`) | EF |
| Limites | Position en bas de page ; non disponible depuis les autres pages ; pas de dépendance au mode (le même champ sert employé et manager, `rechercheVisible` filtre les postes pompiste/caissière/renfort dans `nexus-menu-accueil.js:~92`) ; le rendu insère `requete` non échappée dans le message « Aucune page ne correspond à « … » » (`nexus-recherche.js:~152` : `innerHTML` avec la saisie), à corriger lors de la reprise ; badges et toasts avec emoji 💎 | EF |

Test sur les six exemples du plan (exécution du vrai `PAGES_INDEX` hors navigateur, comparaison sur `label + desc`) :

| Requête | Résultat actuel | Attendu par le plan | Écart |
|---|---|---|---|
| `caisse` | FDJ, Verify | Verify | Bruit (FDJ) |
| `marge` | Rapport NEXUS, Scanner NEXUS, Rayon | Produits | Produits non remonté (sa description est « Fiche complète par référence ») |
| `dlc` | aucun | Dates courtes | Absent des descriptions |
| `litrage` | aucun | Carburants Performance | Absent |
| `stock` | FDJ Performance, Scanner Stock, Imports | modules inventaire | Inventaire et Contrôle inventaire non remontés |
| `retard` | aucun | fonctionnalités concernées | Absent |

Également : `ean` renvoie Brief NEXUS et Traçabilité, sur sous-chaîne parasite (« référence », etc.) : la recherche par sous-chaîne sans limite de mot produit des faux positifs. [EF]

Pour ajouter Cmd/Ctrl+K : un écouteur global `keydown` sur `document` (modèle : `nexusRaccourciMenuValide`, `nexus-desktop.js:~850`, qui ignore déjà les champs de saisie et Alt ; ici, Cmd/Ctrl+K doit au contraire fonctionner même depuis un champ, avec `preventDefault`, donc à écrire avec un test propre). Il faut aussi : une fenêtre de recherche réutilisable (monté dans l'en-tête sur toutes les pages qui chargent `nexus-desktop.js`, pas seulement l'accueil), navigation flèches/Entrée/Échap, `role="combobox"` et `aria-activedescendant`, un champ `motsCles` par module dans le référentiel (« caisse », « DLC », « litrage », « retard »...), un classement (correspondance en début de libellé, puis mots-clés, puis description), et la **même** fonction de filtrage d'habilitation que le menu (1.7). Collision à vérifier : Ctrl+K est utilisé par certains navigateurs (focus de la barre d'adresse sous Firefox/Windows) ; `preventDefault` suffit généralement, mais à tester sur Safari, Chrome et Firefox. [EF]

La recherche élargie aux produits (EAN), employés, clients, décisions est une extension distincte (plan 9). [AM]

---

## 6. Icônes et composants réutilisables

### 6.1 Icônes de modules

| Ressource | Contenu | Nature |
|---|---|---|
| `nexus-icones.js` | Registre `NexusIcones` : `MODULES` (45 ids `mod-*`), `CATEGORIES`, `ROLES`, `img(id, taille)`, `appliquer()`, `svg(nom, taille)` ; `ICONES_V2 = true` (interrupteur de retour arrière) ; version simplifiée SVG « -24 » jusqu'à 24 px, WebP @1x/@2x/@3x au-delà (`:80-107`) | ER |
| `assets/icones/v2/` | 44 dossiers `mod-*` + familles `cat-*`, `role-*`, `causes`, `act-calculatrice` ; chaque dossier : SVG, WebP 48/96/144, SVG et PNG 24 px. Dossiers présents : accueil, admin, aide, apprentissage, assignations, boite-reception, brief, campagnes, capital, carburants, carburants-performance, centre-intelligence, cockpit, coach-fdj, comptes-clients, controle-inventaire, dates-courtes, evaluations, evolution, fdj, fdj-operations, fdj-performance, imports, inventaire, journal, missions, parametres, paye, planning, pointage, prise-de-poste, produits, progression, radar, rappels, rapport, rayon, reception-carburant, resultats, scanner, scanner-stock, tempo, tracabilite, verify | ER |
| `svg()` | Seulement 6 glyphes de trait (soleil, lune, clipboard-check, clipboard-list, list-checks, lock-keyhole), licence Lucide ISC (`docs/licences_icones.md`) | ER |
| `assets/icons/` (ancien pack PNG) | 105 fichiers, dont `05_ui/24px/menu.png`, `plus.png`, `fermer.png`, `modifier.png` ; encore référencés par L1 (`icon:`) comme repli | ER |

Icônes **manquantes** pour les modules du menu et de l'accueil :

| Module | Situation | Nature |
|---|---|---|
| Objectifs de la station | Id déclaré, dossier absent (voir 1.3) | PS |
| Paramètres Inventaire, Paramètres FDJ, Paramètres Comptes Clients | Icône générique « Paramètres » (`icon-parametres-24.png`, pas d'id) | PS |
| Jaugeage, Relevés d'index, Relevé des dates courtes | Pas d'id ; le menu employé les affiche sans icône (commentaire `nexus-menu-accueil.js:21`) | PS |
| Debug créateur | Emoji 🛠 (`NEXUS-App-v1.html:1606`) | PS |
| Équipe (barre inférieure), Menu (barre inférieure), Recherche, Profil, Notifications, Favoris (étoile) | Aucun id `mod-*` ; `assets/icons/05_ui/24px/menu.png` existe en ancien pack, la loupe est `icon-recherche-24.png` ; pas de glyphe `svg()` correspondant | PS (à produire dans la même famille, plan 12 interdit une famille concurrente) |
| Missions, Assignations, Planning, etc. | Présentes | ER |

### 6.2 Thème, jetons, composants

| Ressource | Statut | Où il est chargé | Nature |
|---|---|---|---|
| `nexus-theme.js` | Thème sombre/jour/auto, injecte `:root[data-theme="jour"]` ; auto = jour 6 h à 18 h dans le fuseau de la station ; réglage absent en vue bureau = sombre ; **menu de choix uniquement dans le menu ☰ de l'accueil** | Accueil et 29 pages | ER |
| Jetons | Deux familles : `--bg --panel --panel-raised --hairline --text --text-mid --text-dim --cyan --green --amber --red --gold` (accueil et pages historiques, `NEXUS-App-v1.html:26-33`, dupliqués dans chaque page et dans `nexus-theme.js:27-48`) ; et **`--t-*`** (`--t-bg --t-panel --t-raised --t-line --t-text --t-mid --t-cyan --t-green --t-amber --t-red --t-mono --t-sans`, définis dans `NEXUS-Objectifs-Station-v1.html:14-20`) utilisés seulement par Produits, Campagnes, Dates courtes, Objectifs, Import-Remplacement | Accueil : famille historique, **pas** `--t-*` | AM (laquelle de ces familles sert à la refonte ?) |
| `nexus-badge-etat.js` | Badges d'état par axe (gravité, traitement, action, qualification, priorité), couleurs `--nbe-*` clair/sombre, cibles tactiles 44 px en mobile (`:25-30`) ; aucun calcul | Accueil, Brief, Cockpit, Missions, Produits, Dates courtes, Centre d'Intelligence, Objectifs, Prise de poste... (11 pages) | ER |
| `nexus-mouvement.css` | Jetons de mouvement `--m-*` (durées, courbes, soulèvement carte 2 px, bouton 1 px, appui 0,98) | Brief, Objectifs, Produits, Tempo seulement (**pas** l'accueil) | ER (à charger), PS |
| `nexus-reveal.js` | Apparition progressive des sections | Brief, Produits seulement | ER |
| `nexus-vocabulaire.js` (1269 lignes), `nexus-vocabulaire-tarif.js` | Lexique des textes affichés ; ne contient pas de vocabulaire de navigation à ce jour | 14 pages (Cockpit, Produits, Rayon, Tempo, Campagnes...), pas l'accueil | ER |
| Polices | `IBM Plex Mono`, `IBM Plex Sans`, `Inter` via Google Fonts (`NEXUS-App-v1.html:19-21`) ; `--mono`/`--sans` ; l'accueil manager utilise aussi `font-family:'Inter'` dans les règles `.am-*` (`:458-474`) ; `Mono` pour étiquettes, date, statut (`:85`, `:103`, `:153`) | | PS |

### 6.3 Emojis natifs utilisés comme icônes fonctionnelles

Accueil (`NEXUS-App-v1.html`) :

| Lignes | Emoji | Usage | Statut |
|---|---|---|---|
| 846 | ☰ | Bouton menu de l'en-tête | à remplacer (PS) |
| 941, 946, 951, 956, 961, 966 | 🧭 📈 💰 🧾 📦 👥 | Cartes « Que voulez-vous faire ? » (`.intention-icon`) | fonctionnels, à remplacer ou à supprimer avec la refonte (PS, AM : la section est-elle conservée ?) |
| 972 | 🎯 | « Vous ne savez pas où commencer ? » | idem |
| 1188, 1249, 1329, 1359, 1427, 1598 | 📑 👥 ⛽ 📈 📊 ⚙ | Replis `data-nexus-ancien-emoji` pour Rapport, Comptes Clients, Carburants, Carburants Performance, FDJ Performance, Admin ; remplacés par le registre à l'exécution quand `ICONES_V2` est vrai | repli seulement (PS) |
| 1606 | 🛠 | Debug créateur, sans repli ni id | à traiter (PS) |
| 1825-1837 | 🟢 🟠 🔴 ⚪ | Pastilles d'état des axes de « Votre entreprise aujourd'hui » (`ICONE_STATUT`) | état par couleur seule : contraire au plan 6.3 (ne pas transmettre l'état uniquement par la couleur) ; `nexus-badge-etat.js` est le remplaçant (PS) |
| 2029, 2033 | 🔗 | Repli d'icône d'un raccourci sans icône | PS |
| 215 | 🔒 | Flèche d'une entrée verrouillée (`content:'🔒'`) | PS |
| 3401, 3444, 3484, 3499 | 💎 | Toasts et bannières de forfait | PS |
| 3857 | ⚠ | Bandeau de consultation externe | PS |
| 244, 1911 | ⌄ | Chevron de groupe | acceptable (caractère typographique) |

Menu latéral (`nexus-desktop.js`) : 📑 (`:64`), ⛽ (`:90`), 📈 (`:102`), 📊 (`:123`), 💶 (`:142`), 👥 (`:153`), 📥 (`:154`) en `emoji:` de repli (rendus seulement si le registre manque), 📱 (`:241`, bouton « Repasser en vue mobile »), 🖥️ (`:1014`, bouton « Vue bureau »), puce « • » (`:~822`).
Catalogue de raccourcis (`nexus-raccourcis-catalogue.js:40-54`) : 15 emojis (🧭 📑 🗂️ ⛽ 📈 📊 📦 ✅ 📓 💎 🔎 🧭 🧠 🧮 ⬆️) en repli, avec `module` renseigné pour tous (le registre est donc déjà la voix principale).
Recherche (`nexus-recherche.js:162`, `:192`) : ⚠ et 💎 dans les badges et toasts.
Paramètres Station (`:314-325`) : 🏠 👥 ⛽ 🔑 ⭐ 🏅 📥 🔗 ⚙️ sur les puces de navigation (hors périmètre de l'accueil, mais à traiter si « Mes favoris » y entre).

---

## 7. Habilitations, séparation des rôles et isolation des stations

### 7.1 Rôles

- Rôles stockés : `employees.role` ∈ {`caissier`, `pompiste`, `renfort`, `manager`, `gerant`, `vacataire`} (contrainte `employees_role_check`, baseline) ; `est_createur` est un booléen distinct.
- **Manager et gérant sont équivalents pour la navigation** : `nexusEstManager` (`nexus-auth.js:421`), `nexusRoleGestion` (`nexus-desktop.js:947`), `estNiveauManager` (`NEXUS-App-v1.html:3737`) et la totalité des gardes de page traitent les deux de la même façon (« gerant a les mêmes droits d'affichage que manager », commentaire `:3735`). Aucun module de menu n'est réservé au gérant. Différences réelles de comportement, hors navigation : message de panne de connexion du Brief (`NEXUS-Brief-v1.html:2351`), validation d'une politique tarifaire (le manager ne vérifie pas ce qu'il a saisi, `nexus-politique-tarifaire-ecran.js:1357`), origine « gérant » d'un objectif (`nexus-objectifs-ecran.js:58`). Si le plan attend des menus différents pour Manager et Gérant, **ce n'est pas dans le code actuel** : arbitrage. [AM]
- Employé : menu et recherche limités ; aucun accès aux pages de gestion (`nexusRequireGestion`, renvoi `?garde=gestion` avec message « Cet écran est réservé à la gestion »). Le menu latéral d'un employé est construit sur ses faits réels (`nexus-menu-faits.js`).
- Le plan ne modifie pas l'accueil Employé (plan 15) : le menu latéral employé, la barre inférieure (si elle s'y étend) et la recherche (déjà filtrée par poste) sont des points de contact à ne pas toucher sans décision.

### 7.2 Isolation multi-stations (sélecteur de station)

| Sujet | Réalité | Nature |
|---|---|---|
| Station d'un manager ou gérant | **Une seule** : `employees.site_id` (colonne unique, `NOT NULL`) ; `nexusRequireAuth` déconnecte localement un compte sans `site_id` (`nexus-auth.js:118`) | ER |
| Sélecteur de station | **N'existe pas** pour manager et gérant. Seul le créateur peut consulter un autre site depuis `NEXUS-Admin-Sites-v1.html` : écrit `nexus_site_consulte_createur` (`:413`), relu par `nexusRequireAuth` (`nexus-auth.js:120`) qui remplace `site_id` et pose `consultation_externe` ; bandeau d'alerte et « Revenir à mon site » sur l'accueil (`NEXUS-App-v1.html:3853-3862`) ; le consentement `sites.acces_createur_autorise` est contrôlé côté RLS (`je_suis_createur()` + `sites.acces_createur_autorise`), pas seulement par le bouton | ER |
| Ce qu'un « sélecteur » du plan 5.1 devrait donc être | (a) simple affichage du nom de la station pour manager et gérant (déjà fait : `#stationTitle`, `chargerMarqueSite`) ; (b) pour le créateur, un raccourci vers la consultation externe ; (c) un vrai sélecteur multi-stations pour un manager responsable de plusieurs sites exigerait une table de rattachement employé-site et de nouvelles politiques RLS : modification des données, hors périmètre sans décision | AM, MD |
| Contrôles côté code | `employee.site_id` est l'unique source de la station dans les requêtes de l'accueil (`SITE_HOME`, `NEXUS-App-v1.html` `initPosteManager`) ; les pages relisent `employee.site_id` après `nexusRequireAuth` | ER |
| Contrôles côté RLS | `current_employee_site_id()` filtre `station_config`, `employees`, `evaluations_employes`, etc. (`20260728140338`) ; créateur : lecture seule si consentement | ER |
| Banner photo par station | Liste explicite de sites dans `nexus-banniere-station.js:5` (présentation par site) | PS |
| Favoris et station | L'id de module n'est pas lié à une station ; le forfait Professional et le Brief sont **par station** : le filtre se fait à la lecture avec la station courante, y compris en consultation externe (le créateur voit alors les favoris filtrés selon le site consulté, ce qui est cohérent avec « jamais d'information d'une station non autorisée ») | EF |

La navigation reste inchangée par la RLS : les listes de modules ne sont pas filtrées par la base, seules les **données** le sont. Le refus d'une page non autorisée est une redirection de navigation, la protection des données reste la RLS.

---

## 8. Risques de régression (navigation, routes, accès directs, prise de poste)

| # | Risque | Cause constatée | Parade proposée |
|---|---|---|---|
| R1 | Régression sur les gardes d'accès en passant à un référentiel unique | Les gardes sont dans chaque page (`nexusRequireGestion` 50 pages, `nexusRequireProfessional` page par page), pas dans le menu ; l'affichage et la garde divergent déjà (Paye, tableau 1.4) | Le référentiel ne remplace jamais une garde ; épreuve de cohérence référentiel ↔ gardes (1.7 point 4) ; ne rien changer aux gardes sans arbitrage |
| R2 | Disparition d'entrées du menu latéral | L1, L2, L3 divergent ; une génération depuis un référentiel unique fera apparaître ou disparaître des entrées (Boîte de réception, Objectifs, Rayon, Centre d'Intelligence, Traçabilité) | Tableau 1.2 validé par le gérant avant génération ; épreuve comparant l'ancien et le nouveau jeu d'entrées |
| R3 | Perte du comportement manager exempté de la prise de poste | Le manager n'est jamais redirigé (`nexusPriseDePosteManquante`), l'employé oui ; un lien profond ou un favori vers une page « opérationnelle » (Tempo, Produits, Dates courtes...) ne pose pas de problème au manager, mais poserait un rebond à un employé | Réserver les favoris à manager et gérant ; ne pas toucher `NEXUS_PAGES_*` ; ajouter toute nouvelle page à l'une des listes (l'épreuve `test_acces_hors_service_20260916.js` l'exige) |
| R4 | Prise de poste et bouton de service | L'accueil manager gère deux états (« Commencer mon service opérationnel » / « Service en cours ... Changer de rôle / refaire ma prise de poste », `NEXUS-App-v1.html:3618-3631`) ; le libellé « Reprendre mon service » du plan n'existe pas dans le code ; `initParcoursManager` (`:2952`) lit le service du jour | Garder les liens, les états et `nexus-prise-de-poste.js` inchangés ; ne modifier que la présentation ; décider si un troisième libellé est voulu (AM) |
| R5 | Accès directs et signets | Toutes les pages sont adressables par leur nom de fichier ; les paramètres `?retour=`, `?ecran=`, `?ouvrir_date=` sont consommés par les écrans | Aucun renommage ni déplacement de page ; conserver les URLs actuelles ; si une page est ajoutée (Mes préférences), l'enregistrer dans `NEXUS_PAGES_CONSULTATION` |
| R6 | Barre inférieure et éléments fixes | Toast de forfait, barres d'action sticky (Cockpit, Inventaire, Paye...), bouton « Précédent », `menu-btn` par page, pages sans `nexus-desktop.js`, safe-area peu gérée hors accueil | Réserver la hauteur dans un jeton CSS unique ; auditer les 19 fichiers à éléments fixes ; commencer par l'accueil seul, étendre ensuite |
| R7 | Menu latéral : accordéon et modes rail/masqué | `nexus-desktop.js` mélange rendu, tooltips, loupe, curseur custom, rail, filament ; 30 épreuves le chargent ; l'accordéon et la section « Mes favoris » touchent `nexusConstruireSidebarHTML` et le mode rail (`display:none` des titres de groupes, `:384`) ; en mode rail les groupes deviennent des filets | Garder l'état rail/ouvert/caché (`nexus_menu_etat_v1`) intact ; faire de l'accordéon un état séparé ; tester la loupe (`nexusInstallerLoupeSidebar`) avec des groupes repliés |
| R8 | Entrée active et ouverture automatique de la catégorie | Comparaison de chemin par `.html` : ne fonctionne pas sur un hébergeur qui retire l'extension | Utiliser `NexusPage.identifiant` des deux côtés |
| R9 | Déconnexion déplacée dans le menu du profil | `menuLogout` est une entrée du menu ☰ (`nexus-menu-accueil.js:75`) branchée par `nexusLogout()` ; la déconnexion n'efface pas les caches locaux | Conserver l'identifiant `menuLogout` ou rebrancher ; purger les clés locales par utilisateur (favoris) |
| R10 | Thème | Le seul sélecteur de thème est dans le menu ☰ ; le supprimer sans le déplacer retire la fonction ; thème par défaut lié à la vue bureau | Prévoir sa nouvelle place (menu du profil ou Paramètres) avant de retirer le ☰ |
| R11 | Recherche | `rechercheVisible` et les règles par poste (Inventaire masqué au renfort, Pointage selon `pointage_actif`) sont dans `initRechercheNexus` ; un remplacement perd ces règles | Reprendre la fonction de filtre telle quelle, étendre seulement l'index |
| R12 | Station et forfaits | Filtrer les favoris sur un forfait lu une seule fois ; une erreur réseau fait traiter un site comme Professional (`nexus-forfait.js:104`, « ne bloque jamais sur une erreur réseau ») | Même tolérance à l'affichage, jamais d'effet sur la garde |
| R13 | Charge réseau et performance | Le menu latéral est sur 60 pages ; une lecture des favoris par page ajoute une requête partout | Cache local par utilisateur, revalidation, jamais de lecture bloquante du rendu |
| R14 | Raccourcis du site existants | `station_config.raccourcis` est utilisé en production par l'accueil (`chargerRaccourcisHome`) et réglé par les managers | Ne pas supprimer ni vider la colonne dans ce chantier ; décider de sa fin de vie par arbitrage |
| R15 | Pages sans `nexus-desktop.js` | Rayon, Centre d'Intelligence, Parametres-Rappels, Releves-Piste, Mon-Planning, Mon-Evolution n'ont pas la barre latérale | Les inclure au référentiel sans présumer d'un menu latéral présent ; vérifier avant de promettre « le menu est partout » |
| R16 | Fichiers modifiés par d'autres chantiers | `NEXUS-App-v1.html` (4168 lignes) et `nexus-desktop.js` (1020) sont partagés ; Production est servie brute par GitHub Pages | Lots petits, une branche par lot, épreuves de chaîne de scripts versionnés (`?v=`) |

---

## Questions pour le gérant

1. **Raccourcis du site** (`station_config.raccourcis`, 4 raccourcis par station, réglés dans Paramètres Station) : les remplace-t-on par les favoris personnels, les garde-t-on comme « propositions de la station » (lecture seule), ou les supprime-t-on après migration ?
2. **Rubrique Mes favoris** : section dans Paramètres Station (rapide, mais mélange réglages de station et réglages personnels) ou page dédiée de préférences personnelles (thème, vue, favoris) ?
3. **Table dédiée** : validez-vous le principe d'une table propriétaire `preferences_utilisateur` (une ligne par employé, RLS propriétaire, aucun accès manager, retour arrière par suppression de la table) ? Sinon, aucune alternative ne remplit « retrouvés sur les différents appareils ».
4. **Nombre maximal de favoris** : la limite actuelle est de 4 par station. Quelle limite par personne (8, 12, 16) ? Les favoris sont-ils uniques et sans doublon avec « Mes outils » d'aujourd'hui ?
5. **Équipe** dans la barre inférieure : vers quoi ? Résultats Équipe (Professional), Planning (Professional), une feuille listant le groupe Équipe, ou une autre cible ? Le groupe « Équipe » du menu ne contient aujourd'hui que Évaluations, Résultats et Paye.
6. **Tempo** dans la barre inférieure : Tempo exige le forfait Professional. Pour un site Essential, masque-t-on l'entrée, la verrouille-t-on, ou la remplace-t-on (Verify ? Rapport ?) ? Par ailleurs, Tempo est décrit dans le plan comme « objectifs et projections » alors que le produit le décrit comme « jours et périodes à renforcer » ; les objectifs sont dans « Objectifs de la station » : lequel doit figurer dans la barre ?
7. **Menu** sur mobile : un menu complet en accordéon (même référentiel que le menu latéral) convient-il, y compris pour les modules marqués Professional sur un site Essential (affichés verrouillés comme dans l'accueil, ou absents) ?
8. **Manager et gérant** : les deux ont aujourd'hui exactement les mêmes menus et gardes. Le plan attend-il une différence de navigation entre eux, et laquelle ? Si non, un seul profil « gestion » suffit pour les favoris.
9. **Sélecteur de station** : un manager ou un gérant n'a qu'une seule station. Le sélecteur sert-il uniquement au créateur (consultation externe), ou prévoyez-vous un manager multi-sites (qui exigerait une table de rattachement employé-site et de nouvelles politiques RLS, donc un lot de données distinct) ?
10. **Incohérences existantes à trancher** avant de générer les menus depuis un référentiel : Boîte de réception et Objectifs de la station (absents de l'accueil et de la recherche), Rayon et Centre d'Intelligence (absents du menu latéral), Paye (affichée Professional mais sans garde de forfait), Comptes Clients (Piloter à l'accueil, groupe propre dans le menu latéral). Quel est le bon état ?
11. **Recherche** : quels mots-clés métier voulez-vous couvrir en priorité (caisse, marge, DLC, litrage, stock, retard) ? Le résultat « Verrouillé Professional » doit-il rester visible dans la recherche et les favoris, ou être masqué pour un site Essential ?
12. **Bascule mobile/bureau** : la préférence reste-t-elle par appareil (comme aujourd'hui, mobile par défaut) ou doit-elle suivre le compte ? Souhaitez-vous une détection automatique de la largeur ?
13. **Thème et état du menu** : doivent-ils rester locaux (par appareil) ou suivre le compte comme les favoris ? Le sélecteur de thème, aujourd'hui dans le menu ☰ de l'accueil, doit aller où une fois le ☰ supprimé ?
14. **Section « Que voulez-vous faire ? »** (six cartes d'intention avec emojis, `NEXUS-App-v1.html:937-980`) : conservée en V2 (donc icônes à produire) ou retirée, puisque les favoris, la recherche et Pilotage couvrent l'intention ?
15. **Icônes** : acceptez-vous de produire dans la famille `assets/icones/v2` les icônes manquantes (Objectifs de la station, Paramètres par module, Jaugeage, Relevés d'index, Équipe, Menu, Recherche, Favoris, Profil, Notifications, Debug créateur), plutôt que d'utiliser des glyphes de trait Lucide pour l'interface ?
16. **Jetons** : la refonte s'appuie-t-elle sur les jetons historiques de l'accueil (`--bg`, `--panel`...) ou sur la famille `--t-*` déjà utilisée par les pages les plus récentes (Produits, Objectifs, Campagnes) ? Charge-t-on `nexus-mouvement.css` et `nexus-reveal.js` sur l'accueil ?
