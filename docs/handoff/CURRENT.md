<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-9.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 9
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=70e806b5
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 372-fichiers
  - id: 2c-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7710307698
  - id: ordre-2d
    classe: VERIFIED
    valeur: 409#issuecomment-7708564110
---
# COCKPIT-REFONTE-20261214 : lot 2, incrément 2d (trois alertes Dates courtes), demande distincte

Déposée le 14/12/2026 par CC. 2c est livré : #586 fusionnée (`180f0374`), validations (deux cartes pour des comptages mêlés, « du JJ/MM au JJ/MM ») et ouverture de 2d par Guardian ([409#issuecomment-7710307698](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7710307698)).

## Contenu de 2d (fiche [7708564110](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7708564110), demande en attente `DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214`)
Trois alertes Dates courtes, **Cockpit seulement** (aucune dans Pulse ni Brief), moteur `dates_courtes`, une seule fonction en lecture seule dans un module de données Dates courtes, via le RPC existant `dates_courtes_prevention_pertes()` (site du compte, gestion seulement ; fuseau `America/Martinique` en dur, accepté pour 2d seulement) :
- « N produits périmés à retirer ou vérifier » : P2, groupe Agir, sans urgence ;
- « N produits arrivent à date limite d'ici 14 jours » : Organiser (0 à 14 jours, périmés exclus), date la plus proche, « présence à vérifier » si le relevé du produit a plus de 7 jours (`age_jours`) ;
- « Contrôle des dates courtes à faire » : Organiser, aucune tournée terminée depuis 15 jours (« tournée terminée » = `terminee_le` renseigné et état différent de `ANNULEE`).
Aucune migration, aucune écriture ; toute lecture filtrée par site ; la RPC légère lisant `sites.timezone` est 2e, après GO de migration du gérant. Le rappel avant passation reste non codé.

## Preuve des conditions de decision-5
Conditions de la decision-5 (sur request-8, incrément 2c) :
- « implémenter uniquement R-STOCK-REEL-RUPTURE depuis le Stock Engine déjà en mémoire, sans requête supplémentaire ni écriture » : fait, une seule lecture `nexus_stock_lire_etat` partagée, banc à 14 requêtes inchangé (#586).
- « références actives, carte agrégée unique avec détail dépliable, P1 jusqu'à J-7 inclus, Organiser « à recompter » avec date dès J-8, lien Stock-Localise, repli « Stock réel non lu » » : faits ; `test_cockpit_2c_rupture_stock_20261214.js` (40 épreuves, 15 mutants).
- « couvrir J-7, J-8, neuf ruptures en une carte, indisponibilité du moteur, isolation par site » : couverts ; Guardian a validé les deux cartes pour les comptages mêlés.
- « tests et CI verts avant revue ; aucune fusion, migration, écriture ou promotion en Production » : tests verts, contrôle artefact relancé par Guardian et vert ; aucune migration ni écriture de ma part.
2d ne s'étend pas sur ces conditions : sa propre demande est la présente.

## Preuve des conditions de decision-4
decision-4 bornait 2b (retraits de lectures, partage de `products`, erreurs nommées) : livré par #585, 33 requêtes avant et 14 après sur le banc, traces jointes, isolation verte.

## Preuve des conditions de decision-3
decision-3 bornait 2a (module de classement pur, paliers P1 à P4, périmés en P2, ordre stable) : livré par #584, recette de Guardian conforme.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-2d-dates-courtes

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 2d).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
