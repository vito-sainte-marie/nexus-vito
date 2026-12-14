<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-4.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 4
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-7.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709342394
---
# Décision sur request-7.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49358121031), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709342394. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-7.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `bbc2b19c52b33f02e4dcc2769905bad962429350`, `HEAD` = `bbc2b19c52b33f02e4dcc2769905bad962429350`, SHA du run `bbc2b19c52b33f02e4dcc2769905bad962429350`, tête du rail `bbc2b19c52b33f02e4dcc2769905bad962429350`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 2b au retrait des 19 lectures sans candidat, au partage de la lecture complète de products, au retrait du doublon window.NexusStock seulement si le grep prouve son absence d’usage, et à l’affichage des erreurs dans Cockpit seulement ; conserver toutes les lectures filtrées par site, ne modifier aucune valeur affichée, ne réaliser aucune écriture ni migration, et joindre tests ciblés, preuve d’équivalence ainsi que traces avant/après du nombre de requêtes. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

Verdict : **APPROVED_WITH_CONDITIONS**. L’incrément 2b est autorisé hors Production. Il ne crée aucun choix métier nouveau et reste couvert par `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO`.

Conditions : préserver strictement les valeurs affichées, maintenir le filtrage par site, exclure toute écriture ou migration, et produire les preuves annoncées d’équivalence, d’absence d’usage du doublon et de réduction des requêtes. Toute fusion, promotion ou mise en Production demeure hors de cette décision.

RAIL_LU: bbc2b19c52b33f02e4dcc2769905bad962429350
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-7.md
BRANCHE_DU_LOT: claude/cockpit-2b-lectures
HEAD: bbc2b19c52b33f02e4dcc2769905bad962429350
LEASE: aucun
GATE_STATE: G1, CI non exécutée pour 2b
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 2b au retrait des 19 lectures sans candidat, au partage de la lecture complète de products, au retrait du doublon window.NexusStock seulement si le grep prouve son absence d’usage, et à l’affichage des erreurs dans Cockpit seulement ; conserver toutes les lectures filtrées par site, ne modifier aucune valeur affichée, ne réaliser aucune écriture ni migration, et joindre tests ciblés, preuve d’équivalence ainsi que traces avant/après du nombre de requêtes.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter l’incrément 2b et ses preuves vérifiables sur la branche déclarée.
