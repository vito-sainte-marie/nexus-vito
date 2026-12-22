# Fiche : MULTISITE-OUVERTURE, préparer l'ouverture d'un second site

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 pour la forme, 12.4 « un seul calcul, une seule voix », 12.3 pour les états de donnée, 12.10 pour la chaîne règle, épreuve, mutants). Demande : décisions du gérant du 21/12/2026, rapportées par Guardian (commentaire 7932035455 de #409).

**Nature du document.** Documentation seule. Aucun code, aucune migration écrite, aucun accès à la base, aucune lecture de Production. Arbre lu : `origin/production` au moment de la rédaction (tête `9bd4c603`). Tout ce que la base contient réellement (colonnes, droits, lignes) est **non mesuré** ici : je lis les fichiers du dépôt, jamais l'état des bases. Là où une affirmation dépend de la base, la fiche le dit.

**Désignations.** « Le site pilote » est le site déjà en Production. « Le second site » est celui qu'on ouvre. Aucun nom de station, aucune coordonnée, aucun chiffre réel n'est repris. Les identifiants de site littéraux du code sont désignés par leur rôle (« l'identifiant du site pilote »), avec le fichier et la ligne.

**Règle de calendrier du gérant.** Rien en Production avant l'inventaire du 23/12. Toute la section 3 le respecte : aucun lot n'est démarrable avant, la conception et l'audit seuls le sont.

**Plan.** 0 résumé, 1 audit fichier par fichier (une sous-section par décision du gérant), 2 migrations proposées (non écrites), 3 découpage en lots, 4 décisions ouvertes pour le gérant, 5 maquettes à produire et spécification pour l'agent des pages, 6 ce que je n'ai pas pu établir, 7 points où l'audit trouve plus que la liste du gérant.

---

## 0. Résumé

1. **Les cinq décisions du gérant se traduisent par trois colonnes et une table**, toutes du côté `station_config` (réglage de station, écrit par un manager ou un gérant du site) : `enseigne`, `territoire`, `station_pompes` (table), et une lecture des cuves qui cesse de se replier sur celles du site pilote. Rien n'oblige à toucher `sites`, dont l'écriture est réservée au créateur.
2. **La décision 3 (pompes) est la plus lourde** : cinq contraintes CHECK fixes de `carburant_index_valeurs` encodent la disposition du site pilote (pompes 1 à 5, GNR seulement sur la pompe 5, 6 chiffres sauf GNR à 7). Je recommande une table de configuration **référencée par clé étrangère composite** plutôt qu'une fonction dans un CHECK ou un déclencheur : la clé étrangère ne demande aucun droit d'exécution à l'écrivain et ne peut pas être contournée par une écriture directe (section 2.3).
3. **La décision 4 (cuves) est partiellement déjà vraie** : on peut désactiver un produit, mais on ne peut **ni ajouter ni retirer une cuve**, et les trois produits (gasoil, sans plomb, GNR) sont une liste fixe de l'écran. Le repli sur `CUVES_PAR_DEFAUT` existe, et **personne ne lit le drapeau `parDefaut`** qui devait le signaler : le repli est donc silencieux partout où il agit. Quatre lecteurs se replient, quatre ne se replient pas : le même site sans configuration est compris différemment selon l'écran (section 1.4).
4. **La décision 5 (ouverture d'accès du créateur) repose sur une contradiction du dépôt** : une migration rend `sites.acces_createur_autorise` immuable pour toute identité authentifiée, alors que la page Admin Sites contient un bouton qui l'écrit et que la procédure de mise en route dit que « le créateur la pose ». Selon l'état réel de la base, ce bouton échoue (section 1.5).
5. **Le dépôt contient plus de constantes de site que la liste du gérant** : une copie de la règle de TVA du site pilote **dans une fonction SQL** (`produits_confirmation_tva`), des fêtes et vacances insérées à la main pour un seul site, un fuseau écrit en dur dans plusieurs fonctions et plusieurs fichiers JavaScript, une tâche planifiée du simulateur de caisse liée à l'identifiant du site pilote, et des pages avec un repli sur ce même identifiant (section 7).
6. **Avant l'inventaire du 23/12, rien ne se fait en Production.** Après, l'ordre recommandé est : sécurité (lot S, dont S1 peut partir le 24/12 au matin), puis réglages portés par `station_config` (lots E, T), puis cuves (lot C), puis pompes (lot P), puis pages (lot A). Estimations relatives en section 3.
7. **Les huit questions de la section 4 sont décidées par le gérant (22/12).** Conséquences : le lot P est **dans le périmètre** (le second site a une piste avec relevés d'index dès l'ouverture) ; la TVA porte sur le territoire Martinique dans les deux copies (JavaScript et SQL) ; les fériés du second site sont repris ; la contrainte d'unicité du prénom se pose en base sans nettoyage préalable (aucun doublon constaté en lecture seule le 22/12). Les cuves du site pilote sont déjà configurées en base avec ses propres réservoirs : **rien à réécrire**, son écran ne passera pas en « Cuves à configurer ». Le second site a une cuve de sans plomb et une cuve de gasoil, **sans GNR** : la section 1.6 liste ce que le code suppose encore et le cas d'essai d'acceptation des lots C et P. La disposition des pompes du second site est établie (section 1.7) : une pompe peut porter plusieurs produits, le site déclare deux pompes sans pompe inactive, la fenêtre Decenium de huit lignes en compte quatre qui ne correspondent à aucune pompe et ne sont jamais demandées, pas de GNR.

---

## 1. Audit fichier par fichier

### 1.1 Décision 1 : l'enseigne par station

**Aujourd'hui.**

- `nexus-banniere-station.js:10` : `SITES_BANNIERE_VITO = ['<identifiant du site pilote>']`. La liste fermée de sites est le seul critère. La ligne 11 ajoute un site d'aperçu de recette (`SITE_APERCU_BANNIERE`), ouvert seulement avec `?apercu_banniere=1`.
- `nexus-banniere-station.js:29-31` : `siteAvecBanniere(siteId, apercu)` est le point de décision. La ligne 94 (`html(siteId, o)`) l'appelle en tête : **tout appelant de `html()` hérite de la liste**. Un seul endroit à changer pour la décision.
- Trois pages appellent `siteAvecBanniere` directement, sans passer par `html()` : `NEXUS-Tempo-v2-Pompistes.html:346`, `NEXUS-Tempo-v2-PisteBoutique.html:386`, `NEXUS-FDJ-Manager-v1.html:7141`. Quatre autres passent par `html()` : `NEXUS-Paye-v1.html:836`, `NEXUS-Tempo-v2.html:732`, `NEXUS-Cockpit-v2.html:2622`, `NEXUS-Inventaire-Manager-v1.html:3825` (ces deux dernières avec des photos propres à la page).
- La photo est fixée par le nom de fichier : `nexus-banniere-station.js:23` retourne `assets/accueil/accueil-station-vito` suivi de `-nuit` selon le thème. Le dépôt ne contient que les six fichiers de cette photo dans `assets/accueil/`. Aucune photo d'une autre enseigne n'existe.
- Le commentaire de tête (lignes 6 à 9) dit déjà la voie : « une donnée par site ou enseigne, un écran de Réglages et une migration : décisions de Frédéric ». C'est ce que la décision 1 tranche.
- `sites.logo_url` et `sites.couleur_accent` existent (baseline, lignes 992 à 999) et sont lus par `NEXUS-Cockpit-v2.html:2641 et 2677` (logo) et édités par `NEXUS-Admin-Sites-v1.html:244 et 256`. Ce sont des champs du créateur, pas une enseigne. **Je ne recommande pas de les détourner** : une enseigne est un choix dans une liste fermée, un logo est une URL libre.

**Où stocker.** Ni `sites` ni une nouvelle table : `station_config.enseigne`.

| Critère | `sites` | `station_config` (recommandé) |
|---|---|---|
| Qui écrit | le créateur seul (`createur_update_sites`, migration `20260728140338`, lignes 466 à 473) | un manager ou un gérant du site (politiques `upsert_station_config_manager` et `update_station_config_manager`, même migration, lignes 484 à 489) |
| Exigence du gérant | « réglé dans Paramètres station » | satisfaite sans nouvelle politique |
| Ligne existe toujours | oui (la ligne de site précède tout) | **non** : `station_config` peut n'avoir aucune ligne (c'est dit dans `20260905131500`, l'en-tête, pour le fuseau) |
| Lecture à l'ouverture | déjà lue par `nexus-auth.js:243` (nom) | déjà lue, mémoïsée, par `nexus-station-config-lecture.js:17` (liste `COLONNES` fixe) |

Le second critère est le seul point contre `station_config` : une ligne absente veut dire « aucune enseigne », ce qui est précisément le comportement voulu (pas de bandeau) et non un repli. L'écriture par upsert (`on conflict (site)`) crée la ligne au premier réglage, comme le font déjà les cuves (`NEXUS-Parametres-Station-v1.html:3005`).

**Lecture synchrone.** `html()` est synchrone. L'enseigne doit donc être connue avant le rendu : ajouter `'enseigne'` à `COLONNES` de `nexus-station-config-lecture.js:17` (même lecture mémoïsée, aucune requête de plus) et la transmettre à `siteAvecBanniere`. **Coût à mesurer** : cette liste est celle que les épreuves de performance de l'accueil figent (`test_performance_accueil_20261213.js:24`). Une colonne de plus change l'épreuve, pas le nombre de requêtes.

**Le site pilote reçoit son enseigne actuelle par migration, sans changement visible** : une mise à jour d'une ligne (le site pilote), conditionnelle comme les migrations `20261110120000` et `20261218100000` (qui testent l'existence du site avant d'écrire, ce que la base de Test n'a pas). La clé de cette enseigne correspond au préfixe du fichier de photo existant.

**Liste fermée ou texte libre.** Recommandation : liste fermée dans un fichier de lexique (clé, libellé, préfixe de photo), reflétée par un CHECK. Ajouter une enseigne exige alors une migration et une photo, ce qui est le bon rythme (une photo sans enseigne ou l'inverse est un défaut visible). Décidé le 22/12 : liste fermée (section 4.1).

### 1.2 Décision 2 : la TVA liée à un territoire

**Aujourd'hui.**

- `nexus-tva-regles-pilote.js:12` : `SITE_PILOTE`. Ligne 32 à 36 : `regleDeRayon(row, site)` retourne `null` pour tout site qui n'est pas le pilote. Ligne 37 : l'API exporte `SITE_PILOTE`.
- `nexus-politique-tarifaire-ecran.js:111-112` lit `SITE_PILOTE` et `TVA_CONFIRMATIONS_PILOTE` du module ; ligne 125 : `if (S.site === SITE_PILOTE)`, ajoute les règles au contexte tarifaire.
- `nexus-produits-mesure.js:10` charge le même module et la ligne 319 appelle `TR.regleDeRayon(r, site)`.
- **Une copie dans la base, hors de la liste du gérant** : `supabase/migrations/20261201100000_produits_s2.sql`, fonction `produits_confirmation_tva` (déclarée ligne 181, SECURITY DEFINER, `stable`). Ligne 202 : `if p_site <> '<identifiant du site pilote>' then return; end if;`, puis les mêmes rayons et les mêmes taux que le fichier JavaScript, avec la date du 18/11/2026 écrite en dur. C'est la même règle écrite deux fois : elle contredit 12.4 (« un seul calcul, une seule voix ») et elle bloquerait le second site même si le JavaScript était corrigé.
- Le registre `produits_tva_confirmations` passe toujours avant (même fonction, lignes 192 à 198, et en-tête de `nexus-tva-regles-pilote.js`). Il est par site : rien à changer.

**Un champ territoire existe-t-il ?** Non. Recherche du mot « territoire » dans le code, les migrations et les pages (hors tests et docs) : aucune occurrence. Les éléments voisins existent et sont par site :

| Élément | Où | Nature |
|---|---|---|
| Fuseau IANA | `sites.timezone` (`20260905131500`, NOT NULL) ; lecture `nexus-station.js:68-94` | par site, sans repli |
| Académie scolaire | `station_config.academie_scolaire` (`20261110110000`, liste fermée de 36, null = non suivie) | par site, optionnel |
| Calendrier du site | `inventaire_calendrier_site` (`20260819022828:62`), fériés et vacances | par site, **insérés à la main** pour le site pilote seulement |
| Calcul des fériés | `nexus-calendrier-site.js:5, 17, 48` : « les 12 de la Martinique + Vendredi saint + Victor Schœlcher » | le calcul est écrit pour la Martinique, pas paramétré |

**Pourquoi ne pas déduire le territoire de l'existant.** Le fuseau ne le détermine pas (plusieurs territoires partagent un fuseau), l'académie est optionnelle et vaut « non suivie » pour un site qui ne suit pas le calendrier scolaire. Recommandation : un champ explicite `station_config.territoire`, liste fermée (clé et libellé dans un lexique, CHECK identique), valeur initiale `martinique` pour le site pilote, **sans défaut de colonne** (un défaut serait précisément le repli silencieux que la fiche cherche à retirer ailleurs).

**Ce que le territoire pilote.**

1. Les règles de TVA de rayon (fichier JavaScript et fonction SQL) : `regleDeRayon(row, territoire)`, `produits_confirmation_tva` lit le territoire du site au lieu de comparer à l'identifiant.
2. Le calcul des fériés de `nexus-calendrier-site.js` (aujourd'hui Martinique seule). Hors de la demande du gérant, signalé en section 7.
3. Aucune règle de taux ne change : la liste de rayons et les taux restent ceux du 18/11/2026. Un territoire sans règles retourne `null` comme aujourd'hui un site qui n'est pas le pilote (même comportement, pas de taux inventé).

**Nom du fichier.** `nexus-tva-regles-pilote.js` garde son nom dans un premier temps : le renommer touche toutes les pages qui le chargent et leur `?v=` (règle du dépôt : un changement de version d'un script partagé s'applique à toutes les pages qui le chargent) et les épreuves qui lisent le nom (`test_tva_regle_unique_20261121.js:39`). Un renommage est un lot de nettoyage séparé, jamais dans le lot de sécurité.

### 1.3 Décision 3 : les pompes configurables

**Aujourd'hui (JavaScript).**

- `nexus-releves-piste.js:107-109` : le commentaire dit déjà « dette multisite, lot C3 ». Lignes 110 à 112 : `ORDRE_PHYSIQUE` (pompes 1 à 4 avec deux produits chacune dans un ordre propre, pompe 5 avec le seul GNR). Ligne 113 : `POMPES = [1, 2, 3, 4, 5]`. Ligne 114 : `CLE_GNR = '5-GNR'`. Ligne 117 : `ORDRE_DECENIUM`, neuf lignes dont le GNR en troisième position. Ligne 119 : `LIGNE_DECENIUM`, la pompe 5 est lue sur la ligne « 1 GNR » de Decenium. Lignes 122 à 123 : l'ordre de recopie dérive de `ORDRE_DECENIUM`.
- Ligne 163 : `if (cle === CLE_GNR)` fixe 7 chiffres sans troncature ; les autres lignes sont à 6 chiffres. Lignes 189, 202, 241 : les boucles passent par `POMPES` et `ORDRE_PHYSIQUE`. Ligne 315 : toutes ces constantes sont exportées.
- Page : `NEXUS-Releves-Piste-v1.html:108` (`DERNIERE_POMPE = Math.max(...R.POMPES)`), `:219 et :224` (pompes complètes), `:270` (référence GNR, exclut la clé GNR). La page lit et écrit `carburant_index_valeurs` en direct (`:201, :236, :253, :264, :276, :442`).

**Aujourd'hui (base).**

- Table `carburant_index_valeurs` (`20261016230000:112-127`) : `pompe smallint`, `produit text`, `valeur_sept_chiffres`, `valeur_decenium`, `troncature_sans_perte`, clé unique `(releve_id, pompe, produit)`. Le site est copié de la déclaration parente par un déclencheur BEFORE INSERT (`:135-147`).
- `20261220120000_gnr_releves_piste_pompe5.sql` (lignes 27 à 46) a posé les cinq contraintes qui encodent le site pilote : `carburant_index_valeurs_pompe_check` (pompe de 1 à 5), `..._produit_check` (GO, SP ou GNR), `..._pompe5_gnr_check` (`(pompe = 5) = (produit = 'GNR')`), `..._valeur_decenium_check` (7 chiffres pour GNR, 6 sinon), `..._gnr_sans_troncature_check` (GNR : valeur Decenium égale à la valeur à sept chiffres). La fonction `carburant_index_corriger_valeur` (ligne 72 de cette migration) code en dur le même choix entre 6 et 7 chiffres.
- Politique d'insertion `ecriture_pompiste_ou_manager` (`20261016230000:163-180`) : insertion par la personne du jour ou un manager, **directement sur la table**, sans passer par une fonction. Aucune politique UPDATE ni DELETE (append-only voulu).
- `carburant_index_marquer_recopiee` ne filtre ni pompe ni produit (en-tête de `20261220120000`) : rien à changer.

**Configuration proposée (donnée, pas code).** Une table `station_pompes`, une ligne par pistolet :

| Colonne | Sens |
|---|---|
| `site`, `pompe`, `produit` | clé (unique) ; `produit` dans la liste des carburants connus |
| `rang_physique` | position du pistolet sur la pompe, de gauche à droite |
| `position_decenium` | rang de la ligne dans la fenêtre « Volumes Carburant » (unique par site, **sans obligation d'être continu** : les rangs que ne porte aucune pompe sont les lignes sans pompe, section 1.7) |
| `ligne_decenium` | libellé de la ligne Decenium **seulement si elle diffère de la pompe physique** (null sinon) : c'est là que vit « pompe 5 sur la ligne 1 GNR » |
| `chiffres_decenium` | nombre de chiffres de la ligne, **saisi par ligne** dans Paramètres Station, sans valeur supposée par produit |
| `sans_troncature` | vrai si la valeur Decenium est la valeur à sept chiffres |

Les constantes du fichier JavaScript deviennent le **jeu initial du site pilote**, inséré par migration, identique caractère pour caractère, avec une épreuve avant et après (section 2.3).

**Comment les contraintes de `carburant_index_valeurs` suivent la configuration, avec risques par option.**

| Option | Principe | Pour | Contre et risques |
|---|---|---|---|
| A. CHECK appelant une fonction qui lit `station_pompes` | la contrainte devient `check (nexus_pompe_valide(site, pompe, produit, ...))` | une seule ligne | **exige EXECUTE de l'écrivain sur la fonction** (un pompiste insère : s'il n'a pas EXECUTE, l'insertion échoue pour une raison étrangère à la donnée), une contrainte qui lit une autre table n'est pas vérifiée quand cette table change, sauvegarde et restauration peuvent rejeter des lignes valides, PostgreSQL déconseille ce usage. **Je la déconseille.** |
| B. Déclencheur BEFORE INSERT lisant `station_pompes` | le déclencheur existant qui copie le site fait aussi la vérification | pas de droit à accorder si SECURITY INVOKER (la lecture de `station_pompes` suit le site de l'écrivain) | la vérification dépend de la RLS de lecture de `station_pompes` : un lecteur sans droit verrait zéro ligne et **refuserait tout** (échec fermé, mais peu lisible) ; un déclencheur ne couvre pas les lignes déjà écrites ; il faut le même contrôle dans `carburant_index_corriger_valeur`. Faisable, deuxième choix. |
| C. Clé étrangère composite vers `station_pompes` (recommandée) | `carburant_index_valeurs` porte `chiffres_decenium` ; `foreign key (site, pompe, produit, chiffres_decenium) references station_pompes (site, pompe, produit, chiffres_decenium)` ; CHECK structurels qui ne dépendent plus de la disposition (`valeur_decenium ~ '^[0-9]+$'` et longueur égale à `chiffres_decenium`) | la clé étrangère est vérifiée **avec les droits du propriétaire de la table** : aucun EXECUTE ni SELECT demandé à l'écrivain ; elle ne se contourne pas par une écriture directe (le cas de la page actuelle) ; elle protège aussi quand la configuration change (suppression refusée tant qu'une valeur la référence) | ajout d'une colonne à une table append-only : renseignement des lignes existantes par la migration (écriture de propriétaire, hors RLS) et **vérification préalable qu'aucun déclencheur d'immuabilité ne la refuse** (même piège que la cascade qui déclenche le déclencheur d'immuabilité) ; `site` est copié par un déclencheur BEFORE INSERT, donc connu au moment du contrôle de clé étrangère (les clés étrangères sont vérifiées après les déclencheurs BEFORE) ; une `unique_violation` possible à l'ajout de `unique (site, pompe, produit, chiffres_decenium)` si la configuration du site pilote était saisie avec deux longueurs |
| D. Remplacer l'insertion directe par une fonction SECURITY DEFINER | une fonction `carburant_index_declarer(...)` qui valide, insère, et la politique d'insertion est retirée | contrôle le plus complet, une seule voix | **change le chemin d'écriture de la page** (la page insère directement aujourd'hui) ; une fonction DEFINER de plus à auditer (la règle du lot de sécurité DEFINER est d'en ouvrir le moins possible) ; refonte de `NEXUS-Releves-Piste-v1.html`. Plus tard, pas dans ce lot. |

**Recommandation : C.** Elle ne demande aucun droit d'exécution, ne rouvre aucune fonction DEFINER, ne change pas le chemin d'écriture, et fait de la configuration une dépendance réelle des données. Le point à instruire avant d'écrire : le renseignement de `chiffres_decenium` sur les lignes existantes et l'absence de déclencheur qui s'y oppose (à lire sur la base de Test par Guardian, je ne l'ai pas lu).

**`carburant_index_corriger_valeur`** (corps de `20261220120000:48-110`) doit lire `chiffres_decenium` de la ligne corrigée au lieu de comparer à `'GNR'`. C'est une fonction existante (DEFINER) : remplacée par un `create or replace` de signature identique, sans élargir ses droits.

**Équivalence avant et après.** L'épreuve de la décision : pour le site pilote, l'ensemble des triplets acceptés (pompe, produit, longueur Decenium) par l'ancien jeu de contraintes et par la nouvelle configuration est **identique**, et les constantes JavaScript (`POMPES`, `ORDRE_PHYSIQUE`, `ORDRE_DECENIUM`, `LIGNE_DECENIUM`) reconstruites depuis la configuration égalent les constantes d'origine. Les mutants (règle 12.10) : une ligne de configuration modifiée (position, longueur, ligne Decenium), une ligne retirée, deux positions identiques, un pistolet inactif accepté.

### 1.4 Décision 4 : les cuves

**Peut-on ajouter ou retirer une cuve, activer ou désactiver un produit dans « Cuves & capacités carburants » ?**

- **Activer ou désactiver un produit : oui.** Une case `actif` par produit (`NEXUS-Parametres-Station-v1.html:2975`, lecture ; `:2990`, enregistrement).
- **Ajouter ou retirer une cuve : non.** La liste des cuves d'un produit est celle de la configuration lue ou de `CUVES_PAR_DEFAUT` : l'écran fait `base.cuves.map(...)` (`:2964, :2990`). Il édite le libellé et la capacité des cuves existantes, il n'en crée aucune.
- **Ajouter un produit : non.** `ORDRE_CARBURANTS = ['go', 'sp95', 'gnr']` est une liste fixe de l'écran (`:2887`). Un produit hors de ces trois n'a pas d'écran de réglage.
- L'enregistrement écrit `station_config.cuves_carburants` par un upsert qui ne cite que cette colonne (`:3005-3007`) : chaque réglage garde son écrivain, bon point à conserver.

**Où `CUVES_PAR_DEFAUT` agit.** `nexus-carburant-donnees.js:585-589` : trois produits, le gasoil en deux cuves de capacités différentes, le sans plomb et le GNR en cuve unique ; c'est la description du site pilote (le commentaire des lignes 579 à 584 le dit). `chargerCuvesConfig` (`:590-595`) retourne cette valeur dans **deux cas** : erreur de lecture, et ligne absente ou colonne vide. Elle retourne aussi un drapeau `parDefaut: true`. **Aucun appelant ne lit ce drapeau** : recherche de `parDefaut` dans tout le code hors tests, seules les trois lignes de `nexus-carburant-donnees.js` le citent.

**Les lecteurs, deux familles.**

| Lecteur | Fichier et ligne | Se replie sur le défaut du site pilote ? |
|---|---|---|
| Brief carburant | `nexus-brief-donnees.js:175` (appelle `chargerCuvesConfig`) | oui |
| Rapport (économie carburant) | `NEXUS-Rapport-v1.html:376-381` | oui |
| Pilotage carburants | `NEXUS-Carburants-Pilotage-v1.html:1544` (situation du jour, cartes `:1711`) | oui |
| Paramètres Station (formulaire) | `NEXUS-Parametres-Station-v1.html:2978`, `:2894`, `:2961`, `:2988` | oui (affiche le défaut comme s'il était la configuration) |
| Réception carburant (données) | `nexus-reception-donnees.js:35-43` (lit la colonne, `|| {}`) | **non** : liste vide |
| Réception mobile | `nexus-reception-mobile-fix-v1.js:53-55` (`|| {}`) | **non** |
| Commande carburant (données) | `nexus-carburant-commande-donnees-core.js:63-68` (`|| null`) ; ligne 573 : « Configuration Commande Carburant absente pour ce site » | **non** : état « absent » dit |
| Paramètres, ordre des cuves de réception | `NEXUS-Parametres-Station-v1.html:3143-3151` (`|| {}`) | **non** |

Conséquence : sur un site sans configuration, les écrans de pilotage **affichent les cuves du site pilote avec leurs capacités** (stock, autonomie, cartes) pendant que la réception et la commande disent qu'il n'y a rien. C'est le cas typique du faux calcul sur cuves supposées que la décision veut interdire.

**Écran « Cuves à configurer ».** Comportement proposé : tant que la colonne est absente ou vide, aucun écran n'affiche de cuve, de capacité, de stock en pourcentage, d'autonomie ni de commande pour ce site ; à la place, une carte unique « Cuves à configurer » (état de donnée « Non disponible » avec son motif, 12.3) avec un seul bouton vers Paramètres Station (réservé au droit d'écrire). Moteurs et écrans concernés (liste à vérifier à la lecture du lot, je n'ai pas suivi chaque appel interne) :

- `nexus-carburant-moteur.js` : `CLES_CARBURANT`, `capaciteTotale`, l'ordre physique des cuves du gasoil (commentaire ligne 647), autonomie et jauges.
- `nexus-carburant-commande-moteur.js` et `nexus-carburant-commande-donnees-core.js` : besoin, fenêtre, réception planifiée (lit déjà `cuves.gnr.actif` ligne 13 et 822 : un produit inactif est exclu).
- `nexus-reception-moteur.js:91-114` (`construireListeCuvesOrdonnee`) : suit déjà les produits actifs.
- Brief (`nexus-brief-donnees.js:175-189`), Rapport (`:376-381`), Pilotage (`:1544, :1711-1738`), `nexus-carburants-ui-correctifs-20260901.js:94-109`.
- Épreuves à adapter : `test_brief_perf_b0_chaine_carburant.js:27` et `test_brief_perf_b0_repli.js:34` simulent déjà une configuration vide ou nulle ; elles figent le comportement actuel et devront dire « Cuves à configurer ».

**Proposition de réglage.** Plus de repli : `chargerCuvesConfig` retourne `{ config: null, aConfigurer: true }` (nom du drapeau à fixer, il doit être **lu**). Le formulaire de Paramètres Station permet : ajouter ou retirer une cuve d'un produit (identifiant stable, libellé, capacité), ajouter un produit parmi une liste fermée de carburants, désactiver un produit. Garde-fous : une cuve qui a des jaugeages ne se supprime pas (elle se désactive), les identifiants de cuve ne changent pas (ils sont cités par `ordre_cuves` de la réception). Le site pilote n'est pas concerné : sa colonne est déjà renseignée avec ses propres réservoirs, différents des valeurs par défaut (lecture seule en Production du 22/12, relevée par Guardian, commentaire 7934315787, aucune valeur recopiée ici). Les lecteurs qui se replient sur `CUVES_PAR_DEFAUT` ne servent donc aujourd'hui qu'à un site sans configuration, et le lot C les passe à « Cuves à configurer » **sans risque pour le site pilote**.

### 1.5 Décision 5 : points à joindre

**a) Le créateur peut-il ouvrir son propre accès à une station ? Arbitrage de sécurité.**

État du dépôt (à confirmer sur la base) :

- La politique `createur_update_sites` laisse le créateur modifier `sites` (`20260728140338:469-471`).
- Mais la migration `20260906100000_garde_createur_sites.sql` pose le déclencheur `nexus_acces_createur_immuable` (lignes 41 à 66) : **toute identité authentifiée** (`auth.uid()` non nul) qui change `acces_createur_autorise` est refusée (42501). Seul un chemin sans session (migration, console service) le change. Le commentaire (lignes 1 à 38) donne la doctrine : « le créateur contrôle NEXUS ; le client contrôle l'usage de ses données ».
- **La page Admin Sites écrit pourtant ce champ** : `NEXUS-Admin-Sites-v1.html:405-412` (`update({ acces_createur_autorise: autorise })`), et affiche « Accès autorisé » en cas de succès. Avec le déclencheur en place, ce bouton échoue (`Erreur : réessayez.`, ligne 411). Et `docs/deploiement/procedure-mise-en-route-station.md:133` dit que le créateur la pose « sur décision du gérant ». **Les trois textes se contredisent.** Je ne sais pas, sans lire la base, lequel est vrai en Production ou sur Test.
- Pour ouvrir un second site, ce point est bloquant : sans accord, le créateur ne lit ni la mise en route (`mise_en_route_etat`, migration `20261219100000`) ni aucune donnée du site, et les politiques de lecture créateur exigent ce drapeau.

Options :

| Option | Principe | Risques |
|---|---|---|
| 1. Statu quo documenté : pose par migration ou console | le créateur, sur décision écrite du gérant, pose le drapeau hors session | trace excellente (revue de diff), mais **ce n'est pas un geste de l'application**, il faut un accès console à chaque ouverture, et le bouton Admin Sites doit être retiré ou grisé avec un texte vrai |
| 2. Le gérant du site accorde l'accès (recommandée) | une fonction `site_accorder_acces_createur(p_site, p_accord)`, appelée par le gérant **de ce site** depuis Paramètres Station, journalise (qui, quand, valeur) et pose le drapeau ; le déclencheur reconnaît cette seule fonction | respecte la doctrine (le client décide de l'accès à ses données) ; une fonction SECURITY DEFINER de plus, à revoir : droit réservé au gérant du site (`current_employee_site_id()` et rôle gérant), `search_path` fixé, EXECUTE retiré à public et anon puis accordé à authenticated, journal en ajout seul ; l'assouplissement du déclencheur ne doit pas rouvrir la porte au créateur |
| 3. Demande du créateur, acceptation du gérant | comme 2, avec une demande visible côté gérant avant la pose | plus de pièces (table de demandes, écran), meilleure traçabilité ; plus long, probablement inutile pour le second site |
| 4. Retirer le garde-fou pour le créateur | le déclencheur laisse passer le créateur | **refusé** : annule la doctrine du 06/09/2026 et la lecture du consentement par les politiques |

Recommandation : option 1 **pour l'ouverture du second site** (rien en Production avant le 23/12, une migration de pose, trace par diff) et option 2 comme lot suivant, avec le texte de l'écran Admin Sites corrigé dès maintenant. Décidé le 22/12 (section 4.1, point 2).

**b) `current_employee_role`, `current_employee_site_id`, `je_suis_createur` exécutables par `anon`.**

