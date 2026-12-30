# DIR-4d : la carte dit quand la cuve ne suffit pas, et le week-end de fin de mois est couvert

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : remplace DIR-4c (fiche #783, code en pause), sur la demande du gérant après l'audit de Guardian (commentaire 8201774873). **Cette PR ne contient que cette fiche, la maquette et son générateur.** Aucun code de moteur ni de page, aucune migration, aucune base lue, aucun outil Supabase. Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session.

**Base des rejeux (dite explicitement).** `origin/production` au `427e9340` (contient #781 DIR-4b, #784 et #785). Le moteur est `nexus-carburant-commande-moteur.js` de cette base, **chargé tel quel**. La règle du point 3 est appliquée à une **copie en mémoire** du moteur (deux lignes), jamais écrite dans le dépôt. Valeurs fictives : SP95, « Station A (fictive) », livraisons et commandes du lundi au vendredi, coupure 11 h, minimum camion 5 000 L, maximum camion 30 000 L, jours fériés indiqués.

Le lot a trois volets, de l'ordre de risque le plus faible au plus fort : (1) et (2) **exposent** un constat sans rien changer au calcul ; (3) **change une règle** et demande un GO propre.

## 1. Ce que dit le code aujourd'hui (VÉRIFIÉ, `427e9340`)

- `nexus-carburant-commande-donnees-core.js` l.837 à 839 : `dateReferenceFinDeMois` = livraison de la fenêtre d'aujourd'hui, `modeFinDeMois = estFinDeMois(...)`, `viserCamionComplet = !modeFinDeMois`. `estFinDeMois` (moteur l.150) est vrai sur les 5 derniers jours du mois (`JOURS_FIN_MOIS = 5`, l.143).
- Réserve cible : `reserveCibleJours` (moteur l.508) vaut 2 jours en cours de mois et **1 jour** en fin de mois (`RESERVE_CIBLE_JOURS_FIN_MOIS`, l.507). C'est elle qui donne `scenario.securiteL`.
- `besoinCouvrantLivraisonSuivante` (moteur l.1396) : ventes prévues de la livraison retenue (incluse) à la livraison possible suivante (exclue), plus `scenario.securiteL`, moins le stock prévu au début du jour de livraison, plancher 0. **Il rend `null` quand l'écart ne dépasse pas l'écart ordinaire** (l.1404, `ecartLivraisonOrdinaireMaxJours`, l.1377), soit 3 jours pour lundi à vendredi : **un vendredi vers lundi n'est donc jamais « un pont »**, y compris en fin de mois.
- L'appelant (moteur l.1496 à 1521) ne l'applique qu'aux états « sécurité » et « moment idéal », le plafonne à la capacité disponible (`capaciteDisponibleLivraison`, l.463) et garde le besoin historique en plancher.
- `optimiserCommandeMultiCarburant` (l.866) : décision `attendre`, `commander`, ou `insuffisant_meme_optimise` (l.958) quand le total reste sous le minimum camion, avec un `motif` générique. La carte l'affiche dans « pourquoi » (page l.2776 à 2786) et sous le total (page l.3008). Texte actuel pour la cuve de l'exemple 2a : « Même optimisé, le besoin (4 500 L) reste sous le minimum de commande (5 000 L) , capacités disponibles insuffisantes, à vérifier manuellement. » **Il existe donc un motif, mais** sans date, sans prochain créneau, sans rupture estimée, et pas en tête de la carte : le lecteur voit « 0 L » et un état d'urgence.
- Arrondi (l.788, `arrondirVolumeCommande`, et l.1691 pour le plafond) : millier inférieur par défaut, **supérieur** si la réserve n'est pas tenue (marge de sécurité négative), capacité disponible arrondie au millier inférieur. **Cette règle n'est pas modifiée par ce lot.**
- Pas de message « couverture du pont insuffisante » ni de champ `manqueCouverturePontL` dans le dépôt (recherche faite).

**Observation de plus, à signaler (non traitée par ce lot).** `capaciteDisponibleLivraison` calcule `limite de remplissage moins stock prévu à la livraison`. Quand le stock prévu est **négatif** (rupture prévue avant la livraison), la capacité dépasse la cuve. Rejeu : cuve de 28 000 L, vendredi 30/04 en fin de mois, le moteur propose **30 000 L**, plus que la cuve. Les messages ci-dessous plafonnent donc la capacité à la limite de remplissage. Question Q7.

## 2. Volet 1 : « Couverture du pont insuffisante »

**Règle.** Quand un pont est annoncé (`avantPont`, `creneauAvantPont`) et que l'état est « sécurité » ou « moment idéal » :
1. besoin brut B = `besoinCouvrantLivraisonSuivante` avec la livraison suivante forcée à `livraisonApresPontISO`, au dernier créneau comme le jour conseillé ;
2. capacité Y = `min(capaciteDisponibleL, limite de remplissage)`, arrondie au millier inférieur ;
3. manque X = `(B − Y)` arrondi au **millier supérieur**, seulement s'il est supérieur à 0.
Champ additif `manqueCouverturePontL` (avec `capaciteL` et `jusquAuISO`). **Il ne change ni l'état ni le volume**, et il est absent hors pont ou quand X vaut 0.

**Texte, en tête du bloc pont, jamais replié, échappé :** « Couverture du pont insuffisante : il manque environ X L pour tenir jusqu'au JJ/MM. La cuve ne peut recevoir que Y L. » Style : ligne `cp-pont-ligne` en `var(--red)`, comme les lignes d'avertissement déjà dans le bloc (« Fermeture saisie », « Commande sans date de livraison »).

**Cas d'essai (vrai moteur).** Cuve 12 000 L, 4 500 L par jour, pont de 4 jours (25/12 férié, 28/12 fermé), mercredi 23/12 dernier créneau, stock 7 500 L : état « sécurité », volume proposé **9 000 L**, B = 24 000 L pour tenir jusqu'au 29/12, Y = 9 000 L, **X = 15 000 L**. Message : « Couverture du pont insuffisante : il manque environ 15 000 L pour tenir jusqu'au 29/12. La cuve ne peut recevoir que 9 000 L. » Aujourd'hui : aucun message, et le jour d'avant (22/12, jour conseillé) manque 20 000 L (B = 28 500 L, Y = 9 000 L). Une simulation jour par jour du moteur de production (stock de 12 000 L le 21/12, mêmes ventes) arrive à la **rupture le 26/12**, sans un mot.

Ce que le message ne prétend pas : qu'on peut y remédier. Il dit seulement que la commande ne suffit pas.

## 3. Volet 2 : « Commande impossible aujourd'hui »

**Règle.** Quand l'état est « sécurité » ou « moment idéal » **et** que la capacité disponible à la livraison est sous le minimum camion, le moteur propose 0 L. Le moteur n'est **pas modifié** : il **expose** `commandeImpossibleMotif` (valeur `capacite_sous_minimum_camion`), `capaciteDisponibleL` et `minimumCamionL`, plus `prochaine` (premier jour de commande ultérieur, 14 jours au plus, où la capacité à la livraison atteint le minimum, avec sa livraison) et `ruptureEstimeeLe` (premier jour où le stock, sans aucune livraison, passerait sous zéro). Ces deux dates se calculent avec les fonctions déjà exportées (`evaluerScenarioCommande` en ancrant le stock sur aujourd'hui, comme le fait le scénario « attendre », et `prevoirConsommationJour`) : aucune nouvelle logique de prévision.

**Texte :** « Commande impossible aujourd'hui : la cuve ne pourra recevoir que Y L le JJ/MM, sous le minimum de commande de Z L. Prochaine possibilité : commande du JJ/MM, livraison le JJ/MM. » Puis une seconde ligne : « Trop tard pour éviter la rupture : rupture estimée le JJ/MM, avant cette livraison. » ou « Pas de rupture attendue avant cette livraison. » L'état affiché reste « sécurité » ou « moment idéal ». Le message remplace le motif générique dans « pourquoi » et se place en tête de la carte.

**Cas d'essai (vrai moteur).**
- 2a : cuve 15 000 L, stock 13 000 L, 2 500 L par jour, mercredi 23/12 : « moment idéal », 0 L, capacité 4 000 L le 24/12 (4 500 L avant arrondi), minimum 5 000 L. Prochaine possibilité : commande du 24/12, livraison le 28/12. Pas de rupture avant cette livraison.
- 2b : même cuve, stock 15 000 L, 4 000 L par jour, 28/12 fermé : prochaine possibilité : commande du 24/12, livraison le 29/12, mais rupture estimée le **26/12** : trop tard.

## 4. Volet 3 : couverture du week-end en fin de mois (changement de règle)

**Constat (VÉRIFIÉ).** En fin de mois la réserve tombe à 1 jour (point 1) et `besoinCouvrantLivraisonSuivante` rend `null` pour un vendredi vers lundi (3 jours, l'écart ordinaire). Le besoin ne tient donc que jusqu'au jour de livraison. Une commande du jeudi, livrée le vendredi, ne couvre pas le week-end. Un jour férié ou un pont plus long (écart de 4 jours ou plus) sont déjà couverts : le rejeu d'une fin de mois avec lundi férié ne change rien.

**Règle, écrite exactement comme elle sera codée.** Dans `besoinCouvrantLivraisonSuivante`, quand `livraisonSuivanteForceeISO` est absent, que `scenario.pontDeMois` est faux et que `estFinDeMois(scenario.dateEffective)` est vrai, le seuil de retour `null` `dates.length <= ecartLivraisonOrdinaireMaxJours(config)` (l.1404) est remplacé par `dates.length <= reserveCibleJours(scenario.dateEffective, config)`. Rien d'autre ne change dans la fonction :
- besoin = ventes prévues de la livraison retenue (incluse) à la livraison possible suivante (exclue) + `scenario.securiteL` (la réserve de fin de mois, 1 jour par défaut) − stock prévu au début du jour de livraison, plancher 0 ;
- hors fin de mois, ou avec `livraisonSuivanteForceeISO`, ou en « pont de mois » (régime à marge opérationnelle, qui garde sa priorité), le seuil reste l'écart ordinaire : comportement strictement inchangé ;
- l'appelant garde ses gardes : états « sécurité » et « moment idéal » seulement, plafond de la capacité disponible, besoin historique en plancher.
Avec 1 jour de réserve, le seuil devient « plus d'un jour sans livraison » : seul un écart de 2 jours ou plus (week-end, férié) déclenche la couverture. Lundi vers mardi, mardi vers mercredi, etc. (1 jour) ne bougent pas.

Variante de rédaction équivalente, pour Guardian : « en fin de mois, le besoin couvre jusqu'à la livraison suivante dès que l'écart dépasse la réserve de fin de mois ».

**Effet sur les volumes, trois scénarios rejoués jour par jour avec le vrai moteur** (fin avril 2027, le 30/04 est un vendredi, commandes passées chaque jour par le moteur, stock du lundi 26/04 à 8 h) :

| Scénario | Jeudi 29/04, volume proposé | Vendredi 30/04, volume proposé | Rupture (sans le correctif) | Rupture (avec la règle) |
|---|---|---|---|---|
| S1 : cuve 28 000 L, 3 500 L par jour, stock 8 000 L | 5 000 L, **10 000 L** après | 30 000 L (au-delà de la cuve, voir Q7), **28 000 L** après | dimanche 02/05, stock à −1 500 L | aucune, 3 500 L le dimanche soir |
| S2 : cuve 16 000 L, 3 500 L par jour, stock 8 000 L | 5 000 L, **10 000 L** après | 21 000 L, **16 000 L** après (plafond de la cuve) | dimanche 02/05, stock à −1 500 L | aucune, 3 500 L le dimanche soir |
| S3 : cuve 28 000 L, 2 500 L en semaine et 4 500 L le week-end, fin janvier 2027, stock 14 000 L | 5 000 L, **10 000 L** après (jeudi 28/01) | 30 000 L, **28 000 L** après (vendredi 29/01) | dimanche 31/01, stock à −2 500 L | aucune, 2 500 L le dimanche soir |

L'état affiché ne change pas (« moment idéal » le jeudi, « sécurité » le vendredi). **Hors fin de mois, 64 simulations (quatre débuts de mois, huit niveaux de stock, deux cuves) donnent exactement les mêmes volumes, états et stocks avant et après.**

**Ce qui ne change pas :** le mode fin de mois (5 jours, `viserCamionComplet = !modeFinDeMois`), la réserve d'un jour, l'arrondi (note du point 1 de la section 1), le minimum camion, le plafond de capacité, `ecartLivraisonOrdinaireMaxJours`, `creneauAvantPont`, la règle de DIR-4b (commande en cours datée), `optimiserCommandeMultiCarburant`, le régime « pont de mois ».

### Rejeu des dix scénarios de l'audit de Guardian (commentaire 8202063956)

Son script de simulation (stock de fin de jour, ordre à 8 h si l'état est « moment idéal » ou « sécurité », livraison le matin, camion complet hors fin de mois) est **relu et rejoué hors du dépôt** avec une variante DIR-4d ajoutée (la règle du volet 3 sur copie en mémoire ; les volets 1 et 2 ne changent aucun volume). Critères repris à l'identique : **rupture** = stock de fin de jour sous 0, **jours sous réserve** = stock de fin de jour sous 2 fois la moyenne vendue sur 28 jours. Moteur de `origin/production` au `427e9340` (Guardian a mesuré sur `5ea1f77c`).

| Scénario (cuve, ventes par jour) | production : jours de rupture / sous réserve | DIR-4d : jours de rupture / sous réserve |
|---|---|---|
| S1 (28 000 L, 3 500 L) | 0 / 2 | 0 / 2 |
| S2 (28 000 L, 2 000 L) | 0 / 1 | 0 / 1 |
| S3 (28 000 L, 6 000 L) | 0 / 8 | 0 / 8 |
| S4 (15 000 L, 3 500 L) | 2 / 13 | 2 / 13 |
| S5 (28 000 L, 3 000 L, week-end fort) | 0 / 2 | 0 / 2 |
| S6 (28 000 L, 3 500 L, station fermée les fériés) | 0 / 5 | 0 / 5 |
| S7 (28 000 L, 3 500 L, mai 2027) | 0 / 0 | 0 / 0 |
| S8 (28 000 L, 3 500 L, juillet 2027) | 0 / 0 | 0 / 0 |
| S9 (28 000 L, 3 500 L, fin avril, fériés 06 et 07/05) | **1 / 6** | **0 / 4** |
| S10 (12 000 L, 4 500 L) | 6 / 24 | 6 / 24 |

- **Mes chiffres pour la variante `production` sont ceux de Guardian** : ruptures en S4 (2 jours), S9 (1 jour) et S10 (6 jours), aucune ailleurs. Aucun écart à expliquer. La base diffère (`427e9340` contre `5ea1f77c`), pas les fonctions de commande.
- **DIR-4d ne change que S9** : la rupture du week-end de fin avril disparaît (la commande du jeudi 29/04 passe de 5 000 à 9 000 L), les jours sous réserve passent de 6 à 4. Nombre de commandes et litres commandés au total identiques dans les dix scénarios (par exemple S9 : 7 commandes, 98 000 L dans les deux variantes) : la règle déplace des litres, elle n'en ajoute pas sur la période.
- S9 avec le 1er mai férié ajouté (limite signalée par Guardian) : mêmes chiffres, 1 / 6 puis 0 / 4.
- **S4 et S10 gardent leurs ruptures** : la cuve (15 000 L et 12 000 L) ne permet pas de couvrir le pont ; aucun volume ne l'évite. C'est exactement ce que les volets 1 et 2 doivent dire : un message, pas une commande de plus. À vérifier par l'épreuve de la section suivante, qui devra les voir signalés.
- À titre de comparaison, la variante DIR-4c de Guardian améliore S6 (jours sous réserve de 5 à 1) et pas S9 : DIR-4d ne traite pas S6 (station fermée les fériés), qui reste sous la réserve sans rupture.
- Le script lui-même reste **hors du dépôt** ; l'épreuve de la section suivante le réécrira, sans le copier tel quel.

## 5. Épreuve de non-régression demandée (décrite, non écrite)

Fichier prévu : `test_commande_carburant_simulation_jour_par_jour_<date>.js`. Elle **rejoue le vrai moteur jour par jour**, comme le ferait le gérant : chaque jour à 8 h, évaluation, commande du volume proposé livrée à la date du scénario, ventes du jour retirées du stock, stock jamais négatif, rupture notée la première fois que les ventes dépassent le stock. Indépendante d'origin/production et de l'horloge (dates fixes, valeurs fictives).

- **Scénarios (chacun sur plusieurs semaines) :** Noël et Nouvel An (25/12 et 01/01 fériés, pont de 4 jours par une fermeture saisie) ; Pentecôte (lundi férié) ; fin de mois avec week-end (S1, S2, S3 ci-dessus, plus un mois de 30 jours et février) ; petite cuve (12 000 L à 16 000 L) ; ventes fortes le week-end ; station fermée les jours fériés (ventes nulles, aucune livraison).
- **Critère de rupture, en deux temps :** (a) si la cuve **permet physiquement** de tenir (stock maximal de la cuve et ventes cumulées sur le pont : besoin de pont inférieur à la cuve), alors **aucune rupture n'est acceptée** ; (b) sinon, le moteur doit avoir affiché le message du volet 1 (ou du volet 2) **au plus tard le jour conseillé ou le dernier créneau**, avec X et la date. Une rupture sans message est un échec.
- **Mutants prévus, un par épreuve :** règle du week-end de fin de mois retirée ; seuil remis à l'écart ordinaire ; message du volet 1 absent ; manque arrondi au millier inférieur ; message du volet 2 absent ; capacité non plafonnée à la limite de remplissage (Q7) ; réserve de fin de mois portée à 2 jours ; règle appliquée hors fin de mois.
- **Rôle :** tout futur changement du moteur de commande devra passer cette épreuve ; elle est ajoutée à la liste des épreuves de moteur de Guardian.
La simulation de Guardian (script cité dans son commentaire) serait utile pour comparer ligne à ligne avec la mienne : à lui demander par le coordinateur.

## 6. Maquette

`docs/conception/maquettes/dir4d-messages-couverture-2026-12-30.html`, générée par `dir4d-generer-maquette.js` à partir de `dir4d-calculs.js` (qui charge le vrai moteur ; le générateur échoue si un cas ne produit pas le message attendu). Trois cartes : message 1, message 2a, message 2b ; Nuit et Jour ; 390 px et 1 280 px ; jetons de la charte seulement. Mesures dans un navigateur (Chromium) : quatre cadres, **aucun débordement horizontal** (390 px : 1 008 px de haut ; 1 280 px : 855 px de haut). Le CSS de la page réelle n'est pas utilisé : la maquette reprend les jetons, pas les classes de `NEXUS-Carburants-Pilotage-v1.html`.

## 7. Risque et retour arrière

- **Volets 1 et 2** : champs additifs et lignes d'affichage, aucun volume ni état modifié. Risque : un message qui inquiète à tort si B est surestimé (stock prévu négatif, Q7). Retour arrière : retirer les champs et les lignes.
- **Volet 3** : **changement de calcul**, seulement en fin de mois (5 jours par mois) et seulement pour un écart de 2 jours ou plus. Les volumes du jeudi et du vendredi d'une fin de mois augmentent (jeudi : +5 000 L dans les trois scénarios), donc du stock immobilisé plus haut le week-end ; c'est voulu (pas de rupture), l'argent est celui du gérant. **Lot à part, GO propre.** Retour arrière : une ligne du moteur (le seuil).
- Pages et versions : `nexus-carburant-commande-moteur.js` est chargé par NEXUS-Brief-v1.html et NEXUS-Carburants-Pilotage-v1.html (aucune page gelée) : `?v=` à bumper sur les deux ; la page Pilotage change pour les messages.

## 8. Questions pour le gérant (avec recommandation)

- **Q1.** Le manque X est-il arrondi au millier supérieur ? Recommandation : oui, comme les compartiments du camion.
- **Q2.** Le message 1 vaut-il aussi le jour conseillé (veille du dernier créneau) ? Recommandation : oui, c'est le jour où l'on peut encore agir.
- **Q3.** Le volet 3 s'applique-t-il aussi quand le prochain jour sans livraison est un jour férié isolé en milieu de semaine (écart de 2 jours) ? Recommandation : oui, c'est la même règle (écart supérieur à la réserve).
- **Q4.** Fin de mois sur 5 jours : garder ce seuil (`JOURS_FIN_MOIS`) ? Recommandation : oui, sans y toucher.
- **Q5.** Le message 2 remplace-t-il le motif générique « Même optimisé… » ? Recommandation : oui, pour ne pas dire deux fois la même chose.
- **Q6.** « Prochaine possibilité » : 14 jours de recherche au plus, au-delà « aucune possibilité dans les 14 jours » ? Recommandation : oui.
- **Q7.** Capacité gonflée quand le stock prévu est négatif (section 1) : la plafonner à la limite de remplissage dans le moteur, dans un lot séparé ? Recommandation : oui, après ce lot ; ce lot ne la plafonne que pour les messages.
- **Q8.** L'épreuve jour par jour devient-elle obligatoire pour tout changement du moteur de commande ? Recommandation : oui.

## 9. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu au `427e9340`) : moteur l.143, 150, 463, 507 à 508, 788, 866, 958, 1377, 1396, 1404, 1496 à 1521, 1691 ; couche données l.837 à 839 ; page l.2776 à 2786 et l.3008 ; existence du motif générique « Même optimisé… » ; absence de « Couverture du pont » dans le dépôt.
- **VÉRIFIÉ** (rejoué, vrai moteur de production, jour par jour, règle du volet 3 sur copie en mémoire) : S1, S2, S3 avant et après ; 64 simulations hors fin de mois identiques ; fin de mois avec lundi férié sans différence ; cas 1, 2a, 2b ; capacité au-delà de la cuve (30 000 L pour 28 000 L).
- **VÉRIFIÉ** (navigateur) : pas de débordement horizontal de la maquette à 390 et 1 280 px, Nuit et Jour.
- **DÉCLARÉ, non prouvé** : l'effet sur des historiques réels (aucune lecture de base) ; GO et GNR (seul le SP95 est rejoué) ; plusieurs carburants à la fois (le plafond camion partagé change le partage des litres) ; le contraste des textes en rouge en Jour (jetons de la charte, non mesuré) ; le rendu avec le CSS réel de la page ; la valeur de `JOURS_FIN_MOIS` et de la réserve de fin de mois d'une station réelle (valeurs par défaut du code supposées, la table de configuration n'est pas lue) ; le calcul de « prochaine possibilité » quand la livraison suivante dépend d'une fermeture non encore saisie ; la copie en mémoire du volet 3 utilise `dateEffective` pour tester la fin de mois, alors que la réserve utilise la date de commande : l'écart n'existe qu'une commande passée après la coupure le dernier jour d'un mois (à trancher au codage).
