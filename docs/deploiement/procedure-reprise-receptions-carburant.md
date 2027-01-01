# Reprise de réceptions et de jaugeages carburant : procédure d'opérateur

Deux outils d'opérateur, sans interface, sans migration, sans droit nouveau, **sans connexion à une base**. Ils lisent un CSV privé (hors dépôt) et **génèrent un SQL**. Guardian lit ce SQL, l'exécute sur Test, puis sur Production seulement sur GO écrit du gérant. Les données de l'exemple sont fictives (Station A fictive).

| Outil | CSV | Exemple fictif |
|---|---|---|
| `outils/reprise-receptions-carburant.js` | `date;bl;facture;go_l;sp95_l;commentaire` | `outils/exemple-reprise-receptions-fictif.csv` |
| `outils/reprise-jaugeages-carburant.js` | **format retenu** : `date;go_l;sp95_l;action;commentaire` avec `--go-sur-cuve1` (le gérant n'a besoin que du total gazole) ; format à six colonnes `date;go_cuve1_l;go_cuve2_l;sp95_l;action;commentaire` toujours disponible | `outils/exemple-reprise-jaugeages-fictif.csv` |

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
2. Stock avant livraison absent (aucune mesure écrite) : la marge actuelle prend le coût de la livraison seule, jusqu'au lot MARGE-COUT-STOCK-DEBUT-MOIS (section « Aucune mesure écrite »). Pas de migration, pas de reconstitution.
3. Heures absentes : pour le lecteur de commande, l'ordre réception/jaugeage est « inconnu » dès que le bon est daté du jour d'un jaugeage ancre.
4. Un compartiment par carburant et `employe_id` = l'auteur : conventions de l'outil, le bon ne donne pas le détail du camion.
5. Les commandes ne sont pas rapprochées (l'écran appelle `rapprocherReceptionCommandes`, pas l'outil) : elles restent ouvertes.
6. Le pont réception vers relevé est neutralisé (P0 et déclencheur `trg_preserver_releve_ouverture_lors_reception`) : une réception reprise n'écrit aucun relevé.

### Lecteurs des réceptions (champ lu, effet d'une valeur absente)

| Lecteur | Champ lu | Valeur absente |
|---|---|---|
| `nexus-reception-donnees.js` (historique, dernière visite) | visites hors `en_cours` et `annulee_doublon`, lignes, compartiments, mesures | aucune mesure écrite pour un bon repris : rien à afficher en mesure |
| `nexus-carburants-p0-fixes.js` `chargerLivraisonsDocumentaires` (chaîne de stock, commande) | `quantite_bl_l`, `heure_fin`, statut ligne | `heure_fin` NULL : ordre « inconnu » ; même date et mêmes litres : ambigu |
| Ancres de réception (`chargerDernieresAncresReception`) | `heure_fin` ET `jaugeage_apres_l` | une reprise ne devient jamais ancre |
| `nexus-carburant-marge-donnees.js` (marge actuelle, par livraison) | `quantite_mesuree_l`, coût, `jaugeage_avant_l` | mesurée NULL : livraison ignorée du CMP ; aucune mesure (bons repris) : stock avant absent, CMP = coût de la livraison seule. Sera remplacé par le calcul depuis le stock du 1er (lot à part) |
| `nexus-carburant-jour-ferme.js` | présence d'une visite ce jour | une visite reprise un jour fermé bloque la dérivation |
| `nexus-prix-du-mois.js` | `date_visite`, coût | lecture du tarif du mois |
| `nexus-carburant-commande-donnees-core.js` | visite du jour courant seulement | sans effet sur un bon ancien |
| Performance, sonde | `delta_ratio`, statut `a_rapprocher` | `a_completer` et delta NULL : exclu, aucun effet de bord |
| `outils/revaloriser-couts-carburant.js` | `(date_visite, bon_livraison_reference, carburant)` | le bon doit porter sa référence |
| Verify | aucun accès direct à ces tables | sans objet |

### Aucune mesure écrite, et le stock avant

**Aucune mesure (`carburant_reception_mesures`) n'est écrite pour les bons repris** (ni anomalie). L'outil n'a aucun INSERT sur cette table, et une épreuve avec mutant le garantit. La reprise **ne dépend plus de la marge par livraison** : le gérant a arbitré (31/12) que le coût du carburant vendu dans un mois se calculera à partir du **stock du 1er du mois**, valorisé au coût du mois précédent, plus les livraisons du mois au tarif du mois ; aucune mesure à la livraison n'est nécessaire. Ce calcul est le lot MARGE-COUT-STOCK-DEBUT-MOIS (fiche à part, pas encore décidé, aucun code).

**En attendant, en toutes lettres** : la marge actuelle lit `jaugeage_avant_l` par livraison (`chargerLivraisonsJusquA`, `nexus-carburant-marge-donnees.js` l. 53 à 83). Les visites reprises n'ont aucune mesure, donc **la marge actuelle ignore leur stock avant : pour ces bons, le coût moyen est le coût de la livraison seule**. Pour un bon qui suit un changement de tarif (premier bon d'un mois, cuve encore pleine du mois précédent), la marge actuelle est donc fausse de l'écart de tarif sur le stock restant. Rien dans cette reprise ne corrige cela ; la correction viendra du nouveau lot, pas des mesures. De plus, avec la quantité mesurée NULL par défaut, la marge actuelle ignore même la livraison (voir ambiguïté 1).

