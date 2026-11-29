-- RQ-S1a — preuve de la fermeture FDJ vérifiée par le serveur (série de 10 contrôles conformes
-- consécutifs + régularisation), À JOUER SUR NEXUS TEST UNIQUEMENT.
-- Une seule transaction, annulée en fin de script (rollback) : rien ne subsiste.
-- Variables psql : UUID auth.users des comptes de recette (Test).
--   psql "$URL_TEST" -X -q \
--     -v CAISSIER=<uuid caissier nexus-station-test> -v MGR=<uuid manager nexus-station-test> \
--     -v MGR_VITO=<uuid manager vito-sainte-marie> -v GER_VITO=<uuid gérant vito-sainte-marie> \
--     -f outils/preuves/rq_s1a_fermeture_fdj.sql
-- Les comptes vito-sainte-marie existent sur Test : le cloisonnement est prouvé dans les deux sens
-- (R5 manager nexus → signal vito ; G1/G2 manager et gérant vito → signal nexus) et le rôle gérant est exercé (G2, G3).
-- Les données sont posées en 2030-2031 pour ne jamais croiser les quarts réels de la fenêtre ;
-- chaque cas utilise sa propre plage de dates, postérieure à la première détection de son signal.
-- Ne jamais lancer sur Production.
\set ON_ERROR_STOP off

begin;
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;

-- ── données de recette ────────────────────────────────────────────────────
-- Un cas = un signal fdj:quart:1 neuf, détecté à la date de départ du cas, puis des contrôles
-- journaliers (un quart par jour, clé unique site/date/quart). Chaque cas a sa plage (30 jours
-- de plus que le précédent) : aucune donnée d'un cas ne tombe dans la fenêtre d'un autre.
create or replace function pg_temp.signal(p_debut date) returns void language plpgsql as $f$
begin
  delete from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
  insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions,premiere_detection_le)
  values ('nexus-station-test','fdj','fdj:quart:1','ecart_caisse_fdj_recurrent','exposition','B',
          '{"fermeture":{"ok":true,"source":"navigateur"}}','surveille','[]',p_debut);
end $f$;

create or replace function pg_temp.jour(p_jour date, p_resultat text default 'conforme', p_valide boolean default true,
                                        p_ecart numeric default 0, p_versement numeric default 0)
returns uuid language plpgsql as $f$
declare v_shift uuid; v_ctl uuid;
begin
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

-- n jours conformes consécutifs à partir de p_debut, sauf les rangs de p_sauf (1-based) ignorés
create or replace function pg_temp.serie(p_debut date, p_n int, p_sauf int[] default '{}') returns void language plpgsql as $f$
declare i int;
begin
  for i in 1..p_n loop
    if not (i = any(p_sauf)) then perform pg_temp.jour(p_debut + (i-1), 'conforme'); end if;
  end loop;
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

