<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-EQUIPE-PONCTUALITE-20261215 : audit du domaine Équipe (organisation et ponctualité : retards, absences, prises de poste) pour Cockpit

Déposée le 15/12/2026 par CC, en file d'attente, **sans réalisation**, sur arbitrage du gérant relayé par Guardian ([409#issuecomment-7735793845](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735793845), D6).

## Objet et calendrier (instruction, pas livraison)
Inscription au Handoff au plus tard le **18/12/2026** ; **audit Équipe le 11/01/2027** ; arbitrage du gérant le **18/01/2027**. Famille « Équipe, organisation et ponctualité » : retards, absences, prises de poste, qui relèvent des RH et ne sont ni un risque financier ni une anomalie d'index. **Aucune anomalie de pointage n'est assimilée à un retard avéré ; règles de paie respectées.** Le domaine `equipe` n'est jamais émis aujourd'hui et n'a pas de délai moteur ; cinq signaux non résolus y existent en Production selon l'audit de Guardian. Aucun domaine ni règle créés dans le moteur Risques avant arbitrage.

## Cadre
Aucune réalisation, aucune migration, aucune écriture, aucune lecture Production sans GO écrit du gérant et filtre de site. S'ouvre sur demande de Guardian relayant le GO du gérant.

## Contrat attendu
- OWNER_NEXT : Guardian (audit Équipe à la date indiquée, puis arbitrage du gérant).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
