# En-têtes à photo sur grand écran : fiche de conception (v2)

Statut : fiche de conception et maquette (livrée avec le lot de code 1 d'ENTETES-GRAND-ECRAN, GO du gérant du 27/12/2026), sans code de page, sans migration, rien exécuté contre une base. Demande de Guardian, commentaire 8130130148 sur #409 (lot ENTETES-GRAND-ECRAN, demande du gérant du 27/12/2026). **Version 2** : revue de Guardian sur la PR 735 (commentaire 8132959433) : la v1 proposait une photo plein cadre en `cover`, qui recadre fortement les sources en 3:1 ; la v2 reprend le **volet de Tempo**. La v1 reste dans l'historique de la branche (`8dd0e7e1`).

Base de lecture : `origin/production`, tête `2b08ee35` (PR 733 fusionnée). Les numéros de ligne sont ceux de cette tête.

Référentiel : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, version 1.3, sections 12.3 (états), 12.4 (un calcul, une voix), 12.6 (en-tête), 12.10 (recette, un mutant par garde). Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : je n'ai donc lu que le référentiel.

Maquette : `docs/conception/maquettes/entetes-grand-ecran-2026-12-27.html` (autonome, aucune dépendance réseau). Elle inscrit telles quelles `nexus-entete.css`, `nexus-entete-photo.css` et le CSS du module `nexus-banniere-station.js`, puis la règle v2 proposée. Elle montre les **vraies bannières du dépôt** de chaque page (chemins au paragraphe 7), Tempo avec sa vraie photo, chaque cadre à sa largeur réelle dans un conteneur qui défile.

## 0. Résultat en douze lignes

1. **Règle v2 = le volet de Tempo, généralisé** (paragraphe 2) : volet photo à droite, `clamp(560px, 55%, 900px)`, fondu vers l'aplat à gauche, texte à gauche, hauteur plancher de 260 px (celle de Tempo), image en `cover` dans un volet d'environ 3:1. Rangée dans **`nexus-entete-photo.css`** (dernier bloc remplacé), pas dans les pages, pas dans `nexus-entete.css`.
2. **Mesuré** (paragraphe 7) : à 1 280, 1 728 et 2 560 px, **86 à 89 % de l'image reste visible** (la v1 en gardait 38 à 48 %). Facteur d'agrandissement de la source de 1 600 px : **1,13** sur écran 2x à partir de 1 728 px, **0,98** à 1 280 px.
3. **Aucune nouvelle image n'est nécessaire.** La v1 demandait des images 5:1 ; c'est abandonné.
4. **Point faible** : au seuil bas (en-tête de 1 074 px, hors vue large), le volet n'a que 591 px de large : **76 % de l'image visible**. Option : plancher à 300 px, qui donne 100 % à 900 px de volet (calcul, non rendu) au prix d'un en-tête plus haut que Tempo. Question 8.
5. **Tempo lui-même ne montre pas toujours l'image entière** : sa photo d'Accueil est en 2:1 ; dans son volet de 900 x 260 il en garde 58 %. Sans la bascule de vue large, Tempo n'a qu'une bande de 170 px (32 % de la photo à 1 074 px). Le modèle « image entière » vaut pour les sources en 3:1 (sous-pages de Tempo, toutes les pages à rejoindre) : paragraphe 1.8.
6. **Cockpit utilise déjà le mécanisme de Tempo** (même CSS du module) avec un plancher de 176 px au lieu de 260 : il ne rejoint pas la règle, son look ne change pas.
7. Les constats du gérant sont presque tous exacts (1.1 à 1.6). Un est **inexact** : la hauteur de Tempo n'est pas bornée par un `clamp` (le `clamp` borne la largeur du volet). Un est **invérifiable** : les sources de ~2 170 px de Journal et Capital ne sont pas versionnées.
8. **Aucune source du dépôt ne dépasse 1 600 px de large.** `srcset` plus large seulement quand de vraies sources existent (décision de Guardian).
9. La « vue large » est une **bascule** `localStorage`, pas une largeur d'écran (1.1) ; elle retire la limite de largeur de `.app` : Journal, Capital et Dates courtes y deviennent hauts de largeur ÷ 3 (jusqu'à ~770 px).
10. Achats porte une **copie privée** de la variante photo ; elle disparaît avec la règle v2 (lot d).
11. Gel d'inventaire : Dates courtes, Contrôle inventaire, Contrôle catalogue, Anomalies et `nexus-lecture-code.js` apparaissent dans la fiche et la maquette, aucun fichier de page n'est modifié. Produits est dans le même cas.
12. Les six questions de la v1 sont **actées** (paragraphe 9) ; deux questions nouvelles (7 et 8).

## 1. Relecture des constats sur `production`

### 1.1 Tempo et Brief : feuille partagée. EXACT, avec trois corrections

