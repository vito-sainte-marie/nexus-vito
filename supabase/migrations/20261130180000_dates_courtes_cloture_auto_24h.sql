-- Dates courtes : clôture automatique des tournées EN_COURS après 24 h (décision du gérant du 30/11, option 1 validée par Guardian).
-- Une tournée ouverte depuis plus de 24 h (depuis saisi_le) passe à TERMINEE_A_CERTIFIER, motif « clôture automatique après 24 h ».
-- Les relevés sont conservés ; la certification (C1) reste un geste humain ; aucune écriture n'est déclenchée par une lecture.

-- 1. Motif de clôture (nul = clôture par une personne).
alter table dates_courtes_tournees add column if not exists motif_cloture text;
alter table dates_courtes_tournees drop constraint if exists dates_courtes_tournees_motif_cloture_valide;
alter table dates_courtes_tournees add constraint dates_courtes_tournees_motif_cloture_valide
  check (motif_cloture is null or motif_cloture = 'CLOTURE_AUTO_24H');

-- 2. Contrainte de clôture : terminee_par peut être nul seulement si motif_cloture est renseigné (pas de faux auteur).
alter table dates_courtes_tournees drop constraint if exists dates_courtes_tournees_cloture;
alter table dates_courtes_tournees add constraint dates_courtes_tournees_cloture check (
  (etat = 'EN_COURS' and terminee_par is null and terminee_le is null and version_empreinte is null and motif_cloture is null
     and annulee_le is null and annulee_par is null and motif_annulation is null)
  or (etat in ('TERMINEE_A_CERTIFIER', 'CERTIFIEE', 'CORRECTION_DEMANDEE')
     and (terminee_par is not null or motif_cloture is not null)
     and terminee_le is not null and version_empreinte is not null
     and annulee_le is null and annulee_par is null and motif_annulation is null)
  or (etat = 'ANNULEE' and annulee_le is not null and annulee_par is not null and char_length(btrim(coalesce(motif_annulation, ''))) between 3 and 200
     and motif_cloture is null
     and ((terminee_par is null and terminee_le is null and version_empreinte is null)
          or (terminee_par is not null and terminee_le is not null and version_empreinte is not null)))
);

