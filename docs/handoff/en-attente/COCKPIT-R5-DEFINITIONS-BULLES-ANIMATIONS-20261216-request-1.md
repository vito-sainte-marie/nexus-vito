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
| `anomalie_verify` | Caisse (Verify) | Anomalie | Écart de caisse classé à un niveau de gravité intermédiaire entre « À surveiller » et « Critique ». |
| `critique` | Caisse (Verify) | Critique | Écart de caisse, manque ou excédent, classé au niveau de gravité le plus élevé selon les règles de contrôle. |
| `manques_cumules` | Caisse | Manques cumulés | Total des manques de caisse non justifiés retenus sur la période, sans déduction des excédents. |
| `rupture_observee` | Stock | Rupture observée | Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis. |
| `occurrence` | Transverse | Occurrence | Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine. |
| `signal_faible` | Risques | Signal faible | Plusieurs observations vont dans le même sens, mais ne suffisent pas encore à établir un risque avéré. |
| `exposition` | Risques | Exposition | Situation susceptible de provoquer une perte ou une difficulté si elle persiste. |
| `attribution_non_confirmee` | Caisse | Attribution individuelle non confirmée | Les informations du quart ne permettent pas d'identifier une seule personne avec certitude. |

Précisions de l'occurrence : caisse et FDJ, un audit non conforme ; marge, une période où la marge est sous sa moyenne habituelle ; carburant, un jour sous le seuil de vigilance.

## Préparation pendant R4 (document seul)
Une fiche d'architecture du référentiel (emplacement, format, version, lien vers le moteur et la ligne de code source, réutilisation par Brief et Tempo, précisions par domaine) est préparée en brouillon (voir la demande dédiée) et publiée sur #160. Les textes ne sont pas à rédiger : Guardian soumet au gérant la vérification des définitions contre les moteurs.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production. S'ouvre sur demande de Guardian relayant le GO du gérant, après R4.

## Contrat attendu
- OWNER_NEXT : Guardian (contrôle après stabilisation de R4, puis GO du gérant pour R5).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
