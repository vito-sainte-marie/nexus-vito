-- CONTROLE-CATALOGUE, lot 1, incrément CC-1 (base) : observations de scan, anomalies de catalogue, événements de statut, droits, RPC, purge.
-- Fiche : docs/conception/controle-catalogue-audit-fiche.md (#692), sections 4 et 6.0 ; arbitrage du gérant du 21/12 (Guardian 7923422762).
-- Contrat des RPC : docs/conception/controle-catalogue-cc1-contrat.md.
--
-- Ce que fait la migration :
--   1. Trois tables en AJOUT SEUL (aucune politique update ni delete) : catalogue_observations (un fait de scan par produit et par tournée, sans AUCUNE quantité),
--      catalogue_anomalies (une anomalie par site, type et clé d'article), catalogue_anomalie_evenements (les statuts : le statut courant est le dernier événement).
--   2. Une fonction de droit unique, catalogue_droit(site, niveau) : « bureau » = manager, gérant, créateur autorisé ; « signaler » = bureau OU le renfort DU JOUR
--      (même population que le relevé Dates courtes, D5) ; « gerant » = gérant et créateur autorisé seuls (D6). Le renfort est celui qui a pris le poste de renfort
--      aujourd'hui (shifts.role, statut en_cours), lu par la fonction existante dates_courtes_poste_du_jour() (décision du gérant du 23/11, migration
--      20261124140000) : employees.role n'est que le poste préféré et ne donne aucun droit de renfort. Une seule lecture du poste, jamais recopiée ici. Les politiques et les RPC l'appellent :
--      une seule règle, une seule voix.
--   3. D6 contrôlé côté serveur à trois étages : politique d'insertion des événements (approuvée et déclarée appliquée exigent le niveau gérant ; la proposition, calculée par NEXUS à la détection, se pose au niveau signaler), déclencheur d'ordre
--      des statuts, et refus explicite dans la RPC. Un client qui écrit directement dans la table ne contourne rien.
--   4. Quatre RPC SECURITY INVOKER (la RLS de l'appelant s'applique), search_path fixé, qui n'écrivent QUE dans ces trois tables : controle_catalogue_signaler,
--      controle_catalogue_changer_statut, controle_catalogue_lister, controle_catalogue_tournee. Dédoublonnage : un produit vu deux fois dans une tournée donne UNE
--      observation et UNE anomalie par type (index uniques, 23505 traité comme succès dans un bloc, jamais on conflict : sans politique select l'upsert échoue sous RLS).
--   5. Purge pg_cron à 90 jours (nom unique, unschedule puis schedule). Sans pg_cron la migration échoue.
-- Types d'anomalie du lot 1 : B, C, D, E (cas du gérant). Statuts du lot 1 : detecte, proposition_a_examiner, correction_approuvee, correction_declaree_appliquee.
-- Les lots 2 et 3 ajoutent F, G et « vérifiée par import » en remplaçant les contraintes nommées catalogue_anomalies_type_chk et catalogue_evenements_statut_chk
-- (drop constraint puis add constraint) : aucune table à réécrire, aucune colonne à changer.
-- NEXUS n'écrit JAMAIS dans Decenium et aucune de ces tables ne dit « corrigé » : la catégorie de l'import (categorie_import) reste distincte de la catégorie proposée
-- (categorie_proposee) ; « correction déclarée appliquée » est la déclaration du gérant, pas un constat.
-- Aucune écriture dans products, controles_stock, les tables Dates courtes, inventaire_alertes ni nexus_risk_signals.
-- Colonne générée : aucune (leçon du 42P17 de pages_consultees). Fonctions : toutes SECURITY INVOKER.
--
-- Rejouable : create table/index if not exists, drop policy/trigger if exists, create or replace. Retour : supabase/retours/20261222120000_retour_controle_catalogue_base.sql.
-- Épreuves à jouer par Guardian SEUL sur Test : outils/controle-catalogue-rls-test.sql (après outils/controle-catalogue-catalogue-avant.sql et la migration).

begin;
set local lock_timeout = '3s';

-- 1. Fonction de droit (créée avant les politiques qui l'appellent).
create or replace function public.catalogue_droit(p_site text, p_niveau text)
returns boolean
language sql
stable
security invoker
set search_path = public, pg_temp
as $fn$
  select coalesce(
    case
      when p_site is null then false
      when (select je_suis_createur()) and exists (select 1 from sites s where s.site_id = p_site and s.acces_createur_autorise = true) then true
      when p_site is distinct from (select current_employee_site_id()) then false
      when p_niveau = 'signaler' then (select current_employee_role()) = any (array['manager', 'gerant'])
                                      or (select dates_courtes_poste_du_jour()) is not distinct from 'renfort'
      else (select current_employee_role()) = any (case p_niveau
             when 'bureau'   then array['manager', 'gerant']
             when 'gerant'   then array['gerant']
             else array[]::text[] end)
    end, false)
$fn$;

revoke all on function public.catalogue_droit(text, text) from public;
revoke all on function public.catalogue_droit(text, text) from anon;
revoke all on function public.catalogue_droit(text, text) from authenticated;
grant execute on function public.catalogue_droit(text, text) to authenticated;

comment on function public.catalogue_droit(text, text) is
  'CONTROLE-CATALOGUE : droit sur un site. Niveaux : signaler (bureau ou renfort du jour, lu par la fonction du poste du jour), bureau (manager, gerant, createur autorise), gerant (gerant et createur autorise seuls). SECURITY INVOKER, lecture seule. Faux pour tout autre role, anon, site absent ou autre site.';

-- 2. Observations : un fait de scan, sans quantité. Une ligne par produit et par tournée.
create table if not exists public.catalogue_observations (
  id               uuid primary key default gen_random_uuid(),
  site             text not null references public.sites(site_id),
  tournee_id       uuid not null,
  employee_id      uuid not null default auth.uid() references public.employees(id) on delete cascade,
  cle_article      text not null constraint catalogue_observations_cle_chk check (cle_article ~ '^(gtin14|code|nom):.{1,110}$'),
  code_lu          text constraint catalogue_observations_code_chk check (code_lu is null or char_length(code_lu) between 1 and 48),
  designation      text constraint catalogue_observations_designation_chk check (designation is null or char_length(designation) between 1 and 200),
  categorie_import text constraint catalogue_observations_categorie_chk check (categorie_import is null or char_length(categorie_import) between 1 and 80),
  cas              text not null constraint catalogue_observations_cas_chk check (cas in ('A', 'B', 'C', 'D', 'E')),
  vu_le            timestamptz not null default now()
);
comment on table public.catalogue_observations is
  'Contrôle catalogue : un fait de scan par produit et par tournée (clé d''article, code lu, désignation, catégorie de l''import, cas A à E, heure du serveur). AUCUNE quantité : un scan n''est pas un comptage. Ajout seul, conservée 90 jours (tâche pg_cron nexus_purge_controle_catalogue).';
create unique index if not exists ux_catalogue_observations_tournee_cle on public.catalogue_observations (site, tournee_id, cle_article);
create index if not exists idx_catalogue_observations_site_vu on public.catalogue_observations (site, vu_le);

-- 3. Anomalies : une par site, type et clé d'article. Les types F et G des lots 2 et 3 s'ajoutent en remplaçant la contrainte nommée.
create table if not exists public.catalogue_anomalies (
  id                 uuid primary key default gen_random_uuid(),
  site               text not null references public.sites(site_id),
  type               text not null constraint catalogue_anomalies_type_chk check (type in ('B', 'C', 'D', 'E')),
  cle_article        text not null constraint catalogue_anomalies_cle_chk check (cle_article ~ '^(gtin14|code|nom):.{1,110}$'),
  code_lu            text constraint catalogue_anomalies_code_chk check (code_lu is null or char_length(code_lu) between 1 and 48),
  designation        text constraint catalogue_anomalies_designation_chk check (designation is null or char_length(designation) between 1 and 200),
  categorie_import   text constraint catalogue_anomalies_categorie_import_chk check (categorie_import is null or char_length(categorie_import) between 1 and 80),
  categorie_proposee text constraint catalogue_anomalies_categorie_proposee_chk check (categorie_proposee is null or (char_length(categorie_proposee) between 1 and 80 and type in ('B', 'C') and categorie_proposee is distinct from categorie_import)),
  motif              text constraint catalogue_anomalies_motif_chk check (motif is null or char_length(motif) between 1 and 200),
  cree_par           uuid default auth.uid() references public.employees(id) on delete set null,
  cree_le            timestamptz not null default now(),
  constraint ux_catalogue_anomalies_id_site unique (id, site)
);
comment on table public.catalogue_anomalies is
  'Contrôle catalogue : une anomalie par (site, type, clé d''article). categorie_import = la catégorie que l''import porte ; categorie_proposee = la proposition, jamais écrite dans Decenium. Le statut courant est le dernier événement de catalogue_anomalie_evenements. Ajout seul, conservée 90 jours après le dernier événement.';
create unique index if not exists ux_catalogue_anomalies_site_type_cle on public.catalogue_anomalies (site, type, cle_article);
create index if not exists idx_catalogue_anomalies_site_cree on public.catalogue_anomalies (site, cree_le);

-- 4. Événements de statut, en ajout seul. Un statut ne se pose qu'une fois par anomalie (index unique).
create table if not exists public.catalogue_anomalie_evenements (
  id          uuid primary key default gen_random_uuid(),
  site        text not null references public.sites(site_id),
  anomalie_id uuid not null,
  statut      text not null constraint catalogue_evenements_statut_chk check (statut in ('detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee')),
  employee_id uuid default auth.uid() references public.employees(id) on delete set null,
  note        text constraint catalogue_evenements_note_chk check (note is null or char_length(note) between 1 and 200),
  cree_le     timestamptz not null default clock_timestamp(),
  constraint catalogue_evenements_anomalie_fk foreign key (anomalie_id, site) references public.catalogue_anomalies (id, site) on delete cascade
);
comment on table public.catalogue_anomalie_evenements is
  'Contrôle catalogue : historique des statuts d''une anomalie (detecte, proposition_a_examiner, correction_approuvee, correction_declaree_appliquee). Ajout seul. Approuvée et déclarée appliquée : gérant seul (politique, déclencheur d''ordre et RPC). « Déclarée appliquée » est une déclaration : NEXUS n''écrit rien dans Decenium.';
-- cree_le = clock_timestamp() et non now() : deux événements posés dans la MÊME transaction (detecte puis proposition) doivent garder leur ordre ; avec now(), ils auraient
-- le même instant et le « dernier événement » serait tiré au hasard par l'identifiant.
create unique index if not exists ux_catalogue_evenements_anomalie_statut on public.catalogue_anomalie_evenements (anomalie_id, statut);
create index if not exists idx_catalogue_evenements_site_cree on public.catalogue_anomalie_evenements (site, cree_le);

-- 5. Déclencheur d'ordre des statuts (lecture des événements sous la RLS de l'appelant ; SECURITY INVOKER).
create or replace function public.catalogue_evenement_ordre()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $fn$
begin
  if new.statut = 'detecte' then
    if exists (select 1 from catalogue_anomalie_evenements e where e.anomalie_id = new.anomalie_id) then
      raise exception 'transition_refusee : detecte se pose une seule fois, en premier' using errcode = 'P0001';
    end if;
  elsif new.statut = 'proposition_a_examiner' then
    if not exists (select 1 from catalogue_anomalie_evenements e where e.anomalie_id = new.anomalie_id and e.statut = 'detecte')
       or exists (select 1 from catalogue_anomalie_evenements e where e.anomalie_id = new.anomalie_id and e.statut in ('correction_approuvee', 'correction_declaree_appliquee')) then
      raise exception 'transition_refusee : une proposition suit la detection et precede l''approbation' using errcode = 'P0001';
    end if;
  elsif new.statut = 'correction_approuvee' then
    if not exists (select 1 from catalogue_anomalie_evenements e where e.anomalie_id = new.anomalie_id and e.statut = 'detecte') then
      raise exception 'transition_refusee : approbation d''une anomalie non detectee' using errcode = 'P0001';
    end if;
  elsif new.statut = 'correction_declaree_appliquee' then
    if not exists (select 1 from catalogue_anomalie_evenements e where e.anomalie_id = new.anomalie_id and e.statut = 'correction_approuvee') then
      raise exception 'transition_refusee : une correction se declare appliquee apres son approbation' using errcode = 'P0001';
    end if;
  end if;
  return new;
end
$fn$;
revoke all on function public.catalogue_evenement_ordre() from public;
revoke all on function public.catalogue_evenement_ordre() from anon;
revoke all on function public.catalogue_evenement_ordre() from authenticated;

drop trigger if exists catalogue_evenement_ordre on public.catalogue_anomalie_evenements;
create trigger catalogue_evenement_ordre
  before insert on public.catalogue_anomalie_evenements
  for each row execute function public.catalogue_evenement_ordre();

-- 6. Garde multisite a3 sur les trois tables, comme pages_consultees.
drop trigger if exists zz_nexus_site_garde on public.catalogue_observations;
create trigger zz_nexus_site_garde before insert on public.catalogue_observations
  for each row execute function public.nexus_garde_site_ligne('site');
drop trigger if exists zz_nexus_site_garde on public.catalogue_anomalies;
create trigger zz_nexus_site_garde before insert on public.catalogue_anomalies
  for each row execute function public.nexus_garde_site_ligne('site');
drop trigger if exists zz_nexus_site_garde on public.catalogue_anomalie_evenements;
create trigger zz_nexus_site_garde before insert on public.catalogue_anomalie_evenements
  for each row execute function public.nexus_garde_site_ligne('site');

-- 7. RLS : lecture et insertion seulement. Volontairement aucune politique update ni delete.
alter table public.catalogue_observations enable row level security;
alter table public.catalogue_anomalies enable row level security;
alter table public.catalogue_anomalie_evenements enable row level security;

drop policy if exists select_catalogue_observations on public.catalogue_observations;
create policy select_catalogue_observations on public.catalogue_observations for select to authenticated
  using ((select public.catalogue_droit(site, 'bureau')) or (employee_id = (select auth.uid()) and (select public.catalogue_droit(site, 'signaler'))));
drop policy if exists insert_catalogue_observations on public.catalogue_observations;
create policy insert_catalogue_observations on public.catalogue_observations for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.catalogue_droit(site, 'signaler')));

