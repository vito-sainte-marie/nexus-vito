<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-8.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 8
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-11.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711908299
---
# Décision sur request-11.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49377255942), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711908299. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-11.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `5fd9f1df2d425be877423cbee7aa7f39ad7b0314`, `HEAD` = `5fd9f1df2d425be877423cbee7aa7f39ad7b0314`, SHA du run `5fd9f1df2d425be877423cbee7aa7f39ad7b0314`, tête du rail `5fd9f1df2d425be877423cbee7aa7f39ad7b0314`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Approbation limitée à la fiche documentaire de la PR #589 ; aucun code des incréments 3a à 3d avant relecture de la fiche et demande distincte pour chaque incrément ; aucune fusion, migration, écriture, promotion ou déploiement Production n’est autorisé par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

La fiche documentaire peut poursuivre vers sa relecture. Aucun choix métier nouveau n’est introduit au-delà des arbitrages déjà attribués à Guardian. Les écarts de l’incrément 2-bis sont explicitement attribués et acceptés ; ils ne constituent pas une divergence d’autorité inexpliquée.

Conformément à `DELEGATION_ARBITRE` et `PALIER_HUMAIN_RESTREINT`, aucun GO supplémentaire de Frédéric n’est requis. Cette approbation ne couvre ni le code des incréments 3a–3d, ni une fusion, migration, écriture ou promotion en Production.

RAIL_LU: 5fd9f1df2d425be877423cbee7aa7f39ad7b0314

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-11.md
HEAD: 5fd9f1df2d425be877423cbee7aa7f39ad7b0314
LEASE: aucun
BRANCHE_DU_LOT: claude/cockpit-lot-3-fiche
GATE_STATE: G1, CI non renseignée
PROOF_STATE: PROOF_VALID
CONDITIONS: Approbation limitée à la fiche documentaire de la PR #589 ; aucun code des incréments 3a à 3d avant relecture de la fiche et demande distincte pour chaque incrément ; aucune fusion, migration, écriture, promotion ou déploiement Production n’est autorisé par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: CANAL_PUBLICATION
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Solliciter la relecture de la fiche documentaire de la PR #589 par Guardian, sans commencer le code du lot 3.
