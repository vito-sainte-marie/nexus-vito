# REV-A (socle Reveal) et REV-L (lisibilité de Pulse) : fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 budget du premier écran, section 7 fiche courte, section 11 Reveal et mouvement, 12.4 un calcul une voix, 12.10 un mutant par épreuve de garde).
Lot : REV-A et REV-L du second audit « graphisme et Reveal » (commentaire 8169921578 de Guardian, transmis par le gérant le 28/12 à 21 h 02). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, aucun outil Supabase, aucune lecture de donnée. Aucun calcul, aucun droit, aucune donnée ne change. Le code viendra après la revue de Guardian, sur « go code » du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Toutes les lignes citées sont relues sur `origin/production` au `ea09360a`. Valeurs de la maquette fictives (« Station A (fictive) »).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, sur Pulse et sur les huit écrans raccordés à Reveal.
2. **Besoin principal** : voir arriver les chiffres sans retard ni saut, lire les états des tuiles sans effort, ne pas être distrait par un clignotement sur les rappels urgents.
3. **Trois choses à comprendre en premier** : la valeur officielle est toujours juste et lisible ; le mouvement ne dure jamais plus de 450 ms ; les rappels urgents ne bougent pas.
4. **Actions** : aucune action nouvelle.
5. **Canevas** : aucun écran nouveau. Réglages de timing, de couleur et d'animation sur des éléments existants.
6. **Composants réutilisés** : `nexus-reveal.js`, `nexus-skeleton.js` et `.css`, `nexus-mouvement.css`, tuiles d'état de Pulse (`.entreprise-axe`), badges `.badge-urgent`. Aucun composant nouveau.
7. **Réservé aux détails** : rien de nouveau.
8. **Premier écran** : aucun élément ajouté. Les tuiles d'état peuvent grandir de quelques pixels (section 5, point L2).
9. **États** : chargement, prêt, mouvement réduit, onglet masqué, section hors écran.
10. **Exceptions à la charte** : aucune.
11. **Maquette** : `docs/conception/maquettes/rev-a-l-reveal-lisibilite-2026-12-29.html` (tuiles, rappels urgents et squelettes ; Nuit et Jour ; 320, 390 et 1 280 px).

## 2. Les huit écrans raccordés, et le gel

`nexus-reveal.js` est chargé par huit pages : Achats (Optima), Pulse (`NEXUS-App-v1.html`), Brief, Cockpit, Mise en route, Pages consultées, Produits, et **Anomalies du catalogue** (`NEXUS-Catalogue-Anomalies-v1.html`). Une neuvième, `Reveal-Galerie-v1.html`, est une galerie, hors des huit.

- **Anomalies est gelée** (liste de Guardian). Elle charge `nexus-reveal.js`, `nexus-skeleton.js` et `nexus-skeleton.css`, qui sont partagés. Je ne propose rien qui modifie la page. Les trois fichiers partagés, eux, sont dans le périmètre des correctifs : section 7 (options).
- **Produits** : la liste de gel de Guardian cite « Contrôle produits ». Je ne peux pas dire si c'est `NEXUS-Produits-v1.html` (titre « NEXUS : Produits ») ou une autre page (même question qu'en REV-0, Q4). Le point A5 (attente minimale de Produits) y est donc conditionnel : il ne se code que si Produits n'est pas gelée.
- Les six autres ne sont pas gelées.

## 3. REV-A : constats, un à un

Banc de vérification (écrit dans le scratchpad de la session, pas dans le dépôt) : le code de `nexus-reveal.js` est chargé tel quel dans un monde minimal (document, éléments, horloge et boucle `requestAnimationFrame` pilotés à la main), la même méthode que `test_reveal_v0_20261129.js` l.9-26. Pour les couleurs et les transitions, un vrai Chromium headless charge `nexus-skeleton.css` avec les variables réelles de Pulse (lues dans `NEXUS-App-v1.html` l.28-36 et `nexus-theme.js` l.33-47). Aucune page réelle n'a été ouverte (elles demandent une session).

