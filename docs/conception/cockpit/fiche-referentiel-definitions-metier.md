# Fiche d'architecture : référentiel commun de définitions métier (futur lot R5)

Document seul. Aucun code, aucune migration, aucune lecture de Production, aucun outil Supabase. Valeurs fictives, dépôt public. Établie le 15/12/2026 par CC à la demande de Guardian (request-57), sur la tête de `production` `f74af0c6`, **finalisée le 15/12/2026 avec les arbitrages du gérant** (commentaire 7752500397). Cadrage du gérant : commentaires 7752077591 (cadrage R5), 7752117029 (dix définitions validées, forme du référentiel), 7752119832 (trois textes complémentaires) et 7752500397 (textes corrigés et réponses aux huit questions). Publication des fiches de conception : canal #409 (il remplace #160, décision du gérant) ; la continuité des références Handoff est assurée par les identifiants de commentaires cités ici. Les numéros de ligne cités valent **à la date de rédaction** et sur cette tête : ils servent à retrouver le code, jamais de garde (voir 4).

Skill `nexus-design-experience` consulté pour les seuls jetons des futures bulles (section 9). Rien de visuel n'est conçu ici.

## 0. Ce que la fiche décide, en une page

- **Emplacement** : un fichier servi, `nexus-definitions.js`, module de données pur au même patron que les autres (IIFE, objet global `NexusDefinitions`, export `module.exports` pour les épreuves Node). Il ne charge aucun moteur. Chaque page qui l'utilise l'inclut avec son estampille `?v=`.
- **Format** : une entrée par identifiant stable, figée (`Object.freeze`), avec identifiant, domaine, libellé visible, définition courte validée mot pour mot, précisions contextuelles éventuelles, référence au moteur (fichier **et** fonction, plus une ligne datée à titre indicatif).
- **API minimale** : `definition(id, contexte)`. Un identifiant inconnu rend `null`, jamais un texte de repli.
- **Version** : une version du référentiel et une révision par entrée. La dérive est détectée par une **épreuve de proximité** qui exécute, sur le vrai moteur, un fait garant par entrée, puis prouve par un mutant que l'épreuve rougirait si le moteur changeait de sens.
- **Aucun seuil numérique dans les textes** : éprouvé par une expression régulière sur chaque texte, avec son mutant (section 8).
- **Ce que la lecture du code a révélé, et ce que le gérant a tranché** : trois définitions ne correspondaient pas au moteur (`manques_cumules`, `critique` et `anomalie_verify`, et la précision caisse de `occurrence`). Le gérant les a corrigées (7752500397) ; la fiche reprend les textes corrigés mot pour mot. Les écarts sont devenus des **décisions** (section 6.1 et section 11). Il reste peu de points ouverts, listés en section 11.2.
- **Garde contre l'oubli** : toute modification future d'une règle métier citée par une entrée impose de vérifier la définition correspondante (section 4.5).

## 1. Les contraintes qui s'imposent

- Les pages sont servies **brutes** par GitHub Pages, sans étape de construction. Un script chargé par une page doit être un fichier réel, présent dans le dépôt, appelé par une balise `<script src="…?v=…">` dont l'estampille change à chaque modification (sinon le navigateur sert l'ancienne version). Ce qui n'est pas un fichier servi n'existe pas pour les pages.
- Cockpit charge déjà `nexus-risques-moteur.js`, `nexus-verify-moteur.js` et `nexus-ecarts-moteur.js` (`NEXUS-Cockpit-v2.html:678-682`). Brief charge `nexus-ecarts-moteur.js` et `nexus-risques-moteur.js` (deux balises). **Tempo ne charge pas `nexus-risques-moteur.js`** (`NEXUS-Tempo-v2.html:246-247` : `nexus-vocabulaire.js` et `nexus-ecarts-moteur.js` seulement). Le référentiel ne peut donc pas vivre dans un moteur ni en dépendre : il doit rester utilisable par une page qui ne charge aucun des moteurs cités.
- Règle du gérant : une bulle explique une règle existante et n'en crée aucune. Le référentiel **décrit** les moteurs, il ne décide rien, il ne calcule rien.

## 2. Emplacement