drop policy if exists select_catalogue_anomalies on public.catalogue_anomalies;
create policy select_catalogue_anomalies on public.catalogue_anomalies for select to authenticated
  using ((select public.catalogue_droit(site, 'signaler')));
drop policy if exists insert_catalogue_anomalies on public.catalogue_anomalies;
create policy insert_catalogue_anomalies on public.catalogue_anomalies for insert to authenticated
  with check (cree_par = (select auth.uid()) and (select public.catalogue_droit(site, 'signaler')));

drop policy if exists select_catalogue_evenements on public.catalogue_anomalie_evenements;
create policy select_catalogue_evenements on public.catalogue_anomalie_evenements for select to authenticated
  using ((select public.catalogue_droit(site, 'signaler')));
drop policy if exists insert_catalogue_evenements on public.catalogue_anomalie_evenements;
create policy insert_catalogue_evenements on public.catalogue_anomalie_evenements for insert to authenticated
  with check (employee_id = (select auth.uid())
    and ((statut = 'detecte' and (select public.catalogue_droit(site, 'signaler')))
      or (statut = 'proposition_a_examiner' and (select public.catalogue_droit(site, 'signaler')))
      or (statut in ('correction_approuvee', 'correction_declaree_appliquee') and (select public.catalogue_droit(site, 'gerant')))));

