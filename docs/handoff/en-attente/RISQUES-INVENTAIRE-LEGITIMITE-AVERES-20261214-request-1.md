<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# RISQUES-INVENTAIRE-LEGITIMITE-AVERES-20261214 : Audit de légitimité des 93 risques d'inventaire « avérés » (confiance C et D, signaux anciens)

Déposée le 14/12/2026 par CC, en file d'attente, **sans réalisation**, sur demande de Guardian relayant le GO du gérant ([409#issuecomment-7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986), « lots complémentaires à inscrire au Handoff »).

## Objet
L'audit de densité du 14/12 relève 93 risques d'inventaire classés « avérés » alors que leur confiance est C ou D et que leurs signaux sont anciens. Ce lot audite leur légitimité (lecture seule, site par site), propose une règle de qualification et de péremption, et le traitement des signaux concernés. Aucune écriture ni migration sans GO distinct du gérant ; toute lecture Production exige un GO écrit et un filtre de site.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. Skill `nexus-design-experience` et référentiel v1.2 pour toute interface. S'ouvre après la clôture du lot `COCKPIT-REFONTE-20261214`, sur demande du gérant relayée par Guardian ; une fiche de conception précède tout code d'un lot significatif.

## Contrat attendu
- OWNER_NEXT : Guardian (cadrage et arbitrage métier du gérant).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
