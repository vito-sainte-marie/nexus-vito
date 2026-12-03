-- Épreuve S2.1 Produits : la couverture du mois (Test seulement, site et ventes fictifs, tout est annulé en fin de transaction).
-- Périodes d'import RÉELLES (Decenium), données FICTIVES : 01/01-31/03, 01/04-30/06, 01/07-31/07, 01/08-23/08,
-- 24/08-18/09, 19/09-04/10, 05/10-09/11, plus un import du 10 au 30 novembre (celui que le gérant va charger).
-- Règle éprouvée : un mois n'est jamais « mesure » ni clos si les imports CONTENUS dans le mois ne le couvrent pas en entier.
-- Les imports à cheval ne sont mesurés dans aucun mois ; aucune vente n'est répartie sur des jours sans donnée.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/produits_s2_1.sql  (base de Test uniquement)
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values ('s21-a','S21 A','America/Martinique');
insert into public.produits_perimetre (site_id, article) values ('s21-a','CAFE 250G');

create function pg_temp.imp(p_d date, p_f date) returns void language sql as $$
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s21-a', p_d, p_f, 'Epicerie', 'CAFE 250G', 10, 2.00, 3.00, 2.1, 30.00, 10.00) $$;
select pg_temp.imp('2026-01-01','2026-03-31');
select pg_temp.imp('2026-04-01','2026-06-30');
select pg_temp.imp('2026-07-01','2026-07-31');
select pg_temp.imp('2026-08-01','2026-08-23');
select pg_temp.imp('2026-08-24','2026-09-18');
select pg_temp.imp('2026-09-19','2026-10-04');
select pg_temp.imp('2026-10-05','2026-11-09');
select pg_temp.imp('2026-11-10','2026-11-30');
-- Deux imports qui se recouvrent en décembre : l'union compte 20 jours (01-20), jamais 26.
select pg_temp.imp('2026-12-01','2026-12-15');
select pg_temp.imp('2026-12-10','2026-12-20');
-- Février 2025 (mois terminé) : deux imports CONTENUS qui se chevauchent, plus un import identique en double.
select pg_temp.imp('2025-02-01','2025-02-20');
select pg_temp.imp('2025-02-10','2025-02-28');
-- Mars 2025 : même période importée deux fois (remplacement, pas un chevauchement).
select pg_temp.imp('2025-03-01','2025-03-31');
select pg_temp.imp('2025-03-01','2025-03-31');

create function pg_temp.ligne(p_per text, p_ind text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G',p_per)) e where e->>'indicateur' = p_ind $$;
create function pg_temp.mois_sans_mesure(p_per text) returns boolean language sql as $$
  select not exists (select 1 from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G',p_per)) e
                      where e->>'etat' = 'mesure' and e->>'unite' not in ('jours','paires')) $$;

-- 1 : jours couverts par l'union des imports contenus dans le mois
select pg_temp.chk('1 juillet : 31 jours sur 31', public.produits_jours_couverts('s21-a','2026-07') = 31);
select pg_temp.chk('1 août : 23 jours sur 31 (01-23 seulement)', public.produits_jours_couverts('s21-a','2026-08') = 23);
select pg_temp.chk('1 septembre : 0 (24/08-18/09 et 19/09-04/10 débordent)', public.produits_jours_couverts('s21-a','2026-09') = 0);
select pg_temp.chk('1 octobre : 0 (19/09-04/10 et 05/10-09/11 débordent)', public.produits_jours_couverts('s21-a','2026-10') = 0);
select pg_temp.chk('1 novembre : 21 jours sur 30 (10-30)', public.produits_jours_couverts('s21-a','2026-11') = 21);
select pg_temp.chk('1 les trimestres ne couvrent aucun de leurs mois', public.produits_jours_couverts('s21-a','2026-01') = 0 and public.produits_jours_couverts('s21-a','2026-05') = 0 and public.produits_jours_couverts('s21-a','2026-06') = 0);
select pg_temp.chk('1 recouvrement : l''union compte 20 jours, pas 26', public.produits_jours_couverts('s21-a','2026-12') = 20);
select pg_temp.chk('1 un site sans import : 0', public.produits_jours_couverts('s21-inconnu','2026-07') = 0);

-- 2 : deux lignes publiées, jours_couverts et jours_du_mois
select pg_temp.chk('2 jours_couverts publié (novembre = 21)', (pg_temp.ligne('2026-11','jours_couverts')->>'valeur')::numeric = 21 and pg_temp.ligne('2026-11','jours_couverts')->>'unite' = 'jours');
select pg_temp.chk('2 jours_du_mois publié (novembre = 30, août = 31)', (pg_temp.ligne('2026-11','jours_du_mois')->>'valeur')::numeric = 30 and (pg_temp.ligne('2026-08','jours_du_mois')->>'valeur')::numeric = 31);
-- S2-BOUTIQUE M1 : l'ancien contrôle attendait « valeur 0 + non_mesure », combinaison que resultats_lignes refuse (check
-- etat <> 'non_mesure' ou valeur nulle) : la publication d'un tel mois échouait. Une ligne non_mesure n'a pas de valeur.
select pg_temp.chk('2 mois sans donnée : jours_couverts non_mesure et sans valeur', (pg_temp.ligne('2026-10','jours_couverts')->>'valeur') is null and pg_temp.ligne('2026-10','jours_couverts')->>'etat' = 'non_mesure');

