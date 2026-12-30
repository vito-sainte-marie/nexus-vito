# Carburants : carte « Prochaine commande », fiche de conception DIR-4

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 « Budget du premier écran », section 7 fiche courte, 12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : DIR-4 du plan « Direction d'exploitation » (commentaire 8169622738 de Guardian, transmis par le gérant le 28/12 à 20 h 47). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base, aucun outil Supabase n'a servi. Le code viendra après la revue de Guardian, sur « go code » du gérant.

**Mise à jour du 29/12 (version 2)**, après les décisions du gérant relayées par Guardian (commentaires 8182508234 et 8182407445) : **Q3 tranchée** : plafond de 30 jours, au-delà la carte affiche « marge confortable » sans nombre ; calcul suspendu : marge masquée. **Q1** : afficher toutes les commandes en cours. **Q4 acceptée** : plus de « Rien à faire » seul à côté d'un carburant suspendu. **Q7** : constat noté, lot séparé, rien dans DIR-4. Les sections 4.2, 4.4, 6 et 8 et la maquette sont mises à jour ; les lignes de code n'ont pas bougé (relues au `a941e408`).

**Mise à jour du 29/12 (version 3)**, après les arbitrages du gérant relayés par Guardian (commentaire 8184447206, point DIR-4) : (1) la carte dit **quelle commande le calcul compte**, et toute commande affichée mais non comptée le dit en clair (section 4.2) ; (2) la maquette montre le **cas où le fournisseur ne confirme pas** la livraison du 1er janvier, férié dans le calendrier de la station, et la fiche dit ce que le moteur permet aujourd'hui pour ce calcul (section 4.7, **à lire avant tout code**) ; (3) un jaugeage corrigé **nomme la cuve** (section 4.5) ; (4) « marge confortable » est **réservé à une marge calculée au-delà de 30 jours**, une consommation absente ou nulle donne « Marge non calculable » (section 4.4, épreuves 12 et 12 bis). Aucune règle du moteur ne change. Lignes de code relues sur `origin/production`.

**Mise à jour du 29/12 (version 4)**, après les arbitrages du gérant relayés par Guardian (commentaire 8191794998, point 2) : **Q10 = OUI** : un second calcul, seulement pour un carburant dont le fournisseur n'a pas confirmé la commande retenue, par un second appel du même moteur dans le chargeur, sans le volume attendu (`evaluationSansCommande`) ; **carte courte sur mobile** (section 4.8) ; les deux volumes sont **deux hypothèses, jamais deux commandes**, et l'échéance la plus proche passe en premier (section 4.7). **Les exemples ont été rejoués dans le vrai moteur (section 4.7.1) : tout n'est pas reproductible tel que le gérant l'a écrit, un écart est à arbitrer (Q11).** La maquette est maintenant produite par `docs/conception/maquettes/dir4-generer-maquette.js`, qui appelle le moteur et échoue s'il ne rend pas les valeurs affichées. Le code attend le « go code ».

**Mise à jour du 29/12 (version 5)**, après les arbitrages du gérant relayés par Guardian (commentaire 8192958929) : libellés de la section 4.7 réécrits (livraison confirmée : une seule consigne ; non confirmée : « Avec la livraison » et « Sans la livraison », « Vérifiez la livraison auprès du fournisseur avant … » à la place de « À faire en premier ») ; **Q11 réglée** (pas de « 5 000 L le 4 janvier »). Tests 25 à 32 mis à jour. La maquette est régénérée par le vrai moteur. Le constat Q12 (commande comptée dès la première livraison) fait l'objet de la fiche séparée DIR-4b.

**Mise à jour du 30/12 (version 6)**, demandée par Guardian (commentaire 8205207858) maintenant que DIR-4b (#781, #784) et DIR-4d (#790) sont livrés. **Fiche et maquette seulement, aucun code.** La carte doit refléter ce que le moteur de `production` fait vraiment (fusionné jusqu'au `96be5579`). Ce qui change : (1) le moteur ne compte une commande en cours **que si sa livraison est connue et arrive au plus tard à la livraison du calcul** : la phrase « Le calcul inclut les 8 000 L » de la v5 devient fausse dans la plupart des cas et est réécrite à partir de `commandeEnCoursComptee` (section 4.2) ; (2) le second calcul « Sans la livraison » ne diffère plus du premier que dans **un cas sur trois** des exemples (A) : la carte n'affiche les deux cas **que s'ils diffèrent**, sinon une seule consigne (section 4.7) ; (3) les messages DIR-4d « Couverture du pont insuffisante » et « Commande impossible aujourd'hui » prennent leur place dans l'ordre de la carte, sans contradiction avec « À commander » (nouvelle section 4.9) ; (4) la maquette est régénérée **contre le moteur de production actuel**. Le générateur de la v5 échouait faute de passer `commandeEnCoursLivraisonPrevueLe` ; il le passe maintenant (section 4.7.1 dit ce qui échouait d'autre : rien d'autre). **Devient caduc** : Q12 (livré par DIR-4b), la phrase « Le calcul inclut… » inconditionnelle, la ligne « Sans la livraison » pour B et C. **Reste ouvert** : section 8.

**Version 6 bis (30/12, Guardian 8205642426)** : la maquette reprend les libellés et les couleurs des QUATRE états de `ETAT_COMMANDE_STYLE` (page de production) et de `nexus-badge-etat.js` : « Rien à faire » (conforme), « À surveiller » (à vérifier), « Commander aujourd'hui » (action Agir, pastille pleine), « Risque de rupture » (critique). Le générateur les LIT dans le code et échoue s'ils changent. Les libellés « Sécurité », « Moment idéal », « À anticiper » de la première maquette v6 venaient de mon générateur (clés du moteur écrites en clair), pas de la page : corrigé ; la fiche ne les citait pas. Rayon des badges : 8 px (référentiel, section sur les cartes : « 12 px pour une carte, 8 px pour un badge ou un bouton »).

**Version 6 ter (30/12, Guardian 8205892372)** : (1) la carte garde un **cinquième badge**, « Risque de rupture probable, à confirmer » (orange), que la page produit déjà quand l'état est `securite` et que la confiance du carburant de référence n'est pas fiable (`securite_probable` dans `ETAT_COMMANDE_STYLE`, `estSecuriteAConfirmer`). DIR-4 ne change **aucune règle** et ne masque rien de ce qui existe. La maquette montre un exemple : le cas C avec une anomalie majeure (confiance « à confirmer »), avec sa cause écrite par `causesAConfirmerHTML` et `resumerCausesConfirmationCommande` : « Commande : PROPOSITION À CONFIRMER », « 1 élément à résoudre », « SP95 : Anomalie détectée (écart physique/théorique au-delà du seuil de tolérance), Vérifier les écarts ». Le générateur lit ce badge, son jeton orange et les libellés de confirmation dans le code de `production`, et échoue si l'un change. Le libellé du badge et le séparateur de la cause contiennent un tiret long dans la page : la maquette les écrit avec une virgule (règle d'écriture du dépôt), la page n'est pas modifiée. (2) La légende de la maquette est renommée « Les cinq badges d'état (aide de la maquette, absente de la vraie carte) » : **c'est une aide de lecture de la maquette, elle ne va pas sur la vraie carte**, qui n'affiche jamais qu'un seul badge d'état à la fois.