### A1. Une section déjà lue hors écran ne repart pas de 90 % quand elle revient : confirmé pour un élément recréé, infirmé pour le même élément

- Code : `Motion.section` (l.166-174) pose `sec._mJoue` et ne rejoue jamais le même élément ; `observeur` (l.131-137) fait `unobserve` dès la première entrée dans l'écran. Un retour à l'écran du même élément ne rejoue donc pas. Banc : le même élément appelé deux fois reste à `1 000` (pas de rejeu).
- Mais un élément recréé (innerHTML, nouveau rendu de section) est un nouvel objet sans mémoire : banc, `900` affiché dès l'instant du rendu, puis remontée vers `1 000`, alors que la valeur officielle n'a pas changé. C'est la seule voie de rejeu depuis 90 % que le code permet.
- Un cas voisin : une section lue hors écran affiche déjà sa valeur finale (`prepare`, l.67-80, pose le texte final), puis elle tombe à 90 % au moment où l'observeur la voit (`reveler`, l.114 et `lancer`, l.107). C'est voulu (« part de 90 % », référentiel section 11 règle 4), mais c'est une baisse visible. Question Q1 : est-ce ce que Guardian a vu ?
- **Correction proposée** : mémoire des valeurs déjà montrées. Une section peut porter une clé stable (`data-reveal-cle`) ; `jouer` garde pour chaque compteur la dernière valeur finale montrée sous cette clé (dans la page, pas en base). Un compteur recréé avec la **même** valeur finale sous la même clé est posé directement (`fixer`) ; avec une valeur **différente**, il part de l'ancienne valeur montrée (comme `Transition.vers`, l.120-127), pas de 90 %. Sans clé : comportement actuel. Pas de calcul, une seule valeur officielle (`data-count`).
- Tests (section 6) : T3, T3b.

### A2. Le dernier compteur d'un groupe finit en 450 ms au plus (480 ms à 6 compteurs, 540 ms à 7 relevés) : confirmé

- Code : `jouer` (l.141-163) donne à chaque compteur `delai = min(n × STAGGER, STAGGER_MAX)` (l.154, 60 ms et 360 ms, `nexus-mouvement.css` l.16-17) et une durée `max(MICRO, fin − debut − delai)` (l.103-104, avec `MICRO = 180`). La fin visée est `T0 + REVEAL − IMAGE` (l.143, 283 ms). Dès que le délai dépasse 103 ms, la durée retombe au plancher de 180 ms : la fin vaut alors `délai + 180`. Pour le 6e compteur (n = 5, délai 300 ms) : 480 ms. Pour le 7e et suivants (délai plafonné à 360 ms) : **540 ms**. Le plafond de 450 ms (`COUNT`, l.10) ne s'applique qu'à la durée, pas à délai + durée.
- Banc, dernier changement de valeur visible après l'arrivée de la section : 1 compteur 235 ms, 3 : 272 ms, 5 : 393 ms, 6 : 454 ms, 7 à 12 : 515 ms (les dernières images sont presque invisibles à cause de la courbe, la fin calculée est 480 ms à 6 compteurs et 540 ms à 7 et plus). Le test existant ne le voit pas : `test_reveal_v0_20261129.js` accepte `fin <= 600 + 20` (l.133-139), c'est l'ancien budget de 600 ms, resté en place après le passage à 450 ms.
- **Correction proposée** : plafonner le délai à `COUNT − MICRO` (270 ms avec les jetons actuels), dans `jouer`, ce qui garantit `délai + durée ≤ 450 ms`. Le plancher de 180 ms est conservé. Au-delà de 5 compteurs, plusieurs partent alors ensemble (délai 270 ms) : écart de départ plafonné, jamais de fin tardive. Le jeton `--m-stagger-max` ne change pas, il devient un second plafond (le plus petit des deux gagne).
- Tests : T1, T1b.

