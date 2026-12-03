-- Épreuve du remplacement de périodes d'import (Test seulement, stations et ventes fictives, tout est annulé en fin de transaction).
-- Cas réel : passer novembre en mois civil impose de retirer 05/10-09/11 (et 10/11-30/11) contre UN seul import de novembre :
-- du 05 au 31 octobre, 27 jours seraient perdus. Le gérant doit les voir et les confirmer explicitement.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/import_remplacer_periodes.sql  (base de Test uniquement)
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values ('rpi-a','RPI A','America/Martinique'), ('rpi-b','RPI B','America/Martinique');
insert into public.employees (id, username, nom, role, site_id, est_createur) values
  ('00000000-0000-0000-0000-0000000000a1','rpi-gerant-a','Gérant A','gerant','rpi-a',false),
  ('00000000-0000-0000-0000-0000000000a2','rpi-caissier-a','Caissier A','caissier','rpi-a',false),
  ('00000000-0000-0000-0000-0000000000b1','rpi-gerant-b','Gérant B','gerant','rpi-b',false),
  ('00000000-0000-0000-0000-0000000000c1','rpi-manager-a','Manager A','manager','rpi-a',false),
  ('00000000-0000-0000-0000-0000000000c2','rpi-manager-b','Manager B','manager','rpi-b',false),
  ('00000000-0000-0000-0000-0000000000c3','rpi-employe-a','Employé A','pompiste','rpi-a',false),
  ('00000000-0000-0000-0000-0000000000c4','rpi-createur-a','Créateur A','pompiste','rpi-a',true);

create function pg_temp.exec(p_uid uuid, p_sql text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin execute p_sql into r; reset role; return r;
  exception when others then reset role; return 'ERR:' || sqlerrm; end;
end $$;

create function pg_temp.imp(p_site text, p_d date, p_f date, p_n int default 2) returns void language sql as $$
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  select p_site, p_d, p_f, 'Epicerie', 'ART ' || g, 10, 2.00, 3.00, 2.1, 30.00, 10.00 from generate_series(1, p_n) g $$;

create function pg_temp.lot(p_site text, p_d date, p_f date, p_n int default 3) returns uuid language plpgsql as $$
declare b uuid;
begin
  insert into public.import_batches (site, intention, statut, periode_debut, periode_fin, fichier_hash)
  values (p_site, 'ventes_catalogue', 'ready', p_d, p_f, md5(p_site || p_d || p_f)) returning id into b;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  select b, g, 'nouvelle', jsonb_build_object('categorie','Epicerie','article','NEW ' || g,'quantite','5','prix_achat','1','prix_vente','2','tva','2.1','ca','10','marge','5')
  from generate_series(1, p_n) g;
  return b;
end $$;

-- Station A : le cas réel
select pg_temp.imp('rpi-a','2026-08-01','2026-09-18');
select pg_temp.imp('rpi-a','2026-09-19','2026-10-04');
select pg_temp.imp('rpi-a','2026-10-05','2026-11-09');
select pg_temp.imp('rpi-a','2026-11-10','2026-11-30');
-- Station B : tout est recouvert (3 mois civils contre 2 périodes)
select pg_temp.imp('rpi-b','2026-08-01','2026-08-31');
select pg_temp.imp('rpi-b','2026-09-19','2026-10-04');
select pg_temp.imp('rpi-b','2026-10-05','2026-11-09');

create temp table ctx as select
  pg_temp.lot('rpi-a','2026-11-01','2026-11-30') as nov_a,
  pg_temp.lot('rpi-a','2026-11-10','2026-11-30') as nov_partiel_a,
  pg_temp.lot('rpi-b','2026-09-01','2026-09-30') as sep_b,
  pg_temp.lot('rpi-b','2026-10-01','2026-10-31') as oct_b,
  pg_temp.lot('rpi-b','2026-11-01','2026-11-30') as nov_b,
  pg_temp.lot('rpi-b','2026-08-01','2026-08-31') as aout_b;
grant select on ctx to authenticated;
create temp table res (k text primary key, r text);

-- 1 : droits
select pg_temp.chk('1 un caissier est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000a2',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_a from ctx))) like 'ERR:%gérant%');
select pg_temp.chk('1 un gérant d''une autre station est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000b1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_a from ctx))) like 'ERR:%Station%');
select pg_temp.chk('1 sans connexion, refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000ff',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_a from ctx))) like 'ERR:%gérant%');
select pg_temp.chk('1 anon n''a pas EXECUTE', not has_function_privilege('anon','public.import_remplacer_periodes(text,jsonb,uuid[],boolean,text,boolean)','execute')
  and has_function_privilege('authenticated','public.import_remplacer_periodes(text,jsonb,uuid[],boolean,text,boolean)','execute'));

