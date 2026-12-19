-- STOCK-RAPPROCHEMENT-2, incrément E0 : retrait EXACT du jeu posé par outils/stock-rapprochement2-ecran-jeu-test.sql.
-- Supprime TOUTES et SEULEMENT les lignes qui portent le marqueur `VOLUME-SR2-ECRAN` sur le site désigné.
-- À jouer sur Test uniquement, par Guardian, quand la recette visuelle est terminée :
--
--   psql "$URL_TEST" -v site_test=<site de test> -v confirmer_site=<le même> \
--        -f outils/stock-rapprochement2-ecran-jeu-retrait.sql
--
-- Gardes : G1 (site fourni et confirmé), G2 (« test » dans l'identifiant), G3 (site connu). Chaque suppression
-- exige le site ET le marqueur. Idempotent. Les lignes de résultat d'import partent avec leur lot (cascade).
-- Si une ligne non marquée dépend d'une ligne marquée, la clé étrangère refuse et tout est annulé.

\set ON_ERROR_STOP on
\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';
select set_config('volumesr2ecran.site', :'site_test', true), set_config('volumesr2ecran.confirmer', :'confirmer_site', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR2-ECRAN';
  v_site text := current_setting('volumesr2ecran.site');
  v_liens bigint; v_lots bigint; v_releves bigint; v_produits bigint; v_cats bigint; v_zones bigint;
begin
  if coalesce(btrim(v_site), '') = '' or current_setting('volumesr2ecran.confirmer') is distinct from v_site then
    raise exception 'ARRET G1 : site vide ou confirmation differente.'; end if;
  if position('test' in lower(v_site)) = 0 then raise exception 'ARRET G2 : « test » absent de l''identifiant.'; end if;
  if not exists (select 1 from public.sites where site_id = v_site) then raise exception 'ARRET G3 : site inconnu.'; end if;

  delete from public.stock_rapprochement_articles a where a.site = v_site and a.article like c_marque || ' %';
  get diagnostics v_liens = row_count;
  delete from public.import_batches b where b.site = v_site and b.intention = 'stock_theorique' and b.fichier_nom like c_marque || ' %';
  get diagnostics v_lots = row_count;
  delete from public.stock_releves s where s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %';
  get diagnostics v_releves = row_count;
  delete from public.inventaire_zone_produit p where p.site = v_site and p.designation like c_marque || ' %';
  get diagnostics v_produits = row_count;
  delete from public.inventaire_categories c where c.site = v_site and c.nom = c_marque;
  get diagnostics v_cats = row_count;
  delete from public.inventaire_zones z where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;
  get diagnostics v_zones = row_count;
  raise notice '% retire : % lien(s), % lot(s) (lignes en cascade), % releve(s), % produit(s), % categorie(s), % zone(s).',
    c_marque, v_liens, v_lots, v_releves, v_produits, v_cats, v_zones;
end $$;

commit;
