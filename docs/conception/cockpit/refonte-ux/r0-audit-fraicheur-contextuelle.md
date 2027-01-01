# R0 : audit de fraîcheur contextuelle du Cockpit

Lot R0 du chantier de refonte UX du Cockpit. **Ce document ne contient que de l'audit**, sans code ni correction et sans aucune modification métier. Les constats ont été relevés dans le dépôt, sur la base `production` au commit `dbd88a3b96715552ad51d8546cfb004b67461497`. Aucune lecture de Production ni de Supabase n'a été faite. Les exemples de dates sont fictifs.

Chaque constat est classé de l'une de trois façons :

- **conforme** : le code fait ce que la règle demande ;
- **ambigu** : le code peut se défendre, mais il laisse une lecture possible qui contredit la règle ;
- **anomalie** : le code contredit la règle, ou deux endroits se contredisent.

Le **fait** (ce que dit le code) est toujours séparé de l'**hypothèse** (ce qu'on en déduit sans l'avoir mesuré).

---

## (a) Fraîcheur globale de la station et fraîcheur des sources

### Ce que la page appelle aujourd'hui « fraîcheur »

La ligne d'actualité est la `synthese-meta`, construite par `renderBriefMini` (`NEXUS-Cockpit-v2.html:1585-1621`). Elle mélange trois notions différentes.

1. **La date du jour affichée.** Le texte vient de `new Date().toLocaleDateString(...)` (`NEXUS-Cockpit-v2.html:1591`), c'est-à-dire l'horloge **du navigateur**. Ce n'est pas `JOUR_STATION` (`:980`), le jour dans le fuseau du site, qui sert pourtant au classement (`jourDuClassement`, `:1125`).
2. **« Donnée la plus ancienne : JJ/MM (source) »** (`:1607`). C'est le minimum, pris sur les sources lues, de quatre dates construites par `datesSources()` (`:1552-1555`) :
   - ventes : `PERIODE_AFFICHEE_FIN`, la fin de la période de ventes affichée (`:883`) ;
   - caisse : `DATE_CAISSE`, la date de l'écart **non justifié le plus récent** lu dans la vue des écarts à traiter (`:950`) ;
   - stock : `DATE_STOCK`, la date du relevé le plus récent, reçue par l'événement `nexus:stock-date` (`:1632`, émis par `nexus-cockpit-stock-v3.js:103-105`) ;
   - risques : la `derniere_detection_le` la plus récente parmi les signaux `surveille` (`:1553`).
3. **« Ventes au JJ/MM, import en retard de N jours »** (`:1609-1613`). Elle n'apparaît que si l'état **global** de `import_cadence_etat` vaut `en_retard`.

« Date inconnue : … » (`:1608`) nomme les sources lues qui n'ont pas de date. Les sources **non lues** sont exclues de ce calcul (`:1603`) et nommées ailleurs (`SOURCES_NON_LUES`, `:783-786`).

### Constats

| # | Fait | Classement |
|---|---|---|
| A1 | La ligne d'actualité est **globale** : une seule date, la plus ancienne, pour toute la page (`:1603-1607`). Aucune action n'y est rattachée. | conforme à la règle transitoire (d) |
| A2 | Les quatre dates de `datesSources()` ne mesurent pas la même chose. Pour les ventes, c'est une fin de période de données. Pour la caisse et les risques, c'est la date d'un **événement** (le dernier écart, la dernière détection). Pour le stock, c'est la date d'un relevé. Les comparer pour désigner « la plus ancienne » met côte à côte des grandeurs de nature différente. | ambigu |
| A3 | Quand aucun écart de caisse n'est à traiter, `DATE_CAISSE` vaut `null`. La caisse a pourtant été lue avec succès. Elle apparaît alors dans « Date inconnue : caisse » (`:1603-1608`). **Hypothèse** : le lecteur comprendra « la caisse n'est pas à jour », alors que le vrai sens est « aucun écart en attente ». La même chose vaut pour les risques sans signal `surveille`. | anomalie (texte trompeur, pas un risque masqué) |
| A4 | La date en tête vient de l'horloge du navigateur (`:1591`), et le classement vient du jour de la station (`:1125`). **Hypothèse** : les deux ne divergent que si le navigateur n'est pas dans le fuseau du site, par exemple un gérant en déplacement. | ambigu |
| A5 | Une source dont la lecture échoue est nommée « … non lue(s) » (`:783`, `:837`, `:948`, `:1403-1410`, `:1703`). Elle n'est jamais rendue comme « rien à signaler ». | conforme (une absence de données n'est pas une absence de risque) |

