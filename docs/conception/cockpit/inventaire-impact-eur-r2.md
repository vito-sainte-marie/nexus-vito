# Inventaire des consommateurs de `impact_eur` des cartes R2 (4a-0, étape 1)

Établi le 14/12/2026 par CC à la demande de Guardian (409, 7714151986). **Documentation seule, aucun code.** Méthode : recherche textuelle sur tout le dépôt (`impact_eur`, `impactEur`, `R2-BAISSE`, `PIRE_RISQUE`, `SEUIL_*`, `journal_decisions`, `produitsEnBaisse`, `perte`), HTML, JS, tests et SQL compris, au commit `78ed0ee4` de `production`. **Aucune lecture de Production** : les lignes `journal_decisions` déjà écrites sont traitées par le code qui les écrit et les relit, jamais par la base. **Aucun aperçu navigateur** : rien de visuel n'a été vu.

## 1. Le défaut et la correction

**Source unique** : `nexus-conseiller.js:397-410` (`calculerCandidatsProduits`, branche `evolution <= SEUIL_BAISSE`) :

```
const perte = Math.max(caPrec - p.ca, 0);          // l.398
... candidate_id: `LIVE-R2-${cle}`, impact_eur: perte, // l.410
```

`caPrec` est le CA brut de la période précédente (durée `d1`), `p.ca` le CA brut de la période actuelle (durée `d2`). La **décision** (`evolution <= -30 %`) vient de `NexusPeriodes.tendanceArticle`, qui compare des ventes moyennes par jour : elle est juste. Seul le **montant** compare des totaux de durées différentes.

**Correction demandée** : `perte = max(caPrec × d2 / d1 − p.ca, 0)`, avec `paire.precedente.duree` (d1) et `paire.actuelle.duree` (d2), déjà disponibles dans la boucle (`paire`, l.360-376 ; `tendanceArticle` les lit aux l.246).

**Cas de référence** : 1 146 € sur 36 jours, 261 € sur 21 jours : 1 146 × 21 / 36 = 668,50 ; 668,50 − 261 = **407,50 €** (affiché 408 €), au lieu de 1 146 − 261 = 885 €.

**Propriétés utiles à 4a-0** (démontrées, pas mesurées) :

- Par construction, `evolution <= -30 %` équivaut à `caPrec × d2/d1 − p.ca >= 0,30 × caPrec × d2/d1`. Le montant corrigé est donc **toujours strictement positif** pour une carte R2 (le `Math.max(…, 0)` ne joue plus). Avec le calcul brut, il pouvait être aberrant dans les deux sens (période précédente plus longue : montant gonflé, comme ici ; plus courte : montant sous-estimé).
- Le rapport des durées d'une paire fiable est borné par la qualité de comparaison (≤ 2, arbitrage du 10/11/2026, l.364-366). Le montant corrigé reste donc dans un rapport 0,5 à 2 avec l'ancien pour la part `caPrec`.
- `d1` ou `d2` nul ou absent : la page ne produit alors pas de carte (`tendance.recommandable` faux), donc pas de division par zéro à prévoir, mais le code corrigé devra le garder explicitement.
- **Le classement entre articles d'une même paire peut changer** : `d2/d1` est le même pour tous les articles, mais `k × caPrec − p.ca` n'ordonne pas comme `caPrec − p.ca` (le poids relatif du CA actuel change). Ce n'est pas qu'un changement d'échelle.

## 2. Tableau des consommateurs

« R2 » = carte `LIVE-R2-…` (`rule_id R2-BAISSE`). Effet : **Montant** (la valeur affichée ou sommée change), **Ordre** (un tri ou une sélection change), **Seuil** (une règle de passage change), **Aucun**, ou **Historique** (ne lit que des lignes déjà écrites).

### 2.1 Production du montant et propagation dans le moteur

