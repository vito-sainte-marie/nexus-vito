# Mise en route d'une station : les 12 gestes

MULTISITE-C1, étape B. Découpage décidé par Guardian (commentaire 7827995016), d'après l'inventaire de l'étape A (lecture d'agent sur banc, non rejouée contre une base).

Ce document dit, pour le second site, qui fait chaque geste, où, et quel contrôle prouve qu'il est fait. Il ne contient aucun nom de personne, aucun nom de station et aucune valeur réelle : `:site` désigne l'identifiant du second site, à fournir au moment du geste.

## Hors de ce lot

- **C2, corrections de code (lot à venir)** : sauvegarde Q1/Q2 du planning par upsert ; message quand un écran qui fait un UPDATE ne touche aucune ligne ; remplacement de CUVES_PAR_DEFAUT par « Cuves à configurer dans Paramètres Station » ; variable SITE des workflows de calendrier ; fuseau du site pilote écrit en dur ; TVA réservée au site pilote.
- **C3, amorçage (lot à venir, sur GO du gérant)** : scripts idempotents dans `outils/`, exécutés par Guardian, pour les gestes 3 à 9 et 11. Tant que C3 n'existe pas, ces gestes restent du SQL manuel, exécuté par Guardian sur GO.
- L'écran qui affiche l'état de mise en route appartient à l'agent des pages. Ce lot ne livre que la fonction qu'il lira.

## Le contrôle commun : `mise_en_route_etat(:site)`

