<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# ACHATS-20261215 : « Pilotage des achats » (univers Produits), lecture seule, lot par lot

Déposée le 16/12/2026 par CC, en file d'attente, sur instruction de Guardian relayant le gérant ([409#issuecomment-7753620282](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7753620282)). **Test uniquement jusqu'à la recette de Guardian.** Le gérant a donné : GO lecture seule, GO fusion et GO Production **lot par lot, après recette de Guardian**. Site de travail `vito-sainte-marie`, multisite (tout filtré par site, aucune donnée de station en dur). Méthode : la page d'abord, puis le branchement des données. Photo d'en-tête fournie plus tard par le gérant.

## Principe du cahier
« Comprendre, simuler, décider, mesurer ». Quatre dimensions jamais confondues : rentabilité, financement (couverture de l'achat par les ventes HT avant l'échéance fournisseur), immobilisation, rotation. Base HT cohérente ; trois niveaux de fiabilité (Mesuré, Estimé, Non disponible) ; une donnée absente n'est jamais un zéro ; un délai fournisseur supposé est une hypothèse affichée ; la couverture commerciale n'est jamais présentée comme une trésorerie ; taux de couverture non plafonné à 100 % ; aucun indicateur isolé ne déclenche un retrait (toute proposition de retrait passe par une décision humaine) ; aucun score opaque, aucun seuil considéré comme validé.

## Plan par lots (PR brouillon vers `production`, chacun livré, recetté, puis fusionné)
- **PA-1** : page et menu, données fictives (branche `claude/achats-pa1-page`). Fiche de conception sur #409 d'abord, revue de Guardian avant le code.
- **PA-2** : moteur pur `nexus-achats-moteur.js` (branche `claude/achats-pa2-moteur`), sans DOM ni réseau, en parallèle de PA-1 ; aucun seuil d'orientation (Conserver, Étudier, Retrait) dans ce lot.
- **PA-3** : branchement Sainte-Marie sur les moteurs existants ; la fiche produit et le simulateur sont préremplis avec leur fiabilité ; la page s'ouvre aux managers.
- **PA-4 et suivants** : assortiment et Pareto après arbitrage des seuils ; décisions et mesure avant/après ; Dates courtes ; remontées vers Cockpit et Brief ; facings. Les données d'achat réelles (réceptions, factures) font l'objet d'une décision séparée sur les imports.

## Audit d'existant (Guardian, lecture seule)
À réutiliser sans recalcul parallèle : `nexus-produits-mesure.js`, `nexus-produits-vues.js`, `nexus-marge.js`, `nexus-marge-officielle.js`, `nexus-stock-moteur.js`, `nexus-reappro-stock-v1.js`, `nexus-cible-marge.js`, `nexus-politique-tarifaire.js`, Dates courtes, `nexus-periodes.js`, `nexus-mesure.js` (absent ≠ 0), module Campagne V2 (`nexus-campagne-achats.js`, `-ventes.js`, `-stock.js`, `-bilan.js`), `nexus-navigation.js`, `nexus-auth.js`. Données du site : `products` (agrégats par période), `stock_releves`, `product_locations`. **Données absentes :** aucune réception, commande, livraison, date de facture ni condition de règlement fournisseur (`campagne_livraisons`, `campagne_commandes`, `fournisseurs_conditions` vides) : la couverture réelle d'un achat n'est pas mesurable aujourd'hui, seules la simulation et l'estimation sont possibles.

## Cadre
Aucune lecture Production, aucune migration, aucune écriture ; aucune lecture Supabase dans PA-1 et PA-2 ; aucun GO de fusion ni de Production sans GO écrit du gérant lot par lot après recette de Guardian.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la fiche PA-1 puis recette de chaque lot).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
