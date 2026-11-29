-- RQ-C1 — requalification des signaux existants au premier cycle. NEXUS TEST UNIQUEMENT.
-- Règles : aucune ligne supprimée ; niveau, mesure, preuve et statut hérité ne sont jamais modifiés.
--   * résolu (statut hérité)                       -> statut_risque 'resolu', état non renseigné ;
--   * preuve vide / sans mesure exploitable         -> 'non_evalue' / 'mesure_absente' (jamais « normal ») ;
--   * dernière détection de plus de 30 jours        -> 'non_evalue' / 'mesure_absente' (donnée périmée,
--                                                      jamais présentée comme observée aujourd'hui) ;
--   * sinon                                         -> 'actif' / 'cause_presente'.
-- observation_le = derniere_detection_le (jamais l'instant présent).
-- Rejouable : ne touche que les lignes dont statut_risque est encore nul.
begin;
update public.nexus_risk_signals set
  statut_risque = case
    when statut = 'resolu' then 'resolu'
    when preuve is null or preuve = '{}'::jsonb
         or (impact_mesure_eur is null and impact_potentiel_eur is null and niveau_confiance is null)
         or derniere_detection_le < now() - interval '30 days' then 'non_evalue'
    else 'actif' end,
  etat_observation = case
    when statut = 'resolu' then null
    when preuve is null or preuve = '{}'::jsonb
         or (impact_mesure_eur is null and impact_potentiel_eur is null and niveau_confiance is null)
         or derniere_detection_le < now() - interval '30 days' then 'mesure_absente'
    else 'cause_presente' end,
  observation_le = case when statut = 'resolu' then null else derniere_detection_le end,
  observation_preuve = case when statut = 'resolu' then null else jsonb_build_object('source','requalification_rq_c1') end
where statut_risque is null;
select statut_risque, etat_observation, count(*) from public.nexus_risk_signals group by 1,2 order by 1,2;
commit;
