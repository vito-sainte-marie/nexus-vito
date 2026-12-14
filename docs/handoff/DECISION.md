<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-11.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 11
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-14.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713194007
---
# Décision sur request-14.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49386856245), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713194007. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-14.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `8ac72aee44446023da0419ed26bbee53419c4c5c`, `HEAD` = `8ac72aee44446023da0419ed26bbee53419c4c5c`, SHA du run `8ac72aee44446023da0419ed26bbee53419c4c5c`, tête du rail `8ac72aee44446023da0419ed26bbee53419c4c5c`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Périmètre strictement limité à 3c ; risque_traiter seulement sur clic explicite avec motif obligatoire et confirmation visible ; aucune écriture à l’ouverture, migration ou modification de schéma ; droits, RLS et isolation site inchangés et testés ; filtre serveur borné selon le jour de la station avec épreuve d’exclusion à J-3 ; aucune table ni lecture supplémentaire à l’ouverture ; tests et CI applicables verts avant revue ; aucune fusion, promotion ou opération Production. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

DECISION: APPROVED_WITH_CONDITIONS.

L’incrément 3c peut être réalisé sans nouveau GO humain, conformément à `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO`. Il ne déclenche aucun palier Frédéric : la RPC existe déjà, les droits et la RLS restent inchangés, et toute fusion, promotion ou mutation directe en Production demeure exclue.

Conditions vérifiables :
- périmètre limité au branchement de `risque_traiter` et au rétablissement du filtre serveur décrit ;
- écriture uniquement après clic explicite, motif obligatoire et confirmation visible ;
- aucune écriture à l’ouverture, aucune migration ni modification de schéma ;
- droits manager/gérant et isolation par site inchangés, couverts par les tests applicables ;
- calcul de `<veille>` selon le jour de la station et épreuve excluant un signal résolu depuis trois jours ;
- aucune table ni lecture supplémentaire à l’ouverture par rapport au périmètre mesuré ;
- tests et CI applicables verts avant revue ;
- aucune fusion, promotion, recette mutante ou opération en Production dans cette décision.

BRANCHE_DU_LOT: claude/cockpit-3c-gestes

RAIL_LU: 8ac72aee44446023da0419ed26bbee53419c4c5c

NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-14.md
HEAD: 8ac72aee44446023da0419ed26bbee53419c4c5c
LEASE: aucun
GATE_STATE: G1, CI 3c à exécuter
PROOF_STATE: PROOF_VALID
CONDITIONS: Périmètre strictement limité à 3c ; risque_traiter seulement sur clic explicite avec motif obligatoire et confirmation visible ; aucune écriture à l’ouverture, migration ou modification de schéma ; droits, RLS et isolation site inchangés et testés ; filtre serveur borné selon le jour de la station avec épreuve d’exclusion à J-3 ; aucune table ni lecture supplémentaire à l’ouverture ; tests et CI applicables verts avant revue ; aucune fusion, promotion ou opération Production.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Implémenter l’incrément 3c sur la branche déclarée avec ses épreuves et une CI verte, puis le présenter en revue.
