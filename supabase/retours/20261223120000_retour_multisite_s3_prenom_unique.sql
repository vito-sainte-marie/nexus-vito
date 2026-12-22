-- Retour de MULTISITE lot S3 (20261223120000_multisite_s3_prenom_unique.sql).
-- Retire l'index unique du prénom de connexion. Rien d'autre n'a été créé ni modifié : aucune donnée, aucune fonction.
-- Après le retour, la règle « un prénom une seule fois » n'est plus tenue que par la procédure de création
-- (outils/controle-prenom-unique.sql). La connexion reste correcte : un prénom en double donne un alias leurre.
begin;
set local lock_timeout = '3s';
drop index if exists public.employees_prenom_connexion_unique;
commit;
