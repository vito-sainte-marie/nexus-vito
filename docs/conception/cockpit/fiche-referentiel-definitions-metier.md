# Fiche d'architecture : référentiel commun de définitions métier (futur lot R5)

Document seul. Aucun code, aucune migration, aucune lecture de Production, aucun outil Supabase. Valeurs fictives, dépôt public. Établie le 15/12/2026 par CC à la demande de Guardian (request-57), sur la tête de `production` `f74af0c6`. Cadrage du gérant : commentaires 7752077591 (cadrage R5), 7752117029 (dix définitions validées, forme du référentiel) et 7752119832 (trois textes complémentaires). Les numéros de ligne cités valent **à la date de rédaction** et sur cette tête : ils servent à retrouver le code, jamais de garde (voir 4).

Skill `nexus-design-experience` consulté pour les seuls jetons des futures bulles (section 9). Rien de visuel n'est conçu ici.

## 0. Ce que la fiche décide, en une page

- **Emplacement** : un fichier servi, `nexus-definitions.js`, module de données pur au même patron que les autres (IIFE, objet global `NexusDefinitions`, export `module.exports` pour les épreuves Node). Il ne charge aucun moteur. Chaque page qui l'utilise l'inclut avec son estampille `?v=`.
- **Format** : une entrée par identifiant stable, figée (`Object.freeze`), avec identifiant, domaine, libellé visible, définition courte validée mot pour mot, précisions contextuelles éventuelles, référence au moteur (fichier **et** fonction, plus une ligne datée à titre indicatif).
- **API minimale** : `definition(id, contexte)`. Un identifiant inconnu rend `null`, jamais un texte de repli.
- **Version** : une version du référentiel et une révision par entrée. La dérive est détectée par une **épreuve de proximité** qui exécute, sur le vrai moteur, un fait garant par entrée, puis prouve par un mutant que l'épreuve rougirait si le moteur changeait de sens.
- **Aucun seuil numérique dans les textes** : éprouvé par une expression régulière sur chaque texte, avec son mutant (section 8).
- **Ce que la lecture du code révèle** : sur les dix définitions validées, trois ne correspondent pas à ce que le moteur fait réellement (`manques_cumules`, `rupture_observee`, `anomalie_risques` par son libellé et son usage), et quatre appellent une précision (section 6). **Je ne corrige aucun texte** : les écarts sont signalés, les questions au gérant sont en section 11.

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

Légende : **Conforme**, **Précision** (conforme mais le texte dit moins que le moteur), **Écart** (le texte validé ne décrit pas ce que le moteur fait). Je ne corrige aucun texte.

| Id | Moteur canonique (fichier, fonction, ligne au 15/12/2026) | Verdict |
|---|---|---|
| `risque_avere` | `nexus-risques-moteur.js`, `classifierNiveau` (l. 171 ; règle A l. 176-189 ; règles qualitatives l. 216-228), `qualifierEcartCaisse` (l. 325-331), `qualifierEcartFdj` (l. 365-375), `qualifierAutonomieCarburant` (l. 586-623) | Précision |
| `anomalie_risques` | `classifierNiveau` (règle D, l. 250-256) ; `LABEL_NIVEAU` (l. 67-72) | **Écart** |
| `anomalie_verify` | `nexus-verify-moteur.js`, `classifierEcart` (l. 16-21), `STATUT_LABEL` (l. 23) | Conforme (point à confirmer) |
| `critique` | `nexus-verify-moteur.js`, `classifierEcart` (l. 16-21), `STATUT_LABEL` (l. 23) | Conforme (point à confirmer) |
| `manques_cumules` | `nexus-ecarts-moteur.js`, `cumulEcartsCaisseMois` (l. 331-342) ; `nexus-risques-donnees.js` (assemblage l. 470-485) ; `nexus-risques-moteur.js`, `decomposerManquesExcedents` (l. 301-322) | **Écart** |
| `rupture_observee` | `nexus-conseiller-stock-v3.js`, `candidatDepuisEtat` (l. 16-35, règle `R-STOCK-REEL-RUPTURE`) ; `nexus-stock-moteur.js`, `stockPourUsage` (l. 76-81), filtre « actif » (l. 17) ; fraîcheur dans `nexus-conseiller-classement.js` (l. 17) | **Écart** |
| `occurrence` | `nexus-risques-moteur.js`, `recurrenceCount` de `classifierNiveau` (l. 174), calculé par domaine (section 7) | Précision |
| `signal_faible` | `classifierNiveau` (règle C, l. 240-247 ; récurrence minimale l. 133) | Précision |
| `exposition` | `classifierNiveau` (règle B, l. 193-199 ; règles qualitatives l. 229-238) | Conforme |
| `attribution_non_confirmee` | `nexus-ecarts-moteur.js`, `resoudreEmployeCaisseVerify` (l. 294-301) ; vue `v_caisse_ecart_a_traiter` (`supabase/migrations/20260731174437_remote_schema.sql`, l. 28-38) | Précision |

