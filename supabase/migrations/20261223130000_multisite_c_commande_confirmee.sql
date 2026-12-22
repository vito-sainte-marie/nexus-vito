-- MULTISITE lot C, point 2 : reprise de donnees du site pilote (aucune structure).
--
-- La commande carburant ne recommande plus rien tant que carburant_commande_config ne porte pas la cle `confirmee_le`
-- (posee par Parametres station > Commande carburant, ou par cette reprise). Le site pilote a des reglages choisis, pas un
-- defaut de colonne : cette reprise les marque confirmes, pour que sa commande ne s'arrete pas quand le code arrive.
--
-- ORDRE : cette migration passe AVANT le code du lot C. Le code d'avant ignore la cle (rien ne change pour le pilote) ;
-- le code du lot C sans la cle arrete la commande du pilote.
--
-- Aucune colonne, aucun grant, aucune politique, aucune fonction. Idempotente : la cle n'est posee que si elle est absente,
-- les autres cles de la configuration sont conservees. La date est celle de l'application (now(), en UTC) : une date fixe
-- affirmerait une confirmation datee d'un jour ou personne ne l'a faite. Un UPDATE sans ligne cible ne dit rien : la preuve
-- est la relecture de la cle sur le site pilote.
update public.station_config
   set carburant_commande_config = carburant_commande_config
       || jsonb_build_object('confirmee_le', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
 where site = 'vito-sainte-marie'
   and not (carburant_commande_config ? 'confirmee_le');
