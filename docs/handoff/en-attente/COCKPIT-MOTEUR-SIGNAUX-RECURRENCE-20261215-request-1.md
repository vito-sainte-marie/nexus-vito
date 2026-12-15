<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# COCKPIT-MOTEUR-SIGNAUX-RECURRENCE-20261215 : enrichissement du moteur Risques (traçabilité des signaux de récurrence)

Déposée le 15/12/2026 par CC, en file d'attente, **sans réalisation**, sur arbitrage du gérant ([409#issuecomment-7738290087](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7738290087), fiche 2, D2).

## Objet
Chaque signal exposera, quand c'est applicable : identifiant canonique, identifiants des audits ou observations constitutifs, période, règle de qualification, montants retenus, nombre d'occurrences, état de traitement, sources et dates. Cockpit, Brief et Accueil consomment sans reconstruire. Un audit peut appartenir à plusieurs analyses sans être compté deux fois dans un même agrégat. **Seuils et règles inchangés.** S'ouvre sur demande de Guardian relayant un GO écrit du gérant, après les étapes 1 à 3 de l'ordre D3.

## Contrat attendu
- OWNER_NEXT : Guardian.
- STOP : aucune fusion, migration ni écriture en Production sans GO écrit distinct du gérant.
