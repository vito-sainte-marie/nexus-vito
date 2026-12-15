---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 43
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
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, lot R3 (structure, ordre, compteurs, libellés de fraîcheur), réalisation sur Test, demande distincte

Déposée le 15/12/2026 par CC. **GO R3** de Guardian ([409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), voie Test, sans fusion, aucune Production ; un lot par PR brouillon, base `production`.

## Périmètre de R3 (code de production, branche `claude/cockpit-refonte-r3-structure`)
Ordre mobile de la **variante validée** (bandeau, compteurs, actualité des données, action prioritaire, Pilotage opérationnel, urgences qualifiées, actions du pilier sélectionné, informations techniques), ordre du moteur inchangé, aucune urgence masquée ; **compteurs cliquables** (Urgences vers la section Urgences, Interventions vers Agir, À organiser vers Organiser, défilement fluide compensant les barres fixes, mêmes sources et mêmes règles de comptage que les piliers, épreuve d'égalité) ; **action prioritaire compacte** (action, contexte, indicateur, échéance, « Voir le détail », « Pourquoi cette priorité ? » replié décrivant le **tri réel** palier, rang, impact, identifiant) ; **urgences façon indicateurs Tempo** avec correspondance de secteur (Caisse neutre y compris l'origine Piste, Carburant turquoise, Stock et Inventaire cuivre, FDJ violet, autres neutres) ; corrections d'affichage **C1** (nommer la source en retard, `ventes.etat` ou `stock.etat`), **A3** (cinq libellés : « aucune donnée enregistrée », « date non renseignée », « données indisponibles », « lecture impossible », « chargement en cours »), **heure de lecture** réelle dans la ligne d'actualité, **constante de 21 jours mutualisée** (valeur et périmètre inchangés, épreuve), libellé « d'ici N jours » dérivé de `SEUIL_PROCHE_JOURS` ; finitions (liens sur une même ligne de base, plus de séparateur superposé, mêmes marges latérales, aucune hauteur fixe tronquante) ; en Jour, aucun texte ambre sur `--panel-raised`. Aucun moteur, seuil, qualification, règle de priorité, source ni requête nouvelle modifiés ; aucune migration ; `?v=` incrémenté pour tout script ou feuille modifié ; banc #611 pour la recette.
**Hors périmètre de R3** : chargement et CLS (R4), mouvement et infobulles (R5), lot B3, lot moteur, migration de la vue.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-r3-structure

## Contrat attendu
- OWNER_NEXT : Guardian (recette sur le banc).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
