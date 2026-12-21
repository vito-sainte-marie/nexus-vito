-- SUIVI-PAGES-CONSULTEES, incrément 3 : cas de la fonction suivi_pages_resume, à jouer par Guardian SEUL sur Test, après application de 20261221100000 puis
-- 20261222100000. NON JOUÉ par l'auteur (aucune base). Une seule transaction, ROLLBACK en dernière instruction. Marqueur des lignes écrites : page commençant par 'ESSAI-RESUME'.
-- Les comptes sont choisis par requête ; si aucun site ne convient, exception ECHEC PREALABLE. Le caissier et le manager ne servent qu'au refus : seul leur rôle compte, donc aucun filtre compte_test sur le caissier.
-- La personne observée (observe) est un compte ACTIF et NON TEST du site : c'est elle qu'on doit retrouver dans la synthèse. Les comptes de test ne doivent pas y figurer. L'autre gérant est pris même inactif.
begin;
create temp table res (cas text, ok boolean, detail text) on commit drop;
create temp table cpt as
  select g.id as gerant, g.site_id as site,
         (select e.id from employees e where e.role = 'caissier' and e.actif and e.site_id = g.site_id order by e.id limit 1) as caissier,
         (select e.id from employees e where e.actif and not e.compte_test and e.site_id = g.site_id order by (e.role = 'gerant'), e.id limit 1) as observe,
         (select e.id from employees e where e.role = 'manager' and coalesce(e.est_createur, false) = false and e.site_id = g.site_id order by e.id limit 1) as manager,
         (select e.id from employees e where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id order by e.site_id, e.id limit 1) as autre_gerant,
         (select s.site_id from sites s where s.site_id <> g.site_id order by s.site_id limit 1) as autre_site
  from (select e.id, e.site_id from employees e
        where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.actif
          and exists (select 1 from employees c where c.role = 'caissier' and c.actif and c.site_id = e.site_id)
          and exists (select 1 from employees o where o.actif and not o.compte_test and o.site_id = e.site_id)
          and exists (select 1 from employees m where m.role = 'manager' and coalesce(m.est_createur, false) = false and m.site_id = e.site_id)
        order by e.site_id, e.id limit 1) g;
do $prealable$
begin
  if (select count(*) from cpt) <> 1 then raise exception 'ECHEC PREALABLE : aucun site n''a ensemble un gerant actif non createur, un caissier actif, un manager non createur et un compte actif non test'; end if;
  if (select autre_site from cpt) is null then raise exception 'ECHEC PREALABLE : un seul site existe'; end if;
  if (select autre_gerant from cpt) is null then raise exception 'ECHEC PREALABLE : aucun gerant non createur sur un autre site'; end if;
end $prealable$;
grant select on pg_temp.res to public;
grant select on pg_temp.cpt to public;

-- Joue un appel sous l'identité d'un compte ; rend le jsonb en texte, ou 'ERR:' + SQLSTATE + ' ' + message.
create function pg_temp.appel(p_uid uuid, p_site text, p_jours integer) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin v := public.suivi_pages_resume(p_site, p_jours)::text; exception when others then v := 'ERR:' || sqlstate || ' ' || sqlerrm; end;
  execute 'reset role';
  return v;
end $$;