- Définitions : baseline (`20260101000000`, `current_employee_site_id` ligne 201, `je_suis_createur` lignes 449 à 454, SECURITY DEFINER, `stable`), reprises par `20260728135643` et `20261018200000` (fixation du `search_path`). Elles lisent `employees` pour `auth.uid()` : **sans session, elles retournent null ou faux**, elles ne divulguent rien à `anon`.
- Preuve existante côté dépôt : `outils/controle-catalogue-rls-test.sql:246-248` constate ces trois fonctions comme « dette préexistante » (le contrôle dit si `anon` peut les exécuter, il ne l'impose pas).
- **Appelants** : 125 fichiers de migration les citent. Aucun appel direct côté pages ou scripts (recherche de `rpc('current_employee_role'`, `rpc('current_employee_site_id'`, `rpc('je_suis_createur'` : aucune occurrence). Ils sont appelés par les **politiques RLS** et par les corps de fonctions. Le risque principal : les politiques déclarées **sans clause `to`** s'appliquent aussi au rôle `anon`, et leur prédicat appelle ces fonctions. Retirer EXECUTE à `anon` ferait passer ces accès anonymes de « zéro ligne » à **une erreur de droit** (42501). C'est exactement l'effet de bord que `20261217100000` documente pour `est_pompiste_du_jour` (ligne 36 de son en-tête). Les politiques concernées ne se comptent pas sans lecture de `pg_policies` (non lue ici).
- **Ce que je recommande, sans rien appliquer** : (1) lister sur Test, par `pg_policies`, les politiques qui s'appliquent à `anon` et qui appellent l'une des trois ; (2) pour chacune, la rendre `to authenticated` ; (3) seulement ensuite retirer EXECUTE à `public` et `anon` (règle déjà établie : `revoke from public` ne ferme pas `anon`, il faut les deux) ; (4) rejouer l'épreuve RLS du catalogue, passée de « dette » à « refusé ». Preuve attendue : l'appel sous `anon` est refusé, une session `authenticated` conserve l'accès, aucune politique ne change de résultat pour un compte connecté.
- Lot S1 (section 3). **Rien appliqué**.

**c) « La règle du 17/12 : prénom de connexion unique sur tout NEXUS ».**

