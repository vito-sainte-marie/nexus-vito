# Brief, refonte gérant : diagnostics demandés avant le code de R2 révisé

Lecture du code seulement (dépôt à `c3029be` + `550ca90`). Aucun calcul modifié, aucune lecture de Production, aucun chiffre réel.

## 1. Carburants : d'où viennent les litres et leur évolution

**Source.** `chargerCarburantsBrief` (`nexus-brief-donnees.js`) lit `audits_caisse` (colonnes `litrage_gazole`, `litrage_sp95`, `litrage_gnr`, par quart) sur deux fenêtres de 7 jours glissants ancrées sur le jour de la station : `[J−6, J]` et `[J−13, J−7]` (`chargerVentesPeriode`, `nexus-carburant-donnees.js`). Ce sont les litrages captés à la clôture de caisse (Verify), donc des ventes enregistrées, pas une estimation. `volumeSemaine` = somme des trois carburants ; `evolution` = (fenêtre actuelle − fenêtre précédente) / fenêtre précédente (`calculerEvolutionVolume`, null si la référence est absente ou nulle).

**Le relevé du jour non validé les rend-il incomplets ?** Non. Ni `volumeSemaine` ni `evolution` ne lisent `carburant_releves` (jaugeage), ni la fraîcheur, ni le contrôle du jour. La péremption (« À actualiser ») vient du dernier contrôle fiable (jaugeage et contrôle), une autre donnée.

**Les ventes sont-elles complètes sur 7 jours ? Non prouvé, et trois réserves.**
1. `sommerVentesPeriode` ignore silencieusement les quarts sans litrage (null) : un quart non capté n'est pas compté, et rien ne le dit. Le nombre de quarts avec litrage (`nbQuartsAvecLitrage`) est calculé par le chargeur mais n'est pas rendu à Brief.
2. `calculerMixCarburant` somme seulement les carburants connus : si un carburant manque dans une fenêtre et pas dans l'autre, le total et l'évolution sont comparés sur des périmètres différents.
3. Brief ne passe pas par `alignerQuartsComparables` (utilisé ailleurs pour comparer les mêmes positions commerciales) : si le jour courant est incomplet (quarts non encore captés), la fenêtre actuelle compte moins de quarts que la précédente et l'évolution est sous-estimée.

**Conclusion.** Les litres sont une donnée réelle (litrage enregistré en caisse), indépendante du contrôle opérationnel ; ils méritent d'être montrés comme résultat commercial, avec la date de leurs données et la mention « litrage enregistré ». Ils ne prouvent pas leur propre complétude. Proposition pour R2 révisé : afficher les litres et l'évolution tels que le moteur les rend, avec « Données au jj/mm » (jour du dernier quart avec litrage dans la fenêtre) ; exposer en plus, sans calcul nouveau, le nombre de quarts avec litrage déjà calculé par le chargeur, et afficher « partiel » quand il est inférieur au nombre attendu de quarts. Si ce nombre attendu n'existe nulle part, on affiche seulement le nombre de quarts (« litrage de x quarts »), sans seuil inventé. Le badge de maîtrise dit « Contrôle à actualiser (dernier contrôle fiable au jj/mm) » ; la règle de l'Article 5 et la sortie de l'Indice ne changent pas.

**Le bloc Carburants du bas** affiche déjà ce même chiffre (`c.volumeSemaine`, `c.evolution`) ; il devra porter la même mention de date et le même badge de maîtrise que la carte.

## 2. Légitimité financière des montants du bas de Brief

### 2.1 « Gain potentiel associé aux décisions affichées » et « Risque financier non traité » (bloc Impact des décisions)

Calcul (`NEXUS-Brief-v1.html`, `impact: { gain, risque }`) : somme de `impact_eur` des décisions affichées (au plus trois), séparées par `NexusEtatsConseiller.gain(etat)` : gain si l'état est « À agir », « Opportunité » ou « Recommandation » ; risque pour tout le reste (y compris les états sans clé et le stock).

Ce que vaut `impact_eur` selon la règle qui produit la décision (`nexus-conseiller.js`) :
| Règle | État | `impact_eur` | Nature réelle | Qualification proposée |
|---|---|---|---|---|
| R4-RENFORT-A | À agir | `p.ca` : le CA total de la référence sur la période affichée | chiffre d'affaires déjà généré | **CA existant à sécuriser** (pas un gain) |
| R3-HAUSSE | Opportunité | `max(CA actuel − CA précédent, 0)` de la référence | hausse de CA déjà constatée (le texte dit « vous avez gagné ») | **CA supplémentaire constaté** (pas potentiel) |
| Marge+ (écart de marge) | Recommandation | `(écart de marge à la médiane / 100) × CA` | marge hypothétique | **Marge récupérable (hypothèse)** |
| R2-BAISSE | À surveiller | `max(CA précédent − CA actuel, 0)` | baisse de CA constatée, cause non établie | **Baisse de CA constatée, à vérifier** |
| Écart de caisse | Critique / À vérifier | montant de l'écart | écart de caisse constaté | **Perte constatée** (écart non justifié) |
| Stock à compter | À compter | `|écart| × prix de vente` des références à vérifier | écart de stock non confirmé, valorisé au prix de vente | **Risque stock estimé** (non confirmé, au prix de vente, pas au coût) |
| Scanner tarifaire | sans état | montant de la vente à perte ou de la hausse d'achat non répercutée | impact de marge | **Risque financier (marge)** |
| FDJ, Coach FDJ | selon niveau | `impactEur` du moteur FDJ | à qualifier dans le lot FDJ | à confirmer avec le moteur FDJ |

