<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-3.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 3
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=55cbe891
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 370-fichiers
  - id: fiche-lot-1-validee
    classe: VERIFIED
    valeur: 409#issuecomment-7704857700
---
# COCKPIT-REFONTE-20261214 : incrément 1a (charte et thème), fiche validée

Déposée le 14/12/2026 par CC. Guardian a validé la fiche du lot 1 et fusionné #576 ([409#issuecomment-7704857700](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704857700)) : ordre de code 1a (charte et thème), puis 1b (groupes), puis 1c (Reveal), **une PR par incrément**.

## Réponses de Guardian reprises
- **Urgence qualifiée** (lot 1) : un écart de caisse au statut `critique` ; une rupture observée par le Stock Engine (`R-STOCK-REEL-RUPTURE`) ; un signal de risque de niveau `anomalie` ou `risque_avere` en confiance A ou B. Rien d'autre (ni R4, ni rappel en retard, ni signal C ou D). Le lot 2 remplacera ce périmètre par la règle de paliers.
- Groupe par défaut, date la plus ancienne (avec l'état de l'import Decenium en retard, `import_cadence_etat`, lecture seule : « ventes au JJ/MM, import en retard de N jours ») et formulaire de rappel : d'accord.
- Hors table : pire produit en baisse et vue d'ensemble des baisses dans Développer en résumé d'une ligne chacun ; Top ventes dans Développer en lecture secondaire (niveau 3) ; ligne d'état remplacée par la synthèse d'une phrase, même comptage.

## Dates courtes
Le correctif Dates courtes reste en file d'attente. **La partie page** (liste courte, filtre d'horizon, tri, recherche) se code en parallèle et **se fusionne sous le lot Cockpit actif**, puisqu'elle sert ses alertes (lot 2).

## Contrat attendu
- OWNER_NEXT : Guardian (revue des PR 1a, 1b, 1c).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
