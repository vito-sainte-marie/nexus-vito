-- Remplacement de périodes d'import : M périodes retirées contre N imports mensuels.
-- Fiche : docs/conception/remplacement-periode-import.md (validée), complément Guardian 7314227540.
-- Une seule transaction, rôle gérant contrôlé dans la fonction, aperçu puis confirmation par empreinte,
-- jours perdus visibles et confirmés explicitement, journal append-only, aucun recalcul des lots S2.

create table if not exists public.import_remplacements (
  id uuid primary key default gen_random_uuid(),
  site text not null,
  employe_id uuid not null,
  cree_le timestamptz not null default now(),
  periodes_retirees jsonb not null,
  lots_remplacants jsonb not null,
  lignes_retirees integer not null,
  lignes_ajoutees integer not null,
  jours_perdus integer not null default 0,
  jours_perdus_confirmes boolean not null default false,
  empreinte text not null
);

alter table public.import_remplacements enable row level security;

drop policy if exists import_remplacements_lecture_gerant on public.import_remplacements;
create policy import_remplacements_lecture_gerant on public.import_remplacements
  for select to authenticated
  using (public.current_employee_role() = 'gerant' and site = public.current_employee_site_id());

revoke all on public.import_remplacements from public, anon, authenticated;
grant select on public.import_remplacements to authenticated;

create or replace function public.import_remplacements_immuable()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'import_remplacements est append-only' using errcode = 'P0001';
end $$;

drop trigger if exists import_remplacements_immuable on public.import_remplacements;
create trigger import_remplacements_immuable
  before update or delete on public.import_remplacements
  for each row execute function public.import_remplacements_immuable();

