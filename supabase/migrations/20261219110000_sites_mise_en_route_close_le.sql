-- MULTISITE-C1 (18/12/2026) : clôture persistante de la mise en route d'une station.
-- Décision du gérant relayée par Guardian 7846635630, point 2.
--
-- Avant : rien ne dit qu'une station a fini sa mise en route. L'écran « Mise en route » reste
-- ouvrable pour toujours, y compris pour le site pilote, ouvert depuis longtemps.
-- Après : une colonne sites.mise_en_route_close_le. null = mise en route en cours, l'écran est
-- ouvrable. Une date = mise en route close à cette date, l'écran n'est plus ouvrable.
-- Le créateur la pose depuis l'écran (« Clore la mise en route », actif seulement si prete est
-- vrai) avec la politique d'écriture EXISTANTE createur_update_sites. La réouverture est hors
-- écran : le créateur remet la colonne à null, sur GO du gérant.
--
-- Additive : une colonne nulle, sans défaut, et un UPDATE d'une ligne. Aucun GRANT, aucun REVOKE,
-- aucune POLICY, aucune fonction, aucun trigger, aucune donnée supprimée.
-- mise_en_route_etat (20261219100000) ne change pas et ne lit pas cette colonne.
-- Idempotente : add column if not exists, et la reprise du site pilote ne s'applique que si sa
-- date de clôture est encore nulle : une seconde exécution ne déplace pas la date.
-- Ordre : la migration d'abord, le code ensuite. L'ancien code ignore cette colonne.
-- Retour arrière : alter table public.sites drop column if exists mise_en_route_close_le;

alter table public.sites add column if not exists mise_en_route_close_le timestamptz null;

comment on column public.sites.mise_en_route_close_le is 'Date de clôture de la mise en route de la station. null = mise en route en cours : l''écran Mise en route est ouvrable. Posée par le créateur depuis l''écran quand la station est prête ; remise à null par le créateur, hors écran, sur GO du gérant.';

-- Reprise du site pilote : clos à la date de la migration, seulement s'il n'a encore aucune date.
-- Un UPDATE sans ligne cible ne dit rien : la preuve est la relecture de la colonne.
update public.sites
   set mise_en_route_close_le = now()
 where site_id = 'vito-sainte-marie'
   and mise_en_route_close_le is null;
