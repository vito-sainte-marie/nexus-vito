-- RP-1d-bis : l'état « mesure » des bons clients en compte (piste) regarde aussi les JOURS du mois.
-- Défaut constaté par Guardian en Production (#409, 7662649024, contrôle 3.1) : RP-1d jugeait « mesure » un mois dont tous les quarts
-- EXISTANTS sont validés, même quand la caisse ne couvre pas tout le mois (juillet 2026 : 14 jours de données) ou qu'un quart manque.
-- Règle corrigée : les bons ne sont « mesure » que si (1) le mois est terminé (fuseau du site), (2) jours_piste = jours du mois
-- (jours distincts ayant au moins un quart), (3) tous les quarts sont validés. Sinon « partiel » (au moins un quart validé) ou
-- « non_mesure » (aucun). La valeur reste la somme des quarts validés ; elle n'est jamais présentée comme complète.
--
-- Contenu :
--   A. produits_mesurer_bons : publie en plus jours_piste et jours_du_mois_piste (jours). Le nom « jours_du_mois_piste » évite la
--      collision avec « jours_du_mois » déjà publié sous « @station » par la couverture des ventes (S2.1).
--   B. produits_empreinte_etat : le segment « bons » (toujours seulement s'il existe un quart validé) compte maintenant TOUS les
--      quarts, les jours distincts et l'indicateur « mois terminé » : un quart ajouté non validé, ou la fin du mois, redemande le calcul.
-- Aucun autre objet n'est touché. Test seulement : rien n'est appliqué en Production sans un GO distinct du gérant.

create or replace function public.produits_mesurer_bons(p_site text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_debut date := public.resultats_periode_debut(p_periode);
  v_fin date := public.resultats_periode_fin(p_periode);
  v_dim constant text := '@station';
  v_tz text;
  v_n int; v_nv int; v_jours int; v_somme numeric; v_termine boolean; v_etat text;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer_bons : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;
  select coalesce(timezone, 'UTC') into v_tz from public.sites where site_id = p_site;
  v_termine := (v_fin::timestamp at time zone coalesce(v_tz, 'UTC')) <= now();
  select count(*),
         count(*) filter (where a.valide_le_piste is not null and a.revalidation_requise_piste_le is null),
         count(distinct a.date),
         sum(coalesce(a.clients_compte_piste, 0)) filter (where a.valide_le_piste is not null and a.revalidation_requise_piste_le is null)
    into v_n, v_nv, v_jours, v_somme
    from public.audits_caisse a
   where a.site = p_site and a.date >= v_debut and a.date < v_fin;
  v_etat := case when v_nv = 0 then 'non_mesure'
                 when v_termine and v_jours = (v_fin - v_debut) and v_nv = v_n then 'mesure'
                 else 'partiel' end;
  return jsonb_build_array(
    public.produits_ligne_resultat('bons_clients_compte_piste', v_dim, case when v_nv > 0 then v_somme end, '€', v_etat),
    public.produits_ligne_resultat('quarts_valides_piste', v_dim, v_nv, 'quarts', 'mesure'),
    public.produits_ligne_resultat('quarts_piste', v_dim, v_n, 'quarts', 'mesure'),
    public.produits_ligne_resultat('jours_piste', v_dim, v_jours, 'jours', 'mesure'),
    public.produits_ligne_resultat('jours_du_mois_piste', v_dim, (v_fin - v_debut), 'jours', 'mesure'));
end;
$$;

create or replace function public.produits_empreinte_etat(p_site text, p_periode text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select md5(
    coalesce((select string_agg(l.t, E'\n' order by l.t)
                from (select concat_ws('|', p.periode_debut, p.periode_fin, p.categorie, p.article, p.code_barres,
                                       p.quantite, p.prix_achat, p.prix_vente, p.tva, p.ca, p.marge) as t
                        from public.products p
                       where p.site = p_site
                         and p.periode_debut >= public.resultats_periode_debut(p_periode)
                         and p.periode_fin < public.resultats_periode_fin(p_periode)) l), '')
    || '#' ||
    coalesce((select string_agg(concat_ws('|', n.id, n.nature, n.article, n.code_barres, n.annule_le, n.remplace_id), E'\n' order by n.id)
                from public.produits_nature_reference n where n.site = p_site), '')
    || '#' ||
    coalesce((select string_agg(pr.article, '|' order by pr.article) from public.produits_perimetre pr where pr.site_id = p_site), '')
    || '#rp1a-ventilations'
    || coalesce((select '#rp1d-bons#' || string_agg(concat_ws('|', a.date, a.quart, a.clients_compte_piste, a.valide_le_piste), E'\n'
                                                   order by a.date, a.quart, a.id)
                   from public.audits_caisse a
                  where a.site = p_site
                    and a.date >= public.resultats_periode_debut(p_periode) and a.date < public.resultats_periode_fin(p_periode)
                    and a.valide_le_piste is not null and a.revalidation_requise_piste_le is null), '')
    -- RP-1d-bis : l'état des bons dépend aussi de TOUS les quarts du mois, de leurs jours distincts et de la fin du mois.
    || coalesce((select '#rp1d-bis#' || count(*) || '|' || count(distinct a.date) || '|'
                        || ((public.resultats_periode_fin(p_periode)::timestamp
                             at time zone coalesce((select s.timezone from public.sites s where s.site_id = p_site), 'UTC')) <= now())
                   from public.audits_caisse a
                  where a.site = p_site
                    and a.date >= public.resultats_periode_debut(p_periode) and a.date < public.resultats_periode_fin(p_periode)
                 having bool_or(a.valide_le_piste is not null and a.revalidation_requise_piste_le is null)), ''))
$$;

revoke all on function public.produits_mesurer_bons(text, text) from public, anon, authenticated;
revoke all on function public.produits_empreinte_etat(text, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_mesurer_bons(text,text) to service_role';
  end if;
end $$;
