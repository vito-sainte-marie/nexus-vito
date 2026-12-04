-- Retour arrière de 20261204150000 (Brief v4 lot D : quatre états de risque, délais sans mesure récente).
-- Rétablit les deux fonctions telles qu'elles étaient avant le lot (risque_enregistrer_observations de
-- 20261129120000, risque_traiter de 20261129130000), retire les quatre fonctions d'aide et les quatre colonnes.
-- Perte : les compteurs de mesures et le mode de résolution posés depuis le lot ; aucun signal n'est supprimé,
-- aucun statut n'est modifié. Après retour, la résolution par mesure et « sans mesure récente » côté serveur
-- cessent ; la lecture navigateur continue de dater « sans mesure récente » d'après son propre délai.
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
  v_domaine text; v_type text; v_cle text; v_niveau text; v_conf text; v_etat text;
  v_exist public.nexus_risk_signals%rowtype;
  v_hist jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_rejets jsonb := '[]'::jsonb;
  v_raison text;
  v_res jsonb;
  v_cause boolean;
  v_statut_risque text;
begin
  if v_role is null or v_role not in ('manager', 'gerant') then
    raise exception 'risque_enregistrer_observations : réservé au manager et au gérant' using errcode = '42501';
  end if;
  if p_site is null or p_site is distinct from public.current_employee_site_id() then
    raise exception 'risque_enregistrer_observations : site non autorisé' using errcode = '42501';
  end if;
  if p_candidats is null or jsonb_typeof(p_candidats) <> 'array' then
    raise exception 'risque_enregistrer_observations : liste de candidats attendue' using errcode = '22023';
  end if;

  for c in select * from jsonb_array_elements(p_candidats) loop
    v_cle := c->>'cle_signal'; v_domaine := c->>'domaine'; v_type := c->>'type_signal';
    v_niveau := c->>'niveau'; v_conf := c->>'niveau_confiance';
    v_etat := coalesce(nullif(c->>'etat_observation', ''), 'cause_presente');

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
    elsif v_etat not in ('cause_presente','aggravation','amelioration','normale_observee','donnees_insuffisantes','mesure_absente') then
      v_raison := 'état d''observation interdit';
    end if;
    if v_raison is not null then
      v_rejets := v_rejets || jsonb_build_array(jsonb_build_object('cle_signal', v_cle, 'raison', v_raison));
      continue;
    end if;

    -- La cause est-elle observée présente ? (seule cette observation rouvre un résolu)
    v_cause := v_etat in ('cause_presente', 'aggravation');
    v_statut_risque := case when v_etat = 'mesure_absente' then 'non_evalue' else 'actif' end;

    v_id := null;
    select * into v_exist from public.nexus_risk_signals
      where site_id = p_site and cle_signal = v_cle for update;

    if not found then
      insert into public.nexus_risk_signals (
        site_id, domaine, cle_signal, type_signal, niveau, niveau_confiance, secteur, preuve,
        impact_mesure_eur, impact_potentiel_eur, action_recommandee, recurrence_count,
        premiere_detection_le, derniere_detection_le, historique_transitions,
        statut, resolu_le, resolu_note, updated_at,
        statut_risque, etat_observation, observation_le, observation_preuve
      ) values (
        p_site, v_domaine, v_cle, v_type, v_niveau, v_conf, nullif(c->>'secteur', ''),
        coalesce(c->'preuve', '{}'::jsonb),
        (c->>'impact_mesure_eur')::numeric, (c->>'impact_potentiel_eur')::numeric,
        nullif(c->>'action_recommandee', ''),
        coalesce((c->>'recurrence_count')::int, 1),
        v_now, v_now,
        jsonb_build_array(jsonb_build_object(
          'date', v_now, 'ancien_niveau', null, 'nouveau_niveau', v_niveau, 'motif', c->>'motif',
          'etat_observation', v_etat)),
        'surveille', null, null, v_now,
        v_statut_risque, v_etat, v_now, coalesce(c->'preuve', '{}'::jsonb)
      ) on conflict (site_id, cle_signal) do nothing returning id into v_id;
      if v_id is null then
        select * into v_exist from public.nexus_risk_signals
          where site_id = p_site and cle_signal = v_cle for update;
      end if;
    end if;

    if v_id is null then
      v_hist := coalesce(v_exist.historique_transitions, '[]'::jsonb);
      if v_exist.statut = 'resolu' and not v_cause then
        -- Résolu et la cause n'est pas observée présente : il reste résolu.
        -- On consigne seulement l'observation (date serveur, état, preuve) ;
        -- niveau et mesure ne bougent pas.
        update public.nexus_risk_signals set
          etat_observation = v_etat, observation_le = v_now,
          observation_preuve = coalesce(c->'preuve', '{}'::jsonb),
          derniere_detection_le = case when v_etat = 'mesure_absente' then v_exist.derniere_detection_le else v_now end,
          updated_at = v_now
        where id = v_exist.id returning id into v_id;
      else
        if v_niveau is distinct from v_exist.niveau then
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', v_niveau,
            'motif', c->>'motif', 'etat_observation', v_etat));
        end if;
        if v_etat = 'aggravation' and v_exist.statut <> 'resolu'
           and v_exist.statut_risque in ('en_traitement', 'sous_surveillance') then
          -- Aggravation pendant un traitement ou une surveillance : retour à actif, tracé.
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', v_niveau,
            'motif', 'retour_actif_aggravation', 'ancien_statut_risque', v_exist.statut_risque,
            'etat_observation', v_etat));
        end if;
        if v_exist.statut = 'resolu' then
          -- Récidive : lien (résolution précédente), délai et compteur lisibles.
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', 'resolu', 'nouveau_niveau', v_niveau,
            'reapparition', true, 'etat_observation', v_etat,
            'resolu_le', v_exist.resolu_le,
            'delai_jours', case when v_exist.resolu_le is null then null
                                else floor(extract(epoch from (v_now - v_exist.resolu_le)) / 86400)::int end,
            'motif', 'Récidive après résolution'));
        end if;
        update public.nexus_risk_signals set
          niveau = v_niveau, niveau_confiance = v_conf,
          secteur = coalesce(nullif(c->>'secteur', ''), v_exist.secteur),
          preuve = coalesce(c->'preuve', '{}'::jsonb),
          impact_mesure_eur = (c->>'impact_mesure_eur')::numeric,
          impact_potentiel_eur = (c->>'impact_potentiel_eur')::numeric,
          action_recommandee = coalesce(nullif(c->>'action_recommandee', ''), v_exist.action_recommandee),
          recurrence_count = coalesce((c->>'recurrence_count')::int, v_exist.recurrence_count),
          derniere_detection_le = case when v_etat = 'mesure_absente' then v_exist.derniere_detection_le else v_now end,
          historique_transitions = v_hist,
          statut = 'surveille',
          resolu_le = case when v_exist.statut = 'resolu' then null else v_exist.resolu_le end,
          resolu_note = case when v_exist.statut = 'resolu' then null else v_exist.resolu_note end,
          statut_risque = case
            when v_exist.statut = 'resolu' then 'actif'
            when v_etat = 'mesure_absente' then 'non_evalue'
            when v_etat = 'aggravation' then 'actif'
            when v_exist.statut_risque in ('en_traitement', 'sous_surveillance') then v_exist.statut_risque
            else 'actif' end,
          etat_observation = v_etat, observation_le = v_now,
          observation_preuve = coalesce(c->'preuve', '{}'::jsonb),
          recidive_count = v_exist.recidive_count + case when v_exist.statut = 'resolu' then 1 else 0 end,
          derniere_recidive_le = case when v_exist.statut = 'resolu' then v_now else v_exist.derniere_recidive_le end,
          updated_at = v_now
        where id = v_exist.id returning id into v_id;
      end if;
    end if;
    v_ids := v_ids || v_id;
  end loop;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_res
    from public.nexus_risk_signals t where t.id = any(v_ids);
  return jsonb_build_object('enregistres', v_res, 'rejetes', v_rejets);
