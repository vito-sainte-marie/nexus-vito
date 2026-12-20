-- SUIVI-PAGES-CONSULTEES, incrément 1 : la table des pages consultées, sa RLS et sa purge.
-- Fiche : docs/conception/suivi-pages-consultees-fiche-conception.md (#684). Arbitrages de Guardian 7889685761 et 7890778314 :
-- A2 index unique par tranche de 5 minutes, aucune RPC SECURITY DEFINER ; A3 lecture gérant et créateur autorisé, pas le manager ;
-- A4 90 jours ; A8 l'employé ne lit pas ses consultations ; A11 la migration crée la tâche pg_cron, idempotente.
--
-- Ce que fait la migration :
--   1. Crée public.pages_consultees : site, employee_id (défaut auth.uid()), page (nom de fichier sans extension, sans ?, #, /),
--      vue_le (heure du serveur), tranche (colonne générée : numéro de tranche de 5 minutes, sert l'index unique de dédoublonnage).
--   2. Index : unique (site, employee_id, page, tranche) ; (site, vue_le) ; (site, employee_id, vue_le).
--   3. RLS : insertion pour soi et sur son site ; lecture par le gérant du site et le créateur autorisé ; aucune politique update ni delete.
--      Droits : revoke all de public, anon, authenticated, puis select et insert par colonnes (site, employee_id, page) : vue_le est
--      toujours fixé par le serveur. TRUNCATE fermé par le revoke all.
--   4. Garde multisite zz_nexus_site_garde, comme stock_rapprochement_articles.
--   5. Purge : tâche pg_cron quotidienne (nom unique, unschedule puis schedule), sous le rôle qui exécute la migration. Aucun DELETE pour l'application.
-- Aucune fonction nouvelle, aucun SECURITY DEFINER, aucun grant execute : les politiques n'appellent que current_employee_role(),
-- current_employee_site_id() et je_suis_createur(), déjà appelées par les politiques de stock_rapprochement_articles pour le même rôle.
--
-- Rejouable : create table/index if not exists, drop policy/trigger if exists, unschedule puis schedule.
-- Retour arrière : supabase/retours/20261221100000_retour_suivi_pages_consultees.sql.

-- Colonne générée : extract(epoch from timestamptz) est STABLE (42P17 constaté sur Test). On passe par timezone('UTC', timestamptz), qui rend un timestamp
-- sans fuseau dont l'extraction est IMMUABLE. NON CONFIRMÉ sans base : contrôle de catalogue outils/suivi-pages-catalogue-avant.sql à jouer AVANT l'application.
begin;
set local lock_timeout = '3s';

create table if not exists public.pages_consultees (
  id          uuid primary key default gen_random_uuid(),
  site        text not null references public.sites(site_id),
  employee_id uuid not null default auth.uid() references public.employees(id) on delete cascade,
  page        text not null check (page ~ '^[A-Za-z0-9._-]{1,80}$'),
  vue_le      timestamptz not null default now(),
  tranche     bigint generated always as ((floor(extract(epoch from (vue_le at time zone 'UTC')) / 300))::bigint) stored
);

comment on table public.pages_consultees is
  'Une ligne par ouverture de page, dédoublonnée par tranche de 5 minutes : site, employé, nom de la page (sans extension, sans paramètre ni fragment), heure du serveur. Ni IP, ni appareil, ni contenu. Conservée 90 jours (tâche pg_cron nexus_purge_pages_consultees). Aucune politique update ni delete : la purge passe par pg_cron.';

create unique index if not exists ux_pages_consultees_dedoublonnage
  on public.pages_consultees (site, employee_id, page, tranche);
create index if not exists idx_pages_consultees_site_vue
  on public.pages_consultees (site, vue_le);
create index if not exists idx_pages_consultees_site_employe_vue
  on public.pages_consultees (site, employee_id, vue_le);

-- Garde multisite a3, comme stock_rapprochement_articles : une écriture ne peut pas viser un site qui n'est pas celui du compte.
drop trigger if exists zz_nexus_site_garde on public.pages_consultees;
create trigger zz_nexus_site_garde
  before insert on public.pages_consultees
  for each row execute function public.nexus_garde_site_ligne('site');

alter table public.pages_consultees enable row level security;

drop policy if exists insert_soi_pages_consultees on public.pages_consultees;
create policy insert_soi_pages_consultees on public.pages_consultees for insert to authenticated
  with check (employee_id = (select auth.uid()) and site = (select current_employee_site_id()));

drop policy if exists select_gerant_pages_consultees on public.pages_consultees;
create policy select_gerant_pages_consultees on public.pages_consultees for select to authenticated
  using (((select current_employee_role()) = 'gerant' and site = (select current_employee_site_id()))
    or ((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = pages_consultees.site and s.acces_createur_autorise = true)));
-- Volontairement aucune politique update ni delete.

revoke all on public.pages_consultees from public;
revoke all on public.pages_consultees from anon;
revoke all on public.pages_consultees from authenticated;
grant select on public.pages_consultees to authenticated;
grant insert (site, employee_id, page) on public.pages_consultees to authenticated;

-- Purge quotidienne à 90 jours. Nom unique : rejouer la migration ne crée pas de doublon. Sans pg_cron, la migration échoue (une conservation sans purge ne doit pas démarrer).
do $cron$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'SUIVI-PAGES-CONSULTEES : pg_cron absent, la purge ne peut pas etre planifiee';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_pages_consultees';
  perform cron.schedule('nexus_purge_pages_consultees', '23 3 * * *',
    $cmd$delete from public.pages_consultees where vue_le < now() - interval '90 days'$cmd$);
end
$cron$;

-- Contrôle de fin de migration.
do $ctrl$
begin
  if (select count(*) from pg_indexes where schemaname = 'public' and tablename = 'pages_consultees') <> 4 then
    raise exception 'SUIVI-PAGES-CONSULTEES : quatre index attendus (cle et trois index)';
  end if;
  if not exists (select 1 from cron.job where jobname = 'nexus_purge_pages_consultees' and command like '%interval ''90 days''%') then
    raise exception 'SUIVI-PAGES-CONSULTEES : tache de purge absente';
  end if;
end
$ctrl$;

commit;
