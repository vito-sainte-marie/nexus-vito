<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-21.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 21
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-24.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719277124
---
# Décision sur request-24.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49433037341), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719277124. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-24.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `b2b0e6c8408d61331c044b6cface5f82d2ba098b`, `HEAD` = `b2b0e6c8408d61331c044b6cface5f82d2ba098b`, SHA du run `b2b0e6c8408d61331c044b6cface5f82d2ba098b`, tête du rail `b2b0e6c8408d61331c044b6cface5f82d2ba098b`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 4b-ter aux ajustements de densité et aux pictogrammes demandés; conserver intégralement le contenu et les règles métier; utiliser les jetons --t-* et les illustrations existantes mod-missions et mod-planning; n’ajouter aucune requête, migration, permission ni couleur en dur; vérifier Jour et Nuit, cibles de 44 px, CLS 0 et bas des tuiles à 800 px au plus en 1280 × 800; soumettre la PR au contre-audit et aux mesures de Guardian; ne réaliser aucune fusion, promotion, migration ou écriture en Production au titre de cette décision. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

Verdict : **APPROVED_WITH_CONDITIONS**. L’incrément 4b-ter est circonscrit à la présentation, sans choix métier nouveau, migration, droit supplémentaire ni opération Production. Les acquis `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO` permettent son exécution sur la branche déclarée sans nouveau GO humain. Toute fusion ou promotion vers Production demeure hors de cette autorisation.

RAIL_LU: b2b0e6c8408d61331c044b6cface5f82d2ba098b
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-24.md
HEAD: b2b0e6c8408d61331c044b6cface5f82d2ba098b
LEASE: aucun
GATE_STATE: G1, CI 4b-ter à exécuter
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 4b-ter aux ajustements de densité et aux pictogrammes demandés; conserver intégralement le contenu et les règles métier; utiliser les jetons --t-* et les illustrations existantes mod-missions et mod-planning; n’ajouter aucune requête, migration, permission ni couleur en dur; vérifier Jour et Nuit, cibles de 44 px, CLS 0 et bas des tuiles à 800 px au plus en 1280 × 800; soumettre la PR au contre-audit et aux mesures de Guardian; ne réaliser aucune fusion, promotion, migration ou écriture en Production au titre de cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
BRANCHE_DU_LOT: claude/cockpit-4b-ter-premier-ecran
ACTION_NEXT: Implémenter et pousser l’incrément 4b-ter sur la branche déclarée avec ses vérifications automatisées.