| Où | Ce que fait le code du montant | Effet de la correction |
|---|---|---|
| `nexus-conseiller.js:398, 410` | Calcule et pose `impact_eur` sur le candidat R2. | **Source** : seul endroit à changer. |
| `nexus-conseiller.js:431` | `candidats.sort((a, b) => b.impact_eur - a.impact_eur)` : tri de **tous** les candidats Produits (R2, R3, R4 mélangés) par montant décroissant. | **Ordre** : les R2 passent plus bas face aux R3 (brut) et R4 (`p.ca`), et entre eux (§1). Tout consommateur qui garde l'ordre d'entrée en hérite (cf. Pulse, Centre d'Intelligence). |
| `nexus-conseiller.js:765` (`normaliserProduit`) | Recopie `impact_eur` dans le plan normalisé (`plan.impact_eur`). | **Montant** pour tout ce qui lit le plan : Cockpit, Missions, Brief (écriture), classement. |
| `nexus-conseiller.js:475` (`analyserEvolutionsPaire`) | `produitsEnBaisse.push({…, perte: Math.max(caPrec - p.ca, 0)})` : **même calcul brut**, sur toute évolution négative (pas seulement ≤ −30 %). | **Aucun consommateur hors tests** (ni Cockpit, ni Brief, ni Pulse ne lit `.perte` ; seuls `test_conseiller_grammaire_dedup_v2227.js:110-112` et `test_conseiller_allegement_ecran_v2228.js:49-53` la posent à la main). À signaler : même défaut latent, à décider avec Guardian (corriger avec R2 pour ne pas laisser deux définitions de la « perte » dans le moteur, ou documenter). |
| `nexus-conseiller.js:379, 391, 471` | **R3 (`gain = Math.max(p.ca - caPrec, 0)`) : même calcul brut, sens inverse** (période plus longue côté actuel gonfle le gain). `meilleurSucces.gain` (l.471) idem. | **NE PAS CORRIGER dans 4a-0** (consigne). Voir §4. |
| `nexus-secteurs-moteur.js:102-107` (`estDecisionStrategique`) | Passe si `!article`, ou `contribution ≥ seuil`, ou `impact_eur ≥ seuil` (500 € par défaut, adaptatif au CA de la période, plancher et plafond l.51-95). | **Seuil** : une R2 à 408 € ne passe plus un seuil de 500 € que 885 € passait. Voir Brief et Rapport ci-dessous. |
| `nexus-impact-natures.js:14, 25, 40-44` | Étiquette la R2 « **Perte constatée** » (nature `perte`, qualifiée **réel**) et additionne ses `impact_eur > 0` par nature. | **Montant**, et **libellé faux** : ce n'est ni une perte ni un montant constaté (c'est une baisse de CA comparée, estimée). Guardian demande déjà « baisse de chiffre d'affaires », jamais « perte » (A2). À traiter avec 4a. |

### 2.2 Cockpit (`NEXUS-Cockpit-v2.html`)

| Où | Ce que fait le code du montant | Effet |
|---|---|---|
| `:772-773` | `risques = candidats.filter(R2).sort(b.impact_eur - a.impact_eur)` puis `PIRE_RISQUE = risques[0]`. | **Ordre** : « le pire produit » peut devenir un autre article. |
| `:1474-1486` (rendu de `PIRE_RISQUE`, carte « Pire produit en baisse ») | N'affiche **aucun montant** (article, analyse, situation, contexte). | Ordre seulement (quel article). |
| Plans R2 : `normaliserProduit` (`preuve: c.impact` = « Vérification demandée… », `impactAttendu` texte) | Aucun montant n'est affiché sur la carte R2 (lot 0 bis : plus de « Gain sécurisé », `test_cockpit_lot0bis…:47`). | **Aucun affichage** de montant R2 dans Cockpit aujourd'hui. |
| `nexus-conseiller-classement.js:103, 109` (`impactPlan`, `comparerPlans`) | Troisième critère de tri des plans (après palier et rang du tableau 2a), juste avant l'identifiant. | **Ordre** à l'intérieur de Développer (R2 entre elles, et avec R3/R4 de même rang). La règle 4a-2 (A2 : tri par montant de baisse **à durée égale**) s'appuiera sur ce même champ. |
| `:863` (`enregistrerJournalDecision`) | Écrit `impact_eur: plan.impact_eur` dans `journal_decisions` à « Noter cette décision ». | **Montant écrit** : les nouvelles lignes R2 porteront le montant corrigé, sans marqueur de version (§5). |
| `:1405-1448` (« Évolution observée depuis la décision », bouclage) | Lit `ca_reference`, `periode_reference_debut/fin` (CA **actuel** et période, `plan.ca_reference`), jamais `impact_eur`. | **Aucun** : la mesure de résultat est indépendante du montant. |
| Seuils `SEUIL_BAISSE` (−0,30), `SEUIL_VOLUME_CA_EUR` (50) | Portent sur l'**évolution par jour** et sur le CA précédent (plancher mis à l'échelle de `d1`), pas sur `impact_eur`. | **Aucun**. |

