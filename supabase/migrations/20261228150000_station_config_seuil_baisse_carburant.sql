-- CARBURANT-JOURS-EN-BAISSE (GO du gerant par Guardian, commentaires 8158942594 et 8159288522, arbitrage A4 de la fiche) :
-- seuil de baisse d'un jour de ventes de carburant, reglable par station.
-- station_config.seuil_baisse_carburant_pct = pourcentage sous l'habituel du meme jour de semaine a partir duquel la carte
-- « Jours en baisse » de NEXUS-Carburants-Pilotage-v1.html signale un jour. NULL = valeur par defaut du code (20 %).
-- Une colonne nullable, additive : aucune valeur n'est ecrite ici, aucune ligne n'est modifiee.
-- Plage 5 a 60 : en dessous, le bruit ordinaire d'un jour declencherait la carte ; au dessus, plus aucune baisse reelle n'apparaitrait.
-- Aucune fonction dans le CHECK (un CHECK exige EXECUTE de l'ecrivain) : une comparaison de nombres seulement.
-- Droits : ceux de la table station_config, inchanges. Aucun GRANT, aucun REVOKE, aucune politique, aucune fonction, aucun SECURITY DEFINER.
-- Ordre vis-a-vis du code : le code fonctionne AVANT cette migration (lecture du seuil dans une requete separee ; colonne absente = 20 %),
-- l'enregistrement du seuil depuis Parametres Station echoue proprement tant que la colonne n'existe pas.
-- Retour arriere : supabase/retours/20261228150000_retour_station_config_seuil_baisse_carburant.sql
-- Test d'abord ; Production apres fusion, sur GO distinct du gerant.

alter table public.station_config add column if not exists seuil_baisse_carburant_pct numeric(4,1);

alter table public.station_config drop constraint if exists station_config_seuil_baisse_carburant_pct_check;
alter table public.station_config add constraint station_config_seuil_baisse_carburant_pct_check
  check (seuil_baisse_carburant_pct is null or (seuil_baisse_carburant_pct >= 5 and seuil_baisse_carburant_pct <= 60));

comment on column public.station_config.seuil_baisse_carburant_pct is 'Seuil de baisse d''un jour de ventes de carburant, en pourcentage sous l''habituel du meme jour de semaine (5 a 60) ; null = defaut du code (20). Lu par la carte « Jours en baisse » de NEXUS-Carburants-Pilotage-v1.html ; reglable depuis NEXUS-Parametres-Station-v1.html.';
