-- SUIVI-PAGES-CONSULTEES, incrément 1 : cas de RLS et de droits, à jouer par Guardian SEUL sur Test, après application de la migration
-- 20261221100000. NON JOUÉ par l'auteur (aucune base). Tout est annulé : une seule transaction, ROLLBACK en dernière instruction.
-- Marqueur des lignes écrites : page = 'ESSAI-SUIVI'. Aucune donnée réelle : les comptes sont choisis par requête parmi ceux de Test, par rôle ;
-- si les comptes nécessaires manquent, le script s'arrête par une exception (ECHEC PREALABLE) : aucun cas ne sort muet. Ne rien lire d'autre que les lignes du marqueur.
begin;
create temp table res (cas text, ok boolean, detail text) on commit drop;
-- Site de l'essai : un site qui a, ensemble, un gerant NON createur, un caissier et un manager NON createur (le premier par site_id).
-- Autre site : un autre site, avec si possible un gerant non createur. Si aucun site ne convient, le script s'arrete par une exception.
create temp table cpt as
  select g.id as gerant, g.site_id as site,
         (select e.id from employees e where e.role = 'caissier' and e.site_id = g.site_id order by e.id limit 1) as caissier,
         (select e.id from employees e where e.role = 'manager' and coalesce(e.est_createur, false) = false and e.site_id = g.site_id order by e.id limit 1) as manager,
         (select e.id from employees e where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id order by e.site_id, e.id limit 1) as autre_gerant,
         (select s.site_id from sites s where s.site_id <> g.site_id order by s.site_id limit 1) as autre_site
  from (select e.id, e.site_id from employees e
        where e.role = 'gerant' and coalesce(e.est_createur, false) = false
          and exists (select 1 from employees c where c.role = 'caissier' and c.site_id = e.site_id)
          and exists (select 1 from employees m where m.role = 'manager' and coalesce(m.est_createur, false) = false and m.site_id = e.site_id)
        order by e.site_id, e.id limit 1) g;
do $prealable$
begin
  if (select count(*) from cpt) <> 1 then
    raise exception 'ECHEC PREALABLE : aucun site n''a ensemble un gerant non createur, un caissier et un manager non createur ; les cas ne peuvent pas etre joues';
  end if;
  if (select autre_site from cpt) is null then
    raise exception 'ECHEC PREALABLE : un seul site existe, le cas autre site ne peut pas etre joue';
  end if;
end $prealable$;
grant select on pg_temp.res to public;
grant select on pg_temp.cpt to public;

-- Joue une instruction sous l'identité d'un compte (rôle authenticated) ; rend le code SQLSTATE ou 'OK'.
create function pg_temp.joue(p_uid uuid, p_sql text) returns text language plpgsql as $$
declare v text := 'OK';
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin execute p_sql; exception when others then v := sqlstate; end;
  execute 'reset role';
  return v;
end $$;
create function pg_temp.note(p_cas text, p_obtenu text, p_attendu text) returns void language sql as $$
  insert into res values (p_cas, p_obtenu = p_attendu, 'obtenu ' || p_obtenu || ', attendu ' || p_attendu) $$;