| Option | Pour | Contre | Verdict |
|---|---|---|---|
| A. Fichier JS dédié `nexus-definitions.js` | Un fichier servi, estampillé, sans requête ni état de chargement. Même patron que les moteurs. Testable en Node sans navigateur. Aucune dépendance. | Une balise de plus par page. | **Retenue** |
| B. Fichier JSON servi, lu par `fetch` | Données pures. | Une requête asynchrone et un état « non chargé » à gérer par page, un échec réseau à afficher. Pas de contrôle d'estampille natif. | Écartée |
| C. Entrées ajoutées à `nexus-vocabulaire.js` | Déjà chargé par Cockpit et Tempo. | 1 269 lignes dont la fonction est de choisir des phrases du Conseiller selon un niveau (« ne calcule RIEN », `nexus-vocabulaire.js:1-25`) : on y mélangerait un lexique de phrases variables et un référentiel de définitions figées et validées. Brief ne le charge pas. | Écartée |
| D. Dans chaque moteur | Proche de la règle. | Duplique la forme dans cinq fichiers ; Tempo ne charge pas le moteur des risques. Contraire à « sans duplication entre les pages ». | Écartée |

Le fichier ne contient que des données et une fonction de lecture. Il n'importe, ne lit et ne teste aucun moteur : le lien avec le moteur est une **référence nommée**, vérifiée par l'épreuve (section 4), pas un appel.

Chaque page qui l'utilise l'inclut avec `?v=`. L'estampille est posée par la discipline habituelle du dépôt, et le fichier entre dans la garde de présence des scripts de chaque page concernée (comme `nexus-vocabulaire.js`).

## 3. Format d'une entrée

Chaque entrée est un objet figé :

| Champ | Contenu | Règle |
|---|---|---|
| `id` | Identifiant stable en minuscules (`risque_avere`, `manques_cumules`…). | Jamais renommé : une bulle ou un test qui le cite casserait. Un identifiant retiré reste en table avec `retire: true`. |
| `domaine` | `Risques`, `Caisse (Verify)`, `Caisse`, `Stock`, `Transverse`. | Libellé de rangement, pas une clé de moteur. |
| `libelle` | Libellé visible validé (« Risque avéré »). | Deux entrées peuvent avoir le même libellé (« Anomalie ») : l'identifiant les distingue. |
| `definition` | Définition courte, mot pour mot du texte validé. | Aucun seuil numérique (section 8). |
| `precisions` | Optionnel : `{ <domaine de l'occurrence>: texte }`. | Seule `occurrence` en porte aujourd'hui (section 7). |
| `moteur` | Liste de `{ fichier, fonction, ligne, role }`. | `fichier` et `fonction` sont contrôlés par l'épreuve ; `ligne` est datée (`ligneAu: '2026-12-15'`) et **n'est pas contrôlée**. |
| `revision` | Entier, 1 à la création. | Augmente à chaque modification du texte, avec le numéro du commentaire du gérant qui la valide. |
| `valideePar` | Référence du commentaire de validation (`409#7752117029`). | Un texte ne change pas sans nouvelle référence. |
| `fait` | Nom du **fait garant** exécuté par l'épreuve de proximité (section 4). | Un fait par entrée au moins. |

**Identifiants contextuels réservés.** Le gérant réserve des identifiants pour la rupture du réassort et celle du carburant, **sans définition pour l'instant** (7752500397). Je propose `rupture_observee_reappro` et `rupture_observee_carburant` : ces noms sont une proposition, à confirmer. Une entrée réservée porte `reserve: true`, aucun texte, et `definition(id)` rend `null` tant qu'elle n'est pas validée ; l'épreuve vérifie qu'elle n'a pas de texte.

Le module expose aussi `VERSION` (par exemple `20261215-1`), incrémentée à chaque modification de n'importe quelle entrée.

Exemple de forme avec des valeurs fictives (la vraie table reprend les textes validés, section 10) :

```js
Object.freeze({
  id: 'exemple_regle',
  domaine: 'Domaine fictif',
  libelle: 'Libellé fictif',
  definition: 'Texte fictif, sans nombre.',
  precisions: { domaine_a: 'Texte fictif propre au domaine A.' },
  moteur: [{ fichier: 'nexus-exemple-moteur.js', fonction: 'qualifierExemple', ligne: 123, ligneAu: '2026-12-15', role: 'règle appliquée' }],
  revision: 1, valideePar: '409#0000000000', fait: 'exemple_fait'
})
```

## 4. Version et détection de dérive : l'épreuve de proximité avec mutant

**Le problème.** Une définition peut cesser d'être vraie sans que son texte change : le moteur change, le texte reste. Comme le texte ne contient aucun seuil, un changement de valeur ne le rend pas faux ; c'est un changement de **sens** qui le rend faux (par exemple, le moteur se met à compenser les excédents, et « sans déduction des excédents » devient faux).

