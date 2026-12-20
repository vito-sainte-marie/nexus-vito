-- Retour de GNR-RELEVES-PISTE (20261220120000_gnr_releves_piste_pompe5.sql).
-- Rétablit les contraintes de 20261016230000 (pompe de 1 à 4, produit GO ou SP, valeur_decenium sur 6 chiffres) et le
-- corps de carburant_index_corriger_valeur tel que défini par 20261016230000 (contrôle fixe à 6 chiffres), puis retire
-- les deux contraintes ajoutées (pompe 5 si et seulement si GNR ; GNR sans troncature).
--
-- PRUDENT, jamais destructif : si une ligne GNR (produit GNR ou pompe 5) existe, le retour REFUSE de s'exécuter et
-- laisse tout en place. Il ne supprime ni ne transforme aucune donnée : un relevé déjà enregistré est une trace de
-- fin de quart, pas un objet technique. Si le gérant décide malgré tout d'abandonner le GNR, les lignes concernées se
-- traitent à part, par une décision écrite et un export préalable (select * from carburant_index_valeurs
-- where produit = 'GNR' or pompe = 5), puis une suppression décidée ligne par ligne, hors de ce fichier.
-- Effet du retour sur la page : sans les contraintes élargies, l'enregistrement de la pompe 5 GNR est de nouveau refusé.
-- À n'exécuter que sur décision du gérant.

begin;
set local lock_timeout = '3s';

do $garde$
begin
  if exists (select 1 from public.carburant_index_valeurs where produit = 'GNR' or pompe = 5) then
    raise exception 'RETOUR REFUSE : des lignes GNR ou de pompe 5 existent dans carburant_index_valeurs. Aucune donnee n''est supprimee par ce retour.';
  end if;
end
$garde$;

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_gnr_sans_troncature_check;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe5_gnr_check;

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_valeur_decenium_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_valeur_decenium_check check (valeur_decenium ~ '^[0-9]{6}$');

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_produit_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_produit_check check (produit = any (array['GO','SP']));

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe_check;
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_pompe_check check (pompe >= 1 and pompe <= 4);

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
  if p_nouvelle_valeur_decenium !~ '^[0-9]{6}$' then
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

commit;
