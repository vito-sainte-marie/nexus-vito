---
protocol: nexus-handoff/2
kind: decision
lot_id: DATES-COURTES-LOT5-PREVENTION-PERTES-20261122
seq: 1
author: Frédéric Bragance
branch: handoff-continuite-20260920
decision: APPROVED_WITH_CONDITIONS
closes: true
in_reply_to: request-3.md
provenance:
  niveau: 1
  mode: declared
  reference: Arbitrage du gérant en session le 14/12/2026, relayé par Guardian sur #28 (issuecomment-7703988449) puis sur #409 (issuecomment-7704002953)
---
# Décision du gérant : DATES-COURTES-LOT5-PREVENTION-PERTES-20261122, clôture rétrospective

Arbitrage donné par le gérant en session le 14/12/2026 vers 11 h 20 (heure de Martinique), sur proposition de Guardian, relayé par Guardian sur #28 ([28#issuecomment-7703988449](https://github.com/vito-sainte-marie/nexus-vito/issues/28#issuecomment-7703988449)), avec son autorisation pour ce seul lot. Aucune CI ne l'a authentifié : niveau déclaré 1, relais humain en session. Matérialisée par CC sur ordre de Guardian ([409#issuecomment-7704002953](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704002953)), sans modifier le verdict.

DECISION: APPROVED_WITH_CONDITIONS
closes: true
in_reply_to: request-3.md

## Motif
Le lot est livré et en Production : #354 (`d7736d9f`) et #356 (`e824d0fe`), fusionnées le 22/11/2026. La revue est conforme, et la recette sur Test est réelle (23/23, 160#issuecomment-7082972537). Aucune migration dans le diff. La clôture est rétrospective.

## Conditions
1. Guardian rejoue sur la version servie en Production la recette des critères 1 à 7 de la request-1, en lecture seule, et consigne le résultat dans #409. Un écart ouvre un lot correctif distinct ; il ne rouvre pas celui-ci.
2. Aucune fusion, migration ni écriture en Production au titre de ce lot.
3. La clôture libère le registre pour le lot `COCKPIT-REFONTE-20261214`, dont la demande en attente peut être publiée dans le même geste.
