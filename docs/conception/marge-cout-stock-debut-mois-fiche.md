# MARGE-COUT-STOCK-DEBUT-MOIS : le coût du carburant vendu, calculé à partir du stock du 1er (fiche, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 3, 6, 7, 8, 12.3, 12.4, 12.7, 12.10). **Le skill `nexus-design-experience` est indisponible pour les agents** : le référentiel a été lu en entier et appliqué à la lettre, les règles utilisées sont citées au fil du texte et regroupées en section 7.

Auteur : CC. Date : 31/12/2026. Consigne : Guardian, commentaires 8264485838 (décision du gérant, 31/12, 16:16), 8264530810 (premier entré, premier sorti confirmé, 16:19) et 8264546200 (exception GNR, 16:20), relayés sur #409.

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration, aucun fichier existant modifié, aucune base lue ni écrite, aucun outil Supabase. **Aucune valeur réelle** : « Station A (fictive) », litres et prix inventés, marqués comme tels. Le moteur de commande carburant n'est pas modifié ; les pages gelées ne sont pas touchées.

Légende : **VÉRIFIÉ** = lu dans le dépôt (fichier et ligne, au `afe1a542` de `production`). **DÉCLARÉ** = dit par le gérant ou Guardian, non vérifiable sans lire la base. **PROPOSÉ** = ma recommandation. **NON LU** = je n'ai pas pu ou pas voulu le lire.

## 0. En bref