**Pourquoi pas le numéro de ligne.** Les lignes bougent à chaque lot. Un contrôle sur la ligne rougirait sans raison (faux positif) ou serait réglé à la main sans regarder le code. La ligne reste dans la fiche et dans l'entrée comme repère de lecture, datée, **jamais comme garde**.

**Les quatre contrôles**, dans un test de la suite (`test_referentiel_definitions_<date>.js`) :

1. **Présence** : le fichier cité existe ; la fonction citée y est définie (recherche du nom en tête de déclaration, hors commentaires). Rouge si le moteur renomme ou déplace la fonction sans mettre le référentiel à jour.
2. **Fait garant exécuté** : pour chaque entrée, le test charge le **vrai** moteur et exécute un fait qu'affirme la définition, sur des données fictives. Exemples (valeurs fictives) :
   - `manques_cumules` : `cumulEcartsCaisseMois` sur une ligne de −10 et une de +30 rend un cumul de manques de 10, les excédents n'y sont pas retranchés.
   - `anomalie_verify` et `critique` : `classifierEcart` range un écart juste au-dessus de la borne « À surveiller » en « anomalie » et un écart juste au-dessus de la borne suivante en « critique » (les bornes sont lues dans le moteur, jamais recopiées dans le test : le test les obtient en sondant la fonction par dichotomie).
   - `risque_avere` : `classifierNiveau` rend `risque_avere` pour un impact mesuré matériel isolé, et pour un impact modeste répété au-delà de la récurrence de l'avéré, sans lire les constantes en dur.
   - `attribution_non_confirmee` : `resoudreEmployeCaisseVerify` rend `employeeId: null` pour zéro et pour deux personnes, un identifiant pour une.
3. **Mutant** : pour chaque fait garant, le test fabrique **en mémoire** une copie du moteur avec une modification qui change le sens (compensation des excédents, borne retirée, condition « une seule personne » supprimée), exécute le même fait, et exige qu'il soit **rouge**. Un fait qui reste vert sur le mutant ne garde rien et est refusé. La copie n'est jamais écrite sur disque.
4. **Épinglage des textes** : le test porte l'empreinte (SHA-256) de chaque texte validé et de chaque précision. Modifier un texte sans modifier l'empreinte, donc sans avoir changé `revision` et `valideePar` dans le même commit, rougit. Cela empêche toute réécriture silencieuse d'un texte validé par le gérant.

**Versionner.** `VERSION` du fichier et `revision` d'entrée. Toute modification de texte exige les trois : nouvelle `revision`, nouvelle `valideePar`, nouvelle empreinte dans le test. Toute modification d'un moteur citée dans une entrée qui rougit un fait garant impose de **relire la définition**, pas seulement de réparer l'épreuve.

**4.5 Liste de contrôle de modification de règle (décision 8 du gérant).** Toute modification d'une règle métier citée par une entrée du référentiel entraîne la vérification de la définition correspondante. Cela s'applique à toute PR qui touche un fichier ou une fonction cités dans une entrée :
1. Chercher dans le référentiel les entrées dont `moteur` cite ce fichier ou cette fonction.
2. Relire la définition et ses précisions contre le nouveau comportement. Si le sens a changé, la définition ne se corrige pas dans la PR du moteur : elle revient au gérant, qui valide un nouveau texte (nouvelle `revision` et `valideePar`).
3. Si le sens n'a pas changé, le dire dans la PR en une ligne (« définition de `<id>` relue, inchangée »).
4. L'épreuve de proximité rougit automatiquement tant qu'un fait garant n'est pas satisfait : elle impose le point 2 aux changements de sens déjà identifiés. La liste de contrôle couvre ce que l'épreuve ne voit pas, et se pose comme case à cocher du modèle de PR du dépôt, au lot R5-0.

**Limite assumée.** L'épreuve garde les faits choisis, pas toute la sémantique du moteur. Elle ne remplace pas la relecture de la définition par le gérant ; elle garantit qu'un changement de sens sur un fait déjà identifié ne passe pas sans bruit.

## 5. API minimale et réutilisation

`NexusDefinitions.definition(id, contexte)` :

- `id` : un identifiant du référentiel. Une entrée par identifiant ; il n'y a pas de recherche par libellé.
- `contexte` : optionnel, `{ domaine }`. Il ne sert qu'à choisir une **précision** de l'entrée (section 7). Il ne sert jamais à choisir entre deux entrées de même libellé : les deux « Anomalie » sont `anomalie_risques` (Risques) et `anomalie_verify` (Caisse, Verify). C'est l'appelant qui connaît son contexte et passe le bon identifiant.
- Retour : `{ id, libelle, definition, precision, version, revision }`, où `precision` est le texte propre au domaine demandé ou `null`. Identifiant inconnu : `null`. Texte de la précision absent pour le domaine : la définition générique seule, `precision: null`, sans texte inventé.
- `liste()` rend les entrées (utile aux épreuves et à un futur glossaire). `VERSION` est exposée.

