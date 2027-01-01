# MARGE-COUT-STOCK-DEBUT-MOIS : le coût du carburant vendu, calculé à partir du stock du 1er (fiche, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 3, 6, 7, 8, 12.3, 12.4, 12.7, 12.10). **Le skill `nexus-design-experience` est indisponible pour les agents** : le référentiel a été lu en entier et appliqué à la lettre, les règles utilisées sont citées au fil du texte et regroupées en section 7.

Auteur : CC. Date : 31/12/2026. Consigne : Guardian, commentaires 8264485838 (décision du gérant, 31/12, 16:16), 8264530810 (premier entré, premier sorti confirmé, 16:19) et 8264546200 (exception GNR, 16:20), relayés sur #409.

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration, aucun fichier existant modifié, aucune base lue ni écrite, aucun outil Supabase. **Aucune valeur réelle** : « Station A (fictive) », litres et prix inventés, marqués comme tels. Le moteur de commande carburant n'est pas modifié ; les pages gelées ne sont pas touchées.

Légende : **VÉRIFIÉ** = lu dans le dépôt (fichier et ligne, au `afe1a542` de `production`). **DÉCLARÉ** = dit par le gérant ou Guardian, non vérifiable sans lire la base. **PROPOSÉ** = ma recommandation. **NON LU** = je n'ai pas pu ou pas voulu le lire.

## 0. En bref

1. **Règle validée par le gérant (31/12, 19:45).** Le stock du 1er part d'abord, à son coût ; ensuite les livraisons du mois, au tarif du mois. Premier entré, premier sorti pour GO et SP95, prix moyen pondéré pour le GNR. Une méthode par carburant, identique pour toutes les stations, sans réglage local.
2. **Une seule fonction pure, une méthode par carburant**, la méthode étant un paramètre écrit et visible (constante exportée du module de calcul), affiché dans « Détail des marges ». Méthode non définie : refus visible.
3. **Aucune migration prévue.** Une seule lecture nouvelle : le relevé du 1er de chaque mois (`carburant_releves`, déjà lu par d'autres écrans), avec son heure `mesure_le`.
4. **Point de départ : le volume mesuré au 1er, à l'heure du jaugeage.** Seules les ventes postérieures à la mesure sortent du stock du 1er. Le niveau mesuré n'est jamais « ramené » à l'ouverture (la piste (a) de la version précédente est retirée).
5. **Aucune affectation automatique de l'écart**, valorisation sur la pile attendue **à titre provisoire**. Le stock mesuré reste la base du suivi physique ; les litres d'écart restent « à vérifier », sans prix. **En cas de manque, les litres d'ancien stock vendus sont plafonnés au volume mesuré** (décision maintenue) ; **l'affectation du manque aux couches les plus récentes est provisoire** (décision du 31/12, 21:43) : elle peut **augmenter** la marge affichée quand le tarif baisse, et la sortie porte **les deux scénarios** (manque retiré des couches les plus récentes, ou des plus anciennes), le détail affichant l'autre (3.11). « Marge estimée : écart de jauge d'origine inconnue » même sous 3 % ; « Jaugeage à vérifier » au-delà de 3 % du stock attendu.
6. **Une sortie de synthèse** donne, par mois et par carburant, ce qui est calculé, estimé ou non calculable, l'effet des changements de tarif (comparé **au tarif d'achat du mois de la vente**, jamais au coût du 1er janvier, avec la **source du tarif** affichée), lu côté marge, l'effet possible de l'écart de jaugeage, les ventes manquantes et les dates réellement couvertes, **séparément**, sans seconde formule (3.12). **Le gérant voit ce tableau sur les données réelles avant tout branchement d'écran.**
7. **Le même calcul sert dans Pilotage, Brief et Rapport, à date identique** : l'alignement devient obligatoire, il n'est plus une option.
8. **Mois de démarrage** : le point zéro tombe en cours de mois ; la graine du lot D, datée du point zéro, tient lieu de « stock du 1er » ce mois-là, aucun relevé du 1er n'est exigé (3.9).
9. **Changements de comportement** : le repli actuel « stock avant livraison absent, le coût moyen devient le coût de la livraison seule » disparaît (2.4) ; le cas d'estimation « livraison reçue pendant le quart de la vente » n'a plus lieu d'être pour GO et SP95 (3.7).
10. **Ce qui reste réellement ouvert** (8.5) : plus aucune question de décision. Les questions 10 à 20 sont tranchées (16 : lecture de la trace, « Origine du prix à confirmer », 3.12 ; 17 : exigence du lot suivant, 3.16 ; 18 : règle en 3.14 ; 19 : GNR garde le niveau mesuré, stock attendu à côté, 3.15 ; 20 : PR séparée fusionnée). Restent la méthode A du GO et du SP95 (provisoire jusqu'au tableau réel) et le contrôle du jaugeage avant livraison du GNR (donnée à ajouter à l'instantané).
11. **Incrément 1** : fonction pure, paramètre de méthode, épreuves et **outil de lecture seule** qui produit le tableau ; **aucun branchement d'écran** avant que le gérant ait vu ce tableau (8.2, 8.3).

## 1. Objet et décision du gérant

Le gérant a tranché sur le point 2 de #806 (31/12, 16:16) : le coût du carburant **vendu** dans un mois se calcule à partir du **stock du 1er du mois**, valorisé au coût du mois précédent, plus les livraisons du mois au tarif du mois. Une livraison vaut le tarif du mois où elle est **reçue**. Le tarif ne change pas dans le mois : le seul mélange de prix est celui du stock du 1er. **Aucune mesure à la livraison n'est nécessaire** (sauf contrôle, GNR).

Décisions du même jour :
- **16:19 : premier entré, premier sorti pour le GO et le SP95.** Le prix moyen est écarté pour eux.
- **16:20 : exception GNR, prix moyen pondéré** (le GNR se vend peu). Cas actuel (DÉCLARÉ) : aucune livraison de GNR depuis 2023, le coût reste celui du stock initial.
- **Méthode par carburant = paramètre écrit et visible.**
- **19:45 : arbitrage sur les neuf questions de la première version** (tableau en 8.5) : méthode identique pour toutes les stations et affichée dans « Détail des marges » ; **départ au volume mesuré au 1er, à l'heure du jaugeage** ; **aucune affectation automatique de l'écart** ; « Marge estimée » même sous 3 % si l'origine de l'écart est inconnue et s'il modifie la valorisation, « Jaugeage à vérifier » au-delà de 3 % ; **même calcul dans Pilotage, Brief et Rapport, à date identique** ; libellé exact quand le prix d'une livraison manque ; dates manquantes et marge partielle affichées.
- **20:37 : décisions du gérant sur la valorisation de l'écart** : valorisation sur la pile attendue, à titre provisoire ; stock mesuré = base du suivi physique, litres d'écart « à vérifier » sans prix ; plafond des litres d'ancien stock à L en cas de manque ; effet tarif mois par mois et par carburant, au tarif d'achat du mois de la vente, source du tarif affichée (question 11 tranchée) ; « Marge estimée : écart de jauge d'origine inconnue » validé (question 10 tranchée) ; écart cumulé = solde restant à expliquer, pas une somme ; **le bouton de déclaration d'origine viendra dans le lot suivant, il est hors périmètre de ce lot** ; épreuves exigées (écart positif, écart négatif, écart qui persiste deux mois) ; incrément 1 sans branchement d'écran.
- **21:43 : réponses aux questions 12 à 15** : **12, oui** (libellé « Solde à expliquer », deux relevés à +300 L donnent +300 L, seule la part expliquée est remise à zéro, l'historique est conservé) ; **13, oui** (la méthode A reste provisoire, le gérant revoit le tableau réel avant tout branchement d'écran) ; **14, non comme règle durable** (plafond maintenu, affectation du manque aux couches récentes provisoire, l'autre scénario s'affiche au détail, épreuves dans les deux sens de variation des prix, et la phrase « la marge ne peut jamais être surestimée » est fausse quand le tarif baisse) ; **15, oui si la source est bien le barème du fournisseur** (« prix de gros maximal » tant que la facture de la livraison ne confirme pas le coût ; une saisie manager seule ne suffit jamais).
- **Exigence avant mise en ligne** : voir, par mois et par carburant, ce qui est calculé, estimé ou non calculable, le montant cumulé de l'effet des changements de tarif (distingué des écarts de jaugeage et des ventes manquantes) et les dates réellement couvertes.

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
- **Stock du 1er** : le relevé du 1er (convention du dépôt : un relevé du jour D est le stock à l'ouverture de D, VÉRIFIÉ dans la fiche `carburant-jaugeage-jour-ferme-fiche.md` section 1 et dans `nexus-carburant-donnees.js` l.318 à 330), **pris à l'heure de sa mesure `mesure_le`** (à défaut `created_at`, comme `instantReleve`, `nexus-carburant-jour-ferme.js` l.71). Source dans l'ordre : (1) le relevé du 1er (`stock_reel_*` ; **GO : les deux cuves obligatoires**, comme `stockReelGoTotal`, moteur l.77 à 80, jamais une somme partielle) ; (2) sinon, si le 1er est un jour non travaillé, la valeur **dérivée du relevé du lendemain** (`NexusCarburantJourFerme.deriverJours`, état `derive`, `nexus-carburant-jour-ferme.js` l.76 à 102 ; aucune vente ce jour-là, donc aucune question d'heure) ; (3) sinon **« non calculable »**, sauf le GNR sans livraison (3.5). **Aucun repli sur un stock théorique ou sur un autre jour.**
- **Couches attendues** : la composition en litres et en coûts du stock, venue des couches de fin du mois précédent (3.4) ; pour le premier mois, la graine du lot D (3.9).
- **Livraisons du mois** : litres (`quantite_mesuree_l`) et coût de chaque ligne (`cout_achat_par_litre`, déjà au tarif du mois de réception, par le lot D) avec son état (`etatCoutLigne`).
- **Ventes du mois** : litres par quart, dans l'ordre (déjà qualifiés par `qualifierJourVentes`, inchangé), chacune **classée** par rapport à l'heure de la mesure du 1er : `avant`, `apres`, `en_cours`, `inconnue` (3.10).
- **Méthodes** : `{ go, sp95, gnr }` (3.6).

### 3.2 Premier entré, premier sorti (GO et SP95)

Les litres vendus du mois sortent dans cet ordre : d'abord les couches du stock du 1er, de la plus ancienne à la plus récente, **à leur coût** ; puis les livraisons du mois, par date de réception, **à leur coût (le tarif du mois)**. Le coût d'une vente ne dépend que du **nombre de litres déjà vendus depuis le 1er**, pas de l'heure d'une livraison.

### 3.3 Prix moyen pondéré (GNR)

L'état du carburant est **une seule couche** (litres, coût moyen). À chaque livraison, dans l'ordre des dates : `nouveau coût = (stock avant × coût + litres livrés × coût de la livraison) / (stock avant + litres livrés)`. Les ventes se valorisent au coût moyen du moment. C'est la formule de `calculerCmpApresLivraison` (moteur l.1334), **sans son repli** : un stock avant inconnu devient « non calculable » (3.5).

### 3.4 Le stock de fin de mois porte le coût de ses couches restantes

La fonction rend les couches restantes en fin de mois : ce sont les **couches attendues** du mois suivant. **Le coût du stock du 1er du mois suivant est donc connu par construction**, sans lecture supplémentaire : il vient du mois précédent, jusqu'à la graine du lot D.

**Le relevé du 1er ne modifie jamais les couches.** Il fixe le point de départ en litres, à son heure ; la différence avec ce qui était attendu est un **écart**, qui s'affiche (3.11) et n'est affecté à aucune couche. La version précédente retirait l'écart de la couche la plus ancienne et ajoutait l'excédent à la couche la plus récente : **c'était une affectation automatique, elle est retirée** (décision du gérant du 31/12, 19:45).

Écart du 1er : `écart = L − A`, avec `L` le niveau mesuré et `A` le niveau attendu **à l'heure de la mesure** (`A = T − ventes déjà faites avant la mesure`, `T` = litres des couches attendues, 3.10).

