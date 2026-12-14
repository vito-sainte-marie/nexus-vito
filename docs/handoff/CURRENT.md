<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-15.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 15
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=b558bc2d
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 374-fichiers
  - id: 3c-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7713571205
  - id: ordre-lot-4
    classe: VERIFIED
    valeur: 409#issuecomment-7713571205
---
# COCKPIT-REFONTE-20261214 : lot 4, grille de recette de Cockpit (documentation, sans code)

Déposée le 14/12/2026 par CC sur demande de Guardian ([409#issuecomment-7713571205](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713571205)) : le lot 3 est terminé (3c, #592, fusionnée `78ed0ee4`) ; lot 4 = préparer la grille de recette de Cockpit complète, à 375 et 1280 px, Jour et Nuit, avec les cibles cliquables et les mesures (requêtes, CLS, aucune écriture à l'ouverture). Guardian l'exécutera.

## Contenu
Document `docs/conception/cockpit/grille-recette-lot-4.md` (PR de documentation seule) : cas de recette numérotés pour les lots 0 bis à 3 (en-tête, synthèse, urgences, quatre groupes, rupture réelle, Dates courtes, rappels et « À venir », pastilles d'état, « Traité aujourd'hui », gestes `risque_traiter` sans confirmation), cibles cliquables, mesures (requêtes à l'ouverture, CLS, aucune écriture à l'ouverture), Jour et Nuit, 375 et 1280 px. Aucun code, aucune lecture Production par CC, aucune écriture.

## Preuve des conditions de decision-11
Conditions de la decision-11 (sur request-14, incrément 3c) : périmètre limité à 3c ; `risque_traiter` seulement sur clic explicite avec motif obligatoire et confirmation visible ; aucune écriture à l'ouverture, migration ni modification de schéma ; droits, RLS et isolation inchangés et testés ; filtre serveur borné selon le jour de la station avec épreuve d'exclusion à J-3 ; aucune table ni lecture supplémentaire ; tests et CI verts avant revue ; aucune fusion, promotion ou opération Production. Tout est livré par #592 (76 épreuves, 22 mutants, faux client seulement, CI verte), revu et fusionné par Guardian (7713571205) : seul appel d'écriture `risque_traiter` sur confirmation, borne serveur en place, droits inchangés. Aucune fusion ni opération Production de ma part.

## Preuve des conditions de decision-10
decision-10 bornait 3b (lecture seule) : livré par #591 ; écart assumé (plafond de 26 remplacé par la règle de Guardian, deux requêtes élargies) déclaré dans la request-14 et accepté.

## Preuve des conditions de decision-9
decision-9 bornait 3a : livré par #590, recette conforme.

## Preuve des conditions de decision-8
decision-8 bornait la fiche #589 : livrée, demande distincte par incrément faite.

## Preuve des conditions de decision-7
decision-7 bornait 2-bis : livré par #588 ; deux écarts assumés acceptés.

## Preuve des conditions de decision-6
decision-6 bornait 2d : livré par #587.

## Preuve des conditions de decision-5
decision-5 bornait 2c : livré par #586.

## Preuve des conditions de decision-4
decision-4 bornait 2b : livré par #585.

## Preuve des conditions de decision-3
decision-3 bornait 2a : livré par #584.

## Preuve des conditions de decision-2
decision-2 bornait la fiche #583 : livrée. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-lot-4-recette

## Contrat attendu
- OWNER_NEXT : Guardian (exécution de la recette).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; aucun geste réel `risque_traiter` sans GO écrit du gérant.