Elle **existe**, sous forme de contrôle à la création du compte et non de contrainte de base :

- `outils/controle-prenom-unique.sql` et `outils/controle-prenom-unique.js` (« règle du gérant, GO Test Guardian 7812341008 », en-tête du `.js`) ;
- `docs/deploiement/procedure-creation-compte-employe.md`, section 0 : contrôle préalable obligatoire ; la note ajoute que ce contrôle **ne change pas la connexion** (`nexus_connexion.resoudre` compare sans la casse, avec les accents) ;
- l'amorçage `outils/recette/gerant_test/gerant_test_creer.sql` appelle le même contrôle ;
- l'épreuve `test_prenom_unique_creation_compte_20261217.js` (mutant R5 : le contrôle retiré de l'amorçage) ;
- `nexus_identifiant_de_connexion(text)` garde EXECUTE pour `anon` par exception documentée (`docs/deploiement/procedure-securite-definer-etape5-production-20261018.md`, ligne 50) : c'est la fonction de la connexion, pas une dette.

**Ce que la règle ne fait pas** : aucune contrainte d'unicité en base, aucun index unique. Un manager qui crée un compte sans suivre la procédure peut créer un doublon. Pour deux sites, la règle devient un risque réel (un prénom déjà pris sur l'autre site rend la connexion ambiguë, ou refusée si l'ambiguïté est refusée). **Je n'invente rien** : je ne sais pas ce que `nexus_connexion.resoudre` fait d'une ambiguïté (la fonction n'est pas lue dans cette fiche).

**d) `NEXUS-Mon-Planning-v1.html:139`** : `const siteId = employee.site_id || '<identifiant du site pilote>';`. Repli silencieux sur le site pilote pour un employé sans site. La page est derrière `nexusRequireAuth` (ligne 136), donc `employee.site_id` est normalement présent ; mais le repli est précisément le défaut que `nexus-station.js:6-12` a retiré ailleurs. Correction : refuser (message « votre compte n'est rattaché à aucun site ») au lieu de se replier. Une ligne de code plus un message, lot R.

**e) Dictionnaire `codesSite` de l'import de planning.**

