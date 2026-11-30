-- Épreuve S1 — socle des résultats officiels. À lancer sur TEST uniquement.
-- Tout se passe dans une transaction annulée à la fin : aucun résidu.
-- Chaque cas écrit OK/KO via pg_temp.chk ; le verdict final lève une exception s'il y a un KO.
-- Lire le journal : le code de sortie n'est pas le verdict.
begin;

create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin
  insert into v values (p_nom, coalesce(p_ok, false));
  raise notice '% %', case when coalesce(p_ok, false) then 'OK' else 'KO' end, p_nom;
end $$;

-- ---------- décor ----------
insert into public.sites (site_id, nom_entreprise, timezone) values
  ('s1-a', 'S1 A', 'Europe/Paris'), ('s1-b', 'S1 B', 'Europe/Paris');
insert into public.employees (id, username, nom, role, site_id) values
  ('00000000-0000-0000-0000-0000000000a1', 's1-emp-a', 'Emp A', 'gerant', 's1-a'),
  ('00000000-0000-0000-0000-0000000000b1', 's1-emp-b', 'Emp B', 'gerant', 's1-b');
insert into public.resultats_graphe (moteur, amont_moteur, majeure_amont) values ('essai_b', 'essai_a', 1);

create temp table ctx (k text primary key, val text) on commit drop;
grant all on ctx to public;

-- 1 : même clé deux fois
do $$
declare a uuid; b uuid; n int; g int;
begin
  a := public.resultats_demander('s1-a','essai_a','1.0','2026-01','cause','emp1','cle-1');
  b := public.resultats_demander('s1-a','essai_a','1.0','2026-01','cause','emp1','cle-1');
  select count(*) into n from public.resultats_taches where site_id='s1-a' and moteur='essai_a' and periode='2026-01';
  select derniere into g from public.resultats_generations where site_id='s1-a' and moteur='essai_a' and periode='2026-01';
  perform pg_temp.chk('1 même clé : une tâche, même id, génération 1', a = b and n = 1 and g = 1);
end $$;

-- 2 : demande pendant en_cours
do $$
declare r jsonb; a uuid; n int; g int; rel boolean; tid uuid;
begin
  r := public.resultats_reserver('essai_a');
  tid := (r->>'tache_id')::uuid;
  a := public.resultats_demander('s1-a','essai_a','1.0','2026-01','autre','emp2','cle-2');
  select count(*) into n from public.resultats_taches where site_id='s1-a' and moteur='essai_a' and periode='2026-01' and statut in ('attente','en_cours');
  select derniere into g from public.resultats_generations where site_id='s1-a' and moteur='essai_a' and periode='2026-01';
  select a_relancer into rel from public.resultats_taches where id = tid;
  perform pg_temp.chk('2 demande pendant en_cours : une active, génération 2, à relancer', n = 1 and g = 2 and rel is true and a = tid);
  insert into ctx values ('t2', tid::text), ('j2', r->>'jeton');
end $$;

-- 2b : même clé répétée pendant en_cours : génération inchangée, aucune tâche poussée en obsolète
do $$
declare a uuid; tid uuid := (select val::uuid from ctx where k='t2'); g int; nobs int; nreg int;
begin
  a := public.resultats_demander('s1-a','essai_a','1.0','2026-01','autre','emp2','cle-2');
  select derniere into g from public.resultats_generations where site_id='s1-a' and moteur='essai_a' and periode='2026-01';
  select count(*) into nobs from public.resultats_taches where site_id='s1-a' and moteur='essai_a' and periode='2026-01' and statut='obsolete';
  select count(*) into nreg from public.resultats_demandes where site_id='s1-a' and cle_idempotence='cle-2';
  perform pg_temp.chk('2b même clé pendant en_cours : même tâche, génération 2, aucune obsolète, clé enregistrée une fois', a = tid and g = 2 and nobs = 0 and nreg = 1);
end $$;

-- 5 : publication tardive (génération dépassée)
do $$
declare r jsonb; t uuid := (select val::uuid from ctx where k='t2'); j uuid := (select val::uuid from ctx where k='j2'); s int;
begin
  r := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
  select count(*) into s from public.resultats_taches where site_id='s1-a' and moteur='essai_a' and statut='attente' and generation=2;
  perform pg_temp.chk('5 publication tardive : obsolete + successeur génération 2 en attente',
    r->>'resultat' = 'obsolete' and r->>'cause' = 'generation_depassee' and s = 1);
end $$;

