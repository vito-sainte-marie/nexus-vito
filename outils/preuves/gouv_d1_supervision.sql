-- GOUV-D1 — preuve du socle de supervision managériale, À JOUER SUR NEXUS TEST UNIQUEMENT.
-- Une seule transaction, annulée en fin de script (rollback) : rien ne subsiste.
-- Les comptes de recette sont lus dans `employees` de Test (aucun secret) ; la ligne Z0
-- échoue si l'un d'eux manque. Sans meta-commande psql : le script passe aussi par un
-- exécuteur SQL.
--   psql "$URL_TEST" -X -q -f outils/preuves/gouv_d1_supervision.sql
-- Attendu : toutes les lignes PASS. Ne jamais lancer sur Production.

begin;

create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated, anon;
create temp table u(n text, uid text);
grant all on u to authenticated, anon;
create temp table k(n text, v text);
grant all on k to authenticated, anon;

-- Sur Test, les comptes gérant/manager de vito-sainte-marie et site-fantome-test sont inactifs :
-- on les réactive DANS la transaction (annulée en fin de script).
update employees set actif = true
 where (site_id, role) in (('vito-sainte-marie','gerant'),('vito-sainte-marie','manager'),('site-fantome-test','gerant'));

insert into u
select 'mv', min(id::text) from employees where role = 'manager' and site_id = 'vito-sainte-marie' and actif
union all select 'gv', min(id::text) from employees where role = 'gerant' and site_id = 'vito-sainte-marie' and actif
union all select 'mt', min(id::text) from employees where role = 'manager' and site_id = 'nexus-station-test' and actif
union all select 'ct', min(id::text) from employees where role = 'caissier' and site_id = 'nexus-station-test' and actif
union all select 'gf', min(id::text) from employees where role = 'gerant' and site_id = 'site-fantome-test' and actif;

create or replace function pg_temp.uid(p text) returns text language sql as $f$ select uid from u where n = p $f$;

-- exécute p_sql sous un rôle (owner = sans changement de rôle) avec les claims d'un compte
create or replace function pg_temp.ap(p_uid text, p_role text, p_sql text) returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims',
    case when p_uid is null then json_build_object('role', p_role)::text
         else json_build_object('sub', p_uid, 'role', p_role)::text end, true);
  if p_role <> 'owner' then execute 'set local role ' || p_role; end if;
  execute p_sql into v;
  reset role;
  return coalesce(v, 'OK');
exception when others then
  reset role;
  return 'ERR ' || sqlstate;
end $f$;

-- appel de supervision_enregistrer (réservée aux moteurs : rôle propriétaire)
create or replace function pg_temp.enr(p_u text, p_geste text, p_cle text, p_mes jsonb, p_et jsonb, p_just text, p_ref text)
returns text language sql as $f$
  select pg_temp.ap(pg_temp.uid(p_u), 'owner', format(
    'select public.supervision_enregistrer(%L,%L,%L,%L::jsonb,%L::jsonb,null,null,%L)::text',
    p_geste, p_cle, p_ref, p_mes, p_et, p_just)) $f$;

create or replace function pg_temp.sto(p_n text, p_v text) returns text language sql as
$f$ with i as (insert into k values (p_n, p_v) returning 1) select p_v $f$;
create or replace function pg_temp.did(p_n text) returns text language sql as
$f$ select v::jsonb ->> 'decision_id' from k where n = p_n $f$;
create or replace function pg_temp.rm(p_n text) returns text language sql as
$f$ select coalesce(v::jsonb ->> 'remontee', v) from k where n = p_n $f$;
create or replace function pg_temp.dl(p_n text) returns text language sql as
$f$ select coalesce(round(extract(epoch from (d.echeance_le - now())) / 3600)::int::text, 'null')
      from supervision_decisions d where d.id = pg_temp.did(p_n)::uuid $f$;
