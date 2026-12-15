<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-20.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 20
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-23.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7718446892
---
# Décision sur request-23.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49426829912), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7718446892. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-23.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `d083623e9222b98740d0f8a3d3f85fb8f2d808d1`, `HEAD` = `d083623e9222b98740d0f8a3d3f85fb8f2d808d1`, SHA du run `d083623e9222b98740d0f8a3d3f85fb8f2d808d1`, tête du rail `d083623e9222b98740d0f8a3d3f85fb8f2d808d1`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Calculer dynamiquement la synthèse à partir des comptes existants urgences + interventions Agir + actions Organiser, sans figer la valeur 9 ni modifier les règles de comptage ou de qualification des groupes ; limiter les changements aux quatre points de 4b-bis ; conserver exclusivement les jetons --t-*, Jour/Nuit, cibles de 44 px, CLS 0, focus visible et neutralisation sous prefers-reduced-motion ; n’ajouter aucune migration, écriture, table, requête, permission ni modification RLS/site_id ; livrer une PR distincte avec correspondance documentée des pictogrammes, hauteurs et réserve recalculées, éléments visuels déclarés non vus, CI verte et contre-audit couvrant les six largeurs, Jour/Nuit, accessibilité, unicité des libellés et compteurs, hauteur du premier écran et CLS avant toute fusion ; aucune opération Production au titre de cette décision. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

La correction est circonscrite à l’incrément 4b-bis demandé par la recette et le gérant. Elle ne crée ni nouvelle règle métier autonome, ni mutation de données, ni changement de droits. Conformément à `DELEGATION_ARBITRE` et `PALIER_HUMAIN_RESTREINT`, sa réalisation hors Production ne requiert aucun GO supplémentaire. Cette décision n’autorise aucune fusion, promotion, migration, écriture ou autre opération en Production.

BRANCHE_DU_LOT: claude/cockpit-4b-bis-vie

RAIL_LU: d083623e9222b98740d0f8a3d3f85fb8f2d808d1
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-23.md
HEAD: d083623e9222b98740d0f8a3d3f85fb8f2d808d1
LEASE: aucun
GATE_STATE: G1, réalisation autorisée et CI 4b-bis à produire
PROOF_STATE: PROOF_VALID
CONDITIONS: Calculer dynamiquement la synthèse à partir des comptes existants urgences + interventions Agir + actions Organiser, sans figer la valeur 9 ni modifier les règles de comptage ou de qualification des groupes ; limiter les changements aux quatre points de 4b-bis ; conserver exclusivement les jetons --t-*, Jour/Nuit, cibles de 44 px, CLS 0, focus visible et neutralisation sous prefers-reduced-motion ; n’ajouter aucune migration, écriture, table, requête, permission ni modification RLS/site_id ; livrer une PR distincte avec correspondance documentée des pictogrammes, hauteurs et réserve recalculées, éléments visuels déclarés non vus, CI verte et contre-audit couvrant les six largeurs, Jour/Nuit, accessibilité, unicité des libellés et compteurs, hauteur du premier écran et CLS avant toute fusion ; aucune opération Production au titre de cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Matérialiser l’incrément 4b-bis conforme à ces conditions sur la branche déclarée dans une PR distincte.