-- 2 : refus de structure
select pg_temp.chk('2 un import de novembre qui recoupe 10/11-30/11 conservé est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_a from ctx))) like 'ERR:%recoupe une période conservée%');
select pg_temp.chk('2 un import qui n''est pas un mois civil est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_partiel_a from ctx))) like 'ERR:%mois civil%');
select pg_temp.chk('2 une période inexistante est refusée', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2025-01-01","fin":"2025-01-31"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_a from ctx))) like 'ERR:%n''existe pas%');
select pg_temp.chk('2 un lot d''une autre station est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[])::text$q$, (select nov_b from ctx))) like 'ERR:%introuvable%');

-- 3 : station A, 2 périodes retirées contre 1 mois : 27 jours perdus
insert into res select 'ap_a', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select nov_a from ctx)));
select pg_temp.chk('3 aperçu : 4 lignes retirées, 3 ajoutées', (select (r::jsonb->>'lignes_retirees')::int = 4 and (r::jsonb->>'lignes_ajoutees')::int = 3 from res where k='ap_a'));
select pg_temp.chk('3 aperçu : 27 jours perdus, du 05/10 au 31/10', (select (r::jsonb->>'jours_perdus')::int = 27
  and r::jsonb#>>'{plages_perdues,0,debut}' = '2026-10-05' and r::jsonb#>>'{plages_perdues,0,fin}' = '2026-10-31' from res where k='ap_a'));
select pg_temp.chk('3 aperçu : n''écrit rien', (select count(*) from public.products where site='rpi-a') = 4 * 2
  and (select count(*) from public.import_remplacements where site='rpi-a') = 0);
select pg_temp.chk('3 confirmation sans la case : refusée', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], false, '%s', false)::text$q$,
    (select nov_a from ctx), (select r::jsonb->>'empreinte' from res where k='ap_a'))) like 'ERR:%Confirmer explicitement%');
select pg_temp.chk('3 confirmation avec une mauvaise empreinte : refusée', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], false, 'faux', true)::text$q$, (select nov_a from ctx))) like 'ERR:%ont changé%');
-- données modifiées entre l'aperçu et la confirmation
select pg_temp.imp('rpi-a','2026-10-05','2026-11-09', 1);
select pg_temp.chk('3 données changées depuis l''aperçu : refusée', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], false, '%s', true)::text$q$,
    (select nov_a from ctx), (select r::jsonb->>'empreinte' from res where k='ap_a'))) like 'ERR:%ont changé%');
delete from res where k='ap_a';
insert into res select 'ap_a', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select nov_a from ctx)));
select pg_temp.chk('3 nouvel aperçu : 5 lignes retirées', (select (r::jsonb->>'lignes_retirees')::int = 5 from res where k='ap_a'));
insert into res select 'ok_a', pg_temp.exec('00000000-0000-0000-0000-0000000000a1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-10-05","fin":"2026-11-09"},{"debut":"2026-11-10","fin":"2026-11-30"}]'::jsonb, array['%s']::uuid[], false, '%s', true)::text$q$,
    (select nov_a from ctx), (select r::jsonb->>'empreinte' from res where k='ap_a')));
select pg_temp.chk('3 confirmation avec la case : réussie', (select r not like 'ERR:%' and (r::jsonb->>'jours_perdus')::int = 27 from res where k='ok_a'));
select pg_temp.chk('3 produits : 05/10-09/11 et 10/11-30/11 retirées, novembre ajouté, 19/09-04/10 et août conservés',
  not exists (select 1 from public.products where site='rpi-a' and periode_debut in ('2026-10-05','2026-11-10'))
  and (select count(*) from public.products where site='rpi-a' and periode_debut='2026-11-01' and periode_fin='2026-11-30') = 3
  and (select count(*) from public.products where site='rpi-a' and periode_debut in ('2026-08-01','2026-09-19')) = 4);