### 2.3 Brief, Pulse, Risques, Journal NEXUS et autres pages

| Où | Ce que fait le code du montant | Effet |
|---|---|---|
| `NEXUS-Brief-v1.html:739, 993-1020` | Calcule les candidats, puis ne garde au Brief que ceux qui passent `estDecisionStrategique(c, seuilImpactAdaptatif)`. | **Seuil** : moins de R2 au Brief (celles dont le montant corrigé tombe sous le seuil adaptatif). |
| `NEXUS-Brief-v1.html:1141-1142, 1192` | Somme `impact_eur` des **décisions du journal** : `gain` si l'état est un gain, sinon `risque` ; `NexusImpactNatures.ventiler(decisions)`. | **Historique** : lignes déjà écrites (brutes) mêlées aux nouvelles (corrigées), voir §5. |
| `NEXUS-Brief-v1.html:2367` | Écrit `impact_eur: plan.impact_eur` dans le journal (même ligne que Cockpit). | **Montant écrit** corrigé pour les R2. |
| `NEXUS-Brief-v1.html:805, 910` | `risqueStockTotal` : candidats **stock** (`c.risqueEur`), pas R2. | Aucun. |
| `NEXUS-App-v1.html:2445-2503` (Pulse) | Compte `nbASurveiller` (nombre de candidats « surveiller », dont R2) et `meilleureOpportunite = opportunites[0].impact_eur` (opportunités = R3). | R2 : **Aucun** (comptage). R3 : montant brut, inchangé. |
| `nexus-app-donnees.js:57` + `fusionnerEtSelectionner` (`nexus-conseiller.js:1264-1290`) | Pulse prend les candidats déjà triés par `impact_eur`, puis `ordonnerPriorites` les mélange à rang égal avec une graine (site, jour). Sélection par rang, « jamais par montant » (l.688-693). | **Ordre indirect** : le mélange part d'une liste dont l'ordre d'entrée change. À couvrir par un test dans 4a-0 (la sélection du jour peut différer pour les rangs égaux). |
| `NEXUS-Risques` / `nexus-risques-moteur.js:987`, `nexus-risques-donnees.js:177-243, 825, 894` | Manipulent `impact_mesure_eur` / `impact_potentiel_eur` des **signaux** (`nexus_risk_signals`), colonnes distinctes, calculées par un autre moteur. | **Aucun lien** avec le `impact_eur` de R2. À ne pas confondre : le classement 2a lit `impactSignal` pour les signaux et `impactPlan` pour les plans. |
| `NEXUS-Journal-v1.html:158, 237, 305` | Relit les décisions du jour et affiche **`+${impact_eur} €`** (préfixe « + » pour toute décision, y compris une R2) ; somme `valeurDecisions`. | **Historique** et **libellé** : une baisse s'affiche comme un gain (« + »). Les nouvelles lignes R2 afficheront 408 € au lieu de 885 €, à côté d'anciennes lignes brutes du même jour. |
| `NEXUS-Capital-v1.html:253, 326-327, 368-388, 422-461, 495-507, 550, 592` | Somme du journal par règle, par mois, total, top 3 ; **et** (l.368-388) le « potentiel » en attente : `calculerCandidatsProduits` → `impact_eur` de **tous** les candidats non validés (R2, R3, R4) sommés et ventilés par catégorie. | **Montant** (potentiel : le total R2 baisse) et **Historique** (sommes mensuelles). Les graphiques mensuels mêleront deux méthodes. |
| `NEXUS-Centre-Intelligence-v1.html:238, 274-275, 287-290, 327, 478, 928, 1056` | L.289-290 : **affiche** « une perte supplémentaire du même ordre, environ X € » pour R2 ; l.274 suppose le tri par `impact_eur` ; l.928 somme `valeurTotale` ; l.191/324 écrivent le journal ; l.478 relit `d.impact_eur`. | **Montant affiché** et écrit (seul écran où le montant R2 est montré comme tel) ; **Ordre**. À relire avec 4a pour le mot « perte ». |
| `NEXUS-Missions-v1.html:924-927` | Écrit `impact_eur: plan.impact_eur` (mêmes cartes, depuis Missions). | **Montant écrit** corrigé. |
| `NEXUS-Debug-v1.html:268-293` | Outil de débogage : réinsère un lot de lignes de journal avec `impact_eur: d.impact_eur || 0`. | Hors prod courante ; recopie telle quelle (donc ne corrige pas l'historique). |
| `NEXUS-Tempo-v1.html:299-300, 730-732` et `nexus-tempo.js:1211` | Relit `impact_eur` du journal pour le cumul « Capital » ; écrit 0 pour les missions Tempo. | **Historique** (cumul). |
| `NEXUS-Rapport-v1.html:405-410, 489`, `nexus-rapport-donnees.js:187`, `nexus-rapport-moteur.js:73`, `nexus-rapport-direction-moteur.js:134-135, 737` | Relit les lignes du journal : filtre `estDecisionStrategique(d)` (seuil 500 € par défaut sur le **montant écrit**), tri par montant, trois « décisions dirigeant », somme `impactDecisions`, tableau des décisions avec l'effet observé. | **Historique** et **Seuil** : une ancienne R2 à 885 € est « stratégique », la même à 408 € ne l'est pas. L'« effet observé » (`evaluerEffetDecision…`) ne dépend pas du montant (il lit `periode_reference_*`). |
| `NEXUS-Scanner-v1.html:254-376, 421-450`, `NEXUS-Produits-v1.html` (« perte » = vente à perte) | Montants du moteur **Marge+ (R5)** et ventes à perte du scanner tarifaire. | **Aucun** : autre moteur, autres champs. (`perte` y désigne la vente à perte, sans rapport.) |
| `nexus-fdj-moteur.js`, `nexus-coach-fdj-moteur.js`, `nexus-dates-courtes-donnees.js`, `nexus-conseiller-stock-v3.js`, `nexus-reappro-stock-v1.js` | Posent `impact_eur: 0` (ou propre à leur moteur). | **Aucun**. |

### 2.4 Mesures de résultats, seuils, bouclage

- **« Évolution observée depuis la décision »** (Cockpit `:1405-1448`) : `evolution = (caApres − d.ca_reference) / d.ca_reference`, où `ca_reference` est le **CA actuel de la période de référence** (`nexus-conseiller.js:413`, `ca_reference: p.ca`). Indépendant de `impact_eur`. **Aucun effet.** Les décisions R2 historiques restent mesurables à l'identique.
- **Seuils** : `SEUIL_BAISSE` (`nexus-conseiller.js:199`, `nexus-produits-mesure.js:383`, `:284, 397, 531`), `SEUIL_HAUSSE`, `SEUIL_CONTRIBUTION_FORTE`, `SEUIL_VOLUME_CA_EUR` (`:202, 371, 447, 623`, `NEXUS-Produits-v1.html:842, 1434-1442`) : tous sur l'évolution par jour ou sur le CA précédent. **Aucun effet.** Seuls les seuils **sur le montant** changent de portée : `SEUIL_IMPACT_STRATEGIQUE_EUR` et son adaptatif (`nexus-secteurs-moteur.js:51-95`) pour Brief et Rapport, ainsi que le futur seuil provisoire de 100 € de 4a-2.
- **Classement du module de 2a** (`nexus-conseiller-classement.js:103-114`) : `impactPlan` en tri, **dernier départage avant l'identifiant** ; la correction ne change ni le palier ni le rang du tableau.

## 3. Tests qui figent des montants (à adapter ou à garder)

| Test | Ce qu'il fige | Effet de la correction |
|---|---|---|
| `test_cockpit_2a_classement_20261214.js:20, 66-68` | Plans à `impact_eur` posé à la main (R2 à 900, R4 à 5…) pour l'ordre du classement. | Aucun (il pose les montants, ne les calcule pas) ; à garder tel quel. |
| `test_conseiller_grammaire_dedup_v2227.js:64, 110-112` et `test_conseiller_allegement_ecran_v2228.js:49-53` | `normaliserProduit` sur un R2 à 10 ; `produitsEnBaisse.perte` posée à la main. | Aucun tant que la correction n'est pas mise dans `analyserEvolutionsPaire`. |
| `test_produits_lot1_tendances_20261110.js:164-167`, `test_conseiller_langage_preuve_v2230.js:113-129` | Présence de R2 selon fiabilité, saisonnalité. | Aucun sur le montant (ne l'asserte pas) ; à relancer. |
| `test_produits_lot2_coherence_20261111.js:99-100`, `test_produits_lot1_tendances_20261110.js:72-73` | Valeurs des seuils (`SEUIL_BAISSE -0,30`, `SEUIL_VOLUME_CA_EUR 50`). | Aucun : seuils non touchés. |
| `test_brief_refonte_r2b_impact_20261206.js:9-64`, `test_brief_refonte_r2d_impact_mobile_20261206.js:9-11`, `test_etats_conseiller_cle_stable_20261109.js:88-108`, `test_badge_etat_brief_20261109.js:67-82`, `test_journal_tracabilite_v2231.js:105-118` | Natures et sommes à partir de **montants posés à la main** (la R2 y est « Perte constatée »). | Aucun tant que le libellé n'est pas changé ; **à adapter avec 4a** si « Perte constatée » devient « baisse de chiffre d'affaires » (`nexus-impact-natures.js:14`). |
| `test_cockpit_lot0bis_20261214.js:47` | Pas de montant sur la carte (« Gain sécurisé » absent). | Aucun. |
| `test_cockpit_1b_groupes_20261214.js:62-63, 220-226` | `impact_mesure_eur` des **signaux** (autre champ). | Aucun. |
| Banc de calcul du moteur de R2 | **Aucune épreuve ne calcule aujourd'hui `impact_eur` d'une R2 à partir de ventes réelles** (aucune assertion sur 885 / 408). | **Manque à combler dans 4a-0** : épreuve du cas de référence (1 146 € / 36 j, 261 € / 21 j : 407,50 €, affiché 408), des deux sens de durée, de la positivité, de la garde `d1`/`d2`, et un mutant (retour à `caPrec - p.ca`). |

## 4. R3 : même calcul brut, à ne pas corriger ici

`gain = Math.max(p.ca - caPrec, 0)` (`nexus-conseiller.js:379`), copié dans `impact_eur` de R3 (l.391), dans `meilleurSucces.gain` (l.471, « Succès à féliciter » de Cockpit et Brief) et dans l'estimation « gain du même ordre » du Centre d'Intelligence (l.287). Consommateurs : Pulse `meilleureOpportunite` (`NEXUS-App-v1.html:2503`), Capital (potentiel et sommes du journal), Rapport, tri du moteur (l.431), `estDecisionStrategique`. **Même défaut, sens opposé.** Consigne : non corrigé dans ce lot. Je le consigne comme **dette nommée** (une décision séparée de Guardian : corriger R3 avec le même principe, ou l'exclure de tout classement en euros, ce qu'A4 fait déjà en retirant R3 de Cockpit).

## 5. Incohérences historiques (par le code, sans lire Production)

**Comment le montant est écrit** : Cockpit `:863`, Brief `:2367`, Missions `:927`, Centre d'Intelligence `:191/324`, Scanner (R5) et Tempo copient `plan.impact_eur` (`normaliserProduit`, `nexus-conseiller.js:765`) dans la colonne `journal_decisions.impact_eur` à la validation. Le montant est **figé à la date de la validation**, avec `ca_reference` et `periode_reference_debut/fin` (mémoire de la décision). **Comment il est relu** : Brief (`:1141-1142`), Capital (`:253, 422-507`), Journal (`:237, 305`), Tempo (`nexus-tempo.js:1211`), Rapport (`:405-489`, moteurs) le sommet, l'affichent ou le filtrent tel quel, sans jamais le recalculer. Aucune colonne ne dit avec quelle formule il a été écrit, et aucune migration n'est autorisée dans ce lot.

**Conséquences pour toute ligne R2 déjà écrite avec le montant brut** :

1. Les **sommes** de Capital, Brief, Rapport, Tempo mêlent désormais deux méthodes (avant et après le déploiement de 4a-0). Un total mensuel qui chevauche la date de déploiement n'est plus homogène.
2. Rapport et Brief jugent « stratégique » une ancienne R2 (885 €) qu'une R2 neuve équivalente (408 €) ne rend plus stratégique : même décision, traitement différent selon sa date.
3. Le Journal NEXUS affiche **« + montant € »** pour une R2 (une baisse présentée comme un gain), brut pour l'ancienne, corrigé pour la neuve.
4. Capital étiquette la R2 « Baisses traitées » ; Brief la compte « Perte constatée / réel » : un montant estimé, sur durées inégales, présenté comme constaté.
5. L'**effet observé** des anciennes décisions n'est pas touché (il lit `ca_reference` et la période), donc les mesures de Suivre restent justes ; seul le **montant** est faux.

**Aucune réécriture de décisions historiques.** Propositions de traitement à part (un lot distinct, après 4a-0, avec GO de Guardian et du gérant) :

- **(a) Marquer sans réécrire, côté lecture** : une date de bascule (`BASCULE_IMPACT_R2`, fixée au déploiement de 4a-0) ; les lecteurs (Capital, Brief, Rapport, Tempo, Journal) traitent les lignes `rule_id = 'R2-BAISSE'` antérieures comme « montant brut, ancienne méthode » : exclues des **sommes** et des seuils de montant, ou affichées sous une mention. Aucune écriture, aucune migration. C'est la voie la plus sûre ; son coût est de toucher six lecteurs.
- **(b) Recalcul en lecture seule, sur GO de lecture Production filtrée par site** : pour chaque ancienne ligne, `ca_reference` et `periode_reference_*` permettent de retrouver le CA de la période et sa durée ; la période précédente se relit dans `products`. Un rapport (fichier), jamais une écriture, dirait combien de lignes diffèrent et de combien. À décider si la valeur du rapport justifie la lecture.
- **(c) Ne rien faire** et documenter la date de bascule : acceptable si les sommes historiques R2 sont jugées marginales (par construction elles ne portent que sur les décisions R2 déjà notées, peu nombreuses).

Recommandation : **(a)**, précédée de **(b)** seulement si Guardian veut chiffrer l'écart.

## 6. Risques pour 4a-0

1. **Ordre** : le tri du moteur (l.431), `PIRE_RISQUE`, le classement 2a (dernier départage), l'ordre d'entrée du mélange de Pulse changent légitimement ; aucun test n'assert aujourd'hui cet ordre avec des montants calculés. Il faut des épreuves de non-régression qui posent des montants **calculés**.
2. **Seuils sur montant** (`estDecisionStrategique`, Brief et Rapport) : moins de R2 passent ; c'est voulu mais visible. À annoncer.
3. **Libellés** : « Perte constatée / réel » (`nexus-impact-natures.js`), « + » du Journal, « perte supplémentaire » du Centre d'Intelligence disent plus que ce que mesure le montant. Hors périmètre du moteur ; à traiter dans 4a (libellé A2), pas dans 4a-0.
4. **Deux définitions de la baisse** si seul `impact_eur` est corrigé : `produitsEnBaisse.perte` (l.475) reste brute (sans consommateur, mais une trappe).
5. **Historique** non homogène dès le déploiement (§5).
6. **Aucune requête en plus, aucune migration, aucun changement d'habilitation** : la correction est une formule pure dans `calculerCandidatsProduits` ; `d1` et `d2` sont déjà dans `paire`.

## 7. Périmètre proposé pour le code de 4a-0 (à valider par Guardian)

- Corriger `perte` à `nexus-conseiller.js:398` (et, pour ne pas garder deux définitions, `:475`, sur demande de Guardian) ; **ne pas toucher R3** (`:379, 391, 471`).
- Une fonction pure et exportée (par exemple `perteCAMemeDuree(caPrec, d1, caActuel, d2)`), testée sur le cas de référence, les deux sens de durée, la garde `d1/d2`, et un mutant.
- Adapter ou ajouter les épreuves du §3 ; relire le tri de `calculerCandidatsProduits`, `PIRE_RISQUE` et le classement 2a ; rien d'autre.
- `?v=` de `nexus-conseiller.js` à relever sur **toutes** les pages qui le chargent.
