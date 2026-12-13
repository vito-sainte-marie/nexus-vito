-- PULSE-03b : épreuve des droits et de la RLS de public.preferences_utilisateur. À jouer sur Test (puis en Production par Guardian, après la migration).
-- Tout est annulé à la fin : le bloc lève volontairement une exception dont le message porte le résultat.
-- Attendu : A insère la sienne: ok; A insère pour B: refuse; favoris non tableau: refuse; neuf favoris: refuse; B voit 0 ligne(s); B modifie A: 0; B supprime A: 0; anon lit: refuse; A retrouve la sienne intacte: 1
do $$
declare a uuid; b uuid; r text := ''; n int;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  if a is null or b is null then raise exception 'EPREUVE: moins de deux utilisateurs'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.preferences_utilisateur(user_id, favoris) values (a, '["mod-brief"]');
  r := r || 'A insere la sienne: ok; ';
  begin insert into public.preferences_utilisateur(user_id, favoris) values (b, '[]'); r := r || 'A insere pour B: ECHEC DE GARDE; ';
  exception when others then r := r || 'A insere pour B: refuse; '; end;
  begin insert into public.preferences_utilisateur(user_id, favoris) values (gen_random_uuid(), '{}'); r := r || 'favoris non tableau: ECHEC; ';
  exception when others then r := r || 'favoris non tableau: refuse; '; end;
  begin update public.preferences_utilisateur set favoris = '[1,2,3,4,5,6,7,8,9]' where user_id = a; r := r || 'neuf favoris: ECHEC; ';
  exception when others then r := r || 'neuf favoris: refuse; '; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.preferences_utilisateur; r := r || 'B voit ' || n || ' ligne(s); ';
  update public.preferences_utilisateur set favoris = '[]' where user_id = a; get diagnostics n = row_count; r := r || 'B modifie A: ' || n || '; ';
  delete from public.preferences_utilisateur where user_id = a; get diagnostics n = row_count; r := r || 'B supprime A: ' || n || '; ';
  reset role; set local role anon;
  begin select count(*) into n from public.preferences_utilisateur; r := r || 'anon lit: ECHEC; ';
  exception when others then r := r || 'anon lit: refuse; '; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.preferences_utilisateur where favoris = '["mod-brief"]'; r := r || 'A retrouve la sienne intacte: ' || n;
  reset role;
  raise exception 'RESULTAT (annule) : %', r;
end $$;
-- Mutant (joué à part) : remplacer la politique de lecture par `using (true)` ; B doit alors voir la ligne de A (1), preuve que l'épreuve mord.
