<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-12.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 12
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=d51b4e9c
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 373-fichiers
  - id: fiche-lot-3-fusionnee-reponses
    classe: VERIFIED
    valeur: 409#issuecomment-7711862050
  - id: 2-bis-conforme-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7711862050
---
# COCKPIT-REFONTE-20261214 : lot 3, incrément 3a (« À venir » et « Sans échéance »), demande distincte

Déposée le 14/12/2026 par CC. Guardian a relu et fusionné la fiche du lot 3 (#589), répondu aux huit questions et autorisé 3a, 3b et 3c, une PR par incrément ; pas de 3d dans ce lot ([409#issuecomment-7711862050](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711862050)). Recette de 2-bis en Production conforme (même commentaire).

## Contenu de 3a
- Ligne repliée « À venir (N) » en fin d'Organiser, hors compte : rappels isolés à plus de 14 jours sans retard, date croissante, dix lignes puis « Voir les autres », texte et date de chaque rappel.
- Rappel sans date : « Sans échéance » (et non « Cette semaine »).
Aucune requête de plus, aucune écriture, aucune migration ; l'épreuve « aucune écriture à l'ouverture » reste verte ; 26 requêtes à l'ouverture à ne pas dépasser (nombre réel de Production).

## Preuve des conditions de decision-8
Conditions de la decision-8 (sur request-11) : « approbation limitée à la fiche documentaire de la PR #589 ; aucun code des incréments 3a à 3d avant relecture de la fiche et demande distincte pour chaque incrément ; aucune fusion, migration, écriture, promotion ou déploiement Production » :
- la fiche #589 a été relue par Guardian et fusionnée, ses huit questions tranchées (7711862050) : la relecture préalable au code est faite ;
- la présente demande est la demande distincte de 3a ; 3b et 3c auront chacune la leur avant leur code ;
- aucune migration, écriture, fusion, promotion ou déploiement de ma part ; Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Preuve des conditions de decision-7
decision-7 bornait 2-bis : livré par #588 (prochaine échéance seulement, date sur la carte de rupture), recette conforme en Production ; les deux écarts assumés (pas de « × 4 » après la lecture de Guardian, libellé de retard de Brief et Pulse) ont été déclarés dans la request-11 et acceptés par Guardian.

## Preuve des conditions de decision-6
decision-6 bornait 2d (trois alertes Dates courtes via le RPC existant) : livré par #587, recette conforme.

## Preuve des conditions de decision-5
decision-5 bornait 2c (rupture réelle sans requête de plus) : livré par #586, vérifié en réel.

## Preuve des conditions de decision-4
decision-4 bornait 2b (retraits de lectures, partage de `products`) : livré par #585, 43 requêtes avant, 25 après en réel.

## Preuve des conditions de decision-3
decision-3 bornait 2a (classement pur) : livré par #584.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée.

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-3a-a-venir

Suivants (une demande chacun) : `claude/cockpit-3b-etat`, `claude/cockpit-3c-gestes`.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 3a).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
