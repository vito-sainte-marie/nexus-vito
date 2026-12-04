-- Brief v4, lot D — règle des quatre états d'un risque, écrite côté serveur. TEST UNIQUEMENT.
-- Décisions du gérant (04/12/2026) :
--   * Résolu PAR MESURE : au moins deux mesures sous le seuil, de dates distinctes et
--     consécutives (aucune mesure défavorable entre elles). Caisse et FDJ gardent le
--     seuil de 10 (risque_seuil_conformes_consecutifs). Pour la FDJ, aucun écart non
--     régularisé ne doit rester ouvert (même lecture que risque_traiter).
--   * L'absence de mesure n'est JAMAIS résolutive : elle ne fait ni progresser ni
--     reculer le compteur ; passé un délai elle rend le signal « sans mesure récente »
--     (clé statut_risque `non_evalue`, inchangée : aucun CHECK modifié).
--   * Délais : 3 jours (caisse, FDJ, carburant) ; 45 jours après la fin de la dernière
--     période mesurée (marge) ; inventaire = 2 fois le délai propre du produit
--     (minimum 3 jours : critique 0 -> 3, standard 7 -> 14, faible rotation 21 -> 42).
--     Équipe : hors lot, aucun délai.
--   * Correspondance des clés (inchangées) : actif = actif ; à vérifier = en_traitement
--     (action déclarée sans preuve) ou sous_surveillance (une mesure sous le seuil, pas
--     encore confirmée) ; résolu = resolu ; sans mesure récente = non_evalue.
--   * Résolution manuelle FDJ (risque_traiter 'resoudre') conservée, non étendue aux
--     autres domaines, tracée « décision du manager » : distincte de « par mesure ».
-- Les traces sont ajoutées à historique_transitions, jamais modifiées. Aucune ligne
-- supprimée. Production : séparément, sur GO du gérant.

alter table public.nexus_risk_signals
  add column if not exists mesures_conformes_consecutives integer not null default 0,
  add column if not exists derniere_mesure_conforme_jour date,
  add column if not exists derniere_mesure_le timestamptz,
  add column if not exists resolution_mode text;

alter table public.nexus_risk_signals drop constraint if exists nexus_risk_signals_resolution_mode_check;
alter table public.nexus_risk_signals add constraint nexus_risk_signals_resolution_mode_check
  check (resolution_mode is null or resolution_mode in ('mesure', 'decision_manager'));

-- Fonctions d'aide : appelées seulement de l'intérieur des fonctions serveur (propriétaire) ;
-- aucun droit pour anon ni authenticated (Guardian 7416443416 : isolation multisite).
-- ── paramètres de la règle (une seule définition, dupliquée du client et gardée par test) ──

create or replace function public.risque_seuil_mesures_consecutives(p_domaine text)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_domaine in ('caisse', 'fdj') then public.risque_seuil_conformes_consecutifs() else 2 end
$$;

-- Délai (jours) sans mesure au-delà duquel un signal devient « sans mesure récente ».
-- NULL = aucun délai (équipe, hors lot). Inventaire : 2 x le délai du produit, minimum 3.
create or replace function public.risque_delai_sans_mesure_jours(p_domaine text, p_preuve jsonb)
returns int
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_domaine
    when 'caisse' then 3
    when 'fdj' then 3
    when 'carburant' then 3
    when 'marge' then 45
    when 'inventaire' then greatest(3, 2 * coalesce(nullif(p_preuve->>'delai_max_jours_sans_controle', '')::int, 7))
    else null end
$$;

-- Jour de la station (fuseau du site, Europe/Paris par défaut).
create or replace function public.risque_jour_station(p_site text, p_instant timestamptz)
returns date
language sql
stable
set search_path = public, pg_temp
as $$
  select (p_instant at time zone coalesce(
    (select nullif(sc.fuseau_horaire, '') from public.station_config sc where sc.site = p_site limit 1),
    'Europe/Paris'))::date
$$;

