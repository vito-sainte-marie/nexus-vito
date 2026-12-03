-- Épreuve S2-BOUTIQUE M1 : le résultat de station (Test seulement, sites et ventes fictifs, tout est annulé en fin de transaction).
-- Valeurs attendues écrites à la main, pas recalculées par le même code. Le jeu « parité » est celui de l'épreuve de la carte
-- Boutique de Tempo v2 (test_tempo_v2_carte_boutique_20261202.js) : 160 € de marge, 350 € de CA, 45,71 %, 3 lignes.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/produits_s2_boutique_station.sql  (base de Test, M1 déjà appliquée)
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values
  ('s2b-a','S2B A','America/Martinique'), ('s2b-b','S2B B','America/Martinique'), ('s2b-c','S2B C','America/Martinique'),
  ('s2b-d','S2B D','America/Martinique'), ('s2b-e','S2B E','America/Martinique'), ('s2b-f','S2B F','America/Martinique');
select set_config('request.jwt.claims','',true);
update public.sites set acces_createur_autorise = true where site_id = 's2b-d';
insert into public.employees (id, username, nom, role, site_id, est_createur) values
  ('00000000-0000-0000-0000-0000000003a1','s2b-gerant','Gérant D','gerant','s2b-d', false),
  ('00000000-0000-0000-0000-0000000003a2','s2b-manager','Manager D','manager','s2b-d', false),
  ('00000000-0000-0000-0000-0000000003a3','s2b-caissier','Caissier D','caissier','s2b-d', false),
  ('00000000-0000-0000-0000-0000000003b1','s2b-gerant-f','Gérant F','gerant','s2b-f', false),
  ('00000000-0000-0000-0000-0000000003c1','s2b-createur','Créateur','manager','s2b-d', true),
  ('00000000-0000-0000-0000-0000000003a9','s2b-gerant-b','Gérant B','gerant','s2b-b', false);

create function pg_temp.imp(p_site text, p_d date, p_f date, p_art text, p_q numeric, p_pa numeric, p_ca numeric, p_marge numeric) returns void language sql as $$
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values (p_site, p_d, p_f, 'Divers', p_art, p_q, p_pa, 1, 8.5, p_ca, p_marge) $$;
create function pg_temp.st(p_site text, p_per text, p_ind text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer_station(p_site, p_per)) e where e->>'indicateur' = p_ind $$;
create function pg_temp.val(p_site text, p_per text, p_ind text) returns numeric language sql as $$
  select (pg_temp.st(p_site, p_per, p_ind)->>'valeur')::numeric $$;
create function pg_temp.etat(p_site text, p_per text, p_ind text) returns text language sql as $$
  select pg_temp.st(p_site, p_per, p_ind)->>'etat' $$;

-- ===== 1 : parité avec la carte Boutique actuelle (jeu de type Test : trois lignes commerciales et un ACOMPTE)
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','CAFE LONG',50,1,100,60);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','SANDWICH JAMBON',40,1,200,80);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','EAU 50CL',25,1,50,20);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','ACOMPTE',5,0,500,0);
select pg_temp.chk('1 marge de la station : 160 €, mesure', pg_temp.val('s2b-a','2026-10','marge_estimee_pmp') = 160 and pg_temp.etat('s2b-a','2026-10','marge_estimee_pmp') = 'mesure');
select pg_temp.chk('1 CA commercial : 350 € (ACOMPTE exclu)', pg_temp.val('s2b-a','2026-10','ca_commercial_ht') = 350);
select pg_temp.chk('1 taux de marge : 45,71 % (160 / 350)', pg_temp.val('s2b-a','2026-10','taux_marge') = 45.71);
select pg_temp.chk('1 trois lignes commerciales, une opération de caisse de 500 €', pg_temp.val('s2b-a','2026-10','lignes_commerciales') = 3
  and pg_temp.val('s2b-a','2026-10','operations_caisse_lignes') = 1 and pg_temp.val('s2b-a','2026-10','operations_caisse_ca') = 500);
