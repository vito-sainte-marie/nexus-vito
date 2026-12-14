<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-SUIVI-AVANCEMENT-MANAGER-20261214 : Suivi de l'avancement opérationnel du manager à partir des interventions réellement effectuées

Déposée le 14/12/2026 par CC, en file d'attente, **sans réalisation**, sur demande de Guardian relayant le GO du gérant ([409#issuecomment-7714151986](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7714151986), « lots complémentaires à inscrire au Handoff »).

## Objet
Cockpit sélectionne et oriente ; ce lot étudie un suivi de l'avancement du manager fondé sur les interventions **réellement effectuées** (gestes explicites, décisions notées, résolutions), et non sur les signaux affichés. À concevoir : sources déjà existantes (journal des décisions, états de 3b), mesure, restitution dans Suivre, sans persistance nouvelle tant que le gérant n'a pas arbitré.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. Skill `nexus-design-experience` et référentiel v1.2 pour toute interface. S'ouvre après la clôture du lot `COCKPIT-REFONTE-20261214`, sur demande du gérant relayée par Guardian ; une fiche de conception précède tout code d'un lot significatif.

## Contrat attendu
- OWNER_NEXT : Guardian (cadrage et arbitrage métier du gérant).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