-- Écarts FDJ d'un quart non encore régularisés (lecture officielle, jamais recalculée).
create or replace function public.risque_fdj_ecarts_ouverts(p_site text, p_quart text, p_depuis date)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::int
    from public.fdj_cash_controls c
    join public.fdj_shifts s on s.id = c.shift_id
   where c.site = p_site and s.quart = p_quart
     and s.date >= p_depuis
     and c.resultat_controle in ('conforme', 'avec_ecart', 'a_regulariser')
     and c.valide_le is not null
     and coalesce(public.ecart_regularisation_etat(null, null, c.id)->>'statut_regularisation', '')
         in ('OUVERT', 'PARTIELLEMENT_REGULARISE')
$$;

revoke all on function public.risque_seuil_mesures_consecutives(text) from public;
revoke all on function public.risque_seuil_mesures_consecutives(text) from anon;
revoke all on function public.risque_seuil_mesures_consecutives(text) from authenticated;
revoke all on function public.risque_delai_sans_mesure_jours(text, jsonb) from public;
revoke all on function public.risque_delai_sans_mesure_jours(text, jsonb) from anon;
revoke all on function public.risque_delai_sans_mesure_jours(text, jsonb) from authenticated;
revoke all on function public.risque_jour_station(text, timestamptz) from public;
revoke all on function public.risque_jour_station(text, timestamptz) from anon;
revoke all on function public.risque_jour_station(text, timestamptz) from authenticated;
revoke all on function public.risque_fdj_ecarts_ouverts(text, text, date) from public;
revoke all on function public.risque_fdj_ecarts_ouverts(text, text, date) from anon;
revoke all on function public.risque_fdj_ecarts_ouverts(text, text, date) from authenticated;

