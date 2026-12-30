# COMMANDE-ECHUE : la carte sait quoi vérifier quand la livraison prévue est passée

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde). **Le skill `nexus-design-experience` n'est pas disponible dans cette session** : je le dis, je n'en simule pas les sorties ; j'ai lu le référentiel v1.3 et je l'applique.
Origine : demande de Guardian (commentaire 8207060456). **Cette PR ne contient que cette fiche, la maquette, son générateur, le fichier de calculs et les deux scripts de simulation.** Aucun code de moteur ni de page, aucune migration, aucune lecture de base, aucun fichier gelé touché.

**Décisions du gérant du 30/12 (relayées par Guardian, 8207559984), intégrées dans cette version.** (1) Une commande échue sans réception n'ajoute pas ses litres au stock prévu ; elle reste visible et ouverte. (2) Deux résultats seulement si la décision change, sinon une consigne et une alerte de vérification. (3) Volume reçu = bon de livraison ; si le jaugeage utilisé contient déjà la livraison, pas de second ajout. (4) Report : nouvelle date structurée, ancienne date, nouvelle date, auteur et heure ajoutés en tête du commentaire sans effacer l'historique. (5) Livraison du jour : une heure convenue compte ; sinon « Réception à vérifier » à partir de 20:00 heure de la station (seuil configurable plus tard) ; le risque de rupture reste visible avant 20:00. (6) Partielle : la commande reste ouverte pour le solde seul, sans supposer une nouvelle date. (7) Deux textes, chacun à sa place ; #791 garde son texte jusqu'au code de ce lot. (8) Au-delà de 7 jours : clôture manuelle seulement, lot ultérieur. (9) Rattachement : même station, même carburant, réception effective postérieure à la commande ; doute : vérification ; mêmes litres jamais affectés à deux commandes. (10) Simulation jour par jour obligatoire avant le « go code » : section 3bis.

**C'est un changement de règle du moteur.** Rien n'est codé avant l'arbitrage du gérant sur les questions de la section 9 et son « go code ».

