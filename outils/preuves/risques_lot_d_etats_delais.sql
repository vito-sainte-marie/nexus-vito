-- Brief v4 lot D — preuve de la règle des quatre états et des délais « sans mesure récente »,
-- NEXUS TEST UNIQUEMENT. Une seule transaction annulée en fin de script (rien ne subsiste).
--   psql "$URL_TEST" -X -q -f outils/preuves/risques_lot_d_etats_delais.sql
-- Attendu : toutes les lignes PASS. Ne jamais lancer sur Production.
\set ON_ERROR_STOP off
begin;
select set_config('lotd.mgr', (select id::text from employees where site_id = 'nexus-station-test' and role = 'manager' order by id limit 1), true);
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;

create or replace function pg_temp.obs(p_domaine text, p_cle text, p_etat text, p_preuve text default '{}') returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('lotd.mgr'), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform risque_enregistrer_observations('nexus-station-test', jsonb_build_array(jsonb_build_object(
      'domaine', p_domaine,
      'type_signal', case p_domaine when 'caisse' then 'ecart_caisse_recurrent' when 'fdj' then 'ecart_caisse_fdj_recurrent'
        when 'inventaire' then 'alerte_inventaire_recurrente' when 'marge' then 'ecart_marge_categorie' else 'autonomie_stock_carburant' end,
      'cle_signal', p_cle, 'niveau', 'exposition', 'niveau_confiance', 'B', 'etat_observation', p_etat,
      'preuve', p_preuve::jsonb)));
    v := 'OK';
  exception when others then v := 'ERR ' || sqlstate || ' ' || sqlerrm; end;
  reset role;
  return v;
end $f$;

-- Passer au lendemain : décale d'un jour la dernière mesure du signal (rôle propriétaire).
create or replace function pg_temp.lendemain(p_cle text, p_jours int default 1) returns void language sql as $f$
  update nexus_risk_signals set
    derniere_mesure_conforme_jour = derniere_mesure_conforme_jour - p_jours,
    derniere_mesure_le = derniere_mesure_le - make_interval(days => p_jours)
  where site_id = 'nexus-station-test' and cle_signal = p_cle
$f$;
create or replace function pg_temp.etat(p_cle text) returns text language sql as $f$
  select statut||'/'||statut_risque||'/'||mesures_conformes_consecutives||'/'||coalesce(resolution_mode, '-')
  from nexus_risk_signals where site_id = 'nexus-station-test' and cle_signal = p_cle
$f$;
-- Vieillit la dernière mesure de p_jours jours, puis déclenche un cycle sur un autre signal.
create or replace function pg_temp.vieillir(p_cle text, p_jours int) returns void language sql as $f$
  update nexus_risk_signals set
    derniere_mesure_le = now() - make_interval(days => p_jours), derniere_detection_le = now() - make_interval(days => p_jours)
  where site_id = 'nexus-station-test' and cle_signal = p_cle
$f$;
create or replace function pg_temp.cycle() returns text language sql as $f$
  select pg_temp.obs('carburant', 'carburant:autonomie:LOTD-cycle', 'cause_presente')
$f$;

-- ── D1 : les quatre états sur un domaine à deux mesures (marge) ──────────
select pg_temp.obs('marge','marge:categorie:LOTD-m','cause_presente');
insert into res select 'D1a cause observée : actif, compteur 0', 'surveille/actif/0/-', pg_temp.etat('marge:categorie:LOTD-m');
select pg_temp.obs('marge','marge:categorie:LOTD-m','normale_observee');
insert into res select 'D1b une mesure sous le seuil : à vérifier (sous_surveillance), pas résolu', 'surveille/sous_surveillance/1/-', pg_temp.etat('marge:categorie:LOTD-m');
select pg_temp.obs('marge','marge:categorie:LOTD-m','normale_observee');
insert into res select 'D1c même jour : une seule mesure (dates distinctes exigées)', 'surveille/sous_surveillance/1/-', pg_temp.etat('marge:categorie:LOTD-m');
select pg_temp.lendemain('marge:categorie:LOTD-m');
select pg_temp.obs('marge','marge:categorie:LOTD-m','normale_observee');
insert into res select 'D1d deux mesures de dates distinctes : résolu par mesure', 'resolu/resolu/2/mesure', pg_temp.etat('marge:categorie:LOTD-m');
insert into res select 'D1e trace ajoutée : résolu par mesure', 'mesure/resolu', (select (h->>'resolution')||'/'||(h->>'statut_risque') from nexus_risk_signals s, jsonb_array_elements(s.historique_transitions) h where s.cle_signal='marge:categorie:LOTD-m' and h->>'resolution' is not null limit 1);

