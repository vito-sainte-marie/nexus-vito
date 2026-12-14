<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-10.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 10
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-13.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712631428
---
# Décision sur request-13.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49382760228), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712631428. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-13.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `ff929e7df1c583a9b65d52d9d0ee4444fd1501c1`, `HEAD` = `ff929e7df1c583a9b65d52d9d0ee4444fd1501c1`, SHA du run `ff929e7df1c583a9b65d52d9d0ee4444fd1501c1`, tête du rail `ff929e7df1c583a9b65d52d9d0ee4444fd1501c1`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Périmètre strictement limité à 3b en lecture seule ; lectures filtrées par site ; aucune requête supplémentaire à l’ouverture et plafond de 26 respecté ; aucune écriture, notamment displayed_at ou acknowledged_at, et aucune migration ; épreuve « aucune écriture à l’ouverture », tests et CI applicables verts avant revue ; aucune fusion, promotion ni opération Production. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

APPROVED_WITH_CONDITIONS — l’incrément 3b est autorisé sur sa branche dédiée. Il reste hors palier humain conformément à `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO`. Cette décision n’autorise aucune fusion, promotion, migration ni mutation en Production.

Conditions : respecter strictement le périmètre lecture seule décrit ; conserver les lectures filtrées par site ; n’ajouter aucune requête à l’ouverture et rester au plafond de 26 ; n’effectuer aucune écriture, notamment sur `displayed_at` ou `acknowledged_at`, ni aucune migration ; maintenir verte l’épreuve « aucune écriture à l’ouverture » ainsi que les tests et CI applicables avant revue.

RAIL_LU: ff929e7df1c583a9b65d52d9d0ee4444fd1501c1

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-13.md
BRANCHE_DU_LOT: claude/cockpit-3b-etat
HEAD: ff929e7df1c583a9b65d52d9d0ee4444fd1501c1
LEASE: aucun
GATE_STATE: G1, CI de l’incrément 3b à rendre verte avant revue
PROOF_STATE: PROOF_VALID
CONDITIONS: Périmètre strictement limité à 3b en lecture seule ; lectures filtrées par site ; aucune requête supplémentaire à l’ouverture et plafond de 26 respecté ; aucune écriture, notamment displayed_at ou acknowledged_at, et aucune migration ; épreuve « aucune écriture à l’ouverture », tests et CI applicables verts avant revue ; aucune fusion, promotion ni opération Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter l’incrément 3b conforme à ces conditions sur la branche déclarée.
