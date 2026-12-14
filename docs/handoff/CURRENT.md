<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-18.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 18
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
  - id: inventaire-fusionne
    classe: VERIFIED
    valeur: 409#issuecomment-7714415915
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4a-0 (correction du moteur R2), demande distincte

Déposée le 14/12/2026 par CC, en application de la condition de la decision-14 (« déposer une demande distincte avant toute correction du moteur R2 »). L'inventaire (#595, `fe5026d5`) est relu et fusionné par Guardian, qui ouvre le code de 4a-0 ([409#issuecomment-7714415915](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714415915)), sur le GO du gérant pour ce seul changement de moteur ([7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986)).

## Contenu de 4a-0
Corriger à la source (`nexus-conseiller.js`, un seul endroit) l'`impact_eur` de R2 : CA précédent ramené à la durée actuelle, moins le CA actuel (cas de référence : 1 146 € sur 36 jours et 261 € sur 21 jours = 407,50 €, 408 € à l'affichage, au lieu de 885 €) ; corriger aussi `produitsEnBaisse.perte` (même source, aucun consommateur hors tests, accord de Guardian) ; R3 (`gain`) signalé, non corrigé. Aucune autre règle du moteur ne change. Aucune réécriture de l'historique `journal_decisions`, aucun traitement de l'historique dans 4a-0 (lot distinct, piste a). PR avec : table avant et après des montants sur le cas de référence, effets chiffrés (moins de R2 jugées stratégiques dans Brief et Rapport, ordre changé dans le tri du moteur, dans Cockpit et dans la sélection de Pulse), nombre de lignes R2 concernées dans le code de lecture (Capital, Brief, Rapport, Tempo) et phrase exacte de l'effet sur chacune. Aucune migration, aucune écriture, aucune requête de plus, aucune lecture Production.

## Preuve des conditions de decision-14
Conditions de la decision-14 (sur request-17, inventaire) : « limiter l'incrément à docs/conception/cockpit/inventaire-impact-eur-r2.md ; inventorier les consommateurs R2 et les effets de la formule corrigée, signaler R3 sans le corriger, et documenter les incohérences historiques sans lecture ni réécriture Production ; ne modifier aucun code ni moteur ; ne réaliser aucun lot complémentaire ; déposer une demande distincte avant toute correction du moteur R2 ; aucune migration, mutation, fusion, promotion ou mise en Production » : #595 ne contient que ce fichier ; consommateurs, effets, R3 et incohérences historiques documentés sans lecture ni réécriture Production ; aucun code ni moteur modifié ; les cinq lots complémentaires ont été inscrits en file d'attente seulement, sans réalisation ; la présente est la demande distincte exigée ; aucune fusion ni mise en Production de ma part.

## Preuve des conditions de decision-13
decision-13 bornait 4-bis (#594) : non livré, suspendu par la pause de Guardian (7713916452), PR laissée en brouillon et à fermer avec renvoi vers 4b (accord de Guardian, 7714216057) ; aucune exécution réelle de `risque_traiter`.

## Preuve des conditions de decision-12
decision-12 bornait la grille de recette (#593, documentation) : livrée en brouillon, à ajuster par 4c.

## Preuve des conditions de decision-11
decision-11 bornait 3c (#592) : livré, recette conforme en Production.

## Preuve des conditions de decision-10 à decision-2
decision-10 (3b, #591), decision-9 (3a, #590), decision-8 (fiche #589), decision-7 (2-bis, #588), decision-6 (2d, #587), decision-5 (2c, #586), decision-4 (2b, #585), decision-3 (2a, #584), decision-2 (fiche #583) : toutes livrées, fusionnées par Guardian et vérifiées en Production ; écarts assumés déclarés et acceptés. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4a0-moteur-r2

Suivants (une demande chacun) : `claude/cockpit-4a-compteurs`, `claude/cockpit-4b-presentation`, `claude/cockpit-4c-recette`.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit de la PR 4a-0).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; ce GO de réalisation ne vaut pas GO de mise en Production.
