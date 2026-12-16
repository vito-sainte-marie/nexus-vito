<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# RISQUES-MATRICE-PRIORITES-20261216 : audit du moteur Risques et de sa restitution dans Cockpit

Déposée le 17/12/2026 par CC, en file d'attente, sur instruction de Guardian relayant le gérant ([409#issuecomment-7781948740](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781948740)). **Audit demandé par le gérant le 16/12/2026, aucun GO de réalisation.** Test uniquement, aucun GO Production. **À ne pas commencer** : ce lot prend rang après Optima et R5, sauf décision contraire du gérant.

## Principe posé par le gérant
**À gravité et contexte identiques, la répétition d'une anomalie ne doit jamais faire baisser sa priorité. La répétition maintient ou renforce la vigilance, jamais elle ne l'affaiblit à elle seule.**

Le moteur devra distinguer quatre choses : la gravité, la récurrence, l'urgence de traitement, et enfin l'alerte individuelle et le risque structurel, qui sont deux objets différents.

## Périmètre de l'audit
Tous les domaines du moteur Risques, en particulier la Caisse, la FDJ et la Piste. Lecteurs concernés : `classifierNiveau`, la priorité du Conseiller (P1, P2…), Cockpit, Brief, Rapport, Pulse.

## Livrables, avant toute modification
1. La matrice actuelle (gravité × récurrence × impact → niveau → priorité), domaine par domaine, lue dans le code.
2. Les incohérences relevées, dont le cas qui a motivé l'audit : une anomalie isolée est en P1 « urgent », alors que plusieurs occurrences passent en « Signal faible », P2 « agir ».
3. Des exemples concrets, avec des valeurs fictives.
4. Une proposition de matrice cible commune.

L'arbitrage du gérant précède toute modification de règle.

## Contraintes
- Ce lot ne modifie pas `RISQUES-FDJ-OCCURRENCES` : la grammaire actuelle de `classifierNiveau` reste appliquée telle quelle ([409#issuecomment-7781902572](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7781902572), point 4).
- Il ne bloque pas l'intégration de la FDJ.
- Aucun changement de règle sans arbitrage métier ; aucune migration, aucune lecture Production, aucune écriture.

## Contrat attendu
- OWNER_NEXT : Guardian (GO de réalisation de l'audit, après Optima et R5).
- STOP : aucune modification de règle, fusion, migration ni écriture en Production sans autorisation distincte du gérant.
