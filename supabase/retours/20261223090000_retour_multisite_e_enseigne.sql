-- Retour de MULTISITE lot E (20261223090000_multisite_e_enseigne.sql).
-- Retire la contrainte puis la colonne station_config.enseigne. La colonne ne porte que l'enseigne posée par la migration ou
-- par Paramètres station : rien d'autre à restaurer. À jouer avec le code du lot E retiré ou avant lui : le code du lot lit la
-- colonne (sans elle, la lecture échoue et plus aucune bannière ne s'affiche ; l'ancien code, lui, ne la lit pas).
begin;
set local lock_timeout = '3s';

alter table public.station_config drop constraint if exists station_config_enseigne_check;
alter table public.station_config drop column if exists enseigne;

commit;
