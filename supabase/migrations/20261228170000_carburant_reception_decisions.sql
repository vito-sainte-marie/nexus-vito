-- Reception carburant, decision sur une ligne « a rapprocher » (lot RECEPTION-ECART-DECISION, fiche #744, Guardian 8158942594 et 8159288522).
-- Une table NEUVE, carburant_reception_decisions (ajout seul : une decision ne se modifie pas, elle s'annule par une ligne qui la designe),
-- et TROIS fonctions SECURITY INVOKER : reception_decider_ecart, reception_annuler_decision, reception_decisions_lire.
-- AUCUN SECURITY DEFINER, aucun privilege nouveau, aucune colonne ajoutee aux tables existantes, aucun declencheur sur les tables existantes.
-- Le constat (carburant_reception_visite_lignes) n'est JAMAIS modifie : l'instantane du constat est copie par la fonction, jamais fourni par l'appelant.
-- Ordre vis-a-vis du code : migration avant code. Sans la table, les pages gardent le comportement actuel (repli silencieux).
-- Retour arriere : supabase/retours/20261228170000_retour_carburant_reception_decisions.sql (refuse de s'executer si la table contient une ligne).
-- Rejouable : create table et index if not exists, drop policy if exists, create or replace.
begin;
set local lock_timeout = '3s';

do $prerequis$
declare v_manque text[] := '{}'; v_n text;
begin
  foreach v_n in array array['current_employee_role()', 'current_employee_site_id()', 'je_suis_createur()'] loop
    if to_regprocedure('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  foreach v_n in array array['sites', 'employees', 'carburant_reception_visites', 'carburant_reception_visite_lignes'] loop
    if to_regclass('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  if array_length(v_manque, 1) is not null then
    raise exception 'prerequis_migrations : objets absents : %', array_to_string(v_manque, ', ') using errcode = 'P0001';
  end if;
end $prerequis$;

-- 1. La table. Une ligne = une decision (ecart_explique, anomalie_confirmee) OU l'annulation d'une decision (annulation, annule_id = la decision annulee).
-- La decision en vigueur d'une ligne est la derniere decision non annulee. Aucune cascade, aucun update, aucun delete.
-- Les controles de forme sont des expressions simples (aucun appel de fonction dans un CHECK).
create table if not exists public.carburant_reception_decisions (
  id uuid primary key default gen_random_uuid(),
  site text not null references public.sites(site_id),
  ligne_id uuid not null references public.carburant_reception_visite_lignes(id),
  visite_id uuid not null,
  type text not null check (type in ('ecart_explique', 'anomalie_confirmee', 'annulation')),
  motif text check (motif is null or motif in ('sonde_jauge', 'temperature', 'erreur_bl', 'autre')),
  commentaire text check (commentaire is null or char_length(commentaire) between 1 and 300),
  annule_id uuid,
  constat jsonb not null,
  decide_par uuid not null default auth.uid() references public.employees(id),
  decide_le timestamptz not null default now(),
  cle_idempotence text not null check (char_length(cle_idempotence) between 1 and 100),
  constraint carburant_reception_decisions_id_site_uq unique (id, site),
  constraint carburant_reception_decisions_annule_fk foreign key (annule_id, site) references public.carburant_reception_decisions (id, site),
  constraint carburant_reception_decisions_coherence check (
    (type = 'ecart_explique' and motif is not null and annule_id is null
       and (motif <> 'autre' or (commentaire is not null and char_length(btrim(commentaire)) between 1 and 140))
       and (commentaire is null or char_length(commentaire) <= 140))
    or (type = 'anomalie_confirmee' and motif is null and annule_id is null and commentaire is not null and char_length(btrim(commentaire)) >= 1)
    or (type = 'annulation' and motif is null and annule_id is not null and commentaire is not null and char_length(btrim(commentaire)) >= 3))
);
create unique index if not exists carburant_reception_decisions_annulation_uq on public.carburant_reception_decisions (annule_id) where annule_id is not null;
create unique index if not exists carburant_reception_decisions_idem_uq on public.carburant_reception_decisions (site, cle_idempotence);
create index if not exists carburant_reception_decisions_ligne_idx on public.carburant_reception_decisions (ligne_id, decide_le);
create index if not exists carburant_reception_decisions_visite_idx on public.carburant_reception_decisions (site, visite_id);

-- 2. Droits et politiques, meme schema que station_fermetures et dates_courtes_rapprochements. RLS forcee, politique restrictive de compte actif,
-- tout retire puis select et insert rendus ; AUCUN droit de modification ni de suppression ; TRUNCATE jamais rendu.
alter table public.carburant_reception_decisions enable row level security;
alter table public.carburant_reception_decisions force row level security;
drop policy if exists reception_ecart_decisions_compte_actif on public.carburant_reception_decisions;
create policy reception_ecart_decisions_compte_actif on public.carburant_reception_decisions as restrictive to authenticated
  using (exists (select 1 from public.employees e where e.id = (select auth.uid()) and e.actif));
revoke all on public.carburant_reception_decisions from anon, public, authenticated, service_role;
grant select, insert on public.carburant_reception_decisions to authenticated, service_role;

-- Lecture : les employes du site (le pompiste voit le resultat sans decider) et le createur sur les sites qui l'autorisent (modele de carburant_sonde_alertes).
drop policy if exists reception_ecart_decisions_lecture_site on public.carburant_reception_decisions;
create policy reception_ecart_decisions_lecture_site on public.carburant_reception_decisions for select to authenticated
  using (
    site = (select current_employee_site_id())
    or ((select je_suis_createur()) and exists (select 1 from public.sites s where s.site_id = carburant_reception_decisions.site and s.acces_createur_autorise = true))
  );
-- Insertion : le site du compte, l'auteur est l'appelant, role manager ou gerant lu cote serveur. Le pompiste du jour ne decide pas.
drop policy if exists reception_ecart_decisions_insertion_gestion on public.carburant_reception_decisions;
create policy reception_ecart_decisions_insertion_gestion on public.carburant_reception_decisions for insert to authenticated
  with check (site = (select current_employee_site_id()) and decide_par = (select auth.uid())
    and (select current_employee_role()) = any (array['manager', 'gerant']));

-- 3. Decider. Manager ou gerant du site, ligne du site au statut a_rapprocher, aucune decision en vigueur. Le constat est copie depuis la ligne.
create or replace function public.reception_decider_ecart(p_ligne uuid, p_type text, p_motif text, p_commentaire text, p_cle text)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare
  v_site text; v_type text := btrim(coalesce(p_type, '')); v_motif text := nullif(btrim(coalesce(p_motif, '')), '');
  v_com text := nullif(btrim(coalesce(p_commentaire, '')), ''); v_cle text := btrim(coalesce(p_cle, ''));
  v_l record; v_seuil numeric; v_exist record; v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null or current_employee_role() is null or not (current_employee_role() = any (array['manager', 'gerant'])) then
    raise exception 'droit_refuse : la decision est reservee au manager et au gerant de la station' using errcode = 'P0001';
  end if;
  if char_length(v_cle) < 1 or char_length(v_cle) > 100 then raise exception 'cle_invalide : de 1 a 100 caracteres' using errcode = 'P0001'; end if;
  if v_type not in ('ecart_explique', 'anomalie_confirmee') then raise exception 'type_invalide : ecart_explique ou anomalie_confirmee' using errcode = 'P0001'; end if;
  if v_type = 'ecart_explique' then
    if v_motif is null or v_motif not in ('sonde_jauge', 'temperature', 'erreur_bl', 'autre') then raise exception 'motif_invalide : sonde_jauge, temperature, erreur_bl ou autre' using errcode = 'P0001'; end if;
    if v_motif = 'autre' and v_com is null then raise exception 'precision_requise : precisez le motif' using errcode = 'P0001'; end if;
    if v_com is not null and char_length(v_com) > 140 then raise exception 'commentaire_trop_long : 140 caracteres au plus' using errcode = 'P0001'; end if;
  else
    v_motif := null;
    if v_com is null then raise exception 'commentaire_requis : un commentaire est obligatoire' using errcode = 'P0001'; end if;
    if char_length(v_com) > 300 then raise exception 'commentaire_trop_long : 300 caracteres au plus' using errcode = 'P0001'; end if;
  end if;
  -- Rejeu : meme cle, meme site = la decision deja enregistree.
  select d.id into v_exist from carburant_reception_decisions d where d.site = v_site and d.cle_idempotence = v_cle;
  if found then return jsonb_build_object('statut', 'deja_enregistre', 'id', v_exist.id); end if;
  -- Verrou sur la ligne : une seule decision en vigueur, sur une ligne encore a rapprocher.
  select l.id, l.visite_id, l.site, l.carburant, l.statut, l.quantite_bl_l, l.quantite_compartiments_l, l.quantite_mesuree_l, l.delta_l, l.delta_ratio
    into v_l from carburant_reception_visite_lignes l where l.id = p_ligne and l.site = v_site for update;
  if not found then raise exception 'introuvable : ligne inconnue pour cette station' using errcode = 'P0001'; end if;
  if v_l.statut is distinct from 'a_rapprocher' then raise exception 'ligne_non_a_rapprocher : seule une ligne a rapprocher se decide' using errcode = 'P0001'; end if;
  if exists (select 1 from carburant_reception_decisions d where d.ligne_id = v_l.id and d.type <> 'annulation'
               and not exists (select 1 from carburant_reception_decisions a where a.annule_id = d.id)) then
    raise exception 'deja_decidee : une decision est deja en vigueur, annulez-la d''abord' using errcode = 'P0001';
  end if;
  select nullif(sc.reception_carburant_config ->> 'seuil_ecart_mesure_pct', '')::numeric into v_seuil from station_config sc where sc.site = v_site;
  insert into carburant_reception_decisions (id, site, ligne_id, visite_id, type, motif, commentaire, constat, cle_idempotence)
    values (v_id, v_site, v_l.id, v_l.visite_id, v_type, v_motif, v_com,
      jsonb_build_object('carburant', v_l.carburant, 'statut', v_l.statut, 'quantite_bl_l', v_l.quantite_bl_l, 'quantite_compartiments_l', v_l.quantite_compartiments_l,
        'quantite_mesuree_l', v_l.quantite_mesuree_l, 'delta_l', v_l.delta_l, 'delta_ratio', v_l.delta_ratio, 'seuil_pct', v_seuil),
      v_cle);
  return jsonb_build_object('statut', 'cree', 'id', v_id);
end $fn$;

-- 4. Annuler une decision : ajoute une ligne qui la designe, motif de 3 a 300 caracteres. Rejouable (deja_annulee).
create or replace function public.reception_annuler_decision(p_decision uuid, p_motif text, p_cle text)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare
  v_site text; v_mot text := btrim(coalesce(p_motif, '')); v_cle text := btrim(coalesce(p_cle, ''));
  v_d record; v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null or current_employee_role() is null or not (current_employee_role() = any (array['manager', 'gerant'])) then
    raise exception 'droit_refuse : l''annulation est reservee au manager et au gerant de la station' using errcode = 'P0001';
  end if;
  if char_length(v_cle) < 1 or char_length(v_cle) > 100 then raise exception 'cle_invalide : de 1 a 100 caracteres' using errcode = 'P0001'; end if;
  if char_length(v_mot) < 3 or char_length(v_mot) > 300 then raise exception 'motif_requis : de 3 a 300 caracteres' using errcode = 'P0001'; end if;
  select d.id, d.ligne_id, d.visite_id into v_d from carburant_reception_decisions d where d.id = p_decision and d.site = v_site and d.type <> 'annulation';
  if not found then raise exception 'introuvable : decision inconnue pour cette station' using errcode = 'P0001'; end if;
  perform 1 from carburant_reception_visite_lignes l where l.id = v_d.ligne_id and l.site = v_site for update;
  if exists (select 1 from carburant_reception_decisions a where a.annule_id = v_d.id) then
    return jsonb_build_object('statut', 'deja_annulee');
  end if;
  insert into carburant_reception_decisions (id, site, ligne_id, visite_id, type, commentaire, annule_id, constat, cle_idempotence)
    select v_id, v_site, v_d.ligne_id, v_d.visite_id, 'annulation', v_mot, v_d.id, d.constat, v_cle from carburant_reception_decisions d where d.id = v_d.id;
  return jsonb_build_object('statut', 'annulee', 'id', v_id);
end $fn$;

-- 5. Lire les decisions de une a 50 visites du site (lecture groupee, ordre chronologique). Meme RLS que la table : le pompiste lit, il ne decide pas.
create or replace function public.reception_decisions_lire(p_visites uuid[])
returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $fn$
declare v_site text;
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null then raise exception 'droit_refuse : compte sans station' using errcode = 'P0001'; end if;
  if p_visites is null or coalesce(array_length(p_visites, 1), 0) < 1 or array_length(p_visites, 1) > 50 then
    raise exception 'visites_invalides : de 1 a 50 visites' using errcode = 'P0001';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'ligne_id', d.ligne_id, 'visite_id', d.visite_id, 'type', d.type, 'motif', d.motif,
      'commentaire', d.commentaire, 'annule_id', d.annule_id, 'constat', d.constat, 'decide_par', d.decide_par, 'decide_le', d.decide_le) order by d.decide_le, d.id)
    from carburant_reception_decisions d where d.site = v_site and d.visite_id = any (p_visites)), '[]'::jsonb);
end $fn$;

-- 6. Droits des fonctions : revoke puis grant execute a authenticated seul (revoke from public ne ferme pas anon : il est nomme).
revoke all on function public.reception_decider_ecart(uuid, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.reception_annuler_decision(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.reception_decisions_lire(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.reception_decider_ecart(uuid, text, text, text, text) to authenticated;
grant execute on function public.reception_annuler_decision(uuid, text, text) to authenticated;
grant execute on function public.reception_decisions_lire(uuid[]) to authenticated;

comment on table public.carburant_reception_decisions is 'Decisions du manager sur une ligne de reception a rapprocher (ecart explique, anomalie confirmee). Ajout seul : une ligne de type annulation designe la decision annulee. Le constat de la ligne n''est jamais modifie ; constat est un instantane copie par la fonction.';
commit;
