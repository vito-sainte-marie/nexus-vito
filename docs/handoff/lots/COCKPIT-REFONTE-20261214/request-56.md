---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 56
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=f74af0c6
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 376-fichiers
  - id: r5-arbitrage
    classe: VERIFIED
    valeur: 409#issuecomment-7752117029
---
# COCKPIT-REFONTE-20261214 : correctif de libellé FDJ (« Solde négatif après compensation » / « Manques cumulés »), petit lot séparé

Déposée le 16/12/2026 par CC. Autorisé par le gérant via Guardian ([409#issuecomment-7752117029](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7752117029)) : petit lot séparé sur Test, branche `claude/cockpit-libelle-fdj`, partie de `production`, PR brouillon, indépendant de R4.

## Règle
- Solde officiel disponible (`preuve.soldeApresCompensationEur` est un nombre) : « Solde négatif après compensation ».
- Solde indisponible (`null` ou absent) : « Manques cumulés », avec la mention secondaire « Solde officiel indisponible ».
- **Un solde à 0 est une valeur disponible**, jamais traité comme indisponible.
- Centimes exacts depuis le champ structuré, aucun recalcul, moteur non touché.
- Épreuve sur les trois cas (solde négatif, solde nul, solde absent), avec un mutant qui confond nul et absent.

Règles : présentation seulement ; aucun calcul, seuil, qualification ni règle modifié ; aucune migration, aucune lecture Production ; brouillon base `production`, sans fusion ; mise en Production par GO distinct du gérant.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-libelle-fdj

## Contrat attendu
- OWNER_NEXT : Guardian (recette du brouillon).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