-- ── enregistrement des observations ──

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
  v_jour date := public.risque_jour_station(p_site, now());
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
  v_nb int;
  v_seuil int;
  v_resout boolean;
  v_ecarts int;
  v_preuve jsonb;
  v_ref date;
  v_delai int;
  r record;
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

    v_cause := v_etat in ('cause_presente', 'aggravation');
    v_seuil := public.risque_seuil_mesures_consecutives(v_domaine);
    v_statut_risque := case when v_etat = 'mesure_absente' then 'non_evalue' else 'actif' end;

    v_id := null;
    select * into v_exist from public.nexus_risk_signals
      where site_id = p_site and cle_signal = v_cle for update;

    if not found then
      v_nb := case when v_etat = 'normale_observee' then 1 else 0 end;
      insert into public.nexus_risk_signals (
        site_id, domaine, cle_signal, type_signal, niveau, niveau_confiance, secteur, preuve,
        impact_mesure_eur, impact_potentiel_eur, action_recommandee, recurrence_count,
        premiere_detection_le, derniere_detection_le, historique_transitions,
        statut, resolu_le, resolu_note, updated_at,
        statut_risque, etat_observation, observation_le, observation_preuve,
        mesures_conformes_consecutives, derniere_mesure_conforme_jour, derniere_mesure_le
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
        case when v_etat = 'normale_observee' then 'sous_surveillance' else v_statut_risque end,
        v_etat, v_now, coalesce(c->'preuve', '{}'::jsonb),
        v_nb, case when v_etat = 'normale_observee' then v_jour end,
        case when v_etat = 'mesure_absente' then null else v_now end
      ) on conflict (site_id, cle_signal) do nothing returning id into v_id;
      if v_id is null then
        select * into v_exist from public.nexus_risk_signals
          where site_id = p_site and cle_signal = v_cle for update;
      end if;
    end if;

    if v_id is null then
      v_hist := coalesce(v_exist.historique_transitions, '[]'::jsonb);

      -- Compteur de mesures sous le seuil : une mesure par jour de station (dates
      -- distinctes) ; une cause observée le remet à zéro ; absence de mesure,
      -- données insuffisantes et amélioration ne le font ni avancer ni reculer.
      v_nb := v_exist.mesures_conformes_consecutives;
      if v_etat = 'normale_observee' then
        if v_exist.derniere_mesure_conforme_jour is distinct from v_jour then v_nb := v_nb + 1; end if;
      elsif v_cause then
        v_nb := 0;
      end if;

      if v_exist.statut = 'resolu' and not v_cause then
        -- Résolu et la cause n'est pas observée présente : il reste résolu.
        update public.nexus_risk_signals set
          etat_observation = v_etat, observation_le = v_now,
          observation_preuve = coalesce(c->'preuve', '{}'::jsonb),
          derniere_detection_le = case when v_etat = 'mesure_absente' then v_exist.derniere_detection_le else v_now end,
          derniere_mesure_le = case when v_etat = 'mesure_absente' then v_exist.derniere_mesure_le else v_now end,
          updated_at = v_now
        where id = v_exist.id returning id into v_id;
      else
        -- Résolution par mesure : seuil atteint, et pour la FDJ aucun écart ouvert.
        v_resout := v_etat = 'normale_observee' and v_exist.statut <> 'resolu' and v_nb >= v_seuil;
        v_ecarts := 0;
        if v_resout and v_domaine = 'fdj' then
          v_ecarts := public.risque_fdj_ecarts_ouverts(
            p_site, substr(v_cle, length('fdj:quart:') + 1), v_exist.premiere_detection_le::date);
          if v_ecarts > 0 then v_resout := false; end if;
        end if;

        if v_niveau is distinct from v_exist.niveau then
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', v_niveau,
            'motif', c->>'motif', 'etat_observation', v_etat));
        end if;
        if v_etat = 'aggravation' and v_exist.statut <> 'resolu'
           and v_exist.statut_risque in ('en_traitement', 'sous_surveillance') then
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', v_niveau,
            'motif', 'retour_actif_aggravation', 'ancien_statut_risque', v_exist.statut_risque,
            'etat_observation', v_etat));
        end if;
        if v_exist.statut = 'resolu' then
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', 'resolu', 'nouveau_niveau', v_niveau,
            'reapparition', true, 'etat_observation', v_etat,
            'resolu_le', v_exist.resolu_le,
            'delai_jours', case when v_exist.resolu_le is null then null
                                else floor(extract(epoch from (v_now - v_exist.resolu_le)) / 86400)::int end,
            'motif', 'Récidive après résolution'));
        end if;
        if v_resout then
          v_preuve := jsonb_build_object(
            'source', 'serveur', 'mesures_consecutives', v_nb, 'seuil', v_seuil,
            'dernier_jour', v_jour, 'ecarts_non_regularises', v_ecarts);
          v_hist := v_hist || jsonb_build_array(jsonb_build_object(
            'date', v_now, 'ancien_niveau', v_niveau, 'nouveau_niveau', 'resolu',
            'statut_risque', 'resolu', 'action', 'resolution_par_mesure', 'resolution', 'mesure',
            'motif', 'Résolu par mesure : ' || v_nb || ' mesures consécutives sous le seuil (' || v_seuil || ' requises)',
            'verification', v_preuve));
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
          statut = case when v_resout then 'resolu' else 'surveille' end,
          resolu_le = case when v_resout then v_now
                           when v_exist.statut = 'resolu' then null else v_exist.resolu_le end,
          resolu_note = case when v_resout then 'Résolu par mesure'
                             when v_exist.statut = 'resolu' then null else v_exist.resolu_note end,
          resolution_mode = case when v_resout then 'mesure'
                                 when v_exist.statut = 'resolu' then null else v_exist.resolution_mode end,
          statut_risque = case
            when v_resout then 'resolu'
            when v_exist.statut = 'resolu' then 'actif'
            when v_etat = 'normale_observee' then
              case when v_exist.statut_risque = 'en_traitement' then 'en_traitement' else 'sous_surveillance' end
            when v_etat = 'mesure_absente' then coalesce(v_exist.statut_risque, 'non_evalue')
            when v_etat = 'aggravation' then 'actif'
            when v_etat in ('donnees_insuffisantes', 'amelioration') and v_exist.statut_risque in ('en_traitement', 'sous_surveillance')
              then v_exist.statut_risque
            when v_exist.statut_risque = 'en_traitement' then 'en_traitement'
            when v_exist.statut_risque = 'sous_surveillance' and v_exist.mesures_conformes_consecutives = 0 then 'sous_surveillance'
            else 'actif' end,
          etat_observation = v_etat, observation_le = v_now,
          observation_preuve = coalesce(c->'preuve', '{}'::jsonb),
          mesures_conformes_consecutives = v_nb,
          derniere_mesure_conforme_jour = case when v_etat = 'normale_observee' then v_jour
                                               else v_exist.derniere_mesure_conforme_jour end,
          derniere_mesure_le = case when v_etat = 'mesure_absente' then v_exist.derniere_mesure_le else v_now end,
          recidive_count = v_exist.recidive_count + case when v_exist.statut = 'resolu' then 1 else 0 end,
          derniere_recidive_le = case when v_exist.statut = 'resolu' then v_now else v_exist.derniere_recidive_le end,
          updated_at = v_now
        where id = v_exist.id returning id into v_id;
      end if;
    end if;
    v_ids := v_ids || v_id;
  end loop;

  -- « Sans mesure récente » : signal non résolu dont la dernière mesure dépasse le délai
  -- du domaine. Le niveau, la mesure et les compteurs sont conservés ; la trace s'ajoute.
  for r in
    select * from public.nexus_risk_signals t
     where t.site_id = p_site and t.statut <> 'resolu'
       and coalesce(t.statut_risque, 'actif') <> 'non_evalue'
       and not (t.id = any(v_ids))
     for update
  loop
    v_delai := public.risque_delai_sans_mesure_jours(r.domaine, r.preuve);
    continue when v_delai is null;
    -- Marge : le délai court après la fin de la dernière période mesurée.
    v_ref := case when r.domaine = 'marge' and coalesce(r.preuve->>'periode_fin', '') ~ '^\d{4}-\d{2}-\d{2}$'
                  then (r.preuve->>'periode_fin')::date
                  else public.risque_jour_station(p_site, coalesce(r.derniere_mesure_le, r.derniere_detection_le, r.updated_at)) end;
    continue when v_jour <= v_ref + v_delai;
    update public.nexus_risk_signals set
      statut_risque = 'non_evalue',
      historique_transitions = coalesce(historique_transitions, '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object(
             'date', v_now, 'ancien_niveau', r.niveau, 'nouveau_niveau', r.niveau,
             'statut_risque', 'non_evalue', 'ancien_statut_risque', r.statut_risque,
             'action', 'sans_mesure_recente',
             'motif', 'Sans mesure récente : délai de ' || v_delai || ' jours dépassé',
             'delai_jours', v_delai, 'derniere_mesure', v_ref)),
      updated_at = v_now
    where id = r.id;
    v_ids := v_ids || r.id;
  end loop;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into v_res
    from public.nexus_risk_signals t where t.id = any(v_ids);
  return jsonb_build_object('enregistres', v_res, 'rejetes', v_rejets);