La migration `supabase/migrations/20261219100000_multisite_c1_mise_en_route_etat.sql` crée `public.mise_en_route_etat(p_site text)`. Elle rend une ligne par élément : `cle`, `theme`, `classe`, `etat`, `detail`, puis `rang` (ordre d'affichage), `theme_n_fait` et `theme_n_total` (décompte du thème) et cinq colonnes de synthèse, identiques sur chaque ligne : `n_fait`, `n_total`, `n_bloquants_restants`, `n_inconnus_bloquants`, `prete`. La page ne compte rien : elle affiche ce que la fonction rend (fiche écran Guardian 7828091553, validée en 7828638476).

- **Lecture seule, SECURITY INVOKER** : la RLS de l'appelant filtre. Le gérant voit son site. Le créateur ne le voit que si `acces_createur_autorise` est vrai (geste 12).
- **Ligne `acces_site`** : toujours rendue en tête, classe `bloquant`, hors compte. `fait` si le site est lisible pour ce compte, sinon `inconnu` ; pour le créateur, le détail est « Accord du site requis ».
- **Compte N** : `n_total` compte les éléments `bloquant` et `dégradé` seulement ; `n_fait` ceux d'entre eux qui sont `fait`. Les éléments `optionnel` sortent sous « Facultatif », hors compte.
- **Ordre** (`rang`) : `acces_site`, puis bloquants non faits, dégradés non faits, éléments faits, et enfin les facultatifs.
- **Bloquant partiel** : état `partiel`, classe `bloquant`. La mention « Bloque l'ouverture » est affichée par la page, pas par la fonction.
- **`prete`** : vrai seulement si le site est lisible, qu'aucun bloquant n'est `a_faire` ou `partiel` (`n_bloquants_restants = 0`) et qu'aucun bloquant n'est `inconnu` (`n_inconnus_bloquants = 0`). Un bloquant `inconnu` laisse la station « Presque prête ».
- **Performance** : chaque lecture est une existence filtrée par site (`exists (select 1 … where site = p_site …)`) ou la ligne du site par sa clé primaire ; aucun `count(*)`, aucune boucle, et `stock_releves` n'est pas lu. Plafond visé : 500 ms côté serveur pour un site. Mesure de Guardian sur Test (7841401159, blob `c890d703`, PostgreSQL 17.6) : `Function Scan` de 23 lignes, 13,3 ms à chaud, 90 tampons lus en cache, aucune lecture disque ; 157 ms au premier appel à froid.
- **États** :
  - `fait` : constaté ;
  - `partiel` : commencé, incomplet ;
  - `a_faire` : absence constatée par un compte qui a le droit de la voir ;
  - `inconnu` : illisible pour ce compte, ou invérifiable en lecture seule.
- **Un `inconnu` n'est jamais un `a_faire`.** Appelée par un employé sans rôle de gestion, la fonction ne rend que des `fait` ou des `inconnu`. Pour un état complet, appelez-la en manager ou gérant du site.
- Les éléments marqués « à vérifier par le créateur » ne se contrôlent pas en lecture seule : partage du classeur, référentiel de supervision. Le contrôle indiqué ci-dessous est alors un geste du créateur. Les comptes de connexion et le worker OCR se prouvent indirectement, sous RLS (Guardian 7829161495), aux gestes 1 et 10. Les workflows de calendrier se lisent dans la donnée qu'ils produisent (Guardian 7829573878), au geste 11. Aucun de ces détails ne cite un nom, un prénom ou une date.
- Les thèmes et les détails sont lus par le gérant à l'écran : ils parlent son vocabulaire (Guardian 7840242465, point 5), « lecteur de documents » et non « worker OCR », « chargement automatique » et non « workflow », « droit de valider les objectifs » et non « droit valider ». Les clés gardent leur nom technique (`import_worker_ocr`, `objectifs_valider`) : elles ne s'affichent pas. L'épreuve (règle 18 de `test_mise_en_route_etat_20261219.js`) refuse un terme technique dans un thème ou un détail.

Appel, depuis une session connectée au site :

```sql
select cle, classe, etat, detail from public.mise_en_route_etat(:site);
```

## Préalable du créateur : la fiche site

| qui | où | preuve |
|---|---|---|
| créateur | Admin-Sites (fiche site, fuseau obligatoire) | `site_fiche` et `site_fuseau` à `fait` |

Sans fiche visible, tous les éléments sont `inconnu`.

## Les 12 gestes, dans l'ordre

### 1. Comptes, dont un manager ou un gérant, avec site_id explicite

- **Qui** : le créateur, en console service_role.
- **Où** : `docs/deploiement/procedure-creation-compte-employe.md`. Contrôle du prénom unique (`outils/controle-prenom-unique.sql`), puis ligne `employees` avec `site_id` explicite, puis utilisateur Auth de même id.
- **Preuve** :
  - `equipe_comptes` et `equipe_encadrement` à `fait` ;
  - `equipe_auth` se prouve indirectement : le schéma auth n'est pas lu. `fait` dès qu'une prise de poste (`shifts`) du site a été ouverte par un manager ou un gérant actif du site, détail « Connexion d'un compte de gestion constatée ». Comptes de gestion présents mais aucune prise de poste : `partiel`, détail « Aucune connexion constatée ». Aucun compte de gestion : `a_faire` (absence concluante pour un manager, un gérant ou le créateur autorisé). Lecture refusée : `inconnu` ;
  - tant que l'élément est `partiel`, faites ouvrir un premier quart au manager ou au gérant du second site ;
  - le contrôle de l'adresse opaque reste un geste du créateur : `outils/recette/connexion_lot1/02_controle_email_opaque.sql`, 0 ligne attendue.

### 2. Horaires des quarts dans Paramètres Station

- **Qui** : le gérant (ou un manager du site).
- **Où** : Paramètres Station, bloc des horaires. L'enregistrement fait un upsert et crée la ligne station. Il doit précéder tout écran qui ne fait que des UPDATE : sans ligne, ces écrans perdent la saisie sans message (correction C2).
- **Preuve** : `station_ligne` et `station_horaires` à `fait`.
- **Dans la foulée** : les cuves, dans le même écran. Preuve : `carburant_cuves` à `fait`. Aujourd'hui, sans cuve, l'écran Carburants montre des capacités par défaut qui ne sont pas celles du second site (correction C2).

### 3. Zones et catégories d'inventaire

- **Qui** : Guardian, sur GO. Script C3 à venir ; aujourd'hui SQL manuel, sur le modèle du site fantôme.
- **Où** : `inventaire_zones` (codes piste et boutique au moins) et `inventaire_categories`. Aucun écran ne les crée.
- **Preuve** : `inventaire_zones` et `inventaire_categories` à `fait`. Une seule des deux zones donne `partiel`.

### 4. Missions récurrentes et règles du coach FDJ

- **Qui** : Guardian, sur GO.
- **Où** : `mission_catalog` et `coach_rules`. Leurs clés primaires sont globales : il faut des identifiants propres au second site, jamais ceux du site pilote.
- **Preuve** : `missions_catalogue` et `fdj_coach` à `fait`.

### 5. Réglages FDJ

- **Qui** : Guardian, sur GO, en service_role (authenticated n'a ni INSERT ni upsert sur cette table).
- **Où** : une ligne `fdj_site_settings` pour le site. Ensuite, le gérant règle les valeurs dans FDJ Paramètres.
- **Preuve** : `fdj_reglages` à `fait`.

### 6. Configuration de commande carburant

- **Qui** : Guardian, sur GO. Aucun écran.
- **Où** : `station_config.carburant_commande_config` : jours de commande et maximum camion, valeurs données par le gérant.
- **Preuve** : `carburant_commande` à `fait`. `partiel` signifie que la configuration par défaut est en place sans jours de commande.

### 7. Configuration du réappro

- **Qui** : Guardian, sur GO. Aucun écrivain dans le code.
- **Où** : `nexus_stock_reappro_config`, ligne du site.
- **Preuve** : `reappro_config` à `fait` (ligne active) ; `partiel` si la ligne existe mais reste inactive.

### 8. Droit de valider les objectifs

- **Qui** : Guardian, sur GO, pour le titulaire désigné par le gérant.
- **Où** : `outils/designer-habilitation-objectifs-production.sql`. Les droits suivants s'accordent à l'écran par ce premier titulaire.
- **Preuve** : `objectifs_valider` à `fait` (détail « Un droit de valider les objectifs est accordé »), visible seulement par le titulaire. Pour les autres comptes, l'élément reste `inconnu`, détail « Droit de valider les objectifs : à vérifier par le créateur » : la politique de lecture ne montre pas la ligne.

### 9. Référentiel de délégation et de supervision

- **Qui** : Guardian, sur GO, en service_role.
- **Où** : `select public.supervision_referentiel_initial(:site);` (20261130100000 l.179).
- **Nature** : élément facultatif (classe `optionnel`, hors compte, sous « Facultatif »), sans effet sur `prete` (Guardian 7829573878). Aucun écran n'appelle le référentiel aujourd'hui. Il passera `bloquant` le jour où un écran l'appellera, dans le lot qui câblera cet écran.
- **Preuve** : `supervision_referentiel` reste `inconnu`, détail « Référentiel de supervision : à vérifier par le créateur », car ces tables sont fermées à authenticated. En service_role, Guardian constate au moins une ligne pour le site dans `delegation_versions` et dans `supervision_delais`.

### 10. Lecteur de documents (worker OCR dédié)

- **Qui** : le créateur.
- **Où** : un processus du worker par site, avec `NEXUS_SITE` égal à l'identifiant du second site. Si la variable est oubliée, le worker traite le site pilote.
- **Preuve** :
  - `import_worker_ocr` lit le battement du worker, `moteur_documentaire_etat.dernier_battement`, pour le site. La colonne est créée par une migration du dépôt (`supabase/migrations/20260807152513_moteur_documentaire_ocr_file_et_etat.sql`), distincte de `dernier_traitement` (`20260807165957`) ;
  - battement de moins de quarante-huit heures : `fait`, détail « Lecteur de documents actif depuis moins de deux jours » ; plus ancien : `partiel`, détail « Lecteur de documents : dernier signe de vie il y a plus de deux jours » ; aucune ligne pour le site : `a_faire`, détail « Aucun signe de vie du lecteur de documents » ; lecture refusée : `inconnu` ;
  - le détail ne donne pas la date du dernier battement : les détails sont des textes fixes (règle 6 de la migration). Le créateur lit la date exacte dans `moteur_documentaire_etat` ;
  - la Boîte de réception n'affiche plus « état inconnu ».

### 11. Fériés et vacances

- **Qui** : Guardian, sur GO, ou le gérant à l'écran.
- **Où** :
  - les workflows `calendrier-feries.yml` et `calendrier-vacances.yml` ne prennent pas encore la variable SITE (correction C2) : ne les relancez pas pour le second site ;
  - en attendant, saisie dans Paramètres Inventaire, ou chargement par Guardian.
- **Preuve** :
  - un seul élément, `calendrier_site` (classe `dégradé`, compté dans N, sans effet sur `prete` ; Guardian 7829573878 et 7838848162), lit la donnée que produisent les workflows : des lignes `inventaire_calendrier_site` du site, par type. Les valeurs de type sont celles de la contrainte du dépôt, `'ferie'` et `'vacances'` (`supabase/migrations/20260819022828_inventaire_production_journaliere_v1.sql` l.66), celles qu'écrivent `outils/calendrier-site-cli.js` (l.30 et 44) et la migration `20261110120000_calendrier_site_feries_2026_2027.sql` (l.7-10). La lecture passe par la politique `select_inventaire_calendrier_site` (20260819022828 l.102-103) ;
  - fériés et vacances présents : `fait`, détail « Fériés et vacances chargés automatiquement » ; fériés seuls : `partiel`, détail « Vacances absentes : chargement automatique des vacances à vérifier » ; vacances seules : `partiel`, détail « Fériés absents : chargement automatique des fériés à vérifier » ; aucun des deux : `a_faire` pour un manager ou un gérant du site, détail « Aucun férié ni vacances : chargement automatique à lancer », sinon `inconnu` ; lecture refusée : `inconnu`, détail « Lecture impossible pour ce compte » ;
  - l'élément lit la donnée, pas l'exécution du workflow : un chargement manuel le rend aussi `fait`. Aucun autre élément ne relit ces lignes : un même manque ne pèse qu'une fois dans N, et l'épreuve interdit deux éléments comptés sur la même condition de lecture. Distinguer une ligne écrite par un workflow d'une ligne saisie n'est pas prouvé dans le dépôt.

### 12. Accord d'accès du créateur

- **Nature** : élément informatif et facultatif (classe `optionnel`, hors compte, sous « Facultatif »). L'écran ne porte aucun bouton pour lui.
- **Qui** : décision du gérant. Dans le dépôt, seule la politique `createur_update_sites` permet d'écrire la colonne : c'est le créateur qui la pose, sur décision du gérant (dette de sécurité notée par Guardian, hors de ce lot).
- **Où** : `sites.acces_createur_autorise`.
- **Preuve** : `acces_createur` à `fait`, détail « accordé » ; sinon `a_faire`, détail « non accordé ». Le créateur voit alors le site dans `mise_en_route_etat`.

## Après les 12 gestes

| élément | qui | preuve |
|---|---|---|
| Premier import | manager ou gérant, écran Import | `import_premier` à `fait` |
| Classeur des recettes | gérant (Paramètres Station), partage par le créateur | `import_sheets` reste `inconnu` tant que le partage n'est pas vérifié par le créateur |

Un site est prêt quand `prete` est vrai : aucun élément de classe `bloquant` à `a_faire`, `partiel` ou `inconnu`. Chaque bloquant peut être `fait` en lecture seule : `equipe_auth` et `import_worker_ocr` se prouvent indirectement (gestes 1 et 10). `prete` est donc atteignable ; l'épreuve `test_mise_en_route_etat_20261219.js` le vérifie sur un état où tout ce qui peut être fait l'est. Les éléments « à vérifier par le créateur » restants sont dégradés ou facultatifs : ils n'empêchent pas `prete`. Un dégradé non fait, `calendrier_site` par exemple, compte dans N sans empêcher `prete` ; un facultatif, `supervision_referentiel` par exemple, sort de N.

## Clore la mise en route

Décision du gérant relayée par Guardian (7846635630, point 2) : l'écran « Mise en route » ne sert qu'à l'ouverture d'une station. Une fois la mise en route close, la page n'est plus ouvrable.

- **État persistant** : la colonne `sites.mise_en_route_close_le` (timestamptz, nullable, sans défaut), créée par `supabase/migrations/20261219110000_sites_mise_en_route_close_le.sql`. `null` : mise en route en cours, l'écran est ouvrable. Une date : mise en route close à cette date.
- **Qui** : le créateur.
- **Où** : sur l'écran « Mise en route », le bouton « Clore la mise en route », actif seulement quand `prete` est vrai, avec une confirmation dans la page. L'écran et ses épreuves appartiennent à l'agent des pages.
- **Droit** : l'écriture passe par la politique existante `createur_update_sites` (`supabase/migrations/20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql` l.469-471), UPDATE pour authenticated, `using` et `with check` sur `(select je_suis_createur())`. Elle n'exige pas `acces_createur_autorise`. La migration n'ajoute aucun GRANT, aucune politique, aucune fonction SECURITY DEFINER. Le dépôt ne porte aucun `GRANT UPDATE (colonnes)` limité sur `sites` (GRANT de table, `supabase/migrations/20260101000000_baseline_pre_existing_schema.sql` l.1701-1703) : la colonne n'a pas de droit à recevoir.
- **Preuve** : `select mise_en_route_close_le from public.sites where site_id = :site;` rend une date.
- **Reprise** : la migration clôt le site pilote à sa date d'application, seulement si sa colonne est encore `null`. C'est la seule exception nommée. Le second site reste `null` jusqu'au geste du créateur.
- **Réouverture** : hors écran. Le créateur remet la colonne à `null`, sur GO du gérant :

```sql
update public.sites set mise_en_route_close_le = null where site_id = :site;
```

- `mise_en_route_etat` ne change pas et ne lit pas cette colonne : l'épreuve `test_sites_mise_en_route_close_le_20261219.js` vérifie que le blob de `20261219100000` reste `c890d703`.
- **Mesure sur Test** (Guardian 7847189093, point 1, blob `43006d41`) : colonne présente, `sites` garde 4 politiques, pas de SELECT pour anon, une seule ligne datée (le site pilote) ; 11 comptes non créateurs (gérant, manager, pompiste sur trois sites) écrivent 0 ligne sous JWT simulé ; durée immédiate. Rien n'est mesuré en Production.
- **Compte à écarter sur Test** : un compte de rôle manager de la station de test répond `je_suis_createur() = true` (donnée de test, pas un défaut). Pour une épreuve de refus d'écriture, ne le prenez pas comme manager : prenez un manager ou un gérant d'un autre site, dont `je_suis_createur()` est faux.

## Ce que ce document ne prouve pas

- Les politiques de lecture citées sont celles du dépôt. 22 migrations ont été appliquées sans fichier : la colonne `dernier_battement` et les politiques `select_shifts`, `select_employees` et `select_gestion_moteur_documentaire_etat` sont lues dans le dépôt, pas mesurées. Guardian vérifie le comportement de la fonction sur Test, avec un JWT simulé par rôle (gérant, employé, créateur avec et sans consentement), avant toute promotion.
- La fonction n'a été exécutée contre aucune base par l'auteur de ce lot.
