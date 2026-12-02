-- Suppression du compte « Gérant Test » — TEST UNIQUEMENT. Refuse tout autre compte.
do $d$
declare v_id uuid; n int;
begin
  select id into v_id from public.employees
   where username = 'gerant-test' and role = 'gerant' and compte_test = true and site_id = 'nexus-station-test';
  if v_id is null then raise exception 'suppression refusée : compte Gérant Test introuvable'; end if;
  delete from nexus_connexion.essais_ip where alias = nexus_connexion.alias_de('u:' || v_id::text);
  delete from nexus_connexion.journal where user_id = v_id;
  delete from nexus_connexion.alerte where user_id = v_id;
  delete from nexus_connexion.sauvegarde_auth where user_id = v_id;
  delete from nexus_connexion.compte where user_id = v_id;
  delete from auth.identities where user_id = v_id;
  delete from auth.users where id = v_id;
  delete from public.employees where id = v_id;   -- une clé étrangère d'une autre table fait échouer et annule tout
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'suppression incomplète'; end if;
end $d$;
select count(*) as restants from public.employees where username = 'gerant-test'; -- attendu : 0
