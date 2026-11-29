-- Épingle le search_path de risque_seuil_conformes_consecutifs() (RQ-S1a).
-- Même corps (`select 10`), mêmes droits : seule la configuration de la fonction change.
-- Lève l'avertissement Supabase `function_search_path_mutable`. Aucune donnée touchée.
alter function public.risque_seuil_conformes_consecutifs() set search_path = public, pg_temp;
