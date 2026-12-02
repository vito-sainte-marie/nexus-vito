-- Retour arrière de 20261201100000 (S2 Produits sur le socle S1).
-- À jouer avec ON_ERROR_STOP=1, après avoir retiré tout job pg_cron qui appellerait produits_traiter
-- (select cron.unschedule(jobid) from cron.job where command ilike '%produits_traiter%').
-- Perte : le périmètre de données (produits_perimetre) et les fonctions du moteur. Les tables du socle S1 ne sont pas touchées.
-- Garde : le retour est REFUSÉ s'il existe des lots, des tâches ou des demandes du moteur « produits » : ils sont
-- du journal append-only ; les supprimer exige une décision du gérant, pas ce fichier.
do $retour$
begin
  if exists (select 1 from public.resultats_lots where moteur = 'produits')
     or exists (select 1 from public.resultats_taches where moteur = 'produits')
     or exists (select 1 from public.resultats_demandes d join public.resultats_taches t on t.id = d.tache_id where t.moteur = 'produits') then
    raise exception 'retour refusé : des lots, tâches ou demandes du moteur produits existent';
  end if;
end $retour$;

-- 1. Déclencheur et enveloppeurs d'import.
drop trigger if exists produits_import_demande on public.products;
drop function if exists public.produits_trigger_import();
drop function if exists public.produits_demander_depuis_import(text, text, text);

-- 2. Moteur et périmètre.
drop function if exists public.produits_traiter(int);
drop function if exists public.produits_mesurer(text, text, text);
drop function if exists public.produits_etat_tva(numeric, boolean, numeric, date, date);
drop function if exists public.produits_confirmation_tva(text, text, text, text);
drop function if exists public.produits_nature_de(text, text, text);
drop function if exists public.produits_norm_nom(text);
drop function if exists public.produits_arrondi(numeric);
drop table if exists public.produits_perimetre;

-- 3. Lecture S1 d'origine : politiques par station, puis fonction d'origine, puis retrait de la lecture réservée.
drop policy if exists resultats_lots_lecture_station on public.resultats_lots;
create policy resultats_lots_lecture_station on public.resultats_lots
  for select to authenticated using (site_id = public.current_employee_site_id());
drop policy if exists resultats_courant_lecture_station on public.resultats_courant;
create policy resultats_courant_lecture_station on public.resultats_courant
  for select to authenticated using (site_id = public.current_employee_site_id());
drop policy if exists resultats_lignes_lecture_station on public.resultats_lignes;
create policy resultats_lignes_lecture_station on public.resultats_lignes
  for select to authenticated using (site_id = public.current_employee_site_id());

create or replace function public.resultats_lire_courant(p_moteur text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_actif boolean;
  v_lot public.resultats_lots%rowtype;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true then
    raise exception 'resultats_lire_courant : employé actif requis' using errcode = '42501';
  end if;
  select l.* into v_lot
    from public.resultats_courant c join public.resultats_lots l on l.id = c.lot_id
   where c.site_id = v_site and c.moteur = p_moteur and c.periode = p_periode;
  if not found then return null; end if;
  return jsonb_build_object(
    'lot_id', v_lot.id, 'generation', v_lot.generation, 'periode_close', v_lot.periode_close,
    'publie_le', v_lot.publie_le, 'somme_controle', v_lot.somme_controle,
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object('indicateur', g.indicateur, 'dimension', g.dimension, 'valeur', g.valeur,
                                          'unite', g.unite, 'etat', g.etat, 'constat', g.constat)
                       order by g.indicateur, g.dimension)
        from public.resultats_lignes g where g.lot_id = v_lot.id), '[]'::jsonb));
end;
$$;
drop function if exists public.resultats_lecture_lot(uuid);
drop function if exists public.resultats_lecture_moteur(text, text);
drop function if exists public.produits_lecture_autorisee(text);
