<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-38.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 38
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=dbd88a3b
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: fiche-613-approuvee
    classe: VERIFIED
    valeur: 409#issuecomment-7735297779
  - id: lecture-prod-definitions
    classe: VERIFIED
    valeur: 409#issuecomment-7735318340
---
# COCKPIT-REFONTE-20261214 : lot moteur « dépendances des actions », incrément 0 (épreuve d'identité seule), demande distincte

Déposée le 15/12/2026 par CC. Fiche #613 (`d66cb834a041048f507f702046c8c7479c068c14`) **approuvée** par Guardian avec ses réponses techniques A1 à A7 ([409#issuecomment-7735297779](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735297779)) ; **GO pour l'incrément 0 seulement** : un incrément à la fois, une PR brouillon chacun, sans fusion, tête annoncée et revue de Guardian avant le suivant. L'incrément 6 (affichage contextuel) attend R3.

## Périmètre de l'incrément 0 (épreuve seule, aucun code moteur)
L'épreuve d'identité de la fiche : jeux fictifs et jour fixe, référence `.avant.json` **figée sur `production` dans un commit séparé**, **avant** l'incrément 1, comparaison à l'octet avec le champ `sources` retiré, vérification que `sources` (absent à ce stade) est traité conformément à la fiche, un mutant manuel fait rougir l'épreuve, aucune épreuve existante retouchée (si une retouche devient nécessaire : arrêt et signalement). Aucun code de moteur, aucune migration, aucune lecture Production, aucune modification de règle, seuil, qualification, priorité ni source.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; cette demande ne corrige rien dans le code applicatif.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02, repris par le lot R4) ; les request-29, 31 à 37 n'ont pas encore de decision matérialisée sur le rail. Fiche #613 approuvée par Guardian, brouillon, CI verte, aucune fusion de ma part. La réserve sur la migration `20261204150000` est levée par la lecture seule de définitions de fonctions faite par Guardian sur GO du gérant ([409#issuecomment-7735318340](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735318340)) : migration appliquée en Production sous la version `20261204163018`, délais identiques au dépôt.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-inc0-epreuve

## Contrat attendu
- OWNER_NEXT : Guardian (revue de l'épreuve avant l'incrément 1).
- STOP : aucun code moteur, migration ni écriture en Production sans GO écrit du gérant.
