-- STOCK-RAPPROCHEMENT, incrément « base » : volume FICTIF pour éprouver et mesurer
-- `nexus_stock_lire_etat_donnees` après supabase/migrations/20261219120000_stock_rapprochement.sql.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO. Jamais sur Production.
-- Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -v site_test_b=<second site de test B> -v confirmer_site_b=<le même> \
--        [-v nb_releves=28000] [-v nb_articles=2926] [-v nb_jours=9] [-v nb_produits=123] \
--        [-v nb_lignes_ventes=20000] [-v nb_lignes_snapshot=5700] \
--        -f outils/stock-rapprochement-volume-test.sql
--
-- Le script est IDEMPOTENT : il retire d'abord toutes ses lignes (mêmes suppressions que
-- outils/stock-rapprochement-volume-retrait.sql), puis réécrit le jeu complet, déterministe à la
-- journée près (aucun random()).
--
-- AVANT : retirer le volume VOLUME-653 (outils/stock-etat-volume-retrait.sql) s'il est posé sur le
-- site A ou B ; ses relevés ne portent pas le marqueur VOLUME-SR et la garde G4 les refuserait.
--
-- MARQUEUR `VOLUME-SR`, porté par des champs texte existants ; toute lecture ou suppression exige le
-- site ET le marqueur :
--   stock_releves                        categorie = 'VOLUME-SR' et article like 'VOLUME-SR %'   (A et B)
--   products (ventes)                    categorie = 'VOLUME-SR' et article like 'VOLUME-SR %'   (A et B)
--   inventaire_zone_produit              designation like 'VOLUME-SR %'                          (A)
--   inventaire_categories                nom = 'VOLUME-SR'                                       (A)
--   inventaire_zones                     code = 'volume-sr' et nom = 'VOLUME-SR'                 (A)
--   inventaire_decenium_snapshots        stock_filename like 'VOLUME-SR %'                       (A)
--   inventaire_decenium_snapshot_lignes  designation_brute like 'VOLUME-SR %', snapshot marqué    (A)
--
-- DÉCLENCHEURS DE products. L'insertion déclenche produits_import_demande (20261201100000 l.384-415) :
-- il ne demande un calcul que pour un article du périmètre produits du site, ce qu'aucun article
-- `VOLUME-SR` n'est. La suppression déclenche produits_retrait_demande (20261203110000 l.16-43) : les
-- ventes fictives portent des périodes de l'an 2000, et produits_demander_si_change ne demande rien
-- pour un mois sans résultat publié, sans vente restante et sans bon validé. Aucun prix, chiffre
-- d'affaires ni marge n'est écrit (ca et marge prennent leur défaut 0).
--
-- GARDE (le script s'arrête avant toute écriture si l'une échoue) :
--   G1. site_test et site_test_b sont fournis, chacun confirmé, et différents l'un de l'autre ;
--   G2. chaque identifiant contient « test » : un site réel n'est jamais visé ;
--   G3. chaque site existe dans `sites` ;
--   G4. aucun des deux sites ne porte de relevé de stock non marqué ;
--   G5. toute la base porte moins de 1 000 relevés de stock non marqués : une base de Production est
--       refusée même si un site de test y existait.
--
-- VALEURS PAR DÉFAUT. nb_releves, nb_articles, nb_jours, nb_produits, nb_lignes_snapshot : celles que
-- Guardian a mesurées en Production sur le site pilote pour #653 (commentaire 7846771032 du 18/12),
-- agrégats seulement. nb_lignes_ventes = 20000 n'est PAS mesuré : c'est un ordre de grandeur à fixer
-- par Guardian (nombre de lignes de products du site pilote).
--
-- FORME DU JEU. Le produit de rang a (1 à nb_produits) porte la désignation 'VOLUME-SR produit a'
-- et tombe dans la classe (a - 1) modulo 7, qui fixe le rapprochement attendu :
--   0 CB      code-barres ; un relevé du site A porte ce code (parfois entouré d'espaces)
--             -> code_barres
--   1 CV      code-barres absent des relevés ; des ventes du site A portent ce code sous le nom
--             'VOLUME-SR vente a', et ce nom est relevé (espaces variés)        -> code_barres_ventes
--   2 AMB     comme CV, mais les ventes portent deux noms relevés, 'VOLUME-SR vente a' et
--             'VOLUME-SR vente a bis'                       -> ambigu, aucun stock importé rendu
--   3 NOM     sans code-barres ; la désignation est relevée, espaces variés  -> nom
--   4 NOM_CB  code-barres introuvable (ni relevé ni vente) ; la désignation est relevée -> nom
--   5 AUCUN   code-barres introuvable sur A. Sur le site B, une vente porte ce code sous le nom
--             d'un article relevé sur A ('VOLUME-SR hors 00001'), et un relevé porte la désignation.
--             Une requête qui oublierait le site sur products ou stock_releves le rapprocherait.
--             -> aucun
--   6 CASSE   sans code-barres ; la désignation n'est relevée qu'en capitales, sur A, et telle
--             quelle sur B -> aucun (arbitrage A2 : la casse distingue)
-- Les autres articles relevés sont 'VOLUME-SR hors n', jusqu'à nb_articles articles distincts.
-- Les relevés parcourent les articles dans l'ordre, passe après passe ; la passe k tombe le jour
-- k modulo nb_jours ; (releve_le, importe_le) est unique par article (aucun ex aequo).
-- Des ventes de remplissage 'VOLUME-SR vente hors n', code-barres propre, complètent nb_lignes_ventes.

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
\if :{?nb_releves}
\else
  \set nb_releves 28000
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
\if :{?nb_lignes_ventes}
\else
  \set nb_lignes_ventes 20000
\endif
\if :{?nb_lignes_snapshot}
\else
  \set nb_lignes_snapshot 5700
\endif

begin;
set local lock_timeout = '3s';

select set_config('volumesr.site', :'site_test', true),
       set_config('volumesr.confirmer', :'confirmer_site', true),
       set_config('volumesr.site_b', :'site_test_b', true),
       set_config('volumesr.confirmer_b', :'confirmer_site_b', true),
       set_config('volumesr.nb_releves', :'nb_releves', true),
       set_config('volumesr.nb_articles', :'nb_articles', true),
       set_config('volumesr.nb_jours', :'nb_jours', true),
       set_config('volumesr.nb_produits', :'nb_produits', true),
       set_config('volumesr.nb_ventes', :'nb_lignes_ventes', true),
       set_config('volumesr.nb_lignes', :'nb_lignes_snapshot', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR';
  v_site text := current_setting('volumesr.site');
  v_confirmer text := current_setting('volumesr.confirmer');
  v_site_b text := current_setting('volumesr.site_b');
  v_confirmer_b text := current_setting('volumesr.confirmer_b');
  v_nb_releves int := current_setting('volumesr.nb_releves')::int;
  v_nb_articles int := current_setting('volumesr.nb_articles')::int;
  v_nb_jours int := current_setting('volumesr.nb_jours')::int;
  v_nb_produits int := current_setting('volumesr.nb_produits')::int;
  v_nb_ventes int := current_setting('volumesr.nb_ventes')::int;
  v_nb_lignes int := current_setting('volumesr.nb_lignes')::int;
  v_ancre timestamptz := date_trunc('day', now());
  v_zone uuid;
  v_categorie uuid;
  v_nb_art_produits int;
  v_nb_hors int;
  v_nb_snapshots int;
  v_non_marques_site bigint;
  v_non_marques_base bigint;
  v_n bigint;
  v_n_ventes bigint;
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
  -- G4
  select count(*) into v_non_marques_site from public.stock_releves s
   where s.site in (v_site, v_site_b)
     and not (s.categorie is not distinct from c_marque and s.article like c_marque || ' %');
  if v_non_marques_site > 0 then
    raise exception 'ARRET G4 : les sites A et B portent % releve(s) de stock non marque(s).', v_non_marques_site;
  end if;
  -- G5
  select count(*) into v_non_marques_base from public.stock_releves s
   where not (s.categorie is not distinct from c_marque and s.article like c_marque || ' %');
  if v_non_marques_base >= 1000 then
    raise exception 'ARRET G5 : la base porte % releves de stock non marques ; ce n''est pas NEXUS Test.', v_non_marques_base;
  end if;
  -- Bornes des paramètres
  if v_nb_releves not between 1 and 200000 then raise exception 'ARRET : nb_releves hors de [1, 200000].'; end if;
  if v_nb_articles not between 1 and 100000 then raise exception 'ARRET : nb_articles hors de [1, 100000].'; end if;
  if v_nb_releves < v_nb_articles then raise exception 'ARRET : nb_releves doit couvrir chaque article au moins une fois.'; end if;
  if v_nb_jours not between 1 and 366 then raise exception 'ARRET : nb_jours hors de [1, 366].'; end if;
  if v_nb_produits not between 7 and 2000 then raise exception 'ARRET : nb_produits hors de [7, 2000].'; end if;
  if v_nb_ventes not between 0 and 500000 then raise exception 'ARRET : nb_lignes_ventes hors de [0, 500000].'; end if;
  if v_nb_lignes not between 0 and 100000 then raise exception 'ARRET : nb_lignes_snapshot hors de [0, 100000].'; end if;

  -- Retrait préalable : idempotence. Mêmes suppressions que outils/stock-rapprochement-volume-retrait.sql.
  delete from public.inventaire_decenium_snapshot_lignes l
   where l.site = v_site and l.designation_brute like c_marque || ' %'
     and l.snapshot_id in (select s.id from public.inventaire_decenium_snapshots s
                            where s.site = v_site and s.stock_filename like c_marque || ' %');
  delete from public.inventaire_decenium_snapshots s
   where s.site = v_site and s.stock_filename like c_marque || ' %';
  delete from public.stock_releves s
   where s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %';
  delete from public.stock_releves s
   where s.site = v_site_b and s.categorie = c_marque and s.article like c_marque || ' %';
  delete from public.products pr
   where pr.site = v_site and pr.categorie = c_marque and pr.article like c_marque || ' %';
  delete from public.products pr
   where pr.site = v_site_b and pr.categorie = c_marque and pr.article like c_marque || ' %';
  delete from public.inventaire_zone_produit p
   where p.site = v_site and p.designation like c_marque || ' %';
  delete from public.inventaire_categories c
   where c.site = v_site and c.nom = c_marque;
  delete from public.inventaire_zones z
   where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque;

  -- Zone, catégorie et produits suivis, site A
  insert into public.inventaire_zones (site, code, nom)
  values (v_site, lower(c_marque), c_marque) returning id into v_zone;
  insert into public.inventaire_categories (site, nom, ordre_affichage)
  values (v_site, c_marque, 9999) returning id into v_categorie;

  insert into public.inventaire_zone_produit
    (site, designation, code_barres, source, categorie_id, zone_id, unite, ordre_affichage, actif, facteur_conditionnement)
  select v_site,
         c_marque || ' produit ' || lpad(a::text, 4, '0'),
         case when (a - 1) % 7 in (0, 1, 2, 4, 5) then '0719' || lpad(a::text, 9, '0') end,
         'catalogue', v_categorie, v_zone, 'unité', 9000 + a, true, 1
    from generate_series(1, v_nb_produits) a;

  -- Articles relevés sur A, dans l'ordre : ceux des produits (par classe), puis les « hors ».
  create temp table volumesr_articles (j int primary key, article text not null, cb text, varie boolean not null) on commit drop;
  insert into volumesr_articles (j, article, cb, varie)
  select row_number() over (order by x.a, x.o)::int, x.article, x.cb, x.varie
    from (
      select a, 1 o, c_marque || ' article ' || lpad(a::text, 4, '0') article, '0719' || lpad(a::text, 9, '0') cb, false varie
        from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 0
      union all
      select a, 1, c_marque || ' vente ' || lpad(a::text, 4, '0'), null, true
        from generate_series(1, v_nb_produits) a where (a - 1) % 7 in (1, 2)
      union all
      select a, 2, c_marque || ' vente ' || lpad(a::text, 4, '0') || ' bis', null, true
        from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 2
      union all
      select a, 1, c_marque || ' produit ' || lpad(a::text, 4, '0'), null, true
        from generate_series(1, v_nb_produits) a where (a - 1) % 7 in (3, 4)
      union all
      select a, 1, upper(c_marque || ' produit ' || lpad(a::text, 4, '0')), null, false
        from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 6
    ) x;
  select count(*) into v_nb_art_produits from volumesr_articles;
  v_nb_hors := v_nb_articles - v_nb_art_produits;
  if v_nb_hors < 1 then
    raise exception 'ARRET : nb_articles (%) doit depasser les % articles des produits.', v_nb_articles, v_nb_art_produits;
  end if;
  insert into volumesr_articles (j, article, cb, varie)
  select v_nb_art_produits + n, c_marque || ' hors ' || lpad(n::text, 5, '0'),
         case when n % 2 = 0 then '2719' || lpad(n::text, 9, '0') end, true
    from generate_series(1, v_nb_hors) n;

  -- Relevés de stock, site A
  insert into public.stock_releves
    (site, releve_le, categorie, article, code_barres, quantite_theorique, quantite_reelle, importe_par, importe_le)
  select v_site,
         v_ancre - make_interval(days => v_nb_jours - g.k % v_nb_jours) + interval '6 hours',
         c_marque,
         case when ar.varie and g.k % 2 = 0 then replace(ar.article, ' ', '  ') || ' ' else ar.article end,
         case when ar.cb is not null and g.k % 3 = 0 then ' ' || ar.cb || ' '
              when ar.cb is null and g.k % 4 = 0 then ''
              else ar.cb end,
         ((g.k * 7 + g.j * 3) % 60)::numeric,
         null, null,
         v_ancre - make_interval(days => v_nb_jours - g.k % v_nb_jours) + interval '7 hours'
           + make_interval(mins => g.k) + make_interval(secs => g.j)
    from (select i, (i - 1) / v_nb_articles as k, ((i - 1) % v_nb_articles) + 1 as j
            from generate_series(1, v_nb_releves) i) g
    join volumesr_articles ar on ar.j = g.j;

  -- Relevés de stock, site B : la désignation exacte des produits AUCUN et CASSE de A.
  insert into public.stock_releves
    (site, releve_le, categorie, article, code_barres, quantite_theorique, quantite_reelle, importe_par, importe_le)
  select v_site_b, v_ancre - interval '1 day' + interval '6 hours', c_marque,
         c_marque || ' produit ' || lpad(a::text, 4, '0'), null, 1, null, null,
         v_ancre - interval '1 day' + interval '7 hours' + make_interval(secs => a)
    from generate_series(1, v_nb_produits) a where (a - 1) % 7 in (5, 6);

  -- Ventes, site A : les noms des produits CV et AMB sous leur code-barres, un mois de l'an 2000
  -- par ligne, espaces variés ; puis le remplissage.
  insert into public.products (site, periode_debut, periode_fin, categorie, article, code_barres, quantite)
  select v_site, make_date(2000, m, 1), (make_date(2000, m, 1) + interval '1 month - 1 day')::date, c_marque,
         case when m % 2 = 0 then v.article || '  ' else v.article end,
         case when m % 3 = 0 then ' ' || v.cb || ' ' else v.cb end,
         1
    from (select c_marque || ' vente ' || lpad(a::text, 4, '0') article, '0719' || lpad(a::text, 9, '0') cb
            from generate_series(1, v_nb_produits) a where (a - 1) % 7 in (1, 2)
          union all
          select c_marque || ' vente ' || lpad(a::text, 4, '0') || ' bis', '0719' || lpad(a::text, 9, '0')
            from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 2) v
   cross join generate_series(1, 12) m;
  select count(*) into v_n_ventes from public.products pr
   where pr.site = v_site and pr.categorie = c_marque and pr.article like c_marque || ' %';
  insert into public.products (site, periode_debut, periode_fin, categorie, article, code_barres, quantite)
  select v_site, make_date(2000, 1 + n % 12, 1), (make_date(2000, 1 + n % 12, 1) + interval '1 month - 1 day')::date, c_marque,
         c_marque || ' vente hors ' || lpad(n::text, 6, '0'), '3719' || lpad(n::text, 9, '0'), 1
    from generate_series(1, greatest(v_nb_ventes - v_n_ventes, 0)::int) n;

  -- Ventes, site B : le code-barres des produits AUCUN de A sous le nom d'un article relevé sur A.
  insert into public.products (site, periode_debut, periode_fin, categorie, article, code_barres, quantite)
  select v_site_b, make_date(2000, 1, 1), make_date(2000, 1, 31), c_marque,
         c_marque || ' hors 00001', '0719' || lpad(a::text, 9, '0'), 1
    from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 5;

  -- Snapshots Decenium quotidiens et leurs lignes (une par produit et par snapshot), site A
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
  select count(*) into v_n from public.stock_releves
   where site = v_site and categorie = c_marque and article like c_marque || ' %';
  raise notice 'VOLUME-SR : % produits (7 classes), % articles dont % lies aux produits, % releves sur A, % releves sur B, % ventes sur A, % ventes sur B, % snapshots, % lignes de snapshot.',
    v_nb_produits, v_nb_articles, v_nb_art_produits, v_n,
    (select count(*) from public.stock_releves where site = v_site_b and categorie = c_marque and article like c_marque || ' %'),
    (select count(*) from public.products where site = v_site and categorie = c_marque and article like c_marque || ' %'),
    (select count(*) from public.products where site = v_site_b and categorie = c_marque and article like c_marque || ' %'),
    v_nb_snapshots,
    (select count(*) from public.inventaire_decenium_snapshot_lignes where site = v_site and designation_brute like c_marque || ' %');
end
$$;

commit;

analyze public.stock_releves;
analyze public.products;
analyze public.inventaire_decenium_snapshot_lignes;
analyze public.inventaire_zone_produit;