-- ── D2 : une cause observée remet le compteur à zéro ─────────────────────
select pg_temp.obs('marge','marge:categorie:LOTD-r','cause_presente');
select pg_temp.obs('marge','marge:categorie:LOTD-r','normale_observee');
select pg_temp.lendemain('marge:categorie:LOTD-r');
select pg_temp.obs('marge','marge:categorie:LOTD-r','cause_presente');
insert into res select 'D2a cause entre deux mesures : compteur remis à 0, actif', 'surveille/actif/0/-', pg_temp.etat('marge:categorie:LOTD-r');
select pg_temp.lendemain('marge:categorie:LOTD-r');
select pg_temp.obs('marge','marge:categorie:LOTD-r','normale_observee');
insert into res select 'D2b une seule mesure après la cause : pas résolu', 'surveille/sous_surveillance/1/-', pg_temp.etat('marge:categorie:LOTD-r');

-- ── D3 : caisse = dix mesures de dates distinctes ────────────────────────
select pg_temp.obs('caisse','caisse:quart:LOTD-c','cause_presente');
do $d$ declare i int; begin for i in 1..9 loop
  perform pg_temp.obs('caisse','caisse:quart:LOTD-c','normale_observee');
  perform pg_temp.lendemain('caisse:quart:LOTD-c');
end loop; end $d$;
insert into res select 'D3a caisse : 9 mesures, pas résolu', 'surveille/sous_surveillance/9/-', pg_temp.etat('caisse:quart:LOTD-c');
select pg_temp.obs('caisse','caisse:quart:LOTD-c','normale_observee');
insert into res select 'D3b caisse : 10 mesures, résolu par mesure', 'resolu/resolu/10/mesure', pg_temp.etat('caisse:quart:LOTD-c');
insert into res select 'D3c seuil caisse = FDJ = 10, autres = 2', '10/10/2/2/2', (select risque_seuil_mesures_consecutives('caisse')||'/'||risque_seuil_mesures_consecutives('fdj')||'/'||risque_seuil_mesures_consecutives('marge')||'/'||risque_seuil_mesures_consecutives('inventaire')||'/'||risque_seuil_mesures_consecutives('carburant'));

-- ── D4 : l'absence de mesure n'est jamais résolutive ─────────────────────
select pg_temp.obs('marge','marge:categorie:LOTD-a','cause_presente');
select pg_temp.obs('marge','marge:categorie:LOTD-a','normale_observee');
select pg_temp.lendemain('marge:categorie:LOTD-a');
select pg_temp.obs('marge','marge:categorie:LOTD-a','mesure_absente');
select pg_temp.obs('marge','marge:categorie:LOTD-a','mesure_absente');
insert into res select 'D4a absence de mesure : compteur et statut inchangés', 'surveille/sous_surveillance/1/-', pg_temp.etat('marge:categorie:LOTD-a');
select pg_temp.obs('marge','marge:categorie:LOTD-a','donnees_insuffisantes');
insert into res select 'D4b données insuffisantes : jamais résolutif', 'surveille/sous_surveillance/1/-', pg_temp.etat('marge:categorie:LOTD-a');

-- ── D5 : délais « sans mesure récente » ──────────────────────────────────
select pg_temp.obs('carburant','carburant:autonomie:LOTD-k1','cause_presente');
select pg_temp.obs('carburant','carburant:autonomie:LOTD-k2','cause_presente');
select pg_temp.obs('caisse','caisse:quart:LOTD-k3','cause_presente');
select pg_temp.obs('fdj','fdj:quart:LOTD-k4','cause_presente');
select pg_temp.vieillir('carburant:autonomie:LOTD-k1', 2);
select pg_temp.vieillir('carburant:autonomie:LOTD-k2', 4);
select pg_temp.vieillir('caisse:quart:LOTD-k3', 4);
select pg_temp.vieillir('fdj:quart:LOTD-k4', 4);
select pg_temp.cycle();
insert into res select 'D5a carburant, 2 jours : toujours actif', 'actif', (select statut_risque from nexus_risk_signals where cle_signal='carburant:autonomie:LOTD-k1');
insert into res select 'D5b carburant, 4 jours : sans mesure récente', 'non_evalue', (select statut_risque from nexus_risk_signals where cle_signal='carburant:autonomie:LOTD-k2');
insert into res select 'D5c caisse, 4 jours : sans mesure récente', 'non_evalue', (select statut_risque from nexus_risk_signals where cle_signal='caisse:quart:LOTD-k3');
insert into res select 'D5d FDJ, 4 jours : sans mesure récente', 'non_evalue', (select statut_risque from nexus_risk_signals where cle_signal='fdj:quart:LOTD-k4');
insert into res select 'D5e sans mesure récente : niveau et compteur conservés, trace ajoutée', 'exposition/0/true',
  (select niveau||'/'||mesures_conformes_consecutives||'/'||(historique_transitions->-1->>'action' = 'sans_mesure_recente')::text from nexus_risk_signals where cle_signal='carburant:autonomie:LOTD-k2');

