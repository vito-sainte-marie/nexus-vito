-- STOCK-RAPPROCHEMENT-2 base : plan de `nexus_stock_lire_etat_donnees` sur NEXUS Test, après
-- 20261219130000_stock_rapprochement_articles.sql. Marqueur de série : VOLUME-SR2.
--
-- Lecture seule (transaction read only, annulée). Seul Guardian l'exécute :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -f outils/stock-rapprochement2-explain-test.sql
--
-- Gardes : G1 (fourni et confirmé), G2 (« test » dans l'identifiant), G3 (site connu).
-- Sortie : empreinte md5 du corps, nombre de liens et de lots stock_theorique du site, plan du corps
-- (dernier_export, articles_exportes, sl, I4, import_row_results par (batch_id, statut)), puis trois
-- appels pour une médiane. Plafond de durée : celui de l'arbitrage A8 (100 ms). I7 n'est posé que si
-- la lecture du dernier lot dépasse le bruit.

\set ON_ERROR_STOP on
\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site est obligatoire.'; end $$;
\endif

begin read only;
set local search_path = public;

select set_config('volumesr2.site', :'site_test', true), set_config('volumesr2.confirmer', :'confirmer_site', true);
do $$
begin
  if coalesce(btrim(current_setting('volumesr2.site')), '') = '' or current_setting('volumesr2.confirmer') is distinct from current_setting('volumesr2.site') then
    raise exception 'ARRET G1 : site vide ou confirmation differente.'; end if;
  if position('test' in lower(current_setting('volumesr2.site'))) = 0 then
    raise exception 'ARRET G2 : l''identifiant ne contient pas « test ».'; end if;
  if not exists (select 1 from public.sites where site_id = current_setting('volumesr2.site')) then
    raise exception 'ARRET G3 : site inconnu.'; end if;
end $$;

select md5(p.prosrc) as md5_corps, replace(p.prosrc, 'p_site', '$1') as corps
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nexus_stock_lire_etat_donnees'
\gset
\echo md5 du corps : :md5_corps

select (select count(*) from public.stock_rapprochement_articles where site = :'site_test') as nb_liens,
       (select count(*) from public.import_batches where site = :'site_test' and intention = 'stock_theorique' and statut = 'published') as nb_lots;

prepare stock_rapprochement2_corps(text) as :corps ;
explain (analyze, buffers, costs on, timing on) execute stock_rapprochement2_corps(:'site_test');
explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');
explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');
explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');
deallocate stock_rapprochement2_corps;
rollback;
