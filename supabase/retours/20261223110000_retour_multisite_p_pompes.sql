-- Retour de MULTISITE lot P (20261223110000_multisite_p_pompes.sql).
-- Rétablit les cinq contraintes de disposition de 20261220120000 et le corps de carburant_index_corriger_valeur de cette migration,
-- retire la clé étrangère, la colonne générée chiffres_decenium, la table station_pompes et station_config.decenium_lignes.
--
-- PRUDENT, jamais destructif pour une donnée de relevé : le retour REFUSE de s'exécuter (et laisse tout en place) si
--   - une station a une configuration de pompes et AUCUN relevé (un second site : sa configuration serait perdue) ;
--   - un relevé existant ne tient pas dans l'ancien schéma (pompe supérieure à 5, produit autre que GO, SP, GNR, pompe 5 sans GNR ou GNR hors pompe 5,
--     longueur Decenium autre que 6 (GO, SP) ou 7 (GNR)).
-- Un relevé déjà enregistré est une trace de fin de quart : il ne se supprime ni ne se transforme ici. À n'exécuter que sur décision du gérant,
-- après export de station_pompes (select * from public.station_pompes) et retrait du code du lot P (la page lit la configuration).

begin;
set local lock_timeout = '3s';

do $garde$
begin
  if exists (select 1 from public.station_pompes p where not exists (select 1 from public.carburant_index_valeurs v where v.site = p.site)) then
    raise exception 'RETOUR REFUSE : une station a une configuration de pompes sans relevé (sa configuration serait perdue). Exportez-la et décidez par écrit.';
  end if;
  if exists (select 1 from public.carburant_index_valeurs v
              where v.pompe > 5 or v.produit not in ('GO', 'SP', 'GNR') or (v.pompe = 5) <> (v.produit = 'GNR')
                 or (v.produit = 'GNR' and length(v.valeur_decenium) <> 7) or (v.produit <> 'GNR' and length(v.valeur_decenium) <> 6)) then
    raise exception 'RETOUR REFUSE : des relevés ne tiennent pas dans l''ancien schéma. Aucune donnée n''est supprimée par ce retour.';
  end if;
end
$garde$;

alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_pompe_config_fk;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_sans_troncature_check;
alter table public.carburant_index_valeurs drop constraint if exists carburant_index_valeurs_valeur_decenium_check;

alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_pompe_check check (pompe >= 1 and pompe <= 5);
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_pompe5_gnr_check check ((pompe = 5) = (produit = 'GNR'));
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_valeur_decenium_check
  check ((produit = 'GNR' and valeur_decenium ~ '^[0-9]{7}$') or (produit in ('GO','SP') and valeur_decenium ~ '^[0-9]{6}$'));
alter table public.carburant_index_valeurs
  add constraint carburant_index_valeurs_gnr_sans_troncature_check check (produit <> 'GNR' or valeur_decenium = valeur_sept_chiffres);

alter table public.carburant_index_valeurs drop column if exists chiffres_decenium;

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
  if p_nouvelle_valeur_decenium !~ (case when (select v0.produit from carburant_index_valeurs v0 where v0.id = p_valeur_id) = 'GNR' then '^[0-9]{7}$' else '^[0-9]{6}$' end) then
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

drop trigger if exists station_pompes_coherence on public.station_pompes;
drop function if exists public.station_pompes_coherence();
drop table if exists public.station_pompes;
alter table public.station_config drop constraint if exists station_config_decenium_lignes_check;
alter table public.station_config drop column if exists decenium_lignes;

commit;
