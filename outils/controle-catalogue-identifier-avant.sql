-- CONTROLE-CATALOGUE CC-1 bis : controle de catalogue a jouer par Guardian AVANT d'appliquer 20261222130000 (lecture seule).
-- La fonction suppose : catalogue_droit (migration 20261222120000 appliquee), gtin14, dates_courtes_normaliser_ean, dates_courtes_normaliser_libelle, products avec ses colonnes.
select f as fonction, to_regprocedure(f) is not null as presente
  from unnest(array['public.catalogue_droit(text, text)', 'public.gtin14(text)', 'public.dates_courtes_normaliser_ean(text)', 'public.dates_courtes_normaliser_libelle(text)']) f;
-- Attendu : presente = true pour les quatre.
select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name in ('site', 'article', 'categorie', 'code_barres', 'periode_debut', 'periode_fin', 'imported_at') order by column_name;
-- Attendu : les sept colonnes.
select p.proname, p.prosecdef from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'controle_catalogue_identifier';
-- Attendu : aucune ligne avant la migration. Apres : une seule fonction SECURITY DEFINER dans tout le lot (celle-ci).
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'products' order by policyname;
-- Pour memoire : la politique de lecture de products (select_products) laisse lire le site entier ; la fonction ne s'appuie PAS sur elle (DEFINER) et n'en cree aucune.
