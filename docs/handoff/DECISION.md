<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-18.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 18
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-21.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7717004323
---
# Décision sur request-21.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49415941930), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7717004323. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-21.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `89cd89b21c180a76d2934ff2190f059669c405dc`, `HEAD` = `89cd89b21c180a76d2934ff2190f059669c405dc`, SHA du run `89cd89b21c180a76d2934ff2190f059669c405dc`, tête du rail `89cd89b21c180a76d2934ff2190f059669c405dc`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« 4b reste une évolution de présentation sans nouvelle règle de comptage ou de qualification, migration, écriture à l’ouverture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; la PR 4b doit être distincte, déclarer les éléments visuels non vus par CC, puis obtenir une CI verte et un contre-audit couvrant Jour/Nuit, responsive, accessibilité par qualification écrite, unicité des compteurs et CLS 0 ; aucune fusion, promotion, migration, écriture ou opération Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La réalisation de l’incrément 4b est approuvée sous conditions. Elle reste strictement présentative et n’emporte aucune autorité de fusion, migration, écriture ou déploiement en Production. La CI rouge de #598, attribuée à un chantier distinct, ne bloque pas 4b conformément à `REGRESSION_PRODUIT_VS_BANC`. L’arbitrage autonome est couvert par `DELEGATION_ARBITRE`.

RAIL_LU: 89cd89b21c180a76d2934ff2190f059669c405dc

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-21.md
HEAD: 89cd89b21c180a76d2934ff2190f059669c405dc
LEASE: aucun
GATE_STATE: G1, CI 4b non lancée
PROOF_STATE: PROOF_VALID
CONDITIONS: 4b reste une évolution de présentation sans nouvelle règle de comptage ou de qualification, migration, écriture à l’ouverture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; la PR 4b doit être distincte, déclarer les éléments visuels non vus par CC, puis obtenir une CI verte et un contre-audit couvrant Jour/Nuit, responsive, accessibilité par qualification écrite, unicité des compteurs et CLS 0 ; aucune fusion, promotion, migration, écriture ou opération Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
BRANCHE_DU_LOT: claude/cockpit-4b-presentation
ACTION_NEXT: Créer sur la branche du lot le premier commit applicatif strictement limité à la présentation 4b approuvée.