-- 3 : un mois incomplet n'est jamais « mesure »
select pg_temp.chk('3 novembre incomplet : aucune ligne métier en mesure', pg_temp.mois_sans_mesure('2026-11'));
select pg_temp.chk('3 novembre incomplet : les lignes métier sont partiel', exists (select 1 from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G','2026-11')) e where e->>'etat' = 'partiel'));
select pg_temp.chk('3 août incomplet : aucune ligne métier en mesure', pg_temp.mois_sans_mesure('2026-08'));
select pg_temp.chk('3 octobre (à cheval) : aucune ligne métier en mesure', pg_temp.mois_sans_mesure('2026-10'));
select pg_temp.chk('3 juillet complet : des lignes métier restent en mesure', exists (select 1 from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G','2026-07')) e where e->>'etat' = 'mesure' and e->>'unite' not in ('jours','paires')));
select pg_temp.chk('3 juillet complet : aucune ligne partiel', not exists (select 1 from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G','2026-07')) e where e->>'etat' = 'partiel'));

-- 4 : le lot d'un mois terminé mais incomplet n'est jamais clos ; seul le mois entièrement couvert l'est
create temp table ctx (k text primary key, val text) on commit drop; grant all on ctx to public;
do $$ declare r jsonb; begin
  r := public.produits_traiter(50); insert into ctx values ('t1', r::text);
end $$;
select pg_temp.chk('4 des lots ont été publiés', (select (val::jsonb->>'publiees')::int from ctx where k='t1') >= 2);
select pg_temp.chk('4 juillet (31/31, terminé) : lot clos', (select periode_close from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode='2026-07' order by generation desc limit 1) is true);
select pg_temp.chk('4 août (23/31, terminé) : lot jamais clos', (select periode_close from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode='2026-08' order by generation desc limit 1) is false);
select pg_temp.chk('4 novembre (21/30, terminé le 30/11) : lot jamais clos', (select periode_close from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode='2026-11' order by generation desc limit 1) is false);
select pg_temp.chk('4 aucun lot clos pour un mois incomplet', not exists (select 1 from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode_close and periode not in ('2026-07','2025-03')));

-- 5 : droits
create function pg_temp.refuse(p_role text, p_sql text) returns boolean language plpgsql as $$
begin
  execute format('set local role %I', p_role);
  begin execute p_sql; reset role; return false;
  exception when insufficient_privilege then reset role; return true; when others then reset role; return false; end;
end $$;
select pg_temp.chk('5 anon ne peut pas appeler produits_jours_couverts', pg_temp.refuse('anon','select public.produits_jours_couverts(''s21-a'',''2026-07'')'));
select pg_temp.chk('5 authenticated ne peut pas appeler produits_jours_couverts', pg_temp.refuse('authenticated','select public.produits_jours_couverts(''s21-a'',''2026-07'')'));

-- 6 : décision du gérant du 01/12 (mois civil) : des imports contenus qui se chevauchent ne se somment jamais
select pg_temp.chk('6 décembre (01-15 et 10-20) : 1 paire qui se chevauche', public.produits_chevauchements('s21-a','2026-12') = 1);
select pg_temp.chk('6 novembre : aucun chevauchement (l''import à cheval 05/10-09/11 ne compte pas)', public.produits_chevauchements('s21-a','2026-11') = 0);
select pg_temp.chk('6 juillet : aucun chevauchement', public.produits_chevauchements('s21-a','2026-07') = 0);
select pg_temp.chk('6 une même période en double n''est pas un chevauchement', public.produits_chevauchements('s21-a','2025-03') = 0);
select pg_temp.chk('6 décembre : aucune ligne métier en mesure', pg_temp.mois_sans_mesure('2026-12'));
select pg_temp.chk('6 décembre : les lignes de vente sont non_mesure et sans valeur (jamais une somme)', not exists (
  select 1 from jsonb_array_elements(public.produits_mesurer('s21-a','CAFE 250G','2026-12')) e
  where e->>'indicateur' in ('quantite_vendue','ca_ht','cout_pmp','marge_estimee_pmp','tva_taux')
    and (e->>'etat' <> 'non_mesure' or e->'valeur' <> 'null'::jsonb)));
select pg_temp.chk('6 décembre : la ligne chevauchements_imports vaut 1 et est partiel', (pg_temp.ligne('2026-12','chevauchements_imports')->>'valeur')::numeric = 1 and pg_temp.ligne('2026-12','chevauchements_imports')->>'etat' = 'partiel');
select pg_temp.chk('6 novembre : chevauchements_imports vaut 0 et est mesure', (pg_temp.ligne('2026-11','chevauchements_imports')->>'valeur')::numeric = 0 and pg_temp.ligne('2026-11','chevauchements_imports')->>'etat' = 'mesure');
select pg_temp.chk('6 février 2025 : couvert (28/28) mais chevauchement, donc aucune mesure', public.produits_jours_couverts('s21-a','2025-02') = 28 and pg_temp.mois_sans_mesure('2025-02'));
select pg_temp.chk('6 février 2025 : lot publié, jamais clos', (select periode_close from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode='2025-02' order by generation desc limit 1) is false);
select pg_temp.chk('6 février 2025 : incident « chevauchement d''imports » écrit', exists (select 1 from public.resultats_incidents where site_id='s21-a' and type = 'chevauchement d''imports' and detail like '%2025-02%'));
select pg_temp.chk('6 mars 2025 (période identique en double, terminé, couvert) : lot clos, sans incident', (select periode_close from public.resultats_lots where site_id='s21-a' and moteur='produits' and periode='2025-03' order by generation desc limit 1) is true
  and not exists (select 1 from public.resultats_incidents where site_id='s21-a' and detail like '%2025-03%'));
select pg_temp.chk('6 droits : anon ne peut pas appeler produits_chevauchements', pg_temp.refuse('anon','select public.produits_chevauchements(''s21-a'',''2026-12'')'));

-- 7 : cas réel de la Production (01/12) : S2 a publié novembre 10-30 en lot « constaté » (21 jours sur 30), puis S2.1 republie.
insert into public.sites (site_id, nom_entreprise, timezone) values ('s21-b','S21 B','America/Martinique');
insert into public.produits_perimetre (site_id, article) values ('s21-b','CAFE 250G');
insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s21-b','2026-11-10','2026-11-30','Epicerie','CAFE 250G',10,2.00,3.00,2.1,30.00,10.00);
do $$ declare r jsonb; p jsonb; begin
  r := public.resultats_reserver('produits');
  -- le lot hérité de S2 : publié constaté sans contrôle de couverture
  p := public.resultats_publier((r->>'tache_id')::uuid, (r->>'jeton')::uuid,
    jsonb_build_array(jsonb_build_object('indicateur','quantite','dimension','CAFE 250G','unite','unites','valeur',10,'etat','mesure')),
    '{}'::uuid[], true);
  insert into ctx values ('herite', p::text);
end $$;
select pg_temp.chk('7 le lot hérité est publié constaté', (select periode_close from public.resultats_lots where site_id='s21-b' and periode='2026-11' order by generation desc limit 1) is true);
-- un nouvel import du même mois (autre lot de lignes) demande une génération suivante
insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s21-b','2026-11-10','2026-11-30','Epicerie','CAFE 250G',1,2.00,3.00,2.1,3.00,1.00);
do $$ begin insert into ctx values ('t7', public.produits_traiter(50)::text); end $$;
select pg_temp.chk('7 une génération suivante est publiée', (select count(*) from public.resultats_lots where site_id='s21-b' and moteur='produits' and periode='2026-11') = 2);
select pg_temp.chk('7 la génération suivante est partielle et jamais close', (select periode_close from public.resultats_lots where site_id='s21-b' and moteur='produits' and periode='2026-11' order by generation desc limit 1) is false
  and exists (select 1 from public.resultats_lignes l join public.resultats_lots o on o.id=l.lot_id where o.site_id='s21-b' and o.periode='2026-11' and o.generation = (select max(generation) from public.resultats_lots where site_id='s21-b' and periode='2026-11') and l.etat='partiel'));
select pg_temp.chk('7 resultats_courant pointe vers la nouvelle génération', (select o.generation from public.resultats_courant c join public.resultats_lots o on o.id=c.lot_id where c.site_id='s21-b' and c.moteur='produits' and c.periode='2026-11' limit 1)
  = (select max(generation) from public.resultats_lots where site_id='s21-b' and moteur='produits' and periode='2026-11'));
select pg_temp.chk('7 le lot hérité reste en place (ajout seul)', exists (select 1 from public.resultats_lots where site_id='s21-b' and moteur='produits' and periode='2026-11' and periode_close is true));

do $$ declare ko int; tot int; begin
  select count(*) filter (where not ok), count(*) into ko, tot from v;
  raise notice 'VERDICT : % contrôles, % KO', tot, ko;
  if ko > 0 then raise exception 'VERDICT : % KO sur %', ko, tot; end if;
end $$;
rollback;
