-- MULTISITE lot E (23/12/2026) : l'enseigne d'une station, qui pilote sa bannière.
-- Décisions du gérant du 22/12 (Guardian 7946386043 et 7965897906) : la bannière est liée à l'enseigne de la station,
-- plus à une liste de sites dans le code ; l'enseigne se règle dans Paramètres station par un manager ou un gérant.
--
-- Avant : nexus-banniere-station.js n'affichait la bannière que pour une liste fermée de sites (le site pilote).
-- Après : station_config.enseigne (liste fermée, nullable). Une station sans enseigne n'affiche aucun bandeau.
--
-- Objets : une colonne nullable sans défaut, une contrainte CHECK, la reprise du site pilote. Aucun GRANT, aucun
-- REVOKE, aucune POLICY, aucune fonction, aucun déclencheur : les politiques d'écriture existantes de station_config
-- (manager ou gérant du site) couvrent le réglage.
-- Liste fermée : « vito », la même que ENSEIGNES dans nexus-banniere-station.js (épreuve de concordance). Ajouter une
-- enseigne = une photo, une entrée du code, et une migration qui remplace ce CHECK.
-- Reprise : le site pilote reçoit « vito » seulement s'il n'a pas encore d'enseigne : aucun changement visible. La ligne
-- de station_config n'est jamais créée ici ; sur une base sans ce site (Test), la reprise ne touche aucune ligne.
-- Idempotente : add column if not exists, contrainte posée seulement si absente, reprise limitée aux lignes encore nulles.
-- Ordre : la migration d'abord, le code ensuite. Le code lit station_config.enseigne ; avec l'ancien code la colonne est
-- ignorée. Le code ne doit PAS être mis en ligne avant la colonne : la lecture échouerait et aucune bannière ne s'afficherait.
-- Retour arrière : supabase/retours/20261223090000_retour_multisite_e_enseigne.sql

alter table public.station_config add column if not exists enseigne text null;

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'station_config_enseigne_check'
                    and conrelid = 'public.station_config'::regclass) then
    alter table public.station_config
      add constraint station_config_enseigne_check check (enseigne is null or enseigne in ('vito'));
  end if;
end
$$;

comment on column public.station_config.enseigne is 'Enseigne de la station (liste fermée, la même que ENSEIGNES dans nexus-banniere-station.js). null = aucune enseigne : aucun bandeau. Réglée dans NEXUS-Parametres-Station-v1.html par un manager ou un gérant.';

-- Reprise du site pilote : son enseigne actuelle, seulement s'il n'en a pas encore. Un UPDATE sans ligne cible ne dit rien :
-- la preuve est la relecture de la colonne.
update public.station_config
   set enseigne = 'vito'
 where site = 'vito-sainte-marie'
   and enseigne is null;
