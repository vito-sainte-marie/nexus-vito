# Fiche : MULTISITE-OUVERTURE, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026préparer l'ouverture d'un second site

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 pour la forme, et l'épreuve des confirmations de TVA du site pilote du 21/11/202612.4 « un seul calcul, une seule voix », 12.3 pour les états de donnée, 12.10 pour la chaîne règle, épreuve, mutants). Demande : décisions du gérant du 21/12/2026, rapportées par Guardian (commentaire 7932035455 de #409).

**Nature du document.** Documentation seule. Aucun code, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucune migration écrite, aucun accès à la base, aucune lecture de Production. Arbre lu : `origin/production` au moment de la rédaction (tête `9bd4c603`). Tout ce que la base contient réellement (colonnes, droits, lignes) est **non mesuré** ici : je lis les fichiers du dépôt, jamais l'état des bases. Là où une affirmation dépend de la base, la fiche le dit.

**Désignations.** « Le site pilote » est le site déjà en Production. « Le second site » est celui qu'on ouvre. Aucun nom de station, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucune coordonnée, aucun chiffre réel n'est repris. Les identifiants de site littéraux du code sont désignés par leur rôle (« l'identifiant du site pilote »), avec le fichier et la ligne.

**Règle de calendrier du gérant.** Rien en Production avant l'inventaire du 23/12. Toute la section 3 le respecte : aucun lot n'est démarrable avant, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026la conception et l'audit seuls le sont.

**Plan.** 0 résumé, et l'épreuve des confirmations de TVA du site pilote du 21/11/20261 audit fichier par fichier (une sous-section par décision du gérant), 2 migrations proposées (non écrites), 3 découpage en lots, 4 décisions ouvertes pour le gérant, 5 maquettes à produire et spécification pour l'agent des pages, 6 ce que je n'ai pas pu établir, 7 points où l'audit trouve plus que la liste du gérant.

---

## 0. Résumé

1. **Les cinq décisions du gérant se traduisent par trois colonnes et une table**, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026toutes du côté `station_config` (réglage de station, écrit par un manager ou un gérant du site) : `enseigne`, `territoire`, `station_pompes` (table), et une lecture des cuves qui cesse de se replier sur celles du site pilote. Rien n'oblige à toucher `sites`, dont l'écriture est réservée au créateur.
2. **La décision 3 (pompes) est la plus lourde** : six contraintes CHECK fixes de `carburant_index_valeurs` encodent la disposition du site pilote (pompes 1 à 5, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026GNR seulement sur la pompe 5, 6 chiffres sauf GNR à 7). Je recommande une table de configuration **référencée par clé étrangère composite** plutôt qu'une fonction dans un CHECK ou un déclencheur : la clé étrangère ne demande aucun droit d'exécution à l'écrivain et ne peut pas être contournée par une écriture directe (section 2.3).
3. **La décision 4 (cuves) est partiellement déjà vraie** : on peut désactiver un produit, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026mais on ne peut **ni ajouter ni retirer une cuve**, et les trois produits (gasoil, sans plomb, GNR) sont une liste fixe de l'écran. Le repli sur `CUVES_PAR_DEFAUT` existe, et **personne ne lit le drapeau `parDefaut`** qui devait le signaler : le repli est donc silencieux partout où il agit. Trois lecteurs ne se replient pas, quatre se replient : le même site sans configuration est compris différemment selon l'écran (section 1.4).
4. **La décision 5 (ouverture d'accès du créateur) repose sur une contradiction du dépôt** : une migration rend `sites.acces_createur_autorise` immuable pour toute identité authentifiée, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026alors que la page Admin Sites contient un bouton qui l'écrit et que la procédure de mise en route dit que « le créateur la pose ». Selon l'état réel de la base, ce bouton échoue (section 1.5).
5. **Le dépôt contient plus de constantes de site que la liste du gérant** : une copie de la règle de TVA du site pilote **dans une fonction SQL** (`produits_confirmation_tva`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026des fêtes et vacances insérées à la main pour un seul site, un fuseau écrit en dur dans plusieurs fonctions et six fichiers JavaScript, deux tâches du simulateur de caisse liées à l'identifiant du site pilote, et trois pages d'outil avec un repli sur ce même identifiant (section 7).
6. **Avant l'inventaire du 23/12, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026rien ne se fait en Production.** Après, l'ordre recommandé est : sécurité (lot S), puis réglages portés par `station_config` (lots E, T), puis cuves (lot C), puis pompes (lot P), puis pages (lot A). Estimations relatives en section 3.

---

## 1. Audit fichier par fichier

### 1.1 Décision 1 : l'enseigne par station

**Aujourd'hui.**

- `nexus-banniere-station.js:10` : `SITES_BANNIERE_VITO = ['<identifiant du site pilote>']`. La liste fermée de sites est le seul critère. La ligne 11 ajoute un site d'aperçu de recette (`SITE_APERCU_BANNIERE`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ouvert seulement avec `?apercu_banniere=1`.
- `nexus-banniere-station.js:29-31` : `siteAvecBanniere(siteId, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026apercu)` est le point de décision. La ligne 94 (`html(siteId, o)`) l'appelle en tête : **tout appelant de `html()` hérite de la liste**. Un seul endroit à changer pour la décision.
- Trois pages appellent `siteAvecBanniere` directement, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans passer par `html()` : `NEXUS-Tempo-v2-Pompistes.html:346`, `NEXUS-Tempo-v2-PisteBoutique.html:386`, `NEXUS-FDJ-Manager-v1.html:7141`. Quatre autres passent par `html()` : `NEXUS-Paye-v1.html:836`, `NEXUS-Tempo-v2.html:732`, `NEXUS-Cockpit-v2.html:2622`, `NEXUS-Inventaire-Manager-v1.html:3825` (ces deux dernières avec des photos propres à la page).
- La photo est fixée par le nom de fichier : `nexus-banniere-station.js:23` retourne `assets/accueil/accueil-station-vito` suivi de `-nuit` selon le thème. Le dépôt ne contient que les six fichiers de cette photo dans `assets/accueil/`. Aucune photo d'une autre enseigne n'existe.
- Le commentaire de tête (lignes 6 à 9) dit déjà la voie : « une donnée par site ou enseigne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026un écran de Réglages et une migration : décisions de Frédéric ». C'est ce que la décision 1 tranche.
- `sites.logo_url` et `sites.couleur_accent` existent (baseline, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lignes 992 à 999) et sont lus par `NEXUS-Cockpit-v2.html:2641 et 2677` (logo) et édités par `NEXUS-Admin-Sites-v1.html:244 et 256`. Ce sont des champs du créateur, pas une enseigne. **Je ne recommande pas de les détourner** : une enseigne est un choix dans une liste fermée, un logo est une URL libre.

**Où stocker.** Ni `sites` ni une nouvelle table : `station_config.enseigne`.

| Critère | `sites` | `station_config` (recommandé) |
|---|---|---|
| Qui écrit | le créateur seul (`createur_update_sites`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026migration `20260728140338`, lignes 466 à 473) | un manager ou un gérant du site (politiques `upsert_station_config_manager` et `update_station_config_manager`, même migration, lignes 484 à 489) |
| Exigence du gérant | « réglé dans Paramètres station » | satisfaite sans nouvelle politique |
| Ligne existe toujours | oui (la ligne de site précède tout) | **non** : `station_config` peut n'avoir aucune ligne (c'est dit dans `20260905131500`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026l'en-tête, pour le fuseau) |
| Lecture à l'ouverture | déjà lue par `nexus-auth.js:243` (nom) | déjà lue, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026mémoïsée, par `nexus-station-config-lecture.js:17` (liste `COLONNES` fixe) |

Le second critère est le seul point contre `station_config` : une ligne absente veut dire « aucune enseigne », et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ce qui est précisément le comportement voulu (pas de bandeau) et non un repli. L'écriture par upsert (`on conflict (site)`) crée la ligne au premier réglage, comme le font déjà les cuves (`NEXUS-Parametres-Station-v1.html:3005`).

**Lecture synchrone.** `html()` est synchrone. L'enseigne doit donc être connue avant le rendu : ajouter `'enseigne'` à `COLONNES` de `nexus-station-config-lecture.js:17` (même lecture mémoïsée, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucune requête de plus) et la transmettre à `siteAvecBanniere`. **Coût à mesurer** : cette liste est celle que les épreuves de performance de l'accueil figent (`test_performance_accueil_20261213.js:24`). Une colonne de plus change l'épreuve, pas le nombre de requêtes.

**Le site pilote reçoit son enseigne actuelle par migration, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans changement visible** : une mise à jour d'une ligne (le site pilote), conditionnelle comme les migrations `20261110120000` et `20261218100000` (qui testent l'existence du site avant d'écrire, ce que la base de Test n'a pas). La clé de cette enseigne correspond au préfixe du fichier de photo existant.

**Liste fermée ou texte libre.** Recommandation : liste fermée dans un fichier de lexique (clé, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026libellé, préfixe de photo), reflétée par un CHECK. Ajouter une enseigne exige alors une migration et une photo, ce qui est le bon rythme (une photo sans enseigne ou l'inverse est un défaut visible). Question 4.1 pour le gérant.

### 1.2 Décision 2 : la TVA liée à un territoire

**Aujourd'hui.**

- `nexus-tva-regles-pilote.js:12` : `SITE_PILOTE`. Ligne 32 à 36 : `regleDeRayon(row, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026site)` retourne `null` pour tout site qui n'est pas le pilote. Ligne 37 : l'API exporte `SITE_PILOTE`.
- `nexus-politique-tarifaire-ecran.js:111-112` lit `SITE_PILOTE` et `TVA_CONFIRMATIONS_PILOTE` du module ; ligne 125 : `if (S.site === SITE_PILOTE)`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ajoute les règles au contexte tarifaire.
- `nexus-produits-mesure.js:10` charge le même module et la ligne 319 appelle `TR.regleDeRayon(r, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026site)`.
- **Une copie dans la base, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026hors de la liste du gérant** : `supabase/migrations/20261201100000_produits_s2.sql`, fonction `produits_confirmation_tva` (déclarée ligne 181, SECURITY DEFINER, `stable`). Ligne 202 : `if p_site <> '<identifiant du site pilote>' then return; end if;`, puis les mêmes rayons et les mêmes taux que le fichier JavaScript, avec la date du 18/11/2026 écrite en dur. C'est la même règle écrite deux fois : elle contredit 12.4 (« un seul calcul, une seule voix ») et elle bloquerait le second site même si le JavaScript était corrigé.
- Le registre `produits_tva_confirmations` passe toujours avant (même fonction, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lignes 192 à 198, et en-tête de `nexus-tva-regles-pilote.js`). Il est par site : rien à changer.

**Un champ territoire existe-t-il ?** Non. Recherche du mot « territoire » dans le code, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026les migrations et les pages (hors tests et docs) : aucune occurrence. Les éléments voisins existent et sont par site :

| Élément | Où | Nature |
|---|---|---|
| Fuseau IANA | `sites.timezone` (`20260905131500`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026NOT NULL) ; lecture `nexus-station.js:68-94` | par site, sans repli |
| Académie scolaire | `station_config.academie_scolaire` (`20261110110000`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026liste fermée de 36, null = non suivie) | par site, optionnel |
| Calendrier du site | `inventaire_calendrier_site` (`20260819022828:62`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026fériés et vacances | par site, **insérés à la main** pour le site pilote seulement |
| Calcul des fériés | `nexus-calendrier-site.js:5, et l'épreuve des confirmations de TVA du site pilote du 21/11/202617, 48` : « les 12 de la Martinique + Vendredi saint + Victor Schœlcher » | le calcul est écrit pour la Martinique, pas paramétré |

**Pourquoi ne pas déduire le territoire de l'existant.** Le fuseau ne le détermine pas (plusieurs territoires partagent un fuseau), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026l'académie est optionnelle et vaut « non suivie » pour un site qui ne suit pas le calendrier scolaire. Recommandation : un champ explicite `station_config.territoire`, liste fermée (clé et libellé dans un lexique, CHECK identique), valeur initiale `martinique` pour le site pilote, **sans défaut de colonne** (un défaut serait précisément le repli silencieux que la fiche cherche à retirer ailleurs).

**Ce que le territoire pilote.**

1. Les règles de TVA de rayon (fichier JavaScript et fonction SQL) : `regleDeRayon(row, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026territoire)`, `produits_confirmation_tva` lit le territoire du site au lieu de comparer à l'identifiant.
2. Le calcul des fériés de `nexus-calendrier-site.js` (aujourd'hui Martinique seule). Hors de la demande du gérant, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026signalé en section 7.
3. Aucune règle de taux ne change : la liste de rayons et les taux restent ceux du 18/11/2026. Un territoire sans règles retourne `null` comme aujourd'hui un site qui n'est pas le pilote (même comportement, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pas de taux inventé).

**Nom du fichier.** `nexus-tva-regles-pilote.js` garde son nom dans un premier temps : le renommer touche toutes les pages qui le chargent et leur `?v=` (règle du dépôt : un changement de version d'un script partagé s'applique à toutes les pages qui le chargent) et les épreuves qui lisent le nom (`test_tva_regle_unique_20261121.js:39`). Un renommage est un lot de nettoyage séparé, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026jamais dans le lot de sécurité.

### 1.3 Décision 3 : les pompes configurables

**Aujourd'hui (JavaScript).**

- `nexus-releves-piste.js:107-109` : le commentaire dit déjà « dette multisite, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lot C3 ». Lignes 110 à 112 : `ORDRE_PHYSIQUE` (pompes 1 à 4 avec deux produits chacune dans un ordre propre, pompe 5 avec le seul GNR). Ligne 113 : `POMPES = [1, 2, 3, 4, 5]`. Ligne 114 : `CLE_GNR = '5-GNR'`. Ligne 117 : `ORDRE_DECENIUM`, neuf lignes dont le GNR en troisième position. Ligne 119 : `LIGNE_DECENIUM`, la pompe 5 est lue sur la ligne « 1 GNR » de Decenium. Lignes 122 à 123 : l'ordre de recopie dérive de `ORDRE_DECENIUM`.
- Ligne 163 : `if (cle === CLE_GNR)` fixe 7 chiffres sans troncature ; les autres lignes sont à 6 chiffres. Lignes 189, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026202, 241 : les boucles passent par `POMPES` et `ORDRE_PHYSIQUE`. Ligne 315 : toutes ces constantes sont exportées.
- Page : `NEXUS-Releves-Piste-v1.html:108` (`DERNIERE_POMPE = Math.max(...R.POMPES)`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`:219 et :224` (pompes complètes), `:270` (référence GNR, exclut la clé GNR). La page lit et écrit `carburant_index_valeurs` en direct (`:201, :236, :253, :264, :276, :442`).

**Aujourd'hui (base).**

- Table `carburant_index_valeurs` (`20261016230000:112-127`) : `pompe smallint`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`produit text`, `valeur_sept_chiffres`, `valeur_decenium`, `troncature_sans_perte`, clé unique `(releve_id, pompe, produit)`. Le site est copié de la déclaration parente par un déclencheur BEFORE INSERT (`:135-147`).
- `20261220120000_gnr_releves_piste_pompe5.sql` (lignes 27 à 46) a posé les cinq contraintes qui encodent le site pilote : `carburant_index_valeurs_pompe_check` (pompe de 1 à 5), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`..._produit_check` (GO, SP ou GNR), `..._pompe5_gnr_check` (`(pompe = 5) = (produit = 'GNR')`), `..._valeur_decenium_check` (7 chiffres pour GNR, 6 sinon), `..._gnr_sans_troncature_check` (GNR : valeur Decenium égale à la valeur à sept chiffres). La fonction `carburant_index_corriger_valeur` (ligne 72 de cette migration) code en dur le même choix entre 6 et 7 chiffres.
- Politique d'insertion `ecriture_pompiste_ou_manager` (`20261016230000:163-180`) : insertion par la personne du jour ou un manager, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026**directement sur la table**, sans passer par une fonction. Aucune politique UPDATE ni DELETE (append-only voulu).
- `carburant_index_marquer_recopiee` ne filtre ni pompe ni produit (en-tête de `20261220120000`) : rien à changer.

**Configuration proposée (donnée, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pas code).** Une table `station_pompes`, une ligne par pistolet :

| Colonne | Sens |
|---|---|
| `site`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`pompe`, `produit` | clé (unique) ; `produit` dans la liste des carburants connus |
| `rang_physique` | position du pistolet sur la pompe, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026de gauche à droite |
| `position_decenium` | rang de la ligne dans la fenêtre « Volumes Carburant » (unique par site) |
| `ligne_decenium` | libellé de la ligne Decenium **seulement si elle diffère de la pompe physique** (null sinon) : c'est là que vit « pompe 5 sur la ligne 1 GNR » |
| `chiffres_decenium` | 6 ou 7 |
| `sans_troncature` | vrai si la valeur Decenium est la valeur à sept chiffres |
| `actif` | un pistolet retiré n'est pas supprimé |

Les constantes du fichier JavaScript deviennent le **jeu initial du site pilote**, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026inséré par migration, identique caractère pour caractère, avec une épreuve avant et après (section 2.3).

**Comment les contraintes de `carburant_index_valeurs` suivent la configuration, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026avec risques par option.**

| Option | Principe | Pour | Contre et risques |
|---|---|---|---|
| A. CHECK appelant une fonction qui lit `station_pompes` | la contrainte devient `check (nexus_pompe_valide(site, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pompe, produit, ...))` | une seule ligne | **exige EXECUTE de l'écrivain sur la fonction** (un pompiste insère : s'il n'a pas EXECUTE, l'insertion échoue pour une raison étrangère à la donnée), une contrainte qui lit une autre table n'est pas vérifiée quand cette table change, sauvegarde et restauration peuvent rejeter des lignes valides, PostgreSQL déconseille ce usage. **Je la déconseille.** |
| B. Déclencheur BEFORE INSERT lisant `station_pompes` | le déclencheur existant qui copie le site fait aussi la vérification | pas de droit à accorder si SECURITY INVOKER (la lecture de `station_pompes` suit le site de l'écrivain) | la vérification dépend de la RLS de lecture de `station_pompes` : un lecteur sans droit verrait zéro ligne et **refuserait tout** (échec fermé, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026mais peu lisible) ; un déclencheur ne couvre pas les lignes déjà écrites ; il faut le même contrôle dans `carburant_index_corriger_valeur`. Faisable, deuxième choix. |
| C. Clé étrangère composite vers `station_pompes` (recommandée) | `carburant_index_valeurs` porte `chiffres_decenium` ; `foreign key (site, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pompe, produit, chiffres_decenium) references station_pompes (site, pompe, produit, chiffres_decenium)` ; CHECK structurels qui ne dépendent plus de la disposition (`valeur_decenium ~ '^[0-9]+$'` et longueur égale à `chiffres_decenium`) | la clé étrangère est vérifiée **avec les droits du propriétaire de la table** : aucun EXECUTE ni SELECT demandé à l'écrivain ; elle ne se contourne pas par une écriture directe (le cas de la page actuelle) ; elle protège aussi quand la configuration change (suppression refusée tant qu'une valeur la référence) | ajout d'une colonne à une table append-only : renseignement des lignes existantes par la migration (écriture de propriétaire, hors RLS) et **vérification préalable qu'aucun déclencheur d'immuabilité ne la refuse** (même piège que la cascade qui déclenche le déclencheur d'immuabilité) ; `site` est copié par un déclencheur BEFORE INSERT, donc connu au moment du contrôle de clé étrangère (les clés étrangères sont vérifiées après les déclencheurs BEFORE) ; une `unique_violation` possible à l'ajout de `unique (site, pompe, produit, chiffres_decenium)` si la configuration du site pilote était saisie avec deux longueurs |
| D. Remplacer l'insertion directe par une fonction SECURITY DEFINER | une fonction `carburant_index_declarer(...)` qui valide, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026insère, et la politique d'insertion est retirée | contrôle le plus complet, une seule voix | **change le chemin d'écriture de la page** (la page insère directement aujourd'hui) ; une fonction DEFINER de plus à auditer (la règle du lot de sécurité DEFINER est d'en ouvrir le moins possible) ; refonte de `NEXUS-Releves-Piste-v1.html`. Plus tard, pas dans ce lot. |

**Recommandation : C.** Elle ne demande aucun droit d'exécution, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ne rouvre aucune fonction DEFINER, ne change pas le chemin d'écriture, et fait de la configuration une dépendance réelle des données. Le point à instruire avant d'écrire : le renseignement de `chiffres_decenium` sur les lignes existantes et l'absence de déclencheur qui s'y oppose (à lire sur la base de Test par Guardian, je ne l'ai pas lu).

**`carburant_index_corriger_valeur`** (corps de `20261220120000:48-110`) doit lire `chiffres_decenium` de la ligne corrigée au lieu de comparer à `'GNR'`. C'est une fonction existante (DEFINER) : remplacée par un `create or replace` de signature identique, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans élargir ses droits.

**Équivalence avant et après.** L'épreuve de la décision : pour le site pilote, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026l'ensemble des triplets acceptés (pompe, produit, longueur Decenium) par l'ancien jeu de contraintes et par la nouvelle configuration est **identique**, et les constantes JavaScript (`POMPES`, `ORDRE_PHYSIQUE`, `ORDRE_DECENIUM`, `LIGNE_DECENIUM`) reconstruites depuis la configuration égalent les constantes d'origine. Les mutants (règle 12.10) : une ligne de configuration modifiée (position, longueur, ligne Decenium), une ligne retirée, deux positions identiques, un pistolet inactif accepté.

### 1.4 Décision 4 : les cuves

**Peut-on ajouter ou retirer une cuve, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026activer ou désactiver un produit dans « Cuves & capacités carburants » ?**

- **Activer ou désactiver un produit : oui.** Une case `actif` par produit (`NEXUS-Parametres-Station-v1.html:2975`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lecture ; `:2990`, enregistrement).
- **Ajouter ou retirer une cuve : non.** La liste des cuves d'un produit est celle de la configuration lue ou de `CUVES_PAR_DEFAUT` : l'écran fait `base.cuves.map(...)` (`:2964, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026:2990`). Il édite le libellé et la capacité des cuves existantes, il n'en crée aucune.
- **Ajouter un produit : non.** `ORDRE_CARBURANTS = ['go', et l'épreuve des confirmations de TVA du site pilote du 21/11/2026'sp95', 'gnr']` est une liste fixe de l'écran (`:2887`). Un produit hors de ces trois n'a pas d'écran de réglage.
- L'enregistrement écrit `station_config.cuves_carburants` par un upsert qui ne cite que cette colonne (`:3005-3007`) : chaque réglage garde son écrivain, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026bon point à conserver.

**Où `CUVES_PAR_DEFAUT` agit.** `nexus-carburant-donnees.js:585-589` : trois produits, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026le gasoil en deux cuves de capacités différentes, le sans plomb et le GNR en cuve unique ; c'est la description du site pilote (le commentaire des lignes 579 à 584 le dit). `chargerCuvesConfig` (`:590-595`) retourne cette valeur dans **deux cas** : erreur de lecture, et ligne absente ou colonne vide. Elle retourne aussi un drapeau `parDefaut: true`. **Aucun appelant ne lit ce drapeau** : recherche de `parDefaut` dans tout le code hors tests, seules les trois lignes de `nexus-carburant-donnees.js` le citent.

**Les lecteurs, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026deux familles.**

| Lecteur | Fichier et ligne | Se replie sur le défaut du site pilote ? |
|---|---|---|
| Brief carburant | `nexus-brief-donnees.js:175` (appelle `chargerCuvesConfig`) | oui |
| Rapport (économie carburant) | `NEXUS-Rapport-v1.html:376-381` | oui |
| Pilotage carburants | `NEXUS-Carburants-Pilotage-v1.html:1544` (situation du jour, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026cartes `:1711`) | oui |
| Paramètres Station (formulaire) | `NEXUS-Parametres-Station-v1.html:2978`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`:2894`, `:2961`, `:2988` | oui (affiche le défaut comme s'il était la configuration) |
| Réception carburant (données) | `nexus-reception-donnees.js:35-43` (lit la colonne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`|| {}`) | **non** : liste vide |
| Réception mobile | `nexus-reception-mobile-fix-v1.js:53-55` (`|| {}`) | **non** |
| Commande carburant (données) | `nexus-carburant-commande-donnees-core.js:63-68` (`|| null`) ; ligne 573 : « Configuration Commande Carburant absente pour ce site » | **non** : état « absent » dit |
| Paramètres, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ordre des cuves de réception | `NEXUS-Parametres-Station-v1.html:3143-3151` (`|| {}`) | **non** |

Conséquence : sur un site sans configuration, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026les écrans de pilotage **affichent les cuves du site pilote avec leurs capacités** (stock, autonomie, cartes) pendant que la réception et la commande disent qu'il n'y a rien. C'est le cas typique du faux calcul sur cuves supposées que la décision veut interdire.

**Écran « Cuves à configurer ».** Comportement proposé : tant que la colonne est absente ou vide, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucun écran n'affiche de cuve, de capacité, de stock en pourcentage, d'autonomie ni de commande pour ce site ; à la place, une carte unique « Cuves à configurer » (état de donnée « Non disponible » avec son motif, 12.3) avec un seul bouton vers Paramètres Station (réservé au droit d'écrire). Moteurs et écrans concernés (liste à vérifier à la lecture du lot, je n'ai pas suivi chaque appel interne) :

- `nexus-carburant-moteur.js` : `CLES_CARBURANT`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`capaciteTotale`, l'ordre physique des cuves du gasoil (commentaire ligne 647), autonomie et jauges.
- `nexus-carburant-commande-moteur.js` et `nexus-carburant-commande-donnees-core.js` : besoin, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026fenêtre, réception planifiée (lit déjà `cuves.gnr.actif` ligne 13 et 822 : un produit inactif est exclu).
- `nexus-reception-moteur.js:91-114` (`construireListeCuvesOrdonnee`) : suit déjà les produits actifs.
- Brief (`nexus-brief-donnees.js:175-189`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026Rapport (`:376-381`), Pilotage (`:1544, :1711-1738`), `nexus-carburants-ui-correctifs-20260901.js:94-109`.
- Épreuves à adapter : `test_brief_perf_b0_chaine_carburant.js:27` et `test_brief_perf_b0_repli.js:34` simulent déjà une configuration vide ou nulle ; elles figent le comportement actuel et devront dire « Cuves à configurer ».

**Proposition de réglage.** Plus de repli : `chargerCuvesConfig` retourne `{ config: null, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aConfigurer: true }` (nom du drapeau à fixer, il doit être **lu**). Le formulaire de Paramètres Station permet : ajouter ou retirer une cuve d'un produit (identifiant stable, libellé, capacité), ajouter un produit parmi une liste fermée de carburants, désactiver un produit. Garde-fous : une cuve qui a des jaugeages ne se supprime pas (elle se désactive), les identifiants de cuve ne changent pas (ils sont cités par `ordre_cuves` de la réception). Le jeu du site pilote est **réécrit par migration** dans la colonne si elle est vide : sinon son écran passerait à « Cuves à configurer » le jour du changement (question 4.6).

### 1.5 Décision 5 : points à joindre

**a) Le créateur peut-il ouvrir son propre accès à une station ? Arbitrage de sécurité.**

État du dépôt (à confirmer sur la base) :

- La politique `createur_update_sites` laisse le créateur modifier `sites` (`20260728140338:469-471`).
- Mais la migration `20260906100000_garde_createur_sites.sql` pose le déclencheur `nexus_acces_createur_immuable` (lignes 41 à 66) : **toute identité authentifiée** (`auth.uid()` non nul) qui change `acces_createur_autorise` est refusée (42501). Seul un chemin sans session (migration, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026console service) le change. Le commentaire (lignes 1 à 38) donne la doctrine : « le créateur contrôle NEXUS ; le client contrôle l'usage de ses données ».
- **La page Admin Sites écrit pourtant ce champ** : `NEXUS-Admin-Sites-v1.html:405-412` (`update({ acces_createur_autorise: autorise })`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026et affiche « Accès autorisé » en cas de succès. Avec le déclencheur en place, ce bouton échoue (`Erreur : réessayez.`, ligne 411). Et `docs/deploiement/procedure-mise-en-route-station.md:133` dit que le créateur la pose « sur décision du gérant ». **Les trois textes se contredisent.** Je ne sais pas, sans lire la base, lequel est vrai en Production ou sur Test.
- Pour ouvrir un second site, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ce point est bloquant : sans accord, le créateur ne lit ni la mise en route (`mise_en_route_etat`, migration `20261219100000`) ni aucune donnée du site, et les politiques de lecture créateur exigent ce drapeau.

Options :

| Option | Principe | Risques |
|---|---|---|
| 1. Statu quo documenté : pose par migration ou console | le créateur, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sur décision écrite du gérant, pose le drapeau hors session | trace excellente (revue de diff), mais **ce n'est pas un geste de l'application**, il faut un accès console à chaque ouverture, et le bouton Admin Sites doit être retiré ou grisé avec un texte vrai |
| 2. Le gérant du site accorde l'accès (recommandée) | une fonction `site_accorder_acces_createur(p_site, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026p_accord)`, appelée par le gérant **de ce site** depuis Paramètres Station, journalise (qui, quand, valeur) et pose le drapeau ; le déclencheur reconnaît cette seule fonction | respecte la doctrine (le client décide de l'accès à ses données) ; une fonction SECURITY DEFINER de plus, à revoir : droit réservé au gérant du site (`current_employee_site_id()` et rôle gérant), `search_path` fixé, EXECUTE retiré à public et anon puis accordé à authenticated, journal en ajout seul ; l'assouplissement du déclencheur ne doit pas rouvrir la porte au créateur |
| 3. Demande du créateur, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026acceptation du gérant | comme 2, avec une demande visible côté gérant avant la pose | plus de pièces (table de demandes, écran), meilleure traçabilité ; plus long, probablement inutile pour le second site |
| 4. Retirer le garde-fou pour le créateur | le déclencheur laisse passer le créateur | **refusé** : annule la doctrine du 06/09/2026 et la lecture du consentement par les politiques |

Recommandation : option 1 **pour l'ouverture du second site** (rien en Production avant le 23/12, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une migration de pose, trace par diff) et option 2 comme lot suivant, avec le texte de l'écran Admin Sites corrigé dès maintenant. Question 4.2.

**b) `current_employee_role`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`current_employee_site_id`, `je_suis_createur` exécutables par `anon`.**

- Définitions : baseline (`20260101000000`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`current_employee_site_id` ligne 201, `je_suis_createur` lignes 449 à 454, SECURITY DEFINER, `stable`), reprises par `20260728135643` et `20261018200000` (fixation du `search_path`). Elles lisent `employees` pour `auth.uid()` : **sans session, elles retournent null ou faux**, elles ne divulguent rien à `anon`.
- Preuve existante côté dépôt : `outils/controle-catalogue-rls-test.sql:246-248` constate ces trois fonctions comme « dette préexistante » (le contrôle dit si `anon` peut les exécuter, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026il ne l'impose pas).
- **Appelants** : 125 fichiers de migration les citent. Aucun appel direct côté pages ou scripts (recherche de `rpc('current_employee_role'`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`rpc('current_employee_site_id'`, `rpc('je_suis_createur'` : aucune occurrence). Ils sont appelés par les **politiques RLS** et par les corps de fonctions. Le risque principal : les politiques déclarées **sans clause `to`** s'appliquent aussi au rôle `anon`, et leur prédicat appelle ces fonctions. Retirer EXECUTE à `anon` ferait passer ces accès anonymes de « zéro ligne » à **une erreur de droit** (42501). C'est exactement l'effet de bord que `20261217100000` documente pour `est_pompiste_du_jour` (ligne 36 de son en-tête). Les politiques concernées ne se comptent pas sans lecture de `pg_policies` (non lue ici).
- **Ce que je recommande, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans rien appliquer** : (1) lister sur Test, par `pg_policies`, les politiques qui s'appliquent à `anon` et qui appellent l'une des trois ; (2) pour chacune, la rendre `to authenticated` ; (3) seulement ensuite retirer EXECUTE à `public` et `anon` (règle déjà établie : `revoke from public` ne ferme pas `anon`, il faut les deux) ; (4) rejouer l'épreuve RLS du catalogue, passée de « dette » à « refusé ». Preuve attendue : l'appel sous `anon` est refusé, une session `authenticated` conserve l'accès, aucune politique ne change de résultat pour un compte connecté.
- Lot S1 (section 3). **Rien appliqué**.

**c) « La règle du 17/12 : prénom de connexion unique sur tout NEXUS ».**

Elle **existe**, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sous forme de contrôle à la création du compte et non de contrainte de base :

- `outils/controle-prenom-unique.sql` et `outils/controle-prenom-unique.js` (« règle du gérant, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026GO Test Guardian 7812341008 », en-tête du `.js`) ;
- `docs/deploiement/procedure-creation-compte-employe.md`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026section 0 : contrôle préalable obligatoire ; la note ajoute que ce contrôle **ne change pas la connexion** (`nexus_connexion.resoudre` compare sans la casse, avec les accents) ;
- l'amorçage `outils/recette/gerant_test/gerant_test_creer.sql` appelle le même contrôle ;
- l'épreuve `test_prenom_unique_creation_compte_20261217.js` (mutant R5 : le contrôle retiré de l'amorçage) ;
- `nexus_identifiant_de_connexion(text)` garde EXECUTE pour `anon` par exception documentée (`docs/deploiement/procedure-securite-definer-etape5-production-20261018.md`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ligne 50) : c'est la fonction de la connexion, pas une dette.

**Ce que la règle ne fait pas** : aucune contrainte d'unicité en base, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucun index unique. Un manager qui crée un compte sans suivre la procédure peut créer un doublon. Pour deux sites, la règle devient un risque réel (un prénom déjà pris sur l'autre site rend la connexion ambiguë, ou refusée si l'ambiguïté est refusée). **Je n'invente rien** : je ne sais pas ce que `nexus_connexion.resoudre` fait d'une ambiguïté (la fonction n'est pas lue dans cette fiche).

**d) `NEXUS-Mon-Planning-v1.html:139`** : `const siteId = employee.site_id || '<identifiant du site pilote>';`. Repli silencieux sur le site pilote pour un employé sans site. La page est derrière `nexusRequireAuth` (ligne 136), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026donc `employee.site_id` est normalement présent ; mais le repli est précisément le défaut que `nexus-station.js:6-12` a retiré ailleurs. Correction : refuser (message « votre compte n'est rattaché à aucun site ») au lieu de se replier. Une ligne de code plus un message, lot R.

**e) Dictionnaire `codesSite` de l'import de planning.**

