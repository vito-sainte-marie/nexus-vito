-- Épreuve RP-1a M1 : ventilations mensuelles (TVA par taux, CA par catégorie, articles vendus). Test seulement, sites et
-- ventes fictifs, tout est annulé en fin de transaction. Valeurs attendues écrites à la main, pas recalculées par le même code.
-- Lancer : psql -v ON_ERROR_STOP=1 -f supabase/epreuves/rp1a_ventilations.sql  (base de Test, migration 20261212100000 appliquée)
begin;
create temp table v (nom text, ok boolean) on commit drop;
create function pg_temp.chk(p_nom text, p_ok boolean) returns void language plpgsql as $$
begin insert into v values (p_nom, coalesce(p_ok,false));
  raise notice '% %', case when coalesce(p_ok,false) then 'OK' else 'KO' end, p_nom; end $$;

insert into public.sites (site_id, nom_entreprise, timezone) values
  ('rp1a-a','RP1A A','America/Martinique'), ('rp1a-b','RP1A B','America/Martinique'), ('rp1a-c','RP1A C','America/Martinique');

create function pg_temp.imp(p_site text, p_d date, p_f date, p_cat text, p_art text, p_q numeric, p_tva numeric, p_ca numeric) returns void language sql as $$
  insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge)
  values (p_site, p_d, p_f, p_cat, p_art, p_q, 1, 1, p_tva, p_ca, 1) $$;
create function pg_temp.l(p_site text, p_per text, p_ind text, p_dim text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.produits_mesurer_ventilations(p_site, p_per)) e
   where e->>'indicateur' = p_ind and e->>'dimension' = p_dim $$;
create function pg_temp.val(p_site text, p_per text, p_ind text, p_dim text) returns numeric language sql as $$
  select (pg_temp.l(p_site, p_per, p_ind, p_dim)->>'valeur')::numeric $$;
create function pg_temp.etat(p_site text, p_per text, p_ind text, p_dim text) returns text language sql as $$
  select pg_temp.l(p_site, p_per, p_ind, p_dim)->>'etat' $$;

-- ===== 1 : mois entier couvert (octobre 2026, site a)
-- Lignes commerciales : PAIN 5 x, 10 €, TVA 8,5, « Boulangerie » ; COCA 5 x, 20 €, 8,5, « Boissons » ; GLACE 3 x, 30 €, 2,1,
-- « Boissons » ; SANS TAUX 2 x, 5 €, sans taux, « Divers ». Exclues : ACOMPTE (100 €) et « 12-10-2026 YAOURT PERIME » (30 €).
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Boulangerie','PAIN',5,8.5,10);
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Boissons','COCA',5,8.5,20);
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Boissons','GLACE',3,2.1,30);
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Divers','SANS TAUX',2,null,5);
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Divers','ACOMPTE',1,8.5,100);
select pg_temp.imp('rp1a-a','2026-10-01','2026-10-31','Frais','12-10-2026 YAOURT PERIME',6,2.1,30);
select pg_temp.chk('1 CA taux 8,5 % = 30 € (PAIN + COCA), mesure', pg_temp.val('rp1a-a','2026-10','ca_ht_par_taux_tva','tva:8.50') = 30 and pg_temp.etat('rp1a-a','2026-10','ca_ht_par_taux_tva','tva:8.50') = 'mesure');
select pg_temp.chk('1 CA taux 2,1 % = 30 € (GLACE seule, le périmé est exclu)', pg_temp.val('rp1a-a','2026-10','ca_ht_par_taux_tva','tva:2.10') = 30);
select pg_temp.chk('1 CA sans taux = 5 €, partiel (jamais rangé dans un taux)', pg_temp.val('rp1a-a','2026-10','ca_ht_par_taux_tva','tva:inconnu') = 5 and pg_temp.etat('rp1a-a','2026-10','ca_ht_par_taux_tva','tva:inconnu') = 'partiel');
select pg_temp.chk('1 total HT = 65 €, partiel (un CA sans taux)', pg_temp.val('rp1a-a','2026-10','ca_ht_total_tva','@station') = 65 and pg_temp.etat('rp1a-a','2026-10','ca_ht_total_tva','@station') = 'partiel');
select pg_temp.chk('1 le total HT par taux = le CA commercial HT de la station (une seule voix)',
  pg_temp.val('rp1a-a','2026-10','ca_ht_total_tva','@station') = (select (e->>'valeur')::numeric from jsonb_array_elements(public.produits_mesurer_station('rp1a-a','2026-10')) e where e->>'indicateur' = 'ca_commercial_ht'));
