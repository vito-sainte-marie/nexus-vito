-- LOT D, revalorisation des couts d'achat carburant (fiche docs/conception/lot-d-revalorisation-fiche.md, decisions du gerant 30/12 19:04, 19:05 et GO code 19:13).
-- ECRITE, JAMAIS APPLIQUEE PAR L'AUTEUR : Guardian l'applique sur Test sur GO, la Production sur un GO distinct du gerant.
--
-- Ce que la migration pose :
--   1. quatre colonnes NULLES sur le point zero (carburant_stock_reference_lignes) : la valeur initiale du stock d'avant NEXUS, en deux parts de meme cout
--      (part confirmee par la facture du dernier achat, reste estime = stock_reel moins la part confirmee, JAMAIS stocke) ;
--   2. la table de trace IMMUABLE carburant_cout_revalorisations (ajout seul : ni update, ni delete, ni truncate, meme pour le proprietaire) ;
--   3. TROIS declencheurs de non-contournement (P2), SEULS ecrivains de la trace : sur le cout d'une ligne de reception (toute modification du cout est tracee, par
--      n'importe quel chemin), sur la valeur initiale du point zero, et sur les nouveaux tarifs poses PAR UN LOT ;
--   4. TROIS fonctions d'operateur (revaloriser une ligne, poser un tarif, poser le stock initial) qui valident, posent l'etiquette du lot puis ecrivent.
--
-- AUCUN PRIVILEGE NOUVEAU : aucun GRANT. La table n'a que SELECT pour authenticated (lecture manager et gerant du site). Les trois fonctions et les trois fonctions de
-- declencheur n'ont AUCUN droit d'execution pour public, anon, authenticated ni service_role (revokes nommes, les default privileges de Supabase accordent EXECUTE a ces roles
-- par leur nom et `revoke from public` ne les ferme pas) : seul le proprietaire, c'est-a-dire l'operateur (psql, role postgres), les appelle. Les declencheurs de non-contournement
-- sont SECURITY DEFINER pour ecrire la trace au nom du proprietaire quel que soit l'appelant ; leurs fonctions ne sont executables par personne d'autre. Les trois fonctions
-- d'operateur sont SECURITY INVOKER : elles ne donnent aucun droit que l'appelant n'a deja.
-- Les variables de session nexus.revalorisation_* ne servent QU'A ETIQUETER la trace (lot, auteur, motif, references). Jamais a autoriser : une etiquette absente ou fausse ne supprime
-- pas la trace (l'auteur reel auth.uid() et session_user sont toujours enregistres), elle la rend « non precisee ».
--
-- Ordre vis-a-vis du code : le code (lecteur du point zero) lit les nouvelles colonnes avec repli silencieux si elles n'existent pas (« indisponible », aucune erreur de page) :
-- additive et compatible avant le code. Retour arriere : supabase/retours/20261230200000_retour_carburant_cout_revalorisations.sql (refuse tant que la trace contient une ligne).
-- Lecons du depot appliquees : revoke from public ne ferme pas anon (revokes par role) ; aucun upsert (insert simple) ; excluded.* non utilise ; aucune colonne generee ;
-- les CHECK ne contiennent que des comparaisons et btrim (EXECUTE public natif) ; AUCUNE cascade (la cascade declencherait le trigger d'immuabilite) : cles etrangeres sans ON DELETE.
-- Rejouable : add column if not exists, create table et index if not exists, drop trigger if exists, create or replace function.
begin;
set local lock_timeout = '3s';

do $prerequis$
declare v_manque text[] := '{}'; v_n text;
begin
  foreach v_n in array array['current_employee_role()', 'current_employee_site_id()'] loop
    if to_regprocedure('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  foreach v_n in array array['sites', 'carburant_reception_visites', 'carburant_reception_visite_lignes', 'carburant_tarifs_achat', 'carburant_stock_references', 'carburant_stock_reference_lignes'] loop
    if to_regclass('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  if array_length(v_manque, 1) is not null then
    raise exception 'prerequis_migrations : objets absents : %', array_to_string(v_manque, ', ') using errcode = 'P0001';
  end if;
end $prerequis$;

-- 1. La valeur initiale du stock d'avant NEXUS, sur le point zero. Quatre colonnes nulles ; AUCUN default, AUCUNE donnee ecrite par cette migration.
alter table public.carburant_stock_reference_lignes
  add column if not exists cout_initial_par_litre numeric,
  add column if not exists cout_initial_litres_confirmes numeric,
  add column if not exists cout_initial_date date,
  add column if not exists cout_initial_reference_piece text;
comment on column public.carburant_stock_reference_lignes.cout_initial_par_litre is
  'LOT D : cout du dernier achat d''avant NEXUS (5 decimales), le meme pour les deux parts du stock initial. Nul = aucune valeur initiale.';
comment on column public.carburant_stock_reference_lignes.cout_initial_litres_confirmes is
  'LOT D : litres du stock initial confirmes par la facture du dernier achat. La part ESTIMEE = stock_reel moins cette valeur, calculee a la lecture, jamais stockee.';
comment on column public.carburant_stock_reference_lignes.cout_initial_date is 'LOT D : date du dernier achat d''avant NEXUS (source datee du cout).';
comment on column public.carburant_stock_reference_lignes.cout_initial_reference_piece is 'LOT D : reference de la FACTURE de ce dernier achat (donnee de la base, jamais du depot).';
alter table public.carburant_stock_reference_lignes drop constraint if exists carburant_stock_reference_lignes_cout_initial_coherent;
alter table public.carburant_stock_reference_lignes add constraint carburant_stock_reference_lignes_cout_initial_coherent check (
  (cout_initial_par_litre is null and cout_initial_litres_confirmes is null and cout_initial_date is null and cout_initial_reference_piece is null)
  or (cout_initial_par_litre is not null and cout_initial_par_litre >= 0
      and cout_initial_litres_confirmes is not null and cout_initial_litres_confirmes >= 0 and cout_initial_litres_confirmes <= stock_reel
      and (cout_initial_litres_confirmes = 0 or btrim(coalesce(cout_initial_reference_piece, '')) <> '')));

-- 2. La trace. Une ligne = un changement de cout (d'une ligne de reception, du stock initial, ou d'un tarif pose par un lot). Jamais modifiee, jamais supprimee.
create table if not exists public.carburant_cout_revalorisations (
  id                        uuid primary key default gen_random_uuid(),
  site                      text not null references public.sites(site_id),
  cible_type                text not null check (cible_type in ('ligne_reception', 'stock_initial', 'tarif_achat')),
  ligne_id                  uuid references public.carburant_reception_visite_lignes(id),
  stock_reference_ligne_id  uuid references public.carburant_stock_reference_lignes(id),
  tarif_id                  uuid references public.carburant_tarifs_achat(id),
  visite_id                 uuid,
  date_visite               date,
  date_effet                date,
  carburant                 text not null check (carburant in ('go', 'sp95', 'gnr')),
  cout_avant                numeric,
  cout_apres                numeric,
  vente_avant               numeric,
  vente_apres               numeric,
  override_avant            boolean,
  override_apres            boolean,
  source_avant_id           uuid references public.carburant_tarifs_achat(id),
  source_apres_id           uuid references public.carburant_tarifs_achat(id),
  detail_avant              jsonb,
  detail_apres              jsonb,
  source                    text not null check (source in ('facture', 'tarif', 'lettre_fournisseur', 'correction_tarif', 'stock_initial', 'retour', 'non_precise')),
  reference_piece           text,
  reference_tarif           text,
  motif                     text not null check (btrim(motif) <> ''),
  auteur_id                 uuid,
  auteur_libelle            text not null check (btrim(auteur_libelle) <> ''),
  lot                       text,
  annule_la_correction_id   uuid references public.carburant_cout_revalorisations(id),
  cree_le                   timestamptz not null default now(),
  constraint carburant_cout_revalorisations_une_cible check (
    ((ligne_id is not null)::int + (stock_reference_ligne_id is not null)::int + (tarif_id is not null)::int) = 1
    and ((cible_type = 'ligne_reception' and ligne_id is not null)
      or (cible_type = 'stock_initial' and stock_reference_ligne_id is not null)
      or (cible_type = 'tarif_achat' and tarif_id is not null))),
  constraint carburant_cout_revalorisations_facture_avec_piece check (source <> 'facture' or btrim(coalesce(reference_piece, '')) <> '')
);
comment on table public.carburant_cout_revalorisations is
  'LOT D : trace IMMUABLE des changements de cout d''achat (ligne de reception, stock initial, tarif pose par un lot). Ecrite SEULEMENT par les declencheurs carburant_cout_revalorisation_*. reference_piece = facture de la RECEPTION ; reference_tarif = arrete du mois et date de la lettre du fournisseur (deux references distinctes).';

-- Idempotence : un lot ne change qu'une fois la meme cible ; un lot ne pose qu'une fois le tarif d'un carburant et d'une date d'effet.
create unique index if not exists carburant_cout_revalorisations_lot_cible_uq
  on public.carburant_cout_revalorisations (lot, cible_type, (coalesce(ligne_id, stock_reference_ligne_id, tarif_id))) where lot is not null;
create unique index if not exists carburant_cout_revalorisations_lot_tarif_uq
  on public.carburant_cout_revalorisations (lot, site, carburant, date_effet) where lot is not null and cible_type = 'tarif_achat';
create index if not exists carburant_cout_revalorisations_site_idx on public.carburant_cout_revalorisations (site, cree_le);
create index if not exists carburant_cout_revalorisations_ligne_idx on public.carburant_cout_revalorisations (ligne_id) where ligne_id is not null;

-- Immuabilite : update et delete refuses ligne a ligne, truncate refuse par instruction, pour TOUS les roles (proprietaire compris).
create or replace function public.carburant_cout_revalorisations_immuable()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $fn$
begin
  raise exception 'carburant_cout_revalorisations est immuable : % refuse (la trace ne se modifie ni ne se supprime)', tg_op using errcode = '23001';
end $fn$;
drop trigger if exists carburant_cout_revalorisations_pas_de_modification on public.carburant_cout_revalorisations;
create trigger carburant_cout_revalorisations_pas_de_modification before update or delete on public.carburant_cout_revalorisations
  for each row execute function public.carburant_cout_revalorisations_immuable();
drop trigger if exists carburant_cout_revalorisations_pas_de_truncate on public.carburant_cout_revalorisations;
create trigger carburant_cout_revalorisations_pas_de_truncate before truncate on public.carburant_cout_revalorisations
  for each statement execute function public.carburant_cout_revalorisations_immuable();

-- Droits : tout retire par role (revoke from public ne ferme pas anon), puis SELECT seul pour authenticated. RLS : lecture manager et gerant du site de la ligne.
alter table public.carburant_cout_revalorisations enable row level security;
revoke all on table public.carburant_cout_revalorisations from public;
revoke all on table public.carburant_cout_revalorisations from anon;
revoke all on table public.carburant_cout_revalorisations from authenticated;
revoke all on table public.carburant_cout_revalorisations from service_role;
grant select on table public.carburant_cout_revalorisations to authenticated;
drop policy if exists lecture_manager_gerant_meme_site on public.carburant_cout_revalorisations;
create policy lecture_manager_gerant_meme_site on public.carburant_cout_revalorisations
  for select to authenticated
  using (site = (select current_employee_site_id()) and (select current_employee_role()) = any (array['manager', 'gerant']));
-- Aucune politique INSERT, UPDATE ni DELETE : aucune ecriture depuis l'application.

-- 3. Declencheurs de non-contournement (P2). Etiquettes lues des variables de session, JAMAIS pour autoriser.
create or replace function public.carburant_cout_revalorisation_ligne()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_date date;
  v_lot text := nullif(current_setting('nexus.revalorisation_lot', true), '');
begin
  select date_visite into v_date from public.carburant_reception_visites where id = new.visite_id;
  insert into public.carburant_cout_revalorisations (
    site, cible_type, ligne_id, visite_id, date_visite, carburant, cout_avant, cout_apres, override_avant, override_apres, source_avant_id, source_apres_id,
    source, reference_piece, reference_tarif, motif, auteur_id, auteur_libelle, lot)
  values (
    new.site, 'ligne_reception', new.id, new.visite_id, v_date, new.carburant, old.cout_achat_par_litre, new.cout_achat_par_litre, old.prix_achat_override, new.prix_achat_override,
    old.prix_achat_source_id, new.prix_achat_source_id,
    coalesce(nullif(current_setting('nexus.revalorisation_source', true), ''), 'non_precise'),
    nullif(current_setting('nexus.revalorisation_reference_piece', true), ''), nullif(current_setting('nexus.revalorisation_reference_tarif', true), ''),
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_motif', true)), ''), 'non précisé (modification directe)'),
    (select auth.uid()),
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_auteur', true)), ''), 'non précisé (' || session_user || ')'),
    v_lot);
  return null;
end $fn$;
drop trigger if exists carburant_cout_revalorisation_ligne on public.carburant_reception_visite_lignes;
create trigger carburant_cout_revalorisation_ligne
  after update of cout_achat_par_litre, prix_achat_source_id, prix_achat_override on public.carburant_reception_visite_lignes
  for each row
  when (old.cout_achat_par_litre is distinct from new.cout_achat_par_litre
     or old.prix_achat_source_id is distinct from new.prix_achat_source_id
     or old.prix_achat_override is distinct from new.prix_achat_override)
  execute function public.carburant_cout_revalorisation_ligne();

create or replace function public.carburant_cout_revalorisation_stock()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_avant jsonb := case when tg_op = 'UPDATE' then jsonb_build_object('litres_confirmes', old.cout_initial_litres_confirmes, 'date', old.cout_initial_date, 'reference_piece', old.cout_initial_reference_piece, 'stock_reel', old.stock_reel) end;
begin
  insert into public.carburant_cout_revalorisations (
    site, cible_type, stock_reference_ligne_id, carburant, cout_avant, cout_apres, detail_avant, detail_apres,
    source, reference_piece, reference_tarif, motif, auteur_id, auteur_libelle, lot)
  values (
    new.site, 'stock_initial', new.id, new.carburant,
    case when tg_op = 'UPDATE' then old.cout_initial_par_litre end, new.cout_initial_par_litre, v_avant,
    jsonb_build_object('litres_confirmes', new.cout_initial_litres_confirmes, 'date', new.cout_initial_date, 'reference_piece', new.cout_initial_reference_piece, 'stock_reel', new.stock_reel),
    coalesce(nullif(current_setting('nexus.revalorisation_source', true), ''), 'non_precise'),
    new.cout_initial_reference_piece, nullif(current_setting('nexus.revalorisation_reference_tarif', true), ''),
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_motif', true)), ''), 'non précisé (modification directe)'),
    (select auth.uid()),
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_auteur', true)), ''), 'non précisé (' || session_user || ')'),
    nullif(current_setting('nexus.revalorisation_lot', true), ''));
  return null;
end $fn$;
drop trigger if exists carburant_cout_revalorisation_stock_maj on public.carburant_stock_reference_lignes;
create trigger carburant_cout_revalorisation_stock_maj
  after update of cout_initial_par_litre, cout_initial_litres_confirmes, cout_initial_date, cout_initial_reference_piece on public.carburant_stock_reference_lignes
  for each row
  when (old.cout_initial_par_litre is distinct from new.cout_initial_par_litre
     or old.cout_initial_litres_confirmes is distinct from new.cout_initial_litres_confirmes
     or old.cout_initial_date is distinct from new.cout_initial_date
     or old.cout_initial_reference_piece is distinct from new.cout_initial_reference_piece)
  execute function public.carburant_cout_revalorisation_stock();
drop trigger if exists carburant_cout_revalorisation_stock_ins on public.carburant_stock_reference_lignes;
create trigger carburant_cout_revalorisation_stock_ins
  after insert on public.carburant_stock_reference_lignes
  for each row when (new.cout_initial_par_litre is not null)
  execute function public.carburant_cout_revalorisation_stock();

-- Tarifs : un tarif ordinaire (saisie du manager) n'est PAS trace ; seul l'est un tarif pose par un LOT (variable de lot posee par la fonction d'operateur).
create or replace function public.carburant_cout_revalorisation_tarif()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_lot text := nullif(current_setting('nexus.revalorisation_lot', true), '');
  v_prec public.carburant_tarifs_achat%rowtype;
begin
  if v_lot is null then return null; end if;
  select * into v_prec from public.carburant_tarifs_achat
    where site = new.site and carburant = new.carburant and date_effet = new.date_effet and id <> new.id
    order by created_at desc, id desc limit 1;
  insert into public.carburant_cout_revalorisations (
    site, cible_type, tarif_id, carburant, date_effet, cout_avant, cout_apres, vente_avant, vente_apres, source_avant_id, source_apres_id,
    source, reference_tarif, motif, auteur_id, auteur_libelle, lot)
  values (
    new.site, 'tarif_achat', new.id, new.carburant, new.date_effet, v_prec.prix_achat_par_litre, new.prix_achat_par_litre, v_prec.prix_vente_par_litre, new.prix_vente_par_litre,
    v_prec.id, new.id,
    coalesce(nullif(current_setting('nexus.revalorisation_source', true), ''), 'non_precise'),
    new.source_reference,
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_motif', true)), ''), 'non précisé (modification directe)'),
    (select auth.uid()),
    coalesce(nullif(btrim(current_setting('nexus.revalorisation_auteur', true)), ''), 'non précisé (' || session_user || ')'),
    v_lot);
  return null;
end $fn$;
drop trigger if exists carburant_cout_revalorisation_tarif on public.carburant_tarifs_achat;
create trigger carburant_cout_revalorisation_tarif after insert on public.carburant_tarifs_achat
  for each row execute function public.carburant_cout_revalorisation_tarif();

-- 4. Fonctions d'operateur (SECURITY INVOKER). Chacune pose l'etiquette du lot pour la duree de la transaction, ecrit, puis la retire.
create or replace function public.carburant_revaloriser_ligne(
  p_site text, p_ligne_id uuid, p_cout numeric, p_tarif_id uuid, p_lot text, p_auteur text, p_source text, p_reference_piece text, p_reference_tarif text, p_motif text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_l public.carburant_reception_visite_lignes%rowtype;
  v_statut text;
  v_t public.carburant_tarifs_achat%rowtype;
begin
  if (p_cout is null and p_source is distinct from 'retour') or p_cout < 0 then raise exception 'cout_invalide' using errcode = 'P0001'; end if;
  if btrim(coalesce(p_lot, '')) = '' or btrim(coalesce(p_auteur, '')) = '' or btrim(coalesce(p_motif, '')) = '' then raise exception 'lot_auteur_motif_obligatoires' using errcode = 'P0001'; end if;
  if p_source is null or p_source not in ('facture', 'retour', 'tarif') then raise exception 'source_invalide' using errcode = 'P0001'; end if;
  if p_source = 'facture' and btrim(coalesce(p_reference_piece, '')) = '' then raise exception 'reference_piece_obligatoire' using errcode = 'P0001'; end if;
  select l.* into v_l from public.carburant_reception_visite_lignes l where l.id = p_ligne_id and l.site = p_site for update of l;
  if not found then raise exception 'ligne_introuvable_pour_ce_site' using errcode = 'P0001'; end if;
  select v.statut into v_statut from public.carburant_reception_visites v where v.id = v_l.visite_id and v.site = p_site;
  if v_statut is null or v_statut in ('en_cours', 'annulee_doublon') then raise exception 'visite_non_retenue' using errcode = 'P0001'; end if;
  if p_tarif_id is not null then
    select * into v_t from public.carburant_tarifs_achat where id = p_tarif_id and site = p_site and carburant = v_l.carburant;
    if not found then raise exception 'tarif_hors_site_ou_carburant' using errcode = 'P0001'; end if;
  end if;
  if exists (select 1 from public.carburant_cout_revalorisations where lot = p_lot and cible_type = 'ligne_reception' and ligne_id = p_ligne_id) then
    return jsonb_build_object('statut', 'deja_fait', 'ligne_id', p_ligne_id);
  end if;
  if v_l.cout_achat_par_litre is not distinct from p_cout and v_l.prix_achat_source_id is not distinct from p_tarif_id and v_l.prix_achat_override is not distinct from (p_tarif_id is null and p_cout is not null) then
    return jsonb_build_object('statut', 'egal', 'ligne_id', p_ligne_id);
  end if;
  perform set_config('nexus.revalorisation_lot', p_lot, true);
  perform set_config('nexus.revalorisation_auteur', p_auteur, true);
  perform set_config('nexus.revalorisation_source', p_source, true);
  perform set_config('nexus.revalorisation_motif', p_motif, true);
  perform set_config('nexus.revalorisation_reference_piece', coalesce(p_reference_piece, ''), true);
  perform set_config('nexus.revalorisation_reference_tarif', coalesce(p_reference_tarif, ''), true);
  update public.carburant_reception_visite_lignes
     set cout_achat_par_litre = p_cout, prix_achat_source_id = p_tarif_id, prix_achat_override = (p_tarif_id is null and p_cout is not null),
         prix_achat_override_motif = case when p_tarif_id is null and p_cout is not null then p_motif else null end, cout_saisi_par = p_auteur, cout_saisi_le = now()
   where id = p_ligne_id and site = p_site;
  perform set_config('nexus.revalorisation_lot', '', true);
  perform set_config('nexus.revalorisation_auteur', '', true);
  perform set_config('nexus.revalorisation_source', '', true);
  perform set_config('nexus.revalorisation_motif', '', true);
  perform set_config('nexus.revalorisation_reference_piece', '', true);
  perform set_config('nexus.revalorisation_reference_tarif', '', true);
  return jsonb_build_object('statut', 'applique', 'ligne_id', p_ligne_id, 'cout_avant', v_l.cout_achat_par_litre, 'cout_apres', p_cout);
end $fn$;

create or replace function public.carburant_poser_tarif_lot(
  p_site text, p_carburant text, p_date_effet date, p_prix_achat numeric, p_prix_vente numeric, p_reference_tarif text, p_lot text, p_auteur text, p_source text, p_motif text, p_source_type text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_prec public.carburant_tarifs_achat%rowtype;
  v_vente numeric := p_prix_vente;
  v_type text := coalesce(p_source_type, 'facture_fournisseur');
  v_id uuid;
begin
  if p_carburant is null or p_carburant not in ('go', 'sp95', 'gnr') then raise exception 'carburant_invalide' using errcode = 'P0001'; end if;
  if p_date_effet is null or p_prix_achat is null or p_prix_achat < 0 or (p_prix_vente is not null and p_prix_vente < 0) then raise exception 'tarif_invalide' using errcode = 'P0001'; end if;
  if btrim(coalesce(p_lot, '')) = '' or btrim(coalesce(p_auteur, '')) = '' or btrim(coalesce(p_motif, '')) = '' then raise exception 'lot_auteur_motif_obligatoires' using errcode = 'P0001'; end if;
  if p_source is null or p_source not in ('lettre_fournisseur', 'correction_tarif', 'retour') then raise exception 'source_invalide' using errcode = 'P0001'; end if;
  if p_source <> 'retour' and btrim(coalesce(p_reference_tarif, '')) = '' then raise exception 'reference_tarif_obligatoire' using errcode = 'P0001'; end if;
  if exists (select 1 from public.carburant_cout_revalorisations where lot = p_lot and cible_type = 'tarif_achat' and site = p_site and carburant = p_carburant and date_effet = p_date_effet) then
    return jsonb_build_object('statut', 'deja_fait', 'carburant', p_carburant, 'date_effet', p_date_effet);
  end if;
  select * into v_prec from public.carburant_tarifs_achat where site = p_site and carburant = p_carburant and date_effet = p_date_effet order by created_at desc, id desc limit 1;
  if p_source = 'lettre_fournisseur' and v_prec.id is not null then raise exception 'tarif_existant_declarer_une_correction' using errcode = 'P0001'; end if;
  if p_source in ('correction_tarif', 'retour') and v_prec.id is null then raise exception 'aucun_tarif_a_corriger' using errcode = 'P0001'; end if;
  if p_source = 'correction_tarif' then
    -- Le prix de vente d'un tarif existant n'est jamais modifie (regle 5) : recopie si non fourni ; refus si fourni et different ; fourni seulement s'il n'y en avait pas.
    if v_vente is null then v_vente := v_prec.prix_vente_par_litre;
    elsif v_prec.prix_vente_par_litre is not null and v_prec.prix_vente_par_litre is distinct from v_vente then raise exception 'prix_de_vente_existant_different' using errcode = 'P0001'; end if;
  end if;
  if v_type not in ('facture_fournisseur', 'bareme', 'saisie_manager', 'autre') then raise exception 'source_type_invalide' using errcode = 'P0001'; end if;
  perform set_config('nexus.revalorisation_lot', p_lot, true);
  perform set_config('nexus.revalorisation_auteur', p_auteur, true);
  perform set_config('nexus.revalorisation_source', p_source, true);
  perform set_config('nexus.revalorisation_motif', p_motif, true);
  insert into public.carburant_tarifs_achat (site, carburant, date_effet, prix_achat_par_litre, prix_vente_par_litre, source_type, source_reference)
  values (p_site, p_carburant, p_date_effet, p_prix_achat, v_vente, v_type, case when p_source = 'retour' then coalesce(nullif(btrim(p_reference_tarif), ''), v_prec.source_reference) else p_reference_tarif end)
  returning id into v_id;
  perform set_config('nexus.revalorisation_lot', '', true);
  perform set_config('nexus.revalorisation_auteur', '', true);
  perform set_config('nexus.revalorisation_source', '', true);
  perform set_config('nexus.revalorisation_motif', '', true);
  return jsonb_build_object('statut', 'applique', 'tarif_id', v_id, 'remplace_id', v_prec.id, 'carburant', p_carburant, 'date_effet', p_date_effet);
end $fn$;

create or replace function public.carburant_poser_stock_initial(
  p_site text, p_stock_ligne_id uuid, p_cout numeric, p_litres_confirmes numeric, p_date_achat date, p_reference_piece text, p_lot text, p_auteur text, p_source text, p_motif text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $fn$
declare
  v_l public.carburant_stock_reference_lignes%rowtype;
begin
  if btrim(coalesce(p_lot, '')) = '' or btrim(coalesce(p_auteur, '')) = '' or btrim(coalesce(p_motif, '')) = '' then raise exception 'lot_auteur_motif_obligatoires' using errcode = 'P0001'; end if;
  if p_source is null or p_source not in ('stock_initial', 'retour') then raise exception 'source_invalide' using errcode = 'P0001'; end if;
  -- Un retour peut effacer la valeur (tout nul) ; un depot exige le cout, les litres confirmes et, s'il y en a, la reference de la facture.
  if p_source = 'stock_initial' and (p_cout is null or p_cout < 0 or p_litres_confirmes is null or p_litres_confirmes < 0) then raise exception 'stock_initial_invalide' using errcode = 'P0001'; end if;
  if p_source = 'stock_initial' and p_litres_confirmes > 0 and btrim(coalesce(p_reference_piece, '')) = '' then raise exception 'reference_piece_obligatoire' using errcode = 'P0001'; end if;
  select * into v_l from public.carburant_stock_reference_lignes where id = p_stock_ligne_id and site = p_site for update;
  if not found then raise exception 'ligne_point_zero_introuvable_pour_ce_site' using errcode = 'P0001'; end if;
  if p_litres_confirmes is not null and p_litres_confirmes > v_l.stock_reel then raise exception 'litres_confirmes_superieurs_au_stock' using errcode = 'P0001'; end if;
  if exists (select 1 from public.carburant_cout_revalorisations where lot = p_lot and cible_type = 'stock_initial' and stock_reference_ligne_id = p_stock_ligne_id) then
    return jsonb_build_object('statut', 'deja_fait', 'stock_reference_ligne_id', p_stock_ligne_id);
  end if;
  if v_l.cout_initial_par_litre is not distinct from p_cout and v_l.cout_initial_litres_confirmes is not distinct from p_litres_confirmes
     and v_l.cout_initial_date is not distinct from p_date_achat and v_l.cout_initial_reference_piece is not distinct from nullif(btrim(p_reference_piece), '') then
    return jsonb_build_object('statut', 'egal', 'stock_reference_ligne_id', p_stock_ligne_id);
  end if;
  perform set_config('nexus.revalorisation_lot', p_lot, true);
  perform set_config('nexus.revalorisation_auteur', p_auteur, true);
  perform set_config('nexus.revalorisation_source', p_source, true);
  perform set_config('nexus.revalorisation_motif', p_motif, true);
  update public.carburant_stock_reference_lignes
     set cout_initial_par_litre = p_cout, cout_initial_litres_confirmes = p_litres_confirmes, cout_initial_date = p_date_achat, cout_initial_reference_piece = nullif(btrim(p_reference_piece), '')
   where id = p_stock_ligne_id and site = p_site;
  perform set_config('nexus.revalorisation_lot', '', true);
  perform set_config('nexus.revalorisation_auteur', '', true);
  perform set_config('nexus.revalorisation_source', '', true);
  perform set_config('nexus.revalorisation_motif', '', true);
  return jsonb_build_object('statut', 'applique', 'stock_reference_ligne_id', p_stock_ligne_id, 'cout_avant', v_l.cout_initial_par_litre, 'cout_apres', p_cout);
end $fn$;

-- 5. Droits d'execution : AUCUN pour personne sauf le proprietaire. Revokes NOMMES par role (les default privileges accordent EXECUTE a anon, authenticated et service_role
-- sur toute fonction neuve ; `revoke from public` ne les ferme pas). Aucun grant : aucun privilege nouveau.
revoke all on function public.carburant_cout_revalorisations_immuable() from public, anon, authenticated, service_role;
revoke all on function public.carburant_cout_revalorisation_ligne() from public, anon, authenticated, service_role;
revoke all on function public.carburant_cout_revalorisation_stock() from public, anon, authenticated, service_role;
revoke all on function public.carburant_cout_revalorisation_tarif() from public, anon, authenticated, service_role;
revoke all on function public.carburant_revaloriser_ligne(text, uuid, numeric, uuid, text, text, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.carburant_poser_tarif_lot(text, text, date, numeric, numeric, text, text, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.carburant_poser_stock_initial(text, uuid, numeric, numeric, date, text, text, text, text, text) from public, anon, authenticated, service_role;

commit;
