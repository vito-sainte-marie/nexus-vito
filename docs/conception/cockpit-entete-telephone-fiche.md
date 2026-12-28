# Cockpit, en-tête sur téléphone : fiche de conception et maquette

Statut : fiche courte et maquette, **sans code de page**, sans migration, rien exécuté contre une base. Demande de Guardian (commentaire 8136249610 de #409), signalement du gérant du 27/12/2026 (capture iPhone, Nuit) : « l'image de l'en-tête n'est pas complète ». Le gérant choisit entre les options A et B, le code vient sur son GO.

**Suite donnée (28/12/2026).** Le gérant a choisi l'**option A** (image entière). L'option B a été étudiée en voile localisé derrière le texte : l'AA 4,5:1 au pire pixel ne tient qu'avec un voile qui couvre 70 à 76 % de la photo (18 à 30 % seulement reste à pleine luminosité), elle est donc abandonnée. Le code de l'option A est livré avec cette fiche et la maquette (PR de code, branche `claude/cockpit-entete-telephone-code`, qui reprend #741 par fusion ; #741 est fermée sans fusion). Les règles sont dans le cadre de page de `NEXUS-Cockpit-v2.html`, juste après la règle `.greet` du bandeau, scopées `body:not(.nexus-desktop) #nexus-header.cockpit-bandeau` : seule la page Cockpit porte ce sélecteur, l'identifiant l'emporte sur `CSS_ENTETE` sans le modifier, le bureau et les 19 autres pages ne bougent pas. Épreuve : `test_cockpit_entete_telephone_20261228.js`.

Base de lecture : `origin/production`, tête `b1e51eea` (#739 fusionnée). Les numéros de ligne sont ceux de cette tête. Référentiel : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` v1.3 (12.3 états, 12.4 un calcul une voix, 12.6 en-tête, 12.10 recette et mutants). La skill `nexus-design-experience` n'est **pas** dans la liste des skills de cette session : le référentiel seul a été appliqué.

Maquette : `docs/conception/maquettes/cockpit-entete-telephone-2026-12-27.html`. Autonome (une seule page, des cadres à 360, 390 et 599 px, Nuit et Jour, avec les vraies images `assets/cockpit/cockpit-entete-nuit-1200.webp` et `-jour-1200.webp`). Le cadre « Actuel » inscrit les règles de production telles quelles. Les nombres sous chaque cadre sont lus dans le DOM du cadre par un petit script.

## 1. Constat de Guardian, relu sur `production`

| Point | Verdict | Mesure ou ligne |
|---|---|---|
| Cockpit hérite de `CSS_ENTETE` sur téléphone | **Exact** | `nexus-banniere-station.js` l.114-137, injecté en tête de `<head>` par le script que Cockpit charge (`NEXUS-Cockpit-v2.html` l.687). |
| Photo en bande de 170 px, toute la largeur | **Exact** | l.128 `body:not(.nexus-desktop) .header>.am-banniere{inset:0 0 auto 0;height:170px}`. Mesuré : 170 px à 360, 390 et 599 px. |
| `cover`, cadrée à droite par `--banniere-cadrage-tel, 100% 50%` | **Inexact sur le cadrage** | `object-fit:cover` exact (l.117). Mais la règle `--banniere-cadrage-tel` (l.124) ne vise que `.am-banniere.am-tel`, classe posée par `sourceTelephone`, que Cockpit n'appelle pas (`poserPhotoEntete`, `NEXUS-Cockpit-v2.html` l.2617-2626 passe `photos` seulement). Cockpit ne définit pas non plus `--banniere-cadrage`. Le cadrage réel est la valeur par défaut `85% 58%` (l.117). Mesuré : `object-position: 85% 58%`. Même effet : on garde la droite. |
| Dégradé opaque sur les 40 % de gauche | **Exact** | l.129 : `var(--bg) 0 à 40 %`, transparent à 80 %, opacité .95. Jour : `var(--panel)`, 42 % puis 82 %, opacité .96 (l.133). |
| Fondu vers le bas | **Exact** | masque `black 70 %` vers transparent (l.116) et second dégradé de 55 % à 100 % (l.129). |
| « On ne voit qu'environ le tiers droit » | **Exact dans l'ordre de grandeur** | Part de l'image dans le cadre de 170 px : **65 % (360), 71 % (390), 79 % (599)**. Part vue nettement (visibilité nette d'au moins 50 %, dégradés et masque compris) : **18 à 23 % de l'image** (calcul numérique sur les mêmes dégradés). |
| En-tête d'environ 235 px | **Inexact sur ce banc** | Mesuré **176 px** à 360, 390 et 599 px, Nuit et Jour : c'est le plancher de `NEXUS-Cockpit-v2.html` l.364 (`min-height:176px`). Le contenu (surtitre, titre, logo, salutation, poste) s'arrête à 136 px dans l'en-tête, plus 14 px de marge basse : il tient dans les 176 px. Le 235 px de la capture n'est pas reproduit ; il peut venir d'un texte plus long qui passe à la ligne (salutation, badge) que mes textes fictifs n'ont pas. À confirmer avec la capture. |
| Menu et « ‹ » empilés en deux boutons | **Exact** | Menu : `top:18px; right:18px` (l.123), 69 x 30 px. Retour : `top:48px; right:18px`, 44 x 44 px (l.671-673 sous 1 024 px). Mesuré : Menu y 19 à 49, retour y 49 à 93, contigus. |

**Réconciliation avec ma remarque précédente** (« Cockpit utilise déjà le mécanisme de Tempo avec un plancher de 176 px »). Les deux sont vrais. Le mécanisme (`CSS_ENTETE`) donne un plancher de 260 px au bureau (l.125, `body.nexus-desktop .header{min-height:260px}`), mais la page Cockpit pose `#nexus-header.cockpit-bandeau{min-height:176px}` (l.364) : un sélecteur à identifiant l'emporte. Mesuré avec les classes de la vue bureau : **176 px** à 1 100, 1 280 et 1 728 px, volet photo de 560 à 787 px de large sur 174 px de haut. Le plancher de 260 px ne s'applique donc pas à Cockpit, ni au bureau ni au téléphone ; le volet de Tempo, lui, s'applique au bureau. **Le défaut est sur téléphone** (branche `body:not(.nexus-desktop)`, l.128-133) ; le bureau n'est pas concerné et ne change pas.

## 2. Qui charge `CSS_ENTETE`, et pourquoi la correction n'y touche pas

`CSS_ENTETE` est une chaîne du module `nexus-banniere-station.js` ; elle est injectée dès que le module est chargé, que la page appelle `html()` ou non. Pages qui chargent le module (20, relevé par grep sur `production`) :

- Accueil `NEXUS-App-v1.html`, Cockpit, Tempo (`NEXUS-Tempo-v2.html` et ses six sous-pages `-Jours`, `-Mois`, `-PisteBoutique`, `-Pompistes`, `-Quarts`, `-Vacances`), Journal, Capital, Paie, Relevés piste, Vérification ;
- les pages Manager : `NEXUS-Carburant-Reception-v1.html`, `NEXUS-Carburants-Pilotage-v1.html`, `NEXUS-Carburants-v1.html`, `NEXUS-FDJ-Manager-v1.html`, `NEXUS-Inventaire-v1.html` et **`NEXUS-Inventaire-Manager-v1.html` (Contrôle inventaire, gelée pour l'inventaire)**.

**La correction proposée ne modifie pas `nexus-banniere-station.js`** (ni une ligne de `CSS_ENTETE`). Elle est écrite dans la page Cockpit, ou dans une variante du composant que Cockpit déclare, et chaque règle est **scopée** sur `body:not(.nexus-desktop) #nexus-header.cockpit-bandeau` : l'identifiant `nexus-header` avec la classe `cockpit-bandeau` n'existe que dans `NEXUS-Cockpit-v2.html`. Ses sélecteurs ont une spécificité supérieure à ceux de `CSS_ENTETE` (identifiant), donc ils l'emportent sans la toucher, et aucune des 19 autres pages ne les reçoit. `body:not(.nexus-desktop)` laisse le bureau de Cockpit intact. Contrôle inventaire et les autres pages Manager gardent exactement leur en-tête.

## 3. Les deux options (maquette, mesures par le DOM des cadres)

**Option A : bande 3:1 entière, puis le texte dessous.** `.am-banniere` passe dans le flux avec `aspect-ratio:3/1`, sans masque ni dégradé latéral ; l'image y est entière (`cover` dans un cadre de même rapport). Surtitre, titre, salutation et poste sous la bande, sur le fond du thème. Même principe que la variante de `nexus-entete-photo.css` de Mise en route.

**Option B : le texte sur l'image entière.** L'image remplit l'en-tête, dont la hauteur est portée par le texte avec un plancher au rapport 3:1 (le cadre n'est jamais plus étroit que l'image). Un voile **uniforme** remplace l'aplat de gauche. Titre à 32 px pour tenir dans un cadre bas. Deux réglages du voile sont montrés : **léger** (55 %) et **le plus faible qui tient AA** pour les petits textes (84 % Nuit, 92 % Jour).

**Dans les deux options : Menu et retour regroupés.** Un seul coin (haut droit), sur une seule ligne, **44 x 44 px chacun** (Menu 84 x 44), alignés (même `top`), 8 px d'écart : `[‹] [☰ Menu]`. Sans changement de balisage ni de script : le Menu a une largeur fixe de 84 px (son texte est constant), le retour, injecté par `nexus-header-nav.js`, se place donc à `right:110px`. Aucun recouvrement du surtitre ni du titre (mesuré à 360 px : le texte du surtitre se termine à 140 px de l'en-tête, le groupe de boutons commence à 179 px ; le petit trait qui suit le surtitre n'est pas compté dans cette mesure).

### Mesures à 390 x 812 (cadres de la maquette ; 360 et 599 px dans la maquette)

| | Hauteur de l'en-tête | Image dans son cadre | Image vue nettement | Haut de « Urgences » (page de 812 px) |
|---|---|---|---|---|
| Actuel | 176 px | 71 % | 21 % | 731 px |
| A | **268 px** (+92) | **100 %** | **100 %** | **823 px**, sous la ligne de flottaison (+92) |
| B léger (55 %) | 141 px (-35) | 86,6 % | 87 % de l'image, à 45 % de sa luminosité | 696 px (-35) |
| B AA (84 % / 92 %) | 141 px (-35) | 86,6 % | 87 % de l'image, à 16 % (Nuit) et 8 % (Jour) de sa luminosité | 696 px (-35) |

Autres largeurs (en-tête | part de l'image dans le cadre | haut de Urgences) : à 360 px, Actuel 176 | 65 % | 731 ; A 258 | 100 % | 813 ; B 141 | 79,5 % | 696. À 599 px (colonne de 430 px comme sur la vraie page) : Actuel 176 | 79 % | 715 ; A 282 | 100 % | 821 ; B 141 | 96 % | 680. Le haut de « Urgences » est lu avec les blocs entre l'en-tête et Urgences réduits à des cadres de la hauteur relevée sur la page réelle (état de chargement, sans données) : la différence entre options est exacte, la valeur absolue dépend des données.

### Contrastes mesurés (pire pixel de l'image sous chaque texte, minimum sur 360, 390 et 599 px)

| | Thème | Surtitre 11 px | Titre | Salutation 16 px | Poste 11,5 px | AA |
|---|---|---|---|---|---|---|
| Actuel | Nuit | 9,35 | 14,2 | 7,44 | 4,57 | tenu |
| Actuel | Jour | 5,19 | 16,4 | 9,53 | **4,46** | poste un peu sous 4,5 |
| A | Nuit | 8,72 | 13,4 | 14,0 | 4,85 | tenu |
| A | Jour | 5,26 | 16,8 | 17,1 | 5,73 | tenu |
| B léger | Nuit | **2,40** | 3,67 | **3,83** | **1,78** | non tenu |
| B léger | Jour | **1,68** | 5,31 | 5,31 | **2,25** | non tenu |
| B AA | Nuit | 6,75 | 10,4 | 10,6 | 4,93 | tenu |
| B AA | Jour | 4,69 | 15,0 | 15,0 | 6,36 | tenu |

Méthode : les cadres sont rendus sans texte, les pixels sous le rectangle de chaque texte sont lus, le rapport est calculé avec la couleur réelle du texte (formule WCAG), au pire pixel. Seuils : 4,5 pour le texte courant, 3 pour le grand texte (le titre). Pour B, la couleur du poste passe de `--text-dim` à `--text-mid` (le gris `--text-dim` tombe à 1,3 sur la photo). Balayage du voile à 390 px (pire pixel, petits textes) : Nuit 70 % donne 3,0 ; 80 % donne 4,3 ; 88 % donne 5,6. Jour 80 % donne 3,5 ; 88 % donne 4,2 ; 92 % donne 4,7. **Un voile léger ne tient pas AA** : il faut environ 83 % en Nuit et 91 % en Jour.

## 4. Recommandation : **A**

1. **Elle répond à la plainte du gérant** : l'image est **entière et à pleine luminosité** (100 %, sans voile ni masque). B ne peut pas l'être : un voile qui tient AA (84 à 92 %) ramène l'image à 8-16 % de sa luminosité, donc la « montre » sans qu'on la voie ; un voile léger (55 %) laisse un texte illisible (1,7 à 3,8 sur les petits textes).
2. **AA par construction** : le texte est sur le fond du thème, pas sur une photo qui change d'une station à l'autre (Cockpit prend la photo du site, un jour une autre image pourrait faire échouer B sans que personne ne le voie).
3. **Même construction que Mise en route** (bande 3:1 puis texte) : le composant existe déjà, la variante de Cockpit tient dans quelques règles scopées.
4. **Le prix de A est vertical** : +92 px (268 contre 176), donc « Urgences » descend de 731 à 823 px à 390 x 812, **sous la ligne de flottaison**. Pistes si ce prix gêne le gérant, au code : titre à 32 px (environ -6 px), marge haute du texte réduite, ou bande plafonnée (au prix d'une image coupée en hauteur, donc plus entière). Je ne propose pas de choisir sans lui.
5. B garde l'avantage de la hauteur (-35 px, « Urgences » remonte à 696 px) mais perd sur l'image, sur l'accessibilité et sur la robustesse : à retenir seulement si la hauteur prime sur l'image.

## 5. Ce que le code aurait à faire (sur GO, rien n'est écrit)

- Règles scopées `body:not(.nexus-desktop) #nexus-header.cockpit-bandeau` dans la page Cockpit ou dans une variante du composant déclarée par la classe de Cockpit ; **`nexus-banniere-station.js` inchangé**, bureau inchangé.
- Retrait de la compensation actuelle (`.nx-surtitre{padding-right:96px}`, l.366) et des deux positions de boutons (l.671-673), remplacés par le groupe de 44 px.
- Tests (règle 12.10) : géométrie de l'en-tête à 360, 390 et 599 px, Nuit et Jour (hauteur, image entière, groupe de boutons, aucun recouvrement du titre, cibles de 44 px) ; bureau inchangé (176 px, volet) ; contraste AA mesuré sur pixels ; mutants : plancher perdu, retour qui repasse sous Menu, voile réintroduit, règle non scopée qui touche une autre page, `nexus-banniere-station.js` modifié.

## 6. Vérifié et déclaré

**Vérifié** (relu dans le dépôt ou mesuré dans Chromium sans tête avec les vraies feuilles et les vraies images) : tous les numéros de ligne et toutes les mesures ci-dessus, la liste des pages qui chargent le module, la comparaison entre la maquette « Actuel » et la page réelle (176 px, 731 et 715 px, boutons aux mêmes positions), les rapports de contraste.

**Déclaré, non vérifié** : aucun rendu n'est jugé (captures et choix visuel sont à Guardian et au gérant) ; les polices du banc de mesure sont celles du navigateur sans tête (écart d'un pixel de hauteur entre la page réelle et la maquette) ; le 235 px de la capture n'est pas reproduit ; la position de « Urgences » dépend des données réelles du Cockpit.

## 7. Questions pour le gérant

1. A (image entière, Urgences plus bas) ou B (texte sur la photo, plus compact, voile fort) ?
2. Le groupe `[‹] [☰ Menu]` en haut à droite de la photo convient-il, ou préférez-vous le retour à gauche et Menu à droite sur la même ligne ?
3. Le poste de la station passe-t-il à un gris plus lisible partout (le gris actuel est à 4,46 en Jour, un peu sous AA) ?
