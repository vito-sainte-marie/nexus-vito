-- Épreuve S2 Produits (Test seulement, jeu fictif, tout est annulé en fin de transaction).
-- Couvre les épreuves 1 à 6 de la fiche (la 7, le volume, est mesurée ici puis rapportée).
-- Chaque contrôle est nommé ; un mutant du défaut correspondant doit le rougir (voir test_produits_s2_20261201.js).
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/produits_s2.sql  (base de Test uniquement)
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

-- Décor fictif.
insert into public.sites (site_id, nom_entreprise, timezone) values
  ('s2-a','S2 A','Europe/Paris'), ('s2-b','S2 B','Europe/Paris');
select set_config('request.jwt.claims','',true);
update public.sites set acces_createur_autorise = true where site_id = 's2-a';
insert into public.employees (id, username, nom, role, site_id, est_createur) values
  ('00000000-0000-0000-0000-0000000002a1','s2-gerant','Gérant A','gerant','s2-a', false),
  ('00000000-0000-0000-0000-0000000002a2','s2-manager','Manager A','manager','s2-a', false),
  ('00000000-0000-0000-0000-0000000002a3','s2-caissier','Caissier A','caissier','s2-a', false),
  ('00000000-0000-0000-0000-0000000002b1','s2-gerant-b','Gérant B','gerant','s2-b', false),
  ('00000000-0000-0000-0000-0000000002c1','s2-createur','Créateur','manager','s2-a', true);
insert into public.produits_tva_confirmations (site, article, taux_confirme, confirme_par, confirme_le)
  values ('s2-a','BIERE 33CL',20,'00000000-0000-0000-0000-0000000002a1','2026-10-01');

-- Périmètre : UNE référence, posée avant l'import pour que le déclencheur mette en file.
insert into public.produits_perimetre (site_id, article) values ('s2-a','CAFE 250G');

-- Jeu de ventes (octobre 2026). marge ne peut pas être null en base : 0 quand l'export ne la donne pas.
create temp table jeu (article text, categorie text, quantite numeric, prix_achat numeric, prix_vente numeric, tva numeric, ca numeric, marge numeric) on commit drop;
insert into jeu values
 ('CAFE 250G','Epicerie',10,2,3.5,8.5,35,15),
 ('CAFE 250G','Epicerie',5,2,3.5,8.5,17.5,7.5),
 ('ACOMPTE','Divers',1,0,50,0,50,50),
 ('12/10/2026 - YAOURT PERIME','Laitier',2,1,1.5,5.5,3,1),
 ('BIERE 33CL','Boissons',4,1,2,20,8,4),
 ('LAIT','Laitier',3,1,1.5,null,4.5,1.5),
 ('SODA','Boissons',6,0.5,1.5,8.5,9,6),
 ('PAIN','Epicerie',8,0.3,1,0,8,5.6),
 ('PRIX A 1 EURO','Divers',3,0.5,1,8.5,3,1.5),
 ('JOURNAL','Presse',5,null,2,2.1,10,0),
 ('PACK 6X1L5 EAU','Boissons',2,3,5,8.5,10,4),
 ('MIXTE','Divers',2,1,2,8.5,4,2),
 ('MIXTE','Divers',3,null,2,8.5,6,0);

-- Un import = UNE instruction (le déclencheur est par instruction).
insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  select 's2-a','2026-10-01','2026-10-31', categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge from jeu;

create function pg_temp.m(p_art text, p_ind text, p_per text default '2026-10') returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer('s2-a', p_art, p_per)) e where e->>'indicateur' = p_ind $$;

-- ÉPREUVE 1 : parité avec nexus-produits-mesure.js (valeurs figées de la sortie navigateur, voir run.js de la fiche).
-- (article, nature, état TVA, taux) ; état TVA et taux ne se comparent que pour les lignes non exclues.
create temp table js (article text, nature text, etat text, taux numeric) on commit drop;
insert into js values
 ('CAFE 250G','produit_commercial','importee',8.5),
 ('ACOMPTE','operation_caisse',null,null),
 ('12/10/2026 - YAOURT PERIME','demarque_perime_casse',null,null),
 ('BIERE 33CL','produit_commercial','confirmee',20),
 ('LAIT','produit_commercial','incoherente',null),
 ('SODA','produit_commercial','importee',8.5),
 ('PAIN','produit_commercial','incoherente',null),
 ('PRIX A 1 EURO','produit_commercial','importee',8.5),
 ('JOURNAL','produit_commercial','importee',2.1),
 ('PACK 6X1L5 EAU','produit_commercial','importee',8.5),
 ('MIXTE','produit_commercial','importee',8.5);
