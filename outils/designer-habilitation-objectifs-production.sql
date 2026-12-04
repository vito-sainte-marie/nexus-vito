-- Désignation d'UN compte pour les objectifs de station, PRODUCTION, sur GO séparé du gérant.
-- Aucun identifiant, nom ni courriel de compte réel n'est écrit dans le dépôt : le compte est passé à
-- l'exécution (variable psql), résolu par celui qui applique.
--   psql ... -v site=<station> -v compte=<uuid du compte> -v droit=valider -f outils/designer-habilitation-objectifs-production.sql
-- Sert à poser le PREMIER gérant principal (droit valider). Ensuite, les autres droits (proposer pour le
-- gérant de station, lire pour les managers) se posent par la RPC accorder_droit_objectif, depuis l'écran
-- réservé au détenteur du droit valider ; chaque octroi porte alors son auteur (accorde_par).
-- Garde : même critère de rôle que la RPC (manager, gerant, est_createur), compte actif de la station.
-- Une ligne déjà présente n'est pas écrasée. accorde_par nul = posé par script.
insert into public.objectif_habilitation (site, employe_id, droit, accorde_par)
select e.site_id, e.id, :'droit', null
from public.employees e
where e.id = :'compte'::uuid and e.site_id = :'site' and e.actif = true
  and (e.role in ('manager', 'gerant') or coalesce(e.est_createur, false))
  and :'droit' in ('lire', 'proposer', 'valider')
on conflict (site, employe_id, droit) do nothing;