- Tempo charge `nexus-entete.css` (`NEXUS-Tempo-v2.html:20`) et porte `nx-entete nx-entete--grand` (l.261). **Exact.** Brief charge la même feuille (`NEXUS-Brief-v1.html:380`), mais sa classe est **`nx-entete--direction`** (l.396), pas `--standard` : **correction**. `--direction` est définie dans `nexus-brief-zones.css:13-14` et porte la photo en fond (`::before`, `assets/brief/brief-entete-900.webp`, remplacée par `-1600` à partir de 900 px, `right 38% / cover`).
- « Hauteur selon le contenu, texte à gauche sur aplat, illustration à droite » : **exact pour Tempo**. Hauteur : `.header{min-height:150px}` (`nexus-banniere-station.js`, `CSS_ENTETE`) puis `body.nexus-desktop .header{min-height:260px}`. La photo (`.am-banniere`) est en `position:absolute`, à droite, de largeur **`clamp(560px, 55%, 900px)`**, avec un fondu du côté du texte.
- **Correction importante (Tempo, `clamp` de 200 à 320 px) : pas exact.** Le `clamp(560px,55%,900px)` borne la **largeur de la photo**, pas la hauteur de l'en-tête. La hauteur de Tempo n'a pas de `clamp` : 150 px minimum, 260 px en vue large, sinon ce que le contenu demande. Je n'ai donc pas repris « 200 à 320 » comme valeur de Tempo ; la plage proposée au paragraphe 2 est **une proposition**, pas une copie.
- **« Vue large » n'est pas une largeur d'écran.** `nexusEstVueBureau()` lit `localStorage` (`nexus-desktop.js:23-24`, clé `NEXUS_DESKTOP_KEY`, valeur `on`) : c'est une bascule choisie par l'utilisateur. Elle ajoute `body.nexus-desktop` (`nexus-desktop.js:1239`) ; seuls `@media (min-width:900px)` (l.313, 394) et `@media (min-width:1600px)` (l.177, 203) sont des seuils de largeur, pour le menu latéral. Le texte de la demande parlait d'écran : en réalité, **un écran large sans la bascule affiche la mise en page « téléphone » centrée**, limitée par `.app{max-width:…}`.

### 1.2 Dates courtes. EXACT pour les lignes, INEXACT pour la hauteur annoncée

- l.35 : `.header{… aspect-ratio:3/1 …}` ; l.37 : `img.entete{… object-fit:contain}`. **Exact.** `NEXUS-Dates-Courtes-v1.html` ; `NEXUS-Dates-Courtes-Releve-v1.html:35,37` porte le même bloc (page gelée aussi).
- La page est limitée par `.app{max-width:1100px; padding:… 16px}` (l.32) : soit **au plus 1 068 × 356 px** hors vue large. Le « 750 px » du constat n'existe donc **que dans la vue large**, où `nexus-desktop.js:124` retire `max-width` : la hauteur devient largeur ÷ 3. Sur un écran de 2 560 px de large avec le menu latéral, environ 2 300 ÷ 3, soit **770 px**. **Correction** : vrai, mais seulement dans la vue large.
- `object-fit:contain` : l'image est entière, jamais recadrée, mais elle laisse des bandes sur les côtés dès que le conteneur n'est plus en 3:1 (en `max-width:599px`, `aspect-ratio:2/1`, l.39).

### 1.3 Produits et Campagne. EXACT

- Produits : `NEXUS-Produits-v1.html:197` `min-height:190px; display:flex; align-items:flex-end`, l.199 `object-fit:cover` (`object-position:var(--banniere-cadrage)`, `70% 50%`, l.25), `.app{max-width:1100px}` (l.45). À 1 068 px de large et 190 px de haut : rapport 5,6:1, une tranche de 53 % de la hauteur d'une image en 3:1. Le « 12:1 » du constat **n'est atteint que dans la vue large** (par exemple 2 300 × 190, soit 12:1) : **exact avec cette condition**.
- Campagne : `NEXUS-Campagne-v2.html:32-33`, même règle ; **les quatre sous-pages** (`-Achats`, `-Livraison`, `-Objectifs`, `-Ventes`) ont **le même bloc aux lignes 32-33** et le même `min-height:210px` en `max-width:599px` (l.37). Le constat ne les nommait pas.

### 1.4 Cockpit. EXACT, avec une précision sur l'image

- `NEXUS-Cockpit-v2.html:364` : `min-height:176px`. **Exact.** Calculé en commentaire (l.361-363).
- La photo vient du module (`NexusBanniereStation.html(…, { photos: { jour: '…-1200.webp', nuit: '…-1200.webp' } })`, l.2622), **une seule image de 1 200 px**, sans `srcset`. En vue large, elle occupe `clamp(560px, 55%, 900px)` de large sur la hauteur de l'en-tête (176 px minimum) : rapport 3,2:1 à 5,1:1. « Réduite à un fragment » est **exact** au sens où `cover` ne montre qu'une partie ; je n'ai pas jugé si c'est un défaut visuel.

### 1.5 Journal et Capital. EXACT

