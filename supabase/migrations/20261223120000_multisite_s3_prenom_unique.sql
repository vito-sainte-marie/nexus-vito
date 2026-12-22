-- MULTISITE lot S3 (23/12/2026) : un prénom de connexion ne peut exister qu'une fois, garanti par la base.
-- Décision du gérant du 22/12 : l'écran de connexion ne demande que le prénom ; deux comptes au même prénom
-- le rendent ambigu. Jusqu'ici la règle n'était tenue que par la procédure de création (contrôle en lecture seule).
--
-- Objet : un seul index unique partiel sur public.employees, sur l'expression lower(btrim(nom)), limité aux lignes
-- que lit nexus_identifiant_de_connexion : (actif = true or compte_test = true). La condition est recopiée à
-- l'identique de cette fonction (migration 20261126090000), et l'expression aussi : c'est ce qui rend la règle
-- de la base égale à celle de la connexion. Pas d'unaccent (extension absente du dépôt, et sa fonction n'est pas
-- IMMUTABLE : un index sur elle est refusé, 42P17). Conséquence : « Élodie » et « Elodie » restent deux prénoms pour
-- la base, comme pour la connexion ; le contrôle de la procédure (outils/controle-prenom-unique.sql), plus strict,
-- continue de les refuser à la création.
-- Un compte inactif qui n'est pas un compte de test ne compte pas : son prénom peut être repris.
--
-- Garde : si un doublon existe déjà, la migration s'arrête avant de poser l'index, avec le nombre de prénoms en
-- double (aucun nom dans le message). Production : aucun doublon constaté en lecture seule par Guardian.
-- Verrou : CREATE UNIQUE INDEX prend un verrou SHARE sur employees pendant la construction (les lectures passent,
-- les écritures attendent). La table est petite : quelques dizaines de lignes, construction immédiate.
-- lock_timeout à 3 s : si une écriture longue tient la table, la migration échoue sans rien changer, et se rejoue.
-- CONCURRENTLY est impossible dans une migration transactionnelle ; inutile ici vu la taille.
-- Idempotente : create unique index if not exists.
-- Ordre : la migration d'abord, le code ensuite (le code et la procédure ne font que traduire l'erreur 23505).
-- Retour arrière : supabase/retours/20261223120000_retour_multisite_s3_prenom_unique.sql

set local lock_timeout = '3s';

do $$
declare v_doublons int;
begin
  select count(*) into v_doublons from (
    select 1 from public.employees e
    where e.actif = true or e.compte_test = true
    group by lower(btrim(e.nom))
    having count(*) > 1
  ) d;
  if v_doublons > 0 then
    raise exception 'multisite S3 : % prénom(s) en double parmi les comptes actifs ou de test ; à régler avant la migration', v_doublons;
  end if;
end
$$;

create unique index if not exists employees_prenom_connexion_unique
  on public.employees (lower(btrim(nom)))
  where actif = true or compte_test = true;

comment on index public.employees_prenom_connexion_unique is
  'Un prénom de connexion une seule fois sur NEXUS. Même condition et même expression que nexus_identifiant_de_connexion.';
