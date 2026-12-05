-- Retour arriere de 20261205140000 : retrait de la colonne station_config.jours_fermes.
-- L'ecran Objectifs retombe sur le calendrier complet (la lecture d'une colonne absente est toleree).
alter table public.station_config drop constraint if exists station_config_jours_fermes_check;
alter table public.station_config drop column if exists jours_fermes;
