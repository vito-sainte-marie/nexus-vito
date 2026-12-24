# Fiche de conception et étude de faisabilité : MUTUALISATION-OBSERVATIONS

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 pour la forme de la fiche, 12.3 pour les états de donnée, 12.4 « un seul calcul, une seule voix », 12.10 pour les épreuves et les mutants). Demande : le gérant (22/12, 15:30), relayée par Guardian sur #409 (commentaire 7964753089). Station concernée : le site pilote ; le second site est traité en section 5 (risques) et 8 (lots).

**Nature du document.** Documentation seule. Aucun code, aucune migration écrite, aucune base, aucun outil Supabase, aucune lecture de Production, aucun chiffre réel du catalogue, des stocks ou des ventes. Arbre lu : `origin/production` à la rédaction (tête 0b5f6bd5). Tout ce qui ne peut pas être établi par lecture du dépôt est dit en section 11, sans être comblé. La maquette viendra d'un autre agent, dans un fichier à part, sur la même branche. **Aucune réalisation avant validation de la fiche ; aucune modification de la Production avant l'inventaire du site pilote.** Les lots T, C, P et E passent avant cette étude.

**Principe du gérant.** Un produit scanné, une observation enregistrée, plusieurs modules alimentés. Pas de double saisie, pas de donnée dupliquée, pas de second moteur pour une même information. On réutilise l'existant avant de créer une table ou un moteur. NEXUS n'écrit jamais dans Decenium et ne prétend jamais qu'une correction y a été faite.

**Plan.** 0 résumé, 1 cartographie, 2 mutualisation avec l'existant, 3 méthode de proposition de catégorie et jeu fictif, 4 réutilisation des relevés de Dates courtes (Contrôle catalogue, Inventaire, comptage complet, types d'inventaire), 5 risques, 6 architecture « un seul calcul, une seule voix », 7 interface (fiche section 7 et cahier des charges), 8 lots, 9 décisions du gérant, 10 à mesurer avant lot, 11 limites et trouvailles de l'audit, annexe. **Mise à jour du 23/12 :** décisions D1 à D14 du gérant, trois sections de nettoyage (sections 2.4 et 3.5, lots M7 et M8).

## 0. Résumé

