-- Épreuve RP-1d-bis : l'état « mesure » des bons clients en compte (piste) exige un mois terminé, tous ses jours couverts et tous
-- ses quarts validés. Test seulement, sites et quarts fictifs, tout est annulé en fin de transaction.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/rp1d_bis_bons_jours.sql  (base de Test, migration 20261213100000 appliquée)
-- Mutants (chacun doit rougir) : voir docs/deploiement/procedure-rp1d-production.md, section « RP-1d-bis ».
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;
insert into public.sites (site_id, nom_entreprise, timezone) values
  ('bis-a','BIS A','America/Martinique'), ('bis-b','BIS B','America/Martinique'), ('bis-c','BIS C','America/Martinique'),
  ('bis-d','BIS D','America/Martinique'), ('bis-e','BIS E','America/Martinique'), ('bis-f','BIS F','America/Martinique');
-- Un quart par jour du jour 1 au jour p_dernier d'un mois (mois AAAA-MM), bons 10 € ; p_valide : validé ou non.
create function pg_temp.jours(p_site text, p_mois text, p_dernier int, p_valide boolean) returns void language sql as $$
  insert into public.audits_caisse (site, date, quart, clients_compte_piste, clients_compte_boutique, valide_le_piste)
  select p_site, (p_mois || '-01')::date + g, 'matin', 10, 0, case when p_valide then now() end from generate_series(0, p_dernier - 1) g $$;
create function pg_temp.l(p_site text, p_per text, p_ind text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer_bons(p_site, p_per)) e where e->>'indicateur' = p_ind and e->>'dimension' = '@station' $$;
create function pg_temp.etat(p_site text, p_per text) returns text language sql as $$ select pg_temp.l(p_site, p_per, 'bons_clients_compte_piste')->>'etat' $$;
create function pg_temp.val(p_site text, p_per text, p_ind text) returns numeric language sql as $$ select (pg_temp.l(p_site, p_per, p_ind)->>'valeur')::numeric $$;

-- 1 : octobre 2026, terminé, 31 jours couverts, tous validés : « mesure ».
select pg_temp.jours('bis-a', '2026-10', 31, true);
select pg_temp.chk('1 mois terminé, 31 jours sur 31, tous les quarts validés : « mesure », 310 €',
  pg_temp.etat('bis-a','2026-10') = 'mesure' and pg_temp.val('bis-a','2026-10','bons_clients_compte_piste') = 310
  and pg_temp.val('bis-a','2026-10','jours_piste') = 31 and pg_temp.val('bis-a','2026-10','jours_du_mois_piste') = 31);
-- 2 : cas de juillet : 14 jours de données, tous les quarts validés : « partiel », jamais « mesure ».
select pg_temp.jours('bis-b', '2026-10', 14, true);
select pg_temp.chk('2 14 jours de données sur 31, tous validés : « partiel », 140 €, 14 jours sur 31',
  pg_temp.etat('bis-b','2026-10') = 'partiel' and pg_temp.val('bis-b','2026-10','bons_clients_compte_piste') = 140
  and pg_temp.val('bis-b','2026-10','jours_piste') = 14 and pg_temp.val('bis-b','2026-10','jours_du_mois_piste') = 31);
-- 3 : un jour sans aucun quart (30 jours sur 31), tous validés : « partiel ».
select pg_temp.jours('bis-c', '2026-10', 30, true);
select pg_temp.chk('3 un jour entier sans quart (30 sur 31) : « partiel »', pg_temp.etat('bis-c','2026-10') = 'partiel'
  and pg_temp.val('bis-c','2026-10','jours_piste') = 30);
-- 4 : 31 jours, un quart non validé : « partiel », la somme exclut ce quart.
select pg_temp.jours('bis-d', '2026-10', 31, true);
update public.audits_caisse set valide_le_piste = null where site = 'bis-d' and date = '2026-10-15';
select pg_temp.chk('4 31 jours, un quart non validé : « partiel », 300 €, 30 quarts validés sur 31',
  pg_temp.etat('bis-d','2026-10') = 'partiel' and pg_temp.val('bis-d','2026-10','bons_clients_compte_piste') = 300
  and pg_temp.val('bis-d','2026-10','quarts_valides_piste') = 30 and pg_temp.val('bis-d','2026-10','quarts_piste') = 31);
-- 5 : mois en cours : tous les jours du mois présents et validés, mais le mois n'est pas terminé : « partiel ».
select pg_temp.jours('bis-e', to_char(now() at time zone 'America/Martinique', 'YYYY-MM'),
  (date_trunc('month', now() at time zone 'America/Martinique')::date + interval '1 month')::date - date_trunc('month', now() at time zone 'America/Martinique')::date, true);
select pg_temp.chk('5 mois en cours, tous les jours et quarts validés : « partiel » (le mois n''est pas terminé)',
  pg_temp.etat('bis-e', to_char(now() at time zone 'America/Martinique', 'YYYY-MM')) = 'partiel');
-- 6 : aucun quart validé : « non_mesure », sans valeur.
select pg_temp.jours('bis-f', '2026-10', 31, false);
select pg_temp.chk('6 aucun quart validé : « non_mesure », sans valeur, 31 jours couverts',
  pg_temp.etat('bis-f','2026-10') = 'non_mesure' and pg_temp.val('bis-f','2026-10','bons_clients_compte_piste') is null
  and pg_temp.val('bis-f','2026-10','jours_piste') = 31);
-- 7 : l'empreinte voit un quart ajouté non validé (le mois passe de complet à partiel) et reste celle de RP-1a sans bon validé.
create temp table emp as select public.produits_empreinte_etat('bis-a','2026-10') as avant, public.produits_empreinte_etat('bis-f','2026-10') as sans_bon;
insert into public.audits_caisse (site, date, quart, clients_compte_piste, clients_compte_boutique, valide_le_piste)
  values ('bis-a', '2026-10-10', 'soir', 5, 0, null);
select pg_temp.chk('7 un quart ajouté non validé change l''empreinte et fait passer le mois de « mesure » à « partiel »',
  public.produits_empreinte_etat('bis-a','2026-10') <> (select avant from emp) and pg_temp.etat('bis-a','2026-10') = 'partiel');
select pg_temp.chk('7 sans aucun quart validé, l''empreinte ne porte aucun segment des bons (celle de RP-1a)',
  (select sans_bon from emp) = public.produits_empreinte_etat('bis-nul','2026-10'));
-- 8 : les lignes publiées sont les cinq attendues, rien d'autre.
select pg_temp.chk('8 cinq lignes publiées : bons, quarts validés, quarts, jours_piste, jours_du_mois_piste',
  (select string_agg(e->>'indicateur', ',' order by e->>'indicateur') from jsonb_array_elements(public.produits_mesurer_bons('bis-a','2026-10')) e)
  = 'bons_clients_compte_piste,jours_du_mois_piste,jours_piste,quarts_piste,quarts_valides_piste');
select pg_temp.chk('8 les droits restent fermés : mesurer et empreinte ni pour anon ni pour authenticated',
  not has_function_privilege('anon','public.produits_mesurer_bons(text,text)','execute')
  and not has_function_privilege('authenticated','public.produits_mesurer_bons(text,text)','execute')
  and not has_function_privilege('anon','public.produits_empreinte_etat(text,text)','execute')
  and not has_function_privilege('authenticated','public.produits_empreinte_etat(text,text)','execute'));
select nom, case when ok then 'OK' else 'KO' end as resultat from v order by nom;
select count(*) filter (where not ok) as echecs, count(*) as total from v;
rollback;