select pg_temp.chk('1 couverture de marge 100 %, rien à qualifier', pg_temp.val('s2b-a','2026-10','couverture_marge') = 100 and pg_temp.val('s2b-a','2026-10','lignes_a_qualifier') = 0);
select pg_temp.chk('1 mois entier couvert : 31 jours sur 31', pg_temp.val('s2b-a','2026-10','jours_couverts') = 31 and pg_temp.val('s2b-a','2026-10','jours_du_mois') = 31);

-- ===== 2 : valeurs écrites à la main (site b, septembre 2026, un seul import couvrant le mois)
-- Natures déclarées : EAU opération de caisse (par le nom) ; DOUBLE opération de caisse (par le nom), mais DOUBLE est en double dans l'import.
insert into public.produits_nature_reference (site, article, nature, declare_par, commentaire) values
  ('s2b-b','EAU','operation_caisse','00000000-0000-0000-0000-0000000003a9','epreuve'),
  ('s2b-b','DOUBLE','operation_caisse','00000000-0000-0000-0000-0000000003a9','epreuve');
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','PAIN',5,1,10,4);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','COCA',5,1,20,8);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','ACOMPTE',1,0,100,0);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','12-09-2026 YAOURT PERIME',6,1.5,30,0);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','13-09-2026 ACOMPTE',1,0,40,0);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','14-09-2026 CASSE',-4,2,-8,0);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','REMBOURSEMENT',-3,1,-30,-10);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','EAU',5,1,25,5);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','DOUBLE',2,1,10,2);
select pg_temp.imp('s2b-b','2026-09-01','2026-09-30','DOUBLE',2,1,10,2);
-- Attendu à la main : commerciales = PAIN, COCA, REMBOURSEMENT, DOUBLE, DOUBLE = 5 lignes ; CA = 10+20-30+10+10 = 20 ;
-- marge = 4+8-10+2+2 = 6 ; taux = 6/20 = 30 % ; caisse = ACOMPTE 100 + « 13-09 ACOMPTE » 40 + EAU 25 = 165 sur 3 lignes ;
-- démarques datées : 2 lignes, CA 30 + (-8) = 22, perte 6 x 1,5 + |-4| x 2 = 9 + 8 = 17 (la quantité négative compte en valeur absolue) ; une ligne négative sans nature à qualifier (REMBOURSEMENT).
select pg_temp.chk('2 CA commercial = 20 €', pg_temp.val('s2b-b','2026-09','ca_commercial_ht') = 20);
select pg_temp.chk('2 marge = 6 €', pg_temp.val('s2b-b','2026-09','marge_estimee_pmp') = 6);
select pg_temp.chk('2 taux = 30 %', pg_temp.val('s2b-b','2026-09','taux_marge') = 30);
select pg_temp.chk('2 cinq lignes commerciales', pg_temp.val('s2b-b','2026-09','lignes_commerciales') = 5);
select pg_temp.chk('2 caisse : 3 lignes, 165 € (ACOMPTE, libellé daté + ACOMPTE, nature déclarée EAU)', pg_temp.val('s2b-b','2026-09','operations_caisse_lignes') = 3 and pg_temp.val('s2b-b','2026-09','operations_caisse_ca') = 165);
select pg_temp.chk('2 démarques datées : 2 lignes, 22 € retirés, perte 17 € (valeur absolue de la quantité négative)', pg_temp.val('s2b-b','2026-09','demarques_lignes') = 2 and pg_temp.val('s2b-b','2026-09','demarques_ca') = 22 and pg_temp.val('s2b-b','2026-09','demarques_perte_cout') = 17);
select pg_temp.chk('2 la ligne négative sans nature est signalée et reste dans le calcul', pg_temp.val('s2b-b','2026-09','lignes_a_qualifier') = 1);
select pg_temp.chk('2 nom en double : la déclaration par le nom n''est PAS appliquée (les deux DOUBLE restent commerciales)',
  pg_temp.val('s2b-b','2026-09','lignes_commerciales') = 5 and pg_temp.val('s2b-b','2026-09','ca_commercial_ht') = 20);
