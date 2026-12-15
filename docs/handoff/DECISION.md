<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-26.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: decision
lot_id: COCKPIT-REFONTE-20261214
seq: 26
author: ChatGPT
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: false
in_reply_to: request-30.md
provenance:
  niveau: 2
  mode: github_actions_relay
  reference: https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732343042
---
# Décision sur request-30.md — APPROVED_WITH_CONDITIONS

_Provenance : verdict rendu par ChatGPT via l'API OpenAI (run 49522379395), posté sur https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732343042. Matérialisé par la CI (stade (a), autorisé par Frédéric Bragance le 09/10/2026), sans session Claude ni recopie humaine. Le verdict est reproduit tel quel ; seul le contrat a été contrôlé._

## Ce que la CI a contrôlé

- `NEXT_ACTION_CONTRACT` conforme (mêmes règles que le relais : vocabulaire, palier Frédéric, aucune mention qui relance Claude).
- `LOT` = `COCKPIT-REFONTE-20261214`, `REQUEST` = `request-30.md` : c'est la demande en attente au registre (`ATTENTE_DECISION`).
- Rail `handoff-continuite-20260920` : celui du lot au registre, de forme `handoff-*` ; ni `main` ni `production`.
- Lecture du rail : `RAIL_LU` = `ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1`, `HEAD` = `ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1`, SHA du run `ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1`, tête du rail `ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1`. Un SHA doit être celui du run ; `INACCESSIBLE` (relais intégral) n'est admis que si le run est la tête du rail.
- Aucun palier humain : ni `DECISION: BLOCKED`, ni `OWNER_NEXT: Frédéric`, ni `STOP_REQUIRED` renseigné.

## Ce que la CI n'a PAS contrôlé

- Les conditions du verdict (« Produire un rapport séparé L1 à L5 citant fichier et ligne, distinguant faits et hypothèses et classant chaque constat ; ne modifier aucun code, ne lire ni interroger Production, ne réaliser aucune migration ou écriture, ne publier aucune donnée réelle ou nominative ; traiter L6 et L7 uniquement comme observations facultatives sans correction ; soumettre séparément toute correction ultérieure. »). Elles lient l'exécutant suivant (`session-claude-habilitee`), qui les vérifie avant d'agir.
- Ce dépôt est poussé avec le jeton du workflow : il ne relance ni la CI ni Claude. La reprise reste celle du prochain réveil.

## Texte de l'arbitre

La demande est **APPROVED_WITH_CONDITIONS**. Le rapport L1 à L5 est un travail d’analyse en lecture seule, sans choix métier nouveau ni opération Production. Les objectifs mobiles encore non démontrés de `decision-25` restent à mesurer, mais ne bloquent pas ce rapport distinct. Les acquis `DELEGATION_ARBITRE` et `SUJET_ETRANGER_NE_BLOQUE_PAS` s’appliquent.

Toute anomalie relevée devra être rapportée sans correction ; une éventuelle correction fera l’objet d’un arbitrage séparé. L6 et L7 restent facultatifs et strictement documentaires.

BRANCHE_DU_LOT: claude/cockpit-refonte-legitimite-l1-l5

RAIL_LU: ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1
NEXT_ACTION_CONTRACT
DECISION: APPROVED_WITH_CONDITIONS
CLOSES: false
LOT: COCKPIT-REFONTE-20261214
REQUEST: request-30.md
HEAD: ad1539a82b9ecfd266ec38ace2bb3ca17f4232b1
LEASE: aucun
GATE_STATE: G0, CI non requise pour le rapport en lecture seule
PROOF_STATE: PROOF_VALID
CONDITIONS: Produire un rapport séparé L1 à L5 citant fichier et ligne, distinguant faits et hypothèses et classant chaque constat ; ne modifier aucun code, ne lire ni interroger Production, ne réaliser aucune migration ou écriture, ne publier aucune donnée réelle ou nominative ; traiter L6 et L7 uniquement comme observations facultatives sans correction ; soumettre séparément toute correction ultérieure.
BLOCKER: aucun
STOP_REQUIRED: non
CAPACITE_REQUISE: DEPOT_ECRITURE_RAIL
OWNER_NEXT: Claude
EXECUTANT_NEXT: session-claude-habilitee
ACTION_NEXT: Rédiger et déposer sur la branche du lot le rapport séparé L1 à L5 conforme aux conditions.