-- 8. Droits : revoke avant grant, insertion par colonnes (vu_le, cree_le et id viennent du serveur).
revoke all on public.catalogue_observations from public;
revoke all on public.catalogue_observations from anon;
revoke all on public.catalogue_observations from authenticated;
revoke all on public.catalogue_anomalies from public;
revoke all on public.catalogue_anomalies from anon;
revoke all on public.catalogue_anomalies from authenticated;
revoke all on public.catalogue_anomalie_evenements from public;
revoke all on public.catalogue_anomalie_evenements from anon;
revoke all on public.catalogue_anomalie_evenements from authenticated;
grant select on public.catalogue_observations to authenticated;
grant select on public.catalogue_anomalies to authenticated;
grant select on public.catalogue_anomalie_evenements to authenticated;
grant insert (site, tournee_id, employee_id, cle_article, code_lu, designation, categorie_import, cas) on public.catalogue_observations to authenticated;
grant insert (site, type, cle_article, code_lu, designation, categorie_import, categorie_proposee, motif, cree_par) on public.catalogue_anomalies to authenticated;
grant insert (site, anomalie_id, statut, employee_id, note) on public.catalogue_anomalie_evenements to authenticated;

-- 9. RPC. Toutes SECURITY INVOKER, search_path fixé, erreurs P0001 : non_authentifie, droit_refuse, valeur_invalide, introuvable, transition_refusee.

