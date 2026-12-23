-- Dates courtes, rapprochements proposes sur « Produit non identifie » (fiche #720, lot M, Guardian 7997357806 et 7997696152, 7998185160).
-- Une table neuve, dates_courtes_rapprochements (une ligne par proposition, la decision posee une seule fois), et TROIS fonctions SECURITY INVOKER :
--   dates_courtes_proposer_rapprochement, dates_courtes_confirmer_rapprochement, dates_courtes_refuser_rapprochement.
-- AUCUN nouveau SECURITY DEFINER. Aucune fonction existante n'est modifiee ; aucune table existante n'est touchee ; aucune page n'est touchee.
-- Confirmer appelle la fonction EXISTANTE dates_courtes_poser_correspondance (gestion), qui reste soumise a son propre droit.
-- Ordre vis-a-vis du code : migration avant code (la page s'appuiera sur elle ensuite). Sans la migration, la page ne trouve rien et se tait.
-- Retour arriere : supabase/retours/20261223180000_retour_dates_courtes_rapprochements.sql (supprime la table et les trois fonctions : a ne jouer que si elle est vide
-- ou si les propositions peuvent etre perdues ; le retour refuse de s'executer si la table contient une ligne).
-- Rejouable : create table et index if not exists, drop policy if exists, create or replace.
begin;
set local lock_timeout = '3s';

do $prerequis$
declare v_manque text[] := '{}'; v_n text;
begin
  foreach v_n in array array['catalogue_droit(text,text)', 'dates_courtes_gestion()', 'dates_courtes_poser_correspondance(text,text,text)',
    'dates_courtes_normaliser_ean(text)', 'dates_courtes_resolution(text,text,text)', 'current_employee_site_id()'] loop
    if to_regprocedure('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  if to_regclass('public.dates_courtes_releves') is null then v_manque := v_manque || 'dates_courtes_releves'; end if;
  if to_regclass('public.dates_courtes_correspondances') is null then v_manque := v_manque || 'dates_courtes_correspondances'; end if;
  if array_length(v_manque, 1) is not null then
    raise exception 'prerequis_migrations : 20261121120000, 20261222120000 : objets absents : %', array_to_string(v_manque, ', ') using errcode = 'P0001';
  end if;
end $prerequis$;

-- 1. La table. Aucune cascade : un relevé ne peut pas disparaitre sous une proposition. Les controles de forme sont des expressions simples (aucun appel de fonction dans un CHECK).
create table if not exists public.dates_courtes_rapprochements (
  id uuid primary key default gen_random_uuid(),
  site text not null references public.sites(site_id),
  releve_id uuid not null,
  ean_releve text not null check (ean_releve ~ '^([0-9]{8}|[0-9]{13})$'),
  ean_propose text not null check (ean_propose ~ '^([0-9]{8}|[0-9]{13})$'),
  libelle_propose text not null check (char_length(libelle_propose) between 1 and 200),
  prefixe_commun smallint not null check (prefixe_commun between 7 and 13),
  propose_par uuid not null default auth.uid() references public.employees(id),
  propose_le timestamptz not null default now(),
  cle_idempotence text not null check (char_length(cle_idempotence) between 1 and 100),
  statut text not null default 'propose' check (statut in ('propose', 'confirme', 'refuse')),
  traite_par uuid references public.employees(id),
  traite_le timestamptz,
  motif_refus text,
  correspondance_id uuid references public.dates_courtes_correspondances(id),
  constraint dates_courtes_rapprochements_distincts check (ean_propose <> ean_releve),
  constraint dates_courtes_rapprochements_releve_fk foreign key (releve_id, site) references public.dates_courtes_releves (id, site),
  constraint dates_courtes_rapprochements_coherence check (
    (statut = 'propose' and traite_par is null and traite_le is null and motif_refus is null and correspondance_id is null)
    or (statut = 'confirme' and traite_par is not null and traite_le is not null and motif_refus is null and correspondance_id is not null)
    or (statut = 'refuse' and traite_par is not null and traite_le is not null and correspondance_id is null
        and motif_refus is not null and char_length(btrim(motif_refus)) between 3 and 500))
);
create unique index if not exists dates_courtes_rapprochements_idem_uq on public.dates_courtes_rapprochements (site, cle_idempotence);
create unique index if not exists dates_courtes_rapprochements_releve_uq on public.dates_courtes_rapprochements (site, releve_id);
create index if not exists dates_courtes_rapprochements_liste_idx on public.dates_courtes_rapprochements (site, statut, propose_le desc);

-- 2. Droits et politiques : meme schema que les autres tables du lot (20261121120000:515-535). RLS forcee, politique restrictive de compte actif,
-- tout retire puis select et insert rendus ; mise a jour limitee a cinq colonnes ; aucun droit de suppression.
alter table public.dates_courtes_rapprochements enable row level security;
alter table public.dates_courtes_rapprochements force row level security;
drop policy if exists compte_actif_obligatoire on public.dates_courtes_rapprochements;
create policy compte_actif_obligatoire on public.dates_courtes_rapprochements as restrictive to authenticated
  using (exists (select 1 from public.employees e where e.id = (select auth.uid()) and e.actif));
revoke all on public.dates_courtes_rapprochements from anon, public, authenticated, service_role;
grant select, insert on public.dates_courtes_rapprochements to authenticated, service_role;
grant update (statut, traite_par, traite_le, motif_refus, correspondance_id) on public.dates_courtes_rapprochements to authenticated, service_role;

-- Lecture : la gestion de la station seulement (l'employe ne relit pas sa proposition).
drop policy if exists lecture_gestion_meme_site on public.dates_courtes_rapprochements;
create policy lecture_gestion_meme_site on public.dates_courtes_rapprochements for select to authenticated
  using (site = (select current_employee_site_id()) and (select dates_courtes_gestion()));
-- Insertion : le site du compte, l'auteur est l'appelant, droit « signaler » (une seule voix : catalogue_droit), toujours a l'etat propose.
drop policy if exists insertion_signaler_meme_site on public.dates_courtes_rapprochements;
create policy insertion_signaler_meme_site on public.dates_courtes_rapprochements for insert to authenticated
  with check (site = (select current_employee_site_id()) and propose_par = (select auth.uid()) and (select catalogue_droit(site, 'signaler'))
    and statut = 'propose' and traite_par is null and traite_le is null and motif_refus is null and correspondance_id is null);
-- Decision : la gestion seulement, d'une ligne propose vers confirme ou refuse, posee une fois (using sur l'ancien etat, with check sur le nouveau).
drop policy if exists decision_gestion_meme_site on public.dates_courtes_rapprochements;
create policy decision_gestion_meme_site on public.dates_courtes_rapprochements for update to authenticated
  using (site = (select current_employee_site_id()) and (select dates_courtes_gestion()) and statut = 'propose')
  with check (site = (select current_employee_site_id()) and (select dates_courtes_gestion()) and statut in ('confirme', 'refuse') and traite_par = (select auth.uid()));

-- 3. Proposer. Droit « signaler ». Le releve est celui de l'appelant, non annule. Sans RETURNING : l'employe ne relit pas la table, l'identifiant est donc genere ici.
create or replace function public.dates_courtes_proposer_rapprochement(p_cle_releve text, p_ean_propose text, p_libelle text, p_prefixe integer)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare v_site text; v_cle text := btrim(coalesce(p_cle_releve, '')); v_rel record; v_prop text; v_lib text := btrim(coalesce(p_libelle, '')); v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null or not catalogue_droit(v_site, 'signaler') then
    raise exception 'droit_refuse : la proposition est reservee aux employes habilites' using errcode = 'P0001';
  end if;
  if char_length(v_cle) < 1 or char_length(v_cle) > 97 then
    raise exception 'cle_invalide : cle du releve de 1 a 97 caracteres' using errcode = 'P0001';
  end if;
  select r.id, r.ean, r.annule_le into v_rel from dates_courtes_releves r where r.site = v_site and r.cle_idempotence = v_cle and r.saisi_par = auth.uid();
  if not found then raise exception 'introuvable : releve inconnu pour cet employe' using errcode = 'P0001'; end if;
  if v_rel.annule_le is not null then raise exception 'releve_annule : le releve est annule' using errcode = 'P0001'; end if;
  if v_rel.ean is null then raise exception 'sans_code : un releve sans code ne peut pas etre rapproche' using errcode = 'P0001'; end if;
  v_prop := dates_courtes_normaliser_ean(p_ean_propose);
  if v_prop is null then raise exception 'cle_invalide : code propose illisible' using errcode = 'P0001'; end if;
  if v_prop = v_rel.ean then raise exception 'proposition_identique : le code propose est celui du releve' using errcode = 'P0001'; end if;
  if char_length(v_lib) < 1 or char_length(v_lib) > 200 then raise exception 'libelle_requis : libelle de 1 a 200 caracteres' using errcode = 'P0001'; end if;
  if p_prefixe is null or p_prefixe < 7 or p_prefixe > 13 then raise exception 'prefixe_invalide : de 7 a 13' using errcode = 'P0001'; end if;
  -- Code deja rattache (par Controle catalogue ou par un manager) : la proposition est sans objet, rien n'est ecrit.
  if dates_courtes_resolution(v_site, 'ean', v_rel.ean) is distinct from v_rel.ean then
    return jsonb_build_object('statut', 'sans_objet');
  end if;
  begin
    insert into dates_courtes_rapprochements (id, site, releve_id, ean_releve, ean_propose, libelle_propose, prefixe_commun, cle_idempotence)
      values (v_id, v_site, v_rel.id, v_rel.ean, v_prop, v_lib, p_prefixe::smallint, v_cle || ':r');
  exception when unique_violation then
    return jsonb_build_object('statut', 'deja_enregistre');
  end;
  return jsonb_build_object('statut', 'cree', 'id', v_id);
end $fn$;

-- 4. Confirmer. Gestion. Appelle dates_courtes_poser_correspondance (existante). Idempotent. Refuse si le releve est annule.
create or replace function public.dates_courtes_confirmer_rapprochement(p_id uuid)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare v_site text; v_l record; v_annule timestamptz; v_corr uuid; v_ex record; v_r jsonb;
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  if not dates_courtes_gestion() then
    raise exception 'droit_refuse : la confirmation est reservee au manager, au gerant et au createur' using errcode = 'P0001';
  end if;
  v_site := current_employee_site_id();
  select * into v_l from dates_courtes_rapprochements where id = p_id and site = v_site;
  if not found then raise exception 'introuvable : proposition inconnue pour cette station' using errcode = 'P0001'; end if;
  if v_l.statut = 'confirme' then return jsonb_build_object('statut', 'deja_confirme', 'id', v_l.id, 'correspondance_id', v_l.correspondance_id); end if;
  if v_l.statut = 'refuse' then return jsonb_build_object('statut', 'deja_refuse', 'id', v_l.id); end if;
  select r.annule_le into v_annule from dates_courtes_releves r where r.id = v_l.releve_id and r.site = v_site;
  if v_annule is not null then raise exception 'releve_annule : le releve est annule' using errcode = 'P0001'; end if;
  select c.id, c.cle_nouvelle into v_ex from dates_courtes_correspondances c
    where c.site = v_site and c.type_cle = 'ean' and c.cle_ancienne = v_l.ean_releve and c.annule_le is null;
  if found then
    if v_ex.cle_nouvelle <> v_l.ean_propose then
      raise exception 'deja_rattache_autrement : ce code est deja rattache a un autre article, refuser la proposition' using errcode = 'P0001';
    end if;
    v_corr := v_ex.id;
  else
    v_r := dates_courtes_poser_correspondance('ean', v_l.ean_releve, v_l.ean_propose);
    v_corr := (v_r ->> 'id')::uuid;
  end if;
  update dates_courtes_rapprochements set statut = 'confirme', traite_par = auth.uid(), traite_le = now(), correspondance_id = v_corr
    where id = p_id and site = v_site and statut = 'propose';
  if not found then
    -- Decidee entre-temps par une autre personne de la gestion : on rend son etat, sans rien ecrire de plus.
    select * into v_l from dates_courtes_rapprochements where id = p_id and site = v_site;
    return jsonb_build_object('statut', case v_l.statut when 'confirme' then 'deja_confirme' else 'deja_refuse' end, 'id', p_id);
  end if;
  return jsonb_build_object('statut', 'confirme', 'id', p_id, 'correspondance_id', v_corr);
end $fn$;

-- 5. Refuser. Gestion. Motif obligatoire de 3 a 500 caracteres apres suppression des espaces de bord (erreur motif_requis, meme schema que l'annulation d'un rattachement).
create or replace function public.dates_courtes_refuser_rapprochement(p_id uuid, p_motif text)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare v_site text; v_motif text := btrim(coalesce(p_motif, '')); v_l record;
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  if not dates_courtes_gestion() then
    raise exception 'droit_refuse : le refus est reserve au manager, au gerant et au createur' using errcode = 'P0001';
  end if;
  if char_length(v_motif) < 3 or char_length(v_motif) > 500 then
    raise exception 'motif_requis : motif de refus de 3 a 500 caracteres' using errcode = 'P0001';
  end if;
  v_site := current_employee_site_id();
  select * into v_l from dates_courtes_rapprochements where id = p_id and site = v_site;
  if not found then raise exception 'introuvable : proposition inconnue pour cette station' using errcode = 'P0001'; end if;
  if v_l.statut = 'confirme' then return jsonb_build_object('statut', 'deja_confirme', 'id', v_l.id, 'correspondance_id', v_l.correspondance_id); end if;
  if v_l.statut = 'refuse' then return jsonb_build_object('statut', 'deja_refuse', 'id', v_l.id); end if;
  update dates_courtes_rapprochements set statut = 'refuse', traite_par = auth.uid(), traite_le = now(), motif_refus = v_motif
    where id = p_id and site = v_site and statut = 'propose';
  if not found then
    select * into v_l from dates_courtes_rapprochements where id = p_id and site = v_site;
    return jsonb_build_object('statut', case v_l.statut when 'confirme' then 'deja_confirme' else 'deja_refuse' end, 'id', p_id);
  end if;
  return jsonb_build_object('statut', 'refuse', 'id', p_id);
end $fn$;

-- 6. Droits des fonctions : revoke puis grant execute a authenticated seul.
revoke all on function public.dates_courtes_proposer_rapprochement(text, text, text, integer) from public, anon, authenticated, service_role;
revoke all on function public.dates_courtes_confirmer_rapprochement(uuid) from public, anon, authenticated, service_role;
revoke all on function public.dates_courtes_refuser_rapprochement(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.dates_courtes_proposer_rapprochement(text, text, text, integer) to authenticated;
grant execute on function public.dates_courtes_confirmer_rapprochement(uuid) to authenticated;
grant execute on function public.dates_courtes_refuser_rapprochement(uuid, text) to authenticated;

comment on table public.dates_courtes_rapprochements is 'Dates courtes : proposition de rapprochement d''un code non identifie vers un article du meme fabricant. Une ligne par releve, decision posee une fois par la gestion. Aucun delete.';

-- 7. Controle de fin : aucune fonction nouvelle n'est SECURITY DEFINER, anon n'a rien, la RLS est forcee, aucun delete.
do $controle$
begin
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
        and p.proname in ('dates_courtes_proposer_rapprochement', 'dates_courtes_confirmer_rapprochement', 'dates_courtes_refuser_rapprochement')) <> 3
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
        and p.proname in ('dates_courtes_proposer_rapprochement', 'dates_courtes_confirmer_rapprochement', 'dates_courtes_refuser_rapprochement') and p.prosecdef)
     or has_function_privilege('anon', 'public.dates_courtes_proposer_rapprochement(text, text, text, integer)', 'execute')
     or has_function_privilege('anon', 'public.dates_courtes_confirmer_rapprochement(uuid)', 'execute')
     or has_function_privilege('anon', 'public.dates_courtes_refuser_rapprochement(uuid, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.dates_courtes_proposer_rapprochement(text, text, text, integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.dates_courtes_confirmer_rapprochement(uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.dates_courtes_refuser_rapprochement(uuid, text)', 'execute')
     or not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'dates_courtes_rapprochements' and c.relrowsecurity and c.relforcerowsecurity)
     or has_table_privilege('anon', 'public.dates_courtes_rapprochements', 'select')
     or has_table_privilege('authenticated', 'public.dates_courtes_rapprochements', 'delete')
     or has_table_privilege('service_role', 'public.dates_courtes_rapprochements', 'delete') then
    raise exception 'DATES-COURTES-RAPPROCHEMENTS : controle de fin en echec (definer, droits, RLS forcee, delete)' using errcode = 'P0001';
  end if;
end $controle$;

commit;
