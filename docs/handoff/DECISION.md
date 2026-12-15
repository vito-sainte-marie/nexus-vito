<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-25.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 25
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-28.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7731755749
---
# Décision sur request-28.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49518679026), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7731755749. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-28.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `f3dc0ab16b1d4280ac9b884edb5139de66d9ef78`, `HEAD` = `f3dc0ab16b1d4280ac9b884edb5139de66d9ef78`, SHA du run `f3dc0ab16b1d4280ac9b884edb5139de66d9ef78`, tête du rail `f3dc0ab16b1d4280ac9b884edb5139de66d9ef78`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Corriger uniquement les deux régressions mobiles attribuées à 4b-quinquies ; viser CLS 0 à 390 × 844 et un bas des tuiles à 800 px au plus en vue mobile 1280 × 800 ; conserver CLS 0 en bureau, 27 requêtes au plus en mobile et 29 à 31 en bureau, sans changement de comptage, règle métier, T.LONG, droits, RLS, site_id, isolation, table, migration, permission ou écriture ; conserver les jetons --t-*, les modes Jour et Nuit et les incréments 4a à 4b-quinquies ; si nexus-desktop.js est modifié, déclarer toutes ses pages consommatrices et exécuter leurs tests ; compléter la grille #603 avant son exécution et faire contre-auditer puis remesurer les vues bureau 1280 × 800, mobile 390 × 844 et mobile 1280 × 800 ; aucune fusion, promotion, mise en Production ou mutation Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La régression produit est diagnostiquée, attribuée à 4b-quinquies et bornée par des mesures précises. Conformément à l’acquis `REGRESSION_PRODUIT_VS_BANC`, elle reste à l’arbitrage et ne relève pas du palier humain. Le correctif 4b-sexies est approuvé sous garde-fous ; aucune autorité de fusion, promotion ou mutation Production n’est accordée.

BRANCHE_DU_LOT: claude/cockpit-4b-sexies-mobile

RAIL_LU: f3dc0ab16b1d4280ac9b884edb5139de66d9ef78

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-28.md
HEAD: f3dc0ab16b1d4280ac9b884edb5139de66d9ef78
LEASE: aucun
GATE_STATE: G1, CI non exécutée
PROOF_STATE: PROOF_VALID
CONDITIONS: Corriger uniquement les deux régressions mobiles attribuées à 4b-quinquies ; viser CLS 0 à 390 × 844 et un bas des tuiles à 800 px au plus en vue mobile 1280 × 800 ; conserver CLS 0 en bureau, 27 requêtes au plus en mobile et 29 à 31 en bureau, sans changement de comptage, règle métier, T.LONG, droits, RLS, site_id, isolation, table, migration, permission ou écriture ; conserver les jetons --t-*, les modes Jour et Nuit et les incréments 4a à 4b-quinquies ; si nexus-desktop.js est modifié, déclarer toutes ses pages consommatrices et exécuter leurs tests ; compléter la grille #603 avant son exécution et faire contre-auditer puis remesurer les vues bureau 1280 × 800, mobile 390 × 844 et mobile 1280 × 800 ; aucune fusion, promotion, mise en Production ou mutation Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: CANAL_PUBLICATION
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Compléter la grille #603 avec les cas de chargement en vue bureau et en vue mobile 1280 × 800.
