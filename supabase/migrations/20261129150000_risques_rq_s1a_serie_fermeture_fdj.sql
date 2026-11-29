-- RQ-S1a (révision) — la fermeture FDJ suit la règle du gérant :
-- « 10 contrôles consécutifs conformes + régularisation », pas « dernier
-- contrôle seul ».
--
-- Série, par site et par quart (clé `fdj:quart:<quart>`), des contrôles
-- clos et validés (`resultat_controle` conforme / avec_ecart / a_regulariser
-- ET `valide_le` posé) depuis la première détection, dédoublonnés par jour,
-- coupée au dernier jour non conforme. `a_revoir`, `non_comparable`, vide et
-- non validé sont ignorés (comme côté navigateur).
-- Jour non conforme = au moins un contrôle du jour dont l'écart n'est pas
-- régularisé (`ecart_regularisation_etat` : OUVERT ou PARTIELLEMENT_REGULARISE,
-- lecture officielle, jamais recalculée). Un excédent, un manque expliqué ou
-- soldé ne coupent pas la série.
-- Fermeture seulement si la série atteint le seuil du moteur (10) ET
-- qu'aucun écart de la fenêtre n'est ouvert.
-- Seuil : une seule fonction serveur, dupliquée du client
-- (`SEUIL_CONFORMES_CONSECUTIFS`), gardée par un test d'identité.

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
  if p_action is null or p_action not in ('resoudre') then
    raise exception 'risque_traiter : action inconnue (%)', p_action using errcode = '22023';
  end if;

  select * into v_exist from public.nexus_risk_signals where id = p_id for update;
  if not found or v_exist.site_id is distinct from public.current_employee_site_id() then
    raise exception 'risque_traiter : signal introuvable pour ce site' using errcode = '42501';
  end if;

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
           bool_and(coalesce(public.ecart_regularisation_etat(null, null, c.id)->>'statut_regularisation', '')
                    not in ('OUVERT', 'PARTIELLEMENT_REGULARISE')) as conforme,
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
