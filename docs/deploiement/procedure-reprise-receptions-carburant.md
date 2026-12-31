# Reprise de réceptions et de jaugeages carburant : procédure d'opérateur

Deux outils d'opérateur, sans interface, sans migration, sans droit nouveau, **sans connexion à une base**. Ils lisent un CSV privé (hors dépôt) et **génèrent un SQL**. Guardian lit ce SQL, l'exécute sur Test, puis sur Production seulement sur GO écrit du gérant. Les données de l'exemple sont fictives (Station A fictive).

| Outil | CSV | Exemple fictif |
|---|---|---|
| `outils/reprise-receptions-carburant.js` | `date;bl;facture;go_l;sp95_l;commentaire` | `outils/exemple-reprise-receptions-fictif.csv` |
| `outils/reprise-jaugeages-carburant.js` | `date;go_cuve1_l;go_cuve2_l;sp95_l;action;commentaire` (ou `date;go_l;sp95_l;action;commentaire` avec `--go-sur-cuve1`) | `outils/exemple-reprise-jaugeages-fictif.csv` |

## 1. Générer

```
node outils/reprise-receptions-carburant.js --fichier <csv hors dépôt> --site <site_id> --motif "<texte>" --par <uuid employé> --par-nom "<nom affiché>" --essai
node outils/reprise-jaugeages-carburant.js  --fichier <csv hors dépôt> --site <site_id> --motif "<texte>" --par <uuid employé> --essai
```

