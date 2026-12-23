-- Retour de DATES-COURTES-RAPPROCHEMENTS (20261223180000_dates_courtes_rapprochements.sql) : supprime les trois fonctions puis la table.
-- ATTENTION : c'est destructif pour les propositions. Le retour REFUSE de s'executer si la table contient au moins une ligne : l'exporter ou la vider
-- d'abord, en connaissance de cause. Aucune autre table, fonction ni donnee n'est touchee ; les rattachements deja confirmes
-- (dates_courtes_correspondances) restent, ils appartiennent a Dates courtes.
begin;
set local lock_timeout = '3s';

do $garde$
begin
  if to_regclass('public.dates_courtes_rapprochements') is not null and exists (select 1 from public.dates_courtes_rapprochements) then
    raise exception 'retour_refuse : dates_courtes_rapprochements contient des lignes, les exporter ou les vider d''abord' using errcode = 'P0001';
  end if;
end $garde$;

drop function if exists public.dates_courtes_proposer_rapprochement(text, text, text, integer);
drop function if exists public.dates_courtes_confirmer_rapprochement(uuid);
drop function if exists public.dates_courtes_refuser_rapprochement(uuid, text);
drop table if exists public.dates_courtes_rapprochements;

commit;
