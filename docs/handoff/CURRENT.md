<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-37.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 37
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
  - id: arbitrage-b3-gerant
    classe: VERIFIED
    valeur: 409#issuecomment-7735267249
  - id: matrice-b3
    classe: VERIFIED
    valeur: pull/612
---
# COCKPIT-REFONTE-20261214 : lot B3 séparé, fiche de réalisation (document), demande distincte

Déposée le 15/12/2026 par CC. Arbitrage métier définitif du gérant sur la matrice B3 (#612) relayé par Guardian ([409#issuecomment-7735267249](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735267249)) : **lot B3 séparé** de R3 (UX) et du lot moteur des dépendances, **fiche de réalisation d'abord, revue de Guardian avant tout code**.

## Périmètre (document seul)
Fiche de réalisation du lot B3 : (1) persistance : un risque grave non résolu reste en Urgences quel que soit son âge, avec la mention « Mesure ancienne, à recontrôler » au-delà du délai applicable ; un risque non grave devenu ancien rejoint Suivre avec le statut « À recontrôler » ; l'ancienneté seule ne prouve jamais une résolution ; première et dernière observation, historique des contrôles et décisions de résolution conservés ; (2) source canonique : pour les domaines du moteur Risques, Cockpit abandonne son délai autonome de 30 jours et consomme uniquement `s.lecture` (qualification, gravité, fraîcheur, état de résolution), aucun calcul parallèle ; (3) caisse après 14 jours : l'écart non traité ne disparaît plus (grave non résolu en Urgences, non grave ancien dans Suivre, résolu selon les règles de clôture existantes), ancienneté initiale affichée, aucun nouveau seuil de gravité ; si lever la fenêtre de 14 jours de `v_caisse_ecart_a_traiter` demande une migration, la fiche le dit avec sa justification, aucune migration sans revue ; (4) Stock et Dates courtes restent hors moteur Risques, sans disparition silencieuse d'un signal non résolu ; (5) Piste en trois familles (Caisse origine Piste, Piste relevés et index, Équipe organisation et ponctualité), sans double comptage, **périmètre voulu et non autorisation de créer des règles ni des domaines**, avec les écarts entre cette classification et l'architecture actuelle ; (6) réponses : « piliers » = Agir, Organiser, Développer, Suivre ; le statut `expire` ne crée aucun écrivain et ne doit pas faire disparaître un risque non résolu ; Cockpit lit uniquement `s.lecture`. **Recette exigée à prévoir dans la fiche** : jeux du banc de recette (risques graves au-delà de 3 jours et de 45 jours, non graves anciens, écart de caisse non traité de plus de 14 jours, ancienneté conservée après recontrôle, compteurs égaux à la lecture du moteur, aucun double comptage Caisse/Piste, règles de clôture et permissions manager/gérant inchangées, aucune disparition automatique d'un problème non résolu). **Prérequis à marquer :** la migration `20261204150000` est en « TEST UNIQUEMENT » et l'existence en Production des délais serveur cités n'est pas vérifiée ; aucune lecture Production sans GO explicite du gérant. Aucun code, aucune migration, aucune lecture Production dans cette demande.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction n'est faite dans cette demande, qui est un document ; L6 et L7 non traités.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02, repris par le lot R4) ; les request-29, 31, 32, 33, 34, 35 et 36 n'ont pas encore de decision matérialisée sur le rail. Livrés en brouillon, CI verte, sans fusion de ma part : #609 (`ab2cd7459132ebfeedb39c50b7736d98f08d0bd0`), #610 (`2951caafbf81d4f523a92ede0a25d32302f83664`), #611 (`acf570e1cad399eb6c531c853a78be2bb3411675`), #612 (matrice B3, `4fae3347289ffe6e764133d94e59f4f6c3ab143d`), #613 (`d66cb834a041048f507f702046c8c7479c068c14`). Prérequis ouvert : migration `20261204150000` en « TEST UNIQUEMENT », état des délais serveur en Production non vérifié.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-fiche-realisation

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche avant tout code).
- STOP : aucun code, migration ni écriture en Production, aucune lecture Production sans GO écrit du gérant.
