# Pulse : mesure de l'ouverture (décompte statique et méthode)

Lot CONTRE-AUDIT-P1, point 7 (Guardian, commentaire 7972295318). **Mesure seulement : aucune optimisation, aucun code livré, documentation seule.**

**Le temps réel n'est pas mesuré.** Je n'ai ni navigateur ni base : tout ce qui suit est un décompte **statique** (lecture du code). Il donne l'ordre et la dépendance des appels et un nombre d'appels **minimum**, jamais un nombre de requêtes réseau réellement émises ni un temps jusqu'au contenu utile. Ces deux mesures sont à faire par Guardian avec la méthode de la section 4.

Page lue : `NEXUS-App-v1.html` (Pulse), dont le script principal est stocké dans `<script type="text/plain" id="nexus-script-principal">` (ligne 1985) et lancé par `nexus-demarrer-principal.js` en dernier script différé (lignes 1914 à 1985 et 4676). Lignes citées : celles du dépôt à la tête de `origin/production` au 22/12.

## 1. Chaîne d'ouverture, dans l'ordre (série)

Tout part de `nexusRequireAuth().then(...)` (`NEXUS-App-v1.html:4206`). Chaque étape ci-dessous **attend la précédente** (`await`), sauf mention contraire.

| # | Étape | Fichier et ligne | Appels (au minimum) | Mémoïsé ? |
|---|---|---|---|---|
| 0 | Chargement des scripts : bibliothèque Supabase depuis un CDN, une soixantaine de scripts différés | `NEXUS-App-v1.html:1914` à `1984` | 1 requête de script externe et une soixantaine de fichiers du site | non |
| 1 | Authentification : session, puis lecture de l'employé (`employees`, 6 colonnes) | `nexus-auth.js:118` (`nexusRequireAuth`) | 1 session locale, 1 lecture `employees` | non |
| 2 | `chargerPointageActif(site)` : lit `pointage_actif` | `NEXUS-App-v1.html:4221` et `2706` | 1 lecture `station_config`, **la première**, qui lit la ligne entière de la liste partagée (`nexus-station-config-lecture.js:19-27`) | **oui, par page et par site** : les lectures de colonnes suivantes (`2692` à `2744`) sont servies de cette lecture |
| 3 | `nexusServiceCourant(employee)` (si pas en consultation externe) : `shifts` du jour, `limit(5)` | `NEXUS-App-v1.html:4260`, `nexus-auth.js:1110-1118` | 1 lecture `shifts` | non |
| 4 | Fuseau de la station (si un rôle du jour existe) : `NexusStation.fuseauDeLaStation`, puis invitation d'inventaire | `NEXUS-App-v1.html:4299-4301` | 1 lecture (fuseau) + celles de `afficherParticipationInventaire` ; **non attendu** (`.then`, hors chemin) | fuseau : `nexus-station.js` (mémoïsation non vérifiée) |
| 5 | Branche manager (`estNiveauManager`) : `chargerPointageRequisManager`, puis `initPosteManager`, puis `initParcoursManager`, puis deux vérifications de forfait, puis `chargerPointageActif` **une seconde fois** | `NEXUS-App-v1.html:4359` à `4368` (`await` en série) | voir les sections 2 et 3 ; seul `initPosteManager` est détaillé | station_config : oui |
| 5 bis | Branche employé : `initAccueilEmploye` | `NEXUS-App-v1.html:4368`, `3471` | 1 `Promise.all` de 7 lectures (`3581-3607`) puis `dates_courtes_acces_caissier` (`3650`, après) | non |
| 6 | Hors chemin critique (lancés sans `await`) : marque du site (`sites`), rappel prix carburants, `import_cadence_etat`, recherche NEXUS | `4429`, `4479`, `4603`, `4617` | 1 + 1 + 1 | prix : via la lecture partagée de `station_config` |

## 2. Le bloc le plus lourd : `initPosteManager` (manager et gérant)

`NEXUS-App-v1.html:2535`, `Promise.all` à la ligne `2575` : **19 lectures lancées en parallèle** (tableau `2576` à `2595`). Elles partent ensemble, mais le contenu utile n'apparaît qu'**après la plus lente** (`Promise.all`). Tout ce qui suit s'exécute après (`2596`, `afficherHeureRecalcul`).

