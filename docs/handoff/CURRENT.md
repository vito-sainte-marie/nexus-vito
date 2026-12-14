<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-21.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 21
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=2b61cd60
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 374-fichiers
  - id: 4a-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7716874252
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b (présentation), demande distincte

Déposée le 14/12/2026 par CC. 4a est livré : #597 fusionnée (`b4799576`), seuils et critère d'ancienneté acceptés ([409#issuecomment-7716874252](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7716874252)). 4b est couvert par le GO du gérant relayé par Guardian ([7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986)), une PR par incrément.

## Contenu de 4b (présentation, aucune règle de comptage nouvelle)
- Synthèse « Vos priorités opérationnelles » distinguant urgences, interventions et actions à organiser, sans répéter les compteurs des tuiles ; première action recommandée avec la justification de son rang dépliable.
- Urgences : une carte compacte entièrement cliquable par urgence (icônes de domaine NEXUS : caisse `mod-verify`, FDJ `mod-fdj`, stock `mod-scanner-stock`, Dates courtes `mod-dates-courtes`, inventaire `mod-inventaire`, carburants `mod-carburants`) ; qualification écrite, jamais la couleur seule ; montant mesuré dominant en IBM Plex Mono ; occurrences ; intervention attendue en une ligne ; le rouge ne marque que la criticité. **Toutes les urgences visibles** (une ligne sur ordinateur, deux colonnes sur téléphone, jamais de carrousel ; le plafond de trois cartes de 1b-bis disparaît). Volet de détail secondaire (justification, preuve, gestes de 3c, droits et règles de résolution inchangés).
- Les quatre tuiles reprennent l'identité graphique de Tempo ; un seul groupe ouvert à la fois ; chaque compteur en un seul endroit ; Jour et Nuit complets ; CLS 0, réserve de hauteur des urgences recalculée.
- Recouvre #594 (4-bis) : elle sera fermée avec renvoi vers 4b à l'ouverture de la PR 4b (accord de Guardian, 7714216057).
- Garde-fous : aucune migration, aucune écriture à l'ouverture, aucune table, aucune requête de plus, droits inchangés, urgences qualifiées inchangées, isolation par site verte. Aucun aperçu navigateur possible pour CC : tout ce qui est visuel sera déclaré non vu.

## Preuve des conditions de decision-17
Conditions de la decision-17 (sur request-20, correction de l'historique R2) : « PR brouillon distincte de 4a ; aucune donnée métier sensible dans le dépôt public ; RLS et site_id contre-audités ; aucune écriture authenticated ; transaction atomique gardée avec exactement quatre lignes ; inverse testé ; essai limité à Test avec données fictives ; aucune opération Production sous cette décision » : #598 est une PR brouillon distincte de 4a ; aucun montant ni nom d'article dans le dépôt ; la table de trace n'a qu'une politique SELECT par site pour manager et gérant, `revoke all` explicite, aucune écriture pour `authenticated` ; le script impose exactement quatre lignes et une mise à jour gardée par la valeur lue ; l'inverse existe ; l'essai a été fait par Guardian sur Test, données fictives, conforme de bout en bout (7716874252) ; **aucune opération Production**. Écart déclaré : #598 n'est pas encore verte (qualification de la migration et provenance 399 vers 400 en cours d'ajout par CC sur la même PR, avec les mesures de Guardian) ; elle n'est pas fusionnée et ne l'est pas par moi.

## Preuve des conditions de decision-16
decision-16 bornait 4a : #597 fusionnée par Guardian (`b4799576`) ; seuils centralisés et testés, critère d'ancienneté documenté et accepté, aucun historique, aucune migration ni requête de plus.

## Preuve des conditions de decision-15 à decision-2
decision-15 (4a-0, #596), decision-14 (inventaire #595), decision-13 (4-bis #594, non livré, à fermer avec renvoi vers 4b), decision-12 (grille #593, brouillon), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées, fusionnées par Guardian ou suspendues comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-presentation

Suivant (une demande) : `claude/cockpit-4c-recette`.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit de la PR 4b).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; ce GO de réalisation ne vaut pas GO de mise en Production.