- `nexus-planning-sheets-moteur.js:114-123` : `codesSite` est un dictionnaire explicite `{ code: site }`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lu de `station_config.planning_codes_sites` (`NEXUS-Planning-v1.html:317, :370, :906` ; Paramètres Station `:1245, :1431-1462, :1503`). Un code absent du dictionnaire est une anomalie, pas un site par défaut : **le mécanisme est par site et sain**.
- Mais `nexus-planning-sheets-moteur.js:44` : `CODES_SITE_OBSERVES`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une liste de **cinq codes observés dans la feuille du site pilote**, servant à « reconnaître comme codes de site » (ligne 135) quand le dictionnaire est fourni en liste. C'est une constante propre à un classeur. Pour le second site, deux options : l'étendre à la main (fragile) ou la faire dériver de `planning_codes_sites` (recommandé : une seule voix, la liste de reconnaissance devient les clés du dictionnaire du site). La migration `20260919180000:715` documente `{"code": "<site>"}` comme forme de la colonne et pose un déclencheur qui exige un site existant.

**f) Défaut de site restant sur `mission_completions`.**

- `NEXUS-Missions-v1.html:1332-1344` dit que `mission_completions.site_id` est `NOT NULL DEFAULT '<site pilote>'`. **Ce commentaire est probablement périmé** : la migration `20261217120000_multisite_a3_defauts_site.sql` retire les défauts de 54 colonnes dont `('mission_completions', et l'épreuve des confirmations de TVA du site pilote du 21/11/2026'site_id')` (ligne 118 de la liste) et pose une garde par déclencheur qui refuse un site nul ou étranger.
- **Non mesuré** : cette migration est-elle appliquée en Production ? Sa propre en-tête dit « Test d'abord, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026Production sur un GO distinct ». Si elle ne l'est pas, le défaut existe encore sur les 54 colonnes et toute écriture sans site ira au site pilote. **À demander à Guardian** : lecture de `information_schema.columns.column_default` ne suffit pas (elle omet des cas, règle du dépôt) ; utiliser `pg_attrdef`.
- Défauts hors de la liste de 54 : voir section 7.

