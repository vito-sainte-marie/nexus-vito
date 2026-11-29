-- Retour arrière d'IMPORT-CADENCE (réglages perdus, aucune autre donnée touchée).
drop function if exists public.import_cadence_etat();
drop function if exists public.import_rappel_regler(int, int, text);
alter table public.sites
  drop constraint if exists sites_import_rappel_jour_check,
  drop constraint if exists sites_import_rappel_heure_check,
  drop constraint if exists sites_import_rappel_exports_check,
  drop column if exists import_rappel_jour,
  drop column if exists import_rappel_heure,
  drop column if exists import_rappel_exports;
