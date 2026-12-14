<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-14.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 14
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=137cd487
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 373-fichiers
  - id: 3b-fusionnee-conforme
    classe: VERIFIED
    valeur: 409#issuecomment-7713047553
  - id: ordre-3c
    classe: VERIFIED
    valeur: 409#issuecomment-7712971934
---
# COCKPIT-REFONTE-20261214 : lot 3, incrément 3c (geste « Traiter » via risque_traiter), demande distincte

Déposée le 14/12/2026 par CC. 3b est livré : #591 fusionnée (`b558bc2d`), recette conforme en Production ([409#issuecomment-7713047553](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713047553)) ; Guardian ouvre 3c ([7712971934](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7712971934)).

## Contenu de 3c
- Brancher la RPC existante `risque_traiter` : le geste d'écriture n'a lieu **que sur clic explicite**, avec le **motif obligatoire** et une **confirmation visible** ; droits inchangés (manager et gérant du site, bornés par la fonction et la RLS) ; aucune écriture à l'ouverture, aucune migration, aucune table ni colonne nouvelle.
- Remettre un filtre serveur borné sur les signaux : `.or('statut.eq.surveille,resolu_le.gte.<veille>')`, avec le jour de la station comme pour les rappels ; épreuve : un signal résolu il y a 3 jours n'est pas rapatrié.
- Seuil de requêtes : aucune table nouvelle et aucune lecture de données en plus (27 réelles en Production, la porte d'accès variant).

## Preuve des conditions de decision-10
Conditions de la decision-10 (sur request-13, incrément 3b) : « périmètre strictement limité à 3b en lecture seule ; lectures filtrées par site ; aucune requête supplémentaire à l'ouverture et plafond de 26 respecté ; aucune écriture, notamment displayed_at ou acknowledged_at, et aucune migration ; épreuve « aucune écriture à l'ouverture », tests et CI applicables verts avant revue ; aucune fusion, promotion ni opération Production » :
- périmètre et lecture seule : #591 ne contient que le module de lecture de l'état, les pastilles et « Traité aujourd'hui » ; rien n'écrit `displayed_at` ni `acknowledged_at` ;
- lectures filtrées par site : test d'isolation vert ;
- **requêtes : écart assumé** : le banc complet est resté à 17 requêtes et aucune table n'a été ajoutée, mais « le plafond de 26 » a été remplacé par Guardian par « aucune table nouvelle et aucune lecture de données en plus » (27 réelles, la porte d'accès variant, 7712796949) ; et **j'ai élargi deux requêtes existantes** (rappels : `.or('fait.eq.false,fait_le.gte.<veille>')` ; signaux : retrait du filtre `statut`), déclaré dans #591 et accepté par Guardian, qui a mesuré le volume en Production et demande de remettre une borne serveur sur les signaux dans 3c ;
- épreuve « aucune écriture à l'ouverture » verte, tests (66 épreuves, 28 mutants) et CI verts avant revue ;
- aucune fusion, promotion ni opération Production de ma part.
3c a sa propre demande, la présente.

## Preuve des conditions de decision-9
decision-9 bornait 3a (« À venir », « Sans échéance », aucune requête, écriture ni migration) : livré par #590, recette conforme en Production (7712796949 : 27 requêtes, même liste de tables).

## Preuve des conditions de decision-8
decision-8 bornait la fiche #589 (documentaire) et exigeait une demande distincte par incrément : faite pour chaque incrément.

## Preuve des conditions de decision-7
decision-7 bornait 2-bis : livré par #588 ; deux écarts assumés déclarés et acceptés par Guardian.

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
BRANCHE_DU_LOT: claude/cockpit-3c-gestes

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 3c).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant. Le geste d'écriture de 3c n'est exécutable que par un manager ou un gérant sur clic explicite ; aucune écriture n'est exécutée par CC, ni en test, ni en recette.
