-- RQ-C1 — preuves C1–C14 des états de risque et du traitement, NEXUS TEST UNIQUEMENT.
-- Une seule transaction annulée en fin de script. Variables psql : MGR (manager nexus-station-test),
-- CAISSIER (caissier nexus-station-test), MGR_VITO (manager vito-sainte-marie).
-- Attendu : toutes les lignes PASS. Ne jamais lancer sur Production.
\set ON_ERROR_STOP off
begin;
create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated;
create or replace function pg_temp.essai(p_uid text, p_cas text, p_attendu text, p_sql text) returns void language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql; v := 'OK';
  exception when others then v := 'ERR ' || sqlstate; end;
  reset role;
  insert into res values (p_cas, p_attendu, v);
end $f$;

-- C1 : un employé ne peut rien
select pg_temp.essai(:'CAISSIER','C1 caissier prend en charge','ERR 42501',
 $q$select risque_traiter(gen_random_uuid(),'prendre_en_charge','x')$q$);
-- Création : état d'observation, statut_risque et mesure_absente -> non_evalue
select pg_temp.essai(:'MGR','C2 manager enregistre cause présente','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQC1-a","niveau":"exposition","niveau_confiance":"B","preuve":{"fermeture":{"ferme":true}}},
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQC1-b","niveau":"signal_faible","etat_observation":"mesure_absente"},
 {"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQC1-c","niveau":"signal_faible","etat_observation":"inconnu"}]'::jsonb)$q$);
insert into res select 'C2b a: actif / cause_presente / date posée','actif/cause_presente/true',
 statut_risque||'/'||etat_observation||'/'||(observation_le is not null)::text from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';
insert into res select 'C2c b: mesure absente -> non_evalue','non_evalue/mesure_absente',
 statut_risque||'/'||etat_observation from nexus_risk_signals where cle_signal='caisse:quart:RQC1-b';
insert into res select 'C2d c: état inconnu rejeté, rien écrit','0',count(*)::text from nexus_risk_signals where cle_signal='caisse:quart:RQC1-c';

-- Trois gestes
select pg_temp.essai(:'MGR','C3 prendre en charge','OK',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'prendre_en_charge','Vu avec la caissière')$q$);
insert into res select 'C3b statut en_traitement','en_traitement', statut_risque from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';
select pg_temp.essai(:'MGR','C4 sous surveillance','OK',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'surveiller','Suivi 2 semaines')$q$);
select pg_temp.essai(:'MGR','C5 action ponctuelle déclarée','OK',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'declarer_action_ponctuelle','Écart régularisé')$q$);
insert into res select 'C5b ponctuelle : daté, statut sous_surveillance, non résolu','true/sous_surveillance/surveille',
 (regularisation_ponctuelle_le is not null and action_declaree_le is not null)::text||'/'||statut_risque||'/'||statut
 from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';
select pg_temp.essai(:'MGR','C6 action inconnue','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'supprimer','x')$q$);
select pg_temp.essai(:'MGR','C7 geste sans motif','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'surveiller',' ')$q$);

-- Résolution : depuis RQ-S1a, le serveur ne résout que le domaine fdj, sur la foi des contrôles FDJ
-- (preuve : rq_s1a_fermeture_fdj.sql). Un signal caisse est refusé quoi que dise preuve.fermeture ;
-- niveau/mesure intacts.
create temp table avant as select * from nexus_risk_signals where cle_signal='caisse:quart:RQC1-b';
select pg_temp.essai(:'MGR','C8 résoudre sans fermeture prouvée','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-b'),'resoudre','Je veux fermer')$q$);
insert into res select 'C8b refus : rien n a bougé','true',
 (a.statut=n.statut and a.niveau=n.niveau and a.historique_transitions=n.historique_transitions)::text
 from avant a join nexus_risk_signals n on n.id=a.id;
select pg_temp.essai(:'MGR','C9 résoudre malgré preuve.fermeture.ferme (navigateur ignoré)','ERR 55000',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'resoudre','10 audits conformes')$q$);
-- Mise en place du cas « déjà résolu » (la fermeture serveur d'un signal FDJ est prouvée par rq_s1a_fermeture_fdj.sql)
update nexus_risk_signals set statut='resolu', statut_risque='resolu', resolu_le=now(), resolu_note='mise en place recette'
 where cle_signal='caisse:quart:RQC1-a';
insert into res select 'C9b résolu (mise en place), niveau intact','resolu/exposition',
 statut||'/'||niveau from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';
select pg_temp.essai(:'MGR','C10 geste sur un résolu refusé','ERR 22023',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'surveiller','x')$q$);

-- Résolu reste résolu quand la cause est normale (pas de réouverture, pas de recalcul)
select pg_temp.essai(:'MGR','C11 observation normale sur un résolu','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQC1-a","niveau":"anomalie","etat_observation":"normale_observee"}]'::jsonb)$q$);
insert into res select 'C11b reste résolu, niveau inchangé, état noté','resolu/exposition/normale_observee/0',
 statut||'/'||niveau||'/'||etat_observation||'/'||recidive_count from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';

-- Récidive : cause à nouveau présente
select pg_temp.essai(:'MGR','C12 réapparition après résolution','OK',
 $q$select risque_enregistrer_observations('nexus-station-test','[{"domaine":"caisse","type_signal":"ecart_caisse_recurrent","cle_signal":"caisse:quart:RQC1-a","niveau":"exposition","niveau_confiance":"B"}]'::jsonb)$q$);
insert into res select 'C12b récidive comptée, une seule ligne, rouvert, lien daté','1/1/surveille/actif/true/true',
 (select count(*) from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a')||'/'||recidive_count||'/'||statut||'/'||statut_risque||'/'||
 (derniere_recidive_le is not null)::text||'/'||
 (exists (select 1 from jsonb_array_elements(historique_transitions) h where h->>'reapparition'='true' and h->>'delai_jours' is not null))::text
 from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a';

-- Cloisonnement
select pg_temp.essai(:'MGR_VITO','C13 manager d une autre station','ERR 42501',
 $q$select risque_traiter((select id from nexus_risk_signals where cle_signal='caisse:quart:RQC1-a'),'surveiller','x')$q$);

select cas, attendu, obtenu, case when attendu=obtenu then 'PASS' else 'FAIL' end verdict from res order by 1;
rollback;
