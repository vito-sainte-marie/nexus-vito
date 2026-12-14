<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-1.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 1
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=8801a42c
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 369-fichiers
---
# COCKPIT-REFONTE-20261214 : lot 0 bis, mise en sûreté de Cockpit

Déposée le 14/12/2026 par CC, sur ordre du gérant relayé par Guardian (#409, [7702420164](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7702420164), GO du 14/12/2026 à 10:29). Ouvre le lot de refonte de Cockpit ; seul le **lot 0 bis** est autorisé à ce stade.

## Source de la demande
- Audit complet remis au gérant le 14/12/2026, hors dépôt (précision de Guardian, [409#issuecomment-7702913736](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7702913736)). Il n'est pas reconstitué ici : la demande cite ce qui est dans #409, l'ordre 7702420164, qui reprend les 11 changements, les hors-périmètres et les arbitrages.
- Les arbitrages du gérant du 14/12/2026 sont ceux de la table de 7702420164, reprise ci-dessous.

## Périmètre du lot 0 bis (une PR, présentation et comportement)
| N° | Changement |
|---|---|
| 1 | Ne plus requalifier ni enregistrer les signaux de risque à l'ouverture ; lire les signaux enregistrés (comme Pulse depuis #564) et afficher `derniere_detection_le`. |
| 2 | Retirer les deux boutons qui écrivent dans `produits_appel` (« Produit d'appel, ne plus le recommander », « Je comprends, ne plus me signaler ce produit »). |
| 3 | Retirer « Gain sécurisé » et tout montant ; bouton « Noter cette décision », message « Décision notée » ; écriture dans `journal_decisions` inchangée. |
| 4 | Une décision notée ne masque l'action que pour la période de ventes où elle a été notée (`periode_reference_fin`) ; sans période, masquée comme aujourd'hui. |
| 5 | Une source vide ou en erreur ne produit jamais « Rien ne nécessite votre attention » : elle est nommée (« Ventes non lues », « Caisse non lue »…), y compris `products` vide. |
| 6 | Stock : « Chargement de l'état du stock » pendant l'attente du moteur, « indisponible » seulement sur erreur de lecture. |
| 7 | La ligne d'état ne compte plus comme urgentes les actions de la règle R4. |
| 8 | « Résultat de vos décisions » devient « Évolution observée depuis la décision », sans badge « Mesuré » ni phrase de jugement. |
| 9 | « Nouvelles, depuis votre dernière visite » devient « Sur la dernière période de ventes », avec ses dates. |
| 10 | Pensée du jour supprimée. |
| 11 | Pied de page sans nom de client ni période écrits en dur. |

## Hors périmètre
Mise en page en quatre groupes, règle de classement et R4 dans « Développer » côté moteur (lot 2), mise en retrait réversible d'un signal (lot 3), les 12 produits d'appel (script séparé après arbitrage ligne par ligne du gérant), thème Jour de Cockpit (lot 1 de la refonte, en attente de son GO).

## Contraintes
Pas de migration, pas d'écriture en Production, aucune modification de `nexus-conseiller.js` ni des moteurs, aucun privilège nouveau, aucune RLS touchée. Recette sur Test d'abord (`?diag=perf` avant et après, `nexus_risk_signals` inchangée à l'ouverture), puis en Production après le déploiement.

## Livré en amont de ce lot
#572 (en-tête de Cockpit avec photo de nuit, fusionnée `062ca568`) et #573 (badge de poste vide, brouillon) ne font pas partie du lot 0 bis.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR du lot 0 bis).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
