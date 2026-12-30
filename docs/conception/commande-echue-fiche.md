# COMMANDE-ECHUE : la carte sait quoi vérifier quand la livraison prévue est passée

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde). **Le skill `nexus-design-experience` n'est pas disponible dans cette session** : je le dis, je n'en simule pas les sorties ; j'ai lu le référentiel v1.3 et je l'applique.
Origine : demande de Guardian (commentaire 8207060456). **Cette PR ne contient que cette fiche, la maquette, son générateur et le fichier de calculs.** Aucun code de moteur ni de page, aucune migration, aucune lecture de base, aucun fichier gelé touché.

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

**2.5 Livraison prévue aujourd'hui.** Aucune heure convenue n'existe en base (VÉRIFIÉ : `carburant_commandes` n'a que `livraison_prevue_le`, une date). La commande n'est **pas déclarée en retard le matin** : elle reste comptée comme aujourd'hui. Elle devient échue à l'**heure limite**, proposée à **20:00 dans le fuseau de la station** (DIR-4 lit déjà ce fuseau) ; le gérant décide (Q5). Fuseau absent : pas d'échéance le jour même, seulement à partir du lendemain.

**2.6 Livraison partielle.** Réception enregistrée pour une part du volume commandé : les litres reçus sont comptés **une fois** (règle 2.3), le **reste** (volume commandé moins volume reçu) est une commande échue « Réception à vérifier » **non comptée**. Aujourd'hui la page Réception ferme toute la commande (point 2 de la section 1) : le reste disparaît sans trace. Le code devra donc garder la commande ouverte pour le reste, ou le tracer ; arbitrage Q6.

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
**Proposition (PROPOSÉ)** : sur la carte DIR-4, une action « Nouvelle date de livraison » sur la **même ligne** de commande, qui met à jour `livraison_prevue_le` (colonne existante, droit déjà accordé par la RLS, **pas de migration pour l'écriture**). Garde : la date ne peut pas être passée (même message que l'existant) et la commande ne doit pas être `livree`. **Manque** : la date précédente ne serait pas conservée. Deux options pour cet **historique seulement** : (a) consigner la date précédente dans `raison` (texte libre, sans migration), (b) une colonne dédiée ou un journal (migration). Recommandation : (a) dans un premier lot, (b) seulement si le gérant veut l'historique des reports (Q4). Dans les deux options, la **nouvelle** date reste écrite dans `livraison_prevue_le`.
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

## 8. Risques et retour arrière

- **Effet immédiat nul aujourd'hui sur le site lu** (lecture de Guardian, 30/12) : aucune commande échue n'existe, la règle protège donc les cas futurs ; le risque ci-dessous est celui du premier retard réel.
- **Risque métier principal** : sous la règle, un camion en retard de quelques heures déclenche un « Sécurité » et une commande conseillée de 24 000 L au lieu de rien (cas 1). C'est voulu (la carte demande de vérifier d'abord), mais si le manager commande sans vérifier, la cuve peut recevoir deux camions : plafond de la cuve et minimum camion restent les garde-fous. D'où les **deux résultats** montrés, jamais une commande présentée comme sûre.
- **Risque de la nouvelle date** : si elle était écrite en texte libre, le moteur continuerait de compter l'ancienne date (cas 3 « Avant ») ; d'où la date structurée et le mutant de l'épreuve 12.
- **Risque de bruit** : une commande jamais rapprochée (échec silencieux du rapprochement) reste « Réception à vérifier » indéfiniment. Réponse : la date est affichée, pas de compteur de retard (section 4) ; une action de clôture manuelle est la question Q8.
- **Risque de couche données** : la règle de l'heure (2.3) change l'addition de p0-fixes (la couche qui produit aujourd'hui le cas 2a). C'est le morceau le plus délicat ; il demande ses épreuves propres (5, 6, 8) et un banc rejouant les trois ordres possibles.
- **Non traité ici** : `evaluerCommandeImpossible` (moteur l.1514 à 1518) compte aussi la commande en cours à sa date dans la recherche de « prochaine possibilité » ; la règle devra y être appliquée de la même façon (ou le message « Commande impossible » de DIR-4d pourrait compter une livraison échue). À vérifier dans le lot de code.
- **Retour arrière** : la règle est un paramètre ajouté à `commandeEnCoursComptee` et une branche de la couche données ; l'enlever rend le comportement actuel (la grille de 720 simulations prouve l'équivalence hors commande échue). Aucune donnée n'est migrée ni réécrite par la règle ; seule l'action « Nouvelle date » écrit (une colonne existante, à la main).
- **Pages et versions** : `nexus-carburant-commande-moteur.js` est chargé par `NEXUS-Brief-v1.html` et `NEXUS-Carburants-Pilotage-v1.html` (aucune page gelée) ; `?v=` à bumper sur les deux ; la page Pilotage change pour la carte.

