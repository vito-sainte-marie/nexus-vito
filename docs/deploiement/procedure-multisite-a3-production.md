# Procédure d'application en Production : MULTISITE a3, défauts de site et garde par ligne

Migration : `supabase/migrations/20261217120000_multisite_a3_defauts_site.sql` (PR #660). Appliquée sur **Test** le 17/12/2026 par Guardian, par `execute_sql`, fichier tel quel ; rien n'est enregistré dans `schema_migrations` (mesures : commentaire 7814698167). **Production : un GO distinct du gérant, appliquée par Guardian après ses contrôles.**

## Nature
- Retire les 54 défauts de site (liste de référence mesurée par Guardian, commentaire 7812442469).
- Pose une garde par ligne, `zz_nexus_site_garde`, BEFORE INSERT OR UPDATE sur les 54 tables, qui appelle `nexus_garde_site_ligne()` : site nul ou vide refusé (23502) ; avec un compte, site du compte ou créateur avec accord du site, sinon 42501 ; en UPDATE, une ligne dont le site ne change pas n'est pas rejugée.

## Ordre vis-à-vis du code : le code d'abord
Une fois les défauts retirés, l'ancien écran `NEXUS-Assignations-v1.html` (insertion dans `mission_assignments` sans `site_id`) échouerait en 23502. La PR corrige cet écrivain (`site_id: employeeCourant.site_id`). Ordre :
1. fusion de la PR et publication du code ; vérifier que la page servie en Production porte `site_id: employeeCourant.site_id` ;
2. seulement ensuite, application de la migration.

## Avant d'appliquer (lecture seule)
1. Estampille `20261217120000` absente de `supabase_migrations.schema_migrations`.
2. Le code corrigé est servi (étape 1 ci-dessus).
3. Les 54 (table, colonne) de la liste de référence existent : une colonne absente fait échouer la migration, c'est voulu.

## Application
Le fichier tel quel (empreinte Git du fichier : voir `qualification-ordre-migration-code.json`), sans retouche. Une transaction, `lock_timeout` 5 s.

## Contrôles après application
Les mêmes que sur Test (commentaire 7814698167) :
1. 54 déclencheurs `zz_nexus_site_garde` ; 0 défaut de site restant sur les 54 colonnes.
2. `authenticated` sans EXECUTE sur `nexus_garde_site_ligne()`.
3. `md5` de la définition de `nexus_garde_site_ligne` égal à la valeur mesurée sur Test : `c172d2a13ea6b54a593cfdb5dbd32890`.

Non mesuré sur Test : une importation réelle de volume sous les 54 gardes (la base Test n'a presque pas de données). La surcharge par ligne de `current_employee_site_id()` est à mesurer en Production sur un import.

## Retour arrière
Supprimer les 54 déclencheurs `zz_nexus_site_garde` puis la fonction `nexus_garde_site_ligne()`. Remettre les défauts seulement sur décision du gérant, à partir de la liste de référence mesurée avant application (commentaire 7812442469). Le code corrigé peut rester : il passe le site dans tous les cas.