### 6.1 Écarts

**E1. `manques_cumules` : « non justifiés » n'est pas ce que le moteur filtre.**
- Texte validé : « Total des manques de caisse non justifiés retenus sur la période, sans déduction des excédents. »
- Moteur : `cumulEcartsCaisseMois` (`nexus-ecarts-moteur.js:331-342`) additionne **tous** les manques (écart final négatif, à défaut l'initial) par côté, piste et boutique. Il ne regarde ni commentaire ni justification ni statut de vérification. La FDJ est exclue. Il n'y a pas non plus de notion de « retenu » (le montant retenu est un concept de Paye, `calculerMontantRetenuLigne`, qui n'intervient pas ici). La preuve du signal porte pourtant un champ nommé `manquesNonJustifiesEur` (`nexus-risques-moteur.js`, `qualifierEcartCaisse`), alimenté par ce cumul sans filtre.
- La notion « non justifié » existe ailleurs sous une autre forme : la vue `v_caisse_ecart_a_traiter` retient les audits à statut anomalie ou critique **sans commentaire** (`remote_schema.sql`, fin de la vue, `commentaire IS NULL OR btrim(commentaire) = ''`). Ce n'est pas le cumul des manques.
- Deux autres constats : (a) si le moteur n'a ni résultat officiel ni liste d'audits, `qualifierEcartCaisse` retombe sur `agregation.ecartCumule` (`:321`, somme de |piste| + |boutique|, donc excédents compris), ce qui contredit « sans déduction des excédents » ; `agregerAudits` renvoie toujours la liste d'audits, le repli est donc théorique aujourd'hui. (b) Pour la FDJ, le montant en jeu est le solde après compensation, pas un cumul de manques ; ce point est celui du petit lot FDJ séparé que le gérant a autorisé (7752117029).

**E2. `rupture_observee` : « récent » et « transferts » ne sont pas dans la règle du moteur de stock, et trois objets portent les mêmes mots.**
- Texte validé : « Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis. »
- Règle du moteur (`candidatDepuisEtat`, `nexus-conseiller-stock-v3.js:16-35`) : le stock de référence est de nature « réel » et sa quantité est inférieure ou égale à zéro. **Aucun critère de fraîcheur dans la règle.** Un comptage ancien reste un stock réel (la confiance « ancienne » est calculée dans la vue SQL, `20260831014759_nexus_stock_etat_v2_semantique_temporelle.sql`, mais ne bloque pas la règle). La notion de « récent » est appliquée **après**, par Cockpit : `RUPTURE_FRAICHEUR_JOURS` (`nexus-conseiller-classement.js:17`) range la rupture en urgence si le comptage est assez récent, en « à recompter » sinon. « Récent » est donc une règle de classement du Cockpit, pas du moteur de stock.
- « Transferts internes enregistrés depuis » : le moteur de lecture ne fait que rapporter un indicateur (`transfertsInternesIntegres`, `nexus-stock-moteur.js:79-81`). L'intégration elle-même est faite par la fonction de base `nexus_stock_lire_etat`, que cette fiche n'a pas relue (code SQL, hors portée du document sans lecture de la base).
- « Produit actif » : conforme (`nexus-stock-moteur.js:17`, filtre `actifsSeulement` par défaut).
- Trois objets partagent « rupture observée » :
  1. le Stock Engine ci-dessus (règle `R-STOCK-REEL-RUPTURE`) ;
  2. le réassort, `nexus-reappro-stock-v1.js:121` (`rupture_reelle`), affichée avec le même libellé « RUPTURE OBSERVÉE » (`:162`) mais avec **une autre fraîcheur** (comptage de moins de 72 h, `:97`) et en exigeant qu'une rotation de ventes existe (`vitesse > 0`, avant la règle de rupture, `:117-121`) ;
  3. le carburant, `ruptureObservee` (`nexus-risques-moteur.js:619-623` ; `nexus-risques-donnees.js:412-417`) : relevé du jour inférieur ou égal à zéro d'un carburant, qui force le niveau « risque avéré ». Ce n'est pas le stock produit.
- Conséquence : l'entrée `rupture_observee` (domaine Stock) décrit l'objet 1. Les objets 2 et 3 ont besoin chacun de leur propre définition ou d'un autre libellé, sinon une bulle « Rupture observée » promettrait la mauvaise règle.

**E3. `anomalie_risques` : le libellé affiché et l'usage du niveau diffèrent du texte validé.**
- Texte validé : « Fait inhabituel observé, pour lequel les éléments disponibles ne suffisent pas encore à établir un risque. » Libellé validé : « Anomalie ».
- Libellé du moteur : `LABEL_NIVEAU.anomalie = 'Anomalie à expliquer'` (`nexus-risques-moteur.js:67-72`), repris dans les phrases construites (`:279`, `:991-992`). Le libellé visible validé (« Anomalie ») n'est pas celui que le moteur produit aujourd'hui.
- Le niveau `anomalie` du moteur sert aussi à dire **qu'il n'y a pas assez de données pour conclure** : marge non calculable (`:413`), aucun historique (`:421`), autonomie carburant non calculable (`:590`), avec confiance « D » et état `donnees_insuffisantes` ou `mesure_absente`. Dans ces cas, aucun « fait inhabituel » n'a été observé : c'est l'absence de mesure. La définition validée ne décrit pas ce cas, qui est pourtant affiché comme une anomalie (le statut associé `non_evalue` s'affiche « Sans mesure récente », `nexus-risques-moteur.js:728`, mais le niveau stocké reste `anomalie`).

**E4. `anomalie_verify` et `critique` : concordance, avec un point à confirmer.**
- Le moteur Verify range un écart absolu en conforme, « À surveiller », « Anomalie », « Critique » par trois bornes (`nexus-verify-moteur.js:16-21`) : « Anomalie » est bien intermédiaire entre « À surveiller » et « Critique », et la comparaison porte sur la valeur absolue (« manque ou excédent »). Les bornes ne sont pas dans les textes, conformément à la règle.
- À confirmer : la page Verify applique le classement **par côté**, piste et boutique séparément (`NEXUS-Verify-v1.html:3385-3386`), alors que la mesure d'un quart pour les cumuls et les comparaisons est la somme des deux valeurs absolues (`ecartMesureQuart`, `nexus-ecarts-moteur.js:323`). Un quart peut donc compter deux côtés « À surveiller » et une somme au-dessus d'une borne. Je n'ai pas relu comment le statut d'ensemble du quart est stocké ; « Écart de caisse classé à un niveau » est exact par côté.

### 6.2 Précisions (le texte dit moins que le moteur, ou plus prudemment)

**P1. `risque_avere`.** Le texte est conforme. Le moteur y ajoute : « répété » veut dire un nombre d'occurrences élevé **avec un impact déjà mesuré** (règle A, `:176-189`) ; un événement unique au-delà d'un seuil de gravité suffit pour la caisse et la FDJ (`:331-337`, `:374`) ; la rupture observée de carburant le force (`:623`). En revanche, pour le carburant, une situation « grave » **non observée** est plafonnée à « exposition » (`:620-622`) : « ou par une situation grave » est exact pour la caisse, la FDJ et la marge, pas pour une rupture seulement prévue.

**P2. `occurrence`.** Voir section 7 : trois des quatre précisions validées demandent une nuance.

**P3. `signal_faible`.** « Plusieurs observations vont dans le même sens » : le classeur ne vérifie pas le sens, il reçoit un nombre d'occurrences déjà calculé par domaine (`recurrenceCount`, l. 174) et applique la récurrence minimale (l. 133). Le « même sens » est donc garanti par la façon dont chaque domaine compte (marge sous sa moyenne, carburant sous la vigilance, caisse non conforme), pas par le classeur.

**P4. `attribution_non_confirmee`.** Le moteur (`resoudreEmployeCaisseVerify`) ne confirme l'attribution que si **exactement une** personne est affectée à la caisse (zéro et plusieurs donnent « non confirmée »). Pour le plan affiché par Cockpit, la vue SQL ne regarde que la caisse **dominante** (celle dont l'écart absolu est le plus grand, `remote_schema.sql:28-38`), pas toutes les caisses du quart. « Les informations du quart » est donc un peu large : c'est la liste des personnes de la caisse dominante.

