-- IMPORT-CADENCE — rappel d'import Decenium, réglé par station.
--
-- Ajoute trois réglages à `sites` (jour, heure, exports suivis) et deux
-- fonctions serveur :
--   * import_rappel_regler(jour, heure, exports) : seule voie d'écriture pour un
--     manager/gérant, limitée à SA station (la table `sites` reste réservée au
--     créateur en écriture directe : aucun droit élargi) ;
--   * import_cadence_etat() : lecture seule, filtrée sur la station de
--     l'appelant. Dernier import ventes / stock, échéance, état
--     (a_jour / a_faire / en_retard / jamais) et période de ventes à importer.
--
-- Règle : échéance = dernier passage du jour et de l'heure réglés, dans le
-- fuseau `sites.timezone` (jamais UTC). Un import fait le jour de l'échéance, ou
-- après, solde l'échéance. Avant l'heure réglée, c'est l'échéance précédente qui
-- compte. « À faire » le jour de l'échéance seulement si le dernier import couvre l'échéance précédente ; sinon, et dès le lendemain, « en retard ».
-- Ventes et stock sont jugés séparément. Fuseau vide ou inconnu : « non
-- évaluable », jamais de repli sur UTC.
-- Période à importer (ventes) : lendemain du dernier `products.periode_fin`
-- jusqu'à hier (fuseau de la station) ; aucune période si jamais importé.

alter table public.sites
  add column if not exists import_rappel_jour smallint not null default 1,
  add column if not exists import_rappel_heure smallint not null default 9,
  add column if not exists import_rappel_exports text not null default 'ventes_stock';

alter table public.sites drop constraint if exists sites_import_rappel_jour_check;
alter table public.sites add constraint sites_import_rappel_jour_check
  check (import_rappel_jour between 1 and 7);
alter table public.sites drop constraint if exists sites_import_rappel_heure_check;
alter table public.sites add constraint sites_import_rappel_heure_check
  check (import_rappel_heure between 0 and 23);
alter table public.sites drop constraint if exists sites_import_rappel_exports_check;
alter table public.sites add constraint sites_import_rappel_exports_check
  check (import_rappel_exports in ('ventes', 'stock', 'ventes_stock'));

