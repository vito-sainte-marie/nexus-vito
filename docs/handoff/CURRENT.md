<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-51.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 51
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
  - id: inc4-accepte
    classe: VERIFIED
    valeur: 409#issuecomment-7746653120
---
# COCKPIT-REFONTE-20261214 : lot moteur « dépendances des actions », incrément 5 (rappels et dates courtes), demande distincte

Déposée le 15/12/2026 par CC. **GO incrément 5** de Guardian, incrément 4 accepté (#628, `f6e060cd35e944086aefb54c0d662d5d63c58b47`, [409#issuecomment-7746653120](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7746653120)) ; mêmes conditions : PR brouillon empilée sur #628 et déclarée, sans fusion, référence `.avant.json` inchangée, aucune épreuve existante retouchée sans GO, `fraicheur` `inconnue` ou nulle si le jour est inconnu, aucun seuil, qualification ni règle modifiés, aucune lecture Production. **Une quatrième exception dans l'épreuve de l'incrément 1 entraîne un arrêt et une demande.** GO complémentaire : mise à jour du seul texte du message d'assertion (ligne 186) et du commentaire d'en-tête (lignes 17-22) de cette épreuve pour nommer les trois fabriques, sans changement de logique, d'assertion ni de mutant.

## Périmètre
Plans « rappels » et « dates courtes » : champ `sources` par dépendance selon la fiche #613 (A6 : entrée avec `date_donnee: null` et `disponibilite: "lue"` ; A7 dans `calculerAlertes`). Aucune migration, aucune lecture Production, `?v=` incrémenté sur toutes les pages qui chargent un script modifié.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-inc5-rappels-dates-courtes

## Contrat attendu
- OWNER_NEXT : Guardian (revue de l'incrément 5 avant l'incrément 6).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