1. **Le catalogue n'est pas une table, c'est un historique d'imports.** `products` reçoit un nouvel `id` à chaque période importée ; aucune identité d'article n'y est stable (`supabase/migrations/20260101000000_baseline_pre_existing_schema.sql:928`, `20260802144918_nexus_inventaire_v1_fix_identite_produit.sql:1-19`). Toute analyse du catalogue doit donc raisonner par **référence** (clé d'article) sur plusieurs imports, jamais par ligne.
2. **Trois familles de clés d'article coexistent et ne se parlent pas** : la clé de Dates courtes (`site|E|ean`, `site|L|libellé`), la clé de Contrôle catalogue (`gtin14:`, `code:`, `nom:`) et la clé de l'Inventaire (`inventaire_zone_produit.id`, avec `designation` et `code_barres` en copie souple). Le pont existe pour **un seul sens et une seule famille de codes** : un EAN valide de Dates courtes se convertit sans ambiguïté en `gtin14:` (section 1.3). Par le nom, aucun pont sûr n'existe : les deux normalisations diffèrent (accents).
3. **Presque tout ce qu'il faut existe déjà.** La résolution des rattachements (`dates_courtes_resolution`), l'identification d'un code contre `products` (`controle_catalogue_identifier`), le cycle de statuts des anomalies (`catalogue_anomalies` et ses événements), le cycle « vérifié puis réévalué à l'import suivant » (`tarif_anomalies_verifications`), la fraîcheur d'une observation (`age_jours`, `etat_age`), le marqueur « code lu absent du catalogue » (`dates_courtes_releves.provisoire`). **Aucune nouvelle table n'est nécessaire pour les lots M1 à M4, ni pour M7 et M8** (le réglage de fenêtre est une valeur de réglage de station, une colonne ou une ligne de réglage, jamais une table de données). Une table, ou une colonne, ne devient nécessaire que pour marquer un comptage complet (lot M5, décision D6).
4. **Un seul calcul des propositions de catégorie, côté serveur.** La règle déterministe existe déjà dans `controle_catalogue_identifier` (`20261222130000_controle_catalogue_identifier.sql`, bloc `fin`). L'étude propose de l'extraire en **une fonction de règle unique**, appelée à la fois par le scan (identifier) et par l'analyse du catalogue, pour qu'aucun second classement n'apparaisse. L'analyse n'est ni un déclencheur de base ni une tâche planifiée : elle est lancée par le premier manager ou gérant qui ouvre Contrôle catalogue après un import publié plus récent que la dernière analyse (section 6).
5. **Droits : une seule porte à arbitrer.** `gtin14(text)` est fermé à `authenticated` (`20261123100000_dates_courtes_gtin14.sql:140`). Une analyse en `SECURITY INVOKER` ne peut donc pas l'appeler sans que cette fonction pure soit rouverte (D4). **Décidé le 23/12 par le gérant, en connaissance de cause : voie A, `gtin14(text)` rouvert à `authenticated`, aucun autre droit.** **Aucun nouveau `SECURITY DEFINER` n'est proposé.** La voie B (élargir `controle_catalogue_identifier`) est écartée.
6. **Méthode** (section 3), **réorientée par les constats de la lecture seule du 22/12 de Guardian (sans chiffres, 11.1)** : le vrai besoin n'est pas de classer des « non classés » (ce sont des lignes techniques de caisse) mais de **normaliser les rayons écrits de plusieurs façons** et de **signaler les articles rangés dans un rayon étranger à leur marque ou classés différemment par les deux exports**. Six sources de signal, toutes déterministes et explicables, aucune par score de ressemblance, trois niveaux : **fiable**, **à confirmer**, **à vérifier** (nouveau : la règle « majorité de la marque » ne donne que celui-ci). Les accents mal encodés (UTF-8 lu comme Latin-1) sont détectés par une règle réversible et proposés en correction, jamais appliqués. Éprouvée sur un jeu fictif de 48 références (résultats en 3.4). Le modèle d'essai a tourné hors dépôt, sur du fictif ; il ne prouve pas la requête SQL.
7. **Un relevé de Dates courtes n'est jamais un inventaire** : il ne voit que les unités qui portent une date limite, par date, sans zone, sans réserve. Il fournit au mieux une **borne basse** de présence (section 4.3). Un comptage complet est un geste distinct, explicite, à décider (D6). Il ne produit qu'une **proposition** de résultat d'inventaire, qu'un manager certifie, en tenant compte des mouvements survenus depuis.
8. **Types d'inventaire** : seuls le quotidien et, plus tard, le tournant ont un support dans le code ; l'annuel n'existe pas. L'étude les distingue (4.4) et **ne construit ni n'engage le tournant et l'annuel**.
9. **Interface** (section 7) : Contrôle catalogue s'ouvre sur une synthèse qualité pour le manager et le gérant ; **l'employé qui scanne garde son écran actuel**. Les corrections sont dites « approuvées », « déclarées appliquées » (par le gérant) et « constatées » (dans l'import suivant, quand il permet de le lire), jamais « corrigées dans Decenium ».
10. **Découpage** (section 8) : M0 mesures et arbitrages, M1 analyse et règle unique, M2 synthèse à l'ouverture, M3 « constaté par import », M4 relevés de Dates courtes vers Contrôle catalogue, M5 marquage du comptage complet, M6 proposition de résultat d'inventaire quotidien. M5 et M6 attendent des décisions du gérant et ne passent pas avant le prochain inventaire. **Mis à jour le 23/12 :** M7 (stock négatif) et M8 (en stock sans vente, fiches inactives) s'ajoutent, voir le point 12.
11. **Décisions du gérant du 23/12 (07:04, relayées par Guardian).** D1 à D14 : les recommandations de la fiche sont **validées en bloc**. D4 (`gtin14(text)` rouvert à `authenticated`, voie A, fonction pure) est validée **en connaissance de cause** ; **aucun autre droit n'est ajouté**. Le tableau de la section 9 garde son historique et porte désormais « décidée le 23/12 ». D15 à D17 sont tranchées le même jour (serveur avec parité ; non ; le gérant seul déclare « appliqué »).
12. **Trois sections de nettoyage ajoutées au périmètre** (sections 2.4 et 3.5), calculées à chaque import, pour le gérant et les managers : **Stock négatif** (stock théorique négatif au dernier import de stock, par rayon) ; **En stock sans vente** (stock théorique positif et aucune vente sur la fenêtre, par défaut depuis le 1er janvier de l'année en cours, **réglage de station**) ; **Fiches inactives** (ni stock ni vente sur la même fenêtre : candidates à **désactiver** dans Decenium, **jamais à supprimer**, avec la mention « vérifier saisonnier ou en commande »). **Règle 12.4 :** le dépôt calcule déjà un stock négatif (`nexus-stock.js:86` et `:130`) et un « produit dormant » voisin (`nexus-conseiller.js:304`) ; aucun moteur ne calcule la fenêtre depuis le 1er janvier, ni les fiches inactives. La fiche dit lequel fait foi (2.4) ; le serveur calcule avec une **épreuve de parité sur `nexus-stock.js`** (D15). **Appariement stock-ventes :** désignation normalisée identique entre les deux exports du même site, règle du gérant ; ambigu, nouveau ou renommé : « rapprochement non établi ». Le stock nul est présent au relevé. **Écartée par le gérant :** la section des gencodes à reporter dans Decenium ; elle n'est pas créée.

## 1. Cartographie des données communes

### 1.1 Les tables, par module (fichier:ligne)

**Source commune : les imports Decenium.** NEXUS ne reçoit que des fichiers (jamais de connecteur) ; il n'écrit jamais dans Decenium.

| Table | Rôle | Colonnes utiles à l'étude | Fichier:ligne |
|---|---|---|---|
| `import_batches` | un import, du dépôt à la publication ; sert de version de données | `site`, `intention` (`ventes_catalogue`, `stock_theorique`, `panier_moyen`, `campagne`), `statut` (jusqu'à `published`, `superseded`), `fichier_hash`, `periode_debut`, `periode_fin`, `date_releve`, `publie_le` | `20260821222502_import_pipeline_fondations.sql:21` |
| `import_row_results` | verdict par ligne et valeurs lues | `batch_id`, `statut`, `cle_metier`, `valeurs` (json : catégorie, code-barres) | `20260821222502_import_pipeline_fondations.sql:79` |
| `import_product_aliases` | alias manuel de désignation | désignation brute vers canonique | `20260821222502_import_pipeline_fondations.sql:117` |
| `products` | ventes importées, **une ligne par article et par période** | `site`, `periode_debut`, `periode_fin`, `categorie` (NOT NULL), `article`, `code_barres`, plus prix, TVA, CA, marge (**non lus par cette étude**) | `20260101000000_baseline_pre_existing_schema.sql:928` |
| `stock_releves` | stock théorique importé | `site`, `releve_le`, `categorie`, `article`, `code_barres` (nullable : **colonne présente, mais l'import de stock n'y porte aucun gencode** d'après la lecture seule de Guardian, 11.1), `quantite_theorique`, `quantite_reelle` | `20260101000000_baseline_pre_existing_schema.sql:1010` |
| `import_publier_ventes` (fonction) | publie un import de ventes dans `products` | | `20260821222616_import_pipeline_publication_atomique.sql:21` |
| `import_remplacer_periodes` (fonction, `SECURITY DEFINER`) | remplace des périodes de `products` | insère dans `products` | `20261202120000_import_remplacer_periodes_manager.sql:13` et `:151` |

**Dates courtes** (migration `20261121120000_dates_courtes_lot1.sql` et suivantes). Toutes en ajout seul, annulation par colonnes dédiées.

| Table | Rôle | Colonnes utiles | Fichier:ligne |
|---|---|---|---|
| `dates_courtes_tournees` | une tournée de relevé | `id`, `site`, `etat` (`EN_COURS`, `TERMINEE_A_CERTIFIER`, `CERTIFIEE`, `CORRECTION_DEMANDEE`), `saisi_par`, `terminee_le` | `20261121120000_dates_courtes_lot1.sql:54` |
| `dates_courtes_releves` | un relevé : un article, une date limite, une quantité | `ean`, `libelle_vu`, `libelle_normalise`, `date_limite`, `quantite` (1 à 100000), `provisoire`, `cle_groupe`, `tournee_id`, `heure_geste`, `annule_le` | `:72` |
| `dates_courtes_corrections` | corrections de quantité d'un relevé (delta) | `delta`, `heure_geste` | `:103` |
| `dates_courtes_retraits` | unités retirées du rayon (`retire_physique`) | `ean`, `libelle_normalise`, `date_limite`, `quantite`, `trouve` | `:132` |
| `dates_courtes_demarques` | démarques comptabilisées sur un retrait | `retrait_id` | `:165` |
| `dates_courtes_correspondances` | rattachement « même produit que… » | `type_cle` (`libelle` ou `ean`), `cle_ancienne`, `cle_nouvelle`, `annule_le` ; une seule correspondance active par ancienne clé | `:187` et index `:201` |
| `dates_courtes_certifications` | certification d'une tournée par un manager | `tournee_id`, `certifiee_par`, `version_certifiee`, `realisateur_identique` | `:214` |

**Contrôle catalogue** (migration `20261222120000_controle_catalogue_base.sql`, lot CC-1).

| Table | Rôle | Colonnes utiles | Fichier:ligne |
|---|---|---|---|
| `catalogue_observations` | un fait de scan par produit et par tournée, **aucune quantité** | `site`, `tournee_id`, `cle_article` (`gtin14:`, `code:` ou `nom:`), `code_lu`, `designation`, `categorie_import`, `cas` (A à E), `vu_le` ; purge à 90 jours | `20261222120000_controle_catalogue_base.sql:64` et index `:78` |
| `catalogue_anomalies` | une anomalie par site, type (B, C, D, E) et clé | `cle_article`, `categorie_import`, `categorie_proposee` (B ou C seulement, différente de l'import), `motif` ; contrainte de type remplaçable pour les types suivants (commentaire `:81`) | `:82` et index `:98` |
| `catalogue_anomalie_evenements` | statuts, en ajout seul | `detecte`, `proposition_a_examiner`, `correction_approuvee`, `correction_declaree_appliquee` ; un statut une fois par anomalie | `:102` et index `:116` |

**Inventaire** (liste maîtresse, comptages, mouvements, stock localisé, snapshots).

| Table | Rôle | Colonnes utiles | Fichier:ligne |
|---|---|---|---|
| `inventaire_zone_produit` | liste maîtresse des articles suivis, identité stable | `id`, `designation` (unique par site), `code_barres` (copie souple, **pas de clé étrangère vers `products`**), `categorie_id`, `zone_id`, `actif` | `20260802144918_nexus_inventaire_v1_fix_identite_produit.sql:37` |
| `inventaire_comptages` | comptages d'un quart | `quart_id`, `produit_id` (= `inventaire_zone_produit.id`), `type_comptage` (`transmis`, `ouverture`, `intermediaire`, `cloture`, `recomptage_manager`), `quantite`, `source` (`manuel`, `auto`, `import`), `statut` (`brouillon`, `valide`, `annule`) | `:55` |
| `inventaire_mouvements` | mouvements d'un quart | `type_mouvement` (`reassort`, `livraison`, `casse`, `retrait`, `retour`, `transfert`, `autre`), `quantite`, `cree_le` | `:76` |
| `inventaire_stock_localise_releves` | quantité constatée par produit et par zone (piste, boutique) | `produit_id`, `zone_id`, `quantite_base`, `releve_le` ; écriture réservée au manager et au gérant | `20260830224649_inventaire_stock_localise_releves.sql:8` et politique `:29` |
| `inventaire_plans_comptage`, `inventaire_plan_items` | plan de comptage tournant | `raison_selection` (dont `quota_tournant`), `comptage_id` | `20260818020537_inventaire_2_0_plan_comptage_p0.sql:16` et `:28` |
| `inventaire_decenium_snapshots` et `_snapshot_lignes` | photographie du stock Decenium à un instant de référence | `snapshot_reference_at`, `designation_brute`, `code_barres_brut` (**ne pas supposer renseigné** : même constat sur l'export de stock), `quantite_stock` | `20260830110237_inventaire_decenium_snapshots_fondation.sql:32` et `20260830111849_inventaire_decenium_snapshot_lignes_etape2.sql:9` |
| `inventaire_ventes_import` | copie des ventes importées pour l'inventaire | `designation_brute`, `code_barres_brut`, `categorie_brute`, `quantite_vendue` | `20260802211402_creer_inventaire_ventes_import.sql:14` |
| `stock_rapprochement_articles` | lien manuel d'un produit **sans code-barres** vers un article de l'export de stock (gérant ou créateur autorisé) | `produit_id`, `article` | `20261219130000_stock_rapprochement_articles.sql:43` |
| `tarif_anomalies_verifications`, `tarif_anomalies_reevaluations` | cycle « anomalie, vérification, réévaluation à l'import suivant » (côté tarifs) | `import_batch_id`, `fichier_hash`, `empreinte` | `20261118120000_tarif_anomalies_verifications.sql:25` et `:57` |

**Constat de duplication.** Les faits « désignation, code-barres, catégorie » d'un même export Decenium vivent en **quatre endroits** : `products`, `stock_releves`, `inventaire_ventes_import` (`categorie_brute`) et `inventaire_decenium_snapshot_lignes`. L'étude ne propose d'en lire qu'un seul pour la qualité du catalogue : `products` pour les ventes, `stock_releves.categorie` pour le stock. Les deux copies de l'Inventaire ne servent pas de source de qualité. **Le rapprochement par code ne peut venir que des imports de ventes** : l'export de stock porte une désignation et un rayon, jamais de gencode (11.1). Le rapprochement entre stock et ventes ne peut donc pas passer par le code (voir 1.3 et la source S5).

### 1.2 Les clés d'article

| Clé | Forme | Où elle est construite | Fichier:ligne |
|---|---|---|---|
| Dates courtes, groupe | `site\|E\|<ean>\|<date>` ou `site\|L\|<libellé>\|<date>` | `dates_courtes_cle_groupe` | `20261121120000_dates_courtes_lot1.sql:47` |
| Dates courtes, article (sans date) | `site\|E\|<ean résolu>` ou `site\|L\|<libellé résolu>` ; l'article est la maille du « dernier relevé effectif qui l'emporte » | `dates_courtes_cle_article` | `:294` |
| Dates courtes, EAN | 8 ou 13 chiffres, clé mod-10 juste, sinon `null` (un UPC-A de 12 chiffres n'est pas accepté ici) | `dates_courtes_normaliser_ean` | `:27` |
| Dates courtes, libellé | minuscules, espaces repliés, **date de tête retirée**, accents conservés | `dates_courtes_normaliser_libelle` | `:42` |
| Dates courtes, rattachement | `ean` ou `libelle`, jusqu'à 20 maillons, rattachements annulés ignorés, boucles refusées par un déclencheur | `dates_courtes_resolution` ; `dates_courtes_avant_correspondance` | `:273` ; `:454` |
| Contrôle catalogue | `gtin14:<14 chiffres>`, sinon `code:<code lu>`, sinon `nom:<désignation>` (1 à 110 caractères) ; **la désignation y est normalisée sans accents** | `cleArticle`, `norm` (client) ; contrainte de forme | `nexus-controle-catalogue.js:18` et `:23-32` ; `20261222120000_controle_catalogue_base.sql:70` |
| Contrôle catalogue, identification | clé interne `libellé normalisé\|ean` pour regrouper les articles d'un code (une ligne par article, période la plus récente) | `controle_catalogue_identifier`, bloc `c` | `20261222130000_controle_catalogue_identifier.sql:21` |
| GTIN-14 | chiffres seuls, longueurs 8, 12, 13, 14, complétés à 14, clé mod-10 contrôlée, sinon `null` ; **ne réécrit jamais un code** ; fonction fermée à `authenticated` | `gtin14` | `20261123100000_dates_courtes_gtin14.sql:24` et `:140` |
| Désignation de stock et produits | espaces repliés, **casse conservée** | `produits_norm_nom` | `20261201100000_produits_s2.sql:136` |
| Import | retire espaces et **tous les zéros initiaux** | `normaliserCodeBarresImport` | `nexus-import-moteur.js:42` |
| Inventaire, ventes | retire aussi tous les zéros initiaux | `normaliserCodeBarresVentes` | `NEXUS-Inventaire-Manager-v1.html:1403` |
| Tarifs | `cb:<code brut>` sinon `lib:<nom en minuscules>` | `tarif_cle_reference` | `20261117020430_tarif_registres.sql` |
| Inventaire, identité | uuid de `inventaire_zone_produit`, désignation unique par site | table | `20260802144918_nexus_inventaire_v1_fix_identite_produit.sql:37` |

Côté client, Dates courtes lit une clé de ligne par `l.cle_article || l.ean || l.libelle` (`nexus-dates-courtes-donnees.js:25`).

### 1.3 Le pont entre les clés (ce qui existe, ce qui ne se fait pas)

- **Dates courtes vers Contrôle catalogue, par le code : possible et déterministe.** Un article de Dates courtes dont la clé est `site|E|<ean>` porte un EAN valide à 8 ou 13 chiffres ; `gtin14(ean)` le complète à 14 chiffres sans ambiguïté. La clé de Contrôle catalogue correspondante est `gtin14:` suivi de ce résultat. **Il faut d'abord résoudre les rattachements** (`dates_courtes_resolution`) : la clé d'article de Dates courtes les applique déjà, la clé `gtin14:` d'un scan ne les applique pas. Aucune table de correspondance n'est nécessaire : c'est une conversion pure, sans écriture.
- **Dates courtes vers Contrôle catalogue, par le nom : pas de pont sûr.** Un relevé sans EAN porte un libellé normalisé qui garde les accents et retire une date de tête ; la clé `nom:` retire les accents. Deux textes qui désignent le même produit peuvent donner deux clés, et deux produits distincts peuvent en donner une. L'étude **n'établit aucun rapprochement par le nom** (cohérent avec la décision du gérant sur #672 : aucun rapprochement par ressemblance). Ces relevés restent des observations « sans code ».
- **Contrôle catalogue vers Dates courtes, sens inverse : non.** Une clé `code:` (code qui n'est pas un GTIN valide) n'a pas d'équivalent dans Dates courtes.
- **Stock vers ventes : aucun pont par le code, un pont par la désignation exacte.** L'export de stock ne porte aucun gencode (constat de Guardian, 11.1) : on ne rapproche **jamais** par un code. **Règle retenue par le gérant (23/12) :** l'**égalité exacte de la désignation normalisée** (3.2) entre les deux exports **du même site** (stock et ventes, issus du même Decenium) désigne la **même fiche Decenium** ; elle est **autorisée pour relier le stock aux ventes**, et **interdite pour proposer un rayon** d'un article à partir d'un autre article (D2 inchangée). Une égalité qui n'est pas unique (plusieurs articles de même désignation normalisée d'un côté ou de l'autre) ou une désignation nouvelle au dernier stock ne rapproche rien : « rapprochement non établi » (3.5). Le lien manuel du gérant (`stock_rapprochement_articles`) **n'est plus le pont stock-ventes** ; il reste la source S3 des propositions de rayon (3.2).
- **Inventaire : aucun pont direct.** `inventaire_zone_produit.code_barres` est une copie souple ; la jointure par `gtin14(code_barres)` est possible là où le code est valide, impossible là où il est nul. Pour un produit sans code, le lien manuel du gérant (`stock_rapprochement_articles`) existe et doit rester la seule voie : il est réservé aux produits sans code et confirmé par le gérant ou le créateur autorisé.

### 1.4 Droits et fonctions existants à connaître

| Fonction | Droit | Écrit ? | Fichier:ligne |
|---|---|---|---|
| `catalogue_droit(site, niveau)` | `signaler` : manager, gérant, créateur autorisé, ou renfort du jour ; `bureau` : manager, gérant, créateur autorisé ; `gerant` : gérant et créateur autorisé. `SECURITY INVOKER` | non | `20261222120000_controle_catalogue_base.sql:34` |
| `controle_catalogue_signaler` | signaler, `INVOKER` | observations et anomalies | `:217` |
| `controle_catalogue_changer_statut` | bureau ; **approuvée et déclarée appliquée : gérant seul** | événements | `:294` |
| `controle_catalogue_lister` | bureau | non | `:327` |
| `controle_catalogue_tournee` | signaler | non | `:375` |
| `controle_catalogue_identifier` | signaler, **le seul `SECURITY DEFINER` du lot** (lecture seule de `products`, limite 50, site vérifié avant toute lecture) | non | `20261222130000_controle_catalogue_identifier.sql:21` |
| `dates_courtes_quantites_courantes` | lecture de Dates courtes (renfort, manager, gérant, créateur ; caissier si accès ouvert), `SECURITY DEFINER` **existant** | non | `20261121120000_dates_courtes_lot1.sql:710` |
| `dates_courtes_courant_station` | quantité courante par article et date : le dernier relevé effectif l'emporte ; retraits postérieurs déduits ; `age_jours` ; `etat_age` : courante (7 jours ou moins), à vérifier (14 jours ou moins), à recontrôler | non | `:647` |
| `dates_courtes_est_provisoire` | un EAN lu absent du catalogue importé : marque `provisoire` sur le relevé | non | `:743` |
| `dates_courtes_poser_correspondance` | manager, gérant, créateur autorisé | rattachements | `:1123` |

## 2. Mutualisation avec l'existant

### 2.1 Ce qu'on réutilise tel quel

| Besoin | Ce qui existe | Réserve |
|---|---|---|
| Identifier une référence contre le catalogue de la station | `controle_catalogue_identifier` | limite de 50 lignes, conçue pour un code ou une désignation saisie, pas pour balayer un catalogue |
| Résoudre « même produit que… » | `dates_courtes_resolution` (lue, jamais copiée ni écrite) | le rattachement est posé par le geste existant de Dates courtes, jamais par un contrôle automatique |
| Cycle de vie d'un signalement | `catalogue_anomalies` et événements, statuts du gérant | types B, C, D, E ; d'autres types demandent de remplacer la contrainte nommée |
| Vérifier une correction à l'import suivant | modèle de `tarif_anomalies_verifications` (empreinte du fichier, `import_batch_id`) ; lecture de `import_batches` et `products` | la catégorie lue est celle **de l'import**, après la règle « Non classé » et la règle `CBD` de `nexus-import-moteur.js` |
| Fraîcheur d'une observation de Dates courtes | `age_jours` et `etat_age` de `dates_courtes_courant_station` | seuils 7 et 14 jours écrits dans la fonction ; ne pas en créer d'autres |
| Code lu absent du catalogue | `dates_courtes_releves.provisoire` | signal existant, gratuit : c'est le cas D vu par la tournée, sans nouveau scan |
| Quantité de Dates courtes sans double comptage entre tournées | `dates_courtes_quantites_courantes` | jamais la table brute `dates_courtes_releves` |
| Exclusions hors rayon | `estProduitNonRayon`, `ARTICLES_CAISSE_HORS_CATALOGUE`, `produits_nature_reference` | à appliquer avant tout calcul de taux |
| Instant de référence d'une photo Decenium | `snapshot_reference_at` des snapshots d'inventaire | sert de repère temporel pour comparer un comptage à Decenium (4.3) |
| Lien manuel produit vers article de stock | `stock_rapprochement_articles` | produits sans code seulement ; **source S3 des propositions de rayon, pas le pont stock-ventes** (1.3) |

### 2.2 Ce qui manque vraiment

1. **Une règle de proposition appelable en lot.** Aujourd'hui elle ne sert qu'au scan d'un code (`identifier`). Il faut l'extraire en une fonction unique appelée par le scan et par l'analyse (section 6).
2. **Une analyse du catalogue entier** : non classés, discordances, doublons, codes partagés, codes manquants ou atypiques, par site. Rien n'existe pour balayer un import.
3. **Une synthèse chiffrée à l'ouverture** de Contrôle catalogue (taux, comptes, états des corrections).
4. **Le marquage d'un comptage complet** (4.2) : aucune table n'a une ligne « toute la référence, réserve comprise » côté Dates courtes.
5. **Des types d'anomalie** pour doublon de désignation, code manquant, code atypique, discordance, hors B à E (lot 2 et 3 du Contrôle catalogue).

### 2.3 Ce qu'on refuse de créer

- Aucune table de correspondance de clés (le pont est une conversion pure).
- Aucun second moteur de classement : une seule fonction de règle, côté serveur.
- Aucune copie des quantités de Dates courtes dans Contrôle catalogue (`catalogue_observations` n'a **aucune colonne de quantité** et ne doit pas en recevoir) ni dans l'Inventaire.
- Aucune écriture dans `dates_courtes_*` par Contrôle catalogue ou par l'Inventaire (cela rouvrirait une certification de tournée).
- Aucun branchement de la qualité du catalogue sur `nexus_risk_signals` (vocabulaire et statuts différents : un signal de catalogue n'est pas un risque).

### 2.4 Stock négatif, stock sans vente, fiches inactives : ce que le dépôt calcule déjà (règle 12.4)

Recherche faite **avant** d'écrire les trois sections. **Termes cherchés** dans les `.js`, `.html` et `.sql` hors épreuves : `stock_theorique`, `quantite_theorique`, `dormant`, `sans vente`, `jamais vendu`, `stock négatif` et `negatif`, `< 0`. **Fichiers lus** : les moteurs `nexus-stock.js`, `nexus-stock-moteur.js`, `nexus-conseiller.js`, `nexus-produits-vues.js`, `nexus-produits-mesure.js`, `nexus-achats-moteur.js`, `nexus-periodes.js`, `nexus-optima-controle-stock.js`, `nexus-cockpit-stock-v3.js`, `nexus-radar-stock-v3.js`, la page `NEXUS-Produits-v1.html`, et les vues de stock `nexus_stock_etat_v2` et `_v3` (`20260831102954_nexus_stock_etat_v3_transferts_localises.sql`).

| Besoin | Ce qui existe | Fichier et ligne | Verdict |
|---|---|---|---|
| **Stock négatif** | Le moteur d'analyse de stock marque un article « impossible » quand le stock théorique du dernier relevé est négatif, avec une explication des causes probables (décalage normal pour la presse et les cartes, sinon erreur de saisie ou facture oubliée). Il exclut d'abord les articles « hors rayon » (`estProduitNonRayon`). Sa propre note dit que cette règle est reprise du Scanner Stock et « jamais recalculée différemment ailleurs ». | `nexus-stock.js:25` (exclusion hors rayon), `:34-46` (causes probables), `:86` et `:130` (état « impossible » sur `quantite_theorique < 0`) ; exposé par `NexusStock.calculerAnalyseStock` (`nexus-stock-moteur.js:154`) | **`nexus-stock.js` fait foi** pour le critère (théorique < 0 au dernier relevé, articles hors rayon exclus) et pour la phrase des causes. |
| Stock nul ou négatif, vu de Produits | La vue « Mes stocks » sépare les articles à stock `<= 0` (« nuls »). C'est **zéro ou négatif**, une autre question. | `nexus-produits-vues.js:118` | Ne fait pas foi pour le négatif : à ne pas recompter. |
| **En stock sans vente** | Le statut « Produit dormant » : relevé de stock récent (moins de 30 jours) avec une quantité positive **et** au moins 2 périodes complètes sans vente. Règle unique du Conseiller, constantes exportées. | `nexus-conseiller.js:205-207` (durées), `:296` (relevé récent), `:304-306` (statut) ; `periodesSansVente` : `NEXUS-Produits-v1.html:815` ; reprise par Produits : `:925-929` | **Voisin, pas identique** : fenêtre en périodes complètes, pas depuis le 1er janvier ; exige un relevé de moins de 30 jours. Fait foi pour « dormant » ; **ne couvre pas** la fenêtre du gérant. |
| Stock sans vente, côté Achats | Une valeur de stock « dont sans vente sur la période » quand `ventes_fenetre` est nulle : un **montant**, par fenêtre d'Achats. | `nexus-achats-moteur.js:1007` et `:1056` ; libellé `:1020` ; fenêtre : `nexus-achats-moteur.js:944-945` | Autre fenêtre, autre unité (euros). Ne fait pas foi ici. |
| **Fiches inactives** | **Rien.** Aucun moteur ne cherche l'absence simultanée de stock et de vente. | recherche ci-dessus, sans résultat | À créer, une seule fois. |
| Optima | `nexus-optima-controle-stock.js` ne calcule rien : il affiche le nombre et la liste que lui rend `NexusStock.aControlerAvantReassort` (articles dont le stock de référence est théorique). Aucun négatif, aucun dormant. | `nexus-optima-controle-stock.js:2` ; `nexus-stock-moteur.js:136-152` | Aucun moteur à reprendre. |
| Cockpit | `nexus-cockpit-stock-v3.js` compte le stock théorique seul, les réels et les écarts comparables. Aucun négatif, aucun dormant. | `nexus-cockpit-stock-v3.js:68-70` | Aucun moteur à reprendre. |

**Conclusion (règle 12.4).** (1) Le **stock négatif** a déjà une voix : `nexus-stock.js`. La section la **reprend**, critère et phrase ; elle ne la réécrit pas. (2) « En stock sans vente » a **deux voisines** (Conseiller, Achats) qui ne répondent pas à la question du gérant (fenêtre depuis le 1er janvier, par rayon). La section est nouvelle, mais elle **reprend du Conseiller** la condition du côté du stock (relevé récent, quantité positive, hors rayon) et **ne s'appelle jamais « dormant »**. Les deux comptes ne sont pas censés être égaux et l'écran le dit (3.5). (3) « Fiches inactives » n'existe nulle part. (4) **Une seule fonction de règle** pour les trois sections, côté serveur (6.1) ; comme le critère du négatif vit déjà dans un moteur de page, l'**épreuve de parité** du lot M7 rejoue le jeu fictif de 3.4 dans le moteur JavaScript et dans la fonction, et les deux doivent rendre les mêmes références (D15, **tranchée le 23/12 : serveur avec épreuve de parité sur `nexus-stock.js`**).

## 3. Méthode de proposition de catégorie

### 3.1 Principes

- **Une proposition n'existe que si elle repose sur un fait.** Sans source assez fiable, **aucune catégorie n'est inventée** ; l'écran dit « aucune proposition » et pourquoi.
- **Chaque proposition s'explique** : la source, le nombre d'imports qui la soutiennent, la date du plus récent.
- **Jamais par ressemblance de nom.** Aucun score de similarité (ni distance d'édition, ni préfixe commun). **Deux emplois de l'égalité exacte de désignation normalisée, à ne pas confondre.** (1) **Autorisé :** entre les deux exports du **même site** (stock et ventes), elle désigne la même fiche Decenium et sert à **relier** le stock aux ventes (1.3, 3.5) ; ce n'est pas une ressemblance, c'est une égalité, et il n'y a qu'un Decenium. (2) **Interdit :** elle ne sert **jamais à proposer un rayon** d'un article à partir d'un autre article (source S4, désactivée par défaut, D2 inchangée). Le **signal « marque »** (S6) n'est pas un rapprochement : il compare des rayons, jamais des articles entre eux, et ne dépasse jamais « à vérifier » (D13).
- **Trois niveaux, jamais mélangés dans un total** : **fiable** (un fait vérifié, ou un lien posé par une personne), **à confirmer** (un fait réel mais insuffisant à lui seul), **à vérifier** (une incohérence probable, dont la règle donne beaucoup de faux positifs : elle ne propose rien à appliquer, elle désigne où regarder).
- **Le besoin réel (lecture seule du 22/12, sans chiffres) :** « Non classé » ne concerne que des **lignes techniques de caisse** ; l'analyse les compte à part et ne les présente jamais comme un défaut de rayon. Le travail porte sur les rayons **écrits de plusieurs façons** et sur les articles **rangés dans un rayon étranger à leur marque**.
- **La catégorie de départ est celle de l'import publié**, c'est-à-dire après `Non classé` (ligne sans catégorie) et `CBD` (nom contenant « cbd »). L'analyse ne propose jamais de contredire la règle `CBD`.
- **Aucune écriture dans Decenium** ; la proposition est un texte soumis à un manager, approuvé par le gérant, puis déclaré appliqué par le gérant s'il l'a fait dans Decenium.

### 3.2 Les sources, par ordre de fiabilité

| Ordre | Source | Condition | Niveau |
|---|---|---|---|
| S1 | **Même code**, un seul autre classement réel dans la fenêtre des imports | la référence est « Non classé » dans l'import le plus récent ; une seule catégorie réelle vue sur K imports ; vue sur au moins N imports | **Fiable** si N atteint, **à confirmer** sinon |
| S2 | **Rattachement humain** (`dates_courtes_correspondances`) | le code est un code secondaire rattaché à un article principal qui porte une catégorie réelle dans l'import le plus récent | **Fiable** (un manager ou le gérant a posé le lien) |
| S3 | **Lien manuel de stock** (`stock_rapprochement_articles`) | l'article de stock lié par le gérant porte une catégorie réelle dans le dernier export de stock. **Aucun état « par le code »** : l'export de stock ne porte aucun gencode (corrigé le 22/12). **S3 reste une source pour les propositions de rayon ; elle n'est plus le pont stock-ventes** (c'est la désignation exacte, 1.3). Jamais pour un lien ambigu ou absent | **À confirmer** |
| S4 | **Même désignation exacte**, plusieurs autres codes d'accord | au moins deux autres codes de même désignation normalisée, tous classés dans la même catégorie réelle. **Constat du 22/12 : aucun gencode n'est porté par deux articles distincts dans une même période de ventes** ; le risque qu'un code partagé fausse S4 est donc écarté pour les périodes lues, mais S4 reste désactivée pour l'autre raison (D2) | **À confirmer** ; **désactivée par défaut** (D2) |
| S5 | **Les deux exports classent différemment le même article** (ventes et stock) | l'article de stock est apparié à l'article de ventes **par l'égalité exacte de désignation normalisée** (ci-dessous), jamais par un code ni par ressemblance, et **seulement si l'appariement est unique et établi** (3.5) ; (a) l'article est « Non classé » en ventes et classé en stock : le rayon du stock est proposé ; (b) les deux sont réels et différents : **discordance entre exports** | (a) **À confirmer** ; (b) **signal fiable** (un fait : les deux exports ne concordent pas), **sans proposition** : l'écran montre les deux rayons, il ne choisit pas |
| S6 | **Rayon étranger à sa marque** (premier mot du libellé) | la marque a au moins 4 articles à l'import le plus récent, un rayon en porte au moins 75 %, et l'article est dans un autre rayon. Un premier mot générique ou une marque qui couvre plusieurs rayons donnent beaucoup de faux positifs : **la règle ne peut donner que « à vérifier », jamais « fiable »** | **À vérifier** ; propose seulement le rayon dominant à regarder, jamais une catégorie à appliquer ; désactivable par réglage (D13) |

**Normalisation, définie une seule fois (règle 12.4).** Une seule fonction de texte normalisé sert à la désignation et au rayon : **minuscules, accents retirés, ponctuation repliée en espace, espaces repliés et de bord retirés**. Elle **reprend** `norm` de `nexus-controle-catalogue.js:18` (minuscules, accents, espaces) et **ajoute** le repli de la ponctuation, que `norm` ne fait pas : « Café (250g) » et « Café 250g » doivent être égaux. **Pour le rayon seulement**, une étape de plus : un `s` final retiré si le mot a au moins 4 lettres (pluriel simple). Cette étape **ne s'applique pas** aux désignations : « Pile » et « Piles » sont deux articles. La clé de rayon est donc la clé de désignation plus l'étape du pluriel ; ce n'est pas une seconde normalisation. Les normalisations existantes (`produits_norm_nom` garde la casse, la clé `nom:` ne replie pas la ponctuation, 1.2) **ne sont pas modifiées par cette étude** ; leur alignement sur la fonction unique est à statuer en M1 (11.1).

Aucun autre signal n'est utilisé : ni les prix, ni la ressemblance, ni un vote à la majorité **entre deux catégories réelles d'un même code** (deux catégories réelles différentes pour un code : **aucune proposition**, c'est une discordance à examiner). La seule « majorité » admise est celle du signal S6, plafonné à « à vérifier », et celle de la forme d'écriture d'un rayon (3.3), plafonnée à « à confirmer ».

**Réglages** (réglages de station, pas des constantes d'entreprise, règle 10 du gérant) : N, le nombre d'imports concordants pour « fiable » ; K, la fenêtre des imports lus ; l'activation de S3 et S4. Les valeurs du jeu d'essai (N = 2, K = 6, marque : au moins 4 articles et 75 %) sont des valeurs d'essai, à arbitrer (D1, D13).

### 3.3 Détection des autres cas (sans proposition de catégorie)

| Cas | Définition lue dans les imports | Proposition |
|---|---|---|
| Classements discordants (type B) | un même code porte deux catégories réelles différentes dans la fenêtre | aucune |
| Code partagé (type E) | plusieurs articles distincts (désignation normalisée) pour un même GTIN-14 **dans la même période** ; les périodes qui se recouvrent et un libellé renommé d'une période à l'autre ne comptent pas | aucune |
| Doublon possible | même désignation normalisée sous plusieurs codes valides dans la même période ; peut être légitime (conditionnements) : gravité basse, à examiner | aucune |
| Code manquant | ligne sans code-barres dans l'import | aucune |
| Code atypique (G) | code présent qui n'est pas un GTIN valide (clé fausse, 9 à 11 chiffres, lettres) ; **le code n'est jamais réécrit**, les zéros initiaux sont préservés | aucune |
| Non classé sans source | aucune des sources ne s'applique (le plus souvent une ligne technique de caisse) | aucune, dite en toutes lettres, comptée à part du taux de rayons |
| **Rayon écrit de plusieurs façons** | des libellés de rayon qui ne diffèrent que par la casse, les espaces (doubles ou de bord), un accent absent ou mal encodé, un pluriel simple (clé de rayon : la normalisation unique de 3.2 plus le pluriel simple) | **forme à retenir** : l'écriture la plus fréquente parmi les articles ; **à confirmer** ; en cas d'égalité, aucune forme proposée |
| **Faute de frappe dans un rayon** | un libellé de rayon proche d'un autre sans l'être selon la clé ci-dessus | **non détecté par la méthode** (il faudrait une mesure de ressemblance, refusée) : la liste alphabétique des rayons du site avec leurs effectifs la rend visible à l'œil ; dit en toutes lettres (11.1) |
| **Article hors du rayon de sa marque** | source S6 | **à vérifier**, rayon dominant désigné |
| **Rayons discordants entre les deux exports** | source S5 (b) | aucune, les deux rayons montrés ; **signal fiable** |
| **Accent mal encodé** | une désignation ou un rayon qui contient un « Ã » suivi d'un caractère de contrôle ou de ponctuation étendue (UTF-8 lu comme Latin-1) | **texte corrigé proposé**, jamais appliqué ; voir la règle ci-dessous |

**Règle déterministe des accents mal encodés.** Un texte est « suspect » s'il contient un « Ã » immédiatement suivi d'un caractère de U+0080 à U+00BF. On le réinterprète : ses caractères sont relus comme des octets Latin-1, puis décodés en UTF-8. **La correction n'est retenue que si** (1) le décodage est valide (aucun caractère de remplacement), et (2) elle est **réversible** : ré-encoder le texte corrigé en UTF-8 et le relire en Latin-1 redonne exactement le texte d'origine. Sinon, **aucune correction n'est proposée** (un « Ã » légitime, par exemple une préposition en majuscule, n'est pas touché). Prudence : la correction est un **texte proposé au gérant**, dit « à confirmer » ; **jamais écrite** dans NEXUS ni dans Decenium ; la détection seule (« ce libellé semble mal encodé ») est un signal fiable. **Limite assumée** : seul le cas Latin-1 est couvert ; la variante où l'octet est lu par la table Windows-1252 (guillemets, certaines majuscules accentuées) n'est pas traitée et n'est pas établie (11.1).

### 3.4 Épreuve sur un jeu fictif

**Le jeu.** 48 références fictives (19 d'origine pour les sources S1 à S4, 29 ajoutées le 22/12 pour les rayons, la marque, les deux exports et les accents), désignations génériques, quatre imports (2025-S1, 2026-S1, 2026-S2, 2026-S3 ; le plus récent est 2026-S3), codes EAN-13 fictifs à clé juste, un code à clé fausse, un article sans code, un rattachement fictif d'un code secondaire vers un article principal. Réglages d'essai : N = 2, K = 6, S4 active pour l'essai, signal « marque » à 4 articles et 75 %. Un export de stock fictif de trois articles (sans aucun code) sert à S5, apparié par égalité exacte de désignation normalisée (3.2), comme le veut la règle du 23/12. Le modèle de la méthode a été exécuté **hors dépôt**, en JavaScript jetable, sur ce jeu seulement ; il n'est pas livré et il ne tient pas lieu d'épreuve de la future fonction SQL.

| Référence fictive | Situation dans le jeu | Résultat attendu et obtenu |
|---|---|---|
| Jus Alpha | classé « Boissons » dans 2 imports, « Non classé » dans le dernier | **C, proposition « Boissons », fiable** (S1, 2 imports) |
| Pâtes Bêta | classé « Épicerie » dans 1 import, « Non classé » dans le dernier | C, proposition « Épicerie », **à confirmer** (S1, 1 import) |
| Objet Gamma | « Non classé » dans tous les imports, aucune autre source | C, **aucune proposition** : « aucune source fiable » |
| Soda Delta | « Boissons » puis « Confiserie » | B, **aucune proposition** : classements discordants |
| Bonbon Epsilon sachet | classé « Confiserie » ; son code secondaire est rattaché | OK |
| Bonbon Epsilon sachet lot | « Non classé », code rattaché à l'article ci-dessus | C, proposition « Confiserie », **fiable** (S2, lien posé par une personne) |
| Savon Zêta, 3 codes | deux classés « Hygiène », un « Non classé », même désignation | le troisième : C, proposition « Hygiène », **à confirmer** (S4, deux codes d'accord) ; les trois : doublon possible |
| Gel Êta, 3 codes | « Hygiène », « Presse », « Non classé », même désignation | le non classé : C, **aucune proposition** (classements différents) ; les trois : doublon possible |
| Café Thêta et Café Iota | deux articles pour un même code dans la même période | E, **aucune proposition** |
| Article Kappa | « Non classé », sans code | code manquant, **aucune proposition** |
| Article Lambda | classé, code à clé fausse | G, code atypique, **aucune proposition** |
| Eau Mu | classée « Boissons » partout | OK, aucun signalement |
| Riz Nu, 2 codes | même désignation, deux codes valides, même classement | doublon possible, **aucune proposition** |
| Revue Xi | « Presse » dans 1 import ancien, « Non classé » dans le dernier | C, proposition « Presse », **à confirmer** (S1, 1 import) |

**Cas ajoutés le 22/12 (jeu fictif étendu, résultats recalculés par l'essai jetable)**

| Référence ou rayon fictif | Situation dans le jeu | Résultat attendu et obtenu |
|---|---|---|
| Rayons « Boissons », « boissons », « Boisson » (plusieurs articles) | trois écritures d'un même rayon (casse, pluriel) | **rayon écrit de plusieurs façons**, forme proposée « Boissons » (la plus fréquente), **à confirmer** |
| Rayons « Épicerie » et « Epicerie » | accent absent | **rayon écrit de plusieurs façons**, forme proposée « Épicerie », **à confirmer** |
| Rayon « Boisons » (un article) | faute de frappe | **non détecté** par la méthode, visible dans la liste alphabétique des rayons ; dit en toutes lettres |
| Marque Zorbo, 5 articles, 4 « Hygiène » et 1 « Boissons » | un article hors du rayon de sa marque | **à vérifier**, rayon « Hygiène » désigné, **jamais fiable** |
| Marque Nova, 5 articles, 4 « Presse » et 1 « Épicerie » (un stylo, rangé légitimement) | faux positif **assumé** | **à vérifier** ; montre pourquoi la règle ne peut pas dépasser ce niveau |
| Marque Lumo, 4 articles, 2 « Épicerie » et 2 « Boissons » | une marque sur deux rayons | **aucun signal** (aucun rayon à 75 %) |
| Premier mot « Pack », 3 articles dans 3 rayons | premier mot générique | **aucun signal** (moins de 4 articles) |
| Biscuit Pi | ventes « Confiserie », stock « Épicerie » | **rayons discordants entre les deux exports**, les deux montrés, **signal fiable**, aucune proposition |
| Bonbon Rho vrac | « Non classé » en ventes, « Confiserie » en stock | proposition « Confiserie », source S5, **à confirmer** |
| Eau Mu | « Boissons » dans les deux exports | aucun signalement |
| Crème Dessert 100 g (accent « è » lu comme deux caractères) | désignation mal encodée, réversible | **accent mal encodé**, texte corrigé « Crème Dessert 100 g » proposé, **à confirmer**, jamais appliqué |
| Café Moulu 250 g (accent « é » mal encodé) | idem | **accent mal encodé**, texte corrigé « Café Moulu 250 g » proposé |
| Marque Ã part 1 kg | un « Ã » légitime suivi d'une espace | **aucune correction** (le « Ã » n'est pas suivi d'un caractère de U+0080 à U+00BF : le texte n'est pas suspect) : il n'est pas touché |

Totaux du jeu d'origine (S1 à S4, inchangés) : 19 références analysées, 7 non classées, 2 propositions fiables, 3 à confirmer, 2 non classées sans aucune proposition. **Totaux du jeu étendu : 48 références, 8 non classées** (une de plus : Bonbon Rho vrac), **2 propositions fiables, 4 à confirmer** (dont 1 par S5), **2 sans aucune proposition** ; en plus, 2 formes de rayon à confirmer, 2 signaux « à vérifier », 1 signal fiable de discordance entre exports, 2 accents mal encodés à corriger (à confirmer), 1 faute de frappe non détectée.

**Cas ajoutés le 23/12 pour les trois sections de nettoyage (3.5).** Jeu fictif distinct : 10 articles fictifs, un export de stock au 1er décembre, quatre imports de ventes (le second semestre de l'an passé, puis trois périodes de l'année en cours qui se suivent sans trou), fenêtre par défaut depuis le 1er janvier de l'année en cours. Essai jetable hors dépôt (`essai3.js`), non livré.

| Article fictif | Situation | Résultat attendu et obtenu |
|---|---|---|
| Neg Êta (Boissons), Neg Thêta (Presse) | stock théorique négatif ; l'un a une vente dans la fenêtre, l'autre aucune | **Stock négatif**, les deux, rangés par rayon ; la presse porte la phrase du décalage normal |
| Ligne technique caisse | stock négatif, mais article hors rayon | **exclue** (règle de `nexus-stock.js`), comptée à part |
| Dormant Bêta | stock positif, vendu seulement l'an passé | **En stock sans vente** |
| Dormant Gamma | stock positif, jamais vendu | **En stock sans vente** |
| Vif Alpha | stock positif, une vente dans la fenêtre | aucune section |
| Zéro Iota | stock nul, une vente dans la fenêtre | aucune section (vendu : ce n'est pas une fiche inactive) |
| Inactif Delta | stock nul, vendu seulement l'an passé | **Fiche inactive**, mention « vérifier saisonnier ou en commande » |
| Saisonnier Epsilon | stock nul, vendu seulement au second semestre de l'an passé | **Fiche inactive** : le cas saisonnier que la mention vise, rien ne le distingue par le calcul |
| Inactif Zêta | **absent du relevé de stock** (le relevé liste les fiches à stock nul : une fiche absente n'est pas une fiche en stock), jamais vendue | **aucune section** ; comptée « hors relevé de stock » |
| Même jeu, import de la deuxième période retiré | les imports de ventes ont un trou dans la fenêtre | **Stock négatif** inchangé (il ne lit pas les ventes) ; les deux autres sections disent **« Non disponible : imports de ventes qui ne couvrent pas la fenêtre »** et ne comptent rien |

Totaux de ce jeu (recalculés le 23/12 : le stock nul est présent au relevé) : 2 en stock négatif, 2 en stock sans vente, **2 fiches inactives**, 1 article exclu hors rayon, 1 absent du relevé de stock et classé dans aucune section ; avec le trou, 2 en stock négatif et deux sections « Non disponible ». Les trois sections sont **exclusives** pour un même article (le signe du stock les sépare : négatif, positif, nul ; un article absent du relevé n'est dans aucune section).

**Cas ajoutés le 23/12 pour l'appariement stock et ventes par désignation (3.5).** Essai jetable hors dépôt (`essai4.js`), non livré : 14 lignes de stock fictives, des ventes de la fenêtre et d'avant, un stock précédent.

| Ligne de stock fictive | Situation | Résultat attendu et obtenu |
|---|---|---|
| « JUS THETA 1 L » face à « Jus Théta 1 L » en ventes | casse et accent | **apparié**, vendu dans la fenêtre |
| « Café Iota 250g » face à « Café Iota (250g) » | ponctuation | **apparié** |
| « Eau Kappa 1.5 L » face à « Eau Kappa 1,5 L » | point ou virgule | **apparié** |
| « Biscuit Lambda Choco 200 g » face à « Biscuit Lambda 200 g » en ventes | **article renommé** entre les deux exports | **rapprochement non établi** (désignation nouvelle au dernier stock) ; la désignation de ventes reste « sans fiche de stock de même désignation » |
| « Savon Mu » (stock) face à deux articles « Savon Mu » en ventes | deux articles de même désignation normalisée | **ambigu = rapprochement non établi** |
| Deux lignes « Soda Xi » en stock | deux lignes de stock de même désignation | **ambigu = rapprochement non établi**, les deux |
| « Article Tau neuf » | désignation absente du stock précédent | **rapprochement non établi** (fiche neuve ou renommée) |
| « Dormant Bêta », stock positif, vendu avant la fenêtre | désignation stable, vente ancienne | **apparié**, **en stock sans vente** |
| « Pâtes Sigma », stock nul, vendue avant la fenêtre | idem, stock nul | **apparié**, **fiche inactive** |
| « Article Phi », stock positif, jamais vendu sous cette désignation, présent au stock précédent | désignation stable | **en stock sans vente**, avec la mention « jamais vendue sous cette désignation » |
| « Article Upsilon », stock nul, même situation | idem | **fiche inactive**, même mention |
| Deux ventes de désignation identique, codes différents, l'une « Non classé » | l'égalité de désignation entre **deux articles de ventes** | **aucune proposition de rayon** (S4 désactivée, D2) : l'égalité sert à relier les exports, jamais à classer un article |

Totaux : 14 lignes de stock, **5 appariées et vendues**, **2 en stock sans vente** (dont 1 « jamais vendue sous cette désignation »), **2 fiches inactives**, **5 en rapprochement non établi** (1 renommé, 1 neuf, 3 ambiguës). Une désignation de ventes de la fenêtre sans fiche de stock de même désignation (le renommé) fait afficher l'avertissement de 3.5.

**Critères de fiabilité vérifiés par le jeu.** (1) Une seule catégorie réelle vue : proposition ; deux : jamais. (2) Fiable seulement avec N imports concordants ou un lien humain. (3) Aucune proposition sans source. (4) Une désignation commune seule ne propose rien tant que S4 est inactive. (5) Un code partagé ou atypique n'est jamais rapproché. (6) Le signal « marque » ne dépasse jamais « à vérifier », même quand il a raison. (7) Une discordance entre exports ne choisit jamais un rayon. (8) Une correction d'accent n'est proposée que si elle est réversible, et jamais appliquée. (9) Aucune section « sans vente » ou « inactive » n'est comptée quand les imports de ventes ne couvrent pas la fenêtre. (10) Un article n'est jamais dans deux sections à la fois. (11) Un article hors rayon n'entre dans aucune section. (12) Une désignation ambiguë ou nouvelle ne rapproche jamais. (13) L'égalité de désignation relie deux exports, elle ne propose jamais un rayon d'un article à partir d'un autre.

**Ce que ce jeu ne prouve pas.** Il ne mesure ni le taux de non-classés ni la part de propositions fiables du vrai catalogue (section 10). Il ne teste pas la performance, ni les périodes qui se recouvrent dans `products` (script de réparation `supabase/repairs/20261112_nettoyage_doublons_products.sql`). Il ne prouve pas que la requête SQL future donnera le même résultat : c'est le rôle de l'**épreuve de parité** du lot M1 (critères de recette, section 8), qui rejouera ce jeu dans la base de Test, avec des mutants (règle 12.10).

### 3.5 Trois sections de nettoyage : stock négatif, en stock sans vente, fiches inactives

**Demande du gérant (23/12).** Que NEXUS fasse le travail de la liste de nettoyage du catalogue : trois sections, **calculées à chaque import**, pour le gérant et les managers. **Écartée par le gérant :** la section des gencodes à reporter dans Decenium ; elle n'est pas créée et aucun lot n'y pourvoit.

**Ce que chaque section lit** (aucune écriture, aucun prix, aucun montant, filtré par site) :

| Section | Définition | Lit | Fenêtre |
|---|---|---|---|
| **Stock négatif** | stock théorique **strictement négatif** au dernier import de stock, par rayon, articles hors rayon exclus | `stock_releves` (`quantite_theorique`, `categorie`, `article`, dernier `releve_le`) | aucune : le dernier import de stock |
| **En stock sans vente** | stock théorique **strictement positif** au dernier import de stock, **et** aucune vente (CA strictement positif) dans aucun import de ventes de la fenêtre | `stock_releves` ; `products` (présence d'une vente : `article`, `code_barres`, `periode_*`, et le **test** « le CA est strictement positif », jamais sorti) | **réglage de station**, défaut : du 1er janvier de l'année en cours au dernier import de stock |
| **Fiches inactives** | stock théorique **nul, présent au dernier relevé** (le relevé liste les fiches à stock nul, constat de Guardian du 22/12), **et** aucune vente dans la fenêtre. Un article **absent** du relevé n'est dans aucune section | les deux mêmes tables | même réglage |

**Ce que l'écran dit toujours.** Pour chaque ligne de « fiches inactives » : « Candidate à désactiver dans Decenium. Vérifier saisonnier ou en commande avant. » **Jamais « à supprimer »**, jamais « inutile ». NEXUS ne désactive rien : la personne le fait dans Decenium, puis la ligne se coche « fait » (7.2).

**Rapprochement stock et ventes (règle du gérant, 23/12).** L'export de stock ne porte aucun gencode (11.1) : on ne rapproche **jamais** par le code. La clé est la **désignation normalisée identique** (3.2) entre le dernier relevé de stock et les imports de ventes **du même site**. L'appariement est **établi** seulement si : (1) il y a **une seule** ligne de stock et **un seul** article de ventes de cette désignation normalisée ; (2) la désignation figure **déjà au relevé de stock précédent** (un nom nouveau peut être une fiche neuve ou une fiche renommée : on ne le sait pas) ; (3) il existe un relevé précédent pour le vérifier, sinon la condition (2) est dite non vérifiable. Sinon, l'article est compté **« rapprochement non établi »**, à part, **jamais « sans vente » ni « inactive »**, jamais une déduction. Le lien manuel du gérant (`stock_rapprochement_articles`) n'est plus le pont ; il reste la source S3 des propositions de rayon. **Avertissement renommage :** si des désignations de ventes de la fenêtre n'ont aucune fiche de stock de même désignation, la synthèse le dit (« des ventes de la fenêtre n'ont pas de fiche de stock de même désignation : un article renommé est possible ») et les lignes candidates à la désactivation portent « vérifier le nom ». Un article **jamais vendu sous sa désignation** mais **stable au stock** (présent aux deux derniers relevés) est classé « en stock sans vente » ou « fiche inactive » avec la mention « jamais vendue sous cette désignation ».

**Garde de couverture (le piège principal).** « Sans vente depuis le 1er janvier » n'a de sens que si les imports de ventes **couvrent toute la fenêtre sans trou**. Sinon, les deux sections concernées affichent **« Non disponible »** avec le motif (« les imports de ventes ne couvrent pas du <date> au <date> ») et **ne comptent rien** : un faux « sans vente » ferait désactiver un article qui se vend. Le stock négatif ne dépend pas des ventes et reste affiché.

**Relation avec « Produit dormant » du Conseiller.** Les deux ne sont pas égaux et ne le seront pas : le dormant compte des périodes complètes et exige un relevé de moins de 30 jours (`nexus-conseiller.js:304`) ; la section compte une fenêtre calendaire réglable. Les libellés diffèrent (« En stock sans vente depuis le <date> » contre « Produit dormant ») et l'écran ne présente jamais les deux comme un même chiffre (D16, décidée le 23/12 : le dormant ne lit pas ce réglage).

**Règle unique (12.4).** Les trois sections sont calculées par **la fonction de règle unique** de 6.1, une seule fois ; l'écran ne recalcule rien. Le critère du négatif reprend celui de `nexus-stock.js` (2.4), prouvé par l'épreuve de parité de M7.

**Exclusivité.** Le signe du stock sépare les sections : négatif, positif, nul. Un article absent du relevé de stock n'est dans aucune section. Un article en « rapprochement non établi » n'est dans aucune des deux sections « sans vente » et « inactives » ; il peut être en stock négatif, qui ne dépend pas des ventes. Un article n'est jamais dans deux sections.

**Écriture et « fait ».** La colonne « fait » s'appuie sur le cycle **existant** des anomalies (`catalogue_anomalies` et ses événements, 6.4), avec de nouveaux types d'anomalie ; aucune nouvelle table. « Fait » veut dire « **déclaré appliqué** » ; « **constaté** » seulement quand l'import suivant le montre (stock négatif disparu, article sorti de la liste). Pour une fiche inactive, l'import de stock suivant ne dit peut-être pas si la fiche est désactivée dans Decenium : l'état est alors « Non disponible » avec son motif, comme pour D12. **Qui coche « fait » (D17, décidée le 23/12) :** le manager met à l'examen, le **gérant seul déclare « appliqué »**, comme D9.

## 4. Réutilisation des relevés de Dates courtes

### 4.1 Pour Contrôle catalogue : identification et classement

- **Codes lus en tournée absents du catalogue.** `dates_courtes_releves.provisoire` marque déjà un EAN lu absent des imports de la station. L'analyse peut compter ces références comme « anomalies des tournées » (cas D vu de la tournée) **sans aucun nouveau scan** et sans rien écrire dans Dates courtes. Une référence provisoire disparaît d'elle-même quand le code apparaît dans un import.
- **Référence vue en tournée et non classée.** Le relevé fournit l'EAN ; la conversion `gtin14:` (1.3) le relie à la même référence que l'analyse. Aucune quantité n'est transmise à Contrôle catalogue : il reçoit « cette référence a été vue le tel jour par telle tournée », pas un nombre d'unités.
- **Rattachements.** Un rattachement posé dans Dates courtes alimente la source S2. Contrôle catalogue n'en pose jamais : il propose, le geste existant de Dates courtes reste le seul à écrire.
- **Ancienneté.** La fraîcheur est celle de `etat_age` de Dates courtes (7 et 14 jours), pas un nouveau seuil.

### 4.2 Comptage partiel ou complet

**Ce que voit un relevé de Dates courtes.** Une ligne `(article, date limite, quantité)` pour les unités **qui portent une date** et qu'on a décidé de relever. Il ne voit ni les unités sans date, ni la réserve, ni les produits qui n'ont pas été scannés. **Par défaut, un relevé est un comptage partiel.** Il n'a de valeur que comme **borne basse** : « au moins N unités de cette référence, avec ces dates, à tel instant ».

**Marquer un comptage complet sans alourdir la tournée.** Contraintes : zéro geste de plus par défaut ; un geste volontaire et explicite ; rien d'automatique.

- Option recommandée : dans la fiche d'une référence relevée, **un commutateur « J'ai compté toute la référence, réserve comprise » replié par défaut**, qui n'apparaît que sur une action du manager ou du gérant qui le demande, et qui, une fois activé, demande **une seule quantité totale**. Le renfort en tournée ne voit rien de plus. Le relevé de dates reste identique.
- Stockage du fait « complet » : **aucune table existante ne convient** sans effet de bord. `dates_courtes_releves` est par date, pas par article ; y ajouter une colonne confondrait les deux notions et ferait repasser une tournée certifiée à « à certifier » (règle de Dates courtes). `inventaire_stock_localise_releves` est écrit par le manager et le gérant seulement et porte une zone, qui manque à Dates courtes. Deux voies, à arbitrer (D6) : (a) **une petite table dédiée en ajout seul**, `dates_courtes_comptages_complets` (site, tournée, clé d'article, quantité totale, réserve comprise oui, auteur, heure du geste, annulation) dans le domaine de Dates courtes, mêmes droits et même `SECURITY INVOKER` que ses voisines ; (b) **ne rien marquer** et ne produire aucune proposition d'inventaire depuis Dates courtes (option « borne basse seulement »). Je recommande **(b) tant que le gérant n'a pas arbitré (D6)** : elle ne coûte aucune table et ne ferme aucune porte.
- Tant que le marquage n'existe pas, **aucune proposition de résultat d'inventaire ne sort de Dates courtes**.

### 4.3 Pour l'Inventaire : quantité constatée, et proposition certifiée

Un comptage complet marqué (si D6 le décide) ne produit **qu'une proposition** de résultat d'inventaire, jamais un comptage valide. Conditions d'une proposition :

1. **Périmètre complet** : la référence est marquée comptage complet, toutes zones confondues, réserve comprise. Une borne basse ne produit **aucune proposition de quantité**, seulement un contrôle de cohérence (si Dates courtes voit plus d'unités que l'Inventaire n'en a comptées, c'est une contradiction à signaler, pas une correction).
2. **Fraîcheur** : l'âge de l'observation respecte la fenêtre du type d'inventaire visé (4.4). Au-delà, la proposition est refusée et dite « périmée ».
3. **Mouvements depuis l'observation** : la proposition indique la quantité constatée **à l'instant T** et la liste des mouvements d'Inventaire survenus depuis (`inventaire_mouvements` : réassort, livraison, casse, retrait, retour, transfert, autre). Elle n'est **pas** une quantité courante : les ventes depuis T ne sont pas connues entre deux imports.
4. **Comparaison à Decenium** seulement si T est proche de l'instant de référence d'un snapshot (`snapshot_reference_at`) dans une tolérance réglable ; sinon « non comparable ». C'est la doctrine existante (un seul instant de vérité par snapshot).
5. **Certification** : un manager certifie ou refuse la proposition. Sans certification, rien n'entre dans `inventaire_comptages`. Le comptage créé après certification a `source` distincte (aucune confusion avec un comptage manuel) et renvoie à l'observation d'origine.
6. **Aucune écriture** dans `dates_courtes_*` par l'Inventaire.

### 4.4 Types d'inventaire et exigences de réutilisation

| Type | Existe dans le code ? | Exigence pour réutiliser une observation de Dates courtes | Statut de l'étude |
|---|---|---|---|
| Quotidien (par quart : ouverture, intermédiaire, clôture, recomptage manager) | oui (`inventaire_comptages`) | observation du **jour du quart**, référence marquée complète, tournée certifiée ou proposition certifiée par le manager | peut être étudié ; lot M6 |
| Tournant (plan, rotation, missions) | oui (`inventaire_plans_comptage`, `quota_tournant`) | observation dans la période de rotation, périmètre de la référence du plan, certification manager | **non construit, non engagé** ; l'étude nomme seulement l'exigence |
| Annuel | **non** : aucun mode, aucune campagne exhaustive dans le code | observation exhaustive de tout le périmètre, datée du jour de la campagne, certifiée | **non construit, non engagé**, arbitrage du gérant requis |

Règle commune : **une observation n'est réutilisée que si sa date, son périmètre et son niveau de certification répondent aux exigences de l'inventaire visé.** Les trois indicateurs (quotidien, tournant, annuel) restent distincts dans Contrôle inventaire et ne se mélangent pas avec ceux de Contrôle catalogue.

## 5. Risques

| Risque | Où il naît | Parade proposée | Résiduel |
|---|---|---|---|
| **Double comptage entre tournées** | deux tournées du même jour relèvent le même article | `dates_courtes_courant_station` retient la tournée gagnante par article ; toujours passer par `dates_courtes_quantites_courantes`, jamais par la table brute | nul si la règle est respectée ; épreuve + mutant |
| **Double comptage Dates courtes et Inventaire** | les mêmes unités sont relevées par date, puis comptées dans `inventaire_stock_localise_releves` | **ne jamais additionner** ; Dates courtes est une borne basse, l'Inventaire est la quantité ; en cas d'écart, signaler la contradiction | faible |
| **Retraits et casses** | un retrait de Dates courtes (`retire_physique`) et un mouvement `casse` ou `retrait` de l'Inventaire peuvent décrire les mêmes unités | l'Inventaire fait foi pour la quantité (D7) ; les retraits de Dates courtes informent mais ne se soustraient pas automatiquement | moyen tant que D7 n'est pas arbitrée |
| **Pas de zone dans Dates courtes** | l'Inventaire compte par zone (piste, boutique) | travailler **au niveau de la référence** ; une proposition ne se répartit jamais en zones | nul |
| **Données périmées** | un relevé ou un import ancien nourrit une proposition | âge affiché partout (`etat_age`), fenêtre K d'imports, import ancien dit « ancien » ; proposition refusée au-delà de la fenêtre du type d'inventaire | faible |
| **Gencode partagé** (plusieurs articles pour un code) | un code porté par deux articles dans la même période | cas E : **aucune proposition, aucun rapprochement** ; toute lecture par code vérifie l'unicité de l'article dans la période. **Mis à jour le 22/12 : Guardian n'en trouve aucun dans une même période de ventes** ; le risque est écarté pour les périodes lues, la détection E reste une garde contre un import futur, et la mesure M2 n'est plus demandée | nul (la garde reste) |
| **Faux positifs du signal « marque »** | un premier mot générique, une marque sur plusieurs rayons, un article rangé légitimement ailleurs | plafond **« à vérifier »**, seuils (4 articles, 75 %), jamais compté avec les propositions, désactivable (D13) | moyen, assumé : le signal désigne où regarder |
| **Correction d'accent erronée** | un texte légitime qui ressemble à un texte mal encodé | correction **réversible seulement**, jamais appliquée, dite « à confirmer » | faible |
| **Rayon normalisé à tort** | deux rayons réellement distincts dont la clé est égale (pluriel, accent) | forme proposée « à confirmer », jamais fusionnée automatiquement ; égalité de fréquence : aucune forme | faible |
| **Stock supposé porter un code** | une lecture ou un rapprochement par le code de stock | **corrigé le 22/12** : l'export de stock ne porte aucun gencode ; le lien est manuel ou existant, jamais par le code | nul après correction |
| **Article multi-gencodes** (un produit, plusieurs codes) | conditionnements, anciens codes | un code secondaire se rattache **par un geste humain** (Dates courtes) ; l'analyse propose de le rapprocher, ne le fait jamais ; le doublon de désignation est « à examiner », pas « erreur » | moyen (dépend du travail des managers) |
| **Rattachement faux** | un manager rattache deux produits différents : leurs quantités et leurs catégories se mélangent | toute proposition par S2 dit « par rattachement » et nomme l'article principal ; l'annulation d'un rattachement existe déjà (`dates_courtes_annuler_correspondance`) | moyen |
| **Zéros initiaux et codes internes** | `normaliserCodeBarresImport` et `normaliserCodeBarresVentes` retirent tous les zéros ; `gtin14` ne les retire pas | l'analyse se fonde sur `gtin14` et **n'utilise pas** les normalisations d'import ou de ventes ; un code n'est jamais réécrit ; le code lu et le code stocké sont tous deux montrés | moyen (l'alignement des deux normalisations reste « à arbitrer » dans `docs/dates-courtes/gtin14-normalisation.md`) |
| **Clé `nom:` instable** | accents, casse | pas de rapprochement par `nom:` entre modules (1.3) | nul |
| **Droits** | une analyse exige de lire `products` et `gtin14` | **aucun nouveau `SECURITY DEFINER`** ; `catalogue_droit(site, 'bureau')` vérifié avant toute lecture ; site filtré dans chaque requête ; `gtin14` rouvert à `authenticated` (D4, décidée le 23/12, voie A) | décidé |
| **Lecture trop large de `products`** | la politique de lecture `select_products` ne distingue pas les rôles (`20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql:388-392`) | l'analyse ne lit ni prix, ni TVA, ni marge, ne sort aucun CA (hors le test « CA > 0 » de M8, jamais affiché), et **ne lit la quantité théorique de stock que pour les trois sections de nettoyage** (6.3) | constat à signaler (section 11) |
| **Second site** | clés, seuils et fuseau | tout est filtré par `site` ; les seuils sont des réglages de station ; Dates courtes calcule ses âges au fuseau du territoire écrit dans la fonction (`America/Martinique`), valable pour un second site du même territoire | à revoir avant un second territoire |
| **Écart entre déclaré et constaté** | le gérant déclare une correction appliquée dans Decenium, l'import suivant ne la montre pas | « constatée » seulement si l'import suivant le montre ; sinon l'état reste « déclarée appliquée », jamais « corrigée » ; si l'import ne permet pas de lire, « Non disponible » avec son motif | faible |
| **Faux « sans vente »** (imports de ventes qui ne couvrent pas la fenêtre) | un import manquant, un import ancien, une fenêtre qui commence avant le premier import | **garde de couverture** (3.5) : sans couverture complète, la section dit « Non disponible » et ne compte rien ; jamais de compte partiel | faible si la garde est éprouvée (mutant : trou ignoré) |
| **Article saisonnier** | un produit vendu l'an passé seulement, ou une saison pas encore ouverte | mention fixe « vérifier saisonnier ou en commande » ; jamais « à supprimer » ; **désactiver, pas supprimer** ; la fenêtre est un réglage | moyen : le calcul ne sait pas distinguer un article saisonnier, seul un humain le peut |
| **Article en commande** | un article commandé mais pas encore reçu : stock nul, aucune vente | même mention ; NEXUS ne lit aucune commande ici | moyen, assumé |
| **Rapprochement stock et ventes par la désignation** | l'égalité exacte de désignation entre les deux exports du même site est la clé (règle du gérant, 23/12) ; **un article renommé entre deux exports** n'a plus la même désignation | appariement établi seulement si unique et déjà présent au stock précédent ; sinon **« rapprochement non établi », jamais une déduction** ; avertissement renommage dans la synthèse ; jamais « sans vente » ni « inactive » sur un appariement non établi | moyen : un nom changé en même temps dans les deux exports passe inaperçu |
| **Deux articles de même désignation normalisée** | un conditionnement ou un doublon, côté stock ou côté ventes | **ambigu = non établi**, les deux côtés | faible |
| **Égalité de désignation utilisée pour classer** | confondre l'emploi autorisé (relier les exports) et l'emploi interdit (proposer un rayon d'un article à partir d'un autre) | S4 désactivée par défaut (D2) ; S5 ne s'applique qu'à un appariement établi ; critère de jeu n° 13 | faible |
| **Deux « dormants » qui ne s'accordent pas** | la section et le statut du Conseiller comptent autrement | libellés différents, fenêtre affichée, jamais présentés comme un même chiffre (3.5, D16) | faible |
| **Quantité de stock lue par l'analyse** | les trois sections lisent `quantite_theorique`, ce que la première version interdisait | lecture limitée à **ces trois sections**, sortie sans prix ni montant, même droit de bureau (6.3) | faible |
| **Performance** | un balayage de `products` à l'ouverture | calcul par site, borné aux K imports de la fenêtre, indexé ; mesure demandée avant le lot M1 (section 10) | à mesurer |

## 6. Architecture « un seul calcul, une seule voix »

### 6.1 Où vit le calcul

- **Une fonction de règle unique**, côté serveur, qui prend en entrée les catégories vues pour une référence, la catégorie de l'import le plus récent, l'existence d'un rattachement et le réglage N, et rend **une proposition, un niveau (fiable, à confirmer, à vérifier, aucune) et une explication structurée**. Elle ne lit aucune table. **Règle 12.4 inchangée : les formes de rayon, le signal « marque », la discordance entre exports et la réparation d'accent sont calculés par cette même fonction, une seule fois, jamais dans une page. Les trois sections de nettoyage (3.5) y sont calculées aussi, sur le même import.**
- **Deux appelants, une seule règle** : `controle_catalogue_identifier` (scan d'un code, existant) et la nouvelle fonction d'analyse du catalogue (un site, K imports). Le scan ne conserve plus sa propre copie de la règle : il appelle la fonction commune.
- **Aucune règle dans une page.** Les pages affichent ce que la fonction rend. Les phrases d'explication vivent dans `nexus-vocabulaire-controle-catalogue.js`, à partir de **codes** d'explication rendus par le serveur (aucun chiffre lu dans une phrase de moteur).
- **Aucun second moteur de classement** : l'analyse n'a ni score, ni modèle, ni jeu de règles concurrent. Si la règle change, elle change à un seul endroit, et l'épreuve de parité rejoue le jeu fictif.

### 6.2 Qui déclenche, et quand

Trois déclencheurs ont été examinés :

| Déclencheur | Avantage | Inconvénient | Avis |
|---|---|---|---|
| Déclencheur de base à la publication d'un import | automatique | s'exécute avec les droits de la personne qui publie, allonge la publication, couplage caché avec le pipeline d'import (qui contient des fonctions `SECURITY DEFINER`) | non |
| Tâche planifiée (`pg_cron`) | indépendant des écrans | s'exécute avec les droits du propriétaire, donc comme un `DEFINER` : nouveau privilège à arbitrer | non |
| **À l'ouverture de Contrôle catalogue, quand un import publié est plus récent que la dernière analyse** | aucun droit nouveau, la personne qui ouvre est un manager ou le gérant, le résultat est calculé avec ses droits | la première personne qui ouvre attend un instant ; si personne n'ouvre, rien ne se calcule | **recommandé** (D5) |

L'analyse est **idempotente par import** : une seule analyse par (site, import publié). Le résultat s'enregistre dans les tables existantes (`catalogue_anomalies` pour les références à corriger, avec un champ de rattachement à l'import analysé ajouté à ce moment-là) ; la synthèse chiffrée se **recalcule à la lecture**, elle n'est pas stockée.

### 6.3 Droits (aucun nouveau privilège)

- La fonction d'analyse est `SECURITY INVOKER`, `search_path` fixé, réservée à `authenticated`, et vérifie `catalogue_droit(p_site, 'bureau')` avant toute lecture. Elle ne lit ni prix, ni TVA, ni marge, et ne sort jamais de CA ; **un seul test booléen** « le CA est strictement positif » reconnaît une vente pour M8. **Mis à jour le 23/12 :** elle lit la **quantité théorique de stock** (`stock_releves.quantite_theorique`), et cela **seulement** pour les trois sections de nettoyage (3.5) ; aucun montant n'est calculé ni rendu, pas de valeur de stock, pas de PMP.
- **Décision prise le 23/12 (D4), validée par le gérant en connaissance de cause : voie A.** `gtin14(text)` est fermée à `authenticated` : l'analyse ne peut pas l'appeler. Deux voies :
  - **A (retenue le 23/12).** Rouvrir `execute` sur `gtin14(text)` à `authenticated`. La fonction est pure et immutable : elle ne lit aucune table et ne rend que la forme d'un code déjà fourni. L'exposition est nulle côté données ; elle ne crée aucun `DEFINER` et n'élargit aucune lecture de table. **Décidée le 23/12.**
  - **B (écartée le 23/12).** Donner un mode « analyse » à `controle_catalogue_identifier`, seul `DEFINER` du lot. Le nombre de `DEFINER` reste un, mais la fonction cesse d'être bornée à 50 lignes et à un code saisi : elle lit tout un catalogue avec les droits du propriétaire. C'est un élargissement de privilège, pas un maintien.
- Les lectures de Dates courtes passent par la fonction **existante** `dates_courtes_quantites_courantes` (`DEFINER` déjà en place, droit de lecture déjà décidé) : aucune nouvelle fonction de lecture de Dates courtes n'est créée.
- **Aucun autre droit n'est ajouté** pour les trois sections : même fonction d'analyse, même `catalogue_droit(p_site, 'bureau')`, même filtre de site. La politique de lecture de `stock_releves` (`select_stock_releves`, `20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql:495-499`) filtre sur le site de l'employé ou le créateur autorisé : **c'est la politique du dépôt, Production non lue** ; le droit de bureau vient s'y ajouter, il ne s'y substitue pas. L'analyse reste `SECURITY INVOKER`.
- Les gestes d'approbation restent ceux de `controle_catalogue_changer_statut` : approuvée et déclarée appliquée par le gérant seul. La proposition d'inventaire (M6) se certifie par un manager, avec un geste distinct.

### 6.4 « Constaté » : la correction vue dans l'import suivant

Pour une anomalie déclarée appliquée, l'import suivant publié est lu : si la référence y porte la catégorie proposée, l'état devient « constatée dans l'import du jour J » ; si elle y porte encore l'ancienne, « déclarée appliquée, non constatée » ; si la catégorie lue n'est pas comparable (règles `Non classé` ou `CBD`, import ancien, fichier absent), « Non disponible » avec son motif (12.3). La lecture est un rapprochement, sans stockage de donnée Decenium supplémentaire ; elle s'appuie sur le modèle de `tarif_anomalies_verifications` (empreinte du fichier, lot d'import).

## 7. Interface

### 7.1 Fiche de conception (référentiel section 7)

### Fiche de conception : Contrôle catalogue, synthèse qualité (manager et gérant)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3

1. **Utilisateur cible :** manager et gérant. L'employé qui scanne (le renfort du jour) **garde son écran actuel** (`NEXUS-Controle-Catalogue-v1.html` dans son parcours de scan, inchangé).
2. **Besoin principal :** savoir en dix secondes si le catalogue est propre, ce qui reste à corriger, et où en sont les corrections décidées.
3. **Trois informations à comprendre en premier** (qualité du catalogue ; **les trois sections de nettoyage ont leur propre synthèse, 7.2**) : (1) le **taux de références classées** à l'import le plus récent, avec sa date ; (2) **combien de propositions de classement attendent** une décision, dont combien sont fiables ; (3) **où en sont les corrections** : approuvées, déclarées appliquées, constatées.
4. **Actions possibles :** « Examiner les propositions » (liste des propositions, vers l'écran des anomalies existant, filtré) ; « Voir les doublons et codes partagés » ; « Scanner des produits » (vers le parcours de scan existant) ; « Actualiser l'analyse » (relance l'analyse de l'import le plus récent) ; **« Voir la liste » pour chacune des trois sections de nettoyage** (stock négatif, en stock sans vente, fiches inactives).
5. **Canevas :** page de synthèse. A identité compacte (titre, site, date de l'import analysé, date de l'analyse) ; B synthèse (cartes) ; C Conseiller **écarté** au premier lot (aucune phrase de conseil sans cause établie) ; D navigation et actions ; E détails et preuves au niveau 3.
6. **Composants réutilisés :** `.carte-op`, `nexus-badge-etat.js`, `nexus-reveal.js` et `nexus-mouvement.css`, `nexus-entete.css`, `nexus-icones.js`, bulles d'aide (i), `nexus-vocabulaire-controle-catalogue.js` pour les phrases, la liste d'anomalies de `NEXUS-Catalogue-Anomalies-v1.html` pour le détail, gabarit « liste de plus de dix lignes » (recherche, tri, filtres, dix premières).
7. **Réservé aux détails :** la liste des références concernées, l'explication de chaque proposition (source, nombre d'imports, date), la méthode (S1 à S6, réglages N, K et seuils de la marque), l'historique des statuts, les états « constatée » avec l'import comparé.
8. **Premier écran à 375 x 812 et 1280 x 800** : voir 7.2.
9. **États :** chargement (squelette, calcul de l'analyse annoncé), aucune donnée (aucun import de ventes publié : « aucun import à analyser », avec le lien d'import pour les rôles qui l'ont), erreur (échec de l'analyse, relance proposée, aucune donnée affichée comme à jour), donnée non fiable (import ancien : bandeau « l'import le plus récent date du … » ; proposition périmée ; état « Non disponible » avec motif pour « constatée »).
10. **Exceptions à la charte :** aucune demandée.
11. **Maquette :** fournie à part par l'agent des pages (fichier sous `docs/conception/maquettes/`, même branche).

### 7.2 Cahier des charges de l'écran (prose, pour l'agent des pages)

**Entrée.** Le manager et le gérant ouvrent « Contrôle catalogue » et arrivent sur la synthèse. Le renfort du jour, qui n'a pas le droit de bureau, arrive directement sur le scan actuel, sans rien voir de la synthèse. Un manager qui veut scanner touche « Scanner des produits » : il arrive sur le scan actuel avec ses droits. Le droit est décidé par le serveur (`catalogue_droit`), jamais deviné par la page.

**Mobile (375 x 812).** Sans défiler : l'identité compacte (« Contrôle catalogue », le site, « import du <date> » et « analysé le <date> »), la carte principale « Références classées » (le taux en grand, avec son unité, et la phrase « X références sur Y », le motif « Mesuré » en pastille), puis la carte « Propositions de classement » (le nombre à examiner, et la répartition fiables et à confirmer), puis le bouton « Examiner les propositions ». Le bouton « Scanner des produits » reste visible en pied. Au défilement : « Classements discordants », « Doublons et codes partagés », « Codes manquants ou atypiques », « Anomalies des tournées », puis « Corrections » (approuvées, déclarées appliquées, constatées). Un seul niveau de chevron par carte vers sa liste.

**Bureau (1280 x 800).** Sans défiler : l'identité, la carte « Références classées » et la carte « Propositions de classement » côte à côte ; à droite, la carte « Corrections » avec ses trois états et un fil de dates. Dessous, une rangée de quatre cartes (discordances, doublons et codes partagés, codes manquants ou atypiques, anomalies des tournées). Aucun tableau au premier niveau ; la liste de détail est l'outil de travail du niveau 3 et suit la règle des listes de plus de dix lignes.

**Contenu des cartes** (une carte, une question) :
1. *Quelle part du catalogue est classée ?* Taux de références classées dans l'import le plus récent, le nombre de références, le nombre de non classées, la date de l'import. État « Mesuré ». Les exclusions hors rayon sont appliquées avant calcul et dites une fois.
2. *Qu'est-ce qui peut être classé ?* Propositions à examiner, en trois lignes : fiables, à confirmer, à vérifier (**jamais additionnées**). Chaque ligne de détail dit **sur quoi elle repose** (« même code vu dans 2 imports », « code rattaché à l'article X », etc.) ; **sans source, la ligne dit « aucune proposition » et pourquoi**, jamais une catégorie inventée.
3. *Qu'est-ce qui se contredit ?* Références dont le même code porte plusieurs classements réels. Aucune proposition.
4. *Qu'est-ce qui est en double ou partagé ?* Codes portés par plusieurs articles dans la même période ; désignations identiques sous plusieurs codes (« à examiner », pas « erreur »).
5. *Qu'est-ce qui manque ou paraît anormal ?* Références sans code, codes à clé fausse. Le code est montré tel que lu et tel que stocké ; il n'est jamais réécrit.
6. *Qu'est-ce que les tournées ont signalé ?* Codes lus en tournée absents du catalogue, cas D, E et autres anomalies de scan encore ouvertes.
7. *Où en sont les corrections ?* Approuvées par le gérant ; déclarées appliquées par le gérant ; **constatées** quand l'import suivant le montre ; « Non disponible » avec son motif quand il ne permet pas de le lire.
8. *Quelles fiches ont un stock négatif ?* Nombre de fiches, par rayon dans le détail ; la cause probable est dite avec la phrase de `nexus-stock.js` (décalage normal pour la presse et les cartes, sinon saisie, facture oubliée, comptage).
9. *Quelles fiches ont du stock mais aucune vente sur la fenêtre ?* Nombre de fiches, fenêtre dite, « Non disponible » si les imports de ventes ne couvrent pas la fenêtre.
10. *Quelles fiches sont inactives ?* Nombre de fiches, candidates à **désactiver** dans Decenium, jamais à supprimer, « vérifier saisonnier ou en commande ».

**Sections de nettoyage (23/12, demande du gérant).** L'écran d'ouverture de Contrôle catalogue montre au **gérant et aux managers** une **synthèse par section** : pour chacune, **un chiffre principal** (le nombre de fiches concernées), **sa date de calcul**, et **une action** (« Voir la liste »). Les trois sections sont : « Stock négatif », « En stock sans vente depuis le <date> », « Fiches inactives ». Les cartes de qualité du catalogue (classement, propositions, discordances, doublons, corrections) restent, **sous** ces trois-là ou à côté : l'ordre est à arbitrer à la maquette. Une section dont le calcul est **« Non disponible »** (garde de couverture, 3.5) l'écrit en toutes lettres avec son motif, et n'affiche aucun chiffre. **L'employé qui scanne garde son écran actuel** : il ne voit aucune section.

**Détail d'une section.** Une liste qui **se trie et se filtre par rayon**, avec une **colonne « fait »**. Chaque ligne montre : l'article, son rayon, le stock théorique Decenium **avec la mention « théorique »** et sa date, et, pour les deux dernières sections, la date de la dernière vente connue **dans la fenêtre lue** (sinon « aucune vente dans la fenêtre »). Aucun prix, aucun montant. Pour les fiches inactives, la mention fixe « vérifier saisonnier ou en commande » est visible sur chaque ligne ou en tête de liste. Un article « rapprochement non établi » est dans une rubrique à part. La colonne « fait » porte l'état du cycle des anomalies (à faire, déclaré appliqué, constaté, « Non disponible »), pas une case libre. La fenêtre en vigueur (« depuis le 1er janvier ») est dite en tête de chaque liste.

**Vocabulaire.** « Catégorie de l'import » et « catégorie proposée » sont deux notions distinctes et jamais confondues. Aucun libellé n'annonce une correction faite dans Decenium. Une ligne fixe rappelle que NEXUS n'écrit pas dans Decenium : la correction se fait dans Decenium par une personne, puis le gérant la déclare. Jamais « corrigé », toujours « déclaré appliqué » ou « constaté dans l'import du <date> ».

**Actions.** Le manager examine et propose (statut « proposition à examiner »). Le gérant seul approuve et déclare appliqué. Le renfort ne fait rien dans la synthèse. Chaque bouton a une destination réelle.

**Ce qui n'est pas dans cet écran.** Les quantités sur les **cartes** (une carte affiche un nombre de fiches, jamais une quantité de stock ou d'unités ; la quantité théorique ne paraît que dans le **détail** des trois sections), les prix et marges, les valeurs de stock, les indicateurs d'inventaire (quotidien, tournant, annuel), tout comptage. La proposition de résultat d'inventaire (M6) ne se lit pas ici : elle vit dans Contrôle inventaire, avec sa certification.

**États à prévoir (écran entier et cartes).** Chargement (squelette dès le premier rendu, mouvement du référentiel), aucun import, import ancien, analyse en cours, échec d'analyse (aucun chiffre périmé présenté comme à jour), aucune proposition, tout est classé (état vide positif sans félicitation inventée).

**Recette demandée à Guardian** (le référentiel l'exige) : captures 320 à 1440 px, Jour et Nuit, charge, valeurs affichées identiques à la fonction de synthèse, un test de compréhension du premier écran. **Je ne décris pas l'aspect de l'écran : aucun navigateur n'a été utilisé pour cette fiche.**

## 8. Découpage en lots

Aucune réalisation avant validation de la fiche par Guardian et le gérant. Aucune modification de la Production avant l'inventaire du site pilote.

| Lot | Contenu | Dépend de | Migration ? | Critères de recette |
|---|---|---|---|---|
| **M0** | Mesures de la section 10 (Guardian, lecture seule, sur GO du gérant) ; arbitrages D1 à D5 (**décidés le 23/12**) ; décision de sécurité D4 (**décidée le 23/12, voie A**) | validation de la fiche | non | résultats communiqués hors GitHub ; décision écrite sur `gtin14` (voie A) |
| **M1** | Règle de proposition unique ; fonction d'analyse du catalogue (INVOKER, bureau) ; types d'anomalie ajoutés (doublon possible, code manquant, code atypique, discordance, rayon écrit de plusieurs façons, article hors du rayon de sa marque, rayons discordants entre exports, accent mal encodé) ; `identifier` appelle la règle commune | M0, lots CC existants (CC-1 et le correctif d'`identifier`) | oui : une ou deux migrations | **épreuve de parité** : le jeu fictif de la section 3.4 rend, dans la base de Test, exactement les résultats de la section 3.4 ; mutants (source retirée, seuil changé, discordance qui propose, rattachement ignoré, site non filtré, prix lu) tous tués ; aucune colonne de prix, TVA, CA, marge, stock lue par M1 (épreuve statique ; M7 et M8 lisent la quantité théorique, 6.3) ; droit de bureau refusé au renfort ; un seul `DEFINER` dans le lot (garde existante) ; parité entre scan et analyse sur les mêmes références ; mesure de durée sous le plafond fixé en M0 |
| **M2** | Synthèse chiffrée (lecture) et page d'ouverture pour manager et gérant, **avec une carte par section de nettoyage et leur détail trié et filtré par rayon, colonne « fait »** (dès que M7 et M8 existent ; sinon les cartes de qualité seules) ; le renfort garde son écran | M1, maquette, cahier des charges 7.2, M7 et M8 pour les sections | une fonction de lecture | valeurs affichées identiques à la fonction ; le renfort n'arrive pas sur la synthèse ; chaque cible cliquable mène quelque part ; états chargement, vide, erreur, import ancien ; recette 320 à 1440 px, Jour et Nuit, test de compréhension ; aucun prix à l'écran, aucune quantité sur les cartes (la quantité théorique ne paraît que dans le détail des trois sections) |
| **M3** | « Constaté par import » : lecture de l'import suivant pour les corrections déclarées appliquées ; « Non disponible » avec motif | M1, lot 2 de CONTROLE-CATALOGUE | oui (lien à l'import analysé) | trois cas : constatée, non constatée, non lisible ; jamais « corrigé » ; mutants (comparaison inversée, import d'un autre site) tués |
| **M4** | Relevés de Dates courtes vers Contrôle catalogue : conversion de clé par `gtin14`, `provisoire` comme cas D, rattachements en source S2 ; aucune écriture dans `dates_courtes_*` | M1 | non, ou une fonction de lecture | aucun nom rapproché ; code partagé jamais rapproché ; aucune quantité transmise à Contrôle catalogue (épreuve statique) ; dernière tournée gagnante respectée ; épreuve qu'aucune table `dates_courtes_*` n'est écrite |
| **M5** | Marquage d'un comptage complet (si D6 le décide) | D6, M4 | oui si option (a) | un geste volontaire, aucun geste de plus par défaut en tournée ; une tournée certifiée ne repasse pas à « à certifier » par ce marquage ; droits identiques à ceux de Dates courtes |
| **M6** | Proposition de résultat d'inventaire (quotidien), certifiée par un manager, avec les mouvements survenus depuis | M5, D7, D8 | oui | aucune proposition sans comptage complet ; fenêtre de fraîcheur respectée ; mouvements depuis T listés ; comparaison à Decenium seulement dans la tolérance du snapshot ; rien dans `inventaire_comptages` sans certification ; aucun double comptage (épreuve : tournée A et B du même jour) |
| **M7** | **Stock négatif** : une fonction de lecture (INVOKER, droit de bureau) qui rend, par rayon, les articles au stock théorique négatif du dernier import de stock ; **reprend le critère de `nexus-stock.js`** (2.4), la phrase des causes et l'exclusion hors rayon ; type d'anomalie ajouté pour la colonne « fait ». **Lit** `stock_releves` seulement. **Moteur retenu :** la règle unique de 6.1, avec parité sur `nexus-stock.js` (D15, décidée le 23/12). **Fenêtre :** aucune | M1 (type d'anomalie, droit) | oui, avec les types d'anomalie de M1 | **épreuve de parité** : le jeu fictif de 3.4 rend les mêmes références dans la fonction et dans le moteur JavaScript ; mutants (< 0 changé en <= 0, hors rayon non exclu, autre site lu, dernier import non respecté, prix lu) tous tués ; aucune valeur de stock ni prix en sortie ; renfort refusé |
| **M8** | **En stock sans vente** et **Fiches inactives** : une fonction de lecture (INVOKER, droit de bureau) ; **garde de couverture** ; réglage de station « fenêtre de ventes » (défaut : du 1er janvier de l'année en cours) ; rubrique « rapprochement non établi » (clé : désignation normalisée identique entre le dernier relevé de stock et les ventes du même site, 3.5) ; avertissement renommage. **Lit** `stock_releves` (quantité théorique, rayon, désignation) et `products` (présence d'une vente : désignation, code, période, CA strictement positif **comme test seulement**, sans le sortir). **Moteur retenu :** règle unique de 6.1, condition du côté du stock reprise du Conseiller (`nexus-conseiller.js:296`) ; **aucun moteur existant ne couvre la fenêtre** (2.4). **Fenêtre :** réglage de station, défaut dit ci-dessus | M1, M7 (D15, D16 et D17 décidées le 23/12) | oui (le réglage, les types d'anomalie) | le jeu fictif de 3.4 (dont les cas d'appariement : casse, ponctuation, accent, renommé, ambigu, nouveau) rend, dans la base de Test, les résultats attendus ; mutants (égalité remplacée par une ressemblance, ambigu apparié, désignation nouvelle appariée, appariement par le code, égalité utilisée pour proposer un rayon) tous tués ; trou d'import dans la fenêtre : « Non disponible », aucun compte (mutant : garde retirée, tué) ; article jamais dans deux sections ; hors rayon exclu ; « jamais à supprimer » vérifié dans les textes ; aucun prix ni montant en sortie ; changer la fenêtre change le résultat |
| **Hors lots** | Modes tournant et annuel | arbitrage du gérant | | **non construits, non engagés** |

Ordre recommandé : M0, M1, puis M7 et M8 (les trois sections demandées par le gérant), M2 et M3, puis M4. **Pas de code avant la revue de la maquette par le gérant.** M5 et M6 seulement après les décisions D6 à D8 et après l'inventaire. M1 est le lot qui porte le risque de droits : il passe par l'arbitrage de sécurité.

## 9. Décisions du gérant (D1 à D17, toutes décidées le 23/12)

**Décidées le 23/12 (07:04), relayé par Guardian : les recommandations de D1 à D14, validées en bloc par le gérant.** Chaque ligne conserve sa question et sa recommandation d'origine (historique intact) et porte la mention « **Décidée le 23/12 : recommandation retenue.** » **D4** a été validée en connaissance de cause : `gtin14(text)` est rouvert à `authenticated` (voie A, fonction pure), **aucun autre droit n'est ajouté**. **D15 à D17 (nouvelles le 23/12) sont tranchées le même jour sur réponse de Guardian (commentaire 7992090585) :** D15 serveur avec épreuve de parité sur `nexus-stock.js` ; D16 non ; D17 le gérant seul déclare « appliqué », le manager met à l'examen.

Questions fermées, avec ma recommandation.

| # | Question | Recommandation | Décision |
|---|---|---|---|
| D1 | Combien d'imports concordants faut-il pour qualifier une proposition de « fiable » (réglage de station) ? Deux ? **Mis à jour le 22/12 : trois niveaux** (fiable, à confirmer, à vérifier) ; la règle « majorité de la marque » ne peut donner que « à vérifier ». | **Oui, deux** ; un seul import donne « à confirmer » ; la marque donne « à vérifier », jamais plus. | **Décidée le 23/12 : recommandation retenue.** |
| D2 | Autorise-t-on une proposition fondée sur une **désignation exactement identique** sous plusieurs autres codes d'accord (source S4) ? | **Non** au premier lot : elle ressemble à un rapprochement par le nom, que vous avez écarté sur #672. À rouvrir si les mesures montrent beaucoup de cas sans autre source. **Mis à jour le 22/12 :** le risque de code partagé qui faussait S4 est écarté pour les périodes lues, mais la raison de fond (pas de rapprochement par le nom) demeure ; S5 s'appuie sur l'égalité exacte de désignation **entre les deux exports du même site** (règle du gérant, 23/12), qui relie le stock aux ventes et ne propose jamais le rayon d'un article à partir d'un autre : D2 inchangée. | **Décidée le 23/12 : recommandation retenue.** |
| D3 | Les propositions « à confirmer » entrent-elles dans le compte de la synthèse, séparées des fiables ? **Mis à jour le 22/12 :** et les signaux « à vérifier » ? | **Oui, séparés**, jamais additionnés aux fiables ; « à vérifier » dans sa propre ligne. | **Décidée le 23/12 : recommandation retenue.** |
| D4 | (Sécurité, arbitrée par Guardian ; le gérant est informé.) Rouvre-t-on `gtin14(text)` à `authenticated` pour que l'analyse reste `SECURITY INVOKER` ? | **Oui** (voie A, fonction pure) ; sinon l'analyse ne se fait pas : la voie B élargit le seul `DEFINER` et n'est pas recommandée. | **Décidée le 23/12 : recommandation retenue.** |
| D5 | L'analyse se lance-t-elle quand un manager ou vous ouvrez Contrôle catalogue après un import (et par un bouton « Actualiser »), sans déclencheur de base ni tâche planifiée ? | **Oui.** | **Décidée le 23/12 : recommandation retenue.** |
| D6 | Souhaitez-vous qu'une tournée de Dates courtes puisse marquer « comptage complet, réserve comprise » pour une référence, par un geste volontaire du manager ou du gérant ? | **Pas maintenant.** Borne basse seulement ; à rouvrir après l'inventaire. Si oui plus tard : petite table dédiée en ajout seul, dans le domaine de Dates courtes. | **Décidée le 23/12 : recommandation retenue.** |
| D7 | Entre un retrait de Dates courtes et un mouvement d'Inventaire (casse, retrait), lequel fait foi pour la quantité d'une référence ? | **L'Inventaire.** Les retraits de Dates courtes informent, ils ne se soustraient pas automatiquement. | **Décidée le 23/12 : recommandation retenue.** |
| D8 | Les propositions de résultat d'inventaire sont-elles limitées au **quotidien**, sans toucher au tournant ni à l'annuel ? | **Oui.** Le tournant et l'annuel ne sont ni construits ni engagés. | **Décidée le 23/12 : recommandation retenue.** |
| D9 | Le manager peut-il examiner les propositions, avec l'approbation et la déclaration réservées à vous seul (comme aujourd'hui) ? | **Oui.** | **Décidée le 23/12 : recommandation retenue.** |
| D10 | La conservation des observations de scan reste-t-elle de 90 jours ? La synthèse ne s'en sert pas : elle se fonde sur les imports. | **Oui.** | **Décidée le 23/12 : recommandation retenue.** |
| D11 | Un doublon de désignation sous deux codes valides est-il présenté comme « à examiner » (gravité basse) et non comme une erreur ? | **Oui.** | **Décidée le 23/12 : recommandation retenue.** |
| D12 | Acceptez-vous que les corrections ne soient dites « constatées » que lorsque l'import suivant le montre, sinon « déclarée appliquée, non constatée » ou « Non disponible » ? | **Oui.** | **Décidée le 23/12 : recommandation retenue.** |
| D13 | (nouvelle, 22/12) Autorise-t-on le signal « article hors du rayon de sa marque » (premier mot du libellé, 4 articles et 75 % au moins), **plafonné à « à vérifier »**, sans jamais proposer d'appliquer un rayon ? | **Oui, désactivable par réglage** ; il désigne où regarder, il ne classe jamais. | **Décidée le 23/12 : recommandation retenue.** |
| D14 | (nouvelle, 22/12) Souhaitez-vous que l'analyse propose une **forme unique** pour un rayon écrit de plusieurs façons (la plus fréquente, « à confirmer ») et signale les **accents mal encodés** avec un texte corrigé proposé, **sans jamais rien écrire** ? | **Oui.** Les fautes de frappe restent hors méthode (liste alphabétique des rayons visible). | **Décidée le 23/12 : recommandation retenue.** |
| D15 | (nouvelle, 23/12) Pour le **stock négatif**, le critère existe déjà dans `nexus-stock.js:86` (côté page). Le calcule-t-on **côté serveur dans la fonction de règle unique**, avec une épreuve de parité sur le moteur JavaScript, ou la section reprend-elle **directement** ce moteur ? | **Fonction serveur avec parité prouvée** : les trois sections se calculent ensemble, sur un même import ; une parité éprouvée évite le second moteur. | **Décidée le 23/12 : serveur avec épreuve de parité sur `nexus-stock.js`.** |
| D16 | (nouvelle, 23/12) Le statut « Produit dormant » du Conseiller doit-il, plus tard, **lire le même réglage de fenêtre** que « En stock sans vente » pour que les deux comptes s'accordent ? | **Pas maintenant** : deux questions différentes, deux libellés, fenêtre affichée. | **Décidée le 23/12 : non.** |
| D17 | (nouvelle, 23/12) Qui coche « fait » sur une ligne des trois sections ? | **Comme D9** : le manager met à l'examen, le gérant seul déclare « appliqué ». | **Décidée le 23/12 : le gérant seul déclare « appliqué », le manager met à l'examen (comme D9).** |

**Décisions de ce tableau touchées par les constats du 22/12 :** D1 (trois niveaux), D2 (raison de fond inchangée, risque de code partagé écarté), D3 (la ligne « à vérifier »). **D4 à D12 ne changent pas.** D13 et D14 sont nouvelles (22/12), toutes deux **décidées le 23/12**. D15 à D17 (23/12) sont **décidées le 23/12**.

## 10. À mesurer avant lot

**Mise à jour du 22/12 (constats de la lecture seule de Guardian, sans chiffres) :** les mesures **M2** (codes partagés) et **M5** (le stock porte-t-il un code ?) sont **retirées** : leurs réponses sont connues (aucun gencode partagé dans une même période de ventes ; l'export de stock ne porte aucun gencode). Leurs requêtes ci-dessous portent la mention « RETIRÉE » en commentaire et ne sont plus à passer. Aucune mesure nouvelle n'est demandée. La mesure M1 garde son sens mais lit « Non classé » comme **lignes techniques de caisse** ; le taux de références « classées » ne s'y lit plus comme un défaut de rayon.

Guardian les passe, **sur GO du gérant**, en **lecture seule**, **filtrées par site**, **sans prix** (aucune colonne de prix, de TVA, de CA, de marge en sortie ; **aucune quantité de stock non plus**, les trois sections de nettoyage n'étant pas mesurées ici). Elles ne sont **pas exécutées** par moi ; je n'ai pas pu les valider par un essai : à lire comme des requêtes écrites sans base. Les résultats restent hors GitHub ; sur GitHub, ne reporter que des constats sans chiffre réel. Exécution par un rôle qui peut appeler `gtin14` (propriétaire ou `service_role`), car la fonction est fermée à `authenticated`.

```sql
-- MUTUALISATION-OBSERVATIONS, mesures avant lot (lecture seule).
-- Usage : psql "$URL" -v site='<SITE>' -v min_periodes=2 -f <ce fichier>
begin transaction read only;

-- M1 : taux de références classées dans l'import le plus récent, et décomposition des non classées
-- (fiable, à confirmer, discordantes, sans source). Une référence = un GTIN-14, sinon le code brut, sinon la désignation.
with p as (
  select p.periode_debut, p.periode_fin,
         coalesce('g:' || public.gtin14(p.code_barres),
                  case when nullif(btrim(p.code_barres), '') is not null then 'c:' || btrim(p.code_barres) end,
                  'n:' || public.produits_norm_nom(p.article)) as cle,
         nullif(btrim(p.categorie), '') as categorie,
         (nullif(btrim(p.categorie), '') is null or lower(btrim(p.categorie)) = 'non classé') as non_classe
  from public.products p
  where p.site = :'site' and nullif(btrim(p.article), '') is not null
), dernier as (
  select max(periode_fin) as pf from p
), par_ref as (
  select cle, bool_and(non_classe) as tout_nc
  from p where periode_fin = (select pf from dernier) group by cle
), vues as (
  select cle, categorie, count(distinct periode_fin) as nb_periodes
  from p where not non_classe group by cle, categorie
), par_cle as (
  select cle, count(*) as nb_cat, max(nb_periodes) as max_per from vues group by cle
)
select count(*)                                                                   as references_dernier_import,
       count(*) filter (where r.tout_nc)                                          as non_classees,
       round(100.0 * count(*) filter (where not r.tout_nc) / nullif(count(*), 0), 1) as taux_classees_pct,
       count(*) filter (where r.tout_nc and coalesce(c.nb_cat, 0) = 1 and c.max_per >= :min_periodes)  as propositions_fiables_s1,
       count(*) filter (where r.tout_nc and coalesce(c.nb_cat, 0) = 1 and c.max_per <  :min_periodes)  as propositions_a_confirmer_s1,
       count(*) filter (where r.tout_nc and coalesce(c.nb_cat, 0) > 1)            as non_classees_discordantes,
       count(*) filter (where r.tout_nc and coalesce(c.nb_cat, 0) = 0)            as non_classees_sans_source,
       count(*) filter (where not r.tout_nc and coalesce(c.nb_cat, 0) > 1)        as classees_discordantes
from par_ref r left join par_cle c using (cle);

-- M2 : RETIRÉE le 22/12 (réponse connue : aucun code partagé dans une même période de ventes). Requête conservée pour mémoire, à ne plus passer.
-- M2 : codes partagés (plusieurs désignations pour un même GTIN-14 dans une même période).
select count(*) as codes_partages
from (select periode_debut, periode_fin, public.gtin14(code_barres) as g
      from public.products
      where site = :'site' and public.gtin14(code_barres) is not null
      group by 1, 2, 3
      having count(distinct public.produits_norm_nom(article)) > 1) x;

-- M3 : désignations identiques sous plusieurs codes valides dans une même période.
select count(*) as designations_multi_codes
from (select periode_debut, periode_fin, public.produits_norm_nom(article) as nom
      from public.products
      where site = :'site' and public.gtin14(code_barres) is not null
      group by 1, 2, 3
      having count(distinct public.gtin14(code_barres)) > 1) x;

-- M4 : références sans code, ou à code atypique, dans l'import le plus récent.
select count(*) filter (where nullif(btrim(code_barres), '') is null)                                   as sans_code,
       count(*) filter (where nullif(btrim(code_barres), '') is not null and public.gtin14(code_barres) is null) as code_atypique
from public.products
where site = :'site' and periode_fin = (select max(periode_fin) from public.products where site = :'site');

-- M5 : RETIRÉE le 22/12 (réponse connue : l'export de stock ne porte aucun gencode ; les deux exports classent). Requête conservée pour mémoire, à ne plus passer.
-- M5 : le stock importé porte-t-il une catégorie, un code ? (dernier export de stock seulement)
select count(*)                                                       as lignes_stock,
       count(*) filter (where nullif(btrim(categorie), '') is not null)    as avec_categorie,
       count(*) filter (where nullif(btrim(code_barres), '') is not null)  as avec_code
from public.stock_releves
where site = :'site' and releve_le = (select max(releve_le) from public.stock_releves where site = :'site');

-- M6 : couverture du catalogue par les tournées de Dates courtes (90 derniers jours), comptes de références seulement.
with rel as (
  select distinct public.gtin14(r.ean) as g
  from public.dates_courtes_releves r
  where r.site = :'site' and r.annule_le is null and r.ean is not null and r.heure_geste >= now() - interval '90 days'
), cat as (
  select distinct public.gtin14(code_barres) as g
  from public.products
  where site = :'site' and public.gtin14(code_barres) is not null
    and periode_fin = (select max(periode_fin) from public.products where site = :'site')
)
select (select count(*) from cat)                                  as references_catalogue_avec_code,
       (select count(*) from rel)                                  as references_relevees_90j,
       (select count(*) from rel where g in (select g from cat))   as relevees_presentes_au_catalogue,
       (select count(distinct r.id) from public.dates_courtes_releves r
         where r.site = :'site' and r.annule_le is null and r.provisoire and r.heure_geste >= now() - interval '90 days') as lignes_provisoires_90j;

-- M7 : l'Inventaire peut-il être relié au catalogue par le code ? (comptes seulement)
select count(*)                                                        as produits_suivis_actifs,
       count(*) filter (where nullif(btrim(code_barres), '') is null)  as sans_code,
       count(*) filter (where public.gtin14(code_barres) is not null)  as code_valide
from public.inventaire_zone_produit
where site = :'site' and actif;

rollback;
```

**Mesures de contexte à demander en plus (réponses sans chiffre sur GitHub).** (1) `gtin14(text)` est-il appliqué en Production ? (2) La politique de lecture de `products` est-elle celle du dépôt (tout employé du site) ou plus étroite ? (3) `pg_cron` est-il disponible (pour la purge existante, pas pour cette étude) ? (4) Durée de la requête M1 sur le volume réel, pour fixer le plafond du lot M1. (5) L'export Decenium offre-t-il une liste de catégories officielles exportable (règle 6) ?

**Mise à jour du 23/12 : aucune mesure nouvelle n'exige de chiffre réel.** Les trois sections de nettoyage se calculent à chaque import ; elles ne demandent pas de mesure préalable chiffrée. Une **question oui ou non**, sans aucun chiffre, est ajoutée aux mesures de contexte : les imports de ventes publiés du site pilote couvrent-ils, **sans trou**, la fenêtre « depuis le 1er janvier de l'année en cours » ? Sa réponse reste hors GitHub ; sur GitHub, seulement « oui », « non » ou « en partie ». (La question sur les liens manuels de stock est retirée : le pont n'est plus le lien manuel.)

## 11. Ce que cette étude n'établit pas, et ce que l'audit trouve de plus

### 11.1 Ce qui n'a pas pu être établi

- **Constats du 23/12 (arbitrage du gérant, rapporté par Guardian, non vérifié par moi) :** D1 à D14 validées en bloc, D4 en connaissance de cause, D15 (serveur avec parité), D16 (non) et D17 (le gérant seul déclare) tranchées sur réponse de Guardian, appariement stock-ventes par désignation normalisée identique (règle du gérant), trois sections ajoutées, section des gencodes à reporter dans Decenium écartée. **Ce que je n'ai pas pu établir sur ces trois sections :** (1) la **couverture des imports de ventes** depuis le 1er janvier (aucune base lue) : la garde de couverture existe justement pour cela ; (2) la **part des articles dont l'appariement par désignation est établi** (unique, déjà présent au stock précédent) : aucune base lue ; (3) si **l'import de stock suivant dit qu'une fiche est désactivée** dans Decenium : sans cela, « constaté » est « Non disponible » ; (4) **réglé :** `stock_releves` liste les fiches à stock nul (constat de Guardian, 22/12) ; un article absent du relevé n'est dans aucune section ; (5) la **politique de lecture réelle** de `stock_releves` en Production (celle du dépôt est décrite en 6.3) ; (6) les **performances** du rapprochement stock et ventes sur plusieurs imports ; (6 bis) **combien d'articles sont renommés d'un export à l'autre** : inconnu, d'où la règle « non établi » ; (7) qu'un article **commandé** ou **saisonnier** soit repérable par les données : il ne l'est pas, c'est la mention humaine qui s'en charge ; (8) l'aspect de l'écran : pas de navigateur, pas de maquette de ma part.
- **Constats de la lecture seule du 22/12 par Guardian, sans chiffres** (rapportés tels quels, non vérifiés par moi) : (1) l'import de stock ne porte aucun gencode ; (2) aucun gencode n'est porté par deux articles distincts dans une même période de ventes ; (3) « Non classé » ne concerne que des lignes techniques de caisse, le vrai besoin porte sur des rayons écrits de plusieurs façons et sur des articles rangés dans un rayon étranger à leur marque ; (4) la règle « majorité de la marque » donne beaucoup de faux positifs, elle ne peut donner que « à vérifier » ; (5) les deux exports peuvent classer le même article dans deux rayons différents ; (6) des libellés ont des accents mal encodés. Ces constats **corrigent** les passages des sections 1, 3 et 6 qui supposaient un code de stock ou un besoin de classer les non classés. **Ce que je n'ai pas pu établir à leur sujet :** **corrigé le 23/12** : mon hypothèse d'un appariement par le lien manuel S3 était fausse, Guardian a apparié par désignation normalisée identique ; je n'ai pas pu établir si les états de rapprochement « par le code » que décrivait une version précédente existent dans le dépôt ; si la **normalisation unique** (3.2) peut s'aligner sur `produits_norm_nom` (qui garde la casse) et sur la clé `nom:` (qui ne replie pas la ponctuation) sans changer de clé existante : à statuer en M1 ; le comportement de la variante Windows-1252 des accents mal encodés ; si les fautes de frappe de rayon sont fréquentes (la méthode ne les détecte pas).
- **Aucun état de Production ou de Test.** Rien n'a été lu en base. Les migrations du dépôt disent ce qui est déclaré, pas ce qui est appliqué. En particulier : l'application de `gtin14` en Production, la politique réelle de lecture de `products`, la présence de `pg_cron`.
- **Aucun taux réel** (non classés, propositions fiables, doublons, couverture des tournées). La méthode est éprouvée sur un jeu fictif seulement ; les requêtes de la section 10 n'ont jamais tourné.
- **Performance.** Aucune mesure du balayage de `products` sur plusieurs imports.
- **Le sens exact de `retire_physique` et de la démarque** par rapport à une casse d'Inventaire (D7).
- **Les écrans de l'Inventaire manager** dans le détail (qui certifie, quel geste exact). L'étude s'arrête au niveau des tables et des fonctions.
- **L'interface** : aucun navigateur n'a été utilisé ; la maquette n'est pas de moi ; je n'affirme rien sur l'aspect d'un écran.
- **L'écart entre le déclaré et le constaté d'une correction** quand l'import suivant ne porte pas la catégorie lisible : géré par un état « Non disponible », non mesuré.

### 11.2 Ce que l'audit trouve de plus que la demande

1. **Deux familles de clés d'article, deux normalisations de libellé.** La clé de Dates courtes garde les accents et retire une date de tête ; la clé `nom:` de Contrôle catalogue retire les accents. Un pont par le nom donnerait de faux rapprochements dans les deux sens. Le seul pont sûr est l'EAN valide vers `gtin14:`.
2. **Quatre copies des faits d'un même export Decenium** (`products`, `stock_releves`, `inventaire_ventes_import`, `inventaire_decenium_snapshot_lignes`), dont deux portent une catégorie. La qualité du catalogue ne doit lire que `products` et `stock_releves`.
3. **Un signal gratuit existe déjà** : `dates_courtes_releves.provisoire` (code lu en tournée absent du catalogue). Il fait de chaque tournée un détecteur de cas D sans nouveau scan.
4. **`gtin14` est la seule porte fermée.** Sans elle, l'analyse serait `INVOKER` sans nouveau privilège ; avec elle fermée, la seule voie est d'élargir le seul `DEFINER`. C'est la vraie décision de sécurité de l'étude (D4) ; **tranchée le 23/12 : voie A, fonction pure rouverte, aucun autre droit.**
5. **La politique `select_products` ne distingue pas les rôles** dans le dépôt (`20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql:388-392`) : tout employé authentifié du site peut lire `products`, prix compris, si la politique de Production est la même. Constat à faire vérifier par Guardian ; hors périmètre de cette étude.
6. **Les seuils d'ancienneté de Dates courtes (7 et 14 jours) et le fuseau du territoire sont écrits dans la fonction** (`20261121120000_dates_courtes_lot1.sql:647` et suivantes). Valable pour un second site du même territoire ; à revoir avant un second territoire. L'étude réutilise ces âges au lieu d'en créer.
7. **Les normalisations d'import et d'inventaire retirent tous les zéros initiaux** (`nexus-import-moteur.js:42`, `NEXUS-Inventaire-Manager-v1.html:1403`) alors que `gtin14` ne le fait pas. Toute jointure entre ventes d'inventaire et catalogue par le code peut confondre un code interne et un EAN voisin. L'étude évite cette jointure ; l'alignement reste « à arbitrer » dans `docs/dates-courtes/gtin14-normalisation.md`.
8. **Dates courtes n'a pas de zone** : l'Inventaire compte par piste et boutique. Une proposition ne peut se faire qu'au niveau de la référence.
9. **Les types d'anomalie sont fermés à B, C, D, E** par une contrainte nommée (`catalogue_anomalies_type_chk`) : les types de l'analyse demandent de la remplacer, ce qui est une migration, et non un simple ajout de code.
10. **`inventaire_zone_produit` est la seule identité stable de l'Inventaire** et n'a pas de clé étrangère vers `products` (choix de la correction du 02/08). Toute jointure avec le catalogue passe par le code ou par un lien manuel du gérant ; il ne faut pas la « réparer » en ajoutant une clé étrangère vers une table d'imports.
11. **Trois définitions voisines du « sans vente »** (Conseiller, Achats, section de nettoyage), trois fenêtres, trois unités. Aucune n'est fausse ; il faut empêcher qu'on les prenne pour un même chiffre (2.4, 3.5, D16).
12. **Calendrier.** L'inventaire du site pilote passe avant toute modification de la Production : aucun lot de cette étude ne doit être déployé avant.

## Annexe : fichiers lus

Migrations : `20260101000000_baseline_pre_existing_schema.sql`, `20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql`, `20260802144312_nexus_inventaire_v1.sql`, `20260802144918_nexus_inventaire_v1_fix_identite_produit.sql`, `20260802211402_creer_inventaire_ventes_import.sql`, `20260818020537_inventaire_2_0_plan_comptage_p0.sql`, `20260821222502_import_pipeline_fondations.sql`, `20260821222616_import_pipeline_publication_atomique.sql`, `20260830110237_inventaire_decenium_snapshots_fondation.sql`, `20260830111849_inventaire_decenium_snapshot_lignes_etape2.sql`, `20260830224649_inventaire_stock_localise_releves.sql`, `20261117020430_tarif_registres.sql`, `20261118120000_tarif_anomalies_verifications.sql`, `20261121120000_dates_courtes_lot1.sql`, `20261122120000_dates_courtes_lot5.sql`, `20261123100000_dates_courtes_gtin14.sql`, `20261201100000_produits_s2.sql` (`produits_norm_nom`), `20261202120000_import_remplacer_periodes_manager.sql`, `20261219120000_stock_rapprochement.sql`, `20261219130000_stock_rapprochement_articles.sql`, `20261222120000_controle_catalogue_base.sql`, `20261222130000_controle_catalogue_identifier.sql`.
Moteurs et pages lus le 23/12 (2.4) : `nexus-stock.js`, `nexus-stock-moteur.js`, `nexus-conseiller.js`, `nexus-produits-vues.js`, `nexus-produits-mesure.js`, `nexus-achats-moteur.js`, `nexus-periodes.js`, `nexus-optima-controle-stock.js`, `nexus-cockpit-stock-v3.js`, `nexus-radar-stock-v3.js`, `NEXUS-Produits-v1.html`, `20260831102954_nexus_stock_etat_v3_transferts_localises.sql`, `20261125180000_rls_lot3_vues_security_invoker.sql`.
Modules et pages : `nexus-controle-catalogue.js`, `nexus-dates-courtes-donnees.js`, `nexus-import-moteur.js`, `NEXUS-Inventaire-Manager-v1.html` (fonction de normalisation seulement).
Documents : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, `docs/conception/controle-catalogue-audit-fiche.md`, `docs/conception/controle-catalogue-cc1-contrat.md`, `.claude/skills/nexus-design-experience/SKILL.md`, `outils/controle-catalogue-catalogue-avant.sql` (forme des requêtes de mesure).
