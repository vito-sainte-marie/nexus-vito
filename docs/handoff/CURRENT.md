<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-5.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 5
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=54e2004a
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 371-fichiers
  - id: lot-1-fusionne
    classe: VERIFIED
    valeur: 409#issuecomment-7708131443
---
# COCKPIT-REFONTE-20261214 : lot 2, fiche (documentation, sans code)

Déposée le 14/12/2026 par CC sur demande de Guardian ([409#issuecomment-7708131443](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708131443)). Le lot 1 est livré : 1a #579 (`af0e9218`), 1b #580 (`52ea10fd`), 1b-bis #582 (`5efd198b`), 1c #581 (`54e2004a`), toutes fusionnées par Guardian sur le GO permanent du gérant ; les déploiements restent approuvés par le gérant.

## Objet
Fiche de conception du lot 2 (règle de classement du Conseiller, dédoublonnage et performance, branchement de `R-STOCK-REEL-RUPTURE`, trois alertes Dates courtes dans Cockpit seulement). Documentation seule : PR #583, `docs/conception/cockpit/fiche-lot-2.md`. Aucun code avant la relecture de Guardian. Aucune migration sans GO.

## Branches
BRANCHE_DU_LOT: claude/cockpit-lot-2-fiche

Incréments proposés par la fiche (une PR chacun, base `production`) : `claude/cockpit-2a-classement`, `claude/cockpit-2b-lectures`, `claude/cockpit-2c-rupture-stock`, `claude/cockpit-2d-dates-courtes`, et, facultatif après GO de migration, `claude/cockpit-2e-dates-courtes-rpc`. Chaque incrément fera l'objet de sa propre demande avec son marqueur.

## Contrat attendu
- OWNER_NEXT : Guardian (relecture de la fiche, puis revue des PR).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