- `nexus-planning-sheets-moteur.js:114-123` : `codesSite` est un dictionnaire explicite `{ code: site }`, lu de `station_config.planning_codes_sites` (`NEXUS-Planning-v1.html:317, :370, :906` ; Paramètres Station `:1245, :1431-1462, :1503`). Un code absent du dictionnaire est une anomalie, pas un site par défaut : **le mécanisme est par site et sain**.
- Mais `nexus-planning-sheets-moteur.js:44` : `CODES_SITE_OBSERVES`, une liste de **cinq codes observés dans la feuille du site pilote**, servant à « reconnaître comme codes de site » (ligne 135) quand le dictionnaire est fourni en liste. C'est une constante propre à un classeur. Pour le second site, deux options : l'étendre à la main (fragile) ou la faire dériver de `planning_codes_sites` (recommandé : une seule voix, la liste de reconnaissance devient les clés du dictionnaire du site). La migration `20260919180000:715` documente `{"code": "<site>"}` comme forme de la colonne et pose un déclencheur qui exige un site existant.

**f) Défaut de site restant sur `mission_completions`.**

- `NEXUS-Missions-v1.html:1332-1344` dit que `mission_completions.site_id` est `NOT NULL DEFAULT '<site pilote>'`. **Ce commentaire est probablement périmé** : la migration `20261217120000_multisite_a3_defauts_site.sql` retire les défauts de 54 colonnes dont `('mission_completions', 'site_id')` (ligne 118 de la liste) et pose une garde par déclencheur qui refuse un site nul ou étranger.
- **Non mesuré** : cette migration est-elle appliquée en Production ? Sa propre en-tête dit « Test d'abord, Production sur un GO distinct ». Si elle ne l'est pas, le défaut existe encore sur les 54 colonnes et toute écriture sans site ira au site pilote. **À demander à Guardian** : lecture de `information_schema.columns.column_default` ne suffit pas (elle omet des cas, règle du dépôt) ; utiliser `pg_attrdef`.
- Défauts hors de la liste de 54 : voir section 7.

**g) Toute autre constante de site.** Recherche exhaustive du littéral de l'identifiant du site pilote dans les `.js` et `.html` de la racine (hors tests, hors `docs`, hors `.github`, hors `outils`) puis dans les migrations. Résultat complet en section 7, tableau « constantes de site ».

### 1.6 Cas d'essai du second site : sans plomb et gasoil, une cuve chacun, pas de GNR

Cas d'essai fictif (aucune capacité réelle) : deux produits actifs, une cuve de sans plomb et une cuve de gasoil, GNR désactivé. Question : quel code suppose encore un GNR, ou deux cuves de gasoil ? Recherche par `grep` sur `CLE_GNR`, `gnr`, `GNR`, `cuve1`, `cuve2` (hors tests, hors documentation). Les lignes sont celles de l'arbre lu ; je n'ai pas suivi chaque appel indirect.

**A. Suppose un GNR (trois produits figés).**

| Où | Ligne | Ce qui est supposé | À rendre configurable |
|---|---|---|---|
| `nexus-releves-piste.js` | 113-119, 163, 189-202, 241, 315 | pompe 5 = GNR, clé `5-GNR`, ligne Decenium « 1 GNR », 7 chiffres | lot P : tout vient de `station_pompes` ; aucune clé GNR codée |
| `NEXUS-Releves-Piste-v1.html` | 108, 219, 270-280, 582, 607 | dernière pompe = max de `POMPES`, référence GNR chargée et exclue par `CLE_GNR`, phrase de premier relevé GNR | lot P : la référence GNR n'est lue que si un pistolet GNR est configuré |
| `NEXUS-Releves-Piste-v1.html` | 300-305 | jaugeage Veeder-Root : quatre cuves en dur (un sans plomb, deux gasoil, un GNR) avec capacités et libellés écrits dans le code | lot C ou P : la liste vient de `cuves_carburants` |
| `carburant_index_valeurs` (migration `20261220120000:27-46`) | contraintes | pompe 1 à 5, GNR seulement pompe 5 | lot P : clé étrangère sur `station_pompes` (section 2.3) |
| `nexus-carburant-moteur.js` | 191, 667, 920, 1004, 1083-1084 | `CLES_CARBURANT = ['go','sp95','gnr']`, ventes par produit avec `gnr` en dur | lot C : la liste des produits vient des produits actifs |
| `nexus-reception-moteur.js` | 52 | `CARBURANTS = ['sp95','go','gnr']` | lot C : produits actifs |
| `nexus-carburant-commande-donnees-core.js` | 112, 334-344 | `litrage_gnr`, boucle sur trois produits, `gnr: ... || 0` | lot C : un produit absent ne produit ni ligne ni zéro fabriqué |
| `nexus-carburant-commande-moteur.js` | 13, 822 | exclut déjà un GNR inactif (`gnr.actif = false`) | à généraliser : même exclusion pour tout produit absent |
| `nexus-carburant-donnees.js` | 29, 164, 201, 260, 863, 986-989, 1103-1116, 1375 | liste de trois produits, colonnes `stock_reel_gnr`, `livraison_gnr`, `litrage_gnr`, `volume_gnr` | lot C : boucles sur produits actifs ; **les colonnes de la table de relevés restent trois produits** (section C ci-dessous) |
| `nexus-carburants-ui-correctifs-20260901.js` | 104 | repli `['go','sp95','gnr']` | lot C |
| `NEXUS-Carburants-v1.html` | 69, 246 | carte GNR et libellé de cuve en dur | lot C |
| `NEXUS-Carburants-Pilotage-v1.html` | 3303, 4109, 4444, 4504 | livraisons, produit moteur, saisie du point zéro et relevé avec GNR | lot C |
| `NEXUS-Parametres-Station-v1.html` | 2840, 2888 | prix et cuves : trois produits figés (`ORDRE_CARBURANTS`) | lot C et A |
| `NEXUS-App-v1.html` | 4505 | rappel de prix GNR | lot C |
| `NEXUS-Verify-v1.html` | 2595, 2665, 3317, 3467, 4062 | prix et litrage en trois produits | lot C : somme sur produits actifs |
| `nexus-tempo.js` | 1964 | liste de trois produits pour la saisie | lot C |
| `nexus-rapport-mensuel.js` | 255 | colonne de rapport GNR | lot C |
| `nexus-reception-mobile-fix-v1.js` | 26 | reconnaissance du texte « GNR » | sans risque (reconnaissance seulement) |
| `nexus-risques-moteur.js` | 584 | clé de signal `carburant:autonomie:<produit>` | vérifier qu'aucune alerte n'est levée pour un produit absent |

**B. Suppose deux cuves de gasoil.**

| Où | Ligne | Ce qui est supposé |
|---|---|---|
| `nexus-carburant-donnees.js` | 586 | valeur par défaut : gasoil en `cuve1` et `cuve2` |
| `nexus-carburant-moteur.js` | 78-79 | le stock de gasoil est nul si l'une des deux colonnes `go_cuve1` ou `go_cuve2` est absente : **avec une seule cuve de gasoil, le stock vaut toujours « inconnu »** |
| `nexus-carburant-moteur.js` | 616, 645-672 | emplacements fixes `go_cuve1` et `go_cuve2` ; une cuve inconnue retombe sur `go_cuve1` |
| `NEXUS-Inventaire-v1.html` | 1970-1971 | affichage « GO cuve 1 » et « GO cuve 2 » |
| `NEXUS-Releves-Piste-v1.html` | 302-303 | deux cuves de gasoil en dur au jaugeage |

C'est le point le plus délicat : **le stockage des relevés est en colonnes par cuve** (`stock_reel_go_cuve1`, `stock_reel_go_cuve2`, `stock_reel_sp95`, `stock_reel_gnr`). Un site à une cuve de gasoil laisse `go_cuve2` nul, et le calcul de la ligne 78 le lit comme une absence de mesure. Proposition : la somme de gasoil traite une cuve absente de la **configuration** comme non applicable (jamais comme zéro, jamais comme « inconnu »), et une cuve configurée mais non mesurée reste « inconnue ». Une refonte du stockage en lignes (une ligne par cuve) est un lot à part, hors de la décision actuelle : le lot C se limite à ne plus supposer ces colonnes.

**C. Ce qu'il faut rendre configurable.** La liste des produits actifs et de leurs cuves (déjà dans `cuves_carburants`), la liste des pistolets (`station_pompes`, lot P), et tout calcul qui boucle sur « les trois produits » doit boucler sur les produits actifs. Aucune colonne de la base n'est supprimée.

**D. Épreuves d'acceptation proposées** (règle 12.10 : règle, épreuve, mutants).

- **Lot C, « station sans plomb et gasoil, sans GNR »** : avec une configuration à deux produits actifs (une cuve chacun) et le GNR désactivé : (1) aucun écran ne cite un GNR, ni carte, ni prix, ni saisie de point zéro, ni libellé de cuve ; (2) aucun moteur ne calcule sur un produit absent (stock, autonomie, couverture, commande, réception) et aucun zéro n'est fabriqué pour lui ; (3) le stock de gasoil d'une cuve unique n'est pas « inconnu » quand la cuve est mesurée ; (4) le jaugeage ne propose que les cuves configurées ; (5) la commande ne produit aucune ligne pour le GNR. Mutants : remettre `CLES_CARBURANT` à trois produits ; remettre le test de la ligne 78 sur deux colonnes ; réintroduire le repli sur `CUVES_PAR_DEFAUT` ; un écran qui cite « GNR » en dur.
- **Lot P, « relevés d'index sans GNR »** : avec une configuration de pistolets sans pompe GNR : (1) la page de relevés n'exige aucune valeur GNR et n'affiche ni la ligne « 1 GNR » ni la phrase de premier relevé GNR ; (2) la recopie Decenium suit l'ordre configuré, sans ligne de GNR ; (3) l'insertion d'une valeur GNR est **refusée** par la base pour ce site (clé étrangère) ; (4) la correction d'une valeur lit la longueur configurée ; (5) l'équivalence du site pilote (section 1.3) reste vraie. Mutants : remettre la pompe 5 en dur ; exiger le GNR dans `recopieComplete` ; retirer la clé étrangère.

### 1.7 Cas d'essai du second site, pompes : deux pompes sur huit lignes Decenium, sans GNR

**Disposition établie** (lue par Guardian sur la fenêtre « Volumes Carburant » de Decenium, commentaires 7934445129 puis 7934468129 ; valeurs génériques, aucune valeur réelle ici). La fenêtre compte huit lignes dans l'ordre pompe puis produit : `1 SP`, `1 GO`, `2 SP`, `2 GO`, `3 SP`, `3 GO`, `4 SP`, `4 GO`. **Le site déclare deux pompes, sans pompe inactive** : chacune délivre SP et GO. Les lignes 3 et 4 de Decenium ne correspondent à **aucune pompe** du site ; elles n'apparaissent nulle part dans NEXUS et ne sont jamais demandées. Pas de GNR. Les jauges du matin ne portent que SP et GO.

**Correction d'un point de ma lecture précédente.** J'avais proposé un drapeau « en service » par pompe, avec des lignes de pompes hors service conservées dans la configuration. Le gérant corrige : ces lignes ne sont pas des pompes à l'arrêt, ce ne sont pas des pompes du tout. Le drapeau par pompe est retiré. **Aucune colonne de retrait n'est ajoutée** : le retrait d'un pistolet qui a un historique (une pompe déposée plus tard) est un **besoin futur, non décidé** ; écarté pour l'ouverture (Guardian 7946350953).

**Quatre conséquences pour le lot P.**

