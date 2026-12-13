-- Retour de RP-1d-bis (20261213100000_rp1d_bis_bons_jours_couverts.sql) : rétablit produits_mesurer_bons et produits_empreinte_etat
-- tels que définis par RP-1d (20261212200000). Les lignes jours_piste et jours_du_mois_piste déjà publiées dans resultats_lignes sont en
-- ajout seul : elles restent, sans lecteur. Les bons d'un mois partiel de jours redeviennent « mesure » : défaut de RP-1d, à n'exécuter
-- que sur décision du gérant.

begin;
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
  v_n int; v_nv int; v_somme numeric;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer_bons : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;
  select count(*),
         count(*) filter (where a.valide_le_piste is not null and a.revalidation_requise_piste_le is null),
         sum(coalesce(a.clients_compte_piste, 0)) filter (where a.valide_le_piste is not null and a.revalidation_requise_piste_le is null)
    into v_n, v_nv, v_somme
    from public.audits_caisse a
   where a.site = p_site and a.date >= v_debut and a.date < v_fin;
  return jsonb_build_array(
    public.produits_ligne_resultat('bons_clients_compte_piste', v_dim, case when v_nv > 0 then v_somme end, '€',
      case when v_nv = 0 then 'non_mesure' when v_nv < v_n then 'partiel' else 'mesure' end),
    public.produits_ligne_resultat('quarts_valides_piste', v_dim, v_nv, 'quarts', 'mesure'),
    public.produits_ligne_resultat('quarts_piste', v_dim, v_n, 'quarts', 'mesure'));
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
                    and a.valide_le_piste is not null and a.revalidation_requise_piste_le is null), ''))
$$;
commit;
