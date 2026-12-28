-- Retour arriere de 20261228150000 : retrait de la colonne station_config.seuil_baisse_carburant_pct.
-- La carte « Jours en baisse » retombe sur le defaut de 20 % (la lecture d'une colonne absente est toleree).
-- Les seuils deja enregistres sont perdus : a relever avant de jouer ce retour si une station en a regle un.
alter table public.station_config drop constraint if exists station_config_seuil_baisse_carburant_pct_check;
alter table public.station_config drop column if exists seuil_baisse_carburant_pct;
