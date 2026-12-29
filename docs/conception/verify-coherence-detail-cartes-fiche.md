# Verify : détail de la cohérence litrages et montant, en cartes. Fiche de conception

Lot : VERIFY-COHERENCE-DETAIL-CARTES (retour du gérant sur #762, relayé par Guardian, commentaire 8182837690). Cette PR ne contient que cette fiche et sa maquette (`docs/conception/maquettes/verify-coherence-detail-cartes-2026-12-29.html`). Aucun code applicatif, aucune migration, aucune règle de calcul ni seuil modifié. Le code attend le « go code » du gérant.

Référentiel appliqué : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` v1.3, lu à la main. Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : il n'a pas été utilisé.

Toutes les lignes citées sont relues sur `origin/production` au `13edc267` (fusion de #762), jamais de mémoire. Valeurs de la maquette fictives (« Station A (fictive) »).

## 1. Constat (VÉRIFIÉ, fichier, ligne)

Le bloc replié est correct et ne change pas. Le détail déplié est une liste de six phrases.

| Élément | Où |
| --- | --- |
| Six lignes du détail : « Montant attendu : », « Montant saisi : », « Écart : moins/plus X (moins/plus Y %) », « Seuil d'alerte : », « Litrage qui expliquerait le montant, un carburant à la fois (indicatif) : … À vérifier sur le ticket pupitre. », « Prix de vente utilisés : … actif depuis le … » | `nexus-verify-moteur.js` l.760 à 770 (tableau `detail`) |
| Phrase d'écart du bloc replié, titre, consigne | même fichier, l.752 (phrase) et l.771 à 772 (titre, consigne) |
| Libellés du lien : « Voir le détail du calcul » / « Masquer le détail du calcul » | l.777 et l.778 |
| Rendu : `<ul class="coh-detail" … hidden>` avec un `<li>` par ligne | `rendreBlocCoherenceHtml`, l.784 à 793 |
| Bascule (aria-expanded, aria-controls, hidden) | `basculerDetailCoherence`, l.797 à 807 ; branchée dans `NEXUS-Verify-v1.html` l.2746 |
| Deux conteneurs : sous le montant piste et dans le panneau de validation | `NEXUS-Verify-v1.html` l.721 et l.3978 (même fonction d'affichage l.2735 et l.3994) |
| Style du bloc et du détail | `NEXUS-Verify-v1.html` l.36 à 42 |

Mesure dans les mêmes conditions (maquette, cadre 0, Chromium, 390 px) : le détail actuel compte six paragraphes dont un de 5 lignes (litrage indicatif) et un de 3 lignes (prix et dates). C'est ce que le gérant lit comme « trop de texte ».

## 2. Proposition de Guardian, point par point

1. **Bloc replié inchangé** : repris tel quel. Une précision : le lien dit aujourd'hui « Voir le détail du calcul » (l.777), pas « Voir le détail ». Je le garde, c'est le texte déjà éprouvé.
2. **Trois petites cartes sur une ligne, même à 390 px** : Attendu, Saisi, Écart. Libellé court au-dessus, nombre en IBM Plex Mono. L'écart prend la couleur d'état (ambre, comme le titre). La carte Écart montre « −1 545,00 € » puis « (−38,6 %) » sur une seconde ligne de la carte : sur une seule ligne « −1 545,00 € (−38,6 %) » ferait 21 signes, soit environ 140 px, pour une carte de 95 px à 390 px.
3. **Carte « Litrage cohérent avec le montant »** : une ligne par carburant concerné, « SP95 ≈ 1 008 L » puis, plus petit et à droite, « saisi 1 800 L ». Carburant le plus probable en premier : c'est l'ordre déjà calculé par le moteur (écart le plus faible entre litrage indicatif et litrage saisi, l.754 à 759), donc aucun calcul nouveau.
4. **Prix utilisés** : une ligne compacte, petite, discrète : « GO 1,700 €/L · SP95 1,950 €/L · tarifs du 01/12/2026 ». Quand les dates diffèrent, une ligne par carburant, « GO 1,700 €/L · 01/12/2026 » (pire cas mesuré, section 5). Écart avec la proposition : la ligne est placée en pied de la carte de litrage, pas dehors. Raison mesurée : hors carte, le gris discret `--t-mid` sur le fond ambre du bloc donne un contraste de 4,42, sous 4,5. Dans la carte (fond `--t-panel`), il donne plus de 5,7.
5. **Seuil derrière un ⓘ** sur la carte Écart : bouton de 44 × 44 px, `aria-expanded`, `aria-controls`, qui affiche en ligne (pas en infobulle, pas en `position:fixed`) : « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » Détail d'accessibilité en section 6.
6. **Panneau de validation** : même bloc, même détail en cartes (cadre 5 de la maquette). Une seule fonction de rendu sert les deux conteneurs, comme aujourd'hui.

## 3. Table « information actuelle, où elle va » (aucune information supprimée)

| Information actuelle | Où elle va | Écriture |
| --- | --- | --- |
| Montant attendu : 5 550,00 € | Carte « Attendu » | « 5 550,00 € » |
| Montant saisi : 4 005,00 € | Carte « Saisi » | « 4 005,00 € » |
| Écart : moins 1 545,00 € (moins 38,6 %) | Carte « Écart » | « −1 545,00 € » et « (−38,6 %) ». Le sens reste écrit : signe moins ou plus, et la phrase du bloc replié dit « inférieur » ou « supérieur » (voir question Q1) |
| Seuil d'alerte : 200,25 € (5 % du montant saisi, 100 € au minimum) | ⓘ de la carte Écart | « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » |
| Litrage qui expliquerait le montant, un carburant à la fois (indicatif) | Carte « Litrage cohérent avec le montant », une ligne par carburant | « SP95 ≈ 1 008 L » et « saisi 1 800 L » |
| « un carburant à la fois (indicatif) » | Carte de litrage, mention sous les lignes | « Indicatif : un carburant à la fois. » |
| « À vérifier sur le ticket pupitre. » | Carte de litrage, même mention | voir Q2 : la proposition l'omet, je la conserve |
| Prix de vente utilisés : Gasoil 1,700 €/L, actif depuis le 01/12/2026 ; SP95 … | Pied de la carte de litrage | « GO 1,700 €/L · SP95 1,950 €/L · tarifs du 01/12/2026 », ou une ligne par carburant si les dates diffèrent |
| « actif depuis le » (nature de la date : date d'effet du tarif) | « tarifs du » (même date) | seule nuance perdue : voir Q3 |

Chaque ligne a une destination. Les deux nuances que la condensation touche (Q2 et Q3) sont posées en questions, avec recommandation.

## 4. Textes exacts (écriture naturelle)

Libellés des cartes : « Attendu », « Saisi », « Écart ». Titre de la carte de litrage : « Litrage cohérent avec le montant ». Mention : « Indicatif : un carburant à la fois. À vérifier sur le ticket pupitre. » Nom du bouton ⓘ pour les lecteurs d'écran : « Pourquoi cette alerte : voir le seuil ». Phrase du seuil : « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » Aucun tiret long, virgule décimale, espaces ordinaires.

## 5. Mesures de la maquette (Playwright, Chromium, polices de repli, Nuit seulement)

Cadres : 0 avant, 1 à 5 après (390 px replié, 390 px déplié, 390 px pire cas, 1 280 px, panneau de validation). Verify n'a pas de thème Jour (`:root` l.20 à 33), donc Nuit seulement.

| Critère | Résultat |
| --- | --- |
| Détail dans une hauteur d'écran à 390 px | Oui : bloc entier déplié 396,7 px (détail seul 240,2 px) pour un écran de 844 px. Pire cas, trois carburants et trois dates, ⓘ ouvert : bloc 487,7 px (détail 331,2 px) |
| Aucun paragraphe de plus de deux lignes | Oui, tous cadres. Avant : un paragraphe de 5 lignes et un de 3 |
| Cibles tactiles | Lien 208 × 44 px, bouton ⓘ 44 × 44 px |
| Contraste minimal | 5,78 (cartes et libellés). Bloc replié 6,55 (inchangé) |
| Police minimale | 11 px (inchangé) |
| Débordement horizontal | Aucun, ni dans le bloc ni sur la page. Montants à cinq chiffres (« −12 345,00 € », « 12 345,00 € ») : tiennent sans débord |
| Hauteur par rapport à l'actuel | **Plus haut, pas plus bas** : cadre 0 (avant) 371 px, cadre 3 (après) 396,7 px à 390 px. Le texte diminue (plus de phrases longues), pas la hauteur : chaque carte ajoute de la marge et un cadre. Le gain est de lisibilité, pas de place |

## 6. Accessibilité du ⓘ (tactile et clavier)

- Un vrai `<button type="button">` : Entrée et espace l'activent au clavier, le toucher l'active sur mobile, il est dans l'ordre de tabulation.
- `aria-expanded` vrai ou faux et `aria-controls` vers la phrase du seuil, qui est `hidden` tant que le bouton est fermé.
- Pas d'infobulle `title` (invisible au toucher) et pas de panneau `position:fixed` (coupé par Safari, voir #690). La phrase s'affiche en ligne sous les cartes, donc aucun masquage possible par le bas d'écran.
- Zone de 44 × 44 px autour d'une icône de 18 px. Anneau de focus visible, `outline` 2 px.
- Échap referme la phrase (à ajouter au code, testé).
- Le bloc garde `role="status" aria-live="polite"`. La phrase du seuil, ouverte par l'utilisateur, ne déclenche pas d'annonce : le bloc n'est pas re-rendu à l'ouverture.

## 7. Tests à mettre à jour dans le lot de code (listés, non écrits)

Fichier : `test_verify_coherence_litrage_montant_20261229.js` et `..._playwright_20261229.js`. Mêmes valeurs (5 550,00 €, 4 005,00 €, −1 545,00 €, 38,6 %, 200,25 €, 1 008 L, 291 L, 1,700 et 1,950 €/L), nouvelle structure : le moteur rend un objet `cartes` (attendu, saisi, écart avec son pourcentage et son sens, seuil, litrages triés, prix et dates) à la place du tableau de phrases `detail`. Les montants en centimes déjà rendus (`montantAttenduCts`, `montantSaisiCts`, `ecartCts`, `seuilCts`) restent.

Un cas et un mutant par carte, un mutant par cas :

| Carte | Cas | Mutant |
| --- | --- | --- |
| Attendu | montant attendu en centimes, formaté en euros | affiche le saisi à la place |
| Saisi | montant saisi | affiche l'attendu à la place |
| Écart | signe moins puis plus (écart négatif et positif) | signe inversé |
| Écart | pourcentage calculé sur le montant saisi | pourcentage sur l'attendu |
| ⓘ et seuil | phrase du seuil avec 5 % et 100 € ; plancher qui l'emporte | seuil codé en dur dans le rendu |
| Litrage | une ligne par carburant concerné, GNR absent si non saisi | GNR toujours listé |
| Litrage | ordre : le plus proche du saisi d'abord | ordre inversé |
| Litrage | indicatif négatif écarté | indicatif négatif affiché |
| Litrage | mention « Indicatif : un carburant à la fois. À vérifier sur le ticket pupitre. » | mention supprimée |
| Prix | une seule date : « tarifs du » ; dates différentes : une ligne par carburant | toujours « tarifs du » |
| Prix | abréviation GO, SP95, GNR | « Gasoil » en toutes lettres |
| Rendu | cartes dans l'ordre Attendu, Saisi, Écart ; seuil `hidden` par défaut | seuil visible par défaut |
| Rendu | `aria-expanded`, `aria-controls` du ⓘ ; bouton de 44 px (Playwright) | `aria-controls` retiré |
| Bascule | Échap referme le seuil | Échap sans effet |

Non-régression : le bloc replié (titre, phrase, consigne, lien) est testé à l'identique, le lien reste `aria-expanded="false"` et le détail `hidden` par défaut. Les mesures Playwright de la maquette (hauteur, 44 px, contraste, débordement) sont refaites sur le vrai bloc. Les épreuves de versions (`?v=`) imposent un nouveau `?v=` sur toutes les pages qui chargent `nexus-verify-moteur.js`.

## 8. Questions ouvertes, avec recommandation

- **Q1. Sens de l'écart.** La carte montre « −1 545,00 € » : le signe seul porte le sens. Le référentiel proscrit le signe seul. Recommandation : garder, car la phrase du bloc replié (« inférieur de », « supérieur de ») est juste au-dessus et le moteur écrit toujours le sens. Alternative : « moins 1 545,00 € », mais plus long dans 95 px.
- **Q2. « À vérifier sur le ticket pupitre ».** La proposition remplace la phrase par « Indicatif : un carburant à la fois. » et fait donc disparaître la seule consigne d'action. Recommandation : garder les deux phrases, sur deux lignes dans la carte (maquette). Sinon l'information est supprimée, ce que le gérant interdit.
- **Q3. « actif depuis le » devient « tarifs du ».** Même date, mot plus court. Recommandation : accepter. Si le gérant veut la nuance : « tarifs en vigueur depuis le 01/12/2026 », deux lignes à 390 px.
- **Q4. Abréviation « GO ».** Le détail dit « Gasoil » partout ailleurs dans le bloc (carte de litrage). `NOM_CARBURANT_COURT` existe dans `nexus-carburant-moteur.js` (l.287, exporté l.1722) avec GO, SP95, GNR. Recommandation : abréger seulement dans la ligne de prix, et ajouter un champ `court` à `CARBURANTS_COHERENCE` (l.674) plutôt que de charger le moteur carburant dans Verify.
- **Q5. Ordre des trois cartes.** Attendu, Saisi, Écart suit la lecture « ce que la caisse aurait dû faire, ce qui a été saisi, la différence ». Pas de contre-indication.
- **Q6. Pied de la carte de litrage pour les prix.** Écart avec la proposition (prix hors carte), justifié par la mesure de contraste (section 2, point 4). Recommandation : garder dans la carte.

## 9. VÉRIFIÉ, DÉCLARÉ, ce que je n'ai pas pu prouver

**VÉRIFIÉ** (lu dans le dépôt) : les lignes de la section 1 ; l'existence de `NOM_CARBURANT_COURT` ; l'ordre de tri des litrages dans le moteur ; le fait que les deux conteneurs partagent la même fonction de rendu ; les mesures de la maquette (Playwright, script jetable non versionné).

**DÉCLARÉ** (non prouvé par le dépôt) :
- La largeur utile du bloc à 390 px dans la vraie page : la maquette suppose une colonne avec 16 px de marge de chaque côté. Les cartes mesurent alors 95 px. À re-mesurer sur le vrai bloc dans le lot de code.
- Les polices IBM Plex sont chargées depuis Google Fonts dans la maquette, mais Chromium sans écran a mesuré avec les polices de repli (même chasse, 0,6 em). Un rendu réel peut différer de quelques pixels.
- Aucun essai sur un vrai téléphone ni avec un lecteur d'écran : le comportement tactile et vocal du ⓘ est décrit, pas essayé.
- Le plus grand montant testé est à cinq chiffres avec centimes. Un montant à six chiffres n'a pas été essayé et pourrait déborder la carte Écart à 390 px.
