# Fiche de conception : CONTROLE-CATALOGUE, phase 1 (audit et propositions)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 pour la forme de la fiche, 12.4 « un seul calcul, une seule voix », 12.3 pour les états de donnée). Demande : le gérant, relayée par Guardian sur #409 (commentaire 7919283974). Station concernée : le site pilote. Inventaire annuel du site pilote : mercredi 23/12.

**Cas A à G.** Les sept cas du scan sont ceux **définis par le gérant** (commentaire de Guardian du 21/12, 7922805505), repris à l'identique en section 6.0. Ils ne sont plus une lecture de l'auteur.

**Nature du document.** Documentation seule. Aucun code, aucune migration. Une maquette statique est livrée sous `docs/conception/maquettes/` (section 6). Arbre lu : `origin/production` au moment de la rédaction. Aucune base, aucun outil Supabase, aucune lecture de Production, aucun chiffre réel du catalogue, des stocks ou des ventes. Tout ce qui ne peut pas être établi par la lecture du dépôt est écrit **À VÉRIFIER** ou renvoyé à la section 9 (demandes de mesure à Guardian). Les fiches de conception de #669, #672 et #674 sont sur les branches de leurs PR (brouillons ouverts, non fusionnés) : elles ont été lues sur ces branches et comparées à ce que le code de `production` fait (section 1.6).

**Plan.** 0 résumé, 1 audit de l'existant, 2 briques réutilisables et manques, 3 conflits avec les règles en vigueur, 4 architecture proposée, 5 lots, 6 maquette et parcours, 7 décisions du gérant, 8 estimation avant le 23/12, 9 demandes de mesure, 10 limites, annexe des fichiers lus.

## 0. Résumé

1. **Il n'existe qu'un seul écran qui lit un code-barres : le relevé Dates courtes** (`NEXUS-Dates-Courtes-Releve-v1.html`). `NEXUS-Scanner-v1.html` (Scanner NEXUS, analyse de marge) et `NEXUS-Scanner-Stock-v1.html` (Scanner Stock, analyse de stock) sont des modules d'analyse : aucun accès caméra, aucune lecture de code. Les deux sont `retire:true` dans `nexus-navigation.js` depuis le 17/12 : hors menu, hors recherche, mais leurs fichiers restent servis (aucune garde de retrait dans la page, seulement la garde gestion et forfait).
2. **La connexion par QR n'existe pas dans le dépôt.** La connexion est « prénom + code PIN » (`NEXUS-Login-v1.html`, fonction serveur appelée par `fetch`). Aucun écran de connexion ne lit de QR. À clarifier avec Guardian ou le gérant (décision D12), ce document ne suppose rien.
3. **La lecture de code est écrite en ligne dans la page du relevé** (une centaine de lignes de JavaScript : caméra, `BarcodeDetector`, repli ZXing chargé depuis un CDN, douchette, règles GTIN). Aucun module partagé. Quatre épreuves exécutent ce script en ligne (`test_dates_courtes_releve_gtin14`, `_lot2`, `_lot2_1`, `test_dates_courtes_scan_ios_lot2_2`) et deux autres lisent la page (`_ios_rendu`, `_ios_saisie`) : le réutiliser sans toucher à Dates courtes demande une extraction soigneuse, ou une page nouvelle qui n'en copie pas la logique.
4. **Il n'y a pas d'identité d'article partagée entre Produits et Dates courtes.** Ils lisent la même table d'import (`products`) mais gardent chacun leur clé : Dates courtes stocke un EAN normalisé (8 ou 13 chiffres, clé juste) ou un libellé normalisé, sans lien vers `products` ni vers la liste maîtresse de l'Inventaire. Sept clés d'identification coexistent (section 1.3). Aucune n'est confirmée par un humain sauf les liens manuels (gérant, section 1.6) et les rattachements « même produit que » de Dates courtes (manager et gérant).
5. **Les règles EAN existent en quatre versions** : `gtin14` (SQL et JavaScript, Produits et relevé), `dates_courtes_normaliser_ean` (SQL), `normaliserCodeBarresImport` et `normaliserCodeBarresVentes` (JavaScript, retirent **tous les zéros initiaux**). La dernière contredit la règle 7 du gérant (zéros initiaux préservés) et le dépôt la documente déjà comme « à arbitrer ».
6. **Proposition d'architecture** : le mode du scanner vient de l'endroit d'où on le lance ; les observations de scan et les anomalies vivent dans **deux tables dédiées, en ajout seul**, sans aucune colonne de quantité, séparées de Dates courtes, de l'Inventaire et du moteur Risques ; les statuts sont des événements, et « vérifiée par import » est posé par le serveur, jamais par une personne. La migration se discute (section 4.4), rien n'est écrit.
7. **Avant le 23/12 : le lot complet n'est pas sûr, je ne le recommande pas.** Variante recommandée : une extraction de la liste des anomalies détectables dans les imports, remise au gérant hors NEXUS (aucun code) ; en second choix, une liste bureau en lecture seule, sans scanner et sans statut, dont la livraison avant le 23/12 n'est pas garantie (section 8). On ne touche pas à Dates courtes.

## 1. Audit de l'existant

### 1.0 Pièges de vocabulaire

Quatre sens du mot « scanner » et plusieurs sens du mot « contrôle » coexistent. La phase 1 les nomme pour que la suite ne les mélange pas.

| Mot | Ce que c'est dans NEXUS | Fichiers |
|---|---|---|
| Scanner NEXUS | analyse des marges (anciennement Marge+), retiré du menu | `NEXUS-Scanner-v1.html` |
| Scanner Stock | analyse des écarts de stock et recomptages, retiré du menu ; **écrit** `controles_stock` (quantité comptée) | `NEXUS-Scanner-Stock-v1.html` |
| Scanner tarifaire | espace d'anomalies de prix dans Produits (vue « scanner ») | `nexus-scanner-tarifaire.js`, `nexus-politique-tarifaire.js`, `NEXUS-Produits-v1.html` |
| Scanner de code-barres | lecture caméra ou douchette | seulement `NEXUS-Dates-Courtes-Releve-v1.html` |
| Contrôle inventaire | écran manager de l'inventaire (comptages, écarts) | `NEXUS-Inventaire-Manager-v1.html` |
| Contrôle du stock avant réassort | ligne d'Optima : produits qui n'ont qu'un stock théorique | `nexus-optima-controle-stock.js` |
| Suivi des contrôles DLC | lecture seule de Dates courtes pour la gestion | `dates_courtes_suivi_controles` |

Conséquence : le nom « Contrôle catalogue » est libre, mais son parcours mobile ne doit pas s'appeler « scanner » dans l'interface sans précision, et ne doit rien écrire dans `controles_stock`.

### 1.1 Les trois écrans de scan : verdict

| Écran | Ce qu'il est | Lit un code | Caméra | Tables et RPC lues ou écrites | Servi |
|---|---|---|---|---|---|
| `NEXUS-Scanner-v1.html` | Analyse de marge. Garde : gestion et forfait Professional. | Non | Non | touche `produits_appel`, `journal_decisions`, `marge_exceptions`, `products` ; écritures lues dans le code : `journal_decisions` (insert), `mission_catalog` (upsert), `mission_assignments` (insert) | `retire:true` (17/12). Fichier présent, atteignable par URL pour la gestion Professional. |
| `NEXUS-Scanner-Stock-v1.html` | Analyse de stock et recomptages. Garde : gestion. | Non | Non | lit `stock_releves`, `products`, `controles_stock` ; écritures lues dans le code : `controles_stock` (insert), `stock_sante_historique` (insert) | `retire:true` (17/12). Même remarque. |
| `NEXUS-Dates-Courtes-Releve-v1.html` | **Le seul scanner de code-barres.** Page employé : tournées de relevé de dates. Garde de page : connexion seule ; les droits sont dans les fonctions serveur. | Oui : EAN-8, EAN-13, UPC-A, UPC-E, Code 128, ITF, GS1 (01)(17) | Oui (`getUserMedia`, `BarcodeDetector`, repli ZXing 0.21.3 chargé depuis un CDN), douchette, saisie, recherche par nom | RPC `dates_courtes_rechercher_produit`, `dates_courtes_creer_tournee`, `dates_courtes_enregistrer`, `dates_courtes_lire_tournees`, `dates_courtes_terminer_tournee`, `dates_courtes_annuler_tournee`, `dates_courtes_renommer_tournee` ; tables `dates_courtes_releves`, `_corrections`, `_retraits`, `_demandes_correction` | Oui : module `mod-dates-courtes-releve` du registre, **hors menu latéral** (groupe nul), présent dans la recherche des managers ; le chemin d'accès des employés est **À VÉRIFIER** |

Ce que les trois partagent : la garde `nexusRequireAuth`, les composants de page (`nexus-auth.js`, `nexus-icones.js`, `nexus-desktop.js`), la table `products` en lecture. **Ils ne partagent aucun code de scan.** Les deux scanners d'analyse n'ont rien à offrir à un contrôle terrain, et les rouvrir contredirait le retrait du 17/12.

Autres usages de la caméra, sans lecture de code : le Pointage (photo, `NEXUS-Pointage-v1.html`) et le jaugeage (`nexus-camera-page.js`, caméra en page et réduction de photo, partagée). Ils montrent qu'un module de caméra en page existe déjà, mais il ne lit pas de codes.

