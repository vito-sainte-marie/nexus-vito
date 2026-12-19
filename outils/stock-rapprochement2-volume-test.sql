-- STOCK-RAPPROCHEMENT-2, incrément « base » : cas SUR BASE de public.nexus_stock_lire_etat_donnees
-- après supabase/migrations/20261219130000_stock_rapprochement_articles.sql. Marqueur `VOLUME-SR2`.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO, AVANT de remplir `mesure`. Jamais en
-- Production. Seul Guardian l'exécute : ce canal n'a aucune base. Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -v site_test_b=<site de test B> -v confirmer_site_b=<le même> \
--        -f outils/stock-rapprochement2-volume-test.sql
--
-- Tout se joue dans UNE transaction qui finit par ROLLBACK : rien ne reste. Le retrait
-- (outils/stock-rapprochement2-volume-retrait.sql) n'est utile que si l'exécution a été interrompue
-- après un commit manuel. Une assertion fausse lève une exception : ON_ERROR_STOP arrête psql.
--
-- GARDES, avant toute écriture :
--   G1. site_test et site_test_b fournis, chacun confirmé, différents ;
--   G2. chaque identifiant contient « test » ;
--   G3. chaque site existe dans `sites` ;
--   G4. le site A porte un fuseau (sites.timezone) qui n'est ni NULL ni UTC : la frontière de journée
--       ne s'éprouve que dans un fuseau différent de la session ;
--   G5. aucune ligne VOLUME-SR2 n'existe déjà sur A ou B.
--
-- JEU. Les dates sont fictives et FUTURES (jour J = 2099-06-10) : les lots du jeu sont les plus
-- récents du site, quel que soit l'état réel de Test. Tous les articles, produits, lots et relevés
-- portent `VOLUME-SR2`. Deux lots du jour J sur A : lot 1 (publié 10:00) porte tous les articles,
-- lot 2 (publié 11:00, DERNIER lot) n'en porte que certains.
--
--   Produit sans code-barres | articles liés                | lot 2 porte                  | attendu
--   P1 un pour un identique  | A1                           | A1 connue_identique          | liste_articles, 5 (relevé J-3)
--   P2 frontière 23 h 30     | A2                           | A2 nouvelle                  | liste_articles, 7
--   P3 absent à zéro         | A3a, A3b                     | A3a seulement                | liste_articles, 2, A3b absent
-- Relevés : A1 5 à J-3 midi (heure du site) ; A2 4 à J-1, 7 à J 23:30 (heure du site), 9 à J+1 00:30
-- (heure du site, hors journée du lot) ; A3a 2 et A3b 3 à J midi (heure du site).
-- Les cas suivants (rattrapage, rejetee, autre site, code-barres, droits, fuseau NULL, JSON sans lien)
-- sont dans la suite de ce fichier.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<site de test A> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<site de test A> est obligatoire.'; end $$;
\endif
\if :{?site_test_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test_b=<site de test B> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site_b}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site_b=<site de test B> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';
select set_config('volumesr2.site', :'site_test', true), set_config('volumesr2.confirmer', :'confirmer_site', true),
       set_config('volumesr2.site_b', :'site_test_b', true), set_config('volumesr2.confirmer_b', :'confirmer_site_b', true);

create function pg_temp.sr2_ok(p_ok boolean, p_msg text) returns void language plpgsql as $f$
begin
  if p_ok is not true then raise exception 'ECHEC VOLUME-SR2 : %', p_msg; end if;
  raise notice 'OK VOLUME-SR2 : %', p_msg;
end $f$;

create function pg_temp.sr2_etat(p_site text, p_designation text) returns jsonb language sql as $f$
  select e from jsonb_array_elements(public.nexus_stock_lire_etat_donnees(p_site)) e
   where e->>'designation' = p_designation $f$;

do $$
declare
  c_marque constant text := 'VOLUME-SR2';
  v_site text := current_setting('volumesr2.site');
  v_site_b text := current_setting('volumesr2.site_b');
  v_tz text;
  v_j date := date '2099-06-10';
