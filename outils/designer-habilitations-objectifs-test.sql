-- Habilitation des objectifs de station sur NEXUS TEST (décision du gérant, 04/12/2026) : par critère de rôle,
-- sur la station de recette seulement ; aucun identifiant écrit ici.
--   gérant : valider (gérant principal ; implique proposer et lire) ; manager : lire seulement ;
--   caissier, pompiste, vacataire : rien. Le « gérant de station » (droit proposer) se désigne par compte,
--   avec la RPC accorder_droit_objectif depuis l'écran réservé au gérant principal, jamais par ce script.
-- TEST UNIQUEMENT. Idempotent : une ligne déjà présente (ou révoquée volontairement) n'est ni écrasée ni ressuscitée.
-- accorde_par reste NUL : marque « posé par script », comme R2b.
insert into public.objectif_habilitation (site, employe_id, droit, accorde_par)
select e.site_id, e.id, case e.role when 'gerant' then 'valider' else 'lire' end, null
from public.employees e
where e.site_id = 'nexus-station-test' and e.actif = true and e.role in ('gerant', 'manager')
on conflict (site, employe_id, droit) do nothing;
