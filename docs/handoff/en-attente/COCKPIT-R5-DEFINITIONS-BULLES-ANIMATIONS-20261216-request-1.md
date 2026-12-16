<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-R5-DEFINITIONS-BULLES-ANIMATIONS-20261216 : référentiel de définitions métier, bulles d'aide et animations de Cockpit (R5)

Déposée le 16/12/2026 par CC, en file d'attente, **sans réalisation**, sur cadrage et arbitrage du gérant relayés par Guardian ([409#issuecomment-7752077591](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7752077591), [7752117029](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7752117029), [7752119832](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7752119832)). **Test uniquement, aucun GO Production.** Ordre fixé : R4, puis le correctif FDJ (en parallèle si deux agents), puis R5 après stabilisation de R4 et contrôle de Guardian. **Rien à coder maintenant.**

## Cadrage du gérant
- Une bulle explique une règle existante ; elle ne crée aucune règle ; aucun seuil numérique écrit en dur dans les textes.
- **Référentiel commun de définitions métier**, transversal, versionné, rattaché aux moteurs canoniques, sans duplication entre pages ; réutilisé par Cockpit, Brief, Tempo et les modules futurs. Chaque entrée : identifiant stable, domaine, libellé visible, définition courte, précision contextuelle éventuelle, référence au moteur canonique (fichier et fonction). Les deux « Anomalie » gardent leur libellé et ont deux entrées distinctes, choisies selon le contexte.
- Design System : icône d'information discrète et homogène, sans fond décoratif ; une à deux phrases ; jetons Jour et Nuit, contraste suffisant ; aucun déplacement des cartes à l'ouverture, aucun débordement.
- Interactions : survol et focus clavier au bureau ; toucher et fermeture par appui extérieur en mobile ; zone tactile d'au moins 44 px sans agrandir l'icône ; l'ouverture d'une bulle ne déclenche pas la navigation de la carte.
- Animations pour les éléments **non urgents** : fondus courts, transitions de compteurs, ouvertures progressives ; survol de 180 ms conservé ; `prefers-reduced-motion` respecté. **Aucune animation sur les urgences ni sur leur compteur** (référentiel § 11, règle 2, `#urgencesSection`). Mention « Nouveau » **fixe**, seulement pour une urgence réellement détectée depuis la lecture précédente (comparaison des identifiants entre deux lectures, jamais une supposition).

## Définitions validées (textes de référence, à reprendre mot pour mot)
| Identifiant | Domaine | Libellé | Définition |
|---|---|---|---|
| `risque_avere` | Risques | Risque avéré | Risque établi par un impact constaté, soit important, soit répété, ou par une situation grave. |
| `anomalie_risques` | Risques | Anomalie | Fait inhabituel observé, pour lequel les éléments disponibles ne suffisent pas encore à établir un risque. |
| `anomalie_verify` | Caisse (Verify) | Anomalie | Écart d'un côté du quart (piste ou boutique), classé à un niveau de gravité intermédiaire entre « À surveiller » et « Critique ». |
| `critique` | Caisse (Verify) | Critique | Écart d'un côté du quart (piste ou boutique), manque ou excédent, classé au niveau de gravité le plus élevé. |
| `manques_cumules` | Caisse | Manques cumulés | Total des manques de caisse retenus sur la période, sans déduction des excédents. |
| `rupture_observee` | Stock | Rupture observée | Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis. |
| `occurrence` | Transverse | Occurrence | Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine. |
| `signal_faible` | Risques | Signal faible | Plusieurs observations vont dans le même sens, mais ne suffisent pas encore à établir un risque avéré. |
| `exposition` | Risques | Exposition | Situation susceptible de provoquer une perte ou une difficulté si elle persiste. |
| `attribution_non_confirmee` | Caisse | Attribution individuelle non confirmée | Les informations du quart ne permettent pas d'identifier une seule personne avec certitude. |

