# MARGE-STOCK-CARBURANT : marge sur les ventes et évolution par carburant

Fiche de conception, **sans code de production, sans migration, sans lecture de base**. Commandes : Guardian 8203237299 (périmètre) et 8203452866 (maquette cible du gérant). Branche `claude/marge-stock-carburant-fiche`, base `origin/production` `427e9340`. Aucun nom de personne, aucune donnée réelle : « Station A (fictive) », valeurs inventées (cas de recette de Guardian).

Compétence `nexus-design-experience` : **non disponible** dans cette session. Le référentiel `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` v1.3 a été lu, il n'est pas modifié. Les jetons de la maquette sont lus dans `NEXUS-Carburants-Pilotage-v1.html` par le générateur.

Légende : **VÉRIFIÉ** = lu dans le dépôt (fichier et ligne). **DÉCLARÉ** = dit par Guardian ou le gérant, non vérifiable sans lire la base. **PROPOSÉ** = ma recommandation. **ESTIMÉ** = valeur qui ne peut pas être reconstituée exactement avec les données d'aujourd'hui.

Livrables : cette fiche, l'image de référence du gérant `docs/conception/maquettes/marge-stock-carburant-cible-gerant-2026-12-29.png` (reprise de la branche de Guardian, commit `fd9fc4c4`, lue ; aucun nom réel visible, données fictives), `docs/conception/maquettes/marge-stock-carburant-2026-12-30.html` (maquette, 320, 390 et 1 280 px, Jour et Nuit), `marge-stock-carburant-generer.js` (générateur) et `marge-stock-carburant-calculs.js` (fonctions de **référence**, pas du code livré, avec le rejeu du cas de recette : `node docs/conception/maquettes/marge-stock-carburant-calculs.js`).

## 0. En bref

0. **Constat de Guardian en Production** (section 1.9) : deux quarts par jour depuis mi-juillet, quelques quarts manquants, GNR à zéro presque partout, prix de vente du passé retrouvables par une fonction pure (1.10, à confirmer par le gérant avant écriture), **coûts d'achat figés au tarif d'août : la seule vraie lacune**.

