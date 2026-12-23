-- Retour de SUIVI-PAGES-CONSULTEES, contre-audit P1 (20261223160000_suivi_pages_resume_couverture.sql) : remet le corps de 20261222100000, à l'identique.
-- La fonction ne crée aucune donnée : le retour ne perd rien. La page nouvelle sur cette fonction ancienne n'affiche plus le nombre d'ouvertures (jouable avec ou sans le code).
begin;
set local lock_timeout = '3s';

create or replace function public.suivi_pages_resume(p_site text, p_jours integer)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_tz        text;
  v_au        date;
  v_du        date;
  v_borne_du  timestamptz;
  v_borne_au  timestamptz;
  v_depuis    timestamptz;
  v_pers      jsonb;
  v_ouvert    integer;
  v_total     integer;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  if p_jours is null or p_jours not in (7, 30, 90) then
    raise exception 'valeur_invalide : la periode est de 7, 30 ou 90 jours' using errcode = 'P0001';
  end if;
  if p_site is null or not (
       ((select current_employee_role()) = 'gerant' and p_site = (select current_employee_site_id()))
       or ((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = p_site and s.acces_createur_autorise = true))
     ) then
    raise exception 'droit_refuse : le suivi des pages est reserve au gerant du site et au createur autorise' using errcode = 'P0001';
  end if;

  select s.timezone into v_tz from sites s where s.site_id = p_site;
  if v_tz is null or btrim(v_tz) = '' then
    raise exception 'fuseau_absent : la station n''a pas de fuseau horaire' using errcode = 'P0001';
  end if;

  v_au := (now() at time zone v_tz)::date;
  v_du := v_au - (p_jours - 1);
  v_borne_du := v_du::timestamp at time zone v_tz;
  v_borne_au := (v_au + 1)::timestamp at time zone v_tz;

  select min(pc.vue_le) into v_depuis from pages_consultees pc where pc.site = p_site;

  with pers as (
    select e.id, e.nom
    from employees e
    where e.site_id = p_site and e.actif = true and e.compte_test = false
  ),
  ag as (
    select pc.employee_id,
           count(distinct (pc.vue_le at time zone v_tz)::date)::integer as jours,
           count(distinct pc.page)::integer as pages,
           max(pc.vue_le) as derniere
    from pages_consultees pc
    where pc.site = p_site and pc.vue_le >= v_borne_du and pc.vue_le < v_borne_au
    group by pc.employee_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('employee_id', p.id, 'nom', p.nom, 'jours', coalesce(a.jours, 0), 'pages', coalesce(a.pages, 0), 'derniere', a.derniere)
                            order by lower(p.nom), p.id), '[]'::jsonb),
         (count(*) filter (where coalesce(a.jours, 0) > 0))::integer,
         count(*)::integer
    into v_pers, v_ouvert, v_total
  from pers p left join ag a on a.employee_id = p.id;

  return jsonb_build_object(
    'site', p_site, 'jours', p_jours, 'fuseau', v_tz, 'du', v_du, 'au', v_au,
    'borne_du', v_borne_du, 'borne_au', v_borne_au, 'depuis', v_depuis, 'couverte', (v_depuis is not null and v_depuis <= v_borne_du),
    'ouvert', v_ouvert, 'total', v_total, 'personnes', v_pers);
end
$fn$;

revoke all on function public.suivi_pages_resume(text, integer) from public;
revoke all on function public.suivi_pages_resume(text, integer) from anon;
revoke all on function public.suivi_pages_resume(text, integer) from authenticated;
grant execute on function public.suivi_pages_resume(text, integer) to authenticated;

commit;
