-- Retour de MULTISITE lot C, point 2 (20261223130000_multisite_c_commande_confirmee.sql).
-- Retire la cle `confirmee_le` de la configuration de commande du site pilote ; les autres cles ne bougent pas.
-- A jouer avec le code du lot C retire, ou apres lui : avec le code du lot en place, la cle absente arrete la commande du pilote
-- (« Reglages de commande a confirmer »). L'ancien code ne lit pas la cle.
update public.station_config
   set carburant_commande_config = carburant_commande_config - 'confirmee_le'
 where site = 'vito-sainte-marie'
   and carburant_commande_config ? 'confirmee_le';
