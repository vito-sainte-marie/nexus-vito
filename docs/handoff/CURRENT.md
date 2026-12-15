<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-44.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 44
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
  - id: go-r3-recette-r2
    classe: VERIFIED
    valeur: 409#issuecomment-7737693174
  - id: inc0-accepte
    classe: VERIFIED
    valeur: 409#issuecomment-7735971418
---
# COCKPIT-REFONTE-20261214 : lot moteur « dépendances des actions », incrément 1 (`date_lecture` dans les chargeurs, relevé des égalités profondes), demande distincte

Déposée le 15/12/2026 par CC. **GO pour l'incrément 1** de Guardian, incrément 0 accepté (#616, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)) ; PR brouillon, sans fusion, référence inchangée, aucune épreuve existante retouchée.

## Périmètre
Capture de `date_lecture` (A2) **dans les chargeurs**, à la fin réelle de la lecture de chaque source (horodatage ISO, une seule valeur par source et par chargement), recopiée dans les entrées `sources` ; elle ne doit influencer ni le classement, ni les montants, ni les libellés (l'épreuve d'identité de l'incrément 0 le prouve, champ retiré, octets identiques) ; **relevé des égalités profondes** : la liste complète des épreuves existantes qui comparent un candidat normalisé entier et qu'un champ ajouté pourrait faire rougir (relevé seul, sans les retoucher). Aucune règle, seuil, qualification, priorité ni source modifiés ; aucune migration ; aucune lecture Production ; `?v=` incrémenté pour tout script modifié.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-inc1-date-lecture

## Contrat attendu
- OWNER_NEXT : Guardian (revue de l'incrément 1 avant le suivant).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
