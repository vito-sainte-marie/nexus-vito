<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-27.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 27
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=c45ee65d
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: recette-4b-quater-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7722001582
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b-quinquies (CLS vue bureau, requêtes, CLS mobile), demande distincte

Déposée le 14/12/2026 par CC. La recette de Guardian en Production de 4b-quater (`6fb8b9b2`, page chargée en cadre caché) confirme les acquis (rendu sans attendre le stock, environ 2 s gagnées, bandeau absent à l'ouverture normale, photo d'en-tête dès le début, plus de vide au-dessus des urgences, bas des tuiles à 797 px) et relève quatre points ([409#issuecomment-7722001582](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7722001582)).

## Mesures de Guardian (Production, 4b-quater)
Bureau 1280 × 800 : `#cockpitGroupes` prêt à 3,07 s, 33 requêtes, CLS 0,125. Mobile 390 × 844 : 2,42 s, 28 requêtes, CLS 0,021. Mobile 1280 × 800 : 2,39 s, 28 requêtes, CLS 0,002.

## Contenu de 4b-quinquies
1. **Vue bureau, CLS 0,125** : un décalage à 135 ms dont la source est l'élément `phone` (bascule de mise en page de `nexus-desktop.js` après le premier rendu). Cible CLS 0 : la classe de vue bureau posée avant le premier rendu (lecture de `nexus_vue_bureau` dans le head). Correction **locale à Cockpit** de préférence ; si le module partagé `nexus-desktop.js` est modifié, **le déclarer**, lister toutes les pages qui le chargent et exécuter leurs tests.
2. **Vue bureau, 33 requêtes contre 28 en mobile** : identifier lesquelles sont propres à la vue bureau et si elles sont justifiées (lecture du code et du banc, sans lecture Production) ; cible 27 au plus.
3. **Vue bureau, prêt à 3,07 s** : probablement lié aux deux points précédents ; Guardian remesure.
4. **Vue mobile 390, CLS 0,021** : deux décalages de 0,009 à l'arrivée du stock (`urgencesSection`, `groupes-wrap`) ; les cases d'attente ne tiennent pas toute la hauteur ; cible 0.
Garde-fous : aucun changement de comptage ni de règle, aucune table, migration, permission ni écriture Production, droits, RLS, `site_id` et isolation par site inchangés, `T.LONG` inchangé, jetons `--t-*`, Jour et Nuit. Aucun aperçu navigateur possible pour CC : temps, requêtes réelles et CLS à la mesure de Guardian.

## Preuve des conditions de decision-23
Conditions de la decision-23 (sur request-26, 4b-quater) : implémentation sur la branche déclarée ; aucun changement de comptage ou de règle ; aucune table, migration, permission ni écriture Production ; **27 requêtes au plus** ; `T.LONG` inchangé ; droits, RLS, `site_id` et isolation inchangés ; jetons `--t-*`, Jour et Nuit et CLS 0 conservés ; correction locale au Cockpit ; faire vérifier par Guardian le rendu de `#cockpitGroupes` en moins de 3 secondes ; compléter la grille #603 avant son exécution ; aucune fusion, promotion ou mise en Production. **État déclaré** : #604 est distincte, sans table ni écriture, `T.LONG` inchangé, `nexus-skeleton.js` non modifié, fusionnée par Guardian (`6fb8b9b2`) après contre-audit. **Écarts constatés par la mesure de Guardian, non atteints** : 33 requêtes en vue bureau (cible 27 au plus), CLS 0,125 en vue bureau et 0,021 en mobile 390 (cible 0), `#cockpitGroupes` à 3,07 s en vue bureau (cible moins de 3 s) ; d'où la présente demande. Les 27 requêtes n'avaient pas été comptées en vrai par CC (déclaré dans #604). La grille #603 sera complétée après cette correction, avant son exécution. Aucune opération Production de ma part.

## Preuve des conditions de decision-22 à decision-2
decision-22 (4c, #603, brouillon, en attente) ; decision-21 (4b-ter, #602, `c45ee65d`) ; decision-20 (4b-bis, #601, `93d7bfa6`) ; decision-19 (4a-bis, #599, `1a1f8011`) ; decision-18 (4b, #600, `a4ef609b`) ; decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant) ; decision-16 (4a, #597) ; decision-15 (4a-0, #596) ; decision-14 (inventaire #595) ; decision-13 (4-bis #594, fermée avec renvoi vers #600) ; decision-12 (grille #593, remplacée par #603) ; decision-11 (3c #592) ; decision-10 (3b #591) ; decision-9 (3a #590) ; decision-8 (fiche #589) ; decision-7 (2-bis #588) ; decision-6 (2d #587) ; decision-5 (2c #586) ; decision-4 (2b #585) ; decision-3 (2a #584) ; decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-quinquies-bureau

Suivant : compléter la grille #603 (cas de chargement en vue bureau), puis exécution par Guardian.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit et remesure de la PR 4b-quinquies).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
