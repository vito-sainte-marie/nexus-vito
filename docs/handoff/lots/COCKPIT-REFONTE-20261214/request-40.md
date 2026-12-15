---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 40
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
# COCKPIT-REFONTE-20261214 : lot B3, incrément B3-1 (jeux du banc de recette, rouges d'abord), demande distincte

Déposée le 15/12/2026 par CC. **Feu vert sur Test** du gérant pour B3 (signaux, D1 à D3), en incréments, sans fusion, **en commençant par les jeux du banc, rouges d'abord** ([409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)). Libellés fixés (« Mesure ancienne, à recontrôler » pour un grave, « À recontrôler » pour un non grave) ; jour de la station et non instant du navigateur ; `audit_date` porté par B3 ; `expire` en lecture seule ([409#issuecomment-7735677906](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735677906)).

## Périmètre de B3-1 (jeux du banc et épreuves, aucun code de production)
Ajouter au banc de recette (`outils/recette/cockpit-banc/`) les jeux de la fiche #615 section 5 et les épreuves associées, **rouges d'abord** : les épreuves décrivent le comportement cible (D1 comptage : grave non résolu en Urgences et dans le total quel que soit l'âge, non grave ancien en Suivre « À recontrôler » hors total ; D2 domaines sans délai : jamais de « Mesure ancienne » sans règle canonique, première et dernière observation et durée affichées si disponibles ; D3 caisse : délai canonique de 3 jours, ancienneté ne vaut pas résolution) et **échouent** sur le code actuel, ce que la PR démontre ; aucun code de production modifié. Aucune migration, aucune lecture Production, aucun accès réel.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction n'est faite hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 39 n'ont pas encore de decision matérialisée sur le rail. Livrés en brouillon, CI verte, sans fusion de ma part : #611 (banc), #612 (matrice B3), #613 (fiche moteur, approuvée), #614 (R1, accepté sur la voie Test), #615 (fiche B3, arbitrée, [409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)), #616 (incrément 0 du lot moteur). Lectures seules de Production faites par Guardian sur GO du gérant ([409#issuecomment-7735736071](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735736071)) ; aucune lecture ni écriture de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-1-jeux-banc

## Contrat attendu
- OWNER_NEXT : Guardian (revue des jeux et des épreuves rouges).
- STOP : aucun code de production, migration ni écriture en Production sans GO écrit du gérant.
