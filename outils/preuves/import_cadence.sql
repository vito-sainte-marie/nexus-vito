-- IMPORT-CADENCE — preuve du rappel d'import Decenium, À JOUER SUR NEXUS TEST UNIQUEMENT.
-- Une seule transaction, annulée en fin de script (rollback) : rien ne subsiste.
-- Les comptes de recette sont lus dans `employees` de Test (aucun secret) ; le
-- script refuse de tourner s'il ne les trouve pas.
--   psql "$URL_TEST" -X -q -f outils/preuves/import_cadence.sql
-- Attendu : toutes les lignes PASS. Ne jamais lancer sur Production.
-- Le temps est celui de la transaction (now() figé) : chaque cas fabrique ses
-- dates à partir de « aujourd'hui, heure de la station », donc le script est
-- rejouable à toute heure sans dépendre de l'horloge.
\set ON_ERROR_STOP off

begin;

create temp table res(cas text, attendu text, obtenu text);
grant all on res to authenticated, anon;
create temp table cpt(role text, site text, uid text);
grant all on cpt to authenticated, anon;
insert into cpt
select 'manager', site_id, min(id::text) from employees where role = 'manager' group by site_id
union all select 'gerant', site_id, min(id::text) from employees where role = 'gerant' group by site_id
union all select 'caissier', site_id, min(id::text) from employees where role = 'caissier' group by site_id
union all select 'pompiste', site_id, min(id::text) from employees where role = 'pompiste' group by site_id;

create or replace function pg_temp.uid(p_role text, p_site text) returns text language sql as
$f$ select uid from cpt where role = p_role and site = p_site $f$;

-- date du jour dans le fuseau d'une station
create or replace function pg_temp.jour(p_tz text default 'America/Martinique') returns date language sql as
$f$ select (now() at time zone p_tz)::date $f$;
create or replace function pg_temp.iso(p_d date) returns int language sql as
$f$ select extract(isodow from p_d)::int $f$;

-- réglage direct (rôle propriétaire) d'une station
create or replace function pg_temp.cfg(p_site text, p_jour int, p_heure int, p_exports text, p_tz text default 'America/Martinique')
returns void language sql as
$f$ update sites set import_rappel_jour = p_jour, import_rappel_heure = p_heure,
      import_rappel_exports = p_exports, timezone = p_tz where site_id = p_site $f$;

-- imports fabriqués : J-n à l'heure locale donnée (fuseau Martinique)
create or replace function pg_temp.vente(p_site text, p_n int, p_h time, p_fin_n int) returns void language sql as
$f$ insert into products (site, periode_debut, periode_fin, categorie, article, imported_at)
    values (p_site, pg_temp.jour() - p_n - 7, pg_temp.jour() - p_fin_n, 'CAT', 'ART',
            ((pg_temp.jour() - p_n)::timestamp + p_h) at time zone 'America/Martinique') $f$;
create or replace function pg_temp.stock(p_site text, p_n int, p_h time) returns void language sql as
$f$ insert into stock_releves (site, releve_le, article, quantite_theorique, importe_le)
    values (p_site, now(), 'ART', 1, ((pg_temp.jour() - p_n)::timestamp + p_h) at time zone 'America/Martinique') $f$;
create or replace function pg_temp.vider(p_site text) returns void language sql as
$f$ delete from products where site = p_site; delete from stock_releves where site = p_site $f$;

-- état vu par un compte
create or replace function pg_temp.etat(p_uid text) returns jsonb language plpgsql as $f$
declare v jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated')::text, true);
  set local role authenticated;
  select public.import_cadence_etat() into v;
  reset role;
  return v;
end $f$;

create or replace function pg_temp.verifier(p_cas text, p_attendu text, p_obtenu text) returns void language sql as
$f$ insert into res values (p_cas, p_attendu, p_obtenu) $f$;

-- exécute une instruction sous un compte, capture le sqlstate
create or replace function pg_temp.essai(p_uid text, p_cas text, p_attendu text, p_sql text, p_role text default 'authenticated') returns void language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '{}' else json_build_object('sub',p_uid,'role',p_role)::text end, true);
  execute 'set local role ' || p_role;
  begin
    execute p_sql;
    v := 'OK';
  exception when others then v := 'ERR ' || sqlstate;
  end;
  reset role;
  insert into res values (p_cas, p_attendu, v);
end $f$;