- `NEXUS-Journal-v1.html:53` et `NEXUS-Capital-v1.html:58` : `.eh{… aspect-ratio:3/1; min-height:112px; overflow:hidden}`, l.56 et l.61 : `object-fit:cover; object-position:100% 50%`. `.app{max-width:1280px}` (Journal l.49, Capital l.54). Hors vue large : **au plus 1 280 × 427 px**. En vue large : largeur ÷ 3, donc jusqu'à ~770 px à 2 560. **Exact.**
- Les deux pages chargent une image de **1 600 px** (`journal-banniere-{jour,nuit}-1600.webp` l.252 ; `capital-banniere-{jour,nuit}-1600.webp` l.384), `width="1600" height="533"` posés par le module.

### 1.6 « Toutes les bannières s'arrêtent à 1 600 px »

**Exact** pour tout le dépôt : voir le tableau 3.1. Sur un en-tête de 2 300 px CSS de large, une image de 1 600 px est agrandie d'environ 1,4× (et ~2,9× sur un écran Retina qui sert 2 pixels par pixel CSS).

### 1.7 « Sources du gérant de ~2 170 px pour Journal et Capital »

**Invérifiable ici.** Le dépôt ne contient que les trois variantes générées (800, 1 200, 1 600) ; les originaux ne sont pas versionnés (la fiche Capital cite la branche `claude/asset-bandeau-capital`, six fichiers, tous en ≤ 1 600). Si le gérant confirme 2 170 px de large, la variante servable **sans agrandissement** est **1 800 px** (volet de 900 px sur écran 2x, ≤ 2 170), pas 2 400.

### 1.8 Ce que la v2 a appris en relisant Tempo de près

- **Le volet de Tempo n'existe que dans la vue large.** `nexus-banniere-station.js:126` (`body.nexus-desktop .header>.am-banniere{left:auto; right:0; width:clamp(560px,55%,900px) …}`) : volet à droite avec fondu, hauteur 260 px (l.125). **Sans la bascule** (l.128, `body:not(.nexus-desktop) .header>.am-banniere{inset:0 0 auto 0; height:170px}`) : une bande de 170 px sur toute la largeur de l'en-tête, qui ne dépasse pas 1 068 px (`.app{max-width:1100px}`, `NEXUS-Tempo-v2.html:49`). Mesuré sur la maquette (en-tête de 1 074 px) : **32 % de la photo visible**.
- **Tempo ne montre pas toujours l'image entière.** La photo de l'Accueil, servie à la page Tempo principale, est en **2:1** (1 600 x 800). Dans un volet de 900 x 260, `cover` n'en garde que **58 %** (75 % à 690 px). Les sous-pages de Tempo (`assets/tempo/…`) sont en 3:1 et gardent **87 à 88 %**. Le modèle « image entière » vaut donc pour une source en 3:1 dans un volet d'environ 3:1.
- **Cockpit utilise déjà le mécanisme de Tempo.** Même CSS du module (l.116-128), même `clamp(560px,55%,900px)`, même fondu. Une seule différence : `NEXUS-Cockpit-v2.html:364` `#nexus-header.cockpit-bandeau{min-height:176px}`, qui l'emporte (sélecteur par identifiant) sur les 260 px de Tempo. Le volet est donc plus bas (au moins 176 px, plus si le contenu l'exige) et recadre davantage la source de 1 200 px : au moins 59 % visible à 900 px de large, 77 % à 690 px (calcul sur 176 px, **non mesuré sur la vraie page**). **Cockpit ne rejoint pas la règle** : il est déjà un volet de Tempo ; son look ne change pas (décision de Guardian). Option, à ne prendre que sur demande : relever son plancher à 260 px.

## 2. La règle unique v2 : le volet de Tempo, généralisé

**Où la ranger : une variante de `nexus-entete-photo.css`**, en remplaçant le dernier bloc de la feuille (`@container (min-width:640px)`, l.29-34). Raisons, lues dans les fichiers :