select pg_temp.chk('2 couverture de marge 100 %', pg_temp.val('s2b-b','2026-09','couverture_marge') = 100);
-- Une déclaration par le nom qui passe quand le nom est unique : on retire un des deux DOUBLE.
do $$ begin
  delete from public.products where site = 's2b-b' and article = 'DOUBLE' and ctid = (select min(ctid) from public.products where site = 's2b-b' and article = 'DOUBLE');
end $$;
select pg_temp.chk('2 nom devenu unique : la déclaration « opération de caisse » s''applique (3 lignes commerciales, caisse 175 € sur 4 lignes)',
  pg_temp.val('s2b-b','2026-09','lignes_commerciales') = 3 and pg_temp.val('s2b-b','2026-09','operations_caisse_ca') = 175
  and pg_temp.val('s2b-b','2026-09','operations_caisse_lignes') = 4);

-- ===== 3 : états
-- 3a : import partiel, 10 jours sur 31 (site c, octobre 2026)
select pg_temp.imp('s2b-c','2026-10-01','2026-10-10','CAFE',10,1,100,40);
select pg_temp.chk('3a mois couvert à 10 jours sur 31 : la marge est partiel, jamais mesure', pg_temp.etat('s2b-c','2026-10','marge_estimee_pmp') = 'partiel' and pg_temp.val('s2b-c','2026-10','marge_estimee_pmp') = 40);
select pg_temp.chk('3a jours couverts 10, jours du mois 31', pg_temp.val('s2b-c','2026-10','jours_couverts') = 10 and pg_temp.val('s2b-c','2026-10','jours_du_mois') = 31);
select pg_temp.chk('3a aucune ligne métier en mesure sur un mois incomplet', not exists (
  select 1 from jsonb_array_elements(public.produits_mesurer_station('s2b-c','2026-10')) e
   where e->>'etat' = 'mesure' and e->>'unite' not in ('jours','paires')));
-- 3b : mois sans aucune vente : non_mesure, sans valeur, jamais zéro
select pg_temp.chk('3b mois sans donnée : marge, CA, taux et comptages non_mesure sans valeur', not exists (
  select 1 from jsonb_array_elements(public.produits_mesurer_station('s2b-c','2026-05')) e
   where e->>'unite' not in ('jours','paires') and (e->>'etat' <> 'non_mesure' or e->>'valeur' is not null)));
select pg_temp.chk('3b mois sans donnée : jours couverts non_mesure et SANS valeur (une ligne non_mesure ne porte jamais de valeur)', pg_temp.val('s2b-c','2026-05','jours_couverts') is null and pg_temp.etat('s2b-c','2026-05','jours_couverts') = 'non_mesure');
-- 3c : deux imports contenus qui se chevauchent : aucune somme
select pg_temp.imp('s2b-e','2026-08-01','2026-08-20','CAFE',10,1,100,40);
select pg_temp.imp('s2b-e','2026-08-10','2026-08-31','CAFE',10,1,100,40);
select pg_temp.chk('3c chevauchement : marge et CA non_mesure sans valeur (aucune double somme)',
  pg_temp.etat('s2b-e','2026-08','marge_estimee_pmp') = 'non_mesure' and pg_temp.val('s2b-e','2026-08','marge_estimee_pmp') is null
  and pg_temp.etat('s2b-e','2026-08','ca_commercial_ht') = 'non_mesure' and pg_temp.val('s2b-e','2026-08','ca_commercial_ht') is null);