### A3. Au-delà de 24 compteurs, le groupe s'affiche directement : confirmé en partie

- Code : la limite `D.MAX = 24` est testée **compteur par compteur** dans `compter` (l.95 : `actifs.length >= D.MAX`). Banc : un groupe de 24 compteurs s'anime entièrement ; à 25, 24 s'animent et 1 s'affiche directement ; à 30, 24 s'animent et 6 s'affichent directement. Le groupe est donc coupé en deux, pas affiché directement. Les barres sans chiffre (l.157-162) passent par `lancer` et ne sont comptées dans aucune limite.
- **Correction proposée** : décision au niveau de la section, dans `jouer` : si compteurs + barres sans chiffre dépassent 24, tout le groupe est posé à sa valeur finale (`fixer` et `echelle(b, 1)`), sans mouvement. La limite par compteur reste en dernier recours pour les `Transition.vers` isolés.
- Tests : T2, T2b.

### A4. En mouvement réduit, aucun fondu ni transition résiduelle : confirmé, c'est un écart avec le référentiel

- Référentiel : « Mouvement réduit et impression : aucune animation, la valeur finale tout de suite » (règle 6, l.250) et « tout mouvement coupé » (l.323). Mais `nexus-mouvement.css` l.67-71 dit « valeurs finales, fondu court » et garde `animation: m-fade 180ms` sur `.m-menu` et `.m-in`.
- `nexus-skeleton.css` l.76-77, sous `prefers-reduced-motion: reduce` : fondu `nsk-fade` de 180 ms (`--m-d-micro`) sur `.nsk` et ses enfants, et transition d'opacité de 180 ms sur `.nsk::before`. Les règles de base `.nsk-sec>.nsk-body{transition:opacity 320ms}` (l.17) et `.nsk>*{transition:opacity 320ms}` (l.43) ne sont pas neutralisées en mouvement réduit.
- Côté script, `nexus-reveal.js` respecte la préférence au moment de la révélation (`reduit()`, l.26, l.95, l.142, l.173) : valeurs finales tout de suite.
- **Correction proposée** : sous `prefers-reduced-motion: reduce`, mettre `animation: none` et `transition: none` sur ces sélecteurs (et sur `.m-menu`, `.m-in`). Le référentiel (règle 6) est la règle ; la mention « fondu court » de `nexus-mouvement.css` l.67 est un commentaire du code, pas du référentiel. Q2 : confirmer que « aucun fondu » est bien la décision.
- Test : T4 (Chromium avec `prefers-reduced-motion: reduce` émulé : durée de transition et d'animation calculées à zéro).

### A4b. Préférence de mouvement changée pendant le chargement : confirmé

- Code : aucun écouteur sur `matchMedia('(prefers-reduced-motion: reduce)')`. Banc : compteur à mi-course (`944`), préférence passée à « réduit », image suivante : `973`, la valeur continue de monter. La boucle (`boucle`, l.41-51) ne relit jamais la préférence.
- **Correction proposée** : un écouteur `change` sur la requête de média : au passage à « réduit », toutes les valeurs actives sont posées à leur valeur finale, la boucle s'arrête, `actifs` est vidé.
- Test : T5.

### A5. Produits : l'attente minimale de 320 ms retient la sortie du chargement : confirmé

- Code : `nexus-skeleton.js` l.5 (`MIN: 320`) et l.159-161 : une fois le balayage affiché (à 300 ms, `APPEAR`), la sortie attend `MIN − (maintenant − montre)`. Pulse (`NEXUS-App-v1.html` l.2185 et l.2543), Brief (l.2273) et Cockpit (l.2805) passent `min: 0`. **Produits ne le passe pas** : `NEXUS-Produits-v1.html` l.1113 (accueil) et l.1956 (scanner tarifaire) appellent `charge` avec `{ page: true, relancer }` et `{ relancer }`. Une donnée qui arrive à 310 ms attend donc jusqu'à environ 620 ms (balayage affiché à 300 ms, puis 310 ms de minimum restant) avant de remplacer le squelette. Le chargement terminé à 310 ms est le cas de test que Guardian cite.
- Même cause sur le rafraîchissement : `pouls` (l.171-185, `NEXUS-Produits-v1.html` l.2065) force `MIN` sans option : question Q3 (hors du texte de Guardian, à décider).
- **Correction proposée** : `min: 0` aux appels de Produits (l.1113 et l.1956), sans toucher `nexus-skeleton.js`. Conditionnel au gel de Produits (section 2).
- Test : T6.

### A6. Pulse et Brief : les squelettes dépendent de variables absentes : confirmé, dans les deux thèmes

- Code : `nexus-skeleton.css` l.7-13 définit `--sk-base` et `--sk-hi` à partir de `--t-mid` et `--t-cyan`, et le reste du composant (`.nsk-msg`, `.nsk-longload`, `.nsk-chip`, `.nsk-sec[data-state=error]`) lit `--t-line`, `--t-panel`, `--t-raised`, `--t-text`, `--t-amber`. Pulse et Brief **ne définissent aucune de ces variables** (aucune occurrence de `--t-*:` dans `NEXUS-App-v1.html` ni `NEXUS-Brief-v1.html` ; `nexus-theme.js` n'en pose aucune). Achats et Cockpit les alias (`:root{--t-bg:var(--bg); --t-panel:var(--panel); … --t-mid:var(--text-mid) …}`, `NEXUS-Achats-v1.html` l.38, `NEXUS-Cockpit-v2.html` l.148).
- Banc Chromium, `nexus-skeleton.css` réel avec les variables réelles de Pulse : en Nuit comme en Jour, `--sk-base` et `--sk-hi` sont invalides (variable vide), et le fond du balayage (`.nsk::before` en état `loading`) vaut `none`. Le squelette de Pulse et de Brief est donc **invisible**. Avec les mêmes variables et des alias `--t-*`, le fond devient un dégradé (Nuit et Jour).
- **Correction proposée, option A (recommandée)** : dans Pulse et Brief, un bloc `:root{ --t-bg:var(--bg); --t-panel:var(--panel); --t-raised:var(--panel-raised); --t-line:var(--hairline); --t-text:var(--text); --t-mid:var(--text-mid); --t-cyan:var(--cyan); --t-amber:var(--amber); }`, comme dans Achats et Cockpit. Le thème Jour suit : `nexus-theme.js` change `--text-mid` et `--cyan` sur la racine, les alias les suivent. Aucun fichier partagé n'est modifié, donc aucune page gelée ne change.
- Option B : valeurs de repli dans `nexus-skeleton.css` (`var(--t-mid, var(--text-mid, #8A96A5))`). Plus court, mais modifie un fichier partagé avec Anomalies (gelée) : le rendu d'Anomalies ne changerait pas (elle définit `--t-*`), le fichier si.
- Test : T7.

## 4. REV-L : constats, un à un

### L1. Texte d'état des tuiles en gris atténué : confirmé, et les chiffres de l'audit sont exacts

- Code : `.axe-etat{ … font-size:10px; color:var(--text-dim) … }` (`NEXUS-App-v1.html` l.713), repris à 11 px en `font-family: sans` (l.722). Le fond de la tuile est `--panel-raised` (l.705).
- Mesure (Chromium, variables réelles de Pulse, `nexus-theme.js`) : texte `--text-dim` sur `--panel-raised` : **2,58:1** en Nuit (`#57626F` sur `#1A222C`) ; **5,27:1** en Jour. Texte `--text-mid` : **5,34:1** en Nuit, **6,73:1** en Jour. L'audit relevait « de 2,58:1 à 5,34:1 » : exact, c'est le passage de `--text-dim` à `--text-mid` en Nuit. Le Jour passe déjà 4,5:1.
- **Correction proposée** : `.axe-etat` en `color: var(--text-mid)`, 12 px, `line-height: 1.35`. Aucun texte ne change.

### L2. Essai à 12-13 px sur deux lignes, à 320 et 390 px : mesuré, avec une limite

Maquette, tuile en 2 colonnes (largeur de l'écran moins 24 px de marge et 8 px d'écart), textes d'état fictifs dont le plus long fait 37 caractères :
- 390 px : 12 px et 13 px tiennent sur **2 lignes**, tuile de 81 px (12 px) et 84 px (13 px) de haut, contre 80 px aujourd'hui ;
- 320 px : 12 px et 13 px passent à **3 lignes** pour le texte le plus long, tuile de 97 px (12 px) et 101 px (13 px), contre 80 px aujourd'hui. Les textes plus courts restent sur 2 lignes ;
- 1 280 px (4 colonnes) : 1 ligne, 65 px contre 64 px.
Aucun débordement horizontal.
Les textes d'état réels de Pulse ne sont pas dans ce lot et je ne les ai pas lus un par un : je ne peux pas dire si l'un d'eux dépasse 2 lignes à 320 px. Q4.
**Proposition** : 12 px (pas 13 px, qui n'apporte rien de plus en lisibilité contre une tuile plus haute), retour à la ligne autorisé (c'est déjà le cas, `overflow-wrap:break-word`), pas de coupe. À 320 px, une 3e ligne est acceptée plutôt qu'une coupe (le référentiel interdit de masquer une valeur).

### L3. Pas de clignotement pour les rappels urgents : confirmé

- Code : `.badge-urgent{ … animation: pulse-urgent 1.6s infinite }` (`NEXUS-App-v1.html` l.211) et `.nav-item.urgent .nav-icon{ animation: pulse-urgent 1.6s infinite }` (l.234), avec `@keyframes pulse-urgent{ 0%,100%{opacity:1} 50%{opacity:.5} }` (l.235). Ils s'appliquent à « ● Urgent » et « ● Import Decenium » (l.4569-4578). Aucun des quatre blocs `prefers-reduced-motion` de Pulse (l.494, 523, 628, 884) ne les coupe : le clignotement continue même en mouvement réduit.
- Le texte, la pastille « ● » et le compteur sont dans le même élément : tout clignote. Je n'ai pas trouvé de compteur animé dans les rappels de Pulse (`RAPPELS_URGENTS_COMPTE` est un nombre qui décide de l'affichage du badge, l.2529 et l.4569).
- **Correction proposée** : retirer les deux animations (`animation: none`), garder le badge, sa couleur et son texte. Le niveau d'urgence reste porté par la couleur et par le mot « Urgent », pas par le mouvement.
- Mesure du badge, pour mémoire : texte `--red` sur `--red-dim`, **4,52:1** en Nuit, **5,30:1** en Jour, à **8,5 px**. La taille dépasse le périmètre demandé (Q5).
- Ce qui continue de bouger, non touché : `.statut-dot` (statut vert, 2 s, l.111), `.chemins-point` (l.421, coupé en mouvement réduit), `.pulse-pastille` (3 s, l.1089, coupé en mouvement réduit), `.dots-anim` (points de chargement, l.136). Dans `nexus-desktop.js` : `.nexus-sidebar-dot` (point rouge des alertes FDJ, `nexusSidebarDotPulse`, l.345-352), fichier partagé avec des pages gelées : à ne pas toucher dans ce lot (Q6).

## 5. Un seul calcul, une seule voix

Aucun calcul n'est ajouté : la valeur officielle reste `data-count`, formatée par `format` (l.30-34, `Intl.NumberFormat fr-FR`). Les corrections ne changent que le calendrier d'affichage (délais, plafonds, mémoire de la dernière valeur montrée), la couleur d'un texte et des règles CSS. Pas de second calcul de valeur dans la page. La « mémoire » de A1 ne stocke qu'une valeur déjà officielle, pour décider de ne pas rejouer.

## 6. Tests à écrire dans le lot de code (listés, non écrits)

Banc : monde minimal piloté à la main pour `nexus-reveal.js` (comme `test_reveal_v0_20261129.js`), Chromium headless pour les règles CSS, les variables réelles de Pulse et de Brief, les contrastes et les lignes. On vérifie la valeur finale **et son évolution image par image** (départ à 90 %, croissance continue, valeur officielle à la fin), jamais la seule présence du script.

**REV-A**
- **T1** : pour 1 à 24 compteurs dans une même section, l'instant où le dernier atteint sa valeur finale ≤ 450 ms après l'arrivée de la section ; 6 compteurs : ≤ 450 (480 aujourd'hui), 7 relevés : ≤ 450 (540 aujourd'hui). *Mutant* : `STAGGER_MAX` à 360 sans le plafond `COUNT − MICRO`.
- **T1b** : le test existant l.133-139 passe de 620 ms à 450 ms. *Mutant* : retour à 620.
- **T2** : 24 compteurs s'animent, 25 et 30 : aucun ne s'anime, tous à la valeur finale dès le premier rendu. *Mutant* : test de la limite compteur par compteur (code actuel).
- **T2b** : barres sans chiffre comptées dans la limite. *Mutant* : barres exclues.
- **T3** : un élément recréé sous la même clé et avec la même valeur finale démarre à 100 % (aucune image à 90 %). *Mutant* : mémoire désactivée (900 à l'instant du rendu).
- **T3b** : même clé, valeur différente : départ à l'ancienne valeur montrée, évolution vers la nouvelle, jamais 90 %. *Mutant* : départ à 90 % de la nouvelle.
- **T3c** : sans clé, comportement identique à aujourd'hui. *Mutant* : clé supposée.
- **T4** : Chromium avec mouvement réduit émulé : durée de transition et d'animation calculées à zéro sur `.nsk`, `.nsk>*`, `.nsk-body`, `.nsk::before`, `.m-in`, `.m-menu`. *Mutant* : règle `nsk-fade` rétablie.
- **T5** : préférence changée en cours d'animation : toutes les valeurs à leur final à l'image suivante, `actifs` vide, plus de `requestAnimationFrame` demandé. *Mutant* : écouteur retiré (code actuel, 973 puis suite).
- **T6** : Produits : chargement terminé à 310 ms, l'état sort de `loading` dans l'image qui suit (horloge simulée) ; un chargement terminé à 100 ms n'affiche jamais le balayage. *Mutant* : `min: 0` retiré (620 ms).
- **T6b** : Pulse, Brief, Cockpit gardent `min: 0` (balayage des appels de `charge`). *Mutant* : un `min: 0` retiré.
- **T7** : Pulse et Brief, Nuit et Jour : `--sk-base` et `--sk-hi` calculés non vides, fond du balayage non transparent en `loading`, couleur du message d'erreur non transparente. *Mutant* : bloc d'alias retiré (fond `none`, mesuré).
- **T8** : valeur finale et évolution pour chaque cas ci-dessus (échantillonnage à chaque image : première valeur ≈ 90 %, croissance monotone, dernière = valeur officielle, aucune valeur supérieure à l'officielle). *Mutant* : courbe inversée.

**Pages gelées** (selon l'option de la section 7)
- **T9** : option B : sans l'attribut d'adhésion, la séquence de valeurs d'Anomalies est identique à l'actuelle (6 compteurs : fin à 480 ms). *Mutant* : adhésion par défaut.
- **T10** : `git diff --name-only` ne liste aucune page gelée. *Mutant* : une page gelée touchée.

**REV-L**
- **L-T1** : `.axe-etat` : contraste calculé ≥ 4,5:1 sur `--panel-raised`, Nuit et Jour, avec les variables lues dans `nexus-theme.js` (pas de couleur recopiée). *Mutant* : retour à `--text-dim` (2,58).
- **L-T2** : 12 px, aucune ellipse, aucun débordement horizontal à 320, 390 et 1 280 px, hauteur de tuile ≤ 105 px à 320 px, ≤ 90 px à 390 px. *Mutant* : `white-space: nowrap`.
- **L-T3** : `.badge-urgent` et `.nav-item.urgent .nav-icon` : `animation-name: none` calculé, y compris sans mouvement réduit. *Mutant* : `pulse-urgent` rétablie.
- **L-T4** : textes « ● Urgent » et « ● Import Decenium » inchangés, contraste du badge ≥ 4,5:1. *Mutant* : couleur du badge changée.
- **L-T5** : aucune règle ne passe à `animation` sur les éléments de rappel dans les trois pages qui les affichent (balayage). *Mutant* : animation ajoutée sur `.nx-bm-pastille`.

Tests existants à adapter dans le même lot : `test_reveal_v0_20261129.js` (l.133-139, plafond 620 ms), et tout test qui fige les valeurs de `D`, de `nexus-skeleton.css` l.76-77 ou de `.axe-etat` (recherche à faire au moment du code). Ils ne sont pas modifiés par cette PR de fiche.

## 7. Fichiers partagés et pages gelées

`nexus-reveal.js`, `nexus-skeleton.js` et `nexus-skeleton.css` sont partagés avec Anomalies (gelée). Les corrections A1 à A4b changent ces fichiers. Trois options :
- **A.** corriger le code partagé pour tout le monde, Anomalies comprise. Plus simple, mais le comportement visible d'une page gelée change (durée, mouvement réduit), sans toucher à son HTML ;
- **B (recommandée).** les nouveaux comportements ne s'activent que sur les pages qui portent un attribut d'adhésion sur la racine (`<html data-reveal-socle>`), posé dans les pages non gelées. Sans l'attribut, le code et le CSS gardent exactement le comportement actuel. Anomalies n'a pas l'attribut : aucun changement. Coût : une ligne par page non gelée, et des règles CSS préfixées par `:root[data-reveal-socle]` ;
- **C.** copier les fichiers pour les pages gelées : écartée, elle demanderait de modifier leur HTML.
Le `?v=` des fichiers partagés est bumpé sur les pages non gelées seulement (précédent REV-0 : ne pas bumper les pages gelées). Le correctif A5 (Produits) et A6 option A (alias de variables dans Pulse et Brief) ne touchent aucun fichier partagé. Les corrections de REV-L sont dans `NEXUS-App-v1.html` seulement.

## 8. Plan du code futur (non écrit)

1. `nexus-reveal.js` : plafond de délai, décision de groupe au-delà de 24, mémoire par clé, écouteur de préférence, le tout derrière l'adhésion (option B).
2. `nexus-skeleton.css` : règles de mouvement réduit à zéro, derrière l'adhésion.
3. `NEXUS-App-v1.html`, `NEXUS-Brief-v1.html` : alias `--t-*` et adhésion. `NEXUS-App-v1.html` : `.axe-etat` et retrait des deux animations.
4. `NEXUS-Produits-v1.html` : `min: 0` (si non gelée).
5. Tests de la section 6. Aucune migration. Aucune page gelée modifiée.

## 9. Textes

Aucun texte nouveau, aucun texte modifié. « ● Urgent » et « ● Import Decenium » restent tels quels. Les textes d'état des tuiles ne changent pas, seuls leur couleur et leur taille changent.

## 10. Questions ouvertes (avec recommandation)

- **Q1.** Le « repart de 90 % » vu par Guardian est-il (a) un élément recréé, (b) une section lue hors écran qui chute à 90 % en entrant à l'écran ? Recommandation : traiter (a) par la mémoire de A1, et laisser (b) tel quel (c'est la règle 4 du référentiel) sauf si Guardian dit le contraire.
- **Q2.** Mouvement réduit : « aucun fondu » (référentiel règle 6) ou « fondu court » (commentaire de `nexus-mouvement.css`) ? Recommandation : aucun fondu, comme le référentiel.
- **Q3.** Le rafraîchissement local (`pouls`, MIN 320 ms) doit-il aussi passer à zéro ? Recommandation : non dans ce lot ; ce minimum évite un clignotement du voile « Mise à jour… ».
- **Q4.** Textes d'état réels de Pulse : faut-il les raccourcir à 2 lignes à 320 px ? Recommandation : non, accepter une 3e ligne à 320 px ; à contrôler quand le gérant aura les textes sous les yeux.
- **Q5.** Le badge d'urgence est à 8,5 px : le monter à 11 px dans ce lot ? Recommandation : oui si le gérant le veut, mais hors demande, donc à décider.
- **Q6.** Le point rouge clignotant des alertes FDJ dans la barre latérale (`nexus-desktop.js` l.345-352) : même règle « fixe » ? Recommandation : oui, dans un lot à part, car ce fichier est partagé avec des pages gelées (voir REV-0).
- **Q7.** Option A ou B pour les fichiers partagés ? Recommandation : B.
- **Q8.** Produits est-elle la page gelée « Contrôle produits » ? Si oui, A5 sort du lot.
- **Q9.** A6 : alias de variables dans Pulse et Brief (option A) ou valeurs de repli dans le CSS partagé (option B) ? Recommandation : alias dans les pages, comme Achats et Cockpit.

## 11. Mesures (Chromium headless, valeurs fictives)

Maquette `docs/conception/maquettes/rev-a-l-reveal-lisibilite-2026-12-29.html`, variables de Pulse recopiées (Nuit et Jour), 20 cadres.
- Contraste du texte d'état : avant 2,58 (Nuit) et 5,27 (Jour) ; après 5,34 (Nuit) et 6,73 (Jour), 12 px ou 13 px.
- Lignes et hauteurs : voir L2. Aucun débordement horizontal dans aucun cadre.
- Badge d'urgence : 4,52 (Nuit), 5,30 (Jour), 8,5 px, avant comme après (seule l'animation change).
- Squelette de Pulse et de Brief : fond transparent (`rgba(0, 0, 0, 0)`) sans alias, couleur à 15 % (Nuit) et 12 % (Jour) avec alias.
Le clignotement, comme l'animation de chargement, ne se voit pas sur une maquette fixe : le cadre « avant » est annoté, le cadre « après » est l'état final.

## 12. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (code lu et banc exécuté) : `D` et la boucle de `nexus-reveal.js` l.10 et l.41-51 ; la fin à 480 ms et 540 ms (calcul et banc) ; le test existant à 620 ms ; la limite de 24 compteur par compteur (banc : 24 animés sur 25 et 30) ; le rejeu d'un élément recréé et l'absence de rejeu du même élément (banc) ; l'absence d'écouteur sur la préférence de mouvement (banc : la valeur continue après le changement) ; les règles de mouvement réduit de `nexus-skeleton.css` et `nexus-mouvement.css` ; `min: 0` sur Pulse, Brief et Cockpit et son absence sur Produits ; l'absence de `--t-*` dans Pulse et Brief et le squelette invisible (Chromium, variables réelles) ; les contrastes 2,58 et 5,34 ; l'animation `pulse-urgent` et l'absence de règle de mouvement réduit pour elle.
- **DÉCLARÉ, non vérifié** : le comportement sur les pages réelles (aucune ne s'ouvre sans session ; le banc reproduit le code et les variables, pas la page) ; l'origine exacte du « repart de 90 % » vu par Guardian (Q1) ; que `nexus-skeleton.css` n'est pas surchargé par une autre règle sur Pulse ou Brief (recherche des `--sk-` faite : aucune surcharge trouvée, mais je n'ai pas relevé le rendu de la page réelle) ; la longueur des textes d'état réels de Pulse ; l'identité de « Contrôle produits » ; l'effet du plafond de délai sur la lecture (six compteurs qui partent presque ensemble) : à juger par le gérant sur la maquette de Reveal, pas par moi.
- Aucune donnée réelle, aucun nom de station ni d'employé dans cette fiche ni dans la maquette.
