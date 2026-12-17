# Procédure d'application en Production : MULTISITE a7, rattrapage de `employees_public`

Migration : `supabase/migrations/20261217110000_multisite_a7_rattrapage_employees_public.sql` (PR #657). Appliquée sur **Test** le 17/12/2026 par Guardian, par `execute_sql`, fichier tel quel ; rien n'est enregistré dans `schema_migrations` (mesures : commentaire 7814698167). **Production : un GO distinct du gérant, appliquée par Guardian après ses contrôles.**

## Nature
Rattrapage : le dépôt rejoint un état déjà porté par la base. Deux instructions, rien d'autre :
- `alter view public.employees_public set (security_invoker = true)` ;
- `revoke select on public.employees_public from anon`.

La migration ne crée, ne modifie et ne supprime aucun objet (la garde d'ordre y trouve 0 objet) : elle est qualifiée `atomique_ou_procedure_speciale`, avec cette procédure, et non par un état qui passerait à vide.

## Ordre vis-à-vis du code
Aucun. Aucun code du candidat ne lit `employees_public`.

## Avant d'appliquer (lecture seule)
1. Estampille `20261217110000` absente de `supabase_migrations.schema_migrations`.
2. Lire `pg_class.reloptions` de `employees_public` et les droits de `anon` sur la vue. Si `security_invoker=true` est déjà là et `anon` n'a pas SELECT, la migration est sans effet : c'est prévu.

## Application
Le fichier tel quel (empreinte Git du fichier : voir `qualification-ordre-migration-code.json`), sans retouche. Rejouable.

## Contrôles après application
Les mêmes que sur Test : `employees_public` porte `security_invoker=true`, `anon` n'a pas SELECT.

## Retour arrière
Sans objet en pratique : la migration écrit l'état déjà attendu. Si le gérant le demandait : `alter view public.employees_public reset (security_invoker);` et `grant select on public.employees_public to anon;`.