1. **Une pompe porte plusieurs produits** : la clé `(site, pompe, produit)` de `station_pompes` le permet, une ligne par pistolet. L'ordre de saisie suit Decenium : pompe, puis produit, par `position_decenium`.
2. **La fenêtre Decenium peut compter plus de lignes que le site n'a de pompes.** La longueur de la fenêtre est une **donnée de la station distincte du nombre de pompes** : une colonne `station_config.decenium_lignes` (smallint, nullable, CHECK `>= 1`). Les lignes de pompe portent leur rang dans `position_decenium`. **Les rangs que ne porte aucune ligne de pompe sont les lignes sans pompe** : ici les rangs 5 à 8 (dans l'ordre pompe puis produit les quatre premiers rangs sont ceux des pompes 1 et 2). Elles ne sont jamais demandées, jamais affichées, et n'ont **aucune ligne de configuration**.
3. **Correspondance ligne Decenium vers pompe et produit quand la ligne n'a pas de pompe.** Options :
   - **(a) Recommandée : pas de ligne pour une ligne sans pompe.** Une ligne Decenium sans pompe n'a **aucune donnée à porter** : ni libellé affiché, ni valeur, ni référence. Elle ne se représente que par l'écart entre la longueur de la fenêtre et les rangs occupés. Pour : une table, aucune clé étrangère nullable, rien à tenir synchronisé. Risques : (i) un rang libre **entre** deux lignes de pompe (une ligne sans pompe au milieu de la fenêtre) est légitime mais la page de recopie doit alors dire « sauter une ligne » si l'employé recopie par rang, ce que le gérant écarte pour l'instant (les lignes ne sont jamais demandées, la recopie se fait par libellé `<n> <produit>`) ; (ii) la cohérence `position_decenium <= decenium_lignes` n'est pas une contrainte à une table : elle se garde dans l'écran de Paramètres et par épreuve, ou par un déclencheur sur `station_pompes` (INVOKER, lit `station_config`).
   - **(b) Une table de lignes Decenium qui référence une pompe nullable** (`station_decenium_lignes (site, position, pompe null, produit null)`) : possible, mais **une clé étrangère composite dont une colonne est nulle n'est pas vérifiée** (appariement par défaut : la ligne passe dès qu'une colonne est nulle) ; il faudrait `MATCH FULL` ou un CHECK « pompe et produit tous deux nuls ou tous deux renseignés ». Plus de pièces pour décrire des lignes qui ne portent rien. Je ne la recommande pas.
   - **(c) Une longueur seule, sans rang** : insuffisante dès qu'une ligne sans pompe se trouve entre deux pompes ; correcte pour le second site, fragile ensuite.
4. **Le site pilote reste identique après migration** : cinq pompes, neuf lignes, aucune sans pompe, `decenium_lignes` = 9, ligne « 1 GNR », 7 chiffres pour le GNR. Épreuve d'égalité avant et après (section 1.3). Le libellé de chaque ligne vient de la configuration (`<n> <produit>`), jamais d'une liste figée.

**Ce que ça change aux contraintes de `carburant_index_valeurs`.** Rien de plus que la section 1.3, option C : la clé étrangère composite `(site, pompe, produit, chiffres_decenium)` ne porte **que sur les pompes déclarées** ; une valeur pour la pompe 3 ou pour un GNR est refusée parce que la ligne n'existe pas dans `station_pompes`, sans déclencheur supplémentaire. Aucune ligne de `carburant_index_valeurs` n'existe pour une ligne Decenium sans pompe.
- **Recopie complète** (`recopieComplete`, `nexus-releves-piste.js:131-132`) : elle exige les lignes de `station_pompes` et rien d'autre ; la longueur de la fenêtre ne crée aucune exigence.
- **Référence du relevé précédent** (`referenceDispo`, `NEXUS-Releves-Piste-v1.html:270`) : attendue pour les seules lignes configurées.

**Ma proposition présuppose-t-elle cinq pompes ou un GNR sur la pompe 5 ?** Non, à condition de tenir ces points (section 2.3, points 10 à 13) :
- `station_pompes.pompe` est un `smallint` sans borne supérieure ; aucun CHECK de la table ne cite 5 ; le seul CHECK de borne est `pompe >= 1`.
- La clé étrangère composite ne cite ni 5 ni GNR : elle accepte exactement les lignes configurées pour le site.
- La longueur Decenium d'une valeur vient de `chiffres_decenium` par pistolet : le 7 du GNR devient une valeur de configuration du site pilote. Le second site : 7 chiffres sur toutes ses lignes actives, SP comme GO (lu sur la fenêtre Decenium, revue de Guardian 7946386043), saisis ligne par ligne.
- Les pompes sont désignées par leur numéro ; pas de nom de pompe (une colonne `libelle` optionnelle si le gérant la veut, jamais une clé).
- Les cinq contraintes GNR de `20261220120000` disparaissent ; aucune n'est reprise sous une forme qui garderait le chiffre 5.

**Endroits du code qui présupposent cinq pompes, un GNR sur la pompe 5, ou que toute ligne de la fenêtre est une pompe** (`grep` sur `POMPES`, `ORDRE_PHYSIQUE`, `CLE_GNR`, « pompe 5 », « 1 GNR », « quatre ») :

| Où | Ligne | Ce qui est supposé |
|---|---|---|
| `nexus-releves-piste.js` | 110-113 | `ORDRE_PHYSIQUE` pour les pompes 1 à 5 et `POMPES = [1, 2, 3, 4, 5]` |
| `nexus-releves-piste.js` | 114, 117, 119, 163 | `CLE_GNR = '5-GNR'`, ordre Decenium de neuf lignes avec le GNR en troisième, ligne « 1 GNR », 7 chiffres pour cette clé |
| `nexus-releves-piste.js` | 122-132 | l'ordre de recopie dérive de `ORDRE_DECENIUM` : une liste de neuf lignes pompe-produit ; aucune notion de ligne sans pompe |
| `nexus-releves-piste.js` | 189, 202, 241 | boucles sur `POMPES` et `ORDRE_PHYSIQUE` |
| `nexus-releves-piste.js` | 108-109, 115, 118, 159 | commentaires qui décrivent la disposition du site pilote |
| `NEXUS-Releves-Piste-v1.html` | 107-108, 219, 224 | pompe courante initiale et `DERNIERE_POMPE` calculée sur `POMPES` : sain si `POMPES` vient de la configuration |
| `NEXUS-Releves-Piste-v1.html` | 270-280, 582, 607 | référence GNR chargée, exclue et phrasée par `CLE_GNR` ; `referenceDispo` exige une valeur précédente pour chaque ligne |
| `NEXUS-Releves-Piste-v1.html` | 668 | **texte en dur** : « Ordre Decenium : 1 SP, 1 GO, 1 GNR (pompe 5), puis les pompes 2 à 4 » |
| `NEXUS-Releves-Piste-v1.html` | 308, 746 | consignes du jaugeage Veeder-Root : « les quatre volumes » (à construire depuis les cuves configurées) |
| `NEXUS-Releves-Piste-v1.html` | 300-305 | liste de quatre cuves en dur (section 1.6) |
| `carburant_index_valeurs` | contraintes de `20261220120000:27-46`, corps de `carburant_index_corriger_valeur` (ligne 72) | pompe de 1 à 5, GNR seulement sur la pompe 5, 6 ou 7 chiffres par produit |
| `carburant_index_valeurs` | commentaires de `20261016230000` | « les huit index » (quatre pompes, deux produits) : description sans effet de contrainte |

**Épreuve d'acceptation du lot P, « deux pompes, huit lignes Decenium, aucune pompe inactive, aucun GNR »** (règle 12.10). Configuration : `decenium_lignes` = 8 ; pistolets `1 SP`, `1 GO`, `2 SP`, `2 GO` ; **7 chiffres sur SP et sur GO** (`chiffres_decenium` = 7 saisi par ligne) ; aucune ligne croisée.
1. La page de relevés propose exactement les pompes 1 et 2, dans l'ordre pompe puis produit, et **ne cite jamais** les lignes 3 et 4 de Decenium, ni la pompe 3, ni un GNR.
2. Un relevé complet de **quatre** valeurs est accepté ; il n'en exige ni huit, ni neuf.
3. La recopie Decenium suit l'ordre configuré, sans mention des lignes sans pompe ; le texte d'aide affiche l'ordre configuré, jamais celui du site pilote.
4. La base **refuse** l'insertion d'une valeur pour la pompe 3 et pour un GNR (absents de `station_pompes`), accepte celles des pompes 1 et 2 ; aucune règle ne cite la pompe 5.
5. Une valeur de 6 chiffres pour un pistolet configuré à 7 est refusée (et une valeur de 8 aussi) ; aucun produit ne reçoit une longueur par défaut (un pistolet sans `chiffres_decenium` saisi est refusé à l'enregistrement de la configuration) ; la correction d'une valeur lit la longueur configurée.
6. La longueur de la fenêtre (8) est enregistrée **sans** qu'aucune pompe de plus ne soit créée, et un changement de cette longueur ne change aucun relevé.
7. **Équivalence du site pilote** : cinq pompes, neuf lignes, `decenium_lignes` = 9, ligne « 1 GNR », 7 chiffres pour le GNR : mêmes triplets acceptés avant et après, mêmes constantes reconstruites.

Mutants : une longueur par défaut de 6 pour un produit ; remettre `POMPES` à cinq pompes ; remettre la clé GNR en dur ; une borne de pompe à 5 ; une longueur Decenium fixée pour tous ; le texte de recopie qui cite « pompe 5 » ; une recopie qui exige autant de valeurs que de lignes de la fenêtre (huit) ; une ligne sans pompe créée comme pompe fantôme par l'écran ; une clé étrangère retirée.

---

## 2. Migrations proposées (non écrites)

Aucun fichier SQL n'est joint. Pour chaque lot : objets, ordre, qualification `garde-ordre-migration-code`, retour arrière, risques. Rappel des règles du dépôt qui s'appliquent à toutes : `revoke` public **et** anon **et** authenticated avant tout `grant` ciblé ; fonctions SECURITY INVOKER sauf nécessité (et alors `search_path` fixé) ; une colonne générée doit être immuable ; un upsert sous RLS exige une politique de lecture ; l'épreuve d'empreinte de l'artefact et les épreuves de manifeste rougissent à tout ajout de migration (les constantes se lisent dans le journal de la CI, jamais en local).

**Qualification `garde-ordre-migration-code`.** Pour chaque migration : si le code qui la précède ne l'exige pas, qualification « la migration d'abord, l'ancien code l'ignore » (cas des colonnes nulles et des tables nouvelles) ; si le code lit une colonne qui n'existe pas encore, qualification inverse, et la page doit dire proprement « colonne absente » (comme le fait le lot MULTISITE-B1). La garde rend `MESURE_ABSENTE` tant que la mesure de Guardian n'est pas inscrite : je ne touche pas `mesure` ni `valide_par`.

### 2.1 Lot E : l'enseigne

1. `alter table station_config add column if not exists enseigne text` (nullable, sans défaut), CHECK sur la liste fermée (`enseigne is null or enseigne in (...)`).
2. Reprise du site pilote : `update ... set enseigne = <clé de l'enseigne actuelle> where site = <site pilote> and enseigne is null`, **conditionnelle** (la base de Test n'a pas ce site, la migration ne doit ni échouer ni l'inventer). Aucune ligne `station_config` n'est créée : si la ligne du site pilote n'existe pas, la migration le dit et ne fait rien.
3. Aucun GRANT, aucune POLICY, aucune fonction : les politiques d'écriture existantes de `station_config` couvrent.
4. Ordre : migration d'abord (l'ancien code ignore la colonne, le site pilote ne voit aucune différence), puis code (lecture de `enseigne`, retrait de `SITES_BANNIERE_VITO`).
5. Retour arrière : `drop constraint`, `drop column` (fichier dans `supabase/retours/`).
6. Risques : la liste fermée du CHECK et le lexique du code doivent rester identiques (épreuve de concordance) ; l'aperçu de recette (`SITE_APERCU_BANNIERE`) doit rester ou être remplacé par une enseigne posée sur le site de Test.

### 2.2 Lot T : le territoire et la TVA