end;
$$;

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
  v_nouveau text;
  v_quart text;
  v_seuil int := public.risque_seuil_conformes_consecutifs();
  v_jour record;
  v_serie int := 0;
  v_coupe boolean := false;
  v_ouverts int := 0;
  v_dernier uuid;
  v_preuve jsonb;
begin
  if v_role is null or v_role not in ('manager', 'gerant') then
    raise exception 'risque_traiter : réservé au manager et au gérant' using errcode = '42501';
  end if;
  if p_motif is null or btrim(p_motif) = '' then
    raise exception 'risque_traiter : motif obligatoire' using errcode = '22023';
  end if;
  if p_action is null or p_action not in
     ('prendre_en_charge', 'surveiller', 'declarer_action_ponctuelle', 'declarer_action_de_fond', 'resoudre') then
    raise exception 'risque_traiter : action inconnue (%)', p_action using errcode = '22023';
  end if;

  select * into v_exist from public.nexus_risk_signals where id = p_id for update;
  if not found or v_exist.site_id is distinct from public.current_employee_site_id() then
    raise exception 'risque_traiter : signal introuvable pour ce site' using errcode = '42501';
  end if;
  if v_exist.statut = 'resolu' and p_action <> 'resoudre' then
    raise exception 'risque_traiter : signal déjà résolu' using errcode = '22023';
  end if;

  if p_action = 'resoudre' then
    if v_exist.statut = 'resolu' then
      raise exception 'risque_traiter : ce signal est déjà résolu' using errcode = '55000';
    end if;
    if v_exist.domaine <> 'fdj' then
      raise exception 'risque_traiter : la fermeture du domaine « % » n''est pas encore vérifiable par le serveur ; le signal reste à surveiller', v_exist.domaine
        using errcode = '55000';
    end if;

    v_quart := substr(v_exist.cle_signal, length('fdj:quart:') + 1);

    -- Jours du quart (contrôles clos et validés), du plus récent au plus ancien.
    for v_jour in
      select s.date as jour,
             bool_and(not (c.resultat_controle = 'a_regulariser' and coalesce(c.ecart, 0) < 0)) as conforme,
             count(*) filter (where coalesce(public.ecart_regularisation_etat(null, null, c.id)->>'statut_regularisation', '')
                      in ('OUVERT', 'PARTIELLEMENT_REGULARISE')) as ouverts,
             (array_agg(c.id order by s.ouvert_le desc nulls last, c.created_at desc))[1] as dernier_id
        from public.fdj_cash_controls c
        join public.fdj_shifts s on s.id = c.shift_id
       where c.site = v_exist.site_id and s.quart = v_quart
         and s.date >= v_exist.premiere_detection_le::date
         and c.resultat_controle in ('conforme', 'avec_ecart', 'a_regulariser')
         and c.valide_le is not null
       group by s.date
       order by s.date desc
    loop
      v_ouverts := v_ouverts + v_jour.ouverts;
      if v_dernier is null then v_dernier := v_jour.dernier_id; end if;
      if not v_coupe then
        if v_jour.conforme then
          v_serie := v_serie + 1;
        else
          v_coupe := true;
        end if;
      end if;
    end loop;

    if v_ouverts > 0 then
      raise exception 'risque_traiter : % écart(s) FDJ du quart « % » ne sont pas encore régularisés ; fermeture non prouvée', v_ouverts, v_quart
        using errcode = '55000';
    end if;
    if v_serie < v_seuil then
      raise exception 'risque_traiter : %/% contrôles FDJ conformes consécutifs pour le quart « % » ; fermeture non prouvée', v_serie, v_seuil, v_quart
        using errcode = '55000';
    end if;

    v_preuve := jsonb_build_object(
      'source', 'serveur', 'controle_id', v_dernier,
      'serie_conformes', v_serie, 'seuil', v_seuil, 'ecarts_non_regularises', 0);
  end if;

  v_nouveau := case p_action
    when 'prendre_en_charge' then 'en_traitement'
    when 'surveiller' then 'sous_surveillance'
    when 'declarer_action_ponctuelle' then coalesce(v_exist.statut_risque, 'actif')
    when 'declarer_action_de_fond' then 'sous_surveillance'
    else 'resolu' end;

  update public.nexus_risk_signals set
    statut = case when p_action = 'resoudre' then 'resolu' else statut end,
    statut_risque = v_nouveau,
    resolu_le = case when p_action = 'resoudre' then v_now else resolu_le end,
    resolu_note = case when p_action = 'resoudre' then btrim(p_motif) else resolu_note end,
    regularisation_ponctuelle_le = case when p_action = 'declarer_action_ponctuelle' then v_now else regularisation_ponctuelle_le end,
    action_declaree_le = case when p_action in ('declarer_action_ponctuelle', 'declarer_action_de_fond') then v_now else action_declaree_le end,
    historique_transitions = coalesce(historique_transitions, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object(
           'date', v_now, 'ancien_niveau', v_exist.niveau,
           'nouveau_niveau', case when p_action = 'resoudre' then 'resolu' else v_exist.niveau end,
           'statut_risque', v_nouveau,
           'motif', btrim(p_motif), 'auteur', v_auteur, 'action', p_action)
           || case when p_action = 'resoudre' then jsonb_build_object('verification', v_preuve) else '{}'::jsonb end),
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

drop function if exists public.risque_seuil_mesures_consecutives(text);
drop function if exists public.risque_delai_sans_mesure_jours(text, jsonb);
drop function if exists public.risque_jour_station(text, timestamptz);
drop function if exists public.risque_fdj_ecarts_ouverts(text, text, date);
alter table public.nexus_risk_signals drop constraint if exists nexus_risk_signals_resolution_mode_check;
alter table public.nexus_risk_signals
  drop column if exists mesures_conformes_consecutives,
  drop column if exists derniere_mesure_conforme_jour,
  drop column if exists derniere_mesure_le,
  drop column if exists resolution_mode;
