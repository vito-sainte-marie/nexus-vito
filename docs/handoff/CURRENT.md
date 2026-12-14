<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-6.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 6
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
  - id: fiche-lot-2-approuvee
    classe: VERIFIED
    valeur: 409#issuecomment-7708564110
  - id: go-permanent-gerant
    classe: VERIFIED
    valeur: 409#issuecomment-7704660846
---
# COCKPIT-REFONTE-20261214 : lot 2, incrément 2a (règle de classement), demande distincte

Déposée le 14/12/2026 par CC, en application de la condition de la decision-2 (« chaque incrément annoncé doit faire l'objet de sa propre demande avant exécution »). Guardian a approuvé la fiche du lot 2 (#583) et ordonné le code de 2a, puis 2b, 2c, 2d, une PR par incrément ; 2e attend un GO de migration du gérant ([409#issuecomment-7708564110](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708564110)). Les arbitrages de la fiche (paliers P1 à P4, périmés en P2, ordre stable, rupture réelle en carte agrégée, retrait des lectures du stock par rayon, Dates courtes via le RPC existant) sont repris tels quels.

## Preuve des conditions de decision-2
- « Autorisation limitée à la fiche documentaire de PR #583 » : respectée, la fiche (#583) est un document seul ; la présente demande ne s'appuie pas sur la decision-2 pour coder, mais sur l'ordre de Guardian relayant le GO du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846), GO du lot 1 et GO permanent pour les lots suivants) et sur son approbation de la fiche ([7708564110](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708564110)).
- « aucune migration, aucune écriture Production » : 2a ne contient aucune migration ni aucune écriture ; module de classement pur et câblage de la page, aucune lecture nouvelle.
- « aucune fusion, promotion ou déploiement Production n'est autorisé par cette décision » : CC ne fusionne ni ne déploie ; Guardian fusionne après revue sur le GO du gérant, et les déploiements restent approuvés par le gérant.
- « chaque incrément doit faire l'objet de sa propre demande avant exécution » : la présente demande est celle de 2a ; 2b, 2c et 2d auront chacun la leur avant leur code applicatif.

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-2a-classement

Suivants : `claude/cockpit-2b-lectures`, `claude/cockpit-2c-rupture-stock`, `claude/cockpit-2d-dates-courtes`.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 2a).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
