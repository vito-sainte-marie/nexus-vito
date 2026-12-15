<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-54.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 54
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=1bca66e2
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 376-fichiers
  - id: defaut-stock
    classe: VERIFIED
    valeur: 409#issuecomment-7749705555
---
# COCKPIT-REFONTE-20261214 : défaut produit, urgence Stock « Rupture observée » qui disparaît sans signal (lot nommé, priorité haute)

Déposée le 15/12/2026 par CC. Recette de #631 par Guardian ([409#issuecomment-7749705555](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7749705555)) : défaut de produit **antérieur au lot R3c**, reproduit dans la page elle-même (12 pages en parallèle, processeur ralenti six fois, jeu 5, lecture 40 s après le chargement) : #631 3 à 5 pages sur 12 en état `ready` avec 4 urgences au lieu de 5 ; Production 24790a78 : 6 sur 12 ; avant la refonte `dbd88a3b` : 2 sur 12. C'est toujours l'urgence Stock « Rupture observée » qui manque, alors que la ligne de fraîcheur indique « stock au 13/12 », que le compteur n'est pas marqué provisoire et que l'état final est `ready` et non `partial`. Une urgence disparaît sans signal : contraire à « aucune dissimulation des risques graves ».

## Périmètre (Test uniquement, branche depuis `origin/production` au commit `1bca66e2`)
1. **Cause**, lue dans le code avant tout correctif (course entre le moteur de stock et l'assemblage des urgences ? délai d'attente ?) ; dire si le jeu du banc peut provoquer ce cas sans que la Production le puisse.
2. **Correctif** : soit l'urgence arrive, soit la page dit que le stock n'a pas pu être pris en compte (état `partial`, compteur provisoire). Jamais un compte final faux et silencieux.
3. **Épreuve** sous ralentissement du processeur et en parallèle, avec un mutant qui réintroduit la course.

Règles : aucun calcul, seuil, qualification, priorité ni règle métier modifiés ; aucune migration, aucune lecture Production ; aucune requête hors banc ; PR brouillon base `production`, sans fusion ; mise en Production par GO distinct du gérant.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-urgence-stock-silencieuse

## Contrat attendu
- OWNER_NEXT : Guardian (recette du brouillon).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
