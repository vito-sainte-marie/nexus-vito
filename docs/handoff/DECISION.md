<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-17.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 17
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-20.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715692680
---
# Décision sur request-20.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49405763180), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715692680. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-20.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `be706aff39fabc6b35335150c38ba12aca897984`, `HEAD` = `be706aff39fabc6b35335150c38ba12aca897984`, SHA du run `be706aff39fabc6b35335150c38ba12aca897984`, tête du rail `be706aff39fabc6b35335150c38ba12aca897984`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« PR brouillon distincte de 4a; aucune donnée métier sensible dans le dépôt public; RLS et site_id contre-audités; aucune écriture authenticated; transaction atomique gardée avec exactement quatre lignes; inverse testé; essai limité à Test avec données fictives; aucune opération Production sous cette décision »). Elles lient l'exécutant suivant (`github-actions-claude`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

DECISION: APPROVED_WITH_CONDITIONS

La réalisation et l’essai sur Test sont autorisés. Ils restent hors palier humain conformément à `PALIER_HUMAIN_RESTREINT` et `PREAUTORISATIONS_CLAUDE`. Cette décision n’autorise aucune lecture, mutation, migration, fusion, promotion ou mise en Production.

Conditions :
1. Conserver la correction dans une PR brouillon distincte de 4a.
2. N’inscrire dans le dépôt public aucun montant réel ni nom d’article.
3. Garantir l’isolation par `site_id`, la lecture aux seuls manager et gérant, et l’absence de politique d’écriture `authenticated` sur la table de corrections.
4. Exécuter la correction en une transaction avec abandon complet si les préconditions, empreintes, valeurs gardées ou le compte exact de quatre lignes échouent.
5. Fournir et tester le script inverse avec les mêmes gardes.
6. Limiter l’essai à Test, avec données fictives, après contre-audit, par un exécutant disposant de `SUPABASE_TEST_ECRITURE`.
7. Toute application ou écriture en Production devra faire l’objet d’un arbitrage séparé relevant de `SUPABASE_PRODUCTION_MUTATION`.

BRANCHE_DU_LOT: claude/journal-decisions-correction-r2

RAIL_LU: be706aff39fabc6b35335150c38ba12aca897984
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-20.md
HEAD: be706aff39fabc6b35335150c38ba12aca897984
LEASE: aucun
GATE_STATE: G1, CI non mesurée
PROOF_STATE: PROOF_VALID
CONDITIONS: PR brouillon distincte de 4a; aucune donnée métier sensible dans le dépôt public; RLS et site_id contre-audités; aucune écriture authenticated; transaction atomique gardée avec exactement quatre lignes; inverse testé; essai limité à Test avec données fictives; aucune opération Production sous cette décision
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: github-actions-claude
ACTION_NEXT: Matérialiser cette décision avec outils/handoff.js decision --auteur ChatGPT.