-- garde : les comptes de recette existent
select pg_temp.verifier('Z0 comptes de recette trouvés', 'true',
  (pg_temp.uid('manager','nexus-station-test') is not null and pg_temp.uid('caissier','nexus-station-test') is not null
   and pg_temp.uid('gerant','vito-sainte-marie') is not null and pg_temp.uid('manager','vito-sainte-marie') is not null
   and pg_temp.uid('gerant','site-fantome-test') is not null)::text);

select pg_temp.vider(s) from unnest(array['nexus-station-test','vito-sainte-marie','site-fantome-test']) s;

-- ===== Échéance et états (station nexus-station-test, ventes seules) =====
-- C1 : jour de rappel non atteint (demain) : l'échéance est celle de la semaine passée, import d'il y a 3 j = à jour
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()+1), 9, 'ventes');
select pg_temp.vente('nexus-station-test', 3, '12:00', 4);
select pg_temp.verifier('C1 jour non atteint, import récent : à jour',
  'a_jour/'||(pg_temp.jour()-6)::text||'/0', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'echeance')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours'));
-- C2 : même réglage, import d'il y a 8 j : en retard de 6 jours
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 8, '12:00', 8);
select pg_temp.verifier('C2 jour non atteint, import ancien : en retard',
  'en_retard/6', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours'));
-- C3 : jour de l'échéance, rien d'importé depuis : à faire
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 1, '12:00', 1);
select pg_temp.verifier('C3 jour de l''échéance, dernier import la veille : à faire',
  'a_faire/0', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours'));
-- C4 : import le jour même : à jour
select pg_temp.vente('nexus-station-test', 0, '00:30', 1);
select pg_temp.verifier('C4 import le jour de l''échéance : à jour',
  'a_jour', pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat');
-- C5 : avant l'heure réglée le jour même : c'est l'échéance précédente qui compte
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 3, '12:00', 3);
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 23, 'ventes');
select pg_temp.verifier('C5 avant l''heure réglée (23 h) : échéance = semaine passée sauf s''il est déjà 23 h',
  case when extract(hour from now() at time zone 'America/Martinique') < 23
       then (pg_temp.jour()-7)::text else pg_temp.jour()::text end,
  pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'echeance');
-- C6 : en retard de deux jours
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()-2), 0, 'ventes');
select pg_temp.verifier('C6 échéance il y a 2 jours, import il y a 3 jours : en retard de 2',
  'en_retard/2', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours'));

-- C7 : trois semaines sans import (réglage hebdomadaire, échéance il y a 2 jours) :
-- le retard part de la PREMIERE échéance manquée après l'import (il y a 20 j) = il y a 16 j
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 20, '12:00', 20);
select pg_temp.verifier('C7 import il y a 20 jours : retard depuis la première échéance manquée (16)',
  'en_retard/16/'||(pg_temp.jour()-16)::text, (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'premiere_echeance_manquee'));

-- C8 : échéance aujourd'hui mais import il y a 20 jours : échéances déjà manquées = en retard, pas « à faire »
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 20, '12:00', 20);
select pg_temp.verifier('C8 échéance aujourd''hui, import il y a 20 jours : en retard (première échéance manquée = jour-14)',
  'en_retard/14/'||(pg_temp.jour()-14)::text, (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'retard_jours')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'premiere_echeance_manquee'));

-- ===== Import partiel : ventes faites, stock manquant =====
select pg_temp.vider('nexus-station-test');
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes_stock');
select pg_temp.vente('nexus-station-test', 0, '00:30', 1);
select pg_temp.verifier('P1 ventes faites, stock jamais importé : global « jamais », ventes à jour',
  'jamais/a_jour/jamais', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'stock' ->> 'etat'));
select pg_temp.stock('nexus-station-test', 3, '12:00');
select pg_temp.verifier('P2 stock relevé il y a 3 jours, échéance aujourd''hui : stock à faire, global à faire',
  'a_faire/a_jour/a_faire', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'stock' ->> 'etat'));
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.verifier('P3 stock non suivi : état non_suivi, global à jour',
  'a_jour/non_suivi', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'stock' ->> 'etat'));

