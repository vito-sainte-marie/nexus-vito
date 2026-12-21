-- Retour de CONTROLE-CATALOGUE, CC-1 bis (20261222130000_controle_catalogue_identifier.sql).
-- Retire la fonction controle_catalogue_identifier(text, text, integer). Elle ne crée ni table ni donnée : rien d'autre à restaurer. Le lot de base (20261222120000) n'est pas touché.
begin;
set local lock_timeout = '3s';
drop function if exists public.controle_catalogue_identifier(text, text, integer);
commit;