**g) Toute autre constante de site.** Recherche exhaustive du littéral de l'identifiant du site pilote dans les `.js` et `.html` de la racine (hors tests, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026hors `docs`, hors `.github`, hors `outils`) puis dans les migrations. Résultat complet en section 7, tableau « constantes de site ».

---

## 2. Migrations proposées (non écrites)

Aucun fichier SQL n'est joint. Pour chaque lot : objets, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ordre, qualification `garde-ordre-migration-code`, retour arrière, risques. Rappel des règles du dépôt qui s'appliquent à toutes : `revoke` public **et** anon **et** authenticated avant tout `grant` ciblé ; fonctions SECURITY INVOKER sauf nécessité (et alors `search_path` fixé) ; une colonne générée doit être immuable ; un upsert sous RLS exige une politique de lecture ; l'épreuve d'empreinte de l'artefact et les épreuves de manifeste rougissent à tout ajout de migration (les constantes se lisent dans le journal de la CI, jamais en local).

**Qualification `garde-ordre-migration-code`.** Pour chaque migration : si le code qui la précède ne l'exige pas, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026qualification « la migration d'abord, l'ancien code l'ignore » (cas des colonnes nulles et des tables nouvelles) ; si le code lit une colonne qui n'existe pas encore, qualification inverse, et la page doit dire proprement « colonne absente » (comme le fait le lot MULTISITE-B1). La garde rend `MESURE_ABSENTE` tant que la mesure de Guardian n'est pas inscrite : je ne touche pas `mesure` ni `valide_par`.

