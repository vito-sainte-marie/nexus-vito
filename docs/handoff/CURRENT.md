<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/DATES-COURTES-LOT5-PREVENTION-PERTES-20261122/request-3.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: DATES-COURTES-LOT5-PREVENTION-PERTES-20261122
seq: 3
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/28
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=062ca568
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 369-fichiers
  - id: livraison-354-356
    classe: VERIFIED
    valeur: d7736d9f,e824d0fe
  - id: recette-test-23-23
    classe: VERIFIED
    valeur: 160#issuecomment-7082972537
  - id: recette-version-servie
    classe: NOT_APPLICABLE
    valeur: non-rejouee
---
# DATES-COURTES-LOT5-PREVENTION-PERTES-20261122 : état réel du lot au 14/12/2026

Déposée le 14/12/2026 par CC (étape 1, point 1 de l'ordre relayé par Guardian, #409, 7702420164). Elle complète la request-2 du 30/11, restée sans décision.

## État réel
**Livré et en Production ; non clos au registre.** Aucune decision-N n'existe pour ce lot : STATE.json le porte en `ATTENTE_DECISION` depuis la request-2. Je ne le déclare pas clos moi-même : la clôture est une décision de l'arbitre.

## Preuves
- Livraison : #354 (`d7736d9f`) et #356 (`e824d0fe`), fusionnées le 22/11/2026 vers `production`, déploiement réussi (relevé `docs/handoff/RELEVE-PR-PRODUCTION-20261122-20261130.md`).
- Revue et recette sur Test : Guardian, « #354 à 860d2b37 : revue conforme, migration du lot 5 appliquée sur Test, recette réelle 23/23 » ([160#issuecomment-7082972537](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7082972537)).
- GO de fusion relayé : [160#issuecomment-7083622971](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7083622971) (#354) et [160#issuecomment-7084087339](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7084087339) (#356).
- Aucune migration dans le diff de #354 ni de #356 (request-2).

## Ce qui n'est pas prouvé
- Le jeu des critères 1 à 7 de la request-1 sur la version servie en ligne : aucune recette de Guardian sur l'artefact déployé n'est retrouvée par cette recherche. Le critère 7 (permissions sur Test avec comptes réels, compréhension des libellés par un manager sur iPhone) n'est pas démontré.
- Je n'ai pas relu #409, #160 et #28 en entier : l'absence d'une recette dans ma recherche ne prouve pas qu'elle n'a pas eu lieu.

## Proposition
Clore en `APPROVED_WITH_CONDITIONS` (clôture rétrospective, comme proposé en request-2) : conception livrée et revue conforme, recette de Production des critères 1 à 7 à rejouer par Guardian. À défaut, la mettre en suspens, avec ce même constat. Dans les deux cas : aucune fusion, migration ni écriture en Production nouvelles.

## Contrat attendu
- OWNER_NEXT : arbitre indépendant.
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
