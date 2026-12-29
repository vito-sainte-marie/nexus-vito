# Carburants : carte « Prochaine commande », fiche de conception DIR-4

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 « Budget du premier écran », section 7 fiche courte, 12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : DIR-4 du plan « Direction d'exploitation » (commentaire 8169622738 de Guardian, transmis par le gérant le 28/12 à 20 h 47). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base, aucun outil Supabase n'a servi. Le code viendra après la revue de Guardian, sur « go code » du gérant.

**Mise à jour du 29/12 (version 2)**, après les décisions du gérant relayées par Guardian (commentaires 8182508234 et 8182407445) : **Q3 tranchée** : plafond de 30 jours, au-delà la carte affiche « marge confortable » sans nombre ; calcul suspendu : marge masquée. **Q1** : afficher toutes les commandes en cours. **Q4 acceptée** : plus de « Rien à faire » seul à côté d'un carburant suspendu. **Q7** : constat noté, lot séparé, rien dans DIR-4. Les sections 4.2, 4.4, 6 et 8 et la maquette sont mises à jour ; les lignes de code n'ont pas bougé (relues au `a941e408`).

**Mise à jour du 29/12 (version 3)**, après les arbitrages du gérant relayés par Guardian (commentaire 8184447206, point DIR-4) : (1) la carte dit **quelle commande le calcul compte**, et toute commande affichée mais non comptée le dit en clair (section 4.2) ; (2) la maquette montre le **cas où le fournisseur ne confirme pas** la livraison du 1er janvier, férié dans le calendrier de la station, et la fiche dit ce que le moteur permet aujourd'hui pour ce calcul (section 4.7, **à lire avant tout code**) ; (3) un jaugeage corrigé **nomme la cuve** (section 4.5) ; (4) « marge confortable » est **réservé à une marge calculée au-delà de 30 jours**, une consommation absente ou nulle donne « Marge non calculable » (section 4.4, épreuves 12 et 12 bis). Aucune règle du moteur ne change. Lignes de code relues sur `origin/production`.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt, sans ce skill.

Toutes les lignes citées sont relues sur `origin/production` au `ea09360a`, jamais de mémoire. Les valeurs de la maquette sont fictives (« Station A (fictive) »). Le quatrième point de DIR-4 (exceptions `jourSemaine` au clic sur « Jours en baisse ») est déjà corrigé dans la PR 759, hors de ce lot.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, qui décident si une commande de carburant doit partir.
2. **Besoin principal** : savoir d'abord ce qui est déjà commandé et quand ça arrive, puis ce qu'il reste à commander, sans contradiction entre les mots affichés.
3. **Trois informations à comprendre en premier** :
   1. la commande déjà en cours : volumes, date de livraison, et si le fournisseur l'a confirmée ;
   2. le complément proposé, avec une seule consigne datée ;
   3. quand le calcul est suspendu, qu'il l'est, sans chiffre de marge.
4. **Actions possibles** : celles qui existent déjà (préparer la commande, voir la fiche de commande, ouvrir Verify pour une proposition à confirmer). Aucune action nouvelle.
5. **Canevas** : la carte existante `commande-carte` de `NEXUS-Carburants-Pilotage-v1.html` (assemblage l.3080-3105). On réordonne et on retire des doublons. Pas de nouvelle carte, pas de nouvelle page.
6. **Composants réutilisés** : `.commande-carte`, `.commande-ligne-detail`, `.section-note`, `.commande-reco-principale`, `NexusBadgeEtat` (états et libellés existants). Dates : `formaterDateFrLongue` (l.1560, ajoutée par #754) et `formaterDateHeureFr` (l.1583). Aucun composant nouveau.
7. **Réservé aux détails** : le détail par carburant, la marge en jours, la fiabilité, la source de l'ancre : derrière « Voir les calculs », comme aujourd'hui.
8. **Premier écran** : à 375 × 812 comme à 1 280 × 800, la carte s'ouvre sur le bloc « Commande en cours » (s'il y en a une), puis le complément et sa consigne. Position réelle dans la page : non mesurée (la maquette n'a pas l'en-tête de Carburants Performance).
9. **États** : commande en cours confirmée, commande en cours à vérifier, aucune commande en cours, calcul suspendu, relevé corrigé. Détail section 4.
10. **Exceptions à la charte** : aucune.
11. **Maquette** : `docs/conception/maquettes/dir4-prochaine-commande-2026-12-29.html` (390 et 1 280 px, Nuit et Jour).

