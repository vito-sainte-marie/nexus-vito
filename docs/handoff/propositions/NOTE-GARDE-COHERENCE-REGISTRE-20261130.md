# Note d'étude : garde de cohérence registre, PR, preuves, autorisations, déploiements

Statut : étude, sans code. Auteur : CC.

## Le défaut observé
Du 22/11 au 30/11, 81 PR ont été fusionnées vers `production` ; le registre du rail ne les suivait pas. Le relevé E2 en retrouve l'autorisation pour 56 ; 25 restent non démontrées. Aucune garde actuelle ne voit cet écart : chacune lit un seul des cinq objets (registre, PR, preuves, autorisations, déploiements).

## Ce qu'une garde devrait croiser
- PR fusionnée vers `production` (commit de fusion, date, lot annoncé).
- Lot : présent au registre, demande et décision correspondantes.
- Autorisation : GO du gérant traçable (commentaire, décision) antérieur à la fusion.
- Preuves : classe VERIFIED rattachée au commit.
- Déploiement : run réussi sur le commit ou un descendant.

## Trois états à ne pas confondre
Livraison prouvée, autorisation retrouvée, non démontré. Une garde qui les fond en un « vert » reproduit le défaut. Elle ne doit jamais fabriquer une demande, une décision ou un GO rétroactif (règle A18).

## Pistes
1. **Relevé périodique en lecture seule** : le relevé E2 rendu rejouable, sortie comparée au registre ; un écart devient un fait signalé, pas un blocage.
2. **Alerte, pas barrière, au début** : mesurer le bruit avant de bloquer (leçon : une garde non proportionnée au risque se contourne).
3. **Lien PR → lot obligatoire dans le corps de PR**, vérifié à l'ouverture.
4. **Contrôle du déploiement** après chaque fusion vers `production`, relié au banc de fumée.

## Risques
Faux positifs sur les PR sans lot (outillage, docs) ; filtre de GO trop large ou trop étroit (le premier filtre a été resserré) ; boucle automatique de plus : exclue par l'ordre arrêté.

## Question pour l'arbitre
Alerte seule, ou barrière sur les seules fusions vers `production` qui touchent une migration ?