1. **La règle change, l'écran bouge peu.** Aujourd'hui le coût d'une vente est un coût moyen recalculé à chaque livraison (le tarif neuf se mélange tout de suite à tout le stock). Demain : le stock du 1er du mois part d'abord, à son coût ; ensuite les livraisons du mois, à leur tarif. Une exception, décidée : le GNR garde un prix moyen pondéré.
2. **Une seule fonction pure, une méthode par carburant.** GO et SP95 : premier entré, premier sorti. GNR : prix moyen pondéré. La méthode de chaque carburant est un **paramètre écrit et visible** (constante exportée du module de calcul), jamais une valeur cachée dans la fonction. Méthode non définie : refus visible.
3. **Aucune migration prévue.** Aucune colonne créée. Une seule lecture nouvelle : le relevé du 1er de chaque mois (`carburant_releves`, déjà lu par d'autres écrans).
4. **Aucune mesure à la livraison n'est nécessaire** pour GO et SP95 (décision du gérant). Pour le GNR, la quantité en stock au moment d'une livraison vient de la chaîne de stock du calcul, partie du relevé du 1er (section 3.5).
5. **Deux changements de comportement à connaître :** le repli actuel « stock avant livraison absent, le coût moyen devient le coût de la livraison seule » disparaît (section 2.4) ; le cas d'estimation « livraison reçue pendant le quart de la vente » n'a plus lieu d'être pour GO et SP95 (section 3.7).
6. **Mois de démarrage** : le point zéro tombe en cours de mois ; la graine du lot D, datée du point zéro, tient lieu de « stock du 1er » ce mois-là, aucun relevé du 1er n'est exigé (3.9).
7. **Relevé du 1er pris après l'ouverture** : les ventes déjà faites avant la mesure seraient comptées deux fois ; la fiche ramène le niveau mesuré à l'ouverture en lui ajoutant les ventes des quarts clos avant `mesure_le`, et dit « estimé » si la granularité manque (3.10).
8. **Dix questions fermées** pour le gérant en section 8.5 : les neuf d'origine, inchangées, plus une dixième imposée par le 3.10.

## 1. Objet et décision du gérant

Le gérant a tranché sur le point 2 de #806 (31/12, 16:16) : le coût du carburant **vendu** dans un mois se calcule à partir du **stock du 1er du mois**, valorisé au coût du mois précédent, plus les livraisons du mois au tarif du mois. Une livraison vaut le tarif du mois où elle est **reçue**. Le tarif ne change pas dans le mois : le seul mélange de prix est celui du stock du 1er. **Aucune mesure à la livraison n'est nécessaire.**

Précisions du même jour :
- **16:19, décision : premier entré, premier sorti pour le GO et le SP95.** Le stock du 1er est décompté en premier sur les ventes du mois, à son coût ; ensuite les ventes sortent des livraisons du mois, au tarif du mois. **Le prix moyen est écarté pour le GO et le SP95** : la fiche ne propose aucune option « prix moyen » pour eux.
- **16:20, exception GNR : prix moyen pondéré.** Le GNR se vend peu. À chaque livraison, le stock restant et la livraison sont mélangés au prorata des litres. Cas actuel (DÉCLARÉ) : aucune livraison de GNR depuis 2023, le coût reste celui du stock initial.
- **Méthode par carburant = paramètre écrit et visible**, pas une valeur codée en dur.

## 2. État actuel, établi par lecture du code réel

### 2.1 Où le coût moyen est calculé

| Élément | Fichier et lignes | Ce qu'il fait |
| --- | --- | --- |
| `calculerCmpApresLivraison` | `nexus-carburant-moteur.js` l.1334 à 1341 | Une livraison : `(stockAvant × cmpPrécédent + quantité × coûtLivraison) / (stockAvant + quantité)`. **Repli** : sans coût précédent, ou stock avant absent ou nul, le coût moyen devient **le coût de la livraison seule** (l.1336) |
| `calculerCmpProgressif` | `nexus-carburant-moteur.js` l.1354 à 1365 | Rejoue les livraisons coûtées dans l'ordre ; rend le coût moyen courant et le « coût de remplacement » (coût de la dernière livraison) |
| `cmpAuxVentes` | `nexus-carburant-marge.js` l.211 à 228 | Trie livraisons et ventes par date et quart, rejoue `calculerCmpApresLivraison` à chaque livraison, **attache à chaque vente le coût moyen du moment** ; marque la vente « estimée » si une livraison est dans le même quart ou si une livraison sans coût a eu lieu depuis |
| `analyserMarge` | `nexus-carburant-marge.js` l.377 à 500 | Assemble : livraisons (l.393 à 395), graine du stock initial (l.396 à 397), appel de `cmpAuxVentes` (l.426), coût de chaque quart (l.437 à 438) |
| Lecture de `jaugeage_avant_l` | `nexus-carburant-marge-donnees.js` l.65 et 69 | Somme par visite et par carburant (les deux cuves de GO s'additionnent, l.69) : c'est le `stockAvantL` de chaque livraison |
| Lecture du coût d'une ligne | `nexus-carburant-marge-donnees.js` l.64 et 77 | `cout_achat_par_litre`, plus `prix_achat_override` et `prix_achat_source_id` |
| Unité | `nexus-carburant-marge.js` l.14 | `UNITE = 100000` : cent-millièmes d'euro par litre (lot D) |

**VÉRIFIÉ : le coût moyen n'est stocké nulle part dans ce périmètre.** Il est recalculé à chaque lecture. Conséquence : une marge déjà affichée n'est archivée nulle part ; si une donnée change, le chiffre change à la lecture suivante (section 5, cas 9).

**VÉRIFIÉ : la marge ne lit aucun relevé de cuve.** Aucune occurrence de `carburant_releves` dans `nexus-carburant-marge*.js`. Le stock n'y entre que par le `jaugeage_avant_l` des visites de réception.

### 2.2 Qui lit ce calcul

Deux familles, qui **ne partagent pas le même chemin** :

| Famille | Lecteurs | Fonction appelée |
| --- | --- | --- |
| **La rubrique Marge** | `NEXUS-Carburants-Pilotage-v1.html` (rubrique Marge, effets Vente, Achat, Volume), `nexus-carburant-marge-affichage.js` (Détail des marges, « Expliquer l'écart »), via `analyserMarge` | `cmpAuxVentes` puis `calculerCmpApresLivraison` |
| **Le bloc « Économie » (effet du stock hérité)** | `NEXUS-Carburants-Pilotage-v1.html` l.5693 à 5696 et l.5729 à 5742 (valeur du stock actuel, « Coût moyen pondéré (CMP) »), `nexus-brief-donnees.js` l.211 à 213 (carte du Brief), `NEXUS-Rapport-v1.html` l.386 à 388 | `calculerCmpProgressif` puis `calculerEffetPrixStockHerite` (moteur l.1382 à 1392 : `(coût de remplacement − CMP) × stock physique`) |

Autres lecteurs : la revalorisation du lot D (`outils/revaloriser-couts-carburant.js` l.106 à 108 écrit le coût d'une ligne ; il ne calcule aucun coût moyen), la fonction SQL `carburant_revaloriser_ligne` (migration `20261230200000_carburant_cout_revalorisations.sql`), la simulation `docs/conception/lot-d-simulation-fictive.js` (rejoue le vrai noyau de marge), la référence `docs/conception/maquettes/marge-stock-carburant-calculs.js` (l.237, copie textuelle de `cmpAuxVentes`, comparée au noyau par `test_carburant_marge_identique_reference.js`) et `simulations/scenarios-carburant.js` (cité par la recherche, **NON LU en détail**).

`nexus-carburant-demarrage-mois-v1.js` **ne lit pas le coût** : c'est la suggestion du premier camion du mois (volumes, jaugeage d'ouverture), sans lien avec la marge. Il n'est pas concerné. `nexus-simulateur-promo.js` et `nexus-campagne-fiche.js` portent un « coût moyen » de produits de boutique, sans rapport.

**Point d'attention (référentiel 12.4, « un seul calcul, une seule voix »)** : si seule la rubrique Marge passe à la nouvelle règle, le bloc Économie continuera d'afficher un coût moyen par livraison : deux coûts du même carburant sur deux écrans. La fiche propose de les aligner (incrément 3, question 8).

### 2.3 Le stock initial du lot D

`analyserMarge` l.396 à 397 : le point zéro (`carburant_stock_reference_lignes`, colonnes `cout_initial_*`, lecture `chargerStocksInitiaux`, `nexus-carburant-marge-donnees.js` l.88 à 102) devient une **graine** : une livraison fictive datée « avant tout » (`'0000-01-01'`), stock avant nul, litres du point zéro, coût de la dernière facture, **confirmé**. Décision du gérant du 30/12 à 19:58 (commentaire de `stockInitialValide`, l.365 à 367) : le stock d'avant NEXUS est valorisé en totalité à la dernière facture, aucune part estimée.

### 2.4 Effet d'un stock avant absent (VÉRIFIÉ)

`calculerCmpApresLivraison` l.1336 : stock avant absent, nul ou coût précédent absent, le résultat est **le coût de la livraison seule**, sans mention. Dans `chargerLivraisonsJusquA` (l.69 à 78), une visite sans `jaugeage_avant_l` donne `stockAvantL = null`. Le coût moyen « saute » donc au coût de la livraison, **sans que l'écran le dise** (aucun cas d'estimation n'est levé). C'est un repli silencieux que la nouvelle règle supprime.

### 2.5 Les mentions « estimé » existantes (VÉRIFIÉ)

`CAS_ESTIMATION` (`nexus-carburant-marge.js` l.56 à 63), libellés à l'écran dans `nexus-carburant-marge-affichage.js` l.41 à 47 : `livraison_dans_le_quart`, `livraison_sans_cout`, `cout_non_revalorise`, `stock_initial_sans_cout`, `cout_repli_reference_fournisseur`, `prix_retrouve_non_confirme`. L'état « confirmée / estimée » s'écrit à côté de chaque chiffre dans « Détail des marges » et « Expliquer l'écart » ; le premier niveau ne porte qu'une note d'aide (`TXT_ESTIMEE`, l.40), décision du gérant du 30/12 à 19:58. La règle de chaque ligne de coût (`etatCoutLigne`, l.338 à 346) lit le type du tarif source.

### 2.6 Ce que je n'ai pas lu

Aucune donnée de base (consigne). Le détail de `simulations/scenarios-carburant.js`. La table `carburant_releves` (colonnes, politique de lecture RLS du manager et du gérant : je vois seulement que `nexus-carburant-jour-ferme.js` l.186 la lit côté client). Le corps de la fonction SQL `carburant_revaloriser_ligne` (je m'appuie sur la fiche du lot D et l'outil). La PR #806 elle-même (seulement son titre et sa branche). La fiche « effet du stock » du gérant : **je n'ai trouvé aucun fichier de ce nom** dans `docs/` ; la seule trace est la ligne 162 de `marge-stock-carburant-fiche.md` (section 6).

## 3. Règle proposée

### 3.1 Les entrées de la règle

Pour un carburant et un mois civil :
- **Stock du 1er** : le relevé du **1er au matin** (convention du dépôt : un relevé du jour D est le stock à l'ouverture de D, VÉRIFIÉ dans la fiche `carburant-jaugeage-jour-ferme-fiche.md` section 1 et dans `nexus-carburant-donnees.js` l.318 à 330). Source dans l'ordre : (1) le relevé du 1er (`stock_reel_*` ; **GO : les deux cuves obligatoires**, comme `stockReelGoTotal`, moteur l.77 à 80, jamais une somme partielle) ; (2) sinon, si le 1er est un jour non travaillé, la valeur **dérivée du relevé du lendemain** par `NexusCarburantJourFerme.deriverJours` (état `derive`, `nexus-carburant-jour-ferme.js` l.76 à 102) ; (3) sinon **« non calculable »**. **Aucun repli sur un stock théorique ou sur un autre jour.**
- **Instant de la mesure** : `mesure_le` du relevé (à défaut `created_at`, comme `instantReleve`, `nexus-carburant-jour-ferme.js` l.71), pour ne pas compter deux fois les ventes déjà faites au moment de la mesure (3.10).
- **Couches du stock** : sa composition en litres et en coûts, venue du mois précédent (section 3.4) ; pour le premier mois, la graine du lot D.
- **Livraisons du mois** : litres (`quantite_mesuree_l`) et coût de chaque ligne (`cout_achat_par_litre`, déjà au tarif du mois de réception, par le lot D) avec son état (`etatCoutLigne`).
- **Ventes du mois** : litres retenus par quart, dans l'ordre (déjà qualifiés par `qualifierJourVentes`, inchangé).
- **Méthodes** : `{ go, sp95, gnr }` (section 3.6).

### 3.2 Premier entré, premier sorti (GO et SP95)

Les litres vendus du mois sortent dans cet ordre : d'abord les couches du stock du 1er, de la plus ancienne à la plus récente, **à leur coût** ; puis les livraisons du mois, par date de réception, **à leur coût (le tarif du mois)**. Le coût d'une vente ne dépend que du **nombre de litres déjà vendus depuis le 1er**, pas de l'heure d'une livraison.

### 3.3 Prix moyen pondéré (GNR)

L'état du carburant est **une seule couche** (litres, coût moyen). À chaque livraison, dans l'ordre des dates : `nouveau coût = (stock avant × coût + litres livrés × coût de la livraison) / (stock avant + litres livrés)`. Les ventes se valorisent au coût moyen du moment. C'est la formule de `calculerCmpApresLivraison` (moteur l.1334), **sans son repli** : un stock avant inconnu devient « non calculable » (3.5).

### 3.4 Le stock de fin de mois porte le coût de ses couches restantes

La fonction rend les couches restantes en fin de mois ; ce sont les couches théoriques du mois suivant. **Le coût du stock du 1er du mois suivant est donc connu par construction**, sans lecture supplémentaire : il vient du mois précédent, jusqu'à la graine du lot D. Le relevé du 1er du mois suivant fixe les **litres** ; la composition en coûts vient des couches.

Ajustement au relevé (PROPOSÉ, question 4) : si le niveau du 1er **ramené à l'ouverture** `L0` (3.10 ; égal au litre mesuré `L` quand le relevé précède les premières ventes) diffère des couches théoriques (`T`) :
- `L0 < T` : l'écart sort des couches **les plus anciennes** (premier sorti : ces litres sont supposés déjà partis) ;
- `L0 > T` : les litres en plus sont valorisés au coût de la couche **la plus récente** ;
- l'écart est écrit dans le détail ; au-delà de `SEUIL_ECART_PCT_CORRIGER` (3 %, moteur l.72, déjà en vigueur pour le contrôle de stock), la part concernée est **estimée**.

**Cas du GNR sur plusieurs mois** (prix moyen pondéré) : une seule couche, qui traverse les mois sans changer tant qu'il n'y a pas de livraison. Au 1er du mois M+1, son coût est celui de fin de mois M. Après la première livraison, la couche unique devient le mélange ; le coût de la « couche ancienne » n'existe plus séparément. Pour GO et SP95, la couche ancienne reste séparée tant qu'elle n'est pas vendue : une liste de couches (litres, coût, mois d'entrée) ; deux couches de même coût se fusionnent.

### 3.5 GNR : où se lit la quantité en stock au moment d'une livraison

Constats VÉRIFIÉS :
- Le GNR a bien un champ de jaugeage : `stock_reel_gnr` dans `carburant_releves` (`nexus-carburant-moteur.js` l.616 ; `nexus-carburant-commande-donnees-core.js` l.299 à 302 ; écran `NEXUS-Carburants-v1.html` l.247, l.887, l.1029). Il n'a pas de total à deux cuves comme le GO (`stockReelGoTotal` ne concerne que le GO).
- **Un relevé de jaugeage du pompiste reprend l'ancienne valeur du GNR quand il n'en saisit pas** (`nexus-carburant-donnees.js` l.863 : `valeurs.gnr != null ? … : precedent.stock_reel_gnr`). Un `stock_reel_gnr` n'est donc **pas toujours une mesure du jour** : ce peut être une valeur reportée.
- La mesure à la livraison existe côté réception (`jaugeage_avant_l`, boucle sur les cuves prévues de `NEXUS-Carburant-Reception-v1.html` l.844, l.945, l.1718) ; **NON VÉRIFIÉ pour le GNR en particulier** (aucune livraison de GNR récente, DÉCLARÉ).
- La chaîne de stock documentaire (`calculerCarburant({ dernierReel, reelDuJour, livraison, mouvement, ventes })`, moteur l.136) calcule un stock théorique : dernier réel, plus livraisons, moins ventes.

**Proposition (question 5) : la source est la chaîne de stock du calcul lui-même**, une seule source : stock du relevé du 1er (mesuré), moins les litres de GNR vendus depuis le 1er, plus les livraisons de GNR déjà reçues dans le mois. Le `jaugeage_avant_l` de la visite, quand il existe, **n'entre pas dans le calcul** ; il sert à un contrôle : un écart supérieur au seuil de 3 % est écrit dans le détail. Raison : une seule source, déjà exigée par la règle du gérant (relevé du 1er), et une mesure à la livraison que la règle déclare inutile.

**Ce qui se passe s'il manque** (aucun repli silencieux) :
- pas de relevé du 1er, ou une vente de GNR du mois avant la livraison **sans litrage connu** (jour écarté : quart manquant, litrage non renseigné, doublon suspect) : le stock avant livraison est inconnu, le coût du GNR de ce mois est **non calculable** avec le motif `stock_avant_livraison_inconnu` ;
- un mois **sans livraison de GNR** n'a pas besoin du stock : le coût est celui de la couche unique reportée, **calculable même sans relevé du 1er** (PROPOSÉ, question 6). C'est le cas actuel : tant qu'il n'y a pas de livraison, le coût est celui du stock initial du lot D.

### 3.6 La fonction unique et le paramètre de méthode

Une seule fonction pure, dans `nexus-carburant-moteur.js` à côté de `calculerCmpApresLivraison` (PROPOSÉ : même lieu, même voix ; le noyau de marge continue de ne contenir aucune formule de coût). Pseudo-code :

```
METHODES_COUT_CARBURANT = { go: 'premier_entre_premier_sorti', sp95: 'premier_entre_premier_sorti', gnr: 'prix_moyen' }   // constante exportée, visible

coutDesVentesDuMois({
  carburant,                 // 'go' | 'sp95' | 'gnr'
  methode,                   // lue de METHODES_COUT_CARBURANT par l'appelant ; absente ou inconnue : refus
  couchesTheoriques,         // [{ litres, cout, etat }] fin du mois précédent, ou la graine du lot D
  stockDu1erL,               // niveau mesuré (ou dérivé) du 1er ; null si absent
  mesureLe,                  // instant de la mesure (mesure_le, sinon created_at) ; null si inconnu
  quartsClosAvantMesure,     // [{ id, litres }] ventes des quarts clos avant mesureLe (3.10) ; null si la granularité manque
  grainePointZero,           // { date, litres, cout } pour le premier mois seulement (3.9) ; sinon null
  livraisons,                // [{ date, litres, cout|null, etat }], reçues dans le mois
  ventes                     // [{ id, litres }] dans l'ordre date, quart ; litres connus uniquement
}) -> {
  statut: 'ok' | 'non_calculable',
  motif,                     // 'methode_non_definie' | 'stock_du_1er_absent' | 'stock_avant_livraison_inconnu' | 'ventes_superieures_au_stock'
  ventes: [{ id, coutParLitre, parts: [{ litres, cout, etat }], cas: [...] }],   // 'cas' = les cas d'estimation EXISTANTS
  couchesFin: [{ litres, cout, etat }],       // une seule couche pour 'prix_moyen'
  ecartJaugeL                // L0 - T, écrit dans le détail ; estime = true si 3.10 (granularité absente ou quart en cours)
}
```

Règles de la fonction : (1) `methode` absente ou inconnue : `non_calculable` avec `methode_non_definie`, **aucun défaut** ; (2) `stockDu1erL` null : `non_calculable` / `stock_du_1er_absent`, sauf `prix_moyen` sans livraison (3.5) ; (3) une livraison sans coût prend le coût de la couche précédente et lève le cas **existant** `livraison_sans_cout` ; (4) tout se compte en entiers à la même unité que le noyau (`UNITE = 100000`), en fractions exactes comme le noyau ; (5) la fonction est pure : ni lecture, ni horloge.

**Où vit le paramètre (PROPOSÉ, sans colonne ni migration)** : constante exportée `METHODES_COUT_CARBURANT` du module de calcul, passée à la fonction par l'appelant (`analyserMarge` la reçoit en entrée, comme `stocksInitiaux`). Visible : lisible dans le code, rendue par l'écran (3.8), figée par une épreuve avec mutant. Alternative écartée par défaut : un champ de `station_config` (par exemple dans `cuves_carburants`, jsonb déjà existant, VÉRIFIÉ `nexus-carburant-donnees.js` l.585 à 593, édité par `NEXUS-Parametres-Station-v1.html` l.3216). Je ne l'ai pas retenue : la méthode est une règle de métier décidée par le gérant pour tous, pas un réglage de station ; et l'écran de paramètres réécrit tout l'objet (l.3216), je n'ai **pas vérifié** qu'il conserverait une clé inconnue. **Si le gérant veut une méthode réglable par station, elle devra vivre en base : c'est la question 3.**

### 3.7 Mentions « estimé » : inchangées

La liste `CAS_ESTIMATION` ne change pas. Conséquences, dites sans les arrondir :
- `livraison_dans_le_quart` **n'est plus levé pour GO et SP95** : en premier entré, premier sorti, le coût ne dépend pas de l'heure d'une livraison du mois (même tarif). Il reste levé pour le GNR (une livraison dans le quart change le prix moyen). Le cas reste dans la liste et dans les libellés.
- `livraison_sans_cout` : libellé actuel « le coût moyen d'avant est repris » ; en couches, c'est « le coût de la couche précédente ». Le libellé reste tel quel (mentions inchangées) ; **un mot est légèrement faux pour GO et SP95** : question 9.
- `cout_non_revalorise`, `cout_repli_reference_fournisseur` : portés par la couche ; une vente qui sort d'une couche estimée porte le cas, comme aujourd'hui (`etatCoutLigne`, l.338).
- `stock_initial_sans_cout` : reste pour un carburant **sans stock initial** (section 5, cas 6).
- **Un ajout est demandé par le 3.10 (question 10)** : un cas d'estimation « niveau du 1er pris après l'ouverture, ventes d'avant la mesure non séparées ». Il vient s'ajouter à celui de la question 7 si le gérant l'accepte ; sinon l'état reste dans le détail seulement.
- Un seul ajout est demandé en question 4 : le libellé de l'**écart de jauge au-delà de 3 %**. Il n'est pas un cas d'estimation nouveau si le gérant préfère l'afficher seulement dans le détail.

### 3.8 Exemple chiffré (valeurs INVENTÉES, Station A fictive)

**Carburant GO.** Stock du 1er novembre : 10 000 L à 1,00000 €/L (coût de fin octobre). Tarifs fictifs : novembre 1,10000, décembre 1,20000. Livraisons de novembre : 10 000 L le 5, 10 000 L le 12, au tarif de novembre. Ventes de novembre : 22 000 L (4 000 avant le 5, 7 000 jusqu'au 12, 11 000 ensuite). Livraison de décembre : 15 000 L le 3 à 1,20000 ; ventes de décembre : 17 000 L (3 000 avant le 3, 14 000 ensuite). Les relevés du 1er concordent avec les couches (écart nul).

| | Calcul actuel (coût moyen par livraison) | Règle proposée (premier entré, premier sorti) |
| --- | --- | --- |
| Novembre : coût des 22 000 L vendus | 4 000 × 1,00000 + 7 000 × 1,06250 + 11 000 × 1,08224 = **23 342,11 €** (1,06100 €/L) | 10 000 × 1,00000 + 12 000 × 1,10000 = **23 200,00 €** (1,05455 €/L) |
| Stock au 1er décembre : 8 000 L | à **1,08224 €/L** (mélange) | à **1,10000 €/L** (le tarif de novembre, intact) |
| Décembre : coût des 17 000 L vendus | 3 000 × 1,08224 + 14 000 × 1,17056 = **19 634,54 €** (1,15497 €/L) | 8 000 × 1,10000 + 9 000 × 1,20000 = **19 600,00 €** (1,15294 €/L) |
| Stock de fin décembre : 6 000 L | à **1,17056 €/L** (7 023,36 €) | à **1,20000 €/L** (7 200,00 €) |

Lecture : sur novembre la marge actuelle est **sous-estimée de 142,11 €** (le tarif de novembre était déjà mélangé au stock d'octobre dès le 5 novembre) ; sur décembre, de 34,54 €. La règle proposée donne le même résultat quelle que soit l'heure des livraisons du mois, et le stock de fin de mois garde son coût réel.

**Carburant GNR (prix moyen pondéré).** Stock initial valorisé à la dernière facture (lot D) : 3 000 L à 0,95000 €/L (valeurs fictives). Novembre : aucune livraison, 400 L vendus à **0,95000 €/L** (couche unique reportée : le coût ne bouge pas). Décembre : relevé du 1er = 2 600 L ; 100 L vendus avant la livraison ; livraison de 5 000 L le 10 à 1,15000 (tarif de décembre) ; stock avant livraison, par la chaîne : 2 600 − 100 = 2 500 L. Nouveau coût : (2 500 × 0,95000 + 5 000 × 1,15000) / 7 500 = **1,08333 €/L**. Les 300 L vendus ensuite sortent à 1,08333. Coût de décembre : 100 × 0,95000 + 300 × 1,08333 = **420,00 €** ; le premier entré, premier sorti aurait donné 400 × 0,95000 = 380,00 €. Stock de fin de décembre : 7 200 L à 1,08333 €/L ; en janvier, sans nouvelle livraison, le GNR se vend à 1,08333.

### 3.9 Mois de démarrage : la graine tient lieu de « stock du 1er »

**VÉRIFIÉ** : la graine du lot D est lue du point zéro (`carburant_stock_reference_lignes`, joint à `carburant_stock_references.date`, `nexus-carburant-marge-donnees.js` l.88 à 102). `stocksInitiaux[carburant]` porte `{ cout, litresStock, dateRef }`, où **`dateRef` est la date du point zéro** (l.98 à 101 ; `stockInitialValide`, `nexus-carburant-marge.js` l.367 à 371). Mais `analyserMarge` pose la graine à la date **`'0000-01-01'`** (l.397) et ne garde `dateRef` que dans `info.stockInitial` (l.399) : **aujourd'hui le calcul ne regarde pas la date du point zéro**, et toute vente de la fenêtre, même antérieure au point zéro, sort de la graine.

Règle proposée :
- le point zéro n'est pas un 1er du mois : il tombe en cours de mois. Pour ce **premier mois**, la graine, datée de `dateRef`, **tient lieu de « stock du 1er »** ; **aucun relevé du 1er n'est exigé ce mois-là** ;
- seules les ventes **postérieures** au point zéro sortent des couches ; les ventes antérieures sont **hors calcul de coût** (motif écrit : « avant le point zéro du JJ/MM ») ; pour les ventes **de la date du point zéro elle-même**, même règle que 3.10 (instant de la mesure du point zéro : NON LU, la table n'a pas été lue) ;
- la ligne de méthode affiche la **date du point zéro** (7.2) ;
- à partir du mois suivant, la règle générale s'applique : relevé du 1er, couches de fin de mois.

### 3.10 Relevé du 1er pris après l'ouverture : ne pas compter deux fois

**Le problème.** Le relevé du 1er est le stock « à l'ouverture » (convention du 3.1), mais `mesure_le` montre qu'il est parfois pris après les premières ventes. Le niveau mesuré `L` est alors **déjà diminué** des ventes faites avant la mesure. Ces ventes sont aussi dans les ventes du mois. Avec l'ajustement du 3.4 (`L < T` : l'écart sort de la couche la plus ancienne), elles sortent **deux fois** de la couche ancienne.

**Ce que le code permet (VÉRIFIÉ)** : les ventes viennent d'`audits_caisse`, **une ligne par date et par quart** (`chargerQuartsPlage`, `nexus-carburant-marge-donnees.js` l.36 à 40, fonction `chargerQuartsPlage`), sans heure. L'instant de la mesure existe : `mesure_le` (`nexus-carburant-jour-ferme.js` l.186 et 71). Les quarts attendus viennent de `station_config.horaires` (clés `quart1`, `quart2`, ...), mais le code de la marge n'en lit que les **noms** (`nexus-carburants-p0-fixes.js` l.56 à 63) : **NON LU** : si l'heure de fin de chaque quart figure dans cette valeur.

**Choix : la piste (a).** Ramener le niveau à l'ouverture : `L0 = L + ventes des quarts clos avant mesure_le` (litres déjà retenus par la marge, quart par quart). L'ajustement du 3.4 se calcule ensuite sur `L0`. Les ventes du mois restent **entières** dans la liste des ventes : elles sortent une seule fois, des couches. Raison du choix, contre la piste (b) (exclure ces quarts de l'ajustement) : (b) donne le même résultat chiffré, mais demande de marquer des quarts « exclus » dans deux endroits ; (a) tient en une ligne de la fonction, reste lisible (« le niveau d'ouverture reconstitué est de X L ») et **n'invente aucune mesure** : elle ajoute des ventes **déjà enregistrées** à une mesure réelle.

**Exemple chiffré (valeurs INVENTÉES, Station A fictive, GO)** : couches théoriques de fin de mois : T = 8 000 L à 1,10000 ; livraisons du mois : 15 000 L à 1,20000 ; ventes du mois : 17 000 L, dont 600 L au quart 1 du 1er (heures fictives : quart 1 de 05 h 00 à 09 h 30). Le relevé est pris à 10 h 00 : L = 7 400 L. Le niveau d'ouverture réel était 8 000 L.

| | Sans la correction | Avec la correction (a) |
| --- | --- | --- |
| Niveau utilisé pour l'ajustement | L = 7 400 L, écart −600 L : la couche ancienne tombe à 7 400 L | L0 = 7 400 + 600 = 8 000 L, écart 0 : la couche ancienne reste à 8 000 L |
| Coût des 17 000 L vendus | 7 400 × 1,10000 + 9 600 × 1,20000 = **19 660,00 €** | 8 000 × 1,10000 + 9 000 × 1,20000 = **19 600,00 €** |
| Effet | 600 L sortent **deux fois** de la couche ancienne (écart de jauge puis ventes) : +60,00 € de coût, marge sous-estimée de 60,00 € | le calcul retrouve l'exemple de 3.8 |

**Si la granularité manque** (aucun quart clos identifiable : heure de fin de quart non disponible, ou `mesure_le` et `created_at` absents) **ou si la mesure tombe pendant un quart** (la part déjà vendue de ce quart est inconnue) : **pas de repli silencieux, pas de « non calculable » général**. Le calcul retient seulement les quarts clos identifiables, et l'**écart de jauge est dit estimé** (cas d'estimation de la question 10), avec le texte de 7.2 ; la marge n'est pas bloquée. Si l'écart d'ajustement (`L0 − T`) est plus petit que les litres du quart en cours ou non identifiés, aucun ajustement n'est appliqué à la composition des couches et le détail écrit pourquoi.

## 4. Effet sur la revalorisation du lot D et sur l'outil de reprise

### 4.1 Revalorisation du lot D

- **Le coût d'une ligne revalorisée est l'entrée de chaque couche.** La ligne reste la seule source du coût d'une livraison (`cout_achat_par_litre`, VÉRIFIÉ `nexus-carburant-marge-donnees.js` l.77). La source `facture` de la trace est déjà reflétée dans la ligne (état confirmé par `etatCoutLigne`). La trace immuable `carburant_cout_revalorisations` **n'est lue par aucun calcul** : elle prouve, elle ne valorise pas.
- **Le stock du 1er porte le coût de ses couches**, donc d'abord celui des lignes des mois précédents, puis la graine `cout_initial_*`. Revaloriser une ligne d'un mois M change le coût de la couche qui en vient, **et donc les mois suivants tant que cette couche est dans le stock**. Même propriété qu'aujourd'hui (le coût moyen se rejoue), plus lisible : la couche garde sa date.
- La règle 2 du lot D (« un nouveau tarif ne s'applique jamais aux litres déjà en cuve ») est **garantie par construction** pour GO et SP95. Pour le GNR, le mélange au prorata des litres respecte la même règle : seul le stock restant est pondéré.
- **Aucun changement** de la table, des colonnes `cout_initial_*`, de la fonction SQL ni des triggers. **Aucune migration.**
- La **simulation fictive du lot D** (`docs/conception/lot-d-simulation-fictive.js`) rejoue le noyau actuel : ses résultats ne seront plus ceux de l'écran après le code. À mettre à jour au code, **pas dans cette fiche** (elle ne modifie aucun fichier existant).

### 4.2 Outil de reprise (PR #806)

DÉCLARÉ (consigne) : les visites reprises n'ont pas de mesure à la livraison. **La nouvelle règle n'en a pas besoin** pour GO et SP95 : seul compte le coût de la ligne et le relevé du 1er de chaque mois. Aujourd'hui une visite reprise sans `jaugeage_avant_l` fait sauter le coût moyen au coût de la livraison, en silence (2.4) ; **ce défaut disparaît**. Pour le GNR : un GNR repris n'a pas de mesure ; la chaîne de stock (3.5) fournit le stock avant livraison, sans mesure. Aucune écriture de mesure par la reprise, comme le gérant l'a décidé. Je n'ai pas lu #806 (2.6).

## 5. Cas limites (ce que l'écran affiche, sans repli silencieux)

| # | Cas | Calcul | Ce que l'écran dit |
| --- | --- | --- | --- |
| 1 | **1er sans jaugeage** | Le 1er non travaillé : valeur dérivée du relevé du lendemain (`derive`). Sinon `non_calculable` | « Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. » Le carburant sort du total, comme tout carburant incomplet (`analyserMarge` l.474 à 477) |
| 2 | **Mois sans livraison** | GO et SP95 : les ventes sortent du stock du 1er seul. GNR : couche unique reportée (calculable même sans relevé, 3.5) | Rien de particulier : la ligne de méthode dit « aucune livraison ce mois » |
| 3 | **Ventes supérieures au stock connu** (stock du 1er plus livraisons) | Les litres au-delà n'ont aucune couche : jamais un coût inventé. Ces ventes sont écartées du calcul comme un jour sans prix | Motif « ventes supérieures au stock connu : xxx L sans coût » ; le carburant sort du total |
| 4 | **Livraison reçue le dernier jour du mois, relevé du 1er matin** | Le relevé du 1er contient déjà ces litres : ils sont dans la couche de fin de mois, **au tarif du mois de réception** | Rien : la couche garde son tarif (la ligne du lot D porte le tarif du mois de la visite) |
| 5 | **Deux cuves de GO** | Total des deux cuves, comme `stockReelGoTotal` ; une cuve non relevée : **pas de somme partielle**, `non_calculable` | Même texte que le cas 1, avec « GO : cuve 2 non relevée » |
| 6 | **Carburant sans stock initial** (ni graine du lot D, ni couche) | Comportement actuel conservé : le coût de la première livraison coûtée est repris pour les ventes d'avant, **cas existant** `stock_initial_sans_cout` | « estimé : stock d'avant la première livraison coûtée » (libellé existant) |
| 7 | **Mois de démarrage** (aucun mois précédent) | La graine du lot D, **datée du point zéro** (`dateRef`), tient lieu de « stock du 1er » ; **aucun relevé du 1er exigé ce mois-là** ; seules les ventes postérieures au point zéro sortent des couches (3.9) | La ligne de méthode donne la date du point zéro ; ventes avant : « hors calcul de coût : avant le point zéro du JJ/MM » ; sans graine ni livraison coûtée : « aucun coût d'achat » (motif existant `aucun_cout`) |
| 8 | **Correction rétroactive d'un jaugeage du 1er** | Le calcul rejoue à la lecture suivante : le coût du mois **et des mois suivants** change (les couches changent) | Aucune archive n'existe (2.1) : la marge affichée change sans trace. Le détail écrit le niveau et la date du relevé utilisé (3.9), de sorte qu'une lecture avant et après se compare par la valeur écrite |
| 9 | **Écart entre relevé du 1er et couches théoriques** | Ajustement 3.4 | « Écart de jauge : −120 L par rapport au stock attendu, retirés de la couche la plus ancienne. » Estimé si plus de 3 % |
| 10 | **Jour écarté dans le mois** (quart manquant, litrage non renseigné) | Premier entré, premier sorti dépend du nombre de litres déjà vendus : les litres d'un jour écarté décalent la position des ventes suivantes. Le jour écarté reste hors de la marge (règle actuelle) | Motif existant du jour écarté. **Risque** : une vente après un jour écarté peut sortir d'une autre couche. PROPOSÉ (question 7) : les ventes **postérieures au premier jour écarté** et qui franchissent un changement de couche sont dites estimées |
| 11 | **GNR : stock inconnu au moment d'une livraison** | `stock_avant_livraison_inconnu`, GNR non calculable pour le mois (3.5) | « Coût non calculable : le stock de GNR avant la livraison du 10 décembre n'est pas connu. Saisissez le relevé du 1er décembre ou complétez les ventes de GNR du 1er au 10. » |
| 12 | **GNR : livraison après une longue période sans livraison** | Prix moyen pondéré : la couche reportée (litres de la chaîne, coût du stock initial du lot D) est mélangée à la livraison, au prorata | Aucune mention nouvelle ; la ligne de méthode du GNR donne le coût avant et après |
| 13 | **GNR : stock initial valorisé à la dernière facture (lot D)** | C'est la couche de départ, **confirmée** (décision du 30/12, 19:58) | Aucune mention d'estimation |
| 15 | **Relevé du 1er pris après les premières ventes** | `L0 = L + ventes des quarts clos avant mesure_le` (3.10) ; granularité absente ou quart en cours : écart de jauge **estimé** | « Niveau d'ouverture reconstitué : 8 000 L (7 400 L mesurés à 10 h 00, plus 600 L vendus avant la mesure). » ou, estimé : voir 7.2 |
| 14 | **Méthode d'un carburant non définie** | `non_calculable` / `methode_non_definie`, aucun défaut | « Coût non calculable : aucune méthode de coût n'est définie pour le GNR. » (3.6) |

## 6. Lien avec la rubrique Marge, fiche « effet du stock »

Que propose la fiche existante (VÉRIFIÉ, `marge-stock-carburant-fiche.md` l.162) : l'effet du stock en cuve est **déjà dans la marge** par le coût C ; l'écran « Expliquer l'écart » peut le **nommer** (coût moyen des litres vendus contre tarif en vigueur) mais **ne l'ajoute jamais** aux trois effets Vente, Achat, Volume. Le gérant n'a pas encore arbitré cette fiche (DÉCLARÉ).

Ce que la fonction rend gratuitement, **sans que la présente fiche l'impose** : pour un mois, la part des litres vendus qui sortent de la couche du stock du 1er, son coût et l'écart avec le tarif du mois. En exemple : novembre, 10 000 L à 1,00000 contre 1,10000, effet de 1 000,00 € sur le coût (le coût était plus bas que le tarif du mois). Pour le GNR : la couche reportée contre le prix de la dernière livraison. Les `parts` de la sortie de la fonction suffisent : aucune seconde formule. L'exposer à l'écran, et sous quelle forme, reste l'arbitrage de la fiche « effet du stock ». Le calcul actuel `calculerEffetPrixStockHerite` (moteur l.1382) ne serait pas supprimé par ce lot (question 8).

## 7. Écran

### 7.1 Ce qui change

**Peu.** Le premier niveau de la rubrique Marge ne change ni de structure ni de texte : mêmes chiffres, même note d'aide `TXT_ESTIMEE`, même bouton principal existant (« Expliquer l'écart »). Les montants changent de valeur (exemple, 3.8). Une seule chose est ajoutée, **au niveau 3** (preuves et méthode, derrière le « Détail des marges » existant) : une ligne de méthode par carburant. Pas de maquette HTML ; schéma d'une ligne :

`GO · Méthode : premier entré, premier sorti · Stock du 1er décembre : 8 000 L à 1,10000 €/L (relevé du 01/12)`

### 7.2 Textes exacts (PROPOSÉS)

- GO et SP95 : **« Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois. »**
- GNR : **« Méthode de coût : prix moyen pondéré. À chaque livraison, le stock restant et la livraison sont mélangés au prorata des litres. »**
- Mois de démarrage : **« Méthode de coût : premier entré, premier sorti. Point de départ : stock du point zéro du 18/11 (8 000 L à 1,10000 €/L). Les ventes d'avant le point zéro ne sont pas comptées. »** (date fictive)
- Relevé pris après l'ouverture : **« Niveau d'ouverture du 1er décembre reconstitué : 8 000 L (7 400 L mesurés à 10 h 00, plus 600 L vendus avant la mesure). »**
- Relevé pris après l'ouverture, ventes d'avant la mesure non séparées, **estimé** : **« Écart de jauge au 1er décembre estimé : le relevé a été pris à 10 h 00 et les ventes d'avant la mesure ne sont pas toutes connues. »**
- Écart de jauge : **« Écart de jauge au 1er décembre : −120 L par rapport au stock attendu. »**
- Non calculable, relevé du 1er absent : **« Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. »**
- Non calculable, méthode absente : **« Coût non calculable : aucune méthode de coût n'est définie pour le GNR. »**
- Non calculable, ventes supérieures au stock : **« Coût non calculable pour 1 200 L : les ventes du mois dépassent le stock connu (stock du 1er et livraisons). »**
- Non calculable, GNR : **« Coût non calculable : le stock de GNR avant la livraison du 10 décembre n'est pas connu. Saisissez le relevé du 1er décembre ou complétez les ventes de GNR du 1er au 10. »**

### 7.3 Règles du référentiel appliquées

- Niveaux de lecture (section 3) : la méthode est une **preuve** (niveau 3), elle ne monte pas au niveau 1 parce qu'elle ne change pas la décision ; un seul chevron, celui du détail existant.
- Règle 6.11 et 12.3 : une donnée incertaine le dit ; chaque « non calculable » porte un **motif lisible et une explication** (ce qui manque, comment l'obtenir) ; une épreuve vérifie qu'aucun motif n'est sans libellé ; jamais un zéro à la place d'une donnée absente. Les mots « estimée / confirmée » du Détail sont **inchangés** (décision du gérant, 30/12, 19:58). L'alignement sur les quatre états de 12.3 est un autre arbitrage, hors de ce lot.
- Règle « donné une fois » (12.3, 7755320062) : la méthode d'un carburant se dit **une fois** par carburant, pas sur chaque ligne ; le « non calculable » se dit une fois par carburant, pas par quart.
- Règle 6.6 et 12.7 : pas d'icône (i) ni de bulle : `nexus-definitions.js` n'existe pas (lot R5), les bulles sont désactivées ; l'explication est écrite en clair dans le détail.
- Règle 12.1 : montants avec centimes ; prix au litre à 5 décimales (`decimales`), `montantHtml` sans copie locale.
- Règle 12.4 : la page affiche, le moteur calcule ; épreuve « aucune formule de coût dans la page » avec mutant.
- Règle 6.4 : aucun nouveau bouton ; aucune action nouvelle ; une seule action principale conservée.
- Règle 6.10 : paragraphes de trois lignes au plus ; aucune carte nouvelle de plus de quatre données.
- Recette (8 et 12.10) : captures Jour et Nuit à 320, 375, 390, 430, 768, 1 024, 1 280 et 1 440 px, valeurs avant et après, par Guardian ; cas non calculable simulé. Le test de compréhension (cinq questions) porte sur le Détail.

## 8. Épreuves, incréments, déploiement, risques, questions

### 8.1 Épreuves prévues (avec mutants attendus)

| Épreuve | Ce qu'elle prouve | Mutants |
| --- | --- | --- |
| Valeurs de référence | l'exemple de 3.8 (GO et GNR) à l'unité du noyau, en fractions exactes | coût moyen par livraison réintroduit ; ordre des couches inversé ; GNR en premier entré, premier sorti |
| Ordre des couches | le stock du 1er sort avant les livraisons, quelle que soit l'heure des livraisons | tri des ventes par heure de livraison |
| Méthode par carburant | GO et SP95 en couches, GNR en prix moyen ; méthode lue du paramètre | méthode codée en dur dans la fonction ; défaut silencieux pour un carburant inconnu |
| Méthode non définie | refus visible `methode_non_definie`, aucun repli | repli sur le premier entré, premier sorti |
| Stock du 1er absent | `non_calculable`, jamais le coût de la livraison seule (fin du repli de l.1336) ; GO avec une seule cuve relevée : non calculable | somme partielle des cuves ; repli sur stock théorique |
| Chaîne de stock GNR | stock avant livraison = relevé du 1er moins ventes ; jour écarté : `stock_avant_livraison_inconnu` | ventes d'un jour écarté comptées à zéro |
| Ventes supérieures au stock | litres sans couche écartés, motif écrit, aucun coût inventé | couche fictive au dernier coût |
| Livraison sans coût | cas existant `livraison_sans_cout`, coût de la couche précédente | cas absent |
| Chaînage des mois | `couchesFin` du mois M = `couchesTheoriques` du mois M+1 ; couche ancienne GNR traverse trois mois | couches perdues d'un mois à l'autre |
| Écart de jauge | retrait par les couches anciennes ; seuil de 3 % ; écart écrit | écart silencieux |
| Mois de démarrage | la graine datée du point zéro tient lieu de stock du 1er ; aucun relevé du 1er exigé ; ventes antérieures au point zéro hors calcul ; la ligne de méthode affiche la date | graine datée `'0000-01-01'` (comportement actuel) ; relevé du 1er exigé ce mois-là |
| Relevé pris après l'ouverture | `L0 = L + ventes des quarts clos avant mesure_le` ; l'exemple de 3.10 donne 19 600,00 € et non 19 660,00 € ; granularité absente : écart de jauge estimé, pas de repli silencieux | **sans la correction, le double compte réapparaît** (écart calculé sur `L` au lieu de `L0`) ; quarts après `mesure_le` ajoutés à tort ; granularité absente traitée comme zéro |
| Pureté | aucune lecture, aucune horloge | appel réseau ajouté |
| Une seule voix | aucun calcul de coût dans `analyserMarge`, la page, le Brief, le Rapport ; `calculerCmpApresLivraison` n'est plus appelé hors de la fonction | formule locale |
| Motifs et mentions | liste `CAS_ESTIMATION` inchangée (épreuve de texte) ; aucun motif sans libellé | libellé supprimé |
| Identité de la référence | `test_carburant_marge_identique_reference.js` compare le texte du noyau à la référence : la référence `marge-stock-carburant-calculs.js` est mise à jour **dans le même incrément**, dite à la revue | référence non mise à jour |
| Effet du stock (bloc Économie) | même couche donne le même coût sur la rubrique Marge et sur Économie | deux coûts différents |
| Recette | Guardian, section 7.3 | |

### 8.2 Incréments (une PR chacun)

1. **Fonction pure et paramètre** : `coutDesVentesDuMois` et `METHODES_COUT_CARBURANT` dans le moteur, épreuves 8.1 (sauf branchement). Aucun écran changé.
2. **Lecture du relevé du 1er et branchement de la marge** : `nexus-carburant-marge-donnees.js` lit le relevé du 1er de chaque mois de la fenêtre (24 mois au plus pour 12 mois et sa référence) ; `analyserMarge` remplace `cmpAuxVentes` ; la référence de l'épreuve d'identité est mise à jour ; lignes de méthode et motifs « non calculable » au détail.
3. **Alignement du bloc Économie, du Brief et du Rapport** sur la même fonction (coût du stock actuel = valeur des couches restantes divisée par les litres). Si le gérant préfère laisser Économie sur le coût moyen, cet incrément est retiré et la différence est écrite à l'écran (question 8).
4. **Simulation et nettoyage** : mise à jour de `lot-d-simulation-fictive.js` ; retrait de `calculerCmpApresLivraison` s'il n'a plus d'appelant.

### 8.3 Ordre de déploiement

**Aucune migration.** Pas de colonne, pas de politique, pas de fonction SQL. Code seul, dans l'ordre 1, 2, 3, 4. Le gel : aucune page gelée touchée, le moteur de commande carburant non modifié. Retour arrière : revenir à la version précédente du code ; rien n'est écrit en base, rien à défaire.

### 8.4 Risques

1. **Le relevé du 1er manque souvent** : beaucoup de mois seraient « non calculables » aujourd'hui, **alors qu'ils sont calculés sans le dire**. C'est voulu (pas de repli silencieux), mais l'effet visible sera un recul de la couverture. À mesurer sur Test par Guardian avant le déploiement (je n'ai lu aucune donnée).
2. **Plusieurs coûts de livraison dans un même mois** (prix spécifique `prix_achat_override`) : les couches sortent dans l'ordre des dates, sans contrôle d'ordre intra-journée.
3. **Deux voix pendant l'incrément 2** : la rubrique Marge à la nouvelle règle, Économie à l'ancienne, tant que l'incrément 3 n'est pas livré.
4. **Référence figée** : `test_carburant_marge_identique_reference.js` compare du texte ; toute modification de `cmpAuxVentes` exige la mise à jour de la référence, sinon l'épreuve rougit.
5. **Jour écarté** (cas 10) : le rang des ventes suivantes dans les couches devient incertain.
6. **Heure de fin des quarts** (NON LU) : si `horaires` ne la porte pas, la correction du 3.10 est souvent « estimée ». À vérifier au code, avant l'incrément 2.
7. **Aucune archive** des marges affichées : une correction de jaugeage du 1er change les mois suivants sans trace (cas 8).

### 8.5 Ce qui reste à arbitrer par le gérant (questions fermées)

1. **Le paramètre de méthode vit-il dans le module de calcul, identique pour toutes les stations ?** Recommandation : **oui**, constante exportée visible (3.6) ; la méthode est une règle de métier, pas un réglage de station.
2. **Faut-il écrire la méthode de chaque carburant à l'écran, une fois par carburant, au niveau du détail ?** Recommandation : **oui**, textes de 7.2.
3. **La méthode devra-t-elle un jour se régler par station ?** Si oui, elle vivrait en base (une clé dans `cuves_carburants` ou une colonne) : migration et écran de paramètres à prévoir. Recommandation : **non**, pas maintenant.
4. **Écart entre le relevé du 1er et le stock attendu : l'écart sort des couches les plus anciennes (en moins) ou s'ajoute au coût de la couche la plus récente (en plus), écrit au détail, estimé au-delà de 3 % ?** Recommandation : **oui**.
5. **GNR : la quantité en stock au moment d'une livraison se lit-elle dans la chaîne de stock du calcul (relevé du 1er moins ventes), la mesure à la livraison ne servant qu'au contrôle ?** Recommandation : **oui**.
6. **GNR : un mois sans livraison reste-t-il calculable sans relevé du 1er (coût de la couche reportée) ?** Recommandation : **oui** (le stock n'a aucun effet sur le coût sans livraison).
7. **Après un jour écarté, les ventes qui franchissent un changement de couche sont-elles dites estimées ?** Recommandation : **oui**, par un cas d'estimation d'une phrase ajouté à la liste (seul ajout possible à `CAS_ESTIMATION`), sinon la fiche ne pourrait pas rester muette.
8. **Le bloc Économie, le Brief et le Rapport passent-ils sur la même fonction (incrément 3) ?** Recommandation : **oui** (une seule voix, référentiel 12.4).
9. **Le libellé du cas `livraison_sans_cout` (« le coût moyen d'avant est repris ») est-il conservé tel quel, ou remplacé par « le coût de la couche précédente est repris » pour GO et SP95 ?** Recommandation : **remplacé**, un mot ; sinon il reste légèrement faux pour GO et SP95 (3.7).
10. **Question ajoutée par le 3.10 : un cas d'estimation d'une phrase est-il ajouté à la liste (« niveau du 1er pris après l'ouverture, ventes d'avant la mesure non séparées ») ?** Recommandation : **oui** ; sinon l'état serait seulement dans le détail et la marge ne porterait pas la mention « estimée » sur ces mois.

Les questions 1 à 9 sont inchangées.

## Annexe : fiche courte (gabarit de la section 7 du référentiel)

1. Utilisateur cible : gérant (rubrique Marge de Carburants Performance).
2. Besoin principal : un coût du carburant vendu qui suit le stock réel du 1er, sans que le tarif neuf se mélange à tout le stock.
3. Trois informations à comprendre en premier : la marge du mois, son état « estimée » ou « confirmée », la méthode de coût (au détail).
4. Actions possibles : « Expliquer l'écart » (existant) ; aucune action nouvelle.
5. Canevas : espace d'analyse existant ; blocs A à D inchangés ; bloc E (détail) enrichi d'une ligne de méthode.
6. Composants réutilisés : détail des marges, `montantHtml`, mentions existantes.
7. Réservé aux détails : méthode, couches, écart de jauge, motifs.
8. Premier écran à 375 × 812 et 1 280 × 800 : inchangé.
9. États : calculé ; estimé ; non calculable avec motif ; chargement et erreur de lecture inchangés.
10. Exceptions à la charte : aucune.
11. Maquette : schéma d'une ligne (7.1).

---

**Livrable : fiche seulement.** Le skill `nexus-design-experience` était indisponible. Aucune valeur réelle, aucun nom réel.
