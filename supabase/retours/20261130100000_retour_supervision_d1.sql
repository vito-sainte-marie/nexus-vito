-- Retour arrière de GOUV-D1 (supervision). Les journaux étant en ajout seul, on lève
-- d'abord les déclencheurs d'immuabilité par DROP TABLE (les tables sont supprimées entières).
-- Perte : toutes les décisions, réponses, rappels et versions de référentiel enregistrés.
drop function if exists public.supervision_a_rappeler();
drop function if exists public.supervision_lire(int);
drop function if exists public.supervision_delais_regler(int, int, int);
drop function if exists public.delegation_regler(text, text, numeric);
drop function if exists public.supervision_repondre(uuid, text, text);
drop function if exists public.supervision_enregistrer;
drop function if exists public.supervision_referentiel_initial(text);
drop table if exists public.supervision_reponses;
drop table if exists public.supervision_rappels;
drop table if exists public.supervision_decisions;
drop table if exists public.supervision_references_autorisees;
drop table if exists public.supervision_delais;
drop table if exists public.delegation_bornes;
drop table if exists public.delegation_criteres;
drop table if exists public.delegation_gestes;
drop table if exists public.delegation_versions;
drop function if exists public.supervision_journal_immuable();
