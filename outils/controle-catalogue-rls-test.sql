-- CONTROLE-CATALOGUE CC-1 : cas de RLS, de droits et de métier, à jouer par Guardian SEUL sur Test, après outils/controle-catalogue-catalogue-avant.sql
-- et après application de la migration 20261222120000. NON JOUÉ par l'auteur (aucune base). Tout est annulé : une seule transaction, ROLLBACK en dernière instruction.
-- Marqueur des lignes écrites : cle_article commençant par 'nom:ESSAI-CC1'. Aucune donnée réelle : les comptes sont choisis par requête parmi ceux de Test, par rôle,
-- SANS filtre compte_test (les caissiers de Test sont tous des comptes de test). Si le site ou les comptes nécessaires manquent, le script s'arrête par une
-- exception (ECHEC PREALABLE) : aucun cas ne sort muet. Un cas qui ne peut pas être joué est rendu « NON JOUE » avec sa raison, jamais omis.
-- POSTE DU JOUR (correction de la revue de Guardian, 7924044848) : le droit « signaler » est celui du renfort DU JOUR (shifts.role = 'renfort', statut en_cours, lu par
-- dates_courtes_poste_du_jour()), pas celui de la fiche (employees.role). Les services nécessaires sont créés DANS la transaction annulée : rien ne reste sur Test.
-- Création d'un service : insert dans shifts (employee_id, site, site_id, role, statut, heure_debut), comme outils/verifier-cycle-services-pilote.sql ; aucun fuseau ni
-- horaire n'est nécessaire à cet insert. Une fin de service se pose par update (statut termine, heure_fin, cloture_source, cloture_le : contraintes shifts_heure_fin_coherente
-- et shifts_journal_cloture). Si la table shifts refuse l'insert, le bloc s'arrête par une exception : le cas ne sort jamais muet.
-- Lecture du résultat : une ligne par cas, verdict OK, ECART ou NON JOUE.
begin;
create temp table res (cas text, ok boolean, detail text) on commit drop;
create temp table sortie (k text, v jsonb, t timestamptz default clock_timestamp()) on commit drop;
create temp table avant (t text, n bigint) on commit drop;