Le module rend du texte brut. L'échappement HTML reste à l'appelant (`NexusBadgeEtat.esc` existe déjà).

**Réutilisation par page** :

| Page | Aujourd'hui | Avec le référentiel |
|---|---|---|
| Cockpit | Textes en dur : « Manques cumulés » (`NEXUS-Cockpit-v2.html:1576`), « Attribution individuelle non confirmée » (`:1858`), libellés de niveau dans le moteur (`nexus-risques-moteur.js:67-72`). | Libellé et définition lus par identifiant. Les libellés restent ceux du code tant que le gérant n'a pas tranché les écarts de la section 6. |
| Brief | Charge les moteurs, pas de lexique commun de définitions. | Même fichier, même API. |
| Tempo | Ne charge pas `nexus-risques-moteur.js`. | Charge seulement `nexus-definitions.js` : c'est la raison du module sans dépendance. |
| Verify | Utilise `STATUT_LABEL` du moteur Verify. | Ne change pas dans ce lot ; ses libellés restent la source, `anomalie_verify` et `critique` les décrivent. |

La migration des textes en dur vers le référentiel est un lot distinct et ne change aucun libellé affiché sans validation (section 12).

## 6. Les dix entrées contre le code : ce que le moteur fait réellement

Légende : **Conforme**, **Décision** (écart ou question tranchée par le gérant le 15/12/2026, 7752500397), **Précision** (le texte est conforme, le moteur fait un peu plus).

| Id | Moteur canonique (fichier, fonction, ligne au 15/12/2026) | Verdict |
|---|---|---|
| `risque_avere` | `nexus-risques-moteur.js`, `classifierNiveau` (l. 171 ; règle A l. 176-189 ; règles qualitatives l. 216-228), `qualifierEcartCaisse` (l. 325-331), `qualifierEcartFdj` (l. 365-375), `qualifierAutonomieCarburant` (l. 586-623) | Précision |
| `anomalie_risques` | `classifierNiveau` (règle D, l. 250-256) ; `LABEL_NIVEAU` (l. 67-72) | Décision (libellé « Anomalie » conservé) |
| `anomalie_verify` | `nexus-verify-moteur.js`, `classifierEcart` (l. 16-21), `STATUT_LABEL` (l. 23) ; application par côté `NEXUS-Verify-v1.html` (l. 3385-3386) | Conforme au texte corrigé |
| `critique` | `nexus-verify-moteur.js`, `classifierEcart` (l. 16-21), `STATUT_LABEL` (l. 23) ; application par côté `NEXUS-Verify-v1.html` (l. 3385-3386) | Conforme au texte corrigé |
| `manques_cumules` | `nexus-ecarts-moteur.js`, `cumulEcartsCaisseMois` (l. 331-342) ; `nexus-risques-donnees.js` (assemblage l. 470-485) ; `nexus-risques-moteur.js`, `decomposerManquesExcedents` (l. 301-322) | Conforme au texte corrigé |
| `rupture_observee` | **Référence conjointe** : `nexus-conseiller-stock-v3.js`, `candidatDepuisEtat` (l. 16-35, règle `R-STOCK-REEL-RUPTURE`) ; `nexus-stock-moteur.js`, `stockPourUsage` (l. 76-81) et filtre « actif » (l. 17) ; **et** `nexus-conseiller-classement.js`, `RUPTURE_FRAICHEUR_JOURS` (l. 17) et `ruptureRecente` (l. 76) | Décision (référence conjointe) |
| `occurrence` | `nexus-risques-moteur.js`, `recurrenceCount` de `classifierNiveau` (l. 174), calculé par domaine (section 7) | Précision |
| `signal_faible` | `classifierNiveau` (règle C, l. 240-247 ; récurrence minimale l. 133) | Précision |
| `exposition` | `classifierNiveau` (règle B, l. 193-199 ; règles qualitatives l. 229-238) | Conforme |
| `attribution_non_confirmee` | `nexus-ecarts-moteur.js`, `resoudreEmployeCaisseVerify` (l. 294-301) ; vue `v_caisse_ecart_a_traiter` (`supabase/migrations/20260731174437_remote_schema.sql`, l. 28-38) | Précision |

