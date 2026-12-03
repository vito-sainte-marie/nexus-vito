-- Épreuve S2-BOUTIQUE M2 : le résultat officiel suit les déclarations de nature et les retraits de lignes
-- (Test seulement, sites et ventes fictifs, tout est annulé en fin de transaction).
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/produits_s2_boutique_declencheurs.sql  (base de Test, M1 et M2 appliquées)
-- Rappel : M2 ne planifie rien. En Production, le job produits-traiter (chaque minute) traiterait aussitôt ces demandes ;
-- l'épreuve appelle produits_traiter à la main, comme le ferait ce job.
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values
  ('s2c-a','S2C A','America/Martinique'), ('s2c-b','S2C B','America/Martinique'), ('s2c-c','S2C C','America/Martinique'), ('s2c-d','S2C D','America/Martinique');
select set_config('request.jwt.claims','',true);
insert into public.employees (id, username, nom, role, site_id, est_createur) values
  ('00000000-0000-0000-0000-0000000004a1','s2c-gerant','Gérant B','gerant','s2c-b', false),
  ('00000000-0000-0000-0000-0000000004a2','s2c-gerant-a','Gérant A','gerant','s2c-a', false);
-- Le périmètre du site a n'est PAS vide : le retrait doit aussi publier les lignes par référence sans erreur.
insert into public.produits_perimetre (site_id, article) values ('s2c-a','CAFE');

create function pg_temp.imp(p_site text, p_d date, p_f date, p_art text, p_q numeric, p_pa numeric, p_ca numeric, p_marge numeric) returns void language sql as $$
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values (p_site, p_d, p_f, 'Divers', p_art, p_q, p_pa, 1, 8.5, p_ca, p_marge) $$;
create function pg_temp.courant(p_site text, p_per text, p_ind text, p_dim text default '@station') returns text language sql as $$
  select li.etat || ':' || coalesce(li.valeur::text, 'null') from public.resultats_lignes li
    join public.resultats_courant c on c.lot_id = li.lot_id
   where c.site_id = p_site and c.moteur = 'produits' and c.periode = p_per and li.indicateur = p_ind and li.dimension = p_dim $$;
create function pg_temp.nb_taches(p_site text, p_statut text) returns int language sql as $$
  select count(*)::int from public.resultats_taches where site_id = p_site and moteur = 'produits' and statut = p_statut $$;
create function pg_temp.actives(p_site text) returns int language sql as $$
  select count(*)::int from public.resultats_taches where site_id = p_site and moteur = 'produits' and statut in ('attente','en_cours') $$;
create function pg_temp.cronjobs() returns bigint language plpgsql as $$
declare n bigint; begin
  begin execute 'select count(*) from cron.job' into n; exception when others then n := -1; end; return n; end $$;
create temp table ctx (k text primary key, val text) on commit drop; grant all on ctx to public;
insert into ctx values ('cron_avant', pg_temp.cronjobs()::text),
  ('autres_avant', (select count(*) from public.resultats_taches where moteur <> 'produits')::text);

-- ===== 1 : le cas joué sur Test le 03/12 : un mois publié, puis ses lignes retirées sans remplaçant
select pg_temp.imp('s2c-a','2026-10-01','2026-10-31','CAFE',10,1,30,10);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('1 avant retrait : le résultat courant dit CA 30 et marge 10 (mesure)',
  pg_temp.courant('s2c-a','2026-10','ca_commercial_ht') = 'mesure:30.0000000000000000' and pg_temp.courant('s2c-a','2026-10','marge_estimee_pmp') = 'mesure:10.0000000000000000');
