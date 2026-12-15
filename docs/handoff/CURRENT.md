<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-24.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 24
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=93d7bfa6
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: recette-4b-bis-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7719139629
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b-ter (premier écran et pictogrammes), demande distincte

Déposée le 14/12/2026 par CC. La recette de 4b-bis en Production (`93d7bfa6`) est conforme (total juste, plus de doublon, survol vu à la souris, CLS 0 aux six largeurs, cartes de 168 et 136 px mesurées) ; deux points restent, à reprendre dans un court 4b-ter avant 4c ([409#issuecomment-7719139629](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719139629)).

## Contenu de 4b-ter
1. **Premier écran à 1280 × 800** : bas des tuiles à 875 px, il manque 75 px (cible : 800 px au plus). Pistes de Guardian, sans toucher au contenu : titre de synthèse en minuscules sur une ligne au lieu de majuscules sur deux ; « Pourquoi cette action en premier ? » en lien dépliable dans la ligne de la première action, sans encadré ; ligne de fraîcheur des données sur une ligne. Recalculer la réserve et annoncer les hauteurs ; Guardian remesure.
2. **Pictogrammes** : Agir `mod-missions`, Organiser `mod-planning` (modules illustrés existants, en remplacement des tracés au trait `list-checks` et `clipboard-list`) ; rien n'est dessiné.
Garde-fous : aucun changement de contenu, de compte ni de règle ; jetons `--t-*` ; Jour et Nuit ; CLS 0 ; cibles de 44 px ; aucune requête de plus, aucune migration, droits inchangés ; aucun aperçu navigateur possible pour CC (visuel non vu, Guardian mesure).

## Preuve des conditions de decision-20
Conditions de la decision-20 (sur request-23, 4b-bis) : lues dans `docs/handoff/lots/COCKPIT-REFONTE-20261214/decision-20.md` ; #601 est une PR distincte, sans lecture ni écriture ajoutée, sans couleur en dur, fusionnée par Guardian (`93d7bfa6`) après contre-audit ; la recette de Guardian (7719139629) confirme total, doublons, survol, CLS 0 et hauteurs mesurées, et relève **deux écarts reconnus** : premier écran non atteint (875 px au lieu de 800) et pictogrammes de styles mélangés, d'où la présente demande. Aucune opération Production de ma part.

## Preuve des conditions de decision-19 à decision-2
decision-19 (4a-bis, #599, `1a1f8011`), decision-18 (4b, #600, `a4ef609b`, écarts corrigés par 4b-bis), decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant), decision-16 (4a, #597), decision-15 (4a-0, #596), decision-14 (inventaire #595), decision-13 (4-bis #594, fermée avec renvoi vers #600), decision-12 (grille #593, à ajuster par 4c), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-ter-premier-ecran

Suivant (une demande) : `claude/cockpit-4c-recette`, après la recette de 4b-ter.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit et mesure de la PR 4b-ter).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
