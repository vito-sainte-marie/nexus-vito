-- RP-1d : « Bons clients en compte (piste) » publié par le moteur « produits », par mois civil.
-- Fiche : docs/conception/brief-refonte/rp1d-bons-clients-en-compte-fiche.md ; demande de Guardian (#409, 7657995727, 7658106482),
-- table et zone de validation acceptées par Guardian le 12/12/2026. Test seulement : rien n'est appliqué en Production sans un GO
-- distinct du gérant, après RP-1a.
--
-- Contenu :
--   A. produits_mesurer_bons(site, période) : trois lignes sous « @station » :
--        bons_clients_compte_piste (€)   somme de audits_caisse.clients_compte_piste des quarts dont la zone PISTE est validée
--                                        (valide_le_piste non nul) et sans revalidation en attente ;
--        quarts_valides_piste, quarts_piste (quarts)   la couverture : « n quarts validés sur N ».
--      Aucun quart validé : « non_mesure », sans valeur (jamais zéro). Quarts validés < quarts du mois : « partiel ».
--      clients_compte_boutique n'est jamais lu : la portée est la piste.
--   B. produits_empreinte_etat : un segment « bons » est ajouté SEULEMENT si le mois a au moins un quart validé. Un mois sans bons
--      garde donc exactement l'empreinte de RP-1a (aucune redemande inutile).
--   C. produits_demander_si_change : un mois sans import de ventes mais avec des bons validés est demandé (avant : « rien à calculer »).
--   D. produits_controles_bons : une ligne par site, l'heure du dernier contrôle. Seul état nouveau. RLS forcée, aucun droit client.
--   E. produits_controler_bons(site) : au plus un contrôle par site et par heure, sur les 6 derniers mois civils. Aucun trigger sur
--      audits_caisse : les bons modifiés sont vus au passage du job, pas à l'écriture.
--   F. produits_traiter : contrôle les sites au début de chaque passage (une lecture par clé primaire par site, la table de caisse
--      n'est lue qu'une fois par heure et par site), puis publie station + périmètre + ventilations + bons.
-- Droits : écriture service_role seulement ; la lecture reste celle du moteur (managers et gérant, décision du 01/12).

-- D. État minimal du contrôle horaire.
create table if not exists public.produits_controles_bons (
  site_id text primary key references public.sites (site_id) on delete cascade,
  controle_le timestamptz not null,
  controles_n integer not null default 1
);
alter table public.produits_controles_bons enable row level security;
alter table public.produits_controles_bons force row level security;
revoke all on public.produits_controles_bons from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant select, insert, update on public.produits_controles_bons to service_role';
  end if;
end $$;
comment on table public.produits_controles_bons is
  'RP-1d : heure du dernier contrôle des bons clients en compte par site (au plus un par heure). Aucune donnée de vente ni de caisse.';

-- A. Mesure d'un mois civil.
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

-- B. Empreinte : version de RP-1a + segment des bons, seulement s'ils existent.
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

-- C. Demande : un mois avec des bons validés mérite un calcul même sans import de ventes.
create or replace function public.produits_demander_si_change(p_site text, p_periode text, p_cause text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_f text;
  v_pub_id uuid; v_pub_f text;
  v_act_id uuid; v_act_f text;
begin
  -- Un site sans fiche station ne peut porter ni tâche ni résultat (clé étrangère) : ses imports ne sont pas touchés.
  if p_site is null or not exists (select 1 from public.sites s where s.site_id = p_site) then return null; end if;
  v_f := public.produits_empreinte_etat(p_site, p_periode);
  select t.id, t.empreinte_entrees into v_pub_id, v_pub_f from public.resultats_taches t
   where t.site_id = p_site and t.moteur = 'produits' and t.periode = p_periode and t.statut = 'publiee'
   order by t.generation desc limit 1;
  select t.id, t.empreinte_entrees into v_act_id, v_act_f from public.resultats_taches t
   where t.site_id = p_site and t.moteur = 'produits' and t.periode = p_periode and t.statut in ('attente', 'en_cours')
   order by t.generation desc limit 1;
  -- Aucun résultat publié, aucune ligne contenue dans le mois (par exemple un import à cheval) et aucun bon validé : rien à calculer.
  if v_pub_f is null
     and not exists (
       select 1 from public.products p
        where p.site = p_site and p.periode_debut >= public.resultats_periode_debut(p_periode)
          and p.periode_fin < public.resultats_periode_fin(p_periode))
     and not exists (
       select 1 from public.audits_caisse a
        where a.site = p_site and a.date >= public.resultats_periode_debut(p_periode) and a.date < public.resultats_periode_fin(p_periode)
          and a.valide_le_piste is not null and a.revalidation_requise_piste_le is null) then
    return null;
  end if;
  if v_pub_f = v_f then
    if v_act_id is not null then
      update public.resultats_taches set statut = 'obsolete', maj_le = now() where id = v_act_id and statut = 'attente';
    end if;
    return null;
  end if;
  if v_act_id is not null and v_act_f = v_f then return v_act_id; end if;
  return public.resultats_demander(p_site, 'produits', 'produits-s2-boutique', p_periode, p_cause, v_f,
    p_site || '|' || p_periode || '|' || p_cause || '|' || v_f || '|' || coalesce(v_pub_id::text, 'aucun'));
end;
$$;

-- E. Contrôle horaire. Retourne le nombre de mois examinés (0 si le site a déjà été contrôlé il y a moins d'une heure).
create or replace function public.produits_controler_bons(p_site text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text; v_mois date; v_n integer := 0; v_pris text; i int;
begin
  -- Réservation atomique de l'heure : deux passages concurrents ne contrôlent qu'une fois.
  insert into public.produits_controles_bons as c (site_id, controle_le, controles_n)
  values (p_site, now(), 1)
  on conflict (site_id) do update set controle_le = now(), controles_n = c.controles_n + 1
    where c.controle_le <= now() - interval '1 hour'
  returning c.site_id into v_pris;
  if v_pris is null then return 0; end if;
  select coalesce(timezone, 'UTC') into v_tz from public.sites where site_id = p_site;
  v_mois := date_trunc('month', (now() at time zone coalesce(v_tz, 'UTC')))::date;
  for i in 0..5 loop
    perform public.produits_demander_si_change(p_site, to_char(v_mois - make_interval(months => i), 'YYYY-MM'), 'controle-bons');
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- F. Exécuteur : contrôle horaire, puis station + périmètre + ventilations + bons.
create or replace function public.produits_traiter(p_max int default 50)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_res jsonb; v_tz text; v_close boolean; v_pub jsonb; v_site text;
  v_ok int := 0; v_ko int := 0; i int := 0;
begin
  for v_site in select s.site_id from public.sites s loop
    begin
      perform public.produits_controler_bons(v_site);
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (v_site, null, 'contrôle des bons en échec', sqlerrm);
    end;
  end loop;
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
        (select coalesce(jsonb_agg(x.ligne), '[]'::jsonb) from (
           select e.ligne
             from public.produits_perimetre pr,
                  lateral jsonb_array_elements(public.produits_mesurer(pr.site_id, pr.article, v_res->>'periode')) as e(ligne)
            where pr.site_id = v_res->>'site_id'
           union all
           select s.ligne
             from jsonb_array_elements(public.produits_mesurer_station(v_res->>'site_id', v_res->>'periode')) as s(ligne)
           union all
           select v.ligne
             from jsonb_array_elements(public.produits_mesurer_ventilations(v_res->>'site_id', v_res->>'periode')) as v(ligne)
           union all
           select b.ligne
             from jsonb_array_elements(public.produits_mesurer_bons(v_res->>'site_id', v_res->>'periode')) as b(ligne)) x),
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

-- Droits : service_role seulement.
do $$
declare s text;
begin
  foreach s in array array['produits_mesurer_bons(text,text)', 'produits_controler_bons(text)', 'produits_empreinte_etat(text,text)',
                           'produits_demander_si_change(text,text,text)', 'produits_traiter(int)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_mesurer_bons(text,text) to service_role';
    execute 'grant execute on function public.produits_controler_bons(text) to service_role';
    execute 'grant execute on function public.produits_traiter(int) to service_role';
  end if;
end $$;
