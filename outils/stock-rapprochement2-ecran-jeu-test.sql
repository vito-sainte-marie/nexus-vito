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
--       Articles VALIDES attendus dans la liste de l'écran : 2 854 (2 850 moins 30 moins... voir NOTE).
--   Lot ANCIEN : date J-10, publié J-10 10:00, published, 3 lignes dont « Article absent du dernier lot ».
--   Lot REMPLACÉ : date J+2, publié J+2 12:00, statut superseded, 1 ligne (jamais la référence).
--   Lot de RATTRAPAGE : date J-12 (plus ancienne), publié J+1 09:00 (plus tard), published, 1 ligne : il ne doit
--       pas devenir la référence (tri date_releve puis publie_le).
--   Produits (inventaire_zone_produit, catégorie et zone au marqueur) :
--       Produit sans code-barres (aucun lien) ; Produit lié (sans code-barres, lié à « Article lié », avec un
--       relevé de stock à J 12:00) ; Produit sans code-barres bis (aucun lien) ;
--       Produit avec code-barres (sans lien : l'écran ne propose rien).
--   Le lien orphelin (produit qui reçoit un code-barres après son lien) relève de E2 : NON posé ici.
-- NOTE : valides = lignes 1 à 2 850 (2 850 au total des trois statuts valides, car 2 200 + 400 + 250 = 2 850)
--       plus 4 lignes nommées valides = 2 854.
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
-- SUITE : morceau 2 (donnees et commit).
