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
| Pilotage (`#pulsePilotage`) | construit avec les données | construit à l'entrée de l'écran (il est hors du premier écran, sa construction ne dépend d'aucune lecture) |
| Opérations en cours (`#entrepriseReprise`) | attend les trois reprises avant d'apparaître | bloc à squelette tant que les reprises (FDJ, inventaire, tournées) ne sont pas lues ; apparaît ensuite ou disparaît s'il n'y a rien |

## Chargement différé : ce qui part en second, et ce qui reste en premier

Aujourd'hui, un seul `Promise.all` de vingt et une lectures, puis un seul rendu : le premier écran attend la plus lente.
- **Premier lot** (bandeau, synthèse, priorités) : tout ce dont dépendent la synthèse et la liste de priorités, c'est-à-dire les facteurs de l'indice, Marge+, les candidats du Conseiller, les contrôles, le radar, le statut carburants, les alertes FDJ et d'inventaire, les rappels, les missions et les alertes.
- **Second lot, sans effet sur le premier écran** : Opérations en cours (les trois reprises) et Pilotage (aucune donnée, construit à l'entrée de l'écran).
- **Tempo : décision attendue de Guardian.** Le constat Tempo (lecture de tout l'historique de `audits_caisse`) alimente l'axe Opérations, donc la synthèse, et la description de la carte Tempo du Pilotage. Le différer pose une règle d'affichage qui n'existe pas encore : que montre la synthèse tant que l'axe Opérations n'est pas mesuré ? Trois options, aucune ne change un calcul :
  - **A (recommandée)** : Tempo reste dans le premier lot mais part en premier (il est la lecture la plus longue) ; seuls Opérations en cours et Pilotage passent en différé. Aucune valeur provisoire, aucun texte nouveau. Gain borné.
  - **B** : l'axe Opérations reste en squelette (« mesure en cours ») et la synthèse attend ; la liste de priorités ne dépend pas de Tempo et part seule. Demande de valider le comportement de la synthèse (elle apparaît plus tard que les priorités).
  - **C** : synthèse sur les axes déjà mesurés, avec le nombre d'axes mesurés dit en clair. Demande un nouveau libellé et une règle de doctrine (une valeur provisoire) ; non recommandée.
  Je ne code aucune des trois avant votre choix.

## Mesure (règle 7)
`nexus-mesure-reveal.js` avant et après, sur la même page, même viewport (375 et 1280 px), Jour et Nuit : première structure peinte ≤ 200 ms après `responseEnd`, indicateur révélé < 1 s, décalage de mise en page 0, aucune tâche longue ajoutée, moins de 600 ms ajoutées à la page complète. Rapport de `test_charte_interface.js` joint à la PR. Je ne peux mesurer ni voir un écran réel : les mesures et la recette visuelle (captures Jour et Nuit, mouvement réduit) reviennent à Guardian ; mes épreuves portent sur la structure (squelette présent au premier rendu, états posés, un seul mécanisme de mouvement par indicateur, aucune animation écrite à la main, mouvement réduit respecté, valeurs identiques aux moteurs).

## Épreuves prévues
Non-régression des valeurs affichées (synthèse, priorités, opérations en cours) avant et après ; chaque cible cliquable conserve sa destination ; aucune couleur en dur, aucun emoji d'état ; squelettes à la forme finale (hauteurs) ; états erreur, vide et partiel par section ; mouvement réduit.

## Compte rendu attendu à l'annonce de la tête
Référentiel et version ; composants réutilisés (ci-dessus) ; composants nouveaux : aucun prévu ; exceptions : aucune prévue ; états gérés : chargement, prêt, partiel, aucune donnée, erreur, non fiable.
