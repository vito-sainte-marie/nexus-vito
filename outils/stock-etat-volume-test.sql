-- STOCK-ETAT-INDEX (#653) : volume FICTIF pour mesurer `nexus_stock_lire_etat_donnees` sur NEXUS Test.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO. Jamais sur Production.
-- Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test> -v confirmer_site=<le même> \
--        [-v nb_releves=28000] [-v part_avec_code_barres=0] [-v part_hors_produits=1] \
--        [-v nb_articles=2926] [-v nb_jours=9] [-v nb_produits=123] [-v nb_lignes_snapshot=5700] \
--        -f outils/stock-etat-volume-test.sql
--
-- Second volume : relancer avec -v nb_releves=56000. Le script est IDEMPOTENT : il retire d'abord
-- toutes ses lignes (même marqueur que outils/stock-etat-volume-retrait.sql), puis réécrit le jeu
-- complet, déterministe à la journée près (aucun random()).
--
-- MARQUEUR. Aucune table visée n'a de colonne libre pour une étiquette ; le marqueur `VOLUME-653`
-- est porté par des champs texte existants, et toute lecture ou suppression exige le site ET le
-- marqueur :
--   stock_releves                        categorie = 'VOLUME-653' et article like 'VOLUME-653 %'
--   inventaire_zone_produit              designation like 'VOLUME-653 %'
--   inventaire_categories                nom = 'VOLUME-653'
--   inventaire_zones                     code = 'volume-653' et nom = 'VOLUME-653'
--   inventaire_decenium_snapshots        stock_filename like 'VOLUME-653 %'
--   inventaire_decenium_snapshot_lignes  designation_brute like 'VOLUME-653 %', snapshot marqué
--
-- GARDE (le script s'arrête avant toute écriture si l'une échoue) :
--   G1. site_test est fourni et confirmer_site lui est identique (pas de faute de frappe silencieuse) ;
--   G2. l'identifiant contient « test » : un site réel n'est jamais visé ;
--   G3. le site existe dans `sites` ;
--   G4. le site ne porte AUCUN relevé de stock non marqué (Test : table vide au 18/12 selon Guardian ;
--       le site pilote en Production en porte des dizaines de milliers) ;
--   G5. toute la base porte moins de 1 000 relevés de stock non marqués : une base de Production est
--       refusée même si un site de test y existait.
--
-- VALEURS PAR DÉFAUT : celles que Guardian a mesurées en Production sur le site pilote, en lecture
-- seule et en agrégats seulement (outils/stock-etat-volume-mesure-part.sql, commentaire 7846771032
-- du 18/12). Aucune donnée réelle n'est lue ni recopiée par ce script.
--   part_avec_code_barres = 0 : aucun relevé ne porte de code-barres une fois nettoyé (mesuré : 0,000).
--   part_hors_produits = 1 : aucun article relevé ne correspond à un produit suivi (mesuré : 1,000) ;
--     aucun des nb_produits produits ne retrouve donc de relevé.
--   nb_articles = 2926 : articles distincts relevés (mesuré).
--   nb_jours = 9 : jours de relevé distincts (mesuré).
--   nb_releves = 28000 : ordre de grandeur mesuré (27 865) ; nb_produits = 123 (mesuré).
--   Aucun ex aequo sur l'ordre de la requête (mesuré : 0), voir FORME DU JEU.
--
-- SECOND JEU, MIXTE, OPTIONNEL (pas le jeu par défaut) : il sert à éprouver l'index I1 (bras
-- code-barres), qu'aucun relevé actuel n'emprunte. Par exemple :
--   -v part_avec_code_barres=0.5 -v part_hors_produits=0.9
-- donne des produits qui retrouvent leur relevé, par code-barres pour la moitié d'entre eux, par
-- désignation pour les autres, et des relevés hors produits dont la moitié porte un code-barres.
--
-- FORME DU JEU :
--   * nb_produits produits marqués, dont round(nb_produits × part_avec_code_barres) avec code-barres ;
--   * nb_articles articles distincts ; les nb_corresp premiers correspondent chacun à un produit,
--     nb_corresp = least(nb_produits, round(nb_articles × (1 - part_hors_produits))) ; les autres
--     sont « hors » produits, dont round(nb_hors × part_avec_code_barres) avec code-barres ;
--   * les relevés parcourent les articles dans l'ordre, passe après passe ; la passe p tombe le jour
--     p modulo nb_jours. Les articles qui correspondent à un produit sans code-barres portent la
--     désignation (casse et espaces variés, pour éprouver lower(btrim())), ceux qui correspondent à
--     un produit avec code-barres un code parfois entouré d'espaces (btrim) ;
--   * (releve_le, importe_le) est unique par article : importe_le ajoute la passe en minutes et
--     l'article en secondes ; aucun ex aequo sur l'ordre de la requête, donc un résultat qui ne
--     dépend pas du plan ;
--   * des snapshots Decenium quotidiens, une ligne par produit, nb_lignes_snapshot lignes en tout.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<identifiant du site de test> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<identifiant du site de test> est obligatoire.'; end $$;
\endif
\if :{?nb_releves}
\else
  \set nb_releves 28000