### 2.1 Lot E : l'enseigne

1. `alter table station_config add column if not exists enseigne text` (nullable, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans défaut), CHECK sur la liste fermée (`enseigne is null or enseigne in (...)`).
2. Reprise du site pilote : `update ... set enseigne = <clé de l'enseigne actuelle> where site = <site pilote> and enseigne is null`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026**conditionnelle** (la base de Test n'a pas ce site, la migration ne doit ni échouer ni l'inventer). Aucune ligne `station_config` n'est créée : si la ligne du site pilote n'existe pas, la migration le dit et ne fait rien.
3. Aucun GRANT, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucune POLICY, aucune fonction : les politiques d'écriture existantes de `station_config` couvrent.
4. Ordre : migration d'abord (l'ancien code ignore la colonne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026le site pilote ne voit aucune différence), puis code (lecture de `enseigne`, retrait de `SITES_BANNIERE_VITO`).
5. Retour arrière : `drop constraint`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`drop column` (fichier dans `supabase/retours/`).
6. Risques : la liste fermée du CHECK et le lexique du code doivent rester identiques (épreuve de concordance) ; l'aperçu de recette (`SITE_APERCU_BANNIERE`) doit rester ou être remplacé par une enseigne posée sur le site de Test.

### 2.2 Lot T : le territoire et la TVA

