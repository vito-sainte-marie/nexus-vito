<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-23.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 23
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=1a1f8011
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: recette-4b-prod
    classe: VERIFIED
    valeur: 409#issuecomment-7718278945
  - id: complement-gerant-4b-bis
    classe: VERIFIED
    valeur: 409#issuecomment-7718347369
---
# COCKPIT-REFONTE-20261214 : lot 4 densité, incrément 4b-bis (quatre points de recette et complément du gérant), demande distincte

Déposée le 14/12/2026 par CC. La recette de 4b en Production (`a4ef609b`, six largeurs, Jour et Nuit) est conforme sur CLS 0, visibilité des 4 urgences, cartes cliquables et seuils de grille ; Guardian demande un court 4b-bis avant 4c ([409#issuecomment-7718278945](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7718278945)), complété par le verdict du gérant (« trop fade ») ([7718347369](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7718347369)).

## Contenu de 4b-bis
1. **Total de la synthèse** : « Vos priorités opérationnelles » = urgences + interventions (Agir) + actions à organiser (Organiser) = 9 aujourd'hui ; Développer et Suivre n'en font pas partie. Corriger le calcul et la phrase (« Vos priorités opérationnelles : 9 (4 urgences, 2 interventions, 3 actions à organiser) »), puis « Première action recommandée : … » et « Pourquoi cette action en premier ? » dépliable ; une ligne.
2. **Doublons des cartes d'urgence** : domaine et qualification une seule fois ; titre court ; titre du volet une seule fois.
3. **Premier écran bureau** : gagner au moins 130 px pour que les quatre groupes soient visibles à 1280 px ; réserve et hauteurs de carte recalculées et annoncées.
4. **Vie et ergonomie, référence `NEXUS-Tempo-v2.html` l. 164 à 184, sans nouveau style** : survol souris seulement (`@media (hover: hover) and (pointer: fine)`) : `translateY(-3px) scale(1.015)`, ombre légère, bordure à la couleur de l'élément (critique pour une urgence, couleur du groupe pour une tuile, cyan par défaut), chevron qui s'éclaire ; transition 0,2 s ; `:active` en `scale(.99)` ; `:focus-visible` cerné ; rien sous `prefers-reduced-motion: reduce`. Tuiles de groupe à la manière de Tempo (pictogramme NEXUS de 48 px, nom, compteur en grand chiffre Plex Mono, ligne d'aide courte en `--t-mid`, couleur d'accent par jetons, tuile ouverte teintée). Pictogrammes choisis dans `nexus-icones.js` avec correspondance proposée dans la PR. Montant des cartes d'urgence en 22 px au moins. Lignes d'action : survol identique, chevron qui avance de 2 px.
Contraintes inchangées : jetons `--t-*` seulement, Jour et Nuit, CLS 0 (`transform` seulement, aucun effet ne change la taille dans le flux), cibles de 44 px, aucune règle de comptage des groupes modifiée (seul le total de la synthèse change), aucune migration, écriture, table ni requête de plus, droits inchangés. Aucun aperçu navigateur possible pour CC : le visuel est déclaré non vu et Guardian mesure.

## Preuve des conditions de decision-19
Conditions de la decision-19 (sur request-22, 4a-bis) : « conserver les comptes existants ; prendre les dates dans la période de ventes réellement utilisée par les cartes ; tester la forme réelle de la réponse et un mutant ; aucune migration, écriture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; PR 4a-bis distincte, CI verte et contre-audit avant toute fusion ; aucune opération Production » : #599 distincte, comptes inchangés, dates prises sur `periode_reference_*` des cartes (jamais `ventes.periode_*`), épreuves sur la forme réelle fournie par Guardian (7717074824) avec 5 mutants, aucune migration ni requête de plus, CI verte, contre-audit et fusion par Guardian (`1a1f8011`) ; aucune opération Production de ma part.

## Preuve des conditions de decision-18
Conditions de la decision-18 (sur request-21, 4b) : « présentation sans nouvelle règle de comptage ou de qualification, migration, écriture à l'ouverture, table, requête supplémentaire, modification de droits ou affaiblissement RLS/site_id ; PR distincte, éléments visuels non vus déclarés, CI verte et contre-audit couvrant Jour/Nuit, responsive, accessibilité par qualification écrite, unicité des compteurs et CLS 0 ; aucune fusion, promotion, migration, écriture ou opération Production » : #600 distincte, éléments visuels déclarés non vus, CI verte ; le contre-audit de Guardian (recette aux six largeurs, Jour et Nuit) confirme CLS 0, les 4 urgences visibles, les seuils 700 et 1100 px et les tuiles lisibles ; **écarts constatés et reconnus** : total de la synthèse faux (15 au lieu de 9), synthèse trop longue, doublons de domaine et de qualification, premier écran trop haut (922 px au lieu de 800), d'où la présente demande. Aucune opération Production de ma part.

## Preuve des conditions de decision-17 à decision-2
decision-17 (#598, correction de l'historique R2 : essai Test puis application en Production par Guardian sur GO du gérant, fusionnée `727affb4`) ; decision-16 (4a, #597) ; decision-15 (4a-0, #596) ; decision-14 (inventaire #595) ; decision-13 (4-bis #594, fermée avec renvoi vers 4b, #600) ; decision-12 (grille #593, à ajuster par 4c après 4b-bis) ; decision-11 (3c #592) ; decision-10 (3b #591) ; decision-9 (3a #590) ; decision-8 (fiche #589) ; decision-7 (2-bis #588) ; decision-6 (2d #587) ; decision-5 (2c #586) ; decision-4 (2b #585) ; decision-3 (2a #584) ; decision-2 (fiche #583) : livrées ou clôturées comme déclaré dans les demandes précédentes. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4b-bis-vie

Suivant (une demande) : `claude/cockpit-4c-recette`, après la recette de 4b-bis par Guardian.

## Contrat attendu
- OWNER_NEXT : Guardian (contre-audit et mesure de la PR 4b-bis).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; ce GO de réalisation ne vaut pas GO de mise en Production.
