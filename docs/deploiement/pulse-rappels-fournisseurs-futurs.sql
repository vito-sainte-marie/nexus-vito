-- PULSE-04 (c) : dates futures du calendrier fournisseurs, versées dans la table `rappels`.
--
-- Pourquoi : Pulse ne lit plus que la table `rappels` (ni le calendrier codé en dur de la page, ni le localStorage).
-- Le calendrier codé en dur n'est retiré du code qu'APRÈS l'exécution de ce script sur Test puis en Production,
-- sur GO du gérant, par Guardian. Ce script n'est PAS une migration : il écrit des données, une fois.
--
-- Garanties :
--   * seules les dates strictement futures à l'exécution sont insérées (aucun rappel déjà en retard n'est créé) ;
--   * chaque date une seule fois : le script est idempotent (relancé, il n'insère rien de plus) ;
--   * aucun montant, aucun nom de personne : un libellé de passation de commande et une date ;
--   * `cree_par` reste vide (aucun employé n'est désigné comme auteur) ;
--   * rien n'est écrit si la station n'existe pas.
--
-- Station : remplacer la valeur de `site_id` ci-dessous si la station n'est pas celle de Sainte-Marie.
-- Contrôle avant : select count(*) from public.rappels where site = (select site_id from cible) and texte = (select texte from cible);
-- Retour arrière : delete from public.rappels where site = '<site>' and texte = '<texte>' and cree_par is null and fait = false;

with cible as (
  select 'vito-sainte-marie'::text as site_id,
         'Passation de commande fournisseurs'::text as texte
),
dates(date_echeance) as (
  values (date '2026-12-25'), (date '2027-01-08'), (date '2027-01-22'), (date '2027-02-05')
)
insert into public.rappels (site, texte, date_echeance)
select c.site_id, c.texte, d.date_echeance
from cible c
join public.sites s on s.site_id = c.site_id
cross join dates d
where d.date_echeance > current_date
  and not exists (
    select 1 from public.rappels r
    where r.site = c.site_id and r.texte = c.texte and r.date_echeance = d.date_echeance
  );
