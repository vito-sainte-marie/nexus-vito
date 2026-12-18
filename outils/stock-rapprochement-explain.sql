-- STOCK-RAPPROCHEMENT, incrément « base » : mesure du plan de `nexus_stock_lire_etat_donnees` sur
-- NEXUS Test, après 20261219120000_stock_rapprochement.sql et le volume VOLUME-SR.
--
-- Lecture seule (transaction read only, annulée). Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -f outils/stock-rapprochement-explain.sql
--
-- Le script lit le corps de la fonction en base (pg_proc.prosrc), en donne l'empreinte md5 (à
-- comparer à celle de la fonction attendue), remplace le paramètre p_site par $1, le prépare et
-- l'explique :
--   1. explain (analyze, buffers) de la requête du corps : où va le temps, quels index servent
--      (I1, I3, I4 attendus ; I2 retiré par la migration) ;
--   2. explain (analyze, buffers) de l'appel de la fonction : la durée telle que l'écran la subit.
-- Trois passages de (2) pour une médiane. Aucune écriture.
--
-- Plafond de l'arbitrage A8 : 100 ms sur le site pilote. Un dépassement sur ce volume ouvre la
-- décision I5 (index sur products), que ce lot ne crée pas.

\set ON_ERROR_STOP on
\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET : -v site_test=<identifiant du site de test A> est obligatoire.'; end $$;
\endif

begin read only;
set local search_path = public;

select md5(p.prosrc) as md5_corps,
       replace(p.prosrc, 'p_site', '$1') as corps
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nexus_stock_lire_etat_donnees'
\gset

\echo md5 du corps : :md5_corps

prepare stock_rapprochement_corps(text) as :corps ;

explain (analyze, buffers, verbose off, costs on, timing on) execute stock_rapprochement_corps(:'site_test');

explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');
explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');
explain (analyze, buffers) select public.nexus_stock_lire_etat_donnees(:'site_test');

deallocate stock_rapprochement_corps;
rollback;
