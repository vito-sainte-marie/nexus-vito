-- RQ-S1a — preuve de la fermeture FDJ vérifiée par le serveur, À JOUER SUR NEXUS TEST UNIQUEMENT.
-- Une seule transaction, annulée en fin de script (rollback) : rien ne subsiste.
-- Variables psql : UUID auth.users des comptes de recette.
--   psql "$URL_TEST" -X -q \
--     -v CAISSIER=<uuid caissier nexus-station-test> -v MGR=<uuid manager nexus-station-test> \
--     -f outils/preuves/rq_s1a_fermeture_fdj.sql
-- Aucun compte vito-sainte-marie sur Test : le cloisonnement est prouvé dans le sens manager nexus → signal vito (R5).
-- Le sens inverse (manager vito → signal nexus) reste à jouer là où ce compte existe.
-- Les données sont posées en 2030 pour ne jamais croiser les quarts réels de la fenêtre.
-- Ne jamais lancer sur Production.
\set ON_ERROR_STOP off

begin;
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;

-- ── données de recette ────────────────────────────────────────────────────
-- Un cas = un signal fdj:quart:1 neuf + (éventuellement) un quart FDJ daté 2030.
create or replace function pg_temp.pose(p_jour date, p_resultat text, p_valide boolean, p_ecart numeric, p_versement numeric, p_detect date default null)
returns uuid language plpgsql as $f$
declare v_shift uuid; v_ctl uuid;
begin
  delete from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
  insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions,premiere_detection_le)
  values ('nexus-station-test','fdj','fdj:quart:1','ecart_caisse_fdj_recurrent','exposition','B',
          '{"fermeture":{"ok":true,"source":"navigateur"}}','surveille','[]',coalesce(p_detect,p_jour,date '2030-03-01'));
  if p_jour is null then return null; end if;
  insert into fdj_shifts (site,date,quart,employee_id,statut)
  values ('nexus-station-test',p_jour,'1',:'MGR','valide') returning id into v_shift;
  insert into fdj_cash_controls (site,shift_id,caisse_attendue,caisse_reelle,ecart,statut,resultat_controle,valide_par,valide_le)
  values ('nexus-station-test',v_shift,100,100+p_ecart,p_ecart,'valide_avec_ecart',p_resultat,
          case when p_valide then :'MGR'::uuid end, case when p_valide then now() end)
  returning id into v_ctl;
  if p_versement > 0 then
    insert into ecarts_versements_regularisation
      (site,employee_id,module_origine,fdj_cash_control_id,date_ecart,quart_ecart,montant,mode_encaissement,destination,
       recepteur_date,recepteur_quart,auteur_id,idempotency_key)
    values ('nexus-station-test',:'MGR','fdj',v_ctl,p_jour,'1',p_versement,'especes','tiroir_fdj',p_jour,'1',:'MGR',gen_random_uuid());
  end if;
  return v_ctl;
end $f$;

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

