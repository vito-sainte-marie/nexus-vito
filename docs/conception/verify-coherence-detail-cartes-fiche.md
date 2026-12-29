# Verify : détail de la cohérence litrages et montant, en cartes. Fiche de conception

Lot : VERIFY-COHERENCE-DETAIL-CARTES (retour du gérant sur #762, relayé par Guardian, commentaires 8182837690 puis 8183703313). Cette PR ne contient que cette fiche et sa maquette (`docs/conception/maquettes/verify-coherence-detail-cartes-2026-12-29.html`). Aucun code applicatif, aucune migration, aucune règle de calcul ni seuil modifié. Le code attend le « go code » du gérant.

Référentiel appliqué : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md` v1.3, lu à la main. Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : il n'a pas été utilisé.

Toutes les lignes citées sont relues sur `origin/production` au `13edc267` (fusion de #762), jamais de mémoire. Valeurs de la maquette fictives (« Station A (fictive) »).

**Révision 2 du 29/12/2026** (arbitrage du gérant, commentaire 8183703313). Deux fautes de la première version sont corrigées :
1. L'exemple à trois carburants de la maquette était faux : il reprenait les litrages du cas à deux carburants. Désormais **chaque exemple de la maquette est produit en appelant le vrai moteur** (section 5), aucune valeur n'est écrite à la main.
2. Le libellé « Litrage cohérent avec le montant » et l'ordre « le plus probable d'abord » suggéraient une probabilité que rien ne prouve. Libellé et ordre sont changés (sections 2 et 4).

## 1. Constat (VÉRIFIÉ, fichier, ligne)

Le bloc replié est correct et ne change pas. Le détail déplié est une liste de six phrases.

| Élément | Où |
| --- | --- |
| Six lignes du détail : « Montant attendu : », « Montant saisi : », « Écart : moins/plus X (moins/plus Y %) », « Seuil d'alerte : », « Litrage qui expliquerait le montant, un carburant à la fois (indicatif) : … À vérifier sur le ticket pupitre. », « Prix de vente utilisés : … actif depuis le … » | `nexus-verify-moteur.js` l.760 à 770 (tableau `detail`) |
| Phrase d'écart du bloc replié, titre, consigne | même fichier, l.752 (phrase) et l.771 à 772 (titre, consigne) |
| Tri des litrages indicatifs par proximité avec le litrage saisi | même fichier, l.754 à 759 (`.sort(... Math.abs(a.indicatif - a.saisi) ...)`) |
| Libellés du lien : « Voir le détail du calcul » / « Masquer le détail du calcul » | l.777 et l.778 |
| Rendu : `<ul class="coh-detail" … hidden>` avec un `<li>` par ligne | `rendreBlocCoherenceHtml`, l.784 à 793 |
| Bascule (aria-expanded, aria-controls, hidden) | `basculerDetailCoherence`, l.797 à 807 ; branchée dans `NEXUS-Verify-v1.html` l.2746 |
| Deux conteneurs : sous le montant piste et dans le panneau de validation | `NEXUS-Verify-v1.html` l.721 et l.3978 (même fonction d'affichage l.2735 et l.3994) |
| Style du bloc et du détail | `NEXUS-Verify-v1.html` l.36 à 42 |

Mesure dans les mêmes conditions (maquette, cadre 0, Chromium, 390 px) : le détail actuel compte six paragraphes dont un de 5 lignes (litrage indicatif) et un de 3 lignes (prix et dates). C'est ce que le gérant lit comme « trop de texte ».

**Un défaut de l'existant que la révision 2 relève** : le tri de l.759 met en tête le carburant dont le litrage indicatif est le plus proche du litrage saisi. Rien ne prouve que ce soit le carburant erroné : plusieurs litrages « possibles » le sont au même titre. L'écran actuel suggère donc une probabilité qu'il ne connaît pas.

## 2. Proposition de Guardian, point par point (révisée)

1. **Bloc replié inchangé** : repris tel quel. Le lien dit aujourd'hui « Voir le détail du calcul » (l.777), je le garde.
2. **Trois petites cartes sur une ligne, même à 390 px** : Attendu, Saisi, Écart. Libellé court au-dessus, nombre en IBM Plex Mono. L'écart prend la couleur d'état (ambre). La carte Écart montre « −1 545,00 € » puis « (−38,6 %) » sur une seconde ligne de la carte (sur une ligne, 21 signes, environ 140 px pour 95 px de carte). **Inchangé par la révision 2.**
3. **Carte « Litrages possibles »** (nouveau libellé). Une ligne par carburant dont le litrage indicatif est positif : « SP95 ≈ 1 008 L » puis, plus petit et à droite, « saisi 1 800 L ». Consigne sous la liste : « Un seul carburant à la fois. Vérifiez le ticket pupitre. »
   - **Ordre neutre.** La liste suit l'ordre fixe du catalogue du moteur, `CARBURANTS_COHERENCE` (l.674) : **Gasoil, SP95, GNR**, que les trois carburants soient présents ou non. Cet ordre ne dépend ni des litres, ni des montants, ni de l'écart : il ne suggère rien. Il est testé (section 7). Le tri par proximité de l.759 disparaît du rendu : c'est un ordre d'affichage, il ne touche ni le calcul des litrages ni leur filtre (un litrage négatif reste écarté).
4. **Tarifs** (nouveau libellé, en pied de carte, petit, discret) :
   - une seule date : « Tarifs en vigueur depuis le 01/12/2026 : GO 1,700 €/L · SP95 1,950 €/L » ;
   - dates différentes : « Tarifs en vigueur depuis le : » puis une ligne par carburant, « GO 1,700 €/L, 01/12/2026 ».
   La date est donc nommée pour ce qu'elle est : la date d'effet du tarif en vigueur. La ligne est dans la carte, pas dehors : hors carte, le gris discret `--t-mid` sur le fond ambre du bloc donne un contraste de 4,42, sous 4,5 ; dans la carte il dépasse 5,7.
5. **Seuil derrière un ⓘ** sur la carte Écart : bouton de 44 × 44 px, `aria-expanded`, `aria-controls`, qui affiche en ligne : « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » **Inchangé par la révision 2.** Détail d'accessibilité en section 6.
6. **Panneau de validation** : même bloc, même détail en cartes (cadre 5 de la maquette). Une seule fonction de rendu sert les deux conteneurs, comme aujourd'hui.

## 3. Table « information actuelle, où elle va » (aucune information supprimée)

| Information actuelle | Où elle va | Écriture |
| --- | --- | --- |
| Montant attendu : 5 550,00 € | Carte « Attendu » | « 5 550,00 € » |
| Montant saisi : 4 005,00 € | Carte « Saisi » | « 4 005,00 € » |
| Écart : moins 1 545,00 € (moins 38,6 %) | Carte « Écart » | « −1 545,00 € » et « (−38,6 %) ». Le sens reste écrit : signe moins ou plus, et la phrase du bloc replié dit « inférieur » ou « supérieur » (Q1) |
| Seuil d'alerte : 200,25 € (5 % du montant saisi, 100 € au minimum) | ⓘ de la carte Écart | « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » |
| Litrage qui expliquerait le montant (indicatif) | Carte « Litrages possibles », une ligne par carburant, ordre fixe du catalogue | « SP95 ≈ 1 008 L » et « saisi 1 800 L » |
| « un carburant à la fois (indicatif) » | Consigne de la carte | « Un seul carburant à la fois. » |
| « À vérifier sur le ticket pupitre. » | Consigne de la carte | « Vérifiez le ticket pupitre. » (même consigne, à l'impératif, comme demandé) |
| « (indicatif) » | Le mot « possibles » du titre porte l'idée : ce sont des litrages possibles, pas un constat | voir Q2 |
| Prix de vente utilisés : Gasoil 1,700 €/L, actif depuis le 01/12/2026 ; SP95 … | Pied de la carte | « Tarifs en vigueur depuis le 01/12/2026 : GO 1,700 €/L · SP95 1,950 €/L », ou une ligne par carburant si les dates diffèrent |
| « actif depuis le » (date d'effet du tarif) | « en vigueur depuis le » | même date, même sens, formulé comme le gérant l'a demandé |
| « le plus proche du saisi d'abord » (ordre implicite du moteur) | Supprimé comme message : ordre fixe du catalogue | c'est le seul « retrait », et il est voulu : une suggestion non fondée |

Chaque ligne a une destination. Le mot « (indicatif) » est absorbé par « possibles » (Q2).

## 4. Textes exacts (écriture naturelle)

Libellés des cartes : « Attendu », « Saisi », « Écart ». Titre de la carte de litrage : « Litrages possibles ». Consigne : « Un seul carburant à la fois. Vérifiez le ticket pupitre. » Pied : « Tarifs en vigueur depuis le … ». Nom du bouton ⓘ pour les lecteurs d'écran : « Pourquoi cette alerte : voir le seuil ». Phrase du seuil : « Alerte au-delà de 200,25 € (5 % du montant saisi, 100 € au minimum). » Aucun tiret long, virgule décimale, espaces ordinaires.

## 5. Les exemples de la maquette viennent du vrai moteur

Script jetable, **non versionné** (scratchpad de la session) : `gen_dc2.js`. Il charge `nexus-verify-moteur.js` de `production` (au `13edc267`), appelle `controlerCoherenceLitrageMontant` pour chaque exemple, lit les textes dans la sortie (`detail`, `phrase`, `texte`), et écrit la maquette. Il arrête avec une erreur si l'état rendu n'est pas celui attendu. Aucune règle du moteur n'est modifiée ; la maquette ne contient aucun montant ou litrage tapé à la main.

Entrées utilisées (litres en L, montant piste en €, prix en €/L : Gasoil 1,700, SP95 1,950, GNR 1,350 ; date du quart 2026-12-20) :

| Exemple | Litres Gasoil / SP95 / GNR | Montant piste | Dates d'effet des tarifs (Gasoil, SP95, GNR) | État rendu par le moteur |
| --- | --- | --- | --- | --- |
| Deux carburants (cadres 0 à 5) | 1 200 / 1 800 / 0 | 4 005 | 01/12/2026 pour les trois | alerte : attendu 5 550,00 €, écart −1 545,00 € (−38,6 %), seuil 200,25 €, SP95 ≈ 1 008 L, Gasoil ≈ 291 L |
| Trois carburants (cadre 3) | 1 200 / 1 800 / 600 | 5 800 | 01/12/2026, 05/12/2026, 01/11/2026 | alerte : attendu 6 360,00 €, écart −560,00 € (−9,7 %), seuil 290,00 €, SP95 ≈ 1 513 L, Gasoil ≈ 871 L, GNR ≈ 185 L : **trois litrages positifs** |
| Cohérent (cadre 6) | 1 200 / 1 800 / 0 | 5 550 | 01/12/2026 | « Montant et litrages cohérents. » |
| Impossible (cadre 6) | 1 200 / 1 800 / 0 | 4 005 | tarifs non lus (`tarifsErreur`) | « Comparaison impossible : les tarifs n'ont pas pu être lus. Vous pouvez enregistrer. » |

Pourquoi 5 800 € pour le cas à trois carburants : un litrage indicatif est positif quand le montant saisi dépasse la somme des deux autres carburants (Gasoil : plus de 4 320 €, SP95 : plus de 2 850 €, GNR : plus de 5 550 €), et l'alerte exige un écart supérieur à 5 % du saisi. 5 800 € satisfait les deux. (La première version de la maquette affichait pour trois carburants les litrages du cas à deux : faute corrigée par cette génération.) Avec 4 005 € saisis, le moteur rend un seul litrage possible, SP95 ≈ 592 L, ce que la section 7 teste.

## 6. Accessibilité du ⓘ (tactile et clavier)

- Un vrai `<button type="button">` : Entrée et espace l'activent au clavier, le toucher l'active sur mobile, il est dans l'ordre de tabulation.
- `aria-expanded` vrai ou faux et `aria-controls` vers la phrase du seuil, qui est `hidden` tant que le bouton est fermé.
- Pas d'infobulle `title` (invisible au toucher) et pas de panneau `position:fixed` (coupé par Safari, voir #690). La phrase s'affiche en ligne sous les cartes.
- Zone de 44 × 44 px autour d'une icône de 18 px. Anneau de focus visible, `outline` 2 px.
- Échap referme la phrase (à ajouter au code, testé).
- Le bloc garde `role="status" aria-live="polite"`. La phrase du seuil, ouverte par l'utilisateur, ne déclenche pas d'annonce : le bloc n'est pas re-rendu à l'ouverture.

## 7. Tests à mettre à jour dans le lot de code (listés, non écrits)

Fichier : `test_verify_coherence_litrage_montant_20261229.js` et `..._playwright_20261229.js`. Mêmes valeurs (5 550,00 €, 4 005,00 €, −1 545,00 €, 38,6 %, 200,25 €, 1 008 L, 291 L, 1,700 et 1,950 €/L), nouvelle structure : le moteur rend un objet `cartes` (attendu, saisi, écart avec son pourcentage et son sens, seuil, litrages, prix et dates) à la place du tableau de phrases `detail`. Les montants en centimes déjà rendus (`montantAttenduCts`, `montantSaisiCts`, `ecartCts`, `seuilCts`) restent.

Test existant à réécrire : le cas « 11 litrage non corrigé : alerte, SP95 en tête » (ligne 94 du fichier de test) épingle aujourd'hui l'ordre par proximité. Il devient « SP95 présent, 800 L à 1 L près », sans notion de tête. Le cas 12 (litrage négatif écarté) reste.

Un cas et un mutant par carte, un mutant par cas :

| Carte | Cas | Mutant |
| --- | --- | --- |
| Attendu | montant attendu en centimes, formaté en euros | affiche le saisi à la place |
| Saisi | montant saisi | affiche l'attendu à la place |
| Écart | signe moins puis plus (écart négatif et positif) | signe inversé |
| Écart | pourcentage calculé sur le montant saisi | pourcentage sur l'attendu |
| ⓘ et seuil | phrase du seuil avec 5 % et 100 € ; plancher qui l'emporte | seuil codé en dur dans le rendu |
| Litrages possibles | une ligne par carburant dont le litrage est positif ; le cas à trois carburants (5 800 €) rend trois lignes | GNR toujours listé, ou jamais |
| Litrages possibles | un seul litrage possible (4 005 € saisis, trois carburants) : une seule ligne, SP95 ≈ 592 L | litrage négatif affiché |
| **Litrages possibles, ordre neutre** | **même ordre Gasoil, SP95, GNR pour des entrées où la proximité donnerait trois ordres différents (écarts choisis pour que chaque carburant soit tour à tour le plus proche du saisi)** | **retour au tri par proximité : le test rougit** |
| Litrages possibles | titre « Litrages possibles » et consigne « Un seul carburant à la fois. Vérifiez le ticket pupitre. » | consigne supprimée, ou « le plus probable » réintroduit |
| Tarifs | une seule date : « Tarifs en vigueur depuis le … : » ; dates différentes : une ligne par carburant | toujours une seule ligne |
| Tarifs | abréviation GO, SP95, GNR | « Gasoil » en toutes lettres |
| Rendu | cartes dans l'ordre Attendu, Saisi, Écart ; seuil `hidden` par défaut | seuil visible par défaut |
| Rendu | `aria-expanded`, `aria-controls` du ⓘ ; bouton de 44 px (Playwright) | `aria-controls` retiré |
| Bascule | Échap referme le seuil | Échap sans effet |
| Génération de la maquette | un test compare les textes de la maquette versionnée aux textes rendus par le moteur pour les entrées de la section 5 (le même script d'entrées, rejoué dans le test) | une valeur de la maquette modifiée à la main : le test rougit |

Non-régression : le bloc replié (titre, phrase, consigne, lien) est testé à l'identique, le lien reste `aria-expanded="false"` et le détail `hidden` par défaut. Les mesures Playwright de la maquette (hauteur, 44 px, contraste, débordement) sont refaites sur le vrai bloc. Les épreuves de versions (`?v=`) imposent un nouveau `?v=` sur toutes les pages qui chargent `nexus-verify-moteur.js`.

## 8. Mesures de la maquette (Playwright, Chromium sans écran, polices de repli, Nuit seulement)

Cadres : 0 avant, 1 à 6 après (390 px replié, 390 px déplié deux carburants, 390 px trois carburants ⓘ ouvert, 1 280 px, panneau de validation, états cohérent et impossible). Verify n'a pas de thème Jour (`:root` l.20 à 33), donc Nuit seulement.

| Critère | Résultat |
| --- | --- |
| Détail dans une hauteur d'écran à 390 px | Oui : deux carburants, bloc entier déplié 396,7 px (détail seul 240,2 px) pour un écran de 844 px. **Trois carburants, trois dates, ⓘ ouvert : bloc 506,2 px (détail 349,7 px)**, soit 60 % de l'écran. À 1 280 px (colonne de 460 px) : 431,2 px |
| Aucun paragraphe de plus de deux lignes | Oui, tous cadres. Avant : un paragraphe de 5 lignes et un de 3 |
| Cibles tactiles | Lien 208 × 44 px, bouton ⓘ 44 × 44 px |
| Contraste minimal | 5,78 (cartes et libellés). Bloc replié 6,55 (inchangé) |
| Police minimale | 11 px (inchangé) |
| Débordement horizontal | Aucun, ni dans le bloc ni sur la page |
| Hauteur par rapport à l'actuel | **Plus haut, pas plus bas** : cadre 0 (avant) 371 px, cadre 3 (après) 396,7 px à 390 px, deux carburants. Le texte diminue, pas la hauteur : chaque carte ajoute marge et cadre. Le gain est de lisibilité, pas de place |

## 9. Questions ouvertes, avec recommandation

- **Q1. Sens de l'écart.** La carte montre « −1 545,00 € » : le signe seul porte le sens. Recommandation : garder, car la phrase du bloc replié (« inférieur de », « supérieur de ») est juste au-dessus.
- **Q2. « (indicatif) » disparaît du libellé.** « Litrages possibles » dit déjà que ce sont des hypothèses, et « Vérifiez le ticket pupitre » dit quoi faire. Recommandation : accepter.
- **Q3. Abréviation « GO ».** Le détail dit « Gasoil » dans la carte de litrage et « GO » dans la ligne de tarifs. `NOM_CARBURANT_COURT` existe dans `nexus-carburant-moteur.js` (l.287, exporté l.1722). Recommandation : abréger seulement dans la ligne de tarifs, et ajouter un champ `court` à `CARBURANTS_COHERENCE` plutôt que de charger le moteur carburant dans Verify.
- **Q4. Ordre fixe Gasoil, SP95, GNR.** C'est l'ordre du catalogue du moteur, déjà celui des champs de saisie. Recommandation : le garder, il est connu de l'utilisateur et ne dépend d'aucun résultat.
- **Q5. Suppression du tri de l.759.** Le tri est un ordre d'affichage, pas une règle de calcul, mais il est dans le moteur. Je demande confirmation que le lot de code peut le retirer (le litrage et le filtre positif restent identiques). Sinon le rendu pourrait retrier, au prix d'un moteur qui garde un ordre que l'écran n'utilise pas.
- **Q6. Pied de la carte de litrage pour les tarifs.** Dans la carte, pour le contraste (section 2, point 4).

## 10. VÉRIFIÉ, DÉCLARÉ, ce que je n'ai pas pu prouver

**VÉRIFIÉ** (lu ou exécuté) : les lignes de la section 1 ; l'existence de `NOM_CARBURANT_COURT` ; le tri de l.759 ; les deux conteneurs partagent la même fonction de rendu ; **chaque exemple de la maquette est la sortie du moteur de production, appelé par un script** (section 5) ; les mesures de la section 8.

**DÉCLARÉ** (non prouvé par le dépôt) :
- La largeur utile du bloc à 390 px dans la vraie page : la maquette suppose une colonne avec 16 px de marge de chaque côté. Les cartes mesurent alors 95 px. À re-mesurer sur le vrai bloc dans le lot de code.
- Chromium sans écran a mesuré avec les polices de repli (même chasse, 0,6 em) : un rendu réel peut différer de quelques pixels.
- Aucun essai sur un vrai téléphone ni avec un lecteur d'écran : le comportement tactile et vocal du ⓘ est décrit, pas essayé.
- Le plus grand montant testé est à cinq chiffres avec centimes. Un montant à six chiffres n'a pas été essayé et pourrait déborder la carte Écart à 390 px.
- Le script qui génère la maquette n'est pas versionné : la reproductibilité repose sur les entrées de la section 5 et sur le test de génération prévu en section 7.
