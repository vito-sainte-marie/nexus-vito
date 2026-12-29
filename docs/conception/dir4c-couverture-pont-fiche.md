# DIR-4c : couverture du pont le jour conseillé, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : suite de DIR-4b, cadre fixé par le gérant (Guardian, commentaire 8196499814, section Q3). **Cette PR ne contient que cette fiche.** Aucun code, le moteur n'est pas touché, aucune migration, aucune base lue, aucun outil Supabase. **Changer ce que le moteur propose est un changement de calcul : lot à part, GO propre du gérant.** Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session.

**Base des rejeux (dit explicitement).** Moteur de `origin/production` au `dd5931f4` (`nexus-carburant-commande-moteur.js`, fichier identique). La règle de DIR-4b (#781, tête `c9b4b2d6`) n'est pas encore fusionnée dans `production`. Les cas **sans commande en cours** (E1 à E5) donnent des sorties **identiques** sur `production` et sur DIR-4b, vérifié : pour eux la base ne compte pas. Les cas **avec commande en cours** (B, C) sont rejoués **sur les deux bases**, parce que l'écart compte. La correction de DIR-4c est appliquée à une **copie en mémoire** du moteur (trois lignes, section 3) : rien n'est écrit dans le dépôt.

Valeurs fictives : SP95, consommation constante, 29/12 à 8 h, 1er janvier férié, livraisons et commandes du lundi au vendredi, coupure 11 h, minimum camion 5 000 L, limite de remplissage 40 000 L sauf mention.

## 1. Constat (VÉRIFIÉ, fichier, ligne, `dd5931f4`)

Le moteur a deux endroits où la couverture du pont s'applique à l'évaluation d'un carburant (`evaluerCarburant`) :

1. **Le dernier créneau avant le pont** (`nexus-carburant-commande-moteur.js` l.1496-1507) : pour les états « moment idéal » et « sécurité », le besoin est prolongé par `besoinCouvrantLivraisonSuivante` jusqu'à la livraison possible suivante, **si** la livraison du scénario est suivie d'un écart plus long que l'écart ordinaire (l.1389, `ecartLivraisonOrdinaireMaxJours`, 3 jours pour lundi à vendredi). Cela vaut donc **le dernier jour de commande avant le pont**, états « sécurité » compris. Le gérant a raison sur ce point.
2. **Le jour conseillé pour anticiper** (l.1511-1527, `creneauAvantPont` l.1406) : la veille du dernier créneau, dont la livraison tombe encore avant le pont. La branche calcule alors le besoin **avec la livraison suivante forcée** après le pont (l.1518, `livraisonSuivanteForceeISO: cr.livraisonApresPontISO`) et passe l'état à « moment idéal ». **Elle n'est exécutée que si l'état n'est ni « sécurité » ni « moment idéal »** (l.1517). Pour ces deux états, la veille n'applique donc aucune couverture de pont : le besoin se limite au besoin de sécurité du jour (l.1491-1495), le premier bloc (point 1) ne s'appliquant pas puisque la livraison du jour n'est pas suivie d'un pont. **Le gérant a raison : c'est la ligne 1517 qui exclut les deux états, il faut tester les deux.**
3. **Le plafond de capacité est silencieux** : dans les deux endroits, le besoin de pont est plafonné par la capacité disponible de la cuve à la livraison (`plafonne = Math.min(besoinPont, Math.max(0, capacite))`, l.1504 et l.1523 ; `capaciteDisponibleLivraison` l.463) sans rien exposer de ce qui a été retranché. Plus loin, `construireEvaluationGlobale` arrondit le plafond au millier inférieur (l.1675-1676). L'écran affiche « capacité dispo. » (`NEXUS-Carburants-Pilotage-v1.html` l.2894 et l.3288), et le moteur sait dire « Capacité disponible à la livraison insuffisante pour un compartiment de plus » (l.1744), mais **aucune phrase ne dit que la couverture du pont n'est pas atteinte**. Recherche faite : « Couverture du pont » n'existe dans aucun fichier.

Le lecteur voit donc la même chose, une commande proposée, que la couverture du pont soit complète, tronquée par la cuve, ou **absente** (cas 2).

## 2. Les exemples, rejoués (vrai moteur)

États initiaux relevés par instrumentation de la copie (état avant la branche du pont), mardi 29/12 est le jour conseillé (dernier créneau le mercredi 30/12, livraison suivante lundi 4/1).

| Cas (consommation 3 500 L/j, sans commande) | État initial | Volume proposé avant | Volume proposé après | Besoin de pont (4 janvier) |
|---|---|---|---|---|
| E1 stock 3 000 L | **sécurité** | 6 000 L | **22 000 L** | 21 500 L |
| E2 stock 8 000 L | **moment idéal** | 5 000 L | **16 000 L** | 16 500 L |
| E3 stock 11 000 L (témoin) | à anticiper | 13 000 L | 13 000 L (inchangé) | 13 500 L |

- **Les états « sécurité » et « moment idéal » ne reçoivent aucune couverture de pont avant, l'état « à anticiper » la reçoit.** Conséquence mesurée : le volume proposé n'est pas monotone avec le stock. À consommation 3 500 L/j, un stock de 10 000 L (moment idéal) propose 5 000 L et un stock de 11 000 L (à anticiper) propose 13 000 L : **plus de stock, plus de litres**. Sur la plage 1 000 à 10 000 L de stock, la correction fait passer la proposition de 6 000-7 000 L à 19 000-24 000 L en sécurité (stock de 1 000 à 6 500 L) et de 5 000 L à 14 000-17 000 L en moment idéal (stock de 7 000 à 10 000 L).
- Mêmes volumes sur `production` et sur DIR-4b (cas sans commande).

**Avec une commande en cours (8 000 L livrables le 1er janvier), deux bases :**

| | Production `dd5931f4` avant | Production + DIR-4c | DIR-4b avant | DIR-4b + DIR-4c |
|---|---|---|---|---|
| C (stock 6 000 L) | à anticiper → moment idéal, 10 000 L | 10 000 L (inchangé) | **sécurité**, 6 000 L | **sécurité**, 19 000 L (besoin 18 500 L) |
| B (stock 11 000 L) | à anticiper → moment idéal, 5 000 L | 5 000 L (inchangé) | moment idéal, 13 000 L | 13 000 L (inchangé) |

- **L'écart compte pour C.** Sur `production`, C est « à anticiper » (la commande comptée trop tôt gonfle le stock) : la couverture du pont s'applique déjà, 10 000 L. Sur DIR-4b, C devient « sécurité » et la veille du pont **perd** la couverture (6 000 L, c'est le constat de la fiche DIR-4b, section 3). DIR-4c restitue cette couverture à l'état « sécurité » : 19 000 L. **DIR-4b seule dégrade donc ce cas ; DIR-4b suivie de DIR-4c le traite.** Ordre de mise en production : DIR-4c ne peut pas précéder DIR-4b sans effet sur C, DIR-4b sans DIR-4c laisse C à 6 000 L.
- **Interaction à arbitrer (Q3).** Le besoin de pont forcé (`besoinCouvrantLivraisonSuivante`) part du stock prévu à la livraison du scénario et ne déduit **pas** une commande en cours qui arrive **entre** cette livraison et la livraison suivante (ici les 8 000 L du 1er janvier). Sur `production`, le stock prévu les comptait trop tôt, donc le besoin les déduisait par accident. Sur DIR-4b, ils sont retirés du stock prévu du 30/12 et le besoin de pont (18 500 L) ne les déduit plus : la proposition est plus grande que nécessaire si le fournisseur livre bien le 1er janvier (le calendrier de la station dit qu'on ne livre pas le jour férié, voir DIR-4b section 6). Aucune règle n'est prise ici : question au gérant.

## 3. Règle proposée

**Le jour conseillé pour anticiper un pont, les états « sécurité » et « moment idéal » gardent leur état et leur urgence, et le volume proposé couvre les ventes jusqu'à la première livraison possible après le pont, réserve comprise** (cadre du gérant).

Traduction dans le moteur (changement minimal, non écrit dans le dépôt) :
1. à l'endroit de la condition de la ligne 1517, ne plus exclure « sécurité » et « moment idéal » : seul « non calculable » reste exclu ;
2. pour ces deux états, calculer le même besoin forcé (`livraisonSuivanteForceeISO: cr.livraisonApresPontISO`) et le porter au besoin retenu (`Math.max(besoin, plafonné)`, comme aujourd'hui) ;
3. **ne pas changer l'état** : la ligne `etatInfo.etat = 'moment_ideal'` (l.1525) ne s'applique qu'aux états qui n'étaient pas déjà urgents ; « sécurité » reste « sécurité ».
C'est ce que fait la copie rejouée en section 2 (trois lignes modifiées, plus un champ de mesure).

**Ce qui ne change pas** : le besoin de pont du dernier créneau (l.1499-1507), `besoinCouvrantLivraisonSuivante`, `creneauAvantPont`, `ecartLivraisonOrdinaireMaxJours` (aucune ligne), la règle de DIR-4b, le minimum camion, l'arrondi, les états des carburants non urgents.

## 4. « Couverture du pont insuffisante »

**Ce qui existe** : la capacité disponible (`capaciteDisponibleL`), le plafond silencieux (section 1, point 3), « capacité dispo. » à l'écran, et un motif « capacité insuffisante pour un compartiment de plus » (moteur l.1744, pour le camion, pas pour le pont). **Ce qui manque** : toute mention de la couverture du pont non atteinte.

**Règle proposée.** Le moteur expose, sur l'évaluation du carburant, un champ additif `manqueCouverturePontL` : le **manque estimé** = besoin de pont moins le volume final proposé (après plafond de capacité, arrondi au millier inférieur, minimum camion), jamais négatif. Il vaut 0 quand la commande suffit, et il est **absent** hors pont. Le calcul se fait dans le moteur (une seule voix, 12.4) ; la page lit le champ.

**Rejeu (cuve limitée), mêmes entrées que la section 2.**
- E4 : moment idéal, stock 8 000 L, limite de remplissage 20 000 L : capacité disponible 15 500 L, besoin de pont 16 500 L, volume proposé 15 000 L : **manque 1 500 L** (le moteur, avant arrondi : 1 000 L).
- E5 : sécurité, stock 3 000 L, limite de remplissage 12 000 L : capacité 12 500 L, besoin de pont 21 500 L, volume proposé 12 000 L : **manque 9 500 L**.

**Texte (valeurs fictives).** « Couverture du pont insuffisante : il manque environ 1 500 L pour tenir jusqu'à lundi 4 janvier. La cuve ne peut recevoir que 15 000 L. »
- **Où** : dans le bloc pont de la carte (`construireBlocPontHTML`, page l.2684), sous « Dernier créneau avant lundi 4 janvier », en tête du bloc, jamais replié dans « Voir les calculs » ; et dans la fiche de commande, à côté de « capacité dispo. » (page l.2894 et l.3288).
- **Quand** : seulement si `manqueCouverturePontL` > 0. Jamais pour 0. La phrase ne dit pas « la commande suffit » dans ce cas, et ne dit rien d'autre quand le pont est couvert.
- **Niveau** : l'état du carburant ne change pas (le plafond de la cuve n'est pas une donnée absente) ; c'est un avertissement, de même niveau que « Fermeture saisie ».
- **Formulation du manque** : arrondi au millier supérieur (« environ 1 500 L » → « environ 2 000 L » ? voir Q4 : le gérant choisit entre le litre estimé et l'arrondi au millier, les camions livrant par compartiments de 1 000 L).

## 5. Interactions et points d'attention

- **DIR-4b** : voir section 2 : DIR-4b d'abord, DIR-4c ensuite, sinon le cas C reste à 6 000 L. DIR-4c ne dépend pas du code de DIR-4b, il s'applique aux deux versions.
- **Camion** : le volume de pont (22 000 L en E1) dépasse un camion de 30 000 L si la consommation ou la durée du pont augmente. Le moteur ne plafonne le besoin par le maximum camion qu'en mode « camion complet » ; hors de ce mode, le volume proposé n'est pas borné par un camion. Constat, pas une décision : Q5.
- **Minimum camion** : inchangé. Le besoin de pont dépasse presque toujours le minimum (5 000 L), la complétion ne s'applique pas.
- **#761** : la carte de #761 (livraison à confirmer, deux cas) lit l'évaluation ; le champ `manqueCouverturePontL` s'affiche dans le bloc pont, qui n'est pas modifié par #761. Pas de conflit de rédaction.
- **Brief et Cockpit** : `calculerCandidatCommande` lit l'évaluation globale, il suit sans changement de page.
- **Pages et versions** : `nexus-carburant-commande-moteur.js` est chargé par Brief et Pilotage (aucune page gelée) : `?v=` à bumper sur les deux ; la page Pilotage change pour la phrase.

## 6. Tests et mutants prévus (listés, non écrits)

Fichier prévu : `test_dir4c_couverture_pont_<date>.js`, indépendant d'origin/production et de l'horloge. Un mutant par cas.

1. jour conseillé, état « sécurité » (E1) : volume 22 000 L, état toujours « sécurité ». (mutant : condition de la ligne 1517 rétablie)
2. jour conseillé, état « moment idéal » (E2) : 16 000 L, état « moment idéal ». (mutant : seul « sécurité » corrigé)
3. jour conseillé, état « à anticiper » (E3) : 13 000 L, état « moment idéal » comme avant. (mutant : état à anticiper exclu)
4. monotonie : sur un balayage de stocks, le volume proposé n'augmente jamais quand le stock augmente (hors passage à « confortable »). (mutant : correction retirée, la non-monotonie réapparaît)
5. l'état « sécurité » n'est jamais rétrogradé en « moment idéal » par la branche du pont. (mutant : `etat = 'moment_ideal'` inconditionnel)
6. hors jour conseillé (dernier créneau, autres jours) : volumes inchangés. (mutant : branche appliquée tous les jours)
7. sans pont (`jours_sans_livraison_pont_min` absent) : volumes inchangés pour tous les états. (mutant : branche appliquée sans pont)
8. « non calculable » : toujours exclu. (mutant : « non calculable » inclus)
9. capacité suffisante : `manqueCouverturePontL` vaut 0, aucune phrase. (mutant : phrase pour 0)
10. capacité insuffisante (E4, E5) : manque 1 500 L et 9 500 L, phrase « Couverture du pont insuffisante » avec le manque. (mutants : manque calculé avant l'arrondi ; manque non affiché)
11. hors pont : le champ est absent, aucune phrase. (mutant : champ à 0 hors pont)
12. fonctions du pont inchangées : empreintes de `besoinCouvrantLivraisonSuivante`, `creneauAvantPont`, `ecartLivraisonOrdinaireMaxJours`. (mutant : une ligne modifiée)
13. avec DIR-4b : le cas C (commande de 8 000 L datée du 1er janvier) donne « sécurité » et la couverture du pont ; sans date, même résultat. (mutant : branche retirée pour la commande datée)
14. une seule voix : la page ne calcule aucun manque, elle lit le champ ; le bloc pont est affiché hors « Voir les calculs » à 390 et 1 280 px, Nuit et Jour, sans débordement. (mutants : formule recopiée dans la page ; phrase dans le repli)
15. `?v=` du moteur nouveau et identique sur Brief et Pilotage. (mutant : version non bumpée)
16. non-régression : épreuves du moteur existantes (`test_commande_carburant_pont_urgent_20261228`, `..._ponts_20261228`, `..._completion_20261228`, `test_carburant_commande_pont_de_mois_v2258`) vertes, ou chaque changement listé et justifié. (mutant : un fichier modifié sans justification)

## 7. Risque

- **Changement de calcul.** Les volumes proposés augmentent fortement les veilles de pont pour les états « sécurité » et « moment idéal » (de 5 000 à 16 000 L en E2, de 6 000 à 22 000 L en E1). Commandes plus grosses, plus tôt, donc stock immobilisé plus haut : c'est voulu (le gérant demande de couvrir le pont), mais l'argent est celui du gérant. **Lot à part, GO propre.**
- Le rejeu sur des historiques réels n'est pas fait (aucune lecture de base) : combien de recommandations réelles changent n'est pas mesuré.
- Les jours de pont sont rares (un à quatre par an et par station) : l'effet est ponctuel, il concerne la veille du dernier créneau.
- Retour arrière : trois lignes du moteur et un champ additif, réversible par revert.

## 8. Questions pour le gérant (avec recommandation)

- **Q1. Appliquer la couverture du pont aussi aux états « sécurité » et « moment idéal » le jour conseillé ?** Recommandation : oui (c'est la règle voulue), avec l'ordre DIR-4b puis DIR-4c.
- **Q2. L'état « sécurité » reste « sécurité » ?** Recommandation : oui, le volume change, jamais l'urgence.
- **Q3. Commande en cours qui arrive pendant le pont.** Le besoin de pont ne la déduit pas (section 2). Option (a) la déduire quand sa date est connue et antérieure à la livraison suivante ; (b) ne rien déduire (prudent, volume plus grand). Recommandation : (b) dans ce lot, (a) dans un lot séparé.
- **Q4. Manque affiché en litres estimés ou arrondi au millier ?** Recommandation : arrondi au millier supérieur, comme les compartiments du camion.
- **Q5. Volume de pont supérieur à un camion.** Faut-il le dire (« plus d'un camion ») ou le plafonner ? Recommandation : le dire, ne rien plafonner dans ce lot.
- **Q6. Jour conseillé uniquement ?** Le dernier créneau (point 1 de la section 1) est déjà couvert. Recommandation : ne toucher que le jour conseillé.

## 9. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu au `dd5931f4`) : l.1499-1507 (besoin de pont du dernier créneau, états « sécurité » et « moment idéal » compris), l.1511-1527 et la condition de la ligne 1517 qui exclut les deux états, l.1389, l.1406, l.463, l.1504 et l.1523 (plafond silencieux), l.1675-1676 (plafond arrondi), l.1744 ; absence de toute phrase « Couverture du pont » dans le dépôt.
- **VÉRIFIÉ** (rejoué avec le vrai moteur, copie en mémoire à trois lignes près, section 2) : volumes avant et après pour E1 à E5, B et C, sur `production` et sur DIR-4b ; non-monotonie avant la correction ; manque en cas de cuve limitée.
- **DÉCLARÉ, non prouvé** : l'effet sur des historiques réels (aucune lecture de base) ; GO et GNR (seul le SP95 est rejoué) ; consommation constante des exemples (sur des ventes variables, le jour de pont du week-end pèse davantage) ; l'effet sur les stations sans `jours_sans_livraison_pont_min` (paramètre éteint : aucune branche) ; le minimum camion de la station réelle (5 000 L supposé) ; le texte exact du manque (Q4).
