-- Contrôle préalable à la création d'un compte employé : prénom unique sur tout NEXUS.
-- Règle du gérant (GO Test, Guardian 7812341008) : un prénom ne peut exister qu'une fois
-- parmi les employés actifs de TOUS les sites. La comparaison ignore la casse, les accents,
-- les espaces de bord et les espaces répétés.
--
-- LECTURE SEULE : transaction en lecture seule, annulée à la fin. Aucune écriture.
-- Usage (rôle postgres ou service_role, sur la base visée) :
--   psql "$URL" -v prenom='<PRENOM>' -f outils/controle-prenom-unique.sql
-- Résultat : une ligne `verdict`.
--   OK      : le prénom est libre, la création peut continuer.
--   REFUS   : « ce prénom existe déjà, ajoutez une initiale ». Les comptes en conflit
--             sont listés au-dessus (id, nom, site, actif, compte_test).
--
-- Population comparée : `actif = true` OU `compte_test = true`. C'est la population que
-- la connexion lit pour résoudre un prénom (nexus_connexion.resoudre). Un compte de test
-- inactif qui porterait le même prénom rendrait donc la connexion ambiguë.
-- Aucun filtre de site : la règle porte sur tout NEXUS.
--
-- La normalisation ci-dessous est la référence. Elle est recopiée à l'identique dans
-- outils/recette/gerant_test/gerant_test_creer.sql et dans outils/controle-prenom-unique.js
-- (même table d'accents). L'épreuve test_prenom_unique_creation_compte_20261217.js vérifie
-- que les trois copies concordent.
-- Le futur écran de création de comptes devra appeler le même contrôle.

begin transaction read only;

-- Les comptes en conflit, s'il y en a.
select e.id, e.nom, e.site_id, e.actif, e.compte_test
from public.employees e
where (e.actif = true or e.compte_test = true)
  and lower(regexp_replace(btrim(translate(e.nom, 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g'))
    = lower(regexp_replace(btrim(translate(:'prenom', 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g'))
order by e.site_id, e.nom;

-- Le verdict.
select case
  when btrim(coalesce(:'prenom', '')) = '' then 'REFUS : prénom vide'
  when exists (
    select 1 from public.employees e
    where (e.actif = true or e.compte_test = true)
      and lower(regexp_replace(btrim(translate(e.nom, 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g'))
        = lower(regexp_replace(btrim(translate(:'prenom', 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g'))
  ) then 'REFUS : ce prénom existe déjà, ajoutez une initiale'
  else 'OK'
end as verdict;

rollback;