select pg_temp.chk('3c chevauchement : la paire est comptée', pg_temp.val('s2b-e','2026-08','chevauchements_imports') = 1 and pg_temp.etat('s2b-e','2026-08','chevauchements_imports') = 'partiel');
-- 3d : seule la période AAAA-MM est mesurée
create function pg_temp.essai_periode(p_per text) returns text language plpgsql as $$
begin perform public.produits_mesurer_station('s2b-a', p_per); return 'accepte';
exception when others then return 'refus'; end $$;
select pg_temp.chk('3d une période AAAA-Www est refusée, AAAA-MM acceptée', pg_temp.essai_periode('2026-W40') = 'refus' and pg_temp.essai_periode('2026-10') = 'accepte');

-- ===== 4 : le flux complet, périmètre VIDE : l'import met en file, le job publie la station
do $$ begin perform public.produits_traiter(50); end $$;
-- Quatre instructions d'import = quatre états successifs : chaque demande remplace la précédente en attente (obsolète) ;
-- au final une seule tâche est publiée et aucune ne reste active.
select pg_temp.chk('4 périmètre vide : l''import a mis en file une tâche, et une seule est publiée (les précédentes en attente sont obsolètes)',
  (select count(*) from public.resultats_taches where site_id = 's2b-a' and moteur = 'produits' and statut = 'publiee') = 1
  and (select count(*) from public.resultats_taches where site_id = 's2b-a' and moteur = 'produits' and statut in ('attente','en_cours')) = 0);
select pg_temp.chk('4 périmètre vide : le lot de la station est publié sous la dimension @station',
  (select count(*) from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
    where l.site_id = 's2b-a' and l.moteur = 'produits' and li.dimension = '@station' and li.indicateur = 'marge_estimee_pmp' and li.valeur = 160) = 1);
select pg_temp.chk('4 périmètre vide : aucune ligne par référence', not exists (
  select 1 from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
   where l.site_id = 's2b-a' and l.moteur = 'produits' and li.dimension <> '@station'));
select pg_temp.chk('4 octobre est terminé et entièrement couvert : lot constaté et clos',
  (select periode_close from public.resultats_lots where site_id = 's2b-a' and moteur = 'produits' limit 1) is true
  and (select constat from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
        where l.site_id = 's2b-a' and li.indicateur = 'marge_estimee_pmp' limit 1) = 'constate');
select pg_temp.chk('4 octobre partiel (site c) : lot jamais clos',
  (select periode_close from public.resultats_lots where site_id = 's2b-c' and moteur = 'produits' and periode = '2026-10') is false);

-- ===== 5 : idempotence et garde « rien à calculer »
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','CAFE LONG',50,1,100,60);
-- Même ligne que l'import initial : un doublon identique ne change pas la somme dans cette épreuve, mais change l'état :
-- l'état est donc nouveau (une demande). On le prouve par la tâche en attente, puis on le retire.
select pg_temp.chk('5 un état nouveau (ligne ajoutée) demande un recalcul', (select count(*) from public.resultats_taches where site_id = 's2b-a' and statut = 'attente') = 1);
delete from public.products where site = 's2b-a' and ctid = (select max(ctid) from public.products where site = 's2b-a' and article = 'CAFE LONG');
-- M1 n'écoute pas le delete (c'est M2) : on demande à la main, ce que M2 fera tout seul.
select public.produits_demander_si_change('s2b-a', '2026-10', 'retrait');
select pg_temp.chk('5 l''état est revenu à celui du dernier résultat publié : la tâche en attente devient obsolète, il ne reste rien à traiter',
  (select count(*) from public.resultats_taches where site_id = 's2b-a' and statut in ('attente','en_cours')) = 0
  and (select statut from public.resultats_taches where site_id = 's2b-a' order by generation desc limit 1) = 'obsolete');
-- Un import à cheval seul (rien dans le mois) ne demande rien.
select pg_temp.imp('s2b-f','2026-10-05','2026-11-09','TRIMESTRE',10,1,100,40);
select pg_temp.chk('5 un import à cheval seul ne crée aucune tâche', (select count(*) from public.resultats_taches where site_id = 's2b-f') = 0);

