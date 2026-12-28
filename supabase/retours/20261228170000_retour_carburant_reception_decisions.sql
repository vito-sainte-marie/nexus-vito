-- Retour de RECEPTION-ECART-DECISION (20261228170000_carburant_reception_decisions.sql) : supprime les trois fonctions puis la table.
-- ATTENTION : c'est destructif pour les decisions saisies. Le retour REFUSE de s'executer si la table contient au moins une ligne :
-- l'exporter ou la vider d'abord, en connaissance de cause. Aucune autre table, fonction ni donnee n'est touchee (le constat des lignes de reception
-- n'a jamais ete modifie). Le code lit la table avec repli silencieux : apres le retour, les pages retrouvent le comportement actuel.
begin;
set local lock_timeout = '3s';

do $garde$
begin
  if to_regclass('public.carburant_reception_decisions') is not null and exists (select 1 from public.carburant_reception_decisions) then
    raise exception 'retour_refuse : carburant_reception_decisions contient des lignes, les exporter ou les vider d''abord' using errcode = 'P0001';
  end if;
end $garde$;

drop function if exists public.reception_decider_ecart(uuid, text, text, text, text);
drop function if exists public.reception_annuler_decision(uuid, text, text);
drop function if exists public.reception_decisions_lire(uuid[]);
drop table if exists public.carburant_reception_decisions;

commit;