## 2. Ce qui est déjà en place : ne pas le refaire

Le moteur de commande a reçu trois lots récents. Ce lot n'y touche pas.

| PR | Ce qu'elle fait déjà | Fichier |
| --- | --- | --- |
| #747 | avant un pont, le besoin couvre jusqu'à la livraison suivante (le besoin ne tombe plus à 0 le seul jour où il faut commander) | `nexus-carburant-commande-moteur.js` |
| #749 | complétion vers le minimum camion entre tous les carburants urgents | `nexus-carburant-commande-moteur.js` |
| #751 | dernier créneau avant un pont et fermetures de la station | moteur de commande, données, migration des fermetures |

Rien dans DIR-4 ne change un besoin, un volume, une échéance ou une règle de complétion. DIR-4 est une affaire d'**affichage** : l'ordre des blocs, le nombre de consignes, le moment où une marge peut s'afficher, la date affichée d'un relevé. Un seul calcul, une seule voix : aucun calcul n'est ajouté dans la page.

## 3. Constat dans le code (VÉRIFIÉ, fichier, ligne)

### 3.1 La commande en cours n'est pas visible, et le lecteur ne la voit qu'en note repliée

- **Lecture** : `chargerCommandeEnCoursParCarburant` lit `carburant_commandes` aux statuts `validee`, `modifiee`, `confirmee_fournisseur`, `hors_nexus` (`nexus-carburants-p0-fixes.js` l.373-398, qui remplace celle de `nexus-carburant-commande-donnees-core.js` l.233-236). Elle ne garde, **par carburant, que la plus récente** (`if (parCarburant[c]) return;`, l.388, sur un tri `proposee_le` décroissant) et expose `{ commandeId, volumeL, livraisonPrevueLe, statut }`.
- **Origine et confirmation, déjà en base** : une commande passée hors de NEXUS s'enregistre avec `statut: 'hors_nexus', source: 'hors_nexus'` (`nexus-carburant-commande-donnees-core.js` l.958). La confirmation fournisseur passe le statut à `confirmee_fournisseur` et pose `confirmee_fournisseur_par`, `confirmee_fournisseur_le`, `reference_fournisseur` (même fichier, l.977-978). Donc « confirmation fournisseur à vérifier » = commande en cours dont le statut n'est pas `confirmee_fournisseur`. Aucune donnée nouvelle.
- **Passage au calcul** : `commandeEnCours` entre dans le moteur (`integrerCommandeEnCours`, `nexus-carburant-commande-moteur.js` l.472 ; `commandesEnCoursVolumeL`, l.592) et revient sur chaque carburant (`commandeEnCours`, `nexus-carburant-commande-donnees-core.js` l.742).
- **Affichage aujourd'hui** : une seule phrase, `'Commande déjà en cours intégrée.'` (`NEXUS-Carburants-Pilotage-v1.html` l.2751), rangée dans `fiabiliteTxt`, donc dans le corps « Voir les calculs » (l.3098-3103), qui n'est ouvert d'office que si un carburant n'est pas fiable (`detailsAutoOuverts`, l.3081). Ni volume, ni date de livraison, ni statut ne sont écrits.
- **Ordre de la carte aujourd'hui** (l.3082-3104) : en-tête et état, causes à confirmer, objectif de régime, bloc pont, « Commande recommandée », dates (à commander, livraison prévue), notes de distinction et d'ancre, bloc Verify, « pourquoi », bouton, « Voir les calculs ».

### 3.2 Plusieurs consignes, plusieurs dates

La carte porte aujourd'hui, selon l'état, jusqu'à quatre formulations d'une même action :
- la consigne `Commande à passer aujourd'hui` (`consigneCommandeAujourdhui`, l.2349-2351) à côté du badge d'état ;
- la ligne `À commander <jour date> avant <heure>` (`dateLimiteTxt`, l.2701-2702, ou `Commande de transition ...` en régime de transition) ;
- `Commande recommandée : <volumes>` (`recoTxt`, l.2916-2919, affiché l.3090) ;
- le bloc pont, avec son jour conseillé et son dernier créneau (`construireBlocPontHTML`, l.2598 et suivantes).
Elles viennent toutes du même calcul. Elles sont justes, mais le lecteur n'a pas une seule date à retenir.

### 3.3 La marge en jours et « Calcul suspendu »

