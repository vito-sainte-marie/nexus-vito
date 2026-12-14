<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-13.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 13
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=413c80df
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 373-fichiers
  - id: 3a-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7712423019
  - id: reponses-fiche-lot-3
    classe: VERIFIED
    valeur: 409#issuecomment-7711862050
---
# COCKPIT-REFONTE-20261214 : lot 3, incrément 3b (pastille d'état et historique, lecture seule), demande distincte

Déposée le 14/12/2026 par CC. 3a est livré : #590 fusionnée (`137cd487`) ; Guardian ouvre 3b ([409#issuecomment-7712423019](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712423019)) dans le cadre des réponses à la fiche du lot 3 ([7711862050](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7711862050)).

## Contenu de 3b
Pastille d'état et historique sur la carte, en lecture seule, **uniquement là où une colonne existante le permet** (signaux de risque : `statut_risque`, `action_declaree_le`, `resolu_le`, `statut` ; écarts de caisse et rappels : « Résolu » via `commentaire_le` et `fait_le` ; évolution observée rattachée à la décision notée), rien ailleurs ; pas de « Vu » pour les signaux de risque ; rien n'écrit `displayed_at` ni `acknowledged_at` ; « Traité aujourd'hui (N) » en Suivre, en lecture seule sur les colonnes déjà lues, détail dépliable ; carte et détail seulement, pas de vue « Suivi ». Aucune requête de plus (26 au plus à l'ouverture, nombre réel de Production), aucune écriture, aucune migration ; l'épreuve « aucune écriture à l'ouverture » reste verte ; lectures filtrées par site.

## Preuve des conditions de decision-9
Conditions de la decision-9 (sur request-12, incrément 3a) : « périmètre strictement limité à 3a ; aucune requête supplémentaire, écriture ou migration ; épreuve « aucune écriture à l'ouverture » verte et pas plus de 26 requêtes à l'ouverture ; tests et CI applicables verts avant présentation en revue ; aucune fusion, promotion ni opération Production » :
- périmètre : #590 ne contient que « À venir (N) » et « Sans échéance » ;
- aucune requête, écriture ni migration ajoutée : le banc garde 17 lectures, l'isolation par site et « aucune écriture à l'ouverture » sont vertes ; Guardian l'a vérifié sur le diff ;
- tests (46 épreuves, 18 mutants) et CI verts avant revue ; le contrôle « artefact » absent sur la PR a été relancé par Guardian, vert ;
- aucune fusion, promotion ni opération Production de ma part.
3b a sa propre demande, la présente.

## Preuve des conditions de decision-8
decision-8 bornait la fiche #589 (documentaire) et exigeait une demande distincte par incrément après relecture : fiche fusionnée et huit questions tranchées par Guardian (7711862050) ; chaque incrément a sa demande.

## Preuve des conditions de decision-7
decision-7 bornait 2-bis ; livré par #588, deux écarts assumés déclarés dans la request-11 et acceptés par Guardian.

## Preuve des conditions de decision-6
decision-6 bornait 2d (alertes Dates courtes via le RPC existant) : livré par #587.

## Preuve des conditions de decision-5
decision-5 bornait 2c (rupture réelle sans requête de plus) : livré par #586.

## Preuve des conditions de decision-4
decision-4 bornait 2b (retraits de lectures, partage de `products`) : livré par #585.

## Preuve des conditions de decision-3
decision-3 bornait 2a (classement pur) : livré par #584.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-3b-etat

Suivant (demande distincte) : `claude/cockpit-3c-gestes`.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 3b).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
