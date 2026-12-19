-- STOCK-RAPPROCHEMENT-2, incrément « base ».
-- Fiche : docs/conception/stock-rapprochement-2-fiche-conception.md (branche claude/stock-rapprochement-2-conception),
-- arbitrages de Guardian 7856870987 (A1 : règle L retenue ; A2 à A10 validés).
--
-- Ce que fait la migration :
--   1. Crée public.stock_rapprochement_articles : le lien entre un produit SANS code-barres et un ou
--      plusieurs articles du fichier de stock importé. Unicité (site, produits_norm_nom(article)) (A2).
--      Un déclencheur refuse le lien d'un produit qui porte un code-barres ou d'un autre site (A3).
--      RLS : lecture par le manager et le gérant du site (et le créateur autorisé), insertion et
--      suppression par le gérant du site ou le créateur autorisé (A4, Guardian 7862045907), aucune politique de mise à jour. anon fermé,
--      TRUNCATE fermé (technique de 20261016230000 l.403-411).
--   2. Remplace le corps de public.nexus_stock_lire_etat_donnees(p_site text) par la définition de
--      20261219120000, identique hors les ajouts suivants :
--        - sl : articles liés du produit, lus dans le dernier export (règle L, ci-dessous) ;
--        - états `liste_articles` et `liste_absente` de `rapprochement`, après `code_barres`, `ambigu` et
--          `code_barres_ventes`, avant `nom` (A5) ;
--        - sn n'est plus tentée pour un produit lié ;
--        - quatre clés ajoutées seulement si le produit a au moins un lien. Les 36 clés existantes sont
--          inchangées pour un produit sans lien.
--   3. Réaffirme les trois revokes de la fonction. Aucun grant sur nexus_stock_lire_etat_donnees. Un seul grant
--      de fonction : EXECUTE de produits_norm_nom(text) à authenticated (voir plus bas).
--
-- Règle L : le dernier export est le dernier lot publié du site avec l'intention `stock_theorique`
-- (import_batches), trié par date_releve puis publie_le, du plus récent au plus ancien. Son contenu exact
-- est lu dans import_row_results : lignes valides `nouvelle`, `connue_modifiee`, `connue_identique`,
-- jamais `rejetee`. Un article lié absent du lot compte zéro et ne bloque pas (A8). La quantité est la
-- somme brute des quantite_theorique, sans facteur_conditionnement (A9). La valeur d'un article présent
-- est son dernier relevé de stock_releves antérieur ou égal à la fin du jour du lot, dans le fuseau du site
-- (sites.timezone), sans borne basse : import_publier_stock ne recopie pas les lignes connue_identique.
-- Aucune ressemblance de nom : égalité stricte sur produits_norm_nom, jamais de motif.
--
-- SECURITY DEFINER avec row_security=off : la RLS ne filtre rien dans la fonction. Chaque table lue est
-- donc filtrée par p_site dans la requête (import_batches, stock_rapprochement_articles, stock_releves,
-- products et les autres). import_row_results n'a pas de colonne site : elle est lue par la clé du lot,
-- lui-même filtré par p_site.
--
-- Rejouable : create table/index if not exists, drop policy/trigger if exists, create or replace.
-- Retour arrière : supabase/retours/20261219130000_retour_stock_rapprochement_articles.sql.

begin;
set local lock_timeout = '3s';

create table if not exists public.stock_rapprochement_articles (
  id          uuid primary key default gen_random_uuid(),
  site        text not null references public.sites(site_id),
  produit_id  uuid not null references public.inventaire_zone_produit(id) on delete cascade,
  article     text not null check (public.produits_norm_nom(article) <> ''),
  cree_par    uuid default auth.uid(),
  cree_le     timestamptz not null default now()
);

comment on table public.stock_rapprochement_articles is
  'Lien entre un produit sans code-barres et un article du fichier de stock importé. Un article est lié à au plus un produit du site. Un lien se retire et se recrée, il ne se modifie pas : aucune politique de mise à jour.';

create unique index if not exists ux_stock_rapprochement_articles_site_article
  on public.stock_rapprochement_articles (site, public.produits_norm_nom(article));
create index if not exists idx_stock_rapprochement_articles_site_produit
  on public.stock_rapprochement_articles (site, produit_id);

-- Cohérence de site et absence de code-barres (A3). Sécurité invoker, search_path fixé.
create or replace function public.stock_rapprochement_articles_controle()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_site text;
  v_cb   text;
begin
  select p.site, nullif(btrim(p.code_barres), '')
    into v_site, v_cb
    from public.inventaire_zone_produit p
   where p.id = new.produit_id;
  if not found then
    raise exception 'Produit introuvable pour ce lien.' using errcode = '23503';
  end if;
  if v_site is distinct from new.site then
    raise exception 'Le produit n''appartient pas au site du lien.' using errcode = '23514';
  end if;
  if v_cb is not null then
    raise exception 'Un produit avec code-barres ne se lie pas à une liste d''articles.' using errcode = '23514';
  end if;
  return new;
end
$$;

drop trigger if exists stock_rapprochement_articles_controle on public.stock_rapprochement_articles;
create trigger stock_rapprochement_articles_controle
  before insert on public.stock_rapprochement_articles
  for each row execute function public.stock_rapprochement_articles_controle();

-- Garde multisite a3, posée hors de sa boucle (le total de 54 ne bouge pas).
drop trigger if exists zz_nexus_site_garde on public.stock_rapprochement_articles;
create trigger zz_nexus_site_garde
  before insert or update on public.stock_rapprochement_articles
  for each row execute function public.nexus_garde_site_ligne('site');

alter table public.stock_rapprochement_articles enable row level security;

