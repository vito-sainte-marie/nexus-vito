-- PULSE-03b : favoris personnels (Mes favoris). Une ligne par utilisateur, lisible et modifiable par son seul propriétaire.
-- Appliquée sur Test d'abord ; Production sur le GO du gérant pour Pulse, après contrôle de Guardian.
-- Retour arrière : drop table public.preferences_utilisateur;
create table if not exists public.preferences_utilisateur (
  user_id uuid primary key references auth.users (id) on delete cascade,
  favoris jsonb not null default '[]'::jsonb,
  maj_le timestamptz not null default now(),
  constraint preferences_favoris_tableau check (jsonb_typeof(favoris) = 'array' and jsonb_array_length(favoris) <= 8)
);
comment on table public.preferences_utilisateur is 'Réglages personnels de l''utilisateur (favoris de Pulse : identifiants mod-* du registre de navigation). Propriétaire seul.';

alter table public.preferences_utilisateur enable row level security;

-- Droits : rien pour public ni anon ; authenticated sans TRUNCATE, REFERENCES, TRIGGER.
revoke all on table public.preferences_utilisateur from public;
revoke all on table public.preferences_utilisateur from anon;
revoke all on table public.preferences_utilisateur from authenticated;
grant select, insert, update, delete on table public.preferences_utilisateur to authenticated;

drop policy if exists preferences_lecture_proprietaire on public.preferences_utilisateur;
drop policy if exists preferences_insertion_proprietaire on public.preferences_utilisateur;
drop policy if exists preferences_modification_proprietaire on public.preferences_utilisateur;
drop policy if exists preferences_suppression_proprietaire on public.preferences_utilisateur;
create policy preferences_lecture_proprietaire on public.preferences_utilisateur for select to authenticated using (user_id = (select auth.uid()));
create policy preferences_insertion_proprietaire on public.preferences_utilisateur for insert to authenticated with check (user_id = (select auth.uid()));
create policy preferences_modification_proprietaire on public.preferences_utilisateur for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_suppression_proprietaire on public.preferences_utilisateur for delete to authenticated using (user_id = (select auth.uid()));
