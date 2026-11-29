-- RQ-S0 — écriture des signaux de risque réservée à deux fonctions serveur.
--
-- Avant : les policies INSERT/UPDATE de nexus_risk_signals laissaient tout
-- compte connecté du site créer ou modifier un signal (niveau, mesure,
-- statut), quel que soit son rôle, et `anon` détenait tous les droits de
-- table. Après : aucune écriture directe ; deux fonctions SECURITY DEFINER
-- lisent le rôle côté serveur et vérifient le site.
-- Aucun calcul modifié. Aucune ligne supprimée ni archivée (les signaux
-- `ponctualite_recurrente` existants restent en place ; leur lecture est
-- réservée au gérant).

-- 1. Droits de table : plus aucune écriture directe, plus de lecture anon.
revoke all on table public.nexus_risk_signals from public;
revoke all on table public.nexus_risk_signals from anon;
revoke all on table public.nexus_risk_signals from authenticated;
grant select on table public.nexus_risk_signals to authenticated;

-- 2. Policies : on retire l'écriture, on refait la lecture.
drop policy if exists inserer_nexus_risk_signals on public.nexus_risk_signals;
drop policy if exists modifier_nexus_risk_signals on public.nexus_risk_signals;
drop policy if exists select_nexus_risk_signals on public.nexus_risk_signals;

create policy select_nexus_risk_signals on public.nexus_risk_signals
  for select to authenticated
  using (
    site_id = public.current_employee_site_id()
    and (type_signal <> 'ponctualite_recurrente'
         or public.current_employee_role() = 'gerant')
  );