- **Origine du chiffre** : `margeJours = margeL / consommationMoyenneJour` si la consommation est « vraie » au sens JavaScript (`nexus-carburant-commande-moteur.js` l.621). Une consommation proche de zéro mais positive donne un nombre de jours énorme. Le seuil « confortable » du moteur est de 5 jours (`SEUIL_MARGE_JOURS_CONFORTABLE = 5`, l.714) : au-delà, le nombre exact n'apprend rien.
- **Affichage** : `(${sc.margeJours.toFixed(1)} j)` dans la ligne de projection de chaque carburant (`NEXUS-Carburants-Pilotage-v1.html` l.2843-2845). Il est masqué seulement quand le **carburant** est `non_calculable` (`donneesInsuffisantes`, l.2852 et suivantes).
- **« Calcul suspendu »** vient d'un **autre** champ : le niveau de fiabilité du carburant (`detailConfiance.niveau`, libellé `Calcul suspendu` pour `non_calculable`, l.2424-2426, affiché par `construireBlocFiabilite` dans la ligne du carburant). Le badge « Rien à faire » vient de l'**état** du carburant (`confortable`, l.2305).
- **Conséquence lue dans le code** : un carburant peut avoir un état calculé (`confortable`, donc « Rien à faire », et une marge) tout en ayant un niveau de fiabilité `non_calculable` (donc « Calcul suspendu »). Rien ne retient alors la marge. C'est l'écart que Guardian a vu à l'écran.
- **Non prouvé ici** : l'origine exacte des « plusieurs milliers de jours » sur la page réelle. Le code montre la division par une consommation quelconque, il ne dit pas quelle valeur l'a produite (aucune lecture de données). Les règles de la section 5 masquent le chiffre dans tous les cas où il ne devrait pas servir, sans avoir besoin de cette valeur.

### 3.4 Un relevé corrigé affiche l'heure de la correction comme heure de la mesure

- **Ce que la carte affiche** : `Jaugeage <jour à heure> <volume>` (`NEXUS-Carburants-Pilotage-v1.html` l.2818), avec `jaugeageOuvertureLe`, lu dans `carburant_releves.mesure_le` (`nexus-carburant-commande-donnees-core.js` l.395 et l.485).
- **Ce que fait une correction** : sur l'écran manager (`NEXUS-Carburants-v1.html` l.900), chaque enregistrement pose `mesure_le: new Date().toISOString()`, avec ce commentaire : « aucun champ d'heure dédié sur ce parcours manager, donc meilleure approximation disponible (l'instant de l'enregistrement lui-même) ». Une correction remplace donc `mesure_le` par l'heure de la correction. La carte écrit alors « Jaugeage ... à 09:10 » alors que la mesure physique date de 05:52.
- **Où vit l'autre heure** : chaque écriture est conservée dans `carburant_releve_versions` (append-only, migration `20260817162024_carburant_releve_versions_sprint_c1_preuve.sql`). La version 1 porte `type_version = 'saisie_initiale'` et les corrections `correction_manager` (contrainte l.23, motif obligatoire l.41-42), avec `mesure_le` (migration `20260821200912_carburant_chaine_temporelle_mesure_le.sql` l.20-21) et `cree_le`. La lecture est ouverte aux employés du site (politique `select_carburant_releve_versions`, l.50). Aucune migration n'est nécessaire.
- **Aucune lecture de ces versions** n'existe pour la carte aujourd'hui (recherche dans les `.js` et `.html` hors tests : les seules lectures de la table sont des écritures de preuve).
- **Point à signaler** : `mesure_le` écrasé par la correction sert aussi de fin de fenêtre de ventes (`NEXUS-Carburants-v1.html` l.966-975 : `fenetre_fin` recalculée avec cette valeur). C'est le calcul, hors de ce lot. Voir question Q7.

## 4. Ce qui change à l'écran, avec les textes exacts

### 4.1 Ordre de la carte

