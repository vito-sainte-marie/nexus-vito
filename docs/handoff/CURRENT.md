<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-35.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 35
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
  - id: arbitrages-gerant-r0
    classe: VERIFIED
    valeur: 409#issuecomment-7734807966
  - id: r0-audit
    classe: VERIFIED
    valeur: pull/610
---
# COCKPIT-REFONTE-20261214 : matrice métier B3 (ancienneté des signaux de risque par domaine), document, demande distincte

Déposée le 15/12/2026 par CC. Décision 3 du gérant sur R0 relayée par Guardian ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966)) : principe d'alignement sur le moteur Risques validé, **aucune réalisation avant la validation d'une matrice métier**, à livrer en document sur une branche à part.

## Périmètre (document seul)
Matrice par domaine (Caisse, Piste, FDJ, Stock, Inventaire, Dates courtes, Carburants), colonnes : règle appliquée aujourd'hui par le moteur Risques (fichier:ligne) ; délai et point de départ ; qualification avant expiration ; qualification après expiration ; traitement d'un risque non résolu ; conditions de requalification après contrôle ; conditions de résolution ; conséquences sur les compteurs de Cockpit. Distinguer ancienneté de l'observation, validité actuelle, persistance du risque et résolution effective : **l'expiration d'un délai ne prouve jamais une résolution** ; un problème avéré non résolu reste ouvert, visible et traçable ; historique, date de première observation et récurrences préservés ; aucun calcul parallèle dans Cockpit ; délégation manager / gérant et règles de clôture respectées. **Tout domaine où la règle actuelle n'est pas établie est signalé, jamais supposé.** Aucun code, aucune migration, aucune lecture Production.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)) ; aucune correction de code dans cette demande, qui est un document ; L6 et L7 non traités.

## Preuve des conditions de decision-25 et antérieures
Inchangée par rapport à request-32 : décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02, repris par le lot R4). Les request-29, 31, 32 et 33 n'ont pas encore de decision matérialisée sur le rail. R0 (#610, tête `2951caafbf81d4f523a92ede0a25d32302f83664`, CI verte) est livré et arbitré par le gérant ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-matrice-risques

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la matrice, validation métier par le gérant).
- STOP : aucune réalisation, fusion, migration ni écriture en Production sans GO distinct du gérant.