-- ===== Fuseau de la station, jamais UTC =====
-- Import à 23 h 30 locale la veille = 03 h 30 UTC aujourd'hui : en UTC il passerait pour « d'aujourd'hui ».
select pg_temp.vider('nexus-station-test');
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.vente('nexus-station-test', 1, '23:30', 1);
select pg_temp.verifier('F1 import à 23 h 30 locale la veille : à faire (UTC l''aurait compté d''aujourd''hui)',
  'a_faire/'||(pg_temp.jour()-1)::text,
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'etat')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'dernier_import'));
-- Deux fuseaux extrêmes : l'échéance suit la date locale de chacun.
select pg_temp.vider('nexus-station-test');
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour('Pacific/Kiritimati')), 0, 'ventes', 'Pacific/Kiritimati');
select pg_temp.verifier('F2 fuseau UTC+14 : échéance = date locale',
  pg_temp.jour('Pacific/Kiritimati')::text||'/Pacific/Kiritimati',
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'echeance')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'fuseau'));
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour('Pacific/Pago_Pago')), 0, 'ventes', 'Pacific/Pago_Pago');
select pg_temp.verifier('F3 fuseau UTC-11 : échéance = date locale',
  pg_temp.jour('Pacific/Pago_Pago')::text,
  pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'echeance');
-- Fuseau non évaluable : pas de repli sur UTC. Le déclencheur nexus_valider_fuseau_site
-- l'interdit déjà à l'écriture ; on le suspend ici (transaction annulée) pour exercer la branche défensive.
alter table sites disable trigger nexus_valider_fuseau_site;
select pg_temp.cfg('nexus-station-test', 1, 9, 'ventes', '');
select pg_temp.verifier('F4 fuseau vide : non évaluable',
  'false/fuseau_non_evaluable', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'evaluable')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'motif'));
select pg_temp.cfg('nexus-station-test', 1, 9, 'ventes', 'Mars/Phobos');
select pg_temp.verifier('F5 fuseau inconnu : non évaluable',
  'false/fuseau_non_evaluable', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'evaluable')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'motif'));
select pg_temp.cfg('nexus-station-test', 1, 9, 'ventes_stock', 'America/Martinique');
alter table sites enable trigger nexus_valider_fuseau_site;

-- ===== Période de ventes à importer =====
select pg_temp.vider('nexus-station-test');
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.vente('nexus-station-test', 11, '12:00', 11);
select pg_temp.verifier('D1 dernière période au J-11 : à importer de J-10 à hier',
  (pg_temp.jour()-10)::text||'/'||(pg_temp.jour()-1)::text,
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'periode_debut')||'/'||
  (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'periode_fin'));
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 1, '12:00', 1);
select pg_temp.verifier('D2 dernière période = hier : aucune période à proposer',
  'null', coalesce(pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'periode_debut', 'null'));
select pg_temp.vider('nexus-station-test');
select pg_temp.verifier('D3 jamais importé : « jamais », aucune période',
  'jamais/null', (pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'etat')||'/'||
  coalesce(pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) -> 'ventes' ->> 'periode_debut', 'null'));

-- ===== Réglage modifié après une échéance =====
select pg_temp.vider('nexus-station-test'); select pg_temp.vente('nexus-station-test', 1, '12:00', 1);
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()-2), 0, 'ventes');
select pg_temp.verifier('M1 échéance J-2, import J-1 : à jour', 'a_jour', pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat');
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'M2 le manager règle le rappel sur aujourd''hui 0 h', 'OK',
  format($q$select public.import_rappel_regler(%s, 0, 'ventes')$q$, pg_temp.iso(pg_temp.jour())));
