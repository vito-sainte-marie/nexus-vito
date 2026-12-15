<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-29.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 29
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=d6e0633e
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: chantier-refonte-ux-gerant
    classe: VERIFIED
    valeur: 409#issuecomment-7732171497
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : chantier « Cockpit, refonte UX/UI et convergence visuelle avec Tempo », phase A (audit et conception), demande distincte

Déposée le 15/12/2026 par CC. Nouveau chantier du gérant relayé par Guardian ([409#issuecomment-7732171497](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732171497)) : **phase A seulement, audit et conception, aucun code**. Il est rattaché au lot actif COCKPIT-REFONTE-20261214 (un seul lot actif) ; si le pilote ou l'arbitre veut un lot distinct, il le dira et je réorganiserai.

## Contenu de la phase A (documentation et maquettes statiques, aucun code applicatif)
Skill `nexus-design-experience` et référentiel v1.2 obligatoires ; Tempo comme référence de qualité visuelle, pas comme modèle à copier ; Cockpit reste « Piloter » et plus concis que Tempo. Livrables 1 à 8 et 10 de la consigne : audit comparatif Tempo / Cockpit sur le code déployé ; cartographie et propositions de mutualisation ; direction proposée argumentée (surfaces bleu nuit de Tempo, police monospace réservée au technique, contrastes WCAG 2.2 AA, couleurs de secteur reprises du code de Tempo, pictogrammes harmonisés) ; structure cible (bandeau, synthèse à trois compteurs, première action recommandée, urgences en cartes horizontales sur mobile, quatre piliers, actions découpées, fraîcheur compacte) ; états de chargement (quatre états distincts, squelettes de dimensions stables, CLS 0) ; mouvement ; vocabulaire (définitions canoniques de `nexus-vocabulaire.js`, aucune inventée) ; maquettes statiques mobile Nuit, mobile Jour, bureau Nuit et bureau Jour avec données de test identifiées, pseudonymes, aucun montant réel ; fichiers touchés, risques de régression, découpage en lots et mesures de référence. Le **rapport de légitimité L1 à L5** fait l'objet d'une demande séparée.
Périmètre interdit sauf arbitrage : moteurs, qualification des risques, priorisation, seuils, délégations, rôles, sources, calculs, historiques, remontées au gérant. Toute anomalie fonctionnelle trouvée est rapportée à part, pas corrigée. Aucune migration, aucune écriture, aucune requête, aucune lecture Production. Aucun aperçu navigateur possible pour CC : les mesures de référence sont citées d'après Guardian ou marquées « à mesurer par Guardian ».
Le gérant valide la phase A et donne son GO avant toute réalisation ; la réalisation passera par Test avec contre-audit avant toute demande de Production. La grille #603 est reprise comme grille de réception de ce chantier.

## Preuve des conditions de decision-25
Conditions de la decision-25 (sur request-28, 4b-sexies) : « corriger uniquement les deux régressions mobiles attribuées à 4b-quinquies ; viser CLS 0 à 390 × 844 et un bas des tuiles à 800 px au plus en vue mobile 1280 × 800 ; conserver CLS 0 en bureau, 27 requêtes au plus en mobile et 29 à 31 en bureau, sans changement de comptage, règle métier, `T.LONG`, droits, RLS, `site_id`, isolation, table, migration, permission ou écriture ; conserver les jetons `--t-*`, Jour et Nuit et les incréments 4a à 4b-quinquies ; compléter la grille #603 avant son exécution et faire contre-auditer puis remesurer » : #606 est limitée à Cockpit (diff relu par Guardian), sans lecture ni couleur nouvelle, fusionnée (`dbd88a3b`). **Non démontré à ce jour** : la cible de 800 px à 1280 × 800 en vue mobile et le CLS 0 à 390 px : CC n'a corrigé que ce qu'il a pu identifier (hauteur de titre, 17 px au plus, calculés) et a déclaré les deux causes non identifiées ; la remesure de Guardian après déploiement tranchera. **Grille #603** : non exécutée en l'état, elle sera reprise comme grille de réception du chantier de refonte (Guardian, 7732171497). Aucune opération Production de ma part.

## Preuve des conditions de decision-24 à decision-2
decision-24 (4b-quinquies, #605, `d6e0633e`, 30 requêtes en bureau acceptées par Guardian) ; decision-23 (4b-quater, #604, `6fb8b9b2`) ; decision-22 (4c, #603, brouillon) ; decision-21 (4b-ter, #602) ; decision-20 (4b-bis, #601) ; decision-19 (4a-bis, #599) ; decision-18 (4b, #600) ; decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant) ; decision-16 (4a, #597) ; decision-15 (4a-0, #596) ; decision-14 (inventaire #595) ; decision-13 (4-bis #594, fermée) ; decision-12 (grille #593, remplacée par #603) ; decision-11 (3c #592) ; decision-10 (3b #591) ; decision-9 (3a #590) ; decision-8 (fiche #589) ; decision-7 (2-bis #588) ; decision-6 (2d #587) ; decision-5 (2c #586) ; decision-4 (2b #585) ; decision-3 (2a #584) ; decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-ux-phase-a

## Contrat attendu
- OWNER_NEXT : Guardian (relecture, puis validation de la phase A par le gérant).
- STOP : aucune réalisation, fusion, migration ni écriture en Production sans GO écrit du gérant.