### Coût d'achat

L'écran ne pose **aucun coût** : le déclencheur `carburant_resoudre_prix_achat_snapshot` (avant insertion de ligne) copie le tarif actif à `date_visite` (coût, `prix_achat_source_id`, `cout_saisi_par = 'Tarif actif (auto)'`, `cout_saisi_le`). Sans tarif à cette date, le coût reste NULL. L'outil n'envoie aucune de ces colonnes. **La revalorisation du lot D (`carburant_revaloriser_ligne`) vient APRÈS la reprise** : elle désigne la ligne par `(date_visite, bon_livraison_reference, carburant)` et refuse les visites `en_cours` ou `annulee_doublon`. L'ordre inverse est impossible (la ligne n'existe pas encore).

### Retour arrière (réceptions)

`--retour` génère un SQL qui passe les visites reprises en `annulee_doublon` (statut déjà utilisé et lu comme exclu par tous les lecteurs). **Aucun DELETE** : les clés étrangères en cascade effaceraient lignes et compartiments, et la trace de revalorisation du lot D est immuable. La visite, ses lignes et sa trace restent. Aucune colonne ne porte l'auteur ni la date de ce changement de statut. Pour refaire la reprise : `--serie`.

## 4. Jaugeages du matin

### Table, source, statut

Table `carburant_releves` (une ligne par `(site, date)`, vue courante) et sa preuve **`carburant_releve_versions`** (append-only : aucune politique UPDATE ni DELETE). Un jaugeage repris est un relevé d'**origine `manager`** (le CHECK n'admet que `manager`, `terrain_pompiste`, `reception_livraison` ; `terrain_pompiste` mentirait sur la provenance, `reception_livraison` est neutralisé par le déclencheur de préservation). Il n'y a pas de colonne de statut de relevé : `controle_statut` garde son défaut `en_attente`. `mesure_le` est posé (jamais nul : la chaîne temporelle et le lecteur de commande l'exigent) à l'heure locale `--heure` (défaut 00:00, jaugeage d'ouverture), fuseau `--fuseau` (défaut `America/Martinique`, le repli du code). La provenance de la reprise est tracée dans `diff_vs_precedent.provenance` (même usage que la provenance OCR du pont pompiste).

### Ajout et correction