create or replace function pg_temp.rep(p_u text, p_n text, p_type text, p_texte text) returns text language sql as
$f$ select pg_temp.ap(pg_temp.uid(p_u), 'authenticated',
      format('select public.supervision_repondre(%L::uuid,%L,%L)::text', pg_temp.did(p_n), p_type, p_texte)) $f$;
create or replace function pg_temp.nb(p_u text, p_sql text) returns text language sql as
$f$ select pg_temp.ap(pg_temp.uid(p_u), 'authenticated', p_sql) $f$;

-- Z0 : comptes de recette
insert into res select 'Z0 comptes de recette', '5', count(*)::text from u where uid is not null;

-- A : référentiel initial sur la station vito
insert into res select 'A1 gestes v1', '32', count(*)::text from delegation_gestes where site_id = 'vito-sainte-marie' and version = 1;
insert into res select 'A2 critères v1', '29', count(*)::text from delegation_criteres where site_id = 'vito-sainte-marie' and version = 1;
insert into res select 'A3 bornes', '26', count(*)::text from delegation_bornes;
insert into res select 'A4 bornes ouvertes d''emblée', '0', count(*)::text from delegation_bornes where borne_min is not null or borne_max is not null;
insert into res select 'A5 délais v1', '24/72/1', delai_prioritaire_h || '/' || delai_courant_h || '/' || jour_synthese
  from supervision_delais where site_id = 'vito-sainte-marie' and version = 1;
insert into res select 'A6 RLS forcée sur les 9 tables', '9', count(*)::text from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relname in ('delegation_versions','delegation_gestes','delegation_criteres',
  'delegation_bornes','supervision_delais','supervision_references_autorisees','supervision_decisions','supervision_rappels','supervision_reponses')
  and c.relrowsecurity and c.relforcerowsecurity;

-- B : droits d'exécution et d'accès
insert into res select 'B1 anon n''exécute pas enregistrer', 'ERR 42501',
  pg_temp.ap(null, 'anon', 'select public.supervision_enregistrer(''verify.audit_sans_ecart'',''b1'',null,null,null,null,null,null)::text');
insert into res select 'B2 authenticated n''exécute pas enregistrer', 'ERR 42501',
  pg_temp.nb('mv', 'select public.supervision_enregistrer(''verify.audit_sans_ecart'',''b2'',null,null,null,null,null,null)::text');
insert into res select 'B3 authenticated sans lecture directe du journal', 'ERR 42501',
  pg_temp.nb('gv', 'select count(*)::text from public.supervision_decisions');
insert into res select 'B4 anon sans lecture directe du journal', 'ERR 42501',
  pg_temp.ap(null, 'anon', 'select count(*)::text from public.supervision_decisions');
insert into res select 'B5 anon n''exécute pas lire', 'ERR 42501',
  pg_temp.ap(null, 'anon', 'select public.supervision_lire()::text');
insert into res select 'B6 référentiel initial fermé à authenticated', 'ERR 42501',
  pg_temp.nb('gv', 'select public.supervision_referentiel_initial(''vito-sainte-marie'')::text');

-- E : enregistrement
select pg_temp.sto('e1', pg_temp.enr('mv', 'verify.audit_sans_ecart', 'e1', null, null, null, null));
insert into res select 'E1 historique sans justification', 'historique', pg_temp.rm('e1');
insert into res select 'E1b historique sans échéance', 'null', pg_temp.dl('e1');
insert into res select 'E2 justification obligatoire', 'ERR 22023',
  pg_temp.enr('mv', 'inventaire.justifier_ecart', 'e2', null, null, null, null);
