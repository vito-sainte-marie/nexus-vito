# En-têtes à photo sur grand écran : fiche de conception

Statut : fiche de conception et maquette, sans code de page, sans migration, rien exécuté contre une base. Demande de Guardian, commentaire 8130130148 sur #409 (lot ENTETES-GRAND-ECRAN, demande du gérant du 27/12/2026).

Base de lecture : `origin/production`, tête `2b08ee35` (PR 733 fusionnée). Les numéros de ligne sont ceux de cette tête.

Référentiel : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, version 1.3, sections 12.3 (états), 12.4 (un calcul, une voix), 12.6 (en-tête), 12.10 (recette, un mutant par garde). Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : je n'ai donc lu que le référentiel.

Maquette : `docs/conception/maquettes/entetes-grand-ecran-2026-12-27.html` (autonome, aucune dépendance réseau). Elle inscrit telles quelles `nexus-entete.css`, `nexus-entete-photo.css` et le CSS du module `nexus-banniere-station.js`, puis le seul ajout proposé. Un même visuel générique du dépôt (`assets/mise-en-route/`) sert partout, y compris à la place de la photo de Tempo.

## 0. Résultat en douze lignes

1. Les constats du gérant sont presque tous exacts, avec des corrections de détail (1.1 à 1.6). Un n'est **pas exact** : la hauteur de Tempo n'est pas bornée par un `clamp` (1.1). Un est **invérifiable depuis le dépôt** : les sources de 2 170 px de Journal et Capital ne sont pas versionnées (1.7).
2. **Aucune source du dépôt ne dépasse 1 600 px de large.** Le plus large fichier servi est de 1 600 px (aucun `-2400`, aucun `-2000`). On ne peut donc pas servir une variante de 2 400 px sans agrandir artificiellement une image, ce que la demande interdit.
3. Les sources sont toutes au **rapport 3:1** (1 600 × 533) sauf Accueil (2:1) et Brief. Sur un en-tête large et bas (rapport 6:1 à 8:1 en vue large), `object-fit:cover` ne garde qu'environ la moitié à un tiers de la hauteur de l'image : le problème n'est pas seulement la netteté, c'est le **recadrage** (voir 3.3). Le gérant doit le savoir avant de fournir de nouvelles images.
4. **Une seule règle**, à porter dans `nexus-entete-photo.css` (déjà utilisée par Mise en route et Paramètres Station) et non dans chaque page : hauteur plancher bornée, texte à gauche sur un aplat, image `cover` ancrée à droite. L'ajout fait 8 lignes (paragraphe 2).
5. La variante photo **existe déjà** pour deux pages, et une troisième (Achats) en porte une **copie privée** (`.ach-entete`, l.36 à 67). Le lot de code réel est donc de **rapprocher** des pages vers un mécanisme existant, pas d'en inventer un.
6. Dans la vue large « bureau » (bascule manuelle, voir 1.1), `nexus-desktop.js:124` retire la limite de largeur de `.app` : Journal, Capital et Dates courtes deviennent alors **aussi hauts qu'ils sont larges divisés par trois** (environ 770 px de haut sur un écran de 2 560 px). C'est le 750 px du constat.
7. Tempo n'est pas étiré : sa photo est limitée à `clamp(560px, 55%, 900px)` de large et sa hauteur vient du contenu (260 px en vue large). C'est une **bonne référence de comportement**, pas de rendu.
8. Le module `nexus-banniere-station.js` s'étend à `srcset` sans toucher `siteAvecBanniere` ni `SITES_BANNIERE_VITO` (paragraphe 4), mais **aucun lot de code ne devrait ajouter une variante qui n'existe pas** : la seule action immédiate sur les images est une demande au gérant (paragraphe 3.4).
9. Géométrie mesurée en navigateur sans tête sur la maquette (paragraphe 7) : hauteur 200 px à 1 280, 250 px à 1 728, 320 px à 2 560, jamais plus ; image ancrée à `100% 50%` ; titre jamais recoupé par le bouton Menu.
10. L'**aspect** de la maquette n'a pas été jugé : je n'ai pas vu de rendu. Guardian ouvre la page et tranche.
11. Gel d'inventaire : Dates courtes, Contrôle inventaire, Contrôle catalogue, Anomalies et `nexus-lecture-code.js` apparaissent dans cette fiche et la maquette, aucun fichier de page n'est modifié. Produits est dans le même cas par précaution.
12. Cinq questions à arbitrer au paragraphe 9.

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

