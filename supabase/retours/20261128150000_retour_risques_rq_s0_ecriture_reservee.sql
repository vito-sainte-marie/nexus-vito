-- Retour arrière de 20261128150000_risques_rq_s0_ecriture_reservee.sql.
-- Rétablit l'état antérieur : policies d'écriture par site, droits de table ouverts
-- (dont anon, état d'origine des default privileges), puis retire les deux fonctions.
-- ATTENTION : revenir en arrière rouvre l'écriture directe de nexus_risk_signals à tout
-- compte connecté du site. À ne faire qu'en cas d'incident, avec accord du gérant.
-- Production : la migration n'y est pas appliquée (GO distinct requis) ; aucune procédure de retour Production.

drop function if exists public.risque_enregistrer_observations(text, jsonb);
drop function if exists public.risque_traiter(uuid, text, text);

drop policy if exists select_nexus_risk_signals on public.nexus_risk_signals;
drop policy if exists inserer_nexus_risk_signals on public.nexus_risk_signals;
drop policy if exists modifier_nexus_risk_signals on public.nexus_risk_signals;

create policy select_nexus_risk_signals on public.nexus_risk_signals
  for select to authenticated
  using (site_id in (select e.site_id from public.employees e where e.id = (select auth.uid())));
create policy inserer_nexus_risk_signals on public.nexus_risk_signals
  for insert to authenticated
  with check (site_id in (select e.site_id from public.employees e where e.id = (select auth.uid())));
create policy modifier_nexus_risk_signals on public.nexus_risk_signals
  for update to authenticated
  using (site_id in (select e.site_id from public.employees e where e.id = (select auth.uid())));

grant all on table public.nexus_risk_signals to anon, authenticated, service_role;
