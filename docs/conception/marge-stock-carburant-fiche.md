# MARGE-STOCK-CARBURANT : marge sur les ventes et évolution par carburant

Fiche de conception, **sans code de production, sans migration, sans lecture de base**. Commandes : Guardian 8203237299 (périmètre) et 8203452866 (maquette cible du gérant). Branche `claude/marge-stock-carburant-fiche`, base `origin/production` `427e9340`. Aucun nom de personne, aucune donnée réelle : « Station A (fictive) », valeurs inventées (cas de recette de Guardian).

Compétence `nexus-design-experience` : **non disponible** dans cette session. Le référentiel `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` v1.3 a été lu, il n'est pas modifié. Les jetons de la maquette sont lus dans `NEXUS-Carburants-Pilotage-v1.html` par le générateur.

Légende : **VÉRIFIÉ** = lu dans le dépôt (fichier et ligne). **DÉCLARÉ** = dit par Guardian ou le gérant, non vérifiable sans lire la base. **PROPOSÉ** = ma recommandation. **ESTIMÉ** = valeur qui ne peut pas être reconstituée exactement avec les données d'aujourd'hui.

Livrables : cette fiche, l'image de référence du gérant `docs/conception/maquettes/marge-stock-carburant-cible-gerant-2026-12-29.png` (reprise de la branche de Guardian, commit `fd9fc4c4`, lue ; aucun nom réel visible, données fictives), `docs/conception/maquettes/marge-stock-carburant-2026-12-30.html` (maquette, 320, 390 et 1 280 px, Jour et Nuit), `marge-stock-carburant-generer.js` (générateur) et `marge-stock-carburant-calculs.js` (fonctions de **référence**, pas du code livré, avec le rejeu du cas de recette : `node docs/conception/maquettes/marge-stock-carburant-calculs.js`).

## 0. En bref

0. **Constat de Guardian en Production** (section 1.9) : deux quarts par jour depuis mi-juillet, quelques quarts manquants, GNR presque toujours à 0 saisi (vente nulle normale, il se vend très peu), prix de vente du passé retrouvables par une fonction pure (1.10, à confirmer par le gérant avant écriture), **coûts d'achat figés au tarif d'août : la seule vraie lacune**.

1. **La marge se calcule déjà presque entièrement avec des données qui existent** : litres par quart (`audits_caisse`), coût moyen en cuve (`calculerCmpProgressif`, coûts figés sur les réceptions), prix de vente. Ce qui manque est **l'historique du prix de vente** (une seule valeur, `station_config.prix_carburants`, écrasée chaque mois) : tant que la fiche PRIX-DU-MOIS-HISTORISES (#788) n'est pas livrée, **on ne peut pas calculer une marge juste sur le passé**. Appliquer le tarif d'aujourd'hui à des ventes passées est interdit.
2. **Règle verrouillée avec le gérant (questions 3, 4 et 10) : un coût estimé n'apparaît jamais comme une marge confirmée** (section 3.1). Toute marge, tout ct/L, tout écart à 14 ct/L et tout effet qui repose sur un coût estimé (livraison dans le quart, livraison sans coût, coût d'août non revalorisé, stock initial sans coût propre) ou sur un prix de vente retrouvé non confirmé porte **toujours** la mention « estimée » (ou « estimé ») à côté du chiffre. La rubrique **ouvre sans attendre la reprise des prix** (question 2).
3. **Une seule fonction pure** (version de référence dans le générateur) calcule marge, ct/L, écart à 14 ct/L et les trois effets Vente, Achat, Volume. La somme des effets retrouve la variation **exactement** (arithmétique en fractions, preuve par égalité, pas par tolérance). Cas de recette rejoué : novembre 21 760 €, décembre 22 160 €, 160 000 L, 13,85 ct/L, −240 € contre 14 ct/L, +400 €, effets conformes.
4. **Sans objet** : la « simulation de baisse uniforme du prix » ne figurait que dans la première maquette du gérant (réponse du gérant à la question 7, Guardian 8205616003). Rien à supprimer dans le code ; le point est retiré de la fiche (la section 1.7 est conservée « sans objet » pour ne casser aucun renvoi).
5. **Deux points de la maquette cible demandent un arbitrage**, dits sans trancher en silence (section 2.6) : la couleur GNR est celle du rouge d'alerte en Nuit, et les chiffres de la page sont en Plex Mono alors que la consigne demande Plex Sans.

## 1. Audit du code (lecture seule)

### 1.1 Litres vendus par quart, et ce que « absent » veut dire

