# OPTIMA-CONTROLE-STOCK : fiche de conception

Statut : fiche de conception, aucune ligne de code dans ce tour. Squelette poussé d'abord, complété par petits commits.
Source : décision du gérant relayée par Guardian (commentaire 7857951473, 18/12/2026) : la carte regroupée « théorique seul » (A7) vit dans Optima, à la condition « je ne veux pas que cette page soit surchargée ».
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 et skill `nexus-design-experience`.
Site : « le site pilote ». Aucun nom réel, aucun chiffre inventé, aucune lecture de base.

## 1. Fiche au format du référentiel (section 7)

```markdown
### Fiche de conception : Optima, ligne « produits à contrôler avant réassort »
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3
```

1. **Utilisateur cible** : gérant et manager (la page est ouverte à ces deux rôles et au créateur, `peutVoirAchats`, `NEXUS-Achats-v1.html:453`).
2. **Besoin principal** : savoir, au moment où l'on prépare une commande, que le stock de certains produits n'est connu que par un chiffre importé et n'a pas été contrôlé physiquement, pour ne pas décider d'un réassort sur cette base.
3. **Trois informations à comprendre en premier** : le nombre de produits concernés ; qu'il faut les contrôler avant de commander ; où voir lesquels.
4. **Actions possibles** : « Voir » (ouvre la liste des produits au niveau 3, sur place). Aucune autre action : pas de commande, pas de saisie, pas de validation (le contrôle physique se fait dans Inventaire, hors de ce lot).
5. **Canevas** : l'espace « Simulateur » d'Optima (la préparation de commande), une seule ligne compacte au-dessus des paramètres. Blocs écartés : en-tête (inchangé), cartes d'indicateurs de la Vue d'ensemble (aucune), bloc Conseiller.
6. **Composants réutilisés** : `.carte-op` (`NEXUS-Achats-v1.html`), bouton `.ach-btn` ou `.ach-lien` déjà présents dans le Simulateur, moteur de stock `nexus-stock-moteur.js` (déjà chargé par Optima, ligne 416), liste `nexus-reappro-carte-liste.js` et son `.css` de #671 (voir 7), `nexus-vocabulaire.js` (voir 2.5 et 5).
7. **Réservé aux détails** : la liste des produits, sa recherche et son tri (niveau 3, dépli).
8. **Premier écran à 375 x 812 et 1280 x 800** : **identique à aujourd'hui**. Le premier écran d'Optima est la Vue d'ensemble (en-tête photo, trois cartes de navigation, bande, panneau « Où en suis-je ? »). La ligne n'est pas dans ce panneau : elle est dans le Simulateur, qui n'est affiché qu'après un clic sur la carte « Anticiper ». Quand n = 0, rien n'existe nulle part.
9. **États** : chargement (rien, pas de squelette), aucune donnée ou n = 0 (rien), erreur (une phrase lisible, sans bloquer la préparation), donnée non fiable (voir 4).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : schéma en texte en 3.3 ; pas de capture, aucun code dans ce tour.

## 2. État actuel d'Optima, lu dans le code

Lu dans `origin/production` (93d30239). « Optima » est la page `NEXUS-Achats-v1.html` (tuile « Optima » de Produits, `test_optima_dans_produits_20261216.js`). Aucune lecture de base.

### 2.1 Pages et modules
| Élément | Fichier et ligne | Rôle |
| --- | --- | --- |
| Page | `NEXUS-Achats-v1.html` (1 542 lignes) | en-tête photo, trois espaces, tout le rendu |
| Moteur | `nexus-achats-moteur.js` | tous les calculs d'Optima (couverture, situation, liste « À examiner ») |
| Adaptateur de lecture | `nexus-achats-import.js` | lit `products`, le catalogue, les relevés ; `chargerVue` (l.719), `completerStock` (l.729) |
| Moteur de stock | `nexus-stock-moteur.js`, chargé par la page (`NEXUS-Achats-v1.html:416`) | RPC `nexus_stock_lire_etat`, cache de 15 s partagé (l.8, `chargerBrut` l.24) |
| Rapprochement | `nexus-rapprochement.js` (l.418) | règle de rapprochement propre à Optima, distincte de celle du moteur SQL (A6 de la fiche STOCK-RAPPROCHEMENT) |

Optima ne charge **ni** `nexus-reappro-stock-v1.js`, **ni** `nexus-conseiller-stock-v3.js`, **ni** `nexus-vocabulaire.js`, **ni** `nexus-badge-etat.js` (liste des scripts, l.404 à 421). `nexus-auth.js` ne l'inscrit pas dans `pagesStockMoteur` (`nexus-auth.js:85`) : le moteur de stock vient de la balise de la page.

