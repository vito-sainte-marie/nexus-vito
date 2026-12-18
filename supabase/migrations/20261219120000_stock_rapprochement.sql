-- STOCK-RAPPROCHEMENT, incrément « base ».
-- Fiche : docs/conception/stock-rapprochement-fiche-conception.md (PR #669), revue de Guardian 7851763589.
--
-- Ce que fait la migration :
--   1. Remplace le corps de public.nexus_stock_lire_etat_donnees(p_site text). Le corps est celui de
--      20260831134506_stock_rpc_optimisee_sans_vue_lente.sql (renommé par 20260904175723 l.88-89), recopié à
--      l'identique sauf le relevé d'import `si`, remplacé par trois accès dans cet ordre :
--        sa : relevé portant le code-barres du produit suivi (branche a, inchangée) ;
--        cv : noms d'articles des ventes du site (products) portant ce code-barres et présents dans un relevé
--             du site (branche b) ; deux noms ou plus = ambigu, aucun stock importé n'est rendu ;
--        sn : relevé du site dont le nom normalisé égale le nom trouvé en (b), à défaut la désignation
--             (branche c, ouverte à tout produit non rapproché par a ou b, arbitrage A1).
--      Normalisation des noms : public.produits_norm_nom (20261201100000 l.136-140), sensible à la casse
--      (arbitrage A2 : lower() retiré, assumé).
--      Clé nouvelle `rapprochement` : code_barres, code_barres_ventes, ambigu, nom, aucun (A10). Les 35 clés
--      existantes sont inchangées.
--   2. Crée I4 (site, produits_norm_nom(article)) sur stock_releves, puis supprime I2 de 20261216120000 l.63-65,
--      que plus aucune requête ne lit (A8). I1 et I3 sont conservés. Crée I5 (site, nullif(btrim(code_barres),''))
--      partiel sur products : l'accès cv joint products par cette expression, que rien n'indexait (mesure de
--      Guardian 7853912748 : 4,5 s sans I5 contre un plafond de 100 ms). Le corps de la fonction ne change pas.
--   3. Réaffirme les trois revokes de 20260904175723 l.91-93. Aucun grant : `create or replace` garde le
--      propriétaire et l'ACL (service_role garde EXECUTE).
--
-- SECURITY DEFINER avec row_security=off : la RLS ne filtre rien ici. Chaque table lue est donc filtrée par
-- p_site dans la requête, products compris (exigence de Guardian, épreuve statique et mutant « ventes d'un
-- autre site »). inventaire_decenium_snapshots est lue par sa clé depuis une ligne déjà filtrée par site,
-- comme dans le corps d'origine.
--
-- Rejouable sur une base où la version précédente (sans I5) est déjà appliquée : create or replace,
-- create index if not exists, drop index if exists, revokes idempotents. Seul I5 est alors créé.
--
-- Retour arrière : supabase/retours/20261219120000_retour_stock_rapprochement.sql.

set local lock_timeout = '3s';

create or replace function public.nexus_stock_lire_etat_donnees(p_site text)
returns jsonb
language sql
stable
security definer
set search_path=public
set row_security=off
set statement_timeout='8s'
as $$
with produits as (
  select p.id produit_id,p.site,p.designation,p.code_barres,p.categorie_id,c.nom categorie,p.unite,p.actif
  from inventaire_zone_produit p left join inventaire_categories c on c.id=p.categorie_id
  where p.site=p_site
), zones_att as (
  select categorie_id,count(*)::int nb from inventaire_categories_zones_stock where site=p_site and actif=true group by categorie_id
), loc_zone as (
  select distinct on (r.produit_id,r.zone_id) r.produit_id,r.zone_id,r.quantite_base,r.releve_le,r.id
  from inventaire_stock_localise_releves r where r.site=p_site
  order by r.produit_id,r.zone_id,r.releve_le desc,r.created_at desc
), loc as (
  select l.produit_id,sum(l.quantite_base+coalesce(m.delta,0)) stock,max(l.releve_le) releve_le,count(*)::int nb
  from loc_zone l left join lateral (
    select sum(case when x.zone_destination_id=l.zone_id then x.quantite when x.zone_source_id=l.zone_id then -x.quantite else 0 end) delta
    from inventaire_mouvements x where x.site=p_site and x.produit_id=l.produit_id and x.type_mouvement='transfert' and coalesce(x.statut_validation,'valide')='valide' and x.cree_le>l.releve_le and (x.zone_source_id=l.zone_id or x.zone_destination_id=l.zone_id)
  ) m on true group by l.produit_id
), comptage as (
  select distinct on (c.produit_id) c.produit_id,c.quantite stock,c.compte_le releve_le,c.id
  from inventaire_comptages c where c.site=p_site and c.statut='valide' and c.source='manuel' and c.type_comptage in ('ouverture','intermediaire','cloture','recomptage_manager')
  order by c.produit_id,c.compte_le desc,c.created_at desc
), base as (
 select p.*,coalesce(z.nb,0) nb_att,coalesce(l.nb,0) nb_loc,l.stock loc_stock,l.releve_le loc_le,c.stock count_stock,c.releve_le count_le,c.id count_id,
   coalesce(sa.quantite_theorique,sn.quantite_theorique) imp_stock,coalesce(sa.releve_le,sn.releve_le) imp_le,coalesce(sa.id,sn.id) imp_id,
   case when sa.id is not null then 'code_barres' when cv.nb_noms>1 then 'ambigu' when cv.nb_noms=1 then 'code_barres_ventes' when sn.id is not null then 'nom' else 'aucun' end rapprochement,
   ss.quantite_stock snap_stock,ss.theorique_le snap_le,ss.snapshot_id,ss.confidence_level
 from produits p
 left join zones_att z on z.categorie_id=p.categorie_id
 left join loc l on l.produit_id=p.produit_id
 left join comptage c on c.produit_id=p.produit_id
 left join lateral (
   select s.quantite_theorique,s.releve_le,s.id from stock_releves s
   where s.site=p_site and s.quantite_theorique is not null
     and p.code_barres is not null and nullif(btrim(s.code_barres),'')=p.code_barres
   order by s.releve_le desc,s.importe_le desc limit 1
 ) sa on true
 left join lateral (
   select count(*)::int nb_noms,min(x.nom) nom from (
     select distinct produits_norm_nom(pr.article) nom from products pr
     where sa.id is null and pr.site=p_site
       and nullif(btrim(pr.code_barres),'')=nullif(btrim(p.code_barres),'')
       and produits_norm_nom(pr.article)<>''
       and exists (
         select 1 from stock_releves s2
         where s2.site=p_site and s2.quantite_theorique is not null
           and produits_norm_nom(s2.article)=produits_norm_nom(pr.article)
       )
   ) x
 ) cv on true
 left join lateral (
   select s.quantite_theorique,s.releve_le,s.id from stock_releves s
   where sa.id is null and cv.nb_noms<=1 and s.site=p_site and s.quantite_theorique is not null
     and produits_norm_nom(s.article)=case when cv.nb_noms=1 then cv.nom else nullif(produits_norm_nom(p.designation),'') end
   order by s.releve_le desc,s.importe_le desc limit 1
 ) sn on true
 left join lateral (
   select l.quantite_stock,coalesce(s.snapshot_reference_at,s.stock_export_at,l.importe_le) theorique_le,s.id snapshot_id,s.confidence_level
   from inventaire_decenium_snapshot_lignes l join inventaire_decenium_snapshots s on s.id=l.snapshot_id
   where l.site=p_site and l.produit_id=p.produit_id and l.quantite_stock is not null and coalesce(s.status,'') not in ('annule','supprime','failed','erreur')
   order by coalesce(s.snapshot_reference_at,s.stock_export_at,l.importe_le) desc,l.importe_le desc limit 1
 ) ss on true
), n as (
 select b.*,
   (nb_att>0 and nb_loc>=nb_att) loc_complet,
   case when nb_att>0 and nb_loc>=nb_att and (count_le is null or loc_le>=count_le) then loc_stock else count_stock end reel,
   case when nb_att>0 and nb_loc>=nb_att and (count_le is null or loc_le>=count_le) then loc_le else count_le end reel_le,
   case when nb_att>0 and nb_loc>=nb_att and (count_le is null or loc_le>=count_le) then 'inventaire_localise' when count_stock is not null then 'inventaire_physique' end reel_source,
   case when snap_stock is not null and (imp_le is null or snap_le>=imp_le) then snap_stock else imp_stock end theo,
   case when snap_stock is not null and (imp_le is null or snap_le>=imp_le) then snap_le else imp_le end theo_le,
   case when snap_stock is not null and (imp_le is null or snap_le>=imp_le) then 'decenium_snapshot' when imp_stock is not null then 'import_stock' end theo_source
 from base b
)
select coalesce(jsonb_agg(jsonb_build_object(
 'produit_id',produit_id,'site',site,'designation',designation,'code_barres',code_barres,'categorie_id',categorie_id,'categorie',categorie,'unite',unite,'actif',actif,
 'stock_reel',reel,'stock_reel_observe',reel,'stock_reel_le',reel_le,'stock_reel_observe_le',reel_le,'stock_reel_source',reel_source,
 'stock_theorique',theo,'stock_theorique_le',theo_le,'stock_theorique_source',theo_source,
 'ecart_reel_theorique',case when reel is not null and theo is not null then reel-theo end,
 'ecart_brut_non_aligne',case when reel is not null and theo is not null then reel-theo end,
 'delta_t_secondes',case when reel_le is not null and theo_le is not null then abs(extract(epoch from reel_le-theo_le))::bigint end,
 'comparaison_fiable',coalesce(reel is not null and theo is not null and reel_le is not null and theo_le is not null and abs(extract(epoch from reel_le-theo_le))<=900,false),
 'ecart_reference',case when reel is not null and theo is not null and reel_le is not null and theo_le is not null and abs(extract(epoch from reel_le-theo_le))<=900 then reel-theo end,
 'stock_reference',coalesce(reel,theo),'stock_reference_nature',case when reel is not null then 'reel' when theo is not null then 'theorique' else 'indisponible' end,
 'stock_reference_le',coalesce(reel_le,theo_le),'stock_localise_complet',loc_complet,'nb_zones_relevees',nb_loc,'nb_zones_attendues',nb_att,
 'stock_reel_comptage_id',count_id,'stock_theorique_import_id',imp_id,'stock_theorique_snapshot_id',snapshot_id,'confiance_snapshot',confidence_level,
 'stock_reference_confiance',case when reel is not null and reel_le>=now()-interval '15 min' then 'haute' when reel is not null and reel_le>=now()-interval '24 hour' then 'moyenne' when reel is not null then 'ancienne' when theo is not null then 'theorique' else 'insuffisante' end,
 'stock_reference_statut',case when reel is not null and reel_le>=now()-interval '15 min' then 'observe_recent' when reel is not null and reel_le>=now()-interval '24 hour' then 'observe_du_jour' when reel is not null then 'observe_ancien' when theo is not null then 'theorique_seul' else 'indisponible' end,
 'transferts_internes_integres',reel_source='inventaire_localise','calcule_le',now(),
 'rapprochement',rapprochement
 ) order by designation),'[]'::jsonb) from n;
$$;

-- I4 avant le retrait d'I2 : l'expression est exactement celle de la requête (sn, et l'exists de cv).
create index if not exists idx_stock_releves_site_article_norm_nom
  on public.stock_releves (site, (public.produits_norm_nom(article)));

drop index if exists public.idx_stock_releves_site_article_norm;

-- I5 : l'expression et le prédicat sont exactement ceux de la jointure de cv sur products
-- (site du lot, puis égalité sur nullif(btrim(code_barres),'')), l'égalité stricte impliquant le non-nul.
create index if not exists idx_products_site_code_barres_norm
  on public.products (site, (nullif(btrim(code_barres), '')))
  where nullif(btrim(code_barres), '') is not null;

revoke all on function public.nexus_stock_lire_etat_donnees(text) from public;
revoke all on function public.nexus_stock_lire_etat_donnees(text) from anon;
revoke all on function public.nexus_stock_lire_etat_donnees(text) from authenticated;
