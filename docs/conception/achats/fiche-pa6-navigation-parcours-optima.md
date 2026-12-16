# Fiche de conception PA-6 : Optima, navigation et parcours (Constater, Décider, Anticiper)

**Révision 3, après la validation de Guardian (#409, comm. 7779905526, sur la tête `1e15c63d`).** PA-6 redevient **documentation pure** : les assets, `nexus-icones.js`, les `?v=` et l'épreuve des icônes sont dans la PR d'icônes [nexus-vito#647](https://github.com/vito-sainte-marie/nexus-vito/pull/647) (« Optima : pictogrammes et icône de tuile »), fusionnée la première ; PA-3 et PA-6 se rebaseront dessus. Q7 tranchée (six filtres) et titre h2 masqué acceptés. Rév. 3 est repérée par « Rév. 3 ».

**Révision 2, après la revue de Guardian (#409, comm. 7779257987, sur la tête `fa1423ba`).** Hiérarchie validée. Arbitrages Q1 à Q6 et quatre corrections intégrés ; ils sont repérés par « Rév. 2 ». Fiche de conception seulement : aucune ligne de la page n'est modifiée par ce lot de documentation.

**Pictogrammes dédiés du gérant (comm. 7779516029, section 4.5), livrés par la PR #647.** **Suite fixée par Guardian** : PA-3 reste prioritaire. Les maquettes et captures de PA-6 ne viennent qu'**après l'annonce de la tête de PA-3**, avec cette révision. Aucun code de page dans PA-6 avant la revue des maquettes par Guardian.

Sources : décision du gérant relayée par Guardian (#409, comm. 7778890386, section 2). Référentiel : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 7, 11, 12.1 à 12.10). Skill : `nexus-design-experience` (`.claude/skills/nexus-design-experience/SKILL.md`). Base : `origin/production` à `82d144cc2f1107757f1141fb398e3a77570fce6c` (PA-4 fusionné, #643).

Périmètre : lot de présentation. Aucun calcul, droit ou isolation multisite ne change. Aucune migration, aucune lecture de base, données fictives (`JEU_FICTIF_ACHATS_V1`). Les deux modes d'analyse (mode 1, couverture économique du stock sans commande ; mode 2, couverture d'une livraison identifiée) sont en cours d'arbitrage chez Guardian et le gérant : **cette fiche ne conçoit pas le mode 1**. Elle ne fait que garder la navigation indépendante du mode actif (section 9).

## 1. Ce que la fiche décide, en une page

1. Les trois espaces sont confirmés par le gérant : **Vue d'ensemble = constater** (« Où en suis-je ? »), **Assortiment = décider** (« Quels produits privilégier ? »), **Simulateur = anticiper** (« Combien commander ? »).
2. La barre de trois onglets textuels est remplacée par **trois cartes de navigation compactes** : pictogramme NEXUS, intention en titre, nom de l'espace, phrase de finalité (textes arrêtés par Guardian). L'espace actif se reconnaît à trois signaux qui ne sont pas la couleur seule. La carte Décider porte un compteur neutre (Rév. 2).
3. Chaque espace a **un seul rôle**. Le tableau exhaustif **et le graphique d'une référence** quittent la Vue d'ensemble pour Assortiment (Rév. 2, Q1). La Vue d'ensemble garde les quatre cartes, le diagnostic, la liste courte des références à examiner et l'action « Examiner les références concernées ».
4. Les « références à examiner » sont celles dont le **besoin résiduel est supérieur à 0**, lu dans le moteur, triées par valeur immobilisée décroissante (règle A4), cinq au plus avec le nombre total. L'action ouvre Assortiment avec ce même ensemble comme filtre de lecture (Rév. 2, Q2).
5. Deux gestes relient les espaces : « Examiner les références concernées » (Vue d'ensemble vers Assortiment) et « Simuler une commande » (Assortiment vers Simulateur, référence présélectionnée, champs préremplis avec leur fiabilité).
6. Le **bandeau de contexte** est partagé par les trois espaces et **réserve la place du mode 1** (relevé, période d'observation, horizon, « Analyse historique », « Voir le périmètre analysé »), pour ne pas être redessiné au lot suivant (Rév. 2).
7. Les phrases de synthèse sont **composées depuis les sorties du moteur**. Vocabulaire : « horizon de 30 jours » en mode 1, « échéance fournisseur » seulement en mode 2. La navigation ne dépend pas du mode.
8. Les orientations d'Assortiment (Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test) sont **hors lot**. Aucun bouton sans destination.
9. Livrables à prévoir : maquettes bureau 1280 et mobile 390, Jour et Sombre, **après la tête de PA-3** ; parcours capturé ; grille du test des deux minutes (le gérant seul, tâches chronométrées) ; épreuves et mutants (règle 12.10).

## 2. Fiche au format du référentiel (section 7)

| Point | Réponse |
|---|---|
| Fonction de la page | Faire comprendre en moins de dix secondes que Optima répond à trois questions qui s'enchaînent (où en suis-je, quels produits privilégier, combien commander) et amener le gérant de l'une à l'autre sans qu'il cherche. |
| Utilisateurs | **Gérant, manager et créateur, sur leur station** (Rév. 2 : PA-3 ouvre la page aux managers). Le périmètre de station vient de la session, jamais d'un choix dans la page. |
| Canevas | A identité (en-tête, inchangé), D navigation et actions (nouvelles cartes de navigation, en haut), puis B synthèse et E détails et preuves propres à chaque espace. |
| Premier écran | À 375 x 812 et 1280 x 800 : en-tête, trois cartes de navigation, contexte, et la réponse de l'espace actif (diagnostic en Vue d'ensemble) sans défiler au bureau. |
| Composants réutilisés | `nx-entete--grand`, `.carte-op`, `nexus-icones.js` et `assets/icones/v2`, `montantHtml`, pastilles de fiabilité (`fiab`), filtres rapides, combobox de référence, bulles (i), `.retour`. |
| Composants nouveaux | Carte de navigation (un seul composant, trois instances) avec compteur neutre optionnel, bandeau de contexte partagé à emplacements réservés, liste courte des références à examiner avec bulle (i), bandeau de filtre hérité (« Filtre : références à examiner, 7 sur 120 », avec retrait), préremplissage avec pastille de fiabilité dans le Simulateur. |
| États | Chargement (squelette), vide (aucune référence), erreur de chargement, filtre sans résultat, référence absente (accès direct au Simulateur), données non disponibles (motif écrit une fois), les quatre états de donnée Mesuré, Estimé, Simulé, Non disponible. |
| Hors périmètre | Mode 1 (couverture économique du stock), ses calculs et ses libellés (seule la **place** de ses éléments de contexte est réservée) ; orientations d'Assortiment ; raccordement aux données réelles (PA-3) ; nouveaux calculs ; définitions du lot R5. |

## 3. Analyse de la navigation actuelle

### 3.1 Ce que fait la page aujourd'hui (lu dans le code, aucun test visuel)

- Trois boutons textuels `.ach-onglet` (Vue d'ensemble, Assortiment, Simulateur) dans une barre soulignée. Même police, même poids, même taille ; l'actif n'est distingué que par la couleur du texte et un soulignement cyan de 2 px.
- Les libellés désignent des **contenants**, pas des questions. Rien n'annonce ce que l'on y fait ni pourquoi passer de l'un à l'autre.
- **Vue d'ensemble** (`rendreVue`) : contexte, quatre cartes, bloc « À examiner en priorité », graphique et synthèse d'une référence, **tableau exhaustif**.
- **Assortiment** : une carte « Catégorie » et **le même tableau exhaustif** (`zoneTableau('a')`, mêmes lignes, mêmes filtres).
- **Simulateur** : paramètres, résultats, comparaison de trois commandes. Il se préremplit par « Simuler une commande » (`simulerRef`) mais sans dire d'où vient la valeur ni sa fiabilité.
- État partagé (`E` : période, catégorie, recherche, filtre, tri, référence) : déjà commun aux deux tableaux. La référence est gardée en `sessionStorage`. Le hash ne porte que l'onglet.
- « Examiner la référence » (`examiner`) reste **dans la Vue d'ensemble** : il déplie une ligne du tableau d'en dessous. Il ne conduit jamais à Assortiment.

### 3.2 Pourquoi la complémentarité ne se voit pas

| # | Cause | Effet pour le gérant |
|---|---|---|
| 1 | Assortiment est une copie du tableau de la Vue d'ensemble, sans rien de propre. | Deux onglets pour la même chose : il ne comprend pas pourquoi il y en a deux. |
| 2 | Les libellés nomment des contenants. | Il ne sait pas quelle question chaque espace traite. |
| 3 | Aucun geste ne relie les espaces, sauf « Simuler une commande ». | Le parcours (constater, décider, anticiper) n'existe pas ; chaque espace est une impasse. |
| 4 | Le contexte (station, période, actualisation, fiabilité) n'apparaît qu'en Vue d'ensemble. | En Assortiment et au Simulateur, il ne sait plus sur quelle période ni quelle station il raisonne. |
| 5 | Les onglets sont discrets et identiques. | L'espace actif et les deux autres ont le même poids visuel ; la barre ressemble à un filtre, pas à un plan du parcours. |
| 6 | Le simulateur préremplit sans le dire. | Il ne sait pas si un chiffre vient de ses données ou d'une hypothèse. |

## 4. Hiérarchie proposée : trois cartes de navigation

### 4.1 Anatomie d'une carte (piste du gérant)

```
┌──────────────────────────────┐
│ [picto]  CONSTATER           │   titre : l'intention (Manrope 600)
│          Vue d'ensemble      │   nom de l'espace (Plex Sans, atténué)
│ Où en suis-je ?              │   la question (Plex Sans 14)
│ Voir l'état des achats, ce   │   une phrase de finalité (≤ 2 lignes)
│ qui est couvert et ce qui    │
│ demande un regard.           │
└──────────────────────────────┘
```

| Élément | Règle |
|---|---|
| Titre | L'intention : « Constater », « Décider », « Anticiper ». Un verbe, jamais un nom de menu. |
| Nom de l'espace | « Vue d'ensemble », « Assortiment », « Simulateur » : le nom reste, pour se repérer et pour les liens existants. |
| Question | « Où en suis-je ? », « Quels produits privilégier ? », « Combien commander ? ». |
| Finalité (Rév. 2, textes arrêtés par Guardian, tirés du cahier) | Constater : « Voir où en sont vos achats et vos stocks. » Décider : « Analyser chaque référence et préparer vos décisions. » Anticiper : « Vérifier les conséquences d'une commande avant de la passer. » Étiquettes statiques, sans chiffre, identiques dans les deux modes. |
| Pictogramme (Rév. 2, pictogrammes dédiés du gérant, #409 comm. 7779516029) | `optima-constater` (Vue d'ensemble), `optima-decider` (Assortiment), `optima-anticiper` (Simulateur), en remplacement des icônes provisoires `mod-resultats`, `mod-produits` et `act-calculatrice`. Intégration en 4.5. |
| Compteur (Rév. 2, Q3) | **Sur la carte Décider seulement** : le nombre de références à examiner (même ensemble que la liste courte et que le filtre), **lu dans le moteur**, en couleur neutre (aucune teinte d'alerte, aucun rouge ni ambre), avec le mot « à examiner » écrit. **Absent** si la valeur n'est pas disponible ; jamais « 0 » affiché pour un ensemble non calculé. Si l'ensemble est calculé et vide, la pastille est omise et la liste dit « Aucune référence à examiner. » |
| Composant | `.carte-op` (12.2) : contour de 1 px, aucune bordure latérale colorée, survol de 180 ms, rayon 12 px. Aucune couleur en dur, jetons `--t-*`. |
| Cible | Toute la carte est le bouton ; 44 px de haut au minimum. |
| Rôle | `role="tab"` conservé (tablist, flèches, Home, Fin, `aria-selected`, `aria-controls`) : les panneaux existants et leurs identifiants ne changent pas. |

### 4.2 L'espace actif est évident (trois signaux, jamais la couleur seule)

1. **Contour** cyan de 1 px sur toute la carte et fond `--t-raised` ; les deux autres cartes sont au contour de la ligne neutre.
2. **Texte** : titre en poids 700 et nom d'espace en couleur pleine ; les cartes inactives sont atténuées (couleur `--t-mid`), jamais grisées au point de passer sous le contraste AA.
3. **Marque écrite** : une pastille « Vous êtes ici » (texte, 11 px minimum) sur la carte active, plus `aria-current="page"`. Lue par les lecteurs d'écran.
4. **Rév. 2 : pas de h2 visible qui répète la question.** La question est déjà écrite dans la carte active ; la répéter coûte environ 30 px verticaux et fait passer le diagnostic sous la ligne de flottaison (mesure en 4.4). Pour les lecteurs d'écran et le focus d'arrivée, l'espace garde un **titre h2 présent mais masqué visuellement** (même texte que la question), qui reçoit le focus à l'arrivée dans l'espace.

### 4.3 Maquette bureau (1280, esquisse, Rév. 2)

```
Optima  · Acheter juste. Vendre mieux.                                  ☰ Menu
────────────────────────────────────────────────────────────────────────────
┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
│ [i] CONSTATER  ●Ici   │ │ [i] DÉCIDER   [7 à    │ │ [i] ANTICIPER         │
│ Vue d'ensemble        │ │ Assortiment   examiner]│ │ Simulateur            │
│ Où en suis-je ?       │ │ Quels produits        │ │ Combien commander ?   │
│ Voir où en sont vos   │ │ privilégier ?         │ │ Vérifier les consé-   │
│ achats et vos stocks. │ │ Analyser chaque…      │ │ quences d'une…        │
└───────────────────────┘ └───────────────────────┘ └───────────────────────┘
Bandeau de contexte (section 5.5), deux lignes au plus
[4 cartes : Rentabilité · Immobilisation · Financement · Rotation]
Diagnostic : phrases composées depuis le moteur (section 8)
À examiner (7) ⓘ  : liste courte, cinq lignes au plus    [Examiner les références concernées]
```

### 4.4 Mesure du h2 à 1280 x 800 (lecture d'agent, pas une recette)

Lecture des positions dans le DOM de la page actuelle (`origin/production` à `82d144cc`, banc fictif, fenêtre 1280 x 800, bureau, Jour), en pixels depuis le haut du document :

| Élément | Haut | Bas |
|---|---|---|
| Barre d'onglets actuelle | 318 | 363 |
| Contexte actuel | 377 | 491 |
| Quatre cartes | 505 | 703 |
| Bloc « À examiner en priorité » actuel | 740 | 862 |
| Ligne de flottaison | | 800 |

Projection pour la révision 2, sans h2 visible : cartes de navigation de 88 px à la place des onglets de 45 px (+43), bandeau de contexte ramené à deux lignes d'environ 72 px (-42 par rapport aux 114 px actuels, sur la base du bandeau compact de 5.5), puis les quatre cartes : le bas des quatre cartes tombe vers 705, et le **diagnostic (trois lignes d'environ 24 px) commence vers 720 et se termine vers 792 : visible dans les 800 px**. Avec un h2 visible (environ 30 px de plus), le diagnostic se termine vers 822 : **sous la ligne de flottaison**. Conclusion : **le h2 visible n'est pas gardé**. La mesure sera refaite par l'épreuve N20 sur le banc au code ; en dessous de la marge de 8 px, le bandeau de contexte est réduit à une ligne en bureau.

À 390 x 844 (mobile), la répétition est de toute façon exclue : la question de l'espace actif figure déjà sous la rangée de cartes (section 6).

### 4.5 Pictogrammes dédiés : intégration (Rév. 3 : livrée par la PR #647, pas par PA-6)

Les assets (`assets/icones/v2/optima-constater`, `optima-decider`, `optima-anticiper`, commit `f08204a4`), leurs trois entrées dans `nexus-icones.js`, le relèvement des `?v=` et l'épreuve `test_optima_icones_20261216.js` sont **dans la PR d'icônes #647**, avec `mod-optima` pour la tuile de Produits. PA-6 ne contient plus aucun fichier hors de `docs/` et **s'appuie sur #647** (rebase après sa fusion).

| Règle (note du gérant) | Application par la page PA-6 |
|---|---|
| Remplacement **local** | Le choix de l'icône de chaque carte se fait dans **la table des cartes de navigation d'Optima** (une ligne par espace), jamais dans les registres partagés. `mod-resultats`, `mod-produits` et `act-calculatrice` restent en place pour leurs autres usages. |
| Tailles | Jusqu'à 24 px CSS : `-24.svg` (Sombre) et `-24-jour.svg` (Jour). Au-delà : WebP @1x, @2x, @3x (48, 96, 144 px), suffixe `-jour` avant `@` en thème clair. Le registre de #647 résout ces chemins. |
| Carte compacte | 24 px **y compris sur tablette**. Les SVG détaillés sont réservés aux grandes tailles (non utilisées par les cartes de navigation). |
| Accessibilité | Icône décorative : `alt=""` et `aria-hidden="true"`. La carte garde son libellé accessible (intention et nom d'espace). Cible tactile de la carte : 44 px au minimum. |
| La coche de Décider | Elle fait partie du dessin. **Elle n'indique aucune validation métier** : aucune logique, aucun état, aucune couleur d'état ne s'y attache ; elle ne change jamais avec les données. |

Épreuves du registre et des fichiers (N23, N24, une partie de N25 et de N27) : déjà dans #647. Épreuves de page (rendu de l'icône décorative, cible de 44 px, absence d'état sur la coche) : N25 à N27, au code de PA-6.

## 5. Ce que contient chaque espace

### 5.1 Tableau de déplacement (Rév. 2)

| Bloc | Aujourd'hui | Demain |
|---|---|---|
| Contexte (station, période, actualisation, fiabilité) | Vue d'ensemble seulement | **Bandeau partagé** (5.5), sous les cartes de navigation, dans les trois espaces |
| Quatre cartes d'indicateurs | Vue d'ensemble | Vue d'ensemble (inchangé) |
| Diagnostic en phrases | deux phrases dans le bloc prioritaire | Vue d'ensemble, composé depuis le moteur (section 8) |
| « À examiner en priorité » (une référence) | Vue d'ensemble | Vue d'ensemble : **liste courte** (cinq au plus, avec le nombre total), la première étant la référence prioritaire |
| **Graphique et synthèse d'une référence** | Vue d'ensemble | **Assortiment**, dans le détail de la référence ouverte (Q1) |
| **Tableau exhaustif, filtres, tri, détail de ligne** | Vue d'ensemble **et** Assortiment | **Assortiment seulement** |
| « Examiner la référence » | Déplie une ligne dans la Vue d'ensemble | « Examiner les références concernées » ouvre Assortiment filtré ; « Examiner » sur une ligne de la liste ouvre Assortiment sur cette référence, détail et graphique ouverts |
| « Simuler une commande » | Vue d'ensemble et lignes du tableau | Détail de référence d'Assortiment ; la liste courte de la Vue d'ensemble n'a que « Examiner » (un seul geste par ligne) |
| Paramètres, résultats, comparaison | Simulateur | Simulateur (inchangés) + rappel de la référence et fiabilité des champs préremplis |

### 5.2 Vue d'ensemble : constater, « Où en suis-je ? »

Contenu, dans l'ordre : bandeau de contexte, quatre cartes, diagnostic, liste courte des références à examiner, action « Examiner les références concernées ». Plus de tableau, plus de graphique : la Vue d'ensemble est plus courte, au service du test des deux minutes.

**Liste courte (Rév. 2, Q2).**

| Point | Règle |
|---|---|
| Ensemble | Les références dont le **besoin résiduel est supérieur à 0**, lu dans le moteur. Mode 2 : le besoin par commande (`besoinResiduel`, max(0, montant moins CA attribuable)). Mode 1 : le besoin résiduel théorique, références sans vente comprises (calcul à venir, hors de cette fiche). La page ne calcule rien : elle lit un champ par référence. |
| Ordre | **Valeur immobilisée décroissante** (règle A4, inchangée). La première référence de la liste reste la référence prioritaire. Aucun score. |
| Affichage | Cinq références au plus, avec le **nombre total** (« 5 références sur 7 »). Chaque ligne : libellé, valeur immobilisée, besoin résiduel, une seule action « Examiner ». |
| Règle écrite | Une bulle (i) sur le titre de la liste énonce la règle en mots : « Références dont le besoin résiduel est supérieur à zéro, classées par valeur immobilisée décroissante. » (texte tiré du moteur ou du vocabulaire, pas de nombre). |
| Action | « Examiner les références concernées » ouvre Assortiment avec **ce même ensemble** comme filtre (même fonction de sélection, un seul passage dans le code), nombre de lignes égal au nombre annoncé. |
| Nature | Un **filtre de lecture**, pas une orientation. Les orientations (Conserver, Retrait proposé, etc.) restent hors lot. |
| Cas limites | Ensemble vide : « Aucune référence à examiner. » sans bouton ; besoin non disponible pour une référence : elle n'est pas comptée, le nombre de références non évaluées est écrit (« 3 références sans besoin calculable »), motif en bulle. |

### 5.3 Assortiment : décider, « Quels produits privilégier ? »

Contenu : bandeau de contexte, bandeau de filtre hérité (« Filtre : références à examiner, 7 sur 120 » avec « Retirer le filtre »), rangée de filtres rapides, recherche, tri, **tableau exhaustif** (200 lignes visibles, rendu progressif), **détail de la référence ouverte avec son graphique et sa synthèse** (Rév. 2, Q1), et « Simuler une commande ».

- Le détail de ligne reprend les blocs PA-4 aujourd'hui en Vue d'ensemble : sélecteur de référence, synthèse économique (65 / 35), graphique, mention du délai, « Voir le calcul », détails économiques. Au mobile, le graphique garde ses règles de PA-4 (largeur réelle, 11 px au minimum).
- Un seul détail de référence est ouvert à la fois ; il reste ouvert au retour dans l'espace.
- **Rangée de filtres (Rév. 3, Q7 tranchée par Guardian, comm. 7779905526)** : **six filtres**, dans cet ordre : **Couverts, Partiellement couverts, Données à compléter, Prix d'achat à compléter, Sans vente observée, Ruptures identifiées**. Le gérant a explicitement demandé « Prix d'achat à compléter » (convention 7 du mode 1) : sa décision **prime sur la limite de cinq de A5, pour ce seul filtre** ; rien d'autre ne s'ajoute. Le filtre n'est **rendu que si le moteur fournit son compte** (aucun bouton sans destination) ; son libellé, sa règle et son compte sont lus dans `FILTRES`. **Mobile** : la rangée **défile horizontalement dans son conteneur** et ne fait jamais déborder la page ; la page garde `scrollWidth` égal à la largeur de la fenêtre à 320 et 390 (épreuve N21).
- **Hors lot** : orientations Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test. Ni colonne, ni bouton, ni filtre, ni libellé, ni emplacement réservé.

### 5.4 Simulateur : anticiper, « Combien commander ? »

Contenu : rappel de la référence simulée et du contexte, paramètres, résultats, comparaison de trois commandes.

- Arrivée par « Simuler une commande » : référence sélectionnée et **chaque champ prérempli avec la valeur de la référence et sa fiabilité** : pastille Mesuré, Estimé ou Non disponible à côté du champ, motif écrit une fois quand le champ reste vide (jamais 0). Phrase d'en-tête composée : « Simulation préremplie pour [libellé]. »
- Arrivée directe (`#simulateur`, sans référence) : la référence mémorisée de la session si elle existe, sinon les valeurs d'origine du jeu, avec « Aucune référence choisie : valeurs d'origine. » et un lien « Choisir une référence » qui ouvre Assortiment.
- Un changement de champ reste une **simulation** (état Simulé) ; rien n'est enregistré.

### 5.5 Bandeau de contexte partagé : place réservée au mode 1 (Rév. 2, correction 2)

Le bandeau est un composant unique, commun aux trois espaces. Il est conçu **une fois** avec ses emplacements pour que le raccordement du mode 1 ne le redessine pas.

| Emplacement | Contenu | Mode 2 (aujourd'hui) | Mode 1 (à venir, non conçu ici) |
|---|---|---|---|
| 1 | Station et période de la page | affiché | affiché |
| 2 | Catégorie | affiché | affiché |
| 3 | Actualisation, fiabilité générale | affiché | affiché |
| 4 | **Date et ancienneté du relevé de stock** | masqué | affiché (« Relevé du 14/12/2026, il y a 2 jours », valeurs lues du moteur) |
| 5 | **Période d'observation des ventes** | masqué | affiché |
| 6 | **Horizon**, avec raccourcis (par exemple 15, 30, 60 jours : liste lue de la configuration) | masqué | affiché ; champ modifiable (paramétrable) |
| 7 | Mention **« Analyse historique »** | masqué | affiché |
| 8 | Action **« Voir le périmètre analysé »** | masqué | affiché (destination : le panneau du périmètre, au lot du mode 1) |
| 9 | Délai fournisseur supposé (i) | affiché | masqué |

Règles de gabarit : le bandeau tient sur **deux lignes au bureau** et sur une ligne repliée au mobile avec un panneau « Contexte » ; les emplacements masqués n'occupent aucune place (pas de trou) ; l'apparition des emplacements 4 à 8 **ne change pas la hauteur** du bandeau (ils remplacent le 9 et se logent dans la seconde ligne) ; aucun élément ne devient un bouton sans destination : « Voir le périmètre analysé » n'est rendu que lorsque son panneau existe. La **navigation reste indépendante du mode** (N10) ; seul ce bandeau et le contenu des espaces suivent le mode, par la même table de vocabulaire.

## 6. Version mobile (390 et 320)

```
Optima                              ☰ Menu
──────────────────────────────────────────
┌────────┐ ┌────────┐ ┌────────┐
│ [i]    │ │ [i]    │ │ [i]    │   trois cartes sur une ligne
│Constater│ │ Décider│ │Anticiper│  pictogramme + intention
│ ● Ici  │ │        │ │        │
└────────┘ └────────┘ └────────┘
Vue d'ensemble · Où en suis-je ?          nom + question de l'espace actif
Voir où en sont vos achats et vos stocks. finalité, une ligne
Station exemple · Décembre 2026 · …       contexte, une ligne (repliable)
…
```

| Règle | Détail |
|---|---|
| Trois cartes sur une ligne | Chacune au tiers de la largeur ; pictogramme 24 px, intention en une ligne ; **le nom de l'espace, la question et la finalité** ne sont affichés que pour l'espace actif, sous la rangée (jamais coupés). |
| Cible | 44 px de haut au minimum, 100 px de large environ à 320 ; aucun mot coupé (« Anticiper » tient à 320). |
| Texte | 12 px au minimum ; aucune troncature. |
| Contexte | Une ligne ; le détail (période, catégorie) s'ouvre dans un panneau sous la ligne, comme en bureau. |
| Défilement | Les cartes de navigation défilent avec la page (pas de barre collée) : le tableau et le graphique ont besoin de la hauteur. Un retour en haut n'est pas ajouté. |
| Tableau (Assortiment) | La version mobile du tableau de PA-4 est reprise telle quelle, sans modification. |
| Contenu | Une colonne, dans l'ordre : cartes d'indicateurs (2 x 2), diagnostic, liste courte (cinq lignes au plus, une action par ligne), action. Le compteur de la carte Décider tient sous le titre (« 7 à examiner »), sans agrandir la carte. |
| Bandeau | Une ligne repliée ; les emplacements du mode 1 (5.5) se logent dans le panneau « Contexte », sans changer la ligne. |
| Rangée de filtres | Défilement horizontal, y compris la place du filtre « Prix d'achat à compléter ». |

## 7. Parcours complet et contexte conservé

### 7.1 Le parcours (capturé de bout en bout après la tête de PA-3)

| Étape | Espace | Geste | Résultat attendu |
|---|---|---|---|
| 1 | Vue d'ensemble | Ouverture de la page | Cartes de navigation (compteur sur Décider), contexte, quatre cartes, diagnostic |
| 2 | Vue d'ensemble | Lecture du diagnostic et de la liste courte | « 5 références sur 7 » (nombre lu du moteur), règle dans la bulle (i) |
| 3 | Vue d'ensemble | « Examiner les références concernées » | Assortiment s'ouvre, filtre actif visible, 7 lignes, contexte identique |
| 4 | Assortiment | Ouverture du détail de la première référence | Graphique et synthèse de la référence, valeurs et fiabilités, motifs en mots |
| 5 | Assortiment | « Simuler une commande » dans le détail | Simulateur s'ouvre, référence sélectionnée, champs préremplis avec leur fiabilité |
| 6 | Simulateur | Modification de la quantité | Résultats en état Simulé, comparaison de trois commandes |
| 7 | Simulateur | Retour à Constater par la carte | Même station, période, catégorie, même référence ; position de défilement retrouvée |

### 7.2 Contexte conservé

| Élément | Porteur | Conservé quand… |
|---|---|---|
| Station | Configuration du site (lecture seule) | toujours |
| Période, catégorie | État `E` partagé | on change d'espace, on revient |
| Recherche, filtre rapide, tri, sens, nombre de lignes visibles, lignes dépliées | État `E` partagé | idem ; un filtre posé par « Examiner les références concernées » est un filtre ordinaire, retirable |
| Référence courante | `E.ref` et `sessionStorage` | idem et au rechargement de la session |
| Position de défilement | Mémorisée **par espace** (en mémoire, à la sortie de l'espace) | on revient dans l'espace |
| Paramètres du simulateur | `E.params` | on revient au Simulateur (inchangé) |
| Espace courant | Hash (`#vue`, `#assortiment`, `#simulateur`) | lien direct, rechargement, retour arrière du navigateur |

Règles : aucune donnée n'est conservée en dehors de la session ; rien n'est écrit en base ; aucune perte silencieuse (si un filtre masque la référence demandée, il est retiré et le dit : « Filtre retiré pour afficher la référence. », comportement actuel conservé).

## 8. Phrases de synthèse : composées, jamais en dur

Règle (12.4) : un seul calcul, une seule voix. La page **n'écrit aucune phrase de diagnostic ni aucun chiffre en dur**. Chaque phrase est un **gabarit à trous** dont les trous sont lus dans les sorties du moteur.

| Phrase (exemple du cahier, donné à titre d'exemple) | Trous | Source |
|---|---|---|
| « Vos ventes couvrent [x] % de vos achats. » | pourcentage, existence de la couverture | `agregerCommandes` : `couverture_globale` (état Non disponible : la phrase est remplacée par le motif écrit, jamais « 0 % ») |
| « [n] références demandent un regard. » | nombre | nombre total de l'ensemble « besoin résiduel supérieur à 0 », source unique avec la liste, le compteur de la carte Décider et le filtre |
| « La première référence à examiner est [libellé]. » | libellé | première de la liste triée par valeur immobilisée décroissante (règle A4) parmi les références dont le besoin résiduel est supérieur à 0 (Q2) |
| « [n] références n'ont pas assez de données. » | nombre | filtre `donnees_a_completer` |

Contraintes :
- Si un trou est absent ou non disponible, la phrase **change de forme** (motif écrit) ; elle ne dit jamais un chiffre par défaut.
- Aucune comparaison à 100 dans la page : la page lit `achat_couvert_par_les_ventes`.
- Aucune tendance, urgence ou causalité inventée (Conseiller, article 12 de la Constitution).
- **Vocabulaire selon le mode** : la fiche **prévoit** un point d'entrée unique, un dictionnaire de vocabulaire fourni avec le mode actif (`horizon de 30 jours` en mode 1, `échéance fournisseur` en mode 2). Aujourd'hui un seul mode existe : le dictionnaire du mode 2 est utilisé. Le mode 1 n'est pas conçu ici.
- Aucun mot de mode (« horizon », « échéance ») dans les cartes de navigation.

## 9. Navigation indépendante du mode actif

Les cartes de navigation, leurs titres, questions et finalités ne dépendent d'aucune donnée : même texte, même structure, même ordre quel que soit le mode. Seul le **contenu** des espaces (libellés, infobulles, phrases) suit le mode, par le point d'entrée de la section 8. Quand le mode 1 sera validé, le lot qui le branche ne touche pas à la navigation. Épreuve N10.

## 10. Aucun bouton sans destination

| Contrôle | Où | Destination |
|---|---|---|
| Carte « Constater », « Décider », « Anticiper » | en tête | l'espace correspondant |
| « Examiner les références concernées » | Vue d'ensemble | Assortiment filtré |
| « Examiner » (ligne de la liste courte) | Vue d'ensemble | Assortiment, référence dépliée avec son graphique |
| « Simuler une commande » | Assortiment (détail de référence) | Simulateur prérempli |
| Bulle (i) de la liste courte | Vue d'ensemble | règle de l'ensemble, en mots |
| Filtre « Prix d'achat à compléter » | Assortiment | tableau filtré ; rendu seulement quand le moteur le fournit |
| « Retirer le filtre » | Assortiment | tableau complet |
| « Choisir une référence » | Simulateur (accès direct sans référence) | Assortiment |
| « Voir le calcul », (i) | cartes et graphique | panneau et bulle (PA-4) |

Aucun autre bouton n'est ajouté. Les orientations (Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test) n'ont ni bouton, ni libellé, ni filtre.

## 11. États

| État | Comportement |
|---|---|
| Chargement | Squelette des cartes de navigation dès le premier rendu (les cartes sont statiques, donc visibles tout de suite), squelette de l'espace actif ; CLS à 0 à l'ouverture et au changement d'espace. |
| Aucune référence | Message dans l'espace actif ; les cartes restent actives ; « Examiner » n'est pas proposé. |
| Erreur de chargement du jeu | Message écrit une fois ; navigation encore utilisable. |
| Filtre sans résultat | Message « Aucune référence ne correspond à ce filtre. » et « Retirer le filtre ». |
| Référence absente (accès direct au Simulateur) | Section 5.4. |
| Valeur non disponible | Motif écrit une fois, jamais zéro. |
| Mouvement réduit | Aucune transition de carte ; changement d'espace immédiat. |

## 12. Épreuves et mutants (règle 12.10, liste mise à jour, Rév. 2)

Toutes dans un nouveau `test_achats_pa6_<date>.js` (arbre construit, navigateur sans réseau, **écrit après la revue des maquettes**), avec la charte (`test_charte_interface.js`, 0 écart). Les tests PA-4 et PA-1 qui lisent le tableau ou le graphique dans la Vue d'ensemble sont réancrés vers Assortiment.

| # | Règle | Épreuve | Mutant |
|---|---|---|---|
| N1 | Trois cartes : pictogramme, intention en titre, question, finalité (textes de Guardian) ; une seule active (`aria-selected`, `aria-current`) ; cible 44 px | Contenu comparé aux trois textes arrêtés, nombre d'actives, tailles mesurées à 1280, 390, 320 | deux cartes actives ; carte sans pictogramme ; titre = nom d'espace ; finalité modifiée |
| N2 | Espace actif évident par trois signaux non chromatiques | Contour, poids, marque « Vous êtes ici » lus par `getComputedStyle` ; contraste de l'inactif ≥ AA en Jour et Sombre | style actif supprimé ; marque supprimée |
| N3 | Le tableau exhaustif **et le graphique** n'existent plus en Vue d'ensemble | Lignes de tableau et graphiques = 0 en Vue d'ensemble ; en Assortiment, lignes = périmètre, graphique dans le détail ouvert | tableau ou graphique aussi rendu en Vue d'ensemble |
| N4 | « Examiner les références concernées » ouvre Assortiment avec **le même ensemble** | Espace actif, filtre actif, identifiants des lignes égaux aux identifiants de la liste complète du moteur (besoin résiduel supérieur à 0), nombre égal au nombre annoncé | ouvre sans filtre ; filtre sur un autre critère ; ensemble différent de la liste |
| N5 | « Simuler une commande » préremplit avec fiabilité | Référence sélectionnée, valeurs égales au jeu, une pastille par champ, motif pour champ vide | pas de préremplissage ; fiabilité absente ; zéro pour manquant |
| N6 | Contexte conservé | Période, catégorie, recherche, filtre, tri, référence, lignes dépliées, position de défilement identiques après un aller-retour | réinitialisation à chaque changement |
| N7 | Accès direct | Chaque hash ouvre l'espace et un premier écran complet ; retour arrière | hash ignoré |
| N8 | Phrases composées | Changer le jeu change la phrase ; aucune phrase ni nombre de diagnostic dans le code source ; état non disponible donne le motif | phrase en dur ; zéro par défaut |
| N9 | Vocabulaire par mode | Mode 2 : « échéance fournisseur » présent, « horizon » absent des textes de la page | mot de l'autre mode écrit en dur |
| N10 | Navigation indépendante du mode | Texte et structure des cartes identiques avec le mode 2 et un mode simulé de test ; **bandeau : mêmes emplacements** | mot de mode dans une carte |
| N11 | Aucun bouton sans destination | Chaque contrôle visible produit un effet vérifié ; aucun libellé d'orientation dans la page ; le filtre « Prix d'achat à compléter » n'est rendu que si le moteur le fournit | bouton « Conserver » ajouté sans destination ; filtre rendu sans règle |
| N12 | Mobile | 320 et 390 : trois cartes sur une ligne, aucun débord horizontal, aucun mot coupé, texte ≥ 12 px, cible ≥ 44 px | débord provoqué par un `min-width` |
| N13 | Clavier et lecteur d'écran | Flèches, Home, Fin ; focus sur le titre masqué de l'espace à l'arrivée ; ordre de tabulation | flèches supprimées ; focus perdu |
| N14 | Aucun calcul ne change | Valeurs des cartes, du tableau et du simulateur identiques avant et après | une valeur modifiée dans le moteur |
| N15 | Performance et CLS | CLS 0 à l'ouverture et au changement d'espace ; changement d'espace ≤ 100 ms à 3 000 références générées | rendu du tableau recalculé à chaque changement |
| N16 | Jour et Sombre | Pas de couleur en dur ; `test_charte_interface.js` 0 écart ; contrastes | couleur en dur dans une carte |
| N17 | Compteur de la carte Décider | Valeur égale au nombre total de la liste ; couleur neutre (aucune teinte d'alerte, lue en computed) ; absent quand la valeur est non disponible ; jamais « 0 » pour un ensemble non calculé | compteur en rouge ; « 0 » affiché sur non disponible ; compteur sur une autre carte |
| N18 | Liste courte | Cinq lignes au plus, nombre total écrit, ordre par valeur immobilisée décroissante, première = référence prioritaire, règle écrite dans la bulle (i) | ordre alphabétique ; six lignes ; bulle sans règle |
| N19 | Bandeau partagé, place du mode 1 | Même composant dans les trois espaces ; avec un jeu de test portant les éléments du mode 1, les emplacements 4 à 8 apparaissent **sans changer la hauteur** du bandeau (deux lignes bureau, une ligne mobile) ; « Voir le périmètre analysé » absent s'il n'a pas de destination | emplacement qui fait passer le bandeau à trois lignes ; bouton sans destination |
| N20 | **Titre h2 masqué visuellement mais présent** (focus et lecteurs d'écran, accepté par Guardian) ; diagnostic au-dessus de la ligne de flottaison | À 1280 x 800, le bas du diagnostic est à 792 px au plus (marge de 8 px) ; le h2 existe, a une boîte de 1 px au plus, reçoit le focus à l'arrivée et porte la question de l'espace | h2 visible restauré (le diagnostic passe sous la ligne) ; h2 supprimé |
| N21 | **Six filtres dans l'ordre arrêté**, rangée défilante au mobile | Ordre des libellés égal à : Couverts, Partiellement couverts, Données à compléter, Prix d'achat à compléter, Sans vente observée, Ruptures identifiées ; filtre « Prix d'achat à compléter » rendu seulement si le moteur fournit son compte (sinon cinq) ; compte lu du moteur ; **`document.documentElement.scrollWidth` égal à `innerWidth` à 320 et 390**, la rangée défile dans son conteneur | filtre rendu en dur ; ordre modifié ; rangée qui retourne à la ligne ou fait déborder la page |
| N22 | Utilisateurs | La page est accessible aux rôles gérant, manager et créateur (jeu de rôles du banc) et refusée aux autres | rôle caissier admis |

| N23 | Remplacement local des pictogrammes | Les trois identifiants Optima sont résolus par la table des cartes ; `mod-resultats`, `mod-produits`, `act-calculatrice` donnent encore leurs fichiers d'origine (**écrit dans #647 : `test_optima_icones_20261216.js`**) | remplacement non local qui écrase ou duplique une icône partagée |
| N24 | Taille et format par thème | ≤ 24 px : `-24.svg` et `-24-jour.svg` ; au-delà : WebP @1x, @2x, @3x avec `-jour` avant `@` (**écrit**) | bascule de taille erronée ; Jour ignoré ; SVG au lieu de WebP |
| N25 | Icône décorative | `alt=""` et `aria-hidden="true"` dans la page, libellé accessible porté par la carte (**registre écrit**, rendu dans la page au code) | `alt` non vide |
| N26 | Cible tactile de la carte | Hauteur et largeur de chaque carte ≥ 44 px à 1280, 390 et 320 (au code) | carte de 40 px |
| N27 | Coche de Décider sans sens métier | Aucune classe, aucun attribut de donnée, aucune couleur d'état sur l'icône ; même rendu quelles que soient les données (au code) ; fichiers sans script ni ressource externe (**écrit**) | classe d'état ajoutée sur l'icône ; SVG avec ressource externe |

Mutants listés dans le corps de la PR de code, comme en PA-4. Les mutants de N23, N24, N25 et N27 (fichiers) sont exécutés par `test_optima_icones_20261216.js`, dans #647.

## 13. Livrables prévus

### 13.1 Maquettes sur le banc (Rév. 2 : après la tête de PA-3)

À livrer **après l'annonce de la tête de PA-3**, avec cette révision, en données fictives, bureau 1280 x 800 et mobile 390 x 844 (320 en contrôle), Jour et Sombre : Vue d'ensemble, Assortiment (arrivée par l'action, filtre actif, détail avec graphique), Simulateur (arrivée par « Simuler une commande »), plus Simulateur en accès direct. Soit 4 écrans x 2 largeurs x 2 thèmes = 16 captures, plus le bandeau avec les éléments du mode 1 (jeu de test, pour valider le gabarit uniquement). **Pas de code de page dans PA-6 avant la revue des maquettes par Guardian.** Aucune capture n'est faite dans ce lot de documentation.

### 13.2 Parcours capturé de bout en bout

Les sept étapes de la section 7.1, capturées en bureau puis en mobile, en Jour, avec la liste des événements et le contexte relevé à chaque étape.

### 13.3 Grille du « test des deux minutes » (Rév. 2, Q6 modifiée par le gérant, comm. 7779307105)

**Participant** : le **gérant, seul**, qui connaît la conception (il ne s'agit donc pas de mesurer la découverte, mais la fluidité du parcours et la lisibilité des libellés). La case « aurait compris sans connaître la conception ? » corrige ce biais. Remplace « cinq personnes, quatre sur cinq » : ce seuil tombe.

**Conditions** : fenêtre de navigation privée ; données fictives réinitialisées avant chaque passe ; **deux passes**, une au bureau 1280 x 800, une sur mobile 390 x 844 ; Jour pour les deux passes (une troisième passe en Sombre est facultative). Chronomètre lancé à l'ouverture de la page.

**Paliers et tâches** (chronométrés depuis l'ouverture ; chaque tâche est à accomplir **avant** l'heure du palier, et non une question de compréhension) :

| Palier | Tâche à accomplir | Preuve observable que la tâche est faite |
|---|---|---|
| 10 s | Désigner la carte de l'espace où l'on se trouve et le compteur des références à examiner | Curseur ou doigt posé sur la carte active puis sur le compteur de la carte Décider |
| 30 s | Ouvrir la bulle (i) de la liste courte et lire la règle de l'ensemble | Bulle ouverte, règle à l'écran |
| 60 s | Ouvrir les références à examiner | Assortiment actif, filtre « références à examiner » visible, nombre de lignes égal au nombre annoncé |
| 90 s | Ouvrir la première référence et afficher son graphique | Détail ouvert, graphique visible dans le détail |
| 120 s | Simuler la référence prioritaire à la moitié de la quantité, lire le résultat, puis revenir à « Constater » | Simulateur prérempli (référence correcte), quantité divisée par deux, résultats affichés, Vue d'ensemble de nouveau active avec le même contexte |

**À relever à chaque palier** (une ligne par palier et par passe) :

| Relevé | Détail |
|---|---|
| Réussi ou non | Tâche accomplie dans le temps du palier |
| Temps | Instant de fin de tâche, lu au chronomètre |
| Nombre d'actions | Clics, appuis, saisies, défilements ; le minimum prévu est écrit dans la grille pour comparer (10 s : 0, 30 s : 1, 60 s : 1, 90 s : 2, 120 s : 5 à 7) |
| Hésitations | Regard ou souris qui cherche plus de 3 s ; l'élément cherché est noté (en particulier toute hésitation sur **la navigation entre les trois espaces**) |
| Libellés relus | Tout libellé que le gérant a dû relire pour agir, avec le texte exact |
| « Aurait compris sans connaître la conception ? » | Case cochée oui ou non par le gérant **après** chaque palier ; un « non » est accompagné de la raison en une ligne |

**Critère** (remplace le seuil de 4 sur 5) : **toutes les tâches réussies dans le temps de leur palier, et aucune hésitation relevée sur la navigation entre les trois espaces**, à chacune des deux passes. Les hésitations hors navigation, les libellés relus et les cases « non » ne bloquent pas : ils sont consignés et reviennent à Guardian comme matière de correction. Si le critère n'est pas atteint, la hiérarchie est reprise avant fusion.

**Consignation** : la grille remplie (deux passes, cinq paliers) est jointe au corps de la PR de code et transmise à Guardian. La CI ne remplace pas ce test.

## 14. Impact sur l'existant

- **`nexus-icones.js`, assets, `?v=`** : livrés par #647, pas par PA-6.
- `NEXUS-Achats-v1.html` seulement pour la suite (barre d'onglets, `rendreVue`, rendu d'Assortiment, `examiner`, `simulerRef`, bandeau de contexte, cartes de navigation). Aucun fichier partagé (`nexus-reveal.js`, `nexus-skeleton.js`, `nexus-montant.js`) : si l'un d'eux devait bouger, arrêt et demande sur #409.
- Moteur (`nexus-achats-moteur.js`) et jeu fictif : inchangés par ce lot. La liste lit un champ **par référence** déjà produit par le moteur (besoin résiduel, valeur immobilisée) ; si le raccordement de PA-3 expose ces champs sous un autre nom, la fiche suit PA-3. Le jeu fictif ne fournit aujourd'hui qu'une référence désignée à la main : le code PA-6 la remplace par la lecture du besoin résiduel de chaque référence.
- **Séquencement** : PA-3 d'abord ; la révision de la page PA-6 repart de la tête de PA-3 (les mêmes fichiers sont touchés).
- `test_achats_pa1_20261215.js` et `test_achats_pa4_20261216.js` lisent le tableau dans `#pan-vue` : réancrage vers `#pan-assortiment` et nouveau mutant « tableau aussi en Vue d'ensemble ». Les épreuves de PA-4 sur les cartes, le graphique et les bulles ne bougent pas.
- `?v=` relevé sur chaque page qui charge un script ou une feuille modifiée ; pas de nouveau script externe prévu.
- Performance : le changement d'espace ne réécrit que le panneau concerné (comportement actuel) ; la Vue d'ensemble s'allège (plus de tableau).

## 15. Arbitrages intégrés et question restante

| # | Question | Arbitrage de Guardian (comm. 7779257987) | Où dans la fiche |
|---|---|---|---|
| Q1 | Graphique et synthèse d'une référence | En Assortiment, dans le détail de la référence ouverte ; la Vue d'ensemble garde quatre cartes, diagnostic, liste courte | 5.1, 5.3 |
| Q2 | Références à examiner | Besoin résiduel supérieur à 0, lu dans le moteur ; valeur immobilisée décroissante (A4) ; cinq au plus avec le total ; même ensemble comme filtre ; règle dans la bulle (i) ; filtre de lecture, pas une orientation | 5.2 |
| Q3 | Compteur | Sur la carte Décider, neutre, absent si non disponible, jamais « 0 » | 4.1, N17 |
| Q4 | Pictogrammes | Provisoires acceptés, puis **remplacés par les pictogrammes dédiés du gérant** (comm. 7779516029) : `optima-constater`, `optima-decider`, `optima-anticiper` ; livrés par la PR #647 | 4.1, 4.5 |
| Q5 | Finalités | Trois phrases du cahier | 4.1 |
| Q6 | Test des deux minutes | Cinq personnes, 4 sur 5 (comm. 7779257987), **remplacé** par la décision du gérant (comm. 7779307105) : le gérant seul, tâches chronométrées, toutes réussies, aucune hésitation de navigation, deux passes (1280 et 390) | 13.3 |

Corrections : utilisateurs (section 2), bandeau à place réservée (5.5), h2 mesuré et retiré (4.2 et 4.4), filtre « Prix d'achat à compléter » (5.3).

**Q7, tranchée (Rév. 3, Guardian comm. 7779905526)** : six filtres, la décision explicite du gérant sur « Prix d'achat à compléter » primant sur la limite de cinq de A5 pour ce seul filtre ; ordre arrêté, rangée défilante au mobile, rendu seulement si le moteur fournit le compte (section 5.3, épreuve N21). **Aucune question ouverte** à ce stade.

**Ordre de travail** : PR d'icônes #647 (fusionnée la première), puis PA-3 (mode 1 et règle de rapprochement unique), puis maquettes de PA-6. Pas de code de page dans PA-6 avant la revue des maquettes.

## 16. Lu et non vérifié

- **Lu** : la page `NEXUS-Achats-v1.html` à la base ci-dessus (barre d'onglets, `rendreVue`, `aller`, `examiner`, `simulerRef`, `zoneAction`, `zoneSimulateur`), le moteur (`FILTRES`, `classerReference`, `besoinResiduel`), les icônes disponibles, les comm. 7778890386 et 7779257987 de #409.
- **Mesuré (lecture d'agent, DOM de la page actuelle à 1280 x 800 et 390 x 844, banc fictif)** : positions de la section 4.4. La projection pour la révision 2 est un calcul sur ces positions, pas une mesure de la future page.
- **Non vérifié** : aucun rendu de la future page, aucune capture, aucun contraste (pas d'aperçu côté CC pour ce lot) ; les dimensions des cartes de navigation (88 px) et les tailles de texte sont des cibles de conception, à mesurer au code. Le mode 1 n'est pas conçu.
- **Hors fiche** : aucune lecture de base, aucune donnée réelle, aucune migration, rien en Production.