-- marge : 45 jours après la fin de la dernière période mesurée
select pg_temp.obs('marge','marge:categorie:LOTD-p1','cause_presente', format('{"periode_fin":"%s"}', (current_date - 40)));
select pg_temp.obs('marge','marge:categorie:LOTD-p2','cause_presente', format('{"periode_fin":"%s"}', (current_date - 50)));
select pg_temp.cycle();
insert into res select 'D5f marge, période finie il y a 40 jours : actif', 'actif', (select statut_risque from nexus_risk_signals where cle_signal='marge:categorie:LOTD-p1');
select pg_temp.obs('carburant','carburant:autonomie:LOTD-cycle2','cause_presente');
insert into res select 'D5g marge, période finie il y a 50 jours : sans mesure récente', 'non_evalue', (select statut_risque from nexus_risk_signals where cle_signal='marge:categorie:LOTD-p2');

-- inventaire : 2 x le délai du produit, minimum 3 jours
insert into res select 'D5h délais inventaire 0/7/21 -> 3/14/42', '3/14/42/14',
  risque_delai_sans_mesure_jours('inventaire','{"delai_max_jours_sans_controle":0}')||'/'||
  risque_delai_sans_mesure_jours('inventaire','{"delai_max_jours_sans_controle":7}')||'/'||
  risque_delai_sans_mesure_jours('inventaire','{"delai_max_jours_sans_controle":21}')||'/'||
  risque_delai_sans_mesure_jours('inventaire','{}');
insert into res select 'D5i équipe : aucun délai', 'true', (risque_delai_sans_mesure_jours('equipe', '{}') is null)::text;
select pg_temp.obs('inventaire','inventaire:produit:LOTD-i1','cause_presente','{"delai_max_jours_sans_controle":21}');
select pg_temp.obs('inventaire','inventaire:produit:LOTD-i2','cause_presente','{"delai_max_jours_sans_controle":21}');
select pg_temp.obs('inventaire','inventaire:produit:LOTD-i3','cause_presente','{"delai_max_jours_sans_controle":0}');
select pg_temp.vieillir('inventaire:produit:LOTD-i1', 40);
select pg_temp.vieillir('inventaire:produit:LOTD-i2', 44);
select pg_temp.vieillir('inventaire:produit:LOTD-i3', 4);
select pg_temp.cycle();
insert into res select 'D5j inventaire faible rotation, 40 j : actif ; 44 j : sans mesure ; critique 4 j : sans mesure', 'actif/non_evalue/non_evalue',
  (select string_agg(statut_risque, '/' order by cle_signal) from nexus_risk_signals where cle_signal in ('inventaire:produit:LOTD-i1','inventaire:produit:LOTD-i2','inventaire:produit:LOTD-i3'));

-- retour d'une mesure sur un signal « sans mesure récente »
select pg_temp.obs('carburant','carburant:autonomie:LOTD-k2','normale_observee');
insert into res select 'D5k la mesure revient : plus « sans mesure récente », à vérifier', 'sous_surveillance', (select statut_risque from nexus_risk_signals where cle_signal='carburant:autonomie:LOTD-k2');

-- ── D6 : résolution manuelle : FDJ seulement, tracée « décision du manager » ─
select pg_temp.obs('marge','marge:categorie:LOTD-h','cause_presente');
create or replace function pg_temp.refus(p_sql text) returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('lotd.mgr'), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql; v := 'OK';
  exception when others then v := 'ERR ' || sqlstate || ' ' || (sqlerrm like '%décision du manager%' or sqlstate = '42501')::text; end;
  reset role;
  return v;
end $f$;
insert into res select 'D6a résolution manuelle refusée hors FDJ (55000, « décision du manager »)', 'ERR 55000 true',
  pg_temp.refus($q$select risque_traiter((select id from nexus_risk_signals where cle_signal='marge:categorie:LOTD-h'),'resoudre','Je décide')$q$);
select pg_temp.refus($q$select risque_traiter((select id from nexus_risk_signals where cle_signal='marge:categorie:LOTD-h'),'prendre_en_charge','Action déclarée')$q$);
insert into res select 'D6b une déclaration d''action n''est jamais résolutive', 'surveille/en_traitement/0/-', pg_temp.etat('marge:categorie:LOTD-h');
-- à vérifier : une mesure favorable ne fait pas disparaître le traitement
select pg_temp.lendemain('marge:categorie:LOTD-h', 0);
select pg_temp.obs('marge','marge:categorie:LOTD-h','normale_observee');
insert into res select 'D6c action déclarée puis une mesure : reste à vérifier (en_traitement), non résolu', 'surveille/en_traitement/1/-', pg_temp.etat('marge:categorie:LOTD-h');

