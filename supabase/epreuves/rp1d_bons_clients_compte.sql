-- Épreuve RP-1d : bons clients en compte (piste), publiés par le moteur « produits ». Test seulement, sites et quarts fictifs,
-- tout est annulé en fin de transaction. Valeurs attendues écrites à la main, pas recalculées par le même code.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/rp1d_bons_clients_compte.sql  (base de Test, migration 20261212200000 appliquée)
-- Mutants (chacun doit rougir) : voir docs/deploiement/procedure-rp1d-production.md, section « Épreuve et mutants ».
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values
  ('rp1d-a','RP1D A','America/Martinique'), ('rp1d-b','RP1D B','America/Martinique'), ('rp1d-c','RP1D C','America/Martinique'),
  ('rp1d-d','RP1D D','America/Martinique'), ('rp1d-e','RP1D E','America/Martinique');

-- Un quart : site, jour d'octobre 2026, quart, bons piste, bons boutique, validation de la zone piste (true = validée).
create function pg_temp.q(p_site text, p_jour int, p_quart text, p_piste numeric, p_bout numeric, p_valide boolean) returns void language sql as $$
  insert into public.audits_caisse (site, date, quart, clients_compte_piste, clients_compte_boutique, valide_le_piste)
  values (p_site, make_date(2026, 10, p_jour), p_quart, p_piste, p_bout, case when p_valide then now() end) $$;
create function pg_temp.l(p_site text, p_per text, p_ind text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer_bons(p_site, p_per)) e where e->>'indicateur' = p_ind and e->>'dimension' = '@station' $$;
create function pg_temp.val(p_site text, p_per text, p_ind text) returns numeric language sql as $$
  select (pg_temp.l(p_site, p_per, p_ind)->>'valeur')::numeric $$;
create function pg_temp.etat(p_site text, p_per text, p_ind text) returns text language sql as $$
  select pg_temp.l(p_site, p_per, p_ind)->>'etat' $$;
create function pg_temp.courant(p_site text, p_per text, p_ind text) returns numeric language sql as $$
  select l.valeur from public.resultats_courant c join public.resultats_lignes l on l.lot_id = c.lot_id
   where c.site_id = p_site and c.moteur = 'produits' and c.periode = p_per and l.indicateur = p_ind and l.dimension = '@station' $$;
create function pg_temp.taches(p_site text, p_per text) returns bigint language sql as $$
  select count(*) from public.resultats_taches where site_id = p_site and moteur = 'produits' and periode = p_per and statut = 'publiee' $$;

-- ===== 1 et 5 : trois quarts validés (120, 80, 0 €) ; un montant de boutique de 999 € est ignoré
select pg_temp.q('rp1d-a', 1, 'matin', 120, 999, true);
select pg_temp.q('rp1d-a', 1, 'soir', 80, 0, true);
select pg_temp.q('rp1d-a', 2, 'matin', 0, 0, true);
select pg_temp.chk('1 trois quarts validés sur 2 jours = 200 €, « partiel » depuis RP-1d-bis (2 jours sur 31), 3 quarts sur 3',
  pg_temp.val('rp1d-a','2026-10','bons_clients_compte_piste') = 200 and pg_temp.etat('rp1d-a','2026-10','bons_clients_compte_piste') = 'partiel'
  and pg_temp.val('rp1d-a','2026-10','quarts_valides_piste') = 3 and pg_temp.val('rp1d-a','2026-10','quarts_piste') = 3);
select pg_temp.chk('5 les bons de la boutique (999 €) ne sont jamais lus', pg_temp.val('rp1d-a','2026-10','bons_clients_compte_piste') = 200);

