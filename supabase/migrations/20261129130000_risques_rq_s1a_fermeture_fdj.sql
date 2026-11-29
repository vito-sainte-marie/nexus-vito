-- RQ-S1a — fermeture d'un signal de risque vérifiée par le serveur (FDJ seul).
--
-- Avant : `risque_traiter` (RQ-C1) résolvait sur la foi de `preuve.fermeture`
-- envoyée par le navigateur. Après : les cinq actions de RQ-C1 sont conservées
-- à l'identique (prendre_en_charge, surveiller, declarer_action_ponctuelle,
-- declarer_action_de_fond, resoudre ; statut_risque ; refus des gestes sur un
-- signal résolu) ; seule la branche `resoudre` est remplacée :
--   * domaine `fdj` : le serveur lit le verdict officiel des contrôles du quart
--     (`fdj_cash_controls.resultat_controle`, posé par `fdj_valider_caisse`,
--     jamais recalculé) et la régularisation (`ecart_regularisation_etat`) ;
--   * tout autre domaine : refus net avec un motif lisible (solution
--     d'attente arbitrée par le gérant le 29/11) ;
--   * la `preuve.fermeture` envoyée par le navigateur est ignorée ;
--   * deux résolutions concurrentes : la première est enregistrée, la seconde
--     est refusée (verrou de ligne + contrôle du statut après verrou).
-- Aucun calcul modifié, aucune ligne supprimée, aucun droit élargi.
--
-- Conformité d'un contrôle FDJ = verdict officiel lu tel quel :
--   `conforme` et `avec_ecart` (écart justifié) sont conformes ; un excédent
--   n'est pas un manque ; `a_regulariser` portant un manque (ecart < 0) est non
--   conforme, même soldé ensuite. `a_revoir`, `non_comparable`, vide et non
--   validé (`valide_le` nul) sont ignorés.
-- Série : par site et par quart (clé `fdj:quart:<quart>`), depuis la première
--   détection, dédoublonnée par jour (un jour est non conforme si un de ses
--   contrôles l'est), coupée au dernier jour non conforme.
-- Régularisation = condition séparée : aucun écart `OUVERT` ou
--   `PARTIELLEMENT_REGULARISE` (`ecart_regularisation_etat`) dans la fenêtre.
-- Fermeture : série >= seuil du moteur (10) ET aucun écart ouvert.
-- Seuil : une seule fonction serveur, dupliquée du client
--   (`SEUIL_CONFORMES_CONSECUTIFS`), gardée par un test d'identité.

create or replace function public.risque_seuil_conformes_consecutifs()
returns int
language sql
immutable
as $$ select 10 $$;

revoke all on function public.risque_seuil_conformes_consecutifs() from public;
revoke all on function public.risque_seuil_conformes_consecutifs() from anon;
grant execute on function public.risque_seuil_conformes_consecutifs() to authenticated;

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

revoke all on function public.risque_traiter(uuid, text, text) from public;
revoke all on function public.risque_traiter(uuid, text, text) from anon;
grant execute on function public.risque_traiter(uuid, text, text) to authenticated;
