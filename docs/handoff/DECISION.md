<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-6.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 6
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-9.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7710442105
---
# Décision sur request-9.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49366315778), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7710442105. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-9.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `4f8a17ac221fa403b37f23661698d0dbfec9b83e`, `HEAD` = `4f8a17ac221fa403b37f23661698d0dbfec9b83e`, SHA du run `4f8a17ac221fa403b37f23661698d0dbfec9b83e`, tête du rail `4f8a17ac221fa403b37f23661698d0dbfec9b83e`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 2d aux trois alertes Dates courtes décrites, dans Cockpit seulement, via une fonction de lecture seule utilisant le RPC existant et respectant le site du compte ainsi que l’accès gestion ; conserver les seuils, classements et libellés demandés ; ne modifier ni Pulse ni Brief, ne coder ni le rappel avant passation ni la lecture de sites.timezone ; ajouter les tests des seuils temporels, de l’exclusion des tournées annulées, de age_jours, de l’isolation par site et des replis de lecture ; obtenir tests et CI verts avant revue ; aucune migration, écriture, fusion, promotion ou opération en Production. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

L’incrément 2d est autorisé hors Production. Il reste dans la délégation acquise `DELEGATION_ARBITRE` et n’exige aucun GO humain pour le code, les tests, le commit ou le push (`COMMIT_PUSH_RAIL_SANS_GO`). Aucun des dix motifs d’escalade n’est déclenché.

RAIL_LU: 4f8a17ac221fa403b37f23661698d0dbfec9b83e

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-9.md
HEAD: 4f8a17ac221fa403b37f23661698d0dbfec9b83e
BRANCHE_DU_LOT: claude/cockpit-2d-dates-courtes
LEASE: aucun
GATE_STATE: G1, CI à exécuter sur l’incrément 2d
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 2d aux trois alertes Dates courtes décrites, dans Cockpit seulement, via une fonction de lecture seule utilisant le RPC existant et respectant le site du compte ainsi que l’accès gestion ; conserver les seuils, classements et libellés demandés ; ne modifier ni Pulse ni Brief, ne coder ni le rappel avant passation ni la lecture de sites.timezone ; ajouter les tests des seuils temporels, de l’exclusion des tournées annulées, de age_jours, de l’isolation par site et des replis de lecture ; obtenir tests et CI verts avant revue ; aucune migration, écriture, fusion, promotion ou opération en Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter et tester l’incrément 2d borné par ces conditions sur la branche déclarée.