create or replace function pg_temp.resoudre_sql(p_motif text default 'Contrôle clos') returns text language sql as $f$
  select format($q$select risque_traiter((select id from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1'),'resoudre',%L)$q$, p_motif)
$f$;

-- message d'un refus, lu sous le compte donné
create or replace function pg_temp.message(p_uid text, p_sql text) returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql; v := 'OK';
  exception when others then v := sqlerrm; end;
  reset role;
  return v;
end $f$;

-- ── T : seuil serveur ────────────────────────────────────────────────────
insert into res select 'T1 seuil serveur = 10 (identique au moteur navigateur, voir tests/)','10', public.risque_seuil_conformes_consecutifs()::text;
insert into res select 'T2 anon n''a pas EXECUTE sur le seuil','false', has_function_privilege('anon','public.risque_seuil_conformes_consecutifs()','execute')::text;

-- ── A : série de 10 contrôles conformes + régularisation ─────────────────
-- A1 : 9 conformes
select pg_temp.signal('2030-01-01'); select pg_temp.serie('2030-01-01', 9);
select pg_temp.essai(:'MGR','A1 9 conformes : refus','ERR 55000', pg_temp.resoudre_sql());
insert into res select 'A1b le refus dit 9/10','true', (pg_temp.message(:'MGR', pg_temp.resoudre_sql()) like '%9/10%')::text;
insert into res select 'A1c signal inchangé (surveille, aucune transition)','surveille/0',
  statut||'/'||jsonb_array_length(historique_transitions) from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- A2 : 10 conformes
select pg_temp.signal('2030-02-01'); select pg_temp.serie('2030-02-01', 10);
select pg_temp.essai(:'MGR','A2 10 conformes : fermeture acceptée','OK', pg_temp.resoudre_sql());
insert into res select 'A2b statut resolu, 1 entrée, vérification serveur série 10 / seuil 10','resolu/1/serveur/10/10',
  statut||'/'||jsonb_array_length(historique_transitions)||'/'||(historique_transitions->0->'verification'->>'source')||'/'||
  (historique_transitions->0->'verification'->>'serie_conformes')||'/'||(historique_transitions->0->'verification'->>'seuil')
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
insert into res select 'A2c niveau, confiance et preuve client intacts (preuve.fermeture ignorée)','exposition/B/true',
  niveau||'/'||niveau_confiance||'/'||(preuve = '{"fermeture":{"ok":true,"source":"navigateur"}}'::jsonb)::text
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
select pg_temp.essai(:'MGR','A2d seconde résolution refusée (déjà résolu)','ERR 55000', pg_temp.resoudre_sql('Seconde'));
insert into res select 'A2e une seule fermeture dans l''historique, note de la première conservée','1/Contrôle clos',
  jsonb_array_length(historique_transitions)||'/'||resolu_note
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- A3 : 10 jours dont un manque non justifié au milieu (OUVERT) : refus
select pg_temp.signal('2030-03-01'); select pg_temp.serie('2030-03-01', 10, '{5}');
select pg_temp.jour('2030-03-05','avec_ecart',true,-10,0);
select pg_temp.essai(:'MGR','A3 10 contrôles dont un manque non justifié au milieu : refus','ERR 55000', pg_temp.resoudre_sql());
-- A4 : manque partiellement régularisé au milieu : refus
select pg_temp.signal('2030-04-01'); select pg_temp.serie('2030-04-01', 10, '{5}');
select pg_temp.jour('2030-04-05','avec_ecart',true,-10,4);
select pg_temp.essai(:'MGR','A4 manque partiellement régularisé au milieu : refus','ERR 55000', pg_temp.resoudre_sql());
-- A5 : manque `a_regulariser` soldé au milieu : verdict non conforme, la série est coupée (9 jours), refus
select pg_temp.signal('2030-05-01'); select pg_temp.serie('2030-05-01', 10, '{5}');
select pg_temp.jour('2030-05-05','a_regulariser',true,-10,10);
select pg_temp.essai(:'MGR','A5 manque a_regulariser soldé au milieu : coupe la série, refus','ERR 55000', pg_temp.resoudre_sql());
insert into res select 'A5b le refus vient de la série (régularisation soldée) : 5/10','true',
  (pg_temp.message(:'MGR', pg_temp.resoudre_sql()) like '%5/10%')::text;
-- A5c : même manque, `avec_ecart` : conforme, ne coupe pas, 10 jours : fermeture
select pg_temp.signal('2030-05-15'); select pg_temp.serie('2030-05-15', 10, '{5}');
select pg_temp.jour('2030-05-19','avec_ecart',true,-10,10);
select pg_temp.essai(:'MGR','A5c manque avec_ecart soldé : ne coupe pas, fermeture','OK', pg_temp.resoudre_sql());
-- A6 : excédent avec_ecart au milieu : ne coupe pas
select pg_temp.signal('2030-06-01'); select pg_temp.serie('2030-06-01', 10, '{5}');
select pg_temp.jour('2030-06-05','avec_ecart',true,10,0);
select pg_temp.essai(:'MGR','A6 excédent avec_ecart au milieu : ne coupe pas la série, fermeture','OK', pg_temp.resoudre_sql());
-- A6b : excédent sous a_regulariser : un excédent n'est pas un manque, ne coupe pas
select pg_temp.signal('2030-06-15'); select pg_temp.serie('2030-06-15', 10, '{5}');
select pg_temp.jour('2030-06-19','a_regulariser',true,15,0);
select pg_temp.essai(:'MGR','A6b excédent a_regulariser : ne coupe pas la série, fermeture','OK', pg_temp.resoudre_sql());
-- A6c : 10 conformes puis un écart encore ouvert : refus pour régularisation, pas pour la série
select pg_temp.signal('2029-06-01'); select pg_temp.serie('2029-06-01', 10); select pg_temp.jour('2029-06-11','avec_ecart',true,-10,0);
select pg_temp.essai(:'MGR','A6c 10 conformes + un écart ouvert : refus (régularisation)','ERR 55000', pg_temp.resoudre_sql());
insert into res select 'A6d le refus parle de régularisation','true',
  (pg_temp.message(:'MGR', pg_temp.resoudre_sql()) ilike '%régulari%')::text;
-- A7 : 9 conformes + a_revoir : ignoré, série 9
select pg_temp.signal('2030-07-01'); select pg_temp.serie('2030-07-01', 9); select pg_temp.jour('2030-07-10','a_revoir');
select pg_temp.essai(:'MGR','A7 9 conformes + un a_revoir (ignoré) : refus','ERR 55000', pg_temp.resoudre_sql());
-- A8 : 9 conformes + non_comparable
select pg_temp.signal('2030-08-01'); select pg_temp.serie('2030-08-01', 9); select pg_temp.jour('2030-08-10','non_comparable');
select pg_temp.essai(:'MGR','A8 9 conformes + un non_comparable (ignoré) : refus','ERR 55000', pg_temp.resoudre_sql());
-- A9 : 9 conformes + un conforme non validé
select pg_temp.signal('2030-09-01'); select pg_temp.serie('2030-09-01', 9); select pg_temp.jour('2030-09-10','conforme',false);
select pg_temp.essai(:'MGR','A9 9 conformes + un conforme non validé (ignoré) : refus','ERR 55000', pg_temp.resoudre_sql());
-- A10 : un contrôle antérieur à la détection ne compte pas
select pg_temp.serie('2030-10-01', 1); select pg_temp.signal('2030-10-02'); select pg_temp.serie('2030-10-02', 9);
select pg_temp.essai(:'MGR','A10 1 contrôle avant détection + 9 après : refus','ERR 55000', pg_temp.resoudre_sql());
-- A11 : aucun contrôle, preuve.fermeture client ignorée
select pg_temp.signal('2030-11-01');
select pg_temp.essai(:'MGR','A11 aucun contrôle : refus (preuve.fermeture client ignorée)','ERR 55000', pg_temp.resoudre_sql());
-- A12 : 12 jours, un manque non justifié au 3e jour du plus ancien, soldé après coup : série de 12
select pg_temp.signal('2030-12-01'); select pg_temp.serie('2030-12-01', 12, '{3}');
select pg_temp.jour('2030-12-03','avec_ecart',true,-10,10);
select pg_temp.essai(:'MGR','A12 12 jours dont un manque soldé : fermeture, série 12','OK', pg_temp.resoudre_sql());
insert into res select 'A12b série lue = 12','12',
  (historique_transitions->0->'verification'->>'serie_conformes') from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- ── D : autres domaines refusés avec motif lisible ───────────────────────
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions)
values ('nexus-station-test','caisse','caisse:quart:RQS1A-d','ecart_caisse_recurrent','exposition','B','{"fermeture":{"ok":true}}','surveille','[]');
select pg_temp.essai(:'MGR','D1 domaine caisse refusé','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d'),'resoudre','tentative')$q$);
insert into res select 'D1b signal caisse inchangé (surveille, aucune transition)','surveille/0',
  statut||'/'||jsonb_array_length(historique_transitions) from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d';
