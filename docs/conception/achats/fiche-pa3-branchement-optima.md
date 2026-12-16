# Fiche PA-3 : branchement d'Optima sur les données réelles

Statut : fiche de conception, **aucun code**. PA-3 ne démarre qu'après la fusion de PA-1 (#636) et de PA-2 (#637).

Sources de la demande : commentaires du gérant 7756043557 (branchement), 7756082518 (délai fournisseur exporté) et 7756116372 (paramétrage du délai).

Cadre fixé par le gérant :

- lecture seule ;
- aucune table neuve, aucune migration, aucun stockage neuf ;
- le module Import est la seule source des données réelles.

Ce qui demande la base n'a pas été mesuré (aucune requête, aucun outil Supabase). Ces points sont rangés dans les questions ouvertes pour Guardian (section 9).

Références de ligne : `origin/production` au commit 497f9f5f.

## 1. Sources et colonnes réellement lues

### 1.1 Ventes : `products` (intention `ventes_catalogue`)

**Table.** `products` est définie dans `supabase/migrations/20260101000000_baseline_pre_existing_schema.sql`, lignes 928 à 944. Colonnes :

- `id`, `site` ;
- `periode_debut`, `periode_fin` ;
- `categorie`, `article`, `code_barres` ;
- `quantite`, `prix_achat`, `prix_vente`, `tva`, `ca`, `marge` ;
- `imported_by`, `imported_at`.

Aucune migration ultérieure n'ajoute de colonne (recherche `alter table ... products` dans `supabase/migrations/`).

Deux constats sur cette table :

- Elle n'a **pas de colonne `batch_id`**. Une ligne de ventes ne désigne pas le lot d'import qui l'a publiée.
- Sa colonne `site` porte une valeur par défaut codée en dur dans le schéma (ligne 930). Optima ne doit jamais s'y fier : il lit toujours le site du compte (section 5).

**Colonnes lues par Optima.** Ce sont les mêmes que celles de la page Produits : `COLONNES_PRODUCTS`, `NEXUS-Produits-v1.html` ligne 640.

**Prix hors taxe.** `prix_achat` et `prix_vente` sont des prix HT :

- `nexus-import-moteur.js` déclare les synonymes « pa ht » et « Prix de vente HT » (lignes 78 et 79) ;
- `nexus-produits-mesure.js` lit `prix_vente` comme `pv_ht` (ligne 314) ;
- il calcule le TTC à part (ligne 330).

Optima travaille déjà en HT : aucune conversion à prévoir.

**Écriture de la table.** Seule `import_publier_ventes` écrit `products` : `supabase/migrations/20260821222616_*.sql`, lignes 21 à 80, `search_path` corrigé en 20260821222700. Elle :

1. supprime les lignes du site et de la période ;
2. réinsère depuis `import_row_results` toutes les lignes **sauf `rejetee`**.

Les lignes `doublon_fichier` sont donc publiées (point ouvert Q3).

### 1.2 Stock : `stock_releves` (intention `stock_theorique`)

**Table.** `stock_releves` est définie dans la baseline, lignes 1010 à 1021. Colonnes :

- `id`, `site`, `releve_le` ;
- `categorie`, `article`, `code_barres` ;
- `quantite_theorique` (NOT NULL), `quantite_reelle` ;
- `importe_par`, `importe_le`.

**Écriture de la table.** `import_publier_stock` (redéfinie en 20260821223005) écrit uniquement en ajout :

- elle exclut `rejetee`, `doublon_fichier` et `connue_identique` ;
- elle ne remplit que `quantite_theorique`, jamais `quantite_reelle` ;
- elle pose `releve_le` à la date du relevé, complétée par l'heure de publication.

**Lecture existante.** `NEXUS-Produits-v1.html`, lignes 731 à 750 :

- colonnes lues : `categorie, article, code_barres, quantite_theorique, quantite_reelle, releve_le` ;
- filtre sur le site ;
- fenêtre de `NexusConseiller.DUREE_RELEVE_STOCK_JOURS` = 30 jours (`nexus-conseiller.js` ligne 208) ;
- le premier relevé par nom d'article est retenu.

