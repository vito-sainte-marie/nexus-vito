<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-12.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 12
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-15.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713713796
---
# Décision sur request-15.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49390854488), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713713796. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-15.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `04871ff7d6c4be058d863044ec2aac45ab78a8c1`, `HEAD` = `04871ff7d6c4be058d863044ec2aac45ab78a8c1`, SHA du run `04871ff7d6c4be058d863044ec2aac45ab78a8c1`, tête du rail `04871ff7d6c4be058d863044ec2aac45ab78a8c1`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter le changement à docs/conception/cockpit/grille-recette-lot-4.md sur la branche déclarée; couvrir les cas numérotés, les cibles cliquables, Jour et Nuit, 375 et 1280 px, le nombre de requêtes, le CLS et l’absence d’écriture à l’ouverture; ne réaliser aucun geste réel risque_traiter et préserver dans la grille les exigences de clic explicite, motif obligatoire et confirmation visible; ne modifier aucun code, schéma, droit, RLS ou isolation; ne faire aucune lecture ou écriture Production, migration, fusion, promotion ou déploiement. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La préparation documentaire du lot 4 est approuvée sous conditions. Aucun motif du palier Frédéric n’est déclenché. Les acquis `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

Le document doit rester une grille de recette non mutante : il ne peut autoriser ni exécuter un geste réel `risque_traiter`. La confirmation visible et le motif obligatoire établis pour ce geste restent des attentes de recette, sans modification du comportement métier.

BRANCHE_DU_LOT: claude/cockpit-lot-4-recette

RAIL_LU: 04871ff7d6c4be058d863044ec2aac45ab78a8c1
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-15.md
HEAD: 04871ff7d6c4be058d863044ec2aac45ab78a8c1
LEASE: aucun
GATE_STATE: G0, CI non exécutée
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter le changement à docs/conception/cockpit/grille-recette-lot-4.md sur la branche déclarée; couvrir les cas numérotés, les cibles cliquables, Jour et Nuit, 375 et 1280 px, le nombre de requêtes, le CLS et l’absence d’écriture à l’ouverture; ne réaliser aucun geste réel risque_traiter et préserver dans la grille les exigences de clic explicite, motif obligatoire et confirmation visible; ne modifier aucun code, schéma, droit, RLS ou isolation; ne faire aucune lecture ou écriture Production, migration, fusion, promotion ou déploiement.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Créer la grille documentaire conforme aux conditions sur claude/cockpit-lot-4-recette.