select pg_temp.chk('1 parité : nature (ACOMPTE, démarque datée, commerciale) identique au navigateur',
  (select bool_and(coalesce(public.produits_nature_de('s2-a', j.article, null), 'produit_commercial') = j.nature) from js j));
select pg_temp.chk('1 parité : état TVA et taux identiques au navigateur (lignes non exclues)',
  (select bool_and(
      split_part(pg_temp.m(j.article,'tva_taux')->>'unite', ':', 2) = j.etat
      and (pg_temp.m(j.article,'tva_taux')->>'valeur')::numeric is not distinct from j.taux)
     from js j where j.nature = 'produit_commercial'));
select pg_temp.chk('1 parité : exclusions (ACOMPTE, démarque) ne laissent aucune vente mesurée',
  (select bool_and(pg_temp.m(j.article,'quantite_vendue')->>'etat' = 'non_mesure') from js j where j.nature <> 'produit_commercial'));

-- ÉPREUVE 2 : valeurs écrites à la main (somme de produits faite sur papier, pas par le code testé).
create temp table att (article text, ind text, valeur numeric, etat text, unite text) on commit drop;
insert into att values
 ('CAFE 250G','quantite_vendue',15,'mesure','unités'), ('CAFE 250G','ca_ht',52.5,'mesure','€'),
 ('CAFE 250G','cout_pmp',30,'mesure','€'), ('CAFE 250G','marge_estimee_pmp',22.5,'mesure','€'),
 ('CAFE 250G','tva_taux',8.5,'mesure','%:importee'),
 ('BIERE 33CL','tva_taux',20,'mesure','%:confirmee'),
 ('LAIT','tva_taux',null,'non_mesure','%:incoherente'),
 ('PAIN','tva_taux',null,'non_mesure','%:incoherente'),
 ('PAIN','cout_pmp',2.4,'mesure','€'),
 ('SODA','marge_estimee_pmp',6,'mesure','€'),
 ('PRIX A 1 EURO','ca_ht',3,'mesure','€'),
 ('JOURNAL','cout_pmp',null,'non_mesure','€'),
 ('JOURNAL','tva_taux',2.1,'mesure','%:importee'),
 ('MIXTE','quantite_vendue',5,'mesure','unités'),
 ('MIXTE','cout_pmp',2,'partiel','€'),
 ('PACK 6X1L5 EAU','quantite_vendue',2,'mesure','unités'),
 ('FANTOME','quantite_vendue',null,'non_mesure','unités'),
 ('FANTOME','tva_taux',null,'non_mesure','%');
select pg_temp.chk('2 exactitude : valeurs, états et unités écrits à la main',
  (select bool_and(
      (pg_temp.m(a.article,a.ind)->>'valeur')::numeric is not distinct from a.valeur
      and pg_temp.m(a.article,a.ind)->>'etat' = a.etat
      and pg_temp.m(a.article,a.ind)->>'unite' = a.unite) from att a));

-- ÉPREUVE 5 : états. Pack : stock et couverture non mesurés ; période sans vente : non_mesure, jamais zéro.
select pg_temp.chk('5 pack : stock non_mesure, valeur null', pg_temp.m('PACK 6X1L5 EAU','stock_unites')->>'etat' = 'non_mesure' and pg_temp.m('PACK 6X1L5 EAU','stock_unites')->'valeur' = 'null'::jsonb);
select pg_temp.chk('5 pack : couverture non_mesure, valeur null', pg_temp.m('PACK 6X1L5 EAU','couverture_jours')->>'etat' = 'non_mesure' and pg_temp.m('PACK 6X1L5 EAU','couverture_jours')->'valeur' = 'null'::jsonb);
select pg_temp.chk('5 période sans vente : aucune ligne à zéro, tout non_mesure',
  (select bool_and(e->>'etat' = 'non_mesure' and e->'valeur' = 'null'::jsonb)
     from jsonb_array_elements(public.produits_mesurer('s2-a','CAFE 250G','2026-09')) e
    where e->>'indicateur' not in ('jours_couverts','jours_du_mois','chevauchements_imports')));  -- S2.1 : les deux lignes de couverture sont des mesures, pas des indicateurs de vente