-- ===== 6 : retrait puis ré-import identique : le résultat suit l'état (la clé ne bloque pas un retour à un état déjà vu)
select pg_temp.chk('6 avant : la marge publiée du site a vaut 160', (select li.valeur from public.resultats_lignes li join public.resultats_lots l on l.id = li.lot_id
  join public.resultats_courant c on c.lot_id = l.id where c.site_id = 's2b-a' and c.moteur = 'produits' and c.periode = '2026-10' and li.indicateur = 'marge_estimee_pmp') = 160);
do $$ begin
  delete from public.products where site = 's2b-a';
  perform public.produits_demander_si_change('s2b-a', '2026-10', 'retrait');
  perform public.produits_traiter(50);
end $$;
select pg_temp.chk('6 après retrait et recalcul : la marge courante n''est plus 160, elle est non_mesure', (select li.etat from public.resultats_lignes li
  join public.resultats_courant c on c.lot_id = li.lot_id where c.site_id = 's2b-a' and c.moteur = 'produits' and c.periode = '2026-10' and li.indicateur = 'marge_estimee_pmp') = 'non_mesure');
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','CAFE LONG',50,1,100,60);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','SANDWICH JAMBON',40,1,200,80);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','EAU 50CL',25,1,50,20);
select pg_temp.imp('s2b-a','2026-10-01','2026-10-31','ACOMPTE',5,0,500,0);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('6 ré-import identique à l''état initial : une demande neuve, et la marge redevient 160', (select li.valeur from public.resultats_lignes li
  join public.resultats_courant c on c.lot_id = li.lot_id where c.site_id = 's2b-a' and c.moteur = 'produits' and c.periode = '2026-10' and li.indicateur = 'marge_estimee_pmp') = 160);

-- ===== 7 : lecture réservée (site d)
select pg_temp.imp('s2b-d','2026-10-01','2026-10-31','CAFE',10,1,100,40);
do $$ begin perform public.produits_traiter(50); end $$;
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
    select count(*) into n from public.resultats_lignes where dimension = '@station';
    reset role; return 'n:' || n;
  exception when insufficient_privilege then
    reset role; return 'refus';
  end;
end $$;
select pg_temp.chk('7 le gérant du site lit la station', pg_temp.lire('00000000-0000-0000-0000-0000000003a1') like 'lignes:%');
select pg_temp.chk('7 le manager du site lit la station', pg_temp.lire('00000000-0000-0000-0000-0000000003a2') like 'lignes:%');
select pg_temp.chk('7 un employé actif du site : refus (42501)', pg_temp.lire('00000000-0000-0000-0000-0000000003a3') = 'refus');
select pg_temp.chk('7 un employé actif du site : 0 ligne de station en lecture directe', pg_temp.lignes_directes('00000000-0000-0000-0000-0000000003a3') in ('refus','n:0'));
select pg_temp.chk('7 le gérant d''un autre site n''obtient rien', pg_temp.lire('00000000-0000-0000-0000-0000000003b1') in ('rien','refus'));
select pg_temp.chk('7 le gérant d''un autre site : 0 ligne de station en lecture directe', pg_temp.lignes_directes('00000000-0000-0000-0000-0000000003b1') in ('refus','n:0'));
select pg_temp.chk('7 le créateur lit quand le site a donné son consentement', pg_temp.lire('00000000-0000-0000-0000-0000000003c1') like 'lignes:%');
select set_config('request.jwt.claims','',true);
update public.sites set acces_createur_autorise = false where site_id = 's2b-d';
select pg_temp.chk('7 le créateur n''obtient rien sans consentement', pg_temp.lire('00000000-0000-0000-0000-0000000003c1') in ('rien','refus'));
select pg_temp.chk('7 sans consentement : 0 ligne de station en lecture directe pour le créateur', pg_temp.lignes_directes('00000000-0000-0000-0000-0000000003c1') in ('refus','n:0'));
select set_config('request.jwt.claims','',true);

