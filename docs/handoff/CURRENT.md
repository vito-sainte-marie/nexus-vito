<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-55.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 55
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
  - id: r4-go
    classe: VERIFIED
    valeur: 409#issuecomment-7751645845
---
# COCKPIT-REFONTE-20261214 : lot R4 « stabilité » de Cockpit (CLS à 0, états de chargement, relecture au retour)

Déposée le 16/12/2026 par CC. GO du gérant relayé par Guardian ([409#issuecomment-7751645845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7751645845)) après le déploiement de `f74af0c6` (#631 et #632 en Production). Réalisation sur Test uniquement ; une PR brouillon vers `production`, branche `claude/cockpit-r4-stabilite`, partie de `f74af0c6` ; skill `nexus-design-experience` et référentiel v1.2 obligatoires ; mise en Production par GO distinct après recette de Guardian. R5 (animations, bulles d'aide) hors lot.

## Contenu fermé
1. CLS à 0 (mesuré jusqu'à 0,21 en mobile, jeu `montants`) : réserves de hauteur issues du contenu attendu (nombre de cartes connu ou squelette à la bonne hauteur), pas d'estimation fixe ; aucun saut quand le stock arrive après le premier rendu ; les déplacements de `ordreCorps` en bureau restent hors du premier rendu.
2. États de chargement cohérents (trois compteurs, action prioritaire, urgences, Pilotage, Agir) : squelette, contenu, puis `partial` avec la source nommée si une lecture manque ; jamais de compte final faux ; le correctif #632 et son épreuve restent intacts.
3. Relecture au retour : `pageshow` (y compris cache arrière) et `visibilitychange` vers visible, après au moins 30 s d'absence, au plus une relecture par 60 s, état `refresh` visible et discret, écran non vidé, heure de lecture mise à jour, aucune écriture.
4. Banc : jeu « mise à jour pendant l'absence » et jeu stock lent.

Épreuves exigées avec mutants : CLS par `PerformanceObserver` à 320, 390, 1280 px, Jour et Nuit, jeux 0, 5, 15, `montants`, stock lent (valeur 0, tolérance 0,01 à justifier) ; relecture après 30 s et pas avant, pas deux fois en 60 s, heure changée ; `refresh` puis retour à `ready` ; protocole de charge (12 contextes, CPU ×6) à 12 sur 12.

Règles : présentation et chargement seulement ; aucun calcul, seuil, qualification, priorité ni règle modifiés ; champs structurés seulement ; arbitrages #618, #619, #623 respectés ; aucune migration, aucune lecture Production ; fichiers touchés et pages qui les chargent déclarés.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-r4-stabilite

## Contrat attendu
- OWNER_NEXT : Guardian (recette du brouillon).
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit du gérant.