select pg_temp.sto('e3', pg_temp.enr('mv', 'produits.modifier_prix_dans_limites', 'e3', '{"variation":5}', null, 'prix aligné', null));
insert into res select 'E3 seuil à valeur NULL : revue', 'revue', pg_temp.rm('e3');
insert into res select 'E3b échéance courante 72 h', '72', pg_temp.dl('e3');
select pg_temp.sto('e4', pg_temp.enr('mv', 'fdj.corriger_periode_cloturee_par_ajout', 'e4', null, null, 'correction', null));
insert into res select 'E4 prioritaire : revue à 24 h', 'revue/24', pg_temp.rm('e4') || '/' || pg_temp.dl('e4');
select pg_temp.sto('e5', pg_temp.enr('mv', 'carburants.traiter_anomalie_courante', 'e5', '{"ecart_litres":1,"valeur":1}', '{"securite":true}', 'cuve', null));
insert into res select 'E5 état sécurité : immédiat, échéance = maintenant', 'immediate/0', pg_temp.rm('e5') || '/' || pg_temp.dl('e5');
insert into res select 'E6 manager sur geste du gérant', 'ERR 42501',
  pg_temp.enr('mv', 'paye.validation_definitive', 'e6', null, null, 'x', null);
select pg_temp.sto('e7', pg_temp.enr('gv', 'paye.validation_definitive', 'e7', null, null, 'validation', null));
insert into res select 'E7 gérant sur geste du gérant', 'historique', pg_temp.rm('e7');
insert into res select 'E8 geste inconnu', 'ERR SD003', pg_temp.enr('mv', 'inconnu.geste', 'e8', null, null, 'x', null);
insert into res select 'E9 clé d''idempotence obligatoire', 'ERR 22023', pg_temp.enr('mv', 'verify.audit_sans_ecart', null, null, null, null, null);
insert into res select 'E10 référence hors liste blanche', 'ERR SD002', pg_temp.enr('mv', 'verify.audit_sans_ecart', 'e10', null, null, null, 'REF-X');
insert into supervision_references_autorisees values ('vito-sainte-marie', 'REF-OK');
select pg_temp.sto('e11', pg_temp.enr('mv', 'verify.audit_sans_ecart', 'e11', null, null, null, 'REF-OK'));
insert into res select 'E11 référence autorisée', 'historique', pg_temp.rm('e11');
select pg_temp.sto('e12', pg_temp.enr('mv', 'verify.audit_sans_ecart', 'e1', null, null, null, null));
insert into res select 'E12 rejeu idempotent', 'true/1', (select v::jsonb ->> 'rejouee' from k where n = 'e12') || '/' ||
  (select count(*)::text from supervision_decisions where site_id = 'vito-sainte-marie' and cle_idempotence = 'e1');
insert into res select 'E13 caissier refusé', 'ERR 42501', pg_temp.enr('ct', 'verify.audit_sans_ecart', 'e13', null, null, null, null);

-- I : journal en ajout seul
insert into res select 'I1 UPDATE refusé', 'ERR 55000', pg_temp.ap(null, 'owner', 'update supervision_decisions set justification = ''x''');
insert into res select 'I2 DELETE refusé', 'ERR 55000', pg_temp.ap(null, 'owner', 'delete from supervision_decisions');
insert into res select 'I3 TRUNCATE refusé', 'ERR 55000', pg_temp.ap(null, 'owner', 'truncate supervision_decisions cascade');

-- L : lectures
insert into res select 'L1 gérant voit toute la station', 'true',
  (select (jsonb_array_length(pg_temp.nb('gv', 'select public.supervision_lire()::text')::jsonb) >= 6)::text);
insert into res select 'L2 manager ne voit que les siennes', '0',
  (select count(*)::text from jsonb_array_elements(pg_temp.nb('mv', 'select public.supervision_lire()::text')::jsonb) x
    where x ->> 'auteur' <> pg_temp.uid('mv'));
insert into res select 'L2b manager voit les siennes', 'true',
  (jsonb_array_length(pg_temp.nb('mv', 'select public.supervision_lire()::text')::jsonb) >= 5)::text;
insert into res select 'L3 gérant d''une autre station ne voit rien de vito', '0',
  jsonb_array_length(pg_temp.nb('gf', 'select public.supervision_lire()::text')::jsonb)::text;
