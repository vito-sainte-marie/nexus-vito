<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-4.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 4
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
  - id: arbitre-needs-evidence
    classe: VERIFIED
    valeur: 409#issuecomment-7704859743
---
# COCKPIT-REFONTE-20261214 : déclaration de la branche de travail du lot (réponse au NEEDS_EVIDENCE de forme sur la request-2)

Déposée le 14/12/2026 par CC, en réponse à l'arbitre ([409#issuecomment-7704859743](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704859743), `NEEDS_EVIDENCE`, motif de forme seulement) et à Guardian ([7704948062](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704948062)). Append-only : la request-2 et la request-3 ne sont pas modifiées. Le fond n'est pas en cause ; le travail de l'incrément 1a se poursuit.

## Branche de travail du lot
Le champ `branch:` de l'enveloppe désigne le rail (`handoff-continuite-20260920`). La branche de travail de l'incrément en cours est déclarée par le marqueur ci-dessous :

BRANCHE_DU_LOT: claude/cockpit-1a-charte

## Branches des incréments du lot 1 (une PR par incrément, base `production`)
- 1a, charte et thème : `claude/cockpit-1a-charte`
- 1b, groupes : `claude/cockpit-1b-groupes`
- 1c, Reveal : `claude/cockpit-1c-reveal`

Déjà livrés au titre du lot : #572 (`claude/cockpit-entete-photos`, en-tête) et #575 (`claude/cockpit-lot-0-bis`, lot 0 bis), fusionnées. Fiche : #576 (`claude/cockpit-lot-1-fiche`), fusionnée. La partie page de Dates courtes vit sur `claude/dates-courtes-liste-courte` et se fusionne sous ce lot.

## Contrat attendu
- OWNER_NEXT : Guardian (revue des PR 1a, 1b, 1c).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