### 6.1 Écarts constatés, devenus décisions

**D-1. `manques_cumules`.** Le texte validé initialement disait « non justifiés », que le moteur n'applique pas : `cumulEcartsCaisseMois` (`nexus-ecarts-moteur.js:331-342`) additionne tous les manques (écart final négatif, à défaut l'initial) par côté, hors FDJ, sans regarder aucune justification. L'origine était un commentaire de `nexus-risques-moteur.js` (nom du champ `manquesNonJustifiesEur`) que le calcul n'applique pas. **Décision du gérant** : « non justifiés » est retiré, aucune condition de justification. Texte repris en section 10. Deux notes pour la suite, sans demande de décision : (a) le champ de preuve garde son nom `manquesNonJustifiesEur` : le référentiel n'y touche pas, et le moteur non plus (aucun code dans ce lot) ; (b) le repli `agregation.ecartCumule` (`nexus-risques-moteur.js:321`, somme de |piste| + |boutique|, excédents compris) contredirait « sans déduction des excédents » ; il est théorique aujourd'hui (`agregerAudits` rend toujours la liste d'audits) et le fait garant le surveillera. Pour la FDJ le montant en jeu est le solde après compensation : c'est le lot FDJ séparé.

**D-2. `rupture_observee`.** La règle du moteur de stock (`candidatDepuisEtat`) n'a aucun critère de fraîcheur ; « récent » est appliqué par le classement du Cockpit (`RUPTURE_FRAICHEUR_JOURS`, `nexus-conseiller-classement.js:17`) ; le moteur de lecture ne fait que rapporter l'indicateur `transfertsInternesIntegres` (`nexus-stock-moteur.js:79-81`). **Décision du gérant** : la définition validée est conservée, et l'entrée porte une **référence conjointe** au moteur Stock et à la règle de classement du Cockpit (tableau ci-dessus). Pour le réassort (`nexus-reappro-stock-v1.js:121`, fraîcheur de 72 h, rotation exigée, même libellé « RUPTURE OBSERVÉE » à `:162`) et le carburant (`nexus-risques-moteur.js:619-623`, force « risque avéré ») : identifiants contextuels **réservés, sans définition** (section 3). Tant qu'ils n'ont pas de texte, une bulle ne peut pas les afficher, ce qui empêche qu'un même libellé promette la mauvaise règle.

**D-3. `anomalie_risques`.** Le libellé du moteur est « Anomalie à expliquer » (`nexus-risques-moteur.js:67-72`) et le niveau sert aussi à dire « pas assez de données » (`:413`, `:421`, `:590`). **Décision du gérant** : libellé « Anomalie » conservé, pas d'entrée propre à l'absence de mesure, la définition validée la couvre. La fiche note que le libellé affiché par le moteur (« Anomalie à expliquer ») diffère encore du libellé du référentiel : ce sera à traiter lors d'une migration de textes (lot ultérieur, avec validation), pas dans le moteur ici.

**D-4. `critique` et `anomalie_verify`.** Le classement est appliqué par côté du quart (`NEXUS-Verify-v1.html:3385-3386`), alors que la mesure d'un quart est la somme des deux valeurs absolues (`ecartMesureQuart`, `nexus-ecarts-moteur.js:323`). **Décision du gérant** : « écart de caisse » désigne l'écart d'un côté du quart (piste ou boutique). Les textes corrigés disent exactement cela (section 10) et correspondent au code.

**D-5. Occurrence caisse.** Le moteur compte les audits de statut `anomalie` ou `critique` (`nexus-risques-moteur.js:326`) : « À surveiller » n'est pas une occurrence. **Décision du gérant** : précision caisse reformulée en « Un audit classé Anomalie ou Critique dans la période analysée. », qui correspond au code.

**D-6. Occurrence carburant.** Le jour courant compte toujours pour 1 (`recurrence = 1 + …`, `nexus-risques-moteur.js:609`). **Décision du gérant** : la précision le dit explicitement et le moteur n'est pas touché.

### 6.2 Précisions restantes (conformes, le moteur fait un peu plus que le texte)

**P1. `risque_avere`.** Conforme. Le moteur ajoute : « répété » suppose un impact déjà mesuré (règle A, `:176-189`) ; un événement unique au-delà d'un seuil de gravité suffit pour la caisse et la FDJ (`:331-337`, `:374`) ; la rupture observée de carburant le force (`:623`). Pour le carburant, une situation « grave » non observée est plafonnée à « exposition » (`:620-622`) : « ou par une situation grave » est exact pour la caisse, la FDJ et la marge, pas pour une rupture seulement prévue.

**P2. `signal_faible`.** Le classeur ne vérifie pas le sens : il reçoit un nombre d'occurrences déjà calculé par domaine (`recurrenceCount`, l. 174) et applique la récurrence minimale (l. 133). Le « même sens » est garanti par la façon dont chaque domaine compte.

**P3. `attribution_non_confirmee`.** Le moteur ne confirme l'attribution que si **exactement une** personne est affectée à la caisse (zéro et plusieurs donnent « non confirmée »). Pour le plan affiché par Cockpit, la vue SQL ne regarde que la caisse **dominante** (`remote_schema.sql:28-38`). « Les informations du quart » est donc un peu large.

**Textes en dur actuels équivalents (pour mémoire, non modifiés).** « Attribution individuelle non confirmée » : `NEXUS-Cockpit-v2.html:1858` ; « Manques cumulés » : `NEXUS-Cockpit-v2.html:1576` ; formulations propres à Verify et au Conseiller : `nexus-vocabulaire.js:1246`, `nexus-conseiller.js:978`. Ces copies sont ce que le référentiel doit remplacer, dans un lot ultérieur.

## 7. Précisions par domaine de l'occurrence

L'entrée `occurrence` porte le texte générique validé et **quatre précisions** (section 10). Ce que le moteur compte réellement, par domaine :

| Domaine | Précision (texte validé, 7752500397) | Ce que le moteur compte (fichier, ligne au 15/12) | Verdict |
|---|---|---|---|
| Caisse | « Un audit classé Anomalie ou Critique dans la période analysée. » | Les audits de statut `anomalie` ou `critique` (`nexus-risques-moteur.js:326`). « À surveiller » n'est pas compté. | Conforme |
| FDJ | « un audit non conforme » (inchangée) | `qualifierEcartFdj` reprend `base.recurrenceCount` (`:371`) : les audits FDJ de statut anomalie ou critique de l'agrégat FDJ (`nexus-risques-donnees.js`, `chargerAgregationCaisseFdjTousQuarts`, non relue en détail). | Conforme pour le comptage, à confirmer sur l'agrégat. Voir 11.2 |
| Marge | « une période où la marge est sous sa moyenne habituelle » (inchangée) | Les périodes historiques sous la moyenne de la fenêtre historique, plus la période courante si elle est en recul (`:428-434`). | Conforme dans l'esprit ; la référence est la moyenne de la fenêtre |
| Carburant | « Un jour sous le seuil de vigilance. Le moteur compte également le jour en cours comme une occurrence. » | `1 +` le nombre de jours récents sous la vigilance (`:609`) : le jour courant compte toujours. L'autonomie des jours passés est recalculée avec la consommation récente appliquée rétroactivement (approximation documentée dans le moteur). | Conforme au texte corrigé ; moteur non touché |
| Inventaire, Équipe, Stock | **Aucune précision** (décision 6 du gérant) | Inventaire : `nbAlertesRecentes` (`:672`). Équipe, Stock : pas de classement par `classifierNiveau` (délai nul, `DELAIS_SANS_MESURE_JOURS`, l. 740). | Décision : aucune précision tant que ces domaines n'affichent pas d'occurrences dans le Cockpit |

Pour un domaine sans précision, `definition('occurrence', { domaine })` rend le texte générique et `precision: null`. Aucun texte n'est inventé. **Condition de réouverture** : dès qu'un de ces domaines affiche une occurrence dans le Cockpit, une précision doit être validée avant l'affichage ; l'épreuve de proximité (section 4) listera les domaines qui affichent une occurrence et exigera une précision pour chacun.

## 8. Règle « aucun seuil numérique écrit en dur dans les textes » : comment l'éprouver

Le test applique à **chaque** `definition`, `precision` et libellé une expression régulière qui refuse un chiffre, le symbole euro, le symbole pourcentage et un nombre écrit en lettres :

```js
/\d|€|%|(?<![\p{L}])(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante|soixante|cent|mille)(?![\p{L}])/iu
```

- Les formes « un » et « une » sont volontairement admises (« une observation », « une seule personne ») : ce sont des articles.
- Le drapeau `u` et les bornes `\p{L}` sont nécessaires : sans eux, « récent » contient « cent » (le `\b` de JavaScript ne reconnaît pas « é » comme lettre) et le texte validé de `rupture_observee` serait refusé à tort. Je l'ai vérifié sur les dix définitions et les précisions validées : la forme ci-dessus n'en refuse aucun.
- **Mutant de l'épreuve** : le test injecte dans une copie en mémoire un texte contenant « plus de 20 % », « cinq jours » et « 500 € », et exige que les trois soient refusés. Une expression régulière qui ne rougit pas sur ces mutants est refusée.
- **Second filet** : le test lit les constantes numériques exportées par les moteurs cités (par exemple les seuils de matérialité de `nexus-risques-moteur.js`, les seuils d'autonomie de `nexus-carburant-moteur.js`) et vérifie qu'aucune de leurs valeurs n'apparaît comme nombre dans un texte du référentiel.

## 9. Interaction avec les bulles (non conçue ici)

Une bulle **lit** une entrée par identifiant et affiche sa définition (une à deux phrases, texte validé). Elle ne contient aucune règle propre, n'accepte aucun texte libre, et ne s'affiche que pour un identifiant présent dans le référentiel. Une épreuve ultérieure, au lot des bulles, exigera que chaque identifiant cité par une bulle existe dans le référentiel et que le texte affiché soit celui de `definition(id, contexte)`.

Contraintes de présentation rappelées par le gérant (7752077591) et par le skill de conception, **sans rien concevoir** : icône d'information discrète sans fond décoratif, jetons Jour et Nuit (`--t-*`, aucune couleur en dur), cible tactile d'au moins 44 px sans agrandir l'icône, ouverture sans déplacer les cartes ni déborder de l'écran, `prefers-reduced-motion` respecté, aucune animation sur les urgences ni sur leur compteur. La maquette, la fiche de conception de la page et la recette visuelle reviennent à Guardian.

## 10. Les dix entrées, textes validés mot pour mot

Sources : commentaires 7752117029 et 7752119832 pour les textes inchangés ; **7752500397 pour les trois textes corrigés** (`manques_cumules`, `critique`, `anomalie_verify`) et les deux précisions corrigées (caisse, carburant). Ces textes sont repris sans modification ; je n'ai rien réécrit. Les identifiants sont ceux du gérant.

| Identifiant | Domaine | Libellé | Définition | Source |
|---|---|---|---|---|
| `risque_avere` | Risques | Risque avéré | Risque établi par un impact constaté, soit important, soit répété, ou par une situation grave. | 7752117029 |
| `anomalie_risques` | Risques | Anomalie | Fait inhabituel observé, pour lequel les éléments disponibles ne suffisent pas encore à établir un risque. | 7752117029 |
| `anomalie_verify` | Caisse (Verify) | Anomalie | Écart d'un côté du quart (piste ou boutique), classé à un niveau de gravité intermédiaire entre « À surveiller » et « Critique ». | 7752500397 (corrigé) |
| `critique` | Caisse (Verify) | Critique | Écart d'un côté du quart (piste ou boutique), manque ou excédent, classé au niveau de gravité le plus élevé. | 7752500397 (corrigé) |
| `manques_cumules` | Caisse | Manques cumulés | Total des manques de caisse retenus sur la période, sans déduction des excédents. | 7752500397 (corrigé) |
| `rupture_observee` | Stock | Rupture observée | Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis. | 7752117029 |
| `occurrence` | Transverse | Occurrence | Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine. | 7752117029 |
| `signal_faible` | Risques | Signal faible | Plusieurs observations vont dans le même sens, mais ne suffisent pas encore à établir un risque avéré. | 7752119832 |
| `exposition` | Risques | Exposition | Situation susceptible de provoquer une perte ou une difficulté si elle persiste. | 7752119832 |
| `attribution_non_confirmee` | Caisse | Attribution individuelle non confirmée | Les informations du quart ne permettent pas d'identifier une seule personne avec certitude. | 7752119832 |

Entrées **réservées sans définition** (section 3) : `rupture_observee_reappro`, `rupture_observee_carburant` (noms proposés).

Précisions de l'entrée `occurrence` :

| Domaine | Précision | Source |
|---|---|---|
| Caisse | Un audit classé Anomalie ou Critique dans la période analysée. | 7752500397 (corrigée) |
| FDJ | un audit non conforme | 7752117029 (inchangée) |
| Marge | une période où la marge est sous sa moyenne habituelle | 7752117029 (inchangée) |
| Carburant | Un jour sous le seuil de vigilance. Le moteur compte également le jour en cours comme une occurrence. | 7752500397 (corrigée) |

Aucun texte ci-dessus ne contient de nombre, de symbole monétaire ni de pourcentage (section 8).

## 11. Arbitrages du gérant (15/12/2026, 7752500397) et points restés ouverts

### 11.1 Les huit arbitrages

1. `manques_cumules` : « non justifiés » retiré, aucune condition de justification. Texte corrigé en section 10.
2. `rupture_observee` : définition validée conservée, **référence conjointe** au moteur Stock (`nexus-conseiller-stock-v3.js`) et à la règle de classement du Cockpit (`RUPTURE_FRAICHEUR_JOURS`, `nexus-conseiller-classement.js`). Réassort et carburant : identifiants contextuels réservés, sans définition pour l'instant.
3. `anomalie_risques` : libellé « Anomalie » conservé ; pas d'entrée propre à l'absence de mesure, la définition validée la couvre.
4. « À surveiller » n'est pas une occurrence (précision caisse corrigée).
5. Carburant : la précision documente que le jour en cours compte ; moteur non touché.
6. Inventaire, Équipe, Stock : aucune précision d'occurrence tant qu'ils n'affichent pas d'occurrences dans le Cockpit.
7. « Écart de caisse » = écart d'un côté du quart (textes `critique` et `anomalie_verify` corrigés).
8. GO pour la **conception** de `nexus-definitions.js` : transversal, réutilisable, indépendant des interfaces, **aucun calcul ni règle décisionnelle**, organisé par identifiants stables et contextes métier, versionné, chaque entrée porte sa référence canonique. Toute modification future d'une règle métier entraîne la vérification de la définition correspondante (section 4.5). Aucun GO de réalisation de R5 ni de mise en Production.

### 11.2 Ce qui reste réellement ouvert

1. **Noms des identifiants réservés.** `rupture_observee_reappro` et `rupture_observee_carburant` sont ma proposition ; le gérant n'en a pas fixé le nom.
2. **Mot « retenus » dans `manques_cumules`.** Le texte dit « retenus sur la période » ; le moteur n'a aucun filtre de rétention (il prend tous les manques). Le mot est conforme au sens « pris en compte par le cumul ». Il peut toutefois être confondu avec le « montant retenu » de Paye, concept distinct. Aucune action demandée ; à garder en tête pour la bulle.
3. **FDJ, précision « un audit non conforme ».** Elle reste inchangée, alors que la précision caisse est devenue « Anomalie ou Critique ». Le moteur compte les mêmes statuts pour la FDJ (`nexus-risques-moteur.js:371`), mais l'agrégat FDJ n'a pas été relu en détail (section 13). Question : aligner le texte FDJ sur celui de la caisse une fois l'agrégat confirmé ?
4. **Libellé affiché par le moteur.** Le moteur affiche encore « Anomalie à expliquer » (D-3) : la migration des textes en dur vers le référentiel (R5-1 et suivants) devra trancher quand ce libellé est remplacé.
5. **Rupture, « récent ».** La référence conjointe documente la borne du Cockpit sans l'écrire dans le texte. Aucune question tant que la borne reste en jours dans le classement ; à relire si elle change (section 4.5).

## 12. Découpage proposé du futur lot R5, pour cadrage (rien n'est lancé)

Aucun GO Production implicite ; Test uniquement. Dans l'ordre :

1. **R5-0 : le fichier et son épreuve.** `nexus-definitions.js` avec les dix entrées, `definition(id, contexte)`, le test de présence, de fait garant, de mutant, d'empreinte et de seuils numériques. Aucune page ne l'utilise encore.
2. **R5-1 : un seul consommateur.** Cockpit lit « Manques cumulés » et « Attribution individuelle non confirmée » par identifiant, en gardant les libellés affichés actuels tant que les écarts de la section 6 ne sont pas tranchés. Aucun texte visible ne change.
3. **R5-2 : Brief et Tempo.** Tempo charge seulement le référentiel.
4. **R5-3 : les bulles**, après la fiche de conception de Guardian.

Ce découpage attend le GO de réalisation du gérant : le GO du 15/12/2026 porte sur la conception et sur la finalisation de cette fiche, pas sur R5. Le canal de publication des fiches est #409.

## 13. Ce que cette fiche n'a pas vérifié

- Le code de la fonction de base `nexus_stock_lire_etat` (intégration des transferts internes) : hors du périmètre d'un document sans lecture de la base.
- La façon dont le statut d'ensemble d'un quart est stocké à partir des deux côtés (D-4 : l'écart d'un côté est tranché, le statut d'ensemble du quart n'est pas relu).
- L'agrégat FDJ `chargerAgregationCaisseFdjTousQuarts` en détail (section 7).
- Aucune exécution des faits garants ni des mutants : ils sont décrits, pas écrits (document seul, confirmé par le gérant).
- Aucune lecture de Production, aucune donnée réelle : les exemples sont fictifs.
