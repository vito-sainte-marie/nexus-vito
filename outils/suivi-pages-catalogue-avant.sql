-- SUIVI-PAGES-CONSULTEES : controle de catalogue a jouer par Guardian AVANT d'appliquer 20261221100000 (lecture seule).
-- La colonne generee tranche suppose timezone(text, timestamptz) et date_part(text, timestamp) IMMUABLES.
select proname, pg_get_function_identity_arguments(oid) as arguments, provolatile
from pg_proc
where proname in ('timezone', 'date_part') and pronamespace = 'pg_catalog'::regnamespace
order by proname, 2;
-- Attendu : provolatile = 'i' pour timezone(text, timestamp with time zone) ET date_part(text, timestamp without time zone).
-- ('s' pour date_part(text, timestamp with time zone) est normal : c'est la cause du 42P17 initial.)
-- REPLI si le catalogue dit autre chose (non ecrit) : colonne tranche bigint not null ordinaire, remplie par un declencheur before insert
-- (new.tranche := floor(extract(epoch from new.vue_le) / 300)), SANS grant insert sur elle ; l'index unique reste inchange.