## 9. Questions pour le gérant (avec recommandation)

- **Q1.** Une commande échue sans réception n'est plus ajoutée au stock prévu (« Réception à vérifier ») ? **Recommandation : oui.** Le jaugeage du matin est un stock physique ; ajouter la commande échue le surestime ou le double (cas 2a, 2c).
- **Q2.** Montrer les deux résultats seulement quand la décision change, une seule ligne sinon ? **Recommandation : oui**, c'est le principe de DIR-4.
- **Q3.** Le volume reçu vient-il du bon de livraison (source déjà utilisée par la couche actuelle) ? **Recommandation : oui**, l'écart avec la mesure reste au contrôle de réception.
- **Q4.** Où noter le report de date ? **La nouvelle date est toujours structurée** (`livraison_prevue_le`, lisible par le moteur). La question ne porte que sur l'**historique** du report : texte libre de la commande dans un premier lot, ou colonne dédiée avec journal (migration). **Recommandation : texte libre d'abord pour l'historique seulement.**
- **Q5.** Heure limite d'une livraison prévue aujourd'hui : 20:00 dans le fuseau de la station, ou la fin de l'ouverture de la station ? **Recommandation : 20:00**, réglable plus tard.
- **Q6.** Livraison partielle : la commande reste ouverte pour le reste, ou la page Réception demande « solder le reste » ? **Recommandation : rester ouverte pour le reste**, avec une action « Solder le reste » en lot ultérieur.
- **Q7.** Formulation : garder les deux textes, « Livraison prévue le 28/12 · Réception à vérifier » dans « Commande en cours » et l'alerte unique « SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau. » ? **Recommandation : oui** (celle de Guardian) ; #791 garde son alerte et « Le calcul inclut ces 8 000 L » jusqu'au codage de la règle.
- **Q8.** Une commande échue depuis longtemps (par exemple plus de 7 jours) : action de clôture manuelle (statut `annulee`, déjà permis par le schéma) ? **Recommandation : oui**, en lot ultérieur, jamais automatique.
- **Q9.** Appariement visite et commande (2.3) : même carburant, visite terminée postérieure à la commande, ambiguïté signalée « à vérifier » ? **Recommandation : oui.**
- **Q10.** L'épreuve jour par jour de DIR-4d devient-elle obligatoire pour ce lot ? **Recommandation : oui.**

## 10. VÉRIFIÉ, DÉCLARÉ, PROPOSÉ