**Version 7 (30/12, « go code » du gérant, Guardian 8205968440)** : les questions ouvertes sont tranchées. **Q2** : « Confirmation fournisseur à vérifier » pour tout statut autre que `confirmee_fournisseur`, même si la commande est validée dans NEXUS. **Q5** : « Commande de transition » reste dans la consigne unique de fin de mois. **Q6** : texte d'échec de lecture « Impossible de lire les commandes en cours. Réessayez. » ; si la recommandation dépend de ces données, la carte n'affiche ni « Rien à faire » ni une consigne présentée comme fiable ; l'erreur est distinguée du vide dans la lecture, sans changer ce qu'elle rend en cas de succès. **Q8** : la carte garde l'heure de mesure et l'heure de la correction ; l'auteur et le motif restent dans le détail. **Q9** : une commande dont la livraison est passée reste visible avec le texte exact « Livraison prévue le 28/12 · Réception non enregistrée dans NEXUS », jamais « non livrée ». **Q13** : les trois phrases de la section 4.2 sont validées avec deux ajustements : « prévue le » et non « arrive le », et dire clairement si le volume est compté pour la livraison étudiée (sans date, il ne l'est pas). **Q14** : le second calcul est fait pour toute commande non confirmée ; les deux cas ne s'affichent que si l'état ou la consigne diffère, sinon une seule consigne et « Confirmation fournisseur à vérifier ». **Badges** : les cinq de la page. Les sections 4.2, 4.6, 6 et 8 sont mises à jour. Cadre du code : aucune règle du moteur ne change.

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
11. **Maquette** : `docs/conception/maquettes/dir4-prochaine-commande-2026-12-30.html` (390 et 1 280 px, Nuit et Jour), produite par `dir4-generer-maquette.js` contre le moteur de `production` (la maquette du 29/12 est remplacée). La largeur de 320 px n'existait pas dans la maquette précédente et n'est pas ajoutée.

## 2. Ce qui est déjà en place : ne pas le refaire

Le moteur de commande a reçu trois lots récents. Ce lot n'y touche pas.

| PR | Ce qu'elle fait déjà | Fichier |
| --- | --- | --- |
| #747 | avant un pont, le besoin couvre jusqu'à la livraison suivante (le besoin ne tombe plus à 0 le seul jour où il faut commander) | `nexus-carburant-commande-moteur.js` |
| #749 | complétion vers le minimum camion entre tous les carburants urgents | `nexus-carburant-commande-moteur.js` |
| #751 | dernier créneau avant un pont et fermetures de la station | moteur de commande, données, migration des fermetures |

**Depuis la v5 (livrés, fusionnés dans `production`)** :

| PR | Ce qu'elle fait | Effet sur la carte |
| --- | --- | --- |
| #781, #784 (DIR-4b) | une commande en cours n'est comptée dans un scénario que si sa date de livraison est connue et au plus tard la livraison du scénario ; `commandeEnCoursComptee` (`comptee`, `motif` : `comptee`, `livraison_apres_scenario`, `date_inconnue`, `aucune_commande`) ; la date de livraison est obligatoire à la validation | la carte ne peut plus écrire « le calcul inclut » sans lire ce champ ; la ligne « Commande de X L sans date de livraison… » existe déjà dans Pilotage (`cp-commande-sans-date`) |
| #790 (DIR-4d) | messages « Couverture du pont insuffisante » (volet 1) et « Commande impossible aujourd'hui » (volet 2), champs `manqueCouverturePontL`, `commandeImpossibleMotif`, `capaciteDisponibleL`, `minimumCamionL`, règle du week-end de fin de mois ; la carte n'affiche plus « À commander » ni « Commander maintenant » quand rien n'est commandable | ces messages sont déjà dans la page, en tête du bloc pont ; la carte DIR-4 doit les placer, pas les réécrire |

D'autres PR (#785, #787) sont fusionnées depuis la v5 ; je ne les ai pas lues pour cette fiche, elles ne touchent pas à la carte à ma connaissance (non vérifié).

Rien dans DIR-4 ne change un besoin, un volume, une échéance ou une règle de complétion. DIR-4 est une affaire d'**affichage** : l'ordre des blocs, le nombre de consignes, le moment où une marge peut s'afficher, la date affichée d'un relevé. Un seul calcul, une seule voix : aucun calcul n'est ajouté dans la page.

## 3. Constat dans le code (VÉRIFIÉ, fichier, ligne)

### 3.1 La commande en cours n'est pas visible, et le lecteur ne la voit qu'en note repliée