**Invérifiable ici.** Le dépôt ne contient que les trois variantes générées (800, 1 200, 1 600) ; les originaux ne sont pas versionnés (la fiche Capital cite la branche `claude/asset-bandeau-capital`, six fichiers, tous en ≤ 1 600). Si le gérant confirme 2 170 px de large, la variante servable **sans agrandissement** est **2 000 px** (≤ 2 170), pas 2 400.

## 2. La règle unique proposée

**Où.** `nexus-entete-photo.css`, déjà chargée par Mise en route et Paramètres Station, qui lit déjà `nexus-entete.css`. Aucune feuille nouvelle, aucune règle dans les pages.

**Ce que la feuille fait déjà** (lue ligne à ligne, `nexus-entete-photo.css`) :

- Étroit (conteneur < 640 px, mesuré sur l'en-tête lui-même par `container-type:inline-size`) : bande photo **3:1, 170 px au plus**, puis le texte dessous. C'est la disposition par défaut.
- Large (conteneur ≥ 640 px) : la photo passe en `position:absolute; inset:0` derrière le texte, la hauteur vient du contenu (`padding:58px 28px 22px` sur `.nx-corps`).
- `object-fit:cover; object-position:0% 50%`. L'ancrage est donc **à gauche**, pas à droite.

**Ce qu'il manque** pour la demande du gérant (texte à gauche sur aplat, image `cover` à droite, hauteur bornée) :

```css
/* PHOTO-GRAND : ajout à nexus-entete-photo.css, rien d'autre ne change */
@container (min-width:640px){
  .nx-entete--photo .nx-photo img{object-position:100% 50%;}
  .nx-entete--photo .nx-photo::after{content:""; position:absolute; inset:0; pointer-events:none; background:linear-gradient(to right, var(--nx-photo-fond) 0%, var(--nx-photo-fond) 40%, transparent 78%);}
  .nx-entete--photo > .nx-corps{box-sizing:border-box; display:flex; flex-direction:column; justify-content:flex-end; min-height:clamp(200px, 14vw, 320px); max-width:min(48%, 640px);}
}
```

Points de conception :

- **Hauteur bornée.** `clamp(200px, 14vw, 320px)` : 200 px jusqu'à 1 428 px de fenêtre, croissance douce, **320 px à partir de 2 286 px**, jamais plus. Ces chiffres sont **une proposition** (paragraphe 1.1), l'ordre de grandeur demandé. La hauteur est portée par `.nx-corps` et non par l'en-tête : une requête de conteneur ne peut pas styler le conteneur lui-même (c'est écrit dans l'en-tête du fichier). **Ce piège a été rencontré en construisant la maquette** (première version mesurée à 177 px, corrigée à 200 px).
- **Aplat.** Le dégradé utilise `--nx-photo-fond` (`#0D202E`, déjà dans la feuille, identique en Jour et en Nuit : la zone « sur la photo » est indépendante du thème, c'est déjà la règle du fichier). Il garantit la lisibilité même si l'image n'a pas d'aplat intégré.
- **Téléphone inchangé** : la bande 3:1, 170 px au plus, puis le texte dessous. Rien dans l'ajout ne s'applique sous 640 px de conteneur. **Mesuré** : 364 × 121 px à 390 px, `object-position:0% 50%` conservé.
- **Pas de règle par page.** Un en-tête adopte la variante en posant `nx-entete--photo`, le `<picture class="nx-photo">` et `.nx-corps`, comme Mise en route (`NEXUS-Mise-En-Route-v1.html:101-110`).

**Hors de ce périmètre** : Tempo, Brief, Pulse et Cockpit gardent leur mécanisme actuel (photo du module, à droite, largeur 560 à 900 px). Ils sont déjà bornés ; les passer à la variante photo est une question d'arbitrage (paragraphe 9), pas une urgence.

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

### 3.2 `srcset` : ce qu'il faut et ce qu'il ne faut pas

- **Aucun fichier de plus de 1 600 px n'existe.** Ajouter `…-2400.webp` en l'obtenant par agrandissement d'un 1 600 donnerait un fichier plus lourd sans un pixel de détail de plus : refusé.
- Si le gérant fournit de **vraies** sources plus larges, la grille de variantes recommandée est `800, 1200, 1600, 2000` (pas de saut inutile), plus `2400` seulement si la source fait 2 400 px ou plus. `sizes="100vw"` en variante large.
- **Sources de Journal et Capital (~2 170 px, à confirmer)** : variante `-2000` servable, pas `-2400` (voir 1.7).
- **Toutes les autres pages** : **source trop petite pour un écran de 2 560 px**. Le gérant doit fournir une image d'au moins 2 000 px de large (2 400 px idéalement) pour : Tempo (et ses six sous-pages), Produits, Dates courtes, Campagne, Cockpit, Achats, Mise en route et Paramètres. Brief aussi, mais voir la question 5.

### 3.3 Le recadrage, un second problème que la netteté cache

Toutes les sources sont en 3:1 (sauf Accueil en 2:1). En-tête mesuré dans la maquette, avec l'image à pleine largeur :

| Largeur de l'en-tête | Hauteur proposée | Rapport | Part de la hauteur de l'image visible |
|---|---|---|---|
| 1 254 px (fenêtre 1 280) | 200 px | 6,3:1 | 48 % |
| 1 702 px (fenêtre 1 728) | 250 px | 6,8:1 | 44 % |
| 2 534 px (fenêtre 2 560) | 320 px | 7,9:1 | 38 % |

Autrement dit, à 2 560 px, `cover` ne garde que **38 % de la hauteur de l'image**. Un sujet situé dans le tiers bas ou haut de la source peut disparaître. La netteté (largeur de source) et le recadrage (rapport de source) sont **deux demandes distinctes** au gérant : une image plus large **et** plus basse (par exemple 2 400 × 480, 5:1) corrigerait les deux.

### 3.4 Demande au gérant (pour l'après-arbitrage)

Pour chaque page de la liste du paragraphe 3.2 : une source de **2 000 à 2 400 px de large et de rapport 5:1 à 6:1** (ou le sujet clairement dans la partie droite et centrale). Sans elle, la règle du paragraphe 2 s'applique quand même (hauteur bornée, ancrage à droite), mais l'image sera agrandie sur grand écran.

## 4. `nexus-banniere-station.js` : comment `srcset` s'y glisse

Lecture (`html()`, l.94-110 de la tête `2b08ee35`) :

- Branche **« photos »** (illustration propre à une page, utilisée par Journal, Capital, Cockpit, Contrôle inventaire, Inventaire, Relevés piste) : **une image par thème**, `width="1600" height="533"`, **sans `srcset`**. Les deux URL sont aussi posées en `data-photo-jour` / `data-photo-nuit` pour le changement de thème (`changerPhoto`).
- Branche **Accueil** (sans `photos`) : `srcset` à trois largeurs (`srcsetDe`) et `sizes` fournis par l'appelant.
- `changerPhoto` : pour une photo « propre », `srcset = ''` (l.58), donc le fondu entre thèmes perd le `srcset` même si on l'avait posé.

**Extension minimale proposée** (code, au lot suivant, pas ici) :

1. `photos` accepte en option `largeurs: [800, 1200, 1600, 2000]` et un motif de nom (`base` du thème, suffixe `-N.webp`). `html()` pose alors `srcset` et `sizes` ; sans `largeurs`, **comportement identique à aujourd'hui** (aucune page n'est touchée tant qu'elle ne l'adopte pas).
2. Deux attributs de plus, `data-srcset-jour` et `data-srcset-nuit`, lus par `changerPhoto` à la place de `srcset = ''`.
3. **`siteAvecBanniere` et `SITES_BANNIERE_VITO` ne bougent pas** : `html()` retourne `''` avant tout (l.96), la logique de site précède la construction de l'image. Le changement est local à la branche « photos ».
4. Épreuve : le fondu de thème conserve le `srcset` (mutant : `srcset = ''` rétabli), et un site absent de la liste n'obtient aucune image même avec `largeurs`.

**Risque** : `sizes` mal posé fait télécharger la mauvaise variante. En variante large `sizes="100vw"` est exact (l'image remplit la largeur de l'en-tête), sauf dans la vue large avec menu latéral (la largeur utile est celle de `.app`, pas de la fenêtre) : surdimensionné de ~240 px, sans conséquence visuelle, un peu plus de données. À mesurer au lot de code.

## 5. Liste exhaustive des pages à photo (relevé par recherche)

Méthode : recherche de `nexus-banniere-station.js`, `NexusBanniereStation`, des classes `am-banniere`, `entete`, `nx-photo` et de tous les chemins `assets/*-{banniere,entete,bandeau}*.webp` dans les `.html`, `.js` et `.css` hors tests.

| Page | CSS actuel de la bannière | Devient |
|---|---|---|
| **Tempo** `NEXUS-Tempo-v2.html:261` et six sous-pages `Tempo-v2-{Jours,Mois,PisteBoutique,Pompistes,Quarts,Vacances}` | module : photo à droite `clamp(560px,55%,900px)`, `.header` min 150 px (260 px en vue large) | **Inchangé** (référence de comportement) |
| **Brief** `NEXUS-Brief-v1.html:396` | `nexus-brief-zones.css:13-14`, fond `::before`, 900 puis 1 600 px | Inchangé, voir question 5 |
| **Pulse** `NEXUS-App-v1.html:1167` (`pulse-bandeau`) | `nx-entete--grand` ; Accueil et employé : module (l.2498, 4057), marqueur `am-marqueur` 140 px, 220 px en vue large (l.456-514) | Inchangé |
| **Cockpit** `NEXUS-Cockpit-v2.html:364, 2622` | `min-height:176px`, photo du module 1 200 px | À arbitrer (question 3) |
| **Journal** `NEXUS-Journal-v1.html:53-56, 252` | `.eh` 3:1, `min-height:112px`, cover `100% 50%` | **Variante photo** |
| **Capital** `NEXUS-Capital-v1.html:58-61, 384` | idem | **Variante photo** |
| **Produits** `NEXUS-Produits-v1.html:197-199, 446` | `min-height:190px`, cover | **Variante photo** (après inventaire) |
| **Dates courtes** `NEXUS-Dates-Courtes-v1.html:35-37, 205` et `…-Releve-v1.html:35-37, 215` | 3:1, `contain` | **Gelée** : variante photo après l'inventaire |
| **Campagne** `NEXUS-Campagne-v2.html:32-33, 293-294` et `-Achats`, `-Livraison`, `-Objectifs`, `-Ventes` (l.32-33 ; images l.368, 321, 352) | `min-height:190px` puis 210 px, cover | **Variante photo** |
| **Achats** `NEXUS-Achats-v1.html:36-67, 438-440` | **copie privée** de la variante photo (`.ach-entete`, `.ach-photo`, bascule à 899 px) | **Variante partagée** (supprime la copie) |
| **Mise en route** `NEXUS-Mise-En-Route-v1.html:101-110` et **Paramètres Station** `NEXUS-Parametres-Station-v1.html:320-322` | variante photo partagée | **Déjà conformes**, reçoivent l'ajout du paragraphe 2 |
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

## 7. Maquette : ce qui est vérifié, ce qui est déclaré

**Vérifié** (Chromium sans tête, géométrie du DOM, fenêtre de `largeur + 60` px) :

| Cas | Largeur de l'en-tête | Hauteur | `object-position` | Hauteur de l'image |
|---|---|---|---|---|
| Proposé, 390 | 364 | 234 | `0% 50%` | 121 (3:1) |
| Proposé, 1 280 | 1 254 | **200** | `100% 50%` | 200 |
| Proposé, 1 728 | 1 702 | **250** | `100% 50%` | 250 |
| Proposé, 2 560 | 2 534 | **320** | `100% 50%` | 320 |
| Référence Tempo, 390 | 364 | 195 | `85% 58%` | 170 |
| Référence Tempo, 1 280 | 1 254 | 260 | `85% 58%` | 260 (690 de large) |
| Référence Tempo, 1 728 et 2 560 | 1 702, 2 534 | 260 | `85% 58%` | 260 (900 de large) |

Valeurs identiques en Jour et en Nuit. Le titre reste dans l'en-tête et ne recoupe jamais le bouton Menu dans les huit cas proposés.

**Déclaré sans l'avoir vu** : tout ce qui touche à l'aspect (équilibre texte et image, lisibilité du titre sur l'aplat, flou perçu, rendu de la lueur ou des dégradés, rendu Retina). Je n'ai produit **aucune capture** : Guardian ouvre la maquette et juge. Deux limites de la maquette : (1) le CSS du module est inscrit avec trois remplacements de portée (`body.nexus-desktop` par `.bureau`, `body:not(.nexus-desktop)` par `.mobile`, `:root[data-theme="jour"]` par `.th-jour`), pour que des cases de largeurs différentes coexistent sur une page ; (2) la photo de Tempo est remplacée par le visuel générique, donc le recadrage de Tempo vu ici n'est pas celui de sa vraie photo.

## 8. Règle retenue, prête pour le référentiel et le skill (au lot suivant)

À entrer dans le référentiel (section 12.6) et dans le skill de conception **au lot de code suivant**, pas dans cette PR :

> **En-tête à photo.** Toute page dont l'en-tête porte une photo utilise la variante `nx-entete--photo` de `nexus-entete-photo.css`. Aucune règle de bannière par page. Sous 640 px de conteneur : bande 3:1, 170 px au plus, puis le texte. À partir de 640 px : texte à gauche sur un aplat, image en `cover` ancrée à droite (`object-position:100% 50%`), hauteur plancher `clamp(200px, 14vw, 320px)`, jamais plus haute que 320 px quelle que soit la largeur de l'écran. L'image porte `width` et `height`, un `srcset` limité aux variantes **réellement produites** (jamais agrandies) et `sizes="100vw"`. Une source est acceptée si sa largeur est d'au moins 2 000 px et son rapport d'au plus 6:1 ; en dessous, la page est listée comme « source insuffisante » et le gérant est sollicité. Épreuve : géométrie (hauteur à 390, 1 280, 1 728 et 2 560 px, `object-position`, titre non recoupé) et un mutant par règle.

## 9. Questions à arbitrer

1. **Ordre des lots de code.** Proposition : (a) l'ajout du paragraphe 2 dans `nexus-entete-photo.css`, sans changer aucune page ; (b) Journal et Capital ; (c) Campagne et ses quatre sous-pages ; (d) Achats (suppression de la copie privée) ; (e) Produits et Dates courtes **après** l'inventaire ; (f) l'extension `srcset` du module, quand de vraies sources plus larges existent.
2. **Journal et Capital, non gelés.** Ils sont les deux pages les plus visibles à problème (jusqu'à 770 px de haut en vue large). Les passer en premier, sur leur image actuelle de 1 600 px, ou attendre les sources de ~2 170 px du gérant pour livrer netteté et hauteur ensemble ? Recommandation : livrer d'abord la hauteur (aucune image à attendre), la netteté ensuite.
3. **Cockpit, Tempo, Brief, Pulse.** Ils sont déjà bornés. Les convertir à la variante photo uniformiserait le code mais **change leur look** (photo de fond plein cadre au lieu d'un volet à droite). Garder le mécanisme actuel, ou tout unifier ?
4. **Produits pendant l'inventaire.** Aucune modification de Produits ni de Dates courtes tant que l'inventaire est gelé. Confirmer, et la date de reprise.
5. **Brief.** Sa photo est un fond `::before` (`nexus-brief-zones.css:13`), pas un `<picture>`. L'inclure dans la règle unique demande de la convertir ; le laisser fait deux mécanismes. À trancher avec la question 3.
6. **Mise en route et Paramètres Station** sont déjà conformes et reçoivent l'ajout du paragraphe 2 automatiquement : confirmer que leur look en vue large (aplat à gauche, image à droite) convient, puisqu'il change de `0% 50%` à `100% 50%`.

Pour mémoire, la **vue large est une bascule** (paragraphe 1.1) : si la bascule disparaît ou devient automatique, la hauteur d'en-tête à grand écran ne se pose plus qu'une fois.

## 10. Vérifications faites pour cette fiche

- Lecture des feuilles `nexus-entete.css` (92 lignes), `nexus-entete-photo.css` (34 lignes), du CSS et du JS de `nexus-banniere-station.js`, de `nexus-desktop.js` (l.23, 119-125, 1239).
- Largeurs de toutes les images citées lues dans l'en-tête des fichiers WebP.
- Géométrie de la maquette mesurée en Chromium sans tête (Playwright déjà présent sur la machine), huit cas proposés et huit cas de référence.
- Aucun fichier de page modifié : voir `git diff --name-only origin/production` dans le compte rendu.