drop policy if exists select_gestion_stock_rapprochement_articles on public.stock_rapprochement_articles;
create policy select_gestion_stock_rapprochement_articles on public.stock_rapprochement_articles for select to authenticated
  using (((select current_employee_role()) = any (array['manager','gerant']) and site = (select current_employee_site_id()))
    or ((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = stock_rapprochement_articles.site and s.acces_createur_autorise = true)));

drop policy if exists insert_gerant_stock_rapprochement_articles on public.stock_rapprochement_articles;
create policy insert_gerant_stock_rapprochement_articles on public.stock_rapprochement_articles for insert to authenticated
  with check (((select current_employee_role()) = 'gerant' and site = (select current_employee_site_id()))
    or ((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = stock_rapprochement_articles.site and s.acces_createur_autorise = true)));

drop policy if exists delete_gerant_stock_rapprochement_articles on public.stock_rapprochement_articles;
create policy delete_gerant_stock_rapprochement_articles on public.stock_rapprochement_articles for delete to authenticated
  using (((select current_employee_role()) = 'gerant' and site = (select current_employee_site_id()))
    or ((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = stock_rapprochement_articles.site and s.acces_createur_autorise = true)));
-- Volontairement aucune politique UPDATE : un lien se retire et se recrée.

revoke all on public.stock_rapprochement_articles from public;
revoke all on public.stock_rapprochement_articles from anon;
revoke all on public.stock_rapprochement_articles from authenticated;
grant select, insert, delete on public.stock_rapprochement_articles to authenticated;

-- La contrainte check et l'index unique de la table appellent produits_norm_nom sous l'identité de l'utilisateur
-- (constat de Guardian 7869134082 sur Test : 42501 sans ce droit). Fonction immutable, sans lecture de table :
-- EXECUTE pour authenticated seulement, rien pour anon ni public. Idempotent.
grant execute on function public.produits_norm_nom(text) to authenticated;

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
), dernier_export as materialized (
  select b.id,b.date_releve
  from import_batches b
  where b.site=p_site and b.intention='stock_theorique' and b.statut='published'
  order by b.date_releve desc,b.publie_le desc
  limit 1
), articles_exportes as materialized (
  select distinct produits_norm_nom(r.valeurs->>'article') nom
  from dernier_export d join import_row_results r on r.batch_id=d.id
  where r.statut in ('nouvelle','connue_modifiee','connue_identique')
    and produits_norm_nom(r.valeurs->>'article') in (
      select produits_norm_nom(a0.article) from stock_rapprochement_articles a0 where a0.site=p_site)
), base as (
 select p.*,coalesce(z.nb,0) nb_att,coalesce(l.nb,0) nb_loc,l.stock loc_stock,l.releve_le loc_le,c.stock count_stock,c.releve_le count_le,c.id count_id,
   coalesce(sa.quantite_theorique,case when sl.nb_presents>0 then sl.somme end,sn.quantite_theorique) imp_stock,
   coalesce(sa.releve_le,case when sl.nb_presents>0 then sl.releve_le end,sn.releve_le) imp_le,
   coalesce(sa.id,case when sl.nb_presents>0 then sl.releve_id end,sn.id) imp_id,
   case when sa.id is not null then 'code_barres' when cv.nb_noms>1 then 'ambigu' when cv.nb_noms=1 then 'code_barres_ventes'
        when sl.nb_presents>0 then 'liste_articles' when sl.nb_liens>0 then 'liste_absente'
        when sn.id is not null then 'nom' else 'aucun' end rapprochement,
   sl.nb_liens,sl.nb_presents,sl.absents,sl.date_export,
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
   select count(*)::int nb_liens,
          count(v.id)::int nb_presents,
          sum(v.quantite_theorique) somme,
          max(v.releve_le) releve_le,
          (array_agg(v.id order by v.releve_le desc,v.importe_le desc) filter (where v.id is not null))[1] releve_id,
          array_agg(a.article order by a.article) filter (where v.id is null) absents,
          max(d.date_releve) date_export
   from stock_rapprochement_articles a
   left join dernier_export d on true
   left join articles_exportes e on e.nom=produits_norm_nom(a.article)
   left join sites st on st.site_id=p_site
   left join lateral (
     select s.id,s.quantite_theorique,s.releve_le,s.importe_le from stock_releves s
     where e.nom is not null and s.site=p_site and s.quantite_theorique is not null
       and produits_norm_nom(s.article)=e.nom
       and s.releve_le<((d.date_releve+1)::timestamp at time zone coalesce(st.timezone,'UTC'))
     order by s.releve_le desc,s.importe_le desc limit 1
   ) v on true
   where sa.id is null and cv.nb_noms=0 and nullif(btrim(p.code_barres),'') is null
     and a.site=p_site and a.produit_id=p.produit_id
 ) sl on true
 left join lateral (
   select s.quantite_theorique,s.releve_le,s.id from stock_releves s
   where sa.id is null and cv.nb_noms<=1 and coalesce(sl.nb_liens,0)=0 and s.site=p_site and s.quantite_theorique is not null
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
 ) || case when coalesce(nb_liens,0)>0 then jsonb_build_object(
   'articles_lies_nb',nb_liens,'articles_lies_presents',nb_presents,
   'articles_lies_absents',to_jsonb(coalesce(absents,array[]::text[])),'dernier_export_date',date_export)
   else '{}'::jsonb end
 order by designation),'[]'::jsonb) from n;
$$;

revoke all on function public.nexus_stock_lire_etat_donnees(text) from public;
revoke all on function public.nexus_stock_lire_etat_donnees(text) from anon;
revoke all on function public.nexus_stock_lire_etat_donnees(text) from authenticated;

commit;
