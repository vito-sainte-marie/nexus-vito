<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-25.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 25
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
  - id: recette-4b-ter-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7719842857
  - id: go-gerant-densite
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4c (grille de recette ajustée), demande distincte

Déposée le 14/12/2026 par CC. La recette de 4b-ter en Production (`c45ee65d`) est conforme (bas des tuiles à 797 px à 1280 × 800 page chargée, pictogrammes cohérents, CLS 0) et Guardian ouvre 4c ([409#issuecomment-7719842857](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7719842857)).

## Contenu de 4c (documentation seulement)
Ajuster la grille de recette du lot 4 (#593, `docs/conception/cockpit/grille-recette-lot-4.md`, brouillon) aux règles livrées de 4a à 4b-ter : total des priorités opérationnelles (urgences + interventions + actions à organiser), cartes d'urgence sans doublon et toutes visibles, volet de détail et gestes de 3c, survol (souris seulement, rien sous `prefers-reduced-motion`), pictogrammes (`mod-missions`, `mod-planning`, `mod-evolution`, `mod-radar`), bandeau A6, échéances « cette semaine » avec la source des ventes, Suivre à quatre états, Développer à 5 au plus. Largeurs 375, 390, 768, 1024, 1280 et 1440 px, Jour et Nuit ; **mesures page chargée** (une mesure prise trop tôt donnait 823 px au lieu de 797 px). Valeurs de référence de recette : fictives ou en placeholders, aucun montant réel. C'est Guardian qui exécute la grille.
Garde-fous : documentation seule, aucun code, aucune migration, aucune requête, aucune lecture Production ; aucun aperçu navigateur pour CC.

## Preuve des conditions de decision-21
Conditions de la decision-21 (sur request-24, 4b-ter) : « limiter 4b-ter aux ajustements de densité et aux pictogrammes demandés ; conserver intégralement le contenu et les règles métier ; jetons `--t-*` et illustrations existantes `mod-missions` et `mod-planning` ; aucune requête, migration, permission ni couleur en dur ; vérifier Jour et Nuit, cibles de 44 px, CLS 0 et bas des tuiles à 800 px au plus en 1280 × 800 ; soumettre au contre-audit et aux mesures de Guardian ; aucune fusion, promotion… » : #602 limitée à ces deux points, sans requête ni couleur en dur ; contre-audit et fusion par Guardian (`c45ee65d`) ; sa mesure (797 px, CLS 0 à 375, 768, 1280 et 1440 px) confirme la cible, de justesse (3 px). Aucune opération Production de ma part.

## Preuve des conditions de decision-20 à decision-2
decision-20 (4b-bis, #601, `93d7bfa6`), decision-19 (4a-bis, #599, `1a1f8011`), decision-18 (4b, #600, `a4ef609b`), decision-17 (#598, correction de l'historique R2 appliquée en Production par Guardian sur GO du gérant), decision-16 (4a, #597), decision-15 (4a-0, #596), decision-14 (inventaire #595), decision-13 (4-bis #594, fermée avec renvoi vers #600), decision-12 (grille #593, objet de la présente demande), decision-11 (3c #592), decision-10 (3b #591), decision-9 (3a #590), decision-8 (fiche #589), decision-7 (2-bis #588), decision-6 (2d #587), decision-5 (2c #586), decision-4 (2b #585), decision-3 (2a #584), decision-2 (fiche #583) : livrées ou clôturées comme déclaré. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4c-recette

## Contrat attendu
- OWNER_NEXT : Guardian (exécution de la grille de recette et contre-audit).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