insert into res select 'L4 caissier refusé', 'ERR 42501', pg_temp.nb('ct', 'select public.supervision_lire()::text');
-- à rappeler
insert into res select 'L5 à rappeler : revue et immédiat du gérant', 'true',
  (jsonb_array_length(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb) >= 3)::text;
insert into res select 'L6 à rappeler : le manager ne voit pas celles du gérant', '0',
  (select count(*)::text from jsonb_array_elements(pg_temp.nb('mv', 'select public.supervision_a_rappeler()::text')::jsonb) x
    where x ->> 'geste' = 'paye.validation_definitive');
create temp table av(n int); grant all on av to authenticated, anon;
insert into av select jsonb_array_length(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb);
insert into supervision_rappels (decision_id, site_id, type) values (pg_temp.did('e3')::uuid, 'vito-sainte-marie', 'revue');
insert into res select 'L7 un rappel retire la décision de la liste', (select n - 1 from av)::text,
  jsonb_array_length(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb)::text;
insert into res select 'L8 rappel en double refusé', 'ERR 23505',
  pg_temp.ap(null, 'owner', format('insert into supervision_rappels (decision_id, site_id, type) values (%L::uuid, ''vito-sainte-marie'', ''revue'')', pg_temp.did('e3')));

-- R : réponses (décision e4, revue prioritaire, auteur : le manager)
insert into res select 'R1 complément fourni sans demande', 'ERR 55000', pg_temp.rep('mv', 'e4', 'complement_repondu', 'ici');
insert into res select 'R2 demande de complément sans texte', 'ERR 22023', pg_temp.rep('gv', 'e4', 'complement_demande', null);
insert into res select 'R3 demande de complément', 'OK', case when pg_temp.rep('gv', 'e4', 'complement_demande', 'précisez') like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R4 complément fourni sans texte', 'ERR 22023', pg_temp.rep('mv', 'e4', 'complement_repondu', null);
insert into res select 'R5 complément fourni', 'OK', case when pg_temp.rep('mv', 'e4', 'complement_repondu', 'voici') like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R6 le manager ne valide pas', 'ERR 42501', pg_temp.rep('mv', 'e4', 'validee', null);
insert into res select 'R7 le gérant ne répond pas à sa demande', 'ERR 42501', pg_temp.rep('gv', 'e4', 'complement_repondu', 'x');
insert into res select 'R8 contestation sans texte', 'ERR 22023', pg_temp.rep('gv', 'e4', 'contestee', null);
insert into res select 'R9 contestation', 'OK', case when pg_temp.rep('gv', 'e4', 'contestee', 'non conforme') like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R10 complément fourni après contestation', 'ERR 55000', pg_temp.rep('mv', 'e4', 'complement_repondu', 'encore');
insert into res select 'R11 validation après contestation', 'ERR 55000', pg_temp.rep('gv', 'e4', 'validee', null);
insert into res select 'R11b nouvelle contestation après contestation', 'ERR 55000', pg_temp.rep('gv', 'e4', 'contestee', 'encore');
insert into res select 'R12 type invalide', 'ERR 22023', pg_temp.rep('gv', 'e4', 'bidon', null);
insert into res select 'R13 gérant d''une autre station', 'ERR 42501', pg_temp.rep('gf', 'e4', 'validee', null);
insert into res select 'R14 manager d''une autre station', 'ERR 42501', pg_temp.rep('mt', 'e4', 'complement_repondu', 'x');
insert into res select 'R15 réponses visibles dans la lecture', '3',
  (select jsonb_array_length(x -> 'reponses')::text from jsonb_array_elements(pg_temp.nb('gv', 'select public.supervision_lire()::text')::jsonb) x
    where x ->> 'id' = pg_temp.did('e4'));