begin
  -- G1 a G3
  if coalesce(btrim(v_site), '') = '' or current_setting('volumesr2.confirmer') is distinct from v_site then
    raise exception 'ARRET G1 : site_test vide ou confirmer_site differe.'; end if;
  if coalesce(btrim(v_site_b), '') = '' or current_setting('volumesr2.confirmer_b') is distinct from v_site_b then
    raise exception 'ARRET G1 : site_test_b vide ou confirmer_site_b differe.'; end if;
  if v_site_b = v_site then raise exception 'ARRET G1 : site_test_b doit differer de site_test.'; end if;
  if position('test' in lower(v_site)) = 0 or position('test' in lower(v_site_b)) = 0 then
    raise exception 'ARRET G2 : un identifiant ne contient pas « test » ; aucun site reel n''est vise.'; end if;
  if not exists (select 1 from public.sites where site_id = v_site) or not exists (select 1 from public.sites where site_id = v_site_b) then
    raise exception 'ARRET G3 : site inconnu de la table sites.'; end if;
  -- G4
  select s.timezone into v_tz from public.sites s where s.site_id = v_site;
  if v_tz is null or upper(v_tz) = 'UTC' then
    raise exception 'ARRET G4 : sites.timezone du site A est NULL ou UTC ; il faut un fuseau different de UTC.'; end if;
  -- G5
  if exists (select 1 from public.stock_releves s where s.site in (v_site, v_site_b) and s.article like c_marque || ' %')
     or exists (select 1 from public.inventaire_zone_produit p where p.site in (v_site, v_site_b) and p.designation like c_marque || ' %') then
    raise exception 'ARRET G5 : des lignes VOLUME-SR2 existent deja ; jouer outils/stock-rapprochement2-volume-retrait.sql.'; end if;
  raise notice 'VOLUME-SR2 gardes G1 a G5 passees ; fuseau du site A : %, jour J : %.', v_tz, v_j;
end $$;

-- ======================= Morceau 2 : fixtures et trois premiers cas =======================
create function pg_temp.sr2_lot(p_site text, p_date date, p_publie timestamptz) returns uuid language sql as $f$
  insert into public.import_batches (site, intention, statut, fichier_nom, date_releve, publie_le)
  values (p_site, 'stock_theorique', 'published', 'VOLUME-SR2 ' || p_date::text, p_date, p_publie) returning id $f$;
create function pg_temp.sr2_ligne(p_lot uuid, p_n int, p_statut text, p_article text) returns void language sql as $f$
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  values (p_lot, p_n, p_statut, jsonb_build_object('article', p_article)) $f$;
create function pg_temp.sr2_rel(p_site text, p_article text, p_le timestamptz, p_qte numeric) returns void language sql as $f$
  insert into public.stock_releves (site, releve_le, categorie, article, quantite_theorique)
  values (p_site, p_le, 'VOLUME-SR2', p_article, p_qte) $f$;
create function pg_temp.sr2_lien(p_site text, p_designation text, p_article text) returns void language sql as $f$
  insert into public.stock_rapprochement_articles (site, produit_id, article)
  select p_site, p.id, p_article from public.inventaire_zone_produit p where p.site = p_site and p.designation = p_designation $f$;

do $$
declare
  c_marque constant text := 'VOLUME-SR2';
  v_site text := current_setting('volumesr2.site');
  v_tz text;
  v_j date := date '2099-06-10';
  v_zone uuid;
  v_cat uuid;
  v_lot1 uuid;
  v_lot2 uuid;
  v_e jsonb;
