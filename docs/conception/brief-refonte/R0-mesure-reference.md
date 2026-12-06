# Brief, refonte gérant : R0, mesure de référence sur Test

Relevé du 06/12/2026 (après l'ouverture de session de 11 h 33), sur NEXUS Test (`nexus-test-ddf.pages.dev`), site `nexus-station-test`, session ouverte par le gérant dans le navigateur de l'application. Lecture seule : aucun formulaire saisi, aucun bouton d'écriture cliqué. Page Brief telle que déployée avant le lot R1. Seules des valeurs de la base Test (données fictives) figurent ici, aucun chiffre réel de vente.

Instrument : le panneau `?diag=perf` de la page (`NexusDiagPerf`, `rapport()`), le même que celui du lot B0-perf. Chaque passe est un chargement complet de la page.

## Chargement (quatre passes)

| Passe | 1er affichage | 1re section (rendu complet) | Requêtes | Vagues | Doublons | Tâches longues |
|---|---|---|---|---|---|---|
| 1 (froide) | 772 ms | 3 455 ms | 137 | 23 | 44 | 1 (54 ms) |
| 2 | 760 ms | 2 264 ms | 137 | 21 | 44 | 0 |
| 3 | 740 ms | 2 182 ms | 137 | 21 | 44 | 0 |
| 4 | 600 ms | 1 939 ms | 137 | 20 | 44 | 0 |

Passe 1 : `domInteractive` 471 ms, `loadEventEnd` 503 ms. Le nombre de requêtes est stable (137). Les temps de rendu complet varient de 1,9 à 3,5 s selon la passe : la passe froide est la plus lente. Pour comparer un lot à cette base, on compare le nombre de requêtes (exact) et la médiane des passes chaudes (environ 2,2 s au rendu complet, 0,75 s au premier affichage), pas une seule passe.

Doublons principaux : `resultats_lire_courant` 33 fois, `objectif_habilite` 3 fois, puis dix lectures répétées deux fois (`sites`, `nexus_risk_signals`, `station_config`, `employees`, `audits_caisse`, `fdj_shifts`, `nexus_ecarts_qualifications`, relevés et références carburant).

## Effets de bord à l'ouverture (à ne pas confondre avec une écriture du lot)

Brief écrit lui-même à l'ouverture, avant tout geste de l'utilisateur : 2 `PATCH journal_fraicheur_secteurs` (`enregistrerFraicheurSecteur`, décision D6 à venir), 1 `POST rpc/risque_enregistrer_observations`. Le reste des appels non GET sont des lectures (`HEAD`, et des RPC de lecture : `resultats_lire_courant`, `objectif_habilite`, `stock_releves_derniers`). Chaque ouverture de la page déclenche donc ces trois écritures, y compris pendant cette mesure (quatre ouvertures).

## Valeurs affichées (instantané)

- En-tête : station « NEXUS Station Test », « Brief du jour », « Période analysée : 2 nov. – 15 nov. », « 3 secteurs sur 5 mesurés · 6 dimensions non mesurées », synthèse « Aucun secteur à corriger ni à surveiller parmi les secteurs mesurés aujourd'hui. ».
- Trois lectures : Performance économique « 1 sur 4 mesurées » (Marge 45,7 %, novembre 2026, partiel : 14 jours sur 30, objectif à définir ; non mesurés : Carburants, Commerce, FDJ) ; Maîtrise opérationnelle « 2 sur 5 contrôlés » (aucune anomalie confirmée ; 25 alertes inventaire ouvertes à confirmer) ; Fiabilité des données « 3 sur 5 mesurés » (Marge au 30/11, Opérations au 03/11, Carburants : date non disponible).
- Secteurs (cinq cartes) :
  - Carburants : Données insuffisantes ; performance non mesurée ; maîtrise non mesurée ; date des données non disponible.
  - Commerce : Données insuffisantes ; aucune ligne.
  - Marge : Non évaluée ; performance « 45,7 % » (objectif à définir, novembre 2026, partiel : 14 jours sur 30) ; maîtrise « aucune anomalie confirmée » ; données au 30/11.
  - FDJ : Données insuffisantes ; aucune ligne.
  - Opérations : Sous contrôle ; performance sans objet ; maîtrise « aucune anomalie confirmée », 25 alertes inventaire à confirmer ; données au 03/11.
- Sections suivantes, dans l'ordre : Évolution (carburant « non mesuré sur ces 40 jours », ventes boutique), Objectifs et potentiel (aucun objectif officiel posé pour 2026 ; aucun écart de marge), Ce qui freine la performance (25 alertes inventaire dont 20 critiques), Lecture du directeur d'exploitation (historique insuffisant), Décisions de direction (articles fictifs), Signaux opérationnels, Risques et expositions, Impact des décisions (300 € de gain potentiel, 0 € de risque non traité, 4 moteurs sur 12), Carburants (données insuffisantes), Rapport PDF.

Conséquence pour R1 : sur Test, trois des quatre indicateurs de Z2 (Carburants, Boutique, FDJ) sont « non mesurés » ; seule la Marge porte un chiffre (45,7 %). Le contrôle « valeurs identiques à R0 » se fait donc sur ces états et ce taux, et le rendu des valeurs en pourcentage est éprouvé par des tests sur données fictives.

## Limites

Mesure faite dans le navigateur de l'application (un seul appareil, un seul réseau), sans limitation de débit simulée. Les captures de référence à 375 et 1280 px viennent avec la PR R1.
