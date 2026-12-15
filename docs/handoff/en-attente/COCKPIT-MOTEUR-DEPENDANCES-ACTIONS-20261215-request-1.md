<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-MOTEUR-DEPENDANCES-ACTIONS-20261215 : le moteur expose les dépendances réelles de chaque action (lot de réalisation)

Déposée le 15/12/2026 par CC, en file d'attente, **sans réalisation**, sur arbitrage du gérant relayé par Guardian ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966), décision 1 : option 1, lot moteur indépendant).

## Objet
Chaque normaliseur du moteur (`nexus-conseiller.js`, `nexus-risques-moteur.js`, `nexus-dates-courtes-donnees.js`) ajoute un champ descriptif `sources` rempli avec ce qu'il lit déjà (source canonique, date de la donnée, date de lecture, nature, disponibilité, fraîcheur selon le référentiel applicable), sans métadonnée inventée. Aucune règle, seuil, qualification ni priorité modifiés. **Preuve exigée** : épreuve d'identité à données identiques avant et après.

## Cadre
Précédé par la fiche de conception déposée dans le lot COCKPIT-REFONTE (branche `claude/cockpit-moteur-dependances-fiche`). Aucun code moteur avant la revue de la fiche par Guardian. Aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. S'ouvre sur demande de Guardian relayant le GO du gérant.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche, puis ouverture du lot).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
