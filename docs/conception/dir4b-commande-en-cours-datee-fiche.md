# DIR-4b : commande en cours comptée à sa date, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : suite de DIR-4 (#761), demandée par Guardian (commentaire 8192958929, constat Q12, mesures au banc du moteur de `production` `dd5931f4`). **Cette PR ne contient que cette fiche.** Aucun code, le moteur de commande n'est pas touché (`nexus-carburant-commande-moteur.js` identique à `origin/production` au `dd5931f4`), aucune migration, aucune base lue, aucun outil Supabase. **Changer ce que le moteur compte est un changement de calcul : lot à part, avec un GO propre du gérant.**

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. Valeurs des exemples : fictives (Station A fictive), consommation constante, 1er janvier férié, commande en cours de 8 000 L livrable le 1er janvier, minimum camion 5 000 L, capacité non limitante. Tous les chiffres ci-dessous sortent du vrai moteur, rejoué par moi (section 3), pas de la mémoire.

## 1. Constat (VÉRIFIÉ, fichier, ligne, sur `dd5931f4`)

- `evaluerScenarioCommande` (`nexus-carburant-commande-moteur.js` l.584-592) reçoit `commandesEnCoursVolumeL` et le passe tel quel à `stockPrevuLivraison` comme `livraisonsIntermediaires: commandesEnCoursVolumeL || 0` (l.592). Le volume est donc **ajouté au stock prévu à la livraison du scénario, quelle que soit la date de livraison de la commande en cours**.
- `evaluerCarburant` (l.1447 et suivantes) reçoit `commandeEnCoursVolumeL` (l.1450) et le range dans `args` (l.1461), repris par le scénario « maintenant » et le scénario « attendre » (l.1462-1472) et par `joursAvantBesoinCarburant` (l.1335).
- `integrerCommandeEnCours` (l.472), qui sait lire `livraisonPrevueLe`, n'est **pas** utilisée par `evaluerScenarioCommande` : la date de la commande n'entre pas dans le stock prévu.
- La date existe pourtant dans l'entrée du moteur : `commandeEnCoursLivraisonPrevueLe` (paramètre de `evaluerCarburant`), alimentée par le chargeur (`nexus-carburant-commande-donnees-core.js` l.739 ; `nexus-carburants-p0-fixes.js` l.490). Elle ne sert aujourd'hui qu'à `livraisonEnCoursCoherente` (fiabilité, une date passée est signalée). La colonne `carburant_commandes.livraison_prevue_le` est **nullable** (migration `20260824183230_carburant_commande_schema_v1.sql` l.104) et le chargeur écrit `|| null` quand elle manque (l.914, l.963).
- Le moteur **ne lit pas la confirmation fournisseur** : aucune occurrence de `confirmee_fournisseur` dans `nexus-carburant-commande-moteur.js`. Le statut n'est lu que par le chargeur, pour choisir les commandes retenues (l.236).
- Conséquence : toute commande en cours est comptée comme si elle était déjà arrivée à la première livraison possible. Une commande qui n'arrive que le 1er janvier gonfle le stock prévu d'une livraison du 30 ou du 31 décembre.

## 2. Les trois exemples, rejoués

Méthode : le moteur de `origin/production` (`dd5931f4`) est chargé tel quel (module `vm`). Pour la colonne « commande comptée à sa date », j'utilise **une copie en mémoire** dont une seule ligne change (l.592 : le volume n'est ajouté que si la livraison du scénario tombe le jour de la livraison de la commande ou après). Rien n'est écrit dans le dépôt. Appel : `evaluerCarburant` puis `construireEvaluationGlobale`, configuration lundi à vendredi, coupure 11 h, minimum camion 5 000 L.

| | A : 30/12, 8 h, stock 7 000 L, 1 750 L/j | B : 29/12, 8 h, stock 11 000 L, 3 500 L/j | C : 29/12, 8 h, stock 6 000 L, 3 500 L/j |
|---|---|---|---|
| Livraison du scénario | 31/12 | 30/12 | 30/12 |
| Stock prévu, moteur actuel | 13 250 L | 15 500 L | 10 500 L |
| Stock prévu, commande à sa date | 5 250 L | 7 500 L | 2 500 L (sécurité 3 500 L) |
| Décision actuelle | confortable, rien à commander, prochaine dans 5 j | moment idéal, **5 000 L** | moment idéal, **10 000 L** |
| Décision, commande à sa date | à anticiper, rien aujourd'hui, prochaine dans 5 j | moment idéal, **13 000 L** | **sécurité**, **6 000 L** |