\endif
\if :{?part_avec_code_barres}
\else
  \set part_avec_code_barres 0
\endif
\if :{?part_hors_produits}
\else
  \set part_hors_produits 1
\endif
\if :{?nb_articles}
\else
  \set nb_articles 2926
\endif
\if :{?nb_jours}
\else
  \set nb_jours 9
\endif
\if :{?nb_produits}
\else
  \set nb_produits 123
\endif
\if :{?nb_lignes_snapshot}
\else
  \set nb_lignes_snapshot 5700
\endif

begin;
set local lock_timeout = '3s';

select set_config('volume653.site', :'site_test', true),
       set_config('volume653.confirmer', :'confirmer_site', true),
       set_config('volume653.nb_releves', :'nb_releves', true),
       set_config('volume653.part_cb', :'part_avec_code_barres', true),
       set_config('volume653.part_hors', :'part_hors_produits', true),
       set_config('volume653.nb_articles', :'nb_articles', true),
       set_config('volume653.nb_jours', :'nb_jours', true),
       set_config('volume653.nb_produits', :'nb_produits', true),
       set_config('volume653.nb_lignes', :'nb_lignes_snapshot', true);

do $$
declare
  c_marque constant text := 'VOLUME-653';
  v_site text := current_setting('volume653.site');
  v_confirmer text := current_setting('volume653.confirmer');
  v_nb_releves int := current_setting('volume653.nb_releves')::int;
  v_part_cb numeric := current_setting('volume653.part_cb')::numeric;
  v_part_hors numeric := current_setting('volume653.part_hors')::numeric;
  v_nb_articles int := current_setting('volume653.nb_articles')::int;
  v_nb_jours int := current_setting('volume653.nb_jours')::int;
  v_nb_produits int := current_setting('volume653.nb_produits')::int;
  v_nb_lignes int := current_setting('volume653.nb_lignes')::int;
  v_ancre timestamptz := date_trunc('day', now());
  v_zone uuid;
  v_categorie uuid;
  v_nb_cb_produits int;
  v_nb_corresp int;
  v_nb_cb_hors int;
  v_nb_passes int;
  v_nb_snapshots int;
  v_non_marques_site bigint;
  v_non_marques_base bigint;
  v_n bigint;
  v_n_cb bigint;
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
  -- G4
  select count(*) into v_non_marques_site from public.stock_releves s
   where s.site = v_site
     and not (s.categorie is not distinct from c_marque and s.article like c_marque || ' %');
  if v_non_marques_site > 0 then
    raise exception 'ARRET G4 : le site porte % releve(s) de stock non marque(s).', v_non_marques_site;
  end if;
  -- G5
  select count(*) into v_non_marques_base from public.stock_releves s
   where not (s.categorie is not distinct from c_marque and s.article like c_marque || ' %');
  if v_non_marques_base >= 1000 then
    raise exception 'ARRET G5 : la base porte % releves de stock non marques ; ce n''est pas NEXUS Test.', v_non_marques_base;
  end if;
  -- Bornes des paramètres
  if v_nb_releves not between 1 and 200000 then raise exception 'ARRET : nb_releves hors de [1, 200000].'; end if;
  if v_part_cb not between 0 and 1 then raise exception 'ARRET : part_avec_code_barres hors de [0, 1].'; end if;
  if v_part_hors not between 0 and 1 then raise exception 'ARRET : part_hors_produits hors de [0, 1].'; end if;
  if v_nb_articles not between 1 and 100000 then raise exception 'ARRET : nb_articles hors de [1, 100000].'; end if;
  if v_nb_jours not between 1 and 366 then raise exception 'ARRET : nb_jours hors de [1, 366].'; end if;
  if v_nb_produits not between 1 and 2000 then raise exception 'ARRET : nb_produits hors de [1, 2000].'; end if;
  if v_nb_lignes not between 0 and 100000 then raise exception 'ARRET : nb_lignes_snapshot hors de [0, 100000].'; end if;

  -- Retrait préalable : idempotence. Mêmes prédicats que outils/stock-etat-volume-retrait.sql.
  delete from public.inventaire_decenium_snapshot_lignes l
   where l.site = v_site and l.designation_brute like c_marque || ' %'
     and l.snapshot_id in (select s.id from public.inventaire_decenium_snapshots s
                            where s.site = v_site and s.stock_filename like c_marque || ' %');
  delete from public.inventaire_decenium_snapshots s
   where s.site = v_site and s.stock_filename like c_marque || ' %';
  delete from public.stock_releves s
   where s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %';
  delete from public.inventaire_zone_produit p
   where p.site = v_site and p.designation like c_marque || ' %';
  delete from public.inventaire_categories c
   where c.site = v_site and c.nom = c_marque;
  delete from public.inventaire_zones z
   where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;

  -- Zone, catégorie et produits marqués
  insert into public.inventaire_zones (site, code, nom)
  values (v_site, lower(c_marque), c_marque) returning id into v_zone;
  insert into public.inventaire_categories (site, nom, ordre_affichage)
  values (v_site, c_marque, 9999) returning id into v_categorie;

  v_nb_cb_produits := round(v_nb_produits * v_part_cb);
  insert into public.inventaire_zone_produit
    (site, designation, code_barres, source, categorie_id, zone_id, unite, ordre_affichage, actif, facteur_conditionnement)
  select v_site,
         c_marque || ' produit ' || lpad(a::text, 4, '0'),
         case when a <= v_nb_cb_produits then '0653' || lpad(a::text, 9, '0') end,
         'catalogue', v_categorie, v_zone, 'unité', 9000 + a, true, 1
    from generate_series(1, v_nb_produits) a;

  -- Relevés de stock : les articles dans l'ordre, passe après passe ; la passe k tombe le jour
  -- k modulo nb_jours. Les nb_corresp premiers articles correspondent aux produits de même rang.
  v_nb_corresp := least(v_nb_produits, round(v_nb_articles * (1 - v_part_hors)))::int;
  v_nb_cb_hors := round((v_nb_articles - v_nb_corresp) * v_part_cb);
  v_nb_passes := ceil(v_nb_releves::numeric / v_nb_articles);

  insert into public.stock_releves
    (site, releve_le, categorie, article, code_barres, quantite_theorique, quantite_reelle, importe_par, importe_le)
  select v_site,
         v_ancre - make_interval(days => v_nb_jours - g.k % v_nb_jours) + interval '6 hours',
         c_marque,
         case
           when g.a <= v_nb_corresp and g.a <= v_nb_cb_produits then c_marque || ' article ' || lpad(g.a::text, 4, '0')
           when g.a <= v_nb_corresp then
             case when g.k % 2 = 0 then upper(c_marque || ' produit ' || lpad(g.a::text, 4, '0')) || '  '
                  else c_marque || ' produit ' || lpad(g.a::text, 4, '0') end
           else c_marque || ' hors ' || lpad((g.a - v_nb_corresp)::text, 5, '0')
         end,
         case
           when g.a <= v_nb_corresp and g.a <= v_nb_cb_produits then
             case when g.k % 3 = 0 then ' ' || '0653' || lpad(g.a::text, 9, '0') || ' '
                  else '0653' || lpad(g.a::text, 9, '0') end
           when g.a <= v_nb_corresp then case when g.k % 4 = 0 then '' end
           when g.a - v_nb_corresp <= v_nb_cb_hors then '2653' || lpad((g.a - v_nb_corresp)::text, 9, '0')
           else case when g.k % 4 = 0 then '' end
         end,
         ((g.k * 7 + g.a * 3) % 60)::numeric,
         null, null,
         v_ancre - make_interval(days => v_nb_jours - g.k % v_nb_jours) + interval '7 hours'
           + make_interval(mins => g.k) + make_interval(secs => g.a)
    from (select i, (i - 1) / v_nb_articles as k, ((i - 1) % v_nb_articles) + 1 as a
            from generate_series(1, v_nb_releves) i) g;

  -- Snapshots Decenium quotidiens et leurs lignes (une par produit et par snapshot)
  v_nb_snapshots := ceil(v_nb_lignes::numeric / v_nb_produits);
  insert into public.inventaire_decenium_snapshots
    (site, stock_filename, stock_export_at, stock_export_time_source, stock_imported_at, sales_imported_at,
     snapshot_reference_at, confidence_level, status)
  select v_site, c_marque || ' snapshot ' || lpad(s::text, 4, '0'), t, 'file_metadata',
         t + interval '5 minutes', t + interval '5 minutes', t, 'haute',
         case when s = v_nb_snapshots then 'actif' else 'remplace' end
    from (select s, v_ancre - make_interval(days => v_nb_snapshots - s) + interval '8 hours' as t
            from generate_series(1, v_nb_snapshots) s) x;

  insert into public.inventaire_decenium_snapshot_lignes
    (snapshot_id, site, produit_id, designation_brute, code_barres_brut, quantite_stock, importe_le)
  select sn.id, v_site, p.id, p.designation, p.code_barres,
         ((p.ordre_affichage * 5 + extract(day from sn.snapshot_reference_at)::int) % 40)::numeric,
         sn.snapshot_reference_at + interval '5 minutes' + make_interval(secs => p.ordre_affichage - 9000)
    from public.inventaire_decenium_snapshots sn
    join public.inventaire_zone_produit p on p.site = v_site and p.designation like c_marque || ' %'
   where sn.site = v_site and sn.stock_filename like c_marque || ' %'
   order by sn.snapshot_reference_at desc, p.ordre_affichage
   limit v_nb_lignes;

  -- Compte rendu : nombres seulement
  select count(*), count(*) filter (where nullif(btrim(code_barres), '') is not null)
    into v_n, v_n_cb
    from public.stock_releves where site = v_site and categorie = c_marque and article like c_marque || ' %';
  raise notice 'VOLUME-653 : % produits (dont % avec un releve correspondant, par construction), % articles, % releves (dont % avec code-barres, part %), % passes sur % jours, % snapshots, % lignes de snapshot.',
    v_nb_produits, v_nb_corresp, v_nb_articles, v_n, v_n_cb, round(v_n_cb::numeric / greatest(v_n, 1), 3),
    v_nb_passes, least(v_nb_passes, v_nb_jours), v_nb_snapshots,
    (select count(*) from public.inventaire_decenium_snapshot_lignes where site = v_site and designation_brute like c_marque || ' %');
end
$$;

commit;

analyze public.stock_releves;
analyze public.inventaire_decenium_snapshot_lignes;
analyze public.inventaire_zone_produit;
