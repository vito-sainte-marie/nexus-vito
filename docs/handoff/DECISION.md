<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-5.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 5
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-8.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709894187
---
# Décision sur request-8.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49362224515), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709894187. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-8.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2`, `HEAD` = `7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2`, SHA du run `7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2`, tête du rail `7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Implémenter uniquement R-STOCK-REEL-RUPTURE depuis le Stock Engine déjà en mémoire, sans requête supplémentaire ni écriture; limiter aux références actives; produire une carte agrégée unique avec détail dépliable, P1 jusqu’à J-7 inclus, Organiser « à recompter » avec date dès J-8, lien vers NEXUS-Stock-Localise-v1.html et repli « Stock réel non lu »; couvrir au minimum J-7, J-8, neuf ruptures agrégées en une carte, indisponibilité du moteur et isolation par site; obtenir les tests ciblés et la CI verts avant revue; aucune fusion, migration, écriture ou promotion en Production n’est autorisée par cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Décision : APPROVED_WITH_CONDITIONS.**

L’incrément 2c applique des choix métier déjà arbitrés ; il n’introduit aucun motif d’escalade humaine. Les acquis `DELEGATION_ARBITRE`, `PALIER_HUMAIN_RESTREINT` et `COMMIT_PUSH_RAIL_SANS_GO` permettent sa réalisation sur la branche déclarée sans nouveau GO humain.

Les preuves antérieures restent valides. L’approbation ne couvre aucune fusion, migration, écriture ou promotion en Production.

BRANCHE_DU_LOT: claude/cockpit-2c-rupture-stock

RAIL_LU: 7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-8.md
HEAD: 7bbb040e0e9a8dbbd828a6cd81c1eb190733c6a2
LEASE: aucun
GATE_STATE: G1, CI à exécuter pour 2c
PROOF_STATE: PROOF_VALID
CONDITIONS: Implémenter uniquement R-STOCK-REEL-RUPTURE depuis le Stock Engine déjà en mémoire, sans requête supplémentaire ni écriture; limiter aux références actives; produire une carte agrégée unique avec détail dépliable, P1 jusqu’à J-7 inclus, Organiser « à recompter » avec date dès J-8, lien vers NEXUS-Stock-Localise-v1.html et repli « Stock réel non lu »; couvrir au minimum J-7, J-8, neuf ruptures agrégées en une carte, indisponibilité du moteur et isolation par site; obtenir les tests ciblés et la CI verts avant revue; aucune fusion, migration, écriture ou promotion en Production n’est autorisée par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Implémenter l’incrément 2c et ses tests ciblés sur la branche déclarée.
