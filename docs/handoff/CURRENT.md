<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-36.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 36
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
  - id: go-realisation-test
    classe: VERIFIED
    valeur: 409#issuecomment-7734170193
  - id: banc-recette
    classe: VERIFIED
    valeur: pull/611
---
# COCKPIT-REFONTE-20261214 : refonte UX/UI de Cockpit, lot R1 (jetons), réalisation sur Test, demande distincte

Déposée le 15/12/2026 par CC. GO de réalisation sur Test ([409#issuecomment-7734170193](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734170193)) : V3 validée (#609, `ab2cd745`) comme référence graphique ; **un lot par PR brouillon, base `production`, sans fusion**. Banc de recette livré (#611, `acf570e1`) pour la recette de Guardian.

## Périmètre de R1 (jetons, code de production, branche `claude/cockpit-refonte-r1-jetons`)
Les **jetons** de Cockpit seulement : surfaces et couleurs reprises de ceux de Tempo (surfaces bleu nuit en Nuit, le Jour déjà identique), textes secondaires et contrastes calculés (WCAG 2.2 AA : 4,5:1 texte courant, 3:1 grand texte et composants) sur les jetons réels, bordures et rayons, **couleurs de secteur distinctes des qualifications** (piste turquoise, boutique cuivre, FDJ violet, reprises de Tempo), sans `#hex` recopié hors des jetons. Aucun changement de structure, d'ordre, de comptage, de moteur, de seuil, de qualification, de règle de priorité ni de source canonique ; aucune migration ; aucune requête nouvelle (comptage de requêtes inchangé : 27 mobile, 29 à 31 bureau) ; CLS non dégradé. Tout fichier de script ou de feuille modifié voit son `?v=` incrémenté sur toutes les pages qui le chargent. Test local et CI ; banc #611 pour la recette ; aucune Production.
**Hors périmètre de R1** : typographie et format des montants (R2), structure, ordre et compteurs interactifs, libellés de fraîcheur (R3), chargement et CLS (R4), mouvement et infobulles (R5).

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte, [409#issuecomment-7732697287](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7732697287)) ; aucune correction du rapport n'est faite dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (résidus sous 0,02, repris par le lot R4) ; request-29, 31, 32, 33, 34 et 35 n'ont pas encore de decision matérialisée sur le rail. Livrés depuis : #609 (V3, `ab2cd7459132ebfeedb39c50b7736d98f08d0bd0`, validée par le gérant), #610 (R0, `2951caafbf81d4f523a92ede0a25d32302f83664`, arbitré), #611 (banc, `acf570e1cad399eb6c531c853a78be2bb3411675`), tous en brouillon, CI verte, aucune fusion de ma part ([409#issuecomment-7734992734](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734992734)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-refonte-r1-jetons

## Contrat attendu
- OWNER_NEXT : Guardian (recette sur le banc, puis rapport au gérant).
- STOP : aucune fusion vers `production`, migration ni écriture en Production sans GO écrit du gérant.
