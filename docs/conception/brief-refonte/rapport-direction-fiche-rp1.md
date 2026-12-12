[CC] **Fiche RP-1 : rapport de direction (avant tout code)**

Maquette de 3 pages (couverture, 1. Évolution globale, 3. Carburant), valeurs fictives : https://github.com/vito-sainte-marie/nexus-vito/blob/claude/brief-rp1-maquette/docs/conception/brief-refonte/rapport-direction-maquette.html (tête 75055b95)

## 1. Inventaire : branché / marche / manque

**Branché et réutilisable**
- `nexus-pdf-moteur.js` (RP-0) : couverture, tableau, encadré, pied de page toutes pages, aperçu.
- `nexus-rapport-direction-moteur.js` et `NEXUS-Rapport-v1.html` : existent, ~19 sections, `genererPdf` couvre les chapitres au-delà des 2 affichés à l'écran. Aucun sommaire, aucun tableau indicateurs × mois, aucun graphique.
- Résultats officiels : `NexusMargeOfficielle` / `resultats_lire_courant('produits', 'AAAA-MM')` (lignes `@station` : `ca_commercial_ht`, `marge_estimee_pmp`, `taux_marge`, `jours_couverts`, `jours_du_mois`) ; module carburant (`chargerVentesPeriode`, `calculerMixCarburant`, gazole = `go`) ; `view_fdj_monthly_summary` ; objectifs et projection (`NexusObjectifsMoteur`, Tempo) ; signaux (Cockpit, Conseiller, risques).

**Marche mais ne respecte pas « une seule voix »** (à ne pas reprendre dans le nouveau PDF)
- Le moteur direction calcule sa propre trajectoire (mois sur mois, moyenne 3 mois, N-1) et sa projection (CA / jours écoulés × jours du mois ; moyenne 3 mois / 30, « approximation »). Seuils en dur (0,9 ; 0,85 ; −5 % ; bruit 1 pt). Texte causal en dur (« rappel collectif de procédure », l. 413). Champs morts : `ecarts`, `stockDisponible`, `progressionDisponible`, `decompositionDisponible`.
- `nexus-rapport-donnees.js` : CA issu d'`audits_caisse`, piste et boutique mélangées, TTC. Ce n'est pas un « CA HT boutique ».

**Manque**
- Aucune évolution publiée entre deux mois civils, ni N-1.
- Transactions, panier moyen, articles vendus (total), achats en compte, TVA par taux, catégories par mois civil, marge carburant.
- Le tableau du moteur PDF ne répète pas son en-tête à la page suivante ; pas de sommaire ni de numérotation « page n / N » du sommaire.
- Non vérifié : l'état des migrations correspondantes en Production.

## 2. Plan de pages (13)

1 Couverture · 2 Sommaire et lecture · 3 Synthèse de direction · 4 1. Évolution globale · 5 2. TVA hors carburant · 6 3. Carburant · 7 4. FDJ · 8 5. Catégories boutique · 9 6. Conclusion stratégique · 10 7. Perspectives et pistes · 11 8. Projection · 12 9. Plan d'actions · 13 Annexes (méthodes, sources, dates des données).
Une section par page quand c'est possible, charte NEXUS imprimable (fond blanc, chiffres tabulaires), en-tête et pied de page.

## 3. Source de chaque ligne et « non mesuré »

| Ligne | Source officielle | État |
|---|---|---|
| CA HT boutique, par mois civil | `ca_commercial_ht` (`@station`) | disponible, mois partiel marqué avec `jours_couverts` / `jours_du_mois` |
| Taux de marge boutique | `taux_marge` (`@station`) | disponible |
| Nombre de transactions | aucune (tickets jugés sous-estimés) | **non mesuré** : aucune source officielle |
| Panier moyen HT | dérive des transactions | **non mesuré** : dépend des transactions |
| Articles vendus | par article seulement (`quantite_vendue`) | **non mesuré** en total : aucun total publié |
| Achats en compte | colonnes brutes `clients_compte_*` | **non mesuré** : aucun résultat mensuel publié |
| Ventes HT par taux de TVA | `tva_taux` par ligne, aucune agrégation | **non mesuré** : aucun résultat publié |
| Volume carburant par produit | module carburant (litres, `audits_caisse`) | disponible, totaux de litres ; jours mesurés écrits |
| Marge carburant | aucune | **non disponible** jusqu'à la décision D4 (M1 à M6) |
| FDJ grattage | `view_fdj_monthly_summary` | disponible |
| Catégories boutique par grande famille | `products` par bloc d'import, pas par mois civil | **non mesuré** en mois civil |
| Évolution (toute ligne) | aucun moteur ne la publie | « non publiée » (voir arbitrage A) |
| N-1 | historique depuis juillet 2026 | « donnée insuffisante » jusqu'à 12 mois |

Conclusion, pistes, plan d'actions : uniquement des signaux moteurs (Cockpit, Conseiller, Tempo, risques), formulés en pistes, chaque point adossé à un chiffre du rapport. Objectifs : lus dans Tempo, sinon « non posé ». Projection : moyenne des mois civils complets publiés, prolongée à la fin de l'année, au moins 3 mois complets, libellée « estimation », méthode en annexe, aucun coefficient en dur.

## 4. Découpage en lots

- **RP-1a socle** : module mensuel de lecture (mois civils depuis juillet 2026, mois en cours « partiel ») qui ne fait que **lire** les résultats officiels existants ; extensions du moteur PDF (sommaire, en-tête de tableau répété, numérotation) ; pages couverture, sommaire, évolution globale (lignes disponibles), carburant, FDJ, annexes. Les lignes sans source sont écrites « non mesuré » avec leur raison.
- **RP-1b lecture des signaux** : synthèse, conclusion, pistes, plan d'actions, projection, tous issus des signaux moteurs.
- **RP-1c sources manquantes**, un lot et une fiche chacun, avec GO : évolution et N-1 publiées, transactions / panier / articles / achats en compte, TVA par taux, catégories par mois civil, marge carburant (D4).

## 5. Arbitrages demandés

- **A. Colonne « Évolution ».** (a) par défaut : « non publiée » jusqu'à un lot qui la publie ; (b) un « écart calculé » entre deux valeurs publiées, libellé comme tel, méthode en annexe. Je retiens (a) tant que vous ne dites pas le contraire, vu votre décision sur la boîte Z2.
- **B. Moteur direction existant.** Je propose de ne reprendre ni sa trajectoire ni sa projection dans le nouveau PDF, et de laisser `NEXUS-Rapport-v1` intact pendant RP-1.
- **C. Où se génère le rapport.** Bouton du Brief (la synthèse de 3 pages devient une page du rapport) ou `NEXUS-Rapport-v1` ? Je propose le Brief.
- **D. Export Decenium.** Je n'ai trouvé aucun export de transactions ou d'achats en compte dans le dépôt : à confirmer par le gérant avant de classer ces lignes « non mesuré » définitivement.
- **E. Carburant.** Totaux de litres pour les mois couverts, sinon total des jours mesurés avec « x j sur n ». À faire lire par le module carburant sans requête supplémentaire.
- **F. Temps forts.** Aucune source de calendrier : le plan d'actions sera classé par horizon (décisions en cours, urgence), pas par mois inventé. À confirmer.

Rien n'est codé. J'attends votre revue de la fiche avant RP-1a.
