-- STOCK-ETAT-INDEX (#653) : épreuve d'ÉGALITÉ du JSON rendu par `nexus_stock_lire_etat_donnees`
-- avant et après les trois index de 20261216120000_stock_etat_index.sql, sur le volume fictif.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, sur GO, APRÈS outils/stock-etat-volume-test.sql.
-- Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test> -v confirmer_site=<le même> \
--        -f outils/stock-etat-egalite-json.sql
--
-- Tout se passe dans UNE transaction, ANNULÉE à la fin (rollback) : aucune donnée n'est écrite, les
-- index créés ici disparaissent, seules des tables temporaires (on commit drop) sont remplies.
-- now() est constant dans une transaction : `calcule_le` et les statuts de fraîcheur, qui lisent
-- now(), sont donc identiques d'un calcul à l'autre.
--
--   J0 : la fonction, dans l'état de la base à l'entrée (index du lot absents ou présents) ;
--   J1 : après exécution du fichier de migration DANS la transaction (create index if not exists) ;
--   J2 : même état, parcours d'index interdits (enable_indexscan, enable_bitmapscan,
--        enable_indexonlyscan à off) : le plan séquentiel de référence.
--
-- Verdict : EGALITE_OK si J0 = J1 = J2, sinon l'exception EGALITE_ROMPUE (la transaction est alors
-- annulée de toute façon). Le script rend aussi le nombre de produits, le nombre de produits dont
-- l'objet diffère, l'état des index à l'entrée, les ex aequo de l'ordre de la requête, et compare
-- l'empreinte des tables lues avant et après (aucune écriture).
--
-- À jouer DEUX fois : avant l'application de la migration sur Test (J0 sans index, J1 avec les
-- index créés dans la transaction) puis après (J0 avec les index validés, J2 sans parcours d'index).
-- Le second passage est le probant : un index créé dans la transaction même peut, dans de rares
-- cas (chaînes HOT rompues), ne pas être utilisable par cette transaction.

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<identifiant du site de test> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<identifiant du site de test> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';

select set_config('egalite653.site', :'site_test', true),
       set_config('egalite653.confirmer', :'confirmer_site', true);

do $$
declare
  c_marque constant text := 'VOLUME-653';
  v_site text := current_setting('egalite653.site');
  v_confirmer text := current_setting('egalite653.confirmer');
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
    raise exception 'ARRET : aucun releve marque VOLUME-653 sur ce site ; jouer d''abord outils/stock-etat-volume-test.sql.';
  end if;
end
$$;

-- Empreinte des tables lues, à l'entrée
create temp table egalite653_empreinte on commit drop as
select 'avant'::text moment,
       (select md5(coalesce(string_agg(s::text, '|' order by s.id), '')) from public.stock_releves s
         where s.site = current_setting('egalite653.site')) releves,
       (select md5(coalesce(string_agg(l::text, '|' order by l.id), '')) from public.inventaire_decenium_snapshot_lignes l
         where l.site = current_setting('egalite653.site')) lignes,
       (select md5(coalesce(string_agg(p::text, '|' order by p.id), '')) from public.inventaire_zone_produit p
         where p.site = current_setting('egalite653.site')) produits;

create temp table egalite653_index_entree on commit drop as
select count(*)::int nb from pg_indexes
 where schemaname = 'public'
   and indexname in ('idx_stock_releves_site_code_barres_norm',
                     'idx_stock_releves_site_article_norm',
                     'idx_decenium_snapshot_lignes_site_produit');

create temp table egalite653_j (etape text primary key, j jsonb not null) on commit drop;

\timing on
insert into egalite653_j select 'J0', public.nexus_stock_lire_etat_donnees(current_setting('egalite653.site'));

\ir ../supabase/migrations/20261216120000_stock_etat_index.sql

insert into egalite653_j select 'J1', public.nexus_stock_lire_etat_donnees(current_setting('egalite653.site'));

set local enable_indexscan = off;
set local enable_bitmapscan = off;
set local enable_indexonlyscan = off;
insert into egalite653_j select 'J2', public.nexus_stock_lire_etat_donnees(current_setting('egalite653.site'));
reset enable_indexscan;
reset enable_bitmapscan;
reset enable_indexonlyscan;
\timing off

insert into egalite653_empreinte
select 'apres',
       (select md5(coalesce(string_agg(s::text, '|' order by s.id), '')) from public.stock_releves s
         where s.site = current_setting('egalite653.site')),
       (select md5(coalesce(string_agg(l::text, '|' order by l.id), '')) from public.inventaire_decenium_snapshot_lignes l
         where l.site = current_setting('egalite653.site')),
       (select md5(coalesce(string_agg(p::text, '|' order by p.id), '')) from public.inventaire_zone_produit p
         where p.site = current_setting('egalite653.site'));

-- Ex aequo sur l'ordre (releve_le desc, importe_le desc) de la jointure `si` : défaut préexistant,
-- que les index n'introduisent pas, mais qui rendrait le relevé choisi dépendant du plan.
create temp table egalite653_ex_aequo on commit drop as
select count(*)::int nb from (
  select 1
    from public.stock_releves s
   where s.site = current_setting('egalite653.site') and s.quantite_theorique is not null
   group by coalesce(nullif(btrim(s.code_barres), ''), '#' || lower(btrim(s.article))), s.releve_le, s.importe_le
  having count(*) > 1
) x;

select (select nb from egalite653_index_entree) as index_du_lot_a_l_entree,
       jsonb_array_length((select j from egalite653_j where etape = 'J0')) as produits,
       (select count(*) from jsonb_array_elements((select j from egalite653_j where etape = 'J0')) e0(v)
         full join jsonb_array_elements((select j from egalite653_j where etape = 'J1')) e1(v)
           on e0.v ->> 'produit_id' = e1.v ->> 'produit_id'
         where e0.v is distinct from e1.v) as produits_differents_j0_j1,
       (select count(*) from jsonb_array_elements((select j from egalite653_j where etape = 'J1')) e1(v)
         full join jsonb_array_elements((select j from egalite653_j where etape = 'J2')) e2(v)
           on e1.v ->> 'produit_id' = e2.v ->> 'produit_id'
         where e1.v is distinct from e2.v) as produits_differents_j1_j2,
       (select md5(j::text) from egalite653_j where etape = 'J0') as md5_j0,
       (select md5(j::text) from egalite653_j where etape = 'J1') as md5_j1,
       (select md5(j::text) from egalite653_j where etape = 'J2') as md5_j2,
       (select nb from egalite653_ex_aequo) as ex_aequo_ordre_releves,
       (select count(distinct (releves, lignes, produits)) = 1 from egalite653_empreinte) as tables_lues_inchangees;

do $$
begin
  if (select count(distinct j) from egalite653_j) <> 1 or (select count(*) from egalite653_j) <> 3 then
    raise exception 'EGALITE_ROMPUE : le JSON rendu differe entre J0, J1 et J2.';
  end if;
  if (select count(distinct (releves, lignes, produits)) from egalite653_empreinte) <> 1 then
    raise exception 'EGALITE_ROMPUE : une table lue a change pendant l''epreuve.';
  end if;
  raise notice 'EGALITE_OK : J0 = J1 = J2 ; tables lues inchangees.';
end
$$;

rollback;