---

## (b) Ce dont chaque action dépend réellement

La page affiche :

- les plans construits par `NexusClassement.ordonnerPlans([].concat(produits, caisse, stock, rappels, dates courtes))` (`NEXUS-Cockpit-v2.html:965`) ;
- les signaux de risque `surveille` (`:959`).

Elle ne consomme **pas** les candidats FDJ, coach, tempo, marge, scanner ni commande carburant de `nexus-conseiller.js` : `MOTEUR_LABEL` (`:983`) ne les connaît pas. FDJ, inventaire, carburant et marge n'entrent dans le Cockpit **que comme signaux de risque**, avec leur `domaine` (`:1324`).

Dans le tableau ci-dessous, la colonne « Exposé par le moteur » distingue trois cas :

- **champ structuré** : une propriété lisible par la page (date ISO) ;
- **texte seulement** : la date figure dans une phrase (`decision`, `pourquoi`, `preuve`) que la page ne peut pas interpréter ;
- **non** : la dépendance n'est exposée d'aucune façon.

| Action (Cockpit) | Moteur, règle | Source réellement lue | Date de mise à jour pertinente | Exposé par le moteur | Classement |
|---|---|---|---|---|---|
| Écart de caisse (urgence ou Agir) | `caisse`, `R-CAISSE-ECART` (`nexus-conseiller.js:922-967`) | vue des écarts à traiter, construite sur les audits de caisse | date du quart audité (`c.date`) | **texte seulement** : le jour est dans `decision`, `pourquoi` et `preuve` (`:926-938`) ; `c.date` n'est pas recopié dans le candidat, seul `auditId` l'est (`:966`) | ambigu |
| Rupture observée ou à recompter | `stock`, `R-STOCK-REEL-RUPTURE` (`nexus-conseiller.js:1016-1040`) | comptages physiques du Stock Engine | date du comptage le plus récent | **champ structuré** `stock_date` et `stock_source:'reel'` (`:1029`) ; le seuil de 7 jours est lu par la classification (`nexus-conseiller-classement.js:17`, `:77-80`) | conforme |
| Rayon à compter (écart de stock) | `stock`, `R-STOCK-RAYON` (`nexus-conseiller.js:979-1000`) | agrégat par rayon des écarts de mouvement | non portée | **non** ; le Cockpit ne lit plus cette source depuis le lot 2b (`NEXUS-Cockpit-v2.html:943`) | conforme (sans objet au Cockpit) |
| Dates courtes : périmés, échéance à 14 jours | `dates_courtes`, `DC-PERIMES` et `DC-ECHEANCE-14J` (`nexus-dates-courtes-donnees.js:39-63`) | RPC de prévention des pertes | `dernier_releve` du RPC ; `age_jours` par ligne | **texte seulement** dans `preuve` (« Source : relevé Dates courtes du JJ/MM » ou « (date non connue) », `:39-40`) ; l'âge de chaque ligne est appliqué dans le moteur (seuil de 7 jours, `:27`) mais n'est pas exposé dans le candidat | ambigu |
| Dates courtes : contrôle ancien | `dates_courtes`, `DC-CONTROLE-ANCIEN` (`:65-73`) ; non émise si la tournée n'a pas pu être lue (`:94`) | dernière tournée terminée | `terminee_le` | **texte seulement** dans `decision` et `preuve` | ambigu |
| Rappel manuel | `rappel`, `RAPPEL-MANUEL` (`nexus-conseiller.js:1071-1090`) | rappels saisis par le manager | aucune ; l'échéance n'est pas une fraîcheur de donnée | sans objet : un rappel ne dépend d'aucune source de mesure | conforme |
| Développer : baisse de CA | `produits`, `R2-BAISSE` (`nexus-conseiller.js:412-424`) | ventes, paire de périodes | `periode_reference_debut` et `periode_reference_fin` | **champ structuré** (`:424`, recopié par `normaliserProduit` `:791`) ; la page l'affiche en « ventes du … au … » (`NEXUS-Cockpit-v2.html:1186-1190`) ; la tendance n'existe que si la paire a au plus 21 jours (`nexus-periodes.js:257`) | conforme |
| R3 hausse, R4 renfort | `produits`, `R3-HAUSSE` et `R4-RENFORT-A` (`nexus-conseiller.js:392-404`, `:350-366`) | ventes | `periode_reference_*` | champ structuré ; R4 est évalué sur la période affichée **sans garde d'ancienneté** (`:341-366`) ; hors Cockpit selon la répartition actuelle (R4 n'est jamais une urgence, `NEXUS-Cockpit-v2.html:1063`, `:1549`) | ambigu (R4 : hors périmètre Cockpit) |
| Signal de risque : caisse, FDJ, carburant, inventaire, marge | lu dans `nexus_risk_signals` (`NEXUS-Cockpit-v2.html:952-959`) | mesures serveur du moteur de risques | `derniere_detection_le` (ou `observation_le`) ; pour la marge, `preuve.periode_fin` | **champ structuré** sur la ligne brute ; le moteur fournit aussi `qualifierSignalPourLecture` (`nexus-risques-moteur.js:829-865`), qui renvoie `derniereObservationLe`, `joursDepuisObservation`, `nonActualise` et `delaiSansMesureJours` par domaine. **Le Cockpit n'appelle pas cette fonction** (aucune occurrence dans `NEXUS-Cockpit-v2.html`) ; le Brief l'appelle (`NEXUS-Brief-v1.html:1187-1190`) | anomalie (voir B3) |

