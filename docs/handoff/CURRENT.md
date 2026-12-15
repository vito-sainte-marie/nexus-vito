<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-45.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 45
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
  - id: arbitrages-618-619
    classe: VERIFIED
    valeur: 409#issuecomment-7738290087
---
# COCKPIT-REFONTE-20261214 : fiche « droits de validation » des écarts de caisse (étape 2 de D3) et mise à jour des fiches #618 et #619 selon les arbitrages du gérant, documents seuls

Déposée le 15/12/2026 par CC, sur les arbitrages définitifs du gérant relayés par Guardian ([409#issuecomment-7738290087](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7738290087)). **Instruction et travaux sur Test uniquement, pas de GO Production, aucun code ni migration avant arbitrage du gérant.**

## Périmètre
1. **Fiche « droits de validation »** (`docs/conception/cockpit/refonte-ux/fiche-droits-validation-caisse.md`) : règle serveur proposée (seul un manager ou gérant habilité participe à la résolution ; un employé déclare, explique, justifie, ne certifie jamais ; **un manager qui a travaillé sur le quart ne certifie pas son propre écart**), fichier(s) et migration éventuelle en SQL de projet « non exécuté », garde d'interface de Verify, **conflits avec les délégations existantes avant toute réalisation**, traitement proposé des anciennes validations (non invalidées automatiquement, sort arbitré par le gérant), lecture du code de Verify et des RPC.
2. **Mise à jour de #618** selon D1 à D6 : borne retirée, côté dominant pour la qualification principale avec jeu dédié (une validation du côté dominant ne masque pas un écart distinct non traité du côté secondaire), validation globale en secours sous condition de recette avec provenance affichée, **D4 refusé dans sa forme « toute validation compte »**, `v_caisse_ecart_non_justifie` documentée et non modifiée, Brief et Accueil.
3. **Mise à jour de #619** selon D1 à D3 : regroupement visuel « Audits du quart » dans Cockpit et Brief, suppression du masquage du Brief, jamais d'addition de montants redondants ; lot moteur d'enrichissement des signaux inscrit en file d'attente.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-fiche-droits-validation

## Contrat attendu
- OWNER_NEXT : Guardian (puis arbitrage du gérant du périmètre).
- STOP : aucun code, migration, fusion ni écriture en Production sans GO écrit distinct du gérant.
