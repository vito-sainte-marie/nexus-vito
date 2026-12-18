-- Retour arrière de 20261218100000_station_config_localisation_insite360 (MULTISITE-B1).
-- Retire les trois colonnes et leurs quatre contraintes. Les coordonnées et les liens saisis pour
-- d'autres sites sont perdus avec elles : exporter d'abord (select site, latitude, longitude,
-- lien_insite360 from public.station_config where latitude is not null or lien_insite360 is not null).
-- Le code livré avec la migration lit ces colonnes : le retour arrière se fait APRÈS le retrait du code,
-- sinon Tempo (météo) et Carburants (lien Insite360) affichent « lecture impossible » pour tous les sites.
alter table public.station_config drop constraint if exists station_config_lien_insite360_check;
alter table public.station_config drop constraint if exists station_config_coordonnees_paire_check;
alter table public.station_config drop constraint if exists station_config_longitude_check;
alter table public.station_config drop constraint if exists station_config_latitude_check;
alter table public.station_config drop column if exists lien_insite360;
alter table public.station_config drop column if exists longitude;
alter table public.station_config drop column if exists latitude;