- Source : `audits_caisse.litrage_gazole`, `litrage_sp95`, `litrage_gnr`, une ligne par date et par quart. VÉRIFIÉ : écriture par Verify `NEXUS-Verify-v1.html` l.3560-3562 : les trois colonnes valent `null` quand aucun litrage n'a été saisi (`ventePisteResultat.litrageSaisi` faux, par exemple audit historique sans détail ou vente saisie au seul montant du pupitre), sinon la valeur saisie. `lireLitragesVente` (l.2662-2668) transforme un champ vide en 0 : **un carburant non vendu mais saisi dans un quart où un autre carburant l'est s'enregistre à 0, pas à null**.
- La distinction que la rubrique doit faire existe déjà dans le moteur, **VÉRIFIÉ** `nexus-carburants-p0-fixes.js` l.56-103 (`quartsAttendusDepuisHoraires`, `qualifierJourVentes`) :
  - **zéro vente** : litrage renseigné à 0, compté comme vente nulle ;
  - **quart manquant** : un quart attendu (horaires de la station, repli quart 1 et 2) n'a pas exactement une ligne, `quartsManquants` ;
  - **litrage non renseigné** : le quart existe mais la colonne est `null`, `litrageAbsent` ;
  - **zéro saisi** : le quart existe, la colonne vaut 0 : **vente nulle normale**, comptée comme telle, jamais un défaut de qualité (réponse du gérant, question 9) ;
  - **suspicion de duplication** : quarts à litres identiques, journée écartée.
  Un carburant dont un jour est incomplet n'a **pas de total** pour ce jour (`ventes[cle] = null`) : jamais un 0.
- `chargerVentesPeriode` (`nexus-carburant-donnees.js` l.58-68) et `sommerVentesPeriode` (`nexus-carburant-moteur.js` l.89-100) conservent déjà `null` différent de 0 et comptent `nbQuartsTotal` et `nbQuartsAvecLitrage`. Limite : lecture groupée de 1 000 lignes (`preparerLitragesPartages` l.44), repli au-delà.
- PROPOSÉ : la rubrique réutilise **cette qualification** (jamais une copie). Le rejeu de `marge-stock-carburant-calculs.js` la charge telle quelle et prouve les trois motifs distincts.

### 1.2 Prix de vente avec dates d'effet

