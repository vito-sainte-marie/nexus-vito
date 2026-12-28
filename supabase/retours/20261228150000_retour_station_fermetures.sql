-- Retour de COMMANDE-CARBURANT-PONTS (20261228150000_station_fermetures.sql) : supprime les deux fonctions puis la table.
-- ATTENTION : c'est destructif pour les fermetures saisies. Le retour REFUSE de s'executer si la table contient au moins une ligne :
-- l'exporter ou la vider d'abord, en connaissance de cause. Aucune autre table, fonction ni donnee n'est touchee.
-- Le code lit la table avec repli silencieux : apres le retour, la page affiche « aucune fermeture » et ne casse pas.
begin;
set local lock_timeout = '3s';

do $garde$
begin
  if to_regclass('public.station_fermetures') is not null and exists (select 1 from public.station_fermetures) then
    raise exception 'retour_refuse : station_fermetures contient des lignes, les exporter ou les vider d''abord' using errcode = 'P0001';
  end if;
end $garde$;

drop function if exists public.carburant_fermeture_poser(date, date, text, text);
drop function if exists public.carburant_fermeture_annuler(uuid, text);
drop table if exists public.station_fermetures;

commit;