-- 9.1 Signaler : une observation par produit et par tournée ; B, C, D, E ouvrent aussi UNE anomalie par (site, type, clé) ; A n'en crée aucune.
create or replace function public.controle_catalogue_signaler(
  p_site text, p_tournee uuid, p_cas text, p_cle_article text, p_code_lu text, p_designation text,
  p_categorie_import text, p_categorie_proposee text, p_motif text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_obs       uuid;
  v_obs_neuve boolean := true;
  v_ano       uuid;
  v_ano_neuve boolean := false;
  v_statut    text;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then
    raise exception 'droit_refuse : le controle catalogue est reserve au renfort, au manager, au gerant et au createur autorise du site' using errcode = 'P0001';
  end if;
  if p_tournee is null or p_cas is null or p_cas not in ('A', 'B', 'C', 'D', 'E')
     or p_cle_article is null or p_cle_article !~ '^(gtin14|code|nom):.{1,110}$'
     or (p_code_lu is not null and char_length(p_code_lu) not between 1 and 48)
     or (p_designation is not null and char_length(p_designation) not between 1 and 200)
     or (p_categorie_import is not null and char_length(p_categorie_import) not between 1 and 80)
     or (p_categorie_proposee is not null and (char_length(p_categorie_proposee) not between 1 and 80 or p_cas not in ('B', 'C') or p_categorie_proposee is not distinct from p_categorie_import ))
     or (p_motif is not null and char_length(p_motif) not between 1 and 200) then
    raise exception 'valeur_invalide : cas A a E, cle d''article (gtin14, code ou nom), tournee, longueurs et proposition de categorie (cas B ou C seulement, differente de celle de l''import)' using errcode = 'P0001';
  end if;

  begin
    insert into catalogue_observations (site, tournee_id, cle_article, code_lu, designation, categorie_import, cas)
    values (p_site, p_tournee, p_cle_article, p_code_lu, p_designation, p_categorie_import, p_cas)
    returning id into v_obs;
  exception when unique_violation then
    v_obs_neuve := false;
    select o.id into v_obs from catalogue_observations o where o.site = p_site and o.tournee_id = p_tournee and o.cle_article = p_cle_article;
  end;

  if p_cas <> 'A' then
    if v_obs_neuve then
      begin
        insert into catalogue_anomalies (site, type, cle_article, code_lu, designation, categorie_import, categorie_proposee, motif)
        values (p_site, p_cas, p_cle_article, p_code_lu, p_designation, p_categorie_import, p_categorie_proposee, p_motif)
        returning id into v_ano;
        v_ano_neuve := true;
      exception when unique_violation then
        v_ano_neuve := false;
      end;
    end if;
    if v_ano is null then
      select a.id into v_ano from catalogue_anomalies a where a.site = p_site and a.type = p_cas and a.cle_article = p_cle_article;
    end if;
    if v_ano_neuve then
      insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');
      if p_categorie_proposee is not null then
        insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'proposition_a_examiner');
      end if;
    end if;
    if v_ano is not null then
      select e.statut into v_statut from catalogue_anomalie_evenements e where e.anomalie_id = v_ano order by e.cree_le desc, e.id desc limit 1;
    end if;
  end if;

  return jsonb_build_object(
    'site', p_site, 'tournee', p_tournee, 'cas', p_cas, 'cle_article', p_cle_article,
    'observation_id', v_obs, 'observation_neuve', v_obs_neuve,
    'deja_dans_tournee', not v_obs_neuve,
    'anomalie_id', v_ano, 'anomalie_neuve', v_ano_neuve,
    'deja_signalee', (v_ano is not null and not v_ano_neuve),
    'statut', v_statut);
