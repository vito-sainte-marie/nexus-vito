-- RQ-S0 — preuve S1–S9 + continuité, À JOUER SUR NEXUS TEST UNIQUEMENT.
-- Une seule transaction, annulée en fin de script (rollback) : rien ne subsiste.
-- Les identifiants de comptes de recette ne sont pas dans le dépôt ; passer
-- les UUID auth.users des comptes de recette en variables psql :
--   psql "$URL_TEST" -X -q \
--     -v CAISSIER=<uuid caissier nexus-station-test> -v MGR=<uuid manager nexus-station-test> \
--     -v MGR_VITO=<uuid manager vito-sainte-marie> -v GER_VITO=<uuid gérant vito-sainte-marie> \
--     -f outils/preuves/rq_s0_s1_s9.sql
-- RQ-C1 : S5 et R3 posent preuve.fermeture.ferme=true (condition de fermeture prouvée), sinon « resoudre » est refusé (voir rq_c1_etats_traitement.sql).
-- Attendu : 29 lignes, toutes PASS. Ne jamais lancer sur Production.
\set ON_ERROR_STOP off

begin;
-- données de recette (annulées en fin de script)
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions)
values ('vito-sainte-marie','caisse','caisse:quart:RQS0-vito','ecart_caisse_recurrent','exposition','B','{"fermeture":{"ferme":true,"motifs":["recette"]}}','surveille','[]'),
       ('vito-sainte-marie','equipe','ponctualite:RQS0','ponctualite_recurrente','signal_faible','C','{}','surveille','[]');
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;

-- helper : exécute une instruction sous un compte, capture le sqlstate
create or replace function pg_temp.essai(p_uid text, p_cas text, p_attendu text, p_sql text) returns void language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated')::text, true);
  set local role authenticated;
  begin
    execute p_sql;
    v := 'OK';
  exception when others then v := 'ERR ' || sqlstate;
  end;
  reset role;
  insert into res values (p_cas, p_attendu, v);
end $f$;

select pg_temp.essai(:'CAISSIER','S1 caissier insert direct','ERR 42501',
 $q$insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,preuve) values ('nexus-station-test','caisse','caisse:quart:x','ecart_caisse_recurrent','exposition','{}')$q$);
select pg_temp.essai(:'CAISSIER','S2 caissier update niveau','ERR 42501',
 $q$update nexus_risk_signals set niveau='risque_avere' where site_id='nexus-station-test'$q$);
select pg_temp.essai(:'CAISSIER','S3 caissier update mesure','ERR 42501',
 $q$update nexus_risk_signals set impact_mesure_eur=1 where site_id='nexus-station-test'$q$);
select pg_temp.essai(:'CAISSIER','S3b caissier update statut','ERR 42501',
 $q$update nexus_risk_signals set statut='resolu' where site_id='nexus-station-test'$q$);
select pg_temp.essai(:'CAISSIER','S4a caissier appelle enregistrer','ERR 42501',
 $q$select risque_enregistrer_observations('nexus-station-test','[]'::jsonb)$q$);
select pg_temp.essai(:'CAISSIER','S4b caissier appelle traiter','ERR 42501',
 $q$select risque_traiter(gen_random_uuid(),'resoudre','test')$q$);
select pg_temp.essai(:'MGR','Sx manager insert direct','ERR 42501',
 $q$insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,preuve) values ('nexus-station-test','caisse','caisse:quart:y','ecart_caisse_recurrent','exposition','{}')$q$);
select pg_temp.essai(:'MGR','Sy manager update direct niveau','ERR 42501',
 $q$update nexus_risk_signals set niveau='risque_avere' where site_id='nexus-station-test'$q$);

-- S5 : depuis RQ-S1a, le domaine caisse n'est pas vérifiable par le serveur : refus 55000,
-- le signal reste intact (la fermeture FDJ est prouvée par rq_s1a_fermeture_fdj.sql)
create temp table avant as select * from nexus_risk_signals where cle_signal='caisse:quart:RQS0-vito';
select pg_temp.essai(:'MGR_VITO','S5 manager traite un signal caisse : refus (domaine non vérifiable)','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS0-vito'),'resoudre','Régularisé en recette')$q$);
select pg_temp.essai(:'MGR_VITO','S6 manager traite sans motif','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS0-vito'),'resoudre','  ')$q$);
select pg_temp.essai(:'MGR_VITO','S7 manager modifie niveau en direct','ERR 42501',
 $q$update nexus_risk_signals set niveau='risque_avere' where cle_signal='caisse:quart:RQS0-vito'$q$);
insert into res
select 'S5b le refus ne change rien (statut, note, historique)','true',
 (a.niveau=n.niveau and a.niveau_confiance is not distinct from n.niveau_confiance and a.preuve=n.preuve
  and a.impact_mesure_eur is not distinct from n.impact_mesure_eur and n.statut='surveille'
  and n.resolu_note is null and jsonb_array_length(n.historique_transitions)=0)::text
from avant a join nexus_risk_signals n on n.id=a.id;

-- S8 : cloisonnement par site
select pg_temp.essai(:'MGR_VITO','S8a manager vito traite signal d une autre station','ERR 42501',
 $q$select risque_traiter((select id from nexus_risk_signals where site_id='nexus-station-test' limit 1),'resoudre','x')$q$);