- **Lecture** : `chargerCommandeEnCoursParCarburant` lit `carburant_commandes` aux statuts `validee`, `modifiee`, `confirmee_fournisseur`, `hors_nexus` (`nexus-carburants-p0-fixes.js` l.373-398, qui remplace celle de `nexus-carburant-commande-donnees-core.js` l.233-236). Elle ne garde, **par carburant, que la plus récente** (`if (parCarburant[c]) return;`, l.388, sur un tri `proposee_le` décroissant) et expose `{ commandeId, volumeL, livraisonPrevueLe, statut }`.
- **Origine et confirmation, déjà en base** : une commande passée hors de NEXUS s'enregistre avec `statut: 'hors_nexus', source: 'hors_nexus'` (`nexus-carburant-commande-donnees-core.js` l.958). La confirmation fournisseur passe le statut à `confirmee_fournisseur` et pose `confirmee_fournisseur_par`, `confirmee_fournisseur_le`, `reference_fournisseur` (même fichier, l.977-978). Donc « confirmation fournisseur à vérifier » = commande en cours dont le statut n'est pas `confirmee_fournisseur`. Aucune donnée nouvelle.
- **Passage au calcul** : `commandeEnCours` entre dans le moteur (`integrerCommandeEnCours`, `nexus-carburant-commande-moteur.js` l.472 ; `commandesEnCoursVolumeL`, l.592) et revient sur chaque carburant (`commandeEnCours`, `nexus-carburant-commande-donnees-core.js` l.742).
- **Affichage aujourd'hui** : une seule phrase, `'Commande déjà en cours intégrée.'` (`NEXUS-Carburants-Pilotage-v1.html` l.2751), rangée dans `fiabiliteTxt`, donc dans le corps « Voir les calculs » (l.3098-3103), qui n'est ouvert d'office que si un carburant n'est pas fiable (`detailsAutoOuverts`, l.3081). Ni volume, ni date de livraison, ni statut ne sont écrits.
- **Mise à jour v6 (production actuelle)** : le moteur reçoit aussi la date de livraison de la commande (`commandeEnCoursLivraisonPrevueLe`) et rend `commandeEnCoursComptee` par carburant. La page affiche déjà, pour le motif `date_inconnue`, une ligne par carburant « Commande de X L de <carburant> sans date de livraison : elle n'est pas comptée dans le calcul. Indiquez sa date de livraison prévue. » (bloc pont, #781/#784). **La carte DIR-4 REPREND cette ligne dans le bloc « Commande en cours » et la ligne actuelle du bloc pont n'est plus rendue deux fois** (une seule voix, même texte, lu dans `commandeEnCoursComptee`).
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

**Version 8 (revue du gérant, commentaires 8207240426 et 8207306543) : la décision d'abord, sans répétition.** Ordre de la carte, de haut en bas :

1. en-tête et badge d'état (inchangés) ;
2. **alerte de commande échue**, s'il y en a une (section 4.10, règle 3) : ce qu'il faut contrôler vient avant le délai ;
3. **la décision** : « <carburant> · Commander <volume> <jour date> avant <heure> » puis « Livraison prévue <jour date>. » ; ou, si rien n'est commandable aujourd'hui, le message « Commande impossible aujourd'hui » à sa place (section 4.9) ; le message « Couverture du pont insuffisante » juste après ;
4. **le dernier créneau** (bloc pont, trois lignes, section 4.10, règle 2), qui ne répète ni la date de la consigne ni la demande de confirmation ;
5. **bloc « Commande en cours »** (section 4.2), avec « hors calendrier » quand la date prévue tombe un jour sans livraison (section 4.10, règle 1) ;
6. la marge estimée, en français (« 0,1 j »), qui explique pourquoi on commande dès aujourd'hui ;
7. « Voir les calculs » : détail par carburant, fiabilité, et les deux paragraphes « Distinct de l'autonomie physique… » et « Cette recommandation part du dernier jaugeage fiable… » (section 4.10, règle 4).

Dans le cas B (une commande en cours, pas d'alerte de commande échue), la décision et le dernier créneau passent avant « Commande en cours » : c'est l'ordre exact demandé par le gérant. Avec une commande échue, l'alerte passe en tête, puis le dernier créneau : badge, alerte et dernier créneau tiennent dans un écran de 390 par 812 px (mesure faite dans le lot de code).

### 4.2 Bloc « Commande en cours »

Une ligne par commande en cours, **toutes** les commandes en cours (décision Q1) : un carburant peut en avoir plusieurs, la lecture actuelle n'en garde qu'une (section 3.1) et change dans le lot de code, sans changer ce que le moteur compte.

**Quelle commande le calcul compte (version 6, DIR-4b).** Le moteur ne retient qu'**une** commande par carburant : la plus récente par `proposee_le` (`nexus-carburants-p0-fixes.js` l.388). Il la compte **seulement pour les livraisons à partir de sa propre date de livraison** : c'est `commandeEnCoursComptee`, lu tel quel, jamais recalculé dans la page. Trois phrases, une par motif, avec le volume et les dates du moteur (valeurs fictives) :
- `comptee` : « Les 8 000 L de SP95 sont prévus le 30 décembre : ils sont comptés pour la livraison du 30 décembre. » ;
- `livraison_apres_scenario` : « Les 8 000 L de SP95 sont prévus le 1er janvier : ils ne sont pas comptés pour la livraison du 31 décembre. » ;
- `date_inconnue` : « Commande de 8 000 L de SP95 sans date de livraison : elle n'est pas comptée dans le calcul. Indiquez sa date de livraison prévue. » (texte déjà dans la page, repris tel quel : sans date, le volume n'est jamais compté). **Validé par le gérant (Q13)** avec « prévu le » et jamais « arrive le ».
Ces trois phrases remplacent le « Le calcul inclut les 8 000 L déjà commandés » des versions 3 à 5, qui n'est vrai que dans le premier cas (Q13, validée). Chaque ligne du bloc se termine par **« Comptée pour les livraisons à partir du <date> »** ou par **« Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant. »** Le volume et la date des phrases viennent des mêmes champs que la ligne de la commande (une seule source).

