---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 41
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
# COCKPIT-REFONTE-20261214 : lot B3, fiche de migration de la vue caisse (document), demande distincte

Déposée le 15/12/2026 par CC. D4 du gérant : **accord de principe seulement, aucun GO de migration** ([409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)) ; règle métier confirmée : **un écart validé par le manager ou le gérant compte comme traité** ([409#issuecomment-7735809139](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735809139)).

## Périmètre (document seul)
Fiche de la migration de `v_caisse_ecart_a_traiter` : nouvelle définition de « traité » côté par côté (`valide_le_piste`, `valide_le_boutique` ou `valide_le` global ; revalidation demandée après la dernière validation du côté concerné, `revalidation_requise_*_le` > `valide_le_*`, rend l'écart de nouveau non traité ; commentaire reste un motif de traitement), suppression éventuelle de la borne de 14 jours, **effets sur Cockpit, Brief et Accueil lus dans le code** (liste des pages qui lisent la vue et effet attendu sur chacune), `security_invoker=true`, simulation **avant et après sur Test** décrite, aucun dispositif de réconciliation, aucune clôture automatique du passif (la validation ne supprime ni l'écart ni son historique). Attendu en Production selon l'audit de Guardian : 2 visibles aujourd'hui, 1 après la règle, plus 1 cas à vérifier (la revalidation). **Aucune migration écrite, aucune lecture Production dans cette demande.**

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction n'est faite hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 39 n'ont pas encore de decision matérialisée sur le rail. Livrés en brouillon, CI verte, sans fusion de ma part : #611 (banc), #612 (matrice B3), #613 (fiche moteur, approuvée), #614 (R1, accepté sur la voie Test), #615 (fiche B3, arbitrée, [409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845)), #616 (incrément 0 du lot moteur). Lectures seules de Production faites par Guardian sur GO du gérant ([409#issuecomment-7735736071](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735736071)) ; aucune lecture ni écriture de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-fiche-migration-vue-caisse

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche, arbitrage distinct du gérant avant toute migration).
- STOP : aucune migration ni écriture en Production sans GO écrit du gérant.