begin
  select s.timezone into v_tz from public.sites s where s.site_id = v_site;
  insert into public.inventaire_zones (site, code, nom) values (v_site, lower(c_marque), c_marque) returning id into v_zone;
  insert into public.inventaire_categories (site, nom, ordre_affichage) values (v_site, c_marque, 9999) returning id into v_cat;
  insert into public.inventaire_zone_produit (site, designation, code_barres, source, categorie_id, zone_id, unite, ordre_affichage, actif)
  select v_site, c_marque || ' ' || n, null, 'catalogue', v_cat, v_zone, 'unité', 9000, true
    from unnest(array['P1','P2','P3']) n;
  perform pg_temp.sr2_lien(v_site, c_marque || ' P1', c_marque || ' A1');
  perform pg_temp.sr2_lien(v_site, c_marque || ' P2', c_marque || ' A2');
  perform pg_temp.sr2_lien(v_site, c_marque || ' P3', c_marque || ' A3a');
  perform pg_temp.sr2_lien(v_site, c_marque || ' P3', c_marque || ' A3b');

  -- Relevés, dates exprimees dans le fuseau du site.
  perform pg_temp.sr2_rel(v_site, c_marque || ' A1', ((v_j - 3) + time '12:00')::timestamp at time zone v_tz, 5);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A2', ((v_j - 1) + time '12:00')::timestamp at time zone v_tz, 4);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A2', (v_j + time '23:30')::timestamp at time zone v_tz, 7);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A2', ((v_j + 1) + time '00:30')::timestamp at time zone v_tz, 9);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A3a', (v_j + time '12:00')::timestamp at time zone v_tz, 2);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A3b', (v_j + time '12:00')::timestamp at time zone v_tz, 3);

  -- Lot 1 (10:00) : tous les articles. Lot 2 (11:00, DERNIER) : A1 identique, A2, A3a ; pas A3b.
  v_lot1 := pg_temp.sr2_lot(v_site, v_j, (v_j + time '10:00')::timestamp at time zone v_tz);
  perform pg_temp.sr2_ligne(v_lot1, 1, 'nouvelle', c_marque || ' A1');
  perform pg_temp.sr2_ligne(v_lot1, 2, 'nouvelle', c_marque || ' A2');
  perform pg_temp.sr2_ligne(v_lot1, 3, 'nouvelle', c_marque || ' A3a');
  perform pg_temp.sr2_ligne(v_lot1, 4, 'nouvelle', c_marque || ' A3b');
  v_lot2 := pg_temp.sr2_lot(v_site, v_j, (v_j + time '11:00')::timestamp at time zone v_tz);
  perform pg_temp.sr2_ligne(v_lot2, 1, 'connue_identique', c_marque || ' A1');
  perform pg_temp.sr2_ligne(v_lot2, 2, 'nouvelle', c_marque || ' A2');
  perform pg_temp.sr2_ligne(v_lot2, 3, 'connue_modifiee', c_marque || ' A3a');

  -- Cas 1 : connue_identique, seul relevé trois jours avant : present, valeur du relevé ancien.
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P1');
  perform pg_temp.sr2_ok(v_e->>'rapprochement' = 'liste_articles' and (v_e->>'stock_theorique')::numeric = 5,
    'cas 1 : article connue_identique, relevé J-3, present avec sa valeur (5)');
  -- Cas 2 : frontière de journée dans le fuseau du site : 23 h 30 compte (7), 00 h 30 du lendemain non.
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P2');
  perform pg_temp.sr2_ok(v_e->>'rapprochement' = 'liste_articles' and (v_e->>'stock_theorique')::numeric = 7,
    'cas 2 : relevé à 23 h 30 heure du site retenu (7), celui de 00 h 30 le lendemain écarté (pas 9)');
  -- Cas 3 : deux lots du même jour, le second omet A3b : A3b absent, compté zéro, valeur du lot 1 ignorée.
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P3');
  perform pg_temp.sr2_ok(v_e->>'rapprochement' = 'liste_articles' and (v_e->>'stock_theorique')::numeric = 2
    and (v_e->>'articles_lies_presents')::int = 1 and (v_e->'articles_lies_absents') = to_jsonb(array[c_marque || ' A3b']),
    'cas 3 : A3b absent du dernier lot du même jour, compté zéro (somme 2), nommé absent');
end $$;

-- ======================= Morceau 3 : cas 4 a 11, puis ROLLBACK =======================
do $$
declare
  c_marque constant text := 'VOLUME-SR2';
  v_site text := current_setting('volumesr2.site');
  v_site_b text := current_setting('volumesr2.site_b');
  v_tz text;
  v_j date := date '2099-06-10';
  v_zone uuid; v_cat uuid; v_lot2 uuid; v_lot uuid;
  v_e jsonb;
  v_refus boolean := false;
  v_manager uuid; v_gerant uuid; v_p7 uuid; v_n bigint; v_msg text;