**Textes en dur actuels équivalents (pour mémoire, non modifiés).** « Attribution individuelle non confirmée » est écrit à la main dans `NEXUS-Cockpit-v2.html:1858` ; « Manques cumulés » dans `NEXUS-Cockpit-v2.html:1576` ; Verify et le Conseiller portent leur propre formulation de l'attribution impossible (`nexus-vocabulaire.js:1246`, `nexus-conseiller.js:978`). Ces quatre copies sont ce que le référentiel doit remplacer, dans un lot ultérieur.

## 7. Précisions par domaine de l'occurrence

L'entrée `occurrence` porte le texte générique validé et quatre précisions validées (section 10). Ce que le moteur compte réellement, par domaine :

| Domaine | Précision validée | Ce que le moteur compte (fichier, ligne au 15/12) | Verdict |
|---|---|---|---|
| Caisse | « un audit non conforme » | Les audits de statut `anomalie` ou `critique` (`nexus-risques-moteur.js:326`, `parStatut.anomalie + parStatut.critique`). Le statut « À surveiller » n'est **pas** compté. | Précision : « non conforme » exclut « À surveiller » alors que l'audit n'est pas « Conforme ». À trancher. |
| FDJ | « un audit non conforme » | `qualifierEcartFdj` reprend `base.recurrenceCount` (`:371`), donc les audits FDJ de statut anomalie ou critique de l'agrégat FDJ (`nexus-risques-donnees.js`, `chargerAgregationCaisseFdjTousQuarts`, non relue en détail). Le **montant** en jeu est le solde après compensation, pas le cumul. | Conforme pour l'occurrence, à confirmer sur l'agrégat. |
| Marge | « une période où la marge est sous sa moyenne habituelle » | Le nombre de périodes historiques sous **la moyenne de la fenêtre historique**, plus la période courante si elle est en recul (`:428-434`). La moyenne est celle de la fenêtre, pas une moyenne « habituelle » indépendante. | Conforme dans l'esprit ; la référence est la moyenne de la fenêtre. |
| Carburant | « un jour sous le seuil de vigilance » | `1 +` le nombre de jours récents dont l'autonomie est sous la vigilance (`:609`). Le jour courant compte **toujours** pour 1, qu'il soit ou non sous la vigilance. L'autonomie des jours passés est recalculée avec la consommation moyenne récente appliquée rétroactivement (approximation documentée dans le moteur). | Précision : l'occurrence minimale vaut 1 même sans jour sous la vigilance ; ce n'est pas « un jour sous le seuil » au sens strict. |
| Inventaire | non validée | `nbAlertesRecentes` (`:672`). | Question au gérant. |
| Équipe, Stock | non validée | Aucun classement par `classifierNiveau` dans `nexus-risques-moteur.js` (délai nul, `DELAIS_SANS_MESURE_JOURS`, l. 740). | Question au gérant. |

