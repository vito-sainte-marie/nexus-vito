-- STOCK-RAPPROCHEMENT-2, incrément E0 : JEU DE LOT pour la recette de l'écran des liens article-produit.
-- Marqueur `VOLUME-SR2-ECRAN`, porté par tout ce que ce script écrit.
--
-- ATTENTION : CE SCRIPT N'EST PAS UNE TRANSACTION ANNULÉE. Il se termine par COMMIT. Le jeu RESTE EN PLACE
-- sur Test pour la recette visuelle de Guardian, jusqu'à l'exécution de
-- outils/stock-rapprochement2-ecran-jeu-retrait.sql. À jouer sur NEXUS Test uniquement, par Guardian, sur GO.
-- Jamais en Production. Seul Guardian l'exécute : ce canal n'a aucune base. Depuis la racine du dépôt :
--
--   psql "$URL_TEST" -v site_test=<site de test> -v confirmer_site=<le même> \
--        -f outils/stock-rapprochement2-ecran-jeu-test.sql
--
-- Le site est un paramètre : le fichier ne contient aucun identifiant de site, d'employé ou d'article réel.
--
-- GARDES, avant toute écriture :
--   G1. site_test fourni et confirmé ; G2. l'identifiant contient « test » ; G3. le site existe dans `sites` ;
--   G5. aucune ligne au marqueur n'existe déjà (lots, relevés, produits, liens, catégories, zones) : jouer
--       d'abord le retrait ;
--   G6. le site ne porte pas plus de lignes que prévu pour un site de test : au plus 500 produits suivis et au
--       plus 10 000 lignes de résultat d'import. Un site réel ou chargé est refusé.
--
-- CE QUE LE SCRIPT POSE (E0 de la fiche de l'écran SR-2, §11). Jour J = 2099-05-10 (fictif et futur : le lot de
-- référence est le plus récent du site, quel que soit l'état de Test ; il masque donc tout autre lot du site tant
-- que le jeu est en place). Heures lues dans le fuseau du site (sites.timezone, repli UTC) :
--   Lot de RÉFÉRENCE : date J, publié J 11:00, statut published, 2 905 lignes :
--       2 200 nouvelle, 400 connue_modifiee, 250 connue_identique (lignes 1 à 2 850), 30 rejetee (2 851 à 2 880),
--       20 doublon_fichier (2 881 à 2 900, même nom que les lignes 1 à 20), puis 5 lignes nommées :
--       trois noms qui ne diffèrent que par l'accent ou la casse (« Éclair », « Eclair », « eclair »,
--       nouvelle), « Article lié » (nouvelle), « Article rejeté seul » (rejetee seulement).
--       Articles VALIDES attendus dans la liste de l'écran : 2 854 (voir NOTE).
--   Lot ANCIEN : date J-10, publié J-10 10:00, published, 3 lignes dont « Article absent du dernier lot ».
--   Lot REMPLACÉ : date J+2, publié J+2 12:00, statut superseded, 1 ligne (jamais la référence).
--   Lot de RATTRAPAGE : date J-12 (plus ancienne), publié J+1 09:00 (plus tard), published, 1 ligne : il ne doit
--       pas devenir la référence (tri date_releve puis publie_le).
--   Produits (inventaire_zone_produit, catégorie et zone au marqueur) :
--       Produit sans code-barres (aucun lien) ; Produit lié (sans code-barres, lié à « Article lié », avec un
--       relevé de stock à J 12:00) ; Produit sans code-barres bis (aucun lien) ;
--       Produit avec code-barres (sans lien : l'écran ne propose rien).
--   Le lien orphelin (produit qui reçoit un code-barres après son lien) relève de E2 : NON posé ici.
-- NOTE : valides = 2 200 + 400 + 250 = 2 850 lignes numérotées, plus 4 lignes nommées valides (trois variantes
--       d'accent ou de casse et « Article lié ») = 2 854. Les 20 doublon_fichier reprennent un nom déjà présent.
--
-- NE PROUVE PAS : le comportement sur un lot réel ni sur un site réel, la performance de Production, le rendu
-- visuel, l'effet du jeu sur le moteur pour les 2 850 articles non liés (seul « Article lié » a un relevé).

\set ON_ERROR_STOP on

\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test=<site de test> est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site=<site de test> est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';
select set_config('volumesr2ecran.site', :'site_test', true), set_config('volumesr2ecran.confirmer', :'confirmer_site', true);

do $$
declare
  c_marque constant text := 'VOLUME-SR2-ECRAN';
  v_site text := current_setting('volumesr2ecran.site');
  v_nb_produits bigint;
  v_nb_lignes bigint;
begin
  -- G1 a G3
  if coalesce(btrim(v_site), '') = '' or current_setting('volumesr2ecran.confirmer') is distinct from v_site then
    raise exception 'ARRET G1 : site_test vide ou confirmer_site differe.'; end if;
  if position('test' in lower(v_site)) = 0 then
    raise exception 'ARRET G2 : l''identifiant ne contient pas « test » ; aucun site reel n''est vise.'; end if;
  if not exists (select 1 from public.sites where site_id = v_site) then
    raise exception 'ARRET G3 : site inconnu de la table sites.'; end if;
  -- G5
  if exists (select 1 from public.import_batches b where b.site = v_site and b.fichier_nom like c_marque || ' %')
     or exists (select 1 from public.stock_releves s where s.site = v_site and s.categorie = c_marque)
     or exists (select 1 from public.inventaire_zone_produit p where p.site = v_site and p.designation like c_marque || ' %')
     or exists (select 1 from public.stock_rapprochement_articles a where a.site = v_site and a.article like c_marque || ' %')
     or exists (select 1 from public.inventaire_categories c where c.site = v_site and c.nom = c_marque)
     or exists (select 1 from public.inventaire_zones z where z.site = v_site and z.code = lower(c_marque) and z.nom = c_marque) then
    raise exception 'ARRET G5 : des lignes % existent deja ; jouer outils/stock-rapprochement2-ecran-jeu-retrait.sql.', c_marque; end if;
  -- G6
  select count(*) into v_nb_produits from public.inventaire_zone_produit p where p.site = v_site;
  select count(*) into v_nb_lignes from public.import_row_results r
   where r.batch_id in (select b.id from public.import_batches b where b.site = v_site);
  if v_nb_produits > 500 then raise exception 'ARRET G6 : le site porte % produits suivis (plus de 500) : ce n''est pas un site de test.', v_nb_produits; end if;
  if v_nb_lignes > 10000 then raise exception 'ARRET G6 : le site porte % lignes de resultat d''import (plus de 10 000).', v_nb_lignes; end if;
  raise notice '% gardes G1 a G6 passees (% produits, % lignes d''import avant le jeu).', c_marque, v_nb_produits, v_nb_lignes;
end $$;

do $$
declare
  c_marque constant text := 'VOLUME-SR2-ECRAN';
  v_site text := current_setting('volumesr2ecran.site');
  v_tz text;
  v_j date := date '2099-05-10';
  v_zone uuid;
  v_cat uuid;
  v_ref uuid; v_ancien uuid; v_remplace uuid; v_rattrapage uuid;
  v_n bigint;
begin
  select coalesce(s.timezone, 'UTC') into v_tz from public.sites s where s.site_id = v_site;

  -- Zone, categorie et produits (site de test), au marqueur.
  insert into public.inventaire_zones (site, code, nom) values (v_site, lower(c_marque), c_marque) returning id into v_zone;
  insert into public.inventaire_categories (site, nom, ordre_affichage) values (v_site, c_marque, 9999) returning id into v_cat;
  insert into public.inventaire_zone_produit (site, designation, code_barres, source, categorie_id, zone_id, unite, ordre_affichage, actif)
  select v_site, c_marque || ' ' || d.nom, d.cb, 'catalogue', v_cat, v_zone, 'unité', 9000 + d.ord, true
    from (values (1, 'Produit sans code-barres', null::text), (2, 'Produit lié', null::text),
                 (3, 'Produit sans code-barres bis', null::text), (4, 'Produit avec code-barres', '0719SR2E000001')) as d(ord, nom, cb);

  -- Lot ANCIEN (J-10), 3 lignes dont un article qui manque au dernier lot.
  insert into public.import_batches (site, intention, statut, fichier_nom, date_releve, publie_le)
  values (v_site, 'stock_theorique', 'published', c_marque || ' lot ancien', v_j - 10, ((v_j - 10) + time '10:00')::timestamp at time zone v_tz)
  returning id into v_ancien;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  select v_ancien, a.n, 'nouvelle', jsonb_build_object('article', a.nom, 'quantite_theorique', a.n)
    from (values (1, c_marque || ' Article absent du dernier lot'), (2, c_marque || ' Article 0001'), (3, c_marque || ' Article 0002')) as a(n, nom);

  -- Lot REMPLACE (J+2, superseded) : jamais la reference.
  insert into public.import_batches (site, intention, statut, fichier_nom, date_releve, publie_le)
  values (v_site, 'stock_theorique', 'superseded', c_marque || ' lot remplace', v_j + 2, ((v_j + 2) + time '12:00')::timestamp at time zone v_tz)
  returning id into v_remplace;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  values (v_remplace, 1, 'nouvelle', jsonb_build_object('article', c_marque || ' Article du lot remplace', 'quantite_theorique', 1));

  -- Lot de RATTRAPAGE : date plus ancienne (J-12), publie plus tard (J+1) : jamais la reference.
  insert into public.import_batches (site, intention, statut, fichier_nom, date_releve, publie_le)
  values (v_site, 'stock_theorique', 'published', c_marque || ' lot de rattrapage', v_j - 12, ((v_j + 1) + time '09:00')::timestamp at time zone v_tz)
  returning id into v_rattrapage;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  values (v_rattrapage, 1, 'nouvelle', jsonb_build_object('article', c_marque || ' Article du lot de rattrapage', 'quantite_theorique', 1));

  -- Lot de REFERENCE (J, 11:00) : 2 900 lignes numerotees puis 5 lignes nommees.
  insert into public.import_batches (site, intention, statut, fichier_nom, date_releve, publie_le)
  values (v_site, 'stock_theorique', 'published', c_marque || ' lot de reference', v_j, (v_j + time '11:00')::timestamp at time zone v_tz)
  returning id into v_ref;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  select v_ref, i,
         case when i <= 2200 then 'nouvelle' when i <= 2600 then 'connue_modifiee' when i <= 2850 then 'connue_identique'
              when i <= 2880 then 'rejetee' else 'doublon_fichier' end,
         jsonb_build_object('article',
           case when i <= 2880 then c_marque || ' Article ' || lpad(i::text, 4, '0')
                else c_marque || ' Article ' || lpad((i - 2880)::text, 4, '0') end,
           'quantite_theorique', 1 + i % 50)
    from generate_series(1, 2900) i;
  insert into public.import_row_results (batch_id, numero_ligne, statut, valeurs)
  select v_ref, n.num, n.statut, jsonb_build_object('article', c_marque || ' ' || n.nom, 'quantite_theorique', 7)
    from (values (2901, 'nouvelle', 'Éclair'), (2902, 'nouvelle', 'Eclair'), (2903, 'nouvelle', 'eclair'),
                 (2904, 'nouvelle', 'Article lié'), (2905, 'rejetee', 'Article rejeté seul')) as n(num, statut, nom);

  -- Un article deja lie : « Produit lié » a « Article lié », avec un relevé de stock du jour J (midi, heure du site).
  insert into public.stock_rapprochement_articles (site, produit_id, article)
  select v_site, p.id, c_marque || ' Article lié' from public.inventaire_zone_produit p
   where p.site = v_site and p.designation = c_marque || ' Produit lié';
  insert into public.stock_releves (site, releve_le, categorie, article, quantite_theorique)
  values (v_site, (v_j + time '12:00')::timestamp at time zone v_tz, c_marque, c_marque || ' Article lié', 12);

  select count(*) into v_n from public.import_row_results r where r.batch_id = v_ref;
  raise notice '% jeu pose : lot de reference % lignes (attendu 2905), 4 produits, 1 lien, 1 releve.', c_marque, v_n;
  if v_n <> 2905 then raise exception 'ECHEC % : % lignes dans le lot de reference au lieu de 2905.', c_marque, v_n; end if;
end $$;

commit;