-- ===== 2 : un quart non validé est exclu
select pg_temp.q('rp1d-b', 1, 'matin', 120, 0, true);
select pg_temp.q('rp1d-b', 1, 'soir', 80, 0, true);
select pg_temp.q('rp1d-b', 2, 'matin', 0, 0, true);
select pg_temp.q('rp1d-b', 2, 'soir', 40, 0, false);
select pg_temp.chk('2 un quart non validé (40 €) est exclu : 200 €, « partiel », 3 quarts validés sur 4',
  pg_temp.val('rp1d-b','2026-10','bons_clients_compte_piste') = 200 and pg_temp.etat('rp1d-b','2026-10','bons_clients_compte_piste') = 'partiel'
  and pg_temp.val('rp1d-b','2026-10','quarts_valides_piste') = 3 and pg_temp.val('rp1d-b','2026-10','quarts_piste') = 4);

-- ===== 3 : aucun quart validé : « non mesuré », jamais zéro
select pg_temp.q('rp1d-c', 1, 'matin', 50, 0, false);
select pg_temp.q('rp1d-c', 1, 'soir', 60, 0, false);
select pg_temp.chk('3 aucun quart validé : « non_mesure », sans valeur, 0 quart validé sur 2',
  pg_temp.etat('rp1d-c','2026-10','bons_clients_compte_piste') = 'non_mesure' and pg_temp.val('rp1d-c','2026-10','bons_clients_compte_piste') is null
  and pg_temp.val('rp1d-c','2026-10','quarts_valides_piste') = 0 and pg_temp.val('rp1d-c','2026-10','quarts_piste') = 2);
select pg_temp.chk('3 un mois sans aucun quart : « non_mesure », sans valeur',
  pg_temp.etat('rp1d-c','2026-09','bons_clients_compte_piste') = 'non_mesure' and pg_temp.val('rp1d-c','2026-09','bons_clients_compte_piste') is null);

-- ===== 4 : un quart dont la validation est à refaire est exclu
select pg_temp.q('rp1d-d', 1, 'matin', 70, 0, true);
select pg_temp.q('rp1d-d', 1, 'soir', 30, 0, true);
update public.audits_caisse set ecart_piste = coalesce(ecart_piste, 0) + 5 where site = 'rp1d-d' and date = '2026-10-01' and quart = 'matin';
select pg_temp.chk('4 le quart à revalider (70 €) est exclu : 30 €, « partiel », 1 quart validé sur 2',
  (select revalidation_requise_piste_le is not null from public.audits_caisse where site = 'rp1d-d' and quart = 'matin')
  and pg_temp.val('rp1d-d','2026-10','bons_clients_compte_piste') = 30 and pg_temp.etat('rp1d-d','2026-10','bons_clients_compte_piste') = 'partiel'
  and pg_temp.val('rp1d-d','2026-10','quarts_valides_piste') = 1 and pg_temp.val('rp1d-d','2026-10','quarts_piste') = 2);

-- ===== 7 : un mois sans aucun import de ventes publie ses bons, et son CA commercial reste « non mesuré »
select pg_temp.q('rp1d-e', 1, 'matin', 10, 0, true);
select pg_temp.q('rp1d-e', 1, 'soir', 15, 0, true);
select public.produits_traiter(500);
select pg_temp.chk('7 mois sans vente : les bons (10 + 15 = 25 €) sont publiés',
  pg_temp.courant('rp1d-e','2026-10','bons_clients_compte_piste') = 25 and pg_temp.courant('rp1d-e','2026-10','quarts_valides_piste') = 2);
select pg_temp.chk('7 mois sans vente : le CA commercial HT n''a aucune valeur (non mesuré)',
  coalesce(pg_temp.courant('rp1d-e','2026-10','ca_commercial_ht'), -1) = -1);

-- ===== 8 : un seul contrôle par heure et une seule tâche
select pg_temp.chk('8 un contrôle enregistré, une tâche publiée pour le mois',
  (select controles_n from public.produits_controles_bons where site_id = 'rp1d-e') = 1 and pg_temp.taches('rp1d-e','2026-10') = 1);
select public.produits_traiter(500);
select pg_temp.chk('8 le second passage, dans l''heure, ne contrôle pas : compteur inchangé, aucune tâche de plus',
  (select controles_n from public.produits_controles_bons where site_id = 'rp1d-e') = 1 and pg_temp.taches('rp1d-e','2026-10') = 1);