-- 3 : ligne invalide, rien de publié
do $$
declare r jsonb; t uuid; j uuid; nl int; nlg int; ok boolean := false; avant int;
begin
  r := public.resultats_reserver('essai_a'); t := (r->>'tache_id')::uuid; j := (r->>'jeton')::uuid;
  select count(*) into avant from public.resultats_lots;
  begin
    perform public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"bogus"}]'::jsonb, null, true);
  exception when others then ok := true;
  end;
  select count(*) into nl from public.resultats_lots; select count(*) into nlg from public.resultats_lignes;
  perform pg_temp.chk('3 ligne invalide : erreur, 0 lot, 0 ligne, pointeur inchangé',
    ok and nl = avant and nlg = 0 and not exists (select 1 from public.resultats_courant));
  insert into ctx values ('t3', t::text), ('j3', j::text);
end $$;

-- 9 / 9b / 9c : périodes
do $$
declare t uuid := (select val::uuid from ctx where k='t3'); j uuid := (select val::uuid from ctx where k='j3'); r jsonb; d uuid; lot uuid; c text; bad int := 0; p text;
begin
  -- 9b : période close demandée sur 2099 refusée
  d := public.resultats_demander('s1-a','essai_a','1.0','2099-01','x','e','cle-fut');
  perform pg_temp.chk('9b période ouverte : demande ok', d is not null);
  -- 9c : périodes mal formées
  foreach p in array array['2026-13','2026-W60','hier'] loop
    begin
      perform public.resultats_demander('s1-a','essai_a','1.0',p,'x','e','cle-'||p);
      bad := bad + 1;
    exception when others then null;
    end;
  end loop;
  perform pg_temp.chk('9c périodes mal formées refusées', bad = 0);
  -- 9 : clos → constaté
  r := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"},{"indicateur":"i2","etat":"non_mesure"}]'::jsonb, null, true);
  lot := (r->>'lot_id')::uuid;
  select constat into c from public.resultats_lignes where lot_id = lot and indicateur='i1';
  perform pg_temp.chk('9 période close : publié, constaté', r->>'resultat'='publie' and c='constate');
  insert into ctx values ('lotA', lot::text);
end $$;

do $$
declare r jsonb; t uuid; j uuid; r2 jsonb; lot uuid; c text;
begin
  -- période ouverte : close refusée, provisoire acceptée
  perform public.resultats_demander('s1-a','essai_c','1.0','2099-01','x','e','cle-c');
  r := public.resultats_reserver('essai_c'); t := (r->>'tache_id')::uuid; j := (r->>'jeton')::uuid;
  r2 := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
  perform pg_temp.chk('9b période ouverte : close refusée', r2->>'resultat'='refuse' and r2->>'cause'='periode_ouverte');
  r2 := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, null, false);
  lot := (r2->>'lot_id')::uuid;
  select constat into c from public.resultats_lignes where lot_id = lot;
  perform pg_temp.chk('9 période ouverte : provisoire', r2->>'resultat'='publie' and c='provisoire');
end $$;

-- somme de contrôle recalculée
do $$
declare lot uuid := (select val::uuid from ctx where k='lotA'); s text; calc text;
begin
  select somme_controle into s from public.resultats_lots where id = lot;
  select public.resultats_somme_controle(array_agg(public.resultats_ligne_canonique(indicateur, dimension, valeur, unite, etat, constat)))
    into calc from public.resultats_lignes where lot_id = lot;
  perform pg_temp.chk('somme de contrôle recalculée identique', s = calc);
end $$;

-- 10 : publier essai_a déclenche essai_b, pas essai_c
do $$
declare lot uuid := (select val::uuid from ctx where k='lotA'); nb int; vcause text; nc int;
begin
  select count(*), max(cause) into nb, vcause from public.resultats_taches where site_id='s1-a' and moteur='essai_b' and periode='2026-01';
  select count(*) into nc from public.resultats_taches where site_id='s1-a' and moteur='essai_c' and periode='2026-01';
  perform pg_temp.chk('10 aval : essai_b demandé (amont:<lot>), essai_c non', nb = 1 and vcause = 'amont:'||lot and nc = 0);
end $$;