- `--essai` : le plan en clair, puis le SQL, sur la sortie standard. Le mode par défaut imprime le SQL seul (plan sur la sortie d'erreur). **Aucun des deux n'écrit ni n'exécute rien** : rediriger la sortie vers un fichier hors dépôt.
- Le site est obligatoire. Le motif et l'auteur sont des paramètres. Un fichier CSV placé dans le dépôt est refusé (sauf `exemple-*`).
- Refus nets (le fichier entier est refusé, aucune reprise partielle) : CSV mal formé, litres négatifs ou non numériques, date invalide ou future, bon vide, deux lignes de même bon (réceptions), deux lignes de même jour (jaugeages), site manquant, action inconnue, note de plus de 500 caractères (réceptions).
- `--identite-service` (réceptions seulement) : déclare le rôle `service_role` pour la transaction, seule façon de passer la garde de régularisation en connexion directe. Jamais par défaut ; à mesurer sur Test.
- `--serie <texte>` (réceptions) : change la clé d'idempotence pour refaire volontairement une reprise annulée.

## 2. Exécuter (Guardian)

1. Lire le SQL. Exécuter d'abord les **contrôles avant** (en tête du fichier) : pour les réceptions, aucune référence de bon déjà présente sur le site ; pour les jaugeages, zéro relevé aux dates d'« ajout », un relevé et sa chaîne de versions aux dates de « correction ».
2. Exécuter le bloc `begin … commit` en une fois. Il contient ses gardes (site et employé connus, référence ou jour déjà présent, clé déjà posée) et une vérification finale : à la moindre anomalie, **exception et rien n'est validé**.
3. Exécuter les **contrôles après** et comparer à l'attendu écrit dans le fichier.
4. Test d'abord. Production seulement sur GO écrit du gérant, avec le SQL regénéré (même empreinte du CSV).

Doublons : refusés trois fois (requête de contrôle avant, garde dans le SQL, contrainte d'unicité de `idempotency_key` pour les réceptions ; contrainte `(site, date, version_num)` pour les versions de relevé).

## 3. Réceptions : forme exacte d'une visite reprise

Une visite par bon, `mode_saisie = 'regularisation'`, `statut = 'terminee'` (posée en `en_cours`, puis lignes, puis `terminee`, comme `soumettreVisiteComplete`). Heures, transporteur, chauffeur, immatriculation : **NULL**. `employe_id` et `regularisation_par` = l'auteur ; `regularisation_le = now()` à l'exécution. `idempotency_key` = UUID v5 de (site, référence du bon, série). Lignes : `quantite_bl_l` = litres NETS du CSV (un avoir est déjà déduit : l'outil ne calcule rien), `quantite_compartiments_l` = litres, `quantite_mesuree_l` = NULL, `delta_l` et `delta_ratio` NULL, statut `a_completer`. Un compartiment par carburant, statut `receptionne`. **Aucune mesure ni anomalie** : `jaugeage_avant_l` et `jaugeage_avant_le` sont NOT NULL en base, une visite sans jaugeage ne peut pas en porter.

### Note libre par bon (litres mesurés et écart notifié)

- Les litres du CSV sont ceux qu'on veut en stock (par exemple les litres mesurés par les jaugeages qui encadrent le bon). L'outil **ne calcule aucun écart**.
- La colonne `commentaire` du CSV porte la note. Elle est écrite dans **`carburant_reception_visites.regularisation_motif`** : motif du lot + « : » + note. Aucun champ créé. Note vide : le motif du lot seul. La colonne est un `text` sans longueur maximale (seul CHECK : non vide) ; l'outil **refuse** (jamais ne tronque) une note de plus de 500 caractères, par lisibilité.
- Où elle est visible : `NEXUS-Carburants-Pilotage-v1.html`, fenêtre « Relevé de réception » (ligne « Motif », l. 4669) et PDF du relevé (« Motif », l. 4836), pour toute visite `mode_saisie = 'regularisation'`. **L'écran de saisie `NEXUS-Carburant-Reception-v1.html` ne l'affiche pas** (il ne fait que l'écrire, l. 1683) : si le gérant veut la note sur cet écran, c'est une évolution de l'écran, non faite ici. Aucun autre champ existant (lignes, compartiments, anomalies) n'est affiché à un endroit plus visible.
- La facture n'est écrite nulle part en base (aucune colonne) : elle ne figure que dans le plan et un commentaire du SQL, pour la revalorisation. **L'écart de montant avec la facture est hors NEXUS** : ni calculé ni stocké.

### Ambiguïtés à trancher avant Production

1. `quantite_mesuree_l` : NULL par défaut. La marge (`calculerCmpApresLivraison`) **ignore** alors la livraison dans le coût moyen. `--quantite-mesuree egale-bl` la compte, mais déclare une quantité mesurée que personne n'a mesurée.
2. Stock avant livraison absent : le CMP devient le coût de la livraison seule. **Bloquant, voir la section « Stock avant livraison » : migration et décision du gérant.**
3. Heures absentes : pour le lecteur de commande, l'ordre réception/jaugeage est « inconnu » dès que le bon est daté du jour d'un jaugeage ancre.
4. Un compartiment par carburant et `employe_id` = l'auteur : conventions de l'outil, le bon ne donne pas le détail du camion.
5. Les commandes ne sont pas rapprochées (l'écran appelle `rapprocherReceptionCommandes`, pas l'outil) : elles restent ouvertes.
6. Le pont réception vers relevé est neutralisé (P0 et déclencheur `trg_preserver_releve_ouverture_lors_reception`) : une réception reprise n'écrit aucun relevé.

### Lecteurs des réceptions (champ lu, effet d'une valeur absente)

| Lecteur | Champ lu | Valeur absente |
|---|---|---|
| `nexus-reception-donnees.js` (historique, dernière visite) | visites hors `en_cours` et `annulee_doublon`, lignes, compartiments, mesures | pas de mesure : rien à afficher en mesure |
| `nexus-carburants-p0-fixes.js` `chargerLivraisonsDocumentaires` (chaîne de stock, commande) | `quantite_bl_l`, `heure_fin`, statut ligne | `heure_fin` NULL : ordre « inconnu » ; même date et mêmes litres : ambigu |
| Ancres de réception (`chargerDernieresAncresReception`) | `heure_fin` ET `jaugeage_apres_l` | une reprise ne devient jamais ancre |
| `nexus-carburant-marge-donnees.js` | `quantite_mesuree_l`, coût, `jaugeage_avant_l` | mesurée NULL : livraison ignorée du CMP |
| `nexus-carburant-jour-ferme.js` | présence d'une visite ce jour | une visite reprise un jour fermé bloque la dérivation |
| `nexus-prix-du-mois.js` | `date_visite`, coût | lecture du tarif du mois |
| `nexus-carburant-commande-donnees-core.js` | visite du jour courant seulement | sans effet sur un bon ancien |
| Performance, sonde | `delta_ratio`, statut `a_rapprocher` | `a_completer` et delta NULL : exclu, aucun effet de bord |
| `outils/revaloriser-couts-carburant.js` | `(date_visite, bon_livraison_reference, carburant)` | le bon doit porter sa référence |
| Verify | aucun accès direct à ces tables | sans objet |

### Stock avant livraison : BLOQUÉ, décision du gérant requise (migration)

**Le problème.** La marge (`chargerLivraisonsJusquA`, `nexus-carburant-marge-donnees.js` l. 53 à 83) lit `stockAvantL` UNIQUEMENT dans `carburant_reception_mesures.jaugeage_avant_l`, sommé par visite et par carburant (donc, pour le gazole sur deux cuves, **le total des cuves**, une ligne par cuve). Elle lit `quantite_mesuree_l` comme litres livrés. Le noyau (`calculerCmpApresLivraison`) ignore une livraison sans litres ; sans stock avant, le coût moyen devient le coût de la livraison seule. Le premier bon d'un mois, cuve encore pleine du mois précédent, est donc faux de tout l'écart de tarif. La source de la mesure (`source`) n'est lue par aucun de ces lecteurs.

**La piste de Guardian** (mesures reconstituées : `jaugeage_avant_l` = jaugeage du matin du même jour, `jaugeage_apres_l` = avant + litres) rend bien la marge, **mais la provenance ne peut pas être dite sans migration**. La colonne `source` a un CHECK à deux valeurs (migration `20260919103000`) : `saisie_nexus` (jaugeage saisi dans NEXUS pendant le dépotage) et `releve_manuscrit` (relevé papier recopié). Une mesure reconstituée n'est ni l'un ni l'autre : écrire `saisie_nexus` ou `releve_manuscrit` serait **mentir** sur la mesure. Une troisième valeur (par exemple `reconstitution`) exige de modifier le CHECK : **une migration, donc la décision du gérant. Rien n'a été fait.** Aucun code de reconstitution n'est écrit dans ce lot.

**Ce qu'il faudrait poser, établi dans le code** (si le gérant décide) :
- une ligne de mesure par cuve (`cuve_id` est NOT NULL, `jaugeage_avant_l` et `jaugeage_avant_le` NOT NULL) : le total gazole demande les deux cuves, donc **le jaugeage du matin par cuve** (le point 3 de Guardian, en attente du gérant, est un préalable : un total seul ne peut pas être réparti sans l'inventer) ;
- `jaugeage_avant_le` = `mesure_le` du jaugeage repris ; `jaugeage_apres_l` et `jaugeage_apres_le` : voir ci-dessous.

**Limites de la reconstitution, à dire au gérant.**
1. Le jaugeage du matin est le stock à l'ouverture, pas le stock juste avant le camion : les ventes entre l'ouverture et la livraison ne sont pas déduites (heure de livraison inconnue). Le stock avant est donc **majoré**, le coût moyen légèrement tiré vers l'ancien tarif. L'erreur est bien plus petite que l'oubli du stock, mais elle n'est pas nulle.
2. Une mesure avec `jaugeage_apres_l` non nul n'est une **ancre de réception** que si la visite a aussi `heure_fin` (`chargerDernieresAncresReception`, `nexus-carburant-donnees.js` l. 243 à 267). Les visites reprises gardent `heure_fin` NULL : elles ne deviennent donc pas ancres. Poser `jaugeage_apres_l` n'est pas nécessaire à la marge : le laisser NULL est le plus prudent.
3. Les mesures alimentent aussi l'empreinte de doublon du lecteur documentaire (`carburant:cuve:avant:apres`, `nexus-carburants-p0-fixes.js` l. 37) et les lecteurs de signature de livraison (`nexus-carburant-donnees.js` l. 1263 à 1344) : un stock avant reconstitué y est lu comme un stock mesuré à la livraison.

**Ordre d'exécution qui en découlerait** : jaugeages d'abord (ajouts du jour concerné), puis réceptions. **Si le jaugeage du matin du jour d'un bon manque, l'outil de réceptions devrait REFUSER ce bon** (jamais de repli silencieux sur « stock avant absent »). Le contrôle se ferait par une garde SQL (relevé du jour présent, `mesure_le` non nul, cuves renseignées).

**Ce qui est décidé et fait dans ce lot** : `--quantite-mesuree egale-bl` écrit automatiquement dans la note de chaque visite la mention « quantité du bon, non mesurée à la livraison » (comprise dans les 500 caractères de la note). Le défaut de l'outil reste NULL. Sans stock avant, avec ou sans cette option, **le coût moyen des bons qui suivent un changement de tarif reste faux** : c'est le point bloqué ci-dessus.

### Coût d'achat

L'écran ne pose **aucun coût** : le déclencheur `carburant_resoudre_prix_achat_snapshot` (avant insertion de ligne) copie le tarif actif à `date_visite` (coût, `prix_achat_source_id`, `cout_saisi_par = 'Tarif actif (auto)'`, `cout_saisi_le`). Sans tarif à cette date, le coût reste NULL. L'outil n'envoie aucune de ces colonnes. **La revalorisation du lot D (`carburant_revaloriser_ligne`) vient APRÈS la reprise** : elle désigne la ligne par `(date_visite, bon_livraison_reference, carburant)` et refuse les visites `en_cours` ou `annulee_doublon`. L'ordre inverse est impossible (la ligne n'existe pas encore).

### Retour arrière (réceptions)

`--retour` génère un SQL qui passe les visites reprises en `annulee_doublon` (statut déjà utilisé et lu comme exclu par tous les lecteurs). **Aucun DELETE** : les clés étrangères en cascade effaceraient lignes et compartiments, et la trace de revalorisation du lot D est immuable. La visite, ses lignes et sa trace restent. Aucune colonne ne porte l'auteur ni la date de ce changement de statut. Pour refaire la reprise : `--serie`.

## 4. Jaugeages du matin

### Table, source, statut

Table `carburant_releves` (une ligne par `(site, date)`, vue courante) et sa preuve **`carburant_releve_versions`** (append-only : aucune politique UPDATE ni DELETE). Un jaugeage repris est un relevé d'**origine `manager`** (le CHECK n'admet que `manager`, `terrain_pompiste`, `reception_livraison` ; `terrain_pompiste` mentirait sur la provenance, `reception_livraison` est neutralisé par le déclencheur de préservation). Il n'y a pas de colonne de statut de relevé : `controle_statut` garde son défaut `en_attente`. `mesure_le` est posé (jamais nul : la chaîne temporelle et le lecteur de commande l'exigent) à l'heure locale `--heure` (défaut 00:00, jaugeage d'ouverture), fuseau `--fuseau` (défaut `America/Martinique`, le repli du code). La provenance de la reprise est tracée dans `diff_vs_precedent.provenance` (même usage que la provenance OCR du pont pompiste).

### Ajout et correction

- **Ajout** : jour sans relevé ni version. Version 1 `saisie_initiale`, puis relevé (comme l'écran : preuve d'abord). Livraisons et mouvements à 0, GNR vide. Gazole : les **deux cuves** sont exigées (le total `stockReelGoTotal` est nul si l'une manque, dans toute la chaîne) ; le format à cinq colonnes impose `--go-sur-cuve1` (total en cuve 1, 0 en cuve 2 : ce n'est pas la répartition réelle).
- **Correction** : jour avec relevé. Le SQL lit le relevé courant, calcule le diff `avant/après`, **refuse si rien ne change** (comme l'écran, scénario C09), pose la version `n+1` `correction_manager` (motif = motif du lot + commentaire, auteur, `origine manager`) puis met la vue courante à jour, et **vérifie que la version d'origine est toujours lisible à l'identique**. Une cellule vide **conserve** la valeur actuelle ; un zéro est une valeur. Un jour décalé d'un jour se corrige en deux lignes (le mauvais jour, le bon jour).
- **Correction rétroactive : permise par le mécanisme.** L'écran corrige n'importe quelle date (bannière « Rattrapage »), avec un motif obligatoire ; aucune règle de date dans l'écran ni dans les politiques. Rien n'est contourné. L'outil exige le motif.
- Rôle : connexion propriétaire (contourne le RLS). Ces tables n'ont pas de garde de rôle ; la garde de site accepte une écriture sans compte avec un site non nul.

### Lecteurs des jaugeages (champ lu, effet d'une valeur absente)

| Lecteur | Champ lu | Valeur absente |
|---|---|---|
| Chaîne de stock (`chargerControleJour`, `resoudreAncreCarburant`) | dernier relevé avant la date : `stock_reel_*`, `mesure_le` | `mesure_le` NULL : repli date-à-date, sans fenêtre horodatée ; cuve 1 ou 2 NULL : total gazole nul |
| `instantFenetreReleve` | `origine`, `date` | origine `manager` : minuit local de la date, quel que soit `mesure_le` |
| Commande (`chargerStockEtFiabiliteParCarburant`) | `mesure_le` du relevé DU JOUR | un jaugeage sans `mesure_le` serait ignoré : l'outil le pose |
| Ordre réception/jaugeage (`ordreVisiteJaugeage`) | `origine`, `mesure_le` | origine `manager` : « inconnu » pour une réception du même jour (conséquence assumée d'un jaugeage repris) |
| Trous de jaugeage (`chargerJoursSansReleve`, 14 jours) | présence d'un relevé | un jour repris cesse d'être un trou |
| « Jaugeage du jour fait » (`jaugeageDuJourFait`, Accueil) | présence d'un relevé du jour | ne concerne que le jour courant |
| Jour fermé (`nexus-carburant-jour-ferme.js`) | `mesure_le` ou `created_at`, `stock_reel_*` du lendemain matin | un carburant NULL n'est pas dérivé ; un relevé repris un jour fermé supprime la dérivation de ce jour (il a son propre niveau) |
| Pilotage, badges « Rapprochement » | `carburant_controles` déjà posés (`chargerDerniersControles`) | pas de contrôle posé : « Non calculé » |
| Marge | coûts de livraison, pas de relevé | sans objet |
| Verify | aucun accès direct | sans objet |

À noter : le cas « jaugeage du 2 matin reporté le 1er » n'a aucun code de ce nom dans le dépôt (recherche de « reporté » : aucun résultat). Le comportement établi est celui du jour fermé ci-dessus (le niveau du lendemain matin est repris pour un jour fermé sans relevé, valeur dérivée, rien d'écrit) : un relevé repris sur le jour fermé le remplace par une valeur propre.

### Effet sur les écarts déjà calculés (à ne pas arrondir)

- `carburant_controles` est une table **versionnée, append-only**, écrite **uniquement par le code de la page** `NEXUS-Carburants-v1.html` à l'enregistrement d'un relevé (`enregistrerControleDate`). **Aucun déclencheur en base ne la recalcule.** Les outils n'en écrivent aucune ligne.
- Après un **ajout** : le jour repris n'a **aucun contrôle posé** (`controle_statut = en_attente`) tant que personne n'a enregistré ce jour dans l'écran. Les contrôles du jour **suivant**, déjà posés, **gardent leur ancienne référence** (l'ancien dernier relevé) : leur écart n'est ni modifié ni recalculé. L'écran lui-même ne recalcule les jours suivants qu'après une **correction** (`reconstruireControlesSuivants`, seulement si `typeVersion = 'correction_manager'`), pas après une première saisie, bien que la bannière « Rattrapage » dise le contraire : écart à signaler.
- Après une **correction** par ces outils : les contrôles posés du jour corrigé et des jours suivants restent tels quels (des versions anciennes, jamais réécrites). Leur recalcul (nouvelles versions) n'a lieu que par l'écran, qui ne le déclenche que sur un enregistrement avec un changement réel (une re-sauvegarde sans changement est refusée : « Aucune valeur modifiée »).
- Les lectures **en direct** (`chargerControleJour`, stock estimé, commande, jour fermé) utilisent les relevés au moment de la lecture : elles voient les jaugeages repris tout de suite. Seule la **preuve posée** (contrôles) est figée.
- **Proposition, non faite (hors périmètre : un module applicatif serait touché)** : une action de recalcul des contrôles à partir d'une date, qui appellerait la fonction existante `reconstruireControlesSuivants` (aujourd'hui locale à la page, non exportée). À défaut, procédure manuelle : pour chaque jour corrigé, ré-enregistrer ce jour dans l'écran avec un changement réel et motivé. Rien n'est contourné ici : les contrôles ne sont ni écrits ni modifiés par SQL.
- Contrôle utile : les requêtes avant/après listent les contrôles des dates du fichier et du jour suivant ; elles doivent être **identiques** avant et après.

## 5. Ce qui n'est pas prouvé

Aucune base ni navigateur dans ce lot. Les épreuves prouvent la forme, le texte du SQL, les refus et la lecture par les vrais modules sur un client simulé ; **l'exécution par PostgreSQL** (déclencheurs, CHECK, garde de site, `--identite-service`) est mesurée par Guardian sur Test. Le skill `nexus-design-experience` est indisponible : il n'y a aucun écran.
