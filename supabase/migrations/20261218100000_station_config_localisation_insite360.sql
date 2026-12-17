-- MULTISITE-B1 (17/12/2026) : coordonnées du site et lien Insite360 par site.
-- Fiche de conception : Guardian 7821500029 (feu vert), points 3 et 4 de MULTISITE-B1.
--
-- Avant : la latitude et la longitude de Tempo (météo) et le lien du tableau de bord Insite360
-- de Carburants-Pilotage étaient des constantes du code, celles du site pilote. Un second site
-- aurait lu la météo du site pilote et ouvert son tableau de bord.
-- Après : trois colonnes de station_config, une ligne par site, saisies dans Paramètres Station
-- par un manager ou un gérant avec les politiques d'écriture EXISTANTES de la table.
--
-- Additive : trois colonnes nulles, quatre contraintes sur des valeurs toutes nulles, un UPDATE
-- d'une ligne. Aucun GRANT, aucun REVOKE, aucune POLICY, aucune fonction, aucune donnée supprimée.
-- Idempotente : add column if not exists, drop constraint if exists puis add constraint, et la
-- reprise du site pilote ne s'applique que si ses trois valeurs sont encore nulles.
-- Ordre : la migration d'abord (le code lit ces colonnes dans une requête séparée et le dit si
-- elles manquent), le code ensuite. L'ancien code ignore ces colonnes : le site pilote ne voit
-- aucune différence entre les deux.
-- Retour arrière : docs/deploiement/retour-arriere-station-config-localisation-insite360-20261218.sql

alter table public.station_config add column if not exists latitude numeric(9,6);
alter table public.station_config add column if not exists longitude numeric(9,6);
alter table public.station_config add column if not exists lien_insite360 text;

alter table public.station_config drop constraint if exists station_config_latitude_check;
alter table public.station_config add constraint station_config_latitude_check
  check (latitude is null or latitude between -90 and 90);

alter table public.station_config drop constraint if exists station_config_longitude_check;
alter table public.station_config add constraint station_config_longitude_check
  check (longitude is null or longitude between -180 and 180);

alter table public.station_config drop constraint if exists station_config_coordonnees_paire_check;
alter table public.station_config add constraint station_config_coordonnees_paire_check
  check ((latitude is null) = (longitude is null));

alter table public.station_config drop constraint if exists station_config_lien_insite360_check;
alter table public.station_config add constraint station_config_lien_insite360_check
  check (lien_insite360 is null or (lien_insite360 ~* '^https://[^[:space:]]+$' and length(lien_insite360) <= 2048));

comment on column public.station_config.latitude is 'Latitude du site en degrés décimaux (-90 à 90). null = non renseignée : Tempo ne lit pas la météo. Saisie dans NEXUS-Parametres-Station-v1.html, toujours avec longitude.';
comment on column public.station_config.longitude is 'Longitude du site en degrés décimaux (-180 à 180). null = non renseignée. Saisie avec la latitude : les deux ou aucune.';
comment on column public.station_config.lien_insite360 is 'Lien https du tableau de bord Insite360 du site, ouvert depuis l''historique des points zéro de Carburants. null = pas de lien : le badge n''est pas cliquable. Ne jamais y mettre de jeton.';

-- Reprise du site pilote : exactement ses valeurs d'avant, seulement s'il n'en a encore aucune.
-- Un UPDATE sans ligne cible ne dit rien : la preuve est la relecture des trois colonnes.
update public.station_config
   set latitude = 14.7861,
       longitude = -60.9976,
       lien_insite360 = 'https://myfms.insite360.gilbarco.com/myFMS/InSite360-Dashboard/NewDashboard.jsp#/886755/886755/tankDetail'
 where site = 'vito-sainte-marie'
   and latitude is null and longitude is null and lien_insite360 is null;
