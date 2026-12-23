-- Retour de DATES-COURTES-RECHERCHE (20261223170000_dates_courtes_rechercher_resolution.sql) : remet le corps de 20261123100000, a l'identique.
-- La fonction ne cree aucune donnee : le retour ne perd rien. Apres retour, un code secondaire rattache redevient « Produit non identifie » a la saisie.
begin;
set local lock_timeout = '3s';

create or replace function dates_courtes_rechercher_produit(p_requete text, p_limite integer default 20)
returns table (libelle text, ean text, rayon text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_site text; v_q text; v_g text; v_ean text; v_lim integer;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  select e.site_id into v_site from employees e where e.id = auth.uid() and e.actif;
  if v_site is null then
    raise exception 'compte_inactif : compte inactif ou sans station' using errcode = 'P0001';
  end if;
  if not (dates_courtes_operer() or dates_courtes_caissier_autorise()) then
    raise exception 'droit_refuse : la recherche de produit est réservée aux employés habilités' using errcode = 'P0001';
  end if;
  v_q := btrim(coalesce(p_requete, ''));
  if length(v_q) < 2 then return; end if;
  v_lim := greatest(1, least(coalesce(p_limite, 20), 20));
  v_g := gtin14(v_q);
  v_ean := dates_courtes_normaliser_ean(v_q);
  if v_g is not null or v_ean is not null then
    -- Ambigu seulement si plusieurs articles distincts portent ce code DANS LA MEME PERIODE. Un libelle renomme d'une periode
    -- a l'autre n'est pas une ambiguite : on retient le libelle de la periode la plus recente (une seule ligne).
    return query
      with c as (
        select p.article::text as libelle, p.categorie::text as rayon, p.periode_debut, p.periode_fin, p.imported_at,
          dates_courtes_normaliser_libelle(p.article) as lib_norm,
          coalesce(case when gtin14(p.code_barres) like '000000%' then right(gtin14(p.code_barres), 8)
                        when gtin14(p.code_barres) like '0%' then right(gtin14(p.code_barres), 13) end,
                   dates_courtes_normaliser_ean(p.code_barres)) as ean
        from products p
        where p.site = v_site and nullif(btrim(p.article), '') is not null
          and ((v_g is not null and gtin14(p.code_barres) = v_g)
            or (v_ean is not null and dates_courtes_normaliser_ean(p.code_barres) = v_ean))),
      amb as (
        select c.periode_debut, c.periode_fin from c
        group by c.periode_debut, c.periode_fin having count(distinct c.lib_norm) > 1
        order by c.periode_fin desc, c.periode_debut desc limit 1),
      retenu as (
        select * from (select distinct on (c.lib_norm) c.libelle, c.ean, c.rayon
          from c
          where (c.periode_debut, c.periode_fin) = (select a.periode_debut, a.periode_fin from amb a)
          order by c.lib_norm, c.imported_at desc nulls last) m
        union all
        select * from (select c.libelle, c.ean, c.rayon from c
          where not exists (select 1 from amb)
          order by c.periode_fin desc, c.periode_debut desc, c.imported_at desc nulls last limit 1) u)
      select r.libelle, r.ean, r.rayon from retenu r order by r.libelle limit v_lim;
    return;
  end if;
  return query
    select s.libelle, s.ean, s.rayon from (
      select distinct on (coalesce(dates_courtes_normaliser_ean(p.code_barres), dates_courtes_normaliser_libelle(p.article)))
        p.article::text as libelle, dates_courtes_normaliser_ean(p.code_barres) as ean, p.categorie::text as rayon
      from products p
      where p.site = v_site and nullif(btrim(p.article), '') is not null
        and dates_courtes_normaliser_libelle(p.article) like '%' || replace(replace(replace(dates_courtes_normaliser_libelle(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      order by coalesce(dates_courtes_normaliser_ean(p.code_barres), dates_courtes_normaliser_libelle(p.article)), p.periode_fin desc, p.imported_at desc nulls last) s
    order by s.libelle
    limit v_lim;
end $$;

revoke all on function dates_courtes_rechercher_produit(text, integer) from public, anon, authenticated, service_role;
grant execute on function dates_courtes_rechercher_produit(text, integer) to authenticated;

commit;