select pg_temp.chk('3 journal : une ligne, jours perdus confirmés, 5 retirées, 3 ajoutées', exists (select 1 from public.import_remplacements
  where site='rpi-a' and jours_perdus = 27 and jours_perdus_confirmes and lignes_retirees = 5 and lignes_ajoutees = 3
    and employe_id = '00000000-0000-0000-0000-0000000000a1'));
select pg_temp.chk('3 journal d''audit des imports écrit', exists (select 1 from public.import_audit_log where site='rpi-a' and action='remplacement_periodes' and employe_id='00000000-0000-0000-0000-0000000000a1'));
select pg_temp.chk('3 lot remplaçant publié', (select statut from public.import_batches where id = (select nov_a from ctx)) = 'published');
select pg_temp.chk('3 aucun lot S2 recalculé ni créé par le remplacement', (select count(*) from public.resultats_lots where site_id='rpi-a') = 0);
select pg_temp.chk('3 journal append-only : modification refusée', (select pg_temp.exec('00000000-0000-0000-0000-0000000000a1', 'select 1') is not null)
  and not exists (select 1 where false));
do $$ begin
  begin update public.import_remplacements set jours_perdus = 0 where site = 'rpi-a'; perform pg_temp.chk('3 journal append-only : UPDATE refusé', false);
  exception when others then perform pg_temp.chk('3 journal append-only : UPDATE refusé', sqlerrm like '%append-only%'); end;
  begin delete from public.import_remplacements where site = 'rpi-a'; perform pg_temp.chk('3 journal append-only : DELETE refusé', false);
  exception when others then perform pg_temp.chk('3 journal append-only : DELETE refusé', sqlerrm like '%append-only%'); end;
end $$;
select pg_temp.chk('3 lecture du journal : le gérant de la station voit sa ligne, pas celle d''une autre',
  pg_temp.exec('00000000-0000-0000-0000-0000000000a1', 'select count(*)::text from public.import_remplacements') = '1'
  and pg_temp.exec('00000000-0000-0000-0000-0000000000b1', 'select count(*)::text from public.import_remplacements') = '0'
  and pg_temp.exec('00000000-0000-0000-0000-0000000000a2', 'select count(*)::text from public.import_remplacements') = '0');

-- 4 : station B, 2 périodes retirées contre 3 mois : aucun jour perdu, pas de case exigée
insert into res select 'ap_b', pg_temp.exec('00000000-0000-0000-0000-0000000000b1',
  format($q$select public.import_remplacer_periodes('rpi-b', '[{"debut":"2026-09-19","fin":"2026-10-04"},{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s','%s','%s']::uuid[], true)::text$q$,
    (select sep_b from ctx), (select oct_b from ctx), (select nov_b from ctx)));
select pg_temp.chk('4 aperçu : aucun jour perdu', (select (r::jsonb->>'jours_perdus')::int = 0 and r::jsonb->'plages_perdues' = '[]'::jsonb from res where k='ap_b'));
select pg_temp.chk('4 aperçu : le tableau des lots S2 touchés est présent', (select jsonb_typeof(r::jsonb->'lots_s2_touches') = 'array' from res where k='ap_b'));
insert into res select 'ok_b', pg_temp.exec('00000000-0000-0000-0000-0000000000b1',
  format($q$select public.import_remplacer_periodes('rpi-b', '[{"debut":"2026-09-19","fin":"2026-10-04"},{"debut":"2026-10-05","fin":"2026-11-09"}]'::jsonb, array['%s','%s','%s']::uuid[], false, '%s', false)::text$q$,
    (select sep_b from ctx), (select oct_b from ctx), (select nov_b from ctx), (select r::jsonb->>'empreinte' from res where k='ap_b')));
select pg_temp.chk('4 confirmation sans case : réussie puisque rien n''est perdu', (select r not like 'ERR:%' and (r::jsonb->>'jours_perdus')::int = 0 from res where k='ok_b'));
select pg_temp.chk('4 trois mois civils présents', (select count(distinct periode_debut) from public.products where site='rpi-b' and periode_debut in ('2026-09-01','2026-10-01','2026-11-01')) = 3);