**Deux écarts signalés.**
1. **Un chiffre d'affaires déjà généré est présenté comme un « gain ».** Le premier cas (R4) additionne le CA entier d'une référence ; le deuxième (R3) une hausse de CA déjà réalisée ; le troisième une marge hypothétique. Trois natures différentes (CA existant, CA constaté, marge estimée) sont additionnées dans un seul « gain potentiel » en euros, ce que le moteur des objectifs interdit pour le potentiel (« aucune addition de natures »). Le libellé « gain potentiel » est donc faux pour les deux premiers.
2. **Un « risque financier non traité » à 0 € sur la même page que d'autres risques chiffrés.** Il ne totalise que les décisions affichées (au plus trois) qui portent un `impact_eur` ; les décisions sans montant (Tempo, signaux, rappels, commande carburant) comptent 0, et les risques de la section « Risques et expositions » ou du risque stock du secteur Opérations n'y sont pas. Le « 0 € » se lit comme « aucun risque », alors qu'il veut dire « aucune des décisions affichées ne porte un montant ». Constat réel sur Test (rapport R0) : le bloc dit 0 € de risque alors que la même page affiche un risque avéré d'inventaire en urgence immédiate.

**Libellés proposés** (sans changer le calcul) :
- Remplacer « Gain potentiel associé aux décisions affichées » par une ventilation par nature : « CA existant à sécuriser », « CA supplémentaire constaté », « Marge récupérable (hypothèse) », chacun avec son montant, jamais additionnés.
- Remplacer « Risque financier non traité » par « Montants chiffrés des décisions à vérifier » avec la ventilation (« baisse de CA constatée », « perte constatée », « risque stock estimé »), et quand il n'y a aucun montant : « Aucune des décisions affichées ne porte de montant chiffré. Ce n'est pas une absence de risque : voir Risques et expositions. »

### 2.2 « Potentiel de marge » (bloc Objectifs et potentiel)

Moteur : `detecterEcartsMarge` (`nexus-marge.js`), lu via `nexus-brief-donnees.js` et `nexus-brief-objectifs.js`. Pour chaque famille d'au moins `TAILLE_MIN_GROUPE` articles, médiane de la marge en %, puis pour chaque article dont l'écart à la médiane dépasse `SEUIL_ECART_POINTS` : `gainPotentiel = (médiane − marge de l'article) / 100 × CA de l'article`. Somme sur les articles, sur la période affichée. Hypothèse implicite : l'article rejoint la médiane de son groupe sans perte de volume. **Qualification : marge récupérable (hypothèse)**, libellé déjà correct (« Potentiel estimé », « une hypothèse, pas une garantie ») ; à écrire « Marge récupérable estimée » pour la distinguer d'un gain de CA.

### 2.3 « Risque stock estimé » (secteur Opérations)

`risqueStockTotal` (`NEXUS-Brief-v1.html`) = somme de `impact_eur` des candidats stock = somme par rayon de `risqueEur` (`nexus-stock.js`, `calculerRisqueParRayon`). Pour chaque référence « à vérifier » dont l'écart est négatif : `|écart| × prix de vente`. Aucun comptage physique n'est exigé (le code le dit lui-même : « jamais une perte confirmée »). **Qualification : risque stock estimé, non confirmé, valorisé au prix de vente** (donc supérieur au coût réel de la perte). Le libellé « risque stock estimé » est correct ; il doit porter « valorisé au prix de vente » et ne jamais être additionné à une perte constatée.

## 3. Récapitulatif

| Montant | Aujourd'hui | Qualification juste | Écart |
|---|---|---|---|
| Gain potentiel associé aux décisions affichées | somme de CA existant, CA constaté et marge hypothétique | trois montants distincts | **oui** : CA déjà généré présenté comme gain |
| Risque financier non traité | somme des seuls montants des décisions affichées | montants chiffrés des décisions à vérifier | **oui** : 0 € sans périmètre dit |
| Potentiel de marge | écart à la médiane du groupe × CA | marge récupérable (hypothèse) | non (libellé à préciser) |
| Risque stock estimé | écart de stock × prix de vente | risque stock estimé, non confirmé, au prix de vente | non (mention à ajouter) |

Toute correction de calcul, y compris la ventilation du « gain », passe par un arbitrage séparé. Les libellés ci-dessus ne modifient aucune formule.
