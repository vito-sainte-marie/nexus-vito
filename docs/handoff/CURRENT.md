<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-39.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 39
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
  - id: go-r2
    classe: VERIFIED
    valeur: 409#issuecomment-7735586658
  - id: r1
    classe: VERIFIED
    valeur: pull/614
---
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, lot R2 (typographie et format des montants), réalisation sur Test, demande distincte

Déposée le 15/12/2026 par CC. R1 accepté sur la voie Test, sans fusion (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`) et **GO R2** de Guardian ([409#issuecomment-7735586658](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735586658)). Un lot par PR brouillon, base `production`, sans fusion ; aucune Production.

## Périmètre de R2 (code de production, branche `claude/cockpit-refonte-r2-typo-montants`)
**Typographie** de Cockpit, d'après la V3 validée : monospace réservé au technique (identifiants, SHA, diagnostics), chiffres tabulaires en police de texte, moins de majuscules espacées, tailles et graisses alignées sur Tempo, **sans réduire la taille des caractères courants**. **Format des montants et unités** selon les conventions françaises, comme Tempo : espace insécable entre le chiffre et l'unité, aucune coupure entre montant et unité, virgule décimale, séparateur de milliers, y compris les endroits formatés à la main relevés par le contrôle L5 (`NEXUS-Cockpit-v2.html:1644, 1674, 1812, 1774, 1198` ; `nexus-conseiller.js:329, 358, 987, 989` ; `nexus-risques-moteur.js:186-198`) **dans la seule mesure où ils s'affichent dans Cockpit** et sans toucher aux règles, seuils, qualifications ni calculs ; un formatage commun est préférable à une copie locale. Contrainte de Guardian : en Jour, **aucun texte ambre sur `--panel-raised`** (panneau simple ou pastille avec son `--on-*`). Aucune modification de structure, d'ordre, de comptage, de moteur, de requête ; CLS non dégradé ; tout script ou feuille modifié voit son `?v=` incrémenté sur toutes les pages qui le chargent ; banc #611 pour la recette ; aucune migration.
**Hors périmètre de R2** : structure, ordre, compteurs interactifs, libellés de fraîcheur (R3), chargement et CLS (R4), mouvement et infobulles (R5), jeton ambre partagé et `meta theme-color` (lot séparé, noté par Guardian).

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; le point L5 (formatage des montants) est repris dans R2 sans correction de règle ni de calcul.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02 ; sur le banc, 0,02 à 0,36 selon l'arrivée du stock : cible du lot R4). Les request-29, 31 à 38 n'ont pas encore de decision matérialisée sur le rail. R1 livré et accepté sur la voie Test par Guardian, géométrie identique avant et après, sans fusion ([409#issuecomment-7735586658](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735586658)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-r2-typo-montants

## Contrat attendu
- OWNER_NEXT : Guardian (recette sur le banc).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
