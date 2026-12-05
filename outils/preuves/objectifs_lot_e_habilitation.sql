-- Brief v4 lot E — preuve de la matrice de droits des objectifs de station (décision du gérant, 04/12/2026) :
--   gérant de station : proposer ; gérant principal : valider et retirer ; manager : lire seulement ;
--   caissier, pompiste, vacataire : aucun droit. NEXUS TEST UNIQUEMENT. Une transaction, annulée en fin de script.
--   psql "$URL_TEST" -X -q -f outils/preuves/objectifs_lot_e_habilitation.sql
-- Les comptes sont choisis par rôle sur la station de recette ; aucun identifiant n'est écrit ici.
-- Le « gérant de station » est joué par un second compte éligible (manager), faute d'un second compte gérant sur Test.
-- Attendu : toutes les lignes PASS. Ne jamais lancer sur Production.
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

insert into res select 'R1 caissier : aucune lecture des objectifs', '0', pg_temp.compte('C', 'select count(*)::text from station_objectifs');
insert into res select 'R2 manager habilité à lire : lit, et seulement lui', '1/1', pg_temp.compte('M2', 'select count(*)::text from station_objectifs') || '/' || pg_temp.compte('G', 'select count(*)::text from station_objectifs');
insert into res select 'R2b vue officielle : caissier 0, manager lecteur 1', '0/1', pg_temp.compte('C', 'select count(*)::text from objectif_officiel') || '/' || pg_temp.compte('M2', 'select count(*)::text from objectif_officiel');
insert into res select 'R3 manager (lire seul) ne peut pas proposer', 'ERR 42501',
  pg_temp.sous('M2', $q$select proposer_objectif('nexus-station-test','COM-CA','mois','2031-03-01',1100)$q$);
insert into res select 'R3b caissier ne peut pas proposer', 'ERR 42501',
  pg_temp.sous('C', $q$select proposer_objectif('nexus-station-test','COM-CA','mois','2031-03-01',1100)$q$);
insert into res select 'R4 gérant de station propose', 'OK',
  pg_temp.sous('M1', $q$select proposer_objectif('nexus-station-test','COM-CA','mois','2031-03-01',1100)$q$);
select set_config('lote.p1', (select id::text from station_objectifs where periode_debut = '2031-03-01' and statut = 'propose'), true);
insert into res select 'R5 le proposeur ne valide pas (droit proposer seul)', 'ERR 42501',
  pg_temp.sous('M1', format($q$select valider_objectif(%L)$q$, current_setting('lote.p1')));
insert into res select 'R5b manager lecteur ne valide pas', 'ERR 42501',
  pg_temp.sous('M2', format($q$select valider_objectif(%L)$q$, current_setting('lote.p1')));
insert into res select 'R6 gérant principal valide', 'OK',
  pg_temp.sous('G', format($q$select valider_objectif(%L)$q$, current_setting('lote.p1')));
insert into res select 'R6b objectif officiel, validé par le principal', 'officiel/1', (select statut || '/' || version from station_objectifs where id = current_setting('lote.p1')::uuid);
-- Le principal ne valide pas sa propre proposition.
select pg_temp.sous('G', $q$select proposer_objectif('nexus-station-test','COM-CA','mois','2031-04-01',900)$q$);
select set_config('lote.p2', (select id::text from station_objectifs where periode_debut = '2031-04-01' and statut = 'propose'), true);
insert into res select 'R7 auto-validation interdite', 'ERR 42501',
  pg_temp.sous('G', format($q$select valider_objectif(%L)$q$, current_setting('lote.p2')));
-- Retrait : principal seulement, avec motif.
insert into res select 'R8 gérant de station ne retire pas un officiel', 'ERR 42501',
  pg_temp.sous('M1', format($q$select retirer_objectif(%L,'x')$q$, current_setting('lote.p1')));
insert into res select 'R8b principal retire sans motif : refusé', 'ERR 22023',
  pg_temp.sous('G', format($q$select retirer_objectif(%L,' ')$q$, current_setting('lote.p1')));
insert into res select 'R8c principal retire avec motif', 'OK',
  pg_temp.sous('G', format($q$select retirer_objectif(%L,'Objectif abandonné')$q$, current_setting('lote.p1')));
-- Autre station.
insert into objectif_habilitation (site, employe_id, droit, accorde_par) select e.site_id, e.id, 'valider', null from employees e join ids on ids.nom = 'X' and ids.v = e.id::text;
insert into res select 'R9 compte d''une autre station, même habilité chez lui : refus « autre station »', 'objectif_autre_station',
  pg_temp.msg('X', $q$select proposer_objectif('nexus-station-test','COM-CA','mois','2031-05-01',900)$q$);
-- Indicateur à fiabiliser (écart de comptage FDJ ; la marge brute est devenue disponible le 05/12, voir objectifs_mar_brute_disponible.sql) : arbitrage consigné à la validation.
select pg_temp.sous('M1', $q$select proposer_objectif('nexus-station-test','FDJ-ECART-COMP','mois','2031-06-01',500)$q$);
select set_config('lote.p3', (select id::text from station_objectifs where indicateur_id = 'FDJ-ECART-COMP' and statut = 'propose'), true);
insert into res select 'R10 indicateur à fiabiliser : validation sans arbitrage refusée (arbitrage requis)', 'objectif_arbitrage_requis : indicateur à fiabiliser',
  pg_temp.msg('G', format($q$select valider_objectif(%L)$q$, current_setting('lote.p3')));
create temp table r10b(a text);
insert into r10b select pg_temp.msg('G', format($q$select valider_objectif(%L,'Réalisé lu sur le résultat officiel @station')$q$, current_setting('lote.p3')));
insert into res select 'R10b indicateur à fiabiliser : validation avec arbitrage consigné', 'OK/true',
  (select a from r10b) || '/' || coalesce((select (motif like '%Arbitrage : Réalisé lu%')::text from station_objectifs where id = current_setting('lote.p3')::uuid), 'absent');
-- Habilitation : seuls les valideurs la modifient, et seulement vers un rôle éligible.
insert into res select 'R11 manager lecteur ne peut pas accorder de droit', 'ERR 42501',
  pg_temp.sous('M2', format($q$select accorder_droit_objectif('nexus-station-test', %L::uuid, 'lire')$q$, (select v from ids where nom = 'C')));
insert into res select 'R11b le principal ne peut pas accorder un droit à un caissier', 'ERR 22023',
  pg_temp.sous('G', format($q$select accorder_droit_objectif('nexus-station-test', %L::uuid, 'lire')$q$, (select v from ids where nom = 'C')));
-- Fermeture : anon n'exécute rien.
insert into res select 'R12 anon sans EXECUTE sur les RPC et sans lecture', 'false/false/false/false',
  has_function_privilege('anon','public.proposer_objectif(text,text,text,date,numeric,text,text)','execute')::text || '/' ||
  has_function_privilege('anon','public.valider_objectif(uuid,text)','execute')::text || '/' ||
  has_table_privilege('anon','public.station_objectifs','select')::text || '/' ||
  has_table_privilege('authenticated','public.station_objectifs','insert')::text;

select cas, attendu, obtenu, case when attendu = obtenu then 'PASS' else 'FAIL' end verdict from res order by 1;
rollback;