create or replace function public.import_remplacer_periodes(
  p_site text,
  p_periodes jsonb,
  p_batch_ids uuid[],
  p_apercu boolean default true,
  p_empreinte text default null,
  p_confirme_jours_perdus boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_site text;
  v_retirees jsonb;
  v_lots jsonb;
  v_nb_retirees int;
  v_nb_lots int;
  v_lignes_retirees int;
  v_lignes_ajoutees int;
  v_perdus int;
  v_plages jsonb;
  v_s2 jsonb;
  v_emp text;
  v_inserees int;
  v_id uuid;
begin
  select e.role, e.site_id into v_role, v_site from public.employees e where e.id = v_uid;
  if v_uid is null or v_role is distinct from 'gerant' then
    raise exception 'Droit réservé au gérant' using errcode = '42501';
  end if;
  if p_site is null or p_site is distinct from v_site then
    raise exception 'Station différente de celle du gérant' using errcode = '42501';
  end if;
  if p_periodes is null or jsonb_typeof(p_periodes) <> 'array' or jsonb_array_length(p_periodes) = 0 then
    raise exception 'Aucune période à retirer' using errcode = 'P0001';
  end if;
  if p_batch_ids is null or cardinality(p_batch_ids) = 0 then
    raise exception 'Aucun import remplaçant' using errcode = 'P0001';
  end if;

  drop table if exists _rm, _lots, _perdus;
  -- périodes retirées : doivent exister dans products pour la station
  create temp table _rm on commit drop as
    select distinct (x->>'debut')::date as debut, (x->>'fin')::date as fin
    from jsonb_array_elements(p_periodes) x;
  v_nb_retirees := (select count(*) from _rm);
  if exists (select 1 from _rm r where not exists (
      select 1 from public.products p where p.site = p_site and p.periode_debut = r.debut and p.periode_fin = r.fin)) then
    raise exception 'Une période à retirer n''existe pas pour cette station' using errcode = 'P0001';
  end if;

  -- lots remplaçants : prêts, ventes, même station, mois civil complet, sans doublon
  if (select count(distinct b) from unnest(p_batch_ids) b) <> cardinality(p_batch_ids) then
    raise exception 'Un même import est cité deux fois' using errcode = 'P0001';
  end if;
  create temp table _lots on commit drop as
    select b.id, b.periode_debut as debut, b.periode_fin as fin, b.fichier_hash
    from public.import_batches b
    where b.id = any(p_batch_ids) and b.site = p_site and b.intention = 'ventes_catalogue' and b.statut = 'ready';
  v_nb_lots := (select count(*) from _lots);
  if v_nb_lots <> cardinality(p_batch_ids) then
    raise exception 'Un import remplaçant est introuvable, d''une autre station ou pas prêt' using errcode = 'P0001';
  end if;
  if exists (select 1 from _lots l where l.debut is null or l.fin is null
      or l.debut <> date_trunc('month', l.debut)::date
      or l.fin <> (date_trunc('month', l.debut) + interval '1 month - 1 day')::date) then
    raise exception 'Un import remplaçant n''est pas un mois civil complet' using errcode = 'P0001';
  end if;
  if exists (select 1 from _lots a join _lots b on a.id < b.id and a.debut <= b.fin and b.debut <= a.fin) then
    raise exception 'Deux imports remplaçants se recoupent' using errcode = 'P0001';
  end if;
  -- refus d'un lot qui recoupe une période conservée
  if exists (
      select 1 from _lots l join (
        select distinct periode_debut d, periode_fin f from public.products where site = p_site
      ) c on l.debut <= c.f and c.d <= l.fin
      where not exists (select 1 from _rm r where r.debut = c.d and r.fin = c.f)) then
    raise exception 'Un import remplaçant recoupe une période conservée' using errcode = 'P0001';
  end if;

  -- jours retirés moins jours importés
  create temp table _perdus on commit drop as
    select j::date as jour from _rm r, generate_series(r.debut, r.fin, interval '1 day') j
    except
    select j::date from _lots l, generate_series(l.debut, l.fin, interval '1 day') j;
  v_perdus := (select count(*) from _perdus);
  select coalesce(jsonb_agg(jsonb_build_object('debut', mn, 'fin', mx) order by mn), '[]'::jsonb) into v_plages
  from (select min(jour) mn, max(jour) mx from (
          select jour, jour - (row_number() over (order by jour))::int as g from _perdus) t group by g) u;

  select coalesce(jsonb_agg(jsonb_build_object('debut', r.debut, 'fin', r.fin,
           'lignes', s.n, 'ca', s.ca) order by r.debut, r.fin), '[]'::jsonb),
         coalesce(sum(s.n), 0)
    into v_retirees, v_lignes_retirees
  from _rm r
  cross join lateral (
    select count(*)::int n, coalesce(sum(p.ca), 0) ca from public.products p
    where p.site = p_site and p.periode_debut = r.debut and p.periode_fin = r.fin) s;

  select coalesce(jsonb_agg(jsonb_build_object('batch_id', l.id, 'debut', l.debut, 'fin', l.fin,
           'fichier_hash', l.fichier_hash, 'lignes', s.n) order by l.debut), '[]'::jsonb),
         coalesce(sum(s.n), 0)
    into v_lots, v_lignes_ajoutees
  from _lots l
  cross join lateral (
    select count(*)::int n from public.import_row_results r
    where r.batch_id = l.id and r.statut not in ('rejetee')) s;

  -- lots S2 touchés : affichés, jamais recalculés
  select coalesce(jsonb_agg(jsonb_build_object('periode', t.periode, 'generation', t.generation,
           'periode_close', t.periode_close) order by t.periode, t.generation), '[]'::jsonb) into v_s2
  from public.resultats_lots t
  where t.site_id = p_site and t.moteur = 'produits'
    and exists (select 1 from _rm r
      where to_date(t.periode || '-01', 'YYYY-MM-DD') <= r.fin
        and (to_date(t.periode || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date >= r.debut);

  v_emp := md5(jsonb_build_object('site', p_site, 'retirees', v_retirees, 'lots', v_lots, 'perdus', v_perdus)::text);

  if p_apercu then
    return jsonb_build_object('apercu', true, 'site', p_site, 'periodes_retirees', v_retirees,
      'lots_remplacants', v_lots, 'lignes_retirees', v_lignes_retirees, 'lignes_ajoutees', v_lignes_ajoutees,
      'jours_perdus', v_perdus, 'plages_perdues', v_plages, 'lots_s2_touches', v_s2, 'empreinte', v_emp);
  end if;

  if p_empreinte is distinct from v_emp then
    raise exception 'Les données ont changé depuis l''aperçu : relancer l''aperçu' using errcode = 'P0001';
  end if;
  if v_perdus > 0 and p_confirme_jours_perdus is not true then
    raise exception 'Confirmer explicitement le retrait des jours non remplacés' using errcode = 'P0001';
  end if;

  delete from public.products p using _rm r
   where p.site = p_site and p.periode_debut = r.debut and p.periode_fin = r.fin;

  insert into public.products (site, periode_debut, periode_fin, categorie, article, code_barres,
      quantite, prix_achat, prix_vente, tva, ca, marge, imported_by)
  select p_site, l.debut, l.fin,
         r.valeurs->>'categorie', r.valeurs->>'article', nullif(r.valeurs->>'code_barres', ''),
         nullif(r.valeurs->>'quantite', '')::numeric, nullif(r.valeurs->>'prix_achat', '')::numeric,
         nullif(r.valeurs->>'prix_vente', '')::numeric, nullif(r.valeurs->>'tva', '')::numeric,
         coalesce(nullif(r.valeurs->>'ca', '')::numeric, 0), coalesce(nullif(r.valeurs->>'marge', '')::numeric, 0),
         b.auteur_id
  from _lots l
  join public.import_batches b on b.id = l.id
  join public.import_row_results r on r.batch_id = l.id and r.statut not in ('rejetee');
  get diagnostics v_inserees = row_count;

  update public.import_batches set statut = 'published', publie_le = now() where id in (select id from _lots);
  update public.import_batches set statut = 'superseded'
   where id in (select remplace_batch_id from public.import_batches where id in (select id from _lots) and remplace_batch_id is not null);

  insert into public.import_remplacements (site, employe_id, periodes_retirees, lots_remplacants,
      lignes_retirees, lignes_ajoutees, jours_perdus, jours_perdus_confirmes, empreinte)
  values (p_site, v_uid, v_retirees, v_lots, v_lignes_retirees, v_inserees, v_perdus, v_perdus > 0, v_emp)
  returning id into v_id;

  insert into public.import_audit_log (batch_id, site, action, employe_id, details)
  select l.id, p_site, 'remplacement_periodes', v_uid,
         jsonb_build_object('remplacement_id', v_id, 'empreinte', v_emp, 'jours_perdus', v_perdus)
  from _lots l;

  return jsonb_build_object('apercu', false, 'remplacement_id', v_id, 'lignes_retirees', v_lignes_retirees,
    'lignes_ajoutees', v_inserees, 'jours_perdus', v_perdus, 'empreinte', v_emp);
end $$;

revoke all on function public.import_remplacer_periodes(text, jsonb, uuid[], boolean, text, boolean) from public, anon;
grant execute on function public.import_remplacer_periodes(text, jsonb, uuid[], boolean, text, boolean) to authenticated;
