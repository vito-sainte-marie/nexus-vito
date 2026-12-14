<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-19.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 19
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=fe5026d5
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 374-fichiers
  - id: 4a0-fusionnee
    classe: VERIFIED
    valeur: 409#issuecomment-7715149903
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4a (compteurs et sélection, puis libellés en commit séparé), demande distincte

Déposée le 14/12/2026 par CC. 4a-0 est livré : #596 fusionnée (`2b61cd60`) ; Guardian ouvre 4a ([409#issuecomment-7715149903](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715149903)) sur le GO du gérant ([7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986)).

## Contenu de 4a (règles A1 à A6 de la consigne)
- **A1** : une urgence qualifiée est comptée une seule fois, dans le bloc des urgences ; un rappel compte dans Organiser s'il est en retard, du jour ou à 7 jours au plus ; au-delà, « À venir », hors compte.
- **A2** : Développer = 5 recommandations au plus, parmi les R2 d'au moins 100 € de baisse de chiffre d'affaires à durée égale (seuil et plafond provisoires), triées par ce montant ; libellé « baisse de chiffre d'affaires », jamais « perte » ni « marge » ; un article n'est écarté que tant qu'une décision le concernant attend sa mesure.
- **A3** : les cartes R4 quittent Cockpit, sans ligne de remplacement (elles restent dans Produits). **A4** : les cartes R3 quittent Cockpit (la meilleure progression peut alimenter le bilan de Suivre, sans devenir une tâche).
- **A5** : Suivre distingue quatre états de décision (à réexaminer : évolution mesurée inférieure ou égale à −30 %, `SEUIL_BAISSE` ; favorable ; en observation ; en attente de mesure) ; le compteur de Suivre = les décisions à réexaminer ; une mesure ancienne est dite comme telle (période du JJ/MM au JJ/MM), critère d'ancienneté proposé dans la PR ; les signaux en observation forment un espace replié par domaine, hors compte.
- **A6** : si `import_cadence_etat` donne les ventes `en_retard`, Développer écrit « Recommandations issues des ventes du JJ/MM au JJ/MM, à vérifier sur la situation actuelle », sans seuil nouveau.
- **Libellés, en commit séparé** : « Perte constatée » devient « Baisse de chiffre d'affaires » pour R2 ; pas de « + » devant une baisse dans le Journal ; le Centre d'Intelligence dit « baisse de chiffre d'affaires à durée égale », jamais « perte ».
Comptes attendus avec les données du 14/12 (à confirmer par les tests) : urgences 4, Agir 4, Organiser 3, Développer 5 au plus, Suivre 1. Aucune migration, aucune écriture, aucune table nouvelle, aucune requête de plus, aucune lecture Production ; urgences qualifiées inchangées, isolation par site verte. **Aucun traitement de l'historique** (Guardian : n'écrire rien pour l'historique avant sa consigne).

## Preuve des conditions de decision-15
Conditions de la decision-15 (sur request-18, 4a-0) : « limiter le changement à la formule R2 dans nexus-conseiller.js et à produitsEnBaisse.perte issue de la même source ; conserver R3 inchangé ; ajouter les tests du cas de référence avec 407,50 € calculés et 408 € affichés ; documenter dans la PR les tableaux avant/après, les effets chiffrés et les consommateurs Capital, Brief, Rapport et Tempo ; ne lire ni réécrire journal_decisions en Production ; aucune migration, mutation, fusion, promotion ou mise en Production » : #596 ne touche que `nexus-conseiller.js` (fonction `baisseCAMemeDuree`), son test (41 épreuves, 8 mutants) et des `?v=` ; R3 inchangé ; table avant et après et effets chiffrés dans la PR ; consommateurs documentés (Capital 9 + 4, Brief 3, Rapport 7, Tempo 2) ; aucune lecture ni écriture de `journal_decisions` en Production de ma part (la lecture Production de vérification a été faite par Guardian sous GO) ; aucune fusion ni mise en Production de ma part. Le contre-audit de Guardian a relu le diff et fusionné.

## Preuve des conditions de decision-14
decision-14 bornait l'inventaire (#595, documentation) : livré et fusionné ; la demande distincte exigée pour le moteur R2 était la request-18.

## Preuve des conditions de decision-13
decision-13 bornait 4-bis (#594) : non livré, suspendu par la pause de Guardian (7713916452) ; #594 sera fermée avec renvoi vers 4b (accord 7714216057).

## Preuve des conditions de decision-12
decision-12 bornait la grille de recette (#593, documentation) : brouillon, à ajuster par 4c.

## Preuve des conditions de decision-11
decision-11 bornait 3c (#592) : livré, recette conforme en Production.

## Preuve des conditions de decision-10 à decision-2
decision-10 (3b, #591), decision-9 (3a, #590), decision-8 (fiche #589), decision-7 (2-bis, #588), decision-6 (2d, #587), decision-5 (2c, #586), decision-4 (2b, #585), decision-3 (2a, #584), decision-2 (fiche #583) : toutes livrées, fusionnées par Guardian et vérifiées en Production ; écarts assumés déclarés et acceptés. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4a-compteurs

Suivants (une demande chacun) : `claude/cockpit-4b-presentation`, `claude/cockpit-4c-recette`.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit de la PR 4a).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; ce GO de réalisation ne vaut pas GO de mise en Production.
