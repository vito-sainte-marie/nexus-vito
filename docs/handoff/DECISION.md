<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-3.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 3
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-6.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708757932
---
# Décision sur request-6.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49353917843), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708757932. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-6.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5`, `HEAD` = `325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5`, SHA du run `325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5`, tête du rail `325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 2a au module de classement pur et à son câblage dans la page, respecter les paliers P1 à P4, les périmés en P2 et l’ordre stable déjà arbitrés, ajouter les tests ciblés correspondants, et n’effectuer aucune migration, écriture, fusion, promotion ou opération de déploiement Production. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La demande est approuvée dans le cadre de `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO`. L’incrément 2a reste strictement hors Production et n’emporte aucune autorisation de fusion, promotion, déploiement ou mutation Production.

BRANCHE_DU_LOT: claude/cockpit-2a-classement

RAIL_LU: 325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-6.md
HEAD: 325b0982a24e62d8b68cfbabe7ac3e2ef5a84ba5
LEASE: aucun
GATE_STATE: G0, CI non exécutée
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 2a au module de classement pur et à son câblage dans la page, respecter les paliers P1 à P4, les périmés en P2 et l’ordre stable déjà arbitrés, ajouter les tests ciblés correspondants, et n’effectuer aucune migration, écriture, fusion, promotion ou opération de déploiement Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Implémenter et tester l’incrément 2a sur la branche déclarée dans le périmètre approuvé.
