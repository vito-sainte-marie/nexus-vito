-- Retour arrière de 20261130110000 (socle S1 « Résultats officiels »).
-- À jouer avec ON_ERROR_STOP=1, APRÈS le retour de S2 (20261201100000_retour_produits_s2.sql) : S2 s'appuie sur S1.
-- Perte : les 10 tables du socle et les 14 fonctions resultats_* d'origine.
-- Garde : le retour est REFUSÉ s'il existe une seule ligne dans resultats_lots, resultats_taches ou resultats_demandes.
-- Ces tables sont du journal append-only : les vider exige une décision du gérant, pas ce fichier.
do $retour$
begin
  if exists (select 1 from public.resultats_lots)
     or exists (select 1 from public.resultats_taches)
     or exists (select 1 from public.resultats_demandes) then
    raise exception 'retour refusé : des lots, tâches ou demandes du socle S1 existent';
  end if;
  if to_regclass('public.produits_perimetre') is not null
     or to_regprocedure('public.produits_mesurer(text,text,text)') is not null then
    raise exception 'retour refusé : S2 Produits est encore en place, jouer d''abord son retour';
  end if;
end $retour$;

-- 1. Les 10 tables (le journal d'abord, les référencés ensuite). Les déclencheurs et politiques partent avec elles.
drop table if exists public.resultats_incidents;
drop table if exists public.resultats_instantanes;
drop table if exists public.resultats_deplacements;
drop table if exists public.resultats_courant;
drop table if exists public.resultats_lignes;
drop table if exists public.resultats_lots;
drop table if exists public.resultats_demandes;
drop table if exists public.resultats_taches;
drop table if exists public.resultats_generations;
drop table if exists public.resultats_graphe;

-- 2. Les 14 fonctions.
drop function if exists public.resultats_lire_courant(text, text);
drop function if exists public.resultats_instantane(text, uuid[]);
drop function if exists public.resultats_recuperer();
drop function if exists public.resultats_echouer(uuid, uuid, text);
drop function if exists public.resultats_publier(uuid, uuid, jsonb, uuid[], boolean);
drop function if exists public.resultats_reserver(text);
drop function if exists public.resultats_creer_successeur(uuid, boolean, text);
drop function if exists public.resultats_demander(text, text, text, text, text, text, text);
drop function if exists public.resultats_journal_immuable();
drop function if exists public.resultats_somme_controle(text[]);
drop function if exists public.resultats_ligne_canonique(text, text, numeric, text, text, text);
drop function if exists public.resultats_periode_fin(text);
drop function if exists public.resultats_periode_valide(text);
drop function if exists public.resultats_periode_debut(text);