-- ===== 9 : un bon modifié après publication est repris, mais seulement après l'heure
update public.audits_caisse set clients_compte_piste = 12 where site = 'rp1d-e' and date = '2026-10-01' and quart = 'matin';
update public.produits_controles_bons set controle_le = now() - interval '2 hours' where site_id = 'rp1d-e';
select public.produits_traiter(500);
select pg_temp.chk('9 le bon passé de 10 à 12 € est repris au passage suivant : 27 €',
  pg_temp.courant('rp1d-e','2026-10','bons_clients_compte_piste') = 27 and pg_temp.taches('rp1d-e','2026-10') = 2
  and (select controles_n from public.produits_controles_bons where site_id = 'rp1d-e') = 2);
update public.audits_caisse set clients_compte_piste = 20 where site = 'rp1d-e' and date = '2026-10-01' and quart = 'matin';
select public.produits_traiter(500);
select pg_temp.chk('9 un second changement dans l''heure n''est pas vu : le résultat reste à 27 €',
  pg_temp.courant('rp1d-e','2026-10','bons_clients_compte_piste') = 27 and pg_temp.taches('rp1d-e','2026-10') = 2);
update public.produits_controles_bons set controle_le = now() - interval '2 hours' where site_id = 'rp1d-e';
select public.produits_traiter(500);
select pg_temp.chk('9 l''heure passée, le changement est repris : 35 €',
  pg_temp.courant('rp1d-e','2026-10','bons_clients_compte_piste') = 35 and pg_temp.taches('rp1d-e','2026-10') = 3);

-- ===== 6 : droits
select pg_temp.chk('6 les fonctions ne sont exécutables ni par anon ni par authenticated',
  not has_function_privilege('anon', 'public.produits_mesurer_bons(text,text)', 'execute')
  and not has_function_privilege('authenticated', 'public.produits_mesurer_bons(text,text)', 'execute')
  and not has_function_privilege('anon', 'public.produits_controler_bons(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.produits_controler_bons(text)', 'execute')
  and not has_function_privilege('anon', 'public.produits_traiter(int)', 'execute')
  and not has_function_privilege('authenticated', 'public.produits_traiter(int)', 'execute'));
select pg_temp.chk('6 la table de contrôle n''a aucun droit pour anon ni authenticated, RLS forcée',
  not exists (select 1 from unnest(array['select','insert','update','delete','truncate','references','trigger']) p
               where has_table_privilege('anon', 'public.produits_controles_bons', p) or has_table_privilege('authenticated', 'public.produits_controles_bons', p))
  and (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.produits_controles_bons'::regclass)
  and not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'produits_controles_bons'));
select pg_temp.chk('6 la table ne porte aucune donnée de vente ni de caisse : site, heure et compteur',
  (select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns
    where table_schema = 'public' and table_name = 'produits_controles_bons') = 'site_id,controle_le,controles_n');

-- ===== 10 : aucun trigger du moteur sur audits_caisse
select pg_temp.chk('10 aucun trigger de audits_caisse n''appelle une fonction produits_ ou resultats_',
  not exists (select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
               where t.tgrelid = 'public.audits_caisse'::regclass and not t.tgisinternal and (p.proname like 'produits\_%' or p.proname like 'resultats\_%')));
select pg_temp.chk('10 la liste des triggers de audits_caisse est celle d''avant le lot',
  (select string_agg(tgname, ',' order by tgname) from pg_trigger where tgrelid = 'public.audits_caisse'::regclass and not tgisinternal)
  = 'trg_audits_caisse_factures_differees,trg_audits_caisse_regularisations,trg_audits_caisse_revalidation,trg_normaliser_ecarts_caisse_aux_centimes');

select nom, case when ok then 'OK' else 'KO' end as resultat from v order by nom;
select count(*) filter (where not ok) as echecs, count(*) as total from v;
rollback;