### Constats

**B1 (fait).** Le moteur n'expose **pas** de liste générale des dépendances par action. Aucun champ de type `sources`, `depend_de` ou `date_donnees` n'existe sur le schéma commun des candidats (`nexus-conseiller.js:746-1215`). Les dépendances sont exposées de trois façons :

- en champ structuré pour trois familles : rupture (`stock_date`), produits (`periode_reference_*`) et signaux (`derniere_detection_le`) ;
- en texte seulement pour la caisse et les dates courtes ;
- pas du tout pour les sources secondaires. Par exemple, aucune action n'indique si elle dépend aussi des ventes.

**Classement : anomalie au sens de la spécification §3.** La règle cible ne peut pas être appliquée action par action sans arbitrage (voir la demande plus bas).

**B2 (fait).** Le cas de la V3 n'a **aucun fondement dans le moteur**. Dans la V3, « ventes du 10/12 » était accolé à un écart de caisse. Or le candidat caisse ne lit aucune donnée de ventes : sa seule source est la vue des écarts de caisse (`nexus-conseiller.js:922-967`). Dans la page actuelle, « ventes du … au … » n'est produit que pour `p.moteur === 'produits'` (`NEXUS-Cockpit-v2.html:1186-1190`). Les autres moteurs affichent leur libellé (`MOTEUR_LABEL`). **Classement : conforme dans la page actuelle** ; l'erreur venait de la maquette.

**B3 (fait).** Deux règles d'ancienneté s'appliquent au même signal de risque, selon la page qui l'affiche.

