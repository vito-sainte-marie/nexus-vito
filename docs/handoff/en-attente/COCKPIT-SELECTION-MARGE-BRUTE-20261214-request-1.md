<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-SELECTION-MARGE-BRUTE-20261214 : Sélection commerciale sur l'enjeu de marge brute (dans le Conseiller)

Déposée le 14/12/2026 par CC, en file d'attente, **sans réalisation**, sur demande de Guardian relayant le GO du gérant ([409#issuecomment-7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986), « lots complémentaires à inscrire au Handoff »).

## Objet
Aujourd'hui, la sélection des recommandations de Développer repose sur la baisse de chiffre d'affaires à durée égale (lot 4a). Ce lot étudie une sélection sur l'enjeu de **marge brute**, calculée dans le Conseiller (moteur), pour que Cockpit n'affiche que les recommandations dont l'enjeu de marge justifie l'attention du manager. À concevoir : source de la marge par article, règle de sélection, libellés (jamais « perte » tant que la marge n'est pas démontrée), effets sur les décisions notées et leur mesure.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. Skill `nexus-design-experience` et référentiel v1.2 pour toute interface. S'ouvre après la clôture du lot `COCKPIT-REFONTE-20261214`, sur demande du gérant relayée par Guardian ; une fiche de conception précède tout code d'un lot significatif.

## Contrat attendu
- OWNER_NEXT : Guardian (cadrage et arbitrage métier du gérant).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