insert into res select 'R16 UPDATE d''une réponse refusé', 'ERR 55000', pg_temp.ap(null, 'owner', 'update supervision_reponses set texte = ''x''');
-- C3 : transitions du gérant sur une décision neuve (e1 : complément puis validation)
insert into res select 'R17 demande de complément', 'OK', case when pg_temp.rep('gv', 'e1', 'complement_demande', 'précisez') like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R18 seconde demande pendant l''attente', 'ERR 55000', pg_temp.rep('gv', 'e1', 'complement_demande', 'encore');
insert into res select 'R19 validation pendant l''attente', 'ERR 55000', pg_temp.rep('gv', 'e1', 'validee', null);
insert into res select 'R19b contestation pendant l''attente', 'ERR 55000', pg_temp.rep('gv', 'e1', 'contestee', 'non');
insert into res select 'R20 complément fourni', 'OK', case when pg_temp.rep('mv', 'e1', 'complement_repondu', 'voici') like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R21 validation après complément', 'OK', case when pg_temp.rep('gv', 'e1', 'validee', null) like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R22 seconde validation', 'ERR 55000', pg_temp.rep('gv', 'e1', 'validee', null);
insert into res select 'R22b complément après validation', 'ERR 55000', pg_temp.rep('gv', 'e1', 'complement_demande', 'x');
-- à rappeler : seule une décision encore à traiter reste listée
insert into res select 'R23 décision contestée absente de à rappeler', '0',
  (select count(*)::text from jsonb_array_elements(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb) x where x ->> 'id' = pg_temp.did('e4'));
insert into res select 'R24 décision immédiate encore listée', '1',
  (select count(*)::text from jsonb_array_elements(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb) x where x ->> 'id' = pg_temp.did('e5'));
insert into res select 'R25 validation de e5', 'OK', case when pg_temp.rep('gv', 'e5', 'validee', null) like '%reponse_id%' then 'OK' else 'KO' end;
insert into res select 'R26 décision validée absente de à rappeler', '0',
  (select count(*)::text from jsonb_array_elements(pg_temp.nb('gv', 'select public.supervision_a_rappeler()::text')::jsonb) x where x ->> 'id' = pg_temp.did('e5'));

-- S : seuils réglables et non rétroactivité
insert into delegation_bornes (geste, critere, borne_min, borne_max) values ('produits.modifier_prix_dans_limites', 'variation', 0, 1000)
  on conflict (geste, critere) do update set borne_min = 0, borne_max = 1000;
insert into res select 'S1 manager ne règle pas', 'ERR 42501',
  pg_temp.nb('mv', 'select public.delegation_regler(''produits.modifier_prix_dans_limites'',''variation'',50)::text');
insert into res select 'S2 borne non ouverte', 'ERR 22023',
  pg_temp.nb('gv', 'select public.delegation_regler(''verify.traiter_ecart_courant'',''impact'',5)::text');
insert into res select 'S3 critère d''état non réglable', 'ERR 22023',
  pg_temp.nb('gv', 'select public.delegation_regler(''carburants.traiter_anomalie_courante'',''securite'',1)::text');
insert into res select 'S4 hors bornes', 'ERR 22023',
  pg_temp.nb('gv', 'select public.delegation_regler(''produits.modifier_prix_dans_limites'',''variation'',5000)::text');
insert into res select 'S5 critère inconnu', 'ERR SD003',
  pg_temp.nb('gv', 'select public.delegation_regler(''produits.modifier_prix_dans_limites'',''inconnu'',5)::text');
insert into res select 'S6 valeur négative', 'ERR 22023',
  pg_temp.nb('gv', 'select public.delegation_regler(''produits.modifier_prix_dans_limites'',''variation'',-1)::text');
insert into res select 'S7 réglage valide : version 2', '2',
  (select pg_temp.nb('gv', 'select public.delegation_regler(''produits.modifier_prix_dans_limites'',''variation'',50)::text')::jsonb ->> 'version');