1. en-tête et état (inchangés) ;
2. **bloc « Commande en cours »** (nouveau en tête, s'il existe une commande en cours) ;
3. **complément proposé, avec une seule consigne datée** ;
4. causes à confirmer, bloc pont, notes, « pourquoi », bouton (inchangés, dans leur ordre actuel) ;
5. « Voir les calculs » (détail par carburant, marge, fiabilité).

### 4.2 Bloc « Commande en cours »

Une ligne par commande en cours, **toutes** les commandes en cours (décision Q1) : un carburant peut en avoir plusieurs, la lecture actuelle n'en garde qu'une (section 3.1) et change dans le lot de code, sans changer ce que le moteur compte.

**Quelle commande le calcul compte (version 3).** Le moteur ajoute au stock prévu le volume de la commande en cours qu'il retient, **même sans confirmation du fournisseur** (`livraisonsIntermediaires: commandesEnCoursVolumeL`, `nexus-carburant-commande-moteur.js` l.592 ; valeur passée par `nexus-carburant-commande-donnees-core.js` l.731). Il n'en retient **qu'une par carburant** : la plus récente par `proposee_le` (`nexus-carburants-p0-fixes.js` l.388). La carte ne peut donc pas laisser croire que toutes les commandes affichées pèsent dans le calcul :
- chaque ligne de commande se termine par **« Comptée dans le calcul »** ou par **« Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant. »** ;
- le texte de tête de la carte nomme la commande comptée, avec la livraison qu'elle attend. Exemple, valeurs fictives : « À vérifier auprès du fournisseur : livraison du 1er janvier / Le calcul inclut les 8 000 L de SP95 déjà commandés. / Complément proposé : 5 000 L de SP95 / À commander lundi 4 janvier avant 11:00. » ;
- quand la commande comptée est confirmée par le fournisseur, la première ligne de tête est remplacée par « Livraison confirmée du 1er janvier » et la phrase « Le calcul inclut ... » reste ;
- le volume et la date de la phrase de tête viennent des mêmes champs que la ligne de la commande comptée (une seule source, jamais deux textes à écrire). Textes, valeurs fictives :

| État | Texte |
| --- | --- |
| titre | « Commande en cours » |
| volumes | « GO 12 000 L, SP95 8 000 L » |
| livraison | « Livraison prévue vendredi 1er janvier » |
| origine | « Commande passée hors NEXUS » ou « Commande validée dans NEXUS » |
| non confirmée | « Confirmation fournisseur à vérifier » |
| confirmée | « Confirmée par le fournisseur le 29/12 à 10:15 » |
| pas de date de livraison connue | « Livraison : date à préciser » |
| aucune commande en cours | le bloc n'est pas affiché |

La date de livraison et l'heure viennent de `livraison_prevue_le` et `confirmee_fournisseur_le`, déjà lues ou lisibles (section 3.1). Le texte ne dit jamais « commande reçue » : la réception reste un autre événement.

### 4.3 Complément proposé et consigne unique

- avec complément : « Complément proposé : 5 000 L de SP95 » puis **une seule** consigne : « À commander lundi 4 janvier avant 11:00 » ;
- sans complément : « Aucun complément à commander pour l'instant. » (aucune consigne) ;
- la consigne reprend la date et l'heure déjà calculées (`dateLimiteTxt`). Les autres formulations de la section 3.2 ne s'affichent plus en doublon : « Commande recommandée » devient « Complément proposé » quand une commande est en cours, le badge `Commande à passer aujourd'hui` n'apparaît que si la consigne unique dit aujourd'hui, le bloc pont garde son contenu mais ne répète pas la date de la consigne.
- si le complément dépend d'un point à confirmer, les causes existantes (`causesAConfirmerHTML`) restent affichées telles quelles.

### 4.4 Marge masquée quand le calcul est suspendu

La marge en jours (`(6,4 j)`) ne s'affiche que si **toutes** ces conditions sont vraies pour le carburant :
1. son état n'est pas `non_calculable` (règle actuelle) ;
2. son niveau de fiabilité n'est pas `non_calculable` (nouveau : ce que « Calcul suspendu » veut dire) ;
3. l'état de confirmation global n'est pas `calcul_impossible` (`etatConfirmationDe`, l.2344) ;
4. la marge est un nombre fini (sinon « Marge non calculable », sauf calcul suspendu : marge masquée) ;

**Plafond (Q3, décidé) et marge non calculable (version 3)** : de 0 à 30 jours inclus, le nombre s'affiche (« 6,4 j ») ; **au-dessus de 30 jours**, la carte affiche « marge confortable » **sans nombre**. Ce texte est **réservé à une marge calculée** : il n'est jamais écrit parce que la consommation manque. Quand la marge en jours est absente, c'est que la consommation est absente ou nulle (`margeJours = (margeL != null && consommationMoyenneJour) ? margeL / consommationMoyenneJour : null`, `nexus-carburant-commande-moteur.js` l.621, donc `null`, jamais « Infinity ») : la carte affiche **« Marge non calculable »**. Carburant suspendu : marge masquée, sans changement (« Marge non affichée : calcul suspendu. »), la suspension passe avant tout. Le plafond est une constante nommée de l'affichage ; le seuil de 5 jours du moteur (`SEUIL_MARGE_JOURS_CONFORTABLE`, état « confortable ») n'est pas modifié. Marge négative ou nulle : nombre affiché tel quel (le carburant est déjà en alerte).

Quand elle est masquée : « Marge non affichée : calcul suspendu. » (la raison existante du carburant, `non évalué, données insuffisantes pour ce carburant`, reste affichée.) Le badge global « Rien à faire » ne s'affiche pas seul à côté d'un « Calcul suspendu » (Q4, acceptée) : le badge devient « À confirmer » avec la cause existante.

### 4.5 Relevé corrigé : deux heures

- relevé corrigé : « Jaugeage GO mesuré le 28/12 à 05:52, corrigé le 28/12 à 09:10 : 18 400 L » (version 3 : la ligne **nomme la cuve corrigée**, ici le GO ; le nom du carburant vient du relevé lu, jamais d'un texte écrit à la main dans la page) ;
- relevé non corrigé : « Jaugeage GO 28/12 à 05:52 : 18 400 L » avec le même nom, pour que les deux lignes se lisent de la même façon.
« Mesuré » vient de la version 1 (`saisie_initiale`), « corrigé » de la dernière version `correction_manager` (`cree_le`). Le motif de la correction reste dans le détail, pas sur la carte. Si la version 1 manque (relevé antérieur à la table), on écrit « Jaugeage GO corrigé le 28/12 à 09:10 », sans inventer d'heure de mesure.

### 4.6 États (référentiel 12.3)

| État | Où il s'applique | Texte |
| --- | --- | --- |
| Mesuré | volumes et date de la commande en cours, heure de confirmation, heure de mesure du relevé | voir ci-dessus |
| Estimé | marge en jours, complément proposé | texte existant, sous « Voir les calculs » |
| Non disponible | marge d'un calcul suspendu, date de livraison inconnue, heure de mesure d'un relevé sans version 1 | « Marge non affichée : calcul suspendu. », « Livraison : date à préciser » |
| Chargement | lecture des commandes ou des versions en cours | bloc absent, jamais un faux « aucune commande » |
| Erreur | lecture des versions en échec | la carte garde l'ancienne ligne de jaugeage, sans correction affichée |

Une lecture des commandes en échec n'affiche jamais « aucune commande en cours » : ce serait dire qu'il n'y en a pas alors qu'on ne sait pas. La lecture actuelle rend `{}` sur erreur (`nexus-carburants-p0-fixes.js` l.383-386, avec un `console.error`) : la fiche demande de distinguer ce cas (question Q6).

### 4.7 Le fournisseur ne confirme pas la livraison (version 3)

**Maquette** : un bloc « Si le fournisseur ne confirme pas la livraison du 1er janvier (férié dans le calendrier de la station) » montre le complément et la date limite **calculés sans la commande**. Valeurs fictives : « Calcul refait sans les 8 000 L de SP95 : complément de 13 000 L de SP95. À commander mercredi 30 décembre avant 11:00. Vous ne pouvez pas attendre lundi 4 janvier. » Le manager voit ainsi s'il peut attendre lundi ou non.

**Ce que le moteur permet aujourd'hui (lu, fichier et ligne)** :
- `evaluerCarburant` est une fonction pure, qui reçoit le volume de commande en cours en argument (`commandeEnCoursVolumeL`, `nexus-carburant-commande-moteur.js` l.1450 et l.1461). Le chargeur l'appelle **une seule fois** par carburant, avec le volume de la commande retenue (`nexus-carburant-commande-donnees-core.js` l.728-731).
- Calculer « sans la commande » revient donc à appeler la même fonction avec un volume de 0 : **aucune règle du moteur ne change**, aucun fichier du moteur n'est modifié.
- **Mais cela ne se fait pas aujourd'hui** : le résultat sans commande n'existe nulle part, et le chargeur ne le produit pas. Il faut un **second appel** dans le chargeur (`nexus-carburant-commande-donnees-core.js`, à côté de l.728), qui n'a lieu que pour un carburant dont la commande comptée n'est pas confirmée par le fournisseur, et qui expose le résultat sous un second nom (`evaluationSansCommande`). La page n'écrit aucune formule, elle affiche ce résultat.
- Le jour férié n'est pas un cas particulier du moteur : la date limite sans commande est calculée avec `joursFeriesISO` et `joursFermesISO` déjà passés à l'appel (même l.728-730), comme la date avec commande.

**À dire avant tout code** : cet état exige donc **un second calcul**, qui n'est pas dans le lot tel qu'il est écrit dans la section 7. Ce n'est pas une règle nouvelle, mais c'est un changement du chargeur, donc de la **valeur rendue** aux écrans qui lisent `evaluationsParCarburant`. Le lot de code peut l'ajouter sans toucher aux champs existants (champ nouveau seulement) ; si Guardian préfère que le chargeur ne bouge pas, l'état reste un texte sans chiffre (« Si le fournisseur ne confirme pas, recalculez sans la commande ») et la question « puis-je attendre lundi ? » n'a pas de réponse chiffrée. Voir question Q10.

## 5. Un seul calcul : ce qui reste côté page

Aucune règle n'est ajoutée à la page. Les trois décisions d'affichage (« confirmation à vérifier », « marge affichable », « relevé corrigé ») sont des **fonctions pures** nouvelles dans un petit module testé (nom proposé : `nexus-carburant-commande-affichage.js`, sans lecture ni écriture), que la page appelle. Elles ne lisent que des champs déjà calculés ou lus (statut, `margeJours`, `detailConfiance.niveau`, `etatConfirmationCommande`, versions). Le moteur de commande n'est pas modifié, sa version `?v=` ne bouge pas.

## 6. Tests à écrire dans le lot de code (listés, non écrits)

Fichier prévu : `test_dir4_prochaine_commande_<date>.js`. Un mutant par cas (référentiel 12.10).

**Commande en cours d'abord**
1. commande hors NEXUS en cours : le bloc « Commande en cours » est avant « Complément proposé » dans l'ordre du DOM, avec volumes, date de livraison et « Confirmation fournisseur à vérifier ». (mutant : bloc placé après le complément)
2. statut `validee` ou `modifiee` : « à vérifier » ; statut `confirmee_fournisseur` : « Confirmée par le fournisseur le … à … », sans « à vérifier ». (mutant : `hors_nexus` seul traité comme à vérifier)
3. aucune commande en cours : aucun bloc. (mutant : bloc vide affiché)
4. lecture des commandes en erreur : pas de « aucune commande ». (mutant : erreur traitée comme liste vide)
5. date de livraison absente : « Livraison : date à préciser ». (mutant : date du jour inventée)
6. deux commandes en cours pour deux carburants, **et** deux commandes pour un même carburant : toutes les lignes affichées (Q1). (mutants : une seule ligne ; seule la plus récente par carburant)
6 bis. le volume et la date envoyés au moteur sont inchangés par la lecture de toutes les commandes (le moteur continue de compter ce qu'il comptait). (mutant : le moteur reçoit la somme des lignes affichées)

**Une seule consigne datée**
7. avec complément : exactement une consigne « À commander ... avant ... » ; les autres formulations ne répètent pas la date. (mutant : la ligne « Commande recommandée » reprend la date)
8. sans complément : « Aucun complément à commander pour l'instant. », aucune consigne. (mutant : consigne affichée malgré un complément nul)
9. le calcul est inchangé : volumes et dates identiques avant et après, sur un jeu de cas figé du moteur. (mutant : un volume modifié dans l'affichage)

**Marge masquée**
10. carburant à fiabilité `non_calculable` mais état calculé : pas de marge, « Marge non affichée : calcul suspendu. ». (mutant : seul l'état est testé, comme aujourd'hui)
11. état de confirmation global `calcul_impossible` : aucune marge. (mutant : condition retirée)
12. marge calculée supérieure à 30 jours : pas de nombre, « marge confortable » ; 30,0 jours exactement : « 30,0 j » affiché ; 30,1 jours : « marge confortable » ; marge absente (consommation absente ou nulle, `margeJours` à `null`) : « Marge non calculable », jamais « marge confortable », « Infinity » ni « NaN ». (mutants : plafond retiré, « 4 312,0 j » réapparaît ; borne à 29 ; comparaison `>=` au lieu de `>` ; **« marge confortable » remis sur une consommation absente** ; idem sur une consommation nulle)
12 bis. carburant suspendu avec une marge supérieure à 30 jours, ou avec une consommation absente : marge masquée (« Marge non affichée : calcul suspendu. »), ni « marge confortable » ni « Marge non calculable ». (mutants : plafond testé avant la suspension ; « marge confortable » remis sur une consommation absente d'un carburant suspendu)
13. marge normale (6,4) avec calcul fiable : affichée avec une décimale et la virgule. (mutant : point décimal)
14. « Rien à faire » et « Calcul suspendu » jamais côte à côte (Q4) : un carburant suspendu fait afficher « À confirmer » avec sa cause, jamais « Rien à faire » seul. (mutant : les deux affichés)
14 bis. Q7 : aucun fichier ni fonction du calcul des ventes ni de l'écriture de `mesure_le` n'est modifié par le lot (empreintes figées de `NEXUS-Carburants-v1.html` hors zone d'affichage). (mutant : `mesure_le` conservé à la correction)

**Commande comptée et non confirmation (version 3)**
23. deux commandes SP95 en cours : la plus récente porte « Comptée dans le calcul », l'autre « Non comptée : ... » ; la phrase de tête cite le volume de la comptée. (mutant : les deux marquées comptées ; phrase de tête citant la plus ancienne)
24. commande comptée non confirmée : « À vérifier auprès du fournisseur : livraison du ... » ; confirmée : « Livraison confirmée du ... ». (mutant : texte « à vérifier » conservé après confirmation)
25. état de non-confirmation : le complément et la date limite affichés sont ceux du second appel du moteur à volume 0, jamais une soustraction dans la page. (mutant : la page retranche le volume elle-même)
26. second appel absent (lot refusé) : aucun chiffre inventé, texte sans chiffre. (mutant : chiffre du calcul avec commande recopié)

**Relevé corrigé**
15. version 1 et une correction : « Jaugeage GO mesuré le ... à ..., corrigé le ... à ... », la cuve nommée, deux heures distinctes ; une correction sur le SP95 nomme le SP95. (mutants : cuve non nommée ; nom de cuve figé dans la page) (mutant : heure de correction affichée comme mesure, comportement actuel)
16. relevé non corrigé : texte actuel inchangé. (mutant : mention de correction ajoutée)
17. plusieurs corrections : la dernière est affichée. (mutant : la première)
18. version 1 absente : pas d'heure de mesure inventée. (mutant : heure de mesure recopiée de la correction)
19. lecture des versions en échec : l'ancienne ligne, sans correction. (mutant : erreur levée jusqu'à la page)

**Banc navigateur**
20. à 390 et 1 280 px, Nuit et Jour : pas de défilement horizontal, cibles de 44 px, contraste 4,5 : 1, aucune exception de page, y compris au clic sur chaque bouton de la carte. (mutant : bloc plus large que la carte)
21. un seul calcul : aucune formule de volume, de date de livraison ou de marge dans la page ; elle appelle les fonctions pures. (mutant : division recopiée dans la page)
22. moteur de commande inchangé : empreintes figées de `nexus-carburant-commande-moteur.js` et de ses exports. (mutant : une ligne du moteur modifiée)

## 7. Plan du code futur (non écrit)

- **Sous réserve de la section 4.7** : un champ `evaluationSansCommande` ajouté par le chargeur (second appel, volume 0), sans modifier le moteur ni les champs existants.

- Nouveau : le petit module pur d'affichage et son test.
- `NEXUS-Carburants-Pilotage-v1.html` : réordonner l'assemblage (l.3082-3104), appeler le module, lire les versions du relevé du jour (une lecture par ouverture de carte).
- `?v=` du module et de la page bumpés. Aucune migration. Aucune page gelée touchée.
- Périmètre figé : le moteur de commande, la migration des fermetures, les pages d'inventaire et la page `NEXUS-Carburants-v1.html` (saisie du relevé) ne sont pas modifiés par ce lot.

## 8. Questions ouvertes (avec recommandation)

- **Q1 (décidée le 29/12) : toutes les commandes en cours.** Aujourd'hui seule la plus récente par carburant est lue (section 3.1). Une ligne par commande dans le bloc, sans changer ce que le moteur compte, qui reste inchangé.
- **Q2. « À vérifier » pour un statut `validee` aussi ?** Recommandation : oui, tout statut sauf `confirmee_fournisseur`. Une commande validée dans NEXUS n'est pas confirmée par le fournisseur.
- **Q3 (décidée le 29/12) : plafond de 30 jours.** Au-delà, « marge confortable » sans nombre ; calcul suspendu : marge masquée (section 4.4). La valeur n'a pas été mesurée sur l'historique d'une station (aucune lecture de données faite).
- **Q4 (acceptée le 29/12) : plus de « Rien à faire » seul à côté d'un carburant suspendu.** Le badge devient « À confirmer » avec la cause (états `proposition_a_confirmer` et `calcul_impossible`, l.2299 et l.3000-3011).
- **Q5. Texte de la consigne en régime de transition de fin de mois.** Recommandation : garder « Commande de transition ... » dans la consigne unique (c'est la même ligne, `dateLimiteTxt`).
- **Q6. Lecture des commandes en erreur.** Aujourd'hui `{}` (section 4.6). Recommandation : distinguer l'erreur du vide dans la lecture et afficher « Commandes en cours illisibles, réessayez » sans bloc ; changement de la fonction de lecture, sans changer ce qu'elle rend en cas de succès.
- **Q7 (constat noté le 29/12, lot séparé, rien dans DIR-4).** `mesure_le` remplacé par l'heure de la correction sert aussi de fin de fenêtre de ventes (section 3.4). Peut-être voulu, peut-être une dérive : à traiter dans un lot à part. DIR-4 n'y touche pas : l'affichage lit la version 1 et la dernière correction, sans modifier aucune heure en base.
- **Q8. Qui a corrigé.** Recommandation : ne pas afficher le nom sur la carte (le motif et l'auteur restent dans la version, lisibles au détail).
- **Q10 (version 3). Second calcul « sans la commande ».** Il exige un second appel du moteur par le chargeur (section 4.7), sans règle nouvelle. Recommandation : l'ajouter, en champ nouveau, uniquement pour un carburant dont la commande comptée n'est pas confirmée. À arbitrer avant tout code.
- **Q9. Commande en cours dont la livraison est passée.** Une commande à la date de livraison dépassée et non réceptionnée : « Livraison prévue le 28/12, non constatée » ? Recommandation : l'afficher avec cette mention plutôt que de la masquer, car c'est exactement le cas où le fournisseur est à relancer. À confirmer.

## 9. Risques

- Le réordonnancement touche la carte la plus chargée de la page : le banc de la section 6 doit passer sur tous les états déjà couverts par les épreuves du moteur de commande.
- Masquer la marge ne doit jamais masquer une alerte : les causes à confirmer et les états `securite` restent affichés.
- Une commande hors NEXUS saisie à la main peut porter une date de livraison fausse : la carte la montre telle quelle et dit « à vérifier », elle ne la corrige pas.
- Deux heures sur un relevé : la version 1 d'un relevé saisi par le manager porte elle aussi l'heure de la saisie (même approximation, section 3.4). « Mesuré le » veut dire « saisi pour la première fois le » dans ce cas.

## 10. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (version 3, lu dans le dépôt) : le moteur ajoute le volume de la commande retenue au stock prévu sans condition de confirmation (l.592), il n'en retient qu'une par carburant (p0-fixes l.388), `margeJours` vaut `null` sans consommation (l.621), `evaluerCarburant` accepte un volume de commande en argument et n'est appelé qu'une fois par carburant par le chargeur.
- **VÉRIFIÉ** (lu dans le dépôt, section 3) : la lecture des commandes en cours et ses statuts, les écritures `hors_nexus` et `confirmee_fournisseur`, la phrase unique actuelle sur la commande en cours, l'ordre de la carte, les formulations multiples de la consigne, la formule de `margeJours`, le seuil de 5 jours, la séparation entre l'état du carburant et son niveau de fiabilité, l'écrasement de `mesure_le` par une correction, la table des versions et sa politique de lecture.
- **DÉCLARÉ, non vérifié ici** : la valeur de 30 jours sur l'historique réel (non lu) ; l'origine des « milliers de jours » sur la page réelle (aucune lecture de données) ; le comportement du banc de la page avec les trois lots #747, #749, #751 sur les cas réels ; le contenu réel de `carburant_commandes` et des versions de relevés ; la position de la carte à 375 × 812 dans la page complète.
- Aucun chiffre réel, aucun nom de station, aucun nom d'employé dans cette fiche ni dans la maquette.