1. `alter table station_config add column if not exists territoire text`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026CHECK liste fermée (initialement une seule valeur), sans défaut.
2. Reprise du site pilote (`martinique`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026conditionnelle comme 2.1.
3. `create or replace function produits_confirmation_tva(...)` : la comparaison à l'identifiant du site pilote (ligne 202 de `20261201100000`) devient la lecture du territoire du site. **La fonction est SECURITY DEFINER** : conserver exactement son `search_path`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ses droits (revoke et grant déjà posés, à relire dans la migration qui les a posés) et ses colonnes de sortie. Rien d'autre ne change dans le corps. Un territoire nul retourne comme aujourd'hui un site non pilote : aucune confirmation.
4. Pas de table de règles : les règles de rayon restent des données de paramétrage dans le fichier JavaScript et dans la fonction, **identiques**. L'épreuve existante qui les compare (`test_tva_regle_unique_20261121.js`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026) est étendue : mêmes taux pour tout site de territoire `martinique`, aucun taux pour un autre territoire. Mettre les règles dans une table serait un lot en soi (question 4.3).
5. Ordre : migration (colonne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026reprise), puis code qui lit le territoire, puis fonction. **Attention** : la fonction doit être remplacée **avant** que le second site soit créé, sinon elle l'exclut.
6. Retour arrière : restaurer le corps antérieur de la fonction (copie de `20261201100000:181-215`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026supprimer la colonne.
7. Risques : une fonction DEFINER modifiée (revue Guardian, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026empreinte des corps avant et après) ; la liste des territoires autorisés ; le calendrier (section 7, ligne « calcul des fériés ») est un lot séparé.

### 2.3 Lot P : les pompes

1. Table `station_pompes` (colonnes de la section 1.3), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026clé primaire `(site, pompe, produit)`, `unique (site, position_decenium)`, `unique (site, pompe, produit, chiffres_decenium)` (cible de la clé étrangère), `site` référence `sites`.
2. RLS : lecture par le site (`current_employee_site_id()`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lecture créateur seulement avec `acces_createur_autorise` (même prédicat que `station_config`), écriture par un manager ou un gérant du site, aucune politique DELETE (un pistolet se désactive). Droits de table : `revoke all` à public, anon, authenticated, puis `grant select` et les droits d'écriture ciblés à authenticated ; les colonnes qui ne doivent pas changer (`pompe`, `produit`) le sont par un déclencheur BEFORE UPDATE (leçon des colonnes immuables).
3. Jeu initial du site pilote : insertion conditionnelle, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026identique aux constantes de `nexus-releves-piste.js:110-119`.
4. `alter table carburant_index_valeurs add column chiffres_decenium smallint`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026renseignement par la migration (6, sauf GNR à 7), puis NOT NULL.
5. Retrait des cinq contraintes de la décision GNR (liste en section 1.3), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026remplacées par : CHECK structurel `(valeur_decenium ~ '^[0-9]+$' and length(valeur_decenium) = chiffres_decenium)`, clé étrangère composite vers `station_pompes`, et un CHECK `sans_troncature` lu de la configuration seulement par la clé (l'égalité des deux valeurs se garde dans la fonction de correction et dans la page, ou par une colonne `sans_troncature` portée par la ligne et référencée par la même clé étrangère).
6. `create or replace function carburant_index_corriger_valeur(...)` : le choix 6 ou 7 chiffres lit `chiffres_decenium` de la ligne. Signature identique, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026droits inchangés.
7. Ordre : **table et jeu initial d'abord**, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026puis la colonne et le renseignement, puis les nouvelles contraintes (en `not valid` puis `validate constraint` si la table est grande), puis le retrait des anciennes ; le code lit la configuration ensuite. L'ancien code continue d'écrire sans `chiffres_decenium` : **il faut un défaut ou un déclencheur** qui renseigne la colonne pendant la transition, sinon l'ancienne page échoue. C'est le point de conception le plus délicat du lot (question à trancher à l'écriture : déclencheur BEFORE INSERT qui renseigne depuis la configuration).
8. Retour arrière : refuse s'il existe des lignes qui ne tiennent pas dans l'ancien schéma (pompe supérieure à 5, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026produit autre que GO, SP ou GNR), comme le fait `supabase/retours/20261220120000_retour_gnr_releves_piste.sql`.
9. Risques : append-only (voir option C, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026section 1.3) ; `unique_violation` à la pose des clés ; un CHECK qui lirait une fonction exigerait EXECUTE de l'écrivain (écarté) ; 125 migrations ne touchent pas cette table, la dépendance est locale.

### 2.4 Lot C : les cuves

Pas de migration de schéma : la colonne `station_config.cuves_carburants` (jsonb) existe. Une migration de données seulement : réécrire la valeur du site pilote par la valeur de `CUVES_PAR_DEFAUT` **si et seulement si la colonne est vide**, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pour que l'écran « Cuves à configurer » ne s'applique pas à lui. **Lecture préalable obligatoire** : savoir si le site pilote a déjà une configuration enregistrée (non mesuré ici). Ordre : cette reprise **avant** le code qui retire le repli. Retour arrière : remettre la colonne à null (seulement pour les lignes écrites par cette migration, d'où un marqueur dans la valeur ou une table de trace).

### 2.5 Lot S : sécurité

- S1, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026fonctions `anon` : lecture de `pg_policies` (preuve), puis une migration unique qui passe les politiques concernées à `to authenticated`, puis `revoke execute ... from public, anon` sur les trois fonctions. Retour arrière : `grant execute ... to public, anon` et retour des clauses `to`. Qualification : la migration d'abord, aucun code ne les appelle.
- S2, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026accord d'accès du créateur : voir 1.5 a. Option 1 : une migration de pose par site, par décision écrite. Option 2 : une fonction DEFINER, une table de journal, un assouplissement du déclencheur ; migration plus code.
- S3 (si le gérant le décide) : unicité du prénom de connexion en base (index unique sur une valeur normalisée sans accents ni casse), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026précédée d'un état des doublons par lecture seule de Guardian (sans nom dans le rapport). À arbitrer (question 4.5).

---

## 3. Découpage en lots

**Ce qui peut être fait avant l'inventaire du 23/12 : rien en Production, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026rien qui y mène.** La conception, cette fiche, les maquettes et leur revue sont admises ; une migration écrite sur une branche l'est aussi, **à condition de ne pas être appliquée ni fusionnée vers `production`** avant la clôture de l'inventaire. Je ne propose pas d'écrire de migration avant que le gérant ait répondu à la section 4.

| Lot | Contenu | Dépend de | Taille relative | Sécurité |
|---|---|---|---|---|
| S1 | fonctions `anon` (preuve, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026politiques, revoke) | rien | M | oui, premier |
| S2 | accord d'accès du créateur (option 1 puis 2) ; correction du texte de l'écran Admin Sites | décision 4.2 | S (option 1) puis M (option 2) | oui, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026premier |
| R | replis de site du code (`Mon-Planning`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pages d'outil, section 7) | rien | S | non |
| E | enseigne (colonne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026reprise, code, écran Paramètres) | R n'est pas requis | S | non |
| T | territoire et TVA (colonne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026fonction DEFINER, code) | E (même ligne `station_config`, pas obligatoire) | M | revue DEFINER |
| C | cuves (reprise, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026retrait du repli, écran « Cuves à configurer », ajout et retrait de cuve) | reprise du site pilote vérifiée | L (le plus grand en écran et en épreuves) | non |
| P | pompes (table, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026colonne, contraintes, fonction, page Relevés Piste) | décision 4.4 | L | oui (RLS, DEFINER modifiée, append-only) |
| A | pages (Paramètres Station : Enseigne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026Territoire, Pompes, Cuves) | maquettes validées, lots E, T, C, P | M par section | non |

**Ordre recommandé : S1 et S2 d'abord (aucun écran, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026aucun risque d'usage), puis R, puis E et T (une colonne chacun, réversibles, rapides), puis C, puis P, puis A section par section.** Le lot P est volontairement après C : la configuration des pompes s'écrit dans un écran qui n'existe pas encore, et le site pilote peut vivre avec la disposition actuelle tant que le second site n'enregistre pas de relevé de piste. À confirmer avec le gérant : le second site a-t-il une piste avec compteurs à relever à l'ouverture ? (question 4.4)

**Avant le premier jour du second site (condition d'ouverture)** : S1, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026S2 (option 1 suffit), E (sinon aucun bandeau, ce qui est acceptable), T (sinon aucune confirmation de TVA, ce qui est acceptable : état « Non disponible » dit), C (**obligatoire** si le second site vend du carburant : sans lui les écrans de pilotage montrent les cuves du site pilote). P seulement s'il a un relevé de compteurs.

---

## 4. Décisions ouvertes pour le gérant

Questions fermées, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une recommandation chacune.

1. **Enseigne : liste fermée ou texte libre ?** Recommandation : liste fermée (une enseigne = un libellé + une photo + une migration). Réponse attendue : oui, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ou non avec la raison.
2. **Accord d'accès du créateur : qui le pose ?** Recommandation : pour l'ouverture, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026par migration sur décision écrite du gérant (option 1) ; ensuite, par le gérant du site depuis Paramètres Station (option 2). Le gérant accepte-t-il que le créateur ne puisse jamais le poser seul ? (La doctrine du 06/09/2026 dit oui.)
3. **TVA : les règles de rayon restent-elles dans le code (une fois en JavaScript, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une fois en SQL) ou entrent-elles dans une table par territoire ?** Recommandation : dans le code pour l'ouverture, une table par territoire plus tard, quand un second territoire existe. Un second territoire est-il prévu à court terme ?
4. **Pompes : le second site a-t-il une piste avec relevés d'index à l'ouverture ?** Recommandation : si non, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026le lot P attend. Si oui, quelle disposition (nombre de pompes, produits par pompe) ? Réponse sans nom ni chiffre réel, dans la fiche de configuration.
5. **Prénom de connexion unique : contrainte en base ?** Recommandation : oui, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026après un état des doublons par lecture seule. Sinon, le contrôle reste une procédure et le risque d'un doublon entre deux sites reste ouvert.
6. **Cuves du site pilote : les réécrire dans la base à la reprise ?** Recommandation : oui, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pour que son écran ne devienne pas « Cuves à configurer ». Le gérant confirme-t-il que les cuves actuellement affichées pour le site pilote sont les bonnes (à comparer à la valeur enregistrée, lecture seule par Guardian) ?
7. **Le calcul des fériés (Martinique seule) est-il dans la demande ?** Recommandation : oui dans le lot T si le second site est en Martinique (rien à faire de plus que lui donner ses lignes de calendrier) ; non si le second site est ailleurs (le calcul devient paramétré par territoire, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026autre lot).
8. **Retirer le bouton « Accès autorisé » d'Admin Sites** tant que S2 n'est pas livré, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026ou le laisser avec un message vrai ? Recommandation : message vrai (« ce réglage se pose par décision du client, hors de l'écran »).

---

## 5. Maquettes à produire et spécification pour l'agent des pages

**Sections de Paramètres Station à maquetter** : Enseigne, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026Territoire, Pompes, Cuves & capacités carburants (version avec ajout, retrait et état « à configurer »). Jour et Nuit, à 375 px et à 1280 px, soit 16 vues. Fichier de maquette : `docs/conception/maquettes/` (HTML statique, jetons `--t-*`, `nexus-theme.js` synchrone dans l'en-tête, IBM Plex, rayons 12 et 8, aucun emoji). Je ne les produis pas dans ce lot, qui est de documentation seule.

**Spécification en prose pour l'agent des pages** (règles : une carte = une question, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026pas de tableau sauf outil de travail, premier écran sans défilement, aucun bouton sans destination, un seul niveau de chevron, libellés dans un fichier de lexique, 12.4 aucune formule dans la page).

**Section Enseigne (une carte).** Question de la carte : « Quelle enseigne affiche cette station ? ». Contenu : l'enseigne courante, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une liste fermée de choix avec le nom de chaque enseigne, l'aperçu de la bannière du thème actif, un bouton « Enregistrer ». État vide (aucune enseigne) : « Aucune enseigne choisie, la station n'affiche pas de bandeau. » Erreur d'enregistrement : « L'enseigne n'a pas été enregistrée, réessayez. » (jamais un message de console). Droit : manager et gérant ; pour les autres, la carte n'apparaît pas.

**Section Territoire (une carte).** Question : « Dans quel territoire est cette station ? ». Contenu : une liste fermée, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026une phrase qui dit ce qu'il pilote (« règles de TVA des rayons, jours fériés ») sans chiffre. État vide : « Territoire non choisi. Les confirmations de TVA par rayon ne sont pas appliquées. » avec l'état de donnée « Non disponible » et son motif (12.3). Changement de valeur : confirmation en deux temps (un territoire change des règles, il ne se bascule pas d'un clic).

**Section Pompes (un niveau, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026deux cartes).** Carte 1 : « Combien de pompes, et quels produits ? » : une ligne par pompe, dans l'ordre physique de gauche à droite, avec ses pistolets ; ajouter ou retirer une pompe, un pistolet. Carte 2 : « Dans quel ordre Decenium les affiche-t-il ? » : la liste des lignes de la fenêtre Volumes Carburant dans leur ordre, avec, quand une pompe est lue sur la ligne d'une autre, le libellé de cette ligne. Règle d'interface : un pistolet qui a déjà reçu des relevés ne se supprime pas, il se désactive avec le texte « Retiré : ses relevés restent consultables ». Erreurs en clair : « Deux lignes occupent la même position. », « Un produit est déclaré deux fois sur la même pompe. » Liste de plus de 10 lignes : recherche, tri, filtres (règle du référentiel) ; non attendue pour des pompes.

**Section Cuves & capacités (une carte par produit).** Question : « Quelles cuves contient ce produit ? ». Contenu : la liste des cuves (nom, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026capacité), ajouter, retirer (si aucun jaugeage), désactiver le produit. État « Cuves à configurer » : carte unique en tête de la page de pilotage carburants, état « Non disponible » et motif (« Aucune cuve n'est enregistrée pour cette station. »), un seul bouton vers Paramètres Station, aucun pourcentage, aucune autonomie, aucune commande tant qu'il n'y a pas de cuve. Erreur de capacité : « Indiquez une capacité supérieure à zéro. » (aucune alerte native : un `alert()` est invisible au DOM de la recette, règle du dépôt).

**À livrer pour la revue** : captures des seize vues, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026lexique des libellés, liste des composants réutilisés (cartes `.carte-op`, champs, boutons de Paramètres Station) et des composants nouveaux (aucun attendu), rapport de `test_charte_interface.js` avant et après. La recette visuelle revient à Guardian ; une CI verte ne valide pas une interface.

---

## 6. Ce que je n'ai pas pu établir

- **L'état des bases.** Aucune lecture de Test ni de Production. Je ne sais pas : si la migration `20261217120000` (défauts de site retirés) est appliquée en Production ; si `20260906100000` (accès créateur immuable) l'est ; quels droits `anon` a réellement sur les trois fonctions ; quelles politiques s'appliquent à `anon` ; si le site pilote a une configuration de cuves enregistrée ; si des déclencheurs d'immuabilité s'opposent au renseignement d'une colonne sur `carburant_index_valeurs` ; ce que `nexus_connexion.resoudre` fait d'un prénom ambigu.
- **Les lignes de code des appels internes des moteurs carburant** : la liste des moteurs et écrans de la décision 4 est celle que donnent les recherches de `chargerCuvesConfig`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026`cuves_carburants` et `cuvesConfig`. Un appel indirect m'a échappé s'il passe par une variable.
- **Le rendu** : aucun écran n'a été vu (pas de navigateur dans ce lot). Toutes les spécifications d'écran sont posées par construction.
- **Les performances** de la lecture mémoïsée de `station_config` avec deux colonnes de plus : non mesurées.
- **Les épreuves** : la suite complète n'a pas été lancée (documentation seule) ; les noms d'épreuves cités viennent de la lecture du dépôt.

---

## 7. Ce que l'audit trouve de plus que la liste du gérant

### 7.1 Constantes de site et replis (recherche exhaustive du littéral de l'identifiant du site pilote, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026hors tests)

| Où | Ligne | Nature | Proposition |
|---|---|---|---|
| `nexus-banniere-station.js` | 10 | liste de sites avec bannière | décision 1 |
| `nexus-tva-regles-pilote.js` | 12, et l'épreuve des confirmations de TVA du site pilote du 21/11/202633 | site de référence des règles de TVA | décision 2 |
| `NEXUS-Mon-Planning-v1.html` | 139 | repli `employee.site_id \|\|` | refuser (lot R) |
| `NEXUS-Debug-v1.html` | 102, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026758 | valeur initiale et repli de `SITE_ACTUEL` | refuser ou lire de la session (page d'outil, lot R) |
| `NEXUS-Debug-Createur-v1.html` | 459 | repli sur le site pilote pour choisir le site consulté | idem |
| `NEXUS-API-v1.html` | 298 | exemple de réponse affichée dans la documentation | remplacer par un identifiant fictif (aucune logique) |
| `simulations/scenarios-carburant.js` | 10 | constante de simulation | hors production, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026à garder ou paramétrer |
| `supabase/migrations/20260731122041_nexus_api_simulateur_caisse_planifie.sql` | 17, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026145, 151 | fonction `nexus_simulate_cash_sale(p_site text default <site pilote>)` et **tâche planifiée** qui l'appelle pour ce site | le défaut de paramètre est un repli ; la tâche planifiée **tourne-t-elle en Production** ? (non mesuré) |
| `supabase/migrations/20261201100000_produits_s2.sql` | 202 | copie SQL des règles de TVA | décision 2 |
| `supabase/migrations/20261110120000` et `20261110130000` | tout le fichier | fériés et vacances insérés pour un seul site | le second site n'a **aucune ligne de calendrier** ; à fournir par lot T |
| `supabase/migrations/20260802144312_nexus_inventaire_v1.sql` | 323 à 337 | zones et catégories d'inventaire amorcées pour un seul site | le second site n'a aucune zone ni catégorie : l'inventaire démarre vide, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans message d'amorçage |
| `supabase/migrations/20260101000000_baseline_pre_existing_schema.sql` | nombreuses | défauts de colonne (retirés pour 54 par `20261217120000`, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026état réel non mesuré) | voir 1.5 f |

Les occurrences dans les commentaires (une quinzaine de fichiers) ne portent pas de logique et ne sont pas listées.

### 7.2 Fuseau horaire : trois sources

`sites.timezone` est la source unique sans repli (`nexus-station.js:68-94`), et l'épreuve des confirmations de TVA du site pilote du 21/11/2026et pourtant : `America/Martinique` est écrit en dur dans `NEXUS-Tempo-v2.html:1296`, `NEXUS-Tempo-v2-Pompistes.html:359, :378`, `NEXUS-Tempo-v2-PisteBoutique.html:395, :413`, avec un repli dans `nexus-ecarts-donnees.js:255`, `nexus-periodes.js:138`, `nexus-produits-securite.js:5`, `nexus-paye-dossier-pdf.js:113-115`. Côté base : les fonctions Dates courtes ont un repli `coalesce(..., 'America/Martinique')` (`20261124100000:207, :234`, `20261123140000:18`, `20261130180000:98`) et **plusieurs écrivent le fuseau en dur sans repli** (`20261121120000:677-678`, `20261122120000:83, :140-149, :198-210, :275`). Pour un second site dans le même fuseau, aucun effet ; pour un site dans un autre fuseau, les jours de Dates courtes seraient faux. À l'ouverture d'un second site en Martinique, **sans objet** ; à dire au gérant, car il parle de « tout territoire » en perspective.

### 7.3 Le repli sur les cuves du site pilote est silencieux

Voir section 1.4 : le drapeau existe, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026personne ne le lit, quatre lecteurs se replient et quatre ne le font pas.

### 7.4 Contradiction autour de l'accès créateur

Voir section 1.5 a : déclencheur d'immuabilité, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026bouton de page, texte de procédure.

### 7.5 Calendrier : lignes à fournir et calcul propre à un territoire

Le second site n'a ni fériés ni vacances dans `inventaire_calendrier_site`. `nexus-calendrier-site.js` calcule les fériés pour la Martinique (ligne 5). Les lignes sont insérées à la main par une migration conditionnelle par site : un second site demande ses propres lignes (ou un calcul par territoire).

### 7.6 Deux libellés de menu identiques

`nexus-vocabulaire-pages-consultees.js` porte déjà deux pages sous le libellé « Contrôle catalogue » (`Catalogue-Anomalies-v1` et `Controle-Catalogue-v1`). Sans lien avec le multisite, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026signalé ici pour mémoire (déjà remonté sur #695).

### 7.7 Bandeaux et enseigne : une page de plus que le gérant ne liste

Les pages qui passent leurs propres photos à `html()` (Cockpit, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026Contrôle inventaire) sont soumises à la même liste de sites : pour une enseigne autre que celle du site pilote, ces bandeaux **disparaîtraient** si la liste devenait « enseigne avec photo ». Il faut décider si ces photos de page sont liées à l'enseigne (une photo par enseigne et par page) ou propres à la page et affichées pour toute enseigne. Question à ajouter à la maquette de la section Enseigne.

---

*Fiche rédigée sans accès à une base, et l'épreuve des confirmations de TVA du site pilote du 21/11/2026sans navigateur et sans lancement de la suite complète.*
