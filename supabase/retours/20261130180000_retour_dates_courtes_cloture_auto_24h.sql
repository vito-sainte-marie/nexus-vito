-- Retour arrière de 20261130180000 (clôture automatique des tournées Dates courtes après 24 h).
-- NOTE (décision Guardian) : une fois le job ACTIF et des tournées closes automatiquement, le retour arrière
-- est `select cron.unschedule('dates_courtes_cloture_auto_24h');` en GARDANT les données ; on ne rejoue pas ce fichier
-- (sa garde le refuserait). Le retour complet ci-dessous ne vaut que tant qu'aucune tournée n'a été close automatiquement.
-- À jouer avec ON_ERROR_STOP=1, dans cet ordre, APRÈS avoir désactivé le job s'il a été activé :
--   select cron.unschedule('dates_courtes_cloture_auto_24h');   -- sans effet si le job n'a jamais été planifié
-- Perte : le motif de clôture automatique. Les relevés, corrections et certifications ne sont pas touchés.
-- Garde : le retour s'arrête si une tournée a déjà été close automatiquement (terminee_par nul), car l'ancienne
-- contrainte exige un auteur ; ces tournées doivent alors être traitées par le gérant avant tout retour.
do $retour$
begin
  if exists (select 1 from public.dates_courtes_tournees where motif_cloture is not null) then
    raise exception 'retour refusé : des tournées ont été closes automatiquement (motif_cloture renseigné)';
  end if;
end $retour$;

-- 1. Fonctions de la clôture automatique.
drop function if exists public.dates_courtes_cloturer_tournees_echues();

-- 2. Ancienne définition de dates_courtes_version_tournee (lot 1), puis retrait du noyau.
create or replace function dates_courtes_version_tournee(p_tournee uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_site text; v_emp text; v_der text;
begin
  select t.site into v_site from dates_courtes_tournees t where t.id = p_tournee
    and (dates_courtes_gestion() or t.saisi_par = auth.uid());
  if v_site is null or not exists (select 1 from employees e where e.id = auth.uid() and e.actif and e.site_id = v_site) then
    raise exception 'introuvable : tournée inconnue, ou réservée à la gestion et à son auteur' using errcode = 'P0001';
  end if;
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
drop function if exists public.dates_courtes_version_tournee_noyau(uuid);

-- 3. Ancienne définition de dates_courtes_suivi_controles (lot B, sans l'événement cloturee_auto). Droits inchangés.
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
      'tournee', jsonb_build_object('id', l.id, 'nom', l.nom, 'auteur', l.auteur, 'etat', l.etat, 'jour', l.jour, 'debut', l.debut, 'fin', l.fin,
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
comment on function dates_courtes_suivi_controles(date, date, uuid) is 'Dates courtes lot 3 : suivi des contrôles DLC pour la gestion de la station. Sans p_tournee : liste de la période (31 jours au plus) et nombre de tournées à certifier ; avec p_tournee : détail (produits, anomalies déduites du stocké, historique). security invoker, lecture seule. Lot B : état « Annulée » (auteur, heure, motif).';

-- 4. Contrainte de clôture du lot B (sans motif_cloture), puis retrait de la colonne et de sa contrainte.
alter table public.dates_courtes_tournees drop constraint if exists dates_courtes_tournees_cloture;
alter table public.dates_courtes_tournees add constraint dates_courtes_tournees_cloture check (
  (etat = 'EN_COURS' and terminee_par is null and terminee_le is null and version_empreinte is null
     and annulee_le is null and annulee_par is null and motif_annulation is null)
  or (etat in ('TERMINEE_A_CERTIFIER', 'CERTIFIEE', 'CORRECTION_DEMANDEE') and terminee_par is not null and terminee_le is not null and version_empreinte is not null
     and annulee_le is null and annulee_par is null and motif_annulation is null)
  or (etat = 'ANNULEE' and annulee_le is not null and annulee_par is not null and char_length(btrim(coalesce(motif_annulation, ''))) between 3 and 200
     and ((terminee_par is null and terminee_le is null and version_empreinte is null)
          or (terminee_par is not null and terminee_le is not null and version_empreinte is not null)))
);
alter table public.dates_courtes_tournees drop constraint if exists dates_courtes_tournees_motif_cloture_valide;
alter table public.dates_courtes_tournees drop column if exists motif_cloture;
