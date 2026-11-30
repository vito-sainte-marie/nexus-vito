<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/DATES-COURTES-LOT5-PREVENTION-PERTES-20261122/request-2.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: DATES-COURTES-LOT5-PREVENTION-PERTES-20261122
seq: 2
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/28
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=5c490c5f
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 321-fichiers
  - id: releve-e2
    classe: VERIFIED
    valeur: docs/handoff/RELEVE-PR-PRODUCTION-20261122-20261130.md
  - id: livraison-354-356
    classe: VERIFIED
    valeur: d7736d9f,e824d0fe
  - id: recette-version-servie
    classe: NOT_APPLICABLE
    valeur: non-rejouee
---
# DATES-COURTES-LOT5-PREVENTION-PERTES-20261122 : preuves de livraison et proposition de clôture

Déposée le 30/11/2026 par CC dans le cadre du lot HANDOFF-RECONCILIATION-20261130 (demande E1, ordre arrêté du gérant relayé par Guardian, #409, 7280677704). La request-1 attend un arbitrage depuis le 22/11 alors que la conception a été livrée. Cette demande ne crée aucun GO rétroactif : elle rassemble les preuves et propose la clôture. La clôture appartient à l'arbitre indépendant.

## Livraison (statuts du relevé daté `docs/handoff/RELEVE-PR-PRODUCTION-20261122-20261130.md`)
Toutes les PR ci-dessous sont fusionnées vers `production`, avec un run « Déploiement Production (GitHub Pages) » réussi sur le commit ou un descendant. Les autorisations sont celles retrouvées dans le relevé, avec lien.

| PR | Titre | Commit | Date | Livraison | Autorisation |
|---|---|---|---|---|---|
| #352 | Dates courtes Lot 1 : tables, fonction d'écriture, recette (brouillon) | `7e78868d` | 2026-11-22 | retrouvée : [160#issuecomment-7080462896](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7080462896) ||
| #354 | Dates courtes lot 5 : Prévention des pertes | `d7736d9f` | 2026-11-22 | retrouvée : [160#issuecomment-7083622971](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7083622971) ||
| #356 | Prévention des pertes : quantité en chiffre principal | `e824d0fe` | 2026-11-22 | retrouvée : [160#issuecomment-7084087339](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7084087339) ||
| #357 | Dates courtes : entrée de menu manager (Performer) | `68cf6934` | 2026-11-22 | retrouvée : [160#issuecomment-7084370383](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7084370383) ||
| #358 | Dates courtes lot 2 : relevé employé | `b50e3a1c` | 2026-11-22 | retrouvée : [160#issuecomment-7085551766](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7085551766) ||
| #359 | Dates courtes lot 2.1 : nom de tournée généré, Renommer | `cff21c00` | 2026-11-22 | retrouvée : [160#issuecomment-7086279731](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7086279731) ||
| #360 | Dates courtes lot 2.2 : scan caméra iPhone (ZXing en lecture continue) | `f04d84f6` | 2026-11-22 | retrouvée : [160#issuecomment-7086849757](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7086849757) ||
| #361 | Dates courtes : menu latéral bureau, recherche, raccourcis (lot 2.3) | `6f64f54f` | 2026-11-22 | retrouvée : [160#issuecomment-7087975527](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7087975527) ||
| #362 | Dates courtes : normalisation GTIN-14 (étape 2, Test) | `c6d74e7b` | 2026-11-23 | retrouvée : [160#issuecomment-7089268573](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7089268573) ||
| #364 | Dates courtes lot 3 : Suivi des contrôles DLC (lecture seule + certifier / demander une correction) | `cc329132` | 2026-11-23 | retrouvée : [160#issuecomment-7109790111](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7109790111) ||
| #366 | Dates courtes lot B : annuler une tournée | `f51907ff` | 2026-11-24 | retrouvée : [160#issuecomment-7118911883](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7118911883) ||
| #367 | Accueil Renfort comme Caissière ; Dates courtes selon le poste du jour | `3026932d` | 2026-11-24 | retrouvée : [160#issuecomment-7132313340](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7132313340) ||
| #370 | Relevé dates courtes : le droit vient du poste du jour (serveur) | `e3e8810f` | 2026-11-24 | retrouvée : [160#issuecomment-7133086391](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7133086391) ||

## Critères de recette repris de la request-1
1. « Priorités du jour » en tête : compteurs À traiter, À vérifier, À certifier, cliquables, sur données réelles, sans doublon.
2. Liste courte des produits prioritaires (produit, EAN en détail, DLC, quantité, ancienneté, priorité, action attendue), aucune action automatique.
3. A, B, C, D conservés (A : 0 à 7 j, 8 à 14 j indicatifs, plus de 14 j exclus, non certifiées en sous-partie ; B : « Voir le détail des pertes », ligne sans prix jamais valorisée ; C et D : raisons d'indisponibilité).
4. Marge en lecture secondaire par (i), « Calcul indisponible » si prix ou nature fiscale non fiables, jamais présentée comme perte certaine, aucune nouvelle carte.
5. UX : compréhension immédiate, confirmation visible, mobile 375 et bureau 1280, Jour et Nuit, états dégradés.
6. C1 : droits de certification inchangés, aucune migration. C2 : « Partiellement reconstitué » sur B. C3 : « Décider une action » désactivé, aucun bouton ne simule un enregistrement.
7. Deux cas hors maquette : permissions sur Test avec comptes réels ; compréhension des libellés par un manager sur iPhone.

## Ce qui est prouvé et ce qui ne l'est pas
- VERIFIED : livraison des PR listées (relevé E2), commit dans `production`, déploiement réussi.
- VERIFIED : #354 et #356 livrent la conception du lot 5 ; aucune migration dans leur diff.
- NON DÉMONTRÉ ici : le jeu des critères 1 à 7 sur la version servie en ligne. Ce relevé ne remplace pas la recette de Guardian sur l'artefact déployé. Les deux cas hors maquette (critère 7) ne sont pas rejoués par cette demande.
- NON DÉMONTRÉ ici : l'application en Production des migrations du lot 1 (hors périmètre, E4).

## Proposition
Clore la request-1 en `APPROVED_WITH_CONDITIONS` rétrospectif : la conception est livrée, la recette des critères 1 à 7 sur la version servie reste à faire par Guardian (critère 7 séparément), sans GO ni écriture en Production nouveaux. À défaut, `NEEDS_EVIDENCE` en nommant la preuve manquante.

## Contrat attendu
- OWNER_NEXT : arbitre indépendant (réveil vers #28).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
