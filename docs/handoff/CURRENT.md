<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-22.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 22
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=b4799576
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 374-fichiers
  - id: recette-4a-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7717020328
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4a-bis (deux défauts relevés à la recette de 4a), demande distincte

Déposée le 14/12/2026 par CC. La recette de 4a en Production (`b4799576`, 375 px) est conforme sur les comptes (Agir 4, Organiser 3, Développer 5, Suivre 1, 4 urgences, 27 requêtes, CLS 0) mais Guardian relève deux défauts à corriger **avant 4b** ([409#issuecomment-7717020328](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7717020328)). 4b est suspendu et sera rebasé après la fusion de 4a-bis.

## Contenu de 4a-bis (deux corrections, aucun changement de compte)
1. **A6 absent** : `import_cadence_etat` rend `ventes.etat = en_retard` mais Développer n'affiche aucun bandeau « Recommandations issues des ventes du JJ/MM au JJ/MM, à vérifier sur la situation actuelle ». Corriger la condition et la source des dates : la période des ventes réellement utilisée par les cartes, **pas** `periode_debut/fin` de la cadence (période attendue). Épreuve avec la forme réelle de la réponse et mutant.
2. **Libellés de Développer** : les cinq cartes disent « AUJOURD'HUI » et « Échéance : Aujourd'hui », faux pour une recommandation commerciale tirée de ventes de deux semaines. Libellés demandés par Guardian : « CETTE SEMAINE · Vérifier » et « Échéance : cette semaine · Source : ventes du JJ/MM au JJ/MM ».
Garde-fous : aucune migration, aucune écriture, aucune table, aucune requête de plus, droits inchangés, comptes inchangés prouvés par test, aucun aperçu navigateur possible pour CC (déclaré non vu).

## Preuve des conditions de decision-18
Conditions de la decision-18 (sur request-21, 4b) : « 4b reste une évolution de présentation sans nouvelle règle de comptage ou de qualification, migration, écriture à l'ouverture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; la PR 4b doit être distincte, déclarer les éléments visuels non vus par CC, puis obtenir une CI verte et un contre-audit couvrant Jour/Nuit, responsive, accessibilité par qualification écrite, unicité des compteurs et CLS 0 ; aucune fusion, promotion, migration, écriture ou opération Production » : 4b n'est **pas livré** : suspendu sur ordre de Guardian (7717020328) pour passer 4a-bis d'abord ; aucune PR 4b n'est ouverte ; ces conditions s'appliqueront à la PR 4b reprise après 4a-bis. Aucune opération Production de ma part.

## Preuve des conditions de decision-17
decision-17 bornait #598 (correction de l'historique R2) : PR brouillon distincte, aucune écriture authenticated, essai Test conforme par Guardian (7716874252), aucune opération Production ; #598 non fusionnée, qualification de migration et provenance 399 vers 400 en cours d'ajout sur la même PR.

## Preuve des conditions de decision-16 à decision-2
decision-16 (4a, #597, fusionnée b4799576, recette conforme avec les deux défauts ci-dessus), decision-15 (4a-0, #596), decision-14 (inventaire #595), decision-13 (4-bis #594, non livré, à fermer avec renvoi vers 4b), decision-12 (grille #593, brouillon), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées, fusionnées par Guardian ou suspendues comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4a-bis-corrections

Suivants (une demande chacun) : reprise de `claude/cockpit-4b-presentation` après fusion, puis `claude/cockpit-4c-recette`.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit de la PR 4a-bis).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