Pour un domaine sans précision validée, `definition('occurrence', { domaine })` rend le texte générique et `precision: null`. Aucun texte n'est inventé.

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

Source : commentaires 7752117029 et 7752119832. Ces textes sont repris sans modification ; je n'ai rien réécrit. Les identifiants sont ceux proposés par le gérant.

| Identifiant | Domaine | Libellé | Définition |
|---|---|---|---|
| `risque_avere` | Risques | Risque avéré | Risque établi par un impact constaté, soit important, soit répété, ou par une situation grave. |
| `anomalie_risques` | Risques | Anomalie | Fait inhabituel observé, pour lequel les éléments disponibles ne suffisent pas encore à établir un risque. |
| `anomalie_verify` | Caisse (Verify) | Anomalie | Écart de caisse classé à un niveau de gravité intermédiaire entre « À surveiller » et « Critique ». |
| `critique` | Caisse (Verify) | Critique | Écart de caisse, manque ou excédent, classé au niveau de gravité le plus élevé selon les règles de contrôle. |
| `manques_cumules` | Caisse | Manques cumulés | Total des manques de caisse non justifiés retenus sur la période, sans déduction des excédents. |
| `rupture_observee` | Stock | Rupture observée | Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis. |
| `occurrence` | Transverse | Occurrence | Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine. |
| `signal_faible` | Risques | Signal faible | Plusieurs observations vont dans le même sens, mais ne suffisent pas encore à établir un risque avéré. |
| `exposition` | Risques | Exposition | Situation susceptible de provoquer une perte ou une difficulté si elle persiste. |
| `attribution_non_confirmee` | Caisse | Attribution individuelle non confirmée | Les informations du quart ne permettent pas d'identifier une seule personne avec certitude. |

