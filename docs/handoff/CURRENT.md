<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-8.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 8
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=091d64a4
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 372-fichiers
  - id: 2b-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7709709093
  - id: ordre-2c
    classe: VERIFIED
    valeur: 409#issuecomment-7708564110
---
# COCKPIT-REFONTE-20261214 : lot 2, incrément 2c (rupture réelle de stock), demande distincte

Déposée le 14/12/2026 par CC. 2b est livré : #585 fusionnée (`70e806b5`), conditions de l'arbitre respectées sur pièces selon Guardian ([409#issuecomment-7709709093](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7709709093)), qui ouvre 2c.

## Contenu de 2c (arbitrages de la fiche, [7708564110](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708564110) et 7709709093)
Branchement de `R-STOCK-REEL-RUPTURE` : une carte agrégée « N références comptées à zéro », détail dépliable ; P1 si le comptage a 7 jours ou moins, sinon la même carte en Organiser, libellée « à recompter », avec la date du comptage ; lien vers `NEXUS-Stock-Localise-v1.html` ; références actives seulement ; source « Stock réel non lu » si le Stock Engine ne répond pas. Le Stock Engine est déjà en mémoire : aucune requête de plus. Épreuves : comptage à J-7 en P1, J-8 en Organiser, 9 ruptures = une seule carte.

## Preuve des conditions de decision-4
Conditions de la decision-4 (sur request-7, incrément 2b) :
- « retrait des 19 lectures sans candidat » : fait, 33 requêtes avant, 14 après sur le banc (trace jointe à #585).
- « partage de la lecture complète de products » : fait, preuve d'équivalence dans les épreuves.
- « retrait du doublon window.NexusStock seulement si le grep prouve son absence d'usage » : preuve par grep dans l'épreuve.
- « erreurs dans Cockpit seulement » : option `signalerErreur`, défaut inchangé pour Brief et Pulse.
- « lectures filtrées par site, aucune valeur modifiée, aucune écriture ni migration, tests ciblés, preuve d'équivalence, traces avant/après » : test d'isolation vert, `test_cockpit_2b_lectures_20261214.js` (33 épreuves, 9 mutants), traces dans #585.
2c ne s'étend pas sur ces conditions : sa propre demande est la présente.

## Preuve des conditions de decision-3
decision-3 bornait 2a (module de classement pur, paliers P1 à P4, périmés en P2, ordre stable) : livré par #584, recette de Guardian conforme (7709194755).

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée. Aucune migration, aucune écriture, aucune fusion ni déploiement de ma part dans 2c : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)), le gérant approuve les déploiements.

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-2c-rupture-stock

Suivant : `claude/cockpit-2d-dates-courtes`.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 2c).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