end
$fn$;

-- 9.2 Changer le statut : approuvée et déclarée appliquée = gérant seul ; proposition = bureau. « detecte » ne se pose jamais depuis le client.
create or replace function public.controle_catalogue_changer_statut(p_site text, p_anomalie uuid, p_statut text, p_note text default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_deja boolean := false;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  if p_statut is null or p_statut not in ('proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee')
     or p_anomalie is null or (p_note is not null and char_length(p_note) not between 1 and 200) then
    raise exception 'valeur_invalide : statut proposition_a_examiner, correction_approuvee ou correction_declaree_appliquee, anomalie et note de 200 caracteres au plus' using errcode = 'P0001';
  end if;
  if p_site is null or not (select public.catalogue_droit(p_site, case when p_statut = 'proposition_a_examiner' then 'bureau' else 'gerant' end)) then
    raise exception 'droit_refuse : approuver ou declarer appliquee une correction est reserve au gerant du site et au createur autorise ; proposer au manager, au gerant et au createur autorise' using errcode = 'P0001';
  end if;
  if not exists (select 1 from catalogue_anomalies a where a.id = p_anomalie and a.site = p_site) then
    raise exception 'introuvable : anomalie inconnue sur ce site' using errcode = 'P0001';
  end if;
  begin
    insert into catalogue_anomalie_evenements (site, anomalie_id, statut, note) values (p_site, p_anomalie, p_statut, p_note);
  exception when unique_violation then
    v_deja := true;
  end;
  return jsonb_build_object('site', p_site, 'anomalie_id', p_anomalie, 'statut', p_statut, 'deja', v_deja);
end
$fn$;

-- 9.3 Lister (bureau) : les anomalies du site avec leur statut courant, calculé ici une fois.
create or replace function public.controle_catalogue_lister(p_site text, p_statut text default null, p_type text default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_liste jsonb;
  v_total integer;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  if p_statut is not null and p_statut not in ('detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee') then
    raise exception 'valeur_invalide : statut inconnu' using errcode = 'P0001';
  end if;
  if p_type is not null and p_type not in ('B', 'C', 'D', 'E') then
    raise exception 'valeur_invalide : type inconnu (B, C, D ou E)' using errcode = 'P0001';
  end if;
  if p_site is null or not (select public.catalogue_droit(p_site, 'bureau')) then
    raise exception 'droit_refuse : la liste des anomalies est reservee au manager, au gerant et au createur autorise du site' using errcode = 'P0001';
  end if;

  with courant as (
    select a.*, coalesce(s.statut, 'detecte') as statut, coalesce(s.cree_le, a.cree_le) as statut_le,
           (select count(*) from catalogue_observations o where o.site = a.site and o.cle_article = a.cle_article)::integer as observations
    from catalogue_anomalies a
    left join lateral (select e.statut, e.cree_le from catalogue_anomalie_evenements e where e.anomalie_id = a.id order by e.cree_le desc, e.id desc limit 1) s on true
    where a.site = p_site and (p_type is null or a.type = p_type)
  ), filtre as (
    select * from courant where p_statut is null or statut = p_statut
  ), page as (
    select * from filtre order by cree_le desc, id limit 500
  )
  select coalesce((select jsonb_agg(jsonb_build_object(
            'id', p.id, 'type', p.type, 'cle_article', p.cle_article, 'code_lu', p.code_lu, 'designation', p.designation,
            'categorie_import', p.categorie_import, 'categorie_proposee', p.categorie_proposee, 'motif', p.motif,
            'cree_le', p.cree_le, 'statut', p.statut, 'statut_le', p.statut_le, 'observations', p.observations)
            order by p.cree_le desc, p.id) from page p), '[]'::jsonb),
         (select count(*) from filtre)::integer
    into v_liste, v_total;

  return jsonb_build_object('site', p_site, 'statut', p_statut, 'type', p_type, 'total', v_total, 'tronque', v_total > 500, 'anomalies', v_liste);
end
$fn$;

-- 9.4 Compteur de la tournée (la personne qui scanne voit ses propres observations ; le bureau, celles de la tournée du site).
create or replace function public.controle_catalogue_tournee(p_site text, p_tournee uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_obs integer;
  v_cas jsonb;
  v_ano integer;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  if p_tournee is null then
    raise exception 'valeur_invalide : tournee absente' using errcode = 'P0001';
  end if;
  if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then
    raise exception 'droit_refuse : le controle catalogue est reserve au renfort, au manager, au gerant et au createur autorise du site' using errcode = 'P0001';
  end if;
  select count(*)::integer,
         jsonb_build_object('A', count(*) filter (where o.cas = 'A'), 'B', count(*) filter (where o.cas = 'B'), 'C', count(*) filter (where o.cas = 'C'),
                            'D', count(*) filter (where o.cas = 'D'), 'E', count(*) filter (where o.cas = 'E')),
         (count(*) filter (where o.cas <> 'A'))::integer
    into v_obs, v_cas, v_ano
  from catalogue_observations o where o.site = p_site and o.tournee_id = p_tournee;
  return jsonb_build_object('site', p_site, 'tournee', p_tournee, 'observations', v_obs, 'anomalies', v_ano, 'par_cas', v_cas);
end
$fn$;

revoke all on function public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text) from public;
revoke all on function public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text) from anon;
revoke all on function public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text) from authenticated;
grant execute on function public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text) to authenticated;
revoke all on function public.controle_catalogue_changer_statut(text, uuid, text, text) from public;
revoke all on function public.controle_catalogue_changer_statut(text, uuid, text, text) from anon;
revoke all on function public.controle_catalogue_changer_statut(text, uuid, text, text) from authenticated;
grant execute on function public.controle_catalogue_changer_statut(text, uuid, text, text) to authenticated;
revoke all on function public.controle_catalogue_lister(text, text, text) from public;
revoke all on function public.controle_catalogue_lister(text, text, text) from anon;
revoke all on function public.controle_catalogue_lister(text, text, text) from authenticated;
grant execute on function public.controle_catalogue_lister(text, text, text) to authenticated;
revoke all on function public.controle_catalogue_tournee(text, uuid) from public;
revoke all on function public.controle_catalogue_tournee(text, uuid) from anon;
revoke all on function public.controle_catalogue_tournee(text, uuid) from authenticated;
grant execute on function public.controle_catalogue_tournee(text, uuid) to authenticated;