end;
$$;

-- ── traitement : la résolution manuelle FDJ reste, tracée « décision du manager » ──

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
      raise exception 'risque_traiter : la résolution par décision du manager n''existe que pour la FDJ ; le domaine « % » se résout par mesure', v_exist.domaine
        using errcode = '55000';
    end if;

    v_quart := substr(v_exist.cle_signal, length('fdj:quart:') + 1);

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
    resolution_mode = case when p_action = 'resoudre' then 'decision_manager' else resolution_mode end,
    regularisation_ponctuelle_le = case when p_action = 'declarer_action_ponctuelle' then v_now else regularisation_ponctuelle_le end,
    action_declaree_le = case when p_action in ('declarer_action_ponctuelle', 'declarer_action_de_fond') then v_now else action_declaree_le end,
    historique_transitions = coalesce(historique_transitions, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object(
           'date', v_now, 'ancien_niveau', v_exist.niveau,
           'nouveau_niveau', case when p_action = 'resoudre' then 'resolu' else v_exist.niveau end,
           'statut_risque', v_nouveau,
           'motif', btrim(p_motif), 'auteur', v_auteur, 'action', p_action)
           || case when p_action = 'resoudre'
                   then jsonb_build_object('verification', v_preuve, 'resolution', 'decision_manager')
                   else '{}'::jsonb end),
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
