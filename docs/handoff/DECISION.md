<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-22.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 22
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-25.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719987116
---
# Décision sur request-25.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49438357322), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719987116. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-25.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `d6a00a95bb6764fbe47a4bc454d56f7637ca2e71`, `HEAD` = `d6a00a95bb6764fbe47a4bc454d56f7637ca2e71`, SHA du run `d6a00a95bb6764fbe47a4bc454d56f7637ca2e71`, tête du rail `d6a00a95bb6764fbe47a4bc454d56f7637ca2e71`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Documentation seule ; conserver les règles métier livrées ; valeurs fictives ou placeholders uniquement ; mesures après chargement complet ; aucun code, requête, migration, permission, donnée, lecture Production, fusion, promotion, déploiement ou écriture Production. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**APPROVED_WITH_CONDITIONS.**

L’incrément 4c est autorisé comme mise à jour documentaire uniquement. Il ne comporte aucun choix métier nouveau ni opération Production. Les acquis `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

Conditions : conserver les règles déjà livrées sans extension fonctionnelle ; utiliser uniquement des valeurs fictives ou placeholders ; documenter les mesures après chargement complet ; ne modifier aucun code, requête, migration, permission ou donnée ; ne réaliser aucune lecture, fusion, promotion, déploiement ou écriture Production dans cet incrément.

RAIL_LU: d6a00a95bb6764fbe47a4bc454d56f7637ca2e71
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-25.md
BRANCHE_DU_LOT: claude/cockpit-4c-recette
HEAD: d6a00a95bb6764fbe47a4bc454d56f7637ca2e71
LEASE: aucun
GATE_STATE: G1, CI non exécutée
PROOF_STATE: PROOF_VALID
CONDITIONS: Documentation seule ; conserver les règles métier livrées ; valeurs fictives ou placeholders uniquement ; mesures après chargement complet ; aucun code, requête, migration, permission, donnée, lecture Production, fusion, promotion, déploiement ou écriture Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Mettre à jour `docs/conception/cockpit/grille-recette-lot-4.md` conformément à request-25.md sur `claude/cockpit-4c-recette`, puis pousser cette modification documentaire.