select pg_temp.verifier('M3 après réglage, la même base donne : à faire', 'a_faire', pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat');

-- ===== Isolement par station =====
select pg_temp.vider('vito-sainte-marie'); select pg_temp.vider('nexus-station-test');
select pg_temp.vente('nexus-station-test', 0, '00:30', 1);
select pg_temp.cfg('nexus-station-test', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.cfg('vito-sainte-marie', pg_temp.iso(pg_temp.jour()), 0, 'ventes');
select pg_temp.verifier('I1 nexus-station-test voit son import', 'a_jour', pg_temp.etat(pg_temp.uid('manager','nexus-station-test')) ->> 'etat');
select pg_temp.verifier('I2 vito ne voit pas l''import de l''autre station', 'jamais',
  pg_temp.etat(pg_temp.uid('manager','vito-sainte-marie')) ->> 'etat');
select pg_temp.verifier('I3 le gérant de vito voit le même état que son manager', 'jamais',
  pg_temp.etat(pg_temp.uid('gerant','vito-sainte-marie')) ->> 'etat');

-- ===== Droits =====
select pg_temp.essai(pg_temp.uid('caissier','nexus-station-test'), 'R1 caissier : lecture refusée', 'ERR 42501', 'select public.import_cadence_etat()');
select pg_temp.essai(pg_temp.uid('pompiste','nexus-station-test'), 'R2 pompiste : lecture refusée', 'ERR 42501', 'select public.import_cadence_etat()');
select pg_temp.essai(pg_temp.uid('caissier','nexus-station-test'), 'R3 caissier : réglage refusé', 'ERR 42501', $q$select public.import_rappel_regler(2, 10, 'stock')$q$);
select pg_temp.essai(null, 'R4 anonyme : lecture refusée', 'ERR 42501', 'select public.import_cadence_etat()', 'anon');
select pg_temp.essai(null, 'R5 anonyme : réglage refusé', 'ERR 42501', $q$select public.import_rappel_regler(2, 10, 'stock')$q$, 'anon');
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'R6 manager : lecture permise', 'OK', 'select public.import_cadence_etat()');
select pg_temp.essai(pg_temp.uid('gerant','vito-sainte-marie'), 'R7 gérant : réglage permis', 'OK', $q$select public.import_rappel_regler(3, 8, 'ventes_stock')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'R8 manager : écriture directe sur sites toujours refusée ou sans effet', 'OK',
  $q$update sites set import_rappel_jour = 5 where site_id = 'nexus-station-test'$q$);
select pg_temp.verifier('R8b l''écriture directe n''a rien changé', 'false',
  (select (import_rappel_jour = 5)::text from sites where site_id = 'nexus-station-test'));

-- ===== Le réglage n'écrit que sa station =====
select pg_temp.cfg('nexus-station-test', 1, 9, 'ventes_stock');
select pg_temp.cfg('vito-sainte-marie', 1, 9, 'ventes_stock');
select pg_temp.cfg('site-fantome-test', 1, 9, 'ventes_stock');
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'W1 manager nexus règle 4 / 15 h / stock', 'OK', $q$select public.import_rappel_regler(4, 15, 'stock')$q$);
select pg_temp.verifier('W2 nexus modifiée, les deux autres stations intactes', 'true/true/true',
  (select (import_rappel_jour=4 and import_rappel_heure=15 and import_rappel_exports='stock')::text from sites where site_id='nexus-station-test')||'/'||
  (select (import_rappel_jour=1 and import_rappel_heure=9 and import_rappel_exports='ventes_stock')::text from sites where site_id='vito-sainte-marie')||'/'||
  (select (import_rappel_jour=1 and import_rappel_heure=9 and import_rappel_exports='ventes_stock')::text from sites where site_id='site-fantome-test'));

-- ===== Paramètres invalides =====
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V1 jour 0', 'ERR 22023', $q$select public.import_rappel_regler(0, 9, 'ventes')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V2 jour 8', 'ERR 22023', $q$select public.import_rappel_regler(8, 9, 'ventes')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V3 heure 24', 'ERR 22023', $q$select public.import_rappel_regler(1, 24, 'ventes')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V4 heure -1', 'ERR 22023', $q$select public.import_rappel_regler(1, -1, 'ventes')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V5 exports inconnus', 'ERR 22023', $q$select public.import_rappel_regler(1, 9, 'tout')$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V6 exports nuls', 'ERR 22023', $q$select public.import_rappel_regler(1, 9, null)$q$);
select pg_temp.essai(pg_temp.uid('manager','nexus-station-test'), 'V7 jour nul', 'ERR 22023', $q$select public.import_rappel_regler(null, 9, 'ventes')$q$);
select pg_temp.verifier('V8 les refus n''ont rien changé', 'true',
  (select (import_rappel_jour=4 and import_rappel_heure=15 and import_rappel_exports='stock')::text from sites where site_id='nexus-station-test'));
-- Contraintes de colonne (en dessous des fonctions)
select pg_temp.essai(null, 'V9 contrainte de colonne : jour 9 refusé même en direct', 'ERR 23514',
  $q$update sites set import_rappel_jour = 9 where site_id = 'nexus-station-test'$q$, 'postgres');

select cas, attendu, obtenu, case when attendu = obtenu then 'PASS' else 'FAIL' end as verdict from res order by 1;
rollback;