**Rapprochement.** `nexus-produits-mesure.js`, `dernierReleve`, lignes 157 à 169 :

- par code-barres, sinon par nom normalisé ;
- seule `quantite_theorique` est lue ;
- le stock est étiqueté « Stock théorique Decenium », fiabilité `theorique` (lignes 358 à 370).

### 1.3 Moteur de stock (`nexus-stock-moteur.js`)

Le module appelle `nexus_stock_lire_etat({p_site})`. La garde de site est dans `20260904175723_verrouiller_rpc_stock_par_site.sql` et le corps dans `20260831134506_*.sql`. L'appel :

- porte sur les produits d'`inventaire_zone_produit` ;
- sépare le réel (comptages, inventaire localisé) du théorique (dernier instantané ou dernier `stock_releves`) ;
- garde chaque résultat 15 s en cache par site ;
- expose `stockPourUsage('reel'|'theorique'|'reference')`.

Le réel et le théorique ne sont jamais additionnés.

Le moteur de stock couvre **les produits d'inventaire**. Les lignes Optima viennent de `products`, rapprochées par code-barres ou par nom. Deux chemins existent donc, voir le choix proposé en 3.4 :

- le moteur de stock ;
- la lecture directe de `stock_releves` faite par `nexus-produits-mesure.js`.

Ils appliquent la même règle de rapprochement sur le théorique (code-barres, sinon `lower(btrim(article))`).

### 1.4 Qualité : `import_batches`, `import_quality_reports`, `import_remplacements`

**`import_batches`** (`20260821222502_import_pipeline_fondations.sql`, lignes 21 à 42). Colonnes utiles :

- `site`, `intention`, `statut` ;
- `periode_debut`, `periode_fin`, `date_releve` ;
- `remplace_batch_id`, `publie_le`, `motif`.

Valeurs de `statut` : `draft`, `ready`, `publishing`, `published`, `failed`, `superseded`, `cancelled`. Index sur (`site`, `intention`, `cree_le desc`).

**`import_quality_reports`** (même fichier, lignes 94 à 108). Colonnes :

- `batch_id` (unique) ;
- `lignes_*`, `references_inconnues`, `jours_manquants` ;
- `score_qualite`, `decision_recommandee`, `causes`.

RLS aux lignes 145 à 196.

**`import_remplacements`** (`20261202090000`). Le journal est en ajout seul. Colonnes :

- `periodes_retirees`, `lots_remplacants` ;
- `lignes_retirees`, `lignes_ajoutees` ;
- `jours_perdus`, `jours_perdus_confirmes` ;
- `cree_le`.

Depuis `20261202120000_import_remplacer_periodes_manager.sql`, lignes 7 à 11, le gérant et le manager du site peuvent le lire.

**Interdit par le gérant.** Optima ne lit **ni `import_rows_raw` ni les tables `raw_*`**.

### 1.5 Ce que l'Import ne fournit pas

Les dates de réception, les factures, le délai fournisseur, les retours fournisseur et les avoirs n'existent dans aucune table d'import. Ils restent des besoins d'import futurs (section 8).

## 2. Adaptateur d'entrée vers `NexusAchatsMoteur`, champ par champ

L'adaptateur est une fonction pure. Elle reçoit les lignes déjà lues et renvoie les entrées du moteur. Il ne refait aucun calcul que `nexus-produits-mesure.js` fait déjà (règle 5 du gérant).

