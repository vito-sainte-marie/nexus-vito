<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-2.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 2
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=55cbe891
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 370-fichiers
  - id: go-gerant-lot-1
    classe: VERIFIED
    valeur: 409#issuecomment-7704660846
  - id: recette-lot-0-bis
    classe: VERIFIED
    valeur: 409#issuecomment-7704614915
---
# COCKPIT-REFONTE-20261214 : lot 1, architecture UX (GO du gérant, GO permanent pour les lots suivants)

Déposée le 14/12/2026 par CC, sur ordre du gérant relayé par Guardian (#409, [7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846), 14/12 à 11 h 43) : « nous devons finaliser Cockpit aujourd'hui ». GO du gérant pour le lot 1 **et GO permanent pour les lots suivants de la refonte** ; Guardian fusionne après revue au fil de l'eau et le gérant approuve les déploiements. Règle du rail : incréments du lot actif, une demande par incrément. Cette demande ouvre l'incrément « lot 1 ».

Le lot 0 bis (request-1) est livré et vérifié en Production par Guardian ([409#issuecomment-7704614915](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704614915)) : #575 fusionnée (`55cbe891`), aucune écriture à l'ouverture, nexus_risk_signals inchangée.

## Contenu du lot 1 (décisions du gérant)
Même charte que Brief, Tempo, Pulse et Produits (Cockpit charge `nexus-theme.js`, jetons `--t-*`, Jour et Nuit, plus aucune couleur en dur) ; en-tête compact de #572 avec la signature « Savoir quoi faire, au bon moment » ; synthèse d'une phrase (première action, nombre d'actions par groupe, date de la donnée la plus ancienne) ; quatre groupes Agir, Organiser, Développer, Suivre (quatre tuiles sur bureau, grille 2 par 2 sur mobile, un seul groupe ouvert, Agir par défaut s'il n'est pas vide) ; urgences qualifiées toujours accessibles, sans animation ; cinq actions visibles puis « Voir les N autres » ; formulaire de rappel fermé par défaut ; Reveal (squelettes à la forme finale, ligne cyan, plus de logo tournant ni de phrase de préparation, décalage 0 mesuré avec `nexus-mesure-reveal.js`).

## Fiche
`docs/conception/cockpit/fiche-lot-1.md` (PR #576, docs seulement), en attente de la relecture de Guardian avant tout code.

## Ordre de travail rappelé
1. Dates courtes, partie page seulement (en parallèle, ne touche pas Cockpit). 2. Lot 1 Cockpit : fiche, puis code. 3. Lot 2 : règle de classement, branchement, déduplication, performances, trois alertes Dates courtes dans les groupes. 4. Lot 3 : passage à l'action et suivi, sans persistance nouvelle.

## Règles
Aucun calcul déplacé ni recalculé ; aucune écriture à l'ouverture (épreuve du lot 0 bis conservée) ; habilitations inchangées ; gestion seulement ; pas de migration ; skill `nexus-design-experience`, référentiel v1.2 ; recette visuelle par Guardian en Production.

## Contrat attendu
- OWNER_NEXT : Guardian (relecture de la fiche, puis revue des PR).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
