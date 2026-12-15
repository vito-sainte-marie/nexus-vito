<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-24.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 24
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-27.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7722068052
---
# Décision sur request-27.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49453102274), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7722068052. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-27.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `34b4374e391183737b6186479a0f9e9dbdffe974`, `HEAD` = `34b4374e391183737b6186479a0f9e9dbdffe974`, SHA du run `34b4374e391183737b6186479a0f9e9dbdffe974`, tête du rail `34b4374e391183737b6186479a0f9e9dbdffe974`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Implémenter sur la branche déclarée sans changement de comptage ni de règle, table, migration, permission ou écriture Production ; conserver T.LONG, droits, RLS, site_id, isolation multisite, jetons --t-*, Jour et Nuit ; viser CLS 0, au plus 27 requêtes et #cockpitGroupes prêt en moins de 3 secondes ; privilégier une correction locale au Cockpit et, si nexus-desktop.js est modifié, déclarer toutes les pages consommatrices et exécuter leurs tests ; compléter la grille #603 avant son exécution ; faire contre-auditer et remesurer les vues bureau 1280 × 800 et mobile 390 × 844 ; aucune fusion, promotion ni mise en Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

Les écarts sont diagnostiqués et attribués ; ils relèvent donc de l’arbitrage courant selon `REGRESSION_PRODUIT_VS_BANC`, sans réveil de Frédéric. L’incrément est approuvé sous garde-fous, sans autorité de fusion ni d’opération Production. `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

BRANCHE_DU_LOT: claude/cockpit-4b-quinquies-bureau

RAIL_LU: 34b4374e391183737b6186479a0f9e9dbdffe974

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-27.md
HEAD: 34b4374e391183737b6186479a0f9e9dbdffe974
LEASE: aucun
GATE_STATE: G0, CI non exécutée pour 4b-quinquies
PROOF_STATE: PROOF_VALID
CONDITIONS: Implémenter sur la branche déclarée sans changement de comptage ni de règle, table, migration, permission ou écriture Production ; conserver T.LONG, droits, RLS, site_id, isolation multisite, jetons --t-*, Jour et Nuit ; viser CLS 0, au plus 27 requêtes et #cockpitGroupes prêt en moins de 3 secondes ; privilégier une correction locale au Cockpit et, si nexus-desktop.js est modifié, déclarer toutes les pages consommatrices et exécuter leurs tests ; compléter la grille #603 avant son exécution ; faire contre-auditer et remesurer les vues bureau 1280 × 800 et mobile 390 × 844 ; aucune fusion, promotion ni mise en Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter et pousser le correctif 4b-quinquies sur la branche déclarée avec ses tests.
