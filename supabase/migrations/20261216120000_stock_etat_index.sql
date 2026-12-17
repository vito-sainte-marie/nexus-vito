-- =====================================================================================================
-- stock_etat_index : trois index pour nexus_stock_lire_etat_donnees(text)
-- (Guardian #409, 7791998565 et 7792212315 ; lot STOCK-ETAT-INDEX, branche claude/stock-etat-index)
--
-- Pourquoi : en Production (PostgreSQL 17.6), la lecture de l'état du stock d'un site passe 70 % de
-- son temps dans la jointure latérale `si` (dernier relevé de stock_releves par produit) : un
-- parcours séquentiel par produit (Seq Scan x123). La latérale `ss` (dernière ligne de snapshot
-- Decenium par produit) fait de même, en plus court. Mesures de Guardian, rejouées en Production.
--
-- Règle : chaque index reprend EXACTEMENT une expression de la fonction, telle qu'écrite dans
-- 20260831134506_stock_rpc_optimisee_sans_vue_lente.sql (l.48-49 pour `si`, l.55 pour `ss`).
-- Le planificateur compare des arbres, pas du texte : une expression voisine (trim au lieu de
-- btrim, ' ' au lieu de '', sans lower) donne un index que la requête ne sait pas utiliser.
--   I1  bras « code-barres » de `si` : (site, nullif(btrim(code_barres),''))
--       partiel : nullif(btrim(code_barres),'') is not null  (impliqué par l'égalité stricte)
--   I2  bras « désignation » de `si` : (site, lower(btrim(article)))
--       partiel : nullif(btrim(code_barres),'') is null       (clause identique dans la requête)
--   I3  latérale `ss` : (site, produit_id) sur inventaire_decenium_snapshot_lignes
--       partiel : produit_id is not null                      (impliqué par l.produit_id = ...)
--       quantite_stock est NOT NULL (20260830111849 l.16) : un prédicat sur cette colonne
--       n'exclurait aucune ligne, et PostgreSQL 17 retire de la requête la clause
--       « quantite_stock is not null », ce qui peut empêcher de prouver un tel prédicat.
--
-- Hors lot : la fonction et son enveloppe ne changent pas ; loc_zone (vide aujourd'hui) n'est pas
-- indexée ; l'index sur expression coalesce(...) de 20260831134402 (l.8), que la fonction n'utilise
-- pas, reste en place.
--
-- Verrou : create index simple (pas concurrently), qui bloque les écritures de la table, pas
-- les lectures, le temps de la construction. lock_timeout borne l'attente du verrou : si une
-- écriture longue tient la table, la migration échoue au bout de 3 s au lieu de faire attendre
-- les écrans derrière elle. `set local` n'a d'effet que dans une transaction : c'est le cas de
-- l'application habituelle (fichier et enregistrement de version dans une même transaction).
--
-- Données : aucune. Aucune ligne lue ni écrite, aucune table ni colonne modifiée.
-- Ordre : Test d'abord (mesure du plan), Production sur un GO distinct du gérant.
-- Retour arrière :
--   drop index if exists public.idx_stock_releves_site_code_barres_norm;
--   drop index if exists public.idx_stock_releves_site_article_norm;
--   drop index if exists public.idx_decenium_snapshot_lignes_site_produit;
-- =====================================================================================================

set local lock_timeout = '3s';

create index if not exists idx_stock_releves_site_code_barres_norm
  on public.stock_releves (site, (nullif(btrim(code_barres), '')))
  where nullif(btrim(code_barres), '') is not null;

create index if not exists idx_stock_releves_site_article_norm
  on public.stock_releves (site, (lower(btrim(article))))
  where nullif(btrim(code_barres), '') is null;

create index if not exists idx_decenium_snapshot_lignes_site_produit
  on public.inventaire_decenium_snapshot_lignes (site, produit_id)
  where produit_id is not null;