select pg_temp.essai(:'MGR_VITO','S8b manager vito enregistre sur autre site','ERR 42501',
 $q$select risque_enregistrer_observations('nexus-station-test','[]'::jsonb)$q$);
select pg_temp.essai(:'MGR_VITO','S8c domaine/clé incohérents (rejet par candidat, pas d erreur)','OK',
 $q$select risque_enregistrer_observations('vito-sainte-marie','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"fdj:quart:z","niveau":"exposition"}]'::jsonb)$q$);
select pg_temp.essai(:'MGR_VITO','S8d niveau interdit (rejet par candidat, pas d erreur)','OK',
 $q$select risque_enregistrer_observations('vito-sainte-marie','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:z","niveau":"catastrophe"}]'::jsonb)$q$);

-- lectures par rôle
create or replace function pg_temp.compte(p_uid text, p_where text) returns bigint language plpgsql as $f$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated')::text, true);
  set local role authenticated;
  execute 'select count(*) from nexus_risk_signals where '||p_where into n;
  reset role;
  return n;
end $f$;
insert into res values
 ('S8e manager vito lit autre station (0)','0', pg_temp.compte(:'MGR_VITO',$$site_id='nexus-station-test'$$)::text),
 ('S8f manager nexus lit vito (0)','0', pg_temp.compte(:'MGR',$$site_id='vito-sainte-marie'$$)::text),
 ('S8g manager nexus lit sa station (>0)','>0', (pg_temp.compte(:'MGR',$$site_id='nexus-station-test'$$) > 0)::text),
 ('S9a manager vito lit ponctualité (0)','0', pg_temp.compte(:'MGR_VITO',$$type_signal='ponctualite_recurrente'$$)::text),
 ('S9b gérant vito lit ponctualité (1)','1', pg_temp.compte(:'GER_VITO',$$type_signal='ponctualite_recurrente'$$)::text);

-- enregistrement nominal par un manager : première détection conservée, transition tracée
select pg_temp.essai(:'MGR','Cont-1 manager enregistre (nouvelle clé)','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQS0-cont","niveau":"signal_faible","niveau_confiance":"B","preuve":{"a":1}}]'::jsonb)$q$);
create temp table p1 as select premiere_detection_le, niveau from nexus_risk_signals where cle_signal='caisse:quart:RQS0-cont';
select pg_temp.essai(:'MGR','Cont-2 manager ré-observe (escalade)','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQS0-cont","niveau":"exposition","niveau_confiance":"B","preuve":{"a":2},"motif":"escalade"}]'::jsonb)$q$);
insert into res
select 'Cont-3 première détection conservée, transition tracée','true',
 (n.premiere_detection_le=p.premiere_detection_le and n.niveau='exposition' and jsonb_array_length(n.historique_transitions)=2)::text
from nexus_risk_signals n, p1 p where n.cle_signal='caisse:quart:RQS0-cont';


-- Rejet par candidat : un lot mixte écrit le valide et rapporte les deux rejets
create temp table mixte(r jsonb); grant all on mixte to authenticated;
select set_config('request.jwt.claims', json_build_object('sub',:'MGR','role','authenticated')::text, true);
set local role authenticated;
insert into mixte select risque_enregistrer_observations('nexus-station-test','[
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQS0-ok","niveau":"signal_faible","niveau_confiance":"B","preuve":{"fermeture":{"ferme":true}}},
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"fdj:quart:RQS0-ko","niveau":"exposition"},
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQS0-ko2","niveau":"catastrophe"}]'::jsonb);
reset role;
insert into res select 'R1 lot mixte : 1 écrit, 2 rejetés avec raison','1/2/true',
 (r->'enregistres'->0->>'cle_signal' is not null)::int||'/'||jsonb_array_length(r->'rejetes')||'/'||
 ((select count(*) from nexus_risk_signals where cle_signal='caisse:quart:RQS0-ok')=1
  and (select count(*) from nexus_risk_signals where cle_signal in ('fdj:quart:RQS0-ko','caisse:quart:RQS0-ko2'))=0
  and r->'rejetes'->0->>'raison' is not null)::text from mixte;
select pg_temp.essai(:'MGR','R2 résolution sans motif refusée','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS0-ok'),'resoudre','  ')$q$);
select pg_temp.essai(:'MGR','R3 résolution d un signal caisse : refus (domaine non vérifiable)','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS0-ok'),'resoudre','Recompte conforme')$q$);
select pg_temp.essai(:'MGR','R4 ré-observation d un signal resté à surveiller : une seule ligne','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQS0-ok","niveau":"signal_faible","niveau_confiance":"B"}]'::jsonb)$q$);
insert into res select 'R4b une seule ligne, statut surveille','1/surveille',
 count(*)||'/'||max(statut) from nexus_risk_signals where cle_signal='caisse:quart:RQS0-ok';

select cas, attendu, obtenu, case when attendu=obtenu or (attendu='>0' and obtenu='true') or (attendu like 'OK%' and obtenu='OK') then 'PASS' else 'FAIL' end as verdict from res order by 1;
rollback;
