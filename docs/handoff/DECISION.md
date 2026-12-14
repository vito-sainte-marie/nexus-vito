<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-2.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 2
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-5.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708604267
---
# Décision sur request-5.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49352880695), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708604267. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-5.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `a2101e5d4b995b8c913110837e1c0716889e4486`, `HEAD` = `a2101e5d4b995b8c913110837e1c0716889e4486`, SHA du run `a2101e5d4b995b8c913110837e1c0716889e4486`, tête du rail `a2101e5d4b995b8c913110837e1c0716889e4486`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Autorisation limitée à la fiche documentaire de PR #583 ; aucun code applicatif, aucune migration, aucune écriture Production, aucune fusion, promotion ou déploiement Production n’est autorisé par cette décision ; chaque incrément annoncé doit faire l’objet de sa propre demande avant exécution. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

La progression documentaire vers la relecture de la fiche est autorisée. Elle ne constitue ni une approbation des futurs incréments applicatifs, ni une autorisation de fusion, migration, écriture ou déploiement en Production. Les acquis `DELEGATION_ARBITRE` et `PALIER_HUMAIN_RESTREINT` permettent cet arbitrage sans nouveau GO humain.

Chaque incrément applicatif devra conserver sa demande distincte. Toute migration ou opération sur Production restera soumise au palier correspondant.

BRANCHE_DU_LOT: claude/cockpit-lot-2-fiche

RAIL_LU: a2101e5d4b995b8c913110837e1c0716889e4486

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-5.md
HEAD: a2101e5d4b995b8c913110837e1c0716889e4486
LEASE: aucun
GATE_STATE: G0, CI non requise pour cette fiche documentaire
PROOF_STATE: PROOF_VALID
CONDITIONS: Autorisation limitée à la fiche documentaire de PR #583 ; aucun code applicatif, aucune migration, aucune écriture Production, aucune fusion, promotion ou déploiement Production n’est autorisé par cette décision ; chaque incrément annoncé doit faire l’objet de sa propre demande avant exécution.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Matérialiser cette décision sur le rail avec `outils/handoff.js decision --auteur ChatGPT`.
