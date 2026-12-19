-- STOCK-RAPPROCHEMENT-2 base : retrait des lignes `VOLUME-SR2` (marqueur de
-- outils/stock-rapprochement2-volume-test.sql). Normalement inutile : ce script de volume finit par
-- ROLLBACK. À jouer sur Test seulement, par Guardian :
--
--   psql "$URL_TEST" -v site_test=<A> -v confirmer_site=<A> -v site_test_b=<B> -v confirmer_site_b=<B> \
--        -f outils/stock-rapprochement2-volume-retrait.sql
--
-- Gardes G1 (fournis, confirmés, différents), G2 (« test »), G3 (sites connus). Chaque suppression
-- exige le site ET le marqueur. Idempotent.

\set ON_ERROR_STOP on
\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site est obligatoire.'; end $$;
\endif
\if :{?site_test_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test_b est obligatoire.'; end $$;
\endif
\if :{?confirmer_site_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site_b est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';
select set_config('volumesr2.site', :'site_test', true), set_config('volumesr2.confirmer', :'confirmer_site', true),
       set_config('volumesr2.site_b', :'site_test_b', true), set_config('volumesr2.confirmer_b', :'confirmer_site_b', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR2';
  v_site text := current_setting('volumesr2.site');
  v_site_b text := current_setting('volumesr2.site_b');
  v_liens bigint; v_lots bigint; v_releves bigint; v_produits bigint; v_cats bigint; v_zones bigint;
begin
  if coalesce(btrim(v_site), '') = '' or current_setting('volumesr2.confirmer') is distinct from v_site
     or coalesce(btrim(v_site_b), '') = '' or current_setting('volumesr2.confirmer_b') is distinct from v_site_b or v_site = v_site_b then
    raise exception 'ARRET G1 : sites vides, non confirmes ou identiques.'; end if;
  if position('test' in lower(v_site)) = 0 or position('test' in lower(v_site_b)) = 0 then
    raise exception 'ARRET G2 : un identifiant ne contient pas « test ».'; end if;
  if not exists (select 1 from public.sites where site_id = v_site) or not exists (select 1 from public.sites where site_id = v_site_b) then
    raise exception 'ARRET G3 : site inconnu.'; end if;

  delete from public.stock_rapprochement_articles a
   where a.site in (v_site, v_site_b) and a.article like c_marque || ' %';
  get diagnostics v_liens = row_count;
  delete from public.import_batches b
   where b.site in (v_site, v_site_b) and b.intention = 'stock_theorique' and b.fichier_nom like c_marque || ' %';
  get diagnostics v_lots = row_count;
  delete from public.stock_releves s
   where s.site in (v_site, v_site_b) and s.categorie = c_marque and s.article like c_marque || ' %';
  get diagnostics v_releves = row_count;
  delete from public.inventaire_zone_produit p where p.site = v_site and p.designation like c_marque || ' %';
  get diagnostics v_produits = row_count;
  delete from public.inventaire_categories c where c.site = v_site and c.nom = c_marque;
  get diagnostics v_cats = row_count;
  delete from public.inventaire_zones z where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;
  get diagnostics v_zones = row_count;
  raise notice 'VOLUME-SR2 retire : % liens, % lots (lignes en cascade), % releves, % produits, % categorie(s), % zone(s).',
    v_liens, v_lots, v_releves, v_produits, v_cats, v_zones;
end $$;

commit;
