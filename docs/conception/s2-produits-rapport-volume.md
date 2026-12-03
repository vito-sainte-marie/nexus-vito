# S2 Produits : rapport de volume

Statut : mesuré sur Test, projection paramétrique. Aucune lecture de Production (pas de GO, pas de filtre de site).

## Ce qui a été mesuré (Test)

Station fictive `s2-course`, une référence (`CAFE 250G`), une période (2026-10), un import.

| Mesure | Valeur |
|---|---|
| Lignes publiées par référence × période × site | 7 |
| Tâches créées pour deux imports simultanés du même lot | 1 |
| Générations | 1 |
| Lots publiés après plusieurs passages du job | 1 |
| Résidu après nettoyage | 0 |

Le catalogue `products` de Test est vide hors épreuves : il n'y a pas d'effectif réel à projeter.

## Formule

lignes publiées = 7 × références du périmètre × périodes × sites

Chaque import d'un lot recalcule la période concernée : une nouvelle génération remplace le lot courant, l'ancien reste dans le journal (append-only). Le stockage croît donc de 7 × références par import, par période et par site.

## Projections (illustratives, à confirmer par un comptage autorisé)

| Références | Périodes | Sites | Lignes d'un lot courant |
|---|---|---|---|
| 500 | 1 | 1 | 3 500 |
| 500 | 12 | 1 | 42 000 |
| 2 000 | 12 | 1 | 168 000 |
| 2 000 | 12 | 5 | 840 000 |

Le périmètre `produits_perimetre` borne le calcul : seules les références inscrites sont mesurées.

## Ce qui manque

Le nombre réel de références par site en Production. Il exige un GO du gérant et un filtre de site ; il n'a pas été demandé.

## Addendum du 03/12/2026 : résultat de station (S2-BOUTIQUE, M1)

Mesuré sur Test, station fictive, dans une transaction annulée (`supabase/epreuves/produits_s2_boutique_station.sql`).

| Mesure | Valeur |
|---|---|
| Lignes de station publiées par site et par mois (dimension `@station`) | **15** |
| Lignes par référence du périmètre, par site et par mois (S2 + S2.1) | 10 |

Formule : lignes d'un lot courant = 15 par site et par mois, plus 10 × références du périmètre. Le lot 1 de la boutique ne publie que la station (arbitrage B1 du gérant) : le volume reste de 15 lignes par site et par mois tant que le périmètre n'est pas élargi, soit 180 lignes par site et par an. Le trigger d'import demande désormais un lot pour tout mois touché (plus seulement ceux du périmètre) : un mois sans aucune ligne contenue et sans résultat publié ne demande rien.

