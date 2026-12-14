<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-11.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 11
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
  - id: 2-bis-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7711455328
  - id: ordre-fiche-lot-3
    classe: VERIFIED
    valeur: 409#issuecomment-7711455328
---
# COCKPIT-REFONTE-20261214 : lot 3, fiche (documentation, sans code)

Déposée le 14/12/2026 par CC sur demande de Guardian ([409#issuecomment-7711455328](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711455328)) : publier d'abord la fiche du lot 3 (action et suivi, sans persistance nouvelle), avant de coder. 2-bis est livré : #588 fusionnée (`d51b4e9c`).

## Objet
Fiche de conception du lot 3 : PR #589, `docs/conception/cockpit/fiche-lot-3.md`, documentation seule. Elle inclut les arbitrages de Guardian : ligne repliée « À venir (N) » en fin d'Organiser pour les rappels isolés à plus de 14 jours, hors compte ; « Sans échéance » pour un rappel sans date. Cadre : cycle à quatre états lu sur les colonnes existantes, aucune écriture à l'ouverture, aucune migration. Aucun code avant la relecture de Guardian.

## Preuve des conditions de decision-7
Conditions de la decision-7 (sur request-10, incrément 2-bis), point par point, avec les deux écarts assumés :
- « le libellé doit afficher la date réelle du comptage, ou la plage minimale et maximale, depuis les données déjà en mémoire sans requête supplémentaire » : fait, #588, sans requête de plus.
- « le regroupement est limité aux candidats de même site et de même texte, conserve le nombre exact et rend chaque détail accessible » : **écart assumé** : le regroupement « × 4 » n'a pas été codé, parce que Guardian a lu la base (GO lecture seule du gérant) et établi que les quatre rappels forment une série à échéances distinctes, pas des doublons ([409#issuecomment-7710958708](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7710958708)) ; la reprise a été remplacée par « prochaine échéance seulement, les suivantes dans le détail », arbitrée par Guardian, qui a fusionné #588.
- « tests couvrant date unique, plage de dates, absence de regroupement entre sites ou textes différents, multiplicité et détails » : couverts par `test_cockpit_2bis_rappels_rupture_20261214.js` (47 épreuves, 20 mutants), adaptés à la reprise corrigée.
- « aucune lecture ou écriture en base, migration, suppression » : aucune de ma part ; la lecture Production a été faite par Guardian sous GO du gérant.
- « modification de Pulse ou Brief » : **écart assumé** : `normaliserRappel` étant partagé, le libellé de retard de Brief et de Pulse est passé de « Maintenant » à « En retard depuis le JJ/MM » ; je l'ai signalé dans #588 et Guardian l'a accepté ([7711455328](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711455328), point 2) ; aucun calcul n'a changé.
- « fusion, promotion ou déploiement Production » : aucun de ma part.

## Preuve des conditions de decision-6
decision-6 bornait 2d (trois alertes Dates courtes, Cockpit seulement, fonction de lecture seule via le RPC existant) : livré par #587, recette de Guardian conforme (7710942373).

## Preuve des conditions de decision-5
decision-5 bornait 2c (rupture réelle depuis le Stock Engine en mémoire) : livré par #586, vérifié en réel.

## Preuve des conditions de decision-4
decision-4 bornait 2b (retraits de lectures, partage de `products`) : livré par #585, 43 requêtes avant, 25 après en réel.

## Preuve des conditions de decision-3
decision-3 bornait 2a (classement pur) : livré par #584.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-lot-3-fiche

Incréments proposés par la fiche (une demande chacun avant leur code) : `claude/cockpit-3a-a-venir`, `claude/cockpit-3b-etat`, `claude/cockpit-3c-gestes`, `claude/cockpit-3d-alertes` (conditionnel).

## Contrat attendu
- OWNER_NEXT : Guardian (relecture de la fiche).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