-- 3. Empreinte d'une tournée sans garde d'identité (pg_cron n'a pas de auth.uid()). Le calcul est celui de dates_courtes_version_tournee,
--    qui devient la garde + cet appel : une seule définition de l'empreinte, donc jamais d'écart entre clôture auto et clôture manuelle.
create or replace function dates_courtes_version_tournee_noyau(p_tournee uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_emp text; v_der text;
begin
  select md5(coalesce(string_agg(q.cle || '=' || q.s::text, '|' order by q.cle), '')) into v_emp from (
    select dates_courtes_cle_canonique(m.site, m.ean, m.libelle_normalise, m.date_limite) as cle, greatest(0, sum(m.q)) as s
    from (select r.site, r.ean, r.libelle_normalise, r.date_limite, r.quantite as q from dates_courtes_releves r where r.tournee_id = p_tournee and r.annule_le is null
          union all select c.site, c.ean, c.libelle_normalise, c.date_limite, c.delta from dates_courtes_corrections c where c.tournee_id = p_tournee and c.annule_le is null) m
    group by 1) q;
  select y.cle into v_der from (
    select r.cle_idempotence as cle, greatest(r.recu_le, r.annule_le) as h from dates_courtes_releves r where r.tournee_id = p_tournee
    union all select c.cle_idempotence, greatest(c.recu_le, c.annule_le) from dates_courtes_corrections c where c.tournee_id = p_tournee
    union all select x.cle_idempotence, greatest(x.recu_le, x.annule_le) from dates_courtes_retraits x where x.tournee_id = p_tournee) y
    order by y.h desc, y.cle desc limit 1;
  return jsonb_build_object('empreinte', v_emp, 'derniere_operation', coalesce(v_der, ''));
end $$;
revoke all on function dates_courtes_version_tournee_noyau(uuid) from public, anon, authenticated, service_role;

create or replace function dates_courtes_version_tournee(p_tournee uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_site text;
begin
  select t.site into v_site from dates_courtes_tournees t where t.id = p_tournee
    and (dates_courtes_gestion() or t.saisi_par = auth.uid());
  if v_site is null or not exists (select 1 from employees e where e.id = auth.uid() and e.actif and e.site_id = v_site) then
    raise exception 'introuvable : tournée inconnue, ou réservée à la gestion et à son auteur' using errcode = 'P0001';
  end if;
  return dates_courtes_version_tournee_noyau(p_tournee);
end $$;

-- 4. Fonction de clôture : réservée à postgres (pg_cron). Garde de santé : une tournée EN_COURS de plus de 26 h après le passage = alerte.
create or replace function dates_courtes_cloturer_tournees_echues() returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  t record; v_ver jsonb; v_nb integer := 0; v_restantes integer;
begin
  for t in select id from dates_courtes_tournees
            where etat = 'EN_COURS' and saisi_le <= now() - interval '24 hours'
            order by saisi_le
            for update skip locked
  loop
    v_ver := dates_courtes_version_tournee_noyau(t.id);
    update dates_courtes_tournees
       set etat = 'TERMINEE_A_CERTIFIER', terminee_le = now(), terminee_par = null, motif_cloture = 'CLOTURE_AUTO_24H',
           version_empreinte = v_ver ->> 'empreinte', version_derniere_operation = v_ver ->> 'derniere_operation'
     where id = t.id and etat = 'EN_COURS';
    v_nb := v_nb + 1;
  end loop;
  select count(*) into v_restantes from dates_courtes_tournees where etat = 'EN_COURS' and saisi_le <= now() - interval '26 hours';
  if v_restantes > 0 then
    raise warning 'dates_courtes_cloture_auto : % tournée(s) EN_COURS de plus de 26 h restent ouvertes', v_restantes;
  end if;
  return jsonb_build_object('cloturees', v_nb, 'restantes_plus_26h', v_restantes);
end $$;

revoke all on function dates_courtes_cloturer_tournees_echues() from public, anon, authenticated, service_role;
comment on function dates_courtes_cloturer_tournees_echues() is 'Dates courtes : clôture les tournées EN_COURS ouvertes depuis plus de 24 h (motif CLOTURE_AUTO_24H, relevés conservés). Appelée par pg_cron, jamais par un écran.';

-- 4 bis. Suivi des contrôles : la clôture automatique n'a pas d'auteur ; l'historique montre « cloturee_auto » au lieu de perdre l'événement.
create or replace function dates_courtes_suivi_controles(p_du date, p_au date, p_tournee uuid default null) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_site text; v_tz text; v_res jsonb; v_a_certifier integer;
begin
  if auth.uid() is null then raise exception 'non_authentifie : connexion requise' using errcode = 'P0001'; end if;
  if not dates_courtes_gestion() then
    raise exception 'droit_refuse : le suivi des contrôles est réservé au manager, au gérant et au créateur' using errcode = 'P0001';
  end if;
  v_site := current_employee_site_id();
  if v_site is null then raise exception 'compte_inactif : compte inactif ou sans station' using errcode = 'P0001'; end if;
  v_tz := coalesce(nullif((select s.timezone from sites s where s.site_id = v_site), ''), 'America/Martinique');

  if p_tournee is null then
    if p_du is null or p_au is null then raise exception 'valeur_invalide : période requise' using errcode = 'P0001'; end if;
    if p_du > p_au then raise exception 'valeur_invalide : la date de début dépasse la date de fin' using errcode = 'P0001'; end if;
    if p_au - p_du + 1 > 31 then raise exception 'periode_trop_longue : la période ne peut pas dépasser 31 jours' using errcode = 'P0001'; end if;
  elsif not exists (select 1 from dates_courtes_tournees t where t.id = p_tournee and t.site = v_site) then
    raise exception 'introuvable : tournée inconnue pour cette station' using errcode = 'P0001';
  end if;

  select count(*) into v_a_certifier from dates_courtes_tournees t where t.site = v_site and t.etat = 'TERMINEE_A_CERTIFIER';

  with tr as (
    select t.* from dates_courtes_tournees t
    where t.site = v_site
      and ((p_tournee is null and (t.saisi_le at time zone v_tz)::date between p_du and p_au) or t.id = p_tournee)
  ),
  rel as (
    select r.* from dates_courtes_releves r join tr on tr.id = r.tournee_id and tr.site = r.site
  ),
  an0 as (
    select r.tournee_id, r.id as releve_id, 'code_incomplet' as code from rel r where r.annule_le is null and r.ean ~ '^[0-9]{9,11}$'
    union all select r.tournee_id, r.id, 'code_logistique_provisoire' from rel r where r.annule_le is null and r.provisoire
    union all select r.tournee_id, r.id, 'article_texte_libre' from rel r where r.annule_le is null and r.nom_libre is not null
    union all select r.tournee_id, r.id, 'modifiee_apres_cloture' from rel r where r.annule_le is null and (r.rectification or r.recu_apres_cloture)
    union all select c.tournee_id, c.releve_id, 'modifiee_apres_cloture' from dates_courtes_corrections c
      join tr on tr.id = c.tournee_id and tr.site = c.site
      where c.annule_le is null and (c.rectification or c.recu_apres_cloture)
  ),
  -- Une paire (produit, anomalie) ne compte qu'une fois : liste et détail partagent ce compte.
  an_prod as (
    select distinct a.tournee_id, a.releve_id, a.code from an0 a
    where exists (select 1 from rel r where r.id = a.releve_id and r.annule_le is null)
  ),
  an_sans as (
    select distinct a.tournee_id, a.code from an0 a
    where not exists (select 1 from rel r where r.id = a.releve_id and r.annule_le is null)
  ),
  liste as (
    select tr.id,
           coalesce(tr.nom, 'Contrôle DLC · ' || coalesce(nullif(left(btrim(a.nom), 30), ''), 'équipe') || ' · ' || to_char(tr.saisi_le at time zone v_tz, 'DD/MM')) as nom,
           a.nom as auteur,
           tr.etat,
           to_char(tr.saisi_le at time zone v_tz, 'YYYY-MM-DD') as jour,
           to_char(tr.saisi_le at time zone v_tz, 'HH24:MI') as debut,
           to_char(tr.terminee_le at time zone v_tz, 'HH24:MI') as fin,
           tr.saisi_le,
           ea.nom as annulee_par, to_char(tr.annulee_le at time zone v_tz, 'HH24:MI') as annulee_a, tr.motif_annulation,
           (select count(*) from rel r where r.tournee_id = tr.id and r.annule_le is null) as produits,
           (select count(*) from rel r where r.tournee_id = tr.id and r.annule_le is not null and r.motif_annulation like 'Tournée annulée : %') as produits_annules,
           (select count(*) from an_prod where an_prod.tournee_id = tr.id) + (select count(*) from an_sans where an_sans.tournee_id = tr.id) as anomalies
    from tr left join employees a on a.id = tr.saisi_par left join employees ea on ea.id = tr.annulee_par
  )
  select case when p_tournee is null then
    jsonb_build_object(
      'a_certifier_total', v_a_certifier,
      'tournees', coalesce((select jsonb_agg(jsonb_build_object(
          'id', l.id, 'nom', l.nom, 'auteur', l.auteur, 'etat', l.etat, 'jour', l.jour, 'debut', l.debut, 'fin', l.fin,
          'produits', l.produits, 'produits_annules', l.produits_annules, 'anomalies', l.anomalies,
          'annulee_par', l.annulee_par, 'annulee_a', l.annulee_a, 'motif_annulation', l.motif_annulation)
        order by case l.etat when 'TERMINEE_A_CERTIFIER' then 1 when 'CORRECTION_DEMANDEE' then 2 when 'EN_COURS' then 3 when 'CERTIFIEE' then 4 else 5 end, l.saisi_le desc) from liste l), '[]'::jsonb))
  else
    (select jsonb_build_object(
      'tournee', jsonb_build_object('motif_cloture', tr.motif_cloture, 'id', l.id, 'nom', l.nom, 'auteur', l.auteur, 'etat', l.etat, 'jour', l.jour, 'debut', l.debut, 'fin', l.fin,
                 'produits', l.produits, 'produits_annules', l.produits_annules, 'anomalies', l.anomalies,
                 'annulee_par', l.annulee_par, 'annulee_a', l.annulee_a, 'motif_annulation', l.motif_annulation),
      'produits', coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'libelle', coalesce(r.nom_libre, r.libelle_vu, r.libelle_normalise, r.ean), 'ean', r.ean,
          'date_limite', r.date_limite, 'quantite', r.quantite,
          'anomalies', coalesce((select jsonb_agg(an_prod.code order by an_prod.code) from an_prod where an_prod.releve_id = r.id), '[]'::jsonb))
          order by r.date_limite, r.saisi_le) from rel r where r.tournee_id = l.id and r.annule_le is null), '[]'::jsonb),
      'produits_annules', coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'libelle', coalesce(r.nom_libre, r.libelle_vu, r.libelle_normalise, r.ean), 'ean', r.ean,
          'date_limite', r.date_limite, 'quantite', r.quantite)
          order by r.date_limite, r.saisi_le) from rel r where r.tournee_id = l.id and r.annule_le is not null and r.motif_annulation like 'Tournée annulée : %'), '[]'::jsonb),
      'anomalies_sans_produit', coalesce((select jsonb_agg(an_sans.code order by an_sans.code) from an_sans where an_sans.tournee_id = l.id), '[]'::jsonb),
      'historique', coalesce((select jsonb_agg(h order by h ->> 'le') from (
          select jsonb_build_object('type', 'commencee', 'le', tr.saisi_le, 'hhmm', l.debut, 'jour', l.jour, 'par', l.auteur) as h
          union all
          select jsonb_build_object('type', 'terminee', 'le', tr.terminee_le, 'hhmm', l.fin, 'jour', to_char(tr.terminee_le at time zone v_tz, 'YYYY-MM-DD'), 'par', e.nom)
            from employees e where e.id = tr.terminee_par and tr.terminee_le is not null
          union all
          select jsonb_build_object('type', 'cloturee_auto', 'le', tr.terminee_le, 'hhmm', l.fin, 'jour', to_char(tr.terminee_le at time zone v_tz, 'YYYY-MM-DD'), 'motif', tr.motif_cloture)
           where tr.terminee_par is null and tr.motif_cloture is not null and tr.terminee_le is not null
          union all
          select jsonb_build_object('type', 'annulee', 'le', tr.annulee_le, 'hhmm', l.annulee_a, 'jour', to_char(tr.annulee_le at time zone v_tz, 'YYYY-MM-DD'),
                 'par', l.annulee_par, 'motif', tr.motif_annulation) where tr.annulee_le is not null
          union all
          select jsonb_build_object('type', 'renommee', 'le', rn.renomme_le, 'hhmm', to_char(rn.renomme_le at time zone v_tz, 'HH24:MI'),
                 'jour', to_char(rn.renomme_le at time zone v_tz, 'YYYY-MM-DD'), 'par', e.nom, 'ancien', rn.ancien_nom, 'nouveau', rn.nouveau_nom)
            from dates_courtes_renommages_tournee rn left join employees e on e.id = rn.renomme_par where rn.tournee_id = tr.id and rn.site = v_site
          union all
          select jsonb_build_object('type', 'certifiee', 'le', c.certifiee_le, 'hhmm', to_char(c.certifiee_le at time zone v_tz, 'HH24:MI'),
                 'jour', to_char(c.certifiee_le at time zone v_tz, 'YYYY-MM-DD'), 'par', e.nom, 'observations', c.observations)
            from dates_courtes_certifications c left join employees e on e.id = c.certifiee_par where c.tournee_id = tr.id and c.site = v_site
          union all
          select jsonb_build_object('type', 'correction_demandee', 'le', d.demandee_le, 'hhmm', to_char(d.demandee_le at time zone v_tz, 'HH24:MI'),
                 'jour', to_char(d.demandee_le at time zone v_tz, 'YYYY-MM-DD'), 'par', e.nom, 'motif', d.motif, 'produits', cardinality(d.releves_vises), 'reponse', d.reponse)
            from dates_courtes_demandes_correction d left join employees e on e.id = d.demandee_par where d.tournee_id = tr.id and d.site = v_site
        ) x), '[]'::jsonb))
     from liste l join tr on tr.id = l.id)
  end into v_res;
  return v_res;
end $$;

revoke all on function dates_courtes_suivi_controles(date, date, uuid) from public, anon, authenticated, service_role;
grant execute on function dates_courtes_suivi_controles(date, date, uuid) to authenticated;

comment on function dates_courtes_suivi_controles(date, date, uuid) is 'Dates courtes lot 3 : suivi des contrôles DLC pour la gestion de la station. Sans p_tournee : liste de la période (31 jours au plus) et nombre de tournées à certifier ; avec p_tournee : détail (produits, anomalies déduites du stocké, historique). security invoker, lecture seule. Lot B : état « Annulée » (auteur, heure, motif). Clôture automatique 24 h : événement cloturee_auto, sans auteur.';

-- 5. Job pg_cron horaire : NON planifié ici. L'activation en Production exige le GO distinct du gérant ; voir la fiche CLOTURE-AUTOMATIQUE-TOURNEES-24H.
--    Activer :     select cron.schedule('dates_courtes_cloture_auto_24h', '5 * * * *', $$select public.dates_courtes_cloturer_tournees_echues()$$);
--    Désactiver :  select cron.unschedule('dates_courtes_cloture_auto_24h');
