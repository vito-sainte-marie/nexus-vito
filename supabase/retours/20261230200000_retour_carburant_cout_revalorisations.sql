-- Retour du LOT D (20261230200000_carburant_cout_revalorisations.sql) : supprime les declencheurs, les fonctions, la table de trace, la contrainte et les quatre colonnes du point zero.
-- ATTENTION : destructif. Le retour REFUSE de s'executer si la trace contient une ligne OU si une valeur initiale est posee sur le point zero : la trace est la seule memoire des
-- valeurs d'avant. Les couts DEJA revalorises sur les lignes de reception ne sont PAS defaits par ce retour : les defaire passe par le mode --retour du script (rejoue la trace a l'envers)
-- AVANT de supprimer la table. Aucun tarif n'est supprime (les lignes de tarif poseraient une nouvelle ligne de retour, jamais une suppression).
begin;
set local lock_timeout = '3s';

do $garde$
begin
  if to_regclass('public.carburant_cout_revalorisations') is not null and exists (select 1 from public.carburant_cout_revalorisations) then
    raise exception 'retour_refuse : carburant_cout_revalorisations contient des lignes, defaire les lots avec le script (--retour) puis exporter la trace' using errcode = 'P0001';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'carburant_stock_reference_lignes' and column_name = 'cout_initial_par_litre')
     and exists (select 1 from public.carburant_stock_reference_lignes where cout_initial_par_litre is not null) then
    raise exception 'retour_refuse : une valeur initiale est posee sur le point zero, la retirer d''abord (script, --retour)' using errcode = 'P0001';
  end if;
end $garde$;

drop trigger if exists carburant_cout_revalorisation_ligne on public.carburant_reception_visite_lignes;
drop trigger if exists carburant_cout_revalorisation_tarif on public.carburant_tarifs_achat;
drop trigger if exists carburant_cout_revalorisation_stock_maj on public.carburant_stock_reference_lignes;
drop trigger if exists carburant_cout_revalorisation_stock_ins on public.carburant_stock_reference_lignes;
drop function if exists public.carburant_revaloriser_ligne(text, uuid, numeric, uuid, text, text, text, text, text, text);
drop function if exists public.carburant_poser_tarif_lot(text, text, date, numeric, numeric, text, text, text, text, text, text);
drop function if exists public.carburant_poser_stock_initial(text, uuid, numeric, numeric, date, text, text, text, text, text);
drop function if exists public.carburant_cout_revalorisation_ligne();
drop function if exists public.carburant_cout_revalorisation_stock();
drop function if exists public.carburant_cout_revalorisation_tarif();
drop table if exists public.carburant_cout_revalorisations;
drop function if exists public.carburant_cout_revalorisations_immuable();
alter table public.carburant_stock_reference_lignes drop constraint if exists carburant_stock_reference_lignes_cout_initial_coherent;
alter table public.carburant_stock_reference_lignes
  drop column if exists cout_initial_par_litre,
  drop column if exists cout_initial_litres_confirmes,
  drop column if exists cout_initial_date,
  drop column if exists cout_initial_reference_piece;

commit;