begin
  select s.timezone into v_tz from public.sites s where s.site_id = v_site;
  select z.id into v_zone from public.inventaire_zones z where z.site = v_site and z.nom = c_marque;
  select c.id into v_cat from public.inventaire_categories c where c.site = v_site and c.nom = c_marque;
  select b.id into v_lot2 from public.import_batches b where b.site = v_site and b.fichier_nom like c_marque || '%' order by b.publie_le desc limit 1;
  insert into public.inventaire_zone_produit (site, designation, code_barres, source, categorie_id, zone_id, unite, ordre_affichage, actif)
  select v_site, c_marque || ' ' || n, case when n = 'P5' then '0719SR2000001' end, 'catalogue', v_cat, v_zone, 'unité', 9000, true
    from unnest(array['P4','P5','P6','P7']) n;

  -- Cas 4 : ligne rejetee, jamais presente (A4 a un relevé, mais n'est que rejetee dans le dernier lot).
  perform pg_temp.sr2_lien(v_site, c_marque || ' P4', c_marque || ' A4');
  perform pg_temp.sr2_rel(v_site, c_marque || ' A4', (v_j + time '12:00')::timestamp at time zone v_tz, 6);
  perform pg_temp.sr2_ligne(v_lot2, 4, 'rejetee', c_marque || ' A4');
  -- Cas 5 : un produit, deux articles presents : somme 1 + 10.
  perform pg_temp.sr2_lien(v_site, c_marque || ' P6', c_marque || ' A6a');
  perform pg_temp.sr2_lien(v_site, c_marque || ' P6', c_marque || ' A6b');
  perform pg_temp.sr2_rel(v_site, c_marque || ' A6a', (v_j + time '12:00')::timestamp at time zone v_tz, 1);
  perform pg_temp.sr2_rel(v_site, c_marque || ' A6b', (v_j + time '12:00')::timestamp at time zone v_tz, 10);
  perform pg_temp.sr2_ligne(v_lot2, 5, 'nouvelle', c_marque || ' A6a');
  perform pg_temp.sr2_ligne(v_lot2, 6, 'connue_identique', c_marque || ' A6b');
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P4');
  perform pg_temp.sr2_ok(v_e->>'rapprochement' = 'liste_absente' and v_e->>'stock_theorique' is null, 'cas 4 : ligne rejetee jamais presente (liste_absente, aucun stock)');
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P6');
  perform pg_temp.sr2_ok((v_e->>'stock_theorique')::numeric = 11 and (v_e->>'articles_lies_nb')::int = 2, 'cas 5 : deux articles pour un produit, somme brute 11');

  -- Cas 6 : lot de rattrapage antidate (J-3), publie APRES le lot 2 : il ne devient pas la reference.
  v_lot := pg_temp.sr2_lot(v_site, v_j - 3, (v_j + 1 + time '09:00')::timestamp at time zone v_tz);
  perform pg_temp.sr2_ligne(v_lot, 1, 'nouvelle', c_marque || ' A3b');
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P3');
  perform pg_temp.sr2_ok((v_e->>'stock_theorique')::numeric = 2 and (v_e->>'articles_lies_presents')::int = 1, 'cas 6 : lot de rattrapage antidate ignore, A3b reste absent');
  -- Cas 7 : un lot plus recent d'un AUTRE site (B, J+5) portant A3b : sans effet sur A.
  v_lot := pg_temp.sr2_lot(v_site_b, v_j + 5, (v_j + 5 + time '09:00')::timestamp at time zone 'UTC');
  perform pg_temp.sr2_ligne(v_lot, 1, 'nouvelle', c_marque || ' A3b');
  perform pg_temp.sr2_rel(v_site_b, c_marque || ' A3b', (v_j + 5 + time '08:00')::timestamp at time zone 'UTC', 99);
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P3');
  perform pg_temp.sr2_ok((v_e->>'stock_theorique')::numeric = 2, 'cas 7 : lot d''un autre site ignore (P3 inchange)');
  -- Cas 8 : produit avec code-barres : lien refuse par le declencheur.
  begin
    perform pg_temp.sr2_lien(v_site, c_marque || ' P5', c_marque || ' A5');
  exception when check_violation then v_refus := sqlerrm like '%code-barres%';
  end;
  perform pg_temp.sr2_ok(v_refus, 'cas 8 : lien d''un produit avec code-barres refuse');
  -- Cas 9 : JSON : produit sans lien = 36 cles, sans cle articles_lies_* ; produit lie = 40 cles.
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P7');
  perform pg_temp.sr2_ok((select count(*) from jsonb_object_keys(v_e)) = 36 and not v_e ? 'articles_lies_nb' and v_e->>'rapprochement' = 'aucun', 'cas 9 : produit sans lien, 36 cles, rapprochement aucun');
  v_e := pg_temp.sr2_etat(v_site, c_marque || ' P1');
  perform pg_temp.sr2_ok((select count(*) from jsonb_object_keys(v_e)) = 40, 'cas 9 : produit lie, 40 cles');
  -- Cas 10 : droits dans le catalogue (l'identite reelle manager/createur n'est pas jouee ici).
  perform pg_temp.sr2_ok(not exists (select 1 from pg_policies where tablename = 'stock_rapprochement_articles' and cmd in ('UPDATE', 'ALL')), 'cas 10 : aucune politique de mise a jour');
  perform pg_temp.sr2_ok((select count(*) from pg_policies where tablename = 'stock_rapprochement_articles' and cmd in ('INSERT', 'DELETE')
      and coalesce(qual, '') || coalesce(with_check, '') like '%acces_createur_autorise%' and coalesce(qual, '') || coalesce(with_check, '') like '%gerant%') = 2, 'cas 10 : insertion et suppression = gerant ou createur autorise');
  perform pg_temp.sr2_ok(not has_table_privilege('anon', 'public.stock_rapprochement_articles', 'select') and not has_table_privilege('anon', 'public.stock_rapprochement_articles', 'insert')
    and not has_table_privilege('anon', 'public.stock_rapprochement_articles', 'update') and not has_table_privilege('anon', 'public.stock_rapprochement_articles', 'delete')
    and not has_table_privilege('anon', 'public.stock_rapprochement_articles', 'truncate'), 'cas 10 : anon ferme (select, insert, update, delete, truncate)');
  perform pg_temp.sr2_ok(has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'select') and has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'insert')
    and has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'delete'), 'cas 10 : authenticated a select, insert et delete');
  perform pg_temp.sr2_ok(not has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'update'), 'cas 10 : authenticated sans update');
  perform pg_temp.sr2_ok(not has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'truncate'), 'cas 10 : authenticated sans truncate');
  -- Cas 11 : sites.timezone NULL, repli UTC : la fonction repond, P1 (relevé J-3) reste present.
  begin
    update public.sites set timezone = null where site_id = v_site;
    v_e := pg_temp.sr2_etat(v_site, c_marque || ' P1');
    perform pg_temp.sr2_ok(v_e->>'rapprochement' = 'liste_articles' and (v_e->>'stock_theorique')::numeric = 5, 'cas 11 : timezone NULL, repli UTC, P1 present');
  exception when not_null_violation or check_violation or raise_exception then
    if sqlerrm like 'ECHEC VOLUME-SR2%' then raise; end if;
    raise notice 'NON TESTE VOLUME-SR2 cas 11 : sites.timezone NULL refuse (%).', sqlerrm;
  end;
  -- Cas 12 : identite simulee (request.jwt.claims puis role authenticated), dans la transaction annulee.
  -- Comptes lus par requete dans la base (role et site de test), jamais nommes ici. Le manager choisi n'est
  -- PAS createur (une fixture createur ecrirait par la clause createur). Aucun compte : NON TESTE.
  select p.id into v_p7 from public.inventaire_zone_produit p where p.site = v_site and p.designation = c_marque || ' P7';
  select e.id into v_manager from public.employees e where e.site_id = v_site and e.role = 'manager' and coalesce(e.est_createur, false) = false order by e.id limit 1;
  select e.id into v_gerant from public.employees e where e.site_id = v_site and e.role = 'gerant' order by e.id limit 1;
  if v_manager is null then
    raise notice 'NON TESTE VOLUME-SR2 cas 12 (manager) : aucun manager non createur sur le site de test.';
  else
    v_refus := false;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_manager, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      insert into public.stock_rapprochement_articles (site, produit_id, article) values (v_site, v_p7, c_marque || ' A7');
    exception when insufficient_privilege then
      v_msg := sqlerrm;
      v_refus := v_msg like '%row-level security%';   -- un autre 42501 (droit de fonction) ne prouve pas la RLS
    end;
    reset role;
    perform pg_temp.sr2_ok(v_refus, 'cas 12 : manager non createur du site, insertion refusee par la RLS (message : ' || coalesce(v_msg, 'aucun refus') || ')');
  end if;
  if v_gerant is null then
    raise notice 'NON TESTE VOLUME-SR2 cas 12 (gerant) : aucun gerant sur le site de test.';
  else
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_gerant, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.stock_rapprochement_articles (site, produit_id, article) values (v_site, v_p7, c_marque || ' A7');
    select count(*) into v_n from public.stock_rapprochement_articles where site = v_site and article = c_marque || ' A7';
    delete from public.stock_rapprochement_articles where site = v_site and article = c_marque || ' A7';
    reset role;
    perform pg_temp.sr2_ok(v_n = 1 and not exists (select 1 from public.stock_rapprochement_articles where site = v_site and article = c_marque || ' A7'),
      'cas 12 : gerant du site, insere puis supprime son lien (RLS)');
  end if;
  perform set_config('request.jwt.claims', '', true);
  raise notice 'VOLUME-SR2 : tous les cas passent ; ROLLBACK.';
end $$;

rollback;
