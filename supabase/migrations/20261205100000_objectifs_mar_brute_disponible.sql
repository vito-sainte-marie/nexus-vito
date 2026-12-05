-- Brief v4 lot E, suite (GO du gérant 05/12/2026 08:51, relayé par Guardian 7438273643) :
-- la marge brute (MAR-BRUTE) passe de « à fiabiliser » à « disponible ».
-- Conséquence directe : valider_objectif n'exige plus d'arbitrage consigné pour cet indicateur (la règle ne vise que classe = 'a_fiabiliser').
-- Aucune autre ligne du catalogue ne change ; aucun objectif existant n'est touché ; aucun droit modifié. Idempotente.
-- Le réalisé s'affiche sur la page Objectifs depuis le résultat officiel @station (même voix que la carte Marge), sans recalcul.
-- Retour arrière : supabase/retours/20261205100000_retour_objectifs_mar_brute_disponible.sql
-- Test d'abord ; Production après fusion, sur GO distinct du gérant.

update public.objectif_catalogue
   set classe = 'disponible'
 where indicateur_id = 'MAR-BRUTE'
   and classe = 'a_fiabiliser';