-- Site de l'essai : un site qui a, ensemble, un gérant actif NON créateur, un manager actif NON créateur et au moins un compte actif de fiche caissier, pompiste ou vacataire
-- (c'est lui qui prendra tour à tour les postes du jour). Un site qui a un compte de fiche « renfort » actif est préféré ; sans lui, le cas 0b sort en ECART explicite.
-- Le compte « renfort » de fiche est pris s'il existe. Autre gérant : un gérant non créateur d'un autre site, même inactif.
create temp table cpt as
  select g.id as gerant, g.site_id as site,
         (select e.id from employees e where e.role = 'manager' and coalesce(e.est_createur, false) = false and e.actif = true and e.site_id = g.site_id order by e.id limit 1) as manager,
         (select e.id from employees e where e.role = 'renfort' and e.actif = true and e.site_id = g.site_id order by e.id limit 1) as renfort,
         (select e.id from employees e where e.role in ('caissier', 'pompiste', 'vacataire') and e.actif = true and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse,
         (select e.role from employees e where e.role in ('caissier', 'pompiste', 'vacataire') and e.actif = true and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as role_refuse,
         (select e.id from employees e where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id order by e.site_id, e.id limit 1) as autre_gerant,
         (select s.site_id from sites s where s.site_id <> g.site_id order by s.site_id limit 1) as autre_site,
         gen_random_uuid() as t1, gen_random_uuid() as t2, gen_random_uuid() as t3
  from (select e.id, e.site_id from employees e
        where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.actif = true
          and exists (select 1 from employees m where m.role = 'manager' and coalesce(m.est_createur, false) = false and m.actif = true and m.site_id = e.site_id)
          and exists (select 1 from employees c where c.role in ('caissier', 'pompiste', 'vacataire') and c.actif = true and c.site_id = e.site_id)
        order by (exists (select 1 from employees r where r.role = 'renfort' and r.actif = true and r.site_id = e.site_id)) desc, e.site_id, e.id limit 1) g;
do $prealable$
begin
  if (select count(*) from cpt) <> 1 then
    raise exception 'ECHEC PREALABLE : aucun site n''a ensemble un gerant actif non createur, un manager actif non createur et un compte actif caissier, pompiste ou vacataire (qui prendra le poste de renfort du jour dans la transaction annulee) ; les cas ne peuvent pas etre joues';
  end if;
  if (select autre_site from cpt) is null then
    raise exception 'ECHEC PREALABLE : un seul site existe, le cas autre site ne peut pas etre joue';
  end if;
end $prealable$;
grant select on pg_temp.res to public;
grant select on pg_temp.cpt to public;
grant select, insert on pg_temp.sortie to public;
-- Services du jour, créés et fermés DANS la transaction annulée.
create function pg_temp.ferme(p_uid uuid) returns void language sql as $$
  update public.shifts set statut = 'termine', heure_fin = now(), cloture_source = 'test', cloture_le = now(), cloture_motif = 'ESSAI-CC1 annule par rollback'
   where employee_id = p_uid and statut = 'en_cours' $$;
create function pg_temp.prend(p_uid uuid, p_site text, p_role text) returns void language sql as $$
  select pg_temp.ferme(p_uid);
  insert into public.shifts (employee_id, site, site_id, role, statut, heure_debut) values (p_uid, p_site, p_site, p_role, 'en_cours', now()) $$;

-- Instantané des tables que le contrôle catalogue ne doit JAMAIS écrire (products, controles_stock, Dates courtes, alertes d'inventaire, signaux de risque).
insert into avant
  select c.relname::text,
         (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
    and (c.relname in ('products', 'controles_stock', 'inventaire_alertes', 'nexus_risk_signals') or c.relname like 'dates\_courtes\_%');

-- Joue une instruction sous l'identité d'un compte et d'un rôle SQL ; rend 'OK' ou le SQLSTATE (suivi du code lisible pour P0001).
create function pg_temp.joue(p_uid uuid, p_role text, p_sql text) returns text language plpgsql as $$
declare v text := 'OK';
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '{}' else json_build_object('sub', p_uid, 'role', p_role)::text end, true);
  execute format('set local role %I', p_role);
  begin execute p_sql; exception when others then v := sqlstate || case when sqlstate = 'P0001' then ':' || split_part(sqlerrm, ' ', 1) else '' end; end;
  execute 'reset role';
  return v;
end $$;
create function pg_temp.note(p_cas text, p_obtenu text, p_attendu text) returns void language sql as $$
  insert into res values (p_cas, p_obtenu = any (string_to_array(p_attendu, '|')), 'obtenu ' || p_obtenu || ', attendu ' || p_attendu) $$;
create function pg_temp.chk(p_cas text, p_ok boolean, p_detail text) returns void language sql as $$
  insert into res values (p_cas, coalesce(p_ok, false), p_detail) $$;
create function pg_temp.nonjoue(p_cas text, p_raison text) returns void language sql as $$
  insert into res values (p_cas, null, 'NON JOUE : ' || p_raison) $$;
create function pg_temp.sv(p_k text) returns jsonb language sql as $$
  select v from sortie where k = p_k order by t desc limit 1 $$;
-- SQL d'un appel de signaler dont le retour est rangé dans sortie sous la clé p_k.
create function pg_temp.sig(p_k text, p_site text, p_tournee uuid, p_cas text, p_cle text, p_cimp text, p_cprop text) returns text language sql as $$
  select format('insert into pg_temp.sortie (k, v) select %L, public.controle_catalogue_signaler(%L, %L, %L, %L, %L, %L, %L, %L, %L)',
                p_k, p_site, p_tournee, p_cas, p_cle, 'ESSAI-CODE', 'ESSAI-CC1 designation', p_cimp, p_cprop, 'ESSAI-CC1 motif') $$;

do $cas$
declare c record; sc uuid; r text; b jsonb; a_b uuid; a_c uuid; a_d uuid;
begin
  select * into c from cpt;
  -- 0 Poste du jour : le droit de signaler suit le service en cours, pas la fiche. Le compte « refuse » est un compte de fiche caissier, pompiste ou vacataire.
  perform pg_temp.ferme(c.refuse);
  perform pg_temp.note('0a lecture du poste du jour sans service', pg_temp.joue(c.refuse, 'authenticated', 'insert into pg_temp.sortie (k, v) select ''pj0'', jsonb_build_object(''poste'', public.dates_courtes_poste_du_jour())'), 'OK');
  perform pg_temp.chk('0a2 fiche ' || c.role_refuse || ' sans service : poste du jour vide', pg_temp.sv('pj0') = '{"poste": null}'::jsonb, coalesce(pg_temp.sv('pj0')::text, 'aucun retour'));
  perform pg_temp.note('0b fiche ' || c.role_refuse || ' sans service : signaler refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-P0', null, null)), 'P0001:droit_refuse');
  if c.renfort is null then
    perform pg_temp.nonjoue('0c fiche renfort sans service : refuse', 'aucun compte de fiche renfort actif sur le site choisi ; la preuve que la fiche seule ne donne aucun droit est impossible ici, a rejouer sur un site qui en a un');
  else
    perform pg_temp.ferme(c.renfort);
    perform pg_temp.note('0c fiche renfort sans service : signaler refuse', pg_temp.joue(c.renfort, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-P0', null, null)), 'P0001:droit_refuse');
  end if;
  perform pg_temp.prend(c.refuse, c.site, 'pompiste');
  perform pg_temp.note('0d pompiste du jour : signaler refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-P0', null, null)), 'P0001:droit_refuse');
  perform pg_temp.prend(c.refuse, c.site, 'caissiere');
  perform pg_temp.note('0e caissiere du jour (acces caissier non ouvert ou non) : signaler refuse au lot 1', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-P0', null, null)), 'P0001:droit_refuse');
  perform pg_temp.prend(c.refuse, c.site, 'renfort');
  perform pg_temp.note('0f fiche ' || c.role_refuse || ' qui a pris le renfort du jour : signaler accepte', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('p0', c.site, c.t3, 'A', 'nom:ESSAI-CC1-P0', null, null)), 'OK');
  perform pg_temp.note('0g renfort du jour : niveau signaler vrai, bureau faux, gerant faux', pg_temp.joue(c.refuse, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''pj1'', jsonb_build_array(public.catalogue_droit(%L, ''signaler''), public.catalogue_droit(%L, ''bureau''), public.catalogue_droit(%L, ''gerant''))', c.site, c.site, c.site)), 'OK');
  perform pg_temp.chk('0h valeurs du renfort du jour', pg_temp.sv('pj1') = '[true, false, false]'::jsonb, coalesce(pg_temp.sv('pj1')::text, 'aucun retour'));
  perform pg_temp.note('0i renfort du jour : site etranger refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('x', c.autre_site, c.t3, 'A', 'nom:ESSAI-CC1-P1', null, null)), 'P0001:droit_refuse');
  sc := c.refuse;

  -- 1 Signaler : B avec proposition ; première observation, première anomalie, statut proposition_a_examiner.
  perform pg_temp.note('1a signaler B par le renfort du jour', pg_temp.joue(sc, 'authenticated', pg_temp.sig('b1', c.site, c.t1, 'B', 'nom:ESSAI-CC1-B', 'ESSAI-CAT-ANCIENNE', 'ESSAI-CAT-NOUVELLE')), 'OK');
  perform pg_temp.chk('1b premiere observation neuve, anomalie neuve, statut proposition', (pg_temp.sv('b1') ->> 'observation_neuve') = 'true' and (pg_temp.sv('b1') ->> 'anomalie_neuve') = 'true'
    and (pg_temp.sv('b1') ->> 'statut') = 'proposition_a_examiner' and (pg_temp.sv('b1') ->> 'deja_dans_tournee') = 'false', coalesce(pg_temp.sv('b1')::text, 'aucun retour'));
  a_b := (pg_temp.sv('b1') ->> 'anomalie_id')::uuid;

  -- 2 Dédoublonnage : le même produit dans la même tournée = une observation et une anomalie.
  perform pg_temp.note('2a meme produit, meme tournee : accepte', pg_temp.joue(sc, 'authenticated', pg_temp.sig('b2', c.site, c.t1, 'B', 'nom:ESSAI-CC1-B', 'ESSAI-CAT-ANCIENNE', 'ESSAI-CAT-NOUVELLE')), 'OK');
  perform pg_temp.chk('2b deja dans la tournee, rien de neuf', (pg_temp.sv('b2') ->> 'deja_dans_tournee') = 'true' and (pg_temp.sv('b2') ->> 'observation_neuve') = 'false' and (pg_temp.sv('b2') ->> 'anomalie_neuve') = 'false', coalesce(pg_temp.sv('b2')::text, 'aucun retour'));
  insert into res select '2c une seule observation par produit et tournee', count(*) = 1, count(*) || ' observation(s)' from catalogue_observations where cle_article = 'nom:ESSAI-CC1-B' and tournee_id = c.t1;
  insert into res select '2d une seule anomalie par produit et type', count(*) = 1, count(*) || ' anomalie(s)' from catalogue_anomalies where cle_article = 'nom:ESSAI-CC1-B' and type = 'B';
  insert into res select '2e un seul evenement detecte, une seule proposition', count(*) filter (where statut = 'detecte') = 1 and count(*) filter (where statut = 'proposition_a_examiner') = 1 and count(*) = 2, count(*) || ' evenement(s)' from catalogue_anomalie_evenements where anomalie_id = a_b;
  -- 3 Même produit, autre tournée, autre personne : une observation de plus, aucune anomalie de plus, déjà signalé.
  perform pg_temp.note('3a meme produit, autre tournee, manager', pg_temp.joue(c.manager, 'authenticated', pg_temp.sig('b3', c.site, c.t2, 'B', 'nom:ESSAI-CC1-B', 'ESSAI-CAT-ANCIENNE', 'ESSAI-CAT-NOUVELLE')), 'OK');
  perform pg_temp.chk('3b deja signalee, aucune anomalie neuve', (pg_temp.sv('b3') ->> 'deja_signalee') = 'true' and (pg_temp.sv('b3') ->> 'anomalie_neuve') = 'false' and (pg_temp.sv('b3') ->> 'observation_neuve') = 'true', coalesce(pg_temp.sv('b3')::text, 'aucun retour'));
  insert into res select '3c deux observations, une anomalie', (select count(*) from catalogue_observations where cle_article = 'nom:ESSAI-CC1-B') = 2 and (select count(*) from catalogue_anomalies where cle_article = 'nom:ESSAI-CC1-B') = 1, 'observations et anomalies du produit B';

  -- 4 Cas A : une observation, aucune anomalie, aucun statut.
  perform pg_temp.note('4a signaler A', pg_temp.joue(sc, 'authenticated', pg_temp.sig('a1', c.site, c.t1, 'A', 'nom:ESSAI-CC1-A', 'ESSAI-CAT-X', null)), 'OK');
  perform pg_temp.chk('4b A : aucune anomalie dans le retour', (pg_temp.sv('a1') ->> 'anomalie_id') is null and (pg_temp.sv('a1') ->> 'statut') is null, coalesce(pg_temp.sv('a1')::text, 'aucun retour'));
  insert into res select '4c A : aucune anomalie en table', count(*) = 0, count(*) || ' anomalie(s)' from catalogue_anomalies where cle_article = 'nom:ESSAI-CC1-A';
  -- 5 Cas C, D, E : une anomalie chacun, statut detecte.
  perform pg_temp.note('5a signaler C sans proposition', pg_temp.joue(sc, 'authenticated', pg_temp.sig('c1', c.site, c.t1, 'C', 'nom:ESSAI-CC1-C', null, null)), 'OK');
  perform pg_temp.note('5b signaler D', pg_temp.joue(sc, 'authenticated', pg_temp.sig('d1', c.site, c.t1, 'D', 'code:ESSAI-CC1-D', null, null)), 'OK');
  perform pg_temp.note('5c signaler E', pg_temp.joue(sc, 'authenticated', pg_temp.sig('e1', c.site, c.t1, 'E', 'gtin14:00000000ESSAI1', null, null)), 'OK');
  perform pg_temp.chk('5d C, D, E : statut detecte', (pg_temp.sv('c1') ->> 'statut') = 'detecte' and (pg_temp.sv('d1') ->> 'statut') = 'detecte' and (pg_temp.sv('e1') ->> 'statut') = 'detecte', 'statuts de C, D, E');
  a_c := (pg_temp.sv('c1') ->> 'anomalie_id')::uuid; a_d := (pg_temp.sv('d1') ->> 'anomalie_id')::uuid;
  -- 6 Valeurs invalides.
  perform pg_temp.note('6a cas inconnu (F, lot 2)', pg_temp.joue(sc, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'F', 'nom:ESSAI-CC1-X', null, null)), 'P0001:valeur_invalide');
  perform pg_temp.note('6b cle sans prefixe', pg_temp.joue(sc, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'ESSAI-CC1-X', null, null)), 'P0001:valeur_invalide');
  perform pg_temp.note('6c proposition sur un cas D', pg_temp.joue(sc, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'D', 'nom:ESSAI-CC1-X', 'AAA', 'BBB')), 'P0001:valeur_invalide');
  perform pg_temp.note('6d proposition egale a la categorie de l''import', pg_temp.joue(sc, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-X', 'AAA', 'AAA')), 'P0001:valeur_invalide');
  perform pg_temp.note('6e tournee absente', pg_temp.joue(sc, 'authenticated', pg_temp.sig('x', c.site, null, 'B', 'nom:ESSAI-CC1-X', null, null)), 'P0001:valeur_invalide');
  insert into res select '6f aucune ligne ecrite par les refus', count(*) = 0, count(*) || ' ligne(s)' from catalogue_observations where cle_article = 'nom:ESSAI-CC1-X';
  -- 7 Rôles refusés, autre site, anon.
  perform pg_temp.ferme(c.refuse);
  perform pg_temp.note('7a ' || coalesce(c.role_refuse, '?') || ' sans service : refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-R', null, null)), 'P0001:droit_refuse');
  perform pg_temp.prend(c.refuse, c.site, 'renfort');
  if c.autre_gerant is null then perform pg_temp.nonjoue('7b gerant d un autre site', 'aucun gerant non createur sur un autre site');
  else perform pg_temp.note('7b gerant d un autre site signale sur ce site', pg_temp.joue(c.autre_gerant, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-R', null, null)), 'P0001:droit_refuse'); end if;
  perform pg_temp.note('7c gerant du site vise un autre site', pg_temp.joue(c.gerant, 'authenticated', pg_temp.sig('x', c.autre_site, c.t3, 'B', 'nom:ESSAI-CC1-R', null, null)), 'P0001:droit_refuse');
  perform pg_temp.note('7d anon refuse (execute)', pg_temp.joue(null, 'anon', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-R', null, null)), '42501');
  perform pg_temp.note('7e sans connexion (authenticated sans sub)', pg_temp.joue(null, 'authenticated', pg_temp.sig('x', c.site, c.t3, 'B', 'nom:ESSAI-CC1-R', null, null)), 'P0001:non_authentifie');
  insert into res select '7f aucune ligne ecrite par les refus', count(*) = 0, count(*) || ' ligne(s)' from catalogue_observations where cle_article = 'nom:ESSAI-CC1-R';

  -- 8 Statuts : approuver et déclarer appliquée = gérant seul, côté serveur.
  perform pg_temp.note('8a manager : approuver refuse', pg_temp.joue(c.manager, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''correction_approuvee'', null)', c.site, a_b)), 'P0001:droit_refuse');
  perform pg_temp.note('8b manager : declarer appliquee refuse', pg_temp.joue(c.manager, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''correction_declaree_appliquee'', null)', c.site, a_b)), 'P0001:droit_refuse');
  perform pg_temp.note('8c renfort du jour : proposer refuse (niveau bureau)', pg_temp.joue(c.refuse, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''proposition_a_examiner'', null)', c.site, a_c)), 'P0001:droit_refuse');
  perform pg_temp.note('8d manager : proposer accepte', pg_temp.joue(c.manager, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''proposition_a_examiner'', ''ESSAI-CC1'')', c.site, a_c)), 'OK');
  perform pg_temp.note('8e gerant : declarer appliquee avant approbation', pg_temp.joue(c.gerant, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''correction_declaree_appliquee'', null)', c.site, a_c)), 'P0001:transition_refusee');
  perform pg_temp.note('8f gerant : approuver accepte', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''ap'', public.controle_catalogue_changer_statut(%L, %L, ''correction_approuvee'', ''ESSAI-CC1'')', c.site, a_c)), 'OK');
  perform pg_temp.note('8g gerant : declarer appliquee accepte', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''de'', public.controle_catalogue_changer_statut(%L, %L, ''correction_declaree_appliquee'', null)', c.site, a_c)), 'OK');
  perform pg_temp.note('8h gerant : redeclarer est idempotent', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''de2'', public.controle_catalogue_changer_statut(%L, %L, ''correction_declaree_appliquee'', null)', c.site, a_c)), 'OK');
  perform pg_temp.chk('8i idempotence : deja = true', (pg_temp.sv('de2') ->> 'deja') = 'true' and (pg_temp.sv('de') ->> 'deja') = 'false', coalesce(pg_temp.sv('de2')::text, 'aucun retour'));
  perform pg_temp.note('8j detecte ne se pose pas depuis le client', pg_temp.joue(c.gerant, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''detecte'', null)', c.site, a_d)), 'P0001:valeur_invalide');
  perform pg_temp.note('8k statut inconnu', pg_temp.joue(c.gerant, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''corrige_dans_decenium'', null)', c.site, a_d)), 'P0001:valeur_invalide');
  perform pg_temp.note('8l anomalie inconnue', pg_temp.joue(c.gerant, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, gen_random_uuid(), ''correction_approuvee'', null)', c.site)), 'P0001:introuvable');
  if c.autre_gerant is null then perform pg_temp.nonjoue('8m gerant d un autre site approuve', 'aucun gerant non createur sur un autre site');
  else perform pg_temp.note('8m gerant d un autre site approuve : refuse', pg_temp.joue(c.autre_gerant, 'authenticated', format('select public.controle_catalogue_changer_statut(%L, %L, ''correction_approuvee'', null)', c.site, a_d)), 'P0001:droit_refuse'); end if;
  insert into res select '8n le statut courant de l''anomalie C est declaree appliquee', (select statut from catalogue_anomalie_evenements where anomalie_id = a_c order by cree_le desc, id desc limit 1) = 'correction_declaree_appliquee', 'dernier evenement de l''anomalie C';
  insert into res select '8o evenements de C dans l''ordre', (select string_agg(statut, '>' order by cree_le, id) from catalogue_anomalie_evenements where anomalie_id = a_c) = 'detecte>proposition_a_examiner>correction_approuvee>correction_declaree_appliquee', 'ordre des evenements';

  -- 9 Écritures directes : D6 tient aussi sans la RPC.
  perform pg_temp.note('9a manager : insertion directe d''une approbation', pg_temp.joue(c.manager, 'authenticated', format('insert into public.catalogue_anomalie_evenements (site, anomalie_id, statut, employee_id) values (%L, %L, ''correction_approuvee'', %L)', c.site, a_d, c.manager)), '42501');
  perform pg_temp.note('9b gerant : declaration directe sans approbation', pg_temp.joue(c.gerant, 'authenticated', format('insert into public.catalogue_anomalie_evenements (site, anomalie_id, statut, employee_id) values (%L, %L, ''correction_declaree_appliquee'', %L)', c.site, a_d, c.gerant)), 'P0001:transition_refusee');
  perform pg_temp.note('9c evenement signe par un autre employe', pg_temp.joue(c.gerant, 'authenticated', format('insert into public.catalogue_anomalie_evenements (site, anomalie_id, statut, employee_id) values (%L, %L, ''correction_approuvee'', %L)', c.site, a_d, c.manager)), '42501');
  perform pg_temp.note('9d observation directe sur un autre site', pg_temp.joue(c.manager, 'authenticated', format('insert into public.catalogue_observations (site, tournee_id, employee_id, cle_article, cas) values (%L, %L, %L, ''nom:ESSAI-CC1-Z'', ''A'')', c.autre_site, c.t3, c.manager)), '42501|23514|P0001|42P01');
  perform pg_temp.note('9e observation directe pour un autre employe', pg_temp.joue(c.manager, 'authenticated', format('insert into public.catalogue_observations (site, tournee_id, employee_id, cle_article, cas) values (%L, %L, %L, ''nom:ESSAI-CC1-Z'', ''A'')', c.site, c.t3, c.gerant)), '42501');
  perform pg_temp.note('9f observation directe avec vu_le fourni', pg_temp.joue(c.manager, 'authenticated', format('insert into public.catalogue_observations (site, tournee_id, employee_id, cle_article, cas, vu_le) values (%L, %L, %L, ''nom:ESSAI-CC1-Z'', ''A'', now())', c.site, c.t3, c.manager)), '42501');
  perform pg_temp.note('9g observation directe : colonne de quantite inexistante', pg_temp.joue(c.manager, 'authenticated', format('insert into public.catalogue_observations (site, tournee_id, employee_id, cle_article, cas, quantite) values (%L, %L, %L, ''nom:ESSAI-CC1-Z'', ''A'', 3)', c.site, c.t3, c.manager)), '42703');
  perform pg_temp.note('9h update refuse (gerant)', pg_temp.joue(c.gerant, 'authenticated', 'update public.catalogue_anomalies set motif = ''X'' where cle_article like ''nom:ESSAI-CC1%'''), '42501');
  perform pg_temp.note('9i delete refuse (gerant)', pg_temp.joue(c.gerant, 'authenticated', 'delete from public.catalogue_anomalies where cle_article like ''nom:ESSAI-CC1%'''), '42501');
  perform pg_temp.note('9j delete evenements refuse (gerant)', pg_temp.joue(c.gerant, 'authenticated', 'delete from public.catalogue_anomalie_evenements'), '42501');
  perform pg_temp.note('9k truncate refuse (gerant)', pg_temp.joue(c.gerant, 'authenticated', 'truncate public.catalogue_observations'), '42501');
  insert into res select '9l aucune ligne ecrite par les refus directs', count(*) = 0, count(*) || ' ligne(s)' from catalogue_observations where cle_article = 'nom:ESSAI-CC1-Z';

  -- 10 Lecture : lister (bureau) et tournée.
  perform pg_temp.note('10a manager : lister', pg_temp.joue(c.manager, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''l1'', public.controle_catalogue_lister(%L)', c.site)), 'OK');
  perform pg_temp.chk('10b la liste porte les quatre anomalies d''essai et distingue les deux categories',
    (select count(*) from jsonb_array_elements(pg_temp.sv('l1') -> 'anomalies') x where x ->> 'cle_article' like 'nom:ESSAI-CC1%' or x ->> 'cle_article' like 'code:ESSAI-CC1%' or x ->> 'cle_article' like 'gtin14:00000000ESSAI%') = 4
    and exists (select 1 from jsonb_array_elements(pg_temp.sv('l1') -> 'anomalies') x where x ->> 'cle_article' = 'nom:ESSAI-CC1-B' and x ->> 'categorie_import' = 'ESSAI-CAT-ANCIENNE' and x ->> 'categorie_proposee' = 'ESSAI-CAT-NOUVELLE' and x ->> 'statut' = 'proposition_a_examiner'),
    'anomalies d''essai dans la liste');
  perform pg_temp.note('10c gerant : lister filtre par statut et type', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''l2'', public.controle_catalogue_lister(%L, ''correction_declaree_appliquee'', ''C'')', c.site)), 'OK');
  perform pg_temp.chk('10d le filtre rend l''anomalie C declaree appliquee', exists (select 1 from jsonb_array_elements(pg_temp.sv('l2') -> 'anomalies') x where x ->> 'cle_article' = 'nom:ESSAI-CC1-C'), 'filtre statut et type');
  perform pg_temp.note('10e renfort du jour : lister refuse (niveau bureau)', pg_temp.joue(c.refuse, 'authenticated', format('select public.controle_catalogue_lister(%L)', c.site)), 'P0001:droit_refuse');
  perform pg_temp.note('11f renfort du jour : ne voit pas les observations du manager (tournee 2)', pg_temp.joue(c.refuse, 'authenticated', format('select 1/(case when (select count(*) from public.catalogue_observations where tournee_id = %L) = 0 then 1 else 0 end)', c.t2)), 'OK');
  perform pg_temp.note('11i renfort du jour : lit les anomalies du site', pg_temp.joue(c.refuse, 'authenticated', 'select 1/(select count(*) from public.catalogue_anomalies where cle_article like ''nom:ESSAI-CC1%'')'), 'OK');
  perform pg_temp.ferme(c.refuse);
  perform pg_temp.note('10f compte sans service : lister refuse', pg_temp.joue(c.refuse, 'authenticated', format('select public.controle_catalogue_lister(%L)', c.site)), 'P0001:droit_refuse');
  if c.autre_gerant is null then perform pg_temp.nonjoue('10g gerant d un autre site : lister', 'aucun gerant non createur sur un autre site');
  else perform pg_temp.note('10g gerant d un autre site : lister refuse', pg_temp.joue(c.autre_gerant, 'authenticated', format('select public.controle_catalogue_lister(%L)', c.site)), 'P0001:droit_refuse'); end if;
  perform pg_temp.note('10h statut de filtre inconnu', pg_temp.joue(c.gerant, 'authenticated', format('select public.controle_catalogue_lister(%L, ''corrige'')', c.site)), 'P0001:valeur_invalide');
  perform pg_temp.note('10i manager : compteur de la tournee', pg_temp.joue(c.manager, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''t1'', public.controle_catalogue_tournee(%L, %L)', c.site, c.t1)), 'OK');
  perform pg_temp.chk('10j compteur : 5 observations (A, B, C, D, E), 4 anomalies', (pg_temp.sv('t1') ->> 'observations') = '5' and (pg_temp.sv('t1') ->> 'anomalies') = '4' and (pg_temp.sv('t1') -> 'par_cas' ->> 'A') = '1', coalesce(pg_temp.sv('t1')::text, 'aucun retour'));
  perform pg_temp.note('10k compte sans service : compteur refuse', pg_temp.joue(c.refuse, 'authenticated', format('select public.controle_catalogue_tournee(%L, %L)', c.site, c.t1)), 'P0001:droit_refuse');

  -- 11 Isolation par la RLS (lecture directe des tables).
  perform pg_temp.note('11a manager : lecture des anomalies', pg_temp.joue(c.manager, 'authenticated', 'select 1/(select count(*) from public.catalogue_anomalies where cle_article like ''nom:ESSAI-CC1%'')'), 'OK');
  perform pg_temp.note('11b refuse : zero anomalie', pg_temp.joue(c.refuse, 'authenticated', 'select 1/(case when (select count(*) from public.catalogue_anomalies) = 0 then 1 else 0 end)'), 'OK');
  perform pg_temp.note('11c refuse : zero observation', pg_temp.joue(c.refuse, 'authenticated', 'select 1/(case when (select count(*) from public.catalogue_observations) = 0 then 1 else 0 end)'), 'OK');
  perform pg_temp.note('11d refuse : zero evenement', pg_temp.joue(c.refuse, 'authenticated', 'select 1/(case when (select count(*) from public.catalogue_anomalie_evenements) = 0 then 1 else 0 end)'), 'OK');
  if c.autre_gerant is null then perform pg_temp.nonjoue('11e gerant d un autre site : zero ligne', 'aucun gerant non createur sur un autre site');
  else perform pg_temp.note('11e gerant d un autre site : zero ligne d''essai', pg_temp.joue(c.autre_gerant, 'authenticated', 'select 1/(case when (select count(*) from public.catalogue_anomalies where cle_article like ''nom:ESSAI-CC1%'') = 0 and (select count(*) from public.catalogue_observations where cle_article like ''nom:ESSAI-CC1%'') = 0 then 1 else 0 end)'), 'OK'); end if;
  perform pg_temp.note('11g anon : lecture refusee', pg_temp.joue(null, 'anon', 'select count(*) from public.catalogue_anomalies'), '42501');
  perform pg_temp.note('11h anon : lister refuse', pg_temp.joue(null, 'anon', format('select public.controle_catalogue_lister(%L)', c.site)), '42501');

  -- 12 La fonction de droit, niveau par niveau.
  perform pg_temp.note('12a gerant : niveau gerant', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''d1'', to_jsonb(public.catalogue_droit(%L, ''gerant''))', c.site)), 'OK');
  perform pg_temp.note('12b manager : niveau gerant', pg_temp.joue(c.manager, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''d2'', to_jsonb(public.catalogue_droit(%L, ''gerant''))', c.site)), 'OK');
  perform pg_temp.note('12c manager : niveau bureau', pg_temp.joue(c.manager, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''d3'', to_jsonb(public.catalogue_droit(%L, ''bureau''))', c.site)), 'OK');
  perform pg_temp.note('12d compte sans service : niveau signaler', pg_temp.joue(c.refuse, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''d4'', to_jsonb(public.catalogue_droit(%L, ''signaler''))', c.site)), 'OK');
  perform pg_temp.note('12e niveau inconnu', pg_temp.joue(c.gerant, 'authenticated', format('insert into pg_temp.sortie (k, v) select ''d5'', to_jsonb(public.catalogue_droit(%L, ''tous''))', c.site)), 'OK');
  perform pg_temp.chk('12f valeurs de catalogue_droit', pg_temp.sv('d1') = 'true'::jsonb and pg_temp.sv('d2') = 'false'::jsonb and pg_temp.sv('d3') = 'true'::jsonb and pg_temp.sv('d4') = 'false'::jsonb and pg_temp.sv('d5') = 'false'::jsonb, 'gerant/gerant, manager/gerant, manager/bureau, refuse/signaler, niveau inconnu');
end $cas$;

-- 13 Aucune écriture hors des trois tables : comptes avant et après identiques.
insert into res select '13 aucune ecriture dans ' || a.t, a.n = (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', a.t), false, true, '')))[1]::text::bigint,
  'avant ' || a.n from avant a;
-- Aucune colonne de quantité dans les trois tables.
insert into res select '14 aucune colonne de quantite', count(*) = 0, coalesce(string_agg(c.relname || '.' || a.attname, ', '), 'aucune')
  from pg_attribute a join pg_class c on c.oid = a.attrelid
  where c.relnamespace = 'public'::regnamespace and c.relname in ('catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements') and a.attnum > 0 and not a.attisdropped
   and a.attname ~* 'quant|qte|stock|nombre|compt|montant|prix';
-- Droits de table : rien pour anon ; authenticated en lecture seule au niveau table.
insert into res select 'droit ' || r || ' ' || t || ' ' || d, has_table_privilege(r, 'public.' || t, d) = (r = 'authenticated' and d = 'select'), r || ' ' || d || ' = ' || has_table_privilege(r, 'public.' || t, d)
  from unnest(array['anon', 'authenticated']) r, unnest(array['catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements']) t,
       unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) d;
insert into res select 'insert colonne observations ' || col, has_column_privilege('authenticated', 'public.catalogue_observations', col, 'insert') = (col in ('site', 'tournee_id', 'employee_id', 'cle_article', 'code_lu', 'designation', 'categorie_import', 'cas')), col
  from unnest(array['id', 'site', 'tournee_id', 'employee_id', 'cle_article', 'code_lu', 'designation', 'categorie_import', 'cas', 'vu_le']) col;
insert into res select 'insert colonne evenements ' || col, has_column_privilege('authenticated', 'public.catalogue_anomalie_evenements', col, 'insert') = (col in ('site', 'anomalie_id', 'statut', 'employee_id', 'note')), col
  from unnest(array['id', 'site', 'anomalie_id', 'statut', 'employee_id', 'note', 'cree_le']) col;
-- Fonctions du lot et du poste du jour : EXECUTE pour authenticated, jamais pour anon ; les cinq du lot sont SECURITY INVOKER.
insert into res select 'execute ' || f, has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'), f
  from unnest(array['public.catalogue_droit(text, text)', 'public.controle_catalogue_signaler(text, uuid, text, text, text, text, text, text, text)', 'public.controle_catalogue_changer_statut(text, uuid, text, text)', 'public.controle_catalogue_lister(text, text, text)', 'public.controle_catalogue_tournee(text, uuid)', 'public.dates_courtes_poste_du_jour()']) f;
-- Fonctions PREEXISTANTES hors du lot (DETTE, non traitee ici) : authenticated peut les executer ; anon le peut aussi sur Test, elles rendent nul pour anon. Le lot ne touche pas a leurs ACL.
insert into res select 'execute (preexistante) ' || f, has_function_privilege('authenticated', f, 'execute'), f || ' : anon ' || case when has_function_privilege('anon', f, 'execute') then 'peut l''executer (dette preexistante)' else 'ne peut pas l''executer' end
  from unnest(array['public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) f;
insert into res select 'aucune fonction SECURITY DEFINER du controle catalogue', count(*) = 0, count(*) || ' fonction(s)'
  from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'controle\_catalogue\_%' or p.proname in ('catalogue_droit', 'catalogue_evenement_ordre')) and p.prosecdef;
insert into res select 'aucune politique update, delete ni all', count(*) = 0, count(*) || ' politique(s)' from pg_policies where tablename in ('catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements') and cmd in ('UPDATE', 'DELETE', 'ALL');
insert into res select 'tache de purge a 90 jours', count(*) = 1, count(*) || ' tache(s)' from cron.job where jobname = 'nexus_purge_controle_catalogue' and command like '%interval ''90 days''%';
insert into res select 'garde multisite sur les trois tables', count(*) = 3, count(*) || ' declencheur(s)' from pg_trigger t where not t.tgisinternal and t.tgname = 'zz_nexus_site_garde' and t.tgrelid in ('public.catalogue_observations'::regclass, 'public.catalogue_anomalies'::regclass, 'public.catalogue_anomalie_evenements'::regclass);

select cas, case when ok is null then 'NON JOUE' when ok then 'OK' else 'ECART' end as verdict, detail from res order by cas;
rollback;
