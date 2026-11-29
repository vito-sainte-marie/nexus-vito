-- Retour de 20261129130000 (RQ-S1a) : restaure risque_traiter de RQ-C1 et retire le seuil serveur.
-- Test uniquement.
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

  if p_action = 'resoudre' and coalesce(v_exist.preuve->'fermeture'->>'ferme', 'false') <> 'true' then
    raise exception 'risque_traiter : condition de fermeture non prouvée' using errcode = '22023';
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
drop function if exists public.risque_seuil_conformes_consecutifs();
