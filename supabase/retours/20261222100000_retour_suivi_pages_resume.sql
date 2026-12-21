-- Retour de SUIVI-PAGES-CONSULTEES, incrément 3 (20261222100000_suivi_pages_resume.sql) : supprime la fonction de synthèse.
-- La fonction ne crée aucune donnée et ne modifie aucune table : le retour ne perd rien. L'écran du gérant cesse de fonctionner (il l'avale, état « erreur »).
begin;
set local lock_timeout = '3s';
drop function if exists public.suivi_pages_resume(text, integer);
commit;
