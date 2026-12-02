-- Le créateur peut poser un code provisoire à un gérant, partout (Test comme Production).
-- Décision du gérant du 01/12/2026, Guardian #409 7330587806 : « le créateur peut poser un code provisoire à un gérant,
-- partout, sur Test comme en Production. Ce n'est pas limité à Test, ni conditionné au consentement de la station.
-- La route D est abandonnée. » Complément Guardian 7330624367 : la route D n'est qu'une alternative documentée.
--
-- 1. auteur_autorise : le créateur actif peut cibler un gérant, toujours d'un site existant, jamais lui-même.
--    Inchangé : un manager ne touche pas un gérant ; un compte créateur reste interdit comme cible ;
--    la clause « acces_createur_autorise » reste exigée pour les autres cibles du créateur (hors gérant).
-- 2. Traçabilité obligatoire (doctrine du 29/11 : la traçabilité est permanente, informer le gérant ne bloque jamais) :
--    chaque pose de code à un gérant par le créateur écrit, dans le journal existant nexus_connexion.journal,
--    l'événement `code_gerant_pose_par_createur` (auteur, cible, site, heure) ; aucune table neuve.
--    equipe_pour expose ces événements dans la supervision du gérant (clé `poses_createur`).
-- 3. Aucun droit élargi : service_role seulement (bloc de droits repris en fin de fichier).
-- Retour : supabase/retours/20261201180000_retour_connexion_createur_pose_code_gerant.sql.
-- Test seulement. La Production exige un GO distinct du gérant.

create or replace function nexus_connexion.auteur_autorise(p_par uuid, p_cible uuid) returns boolean
language sql stable security definer set search_path = nexus_connexion, public, pg_temp as
$$
  select p_par is not null and p_cible is not null and p_par <> p_cible
    and exists (
      select 1 from public.employees cible
      join public.employees auteur on true
      where cible.id = p_cible and auteur.id = p_par
        and auteur.actif is true
        and coalesce(cible.est_createur, false) is false
        and (
              (auteur.role = 'gerant'  and auteur.site_id = cible.site_id and cible.role <> 'gerant')
           or (auteur.role = 'manager' and auteur.site_id = cible.site_id and cible.role not in ('manager','gerant'))
           or (auteur.est_createur is true and cible.role not in ('manager','gerant')
               and exists (select 1 from public.sites s where s.site_id = cible.site_id and s.acces_createur_autorise is true))
           or (auteur.est_createur is true and cible.role = 'gerant'
               and exists (select 1 from public.sites s where s.site_id = cible.site_id))
        )
    )
$$;

create or replace function nexus_connexion.reinitialiser_code(p_user_id uuid, p_hash text, p_version int, p_par uuid) returns jsonb
language plpgsql volatile security definer set search_path = nexus_connexion, public, pg_temp as
$$
declare v_cible public.employees%rowtype; v_auteur public.employees%rowtype;
begin
  if not nexus_connexion.auteur_autorise(p_par, p_user_id) then
    insert into nexus_connexion.journal (user_id, evenement, detail) values (p_user_id, 'auteur_refuse', jsonb_build_object('action','reinitialiser_code','par', p_par));
    return jsonb_build_object('ok', false, 'motif', 'auteur_refuse');
  end if;
  perform nexus_connexion.poser_code(p_user_id, p_hash, 'code_temporaire_requis', p_version);
  insert into nexus_connexion.journal (user_id, evenement, detail) values (p_user_id, 'code_reinitialise', jsonb_build_object('par', p_par));
  select * into v_cible from public.employees where id = p_user_id;
  select * into v_auteur from public.employees where id = p_par;
  if v_auteur.est_createur is true and v_cible.role = 'gerant' then
    insert into nexus_connexion.journal (user_id, evenement, detail)
      values (p_user_id, 'code_gerant_pose_par_createur',
              jsonb_build_object('par', p_par, 'cible', p_user_id, 'site_id', v_cible.site_id));
  end if;
  return jsonb_build_object('ok', true);
end $$;

drop function if exists nexus_connexion.equipe_pour(uuid);
create function nexus_connexion.equipe_pour(p_par uuid) returns jsonb
language plpgsql volatile security definer set search_path = nexus_connexion, public, pg_temp as
$$
declare auteur public.employees%rowtype; lignes jsonb; poses jsonb;
begin
  select * into auteur from public.employees where id = p_par;
  if not found or auteur.actif is not true
     or not (auteur.role in ('manager','gerant') or auteur.est_createur is true) then
    insert into nexus_connexion.journal (user_id, evenement, detail)
      values (p_par, 'auteur_refuse', jsonb_build_object('action','lister_equipe','par', p_par));
    return jsonb_build_object('ok', false, 'motif', 'auteur_refuse');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', e.id, 'nom', e.nom, 'site_id', e.site_id,
           'etat', case when c.a_deverrouiller is true then 'verrouille'
                        when c.etat = 'code_temporaire_requis' then 'code_temporaire' else 'normal' end,
           'a_deverrouiller', coalesce(c.a_deverrouiller, false)) order by e.nom), '[]'::jsonb)
    into lignes
    from public.employees e
    left join nexus_connexion.compte c on c.user_id = e.id
   where e.actif is true and nexus_connexion.auteur_autorise(p_par, e.id);
  -- Supervision : les poses de code faites par le créateur à un gérant (les 20 dernières). Un gérant voit celles qui le
  -- visent ; un créateur voit les siennes. Information seule : elle ne bloque jamais rien.
  select coalesce(jsonb_agg(x.o order by x.at desc), '[]'::jsonb) into poses
    from (select j.at, jsonb_build_object('at', j.at, 'par', j.detail->>'par', 'cible', j.detail->>'cible',
                                          'site_id', j.detail->>'site_id') as o
            from nexus_connexion.journal j
           where j.evenement = 'code_gerant_pose_par_createur'
             and (j.user_id = p_par or (auteur.est_createur is true and j.detail->>'par' = p_par::text))
           order by j.at desc limit 20) x;
  return jsonb_build_object('ok', true, 'equipe', lignes, 'poses_createur', poses);
end $$;

do $g$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'nexus_connexion' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $g$;
