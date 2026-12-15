<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-46.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 46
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
  - id: convention-montants
    classe: VERIFIED
    valeur: 409#issuecomment-7738965501
---
# COCKPIT-REFONTE-20261214 : fiche « composant commun de présentation des montants » (NEXUS Design System) et planche de proposition visuelle sur le banc, documents seuls

Déposée le 15/12/2026 par CC, sur la décision du gérant relayée par Guardian ([409#issuecomment-7738965501](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7738965501)). **Voie Test, sans fusion, aucune Production.**

## Périmètre
Document `docs/conception/design-system/fiche-composant-montants.md` : inventaire des formateurs de montants existants par page (Cockpit, Tempo, Brief, Pulse, Produits, Paye, etc.), API proposée (une fonction de rendu, une classe CSS), cas limites, comportement du **montant approché** (identifiable comme tel, valeur exacte accessible au survol au bureau et à l'appui sur mobile), accessibilité (contraste AA des centimes, symbole € insécable et solidaire). Convention du gérant : partie entière en taille et graisse principales, centimes légèrement plus petits, même ligne de base, chiffres tabulaires, centimes toujours conservés pour écarts, prix, marges, stocks et montants opérationnels, abrégés (k€, M€) seulement pour les grands indicateurs de synthèse et graphiques, **jamais d'arrondi des données sources ni de calcul modifié** (ni qualifications, ni seuils, ni agrégations). **Proposition visuelle avant toute généralisation** : une planche (cas négatif, nul, décimal, grande amplitude, abrégé) à 320 et 1280 px, Jour et Nuit, rendue sur le banc. **Aucune autre page modifiée ; Cockpit n'est touché que par R3b** (composant unique, dans R3b).

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-fiche-composant-montants

## Contrat attendu
- OWNER_NEXT : Guardian (proposition visuelle, puis arbitrage du gérant).
- STOP : aucune généralisation, fusion ni modification d'une autre page sans GO écrit distinct du gérant.