comment on function public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text) is
  'CONTROLE-CATALOGUE : enregistre une observation de scan (une par produit et par tournee) et, pour les cas B, C, D, E, ouvre UNE anomalie par (site, type, cle d''article). Cas A : aucune anomalie. Ecrit seulement dans les trois tables du controle catalogue. SECURITY INVOKER.';
comment on function public.controle_catalogue_changer_statut(text, uuid, text, text) is
  'CONTROLE-CATALOGUE : pose un statut (proposition_a_examiner : bureau ; correction_approuvee et correction_declaree_appliquee : gerant et createur autorise seuls). Idempotent. NEXUS n''ecrit rien dans Decenium. SECURITY INVOKER.';
comment on function public.controle_catalogue_lister(text, text, text) is
  'CONTROLE-CATALOGUE : anomalies du site avec statut courant, filtrables par statut et type, 500 au plus. Manager, gerant, createur autorise. Lecture seule. SECURITY INVOKER.';
comment on function public.controle_catalogue_tournee(text, uuid) is
  'CONTROLE-CATALOGUE : compteur d''une tournee (observations, anomalies, repartition par cas). Lecture seule. SECURITY INVOKER.';

-- 10. Purge quotidienne à 90 jours. Sans pg_cron, la migration échoue (une conservation sans purge ne doit pas démarrer).
do $cron$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'CONTROLE-CATALOGUE : pg_cron absent, la purge ne peut pas etre planifiee';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_controle_catalogue';
  perform cron.schedule('nexus_purge_controle_catalogue', '37 3 * * *',
    $cmd$delete from public.catalogue_observations where vu_le < now() - interval '90 days';
delete from public.catalogue_anomalies a where a.cree_le < now() - interval '90 days' and not exists (select 1 from public.catalogue_anomalie_evenements e where e.anomalie_id = a.id and e.cree_le >= now() - interval '90 days')$cmd$);
end
$cron$;

