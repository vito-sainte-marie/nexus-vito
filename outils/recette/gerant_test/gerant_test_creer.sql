-- Compte « Gérant Test » — TEST UNIQUEMENT (décision du gérant, Guardian #409 7329221546).
-- Aucun code, aucun hash, aucun paramètre : le compte naît en état `code_temporaire_requis` sans code_hash,
-- donc personne ne peut s'y connecter tant que le Créateur n'a pas posé un code temporaire (reinitialiser_code,
-- jamais affiché) et que le gérant n'a pas choisi le sien (changer_code). Le mot de passe Auth est aléatoire et
-- jeté : il est recalculé à la première connexion par la fonction `connexion`.
-- Idempotent : refuse de recréer si le compte existe. Refuse de tourner hors Test.
do $c$
declare v_id uuid := gen_random_uuid(); v_email text; v_n int;
begin
  if not exists (select 1 from public.sites where site_id = 'nexus-station-test')
    then raise exception 'refus : site nexus-station-test absent, ce n''est pas la base de Test'; end if;
  if exists (select 1 from public.employees where username = 'gerant-test' or lower(btrim(nom)) = lower('Gérant Test'))
    then raise exception 'refus : un compte Gérant Test existe déjà'; end if;
  -- Prénom unique sur tout NEXUS (règle du gérant) : même contrôle que outils/controle-prenom-unique.sql,
  -- tous sites, employés actifs ou comptes de test, casse et accents ignorés.
  if exists (select 1 from public.employees e
      where (e.actif = true or e.compte_test = true)
        and lower(regexp_replace(btrim(translate(e.nom, 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g'))
          = lower(regexp_replace(btrim(translate('Gérant Test', 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ', 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY')), '\s+', ' ', 'g')))
    then raise exception 'refus : ce prénom existe déjà, ajoutez une initiale'; end if;

  -- Lot S3 : l'index unique employees_prenom_connexion_unique refuse aussi un doublon que le contrôle n'aurait
  -- pas vu (deux créations qui se croisent). Son erreur 23505 est traduite en clair.
  begin
    insert into public.employees (id, username, nom, role, actif, est_createur, site_id, compte_test)
    values (v_id, 'gerant-test', 'Gérant Test', 'gerant', true, false, 'nexus-station-test', true);
  exception when unique_violation then
    raise exception 'refus : Ce prénom est déjà utilisé sur NEXUS. Ajoutez une initiale, par exemple « Élodie B. ».';
  end;

  v_email := public.nexus_connexion_email_de(v_id);
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      crypt(encode(gen_random_bytes(32), 'hex'), gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), now(), now(), now());
  insert into nexus_connexion.compte (user_id, etat) values (v_id, 'code_temporaire_requis');

  if v_email !~ '^[0-9a-f]{32}@vito-nexus\.local$' then raise exception 'adresse Auth non conforme'; end if;
  select count(*) into v_n from nexus_connexion.compte where user_id = v_id and etat = 'code_temporaire_requis' and code_hash is null;
  if v_n <> 1 then raise exception 'compte non conforme'; end if;
  raise notice 'Gérant Test créé (aucun code posé).';
end $c$;
select e.username, e.role, e.site_id, e.compte_test, c.etat, c.code_hash is null as sans_code
from public.employees e join nexus_connexion.compte c on c.user_id = e.id where e.username = 'gerant-test';
