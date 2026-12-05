-- Valeur pilote des jours fermes d'une station : ouverte tous les jours sauf le 25 decembre et le 1er janvier.
-- A SOUMETTRE AU GERANT (GO distinct) avant toute execution en Production. Aucun identifiant dans le depot : tout passe par des variables.
-- Usage (psql) : psql -v site="'<identifiant du site>'" -v jours="'{12-25,01-01}'" -f outils/valeur-pilote-jours-fermes.sql
-- Lit d'abord l'etat actuel, n'ecrit que si la valeur differe, et releve ce qui a ete ecrit.
\set ON_ERROR_STOP on
select site, jours_fermes as avant from public.station_config where site = :site;
begin;
update public.station_config
   set jours_fermes = :jours::text[], updated_at = now()
 where site = :site
   and jours_fermes is distinct from :jours::text[];
select site, jours_fermes as apres from public.station_config where site = :site;
commit;
