# Procédure d'application en Production : MULTISITE a1, a2, a6, gardes de site

Migration : `supabase/migrations/20261217100000_multisite_a1_a2_a6_gardes_site.sql` (PR #656). Appliquée sur **Test** le 17/12/2026 par Guardian, par `execute_sql`, fichier tel quel ; rien n'est enregistré dans `schema_migrations` (mesures : commentaire 7814698167). **Production : un GO distinct du gérant, appliquée par Guardian après ses contrôles.**

## Nature
Ferme des lectures et des appels qui traversent les sites :
- a1 : retire les politiques larges `select_preuves_missions` et `upload_preuves_missions` du bucket `preuves-missions` ; ajoute `lecture_preuves_missions_manager_meme_site` et l'aide `nexus_employe_du_meme_site` ;
- a2 : `select_role_changes` limitée au site du compte (plus ses propres lignes) ; `reappro_config_select_site` remplace `reappro_config_select_authenticated` (filtre de site, plus la branche créateur avec accord du site) ;
- a6 : `source_planning_applicable` et `fdj_date_metier` appellent `nexus_site_autorise` quand un compte est authentifié ; EXECUTE retiré à `anon` et `public` sur `est_pompiste_du_jour` et `est_receptionniste_livraison_du_jour`.

La migration contient des `drop policy` : elle s'applique d'un bloc (une transaction, `lock_timeout` 5 s). Aucune ligne de données touchée.

## Ordre vis-à-vis du code
Aucun. La PR ne modifie aucun écran ni module : la migration peut passer avant ou après la fusion. Les écrans qui montrent la photo d'un autre employé lisent une URL signée déjà stockée, qui ne repasse pas par la RLS (lecture d'agent sur banc, en tête de la migration).

## Avant d'appliquer (lecture seule)
1. Estampille `20261217100000` absente de `supabase_migrations.schema_migrations`.
2. `pg_policies` : `select_preuves_missions` et `upload_preuves_missions` présentes sur `storage.objects` ; `reappro_config_select_authenticated` présente sur `nexus_stock_reappro_config`.

## Application
Le fichier tel quel (empreinte Git du fichier : voir `qualification-ordre-migration-code.json`), sans retouche.

## Contrôles après application
Les mêmes que sur Test (commentaire 7814698167) :
1. `select_preuves_missions` et `upload_preuves_missions` absentes ; `lecture_preuves_missions_manager_meme_site` présente.
2. `reappro_config_select_site` en place, avec le filtre de site et la branche créateur avec accord.
3. `anon` sans EXECUTE sur `est_pompiste_du_jour` et `est_receptionniste_livraison_du_jour`.
4. `md5(pg_get_functiondef('public.fdj_date_metier'::regproc))` égal à la valeur mesurée sur Test : `ca933e732e0606453c45e454ad36cd52`.

Non mesuré sur Test : un dépôt dans `preuves-missions` hors de son dossier, par l'API Storage.

## Retour arrière
Recréer les deux politiques larges du socle (`20260731172849`), recréer `reappro_config_select_authenticated` `using (true)`, l'ancienne `select_role_changes` (`20260728140338`), les deux corps de fonction sans garde (`20260919180000`, `20260916220000`), puis rendre EXECUTE à `anon` sur les deux `est_*`. Le détail est en tête de la migration.
