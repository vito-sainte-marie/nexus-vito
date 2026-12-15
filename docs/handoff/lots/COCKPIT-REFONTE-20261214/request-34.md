---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 34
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
# COCKPIT-REFONTE-20261214 : fiche de conception du lot moteur « dépendances des actions » (document), demande distincte

Déposée le 15/12/2026 par CC. Décision 1 du gérant sur R0 relayée par Guardian ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966)) : option 1 validée, **lot moteur indépendant, instruit séparément**, fiche de conception d'abord, **pas de code moteur avant la revue de Guardian**.

## Périmètre (document seul)
Fiche de conception : schéma du champ `sources` exposé par le moteur (par dépendance, selon ce qui est disponible : source canonique, date de la donnée, date de lecture, nature déterminante ou complémentaire, état de disponibilité, état de fraîcheur selon le référentiel applicable) ; **aucune métadonnée inventée** (un champ non lu par le moteur reste absent ou nul et est nommé comme tel) ; liste des normaliseurs touchés avec fichier:ligne ; **épreuve d'identité** : à données identiques, mêmes candidats, mêmes paliers, même ordre, mêmes montants, mêmes libellés avant et après, seul l'ajout du champ différant ; aucune règle, seuil, qualification ni priorité modifiés. Pas de code, pas de migration, aucune lecture Production.
**Rattachement au rail :** faute de pouvoir ouvrir un second lot actif (un seul lot actif), la fiche est déposée comme demande de documentation du lot actif ; le **lot moteur de réalisation** est inscrit en file d'attente (`docs/handoff/en-attente/`), sans réalisation, pour s'ouvrir sur demande de Guardian. Si l'arbitre veut un autre rattachement, il le dira.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)) ; aucune correction de code dans cette demande, qui est un document ; L6 et L7 non traités.

## Preuve des conditions de decision-25 et antérieures
Inchangée par rapport à request-32 : décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02, repris par le lot R4). Les request-29, 31, 32 et 33 n'ont pas encore de decision matérialisée sur le rail. R0 (#610, tête `2951caafbf81d4f523a92ede0a25d32302f83664`, CI verte) est livré et arbitré par le gérant ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-moteur-dependances-fiche

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche).
- STOP : aucun code moteur, fusion, migration ni écriture en Production sans GO distinct du gérant.
