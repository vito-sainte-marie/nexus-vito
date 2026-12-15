<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-53.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 53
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
  - id: gel-lot-r3c
    classe: VERIFIED
    valeur: 409#issuecomment-7748978631
---
# COCKPIT-REFONTE-20261214 : lot « correctifs de recette et R3c » (une seule PR brouillon)

Déposée le 15/12/2026 par CC. Décision du gérant relayée par Guardian ([409#issuecomment-7748978631](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7748978631)) : les correctifs de recette et R3c forment un seul lot, une seule PR brouillon vers `production`, branche `claude/cockpit-correctifs-r3c`, partie de `production` au commit `1bca66e2`. Réalisation sur Test uniquement ; mise en Production par GO distinct du gérant après recette de Guardian ; skill `nexus-design-experience` et référentiel v1.2 obligatoires. R4 suit dans un lot séparé. Remplace la request-52 (PR #630, branche `claude/cockpit-correctifs-recette-320-banc`) pour le périmètre ; le correctif du banc reste sur #611.

## Contenu fermé (dix points)
A. Correctifs : 1 ligne de fraîcheur (une seule mention de la date, référence du retard nommée, celle de la RPC, sans recalcul) ; 2 montant d'un signal récurrent (nommer `impact_mesure_eur` d'après la définition du moteur, plus de répétition des occurrences ; arrêt si la définition n'est pas lisible) ; 3 tuile Développer (ce que compte N, puis la période) ; 4 « Précédent » (une seule forme cohérente de 320 à 1024 px, nom accessible conservé, épreuve de géométrie à 320, 375, 390, 430, 768, 1024 px) ; 5 dédoublonnage action prioritaire / urgence : réponse seule ; 6 épreuves : fiabiliser le test du banc (attendre l'état final), mettre à jour `test_cockpit_r1_jetons_20261215.js`, sans rien affaiblir.
B. R3c : 7 C1 (la source nommée dans la ligne de fraîcheur, fondue avec le point 1) ; 8 A3 (cinq libellés arbitrés) ; 9 constante de 21 jours écrite à un seul endroit ; 10 « d'ici N jours » calculé depuis `SEUIL_PROCHE_JOURS`.

Règles : présentation seule ; aucun calcul, seuil, qualification, priorité ni règle modifiés ; champs structurés uniquement (épreuve des lectures dans les phrases à 0) ; arbitrages #618, #619, #623 respectés ; aucune migration, aucune lecture Production ; rien hors de ces dix points.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-correctifs-r3c

## Contrat attendu
- OWNER_NEXT : Guardian (recette du brouillon).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