- **Cockpit.** Un signal grave de confiance A ou B est une urgence si sa dernière détection a **moins de 30 jours** (`nexus-conseiller-classement.js:21`, `:72`).
- **Moteur de risques.** Un signal non résolu passe « Sans mesure récente » (`non_evalue`) au-delà de **3 jours** pour la caisse, FDJ et le carburant, de **45 jours** pour la marge, et selon un délai propre pour l'inventaire (`nexus-risques-moteur.js:737-750`, `:829-851`). Ce délai est une décision du gérant du 04/12, d'après le commentaire `:737`.

**Hypothèse** : un même signal de caisse, détecté pour la dernière fois il y a 10 jours, est une **urgence** dans le Cockpit et « Sans mesure récente » dans le Brief. **Classement : anomalie** (deux lectures divergentes du même signal). La correction n'est pas de ce lot.

**B4 (fait).** Les dates courtes appliquent leur propre ancienneté, et ce dans le moteur :

- un relevé de plus de 7 jours (ou d'âge inconnu) ne demande jamais un retrait, seulement une vérification (`nexus-dates-courtes-donnees.js:27`, `:44-52`) ;
- un contrôle de plus de 15 jours déclenche une action (`:20`, `:65`).

L'avertissement contextuel existe donc déjà, **dans le texte de l'action**, calculé par le moteur. **Classement : conforme** à la règle cible (e) sur le fond. La forme est du texte libre, ce qui reste ambigu.

**B5 (fait).** La rupture applique déjà une ancienneté contextuelle :

- un comptage de 7 jours ou moins donne « RUPTURE OBSERVÉE » et une urgence ;
- un comptage plus ancien donne « À COMPTER », sans urgence, avec « ce comptage est à refaire » (`nexus-conseiller.js:1027-1036`, `nexus-conseiller-classement.js:17`, `:77-80`).

**Classement : conforme**.

---

## (c) Le calcul du retard d'import, et heure de lecture contre date de mise à jour

### Calcul serveur (`supabase/migrations/20261129160000_import_cadence.sql`)

| Étape | Fait (ligne) | Classement |
|---|---|---|
| Échéance | La dernière occurrence passée de (`import_rappel_jour`, `import_rappel_heure`) dans le fuseau du site. Si l'heure du jour d'échéance n'est pas encore passée, l'échéance retenue est celle de la semaine précédente (`:114-121`). | conforme |
| Fuseau | Un fuseau absent ou inconnu renvoie `evaluable:false` (`:109-112`). La page se tait alors (`NEXUS-Cockpit-v2.html:1627`). | ambigu : le silence n'est pas une absence de retard, mais rien ne le dit à l'écran |
| État par source | `a_jour` si la **date** du dernier import est postérieure ou égale à la date d'échéance. `a_faire` si l'on est le jour même de l'échéance et que l'import date de 7 jours au plus avant. Sinon `en_retard` ; `jamais` s'il n'y a jamais eu d'import (`:132-137`, `:144-149`). | conforme |
| État global | `en_retard` l'emporte sur `a_faire`, qui l'emporte sur `jamais` ; sinon `a_jour` (`:151-155`). | conforme |
| `premiere_echeance_manquee` | Elle part du plus ancien `dernier_import` parmi les sources `a_faire` ou `en_retard` (`:159-162`) et prend le premier jour d'échéance strictement après lui (`:166`), plafonné à l'échéance courante (`:167`). Une source `jamais` est exclue du minimum ; s'il n'y a pas de minimum, la valeur est l'échéance courante (`:164`). | conforme |
| `retard_jours` | `aujourd'hui − premiere_echeance_manquee` en jours civils, borné à 0, et 0 si l'état global est `a_jour` (`:169`). L'heure d'échéance est prise en compte pour l'échéance, pas pour le compte des jours. | conforme. Exemple fictif : échéance le lundi, dernier import le mardi 1er, lecture le jeudi 17. La première échéance manquée est le lundi 7, le retard vaut 10 jours. |

### Affichage

**C1 (fait).** La ligne d'actualité écrit « Ventes au JJ/MM, import en retard de N jours » dès que l'état **global** vaut `en_retard` (`NEXUS-Cockpit-v2.html:1609-1612`). Or l'état global vaut `en_retard` si **les ventes ou le stock** sont en retard (`:151-152` de la migration). De même, `retard_jours` est calculé sur la plus ancienne des deux sources en défaut (`:159-162`).

**Hypothèse** : prenons des ventes à jour et un stock en retard. La page attribue alors aux ventes un retard qui est celui du stock. **Classement : anomalie** (mauvaise attribution de source).

À l'inverse, Développer lit correctement `ventes.etat` (`NEXUS-Cockpit-v2.html:1230-1238`).

**C2 (fait).** La même phrase rapproche deux dates de nature différente :

- « Ventes au JJ/MM » est la **fin de période des données** (`PERIODE_AFFICHEE_FIN`, `:883`) ;
- le retard est calculé sur la **date d'import** (`imported_at`, `:123` de la migration, `importe_le` pour le stock, `:125`).

Une période qui se termine la veille d'un import en retard est possible : les deux dates n'ont pas de lien mécanique. Le serveur prend aussi `max(periode_fin)` sur `products` (`:123`), alors que la page prend la fin de la période **exploitable** choisie par `analyserPeriodes` (`:880`).

**Hypothèse** : les deux fins peuvent différer si la dernière période importée n'est pas exploitable. Cela n'a pas été vérifié sur des données. **Classement : ambigu**.

**C3 (fait).** Le Cockpit **n'affiche nulle part l'heure de lecture** : aucun `toLocaleTimeString`, aucune mention « lu à », « actualisé » ou « mis à jour » (recherche dans `NEXUS-Cockpit-v2.html`). La seule date « du jour » est l'en-tête (`:1591`). Toutes les autres dates affichées sont des dates de **mise à jour ou d'événement** des sources :

- fin de période des ventes ;
- date d'un écart ;
- relevé de stock (`nexus-cockpit-stock-v3.js:103`, « relevé du … ») ;
- dernière détection d'un signal (`NEXUS-Cockpit-v2.html:1288`, `:1295`).

**Hypothèse sur le risque de confusion** : sans heure de lecture, l'en-tête daté du jour peut se lire comme « données du jour ». La ligne d'actualité corrige cette lecture en donnant la donnée la plus ancienne. **Classement : ambigu** ; la page ne confond pas les deux notions, mais elle n'en montre qu'une.

**C4 (fait).** L'âge de la période de ventes (au plus 21 jours, en jours civils) et le retard d'import (cadence hebdomadaire) sont **deux critères indépendants**.

- La note de Développer (`NEXUS-Cockpit-v2.html:1239-1248`) se déclenche sur le retard d'import, même si la paire de périodes est encore « fraîche » au sens de 21 jours.
- Inversement, une paire « périmée » (`nexus-periodes.js:257`) supprime la tendance R2 sans qu'aucune note ne le dise dans Développer.

**Classement : ambigu** (à porter dans l'arbitrage, option 2 ci-dessous).

---

## (d) Règle transitoire (en vigueur jusqu'à l'arbitrage)

> L'avertissement global de fraîcheur (donnée la plus ancienne, date inconnue, retard d'import) reste **uniquement** dans la ligne d'actualité. Il n'est **pas** répété dans les cartes d'action, les urgences ni les tuiles.

L'état actuel est conforme, à deux exceptions près, qui existent déjà et ne sont pas des répétitions de l'avertissement global :

- la note de Développer (`NEXUS-Cockpit-v2.html:1239-1248`) lit l'état des **ventes**, pas l'état global, et ne s'affiche qu'au-dessus des recommandations tirées des ventes. Elle est déjà contextuelle ;
- les mentions « … non lue(s) » par groupe (`:1403-1410`, `:1506`) suivent `SOURCES_PAR_GROUPE` (`:1306`). Elles signalent une source **indisponible**, ce qui n'est pas une ancienneté.

Pour R1 à R5 : la maquette ne doit pas accoler « ventes du … » ni le retard d'import à une carte dont le moteur n'est pas `produits`.

---

## (e) Règle cible proposée (à arbitrer)

> Un avertissement contextuel apparaît sur une action **seulement si** une donnée dont cette action dépend est **ancienne**, **incomplète** ou **indisponible**.

### Critère d'ancienneté (définitions existantes, aucune nouvelle)

Pour les **ventes**, une mesure est ancienne si sa période de résultat s'est terminée plus de `FRAICHEUR_MAX_JOURS` = 21 jours avant le jour de la station.

- Définition : `nexus-periodes.js:134`, avec l'âge en jours civils (`agePaireJours`, `:154-158`) et « fraîche » pour un âge de 21 jours au plus (`:159-162`).
- La même valeur existe en double sous le nom `ANCIENNETE_MESURE_JOURS` = 21 dans `nexus-conseiller-cycle.js:48`. Le test y est « ancienne si l'âge dépasse 21 » (`:65-66`), et la mesure n'est jamais dite ancienne si le jour de la station est inconnu (âge `null`, `:65`). Le commentaire `:45-46` affirme l'égalité avec `FRAICHEUR_MAX_JOURS`.
- Les épreuves fixent les deux constantes à 21 (`test_cockpit_4a_compteurs_20261214.js:31`, `:67-68` ; `test_produits_lot1_tendances_20261110.js:26` ; `test_produits_lot2_coherence_20261111.js:101`).

**Classement : conforme sur le fond** (même seuil, même sens). **Ambigu sur la forme** : c'est une constante dupliquée plutôt que partagée.

Pour les autres sources, le seuil existe déjà, mais il est **propre à chaque source** :

| Source | Seuil d'ancienneté | Fichier:ligne |
|---|---|---|
| comptage de stock (rupture) | 7 jours | `nexus-conseiller-classement.js:17` |
| relevé de dates courtes | 7 jours | `nexus-dates-courtes-donnees.js:20`, `:27` |
| contrôle de dates courtes | 15 jours | `nexus-dates-courtes-donnees.js:20` |
| signal de risque (Cockpit) | 30 jours | `nexus-conseiller-classement.js:21` |
| signal de risque (moteur) | 3, 45, ou délai de l'inventaire | `nexus-risques-moteur.js:740-751` |

Appliquer 21 jours à toutes les sources serait une **modification métier**. Ce document ne la propose pas.

### « Indisponible » et « aucune donnée »

- **Indisponible** : la lecture a échoué. Le Cockpit le nomme déjà, source par source (`NOM_SOURCE_NON_LUE`, `NEXUS-Cockpit-v2.html:783`). Les dates courtes signalent aussi une lecture partielle (`incomplet`, `:948`). Le groupe concerné dit « Les priorités ne peuvent pas être établies sans ces lectures » (`:1409`). Classement : conforme.
- **Aucune donnée** : la lecture a réussi et n'a rien rendu. Ce n'est **jamais** une absence de risque. Deux points ne respectent pas ce principe aujourd'hui :
  - A3 : une caisse ou des risques sans élément s'affichent en « Date inconnue » ;
  - une RPC `import_cadence_etat` non évaluable produit un silence (C-tableau, ligne Fuseau).

  Les autres cas sont nommés : « Aucun contrôle enregistré » pour les dates courtes (`nexus-dates-courtes-donnees.js:67`), « Ventes non lues » (`NEXUS-Cockpit-v2.html:1703-1704`).

  Proposition de libellés, à arbitrer : « aucune donnée enregistrée » pour une lecture réussie mais vide, « lecture impossible » pour une lecture en échec. Le texte « Rien à faire ici » ne serait alors employé que si toutes les sources du groupe ont été lues **et** sont datées.

---

## Demande d'arbitrage

**Constat qui la motive (B1)** : le moteur n'expose pas, pour chaque action, la liste des sources dont elle dépend ni leur date de mise à jour. Seules trois familles portent une date structurée. La règle cible (e) ne peut donc pas être codée sans choisir d'où vient cette information. Aucune option ne modifie un seuil, une qualification ni une règle de priorité.

| Option | Contenu | Avantage | Inconvénient |
|---|---|---|---|
| **1. Le moteur expose les dépendances** | Ajouter à chaque candidat un champ descriptif, par exemple `sources: [{ source, date_maj, etat: 'lue' \| 'ancienne' \| 'non_lue' }]`, rempli par chaque normaliseur à partir de données qu'il lit déjà (caisse : `c.date` ; dates courtes : `dernier_releve` et `terminee_le` ; rupture : `stock_date` ; produits : `periode_reference_*`). | Une seule vérité, partagée par Brief, Pulse et Cockpit ; testable. | Touche `nexus-conseiller.js` et `nexus-dates-courtes-donnees.js` (champ ajouté, aucun calcul changé) ; à faire dans un lot moteur séparé. |
| **2. La page dérive les dépendances** | Une table statique dans le Cockpit, `moteur/ruleId → sources`, avec les dates prises dans `datesSources()`. | Aucun changement du moteur. | C'est un second endroit qui décide de ce dont dépend une action, avec un risque de dérive (même défaut que la constante 21 dupliquée) ; les dates de caisse et de dates courtes restent dans le texte. |
| **3. Statu quo** | L'avertissement global reste dans la ligne d'actualité seulement (règle d) ; les avertissements que le moteur met déjà dans le texte (rupture, dates courtes) restent tels quels. | Aucun risque de régression. | La règle (e) n'est pas tenue pour la caisse ni pour les signaux de risque ; les anomalies A3, B3 et C1 demeurent. |

**Questions annexes, à trancher par le gérant, sans effet métier dans R1 à R5 :**

- **Q1 (C1).** La ligne d'actualité doit-elle nommer la source réellement en retard (ventes, stock ou les deux), en lisant `ventes.etat` et `stock.etat` au lieu de l'état global ?
- **Q2 (B3).** Pour un signal de risque, le Cockpit doit-il suivre la lecture du moteur (`qualifierSignalPourLecture`, délais par domaine) comme le Brief, ou garder sa fenêtre de 30 jours ? C'est un **choix de règle**, donc hors de ce lot.
- **Q3 (A3).** Une source lue mais sans élément doit-elle sortir de « Date inconnue » et recevoir le libellé « aucune donnée enregistrée » ?
- **Q4.** L'heure de lecture doit-elle être affichée (C3) ? Si oui, où : dans la ligne d'actualité ou dans les informations techniques ?
- **Q5.** La constante 21 doit-elle être partagée (`NexusPeriodes.FRAICHEUR_MAX_JOURS` lue par le cycle) plutôt que dupliquée ? C'est une modification sans effet sur le comportement.

---

## Ce qui n'a pas pu être vérifié

- **Les données réelles.** Aucune lecture de Production ni de Test n'a été faite, comme le demandait la consigne. Les écarts supposés en C2 (fin de période serveur contre fin de période exploitable) et en A4 (fuseau du navigateur contre fuseau du site) restent des hypothèses.
- **Le contenu SQL de la vue des écarts de caisse et de la RPC `dates_courtes_prevention_pertes`.** Le sens de `c.date` et de `dernier_releve` est pris dans les commentaires du code, pas dans la définition SQL.
- **Le rendu à l'écran.** La page n'a pas été ouverte dans un navigateur dans ce lot ; tous les constats viennent de la lecture du code.
- **L'intention du seuil de 30 jours du Cockpit face aux délais du moteur de risques (B3).** Le code ne dit pas si l'écart est voulu ou s'il date d'avant la décision du 04/12.