-- 3. Enregistrement des observations (manager et gérant du site).
-- Retour : {"enregistres": [lignes], "rejetes": [{"cle_signal", "raison"}]}.
-- Un candidat invalide est rejeté seul ; les candidats valides sont écrits.
drop function if exists public.risque_enregistrer_observations(text, jsonb);
create or replace function public.risque_enregistrer_observations(p_site text, p_candidats jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.current_employee_role();
  v_now timestamptz := now();
  c jsonb;
  v_domaine text;
  v_type text;
  v_cle text;
  v_niveau text;
  v_conf text;
  v_exist public.nexus_risk_signals%rowtype;
  v_hist jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_rejets jsonb := '[]'::jsonb;
  v_raison text;
  v_res jsonb;
begin
  if v_role is null or v_role not in ('manager', 'gerant') then
    raise exception 'risque_enregistrer_observations : réservé au manager et au gérant'
      using errcode = '42501';
  end if;
  if p_site is null or p_site is distinct from public.current_employee_site_id() then
    raise exception 'risque_enregistrer_observations : site non autorisé'
      using errcode = '42501';
  end if;
  if p_candidats is null or jsonb_typeof(p_candidats) <> 'array' then
    raise exception 'risque_enregistrer_observations : liste de candidats attendue'
      using errcode = '22023';
  end if;

  for c in select * from jsonb_array_elements(p_candidats) loop
    v_cle := c->>'cle_signal';
    v_domaine := c->>'domaine';
    v_type := c->>'type_signal';
    v_niveau := c->>'niveau';
    v_conf := c->>'niveau_confiance';

    -- Domaine, type et préfixe de clé doivent concorder (aucun signal libre).
    v_raison := null;
    if not (
      (v_domaine = 'caisse'     and v_type = 'ecart_caisse_recurrent'        and v_cle like 'caisse:quart:%')
      or (v_domaine = 'fdj'        and v_type = 'ecart_caisse_fdj_recurrent'    and v_cle like 'fdj:quart:%')
      or (v_domaine = 'inventaire' and v_type = 'alerte_inventaire_recurrente'  and v_cle like 'inventaire:produit:%')
      or (v_domaine = 'marge'      and v_type = 'ecart_marge_categorie'         and v_cle like 'marge:categorie:%')
      or (v_domaine = 'carburant'  and v_type = 'autonomie_stock_carburant'     and v_cle like 'carburant:autonomie:%')
    ) then
      v_raison := 'domaine/type/clé incohérents';
    elsif v_niveau is null or v_niveau not in ('anomalie', 'signal_faible', 'exposition', 'risque_avere') then
      v_raison := 'niveau interdit';
    elsif v_conf is not null and v_conf not in ('A', 'B', 'C', 'D') then
      v_raison := 'confiance interdite';
    end if;
    if v_raison is not null then
      v_rejets := v_rejets || jsonb_build_array(jsonb_build_object('cle_signal', v_cle, 'raison', v_raison));
      continue;
    end if;

    v_id := null;
    select * into v_exist from public.nexus_risk_signals
      where site_id = p_site and cle_signal = v_cle for update;

    if not found then
      insert into public.nexus_risk_signals (
        site_id, domaine, cle_signal, type_signal, niveau, niveau_confiance, secteur, preuve,
        impact_mesure_eur, impact_potentiel_eur, action_recommandee, recurrence_count,
        premiere_detection_le, derniere_detection_le, historique_transitions,
        statut, resolu_le, resolu_note, updated_at
      ) values (
        p_site, v_domaine, v_cle, v_type, v_niveau, v_conf, nullif(c->>'secteur', ''),
        coalesce(c->'preuve', '{}'::jsonb),
        (c->>'impact_mesure_eur')::numeric, (c->>'impact_potentiel_eur')::numeric,
        nullif(c->>'action_recommandee', ''),
        coalesce((c->>'recurrence_count')::int, 1),
        v_now, v_now,
        jsonb_build_array(jsonb_build_object(
          'date', v_now, 'ancien_niveau', null, 'nouveau_niveau', v_niveau, 'motif', c->>'motif')),
        'surveille', null, null, v_now
      ) on conflict (site_id, cle_signal) do nothing returning id into v_id;
      if v_id is null then
        -- Création concurrente : l'autre transaction a gagné ; on relit et on met à jour.
        select * into v_exist from public.nexus_risk_signals
          where site_id = p_site and cle_signal = v_cle for update;
      end if;
    end if;
    if v_id is null then
      v_hist := coalesce(v_exist.historique_transitions, '[]'::jsonb);
      if v_niveau is distinct from v_exist.niveau then
        v_hist := v_hist || jsonb_build_array(jsonb_build_object(
          'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', v_niveau,
          'motif', c->>'motif'));
      end if;
      update public.nexus_risk_signals set
        niveau = v_niveau,
        niveau_confiance = v_conf,
        secteur = coalesce(nullif(c->>'secteur', ''), v_exist.secteur),
        preuve = coalesce(c->'preuve', '{}'::jsonb),
        impact_mesure_eur = (c->>'impact_mesure_eur')::numeric,
        impact_potentiel_eur = (c->>'impact_potentiel_eur')::numeric,
        action_recommandee = coalesce(nullif(c->>'action_recommandee', ''), v_exist.action_recommandee),
        recurrence_count = coalesce((c->>'recurrence_count')::int, v_exist.recurrence_count),
        derniere_detection_le = v_now,
        historique_transitions = v_hist,
        statut = 'surveille',
        resolu_le = case when v_exist.statut = 'resolu' then null else v_exist.resolu_le end,
        resolu_note = case when v_exist.statut = 'resolu' then null else v_exist.resolu_note end,
        updated_at = v_now
      where id = v_exist.id
      returning id into v_id;
    end if;
    v_ids := v_ids || v_id;
  end loop;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_res
    from public.nexus_risk_signals t where t.id = any(v_ids);
  return jsonb_build_object('enregistres', v_res, 'rejetes', v_rejets);
end;
$$;

-- 4. Traitement d'un risque (manager et gérant du site, motif obligatoire).
create or replace function public.risque_traiter(p_id uuid, p_action text, p_motif text)
returns public.nexus_risk_signals
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.current_employee_role();
  v_now timestamptz := now();
  v_exist public.nexus_risk_signals%rowtype;
  v_res public.nexus_risk_signals%rowtype;
  v_auteur uuid := auth.uid();
begin
  if v_role is null or v_role not in ('manager', 'gerant') then
    raise exception 'risque_traiter : réservé au manager et au gérant' using errcode = '42501';
  end if;
  if p_motif is null or btrim(p_motif) = '' then
    raise exception 'risque_traiter : motif obligatoire' using errcode = '22023';
  end if;
  if p_action is null or p_action not in ('resoudre') then
    raise exception 'risque_traiter : action inconnue (%)', p_action using errcode = '22023';
  end if;

  select * into v_exist from public.nexus_risk_signals where id = p_id for update;
  if not found or v_exist.site_id is distinct from public.current_employee_site_id() then
    raise exception 'risque_traiter : signal introuvable pour ce site' using errcode = '42501';
  end if;

  -- Seuls statut, note et historique changent : niveau, confiance, mesure et
  -- preuve ne sont jamais touchés.
  update public.nexus_risk_signals set
    statut = 'resolu',
    resolu_le = v_now,
    resolu_note = btrim(p_motif),
    historique_transitions = coalesce(historique_transitions, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object(
           'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', 'resolu',
           'motif', btrim(p_motif), 'auteur', v_auteur, 'action', p_action)),
    updated_at = v_now
  where id = p_id
  returning * into v_res;
  return v_res;
end;
$$;

revoke all on function public.risque_enregistrer_observations(text, jsonb) from public;
revoke all on function public.risque_enregistrer_observations(text, jsonb) from anon;
revoke all on function public.risque_traiter(uuid, text, text) from public;
revoke all on function public.risque_traiter(uuid, text, text) from anon;
grant execute on function public.risque_enregistrer_observations(text, jsonb) to authenticated;
grant execute on function public.risque_traiter(uuid, text, text) to authenticated;
