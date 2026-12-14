<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-7.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 7
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=54e2004a
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 371-fichiers
  - id: 2a-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7709102259
  - id: ordre-2b
    classe: VERIFIED
    valeur: 409#issuecomment-7708564110
---
# COCKPIT-REFONTE-20261214 : lot 2, incrément 2b (lectures), demande distincte

Déposée le 14/12/2026 par CC. 2a est livré : #584 fusionnée (`091d64a4`), recette de Guardian conforme ([409#issuecomment-7709194755](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709194755)) ; Guardian ouvre 2b ([7709102259](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709102259)). Référence mesurée à l'ouverture de Cockpit : 43 requêtes `/rest/v1/`.

## Contenu de 2b (arbitrages de la fiche, [7708564110](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708564110))
Retrait des lectures du stock par rayon (19 requêtes, 0 candidat, aucune valeur affichée ne change) et du doublon `window.NexusStock` de `nexus-stock.js` dans Cockpit s'il n'est plus utilisé (preuve par grep) ; `products` lu une fois et partagé (lecture complète, preuve d'équivalence) ; erreurs de signaux et du journal visibles dans Cockpit seulement (Brief et Pulse : lot à part, dette tenue par Guardian). Trace avant et après du nombre de requêtes. Toute lecture filtrée par site ; aucune migration ; aucune écriture à l'ouverture.

## Preuve des conditions de decision-3
La decision-3 (APPROVED_WITH_CONDITIONS, sur request-6) borne l'incrément 2a ; ses conditions sont satisfaites et ne s'étendent pas à 2b :
- « Limiter 2a au module de classement pur et à son câblage » : respecté, #584 ne contient que `nexus-conseiller-classement.js`, son câblage dans la page et des tests (72 épreuves) ; fusionnée par Guardian.
- « paliers P1 à P4, périmés en P2, ordre stable » : respectés (recette de Guardian conforme, 7709194755 : comptes identiques, même première action, CLS 0).
- « tests ciblés » : `test_cockpit_2a_classement_20261214.js`.
- « aucune migration, écriture, fusion, promotion ou déploiement Production » : aucune de ma part ; Guardian a fusionné sur le GO permanent du gérant, le déploiement reste approuvé par le gérant.
2b a sa propre demande (la présente), sans migration ni écriture : retraits de lectures, partage d'une lecture, messages d'erreur.

## Preuve des conditions de decision-2
Limitée à la fiche #583 (documentaire) ; 2b ne s'appuie pas dessus mais sur l'ordre de Guardian relayant le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)). Aucune migration, aucune écriture, aucune fusion ni déploiement de ma part.

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-2b-lectures

Suivants : `claude/cockpit-2c-rupture-stock`, `claude/cockpit-2d-dates-courtes`.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 2b).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