1. **La marge se calcule déjà presque entièrement avec des données qui existent** : litres par quart (`audits_caisse`), coût moyen en cuve (`calculerCmpProgressif`, coûts figés sur les réceptions), prix de vente. Ce qui manque est **l'historique du prix de vente** (une seule valeur, `station_config.prix_carburants`, écrasée chaque mois) : tant que la fiche PRIX-DU-MOIS-HISTORISES (#788) n'est pas livrée, **on ne peut pas calculer une marge juste sur le passé**. Appliquer le tarif d'aujourd'hui à des ventes passées est interdit.
2. (Les coûts sont ceux d'août pour septembre à décembre : section 5.1.) **Le coût moyen au moment de la vente est reconstituable** livraison par livraison, avec deux zones **ESTIMÉES** : une livraison dans le même quart qu'une vente (l'ordre n'est pas connu, `audits_caisse` n'a ni heure ni ordre) et une livraison **sans coût** (le CMP n'est pas inventé).
3. **Une seule fonction pure** (version de référence dans le générateur) calcule marge, ct/L, écart à 14 ct/L et les trois effets Vente, Achat, Volume. La somme des effets retrouve la variation **exactement** (arithmétique en fractions, preuve par égalité, pas par tolérance). Cas de recette rejoué : novembre 21 760 €, décembre 22 160 €, 160 000 L, 13,85 ct/L, −240 € contre 14 ct/L, +400 €, effets conformes.
4. **La « simulation de baisse uniforme du prix » demandée à la suppression n'existe pas dans le dépôt** (section 1.7). Rien à supprimer sous ce nom ; je dis ce qui s'en rapproche.
5. **Deux points de la maquette cible demandent un arbitrage**, dits sans trancher en silence (section 2.6) : la couleur GNR est celle du rouge d'alerte en Nuit, et les chiffres de la page sont en Plex Mono alors que la consigne demande Plex Sans.

## 1. Audit du code (lecture seule)

### 1.1 Litres vendus par quart, et ce que « absent » veut dire

- Source : `audits_caisse.litrage_gazole`, `litrage_sp95`, `litrage_gnr`, une ligne par date et par quart. VÉRIFIÉ : écriture par Verify `NEXUS-Verify-v1.html` l.3560-3562 : les trois colonnes valent `null` quand aucun litrage n'a été saisi (`ventePisteResultat.litrageSaisi` faux, par exemple audit historique sans détail ou vente saisie au seul montant du pupitre), sinon la valeur saisie. `lireLitragesVente` (l.2662-2668) transforme un champ vide en 0 : **un carburant non vendu mais saisi dans un quart où un autre carburant l'est s'enregistre à 0, pas à null**.
- La distinction que la rubrique doit faire existe déjà dans le moteur, **VÉRIFIÉ** `nexus-carburants-p0-fixes.js` l.56-103 (`quartsAttendusDepuisHoraires`, `qualifierJourVentes`) :
  - **zéro vente** : litrage renseigné à 0, compté comme vente nulle ;
  - **quart manquant** : un quart attendu (horaires de la station, repli quart 1 et 2) n'a pas exactement une ligne, `quartsManquants` ;
  - **litrage non renseigné** : le quart existe mais la colonne est `null`, `litrageAbsent` ;
  - **suspicion de duplication** : quarts à litres identiques, journée écartée.
  Un carburant dont un jour est incomplet n'a **pas de total** pour ce jour (`ventes[cle] = null`) : jamais un 0.
- `chargerVentesPeriode` (`nexus-carburant-donnees.js` l.58-68) et `sommerVentesPeriode` (`nexus-carburant-moteur.js` l.89-100) conservent déjà `null` différent de 0 et comptent `nbQuartsTotal` et `nbQuartsAvecLitrage`. Limite : lecture groupée de 1 000 lignes (`preparerLitragesPartages` l.44), repli au-delà.
- PROPOSÉ : la rubrique réutilise **cette qualification** (jamais une copie). Le rejeu de `marge-stock-carburant-calculs.js` la charge telle quelle et prouve les trois motifs distincts.

### 1.2 Prix de vente avec dates d'effet

- VÉRIFIÉ : `station_config.prix_carburants` est **un seul objet** `{ mois, sp, go, gnr, maj_par, maj_le }`, écrasé à chaque saisie (`NEXUS-App-v1.html` l.4510 d'après la fiche #788). Aucun historique, aucune date d'effet.
- VÉRIFIÉ : `carburant_tarifs_achat` (migration `20260818005346`) est versionnée, `date_effet`, `prix_achat_par_litre` NOT NULL, `prix_vente_par_litre` **nullable**, jamais lue par la marge aujourd'hui (le prix de vente de cette table ne sert qu'au Verify d'avant #787).
- Lien #788 (ouverte, non fusionnée, branche `claude/prix-du-mois-historises-fiche`) : propose qu'une saisie du mois ajoute **trois lignes datées** dans `carburant_tarifs_achat`, vente et achat. **L'historique du prix de vente n'existera que depuis cette livraison.** DÉCLARÉ (Guardian) : une ligne par carburant, d'août.
- **Règle ferme** : le prix de vente d'un litre est celui **en vigueur à la date de sa vente** (tarif actif à la date, règle `resoudreTarifActifParmi` `nexus-carburant-moteur.js` l.1496). **Jamais le tarif d'aujourd'hui.** Sans tarif de vente en vigueur à cette date, le jour est **non calculable** (comparaison impossible), jamais complété.
- Conséquence : avant #788 et la reprise d'août à décembre (fiche #788, section 6), la rubrique ne peut afficher que la période où l'historique est connu, ou rien.

### 1.3 Stock initial valorisé, réceptions, mesures

- Stock physique d'ouverture : `carburant_releves` (stock à l'ouverture du jour D) et `carburant_stock_reference_lignes` (point zéro, `stock_reel`), VÉRIFIÉ migration `20260814135757`. Pas de valeur en euros.
- **Valeur** du stock = litres × coût moyen. Le CMP part de la première livraison **coûtée** : `calculerCmpApresLivraison` `nexus-carburant-moteur.js` l.1331-1337 (sans CMP précédent ou sans stock avant, le CMP est le coût de la livraison). **Il n'y a pas de coût du stock initial** : le stock présent avant la première livraison coûtée prend le coût de cette livraison. À dire à l'écran (« coût du stock initial estimé »).
- Réceptions : `carburant_reception_visite_lignes.cout_achat_par_litre`, copié par trigger `carburant_resoudre_prix_achat_snapshot` (migration `20260818005346` l.76-105) au tarif actif à la date de la visite ; `carburant_reception_mesures.jaugeage_avant_l` et `jaugeage_apres_l` donnent le stock physique autour d'une livraison. Chargement `chargerLivraisonsCouteesCarburant` (`nexus-carburant-donnees.js` l.1304) : **limite 60, sans tri en base**, tri en mémoire après la coupe : sur douze mois, des livraisons peuvent manquer. PROPOSÉ : la rubrique lit les livraisons **par plage de dates** (une lecture bornée par la période et la période de référence), pas « les 60 dernières ».
- **Une livraison sans coût n'est pas une livraison inexistante.** Elle augmente le stock mais n'a pas de coût : le moteur la saute pour le CMP (`calculerCmpApresLivraison` rend le CMP précédent si le coût est nul). PROPOSÉ : le CMP reste celui d'avant, les ventes qui suivent sont **ESTIMÉES** et comptées (« n livraisons sans coût »), et la marge de la période porte la mention.

### 1.4 CMP en cuve à chaque vente : reconstituable ?

- `calculerCmpProgressif` (l.1354) rejoue les livraisons coûtées triées par date. VÉRIFIÉ : il rend le CMP **courant**, pas la série. La rubrique a besoin du CMP **à chaque quart**. PROPOSÉ (code, lot suivant) : une fonction du moteur qui rend la série, bâtie sur `calculerCmpApresLivraison`, jamais une seconde formule. Version de référence : `cmpAuxVentes` dans `marge-stock-carburant-calculs.js`, qui appelle le **vrai** moteur et rejoue : CMP 1,2 puis 1,1545 après une seconde livraison coûtée, livraison dans le quart marquée estimée, livraison sans coût marquée estimée.
- Ordre d'une livraison par rapport aux ventes **dans le même quart** : **inconnu**. VÉRIFIÉ : `carburant_reception_visites` porte `heure_debut` et `heure_fin`, `audits_caisse` seulement `date` et `quart`. Entre deux quarts l'ordre est sûr. Dans le quart de la livraison, la marge est **ESTIMÉE**, bornée par le CMP d'avant et le CMP d'après ; l'incertitude maximale d'un quart est `litres du quart × |CMP après − CMP avant|`, donc petite quand la livraison est proche du CMP. PROPOSÉ : on prend le CMP d'avant pour les ventes du quart (prudent), on affiche « estimée » avec le nombre de quarts concernés.
- Les livraisons de nuit (heure tardive) peuvent déborder sur la date suivante du quart : à confirmer avec les horaires de quart. NON PROUVÉ.

### 1.5 HT, TTC, taxes, remises

- **Réponse du gérant à la question 1 (transmise par Guardian, 8205378910) : « pas de taxe sur le carburant ».** Les prix de vente et les coûts d'achat saisis sont donc sur la **même base**, **aucune taxe à retrancher**, aucune conversion : marge = prix de vente moins coût. La question n'est plus bloquante. Pour mémoire, le dépôt ne disait rien de la base des prix (recherche de HT, TTC, taxe, TICPE dans les fichiers carburant et Pilotage : aucune mention). L'indice que Guardian avait relevé dans le tarif d'août (écart achat et vente du GO proche de 14 ct/L, laissant penser à des taxes incluses dans l'achat) est **levé par la réponse du gérant**.
- **Phrase fixe de l'aide de la rubrique (PROPOSÉE, courte)** : « Prix sans taxe : la marge est la différence entre le prix de vente et le coût d'achat, avant remises fournisseur. » Elle figure sous les deux cartes dans la maquette.
- **Ce que la réponse change dans le reste de la fiche (vérifié)** : rien dans les calculs. Le cas de recette, les effets Vente, Achat, Volume, les périodes et les 19 épreuves décrites ne contenaient aucune conversion HT ou TTC. `deduirePrixDuMois` retrouve le prix à partir du montant de la piste et des litres : c'est le prix de vente tel que saisi, donc sur la même base que le coût, sans taxe. Les seuls endroits qui en dépendaient étaient la condition « sans réponse, pas de rubrique » (retirée), le risque de la section 8 (reformulé) et la ligne de la section 5 (mise à jour). Les questions 2 et suivantes restent ouvertes chez le gérant, non tranchées ici.
- Remises fournisseur, ristournes de fin d'année : non modélisées. La marge est « avant remises ». À écrire dans l'aide.

### 1.6 Économie du stock aujourd'hui, ce qui est réutilisé, ce qui change

Constat déjà livré au coordinateur (8202215898) : accordéon `economie` (`NEXUS-Carburants-Pilotage-v1.html` l.1048-1060), `chargerEtRendreEconomie` l.5378-5395, `renderEconomie` l.5403-5460, panneau `renderTarifsPanel` l.5466+. Il montre tarifs actifs, CMP, dernier coût, valeur du stock, « marge réelle contre référence » et le libellé d'effet prix du stock hérité (`calculerEffetPrixStockHerite` l.1382, `libelleEffetPrixStockHerite` l.1394). Il **ne calcule pas la marge réalisée sur les ventes** (il compare le CMP au tarif en vigueur, pour le stock en cuve).
- Consommateurs de ce calcul : `NEXUS-Rapport-v1.html` l.370-390 et `nexus-brief-donnees.js` l.202-215 (`resumerEffetPrixCarburants`), tests `test_carburant_brief_rapport_economie.js`, `test_brief_perf_b0_chaine_carburant.js`, et `test_carburants_refonte_visuelle_20261108.js` l.27 (exige `data-accordion="economie"`). **Brief et Rapport ne changent pas** dans ce lot.

### 1.7 « Simulation de baisse uniforme du prix » : introuvable

Recherches (« uniforme », « baisse », « simul », « si le prix ») dans `NEXUS-Carburants-Pilotage-v1.html`, `nexus-carburant-moteur.js`, `nexus-carburant-donnees.js`, `nexus-brief-*.js`, `NEXUS-Rapport-v1.html` : **aucune simulation de baisse de prix**. La seule « simulation » de la page est « Simuler une commande » (l.881-895 et l.3624+), qui concerne la commande et **n'est pas touchée**. Le plus proche de ce qui a pu être vu par le gérant est le libellé d'effet prix du stock hérité (`libelleEffetPrixStockHerite`, l.1394), qui compare le CMP au tarif en vigueur, sans baisse hypothétique. DÉCLARÉ à confirmer par le gérant : s'il parle d'une autre page, la nommer. **Aucune suppression à prévoir sous ce nom** ; l'engagement tient : la rubrique n'introduit aucune simulation.

### 1.8 Périodes et fuseau

- Barre existante : `TYPES` l.1157-1163 (Semaine, Mois, Trimestre, Année, Dates libres), `renderBarrePeriodes` l.4568+, `periodeBar` l.938. Elle pilote les autres analyses de la page.
- Jour de la station : `FUSEAU_STATION` l.1129, `NexusPeriodes.dateDuJourStation(instant, fuseau)` (`nexus-periodes.js` l.142). **`todayISO()` de Pilotage (l.1311) lit l'horloge de l'appareil** : la rubrique ne l'utilise pas (décision de Guardian sur #788 : mois dans le fuseau de la station).
- Aucun 3, 6, 12 mois ni année civile dans la barre actuelle.

### 1.9 VÉRIFIÉ PAR GUARDIAN EN PRODUCTION (lecture sur GO du gérant, site du gérant seulement, structure sans chiffre)

Distinct de mes constats « VÉRIFIÉ » du code ci-dessus : je n'ai rien lu en base ; ceci est le constat de Guardian (8203590673), repris tel quel.

- **Litrages par quart** : présents chaque jour depuis mi-juillet, **deux quarts par jour**. Quelques quarts manquants (un en septembre, un en décembre) et un quart sans litrages en novembre : ils tombent dans les motifs « quart manquant » et « litrage non renseigné » de 1.1, le carburant concerné sort du total du jour (jamais un zéro).
- **GNR à zéro sur presque tous les quarts.** À expliquer, deux hypothèses que la lecture ne départage pas : (a) le GNR **n'est pas saisi** dans Verify (le champ vide devient 0, `lireLitragesVente` `NEXUS-Verify-v1.html` l.2662-2668, donc un zéro n'est pas une vente nulle prouvée) ; (b) il se vend **très peu**. Conséquence pour la rubrique : sur un carburant à zéro presque partout, la marge, le ct/L et les effets ne sont pas lisibles ; PROPOSÉ : le GNR s'affiche avec la mention « ventes non confirmées » tant que le gérant n'a pas répondu (question 9), et ses effets ne comptent pas dans le total tant que la question reste ouverte. Cette fiche ne tranche pas.
- **Prix de vente du passé retrouvables sans double saisie** (section 1.10).
- **Coûts d'achat** : toujours **un seul tarif par carburant (août)**, figé sur toutes les réceptions. **C'est la seule vraie lacune** (section 5).

### 1.10 Retrouver les prix de vente du passé : fonction pure `deduirePrixDuMois`

Principe (Guardian) : dans un mois sans changement de prix, **montant piste = litres GO × prix GO + litres SP95 × prix SP95**, sans terme constant. Une régression par moindres carrés sur les quarts du mois retrouve les deux prix ; elle redonne le prix enregistré de décembre (méthode validée par Guardian en Production, DÉCLARÉ pour moi).

Fonction de référence `deduirePrixDuMois(quarts)` dans `marge-stock-carburant-calculs.js` (pure : ni lecture, ni écriture, ni horloge ; **elle propose, elle n'écrit jamais**).
- Entrées : les quarts du mois `{ date, quart, go_l, sp95_l, gnr_l, montant }` (`null` = non renseigné).
- Sorties : `prix` par carburant (millièmes d'euro), `qualite` (quarts utilisés, écartés, écart maximal et écart-type en euros), `ecartes` (chaque quart avec son **motif**), `prixProbablementChange`, `exploitable`, `motif`.
- Quarts écartés, avec motif : `vend_du_gnr` (un 3e prix inconnu), `donnee_non_renseignee`, `aucune_vente`, `ecart_aberrant` (résidu supérieur à 10 centimes ; retrait un par un du pire, tant qu'il reste 2 quarts). **Un quart aberrant est signalé pour vérification dans Verify, jamais corrigé ni modifié** (rejeu : la donnée d'entrée est intacte).
- **Colinéarité** (les deux carburants toujours vendus dans la même proportion, ou un seul carburant vendu) : détectée par `1 − cos²` entre les colonnes de litres GO et SP95, c'est-à-dire `det ÷ (Σgo² × Σsp²)` ; sous 0,001 la déduction est déclarée **impossible**, motif `colinearite`. Le contrôle est refait après chaque retrait.
- **Moins de 2 quarts utilisables** : impossible, motif `moins_de_2_quarts_utilisables`, aucun prix.
- **Prix changé en cours de mois** : ajustement robuste refait séparément sur la première et la seconde moitié chronologique (le tri des aberrants est fait dans chaque moitié, une faute de frappe ne passe donc pas pour un changement) ; plus d'un demi-centime d'écart par litre entre les deux moitiés lève `prixProbablementChange`, la fonction rend alors les deux prix par moitié et **aucun prix du mois** ; non exploitable. Un mois à prix changé se traite par période (deux périodes), jamais en un bloc.
- `exploitable` n'est vrai que si : pas de changement de prix, écart maximal des quarts retenus d'au plus 10 centimes, au plus 25 % de quarts aberrants.
- **Bornes** : ne s'applique pas à un quart qui vend du GNR (écarté), ni à un mois à prix changé. Le GNR n'a donc **pas** de prix retrouvé par cette méthode : son prix se saisit.
- Cas rejoués (données fictives, `node marge-stock-carburant-calculs.js`) : mois propre (prix exacts, aucun écart), quart GNR, prix changé au 15, quart aberrant (+300 €), un seul quart, tous quarts GNR, colinéarité (SP95 = 1,25 × GO), un seul carburant vendu, donnée non renseignée. Tous OK.

**Présentation au gérant, « à confirmer » avant toute écriture** : écran de la maquette (section « Écran à confirmer »). Il liste le prix retrouvé par carburant, le nombre de quarts utilisés et écartés (avec date, quart et motif en langage clair), l'écart maximal, et ne contient que deux boutons : « Confirmer ces prix » et « Ne rien enregistrer ». **Aucune écriture tant que le gérant n'a pas confirmé**, aucune écriture automatique, jamais de correction d'un quart. La confirmation écrit des lignes datées par le chemin de #788 (lignes de `carburant_tarifs_achat` au 1er du mois), jamais ailleurs. Le geste d'écriture reste un lot séparé, sur GO du gérant.

## 2. Rubrique « Marge et stock carburant »

### 2.1 Structure (maquette cible du gérant, reproduite)

En-tête : pastille carrée de 40 px aux coins arrondis portant l'icône de pompe (jeton `--icone-pompe`, la même silhouette que les jauges, peinte en masque), titre « Marge et stock carburant », sous-titre « Marge sur les ventes et évolution par carburant », chevron de repli (cible de 44 px, `aria-expanded`), filet.

Barre des périodes : Mois · 3 mois · 6 mois · 12 mois · Année civile, boutons `.periode-btn` de Pilotage (actif : contour et texte cyan). À droite : « 1–28 déc. 2026 · Données fictives » (maquette) ; en réel les dates exactes, sans « fictives ».

Carte gauche « Marge brute sur les ventes » : 22 160 € et 13,85 ct/L ; « 160 000 L vendus » ; « −240 € par rapport à 14 ct/L » en ambre ; tableau Carburant | Ventes | Marge/L | Marge (GO 70 000 L, 14,4 ct, 10 080 € ; SP95 88 000 L, 13,5 ct, 11 880 € ; GNR 2 000 L, 10,0 ct, 200 €) ; lien « Détail des marges ›».

Carte droite « Variation de la marge » : +400 € en vert ; « Du 1er au 28 nov. 2026 : 21 760 € » ; tableau Carburant | Vente | Achat | Volume (GO −700, −700, 0 ; SP95 −880, +1 760, +1 000 ; GNR 0, −80, 0) ; lien « Expliquer l'écart ›».

Pied : ligne repliée pleine largeur « Tarifs et coût moyen du stock ›» (panneau replié, avec la date du relevé quand il s'ouvre).

### 2.2 Règles d'affichage

- Le **signe est toujours écrit** (+ ou −), y compris dans les tableaux ; la couleur ne porte jamais le sens seule. Zéro : « 0 € » sans signe, couleur neutre.
- Chiffres tabulaires ; le mot « bénéfice » n'est écrit nulle part. Les 14 ct/L sont une **référence**, jamais un seuil de rentabilité : le texte dit « par rapport à 14 ct/L ».
- **La marge potentielle du stock en cuve n'est jamais présentée comme réalisée.** Elle vit seulement dans le panneau replié « Tarifs et coût moyen du stock » (déjà existant, aujourd'hui l'accordéon Économie), étiquetée « marge potentielle du stock, non réalisée ».
- Explication des colonnes Vente, Achat, Volume : chaque en-tête est un **bouton** (cible de 44 px) avec une bulle `role="tooltip"` reliée par `aria-describedby`, ouverte au **survol**, au **focus clavier** et au **toucher** (bascule `aria-expanded`), fermée par Échap (à écrire en code). Textes : « Effet du prix de vente sur la marge, en euros » ; « Effet du coût d'achat sur la marge, en euros » ; « Effet des litres vendus en plus ou en moins, en euros ».
- Mobile : cartes empilées. Bureau : deux colonnes, **lignes du tableau alignées d'une carte à l'autre** (mêmes hauteurs de bloc, en-tête de tableau à 44 px des deux côtés, lignes à 40 px). Mesure Playwright sur la maquette : aucun élément ne dépasse le cadre à 320, 390 et 1 280 px, en Jour comme en Nuit ; lignes alignées à 1 px près à 1 280 px ; les quatre en-têtes de la carte de droite sont sur la même ligne de base ; huit pixels entre les boutons de période ; huit pixels seulement entre le filet et les en-têtes ; le « i » d'aide garde une cible tactile de 44 px (zone invisible agrandie) pour 32 px visibles.
- États à prévoir au codage : chargement, carburant sans vente, période sans donnée (« Comparaison indisponible » avec le motif), nombre de quarts estimés.

### 2.3 Remplacements et suppressions

- **Ajout** d'une rubrique, **sans** retirer la barre de période existante ni les autres analyses.
- L'accordéon Économie devient le contenu du pied « Tarifs et coût moyen du stock » (déplacement, pas de réécriture du calcul). Épreuve à adapter : `test_carburants_refonte_visuelle_20261108.js` l.27 (liste des accordéons).
- Simulation de baisse uniforme : **inexistante** (1.7).

### 2.4 Périodes sans dupliquer les commandes

PROPOSÉ : la rubrique a **sa propre barre à cinq boutons**, car les cinq périodes demandées (3, 6, 12 mois, année civile) n'existent pas dans la barre actuelle et que la barre actuelle (semaine, trimestre, dates libres) pilote d'autres analyses qu'on ne modifie pas. Elle ne duplique donc aucune commande existante : elle ne reprend ni Semaine ni Dates libres. Elle réutilise `NexusPeriodes` pour les dates du jour de la station. Alternative non retenue : étendre `TYPES` (modifierait les autres analyses).

### 2.5 Règles de période (fonction de référence `fenetres`, rejouée)

Le jour d'aujourd'hui est celui de la **station** (fuseau de la station, jamais l'appareil ni l'UTC).

| Période | Fenêtre | Référence | Exemple, aujourd'hui 29/12/2026 |
|---|---|---|---|
| Mois | du 1er au dernier jour **terminé** du mois courant | même portion du mois civil précédent | 1–28 déc. contre 1–28 nov. |
| Mois, le 1er du mois | dernier mois civil clos | mois civil précédent | (le 01/12 : nov. contre oct.) |
| 3, 6, 12 mois | derniers mois civils **complets** | bloc précédent de même longueur | 3 mois : sept.–nov. contre juin–août |
| Année civile en cours | 1er janvier au dernier jour terminé | même date l'an dernier | 1/1–28/12/2026 contre 1/1–28/12/2025 |
| Année civile, le 1er janvier | année précédente | année d'avant | 2026 contre 2025 |

Règles : dates **réelles** affichées toujours. Mois de référence plus court (31 mars contre février) : la portion est **plafonnée** et dit « du 1er au 28 févr. » avec la mention « portion plafonnée » (rejoué : mars 2026, année bissextile 2024). Référence incomplète : les chiffres fiables s'affichent, la comparaison dit « Comparaison indisponible » avec le motif (quart manquant, litrage non renseigné, tarif absent) et le nombre de jours. Jamais un zéro pour une donnée absente. **Jamais un total partiel présenté comme total de la station** : un carburant sans couverture complète sort du total avec la mention « GO : 3 jours sans litrage, écarté ».

## 3. Calculs (une fonction pure)

Notations, par carburant : V litres vendus, P prix de vente moyen pondéré (Σ litres × prix ÷ V), C coût moyen des litres vendus (Σ litres × CMP au moment de la vente ÷ V). Indice 0 = référence, 1 = période.

- Marge brute = Σ litres × (prix de vente applicable − CMP au moment de la vente).
- ct/L = 100 × marge ÷ litres. Écart à la référence = marge − litres × 0,14.
- **Effet Vente = V1 × (P1 − P0)** ; **Effet Achat = V1 × (C0 − C1)** ; **Effet Volume = (V1 − V0) × (P0 − C0)**.
- Preuve : somme = V1P1 − V1C1 − V0P0 + V0C0 = M1 − M0, **identiquement**, par carburant puis au total. La fonction de référence lève une erreur si l'égalité des fractions est fausse.
- Pas de prix moyen qui mélange les carburants. Un carburant **sans vente** en période ou en référence est traité à part : aucun prix moyen inventé, aucun effet calculé, sa variation entière est montrée « sans comparaison » (rejoué : GNR sans vente en décembre, variation −280 € hors effets).
- **Effet du stock en cuve** : le fait de vendre au CMP (et non au coût de remplacement) est **déjà dans la marge** par le coût C ; l'écran « Expliquer l'écart » peut le nommer (CMP des litres vendus contre tarif en vigueur) mais **ne l'ajoute jamais** aux trois effets.
- Arrondi : on arrondit à l'affichage seulement ; la somme affichée peut s'écarter d'un euro des lignes arrondies, ce qui est écrit sous le tableau quand cela arrive. PROPOSÉ : arrondir d'abord chaque effet affiché, puis afficher le total comme somme des lignes affichées, avec l'écart d'arrondi nommé. À arbitrer (question 6).

## 4. Cas de recette (obligatoire) et autres cas rejoués

Cas de recette fictif de Guardian (28 premiers jours, litres et €/L) : GO nov. 70 000 L, 1,764 / 1,600 ; déc. 70 000 L, 1,754 / 1,610. SP95 nov. 80 000 L, 1,775 / 1,650 ; déc. 88 000 L, 1,765 / 1,630. GNR nov. 2 000 L, 1,200 / 1,060 ; déc. 2 000 L, 1,200 / 1,100.

Rejeu `node docs/conception/maquettes/marge-stock-carburant-calculs.js` : **OK** pour novembre 21 760 € ; décembre 22 160 € ; 160 000 L ; 13,85 ct/L ; −240 € contre 14 ct/L ; +400 € ; GO 10 080 € (Vente −700, Achat −700, Volume 0) ; SP95 11 880 € (−880, +1 760, +1 000) ; GNR 200 € (0, −80, 0) ; somme +400 €.

Autres cas rejoués, tous OK : carburant sans vente en période, carburant sans vente en référence, plusieurs prix de vente et de coût dans la période (moyenne pondérée, identité exacte), référence incomplète (qualité par jour), litrage non renseigné contre quart manquant contre zéro renseigné, périodes aux bornes (1er du mois, 31 mars, bissextile, 1er janvier), CMP à chaque vente avec livraison dans le quart et livraison sans coût.

## 5. Lacunes et comment les combler sans double saisie

| Lacune | Aujourd'hui | Comment la combler (sans ressaisie) |
|---|---|---|
| Historique du prix de vente | un seul prix, écrasé | **retrouvé à partir des quarts** (1.10), confirmé par le gérant, puis lignes datées par le chemin de #788 ; aucune ressaisie |
| **Coûts d'achat de septembre à décembre** | **un seul tarif par carburant (août), figé sur toutes les réceptions** (constat Guardian, la seule vraie lacune) | tableau de reprise du gérant (#788, section 6.1, quinze lignes au plus), puis revalorisation des réceptions (#788, section 6.2, lot D, écriture sensible avec trace) |
| HT ou TTC | **réponse du gérant : pas de taxe sur le carburant** | rien à saisir ni à convertir ; la phrase fixe de l'aide le dit (1.5) |
| Coût du stock initial | pas de coût | on reprend le coût de la première livraison coûtée, marqué estimé ; une correction éventuelle se saisit une fois, au point zéro |
| Livraisons sans coût | coût manquant sur la ligne | le coût vient du tarif actif (trigger existant) ; les lignes d'août restent à revaloriser (#788, section 6) |
| Ordre dans un quart | heure de visite connue, heure de vente non | rien à saisir : la borne d'incertitude est calculée et affichée |
| Livraisons au-delà de 60 | limite 60 | lecture par plage de dates, code seulement |

### 5.1 Ce que la rubrique affiche tant que les coûts de septembre à décembre manquent

Les réceptions de septembre à décembre portent le coût d'août : **tout coût moyen en cuve calculé sur elles est faux**, donc toute marge de cette période l'est. Règle : **jamais une marge fausse**.
- Une période dont les ventes sont servies par un coût **non revalorisé** (réception de la période dont le coût vient du tarif d'août alors que la date de la visite est postérieure à un mois sans tarif propre) n'affiche **pas** de marge : « Marge indisponible : coûts d'achat de la période non encore renseignés », avec la liste des mois concernés.
- Variante PROPOSÉE : afficher la marge **sur les périodes valorisées seulement**, avec sa couverture (« marge sur 12 jours sur 28 valorisés ») et jamais présentée comme marge de la période. Je recommande l'indisponibilité pour les périodes en cours et la variante partielle seulement dans « Détail des marges ». À arbitrer (question 10).
- La comparaison est « Comparaison indisponible » dès que **l'un des deux côtés** (période ou référence) n'est pas valorisé, avec le motif.
- Le test de valorisation est une règle pure : une ligne de réception est valorisée si son coût est un dépassement manuel, ou si son tarif source est daté du mois de la visite ou d'un mois postérieur au 1er du mois précédent la visite (règle exacte à fixer avec #788). Les lignes de dépassement manuel sont toujours valorisées.

## 6. Tests prévus (décrits, non écrits), un mutant chacun

1. Identité des effets : somme des trois effets = variation, par carburant et au total. Mutant : remplacer `(C0 − C1)` par `(C1 − C0)`.
2. Cas de recette complet (11 valeurs). Mutant : arrondir le prix moyen avant de multiplier.
3. Prix de vente à la date : jamais le tarif d'aujourd'hui. Mutant : lire `prix_carburants` courant pour une vente passée.
4. Carburant sans vente traité à part, aucun prix moyen. Mutant : mettre 0 à la place.
5. Litrage non renseigné ne devient pas zéro. Mutant : `null` converti en 0.
6. Quart manquant écarte le jour ; zéro renseigné reste une vente nulle. Mutant : traiter les deux pareil.
7. CMP à la vente : livraison avant, dans, après le quart ; livraison sans coût. Mutant : utiliser le CMP courant pour tout le passé.
8. Total jamais partiel : un carburant incomplet sort du total avec motif. Mutant : sommer les jours disponibles.
9. Périodes : sept cas (section 2.5) et mois de référence plus court. Mutant : horloge de l'appareil au lieu du fuseau de la station.
10. Aucune simulation de baisse ni mot « bénéfice » dans la rubrique. Mutant : réintroduire un libellé interdit.
11. Aide des colonnes au survol, au focus et au toucher. Mutant : retirer `aria-describedby`.
12. Mise en page : aucune barre de défilement horizontale à 320, 390 et 1 280 px ; lignes alignées. Mutant : retirer `table-layout:fixed`.
13. Signe toujours écrit (+ et −) dans les deux tableaux. Mutant : supprimer le « + ».
15. Déduction des prix : sept cas rejoués (1.10). Mutant : ne pas retirer les quarts GNR du calcul.
16. Un quart aberrant n'est jamais corrigé ni retiré des données d'origine. Mutant : écrire le montant ajusté dans l'entrée.
17. Colinéarité détectée, aucun prix rendu. Mutant : seuil à zéro.
18. L'écran « à confirmer » n'écrit rien avant la confirmation. Mutant : écrire à l'affichage.
19. Coûts non revalorisés : marge indisponible, jamais un chiffre. Mutant : calculer avec le coût d'août.
14. Brief et Rapport inchangés (`resumerEffetPrixCarburants`). Mutant : brancher la nouvelle fonction dans le Brief.

## 7. Maquette

`docs/conception/maquettes/marge-stock-carburant-2026-12-30.html` : 320, 390 et 1 280 px, Jour et Nuit, valeurs fictives du cas de recette, chiffres issus de la fonction de référence. Jetons lus dans Pilotage (`:root`, Jour, `.periode-btn`, `.accordion-*`, pastille de pompe `.carb-icon-circle`) ; règles propres marquées « proposé » dans le générateur ; aucune couleur en dur dans la rubrique (verts, rouge de texte, ambre, cyan, couleurs d'identité des carburants viennent de `--green`, `--red-texte`, `--amber`, `--cyan`, `--carb-id-go|sp95|gnr`). Mesures Playwright : pas de débordement horizontal, six cadres.

### 2.6 Points où la maquette cible touche un jeton ou une règle (à arbitrer, rien tranché en silence)

1. **GNR « saumon »** : le jeton `--carb-id-gnr` vaut `#F0575A` en Nuit, **identique au rouge d'alerte** (`--red`, `--red-texte`). En Nuit, la pastille GNR et les effets négatifs ont la même couleur ; REV-B avait posé que les couleurs d'identité des carburants « ne sont jamais des alertes » (commentaire l.87). La couleur seule ne porte pas le sens ici (signe écrit, nom du carburant écrit), donc l'ambiguïté est tolérable, mais le gérant le sait-il ? PROPOSÉ : garder, ou rapprocher le négatif de `--red-texte` en Jour (où les deux diffèrent déjà : `#E0414B` contre `#B42318`).
2. **Plex Sans pour les chiffres** : la page met ses chiffres en `--mono` (IBM Plex Mono) (`.carb-pct2`, `.stock-table td`). La consigne demande Plex Sans en chiffres tabulaires ; la maquette l'applique dans la rubrique. À arbitrer : l'écart avec le reste de la page.
3. **Libellé « Année civile »** : à garder tel quel ; « Année » existe déjà dans la barre de la page avec un autre sens (glissante ou civile ? NON VÉRIFIÉ).
4. **Écarts entre l'IMAGE du gérant et la description de Guardian (8203452866), reproduits d'après l'image** :
   - les cartes sont **sans fond** (contour seul), le pied « Tarifs et coût moyen du stock » n'est **pas une carte** : un filet au-dessus puis une ligne de texte atténué ; la description disait « ligne repliée » ;
   - le chevron de l'en-tête pointe **vers le bas** sur l'image (rubrique ouverte) ; mon premier jet le pointait vers le haut ;
   - les boutons de période ont des **angles arrondis de 10 px environ**, pas la pastille de 20 px de `.periode-btn` : appliqué dans la rubrique seulement ; les libellés sont en police de texte, la page met `.periode-btn` en Plex Mono (écart de plus, même arbitrage que les chiffres) ;
   - l'icône de l'en-tête est un **pistolet de pompe incliné** ; le dépôt ne contient que la silhouette de pompe `--icone-pompe` (utilisée par les jauges) : la maquette met celle-ci ; l'image du pistolet n'est pas un fichier du dépôt, à fournir au codage ;
   - la couleur GNR et celle des effets négatifs sont un **saumon clair** sur l'image, plus clair que `#F0575A` : la maquette garde les jetons (`--carb-id-gnr`, `--red-texte`), conformément à la consigne « aucune couleur en dur » ;
   - l'image ne montre **aucun pictogramme d'aide** sur Vente, Achat, Volume ; la consigne demande une explication au toucher, au clavier et au survol : la maquette ajoute un petit « i » discret pour que le toucher ait une cible visible. À arbitrer ;
   - sur l'image, les filets du tableau commencent **après la pastille** ; la maquette les trace sur toute la largeur (écart mineur, non reproduit) ;
   - le texte « −240 € par rapport à 14 ct/L » est jaune-ambre : jeton `--amber`.

## 8. Droits, risque et retour arrière

- Lecture seule, aucune écriture : la rubrique lit `audits_caisse`, `carburant_tarifs_achat`, réceptions. Droit de lire `audits_caisse` : manager et gérant du site (migration `20260914210000` l.160-175), c'est le public de la page. NON PROUVÉ pour un employé.
- Risque principal : afficher une marge fausse (prix de vente passé inconnu, coûts d'achat non revalorisés) et la prendre pour une mesure. Garde : aucune marge sans tarif de vente à la date ; marge indisponible tant que les coûts ne sont pas valorisés ; la base des prix (sans taxe) est dite dans l'aide.
- Retour arrière : la rubrique est un bloc ajouté ; retirer le bloc et son moteur ne touche ni Brief ni Rapport ni la commande.

## 9. Questions pour le gérant (avec recommandation)

1. Les prix de vente et les coûts d'achat saisis sont-ils HT ou TTC ? **RÉPONDUE par le gérant : « pas de taxe sur le carburant »** (Guardian, 8205378910). Même base, aucune taxe à retrancher, marge = vente moins coût, sans conversion ; plus bloquante. L'ancien indice sur le tarif d'août est levé.
2. Faut-il attendre #788 et la reprise d'août à décembre avant d'ouvrir la rubrique ? **Recommandation : oui pour toute période avant la première date du nouvel historique ; ouvrir avant avec « historique depuis le … ».**
3. Livraison dans un quart : prendre le CMP d'avant ou celui d'après ? **Recommandation : d'avant, avec « estimée ».**
4. Livraison sans coût : l'écarter de la marge ou estimer ? **Recommandation : CMP d'avant, comptée et signalée.**
5. Cinq boutons propres à la rubrique, sans toucher la barre existante ? **Recommandation : oui.**
6. Arrondi : somme des lignes arrondies ou total exact arrondi, avec l'écart nommé ? **Recommandation : lignes arrondies, écart nommé.**
7. La « simulation de baisse uniforme » : de quelle page parlez-vous ? Elle n'existe pas dans le code.
8. GNR : accepter la même teinte que le rouge d'alerte en Nuit ? **Recommandation : oui, signe et nom portent le sens.**
9. **GNR à zéro sur presque tous les quarts** : le GNR est-il vendu à la piste et non saisi dans Verify, ou se vend-il très peu ? **Recommandation : si vendu, le saisir ; en attendant, « ventes non confirmées ».**
10. Coûts de septembre à décembre manquants : marge **indisponible** ou **partielle avec sa couverture** ? **Recommandation : indisponible pour la période en cours, partielle dans « Détail des marges ».**
11. Prix de vente retrouvés des quarts : le gérant accepte-t-il de les **confirmer** mois par mois (écran « à confirmer ») plutôt que de ressaisir ? **Recommandation : oui ; les mois à prix changé se traitent en deux périodes.**
12. Le gérant fournit-il le tableau de reprise des prix d'achat (#788, section 6.1) ? C'est la seule vraie lacune.

## 10. Ce que je n'ai pas prouvé

- Aucune base lue, aucune Production lue : toutes les données sont fictives ; DÉCLARÉ : une ligne de tarif par carburant, d'août.
- HT ou TTC : tranché par le gérant (pas de taxe) ; non vérifiable dans le dépôt, qui n'en dit rien.
- L'ordre des livraisons de nuit contre la date du quart.
- Le rendu réel dans la page (la maquette est mesurée avec le CSS de Pilotage lu, hors de la page) et sur un vrai appareil.
- La performance d'une lecture douze mois de `audits_caisse` (limite de 1 000 lignes à vérifier : douze mois à deux quarts font environ 730 lignes, un site de plus de deux quarts dépasserait).
- Les consommateurs hors dépôt (aucun connu).
