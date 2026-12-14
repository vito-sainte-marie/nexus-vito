<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-20.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 20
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
  - id: go-test-protocole-r2
    classe: VERIFIED
    valeur: 409#issuecomment-7715509320
  - id: 4a0-conforme-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7715221780
---
# COCKPIT-REFONTE-20261214 : correction de l'historique R2 (migration de trace, scripts de correction et inverse, essai sur Test), demande distincte

Déposée le 14/12/2026 par CC. Le gérant a validé le protocole de correction de l'historique R2 : **GO de réalisation et d'essai sur Test, pas de GO Production** (il sera demandé après l'essai) ([409#issuecomment-7715509320](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7715509320)). Contexte : 4a-0 a corrigé le moteur R2 (#596, recette conforme, 7715221780) ; les quatre lignes `journal_decisions` R2 des 25 et 26/07 portent encore le montant brut.

## Contenu (une PR, brouillon, séparée de 4a)
1. Migration de schéma : table `journal_decisions_corrections` sur le modèle de `carburant_index_corrections` (trace : décision, champ, valeur avant et après, formule, périodes, CA, motif, auteur, date) ; RLS par site, lecture manager et gérant, **aucune écriture depuis l'application** (aucune politique d'insertion, de mise à jour ni de suppression pour `authenticated`).
2. Script de correction de données en une transaction : relecture des deux CA dans `products`, vérification que le montant actuel égale CA T1 moins CA T2 à 0,01 € près (sinon abandon complet), empreintes md5 avant et après, trace puis mise à jour gardée (`where id = … and impact_eur = <valeur lue>`), exactement 4 lignes modifiées, formule `baisseCAMemeDuree`.
3. Script inverse avec les mêmes contrôles d'empreinte.
4. Jeu d'essai pour Test (valeurs et identifiants **fictifs** ; les scripts acceptent la liste d'identifiants en paramètre) et mode d'emploi de l'essai (ordre, résultats attendus, requêtes de contrôle). L'essai sur Test est exécuté par Guardian.
Règle du dépôt public : aucun montant, aucun nom d'article ; la migration ne contient que les identifiants, les dates de période et la formule. **CC n'exécute rien** : ni sur Test, ni sur Production ; aucune lecture Production.

## Preuve des conditions de decision-16
Conditions de la decision-16 (sur request-19, incrément 4a) : « limiter 4a aux règles A1 à A6 et aux libellés ; libellés en commit séparé ; centraliser et tester les seuils provisoires ; documenter et tester le critère d'ancienneté ; vérifier les comptes de référence et l'absence de doublon ; **ne traiter aucun historique** ; n'ajouter aucune requête, table ou migration ; ne lire ni écrire Production ; ne fusionner, promouvoir ou déployer sous cette décision » : ces conditions bornent la PR 4a (`claude/cockpit-4a-compteurs`), qui ne contient ni historique ni migration. La présente correction de l'historique est une **PR distincte**, sur une branche distincte, et ne s'appuie pas sur la decision-16 mais sur le GO du gérant relayé par Guardian (7715509320) ; elle n'est ni dans 4a ni fusionnée avec elle. Aucune fusion ni mise en Production de ma part.

## Preuve des conditions de decision-15
decision-15 bornait 4a-0 (#596, formule R2 seule, tests, tableaux avant et après) : livré, fusionné, recette conforme en Production.

## Preuve des conditions de decision-14 à decision-2
decision-14 (inventaire #595), decision-13 (4-bis #594, non livré, suspendu), decision-12 (grille #593, brouillon), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées ou suspendues comme déclaré dans les demandes précédentes ; écarts assumés acceptés par Guardian. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/journal-decisions-correction-r2

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit, essai sur Test, puis GO Production du gérant).
- STOP : aucune exécution, aucune migration appliquée ni écriture en Production sans GO écrit du gérant ; CC ne lit ni n'écrit en base.