-- FDJ : série de 10 contrôles conformes (comme RQ-S1a) pour la résolution manuelle et par mesure
create or replace function pg_temp.fdj_jour(p_jour date) returns void language plpgsql as $f$
declare v_shift uuid;
begin
  insert into fdj_shifts (site,date,quart,employee_id,statut) values ('nexus-station-test',p_jour,'1',current_setting('lotd.mgr')::uuid,'valide') returning id into v_shift;
  insert into fdj_cash_controls (site,shift_id,caisse_attendue,caisse_reelle,ecart,statut,resultat_controle,valide_par,valide_le)
  values ('nexus-station-test',v_shift,100,100,0,'valide_avec_ecart','conforme',current_setting('lotd.mgr')::uuid,now());
end $f$;
delete from nexus_risk_signals where site_id='nexus-station-test' and cle_signal='fdj:quart:1';
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions,premiere_detection_le,statut_risque)
  values ('nexus-station-test','fdj','fdj:quart:1','ecart_caisse_fdj_recurrent','exposition','B','{}','surveille','[]','2030-01-01','actif');
do $d$ declare i int; begin for i in 0..9 loop perform pg_temp.fdj_jour(date '2030-01-01' + i); end loop; end $d$;
select pg_temp.refus($q$select risque_traiter((select id from nexus_risk_signals where cle_signal='fdj:quart:1'),'resoudre','Contrôles clos')$q$);
insert into res select 'D6d FDJ : résolution manuelle conservée, tracée décision du manager (distincte de « par mesure »)', 'resolu/decision_manager/decision_manager',
  (select statut||'/'||resolution_mode||'/'||(historique_transitions->-1->>'resolution') from nexus_risk_signals where cle_signal='fdj:quart:1');

-- FDJ par mesure : 9 mesures déjà acquises, la dixième résout si aucun écart n'est ouvert
insert into nexus_risk_signals (site_id,domaine,cle_signal,type_signal,niveau,niveau_confiance,preuve,statut,historique_transitions,premiere_detection_le,statut_risque,
    mesures_conformes_consecutives,derniere_mesure_conforme_jour,derniere_mesure_le)
  values ('nexus-station-test','fdj','fdj:quart:1','ecart_caisse_fdj_recurrent','exposition','B','{}','surveille','[]','2030-01-01','sous_surveillance',9,current_date-1,now()-interval '1 day')
  on conflict (site_id, cle_signal) do update set statut='surveille', statut_risque='sous_surveillance', resolu_le=null, resolution_mode=null,
    mesures_conformes_consecutives=9, derniere_mesure_conforme_jour=current_date-1, derniere_mesure_le=now()-interval '1 day';
select pg_temp.obs('fdj','fdj:quart:1','normale_observee');
insert into res select 'D6e FDJ : dixième mesure et aucun écart ouvert : résolu par mesure', 'resolu/resolu/10/mesure', pg_temp.etat('fdj:quart:1');

-- Droits : aucune fonction d'aide n'est appelable par un compte connecté (isolation multisite)
insert into res select 'D7 anon et authenticated sans EXECUTE sur les fonctions d''aide, anon sans EXECUTE sur les fonctions du lot', 'false/false/false/false/false/false/false/false/false',
  has_function_privilege('anon','public.risque_enregistrer_observations(text,jsonb)','execute')::text||'/'||
  has_function_privilege('anon','public.risque_traiter(uuid,text,text)','execute')::text||'/'||
  has_function_privilege('authenticated','public.risque_delai_sans_mesure_jours(text,jsonb)','execute')::text||'/'||
  has_function_privilege('authenticated','public.risque_fdj_ecarts_ouverts(text,text,date)','execute')::text||'/'||
  has_function_privilege('authenticated','public.risque_jour_station(text,timestamptz)','execute')::text||'/'||
  has_function_privilege('authenticated','public.risque_seuil_mesures_consecutives(text)','execute')::text||'/'||
  has_function_privilege('anon','public.risque_fdj_ecarts_ouverts(text,text,date)','execute')::text||'/'||
  has_function_privilege('anon','public.risque_jour_station(text,timestamptz)','execute')::text||'/'||
  has_function_privilege('anon','public.risque_delai_sans_mesure_jours(text,jsonb)','execute')::text;
-- Un compte connecté ne peut pas les appeler (même site ou non) : refus 42501
insert into res select 'D7b un compte connecté appelant risque_fdj_ecarts_ouverts : refus 42501', 'ERR 42501 true', pg_temp.refus($q$select risque_fdj_ecarts_ouverts('nexus-station-test','1','2030-01-01')$q$);

select cas, attendu, obtenu, case when attendu=obtenu then 'PASS' else 'FAIL' end verdict from res order by 1;
rollback;