1. `alter table station_config add column if not exists territoire text`, CHECK liste fermée (initialement une seule valeur), sans défaut.
2. Reprise du site pilote (`martinique`), conditionnelle comme 2.1.
3. `create or replace function produits_confirmation_tva(...)` : la comparaison à l'identifiant du site pilote (ligne 202 de `20261201100000`) devient la lecture du territoire du site. **La fonction est SECURITY DEFINER** : conserver exactement son `search_path`, ses droits (revoke et grant déjà posés, à relire dans la migration qui les a posés) et ses colonnes de sortie. Rien d'autre ne change dans le corps. Un territoire nul retourne comme aujourd'hui un site non pilote : aucune confirmation.
4. Décidé (22/12) : pas de table de règles tant qu'il n'y a qu'un territoire. Les deux copies, le fichier JavaScript et la fonction SQL, portent sur le **territoire Martinique** et non plus sur le site pilote : tout site dont le territoire est Martinique reçoit les mêmes règles. Les règles de rayon restent des données de paramétrage dans le fichier JavaScript et dans la fonction, **identiques**. L'épreuve existante qui les compare (`test_tva_regle_unique_20261121.js` et l’épreuve des confirmations de TVA du site pilote) est étendue : mêmes taux pour tout site de territoire `martinique`, aucun taux pour un autre territoire. Mettre les règles dans une table serait un lot en soi (décision 4.1, point 3).
5. Ordre : migration (colonne, reprise), puis code qui lit le territoire, puis fonction. **Attention** : la fonction doit être remplacée **avant** que le second site soit créé, sinon elle l'exclut.
6. Retour arrière : restaurer le corps antérieur de la fonction (copie de `20261201100000:181-215`), supprimer la colonne.
7. Risques : une fonction DEFINER modifiée (revue Guardian, empreinte des corps avant et après) ; la liste des territoires autorisés.
8. Fériés du second site (décidé le 22/12 : repris pour le second site, territoire Martinique) : une migration de données conditionnelle, comme `20261110120000` et `20261110130000`, qui insère dans `inventaire_calendrier_site` les mêmes fériés pour le second site, **à partir du calcul existant** de `nexus-calendrier-site.js` (aucune date saisie à la main, aucune nouvelle règle). Elle est conditionnelle à l'existence du site et au territoire Martinique, idempotente (`on conflict (site, date) do nothing`), sans écrasement ni suppression. Les vacances scolaires suivent `academie_scolaire` (déjà par site) et ne sont reprises que si le gérant la renseigne pour le second site. Retour arrière : suppression des lignes insérées par cette migration seulement (marquage par libellé et date de création). Ordre : après le second site créé, avant son ouverture.

### 2.3 Lot P : les pompes

Dans le périmètre (décidé le 22/12). **Disposition du second site : établie** (lue sur la fenêtre « Volumes Carburant » de Decenium par Guardian, commentaire 7934445129, valeurs génériques, aucun nom ni chiffre réel dans le dépôt) : lignes dans l'ordre pompe puis produit, une pompe portant plusieurs produits ; le site déclare deux pompes sans pompe inactive, la fenêtre Decenium compte huit lignes dont quatre ne correspondent à aucune pompe (jamais affichées ni demandées) ; pas de GNR. Le jeu initial du second site n'est pas écrit dans une migration : il se saisit dans Paramètres Station une fois l'écran livré (ou par un geste de console sur GO). Le second site ne peut pas enregistrer de relevé de piste tant que sa configuration de pompes est vide (refus par la clé étrangère, message en clair dans la page).

1. Table `station_pompes` (colonnes de la section 1.3), clé primaire `(site, pompe, produit)`, `unique (site, position_decenium)`, `unique (site, pompe, produit, chiffres_decenium)` (cible de la clé étrangère), `site` référence `sites`.
2. RLS : lecture par le site (`current_employee_site_id()`), lecture créateur seulement avec `acces_createur_autorise` (même prédicat que `station_config`), écriture par un manager ou un gérant du site, aucune politique DELETE (un pistolet se désactive). Droits de table : `revoke all` à public, anon, authenticated, puis `grant select` et les droits d'écriture ciblés à authenticated ; les colonnes qui ne doivent pas changer (`pompe`, `produit`) le sont par un déclencheur BEFORE UPDATE (leçon des colonnes immuables).
3. Jeu initial du site pilote : insertion conditionnelle, identique aux constantes de `nexus-releves-piste.js:110-119`.
4. `alter table carburant_index_valeurs add column chiffres_decenium smallint`, renseignement par la migration **pour le site pilote seulement** (6, sauf GNR à 7, c'est la règle actuelle de ses lignes), puis NOT NULL. **Le second site n'a aucune valeur supposée** : toutes ses lignes actives ont 7 chiffres, SP comme GO (lu sur la fenêtre Decenium, revue de Guardian 7946386043), et `chiffres_decenium` se saisit ligne par ligne dans Paramètres Station.
5. Retrait des cinq contraintes de la décision GNR (liste en section 1.3), remplacées par : CHECK structurel `(valeur_decenium ~ '^[0-9]+$' and length(valeur_decenium) = chiffres_decenium)`, clé étrangère composite vers `station_pompes`, et un CHECK `sans_troncature` lu de la configuration seulement par la clé (l'égalité des deux valeurs se garde dans la fonction de correction et dans la page, ou par une colonne `sans_troncature` portée par la ligne et référencée par la même clé étrangère).
6. `create or replace function carburant_index_corriger_valeur(...)` : le choix 6 ou 7 chiffres lit `chiffres_decenium` de la ligne. Signature identique, droits inchangés.
7. Ordre : **table et jeu initial d'abord**, puis la colonne et le renseignement, puis les nouvelles contraintes (en `not valid` puis `validate constraint` si la table est grande), puis le retrait des anciennes ; le code lit la configuration ensuite. L'ancien code continue d'écrire sans `chiffres_decenium` : **il faut un défaut ou un déclencheur** qui renseigne la colonne pendant la transition, sinon l'ancienne page échoue. C'est le point de conception le plus délicat du lot (question à trancher à l'écriture : déclencheur BEFORE INSERT qui renseigne depuis la configuration).
8. Retour arrière : refuse s'il existe des lignes qui ne tiennent pas dans l'ancien schéma (pompe supérieure à 5, produit autre que GO, SP ou GNR), comme le fait `supabase/retours/20261220120000_retour_gnr_releves_piste.sql`.
9. Risques : append-only (voir option C, section 1.3) ; `unique_violation` à la pose des clés ; un CHECK qui lirait une fonction exigerait EXECUTE de l'écrivain (écarté) ; 125 migrations ne touchent pas cette table, la dépendance est locale.
10. **Aucune borne ni aucun produit en dur** : `station_pompes` n'a aucun CHECK qui cite la pompe 5 ou le GNR ; le nombre de pistolets est celui des lignes configurées.
11. **Longueur de la fenêtre Decenium** : `alter table station_config add column if not exists decenium_lignes smallint` (nullable, CHECK `>= 1`), distincte du nombre de pompes ; les rangs non portés par un pistolet sont les lignes sans pompe, qui n'ont aucune ligne de configuration. Cohérence `position_decenium <= decenium_lignes` : écran et épreuve, ou déclencheur INVOKER sur `station_pompes`. Le site pilote reçoit `decenium_lignes` = 9 par la reprise conditionnelle.
12. Le libellé d'une ligne Decenium se déduit du numéro de pompe et du produit tant que `ligne_decenium` est nul.
13. Épreuve d'acceptation : « deux pompes, huit lignes Decenium, aucune pompe inactive, aucun GNR » de la section 1.7, en plus de l'équivalence du site pilote.

### 2.4 Lot C : les cuves

Pas de migration de schéma ni de données : la colonne `station_config.cuves_carburants` (jsonb) existe, et celle du site pilote est déjà renseignée (22/12). **Il n'y a rien à réécrire à la reprise.** Le lot est du code : retrait du repli sur `CUVES_PAR_DEFAUT`, état « Cuves à configurer », ajout et retrait de cuve et de produit dans Paramètres Station, et suppression des suppositions listées en section 1.6. Le second site (une cuve de sans plomb, une cuve de gasoil, pas de GNR) se configure par cet écran, sans migration. Ordre : aucun prérequis de base. Retour arrière : le code précédent (aucune donnée n'est écrite par le lot).

### 2.5 Lot S : sécurité

