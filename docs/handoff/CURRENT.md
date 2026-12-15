<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-31.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 31
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=dbd88a3b
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: contre-audit-gerant-phase-a
    classe: VERIFIED
    valeur: 409#issuecomment-7732886088
  - id: rapport-l1-l5
    classe: VERIFIED
    valeur: pull/608
---
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, phase A bis (maquettes fidèles au produit), demande distincte

Déposée le 15/12/2026 par CC. Contre-audit du gérant relayé par Guardian ([409#issuecomment-7732886088](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732886088)) : phase A partiellement validée sur la structure fonctionnelle, **GO de réalisation non accordé**, corrections demandées en **phase A bis, toujours sans code de production**.

## Contenu de la phase A bis (documentation et maquettes HTML autonomes, aucun code applicatif)
Skill `nexus-design-experience` et référentiel v1.2. Dix corrections : (1) identité : bandeau photographique réel, logo de la station et ressources graphiques réelles (`nexus-banniere-station.js`, `assets/`), par chemins relatifs ; (2) vraie finition Tempo à partir de ses composants et règles CSS réels (A1) ; (3) trois compteurs de pilotage avec pictogrammes, sans agrandir le bloc ; (4) action prioritaire plus courte, « Pourquoi cette priorité ? » replié par défaut, reprenant le tri réel du rapport L2 ; (5) urgences en cartes horizontales sur mobile, chiffres mis en valeur, couleurs de secteur et qualifications respectées ; (6) « Mes quatre piliers » devient « Pilotage opérationnel » ; (7) interventions : synthèse opérationnelle, traçabilité dans le détail, avertissement qui pèse sur la décision visible ; (8) bureau : exploiter la largeur, navigation réelle (`nexus-desktop.js`) ; (9) chargement : quatre états plus premier chargement, changement de station et changement d'utilisateur, jamais « aucune urgence » tant que l'évaluation est incomplète ; (10) maquettes dans `docs/conception/cockpit/refonte-ux/maquettes-v2/`, HTML autonome, chemins relatifs vers les ressources et feuilles de style réelles (`nexus-theme.js`, jetons `--t-*`), aucun `#hex` recopié, paramètres `?theme=jour|nuit` et `?etat=replie|deplie`, rendus mobile Nuit, mobile Jour, bureau Nuit, bureau Jour et MacBook Air (1440 × 900 utiles), données de test fictives, pseudonymisées, de même densité que le Cockpit actuel (5 urgences de domaines différents, plusieurs actions par axe, libellés longs), marquées comme données de test.
Guardian réalise les captures et la comparaison côte à côte avec Tempo (hors dépôt, Tempo montrant des données réelles). Aucun aperçu navigateur pour CC.
Périmètre interdit inchangé : moteurs, qualification des risques, priorisation, seuils, calculs, historiques ; aucune migration, aucune écriture, aucune lecture Production, aucune modification de #608 ni de #603. Restent en attente du gérant : D2 (exception monospace), les trois définitions canoniques, l'arbitrage de L2.

## Preuve des conditions de decision-26
Conditions de la decision-26 (sur request-30, rapport L1 à L5) : « produire un rapport séparé L1 à L5 citant fichier et ligne, distinguant faits et hypothèses et classant chaque constat ; ne modifier aucun code, ne lire ni interroger Production, ne réaliser aucune migration ou écriture, ne publier aucune donnée réelle ou nominative ; traiter L6 et L7 uniquement comme observations facultatives sans correction ; soumettre séparément toute correction ultérieure » : rapport livré en PR #608 (tête `80556a99b7617a431b6835d0769120507591b843`, brouillon, un seul fichier de documentation, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)). Faits et hypothèses séparés, chaque constat classé conforme, ambigu ou anomalie, fichier:ligne cités, aucun code modifié, aucune lecture Production. L6 et L7 non lus (facultatifs). Aucune correction proposée en code ; les points 2 à 5 de L2 sont renvoyés à l'arbitrage du gérant par Guardian.

## Preuve des conditions de decision-25 (mise à jour)
Mise à jour annoncée sur #409 : le relevé de 941 px de Guardian reposait sur un sélecteur erroné, ce n'est pas une régression de 4b-quinquies ; la série 4b est close par Guardian ([409#issuecomment-7732446339](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732446339)). **CLS 0 en mobile non atteint** : résidus inférieurs à 0,02 (0,008 + 0,008 à 390 px, 0,010 à 1280 en vue mobile), transférés à la phase A de la refonte (section « états de chargement »), cause à prouver par Guardian avec ses rectangles ; les hypothèses du dossier #607 ne sont pas vérifiées en navigateur.

## Preuve des conditions de decision-24 à decision-2
Inchangée par rapport à request-29 : toutes livrées ou clôturées comme déclaré (#583 à #606), Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)). request-29 (phase A, #607) n'a pas encore reçu de decision matérialisée sur le rail à ce jour.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-ux-phase-a-bis

## Contrat attendu
- OWNER_NEXT : Guardian (captures, comparaison avec Tempo, présentation au gérant).
- STOP : aucune réalisation, fusion, migration ni écriture en Production sans GO écrit du gérant.