-- raccourci : résoudre le signal courant fdj:quart:1 de nexus-station-test
create or replace function pg_temp.resoudre_sql(p_motif text default 'Contrôle clos') returns text language sql as $f$
  select format($q$select risque_traiter((select id from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1'),'resoudre',%L)$q$, p_motif)
$f$;

-- ── F : règle de fermeture FDJ ───────────────────────────────────────────
select pg_temp.pose('2030-01-10','conforme',true,0,0);
select pg_temp.essai(:'MGR','F1 conforme validé : fermeture acceptée','OK', pg_temp.resoudre_sql());
insert into res select 'F1b statut resolu, historique 1 entrée avec vérification serveur','resolu/1/serveur',
  statut||'/'||jsonb_array_length(historique_transitions)||'/'||coalesce(historique_transitions->0->'verification'->>'source','-')
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
insert into res select 'F1c niveau, confiance, mesure et preuve client intacts (preuve.fermeture ignorée, jamais lue)','exposition/B/true',
  niveau||'/'||niveau_confiance||'/'||(preuve = '{"fermeture":{"ok":true,"source":"navigateur"}}'::jsonb)::text
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- F11 : seconde résolution du même signal (séquentielle, voir la limite en fin de fichier)
select pg_temp.essai(:'MGR','F11 seconde résolution refusée (déjà résolu)','ERR 55000', pg_temp.resoudre_sql('Seconde'));
insert into res select 'F11b une seule fermeture dans l''historique, note de la première conservée','1/Contrôle clos',
  jsonb_array_length(historique_transitions)||'/'||resolu_note
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

select pg_temp.pose('2030-01-11','avec_ecart',true,-10,0);
select pg_temp.essai(:'MGR','F2 écart -10 sans versement (OUVERT) : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-12','avec_ecart',true,-10,4);
select pg_temp.essai(:'MGR','F3 écart -10, versement 4 (PARTIELLEMENT RÉGULARISÉ) : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-13','avec_ecart',true,-10,10);
select pg_temp.essai(:'MGR','F4 écart -10, versement 10 (SOLDÉ) : fermeture acceptée','OK', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-14','a_regulariser',true,-10,10);
select pg_temp.essai(:'MGR','F4b a_regulariser soldé : fermeture acceptée','OK', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-15','a_revoir',true,0,0);
select pg_temp.essai(:'MGR','F5 résultat a_revoir : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-16','non_comparable',true,0,0);
select pg_temp.essai(:'MGR','F6 résultat non_comparable : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-17',null,true,0,0);
select pg_temp.essai(:'MGR','F7 résultat non posé : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-18','conforme',false,0,0);
select pg_temp.essai(:'MGR','F8 conforme mais non validé : refus','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose(null,null,false,0,0);
select pg_temp.essai(:'MGR','F9 aucun contrôle : refus (preuve.fermeture client ignorée)','ERR 55000', pg_temp.resoudre_sql());
select pg_temp.pose('2030-01-19','conforme',true,0,0,'2030-01-20');
select pg_temp.essai(:'MGR','F10 contrôle antérieur à la détection : refus','ERR 55000', pg_temp.resoudre_sql());
-- le contrôle le plus récent prime : ancien conforme, récent a_revoir
select pg_temp.pose('2030-01-20','conforme',true,0,0);
do $$ declare s uuid; begin
  select id into s from fdj_shifts where site='nexus-station-test' and date='2030-01-20' and quart='1';
  -- second quart type : autre date, plus récente, non clos (contrôle rattaché à un autre shift)
  insert into fdj_shifts (site,date,quart,employee_id,statut) values ('nexus-station-test','2030-01-21','1',:'MGR','valide');
  insert into fdj_cash_controls (site,shift_id,caisse_attendue,caisse_reelle,ecart,statut,resultat_controle,valide_par,valide_le)
  select 'nexus-station-test',id,100,100,0,'valide_avec_ecart','a_revoir',:'MGR'::uuid,now() from fdj_shifts where site='nexus-station-test' and date='2030-01-21' and quart='1';
end $$;
select pg_temp.essai(:'MGR','F12 le contrôle le plus récent (a_revoir) prime sur un ancien conforme','ERR 55000', pg_temp.resoudre_sql());

-- ── D : autres domaines refusés avec motif lisible ───────────────────────
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions)
values ('nexus-station-test','caisse','caisse:quart:RQS1A-d','ecart_caisse_recurrent','exposition','B','{"fermeture":{"ok":true}}','surveille','[]');
select pg_temp.essai(:'MGR','D1 domaine caisse refusé','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d'),'resoudre','tentative')$q$);
insert into res select 'D1b signal caisse inchangé (surveille, aucune transition)','surveille/0',
  statut||'/'||jsonb_array_length(historique_transitions) from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d';
-- le motif du refus est lisible
create temp table motif(m text); grant all on motif to authenticated;
do $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub',:'MGR','role','authenticated')::text, true);
  set local role authenticated;
  begin
    perform risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d'),'resoudre','tentative');
  exception when others then reset role; insert into motif values (sqlerrm);
  end;
  reset role;
end $$;
insert into res select 'D1c message lisible (nomme le domaine, dit que le signal reste à surveiller)','true',
  (m like '%caisse%' and m like '%reste à surveiller%')::text from motif;

-- ── R : droits, site, arguments ──────────────────────────────────────────
select pg_temp.pose('2030-02-01','conforme',true,0,0);
select pg_temp.essai(:'CAISSIER','R1 caissier refusé','ERR 42501', pg_temp.resoudre_sql());
select pg_temp.essai(:'MGR','R2 motif vide refusé','ERR 22023', pg_temp.resoudre_sql('  '));
select pg_temp.essai(:'MGR','R3 action inconnue refusée','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1'),'supprimer','x')$q$);
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions)
values ('vito-sainte-marie','fdj','fdj:quart:1','ecart_caisse_fdj_recurrent','exposition','B','{}','surveille','[]');
select pg_temp.essai(:'MGR','R5 manager nexus sur signal vito : introuvable','ERR 42501',
 $q$select risque_traiter((select id from nexus_risk_signals where site_id='vito-sainte-marie' and cle_signal='fdj:quart:1'),'resoudre','x')$q$);
