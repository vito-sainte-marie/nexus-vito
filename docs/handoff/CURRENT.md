<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-16.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 16
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=78ed0ee4
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 374-fichiers
  - id: recette-3c-reprises
    classe: VERIFIED
    valeur: 409#issuecomment-7713647534
  - id: grille-recette-pr-593
    classe: VERIFIED
    valeur: https://github.com/vito-sainte-marie/nexus-vito/pull/593
---
# COCKPIT-REFONTE-20261214 : incrément « 4-bis » (gestes lisibles et réserve de hauteur des urgences), demande distincte

Déposée le 14/12/2026 par CC. La recette de 3c en Production est conforme sans geste confirmé, avec deux reprises à traiter ([409#issuecomment-7713647534](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713647534)) : (1) dans les cartes d'urgence, les gestes « Prendre en charge », « Déclarer une action » et « Résoudre » ressemblent à du texte mono sans contour ni fond ; (2) les cartes d'urgence ont grandi avec ces boutons : la réserve de hauteur de 1c doit suivre, CLS 0.

## Contenu de 4-bis (code, Cockpit seulement)
Donner aux gestes l'allure des boutons secondaires du référentiel v1.2 (rayon 8 px, contour, jetons `--t-*`, cibles de 44 px, focus visible), en réutilisant le composant bouton secondaire existant s'il y en a un ; vérifier et ajuster la réserve `#urgencesReserve` ; adapter l'épreuve. Aucune requête de plus, aucune écriture, aucune migration ; le comportement des gestes (clic explicite, motif obligatoire, confirmation visible) est inchangé et n'est pas touché ; aucune exécution réelle de `risque_traiter`.

## Preuve des conditions de decision-12
Conditions de la decision-12 (sur request-15, grille de recette) : « limiter le changement à docs/conception/cockpit/grille-recette-lot-4.md ; couvrir les cas numérotés, les cibles cliquables, Jour et Nuit, 375 et 1280 px, requêtes, CLS, absence d'écriture à l'ouverture ; ne réaliser aucun geste réel risque_traiter et préserver clic explicite, motif obligatoire, confirmation visible ; ne modifier aucun code, schéma, droit, RLS ou isolation ; aucune lecture ou écriture Production, migration, fusion, promotion ou déploiement » : la PR #593 ne contient que ce fichier (72 cas numérotés, placeholders, cas de gestes arrêtés avant « Confirmer », cas X11 réservé à un GO écrit du gérant), CI verte ; aucune lecture ni écriture Production, aucun code modifié. Le code de 4-bis fait l'objet de la présente demande distincte.

## Preuve des conditions de decision-11
decision-11 bornait 3c (`risque_traiter` seulement sur clic explicite avec motif obligatoire et confirmation visible, borne serveur, rien à l'ouverture) : livré par #592, recette conforme (7713647534 : boutons, boîte, motif obligatoire, aucun appel, 27 requêtes, CLS 0).

## Preuve des conditions de decision-10
decision-10 bornait 3b : livré par #591 ; écart assumé accepté.

## Preuve des conditions de decision-9
decision-9 bornait 3a : livré par #590.

## Preuve des conditions de decision-8
decision-8 bornait la fiche #589 : livrée, demande distincte par incrément faite.

## Preuve des conditions de decision-7
decision-7 bornait 2-bis : livré par #588 ; écarts acceptés.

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
BRANCHE_DU_LOT: claude/cockpit-4-bis-gestes

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR 4-bis).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; aucun geste réel `risque_traiter` sans GO écrit du gérant.