- L'écart de stock prévu vaut exactement 8 000 L (le volume en cours) quand la livraison du scénario précède celle de la commande : B et C, et A pour le scénario « maintenant ».
- **Écart avec le tableau de Guardian pour A.** Guardian note « moment idéal, 5 000 L le 30/12 ». Dans mon rejeu, la commande à sa date donne « à anticiper, rien aujourd'hui » : le scénario « attendre » (commande le 31/12, livraison le lundi 4 janvier) est postérieur au 1er janvier, donc il compte bien les 8 000 L, et la marge d'attente reste positive. Les « 5 000 L le 30/12 » sont ce que rend le moteur **sans aucune commande** (second calcul de #761, volume 0 partout) : c'est un autre cas. À confirmer avec Guardian, qui a peut-être daté un seul scénario sur deux.
- **Risque de rupture en C.** Sans nouvelle commande, ventes constantes à 3 500 L par jour : stock fin de jour 2 500 L le 29/12, −1 000 L le 30/12, −4 500 L le 31/12, −8 000 L le 1er janvier. Le stock passe sous zéro dans la journée du 30/12, avant la première livraison commandée possible (30/12 pour une commande du 29/12) et très avant l'arrivée des 8 000 L du 1er janvier. Le moteur actuel affiche « moment idéal » ; à sa date, « sécurité ».

## 3. Pourquoi le moteur propose 10 000 L en C actuel et 6 000 L en C daté (réponse à la question de Guardian)

Ce n'est ni le plafond de capacité ni le minimum camion qui explique le 10 000. **C'est la règle des ponts**, qui joue dans un cas et pas dans l'autre.

**C actuel : 10 000 L.**
1. Avec les 8 000 L comptés, la marge est large (stock prévu 10 500 L, sécurité 3 500 L, marge 2 jours) : l'état de départ est « confortable ».
2. Le jour de commande conseillé avant un pont est aujourd'hui (`creneauAvantPont`, l.1406 ; le 1er janvier férié et le week-end font 4 jours sans livraison entre le 31/12 et le 4 janvier). La branche « anticipation » (l.1514-1522) s'applique : `jourConseille` vrai et état ni « sécurité » ni « moment idéal » (l.1517). Elle appelle `besoinCouvrantLivraisonSuivante` avec la livraison suivante **forcée** au lundi 4 janvier (l.1518), qui donne ventes de 30/12 au 4/1 plus sécurité moins stock prévu, soit 10 500 L (`besoinPontL`).
3. Ce besoin passe l'état à « moment idéal » et devient `besoinMinimumSecuriteL` (l.1519-1525).
4. `optimiserCommandeMultiCarburant` retient 10 500 L (l.864), au-dessus du minimum camion de 5 000 L (pas de complétion), `arrondirVolumeCommande` (l.773) arrondit au millier inférieur parce que la marge est positive : **10 000 L**.

**C daté : 6 000 L.**
1. Stock prévu 2 500 L pour une sécurité de 3 500 L : marge négative, l'état de départ est directement « sécurité ».
2. La branche « anticipation » **exclut explicitement l'état « sécurité »** (l.1517). Le premier bloc pont (l.1499-1505) rappelle `besoinCouvrantLivraisonSuivante` **sans livraison forcée** : la livraison suivante possible est le 31/12, un seul jour plus tard, sous l'écart ordinaire de 3 jours (l.1389), donc retour `null` : aucun besoin de pont.
3. Le besoin retenu reste le seul besoin de sécurité : 1 000 L (sécurité 3 500 L moins stock prévu 2 500 L).
4. 1 000 L est sous le minimum camion (5 000 L) : `optimiserCommandeMultiCarburant` complète sur le carburant urgent jusqu'au minimum (l.897-901, `ajout = min(manque, capaciteRestante)`) : 5 000 L.
5. `arrondirVolumeCommande` arrondit **vers le haut** quand la marge de sécurité est négative (`margeSecuriteOk === false`, l.778 ; marge −0,29 j, appel l.1647-1649) : **6 000 L**.

**Donc** : la version à sa date propose moins parce que la règle du pont, qui couvre jusqu'au 4 janvier, ne s'applique pas à l'état « sécurité ». Le 6 000 L couvre le minimum camion et la sécurité du jour, pas le pont. **Ce n'est pas un bogue de la règle datée, c'est une interaction avec une règle existante** : l'état le plus grave reçoit la couverture la plus courte. Dépend du minimum camion (rejeu : 0 donne 2 000 L, 5 000 donne 6 000 L, 10 000 donne 11 000 L ; le 10 000 L actuel ne bouge pas avec lui) et de la capacité seulement si elle est basse (limite de remplissage 16 500 L : actuel 6 000 L, plafonné par la capacité restante). Entrées de Guardian non fournies : le minimum de camion 5 000 L reproduit ses 10 000 et 6 000, sans l'avoir confirmé.

## 4. Règle proposée

**Une commande en cours n'est comptée dans un scénario que si sa livraison tombe au plus tard le jour de la livraison de ce scénario.**

- Entrée : `commandeEnCoursLivraisonPrevueLe`, déjà passée au moteur (section 1). La règle se loge dans `evaluerScenarioCommande` à la ligne 592 : le volume n'est ajouté que si `livraisonISO` du scénario est postérieure ou égale à la date de livraison de la commande. Il faut transmettre la date jusqu'au scénario (champ additif).
- **S'applique à chaque scénario** (« maintenant », « attendre », et la boucle de `joursAvantBesoinCarburant`) : une commande qui arrive le 1er janvier compte pour une livraison du 4 janvier, pas pour celle du 31 décembre. C'est ce qui fait que l'exemple A passe de « confortable » à « à anticiper » au lieu de « moment idéal ».
- **Livraison non datée ou inconnue** (`livraison_prevue_le` nul, colonne nullable) : trois options, à arbitrer (Q2). Recommandation : **ne pas compter** la commande dans les scénarios (prudence : sans date, rien ne prouve qu'elle arrive avant la rupture) et l'écrire en clair sur la carte (« Livraison : date à préciser, commande non comptée »). Pas de repli silencieux vers l'ancien comportement.
- **Date passée** (commande à date dépassée, non réceptionnée) : la règle s'écrit « livraison ≤ livraison du scénario » : une date passée compte. C'est le comportement actuel, la fiabilité signale déjà l'incohérence (`livraisonEnCoursCoherente`). Ne pas changer, voir DIR-4 Q9.
- **Fournisseur qui a confirmé** : le moteur ne lit pas la confirmation (section 1) et la règle **n'en fait pas un critère** : une confirmation pour le 1er janvier ne couvre pas un manque le 31 décembre (Guardian). La confirmation reste un fait d'affichage (carte de #761), pas un paramètre du calcul. Chiffres identiques que la commande soit confirmée ou non.

## 5. Ce que la règle change dans la carte et dans le second calcul de #761

- **Carte** : le titre et la phrase « Le calcul inclut les 8 000 L de SP95 déjà commandés. » deviennent conditionnels : « Le calcul inclut les 8 000 L de SP95 déjà commandés, attendus le 1er janvier. » quand la commande est comptée pour la livraison étudiée ; quand elle ne l'est pas : « Les 8 000 L de SP95 attendus le 1er janvier ne sont pas comptés avant cette date. » Le texte vient d'un champ rendu par le moteur (« commande comptée : oui, non, date inconnue »), jamais d'une comparaison de dates dans la page.
- **Rupture visible** : un carburant qui passe de « moment idéal » à « sécurité » change de badge et de palier de la carte (bandeau), sans autre changement de page.
- **Second calcul de #761** : avec la règle, le calcul principal et le second calcul **ne diffèrent que si le scénario étudié précède la livraison de la commande**. Pour C et B, le calcul principal (commande comptée à sa date) **est** le calcul sans commande (colonnes « à sa date » et « sans » identiques dans la section 2) : les lignes « Avec la livraison » et « Sans la livraison » se confondent et le « ou » n'a plus de sens. Le second calcul ne garde son utilité que pour les scénarios postérieurs à la date de livraison de la commande (le cas A). **La carte de #761 est donc à réécrire après DIR-4b** : tant que le moteur compte la commande trop tôt, le second calcul de #761 montre l'écart ; après, il n'en reste que le cas où la commande est réellement attendue avant le scénario. Pas de conflit de code : DIR-4b change le calcul, #761 change l'affichage, ils se suivent.
- **Brief et Cockpit** : le candidat commande (`calculerCandidatCommande`) lit l'évaluation globale : il suit sans changement de page.

## 6. Règle des ponts : rapport et interactions

- Le pont (#747, #751 et dernier créneau, `creneauAvantPont` l.1406, `besoinCouvrantLivraisonSuivante` l.1381) calcule un besoin qui couvre jusqu'à la livraison suivante, à partir du stock prévu à la livraison étudiée. Ce stock prévu **inclut la commande en cours à tort** aujourd'hui : le besoin de pont est donc **sous-estimé** de ce volume dès que la commande arrive après la livraison étudiée. Dater la commande corrige le besoin de pont en même temps (C : 10 500 L de besoin actuel pour un stock gonflé de 8 000 L).
- **Interaction à arbitrer (section 3)** : la branche « anticipation » du pont exclut l'état « sécurité » (l.1517). En C daté, la couverture jusqu'au 4 janvier n'est pas appliquée à l'état le plus grave. Sans retouche de cette règle, dater la commande **propose moins** pour un état plus grave (6 000 L contre 10 000 L), ce qui est défendable arithmétiquement (le stock prévu est plus bas, le pont ne s'applique qu'avant la sécurité) mais contraire à l'attente d'un gérant (« plus de risque, plus à commander »). Deux options : (a) ne pas toucher aux ponts et le dire sur la carte ; (b) appliquer le besoin de pont forcé aussi à l'état « sécurité » (autre changement de règle, à décider avec son propre GO). Q3.
- Le 1er janvier férié : `joursFeriesISO` rend le 1er janvier impraticable à la livraison ; une commande « livrable le 1er janvier » est, pour le calendrier du moteur, sur un jour sans livraison. Dater cette commande au 1er janvier la fait compter pour les livraisons du 4 janvier et après. Le texte de la carte doit dire « attendue le 1er janvier » sans prétendre que la livraison est possible ce jour-là (déclaré, section 9).

## 7. Tests et mutants prévus (listés, non écrits)

Fichier prévu : `test_dir4b_commande_en_cours_datee_<date>.js`, indépendant d'origin/production et de l'horloge. Un mutant par cas.

1. exemple B : stock prévu à la livraison du 30/12 = 7 500 L (et non 15 500 L), volume 13 000 L. (mutant : volume en cours ajouté sans date)
2. exemple C : état « sécurité », 6 000 L. (mutant : l'état « moment idéal » rétabli)
3. exemple A : état « à anticiper » dans le scénario « maintenant », la commande comptée dans le scénario « attendre » (livraison le 4 janvier). (mutant : commande exclue du scénario « attendre »)
4. date de livraison de la commande égale à la livraison du scénario : comptée. (mutant : comparaison stricte)
5. date de livraison absente : non comptée, cause écrite. (mutants : comptée ; repli silencieux vers l'ancien comportement)
6. date passée : comptée, avec le signalement de fiabilité inchangé. (mutant : non comptée)
7. confirmation fournisseur sans effet : mêmes chiffres confirmée et non confirmée. (mutant : volume conditionné au statut)
8. règle des ponts : cas pont avec commande arrivant avant la livraison suivante : besoin de pont diminué du volume ; arrivant après : inchangé. (mutants : volume retranché sans date ; pont ignoré pour l'état « sécurité » selon option arbitrée)
9. moteur sans commande (volume 0) : sorties **identiques** avant et après le lot. (mutant : changement d'une sortie sans commande)
10. garde de non-régression : les épreuves existantes du moteur (`test_carburant_commande_moteur_v2238`, `..._ancre_jaugeage_v2255`, `..._pont_de_mois_v2258`, `test_commande_carburant_completion_20261228`, `..._pont_urgent_20261228`, `..._ponts_20261228`) restent vertes, ou chaque changement est listé et justifié. (mutant : un des fichiers modifiés sans justification)
11. une seule voix : la page n'écrit aucune comparaison de dates de livraison, elle lit le champ du moteur. (mutant : comparaison recopiée dans la page)
12. `?v=` : un nouveau `?v=` sur `nexus-carburant-commande-moteur.js` dans toutes les pages qui le chargent, hors pages gelées. (mutant : version non bumpée)

## 8. Risque et décision

- **Changement de calcul** : des volumes, des états et des badges changent pour toute station avec une commande en cours livrable plus tard que la prochaine livraison possible. Des commandes recommandées aujourd'hui seraient plus grandes (B) ou plus urgentes (C) demain. **Lot à part, GO propre du gérant, hors de #761.**
- Rejeu sur historique réel : **non fait** (aucune lecture de base). Avant le GO, il faudrait mesurer, sur l'historique réel d'une station, combien de recommandations changent.
- Retour arrière : une seule ligne du moteur (l.592) et le champ additif ; réversible par revert.

## 9. Questions pour le gérant (avec recommandation)

- **Q1. Compter la commande en cours seulement à sa date de livraison ?** Recommandation : oui. Aujourd'hui une commande qui arrive après la prochaine livraison gonfle le stock prévu et masque un manque (exemple C, rupture avant l'arrivée). GO propre, lot à part.
- **Q2. Livraison non datée ou inconnue.** Options : (a) non comptée avec message ; (b) comptée comme aujourd'hui ; (c) comptée à la première livraison possible après la date du jour (comportement actuel). Recommandation : (a), prudente et honnête.
- **Q3. Interaction avec les ponts.** En C daté, l'état « sécurité » reçoit 6 000 L, le pont non appliqué. Options : (a) ne pas toucher aux ponts, le dire ; (b) appliquer aussi le besoin de pont à l'état « sécurité ». Recommandation : (a) dans DIR-4b, (b) dans un lot séparé s'il est voulu : on ne mélange pas deux changements de règle.
- **Q4. Fournisseur qui a confirmé.** Confirmation sans effet sur le calcul (une confirmation du 1er janvier ne couvre pas le 31 décembre). Recommandation : oui, comme Guardian.
- **Q5. Ordre avec #761.** Livrer #761 (carte et second calcul) avant DIR-4b, puis réécrire la carte ? Recommandation : oui, DIR-4b ensuite, avec une mise à jour de la carte (section 5).
- **Q6 (Guardian). Exemple A.** À confirmer : la commande à sa date donne « à anticiper » dans mon rejeu, les « 5 000 L le 30/12 » sont le calcul sans commande.

## 10. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu au `dd5931f4`) : l.592, l.584-592, l.1450-1461, l.1389, l.1406, l.1499-1505, l.1514-1525, l.773-780, l.864, l.897-901, l.1647-1649 du moteur ; absence de `confirmee_fournisseur` dans le moteur ; `livraison_prevue_le` nullable ; `commandeEnCoursLivraisonPrevueLe` déjà passée à `evaluerCarburant`.
- **VÉRIFIÉ** (rejoué dans le vrai moteur, section 2) : stocks prévus, états et volumes des trois exemples, sous minimum camion 5 000 L, capacité non limitante ; la trace de C (pont forcé au 4 janvier contre pas de pont en « sécurité »).
- **DÉCLARÉ, non prouvé** : le minimum camion de Guardian (5 000 L reproduit ses chiffres, sans confirmation) ; l'exemple A de Guardian (écart section 2) ; le comportement du jour férié pour une livraison « du 1er janvier » dans les données réelles ; tout effet sur des historiques réels (aucune lecture de base) ; l'arrondi `margeSecuriteOk` sur d'autres consommations que la consommation constante des exemples ; l'effet de la règle sur les carburants GO et GNR (un seul carburant, le SP95, est rejoué).