select pg_temp.essai(:'MGR','R6 signal inexistant','ERR 42501', $q$select risque_traiter(gen_random_uuid(),'resoudre','x')$q$);
insert into res select 'R7 le signal de l''autre site reste surveillé','surveille',statut
  from nexus_risk_signals where site_id='vito-sainte-marie' and cle_signal='fdj:quart:1';
insert into res select 'R8 anon n''a pas EXECUTE','false', has_function_privilege('anon','public.risque_traiter(uuid,text,text)','execute')::text;
insert into res select 'R9 authenticated a EXECUTE','true', has_function_privilege('authenticated','public.risque_traiter(uuid,text,text)','execute')::text;

-- ── P : réapparition après résolution ────────────────────────────────────
select pg_temp.pose('2030-02-02','conforme',true,0,0);
select pg_temp.essai(:'MGR','P1 fermeture initiale','OK', pg_temp.resoudre_sql('Première fermeture'));
select pg_temp.essai(:'MGR','P2 réobservation de la cause : le signal est rouvert','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"fdj","type_signal":"ecart_caisse_fdj_recurrent","cle_signal":"fdj:quart:1","niveau":"exposition","niveau_confiance":"B","cause_presente":true,"preuve":{"a":2}}]'::jsonb)$q$);
insert into res select 'P3 rouvert, une seule ligne, récidive comptée, historique conservé (fermeture + réapparition)','1/surveille/1/true/true',
  count(*)||'/'||max(statut)||'/'||max(recidive_count)||'/'||
  bool_or(historique_transitions @> '[{"action":"resoudre"}]'::jsonb)::text||'/'||
  bool_or(historique_transitions @> '[{"reapparition":true}]'::jsonb)::text
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
select pg_temp.essai(:'MGR','P4 seconde fermeture possible après réouverture (contrôle toujours clos)','OK', pg_temp.resoudre_sql('Seconde fermeture'));
insert into res select 'P5 deux fermetures tracées, un seul signal, nombre de réapparitions lisible','2/1/1',
  (select count(*) from jsonb_array_elements(historique_transitions) e where e->>'action'='resoudre')||'/'||recidive_count||'/'||
  (select count(*) from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1')
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- Les résultats sortent par une exception : après un rollback un select final ne renverrait rien.
do $$ declare t text; begin
  select string_agg(cas||' | attendu='||attendu||' | obtenu='||obtenu||' | '||
    case when attendu=obtenu then 'PASS' else 'FAIL' end, E'\n' order by cas) into t from res;
  raise exception E'RQS1A\n%', t;
end $$;
rollback;

-- Limite assumée : un script ne lance pas deux sessions simultanées. F11/F11b prouvent le refus
-- de la seconde résolution et l'absence de double fermeture ; la sérialisation elle-même repose sur
-- `select ... for update` suivi du contrôle du statut après verrou, lu dans la migration.
-- Le rôle gérant n'a aucun compte sur Test : seul le manager est exercé (même contrôle de rôle).
