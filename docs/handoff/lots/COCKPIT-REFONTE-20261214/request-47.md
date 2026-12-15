---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 47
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
  - id: arbitrage
    classe: VERIFIED
    valeur: 409#issuecomment-7739892748
  - id: inc1-accepte
    classe: VERIFIED
    valeur: 409#issuecomment-7739760176
---
# COCKPIT-REFONTE-20261214 : lot moteur « dépendances des actions », incrément 2 (rupture), demande distincte

Déposée le 15/12/2026 par CC. **GO incrément 2** de Guardian, incrément 1 accepté (#622, `1a5a76aa3e6dc74eab89300bd012afe5a5bdd272`, [409#issuecomment-7739760176](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7739760176)) ; mêmes conditions : PR brouillon, sans fusion, référence `.avant.json` inchangée, aucune épreuve existante retouchée.

## Périmètre
Plan « rupture » : champ `sources` par dépendance selon la fiche #613 (A5 : la date du relevé le plus ancien du groupe est exposée), `date_lecture` issue de l'incrément 1, `fraicheur` nulle là où aucune fonction existante ne décide. Aucune règle, seuil, qualification, priorité ni source modifiés ; identité à l'octet champ `sources` retiré ; mutant manuel rouge ; aucune migration ; aucune lecture Production ; `?v=` incrémenté pour tout script modifié.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-inc2-rupture

## Contrat attendu
- OWNER_NEXT : Guardian (revue de l'incrément 2 avant le suivant).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
