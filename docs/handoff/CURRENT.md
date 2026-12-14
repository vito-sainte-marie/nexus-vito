<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-10.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 10
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=180f0374
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 372-fichiers
  - id: 2d-fusionnee-reprises
    classe: VERIFIED
    valeur: 409#issuecomment-7710890506
---
# COCKPIT-REFONTE-20261214 : lot 2, incrément « 2-bis » (deux reprises de recette), demande distincte

Déposée le 14/12/2026 par CC. Guardian a fusionné 2d (#587, `28187196`) et rendu la recette de 2b et 2c en réel : 25 requêtes au lieu de 43, CLS 0, deux reprises à traiter dans une PR courte « 2-bis », puis lot 3 ([409#issuecomment-7710890506](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7710890506)).

## Contenu de 2-bis
1. La carte de rupture réelle dit la date du comptage : « 9 références comptées à zéro le 25/11 : à recompter » (« du JJ/MM au JJ/MM » si les dates varient).
2. Quatre cartes identiques « Passation de commande fournisseurs » dans Organiser : diagnostic par le code (comment les rappels deviennent des candidats) ; si ce sont des doublons du même texte au même site, regroupement en une carte « × 4 » avec détail dépliable. **Aucune suppression ni lecture en base** : aucune lecture Production n'est faite par CC sans GO écrit et filtre de site ; le diagnostic se fait sur le code et sur des données fictives.
Aucune migration, aucune écriture, aucune requête de plus.

## Preuve des conditions de decision-6
Conditions de la decision-6 (sur request-9, incrément 2d) : 2d limité aux trois alertes Dates courtes dans Cockpit seulement, via une fonction de lecture seule utilisant le RPC existant et respectant le site du compte et l'accès gestion ; seuils, classements et libellés conservés ; ni Pulse ni Brief modifiés ; ni le rappel avant passation ni la lecture de `sites.timezone` codés ; tests des seuils, des tournées annulées, de `age_jours`, de l'isolation par site. Tout cela est livré par #587 (74 épreuves, mutants aux bords) et revu par Guardian. 2-bis ne touche à aucune de ces règles : un libellé de carte de stock et le regroupement d'une carte de rappels.

## Preuve des conditions de decision-5
decision-5 bornait 2c (rupture réelle depuis le Stock Engine en mémoire, sans requête ni écriture, carte agrégée, P1 jusqu'à J-7, Organiser dès J-8) : livré par #586 et vérifié en réel par Guardian (25 requêtes, carte en Organiser).

## Preuve des conditions de decision-4
decision-4 bornait 2b (retraits de lectures, partage de `products`, erreurs nommées) : livré par #585, 43 requêtes réelles avant, 25 après.

## Preuve des conditions de decision-3
decision-3 bornait 2a (classement pur, paliers P1 à P4) : livré par #584, recette conforme.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 (documentaire) : livrée. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail de l'incrément
BRANCHE_DU_LOT: claude/cockpit-2-bis

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 2-bis).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