-- 5b : lot amont plus courant
do $$
declare lotA uuid := (select val::uuid from ctx where k='lotA'); r jsonb; t uuid; j uuid; r2 jsonb; t2 uuid; j2 uuid;
begin
  -- le décor des blocs précédents laisse des tâches essai_a en attente (autres périodes) : on les écarte pour que reserver rende la nôtre
  update public.resultats_taches set statut='obsolete' where moteur='essai_a' and periode<>'2026-01' and statut='attente';
  -- nouvelle version courante de essai_a 2026-01
  perform public.resultats_demander('s1-a','essai_a','1.0','2026-01','relance','e2','cle-5b');
  r := public.resultats_reserver('essai_a'); t := (r->>'tache_id')::uuid; j := (r->>'jeton')::uuid;
  r2 := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":2,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
  perform pg_temp.chk('5b nouvelle publication amont ok', r2->>'resultat'='publie');
  insert into ctx values ('lotA2', r2->>'lot_id');
  -- essai_b tente de publier sur l'ancien lot amont
  r := public.resultats_reserver('essai_b');
  t2 := (r->>'tache_id')::uuid; j2 := (r->>'jeton')::uuid;
  r2 := public.resultats_publier(t2, j2, '[{"indicateur":"b1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, array[lotA], true);
  perform pg_temp.chk('5b amont plus courant : obsolete amont_perime', r2->>'resultat'='obsolete' and r2->>'cause'='amont_perime');
end $$;

-- 4 : bail expiré, récupération, blocage
do $$
declare t uuid; j uuid; r jsonb; i int; st text; inc int; r2 jsonb;
begin
  perform public.resultats_demander('s1-a','essai_c','1.0','2026-02','x','e','cle-4');
  for i in 1..3 loop
    r := public.resultats_reserver('essai_c');
    t := (r->>'tache_id')::uuid; j := (r->>'jeton')::uuid;
    if i = 1 then
      update public.resultats_taches set bail_echeance = now() - interval '1 minute' where id = t;
      r2 := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
      perform pg_temp.chk('4 bail expiré : publication refusée bail_expire', r2->>'resultat'='refuse' and r2->>'cause'='bail_expire');
    end if;
    update public.resultats_taches set bail_echeance = now() - interval '1 minute' where id = t;
    perform public.resultats_recuperer();
  end loop;
  select statut into st from public.resultats_taches where id = t;
  select count(*) into inc from public.resultats_incidents where tache_id = t and type = 'tache_bloquee';
  r2 := public.resultats_publier(t, j, '[{"indicateur":"i1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
  perform pg_temp.chk('4 trois expirations : bloquee + 1 incident, ancien jeton refusé', st='bloquee' and inc=1 and r2->>'resultat'='refuse');
end $$;

-- 7 : instantanés
do $$
declare a uuid := (select val::uuid from ctx where k='lotA2'); r jsonb; r2 jsonb; t uuid; j uuid; lb uuid; lc uuid;
begin
  -- lot amont courant + lot aval (essai_b) construit dessus
  r := public.resultats_reserver('essai_b'); t := (r->>'tache_id')::uuid; j := (r->>'jeton')::uuid;
  r2 := public.resultats_publier(t, j, '[{"indicateur":"b1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, array[a], true);
  lb := (r2->>'lot_id')::uuid;
  perform pg_temp.chk('7 aval publié sur amont courant', r2->>'resultat'='publie');
  r := public.resultats_instantane('s1-a', array[a, lb]);
  perform pg_temp.chk('7 instantané cohérent', r->>'resultat'='ok');
  r := public.resultats_instantane('s1-a', array[lb]);
  r := public.resultats_instantane('s1-b', array[a]);
  perform pg_temp.chk('7d autre_station', r->>'resultat'='refuse' and r->>'cause'='autre_station');
  r := public.resultats_instantane('s1-a', null);
  perform pg_temp.chk('7 lots absents refusé', r->>'resultat'='refuse' and r->>'cause'='lots_absents');
  insert into ctx values ('lotB', lb::text);
end $$;

-- 7b / 7c : amont différent et version incompatible
do $$
declare a1 uuid := (select val::uuid from ctx where k='lotA'); a2 uuid := (select val::uuid from ctx where k='lotA2'); lb uuid := (select val::uuid from ctx where k='lotB'); r jsonb;
begin
  r := public.resultats_instantane('s1-a', array[a1, lb]);
  perform pg_temp.chk('7b amont_different : aval bâti sur A2, instantané avec A1', r->>'resultat'='refuse' and r->>'cause' in ('amont_different','lot_inconnu'));
  declare rc jsonb; tc uuid; jc uuid; lc uuid; r3 jsonb; a3 uuid; ra jsonb; ta uuid; ja uuid;
  begin
    -- essai_c attend une majeure 2 en amont ; essai_a est en majeure 1
    insert into public.resultats_graphe (moteur, amont_moteur, majeure_amont) values ('essai_c', 'essai_a', 2);
    update public.resultats_taches set statut='obsolete' where moteur in ('essai_a','essai_c') and statut='attente';
    perform public.resultats_demander('s1-a','essai_a','1.0','2026-01','7c','e7','cle-7c');
    ra := public.resultats_reserver('essai_a'); ta := (ra->>'tache_id')::uuid; ja := (ra->>'jeton')::uuid;
    r3 := public.resultats_publier(ta, ja, '[{"indicateur":"i1","valeur":3,"unite":"u","etat":"mesure"}]'::jsonb, null, true);
    a3 := (r3->>'lot_id')::uuid;
    perform pg_temp.chk('7c amont essai_a republié', r3->>'resultat'='publie');
    rc := public.resultats_reserver('essai_c');
    perform pg_temp.chk('7c essai_c demandé par la publication amont', rc->>'tache_id' is not null);
    tc := (rc->>'tache_id')::uuid; jc := (rc->>'jeton')::uuid;
    r3 := public.resultats_publier(tc, jc, '[{"indicateur":"c1","valeur":1,"unite":"u","etat":"mesure"}]'::jsonb, array[a3], true);
    lc := (r3->>'lot_id')::uuid;
    raise notice '   7c publier -> %', r3;
    if lc is not null then
      r := public.resultats_instantane('s1-a', array[a3, lc]);
      perform pg_temp.chk('7c version_incompatible (instantané)', r->>'resultat'='refuse' and r->>'cause'='version_incompatible');
    else
      perform pg_temp.chk('7c version_incompatible refusée dès la publication', r3->>'cause'='version_incompatible');
    end if;
  end;
end $$;

-- 6 : append-only
do $$
declare n int := 0; tbl text; op text; lot uuid := (select val::uuid from ctx where k='lotA'); st text;
begin
  foreach tbl in array array['resultats_lots','resultats_lignes','resultats_deplacements','resultats_instantanes','resultats_incidents','resultats_graphe'] loop
    foreach op in array array['update','delete','truncate'] loop
      begin
        if op = 'update' then
          execute format('update public.%I set %s = %s', tbl, (select a.attname from pg_attribute a where a.attrelid = ('public.'||tbl)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1), (select a.attname from pg_attribute a where a.attrelid = ('public.'||tbl)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1));
        elsif op = 'delete' then
          execute format('delete from public.%I', tbl);
        else
          execute format('truncate public.%I cascade', tbl);
        end if;
      exception when sqlstate '55000' then n := n + 1;
                when others then raise notice '   inattendu % % : % %', tbl, op, sqlstate, sqlerrm;
      end;
    end loop;
  end loop;
  perform pg_temp.chk('6 append-only : 18 refus 55000 (6 tables x update/delete/truncate), ' || n || '/18', n = 18);
end $$;

-- 8 : lecture par station
do $$
declare r jsonb; nlots int; rl jsonb; ok_w boolean := false; ok_pub boolean := false; rls_ok boolean; nb int;
begin
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
  set local role authenticated;
  select count(*) into nlots from public.resultats_lots where site_id = 's1-b';
  rl := public.resultats_lire_courant('essai_a', '2026-01');
  begin insert into public.resultats_lots (id, site_id, moteur, version_moteur, periode, generation, tache_id, periode_close, somme_controle) values (gen_random_uuid(),'s1-a','x','1','2026-01',1,gen_random_uuid(),true,'x'); exception when insufficient_privilege then ok_w := true; end;
  begin perform public.resultats_publier(gen_random_uuid(), gen_random_uuid(), '[]'::jsonb, null, true); exception when insufficient_privilege then ok_pub := true; end;
  select count(*) into nb from public.resultats_lots where site_id = 's1-a';
  reset role;
  perform pg_temp.chk('8 authenticated s1-a : 0 lot de s1-b visible', nlots = 0);
  perform pg_temp.chk('8 lire_courant renvoie la station s1-a', rl is not null and (rl->>'lot_id')::uuid in (select id from public.resultats_lots where site_id='s1-a') and jsonb_array_length(rl->'lignes') > 0);
  perform pg_temp.chk('8 voit ses propres lots', nb > 0);
  perform pg_temp.chk('8b authenticated : écriture directe refusée', ok_w);
  perform pg_temp.chk('8b authenticated : publier refusé', ok_pub);
end $$;

-- 8c : anon refusé partout
do $$
declare n int := 0; f text;
begin
  set local role anon;
  foreach f in array array['select count(*) from public.resultats_lots','select count(*) from public.resultats_courant',
    'select public.resultats_lire_courant(''essai_a'',''2026-01'')',
    'select public.resultats_demander(''s1-a'',''essai_a'',''1'',''2026-03'',''x'',''e'',''k'')',
    'select public.resultats_reserver(''essai_a'')',
    'select public.resultats_recuperer()'] loop
    begin execute f; exception when insufficient_privilege then n := n + 1; end;
  end loop;
  reset role;
  perform pg_temp.chk('8c anon refusé partout (' || n || '/6)', n = 6);
end $$;

-- verdict
do $$
declare ko int; tot int;
begin
  select count(*) filter (where not ok), count(*) into ko, tot from v;
  raise notice 'VERDICT : % contrôles, % KO', tot, ko;
  if ko > 0 then raise exception 'ÉPREUVE S1 : % KO', ko; end if;
end $$;
rollback;