| Entrée du moteur | Source | Fiabilité | Écart |
|---|---|---|---|
| `ventes_observees` | `products.quantite` de la période affichée | `mesure` si le lot est publié et complet, sinon `estime` (section 3) | Les lignes `doublon_fichier` sont publiées et peuvent gonfler la somme (Q3). |
| `jours_periode` | `jours(periode_debut, periode_fin)`, bornes incluses (`nexus-produits-mesure.js` ligne 38) | idem | Une période d'import n'est jamais une date d'achat (règle 2). |
| `ventes_journalieres` (couverture) | `m.stock.ventes_par_jour` de `nexus-produits-mesure.js` (ligne 365) | idem | **Divergence à trancher (Q1)** : produits-mesure ne calcule ce chiffre que dans le bloc stock. Sans relevé, il n'existe pas, et le refaire dans l'adaptateur créerait une seconde formule. |
| série journalière (`lecturesVentes`) | aucune | `non_disponible`, motif `historique_insuffisant` | `products` porte des totaux par période, pas une série par jour. Les moyennes 30 j et la tendance 120 j restent non disponibles. |
| `jours_disponibles` | aucune | `non_disponible`, motif `disponibilite_inconnue` | Aucune donnée de rupture par jour n'est importée. |
| `pa_ht` | `products.prix_achat` (PMP exporté) | `estime` (PMP à la date d'export, comme `m.pmp`) | Ce n'est pas le prix facturé de la commande. |
| `pv_ht` | `products.prix_vente` | `mesure` | Aucun. |
| `stock_initial` | `stockInitialEstime({dernier_releve})`, le relevé venant de `stock_releves.quantite_theorique` via le même rapprochement que `dernierReleve` | `estime`, avec date et ancienneté ; `simule` si la valeur est modifiée | Théorique seulement, jamais additionné au réel. |
| `conditionnement`, `fractionnable` | aucune | saisie du simulateur, `simule` | Ni le conditionnement ni la fraction ne sont importés. |
| `autres_livraisons`, `retours_fournisseur_unites`, `avoir_ht` | aucune | `non_disponible` ou saisie `simule` | Aucune réception ni facture importée. |
| `date_livraison` | aucune | saisie `simule` | Aucune date de réception importée. |
| `delai_fournisseur_jours` | aucune, donc `DELAI_FOURNISSEUR_SUPPOSE` (30 j) exporté par le moteur | `estime` ; `simule` si la valeur est saisie | Paramétrage à venir (section 8.2). |
| rang, part de marge du rayon | `classer` de `nexus-produits-mesure.js` (lignes 56 à 138) | `calcule` | Aucun : Optima affiche, il ne recalcule pas. |

Lignes exclues, comme dans produits-mesure (lignes 269 à 273 et 417) :

- natures `operation_caisse` et `demarque_perime_casse` ;
- services commerciaux.

Les services sont exclus du calcul de couverture.

## 3. Règles de fiabilité

### 3.1 Lot de ventes de la période

Le lot est retrouvé par la clé suivante, faute de `batch_id` sur `products` :

- site du compte ;
- `intention = 'ventes_catalogue'` ;
- `statut = 'published'` ;
- `periode_debut` et `periode_fin` égaux à ceux de la période lue.

Si plusieurs lots publiés répondent, le plus récent `publie_le` l'emporte. C'est possible car la page Import ne renseigne jamais `remplace_batch_id` (`nexus-import-donnees.js` ligne 33, aucune occurrence de `remplaceBatchId` dans `NEXUS-Import-v1.html`). Le cas est signalé en `estime`.

### 3.2 Table des états

| Situation | État | Motif |
|---|---|---|
| Lot publié trouvé, rapport de qualité sans cause bloquante ni dégradée, aucun trou de calendrier | `mesure` | aucun |
| Jours manquants dans la période (trou entre deux périodes publiées) | `estime` | `jours_manquants` |
| Période remplacée (`import_remplacements` contient la période, ou lot `superseded` sur la même période) | `estime` | `periode_remplacee` |
| Rapport de qualité dégradé (score sous le seuil du moteur d'import, causes non vides) | `estime` | `qualite_degradee` |
| Plusieurs lots publiés sur la même période | `estime` | `lots_concurrents` |
| Lignes présentes dans `products` sans lot publié (période antérieure au pipeline d'août 2026) | `estime` | `lot_introuvable` |
| Aucune ligne et aucun lot publié | `non_disponible` | `aucun_import_ventes` |

### 3.3 Libellés proposés

Ces libellés sont à ajouter au moteur en PA-3 si le gérant les valide :

- `aucun_import_ventes` : « Aucun import de ventes publié pour cette période : importez le fichier des ventes dans Import » (texte du gérant, repris à l'identique).
- `jours_manquants` : « Des jours manquent dans les ventes importées de cette période : les ventes par jour sont estimées. »
- `periode_remplacee` : « Cette période a été remplacée dans Import : les chiffres viennent du nouveau fichier. »
- `qualite_degradee` : « Le rapport de qualité de l'import signale des anomalies : les chiffres sont estimés. »
- `lots_concurrents` : « Deux imports publiés couvrent la même période : le plus récent est retenu. »
- `lot_introuvable` : « Ces ventes ont été importées avant le suivi des lots : leur qualité n'est pas connue. »

### 3.4 Jours manquants

Pour les ventes, `jours_manquants` est toujours vide. `NEXUS-Import-v1.html` appelle `construireQualityReport` avec `joursManquants: []` aux lignes 988 et 1022. Seule l'intention de la ligne 1043, qui porte des dates, appelle `detecterJoursManquants`.

Les trous ne peuvent donc venir que du calendrier : jours non couverts entre deux périodes publiées consécutives du site. La règle se calcule sur la liste des périodes déjà lue par `listerPeriodesBrutes`, sans requête de plus.

### 3.5 Stock

Optima garde la lecture directe de `stock_releves`, la même que produits-mesure. La raison : les lignes Optima viennent de `products` et beaucoup n'existent pas dans `inventaire_zone_produit`.

L'état est toujours `estime` (théorique), jamais `mesure`. Il est accompagné de :

- la date du relevé ;
- son ancienneté ;
- l'indicateur `donnees_anciennes` au-delà du seuil de produits-mesure.

Le réel du moteur de stock n'est jamais mélangé au théorique. S'il est affiché un jour, ce sera sur une ligne distincte, sous la décision Q2.

## 4. Invalidation

**Clé métier.** Un réimport identique ne crée pas de doublon :

- ventes : `cleMetierVentes` (`nexus-import-moteur.js` lignes 142 à 146) ;
- stock : `cleMetierStock` (lignes 148 à 152) ;
- statut `connue_identique` dans `classifierLignesImport`.

Côté ventes, la publication supprime puis réinsère la période. Le résultat est donc idempotent pour une même période.

**Remplacement de période.** Un remplacement invalide les résultats d'Optima pour cette période.

**Stratégie proposée : relire à l'ouverture et au retour sur la page.** C'est la règle actuelle :

- l'en-tête de `nexus-import-moteur.js` (lignes 19 à 23 et 333 à 337) dit qu'il n'y a pas de cache et que les écrans relisent ;
- Optima ne stocke aucun résultat.

**Caches existants.** Optima ne doit pas en ajouter un de plus.

- La page Produits garde `CACHE_PERIODES` et `CACHE_STOCK` le temps de la visite.
- Le moteur de stock garde 15 s par site.

**Garde de fraîcheur.** À l'ouverture, Optima lit en une requête le `max(publie_le)` des lots publiés du site (ventes et stock). Si ce maximum change pendant la visite (retour d'onglet), Optima relit tout. C'est une lecture légère, à mesurer.

**Ce qui est écarté.** Une invalidation déclenchée par la publication supposerait un canal temps réel ou un stockage. Elle est hors périmètre.

**Résultats officiels.** `import_remplacer_periodes` liste les résultats officiels touchés (`resultats_lots`, moteur `produits`) sans les recalculer. Optima ne publie aucun résultat officiel. Il n'a donc rien à y inscrire.

## 5. Multisite

**Règles.**

- Chaque lecture porte `.eq('site', site du compte)`, comme `listerPeriodesBrutes` et `lireStockRecentBrut` (`NEXUS-Produits-v1.html` lignes 678 à 750).
- La RLS de lecture filtre déjà par site :
  - `select_products` et `select_stock_releves` : `20260728140338_*.sql`, lignes 388 et 495 ;
  - `select_gestion_stock_releves` : `20261125140000_*.sql`, ligne 79 ;
  - le créateur n'est admis que si le site l'autorise.
- Le filtre explicite reste obligatoire : il documente l'intention et sert la performance.
- Aucune donnée de station en dur : pas de nom de site, de fournisseur ni de seuil propre à une station.
- Le délai fournisseur reste la constante du moteur, identique pour tous les sites, tant que le gérant n'a pas choisi un stockage (section 8.2).

**Épreuve prévue (non-contamination).** Deux sites fictifs A et B portent chacun :

- les mêmes articles et codes-barres ;
- des quantités et des prix différents ;
- des lots publiés aux mêmes périodes.

L'épreuve vérifie quatre choses :

- l'adaptateur appelé pour A ne renvoie que des valeurs de A ;
- un relevé de stock de B ne remonte jamais dans A, même avec le même code-barres ;
- un lot `superseded` de B ne dégrade pas A ;
- un remplacement sur B n'invalide pas A.

Mutant associé : filtre de site retiré dans l'adaptateur. L'épreuve doit rougir.

## 6. Performance (cahier §37)

**Lectures groupées.** Optima réutilise le chargement de la page Produits :

- `listerPeriodesBrutes` : pages de 1000 et lots parallèles de `LIMITE_REQUETES` = 6 (ligne 578) ;
- `fetchAllRowsParallele` pour la période ;
- une lecture de `stock_releves` sur 30 jours.

Il n'y a **aucune requête par référence**.

**Lectures de qualité.** Une requête `import_batches` pour le site (index `site, intention, cree_le desc`), une requête `import_quality_reports` en `in (batch_id…)` et une requête `import_remplacements` pour le site.

**Historiques.** Les historiques (périodes précédentes, au plus `NB_PERIODES_MAX` = 6) ne sont lus qu'à la demande, à l'ouverture du détail d'une référence ou d'une comparaison.

**Mesure avant et après.**

- Le compteur `LECTURES` (`products`, `stock_releves`, `periodes`, ligne 638) est étendu aux trois tables de qualité.
- La mesure porte sur le temps de premier affichage et sur le nombre de requêtes, à 375 × 812 et à 1280 × 800.
- Elle se fait sur Test avec le jeu fictif et le compte de Guardian.

## 7. Épreuves et mutants prévus

**Épreuves.**

1. **Adaptateur.** Chaque champ du tableau de la section 2 est vérifié :
   - les valeurs sont recopiées sans recalcul quand produits-mesure les fournit ;
   - les valeurs absentes restent `non_disponible` avec motif et libellé.
2. **Fiabilité.** Les sept situations de la table 3.2, chacune avec son état et son motif.
3. **Calendrier.** Un trou entre deux périodes donne `jours_manquants`. Deux périodes jointives n'en donnent pas.
4. **Lots concurrents.** Deux lots publiés sur une période : le plus récent est retenu, état `estime`.
5. **Remplacement.** Une période présente dans `import_remplacements` donne `estime` et `periode_remplacee`.
6. **Une seule formule.** Pour un jeu commun, les ventes par jour, la couverture et la contribution affichées par Optima sont égales à celles de `NexusProduitsMesure.mesurer`.
7. **Multisite.** Épreuve de la section 5.
8. **Stock.** Le stock reste théorique et `estime`. Le réel n'est jamais additionné.
9. **Lecture seule.** Aucun appel `insert`, `update`, `upsert`, `delete` ni `rpc` d'écriture dans le code PA-3.
10. **Délai.** Le délai affiché vient de `NexusAchatsMoteur.DELAI_FOURNISSEUR_SUPPOSE`, sans copie de la valeur.
11. **Performance.** Le nombre de requêtes est indépendant du nombre de références.

**Mutants.**

- filtre de site retiré ;
- lot `superseded` lu comme publié ;
- `mesure` rendu malgré un trou de calendrier ;
- motif `aucun_import_ventes` sans libellé ;
- formule de ventes par jour recopiée avec une borne exclusive (divergence avec produits-mesure) ;
- réel et théorique additionnés ;
- date d'import utilisée comme date d'achat ;
- requête lancée dans la boucle des références ;
- délai 30 écrit en dur dans l'adaptateur ;
- lecture de `import_rows_raw`.

## 8. Besoins d'import futurs, à présenter au manager

### 8.1 Données absentes

Aucune table n'est créée en PA-3. Ces données sont listées pour un futur fichier d'import :

- dates de réception par livraison, avec les quantités reçues ;
- factures fournisseur : numéro, date, montant HT, échéance ;
- délai de paiement fournisseur ;
- retours fournisseur et avoirs ;
- disponibilité ou rupture par jour, pour la base « jours disponibles » ;
- ventes par jour pour une référence, pour les moyennes 30 j et 120 j ;
- conditionnement et fractionnement.

### 8.2 Paramétrage du délai fournisseur : options existantes

Décision du gérant (7756116372) :

- le paramétrage par station, puis éventuellement par fournisseur, est prévu, mais pas en PA-1 à PA-3 ;
- rien n'est créé ;
- en attendant, le défaut reste `DELAI_FOURNISSEUR_SUPPOSE` = 30 j, exporté par le moteur ;
- dans le simulateur, une valeur saisie passe l'échéance en « Simulé », et « Réinitialiser » rétablit le défaut (épreuve dans #637).

Les options sont lues dans le dépôt seulement. Le choix et la migration éventuelle reviennent au gérant.

| Option | Ce qui existe (fichier, lignes) | Conséquences |
|---|---|---|
| **A. `fournisseurs_conditions`** (délai par fournisseur) | `20261113180000_campagne_mesure_compensation.sql`, lignes 48 à 56 : `id, site, fournisseur, remise_habituelle_pct, maj_par, maj_le`, unique (`site`, `fournisseur`). RLS lignes 61 à 78 : lecture même site, écriture manager et gérant du site, créateur en lecture si autorisé. Lecture manager ouverte en 20261114210000. Écrit par `NEXUS-Campagne-v2.html` (upsert ligne 1885, lecture ligne 1741). Data Dictionary ligne 5460 : « remise habituelle seulement ». | Une colonne `delai_paiement_jours` serait une migration (`alter table add column`, nullable, sans défaut, pour ne pas inventer un délai). Le grain par fournisseur est le bon, mais `products` ne porte **aucun fournisseur** : Optima ne saurait pas quel délai appliquer à une référence sans un import fournisseur par article. La table appartient au module Campagne : son sens (« remise seulement ») et l'écran qui l'écrit devraient évoluer ensemble. |
| **B. `campagne_achats_reglages`** (par site, versionné) | `20261115100000_campagne_commandes_achats.sql`, lignes 62 à 70 : `site, version, jours_couverture_apres` (15), `delai_commande_jours` (7), `saisi_par, saisi_le`, unique (`site`, `version`). Lu par `nexus-campagne-achats.js` ligne 137 (repli ligne 32) et `nexus-desktop.js` ligne 469. | **`delai_commande_jours` n'est pas le délai de paiement fournisseur** : c'est l'anticipation de commande avant une campagne (`nexus-desktop.js` lignes 466 à 476). Il ne doit pas être réutilisé. Une colonne de plus suffirait pour un délai par site. Le versionnement garde l'historique, mais la table appartient aux campagnes : son nom n'annonce pas un réglage général d'achat. |
| **C. `station_config`** (une ligne par site) | Baseline lignes 1001 à 1007. Colonnes ajoutées au fil des lots : `raccourcis` (20260811042645), `cuves_carburants` (20260814110359), `fuseau_horaire` (20260824123103), `academie_scolaire` (20261110110000), `jours_fermes` (20261205140000). Lue et écrite par `NEXUS-App-v1.html` (upsert ligne 4368 et suivantes). | C'est le réglage par site le plus partagé. Une colonne nullable suffirait, sans historique de valeur. `horaires` y était NOT NULL et a déjà fait échouer des écritures (commentaire ligne 4366). Une colonne neuve doit rester nullable. |
| **D. `nexus_stock_reappro_config`** (par site) | `20260831114705_nexus_stock_reappro_configuration.sql`, lignes 8 à 16 : `site` (clé), `actif`, `seuil_critique_jours`, `seuil_court_jours`, `age_max_stock_heures`. Lecture ouverte à tout compte authentifié, `using (true)`, lignes 20 à 27. Lu par `nexus-reappro-stock-v1.js` ligne 40. | Réglage de réappro, voisin des achats. Sa lecture n'est **pas filtrée par site** dans la policy : y ajouter un délai l'exposerait aux autres sites. Une correction de RLS serait à prévoir avant. |
| **E. `tarif_reglages`** (clé et valeur par site, historisé) | `20261117020430_tarif_registres.sql`, lignes 88 à 105 : `parametre` limité par une liste CHECK, `valeur`, `remplace_id`, annulation tracée. | Bon modèle d'historique (remplacement, annulation, auteur). Mais la liste fermée des paramètres et le sens « Tarif » demandent une migration du CHECK. Le registre du moteur Tarif se trouverait chargé d'un réglage d'achat. |
| **F. Ne rien stocker** (état actuel) | `DELAI_FOURNISSEUR_SUPPOSE` dans `nexus-achats-moteur.js` (ligne 45, exporté). | Aucune migration. Même délai pour toutes les stations, toujours `estime`, modifiable seulement dans le simulateur (`simule`). |

Lecture d'ensemble, à soumettre au gérant :

- C ou B pour un délai par station ;
- A pour un délai par fournisseur, mais seulement quand un import rattachera les références à leur fournisseur ;
- D est à écarter tant que sa RLS n'est pas filtrée par site.

## 9. Questions ouvertes pour Guardian (mesures en base)

- **Q1. Une seule formule.** Produits-mesure ne calcule `ventes_par_jour` que si un relevé de stock existe (ligne 365). Faut-il exposer ce calcul hors du bloc stock dans `nexus-produits-mesure.js` (lot Produits), plutôt que de le refaire dans l'adaptateur ? Il y a divergence de périmètre : je m'arrête et je le signale, comme le demande la règle 5.
- **Q2. Stock.** Faut-il garder la lecture directe de `stock_releves` (choix proposé) ou passer par `nexus_stock_lire_etat` ? Mesure à faire : part des références `products` présentes dans `inventaire_zone_produit`, par site.
- **Q3. Doublons publiés.** Nombre de lignes `doublon_fichier` publiées dans `products` par période et par site. Faut-il les exclure de la somme côté Optima, ou corriger la publication (lot Import) ?
- **Q4. Lots concurrents.** Nombre de périodes avec plusieurs lots `published` sur la même période et le même site.
- **Q5. Avant le pipeline.** Périodes de `products` sans aucun lot `import_batches`.
- **Q6. Seuil de qualité.** Quel `score_qualite` ou quelle `decision_recommandee` marque un rapport « dégradé » ? Le moteur d'import fixe un score (lignes 240 à 251) et des causes (lignes 253 à 282) : seuil à confirmer.
- **Q7. Policies de lecture.** L'ancienne policy `select_stock_releves` (20260728140338) existe-t-elle encore à côté de `select_gestion_stock_releves` (20261125140000) ? Qui lit `stock_releves` aujourd'hui (employé ou seulement la gestion) ? Lecture de `pg_policies` sur Test.
- **Q8. Lecture des tables de qualité.** Lecture effective de `import_batches` et `import_quality_reports` par le gérant et par le manager, d'après la RLS des lignes 145 à 196, à confirmer sur Test.
- **Q9. Performance.** Volumes par site (lignes `products` par période, relevés sur 30 jours) pour fixer la cible de mesure.

## 10. Ce qui est reporté

- Le paramétrage du délai fournisseur (section 8.2), au choix du gérant.
- Les moyennes 30 j et la tendance 120 j sur des ventes par jour : aucune série importée.
- La base « jours disponibles » : aucune disponibilité importée.
- Réceptions, factures, retours, avoirs : besoins d'import futurs.
- L'affichage du stock réel du moteur de stock à côté du théorique : Q2.
- Toute invalidation par publication en temps réel.
- Le rattachement d'une référence à son fournisseur.

Montants fictifs uniquement. Aucune lecture de Production ni de base pour cette fiche. Pas de GO Production implicite.
