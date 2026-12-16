<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# IMPORTS-REPLI-20261217 : repli des listes de résultat des pages d'import des ventes et du stock

Déposée le 17/12/2026 par CC, en file d'attente, sur instruction de Guardian relayant le gérant ([409#issuecomment-7789176137](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7789176137)). **Demande du gérant, aucun GO de réalisation.** **À ne pas traiter maintenant** : Guardian vérifie lui-même ces écrans plus tard et rédigera la consigne. Aucune action d'ici là.

## Besoin
Dans les pages d'import des ventes et du stock, une fois le fichier importé, les listes de résultat (lignes, rapport, anomalies) sont trop longues et prennent trop de place à l'écran. Il leur faut la même règle que le tableau d'Optima :
- 10 lignes visibles ;
- « Afficher plus » et « Tout afficher » ;
- « Replier la liste » ;
- retour à 10 lignes au changement de filtre.

## Cadre
Test uniquement, aucune migration, aucune lecture Production, aucun GO de fusion ni de Production sans autorisation écrite du gérant après recette de Guardian. Tout écran est soumis au skill `nexus-design-experience` et au référentiel v1.3, avec fiche de conception avant tout code.

## Contrat attendu
- OWNER_NEXT : Guardian (consigne et GO de réalisation).
- STOP : aucun code avant la consigne de Guardian ; aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
