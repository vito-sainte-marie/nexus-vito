<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-9.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 9
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-12.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712102041
---
# Décision sur request-12.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49378659163), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712102041. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-12.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `561085a17f9110ce419557c013f80eef3f992f11`, `HEAD` = `561085a17f9110ce419557c013f80eef3f992f11`, SHA du run `561085a17f9110ce419557c013f80eef3f992f11`, tête du rail `561085a17f9110ce419557c013f80eef3f992f11`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Périmètre strictement limité à 3a tel que décrit ; aucune requête supplémentaire, écriture ou migration ; conserver verte l’épreuve « aucune écriture à l’ouverture » et ne pas dépasser 26 requêtes à l’ouverture ; tests et CI applicables verts avant présentation en revue ; aucune fusion, promotion ni opération Production couverte par cette décision. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

La fiche préalable a été relue, les choix métier de 3a ont été tranchés et la demande distincte exigée est présente. Aucun motif du palier Frédéric n’est engagé par le développement sur branche. Les acquis `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` s’appliquent.

L’autorisation couvre uniquement l’implémentation de 3a sur la branche déclarée. Elle ne couvre aucune fusion vers une branche protégée, migration, écriture, promotion ou opération de déploiement Production.

RAIL_LU: 561085a17f9110ce419557c013f80eef3f992f11

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-12.md
HEAD: 561085a17f9110ce419557c013f80eef3f992f11
LEASE: aucun
GATE_STATE: G1, CI à exécuter
PROOF_STATE: PROOF_VALID
BRANCHE_DU_LOT: claude/cockpit-3a-a-venir
CONDITIONS: Périmètre strictement limité à 3a tel que décrit ; aucune requête supplémentaire, écriture ou migration ; conserver verte l’épreuve « aucune écriture à l’ouverture » et ne pas dépasser 26 requêtes à l’ouverture ; tests et CI applicables verts avant présentation en revue ; aucune fusion, promotion ni opération Production couverte par cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Implémenter l’incrément 3a sur la branche claude/cockpit-3a-a-venir avec ses épreuves de non-régression.
