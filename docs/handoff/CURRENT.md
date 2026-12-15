<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-26.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 26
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
  - id: defaut-chargement-gerant
    classe: VERIFIED
    valeur: 409#issuecomment-7720025141
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b-quater (défaut de chargement en vue bureau), demande distincte

Déposée le 14/12/2026 par CC. Le gérant a signalé un défaut de chargement en vue bureau (capture à l'appui), reproduit et mesuré par Guardian en Production (`c45ee65d`) ; il demande un 4b-quater avant l'exécution de 4c ([409#issuecomment-7720025141](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7720025141)). La PR 4c (#603, documentation) est ouverte et en attente.

## Causes mesurées par Guardian
Bandeau « Le chargement est plus long que prévu… » présent à presque chaque ouverture (`nexus-skeleton.js`, `T.LONG` = 5000 ms, Cockpit prêt à 5,6 s, bandeau à 5,3 s) ; chaîne de requêtes en série (`rpc/nexus_stock_lire_etat` 3,5 s finissant à 4,4 s, puis signaux, services, horaires) dont le rendu des groupes dépend ; bandeau inséré avant `#cockpitGroupes`, donc contre l'en-tête en vue bureau ; vide d'environ 300 px entre la ligne de fraîcheur et « Urgences qualifiées » ; en-tête sans photo pendant le chargement ; cartes d'action écrasées en vue bureau étroite.

## Contenu de 4b-quater (cinq corrections demandées par Guardian)
1. Rendu sans attendre le Stock Engine : groupes, synthèse et urgences rendus dès que leurs lectures sont là ; carte de stock et rupture réelle complétées ensuite (état `partial`, sans décalage) ; lectures indépendantes lancées en parallèle (signaux, services, horaires). Cible mesurée par Guardian : `#cockpitGroupes` prêt en moins de 3 s, **27 requêtes au plus, aucune table nouvelle**.
2. Bandeau : emplacement fixe et réservé dans le flux (sous la synthèse, pleine largeur du contenu, une ligne, boutons à droite), jamais dans l'en-tête ni en élément de grille ; il n'apparaît que si une lecture dépasse réellement le délai. **`T.LONG` n'est pas modifié.**
3. Vide de chargement en vue bureau : réserve de la synthèse ou des urgences alignée sur le gabarit bureau.
4. Photo de l'en-tête : fond de remplacement de même cadrage ou `preload`.
5. Cartes d'action en vue bureau étroite (contenu inférieur à 700 px) : badge sur sa propre ligne.
Garde-fous : aucun changement de comptage ni de règle, aucune table nouvelle, **aucune requête de plus que les 27 actuelles**, aucune migration, droits et isolation par site inchangés, jetons `--t-*`, Jour et Nuit, CLS 0. Le code partagé `nexus-skeleton.js` touche d'autres pages : tout changement y est déclaré avec la liste des pages qui le chargent et leurs tests ; préférer un changement local à Cockpit. Aucun aperçu navigateur possible pour CC : le temps de chargement et le visuel sont déclarés non mesurés ; Guardian mesure.

## Preuve des conditions de decision-22
Conditions de la decision-22 (sur request-25, 4c) : « documentation seule ; conserver les règles métier livrées ; valeurs fictives ou placeholders uniquement ; mesures après chargement complet ; aucun code, requête, migration, permission, donnée, lecture Production, fusion, promotion, déploiement ou écriture Production » : #603 ne contient que `docs/conception/cockpit/grille-recette-lot-4.md` (111 cas, valeurs en cellules à remplir, critère d'attente page chargée en section 0) ; aucun code ni requête. **Écart déclaré** : la grille #603 ne couvre pas encore le chargement en vue bureau relevé par le gérant (bandeau, vide, photo, cartes étroites) : elle sera complétée par des cas après 4b-quater, avant exécution par Guardian. #603 n'est pas fusionnée.

## Preuve des conditions de decision-21 à decision-2
decision-21 (4b-ter, #602, `c45ee65d`), decision-20 (4b-bis, #601, `93d7bfa6`), decision-19 (4a-bis, #599, `1a1f8011`), decision-18 (4b, #600, `a4ef609b`), decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant), decision-16 (4a, #597), decision-15 (4a-0, #596), decision-14 (inventaire #595), decision-13 (4-bis #594, fermée avec renvoi vers #600), decision-12 (grille #593, remplacée par #603), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-quater-chargement

Suivant : compléter la grille #603 (cas de chargement en vue bureau), puis exécution par Guardian.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit et mesures de la PR 4b-quater).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