- **VÉRIFIÉ** (lu au `96be5579`) : moteur l.584 à 591, 596 à 606, 1079 à 1084, 1514 à 1518, 1668 ; couche données l.233 à 251, 923 à 934, 961 à 973, 1004 à 1012 ; p0-fixes l.138 à 152, 186 à 188, 374 à 395, 427, 466 ; Réception l.1766 à 1790 ; `nexus-carburant-donnees.js` l.228 à 262 ; migrations `20260824183230` (colonnes, RLS), `20260821200912` (`mesure_le`), `20260815114849` (`heure_fin`) ; absence de toute écriture de `livraison_prevue_le` après validation (recherche faite) ; DIR-4 (`63e6b3dd`) : fiche l.129, affichage l.77 à 127, moteur identique.
- **VÉRIFIÉ** (rejoué, vrai moteur de production, règle en mémoire) : les 20 évaluations de la section 3, les 11 affirmations de la section 3.1, les 720 simulations de la section 3.2.
- **VÉRIFIÉ** (navigateur) : maquette sans débordement horizontal à 390 et 1 280 px, Nuit et Jour (largeur de contenu maximale 389 px dans le cadre de 390 px, 1 070 px dans le cadre de 1 280 px).
- **VÉRIFIÉ PAR GUARDIAN en Production le 30/12 (lecture de Guardian, non refaite par moi)** : 16 visites le jour d'un jaugeage, 14 après l'heure du jaugeage, 0 avant, 2 sans relevé à leur date ; `mesure_le` jamais égal à `created_at` ces jours-là ; les 20 commandes du site sont `livree`, **aucune commande échue n'existe aujourd'hui**.
- **DÉCLARÉ, non prouvé** : la fréquence réelle des situations hors lecture de Guardian (je n'ai moi-même lu aucune base) ; qu'un rapprochement échoue réellement en Production ; le contraste des textes orange et rouge sur les deux thèmes (jetons de la charte, pas mesuré) ; GO et GNR (seul le SP95 est rejoué) ; plusieurs carburants dans une même commande (le plafond camion partagé change le partage des litres).
- **ESTIMÉ** : que le défaut du cas 2a se corrige seul (section 2bis), d'après la lecture du code, sans l'avoir tenté.
- **PROPOSÉ** : toute la section 2, 4 et 6 ; l'heure limite, l'appariement, l'action « Nouvelle date ».

## 11. Ce que je n'ai pas prouvé

- **L'ordre réception et jaugeage sur des données réelles** : je n'ai lu aucune base. **Lecture Production de Guardian, 30/12** : sur le site du gérant, `mesure_le` n'est jamais approximé par `created_at` dans les jours de livraison ; la règle de l'heure tranchera donc presque toujours et « à vérifier » restera rare. Sur un autre site où les relevés sont saisis par le manager, ce ne serait pas acquis (DÉCLARÉ, non mesuré).
- **Pas de relevé le jour de la livraison** (2 cas sur 16 dans la lecture de Guardian, un en octobre, un en novembre). Ce que la règle fait : l'ancre n'est plus le jaugeage du jour mais le **dernier relevé antérieur**, avec son `mesure_le`. Réception terminée **après** ce `mesure_le` : le volume reçu est ajouté une fois (le jaugeage ancien ne le contient pas) ; avant : rien d'ajouté ; aucun relevé exploitable, ou ambiguïté : « à vérifier », rien d'ajouté, stock non fiable. Lu au `96be5579` : la fonction de p0-fixes qui ajoute le bon du jour ne s'exécute que si le jaugeage du jour est l'ancre (`utiliseAujourdhui`, sinon elle rend la base inchangée) ; ce que la base renvoie dans ce cas n'est **pas tracé** par moi (DÉCLARÉ). Ce cas n'est pas rejoué dans la section 3 (il tient à la couche données, que je ne rejoue pas) ; il a sa propre épreuve (n° 17).
- **La couche données n'est pas rejouée** : les entrées des cas 2 à 5 sont construites à la main d'après la lecture de p0-fixes ; seul le moteur est rejoué. La règle de l'heure (2.3) est décrite, pas simulée dans la couche.
- **L'effet sur `evaluerCommandeImpossible`** et sur les messages de DIR-4d n'est pas rejoué (section 8).
- **Aucune lecture de l'écran DIR-4 en navigateur** : je ne l'ai lu que dans le code de la branche.
- **Rien n'est mesuré sur la prévision de ventes** : les cas utilisent des ventes constantes de 3 000 L par jour.

## 12. Maquette

`docs/conception/maquettes/commande-echue-2026-12-30.html`, générée par `commande-echue-generer-maquette.js` à partir de `commande-echue-calculs.js` (qui charge le vrai moteur ; le générateur échoue si un cas ne produit pas ce que la fiche affirme). Sept cartes (cas 1, 2a, 2c, 3, 4, 5a, 5b), Nuit et Jour, 390 et 1 280 px.
