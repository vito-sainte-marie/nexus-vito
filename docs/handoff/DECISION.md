<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-16.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 16
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-19.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715306892
---
# Décision sur request-19.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49402860554), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715306892. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-19.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `04608d23c2897e297c12bc1038e8fd1d912b99ca`, `HEAD` = `04608d23c2897e297c12bc1038e8fd1d912b99ca`, SHA du run `04608d23c2897e297c12bc1038e8fd1d912b99ca`, tête du rail `04608d23c2897e297c12bc1038e8fd1d912b99ca`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Limiter 4a aux règles A1 à A6 et aux libellés décrits ; conserver les libellés dans un commit séparé ; centraliser et tester les seuils provisoires de 100 €, 5 recommandations et SEUIL_BAISSE ; documenter et tester le critère d’ancienneté proposé sans introduire une règle métier active dépourvue de traçabilité vers la consigne du gérant ; vérifier par tests les comptes de référence et l’absence de doublon ; ne traiter aucun historique ; n’ajouter aucune requête, table ou migration ; ne lire ni écrire Production ; ne fusionner, promouvoir ou déployer vers Production sous cette décision. »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

**Verdict : APPROVED_WITH_CONDITIONS.**

Les acquis `DELEGATION_ARBITRE` et `COMMIT_PUSH_RAIL_SANS_GO` autorisent la réalisation sur la branche déclarée sans nouveau GO humain. L’autorisation ne couvre aucune fusion, promotion, mutation ou lecture Production.

Le critère d’ancienneté peut être proposé, documenté et testé dans la PR, mais ne doit pas devenir une règle métier active non explicitement traçable à la consigne du gérant. Les seuils provisoires doivent rester centralisés et testables.

BRANCHE_DU_LOT: claude/cockpit-4a-compteurs
RAIL_LU: 04608d23c2897e297c12bc1038e8fd1d912b99ca
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-19.md
HEAD: 04608d23c2897e297c12bc1038e8fd1d912b99ca
LEASE: aucun
GATE_STATE: G0, CI non exécutée ou non fournie
PROOF_STATE: PROOF_VALID
CONDITIONS: Limiter 4a aux règles A1 à A6 et aux libellés décrits ; conserver les libellés dans un commit séparé ; centraliser et tester les seuils provisoires de 100 €, 5 recommandations et SEUIL_BAISSE ; documenter et tester le critère d’ancienneté proposé sans introduire une règle métier active dépourvue de traçabilité vers la consigne du gérant ; vérifier par tests les comptes de référence et l’absence de doublon ; ne traiter aucun historique ; n’ajouter aucune requête, table ou migration ; ne lire ni écrire Production ; ne fusionner, promouvoir ou déployer vers Production sous cette décision.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Réaliser et pousser le premier commit applicatif de 4a sur la branche déclarée avec ses tests ciblés.