do $cas$
declare c record; r jsonb; t text; bd timestamptz; pers jsonb; p jsonb;
begin
  select * into c from cpt;
  -- Refus.
  t := pg_temp.appel(c.manager, c.site, 30);  insert into res values ('1 manager refuse', t like 'ERR:P0001 droit_refuse%', left(t, 60));
  t := pg_temp.appel(c.caissier, c.site, 30); insert into res values ('2 caissier refuse', t like 'ERR:P0001 droit_refuse%', left(t, 60));
  t := pg_temp.appel(c.gerant, c.autre_site, 30); insert into res values ('3 gerant sur un autre site refuse', t like 'ERR:P0001 droit_refuse%', left(t, 60));
  t := pg_temp.appel(c.autre_gerant, c.site, 30); insert into res values ('4 gerant d un autre site refuse', t like 'ERR:P0001 droit_refuse%', left(t, 60));
  t := pg_temp.appel(c.gerant, c.site, 5);   insert into res values ('5 periode de 5 jours refusee', t like 'ERR:P0001 valeur_invalide%', left(t, 60));
  -- Résultat du gérant, sans ligne : structure et personnes sans ouverture.
  t := pg_temp.appel(c.gerant, c.site, 7);
  if t like 'ERR:%' then raise exception 'ECHEC : le gerant ne peut pas lire la synthese : %', left(t, 120); end if;
  r := t::jsonb; bd := (r ->> 'borne_du')::timestamptz;
  insert into res values ('6a jours=7, fuseau present', (r ->> 'jours')::int = 7 and coalesce(r ->> 'fuseau', '') <> '', r ->> 'fuseau');
  insert into res values ('6aa couverte est un booléen', jsonb_typeof(r -> 'couverte') = 'boolean', r ->> 'couverte');
  insert into res values ('6b total = personnes listees', (r ->> 'total')::int = jsonb_array_length(r -> 'personnes'), (r ->> 'total'));
  insert into res values ('6c la personne observee figure parmi les personnes', exists (select 1 from jsonb_array_elements(r -> 'personnes') e where (e ->> 'employee_id')::uuid = c.observe), '');
  insert into res select '6d aucun compte de test listé', not exists (select 1 from jsonb_array_elements(r -> 'personnes') e join employees x on x.id = (e ->> 'employee_id')::uuid where x.compte_test), '';
  insert into res select '6e ordre alphabétique', (select array_agg(e ->> 'nom' order by o) from jsonb_array_elements(r -> 'personnes') with ordinality t(e, o)) = (select array_agg(e ->> 'nom' order by lower(e ->> 'nom'), e ->> 'employee_id') from jsonb_array_elements(r -> 'personnes') e), '';
  -- Lignes de l'essai (écrites par le rôle propriétaire) : deux pages le même jour local, une autre le jour suivant, une hors période courte.
  insert into public.pages_consultees (site, employee_id, page, vue_le) values
    (c.site, c.observe, 'ESSAI-RESUME-A', bd + interval '12 hours'),
    (c.site, c.observe, 'ESSAI-RESUME-B', bd + interval '12 hours 10 minutes'),
    (c.site, c.observe, 'ESSAI-RESUME-A', bd + interval '1 day 12 hours'),
    (c.site, c.observe, 'ESSAI-RESUME-A', bd - interval '5 days 12 hours');
  t := pg_temp.appel(c.gerant, c.site, 7); r := t::jsonb;
  select e into p from jsonb_array_elements(r -> 'personnes') e where (e ->> 'employee_id')::uuid = c.observe;
  insert into res values ('7a 7 jours : 2 jours distincts', (p ->> 'jours')::int = 2, p ->> 'jours');
  insert into res values ('7b 7 jours : 2 pages distinctes', (p ->> 'pages')::int = 2, p ->> 'pages');
  insert into res values ('7c dernière ouverture = la plus récente de la période', (p ->> 'derniere')::timestamptz = bd + interval '1 day 12 hours', p ->> 'derniere');
  insert into res values ('7d ouvert >= 1 et <= total', (r ->> 'ouvert')::int >= 1 and (r ->> 'ouvert')::int <= (r ->> 'total')::int, (r ->> 'ouvert') || '/' || (r ->> 'total'));
  insert into res values ('7e depuis <= la plus ancienne ligne de l essai', (r ->> 'depuis')::timestamptz <= bd - interval '5 days', r ->> 'depuis');
  t := pg_temp.appel(c.gerant, c.site, 30); r := t::jsonb;
  select e into p from jsonb_array_elements(r -> 'personnes') e where (e ->> 'employee_id')::uuid = c.observe;
  insert into res values ('8 30 jours : la ligne plus ancienne compte (3 jours)', (p ->> 'jours')::int = 3, p ->> 'jours');
  insert into res values ('9 une personne sans ligne : zéro et dernière nulle', exists (select 1 from jsonb_array_elements(r -> 'personnes') e where (e ->> 'jours')::int = 0 and (e -> 'derniere') = 'null'::jsonb), '');
  -- Le créateur autorisé lit (si un compte créateur existe et que le site l'autorise) : signalé, jamais supposé.
  insert into res select '10 créateur autorisé', coalesce(pg_temp.appel(x.id, c.site, 7) not like 'ERR:%', false), coalesce(left(pg_temp.appel(x.id, c.site, 7), 60), 'aucun createur')
    from (select e.id from employees e join sites s on s.site_id = c.site and s.acces_createur_autorise where e.est_createur limit 1) x;
end $cas$;

-- Droits et nature de la fonction.
insert into res select 'acl ' || r, has_function_privilege(r, 'public.suivi_pages_resume(text, integer)', 'execute') = (r = 'authenticated'), r || ' execute = ' || has_function_privilege(r, 'public.suivi_pages_resume(text, integer)', 'execute') from unnest(array['anon', 'authenticated']) r;
insert into res select 'invoker, stable, search_path fixé', not p.prosecdef and p.provolatile = 's' and p.proconfig::text like '%search_path%', 'prosecdef=' || p.prosecdef || ' provolatile=' || p.provolatile
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'suivi_pages_resume';
insert into res select 'execute ' || f, has_function_privilege('authenticated', f, 'execute'), f from unnest(array['public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) f;
select cas, case when ok then 'OK' else 'ECART' end as verdict, detail from res order by cas;
rollback;
