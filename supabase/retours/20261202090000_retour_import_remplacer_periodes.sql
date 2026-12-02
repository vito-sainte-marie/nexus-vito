-- Retour de 20261202090000 (remplacement de périodes d'import).
-- Ne retire que les objets créés par cette migration. Les lignes de products déjà remplacées
-- ne sont pas restituées : le journal import_remplacements dit lesquelles, la restitution passe par un réimport.
drop function if exists public.import_remplacer_periodes(text, jsonb, uuid[], boolean, text, boolean);
drop trigger if exists import_remplacements_immuable on public.import_remplacements;
drop function if exists public.import_remplacements_immuable();
drop table if exists public.import_remplacements;
