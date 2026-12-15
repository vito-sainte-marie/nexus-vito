<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-50.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 50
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
  - id: inc3-accepte
    classe: VERIFIED
    valeur: 409#issuecomment-7745996165
---
# COCKPIT-REFONTE-20261214 : lot moteur « dépendances des actions », incrément 4 (caisse), demande distincte

Déposée le 15/12/2026 par CC. **GO incrément 4** de Guardian, incrément 3 accepté (#627, `2c4186447d39cc2f6978fb46c5f92d528c8927f3`, [409#issuecomment-7745996165](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7745996165)) ; mêmes conditions : PR brouillon empilée sur #627 et déclarée, sans fusion, référence `.avant.json` inchangée, aucune épreuve existante retouchée sans GO, `fraicheur` `inconnue` ou nulle si le jour est inconnu, aucun seuil, qualification ni règle modifiés, aucune lecture Production.

## Périmètre
Plan « caisse » : champ `sources` par dépendance selon la fiche #613, `date_lecture` posée par les chargeurs (le moteur ne lit pas la date), même schéma strict. Aucune migration, aucune lecture Production, `?v=` incrémenté sur toutes les pages qui chargent un script modifié. La vue `v_caisse_ecart_a_traiter` n'est pas touchée (lots B3 séparés).

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-inc4-caisse

## Contrat attendu
- OWNER_NEXT : Guardian (revue de l'incrément 4 avant le suivant).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
