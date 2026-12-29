# REV-B : pilote Reveal sur Carburants Performance, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 budget du premier écran, section 7 fiche courte, section 11 Reveal et mouvement, 12.3 quatre états de donnée, 12.4 un calcul une voix, 12.10 un mutant par épreuve de garde).
Lot : REV-B du second audit « graphisme et Reveal » (commentaire 8169921578 de Guardian, transmis par le gérant le 28/12 à 21 h 02). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, aucun outil Supabase, aucune lecture de donnée. Aucun calcul, droit ni donnée ne change. Le code viendra après la revue de Guardian, sur « go code » du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Toutes les lignes citées sont relues sur `origin/production` au `ea09360a`. Page concernée : `NEXUS-Carburants-Pilotage-v1.html` (titre de la page : « Carburants Performance »). Elle n'est pas gelée. Valeurs de la maquette fictives (« Station A (fictive) »). Le tiret long n'apparaît dans cette fiche que comme valeur d'affichage citée de l'écran (le « — » d'une cuve sans mesure), jamais en prose.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, qui lisent le niveau des cuves de carburant.
2. **Besoin principal** : voir d'un coup d'œil le niveau mesuré de chaque cuve, comparé au niveau théorique, sans mouvement qui détourne des écarts et des alertes.
3. **Trois choses à comprendre en premier** : le pourcentage et la barre de chaque cuve ; le repère théorique ; l'absence de mesure, dite par « — ».
4. **Actions** : aucune nouvelle. La carte reste cliquable vers le relevé de contrôle, comme aujourd'hui.
5. **Canevas** : le bloc « niveau » des trois cartes carburant existantes (`.carb-bloc-niveau`). Rien d'ajouté.
6. **Composants réutilisés** : `nexus-reveal.js` (Count, Motion), `nexus-mouvement.css` (`.m-bar-x`, `.m-count`). Le composant de squelette n'est pas utilisé (la page n'a pas de `nsk-sec`).
7. **Réservé aux détails** : rien de nouveau.
8. **Premier écran** : aucun élément ajouté, aucune hauteur modifiée.
9. **États** : mesuré, estimé non concerné, non disponible (cuve sans mesure), chargement non concerné (la page rend ses cartes après lecture), erreur non concernée.
10. **Exceptions à la charte** : aucune.
11. **Maquette** : `docs/conception/maquettes/rev-b-carburants-performance-2026-12-29.html` (Nuit et Jour, 390 et 1 280 px ; avant, après, image de départ à 90 %, cuve sans mesure).

## 2. Constats, un à un (confirmé ou infirmé par le code)

### B1. Pourcentage et jauge en une seule animation de 90 % à 100 % en 450 ms au plus : l'état actuel est différent, c'est un écart

- **La page n'est pas raccordée à Reveal** : ni `nexus-reveal.js`, ni `nexus-mouvement.css`, ni `nexus-skeleton.*` ne sont chargés (recherche dans le fichier : aucune occurrence). Les huit écrans raccordés sont ceux de REV-A (PR 764) ; Carburants Performance en est absent.
- **Le pourcentage ne bouge pas** : `<div class="carb-pct2">` pose directement le chiffre final (`NEXUS-Carburants-Pilotage-v1.html` l.1916), sans compteur.
- **La barre bouge seule, depuis zéro, en 1 s** : `.carb-bar-remplissage` est créée à `width:0%` (l.1920) et `requestAnimationFrame` lui donne ensuite sa vraie largeur (l.2017-2019) ; la règle CSS est `transition: width 1s cubic-bezier(.22,1,.36,1)` (l.603). C'est donc deux voix : le chiffre est immédiat, la barre monte de 0 à 100 % de sa valeur en 1 s.
- **Le mouvement se rejoue à chaque rendu** : `renderSituation` réécrit toutes les cartes (`zone.innerHTML`, l.1802 et suivantes) et il est appelé à trois endroits (l.2400 après l'arrivée de la commande, l.4909 après un changement d'ancre, l.5530 au chargement), donc la barre repart de zéro à chaque appel, sans que la valeur ait changé.
- **Mouvement réduit** : aucune règle ne coupe la transition de la barre (les deux blocs `prefers-reduced-motion` de la page, l.776 et l.791, ne visent que `.carb-ventes-moyenne::after` et `.carb-carte2`).
- **Aucun test existant** ne vise la barre ou la jauge (recherche des classes `carb-bar-remplissage` et `carb-jauge-remplissage` dans les tests : aucun résultat). L'ancienne jauge verticale (`.carb-jauge`, l.219-225) n'est plus générée par `renderSituation` : du CSS mort que le lot de code peut retirer ou laisser (Q6).
- **Correction proposée** : le pourcentage devient un compteur Reveal et la barre un `data-bar="x"` du même indicateur (`[data-ind]` contient le `[data-count]` et sa barre, `nexus-reveal.js` l.139-151). Les deux lisent la même valeur à la même image, de 90 % à 100 %, 450 ms au plus. La largeur de la barre est posée directement à sa valeur finale (plus de `width:0%`, plus de `requestAnimationFrame`, plus de transition de 1 s) et Reveal l'échelonne par `scaleX` de 0,9 à 1 (`.m-bar-x`, `transform-origin:left`, `nexus-mouvement.css` l.87). Un seul calcul : la valeur reste `Math.round(pctStock * 100)` calculée par `NexusCarburantMoteur.pourcentageRemplissage` (`nexus-carburant-moteur.js` l.366-369), jamais recalculée par le mouvement.
- **Durée** : trois cuves au plus (GO, SP95, GNR). Avec les délais actuels (60 ms par compteur, `nexus-reveal.js` l.154) et la durée raccourcie par la fin visée (l.103-104), le banc de REV-A mesure 272 ms pour 3 compteurs. Le plafond de 450 ms est donc tenu sans attendre les corrections de REV-A (les écarts de 480 et 540 ms concernent 6 compteurs et plus).

