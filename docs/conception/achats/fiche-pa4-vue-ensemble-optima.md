# Fiche de conception PA-4 : Optima, vue d'ensemble (lots A et B du cahier du gérant)

**Révision 2, après acceptation de Guardian (comm. 7769198220, #409)** : réponses Q1 à Q5 intégrées (section 15) et cinq ajustements intégrés (carte 3, tableau mobile, Couvert/Partiel, stockage, bloc prioritaire). Aucun code PA-4 avant la fusion de PA-2b.

Sources : cahier du gérant (#409, comm. 7768914619) et consigne de Guardian (comm. 7768930257). Référentiel : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 7, 11, 12.1 à 12.10). Skill : `nexus-design-experience`. Fiche seulement : aucun code, aucune migration, aucune lecture de base, valeurs fictives (« Station exemple », « Référence fictive 07 »). Les nombres cités ci-dessous sont des illustrations du cahier : ils ne sont jamais écrits dans un composant, ils viennent du moteur ou du jeu fictif généré.

Ordre de livraison fixé par Guardian : PA-2b (moteur, par l'autre agent) d'abord, PA-4 (cette page) ensuite, PA-3 (branchement) après. Cette fiche **cite** les sorties de PA-2b (`agregerCommandes`, autonomie globale) et ne les redéfinit pas.

## 1. Ce que la fiche décide, en une page

1. La zone de contexte devient une ligne compacte : station (lue dans la configuration du site), période, catégorie, dernière actualisation, fiabilité générale, une seule mention de délai (« Délai fournisseur supposé de N jours ⓘ » ou « Délais variables »).
2. Les quatre cartes sont quatre dimensions distinctes : Rentabilité, Immobilisation, Financement, Rotation. Le titre « Quatre indicateurs, quatre dimensions » disparaît.
3. Le bloc prioritaire montre trois chiffres et deux phrases au plus, construites dans la page à partir de champs structurés, avec deux actions.
4. Le graphique prend environ 65 % de la largeur en bureau, une synthèse économique environ 35 %. Graphique, synthèse et action portent sur **une seule référence**, par défaut la référence prioritaire.
5. Le tableau devient compact, gagne la colonne « Marge période », range les données manquantes en une ligne avec motif synthétique, sépare situation et fiabilité.
6. Cinq filtres rapides seulement (A5). Couleurs : vert, ambre, gris, jamais de rouge (A6).
7. Trois niveaux de lecture ; niveau 2 lu dans le `VOCABULAIRE` du moteur (réponse Q5), niveau 3 lu dans la sortie du moteur.
8. Performance mesurée sur 10, 100, 1 000 et 3 000 références générées ; rendu progressif au-delà de 200 lignes ; zéro requête par référence.
9. Dette PA-1b : la cible de `.retour` est réduite au libellé (au moins 44 px de haut).

## 2. Fiche au format du référentiel (section 7)

| Point | Réponse |
|---|---|
| Fonction de la page | Dire en moins de dix secondes ce que l'assortiment rapporte, ce qui est immobilisé, si les achats sont couverts, à quelle vitesse le stock s'écoule, quelle référence examiner. |
| Utilisateurs | Gérant et créateur seulement pendant la phase fictive (inchangé). |
| Canevas | Page de synthèse gérant : A identité (en-tête photo, inchangé) + contexte, B synthèse (quatre cartes, bloc prioritaire), E détails et preuves (graphique, tableau, niveau 3). Pas de bloc Conseiller (aucune règle validée). |
| Premier écran | À 375 x 812 et 1280 x 800 : contexte, quatre cartes, bloc prioritaire visibles sans défiler au bureau ; au mobile : contexte, cartes (2 x 2), début du bloc prioritaire. |
| Composants réutilisés | `nx-entete--grand`, `.carte-op`, `montantHtml` (`nexus-montant.js/.css`), Reveal (`nexus-reveal.js`, `nsk-*`), `nexus-mesure.js`, `NexusAchatsMoteur`, `.retour` (Tempo), pastilles d'état existantes de la page. |
| Composants nouveaux | Sélecteur de référence avec recherche (combobox), synthèse économique, ligne compacte de données manquantes, filtres rapides en pastilles, rendu progressif du tableau. Aucun n'introduit de couleur en dur ni de typographie locale. |
| États | Mesuré, Estimé, Simulé, Non disponible, sur chaque valeur ; chargement (squelette), vide (aucune référence), erreur de chargement du jeu, périmètre sans référence exploitable pour le graphique. |
| Hors périmètre | Onglets Assortiment et Simulateur (recette complémentaire du gérant), branchement aux données réelles (PA-3), nouvelles formules (PA-2b). |

## 3. Zone de contexte

Une carte `.carte-op` sur une ou deux lignes.

```
Station exemple · Décembre 2026 · Toutes les catégories
Dernière actualisation le 15/12/2026 · Données estimées · Délai fournisseur supposé de 30 jours ⓘ
```

| Élément | Source | Règle |
|---|---|---|
| Station | **En PA-4 : le nom vient du jeu fictif** (« Station exemple »), aucune lecture de base. La page ne porte qu'une fonction d'affichage `afficherStation(nom)` qui reçoit le nom en paramètre. **La lecture réelle est faite en PA-3** (`sites.nom_entreprise` filtré sur `employee.site_id`, comme l'accueil, avec épreuve de non-contamination, y compris pour le créateur). | **Aucune chaîne de station en dur** dans `NEXUS-Achats-v1.html`, le moteur ni le jeu hors « Station exemple ». Repli si le nom est absent : l'identifiant du site courant, jamais le nom d'un autre site (même règle que l'accueil). Une seule lecture, pas une par référence. |
| Période, catégorie | Sélecteurs du jeu (restent directement accessibles). | Inchangé. |
| Dernière actualisation | Champ du jeu fictif (date). Au branchement : date de la mesure. | Format jj/mm/aaaa. |
| Fiabilité générale | La moins fiable des entrées agrégées, lue dans la sortie de `agregerCommandes` (champ `fiabilite`). | Pastille unique, pas répétée dans les cartes quand elle est identique (règle de cellule existante : pastille seulement si elle diffère de la fiabilité générale). |
| Délai fournisseur | Pour chaque référence : `echeance_fournisseur.delai_jours` et `.delai_suppose` de `analyserCommande`. Le périmètre est « commun » si toutes les références ont la même valeur. | Commun : « Délai fournisseur supposé de N jours ⓘ » (ou « de N jours » sans « supposé » si `delai_suppose` est faux pour toutes). Différent : « Délais variables ⓘ », avec le détail (liste référence, délai, supposé ou saisi) dans la bulle ou un panneau à la demande. Le jeu fictif contient un cas à délais variables (A7). La bulle reprend le texte actuel de l'icône (i) ; il migrera vers `nexus-definitions.js` au lot R5. |
| Bandeau « Données fictives » | Inchangé, conservé pendant toute la démonstration. | |

Les mentions « Estimé », « Hypothèse », « Délai fournisseur supposé de 30 jours » ne se répètent plus dans les cartes : elles passent au niveau 2 (section 9).

## 4. Les quatre cartes

Grille interne commune : une carte = `libellé (1 à 2 lignes, zone de hauteur réservée)` / `valeur principale` / `information secondaire`, avec les lignes de la grille CSS (`grid-template-rows` partagées par `subgrid` ou lignes de hauteur égale) pour que les chiffres restent sur une même ligne de base même quand un libellé passe sur deux lignes. L'icône (i) occupe la même cellule dans les quatre cartes. Hauteur homogène par rangée ; 4 colonnes au-delà de 1100 px, 2 x 2 de 600 à 1100 px, 2 x 2 compact en mobile (jamais de défilement horizontal).

Chiffres : `montantHtml` pour tout montant (centimes réduits, toujours présents) ; pourcentages et durées en Plex Sans à chiffres tabulaires, même graisse que les montants (12.1).

| # | Dimension | Libellé | Valeur principale | Information secondaire | Champ moteur (cité, non redéfini) |
|---|---|---|---|---|---|
| 1 | Rentabilité | Marge brute HT | `marge_brute` de `agregerCommandes`, au centime | « Sur la période » | `agregerCommandes(...).marge_brute` (somme des `margeRealisee`, A3), avec fiabilité et exclusions comptées (Q1). La page ne somme rien. |
| 2 | Immobilisation | Valeur du stock HT | `valeur_stock` de `agregerCommandes` | « Au coût d'achat » ; la mention « dont X € sans vente sur la période » (`valeur_stock_sans_vente`) est au niveau 2, pas une seconde ligne | `agregerCommandes(...).valeur_stock` et `.valeur_stock_sans_vente` (Q1). |
| 3 | Financement | Couverture des achats | `couverture_globale` (%) | **Une seule ligne secondaire** : « Besoin cumulé : X € ⓘ » (`besoin_cumule`). Le « Solde commercial après compensation » (`solde_apres_compensation`) et la phrase de compensation passent aux niveaux 2 (bulle) et 3 (« Voir le calcul »). | `agregerCommandes(...).couverture_globale`, `.besoin_cumule`, `.solde_apres_compensation` (A1). Libellés arbitrés : « Besoin cumulé à couvrir », « Solde commercial après compensation ». Aucun ne parle de trésorerie. |
| 4 | Rotation | Autonomie du stock | `autonomie_globale` en jours | « Ventes sur 30 jours » (rythme retenu : la fenêtre réelle si plus courte) | Sortie d'autonomie globale de PA-2b (A2). `non_disponible` avec motif (`historique_insuffisant`, `aucune_vente_observee`) : la carte affiche « Non disponible » et la phrase du motif lue dans `LIBELLES_MOTIFS`, jamais 0. |

Phrase de la section 8 du cahier (acceptée par Guardian), affichée au niveau 2 de la carte 3 (bulle) et reprise au niveau 3, valeurs prises dans les champs structurés : « Les ventes couvriraient globalement vos achats. Certaines références présentent néanmoins un montant cumulé de {besoin_cumule} restant à couvrir avant compensation par les excédents des autres produits. » Elle n'apparaît que si le moteur dit « couvert » (`achat_couvert_par_les_ventes` vrai) et `besoin_cumule > 0` ; sinon aucune phrase. **La page ne compare jamais un pourcentage à 100** : le statut est lu dans le champ du moteur, y compris pour la couleur de la carte 3, les filtres et la colonne Situation. Un mutant `>= 100` écrit dans la page doit être tué.

Distinction à tenir dans les définitions : couverture commerciale globale, somme des besoins individuels positifs, solde après compensation, trésorerie disponible (qu'Optima ne connaît pas : aucune carte ne la présente, aucune bulle ne la laisse croire).

Couleurs : valeur de la carte 3 en vert quand le moteur dit « couvert » (`achat_couvert_par_les_ventes`), en ambre sinon (A6) ; les trois autres valeurs en couleur neutre ; aucune carte entière colorée, aucune bordure latérale.

## 5. Bloc prioritaire « À examiner en priorité »

Règle de sélection inchangée (A4) : la plus forte valeur immobilisée parmi les références dont le prix d'achat est connu. Qualification unique : « À examiner ». Aucun « surstock », « risque », « opportunité » ni « anomalie » (aucune règle validée).

Disposition bureau : une carte horizontale compacte : désignation à gauche, trois valeurs (Valeur immobilisée, Autonomie, Couverture estimée) au centre, deux phrases puis deux actions à droite. Mobile : désignation, trois valeurs sur une ligne (ou 3 x 1 à 320 px), phrases, actions empilées pleine largeur (44 px de haut au moins).

| Élément | Champ moteur |
|---|---|
| Valeur immobilisée | `valeur_stock` de la référence (`valeurStock`). |
| Autonomie | `couvertureStock(...)` de la référence, unité jours (même fonction que la table). |
| Couverture estimée | `taux_autofinancement` de `analyserCommande` pour la livraison de la référence, avec sa fiabilité. |

Phrases (deux au plus, construites dans la page à partir des champs structurés, jamais d'une phrase du moteur) :
1. « Le stock couvre environ {jours} jours de ventes. » (`couvertureStock.valeur`, arrondie par la page seulement à l'affichage.)
2. « Les ventes prévues couvriraient {taux} % de l'achat à l'échéance. » (`taux_autofinancement.valeur`.)

Pas de conversion en mois, aucun seuil implicite (« plus de trois mois » de l'exemple du cahier est écarté). Si l'un des deux champs est `non_disponible`, la phrase correspondante est remplacée par le motif du moteur (`LIBELLES_MOTIFS`), pas supprimée en silence.

Actions : « Examiner la référence » : sélectionne la référence dans le graphique et ouvre sa ligne de tableau. La période et la catégorie sont conservées. **Si un filtre actif masque la ligne, le filtre repasse à « Toutes les références » et l'interface le dit** (« Filtre retiré pour afficher la référence », annoncé aussi aux lecteurs d'écran) ; aucune ouverture silencieuse dans le vide. « Simuler une commande » : ouvre l'onglet Simulateur avec cette référence préremplie (paramètre de navigation, pas de rechargement ; la même référence au retour). Les deux sont de vrais boutons avec destination réelle.

## 6. Graphique et synthèse économique

### 6.1 Disposition

Bureau : `grid-template-columns: minmax(0, 65fr) minmax(0, 35fr)` ; au-dessous de 1100 px la synthèse passe sous le graphique. Mobile, de haut en bas : 1 référence sélectionnée (sélecteur), 2 taux de couverture, 3 délai de couverture, 4 graphique, 5 détails économiques dépliables, 6 bouton « Simuler une commande ».

En-tête du graphique : titre « Couverture d'un achat », **sélecteur de référence** (combobox avec recherche par désignation ou code, liste filtrée, 10 résultats visibles puis défilement, utilisable au clavier, rôle `combobox` / `listbox`), mention « Réalisé » / « Projection ».

### 6.2 Une seule référence par bloc

- Un seul état `refSelectionnee` pour le bloc : graphique, synthèse, bouton de simulation et titre en dépendent.
- Défaut : la référence prioritaire si elle a une analyse de couverture exploitable (`delai_autofinancement` non « non_disponible »). Sinon la première référence exploitable, avec sa désignation écrite dans le titre.
- Changement de référence : **désignation et valeurs se remplacent dans la même passe de rendu** (un seul `innerHTML` ou une seule transaction DOM ; transition ~200 ms via `NexusReveal.Transition.vers`, jamais l'ancienne valeur sous la nouvelle désignation). La sélection survit à l'ouverture de la fiche et au retour du simulateur (état conservé dans la page ; `sessionStorage` pour le retour, **chaque lecture et chaque écriture dans un `try/catch`** : sans stockage, retour à la sélection par défaut, sans erreur).
- Aucune donnée de deux références dans un même bloc.

### 6.3 Courbes

Courbe des ventes cumulées HT réalisées, projection en pointillés, ligne horizontale du montant de l'achat, repère vertical de l'échéance fournisseur, point de couverture, valeurs au survol ou au toucher (lecture clavier : points focalisables).

Source des courbes : **`serieCouverture` de `nexus-achats-moteur.js`, livrée par PA-2b** (réponse Q2) avec des entrées qualifiées : réalisé et projection séparés, point de couverture identique à `jour_de_couverture`. Le jeu fictif porte les ventes d'entrée, jamais la courbe toute faite. Aucune série n'est calculée dans la page (12.4). L'épreuve vérifie que le point de couverture du graphique est le `jour_de_couverture` ; un point qui diverge est un mutant tué.

### 6.4 Synthèse économique : chaque ligne et son champ moteur

Toutes les lignes viennent d'un même appel `analyserCommande` : même référence, même livraison, mêmes hypothèses.

| Ligne affichée | Champ de `analyserCommande` | Remarque |
|---|---|---|
| Titre « Couverture à l'échéance » et valeur (ex. 140 %) | `taux_autofinancement` (unité %) | Vert si `achat_couvert_par_les_ventes`, ambre sinon. |
| « Achat couvert à J{n} en projection » | `delai_autofinancement.jour_de_couverture` | Champ structuré, jamais la phrase du moteur. Libellé « en projection » quand `projection` est vrai. |
| « {n} jours d'avance estimés » / « de retard » | `avance_retard.jours` et `.statut` (`couvert_avant_echeance`, `couvert_le_jour_de_l_echeance`, `couverture_apres_echeance`, `impossible_a_determiner`) | Les quatre phrases du cahier 9.6 sont déjà construites par `phraseEcheance` dans la page à partir du statut. |
| Montant de l'achat HT | `montant_net_commande` (sinon `montant_commande`) | `montantHtml`. |
| Ventes HT prévues | `ca_attribuable` | |
| Marge brute prévue | `marge_realisee` (`nature: 'projetee'`) | Libellé « prévue » tant que `nature` vaut `projetee`. |
| Stock restant prévu | `stock_residuel` (unité unités) | |
| Valeur du stock restant | `valeur_residuelle` | |
| Marge potentielle restante | `marge_potentielle` | Jamais additionnée à la marge prévue (règle du moteur). |
| Hypothèse de délai | `echeance_fournisseur.delai_suppose` | Icône (i) déjà en place. |

Données facultatives (les quatre dernières lignes) repliées derrière « Détails économiques » quand la hauteur dépasse celle du graphique ; ouverture fluide 180 ms ; en mobile toujours repliées. Un champ `non_disponible` affiche « — » avec son motif (section 8.3), jamais 0.

## 7. Tableau compact des références

Colonnes bureau : Référence (désignation lisible, tronquée avec info-bulle), Marge unitaire, **Marge période**, Autonomie, Stock HT, Couverture, Situation, Fiabilité. Chiffres alignés à droite, hauteur de ligne homogène (44 px), en-tête collant au défilement, tri par clic sur l'en-tête (`aria-sort`), recherche instantanée (champ au-dessus), détail au clic sur la ligne ou le chevron (bouton réel, 44 px), remplaçant les « Détail + » répétés. La position de défilement, la recherche, le tri, le filtre et la ligne ouverte sont conservés au retour.

| Colonne | Champ moteur |
|---|---|
| Marge unitaire | `marge_unitaire` |
| Marge période | `marge_realisee` (`margeRealisee`, A3) ; en fictif entrées du jeu (quantités vendues, prix) ; au branchement, marge de la mesure Produits si le périmètre est compatible (vérifié dans PA-3). Jamais recalculée depuis une valeur arrondie. |
| Autonomie | `couvertureStock` |
| Stock HT | `valeurStock` |
| Couverture | `taux_autofinancement` |
| Situation | Trois valeurs seulement : « Couvert », « Partiel », « Non déterminée », lues dans `achat_couvert_par_les_ventes` (jamais en comparant un pourcentage à 100). Le motif d'indisponibilité ne va ni dans Situation ni dans Fiabilité. |
| Fiabilité | fiabilité de la valeur la moins fiable de la ligne (pastille) |

### 7.0 Tableau en mobile (moins de 600 px)

Chaque référence devient une ligne de liste compacte : désignation (et motif synthétique s'il y en a un), puis deux valeurs (Stock HT et Couverture), puis un chevron. Les autres colonnes (marges, autonomie, situation, fiabilité) vont dans le détail ouvert au clic. Recherche et filtres restent disponibles ; le tri se fait par un sélecteur « Trier par » (champ et sens). Aucun défilement horizontal. Cibles de 44 px. Épreuve à 320 et 390 px (section 14).

### 7.1 Données manquantes : une ligne compacte

Le motif d'indisponibilité se lit ici, sous la désignation (pas dans les colonnes Situation ni Fiabilité) : un motif synthétique d'une ligne (« Prix d'achat manquant ⓘ »). Plusieurs manques : une qualification synthétique (« Données à compléter (3) ») ; la liste complète dans le détail ouvert au clic, où chaque manque affiche le texte du moteur (`LIBELLES_MOTIFS`). La hauteur de la ligne ne change pas.

### 7.2 Le tiret « — » reste explicite et accessible

Une valeur `non_disponible` s'affiche « — » avec un texte accessible : `<span aria-hidden="true">—</span><span class="m-sr">non disponible : {motif}</span>` (motif lu dans `LIBELLES_MOTIFS`). Jamais 0, jamais cellule vide.

### 7.3 Situation et fiabilité : deux informations

Deux champs distincts dans le modèle de la ligne (`situation`, `fiabilite`) et deux restitutions : la situation en texte (« Couvert », « Partiel », « Prix manquant »), la fiabilité en pastille des quatre états. « Couvert et estimé », « Partiel et mesuré » se lisent côte à côte ; aucune ne se déduit de l'autre.

Couleurs : vert sur la seule valeur de couverture quand le moteur dit « couvert » (`achat_couvert_par_les_ventes`), ambre sinon, gris pour l'indisponible ; jamais une ligne entière colorée (A6).

## 8. Filtres rapides (A5)

Pastilles sous la recherche, sélection unique, « Toutes les références » par défaut, compteur entre parenthèses calculé par comptage des lignes (pas une valeur du jeu).

| Filtre | Définition (existante) |
|---|---|
| Achats couverts | `achat_couvert_par_les_ventes` vrai (champ du moteur, pas une comparaison dans la page) |
| Achats partiellement couverts | `achat_couvert_par_les_ventes` faux |
| Données à compléter | au moins un champ `non_disponible` |
| Sans vente observée | motif existant (`aucune_vente_observee`) |
| Ruptures identifiées | stock nul avec des ventes |

Non créés (règle à valider, donc pas de seuil) : « Stock à examiner », Conserver, Étudier, Retrait proposé, Test, Fidélisation. Un achat couvert n'est jamais présenté comme une recommandation de conservation.

## 9. Trois niveaux de lecture

| Niveau | Contenu | Source |
|---|---|---|
| 1 Lecture immédiate | Libellé, valeur, qualification utile, information secondaire courte. | Moteur |
| 2 Compréhension | Au survol, au focus ou au toucher de (i) : définition, signification, hypothèses, limites. Zone tactile de 44 px (12.7). | Le `VOCABULAIRE` exporté par `nexus-achats-moteur.js` : les définitions d'« autonomie globale », de « besoin cumulé » et de « solde après compensation » y sont ajoutées (PA-2b), dans un format directement reprenable par le lot R5. **`nexus-definitions.js` n'est pas créé** (lot R5, sans GO). La page lit ces textes dans l'export du moteur, aucune chaîne locale. Les textes existants marqués « à migrer » restent tels quels. |
| 3 Vérification | Action « Voir le calcul » : formule, données utilisées, sources, périodes, exclusions (comptées), méthode FIFO (`LIBELLE_METHODE_FIFO`), fiabilité, date d'actualisation. | **Lu dans la sortie du moteur** (`hypotheses`, exclusions comptées de `agregerCommandes`, `libelle_methode`). Aucune formule n'est réécrite dans la page. |

## 10. Couleurs et mouvement

Cyan : interaction, sélection, information. Vert : situation favorable établie sur l'indicateur concerné (couverture >= 100 %). Ambre : à examiner ou insuffisance (couverture < 100 %). **Rouge : non utilisé** (aucune règle de risque validée). Gris : secondaire ou indisponible. Coloration discrète d'une valeur, d'une icône ou d'une pastille.

Mouvement (12.5) : Reveal existant (cinq zones, comptage sur la partie entière des montants et les pourcentages), transitions de 180 ms pour les interactions, 200 ms pour les résultats non urgents (changement de référence), ouverture fluide des détails, aucun compteur sur une urgence, aucun mouvement permanent, mouvement réduit respecté, CLS à 0 mesuré.

## 11. Performance

Générateur déterministe `genererJeuAchats(n, graine)` (fichier d'outillage de test, jamais un fichier de 3 000 lignes écrit à la main) : 10, 100, 1 000, 3 000 références, mélange fixe de cas (couvert, partiel, prix manquant, sans vente, rupture, délais variables).

- **Rendu progressif** : au plus 200 lignes dans le DOM au premier rendu ; au-delà, chargement par tranches de 200 au défilement (ou bouton « Afficher 200 de plus » au clavier). Tri et filtre opèrent sur le tableau de données, pas sur le DOM.
- **Détails** : construits à l'ouverture d'une ligne seulement ; jamais tous à l'ouverture de la page.
- **Aucune requête par référence** : épreuve qui compte les requêtes réseau (zéro après le chargement du jeu) et interdit `nexusClient.from` dans la page pour ces vues.
- **Mesures avant et après** (Playwright, processeur ralenti six fois, 12 contextes comme en 12.10) : chargement, premier rendu, filtre, tri, ouverture d'un détail, CLS. **Seuils de recette (Guardian, Q4), à 3 000 références sur le banc sans ralentissement du processeur** : premier rendu utile (contexte, cartes, bloc prioritaire) ≤ 2 s ; filtre et tri ≤ 200 ms ; ouverture d'un détail ≤ 100 ms ; changement de référence dans le graphique ≤ 200 ms ; CLS 0. **Processeur ralenti six fois : mesures rapportées, sans seuil.** **Mesure avant intervention sur la page actuelle** (jeu fictif actuel et, si possible, un jeu généré de 100 références), jointe pour comparaison.

## 12. Formats de recette (faits par Guardian ; liste des états à capturer)

Largeurs : 390, 412, 768, 1280 (MacBook Air), 1366 x 768, 1920 x 1080. Navigation latérale ouverte et réduite aux largeurs bureau. Thèmes Jour, Sombre, Auto. États : contexte avec délai commun / « Délais variables » ; carte 4 disponible et « Non disponible » ; bloc prioritaire avec les trois champs et avec un champ indisponible ; graphique (réalisé, projection, point de couverture) sur la référence prioritaire et sur une autre ; synthèse repliée / dépliée ; tableau ligne normale, ligne de données manquantes, ligne ouverte ; chaque filtre ; sélecteur ouvert avec recherche ; bulle de niveau 2 ouverte ; mouvement réduit ; jeu de 3 000 références. Mesures de géométrie par lecture du DOM (aucun jugement d'apparence côté CC).

## 13. Dette de PA-1b : cible de `.retour`

Constat : `.retour` est `display:inline-flex` avec la page entière comme zone cliquable possible selon le conteneur. Décision : la cible est **le libellé** : `display:inline-flex; align-items:center; min-height:44px; width:fit-content; max-width:100%` (largeur du texte plus un remplissage horizontal de 8 px), sans étirement du parent (`justify-self:start` dans une grille, `align-self:flex-start` dans un flex). Épreuve (navigateur) : à 320, 390 et 1280 px, `getBoundingClientRect` de `.retour` : hauteur >= 44, largeur <= largeur du texte + 16 px, et un clic à 100 px à droite du libellé ne navigue pas. Mutants : `width:100%`, `display:block`, `min-height:30px`, `padding` de 100 px.

## 14. Épreuves prévues avec mutants (règle 12.10 : règle, épreuve, mutant)

| Règle | Épreuve | Mutants |
|---|---|---|
| Aucun nom de station en dur | Aucun nom de station dans `NEXUS-Achats-v1.html`, le moteur ni le jeu hors « Station exemple » ; le nom affiché est celui de la config simulée ; repli = identifiant du site courant | nom écrit en dur ; repli sur un autre site |
| Délai commun / « Délais variables » | jeu uniforme : une mention ; jeu varié : « Délais variables » + détail | mention toujours « 30 jours » ; « variables » jamais affiché |
| Quatre dimensions distinctes | libellés Rentabilité, Immobilisation, Financement, Rotation, un seul de chaque ; titre « Quatre indicateurs » absent | carte 4 = second « Financement » ; titre rétabli |
| Valeurs des cartes = moteur | pour le jeu généré, les valeurs affichées égalent `agregerCommandes` et autonomie globale au centime | valeur codée en dur ; moyenne des autonomies ; arrondi avant calcul |
| Alignement des cartes | ligne de base commune et hauteur égale à 390, 768, 1280 avec un libellé sur deux lignes | libellé long qui décale le chiffre ; (i) déplacé |
| Phrase de compensation | présente seulement si couverture >= 100 et besoin > 0, valeurs du structuré | phrase toujours affichée ; valeur lue dans un texte |
| Bloc prioritaire | deux phrases au plus ; aucun mot « surstock », « risque », « anomalie », « opportunité » ; pas de « mois » ; champ indisponible : motif du moteur | troisième phrase ; mot interdit ; conversion en mois |
| Une seule référence par bloc | titre, graphique, synthèse et action portent le même code ; pendant le changement, jamais l'ancienne valeur sous la nouvelle désignation (échantillonnage à chaque image) | remplacement en deux temps ; graphique figé sur REF-01 |
| Sélection par défaut | prioritaire si exploitable, sinon première exploitable | toujours REF-01 |
| Synthèse = champs de `analyserCommande` | chaque ligne égale le champ du tableau 6.4 ; « J19 » et « d'avance » égaux à `jour_de_couverture` et `avance_retard` | valeur d'une autre référence ; texte lu dans une phrase du moteur |
| Couvert / Partiel lu dans le moteur | colonne Situation, filtres, couleur de la carte 3 et phrase de compensation lisent `achat_couvert_par_les_ventes` ; aucune comparaison à 100 dans la page | mutant `>= 100` écrit dans la page (tué) ; statut inversé |
| Tableau mobile | à 320 et 390 px : aucune largeur de défilement horizontal, ligne = désignation + Stock HT + Couverture + chevron, « Trier par » trie, filtres et recherche utilisables, cibles >= 44 px | colonnes de bureau laissées en mobile ; débordement ; tri absent |
| Stockage de retour | `sessionStorage` dont `getItem` et `setItem` lèvent : aucune erreur, sélection par défaut | lecture ou écriture hors `try/catch` |
| « Examiner la référence » avec filtre actif | le filtre repasse à « Toutes les références », le message « Filtre retiré pour afficher la référence » est affiché et annoncé, la ligne est ouverte | ouverture silencieuse dans le vide ; filtre conservé ; message absent |
| Définitions lues dans le moteur | les bulles des trois termes égalent le `VOCABULAIRE` exporté ; aucune chaîne locale | texte local divergent |
| Station par paramètre | `afficherStation(nom)` rend le nom reçu ; aucun nom de station dans la page | nom en dur |
| Aucune formule dans la page | recherche des opérateurs de calcul (garde existante étendue aux nouvelles fonctions) | `a / b * 100` local |
| Tiret accessible | chaque « — » porte « non disponible : motif » ; aucun 0 pour un indisponible | tiret sans texte ; 0 affiché |
| Situation et fiabilité distinctes | deux champs, deux restitutions | fiabilité déduite de la situation |
| Filtres | cinq filtres, définitions existantes, comptages exacts ; aucun filtre « Stock à examiner » ni recommandation | filtre « Stock à examiner » ajouté ; seuil écrit |
| Couleurs | vert seulement sur la valeur >= 100 %, ambre en dessous, aucun rouge, aucune ligne colorée, aucune bordure latérale | rouge ; ligne colorée |
| Niveau 2 / 3 | définitions lues dans le `VOCABULAIRE` du moteur (concordance) ; « Voir le calcul » égal aux hypothèses et exclusions du moteur | texte local divergent |
| Performance | jeux 10/100/1 000/3 000 : <= 200 lignes dans le DOM au premier rendu, zéro requête après chargement, tri et filtre exacts ; à 3 000 : seuils de la section 11 | rendu de toutes les lignes ; requête par référence |
| `.retour` | section 13 | quatre mutants listés |
| Reveal et CLS | CLS 0, mouvement réduit, aucun compteur sur « À examiner » | compteur sur le bloc prioritaire |

## 15. Réponses de Guardian aux questions Q1 à Q5 (comm. 7769198220)

- **Q1 : oui.** `agregerCommandes` rend aussi `marge_brute` et `valeur_stock` (chacune avec fiabilité et exclusions comptées) et `valeur_stock_sans_vente`. La page ne fait aucune somme.
- **Q2 : oui, dans PA-2b.** `serieCouverture` dans le moteur, avec entrées qualifiées ; point de couverture identique à `jour_de_couverture`.
- **Q3 : aucune lecture de base dans PA-4.** Nom de station du jeu, fonction d'affichage recevant le nom ; lecture réelle en PA-3.
- **Q4 : seuils** de la section 11 ; mesure avant sur la page actuelle.
- **Q5 : Situation = Couvert, Partiel ou Non déterminée** ; motif sur la ligne compacte ; fiabilité = pastille des quatre états.
- **Définitions** dans le `VOCABULAIRE` du moteur, pas de `nexus-definitions.js`.

Aucune question ouverte restante dans cette fiche. Dépendance : PA-4 ne se code qu'après la fusion de PA-2b.

## 16. Ce qui ne bouge pas

FIFO économique et FEFO physique, stock initial inconnu non mesuré, quatre états, photo d'en-tête, Reveal, montants Plex avec centimes réduits, bandeau « Données fictives », place d'Optima dans Produits, Jour / Sombre / Auto, infobulles, onglets Assortiment et Simulateur. Aucune formule financière modifiée dans la page. Aucune migration, aucune mise en production.

## 17. Livrables à la livraison de PA-4 (section 17 du cahier)

1. Relevé des modifications. 2. Écarts avec le Design System. 3. Références des moteurs réutilisés (`NexusAchatsMoteur`, `agregerCommandes`, autonomie globale, `nexus-mesure.js`, `nexus-montant.js`). 4. Questions métier restantes (aucune à ce jour ; Q1 à Q5 répondues). 5 et 6. Captures : liste des états en section 12 (Guardian les prend). 7. Résultats des épreuves, mutants joints (section 14). 8. Mesures de performance avant et après (section 11). 9. Confirmation qu'aucune règle financière n'a été modifiée.

Lu / non vérifié : lu `nexus-achats-moteur.js` (champs de `analyserCommande`, `couvertureStock`, `tauxAutofinancement`, `besoinResiduel`, `stockResiduel`), la page actuelle (zones de la Vue d'ensemble) et la lecture du nom de commerce de l'accueil (renvoyée à PA-3). Non vérifié : `agregerCommandes`, `serieCouverture` et l'autonomie globale (livrés par PA-2b, cités d'après la consigne), `nexus-definitions.js` (absent du dépôt, lot R5, non créé), toute apparence (aucune appréciation côté CC), toute donnée réelle.

## 18. Écarts de réalisation (révision 3, code livré sur cette PR)

- **Moteur** : `autonomieGlobale` rend le motif `prix_achat_absent` (et non `aucune_vente_observee`) quand le coût des ventes est nul parce que les ventes existent sans prix d'achat ; épreuve et mutants dans `test_achats_pa4_20261216.js`. Le moteur passe à `?v=20261216-pa4`.
- **Jeu fictif** : chaque référence ayant une commande porte une clé `analyse` (date de livraison, jours écoulés, ventes observées, ventes à l'échéance, stock initial) ; les valeurs écrites à la main restent dans le jeu mais la page ne les lit plus. Un générateur déterministe (`outils/generer-jeu-achats.js`) produit les jeux de 10 à 3 000 références utilisés par les épreuves.
- **Tableau** : huit colonnes et une colonne de détail ; le détail d'une ligne ne réécrit que cette ligne. Le motif d'une ligne est écrit sous la désignation (libellé du moteur, plus le nombre d'autres données à compléter) ; la valeur absente est un tiret dont le motif est écrit pour les lecteurs d'écran.
- **Un délai réel connu** (jeu) remplace les délais supposés : la couverture redevient « Mesuré », les icônes du délai supposé disparaissent.
- **Liste de références** : un nouvel appui sur le champ rouvre la liste après un choix (le champ garde le focus).
- **`.retour`** : cible réduite au libellé (`align-self`, `width:fit-content`, au moins 44 px de haut). L'épreuve PA-1b compare la règle commune à ces propriétés près.

## 19. Corrections de recette (révision 4, comm. 7772373178)

Neuf corrections de présentation, aucune sur le moteur. Règle → épreuve (`test_achats_pa4_20261216.js`, R1 à R10) → mutants.

1. **Motif compact** : la ligne ne porte que le libellé court (« Prix d'achat manquant », « Données à compléter (n) ») et l'icône (i) ; la phrase du moteur est dans la bulle et le détail. Hauteur égale à une ligne normale à 4 px près, à 1280 et 390.
2. **En-têtes** : aucun mot coupé (`word-break:keep-all`, colonnes à largeur minimale).
3. **Graphique mobile** : sous 600 px, viewBox à la largeur réelle du cadre, graduations J0, J10, J20, J30, aucun texte affiché sous 11 px (320 et 390).
4. **Graisse** : montants, pourcentages et durées à la même graisse ; unité réduite comme les centimes.
5. **Icônes (i) des cartes** : même composant, même position dans les quatre cartes, sans cercle.
6. **Bulles de niveau 2** : actives pour l'autonomie globale, le besoin cumulé et le solde après compensation (texte lu dans `VOCABULAIRE.definitions`) ; marge brute et valeur du stock restent « à venir » (R5).
7. **Voir le calcul de Financement** : couverture globale et sa formule en mots, besoin cumulé, solde après compensation, exclusions en clair, fiabilité et date ; même format d'exclusions sur les quatre cartes.
8. **Contexte mobile** : sélecteurs pleine largeur sous 600 px.
9. **Graphique** : « Échéance » écartée de la ligne d'achat ; légende « Point de couverture au-delà de l'échéance (Jn) » lue dans le moteur quand le cercle n'existe pas.

Garde du délai (refus de l'abaissement du seuil) : exactement une icône de délai dans la zone de contexte et une dans la mention du graphique, aucune dans les cartes ; mutants « icône du contexte supprimée » et « icône répétée dans une carte ». Le CLS reste gardé à 0 à l'ouverture seulement.

## 20. Corrections de la deuxième recette (révision 5, comm. 7773409752)

1. **Niveau 3 hors de la carte** : « Voir le calcul » s'ouvre dans un panneau pleine largeur sous la rangée des cartes (sous la paire de cartes concernée en mobile), un seul à la fois, titre rappelant la carte, `aria-expanded` sur le lien de la carte active. Les cartes gardent leur hauteur.
2. **Montants** : tout montant cité dans une bulle ou un panneau passe par le formatage au centime (« 377,60 € », « 30,00 € »).
3. **Graduations** : pas de la forme 1, 2 ou 5 × 10ⁿ, même calcul au bureau (5 intervalles au plus) et sur mobile (4 au plus).
4. **Bulle de Financement** : trois entrées au terme en gras (couverture des achats avec sa définition, besoin cumulé, solde après compensation), puis la phrase de compensation si ses conditions sont réunies, puis la mention sur la trésorerie ; largeur inchangée.

Épreuves S1 à S4 (`test_achats_pa4_20261216.js`). Mutants : panneau dans la carte ; deux panneaux ouverts ; montants sans centimes ; graduations au pas de 50 ; bulle sans gras ; entrées dans le désordre.