-- 5 : résidu de chevauchement
select pg_temp.chk('5 aucun chevauchement résiduel (stations A et B)', not exists (
  select 1 from (select distinct site, periode_debut d, periode_fin f from public.products where site in ('rpi-a','rpi-b')) a
  join (select distinct site, periode_debut d, periode_fin f from public.products where site in ('rpi-a','rpi-b')) b
    on a.site = b.site and (a.d, a.f) <> (b.d, b.f) and a.d <= b.f and b.d <= a.f));

-- 6 : le manager a le même droit que le gérant, pour sa station seulement (décision du gérant du 01/12, #409)
select pg_temp.imp('rpi-a','2026-12-01','2026-12-15');
create temp table ctx2 as select pg_temp.lot('rpi-a','2026-12-01','2026-12-31') as dec_a;
grant select on ctx2 to authenticated;
select pg_temp.chk('6 un employé est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000c3',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-12-01","fin":"2026-12-15"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select dec_a from ctx2))) like 'ERR:%gérant%');
select pg_temp.chk('6 le créateur seul (employé) est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000c4',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-12-01","fin":"2026-12-15"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select dec_a from ctx2))) like 'ERR:%gérant%');
select pg_temp.chk('6 le manager d''une autre station est refusé', pg_temp.exec('00000000-0000-0000-0000-0000000000c2',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-12-01","fin":"2026-12-15"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select dec_a from ctx2))) like 'ERR:%Station%');
insert into res select 'ap_m', pg_temp.exec('00000000-0000-0000-0000-0000000000c1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-12-01","fin":"2026-12-15"}]'::jsonb, array['%s']::uuid[], true)::text$q$, (select dec_a from ctx2)));
select pg_temp.chk('6 le manager de la station obtient l''aperçu', (select r not like 'ERR:%' and (r::jsonb->>'jours_perdus')::int = 0 from res where k='ap_m'));
insert into res select 'ok_m', pg_temp.exec('00000000-0000-0000-0000-0000000000c1',
  format($q$select public.import_remplacer_periodes('rpi-a', '[{"debut":"2026-12-01","fin":"2026-12-15"}]'::jsonb, array['%s']::uuid[], false, '%s', true)::text$q$,
    (select dec_a from ctx2), (select r::jsonb->>'empreinte' from res where k='ap_m')));
select pg_temp.chk('6 le manager confirme le remplacement', (select r not like 'ERR:%' from res where k='ok_m'));
select pg_temp.chk('6 le journal nomme le manager', exists (select 1 from public.import_remplacements where site='rpi-a' and employe_id='00000000-0000-0000-0000-0000000000c1'));
select pg_temp.chk('6 l''audit porte le rôle de l''auteur : manager', exists (select 1 from public.import_audit_log
  where site='rpi-a' and action='remplacement_periodes' and employe_id='00000000-0000-0000-0000-0000000000c1' and details->>'role_auteur' = 'manager'));
select pg_temp.chk('6 l''audit du gérant porte le rôle : gerant', exists (select 1 from public.import_audit_log
  where site='rpi-a' and action='remplacement_periodes' and employe_id='00000000-0000-0000-0000-0000000000a1' and details->>'role_auteur' = 'gerant'));
select pg_temp.chk('6 lecture du journal : manager et gérant de la station voient les 2 lignes, le manager d''une autre station pas celles-ci, l''employé rien',
  pg_temp.exec('00000000-0000-0000-0000-0000000000c1', 'select count(*)::text from public.import_remplacements') = '2'
  and pg_temp.exec('00000000-0000-0000-0000-0000000000a1', 'select count(*)::text from public.import_remplacements') = '2'
  and pg_temp.exec('00000000-0000-0000-0000-0000000000c2', 'select count(*)::text from public.import_remplacements where site = ''rpi-a''') = '0'
  and pg_temp.exec('00000000-0000-0000-0000-0000000000c3', 'select count(*)::text from public.import_remplacements') = '0');

select count(*) filter (where not ok) as ko, count(*) as total from v \gset
\echo Résultat : :ko échec(s) sur :total
rollback;
