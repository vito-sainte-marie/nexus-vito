<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-17.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 17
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
  - id: go-gerant-densite-4a0-4c
    classe: VERIFIED
    valeur: 409#issuecomment-7714151986
  - id: pause-cockpit
    classe: VERIFIED
    valeur: 409#issuecomment-7713916452
---
# COCKPIT-REFONTE-20261214 : lot 4 « densité et sélection des actions », incrément 4a-0 (inventaire des consommateurs de `impact_eur` R2, documentation)

Déposée le 14/12/2026 par CC. Fin de la pause sur Cockpit : le gérant a validé le 14/12 l'audit de densité, ses six arbitrages et la fiche de réalisation ; **GO de réalisation pour 4a-0, 4a, 4b et 4c, une PR par incrément, avec demande Handoff et contre-audit** ; ce GO ne vaut pas GO de mise en Production ([409#issuecomment-7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986)). Doctrine : les moteurs analysent, Cockpit sélectionne et oriente, les modules métier permettent d'intervenir.

## Contenu de la présente demande (4a-0, étape 1)
Inventaire de tous les consommateurs de `impact_eur` des cartes R2 (Cockpit, Brief, Pulse, Risques, Journal NEXUS, tri `PIRE_RISQUE`, écriture dans `journal_decisions`, mesures de résultats, seuils, classement), effets de la correction « CA précédent ramené à la durée actuelle, moins le CA actuel » (cas de référence : 1 146 € sur 36 jours et 261 € sur 21 jours = 407,50 € au lieu de 885 €), signalement de R3 (même calcul brut, non corrigé dans ce lot), incohérences historiques documentées sans lecture Production ni réécriture. **Documentation seule** : PR `docs/conception/cockpit/inventaire-impact-eur-r2.md`. Le code de 4a-0 (correction du moteur R2, seul changement de moteur autorisé) ne commence qu'après la publication de l'inventaire sur #409 et une demande distincte. Aucune migration, aucune écriture, aucune lecture Production.

## Lots complémentaires à inscrire, sans réalisation
Sélection commerciale sur l'enjeu de marge brute (dans le Conseiller) ; rapprochement avec le Stock Engine et la disponibilité réelle ; intervention ciblée sur les articles moteurs R4 ; audit de légitimité des 93 risques d'inventaire « avérés » (confiance C et D, signaux anciens) ; suivi de l'avancement opérationnel du manager à partir des interventions réellement effectuées. Ils seront déposés en file d'attente, sans réalisation.

## Preuve des conditions de decision-13
Conditions de la decision-13 (sur request-16, incrément 4-bis) : « limiter 4-bis au Cockpit et à son épreuve ; préserver clic explicite, motif obligatoire et confirmation visible ; aucune requête ou écriture supplémentaire ni exécution réelle de risque_traiter ; vérifier cibles 44 px, focus, Jour/Nuit, 375/1280 px, CLS 0 ; ajuster uniquement la réserve nécessaire ; aucune mutation Production, migration, fusion, promotion ou déploiement ». **4-bis n'est pas livré** : Guardian a ordonné une pause sur Cockpit avant la fin de l'incrément ([409#issuecomment-7713916452](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7713916452)) ; la PR #594 avait été ouverte en brouillon avant la pause et laissée telle quelle (tête `f6f69b25`), sans vérification complète de ces conditions (banc-fumee en cours à l'arrêt). Aucune exécution réelle de `risque_traiter`, aucune requête ni écriture ajoutée, aucune fusion ni déploiement de ma part. La reprise de densité demandée (4b) recouvre les cartes d'urgence : le sort de #594 (garder ou fermer) est laissé à Guardian.

## Preuve des conditions de decision-12
decision-12 bornait la grille de recette (documentation, #593) : un seul fichier, 72 cas, aucun code, aucune lecture ni écriture Production, cas de gestes arrêtés avant « Confirmer » ; CI verte ; la grille sera ajustée par 4c.

## Preuve des conditions de decision-11
decision-11 bornait 3c (`risque_traiter` sur clic explicite, motif obligatoire, borne serveur) : livré par #592, recette conforme en Production (7713647534).

## Preuve des conditions de decision-10 à decision-2
decision-10 (3b, #591), decision-9 (3a, #590), decision-8 (fiche #589), decision-7 (2-bis, #588), decision-6 (2d, #587), decision-5 (2c, #586), decision-4 (2b, #585), decision-3 (2a, #584), decision-2 (fiche #583) : toutes livrées, fusionnées par Guardian et vérifiées en Production ; les écarts assumés ont été déclarés dans les demandes précédentes et acceptés par Guardian. Aucune fusion ni déploiement de ma part : Guardian fusionne sur le GO permanent du gérant ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846)).

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-4a0-inventaire

Suivants (une demande chacun) : `claude/cockpit-4a0-moteur-r2`, `claude/cockpit-4a-compteurs`, `claude/cockpit-4b-presentation`, `claude/cockpit-4c-recette`.

## Contrat attendu
- OWNER_NEXT : Guardian (publication de l'inventaire, puis revue).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant ; ce GO de réalisation ne vaut pas GO de mise en Production ; aucun geste réel `risque_traiter` sans GO écrit du gérant.
