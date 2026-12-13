# Procédure d'application en Production : PULSE-03b, `preferences_utilisateur`

Migration : `supabase/migrations/20261213150000_pulse_preferences_utilisateur.sql`. Appliquée sur **Test** le 13/12/2026 par CC (épreuve RLS et mutant verts). **Production : un GO distinct du gérant pour Pulse, appliquée par Guardian après ses contrôles.** Le code qui lit la table (PR de PULSE-03b) n'est fusionné qu'après cette application.

## Nature
Crée une table neuve, vide, sans lien avec les tables existantes (clé étrangère vers `auth.users` seulement). Aucune donnée existante lue ni modifiée. Le code tolère l'absence de la table (message « Vos favoris sont indisponibles », bouton Réessayer, le reste de Pulse fonctionne) : l'ordre n'est donc pas bloquant, mais Guardian veut la migration d'abord.

## Avant d'appliquer (lecture seule)
1. `select to_regclass('public.preferences_utilisateur');` doit répondre `null`.
2. Estampille attendue absente de `supabase_migrations.schema_migrations`.

## Application
Le fichier tel quel (empreinte Git du fichier : voir `qualification-ordre-migration-code.json`), sans retouche.

## Contrôles après application
1. Droits : `authenticated` = SELECT, INSERT, UPDATE, DELETE ; `anon` et `public` : aucun ; pas de TRUNCATE, REFERENCES ni TRIGGER pour `authenticated` (`information_schema.role_table_grants` et `pg_class.relacl`). Attendu : `{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=arwd/postgres}`.
2. RLS activée, quatre politiques propriétaire (`pg_policies`).
3. Épreuve `supabase/epreuves/pulse_preferences_utilisateur_rls.sql` : le bloc s'annule lui-même, le message attendu est dans son en-tête. Elle lit deux identifiants de `auth.users` sans afficher de donnée personnelle et n'écrit rien de durable.

## Retour arrière
`drop table public.preferences_utilisateur;` (table vide ou contenant seulement des favoris personnels, perte sans conséquence métier).
