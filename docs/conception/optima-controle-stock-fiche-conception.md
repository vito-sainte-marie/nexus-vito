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

### 3.1 Proposition
La ligne se place **en tête de l'espace Simulateur** (`pan-simulateur`), juste sous le titre masqué « Combien commander ? » et **avant** le bloc « Paramètres » : c'est le premier élément que voit le gérant quand il ouvre l'espace où il prépare sa commande. Elle est insérée par une fonction dédiée qui l'ajoute **seulement si n > 0** et la retire sinon ; il n'y a aucun conteneur vide dans `zoneSimulateur` (règle 1).

Pourquoi le Simulateur et non l'Assortiment ou la Vue d'ensemble :
- la Vue d'ensemble est le premier écran : y mettre quoi que ce soit violerait la règle 3 ;
- l'Assortiment est l'endroit où l'on **analyse** (tableau de références, graphique) ; le Simulateur est l'endroit où l'on **prépare** (« Combien commander ? ») : c'est la phrase du gérant (« à l'endroit où le gérant prépare une commande ») ;
- l'espace est déjà un lieu de saisie : une ligne d'avertissement y est à sa place, sans nouvelle carte.

### 3.2 La ligne
Une seule ligne, hauteur d'une ligne de texte plus le bouton (cible de 44 px), à gauche le texte, à droite l'action :

`n produits à contrôler avant réassort` · **Voir**

Rien d'autre : ni icône d'alerte, ni couleur d'état, ni compteur animé, ni sous-texte (règle 2). Aucune couleur sémantique : texte `--t-text`, bouton de la maison.

### 3.3 Schéma (n > 0, 375 puis 1280)
```
Simulateur, panneau
[ 3 produits à contrôler avant réassort                [ Voir ] ]   <- la seule nouveauté
[ Paramètres ........................................ ]
```
Au clic sur « Voir », le dépli (niveau 3, section 6) s'ouvre **sous la ligne**, avant « Paramètres ».

### 3.4 Réécritures du panneau
`zoneSimulateur` est réécrite en entier à quatre endroits (l.1383, 1392, 1455, 1516). L'état (`E.controle` : `nombre`, `produits`, `ouvert`) vit dans l'objet d'état de la page et la fonction d'insertion est rappelée après chaque réécriture : la ligne ne disparaît pas quand on réinitialise le simulateur, et le dépli ouvert reste ouvert.

### 3.5 Décalage de mise en page
Le stock arrive après le premier rendu (2.4). Si n > 0 et que le gérant est déjà dans le Simulateur, la ligne apparaît et pousse « Paramètres » vers le bas, une fois. C'est accepté : n = 0 est le cas courant et la règle 1 interdit toute place réservée. Pour que ce décalage ne surprenne pas, la ligne est insérée **sans animation** et sans prise de focus ; l'indicateur de décalage de mise en page n'est pas mesuré sur le premier écran (qui ne change pas), seulement sur le Simulateur après lecture du stock (section 11).

## 4. États

| État | Ce qui s'affiche | Ce qui ne s'affiche pas |
| --- | --- | --- |
| **Chargement** (le stock n'est pas encore lu) | rien | ni squelette, ni « chargement… », ni place réservée |
| **n = 0** (cas du site pilote aujourd'hui, mesure de Guardian) | rien | ni ligne, ni bloc vide, ni « 0 produit à contrôler » |
| **n > 0** | la ligne (3.2) | |
| **Erreur de lecture du stock** | une seule phrase discrète dans le même emplacement, sans bouton bloquant : « Le contrôle du stock n'a pas pu être lu. La préparation de commande reste possible. » | aucune alerte modale ; aucun blocage du Simulateur ; aucun faux zéro |
| **Moteur absent** (script non chargé) | comme l'erreur | |
| **Réassort global désactivé sur le site** | selon l'arbitrage A3 | |

Précisions :
- **L'erreur ne ressemble pas à n = 0.** Aujourd'hui Optima absorbe l'échec de la lecture du stock (`.catch`, `NEXUS-Achats-v1.html:1507`) : il se tait. Pour cette ligne, se taire sur une erreur serait afficher un faux « rien à contrôler ». La phrase d'erreur est donc obligatoire ; elle suit la règle 12.3 (quatre états de donnée) : Non disponible, jamais zéro.
- **Donnée non fiable** : si le moteur ne sait pas dire pour un produit (valeur `rapprochement` absente, état incomplet), le produit n'est ni compté ni listé ; il n'est pas non plus déclaré « à contrôler » par défaut. Le moteur tranche (section 7).
- Pas de nouvelle requête pour la ligne : elle lit l'état du stock déjà demandé par la page (2.4), via le cache de 15 s.

## 5. Vocabulaire

Principe (Constitution NEXUS art. 12, `nexus-vocabulaire.js`) : la page ne contient pas ses phrases, elles viennent du lexique ; les mots du métier, pas de jargon (pas de « théorique seul », « rapprochement », « snapshot », « moteur »).

| Usage | Texte proposé |
| --- | --- |
| Ligne | `n produit(s) à contrôler avant réassort` (singulier à 1) |
| Action | `Voir` |
| Dépli, titre | `Produits à contrôler` |
| Dépli, explication (une phrase, au-dessus de la liste) | `Pour ces produits, NEXUS ne connaît qu'un stock calculé, pas un stock compté. Contrôlez-les physiquement avant de décider d'un réassort.` |
| Recherche | `Rechercher un produit` |
| Tri | `Trier par` : `Article`, `Catégorie` |
| Mention au-delà de 10 | `10 premiers produits sur n` (n du moteur) |
| Aucun résultat de recherche | `Aucun produit ne correspond.` |
| Erreur | `Le contrôle du stock n'a pas pu être lu. La préparation de commande reste possible.` |

Le bloc `NexusVocab.stockRapprochement` de #671 contient déjà la liste (titre, recherche, tri, mention, aucun résultat) et la carte Conseiller ; il sera complété pour la ligne (texte, action, erreur) et allégé de ce que la ligne rend inutile.

**Comment éviter les 88 Ko.** `nexus-vocabulaire.js` n'est pas chargé par Optima (2.5). Trois options, arbitrage A4 :
- (a) charger `nexus-vocabulaire.js` dans Optima : simple, coûte 88 081 octets, contraire à la règle 5 (performances) pour trois phrases ;
- (b) **recommandée** : isoler les phrases du contrôle de stock dans un petit fichier de lexique chargé à la demande, **au premier clic sur « Voir » ou à la première ligne affichée** (jamais au chargement quand n = 0), sur le modèle de `nexus-vocabulaire-tarif.js` qui existe déjà à côté du lexique principal ; le lexique principal y renvoie pour que le lexique reste unique. C'est une exception de forme à « tout dans `nexus-vocabulaire.js` », à faire valider ;
- (c) écrire les phrases dans la page : refusé (la page ne porte pas ses mots).

## 6. Niveau 3 : dépli ou panneau

**Choix : un dépli sur place, pas un panneau.** Le bouton « Voir » porte `aria-expanded` et `aria-controls` ; la liste s'ouvre sous la ligne dans le flux du Simulateur.

Justification :
- **Optima n'a aucun panneau modal** : le dépôt n'en contient aucun dans `NEXUS-Achats-v1.html` (aucun `role="dialog"`, aucun `aria-modal`). Un panneau obligerait à écrire et à éprouver un piège à focus, un retour de focus, la touche Échap, le défilement du fond : c'est du code nouveau pour une ligne qui n'apparaît que si n > 0.
- Le dépli reste un **niveau 3** (le référentiel appelle ainsi le détail demandé, jamais présent au premier écran) : il n'existe pas dans le DOM tant que l'on n'a pas cliqué.
- À 375 px, un panneau plein écran masquerait les paramètres que le gérant remplit ; un dépli de dix lignes les repousse, il les referme d'un second « Voir ».

Contenu : l'explication (5), puis la liste.
- **Au plus 10 lignes visibles.** Chaque ligne : article, catégorie. Aucune urgence, aucune tendance, aucun chiffre de stock inventé.
- **Au-delà de 10** (c'est `nombre`, donné par le moteur, qui le décide, jamais la longueur de la liste) : champ de recherche (sans accent ni casse), tri par article ou par catégorie, mention « 10 premiers produits sur n » avec le n du moteur.
- Ce que la liste ne propose pas : aucune ligne cliquable. Aucune destination n'est prévue dans ce lot (le contrôle physique se fait dans Inventaire) : pas de bouton sans destination, donc pas de bouton.

Fermeture : second clic sur « Voir » (le libellé ne change pas ; l'état est porté par `aria-expanded`), et Échap quand le focus est dans le dépli (rend le focus à « Voir »). Pas de fermeture au clic extérieur (pas de piège en lecture au toucher).

## 7. Lecture de la carte regroupée : ce qui est réutilisable

### 7.1 La règle doit être unique
Aujourd'hui « produit à contrôler » est décidé à un seul endroit, `analyserLigne` (`nexus-reappro-stock-v1.js:94`) : `ref.nature === 'theorique'` donne `theorique_seul` (l.110-111), où `ref` est `NexusStock.stockPourUsage(etat, 'reference')`. Cette règle ne dépend que de l'**état du stock** (déjà lu par Optima), pas des ventes ni de la configuration du réassort.

### 7.2 Ce qui n'est pas réutilisable tel quel
- `candidatsConseiller` : il faut `analyserSite` avant, donc configuration du site, ventes et un script de plus (2.5), et il rend **rien** quand le réassort global est désactivé (l.143). Pour Optima, cela ferait dépendre une ligne d'avertissement d'un réglage et d'une lecture sans rapport avec elle.
- La carte Conseiller (`R-REAPPRO-THEORIQUE_SEUL`) : c'est un objet pour le Conseiller (état, décision, impact, confiance). La ligne d'Optima n'en a pas besoin.
- Le chargement de `nexus-auth.js` qui ajoute `nexus-vocabulaire.js` (#671) : sans objet pour Optima, qui n'est pas dans `pagesStockMoteur`.

### 7.3 Ce qui est réutilisable
- **`nexus-reappro-carte-liste.js` et son `.css` (#671), tels quels** : `html(carte, etat, V)`, `lignesVisibles`, `brancher`. Ils prennent un objet `{ nombre, produits }` et ne calculent rien (n affiché = `carte.nombre`), 10 lignes visibles, recherche et tri au-delà de 10, échappement, jetons `var(--t-*, var(--…))`, aucun emoji. Seules adaptations : les classes (`rcl-*`) restent ; le câblage du dépli (focus, `aria-expanded`) est écrit par la ligne.
- Les épreuves de #671 sur cette liste (10 lignes, recherche, tri, échappement, aucune couleur en dur) : reprises.

### 7.4 Proposition : une fonction dans le moteur de stock, appelée par les deux
Ajouter à `nexus-stock-moteur.js` une fonction pure `aControlerAvantReassort(etats)` qui rend `{ nombre, produits: [{ produit_id, article, categorie }] }` en ne lisant que `stockPourUsage(etat, 'reference').nature === 'theorique'` (produits actifs, comme `chargerEtat`). Puis :
- `analyserLigne` appelle la **même** décision pour poser `theorique_seul` (un seul calcul, une seule voix, règle 12.4 : il n'y a plus deux endroits qui définissent « à contrôler ») ;
- `candidatsConseiller` (carte du Conseiller, #671) construit sa carte à partir de cette fonction ;
- Optima appelle `NexusStock.chargerEtat(site)` (cache de 15 s : aucune requête de plus, 2.4) puis la fonction.

n et la liste viennent donc du moteur ; la page n'ajoute, ne filtre, ne compte rien (règle 5). Seule la mise en forme de la liste (recherche, tri, coupe à 10) est faite côté page, comme dans #671, sans jamais produire n.

Ce choix change le code de #671 : la carte Conseiller et sa liste restent valables mais la règle est déplacée dans le moteur de stock. #671 est donc **reprise** (incrément 1), pas refaite : c'est un petit déplacement, pas une réécriture. Arbitrage A2.

## 8. Accessibilité, jetons, mouvement

- **Clavier** : « Voir » est un `button` natif (Entrée et Espace), dans l'ordre naturel du panneau, avant « Paramètres ». Focus visible : le contour de la maison (`outline:2px solid var(--t-cyan)`, décalage 2 px), le même que `rcl-recherche`. À l'ouverture, le focus **reste sur « Voir »** (rien n'est volé à l'utilisateur) ; la région dépliée a `role="region"` et un nom (`aria-labelledby` vers le titre du dépli) ; Tab entre dans la recherche (si n > 10) puis dans le tri. Échap ferme et rend le focus à « Voir ».
- **Annonce** : la ligne est du texte statique, pas une zone `aria-live` : elle n'annonce rien d'elle-même. Le message d'erreur est `role="status"`.
- **Jetons** : texte `--t-text`, secondaire `--t-mid`, filets `--t-line`, fond `--t-panel`, rayons 12 (carte) et 8 (bouton, champs). Aucune couleur en dur, aucun emoji. Optima définit déjà ses jetons de page (`--t-*` dans son `<style>`) ; la liste de #671 les lit avec repli sur `--text` et `--hairline`.
- **Mouvement** : aucun. Si le dépli est animé plus tard, durée `--m-d-micro` (180 ms) du `nexus-mouvement.css` déjà chargé par la page (l.20) ; rien d'animé sur la ligne, et rien d'animé pour une donnée « bloquant » ou « inconnu » (règle 11). `prefers-reduced-motion` respecté.
- **Cibles** : 44 px (bouton, champ de recherche, sélecteur de tri).
- **Largeurs** : 375 x 812 et 1280 x 800 d'abord, puis la liste de largeurs de 12.10 (320, 390, 430, 768, 1024, 1440). À 320 px, le texte de la ligne peut passer à la ligne ; le bouton garde sa place à droite.
- **Jour et Nuit** : texte et bouton sur jetons, mesure de contraste en recette.

## 9. Les cinq règles de non-surcharge, et la règle 12.10

### 9.1 Les cinq règles de Guardian, une à une
| # | Règle de non-surcharge | Comment la conception la tient | Épreuve (sans navigateur sauf mention) |
| --- | --- | --- | --- |
| 1 | Rien quand n = 0 (ni bloc vide ni place réservée) | la ligne est insérée seulement si `nombre > 0` ; `zoneSimulateur` ne contient aucun conteneur pour elle ; chargement et n = 0 sont identiques au DOM d'aujourd'hui | le HTML du panneau Simulateur, jeu n = 0, est **identique octet pour octet** à celui d'avant le lot ; aucun élément `[data-controle-stock]` dans le DOM |
| 2 | Une seule ligne compacte, une seule action « Voir », liste au niveau 3 | une ligne, un bouton ; la liste n'existe pas dans le DOM avant le clic | n > 0 : exactement une ligne et un bouton ; avant clic, aucun `.rcl` ; après clic, `aria-expanded="true"` et la liste |
| 3 | Aucun bloc ni carte d'indicateur en tête d'Optima ; premier écran identique à n = 0 | rien n'est ajouté à l'en-tête, aux cartes de navigation, à la bande ni à `pan-vue` | non-régression du premier écran (section 10) |
| 4 | Marquage dans la table de décision, seulement sans doublon avec la ligne de l'étape 2 | voir 9.2 : **pas de marquage dans la table** ; une seule des deux informations est gardée, la ligne | `situation` n'a aucune valeur nouvelle : les quatre valeurs de `SITUATIONS_MODE1` sont inchangées ; aucune colonne de plus dans `COLS_M1` |
| 5 | n et liste du moteur, aucun comptage dans la page ; performances d'Optima inchangées | n = `nombre` de `aControlerAvantReassort` (7.4) ; aucune requête de plus (cache de 15 s) ; aucun script de plus au chargement quand n = 0 | statique : aucun `.length` ni `filter` produisant n dans le code de la ligne ; protocole de mesure de Guardian (section 11) |

### 9.2 Règle 4 : le marquage dans la table fait-il doublon ?
Faits lus dans le code :
- la colonne **Situation** de la table (Assortiment) dit la **couverture économique** de la référence : Couvert, Partiel, Aucune vente observée, Non déterminée. C'est un état calculé par le moteur d'Optima à partir des ventes et du stock relevé. « Théorique seul » est d'une autre nature : il dit **d'où vient le stock** (calculé, pas compté), pas ce qu'il couvre ;
- la « ligne de l'étape 2 » (lecture de 2.3 : le compteur « n à examiner » de Décider et sa liste) compte les références à examiner **selon la règle de couverture** (`LIBELLE_REGLE_A_EXAMINER_MODE1`) : ce n'est **pas** la même population ni la même raison que « stock théorique seul ».

Conclusion honnête : **les deux ne se recouvrent pas, mais les deux nombres se ressemblent** (« à examiner » et « à contrôler ») et peuvent s'appliquer à la même référence. Ajouter une valeur dans la colonne Situation mélangerait deux axes dans une seule colonne (couverture et origine du stock), et ajouterait une troisième mention sur le même produit, ce qui est précisément la surcharge que le gérant refuse.

**Recommandation (arbitrage A5) : garder la ligne seule, ne pas marquer la table.** Le gérant qui prépare une commande voit la ligne et ouvre la liste ; il n'a pas à chercher un repère dans un tableau de références qu'il n'a pas ouvert. Si le gérant veut tout de même un repère, la seule forme sans nouvelle colonne ni nouvelle valeur de Situation est un petit texte écrit « À contrôler » **dans la cellule Référence** des seuls produits concernés, jamais en couleur ni en icône ; c'est l'option de repli, à ne faire qu'après la première recette.

### 9.3 Règle 12.10 : règle, épreuve, mutants
Chaque épreuve est accompagnée d'au moins un mutant qui la fait rougir (compte rendu de livraison).

| Règle | Épreuve | Mutants |
| --- | --- | --- |
| Rien à n = 0 | HTML du Simulateur n = 0 identique ; aucun `[data-controle-stock]` | **« ligne affichée avec n = 0 »** (insertion sans test de `nombre`) ; **« place réservée à n = 0 »** (conteneur vide ou `min-height` dans `zoneSimulateur`) |
| Une seule ligne, une seule action | n > 0 : une ligne, un bouton « Voir », pas de `.rcl` avant le clic | « liste dans le premier écran » (liste posée dans `pan-vue` ou rendue d'office) ; « deux actions » (second bouton) |
| Premier écran inchangé | comparaison avant / après (section 10) | **« bloc ajouté en tête d'Optima »** (un élément dans `#achBande`, `.ach-onglets` ou `pan-vue`) ; « liste dans le premier écran » |
| Aucun comptage dans la page | statique sur le code de la ligne : n = `nombre` | **« comptage dans la page »** (`produits.length` à la place de `nombre`) ; « filtre de produits dans la page pour produire n » |
| Une seule voix (7.4) | `analyserLigne` et Optima rendent la même population sur un même jeu d'états | « règle dupliquée dans la page » |
| Pas de doublon avec l'étape 2 | `COLS_M1`, `SITUATIONS_MODE1`, `celluleSituation` inchangés | **« marquage en double avec l'étape 2 »** (nouvelle valeur `a_controler` dans `situation`) |
| Erreur lisible, sans blocage | moteur qui lève : phrase d'erreur, `zoneSimulateur` entier présent, champs saisissables | « erreur silencieuse » (rien affiché) ; « erreur prise pour n = 0 » |
| Pas de requête de plus | client simulé : compte des appels RPC identique avant et après | « second appel hors cache » |
| Pas de chargement à n = 0 | aucun script ni feuille de lexique chargé tant que la ligne n'est pas affichée | « lexique chargé au démarrage » |

## 10. Épreuve de non-régression du premier écran

Objectif : prouver que, quand n = 0, le premier écran d'Optima à 375 x 812 et 1280 x 800 est le même qu'avant le lot. « Captures avant et après » : la CI n'a pas de navigateur qui ouvre Optima connecté ; voici ce qui se fait sans, et ce que seule la recette prouve.

### 10.1 Sans navigateur (dans la suite, Node)
1. **Même HTML.** Avec le jeu fictif d'Optima (`nexus-achats-jeu-fictif.js`, `outils/recette/optima-mode1-recette.js`) et n = 0, on appelle les fonctions de rendu du premier écran (`rendreCartes`, `bande`, `rendreVue`, c'est-à-dire ce qui remplit `#achOnglets`, `#achBande`, `#pan-vue`) **avant** et **après** le lot et on compare les chaînes : elles doivent être **identiques**. La référence « avant » est le HTML rendu par le code de `production` au début de l'incrément 1, enregistré dans le dépôt comme empreinte (hash) et non comme page, avec la commande qui la régénère.
2. **Mêmes feuilles de style du premier écran.** Les règles CSS qui visent l'en-tête, les cartes de navigation, la bande et `pan-vue` ne changent pas : comparaison du texte de ces règles avant et après.
3. **Aucun élément nouveau en tête.** Les scripts chargés (liste de `<script>` et de `<link>` avant `</head>`) sont les mêmes quand n = 0 ; aucun lexique supplémentaire n'est chargé.

### 10.2 Avec un navigateur : géométrie, pas captures
Le dépôt sait mesurer des rectangles sur un banc (outils `outils/recette/cockpit-cls/mesure-cls.js`, `outils/recette/cockpit-montants/preuve-avant-apres.js`, épreuves Playwright). Protocole, dans un harnais (page copiée sans les scripts de session, client simulé, jeu fictif) :
- pour 375 x 812 et 1280 x 800, thèmes Jour et Nuit, relever `getBoundingClientRect` (x, y, largeur, hauteur) de l'en-tête, des trois cartes de navigation, de la bande et des dix premiers éléments de `pan-vue`, plus la hauteur du document ;
- enregistrer ces nombres **avant** (code de `production`) puis **après** (code du lot) ; l'épreuve exige l'égalité à 0 pixel ;
- mesurer l'indicateur de décalage de mise en page (`PerformanceObserver`, 12.10) : 0.
Ce que cela ne prouve pas : le rendu des pixels (anticrénelage, polices, images), les captures d'œil. Les captures avant et après, Jour et Nuit, 375 et 1280, restent un livrable de **la recette de Guardian** (section 8 du référentiel). La CI affirme les rectangles identiques ; seule la recette affirme que l'écran est le même à l'œil.

Si Playwright n'est pas résoluble dans la tâche de suite (il l'est dans le banc de fumée, mais ce banc ne connecte pas Optima), le point 10.2 est livré comme outil et mesuré par Guardian ; 10.1 reste dans la suite.

## 11. Protocole de mesure des performances (pour Guardian)

Je ne mesure rien : ce protocole est écrit pour Guardian. Objectif : la tête d'Optima ne recule pas.

**Ce qui est mesuré, avant puis après** (même jeu, même site pilote ou Test, même machine, Chromium) :
1. **Octets chargés** à l'ouverture (transfert et décompressé) : liste des requêtes, par type (script, feuille, image). Attendu : **identique à n = 0** ; quand n > 0, seulement le petit lexique chargé au premier affichage de la ligne.
2. **Nombre et profondeur des requêtes** (réseau, à l'ouverture) : même compte de requêtes RPC `nexus_stock_lire_etat` (une), aucune requête de ventes ni de configuration de plus. Outil : `outils/banc-fumee/suivi-requetes.js`.
3. **Chemin critique du premier écran** : marqueurs posés par la page (à ajouter par l'incrément 1 si absents, sans effet visuel) : début du chargement, fin du premier rendu (`#achCorps[data-state="ready"]`), fin de la lecture du stock (`completerStock`). Temps entre le premier et le deuxième marqueur : inchangé.
4. **Décalage de mise en page** (`PerformanceObserver`) : 0 sur le premier écran ; sur le Simulateur, noter le décalage unique quand la ligne apparaît (n > 0), attendu.
5. **Charge** (12.10) : processeur ralenti six fois, 12 contextes en parallèle, jeu de 5 et jeu de n > 10 ; lecture 40 s après le chargement ; une page qui perd un résultat est refusée.

**Méthode** : trois à cinq passes par état, médiane, à froid (cache vidé) et à chaud. Deux états de données : n = 0 (cas du site pilote) et n > 0 sur Test avec un jeu fictif de produits `theorique_seul` (aucune donnée réelle). Résultats publiés en agrégats, sans nom de produit.

**Seuils proposés (à arbitrer)** : aucun octet de plus quand n = 0 ; un seul appel RPC de stock ; temps de premier rendu dans le bruit de mesure observé avant le lot (la marge est fixée par Guardian d'après l'écart entre passes, pas devinée ici).

**Ce que ni la fiche ni la CI ne prouvent** : les temps sur appareil réel (téléphone d'entrée de gamme), Safari iOS.

## 12. Découpage en incréments

Ordre de Guardian : le code vient après STOCK-RAPPROCHEMENT-2 « base » ; cette fiche n'engage aucun code.

| Incrément | Contenu | Dépend de | Preuve |
| --- | --- | --- | --- |
| **1. Moteur** | `aControlerAvantReassort(etats)` dans `nexus-stock-moteur.js` ; `analyserLigne` et `candidatsConseiller` l'appellent ; #671 reprise (la carte Conseiller et la liste gardent leur forme) | STOCK-RAPPROCHEMENT « base » (fait) | épreuves de #671 conservées, plus « une seule voix » ; aucun écran touché |
| **2. Ligne et dépli dans Optima** | insertion dans le Simulateur, états, lexique chargé à la demande, `nexus-reappro-carte-liste.js` réutilisé | 1 ; arbitrages A1, A3, A4, A5 | épreuves de 9.3 ; non-régression du premier écran (10.1) |
| **3. Mesures** | outil de géométrie avant / après (10.2) et marqueurs de performance, protocole de la section 11 remis à Guardian | 2 | recette de Guardian : captures Jour et Nuit, 375 et 1280, performances |

Chaque incrément est une PR brouillon, sans migration. Le site pilote n'ayant aucun produit `theorique_seul` parmi les produits actifs aujourd'hui (mesure de Guardian), l'incrément 2 est **vérifié sur Test avec un cas simulé**, pas déclaré vérifié à l'écran sur le site pilote.

## 13. Arbitrages pour le gérant

Chaque arbitrage : la question, ma recommandation, l'alternative.

- **A1. Où la ligne ?** Recommandation : en tête du **Simulateur** (là où l'on prépare la commande), jamais dans la Vue d'ensemble. Alternative : au-dessus du tableau de l'Assortiment (analyse, pas préparation).
- **A2. Une seule règle, dans le moteur de stock.** Recommandation : `aControlerAvantReassort` dans `nexus-stock-moteur.js`, appelée par le réassort, la carte Conseiller et Optima ; #671 reprise (incrément 1). Alternative : appeler `analyserSite` depuis Optima (script, configuration et ventes en plus, rien quand le réassort global est désactivé).
- **A3. Réassort global désactivé sur un site.** Recommandation : la ligne ne dépend pas de ce réglage (le contrôle du stock vaut quel que soit le logiciel de gestion). Alternative : la masquer quand il est désactivé, comme le Conseiller. À trancher par le gérant : c'est une règle métier.
- **A4. Lexique sans les 88 Ko.** Recommandation : un petit fichier de lexique chargé au premier affichage de la ligne, relié à `nexus-vocabulaire.js` (modèle `nexus-vocabulaire-tarif.js`). Alternatives : charger tout `nexus-vocabulaire.js` dans Optima (88 081 octets) ; écrire les phrases dans la page (refusé).
- **A5. Marquage dans la table de décision et « étape 2 ».** Recommandation : **ne garder que la ligne**, pas de marquage dans la colonne Situation (autre axe que la couverture ; troisième mention sur un même produit). Repli : texte « À contrôler » dans la cellule Référence, seulement après la première recette. **Question au gérant** : « l'étape 2 », est-ce bien Décider et son compteur « n à examiner » ? La fiche ne le suppose qu'en 2.3.
- **A6. Dépli ou panneau ?** Recommandation : dépli sur place (aucun panneau dans Optima ; pas de piège à focus à écrire). Alternative : panneau latéral, à écrire et éprouver.
- **A7. Erreur de lecture.** Recommandation : une phrase discrète, jamais un silence (qui passerait pour n = 0). Alternative : se taire comme le fait Optima aujourd'hui pour le stock, au prix d'un faux « rien à contrôler ».
- **A8. Ligne sur la Vue d'ensemble aussi ?** Recommandation : non. Alternative : une pastille discrète sur la carte « Anticiper » seulement si n > 0 ; je ne la propose pas (règle 3).
- **A9. Cible des lignes de la liste.** Recommandation : aucune (pas de destination dans ce lot). Alternative : renvoi vers Inventaire pour contrôler, à décider avec le gérant et Guardian.

## 14. Ce qu'on ne fait pas

- Aucun code, aucune migration, aucune lecture de base dans ce tour. #671 n'est pas modifiée.
- Pas de carte d'indicateur, pas de bloc, pas de pastille en tête d'Optima ; pas de ligne sur la Vue d'ensemble.
- Pas de nouvelle valeur dans la colonne Situation, pas de nouvelle colonne dans la table de décision.
- Pas de modification de la règle de rapprochement ni de la fonction SQL ; pas de modification de `nexus-rapprochement.js` (règle propre à Optima, A6 de la fiche STOCK-RAPPROCHEMENT).
- Pas de commande, de saisie ni de validation depuis la liste ; pas de lien vers Inventaire dans ce lot (A9).
- Pas d'urgence, de tendance, de score ni de couleur d'état inventés ; pas d'emoji.
- Pas de chargement de `nexus-vocabulaire.js` (88 Ko) dans Optima.
- Pas de traitement des emojis des onglets de Paramètres Station, du badge « Professional » ni de « Vue bureau » : lot CHARTE-EMOJIS à part.

## 15. Compte rendu de conformité

| Exigence | Où dans la fiche | Conforme |
| --- | --- | --- |
| Format de fiche de la section 7 du référentiel (onze points) | 1 | oui |
| Premier écran à 375 x 812 et 1280 x 800 décrit | 1 (point 8), 3, 10 | oui, inchangé à n = 0 |
| États : chargement, aucune donnée, erreur, donnée non fiable | 4 | oui |
| Quatre états de donnée, jamais de faux zéro (12.3) | 4 | oui : l'erreur n'est pas confondue avec n = 0 |
| Un seul calcul, une seule voix (12.4) | 7.4 | oui, sous réserve de l'arbitrage A2 |
| Composants existants, aucun composant concurrent | 1 (point 6), 7.3 | oui : `.carte-op`, `.ach-btn`, liste de #671 |
| Jetons `--t-*`, aucune couleur en dur, aucun emoji | 8 | oui |
| Mouvement : durées `--m-*`, rien d'animé sur Bloquant ou Inconnu | 8 | oui |
| Constitution art. 12 : phrases du lexique, pas de jargon | 5 | oui, sous réserve de l'arbitrage A4 |
| Accessibilité : clavier, focus visible, ordre logique | 8 | oui |
| Pas de bouton sans destination réelle | 1, 6, A9 | oui : un seul bouton, « Voir », qui déplie |
| Règle 12.10 : règle, épreuve, mutants | 9.3 | oui |
| Non-régression du premier écran, captures avant et après | 10 | partiel : rectangles et HTML en CI, captures par la recette de Guardian |
| Performance mesurée avant et après | 11 | protocole écrit, aucune mesure faite ici |
| Largeurs et charge de 12.10 | 8, 11 | prévues, non exécutées |
| Aucun nom réel, aucun chiffre inventé, aucune lecture de base | toute la fiche | oui |

**Non fait, par nature de ce tour** : aucune maquette rendue, aucun rendu, aucune mesure, aucune donnée réelle. Le site pilote n'a aucun produit concerné aujourd'hui : la ligne n'y apparaîtrait pas.

**Réserve sur la fiche elle-même** : la formule « ligne de l'étape 2 » du relais n'est pas définie ; la fiche retient Décider et son compteur (2.3) et pose la question au gérant (A5).