- VÉRIFIÉ : `station_config.prix_carburants` est **un seul objet** `{ mois, sp, go, gnr, maj_par, maj_le }`, écrasé à chaque saisie (`NEXUS-App-v1.html` l.4510 d'après la fiche #788). Aucun historique, aucune date d'effet.
- VÉRIFIÉ : `carburant_tarifs_achat` (migration `20260818005346`) est versionnée, `date_effet`, `prix_achat_par_litre` NOT NULL, `prix_vente_par_litre` **nullable**, jamais lue par la marge aujourd'hui (le prix de vente de cette table ne sert qu'au Verify d'avant #787).
- Lien #788 (ouverte, non fusionnée, branche `claude/prix-du-mois-historises-fiche`) : propose qu'une saisie du mois ajoute **trois lignes datées** dans `carburant_tarifs_achat`, vente et achat. **L'historique du prix de vente n'existera que depuis cette livraison.** DÉCLARÉ (Guardian) : une ligne par carburant, d'août.
- **Règle ferme** : le prix de vente d'un litre est celui **en vigueur à la date de sa vente** (tarif actif à la date, règle `resoudreTarifActifParmi` `nexus-carburant-moteur.js` l.1496). **Jamais le tarif d'aujourd'hui.** Sans tarif de vente en vigueur à cette date, le jour est **non calculable** (comparaison impossible), jamais complété.
- Conséquence : **la rubrique ouvre sans attendre #788 ni la reprise des prix** (réponse du gérant à la question 2). Pour le passé : prix de vente retrouvés des quarts et confirmés par le gérant (1.10) ; coûts d'achat au tarif d'août tant qu'ils ne sont pas revalorisés, donc **marges estimées** (3.1). Sans tarif de vente à la date, ni prix retrouvé, le jour reste non calculable.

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
- **Ce que la réponse change dans le reste de la fiche (vérifié)** : rien dans les calculs. Le cas de recette, les effets Vente, Achat, Volume, les périodes et les 19 épreuves décrites ne contenaient aucune conversion HT ou TTC. `deduirePrixDuMois` retrouve le prix à partir du montant de la piste et des litres : c'est le prix de vente tel que saisi, donc sur la même base que le coût, sans taxe. Les seuls endroits qui en dépendaient étaient la condition « sans réponse, pas de rubrique » (retirée), le risque de la section 8 (reformulé) et la ligne de la section 5 (mise à jour). Les réponses du gérant aux autres questions sont consignées en section 9 ; la seule question encore ouverte est la 12 (source du coût retenue par ligne).
- Remises fournisseur, ristournes de fin d'année : non modélisées. La marge est « avant remises ». À écrire dans l'aide.

### 1.6 Économie du stock aujourd'hui, ce qui est réutilisé, ce qui change

Constat déjà livré au coordinateur (8202215898) : accordéon `economie` (`NEXUS-Carburants-Pilotage-v1.html` l.1048-1060), `chargerEtRendreEconomie` l.5378-5395, `renderEconomie` l.5403-5460, panneau `renderTarifsPanel` l.5466+. Il montre tarifs actifs, CMP, dernier coût, valeur du stock, « marge réelle contre référence » et le libellé d'effet prix du stock hérité (`calculerEffetPrixStockHerite` l.1382, `libelleEffetPrixStockHerite` l.1394). Il **ne calcule pas la marge réalisée sur les ventes** (il compare le CMP au tarif en vigueur, pour le stock en cuve).
- Consommateurs de ce calcul : `NEXUS-Rapport-v1.html` l.370-390 et `nexus-brief-donnees.js` l.202-215 (`resumerEffetPrixCarburants`), tests `test_carburant_brief_rapport_economie.js`, `test_brief_perf_b0_chaine_carburant.js`, et `test_carburants_refonte_visuelle_20261108.js` l.27 (exige `data-accordion="economie"`). **Brief et Rapport ne changent pas** dans ce lot.

### 1.7 « Simulation de baisse uniforme du prix » : sans objet

**Sans objet (réponse du gérant, Guardian 8205616003) : la simulation ne figurait que dans la première maquette du gérant ; rien à supprimer dans le code.** Pour mémoire, la recherche faite dans le dépôt (« uniforme », « baisse », « simul », « si le prix » dans Pilotage, moteur, données, Brief, Rapport) n'avait rien trouvé ; la seule « simulation » de la page est « Simuler une commande » (l.881-895 et l.3624+), qui concerne la commande et n'est pas touchée. La rubrique n'introduit aucune simulation.

### 1.8 Périodes et fuseau

- Barre existante : `TYPES` l.1157-1163 (Semaine, Mois, Trimestre, Année, Dates libres), `renderBarrePeriodes` l.4568+, `periodeBar` l.938. Elle pilote les autres analyses de la page.
- Jour de la station : `FUSEAU_STATION` l.1129, `NexusPeriodes.dateDuJourStation(instant, fuseau)` (`nexus-periodes.js` l.142). **`todayISO()` de Pilotage (l.1311) lit l'horloge de l'appareil** : la rubrique ne l'utilise pas (décision de Guardian sur #788 : mois dans le fuseau de la station).
- Aucun 3, 6, 12 mois ni année civile dans la barre actuelle.

### 1.9 VÉRIFIÉ PAR GUARDIAN EN PRODUCTION (lecture sur GO du gérant, site du gérant seulement, structure sans chiffre)

Distinct de mes constats « VÉRIFIÉ » du code ci-dessus : je n'ai rien lu en base ; ceci est le constat de Guardian (8203590673), repris tel quel.

- **Litrages par quart** : présents chaque jour depuis mi-juillet, **deux quarts par jour**. Quelques quarts manquants (un en septembre, un en décembre) et un quart sans litrages en novembre : ils tombent dans les motifs « quart manquant » et « litrage non renseigné » de 1.1, le carburant concerné sort du total du jour (jamais un zéro).
- **GNR à zéro sur presque tous les quarts.** Réponse du gérant (question 9, Guardian 8205748186) : **le GNR se vend très peu**. **Un quart avec 0 saisi est une vente nulle normale** : il n'est **jamais** classé « non confirmé » du seul fait qu'il est à zéro. (Le champ vide de Verify devient 0, `lireLitragesVente` `NEXUS-Verify-v1.html` l.2662-2668 : un 0 saisi et un champ laissé vide ne se distinguent donc pas à l'écriture ; le gérant tranche que ce 0 est une vente nulle.) **Trois cas distincts** : **0 saisi** (vente nulle, le quart compte), **litrage absent** (`null`, le quart existe, la valeur est inconnue), **quart manquant** (la ligne n'existe pas). Détail en 1.1 et 1.10.
- **Prix de vente du passé retrouvables sans double saisie** (section 1.10). **Les prix de détail de référence correspondent exactement aux prix de vente retrouvés à partir des quarts** (constat de Guardian en Production, sans chiffre) : cela **confirme** `deduirePrixDuMois`.
- **Réceptions** (constat de Guardian en Production, sans chiffre) : toutes les lignes de réception d'août à décembre, décembre compris, portent `cout_saisi_par = 'Tarif actif (auto)'` et le seul tarif d'août ; aucun dépassement manuel. **Aucune réception de GNR depuis août** : le coût moyen du GNR n'a pas bougé depuis. La revalorisation reste un lot séparé, sur GO du gérant, après rapprochement avec les factures ; rien n'est corrigé en base.
- **Coûts d'achat** : toujours **un seul tarif par carburant (août)**, figé sur toutes les réceptions. **C'est la seule vraie lacune** (section 5).

### 1.10 Retrouver les prix de vente du passé : fonction pure `deduirePrixDuMois`

Principe (Guardian) : dans un mois sans changement de prix, **montant piste = litres GO × prix GO + litres SP95 × prix SP95**, sans terme constant. Une régression par moindres carrés sur les quarts du mois retrouve les deux prix ; elle redonne le prix enregistré de décembre (méthode validée par Guardian en Production, DÉCLARÉ pour moi).

Fonction de référence `deduirePrixDuMois(quarts)` dans `marge-stock-carburant-calculs.js` (pure : ni lecture, ni écriture, ni horloge ; **elle propose, elle n'écrit jamais**).
- Entrées : les quarts du mois `{ date, quart, go_l, sp95_l, gnr_l, montant }` (`null` = non renseigné).
- Sorties : `prix` par carburant (millièmes d'euro), `qualite` (quarts utilisés, écartés, écart maximal et écart-type en euros), `ecartes` (chaque quart avec son **motif**), `prixProbablementChange`, `exploitable`, `motif`.
- Quarts écartés **de cette déduction seulement** (jamais de la marge, 3.1), avec motif : `vend_du_gnr` (un 3e prix inconnu), `donnee_non_renseignee`, `aucune_vente`, `ecart_aberrant` (résidu supérieur à 10 centimes ; retrait un par un du pire, tant qu'il reste 2 quarts). **Un quart aberrant est signalé pour vérification dans Verify, jamais corrigé ni modifié** (rejeu : la donnée d'entrée est intacte).
- **Colinéarité** (les deux carburants toujours vendus dans la même proportion, ou un seul carburant vendu) : détectée par `1 − cos²` entre les colonnes de litres GO et SP95, c'est-à-dire `det ÷ (Σgo² × Σsp²)` ; sous 0,001 la déduction est déclarée **impossible**, motif `colinearite`. Le contrôle est refait après chaque retrait.
- **Moins de 2 quarts utilisables** : impossible, motif `moins_de_2_quarts_utilisables`, aucun prix.
- **Prix changé en cours de mois** : ajustement robuste refait séparément sur la première et la seconde moitié chronologique (le tri des aberrants est fait dans chaque moitié, une faute de frappe ne passe donc pas pour un changement) ; plus d'un demi-centime d'écart par litre entre les deux moitiés lève `prixProbablementChange`, la fonction rend alors les deux prix par moitié et **aucun prix du mois** ; non exploitable. Un mois à prix changé se traite par période (deux périodes), jamais en un bloc.
- `exploitable` n'est vrai que si : pas de changement de prix, écart maximal des quarts retenus d'au plus 10 centimes, au plus 25 % de quarts aberrants.
- **Bornes** : ne s'applique pas à un quart qui vend du GNR (litrage GNR strictement positif : écarté **de la déduction seulement**, motif `vend_du_gnr` ; ses litres comptent dans la marge), ni à un mois à prix changé. **Ce que devient un quart à GNR = 0 saisi dans la régression** : il est **utilisé**, et le terme GNR vaut exactement zéro, donc l'équation `montant = litres GO × prix GO + litres SP95 × prix SP95` est vraie pour lui : il compte comme n'importe quel quart sain, il n'est ni exclu comme manquant, ni marqué « non confirmé ». Un quart dont le litrage GNR est **absent** (`null`) est **écarté** (on ne sait pas si du GNR a été vendu), motif `gnr_non_renseigne`, distinct de `donnee_non_renseignee` (GO, SP95 ou montant absent). Un quart **manquant** n'est pas dans l'entrée : ni utilisé ni écarté par cette fonction, il est compté par la qualification du jour. Le GNR n'a pas de prix retrouvé par cette méthode : son prix se saisit.
- Cas rejoués (données fictives, `node marge-stock-carburant-calculs.js`) : mois propre (prix exacts, aucun écart), quart GNR, prix changé au 15, quart aberrant (+300 €), un seul quart, tous quarts GNR, colinéarité (SP95 = 1,25 × GO), un seul carburant vendu, donnée non renseignée, **GNR à 0 saisi partout (56 quarts utilisés, aucun écart)**, **GNR absent sur un quart (écarté, `gnr_non_renseigne`, 55 utilisés)**, **quart manquant (55 utilisés, même prix)**. Tous OK.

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
- Simulation de baisse uniforme : **sans objet** (1.7).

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
- **Arrondi (réponse du gérant, question 6, qui ÉCARTE ma recommandation d'une somme des lignes arrondies)** : le total se calcule à **pleine précision** et ne s'arrondit qu'**une seule fois, à l'affichage**. Chaque nombre affiché est arrondi une fois (euro entier, demi vers l'extérieur de zéro) ; le total affiché est l'arrondi du total **exact**, jamais la somme des lignes arrondies. Si la somme des lignes affichées diffère du total affiché, l'écart est écrit **dans le détail** (« Détail des marges », « Expliquer l'écart »), libellé PROPOSÉ : « Écart d'arrondi : +1 € (chaque montant est arrondi une seule fois à l'affichage ; le total est calculé sans arrondi) » (signe écrit, rien d'écrit quand l'écart est nul). Rejeu : trois marges de 10,40 € : lignes 10 + 10 + 10 = 30, total affiché 31 (arrondi de 31,20), écart +1 € ; recette : aucun écart.

### 3.1 RÈGLE VERROUILLÉE : un coût estimé n'apparaît jamais comme une marge confirmée

Réponses du gérant (questions 2, 3, 4 et 10, Guardian 8205616003). Règle exacte, en six articles ; l'état est porté **par la donnée** (par intervalle de vente) puis remonte à chaque chiffre affiché ; il ne change jamais une valeur.

1. **Un état par chiffre** : marge d'un carburant, total des marges, ct/L, écart à 14 ct/L, variation, effet Vente, effet Achat, effet Volume : chacun est « confirmé » ou « estimé ».
2. **Propagation** : un agrégat est **estimé dès que la moindre vente qui y entre repose sur un cas d'estimation** (liste fermée plus bas). Sinon il est confirmé. Un carburant confirmé le reste même si un autre est estimé ; seul le total, le ct/L et l'écart à 14 ct/L de la carte gauche suivent la moindre part estimée.
3. **Effets** : le Vente = V1 × (P1 − P0) est estimé si un prix de vente (période ou référence) l'est (prix retrouvé non confirmé) ; l'Achat = V1 × (C0 − C1) est estimé si un coût (période ou référence) l'est ; le Volume = (V1 − V0) × (P0 − C0) est estimé si le prix ou le coût de la **référence** l'est. La variation est estimée dès que la période **ou** la référence l'est.
4. **Affichage** : la mention est écrite **à côté du chiffre**, dans les cartes **et** dans les tableaux, jamais seulement dans « Détail des marges » ou « Expliquer l'écart ». Elle est écrite en toutes lettres (le contour ambre n'est que décoratif : la couleur ne porte pas le sens). Libellés exacts : **« estimée »** après une marge, un total de marge ou un ct/L ; **« estimé »** après un effet, une variation ou un écart à 14 ct/L.
5. **Total** : un total contenant la moindre part estimée est **marqué « estimée »**, jamais présenté comme confirmé, et la carte écrit sa **couverture** : « Part confirmée : 150 000 L sur 160 000 L (93,8 %) ». Un total ne contient jamais une marge estimée « en silence ». (Variante écartée : un total qui exclurait la part estimée ; recommandée : le total complet marqué estimée avec sa part confirmée, parce qu'un total amputé ressemblerait à une marge de station. À confirmer par le gérant, sans bloquer.)
6. **Aide** (texte court, sous l'infobulle « estimée ») : « Estimée : une partie du coût d'achat n'est pas encore connue avec certitude (livraison pendant le quart, livraison sans coût ou coût non revalorisé). »

**Les six cas d'estimation de la fiche** (liste fermée ; tout le reste est confirmé), reproduits dans `CAS_ESTIMATION` de `marge-stock-carburant-calculs.js` :

| Cas | Porte sur | État |
|---|---|---|
| `livraison_dans_le_quart` : livraison reçue pendant le même quart que la vente (ordre inconnu, 1.4) | coût | **estimé** (question 3) |
| `livraison_sans_cout` : livraison sans coût, le coût moyen d'avant est repris (1.3) | coût | **estimé** (question 4) |
| `cout_non_revalorise` : coût d'août repris pour un mois sans tarif propre (5.1) | coût | **estimé** (question 10) |
| `stock_initial_sans_cout` : stock d'avant la première livraison coûtée, au coût de cette livraison (1.3) | coût | **estimé** |
| `cout_repli_reference_fournisseur` : coût de repli = prix de RÉFÉRENCE (plafond) du fournisseur, faute de prix facturé (5.2) | coût | **estimé** |
| `prix_retrouve_non_confirme` : prix de vente retrouvé des quarts, pas encore confirmé par le gérant (1.10) | prix de vente | **estimé** ; devient confirmé à la confirmation |

Sont **confirmés** : une vente dont le coût moyen vient de livraisons coûtées au tarif du mois, livrées dans un quart antérieur ; un prix de vente issu du tarif actif à la date ou d'un prix retrouvé et confirmé par le gérant. Ne sont **pas** des cas d'estimation mais des **exclusions** écrites en couverture : un quart manquant, un litrage non renseigné, un quart aberrant **pour la seule déduction des prix** (1.1, 1.10). **Un quart qui vend du GNR n'est JAMAIS exclu de la marge** : ses litres de GO, de SP95 et de GNR comptent, chacun à son prix de vente et à son coût moyen ; il n'est écarté que de `deduirePrixDuMois`, parce que l'équation à deux prix ne tient plus pour lui. Un GNR à 0 saisi n'est pas une exclusion : c'est une vente nulle normale (question 9).

Rejeu (`node docs/conception/maquettes/marge-stock-carburant-calculs.js`) : recette entièrement confirmée (aucun état estimé, couverture 100 %) ; pour chacun des six cas, 10 000 des 70 000 L de GO de décembre portent le cas : valeurs **inchangées**, total, ct/L, écart à 14 ct/L et variation estimés, GO estimé, SP95 et GNR confirmés, effets du GO conformes à l'article 3, couverture 93,75 % ; le même cas côté référence rend la variation estimée mais pas le total de la période. Maquette : exemple avec une part estimée à 320, 390 et 1 280 px, Jour et Nuit.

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

Réponses du gérant : la rubrique **ouvre sans attendre la reprise des prix** (question 2) ; la marge d'une période dont les coûts ne sont pas revalorisés **s'affiche, estimée** (question 10, règle de la section 3.1), jamais confirmée. Les réceptions de septembre à décembre portent le coût d'août : le coût moyen en cuve calculé sur elles est **un coût estimé**, d'une exactitude inconnue (le coût réel du mois peut être plus haut ou plus bas : la mention « estimée » ne borne pas l'erreur, elle dit seulement que le chiffre n'est pas confirmé).
- Chaque vente servie par un coût non revalorisé est un intervalle « estimé » (cas `cout_non_revalorise`). La marge de la période porte « estimée », avec la part confirmée en litres (« Part confirmée : 150 000 L sur 160 000 L, 93,8 % »). Quand toute la période est non revalorisée, la part confirmée est 0 % et c'est écrit.
- La comparaison avec la référence est estimée dès que **l'un des deux côtés** contient une part estimée (3.1).
- La rubrique reste **indisponible** (« Marge indisponible », avec motif) seulement quand il n'existe **aucun** coût du tout (aucune livraison coûtée connue) ou aucun prix de vente pour la date (ni tarif, ni prix retrouvé). Estimer ne signifie jamais inventer un coût.
- Le test « coût non revalorisé » est une règle pure : une ligne de réception est revalorisée si son coût est un dépassement manuel, ou si son tarif source est daté du mois de la visite ; sinon, son coût est celui d'un mois antérieur (règle exacte à fixer avec #788, lot D). La revalorisation (lot D de #788) reste un lot séparé : **la rubrique n'en dépend pas** ; elle fera simplement passer les marges d'« estimées » à « confirmées » au fil des mois valorisés.

### 5.2 Prix de RÉFÉRENCE du fournisseur et prix FACTURÉ : deux notions, une seule retenue pour la marge

Constat de Guardian (8205748186) : le gérant a fourni les **tarifs de référence du fournisseur** de septembre à décembre. Ce sont des **prix maximaux**, pas les montants facturés ; ils seront rapprochés des factures avant d'être retenus. **Aucun chiffre n'est écrit ici ni dans la maquette.**

Règles (PROPOSÉES pour la fiche, reprises du gérant et de Guardian) :
1. **Un nouveau tarif d'achat ne s'applique jamais aux litres déjà en cuve** : le CMP absorbe chaque livraison à son propre coût (`calculerCmpApresLivraison`, `nexus-carburant-moteur.js` l.1331-1337). Une revalorisation ne donne à une livraison que le tarif de **sa** date, jamais un tarif postérieur.
2. **Aucun tarif n'est reconduit par défaut d'un mois sur l'autre.** Constat : le trigger `carburant_resoudre_prix_achat_snapshot` reprend aujourd'hui, par construction, le dernier tarif en vigueur (`date_effet <= date`), donc **il reconduit le tarif d'août** ; c'est exactement le cas `cout_non_revalorise`. La rubrique ne traite donc **jamais** un tarif reconduit comme confirmé. Changer le trigger est hors de ce lot (code et migration, à décider ailleurs).
3. **Où se range chacun** (sans modifier la fiche #788, lue sur sa branche : la table `carburant_tarifs_achat` a déjà `source_type` avec les valeurs `facture_fournisseur`, `bareme`, `saisie_manager`, `autre`, et la table de reprise de #788 section 6.1 a une colonne « Source » et une colonne « Référence ») :
   - **prix de référence du fournisseur** : une ligne de `carburant_tarifs_achat`, `source_type = 'bareme'`, `source_reference` = désignation du barème ;
   - **prix facturé** : le **coût de la ligne de réception** concernée (`cout_achat_par_litre`) saisi ou revalorisé avec sa pièce, ou une ligne de `carburant_tarifs_achat` en `facture_fournisseur` avec le numéro de facture en `source_reference` ; un coût saisi à la main sur la ligne (dépassement `prix_achat_override`) est un prix choisi, jamais revalorisé automatiquement (#788, 5).
4. **Lequel le calcul de marge retient (recommandation de Guardian, reprise)** : le **prix facturé** ; le **prix de référence en repli**, marqué « estimé » (cas `cout_repli_reference_fournisseur`, règle 3.1). PROPOSÉ : la source de chaque coût de ligne se lit par `prix_achat_source_id` vers `carburant_tarifs_achat.source_type` : `facture_fournisseur` ou coût saisi à la main → **confirmé** ; `bareme` → **estimé** (repli) ; `saisie_manager`, `autre`, tarif automatique non revalorisé → **estimé**. À confirmer avec le gérant (question 12).
5. Si la référence est bien un **plafond**, un coût de repli est au plus égal au coût facturé, donc la marge estimée est **au plus** égale à la marge réelle à ce titre (elle est prudente). C'est à vérifier au rapprochement, **non prouvé** ; la mention « estimée » s'affiche dans tous les cas.
6. Formulation PROPOSÉE pour l'aide du détail : « Coût estimé : prix de référence du fournisseur, faute de prix facturé enregistré. »
7. **Un seul fournisseur, prix indexés (réponse du gérant à la question 9 de #788, Guardian 8205997089)** : un seul fournisseur de carburant, donc **un prix par carburant et par date d'effet suffit** : `carburant_tarifs_achat` n'a besoin d'aucune colonne fournisseur ni d'aucune clé de plus. Les prix sont **indexés** : le prix d'achat suit le tarif de référence mensuel du fournisseur, qui prend effet à minuit à sa date. Conséquence pour la marge : le prix d'achat varie **par paliers datés**, sans changement en cours de mois hors nouveau tarif, ce qui confirme le raisonnement de la marge (un coût de livraison appartient à la date de sa livraison, 5.2 règles 1 et 2). **Rapprochement avec les factures avant de retenir un prix comme effectif** : le courrier du fournisseur donne des prix maximaux (5.2 règle 4).
8. La revalorisation (lot D de #788) reste **séparée, sur GO du gérant, après rapprochement avec les factures** ; la rubrique n'en dépend pas (question 2).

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
10. Aucun mot « bénéfice » dans la rubrique. Mutant : réintroduire un libellé interdit.
11. Aide des colonnes au survol, au focus et au toucher. Mutant : retirer `aria-describedby`.
12. Mise en page : aucune barre de défilement horizontale à 320, 390 et 1 280 px ; lignes alignées. Mutant : retirer `table-layout:fixed`.
13. Signe toujours écrit (+ et −) dans les deux tableaux. Mutant : supprimer le « + ».
15. Déduction des prix : sept cas rejoués (1.10). Mutant : ne pas retirer les quarts GNR du calcul.
16. Un quart aberrant n'est jamais corrigé ni retiré des données d'origine. Mutant : écrire le montant ajusté dans l'entrée.
17. Colinéarité détectée, aucun prix rendu. Mutant : seuil à zéro.
18. L'écran « à confirmer » n'écrit rien avant la confirmation. Mutant : écrire à l'affichage.
19. Coûts non revalorisés : marge **estimée** avec la part confirmée écrite ; indisponible seulement sans aucun coût. Mutant : afficher la marge sans « estimée ».
20. Cas `livraison_dans_le_quart` : le chiffre porte « estimée » (carte et tableau). Mutant : retirer la mention.
21. Cas `livraison_sans_cout`. Mutant : traiter la livraison sans coût comme confirmée.
22. Cas `cout_non_revalorise`. Mutant : ne pas marquer le coût du tarif d'août repris.
23. Cas `stock_initial_sans_cout`. Mutant : marquer confirmé le stock d'avant la première livraison coûtée.
24. Cas `prix_retrouve_non_confirme` ; devient confirmé seulement après confirmation du gérant. Mutant : confirmer à l'affichage de l'écran.
25. Total : dès la moindre part estimée, le total est marqué et la couverture écrite. Mutant : sommer sans marquer.
26. Effets Vente, Achat, Volume : état selon l'article 3 (Vente suit les prix, Achat les coûts, Volume la référence). Mutant : marquer tous les effets estimés, ou aucun.
27. Écart à 14 ct/L et ct/L : même règle que le total. Mutant : ne marquer que le total.
28. Variation : estimée si la référence l'est même quand la période est confirmée. Mutant : ne regarder que la période.
29. La mention est écrite à côté du chiffre à 320, 390 et 1 280 px, sans débordement. Mutant : la rendre visible seulement dans le détail.
30. L'état ne change jamais une valeur (somme des effets = variation, identique avec ou sans mention). Mutant : arrondir ou corriger un chiffre estimé.
31. Arrondi : total affiché = arrondi du total exact, jamais la somme des arrondis ; écart d'arrondi écrit dans le détail avec son signe. Mutant : afficher la somme des lignes arrondies (trois marges de 10,40 € : 30 au lieu de 31) doit rougir.
32. GNR à 0 saisi : quart utilisé dans la régression, jamais « non confirmé », jamais compté manquant. Mutant : exclure les quarts à GNR = 0.
39. Un quart qui vend du GNR (litrage GNR > 0) compte dans la marge : litres de GO, de SP95 et de GNR, chacun à son prix et à son coût ; il n'est écarté que de la déduction des prix. Mutant : exclure de la marge les quarts à GNR > 0 (les litres de GO et de SP95 de ces quarts disparaissent) doit rougir.
33. GNR absent (`null`) : quart écarté, motif `gnr_non_renseigne`. Mutant : traiter `null` comme 0.
34. Quart manquant : absent de l'entrée, compté « quart manquant » par la qualification du jour, jamais comme un 0. Mutant : fabriquer une ligne à 0.
35. Repli sur le prix de référence du fournisseur : marge « estimée ». Mutant : traiter `bareme` comme confirmé.
36. Un coût facturé (ou saisi à la main) : confirmé. Mutant : marquer estimé tout coût de ligne.
37. Aucune reconduction : un tarif d'un mois antérieur n'est jamais confirmé pour un mois sans tarif propre. Mutant : prendre le dernier tarif comme confirmé.
38. Un tarif postérieur n'est jamais appliqué aux livraisons antérieures ni aux litres déjà en cuve. Mutant : revaloriser avec le tarif le plus récent.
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
- Risque principal : afficher une marge fausse (prix de vente passé inconnu, coûts d'achat non revalorisés) et la prendre pour une mesure. Garde : aucune marge sans tarif de vente à la date ; marge **estimée** (jamais confirmée) tant que les coûts ne sont pas valorisés, indisponible sans aucun coût ; la base des prix (sans taxe) est dite dans l'aide.
- Retour arrière : la rubrique est un bloc ajouté ; retirer le bloc et son moteur ne touche ni Brief ni Rapport ni la commande.

## 9. Questions pour le gérant (avec recommandation)

1. Les prix de vente et les coûts d'achat saisis sont-ils HT ou TTC ? **RÉPONDUE par le gérant : « pas de taxe sur le carburant »** (Guardian, 8205378910). Même base, aucune taxe à retrancher, marge = vente moins coût, sans conversion ; plus bloquante. L'ancien indice sur le tarif d'août est levé.
2. Faut-il attendre #788 et la reprise d'août à décembre avant d'ouvrir la rubrique ? **RÉPONDUE par le gérant : non, la rubrique ouvre sans attendre la reprise des prix** (Guardian 8205616003). Aucune dépendance à la revalorisation (lot D, séparé) ; les marges sont estimées tant que les coûts ne sont pas revalorisés (3.1, 5.1).
3. Livraison dans un quart : prendre le CMP d'avant ou celui d'après ? **RÉPONDUE (règle verrouillée) : la marge concernée est « estimée »**, jamais confirmée ; le CMP retenu reste celui d'avant (3.1).
4. Livraison sans coût : l'écarter de la marge ou estimer ? **RÉPONDUE (règle verrouillée) : estimer, avec la mention « estimée »**, CMP d'avant repris (3.1).
5. Cinq boutons propres à la rubrique, sans toucher la barre existante ? **RÉPONDUE : ma recommandation est retenue** (Guardian 8205748186).
6. Arrondi : **RÉPONDUE par le gérant, contre ma recommandation** : le total se calcule à pleine précision et ne s'arrondit qu'une fois, à l'affichage ; l'écart d'arrondi est écrit dans le détail (section 3, libellé proposé).
7. La « simulation de baisse uniforme » : **sans objet** (réponse du gérant : elle ne figurait que dans la première maquette ; rien à supprimer dans le code).
8. GNR : accepter la même teinte que le rouge d'alerte en Nuit ? **RÉPONDUE : ma recommandation est retenue** (oui, signe et nom portent le sens).
9. **GNR à zéro sur presque tous les quarts** : **RÉPONDUE par le gérant : le GNR se vend très peu ; un quart à 0 saisi est une vente nulle normale**, jamais « non confirmé » ; trois cas distincts (0 saisi, litrage absent, quart manquant), 1.1 et 1.10.
10. Coûts de septembre à décembre manquants : marge **indisponible** ou **estimée** ? **RÉPONDUE (règle verrouillée) : la marge s'affiche avec la mention « estimée » et sa part confirmée** ; jamais confirmée (3.1, 5.1).
11. Prix de vente retrouvés des quarts, confirmés mois par mois sur l'écran « à confirmer » : **RÉPONDUE : ma recommandation est retenue.** Constat de Guardian en Production : les prix de détail de référence correspondent exactement aux prix retrouvés (sans chiffre).
12. Prix d'achat : le gérant a fourni les **tarifs de référence du fournisseur** de septembre à décembre : ce sont des **prix maximaux**, pas des montants facturés, à rapprocher des factures avant d'être retenus ; **aucun chiffre dans la fiche**. Règles et recommandation (prix facturé retenu, référence en repli « estimé ») en 5.2. **Reste ouverte** pour la décision finale sur la source retenue par ligne.

13. Retenue (« tes recommandations sont retenues », Guardian 8205748186). **Je n'ai pas de question 13 dans ma liste** (elle s'arrête à 12) : le numéro vient du fil de Guardian, à rapprocher de sa liste.

## 10. Ce que je n'ai pas prouvé

- Aucune base lue, aucune Production lue : toutes les données sont fictives ; DÉCLARÉ : une ligne de tarif par carburant, d'août.
- HT ou TTC : tranché par le gérant (pas de taxe) ; non vérifiable dans le dépôt, qui n'en dit rien.
- Que le prix de référence du fournisseur soit bien un plafond, donc que la marge de repli soit prudente : à vérifier au rapprochement avec les factures.
- Que le gérant lise un quart à 0 saisi comme une vente nulle dans tous les cas (un champ laissé vide dans Verify s'enregistre aussi 0).
- L'ordre des livraisons de nuit contre la date du quart.
- Que « estimée » soit compris sans explication : le texte d'aide proposé n'a pas été testé auprès d'un utilisateur ; et que le coût d'août reste proche du coût réel : la mention dit « estimée », elle ne borne pas l'erreur.
- Le rendu réel dans la page (la maquette est mesurée avec le CSS de Pilotage lu, hors de la page) et sur un vrai appareil.
- La performance d'une lecture douze mois de `audits_caisse` (limite de 1 000 lignes à vérifier : douze mois à deux quarts font environ 730 lignes, un site de plus de deux quarts dépasserait).
- Les consommateurs hors dépôt (aucun connu).
