-- Dates courtes, recherche de produit : resolution des rattachements (correctif prioritaire, Guardian 7997357806, partie A).
-- Probleme : dates_courtes_rechercher_produit ne lisait ni dates_courtes_resolution ni dates_courtes_correspondances. Un code secondaire rattache par
-- « Meme produit que... » restait « Produit non identifie » a la saisie Dates courtes, alors que Contrôle catalogue le reconnait.
-- Corps de depart : celui de 20261123100000_dates_courtes_gtin14.sql (derniere migration qui redefinit la fonction ; la premiere est 20261122140000).
-- Seul ajout : le bloc « Rattachement » juste apres le calcul de v_ean (et deux variables). Rien d'autre ne change : recherche par nom, ambiguite, limites (20),
-- tri, droit d'entree, exclusion du compte inactif, signature, SECURITY DEFINER, stable, search_path, droits.
-- Aucune table, colonne, politique ni donnee touchee. Aucune page touchee. Retour arriere : supabase/retours/20261223170000_retour_dates_courtes_rechercher_resolution.sql
-- (le corps de 20261123100000, a l'identique).
begin;
set local lock_timeout = '3s';

do $prerequis$
begin
  if to_regprocedure('public.dates_courtes_rechercher_produit(text, integer)') is null or to_regprocedure('public.dates_courtes_resolution(text, text, text)') is null
     or to_regprocedure('public.gtin14(text)') is null or to_regprocedure('public.dates_courtes_normaliser_ean(text)') is null
     or to_regprocedure('public.dates_courtes_normaliser_libelle(text)') is null then
    raise exception 'prerequis_migrations : 20261121120000, 20261122140000, 20261123100000 : objets absents' using errcode = 'P0001';
  end if;
end $prerequis$;

create or replace function dates_courtes_rechercher_produit(p_requete text, p_limite integer default 20)
returns table (libelle text, ean text, rayon text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_site text; v_q text; v_g text; v_ean text; v_lim integer; v_forme text; v_princ text;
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
  -- Rattachement : un code secondaire pose par « Meme produit que... » (dates_courtes_correspondances) est d'abord resolu par la fonction EXISTANTE
  -- dates_courtes_resolution (jusqu'a 20 maillons, rattachements annules ignores), comme controle_catalogue_identifier (20261223140000). Lue, jamais copiee ni ecrite.
  -- Si le code principal differe, la recherche ci-dessous se fait sur lui : la colonne ean rendue est le code PRINCIPAL, le libelle celui de l'article principal.
  -- Si le principal n'est ni un GTIN-14 ni un EAN valide, la recherche reste sur le code lu (aucun changement de comportement).
  v_forme := coalesce(case when v_g like '000000%' then right(v_g, 8) when v_g like '0%' then right(v_g, 13) end, v_ean);
  if v_forme is not null then
    v_princ := dates_courtes_resolution(v_site, 'ean', v_forme);
    if v_princ is distinct from v_forme and (gtin14(v_princ) is not null or dates_courtes_normaliser_ean(v_princ) is not null) then
      v_g := gtin14(v_princ);
      v_ean := dates_courtes_normaliser_ean(v_princ);
    end if;
  end if;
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

do $controle$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'dates_courtes_rechercher_produit'
       and p.prosecdef and p.provolatile = 's' and pg_get_functiondef(p.oid) like '%dates_courtes_resolution%')
     or has_function_privilege('anon', 'public.dates_courtes_rechercher_produit(text, integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.dates_courtes_rechercher_produit(text, integer)', 'execute') then
    raise exception 'DATES-COURTES-RECHERCHE : controle de fin en echec (definer, stable, resolution, droits)' using errcode = 'P0001';
  end if;
end $controle$;

commit;