create or replace function public.import_rappel_regler(p_jour int, p_heure int, p_exports text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.current_employee_role();
  v_site text := public.current_employee_site_id();
begin
  if v_role is null or v_role not in ('manager', 'gerant') or v_site is null then
    raise exception 'import_rappel_regler : réservé au manager et au gérant' using errcode = '42501';
  end if;
  if p_jour is null or p_jour not between 1 and 7 then
    raise exception 'import_rappel_regler : jour invalide (1 = lundi … 7 = dimanche)' using errcode = '22023';
  end if;
  if p_heure is null or p_heure not between 0 and 23 then
    raise exception 'import_rappel_regler : heure invalide (0 à 23)' using errcode = '22023';
  end if;
  if p_exports is null or p_exports not in ('ventes', 'stock', 'ventes_stock') then
    raise exception 'import_rappel_regler : exports invalides' using errcode = '22023';
  end if;

  update public.sites
     set import_rappel_jour = p_jour, import_rappel_heure = p_heure, import_rappel_exports = p_exports
   where site_id = v_site;

  return jsonb_build_object('jour', p_jour, 'heure', p_heure, 'exports', p_exports);
end;
$$;

revoke all on function public.import_rappel_regler(int, int, text) from public;
revoke all on function public.import_rappel_regler(int, int, text) from anon;
grant execute on function public.import_rappel_regler(int, int, text) to authenticated;

create or replace function public.import_cadence_etat()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.current_employee_role();
  v_site text := public.current_employee_site_id();
  v_s record;
  v_tz text;
  v_local timestamp;
  v_today date;
  v_due timestamp;
  v_due_date date;
  v_delta int;
  v_ventes_at timestamptz;
  v_ventes_fin date;
  v_stock_at timestamptz;
  v_ventes jsonb;
  v_stock jsonb;
  v_from date;
  v_global text;
  v_dernier date;
  v_premiere date;
  v_retard int;
begin
  if v_role is null or v_role not in ('manager', 'gerant') or v_site is null then
    raise exception 'import_cadence_etat : réservé au manager et au gérant' using errcode = '42501';
  end if;

  select timezone, import_rappel_jour, import_rappel_heure, import_rappel_exports
    into v_s from public.sites where site_id = v_site;
  if not found then
    return jsonb_build_object('evaluable', false, 'motif', 'station_introuvable');
  end if;

  v_tz := nullif(btrim(coalesce(v_s.timezone, '')), '');
  if v_tz is null or not exists (select 1 from pg_timezone_names where name = v_tz) then
    return jsonb_build_object('evaluable', false, 'motif', 'fuseau_non_evaluable', 'fuseau', v_s.timezone);
  end if;

  v_local := now() at time zone v_tz;
  v_today := v_local::date;
  v_delta := ((extract(isodow from v_today)::int - v_s.import_rappel_jour) + 7) % 7;
  v_due := (v_today - v_delta)::timestamp + make_interval(hours => v_s.import_rappel_heure);
  if v_due > v_local then
    v_due := v_due - interval '7 days';
  end if;
  v_due_date := v_due::date;

  select max(imported_at), max(periode_fin) into v_ventes_at, v_ventes_fin
    from public.products where site = v_site;
  select max(importe_le) into v_stock_at from public.stock_releves where site = v_site;

  v_from := case when v_ventes_fin is null then null else v_ventes_fin + 1 end;

  v_ventes := jsonb_build_object(
    'suivi', v_s.import_rappel_exports in ('ventes', 'ventes_stock'),
    'dernier_import', (v_ventes_at at time zone v_tz)::date,
    'etat', case
      when v_s.import_rappel_exports not in ('ventes', 'ventes_stock') then 'non_suivi'
      when v_ventes_at is null then 'jamais'
      when (v_ventes_at at time zone v_tz)::date >= v_due_date then 'a_jour'
      when v_today = v_due_date and (v_ventes_at at time zone v_tz)::date >= v_due_date - 7 then 'a_faire'
      else 'en_retard' end,
    'periode_debut', case when v_from is not null and v_from <= v_today - 1 then v_from end,
    'periode_fin', case when v_from is not null and v_from <= v_today - 1 then v_today - 1 end);

  v_stock := jsonb_build_object(
    'suivi', v_s.import_rappel_exports in ('stock', 'ventes_stock'),
    'dernier_import', (v_stock_at at time zone v_tz)::date,
    'etat', case
      when v_s.import_rappel_exports not in ('stock', 'ventes_stock') then 'non_suivi'
      when v_stock_at is null then 'jamais'
      when (v_stock_at at time zone v_tz)::date >= v_due_date then 'a_jour'
      when v_today = v_due_date and (v_stock_at at time zone v_tz)::date >= v_due_date - 7 then 'a_faire'
      else 'en_retard' end);

  v_global := case
    when 'en_retard' in (v_ventes->>'etat', v_stock->>'etat') then 'en_retard'
    when 'a_faire' in (v_ventes->>'etat', v_stock->>'etat') then 'a_faire'
    when 'jamais' in (v_ventes->>'etat', v_stock->>'etat') then 'jamais'
    else 'a_jour' end;

  -- Retard : depuis la PREMIERE échéance manquée après le plus ancien dernier import
  -- encore en défaut (jour local), pas depuis la plus récente échéance.
  select min(d) into v_dernier from (
    select (v_ventes->>'dernier_import')::date as d where v_ventes->>'etat' in ('a_faire', 'en_retard')
    union all
    select (v_stock->>'dernier_import')::date where v_stock->>'etat' in ('a_faire', 'en_retard')) x;
  if v_dernier is null then
    v_premiere := v_due_date;
  else
    v_premiere := (v_dernier + 1) + ((v_s.import_rappel_jour - extract(isodow from (v_dernier + 1))::int) + 7) % 7;
    if v_premiere > v_due_date then v_premiere := v_due_date; end if;
  end if;
  v_retard := case when v_global = 'a_jour' then 0 else greatest(v_today - v_premiere, 0) end;

  return jsonb_build_object(
    'evaluable', true, 'fuseau', v_tz,
    'jour', v_s.import_rappel_jour, 'heure', v_s.import_rappel_heure, 'exports', v_s.import_rappel_exports,
    'echeance', v_due_date, 'premiere_echeance_manquee', v_premiere, 'retard_jours', v_retard,
    'etat', v_global, 'ventes', v_ventes, 'stock', v_stock);
end;
$$;

revoke all on function public.import_cadence_etat() from public;
revoke all on function public.import_cadence_etat() from anon;
grant execute on function public.import_cadence_etat() to authenticated;
