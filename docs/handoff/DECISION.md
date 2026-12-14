<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-15.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 15
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-18.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714522157
---
# Décision sur request-18.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49396927487), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714522157. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-18.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `677d8e3ade5ea0403fb69cd4ab92b46cdea726d8`, `HEAD` = `677d8e3ade5ea0403fb69cd4ab92b46cdea726d8`, SHA du run `677d8e3ade5ea0403fb69cd4ab92b46cdea726d8`, tête du rail `677d8e3ade5ea0403fb69cd4ab92b46cdea726d8`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter le changement à la formule R2 dans nexus-conseiller.js et à produitsEnBaisse.perte issue de la même source ; conserver R3 inchangé ; ajouter les tests du cas de référence avec 407,50 € calculés et 408 € affichés ; documenter dans la PR les tableaux avant/après, les effets chiffrés et les consommateurs Capital, Brief, Rapport et Tempo ; ne lire ni réécrire journal_decisions en Production ; aucune migration, mutation, fusion, promotion ou mise en Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La correction R2 est précisément bornée et déjà arbitrée côté métier par le GO du gérant cité. Elle n’introduit donc pas de `DECISION_METIER_NON_ARBITREE`. L’approbation couvre uniquement la réalisation sur la branche déclarée, sans autorité de fusion, déploiement ou mutation Production. Les acquis `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

RAIL_LU: 677d8e3ade5ea0403fb69cd4ab92b46cdea726d8

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-18.md
HEAD: 677d8e3ade5ea0403fb69cd4ab92b46cdea726d8
LEASE: aucun
GATE_STATE: G1, CI non exécutée pour 4a-0
PROOF_STATE: PROOF_VALID
BRANCHE_DU_LOT: claude/cockpit-4a0-moteur-r2
CONDITIONS: Limiter le changement à la formule R2 dans nexus-conseiller.js et à produitsEnBaisse.perte issue de la même source ; conserver R3 inchangé ; ajouter les tests du cas de référence avec 407,50 € calculés et 408 € affichés ; documenter dans la PR les tableaux avant/après, les effets chiffrés et les consommateurs Capital, Brief, Rapport et Tempo ; ne lire ni réécrire journal_decisions en Production ; aucune migration, mutation, fusion, promotion ou mise en Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Implémenter la correction 4a-0 et ses tests sur la branche déclarée, sous lease, puis produire la PR documentée pour contre-audit.
