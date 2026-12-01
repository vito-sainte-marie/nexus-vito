-- S2.1 Produits : la couverture du mois devient un indicateur, et un mois incomplet n'est jamais constaté.
-- Origine : Guardian 7313373100 (#409). Défaut de S2 : produits_mesurer ne garde que les lignes contenues dans le
-- mois ; un import à cheval (05/10-09/11) ou trimestriel n'est mesuré dans aucun mois, et un mois couvert en partie
-- (novembre, 10-30) était publié « constaté » à la fin du mois.
-- Ici : (1) produits_jours_couverts = jours du mois couverts par l'UNION des périodes des imports contenus dans le
-- mois ; (2) deux lignes publiées, jours_couverts et jours_du_mois ; (3) couverture < 100 % : lignes « partiel » et
-- lot jamais clos (periode_close = false). Aucune répartition au prorata. La règle des imports à cheval
-- (période d'import comme unité, ou mois entièrement couvert) reste une décision du gérant : rien n'est tranché ici.
-- Décision du gérant du 01/12 à 10:07 (heure de Martinique), Guardian 7313726165 : unité de mesure = mois civil ;
-- un mois n'est constaté que s'il est entièrement couvert par des imports contenus dans le mois ; jours_couverts =
-- union des jours des imports contenus ; un import à cheval ne contribue à aucun mois.
-- Doublon : import_publier_ventes ne remplace que la période IDENTIQUE ; une période qui en chevauche une autre est
-- AJOUTÉE (l'écran n'avertit que). Un mois où deux imports contenus se chevauchent n'est donc jamais sommé : lignes
-- « partiel » sans valeur, ligne chevauchements_imports, incident « chevauchement d'imports », lot jamais clos.
-- Ne planifie rien, ne touche ni produits_perimetre ni les jobs pg_cron.

create or replace function public.produits_jours_couverts(p_site text, p_periode text)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::int
    from generate_series(public.resultats_periode_debut(p_periode),
                         public.resultats_periode_fin(p_periode) - 1, interval '1 day') g(d)
   where exists (select 1 from public.products p
                  where p.site = p_site
                    and p.periode_debut >= public.resultats_periode_debut(p_periode)
                    and p.periode_fin < public.resultats_periode_fin(p_periode)
                    and p.periode_debut <= g.d::date and p.periode_fin >= g.d::date)
$$;

-- Nombre de paires de périodes d'import (distinctes, contenues dans le mois) qui se chevauchent.
create or replace function public.produits_chevauchements(p_site text, p_periode text)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with per as (
    select distinct p.periode_debut d, p.periode_fin f
      from public.products p
     where p.site = p_site
       and p.periode_debut >= public.resultats_periode_debut(p_periode)
       and p.periode_fin < public.resultats_periode_fin(p_periode)
  )
  select count(*)::int from per a join per b on (a.d, a.f) < (b.d, b.f) and a.d <= b.f and b.d <= a.f
$$;

create or replace function public.produits_mesurer(p_site text, p_article text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_debut date := public.resultats_periode_debut(p_periode);
  v_fin date := public.resultats_periode_fin(p_periode);
  v_nom text := public.produits_norm_nom(p_article);
  r record;
  v_conf record;
  v_et record;
  v_n int := 0; v_n_cout int := 0; v_n_marge int := 0;
  v_qte numeric := 0; v_ca numeric := 0; v_cout numeric := 0; v_marge numeric := 0;
  v_ca_marge numeric := 0; v_ca_cout numeric := 0;
  v_tva_incoh boolean := false; v_tva_conf boolean := false; v_taux numeric;
  v_out jsonb := '[]'::jsonb;
  v_lines jsonb;
  v_jours int; v_couv int; v_chev int;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;

  v_jours := v_fin - v_debut;
  v_couv := public.produits_jours_couverts(p_site, p_periode);
  v_chev := public.produits_chevauchements(p_site, p_periode);

  for r in
    with lignes as (
      select p.*, public.produits_nature_de(p.site, p.article, p.code_barres) as nature
        from public.products p
       where p.site = p_site and p.periode_debut >= v_debut and p.periode_fin < v_fin
    )
    select l.*,
           exists (select 1 from lignes o
                    where o.id <> l.id
                      and coalesce(o.categorie, '') = coalesce(l.categorie, '')
                      and o.tva > 0
                      and coalesce(o.nature, '') not in ('operation_caisse', 'demarque_perime_casse')) as rayon_taxe
      from lignes l
     where public.produits_norm_nom(l.article) = v_nom
       and coalesce(l.nature, '') not in ('operation_caisse', 'demarque_perime_casse')
  loop
    v_n := v_n + 1;
    v_qte := v_qte + coalesce(r.quantite, 0);
    v_ca := v_ca + coalesce(r.ca, 0);
    if r.prix_achat is not null and r.quantite is not null then
      v_n_cout := v_n_cout + 1; v_cout := v_cout + r.quantite * r.prix_achat; v_ca_cout := v_ca_cout + coalesce(r.ca, 0);
    end if;
    if r.marge is not null then
      v_n_marge := v_n_marge + 1; v_marge := v_marge + r.marge; v_ca_marge := v_ca_marge + coalesce(r.ca, 0);
    end if;
    select * into v_conf from public.produits_confirmation_tva(r.site, r.article, r.code_barres, r.categorie);
    select * into v_et from public.produits_etat_tva(r.tva, r.rayon_taxe, v_conf.taux, v_conf.confirme_le, r.periode_fin);
    if v_et.etat = 'incoherente' then v_tva_incoh := true;
    else
      v_taux := v_et.taux;
      if v_et.etat = 'confirmee' then v_tva_conf := true; end if;
    end if;
  end loop;

  v_lines := jsonb_build_array(
    jsonb_build_object('indicateur', 'quantite_vendue', 'dimension', v_nom, 'unite', 'unités',
      'valeur', case when v_n > 0 then public.produits_arrondi(v_qte) end,
      'etat', case when v_n > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'ca_ht', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n > 0 then public.produits_arrondi(v_ca) end,
      'etat', case when v_n > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'cout_pmp', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n_cout > 0 then public.produits_arrondi(v_cout) end,
      'etat', case when v_n_cout = 0 then 'non_mesure' when v_n_cout < v_n then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'marge_estimee_pmp', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n_marge > 0 and v_ca_marge > 0 then public.produits_arrondi(v_marge) end,
      'etat', case when v_n_marge = 0 or v_ca_marge <= 0 then 'non_mesure' when v_n_marge < v_n then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'tva_taux', 'dimension', v_nom,
      'unite', case when v_n = 0 then '%'
                    when v_tva_incoh then '%:incoherente'
                    when v_tva_conf then '%:confirmee' else '%:importee' end,
      'valeur', case when v_n > 0 and not v_tva_incoh then v_taux end,
      'etat', case when v_n > 0 and not v_tva_incoh and v_taux is not null then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'stock_unites', 'dimension', v_nom, 'unite', 'unités', 'valeur', null, 'etat', 'non_mesure'),
    jsonb_build_object('indicateur', 'couverture_jours', 'dimension', v_nom, 'unite', 'jours', 'valeur', null, 'etat', 'non_mesure'));
  -- Un mois couvert à moins de 100 % par des imports contenus dans le mois n'est jamais « mesure » : ses lignes
  -- mesurées passent en « partiel ». Aucune vente n'est répartie sur des jours sans donnée.
  if v_couv < v_jours then
    select jsonb_agg(case when e->>'etat' = 'mesure' then jsonb_set(e, '{etat}', '"partiel"') else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  -- Imports contenus qui se chevauchent : aucune somme (elle compterait deux fois), valeur nulle, état « non_mesure » (S1 interdit « partiel » sans valeur). Le mois reste « partiel » par la ligne chevauchements_imports.
  if v_chev > 0 then
    select jsonb_agg(case when e->>'indicateur' in ('quantite_vendue', 'ca_ht', 'cout_pmp', 'marge_estimee_pmp', 'tva_taux')
                          then jsonb_set(jsonb_set(e, '{etat}', '"non_mesure"'), '{valeur}', 'null'::jsonb) else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  v_lines := v_lines || jsonb_build_array(
    jsonb_build_object('indicateur', 'chevauchements_imports', 'dimension', v_nom, 'unite', 'paires',
      'valeur', v_chev, 'etat', case when v_chev > 0 then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'jours_couverts', 'dimension', v_nom, 'unite', 'jours',
      'valeur', v_couv, 'etat', case when v_couv > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'jours_du_mois', 'dimension', v_nom, 'unite', 'jours',
      'valeur', v_jours, 'etat', 'mesure'));
  return v_lines;
end;
$$;

create or replace function public.produits_traiter(p_max int default 50)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_res jsonb; v_tz text; v_close boolean; v_pub jsonb;
  v_ok int := 0; v_ko int := 0; i int := 0;
begin
  while i < greatest(coalesce(p_max, 1), 1) loop
    i := i + 1;
    v_res := public.resultats_reserver('produits');
    exit when v_res is null;
    begin
      select coalesce(timezone, 'UTC') into v_tz from public.sites where site_id = v_res->>'site_id';
      -- Un mois n'est constaté que s'il est terminé ET entièrement couvert par des imports contenus dans le mois.
      v_close := (public.resultats_periode_fin(v_res->>'periode')::timestamp at time zone coalesce(v_tz, 'UTC')) <= now()
                 and public.produits_jours_couverts(v_res->>'site_id', v_res->>'periode')
                     >= public.resultats_periode_fin(v_res->>'periode') - public.resultats_periode_debut(v_res->>'periode')
                 and public.produits_chevauchements(v_res->>'site_id', v_res->>'periode') = 0;
      if public.produits_chevauchements(v_res->>'site_id', v_res->>'periode') > 0 then
        insert into public.resultats_incidents (site_id, tache_id, type, detail)
        values (v_res->>'site_id', (v_res->>'tache_id')::uuid, 'chevauchement d''imports',
                'mois ' || (v_res->>'periode') || ' : imports contenus qui se chevauchent, aucune somme publiée');
      end if;
      v_pub := public.resultats_publier(
        (v_res->>'tache_id')::uuid, (v_res->>'jeton')::uuid,
        (select coalesce(jsonb_agg(e.ligne), '[]'::jsonb)
           from public.produits_perimetre pr,
                lateral jsonb_array_elements(public.produits_mesurer(pr.site_id, pr.article, v_res->>'periode')) as e(ligne)
          where pr.site_id = v_res->>'site_id'),
        '{}'::uuid[], v_close);
      v_ok := v_ok + 1;
    exception when others then
      perform public.resultats_echouer((v_res->>'tache_id')::uuid, (v_res->>'jeton')::uuid, sqlerrm);
      v_ko := v_ko + 1;
    end;
  end loop;
  return jsonb_build_object('publiees', v_ok, 'echecs', v_ko);
end;
$$;

do $$
declare s text;
begin
  foreach s in array array['produits_jours_couverts(text,text)', 'produits_chevauchements(text,text)', 'produits_mesurer(text,text,text)', 'produits_traiter(int)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_jours_couverts(text,text) to service_role';
    execute 'grant execute on function public.produits_chevauchements(text,text) to service_role';
    execute 'grant execute on function public.produits_traiter(int) to service_role';
    execute 'grant execute on function public.produits_mesurer(text,text,text) to service_role';
  end if;
end $$;
