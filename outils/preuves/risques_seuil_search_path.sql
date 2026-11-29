-- Preuve de 20261129150000 — NEXUS TEST UNIQUEMENT. Une transaction, annulée (rollback).
-- Attendu : 4 lignes PASS. Ne jamais lancer sur Production.
begin;
create temp table res(cas text, attendu text, obtenu text);
\i supabase/migrations/20261129150000_risques_seuil_search_path.sql
insert into res select 'P1 search_path épinglé', 'search_path=public, pg_temp',
  (select array_to_string(proconfig,',') from pg_proc where oid='public.risque_seuil_conformes_consecutifs()'::regprocedure);
insert into res select 'P2 corps inchangé (10)', '10', public.risque_seuil_conformes_consecutifs()::text;
insert into res select 'P3 anon sans EXECUTE', 'false', has_function_privilege('anon','public.risque_seuil_conformes_consecutifs()','execute')::text;
insert into res select 'P4 authenticated avec EXECUTE', 'true', has_function_privilege('authenticated','public.risque_seuil_conformes_consecutifs()','execute')::text;
select cas, attendu, obtenu, case when attendu=obtenu then 'PASS' else 'FAIL' end verdict from res order by 1;
rollback;
