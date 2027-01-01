# Fiche de conception : dépendances des actions (lot moteur)

**Statut :** document seul. Aucun code moteur avant la revue de Guardian.
**Base lue :** `production` à `dbd88a3b96715552ad51d8546cfb004b67461497`.
**Origine :** audit R0 (#610). Le gérant a validé l'option 1 (décision 1), qui crée un lot moteur indépendant.
**Périmètre :** ajouter aux candidats normalisés un champ `sources` qui décrit les données dont dépend chaque action. Ce lot ne modifie aucune règle, aucun seuil, aucune qualification ni aucune priorité.

Toutes les références `fichier:ligne` ont été relevées sur la base ci-dessus. Les valeurs données en exemple sont fictives.

---

## 0. Ce que la fiche tient pour acquis

- Le schéma commun des candidats est défini dans `nexus-conseiller.js:711-725` : `candidate_id`, `ruleId`, `rang`, `moteur`, `etat`, `impact_eur`, `decision`, `pourquoi`, `preuve`, `limites`, `cible`, `urgence`, `nature`, etc. Le champ `sources` s'ajoute à ce schéma. Il ne remplace rien.
- Les plans du Cockpit sont assemblés dans `construirePlansAction` (`NEXUS-Cockpit-v2.html:828`).
  - Les lectures partent en parallèle (`:837-848`). L'enveloppe `lire` (`:837`) ajoute une clé à `SOURCES_NON_LUES` quand une lecture échoue.
  - Le classement est fait par `NexusClassement.ordonnerPlans(...)` (`:965`). Il réunit cinq familles :
    - produits, avec R4 renfort, R3 hausse et R2 baisse ;
    - caisse ;
    - rupture réelle de stock ;
    - rappels ;
    - dates courtes.
- `SOURCES_NON_LUES` est un état **de page**, pas un état **par action**. Une source illisible fait disparaître les actions qu'elle aurait produites. Le Cockpit affiche alors un bandeau global (`:1409`, `:1416`). Une action qui existe a donc forcément lu sa source déterminante. Seule une source complémentaire peut lui manquer.
- Les signaux de risque (`nexus_risk_signals`) **ne sont pas des candidats normalisés**. Ils sont lus bruts (`nexus-risques-donnees.js`, `chargerSignauxSite`), puis classés par `classerSignal` (`nexus-conseiller-classement.js:105`). Ils sont retenus dans `RISQUES_QUALIFIES_SITE` (`NEXUS-Cockpit-v2.html:959`).
- La **date de lecture** (l'instant où NEXUS a lu la donnée) n'est capturée nulle part aujourd'hui. Aucun chargeur ne note l'heure de sa requête.

## 1. Schéma exact du champ `sources`

`sources` est un tableau. Il compte une entrée par dépendance. Il est toujours présent sur les candidats des moteurs touchés par un incrément livré. Il vaut `[]` quand l'action ne dépend d'aucune donnée lue (cas qui n'existe pas aujourd'hui).

```text
sources: [
  {
    cle:             string   // identifiant stable de la dépendance, ex. 'ventes_periode', 'releve_stock'
    source:          string   // source canonique : table, vue ou RPC réellement lue, ex. 'products', 'v_caisse_ecart_a_traiter'
    nature:          'determinante' | 'complementaire'
    date_donnee:     'AAAA-MM-JJ' | null   // date que la donnée décrit, telle que le moteur la lit déjà
    date_lecture:    null                  // voir point A2 : aucun chargeur ne la capture aujourd'hui
    disponibilite:   'lue' | 'non_lue' | 'partielle'
    fraicheur:       'fraiche' | 'ancienne' | 'inconnue' | null
    referentiel:     { nom: string, jours: number } | null   // constante existante qui décide la fraîcheur, ou null s'il n'y en a pas
  }
]
```

Règles du schéma :

1. **Aucune métadonnée inventée.** Un champ que le moteur ne lit pas vaut `null`. Il est nommé comme tel dans le tableau action par action ci-dessous. Une date ne doit jamais être reconstruite depuis un texte, comme le `pourquoi` ou la `preuve`.
2. **`fraicheur` n'est calculée que si un référentiel existe déjà** pour cette action dans le code (constante nommée). Sinon elle vaut `null`. `null` signifie qu'il n'y a pas de référentiel, ce qui est différent de `'inconnue'`. `'inconnue'` signifie qu'un référentiel existe mais que la date manque.
3. **`fraicheur` ne décide rien.** Elle reprend le verdict de la fonction qui décide déjà, sans en réimplémenter une seconde. Exemple : `ruptureRecente` pour la rupture. Si aucune fonction ne décide aujourd'hui, le champ vaut `null` et la question est portée en arbitrage.
4. `disponibilite: 'non_lue'` n'apparaît que sur une dépendance **complémentaire**. Une dépendance déterminante non lue ne produit pas d'action.
5. Le champ ne contient **ni montant, ni nom de personne, ni texte libre**. Il contient seulement des clés, des dates et des états.

### 1.1 Action par action

Abréviations des colonnes : « date_donnee » est ce que le moteur lit déjà ; « absent » signifie que le moteur ne lit pas cette information.

#### Produits : R4 renfort, R3 hausse, R2 baisse (`normaliserProduit`, `nexus-conseiller.js:746-793`)

| cle | source | nature | date_donnee | date_lecture | disponibilite | fraicheur / referentiel |
|---|---|---|---|---|---|---|
| `ventes_periode` | `products` (via `chargerProduitsBrut`, `nexus-conseiller-donnees.js:130`) | déterminante | `periode_reference_fin`. Déjà exposée par `:791`. Pour R4, période affichée (`:366`) ; pour R3 et R2, `paire.actuelle` (`:404`, `:424`) | absent | `lue` | R3 et R2 : `FRAICHEUR_MAX_JOURS` = 21 (`nexus-periodes.js:134`), verdict `paireFraiche` (`:159`). R4 : aucun verdict de fraîcheur appliqué aujourd'hui, donc `null` (arbitrage A1) |
| `ventes_periode_precedente` (R3 et R2 seulement) | `products` | déterminante | **absent du candidat**. La période précédente de la paire existe dans `analyserPeriodes` (`NEXUS-Cockpit-v2.html:880`) mais n'est pas recopiée sur le candidat | absent | `lue` | même référentiel que la ligne précédente |
| `produits_appel` | `produits_appel` (`nexus-conseiller-donnees.js:103`) | complémentaire (exclusion) | absent : table de paramétrage sans date | absent | `lue` | `null` (pas de référentiel) |

Ce qui manque : la date de début et de fin de la période précédente pour R3 et R2, et la date de lecture.

#### Caisse : écart à traiter (`normaliserCaissePersonne`, `nexus-conseiller.js:922-968`)

| cle | source | nature | date_donnee | date_lecture | disponibilite | fraicheur / referentiel |
|---|---|---|---|---|---|---|
| `ecart_caisse` | `v_caisse_ecart_a_traiter` (`select *`, `nexus-conseiller-donnees.js:158`) | déterminante | `c.date` est **lue** mais n'apparaît que dans le texte et dans `cible` (`:952`). Elle doit être recopiée telle quelle, sans être reconstruite depuis le texte | absent | `lue` | `null`. Aucun référentiel de fraîcheur ne s'applique aux écarts dans le Cockpit. Les 3 jours de `DELAIS_SANS_MESURE_JOURS.caisse` (`nexus-risques-moteur.js:740`) concernent les **signaux**, pas les écarts (arbitrage A1) |

Ce qui manque : un champ date structuré (la donnée existe dans la ligne lue) et la date de lecture.

#### Rupture réelle de stock (`normaliserRuptureReelle`, `nexus-conseiller.js:1016-1041`)

| cle | source | nature | date_donnee | date_lecture | disponibilite | fraicheur / referentiel |
|---|---|---|---|---|---|---|
| `releve_stock` | RPC `nexus_stock_lire_etat` via `NexusStock.chargerEtat` (`nexus-stock-moteur.js:7`, `nexus-conseiller-donnees.js:223`) | déterminante | `stock_date` (`:1029`) : date la plus récente parmi les références du groupe. Déjà exposée | absent | `lue` | `RUPTURE_FRAICHEUR_JOURS` = 7 (`nexus-conseiller-classement.js:17`). Le verdict existe déjà : `ruptureRecente` (`:76`), appliqué dans `nexus-conseiller-donnees.js:228-229`. `'fraiche'` pour le groupe RÉCENT, `'ancienne'` pour le groupe ANCIEN |

Ce qui manque : la date de lecture. La date du relevé **le plus ancien** du groupe n'est pas exposée (seule la plus récente l'est). On ne l'ajoute que si Guardian le demande (arbitrage A5).

#### Rappels (`normaliserRappel`, `nexus-conseiller.js:1071-1095`)

| cle | source | nature | date_donnee | date_lecture | disponibilite | fraicheur / referentiel |
|---|---|---|---|---|---|---|
| `rappel_manuel` | `rappels` (`nexus-conseiller-donnees.js:241`) | déterminante | `dateEcheance` (`:1093`) est une **échéance**, pas une date de donnée. La date de création (`created_at`) est lue par `select *` mais pas exposée | absent | `lue` | `null`. Un rappel est une saisie manuelle et n'a pas de fraîcheur |

Proposition : `date_donnee: null`. L'échéance reste dans `dateEcheance`, sans être dupliquée. Le rappel porte une seule entrée `sources`, sans date. Il faut décider s'il doit même en porter une (arbitrage A6).

#### Dates courtes (`nexus-dates-courtes-donnees.js`, `calculerAlertes` `:37`, `base` `:34`)

| action | cle | source | nature | date_donnee | disponibilite | fraicheur / referentiel |
|---|---|---|---|---|---|---|
| DC-PERIMES (`:46`), DC-ECHEANCE-14J (`:58`) | `releve_dates` | RPC `dates_courtes_prevention_pertes` (`:82`) | déterminante | `rpc.dernier_releve`, lue en `:39` et seulement mise en texte (`:40`, avec « date non connue » si elle manque) | `lue` | `SEUIL_RELEVE_JOURS` = 7 (`:20`) existe, mais il s'applique **par ligne** (`releveAncien`, `:27`), pas à l'action. Valeur par défaut proposée : `null` (arbitrage A1) |
| DC-PERIMES, DC-ECHEANCE-14J | `tournees` | `dates_courtes_tournees` (`:83`) | complémentaire | `terminee_le` de la dernière tournée (`:92`) | `lue`, ou `non_lue` si la lecture des tournées a échoué (`.incomplet`, `:95`) | `null` |
| DC-CONTROLE-ANCIEN (`:66`) | `tournees` | `dates_courtes_tournees` | déterminante | `terminee_le` (`:92`) | `lue` (l'action est retirée si la lecture échoue, `:94`) | `SEUIL_CONTROLE_JOURS` = 15 (`:20`). Le verdict est l'action elle-même, donc `'ancienne'` |

Aujourd'hui, `incomplet` est porté par le **tableau** des alertes (`:95`), pas par l'alerte. Le champ `sources` rendrait l'état visible action par action, sans changer le filtrage.

#### Hors des plans du Cockpit (candidats du schéma commun, consommés par d'autres pages)

Ces normaliseurs appartiennent au schéma commun mais **ne produisent pas de plans du Cockpit**. Ils sont listés pour que Guardian décide s'ils entrent dans le lot (arbitrage A4).

| normaliseur | fichier:ligne | date déjà lue | ce qui manque |
|---|---|---|---|
| `normaliserMarge` | `nexus-conseiller.js:801-817` | `periode_reference_debut/fin` (`:815`) | date de lecture ; référentiel (`DELAIS_SANS_MESURE_JOURS.marge` = 45 concerne les signaux) |
| `normaliserScannerTarifaire` | `:822-844` | aucune | tout : la source date ses lignes, mais le normaliseur ne la recopie pas (non vérifié) |
| `normaliserTempo` | `:857-874` | aucune | tout |
| `normaliserAdvisor` | `:886-901` | `generated_at`, en texte seulement (`:895`) | champ structuré |
| `normaliserStockRayon` | `:979-1009` | non lue par le Cockpit depuis le lot 2b | à exclure ou à traiter avec Stock |
| `normaliserFdj` | `:1145-1162` | aucune (`confiance` seulement, `:1160`) | tout |
| `normaliserCoach` | `:1174-1188` | aucune | tout |
| `normaliserCommandeCarburant` | `:1202-1214` | aucune | tout |

#### Signaux de risque : caisse, marge, stock, inventaire, FDJ, carburant (non normalisés)

Les signaux ont leurs propres colonnes de date. La table `nexus_risk_signals` a été créée par `supabase/migrations/20260812123535_nexus_risk_signals.sql`.

- `premiere_detection_le` (`:63`) et `derniere_detection_le` (`:64`) viennent de la création.
- `observation_le`, `derniere_recidive_le`, `regularisation_ponctuelle_le` et `action_declaree_le` ont été ajoutées par `20261129120000_risques_rq_c1_etats_et_traitement.sql:17-22`.
- La `preuve` jsonb contient, pour la marge, `periode_fin`. Ce champ est lu par `qualifierSignalPourLecture` (`nexus-risques-moteur.js:829-865`).

La fraîcheur des signaux a **deux référentiels concurrents** :

- `FRAICHEUR_JOURS` = 30 (`nexus-conseiller-classement.js:21`, `signalFrais` `:72`). C'est le référentiel du Cockpit, qui décide P1.
- `DELAIS_SANS_MESURE_JOURS` (`nexus-risques-moteur.js:740`), par domaine. C'est le référentiel du Brief, appliqué par `qualifierSignalPourLecture`, que le Cockpit n'appelle pas.

Le domaine **inventaire** n'existe dans le Cockpit qu'à travers les signaux.

Ce lot **ne crée pas** de `sources` pour les signaux dans le Cockpit. Ce serait une table parallèle, que la décision interdit. S'il en faut une, elle naît dans le module de risques (arbitrage A3).

## 2. Normaliseurs touchés, par incrément

| # | normaliseur ou chargeur | fichier:ligne | lit déjà | manque | touché par |
|---|---|---|---|---|---|
| 1 | `normaliserRuptureReelle` | `nexus-conseiller.js:1016` | `stock_date`, groupe récent ou ancien | `sources` seulement | incrément 2 |
| 2 | `normaliserProduit` | `nexus-conseiller.js:746` | période de référence | période précédente (R3 et R2) | incrément 3 |
| 3 | `normaliserCaissePersonne` | `nexus-conseiller.js:922` | `c.date` (texte) | date structurée | incrément 4 |
| 4 | `calculerAlertes` / `base` (dates courtes) | `nexus-dates-courtes-donnees.js:34-73` | `dernier_releve`, `terminee_le` | état partiel par action | incrément 5 |
| 5 | `normaliserRappel` | `nexus-conseiller.js:1071` | `dateEcheance` | rien à lire, entrée unique sans date | incrément 5 (ou exclu, A6) |
| 6 | `chargerCandidatsRuptureReelle` | `nexus-conseiller-donnees.js:215` | décide récent ou ancien (`:228-229`) | transmettre le verdict au normaliseur | incrément 2 |
| 7 | normaliseurs hors Cockpit (§1.1) | voir tableau | voir tableau | voir tableau | hors lot sauf décision A4 |

**Où calculer `sources` :** dans le **normaliseur** quand toutes ses entrées y sont déjà (rupture, produits, caisse, rappels), et dans `calculerAlertes` pour les dates courtes.

Le verdict de fraîcheur de la rupture est décidé dans le chargeur (`nexus-conseiller-donnees.js:228`). Il arrive déjà au normaliseur par son argument `recent` (`nexus-conseiller.js:1016`). La signature reste donc inchangée.

Pour la période précédente de R3 et R2, il faut recopier `paire.precedente` sur le candidat dans `calculerCandidatsProduits` (`:404`, `:424`). C'est la seule modification d'un calcul en amont. Elle reste purement additive.

## 3. Épreuve d'identité

**Objet :** prouver qu'à données identiques, avant et après chaque incrément, les sorties sont les mêmes, seul l'ajout du champ `sources` différant. Les points comparés sont :

- les mêmes candidats (`candidate_id`) ;
- les mêmes paliers et groupes (`classerPlan`) ;
- le même ordre (`ordonnerPlans`) ;
- les mêmes montants (`impact_eur`) ;
- les mêmes libellés (`etat`, `decision`, `pourquoi`, `preuve`, `limites`, `urgence`, `nature`, `libelleAction`).

### 3.1 Méthode

1. **Jeux fictifs figés.** Un fichier JSON de jeux d'entrée fictifs, versionné à côté de l'épreuve, suivant le précédent `test_cockpit_1a_charte_20261214.avant.json`. Il contient :
   - des lignes `products` couvrant R4, R3 et R2, avec une paire fraîche et une paire ancienne ;
   - des lignes `v_caisse_ecart_a_traiter` ;
   - des états de stock récents et anciens ;
   - des rappels en retard, à échéance et sans échéance ;
   - une réponse RPC des dates courtes, avec et sans `dernier_releve`, et des tournées lues et non lues.

   Les articles et les personnes sont inventés, du type `ARTICLE-A` ou `EMPLOYE-1`. Les montants sont ronds et fictifs.
2. **Jour fixe.** Le jour de classement est passé en argument (`'2026-12-14'`, comme `test_cockpit_2a_classement_20261214.js`), jamais lu sur l'horloge. Une épreuve datée devient une bombe.
3. **Référence « avant ».** Avant le premier incrément de code, un script **unique** exécute les fonctions pures sur les jeux :
   - les normaliseurs ;
   - `calculerAlertes` ;
   - `NexusClassement.ordonnerPlans(..., jour)`.

   Ce script est chargé par `vm.createContext` et `vm.runInContext`, selon la convention des `test_*.js`. Il sérialise la sortie et la fige dans `test_moteur_dependances_identite_20261215.avant.json`. Ce fichier est produit sur la base `production` **avant** toute modification. Son commit est séparé et précède le premier incrément.
4. **Comparaison.** L'épreuve `test_moteur_dependances_identite_20261215.js` rejoue les mêmes jeux sur le code courant. Elle retire `sources` de chaque candidat par une projection explicite (`const { sources, ...reste } = c`). Elle sérialise avec des clés triées et compare **à l'octet** à la référence. Elle vérifie aussi, positivement, que `sources` est présent et conforme au schéma §1 sur chaque candidat des moteurs livrés. Une épreuve qui ne vérifierait que l'absence de différence passerait aussi sur un code qui n'ajoute rien.
5. **Mutant de contrôle.** L'épreuve doit rougir quand on modifie un libellé, un `impact_eur` ou l'ordre. Ce contrôle se fait une fois, à la main, pendant la revue, et sa trace est notée dans la PR. Il prouve que la comparaison n'est pas infalsifiable.

### 3.2 Placement et voisins

- L'épreuve est placée à la racine, avec les autres `test_*.js`, et lancée par `node run-tests.js`.
- **Ne pas figer l'état d'un voisin.**
  - La référence ne porte que les sorties des fonctions pures sur les jeux fictifs. Elle ne contient ni HTML du Cockpit, ni état de page, ni lecture de base.
  - Les modules chargés sont ceux du dépôt, mais les entrées sont fictives. Un changement légitime de règle dans un autre lot rougira l'épreuve. C'est voulu : c'est le signal. La règle de mise à jour est écrite en tête du fichier : on régénère la référence **seulement** dans le commit qui change la règle, en le nommant, jamais dans un commit de ce lot.
  - Les épreuves existantes (`test_cockpit_2a`, `2bis`, `2c`, `2d`, `test_ordre_priorites_a4_3.js`, `test_conseiller_*`) ne sont pas modifiées. Elles doivent rester vertes sans retouche. Une retouche serait un indice de régression.
- **Égalité profonde ailleurs.** Un sondage n'a trouvé aucune épreuve qui compare un candidat normalisé entier par `deepStrictEqual`. Les égalités profondes portent sur des sous-résultats. Ce sondage n'est pas exhaustif : l'incrément 1 doit faire un relevé complet (§6, non vérifié).

## 4. Consommation par le Cockpit (décrite, non codée)

- Le Cockpit lit `plan.sources` sur le plan qu'il affiche. Il ne recopie rien et ne construit aucune table ni carte de dépendances parallèle.
- **Affichage contextuel seulement.** Une mention apparaît sous l'action uniquement si une dépendance **affecte l'interprétation de cette action**. Il y a trois cas :
  1. une dépendance complémentaire `non_lue`, par exemple les tournées des dates courtes ;
  2. `fraicheur: 'ancienne'` sur une dépendance déterminante dont le verdict ne s'exprime pas déjà dans l'action ;
  3. `fraicheur: 'inconnue'`.

  Sinon, rien ne s'affiche. La rupture ANCIENNE, par exemple, dit déjà « À compter » et n'a pas besoin d'une seconde mention.
- Le texte de la mention vient du vocabulaire existant (`nexus-vocabulaire.js`). Il ne contient ni montant ni nom.
- Le bandeau global `SOURCES_NON_LUES` reste tel quel. Il couvre les sources dont l'échec supprime des actions. `sources` couvre les dépendances des actions qui existent. Les deux ne se recouvrent pas.
- **Journal.** `enregistrerJournalDecision` construit un `row` explicite (`NEXUS-Cockpit-v2.html:1000`), donc `sources` n'est pas persisté. La persistance éventuelle est une autre décision, hors lot.
- **Autres pages.** Brief, App, Produits, FDJ-Analyse, Capital, Centre-Intelligence et Missions consomment les mêmes normaliseurs. Le champ leur arrive aussi, sans effet d'affichage tant qu'elles ne le lisent pas.

## 5. Incréments de réalisation (un PR chacun) et risques

| # | contenu | fichiers | preuve |
|---|---|---|---|
| 0 | Jeux fictifs, script de référence, `*.avant.json` figé sur `production`, épreuve d'identité (sans exigence de `sources`) | `test_moteur_dependances_identite_20261215.js`, `.avant.json` | épreuve verte sur la base. Le mutant la rougit |
| 1 | Relevé exhaustif des égalités profondes sur des candidats normalisés et des consommateurs qui itèrent sur les clés d'un candidat. Document seul | doc | liste nominative |
| 2 | `sources` sur la rupture réelle | `nexus-conseiller.js:1016-1041` | identité hors `sources` ; schéma conforme ; `test_cockpit_2c` vert sans retouche |
| 3 | `sources` sur les produits, avec la période précédente recopiée pour R3 et R2 | `nexus-conseiller.js:366/404/424`, `:746-793` | identité ; `test_conseiller_*`, `test_cockpit_2a` verts |
| 4 | `sources` sur la caisse | `nexus-conseiller.js:922-968` | identité ; aucune date reconstruite depuis le texte |
| 5 | `sources` sur les dates courtes (et les rappels selon A6) | `nexus-dates-courtes-donnees.js:34-73`, `nexus-conseiller.js:1071` | identité ; `test_cockpit_2d` vert |
| 6 | Affichage contextuel dans le Cockpit (§4) | `NEXUS-Cockpit-v2.html` | recette sur le rail ; aucune mention quand rien n'affecte l'action |

Risques :

- **Fuite vers d'autres pages.** Un consommateur qui fait `Object.keys(candidat)` ou une sérialisation entière (export, comparaison) changerait de comportement. L'incrément 1 sert à lever ce doute avant tout code.
- **Fraîcheur qui décide.** Le risque est de calculer une `fraicheur` avec une seconde implémentation qui divergerait de celle qui classe. La parade est la règle 3 du §1 : reprendre le verdict existant, sinon `null`.
- **Date reconstruite.** Pour la caisse et les dates courtes, la date existe déjà en texte. On doit recopier la valeur brute lue, jamais analyser le texte.
- **Référence figée trop tard.** Si `.avant.json` est produit après un incrément, l'épreuve compare le code à lui-même. C'est pourquoi l'incrément 0 précède tout.
- **Performance.** L'ajout porte sur quelques dizaines d'objets par chargement. L'impact attendu est négligeable, mais il n'est pas mesuré.
- **Dépôt public.** Les jeux de test restent fictifs, sans aucun montant ni nom réel.

## 6. Points à arbitrer

- **A1 : référentiel de fraîcheur par action.**
  - R4 n'a aucun verdict aujourd'hui. Faut-il le laisser à `null` ou lui appliquer les 21 jours de `FRAICHEUR_MAX_JOURS` ? Ce serait une règle nouvelle, donc hors lot.
  - Pour la caisse, faut-il `null` ou un délai ?
  - Pour les dates courtes, faut-il `null` ou appliquer `SEUIL_RELEVE_JOURS` (7) à `dernier_releve` ?

  Ma proposition est `null` partout où aucune fonction ne décide déjà.
- **A2 : `date_lecture`.** Aucun chargeur ne la capture. Faut-il garder le champ, nul partout et nommé, ou le retirer du schéma tant qu'un incrément n'instrumente pas les chargeurs ?
- **A3 : signaux de risque.** Ils ne sont pas normalisés. Faut-il une entrée `sources` produite par le module de risques (`qualifierSignalPourLecture` ou équivalent), ou les laisser hors lot ? Le Cockpit ne doit en aucun cas la dériver lui-même. Il faut aussi décider lequel des deux référentiels concurrents (30 jours ou délais par domaine) s'applique.
- **A4 : périmètre.** Les seuls moteurs des plans du Cockpit, ou aussi marge, scanner, tempo, advisor, FDJ, coach et commande carburant ?
- **A5 : rupture.** Faut-il exposer aussi la date du relevé le plus ancien du groupe ?
- **A6 : rappels.** Faut-il une entrée sans date, ou aucune entrée (saisie manuelle, pas une donnée lue) ?
- **A7 : emplacement du calcul pour les dates courtes.** Dans `calculerAlertes`, ce qui est proposé, ou dans un normaliseur dédié de `nexus-conseiller.js`, qui n'existe pas aujourd'hui ?

### Non vérifié

- L'exhaustivité du relevé des égalités profondes sur les candidats normalisés : seul un sondage a été fait.
- Les dates que portent réellement les sources des normaliseurs hors Cockpit (scanner, tempo, FDJ, coach, carburant) : seuls les normaliseurs ont été lus, pas leurs chargeurs.
- Le contenu réel des `preuve` jsonb des signaux par domaine : seule `periode_fin` pour la marge a été vue dans le code.
- Toute donnée de base : aucune lecture de Test ni de Production n'a été faite pour cette fiche.
