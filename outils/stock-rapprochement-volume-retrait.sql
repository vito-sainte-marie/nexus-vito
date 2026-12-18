-- STOCK-RAPPROCHEMENT, incrément « base » : retrait du volume FICTIF posé par
-- outils/stock-rapprochement-volume-test.sql.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO. Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -v site_test_b=<second site de test B> -v confirmer_site_b=<le même> \
--        -f outils/stock-rapprochement-volume-retrait.sql
--
-- Supprime TOUTES et SEULEMENT les lignes qui portent le marqueur `VOLUME-SR` sur les deux sites
-- désignés (prédicats identiques à ceux du script de volume), dans l'ordre des dépendances.
-- Idempotent : une seconde exécution ne supprime rien. Si une ligne non marquée dépend d'une ligne
-- marquée, la clé étrangère refuse la suppression et la transaction entière est annulée.
--
-- La suppression des ventes fictives déclenche produits_retrait_demande (20261203110000 l.16-43) :
-- leurs périodes sont en l'an 2000, mois sans résultat publié, sans vente restante et sans bon
-- validé, et produits_demander_si_change n'y demande donc aucun calcul.
--
-- GARDE : G1 (sites fournis, confirmés, différents), G2 (« test » dans chaque identifiant), G3 (sites
-- connus), comme le script de volume. G4 et G5 n'ont pas lieu d'être : seules des lignes marquées
-- sont visées.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<identifiant du site de test A> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<identifiant du site de test A> est obligatoire.'; end $$;
\endif
\if :{?site_test_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test_b=<identifiant du second site de test> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site_b=<identifiant du second site de test> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';

select set_config('volumesr.site', :'site_test', true),
       set_config('volumesr.confirmer', :'confirmer_site', true),
       set_config('volumesr.site_b', :'site_test_b', true),
       set_config('volumesr.confirmer_b', :'confirmer_site_b', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR';
  v_site text := current_setting('volumesr.site');
  v_confirmer text := current_setting('volumesr.confirmer');
  v_site_b text := current_setting('volumesr.site_b');
  v_confirmer_b text := current_setting('volumesr.confirmer_b');
  v_lignes bigint; v_snapshots bigint; v_releves bigint; v_releves_b bigint; v_ventes bigint; v_ventes_b bigint;
  v_produits bigint; v_categories bigint; v_zones bigint;
begin
  -- G1
  if coalesce(btrim(v_site), '') = '' then
    raise exception 'ARRET G1 : site_test est vide.';
  end if;
  if v_confirmer is distinct from v_site then
    raise exception 'ARRET G1 : confirmer_site differe de site_test.';
  end if;
  if coalesce(btrim(v_site_b), '') = '' then
    raise exception 'ARRET G1 : site_test_b est vide.';
  end if;
  if v_confirmer_b is distinct from v_site_b then
    raise exception 'ARRET G1 : confirmer_site_b differe de site_test_b.';
  end if;
  if v_site_b = v_site then
    raise exception 'ARRET G1 : site_test_b doit differer de site_test.';
  end if;
  -- G2
  if position('test' in lower(v_site)) = 0 then
    raise exception 'ARRET G2 : l''identifiant du site ne contient pas « test » ; aucun site reel n''est vise.';
  end if;
  if position('test' in lower(v_site_b)) = 0 then
    raise exception 'ARRET G2 : l''identifiant du site B ne contient pas « test » ; aucun site reel n''est vise.';
  end if;
  -- G3
  if not exists (select 1 from public.sites where site_id = v_site) then
    raise exception 'ARRET G3 : site inconnu de la table sites.';
  end if;
  if not exists (select 1 from public.sites where site_id = v_site_b) then
    raise exception 'ARRET G3 : site B inconnu de la table sites.';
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
  delete from public.stock_releves s
   where s.site = v_site_b and s.categorie = c_marque and s.article like c_marque || ' %';
  get diagnostics v_releves_b = row_count;
  delete from public.products pr
   where pr.site = v_site and pr.categorie = c_marque and pr.article like c_marque || ' %';
  get diagnostics v_ventes = row_count;
  delete from public.products pr
   where pr.site = v_site_b and pr.categorie = c_marque and pr.article like c_marque || ' %';
  get diagnostics v_ventes_b = row_count;
  delete from public.inventaire_zone_produit p
   where p.site = v_site and p.designation like c_marque || ' %';
  get diagnostics v_produits = row_count;
  delete from public.inventaire_categories c
   where c.site = v_site and c.nom = c_marque;
  get diagnostics v_categories = row_count;
  delete from public.inventaire_zones z
   where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;
  get diagnostics v_zones = row_count;

  raise notice 'VOLUME-SR retire : % lignes de snapshot, % snapshots, % releves A, % releves B, % ventes A, % ventes B, % produits, % categorie(s), % zone(s).',
    v_lignes, v_snapshots, v_releves, v_releves_b, v_ventes, v_ventes_b, v_produits, v_categories, v_zones;
end
$$;

commit;