**Cas du GNR sur plusieurs mois** (prix moyen pondéré) : une seule couche, qui traverse les mois sans changer tant qu'il n'y a pas de livraison. Après une livraison, la couche unique est le mélange ; le coût de l'ancienne couche n'existe plus séparément. Pour GO et SP95, la couche ancienne reste séparée tant qu'elle n'est pas vendue : une liste de couches (litres, coût, mois d'entrée) ; deux couches de même coût se fusionnent.

### 3.5 GNR : où se lit la quantité en stock au moment d'une livraison

Constats VÉRIFIÉS :
- Le GNR a bien un champ de jaugeage : `stock_reel_gnr` dans `carburant_releves` (`nexus-carburant-moteur.js` l.616 ; `nexus-carburant-commande-donnees-core.js` l.299 à 302 ; écran `NEXUS-Carburants-v1.html` l.247, l.887, l.1029). Il n'a pas de total à deux cuves comme le GO (`stockReelGoTotal` ne concerne que le GO).
- **Un relevé de jaugeage du pompiste reprend l'ancienne valeur du GNR quand il n'en saisit pas** (`nexus-carburant-donnees.js` l.863 : `valeurs.gnr != null ? … : precedent.stock_reel_gnr`). Un `stock_reel_gnr` n'est donc **pas toujours une mesure du jour** : ce peut être une valeur reportée.
- La mesure à la livraison existe côté réception (`jaugeage_avant_l`, boucle sur les cuves prévues de `NEXUS-Carburant-Reception-v1.html` l.844, l.945, l.1718) ; **NON VÉRIFIÉ pour le GNR en particulier** (aucune livraison de GNR récente, DÉCLARÉ).
- La chaîne de stock documentaire (`calculerCarburant({ dernierReel, reelDuJour, livraison, mouvement, ventes })`, moteur l.136) calcule un stock théorique : dernier réel, plus livraisons, moins ventes.

**Décision du gérant (question 5, oui avec précision)** : avant chaque livraison de GNR, le stock en cuve est le **stock du 1er (relevé à son heure), plus les réceptions précédentes du mois, moins les ventes enregistrées depuis le relevé**. La **mesure à la livraison** (`jaugeage_avant_l`, quand elle existe) sert de **contrôle** : un écart avec la chaîne est affiché en litres et en pourcentage, et son effet possible sur la valorisation est calculé comme celui de l'écart du 1er (3.11) ; elle n'est jamais substituée à la chaîne.

**Ce qui se passe s'il manque** (aucun repli silencieux) :
- pas de relevé du 1er, ou une vente de GNR avant la livraison **sans litrage connu** (jour manquant ou écarté) : le stock avant livraison est inconnu, le coût du GNR de ce mois est **non calculable** avec le motif `stock_avant_livraison_inconnu` ; le détail donne les dates manquantes (3.12) ;
- **un mois sans livraison de GNR** (question 6, oui sous condition) : le coût d'achat ne change pas (le prix de vente peut changer). Il est **calculable sans relevé du 1er** si le coût du stock précédent est connu et si les ventes du mois sont complètes. Un jaugeage manquant ne bloque donc pas, à lui seul, la marge du GNR dans ce cas.

**Deux livraisons de GNR dans le même mois** : la chaîne passe par chaque livraison : le stock avant la seconde livraison est celui d'après la première, moins les ventes entre les deux. Exemple en 3.8.

### 3.6 La fonction unique et le paramètre de méthode

Une seule fonction pure, **dans un nouveau fichier `nexus-carburant-cout-couches.js`** (PROPOSÉ ; changement par rapport à la version précédente, qui la mettait dans `nexus-carburant-moteur.js` : le moteur de commande carburant n'est pas modifié, et le fichier se charge à côté de lui). Le noyau de marge continue de ne contenir aucune formule de coût. Pseudo-code :

```
METHODES_COUT_CARBURANT = { go: 'premier_entre_premier_sorti', sp95: 'premier_entre_premier_sorti', gnr: 'prix_moyen' }   // constante exportée, visible, identique pour toutes les stations

coutDesVentesDuMois({
  carburant, methode,        // methode lue de METHODES_COUT_CARBURANT par l'appelant ; absente ou inconnue : refus
  couchesAttendues,          // [{ litres, cout, etat }] fin du mois précédent (pile valorisée, plafond appliqué) ; ou la graine du lot D
  couchesEnregistrees,       // [{ litres, cout, etat }] pile tenue sans aucune mesure, jamais plafonnée : sert au solde et à l'effet de l'écart (3.13)
  releveDu1er,               // { litres, mesureLe } ; null si absent. LITRES = L : base du suivi physique ET plafond des litres d'ancien stock (3.11)
  grainePointZero,           // { date, litres, cout } premier mois seulement (3.9) ; sinon null
  livraisons,                // [{ date, litres, cout|null, etat }] reçues dans le mois
  ventes,                    // [{ id, date, quart, litres, position }] position : 'avant' | 'apres' | 'en_cours' | 'inconnue'
  tarifDuMois,               // { prix, sourceType, traceSource, referenceTarif } : tarif d'achat du mois de la vente (carburant_tarifs_achat) avec sa trace du lot D (3.12) ; null si absent : effetTarif non disponible
  tracesLignes,              // { ligneId: 'facture' | 'tarif' | null } : ce que la trace du lot D dit du coût de chaque livraison (3.12)
  joursAttendus              // dates du mois ; sert à lister les dates manquantes
}) -> {
  statut: 'ok' | 'non_calculable', motif,   // 'methode_non_definie' | 'stock_du_1er_absent' | 'stock_avant_livraison_inconnu' | 'ventes_superieures_au_stock'
  ventes: [{ id, coutParLitre, parts: [{ litres, cout, etat }], cas: [...] }],   // cas = cas d'estimation (3.7)
  couchesFin, couchesFinEnregistrees,       // une seule couche pour 'prix_moyen'
  litresAExpliquer,                         // niveau physique mesuré en fin de mois moins niveau attendu, SANS prix (3.11)
  synthese                                  // 3.12 : composantes séparées
}
```

Règles : (1) `methode` absente ou inconnue : `non_calculable` / `methode_non_definie`, **aucun défaut** ; (2) relevé du 1er absent : `non_calculable` / `stock_du_1er_absent`, sauf GNR sans livraison (3.5) ; (3) une livraison sans coût prend le coût du stock avant livraison, avec le libellé exact « Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. » (3.7) ; (4) tout se compte en entiers à l'unité du noyau (`UNITE = 100000`), en fractions exactes comme le noyau ; (5) la fonction est pure : ni lecture, ni horloge ; (6) **une seule routine de sortie des litres** (`sortir(pile, litres)`) sert à la valorisation affichée, à la référence et aux calculs d'effet de l'écart : une seule formule, appelée sur des piles différentes, jamais une seconde formule ; (7) **le plafond des litres d'ancien stock** (3.11) est une règle de cette routine, pas du code d'affichage.

**Où vit le paramètre** : constante exportée `METHODES_COUT_CARBURANT` du module de calcul, passée à la fonction par l'appelant. **Décision du gérant (31/12, 19:45) : une méthode par carburant, identique pour toutes les stations, sans réglage local pour l'instant** ; aucune colonne, aucune migration. Visible dans le code, affichée à l'écran (7.2), figée par une épreuve avec mutant. Si un réglage par station devenait nécessaire, la méthode devrait vivre en base (une clé de `station_config.cuves_carburants`, jsonb édité par `NEXUS-Parametres-Station-v1.html` l.3216, ou une colonne) : ce serait une nouvelle décision, avec migration ; **je n'ai pas vérifié** que l'écran de paramètres conserverait une clé inconnue.

### 3.7 Mentions « estimé »

La liste `CAS_ESTIMATION` ne change pas, hormis les trois ajouts ou libellés ci-dessous, que le gérant a validés ou que sa décision implique :
- `livraison_dans_le_quart` **n'est plus levé pour GO et SP95** : en premier entré, premier sorti, le coût ne dépend pas de l'heure d'une livraison du mois. Il reste levé pour le GNR. Le cas reste dans la liste.
- `livraison_sans_cout` : **libellé exact validé (question 9)** : **« Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. »** Il remplace « livraison sans coût : le coût moyen d'avant est repris ».
- `cout_non_revalorise`, `cout_repli_reference_fournisseur` : portés par la couche ; une vente qui sort d'une couche estimée porte le cas, comme aujourd'hui (`etatCoutLigne`, l.338).
- `stock_initial_sans_cout` : reste pour un carburant **sans stock initial** (section 5, cas 6).
- **Ajout validé (question 7, oui)** : un cas « ventes dont la répartition entre l'ancien et le nouveau stock est estimée » quand un jour de ventes manque : libellé de 7.2.
- **Ajout VALIDÉ (question 10 tranchée, 31/12, 20:37)** : **« Marge estimée : écart de jauge d'origine inconnue »**, quand cet écart modifie la valorisation, **même sous 3 %** ; au-delà de 3 % du stock attendu, « Jaugeage à vérifier » s'ajoute.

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

**Effet des changements de tarif (composante séparée, 3.12).** Le prix de vente suit le tarif du mois : sur la marge, le seul effet d'un changement de tarif est celui du stock acheté à l'ancien prix. Le tarif de référence `r` est donc **le tarif du mois de la vente**, évalué mois par mois (question 11, recommandation de Guardian) : effet (sur le coût) = Σ litres × (coût de la couche − tarif du mois), puis addition des mois.
- **Novembre** (tarif 1,10000) : 10 000 L du stock d'octobre × (1,00000 − 1,10000) + 12 000 L de livraisons × (1,10000 − 1,10000) = **−1 000,00 € sur le coût, soit +1 000,00 € de marge**. Contrôle : 22 000 L × 1,10000 = 24 200,00 € ; 24 200,00 − 1 000,00 = 23 200,00 €.
- **Décembre** (tarif 1,20000) : 8 000 L × (1,10000 − 1,20000) + 9 000 L × (1,20000 − 1,20000) = **−800,00 € sur le coût, soit +800,00 € de marge**. Contrôle : 17 000 L × 1,20000 = 20 400,00 € ; 20 400,00 − 800,00 = 19 600,00 €.
- **Cumul : −1 800,00 € sur le coût, soit +1 800,00 € de marge.**
- Aucun écart de jaugeage et aucune vente manquante dans cet exemple : les deux autres composantes sont nulles. Pour comparaison, avec le calcul actuel le même effet vaut −857,89 € (novembre) et −765,46 € (décembre), puisque le tarif neuf se mélange au stock dès la première livraison : écart avec la règle proposée 142,11 € et 34,54 €, soit 176,65 €.
- GNR de décembre (premier exemple, 400 L vendus, coût 420,00 €, tarif fictif de 1,15000) : 420,00 − 400 × 1,15000 = **−40,00 € sur le coût, soit +40,00 € de marge** (le stock ancien, à 0,95000, coûte moins que le tarif du mois).

**GNR, deux livraisons dans le même mois (valeurs fictives)** : on reprend le GNR de décembre ci-dessus (relevé du 1er 2 600 L à 0,95000) et on ajoute une seconde livraison de 3 000 L le 20 à 1,15000. Ventes : 100 L avant la livraison du 10, 150 L entre les deux, 150 L après la seconde (400 L en tout). Stock avant la livraison du 10 : 2 500 L, coût après : 1,08333. Stock avant la livraison du 20 : 2 500 + 5 000 − 150 = 7 350 L. Nouveau coût : (7 350 × 1,08333 + 3 000 × 1,15000) / 10 350 = **1,10266 €/L**. Coût de décembre : 100 × 0,95000 + 150 × 1,08333 + 150 × 1,10266 = **422,90 €**.

### 3.9 Mois de démarrage : la graine tient lieu de « stock du 1er »

**VÉRIFIÉ** : la graine du lot D est lue du point zéro (`carburant_stock_reference_lignes`, joint à `carburant_stock_references.date`, `nexus-carburant-marge-donnees.js` l.88 à 102). `stocksInitiaux[carburant]` porte `{ cout, litresStock, dateRef }`, où **`dateRef` est la date du point zéro** (l.98 à 101 ; `stockInitialValide`, `nexus-carburant-marge.js` l.367 à 371). Mais `analyserMarge` pose la graine à la date **`'0000-01-01'`** (l.397) et ne garde `dateRef` que dans `info.stockInitial` (l.399) : **aujourd'hui le calcul ne regarde pas la date du point zéro**, et toute vente de la fenêtre, même antérieure au point zéro, sort de la graine.

Règle proposée :
- le point zéro n'est pas un 1er du mois : il tombe en cours de mois. Pour ce **premier mois**, la graine, datée de `dateRef`, **tient lieu de « stock du 1er »** ; **aucun relevé du 1er n'est exigé ce mois-là** ;
- seules les ventes **postérieures** au point zéro sortent des couches ; les ventes antérieures sont **hors calcul de coût** (motif écrit : « avant le point zéro du JJ/MM ») ; pour les ventes **de la date du point zéro elle-même**, même règle que 3.10 (instant de la mesure du point zéro : NON LU, la table n'a pas été lue) ;
- la ligne de méthode affiche la **date du point zéro** (7.2) ;
- à partir du mois suivant, la règle générale s'applique : relevé du 1er, couches de fin de mois.
- **Correction (01/01, recette de #809, défaut 1)** : quand le point zéro porte l'heure de sa mesure (`pointZero.mesure_le`, instant UTC ; côté extraction : `carburant_stock_references.heure` avec sa date, sinon `created_at`, sinon le `mesure_le` du relevé du même jour), **la règle du relevé du 1er s'applique au jour du point zéro** : les ventes d'un quart terminé avant la mesure sont déjà dans le stock mesuré ; celles d'un quart commencé à la mesure ou après comptent ; un quart en cours donne un **intervalle** de coût ; une livraison **postérieure ou égale** à la mesure (heure de la visite) est **comptée**, une livraison antérieure est déjà dans le stock mesuré. **Sans `mesure_le`** : comportement inchangé (livraison et ventes du jour écartées) **avec la cause « Point zéro sans heure de mesure »**. Voir 3.14.

### 3.10 Relevé du 1er à son heure : les ventes d'un quart en cours

**Décision du gérant (4, modifiée)** : on part du **volume mesuré au 1er, à l'heure du jaugeage (`mesure_le`)**. Seules les ventes **postérieures à la mesure** sortent du stock du 1er ; celles d'avant la mesure sont déjà dans le niveau mesuré. Cela règle le double compte signalé par Guardian (8268036851, point 2) : **on ne « ramène » plus le niveau à l'ouverture** (la piste (a) `L0 = L + ventes des quarts clos` est retirée).

**Comment cela se calcule.** Les litres vendus du mois sortent de la pile (couches attendues, puis livraisons) **dans l'ordre, à partir du début**, quelle que soit l'heure de la mesure : le coût de ventes ne dépend que du nombre de litres déjà vendus. L'heure de la mesure sert **à calculer l'écart**, rien d'autre : `A = T − ventes d'avant la mesure`, `écart = L − A`. Il n'y a donc ni double compte ni correction.

**Exemple chiffré (valeurs INVENTÉES, GO)** : couches attendues T = 8 000 L ; quart 1 du 1er de 05 h 00 à 09 h 30 (heures fictives), 600 L vendus ; relevé à 10 h 00 : L = 7 400 L. Le quart 1 est clos avant la mesure : A = 8 000 − 600 = 7 400 L, **écart 0**. Comparer L à T donnerait −600 L (−7,5 %) : un faux « Jaugeage à vérifier ». Les 17 000 L vendus du mois (dont ces 600 L) sortent de la pile depuis le début : coût 19 600,00 € (exemple de 3.8), une seule fois.

**Ce que le code permet (VÉRIFIÉ)** : les ventes viennent d'`audits_caisse`, **une ligne par date et par quart** (`chargerQuartsPlage`, `nexus-carburant-marge-donnees.js` l.36), **sans heure**. L'instant de la mesure existe (`mesure_le`, `nexus-carburant-jour-ferme.js` l.186 et 71). Les quarts attendus viennent de `station_config.horaires` (clés `quart1`, `quart2`, ...) ; le code de la marge n'en lit que les **noms** (`nexus-carburants-p0-fixes.js` l.56 à 63). **NON LU** : si l'heure de début et de fin de chaque quart figure dans cette valeur.

**Un quart en cours au moment de la mesure** : la part déjà vendue de ce quart est inconnue (le litrage est celui du quart entier). Son litrage `Q` est donc classé `en_cours` : `A` n'est plus un nombre mais un intervalle `[T − Sclos − Q ; T − Sclos]`, et l'écart aussi.

**Si la granularité manque** (aucune heure de quart, ou `mesure_le` et `created_at` absents) : tous les quarts du jour de la mesure (et des jours suivants jusqu'à la mesure) sont classés `inconnue`. **Même traitement qu'un quart en cours, sans repli silencieux** : l'écart s'affiche comme un intervalle, la marge est dite estimée, aucun chiffre unique n'est inventé.

**Exemple d'un quart en cours** : relevé à 07 h 00, pendant le quart 1 (600 L au total), L = 7 800 L, T = 8 000 L. A est compris entre 7 400 L (tout le quart 1 vendu avant la mesure) et 8 000 L (rien) : l'écart est compris entre **−200 L (−2,5 %)** et **+400 L (+5,4 %)**. L'écran écrit l'intervalle et la mention « Marge estimée » si l'effet sur la valorisation n'est pas nul ; « Jaugeage à vérifier » **seulement** si tout l'intervalle dépasse 3 % (ce qui n'est pas le cas ici, l'intervalle contient 0).

### 3.11 Écart entre le stock mesuré et le stock attendu : valorisation provisoire, plafond, deux scénarios

**Décisions du gérant (31/12, 20:37 puis 21:43).** Valorisation sur la **pile attendue A, à titre provisoire**. (a) Le **stock mesuré reste la base du suivi physique** ; les litres d'écart restent « à vérifier », **sans prix attribué automatiquement**. (b) **Manque (L < A) : ne jamais valoriser comme vendus plus de litres d'ancien stock que le volume mesuré au départ** (le plafond est **maintenu**). (c) **L'affectation du manque à la couche la plus récente est provisoire** (question 14 : non comme règle durable) : elle peut augmenter la marge affichée ; **l'autre scénario s'affiche au détail**.

**Les définitions.** `P` = la pile attendue : couches attendues (de la plus ancienne à la plus récente), puis livraisons du mois par date. `S` = litres vendus du mois dont le litrage est connu. `sortir(pile, S)` = le coût des `S` premiers litres de la pile (une seule routine). `A` = niveau attendu à l'heure de la mesure ; `e = L − A` ; pourcentage `e / A`.

**Deux scénarios, toujours calculés (les mêmes pour excédent et manque)** : les litres d'écart sont rattachés (1) aux **couches les plus récentes** du stock du 1er, ou (2) aux **couches les plus anciennes**. Pour un **manque**, rattacher à un scénario = **retirer** ces litres de ces couches ; pour un **excédent** = **ajouter** ces litres au coût de ces couches. Chaque scénario est une pile, passée à la même routine `sortir`.

**Valorisation affichée (provisoire).**
- **Manque** : le scénario (1), **les litres manquants sont retirés des couches les plus récentes du stock du 1er**. C'est exactement le **plafond** : les litres du stock du 1er qui sortent au coût des couches anciennes sont limités à `min(T, S_avant + L)` (`S_avant` = ventes d'avant la mesure) ; au-delà, les ventes sortent des livraisons du mois.
- **Excédent** : `sortir(P, S)` sur la pile attendue ; les `e` litres en plus ne reçoivent **aucun prix** (`litresAExpliquer = +e`).

**Le plafond est-il compatible avec « valorisation sur la pile attendue A » ?** **Pas entièrement, et je le dis.** **Correction (01/01, recette de #809)** : tant que `S ≤ L`, il ne change **pas le coût affiché** (même valeur que sur la pile attendue), mais **l'effet possible n'est pas nul** : le scénario « couches anciennes » donne un autre coût (exemple ci-dessous, 7 530,00 € contre 7 500,00 €), donc le mois est « estimé ». Dès que `S > L`, **il change la valeur du coût** par rapport à la pile attendue, **dans un sens qui dépend du sens de variation des prix** (voir ci-dessous). Il **équivaut à rattacher le manque aux couches les plus récentes** : c'est l'hypothèse provisoire.

**CORRECTION (revue du 31/12, 21:43).** La version précédente écrivait que le plafond servait à « ne jamais surévaluer la marge » et que la borne la plus proche de zéro était « la plus prudente ». **C'est faux quand le tarif baisse.** Exemples recalculés par script ci-dessous.

**Exemple chiffré (valeurs INVENTÉES, GO), manque de 300 L, 17 000 L vendus, relevé pris avant toute vente, L = 7 700 L.**

| Sens des prix | Stock attendu au 1er ; livraison de décembre | Coût sur la pile attendue | Scénario 1 : manque retiré des couches **récentes** (affiché) | Scénario 2 : manque retiré des couches **anciennes** | Marge du scénario 1, comparée à la pile attendue | Marge du scénario 1, comparée au scénario 2 |
| --- | --- | --- | --- | --- | --- | --- |
| **Hausse** du tarif | 2 000 L à 1,00000 + 6 000 L à 1,10000 ; 15 000 L à 1,20000 | 19 400,00 € | **19 430,00 €** | 19 460,00 € | **−30,00 €** (plus basse) | **+30,00 €** (plus haute : le scénario 1 **surestime** par rapport au scénario 2) |
| **Baisse** du tarif | 2 000 L à 1,20000 + 6 000 L à 1,10000 ; 15 000 L à 1,00000 | 18 000,00 € | **17 970,00 €** | 17 940,00 € | **+30,00 €** (plus haute : le plafond **augmente** la marge) | **−30,00 €** (plus basse : le scénario 1 **sous-estime** par rapport au scénario 2) |

**Lecture.** Comparé à la pile attendue, le plafond **abaisse** la marge si le tarif monte et **l'augmente** si le tarif baisse : la marge affichée **peut donc être surestimée** (par rapport à la pile attendue quand le tarif baisse, par rapport au scénario 2 quand le tarif monte). Aucun sens de variation ne rend le scénario 1 « sûr ». C'est pourquoi le scénario 2 s'affiche toujours (7.2).

**Excédent de 300 L** (L = 8 300 L ; physique de fin de mois : 6 300 L contre 6 000 L attendus) : coût affiché sur la pile attendue, puis les deux scénarios :

| Sens des prix | Pile attendue (affichée) | Excédent aux couches récentes (au coût de la couche la plus récente du stock du 1er, à la fin du stock du 1er) | Excédent aux couches anciennes (au coût de la couche la plus ancienne, en tête) | Effet possible sur la marge |
| --- | --- | --- | --- | --- |
| Hausse | 19 400,00 € | 19 370,00 € | 19 340,00 € | de **+30,00 €** à **+60,00 €** |
| Baisse | 18 000,00 € | 18 030,00 € | 18 060,00 € | de **−30,00 €** à **−60,00 €** |

Autres cas, tarif en hausse (stock 2 000 L à 1,00000 + 6 000 L à 1,10000) : écart faible de +80 L (+1,00 %) : de +8,00 € à +16,00 € ; manque faible de −80 L : coût affiché 19 408,00 € (scénario 1), scénario 2 : 19 416,00 € ; manque avec 7 000 L vendus (`S ≤ L`) : coût affiché **7 500,00 €** (scénario 1, identique à la pile attendue) ; **scénario 2 : 7 530,00 €** (1 700 L à 1,00000 + 5 300 L à 1,10000) ; **effet possible −30,00 € sur la marge, mois « estimé »** (**erreur corrigée** : la version précédente écrivait « 7 500,00 € dans les deux scénarios, effet 0,00 € », faux pour le scénario 2) ; manque avec 7 800 L vendus (`L < S < A`) : 8 390,00 € contre 8 380,00 € sur la pile attendue ; excédent avec 1 500 L vendus : 1 500,00 €, **effet 0,00 €**, « Jaugeage à vérifier » seulement. Avec une seule couche (8 000 L à 1,10000, livraison 15 000 L à 1,20000) : manque de 300 L : 19 630,00 € dans les deux scénarios ; excédent de 300 L : 19 570,00 € dans les deux scénarios.

**La phrase de borne (une seule, en clair).** Le détail affiche **une seule borne**, et garde l'**intervalle en dessous** si les deux bornes diffèrent. **Le sens (« supérieure » ou « inférieure ») vient du signe calculé, il n'est jamais écrit d'avance.**
- **Règle de choix : la borne la plus proche de zéro**, c'est-à-dire **le plus petit écart de marge certain** entre le chiffre affiché et les deux scénarios. **Je retire le mot « prudente »** : cette borne n'annonce jamais plus d'écart que le minimum certain, mais elle **n'est pas prudente quant au sens** (elle peut annoncer une marge plus haute). La règle reste **vraie dans les deux sens de variation des prix** (elle sélectionne une valeur absolue), son commentaire ne l'était pas.
- **Pour un manque**, le chiffre affiché est déjà l'un des deux scénarios : la borne la plus proche de zéro vaut 0 ; la phrase prend l'**autre** borne, avec « au plus ».
- **Excédent, hausse** : **« Si les 300 L proviennent de l'ancien stock, la marge serait supérieure de 30 €. »** puis **« Selon la couche d'origine : de 30 € à 60 €. »** **Excédent, baisse** : **« Si les 300 L proviennent de l'ancien stock, la marge serait inférieure de 30 €. »** puis **« Selon la couche d'origine : de 30 € à 60 € de moins. »**
- **Manque, hausse** : **« Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus. »** **Manque, baisse** : **« Si les 300 L manquants provenaient de l'ancien stock, la marge serait supérieure de 30 € au plus. »**
- **Gabarit** : « Si les {N} L {manquants }provien{nent|draient} de l'ancien stock, la marge serait {supérieure|inférieure} de {X} €{ au plus}. » `{N}` = litres d'écart, `{X}` = la borne la plus proche de zéro (ou l'autre borne pour un manque).
- **Une seule couche** (les deux scénarios coïncident) : pour un excédent, la phrase sans intervalle ; pour un manque, **« Les 300 L manquants sont retirés du stock du 1er : la marge est inférieure de 30 € à celle du stock attendu. »** (hausse) ou « supérieure de 30 € » (baisse).
- Signes opposés (écart en intervalle, 3.10 ; ou prix non monotones) : pas de phrase unique, seulement l'intervalle **« entre {bas} € et {haut} € »**.

**Limites** : (a) les deux scénarios ne sont pas des bornes absolues : un excédent peut être une livraison non enregistrée à un autre tarif ; (b) l'écart persiste d'un mois à l'autre (3.13) ; (c) pour le GNR (une seule couche), l'effet de l'écart passe par le poids de la livraison suivante (3.5) ; (d) la valorisation sur A reste **provisoire** : le gérant revoit le tableau réel avant tout branchement d'écran (8.3).

### 3.12 La sortie de synthèse : trois composantes séparées, sans seconde formule

Exigence du gérant : voir, **par mois et par carburant**, (i) ce qui est calculé, estimé ou non calculable, (ii) le **montant cumulé de l'effet des changements de tarif**, **distingué** des écarts de jaugeage et des ventes manquantes, (iii) les **dates réellement couvertes**. Structure de la sortie `synthese` de la fonction (pas de seconde fonction) :

```
synthese: {
  mois: 'AAAA-MM', carburant,
  etat: 'calcule' | 'estime' | 'non_calculable',   // les trois états de (i)
  motifs: [...], causesEstime: ['ecart_jaugeage', 'repartition_estimee', 'prix_achat_manquant', ...],
  couverture: { de, a, joursAttendus, joursCouverts, joursManquants: ['AAAA-MM-JJ', ...] },   // (iii)
  litresVendusConnus, litresNonCouverts,                // litres dans la marge ; litres hors calcul (3.10 et ventes supérieures au stock)
  coutReference,        // litresVendusConnus x tarifDuMois : le coût si tout avait été acheté au tarif du mois de la vente (question 11)
  coutCalcule,          // sortie(P, S) = C_ref
  effetTarif: { sourceTarif, coutEur, margeEur, parCouche: [{ cout, litres, coutEur }] },   // coutEur = somme de litres x (cout - tarifDuMois), EXACT ; margeEur = -coutEur (une dérivation, pas une seconde formule)
  effetEcart: {                                          // jamais ajouté à effetTarif
    ecartL, ecartPct, litresAExpliquer,
    scenarios: {                                          // LES DEUX SCÉNARIOS, toujours présents quand l'écart n'est pas nul (3.11)
      couchesRecentes:  { coutEur, margeEur, ecartMargeVsAffiche },   // manque retiré des couches les plus récentes (= plafond) / excédent au coût des plus récentes
      couchesAnciennes: { coutEur, margeEur, ecartMargeVsAffiche }    // manque retiré des couches les plus anciennes / excédent au coût des plus anciennes
    },
    affiche: 'couchesRecentes' | 'pileAttendue',          // manque : couchesRecentes (provisoire) ; excédent : pileAttendue
    phrase: { bornePlusProcheDeZero, sens: 'superieure' | 'inferieure', auPlus: true|false }   // dérivée des deux scénarios, sans seconde formule
  },
  soldeAExpliquer: { litres, ecartNouveauL, historique: [{ mois, litres }] },   // 3.13
  ventesManquantes: { jours: [...], marginePartielle: true }     // aucun montant inventé
}
```

**Identité exacte** (aucune tolérance, fractions du noyau) : `coutCalcule = coutReference + effetTarif.coutEur`, avec `coutReference = litresVendusConnus × tarifDuMois`. **Elle tient encore avec la nouvelle définition** : c'est par construction Σ litres × coût = Σ litres × tarif + Σ litres × (coût − tarif), ligne par ligne ; **la base de `coutReference` a changé** (le tarif du mois de la vente, et non le coût d'ouverture de la fenêtre) **et le signe aussi** : l'effet est négatif sur le coût quand le stock a été acheté moins cher que le tarif du mois. L'épreuve vérifie donc surtout que `Σ parCouche.coutEur = effetTarif.coutEur` et que `margeEur = −coutEur`.

**Le tarif du mois est une entrée, pas une déduction, et la comparaison se fait mois par mois et par carburant** (décision du 31/12, 20:37) : à ventes identiques, le coût des litres vendus est comparé au tarif d'achat **du mois de leur vente**, puis les écarts en euros s'additionnent ; **le coût du 1er janvier n'est jamais la référence de l'année**. `tarifDuMois` est lu dans `carburant_tarifs_achat` (comme la marge lit déjà le prix de vente du mois avec `prixVenteDuJour`, `nexus-carburant-marge.js` l.348 à 352). **Un mois sans tarif : `effetTarif` est non disponible avec son motif, jamais un zéro ni le coût de la livraison.**

**`sourceTarif` : ce que le code du lot D enregistre réellement (VÉRIFIÉ, relu le 31/12).**
- `carburant_tarifs_achat.source_type` n'admet que **`facture_fournisseur`, `bareme`, `saisie_manager`, `autre`** (CHECK de la migration `20260818005346`, l.24 ; défaut de la colonne `saisie_manager`). **Constat de CC confirmé : `lettre_fournisseur` n'est PAS une valeur de `source_type`.**
- `lettre_fournisseur` est une valeur de la colonne **`source`** de la **trace immuable** `carburant_cout_revalorisations` (CHECK `facture`, `tarif`, `lettre_fournisseur`, `correction_tarif`, `retour`, `non_precise` ; migration `20261230200000`, l.78) et du paramètre `p_source` de `carburant_poser_tarif_lot` (`lettre_fournisseur`, `correction_tarif` ou `retour`, l.309).
- **Un tarif posé par le lot D reçoit `source_type = coalesce(p_source_type, 'facture_fournisseur')`** (migration l.303 ; script `outils/revaloriser-couts-carburant.js` l.118 : `p.source_type || 'facture_fournisseur'`). **Constat de CC confirmé : un tarif posé par une lettre, sans `source_type` explicite, est enregistré `facture_fournisseur`**, donc lu « confirmé » par `etatCoutLigne` (l.338 à 346).
- **La trace porte bien l'identifiant de la ligne de TARIF** : colonne `tarif_id` (l.63), avec un CHECK qui impose exactement un identifiant parmi `ligne_id`, `stock_reference_ligne_id`, `tarif_id` et `cible_type = 'tarif_achat'` pour les tarifs (l.88 à 91) ; elle porte aussi `reference_tarif` (l.80), copiée du tarif. **Le doute de CC est levé : la jointure se fait par `tarif_id`, pas besoin de `reference_tarif`.**
- **Une ligne de réception revalorisée** : la ligne garde `cout_achat_par_litre`, `prix_achat_source_id` (le tarif lié, ou nul avec `prix_achat_override = true`), `cout_saisi_par` ; **sa trace** (`cible_type = 'ligne_reception'`, `ligne_id`) porte `cout_avant`, `cout_apres` et `source` ∈ `facture` (avec `reference_piece` obligatoire, CHECK l.92), `tarif`, `retour`. **La confirmation par la facture d'une livraison se lit donc par la jointure `ligne_id` et `source = 'facture'`** (dernière trace de la ligne, un `retour` l'annulant).
- **Lecture de la trace par la page Marge (relu le 01/01 dans `supabase/migrations/20261230200000_carburant_cout_revalorisations.sql`, VÉRIFIÉ dans le fichier).** Lignes 123 à 128 : RLS activée ; `revoke all` de la table pour `public`, `anon`, `authenticated` et `service_role`, puis **`grant select` à `authenticated` seul**. Lignes 129 à 132 : une seule politique, `lecture_manager_gerant_meme_site`, `for select to authenticated`, `using (site = (select current_employee_site_id()) and (select current_employee_role()) = any (array['manager', 'gerant']))`. Aucune politique d'écriture. Donc : **gérant et manager du site lisent** ; un **employé** (autre rôle) ne lit rien ; un compte d'**un autre site** ne lit rien ; `anon` n'a aucun droit ; personne n'écrit depuis l'application. L'épreuve statique du dépôt (`test_carburant_cout_revalorisations_migration_20261230.js`, l.21 à 27) fige ces grants, cette politique et ce prédicat. **Ce que je ne peux PAS prouver sans base** : (1) que la migration est appliquée en Production avec ces droits (elle est écrite par le lot D, appliquée par Guardian ; je n'ai lu aucune base) ; (2) que `current_employee_role()` et `current_employee_site_id()` rendent bien `manager`/`gerant` et le site pour les vrais comptes (les fonctions existent, leur `search_path` est fixé par les migrations `20260728135643` et `20261018200000` ; aucun `revoke` de leur exécution n'est dans le dépôt, mais des migrations ont été appliquées hors bande) ; (3) que la page Marge se connecte avec la session du compte et non avec une clé de service.

**Règle de `sourceTarif` (PROPOSÉE), sans migration**, à partir de `source_type`, de la dernière trace du tarif (par `tarif_id`) et de sa référence :

| Ce que le code enregistre | `sourceTarif` | Libellé exact (7.2) |
| --- | --- | --- |
| trace `lettre_fournisseur` (ou `correction_tarif` avec `reference_tarif` non vide), quel que soit `source_type` (défaut `facture_fournisseur` compris) | `gros_maximal_lettre` | « Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût » |
| `source_type = 'bareme'` | `gros_maximal_bareme` | même libellé |
| `source_type = 'facture_fournisseur'` (défaut), **sans trace de lettre** : pas de trace, trace `facture` ou `tarif` d'un tarif, ou `correction_tarif` sans référence qui identifie la pièce (**question 16, décision du 01/01**) | `origine_a_confirmer` | « Origine du prix à confirmer » : **le montant reste dans le calcul** mais n'est pas présenté comme confirmé |
| **ligne de réception** dont la dernière trace dit `facture` (avec sa pièce), **cette ligne seulement** | `facture_fournisseur` (par couche) | « Facture fournisseur » |
| `source_type = 'saisie_manager'`, sans lettre ni barème | `saisie_non_etablie` | « Saisie manager : source non établie » |
| `source_type = 'autre'`, ou trace `retour` ou `non_precise` | `non_etablie` | « Source non établie » |

**Question 16 TRANCHÉE (décision du gérant du 01/01, 10:27) : OUI, lecture de la trace du lot D, sans migration.** CHANGEMENT par rapport à ma règle précédente : **un tarif « facture » par défaut sans trace n'affiche plus « Facture fournisseur »** mais « Origine du prix à confirmer ». « Facture fournisseur » n'existe plus qu'au niveau d'**une ligne de réception** dont la trace dit `facture` ; la facture d'une ligne ne confirme jamais une autre ligne ni le tarif. **Conséquence sur l'état d'estimation** : quand le tarif de référence du mois porte « Origine du prix à confirmer » et que l'effet de tarif n'est pas nul, le mois est **« estimé »** (cause « Origine du prix à confirmer ») au lieu de « calculé » ; si l'effet de tarif est nul, rien ne change. Le **montant reste identique** dans le coût et dans l'effet de tarif : seule l'étiquette et l'état changent. Le cas 2 (correction avec référence non vide) reste rangé avec la lettre (hypothèse maintenue) ; une référence vide ou blanche ne l'est plus.

**Comment la page lira la trace au branchement (lot de branchement, rien à coder ici).** Une lecture unique, avec la session du compte connecté (jamais une clé de service) : `carburant_cout_revalorisations`, colonnes `cible_type`, `tarif_id`, `ligne_id`, `source`, `reference_tarif`, `reference_piece`, `created_at` seulement, filtrée par `site` (la RLS filtre aussi, la page ne s'y fie pas seule) et par la période des mois affichés, dernière trace par cible (un `retour` annule). La page passe ces lignes à la même fonction, comme l'outil de lecture. **Exigence d'ÉPREUVE PAR RÔLE pour le lot de branchement** : sur une base de Test, quatre comptes réels : **gérant** (voit les traces de son site), **manager** (idem), **employé** (zéro ligne, aucune erreur de donnée affichée à tort : la page dit « origine non lisible » et ne présente rien comme confirmé), **compte d'un autre site** (zéro ligne du premier site) ; plus `anon` refusé. **Ce qui se modélise sans base** : le prédicat de la politique, écrit en fonction pure (`site` de la ligne égal au site du compte et rôle dans `manager`, `gerant`) et joué sur les quatre cas, plus l'épreuve statique existante qui fige le texte de la politique. Cela prouve ma transcription, **pas** la RLS réelle : l'épreuve par rôle sur Test reste obligatoire, et elle exige de vrais comptes (le compte `employe-test-pro` n'a pas de compte Auth, à créer par Guardian ou remplacer).

**Règle du gérant : une saisie manager seule ne suffit pas à identifier un plafond** : `saisie_manager` sans lettre ni barème n'est **jamais** libellé « prix de gros maximal ». **Le libellé « prix de gros maximal » s'efface pour une livraison dès que la trace de sa ligne dit `facture`** (la facture de cette livraison confirme le coût) ; la couche porte alors « Facture fournisseur ».

**Ce qui ne peut PAS être distingué aujourd'hui avec les données enregistrées** (je le dis sans l'arrondir) :
1. **Un tarif posé avant le lot D (sans trace) ou par un manager avec la source « Facture fournisseur » choisie à l'écran** : rien n'établit qu'une facture existe ; depuis la décision du 01/01 il est lu **« Origine du prix à confirmer »**, jamais « Facture fournisseur ».
2. **Un tarif de trace `correction_tarif`** : la trace ne dit pas si la correction vient d'une lettre ou d'une facture ; seule `reference_tarif` (texte libre) le suggère. La règle le range avec la lettre si la référence est non vide : **hypothèse**.
3. **Un tarif de source `bareme` : je ne sais pas s'il en existe en base** (la valeur est proposée à l'écran de saisie, `NEXUS-Carburants-Pilotage-v1.html` l.5854) ; à lire par Guardian, filtré par site.
**Sans migration** : la jointure par `tarif_id` sur la trace distingue la lettre de la facture pour les tarifs posés par le lot D. **Une migration ou une correction de source par le lot D ne serait nécessaire que** pour distinguer le cas 1 ou 2 : ce serait un changement de données du lot D (poser `source_type` explicite), **question 16, tranchée le 01/01 : le cas 1 est lu « Origine du prix à confirmer », sans migration**.

**Convention de signe.** `coutEur` se lit « côté coût » ; `margeEur = −coutEur` se lit « côté marge ». Un stock acheté **plus bas** que le tarif du mois : `coutEur` négatif, `margeEur` positif (marge en plus). Un stock acheté **plus haut** : l'inverse. L'écran n'affiche que `margeEur` (7.2). L'effet de l'écart est un **intervalle** qui **n'entre pas** dans cette identité ; les ventes manquantes ne portent **aucun montant** : seulement des dates et la mention « marge partielle ». Le **cumul** sur plusieurs mois est la somme des `effetTarif.coutEur` mensuels (une addition, pas un calcul de coût). Exemple en 3.8 : +1 000,00 € (novembre), +800,00 € (décembre), +1 800,00 € de marge cumulés.

**Le tableau de Guardian avant mise en ligne** : une ligne par mois et par carburant, colonnes : état, motifs, dates couvertes, effet tarif cumulé, effet possible de l'écart (bornes), dates manquantes. Il est produit sur les **données réelles** par Guardian, en lecture filtrée par site, avec la même fonction (outil de lecture seule hors page, incrément 1, 8.2), avant tout déploiement.

### 3.13 « Solde à expliquer » : le solde restant, pas une somme

**Décision du gérant (31/12, 20:37 et 21:43, question 12 : oui)** : l'écran affiche **« Solde à expliquer »** = **stock mesuré − stock calculé depuis le point de référence**. Deux relevés successifs à +300 L donnent un solde de +300 L, pas de +600 L. **Seule la part effectivement expliquée est remise à zéro, et l'historique est conservé.**

**Règle de calcul** : `solde(m) = L(m) − A_enr(m) − E(m)`.
- `A_enr(m)` : le niveau que donnent les **seuls enregistrements** (livraisons, ventes) depuis le **point de référence** (le point zéro). La pile `couchesEnregistrees` de la fonction (3.6) est exactement cette chaîne : jamais corrigée par une mesure, jamais plafonnée.
- `E(m)` : la somme des litres **expliqués** par des déclarations d'origine enregistrées jusqu'au mois `m` (perte, livraison non enregistrée, erreur de jauge), **avec leur signe**.
- **Écart nouveau du mois** : `solde(m) − solde(m−1)`.
- Le solde est **recalculé à chaque mois depuis la chaîne**, il ne s'obtient pas en additionnant les écarts mensuels. **L'historique est conservé** : la sortie de synthèse porte un `soldeAExpliquer.historique` par mois (`[{ mois, litres }]`), recalculable à tout moment ; les déclarations, une fois enregistrées, s'ajoutent sans rien effacer (ce n'est pas une remise à zéro de la chaîne, c'est un terme `E` qui grandit).

**Ce que « part expliquée remise à zéro » exige comme donnée** : une **déclaration d'origine** par écart : carburant, mois, litres expliqués (avec signe), origine, auteur, date. **Cette donnée n'existe pas aujourd'hui** et le bouton qui la saisit **viendra dans le lot suivant : hors périmètre de ce lot** (question 17). **Le calcul reste correct en attendant** : avec `E = 0` pour tous les mois, aucune part n'est jugée expliquée, le solde reste entier et il est affiché tel quel, sans faux zéro. Ce lot n'écrit donc rien et ne suppose aucune déclaration.

**Exemple de deux mois de suite (valeurs INVENTÉES, GO)** : décembre comme en 3.11 (excédent, tarif en hausse) : solde +300 L, 17 000 L vendus. Fin de décembre : 6 000 L attendus, 6 300 L mesurés. Janvier : couche `6 000 L à 1,20000`, livraison de 10 000 L à 1,30000, 12 000 L vendus ; relevé du 1er janvier : 6 300 L. **Solde de janvier : +300 L** (6 300 − 6 000 − 0), **écart nouveau : 0 L**, **pas +600 L**. Historique : décembre +300 L, janvier +300 L. Valorisation de janvier (pile attendue) : 6 000 × 1,20000 + 6 000 × 1,30000 = **15 000,00 €** ; les 300 L, s'ils proviennent de l'ancien stock : 14 970,00 € (une seule couche : un seul montant, **30,00 €**). Si, en février, une déclaration explique 300 L : `E = +300`, solde 0 L, **historique conservé** (décembre +300, janvier +300, février 0).

**Ce que la règle suppose, honnêtement** : (1) **c'est un solde net** : il ne sait pas si ce sont **les mêmes** litres ; +300 L en décembre puis +300 L en janvier peuvent être les mêmes 300 L, ou 300 L expliqués puis 300 L nouveaux ; seule une déclaration le distingue ; (2) une erreur de jaugeage isolée se corrige toute seule au relevé suivant ; (3) un bruit de mesure de quelques litres laisse un solde non nul chaque mois : « Marge estimée » ne s'applique que si **l'effet sur la valorisation** n'est pas nul (3.11) ; (4) un jour de ventes manquant dans la chaîne rend le solde **non calculable** tant qu'il n'est pas complété.

**Critique de mon choix** : l'alternative « solde(m) = solde(m−1) + écart nouveau » est plus proche du langage d'un comptable, mais elle fait dépendre la fonction d'un état précédent, et une erreur d'un mois se propage. Le choix retenu recalcule tout depuis la chaîne ; son défaut est de recharger toute la chaîne depuis le point de référence (plus de données, plus de jours qui peuvent manquer).

### 3.14 Deux défauts trouvés sur les données réelles (recette de #809, 01/01)

**Défaut 1 : le point zéro effaçait la livraison du jour (corrigé dans #809).** Le point zéro actif est daté d'un 1er du mois, mesuré au petit matin, **avant** une livraison du même jour. `pointZero` ne portait pas d'heure : l'outil écartait cette livraison (« le stock du point zéro la contient déjà ») et les ventes du jour ; le mois suivant sortait « ventes supérieures au stock connu » pour plusieurs milliers de litres, puis tous les mois d'après étaient non calculables. **Correction** : `pointZero.mesure_le` (3.9). Épreuve : point zéro à 06 h 00, livraison à 14 h le même jour : la livraison est comptée une fois, les ventes d'avant la mesure ne le sont pas, celles d'après le sont ; une livraison de 04 h est déjà dans le stock ; borne : une livraison ou un quart qui commence à l'instant de la mesure est **postérieur**, un quart qui finit à cet instant est **antérieur** ; sans `mesure_le`, motif écrit. Limite : la visite doit porter son heure (`heure_debut`) ; sans elle, une livraison du jour du point zéro reste écartée et signalée.

**Défaut 2 : un mois non calculable bloque tous les suivants (question 18 TRANCHÉE le 01/01, codée dans #809).** Les couches d'un mois viennent de la fin du mois précédent (3.4). Si un mois est non calculable (relevé du 1er absent, ventes supérieures au stock, graine manquante), le suivant n'a plus de couches : « aucun stock initial ni couche du mois précédent ». Sur une vraie station, un seul mois troué rend le reste de l'année muet. **Proposition de Guardian au gérant, que je ne tranche pas** : quand la chaîne est interrompue, **repartir du relevé mesuré du 1er, valorisé au tarif du mois précédent**, marge **« estimée »**, avec le motif **« chaîne des coûts interrompue au <mois> »**. Ce que la proposition change : elle rétablit un chiffre, mais **à un coût moyen de remplacement et non au coût réel des couches** ; elle dépend d'un relevé du 1er qui existe ; elle doit être visible à l'écran chaque mois jusqu'à ce que la chaîne se retrouve, et ne jamais se confondre avec un mois « calculé ». Aucun code tant que le gérant n'a pas répondu ; l'outil actuel rend « non calculable » pour tous les mois suivants.

**Question 18 TRANCHÉE (décision du gérant du 01/01, 02:55) : proposition acceptée. Règle exacte.**

1. Un mois est **interrompu** quand il est non calculable et que le mois suivant n'a de ce fait aucune couche héritée. Le mois suivant **repart du relevé mesuré de son 1er**, à l'heure de `mesure_le` (règle 3.11), comme une graine : une seule couche, **valorisée au tarif d'achat du mois précédent** (le tarif en vigueur ce mois-là, par carburant).
2. Ce mois est **toujours « estimé »**, jamais « calculé » ni « confirmé », avec le motif exact : **« Chaîne des coûts interrompue au <mois> »**, `<mois>` au format MM/AAAA, c'est-à-dire **le mois où la chaîne s'est rompue** (le premier mois non calculable de la série, pas le mois repris). Le motif se transmet aux mois suivants tant qu'ils vendent une couche issue de cette reprise.
3. Les mois suivants se calculent normalement depuis les couches de fin du mois repris (GO et SP95 en premier entré, premier sorti ; GNR en prix moyen). Le **solde à expliquer** du mois repris n'est pas calculé : la chaîne des enregistrements est incomplète, l'historique des soldes est conservé tel quel.
4. **Relevé du 1er absent.** Le 1er non travaillé suit la règle déjà écrite (cas 1 de la section 5) : la **valeur dérivée** du relevé du lendemain (`niveaux_derives`, état `derive`) tient lieu de relevé, et la reprise s'applique avec elle (ventes du jour classées par date seule). **Sans relevé ni valeur dérivée, le mois reste non calculable** (motif « le niveau des cuves du 1er n'est pas relevé ») : l'absence n'est **jamais lue comme un niveau nul**, et la chaîne reste interrompue pour le mois d'après (son motif continue de nommer le mois de la rupture). Si le tarif du mois précédent est absent, le mois reste aussi non calculable (« tarif du mois précédent absent »), jamais un coût inventé.

*Exemple chiffré FICTIF, recalculé par script (Station A fictive, GO).* Novembre est non calculable (relevé absent). Le relevé mesuré du 1er décembre est de 6 000 L ; tarif de novembre 1,10000 €/L ; livraison du 3 décembre : 5 000 L à 1,30000 ; ventes du mois : 8 000 L. La reprise valorise les 6 000 L à 1,10000 (6 600,00 €), puis 2 000 L viennent de la livraison à 1,30000 (2 600,00 €) : **coût des ventes 9 200,00 €, marge estimée**, motif « Chaîne des coûts interrompue au 11/2026 », couche de fin : 3 000 L à 1,30000. Valoriser le relevé au tarif de décembre (erreur à ne pas faire) donnerait 10 400,00 €, soit 1 200,00 € de plus. Sans relevé du 1er décembre ni valeur dérivée : décembre reste non calculable, aucun chiffre.


### 3.15 GNR : niveau mesuré ou niveau attendu (question 19 TRANCHÉE le 01/01)

**3.5** (décision 5 du gérant, 31/12 19:45) : le stock du GNR avant une livraison se lit **à partir du relevé du 1er (niveau mesuré)**, plus les réceptions, moins les ventes. **3.11** (décisions du 31/12 20:37 et 21:43) : la valorisation se fait sur **la pile attendue**, le niveau mesuré restant la base du suivi physique. Pour le GNR, qui n'a qu'une couche, l'écart passe par le **poids de la livraison** : les deux règles donnent deux coûts. **Ce que fait l'outil aujourd'hui** : il suit 3.5 pour le coût affiché (chaîne partie du niveau mesuré) et calcule en plus la chaîne partie du niveau attendu (`chaineSurNiveauAttendu`), avec l'écart de marge et une phrase. Exemple fictif : relevé 2 500 L au lieu de 2 600 L attendus, 100 L vendus avant la livraison de 5 000 L à 1,15000 : stock avant livraison 2 400 L (mesuré) ou 2 500 L (attendu) ; coût de décembre 420,54 € (mesuré) contre 420,00 € (attendu), soit 0,54 € de marge. 

**Question 19 TRANCHÉE (décision du gérant du 01/01, 10:27) : on GARDE le calcul actuel POUR LE GNR.** Cette règle vaut **pour le GNR seulement**. 3.5 l'emporte sur 3.11 pour ce carburant : on part du **jaugeage du 1er**, on ajoute les **réceptions précédentes**, on déduit les **ventes depuis ce relevé** ; le **jaugeage fait juste avant la livraison sert au CONTRÔLE**, pas au calcul ; **à côté**, l'outil affiche le **stock attendu** (`niveauAttenduL`) et **l'effet de la différence sur la marge** (`chaineSurNiveauAttendu`, phrase). **Pour le GO et le SP95, la méthode A (valorisation sur la pile attendue, 3.11) reste PROVISOIRE** jusqu'à l'examen du tableau réel par le gérant. **Limite du code** : le jaugeage avant livraison (`jaugeage_avant_l`) n'est pas dans l'instantané (format d'entrée) ; le contrôle qu'il permet **n'est donc pas calculé** dans l'incrément 1 et n'est pas simulé. Il demande d'ajouter ce champ à l'instantané, au lot suivant.

### 3.16 Exigence du lot SUIVANT : la déclaration d'origine d'un écart (question 17 TRANCHÉE le 01/01 : oui)

**Rien n'est codé dans ce lot.** Exigence écrite pour le lot suivant (il demandera probablement une table et une migration, à arbitrer dans ce lot) :

1. **Ce que la déclaration enregistre** : la **station**, le **carburant**, le **mois**, les **litres expliqués avec leur signe** (même sens que l'écart : un manque est négatif), l'**origine**, l'**auteur** et la **date**. Ajout seul : jamais de mise à jour ni de suppression.
2. **Effet sur le solde** : `solde à expliquer = écart − litres expliqués` (3.13). Exemple fictif recalculé : un écart de **−300 L** ; une déclaration de **−100 L** expliqués : il reste **−200 L** à expliquer.
3. **Une correction conserve la déclaration initiale et ne déduit JAMAIS deux fois les mêmes litres.** La correction est une **nouvelle ligne** qui nomme la déclaration qu'elle corrige et porte le **nouveau total expliqué** pour cette déclaration : elle la **remplace dans la somme**, elle ne s'y ajoute pas. Exemple : la déclaration de −100 L est corrigée à **−150 L** : la somme retient −150 L, le solde devient **−150 L** (et non −50 L, qui serait −300 − (−100) − (−150), les 100 L comptés deux fois). Une correction annulée (ou une déclaration révoquée) remet le solde à **−300 L** ; les trois lignes restent lisibles dans l'historique.
4. **Épreuves à prévoir** : déclaration simple (−200 L restant) ; correction (−150 L restant, jamais −50 L) ; révocation (−300 L) ; deux déclarations distinctes sur le même mois qui se cumulent ; une correction qui vise une déclaration d'un autre mois ou d'un autre site refusée ; mutant : correction additionnée au lieu de remplacer.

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
| 1 | **1er sans jaugeage** | Le 1er non travaillé : valeur dérivée du relevé du lendemain. Sinon `non_calculable`. **Exception GNR sans livraison** : calculable si le coût du stock précédent est connu et les ventes complètes (3.5) | « Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. » Le carburant sort du total, comme tout carburant incomplet (`analyserMarge` l.474 à 477) |
| 2 | **Mois sans livraison** | GO et SP95 : les ventes sortent du stock du 1er seul. GNR : couche unique reportée | Rien de particulier : la ligne de méthode dit « aucune livraison ce mois » |
| 3 | **Ventes supérieures au stock connu** (stock du 1er plus livraisons) | Les litres au-delà n'ont aucune couche : jamais un coût inventé. Ces ventes sont écartées du coût | « Coût non calculable pour 1 200 L : les ventes du mois dépassent le stock connu (stock du 1er et livraisons). » ; le carburant sort du total ; la marge est partielle |
| 4 | **Livraison reçue le dernier jour du mois, relevé du 1er** | Le relevé du 1er contient déjà ces litres : ils sont dans la couche de fin de mois, **au tarif du mois de réception** | Rien : la couche garde son tarif |
| 5 | **Deux cuves de GO** | Total des deux cuves (`stockReelGoTotal`) ; une cuve non relevée : **pas de somme partielle**, `non_calculable` | Même texte que le cas 1, avec « GO : cuve 2 non relevée » |
| 6 | **Carburant sans stock initial** | Comportement actuel conservé : le coût de la première livraison coûtée est repris pour les ventes d'avant, cas existant `stock_initial_sans_cout` | « estimé : stock d'avant la première livraison coûtée » (libellé existant) |
| 7 | **Mois de démarrage** | La graine du lot D, **datée du point zéro** (`dateRef`), tient lieu de « stock du 1er » ; **aucun relevé du 1er exigé** ; seules les ventes postérieures au point zéro sortent des couches (3.9) | La ligne de méthode donne la date du point zéro ; ventes avant : « hors calcul de coût : avant le point zéro du JJ/MM » ; sans graine ni livraison coûtée : « aucun coût d'achat » (motif existant `aucun_cout`) |
| 8 | **Correction rétroactive d'un jaugeage du 1er** | Le calcul rejoue à la lecture suivante : le coût du mois **et des mois suivants** peut changer | Aucune archive n'existe (2.1) : la marge affichée change sans trace. Le détail écrit le niveau, la date et l'heure du relevé utilisé, de sorte qu'une lecture avant et après se compare par la valeur écrite |
| 9 | **Écart entre le niveau mesuré et le niveau attendu** | **Aucune affectation** de l'écart ; valorisation sur la pile attendue, **provisoire** ; manque : litres d'ancien stock plafonnés à `L` (3.11) ; litres d'écart « à vérifier », sans prix | « Écart de jauge au 1er décembre : +300 L (+3,75 %) par rapport au niveau attendu à l'heure du relevé. » « Marge estimée : écart de jauge d'origine inconnue. » « Jaugeage à vérifier » au-delà de 3 %. Phrase de borne (7.2) |
| 10 | **Un jour de ventes manque** (quart manquant, litrage non renseigné) | Le jour reste hors de la marge (règle actuelle). Les ventes suivantes dont la couche dépend des litres de ce jour sont dites **estimées** (question 7, oui) | « Marge partielle : ventes du 12/12 manquantes. Le total du mois n'est pas complet. » et la liste des dates manquantes |
| 11 | **GNR : stock inconnu au moment d'une livraison** | `stock_avant_livraison_inconnu` : GNR non calculable pour le mois | « Coût non calculable : le stock de GNR avant la livraison du 10 décembre n'est pas connu. Saisissez le relevé du 1er décembre ou complétez les ventes de GNR du 1er au 10. » |
| 12 | **GNR : livraison après une longue période sans livraison** | Prix moyen pondéré : la couche reportée (litres de la chaîne, coût du stock initial du lot D) est mélangée à la livraison, au prorata | La ligne de méthode du GNR donne le coût avant et après |
| 13 | **GNR : stock initial valorisé à la dernière facture (lot D)** | C'est la couche de départ, **confirmée** (décision du 30/12, 19:58) | Aucune mention d'estimation |
| 14 | **Méthode d'un carburant non définie** | `non_calculable` / `methode_non_definie`, aucun défaut | « Coût non calculable : aucune méthode de coût n'est définie pour le GNR. » |
| 15 | **Relevé du 1er pris après les premières ventes** | Le niveau mesuré est le point de départ **à son heure** ; l'écart se calcule contre le niveau attendu à cette heure (3.10) ; aucun double compte | « Écart de jauge au 1er décembre : 0 L (relevé de 10 h 00, 600 L vendus avant la mesure). » |
| 16 | **Quart en cours au moment de la mesure, ou heures de quarts absentes** | L'écart est un **intervalle** ; aucun chiffre unique inventé (3.10) | « Écart de jauge au 1er décembre : entre −200 L (−2,5 %) et +400 L (+5,4 %), le relevé a été pris pendant un quart. Marge estimée. » |
| 17 | **Prix d'achat d'une livraison manquant** | La livraison prend le coût du stock avant livraison (cas `livraison_sans_cout`) | « Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. » |
| 18 | **Deux livraisons de GNR dans le même mois** | La chaîne de stock passe par chaque livraison (3.5, exemple 3.8) | Aucune mention nouvelle |
| 19 | **Écart qui persiste d'un mois à l'autre** | **Solde restant à expliquer**, pas une somme : 300 L puis 300 L = 300 L (3.13) ; écart nouveau = différence des soldes | « Écart à expliquer : 300 L (aucun écart nouveau ce mois). » Le bouton de déclaration d'origine viendra dans le lot suivant |
| 20 | **Manque, ventes supérieures au volume mesuré** | Plafond maintenu : les litres d'ancien stock sont plafonnés à `L` ; le manque est rattaché **provisoirement** aux couches les plus récentes ; le coût monte si le tarif monte, **baisse si le tarif baisse** (3.11) ; l'autre scénario est calculé | Phrase de borne dont le sens (« supérieure » ou « inférieure ») suit le signe calculé ; « Hypothèse provisoire : le manque est retiré des couches les plus récentes. Autre scénario : … » |
| 21 | **Tarif du mois dont la source est le barème ou la lettre du fournisseur** | L'effet tarif est calculé contre ce prix ; la source est écrite (règle de 3.12) | « Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût » ; une saisie manager seule : « Saisie manager : source non établie » |

## 6. Lien avec la rubrique Marge, fiche « effet du stock »

Que propose la fiche existante (VÉRIFIÉ, `marge-stock-carburant-fiche.md` l.162) : l'effet du stock en cuve est **déjà dans la marge** par le coût C ; l'écran « Expliquer l'écart » peut le **nommer** (coût moyen des litres vendus contre tarif en vigueur) mais **ne l'ajoute jamais** aux trois effets Vente, Achat, Volume. Le gérant n'a pas encore arbitré cette fiche (DÉCLARÉ).

Ce que la fonction rend gratuitement, **sans que la présente fiche l'impose** : pour un mois, la part des litres vendus qui sortent de la couche du stock du 1er, son coût et l'écart avec le tarif du mois. En exemple : novembre, 10 000 L à 1,00000 contre 1,10000, effet de 1 000,00 € sur le coût (le coût était plus bas que le tarif du mois). Pour le GNR : la couche reportée contre le prix de la dernière livraison. Les `parts` de la sortie de la fonction suffisent : aucune seconde formule. L'exposer à l'écran, et sous quelle forme, reste l'arbitrage de la fiche « effet du stock ». Le calcul actuel `calculerEffetPrixStockHerite` (moteur l.1382) ne serait pas supprimé par ce lot (question 8).

**Précision après l'arbitrage du 31/12** : la composante `effetTarif` de la sortie de synthèse (3.12) est exactement « litres de la couche × (coût de la couche − tarif du mois) », par couche (`parCouche`), c'est-à-dire l'effet du stock acheté à l'ancien prix. Elle prépare la fiche « effet du stock » sans la trancher : l'exposer à l'écran reste l'arbitrage de cette fiche. Le bloc Économie, le Brief et le Rapport passent sur la même fonction (décision 8) ; `calculerEffetPrixStockHerite` n'est plus alimenté par le coût moyen par livraison.

## 7. Écran

### 7.1 Ce qui change

**Peu, au premier niveau.** La rubrique Marge ne change ni de structure ni de texte au niveau 1 : mêmes chiffres, même note d'aide `TXT_ESTIMEE`, même action principale (« Expliquer l'écart »). Les montants changent de valeur (3.8). Au niveau 3 (« Détail des marges ») : une ligne de **méthode** par carburant, l'**écart de jauge** en litres et en pourcentage, les mentions « Marge estimée » et « Jaugeage à vérifier » quand elles s'appliquent, les **dates manquantes** et la **marge partielle**. Un tableau par mois et par carburant (3.12) sert à la recette de Guardian, **avant** mise en ligne ; sa présence à l'écran du gérant est une question pour la fiche « effet du stock » (section 6). Pas de maquette HTML ; schéma d'une ligne :

`GO · Méthode : premier entré, premier sorti · Stock du 1er décembre : 8 000 L à 1,10000 €/L (relevé du 01/12 à 10 h 00)`

### 7.2 Textes exacts (PROPOSÉS, sauf ceux que le gérant a validés mot pour mot)

- GO et SP95 : **« Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12 à 10 h 00) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois. »**
- GNR : **« Méthode de coût : prix moyen pondéré. À chaque livraison, le stock restant et la livraison sont mélangés au prorata des litres. »**
- Mois de démarrage : **« Méthode de coût : premier entré, premier sorti. Point de départ : stock du point zéro du 18/11 (8 000 L à 1,10000 €/L). Les ventes d'avant le point zéro ne sont pas comptées. »** (date fictive)
- Écart de jauge, l'écart est connu : **« Écart de jauge au 1er décembre : +300 L (+3,75 %) par rapport au niveau attendu à l'heure du relevé (10 h 00). »**
- Écart de jauge, le relevé a été pris pendant un quart : **« Écart de jauge au 1er décembre : entre −200 L (−2,5 %) et +400 L (+5,4 %). Le relevé a été pris pendant un quart de vente. »**
- **Marge estimée (validé)**, même sous 3 % : **« Marge estimée : écart de jauge d'origine inconnue. »** Puis, l'effet possible chiffré : **« Il modifie le coût de 8,00 € à 16,00 €. »** (montants fictifs).
- Plus de 3 % du stock attendu : **« Jaugeage à vérifier : l'écart dépasse 3 % du stock attendu. »** (écart de 3,75 % dans l'exemple : les deux mentions s'affichent ensemble)
- Phrase de borne, **excédent, tarif en hausse** : **« Si les 300 L proviennent de l'ancien stock, la marge serait supérieure de 30 €. »** puis **« Selon la couche d'origine : de 30 € à 60 €. »** **Tarif en baisse** : **« Si les 300 L proviennent de l'ancien stock, la marge serait inférieure de 30 €. »** puis **« Selon la couche d'origine : de 30 € à 60 € de moins. »**
- Phrase de borne, **manque, tarif en hausse** : **« Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus. »** **Tarif en baisse** : **« Si les 300 L manquants provenaient de l'ancien stock, la marge serait supérieure de 30 € au plus. »** Une seule couche : **« Les 300 L manquants sont retirés du stock du 1er : la marge est inférieure de 30 € à celle du stock attendu. »** (ou « supérieure », selon le signe).
- **Manque avec `S ≤ L`** (tarif en hausse, 7 000 L vendus) : coût affiché 7 500,00 €, autre scénario 7 530,00 € : **« Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus. »** et la mention « Marge estimée » (l'effet possible n'est pas nul).
- **Hypothèse provisoire et autre scénario (manque)** : **« Hypothèse provisoire : le manque de 300 L est retiré des couches les plus récentes. Autre scénario : s'il provenait des couches les plus anciennes, le coût serait de 19 460,00 € au lieu de 19 430,00 € et la marge inférieure de 30,00 €. »** (tarif en hausse, valeurs fictives) ; **« … le coût serait de 17 940,00 € au lieu de 17 970,00 € et la marge supérieure de 30,00 €. »** (tarif en baisse).
- Solde : **« Solde à expliquer : +300 L (stock mesuré moins stock calculé depuis le point zéro). Le mois précédent : +300 L. Aucun écart nouveau ce mois. »**
- Litres à vérifier : **« 300 L restent à vérifier : aucun prix ne leur est attribué. Stock mesuré : 6 300 L ; stock attendu : 6 000 L. »**
- Écart qui persiste : voir « Solde à expliquer » ci-dessus ; le bouton de déclaration d'origine viendra dans le lot suivant (hors périmètre), aucun texte de déclaration dans ce lot.
- **Source du tarif (libellés exacts, règle de 3.12)** : **« Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût »** (lettre du fournisseur ou barème) ; **« Facture fournisseur »** (**une ligne de réception dont la trace dit `facture`, cette ligne seulement**) ; **« Origine du prix à confirmer »** (tarif « facture » par défaut sans trace, ou correction dont la référence n'identifie pas la pièce : le montant reste dans le calcul, le mois est « estimé ») ; **« Saisie manager : source non établie »** ; **« Source non établie »**. Jamais « prix de gros maximal » pour une saisie manager sans lettre ni barème.
- Prix d'une livraison manquant (libellé validé) : **« Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. »**
- Ventes manquantes : **« Marge partielle : ventes du 12/12 et du 13/12 manquantes. Le total du mois n'est pas complet. Dates couvertes : du 01/12 au 11/12 et du 14/12 au 31/12. »**
- Ventes dont la répartition est estimée (question 7) : **« Estimé : un jour de ventes manque, la part vendue sur l'ancien et sur le nouveau stock est estimée. »**
- Effet tarif, stock acheté moins cher que le tarif du mois : **« Effet des changements de tarif : +1 000,00 € de marge en novembre (10 000 L du stock d'octobre, achetés 0,10000 € par litre de moins que le tarif du mois). »**
- Effet tarif, stock acheté plus cher : **« Effet des changements de tarif : −800,00 € de marge en décembre (8 000 L achetés 0,10000 € par litre de plus que le tarif du mois). »** (valeurs fictives)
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
| Chaîne interrompue puis reprise | le mois repart du relevé mesuré du 1er au tarif du mois précédent, marge « estimée », motif exact « Chaîne des coûts interrompue au 11/2026 » ; les mois suivants se calculent depuis là et gardent le motif tant que la couche reprise est vendue ; exemple de 3.14 (9 200,00 €) | tarif du mois courant au lieu du mois précédent ; motif absent (mois « confirmé ») ; libellé inexact ; niveau mesuré sans les ventes du quart clos ; mois de rupture remplacé par le mois repris ; solde non remis au départ |
| Chaîne interrompue sans relevé du 1er | mois non calculable, jamais un niveau nul ; tarif du mois précédent absent : refus ; la chaîne reste interrompue pour le mois d'après ; une valeur dérivée tient lieu de relevé | relevé absent traité comme zéro ; refus du tarif absent retiré ; reprise sans déclaration de chaîne interrompue |
| Valeurs de référence | l'exemple de 3.8 (GO et GNR) à l'unité du noyau, en fractions exactes | coût moyen par livraison réintroduit ; ordre des couches inversé ; GNR en premier entré, premier sorti |
| Ordre des couches | le stock du 1er sort avant les livraisons, quelle que soit l'heure des livraisons | tri des ventes par heure de livraison |
| Méthode par carburant | GO et SP95 en couches, GNR en prix moyen ; méthode lue du paramètre | méthode codée en dur dans la fonction ; défaut silencieux pour un carburant inconnu |
| Méthode non définie | refus visible `methode_non_definie`, aucun repli | repli sur le premier entré, premier sorti |
| Stock du 1er absent | `non_calculable`, jamais le coût de la livraison seule ; GO avec une cuve seulement : non calculable ; GNR sans livraison : calculable | somme partielle des cuves ; repli sur stock théorique ; GNR sans livraison bloqué |
| **Deux livraisons de GNR dans le même mois** | exemple 3.8 : 1,10266 €/L et 422,90 € ; stock avant la seconde livraison = stock du 1er + première livraison − ventes entre les deux | seconde livraison pondérée avec le stock du 1er (oubli de la première) ; livraisons mélangées en un seul lot |
| Chaîne de stock GNR | stock avant livraison = relevé du 1er + réceptions précédentes − ventes ; jour manquant : `stock_avant_livraison_inconnu` ; la mesure à la livraison ne sert qu'au contrôle | mesure à la livraison substituée à la chaîne ; ventes d'un jour manquant comptées à zéro |
| Ventes supérieures au stock | litres sans couche écartés, motif écrit, aucun coût inventé | couche fictive au dernier coût |
| Livraison sans coût | libellé exact « Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. » | libellé ancien ; cas absent |
| Chaînage des mois | `couchesFin` du mois M = `couchesAttendues` du mois M+1 ; couche ancienne GNR sur trois mois | couches perdues d'un mois à l'autre |
| **Relevé à son heure** | écart = niveau mesuré − niveau attendu à l'heure de la mesure ; exemple 3.10 : 0 L, coût 19 600,00 € une seule fois | **sans la correction de l'heure, le double compte réapparaît** (écart calculé contre `T` au lieu de `A`) ; niveau « ramené à l'ouverture » ; quart postérieur à la mesure retranché |
| **Quart en cours ou heures absentes** | écart en intervalle, jamais un chiffre unique ; marge dite estimée | quart en cours traité comme clos ; granularité absente traitée comme zéro |
| **Écart positif** | excédent de 300 L : coût affiché 19 400,00 € sur la pile attendue ; 300 L « à vérifier » sans prix (6 300 L contre 6 000 L) ; phrase « supérieure de 30 € » et intervalle 30 à 60 € ; une seule couche : 30 € sans intervalle | excédent mis au tarif du mois ; prix attribué aux 300 L ; phrase avec la borne la plus éloignée |
| **Écart négatif et plafond** | manque de 300 L, 17 000 L vendus : coût affiché 19 430,00 € (et non 19 400,00 €) ; `S ≤ L` : coût affiché inchangé (7 500,00 €), scénario des couches anciennes 7 530,00 €, effet possible −30,00 €, mois estimé ; `L < S < A` : +10,00 € ; fin de mois 5 700 L ; les deux scénarios portés par la sortie | plafond absent (pile attendue pure) ; manque retiré de l'ancien stock pour le scénario affiché ; plafond appliqué aussi à l'excédent |
| **Hausse du tarif, manque** | stock 2 000 L à 1,00000 + 6 000 L à 1,10000, livraison 15 000 L à 1,20000 : scénario récent 19 430,00 €, ancien 19 460,00 € ; marge du scénario affiché **surestimée de 30,00 €** par rapport au scénario ancien ; phrase « inférieure de 30 € au plus » | sens de la phrase écrit en dur ; scénarios permutés |
| **Baisse du tarif, manque** | stock 2 000 L à 1,20000 + 6 000 L à 1,10000, livraison 15 000 L à 1,00000 : pile attendue 18 000,00 €, scénario récent 17 970,00 € (marge +30,00 € par rapport à la pile attendue), ancien 17 940,00 € ; marge du scénario affiché **sous-estimée de 30,00 €** par rapport au scénario ancien ; phrase « supérieure de 30 € au plus » | phrase « jamais surestimée » réintroduite ; sens de la phrase écrit en dur |
| **Hausse et baisse, excédent** | hausse : de +30,00 € à +60,00 € ; baisse : de −30,00 € à −60,00 € ; phrase « supérieure » puis « inférieure » | signe ignoré ; borne la plus éloignée choisie |
| **Écart qui persiste deux mois** | décembre +300 L, janvier 6 300 L mesurés : « Solde à expliquer » +300 L (pas 600 L), écart nouveau 0 L, historique décembre +300 / janvier +300, valorisation de janvier 15 000,00 € ; avec une déclaration simulée de 300 L en février : solde 0 L, historique conservé | cumul additif (600 L) ; historique écrasé par la remise à zéro ; solde recalculé sur une pile corrigée par la mesure |
| **Source du tarif** | règle de 3.12 : trace `lettre_fournisseur` sur un tarif `facture_fournisseur` (défaut) : « Prix de gros maximal… » ; `bareme` : même libellé ; `saisie_manager` sans lettre ni barème : « Saisie manager : source non établie », **jamais** « prix de gros maximal » ; **tarif « facture » par défaut sans trace, ou correction sans référence identifiant la pièce : « Origine du prix à confirmer », montant inchangé, mois « estimé » si l'effet de tarif n'est pas nul** ; ligne dont la trace dit `facture` : « Facture fournisseur », cette ligne seulement ; mois sans tarif : effet non disponible | `saisie_manager` libellé « prix de gros maximal » ; source lue du seul `source_type` (lettre prise pour facture) ; libellé maintenu après une trace `facture` ; **tarif sans trace libellé « Facture fournisseur » ; facture d'une AUTRE ligne appliquée à celle-ci ; montant retiré du calcul quand l'origine est à confirmer ; origine à confirmer sans effet sur l'état du mois** |
| GNR, stock attendu à côté (question 19) | la ligne GNR de l'outil porte « stock attendu X L pour un niveau mesuré de Y L » à côté de l'effet de la différence sur la marge ; le GO ne l'affiche pas | mention absente pour le GNR ; mention affichée aussi pour le GO |
| **Aucune affectation de l'écart** | exemples 3.11 : valorisation sur la pile attendue pour un excédent quel que soit `L` ; effets possibles +30,00 à +60,00 € (excédent), −30,00 à 0,00 € (manque) par rapport au chiffre affiché | excédent mis au tarif du mois ; manque retiré de la couche la plus ancienne ; écart ajouté à `C_ref` |
| **« Marge estimée » même sous 3 %** | l'écart de +1,00 % avec effet non nul est dit estimé, sans « Jaugeage à vérifier » ; écart de +3,75 % avec effet nul : « Jaugeage à vérifier » seulement | seuil de 3 % appliqué à l'estimation ; estimé sans effet |
| Mois de démarrage | la graine datée du point zéro tient lieu de stock du 1er ; aucun relevé du 1er exigé ; ventes antérieures hors calcul ; la ligne de méthode affiche la date | graine datée `'0000-01-01'` (comportement actuel) ; relevé du 1er exigé ce mois-là |
| **Sortie de synthèse, trois composantes séparées** | identité exacte `coutCalcule = coutReference + effetTarif.coutEur` avec `coutReference = litres × tarif du mois` ; novembre −1 000,00 € sur le coût (+1 000,00 € de marge), décembre −800,00 € (+800,00 €), cumul +1 800,00 € de marge ; `margeEur = −coutEur` ; l'effet de l'écart reste un intervalle hors identité ; les ventes manquantes ne portent aucun montant | effet de l'écart ajouté à l'effet tarif ; montant inventé pour une vente manquante ; cumul calculé par une seconde formule ; signe de `margeEur` inversé |
| **Effet tarif, mois de test fictif** | stock acheté au tarif du mois de la vente : effet **nul** ; stock acheté moins cher que le tarif du mois : effet positif sur la marge ; stock acheté plus cher (tarif en baisse) : effet négatif ; mois sans tarif : `effetTarif` non disponible | référence = coût d'ouverture de la fenêtre (ancienne définition) ; tarif du mois précédent au lieu du tarif du mois de la vente ; zéro inventé quand le tarif manque |
| **Dates réellement couvertes** | année incomplète : `joursManquants` et `couverture` exacts ; « marge partielle » | total présenté comme complet ; dates manquantes absentes |
| Écart avec la méthode actuelle | exemple 3.8 : 142,11 € (novembre) et 34,54 € (décembre) entre la méthode actuelle et la règle proposée | résultat identique à la méthode actuelle (règle non branchée) |
| Même calcul, à date identique | Pilotage, Brief et Rapport affichent le même coût d'un même carburant à la même date | un des trois sur l'ancien calcul |
| Pureté | aucune lecture, aucune horloge | appel réseau ajouté |
| Une seule voix | aucun calcul de coût dans `analyserMarge`, la page, le Brief, le Rapport ; `calculerCmpApresLivraison` n'est plus appelé hors de la fonction | formule locale |
| Motifs et mentions | liste `CAS_ESTIMATION` : seuls les ajouts de 3.7 ; aucun motif sans libellé | libellé supprimé |
| Identité de la référence | `test_carburant_marge_identique_reference.js` compare le texte du noyau à la référence : la référence `marge-stock-carburant-calculs.js` est mise à jour **dans le même incrément**, dite à la revue | référence non mise à jour |
| Recette | Guardian, 7.3, plus le tableau de 3.12 sur données réelles | |

### 8.2 Incréments (une PR chacun)

1. **Incrément 1 : fonction pure, paramètre, épreuves, outil de lecture seule. AUCUN branchement d'écran.** Contenu exact (fichiers prévus, aucun fichier existant modifié hors l'inscription des épreuves) :
   - `nexus-carburant-cout-couches.js` : `coutDesVentesDuMois`, `METHODES_COUT_CARBURANT`, `sortir`, la sortie `synthese` (3.12) ; module pur, sans DOM, sans réseau ;
   - `test_carburant_cout_couches_<date>.js` et son fichier de mutants : toutes les épreuves de 8.1 ;
   - `outils/tableau-cout-stock-debut-mois.js` : **outil de lecture seule, sans connexion base**, comme les outils du lot D (le script du lot D lit un CSV hors dépôt et confie l'accès base à un adaptateur ; ici **l'outil n'a aucun adaptateur base**). Il **reçoit ses données d'un fichier JSON hors dépôt**, que Guardian produit par des requêtes de lecture seule, filtrées par site (tarifs, lignes de réception, relevés, ventes par quart, horaires des quarts, point zéro) ; il écrit le tableau sur la sortie standard et dans un fichier de son choix ; **aucune valeur réelle dans le dépôt** ;
   - `docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json` : un fichier d'entrée fictif (Station A), qui sert aussi aux épreuves ;
   - le tableau : une ligne par mois et par carburant : état (calculé, estimé, non calculable), motifs, dates couvertes, source du tarif, effet des changements de tarif (coût et marge), effet possible de l'écart et phrase de borne, litres à expliquer, solde, dates manquantes.
2. **Branchement de la marge** (seulement après que le gérant a vu le tableau) : lecture du relevé du 1er de chaque mois avec `mesure_le` ; classement des ventes `avant`, `apres`, `en_cours`, `inconnue` ; `analyserMarge` remplace `cmpAuxVentes` ; la référence de l'épreuve d'identité est mise à jour ; lignes de méthode, écart, mentions et dates manquantes au détail.
3. **Alignement obligatoire du bloc Économie, du Brief et du Rapport** sur la même fonction, à date identique (décision 8). **Les incréments 2 et 3 sont livrés dans la même mise en ligne** : jamais deux coûts du même carburant sur deux écrans.
4. **Simulation et nettoyage** : mise à jour de `lot-d-simulation-fictive.js` ; retrait de `calculerCmpApresLivraison` s'il n'a plus d'appelant.
5. **Lot suivant, hors périmètre** : le bouton de déclaration d'origine d'un écart.

### 8.3 Ordre de déploiement

**Aucune migration.** Code seul, dans l'ordre 1, 2 et 3 ensemble, puis 4. **Avant tout branchement d'écran et toute mise en ligne** : Guardian produit le tableau de 3.12 sur les données réelles, en lecture filtrée par site, avec l'outil de l'incrément 1 ; **le gérant le voit** (calculé, estimé, non calculable ; effet cumulé des changements de tarif et source du tarif ; dates couvertes). **L'incrément 1 ne branche aucun écran.** Les incréments 2 et 3 ne démarrent qu'après ce tableau. **La valorisation sur A reste PROVISOIRE (question 13, oui) : le gérant revoit le tableau réel, avec les deux scénarios du manque, avant tout branchement d'écran.** Aucun écran n'est branché tant qu'il n'a pas dit ce qu'il retient. **Pas de code avant la relecture de cette version par Guardian.** Retour arrière : revenir à la version précédente du code ; rien n'est écrit en base.

### 8.4 Risques

1. **Le relevé du 1er manque souvent** : des mois calculés aujourd'hui sans le dire deviendraient « non calculables ». Voulu, mais visible. Le tableau de 3.12 le mesure avant la mise en ligne.
2. **Heures de quarts** (NON LU) : si `horaires` ne porte pas l'heure de fin de chaque quart, tout relevé pris dans la journée est en intervalle (cas 16) et la marge est souvent « estimée ». À vérifier au code avant l'incrément 2.
3. **Plusieurs coûts de livraison dans un même mois** (prix spécifique `prix_achat_override`) : les couches sortent dans l'ordre des dates.
4. **Référence figée** : `test_carburant_marge_identique_reference.js` compare du texte ; toute modification de `cmpAuxVentes` exige la mise à jour de la référence.
5. **Écart qui persiste** : un écart non expliqué rend la marge « estimée » chaque mois tant que la valorisation en dépend ; le geste d'explication est dans le lot suivant.
6. **Aucune archive** des marges affichées : une correction de jaugeage du 1er change les mois suivants sans trace (cas 8).
7. **Effet de l'écart borné par les couches connues** (3.11, limite a) : un excédent d'origine inconnue peut sortir de cet intervalle.
8. **Le plafond du manque vaut affectation provisoire pour les mois suivants** (3.11) : les couches de fin de mois sont amputées des couches récentes ; le solde, lui, reste tenu sur la chaîne enregistrée (3.13). Elle peut augmenter la marge quand le tarif baisse : les deux scénarios sont donc toujours affichés.
9. **Solde non calculable** si un jour de ventes manque dans la chaîne depuis le point de référence (3.13).

### 8.5 Décisions du gérant et questions restantes

**Décisions du 31/12 (19:45) sur les neuf questions de la première version.**

| # | Sujet | Décision | Où dans la fiche |
| --- | --- | --- | --- |
| 1 | Paramètre de méthode dans le module de calcul, identique pour toutes les stations | **Validé** | 3.6 |
| 2 | Méthode écrite à l'écran, une fois par carburant, au détail | **Validé** | 7.2 |
| 3 | Pas de réglage par station pour l'instant | **Validé** | 3.6 |
| 4 | Écart entre relevé du 1er et stock attendu | **Modifié** : départ au volume mesuré à l'heure de `mesure_le` ; aucune affectation ; litres et pourcentage ; « Marge estimée » même sous 3 % ; « Jaugeage à vérifier » au-delà de 3 % | 3.4, 3.10, 3.11 |
| 5 | GNR : stock avant livraison dans la chaîne | **Oui** : stock du 1er + réceptions précédentes − ventes depuis le relevé ; mesure à la livraison en contrôle ; épreuve à deux livraisons | 3.5, 8.1 |
| 6 | GNR sans livraison calculable sans relevé du 1er | **Oui sous condition** : coût du stock précédent connu, ventes complètes | 3.5 |
| 7 | Ventes après un jour manquant dites estimées | **Oui** : dates manquantes et marge partielle affichées | 3.7, 7.2 |
| 8 | Bloc Économie, Brief et Rapport sur la même fonction | **Validé, obligatoire** ; à date identique | 8.2 |
| 9 | Libellé de `livraison_sans_cout` | **Oui, libellé exact** : « Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. » | 3.7, 7.2 |

**Décisions du 31/12 (20:37 et 21:43).**

| # | Sujet | État |
| --- | --- | --- |
| 10 | « Marge estimée : écart de jauge d'origine inconnue » | **Tranchée, validée** |
| 11 | Tarif de référence de l'effet tarif | **Tranchée** : tarif d'achat du mois de la vente, mois par mois et par carburant ; jamais le coût du 1er janvier |
| 12 | Règle du solde | **Tranchée : oui.** Libellé « Solde à expliquer » ; seule la part expliquée est remise à zéro ; historique conservé (3.13) |
| 13 | Valorisation sur la quantité attendue `A` | **Tranchée : oui, provisoire.** Le gérant revoit le tableau réel avant tout branchement d'écran (8.3) |
| 14 | Plafond en cas de manque | **Tranchée : non comme règle durable.** Plafond maintenu ; affectation du manque aux couches récentes **provisoire** ; l'autre scénario s'affiche ; épreuves dans les deux sens de variation des prix (3.11) |
| 15 | « Prix de gros maximal » | **Tranchée : oui, si la source est le barème du fournisseur**, tant que la facture de la livraison ne confirme pas le coût ; une saisie manager seule n'est jamais un plafond (3.12) |

**Ce qui reste réellement ouvert pour le gérant (questions fermées, avec ma recommandation).**

16. **Tarif posé par une lettre du fournisseur avec la source par défaut : TRANCHÉE le 01/01 (oui, lecture de la trace du lot D, sans migration).** « Prix de gros maximal » si la trace identifie la lettre ; « Facture fournisseur » pour la seule ligne dont la trace dit `facture` ; **« Origine du prix à confirmer »** pour un tarif « facture » par défaut sans trace ou une correction sans référence identifiant la pièce (montant dans le calcul, mois « estimé »). Règle, droits de lecture et épreuve par rôle en 3.12.
17. **Déclaration d'origine d'un écart : TRANCHÉE le 01/01 (oui, pour le lot suivant).** Station, carburant, mois, litres expliqués signés, origine, auteur, date ; correction qui conserve l'initiale et ne déduit jamais deux fois. Exigence et exemple chiffré en 3.16 ; rien à coder ici.

18. **Chaîne des coûts interrompue (défaut 2, 3.14) : TRANCHÉE le 01/01 (décision du gérant, proposition acceptée).** Repartir du relevé mesuré du 1er, valorisé au tarif du mois précédent, marge « estimée », motif « Chaîne des coûts interrompue au <mois> » ; sans relevé du 1er (ni valeur dérivée) le mois reste non calculable. Règle exacte et exemple chiffré en 3.14.
19. **GNR : TRANCHÉE le 01/01 (on garde le calcul actuel, pour le GNR).** Niveau mesuré du 1er, réceptions précédentes, ventes depuis le relevé ; jaugeage avant livraison = contrôle (non calculé : donnée absente de l'instantané) ; stock attendu et effet sur la marge à côté. GO et SP95 : méthode A provisoire. Règle en 3.15.
20. **Épreuve datée du dépôt : TRANCHÉE (GO reçu du gérant).** `test_brief_rp1a_cablage_20261212.js` échoue le 1er du mois ; sa correction (horloge injectée, aucun appel carburant du mois courant le 1er, un appel par mois les autres jours, un mutant) se fait dans une **PR séparée, par un autre agent**. Hors de ce lot.

**Fait depuis la version précédente** : défaut 1 corrigé dans #809 (3.14) ; erreur de 3.11 corrigée (manque avec `S ≤ L`, 7 530,00 €) ; question 18 tranchée et codée dans #809 ; question 20 tranchée (PR séparée, fusionnée : #810) ; questions 16, 17 et 19 tranchées le 01/01 (10:27).

**Ce qui reste réellement ouvert** : **aucune question de décision du gérant dans cette fiche**. Restent : (a) la méthode A du GO et du SP95 (**provisoire**, revue sur le tableau réel de Guardian, 8.3) ; (b) le **contrôle du jaugeage avant livraison** du GNR, qui demande d'ajouter `jaugeage_avant_l` à l'instantané ; (c) l'**épreuve par rôle** sur une base de Test au lot de branchement ; (d) l'existence éventuelle de tarifs de source `bareme` (lecture de Guardian).

**Autre point à confirmer (pas une décision nouvelle)** : « prix de gros maximal » repose sur la lettre du fournisseur (qui reprend l'arrêté) ou le barème. Je n'ai pas lu en base si des tarifs de source `bareme` existent : Guardian le lit, filtré par site.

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