delete from public.products where site = 's2c-a';
select pg_temp.chk('1 le retrait met une tâche en file (rien n''est calculé dans le déclencheur)', pg_temp.actives('s2c-a') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('1 après recalcul : la station n''affiche plus 30 €, elle est non_mesure sans valeur',
  pg_temp.courant('s2c-a','2026-10','ca_commercial_ht') = 'non_mesure:null' and pg_temp.courant('s2c-a','2026-10','marge_estimee_pmp') = 'non_mesure:null');
select pg_temp.chk('1 la référence du périmètre est aussi republiée sans erreur : CA non_mesure, jours couverts non_mesure sans valeur',
  pg_temp.courant('s2c-a','2026-10','ca_ht','CAFE') = 'non_mesure:null' and pg_temp.courant('s2c-a','2026-10','jours_couverts','CAFE') = 'non_mesure:null');
select pg_temp.chk('1 aucune tâche en échec', pg_temp.nb_taches('s2c-a','echec') = 0);

-- ===== 2 : retrait suivi d'un ré-import identique : le résultat redevient 30, par une demande neuve
select pg_temp.imp('s2c-a','2026-10-01','2026-10-31','CAFE',10,1,30,10);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('2 ré-import identique à l''état initial : la station redit CA 30', pg_temp.courant('s2c-a','2026-10','ca_commercial_ht') = 'mesure:30.0000000000000000');

-- ===== 3 : remplacement à l'identique dans la même transaction (retrait puis insertion) : aucun recalcul
do $$ declare avant int; begin
  select count(*) into avant from public.resultats_taches where site_id = 's2c-a' and moteur = 'produits' and statut = 'publiee';
  insert into ctx values ('publiees_avant', avant::text);
  delete from public.products where site = 's2c-a';
  perform pg_temp.imp('s2c-a','2026-10-01','2026-10-31','CAFE',10,1,30,10);
end $$;
select pg_temp.chk('3 retrait + ré-insertion identique : l''état est celui du dernier résultat, rien à traiter', pg_temp.actives('s2c-a') = 0);
select pg_temp.chk('3 aucune génération publiée de plus', pg_temp.nb_taches('s2c-a','publiee')::text = (select val from ctx where k = 'publiees_avant'));

-- ===== 4 : remplacement par un contenu différent : une seule tâche, le résultat suit
do $$ begin
  delete from public.products where site = 's2c-a';
  perform pg_temp.imp('s2c-a','2026-10-01','2026-10-31','CAFE',20,1,80,25);
end $$;
select pg_temp.chk('4 remplacement par un autre contenu : une seule tâche active', pg_temp.actives('s2c-a') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('4 le résultat suit : CA 80 et marge 25', pg_temp.courant('s2c-a','2026-10','ca_commercial_ht') = 'mesure:80.0000000000000000' and pg_temp.courant('s2c-a','2026-10','marge_estimee_pmp') = 'mesure:25.0000000000000000');

-- ===== 5 : nature déclarée, annulée, remplacée (site b, jeu de la carte Boutique : 160 € de marge, 350 € de CA)
select pg_temp.imp('s2c-b','2026-10-01','2026-10-31','CAFE LONG',50,1,100,60);
select pg_temp.imp('s2c-b','2026-10-01','2026-10-31','SANDWICH JAMBON',40,1,200,80);
select pg_temp.imp('s2c-b','2026-10-01','2026-10-31','EAU 50CL',25,1,50,20);
select pg_temp.imp('s2c-b','2026-10-01','2026-10-31','ACOMPTE',5,0,500,0);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5 avant déclaration : 160 € de marge, 350 € de CA', pg_temp.courant('s2c-b','2026-10','marge_estimee_pmp') = 'mesure:160.0000000000000000' and pg_temp.courant('s2c-b','2026-10','ca_commercial_ht') = 'mesure:350.0000000000000000');
insert into public.produits_nature_reference (id, site, article, nature, declare_par, commentaire)
  values ('00000000-0000-0000-0000-00000000c001','s2c-b','EAU 50CL','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve');
select pg_temp.chk('5 la déclaration met le mois en file', pg_temp.actives('s2c-b') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5 après déclaration : 140 € de marge, 300 € de CA (EAU 50CL sort du calcul)',
  pg_temp.courant('s2c-b','2026-10','marge_estimee_pmp') = 'mesure:140.0000000000000000' and pg_temp.courant('s2c-b','2026-10','ca_commercial_ht') = 'mesure:300.0000000000000000');
-- annulation : update de la ligne
update public.produits_nature_reference set annule_le = now(), annule_par = '00000000-0000-0000-0000-0000000004a1', motif_annulation = 'epreuve'
 where id = '00000000-0000-0000-0000-00000000c001';
select pg_temp.chk('5 l''annulation met le mois en file', pg_temp.actives('s2c-b') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5 après annulation : retour à 160 € de marge et 350 € de CA', pg_temp.courant('s2c-b','2026-10','marge_estimee_pmp') = 'mesure:160.0000000000000000' and pg_temp.courant('s2c-b','2026-10','ca_commercial_ht') = 'mesure:350.0000000000000000');
-- remplacement : une déclaration neuve qui en remplace une autre
insert into public.produits_nature_reference (id, site, article, nature, declare_par, commentaire)
  values ('00000000-0000-0000-0000-00000000c002','s2c-b','SANDWICH JAMBON','service_commercial','00000000-0000-0000-0000-0000000004a1','epreuve');
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5 une nature « service commercial » ne retire rien du calcul : toujours 160 € et 350 €', pg_temp.courant('s2c-b','2026-10','marge_estimee_pmp') = 'mesure:160.0000000000000000');
insert into public.produits_nature_reference (id, site, article, nature, declare_par, commentaire, remplace_id)
  values ('00000000-0000-0000-0000-00000000c003','s2c-b','SANDWICH JAMBON','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve','00000000-0000-0000-0000-00000000c002');
select pg_temp.chk('5 le remplacement met le mois en file', pg_temp.actives('s2c-b') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5 après remplacement : SANDWICH JAMBON sort du calcul (80 € de marge, 150 € de CA)', pg_temp.courant('s2c-b','2026-10','marge_estimee_pmp') = 'mesure:80.0000000000000000' and pg_temp.courant('s2c-b','2026-10','ca_commercial_ht') = 'mesure:150.0000000000000000');
-- une déclaration pour un article qui n'est dans aucun import du site : aucune demande
insert into public.produits_nature_reference (site, article, nature, declare_par, commentaire)
  values ('s2c-b','ARTICLE JAMAIS IMPORTE','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve');
select pg_temp.chk('5 une déclaration pour un article absent des imports ne demande rien', pg_temp.actives('s2c-b') = 0);
-- deux déclarations dans la même instruction : une seule tâche
insert into public.produits_nature_reference (site, article, nature, declare_par, commentaire) values
  ('s2c-b','CAFE LONG','a_identifier','00000000-0000-0000-0000-0000000004a1','epreuve'),
  ('s2c-b','EAU 50CL','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve');
select pg_temp.chk('5 deux déclarations dans la même instruction : une seule tâche active', pg_temp.actives('s2c-b') = 1);
do $$ begin perform public.produits_traiter(50); end $$;

-- ===== 5b : la cible d'une nature change, une nature est supprimée, un import à cheval ne change aucun mois (site d, 60 € de marge)
select pg_temp.imp('s2c-d','2026-10-01','2026-10-31','ART X',10,1,100,40);
select pg_temp.imp('s2c-d','2026-10-01','2026-10-31','ART Y',10,1,50,20);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5b départ : 60 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:60.0000000000000000');
insert into public.produits_nature_reference (id, site, article, nature, declare_par, commentaire)
  values ('00000000-0000-0000-0000-00000000c011','s2c-d','ART X','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve');
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5b ART X déclarée opération de caisse : 20 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:20.0000000000000000');
-- (point 2) la déclaration est déplacée vers un article qui n'est dans aucun import : le mois de l'ANCIENNE cible doit être recalculé
update public.produits_nature_reference set article = 'ART Z' where id = '00000000-0000-0000-0000-00000000c011';
select pg_temp.chk('5b la cible d''une nature change : le mois de l''ancienne référence est mis en file', pg_temp.actives('s2c-d') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5b ART X redevient commerciale : retour à 60 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:60.0000000000000000');
-- (point 3) une nature supprimée (delete) remet la référence dans le calcul
insert into public.produits_nature_reference (id, site, article, nature, declare_par, commentaire)
  values ('00000000-0000-0000-0000-00000000c012','s2c-d','ART X','operation_caisse','00000000-0000-0000-0000-0000000004a1','epreuve');
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5b nouvelle déclaration sur ART X : 20 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:20.0000000000000000');
delete from public.produits_nature_reference where id = '00000000-0000-0000-0000-00000000c012';
select pg_temp.chk('5b une nature supprimée met le mois en file', pg_temp.actives('s2c-d') = 1);
do $$ begin perform public.produits_traiter(50); end $$;
select pg_temp.chk('5b après suppression : retour à 60 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:60.0000000000000000');
-- (point 1) un import à cheval (début en octobre, fin en novembre) n'est lu par aucun des deux mois : leur état ne bouge pas
insert into ctx values ('emp_oct', public.produits_empreinte_etat('s2c-d','2026-10')), ('emp_nov', public.produits_empreinte_etat('s2c-d','2026-11'));
select pg_temp.imp('s2c-d','2026-10-20','2026-11-10','ART X',99,1,999,333);
select pg_temp.chk('5b un import à cheval ajouté sur un mois publié ne demande rien (ni octobre ni novembre)', pg_temp.actives('s2c-d') = 0);
select pg_temp.chk('5b l''état d''octobre et celui de novembre sont inchangés par l''import à cheval',
  public.produits_empreinte_etat('s2c-d','2026-10') = (select val from ctx where k = 'emp_oct') and public.produits_empreinte_etat('s2c-d','2026-11') = (select val from ctx where k = 'emp_nov'));
delete from public.products where site = 's2c-d' and periode_fin = '2026-11-10';
select pg_temp.chk('5b le retrait de l''import à cheval ne demande rien non plus', pg_temp.actives('s2c-d') = 0);
select pg_temp.chk('5b octobre garde ses 60 € de marge', pg_temp.courant('s2c-d','2026-10','marge_estimee_pmp') = 'mesure:60.0000000000000000');

-- ===== 6 : un import à cheval retiré ne demande rien (aucune ligne contenue dans le mois, rien de publié)
select pg_temp.imp('s2c-c','2026-10-05','2026-11-09','TRIMESTRE',10,1,100,40);
delete from public.products where site = 's2c-c';
select pg_temp.chk('6 un import à cheval ajouté puis retiré ne crée aucune tâche', (select count(*) from public.resultats_taches where site_id = 's2c-c') = 0);

-- ===== 7 : une demande en échec ne fait JAMAIS échouer l'écriture ; elle est journalisée
create or replace function public.produits_demander_si_change(p_site text, p_periode text, p_cause text)
returns uuid language plpgsql as $$ begin raise exception 'panne simulee'; end $$;
create function pg_temp.ecrire_avec_panne() returns text language plpgsql as $$
begin
  insert into public.produits_nature_reference (site, article, nature, declare_par, commentaire)
    values ('s2c-a','CAFE','operation_caisse','00000000-0000-0000-0000-0000000004a2','epreuve');
  delete from public.products where site = 's2c-a';
  return 'passe';
exception when others then return 'echec : ' || sqlerrm; end $$;
select pg_temp.chk('7 retrait et déclaration passent malgré une demande en panne', pg_temp.ecrire_avec_panne() = 'passe');
select pg_temp.chk('7 la panne est journalisée (deux incidents : retrait et nature)',
  (select count(*) from public.resultats_incidents where site_id = 's2c-a' and type = 'demande produits en échec') = 2);
-- La fonction réelle est rétablie par le rollback final.

-- ===== 8 : droits, rien de planifié, autres moteurs intacts
do $$ begin
  insert into ctx values ('cron_apres', pg_temp.cronjobs()::text),
    ('autres_apres', (select count(*) from public.resultats_taches where moteur <> 'produits')::text);
end $$;
select pg_temp.chk('8 M2 ne planifie rien : le nombre de jobs pg_cron est inchangé', (select val from ctx where k = 'cron_avant') = (select val from ctx where k = 'cron_apres'));
select pg_temp.chk('8 aucune tâche créée pour un autre moteur', (select val from ctx where k = 'autres_avant') = (select val from ctx where k = 'autres_apres'));
create function pg_temp.refuse(p_role text, p_sql text) returns boolean language plpgsql as $$
begin
  if p_role = 'authenticated' then
    perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated"}', true);
  end if;
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
    reset role; return false;
  exception when insufficient_privilege then
    reset role; return true;
  end;
end $$;
select pg_temp.chk('8 authenticated ne peut pas appeler produits_trigger_retrait', pg_temp.refuse('authenticated', 'select public.produits_trigger_retrait()'));
select pg_temp.chk('8 anon ne peut pas appeler produits_trigger_nature', pg_temp.refuse('anon', 'select public.produits_trigger_nature()'));

do $$ declare ko int; tot int; begin
  select count(*) filter (where not ok), count(*) into ko, tot from v;
  raise notice 'VERDICT : % contrôles, % KO', tot, ko;
  if ko > 0 then raise exception 'VERDICT : % KO sur %', ko, tot; end if;
end $$;
rollback;