### B2. Le repère théorique reste fixe : confirmé, à protéger

- `.carb-bar-marqueur` (l.604, créé l.1921) est un frère de `.carb-bar-remplissage` dans `.carb-bar-piste`, positionné par `left:%`. Il n'a aucune transition. La mise à l'échelle de Reveal ne s'applique qu'à la barre de remplissage, donc le repère ne bouge pas, à condition qu'il reste un frère et non un enfant de l'élément mis à l'échelle.
- Test T4.

### B3. Écarts, alertes, autonomie et commandes ne bougent jamais : confirmé aujourd'hui, à protéger

- Aucun compteur, aucune animation sur ces blocs : l'écart (`.carb-stat-row .val`, l.1927), l'autonomie (`formaterAutonomieOperationnelle`, l.1933), le statut et les badges sont du texte posé tel quel. La seule transition voisine est un survol (`.carb-carte2:hover{transform:translateY(-2px)}`, l.789, en pointeur seulement, coupé en mouvement réduit l.791-794) et un reflet de survol sur la ligne de moyenne (l.773-774). Il n'y a aucun `@keyframes` dans la page.
- Risque du lot : le balayage de Reveal (`Motion.section`) anime tout `[data-count]` et `[data-bar]` de la section qu'on lui confie. Il faut donc ne lui confier que le bloc « niveau » de chaque carte, ou marquer explicitement les seuls éléments concernés, et ne poser `data-count` nulle part ailleurs. Test T5.

### B4. Une cuve sans mesure affiche « — », jamais une barre à zéro : écart partiel

- Le pourcentage affiche déjà « — » quand la mesure manque (`pctStock != null ? … : '—'`, l.1916) et les litres aussi (`fmtL`, l.1306 : `v == null ? '—'`). Mais la barre est toujours créée, avec `data-pct="0"` quand la mesure manque (l.1920) : une piste vide sans remplissage, que rien ne distingue d'une cuve réellement vide à 0 %. C'est la barre à zéro que Guardian veut éviter.
- Le moteur renvoie `null` quand le stock ou la capacité manque (`pourcentageRemplissage`, l.367). Une cuve vraiment vide donne `0` : « 0 % » avec une barre vide, à garder.
- **Correction proposée** : sans mesure, pas de remplissage et pas de compteur (aucun `data-count`, aucun mouvement) ; la piste prend un motif neutre à rayures fines (maquette, cadres « Cuve sans mesure ») et le « — » reste le seul chiffre. Le repère théorique reste affiché s'il est calculable : Q3. Texte pour lecteur d'écran : « Niveau non mesuré » en `aria-label` de la zone de chiffre (seul texte nouveau, Q4).

### B5. Chiffres métier en Plex Sans à chiffres tabulaires, comme le Cockpit : confirmé, écart de police