Précisions validées de l'entrée `occurrence` (7752117029) :

| Domaine | Précision |
|---|---|
| Caisse | un audit non conforme |
| FDJ | un audit non conforme |
| Marge | une période où la marge est sous sa moyenne habituelle |
| Carburant | un jour sous le seuil de vigilance |

## 11. Questions pour le gérant

1. **`manques_cumules`.** Le moteur additionne tous les manques sans tenir compte d'une justification. Voulez-vous que (a) le texte dise « manques de caisse » sans « non justifiés » (le moteur reste), ou (b) le moteur ne compte que les manques non justifiés (changement de calcul, hors de ce lot), ou (c) un autre mot pour ce que le moteur compte ? Je ne tranche pas.
2. **`rupture_observee`.** « Récent » n'est pas dans le moteur de stock mais dans le classement du Cockpit (une borne en jours). Le réassort en applique une autre (72 h). Voulez-vous une seule définition de « récent », et faut-il deux autres entrées ou deux autres libellés pour la rupture de réassort et la rupture de carburant ?
3. **`anomalie_risques`.** Le libellé visible du moteur est « Anomalie à expliquer », le libellé validé « Anomalie ». Lequel s'affiche ? Et l'absence de mesure (marge non calculable, autonomie non calculable) doit-elle avoir sa propre entrée plutôt que de relever d'« Anomalie » ?
4. **« Non conforme » en caisse.** L'occurrence compte les audits en « Anomalie » ou « Critique ». Un audit « À surveiller » est-il « non conforme » ? Aujourd'hui il n'est pas compté.
5. **Carburant.** Le jour courant compte toujours pour une occurrence même au-dessus de la vigilance. La précision validée doit-elle le dire, ou le moteur doit-il changer (hors de ce lot) ?
6. **Domaines sans précision.** Inventaire, Équipe et Stock : voulez-vous une précision de l'occurrence pour chacun, ou le texte générique seul ?
7. **`anomalie_verify` et `critique`.** Le classement est par côté, la mesure d'un quart est une somme : confirmez-vous que « écart de caisse » désigne l'écart d'un côté ?
8. **Emplacement.** Validez-vous le fichier dédié `nexus-definitions.js` plutôt qu'un ajout à `nexus-vocabulaire.js` ?

## 12. Découpage proposé du futur lot R5, pour cadrage (rien n'est lancé)

Aucun GO Production implicite ; Test uniquement. Dans l'ordre :

1. **R5-0 : le fichier et son épreuve.** `nexus-definitions.js` avec les dix entrées, `definition(id, contexte)`, le test de présence, de fait garant, de mutant, d'empreinte et de seuils numériques. Aucune page ne l'utilise encore.
2. **R5-1 : un seul consommateur.** Cockpit lit « Manques cumulés » et « Attribution individuelle non confirmée » par identifiant, en gardant les libellés affichés actuels tant que les écarts de la section 6 ne sont pas tranchés. Aucun texte visible ne change.
3. **R5-2 : Brief et Tempo.** Tempo charge seulement le référentiel.
4. **R5-3 : les bulles**, après la fiche de conception de Guardian.

Ce découpage et chaque question de la section 11 attendent le gérant.

## 13. Ce que cette fiche n'a pas vérifié

- Le code de la fonction de base `nexus_stock_lire_etat` (intégration des transferts internes) : hors du périmètre d'un document sans lecture de la base.
- La façon dont le statut d'ensemble d'un quart est stocké à partir des deux côtés (E4).
- L'agrégat FDJ `chargerAgregationCaisseFdjTousQuarts` en détail (section 7).
- Aucune exécution des faits garants ni des mutants : ils sont décrits, pas écrits.
- Aucune lecture de Production, aucune donnée réelle : les exemples sont fictifs.