**Aucun scan dans l'Inventaire employé** : `NEXUS-Inventaire-v1.html` ne contient ni `getUserMedia`, ni lecture de code, ni mention de douchette (recherche lue : la page compte à partir de la liste des produits suivis). Un scan de contrôle catalogue n'aurait donc, aujourd'hui, aucun équivalent à côté de l'inventaire.

**Verdict.** Le service commun ne peut être que le scanner du relevé Dates courtes, après extraction de sa logique (ou en l'appelant avec un mode). La décision D1 propose les options.

### 1.2 Connexion par QR : où est-elle ?

Recherche dans le dépôt (fichiers HTML, JS, SQL, JSON, Markdown) : aucun écran, aucune fonction, aucune migration de connexion par QR. `NEXUS-Login-v1.html` envoie un prénom et un code PIN à une fonction serveur, puis `setSession`. Les occurrences de « QR » trouvées sont étrangères à la connexion (un lien Instagram sur `index.html`, un nom de variable dans une épreuve de photo, un commentaire de migration FDJ qui nomme « code-barres/QR lu » pour une méthode de mouvement). **Conclusion : le QR de connexion du téléphone évoqué dans la règle 2 du gérant n'est pas un objet de ce dépôt.** Ce peut être un geste hors NEXUS (un QR qui ouvre l'adresse de l'application) ou un projet. À préciser (D12). Dans tous les cas, la règle 2 est respectée : la lecture du code de la marchandise et l'ouverture de session restent deux choses séparées.

### 1.3 Identité d'article : sept clés, aucune partagée

| # | Où | Clé d'identification | Stable ? | Qui la confirme |
|---|---|---|---|---|
| 1 | `products` (ventes importées, par période) | pas d'identité par ligne (nouvel `id` à chaque période) ; clé fonctionnelle d'import : code-barres sans zéros initiaux, sinon désignation normalisée (`cleMetierVentes`) | non par ligne | personne : l'import ; alias manuel `import_product_aliases` (désignation brute vers canonique) |
| 2 | `stock_releves` (stock théorique importé) | `article` + `code_barres` (nullable) + `categorie` (nullable) + date de relevé | non | personne ; un commentaire de migration du 18/12 note que les relevés du site pilote ne portaient pas de code-barres (non revérifié ici, **À VÉRIFIER**) |
| 3 | `inventaire_zone_produit` (liste maîtresse des articles suivis par l'Inventaire) | `id` stable, `designation` unique par site, `code_barres` en copie souple, catégorie NEXUS et zone | oui | la gestion, par l'écran Paramètres Inventaire (qui exactement : À VÉRIFIER) |
| 4 | Dates courtes | EAN normalisé (8 ou 13 chiffres, clé mod-10 juste) sinon libellé normalisé ; clé de groupe `site|E|ean|date` ; correspondances résolues jusqu'à 20 maillons ; sans lien vers 1, 2 ou 3 | non (texte) | rattachement « même produit que… » (`dates_courtes_correspondances`) posé par manager, gérant ou créateur autorisé |
| 5 | Scanner tarifaire | `tarif_cle_reference` : `cb:` + code brut sinon `lib:` + désignation en minuscules | non | `tarif_rattachements` (famille commerciale) |
| 6 | Produits (moteur S2) | désignation normalisée par `produits_norm_nom` (espaces réduits, casse conservée), nature déclarée par le gérant (`produits_nature_reference`) | non | déclaration du gérant |
| 7 | Liens produit suivi vers article du stock (STOCK-RAPPROCHEMENT-2) | `produits_norm_nom(article)` unique par site ; **seulement pour un produit SANS code-barres** | oui | **le gérant du site ou le créateur autorisé** (insertion et suppression) ; manager en lecture |

**Réponse à la question posée.** Produits et Dates courtes partagent la **source** (`products`, export Decenium) mais pas l'identité : la recherche de produit de Dates courtes (`dates_courtes_rechercher_produit`) lit `products` par EAN normalisé ou par morceau de nom, rend un libellé, un EAN et un rayon, puis le relevé stocke l'EAN ou le libellé normalisé. Produits cherche en JavaScript par sous-chaîne et par `gtin14`. Un code trouvé par l'un n'est pas relié, dans les données, au même code trouvé par l'autre.

Autre précision : `products` n'est pas un catalogue. C'est une table d'imports périodiques de ventes ; le dépôt contient même un script de réparation prévu pour des périodes qui se recouvrent (`supabase/repairs/20261112_nettoyage_doublons_products.sql`). Un détecteur de doublons qui lirait `products` sans tenir compte de la période produirait de faux doublons.

### 1.4 Produits

`NEXUS-Produits-v1.html` (environ 3000 lignes), gestion seulement (`nexusRequireGestion`). Organisé en vues à tuiles (`VUES` : produits, ventes, marges, à revoir, stocks, promo, dormants, scanner tarifaire). Lectures : `products` (colonnes `categorie, article, ca, marge, prix_achat, prix_vente, tva, quantite, periode_debut, periode_fin, code_barres`), `stock_releves`, `inventaire_zone_produit`, `inventaire_comptages`, `campagnes_nexus`, `import_batches`, `tarif_anomalies_verifications`. Calcul dans le moteur pur `nexus-produits-mesure.js` (la page ne calcule pas). Le moteur S2 (migration `20261201100000_produits_s2.sql`) pose la lecture de `produits_perimetre` au manager et au gérant seulement.

Sert de précédent à trois points : (1) **le cycle « anomalie, vérification, réévaluation à l'import suivant »** existe déjà côté tarifs (`tarif_anomalies_verifications` et `tarif_anomalies_reevaluations`, migration `20261118120000`) avec l'empreinte du fichier et `import_batch_id` ; (2) la déclaration de nature par le gérant (`produits_nature_reference`) ; (3) le gabarit d'espace avec vues à tuiles où « Contrôle catalogue » s'insérerait.

### 1.5 Dates courtes (relevé et liste)

Modèle de données : migration `20261121120000_dates_courtes_lot1.sql` et suivantes (`lot2_recherche`, `gtin14`, `lot3_suivi`, `lot5`, `poste_du_jour`, `cloture_auto_24h`). Tables en ajout seul : `dates_courtes_tournees`, `_releves`, `_corrections`, `_retraits`, `_demarques`, `_correspondances`, `_acces_caissier`, `_certifications`, `_demandes_correction`. Droits par fonctions : `dates_courtes_operer()` (renfort, manager, gérant, créateur autorisé), `dates_courtes_gestion()` (manager, gérant, créateur autorisé), `dates_courtes_caissier_autorise()` (caissier, seulement si l'accès caissier est ouvert pour la station) ; **le droit suit le poste du jour** (migration `20261124140000`), le pompiste n'a jamais accès. Certification d'une tournée par manager ou gérant ; un geste reçu après certification la fait repasser à « à certifier ». Clôture automatique à 24 h.

Page liste (`NEXUS-Dates-Courtes-v1.html`) : gestion. RPC `dates_courtes_prevention_pertes`, `dates_courtes_suivi_controles`, `dates_courtes_certifier_tournee`, `dates_courtes_demander_correction`, `dates_courtes_annuler_tournee`. Alertes lues par Cockpit (`nexus-dates-courtes-donnees.js`).

**Ce que cela impose à CONTROLE-CATALOGUE** : un scan de contrôle catalogue ne doit jamais s'écrire dans une table `dates_courtes_*` (cela rouvrirait une certification), ne doit pas dépendre du droit « poste du jour » de Dates courtes pour d'autres rôles, et ne doit pas ralentir la RPC de recherche de produit utilisée par une tournée en cours (règle 3 du gérant).

### 1.6 Optima, stock théorique et liens manuels (#669, #672, #674)

**Moteur de stock.** `nexus-stock-moteur.js` lit la RPC `nexus_stock_lire_etat` (la fonction de données `nexus_stock_lire_etat_donnees(p_site)` est celle que remplacent les migrations de rapprochement ; le lien exact entre les deux n'a pas été relu) : deux vérités séparées, stock réel (comptages Inventaire) et stock théorique (import Decenium), jamais additionnées. Le produit y est le **produit suivi** (`inventaire_zone_produit.id`). `estAControlerAvantReassort` rend « à contrôler » si la nature du stock de référence est théorique (la page ne calcule pas le nombre).

**Rapprochement (#669, migration `20261219120000`).** La fonction rattache un produit suivi à un relevé de stock par code-barres, par les noms d'articles des ventes portant ce code-barres (état `code_barres_ventes`), ou par nom normalisé. États de la clé `rapprochement` : `code_barres`, `code_barres_ventes`, `ambigu`, `nom`, `aucun`, puis `liste_articles` et `liste_absente` (migration `20261219130000`). **« Ambigu » : le code des ventes mène à au moins deux noms distincts d'articles, chacun présent dans l'export ; aucun stock importé n'est rendu.** Pas de ressemblance floue.

**Liens manuels (#672 et #675, migration `20261219130000`).** Table `stock_rapprochement_articles` : lien entre un produit **sans code-barres** et un ou plusieurs articles du dernier export de stock. Un déclencheur refuse le lien d'un produit qui porte un code-barres ou d'un autre site. Insertion et suppression : gérant du site ou créateur autorisé ; lecture : manager et gérant ; aucune mise à jour. Écran : `nexus-stock-liens-articles.js` dans Paramètres Inventaire. Aucune ressemblance de nom dans la construction ou le tri de la liste.

**Optima (#674).** `nexus-optima-controle-stock.js` affiche « n produits à contrôler avant réassort », avec un dépli. Aucun calcul dans la page, phrases dans `nexus-vocabulaire-stock-controle.js`. Optima lit `products` (colonnes catalogue du mode 1) et le moteur de stock ; il n'écrit aucun catalogue.

**Lecture des fiches de conception (ajout du 21/12).** J'ai lu `docs/conception/stock-rapprochement-fiche-conception.md` (#669), `stock-rapprochement-2-fiche-conception.md` (#672), `stock-rapprochement-2-ecran-fiche-conception.md` (#675, PR fermée, non lue en détail) et `optima-controle-stock-fiche-conception.md` (#674) sur leurs branches. Ces trois PR (#669, #672, #674) sont des brouillons ouverts, non fusionnés ; le code qu'elles décrivent est pourtant dans `production` (migrations `20261219120000` et `20261219130000`, modules `nexus-stock-liens-articles.js` et `nexus-optima-controle-stock.js`), ce que j'ai vérifié par présence des fichiers seulement.

**Écart avec ma reconstitution : aucun contresens, quatre précisions.**
1. **`ambigu`** : ma phrase était trop large. La fiche exige au moins deux noms distincts, chacun présent dans l'export (corrigé ci-dessus).
2. **Droits d'écriture des liens** : la fiche #672 dit « gérant du site seulement ». Les politiques de la migration `20261219130000` autorisent en plus le créateur autorisé (insertion, suppression, lecture). Ma lecture (gérant ou créateur autorisé) suit le code ; la fiche est plus étroite que ce qui est déployé. **À signaler à Guardian** : écart documentaire, pas un défaut démontré.
3. **Décisions du gérant sur #672** que je n'avais pas : aucun amorçage et aucun rapprochement par ressemblance de nom ; modèle « plusieurs articles par produit » mais presque tous les liens sont d'un pour un ; règle de date « dernier export ». Elles contraignent directement les cas D et E (6.0, D14).
4. **#669 établit que l'export de stock ne porte aucun code-barres** (constat de Guardian, chiffre non repris). Je ne l'avais pas : cela conditionne le « lien fiable » du cas F (6.0). La fiche #674 propose la fonction `aControlerAvantReassort` dans le moteur de stock ; elle existe dans le code (avec `estAControlerAvantReassort`).
Ce que la fiche #674 ne dit pas et que j'ai lu dans le code : qu'Optima lit `products`. Cette phrase reste une lecture de code.

**Conséquence.** Le lien manuel existant a un périmètre étroit (produit sans code-barres, article de stock, gérant seul). La règle 5 du gérant (« seul le gérant confirme un lien manuel entre un produit NEXUS et un article Decenium ») est déjà appliquée à cet objet. Un « lien manuel » du Contrôle catalogue devrait **réutiliser cet objet** quand il s'agit du même lien, pas en créer un second.

### 1.7 Imports Decenium

Aucune écriture vers Decenium n'existe dans le dépôt. Les données entrent par **fichier manuel** (Excel ou CSV, `NEXUS-Import-v1.html`, `nexus-import-moteur.js`, `nexus-import-donnees.js`), jamais par connecteur : les tables `raw_products` et `normalized_products` sont réservées à un futur connecteur, accès `service_role` (commentaire de la migration `20260821222502_import_pipeline_fondations.sql`).

Pipeline : `import_batches` (intentions `ventes_catalogue`, `stock_theorique`, `panier_moyen`, `campagne` ; statuts jusqu'à `published` et `superseded`), `import_rows_raw` (brut immuable), `import_row_results` (verdict par ligne : `nouvelle`, `connue_identique`, `connue_modifiee`, `doublon_fichier`, `rejetee` ; **colonne `valeurs` en JSON avec catégorie et code-barres de chaque ligne**), `import_quality_reports` (dont `references_inconnues`), `import_product_aliases`, `import_audit_log`, `import_remplacements`. Lecture : manager et gérant du site.

Champs mappés : catégorie, article, quantité (théorique pour le stock), code-barres, et pour les ventes prix d'achat, prix de vente, TVA. **Pas de stock par emplacement, pas de famille ni sous-famille séparées, pas de fournisseur** dans ce que l'import lit (les synonymes de colonne `famille` et `rayon` sont ramenés au champ unique `categorie`).

Deux transformations de NEXUS sur la catégorie, qui touchent la notion de « catégorie officielle » (règle 6) :
- une ligne sans catégorie reçoit la valeur littérale **`Non classé`** à l'import (`NEXUS-Import-v1.html`) ; la colonne `products.categorie` est `NOT NULL` (schéma de base `20260101000000_baseline_pre_existing_schema.sql`) ;
- `corrigerCategorie` remplace la catégorie par `CBD` pour tout article dont le nom contient « cbd » (règle du 15/07/2026, écrite en dur dans `nexus-import-moteur.js` et dans `NEXUS-Import-v1.html`).

**Conséquence pour « Correction vérifiée par import ».** Le dépôt conserve déjà, par import, la valeur de chaque ligne (`import_row_results.valeurs`) : vérifier qu'une correction est « observée » est une **lecture** de l'import publié suivant, sans stockage supplémentaire de la donnée Decenium. Limite : la catégorie lue par NEXUS est celle **après** `Non classé` et `CBD`.

### 1.8 Catégories et emplacements

Trois notions de catégorie, qui ne se recouvrent pas :
1. **Catégorie Decenium** : texte libre dans `products.categorie` et `stock_releves.categorie` (aucune table de référence des catégories Decenium dans le dépôt).
2. **Catégorie NEXUS de l'Inventaire** : `inventaire_categories` (id, nom, actif, ordre), liée aux produits suivis par `categorie_id`.
3. **Famille commerciale des tarifs** : `tarif_familles` et `tarif_rattachements` (portée rayon ou référence).

Emplacements : `inventaire_zones` (deux codes, `piste` et `boutique`), `inventaire_categories_zones_stock` (catégorie vers zone), `inventaire_stock_localise_releves` (quantités par produit et par zone, écran `NEXUS-Stock-Localise-v1.html`). **Pas de rayon ni d'étagère** : le seul « emplacement » modélisé est piste ou boutique. Cela borne ce que le Contrôle catalogue peut dire de la phrase « référence identifiée ne signifie pas que tous ses emplacements ont été contrôlés ».

Règle de rayon hors catalogue : `estProduitNonRayon` (`nexus-stock.js`) exclut les articles « acompte », les cartes prépayées, Transcash et PCS ; l'article de caisse `ACOMPTE` est aussi exclu du catalogue par le moteur Produits (décision du gérant du 15/11/2026, d'après `docs/conception/s2-produits-audit-legitimite.md`). Ces exclusions sont à réutiliser.

### 1.9 Moteur Risques

`nexus-risques-moteur.js` (qualification en quatre niveaux : anomalie à expliquer, signal faible, exposition, risque avéré), `nexus-risques-donnees.js`, table `nexus_risk_signals` avec `statut_risque` (actif, en traitement, sous surveillance, non évalué, résolu) et `etat_observation` (cause présente, aggravation, amélioration, normale observée, données insuffisantes, mesure absente), migrations `20261128150000`, `20261129120000`, `20261204150000` (états et délais). Aujourd'hui le moteur qualifie la marge par catégorie et l'écart de caisse ; l'en-tête de `nexus-risques-moteur.js` dit que « Stock, Carburant, FDJ suivront ». **Aucun signal de catalogue** n'existe.

Un signal de catalogue n'est pas un risque : mêmes mots (« anomalie ») mais autre cycle de vie (les six statuts du gérant) et autre portée (qualité de l'identification, pas exposition à une perte). Voir 3.5.

### 1.10 Contrôle inventaire (à préserver)

`NEXUS-Inventaire-Manager-v1.html` (gestion et forfait Professional), `NEXUS-Inventaire-v1.html` (comptage employé), `NEXUS-Parametres-Inventaire-v1.html`, `nexus-inventaire-*.js` (plus de trente modules). Ce que le code établit :
- **Contrôle quotidien par quart** (comptages ouverture, intermédiaire, clôture, recomptage manager), avec revue du manager à fréquence réglable (`reviewFrequency` : quotidien, hebdomadaire, mensuel, exception).
- **Plan de comptage tournant** (`inventaire_plans_comptage`, `inventaire_plan_items`, jours de rotation par catégorie), consommé comme réservoir par la rotation intelligente et les missions (`NEXUS-Audit-Convergence-Inventaire-V2.md`).
- Tables : `inventaire_zone_produit`, `_comptages`, `_mouvements`, `_alertes` (statut ouverte, en cours, résolue, ignorée), `_rapprochements`, `_quarts`, `_decenium_snapshots` et `_snapshot_lignes`, `_corrections`, `_ventes_import`, `_regles_produit`, `_seuils`.
- **Aucun « inventaire annuel » n'existe dans le code** (aucune occurrence de campagne exhaustive ou d'inventaire annuel dans les écrans et modules d'inventaire). Le quotidien et le tournant existent ; l'annuel n'est pas un mode NEXUS aujourd'hui. Les trois opérations que distingue le gérant sont donc : deux existantes (quotidien, tournant) et une **sans support dans le code** (annuel).
- Decenium reste l'outil de saisie et de régularisation : l'écran `NEXUS-Inventaire-Manager-v1.html` lit des exports (Photo Decenium, snapshots) et n'écrit rien dans Decenium.

Cinq réglages d'inventaire étaient notés « inertes » dans l'audit de convergence du 30/08 (stockés, consommés par aucun moteur ; état actuel non revérifié) : cela ne change rien ici mais confirme qu'il ne faut pas brancher le Contrôle catalogue sur un réglage dont personne ne lit la valeur.

### 1.11 Règles de code-barres présentes

| Règle | Où | Ce qu'elle fait |
|---|---|---|
| `gtin14` (SQL) | migration `20261123100000_dates_courtes_gtin14.sql`, fonction `public.gtin14(text)` | chiffres seuls, longueurs 8, 12, 13, 14, complétées à 14 par des zéros à gauche, clé mod-10 contrôlée, sinon `null`. 9 à 11 chiffres : jamais complétés. Sert au **rapprochement seulement**, rien n'est réécrit. |
| `gtin14` (JS) | `NEXUS-Produits-v1.html`, `NEXUS-Dates-Courtes-Releve-v1.html` | même règle. Le relevé enregistre la forme EAN-13 (UPC-A = zéro + 12 chiffres ; GTIN-14 commençant par 0 = ses 13 derniers chiffres ; GTIN-8 inchangé) ; un GTIN-14 sans zéro en tête (colis) reste provisoire. |
| `dates_courtes_normaliser_ean` (SQL) | lot 1 Dates courtes | n'accepte que 8 ou 13 chiffres à clé juste ; un UPC-A (12 chiffres) n'est pas normalisé. |
| `normaliserCodeBarresImport` | `nexus-import-moteur.js` | retire espaces **et tous les zéros initiaux** ; sert de clé d'import `cb:`. |
| `normaliserCodeBarresVentes` | `NEXUS-Inventaire-Manager-v1.html` | même retrait de zéros ; rapprochement ventes et inventaire. |
| `tarif_cle_reference` | migration `20261117020430` | `cb:` + code brut, sinon `lib:` + nom en minuscules. |

La note `docs/dates-courtes/gtin14-normalisation.md` classe elle-même l'alignement de l'Inventaire et de l'Import sur `gtin14` comme « lot ultérieur, à arbitrer ». **État d'application de `gtin14(text)` en Production : À VÉRIFIER** (la note le décrivait « sur Test seulement » à sa date).

### 1.12 Droits comparés

| Action | Dates courtes (relevé) | Liens manuels de stock | Import | Inventaire manager |
|---|---|---|---|---|
| Lire | renfort, manager, gérant, créateur autorisé ; caissier si accès ouvert | manager, gérant | manager, gérant | gestion et Professional |
| Écrire | idem, et pas de pompiste ni de vacataire | **gérant, créateur autorisé** | manager, gérant | gestion |
| Confirmer | manager, gérant (certifier, rattacher) | gérant | n/a | n/a |

## 2. Briques réutilisables, et ce qui manque vraiment

**Réutilisable tel quel (aucun nouveau code de calcul).**
- Lecture de ce que Decenium a dit : `import_row_results.valeurs` et `import_batches` (publication, `fichier_hash`, `date_releve`).
- Règle de code : `gtin14` (SQL) comme forme de rapprochement unique ; `classerCode` et `analyserCode` du relevé pour la classe d'un code lu (ok, logistique, incomplet, clé invalide, refusé).
- États de rapprochement du moteur de stock (`ambigu`, `code_barres_ventes`, `aucun`, `liste_articles`, `liste_absente`) comme source de « correspondance ambiguë » côté stock.
- Exclusions hors rayon : `estProduitNonRayon`, `ARTICLES_CAISSE_HORS_CATALOGUE`, déclarations de nature du gérant (`produits_nature_reference`).
- Stock théorique négatif : `causeProbableStockNegatif` (le dépôt dit déjà « pas systématiquement une erreur », ce qui s'accorde à la règle 8).
- Modèle de cycle « vérifié, réévalué à l'import suivant » : `tarif_anomalies_verifications` et `tarif_anomalies_reevaluations`.
- Liens manuels de stock (`stock_rapprochement_articles`), droits et déclencheur.
- Gabarit d'écran : vues à tuiles de Produits, composants de la charte, caméra en page (`nexus-camera-page.js`) si la lecture de code doit partager le flux.

**Ce qui manque vraiment.**
1. Un module partagé de **lecture de code** (aujourd'hui en ligne dans une page).
2. Un lieu de **stockage des observations de scan** sans quantité (rien d'équivalent : `dates_courtes_releves` porte des quantités et des dates limites ; `inventaire_comptages` porte des quantités).
3. Un lieu de **stockage des anomalies et de leurs statuts** (rien d'équivalent pour le catalogue : `inventaire_alertes` est lié aux quarts d'inventaire, `nexus_risk_signals` au moteur Risques).
4. Une **règle de détection** par type d'anomalie, écrite une fois.
5. Une **liste des corrections** pour le gérant (la forme d'export n'existe pas pour le catalogue ; l'export de Dates courtes est réservé à ses propres données).
6. Une **liste déclarée des codes internes légitimes** (règle 7) : seules existent les déclarations de nature, dont on ne sait pas si elles couvrent ce besoin (D9).
7. Une **source de catégories proposées** (règle 6) : aucune table de catégories Decenium ; à construire à partir des valeurs distinctes des imports.

## 3. Conflits avec les règles métier en vigueur

3.1 **Droits.** Le scanner du relevé est réservé à renfort, manager, gérant et créateur autorisé (caissier si accès ouvert, jamais pompiste ; droit selon le poste du jour). Un contrôle terrain ouvert à d'autres postes ne peut pas passer par `dates_courtes_rechercher_produit`, dont le refus `droit_refuse` est écrit pour Dates courtes. Il faut soit la même population (recommandé en lot 1), soit une fonction de recherche dédiée au catalogue. Ne pas élargir les fonctions de Dates courtes (règle 3).

3.2 **Certification.** Dates courtes certifie des tournées de relevé de dates ; une écriture reçue après certification la fait repasser à « à certifier ». Aucune observation de catalogue ne doit s'écrire dans ces tables. Une observation de catalogue ne certifie rien du stock (règle 4 du bloc « inventaires »).

3.3 **Rapprochement.** Le moteur de stock a déjà un état `ambigu` et un lien manuel gérant. Un second moteur de rapprochement est interdit (règle 2). Les deux ambiguïtés à ne pas confondre : (a) un même code pour plusieurs articles dans la même période d'import de ventes (détectable dans les imports) ; (b) plusieurs articles du stock qui portent le même nom ou le même code (état `ambigu` du moteur de stock).

3.4 **Rôle du gérant dans les liens.** Dates courtes laisse le manager rattacher (« même produit que… ») ; les liens de stock sont réservés au gérant. Le Contrôle catalogue ne doit pas écrire dans `dates_courtes_correspondances`, et tout lien produit-article reste confirmé par le gérant seul (règle 5), y compris si un manager scanne.

3.5 **Risques.** Ne pas pousser les anomalies de catalogue dans `nexus_risk_signals` : le vocabulaire (« anomalie à expliquer », « exposition ») et les statuts diffèrent des six statuts du gérant, et le Brief ou le rapport de direction pourraient les présenter comme un risque. Un stock théorique nul ou négatif d'un produit présent est une **incohérence à contrôler**, jamais une perte avérée (règle 8) : à ne jamais convertir en valeur en euros ni en signal de risque dans le lot 1.

3.6 **Contrôle inventaire.** Aucun changement. Pas de lecture ni d'écriture de `inventaire_comptages`, `inventaire_alertes`, `inventaire_corrections` par le Contrôle catalogue. Pas de réutilisation du mot « comptage » ni de la table `controles_stock`. Les modes tournant et annuel ne sont pas touchés (liste en D4).

3.7 **Règle 7 (zéros initiaux, codes internes).** Les normalisations d'import et d'inventaire retirent tous les zéros initiaux : un code interne qui commence par des zéros et un EAN voisin peuvent être confondus. Le contrôle ne doit **jamais réécrire un code** (règle de `gtin14` : rapprochement seulement) et doit afficher le code tel que lu et tel que stocké. Reconnaître un code interne légitime exige une déclaration (D9).

3.8 **Règle 6 (catégories).** La catégorie lue par NEXUS n'est pas toujours celle de Decenium : `Non classé` est ajouté à l'import et `CBD` est imposé par le nom de l'article. Une catégorie « officielle » est donc, au sens strict, la catégorie **de l'import publié**. À écrire telle quelle dans l'interface (D8).

3.9 **Règle 10 (aucun chiffre réel codé en dur).** Les seuils (ancienneté d'un export acceptable pour vérifier une correction, durée de conservation des observations) doivent être des réglages de station ou des constantes sans valeur d'entreprise, jamais le résultat d'une mesure du site pilote.

3.10 **Performance de Dates courtes (règle 3).** `dates_courtes_rechercher_produit` lit `products` par `distinct on` et tri sur les périodes ; une charge de scans de catalogue sur la même fonction ajouterait de la charge à une page utilisée en tournée. Mesure à demander (section 9) avant toute réutilisation.

## 4. Architecture proposée

### 4.1 Mode du scanner : celui de l'endroit où on le lance

Un seul module de lecture de code, un seul écran de scan. Le **mode** vient du point d'entrée, pas d'un réglage ni d'un choix à l'écran :
- lancé depuis la page « Dates courtes, relevé » : mode `dates_courtes` (comportement actuel, strictement inchangé) ;
- lancé depuis « Produits, Contrôle catalogue » : mode `catalogue` ;
- aucun autre mode dans le lot 1 (en particulier aucun mode inventaire : un scan de catalogue ne vaut pas comptage).

Réalisation possible, sans nouveau scanner : (a) paramètre d'adresse ou de contexte lu par le module partagé ; ou (b) une page mince `catalogue` qui charge le module partagé. Le point d'entrée est un lien, jamais une bascule dans la page de relevé. Détail en D1.

### 4.2 Observations de scan (ce qui est vu)

Une **observation** est un fait : « ce code, lu à cet instant, par cette personne, depuis ce mode, a donné ce résultat d'identification ». Propriétés :
- **aucune quantité** (ni colonne, ni valeur par défaut) ; pas de date limite ; pas de lieu plus précis que « boutique » ou « réserve » si le gérant le veut (D7) ;
- code tel que lu, forme `gtin14` calculée, classe du code (ok, logistique, incomplet, clé invalide, refusé), clé d'article au sens de la section 4.5 ;
- résultat d'identification : un article trouvé, plusieurs articles, aucun ;
- ajout seul ; pas de suppression par l'utilisateur ; conservation limitée (D7).

Un produit reconnu et sans anomalie ne demande **aucune confirmation** (règle 9) : l'observation est écrite sans question posée. Un même produit scanné plusieurs fois dans une tournée donne autant d'observations que de scans, mais **au plus une anomalie** par type (4.3).

### 4.3 Anomalies et statuts (ce qui est à corriger)

Une **anomalie** de catalogue est unique par (site, clé d'article, type). Les types suivent les cas du gérant (6.0) : **B** classement potentiellement erroné ; **C** sans catégorie ; **D** code non reconnu (« non identifié ») ; **E** correspondance ambiguë ; **F** produit présent alors que le stock théorique est nul ou négatif ; **G** code-barres atypique. Le cas **A** (reconnu, sans anomalie) ne crée **aucune anomalie** : c'est une observation. Un septième type, **doublon possible**, n'est **pas un cas de scan** : c'est une catégorie de l'écran bureau « Anomalies », détectée dans les imports (4.6), jamais proposée au scan. Le cas « déjà signalé » (variante H de la maquette) est une variante d'affichage, pas un cas ni un type. Une anomalie naît d'une observation de scan **ou** d'une détection dans les imports (4.6), jamais d'une absence de vente (règle 8).

Statuts du gérant, tels quels : **Détecté, Proposition à examiner, Correction approuvée, Correction déclarée appliquée, Correction vérifiée par import, Impossible à vérifier.** Proposition de traitement :
- ce sont des **événements en ajout seul** (qui, quand, de quel statut à quel statut, preuve) : le statut courant est le dernier événement ; rien n'est modifié ni supprimé ;
- Détecté : posé par le serveur à la création ;
- Proposition à examiner : NEXUS propose une catégorie ou un lien ; rien n'est appliqué ; en cas de doute, **aucune proposition** (règle 6) ;
- Correction approuvée et Correction déclarée appliquée : gestes du gérant seul (D6), qui déclare avoir agi **dans Decenium** ; NEXUS n'écrit rien dans Decenium (règle 1) et n'affiche jamais « corrigé » à ce stade ;
- Correction vérifiée par import : posé **par le serveur** à la publication d'un import postérieur à la déclaration, si l'import montre la valeur attendue ; jamais par une personne ; la preuve est l'identifiant du lot (`import_batches.id`, `fichier_hash`) ;
- Impossible à vérifier : posé par le serveur quand l'import suivant ne contient plus l'article, le contient plusieurs fois, ou ne porte pas le champ à vérifier.

Les trois états « approuvée », « déclarée appliquée » et « vérifiée » restent distincts dans le vocabulaire et dans les données : c'est la traduction directe de la règle 4 (observation, proposition, lien confirmé, correction proposée, correction appliquée).

### 4.4 Table nécessaire ou non (la migration se discute, rien n'est écrit)

Options examinées, en prose :
- **A. Deux tables dédiées, en ajout seul** (recommandé) : `observations de catalogue` (faits de scan, sans quantité) et `anomalies de catalogue` avec leurs `événements de statut`. Clé unique d'anomalie ouverte par (site, clé d'article, type). Droits : lecture manager et gérant, écriture des observations par le rôle autorisé à scanner, écriture des gestes de statut par le gérant, états « vérifiée » et « impossible à vérifier » par une fonction serveur seule ; fermées à `anon` ; sans `TRUNCATE` ; mêmes précautions que `pages_consultees` et `stock_rapprochement_articles` (révocations avant octroi, `EXECUTE` des fonctions appelées par les politiques). Aucune colonne générée ni index sur expression appelant une fonction non immuable (piège déjà rencontré sur `pages_consultees`).
- **B. Réutiliser `inventaire_alertes`** : refusé. Les alertes sont rattachées à des quarts d'inventaire et à `inventaire_zone_produit` (qui ne contient que les produits suivis, pas l'ensemble du catalogue) ; leurs statuts (ouverte, en cours, résolue, ignorée) ne sont pas ceux du gérant ; mélanger catalogue et inventaire ferait du Contrôle catalogue un quatrième mode d'inventaire, ce que le gérant écarte.
- **C. Réutiliser `nexus_risk_signals`** : refusé (3.5).
- **D. Réutiliser les tables Dates courtes** : refusé (3.2).
- **E. Aucune table** : possible seulement pour la variante de liste en lecture seule (section 8) : tout est recalculé à chaque ouverture, aucun statut n'est conservé, donc ni « déclarée appliquée » ni « vérifiée par import » ne sont possibles.

### 4.5 Clé d'article proposée

Pas de nouvelle identité (règle 2). Clé de lecture : le `gtin14` quand le code est valide (forme de rapprochement unique), sinon la désignation normalisée avec un préfixe qui dit que c'est un nom, comme `tarif_cle_reference`. La clé sert à dédoublonner les anomalies ; elle n'est ni une clé primaire de produit ni un lien. Un lien produit vers article reste l'objet gérant de la section 1.6.

### 4.6 Détection dans les imports (sans scanner)

Détectable à partir de ce que les imports contiennent, par type :
| Type (cas) | Détectable sans scan | Condition |
|---|---|---|
| C. Sans catégorie | oui | catégorie égale à `Non classé` (valeur d'import), ou vide dans le stock |
| B. Classement potentiellement erroné | partiellement | un même code porte deux catégories différentes dans deux imports du site ; **aucune catégorie proposée** hors de ce cas déterministe (D8) |
| D. Code non reconnu | partiellement | côté imports : article de stock sans code-barres ou à code absent des ventes ; **le « non reconnu » exact est un fait de scan** (le code lu n'existe pas dans le catalogue) |
| E. Correspondance ambiguë | oui | deux articles pour un même code dans la même période d'import (règle de la note GTIN-14) ; état `ambigu` du moteur de stock |
| F. Présent alors que le stock théorique est nul ou négatif | **non** | « présent » est une observation physique : exige un scan ; exige de plus un lien fiable avec l'article de stock (6.0) |
| G. Code-barres atypique | oui | code qui n'est pas un GTIN valide (clé fausse, 9 à 11 chiffres, lettres) hors codes internes déclarés (D9) |
| Doublon possible (catégorie bureau, pas un cas de scan) | partiellement | deux désignations normalisées identiques portant des codes différents dans la même période ; **attention aux recouvrements de périodes** (1.3) |


### 4.7 Dédoublonnage et prudence

- Un produit scanné plusieurs fois dans une tournée : une seule anomalie par type (clé unique ci-dessus).
- Un produit reconnu et sans anomalie : aucune confirmation demandée.
- Stock théorique nul ou négatif : texte « incohérence à contrôler », jamais « perte » ni « erreur », avec les causes possibles déjà écrites dans `causeProbableStockNegatif` (la formule pour presse et recharges parle d'un décalage normal).
- Absence de vente : jamais une preuve d'absence de passage en caisse (règle 8) ; aucune détection ne s'appuie dessus.

## 5. Découpage en lots

| Lot | Contenu | Touche Dates courtes ? | Migration ? |
|---|---|---|---|
| 0 (avant le 23/12) | Extraction hors NEXUS de la liste des anomalies détectables dans les imports (section 8, variante V0) | non | non |
| 1 | Module partagé de lecture de code extrait du relevé (comportement identique, épreuves de Dates courtes inchangées et complétées) ; mode `catalogue` ; identification d'un code lu contre le catalogue de la station ; observations ; **cas A, B, C, D, E** (reconnu sans anomalie, classement potentiellement erroné, sans catégorie, non reconnu avec rapprochement proposé, correspondances multiples) ; catégories de l'import seulement ; remontée des anomalies ; écran bureau « Anomalies » avec la catégorie « doublon possible » détectée dans les imports ; liste des corrections Decenium (lecture et copie) ; statuts jusqu'à « Correction déclarée appliquée » | **oui, par extraction** : c'est le risque principal de ce lot (D1) | oui (4.4, option A) |
| 2 | « Correction vérifiée par import » et « Impossible à vérifier » (fonction serveur à la publication d'un import) ; **cas F** (stock théorique nul ou négatif d'un produit présent), car il exige les observations du lot 1, un lien fiable avec l'article de stock et la date du dernier import de stock | non | oui |
| 3 | **Cas G** (code-barres atypique) : après le lot des règles EAN (D13), pour ne pas figer une règle de zéros initiaux que le gérant n'a pas arbitrée | non | non, ou une fonction de lecture seule |
| 4 | Remontée de la qualité du catalogue vers Optima ou Produits (indicateur) | non | non |
| Hors lots | Modes tournant et annuel : **rien sans arbitrage du gérant** (D4) | non | non |

Ordre recommandé : 0 maintenant, 1 après le 23/12 une fois D1 à D7 arbitrées, puis 2.

## 6. Maquette

**Maquette livrée : [`docs/conception/maquettes/controle-catalogue-2026-12-21.html`](maquettes/controle-catalogue-2026-12-21.html)** (HTML statique autonome, valeurs fictives, aucune donnée réelle, aucun code de production). Elle montre chaque écran en **Jour et en Nuit**, en **375 px** (mobile) et **1280 px** (bureau), avec : entrée de l'espace, écran de scan, recherche par code ou par nom, les réponses des **cas A à G** (plus la variante « déjà signalé »), la fin de tournée, puis les trois sous-espaces du bureau (Anomalies avec filtres simples et un dépli, Contrôle terrain, Corrections Decenium) et les quatre états (chargement, aucune donnée, erreur, donnée non fiable). Les règles du gérant y sont rappelées dans les écrans : aucune quantité saisie, NEXUS n'écrit pas dans Decenium, correction déclarée appliquée par le gérant seul puis vérifiée par import, produit reconnu sans anomalie sans aucune confirmation. L'en-tête de l'espace dans Produits porte le bandeau fourni par le gérant (`assets/controle/controle-banniere-{jour,nuit}-*.webp`, repris des commits `ba1f6b91` et `feb06b32`, non recréé). Jetons `--t-*`, IBM Plex Sans et Mono, rayons de 12 px et 8 px, aucune icône dessinée, aucun tableau.

**Ce que la maquette ne prouve pas.** Son auteur ne l'a pas jugée à l'œil : seules des vérifications de structure ont été faites (aucun débordement horizontal, images chargées, aucune erreur de console, contrastes des jetons calculés). La recette visuelle et cognitive revient à Guardian. Les polices IBM Plex ne sont pas embarquées dans le fichier. Les libellés sont **provisoires** : la liste à valider, à placer ensuite dans le fichier de lexique, est en bas de la maquette.

### 6.0 Les cas A à G, tels que le gérant les définit

Définitions reprises du commentaire de Guardian (7922805505), sans y rien ajouter :

| Cas | Définition du gérant | Ce que l'écran doit dire |
|---|---|---|
| A | Produit reconnu, sans anomalie détectée | désignation, catégorie actuelle, signal vert, scan suivant immédiat ; **ce n'est pas une certification du classement** |
| B | Reconnu mais potentiellement mal classé | catégorie de l'import ; catégorie proposée **seulement si fiable** ; motif bref ; anomalie enregistrée ; la tournée continue |
| C | Produit sans catégorie | défaut affiché ; catégorie existante proposée si possible ; cas soumis au manager ou au gérant |
| D | Produit non reconnu par son code-barres | recherche par désignation ; correspondances potentielles ; rapprochement **proposé** avec une référence existante ; signalement « non identifié » ; **jamais de fiche créée automatiquement** |
| E | Plusieurs correspondances possibles | candidates affichées ; ambiguïté nommée ; aucun rapprochement automatique ; cas soumis à validation |
| F | Produit présent alors que le stock théorique est nul ou négatif | **seulement si** le lien avec l'article est fiable et l'export de stock disponible ; incohérence signalée avec la date du dernier import de stock ; contrôle proposé dans Decenium ; jamais présentée comme une perte ou une erreur |
| G | Code-barres atypique | GTIN/EAN valide, code interne, atypique ou potentiellement erroné ; zéros initiaux et codes internes légitimes préservés |

Conséquences : « doublon possible » n'est **pas** un cas de scan mais une catégorie de l'écran bureau « Anomalies » ; le « déjà signalé » (variante d'affichage dans la maquette, sans lettre) reste une variante d'affichage ; l'ancienne lecture de l'auteur (B sans catégorie, C douteux, D code manquant, E ambiguë, F doublon, G stock nul) était fausse et est supprimée partout.

**Ce que le code impose pour chaque cas** (sans mesure, par lecture) :
- **F : « lien fiable ».** La fiche #669 établit que l'export de stock ne porte pas de code-barres (constat de Guardian, chiffre non repris ici). Le lien produit vers article passe donc par les ventes (`code_barres_ventes`), par le nom, ou par un lien manuel du gérant (`liste_articles`). Je propose de tenir pour **fiable** seulement ces états du moteur de stock, et pour **non fiable** `ambigu`, `aucun` et `liste_absente` : dans ces trois cas, pas de cas F, on dit que le stock théorique n'est pas rapproché. La date du dernier import de stock existe déjà dans le moteur (`stock_theorique_le`).
- **D et E : moteur d'identification propre au catalogue.** La seule recherche de produit par code est `dates_courtes_rechercher_produit` (droits de Dates courtes, 3.1, à ne pas charger). Il faut une lecture dédiée sur `products` par `gtin14`. Pour D, la « recherche par désignation » est une recherche **saisie par la personne**, sans score de ressemblance : la fiche #672 a écarté tout rapprochement par ressemblance de nom (« un article au nom voisin est souvent un autre article »). Les correspondances potentielles sont des candidates listées, jamais choisies par NEXUS ; la confirmation reste au gérant (D14).
- **B : source de catégorie.** La seule catégorie disponible est celle de l'import, déjà réécrite en « Non classé » à l'import et en « CBD » par `corrigerCategorie` selon le nom (1.8). B ne repose donc que sur des faits déterministes (même code, deux catégories dans deux imports). Une catégorie « officielle de Decenium » n'est pas disponible (mesure 6 de la section 9).
- **G : règles EAN.** Les zéros initiaux sont retirés par deux normalisateurs (1.11) ; qualifier « atypique » avant l'arbitrage D13 figerait une règle non arbitrée.

### 6.1 Parcours mobile : scan

1. Entrée : depuis Produits, « Contrôle catalogue », bouton « Scanner un produit ». Écran de scan en plein cadre (caméra, ou douchette, ou saisie du code, ou recherche par nom, comme le relevé).
2. Après lecture, **une seule réponse à l'écran** :
   - **A** : « Produit reconnu », désignation et catégorie actuelle, signal vert, retour automatique au scan, **aucun bouton à toucher** (règle 9) ; aucune mention de certification du classement ;
   - **B** : produit reconnu, classement potentiellement mal classé : catégorie de l'import, catégorie proposée seulement si fiable (sinon rien), motif bref, anomalie enregistrée, bouton « Signaler » si le geste est nécessaire, la tournée continue ;
   - **C** : produit reconnu sans catégorie : défaut affiché, catégorie existante proposée si possible, cas soumis au manager ou au gérant ;
   - **D** : code non reconnu : recherche par désignation (saisie par la personne), correspondances potentielles, rapprochement proposé avec une référence existante, signalement « non identifié » ; aucune fiche créée ;
   - **E** : plusieurs correspondances : candidates affichées, ambiguïté nommée, aucun choix automatique, cas soumis à validation ; le lien reste au gérant ;
   - **F** (lot 2) : produit présent alors que le stock théorique est nul ou négatif, seulement si le lien avec l'article est fiable et l'export de stock disponible : phrase d'incohérence avec la date du dernier import de stock, contrôle proposé dans Decenium, jamais « perte » ni « erreur » ;
   - **G** (lot 3) : code-barres atypique : nature du code (GTIN/EAN valide, code interne, atypique, potentiellement erroné), zéros initiaux préservés.
3. Un produit déjà signalé dans la tournée n'ouvre pas de seconde anomalie : l'écran dit « déjà signalé dans cette tournée » (variante d'affichage, pas un cas).
4. Fin : « Fin des scans » mène à un récapitulatif **en une phrase** et un lien « Voir les anomalies » (pour qui y a droit). Aucune saisie de quantité à aucun moment. Aucune interruption d'une tournée Dates courtes en cours : le contrôle catalogue est un autre parcours, lancé volontairement, jamais un message qui apparaît dans le relevé.

### 6.2 Parcours bureau : trois sous-espaces et filtres simples

Dans Produits, un espace « Contrôle catalogue » (tuile, comme les vues existantes), en gestion seulement :
1. **Anomalies** : liste des anomalies de catalogue, plus de 10 lignes donc recherche, tri et filtres ; filtres simples : type (dont la catégorie « doublon possible », qui n'existe que sur cet écran), statut, catégorie, source (scan ou import) ; 10 premières lignes visibles ; colonnes : produit, type, statut, dernière observation. Une ligne s'ouvre en dépli : ce qui a été vu, la proposition éventuelle, les gestes possibles pour le gérant.
2. **Contrôle terrain** : ce qui a été scanné (observations) : par tournée, par personne, nombre de produits reconnus sans anomalie, nombre d'anomalies. Phrase fixe : « Un scan de contrôle catalogue ne vaut pas comptage. » La couverture est dite en références identifiées, jamais en emplacements contrôlés.
3. **Corrections Decenium** : la liste que le gérant applique **lui-même dans Decenium**, ordonnée, copiable, avec pour chaque ligne le changement attendu et le statut. Boutons du gérant : « Approuver », « J'ai appliqué la correction dans Decenium ». Phrase fixe : « NEXUS n'écrit pas dans Decenium. » Le passage à « vérifiée par import » est dit comme un constat du prochain import, jamais comme un acte de NEXUS.

États à prévoir (référentiel 9) : chargement (squelette), aucune donnée (« Aucune anomalie détectée sur les imports lus » est refusé tant que la lecture n'est pas démontrée complète : dire plutôt ce qui a été lu), erreur discrète avec « Réessayer », donnée non fiable (import ancien, import absent, catégories modifiées par `CBD`).

### 6.3 Fiche (forme du référentiel, section 7), provisoire jusqu'aux arbitrages

1. Utilisateur cible : gérant (décisions et corrections) et manager (consultation) ; scan par les postes de D5.
2. Besoin principal : faire corriger dans Decenium les erreurs d'identification et de classement vues sur le terrain ou dans les imports.
3. Trois informations à comprendre en premier : nombre d'anomalies à examiner ; dernière observation de terrain ; corrections en attente de vérification.
4. Actions possibles : scanner (mobile) ; signaler ; approuver ; déclarer une correction appliquée ; copier la liste.
5. Canevas : espace de contrôle avec liste filtrable (blocs A, B légers, D ; C écarté : pas de Conseiller tant qu'aucun signal à conseiller ; E derrière le dépli).
6. Composants réutilisés : vues à tuiles de Produits, en-tête compact, `nexus-badge-etat.js` pour les statuts (gravité, activité et action restent distinctes), `nexus-camera-page.js` si le flux est partagé.
7. Réservé aux détails : preuve d'un statut (lot d'import, date), historique des événements.
8. Premier écran à 375 × 812 et 1280 × 800 : titre, nombre à examiner, première anomalie, bouton de scan sur mobile.
9. États : voir 6.2.
10. Exceptions à la charte : aucune dans la maquette (les listes sont des lignes de cartes, sans tableau). Un tableau reste possible au lot de code si le gérant le demande pour la liste de corrections, à justifier alors.
11. Maquette : `docs/conception/maquettes/controle-catalogue-2026-12-21.html` (Jour et Nuit, 375 et 1280), à recetter par Guardian.

## 7. Décisions du gérant (chacune avec une option recommandée)

| # | Décision | Options | Recommandation |
|---|---|---|---|
| D1 | Quel écran de scan devient le service commun ? | (a) la page du relevé Dates courtes avec un mode ; (b) un module de lecture de code extrait du relevé, utilisé par le relevé (inchangé) et par une page mince de contrôle ; (c) un nouveau scanner | **(b)**, en deux temps : extraire sans changer le comportement, épreuves de Dates courtes inchangées, puis brancher le mode `catalogue`. **Pas avant le 23/12.** Jamais (c). Les deux « Scanner » du menu retiré ne sont pas candidats : ils ne lisent aucun code. |
| D2 | Table dédiée ou non ? | A dédiée, B alertes d'inventaire, C signaux de risque, D tables Dates courtes, E aucune | **A** (section 4.4). E seulement pour la variante de liste en lecture seule. |
| D3 | Périmètre du lot 1 et ordre des cas | proposition de Guardian : lot 1 = A, B, C, D, E ; F au lot 2 ; G au lot 3 | **Accord avec la proposition de Guardian, sans écart d'ordre.** Lot 1 : A, B, C, D, E (le scanner réutilisé, l'identification, les anomalies, l'écran bureau avec « doublon possible »). Lot 2 : F, avec « vérifiée par import » (F exige les observations du lot 1, un lien fiable avec l'article de stock et la date du dernier import). Lot 3 : G, après le lot des règles EAN (D13). Dépendances relevées dans le code : D et E exigent une lecture dédiée du catalogue par `gtin14` ; B ne repose que sur la catégorie de l'import (faits déterministes) ; F ne vaut que pour les états de rapprochement fiables du moteur de stock (6.0) ; G dépend de la règle des zéros initiaux. |
| D4 | Modes tournant et annuel | à arbitrer par le gérant, **rien dans le lot 1** | Voir la liste ci-dessous. Recommandation : ne rien décider avant le 23/12 ; documenter l'annuel comme **inexistant dans NEXUS aujourd'hui**. |
| D5 | Qui scanne en lot 1 ? | (a) renfort, manager, gérant, créateur autorisé (même population que le relevé) ; (b) aussi le caissier ; (c) tous | **(a)**. (b) et (c) exigent une fonction de recherche propre au catalogue (3.1). |
| D6 | Qui approuve et qui déclare « appliquée » ? | gérant seul, ou aussi manager | **Gérant seul** pour approuver et pour déclarer ; manager : signaler et consulter. |
| D7 | Enregistrer les scans « reconnus sans anomalie » ? Conservation ? Lieu (boutique, réserve) ? | oui avec conservation limitée, ou seulement les anomalies | **Oui, observations minimales et conservation limitée** (durée à fixer par le gérant, réglage de station) ; sert à « Contrôle terrain » et au dédoublonnage ; lieu facultatif en lot 1. |
| D8 | Catégories proposées | (a) jamais ; (b) seulement si déterministe (même code vu avec une seule autre catégorie, hors `Non classé`, dans un autre import) ; (c) suggestion par ressemblance de nom | **(b)** ; (c) refusé (règle 6 : en cas de doute, rien). L'interface dit « catégorie de l'import », pas « de Decenium ». |
| D9 | Codes internes légitimes | déclarés par le gérant (liste ou nature), ou deviné par le format | **Déclarés**, en réutilisant les déclarations de nature quand elles conviennent ; jamais deviné. À mesurer (section 9). |
| D10 | Variante avant le 23/12 | V0 (aucun code), V1 (liste bureau en lecture seule), lot complet | **V0** ; V1 en second choix, sans garantie ; lot complet refusé (section 8). |
| D11 | « Non classé » compte-t-il comme anomalie « sans catégorie » ? | oui, ou seulement le vide | **Oui** (c'est la valeur que NEXUS écrit pour l'absence). |
| D12 | Où est le « QR de connexion du téléphone » ? | un geste hors NEXUS, un projet, autre | À préciser par Guardian ou le gérant : **aucun objet correspondant dans le dépôt**. |
| D13 | Alignement des règles EAN (quatre versions) | (a) rien ; (b) aligner Import et Inventaire sur `gtin14` (lot dédié, effets mesurés) | **(a) en phase 1** ; (b) à ouvrir en lot distinct, car il change des clés d'import et de rapprochement (la note GTIN-14 le classe déjà « à arbitrer »). Le Contrôle catalogue lit `gtin14` sans réécrire aucun code. |
| D14 | Correspondances potentielles du cas D | (a) recherche saisie par la personne, candidates listées sans score ; (b) proposition automatique par ressemblance de nom | **(a)** : cohérent avec la décision du gérant sur #672 (aucun rapprochement par ressemblance) ; NEXUS ne choisit rien, le gérant confirme. |

**Liste des points du gérant sur les modes tournant et annuel (pas de proposition de code, seulement les arbitrages à rendre).**
1. Le **tournant** existe dans NEXUS (plan de comptage, rotation, missions) : un scan de contrôle catalogue peut-il en alimenter le périmètre, ou reste-t-il étranger au plan ? Aujourd'hui rien ne les relie.
2. L'**annuel** n'existe pas dans le code : sera-t-il un mode NEXUS (campagne exhaustive avec clôture), ou seulement un événement Decenium que NEXUS ne fait qu'accompagner ?
3. Pendant une campagne annuelle, un scan de contrôle catalogue est-il un simple signalement (comme en quotidien), ou doit-il être interdit pour ne pas être confondu avec un comptage ?
4. Une identification faite en contrôle catalogue peut-elle servir de point de départ à l'annuel (liste des références identifiées), sans valider aucun emplacement ?
5. Qui ouvre et clôt une campagne annuelle, avec quelle trace ?
6. Les trois indicateurs distincts (quotidien, tournant, annuel) : lesquels sont attendus dans Contrôle inventaire, et ne rien mélanger avec les indicateurs du Contrôle catalogue.

## 8. Estimation honnête de ce qui peut être en ligne avant le 23/12

Nous sommes le 21/12 au soir. L'inventaire annuel du site pilote est le 23/12. Ce qui suit est une **estimation d'auteur, non mesurée** ; elle repose sur le fonctionnement de la chaîne de livraison telle que les lots récents l'ont montré (fiche et revue de Guardian sur #409, code, épreuves avec mutants, PR vers `production`, CI de l'artefact construit, recette de Guardian sur Test pour toute migration, GO du gérant, fusion et déploiement par le coordinateur).

**Lot complet (lot 1) : non sûr, déconseillé.** Il demande une migration (deux tables, droits, fonctions), l'extraction de la lecture de code du relevé Dates courtes (quatre épreuves exécutent son script en ligne, deux autres lisent la page), une page ou un mode, et des arbitrages D1 à D9 encore ouverts. Le faire en moins de deux jours obligerait à raccourcir la recette sur téléphone, seule à pouvoir juger la lecture de code réelle. **On ne sacrifie pas la stabilité de Dates courtes pour tenir la date.** Verdict : ne pas viser le 23/12.

**V0 : extraction hors NEXUS, aucun code (recommandée).** Guardian extrait, en lecture seule, filtrée par site, **sur GO du gérant**, la liste des anomalies détectables dans les imports (types de la section 4.6 ; le cas F, qui exige un scan, en est exclu), et la remet au gérant sous forme de liste de corrections à appliquer dans Decenium. Elle ne passe pas par GitHub. Limites : aucun statut conservé, aucune vérification par import suivie dans NEXUS, aucune observation de terrain, ponctuelle. Dépend de la mesure demandée en section 9 et d'un GO.

**V1 : liste bureau en lecture seule, sans scanner, sans table (second choix).** Un module pur de détection (les types de 4.6) et une vue dans Produits, lisant `products` et `stock_releves` sous la RLS existante (manager et gérant), sans écriture, sans migration, sans statut, recalculée à chaque ouverture, avec une zone de copie de la liste. Limites écrites : pas de scan donc pas de cas A, ni de cas F, pas de « Correction déclarée appliquée » ni « vérifiée par import » (une correction faite dans Decenium disparaît simplement de la liste après l'import suivant), lecture complète de `products` par pages (coût déjà connu de Produits), faux doublons possibles si les périodes d'import se recouvrent (1.3). Cette variante touche Produits ou ajoute une page : **la livraison avant le 23/12 n'est pas garantie** (fiche et revue de Guardian, épreuves avec mutants, CI, recette, GO, fusion). Je ne la promets pas, et je recommande de ne pas conditionner l'inventaire à elle.

**Rien de ce qui précède ne touche aux fichiers de Dates courtes.**

## 9. Demandes de mesure à Guardian (lecture seule, filtrée par site, sur GO du gérant, résultats hors GitHub)

Ces mesures ne sont pas indispensables à l'écriture de la phase 1. Elles le deviennent pour V0, V1 ou le lot 1. Ne reporter sur GitHub que des constats sans chiffre réel (par exemple « la cause existe », « elle n'existe pas »).
1. Existence et fréquence, **sans publier de chiffre**, des cas suivants dans les imports du site pilote : catégorie `Non classé` ; code-barres absent ; code qui n'est pas un GTIN valide ; deux articles pour un même code dans une période ; une même désignation avec deux codes ; un même code avec deux catégories dans deux imports.
2. Présence ou absence de codes-barres dans les relevés de stock importés (le commentaire de migration du 18/12 dit « aucun » : à reconfirmer sur l'import le plus récent).
3. Existence d'une liste de codes internes légitimes (boulangerie, produits à code maison, articles de caisse) et comment ils s'écrivent.
4. État d'application de `public.gtin14(text)` en Production.
5. Coût de `dates_courtes_rechercher_produit` sous charge (avant tout partage de cette fonction).
6. Que contient l'export Decenium pour les catégories : y a-t-il une liste de catégories officielles exportable (règle 6) ?
7. Le sens du « QR de connexion » (question, pas une mesure). Les définitions de A à G sont reçues (6.0).

## 10. Ce que ce document ne prouve pas

- **Aucune donnée réelle** : combien d'anomalies de chaque type existent, si `Non classé` apparaît, si des codes internes existent, si des doublons existent. Aucune estimation chiffrée n'est donnée.
- **Aucun navigateur** : rien n'est dit de l'aspect, du défilement, de la lecture de code sur un téléphone réel, ni du comportement de `BarcodeDetector` et de ZXing hors de ce que les épreuves du dépôt simulent.
- **Retrait des Scanner** : « atteignable par URL » est lu dans le code (aucune garde de retrait dans les pages) ; je n'ai pas vérifié le déploiement ni si quelqu'un les ouvre encore (le suivi des pages consultées pourrait le dire, **À VÉRIFIER** par Guardian).
- **Fiches de conception #669, #672, #674** : lues sur les branches des trois PR (brouillons ouverts, non fusionnés) ; l'écart avec ma reconstitution est décrit en 1.6. Je n'ai pas vérifié si ces branches ont bougé après ma lecture, ni si les fiches ont été relues par Guardian.
- **Droits d'écriture des tables `tarif_*`** : non relus en détail ; le tableau 1.12 ne les couvre pas.
- **État de `production` après ma lecture** : un lot peut avoir modifié un fichier cité.
- **Cas A à G** : repris des définitions du gérant (6.0) ; ce que le code impose pour chacun est une lecture, non une mesure. La notion de lien « fiable » du cas F est une proposition de l'auteur (6.0), à valider.
- **Connexion par QR** : aucun objet dans le dépôt ; son existence ailleurs n'est ni affirmée ni exclue.
- Le vocabulaire visible des écrans (libellés, phrases) est proposé en prose et sera établi avec le lexique et le skill d'écriture. La maquette (section 6) porte des libellés provisoires, listés en bas du fichier, à valider avant le lot de code.

## Annexe : fichiers lus

Fiches lues sur les branches des PR : `stock-rapprochement-fiche-conception.md` (`origin/claude/stock-rapprochement-conception`, #669), `stock-rapprochement-2-fiche-conception.md` (`origin/claude/stock-rapprochement-2-conception`, #672), `optima-controle-stock-fiche-conception.md` (`origin/claude/optima-controle-stock-conception`, #674), `stock-rapprochement-2-ecran-fiche-conception.md` (`origin/claude/stock-rapprochement-2-ecran-conception`, #675, fermée ; entête et plan seulement). Définitions des cas A à G : commentaire de Guardian 7922805505 sur #409.

Conception et skill : `.claude/skills/nexus-design-experience/SKILL.md`, `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` (sections 3, 7, 12), `docs/conception/suivi-pages-consultees-ecran-fiche.md`, `docs/conception/s2-produits-audit-legitimite.md`, `docs/conception/a4-doublons.md`, `docs/dates-courtes/gtin14-normalisation.md`, `docs/dates-courtes/matrice-permissions.md`, `NEXUS-Audit-Convergence-Inventaire-V2.md`, `NEXUS-Cartographie-Moteur-Risques-2026.md`.

Écrans : `NEXUS-Scanner-v1.html`, `NEXUS-Scanner-Stock-v1.html`, `NEXUS-Dates-Courtes-Releve-v1.html`, `NEXUS-Dates-Courtes-v1.html`, `NEXUS-Produits-v1.html`, `NEXUS-Achats-v1.html`, `NEXUS-Inventaire-v1.html`, `NEXUS-Inventaire-Manager-v1.html`, `NEXUS-Stock-Localise-v1.html`, `NEXUS-Import-v1.html`, `NEXUS-Login-v1.html`, `NEXUS-Pointage-v1.html`, `NEXUS-Parametres-Inventaire-v1.html`, `index.html`.

Modules : `nexus-navigation.js`, `nexus-auth.js`, `nexus-stock-moteur.js`, `nexus-stock.js`, `nexus-stock-liens-articles.js`, `nexus-vocabulaire-stock-controle.js`, `nexus-optima-controle-stock.js`, `nexus-reappro-stock-v1.js`, `nexus-achats-import.js`, `nexus-import-moteur.js`, `nexus-import-donnees.js`, `nexus-risques-moteur.js`, `nexus-risques-donnees.js`, `nexus-dates-courtes-donnees.js`, `nexus-dates-courtes-liste.js`, `nexus-camera-page.js`, `nexus-produits-mesure.js`, `nexus-produits-vues.js`, `nexus-scanner-tarifaire.js`.

Migrations et scripts : `20260101000000_baseline_pre_existing_schema.sql`, `20260802144312_nexus_inventaire_v1.sql`, `20260802144918_nexus_inventaire_v1_fix_identite_produit.sql`, `20260821222502_import_pipeline_fondations.sql`, `20260830220711_inventaire_stock_par_emplacement_categorie.sql`, `20260830224649_inventaire_stock_localise_releves.sql`, `20261117020430_tarif_registres.sql`, `20261118120000_tarif_anomalies_verifications.sql`, `20261121120000_dates_courtes_lot1.sql` et les migrations `dates_courtes_*` suivantes (`lot2_recherche`, `gtin14`, `lot3_suivi`, `lot5`, `poste_du_jour`, `cloture_auto_24h`), `20261127150000_stock_releves_derniers.sql`, `20261129120000_risques_rq_c1_etats_et_traitement.sql`, `20261201100000_produits_s2.sql`, `20261216120000_stock_etat_index.sql`, `20261219120000_stock_rapprochement.sql`, `20261219130000_stock_rapprochement_articles.sql`, `20261221100000_suivi_pages_consultees.sql`, `supabase/repairs/20261112_nettoyage_doublons_products.sql`, `supabase/migrations/20260809190458_enrichir_fdj_stock_movements_shift_et_methode.sql` (une mention).

Épreuves consultées (lues pour savoir ce qu'elles figent, non modifiées) : `test_dates_courtes_scan_ios_lot2_2.js`, `test_produits_gtin14.js` et la liste des épreuves `test_dates_courtes_releve_*`.
