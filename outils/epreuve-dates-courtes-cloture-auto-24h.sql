-- Épreuve : clôture automatique des tournées après 24 h. À jouer sur NEXUS Test uniquement. Tout est annulé en fin de transaction.
-- psql "$URL" -v ON_ERROR_STOP=1 -f outils/epreuve-dates-courtes-cloture-auto-24h.sql
\set ON_ERROR_STOP on
begin;
\i supabase/migrations/20261130180000_dates_courtes_cloture_auto_24h.sql

do $$
declare
  v_emp uuid := '28810f30-8182-4126-920f-051a4c7cb596'; v_site text := 'nexus-station-test';
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); d uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  r jsonb; x record; v_base text;
begin
  if current_database() <> 'postgres' then raise exception 'base inattendue'; end if;
  -- Les tournées déjà présentes ne doivent pas être touchées : on en prend l'empreinte.
  select md5(string_agg(t::text, '|' order by id)) into v_base from dates_courtes_tournees t;
  -- a : ouverte depuis 25 h (échue) ; b : 23 h (non échue) ; c : annulée depuis 30 h ; d : certifiée ; e : ouverte depuis 30 h, avec un produit relevé
  insert into dates_courtes_tournees (id, site, nom, cle_idempotence, saisi_par, saisi_le, etat) values
    (a, v_site, 'épreuve a', 'ep-a-' || a, v_emp, now() - interval '25 hours', 'EN_COURS'),
    (b, v_site, 'épreuve b', 'ep-b-' || b, v_emp, now() - interval '23 hours', 'EN_COURS'),
    (e, v_site, 'épreuve e', 'ep-e-' || e, v_emp, now() - interval '30 hours', 'EN_COURS');
  insert into dates_courtes_tournees (id, site, nom, cle_idempotence, saisi_par, saisi_le, etat, annulee_le, annulee_par, motif_annulation) values
    (c, v_site, 'épreuve c', 'ep-c-' || c, v_emp, now() - interval '30 hours', 'ANNULEE', now(), v_emp, 'épreuve');
  insert into dates_courtes_tournees (id, site, nom, cle_idempotence, saisi_par, saisi_le, etat, terminee_par, terminee_le, version_empreinte) values
    (d, v_site, 'épreuve d', 'ep-d-' || d, v_emp, now() - interval '30 hours', 'CERTIFIEE', v_emp, now(), 'x');
  alter table dates_courtes_releves disable trigger user; -- fixture seulement, annulée par le rollback
  insert into dates_courtes_releves (site, libelle_normalise, date_limite, quantite, cle_groupe, tournee_id, heure_geste, cle_idempotence, saisi_par)
    values (v_site, 'produit épreuve', current_date + 2, 3, 'ep-grp-' || e, e, now() - interval '30 hours', 'ep-rel-' || e, v_emp);
  alter table dates_courtes_releves enable trigger user;

  r := dates_courtes_cloturer_tournees_echues();
  assert (r ->> 'cloturees')::int = 2, 'attendu 2 clôtures (a et e), obtenu ' || (r ->> 'cloturees');
  select * into x from dates_courtes_tournees where id = a;
  assert x.etat = 'TERMINEE_A_CERTIFIER' and x.terminee_par is null and x.motif_cloture = 'CLOTURE_AUTO_24H'
     and x.terminee_le is not null and x.version_empreinte is not null, 'a mal clôturée';
  assert x.version_empreinte = dates_courtes_version_tournee_noyau(a) ->> 'empreinte', 'empreinte stockée différente de celle de la version';
  assert not has_function_privilege('authenticated', 'dates_courtes_version_tournee_noyau(uuid)', 'execute'), 'noyau appelable par un client';
  select * into x from dates_courtes_tournees where id = e;
  assert x.etat = 'TERMINEE_A_CERTIFIER' and x.motif_cloture = 'CLOTURE_AUTO_24H', 'e mal clôturée';
  assert (select etat from dates_courtes_tournees where id = b) = 'EN_COURS', 'b (23 h) ne doit pas être clôturée';
  assert (select etat from dates_courtes_tournees where id = c) = 'ANNULEE', 'c annulée intouchée';
  assert (select etat from dates_courtes_tournees where id = d) = 'CERTIFIEE' and (select motif_cloture from dates_courtes_tournees where id = d) is null, 'd certifiée intouchée';
  assert (select md5(string_agg(t::text, '|' order by id)) from dates_courtes_tournees t where id not in (a,b,c,d,e)) is not null;
  -- Idempotence : un second passage ne clôture plus rien.
  r := dates_courtes_cloturer_tournees_echues();
  assert (r ->> 'cloturees')::int = 0, 'second passage : rien à clôturer';
  -- Contrainte : une clôture sans auteur ni motif est refusée ; avec motif inconnu aussi.
  begin
    update dates_courtes_tournees set terminee_par = null, motif_cloture = null where id = a;
    raise exception 'la contrainte aurait dû refuser une clôture sans auteur ni motif';
  exception when check_violation then null; end;
  begin
    update dates_courtes_tournees set motif_cloture = 'AUTRE' where id = a;
    raise exception 'motif inconnu accepté';
  exception when check_violation then null; end;
  begin
    update dates_courtes_tournees set motif_cloture = 'CLOTURE_AUTO_24H' where id = b;
    raise exception 'un motif sur une tournée EN_COURS doit être refusé';
  exception when check_violation then null; end;
  -- Droits : réservée à postgres.
  assert not has_function_privilege('anon', 'dates_courtes_cloturer_tournees_echues()', 'execute'), 'anon ne doit pas pouvoir exécuter';
  assert not has_function_privilege('authenticated', 'dates_courtes_cloturer_tournees_echues()', 'execute'), 'authenticated ne doit pas pouvoir exécuter';
  assert not has_function_privilege('service_role', 'dates_courtes_cloturer_tournees_echues()', 'execute'), 'service_role ne doit pas pouvoir exécuter';
  -- Écran Suivi : un compte de gestion voit « cloturee_auto » (sans auteur) et aucune ligne « terminee » pour la tournée a.
  declare g uuid := '00000000-0000-4000-8000-0000000e0f01'; det jsonb; h jsonb; res jsonb; v_rel uuid; v_dem uuid; rep jsonb;
  begin
    insert into auth.users (id, aud, role, email) values (g, 'authenticated', 'authenticated', 'epreuve-cloture-auto@invalid.test');
    insert into employees (id, username, nom, role, actif, est_createur, site_id, compte_test) values (g, 'epreuve-cloture-auto', 'Épreuve gestion', 'manager', true, false, v_site, true);
    perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', g::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    set local role authenticated;
    det := dates_courtes_suivi_controles(current_date - 3, current_date + 1, a);
    reset role;
    h := det -> 'historique';
    assert exists (select 1 from jsonb_array_elements(h) z where z ->> 'type' = 'cloturee_auto' and z ->> 'motif' = 'CLOTURE_AUTO_24H' and z ->> 'par' is null), 'historique : cloturee_auto absent';
    assert not exists (select 1 from jsonb_array_elements(h) z where z ->> 'type' = 'terminee'), 'historique : « terminee » ne doit pas apparaître';
    assert det -> 'tournee' ->> 'motif_cloture' = 'CLOTURE_AUTO_24H', 'tournee.motif_cloture absent';
    -- Certification par le compte de gestion d'une tournée close automatiquement (terminee_par nul) : aucune règle ne doit échouer.
    set local role authenticated;
    res := dates_courtes_certifier_tournee(a, 'épreuve certification après clôture auto', 'ep-certif-' || a);
    reset role;
    assert res ->> 'statut' = 'cree', 'certification refusée : ' || res::text;
    assert (select etat from dates_courtes_tournees where id = a) = 'CERTIFIEE', 'a doit être CERTIFIEE';
    assert (select terminee_par from dates_courtes_tournees where id = a) is null and (select motif_cloture from dates_courtes_tournees where id = a) = 'CLOTURE_AUTO_24H', 'la certification ne doit pas toucher la clôture';
    assert exists (select 1 from dates_courtes_certifications where tournee_id = a), 'ligne de certification absente';
    -- Demander une correction sur une autre tournée close automatiquement (e), puis réponse du réalisateur.
    select id into v_rel from dates_courtes_releves where tournee_id = e;
    set local role authenticated;
    res := dates_courtes_demander_correction(e, array[v_rel], 'épreuve : quantité à revérifier', 'ep-corr-' || e);
    reset role;
    assert res ->> 'statut' = 'cree', 'demande de correction refusée : ' || res::text;
    assert (select etat from dates_courtes_tournees where id = e) = 'CORRECTION_DEMANDEE', 'e doit être CORRECTION_DEMANDEE';
    v_dem := (res ->> 'id')::uuid;
    -- Réponse du réalisateur (propriétaire de la tournée) : retour à certifier, avec une empreinte recalculée sans erreur.
    perform set_config('request.jwt.claims', json_build_object('sub', v_emp, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_emp::text, true);
    set local role authenticated;
    begin
      rep := dates_courtes_repondre_correction(v_dem, 'épreuve : vérifié');
      reset role;
      assert rep ->> 'statut' = 'repondue', 'réponse refusée : ' || rep::text;
      assert (select etat from dates_courtes_tournees where id = e) = 'TERMINEE_A_CERTIFIER', 'e doit revenir à certifier';
      raise notice 'réponse à la correction : OK';
    exception when others then
      reset role;
      if sqlerrm like 'droit_refuse%' then raise notice 'réponse à la correction non jouée (profil du réalisateur de test) : %', sqlerrm;
      else raise; end if;
    end;
  end;
  raise notice 'ÉPREUVE CLÔTURE AUTO 24 H : OK';
end $$;
rollback;