| Lecture (ligne) | Appels au minimum (fichier, ligne) |
|---|---|
| `calculerCandidatsHome` (2576) | `chargerProduitsLignes` lit `products` **par pages parallèles** (`nexus-conseiller-donnees.js`, `fetchAllRowsParallele`, option `partage`) : **nombre de requêtes proportionnel au nombre de lignes, non dénombrable statiquement** ; plus `nexusFuseauSite`, `NexusProduitsMesure.chargerNatures`, `NexusMargeOfficielle.charger` (`nexus-marge-officielle.js`) : **au moins 3 appels de plus**, non ouverts |
| `chargerValideesHome` (2577) | 1 : `journal_decisions` (`nexus-app-donnees.js:65`) |
| `chargerDomainesRadarHome` (2578) | 1 : `mission_completions` (`nexus-app-donnees.js:83`) |
| `chargerControlesVerifyRestants` (2579) | non ouverte (`nexus-conseiller-donnees.js` et `nexus-brief-donnees.js` portent la fonction) |
| `chargerMargePlusHome` (2580) | 4 : `products`, `produits_appel`, `marge_exceptions`, `journal_decisions` (`nexus-app-donnees.js:182` à `187`) |
| `lectureTempo` (2547, 2581) | `chargerConstatTempo` : non ouverte |
| `chargerMessagesAdvisor` (2582) | non ouverte |
| `chargerFavorisHome` (2583) | `NEXUS-App-v1.html:2362` : non ouverte |
| `chargerStatutCarburantsHome` (2584) | `nexusAujourdhuiStation`, **lecture large des litrages en tâche de fond** (`preparerLitragesPartages`, 120 jours en arrière et 7 en avant, `nexus-app-donnees.js:148-160`, **non attendue**), puis `chargerCarburantsBriefAvecFallback` (`nexus-brief-donnees.js`) : plusieurs lectures, non ouvertes |
| `chargerAlertesFdjNonVuesHome` (2585) | 1 : `fdj_alertes` (`nexus-app-donnees.js:171`) |
| `chargerSecteursSite` (2586) | `NEXUS-App-v1.html:2078` : non ouverte |
| `chargerCandidatsFdj` (2588) | 5 : `fdj_games`, `view_fdj_daily_summary`, `view_fdj_game_daily`, `fdj_locations`, `fdj_stock_movements` (`nexus-brief-donnees.js:539` à `543`) |
| `chargerCandidatsCaisse` (2589) | non ouverte |
| `chargerRappelsPulse` (2591) | 1 : `rappels` (`nexus-app-donnees.js:221`) |
| `chargerControlesAValider` (2592) | `nexusAujourdhuiStation` puis `lireQuartsDuJour` (`nexus-conseiller-donnees.js`) : partagé « une seule fois par page » d'après le commentaire de `nexus-app-donnees.js:229-246` ; **à vérifier** |
| `chargerMissionsRestantes` (2593) | 2 : `mission_catalog`, `mission_completions` (`nexus-brief-donnees.js:831-832`) |
| `chargerAlertesInventaireOuvertes` (2594) | 1 : `inventaire_alertes`, en comptage seul (`nexus-brief-donnees.js:795`) |
| `chargerAlertesInventaireCritiquesOuvertes` (2595) | 1 : `inventaire_alertes`, en comptage seul (`nexus-brief-donnees.js:813`) |

**Minimum compté dans ce bloc : 16 appels explicites** (1 + 1 + 4 + 1 + 5 + 1 + 2 + 1 + 1), **plus** les fonctions « non ouvertes » (8) et les pages de `products`. Ce chiffre est un plancher, pas une mesure.

## 3. Ce que le décompte montre, sans l'avoir mesuré

1. **Série avant le parallèle** : la chaîne `4221` (station_config) → `4260` (shifts) → `initPosteManager` ne commence ses 19 lectures qu'après les deux premières et l'authentification. Le premier contenu utile attend donc : auth, `station_config`, `shifts`, puis la plus lente des 19 lectures. C'est une hypothèse de structure, **à confirmer par le temps réel**.
2. **Série après le parallèle** : après `initPosteManager`, `initParcoursManager` (`4361`), `verrouillerNavForfait` et `verrouillerNavBriefNexus` (`4362` à `4366`) sont attendus **l'un après l'autre**. Chacun peut ajouter une lecture ; leur contenu n'est pas ouvert ici.
3. **Lecture répétée** : `chargerPointageActif` est appelé deux fois (`4221` et `4404`). La seconde est servie de la lecture partagée de `station_config` si l'appel est mémoïsé comme le montre `nexus-station-config-lecture.js:19-35` (**1 seule requête attendue**, à confirmer sur le réseau).
4. **Mémoïsé** : `station_config` (une lecture par page et par site, 13 colonnes de la liste `COLONNES`, `nexus-station-config-lecture.js:19`), `produits partagés` (option `partage: true`), litrages carburants (`preparerLitragesPartages`), `audits_caisse` du jour (`lireQuartsDuJour`, commentaire). Non mémoïsé d'après ce que j'ai lu : `shifts`, `employees`, `journal_decisions` (lu **deux fois**, `nexus-app-donnees.js:65` et `:187`), `mission_completions` (lu deux fois, `:83` et `nexus-brief-donnees.js:832`, avec des filtres différents), `inventaire_alertes` (deux comptages, `795` et `813`).
5. **Hors chemin critique** : la marque du site (`4429`), le rappel des prix, `import_cadence_etat`, l'invitation d'inventaire et la recherche ne sont pas attendus ; `initGroupes` attend au plus 2,5 s `import_cadence_etat` (`4617`, `Promise.race`).