-- ===== 8 : écriture et calcul réservés au service_role
create function pg_temp.refuse(p_role text, p_sql text) returns boolean language plpgsql as $$
begin
  if p_role = 'authenticated' then
    perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000003a1","role":"authenticated"}', true);
  end if;
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
    reset role; return false;
  exception when insufficient_privilege then
    reset role; return true;
  end;
end $$;
select pg_temp.chk('8 anon ne peut pas appeler produits_mesurer_station', pg_temp.refuse('anon', 'select public.produits_mesurer_station(''s2b-a'',''2026-10'')'));
select pg_temp.chk('8 authenticated ne peut pas appeler produits_mesurer_station', pg_temp.refuse('authenticated', 'select public.produits_mesurer_station(''s2b-a'',''2026-10'')'));
select pg_temp.chk('8 authenticated ne peut pas appeler produits_traiter', pg_temp.refuse('authenticated', 'select public.produits_traiter(1)'));
select pg_temp.chk('8 authenticated ne peut pas appeler produits_demander_si_change', pg_temp.refuse('authenticated', 'select public.produits_demander_si_change(''s2b-a'',''2026-10'',''x'')'));
select pg_temp.chk('8 anon ne peut pas appeler produits_demander_si_change', pg_temp.refuse('anon', 'select public.produits_demander_si_change(''s2b-a'',''2026-10'',''x'')'));
select pg_temp.chk('8 authenticated ne peut pas appeler produits_empreinte_etat', pg_temp.refuse('authenticated', 'select public.produits_empreinte_etat(''s2b-a'',''2026-10'')'));
select pg_temp.chk('8 authenticated ne peut pas appeler produits_nature_ligne', pg_temp.refuse('authenticated', 'select public.produits_nature_ligne(''s2b-a'',''X'',null,true)'));

-- ===== 9 : un import ne doit jamais échouer à cause du calcul
-- Un site absent de la table sites (aucune clé étrangère possible) : l'import passe, aucune tâche.
create function pg_temp.import_fantome() returns text language plpgsql as $$
begin
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s2b-fantome','2026-10-01','2026-10-31','Divers','CAFE',1,1,1,8.5,1,1);
  return 'passe';
exception when others then return 'echec : ' || sqlerrm; end $$;
select pg_temp.chk('9 l''import d''un site sans fiche station passe', pg_temp.import_fantome() = 'passe');
select pg_temp.chk('9 ... sans tâche et sans incident (il est écarté avant la demande)',
  (select count(*) from public.resultats_taches where site_id = 's2b-fantome') = 0
  and (select count(*) from public.resultats_incidents where site_id = 's2b-fantome') = 0);
-- Une demande en panne ne doit JAMAIS faire échouer l'import : elle est journalisée. La fonction réelle est rétablie par le rollback final.
create or replace function public.produits_demander_si_change(p_site text, p_periode text, p_cause text)
returns uuid language plpgsql as $$ begin raise exception 'panne simulee'; end $$;
create function pg_temp.import_en_panne() returns text language plpgsql as $$
begin
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values ('s2b-f','2026-09-01','2026-09-30','Divers','CAFE',1,1,1,8.5,1,1);
  return 'passe';
exception when others then return 'echec : ' || sqlerrm; end $$;
select pg_temp.chk('9 un import passe malgré une demande en panne', pg_temp.import_en_panne() = 'passe');
select pg_temp.chk('9 ... et la panne est journalisée', (select count(*) from public.resultats_incidents where site_id = 's2b-f' and type = 'demande produits en échec') = 1);

do $$ declare ko int; tot int; begin
  select count(*) filter (where not ok), count(*) into ko, tot from v;
  raise notice 'VERDICT : % contrôles, % KO', tot, ko;
  if ko > 0 then raise exception 'VERDICT : % KO sur %', ko, tot; end if;
end $$;
rollback;
