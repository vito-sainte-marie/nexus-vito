-- CONTROLE-CATALOGUE CC-1 bis : cas de droit, de lecture et d'isolation de controle_catalogue_identifier, a jouer par Guardian SEUL sur Test, apres
-- outils/controle-catalogue-identifier-avant.sql et apres les migrations 20261222120000 et 20261222130000. NON JOUE par l'auteur (aucune base).
-- Tout est annule : une seule transaction, ROLLBACK en derniere instruction. Les lignes de products et les services necessaires sont crees DANS la transaction
-- (marqueur : article commencant par 'ESSAI-CC1'), rien ne reste sur Test. Codes-barres fictifs a cle valide (prefixe 2, usage interne).
-- Meme choix de site et de comptes que outils/controle-catalogue-rls-test.sql, sans filtre compte_test. Un prealable manquant arrete le script (ECHEC PREALABLE).
begin;
create temp table res (cas text, ok boolean, detail text) on commit drop;
create temp table sortie (k text, v jsonb, t timestamptz default clock_timestamp()) on commit drop;
create temp table cpt as
  select g.id as gerant, g.site_id as site,
         (select e.id from employees e where e.role = 'manager' and coalesce(e.est_createur, false) = false and e.actif = true and e.site_id = g.site_id order by e.id limit 1) as manager,
         (select e.id from employees e where e.role in ('caissier', 'pompiste', 'vacataire') and e.actif = true and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse,
         (select e.id from employees e where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id order by e.site_id, e.id limit 1) as autre_gerant,
         (select s.site_id from sites s where s.site_id <> g.site_id order by s.site_id limit 1) as autre_site
  from (select e.id, e.site_id from employees e
        where e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.actif = true
          and exists (select 1 from employees m where m.role = 'manager' and coalesce(m.est_createur, false) = false and m.actif = true and m.site_id = e.site_id)
          and exists (select 1 from employees c where c.role in ('caissier', 'pompiste', 'vacataire') and c.actif = true and c.site_id = e.site_id)
        order by e.site_id, e.id limit 1) g;
do $prealable$
begin
  if (select count(*) from cpt) <> 1 then
    raise exception 'ECHEC PREALABLE : aucun site n''a ensemble un gerant actif non createur, un manager actif non createur et un compte actif caissier, pompiste ou vacataire ; les cas ne peuvent pas etre joues';
  end if;
  if (select autre_site from cpt) is null then
    raise exception 'ECHEC PREALABLE : un seul site existe, le cas autre site ne peut pas etre joue';
  end if;
  if to_regprocedure('public.controle_catalogue_identifier(text, text, integer)') is null then
    raise exception 'ECHEC PREALABLE : controle_catalogue_identifier absente (migration 20261222130000 non appliquee)';
  end if;
end $prealable$;
grant select on pg_temp.res to public;
grant select on pg_temp.cpt to public;
grant select, insert on pg_temp.sortie to public;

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
create function pg_temp.sv(p_k text) returns jsonb language sql as $$ select v from sortie where k = p_k order by t desc limit 1 $$;
create function pg_temp.id(p_k text, p_site text, p_q text, p_lim integer default 20) returns text language sql as $$
  select format('insert into pg_temp.sortie (k, v) select %L, public.controle_catalogue_identifier(%L, %L, %s)', p_k, p_site, p_q, coalesce(p_lim::text, 'null')) $$;
create function pg_temp.ferme(p_uid uuid) returns void language sql as $$
  update public.shifts set statut = 'termine', heure_fin = now(), cloture_source = 'test', cloture_le = now(), cloture_motif = 'ESSAI-CC1 annule par rollback'
   where employee_id = p_uid and statut = 'en_cours' $$;
create function pg_temp.prend(p_uid uuid, p_site text, p_role text) returns void language sql as $$
  select pg_temp.ferme(p_uid);
  insert into public.shifts (employee_id, site, site_id, role, statut, heure_debut) values (p_uid, p_site, p_site, p_role, 'en_cours', now()) $$;

-- Jeu d'essai (propriétaire, annulé) : périodes 1 (ancienne) et 2 (récente).
-- code ...015 : même article, catégorie A puis « Non classé » (proposition attendue : A)
-- code ...022 : même article, catégorie A puis B (deux autres catégories : aucune proposition)
-- code ...039 : deux articles distincts dans la même période (ambiguité réelle : deux lignes)
-- code ...046 : article renommé d'une période à l'autre, même catégorie (une seule ligne, libellé récent)
-- code ...053 : une seule catégorie, constante (aucune proposition, une seule catégorie vue)
-- ligne du site étranger : même code ...015, autre site (ne doit jamais sortir)
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres, prix_achat, prix_vente, quantite, ca, marge)
select c.site, d1, f1, 'ESSAI-CAT-A', 'ESSAI-CC1 article un', '2000000000015', 12.34, 23.45, 99, 1000, 500 from cpt c, (values ('2026-09-01'::date, '2026-09-30'::date)) v(d1, f1);
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres, prix_achat, prix_vente, quantite, ca, marge)
select c.site, '2026-10-01', '2026-10-31', 'Non classé', 'ESSAI-CC1 article un', '2000000000015', 12.34, 23.45, 99, 1000, 500 from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-09-01', '2026-09-30', 'ESSAI-CAT-A', 'ESSAI-CC1 article deux', '2000000000022' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-B', 'ESSAI-CC1 article deux', '2000000000022' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-A', 'ESSAI-CC1 article trois X', '2000000000039' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-A', 'ESSAI-CC1 article trois Y', '2000000000039' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-09-01', '2026-09-30', 'ESSAI-CAT-A', 'ESSAI-CC1 ancien nom', '2000000000046' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-A', 'ESSAI-CC1 nouveau nom', '2000000000046' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-A', 'ESSAI-CC1 article cinq', '2000000000053' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.autre_site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-ETRANGER', 'ESSAI-CC1 etranger', '2000000000015' from cpt c;
insert into products (site, periode_debut, periode_fin, categorie, article, code_barres) select c.site, '2026-10-01', '2026-10-31', 'ESSAI-CAT-A', 'ESSAI-CC1 lot ' || g, null from cpt c, generate_series(1, 60) g;
create temp table avant as select count(*) as n from products where article not like 'ESSAI-CC1%';
grant select on pg_temp.avant to public;
-- Rattachements de Dates courtes (lignes de test, DANS la transaction annulée ; le script s'exécute avec le rôle propriétaire, qui contourne la RLS forcée de cette table : sinon adapter) :
--   ...060 -> ...053 (code secondaire rattaché) ; ...077 -> ...060 (chaîne de deux) ; ...084 -> ...053 annulé ; ...091 -> ...053 sur UN AUTRE SITE ;
--   ...107 -> CC1-CH-1 -> ... -> CC1-CH-21 (chaîne de 22 maillons, au-delà des 20 que suit la fonction existante).
insert into dates_courtes_correspondances (site, type_cle, cle_ancienne, cle_nouvelle, saisi_par) select c.site, 'ean', v.a, v.n, c.gerant from cpt c, (values ('2000000000060', '2000000000053'), ('2000000000077', '2000000000060')) v(a, n);
insert into dates_courtes_correspondances (site, type_cle, cle_ancienne, cle_nouvelle, saisi_par, annule_le, annule_par, motif_annulation) select c.site, 'ean', '2000000000084', '2000000000053', c.gerant, now(), c.gerant, 'ESSAI-CC1 annule par rollback' from cpt c;
insert into dates_courtes_correspondances (site, type_cle, cle_ancienne, cle_nouvelle, saisi_par) select c.autre_site, 'ean', '2000000000091', '2000000000053', c.gerant from cpt c;
insert into dates_courtes_correspondances (site, type_cle, cle_ancienne, cle_nouvelle, saisi_par) select c.site, 'ean', case g when 1 then '2000000000107' else 'CC1-CH-' || (g - 1) end, 'CC1-CH-' || g, c.gerant from cpt c, generate_series(1, 21) g;
create temp table avant_corr as select count(*) as n from dates_courtes_correspondances;
grant select on pg_temp.avant_corr to public;

do $cas$
declare c record;
begin
  select * into c from cpt;
  perform pg_temp.ferme(c.refuse);
  -- Droit : même niveau que signaler (bureau ou renfort du jour).
  perform pg_temp.note('1a manager : identifier par code', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('m1', c.site, '2000000000015')), 'OK');
  perform pg_temp.note('1b gerant : identifier par code', pg_temp.joue(c.gerant, 'authenticated', pg_temp.id('g1', c.site, '2000000000015')), 'OK');
  perform pg_temp.note('1c compte sans service : refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.id('x', c.site, '2000000000015')), 'P0001:droit_refuse');
  perform pg_temp.prend(c.refuse, c.site, 'pompiste');
  perform pg_temp.note('1d pompiste du jour : refuse', pg_temp.joue(c.refuse, 'authenticated', pg_temp.id('x', c.site, '2000000000015')), 'P0001:droit_refuse');
  perform pg_temp.prend(c.refuse, c.site, 'renfort');
  perform pg_temp.note('1e fiche ' || 'caissier, pompiste ou vacataire qui a pris le renfort du jour : accepte', pg_temp.joue(c.refuse, 'authenticated', pg_temp.id('r1', c.site, '2000000000015')), 'OK');
  perform pg_temp.note('1f site etranger refuse (gerant du site vise un autre site)', pg_temp.joue(c.gerant, 'authenticated', pg_temp.id('x', c.autre_site, '2000000000015')), 'P0001:droit_refuse');
  if c.autre_gerant is null then insert into res values ('1g gerant d un autre site refuse', false, 'ECART : aucun gerant non createur sur un autre site, cas non joue');
  else perform pg_temp.note('1g gerant d un autre site refuse', pg_temp.joue(c.autre_gerant, 'authenticated', pg_temp.id('x', c.site, '2000000000015')), 'P0001:droit_refuse'); end if;
  perform pg_temp.note('1h anon refuse', pg_temp.joue(null, 'anon', pg_temp.id('x', c.site, '2000000000015')), '42501');
  perform pg_temp.note('1i sans connexion', pg_temp.joue(null, 'authenticated', pg_temp.id('x', c.site, '2000000000015')), 'P0001:non_authentifie');
  -- Requête.
  perform pg_temp.note('2a requete vide', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('x', c.site, '')), 'P0001:valeur_invalide');
  perform pg_temp.note('2b requete d un caractere', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('x', c.site, 'a')), 'P0001:valeur_invalide');
  perform pg_temp.note('2c requete de 81 caracteres', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('x', c.site, repeat('a', 81))), 'P0001:valeur_invalide');
  perform pg_temp.note('2d requete nulle', pg_temp.joue(c.manager, 'authenticated', 'select public.controle_catalogue_identifier(''' || c.site || ''', null)'), 'P0001:valeur_invalide');
  -- Résultats.
  perform pg_temp.chk('3a un code : une ligne, categorie de l''import la plus recente et categories vues',
    jsonb_array_length(pg_temp.sv('m1') -> 'articles') = 1 and pg_temp.sv('m1') -> 'articles' -> 0 ->> 'categorie_import' = 'Non classé'
    and pg_temp.sv('m1') -> 'articles' -> 0 -> 'categories_vues' = '["ESSAI-CAT-A", "Non classé"]'::jsonb, coalesce(pg_temp.sv('m1')::text, 'aucun retour'));
  perform pg_temp.chk('3b une seule autre categorie, la plus recente est Non classe : proposition = A', pg_temp.sv('m1') -> 'articles' -> 0 ->> 'categorie_proposee' = 'ESSAI-CAT-A', coalesce(pg_temp.sv('m1')::text, 'aucun retour'));
  perform pg_temp.note('3c deux categories reelles', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('m2', c.site, '2000000000022')), 'OK');
  perform pg_temp.chk('3d deux autres categories : aucune proposition', jsonb_array_length(pg_temp.sv('m2') -> 'articles') = 1 and (pg_temp.sv('m2') -> 'articles' -> 0 -> 'categorie_proposee') = 'null'::jsonb and jsonb_array_length(pg_temp.sv('m2') -> 'articles' -> 0 -> 'categories_vues') = 2, coalesce(pg_temp.sv('m2')::text, 'aucun retour'));
  perform pg_temp.note('3e ambiguite reelle', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('m3', c.site, '2000000000039')), 'OK');
  perform pg_temp.chk('3f deux articles distincts dans la meme periode : tous rendus', jsonb_array_length(pg_temp.sv('m3') -> 'articles') = 2, coalesce(pg_temp.sv('m3')::text, 'aucun retour'));
  perform pg_temp.note('3g article renomme', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('m4', c.site, '2000000000046')), 'OK');
  perform pg_temp.chk('3h article renomme : une seule ligne, libelle recent, pas de doublon', jsonb_array_length(pg_temp.sv('m4') -> 'articles') = 1 and pg_temp.sv('m4') -> 'articles' -> 0 ->> 'libelle' = 'ESSAI-CC1 nouveau nom', coalesce(pg_temp.sv('m4')::text, 'aucun retour'));
  perform pg_temp.note('3i categorie constante', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('m5', c.site, '2000000000053')), 'OK');
  perform pg_temp.chk('3j une categorie vue, aucune proposition', jsonb_array_length(pg_temp.sv('m5') -> 'articles' -> 0 -> 'categories_vues') = 1 and pg_temp.sv('m5') -> 'articles' -> 0 -> 'categorie_proposee' = 'null'::jsonb, coalesce(pg_temp.sv('m5')::text, 'aucun retour'));
  perform pg_temp.note('3k recherche par designation (sous-chaine)', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('n1', c.site, 'ESSAI-CC1 article trois')), 'OK');
  perform pg_temp.chk('3l sous-chaine : les deux articles trois, aucun autre', jsonb_array_length(pg_temp.sv('n1') -> 'articles') = 2, coalesce(pg_temp.sv('n1')::text, 'aucun retour'));
  perform pg_temp.chk('3l2 deux articles de meme code et meme periode restent deux lignes, aux libelles distincts (cas E visible par le nom)', (select count(distinct a ->> 'libelle') from jsonb_array_elements(pg_temp.sv('n1') -> 'articles') a) = 2, coalesce(pg_temp.sv('n1')::text, 'aucun retour'));
  perform pg_temp.note('3m recherche voisine sans sous-chaine', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('n2', c.site, 'ESSAI-CC1 articel trois')), 'OK');
  perform pg_temp.chk('3n aucune ressemblance de nom : faute de frappe = aucun resultat', jsonb_array_length(pg_temp.sv('n2') -> 'articles') = 0, coalesce(pg_temp.sv('n2')::text, 'aucun retour'));
  perform pg_temp.note('3o limite demandee de 500', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('n3', c.site, 'ESSAI-CC1 lot', 500)), 'OK');
  perform pg_temp.chk('3p resultat borne a 50', jsonb_array_length(pg_temp.sv('n3') -> 'articles') = 50, coalesce(jsonb_array_length(pg_temp.sv('n3') -> 'articles')::text, 'aucun retour'));
  perform pg_temp.note('3q limite de 3', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('n4', c.site, 'ESSAI-CC1 lot', 3)), 'OK');
  perform pg_temp.chk('3r limite de 3 respectee', jsonb_array_length(pg_temp.sv('n4') -> 'articles') = 3, coalesce(jsonb_array_length(pg_temp.sv('n4') -> 'articles')::text, 'aucun retour'));
  -- Rattachements : un code secondaire est reconnu par rattachement, avec l'article principal ; ce n'est pas une anomalie.
  perform pg_temp.note('8a code secondaire rattache', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t1', c.site, '2000000000060')), 'OK');
  perform pg_temp.chk('8b le code secondaire rend l article principal, avec sa categorie, par rattachement', jsonb_array_length(pg_temp.sv('t1') -> 'articles') = 1 and pg_temp.sv('t1') -> 'articles' -> 0 ->> 'libelle' = 'ESSAI-CC1 article cinq' and pg_temp.sv('t1') -> 'articles' -> 0 ->> 'categorie_import' = 'ESSAI-CAT-A' and (pg_temp.sv('t1') -> 'articles' -> 0 -> 'par_rattachement') = 'true'::jsonb, coalesce(pg_temp.sv('t1')::text, 'aucun retour'));
  perform pg_temp.note('8c chaine de deux rattachements', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t2', c.site, '2000000000077')), 'OK');
  perform pg_temp.chk('8d la chaine de deux est suivie jusqu a l article principal', jsonb_array_length(pg_temp.sv('t2') -> 'articles') = 1 and pg_temp.sv('t2') -> 'articles' -> 0 ->> 'libelle' = 'ESSAI-CC1 article cinq' and (pg_temp.sv('t2') -> 'articles' -> 0 -> 'par_rattachement') = 'true'::jsonb, coalesce(pg_temp.sv('t2')::text, 'aucun retour'));
  perform pg_temp.note('8e rattachement annule', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t3', c.site, '2000000000084')), 'OK');
  perform pg_temp.chk('8f un rattachement annule n est plus suivi (code non reconnu : cas D)', jsonb_array_length(pg_temp.sv('t3') -> 'articles') = 0, coalesce(pg_temp.sv('t3')::text, 'aucun retour'));
  perform pg_temp.note('8g rattachement d un autre site', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t4', c.site, '2000000000091')), 'OK');
  perform pg_temp.chk('8h un rattachement d un autre site n est pas suivi (isolation)', jsonb_array_length(pg_temp.sv('t4') -> 'articles') = 0, coalesce(pg_temp.sv('t4')::text, 'aucun retour'));
  perform pg_temp.note('8i code valide ni en catalogue ni rattache', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t5', c.site, '4006381333931')), 'OK');
  perform pg_temp.chk('8j un code non rattache et inconnu ne rend rien (cas D)', jsonb_array_length(pg_temp.sv('t5') -> 'articles') = 0, coalesce(pg_temp.sv('t5')::text, 'aucun retour'));
  perform pg_temp.note('8k chaine de 22 maillons', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t6', c.site, '2000000000107')), 'OK');
  perform pg_temp.chk('8l une chaine trop longue se termine sans erreur, comme la fonction existante (vingt maillons)', jsonb_array_length(pg_temp.sv('t6') -> 'articles') = 0, coalesce(pg_temp.sv('t6')::text, 'aucun retour'));
  perform pg_temp.note('8m le code principal lu directement', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('t7', c.site, '2000000000053')), 'OK');
  perform pg_temp.chk('8n le code principal n est pas rattache', (pg_temp.sv('t7') -> 'articles' -> 0 -> 'par_rattachement') = 'false'::jsonb and (pg_temp.sv('m1') -> 'articles' -> 0 -> 'par_rattachement') = 'false'::jsonb, coalesce(pg_temp.sv('t7')::text, 'aucun retour'));
  -- Isolation : la ligne du site étranger ne sort jamais.
  perform pg_temp.note('4a recherche du produit etranger', pg_temp.joue(c.manager, 'authenticated', pg_temp.id('e1', c.site, 'ESSAI-CC1 etranger')), 'OK');
  perform pg_temp.chk('4b aucun produit d un autre site', jsonb_array_length(pg_temp.sv('e1') -> 'articles') = 0 and not (pg_temp.sv('m1')::text like '%ETRANGER%'), coalesce(pg_temp.sv('e1')::text, 'aucun retour'));
  -- Colonnes : exactement cinq clés par article, aucun prix, aucun stock, aucune marge, aucune quantité.
  insert into res select '5 colonnes rendues : exactement six, aucune donnee de prix, stock, marge ou quantite',
    (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(pg_temp.sv('m1') -> 'articles') a, jsonb_object_keys(a) k) = 'categorie_import,categorie_proposee,categories_vues,ean,libelle,par_rattachement',
    coalesce((select string_agg(distinct k, ',' order by k) from jsonb_array_elements(pg_temp.sv('m1') -> 'articles') a, jsonb_object_keys(a) k), 'aucune');
  insert into res select '6 aucune valeur de prix dans le retour', not (pg_temp.sv('m1')::text like '%12.34%' or pg_temp.sv('m1')::text like '%23.45%'), 'prix du jeu d essai absents du retour';
end $cas$;

-- Aucune ecriture dans products (hors les lignes du jeu d'essai).
insert into res select '7b aucune ecriture dans dates_courtes_correspondances', (select count(*) from dates_courtes_correspondances) = (select n from avant_corr), 'lignes identiques apres les appels';
insert into res select '7 aucune ecriture dans products', (select count(*) from products where article not like 'ESSAI-CC1%') = (select n from avant), 'lignes hors essai identiques';
insert into res select '8 aucune ligne ESSAI-CC1 ajoutee ou retiree par la fonction', (select count(*) from products where article like 'ESSAI-CC1%') = 9 + 1 + 60, 'jeu d essai intact';
-- Un seul SECURITY DEFINER dans le lot, et c'est celui-la.
insert into res select '9 exactement un SECURITY DEFINER dans le lot : controle_catalogue_identifier',
  count(*) = 1 and bool_and(p.proname = 'controle_catalogue_identifier'), coalesce(string_agg(p.proname, ', '), 'aucun')
  from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'controle\_catalogue\_%' or p.proname in ('catalogue_droit', 'catalogue_evenement_ordre')) and p.prosecdef;
insert into res select '10 search_path fixe, stable, anon sans EXECUTE, authenticated avec', exists (select 1 from pg_proc p, unnest(p.proconfig) cfg where p.proname = 'controle_catalogue_identifier' and cfg like 'search_path=%' and p.provolatile = 's')
  and has_function_privilege('authenticated', 'public.controle_catalogue_identifier(text, text, integer)', 'execute') and not has_function_privilege('anon', 'public.controle_catalogue_identifier(text, text, integer)', 'execute'), 'ACL et configuration';
insert into res select '11 aucune politique de lecture du controle catalogue sur products', not exists (select 1 from pg_policies where tablename = 'products' and policyname ilike '%catalogue%'), 'politiques de products : ' || coalesce((select string_agg(policyname, ', ') from pg_policies where tablename = 'products'), 'aucune');

select cas, case when ok then 'OK' else 'ECART' end as verdict, detail from res order by cas;
rollback;
