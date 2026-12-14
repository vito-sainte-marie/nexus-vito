<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-19.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 19
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-22.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7717118308
---
# Décision sur request-22.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49416814045), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7717118308. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-22.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `5a230112e629d07a9f0656d467f160eeea9b5b32`, `HEAD` = `5a230112e629d07a9f0656d467f160eeea9b5b32`, SHA du run `5a230112e629d07a9f0656d467f160eeea9b5b32`, tête du rail `5a230112e629d07a9f0656d467f160eeea9b5b32`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Conserver les comptes existants ; prendre les dates dans la période de ventes réellement utilisée par les cartes ; tester la forme réelle de la réponse et un mutant ; aucune migration, écriture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; PR 4a-bis distincte, CI verte et contre-audit avant toute fusion ; aucune opération Production autorisée par cette décision. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

APPROVED_WITH_CONDITIONS.

Les deux corrections sont bornées par la recette de 4a et les libellés déjà arrêtés par Guardian. Elles n’introduisent ni nouvelle règle de comptage, ni mutation, ni élargissement de droits ou de surface de sécurité. Aucun motif du palier Frédéric n’est déclenché. Les acquis `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

Conditions : conserver les comptes existants ; utiliser la période de ventes réellement exploitée par les cartes ; couvrir la forme réelle de la réponse et un mutant ; ne créer aucune migration, écriture, table, requête supplémentaire ou modification de droits ; produire une PR 4a-bis distincte avec CI verte et contre-audit avant toute fusion. Cette décision n’autorise aucune fusion, promotion, migration, écriture ou autre opération Production.

RAIL_LU: 5a230112e629d07a9f0656d467f160eeea9b5b32

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-22.md
BRANCHE_DU_LOT: claude/cockpit-4a-bis-corrections
HEAD: 5a230112e629d07a9f0656d467f160eeea9b5b32
LEASE: aucun
GATE_STATE: G1, CI non exécutée pour 4a-bis
PROOF_STATE: PROOF_VALID
CONDITIONS: Conserver les comptes existants ; prendre les dates dans la période de ventes réellement utilisée par les cartes ; tester la forme réelle de la réponse et un mutant ; aucune migration, écriture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; PR 4a-bis distincte, CI verte et contre-audit avant toute fusion ; aucune opération Production autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter sur la branche déclarée les deux corrections de 4a-bis avec leurs tests bornés.
