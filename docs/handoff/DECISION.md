<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-23.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 23
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-26.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7720189899
---
# Décision sur request-26.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49439823020), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7720189899. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-26.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `4a9070a91660cff9decd4c637e1d8ab2ed94e048`, `HEAD` = `4a9070a91660cff9decd4c637e1d8ab2ed94e048`, SHA du run `4a9070a91660cff9decd4c637e1d8ab2ed94e048`, tête du rail `4a9070a91660cff9decd4c637e1d8ab2ed94e048`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Implémentation uniquement sur la branche déclarée ; aucun changement de comptage ou de règle métier ; aucune table, migration, permission ou écriture Production ; 27 requêtes au plus ; T.LONG inchangé ; droits, RLS, site_id et isolation multisite inchangés ; jetons --t-*, modes Jour et Nuit et CLS 0 conservés ; privilégier une correction locale au Cockpit et, si nexus-skeleton.js est modifié, déclarer toutes les pages consommatrices et exécuter leurs tests ; faire vérifier par Guardian le rendu de #cockpitGroupes en moins de 3 secondes et les cinq corrections ; compléter la grille #603 avec les cas de chargement bureau avant son exécution ; aucune fusion, promotion ou mise en Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La demande est approuvée sous conditions. Elle autorise l’implémentation hors Production de 4b-quater, sans autoriser de fusion, promotion, déploiement, migration ni écriture Production. Les acquis `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent : aucun GO humain supplémentaire n’est requis pour travailler et pousser sur la branche déclarée.

Les mesures existantes restent valides. La recette Guardian devra cependant confirmer les objectifs non encore mesurés par CC, notamment le rendu sous 3 secondes, le plafond de 27 requêtes, le CLS nul et l’absence de régression Jour/Nuit ou sur les pages partageant `nexus-skeleton.js`.

RAIL_LU: 4a9070a91660cff9decd4c637e1d8ab2ed94e048

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-26.md
HEAD: 4a9070a91660cff9decd4c637e1d8ab2ed94e048
LEASE: aucun
GATE_STATE: G1, CI à exécuter
PROOF_STATE: PROOF_VALID
CONDITIONS: Implémentation uniquement sur la branche déclarée ; aucun changement de comptage ou de règle métier ; aucune table, migration, permission ou écriture Production ; 27 requêtes au plus ; T.LONG inchangé ; droits, RLS, site_id et isolation multisite inchangés ; jetons --t-*, modes Jour et Nuit et CLS 0 conservés ; privilégier une correction locale au Cockpit et, si nexus-skeleton.js est modifié, déclarer toutes les pages consommatrices et exécuter leurs tests ; faire vérifier par Guardian le rendu de #cockpitGroupes en moins de 3 secondes et les cinq corrections ; compléter la grille #603 avec les cas de chargement bureau avant son exécution ; aucune fusion, promotion ou mise en Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
BRANCHE_DU_LOT: claude/cockpit-4b-quater-chargement
ACTION_NEXT: Implémenter l’incrément 4b-quater sur la branche déclarée en respectant les conditions ci-dessus.