### 2.2 Trois espaces, un premier écran
`ESPACES` (l.1275) : **Constater** « Vue d'ensemble » (« Où en suis-je ? »), **Décider** « Assortiment » (« Quels produits privilégier ? »), **Anticiper** « Simulateur » (« Combien commander ? », « Vérifier les conséquences d'une commande avant de la passer »). Les panneaux sont `pan-vue`, `pan-assortiment`, `pan-simulateur` (l.445-447) ; seul `pan-vue` est visible à l'ouverture (`aller`, l.1311). Le premier écran d'Optima est donc : en-tête photo, ligne de séparation, trois cartes de navigation (`rendreCartes`, l.1283), bande (`#achBande`), puis le panneau Vue d'ensemble (`rendreVue`, l.1298 : indicateurs, diagnostic, liste « À examiner »).

### 2.3 Où se prépare la commande, et la table de décision
- **Préparer une commande** : le Simulateur. `zoneSimulateur` (l.1264) pose un titre masqué « Combien commander ? », les paramètres, puis « Choisir une référence » (renvoi vers Assortiment). Il est réécrit en entier à quatre endroits (l.1383, 1392, 1455, 1516) : tout ajout doit survivre à ces réécritures.
- **Table de décision** : le tableau des références de l'espace Assortiment (`zoneTableau`, `tableau`), colonnes `COLS_M1` (l.1007) : Référence, Couverture économique, **Situation**, Autonomie, Marge prévue, Stock relevé HT, Fiabilité. Les états de la colonne Situation sont ceux du moteur (`SITUATIONS_MODE1` : Couvert, Partiel, Aucune vente observée, Non déterminée), rendus par `celluleSituation` (l.1104) avec `data-situation`.
- **« Étape 2 »** : le relais de Guardian parle de « la ligne de l'étape 2 » sans la définir. Lecture retenue, à confirmer (arbitrage A5) : l'étape 2 est **Décider** (deuxième des trois étapes Constater, Décider, Anticiper), et sa « ligne » est le compteur « n à examiner » de sa carte (`majCompteur`, l.1290, `#achCompteur`) avec la liste « À examiner » (`zoneListeM1`, l.838, `MAX_EXAMINER = 5`, l.1010).

### 2.4 Comment Optima charge déjà le stock
`chargerVue` (l.1485) passe `stock: window.NexusStock` et `stockApres: true` : le premier rendu ne dépend pas du stock ; `apresRendu` (l.1499) appelle ensuite `completerStock`, qui lit `NexusStock.chargerEtat(site)` (une seule fois, `nexus-achats-import.js:729-731`). L'état du stock est donc **déjà lu après le premier rendu**, et le cache de 15 s du moteur est partagé : un second appel à `chargerEtat` dans les 15 s ne fait aucune requête de plus (et un appel simultané reprend la promesse en cours, `chargerBrut` l.27-28). L'échec de cette lecture est déjà absorbé (`.catch`, l.1507) : les cartes du mode 1 restent affichées.

### 2.5 `candidatsConseiller` et `nexus-vocabulaire.js`
- `candidatsConseiller` (`nexus-reappro-stock-v1.js:155`) travaille sur le résultat d'`analyserSite` (l.139), qui lit la configuration du site (`chargerConfig`, l.39), **refuse tout si le réassort global est désactivé** (`config.actif !== true`, l.143), lit l'état du stock **et** les ventes (`chargerVentes`, l.60). Optima ne l'appelle pas aujourd'hui. L'appeler ajouterait un script, une lecture de configuration et une lecture de ventes à une page dont la performance est déjà un sujet (`test_achats_optima_perf_20261216.js`).
- `nexus-vocabulaire.js` pèse 88 081 octets. Optima ne le charge pas. La PR #671 le faisait charger par `nexus-auth.js` sur quatre pages ; pour Optima, ce serait 88 Ko de plus pour trois phrases. **À éviter** (voir 5 et arbitrage A4).

## 3. Emplacement exact de la ligne
## 4. États
## 5. Vocabulaire
## 6. Niveau 3 : dépli ou panneau
## 7. Lecture de la carte regroupée : ce qui est réutilisable
## 8. Accessibilité, jetons, mouvement
## 9. Les cinq règles de non-surcharge, et la règle 12.10
## 10. Épreuve de non-régression du premier écran
## 11. Protocole de mesure des performances (pour Guardian)
## 12. Découpage en incréments
## 13. Arbitrages pour le gérant
## 14. Ce qu'on ne fait pas
## 15. Compte rendu de conformité