- **Ajout** : jour sans relevé ni version. Version 1 `saisie_initiale`, puis relevé (comme l'écran : preuve d'abord). Livraisons et mouvements à 0, GNR vide. Gazole : le stock de gazole exige les **deux cuves** (le total `stockReelGoTotal` est nul si l'une manque, dans toute la chaîne). **Format retenu** (cinq colonnes, `go_l` = total, option `--go-sur-cuve1` obligatoire) : le total est posé en cuve 1 et **0 en cuve 2** ; ce n'est pas la répartition réelle. La mention « **total gazole porté en cuve 1, répartition par cuve non connue** » est alors écrite AUTOMATIQUEMENT, pour chaque jour portant du gazole : dans la colonne `commentaire` du relevé et de sa version (ajout), dans le motif de la version (correction), et dans la provenance (`diff_vs_precedent.provenance.repartition_gazole`). Sans l'option ou sans gazole ce jour-là, elle est absente. Le format à six colonnes (une valeur par cuve) reste disponible. En correction avec `--go-sur-cuve1`, la cuve 2 est elle aussi remise à 0 : si le jour avait une vraie répartition, elle est remplacée (la version d'origine reste en base).
- **Correction** : jour avec relevé. Le SQL lit le relevé courant, calcule le diff `avant/après`, **refuse si rien ne change** (comme l'écran, scénario C09), pose la version `n+1` `correction_manager` (motif = motif du lot + commentaire, auteur, `origine manager`) puis met la vue courante à jour, et **vérifie que la version d'origine est toujours lisible à l'identique**. Une cellule vide **conserve** la valeur actuelle ; un zéro est une valeur. Un jour décalé d'un jour se corrige en deux lignes (le mauvais jour, le bon jour).
- **Correction rétroactive : permise par le mécanisme.** L'écran corrige n'importe quelle date (bannière « Rattrapage »), avec un motif obligatoire ; aucune règle de date dans l'écran ni dans les politiques. Rien n'est contourné. L'outil exige le motif.
- Rôle : connexion propriétaire (contourne le RLS). Ces tables n'ont pas de garde de rôle ; la garde de site accepte une écriture sans compte avec un site non nul.

**Ordre d'exécution jaugeages / réceptions.** Il n'existe plus de dépendance : aucune mesure n'est reconstituée, aucune garde SQL d'un outil ne lit l'autre, les deux écrivent des tables distinctes et chaque lecteur relit les deux au moment de la lecture. L'ordre n'est donc **pas requis** ; aucun bon n'est refusé faute de jaugeage du jour. Seul le recoupement visuel peut en bénéficier (chaîne de stock et jour fermé voient tout dès que les deux sont posés), sans changer le résultat.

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

### Lecteurs par cuve (analyse du code, hors tests)

Question : un lecteur compare-t-il les cuves entre elles, ou lit-il une cuve seule ? Réponse établie par lecture : **aucun lecteur ne compare les cuves entre elles, aucun ne rapproche une cuve de sa capacité sur un relevé.** Un jour repris avec tout le gazole en cuve 1 et 0 en cuve 2 ne déclenche donc **aucune fausse alerte** dans le code existant. Aucune alerte de cuve vide ni de cuve pleine n'existe sur `carburant_releves` (recherche `cuve1`, `cuve2`, `go_cuve`, `cuve_id`, `capacite`, `cuve vide`, `niveau bas`, `limite_remplissage` dans les `.js` et `.html` hors tests). Aucun CHECK en base ne lie `stock_reel_*` à une capacité (table `carburant_releves`, migrations 20260811015350 et 20260811015746).

| Lecteur | Fichier, lignes | Ce qu'il lit | Avec tout le gazole en cuve 1 et 0 en cuve 2 |
|---|---|---|---|
| Total de gazole | `nexus-carburant-moteur.js` l. 77-80 | cuve 1 + cuve 2 (nul si l'une manque) | total juste |
| Jour fermé | `nexus-carburant-jour-ferme.js` l. 66-67, 186 | cuve 1 + cuve 2 | total juste |
| Versions du relevé du jour (commande, DIR-4) | `nexus-carburant-commande-donnees-core.js` l. 299-312 | cuve 1 et cuve 2 d'une même version, comparées à la version PRÉCÉDENTE du même jour pour dire si le gazole a changé | une correction qui ne fait que redistribuer entre cuves à total égal serait vue comme un changement : sans objet ici (le total change ou la ligne est refusée) |
| Jauge du Pilotage | `NEXUS-Carburants-Pilotage-v1.html` l. 2019-2025 ; `nexus-carburant-moteur.js` l. 365-372 | stock total (somme) et capacité TOTALE (somme des cuves), pourcentage borné entre 0 et 1 | pourcentage juste, pas de dépassement par cuve |
| Moteur de commande | `nexus-carburant-commande-donnees-core.js` l. 761-762 | somme des `limite_remplissage` des cuves de la configuration, jamais la cuve du relevé | sans effet |
| Écran manager Carburants | `NEXUS-Carburants-v1.html` l. 441-442, 533-538, 884-885 | deux champs de saisie, total = somme ; aucune borne par cuve | champ cuve 2 affiché à 0 à l'ouverture du jour : **affichage seulement** |
| Inventaire (récapitulatif) | `NEXUS-Inventaire-v1.html` l. 1970-1971 | affiche « GO cuve 1 : X L », « GO cuve 2 : 0 L » | **affichage trompeur**, pas une alerte : « cuve 2 : 0 L » se lit comme une cuve vide |
| Relevés piste (jaugeage existant) | `NEXUS-Releves-Piste-v1.html` l. 324-325 | affiche le jaugeage déjà enregistré, par cuve | même affichage trompeur |
| Relevés piste (lecture d'écran) | `NEXUS-Releves-Piste-v1.html` l. 302-304, 481 | rapproche la photo de la jauge de la cuve par sa capacité (20 ou 10 m3), pas le relevé enregistré | sans effet |
| Réception (alerte de capacité) | `NEXUS-Carburant-Reception-v1.html` l. 940-955 | à la saisie d'une réception : capacité TOTALE du carburant moins le jaugeage avant saisi à l'écran | ne lit aucune mesure enregistrée : sans effet sur les jaugeages repris |

**Fausses alertes : aucune dans le code existant pour les jaugeages repris.** Deux **affichages trompeurs** (« cuve 2 : 0 L » dans l'Inventaire et les relevés piste) et un champ pré-rempli à 0 dans l'écran manager. **Parade proposée, sans toucher un module** : la mention « total gazole porté en cuve 1, répartition par cuve non connue » est dans le commentaire du relevé (visible dans l'écran manager, champ « Commentaire ») et dans la provenance. **Non retenue** : répartir le total au prorata de la capacité des cuves (elle inventerait une mesure par cuve). Si le gérant veut que l'Inventaire n'affiche plus « cuve 2 : 0 L » pour ces jours, c'est une modification de module : je ne la fais pas sans accord.

### Effet sur les écarts déjà calculés (à ne pas arrondir)

- `carburant_controles` est une table **versionnée, append-only**, écrite **uniquement par le code de la page** `NEXUS-Carburants-v1.html` à l'enregistrement d'un relevé (`enregistrerControleDate`). **Aucun déclencheur en base ne la recalcule.** Les outils n'en écrivent aucune ligne.
- Après un **ajout** : le jour repris n'a **aucun contrôle posé** (`controle_statut = en_attente`) tant que personne n'a enregistré ce jour dans l'écran. Les contrôles du jour **suivant**, déjà posés, **gardent leur ancienne référence** (l'ancien dernier relevé) : leur écart n'est ni modifié ni recalculé. L'écran lui-même ne recalcule les jours suivants qu'après une **correction** (`reconstruireControlesSuivants`, seulement si `typeVersion = 'correction_manager'`), pas après une première saisie, bien que la bannière « Rattrapage » dise le contraire : écart à signaler.
- Après une **correction** par ces outils : les contrôles posés du jour corrigé et des jours suivants restent tels quels (des versions anciennes, jamais réécrites). Leur recalcul (nouvelles versions) n'a lieu que par l'écran, qui ne le déclenche que sur un enregistrement avec un changement réel (une re-sauvegarde sans changement est refusée : « Aucune valeur modifiée »).
- Les lectures **en direct** (`chargerControleJour`, stock estimé, commande, jour fermé) utilisent les relevés au moment de la lecture : elles voient les jaugeages repris tout de suite. Seule la **preuve posée** (contrôles) est figée.
- **Proposition, non faite (hors périmètre : un module applicatif serait touché)** : une action de recalcul des contrôles à partir d'une date, qui appellerait la fonction existante `reconstruireControlesSuivants` (aujourd'hui locale à la page, non exportée). À défaut, procédure manuelle : pour chaque jour corrigé, ré-enregistrer ce jour dans l'écran avec un changement réel et motivé. Rien n'est contourné ici : les contrôles ne sont ni écrits ni modifiés par SQL.
- Contrôle utile : les requêtes avant/après listent les contrôles des dates du fichier et du jour suivant ; elles doivent être **identiques** avant et après.

## 5. Rattacher la référence d'un bon à une visite existante (`--rattacher-reference`)

Cas d'usage : une visite de réception saisie à l'écran (mode `temps_reel`) n'a pas de référence de bon. La revalorisation du lot D désigne une ligne par la clé `(date_visite, bon_livraison_reference, carburant)` : sans référence, la clé ne désigne aucune ligne et le lot est refusé en entier. Ce mode pose la référence sur CETTE visite, et rien d'autre.

### Usage

```
node outils/reprise-receptions-carburant.js --rattacher-reference --visite <uuid de la visite> \
  --fichier <csv hors dépôt> --site <site_id> --motif <texte> --par <uuid employé> --par-nom <nom affiché> [--essai] [--retour]
```

CSV : les mêmes en-têtes que pour une reprise (`date;bl;facture;go_l;sp95_l;commentaire`), UNE seule ligne. `date` est la date ATTENDUE de la visite, `bl` la référence à poser. `go_l` et `sp95_l` restent vides (ce mode n'écrit aucun litre). `--quantite-mesuree` et `--serie` n'ont aucun sens ici et sont refusés. Comme pour les autres modes : fichier hors dépôt, aucune connexion, le SQL sort sur la sortie standard, le plan sur la sortie d'erreur (ou les deux avec `--essai`).

### Ce que fait le SQL, dans l'ordre

1. Contrôles AVANT (lecture seule) : la visite désignée, les visites du site qui portent déjà cette référence (comparaison `upper(btrim())`), la résolution de la clé du lot D, les lignes de la visite.
2. Une transaction, un bloc de gardes qui REFUSE (exception, rien n'est validé) si : le site est inconnu ; la visite n'existe pas POUR CE SITE ; sa date n'est pas celle du CSV ; son statut est `en_cours` ou `annulee_doublon` ; elle porte déjà une référence (jamais de remplacement) ; une AUTRE visite du site porte déjà cette référence (comparaison `upper(btrim())`, hors `annulee_doublon`, comme l'outil de reprise et comme le lot D) ; elle n'a aucune ligne.
3. UN SEUL `update` de `bon_livraison_reference`, par identifiant ET site, seulement si la référence est vide ou nulle. Le nombre de lignes touchées est lu (`get diagnostics`) et DOIT être exactement 1, sinon exception.
4. Vérification dans la même transaction : le nombre de lignes de la visite n'a pas changé, la référence est posée, une seule visite du site la porte.
5. Contrôles APRÈS : les mêmes quatre requêtes. Attendu : la requête 2 rend UNE ligne, la requête 3 (clé du lot D) rend `lignes_retenues = 1` pour chaque carburant de la visite.

### Référence écrite telle quelle

La référence est écrite TELLE QUELLE : espaces des extrémités retirés, AUCUNE mise en majuscules, casse et espaces internes conservés. Le script du lot D (`outils/revaloriser-couts-carburant.js`) compare en égalité stricte (`===`, sans `trim` ni `upper`). Le CSV de revalorisation doit donc porter EXACTEMENT la même chaîne, majuscules et minuscules comprises.

### Identité de service : pas par défaut, et deux refus croisés

La visite ciblée est en `temps_reel` : la garde `trg_garde_regularisation_reception` rend la main tout de suite quand `mode_saisie` n'est pas `regularisation`. Le SQL ne pose donc PAS `request.jwt.claims` par défaut, et l'outil n'exige pas `--identite-service` pour une visite `temps_reel`.
- Visite en `regularisation` SANS `--identite-service` : le SQL refuse, avec le message qui dit quoi faire (regénérer avec l'option ; en connexion directe la garde lèverait sinon 42501).
- `--identite-service` passé sur une visite qui n'est PAS en `regularisation` : le SQL REFUSE aussi. Un droit inutile n'est jamais accepté en silence, il est signalé et l'on regénère sans l'option.

### Retour arrière

`--retour` (avec les mêmes `--visite`, CSV et paramètres) génère UN SEUL `update ... set bon_livraison_reference = null` qui ne touche la visite que si la référence vaut EXACTEMENT la valeur posée. Même exigence : exactement une ligne, mêmes gardes de site, de date, de statut et de mode. Une référence différente (posée entre-temps par un autre geste) n'est jamais retirée.

### Trace : aucune colonne en base, c'est accepté

`carburant_reception_visites` n'a ni date de modification, ni auteur de modification, ni motif : le rattachement ne laisse AUCUNE trace en base. Cette absence est ACCEPTÉE. La trace est : le fil #409, le SQL généré (empreinte du CSV, auteur, motif, identifiant de la visite en commentaire d'en-tête) et les contrôles avant et après de Guardian. La clé d'idempotence de la visite n'est PAS touchée (pour une visite saisie à l'écran c'est un uuid aléatoire tiré une fois, sans rapport avec la référence).

### Ce qui est prouvé, ce qui ne l'est pas

Prouvé par `test_reprise_rattacher_reference_20261231.js` : la forme du SQL, chaque garde (un mutant par règle), l'absence d'effet de bord sur un modèle en mémoire, la casse conservée, le retour, et, avec le VRAI script du lot D sur son port en mémoire, que la clé ne désigne rien avant et exactement une ligne par carburant après. NON prouvé : l'exécution par PostgreSQL (aucune base ici) ; Guardian la mesure sur Test avant Production.

## 6. Ce qui n'est pas prouvé

Aucune base ni navigateur dans ce lot. Les épreuves prouvent la forme, le texte du SQL, les refus et la lecture par les vrais modules sur un client simulé ; **l'exécution par PostgreSQL** (déclencheurs, CHECK, garde de site, `--identite-service`) est mesurée par Guardian sur Test. Le skill `nexus-design-experience` est indisponible : il n'y a aucun écran.
