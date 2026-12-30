# REV-B animation du niveau des cuves : fiche de conception (reprise de l'arbitrage du gérant)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 fiche courte, section 11 Reveal et mouvement, 12.4 un calcul une voix, 12.10 un mutant par épreuve de garde).
Lot : volet « animation » de REV-B, arbitré par le gérant dans le commentaire 8183782358 de Guardian : « l'animation attend REV-A, le test T1 est à réécrire ». Cette PR ne contient que cette fiche. Aucun code applicatif, aucune migration, aucun outil Supabase, aucune lecture de donnée, aucun calcul modifié. La fiche REV-B d'origine (#765) n'est pas touchée.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Toutes les lignes citées sont relues sur `origin/production` au `72a6bdcc` (REV-A, REV-L, DIR-1 et le graphisme de REV-B y sont fusionnés). Valeurs des exemples fictives (« Station A (fictive) »). Aucune page gelée n'est concernée (Inventaire Manager, Anomalies du catalogue, Contrôle produits, Dates courtes et Relevé restent hors lot).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, sur le Pilotage des carburants, zone « Situation aujourd'hui ».
2. **Besoin principal** : à l'ouverture, lire le niveau réel de chaque cuve sans attendre ; après un nouveau relevé, voir d'où l'on vient et où l'on arrive.
3. **Trois choses à comprendre en premier** : le niveau affiché est toujours le niveau réel ; il ne bouge que si le relevé change ; le pourcentage, les litres et la jauge bougent ensemble.
4. **Actions** : aucune action nouvelle.
5. **Canevas, composants, premier écran** : aucun écran, aucun composant, aucun élément ajouté. Le bloc « niveau » (`htmlNiveauCuve`, l.1809) garde son balisage visible.
6. **États** : ouverture, nouveau relevé avec valeur changée, nouveau relevé identique, cuve vide (0 %), cuve sans mesure (« Non mesuré »), mouvement réduit, onglet masqué.
7. **Exceptions à la charte** : aucune.
8. **Maquette** : aucune. Un mouvement ne se voit pas sur une maquette fixe ; la maquette du graphisme (`rev-b-carburants-performance-2026-12-29.html`) reste celle de l'état au repos, qui ne change pas.

## 2. Les règles du gérant, reprises telles quelles

| Cas | Règle |
|---|---|
| Ouverture de la page | Pourcentage, litres et jauge sont à leur valeur réelle dès la première image. Plus de départ à 90 %, plus de jauge qui part de zéro. |
| Nouveau relevé, valeur changée | Pourcentage, litres et jauge passent ensemble de l'ancienne valeur à la nouvelle, en 450 ms au plus. |
| Nouveau relevé, valeur identique | Aucun mouvement. |
| Trois éléments qui ne peuvent pas rester cohérents à chaque image | Le résultat est affiché directement (section 5). |
| Mouvement réduit | Aucun mouvement, valeur finale à l'image suivante. |

## 3. État actuel (relu sur `production`)

- La jauge est créée à `width:0%` (`htmlNiveauCuve`, l.1819), puis `requestAnimationFrame` lui donne sa largeur (l.2037) ; la règle CSS `.carb-bar-remplissage{transition:width 1s cubic-bezier(.22,1,.36,1)}` (l.600) fait le reste. Elle bouge donc seule, depuis zéro, en 1 s, à chaque rendu. Le pourcentage et les litres sont posés d'emblée : trois éléments, deux voix. C'est l'écart que cette fiche corrige.
- `nexus-reveal.js`, `nexus-mouvement.css` et `nexus-skeleton.js` ne sont pas chargés par cette page (seul `nexus-theme.js` l'est). Aucun compteur Reveal n'existe sur le bloc. Le « départ à 90 % » de la fiche d'origine vient de Reveal (`DEPART: 0.9`, `Count.reveler`), qui n'est pas en jeu ici : la page n'a donc rien à retirer côté Reveal, seulement à ne pas l'y brancher tel quel.
- `renderSituation(ctx)` (l.1831) remplace tout `#situationZone` à chaque appel et en a trois : l.2419 (quand `COMMANDE_CTX` arrive, mêmes données, « re-rendu idempotent » selon le commentaire de la page), l.4928 (après la certification d'un point zéro, les données peuvent avoir changé), l.5549 (premier chargement). Les cartes sont donc recréées trois fois.
- Chemins par lesquels le niveau peut changer pendant que la page est ouverte : `chargerControleEtAutonomie()` est rappelé une seule fois après l'ouverture, à la certification d'un point zéro (l.4927). La page n'a ni minuterie, ni abonnement temps réel, ni retour de visibilité. « Après un nouveau relevé » veut donc dire, dans la page telle qu'elle est : après ce rechargement. Un relevé saisi dans le Relevé du jour se voit à la prochaine ouverture du Pilotage, donc sans mouvement, par la règle d'ouverture.

## 4. Conception proposée

### 4.1 Une mémoire des niveaux montrés, dans la page

`NIVEAUX_MONTRES` : objet en mémoire de la page, clé = clé du carburant (la même que `CLES_CARBURANT`), valeur = `{ litres, pctStock, capacite }` du dernier niveau écrit. Il n'est jamais persisté (ni stockage local, ni base) et disparaît avec la page : l'ouverture suivante repart d'une mémoire vide, donc sans mouvement.

Fin de chaque `renderSituation`, pour chaque carte :
- clé absente (premier rendu) : on mémorise, aucun mouvement, la carte est déjà au niveau réel ;
- même valeur que la mémoire : aucun mouvement (c'est le cas des appels l.2419 et, si rien n'a changé, l.4928) ;
- valeur différente : mouvement de l'ancien niveau vers le nouveau (4.3), puis la mémoire reçoit le nouveau.

### 4.2 Ce que la mémoire de Reveal (#768) apporte, et ce qu'elle n'apporte pas

REV-A a posé une mémoire par clé dans `nexus-reveal.js` : `memoire[cle:i]`, remplie à partir de `data-reveal-cle` (l.145 et l.170-171), qui évite qu'un élément recréé sous la même clé reparte de 90 %. Le principe est le bon pour ce cas (trois rendus qui recréent les cartes). Mais elle ne sert pas directement ici, pour trois raisons relues dans le fichier :
- elle est locale à la fermeture de Reveal et n'est exposée par aucune fonction ; elle n'est alimentée que par `jouer(section)`, c'est-à-dire par la révélation d'une section annoncée par `nsk-ready`, que cette page ne reçoit pas ;
- sa branche « clé inconnue » appelle `Count.reveler`, donc le départ à 90 %, exactement ce que le gérant refuse à l'ouverture ;
- elle ne mémorise que des compteurs rattachés à des barres `data-bar`, avec un seul chiffre par indicateur : les litres et le pourcentage seraient deux compteurs séparés.

Proposition : reprendre le principe (mémoire par clé, dans la page, sans persistance), dans la page, et ne pas modifier `nexus-reveal.js` (il sert huit écrans ; l'élargir ferait sortir ce lot de son périmètre). Question Q1.

### 4.3 Un seul mouvement, une seule horloge

Une fonction de la page, `animerNiveau(carte, avant, apres)`, d'environ trente lignes, avec une seule boucle `requestAnimationFrame` pour toutes les cartes qui changent :
- une seule progression `e` par image (courbe `1 - (1 - t)^3`, la même que Reveal), durée = jeton `--m-d-count` s'il est présent, 450 ms sinon, jamais plus ;
- à chaque image, `pctStock(e)` est l'interpolation des fractions non arrondies, le pourcentage affiché est `Math.round(100 * pctStock(e))`, les litres sont `fmtL(avant.litres + (apres.litres - avant.litres) * e)`, la jauge est écrite à `width:` ce même pourcentage entier. Les trois sont donc lus sur la même valeur à la même image, par construction ;
- à la dernière image, les trois reçoivent exactement les valeurs que le rendu donne aujourd'hui (`Math.round(pctStock * 100)`, `fmtL(stockAffiche)`), donc l'état au repos ne change pas d'un chiffre ;
- au rendu, la carte est écrite aux valeurs de l'ANCIEN niveau puis la boucle démarre dans la même tâche, avant toute image peinte : on ne voit jamais le nouveau niveau avant le mouvement.

Ce qui remplace le mouvement actuel de la jauge :
- `width:0%` du balisage disparaît : la jauge naît à sa largeur réelle (`width:${pct}%`) ;
- le bloc `requestAnimationFrame` de la l.2037 disparaît ;
- la règle `transition:width 1s …` de la l.600 disparaît. Si elle restait, chaque écriture par image serait relissée sur 1 s : une seconde voix, la jauge en retard sur les chiffres. C'est le premier mutant du test T3.

Largeur ou échelle ? Une jauge de 6 px de haut écrite en `width` à chaque image coûte une mise en page minuscule ; `transform: scaleX` serait plus doux pour le moteur de rendu mais déformerait les coins arrondis (4 px) pendant le mouvement et obligerait à restructurer la jauge. Recommandation : `width`, une seule piste, une seule propriété. Question Q2.

L'apparition douce de la carte à l'ouverture, que le gérant autorise, n'est pas dans ce lot (Q3) : voir la section 7.

### 4.4 Ce qui ne bouge JAMAIS

Écart de stock (`.carb-stat-row .val`), alertes et badges, autonomie, diagnostic de couverture, bloc commande, repère théorique (`.carb-bar-marqueur`, frère de la jauge, jamais enfant de l'élément qui bouge), couleurs, libellés. Ils sont écrits dans le rendu, avant le mouvement, et ne sont pas relus par la boucle. Le repère théorique reste à son `left` (pourcentage théorique arrondi) pendant tout le mouvement, même si le niveau mesuré passe devant.

## 5. Quand on affiche directement le résultat

La boucle ne démarre pas, et la carte est écrite à la valeur finale, si l'une des conditions suivantes est vraie :
1. l'ancien ou le nouveau niveau est absent (`pctStock` ou litres nuls : « Non mesuré ») : on ne fait jamais compter à partir de rien ni vers rien ; une cuve à 0 % reste un niveau valide (0 L), qui anime comme un autre (une cuve qui passe de 40 % à 0 % descend) ;
2. la capacité de la cuve a changé entre les deux rendus : pourcentage et litres ne partagent plus le même dénominateur, ils ne peuvent pas rester cohérents ;
3. l'écart de cohérence calculé au lancement dépasse un point de pourcentage entre `100 * litres / capacité` et le pourcentage affiché, sur l'ancien ou le nouveau niveau (donnée incohérente) ;
4. le mouvement réduit est demandé, ou l'onglet est masqué (`document.hidden`) ;
5. plus de 24 cartes à animer (jamais atteint : trois carburants, mais la limite de Reveal est reprise par prudence).

En mouvement réduit demandé PENDANT un mouvement, toutes les valeurs passent à leur valeur finale à l'image suivante (même règle que REV-A, point A4b).

## 6. Tests à écrire dans le lot de code (listés, non écrits)

Un test navigateur en Chromium (se saute sans Playwright), avec l'horloge pilotée par `page.clock` (Playwright 1.48 la fournit) pour ne dépendre ni de l'horloge d'exécution ni du délai de la suite, et un test de source. Valeurs fictives. Chaque épreuve a un mutant.

**T1 (réécrit, remplace l'ancien T1 qui imposait le départ à 90 %).** Texte exact : « À l'ouverture, pour chaque cuve, le pourcentage, les litres et la largeur de la jauge sont égaux à leur valeur réelle à la première image, à chaque image échantillonnée jusqu'à 600 ms, et à la fin ; aucune transition CSS ni animation n'est active sur la jauge. » Entrées : trois cuves fictives à 62 %, 40 % et 0 % ; échantillons à 0, 1 image, 100, 300, 450, 600 ms. Mutants : (a) départ à 90 % du pourcentage ; (b) jauge à `width:0%` puis largeur posée à l'image suivante ; (c) règle `transition:width 1s` rétablie.
**T1b.** Une apparition douce de la carte, si elle est ajoutée un jour (Q3), ne fait pas varier le niveau : mêmes échantillons, même résultat. Mutant : compteur de fondu qui part de 90 %. Épreuve écrite seulement si Q3 est tranchée « oui ».
**T2.** Les trois appels de `renderSituation` avec les mêmes données : à chaque image échantillonnée, les trois valeurs sont constantes ; aucune boucle active. Mutant : mémoire jamais alimentée, chaque rendu rejoue un mouvement depuis l'ancien niveau d'avant (ici, un départ à 90 %).
**T3.** Nouveau relevé 62 % vers 48 % : à l'image 0 la carte affiche 62 %, les litres de l'ancien niveau et la jauge à 62 ; la dernière image modifiée tombe à 450 ms au plus ; la dernière valeur est 48 %, les litres et la jauge du nouveau niveau. Mutants : (a) transition CSS de la jauge conservée (jauge en retard) ; (b) durée remise à 1 000 ms ; (c) pourcentage animé sans les litres ; (d) jauge animée sans le pourcentage ; (e) valeur finale arrondie autrement (pourcentage 47).
**T3b.** Cohérence à chaque image : sur 30 échantillons, `|pourcentage - 100 * litres / capacité| <= 1` et `largeur de la jauge == pourcentage affiché`. Mutant : litres interpolés avec une progression différente (courbe linéaire contre cubique).
**T3c.** Évolution image par image : la suite des pourcentages est monotone (décroissante de 62 à 48, croissante dans le cas inverse), sans dépassement ni retour. Mutant : courbe avec rebond.
**T4.** Cas directs (section 5) : un niveau absent avant ou après, une capacité changée, un mouvement réduit demandé, un onglet masqué : aucune image intermédiaire, valeur finale à l'image suivante. Un mutant par condition (la condition retirée).
**T4b.** Mouvement réduit demandé pendant le mouvement : valeurs finales à l'image suivante. Mutant : préférence ignorée.
**T5.** Cuve vide (0 %, 0 L) et cuve sans mesure : la première affiche « 0 % » et « 0 L » à l'ouverture et la seconde « Non mesuré » ; 40 % vers 0 % anime ; « Non mesuré » vers 40 % s'affiche directement. Mutant : mesure absente traitée comme zéro (le compteur part de 0).
**T6.** Ne bougent jamais : le texte de l'écart, des alertes, de l'autonomie, du diagnostic, du bloc commande et la position `left` du repère théorique sont identiques à l'image 0, à mi-mouvement et à la fin. Mutant : repère placé dans l'élément qui bouge.
**T7.** Aucune mise en page déplacée : la boîte de la carte (largeur, hauteur) est la même à chaque image. Mutant : litres sans chiffres de largeur fixe (police non tabulaire).
**T8.** Lecteur d'écran : la valeur réelle est dans le DOM dès la première image (`m-sr` ou équivalent), l'élément animé est `aria-hidden`. Mutant : valeur réelle écrite à la fin du mouvement.
**T9.** Aucun `@keyframes` ni `animation:` ajouté à la page (compte avant et après). Mutant : animation ajoutée sur un statut.
**T10.** `git diff --name-only` ne contient aucune page gelée, aucun fichier du moteur (`nexus-carburant-*-moteur.js`, `-donnees-core.js`), ni `nexus-reveal.js`, ni migration. Mutant : une page gelée touchée.
**T11.** Garde de source : plus de `width:0%` dans `htmlNiveauCuve`, plus de `transition:width` sur `.carb-bar-remplissage`, plus de `requestAnimationFrame(` qui pose `el.style.width` hors de `animerNiveau`. Mutant : chacune rétablie.
**Adaptés** : `test_rev_b_carburants_graphisme_20261229.js` (il lit le balisage `width:0%` et la règle de transition, à mettre à jour avec T11, avec ses mutants). Aucun autre test existant n'est supposé touché ; la liste se confirme au code.

## 7. Fichiers partagés et pages gelées

- Fichier modifié au code : `NEXUS-Carburants-Pilotage-v1.html` seul, plus un nouveau fichier de test et l'adaptation du test du graphisme ; `?v=` : aucun script partagé n'est modifié, donc aucune estampille à changer.
- Non modifiés : `nexus-reveal.js`, `nexus-mouvement.css`, `nexus-skeleton.*`, les moteurs et le chargeur de données, les pages gelées.
- Conséquence de Q3 : si le gérant veut aussi l'apparition douce de la carte, il faut charger `nexus-mouvement.css`, `nexus-reveal.js`, `nexus-skeleton.js` et poser `data-reveal-socle`. Or `renderSituation` recrée la zone trois fois : la mémoire de Reveal (4.2) ne couvre que les compteurs et les barres, pas le fondu de la section. Je ne l'ai pas mesuré sur la page : à vérifier avant d'y toucher, sous peine de trois fondus à l'ouverture. Recommandation : pas de fondu dans ce lot.

## 8. Questions ouvertes (avec recommandation)

- **Q1** : mémoire des niveaux dans la page (4.1) plutôt qu'un élargissement de `nexus-reveal.js`. Recommandation : dans la page.
- **Q2** : jauge écrite en `width` plutôt qu'en `scaleX`. Recommandation : `width`.
- **Q3** : apparition douce de la carte à l'ouverture, oui ou non. Recommandation : non dans ce lot.
- **Q4** : seuil de cohérence à un point de pourcentage (section 5, condition 3). Recommandation : un point, puisque le pourcentage affiché est un entier arrondi.

## 9. VÉRIFIÉ, DÉCLARÉ

**Vérifié (lecture du code de `origin/production` au `72a6bdcc`)** : les lignes citées de `NEXUS-Carburants-Pilotage-v1.html` (l.600, 1809, 1819, 1831, 2037, 2419, 4927, 4928, 5548, 5549) ; l'absence de `nexus-reveal.js`, `nexus-mouvement.css` et `nexus-skeleton.js` dans la page ; la mémoire `memoire[cle:i]`, le départ à 90 % de `Count.reveler` et `Transition.vers` dans `nexus-reveal.js` ; l'absence de minuterie et d'abonnement dans la page.

**Déclaré, non prouvé** : le comportement visuel du mouvement (rien n'est écrit ni exécuté) ; le coût de mise en page d'une jauge écrite en `width` à 60 images par seconde sur un téléphone ordinaire ; le comportement du fondu de section de Reveal sur trois rendus (section 7) ; que les trois cartes d'un site réel restent toujours sous 24 compteurs ; que la capacité d'une cuve ne change jamais pendant l'ouverture (c'est la raison de la condition 2). Aucune donnée de production n'a été lue.
