-- STOCK-ETAT-INDEX (#653) : retrait du volume FICTIF posé par outils/stock-etat-volume-test.sql.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO. Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test> -v confirmer_site=<le même> \
--        -f outils/stock-etat-volume-retrait.sql
--
-- Supprime TOUTES et SEULEMENT les lignes qui portent le marqueur `VOLUME-653` sur le site désigné
-- (prédicats identiques à ceux du script de volume), dans l'ordre des dépendances. Idempotent : une
-- seconde exécution ne supprime rien. Si une ligne non marquée dépend d'une ligne marquée (par
-- exemple un comptage saisi sur un produit fictif), la clé étrangère refuse la suppression et la
-- transaction entière est annulée : rien n'est retiré à moitié.
--
-- GARDE : G1 (site fourni et confirmé), G2 (« test » dans l'identifiant), G3 (site connu), comme
-- le script de volume. G4 et G5 n'ont pas lieu d'être ici : seules des lignes marquées sont visées.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<identifiant du site de test> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<identifiant du site de test> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';

select set_config('volume653.site', :'site_test', true),
       set_config('volume653.confirmer', :'confirmer_site', true);

do $$
declare
  c_marque constant text := 'VOLUME-653';
  v_site text := current_setting('volume653.site');
  v_confirmer text := current_setting('volume653.confirmer');
  v_lignes bigint; v_snapshots bigint; v_releves bigint; v_produits bigint; v_categories bigint; v_zones bigint;
begin
  -- G1
  if coalesce(btrim(v_site), '') = '' then
    raise exception 'ARRET G1 : site_test est vide.';
  end if;
  if v_confirmer is distinct from v_site then
    raise exception 'ARRET G1 : confirmer_site differe de site_test.';
  end if;
  -- G2
  if position('test' in lower(v_site)) = 0 then
    raise exception 'ARRET G2 : l''identifiant du site ne contient pas « test » ; aucun site reel n''est vise.';
  end if;
  -- G3
  if not exists (select 1 from public.sites where site_id = v_site) then
    raise exception 'ARRET G3 : site inconnu de la table sites.';
  end if;

  delete from public.inventaire_decenium_snapshot_lignes l
   where l.site = v_site and l.designation_brute like c_marque || ' %'
     and l.snapshot_id in (select s.id from public.inventaire_decenium_snapshots s
                            where s.site = v_site and s.stock_filename like c_marque || ' %');
  get diagnostics v_lignes = row_count;
  delete from public.inventaire_decenium_snapshots s
   where s.site = v_site and s.stock_filename like c_marque || ' %';
  get diagnostics v_snapshots = row_count;
  delete from public.stock_releves s
   where s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %';
  get diagnostics v_releves = row_count;
  delete from public.inventaire_zone_produit p
   where p.site = v_site and p.designation like c_marque || ' %';
  get diagnostics v_produits = row_count;
  delete from public.inventaire_categories c
   where c.site = v_site and c.nom = c_marque;
  get diagnostics v_categories = row_count;
  delete from public.inventaire_zones z
   where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;
  get diagnostics v_zones = row_count;

  raise notice 'VOLUME-653 retire : % lignes de snapshot, % snapshots, % releves, % produits, % categorie(s), % zone(s).',
    v_lignes, v_snapshots, v_releves, v_produits, v_categories, v_zones;
end
$$;

commit;
