-- Retour arrière de 20261201180000 (le créateur pose un code provisoire à un gérant).
-- Rend à auteur_autorise sa définition 4b (20261126220000), à reinitialiser_code sa définition 2c (20261126140000)
-- et à equipe_pour sa définition 4b (sans la clé `poses_createur`).
-- Perte : la possibilité, pour le créateur, de cibler un gérant ; l'événement `code_gerant_pose_par_createur`
-- n'est plus écrit. Les événements déjà journalisés RESTENT (journal append-only, jamais effacé par ce fichier).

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
        )
    )
$$;

create or replace function nexus_connexion.reinitialiser_code(p_user_id uuid, p_hash text, p_version int, p_par uuid) returns jsonb
language plpgsql volatile security definer set search_path = nexus_connexion, public, pg_temp as
$$
begin
  if not nexus_connexion.auteur_autorise(p_par, p_user_id) then
    insert into nexus_connexion.journal (user_id, evenement, detail) values (p_user_id, 'auteur_refuse', jsonb_build_object('action','reinitialiser_code','par', p_par));
    return jsonb_build_object('ok', false, 'motif', 'auteur_refuse');
  end if;
  perform nexus_connexion.poser_code(p_user_id, p_hash, 'code_temporaire_requis', p_version);
  insert into nexus_connexion.journal (user_id, evenement, detail) values (p_user_id, 'code_reinitialise', jsonb_build_object('par', p_par));
  return jsonb_build_object('ok', true);
end $$;

drop function if exists nexus_connexion.equipe_pour(uuid);
create function nexus_connexion.equipe_pour(p_par uuid) returns jsonb
language plpgsql volatile security definer set search_path = nexus_connexion, public, pg_temp as
$$
declare auteur public.employees%rowtype; lignes jsonb;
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
  return jsonb_build_object('ok', true, 'equipe', lignes);
end $$;

do $g$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'nexus_connexion' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $g$;
