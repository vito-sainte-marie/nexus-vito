-- Retour de SUIVI-PAGES-CONSULTEES, incrément 1 (20261221100000_suivi_pages_consultees.sql).
-- Supprime la tâche pg_cron nexus_purge_pages_consultees, puis la table public.pages_consultees (ses index, ses politiques et son
-- déclencheur partent avec elle). Aucune fonction n'est créée par la migration : rien d'autre à retirer.
--
-- PRUDENT : la table porte des données personnelles (qui a ouvert quelle page, quand). Si elle contient des lignes, le retour REFUSE de
-- s'exécuter, pour qu'aucune perte ne survienne par accident. Pour l'exécuter malgré tout, après décision du gérant, poser dans la même
-- session, avant le script : select set_config('nexus.confirmer_perte_pages_consultees', 'oui', false);
-- La perte est alors assumée : ces lignes n'ont qu'une durée de vie de 90 jours et ne servent qu'à l'écran de suivi.
-- À n'exécuter que sur décision du gérant.

begin;
set local lock_timeout = '3s';

do $garde$
begin
  if to_regclass('public.pages_consultees') is not null
     and exists (select 1 from public.pages_consultees)
     and coalesce(current_setting('nexus.confirmer_perte_pages_consultees', true), '') <> 'oui' then
    raise exception 'RETOUR REFUSE : public.pages_consultees contient des lignes. Confirmer la perte avec set_config(''nexus.confirmer_perte_pages_consultees'', ''oui'', false) apres decision du gerant.';
  end if;
end
$garde$;

do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_pages_consultees';
  end if;
end
$cron$;

drop table if exists public.pages_consultees;

commit;
