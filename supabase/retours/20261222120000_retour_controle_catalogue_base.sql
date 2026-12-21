-- Retour de CONTROLE-CATALOGUE, CC-1 (20261222120000_controle_catalogue_base.sql).
-- Supprime la tâche pg_cron nexus_purge_controle_catalogue, les quatre RPC, le déclencheur d'ordre et la fonction de droit, puis les trois tables
-- (leurs index, politiques et déclencheurs partent avec elles). Ordre : événements, anomalies, observations (clé étrangère).
--
-- PRUDENT : les tables portent des observations de terrain et des anomalies que le gérant n'a peut-être pas encore traitées. Si l'une d'elles contient des
-- lignes, le retour REFUSE de s'exécuter, pour qu'aucune perte ne survienne par accident. Pour l'exécuter malgré tout, après décision du gérant, poser dans la
-- même session, avant le script : select set_config('nexus.confirmer_perte_controle_catalogue', 'oui', false);
-- À n'exécuter que sur décision du gérant. Aucune autre table n'a été touchée par la migration : rien d'autre à restaurer.

begin;
set local lock_timeout = '3s';

do $garde$
begin
  if coalesce(current_setting('nexus.confirmer_perte_controle_catalogue', true), '') <> 'oui'
     and ((to_regclass('public.catalogue_observations') is not null and exists (select 1 from public.catalogue_observations))
       or (to_regclass('public.catalogue_anomalies') is not null and exists (select 1 from public.catalogue_anomalies))
       or (to_regclass('public.catalogue_anomalie_evenements') is not null and exists (select 1 from public.catalogue_anomalie_evenements))) then
    raise exception 'RETOUR REFUSE : les tables du controle catalogue contiennent des lignes. Confirmer la perte avec set_config(''nexus.confirmer_perte_controle_catalogue'', ''oui'', false) apres decision du gerant.';
  end if;
end
$garde$;

do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_controle_catalogue';
  end if;
end
$cron$;

drop function if exists public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text);
drop function if exists public.controle_catalogue_changer_statut(text, uuid, text, text);
drop function if exists public.controle_catalogue_lister(text, text, text);
drop function if exists public.controle_catalogue_tournee(text, uuid);
drop table if exists public.catalogue_anomalie_evenements;
drop table if exists public.catalogue_anomalies;
drop table if exists public.catalogue_observations;
drop function if exists public.catalogue_evenement_ordre();
drop function if exists public.catalogue_droit(text, text);

commit;
