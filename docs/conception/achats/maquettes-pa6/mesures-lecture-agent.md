# Mesures des maquettes PA-6 (lecture d'agent)

Valeurs **lues** dans le DOM et la géométrie d'un Chromium local (Playwright), sur les maquettes statiques de ce dossier, données fictives. **Aucun jugement d'apparence** : ce ne sont ni une recette ni un contrôle de contraste. Polices : les polices distantes ne sont pas chargées sur le banc (réseau coupé), les mesures de largeur de texte sont donc celles des polices de repli.

Colonnes : débordement = `scrollWidth` du document contre largeur de fenêtre ; cartes = hauteur des trois cartes de navigation (px) ; bandeau = hauteur du bandeau de contexte replié (mobile) ou ouvert (bureau) ; diagnostic bas = bas du paragraphe de diagnostic depuis le haut du document (Vue d'ensemble) ; filtres = rangée de filtres (défilement horizontal oui/non, hauteur) ; icônes = pictogrammes chargés ; erreurs = erreurs de page.

| Capture | Fenêtre | Débordement | Cartes (px) | Bandeau (px) | Diagnostic bas | Liste courte | Filtres | Icônes | Erreurs |
|---|---|---|---|---|---|---|---|---|---|
| vue-1280-sombre | 1280 | non | 86/86/86 | 82 | 553 | 5 |  | toutes chargées | 0 |
| assortiment-1280-sombre | 1280 | non | 86/86/86 | 82 |  |  | 7 filtres, ne défile pas, 94 px | toutes chargées | 0 |
| simulateur-1280-sombre | 1280 | non | 86/86/86 | 82 |  |  |  | toutes chargées | 0 |
| simulateur-direct-1280-sombre | 1280 | non | 86/86/86 | 82 |  |  |  | toutes chargées | 0 |
| vue-390-sombre | 390 | non | 78/78/78 | 46 | 902 | 5 |  | toutes chargées | 0 |
| assortiment-390-sombre | 390 | non | 94/94/94 | 46 |  |  | 7 filtres, défile, 48 px | toutes chargées | 0 |
| simulateur-390-sombre | 390 | non | 78/78/78 | 46 |  |  |  | toutes chargées | 0 |
| simulateur-direct-390-sombre | 390 | non | 78/78/78 | 46 |  |  |  | toutes chargées | 0 |
| vue-320-sombre | 320 | non | 78/78/78 | 46 | 1018 | 5 |  | toutes chargées | 0 |
| assortiment-320-sombre | 320 | non | 94/94/94 | 46 |  |  | 7 filtres, défile, 48 px | toutes chargées | 0 |
| vue-1280-jour | 1280 | non | 86/86/86 | 82 | 553 | 5 |  | toutes chargées | 0 |
| assortiment-1280-jour | 1280 | non | 86/86/86 | 82 |  |  | 7 filtres, ne défile pas, 94 px | toutes chargées | 0 |
| simulateur-1280-jour | 1280 | non | 86/86/86 | 82 |  |  |  | toutes chargées | 0 |
| simulateur-direct-1280-jour | 1280 | non | 86/86/86 | 82 |  |  |  | toutes chargées | 0 |
| vue-390-jour | 390 | non | 78/78/78 | 46 | 902 | 5 |  | toutes chargées | 0 |
| assortiment-390-jour | 390 | non | 94/94/94 | 46 |  |  | 7 filtres, défile, 48 px | toutes chargées | 0 |
| simulateur-390-jour | 390 | non | 78/78/78 | 46 |  |  |  | toutes chargées | 0 |
| simulateur-direct-390-jour | 390 | non | 78/78/78 | 46 |  |  |  | toutes chargées | 0 |
| vue-320-jour | 320 | non | 78/78/78 | 46 | 1018 | 5 |  | toutes chargées | 0 |
| assortiment-320-jour | 320 | non | 94/94/94 | 46 |  |  | 7 filtres, défile, 48 px | toutes chargées | 0 |

## Bandeau de contexte : mode 1 contre mode 2 (fiche 5.5, « ne change pas la hauteur »)

| Capture | Hauteur du bandeau replié ou ouvert (px) | Ligne 2 déborde de son cadre |
|---|---|---|
| bandeau-mode1-1280-jour | 82 | non |
| bandeau-mode2-1280-jour | 82 | non |
| bandeau-mode1-1280-sombre | 82 | non |
| bandeau-mode2-1280-sombre | 82 | non |
| bandeau-mode1-390-jour | 46 | sans objet (mobile) |
| bandeau-mode2-390-jour | 46 | sans objet (mobile) |
| bandeau-mode1-390-sombre | 46 | sans objet (mobile) |
| bandeau-mode2-390-sombre | 46 | sans objet (mobile) |

Lecture : à 1280, le bandeau mesure la même hauteur en mode 1 et en mode 2. À 390 le bandeau replié mesure 46 px dans les deux modes ; le panneau ouvert diffère (le mode 1 a plus de lignes), ce que la fiche 5.5 n'interdit pas (elle fixe la ligne repliée).

## Parcours de bout en bout (fiche 7.1), Jour

Cliqué dans les maquettes avec Playwright ; événements et contexte **lus** à chaque étape. Les maquettes sont des pages statiques : elles montrent l'enchaînement et la mise en page, **pas** la conservation d'un état (voir README, limites).

### bureau

| Étape | Geste | Événements lus | Page | Espace | Référence | Filtre | Lignes du tableau | Liste courte | Détail ouvert | Débordement |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Ouverture de la page (Vue d'ensemble) | aucun (défilement) | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |
| 2 | Lecture du diagnostic et de la liste courte (défilement jusqu'à la liste) | aucun (défilement) | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |
| 3 | Clic sur « Examiner les références concernées » | navigation: assortiment.html | assortiment.html | assortiment | m10 | a_examiner | 13 | 0 | oui | non |
| 4 | Lecture du détail de la première référence (graphique et synthèse) | aucun (défilement) | assortiment.html | assortiment | m10 | a_examiner | 13 | 0 | oui | non |
| 5 | Clic sur « Simuler une commande » dans le détail | navigation: simulateur.html | simulateur.html | simulateur | m10 | (aucun) | 0 | 0 | non | non |
| 6 | Lecture des résultats simulés (quantité saisie : 100 unités, état Simulé) | aucun (défilement) | simulateur.html | simulateur | m10 | (aucun) | 0 | 0 | non | non |
| 7 | Retour à Constater par la carte | navigation: vue.html | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |

### mobile

| Étape | Geste | Événements lus | Page | Espace | Référence | Filtre | Lignes du tableau | Liste courte | Détail ouvert | Débordement |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Ouverture de la page (Vue d'ensemble) | aucun (défilement) | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |
| 2 | Lecture du diagnostic et de la liste courte (défilement jusqu'à la liste) | aucun (défilement) | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |
| 3 | Clic sur « Examiner les références concernées » | navigation: assortiment.html | assortiment.html | assortiment | m10 | a_examiner | 13 | 0 | oui | non |
| 4 | Lecture du détail de la première référence (graphique et synthèse) | aucun (défilement) | assortiment.html | assortiment | m10 | a_examiner | 13 | 0 | oui | non |
| 5 | Clic sur « Simuler une commande » dans le détail | navigation: simulateur.html | simulateur.html | simulateur | m10 | (aucun) | 0 | 0 | non | non |
| 6 | Lecture des résultats simulés (quantité saisie : 100 unités, état Simulé) | aucun (défilement) | simulateur.html | simulateur | m10 | (aucun) | 0 | 0 | non | non |
| 7 | Retour à Constater par la carte | navigation: vue.html | vue.html | vue | (aucune) | (aucun) | 0 | 5 | non | non |

Station, période et catégorie lues à chaque étape : Station fictive Alpha ; 01/11/2026-10/11/2026 ; Toutes les catégories (constantes par construction dans les maquettes).
