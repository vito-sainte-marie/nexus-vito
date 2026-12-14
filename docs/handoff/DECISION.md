<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-1.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 1
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED
closes: false
in_reply_to: request-4.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7705133252
---
# Décision sur request-4.md — APPROVED

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49328065473), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7705133252. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-4.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `0cebad2daf0e1b1cc7e74219b939889fccacb772`, `HEAD` = `0cebad2daf0e1b1cc7e74219b939889fccacb772`, SHA du run `0cebad2daf0e1b1cc7e74219b939889fccacb772`, tête du rail `0cebad2daf0e1b1cc7e74219b939889fccacb772`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict. Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La déclaration de branche corrige le défaut de forme précédemment relevé. La demande n’autorise aucune fusion, migration, écriture ou promotion en Production. Conformément à `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO`, sa matérialisation sur le rail ne nécessite aucun GO humain supplémentaire.

Verdict : **APPROVED**. Le lot reste ouvert pour la poursuite de l’incrément 1a.

RAIL_LU: 0cebad2daf0e1b1cc7e74219b939889fccacb772
NEXT_ACTION_CONTRACT
DECISION: APPROVED
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-4.md
BRANCHE_DU_LOT: claude/cockpit-1a-charte
HEAD: 0cebad2daf0e1b1cc7e74219b939889fccacb772
LEASE: aucun
GATE_STATE: G0, CI non requise pour cette régularisation de forme
PROOF_STATE: PROOF_VALID
CONDITIONS: aucune
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Matérialiser cette décision sur le rail avec `outils/handoff.js decision --auteur ChatGPT`.
