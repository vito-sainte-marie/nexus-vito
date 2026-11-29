-- RQ-S1a — fermeture d'un signal de risque vérifiée par le serveur (FDJ seul).
--
-- Avant : `risque_traiter` résolvait tout signal sans vérifier aucune
-- condition de fermeture. Après :
--   * domaine `fdj` : le serveur lit le verdict officiel du quart
--     (`fdj_cash_controls.resultat_controle`, posé par `fdj_valider_caisse`,
--     jamais recalculé) et la régularisation (`ecart_regularisation_etat`) ;
--   * tout autre domaine : refus net avec un motif lisible (solution
--     d'attente, option 1 arbitrée par le gérant le 29/11) ;
--   * la `preuve.fermeture` envoyée par le navigateur est ignorée : seule la
--     lecture serveur compte ;
--   * deux résolutions concurrentes : la première est enregistrée, la seconde
--     est refusée (verrou de ligne + contrôle du statut après verrou).
-- Aucun calcul modifié, aucune ligne supprimée, aucun droit élargi.
--
-- Règle de fermeture FDJ. La clé `fdj:quart:<quart>` désigne un quart type
-- du site. Le signal ferme si, pour ce site et ce quart, parmi les contrôles
-- dont le quart est daté depuis la première détection du signal :
--   (1) le contrôle le plus récent existe et son `resultat_controle` est
--       `conforme`, `avec_ecart` ou `a_regulariser` ET il est validé
--       (`valide_le` posé) ; `a_revoir`, `non_comparable` ou vide ne closent
--       pas ;
--   (2) aucun contrôle clos de la fenêtre n'a une régularisation encore
--       `OUVERT` ou `PARTIELLEMENT_REGULARISE` (lecture de
--       `ecart_regularisation_etat`, jamais recalculée ici).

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
  v_quart text;
  v_dernier record;
  v_c record;
  v_etat jsonb;
  v_ouverts int := 0;
  v_preuve jsonb;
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

  -- Verrou de ligne : deux résolutions concurrentes se sérialisent ici.
  select * into v_exist from public.nexus_risk_signals where id = p_id for update;
  if not found or v_exist.site_id is distinct from public.current_employee_site_id() then
    raise exception 'risque_traiter : signal introuvable pour ce site' using errcode = '42501';
  end if;

  -- La seconde résolution voit l'état laissé par la première : refus net,
  -- aucune seconde fermeture dans l'historique.
  if v_exist.statut = 'resolu' then
    raise exception 'risque_traiter : ce signal est déjà résolu' using errcode = '55000';
  end if;

  if v_exist.domaine <> 'fdj' then
    raise exception 'risque_traiter : la fermeture du domaine « % » n''est pas encore vérifiable par le serveur ; le signal reste à surveiller', v_exist.domaine
      using errcode = '55000';
  end if;

  v_quart := substr(v_exist.cle_signal, length('fdj:quart:') + 1);

  -- (1) Contrôle le plus récent du quart.
  select c.id, c.resultat_controle, c.valide_le, s.date as date_quart
    into v_dernier
    from public.fdj_cash_controls c
    join public.fdj_shifts s on s.id = c.shift_id
   where c.site = v_exist.site_id and s.quart = v_quart
     and s.date >= v_exist.premiere_detection_le::date
   order by s.date desc, s.ouvert_le desc nulls last, c.created_at desc
   limit 1;
  if not found then
    raise exception 'risque_traiter : aucun contrôle FDJ du quart « % » depuis la détection du signal ; fermeture non prouvée', v_quart
      using errcode = '55000';
  end if;
  if v_dernier.resultat_controle is null
     or v_dernier.resultat_controle not in ('conforme', 'avec_ecart', 'a_regulariser')
     or v_dernier.valide_le is null then
    raise exception 'risque_traiter : le dernier contrôle FDJ du quart « % » n''est pas clos (résultat : %) ; fermeture non prouvée',
      v_quart, coalesce(v_dernier.resultat_controle, 'non posé')
      using errcode = '55000';
  end if;

  -- (2) Régularisation des écarts clos de la fenêtre (lecture officielle).
  for v_c in
    select c.id
      from public.fdj_cash_controls c
      join public.fdj_shifts s on s.id = c.shift_id
     where c.site = v_exist.site_id and s.quart = v_quart
       and s.date >= v_exist.premiere_detection_le::date
       and c.resultat_controle in ('conforme', 'avec_ecart', 'a_regulariser')
       and c.valide_le is not null
  loop
    v_etat := public.ecart_regularisation_etat(null, null, v_c.id);
    if v_etat->>'statut_regularisation' in ('OUVERT', 'PARTIELLEMENT_REGULARISE') then
      v_ouverts := v_ouverts + 1;
    end if;
  end loop;
  if v_ouverts > 0 then
    raise exception 'risque_traiter : % écart(s) FDJ du quart « % » ne sont pas encore régularisés ; fermeture non prouvée', v_ouverts, v_quart
      using errcode = '55000';
  end if;

  v_preuve := jsonb_build_object(
    'source', 'serveur', 'controle_id', v_dernier.id,
    'resultat_controle', v_dernier.resultat_controle, 'ecarts_non_regularises', 0);

  -- Seuls statut, note et historique changent : niveau, confiance, mesure et
  -- preuve ne sont jamais touchés.
  update public.nexus_risk_signals set
    statut = 'resolu',
    resolu_le = v_now,
    resolu_note = btrim(p_motif),
    historique_transitions = coalesce(historique_transitions, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object(
           'date', v_now, 'ancien_niveau', v_exist.niveau, 'nouveau_niveau', 'resolu',
           'motif', btrim(p_motif), 'auteur', v_auteur, 'action', p_action,
           'verification', v_preuve)),
    updated_at = v_now
  where id = p_id
  returning * into v_res;
  return v_res;
end;
$$;

revoke all on function public.risque_traiter(uuid, text, text) from public;
revoke all on function public.risque_traiter(uuid, text, text) from anon;
grant execute on function public.risque_traiter(uuid, text, text) to authenticated;
