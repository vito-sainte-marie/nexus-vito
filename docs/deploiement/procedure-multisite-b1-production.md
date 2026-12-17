# MULTISITE-B1 : procédure d'application de 20261218100000

Migration : `supabase/migrations/20261218100000_station_config_localisation_insite360.sql` (trois colonnes de `station_config`). Retour arrière : `docs/deploiement/retour-arriere-station-config-localisation-insite360-20261218.sql`.

Aucune valeur de site n'est écrite dans ce document : la migration reprend les valeurs actuelles du site pilote, et la preuve se fait par empreintes.

## Ordre
1. Migration d'abord, sur Test puis en Production sur un GO distinct du gérant. Elle est additive : l'ancien code ignore les colonnes, le site pilote ne voit aucune différence.
2. Code ensuite. Il lit les trois colonnes dans une requête séparée : si la migration manque, la carte « Coordonnées et lien Insite360 » dit « Lecture impossible » et rien d'autre ne casse. Il n'y a aucun repli : après la migration, plus aucune constante.
3. Fusion seulement après le contrôle de la ligne `horaires` du site pilote demandé au gérant (point 3 de la fiche, Guardian 7821500029) : la suppression de la constante d'horaires par défaut est sans effet pour le site pilote si cette ligne est complète.

## Avant d'écrire (relecture de la base, jamais l'estampille du registre)
- Catalogue : `select column_name from information_schema.columns where table_schema='public' and table_name='station_config' and column_name in ('latitude','longitude','lien_insite360');` doit rendre zéro ligne. S'il en rend, ne pas appliquer : une colonne déjà présente avec une autre définition passe en silence sous `if not exists`.
- La ligne `station_config` du site pilote existe (`select count(*) ... where site = '<identifiant du site pilote>'` rend 1). Sinon l'UPDATE de reprise ne cible rien et ne dit rien.

## Preuves après application
1. Les trois colonnes existent avec les types `numeric(9,6)`, `numeric(9,6)`, `text` ; les quatre contraintes existent (`pg_constraint`, `conrelid = 'public.station_config'::regclass`).
2. Reprise : sur la ligne du site pilote, `sha256` de chaque valeur lue égal à l'empreinte donnée dans le corps de la PR (comparaison d'empreintes, pas de valeur recopiée).
3. Contraintes, en transaction annulée (`begin; ... rollback;`) : latitude 90,000001 refusée ; longitude -180,000001 refusée ; latitude sans longitude refusée ; lien en `http://`, en `javascript:` ou avec une espace refusé.
4. Aucun privilège nouveau : `has_table_privilege` et les politiques de `station_config` sont identiques avant et après (la migration n'émet ni GRANT, ni REVOKE, ni POLICY).
5. Sur un second site de Test sans ligne `station_config` : l'écran Paramètres Station enregistre les trois colonnes par `upsert` sur `site` (la colonne `horaires` est nullable depuis `20261003120000`).
