-- GNR-RELEVES-PISTE (#683), migration : la pompe 5 et le produit GNR dans carburant_index_valeurs.
-- Demande de Guardian (commentaire 7889195154, deux bloquants) ; GO Test du gérant (7889206346).
--
-- Ce que fait la migration :
--   1. pompe : de 1 à 4 devient de 1 à 5 (carburant_index_valeurs_pompe_check).
--   2. produit : GO et SP deviennent GO, SP et GNR (carburant_index_valeurs_produit_check).
--   3. Cohérence : la pompe 5 porte le GNR et seulement lui, le GNR n'existe que sur la pompe 5
--      (carburant_index_valeurs_pompe5_gnr_check, contrainte de table, en plus des deux précédentes).
--   4. valeur_decenium : 6 chiffres pour SP et GO, 7 chiffres pour GNR (carburant_index_valeurs_valeur_decenium_check).
--      La ligne « 1 GNR » de Decenium porte 7 chiffres : pour le GNR, la valeur Decenium est la valeur à sept chiffres,
--      sans troncature (carburant_index_valeurs_gnr_sans_troncature_check : pour le GNR, valeur_decenium = valeur_sept_chiffres).
--   5. carburant_index_corriger_valeur : le contrôle `valeur_decenium ~ '^[0-9]{6}$'` du corps est codé en dur ; il
--      refuserait toute correction d'un GNR. Il devient dépendant du produit de la ligne corrigée. Même signature,
--      même SECURITY DEFINER, même search_path, mêmes ACL (create or replace les conserve ; aucun grant ni revoke ici).
--   Rien d'autre : carburant_index_marquer_recopiee ne filtre ni pompe ni produit, elle n'est pas touchée. Aucune
--   politique RLS, aucun grant, aucune fonction nouvelle, aucun row_security modifié.
--
-- Noms des contraintes : ce sont les noms que Postgres donne aux CHECK de colonne (table_colonne_check), relevés par
-- Guardian sur le catalogue de Production. `drop constraint if exists` : la migration est rejouable.
-- Les lignes existantes (pompes 1 à 4, GO et SP, 6 chiffres) satisfont les nouvelles contraintes : aucun risque de refus à l'ajout.
-- Retour arrière : supabase/retours/20261220120000_retour_gnr_releves_piste.sql (refuse si des lignes GNR existent).

begin;
set local lock_timeout = '3s';

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_pompe_check check (pompe >= 1 and pompe <= 5);

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_produit_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_produit_check check (produit = any (array['GO','SP','GNR']));

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe5_gnr_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_pompe5_gnr_check check ((pompe = 5) = (produit = 'GNR'));

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_valeur_decenium_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_valeur_decenium_check
  check ((produit = 'GNR' and valeur_decenium ~ '^[0-9]{7}$') or (produit in ('GO','SP') and valeur_decenium ~ '^[0-9]{6}$'));

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_gnr_sans_troncature_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_gnr_sans_troncature_check check (produit <> 'GNR' or valeur_decenium = valeur_sept_chiffres);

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
  v_produit text;
  v_releve_auteur uuid;
  v_valeur_avant text;
begin
  if p_motif is null or btrim(p_motif) = '' then
    raise exception 'MOTIF_REQUIS' using errcode = 'P0001';
  end if;
  if p_nouvelle_valeur_sept_chiffres !~ '^[0-9]{7}$' then
    raise exception 'VALEUR_SEPT_CHIFFRES_INVALIDE' using errcode = 'P0001';
  end if;
  if p_nouvelle_valeur_decenium !~ '^[0-9]{6,7}$' then
    raise exception 'VALEUR_DECENIUM_INVALIDE' using errcode = 'P0001';
  end if;

  select v.site, v.produit, r.auteur, v.valeur_sept_chiffres
    into v_site, v_produit, v_releve_auteur, v_valeur_avant
    from carburant_index_valeurs v
    join carburant_index_releves r on r.id = v.releve_id
    where v.id = p_valeur_id;

  if v_site is null then
    raise exception 'VALEUR_INTROUVABLE' using errcode = 'P0001';
  end if;
  -- Six chiffres pour SP et GO ; sept pour le GNR, sans troncature (valeur Decenium = valeur à sept chiffres).
  if v_produit = 'GNR' then
    if p_nouvelle_valeur_decenium <> p_nouvelle_valeur_sept_chiffres then
      raise exception 'VALEUR_DECENIUM_INVALIDE' using errcode = 'P0001';
    end if;
  elsif p_nouvelle_valeur_decenium !~ '^[0-9]{6}$' then
    raise exception 'VALEUR_DECENIUM_INVALIDE' using errcode = 'P0001';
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

-- Contrôle de fin de migration : les cinq contraintes existent, la fonction connaît le GNR.
do $ctrl$
begin
  if (select count(*) from pg_constraint
       where conrelid = 'public.carburant_index_valeurs'::regclass
         and conname in ('carburant_index_valeurs_pompe_check','carburant_index_valeurs_produit_check',
                         'carburant_index_valeurs_pompe5_gnr_check','carburant_index_valeurs_valeur_decenium_check',
                         'carburant_index_valeurs_gnr_sans_troncature_check')) <> 5 then
    raise exception 'GNR-RELEVES-PISTE : les cinq contraintes ne sont pas toutes posees';
  end if;
  if position('GNR' in pg_get_functiondef('public.carburant_index_corriger_valeur(uuid,text,text,boolean,text,boolean)'::regprocedure)) = 0 then
    raise exception 'GNR-RELEVES-PISTE : carburant_index_corriger_valeur ne connait pas le GNR';
  end if;
end
$ctrl$;

commit;