- Le mécanisme de Tempo vit dans `CSS_ENTETE` du module `nexus-banniere-station.js` (l.114-137) et dépend de **la bascule** `body.nexus-desktop` et du sélecteur `.header>.am-banniere`. Il n'atteint que les pages qui injectent ce module (Tempo, Cockpit, Pulse, Paye, Carburants, FDJ Manager, Verify, Contrôle inventaire). Produits, Campagne, Dates courtes, Journal et Capital ont leur propre CSS et ne peuvent pas l'utiliser sans règle par page.
- `nexus-entete-photo.css` est déjà partagée (Mise en route, Paramètres Station), porte déjà `container-type:inline-size` (la disposition suit **la largeur de l'en-tête**, pas la fenêtre ni la bascule), le `<picture class="nx-photo">`, les jetons de zone et la bande 3:1 de téléphone.
- `nexus-entete.css` reste intacte : elle décrit l'en-tête sans photo.

**Correction de Guardian (8133221247), appliquée au code du lot 1 : le texte est EN HAUT, comme Tempo** (marges de `.nx-entete`, 28 28 22), et non calé en bas. Le bloc ci-dessous et la maquette montrent encore le calage en bas ; la règle livrée est dans `nexus-entete-photo.css` (lot 1, PR du lot).

**Le bloc v2** (remplace le bloc actuel de 640 px, qui mettait la photo plein cadre derrière le texte) :

```css
@container (min-width:900px){
  .nx-entete--photo > .nx-corps{box-sizing:border-box; display:flex; flex-direction:column; justify-content:flex-end; min-height:260px; max-width:45%; padding:58px 28px 22px;}
  .nx-entete--photo .nx-photo{position:absolute; top:0; right:0; bottom:0; left:auto; z-index:-1; width:clamp(560px, 55%, 900px); aspect-ratio:auto; max-height:none; -webkit-mask-image:linear-gradient(to right, transparent 0, #000 35%); mask-image:linear-gradient(to right, transparent 0, #000 35%);}
  .nx-entete--photo .nx-photo img{object-position:var(--nx-photo-cadrage, 50% 50%);}
  .nx-entete.nx-entete--photo .nexus-retour-btn{top:28px; left:28px;}
}
```

**Ce qui est repris de Tempo** : volet à droite, largeur `clamp(560px, 55%, 900px)` (même valeur : elle tient, voir 7), fondu vers la gauche (le masque de Tempo, `nexus-banniere-station.js:126`), hauteur plancher de 260 px (`:125`), texte à gauche sur l'aplat du thème, `object-fit:cover` (l.117).

**Ce qui est différent, à dessein** :

- **Le seuil est la largeur de l'en-tête** (900 px, comme `@media (max-width:899px)` d'Achats l.66 et le menu latéral `nexus-desktop.js:313`), pas la bascule. Un en-tête de 1 074 px hors vue large reçoit donc un volet de 591 x 260 au lieu de la bande de 170 px de Tempo. Voir la question 7.
- **Le cadrage est centré** (`50% 50%`) au lieu de `85% 58%`, pour garder le maximum de l'image ; une page peut le régler par la variable `--nx-photo-cadrage`, qui est un jeton, pas du CSS de page.
- Sous 900 px de conteneur : **comportement actuel conservé** (bande 3:1, 170 px au plus, puis le texte). Mesuré : 364 x 121 à 390 px. Paramètres Station, colonne d'environ 430 px, reste donc en bande, comme aujourd'hui.

**Markup** : un en-tête adopte la règle avec `nx-entete nx-entete--grand nx-entete--photo`, un `<picture class="nx-photo">` et un `.nx-corps`, comme `NEXUS-Mise-En-Route-v1.html:101-110`. Journal et Capital posent l'image par `NexusBanniereStation.html(…)` : le `.am-banniere` produit est placé **dans** `.nx-photo`, et `img{width:100%; height:100%; object-fit:cover}` est ajouté à la feuille (3 lignes, pas dans les pages). Aucune CSS par page.

**Tempo, Brief, Pulse, Cockpit** : look inchangé (décision de Guardian). Ils ne reçoivent pas la règle.

## 3. Résolutions et sources réelles

### 3.1 Largeur réelle de chaque source (mesurée, en-tête de fichier WebP)

