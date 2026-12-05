-- Brief v4 lot E, suite : jours d'ouverture parametrables. Preuve sur Test, une transaction annulee en fin de script.
--   psql "$URL_TEST" -X -q -f outils/preuves/station_config_jours_fermes.sql   (APRES la migration 20261205140000)
-- Attendu : toutes les lignes PASS.
\set ON_ERROR_STOP off
begin;
create temp table res(cas text, attendu text, obtenu text);
create or replace function pg_temp.essai(p_val text[]) returns text language plpgsql as $f$
begin
  update public.station_config set jours_fermes = p_val where site = 'nexus-station-test';
  return 'OK';
exception when check_violation then return 'REFUS';
end $f$;
insert into res select 'J0 la station de recette a une ligne de configuration', '1', count(*)::text from public.station_config where site = 'nexus-station-test';
insert into res select 'J1 25 decembre et 1er janvier acceptes', 'OK', pg_temp.essai(array['12-25','01-01']);
insert into res select 'J2 le 29 fevrier est accepte', 'OK', pg_temp.essai(array['02-29']);
insert into res select 'J3 liste vide acceptee (ouverte tous les jours)', 'OK', pg_temp.essai(array[]::text[]);
insert into res select 'J4 null accepte (non renseigne)', 'OK', pg_temp.essai(null);
insert into res select 'J5 le 30 fevrier est refuse', 'REFUS', pg_temp.essai(array['02-30']);
insert into res select 'J6 le 31 avril est refuse', 'REFUS', pg_temp.essai(array['04-31']);
insert into res select 'J7 le mois 13 est refuse', 'REFUS', pg_temp.essai(array['13-01']);
insert into res select 'J8 un format libre est refuse', 'REFUS', pg_temp.essai(array['25 decembre']);
insert into res select 'J9 un jour 00 est refuse', 'REFUS', pg_temp.essai(array['12-00']);
insert into res select 'J10 une valeur valide suivie d''une invalide est refusee', 'REFUS', pg_temp.essai(array['12-25','02-30']);
select cas, attendu, obtenu, case when attendu = obtenu then 'PASS' else 'FAIL' end as verdict from res order by length(cas), cas;
rollback;
