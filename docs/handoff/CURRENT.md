<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-52.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 52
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
  - id: cockpit-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7748372620
---
# COCKPIT-REFONTE-20261214 : correctifs de recette de Cockpit (post-Production), brouillon

Déposée le 15/12/2026 par CC. Cockpit est en Production (#625, commit `24790a78`, [409#issuecomment-7748372620](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7748372620)). Guardian autorise de **préparer en brouillon**, sans démarrage d'autre lot avant arbitrage du gérant : (1) « Précédent » à 320 px, le chevron recouvre la fin du nom dans « Bonjour Manager Banc » ; (2) fiabilité du test du banc #611 (compte d'urgences sous charge : jeu `quarante` 39 au lieu de 40, jeu `donnees-anciennes` 1 au lieu de 2, une passe sur trois verte). Présentation et banc seulement ; aucune règle, seuil, qualification ni calcul modifié ; aucune migration, aucune lecture Production, brouillon base `production`, sans fusion. R3c, R4, lot moteur et arrondi du Brief hors périmètre.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-correctifs-recette-320-banc

## Contrat attendu
- OWNER_NEXT : Guardian (revue du brouillon).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