-- 11. Contrôle de fin de migration. Un raise exception arrête la transaction ouverte ci-dessus (begin ... commit).
do $ctrl$
begin
  if to_regprocedure('public.dates_courtes_poste_du_jour()') is null then
    raise exception 'CONTROLE-CATALOGUE : dates_courtes_poste_du_jour() absente (migration 20261124140000) : le droit du renfort du jour ne peut pas etre evalue';
  end if;
  if not has_function_privilege('authenticated', 'public.dates_courtes_poste_du_jour()', 'execute') then
    raise exception 'CONTROLE-CATALOGUE : authenticated doit pouvoir executer dates_courtes_poste_du_jour()';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and (p.proname like 'controle\_catalogue\_%' or p.proname in ('catalogue_droit', 'catalogue_evenement_ordre')) and p.prosecdef) <> 0 then
    raise exception 'CONTROLE-CATALOGUE : aucune fonction SECURITY DEFINER attendue';
  end if;
  if has_function_privilege('anon', 'public.catalogue_droit(text, text)', 'execute')
     or has_function_privilege('anon', 'public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text)', 'execute')
     or has_function_privilege('anon', 'public.controle_catalogue_changer_statut(text, uuid, text, text)', 'execute')
     or has_function_privilege('anon', 'public.controle_catalogue_lister(text, text, text)', 'execute')
     or has_function_privilege('anon', 'public.controle_catalogue_tournee(text, uuid)', 'execute') then
    raise exception 'CONTROLE-CATALOGUE : anon ne doit executer aucune fonction du controle catalogue';
  end if;
  if not has_function_privilege('authenticated', 'public.catalogue_droit(text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text)', 'execute') then
    raise exception 'CONTROLE-CATALOGUE : authenticated doit pouvoir executer catalogue_droit et les RPC (les politiques appellent catalogue_droit)';
  end if;
  if exists (select 1 from pg_policies where tablename in ('catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements') and cmd in ('UPDATE', 'DELETE', 'ALL')) then
    raise exception 'CONTROLE-CATALOGUE : aucune politique update, delete ou all attendue';
  end if;
  if exists (select 1 from unnest(array['catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements']) t, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) d
             where has_table_privilege('anon', 'public.' || t, d)) then
    raise exception 'CONTROLE-CATALOGUE : aucun droit de table pour anon ni public';
  end if;
  if not exists (select 1 from cron.job where jobname = 'nexus_purge_controle_catalogue' and command like '%interval ''90 days''%') then
    raise exception 'CONTROLE-CATALOGUE : tache de purge absente';
  end if;
end
$ctrl$;

commit;