select pg_temp.chk('1 catégories : Boulangerie 10, Boissons 50, Divers 5 ; ACOMPTE et périmé exclus',
  pg_temp.val('rp1a-a','2026-10','ca_ht_par_categorie','categorie:Boulangerie') = 10 and pg_temp.val('rp1a-a','2026-10','ca_ht_par_categorie','categorie:Boissons') = 50
  and pg_temp.val('rp1a-a','2026-10','ca_ht_par_categorie','categorie:Divers') = 5 and pg_temp.l('rp1a-a','2026-10','ca_ht_par_categorie','categorie:Frais') is null);
select pg_temp.chk('1 articles vendus = 15 (5 + 5 + 3 + 2), mesure', pg_temp.val('rp1a-a','2026-10','articles_vendus','@station') = 15 and pg_temp.etat('rp1a-a','2026-10','articles_vendus','@station') = 'mesure');
select pg_temp.chk('1 aucun CA hors catégorie', pg_temp.val('rp1a-a','2026-10','ca_ht_sans_categorie','@station') = 0);

-- ===== 2 : mois couvert en partie (site b, du 1er au 15 octobre) : jamais « mesure »
select pg_temp.imp('rp1a-b','2026-10-01','2026-10-15','Boissons','COCA',4,8.5,16);
select pg_temp.chk('2 mois partiel : taux, catégorie et articles en « partiel », valeurs conservées',
  pg_temp.etat('rp1a-b','2026-10','ca_ht_par_taux_tva','tva:8.50') = 'partiel' and pg_temp.val('rp1a-b','2026-10','ca_ht_par_taux_tva','tva:8.50') = 16
  and pg_temp.etat('rp1a-b','2026-10','ca_ht_par_categorie','categorie:Boissons') = 'partiel'
  and pg_temp.etat('rp1a-b','2026-10','articles_vendus','@station') = 'partiel' and pg_temp.val('rp1a-b','2026-10','articles_vendus','@station') = 4);

-- ===== 3 : imports contenus qui se chevauchent (site c) : aucune somme
select pg_temp.imp('rp1a-c','2026-10-01','2026-10-20','Boissons','COCA',4,8.5,16);
select pg_temp.imp('rp1a-c','2026-10-10','2026-10-31','Boissons','COCA',4,8.5,16);
select pg_temp.chk('3 chevauchement : toutes les lignes sans valeur, « non_mesure »',
  not exists (select 1 from jsonb_array_elements(public.produits_mesurer_ventilations('rp1a-c','2026-10')) e
               where e->>'etat' <> 'non_mesure' or e->'valeur' <> 'null'::jsonb));

-- ===== 4 : mois sans aucune vente : rien n'est publié à zéro par défaut
select pg_temp.chk('4 mois sans ligne : total et articles « non_mesure », sans valeur',
  pg_temp.etat('rp1a-a','2026-08','ca_ht_total_tva','@station') = 'non_mesure' and pg_temp.val('rp1a-a','2026-08','ca_ht_total_tva','@station') is null
  and pg_temp.etat('rp1a-a','2026-08','articles_vendus','@station') = 'non_mesure' and pg_temp.val('rp1a-a','2026-08','articles_vendus','@station') is null);

-- ===== 5 : chaîne complète : l'import met en file, l'exécuteur publie, le résultat courant porte les ventilations
select public.produits_traiter(20);
select pg_temp.chk('5 le résultat courant du mois porte le total HT par taux (65 €) et les articles vendus (15)',
  (select l.valeur from public.resultats_courant c join public.resultats_lignes l on l.lot_id = c.lot_id
    where c.site_id = 'rp1a-a' and c.moteur = 'produits' and c.periode = '2026-10' and l.indicateur = 'ca_ht_total_tva' and l.dimension = '@station') = 65
  and (select l.valeur from public.resultats_courant c join public.resultats_lignes l on l.lot_id = c.lot_id
    where c.site_id = 'rp1a-a' and c.moteur = 'produits' and c.periode = '2026-10' and l.indicateur = 'articles_vendus' and l.dimension = '@station') = 15);

-- ===== 6 : droits
select pg_temp.chk('6 la fonction de ventilation n''est exécutable ni par anon ni par authenticated',
  not has_function_privilege('anon', 'public.produits_mesurer_ventilations(text,text)', 'execute')
  and not has_function_privilege('authenticated', 'public.produits_mesurer_ventilations(text,text)', 'execute'));
select pg_temp.chk('6 produits_traiter reste service_role seulement',
  not has_function_privilege('anon', 'public.produits_traiter(int)', 'execute')
  and not has_function_privilege('authenticated', 'public.produits_traiter(int)', 'execute'));

select nom, case when ok then 'OK' else 'KO' end as resultat from v order by nom;
select count(*) filter (where not ok) as echecs, count(*) as total from v;
rollback;
