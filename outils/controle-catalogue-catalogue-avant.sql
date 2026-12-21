-- CONTROLE-CATALOGUE CC-1 : contrôle de catalogue à jouer par Guardian AVANT d'appliquer 20261222120000 (lecture seule).
-- La migration suppose : les fonctions des politiques et du droit existent (current_employee_role, current_employee_site_id, je_suis_createur, nexus_garde_site_ligne),
-- pg_cron est présent, gen_random_uuid existe, sites.acces_createur_autorise et employees.est_createur existent, et aucun objet du même nom n'existe déjà.
select 'fonction ' || f as controle, to_regprocedure(f) is not null as present
  from unnest(array['public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()', 'public.nexus_garde_site_ligne()']) f;
-- Attendu : present = true pour les quatre. (nexus_garde_site_ligne est un trigger : sa signature peut apparaitre sans arguments ; verifier sinon par pg_proc.)
select proname, prosecdef, provolatile from pg_proc where pronamespace = 'public'::regnamespace and proname in ('current_employee_role', 'current_employee_site_id', 'je_suis_createur', 'nexus_garde_site_ligne');
select 'pg_cron' as controle, exists (select 1 from pg_extension where extname = 'pg_cron') as present;
select table_name, column_name from information_schema.columns
  where table_schema = 'public' and ((table_name = 'sites' and column_name = 'acces_createur_autorise') or (table_name = 'employees' and column_name in ('est_createur', 'actif', 'role', 'site_id')))
  order by 1, 2;
-- Attendu : sites.acces_createur_autorise ; employees.actif, est_createur, role, site_id.
select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'catalogue\_%' order by 1;
select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'controle\_catalogue\_%' or p.proname in ('catalogue_droit', 'catalogue_evenement_ordre')) order by 1;
-- Attendu : AUCUNE ligne pour ces deux dernieres requetes (rien n'existe avant la migration).
-- Poste du jour (droit du renfort du jour) : la fonction existante doit etre presente, SECURITY DEFINER, executable par authenticated, et rendre un texte.
select coalesce((select 'PRESENTE' from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'dates_courtes_poste_du_jour' and p.pronargs = 0), 'ABSENTE : le prealable du droit du renfort du jour n''est pas rempli') as dates_courtes_poste_du_jour,
       (select p.prosecdef from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'dates_courtes_poste_du_jour' and p.pronargs = 0) as security_definer,
       (select format_type(p.prorettype, null) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'dates_courtes_poste_du_jour' and p.pronargs = 0) as retour,
       case when to_regprocedure('public.dates_courtes_poste_du_jour()') is null then null else has_function_privilege('authenticated', 'public.dates_courtes_poste_du_jour()', 'execute') end as execute_authenticated,
       case when to_regprocedure('public.dates_courtes_poste_du_jour()') is null then null else has_function_privilege('anon', 'public.dates_courtes_poste_du_jour()', 'execute') end as execute_anon;
-- Attendu : PRESENTE, security_definer = true, retour = text, execute_authenticated = true. Sinon ne pas appliquer la migration (son controle final l'arreterait).
-- Table des services : colonnes utilisees par l'epreuve (creation de services DANS la transaction annulee).
select column_name, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = 'shifts' and column_name in ('employee_id', 'site', 'site_id', 'role', 'statut', 'heure_debut', 'heure_fin', 'cloture_source', 'cloture_le') order by column_name;
-- Roles presents dans employees (pour les cas de refus) : lecture des noms de roles seulement, aucun nom de personne.
select role, count(*) as n from employees group by role order by role;
