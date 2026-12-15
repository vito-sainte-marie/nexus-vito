<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-42.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 42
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
  - id: arbitrages-b3-gerant
    classe: VERIFIED
    valeur: 409#issuecomment-7735793845
  - id: audit-prod-lecture-seule
    classe: VERIFIED
    valeur: 409#issuecomment-7735736071
---
# COCKPIT-REFONTE-20261214 : lot B3, fiche de dédoublonnage Caisse signal / plan d'audit (document), demande distincte

Déposée le 15/12/2026 par CC. D5 du gérant ([409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)) : le signal du moteur prime, le plan d'audit devient une action ou un détail du même événement ; identifiant canonique d'abord ; la clé station, date, quart et poste est à vérifier, pas une garantie ; on ne fusionne jamais deux événements distincts du même quart.

## Périmètre (document seul)
Fiche de dédoublonnage : audit du mécanisme du Brief (`NEXUS-Brief-v1.html:1035-1040`) ; constat de Guardian en Production : les signaux caisse sont **par numéro de quart** (`caisse:quart:1`, `caisse:quart:2`) et leur `preuve` ne contient **aucun identifiant d'audit** : le signal est un motif récurrent, le plan un événement daté, **granularités différentes** ; proposer comment relier un signal à ses audits sans fusion abusive ; **si le moteur doit exposer les identifiants d'audit, c'est un arbitrage du gérant**, à formuler avec options sans toucher au moteur. Aucun code, aucune migration, aucune lecture Production.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction n'est faite hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 39 n'ont pas encore de decision matérialisée sur le rail. Livrés en brouillon, CI verte, sans fusion de ma part : #611 (banc), #612 (matrice B3), #613 (fiche moteur, approuvée), #614 (R1, accepté sur la voie Test), #615 (fiche B3, arbitrée, [409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)), #616 (incrément 0 du lot moteur). Lectures seules de Production faites par Guardian sur GO du gérant ([409#issuecomment-7735736071](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735736071)) ; aucune lecture ni écriture de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-fiche-dedoublonnage

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche, arbitrage du gérant sur l'exposition des identifiants d'audit).
- STOP : aucun code moteur, migration ni écriture en Production sans GO écrit du gérant.
