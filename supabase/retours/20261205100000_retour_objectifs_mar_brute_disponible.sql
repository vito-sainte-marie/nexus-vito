-- Retour arrière de 20261205100000 : MAR-BRUTE redevient « à fiabiliser » (arbitrage consigné exigé à la validation).
-- Les objectifs MAR-BRUTE déjà validés restent officiels : seule la règle de validation à venir change.
update public.objectif_catalogue
   set classe = 'a_fiabiliser'
 where indicateur_id = 'MAR-BRUTE'
   and classe = 'disponible';
