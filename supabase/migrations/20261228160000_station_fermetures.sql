-- Commande carburant, fermetures exceptionnelles de la station (lot COMMANDE-CARBURANT-PONTS, fiche #745, Guardian 8158942594 et 8159288522).
-- Une table NEUVE, station_fermetures (ajout seul : une fermeture ne se modifie pas, elle s'annule par une ligne qui la designe),
-- et DEUX fonctions SECURITY INVOKER : carburant_fermeture_poser, carburant_fermeture_annuler. AUCUN SECURITY DEFINER, aucun nouveau privilege.
-- inventaire_calendrier_site n'est PAS touchee (l'inventaire lit cette table et rangerait une fermeture en « vacances »).
-- Aucune fonction existante n'est modifiee ; aucune table existante n'est touchee ; aucune page de l'inventaire n'est touchee.
-- Ordre vis-a-vis du code : migration avant OU apres le code. Le code lit la table avec repli silencieux (table absente = aucune fermeture).
-- Retour arriere : supabase/retours/20261228160000_retour_station_fermetures.sql (refuse de s'executer si la table contient une ligne).
-- Rejouable : create table et index if not exists, drop policy if exists, create or replace.
begin;
set local lock_timeout = '3s';

do $prerequis$
declare v_manque text[] := '{}'; v_n text;
begin
  foreach v_n in array array['current_employee_role()', 'current_employee_site_id()', 'nexus_clients_lecture_ok(text)'] loop
    if to_regprocedure('public.' || v_n) is null then v_manque := v_manque || v_n; end if;
  end loop;
  if to_regclass('public.sites') is null then v_manque := v_manque || 'sites'; end if;
  if to_regclass('public.employees') is null then v_manque := v_manque || 'employees'; end if;
  if array_length(v_manque, 1) is not null then
    raise exception 'prerequis_migrations : objets absents : %', array_to_string(v_manque, ', ') using errcode = 'P0001';
  end if;
end $prerequis$;

-- 1. La table. Une ligne = une fermeture (annule_de nul) OU l'annulation d'une fermeture (annule_de = l'id annulee, meme site, meme periode).
-- Une fermeture est ACTIVE tant qu'aucune ligne ne la designe. Aucune cascade, aucun update, aucun delete.
create table if not exists public.station_fermetures (
  id uuid primary key default gen_random_uuid(),
  site text not null references public.sites(site_id),
  date_debut date not null,
  date_fin date not null,
  motif text not null check (motif in ('ferie', 'inventaire', 'travaux', 'autre')),
  "precision" text check ("precision" is null or char_length("precision") <= 60),
  annule_de uuid,
  cree_par uuid not null default auth.uid() references public.employees(id),
  cree_le timestamptz not null default now(),
  constraint station_fermetures_site_id_uq unique (id, site),
  constraint station_fermetures_periode check (date_fin >= date_debut and date_fin - date_debut <= 30),
  constraint station_fermetures_annule_fk foreign key (annule_de, site) references public.station_fermetures (id, site)
);
create unique index if not exists station_fermetures_annulation_uq on public.station_fermetures (annule_de) where annule_de is not null;
create index if not exists station_fermetures_liste_idx on public.station_fermetures (site, date_debut desc);

-- 2. Droits et politiques, meme schema que dates_courtes_rapprochements (20261223180000). RLS forcee, politique restrictive de compte actif,
-- tout retire puis select et insert rendus ; AUCUN droit de modification ni de suppression ; TRUNCATE jamais rendu.
alter table public.station_fermetures enable row level security;
alter table public.station_fermetures force row level security;
drop policy if exists station_fermetures_compte_actif on public.station_fermetures;
create policy station_fermetures_compte_actif on public.station_fermetures as restrictive to authenticated
  using (exists (select 1 from public.employees e where e.id = (select auth.uid()) and e.actif));
revoke all on public.station_fermetures from anon, public, authenticated, service_role;
grant select, insert on public.station_fermetures to authenticated, service_role;

-- Lecture : les employes de la station (la carte « Prochaine commande » se lit sous leur session) et les gestionnaires habilites, comme inventaire_calendrier_site.
drop policy if exists station_fermetures_lecture_site on public.station_fermetures;
create policy station_fermetures_lecture_site on public.station_fermetures for select to authenticated
  using (site = (select current_employee_site_id()) or (select nexus_clients_lecture_ok(site)));
-- Insertion : le site du compte, l'auteur est l'appelant, role manager ou gerant lu cote serveur.
drop policy if exists station_fermetures_insertion_gestion on public.station_fermetures;
create policy station_fermetures_insertion_gestion on public.station_fermetures for insert to authenticated
  with check (site = (select current_employee_site_id()) and cree_par = (select auth.uid())
    and (select current_employee_role()) = any (array['manager', 'gerant']));

-- 3. Poser une fermeture. Manager ou gerant de la station. Passee jusqu'a 31 jours en arriere (lecture seule pour le moteur de commande, qui ne regarde que l'avenir),
-- au plus 31 jours de long. Rejouable : la meme periode et le meme motif rendent la ligne existante. Une autre periode qui chevauche une fermeture active est refusee.
create or replace function public.carburant_fermeture_poser(p_debut date, p_fin date, p_motif text, p_precision text)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare v_site text; v_motif text := btrim(coalesce(p_motif, '')); v_prec text := nullif(btrim(coalesce(p_precision, '')), ''); v_ex record; v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null or current_employee_role() is null or not (current_employee_role() = any (array['manager', 'gerant'])) then
    raise exception 'droit_refuse : la saisie d''une fermeture est reservee au manager et au gerant de la station' using errcode = 'P0001';
  end if;
  if p_debut is null or p_fin is null or p_fin < p_debut then raise exception 'periode_invalide : dates absentes ou fin avant le debut' using errcode = 'P0001'; end if;
  if p_fin - p_debut > 30 then raise exception 'periode_trop_longue : 31 jours au plus' using errcode = 'P0001'; end if;
  if p_debut < current_date - 31 then raise exception 'date_trop_ancienne : 31 jours en arriere au plus' using errcode = 'P0001'; end if;
  if v_motif not in ('ferie', 'inventaire', 'travaux', 'autre') then raise exception 'motif_invalide : ferie, inventaire, travaux ou autre' using errcode = 'P0001'; end if;
  if v_prec is not null and char_length(v_prec) > 60 then raise exception 'precision_trop_longue : 60 caracteres au plus' using errcode = 'P0001'; end if;
  if v_motif = 'autre' and v_prec is null then raise exception 'precision_requise : precisez le motif' using errcode = 'P0001'; end if;
  -- Fermetures actives du meme site qui touchent la periode.
  select f.id, f.date_debut, f.date_fin, f.motif into v_ex from station_fermetures f
    where f.site = v_site and f.annule_de is null and f.date_debut <= p_fin and f.date_fin >= p_debut
      and not exists (select 1 from station_fermetures a where a.annule_de = f.id)
    order by f.date_debut limit 1;
  if found then
    if v_ex.date_debut = p_debut and v_ex.date_fin = p_fin and v_ex.motif = v_motif then
      return jsonb_build_object('statut', 'deja_enregistre', 'id', v_ex.id);
    end if;
    raise exception 'chevauchement : une fermeture active couvre deja une partie de cette periode' using errcode = 'P0001';
  end if;
  insert into station_fermetures (id, site, date_debut, date_fin, motif, "precision") values (v_id, v_site, p_debut, p_fin, v_motif, v_prec);
  return jsonb_build_object('statut', 'cree', 'id', v_id);
end $fn$;

-- 4. Annuler une fermeture : ajoute une ligne qui la designe, avec un motif de 3 a 60 caracteres. Rejouable (deja_annulee).
create or replace function public.carburant_fermeture_annuler(p_id uuid, p_motif text)
returns jsonb
language plpgsql volatile security invoker set search_path = public, pg_temp as $fn$
declare v_site text; v_f record; v_mot text := btrim(coalesce(p_motif, '')); v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  v_site := current_employee_site_id();
  if v_site is null or current_employee_role() is null or not (current_employee_role() = any (array['manager', 'gerant'])) then
    raise exception 'droit_refuse : l''annulation d''une fermeture est reservee au manager et au gerant de la station' using errcode = 'P0001';
  end if;
  if char_length(v_mot) < 3 or char_length(v_mot) > 60 then raise exception 'motif_requis : de 3 a 60 caracteres' using errcode = 'P0001'; end if;
  select * into v_f from station_fermetures where id = p_id and site = v_site and annule_de is null;
  if not found then raise exception 'introuvable : fermeture inconnue pour cette station' using errcode = 'P0001'; end if;
  if exists (select 1 from station_fermetures a where a.annule_de = v_f.id) then
    return jsonb_build_object('statut', 'deja_annulee');
  end if;
  insert into station_fermetures (id, site, date_debut, date_fin, motif, "precision", annule_de) values (v_id, v_site, v_f.date_debut, v_f.date_fin, v_f.motif, v_mot, v_f.id);
  return jsonb_build_object('statut', 'annulee', 'id', v_id);
end $fn$;

-- 5. Droits des fonctions : revoke puis grant execute a authenticated seul (revoke from public ne ferme pas anon : il est nomme).
revoke all on function public.carburant_fermeture_poser(date, date, text, text) from public, anon, authenticated, service_role;
revoke all on function public.carburant_fermeture_annuler(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.carburant_fermeture_poser(date, date, text, text) to authenticated;
grant execute on function public.carburant_fermeture_annuler(uuid, text) to authenticated;

comment on table public.station_fermetures is 'Fermetures exceptionnelles de la station (commande carburant). Ajout seul : une ligne avec annule_de nul est une fermeture, une ligne qui designe une autre l''annule. Le moteur de commande ne lit que les fermetures a venir ; les passees (31 jours) servent la lecture seule.';
commit;
