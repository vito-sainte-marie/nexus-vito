# STOCK-RAPPROCHEMENT-2, incrément « écran » : fiche de conception

Statut : brouillon de conception, **aucun code**. Base : `origin/production` à `c372cf5a` (migration `20261219130000` appliquée, table `stock_rapprochement_articles` vide).
Fiche de données de référence : `docs/conception/stock-rapprochement-2-fiche-conception.md` (arbitrages A1 à A10, tranchés par Guardian).

## 0. Le problème en une phrase

Aujourd'hui, la table `stock_rapprochement_articles` est en Production et vide : aucun écran ne permet au gérant de dire « cet article du fichier de stock est ce produit sans code-barres ». Sans lui, la règle L du moteur ne sert à rien et les 26 produits sans code-barres ni nom commun restent sans stock importé.

Cette fiche conçoit l'écran de saisie de ces liens, rien d'autre : **aucun code, aucune migration, aucune lecture de base** dans ce tour. Elle suit la section 7 du référentiel v1.3 et les décisions déjà tranchées par Guardian (7854806268, 7856870987, 7871414297). Le chiffre « 26 » vient du commentaire de Guardian 7871414297 (mesure faite par lui) ; je ne l'ai pas vérifié.

Ce que le gérant doit pouvoir faire, en une phrase : **ouvrir un produit sans code-barres, toucher l'article du dernier export qui lui correspond, et voir tout de suite que le produit a un stock importé.**

## 1. Décisions déjà tranchées

Ces points ne sont pas rediscutés ici ; la fiche s'y conforme.

| Décision | Source |
|---|---|
| Écran dans Paramètres Inventaire, onglet Produits, fiche produit, **seulement pour un produit sans code-barres** | A6, 7856870987 |
| Choix **parmi les articles du dernier lot** (règle L : dernier lot publié du site, intention `stock_theorique`, lignes valides `nouvelle`, `connue_modifiee`, `connue_identique`) | A1, 7856870987 |
| **Recherche, sans suggestion ni présélection** : aucune ressemblance de nom | 7854806268 |
| Cas courant en **une action** ; second article = action secondaire, jamais avant le premier lien | A7 |
| **Seul le gérant du site écrit** ; un manager voit les liens en lecture avec la phrase « Seul le gérant modifie les liens », jamais un bouton inactif sans explication | A4 |
| Un article lié absent du dernier export est signalé, sans bloquer | A8 |
| Somme brute, aucune conversion de conditionnement | A9 |
| Aucune RPC nouvelle sauf démonstration de nécessité, à présenter comme arbitrage | 7871414297 (relais) |
| Fiche de conception avant le code, recette visuelle par Guardian avant Production | 7856870987 |

Pas d'amorçage, pas de script de pré-remplissage, pas d'import de liens : les liens se saisissent à la main, produit par produit (7854806268).

## 2. État actuel du code (lu, avec fichiers et lignes)
## 3. Où vit l'écran et ce que voit chaque rôle
## 4. Le cas courant en une action
## 5. La liste des articles du dernier lot
## 6. Écriture, retrait, confirmation
## 7. États de l'écran
## 8. Vocabulaire
## 9. Design, accessibilité, 375x812 et 1280x800
## 10. Épreuves et mutants (règle 12.10)
## 11. Découpage en incréments
## 12. Ce qu'on ne fait pas
## 13. Arbitrages, avec ma recommandation
## 14. Compte rendu de conformité
