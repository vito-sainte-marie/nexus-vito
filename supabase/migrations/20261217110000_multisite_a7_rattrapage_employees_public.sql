-- =====================================================================================================
-- MULTISITE-TRINITE, lot a7 : rattrapage du dépôt pour `employees_public` (fichier seulement).
-- (GO Test du gérant, Guardian 7812341008.) Épreuve : test_multisite_a7_employees_public_20261217.js.
--
-- La base porte déjà, pour la vue `public.employees_public`, deux réglages qu'aucun fichier du dépôt
-- ne décrit :
--   - `security_invoker = true` : la vue lit `employees` avec les droits et la RLS de l'appelant ;
--   - plus de SELECT pour `anon` (le dépôt s'arrêtait à 20260904105148, qui ne retirait à anon que
--     les droits d'écriture et laissait le SELECT de la baseline).
-- Cette migration met le dépôt d'accord avec la base. Sur une base déjà dans cet état, elle ne
-- change rien : `alter view … set (security_invoker = true)` et `revoke` sont sans effet quand le
-- réglage est déjà posé. Rien n'est à rejouer.
--
-- Hors périmètre : 20261201180000 (connexion créateur) n'est pas touchée ; son état en base est
-- mesuré à part par Guardian.
--
-- Aucun écran, script `nexus-*.js`, fonction Edge ni worker ne lit `employees_public` (recensement
-- du dépôt) ; l'écran de connexion passe par `nexus_connexion`.
--
-- Données : aucune ligne touchée. Idempotente. Retour arrière : `alter view … reset
-- (security_invoker)` et `grant select … to anon` (déconseillé : réouvre l'énumération).
-- =====================================================================================================

begin;
set local lock_timeout = '5s';

alter view public.employees_public set (security_invoker = true);
revoke select on public.employees_public from anon;

commit;