do $cas$
declare c record; ins text := 'insert into public.pages_consultees (site, employee_id, page) values (%L, %L, %L)';
begin
  select * into c from cpt;
  perform pg_temp.note('1 insertion pour soi, son site', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, 'ESSAI-SUIVI')), 'OK');
  perform pg_temp.note('2 insertion pour un autre employe', pg_temp.joue(c.caissier, format(ins, c.site, c.gerant, 'ESSAI-SUIVI')), '42501');
  perform pg_temp.note('3 insertion sur un autre site', pg_temp.joue(c.caissier, format(ins, c.autre_site, c.caissier, 'ESSAI-SUIVI')), '42501');
  perform pg_temp.note('4 vue_le fourni par le client', pg_temp.joue(c.caissier, format('insert into public.pages_consultees (site, employee_id, page, vue_le) values (%L, %L, %L, now())', c.site, c.caissier, 'ESSAI-SUIVI-B')), '42501');
  perform pg_temp.note('5a page avec ?', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, 'NEXUS-X?retour=1')), '23514');
  perform pg_temp.note('5b page avec #', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, 'NEXUS-X#haut')), '23514');
  perform pg_temp.note('5c page avec /', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, 'dossier/NEXUS-X')), '23514');
  perform pg_temp.note('5d page vide', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, '')), '23514');
  perform pg_temp.note('5e page de 81 caracteres', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, repeat('a', 81))), '23514');
  -- Même tranche : la ligne du cas 1 existe, now() est identique dans la transaction, donc même tranche.
  perform pg_temp.note('6a meme tranche : doublon refuse sans on conflict', pg_temp.joue(c.caissier, format(ins, c.site, c.caissier, 'ESSAI-SUIVI')), '23505');
  perform pg_temp.note('6b meme tranche : on conflict do nothing accepte, aucune ligne de plus', pg_temp.joue(c.caissier, format(ins || ' on conflict do nothing', c.site, c.caissier, 'ESSAI-SUIVI')), 'OK');
  insert into res select '6c une seule ligne dans la tranche', count(*) = 1, count(*) || ' ligne(s)' from public.pages_consultees where page = 'ESSAI-SUIVI' and employee_id = c.caissier;
  -- Deux tranches : insertion par le rôle propriétaire (seul à pouvoir fixer vue_le) six minutes plus tard.
  insert into public.pages_consultees (site, employee_id, page, vue_le) values (c.site, c.caissier, 'ESSAI-SUIVI', now() + interval '6 minutes');
  insert into res select '6d deux tranches : deux lignes', count(*) = 2, count(*) || ' ligne(s)' from public.pages_consultees where page = 'ESSAI-SUIVI' and employee_id = c.caissier;
  -- Lecture.
  perform pg_temp.note('7a lecture du gerant du site', pg_temp.joue(c.gerant, 'select 1/(select count(*) from public.pages_consultees where page = ''ESSAI-SUIVI'')'), 'OK');
  perform pg_temp.note('7b lecture du caissier : zero ligne', pg_temp.joue(c.caissier, 'select 1/(case when (select count(*) from public.pages_consultees) = 0 then 1 else 0 end)'), 'OK');
  perform pg_temp.note('7c lecture du manager : zero ligne', pg_temp.joue(c.manager, 'select 1/(case when (select count(*) from public.pages_consultees) = 0 then 1 else 0 end)'), 'OK');
  if c.autre_gerant is null then insert into res values ('7d lecture du gerant d un autre site', false, 'ECHEC : aucun gerant non createur sur un autre site, cas non joue');
  else perform pg_temp.note('7d lecture du gerant d un autre site : zero ligne', pg_temp.joue(c.autre_gerant, 'select 1/(case when (select count(*) from public.pages_consultees where page = ''ESSAI-SUIVI'') = 0 then 1 else 0 end)'), 'OK'); end if;
  -- Aucune mise à jour ni suppression par l'application.
  perform pg_temp.note('8a update refuse', pg_temp.joue(c.gerant, 'update public.pages_consultees set page = ''X'' where page = ''ESSAI-SUIVI'''), '42501');
  perform pg_temp.note('8b delete refuse', pg_temp.joue(c.gerant, 'delete from public.pages_consultees where page = ''ESSAI-SUIVI'''), '42501');
  perform pg_temp.note('8c truncate refuse', pg_temp.joue(c.gerant, 'truncate public.pages_consultees'), '42501');
end $cas$;

-- Droits : un appel par droit et par rôle. L'insertion n'est accordée que par colonnes : au niveau de la table, has_table_privilege(insert) est faux.
insert into res select 'droit ' || r || ' ' || d, has_table_privilege(r, 'public.pages_consultees', d) = (r = 'authenticated' and d = 'select'), r || ' ' || d || ' = ' || has_table_privilege(r, 'public.pages_consultees', d)
  from unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) d;
-- Colonnes insérables : site, employee_id, page seulement.
insert into res select 'insert colonne ' || col, has_column_privilege('authenticated', 'public.pages_consultees', col, 'insert') = (col in ('site', 'employee_id', 'page')), col
  from unnest(array['id', 'site', 'employee_id', 'page', 'vue_le', 'tranche']) col;
-- Fonctions des politiques : EXECUTE pour authenticated (piège connu : sans lui, 42501 à l'écriture).
insert into res select 'execute ' || f, has_function_privilege('authenticated', f, 'execute'), f
  from unnest(array['public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) f;
-- Aucune fonction SECURITY DEFINER nouvelle ; tâche de purge.
insert into res select 'tache de purge', count(*) = 1, count(*) || ' tache(s)' from cron.job where jobname = 'nexus_purge_pages_consultees' and command like '%interval ''90 days''%';
insert into res select 'aucune politique update ni delete', count(*) = 0, count(*) || ' politique(s)' from pg_policies where tablename = 'pages_consultees' and cmd in ('UPDATE', 'DELETE', 'ALL');

select cas, case when ok then 'OK' else 'ECART' end as verdict, detail from res order by cas;
rollback;
