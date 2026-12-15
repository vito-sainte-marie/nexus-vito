<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-32.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 32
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
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, lot R0 (audit de fraîcheur contextuelle, document), demande distincte

Déposée le 15/12/2026 par CC. GO de réalisation sur Test donné par le gérant le 15/12/2026 ([409#issuecomment-7734170193](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734170193)) : V3 validée (#609, `ab2cd745`) ; ordre mobile retenu : la variante ; découpage en lots R0 à R5, **un lot par PR brouillon, base `production`, sans fusion**, aucune fusion vers `production` sans validation distincte du gérant. Aucun moteur, seuil, qualification, règle de priorité ni source canonique modifié ; aucune migration.

## Périmètre de R0 (document, aucun code de production)
Audit de **fraîcheur contextuelle** avant tout code : (a) distinguer la fraîcheur globale de la station et la fraîcheur des sources dont chaque action dépend réellement ; (b) dire, pour chaque type d'action, de quelles sources elle dépend, **si le moteur expose ces dépendances par action**, et sinon **le documenter et demander un arbitrage** sans modification métier ; (c) vérifier le calcul du retard d'import (suite du contrôle L1) et la distinction entre heure de lecture et date de mise à jour des sources ; (d) en attendant l'arbitrage, l'avertissement global reste dans la ligne d'actualité et n'est pas répété dans les actions. Constats avec fichier:ligne, faits séparés des hypothèses, aucun montant ni nom réel. Aucune migration, aucune lecture Production, aucun code applicatif.

## Preuve des conditions de decision-26
Conditions de la decision-26 (sur request-30, rapport L1 à L5) : rapport séparé, fichier et ligne cités, faits et hypothèses distingués, aucun code modifié, aucune lecture Production, L6 et L7 non traités, corrections soumises séparément : rapport livré en PR #608 (tête `80556a99b7617a431b6835d0769120507591b843`, brouillon, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)). Aucune correction n'est faite dans cette demande : R0 est un document, et toute modification métier éventuelle est renvoyée à arbitrage.

## Preuve des conditions de decision-25 et antérieures
Inchangée par rapport à request-31 : décisions 2 à 25 livrées ou clôturées comme déclaré ; resteraient non démontrés le CLS 0 mobile (résidus sous 0,02, repris par le lot R4) et le bas de tuiles de 4b-sexies, pour lesquels Guardian a retiré le point des 941 px ([409#issuecomment-7732446339](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732446339)). Les request-29 (#607) et request-31 (#609) n'ont pas encore de decision matérialisée sur le rail à ce jour ; la direction artistique V3 est validée par le gérant et le GO de réalisation sur Test est donné ([409#issuecomment-7734170193](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734170193)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-r0-fraicheur

## Contrat attendu
- OWNER_NEXT : Guardian (relecture, présentation au gérant, arbitrage si le moteur n'expose pas les dépendances).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