Précisions de l'occurrence : caisse, « Un audit classé Anomalie ou Critique dans la période analysée. » (« À surveiller » n'est pas une occurrence) ; FDJ, un audit non conforme ; marge, une période où la marge est sous sa moyenne habituelle ; carburants, « Un jour sous le seuil de vigilance. Le moteur compte également le jour en cours comme une occurrence. » (particularité documentée, moteur non touché) ; aucune précision pour inventaire, équipe et stock tant qu'ils n'affichent pas d'occurrences dans le Cockpit. `rupture_observee` : référence conjointe au moteur Stock (`nexus-conseiller-stock-v3.js`) et à `RUPTURE_FRAICHEUR_JOURS` (`nexus-conseiller-classement.js`) ; identifiants contextuels réservés, sans définition, pour le réassort et le carburant.

**Arbitrages complémentaires du gérant** ([409#issuecomment-7752500397](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7752500397)) : textes corrigés ci-dessus ; GO pour la conception de `nexus-definitions.js` (transversal, sans calcul ni règle décisionnelle, identifiants stables, versionné, référence canonique par entrée ; toute modification future d'une règle métier entraîne la vérification de la définition correspondante) ; **#409 remplace #160 pour la publication des fiches de conception** (#160 refuse les commentaires). Aucun GO de réalisation de R5 ni de mise en Production.

## Préparation pendant R4 (document seul)
Une fiche d'architecture du référentiel (emplacement, format, version, lien vers le moteur et la ligne de code source, réutilisation par Brief et Tempo, précisions par domaine) est préparée en brouillon (voir la demande dédiée) et publiée sur #160. Les textes ne sont pas à rédiger : Guardian soumet au gérant la vérification des définitions contre les moteurs.

## Mise à jour du 17/12/2026 : GO de réalisation, Test uniquement
Le gérant a donné le GO de réalisation de R5 sur Test, relayé par Guardian ([409#issuecomment-7781432777](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781432777)). **Aucun GO Production.** Chaque sous-lot fait l'objet d'une recette et d'une demande de GO séparées. La demande reste dans `en-attente` : le lot actif du registre n'est pas modifié (`COCKPIT-REFONTE-20261214`).

Découpage : R5-0 vérifications en lecture seule (rendu sur [409#issuecomment-7781630827](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781630827), arbitré en [7781651531](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781651531)) ; R5-1 `nexus-definitions.js` et bulles de Cockpit, après l'annonce de la tête de PA-3 ; R5-2 Brief, Tempo puis Optima (après PA-6) ; R5-3 animations.

Arbitrages acquis : bulle d'occurrence FDJ sans précision (`precision: null`) jusqu'à la fusion du lot ci-dessous ; « statut d'ensemble d'un quart » = gravité de l'audit (le plus grave des deux côtés) ; libellé unique « Anomalie » (`nexus-risques-moteur.js` l. 68, dans R5-1, [7781718962](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781718962)) ; pas de bulle « Manques cumulés » sur une carte FDJ ; « Risque avéré » de Pulse désigne une nature de priorité, sans bulle `risque_avere`.

### Lot lié : RISQUES-FDJ-OCCURRENCES (GO de réalisation sur Test, aucun GO Production)
Règle choisie par le gérant : une occurrence FDJ est un contrôle FDJ dont le verdict du manager est « à régulariser » (`fdj_cash_controls.statut = 'a_regulariser'`), quel que soit le montant. Correction dans `chargerAgregationCaisseFdjTousQuarts` (`nexus-risques-donnees.js`) ; le comptage de la caisse ne change pas. Fiche courte sur #409 d'abord (endroit exact, autres consommateurs, effet à l'écran, tests touchés), revue de Guardian avant tout code. Aucune migration, aucune lecture de données réelles. Après la tête de PA-3, en parallèle de R5-1, à coordonner (les deux touchent le moteur de risques).

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production. S'ouvre sur demande de Guardian relayant le GO du gérant, après R4.

## Contrat attendu
- OWNER_NEXT : Guardian (contrôle après stabilisation de R4, puis GO du gérant pour R5).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
