# Fiche de conception : Pulse (Accueil), Reveal et chargement différé

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1, section 11 « Mouvement », vague V2 (Accueil). Skill `nexus-design-experience` chargé. Lot 6 de la série du 14/12/2026 (Guardian, 7696425018). Fiche avant code : rien n'est écrit tant qu'elle n'est pas relue.

Lot de présentation : aucun calcul, droit ni isolation multisite modifié. Les valeurs affichées restent celles des moteurs.

1. **Utilisateur cible** : manager et gérant (Pulse en gestion). L'employé garde l'accueil actuel, sans changement de comportement ; il reçoit seulement le squelette et la révélation communs.
2. **Besoin principal** : voir l'état de la station et ce qui demande une action dès le premier écran, sans page vide ni saut de mise en page pendant que le reste se charge.
3. **Trois informations à comprendre en premier** : la synthèse de la station, mes priorités du jour, la fraîcheur des données (bandeau).
4. **Actions possibles** : ouvrir une priorité (destination réelle déjà câblée), ouvrir un axe, ouvrir une carte du Pilotage. Aucune action ajoutée, aucune retirée.
5. **Canevas** : accueil existant, blocs inchangés (A identité = bandeau ; B synthèse = synthèse et axes ; C Conseiller = priorités ; D navigation = Pilotage ; E détails = Opérations en cours). Aucun bloc écarté ni ajouté.
6. **Composants réutilisés** (modèle : Brief, lot CH-1, `NEXUS-Brief-v1.html`) : `nexus-mouvement.css` (déjà chargé par l'accueil), `nexus-skeleton.css` et `nexus-skeleton.js` (états `wait`, `loading`, `ready`, `partial`, `refresh`, `error`, `empty`, `unavailable`), `nexus-reveal.js` (apparition des sections, compteurs, jauges), `nexus-mesure-reveal.js` (instrument). Aucune animation écrite à la main dans la page.
7. **Réservé aux détails** : sources, méthodes et historiques restent dans leurs pages (Tempo, Carburants, Produits...) ; rien n'est supprimé de l'accueil, rien ne monte.
8. **Premier écran à 375 × 812 et 1280 × 800** : bandeau (identité, date, fraîcheur), synthèse, mes priorités. Les squelettes y ont déjà la forme finale (mêmes hauteurs que le contenu, `min-height` posé par section), donc le décalage de mise en page reste à 0 quand les données arrivent.
9. **États** (par section, `nexus-skeleton.js`) : chargement (squelette dès le premier rendu, balayage après 300 ms), prêt, partiel (une source en échec : la section dit laquelle, les autres restent), aucune donnée, erreur avec « Réessayer », donnée non fiable (libellés neutres du composant : ils constatent, n'expliquent pas). Jamais de zéro affiché à la place d'une valeur non lue.
10. **Exceptions à la charte et leur raison** : aucune prévue. Les alertes critiques et la ligne d'état ne sont jamais animées (règle 2) ; elles apparaissent sans mouvement.

## Ce qui change, section par section

| Section | Aujourd'hui | Après |
|---|---|---|
| Bandeau (`#pulseBandeau`) | rendu avec la page | inchangé, sans mouvement (il est déjà là au premier rendu) |
| Synthèse et axes (`#entrepriseSynthese`, `#entrepriseAxes`) | texte « Analyse en cours… » puis tout d'un coup | squelette à la forme finale, puis révélation 600 ms ; chiffres et jauges d'un axe conduits par la même boucle (règles 2b et 4) |
| Mes priorités (`#entreprisePriorites`) | « Analyse en cours… » | lignes squelette (trois), puis les lignes réelles ; les priorités critiques sans animation |
| Pilotage (`#pulsePilotage`) | construit avant toute lecture | inchangé (voir « Pilotage : pas différé » plus bas) |
| Opérations en cours (`#entrepriseReprise`) | attend les trois reprises avant d'apparaître | bloc à squelette tant que les reprises (FDJ, inventaire, tournées) ne sont pas lues ; apparaît ensuite ou disparaît s'il n'y a rien |

## Chargement différé : fiche complétée après la décision de Guardian (7697048015)

**Option A retenue** : Tempo reste dans le premier lot et part en premier ; « Opérations en cours » passe en différé (Pilotage : un écart motivé, voir plus bas) ; Marge+ et candidats Produits : voir ci-dessous.

- **Tempo** : lancé avant même la lecture du fuseau de la station (c'est la lecture la plus longue : tout l'historique de `audits_caisse`), puis attendu avec le premier lot. Aucune valeur provisoire, aucun texte nouveau.
- **Opérations en cours à la station** (trois lectures : brouillons FDJ, inventaires en cours, tournées) : retirées du premier lot. Lues après la révélation du premier écran, avec les mêmes lectures, la même construction (`NexusPulseReprise.construireReprise`) et le même rendu. Pendant la lecture : une ligne squelette. Sans opération en cours, le bloc se referme comme avant ; une lecture en échec est dite « indisponible », jamais « rien à reprendre ».
- **Marge+ et candidats Produits : restent dans le premier lot, et voici pourquoi.** Demandé par Guardian : « si Marge+ et les candidats Produits ne sont pas dans le premier écran, chargez-les après la synthèse ». Ils y sont : les facteurs de l'indice et les candidats alimentent la synthèse et les axes (`construireEtatsDomaines` reçoit `facteurs` et `margePlusResultat`), et le nombre de décisions du Conseiller entre dans « Mes priorités » (`nbDecisions`). Les différer ferait afficher une synthèse provisoire puis corrigée : c'est l'option C écartée. Ils restent donc en premier, et partagent les neuf pages de `products` depuis #561.
- **Pilotage : pas différé, écart avec la fiche d'origine.** Le Pilotage est construit depuis le registre de navigation, sans aucune lecture réseau, avant que la première requête parte. Le reporter n'économise aucune requête et, en vue bureau, il occupe une rangée fixe de la grille : le faire apparaître plus tard créerait un décalage de mise en page, que la règle 7 interdit (décalage 0). Il reste donc construit comme avant, hors du chemin des lectures. Si Guardian préfère le différer quand même, c'est une ligne à changer, mais je ne le recommande pas.
- **Compteurs et jauges (règles 2, 2b, 4)** : la page d'accueil n'a aucun chiffre isolé conduit par un compteur ni de jauge : les nombres sont dans des phrases (synthèse, priorités). Rien à animer, donc aucun mouvement de compteur n'est ajouté ; l'apparition des sections (règle 3) vient du composant.

## Squelette posé au premier rendu
La carte « Votre entreprise aujourd'hui » est une section `nsk-sec` à l'état `wait` dès le HTML : synthèse (fantôme de paragraphe), six fantômes d'axes, trois fantômes de priorités, tous de la même forme que le contenu final. Le nombre d'axes réel dépend des secteurs du site : un site à moins ou plus de six axes déplace légèrement la suite ; c'est le seul décalage connu, à mesurer. Le composant pose l'état « prêt » une seule fois, quand le premier lot est rendu ; une erreur du premier lot pose l'état erreur avec « Réessayer » (rechargement de la page), jamais un squelette éternel.

## Requêtes avant la première synthèse
Le rapport `?diag=perf` porte maintenant le jalon `nexus:pulse-synthese` et la valeur `requetesAvantSynthese` (nombre de requêtes parties à l'instant où la synthèse est rendue). Avant la PR, la synthèse attendait aussi les trois reprises : ces requêtes (une par table, soit trois) ne partent plus avant elle. Le nombre exact se lit dans le rapport sur la même page avant et après ; je ne peux pas l'exécuter ici.

## Mesure (règle 7)
`nexus-mesure-reveal.js` avant et après, sur la même page, même viewport (375 et 1280 px), Jour et Nuit : première structure peinte ≤ 200 ms après `responseEnd`, indicateur révélé < 1 s, décalage de mise en page 0, aucune tâche longue ajoutée, moins de 600 ms ajoutées à la page complète. Rapport de `test_charte_interface.js` joint à la PR. Je ne peux mesurer ni voir un écran réel : les mesures et la recette visuelle (captures Jour et Nuit, mouvement réduit) reviennent à Guardian ; mes épreuves portent sur la structure (squelette présent au premier rendu, états posés, un seul mécanisme de mouvement par indicateur, aucune animation écrite à la main, mouvement réduit respecté, valeurs identiques aux moteurs).

## Épreuves prévues
Non-régression des valeurs affichées (synthèse, priorités, opérations en cours) avant et après ; chaque cible cliquable conserve sa destination ; aucune couleur en dur, aucun emoji d'état ; squelettes à la forme finale (hauteurs) ; états erreur, vide et partiel par section ; mouvement réduit.

## Compte rendu attendu à l'annonce de la tête
Référentiel et version ; composants réutilisés (ci-dessus) ; composants nouveaux : aucun prévu ; exceptions : aucune prévue ; états gérés : chargement, prêt, partiel, aucune donnée, erreur, non fiable.
