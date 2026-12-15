<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-33.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 33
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
  - id: go-realisation-test
    classe: VERIFIED
    valeur: 409#issuecomment-7734170193
  - id: rapport-l1-l5
    classe: VERIFIED
    valeur: pull/608
---
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, banc de recette (page réelle, client Supabase simulé), demande distincte

Déposée le 15/12/2026 par CC. Demandé par Guardian dans le GO de réalisation sur Test ([409#issuecomment-7734170193](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734170193)) : un **banc de recette** pour que Guardian rende la vraie page sans compte réel.

## Périmètre
Outil de recette **hors code de production** : la vraie page `NEXUS-Cockpit-v2.html` de la branche, servie avec un **client Supabase simulé** alimenté par des jeux de test, rôle manager ; un paramètre d'URL choisit le jeu : 0, 1, 5 et 15 urgences ou plus ; montants longs et décimaux, intitulés longs ; source indisponible, données anciennes, erreur de lecture ; stock lent. Méthode pour vérifier les droits par rôle (employé, manager, gérant) dans ce banc, sans donnée réelle et sans secret dans le dépôt. Rendu à 320, 375, 390 et 430 px, tablette portrait et paysage, 1440 × 900 et 1920 px, Jour et Nuit (réalisé par Guardian). Aucune migration, aucune lecture ni écriture Production, aucun accès Supabase réel, aucune modification de la page de production : le banc ne l'altère pas. Le banc ne doit pas se retrouver dans le sous-ensemble servi en Production (à vérifier : emplacement et build). Aucun aperçu navigateur pour CC.

## Preuve des conditions de decision-26
Conditions de la decision-26 (sur request-30, rapport L1 à L5) : rapport séparé, fichier et ligne cités, faits et hypothèses distingués, aucun code modifié, aucune lecture Production, L6 et L7 non traités, corrections soumises séparément : rapport livré en PR #608 (tête `80556a99b7617a431b6835d0769120507591b843`, brouillon, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)). Aucune correction n'est faite dans cette demande : R0 est un document, et toute modification métier éventuelle est renvoyée à arbitrage.

## Preuve des conditions de decision-25 et antérieures
Inchangée par rapport à request-31 : décisions 2 à 25 livrées ou clôturées comme déclaré ; resteraient non démontrés le CLS 0 mobile (résidus sous 0,02, repris par le lot R4) et le bas de tuiles de 4b-sexies, pour lesquels Guardian a retiré le point des 941 px ([409#issuecomment-7732446339](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732446339)). Les request-29 (#607) et request-31 (#609) n'ont pas encore de decision matérialisée sur le rail à ce jour ; la direction artistique V3 est validée par le gérant et le GO de réalisation sur Test est donné ([409#issuecomment-7734170193](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734170193)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-banc-recette

## Contrat attendu
- OWNER_NEXT : Guardian (recette sur le banc).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