- S1, fonctions `anon` : lecture de `pg_policies` (preuve), puis une migration unique qui passe les politiques concernées à `to authenticated`, puis `revoke execute ... from public, anon` sur les trois fonctions. Retour arrière : `grant execute ... to public, anon` et retour des clauses `to`. Qualification : la migration d'abord, aucun code ne les appelle.
- S2, accord d'accès du créateur : voir 1.5 a. Option 1 : une migration de pose par site, par décision écrite. Option 2 : une fonction DEFINER, une table de journal, un assouplissement du déclencheur ; migration plus code.
- S3 (décidé le 22/12, sur GO) : unicité du prénom de connexion en base. Lecture seule du 22/12 : aucun doublon, donc **aucun nettoyage préalable**.
  - **Recommandation : index unique partiel sur `lower(btrim(nom))` où `actif = true or compte_test = true`** (nom d'index porteur du sens, par exemple `employees_prenom_connexion_unique`). C'est exactement la condition de `nexus_identifiant_de_connexion` (`20261126090000:41-42`) : la connexion compte les comptes actifs ou de test dont `lower(btrim(nom))` égale la saisie, et refuse l'ambiguïté si le compte n'est pas unique. L'index garantit donc en base ce que la connexion suppose, ni plus ni moins. `lower` et `btrim` sont IMMUTABLE : l'index est accepté, sans fonction à écrire ni droit d'exécution à accorder à l'écrivain.
  - **Accents : `unaccent` n'est créée dans aucune migration du dépôt** (recherche du mot dans `supabase/migrations`, `outils` et le code : aucune occurrence). Sa disponibilité en base n'est pas établie (je n'ai pas lu la base). Et `unaccent()` n'est **pas IMMUTABLE** : dans une expression d'index elle est refusée (42P17, « functions in index expression must be marked IMMUTABLE », le piège de décembre sur les colonnes générées). Contournements : une fonction enveloppe déclarée IMMUTABLE (mensonge sur le dictionnaire, `search_path` à fixer, EXECUTE à accorder à tout écrivain de `employees`, index à reconstruire si le dictionnaire change), ou le `translate` en ligne déjà utilisé par `outils/controle-prenom-unique.sql` (builtin IMMUTABLE, sans extension).
  - **Un `lower(btrim(nom))` seul suffit-il ?** Oui pour la garantie de connexion : `nexus_identifiant_de_connexion` compare sans la casse et **avec** les accents ; deux prénoms qui ne diffèrent que par un accent se résolvent séparément et ne rendent pas la connexion ambiguë. La neutralisation des accents est une règle de confusion humaine (la règle du 17/12 de la procédure l'applique déjà à la création, avec espaces répétés réduits), pas une exigence de la connexion. Elle reste dans le contrôle d'amorçage (`outils/controle-prenom-unique.*`). La poser aussi en base (index sur le `translate` en ligne) est possible, mais **la lecture du 22/12 ne la couvre pas** : elle demanderait une seconde lecture seule des doublons à accents neutralisés, sur GO.
  - **Risques de l'index partiel** : la réactivation d'un compte inactif non test dont le prénom est pris par un compte actif échoue (23505) : le message doit le dire ; un compte de test inactif reste dans la population (comme dans la connexion) ; la création d'index prend un verrou court sur `employees` (table petite, `lock_timeout` à poser) ; le retour arrière est un `drop index`.
  - **Message à la création d'un compte, lisible par le créateur** : « Ce prénom est déjà utilisé sur NEXUS. Ajoutez une initiale, par exemple son nom de famille abrégé. » (même sens que le texte existant « ce prénom existe déjà, ajoutez une initiale », que l'épreuve `test_prenom_unique_creation_compte_20261217.js` fige). Où il se traduit : les créations de compte passent aujourd'hui par la procédure et les scripts de console (`docs/deploiement/procedure-creation-compte-employe.md`, `outils/recette/gerant_test/gerant_test_creer.sql`), pas par un écran. Chaque chemin intercepte `unique_violation` portant le nom de l'index (SQL : `exception when unique_violation` avec test de `constraint_name`, JavaScript : code 23505 et nom de contrainte) et rend ce message ; le futur écran de création de comptes fera de même. Sans cela, le créateur voit le texte brut de PostgreSQL (« duplicate key value violates unique constraint »). Épreuve : le message de l'index et le message du contrôle préalable sont le même texte (une seule voix), avec un mutant qui change l'un des deux.

---

## 3. Découpage en lots

**Calendrier.** Rien n'est démarrable avant l'inventaire du 23/12 : ni application, ni fusion vers `production`, ni lecture de Production. Sont admis avant : cette fiche, les maquettes et leur revue, et l'écriture de migrations sur une branche sans les appliquer (je n'en propose aucune avant la réponse du gérant à la section 4.2, désormais donnée pour l'essentiel). **Le lot S1 (fonctions `anon`) peut partir le 24/12 au matin**, après l'inventaire, en commençant par la lecture de `pg_policies` sur Test par Guardian.

| Lot | Contenu | Dépend de | Taille relative | Sécurité |
|---|---|---|---|---|
| S1 | fonctions `anon` (preuve, politiques, revoke) | rien | M | oui, premier |
| S2 | accord d'accès du créateur (option 1 puis 2) ; correction du texte de l'écran Admin Sites | décidé (4.1, points 2 et 8) | S (option 1) puis M (option 2) | oui, premier |
| S3 | prénom de connexion unique en base (index unique partiel, message à la création) | GO du gérant ; aucune lecture préalable (doublons déjà relevés) | M | oui |
| R | replis de site du code (`Mon-Planning`, pages d'outil, section 7) | rien | S | non |
| E | enseigne (colonne, reprise, code, écran Paramètres) | R n'est pas requis | S | non |
| T | territoire et TVA (colonne, fonction DEFINER, code) | E (même ligne `station_config`, pas obligatoire) | M | revue DEFINER |
| C | cuves (reprise, retrait du repli, écran « Cuves à configurer », ajout et retrait de cuve) | rien (aucune reprise : le site pilote est déjà configuré) ; épreuve d'acceptation de la section 1.6 | L (le plus grand en écran et en épreuves) | non |
| P | pompes (table, colonne, contraintes, fonction, page Relevés Piste, jaugeage Veeder-Root) | disposition établie (1.7) | L | oui (RLS, DEFINER modifiée, append-only) |
| A | pages (Paramètres Station : Enseigne, Territoire, Pompes, Cuves) | maquettes validées, lots E, T, C, P | M par section | non |

**Ordre recommandé : S1 et S2 d'abord (aucun écran, aucun risque d'usage), puis R, puis E et T (une colonne chacun, réversibles, rapides), puis C, puis P, puis A section par section.** Le lot P est **dans le périmètre** (le second site a une piste avec relevés d'index dès l'ouverture, décidé le 22/12) ; il est placé après C parce que son écran de configuration n'existe pas encore et que la disposition du second site, établie, se saisit dans cet écran. S3 (prénom unique en base) suit S1 et S2, sur GO, après l'état des doublons en lecture seule. Le lot T reprend aussi les fériés du second site.

**Avant le premier jour du second site (condition d'ouverture)** : S1, S2 (option 1 suffit), E (sinon aucun bandeau, ce qui est acceptable), T (la TVA du second site en dépend, ainsi que ses fériés), C (**obligatoire** : sans lui les écrans de pilotage montrent les cuves du site pilote), **P (obligatoire : le second site relève ses index dès l'ouverture, donc sa configuration de pompes doit exister)**, S3 de préférence avant la création des premiers comptes du second site.

---

## 4. Décisions du gérant (22/12) et décisions encore ouvertes

### 4.1 Décidé le 22/12 (réponses du gérant, relayées par Guardian, commentaire 7934275118)

1. **Enseigne : liste fermée.** Une enseigne = un libellé + une photo + une migration. Le CHECK de la colonne et le lexique du code portent la même liste.
2. **Accord d'accès du créateur : par décision écrite du gérant (migration) pour l'ouverture, puis par le gérant du site depuis Paramètres Station. Jamais par le créateur seul.** C'est l'option 1 pour l'ouverture, puis l'option 2 de la section 1.5 a. Le garde-fou `nexus_acces_createur_immuable` n'est pas assoupli pour le créateur.
3. **TVA : règles dans le code tant qu'il n'y a qu'un territoire.** Les deux copies, JavaScript et SQL, portent sur le **territoire Martinique** et non plus sur le site pilote (section 2.2).
4. **Pompes : le second site a une piste avec relevés d'index dès l'ouverture. Le lot P est dans le périmètre** (section 2.3 et section 3).
5. **Prénom de connexion : contrainte en base.** Lecture seule faite en Production le 22/12 : aucun doublon sur `employees.nom` (minuscules, espaces de bord retirés), ni dans un site, ni entre sites, actifs ou de test. **Elle se pose sans nettoyage préalable** (lot S3, section 2.5). Forme décidée (point 9).
6. **Cuves du site pilote : rien à réécrire** (point tombé le 22/12). Sa configuration est déjà en base, avec ses propres réservoirs. Les lecteurs qui se replient sur les cuves par défaut ne servent plus qu'à un site sans configuration.
7. **Fériés : repris pour le second site** (territoire Martinique), section 2.2, point 8.
8. **Bouton « Accès autorisé » d'Admin Sites : message vrai** tant que S2 n'est pas livré (texte proposé : « Ce réglage se pose par décision écrite du gérant, hors de cet écran. »).
9. **Prénom de connexion, forme (22/12, Guardian 7946350953)** : pas d'`unaccent` ; index unique partiel sur `lower(btrim(nom))` avec la condition de `nexus_identifiant_de_connexion` (comptes actifs ou de test), cohérent avec la connexion qui compare les accents ; pas de seconde lecture en Production ; message de création inchangé (section 2.5, S3).
10. **`retire_le` : écarté pour l'ouverture.** Besoin futur, non décidé : retirer un pistolet qui a un historique (une pompe déposée plus tard). Aucune colonne n'est ajoutée.
11. **Bandeaux propres à une page (Cockpit, Contrôle inventaire) : retenu, liés à l'enseigne** (« une bannière pour toutes les enseignes »). Une photo par enseigne et par page quand elle existe, sinon pas de bandeau (section 7.7).

### 4.2 Décisions encore ouvertes

1. **Réglages à la saisie par le gérant** : le nombre de chiffres de chaque ligne du second site (**7 chiffres, SP comme GO**, établi, mais saisi ligne par ligne) et l'affichage des lignes sans pompe (une seule ligne repliée « Lignes 5 à 8 : sans pompe, jamais demandées »).
2. **Disposition des cuves du second site** : une cuve de sans plomb et une cuve de gasoil, GNR désactivé, saisies par l'écran du lot C (aucune capacité n'entre dans le dépôt). Les produits des cartes de Cuves viennent des produits déclarés dans Pompes ; aucune carte pour un produit absent.
3. **État réel des bases** : section 8 (« À vérifier avant lot »), lecture seule par Guardian le 24/12 au matin, sur GO du gérant.

---

## 5. Maquettes à produire et spécification pour l'agent des pages

**Sections de Paramètres Station à maquetter** : Enseigne, Territoire, Pompes, Cuves & capacités carburants (version avec ajout, retrait et état « à configurer »). Jour et Nuit, à 375 px et à 1280 px, soit 16 vues. Fichier de maquette : `docs/conception/maquettes/` (HTML statique, jetons `--t-*`, `nexus-theme.js` synchrone dans l'en-tête, IBM Plex, rayons 12 et 8, aucun emoji). Je ne les produis pas dans ce lot, qui est de documentation seule : la maquette est rédigée par l'agent des pages, dans un fichier à part, `docs/conception/maquettes/multisite-ouverture-2026-12-22.html`, sur la même branche. La section Pompes se maquette avec la disposition établie du second site, en valeurs génériques (deux pompes à deux produits, une fenêtre Decenium de huit lignes dont les lignes sans pompe ne sont affichées nulle part, aucune pompe inactive, pas de GNR) et celle du site pilote, pour vérifier l'égalité (section 1.7). Dans la carte d'une pompe, les produits s'écrivent « SP · GO », sans numéro de ligne (on les lirait comme des lignes Decenium). Les lignes Decenium portées par une pompe s'affichent chacune avec son nombre de chiffres ; les lignes sans pompe tiennent en **une seule ligne repliée** (« Lignes 5 à 8 : sans pompe, jamais demandées ») avec « Modifier » à l'intérieur. Une pompe peut porter plusieurs produits ; la longueur de la fenêtre Decenium est un champ distinct du nombre de pompes (une ligne de réglage « Nombre de lignes de la fenêtre Decenium »).

**Spécification en prose pour l'agent des pages** (règles : une carte = une question, pas de tableau sauf outil de travail, premier écran sans défilement, aucun bouton sans destination, un seul niveau de chevron, libellés dans un fichier de lexique, 12.4 aucune formule dans la page).

**Section Enseigne (une carte).** Question de la carte : « Quelle enseigne affiche cette station ? ». Contenu : l'enseigne courante, une liste fermée de choix avec le nom de chaque enseigne, l'aperçu de la bannière du thème actif, un bouton « Enregistrer ». État vide (aucune enseigne) : « Aucune enseigne choisie, la station n'affiche pas de bandeau. » Erreur d'enregistrement : « L'enseigne n'a pas été enregistrée, réessayez. » (jamais un message de console). Droit : manager et gérant ; pour les autres, la carte n'apparaît pas.

**Section Territoire (une carte).** Question : « Dans quel territoire est cette station ? ». Contenu : une liste fermée, une phrase qui dit ce qu'il pilote (« règles de TVA des rayons, jours fériés ») sans chiffre. État vide : « Territoire non choisi. Les confirmations de TVA par rayon ne sont pas appliquées. » avec l'état de donnée « Non disponible » et son motif (12.3). Changement de valeur : confirmation en deux temps (un territoire change des règles, il ne se bascule pas d'un clic).

**Section Pompes (un niveau, deux cartes).** Carte 1 : « Combien de pompes, et quels produits ? » : une ligne par pompe, dans l'ordre physique de gauche à droite, avec ses pistolets ; ajouter ou retirer une pompe, un pistolet. Carte 2 : « Dans quel ordre Decenium les affiche-t-il ? » : la liste des lignes de la fenêtre Volumes Carburant dans leur ordre, avec, quand une pompe est lue sur la ligne d'une autre, le libellé de cette ligne. Règle d'interface : un pistolet qui a déjà reçu des relevés ne se supprime pas : l'écran refuse la suppression avec un message clair (le retrait d'un pistolet avec historique est un besoin futur, non décidé). Erreurs en clair : « Deux lignes occupent la même position. », « Un produit est déclaré deux fois sur la même pompe. » Liste de plus de 10 lignes : recherche, tri, filtres (règle du référentiel) ; non attendue pour des pompes. État vide propre au second site : « Aucune pompe n'est configurée. Les relevés d'index sont impossibles tant qu'une pompe n'est pas ajoutée. » avec un seul bouton « Ajouter une pompe » (la page de relevés affiche le même message au lieu d'une erreur de base).

**Section Cuves & capacités (une carte par produit).** Question : « Quelles cuves contient ce produit ? ». Contenu : la liste des cuves (nom, capacité), ajouter, retirer (si aucun jaugeage), désactiver le produit. État « Cuves à configurer » : carte unique en tête de la page de pilotage carburants, état « Non disponible » et motif (« Aucune cuve n'est enregistrée pour cette station. »), un seul bouton vers Paramètres Station, aucun pourcentage, aucune autonomie, aucune commande tant qu'il n'y a pas de cuve. Erreur de capacité : « Indiquez une capacité supérieure à zéro. » (aucune alerte native : un `alert()` est invisible au DOM de la recette, règle du dépôt). **Les produits de Cuves viennent des produits déclarés dans Pompes** : aucune carte pour un produit absent (revue de Guardian 7946386043, point 5). Cas d'essai de la maquette : une station nouvelle fictive avec une cuve de sans plomb et une cuve de gasoil, sans GNR (section 1.6), à ne jamais confondre avec le site pilote, qui ne voit jamais l'état « Cuves à configurer », montré sur la page de pilotage et dans Paramètres Station : aucune carte, aucun prix et aucune saisie de GNR.

**À livrer pour la revue** : captures des seize vues, lexique des libellés, liste des composants réutilisés (cartes `.carte-op`, champs, boutons de Paramètres Station) et des composants nouveaux (aucun attendu), rapport de `test_charte_interface.js` avant et après. La recette visuelle revient à Guardian ; une CI verte ne valide pas une interface.

---

## 6. Ce que je n'ai pas pu établir

- **L'état des bases.** Aucune lecture faite par moi. Établi par Guardian en lecture seule le 22/12 (hors de ma fiche, rapporté sans valeur) : aucun doublon de prénom de connexion ; cuves du site pilote renseignées. **Je ne sais toujours pas** : si la migration `20261217120000` (défauts de site retirés) est appliquée en Production ; si `20260906100000` (accès créateur immuable) l'est ; quels droits `anon` a réellement sur les trois fonctions ; quelles politiques s'appliquent à `anon` ; si des déclencheurs d'immuabilité s'opposent au renseignement d'une colonne sur `carburant_index_valeurs` ; si l'extension `unaccent` est installée ; ce que `nexus_connexion.resoudre` fait au-delà de la lecture de `nexus_identifiant_de_connexion`. Les requêtes de lecture seule exactes, une par point, sont en section 8.
- **Les lignes de code des appels internes des moteurs carburant** : la liste des moteurs et écrans de la décision 4 est celle que donnent les recherches de `chargerCuvesConfig`, `cuves_carburants` et `cuvesConfig`. Un appel indirect m'a échappé s'il passe par une variable.
- **Le rendu** : aucun écran n'a été vu (pas de navigateur dans ce lot). Toutes les spécifications d'écran sont posées par construction.
- **Les performances** de la lecture mémoïsée de `station_config` avec deux colonnes de plus : non mesurées.
- **Les épreuves** : la suite complète n'a pas été lancée (documentation seule) ; les noms d'épreuves cités viennent de la lecture du dépôt.

---

## 7. Ce que l'audit trouve de plus que la liste du gérant

### 7.1 Constantes de site et replis (recherche exhaustive du littéral de l'identifiant du site pilote, hors tests)

| Où | Ligne | Nature | Proposition |
|---|---|---|---|
| `nexus-banniere-station.js` | 10 | liste de sites avec bannière | décision 1 |
| `nexus-tva-regles-pilote.js` | 12, 33 | site de référence des règles de TVA | décision 2 |
| `NEXUS-Mon-Planning-v1.html` | 139 | repli `employee.site_id \|\|` | refuser (lot R) |
| `NEXUS-Debug-v1.html` | 102, 758 | valeur initiale et repli de `SITE_ACTUEL` | refuser ou lire de la session (page d'outil, lot R) |
| `NEXUS-Debug-Createur-v1.html` | 459 | repli sur le site pilote pour choisir le site consulté | idem |
| `NEXUS-API-v1.html` | 298 | exemple de réponse affichée dans la documentation | remplacer par un identifiant fictif (aucune logique) |
| `simulations/scenarios-carburant.js` | 10 | constante de simulation | hors production, à garder ou paramétrer |
| `supabase/migrations/20260731122041_nexus_api_simulateur_caisse_planifie.sql` | 17, 145, 151 | fonction `nexus_simulate_cash_sale(p_site text default <site pilote>)` et **tâche planifiée** qui l'appelle pour ce site | le défaut de paramètre est un repli ; la tâche planifiée **tourne-t-elle en Production** ? (non mesuré) |
| `supabase/migrations/20261201100000_produits_s2.sql` | 202 | copie SQL des règles de TVA | décision 2 |
| `supabase/migrations/20261110120000` et `20261110130000` | tout le fichier | fériés et vacances insérés pour un seul site | le second site n'a **aucune ligne de calendrier** ; à fournir par lot T |
| `supabase/migrations/20260802144312_nexus_inventaire_v1.sql` | 323 à 337 | zones et catégories d'inventaire amorcées pour un seul site | le second site n'a aucune zone ni catégorie : l'inventaire démarre vide, sans message d'amorçage |
| `supabase/migrations/20260101000000_baseline_pre_existing_schema.sql` | nombreuses | défauts de colonne (retirés pour 54 par `20261217120000`, état réel non mesuré) | voir 1.5 f |

Les occurrences dans les commentaires (une quinzaine de fichiers) ne portent pas de logique et ne sont pas listées.

### 7.2 Fuseau horaire : trois sources

`sites.timezone` est la source unique sans repli (`nexus-station.js:68-94`), et pourtant : `America/Martinique` est écrit en dur dans `NEXUS-Tempo-v2.html:1296`, `NEXUS-Tempo-v2-Pompistes.html:359, :378`, `NEXUS-Tempo-v2-PisteBoutique.html:395, :413`, avec un repli dans `nexus-ecarts-donnees.js:255`, `nexus-periodes.js:138`, `nexus-produits-securite.js:5`, `nexus-paye-dossier-pdf.js:113-115`. Côté base : les fonctions Dates courtes ont un repli `coalesce(..., 'America/Martinique')` (`20261124100000:207, :234`, `20261123140000:18`, `20261130180000:98`) et **plusieurs écrivent le fuseau en dur sans repli** (`20261121120000:677-678`, `20261122120000:83, :140-149, :198-210, :275`). Pour un second site dans le même fuseau, aucun effet ; pour un site dans un autre fuseau, les jours de Dates courtes seraient faux. À l'ouverture d'un second site en Martinique, **sans objet** ; à dire au gérant, car il parle de « tout territoire » en perspective.

### 7.3 Le repli sur les cuves du site pilote est silencieux

Voir section 1.4 : le drapeau existe, personne ne le lit, quatre lecteurs se replient et quatre ne le font pas.

### 7.4 Contradiction autour de l'accès créateur

Voir section 1.5 a : déclencheur d'immuabilité, bouton de page, texte de procédure.

### 7.5 Calendrier : lignes à fournir et calcul propre à un territoire

Le second site n'a ni fériés ni vacances dans `inventaire_calendrier_site`. `nexus-calendrier-site.js` calcule les fériés pour la Martinique (ligne 5). Les lignes sont insérées à la main par une migration conditionnelle par site : un second site demande ses propres lignes (ou un calcul par territoire).

### 7.6 Deux libellés de menu identiques

`nexus-vocabulaire-pages-consultees.js` porte déjà deux pages sous le libellé « Contrôle catalogue » (`Catalogue-Anomalies-v1` et `Controle-Catalogue-v1`). Sans lien avec le multisite, signalé ici pour mémoire (déjà remonté sur #695).

### 7.7 Bandeaux et enseigne : une page de plus que le gérant ne liste

Les pages qui passent leurs propres photos à `html()` (Cockpit, Contrôle inventaire) sont soumises à la même liste de sites : pour une enseigne autre que celle du site pilote, ces bandeaux **disparaîtraient** si la liste devenait « enseigne avec photo ». **Retenu le 22/12** (Guardian 7946386043) : ces bandeaux sont **liés à l'enseigne**, avec une photo par enseigne et par page quand elle existe, sinon pas de bandeau. Section 4.1, point 11.

---

*Fiche rédigée sans accès à une base, sans navigateur et sans lancement de la suite complète.*

---

## 8. À vérifier avant lot (requêtes de lecture seule exactes)

Rien n'est exécuté par moi. Guardian lance ces requêtes le 24/12 au matin, sur GO du gérant, avant le lot S1. Toutes lisent **le catalogue système ou l'historique des migrations**, jamais une table de données de site ; chacune est filtrée par nom d'objet. `:site_pilote` est une variable psql que Guardian renseigne avec l'identifiant du site pilote (il n'est pas écrit dans le dépôt). Les résultats se rapportent sans valeur de site : « oui, non, nombre ».

**8.1 Les migrations `20261217120000` (défauts de site retirés) et `20260906100000` (accès créateur immuable) sont-elles appliquées en Production ?**

```sql
select version from supabase_migrations.schema_migrations
 where version in ('20261217120000', '20260906100000') order by version;
```
Attendu : deux lignes. Preuve par l'effet (une migration appliquée hors bande peut manquer de l'historique) :
```sql
select count(*) as gardes_site from pg_trigger where not tgisinternal and tgname = 'zz_nexus_site_garde';
select tgname, tgenabled from pg_trigger
 where tgrelid = 'public.sites'::regclass and not tgisinternal and tgname = 'nexus_acces_createur_immuable';
```
Attendu : un nombre de gardes égal au nombre de tables de la liste de la migration ; une ligne pour le déclencheur de `sites` avec `tgenabled` à `O`.

**8.2 Droits réels d'`anon` sur `current_employee_role`, `current_employee_site_id`, `je_suis_createur`, et politiques qui les appellent.**

```sql
select p.proname, p.prosecdef,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('current_employee_role', 'current_employee_site_id', 'je_suis_createur');

select schemaname, tablename, policyname, cmd, roles
  from pg_policies
 where schemaname = 'public'
   and (roles @> array['anon']::name[] or roles @> array['public']::name[])
   and (coalesce(qual, '') ~ 'current_employee_(role|site_id)|je_suis_createur'
        or coalesce(with_check, '') ~ 'current_employee_(role|site_id)|je_suis_createur')
 order by tablename, policyname;
```
Le second jeu liste exactement les politiques qui s'appliquent à `anon` (ou sans clause `to`) et appellent l'une des trois : c'est la liste à passer à `to authenticated` avant tout `revoke` (lot S1).

**8.3 Déclencheurs et contraintes de `carburant_index_valeurs` (immuabilité, colonne à renseigner).**

```sql
select tgname, tgenabled, pg_get_triggerdef(oid) as definition
  from pg_trigger
 where tgrelid = 'public.carburant_index_valeurs'::regclass and not tgisinternal;

select conname, contype, pg_get_constraintdef(oid) as definition
  from pg_constraint
 where conrelid = 'public.carburant_index_valeurs'::regclass order by conname;

select polname, polcmd from pg_policy where polrelid = 'public.carburant_index_valeurs'::regclass;
```
Attendu : aucun déclencheur BEFORE UPDATE qui refuse une mise à jour de propriétaire ; les cinq contraintes de la migration `20261220120000` présentes ; aucune politique UPDATE ni DELETE. Cela décide si le renseignement de `chiffres_decenium` sur les lignes existantes passe.

**8.4 Défauts de colonne portant l'identifiant du site pilote (état réel des 54 défauts).**

```sql
select c.relname as table_name, a.attname as column_name
  from pg_attrdef d
  join pg_class c on c.oid = d.adrelid
  join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
  join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
 where pg_get_expr(d.adbin, d.adrelid) like '%' || :'site_pilote' || '%'
 order by 1, 2;

select p.proname
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and pg_get_function_arguments(p.oid) like '%' || :'site_pilote' || '%';
```
Attendu : aucune ligne si la migration est appliquée. Le second jeu trouve les paramètres de fonction à défaut (par exemple celui du simulateur de caisse). `information_schema` ne suffit pas : il omet des cas ; `pg_attrdef` est la source.

**8.5 Tâche planifiée du simulateur de caisse.**

```sql
select jobname, schedule, active from cron.job where command like '%nexus_simulate_cash_sale%';
```
Attendu : à constater ; si une tâche est active en Production, elle écrit pour le site pilote (section 7.1).

**8.6 Extension `unaccent`.**

```sql
select extname, extnamespace::regnamespace as schema from pg_extension where extname = 'unaccent';
```
Sans effet sur la décision (pas d'`unaccent` : index sur `lower(btrim(nom))`) ; relevé pour mémoire.

**8.7 Corps de la fonction de connexion.**

```sql
select pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'nexus_connexion' and p.proname = 'resoudre';
```
Pour confirmer la population (comptes actifs ou de test) et le comportement sur une saisie ambiguë, avant de poser l'index du lot S3.

**8.8 Configuration de cuves du site pilote.** Déjà relevée par Guardian le 22/12 (renseignée). Rien à relancer.
