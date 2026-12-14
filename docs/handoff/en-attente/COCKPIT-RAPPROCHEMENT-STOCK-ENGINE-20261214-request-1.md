<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-RAPPROCHEMENT-STOCK-ENGINE-20261214 : Rapprochement des recommandations avec le Stock Engine et la disponibilité réelle

Déposée le 14/12/2026 par CC, en file d'attente, **sans réalisation**, sur demande de Guardian relayant le GO du gérant ([409#issuecomment-7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986), « lots complémentaires à inscrire au Handoff »).

## Objet
Une recommandation commerciale (R2, R4) n'a de sens que si l'article est réellement disponible. Ce lot rapproche les candidats du Conseiller de l'état du Stock Engine (références actives, comptages, ruptures) pour écarter ou qualifier une recommandation sur un article indisponible. À concevoir : jointure par référence, fraîcheur du comptage, libellés, aucune lecture de plus à l'ouverture si possible.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. Skill `nexus-design-experience` et référentiel v1.2 pour toute interface. S'ouvre après la clôture du lot `COCKPIT-REFONTE-20261214`, sur demande du gérant relayée par Guardian ; une fiche de conception précède tout code d'un lot significatif.

## Contrat attendu
- OWNER_NEXT : Guardian (cadrage et arbitrage métier du gérant).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