do $$ begin
  begin perform public.produits_mesurer('s2-a','CAFE 250G','2026-W41'); perform pg_temp.chk('5 période AAAA-Www refusée (22023)', false);
  exception when sqlstate '22023' then perform pg_temp.chk('5 période AAAA-Www refusée (22023)', true); end;
end $$;

-- ÉPREUVE 4 : idempotence. Le premier import a mis en file ; un second import identique ne crée rien de plus.
select pg_temp.chk('4 le déclencheur met en file une seule demande pour (site, période)',
  (select count(*) from public.resultats_demandes d join public.resultats_taches t on t.id = d.tache_id where d.site_id = 's2-a' and t.moteur = 'produits') = 1);
delete from public.products where site = 's2-a';
insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  select 's2-a','2026-10-01','2026-10-31', categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge from jeu;
select pg_temp.chk('4 deux imports du même lot : toujours une seule demande',
  (select count(*) from public.resultats_demandes d join public.resultats_taches t on t.id = d.tache_id where d.site_id = 's2-a' and t.moteur = 'produits') = 1);
create temp table ctx (k text primary key, val text) on commit drop; grant all on ctx to public;
do $$ declare r jsonb; begin
  r := public.produits_traiter(10); insert into ctx values ('t1', r::text);
  r := public.produits_traiter(10); insert into ctx values ('t2', r::text);
end $$;
-- S2-BOUTIQUE M1 : le job traite toutes les tâches en attente de la base, pas seulement celles de cette épreuve (le
-- rattrapage de M1 en crée sur Test). On compte donc les lots du site de l'épreuve, pas le total publié par le passage.
select pg_temp.chk('4 produits_traiter publie une fois (un seul lot pour le site s2-a)',
  (select count(*) from public.resultats_lots where site_id = 's2-a' and moteur = 'produits') = 1);
select pg_temp.chk('4 second passage : rien à publier', (select (val::jsonb->>'publiees')::int from ctx where k='t2') = 0);
select pg_temp.chk('4 une seule génération pour (site, produits, période)',
  (select count(*) from public.resultats_lots l where l.site_id='s2-a' and l.moteur='produits' and l.periode='2026-10') = 1);
insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s2-a','2026-10-01','2026-10-31','Epicerie','CAFE 250G',1,2,3.5,8.5,3.5,1.5);
select pg_temp.chk('4 un import modifié ouvre une nouvelle demande (clé = empreinte du lot)',
  (select count(*) from public.resultats_demandes d join public.resultats_taches t on t.id = d.tache_id where d.site_id = 's2-a' and t.moteur = 'produits') = 2);

-- ÉPREUVE 7 (volume) : lignes publiées pour UNE référence × UNE période × UN site.
select pg_temp.chk('7 volume : 10 lignes pour une référence × une période × un site (7 + 3 de couverture S2.1)',
  (select count(*) from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
    where l.site_id='s2-a' and l.moteur='produits' and l.periode='2026-10' and li.dimension <> '@station') = 10);
-- S2-BOUTIQUE M1 : le lot porte en plus le résultat de station, 15 lignes par site et par mois, quel que soit le périmètre.
select pg_temp.chk('7 volume : 15 lignes de station par site et par mois (S2-BOUTIQUE M1)',
  (select count(*) from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
    where l.site_id='s2-a' and l.moteur='produits' and l.periode='2026-10' and li.dimension = '@station') = 15);
select pg_temp.chk('7 les lignes publiées portent les valeurs attendues (café : 15 u, 52,50 €)', (
  select bool_and(true) and
    (select valeur from public.resultats_lignes li join public.resultats_lots l on l.id=li.lot_id where l.site_id='s2-a' and l.moteur='produits' and li.indicateur='quantite_vendue') = 15
    and (select valeur from public.resultats_lignes li join public.resultats_lots l on l.id=li.lot_id where l.site_id='s2-a' and l.moteur='produits' and li.indicateur='ca_ht') = 52.5
  from (select 1) x));

-- ÉPREUVE 3 : lecture réservée.
create function pg_temp.lire(p_uid text) returns text language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    r := public.resultats_lire_courant('produits', '2026-10');
    reset role;
    if r is null then return 'rien'; end if;
    return 'lignes:' || jsonb_array_length(r->'lignes');
  exception when insufficient_privilege then
    reset role; return 'refus';
  end;
end $$;
create function pg_temp.lignes_directes(p_uid text) returns text language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    select count(*) into n from public.resultats_lignes;
    reset role; return 'n:' || n;
  exception when insufficient_privilege then
    reset role; return 'refus';
  end;