insert into res select 'S8 version 2 copiée en entier', '32/29',
  (select count(*) from delegation_gestes where site_id = 'vito-sainte-marie' and version = 2) || '/' ||
  (select count(*) from delegation_criteres where site_id = 'vito-sainte-marie' and version = 2);
insert into res select 'S9 la version 1 est intacte', 'null',
  coalesce((select valeur::text from delegation_criteres where site_id = 'vito-sainte-marie' and version = 1
    and geste = 'produits.modifier_prix_dans_limites' and critere = 'variation'), 'null');
select pg_temp.sto('s10', pg_temp.enr('mv', 'produits.modifier_prix_dans_limites', 's10', '{"variation":10}', null, 'petit écart', null));
insert into res select 'S10 sous le seuil : historique', 'historique', pg_temp.rm('s10');
select pg_temp.sto('s11', pg_temp.enr('mv', 'produits.modifier_prix_dans_limites', 's11', '{"variation":60}', null, 'gros écart', null));
insert into res select 'S11 au-dessus du seuil : revue', 'revue', pg_temp.rm('s11');
select pg_temp.sto('s12', pg_temp.enr('mv', 'produits.modifier_prix_dans_limites', 's12', null, null, 'sans mesure', null));
insert into res select 'S12 mesure absente : revue', 'revue', pg_temp.rm('s12');
select pg_temp.sto('s13', pg_temp.enr('mv', 'produits.modifier_prix_dans_limites', 's13', '{"variation":10}', '{"marge_sous_plancher":true}', 'marge', null));
insert into res select 'S13 état marge atteint : revue', 'revue', pg_temp.rm('s13');
insert into res select 'S14 non rétroactif : e3 reste en v1, s10 en v2', '1/2',
  (select version_referentiel::text from supervision_decisions where id = pg_temp.did('e3')::uuid) || '/' ||
  (select version_referentiel::text from supervision_decisions where id = pg_temp.did('s10')::uuid);

-- D : délais
insert into res select 'D1 délai prioritaire hors bornes', 'ERR 22023',
  pg_temp.nb('gv', 'select public.supervision_delais_regler(49, 72, 1)::text');
insert into res select 'D2 manager ne règle pas les délais', 'ERR 42501',
  pg_temp.nb('mv', 'select public.supervision_delais_regler(12, 48, 2)::text');
insert into res select 'D3 délais valides : version 2', '2',
  (select pg_temp.nb('gv', 'select public.supervision_delais_regler(12, 48, 2)::text')::jsonb ->> 'version');
select pg_temp.sto('d4', pg_temp.enr('mv', 'fdj.corriger_periode_cloturee_par_ajout', 'd4', null, null, 'correction', null));
insert into res select 'D4 nouvelle décision prioritaire à 12 h', '12', pg_temp.dl('d4');
insert into res select 'D5 ancienne décision gardant 24 h', '24', pg_temp.dl('e4');

-- X : compte désactivé, station sans référentiel
update employees set actif = false where id = pg_temp.uid('mt')::uuid;
insert into res select 'X1 manager désactivé refusé', 'ERR 42501', pg_temp.enr('mt', 'verify.audit_sans_ecart', 'x1', null, null, null, null);
alter table delegation_criteres disable trigger user;
alter table delegation_gestes disable trigger user;
alter table supervision_delais disable trigger user;
alter table delegation_versions disable trigger user;
delete from delegation_criteres where site_id = 'site-fantome-test';
delete from delegation_gestes where site_id = 'site-fantome-test';
delete from supervision_delais where site_id = 'site-fantome-test';
delete from delegation_versions where site_id = 'site-fantome-test';
insert into res select 'X2 station sans référentiel : refus', 'ERR 55000', pg_temp.enr('gf', 'verify.audit_sans_ecart', 'x2', null, null, null, null);

select cas, attendu, obtenu, case when attendu = obtenu then 'PASS' else 'FAIL' end as verdict from res order by 1;
rollback;