- Règle du Cockpit (R2) : « Le monospace reste réservé au technique ; les chiffres passent en Plex Sans à chiffres tabulaires, graisse 600 » (`NEXUS-Cockpit-v2.html` l.607-612 : `font-family:var(--sans); font-variant-numeric:tabular-nums;`, `font-weight:600`).
- Sur Carburants Performance, les chiffres métier sont en `IBM Plex Mono` : le pourcentage (`.carb-pct2`, l.601 et l.752, déjà `tabular-nums` mais en mono, 700), les litres (`.carb-litres`, l.672 et suivantes, mono), les lignes de statistiques et de ventes (`.carb-stat-row .val`, `.carb-ventes-ligne .val`, l.608, l.675 et l.759-760 : mono, 700 ou 400). Seule l'autonomie est déjà en Plex Sans (l.762-764).
- **Correction proposée** : sur ces quatre sélecteurs, `font-family: var(--sans); font-variant-numeric: tabular-nums; font-weight: 600`. Le monospace reste sur les étiquettes techniques (badges, titres de bloc en capitales, identifiants). Aucune taille ne change, donc aucune hauteur.
- Test T6.

### B6. Le rouge du GNR identifie le carburant, il n'est pas une alerte : confirmé dans le code, mais visuellement ambigu

- **Le code ne le traite pas comme une alerte** : la couleur du GNR est une constante d'identité (`COULEUR_JAUGE_CARBURANT = { go:'#F5D033', sp95:'#34D399', gnr:'#F0575A' }`, l.1180, avec son commentaire l.1172-1179 : « la couleur de la jauge identifie le carburant, le badge garde la couleur de statut »). Elle n'est lue qu'en un endroit (`couleurCarb`, l.1869) et alimente `--carb-couleur` : liseré supérieur de la carte (l.740), pastille ronde (l.725), remplissage de la barre (l.1920). Aucun test de couleur ni aucune branche ne la compare à un statut. Les alertes passent par `classeStatutCarte` (`statut-corriger`, halo rouge `--red`, l.741) et par `var(--red)` pour un écart négatif (l.1927).
- **Mais le rouge d'identité et le rouge d'alerte sont la même valeur en Nuit** : `#F0575A` est aussi `--red` (`nexus-theme.js` l.36). Le liseré rouge d'une carte GNR sous contrôle ressemble au halo d'une carte « À corriger ». C'est le même cas pour SP95 (`#34D399` est `--green`, « Sous contrôle »). En Jour, le rouge d'alerte est `#B91C1C` (thème, l.47) alors que l'identité reste `#F0575A` : les deux se distinguent.
- **Contraste en Jour (mesuré, voir section 5)** : le remplissage GO (`#F5D033`) fait 1,34:1 contre la piste, SP95 (`#34D399`) 1,71:1, GNR (`#F0575A`) 3,00:1. Sous 3:1 pour GO et SP95, la barre est presque invisible en thème Jour (le seuil de 3:1 pour un élément graphique non textuel).
- **Corrections proposées** : (a) en Jour, des teintes d'identité plus foncées, valeurs candidates mesurées : GO `#A67C00` (3,39:1), SP95 `#0E9F6E` (3,01:1), GNR `#E0414B` (3,71:1, distinct du `#B91C1C` d'alerte) ; (b) en Nuit, ne rien changer à la couleur (l'ambiguïté vient de l'alerte, pas de l'identité) mais ne jamais mettre un halo ou une bordure rouge sur l'identité : le liseré de 3 px et la pastille suffisent ; (c) aucune alerte ne repose sur la couleur seule : le mot du statut et le halo restent. Les teintes sont des candidates, à arbitrer par le gérant (couleurs voulues par lui, 14/08/2026) : Q2.
- Test T7.

## 3. Dépendance au socle REV-A (PR 764)

- **Faut-il attendre ?** Pour la fiche : non. Pour le code : oui, il vaut mieux attendre le code de REV-A, pour trois raisons mesurées dans la fiche REV-A :
  1. A1 (mémoire des valeurs montrées) : `renderSituation` est appelé trois fois et recrée les cartes ; sans la mémoire, chaque rendu rejoue le mouvement depuis 90 %, alors que la valeur n'a pas changé. C'est le défaut que REV-B ne doit pas reproduire.
  2. A4 et A4b : mouvement réduit sans fondu résiduel et préférence changée en cours de route. Avec le CSS actuel, le pilote hériterait de ces deux défauts.
  3. L'option B de REV-A (adhésion par attribut `data-reveal-socle`) : la page doit porter l'attribut pour bénéficier des corrections.
- **Ce qui n'en dépend pas** : le plafond de 450 ms (trois cuves au plus, 272 ms au banc), la police, la cuve sans mesure et les couleurs. Ces trois derniers points peuvent être codés avant REV-A, dans la page seule.
- Aucun fichier partagé n'est modifié par REV-B : la page charge `nexus-reveal.js` et `nexus-mouvement.css` comme les huit autres. Les pages gelées ne sont pas concernées (Anomalies garde son comportement, REV-A option B).

## 4. Textes exacts

- Pourcentage : « 62 % » (aujourd'hui : chiffre puis signe, inchangé). Sans mesure : « — ».
- Seul texte nouveau, pour lecteurs d'écran : « Niveau non mesuré » (`aria-label`), proposé en Q4.
- Aucun autre texte ne change : litres, écarts, statuts, autonomie, légendes, restent tels quels.

## 5. Mesures (Chromium headless, valeurs fictives)

Maquette `docs/conception/maquettes/rev-b-carburants-performance-2026-12-29.html`, variables de la page recopiées (`--panel`, `--panel-raised`, `--hairline`, `--text`, `--cyan`), 16 cadres. Les polices IBM Plex ne sont pas chargées dans la maquette (elles viennent de Google Fonts dans la page) : la mesure porte sur la déclaration (`font-family`), pas sur le tracé des chiffres.
- Contraste du pourcentage sur le fond de la carte : 15,3:1 (Nuit), 17,85:1 (Jour), avant et après.
- Contraste du remplissage contre la piste, Nuit : GO 10,66, SP95 8,34, GNR 4,75 (inchangés). Jour avant : GO 1,34, SP95 1,71, GNR 3,00. Jour après (candidates) : GO 3,39, SP95 3,01, GNR 3,71.
- Aucun débordement horizontal dans les 16 cadres, à 390 comme à 1 280 px.
- L'animation (90 % vers 100 % en 450 ms) ne se voit pas sur une maquette fixe : le cadre « image de départ » montre le pourcentage à 90 % de sa valeur (62 devient 56) et la barre à l'échelle 0,9.

## 6. Tests à écrire dans le lot de code (listés, non écrits)

Banc : Chromium headless pour les règles CSS, les polices et les contrastes, et le monde minimal de `nexus-reveal.js` pour les valeurs image par image. On vérifie la valeur finale **et son évolution**, jamais la seule présence du script.
- **T1** : pour chaque cuve, la valeur du compteur part de 90 % de sa valeur officielle et atteint la valeur officielle ; la longueur de la barre part de 0,9 et atteint 1, à la même image, 450 ms au plus après l'arrivée. *Mutant* : barre sans le compteur (code actuel, 1 s depuis 0).
- **T1b** : la durée totale ≤ 450 ms avec 1, 2 et 3 cuves. *Mutant* : durée du jeton remise à 1 000 ms.
- **T2** : un second `renderSituation` avec les mêmes valeurs ne rejoue pas le mouvement (aucune image à 90 %). Dépend de A1. *Mutant* : mémoire désactivée.
- **T2b** : même clé, valeur changée : le mouvement part de l'ancienne valeur. *Mutant* : départ à 90 % de la nouvelle.
- **T3** : mouvement réduit : valeurs finales tout de suite, aucune transition de largeur ni de transformation calculée. *Mutant* : `transition:width 1s` remise.
- **T3b** : préférence changée pendant l'animation : valeurs finales à l'image suivante. Dépend de A4b.
- **T4** : le repère théorique n'a ni transition ni transformation, et reste un frère de la barre de remplissage ; sa position `left` est identique avant et après l'animation. *Mutant* : repère placé dans l'élément mis à l'échelle.
- **T5** : seul le bloc « niveau » porte `data-count` et `data-bar` : aucun `data-count` dans les blocs écart, autonomie, ventes, commandes ; les valeurs de ces blocs sont identiques image par image. *Mutant* : `data-count` ajouté sur l'écart.
- **T5b** : aucun `@keyframes` ni animation ajoutés à la page (compte avant et après). *Mutant* : animation ajoutée sur un statut.
- **T6** : le pourcentage, les litres, les valeurs de statistiques et de ventes calculent `font-family` Plex Sans, `font-variant-numeric` tabulaire, graisse 600 ; les titres de bloc en capitales restent en mono. *Mutant* : `.carb-pct2` remis en mono.
- **T6b** : aucune hauteur de carte ne change (mesure à 390 et 1 280 px, écart ≤ 1 px). *Mutant* : taille de police changée.
- **T7** : couleurs d'identité : GNR n'est lue par aucune règle d'alerte (aucun sélecteur `statut-*` ne reprend `--carb-couleur`) ; en Jour, le contraste de chaque remplissage contre la piste ≥ 3:1. *Mutant* : teinte Jour GO remise à `#F5D033` (1,34).
- **T7b** : en Nuit, le liseré d'identité n'est pas utilisé comme halo de statut. *Mutant* : halo rouge sur une carte GNR sous contrôle.
- **T8** : cuve sans mesure : « — », aucun élément `.carb-bar-remplissage` ni `data-count` dans la carte, piste neutre. *Mutant* : barre à largeur 0 recréée.
- **T8b** : cuve vide mesurée à 0 : « 0 % » et barre vide, le compteur ne s'anime pas (de = a). *Mutant* : 0 traité comme absence.
- **T9** : lecteur d'écran : la valeur officielle (`m-sr`) est dans le DOM dès le premier rendu, avant toute animation. *Mutant* : valeur posée à la fin de l'animation.
- **T10** : aucune page gelée modifiée (`git diff --name-only`). *Mutant* : une page gelée touchée.
Aucun test existant ne vise la barre : tous ces tests sont nouveaux.

## 7. Plan du code futur (non écrit)

1. `NEXUS-Carburants-Pilotage-v1.html` : charger `nexus-mouvement.css`, `nexus-reveal.js` et `nexus-skeleton.js` (si utile à l'événement), poser l'attribut d'adhésion de REV-A, baliser le bloc « niveau » (`data-ind`, `data-count`, `data-bar="x"`), retirer `width:0%` et le `requestAnimationFrame` (l.2017-2019), appeler `NexusReveal.Motion.section` sur le bloc après chaque rendu avec une clé stable par carburant.
2. CSS de la page : police des chiffres métier, motif de piste sans mesure, teintes d'identité Jour, retrait de la transition de 1 s et de l'ancienne jauge verticale.
3. Tests de la section 6. Aucune migration. `?v=` bumpés sur la page seulement.

## 8. Questions ouvertes (avec recommandation)

- **Q1.** REV-B attend-il le code de REV-A ? Recommandation : oui pour T2, T3b et l'attribut d'adhésion ; la police, la cuve sans mesure et les couleurs peuvent partir avant.
- **Q2.** Teintes d'identité en Jour (GO `#A67C00`, SP95 `#0E9F6E`, GNR `#E0414B`) : retenues ? Recommandation : oui, c'est la seule façon d'atteindre 3:1 en Jour sans changer le rôle de chaque couleur. Le gérant a voulu « GO jaune, SP vert, GNR rouge » : la famille de teinte est conservée.
- **Q3.** Cuve sans mesure : garder le repère théorique ? Recommandation : oui s'il est calculable (il ne dit rien sur la mesure), sinon rien.
- **Q4.** Texte « Niveau non mesuré » pour lecteurs d'écran : accepté ? Recommandation : oui, un seul texte nouveau, invisible.
- **Q5.** Le rouge d'identité du GNR en Nuit est la même valeur que l'alerte. Le changer ? Recommandation : non, la couleur appartient au gérant ; on retire plutôt tout halo d'identité (liseré et pastille suffisent).
- **Q6.** Retirer le CSS de l'ancienne jauge verticale (`.carb-jauge*`, l.219-225) ? Recommandation : oui dans le même lot, après vérification qu'aucune page ne la génère (recherche faite sur cette page seulement).
- **Q7.** Le mouvement doit-il aussi s'appliquer aux autres blocs de niveau de la page (« Stock et autonomie ») ? Recommandation : non, pilote limité à la situation du jour.

## 9. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (code lu) : la page n'est pas raccordée à Reveal ; chiffre immédiat et barre en 1 s depuis 0 ; trois appels de `renderSituation` ; absence de règle de mouvement réduit pour la barre ; barre créée sans mesure ; repère sans transition ; polices mono des chiffres et règle du Cockpit ; couleurs d'identité et leur unique lecture ; mêmes valeurs `#F0575A` et `#34D399` que `--red` et `--green` ; absence de test sur la barre ; contrastes (mesurés sur la maquette avec les variables de la page).
- **DÉCLARÉ, non vérifié** : le rendu réel de la page (aucune session, pas de lecture de données) ; que `renderSituation` ne soit pas aussi appelé par un autre chemin que les trois trouvés (recherche sur ce fichier seulement) ; les polices réellement tracées (non chargées dans la maquette) ; la perception du mouvement à 450 ms (à juger sur Reveal-Galerie ou sur la page, par le gérant, pas par moi) ; que le gérant retienne les teintes Jour candidates.
- Aucune donnée réelle, aucun nom de station ni d'employé dans cette fiche ni dans la maquette.