**Base des rejeux (dite explicitement).** `origin/production` au `96be5579d98459173579412067d2a53522d76394`. Le moteur est `nexus-carburant-commande-moteur.js` de cette base, **chargé tel quel** (via `vm`) ; la règle proposée est appliquée à une **copie en mémoire** (`commande-echue-calculs.js`, fonction `appliquerRegle`, qui échoue si une ancre de texte n'est pas unique). Rien de la règle n'est écrit dans le dépôt. Le moteur de la branche DIR-4 (`claude/dir4-prochaine-commande-code`, tête `63e6b3dd0525d0fbae467ac4136800ac03a68715`, fiche #761) est **identique** à celui de `production` : DIR-4 ne touche pas au calcul.

## 1. Ce que le code fait aujourd'hui (VÉRIFIÉ, `96be5579`)

1. **Une commande échue est comptée comme reçue aujourd'hui.** `commandeEnCoursComptee` (moteur l.584 à 591) rend `comptee: true` dès que `date <= livraisonScenarioISO`, donc pour toute date **passée**. Le commentaire l.581 à 583 le dit : « une date passée est donc comptée, comme avant ». `evaluerScenarioCommande` (l.596 à 606) ajoute alors le volume entier au stock prévu à la livraison.
2. **Une commande reste « en cours » tant qu'aucune réception ne l'a fermée.** `chargerCommandeEnCoursParCarburant` (couche données l.233 et p0-fixes l.374) lit les statuts `validee`, `modifiee`, `confirmee_fournisseur`, `hors_nexus`, sans borne de date. Seul `rapprocherCommandeReception` (l.1004) passe la commande à `livree`. Il est appelé par la page Réception (`NEXUS-Carburant-Reception-v1.html` l.1766 à 1790), **« best-effort, non bloquant »** (commentaire l.1766 à 1775) : si le rapprochement échoue, la commande reste « validée » et échue. Il ferme **toute la commande**, sans comparer le volume reçu au volume commandé.
3. **La couche données ajoute le bon de livraison du jour au jaugeage d'ouverture, sans comparer les heures.** `nexus-carburants-p0-fixes.js` l.466 : `stockAncre = ouverture + livraisonJour` ; l.427 : `r.stockActuelL + livraison`. `chargerLivraisonsDocumentaires` (l.138 à 152) filtre les visites sur `date_visite` seulement. Si le camion est passé **avant** le jaugeage du matin, le volume est compté deux fois. `heure_fin` de la visite (`timestamptz`, migration `20260815114849` l.39) et `mesure_le` du relevé (`timestamptz`, migration `20260821200912`) existent, mais cette addition ne les compare pas.
4. **Aucune fonction ne change la date de livraison d'une commande engagée.** `livraison_prevue_le` n'est écrit qu'à la validation (`validerCommande` l.923 à 934) et à l'enregistrement d'une commande hors NEXUS (l.961 à 973), les deux **refusent une date passée** (`date_livraison_passee`, l.927 et l.966). La politique RLS `modification_manager_carburant_commandes` (migration `20260824183230` l.134) autorise pourtant la modification par le manager et le gérant du site : le droit existe, l'action non.
5. **Seul signal existant** : `livraisonEnCoursCoherente` (moteur l.1079 à 1084, appelé l.1668) fait baisser la confiance quand la livraison est passée. Elle ne change ni le stock prévu ni le volume.
6. **L'affichage de DIR-4** (branche `claude/dir4-prochaine-commande-code`, `nexus-carburant-commande-affichage.js` l.116 à 127 et fiche l.129) : pour une livraison passée **comptée**, il écrit la cause « Livraison du 28/12 à confirmer : réception non enregistrée dans NEXUS », retire « Rien à faire » et affiche la ligne « Livraison prévue le 28/12 · Réception non enregistrée dans NEXUS ». Il ne change pas le calcul.

**Constat central.** Le jaugeage du matin est un stock **physique**. Si la livraison prévue est antérieure à ce jaugeage, un camion passé est **déjà dedans**, et un camion non passé n'y est pas : dans les deux cas, ajouter le volume de la commande est faux, sauf si le camion arrive plus tard dans la journée. Le moteur actuel suppose ce cas, silencieusement.

## 2. La règle proposée

**Définition.** Une commande engagée est **échue** quand sa date de livraison prévue est antérieure à aujourd'hui, ou égale à aujourd'hui après l'heure limite (section 2.5), et qu'aucune réception rapprochée n'existe pour elle.

**2.1 Réception à vérifier (état par défaut d'une commande échue sans réception).** Le moteur **ne compte pas** ses litres dans le stock prévu : motif `reception_a_verifier` dans `commandeEnCoursComptee`, `comptee: false`. Aucun autre calcul ne change. La carte écrit « Livraison prévue le 28/12 · Réception à vérifier », avec le carburant et le volume, et « Ces 15 000 L ne sont pas comptés dans le stock prévu. »

**2.2 Deux hypothèses, jamais deux commandes.** Quand la décision dépend du camion, la carte montre **les deux résultats** et demande de vérifier la réception avant de recommander. La décision dépend du camion quand l'état **ou** le volume conseillé diffère entre les deux évaluations. Sinon, une seule ligne et la mention « Réception à vérifier ». Les deux évaluations sont deux appels du même moteur (aucune soustraction dans la page, comme DIR-4) :
- « Sans la livraison » : camion non passé, la règle ci-dessus (volume de la commande à 0) ;
- « Avec la livraison » : le camion arrive aujourd'hui, après le jaugeage, appel du moteur avec la date de livraison forcée à aujourd'hui (c'est le comportement actuel).
La carte garde l'intitulé de DIR-4, « Deux cas, une seule commande à passer », et ses repères « Avec la livraison » et « Sans la livraison » : une seule commande reste à passer, jamais deux. Ligne de recommandation : « Commande conseillée : à décider après vérification de la réception ».

**2.3 Camion passé : rapprocher la réception du jaugeage utilisé.** NEXUS sait l'ordre grâce à deux horodatages **déjà en base** (VÉRIFIÉ, noms lus dans les migrations) : `carburant_reception_visites.heure_fin` (fin de la visite, précise) et `carburant_releves.mesure_le` (instant du jaugeage ; migration l.17 : précis pour la réception et le pompiste, **approximé par `created_at` pour un relevé saisi par le manager**, « faute de mieux »). La couche données `chargerDernieresAncresReception` (`nexus-carburant-donnees.js` l.228 à 262) lit déjà `heure_fin` et `jaugeage_apres_le` pour le contrôle de cohérence. Règle :
- `heure_fin` **avant** `mesure_le` : les litres sont **déjà dans le jaugeage** ; on n'ajoute rien (cas 2a) ;
- `heure_fin` **après** `mesure_le` : on ajoute le volume réellement reçu, **une seule fois** (cas 2b) ;
- réception enregistrée mais **non rapprochée** de la commande (rapprochement en échec) : la commande est traitée comme reçue pour ce volume, litres comptés une fois, la carte le dit (cas 2c) ;
- `heure_fin` ou `mesure_le` absent, ou `mesure_le` approximé : **on n'ajoute rien et la carte dit « à vérifier »** (ESTIMÉ, jamais deviné).
**Volume reçu** : le bon de livraison (`quantite_bl_l`), source déjà utilisée par p0-fixes ; l'écart avec la différence mesurée (`jaugeage_apres_l` moins `jaugeage_avant_l`) reste dans le contrôle de réception existant, pas dans ce calcul (12.4 : une seule voix).
**Appariement visite et commande** (PROPOSÉ) : même carburant, visite terminée (ni `en_cours` ni `annulee_doublon`), `date_visite` postérieure à la date de la commande. Plusieurs visites candidates ou empreinte ambiguë (règle `visitesAmbigues` de p0-fixes l.186 à 188) : « à vérifier », rien n'est compté.

**2.4 Camion non passé.** Les litres ne sont pas comptés (état par défaut). Si le fournisseur annonce une **nouvelle date**, le calcul repart de cette date : la même ligne de commande reçoit la nouvelle `livraison_prevue_le` (section 6) ; le moteur la compte quand elle tombe au plus tard le jour de livraison du scénario (règle DIR-4b existante, inchangée), sinon motif `livraison_apres_scenario` et la carte dit « avant cette livraison » si la rupture estimée la précède (cas 3).

**2.5 Livraison prévue aujourd'hui (décidée le 30/12).** **Où vit l'heure convenue aujourd'hui : nulle part** (VÉRIFIÉ au `96be5579` : `carburant_commandes` n'a que `livraison_prevue_le`, une date ; `cutoff_heure` est l'heure limite pour **passer** la commande, `confirmee_fournisseur_le` l'instant de la confirmation du fournisseur ; aucun champ `heure_livraison` ; seul un test vérifie que `heureLivraison` est absent d'une fiche). Règle décidée : si une heure a été convenue, elle compte ; sinon, la commande n'est pas déclarée en retard le matin (elle reste comptée comme aujourd'hui) et la carte affiche « Réception à vérifier » **à partir de 20:00 dans le fuseau de la station** (DIR-4 lit déjà ce fuseau). Le seuil pourra devenir un réglage de la station plus tard. **Une heure convenue n'étant stockée nulle part, le premier lot de code applique le seuil de 20:00 seul** ; un champ d'heure convenue est la question Q12. **Le risque de rupture reste visible avant 20:00** : le matin du jour prévu, le moteur compte encore la commande, mais l'alerte « Vérifiez si le camion est passé » et le stock minimum restent affichés (simulation S1b : 08:00 identique avant et après, un stock bas reste signalé). Fuseau absent : pas d'échéance le jour même, seulement à partir du lendemain.

**2.6 Livraison partielle.** Réception enregistrée pour une part du volume commandé : les litres reçus sont comptés **une fois** (règle 2.3), le **reste** (volume commandé moins volume reçu) est une commande échue « Réception à vérifier » **non comptée**. Aujourd'hui la page Réception ferme toute la commande (point 2 de la section 1) : le reste disparaît sans trace. **Décidé le 30/12 : la commande reste ouverte pour le solde seul** (6 000 L dans l'exemple) ; on ne suppose jamais que le reste arrive à une nouvelle date sans confirmation (aucune date n'est inventée : la date prévue d'origine reste, le reste est « Réception à vérifier ») ; l'action « Solder le reste » est un lot ultérieur. Le code devra donc cesser de fermer toute la commande (point 2 de la section 1) et conserver le volume restant.

**Ce que la règle ne change pas.** Les commandes dont la livraison est à venir, ou aujourd'hui avant l'heure limite : résultats identiques (section 3.2). Les statuts `livree`, `annulee`, `reportee` : hors règle. Le calcul des états, la réserve, le pont, l'arrondi, le plafond camion : intacts.

## 2bis. Défaut distinct : le bon du jour compté deux fois (cas 2a)

**Ce n'est pas une règle des commandes échues.** Il concerne la production actuelle, avec ou sans commande en cours (Guardian, 8207400557 ; la priorité « urgente » est levée depuis sa lecture en Production, 8207441796, voir ci-dessous). Il vient de la couche données, pas du moteur.

**Constat (VÉRIFIÉ, `96be5579`).** `nexus-carburants-p0-fixes.js` l.466 (`stockAncre = ouverture + livraisonJour`) et l.427 (`r.stockActuelL + livraison`) ajoutent les bons de livraison dont `date_visite` est aujourd'hui au jaugeage d'ouverture. L'heure n'est pas comparée. Camion passé **avant** le jaugeage du matin : litres comptés deux fois (cas 2a rejoué : +15 000 L, « Confortable » à tort, rupture annoncée le 23/01 au lieu du 18/01). Camion passé après : correct (cas 2b, aucun changement).

**Peut-il être corrigé seul, sans attendre l'arbitrage des commandes échues ? Oui** (ESTIMÉ, d'après la lecture du code : aucun lien de données avec `commandeEnCoursComptee`, `chargerLivraisonsDocumentaires` ne lit pas les commandes).
- **Ce que cela demanderait** : dans `chargerLivraisonsDocumentaires` et ses deux usages (l.427 et l.466), ne retenir comme « livraison du jour à ajouter » que les visites dont `heure_fin` est **postérieure** à `mesure_le` du jaugeage d'ouverture utilisé ; `heure_fin` antérieure : rien d'ajouté ; `heure_fin` ou `mesure_le` absent, ou `mesure_le` approximé : rien d'ajouté et la fiabilité du stock baisse (« à vérifier », jamais deviné). Les mêmes horodatages que la règle 2.3, lus par la couche qui les lit déjà ailleurs (`nexus-carburant-donnees.js` l.228 à 262).
- **Épreuves propres** : réception avant le jaugeage (rien d'ajouté, mutant : comparaison sur la date seule, comme aujourd'hui) ; après (ajouté une fois, mutants : ajouté deux fois, jamais ajouté) ; heure absente ou approximative (rien d'ajouté, mutant : l'ordre est deviné) ; visites ambiguës (comportement actuel conservé, mutant : règle contournée). Ce sont les épreuves 5, 6 et 8 de la section 7, qui s'écrivent sans commande.
- **Ce que cela ne demanderait pas** : aucune modification de `commandeEnCoursComptee` ni du moteur, aucun nouveau texte de carte (seulement la phrase « à vérifier » quand l'ordre est inconnu), aucune action « Nouvelle date », aucune migration, aucune décision du gérant sur l'heure limite, la livraison partielle ou la clôture.
- **Ce qui reste hors de ce défaut** : le cas 2c (réception non rapprochée de la commande, litres comptés par le moteur via la commande) dépend de la règle des commandes échues ; il n'est pas corrigé par la seule couche données.
- **Lecture Production de Guardian, 30/12 (son site seulement, sur GO du gérant, constats consignés sans modification)** : juillet à décembre, 16 visites de réception le jour d'un jaugeage ; 14 se terminent après l'heure du jaugeage du jour, 0 avant ; 2 n'ont pas de relevé à leur date ; aucun relevé de ces jours n'a de `mesure_le` égal à `created_at`. **Le double comptage du cas 2a ne s'est jamais produit sur ce site à ce jour.** Le défaut reste réel (le code l'autorise) et la règle 2.3 garde sa place dans le lot ; il n'est plus « urgent ». Ces chiffres sont ceux de Guardian, pas une lecture de ma part (aucune lecture Production de mon côté).
- **Risque de ce correctif seul** : si beaucoup de `mesure_le` sont approximés, il dira souvent « à vérifier » au lieu d'additionner, donc un stock moins souvent fiable (section 11).

## 3. Les cas rejoués dans le vrai moteur

Station A (fictive), SP95, cuve 28 000 L, 3 000 L par jour, **mardi 12/01/2027** (régime ordinaire, hors fin de mois), commande de 15 000 L prévue lundi 11/01. « Avant » : `production` telle quelle. « Après » : règle en mémoire. Les **entrées** des cas 2 à 5 (jaugeages, bons de livraison) sont **reconstituées d'après la lecture du code**, pas observées en base : ce que le moteur en fait est VÉRIFIÉ, la fréquence de ces situations est DÉCLARÉE.

| Cas | Version | État | Stock prévu à la livraison | Commande conseillée | Rupture estimée |
|---|---|---|---|---|---|
| **1 Réception à vérifier** (jaugeage 7 000 L, rien enregistré) | Avant (litres comptés) | À anticiper | 19 000 L (livraison du 13/01) | aucune | 19/01 |
| | Après, sans la livraison | Sécurité | 4 000 L | **24 000 L** | **14/01** |
| | Après, avec la livraison | À anticiper | 19 000 L | aucune | 19/01 |
| **2a Camion passé avant le jaugeage** (réception 06:10, jaugeage 07:50 à 20 500 L) | Avant (jaugeage + bon du jour) | Confortable | 32 500 L | aucune | 23/01 |
| | Après | À anticiper | 17 500 L | aucune | 18/01 |
| **2b Camion passé après le jaugeage** (jaugeage 07:45 à 5 500 L, réception 09:20, 15 000 L) | Avant | À anticiper | 17 500 L | aucune | 18/01 |
| | Après | identique | 17 500 L | aucune | 18/01 |
| **2c Réception non rapprochée** (même réception que 2b, commande restée « validée ») | Avant (comptée deux fois) | Confortable | 32 500 L | aucune | 23/01 |
| | Après | À anticiper | 17 500 L | aucune | 18/01 |
| **3 Camion non passé, nouvelle date vendredi 15/01** (jaugeage 7 000 L) | Avant (ancienne date comptée) | À anticiper | 19 000 L | aucune | 19/01 |
| | Après | Sécurité | 4 000 L | **24 000 L** | **14/01**, avant la livraison du 15/01 |
| **4 Livraison partielle** (9 000 L reçus sur 15 000 L, jaugeage 5 500 L) | Avant, commande fermée par la réception | À anticiper | 11 500 L | aucune | 16/01 |
| | Avant, commande non rapprochée (comptée deux fois) | Confortable | 26 500 L | aucune | 21/01 |
| | Après (9 000 L comptés, reste 6 000 L non compté) | À anticiper | 11 500 L | aucune | 16/01 |
| **5a Prévue aujourd'hui, 09:00** | Avant | À anticiper | 19 000 L | aucune | 19/01 |
| | Après | identique | 19 000 L | aucune | 19/01 |
| **5b Prévue aujourd'hui, 20:30** (rien reçu) | Avant | À anticiper | 16 000 L (livraison du 14/01) | aucune | 19/01 |
| | Après, sans la livraison | Sécurité | 1 000 L | **27 000 L** | **14/01** |
| | Après, avec la livraison | À anticiper | 16 000 L | aucune | 19/01 |

Ce que les cas disent :
- **Cas 1 et 5b : la décision dépend du camion** (aucune commande contre 24 000 L, ou 27 000 L). C'est exactement le cas où la carte doit montrer les deux résultats et demander la vérification : « Avec la livraison » est ce que le moteur actuel affiche seul.
- **Cas 2a et 2c : le moteur actuel surestime le stock de 15 000 L** et affiche « Confortable » à tort (le stock réel prévu est 17 500 L, rupture le 18/01 et non le 23/01). L'erreur est silencieuse.
- **Cas 2b : aucun changement**, la couche actuelle est juste ; c'est la preuve que la règle de l'heure ne dégrade pas le cas ordinaire.
- **Cas 3 : une livraison annoncée après la rupture** se voit enfin (rupture le 14/01, livraison le 15/01) ; le moteur actuel compte l'ancienne date et reste « À anticiper ».
- **Cas 4 : le reste de 6 000 L ne change pas la décision ici** (11 500 L dans les deux cas) : une seule ligne suffit, avec la mention du reste. La règle compte pour la cohérence, pas pour ce chiffre.

### 3.1 Garde de cohérence

`node docs/conception/maquettes/commande-echue-calculs.js` rejoue les 20 évaluations de la section 3 et **échoue** si l'une des 11 affirmations de la section 3 n'est pas produite par le moteur (par exemple « après, la commande n'est pas comptée et la décision change »). Dernière exécution : 12 lignes OK (les 11 affirmations et la non-régression).

### 3.2 Non-régression

720 simulations de commandes **non échues** (cinq jours de départ, neuf niveaux de stock, huit dates de livraison de aujourd'hui à J+7, deux volumes), avant et après : **0 différence** d'état, de stock prévu, de volume ou de rupture. Les mêmes 720 simulations avec une date **échue** : le résultat change dans les 720, ce qui est le but.

## 3bis. Simulation jour par jour (obligatoire, décidée le 30/12)

**Ce que c'est.** Le script `docs/conception/maquettes/commande-echue-simulation.js` (`node`, aucune base lue, valeurs fictives : « Station A (fictive) », cuve de 28 000 L, 3 000 L de ventes par jour) rejoue **12 jours** avec le **vrai moteur de `production` (`96be5579`)** chargé tel quel, et la même chose avec la règle posée **en mémoire** (jamais écrite dans le dépôt). Chaque jour : un jaugeage à 08:00 (et une seconde évaluation à 20:30 dans le scénario S1), le système ne connaît que la commande en cours, le jaugeage et les réceptions **saisies** ; le monde (stock physique, camions) est simulé à côté. Le gérant passe la commande que le moteur conseille (état « Moment idéal » ou « Sécurité »), au plus une par jour. Deux comportements « après » : **le gérant suit le moteur** tel quel, ou **le gérant vérifie la réception** (il corrige la date, clôt ou annule d'après la réalité, comme la carte le lui demande).

**Mesures.** Stock minimum, jours de rupture (stock physique de fin de journée négatif), volumes commandés, **doubles commandes** (commande passée alors qu'un camion annoncé n'est pas encore arrivé) et jours où le stock physique de début de journée dépasse la cuve. **Les chiffres sont des conséquences de la simulation, pas une mesure de la réalité.**

**Rejouer :** `node docs/conception/maquettes/commande-echue-simulation.js` (14 lignes OK, code de sortie 0) ; `--markdown` régénère les tableaux ci-dessous ; `MUTANT=regle` (moteur de production à la place de la règle) et `MUTANT=heure` (la couche données « après » ignore l'heure du jaugeage) **doivent échouer** (vérifié : code de sortie 1 dans les deux cas).

**Lecture d'ensemble (VÉRIFIÉ, rejoué).**
- **Ce que la règle apporte.** S2 (report) : stock minimum de -6 000 L (2 jours de rupture) avant, 0 L (aucune rupture) après. S5 (camion jamais venu) : -9 000 L et 3 jours de rupture avant, 0 L et aucune rupture après. S6 (camion venu, réception non saisie) : -3 000 L et 1 jour de rupture avant, 6 000 L et aucune rupture après, 1 commande de 22 000 L au lieu de 2 de 40 000 L au total. S4a (jaugeage avant la livraison) : le moteur actuel compte le bon deux fois, la première commande est passée un jour trop tard ; après, stock minimum de 6 000 L contre 3 000 L et 37 000 L commandés contre 46 000 L.
- **Ce que la règle coûte.** S1 (passage de 20 h) : si le gérant **suit le moteur sans vérifier**, la règle fait conseiller une commande de 30 000 L pendant que le camion en retard arrive le lendemain : **1 double commande et 3 jours au-dessus de la cuve** ; avec la vérification demandée par la carte, 0 double, comme avant. C'est le risque métier principal de la section 8, chiffré. S2 : un second camion arrive en plus du camion reporté (1 double commande, 2 jours au-dessus de la cuve), mais sans rupture.
- **Ce qui ne change pas.** S3 (partielle) : mêmes états, mêmes commandes, mêmes stocks ; seule la mention « Réception à vérifier » apparaît sur le solde. S4b (jaugeage puis livraison) : aucun jour ne change. S1b : le matin du jour prévu, l'évaluation est identique avant et après. Non-régression N1 à N4 (sans commande échue : mi-janvier, cuve de 16 000 L, fin de mois, soir évalué chaque jour) : **journaux identiques, jour par jour, avant et après**, pour les deux comportements.
- **Limite du moteur actuel mise en évidence (S7, VÉRIFIÉ, ne dépend pas de la règle).** Pour une commande **comptée** dont la date est dans le futur, le moteur n'alerte pas d'un **trou de stock avant l'arrivée** : le stock tombe à 0 avant le camion annoncé le 11/01 sans qu'aucune évaluation passe en « Sécurité » ou « Moment idéal ». Les phrases « rupture estimée avant cette livraison » de la section 4 ne viennent donc pas d'un champ du moteur : elles seraient calculées par un petit calcul lecture seule (comme `commandeImpossible.ruptureEstimeeLe` dans DIR-4d). C'est la question Q11.

**Couche données : ce qui est rejoué et ce qui ne l'est pas (honnêtement).**
- `docs/conception/maquettes/commande-echue-p0.js` (`node`, 5 cas P1 à P5) charge **le vrai `nexus-carburants-p0-fixes.js`**, le vrai `nexus-carburant-commande-donnees-core.js` et le vrai moteur, sur une **base simulée en mémoire** (faux client Supabase, même méthode que `test_carburant_commande_p0_traversee_reliquat_20260907.js`). VÉRIFIÉ : réception à 06:10 et jaugeage à 07:50 : la production lit 24 000 L (15 000 + 9 000 : bon compté deux fois), la règle lit 15 000 L ; réception après le jaugeage : 15 000 L dans les deux cas ; sans réception : identique ; commande échue sans réception : comptée en production (`comptee`), non comptée après (`reception_a_verifier`), et la commande conseillée passe de 0 à 25 000 L (P4) ; camion venu avant le jaugeage mais non saisi : la décision change (P5).
- **Non rejoué** : la règle « après » de la couche données (comparaison d'heure) est un correctif **posé en mémoire sur le texte de p0-fixes** (3 ancres, chacune vérifiée unique) : ce n'est pas le code livré, il n'existe pas. Le simulateur jour par jour **ne passe pas par cette couche** (il en reprend l'addition en trois lignes, transcrites de p0-fixes l.427 et 466 : c'est une transcription, pas le code réel ; P1 à P5 en vérifient le résultat sur le vrai code pour les cas qu'ils couvrent). Ni le rapprochement `rapprocherCommandeReception`, ni l'écriture de la nouvelle date, ni l'affichage ne sont rejoués ; la saisie d'une réception est simulée par une ligne de données.

#### S1 passage de 20 h (camion en retard d'un jour, réception saisie)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | 3 000 L | 0 | 1 | 22 000 L | 0 | 0 |
| Après, le gérant suit le moteur | 3 000 L | 0 | 1 | 30 000 L | 1 | 3 |
| Après, le gérant vérifie la réception | 3 000 L | 0 | 1 | 22 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 07/01 20:30 | 6 000 L | À anticiper, aucune commande, commande en cours comptée | 6 000 L | Sécurité, commande de 30 000 L, non comptée (réception à vérifier) |
| 08/01 08:00 | 3 000 L | À anticiper, aucune commande, commande en cours comptée | 3 000 L | Confortable, aucune commande, commande en cours comptée |
| 08/01 20:30 | 18 000 L | À anticiper, aucune commande | 18 000 L | Confortable, aucune commande, commande en cours comptée |
| 09/01 08:00 | 15 000 L | À anticiper, aucune commande | 15 000 L | Confortable, aucune commande, commande en cours comptée |
| 09/01 20:30 | 15 000 L | À anticiper, aucune commande | 15 000 L | Confortable, aucune commande, commande en cours comptée |
| 10/01 08:00 | 12 000 L | À anticiper, aucune commande | 12 000 L | Confortable, aucune commande, commande en cours comptée |
| 10/01 20:30 | 12 000 L | À anticiper, aucune commande | 12 000 L | Confortable, aucune commande, commande en cours comptée |
| 11/01 08:00 | 9 000 L | Moment idéal, commande de 22 000 L | 9 000 L | Confortable, aucune commande, commande en cours comptée |
| 13/01 20:30 | 25 000 L | À anticiper, aucune commande | 33 000 L | Confortable, aucune commande |
| 14/01 08:00 | 22 000 L | À anticiper, aucune commande | 30 000 L | Confortable, aucune commande |

Si le gérant vérifie la réception, aucun jour ne diffère de l'avant.

#### S1b risque de rupture avant 20 h (stock bas, livraison du jour attendue)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | 5 000 L | 0 | 2 | 44 000 L | 1 | 2 |
| Après, le gérant suit le moteur | 5 000 L | 0 | 2 | 44 000 L | 1 | 2 |
| Après, le gérant vérifie la réception | 5 000 L | 0 | 2 | 44 000 L | 1 | 2 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 07/01 20:30 | 25 000 L | Confortable, aucune commande, commande en cours comptée | 25 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 08/01 08:00 | 22 000 L | Confortable, aucune commande, commande en cours comptée | 22 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |

Si le gérant vérifie la réception, aucun jour ne diffère de l'avant.

#### S2 report (camion annoncé le 13/01, six jours après la date prévue)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | -6 000 L | 2 | 1 | 22 000 L | 1 | 0 |
| Après, le gérant suit le moteur | 0 L | 0 | 1 | 28 000 L | 1 | 2 |
| Après, le gérant vérifie la réception | 0 L | 0 | 1 | 28 000 L | 1 | 2 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 08/01 08:00 | 9 000 L | À anticiper, aucune commande, commande en cours comptée | 9 000 L | Sécurité, commande de 28 000 L, non comptée (réception à vérifier) |
| 09/01 08:00 | 6 000 L | À anticiper, aucune commande, commande en cours comptée | 6 000 L | Confortable, aucune commande, commande en cours comptée |
| 10/01 08:00 | 3 000 L | À anticiper, aucune commande, commande en cours comptée | 3 000 L | Confortable, aucune commande, commande en cours comptée |
| 11/01 08:00 | 0 L | À anticiper, aucune commande, commande en cours comptée | 0 L | Confortable, aucune commande, commande en cours comptée |
| 12/01 08:00 | -3 000 L | À anticiper, aucune commande, commande en cours comptée | 25 000 L | Confortable, aucune commande, non comptée (réception à vérifier) |
| 13/01 08:00 | -6 000 L | Moment idéal, commande de 22 000 L, commande en cours comptée | 22 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 15/01 08:00 | 25 000 L | À anticiper, aucune commande | 31 000 L | Confortable, aucune commande |

Si le gérant vérifie la réception, les jours qui diffèrent de l'avant sont : 08/01 08:00, 09/01 08:00, 10/01 08:00, 11/01 08:00, 12/01 08:00, 13/01 08:00, 15/01 08:00.

#### S7 limite connue : report à une date comptée mais après le creux (camion annoncé le 11/01, stock 15 000 L)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | -3 000 L | 1 | 1 | 22 000 L | 0 | 0 |
| Après, le gérant suit le moteur | -3 000 L | 1 | 1 | 30 000 L | 1 | 4 |
| Après, le gérant vérifie la réception | -3 000 L | 1 | 1 | 22 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 08/01 08:00 | 6 000 L | À anticiper, aucune commande, commande en cours comptée | 6 000 L | Sécurité, commande de 30 000 L, non comptée (réception à vérifier) |
| 09/01 08:00 | 3 000 L | À anticiper, aucune commande, commande en cours comptée | 3 000 L | Confortable, aucune commande, commande en cours comptée |
| 10/01 08:00 | 0 L | À anticiper, aucune commande, commande en cours comptée | 0 L | Confortable, aucune commande, commande en cours comptée |
| 11/01 08:00 | -3 000 L | À anticiper, aucune commande, commande en cours comptée | -3 000 L | Confortable, aucune commande, commande en cours comptée |
| 12/01 08:00 | 9 000 L | Moment idéal, commande de 22 000 L | 39 000 L | Confortable, aucune commande |
| 15/01 08:00 | 22 000 L | À anticiper, aucune commande | 30 000 L | Confortable, aucune commande |

Si le gérant vérifie la réception, aucun jour ne diffère de l'avant.

#### S3 livraison partielle (9 000 L reçus sur 15 000 L, le solde ne vient pas)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | 3 000 L | 0 | 2 | 46 000 L | 0 | 0 |
| Après, le gérant suit le moteur | 3 000 L | 0 | 2 | 46 000 L | 0 | 0 |
| Après, le gérant vérifie la réception | 3 000 L | 0 | 2 | 46 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 08/01 08:00 | 12 000 L | Sécurité, commande de 25 000 L | 12 000 L | Sécurité, commande de 25 000 L, non comptée (réception à vérifier) |
| 12/01 08:00 | 25 000 L | Confortable, aucune commande | 25 000 L | Confortable, aucune commande, non comptée (réception à vérifier) |
| 13/01 08:00 | 22 000 L | À anticiper, aucune commande | 22 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 14/01 08:00 | 19 000 L | À anticiper, aucune commande | 19 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 15/01 08:00 | 16 000 L | Moment idéal, commande de 21 000 L | 16 000 L | Moment idéal, commande de 21 000 L, non comptée (réception à vérifier) |

Le gérant qui vérifie la réception obtient les mêmes lignes.

#### S4a jaugeage AVANT la livraison (camion à 06:10, jaugeage à 08:00, réception saisie)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | 3 000 L | 0 | 2 | 46 000 L | 0 | 0 |
| Après, le gérant suit le moteur | 6 000 L | 0 | 2 | 37 000 L | 0 | 0 |
| Après, le gérant vérifie la réception | 6 000 L | 0 | 2 | 37 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 07/01 08:00 | 24 000 L | Confortable, aucune commande | 15 000 L | Moment idéal, commande de 16 000 L |
| 08/01 08:00 | 12 000 L | Sécurité, commande de 25 000 L | 12 000 L | À anticiper, aucune commande, commande en cours comptée |
| 09/01 08:00 | 9 000 L | Confortable, aucune commande, commande en cours comptée | 25 000 L | À anticiper, aucune commande |
| 10/01 08:00 | 6 000 L | Confortable, aucune commande, commande en cours comptée | 22 000 L | À anticiper, aucune commande |
| 11/01 08:00 | 3 000 L | Confortable, aucune commande, commande en cours comptée | 19 000 L | À anticiper, aucune commande |
| 12/01 08:00 | 25 000 L | Confortable, aucune commande | 16 000 L | À anticiper, aucune commande |
| 14/01 08:00 | 19 000 L | À anticiper, aucune commande | 10 000 L | Moment idéal, commande de 21 000 L |
| 15/01 08:00 | 16 000 L | Moment idéal, commande de 21 000 L | 7 000 L | À anticiper, aucune commande, commande en cours comptée |
| 16/01 08:00 | 13 000 L | Confortable, aucune commande, commande en cours comptée | 25 000 L | À anticiper, aucune commande |

Le gérant qui vérifie la réception obtient les mêmes lignes.

#### S4b jaugeage puis livraison (camion à 09:20, réception saisie)

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | 6 000 L | 0 | 2 | 37 000 L | 1 | 0 |
| Après, le gérant suit le moteur | 6 000 L | 0 | 2 | 37 000 L | 1 | 0 |
| Après, le gérant vérifie la réception | 6 000 L | 0 | 2 | 37 000 L | 1 | 0 |

Aucun jour ne change.

#### S5 commande échue, le camion n'est jamais venu

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | -9 000 L | 3 | 2 | 40 000 L | 1 | 0 |
| Après, le gérant suit le moteur | 0 L | 0 | 2 | 49 000 L | 0 | 0 |
| Après, le gérant vérifie la réception | 0 L | 0 | 2 | 49 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 08/01 08:00 | 9 000 L | À anticiper, aucune commande, commande en cours comptée | 9 000 L | Sécurité, commande de 28 000 L, non comptée (réception à vérifier) |
| 09/01 08:00 | 6 000 L | À anticiper, aucune commande, commande en cours comptée | 6 000 L | Confortable, aucune commande, commande en cours comptée |
| 10/01 08:00 | 3 000 L | À anticiper, aucune commande, commande en cours comptée | 3 000 L | Confortable, aucune commande, commande en cours comptée |
| 11/01 08:00 | 0 L | À anticiper, aucune commande, commande en cours comptée | 0 L | Confortable, aucune commande, commande en cours comptée |
| 12/01 08:00 | -3 000 L | À anticiper, aucune commande, commande en cours comptée | 25 000 L | Confortable, aucune commande, non comptée (réception à vérifier) |
| 13/01 08:00 | -6 000 L | Moment idéal, commande de 22 000 L, commande en cours comptée | 22 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 14/01 08:00 | -9 000 L | Moment idéal, commande de 18 000 L, commande en cours comptée | 19 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 15/01 08:00 | 10 000 L | À anticiper, aucune commande, commande en cours comptée | 16 000 L | Moment idéal, commande de 21 000 L, non comptée (réception à vérifier) |

Le gérant qui vérifie la réception obtient les mêmes lignes.

#### S6 commande échue, le camion est venu avant le jaugeage mais la réception n'a pas été saisie

| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |
|---|---|---|---|---|---|---|
| Avant (production) | -3 000 L | 1 | 2 | 40 000 L | 1 | 0 |
| Après, le gérant suit le moteur | 6 000 L | 0 | 1 | 22 000 L | 0 | 0 |
| Après, le gérant vérifie la réception | 6 000 L | 0 | 1 | 22 000 L | 0 | 0 |

Jours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :

| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |
|---|---|---|---|---|
| 08/01 08:00 | 18 000 L | Confortable, aucune commande, commande en cours comptée | 18 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 09/01 08:00 | 15 000 L | Confortable, aucune commande, commande en cours comptée | 15 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 10/01 08:00 | 12 000 L | Confortable, aucune commande, commande en cours comptée | 12 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 11/01 08:00 | 9 000 L | Confortable, aucune commande, commande en cours comptée | 9 000 L | Moment idéal, commande de 22 000 L, non comptée (réception à vérifier) |
| 12/01 08:00 | 6 000 L | À anticiper, aucune commande, commande en cours comptée | 6 000 L | Confortable, aucune commande, commande en cours comptée |
| 13/01 08:00 | 3 000 L | À anticiper, aucune commande, commande en cours comptée | 25 000 L | Confortable, aucune commande, non comptée (réception à vérifier) |
| 14/01 08:00 | 0 L | Moment idéal, commande de 16 000 L, commande en cours comptée | 22 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 15/01 08:00 | -3 000 L | Sécurité, commande de 24 000 L, commande en cours comptée | 19 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |
| 16/01 08:00 | 10 000 L | Confortable, aucune commande, commande en cours comptée | 16 000 L | À anticiper, aucune commande, non comptée (réception à vérifier) |

Le gérant qui vérifie la réception obtient les mêmes lignes.

## 4. Textes de la carte (exacts)

Interdits : « non livrée » (l'absence d'enregistrement ne prouve rien), « reçue » pour une livraison non confirmée, tout tiret cadratin. « prévue le » partout.

| Situation | Texte |
|---|---|
| Défaut (cas 1, 5b) | « Livraison prévue le 11/01 · Réception à vérifier · SP95 · 15 000 L » puis « Ces 15 000 L ne sont pas comptés dans le stock prévu. Vérifiez la réception avant de commander. » |
| Décision qui dépend du camion | intitulé « Deux cas, une seule commande à passer » ; « Avec la livraison » : « À anticiper, aucune commande, rupture estimée le 19/01. » ; « ou » ; « Sans la livraison » : « Sécurité, commande de 24 000 L, rupture estimée le 14/01. » ; recommandation « Commande conseillée : à décider après vérification de la réception » |
| Décision identique | une ligne de résultat, la ligne « Réception à vérifier », pas de « Deux cas » |
| Camion passé, déjà dans le jaugeage (2a) | « Réception enregistrée le 12/01 à 06:10 : 15 000 L. Le jaugeage de 07:50 les contient déjà : ils sont comptés une fois. » |
| Camion passé après le jaugeage (2b) | « Réception enregistrée le 12/01 à 09:20 : 15 000 L, après le jaugeage de 07:45. Ils sont ajoutés une fois au stock estimé. » |
| Réception non rapprochée (2c) | « Commande du 11/01 non rapprochée de la réception du 12/01 : les litres sont comptés une seule fois. » |
| Ordre inconnu ou heure approximative | « Heure du jaugeage approximative : volume reçu estimé, à vérifier. » (rien n'est ajouté) |
| Nouvelle date (3) | « Nouvelle date de livraison : vendredi 15/01 (annoncée par le fournisseur). Rupture estimée le 14/01, avant cette livraison. » ; sans rupture avant : « Nouvelle date de livraison : vendredi 15/01 (annoncée par le fournisseur). » |
| Partielle (4) | « Reçu le 12/01 : 9 000 L sur 15 000 L. Reste 6 000 L prévus le 11/01 : réception à vérifier. Le reste n'est pas compté. » |
| Prévue aujourd'hui, avant l'heure limite (5a) | « Livraison prévue aujourd'hui · SP95 · 15 000 L » (aucune alerte) |
| Échue depuis plusieurs jours | « Livraison prévue le 05/01 · Réception à vérifier » (la date seule suffit, pas de « en retard de N jours », qui laisserait croire à un retard constaté) |

Le badge est celui de DIR-4, « À confirmer », et la cause « Livraison du 28/12 à confirmer : réception non enregistrée dans NEXUS » reste valide.

**Les deux textes, chacun à sa place (recommandation de Guardian au gérant, 8207400557, Q7).**
- Dans le bloc « Commande en cours » : « Livraison prévue le 28/12 · Réception à vérifier ».
- Dans l'alerte unique, avec l'action : « SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau. » (texte demandé par le gérant sur #791, 8207306543).
Les deux ne se contredisent pas : le premier dit l'état de la commande, le second dit le fait et l'action. Une seule alerte par commande échue.

**Comment la règle, une fois codée, ferait évoluer l'alerte (sans changer #791 maintenant).** L'alerte garde sa phrase et son action. Seule la mention de calcul change, parce que le moteur ne compte plus les litres : « Le calcul inclut ces 8 000 L » (vraie tant que la règle n'est pas codée, comme #791 l'affiche) devient « Le calcul n'inclut pas ces 8 000 L. », une seule fois, et le bloc « Deux cas, une seule commande à passer » (section 2.2) s'ajoute quand la décision dépend du camion. La mention est choisie par le motif lu dans `commandeEnCoursComptee` (`comptee` : « inclut » ; `reception_a_verifier` : « n'inclut pas »), jamais par une comparaison de dates dans la page. #791 n'est pas modifié par cette fiche : il garde son alerte et « Le calcul inclut ces 8 000 L » tant que la règle n'est pas codée.

## 5. Raccord avec DIR-4 (#791, fiche #761), sans contradiction

- **Ce que DIR-4 fait pour une commande échue** : affichage seulement, badge « À confirmer », pas de « Rien à faire », cause écrite. Il suppose que la commande échue est **comptée** (`livraisonsPasseesComptees` exige `cc.comptee === true`, l.119 et 124).
- **Premier point d'attention, à traiter dans le lot de code** : avec la règle, une commande échue est `comptee: false`. **Telle quelle, la fonction `livraisonsPasseesComptees` de DIR-4 ne verrait plus la livraison passée, et « Rien à faire » pourrait réapparaître** pour un carburant dont la réception est à vérifier. Le code de COMMANDE-ECHUE doit étendre cette fonction au motif `reception_a_verifier` (même texte de cause, même effet sur le badge). Épreuve et mutant dédiés (section 7, n° 13). Tant que COMMANDE-ECHUE n'est pas codé, DIR-4 reste exact : il décrit le moteur tel qu'il est.
- **Deuxième point** : `phraseCommandeComptee` (l.77 à 83) ne connaît pas le motif `reception_a_verifier` et rend une chaîne vide ; il faudra sa phrase (« Les 15 000 L de SP95 étaient prévus le 11/01 : ils ne sont pas comptés tant que la réception n'est pas vérifiée. »).
- **Troisième point** : le « second calcul » de DIR-4 (`evaluationSansCommande`, volume à 0) devient, pour une commande échue, le **calcul principal** ; l'« Avec la livraison » devient l'appel supplémentaire à date forcée. La mécanique d'affichage « Deux cas, une seule commande à passer » est reprise telle quelle.
- **Texte de la ligne** : DIR-4 écrit « Réception non enregistrée dans NEXUS » (fait), la demande de Guardian écrit « Réception à vérifier » (action). **Recommandation (Q7, alignée sur celle de Guardian)** : garder **les deux textes**, chacun à sa place (voir la section 4) : « Réception à vérifier » dans « Commande en cours », « Réception non enregistrée dans NEXUS » dans l'alerte unique. Je ne touche pas au code de DIR-4.
- **Blocage 2 de DIR-4 (8206854319)** : l'affichage de DIR-4 suffit sans toucher au moteur ; la règle de fond vient de COMMANDE-ECHUE, comme demandé. Aucun des trois blocages n'est modifié par cette fiche.

## 6. Où saisir la nouvelle date (sans double saisie)

**Aujourd'hui** : nulle part (section 1, point 4). Pour une commande échue à reporter, le manager devrait créer une **nouvelle** commande « hors NEXUS » : c'est la **double saisie** à éviter (l'ancienne ligne reste échue, `date_livraison_passee` refuse une date passée sur l'ancienne, et les deux lignes seraient lues).
**Précision (Guardian, 8207400557) : la nouvelle date est une DATE STRUCTURÉE**, la colonne `livraison_prevue_le` de la ligne de commande (type `date`), celle que lit `commandeEnCoursComptee`. Elle n'est **jamais** du texte libre : un texte libre n'est pas lisible par le moteur et le calcul ne repartirait pas de la nouvelle date. Le texte libre ne concerne que l'**historique** du report (la date précédente et le motif), qui n'entre dans aucun calcul.
**Proposition (PROPOSÉ)** : sur la carte DIR-4, une action « Nouvelle date de livraison » sur la **même ligne** de commande, qui met à jour `livraison_prevue_le` (colonne existante, droit déjà accordé par la RLS, **pas de migration pour l'écriture**). Garde : la date ne peut pas être passée (même message que l'existant) et la commande ne doit pas être `livree`. **Manque** : la date précédente ne serait pas conservée. Deux options pour cet **historique seulement** : (a) consigner la date précédente dans `raison` (texte libre, sans migration), (b) une colonne dédiée ou un journal (migration). **Décidé le 30/12** : en tête de `raison`, on **ajoute** une ligne « ancienne date, nouvelle date, auteur, heure du signalement » **sans effacer** les lignes précédentes (les reports successifs s'empilent, le plus récent d'abord). Recommandation initiale : (a) dans un premier lot, (b) seulement si le gérant veut l'historique des reports (Q4). Dans les deux options, la **nouvelle** date reste écrite dans `livraison_prevue_le`.
**Réception** : jamais de saisie de camion « non passé » : l'absence de réception n'est pas un événement, on ne l'enregistre pas.

## 7. Épreuves prévues (décrites, non écrites), un mutant chacune (12.10)

1. commande échue sans réception : non comptée, motif `reception_a_verifier`. (mutant : comptée comme avant)
2. commande à venir, ou aujourd'hui avant l'heure limite : résultats identiques à `production` sur la grille de 720 simulations. (mutant : échue dès minuit)
3. aujourd'hui après l'heure limite : échue. (mutant : jamais échue le jour même)
4. fuseau absent : pas d'échéance le jour même. (mutant : repli sur l'heure UTC)
5. réception avant le jaugeage : rien d'ajouté. (mutant : comparaison sur la date seule, comme aujourd'hui)
6. réception après le jaugeage : volume reçu ajouté une fois. (mutants : ajouté deux fois ; jamais ajouté)
7. réception non rapprochée : litres comptés une fois, phrase 2c. (mutant : commande et réception additionnées)
8. heure absente ou approximative : rien d'ajouté, phrase « à vérifier ». (mutant : le moteur devine l'ordre)
9. partielle : volume reçu compté, reste non compté, reste visible. (mutant : commande entière fermée sans reste)
10. deux résultats affichés seulement si l'état ou le volume diffère ; sinon une ligne. (mutants : toujours deux lignes ; jamais)
11. « Avec la livraison » vient d'un second appel du moteur à date forcée, jamais d'une soustraction dans la page. (mutant : la page additionne ou retranche le volume)
12. nouvelle date : même ligne mise à jour **dans `livraison_prevue_le` (date structurée)**, date passée refusée, aucune ligne créée, et le moteur compte la commande à la nouvelle date (cas 3). (mutants : insertion d'une seconde commande ; date passée acceptée ; nouvelle date écrite seulement dans `raison`, donc ignorée du moteur)
13. DIR-4 : « Rien à faire » et la cause restent interdits pour le motif `reception_a_verifier`. (mutant : `livraisonsPasseesComptees` garde `comptee === true`)
14. textes exacts de la section 4 ; aucune occurrence de « non livrée » ni de « reçue » pour une livraison non confirmée ; « prévue le » partout. (mutants : « non livrée » réintroduit ; « reçue »)
15. statuts `livree`, `annulee`, `reportee` jamais traités comme échus. (mutant : `livree` échu)
16. non-régression : épreuve jour par jour de DIR-4d (section 5 de sa fiche) rejouée avec la règle : mêmes volumes hors commande échue.
17. pas de relevé le jour de la réception : l'ancre est le dernier relevé antérieur ; réception postérieure à son `mesure_le` ajoutée une fois, antérieure non, aucun relevé exploitable « à vérifier » sans rien ajouter. (mutants : bon du jour ajouté à un relevé ancien sans comparer les heures ; rien ajouté même après le relevé)
18. **les mêmes litres ne sont jamais affectés à deux commandes** : une réception ne ferme ni ne réduit qu'une seule commande ; deux commandes candidates (même station, même carburant, antérieures à la réception) : vérification demandée, aucune des deux n'est fermée automatiquement. (mutants : la réception ferme les deux commandes ; la réception est comptée pour chacune) (décidée le 30/12)
19. rattachement : même station, même carburant, réception effective **postérieure** à la commande ; chronologie incertaine ou plusieurs candidates : « à vérifier ». (mutants : rattachement sans comparer le carburant ; réception antérieure acceptée)
20. seuil de 20:00 dans le fuseau de la station, exactement : 19:59 comptée, 20:00 échue ; avant le seuil, le stock minimum et l'alerte de risque restent affichés. (mutants : seuil à 21:00 ; risque masqué avant le seuil)
21. report : la ligne « ancienne date, nouvelle date, auteur, heure » est **ajoutée en tête** de `raison` et les lignes précédentes sont conservées ; la date structurée est écrite. (mutants : `raison` écrasée ; date écrite seulement dans `raison`)
22. solde : la partielle laisse la commande ouverte pour le solde seul et ne fixe aucune nouvelle date. (mutants : commande entière fermée ; date supposée pour le reste)
23. **la simulation jour par jour est une épreuve de non-régression** : `commande-echue-simulation.js` et `commande-echue-p0.js` rejoués dans la CI du lot de code ; ils doivent échouer avec `MUTANT=regle` et `MUTANT=heure` (vérifié sur la présente version).
24. clôture manuelle au-delà de 7 jours : jamais automatique. (mutant : annulation automatique à J+7)

## 8. Risques et retour arrière

- **Effet immédiat nul aujourd'hui sur le site lu** (lecture de Guardian, 30/12) : aucune commande échue n'existe, la règle protège donc les cas futurs ; le risque ci-dessous est celui du premier retard réel.
- **Risque métier principal** : sous la règle, un camion en retard de quelques heures déclenche un « Sécurité » et une commande conseillée de 24 000 L au lieu de rien (cas 1). C'est voulu (la carte demande de vérifier d'abord), mais si le manager commande sans vérifier, la cuve peut recevoir deux camions : plafond de la cuve et minimum camion restent les garde-fous. D'où les **deux résultats** montrés, jamais une commande présentée comme sûre.
- **Coût chiffré de la règle sans vérification (simulation S1, section 3bis)** : si le gérant suit le moteur sans vérifier, une commande de 30 000 L est conseillée pour un camion qui arrive le lendemain : 1 double commande, 3 jours au-dessus de la cuve (sans rupture). Avec la vérification, comme avant. Même effet en S2 (report) : un camion en plus, 2 jours au-dessus de la cuve, contre 2 jours de rupture avant.
- **Risque de la nouvelle date** : si elle était écrite en texte libre, le moteur continuerait de compter l'ancienne date (cas 3 « Avant ») ; d'où la date structurée et le mutant de l'épreuve 12.
- **Risque de bruit** : une commande jamais rapprochée (échec silencieux du rapprochement) reste « Réception à vérifier » indéfiniment. Réponse : la date est affichée, pas de compteur de retard (section 4) ; une action de clôture manuelle est la question Q8.
- **Risque de couche données** : la règle de l'heure (2.3) change l'addition de p0-fixes (la couche qui produit aujourd'hui le cas 2a). C'est le morceau le plus délicat ; il demande ses épreuves propres (5, 6, 8) et un banc rejouant les trois ordres possibles.
- **Non traité ici** : `evaluerCommandeImpossible` (moteur l.1514 à 1518) compte aussi la commande en cours à sa date dans la recherche de « prochaine possibilité » ; la règle devra y être appliquée de la même façon (ou le message « Commande impossible » de DIR-4d pourrait compter une livraison échue). À vérifier dans le lot de code.
- **Retour arrière** : la règle est un paramètre ajouté à `commandeEnCoursComptee` et une branche de la couche données ; l'enlever rend le comportement actuel (la grille de 720 simulations prouve l'équivalence hors commande échue). Aucune donnée n'est migrée ni réécrite par la règle ; seule l'action « Nouvelle date » écrit (une colonne existante, à la main).
- **Pages et versions** : `nexus-carburant-commande-moteur.js` est chargé par `NEXUS-Brief-v1.html` et `NEXUS-Carburants-Pilotage-v1.html` (aucune page gelée) ; `?v=` à bumper sur les deux ; la page Pilotage change pour la carte.

## 9. Questions pour le gérant (avec recommandation)

- **Q1 (décidée le 30/12 : oui).** Une commande échue sans réception n'est plus ajoutée au stock prévu (« Réception à vérifier ») ? **Recommandation : oui.** Le jaugeage du matin est un stock physique ; ajouter la commande échue le surestime ou le double (cas 2a, 2c).
- **Q2 (décidée le 30/12 : oui).** Montrer les deux résultats seulement quand la décision change, une seule ligne sinon ? **Recommandation : oui**, c'est le principe de DIR-4.
- **Q3 (décidée le 30/12 : oui, bon de livraison).** Le volume reçu vient-il du bon de livraison (source déjà utilisée par la couche actuelle) ? **Recommandation : oui**, l'écart avec la mesure reste au contrôle de réception.
- **Q4 (décidée le 30/12 : date structurée, historique en texte libre en tête, sans effacer).** Où noter le report de date ? **La nouvelle date est toujours structurée** (`livraison_prevue_le`, lisible par le moteur). La question ne porte que sur l'**historique** du report : texte libre de la commande dans un premier lot, ou colonne dédiée avec journal (migration). **Recommandation : texte libre d'abord pour l'historique seulement.**
- **Q5 (décidée le 30/12 : 20:00 heure de la station, configurable plus tard ; une heure convenue compte si elle existe).** Heure limite d'une livraison prévue aujourd'hui : 20:00 dans le fuseau de la station, ou la fin de l'ouverture de la station ? **Recommandation : 20:00**, réglable plus tard.
- **Q6 (décidée le 30/12 : la commande reste ouverte pour le solde seul).** Livraison partielle : la commande reste ouverte pour le reste, ou la page Réception demande « solder le reste » ? **Recommandation : rester ouverte pour le reste**, avec une action « Solder le reste » en lot ultérieur.
- **Q7 (décidée le 30/12 : deux textes, chacun à sa place).** Formulation : garder les deux textes, « Livraison prévue le 28/12 · Réception à vérifier » dans « Commande en cours » et l'alerte unique « SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau. » ? **Recommandation : oui** (celle de Guardian) ; #791 garde son alerte et « Le calcul inclut ces 8 000 L » jusqu'au codage de la règle.
- **Q8 (décidée le 30/12 : clôture manuelle seulement, lot ultérieur).** Une commande échue depuis longtemps (par exemple plus de 7 jours) : action de clôture manuelle (statut `annulee`, déjà permis par le schéma) ? **Recommandation : oui**, en lot ultérieur, jamais automatique.
- **Q9 (décidée le 30/12 : oui, et les mêmes litres jamais affectés à deux commandes, épreuve 18).** Appariement visite et commande (2.3) : même carburant, visite terminée postérieure à la commande, ambiguïté signalée « à vérifier » ? **Recommandation : oui.**
- **Q10 (décidée le 30/12 : oui, section 3bis).** L'épreuve jour par jour de DIR-4d devient-elle obligatoire pour ce lot ? **Recommandation : oui.**
- **Q11 (ouverte).** Exposer par le moteur un champ lecture seule « rupture estimée avant la livraison comptée » ? La simulation S7 montre que le moteur actuel ne signale pas un trou de stock avant l'arrivée d'une commande comptée. Sans ce champ, la phrase « Rupture estimée le 14/01, avant cette livraison » (section 4) viendrait d'un calcul de page, contraire à « un seul calcul, une seule voix ». **Recommandation : oui**, un champ lecture seule dans le même lot, sans changer les états.
- **Q12 (ouverte).** Stocker une **heure de livraison convenue** (champ d'heure sur la commande, saisi avec la confirmation du fournisseur) pour que « une heure convenue compte » devienne vrai ? Aujourd'hui elle n'existe nulle part. **Recommandation : lot ultérieur** (migration), le seuil de 20:00 suffit au premier lot.

## 10. VÉRIFIÉ, DÉCLARÉ, PROPOSÉ

- **VÉRIFIÉ** (lu au `96be5579`) : moteur l.584 à 591, 596 à 606, 1079 à 1084, 1514 à 1518, 1668 ; couche données l.233 à 251, 923 à 934, 961 à 973, 1004 à 1012 ; p0-fixes l.138 à 152, 186 à 188, 374 à 395, 427, 466 ; Réception l.1766 à 1790 ; `nexus-carburant-donnees.js` l.228 à 262 ; migrations `20260824183230` (colonnes, RLS), `20260821200912` (`mesure_le`), `20260815114849` (`heure_fin`) ; absence de toute écriture de `livraison_prevue_le` après validation (recherche faite) ; DIR-4 (`63e6b3dd`) : fiche l.129, affichage l.77 à 127, moteur identique.
- **VÉRIFIÉ** (rejoué, vrai moteur de production, règle en mémoire) : les 20 évaluations de la section 3, les 11 affirmations de la section 3.1, les 720 simulations de la section 3.2.
- **VÉRIFIÉ** (rejoué, section 3bis) : la simulation jour par jour (14 lignes OK, dont non-régression N1 à N4 et S1 à S7) et le rejeu de la couche données réelle sur base simulée (P1 à P5) ; les deux échouent avec `MUTANT=regle` et `MUTANT=heure` (code de sortie 1). Décisions du gérant du 30/12 : **DÉCLARÉ** (relayées par Guardian).
- **VÉRIFIÉ** (navigateur) : maquette sans débordement horizontal à 390 et 1 280 px, Nuit et Jour (largeur de contenu maximale 389 px dans le cadre de 390 px, 1 070 px dans le cadre de 1 280 px).
- **VÉRIFIÉ PAR GUARDIAN en Production le 30/12 (lecture de Guardian, non refaite par moi)** : 16 visites le jour d'un jaugeage, 14 après l'heure du jaugeage, 0 avant, 2 sans relevé à leur date ; `mesure_le` jamais égal à `created_at` ces jours-là ; les 20 commandes du site sont `livree`, **aucune commande échue n'existe aujourd'hui**.
- **DÉCLARÉ, non prouvé** : la fréquence réelle des situations hors lecture de Guardian (je n'ai moi-même lu aucune base) ; qu'un rapprochement échoue réellement en Production ; le contraste des textes orange et rouge sur les deux thèmes (jetons de la charte, pas mesuré) ; GO et GNR (seul le SP95 est rejoué) ; plusieurs carburants dans une même commande (le plafond camion partagé change le partage des litres).
- **ESTIMÉ** : que le défaut du cas 2a se corrige seul (section 2bis), d'après la lecture du code, sans l'avoir tenté.
- **PROPOSÉ** : toute la section 2, 4 et 6 ; l'heure limite, l'appariement, l'action « Nouvelle date ».

## 11. Ce que je n'ai pas prouvé

- **L'ordre réception et jaugeage sur des données réelles** : je n'ai lu aucune base. **Lecture Production de Guardian, 30/12** : sur le site du gérant, `mesure_le` n'est jamais approximé par `created_at` dans les jours de livraison ; la règle de l'heure tranchera donc presque toujours et « à vérifier » restera rare. Sur un autre site où les relevés sont saisis par le manager, ce ne serait pas acquis (DÉCLARÉ, non mesuré).
- **Pas de relevé le jour de la livraison** (2 cas sur 16 dans la lecture de Guardian, un en octobre, un en novembre). Ce que la règle fait : l'ancre n'est plus le jaugeage du jour mais le **dernier relevé antérieur**, avec son `mesure_le`. Réception terminée **après** ce `mesure_le` : le volume reçu est ajouté une fois (le jaugeage ancien ne le contient pas) ; avant : rien d'ajouté ; aucun relevé exploitable, ou ambiguïté : « à vérifier », rien d'ajouté, stock non fiable. Lu au `96be5579` : la fonction de p0-fixes qui ajoute le bon du jour ne s'exécute que si le jaugeage du jour est l'ancre (`utiliseAujourdhui`, sinon elle rend la base inchangée) ; ce que la base renvoie dans ce cas n'est **pas tracé** par moi (DÉCLARÉ). Ce cas n'est pas rejoué dans la section 3 (il tient à la couche données, que je ne rejoue pas) ; il a sa propre épreuve (n° 17).
- **La couche données n'est rejouée que partiellement** : `commande-echue-p0.js` fait tourner le vrai p0-fixes sur une base simulée pour cinq cas ; le simulateur jour par jour en reprend l'addition en trois lignes transcrites. La règle de l'heure « après » est posée en mémoire, elle n'est pas du code livré. Le rapprochement à la réception, l'écriture de la nouvelle date et l'affichage ne sont pas rejoués.
- **L'effet sur `evaluerCommandeImpossible`** et sur les messages de DIR-4d n'est pas rejoué (section 8).
- **Les comportements du gérant sont des hypothèses** (il suit le moteur, ou il vérifie) : la simulation chiffre les deux extrêmes, pas le comportement réel. Les ventes sont constantes, un seul carburant, une seule commande en cours par carburant (comme la couche données actuelle).
- **Aucune lecture de l'écran DIR-4 en navigateur** : je ne l'ai lu que dans le code de la branche.
- **Rien n'est mesuré sur la prévision de ventes** : les cas utilisent des ventes constantes de 3 000 L par jour.

## 12. Maquette

`docs/conception/maquettes/commande-echue-2026-12-30.html`, générée par `commande-echue-generer-maquette.js` à partir de `commande-echue-calculs.js` (qui charge le vrai moteur ; le générateur échoue si un cas ne produit pas ce que la fiche affirme). Sept cartes (cas 1, 2a, 2c, 3, 4, 5a, 5b), Nuit et Jour, 390 et 1 280 px. Le texte d'alerte unique (« SP95 · 15 000 L prévus le … Vérifiez si le camion est passé avant de commander à nouveau. ») est ajouté aux cartes de commande échue (cas 1 et 5b). Scripts de rejeu : `commande-echue-simulation.js` et `commande-echue-p0.js` (section 3bis).
