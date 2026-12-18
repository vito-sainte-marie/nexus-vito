-- STOCK-RAPPROCHEMENT, incrément « base » : épreuve d'ÉGALITÉ et de RAPPROCHEMENT du JSON rendu par
-- `nexus_stock_lire_etat_donnees` autour de 20261219120000_stock_rapprochement.sql, sur le volume
-- fictif VOLUME-SR.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO, APRÈS
-- outils/stock-rapprochement-volume-test.sql. Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -f outils/stock-rapprochement-egalite-json.sql
--
-- Tout se passe dans UNE transaction, ANNULÉE à la fin (rollback) : aucune donnée n'est écrite, la
-- fonction remplacée et les index créés ou retirés ici reviennent à leur état d'entrée, seules des
-- tables temporaires (on commit drop) sont remplies. now() est constant dans une transaction.
--
--   J0 : la fonction dans l'état de la base à l'entrée ;
--   J1 : après exécution du fichier de migration DANS la transaction (fonction remplacée, I4 créé,
--        I2 retiré) ;
--   J2 : même état, parcours d'index interdits (enable_indexscan, enable_bitmapscan,
--        enable_indexonlyscan à off) : le plan séquentiel de référence.
--
-- Verdicts (exception, la transaction est annulée de toute façon) :
--   EGALITE_ROMPUE             J1 et J2 diffèrent ; ou la fonction du lot était déjà en place à
--                              l'entrée et J0 diffère de J1 ; ou une table lue a changé ;
--   RAPPROCHEMENT_INATTENDU    un produit 'VOLUME-SR produit n' n'a pas le rapprochement que sa
--                              classe ((n - 1) modulo 7, voir le script de volume) impose ;
--   AMBIGU_AVEC_STOCK          un produit ambigu rend un relevé de stock importé ;
--   RAPPROCHEMENT_AUTRE_SITE   un relevé de stock rendu n'appartient pas au site A.
-- Sinon RAPPROCHEMENT_OK. Le script rend aussi, sans verdict, le nombre de produits dont l'objet
-- change entre J0 et J1 hors de la clé `rapprochement` (changements de comportement attendus de la
-- fiche : casse, branche nom ouverte, ambigu sans stock) et la répartition des rapprochements.
--
-- À jouer DEUX fois : avant l'application de la migration sur Test (J0 ancienne fonction, J1
-- nouvelle) puis après (J0 = J1 exigé, J2 sans parcours d'index). Seul le second passage est
-- probant : un index créé dans la transaction même peut, dans de rares cas (chaînes HOT rompues), ne
-- pas être utilisable par cette transaction.
--
-- Le fichier de migration est joué par `\ir` dans une transaction annulée : il n'a ni begin ni
-- commit (voir son en-tête), son `set local lock_timeout` reste borné à cette transaction.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<identifiant du site de test A> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<identifiant du site de test A> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';

select set_config('egalitesr.site', :'site_test', true),
       set_config('egalitesr.confirmer', :'confirmer_site', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR';
  v_site text := current_setting('egalitesr.site');
  v_confirmer text := current_setting('egalitesr.confirmer');
begin
  -- G1
  if coalesce(btrim(v_site), '') = '' then
    raise exception 'ARRET G1 : site_test est vide.';
  end if;
  if v_confirmer is distinct from v_site then
    raise exception 'ARRET G1 : confirmer_site differe de site_test.';
  end if;
  -- G2
  if position('test' in lower(v_site)) = 0 then
    raise exception 'ARRET G2 : l''identifiant du site ne contient pas « test » ; aucun site reel n''est vise.';
  end if;
  -- G3
  if not exists (select 1 from public.sites where site_id = v_site) then
    raise exception 'ARRET G3 : site inconnu de la table sites.';
  end if;
  -- Volume présent
  if not exists (select 1 from public.stock_releves s
                  where s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %') then
    raise exception 'ARRET : aucun releve marque VOLUME-SR sur ce site ; jouer d''abord outils/stock-rapprochement-volume-test.sql.';
  end if;
end
$$;

-- Empreinte des tables lues, à l'entrée
create temp table egalitesr_empreinte on commit drop as
select 'avant'::text moment,
       (select md5(coalesce(string_agg(s::text, '|' order by s.id), '')) from public.stock_releves s
         where s.site = current_setting('egalitesr.site')) releves,
       (select md5(coalesce(string_agg(l::text, '|' order by l.id), '')) from public.inventaire_decenium_snapshot_lignes l
         where l.site = current_setting('egalitesr.site')) lignes,
       (select md5(coalesce(string_agg(p::text, '|' order by p.id), '')) from public.inventaire_zone_produit p
         where p.site = current_setting('egalitesr.site')) produits,
       (select md5(coalesce(string_agg(pr::text, '|' order by pr.id), '')) from public.products pr
         where pr.site = current_setting('egalitesr.site')) ventes;

create temp table egalitesr_entree on commit drop as
select (select count(*)::int from pg_indexes
         where schemaname = 'public' and indexname = 'idx_stock_releves_site_article_norm') i2,
       (select count(*)::int from pg_indexes
         where schemaname = 'public' and indexname = 'idx_stock_releves_site_article_norm_nom') i4,
       (select bool_or(position('rapprochement' in p.prosrc) > 0)
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'nexus_stock_lire_etat_donnees') fonction_du_lot_a_l_entree;

create temp table egalitesr_j (etape text primary key, j jsonb not null) on commit drop;

\timing on
insert into egalitesr_j select 'J0', public.nexus_stock_lire_etat_donnees(current_setting('egalitesr.site'));

\ir ../supabase/migrations/20261219120000_stock_rapprochement.sql

insert into egalitesr_j select 'J1', public.nexus_stock_lire_etat_donnees(current_setting('egalitesr.site'));

set local enable_indexscan = off;
set local enable_bitmapscan = off;
set local enable_indexonlyscan = off;
insert into egalitesr_j select 'J2', public.nexus_stock_lire_etat_donnees(current_setting('egalitesr.site'));
reset enable_indexscan;
reset enable_bitmapscan;
reset enable_indexonlyscan;
\timing off

insert into egalitesr_empreinte
select 'apres',
       (select md5(coalesce(string_agg(s::text, '|' order by s.id), '')) from public.stock_releves s
         where s.site = current_setting('egalitesr.site')),
       (select md5(coalesce(string_agg(l::text, '|' order by l.id), '')) from public.inventaire_decenium_snapshot_lignes l
         where l.site = current_setting('egalitesr.site')),
       (select md5(coalesce(string_agg(p::text, '|' order by p.id), '')) from public.inventaire_zone_produit p
         where p.site = current_setting('egalitesr.site')),
       (select md5(coalesce(string_agg(pr::text, '|' order by pr.id), '')) from public.products pr
         where pr.site = current_setting('egalitesr.site'));

-- Rapprochement attendu de chaque produit fictif, d'après sa classe
create temp table egalitesr_attendu on commit drop as
select e.v ->> 'produit_id' produit_id,
       e.v ->> 'rapprochement' obtenu,
       (array['code_barres', 'code_barres_ventes', 'ambigu', 'nom', 'nom', 'aucun', 'aucun'])
         [((substring(e.v ->> 'designation' from '([0-9]+)$')::int - 1) % 7) + 1] attendu,
       e.v ->> 'stock_theorique_import_id' import_id
  from jsonb_array_elements((select j from egalitesr_j where etape = 'J1')) e(v)
 where e.v ->> 'designation' like 'VOLUME-SR produit %';

select (select i2 from egalitesr_entree) as i2_a_l_entree,
       (select i4 from egalitesr_entree) as i4_a_l_entree,
       (select fonction_du_lot_a_l_entree from egalitesr_entree) as fonction_du_lot_a_l_entree,
       jsonb_array_length((select j from egalitesr_j where etape = 'J1')) as produits,
       (select count(*) from jsonb_array_elements((select j from egalitesr_j where etape = 'J0')) e0(v)
         full join jsonb_array_elements((select j from egalitesr_j where etape = 'J1')) e1(v)
           on e0.v ->> 'produit_id' = e1.v ->> 'produit_id'
         where (e0.v - 'rapprochement') is distinct from (e1.v - 'rapprochement')) as produits_changes_j0_j1_hors_rapprochement,
       (select count(*) from jsonb_array_elements((select j from egalitesr_j where etape = 'J1')) e1(v)
         full join jsonb_array_elements((select j from egalitesr_j where etape = 'J2')) e2(v)
           on e1.v ->> 'produit_id' = e2.v ->> 'produit_id'
         where e1.v is distinct from e2.v) as produits_differents_j1_j2,
       (select md5(j::text) from egalitesr_j where etape = 'J0') as md5_j0,
       (select md5(j::text) from egalitesr_j where etape = 'J1') as md5_j1,
       (select md5(j::text) from egalitesr_j where etape = 'J2') as md5_j2,
       (select count(*) from egalitesr_attendu) as produits_fictifs,
       (select count(*) from egalitesr_attendu where obtenu is distinct from attendu) as rapprochements_inattendus,
       (select count(distinct (releves, lignes, produits, ventes)) = 1 from egalitesr_empreinte) as tables_lues_inchangees;

select e.v ->> 'rapprochement' as rapprochement, count(*) as produits
  from jsonb_array_elements((select j from egalitesr_j where etape = 'J1')) e(v)
 group by 1 order by 1;

do $$
begin
  if (select count(*) from egalitesr_j) <> 3
     or (select j from egalitesr_j where etape = 'J1') is distinct from (select j from egalitesr_j where etape = 'J2') then
    raise exception 'EGALITE_ROMPUE : le JSON rendu differe entre J1 et J2.';
  end if;
  if (select fonction_du_lot_a_l_entree from egalitesr_entree)
     and (select j from egalitesr_j where etape = 'J0') is distinct from (select j from egalitesr_j where etape = 'J1') then
    raise exception 'EGALITE_ROMPUE : la fonction du lot etait en place a l''entree et J0 differe de J1.';
  end if;
  if (select count(distinct (releves, lignes, produits, ventes)) from egalitesr_empreinte) <> 1 then
    raise exception 'EGALITE_ROMPUE : une table lue a change pendant l''epreuve.';
  end if;
  if not exists (select 1 from egalitesr_attendu) then
    raise exception 'RAPPROCHEMENT_INATTENDU : aucun produit fictif VOLUME-SR dans le JSON.';
  end if;
  if exists (select 1 from egalitesr_attendu where obtenu is distinct from attendu) then
    raise exception 'RAPPROCHEMENT_INATTENDU : % produit(s) fictif(s) hors de leur classe.',
      (select count(*) from egalitesr_attendu where obtenu is distinct from attendu);
  end if;
  if exists (select 1 from egalitesr_attendu where obtenu = 'ambigu' and import_id is not null) then
    raise exception 'AMBIGU_AVEC_STOCK : un produit ambigu rend un releve de stock importe.';
  end if;
  if exists (select 1
               from jsonb_array_elements((select j from egalitesr_j where etape = 'J1')) e(v)
              where e.v ->> 'stock_theorique_import_id' is not null
                and not exists (select 1 from public.stock_releves s
                                 where s.id::text = e.v ->> 'stock_theorique_import_id'
                                   and s.site = current_setting('egalitesr.site'))) then
    raise exception 'RAPPROCHEMENT_AUTRE_SITE : un releve de stock rendu n''appartient pas au site.';
  end if;
  raise notice 'RAPPROCHEMENT_OK : J1 = J2 ; classes attendues ; aucun ambigu avec stock ; releves du site ; tables lues inchangees.';
end
$$;

rollback;