insert into res select 'D1c message lisible (nomme le domaine, dit que le signal reste à surveiller)','true',
  (m like '%caisse%' and m like '%reste à surveiller%')::text
  from (select pg_temp.message(:'MGR', $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQS1A-d'),'resoudre','tentative')$q$) as m) x;

-- ── R : droits, site, arguments ──────────────────────────────────────────
select pg_temp.signal('2031-01-01'); select pg_temp.serie('2031-01-01', 10);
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

-- ── G : comptes vito-sainte-marie (manager et gérant) ────────────────────
select pg_temp.essai(:'MGR_VITO','G1 manager vito sur un signal nexus : introuvable','ERR 42501', pg_temp.resoudre_sql());
select pg_temp.essai(:'GER_VITO','G2 gérant vito sur un signal nexus : introuvable','ERR 42501', pg_temp.resoudre_sql());
select pg_temp.essai(:'GER_VITO','G3 gérant vito sur son signal FDJ sans contrôle : refus','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where site_id='vito-sainte-marie' and cle_signal='fdj:quart:1'),'resoudre','x')$q$);
insert into res select 'G4 signaux nexus et vito inchangés après G1–G3','surveille/surveille',
  (select statut from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1')||'/'||
  (select statut from nexus_risk_signals where site_id='vito-sainte-marie' and cle_signal='fdj:quart:1');

-- ── P : réapparition après résolution ────────────────────────────────────
select pg_temp.signal('2031-03-01'); select pg_temp.serie('2031-03-01', 10);
select pg_temp.essai(:'MGR','P1 fermeture initiale','OK', pg_temp.resoudre_sql('Première fermeture'));
select pg_temp.essai(:'MGR','P2 réobservation de la cause : le signal est rouvert','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"fdj","type_signal":"ecart_caisse_fdj_recurrent","cle_signal":"fdj:quart:1","niveau":"exposition","niveau_confiance":"B","cause_presente":true,"preuve":{"a":2}}]'::jsonb)$q$);
insert into res select 'P3 rouvert, une seule ligne, récidive comptée, historique conservé (fermeture + réapparition)','1/surveille/1/true/true',
  count(*)||'/'||max(statut)||'/'||max(recidive_count)||'/'||
  bool_or(historique_transitions @> '[{"action":"resoudre"}]'::jsonb)::text||'/'||
  bool_or(historique_transitions @> '[{"reapparition":true}]'::jsonb)::text
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
select pg_temp.essai(:'MGR','P4 seconde fermeture possible après réouverture (série toujours de 10)','OK', pg_temp.resoudre_sql('Seconde fermeture'));
insert into res select 'P5 deux fermetures tracées, un seul signal, récidive 1','2/1/1',
  (select count(*) from jsonb_array_elements(historique_transitions) e where e->>'action'='resoudre')||'/'||recidive_count||'/'||
  (select count(*) from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1')
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- ── C : les cinq actions de RQ-C1 survivent à S1-a (statut_risque, champs d'action, refus sur résolu) ──
select pg_temp.signal('2031-04-01'); select pg_temp.serie('2031-04-01', 10);
create or replace function pg_temp.act_sql(p_action text) returns text language sql as $f$
  select format($q$select risque_traiter((select id from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1'),%L,'Geste de recette')$q$, p_action) $f$;
create or replace function pg_temp.etat() returns text language sql as $f$
  select statut||'/'||coalesce(statut_risque,'null')||'/'||(regularisation_ponctuelle_le is not null)||'/'||(action_declaree_le is not null)
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1' $f$;
select pg_temp.essai(:'MGR','C1 prendre_en_charge','OK', pg_temp.act_sql('prendre_en_charge'));
insert into res select 'C1b statut_risque en_traitement','surveille/en_traitement/false/false', pg_temp.etat();
select pg_temp.essai(:'MGR','C2 surveiller','OK', pg_temp.act_sql('surveiller'));
insert into res select 'C2b statut_risque sous_surveillance','surveille/sous_surveillance/false/false', pg_temp.etat();
select pg_temp.essai(:'MGR','C3 declarer_action_ponctuelle','OK', pg_temp.act_sql('declarer_action_ponctuelle'));
insert into res select 'C3b date de régularisation ponctuelle posée, statut_risque conservé','surveille/sous_surveillance/true/true', pg_temp.etat();
select pg_temp.essai(:'MGR','C4 declarer_action_de_fond','OK', pg_temp.act_sql('declarer_action_de_fond'));
insert into res select 'C4b sous_surveillance, action déclarée','surveille/sous_surveillance/true/true', pg_temp.etat();
select pg_temp.essai(:'MGR','C5 action inconnue','ERR 22023', pg_temp.act_sql('inventer'));
select pg_temp.essai(:'MGR','C6 resoudre : série de 10 prouvée par le serveur','OK', pg_temp.act_sql('resoudre'));
insert into res select 'C6b après fermeture : statut resolu ET statut_risque resolu','resolu/resolu/true/true', pg_temp.etat();
select pg_temp.essai(:'MGR','C7 prendre_en_charge sur résolu : refus','ERR 22023', pg_temp.act_sql('prendre_en_charge'));
select pg_temp.essai(:'MGR','C8 surveiller sur résolu : refus','ERR 22023', pg_temp.act_sql('surveiller'));
select pg_temp.essai(:'MGR','C9 declarer_action_ponctuelle sur résolu : refus','ERR 22023', pg_temp.act_sql('declarer_action_ponctuelle'));
select pg_temp.essai(:'MGR','C10 declarer_action_de_fond sur résolu : refus','ERR 22023', pg_temp.act_sql('declarer_action_de_fond'));
insert into res select 'C11 les refus ne changent rien','resolu/resolu/true/true', pg_temp.etat();
insert into res select 'C12 historique : 5 gestes tracés avec statut_risque','5/true',
  (select count(*) from jsonb_array_elements(historique_transitions) e where e ? 'statut_risque')||'/'||
  (historique_transitions @> '[{"action":"resoudre","statut_risque":"resolu"}]'::jsonb)::text
  from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';

-- Les résultats sortent par une exception : après un rollback un select final ne renverrait rien.
do $$ declare t text; begin
  select string_agg(cas||' | attendu='||attendu||' | obtenu='||obtenu||' | '||
    case when attendu=obtenu then 'PASS' else 'FAIL' end, E'\n' order by cas) into t from res;
  raise exception E'RQS1A\n%', t;
end $$;
rollback;

-- Limite assumée : un script ne lance pas deux sessions simultanées. A2d/A2e prouvent le refus
-- de la seconde résolution et l'absence de double fermeture ; la sérialisation elle-même repose sur
-- `select ... for update` suivi du contrôle du statut après verrou, lu dans la migration.
-- Le seuil client (`SEUIL_CONFORMES_CONSECUTIFS`) et le seuil serveur sont liés par un test d'identité
-- (test_risques_rq_s1a_fermeture.js), pas par ce script.
