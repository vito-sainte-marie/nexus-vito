-- STOCK-ETAT-INDEX (#653) : mesure des PARTS qui calibrent le volume fictif.
--
-- Lecture seule (transaction read only, annulée), agrégats seulement : aucune désignation, aucun
-- code-barres, aucune quantité n'est rendu. Le site est lu en paramètre :
--
--   psql "$URL" -v site=<identifiant> -f outils/stock-etat-volume-mesure-part.sql
--
-- Sur NEXUS Test, `stock_releves` est vide (Guardian, 18/12) : la requête n'y rend que des zéros.
-- La part utile est celle du site pilote en Production ; l'exécuter là est une lecture de
-- Production, qui exige le GO explicite de Frédéric. Ce script ne l'autorise pas.
--
-- Rendus :
--   releves, releves_avec_code_barres, part_avec_code_barres  -> paramètre part_avec_code_barres
--   articles_distincts, produits_suivis, part_articles_hors_produits -> paramètre part_hors_produits
--   jours_releves                                              -> profondeur d'historique
--   ex_aequo_ordre : groupes (clé de rapprochement, releve_le, importe_le) de plus d'une ligne parmi
--   les relevés retenus par la fonction ; s'il est non nul, le relevé choisi peut dépendre du plan.

\set ON_ERROR_STOP on
\if :{?site}
\else
  do $$ begin raise exception 'ARRET : -v site=<identifiant> est obligatoire.'; end $$;
\endif

begin read only;

with r as (
  select nullif(btrim(code_barres), '') cb, lower(btrim(article)) art, releve_le, importe_le
    from public.stock_releves
   where site = :'site' and quantite_theorique is not null
), p as (
  select code_barres, lower(btrim(designation)) des from public.inventaire_zone_produit where site = :'site'
), a as (
  select distinct coalesce(cb, '#' || art) cle from r
), retenus as (
  select coalesce(r.cb, '#' || r.art) cle, r.releve_le, r.importe_le
    from r
   where (r.cb is not null and r.cb in (select code_barres from p where code_barres is not null))
      or (r.cb is null and r.art in (select des from p where code_barres is null))
)
select
  (select count(*) from r) as releves,
  (select count(*) from r where cb is not null) as releves_avec_code_barres,
  round((select count(*) from r where cb is not null)::numeric / nullif((select count(*) from r), 0), 3) as part_avec_code_barres,
  (select count(*) from a) as articles_distincts,
  (select count(*) from p) as produits_suivis,
  round(1 - (select count(distinct cle) from retenus)::numeric / nullif((select count(*) from a), 0), 3) as part_articles_hors_produits,
  (select count(distinct releve_le::date) from r) as jours_releves,
  (select count(*) from (select 1 from retenus group by cle, releve_le, importe_le having count(*) > 1) x) as ex_aequo_ordre;

rollback;
