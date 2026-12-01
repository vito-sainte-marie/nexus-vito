-- SOCLE S1 — résultats officiels : tâches, générations, lots publiés (#449).
--
-- Un moteur ne publie jamais directement : il demande un calcul (resultats_demander),
-- le réserve sous bail (resultats_reserver), puis publie un lot complet en une seule
-- transaction (resultats_publier). Le lot courant d'une station, d'un moteur et d'une
-- période est un pointeur ; les lots, lignes, déplacements, instantanés, incidents et
-- le graphe sont en ajout seul.
--
-- Règles tenues ici (fiche docs/conception/socle-resultats-officiels-s1.md) :
--   * aucune table n'est ouverte en écriture à un rôle client ; seules les fonctions
--     écrivent. Les fonctions d'écriture prennent la station en paramètre : elles ne
--     sont donc accordées qu'à service_role, jamais à authenticated ni anon ;
--   * lecture : policy par station + resultats_lire_courant, sans paramètre de station ;
--   * graphe des moteurs VIDE dans cette migration (les moteurs d'essai vivent dans
--     l'épreuve, en transaction annulée) ;
--   * périodes en texte canonique validé en base : AAAA-MM, AAAA-Www, AAAA-MM-JJ.

-- ===== Utilitaires : périodes =====
create or replace function public.resultats_periode_debut(p text)
returns date
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  y int; w int;
begin
  if p is null then return null; end if;
  if p ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    return make_date(substr(p, 1, 4)::int, substr(p, 6, 2)::int, 1);
  elsif p ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$' then
    y := substr(p, 1, 4)::int;
    w := substr(p, 7, 2)::int;
    if y < 1 then return null; end if;
    if w = 53 and extract(week from make_date(y, 12, 28))::int <> 53 then return null; end if;
    return (date_trunc('week', make_date(y, 1, 4))::date) + (w - 1) * 7;
  elsif p ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return make_date(substr(p, 1, 4)::int, substr(p, 6, 2)::int, substr(p, 9, 2)::int);
  end if;
  return null;
exception when others then
  return null;
end;
$$;

create or replace function public.resultats_periode_valide(p text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$ select public.resultats_periode_debut(p) is not null $$;

-- Fin exclusive de la période (premier jour qui n'en fait plus partie).
create or replace function public.resultats_periode_fin(p text)
returns date
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare d date;
begin
  d := public.resultats_periode_debut(p);
  if d is null then return null; end if;
  if p ~ '^[0-9]{4}-[0-9]{2}$' then return (d + interval '1 month')::date; end if;
  if p ~ '-W' then return d + 7; end if;
  return d + 1;
end;
$$;

-- ===== Utilitaires : somme de contrôle =====
create or replace function public.resultats_ligne_canonique(
  p_indicateur text, p_dimension text, p_valeur numeric, p_unite text, p_etat text, p_constat text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select concat_ws('|', p_indicateur, coalesce(p_dimension, ''), coalesce(p_valeur::text, ''),
                   coalesce(p_unite, ''), p_etat, p_constat)
$$;

create or replace function public.resultats_somme_controle(p_lignes text[])
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select encode(sha256(convert_to(coalesce((select string_agg(c, E'\n' order by c) from unnest(p_lignes) c), ''), 'UTF8')), 'hex')
$$;

-- ===== Utilitaire : ajout seul =====
create or replace function public.resultats_journal_immuable()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception '% : ajout seul (% interdit)', tg_table_name, tg_op using errcode = '55000';
end;
$$;

-- ===== Tables =====
-- Graphe des dépendances entre moteurs (ajout seul, vide à la livraison).
create table public.resultats_graphe (
  moteur text not null,
  amont_moteur text not null,
  majeure_amont int not null check (majeure_amont >= 0),
  bail_minutes int not null default 5 check (bail_minutes > 0), -- inutilisée en S1 : le bail vaut 5 minutes
  primary key (moteur, amont_moteur),
  check (moteur <> amont_moteur)
);

create table public.resultats_generations (
  site_id text not null references public.sites(site_id),
  moteur text not null,
  periode text not null check (public.resultats_periode_valide(periode)),
  derniere int not null check (derniere >= 1),
  primary key (site_id, moteur, periode)
);

create table public.resultats_taches (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(site_id),
  moteur text not null,
  version_moteur text not null,
  periode text not null check (public.resultats_periode_valide(periode)),
  cause text not null,
  empreinte_entrees text,
  cle_idempotence text not null,
  generation int not null check (generation >= 1),
  statut text not null default 'attente'
    check (statut in ('attente', 'en_cours', 'publiee', 'obsolete', 'echec', 'bloquee')),
  tentative int not null default 0,
  bail_jeton uuid,
  bail_echeance timestamptz,
  erreur text,
  a_relancer boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (site_id, cle_idempotence)
);
create unique index resultats_taches_active_uq
  on public.resultats_taches (site_id, moteur, periode)
  where statut in ('attente', 'en_cours');

-- Chaque clé d'idempotence reçue par resultats_demander, dans tous les statuts (y compris
-- pendant qu'un calcul est en cours, où aucune tâche ne porte la clé). Ajout seul.
create table public.resultats_demandes (
  site_id text not null references public.sites(site_id),
  cle_idempotence text not null,
  tache_id uuid not null references public.resultats_taches(id),
  generation int not null check (generation >= 1),
  recue_le timestamptz not null default now(),
  primary key (site_id, cle_idempotence)
);

create table public.resultats_lots (
  id uuid primary key,
  rang bigint generated always as identity,
  site_id text not null references public.sites(site_id),
  moteur text not null,
  version_moteur text not null,
  periode text not null check (public.resultats_periode_valide(periode)),
  generation int not null,
  tache_id uuid not null references public.resultats_taches(id),
  lots_amont uuid[] not null default '{}',
  periode_close boolean not null,
  somme_controle text not null,
  publie_le timestamptz not null default now(),
  unique (site_id, moteur, periode, generation)
);

create table public.resultats_lignes (
  lot_id uuid not null references public.resultats_lots(id),
  site_id text not null,
  indicateur text not null check (length(btrim(indicateur)) > 0),
  dimension text not null default '',
  valeur numeric,
  unite text not null default '',
  etat text not null check (etat in ('mesure', 'partiel', 'non_mesure')),
  constat text not null check (constat in ('constate', 'provisoire')),
  primary key (lot_id, indicateur, dimension),
  check (etat = 'non_mesure' or valeur is not null),
  check (etat <> 'non_mesure' or valeur is null)
);

create table public.resultats_courant (
  site_id text not null references public.sites(site_id),
  moteur text not null,
  periode text not null check (public.resultats_periode_valide(periode)),
  lot_id uuid not null references public.resultats_lots(id),
  maj_le timestamptz not null default now(),
  primary key (site_id, moteur, periode)
);

create table public.resultats_deplacements (
  id uuid primary key default gen_random_uuid(),
  rang bigint generated always as identity,
  site_id text not null,
  moteur text not null,
  periode text not null,
  de_lot uuid,
  vers_lot uuid not null,
  cause text not null,
  cree_le timestamptz not null default now()
);

create table public.resultats_instantanes (
  id uuid primary key default gen_random_uuid(),
  rang bigint generated always as identity,
  site_id text not null references public.sites(site_id),
  lots uuid[] not null,
  controle text not null check (controle in ('coherent')),
  somme_controle text not null,
  cree_le timestamptz not null default now()
);

create table public.resultats_incidents (
  id uuid primary key default gen_random_uuid(),
  rang bigint generated always as identity,
  site_id text not null,
  tache_id uuid,
  type text not null,
  detail text,
  cree_le timestamptz not null default now()
);

-- ===== Ajout seul + fermeture des accès =====
do $$
declare t text;
begin
  foreach t in array array['graphe', 'lots', 'lignes', 'deplacements', 'instantanes', 'incidents', 'demandes'] loop
    execute format('create trigger %I before update or delete on public.%I for each row execute function public.resultats_journal_immuable()',
                   'resultats_' || t || '_immuable', 'resultats_' || t);
    execute format('create trigger %I before truncate on public.%I for each statement execute function public.resultats_journal_immuable()',
                   'resultats_' || t || '_immuable_trunc', 'resultats_' || t);
  end loop;
  foreach t in array array['graphe', 'generations', 'taches', 'lots', 'lignes', 'courant', 'deplacements', 'instantanes', 'incidents', 'demandes'] loop
    execute format('alter table public.%I enable row level security', 'resultats_' || t);
    execute format('alter table public.%I force row level security', 'resultats_' || t);
    execute format('revoke all on public.%I from public, anon, authenticated', 'resultats_' || t);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('revoke all on public.%I from service_role', 'resultats_' || t);
    end if;
  end loop;
  -- Seules ouvertures de lecture : 4 tables, restreintes à la station de l'appelant.
  foreach t in array array['lots', 'lignes', 'courant', 'instantanes'] loop
    execute format('grant select on public.%I to authenticated', 'resultats_' || t);
    execute format('create policy %I on public.%I for select to authenticated using (site_id = public.current_employee_site_id())',
                   'resultats_' || t || '_lecture_station', 'resultats_' || t);
  end loop;
end $$;

-- ===== Demande de calcul =====
create or replace function public.resultats_demander(
  p_site text, p_moteur text, p_version text, p_periode text,
  p_cause text, p_empreinte text, p_cle text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_act public.resultats_taches%rowtype;
  v_gen int;
begin
  if p_cle is null or length(btrim(p_cle)) = 0
     or p_moteur is null or length(btrim(p_moteur)) = 0
     or p_version is null or length(btrim(p_version)) = 0
     or p_cause is null or length(btrim(p_cause)) = 0
     or p_site is null then
    raise exception 'resultats_demander : paramètre obligatoire absent' using errcode = '22023';
  end if;
  if not public.resultats_periode_valide(p_periode) then
    raise exception 'resultats_demander : période invalide (%)', p_periode using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_site || '|' || p_moteur || '|' || p_periode, 0));

  -- Même clé déjà reçue (quel que soit le statut de la tâche) : aucune génération consommée.
  select tache_id into v_id from public.resultats_demandes where site_id = p_site and cle_idempotence = p_cle;
  if found then return v_id; end if;
  select id into v_id from public.resultats_taches where site_id = p_site and cle_idempotence = p_cle;
  if found then return v_id; end if;

  select * into v_act from public.resultats_taches
   where site_id = p_site and moteur = p_moteur and periode = p_periode
     and statut in ('attente', 'en_cours')
   for update;

  insert into public.resultats_generations as g (site_id, moteur, periode, derniere)
  values (p_site, p_moteur, p_periode, 1)
  on conflict (site_id, moteur, periode) do update set derniere = g.derniere + 1
  returning derniere into v_gen;

  if v_act.id is not null and v_act.statut = 'en_cours' then
    -- Un calcul tourne : on ne le double pas. Sa génération est dépassée, il sera
    -- déclaré obsolète à la publication et un successeur sera mis en attente.
    update public.resultats_taches set a_relancer = true, maj_le = now() where id = v_act.id;
    insert into public.resultats_demandes (site_id, cle_idempotence, tache_id, generation)
    values (p_site, p_cle, v_act.id, v_gen);
    return v_act.id;
  end if;

  if v_act.id is not null then
    -- Tâche encore en attente : elle est remplacée (sa clé reste idempotente).
    update public.resultats_taches set statut = 'obsolete', maj_le = now() where id = v_act.id;
  end if;

  insert into public.resultats_taches
    (site_id, moteur, version_moteur, periode, cause, empreinte_entrees, cle_idempotence, generation)
  values (p_site, p_moteur, p_version, p_periode, p_cause, p_empreinte, p_cle, v_gen)
  returning id into v_id;
  insert into public.resultats_demandes (site_id, cle_idempotence, tache_id, generation)
  values (p_site, p_cle, v_id, v_gen);
  return v_id;
end;
$$;

-- Interne : tâche de remplacement après une publication refusée comme obsolète.
create or replace function public.resultats_creer_successeur(p_ancienne uuid, p_bump boolean, p_cause text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.resultats_taches%rowtype;
  v_gen int;
  v_id uuid;
begin
  select * into t from public.resultats_taches where id = p_ancienne;
  if not found then return null; end if;
  if p_bump then
    insert into public.resultats_generations as g (site_id, moteur, periode, derniere)
    values (t.site_id, t.moteur, t.periode, 1)
    on conflict (site_id, moteur, periode) do update set derniere = g.derniere + 1
    returning derniere into v_gen;
  else
    select derniere into v_gen from public.resultats_generations
     where site_id = t.site_id and moteur = t.moteur and periode = t.periode;
    v_gen := coalesce(v_gen, t.generation);
  end if;
  insert into public.resultats_taches
    (site_id, moteur, version_moteur, periode, cause, empreinte_entrees, cle_idempotence, generation)
  values (t.site_id, t.moteur, t.version_moteur, t.periode, p_cause, t.empreinte_entrees, 'succ:' || p_ancienne::text, v_gen)
  on conflict (site_id, cle_idempotence) do nothing
  returning id into v_id;
  return v_id;
end;
$$;

-- ===== Réservation sous bail de 5 minutes =====
create or replace function public.resultats_reserver(p_moteur text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  t public.resultats_taches%rowtype;
begin
  select id into v_id from public.resultats_taches
   where moteur = p_moteur and statut = 'attente'
   order by cree_le, id
   for update skip locked
   limit 1;
  if not found then return null; end if;
  update public.resultats_taches
     set statut = 'en_cours', bail_jeton = gen_random_uuid(),
         bail_echeance = now() + interval '5 minutes', maj_le = now()
   where id = v_id
   returning * into t;
  return jsonb_build_object(
    'tache_id', t.id, 'jeton', t.bail_jeton, 'site_id', t.site_id, 'moteur', t.moteur,
    'version_moteur', t.version_moteur, 'periode', t.periode, 'generation', t.generation,
    'empreinte_entrees', t.empreinte_entrees, 'echeance', t.bail_echeance);
end;
$$;

-- ===== Publication atomique =====
create or replace function public.resultats_publier(
  p_tache uuid, p_jeton uuid, p_lignes jsonb, p_lots_amont uuid[], p_periode_close boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.resultats_taches%rowtype;
  v_derniere int;
  v_amont uuid;
  v_tz text;
  v_fin date;
  v_terminee boolean;
  v_constat text;
  v_can text[];
  v_somme text;
  v_lot uuid := gen_random_uuid();
  v_prec uuid;
  v_aval record;
  v_vers text;
begin
  select * into t from public.resultats_taches where id = p_tache for update;
  if not found then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'tache_inconnue');
  end if;
  if t.statut <> 'en_cours' or t.bail_jeton is distinct from p_jeton then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'jeton_invalide');
  end if;
  if t.bail_echeance < now() then
    -- Bail expiré : on ne marque rien, resultats_recuperer remettra la tâche en attente.
    return jsonb_build_object('resultat', 'refuse', 'cause', 'bail_expire');
  end if;

  select derniere into v_derniere from public.resultats_generations
   where site_id = t.site_id and moteur = t.moteur and periode = t.periode;
  if coalesce(v_derniere, t.generation) > t.generation then
    update public.resultats_taches set statut = 'obsolete', bail_jeton = null, bail_echeance = null, maj_le = now() where id = t.id;
    perform public.resultats_creer_successeur(t.id, false, 'generation_depassee');
    return jsonb_build_object('resultat', 'obsolete', 'cause', 'generation_depassee');
  end if;

  p_lots_amont := coalesce(p_lots_amont, '{}');
  foreach v_amont in array p_lots_amont loop
    if not exists (
      select 1 from public.resultats_courant c
        join public.resultats_lots l on l.id = c.lot_id
       where c.lot_id = v_amont and c.site_id = t.site_id and c.periode = t.periode
         and exists (select 1 from public.resultats_graphe g where g.moteur = t.moteur and g.amont_moteur = l.moteur)
    ) then
      if exists (select 1 from public.resultats_lots l where l.id = v_amont and l.site_id = t.site_id) then
        update public.resultats_taches set statut = 'obsolete', bail_jeton = null, bail_echeance = null, maj_le = now() where id = t.id;
        perform public.resultats_creer_successeur(t.id, true, 'amont_perime');
        return jsonb_build_object('resultat', 'obsolete', 'cause', 'amont_perime');
      end if;
      return jsonb_build_object('resultat', 'refuse', 'cause', 'amont_inconnu');
    end if;
  end loop;

  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 then
    raise exception 'resultats_publier : lignes absentes ou mal formées' using errcode = '22023';
  end if;

  select coalesce(timezone, 'UTC') into v_tz from public.sites where site_id = t.site_id;
  v_fin := public.resultats_periode_fin(t.periode);
  v_terminee := (v_fin::timestamp at time zone coalesce(v_tz, 'UTC')) <= now();
  if coalesce(p_periode_close, false) and not v_terminee then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'periode_ouverte');
  end if;
  v_constat := case when coalesce(p_periode_close, false) then 'constate' else 'provisoire' end;

  select array_agg(public.resultats_ligne_canonique(l.indicateur, coalesce(l.dimension, ''), l.valeur,
                                                    coalesce(l.unite, ''), l.etat, v_constat))
    into v_can
    from jsonb_to_recordset(p_lignes) as l(indicateur text, dimension text, valeur numeric, unite text, etat text);
  v_somme := public.resultats_somme_controle(v_can);

  insert into public.resultats_lots
    (id, site_id, moteur, version_moteur, periode, generation, tache_id, lots_amont, periode_close, somme_controle)
  values (v_lot, t.site_id, t.moteur, t.version_moteur, t.periode, t.generation, t.id, p_lots_amont,
          coalesce(p_periode_close, false), v_somme);

  insert into public.resultats_lignes (lot_id, site_id, indicateur, dimension, valeur, unite, etat, constat)
  select v_lot, t.site_id, l.indicateur, coalesce(l.dimension, ''), l.valeur, coalesce(l.unite, ''), l.etat, v_constat
    from jsonb_to_recordset(p_lignes) as l(indicateur text, dimension text, valeur numeric, unite text, etat text);

  select lot_id into v_prec from public.resultats_courant
   where site_id = t.site_id and moteur = t.moteur and periode = t.periode;
  insert into public.resultats_courant as c (site_id, moteur, periode, lot_id)
  values (t.site_id, t.moteur, t.periode, v_lot)
  on conflict (site_id, moteur, periode) do update set lot_id = excluded.lot_id, maj_le = now();
  insert into public.resultats_deplacements (site_id, moteur, periode, de_lot, vers_lot, cause)
  values (t.site_id, t.moteur, t.periode, v_prec, v_lot, t.cause);

  update public.resultats_taches
     set statut = 'publiee', bail_jeton = null, bail_echeance = null, maj_le = now()
   where id = t.id;

  -- Moteurs aval déclarés au graphe : recalcul demandé, jamais déclenché pour les autres.
  for v_aval in select moteur from public.resultats_graphe where amont_moteur = t.moteur order by moteur loop
    select version_moteur into v_vers from public.resultats_taches
     where site_id = t.site_id and moteur = v_aval.moteur order by cree_le desc limit 1;
    perform public.resultats_demander(t.site_id, v_aval.moteur, coalesce(v_vers, '1'), t.periode,
                                      'amont:' || v_lot::text, v_somme, 'amont:' || v_lot::text || ':' || v_aval.moteur);
  end loop;

  return jsonb_build_object('resultat', 'publie', 'lot_id', v_lot, 'cause', null);
end;
$$;

-- ===== Échec déclaré par le moteur =====
create or replace function public.resultats_echouer(p_tache uuid, p_jeton uuid, p_erreur text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare t public.resultats_taches%rowtype;
begin
  select * into t from public.resultats_taches where id = p_tache for update;
  if not found or t.statut <> 'en_cours' or t.bail_jeton is distinct from p_jeton then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'jeton_invalide');
  end if;
  update public.resultats_taches
     set statut = 'echec', erreur = left(coalesce(p_erreur, ''), 2000), bail_jeton = null, bail_echeance = null, maj_le = now()
   where id = t.id;
  insert into public.resultats_incidents (site_id, tache_id, type, detail)
  values (t.site_id, t.id, 'echec_tache', left(coalesce(p_erreur, ''), 2000));
  return jsonb_build_object('resultat', 'echec');
end;
$$;

-- ===== Récupération des baux expirés =====
create or replace function public.resultats_recuperer()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  n int := 0;
begin
  for r in select id, site_id, tentative from public.resultats_taches
            where statut = 'en_cours' and bail_echeance < now()
            for update skip locked loop
    if r.tentative + 1 >= 3 then
      update public.resultats_taches
         set statut = 'bloquee', tentative = r.tentative + 1, bail_jeton = null, bail_echeance = null,
             erreur = 'bail expiré 3 fois', maj_le = now()
       where id = r.id;
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site_id, r.id, 'tache_bloquee', 'bail expiré 3 fois');
    else
      update public.resultats_taches
         set statut = 'attente', tentative = r.tentative + 1, bail_jeton = null, bail_echeance = null, maj_le = now()
       where id = r.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ===== Instantané cohérent =====
create or replace function public.resultats_instantane(p_site text, p_lots uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_n int;
  v_id uuid;
  v_somme text;
begin
  if p_lots is null or cardinality(p_lots) = 0 then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'lots_absents');
  end if;
  select count(*) into v_n from public.resultats_lots where id = any (p_lots);
  if v_n <> (select count(distinct x) from unnest(p_lots) x) then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'lot_inconnu');
  end if;
  if exists (select 1 from public.resultats_lots where id = any (p_lots) and site_id <> p_site) then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'autre_station');
  end if;

  -- Un même moteur et une même période ne peuvent apparaître qu'avec un seul lot,
  -- qu'il soit dans l'instantané ou cité comme amont par l'un de ses lots.
  if exists (
    select 1 from (
      select l.moteur, l.periode, l.id from public.resultats_lots l where l.id = any (p_lots)
      union
      select a.moteur, a.periode, a.id
        from public.resultats_lots l
        cross join lateral unnest(l.lots_amont) u(id)
        join public.resultats_lots a on a.id = u.id
       where l.id = any (p_lots)
    ) q
    group by q.moteur, q.periode
    having count(distinct q.id) > 1
  ) then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'amont_different');
  end if;

  -- Majeure de l'amont conforme au graphe (égalité de la version majeure).
  if exists (
    select 1
      from public.resultats_lots l
      cross join lateral unnest(l.lots_amont) u(id)
      join public.resultats_lots a on a.id = u.id
      join public.resultats_graphe g on g.moteur = l.moteur and g.amont_moteur = a.moteur
     where l.id = any (p_lots)
       and split_part(a.version_moteur, '.', 1) <> g.majeure_amont::text
  ) then
    return jsonb_build_object('resultat', 'refuse', 'cause', 'version_incompatible');
  end if;

  select resultats_somme_controle(array_agg(somme_controle)) into v_somme
    from public.resultats_lots where id = any (p_lots);
  insert into public.resultats_instantanes (site_id, lots, controle, somme_controle)
  values (p_site, (select array_agg(distinct x order by x) from unnest(p_lots) x), 'coherent', v_somme)
  returning id into v_id;
  return jsonb_build_object('resultat', 'ok', 'instantane_id', v_id);
