-- MULTISITE lot P (23/12/2026) : les pompes d'une station sont une configuration, plus une constante du site pilote.
-- Décisions du gérant du 22/12 (relayées par Guardian 7934375455, 7934445129, 7934468129, 7946386043, 7946504905) : le second site a deux
-- pompes (1 et 2), chacune livre SP et GO, aucune pompe inactive, pas de GNR ; la fenêtre « Volumes Carburant » de Decenium compte huit
-- lignes dont quatre n'ont aucune pompe ; toutes ses lignes actives ont 7 chiffres, SP comme GO. Fiche : docs/conception/multisite-ouverture-fiche.md
-- (#699), sections 1.3, 1.7 et 2.3.
--
-- Avant : carburant_index_valeurs porte cinq contraintes qui encodent la disposition du site pilote (pompe de 1 à 5, la pompe 5 si et
-- seulement si GNR, 7 chiffres pour le GNR et 6 sinon, GNR sans troncature) ; carburant_index_corriger_valeur code le même choix 6 ou 7.
-- Après : station_pompes (une ligne par pistolet) et station_config.decenium_lignes (longueur de la fenêtre Decenium, distincte du nombre
-- de pompes). carburant_index_valeurs porte chiffres_decenium, colonne GÉNÉRÉE (longueur de valeur_decenium, aucune écriture, aucun
-- déclencheur, aucune ligne réécrite par une mise à jour) ; une clé étrangère composite (site, pompe, produit, chiffres_decenium) vers
-- station_pompes remplace les contraintes de disposition. Une valeur pour une pompe, un produit ou une longueur que la station n'a pas
-- configurés est refusée par la base, sans fonction ni droit d'exécution demandé à l'écrivain.
--
-- Jeu initial : TOUTE station qui a déjà des relevés reçoit la disposition du site pilote, identique caractère pour caractère aux
-- constantes de nexus-releves-piste.js (neuf lignes, GNR en position 3, libellé Decenium « 1 GNR », 6 chiffres, 7 pour le GNR) et
-- decenium_lignes = 9. Au jour de cette migration, seul le site pilote a des relevés (le second site n'a pas encore de configuration :
-- il la saisit, ou elle est posée sur GO, et ne peut enregistrer aucun relevé tant qu'elle est vide).
-- Les lignes de relevés existantes satisfont toutes les anciennes contraintes, donc tiennent dans ce jeu : la migration le vérifie avant de
-- poser la clé étrangère et s'arrête sinon.
--
-- Ce que la migration NE fait PAS : aucun site écrit à la main, aucune donnée de relevé modifiée, aucun GRANT sur carburant_index_valeurs,
-- aucune fonction SECURITY DEFINER nouvelle (carburant_index_corriger_valeur est remplacée par create or replace : même signature, même
-- DEFINER, même search_path, mêmes ACL). Conserve la contrainte carburant_index_valeurs_produit_check (liste fermée des carburants connus :
-- GO, SP, GNR). Le marqueur de retrait d'un pistolet (retire_le) est écarté pour l'ouverture : aucune colonne.
-- Écriture de station_pompes : managers et gérants du site ; la suppression d'une ligne est refusée par la clé étrangère dès qu'un relevé la
-- référence (l'historique ne se défait pas) ; la longueur d'un compteur (chiffres_decenium) ne peut plus changer dès qu'un relevé la référence.
-- Ordre : la migration d'abord, le code ensuite. L'ancien code écrit sans connaître chiffres_decenium (colonne générée) et reste accepté
-- tant que la disposition est celle du site pilote.
-- Rejouable : create table/column if not exists, contraintes posées seulement si absentes, jeu initial en on conflict do nothing.
-- Retour arrière : supabase/retours/20261223110000_retour_multisite_p_pompes.sql (refuse si une station a une configuration sans relevé).

begin;
set local lock_timeout = '3s';

-- 1. Longueur de la fenêtre Decenium
alter table public.station_config add column if not exists decenium_lignes smallint null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'station_config_decenium_lignes_check'
                  and conrelid = 'public.station_config'::regclass) then
    alter table public.station_config
      add constraint station_config_decenium_lignes_check check (decenium_lignes is null or decenium_lignes >= 1);
  end if;
end
$$;

-- 2. La configuration des pistolets
create table if not exists public.station_pompes (
  site text not null references public.sites(site_id),
  pompe smallint not null check (pompe >= 1),
  produit text not null check (produit = any (array['GO', 'SP', 'GNR'])),
  rang_physique smallint not null check (rang_physique >= 1),
  position_decenium smallint not null check (position_decenium >= 1),
  ligne_decenium text null check (ligne_decenium is null or (btrim(ligne_decenium) <> '' and length(ligne_decenium) <= 20)),
  chiffres_decenium smallint not null check (chiffres_decenium between 1 and 7),
  cree_le timestamptz not null default now(),
  constraint station_pompes_pkey primary key (site, pompe, produit),
  constraint station_pompes_position_key unique (site, position_decenium),
  constraint station_pompes_rang_key unique (site, pompe, rang_physique),
  constraint station_pompes_cle_chiffres_key unique (site, pompe, produit, chiffres_decenium)
);
comment on table public.station_pompes is
  'Un pistolet par ligne : pompe, produit, rang sur la pompe (de gauche à droite), position dans la fenêtre « Volumes Carburant » de Decenium, libellé Decenium s''il diffère de « pompe produit », nombre de chiffres de la ligne. Les lignes de la fenêtre qu''aucune pompe ne porte n''ont pas de ligne ici. carburant_index_valeurs y est rattachée par une clé étrangère composite.';

-- Cohérence : identité d'un pistolet immuable ; position dans la fenêtre Decenium bornée par station_config.decenium_lignes.
create or replace function public.station_pompes_coherence()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
declare v_lignes smallint;
begin
  if tg_op = 'UPDATE' and (new.site is distinct from old.site or new.pompe is distinct from old.pompe or new.produit is distinct from old.produit) then
    raise exception 'STATION_POMPES_IDENTITE_IMMUABLE' using errcode = 'P0001';
  end if;
  select c.decenium_lignes into v_lignes from public.station_config c where c.site = new.site;
  if v_lignes is not null and new.position_decenium > v_lignes then
    raise exception 'STATION_POMPES_POSITION_HORS_FENETRE' using errcode = 'P0001';
  end if;
  return new;
end;
$fn$;
revoke all on function public.station_pompes_coherence() from public;
revoke all on function public.station_pompes_coherence() from anon;
revoke all on function public.station_pompes_coherence() from authenticated;
drop trigger if exists station_pompes_coherence on public.station_pompes;
create trigger station_pompes_coherence before insert or update on public.station_pompes
  for each row execute function public.station_pompes_coherence();

alter table public.station_pompes enable row level security;
drop policy if exists select_station_pompes on public.station_pompes;
create policy select_station_pompes on public.station_pompes for select to authenticated
  using (
    site = (select current_employee_site_id())
    or ((select je_suis_createur()) and exists (select 1 from public.sites s where s.site_id = station_pompes.site and s.acces_createur_autorise = true))
  );
drop policy if exists insert_station_pompes_manager on public.station_pompes;
create policy insert_station_pompes_manager on public.station_pompes for insert to authenticated
  with check ((select current_employee_role()) = any (array['manager', 'gerant']) and site = (select current_employee_site_id()));
drop policy if exists update_station_pompes_manager on public.station_pompes;
create policy update_station_pompes_manager on public.station_pompes for update to authenticated
  using ((select current_employee_role()) = any (array['manager', 'gerant']) and site = (select current_employee_site_id()))
  with check ((select current_employee_role()) = any (array['manager', 'gerant']) and site = (select current_employee_site_id()));
drop policy if exists delete_station_pompes_manager on public.station_pompes;
create policy delete_station_pompes_manager on public.station_pompes for delete to authenticated
  using ((select current_employee_role()) = any (array['manager', 'gerant']) and site = (select current_employee_site_id()));

revoke all on public.station_pompes from public;
revoke all on public.station_pompes from anon;
revoke all on public.station_pompes from authenticated;
grant select on public.station_pompes to authenticated;
grant insert (site, pompe, produit, rang_physique, position_decenium, ligne_decenium, chiffres_decenium) on public.station_pompes to authenticated;
grant update (rang_physique, position_decenium, ligne_decenium, chiffres_decenium) on public.station_pompes to authenticated;
grant delete on public.station_pompes to authenticated;

-- 3. Jeu initial : toute station qui a déjà des relevés reçoit la disposition du site pilote (identique aux constantes de nexus-releves-piste.js)
insert into public.station_pompes (site, pompe, produit, rang_physique, position_decenium, ligne_decenium, chiffres_decenium)
select s.site, v.pompe, v.produit, v.rang, v.pos, v.ligne, v.chiffres
  from (select distinct site from public.carburant_index_valeurs) s
 cross join (values
  (1, 'GO', 1, 2, null::text, 6), (1, 'SP', 2, 1, null, 6),
  (2, 'SP', 1, 4, null, 6), (2, 'GO', 2, 5, null, 6),
  (3, 'GO', 1, 7, null, 6), (3, 'SP', 2, 6, null, 6),
  (4, 'SP', 1, 8, null, 6), (4, 'GO', 2, 9, null, 6),
  (5, 'GNR', 1, 3, '1 GNR', 7)
 ) as v(pompe, produit, rang, pos, ligne, chiffres)
on conflict (site, pompe, produit) do nothing;

update public.station_config set decenium_lignes = 9
 where decenium_lignes is null and site in (select distinct site from public.carburant_index_valeurs);

-- 4. chiffres_decenium : colonne générée sur la table append-only (aucune mise à jour de ligne, aucun déclencheur)
alter table public.carburant_index_valeurs
  add column if not exists chiffres_decenium smallint generated always as (length(valeur_decenium)::smallint) stored;

-- Vérification avant la clé étrangère : toute ligne existante a sa ligne de configuration.
do $ctrl$
begin
  if exists (select 1 from public.carburant_index_valeurs v
              where not exists (select 1 from public.station_pompes p
                                 where p.site = v.site and p.pompe = v.pompe and p.produit = v.produit and p.chiffres_decenium = v.chiffres_decenium)) then
    raise exception 'MULTISITE-P : des relevés existants n''ont pas de ligne de configuration (jeu initial incomplet) : migration arrêtée';
  end if;
end
$ctrl$;

-- 5. Les contraintes de disposition cèdent la place à la clé étrangère et à deux contraintes structurelles
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe_check;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe5_gnr_check;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_valeur_decenium_check;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_gnr_sans_troncature_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_valeur_decenium_check check (valeur_decenium ~ '^[0-9]{1,7}$');
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_sans_troncature_check check (chiffres_decenium < 7 or valeur_decenium = valeur_sept_chiffres);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'carburant_index_valeurs_pompe_config_fk'
                  and conrelid = 'public.carburant_index_valeurs'::regclass) then
    alter table public.carburant_index_valeurs
      add constraint carburant_index_valeurs_pompe_config_fk
      foreign key (site, pompe, produit, chiffres_decenium)
      references public.station_pompes (site, pompe, produit, chiffres_decenium);
  end if;
end
$$;

-- 6. La correction d'une valeur lit la longueur de la ligne (create or replace : signature, DEFINER, search_path et ACL conservés)
create or replace function public.carburant_index_corriger_valeur(
  p_valeur_id uuid,
  p_nouvelle_valeur_sept_chiffres text,
  p_nouvelle_valeur_decenium text,
  p_troncature_sans_perte boolean,
  p_motif text,
  p_confirmation_exceptionnelle boolean default false
)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $$
declare
  v_site text;
  v_releve_auteur uuid;
  v_valeur_avant text;
begin
  if p_motif is null or btrim(p_motif) = '' then
    raise exception 'MOTIF_REQUIS' using errcode = 'P0001';
  end if;
  if p_nouvelle_valeur_sept_chiffres !~ '^[0-9]{7}$' then
    raise exception 'VALEUR_SEPT_CHIFFRES_INVALIDE' using errcode = 'P0001';
  end if;
  -- MULTISITE lot P : la longueur attendue est celle de la ligne corrigée (colonne chiffres_decenium, lue de la ligne par sous-requête sur p_valeur_id,
  -- jamais par un paramètre du client). Valeur introuvable : la longueur est nulle, le contrôle ne tranche pas, VALEUR_INTROUVABLE suit plus bas.
  if p_nouvelle_valeur_decenium !~ ('^[0-9]{' || (select v0.chiffres_decenium from carburant_index_valeurs v0 where v0.id = p_valeur_id)::text || '}$') then
    raise exception 'VALEUR_DECENIUM_INVALIDE' using errcode = 'P0001';
  end if;

  select v.site, r.auteur, v.valeur_sept_chiffres
    into v_site, v_releve_auteur, v_valeur_avant
    from carburant_index_valeurs v
    join carburant_index_releves r on r.id = v.releve_id
    where v.id = p_valeur_id;

  if v_site is null then
    raise exception 'VALEUR_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_site <> current_employee_site_id() then
    raise exception 'AUTRE_SITE' using errcode = 'P0001';
  end if;
  if not (
    current_employee_role() = any (array['manager', 'gerant'])
    or (est_pompiste_du_jour(v_site) and v_releve_auteur = auth.uid())
  ) then
    raise exception 'ROLE_NON_AUTORISE' using errcode = 'P0001';
  end if;

  update carburant_index_valeurs
    set valeur_sept_chiffres = p_nouvelle_valeur_sept_chiffres,
        valeur_decenium = p_nouvelle_valeur_decenium,
        troncature_sans_perte = p_troncature_sans_perte,
        recopiee = false,
        recopiee_le = null,
        recopiee_par = null
    where id = p_valeur_id;

  insert into carburant_index_corrections (
    valeur_id, valeur_avant, valeur_apres, motif, confirmation_exceptionnelle, auteur
  ) values (
    p_valeur_id, v_valeur_avant, p_nouvelle_valeur_sept_chiffres, p_motif, p_confirmation_exceptionnelle, auth.uid()
  );
end;
$$;

-- Contrôle de fin de migration
do $ctrl$
begin
  if (select count(*) from pg_constraint where conrelid = 'public.carburant_index_valeurs'::regclass
        and conname in ('carburant_index_valeurs_pompe_config_fk', 'carburant_index_valeurs_valeur_decenium_check', 'carburant_index_valeurs_sans_troncature_check')) <> 3 then
    raise exception 'MULTISITE-P : les trois contraintes de la table de valeurs ne sont pas toutes posées';
  end if;
  if position('chiffres_decenium' in pg_get_functiondef('public.carburant_index_corriger_valeur(uuid,text,text,boolean,text,boolean)'::regprocedure)) = 0 then
    raise exception 'MULTISITE-P : carburant_index_corriger_valeur ne lit pas chiffres_decenium';
  end if;
end
$ctrl$;

commit;
