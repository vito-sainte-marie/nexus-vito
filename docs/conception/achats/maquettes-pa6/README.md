# Maquettes PA-6 : navigation et parcours d'Optima

Maquettes de la fiche PA-6 (`docs/conception/achats/fiche-pa6-navigation-parcours-optima.md`, révision 3, validée par Guardian, PR #646). Cadre : référentiel « NEXUS-REFERENTIEL-CONCEPTION v1.3 » et skill `nexus-design-experience`.

**Empilée sur #645** (PA-3, tête `96ebb5a1159174c137ae297c5f93004fcd1ecf09`, validée par Guardian à la quatrième recette). PA-3 n'est pas fusionnée : cette PR en contient les commits. **Aucun code de page n'est modifié** (`NEXUS-Achats-v1.html` est identique à PA-3) ; aucun code de page ne sera écrit avant la revue de ces maquettes par Guardian.

## Ce qui est livré

| Élément | Fichiers |
|---|---|
| Quatre écrans, statiques | `vue.html`, `assortiment.html` (arrivée par l'action, filtre hérité visible, détail ouvert avec graphique), `simulateur.html` (arrivée par « Simuler une commande »), `simulateur-direct.html` (accès direct) |
| Variante du filtre conditionnel | `assortiment-sans-ruptures.html` : la rangée de filtres sans « Ruptures identifiées » (le compte n'est rendu que si le moteur le fournit) |
| Bandeau de contexte, mode 1 contre mode 2 | `bandeau-mode1.html`, `bandeau-mode2.html` (bancs de mise en page seulement) |
| Captures | `captures/` : 4 écrans x 2 largeurs (1280, 390) x 2 thèmes (Jour, Sombre) = 16 ; Vue d'ensemble et Assortiment à 320 (contrôle) ; bandeaux à 1280 et 390, Jour et Sombre |
| Parcours de bout en bout (fiche 7.1) | `parcours/etape1` à `etape7`, `-bureau` (1280 x 800) puis `-mobile` (390 x 844), Jour |
| Lectures | `mesures-lecture-agent.md` (géométrie, débordement, événements et contexte lus à chaque étape) |
| Sources | `page-pa3.css` (copie verbatim du bloc `<style>` de la page à la tête de PA-3), `maquette-ajouts.css` (cartes de navigation, bandeau, liste courte), `fragments-pa3.json` (fragments de DOM lus sur la page de PA-3 servie sur le banc fictif), `generer.js` (écrit les pages) |

Données fictives seulement (« Station fictive Alpha », « Article fictif 004 »), moteur réel de PA-3 pour les montants et les résultats du simulateur (quantité saisie : 100 unités, état Simulé). Aucune base lue, aucun nom réel. Les pictogrammes sont les `optima-*` livrés par #647, en SVG 24 px au mobile et en WebP au bureau, Jour et Sombre.

## Ce que montrent les maquettes

- **Trois cartes de navigation** (Constater, Décider, Anticiper) à la place des onglets : pictogramme, intention, nom de l'espace, question, finalité (textes arrêtés par Guardian). Espace actif : contour cyan, texte plein, marque écrite « Vous êtes ici », `aria-current="page"`. Compteur « 13 à examiner » sur Décider seulement, neutre.
- **Vue d'ensemble** : le mode 1 de PA-3 (c'est le mode quand aucune livraison n'existe) : bandeau, quatre cartes, diagnostic, **liste courte « À examiner » pleine largeur** (cinq références sur 13, règle dans la bulle (i)), action « Examiner les références concernées ». Le tableau et le graphique ont quitté cet écran. Un titre h2 masqué visuellement mais présent porte la question.
- **Assortiment** : bandeau de filtre hérité (« Filtre : références à examiner, 13 sur 16 » et « Retirer le filtre »), recherche, rangée de filtres, tableau d'une ligne par référence du relevé, détail de la première référence avec graphique, synthèse et « Simuler une commande ».
- **Simulateur** : phrase d'en-tête « Simulation préremplie pour Article fictif 004 », pastilles de fiabilité, résultats Simulés ; accès direct avec « Aucune référence choisie : valeurs d'origine » et « Choisir une référence ».
- **Mobile** : trois cartes sur une ligne ; nom, question et finalité de l'espace actif sous la rangée ; bandeau replié sur une ligne avec un panneau « Contexte » ; rangée de filtres à défilement horizontal.

## Points à trancher par Guardian (écarts que la mise en page a rendus visibles)

1. **La station quitte le bandeau.** Au bureau, avec les emplacements du mode 1 (relevé, ventes observées, historique, périmètre, horizon), le bandeau tient sur deux lignes (82 px, identique en mode 1 et en mode 2) **à condition** que le nom de la station passe sur la ligne d'identité « Optima · Pilotage des achats · Station fictive Alpha ». Avec la station dans le bandeau, la ligne 1 déborde à 1280 et le mode 1 passe à 124 px (mesuré). Accepter ce déplacement, ou autoriser trois lignes ?
2. **« Toutes les références » plus six filtres font sept pastilles.** La fiche dit six filtres ; la pastille « Toutes les références » (retour à l'ensemble) est conservée comme dans PA-3. Au bureau la rangée passe sur deux lignes (94 px). La valeur « Ruptures identifiées (3) » est une valeur de maquette : le moteur de PA-3 ne fournit pas ce compte, la variante `assortiment-sans-ruptures.html` montre la rangée sans cette pastille.
3. **Mobile : la carte Décider active est plus haute.** Elle porte à la fois « Vous êtes ici » et « 13 à examiner » : 94 px contre 78 px quand une autre carte est active (les trois cartes restent de même hauteur entre elles). Le compteur ne « tient » donc pas sous le titre sans agrandir la carte quand Décider est l'espace actif. Garder ainsi, ou fusionner les deux mentions ?
4. **Cartes au bureau : 86 px** lus (cible de la fiche : 88 px au plus ; la lecture donne 2 px de marge).
5. **Ordre des égalités.** Sur le banc, PA-3 classe les références de même valeur dans un ordre pour la liste « À examiner » et dans un autre pour le tableau (la première du tableau n'est pas la première de la liste). La maquette met la référence prioritaire en tête du tableau ; au code il faudra un seul tri, sans lecture différente.
6. **Le bouton « Voir la couverture de cette référence »** du détail PA-3 disparaît dans la maquette : le graphique est dans le détail.

## Limites

- **Pages statiques.** Elles montrent l'enchaînement et la mise en page, pas la conservation d'un état : à l'étape 7 du parcours, la « même référence » et la « position de défilement retrouvée » ne sont pas démontrables ici (les lectures de l'étape 7 le disent : référence et filtre vides). Elles se prouvent au code, par les épreuves N1 à N27 de la fiche (section 12), chacune avec ses mutants (règle 12.10). **Cette PR ne contient aucune épreuve** : aucune règle du référentiel n'y est gardée par du code.
- **Aucune lecture d'apparence.** Les captures sont livrées pour que Guardian les regarde ; les seules valeurs avancées par l'agent sont celles de `mesures-lecture-agent.md`, étiquetées « lecture d'agent ». Polices distantes non chargées sur le banc : polices de repli.
- **Test des deux minutes** : plan seulement (fiche 13.3) : le gérant seul, cinq tâches chronométrées (10, 30, 60, 90, 120 s), deux passes (1280 et 390), fenêtre privée, jeu fictif remis à zéro. La CI ne le remplace pas.
- Le bandeau de mode 2 est un banc de mise en page (jeu d'essai), pas un écran de la page.