| État | Texte |
| --- | --- |
| titre | « Commande en cours » |
| volumes | « GO 12 000 L, SP95 8 000 L » |
| livraison | « Livraison prévue vendredi 1er janvier » |
| origine | « Commande passée hors NEXUS » ou « Commande validée dans NEXUS » |
| non confirmée (tout statut autre que `confirmee_fournisseur`, Q2 validée) | « Confirmation fournisseur à vérifier » |
| confirmée | « Confirmée par le fournisseur le 29/12 à 10:15 » |
| livraison passée, aucune réception enregistrée (Q9, validée ; **version 8**) | **une seule alerte**, en tête de carte : « SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau. » (jamais « non livrée », l'absence d'enregistrement ne prouve pas que le fournisseur n'a pas livré) ; tant que le moteur compte ces litres, la mention « Le calcul inclut ces 8 000 L » reste visible, une seule fois ; la ligne « Comptée pour les livraisons à partir du 28 décembre » n'est pas affichée dans ce cas (doublon) ; le badge reste « À confirmer ». La commande reste visible |
| lecture des commandes en échec (Q6, validée) | « Impossible de lire les commandes en cours. Réessayez. » ; aucun « Rien à faire » ni consigne présentée comme fiable si la recommandation dépend de ces données |
| pas de date de livraison connue | « Livraison : date à préciser » et la phrase `date_inconnue` ci-dessus (la date est obligatoire à la validation depuis #784 : le cas ne concerne plus que les commandes anciennes ou hors NEXUS) |
| aucune commande en cours | le bloc n'est pas affiché |

La date de livraison et l'heure viennent de `livraison_prevue_le` et `confirmee_fournisseur_le`, déjà lues ou lisibles (section 3.1). Le texte ne dit jamais « commande reçue » : la réception reste un autre événement.

### 4.3 Complément proposé et consigne unique

- avec complément : « Complément proposé : 5 000 L de SP95 » puis **une seule** consigne : « À commander lundi 4 janvier avant 11 h » (**version 8** : l'heure s'écrit « 11 h » partout dans la carte, jamais « 11:00 ») ;
- sans complément : « Aucun complément à commander pour l'instant. » (aucune consigne), **sauf si le moteur dit « commande impossible »** : le message de la section 4.9 prend alors la place de cette phrase, jamais les deux ;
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
| Badge d'état (v6 ter) | cinq libellés, tous lus dans `ETAT_COMMANDE_STYLE` : « Rien à faire », « À surveiller », « Commander aujourd'hui », « Risque de rupture », et, pour un risque dont la confiance n'est pas fiable, « Risque de rupture probable, à confirmer » (orange) avec sa cause à résoudre. Un seul à la fois. Aucune règle de la page ne change. | `ETAT_COMMANDE_STYLE`, `nexus-badge-etat.js` |
| Mesuré | volumes et date de la commande en cours, heure de confirmation, heure de mesure du relevé | voir ci-dessus |
| Estimé | marge en jours, complément proposé | texte existant, sous « Voir les calculs » |
| Non disponible | marge d'un calcul suspendu, date de livraison inconnue, heure de mesure d'un relevé sans version 1 | « Marge non affichée : calcul suspendu. », « Livraison : date à préciser » |
| Chargement | lecture des commandes ou des versions en cours | bloc absent, jamais un faux « aucune commande » |
| Erreur | lecture des versions en échec | la carte garde l'ancienne ligne de jaugeage, sans correction affichée |

Une lecture des commandes en échec n'affiche jamais « aucune commande en cours » : ce serait dire qu'il n'y en a pas alors qu'on ne sait pas. La lecture actuelle rend `{}` sur erreur (`nexus-carburants-p0-fixes.js` l.383-386, avec un `console.error`) : la fiche demande de distinguer ce cas (question Q6).

### 4.7 Le fournisseur n'a pas confirmé la livraison : second calcul (version 4, décidé : Q10 = oui ; **révisé en version 6**)

**Révision v6 (DIR-4b livré).** Rejoué contre le moteur de `production` actuel (section 4.7.1), le second calcul (sans la commande) rend **la même consigne que le premier dans deux exemples sur trois** (B et C) : le moteur ne compte déjà plus la commande du 1er janvier pour la livraison du 30 décembre, donc l'enlever ne change rien. Il ne diffère que lorsque la décision dépend de l'après-1er janvier (exemple A). Règle v6 : **le second calcul reste fait (Q10), mais la carte n'affiche les deux cas que s'ils diffèrent** (consigne ou état différents) ; sinon une seule consigne, plus « Confirmation fournisseur à vérifier. ». Les textes ci-dessous ne s'appliquent qu'au cas où ils diffèrent. À arbitrer : Q14.


**Règle décidée.** Un second calcul n'a lieu que pour un carburant dont la commande retenue **n'est pas confirmée par le fournisseur** (statut différent de `confirmee_fournisseur`). C'est le même moteur (`evaluerCarburant`, `nexus-carburant-commande-moteur.js` l.1447), appelé une seconde fois dans le chargeur (`nexus-carburant-commande-donnees-core.js`, à côté de l.728-731) avec les mêmes entrées, sauf `commandeEnCoursVolumeL` qui vaut 0. Le résultat est exposé sous un champ nouveau, `evaluationSansCommande`. **Aucune règle du moteur ne change.** La simulation **ne modifie ni la commande enregistrée ni la recommandation principale** : elle n'écrit rien, n'alimente ni `construireEvaluationGlobale` ni `commandeRecommandee`, et le calcul principal reste celui qui compte la commande.

**Livraison confirmée par le fournisseur (statut `confirmee_fournisseur`) : aucun second calcul, une seule consigne.** Textes (valeurs fictives), dans cet ordre :

> SP95 · Livraison du 1er janvier confirmée par le fournisseur.
> Les 8 000 L de SP95 arrivent le 1er janvier : le calcul ne les compte que pour les livraisons à partir de cette date, pas pour celle du 31 décembre. (v6 : phrase lue dans `commandeEnCoursComptee`, section 4.2 ; « Le calcul inclut… » seulement si la commande est comptée.)
> Commander 5 000 L mardi 29 décembre avant 11 h.

Si le moteur ne recommande rien aujourd'hui, la dernière ligne devient : « Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h. » (date tirée de `joursAvantBesoin`, section 4.7.1). Ni « Si… », ni second scénario. La confirmation n'est pas la réception : le titre dit « confirmée par le fournisseur », jamais « reçue » ni « livrée ».

**Livraison non confirmée : deux cas, une seule commande à passer.** Textes (valeurs fictives) :

> SP95 · Livraison du 1er janvier à confirmer
> Les 8 000 L de SP95 arrivent le 1er janvier : le calcul ne les compte que pour les livraisons à partir de cette date, pas pour celle du 31 décembre. (v6 : phrase lue dans `commandeEnCoursComptee`, section 4.2 ; « Le calcul inclut… » seulement si la commande est comptée.)
> Vérifiez la livraison auprès du fournisseur avant mercredi 30 décembre à 11 h.
> Avec la livraison : Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h.
> ou
> Sans la livraison : Commander 5 000 L mercredi 30 décembre avant 11 h.

Les deux volumes sont des alternatives, pas deux commandes. Comment la carte le fait comprendre :
1. un intitulé unique au-dessus des deux lignes : « Deux cas, une seule commande à passer » ;
2. chaque ligne porte un repère : « Avec la livraison » et « Sans la livraison » (plus « Cas A » ni « Cas B »), jamais une puce de liste ;
3. entre les deux lignes, le mot « ou » ;
4. une phrase de clôture : « Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s'applique. » ;
5. le bouton « Préparer ma commande » n'apparaît pas sur ce bloc : il reste lié au calcul principal ; aucun volume du second calcul n'est repris dans la commande préparée.

**Ordre : l'échéance la plus proche passe en premier.** La ligne dont l'échéance tombe d'abord est en tête, en gras. Quand une échéance tombe avant l'autre, la phrase « Vérifiez la livraison auprès du fournisseur avant <jour date> à <heure>. » est écrite sous le titre ; **la date est celle de l'échéance la plus proche, tirée du calcul (`dateEffective` ou `joursAvantBesoin` du moteur), jamais écrite en dur**, et l'heure est celle de la coupure de la station (`cutoff_heure`). À échéance égale, aucune phrase de vérification, et « Avec la livraison » garde la première place. La page ne calcule rien : elle compare deux dates ISO déjà rendues par le moteur.

#### 4.7.1 Les exemples rejoués dans le vrai moteur (leçon de #766), version 6

Le générateur de la maquette appelle `NexusCarburantCommandeMoteur` de `production` deux fois par exemple (SP95, config lundi à vendredi, coupure 11 h, 1er janvier férié, camion complet non visé), avec la commande de 8 000 L **datée du 1er janvier** (`commandeEnCoursLivraisonPrevueLe`), puis sans commande. Il échoue si le moteur rend autre chose que ce qui est affiché. Les valeurs de #781 sont retrouvées :

| | A : 30/12, 8 h, stock 7 000 L, 1 750 L/j | B : 29/12, 8 h, stock 11 000 L, 3 500 L/j | C : 29/12, 8 h, stock 6 000 L, 3 500 L/j |
|---|---|---|---|
| Livraison du scénario | 31/12 | 30/12 | 30/12 |
| Commande de 8 000 L (livraison 1/1) | non comptée (`livraison_apres_scenario`) | non comptée | non comptée |
| Stock prévu | 5 250 L | 7 500 L | 2 500 L |
| Avec la commande | à anticiper, rien aujourd'hui, prochaine dans 5 jours | moment idéal, 13 000 L | sécurité, 6 000 L |
| Sans la commande | moment idéal, 5 000 L le 30/12 | moment idéal, 13 000 L | sécurité, 6 000 L |
| Affichage | **deux cas** | une consigne | une consigne |

Même cas C avec une commande livrable le 30/12 : commande **comptée**, stock prévu 10 500 L (phrase « Le calcul inclut… »). Même cas A avec une commande sans date : motif `date_inconnue`, non comptée.

**Ce qui échouait d'autre dans le générateur de la v5 : rien.** Il échouait sur sa première assertion (exemple A : « aucun volume, commande probable dans 5 jours »), parce qu'il ne passait pas la date de livraison de la commande : le moteur DIR-4b ne comptait plus la commande, et l'assertion supposait le moteur d'avant. Les autres assertions ont été réécrites avec les valeurs ci-dessus ; aucun autre point du moteur de `production` n'a fait échouer le générateur.

**Le constat Q12 est réglé** par DIR-4b : le moteur tient compte de la date de livraison de la commande (plus de commande du 1er janvier comptée dès la livraison du 30 décembre). Section « Autre constat » de la v4 supprimée.

### 4.10 Carte mobile, décision d'abord (version 8)

Textes exacts du cas B (valeurs fictives, moteur de production inchangé) :

```
SP95 · Commander 13 000 L mardi 29 déc. avant 11 h
Livraison prévue mercredi 30 déc.
Dernier créneau avant le lundi 4 janv.
Pour une livraison le jeudi 31 déc., commander au plus tard le mercredi 30 déc. avant 11 h.
Aucune livraison possible du vendredi 1er au dimanche 3 janv.
Commande en cours · 8 000 L de SP95
Livraison prévue le 1er janvier, hors calendrier. Date à vérifier auprès du fournisseur.
Ces 8 000 L ne sont pas comptés pour la livraison du 30 décembre.
```

Les dates et volumes viennent du moteur ; l'exemple ci-dessus reprend les textes du gérant, la maquette rejoue les valeurs réelles du moteur sur ses exemples.

**Règle 1, livraison prévue un jour sans livraison possible.** Si la date de livraison d'une commande en cours tombe un jour férié, un jour de fermeture ou un jour sans livraison (même calendrier que celui qui écrit « Aucune livraison possible du … au … »), la carte écrit « Livraison prévue le 1er janvier, hors calendrier. Date à vérifier auprès du fournisseur. » à la place de « Livraison prévue vendredi 1er janvier ». Affichage seulement : la page lit les jours bloqués déjà calculés par le moteur (jours fériés, fermetures, jours de livraison de la configuration), elle n'ajoute aucune règle.

**Règle 2, dernier créneau** (le texte « Livraison prévue jeudi 31 déc. » laissait croire à un second camion). Trois lignes : « Dernier créneau avant le lundi 4 janv. » ; « Pour une livraison le jeudi 31 déc., commander au plus tard le mercredi 30 déc. avant 11 h. » ; « Aucune livraison possible du vendredi 1er au dimanche 3 janv. ». Elles remplacent la ligne « Dernier délai : … » du commentaire 8207240426.

**Règle 3, commande échue.** Une seule alerte par commande échue, avec l'action à faire (texte en section 4.2), en tête de carte, juste sous le badge.

**Règle 4, rien n'est répété.** Chaque date et la demande de confirmation n'apparaissent qu'une fois dans la carte. Les deux paragraphes « Distinct de l'autonomie physique… » et « Cette recommandation part du dernier jaugeage fiable… » passent dans « Voir les calculs ». La marge estimée reste à l'écran, avec la virgule décimale (« 0,1 j »).

**Règle 5, marges.** Tous les blocs de la zone commande ont le même bord gauche et le même bord droit que la carte « Dernière livraison » de la page, à 1 px près, à 390 et 1 280 px.

Les autres cas, ce que la règle change : A (deux cas) garde son bloc « Deux cas », sans doublon de date ; C (état critique) suit le même ordre que B ; week-end de fin de mois et cinquième badge : décision en premier, aucun autre texte ; lecture en échec : message seul, aucun « Deux cas » ; commande échue : règle 3.

### 4.8 Carte courte sur mobile (version 4)

À 390 px, la carte ne garde visibles que trois informations :
1. **la livraison à confirmer** (« SP95 · Livraison du 1er janvier à confirmer ») ;
2. **ce que le calcul fait de la commande** : la phrase de la section 4.2 (comptée, comptée à partir d'une date, ou sans date) ;
3. **la date limite pour agir** : les deux cas de la section 4.7 (ou, sans second calcul, la consigne unique de la section 4.3), l'échéance la plus proche en premier.

Passent dans **« Voir les calculs »** (fermé par défaut sur mobile) : le jaugeage et sa correction (section 4.5), les marges par carburant (section 4.4), l'historique des corrections, et les commandes non comptées (section 4.2) avec leur mention « Non comptée : ... ». Les causes à confirmer, le bloc pont et l'état de l'en-tête restent visibles (une alerte ne se replie jamais, section 9). Sur 1 280 px, la carte courte et « Voir les calculs » s'affichent côte à côte, le second ouvert. Le nombre de commandes comptées reste dit en tête (« déjà commandés ») : replier la liste ne cache pas ce que le calcul compte.

### 4.9 Messages DIR-4d sur la carte (version 6)

Les deux messages sont **écrits par le moteur** (`libelleCouverturePont`, `libellesCommandeImpossible`, `nomCarburantMessage` pour le nom lisible : GO, SP95, GNR, jamais la clé brute). La page ne les compose pas, ne les calcule pas, les échappe. Ils sont déjà rendus en tête du bloc pont de la page ; la carte DIR-4 les **déplace dans l'ordre de la section 4.1**, sans second exemplaire.

- **Commande impossible** (volet 2) : à la place du complément et de sa consigne. Rouge en gras sur la première ligne (classe `.cp-pont-manque .cp-pont-ligne:first-child`, jeton `var(--red)`), deuxième ligne normale. Quand rien n'est recommandé, la carte n'écrit **ni « À commander », ni « Livraison prévue » du jour, ni « Commander maintenant », ni « Au plus tard »** (corrigé dans #790 à `9290f13c`, épreuve 20 de `test_dir4d_couverture_pont`). Le motif générique « Même optimisé… » n'est pas redit sous le total (`optimisation.motifGenerique`). Le nom du carburant n'est ajouté que lorsqu'il y en a plusieurs.
- **Couverture du pont insuffisante** (volet 1) : juste après la consigne ou la commande proposée, parce qu'elle qualifie la commande (« il manque environ 15 000 L pour tenir jusqu'au 29/12 »). Même rouge. Il ne change ni l'état ni le volume. Il peut accompagner le message « Commande impossible ».
- **Week-end de fin de mois** (volet 3) : aucun texte, aucune ligne. Le volume proposé change (exemple : jeudi 29 avril 2027, 5 000 L avant, **9 000 L** maintenant) ; la carte l'affiche comme n'importe quelle commande proposée.
- **Conflit avec « une seule consigne »** : il n'y en a pas. Dans le cas « commande impossible », il n'y a aucune consigne ; dans les autres cas la consigne est unique. La règle de la section 4.3 (« sans complément » d'abord) cède devant le message.
- **Un carburant impossible, un autre qui commande** : la ligne « À commander » reste pour le carburant qui commande, le message est écrit pour l'autre avec son nom.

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
23. deux commandes SP95 en cours : la plus récente porte « Comptée pour les livraisons à partir du ... », l'autre « Non comptée : ... » ; la phrase de tête cite le volume de la plus récente. (mutant : les deux marquées comptées ; phrase de tête citant la plus ancienne)
24. commande comptée non confirmée : « À vérifier auprès du fournisseur : livraison du ... » ; confirmée : « Livraison confirmée du ... ». (mutant : texte « à vérifier » conservé après confirmation)
23 bis (v6). la phrase sur la commande en cours est lue dans `commandeEnCoursComptee` : `comptee` donne « Les 8 000 L de SP95 sont prévus le ... : ils sont comptés pour la livraison du ... », `livraison_apres_scenario` donne « ... sont prévus le ... : ils ne sont pas comptés pour la livraison du ... », jamais « arrive le » ; `date_inconnue` donne la phrase « sans date de livraison », une seule fois dans la page (la ligne `cp-commande-sans-date` du bloc pont n'est plus rendue en double). (mutants : « inclut » écrit pour une commande non comptée ; la phrase `date_inconnue` rendue deux fois ; motif relu par la page sans le moteur)
25. second calcul : le complément et la date limite des deux lignes sont ceux des deux appels du moteur (avec 8 000 L, puis à volume 0, `evaluationSansCommande`), jamais une soustraction dans la page. (mutant : la page retranche le volume elle-même)
26. second appel absent : aucun chiffre inventé, la carte écrit seulement la ligne « Avec la livraison » et « Vérifiez la livraison auprès du fournisseur » sans date de second calcul. (mutant : chiffre du calcul avec commande recopié dans « Sans la livraison »)
27. second calcul **seulement** pour une commande non confirmée : aucun `evaluationSansCommande` quand le statut est `confirmee_fournisseur`, ni sans commande en cours ; livraison confirmée : titre exact « Livraison du 1er janvier confirmée par le fournisseur. », puis « Le calcul inclut les 8 000 L de SP95 déjà commandés. », puis une seule consigne, aucune occurrence de « Si », « Avec la livraison » ni « Sans la livraison », jamais « reçue ». (mutants : second calcul toujours fait ; titre « à confirmer » gardé après confirmation ; « Si la livraison est confirmée » réintroduit ; « reçue » à la place de « confirmée »)
27 bis. livraison confirmée sans recommandation : « Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h. », avec la date égale à la date de maintenant plus `joursAvantBesoin` du moteur. (mutants : date écrite en dur ; « 5 000 L le 4 janvier » inventé)
28. la simulation ne modifie rien : `commandeRecommandee`, `etatGlobal`, `commandeEnCours` et le journal de recommandation sont identiques avec et sans le second calcul ; le bouton de préparation ne lit pas `evaluationSansCommande`. (mutants : le volume du second calcul passé à la commande préparée ; le second calcul entré dans `construireEvaluationGlobale`)
29. alternatives : « Deux cas, une seule commande à passer », repères exacts « Avec la livraison » et « Sans la livraison » (plus de « Cas A » ni « Cas B »), « ou » entre les deux lignes, phrase de clôture, aucune puce. (mutants : intitulé retiré ; « ou » retiré ; puces de liste ; ancien libellé « Cas A » rétabli)
30. ordre et vérification : échéance « Sans la livraison » avant « Avec la livraison » : la ligne « Sans la livraison » est en tête, et « Vérifiez la livraison auprès du fournisseur avant mercredi 30 décembre à 11 h. » est écrite avec la date de l'échéance la plus proche tirée du calcul, jamais « À faire en premier » ; échéances égales : aucune phrase de vérification, « Avec la livraison » en tête. (mutants : ordre figé ; comparaison inversée ; date de la phrase écrite en dur ; « À faire en premier » rétabli)
31. exemples rejoués contre le moteur de production, date de livraison de la commande passée : A à anticiper (stock prévu 5 250 L, rien aujourd'hui, prochaine dans 5 jours) contre moment idéal 5 000 L sans la commande ; B moment idéal 13 000 L avec et sans ; C sécurité 6 000 L avec et sans. (mutants : date de livraison omise dans l'épreuve ; un paramètre du moteur modifié)
31 bis (v6). **deux cas seulement s'ils diffèrent** : A affiche « Avec la livraison » et « Sans la livraison » ; B et C affichent une seule consigne et « Confirmation fournisseur à vérifier. », sans « Deux cas » ni « Sans la livraison ». (mutants : deux cas toujours affichés ; deux cas jamais affichés)
32. carte courte à 390 px : seuls la livraison (confirmée ou à confirmer), le volume compté et la consigne (ou les deux lignes) sont visibles ; jaugeage, marges, historique des corrections et commandes non comptées sont dans « Voir les calculs », fermé ; à 1 280 px les deux sont affichés ; mesure Chromium : aucun élément hors de son cadre, aucun défilement horizontal, repères « Avec la livraison » et « Sans la livraison » sur une ligne. (mutants : jaugeage hors du repli ; commandes non comptées visibles ; repère sans `white-space: nowrap`)

**Messages DIR-4d (version 6)**
32 bis (v6 ter). cinquième badge : un état `securite` avec confiance non fiable garde « Risque de rupture probable, à confirmer » (jeton orange) et sa cause à résoudre, la carte DIR-4 ne le remplace ni ne le masque ; un état `securite` fiable garde « Risque de rupture » (critique). (mutants : badge probable remplacé par le badge critique ; cause à résoudre masquée)
33. commande impossible : le message du moteur est affiché à la place du complément, une seule fois, avec ni « À commander », ni « Livraison prévue » du jour, ni « Commander maintenant », ni « Aucun complément à commander pour l'instant ». (mutants : les deux phrases affichées ; message affiché deux fois, en tête et sous le total)
34. couverture du pont insuffisante : le texte du moteur est affiché sous la consigne, en rouge par classe (jeton `var(--red)`, aucun style en ligne). (mutants : message avant le bloc « Commande en cours » ; style en ligne rétabli)
35. deux carburants dont un seul impossible : la ligne « À commander » reste pour l'autre ; le nom du carburant est GO, SP95 ou GNR, jamais la clé brute. (mutants : ligne masquée pour les deux ; clé brute)
36. week-end de fin de mois : jeudi 29 avril 2027, 9 000 L affichés comme commande proposée, aucun texte nouveau. (mutant : règle du week-end neutralisée, 5 000 L)
37. `nexus-formats-fr.js` : la marge « si vous attendez » s'écrit « −1,5 j » (signe moins, virgule), jamais « -1.5 j ». (mutant : formateur de la page rétabli)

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

- **Décidé (Q10)** : un champ `evaluationSansCommande` ajouté par le chargeur (second appel du même moteur, volume 0, seulement pour une commande non confirmée), sans modifier le moteur ni les champs existants. Si Guardian retient Q11, un champ additif `dateCommandeProbableISO` (maintenant plus `joursAvantBesoin`, par `ajouterJoursISO` du moteur) est exposé avec lui. Le chargeur et les pages qui le chargent changent : leurs `?v=` sont bumpés.

- **v6** : le chargeur passe déjà la date de livraison au moteur (DIR-4b) et expose `commandeEnCoursComptee` ; `evaluationSansCommande` n'est calculé que pour une commande non confirmée **dont la décision peut changer** (sinon rien d'affiché, mais le second appel reste simple et sans effet). `nexus-carburant-commande-moteur.js` n'est pas modifié (empreintes de DIR-4d).
- Nouveau : le petit module pur d'affichage et son test.
- `NEXUS-Carburants-Pilotage-v1.html` : réordonner l'assemblage (l.3082-3104), appeler le module, lire les versions du relevé du jour (une lecture par ouverture de carte).
- `?v=` du module et de la page bumpés. Aucune migration. Aucune page gelée touchée.
- Périmètre figé : le moteur de commande, la migration des fermetures, les pages d'inventaire et la page `NEXUS-Carburants-v1.html` (saisie du relevé) ne sont pas modifiés par ce lot.

## 8. Questions ouvertes (avec recommandation)

- **Q1 (décidée le 29/12) : toutes les commandes en cours.** Aujourd'hui seule la plus récente par carburant est lue (section 3.1). Une ligne par commande dans le bloc, sans changer ce que le moteur compte, qui reste inchangé.
- **Q2 (décidée le 30/12) : oui.** Tout statut sauf `confirmee_fournisseur`. Recommandation de départ : oui, tout statut sauf `confirmee_fournisseur`. Une commande validée dans NEXUS n'est pas confirmée par le fournisseur.
- **Q3 (décidée le 29/12) : plafond de 30 jours.** Au-delà, « marge confortable » sans nombre ; calcul suspendu : marge masquée (section 4.4). La valeur n'a pas été mesurée sur l'historique d'une station (aucune lecture de données faite).
- **Q4 (acceptée le 29/12) : plus de « Rien à faire » seul à côté d'un carburant suspendu.** Le badge devient « À confirmer » avec la cause (états `proposition_a_confirmer` et `calcul_impossible`, l.2299 et l.3000-3011).
- **Q5 (décidée le 30/12) : garder.** Recommandation de départ : garder « Commande de transition ... » dans la consigne unique (c'est la même ligne, `dateLimiteTxt`).
- **Q6 (décidée le 30/12, texte « Impossible de lire les commandes en cours. Réessayez. », pas de « Rien à faire » ni de consigne fiable).** Aujourd'hui `{}` (section 4.6). Recommandation : distinguer l'erreur du vide dans la lecture et afficher « Commandes en cours illisibles, réessayez » sans bloc ; changement de la fonction de lecture, sans changer ce qu'elle rend en cas de succès.
- **Q7 (constat noté le 29/12, lot séparé, rien dans DIR-4).** `mesure_le` remplacé par l'heure de la correction sert aussi de fin de fenêtre de ventes (section 3.4). Peut-être voulu, peut-être une dérive : à traiter dans un lot à part. DIR-4 n'y touche pas : l'affichage lit la version 1 et la dernière correction, sans modifier aucune heure en base.
- **Q8 (décidée le 30/12).** Heure de mesure et heure de correction sur la carte ; auteur et motif au détail. Recommandation de départ : ne pas afficher le nom sur la carte (le motif et l'auteur restent dans la version, lisibles au détail).
- **Q10 (décidée le 29/12) : oui.** Second calcul seulement pour une commande non confirmée, même moteur, sans le volume attendu, second appel dans le chargeur, aucune règle modifiée, simulation sans effet sur la commande ni sur la recommandation (section 4.7).
- **Q11 (réglée le 29/12 par le gérant).** Pas de « 5 000 L le 4 janvier » : seule la consigne « Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h. » est écrite, date tirée de `joursAvantBesoin`. Ce champ de date est exposé par le chargeur avec `evaluationSansCommande`.
- **Q12 (version 4, CADUQUE en v6).** Constat : le moteur comptait la commande en cours dès la première livraison. Réglé par DIR-4b (#781, #784), voir section 4.7.1.
- **Q13 (décidée le 30/12, avec « prévu le » et la mention claire de ce qui est compté). Wording « Le calcul inclut… ».** Les trois phrases de la section 4.2 sont ma proposition ; seule la phrase `date_inconnue` existe déjà dans la page. Recommandation : les valider telles quelles, elles sont lues dans `commandeEnCoursComptee`. À trancher par le gérant.
- **Q14 (décidée le 30/12) : oui, second calcul fait pour toute commande non confirmée, deux cas affichés seulement si l'état ou la consigne diffère.** Afficher « deux cas » seulement s'ils diffèrent ? Recommandation : oui (sinon la carte montre deux lignes identiques, B et C). Le second calcul reste fait dans le chargeur (Q10 inchangée). À trancher par le gérant.
- **Q9. Commande en cours dont la livraison est passée.** Une commande à la date de livraison dépassée et non réceptionnée : « Livraison prévue le 28/12, non constatée » ? Recommandation : l'afficher avec cette mention plutôt que de la masquer, car c'est exactement le cas où le fournisseur est à relancer. À confirmer.

## 9. Risques

- Le réordonnancement touche la carte la plus chargée de la page : le banc de la section 6 doit passer sur tous les états déjà couverts par les épreuves du moteur de commande.
- Masquer la marge ne doit jamais masquer une alerte : les causes à confirmer et les états `securite` restent affichés.
- Une commande hors NEXUS saisie à la main peut porter une date de livraison fausse : la carte la montre telle quelle et dit « à vérifier », elle ne la corrige pas.
- Deux heures sur un relevé : la version 1 d'un relevé saisi par le manager porte elle aussi l'heure de la saisie (même approximation, section 3.4). « Mesuré le » veut dire « saisi pour la première fois le » dans ce cas.

## 10. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (version 6, `origin/production` au `96be5579`) : le générateur passe maintenant contre le moteur actuel ; A, B, C rejoués avec la date de livraison (tableau de la section 4.7.1) ; commande comptée (stock prévu 10 500 L) et `date_inconnue` rejoués ; les messages DIR-4d (volet 1 : manque 15 000 L jusqu'au 29/12 ; volet 2 : 4 000 L le 24/12, prochaine commande le 24/12 ; volet 2 bis : rupture estimée le 26/12, trop tard) et le week-end de fin de mois (5 000 L puis 9 000 L) sortent du moteur ; mesure Chromium de la maquette (390 et 1 280 px, Nuit et Jour) : 4 cadres, aucun élément hors de son cadre, aucun défilement horizontal, repères sur une ligne, boutons de 44 px. **DÉCLARÉ** : le rendu dans la vraie page (position de la carte, CSS réel) n'est pas mesuré ; Q2, Q5, Q6, Q8, Q9 n'ont pas de réponse enregistrée dans les commentaires que j'ai lus ; les PR #785 et #787 n'ont pas été lues.

- **VÉRIFIÉ** (version 5) : la maquette régénérée par le vrai moteur porte les libellés du gérant (livraison confirmée, « Avec la livraison », « Sans la livraison », « Vérifiez la livraison auprès du fournisseur avant mercredi 30 décembre à 11 h. », « Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h. ») ; mesure Chromium : 4 cadres, aucun élément hors du cadre. **DÉCLARÉ** : les chiffres des exemples valent pour le moteur actuel, qui compte la commande en cours dès la première livraison (Q12) : ils changeraient si DIR-4b était retenu.
- **VÉRIFIÉ** (version 4, rejoué dans le vrai moteur par le générateur de la maquette) : exemple B (5 000 L contre 13 000 L, même échéance), exemple A (rien aujourd'hui et commande probable dans 5 jours contre 5 000 L le jour même), la date d'un scénario indépendante du volume de la commande en cours, aucun volume calculé pour une date future. **DÉCLARÉ** : la forme exacte de `evaluationSansCommande` dans le chargeur (non écrite), l'effet d'un second appel sur le temps de chargement de la page (non mesuré), le rendu réel de la carte courte dans la page complète.
- **VÉRIFIÉ** (version 3, lu dans le dépôt) : le moteur ajoute le volume de la commande retenue au stock prévu sans condition de confirmation (l.592), il n'en retient qu'une par carburant (p0-fixes l.388), `margeJours` vaut `null` sans consommation (l.621), `evaluerCarburant` accepte un volume de commande en argument et n'est appelé qu'une fois par carburant par le chargeur.
- **VÉRIFIÉ** (lu dans le dépôt, section 3) : la lecture des commandes en cours et ses statuts, les écritures `hors_nexus` et `confirmee_fournisseur`, la phrase unique actuelle sur la commande en cours, l'ordre de la carte, les formulations multiples de la consigne, la formule de `margeJours`, le seuil de 5 jours, la séparation entre l'état du carburant et son niveau de fiabilité, l'écrasement de `mesure_le` par une correction, la table des versions et sa politique de lecture.
- **DÉCLARÉ, non vérifié ici** : la valeur de 30 jours sur l'historique réel (non lu) ; l'origine des « milliers de jours » sur la page réelle (aucune lecture de données) ; le comportement du banc de la page avec les trois lots #747, #749, #751 sur les cas réels ; le contenu réel de `carburant_commandes` et des versions de relevés ; la position de la carte à 375 × 812 dans la page complète.
- Aucun chiffre réel, aucun nom de station, aucun nom d'employé dans cette fiche ni dans la maquette.
