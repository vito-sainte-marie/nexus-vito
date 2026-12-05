-- Brief v4 lot E, suite : MAR-BRUTE « disponible » (GO du gérant 05/12/2026). Preuve sur Test, une transaction annulée en fin de script.
--   psql "$URL_TEST" -X -q -f outils/preuves/objectifs_mar_brute_disponible.sql   (APRÈS la migration 20261205100000)
-- Aucun identifiant de compte écrit ici : les comptes sont choisis par rôle sur la station de recette. Attendu : toutes les lignes PASS.
\set ON_ERROR_STOP off
begin;
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;
create temp table ids(nom text primary key, v text);
grant all on ids to authenticated;
insert into ids select 'G', id::text from employees where site_id = 'nexus-station-test' and role = 'gerant' and actif order by id limit 1;
insert into ids select 'M1', id::text from employees where site_id = 'nexus-station-test' and role = 'manager' and actif order by id limit 1;
insert into ids select 'M2', id::text from employees where site_id = 'nexus-station-test' and role = 'manager' and actif order by id desc limit 1;
insert into ids select 'C', id::text from employees where site_id = 'nexus-station-test' and role = 'caissier' and actif order by id limit 1;
insert into ids select 'X', id::text from employees where site_id = 'vito-sainte-marie' order by (role = 'manager') desc, id limit 1;
update employees set actif = true where id::text = (select v from ids where nom = 'X');
insert into res select 'R0 cinq comptes de recette trouvés', '5', count(*)::text from ids;

-- Habilitation (en propriétaire ; « on conflict » : la station de recette porte déjà ses désignations, la transaction est annulée)  : principal = valider, gérant de station (proxy) = proposer, second manager = lire.
insert into objectif_habilitation (site, employe_id, droit, accorde_par) select 'nexus-station-test', v::uuid, 'valider', null from ids where nom = 'G' on conflict (site, employe_id, droit) do update set revoque_le = null;
insert into objectif_habilitation (site, employe_id, droit, accorde_par) select 'nexus-station-test', v::uuid, 'proposer', null from ids where nom = 'M1' on conflict (site, employe_id, droit) do update set revoque_le = null;
insert into objectif_habilitation (site, employe_id, droit, accorde_par) select 'nexus-station-test', v::uuid, 'lire', null from ids where nom = 'M2' on conflict (site, employe_id, droit) do update set revoque_le = null;
-- Un objectif officiel posé par le propriétaire, pour éprouver la lecture.
insert into station_objectifs (site, indicateur_id, horizon, periode_debut, periode_fin, version, cible, statut, origine, valide_par, valide_le)
  select 'nexus-station-test', 'COM-CA', 'mois', '2031-01-01', '2031-02-01', 1, 1000, 'officiel', 'gerant', v::uuid, now() from ids where nom = 'G';

create or replace function pg_temp.sous(p_nom text, p_sql text) returns text language plpgsql as $f$
declare v text; u text;
begin
  select ids.v into u from ids where nom = p_nom;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql; v := 'OK';
  exception when others then v := 'ERR ' || sqlstate; end;
  reset role;
  return v;
end $f$;
create or replace function pg_temp.msg(p_nom text, p_sql text) returns text language plpgsql as $f$
declare v text; u text;
begin
  select ids.v into u from ids where nom = p_nom;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql; v := 'OK';
  exception when others then v := sqlerrm; end;
  reset role;
  return v;
end $f$;
create or replace function pg_temp.compte(p_nom text, p_sql text) returns text language plpgsql as $f$
declare v text; u text;
begin
  select ids.v into u from ids where nom = p_nom;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute p_sql into v;
  reset role;
  return v;
end $f$;

-- Catalogue : MAR-BRUTE disponible, et rien d'autre n'a bougé.
insert into res select 'M1 catalogue : MAR-BRUTE est disponible', 'disponible', (select classe from objectif_catalogue where indicateur_id = 'MAR-BRUTE');
insert into res select 'M2 catalogue : MAR-TAUX et FDJ-ECART-COMP restent à fiabiliser', 'a_fiabiliser/a_fiabiliser',
  (select classe from objectif_catalogue where indicateur_id = 'MAR-TAUX') || '/' || (select classe from objectif_catalogue where indicateur_id = 'FDJ-ECART-COMP');
-- Validation sans arbitrage : acceptée pour MAR-BRUTE, toujours refusée pour un indicateur à fiabiliser.
select pg_temp.sous('M1', $q$select proposer_objectif('nexus-station-test','MAR-BRUTE','mois','2031-06-01',500)$q$);
select set_config('lote.p3', (select id::text from station_objectifs where indicateur_id = 'MAR-BRUTE' and statut = 'propose'), true);
insert into res select 'M3 marge brute : validation sans arbitrage acceptée', 'OK',
  pg_temp.sous('G', format($q$select valider_objectif(%L)$q$, current_setting('lote.p3')));
insert into res select 'M3b marge brute : objectif officiel, sans mention d''arbitrage', 'officiel/true',
  (select statut || '/' || (coalesce(motif, '') not like '%Arbitrage%')::text from station_objectifs where id = current_setting('lote.p3')::uuid);
select pg_temp.sous('M1', $q$select proposer_objectif('nexus-station-test','FDJ-ECART-COMP','mois','2031-07-01',50)$q$);
select set_config('lote.p4', (select id::text from station_objectifs where indicateur_id = 'FDJ-ECART-COMP' and statut = 'propose'), true);
insert into res select 'M4 indicateur resté à fiabiliser : arbitrage toujours requis', 'objectif_arbitrage_requis : indicateur à fiabiliser',
  pg_temp.msg('G', format($q$select valider_objectif(%L)$q$, current_setting('lote.p4')));
-- Les droits ne changent pas : un manager lecteur ne valide toujours pas la marge brute.
select pg_temp.sous('M1', $q$select proposer_objectif('nexus-station-test','MAR-BRUTE','mois','2031-08-01',600)$q$);
select set_config('lote.p5', (select id::text from station_objectifs where indicateur_id = 'MAR-BRUTE' and statut = 'propose'), true);
insert into res select 'M5 manager lecteur ne valide pas la marge brute', 'ERR 42501',
  pg_temp.sous('M2', format($q$select valider_objectif(%L)$q$, current_setting('lote.p5')));
insert into res select 'M5b le proposeur ne valide pas sa propre marge brute', 'ERR 42501',
  pg_temp.sous('M1', format($q$select valider_objectif(%L)$q$, current_setting('lote.p5')));

select case when obtenu = attendu then 'PASS' else 'FAIL' end as verdict, cas, attendu, obtenu from res order by cas;
rollback;
