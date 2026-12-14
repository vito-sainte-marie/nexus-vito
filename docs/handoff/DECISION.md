<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-13.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 13
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-16.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713909053
---
# Décision sur request-16.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49392296777), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713909053. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-16.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06`, `HEAD` = `235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06`, SHA du run `235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06`, tête du rail `235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 4-bis au Cockpit et à son épreuve; préserver clic explicite, motif obligatoire et confirmation visible; aucune requête ou écriture supplémentaire ni exécution réelle de risque_traiter; vérifier cibles 44 px, focus visible, Jour/Nuit, 375/1280 px et CLS 0; ajuster uniquement la réserve nécessaire; aucun schéma, droit, RLS, isolation, accès ou mutation Production, migration, fusion, promotion ou déploiement. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

DECISION: APPROVED_WITH_CONDITIONS

L’incrément 4-bis est autorisé : il s’agit d’une correction visuelle et de stabilité de mise en page, sans nouveau choix métier ni mutation Production. Conformément à `DELEGATION_ARBITRE` et `PALIER_HUMAIN_RESTREINT`, aucun GO humain supplémentaire n’est requis pour le code, les tests, le commit ou le push sur la branche du lot.

Conditions :
- limiter les changements au Cockpit, à ses styles/composants nécessaires et à l’épreuve associée ;
- conserver strictement le comportement actuel des gestes : clic explicite, motif obligatoire et confirmation visible ;
- n’ajouter aucune requête ni écriture et ne réaliser aucun appel réel à `risque_traiter` ;
- vérifier les cibles de 44 px, le focus visible, les modes Jour et Nuit, les largeurs 375 et 1280 px et un CLS nul ;
- ajuster `#urgencesReserve` uniquement à la hauteur nécessaire ;
- ne modifier aucun schéma, droit, RLS ou mécanisme d’isolation ;
- aucune lecture ou écriture Production, migration, fusion, promotion ou déploiement n’est autorisé par cette décision.

BRANCHE_DU_LOT: claude/cockpit-4-bis-gestes
RAIL_LU: 235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-16.md
HEAD: 235e90e7dc9cff5f3dacf8bcad432ebc6bdb9a06
LEASE: aucun
GATE_STATE: G1, CI de l’incrément 4-bis à exécuter
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 4-bis au Cockpit et à son épreuve; préserver clic explicite, motif obligatoire et confirmation visible; aucune requête ou écriture supplémentaire ni exécution réelle de risque_traiter; vérifier cibles 44 px, focus visible, Jour/Nuit, 375/1280 px et CLS 0; ajuster uniquement la réserve nécessaire; aucun schéma, droit, RLS, isolation, accès ou mutation Production, migration, fusion, promotion ou déploiement.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Implémenter l’incrément 4-bis et son épreuve dans le périmètre approuvé.
