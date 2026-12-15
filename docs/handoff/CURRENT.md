<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-28.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 28
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=6fb8b9b2
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: recette-4b-quinquies-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7731608098
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b-sexies (deux régressions de la vue mobile), demande distincte

Déposée le 15/12/2026 par CC. La recette de Guardian en Production de 4b-quinquies (`d6e0633e`, cadre caché, volet masqué, deux passes) confirme CLS 0 en vue bureau, 27 requêtes en vue mobile, bandeau jamais affiché, et relève **deux régressions de la vue mobile, causées par 4b-quinquies** ([409#issuecomment-7731608098](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7731608098)). Guardian a accepté 30 requêtes en bureau et le temps de 3,1 s sans report des pastilles (7731528525).

## Mesures de Guardian
Bureau 1280 × 800 : prêt 3,99 s puis 3,10 s, 31 requêtes, CLS 0, bas des tuiles 711 px. Mobile 390 × 844 : prêt 2,36 s, 27 requêtes, **CLS 0,062** (0,021 avant), bas des tuiles 1181 px. Mobile 1280 × 800 : prêt 2,40 s, 27 requêtes, CLS 0, **bas des tuiles 941 px** (797 px avant le lot, cible 800 au plus).

## Contenu de 4b-sexies
1. **Vue mobile à 1280 × 800, bas des tuiles à 941 px** : `briefMini` fait 180 px de haut contre 105 en vue bureau, et `groupes-wrap` 224 px contre 100. La hauteur fixe de deux lignes du titre de synthèse posée hors vue bureau (4b-quinquies) est la cause probable pour le premier ; trouver ce qui fait passer `groupes-wrap` à 224 px. Règle de Guardian : une hauteur réservée ne doit pas coûter plus que la ligne qu'elle protège ; **réserver la hauteur réelle du texte final, pas deux lignes partout**. Cible : retrouver 800 px au plus à 1280 × 800 (797 px avant le lot).
2. **Vue mobile 390, CLS 0,062** : nouveau décalage de 0,046 à 132 ms, sources `nsk-body`, `entete-texte`, `ch-ligne` (l'en-tête bouge au premier rendu) ; les deux décalages de 0,008 sur `urgencesSection` à l'arrivée du stock restent. Cible 0.
Garde-fous : aucun changement de comptage ni de règle, aucune table, migration, permission ni écriture, **aucune requête de plus** (27 en mobile, 29 à 31 en bureau acceptés), `T.LONG` inchangé, jetons `--t-*`, Jour et Nuit, CLS 0 en vue bureau conservé, 4a à 4b-quinquies conservés. Aucun aperçu navigateur possible pour CC : tout est calculé d'après les feuilles de style et le code, déclaré non mesuré ; Guardian remesure.

## Preuve des conditions de decision-24
Conditions de la decision-24 (sur request-27, 4b-quinquies) : « implémenter sans changement de comptage ni de règle, table, migration, permission ou écriture Production ; conserver `T.LONG`, droits, RLS, `site_id`, isolation, jetons `--t-*`, Jour et Nuit ; viser CLS 0, au plus 27 requêtes et `#cockpitGroupes` prêt en moins de 3 secondes ; correction locale au Cockpit et, si `nexus-desktop.js` est modifié, déclarer toutes les pages consommatrices et exécuter leurs tests ; compléter la grille #603 avant son exécution ; contre-auditer et remesurer les vues bureau 1280 × 800 et mobile 390 × 844 ; aucune fusion, promotion ni mise en Production » : #605 a modifié `nexus-desktop.js` en le déclarant (60 pages, `?v=` relevé, noté par Guardian), sans table ni écriture, fusionnée par Guardian (`d6e0633e`) ; **mesures de Guardian** : CLS 0 en vue bureau et 27 requêtes en mobile atteints ; bureau à 29 à 31 requêtes et 3,1 s **acceptés par Guardian** (7731528525) ; **écarts non atteints, causés par mon changement** : CLS 0,062 en mobile 390 (0,021 avant) et bas des tuiles à 941 px en mobile 1280 × 800 (797 px avant) ; d'où la présente demande. La grille #603 reste à compléter avant son exécution. Aucune opération Production de ma part.

## Preuve des conditions de decision-23 à decision-2
decision-23 (4b-quater, #604, `6fb8b9b2`) ; decision-22 (4c, #603, brouillon, en attente) ; decision-21 (4b-ter, #602, `c45ee65d`) ; decision-20 (4b-bis, #601, `93d7bfa6`) ; decision-19 (4a-bis, #599, `1a1f8011`) ; decision-18 (4b, #600, `a4ef609b`) ; decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant) ; decision-16 (4a, #597) ; decision-15 (4a-0, #596) ; decision-14 (inventaire #595) ; decision-13 (4-bis #594, fermée avec renvoi vers #600) ; decision-12 (grille #593, remplacée par #603) ; decision-11 (3c #592) ; decision-10 (3b #591) ; decision-9 (3a #590) ; decision-8 (fiche #589) ; decision-7 (2-bis #588) ; decision-6 (2d #587) ; decision-5 (2c #586) ; decision-4 (2b #585) ; decision-3 (2a #584) ; decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-sexies-mobile

Suivant : compléter la grille #603 (cas de chargement en vue bureau et de vue mobile à 1280 × 800), puis exécution par Guardian.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit et remesure de la PR 4b-sexies).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
