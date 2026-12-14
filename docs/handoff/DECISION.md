<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-7.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 7
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-10.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711012018
---
# Décision sur request-10.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49370457487), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711012018. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-10.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `79287d923b990c6ce4a4e511193bfc190a4f1648`, `HEAD` = `79287d923b990c6ce4a4e511193bfc190a4f1648`, SHA du run `79287d923b990c6ce4a4e511193bfc190a4f1648`, tête du rail `79287d923b990c6ce4a4e511193bfc190a4f1648`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Le libellé doit afficher la date réelle du comptage, ou la plage minimale et maximale si elles diffèrent, depuis les données déjà en mémoire sans requête supplémentaire ; le regroupement est limité aux candidats de même site et de même texte, conserve le nombre exact et rend chaque détail accessible dans un dépliable ; ajouter des tests couvrant date unique, plage de dates, absence de regroupement entre sites ou textes différents, multiplicité et détails ; aucune lecture ou écriture en base, migration, suppression, modification de Pulse ou Brief, fusion, promotion ou déploiement Production. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

DECISION: APPROVED_WITH_CONDITIONS

L’incrément 2-bis est autorisé hors Production. Il applique des reprises de recette déjà définies, sans nouveau choix métier ni motif d’escalade humaine. Conformément à `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO`, son développement sur la branche déclarée ne requiert aucun GO humain supplémentaire.

Les preuves antérieures restent valides : les modifications documentaires du Handoff ne les invalident pas.

RAIL_LU: 79287d923b990c6ce4a4e511193bfc190a4f1648

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-10.md
BRANCHE_DU_LOT: claude/cockpit-2-bis
HEAD: 79287d923b990c6ce4a4e511193bfc190a4f1648
LEASE: aucun
GATE_STATE: G1, CI à exécuter pour 2-bis
PROOF_STATE: PROOF_VALID
CONDITIONS: Le libellé doit afficher la date réelle du comptage, ou la plage minimale et maximale si elles diffèrent, depuis les données déjà en mémoire sans requête supplémentaire ; le regroupement est limité aux candidats de même site et de même texte, conserve le nombre exact et rend chaque détail accessible dans un dépliable ; ajouter des tests couvrant date unique, plage de dates, absence de regroupement entre sites ou textes différents, multiplicité et détails ; aucune lecture ou écriture en base, migration, suppression, modification de Pulse ou Brief, fusion, promotion ou déploiement Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter l’incrément 2-bis et ses tests sur la branche déclarée, puis soumettre la PR à la revue.