end $$;
select pg_temp.chk('3 le gérant du site lit', pg_temp.lire('00000000-0000-0000-0000-0000000002a1') like 'lignes:%');
select pg_temp.chk('3 le manager du site lit', pg_temp.lire('00000000-0000-0000-0000-0000000002a2') like 'lignes:%');
select pg_temp.chk('3 un employé actif du site : refus (42501)', pg_temp.lire('00000000-0000-0000-0000-0000000002a3') = 'refus');
select pg_temp.chk('3 un employé actif du site : 0 ligne en lecture directe',
  pg_temp.lignes_directes('00000000-0000-0000-0000-0000000002a3') in ('refus', 'n:0'));
select pg_temp.chk('3 le gérant d''un autre site n''obtient rien', pg_temp.lire('00000000-0000-0000-0000-0000000002b1') in ('rien','refus'));
select pg_temp.chk('3 le gérant d''un autre site : 0 ligne en lecture directe', pg_temp.lignes_directes('00000000-0000-0000-0000-0000000002b1') in ('refus','n:0'));
select pg_temp.chk('3 le créateur lit quand le site a donné son consentement', pg_temp.lire('00000000-0000-0000-0000-0000000002c1') like 'lignes:%');
select set_config('request.jwt.claims','',true);
update public.sites set acces_createur_autorise = false where site_id = 's2-a';
select pg_temp.chk('3 le créateur n''obtient rien sans consentement', pg_temp.lire('00000000-0000-0000-0000-0000000002c1') in ('rien','refus'));
select pg_temp.chk('3 sans consentement : 0 ligne en lecture directe pour le créateur', pg_temp.lignes_directes('00000000-0000-0000-0000-0000000002c1') in ('refus','n:0'));
select pg_temp.chk('3 sans consentement le gérant du site lit encore', pg_temp.lire('00000000-0000-0000-0000-0000000002a1') like 'lignes:%');
select set_config('request.jwt.claims','',true);
update public.sites set acces_createur_autorise = true where site_id = 's2-a';

-- ÉPREUVE 6 : écriture réservée au service_role.
create function pg_temp.refuse(p_role text, p_sql text) returns boolean language plpgsql as $$
begin
  if p_role = 'authenticated' then
    perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}', true);
  end if;
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
    reset role; return false;
  exception when insufficient_privilege then
    reset role; return true;
  end;
end $$;
select pg_temp.chk('6 anon ne peut pas appeler produits_traiter', pg_temp.refuse('anon', 'select public.produits_traiter(1)'));
select pg_temp.chk('6 authenticated ne peut pas appeler produits_traiter', pg_temp.refuse('authenticated', 'select public.produits_traiter(1)'));
select pg_temp.chk('6 anon ne peut pas appeler produits_mesurer', pg_temp.refuse('anon', 'select public.produits_mesurer(''s2-a'',''CAFE 250G'',''2026-10'')'));
select pg_temp.chk('6 authenticated ne peut pas appeler produits_mesurer', pg_temp.refuse('authenticated', 'select public.produits_mesurer(''s2-a'',''CAFE 250G'',''2026-10'')'));
select pg_temp.chk('6 authenticated ne peut pas appeler produits_demander_depuis_import', pg_temp.refuse('authenticated', 'select public.produits_demander_depuis_import(''s2-a'',''2026-10'',''x'')'));
select pg_temp.chk('6 authenticated ne peut pas publier un résultat', pg_temp.refuse('authenticated', 'select public.resultats_publier(gen_random_uuid(), gen_random_uuid(), ''[]''::jsonb, ''{}''::uuid[], false)'));
select pg_temp.chk('6 anon ne peut pas écrire dans produits_perimetre', pg_temp.refuse('anon', 'insert into public.produits_perimetre (site_id, article) values (''s2-a'',''X'')'));
select pg_temp.chk('6 authenticated ne peut pas écrire dans produits_perimetre', pg_temp.refuse('authenticated', 'insert into public.produits_perimetre (site_id, article) values (''s2-a'',''X'')'));

do $$ declare ko int; tot int; begin
  select count(*) filter (where not ok), count(*) into ko, tot from v;
  raise notice 'VERDICT : % contrôles, % KO', tot, ko;
  if ko > 0 then raise exception 'VERDICT : % KO sur %', ko, tot; end if;
end $$;
rollback;