| Page ou famille | Fichiers servis | Largeur maximale |
|---|---|---|
| Accueil et Tempo (photo de la station) | `assets/accueil/accueil-station-vito{,-nuit}-{800,1200,1600}.webp` | 1 600 × 800 |
| Tempo, sous-pages | `assets/tempo/tempo-{jours,mois,piste-boutique,pompistes,quarts,vacances}-{800,1200,1600}.webp` | 1 600 × 533 |
| Brief | `assets/brief/brief-entete-{900,1600}.webp` | 1 600 |
| Produits | `assets/produits/produits-banniere-{800,1200,1600}.webp` | 1 600 × 535 |
| Dates courtes (+ relevé) | `assets/dates-courtes/dates-courtes-banniere-{800,1200,1600}.webp` | 1 600 × 533 |
| Campagne et ses quatre sous-pages | `assets/campagne/campagne-entete-{800,1200,1600}.webp` | 1 600 × 533 |
| Cockpit | `assets/cockpit/cockpit-entete-{jour,nuit}-{800,1200,1600}.webp` | 1 600 × 533 (la page n'en sert que 1 200) |
| Journal | `assets/journal/journal-banniere-{jour,nuit}-{800,1200,1600}.webp` | 1 600 × 533 (la page n'en sert que 1 600) |
| Capital | `assets/capital/capital-banniere-{jour,nuit}-{800,1200,1600}.webp` | 1 600 × 533 (la page n'en sert que 1 600) |
| Achats | `assets/achats/achats-banniere-{800,1200,1600}.webp` | 1 600 × 533 |
| Mise en route, Paramètres Station | `assets/mise-en-route/mise-en-route-entete-{800,1200,1600}.webp` | 1 600 × 533 |
| Contrôle catalogue, Anomalies, Contrôle inventaire | `assets/controle/controle-banniere-{jour,nuit}-{800,1200,1600}.webp` | 1 600 × 533 |
| Inventaire (employé) | `assets/inventaire/inventaire-banniere-{claire,sombre}.webp` | 1 600 × 533 |

Les largeurs ont été lues dans l'en-tête des fichiers (VP8, VP8L ou VP8X), aucune n'est supposée.

### 3.2 `srcset` et nouvelles images : presque plus besoin

- La v1 demandait des images de 2 000 à 2 400 px en 5:1 pour corriger le recadrage. **La v2 n'en a plus besoin** : le volet a le rapport des sources (voir 7). Mesuré, 87 % à 89 % de l'image est visible dans un volet de 900 x 260 ou 690 x 260.
- **Netteté** : facteur d'agrandissement (largeur d'image affichée x densité d'écran ÷ largeur de la source). Un volet de 900 px CSS sur écran 2x demande 1 800 px : la source de 1 600 px est agrandie de **1,13 fois** (facteur mesuré 1,13), l'image reste presque nette. Sur écran 1x : 0,56 (réduction).
- **Aucun fichier de plus de 1 600 px n'existe.** Pas de `-2000` ni de `-2400` à fabriquer par agrandissement (refusé). Si le gérant fournit de vraies sources plus larges (Journal et Capital, ~2 170 px), la variante utile est **1 800 px** (volet 900 x 2), à servir par `srcset` (paragraphe 4) ; elle ramène le facteur à 1,0.
- `srcset` n'est donc livré **que lorsque de vraies sources plus larges existent** (décision de Guardian, 9a).

### 3.3 Le recadrage : il se règle par le rapport du volet, pas par de nouvelles images

Toutes les sources servies en volet sont en 3:1 (1 600 x 533), sauf l'Accueil (2:1). Un volet de 900 x 260 a un rapport de 3,46:1 : la part visible de l'image est 87 %. À 690 x 260 (2,65:1), 88 %. Le plancher de 260 px suit celui de Tempo. Au seuil bas de la règle (en-tête de 1 074 px, volet de 591 x 260, 2,27:1), la part tombe à **76 %** : c'est le point faible de la règle, voir la question 8.

### 3.4 Demande au gérant

Aucune image n'est demandée pour cette règle. Facultatif plus tard : pour une netteté parfaite en Retina, une source de 1 800 px de large en 3:1 (600 px de haut) pour chaque page de la liste du paragraphe 5.

## 4. `nexus-banniere-station.js` : comment `srcset` s'y glisse

Lecture (`html()`, l.94-110 de la tête `2b08ee35`) :

- Branche **« photos »** (illustration propre à une page, utilisée par Journal, Capital, Cockpit, Contrôle inventaire, Inventaire, Relevés piste) : **une image par thème**, `width="1600" height="533"`, **sans `srcset`**. Les deux URL sont aussi posées en `data-photo-jour` / `data-photo-nuit` pour le changement de thème (`changerPhoto`).
- Branche **Accueil** (sans `photos`) : `srcset` à trois largeurs (`srcsetDe`) et `sizes` fournis par l'appelant.
- `changerPhoto` : pour une photo « propre », `srcset = ''` (l.58), donc le fondu entre thèmes perd le `srcset` même si on l'avait posé.

**Extension minimale proposée** (code, au lot suivant, pas ici) :

1. `photos` accepte en option `largeurs: [800, 1200, 1600, 1800]` et un motif de nom (`base` du thème, suffixe `-N.webp`). `html()` pose alors `srcset` et `sizes` ; sans `largeurs`, **comportement identique à aujourd'hui** (aucune page n'est touchée tant qu'elle ne l'adopte pas).
2. Deux attributs de plus, `data-srcset-jour` et `data-srcset-nuit`, lus par `changerPhoto` à la place de `srcset = ''`.
3. **`siteAvecBanniere` et `SITES_BANNIERE_VITO` ne bougent pas** : `html()` retourne `''` avant tout (l.96), la logique de site précède la construction de l'image. Le changement est local à la branche « photos ».
4. Épreuve : le fondu de thème conserve le `srcset` (mutant : `srcset = ''` rétabli), et un site absent de la liste n'obtient aucune image même avec `largeurs`.

**Risque** : `sizes` mal posé fait télécharger la mauvaise variante. En variante large `sizes="100vw"` est exact (l'image remplit la largeur de l'en-tête), sauf dans la vue large avec menu latéral (la largeur utile est celle de `.app`, pas de la fenêtre) : surdimensionné de ~240 px, sans conséquence visuelle, un peu plus de données. À mesurer au lot de code.


## 5. Liste exhaustive des pages à photo (relevé par recherche)

Méthode : recherche de `nexus-banniere-station.js`, `NexusBanniereStation`, des classes `am-banniere`, `entete`, `nx-photo` et de tous les chemins `assets/*-{banniere,entete,bandeau}*.webp` dans les `.html`, `.js` et `.css` hors tests.

| Page | CSS actuel de la bannière | Devient |
|---|---|---|
| **Tempo** `NEXUS-Tempo-v2.html:261` et six sous-pages `Tempo-v2-{Jours,Mois,PisteBoutique,Pompistes,Quarts,Vacances}` | module : photo à droite `clamp(560px,55%,900px)`, `.header` min 150 px (260 px en vue large) | **Inchangé** (référence de comportement) |
| **Brief** `NEXUS-Brief-v1.html:396` | `nexus-brief-zones.css:13-14`, fond `::before`, 900 puis 1 600 px | Inchangé (décision 9e) |
| **Pulse** `NEXUS-App-v1.html:1167` (`pulse-bandeau`) | `nx-entete--grand` ; Accueil et employé : module (l.2498, 4057), marqueur `am-marqueur` 140 px, 220 px en vue large (l.456-514) | Inchangé |
| **Cockpit** `NEXUS-Cockpit-v2.html:364, 2622` | `min-height:176px`, photo du module 1 200 px | **Inchangé** : il utilise déjà le volet de Tempo (1.8) |
| **Journal** `NEXUS-Journal-v1.html:53-56, 252` | `.eh` 3:1, `min-height:112px`, cover `100% 50%` | **Règle v2** |
| **Capital** `NEXUS-Capital-v1.html:58-61, 384` | idem | **Règle v2** |
| **Produits** `NEXUS-Produits-v1.html:197-199, 446` | `min-height:190px`, cover | **Règle v2** (après l'inventaire) |
| **Dates courtes** `NEXUS-Dates-Courtes-v1.html:35-37, 205` et `…-Releve-v1.html:35-37, 215` | 3:1, `contain` | **Gelée** : règle v2 après l'inventaire |
| **Campagne** `NEXUS-Campagne-v2.html:32-33, 293-294` et `-Achats`, `-Livraison`, `-Objectifs`, `-Ventes` (l.32-33 ; images l.368, 321, 352) | `min-height:190px` puis 210 px, cover | **Règle v2** |
| **Achats** `NEXUS-Achats-v1.html:36-67, 438-440` | **copie privée** de la variante photo (`.ach-entete`, `.ach-photo`, bascule à 899 px) | **Règle v2** (supprime la copie privée) |
| **Mise en route** `NEXUS-Mise-En-Route-v1.html:101-110` et **Paramètres Station** `NEXUS-Parametres-Station-v1.html:320-322` | variante photo partagée | **Rejoignent la règle v2** (décision 9f) |
| **Contrôle catalogue** `NEXUS-Controle-Catalogue-v1.html:33, 102-103` | `.eh .ph` 3:1, 170 px au plus | **Gelée** : inchangée |
| **Anomalies** `NEXUS-Catalogue-Anomalies-v1.html:33, 94, 107-108` | `.cb-bandeau` 3:1, 170 px (56 px sous 760) | **Gelée** : inchangée |
| **Contrôle inventaire** (Manager) `NEXUS-Inventaire-Manager-v1.html:67-69, 3837` | CSS du module (`.header`), cadrage `85% 58%` | **Gelée** : inchangée |
| **Inventaire** (employé) `NEXUS-Inventaire-v1.html:318-325, 1444` | `.ent-illustre .am-banniere` 120 px, bande de téléphone | Inchangé (page téléphone) |
| **Relevés piste** `NEXUS-Releves-Piste-v1.html:78-85, 91, 559` | idem, cadre de 460 px | Inchangé (page téléphone) |
| **Paye** `NEXUS-Paye-v1.html:157, 836` | module (`--banniere-cadrage:60% 35%`) | Inchangé |
| **Carburants** (`-v1`, `-Pilotage`, `-Reception`), **FDJ Manager**, **Verify** | module, `sourceTelephone` (`assets/telephone/*.webp`, 960 × 480) | Inchangé |

`nexus-lecture-code.js` ne porte aucune image d'en-tête (relevé : aucune occurrence) ; il est cité par le gel d'inventaire et n'est pas touché.

## 6. Mouvement, états, charte

- **Aucune animation nouvelle.** Le fondu de thème (800 ms, `am-fondu`) du module reste ; mouvement réduit : transition nulle (déjà dans le module).
- **États (12.3).** L'en-tête n'a pas de donnée : aucun des quatre états ne s'applique. L'image de repli est `--nx-photo-fond`, posée avant le chargement (aucun décalage, `width` et `height` posés).
- **Charte.** La feuille photo contient déjà des hexadécimaux en dur (`#0D202E`, `#EDF1F5`, `#C9D3DC`), dans `:root`, avec une raison écrite dans son en-tête. L'ajout n'en introduit aucun.
- **Accessibilité.** `aria-hidden="true"` sur `<picture>`, `alt=""` : l'image est décorative (comme Mise en route).

## 7. Maquette v2 : ce qui est vérifié, ce qui est déclaré

**Images utilisées** (toutes du dépôt, 1 600 px de large, jamais agrandies) : Tempo, `assets/accueil/accueil-station-vito-1600.webp` (Jour) et `assets/accueil/accueil-station-vito-nuit-1600.webp` (Nuit), la photo que `html()` du module sert à la page Tempo ; Tempo, sous-page Jours, `assets/tempo/tempo-jours-1600.webp` ; Journal, `assets/journal/journal-banniere-{jour,nuit}-1600.webp` ; Capital, `assets/capital/capital-banniere-{jour,nuit}-1600.webp` ; Produits, `assets/produits/produits-banniere-1600.webp` ; Dates courtes, `assets/dates-courtes/dates-courtes-banniere-1600.webp` ; Campagne, `assets/campagne/campagne-entete-1600.webp` ; Mise en route et Paramètres Station, `assets/mise-en-route/mise-en-route-entete-1600.webp`. Produits, Dates courtes, Campagne, Mise en route et Paramètres n'ont qu'une image pour les deux thèmes.

**Mise en page de la maquette** : cinq largeurs (390, 1 100, 1 280, 1 728, 2 560), sept cas, Jour et Nuit. Chaque cadre a sa largeur réelle ; un conteneur `.defile` (`overflow-x:auto`) le contient. Le jeu de 1 100 px a été ajouté : c'est le plafond d'une page hors vue large (`.app{max-width:1100px}`).

**Vérifié** (Chromium sans tête, géométrie du DOM, 80 en-têtes) :

- **Aucun cadre tronqué** : largeur de chaque cadre égale à sa largeur nominale (390, 1 100, 1 280, 1 728, 2 560) pour les 80 cas ; `scrollWidth` du cadre ≤ sa largeur ; aux largeurs de 1 728 et 2 560 px, `scrollWidth` du conteneur (1 728 et 2 560) dépasse sa largeur visible (1 452) : le conteneur défile au lieu de couper.
- Titre toujours dans l'en-tête ; jamais recoupé par le bouton Menu (0 cas sur 80) ; hauteur et largeur du volet identiques en Jour et en Nuit.
- Mesures (hauteur d'en-tête, largeur du volet, part visible de l'image, facteur d'agrandissement à 1x et 2x = largeur affichée x densité ÷ largeur de la source) :

| Largeur | Cas | En-tête | Volet | Part visible | Agrandissement 1x / 2x |
|---|---|---|---|---|---|
| 390 | Tempo, photo de l'Accueil (2:1), référence | 364 x 209 | 364 x 170 | 93 % | 0,23 / 0,46 |
| 390 | Tempo, sous-page Jours (3:1), référence | 364 x 209 | 364 x 170 | 71 % | 0,32 / 0,64 |
| 390 | **Proposé** (Journal ; Capital, Produits, Dates courtes, Campagne identiques à 1 % près) | 364 x 248 | 364 x 121 | 100 % | 0,23 / 0,46 |
| 390 | **Proposé**, Mise en route et Paramètres | 364 x 248 | 364 x 121 | 100 % | 0,23 / 0,46 |
| 1100 | Tempo, photo de l'Accueil (2:1), référence | 1074 x 260 | 591 x 260 | 88 % | 0,37 / 0,74 |
| 1100 | Tempo, sous-page Jours (3:1), référence | 1074 x 260 | 591 x 260 | 76 % | 0,49 / 0,98 |
| 1100 | **Proposé** (Journal ; Capital, Produits, Dates courtes, Campagne identiques à 1 % près) | 1074 x 260 | 591 x 260 | 76 % | 0,49 / 0,98 |
| 1100 | **Proposé**, Mise en route et Paramètres | 1074 x 260 | 591 x 260 | 76 % | 0,49 / 0,98 |
| 1280 | Tempo, photo de l'Accueil (2:1), référence | 1254 x 260 | 690 x 260 | 75 % | 0,43 / 0,86 |
| 1280 | Tempo, sous-page Jours (3:1), référence | 1254 x 260 | 690 x 260 | 88 % | 0,49 / 0,98 |
| 1280 | **Proposé** (Journal ; Capital, Produits, Dates courtes, Campagne identiques à 1 % près) | 1254 x 260 | 690 x 260 | 88 % | 0,49 / 0,98 |
| 1280 | **Proposé**, Mise en route et Paramètres | 1254 x 260 | 690 x 260 | 88 % | 0,49 / 0,98 |
| 1728 | Tempo, photo de l'Accueil (2:1), référence | 1702 x 260 | 900 x 260 | 58 % | 0,56 / 1,13 |
| 1728 | Tempo, sous-page Jours (3:1), référence | 1702 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |
| 1728 | **Proposé** (Journal ; Capital, Produits, Dates courtes, Campagne identiques à 1 % près) | 1702 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |
| 1728 | **Proposé**, Mise en route et Paramètres | 1702 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |
| 2560 | Tempo, photo de l'Accueil (2:1), référence | 2534 x 260 | 900 x 260 | 58 % | 0,56 / 1,13 |
| 2560 | Tempo, sous-page Jours (3:1), référence | 2534 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |
| 2560 | **Proposé** (Journal ; Capital, Produits, Dates courtes, Campagne identiques à 1 % près) | 2534 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |
| 2560 | **Proposé**, Mise en route et Paramètres | 2534 x 260 | 900 x 260 | 87 % | 0,56 / 1,13 |

La part visible des cinq pages en 3:1 varie de 86 à 89 % selon le fichier (Produits est en 1 600 x 535). Les largeurs 1 100 et 1 280 de « Tempo, photo de l'Accueil » montrent que Tempo recadre aussi (88 % puis 75 %, puis 58 % à 1 728).

**Tempo sans la bascule** (module, classe `.mobile`, mesuré sur un en-tête de 1 074 px) : bande de 1 074 x 170, 32 % de la photo visible, facteur 0,67 ; à 2 534 px de large, 13 % (cas théorique : `.app` plafonne l'en-tête à 1 068 px).

**Déclaré sans l'avoir vu** : l'aspect (équilibre texte et image, lisibilité du titre sur l'aplat et le fondu, netteté perçue en Retina, rendu du masque). Aucune capture : Guardian ouvre la maquette et juge. Le calcul du plancher à 300 px (100 % à 900 px) et celui du Cockpit (176 px, 59 % et 77 %) sont des calculs sur les dimensions, pas des mesures de rendu. Limites : le CSS du module est inscrit avec trois remplacements de portée (`body.nexus-desktop` par `.bureau`, `body:not(.nexus-desktop)` par `.mobile`, `:root[data-theme="jour"]` par `.th-jour`) et `var(--bg)` par `var(--t-bg)`.

## 8. Règle retenue, prête pour le référentiel et le skill (au lot suivant)

À entrer dans le référentiel (section 12.6) et dans le skill de conception **au lot de code suivant**, pas dans cette PR :

> **En-tête à photo.** Toute page dont l'en-tête porte une photo utilise la variante `nx-entete--photo` de `nexus-entete-photo.css`, la même règle que le volet de Tempo. Aucune règle de bannière par page. Sous 900 px de largeur d'en-tête : bande photo 3:1, 170 px au plus, puis le texte. À partir de 900 px : volet photo à droite, largeur `clamp(560px, 55%, 900px)`, fondu vers l'aplat à gauche, texte à gauche sur l'aplat du thème, hauteur qui vient du contenu avec un plancher de 260 px. L'image est en `cover` dans un volet d'environ 3:1 et au moins 85 % de sa surface doit rester visible à 1 280 px et plus. L'image porte `width` et `height` ; `srcset` n'est posé que sur de vraies variantes produites (jamais agrandies). Épreuve : géométrie (hauteur de l'en-tête, largeur du volet, part visible, facteur d'agrandissement à 390, 1 280, 1 728 et 2 560 px, aucun cadre tronqué, titre non recoupé), avec un mutant par règle.

## 9. Décisions actées (réponses de Guardian, commentaire 8132959433)

1. **Ordre des lots de code** : (a) la règle v2 dans `nexus-entete-photo.css` ; (b) Journal et Capital ; (c) Campagne et ses quatre sous-pages ; (d) Achats (suppression de la copie privée) ; (e) Produits et Dates courtes **après** l'inventaire. `srcset` seulement quand de vraies sources plus larges existent.
2. **Hauteur d'abord, sur les images actuelles** (aucune attente d'image).
3. **Tempo, Brief, Pulse, Cockpit : look inchangé.** Ce sont les autres pages qui rejoignent Tempo. Cockpit ne rejoint pas la règle : il est déjà un volet de Tempo (1.8).
4. **Produits et Dates courtes** : aucun code avant la fin de l'inventaire ; le gérant donnera la date de reprise.
5. **Brief reste tel quel** (photo en fond `::before`, `nexus-brief-zones.css:13-14`).
6. **Mise en route et Paramètres Station rejoignent la règle v2** : ils sont dans la maquette, avec leur image (`assets/mise-en-route/`).

**Questions nouvelles à arbitrer :**

7. **Seuil par largeur d'en-tête ou par bascule ?** La v2 pose le volet dès que l'en-tête fait 900 px (containers), même sans la vue large ; Tempo, lui, n'a le volet que dans la vue large (sans elle : bande de 170 px, 32 % de la photo). Recommandation : le seuil par largeur d'en-tête (cohérent avec la feuille photo existante) ; Tempo et Cockpit restent comme ils sont.
8. **Plancher de 260 px (Tempo) ou 300 px ?** À 260 px : 86 à 89 % de l'image visible à 1 280 px et plus, 76 % à 1 074 px. À 300 px : 100 % à 900 px de volet et plus de hauteur. Recommandation : 260 px, la hauteur que le gérant a désignée comme modèle.

Pour mémoire, la **vue large est une bascule** (1.1).

## 10. Vérifications faites pour cette fiche

- Lecture des feuilles `nexus-entete.css` (92 lignes), `nexus-entete-photo.css` (34 lignes), du CSS de `nexus-banniere-station.js` (l.114-137, citations l.116-128), de `nexus-desktop.js` (l.23, 119-125, 1239).
- Largeurs de toutes les images citées lues dans l'en-tête des fichiers WebP.
- Géométrie de la maquette v2 mesurée en Chromium sans tête (Playwright déjà présent sur la machine) : 80 en-têtes, 5 largeurs, Jour et Nuit.
- Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : seul le référentiel v1.3 a été lu.
- Aucun fichier de page modifié : voir `git diff --name-only origin/production` dans le compte rendu.
