-- Recette 20261201180000 : le créateur pose un code provisoire à un gérant (Guardian #409 7330587806, 01/12/2026).
-- Test uniquement ; la transaction est annulée (RAISE final), aucun résidu.
-- Attendu : G1 true, G1b ok + événement journalisé (1), G2 false, G3 false, G4 false, G5 false,
-- G5b refus (ok=false, motif auteur_refuse), G6 supervision du gérant : 1 pose visible, G7 manager refusé (aucun événement de pose).
do $t$
declare
  mgr uuid := '28810f30-8182-4126-920f-051a4c7cb596'; crea uuid := '794c3e91-c9ec-48f8-b7be-f7b97c483d40';
  ger uuid := gen_random_uuid(); crea2 uuid := gen_random_uuid(); fantome uuid := gen_random_uuid();
  v_site text; r text := ''; h text; j jsonb; n int;
begin
  if not exists (select 1 from public.sites where site_id = 'nexus-station-test')
    then raise exception 'refus : ce n''est pas la base de Test'; end if;
  select site_id into v_site from public.employees where id = mgr;
  h := extensions.crypt('Zx9test', extensions.gen_salt('bf', 6));
  insert into public.employees (id, username, nom, role, actif, est_createur, site_id, compte_test)
    values (ger, 'gerant-recette-tmp', 'Gérant Recette Tmp', 'gerant', true, false, v_site, true);
  insert into public.employees (id, username, nom, role, actif, est_createur, site_id, compte_test)
    values (crea2, 'createur-recette-tmp', 'Créateur Recette Tmp', 'caissier', true, true, v_site, true);
  insert into nexus_connexion.compte (user_id, etat) values (ger, 'code_temporaire_requis');

  r := r || 'G1 ' || nexus_connexion.auteur_autorise(crea, ger) || E'\n';
  j := nexus_connexion.reinitialiser_code(ger, h, 1, crea);
  select count(*) into n from nexus_connexion.journal
   where evenement = 'code_gerant_pose_par_createur' and user_id = ger
     and detail->>'par' = crea::text and detail->>'cible' = ger::text and detail->>'site_id' = v_site and at is not null;
  r := r || 'G1b ' || (j->>'ok') || ' evenements=' || n || E'\n';
  r := r || 'G2 ' || nexus_connexion.auteur_autorise(mgr, ger) || E'\n';
  r := r || 'G3 ' || nexus_connexion.auteur_autorise(crea, crea2) || E'\n';
  r := r || 'G4 ' || nexus_connexion.auteur_autorise(crea, crea) || E'\n';
  r := r || 'G5 ' || nexus_connexion.auteur_autorise(crea, fantome) || E'\n';
  j := nexus_connexion.reinitialiser_code(fantome, h, 1, crea);
  r := r || 'G5b ' || (j->>'ok') || ' ' || coalesce(j->>'motif','') || E'\n';
  j := nexus_connexion.equipe_pour(ger);
  r := r || 'G6 poses=' || jsonb_array_length(j->'poses_createur') || E'\n';
  j := nexus_connexion.reinitialiser_code(ger, h, 1, mgr);
  select count(*) into n from nexus_connexion.journal where evenement = 'code_gerant_pose_par_createur' and user_id = ger;
  r := r || 'G7 ' || (j->>'ok') || ' evenements=' || n || E'\n';
  raise exception E'RESULTAT\n%', r;
end $t$;