end;
$$;

-- ===== Lecture : la station vient de l'appelant, jamais d'un paramètre =====
create or replace function public.resultats_lire_courant(p_moteur text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_actif boolean;
  v_lot public.resultats_lots%rowtype;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true then
    raise exception 'resultats_lire_courant : employé actif requis' using errcode = '42501';
  end if;
  select l.* into v_lot
    from public.resultats_courant c join public.resultats_lots l on l.id = c.lot_id
   where c.site_id = v_site and c.moteur = p_moteur and c.periode = p_periode;
  if not found then return null; end if;
  return jsonb_build_object(
    'lot_id', v_lot.id, 'generation', v_lot.generation, 'periode_close', v_lot.periode_close,
    'publie_le', v_lot.publie_le, 'somme_controle', v_lot.somme_controle,
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object('indicateur', g.indicateur, 'dimension', g.dimension, 'valeur', g.valeur,
                                          'unite', g.unite, 'etat', g.etat, 'constat', g.constat)
                       order by g.indicateur, g.dimension)
        from public.resultats_lignes g where g.lot_id = v_lot.id), '[]'::jsonb));
end;
$$;

-- ===== Droits d'exécution =====
do $$
declare f text;
begin
  foreach f in array array[
    'resultats_periode_debut(text)', 'resultats_periode_valide(text)', 'resultats_periode_fin(text)',
    'resultats_ligne_canonique(text,text,numeric,text,text,text)', 'resultats_somme_controle(text[])',
    'resultats_journal_immuable()',
    'resultats_demander(text,text,text,text,text,text,text)', 'resultats_creer_successeur(uuid,boolean,text)',
    'resultats_reserver(text)', 'resultats_publier(uuid,uuid,jsonb,uuid[],boolean)',
    'resultats_echouer(uuid,uuid,text)', 'resultats_recuperer()', 'resultats_instantane(text,uuid[])',
    'resultats_lire_courant(text,text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('revoke all on function public.%s from anon', f);
    execute format('revoke all on function public.%s from authenticated', f);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    foreach f in array array[
      'resultats_demander(text,text,text,text,text,text,text)', 'resultats_reserver(text)',
      'resultats_publier(uuid,uuid,jsonb,uuid[],boolean)', 'resultats_echouer(uuid,uuid,text)',
      'resultats_recuperer()', 'resultats_instantane(text,uuid[])'
    ] loop
      execute format('grant execute on function public.%s to service_role', f);
    end loop;
  end if;
end $$;
revoke all on function public.resultats_lire_courant(text, text) from service_role;
grant execute on function public.resultats_lire_courant(text, text) to authenticated;

-- ===== Récupération planifiée : NON planifiée par cette migration =====
-- Règle alignée sur DC5 (20261130180000) : l'activation du job est une décision distincte du gérant.
-- Activation  : select cron.schedule('resultats-recuperer', '* * * * *', 'select public.resultats_recuperer()');
-- Désactivation : select cron.unschedule('resultats-recuperer');
-- En S1 aucun moteur ne remplit la file : rien ne se perd tant que le job n'est pas posé.
