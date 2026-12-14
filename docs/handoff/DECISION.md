<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-14.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 14
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-17.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714246446
---
# Décision sur request-17.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49394964106), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714246446. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-17.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `c47c6bfde7da2fc6e943dcbef821420aa76ba208`, `HEAD` = `c47c6bfde7da2fc6e943dcbef821420aa76ba208`, SHA du run `c47c6bfde7da2fc6e943dcbef821420aa76ba208`, tête du rail `3a6f75578fb87ac7c5c957a596a4ea115c38283b`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter l’incrément à docs/conception/cockpit/inventaire-impact-eur-r2.md ; inventorier les consommateurs R2 et les effets de la formule corrigée, signaler R3 sans le corriger, et documenter les incohérences historiques sans lecture ni réécriture Production ; ne modifier aucun code ni moteur ; ne réaliser aucun lot complémentaire ; déposer une demande distincte avant toute correction du moteur R2 ; aucune migration, mutation, fusion, promotion ou mise en Production. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Décision : APPROVED_WITH_CONDITIONS.**

L’incrément est strictement documentaire, sans lecture ni mutation Production, sans migration et sans changement de code. Aucun motif du palier Frédéric n’est déclenché. Les acquis `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` permettent sa réalisation sur la branche de travail sans GO humain supplémentaire. Le sort de la PR #594 reste hors périmètre de cet incrément et ne le bloque pas, conformément à `SUJET_ETRANGER_NE_BLOQUE_PAS`.

Les lots complémentaires peuvent être consignés en file d’attente, mais leur réalisation n’est pas autorisée par cette décision. La correction du moteur R2 exige la demande distincte annoncée.

BRANCHE_DU_LOT: claude/cockpit-4a0-inventaire

RAIL_LU: c47c6bfde7da2fc6e943dcbef821420aa76ba208

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-17.md
HEAD: c47c6bfde7da2fc6e943dcbef821420aa76ba208
LEASE: aucun
GATE_STATE: G0, CI non exécutée
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter l’incrément à docs/conception/cockpit/inventaire-impact-eur-r2.md ; inventorier les consommateurs R2 et les effets de la formule corrigée, signaler R3 sans le corriger, et documenter les incohérences historiques sans lecture ni réécriture Production ; ne modifier aucun code ni moteur ; ne réaliser aucun lot complémentaire ; déposer une demande distincte avant toute correction du moteur R2 ; aucune migration, mutation, fusion, promotion ou mise en Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Créer l’inventaire documentaire borné par les conditions sur la branche déclarée.