## 4. Méthode de mesure pour Guardian (banc, puis Test ; aucune écriture)

À faire en **deux profils** : un gérant (branche manager, la plus lourde) et un employé (branche `initAccueilEmploye`), même site, même heure, trois essais chacun, en notant le médian.

1. **Compter les requêtes** (ouverture à froid, puis à chaud). Navigateur de bureau, onglet Réseau, cache désactivé pour l'ouverture à froid, filtre `supabase` : relever (a) le nombre de requêtes vers l'API, (b) le nombre de requêtes vers le CDN et vers le site, (c) le nombre de requêtes **par table** (`/rest/v1/<table>`) et par fonction (`/rest/v1/rpc/<nom>`), (d) les appels **en double** (même URL et mêmes paramètres). Exporter le HAR. **Le HAR contient des jetons et des identifiants : ne le joindre à aucun commentaire public.**
2. **Pour séparer série et parallèle** : dans le HAR, relever pour chaque requête l'heure de départ ; deux requêtes qui partent à moins de 50 ms l'une de l'autre sont parallèles. Reporter la **chaîne la plus longue** (nombre de requêtes qui partent chacune après la fin de la précédente), c'est le vrai plancher du temps d'ouverture.
3. **Temps jusqu'au contenu utile**. Définition à fixer avant de mesurer, par exemple : l'instant où les cartes de « Votre entreprise aujourd'hui » portent une valeur et non plus l'état d'attente (`data-state="wait"` retiré, `nexus-skeleton.js`). Je n'ai pas cherché de repère de performance déjà posé dans le code ; mesurer avec l'observation de la page (`MutationObserver` sur la racine des cartes jusqu'au retrait de l'attribut `data-state="wait"`) en notant `performance.now()` depuis `navigationStart`. Relever aussi le premier rendu (`first-contentful-paint`). Ces deux temps sont des **observations de banc**, à ne pas écrire dans le code.
4. **Banc puis Test** : mêmes mesures sur le banc, puis sur Test (réseau et données réels), et noter la **taille des réponses** de `products`. Le banc ne dit rien du temps réel d'une station : il ne sert qu'à compter les requêtes.
5. **Réseau dégradé** : répéter avec la limitation « 4G lente » du navigateur ; la mesure utile est le rapport entre le temps nominal et le temps dégradé.
6. **Aucune écriture** : ne cliquer ni sur « Valider » ni sur un rappel ; le seul `upsert` présent à l'ouverture (`NEXUS-App-v1.html:4521`) est sur action de l'utilisateur, non à l'ouverture.

## 5. Ce que je n'ai pas pu établir

- **Le temps réel** (premier rendu, contenu utile) : **non mesuré**, ni sur le banc ni sur Test.
- **Le nombre réel de requêtes réseau** : seuls 16 appels explicites sont comptés ; 8 fonctions de `Promise.all` et plusieurs étapes en série (`initParcoursManager`, `verrouillerNavForfait`, `verrouillerNavBriefNexus`, `afficherParticipationInventaire`) ne sont **pas ouvertes** ; le nombre de pages de `products` dépend des données.
- **Les appels indirects** (lecture dans un module chargé dynamiquement, `fetch` dans une bibliothèque) : recherche par texte sur `from(`, `rpc(` et `fetch(`, donc un appel construit autrement m'a échappé.
- **La branche employé** : comptée seulement au niveau de ses 7 lectures (`3581-3607`), non détaillée.
- **Quelle branche l'accueil prend pour un manager qui est aussi en consultation externe** : non tracée.
- **La mémoïsation de `nexusFuseauSite` et `nexusAujourdhuiStation`** : non vérifiée, ils sont appelés par plusieurs lectures.
