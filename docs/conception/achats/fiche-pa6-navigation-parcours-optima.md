# Fiche de conception PA-6 : Optima, navigation et parcours (Constater, Décider, Anticiper)

**Révision 1, à relire par Guardian avant tout code.** Fiche de conception seulement : aucune ligne de la page n'est modifiée par ce lot de documentation.

Sources : décision du gérant relayée par Guardian (#409, comm. 7778890386, section 2). Référentiel : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 7, 11, 12.1 à 12.10). Skill : `nexus-design-experience` (`.claude/skills/nexus-design-experience/SKILL.md`). Base : `origin/production` à `82d144cc2f1107757f1141fb398e3a77570fce6c` (PA-4 fusionné, #643).

Périmètre : lot de présentation. Aucun calcul, droit ou isolation multisite ne change. Aucune migration, aucune lecture de base, données fictives (`JEU_FICTIF_ACHATS_V1`). Les deux modes d'analyse (mode 1, couverture économique du stock sans commande ; mode 2, couverture d'une livraison identifiée) sont en cours d'arbitrage chez Guardian et le gérant : **cette fiche ne conçoit pas le mode 1**. Elle ne fait que garder la navigation indépendante du mode actif (section 9).

## 1. Ce que la fiche décide, en une page

1. Les trois espaces sont confirmés par le gérant et reçoivent une intention : **Vue d'ensemble = constater** (« Où en suis-je ? »), **Assortiment = décider** (« Quels produits privilégier ? »), **Simulateur = anticiper** (« Combien commander ? »).
2. La barre de trois onglets textuels est remplacée par **trois cartes de navigation compactes** : pictogramme NEXUS, intention en titre, nom de l'espace, une phrase de finalité. L'espace actif se reconnaît à trois signaux qui ne sont pas la couleur seule.
3. Chaque espace a **un seul rôle**. Le tableau exhaustif des références quitte la Vue d'ensemble pour Assortiment. La Vue d'ensemble garde le diagnostic, la liste courte des références à examiner et l'action « Examiner les références concernées ».
4. Les deux passages entre espaces deviennent les deux gestes du parcours : « Examiner les références concernées » (Vue d'ensemble vers Assortiment, déjà filtré) et « Simuler une commande » (Assortiment vers Simulateur, référence présélectionnée, champs préremplis avec leur fiabilité).
5. Le **contexte** (station, période, catégorie, référence, filtres, tri, position) se conserve d'un espace à l'autre. Chaque espace reste accessible directement, par la carte, par le clavier et par l'adresse (`#vue`, `#assortiment`, `#simulateur`).
6. Les phrases de synthèse sont **composées depuis les sorties du moteur**, jamais écrites en dur. Les phrases du cahier sont des exemples. Le vocabulaire dépend du mode : « horizon de 30 jours » en mode 1, « échéance fournisseur » seulement en mode 2.
7. Les orientations d'Assortiment (Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test) sont **hors lot**. Aucun bouton sans destination.
8. Livrables prévus dans la fiche : maquettes bureau 1280 et mobile 390 sur le banc, Jour et Sombre ; parcours capturé de bout en bout ; grille du « test des deux minutes » ; épreuves et mutants (règle 12.10).

## 2. Fiche au format du référentiel (section 7)

| Point | Réponse |
|---|---|
| Fonction de la page | Faire comprendre en moins de dix secondes que Optima répond à trois questions qui s'enchaînent (où en suis-je, quels produits privilégier, combien commander) et amener le gérant de l'une à l'autre sans qu'il cherche. |
| Utilisateurs | Gérant et créateur seulement pendant la phase fictive (inchangé). |
| Canevas | A identité (en-tête, inchangé), D navigation et actions (nouvelles cartes de navigation, en haut), puis B synthèse et E détails et preuves propres à chaque espace. |
| Premier écran | À 375 x 812 et 1280 x 800 : en-tête, trois cartes de navigation, contexte, et la réponse de l'espace actif (diagnostic en Vue d'ensemble) sans défiler au bureau. |
| Composants réutilisés | `nx-entete--grand`, `.carte-op`, `nexus-icones.js` et `assets/icones/v2`, `montantHtml`, pastilles de fiabilité (`fiab`), filtres rapides, combobox de référence, bulles (i), `.retour`. |
| Composants nouveaux | Carte de navigation (un seul composant, trois instances), bandeau de contexte partagé, bandeau de filtre hérité (« Filtre : références à examiner, 7 sur 120 », avec retrait), préremplissage avec pastille de fiabilité dans le Simulateur. |
| États | Chargement (squelette), vide (aucune référence), erreur de chargement, filtre sans résultat, référence absente (accès direct au Simulateur), données non disponibles (motif écrit une fois), les quatre états de donnée Mesuré, Estimé, Simulé, Non disponible. |
| Hors périmètre | Mode 1 (couverture économique du stock) et ses libellés ; orientations d'Assortiment ; raccordement aux données réelles (PA-3) ; nouveaux calculs ; définitions du lot R5. |

## 3. Analyse de la navigation actuelle

### 3.1 Ce que fait la page aujourd'hui (lu dans le code, aucun test visuel)

- Trois boutons textuels `.ach-onglet` (Vue d'ensemble, Assortiment, Simulateur) dans une barre soulignée. Même police, même poids, même taille ; l'actif n'est distingué que par la couleur du texte et un soulignement cyan de 2 px.
- Les libellés désignent des **contenants**, pas des questions. Rien n'annonce ce que l'on y fait ni pourquoi passer de l'un à l'autre.
- **Vue d'ensemble** (`rendreVue`) : contexte, quatre cartes, bloc « À examiner en priorité », graphique et synthèse d'une référence, **tableau exhaustif**.
- **Assortiment** : une carte « Catégorie » et **le même tableau exhaustif** (`zoneTableau('a')`, mêmes lignes, mêmes filtres).
- **Simulateur** : paramètres, résultats, comparaison de trois commandes. Il se préremplit par « Simuler une commande » (`simulerRef`) mais sans dire d'où vient la valeur ni sa fiabilité.
- État partagé (`E` : période, catégorie, recherche, filtre, tri, référence) : déjà commun aux deux tableaux. La référence est gardée en `sessionStorage`. Le hash ne porte que l'onglet.
- « Examiner la référence » (`examiner`) reste **dans la Vue d'ensemble** : il déplie une ligne du tableau d'en dessous. Il ne conduit jamais à Assortiment.

### 3.2 Pourquoi la complémentarité ne se voit pas

| # | Cause | Effet pour le gérant |
|---|---|---|
| 1 | Assortiment est une copie du tableau de la Vue d'ensemble, sans rien de propre. | Deux onglets pour la même chose : il ne comprend pas pourquoi il y en a deux. |
| 2 | Les libellés nomment des contenants. | Il ne sait pas quelle question chaque espace traite. |
| 3 | Aucun geste ne relie les espaces, sauf « Simuler une commande ». | Le parcours (constater, décider, anticiper) n'existe pas ; chaque espace est une impasse. |
| 4 | Le contexte (station, période, actualisation, fiabilité) n'apparaît qu'en Vue d'ensemble. | En Assortiment et au Simulateur, il ne sait plus sur quelle période ni quelle station il raisonne. |
| 5 | Les onglets sont discrets et identiques. | L'espace actif et les deux autres ont le même poids visuel ; la barre ressemble à un filtre, pas à un plan du parcours. |
| 6 | Le simulateur préremplit sans le dire. | Il ne sait pas si un chiffre vient de ses données ou d'une hypothèse. |

## 4. Hiérarchie proposée : trois cartes de navigation

### 4.1 Anatomie d'une carte (piste du gérant)

```
┌──────────────────────────────┐
│ [picto]  CONSTATER           │   titre : l'intention (Manrope 600)
│          Vue d'ensemble      │   nom de l'espace (Plex Sans, atténué)
│ Où en suis-je ?              │   la question (Plex Sans 14)
│ Voir l'état des achats, ce   │   une phrase de finalité (≤ 2 lignes)
│ qui est couvert et ce qui    │
│ demande un regard.           │
└──────────────────────────────┘
```

| Élément | Règle |
|---|---|
| Titre | L'intention : « Constater », « Décider », « Anticiper ». Un verbe, jamais un nom de menu. |
| Nom de l'espace | « Vue d'ensemble », « Assortiment », « Simulateur » : le nom reste, pour se repérer et pour les liens existants. |
| Question | « Où en suis-je ? », « Quels produits privilégier ? », « Combien commander ? ». |
| Finalité | Une phrase statique d'étiquette, sans chiffre ni statut, identique quel que soit le mode : « Voir où vous en êtes et ce qui demande un regard. » / « Choisir les produits sur lesquels agir. » / « Estimer ce qu'une commande produirait. » Les textes définitifs sont à valider par Guardian ; ils ne contiennent aucun nombre. |
| Pictogramme | Familles NEXUS existantes de `assets/icones/v2`, via `nexus-icones.js`, version simplifiée 24 px en carte compacte. Propositions : Constater `mod-resultats`, Décider `mod-produits`, Anticiper `act-calculatrice`. **Si le gérant ou Guardian préfèrent un autre sujet, l'icône manquante se demande sur #409** (règle du skill) : aucune icône dessinée dans la page. |
| Compteur éventuel | Une pastille peut afficher un nombre **lu dans le moteur** (par exemple le nombre de références à examiner sur Assortiment). Ce n'est pas obligatoire : présente seulement si le moteur fournit la valeur, absente (jamais « 0 ») sinon. À arbitrer (question Q3). |
| Composant | `.carte-op` (12.2) : contour de 1 px, aucune bordure latérale colorée, survol de 180 ms, rayon 12 px. Aucune couleur en dur, jetons `--t-*`. |
| Cible | Toute la carte est le bouton ; 44 px de haut au minimum. |
| Rôle | `role="tab"` conservé (tablist, flèches, Home, Fin, `aria-selected`, `aria-controls`) : les panneaux existants et leurs identifiants ne changent pas. |

### 4.2 L'espace actif est évident (trois signaux, jamais la couleur seule)

1. **Contour** cyan de 1 px sur toute la carte et fond `--t-raised` ; les deux autres cartes sont au contour de la ligne neutre.
2. **Texte** : titre en poids 700 et nom d'espace en couleur pleine ; les cartes inactives sont atténuées (couleur `--t-mid`), jamais grisées au point de passer sous le contraste AA.
3. **Marque écrite** : une pastille « Vous êtes ici » (texte, 11 px minimum) sur la carte active, plus `aria-current="page"`. Lue par les lecteurs d'écran.
4. En dessous des cartes, le **titre de l'espace** (h2) répète la question de l'espace actif : « Où en suis-je ? ». C'est l'ancre du premier regard.

### 4.3 Maquette bureau (1280, esquisse)

```
Optima  · Acheter juste. Vendre mieux.                                  ☰ Menu
────────────────────────────────────────────────────────────────────────────
┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
│ [i] CONSTATER  ●Ici   │ │ [i] DÉCIDER           │ │ [i] ANTICIPER         │
│ Vue d'ensemble        │ │ Assortiment           │ │ Simulateur            │
│ Où en suis-je ?       │ │ Quels produits        │ │ Combien commander ?   │
│ Voir où vous en êtes… │ │ privilégier ?         │ │ Estimer ce qu'une…    │
└───────────────────────┘ └───────────────────────┘ └───────────────────────┘
Station exemple · Décembre 2026 · Toutes les catégories · Actualisé le 15/12/2026
────────────────────────────────────────────────────────────────────────────
Où en suis-je ?
[4 cartes : Rentabilité · Immobilisation · Financement · Rotation]
Diagnostic : phrases composées depuis le moteur (section 8)
À examiner : 3 références   [liste courte]   [Examiner les références concernées]
Graphique et synthèse d'une référence (inchangés, PA-4)
```

Hauteur des trois cartes : 88 px au plus au bureau ; les quatre cartes d'indicateurs et le diagnostic restent visibles sans défiler à 1280 x 800 (critère mesuré, section 12).

## 5. Ce que contient chaque espace

### 5.1 Tableau de déplacement

| Bloc | Aujourd'hui | Demain |
|---|---|---|
| Contexte (station, période, catégorie, actualisation, fiabilité) | Vue d'ensemble seulement | **Bandeau partagé**, sous les cartes de navigation, identique dans les trois espaces (modifiable en Vue d'ensemble et en Assortiment ; en lecture seule au Simulateur, il rappelle la référence et la période) |
| Quatre cartes d'indicateurs | Vue d'ensemble | Vue d'ensemble (inchangé) |
| Diagnostic en phrases | n'existe pas (deux phrases dans le bloc prioritaire) | Vue d'ensemble, composé depuis le moteur (section 8) |
| « À examiner en priorité » (une référence) | Vue d'ensemble | Vue d'ensemble : **liste courte des références à examiner** (jusqu'à 5), la première restant la référence prioritaire du bloc actuel |
| Graphique et synthèse d'une référence | Vue d'ensemble | Vue d'ensemble pour la référence prioritaire (question Q1) |
| **Tableau exhaustif, filtres, tri, détail de ligne** | Vue d'ensemble **et** Assortiment | **Assortiment seulement** |
| « Examiner la référence » | Déplie une ligne dans la Vue d'ensemble | « Examiner les références concernées » : ouvre Assortiment filtré ; sur une ligne de la liste courte, « Examiner » ouvre Assortiment sur cette référence, ligne dépliée |
| « Simuler une commande » | Vue d'ensemble et lignes du tableau | Lignes et fiche d'Assortiment (et la liste courte de la Vue d'ensemble : même destination) |
| Paramètres, résultats, comparaison | Simulateur | Simulateur (inchangés) + rappel de la référence et fiabilité des champs préremplis |

### 5.2 Vue d'ensemble : constater, « Où en suis-je ? »

Contenu : bandeau de contexte, quatre cartes, **diagnostic**, **liste courte des références à examiner**, action « Examiner les références concernées », graphique et synthèse de la référence prioritaire. Plus de tableau exhaustif.

- La liste courte contient au plus cinq lignes : référence, motif en mots (par exemple « Couverture partielle », « Données à compléter »), une valeur mesurée. Chaque ligne a une seule action, « Examiner », qui ouvre Assortiment sur cette référence.
- « Examiner les références concernées » ouvre Assortiment avec le **filtre qui produit cette liste** déjà actif, le nombre de lignes égal au nombre annoncé dans la Vue d'ensemble.
- Aucun nouveau calcul : la liste est le résultat des filtres existants du moteur (`FILTRES` : couverts, partiellement couverts, données à compléter, sans vente observée, ruptures identifiées). Question Q2 : quels filtres forment « à examiner », et dans quel ordre.

### 5.3 Assortiment : décider, « Quels produits privilégier ? »

Contenu : bandeau de contexte, **bandeau de filtre hérité** (« Filtre : références à examiner, 7 sur 120 » avec « Retirer le filtre »), filtres rapides, recherche, tri, **tableau exhaustif** (200 lignes visibles, rendu progressif, détail de ligne), et sur chaque ligne et dans le détail « Simuler une commande ».

- Le titre de l'espace porte la question : « Quels produits privilégier ? ». Le tableau fournit les éléments de décision (couverture, situation, marge, immobilisation) ; la décision elle-même n'est pas calculée par la page.
- **Hors lot** : les orientations Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test. Leurs règles métier ne sont pas validées : ni colonne, ni bouton, ni filtre, ni libellé, ni emplacement réservé.

### 5.4 Simulateur : anticiper, « Combien commander ? »

Contenu : rappel de la référence simulée et du contexte, paramètres, résultats, comparaison de trois commandes.

- Arrivée par « Simuler une commande » : la référence est sélectionnée et **chaque champ est prérempli avec la valeur de la référence et sa fiabilité** : pastille Mesuré, Estimé ou Non disponible à côté du champ, motif écrit une fois quand le champ reste vide (jamais 0). Phrase d'en-tête composée : « Simulation préremplie pour [libellé]. » (déjà présente, conservée).
- Arrivée directe (`#simulateur`, sans référence) : la référence mémorisée de la session si elle existe, sinon les valeurs d'origine du jeu, avec la phrase « Aucune référence choisie : valeurs d'origine. » et un lien « Choisir une référence » qui ouvre Assortiment. Aucun bouton sans destination.
- Un changement de champ reste une **simulation** (état Simulé), jamais une valeur mesurée ; rien n'est enregistré (inchangé).

## 6. Version mobile (390 et 320)

```
Optima                              ☰ Menu
──────────────────────────────────────────
┌────────┐ ┌────────┐ ┌────────┐
│ [i]    │ │ [i]    │ │ [i]    │   trois cartes sur une ligne
│Constater│ │ Décider│ │Anticiper│  pictogramme + intention
│ ● Ici  │ │        │ │        │
└────────┘ └────────┘ └────────┘
Vue d'ensemble · Où en suis-je ?          nom + question de l'espace actif
Voir où vous en êtes et ce qui demande…   finalité, une ligne
Station exemple · Décembre 2026 · …       contexte, une ligne (repliable)
…
```

| Règle | Détail |
|---|---|
| Trois cartes sur une ligne | Chacune au tiers de la largeur ; pictogramme 24 px, intention en une ligne ; **le nom de l'espace, la question et la finalité** ne sont affichés que pour l'espace actif, sous la rangée (jamais coupés). |
| Cible | 44 px de haut au minimum, 100 px de large environ à 320 ; aucun mot coupé (« Anticiper » tient à 320). |
| Texte | 12 px au minimum ; aucune troncature. |
| Contexte | Une ligne ; le détail (période, catégorie) s'ouvre dans un panneau sous la ligne, comme en bureau. |
| Défilement | Les cartes de navigation défilent avec la page (pas de barre collée) : le tableau et le graphique ont besoin de la hauteur. Un retour en haut n'est pas ajouté. |
| Tableau (Assortiment) | La version mobile du tableau de PA-4 est reprise telle quelle, sans modification. |
| Contenu | Une colonne, dans l'ordre : cartes d'indicateurs (2 x 2), diagnostic, liste courte, action. |

## 7. Parcours complet et contexte conservé

### 7.1 Le parcours (capturé de bout en bout à la livraison)

| Étape | Espace | Geste | Résultat attendu |
|---|---|---|---|
| 1 | Vue d'ensemble | Ouverture de la page | Cartes de navigation, contexte, quatre cartes, diagnostic ; « Où en suis-je ? » en titre |
| 2 | Vue d'ensemble | Lecture du diagnostic et de la liste courte | « 3 références à examiner » (nombre lu du moteur) |
| 3 | Vue d'ensemble | « Examiner les références concernées » | Assortiment s'ouvre, filtre actif visible, mêmes références que la liste, contexte identique |
| 4 | Assortiment | Tri, recherche, ouverture d'un détail de ligne | Détail de la référence, valeurs et fiabilités, motifs en mots |
| 5 | Assortiment | « Simuler une commande » sur une ligne | Simulateur s'ouvre, référence sélectionnée, champs préremplis avec leur fiabilité |
| 6 | Simulateur | Modification de la quantité | Résultats en état Simulé, comparaison de trois commandes |
| 7 | Simulateur | Retour à la Vue d'ensemble par la carte « Constater » | Même station, période, catégorie, même référence ; position de défilement retrouvée |

### 7.2 Contexte conservé

| Élément | Porteur | Conservé quand… |
|---|---|---|
| Station | Configuration du site (lecture seule) | toujours |
| Période, catégorie | État `E` partagé | on change d'espace, on revient |
| Recherche, filtre rapide, tri, sens, nombre de lignes visibles, lignes dépliées | État `E` partagé | idem ; un filtre posé par « Examiner les références concernées » est un filtre ordinaire, retirable |
| Référence courante | `E.ref` et `sessionStorage` | idem et au rechargement de la session |
| Position de défilement | Mémorisée **par espace** (en mémoire, à la sortie de l'espace) | on revient dans l'espace |
| Paramètres du simulateur | `E.params` | on revient au Simulateur (inchangé) |
| Espace courant | Hash (`#vue`, `#assortiment`, `#simulateur`) | lien direct, rechargement, retour arrière du navigateur |

Règles : aucune donnée n'est conservée en dehors de la session ; rien n'est écrit en base ; aucune perte silencieuse (si un filtre masque la référence demandée, il est retiré et le dit : « Filtre retiré pour afficher la référence. », comportement actuel conservé).

## 8. Phrases de synthèse : composées, jamais en dur

Règle (12.4) : un seul calcul, une seule voix. La page **n'écrit aucune phrase de diagnostic ni aucun chiffre en dur**. Chaque phrase est un **gabarit à trous** dont les trous sont lus dans les sorties du moteur.

| Phrase (exemple du cahier, donné à titre d'exemple) | Trous | Source |
|---|---|---|
| « Vos ventes couvrent [x] % de vos achats. » | pourcentage, existence de la couverture | `agregerCommandes` : `couverture_globale` (état Non disponible : la phrase est remplacée par le motif écrit, jamais « 0 % ») |
| « [n] références demandent un regard. » | nombre | comptage des filtres du moteur (`classerReference`), source unique avec la liste |
| « La référence la plus exposée est [libellé]. » | libellé | référence désignée par le jeu aujourd'hui, par le moteur après PA-3 ; question Q2 |
| « [n] références n'ont pas assez de données. » | nombre | filtre `donnees_a_completer` |

Contraintes :
- Si un trou est absent ou non disponible, la phrase **change de forme** (motif écrit) ; elle ne dit jamais un chiffre par défaut.
- Aucune comparaison à 100 dans la page : la page lit `achat_couvert_par_les_ventes`.
- Aucune tendance, urgence ou causalité inventée (Conseiller, article 12 de la Constitution).
- **Vocabulaire selon le mode** : la fiche **prévoit** un point d'entrée unique, un dictionnaire de vocabulaire fourni avec le mode actif (`horizon de 30 jours` en mode 1, `échéance fournisseur` en mode 2). Aujourd'hui un seul mode existe : le dictionnaire du mode 2 est utilisé. Le mode 1 n'est pas conçu ici.
- Aucun mot de mode (« horizon », « échéance ») dans les cartes de navigation.

## 9. Navigation indépendante du mode actif

Les cartes de navigation, leurs titres, questions et finalités ne dépendent d'aucune donnée : même texte, même structure, même ordre quel que soit le mode. Seul le **contenu** des espaces (libellés, infobulles, phrases) suit le mode, par le point d'entrée de la section 8. Quand le mode 1 sera validé, le lot qui le branche ne touche pas à la navigation. Épreuve N10.

## 10. Aucun bouton sans destination

| Contrôle | Où | Destination |
|---|---|---|
| Carte « Constater », « Décider », « Anticiper » | en tête | l'espace correspondant |
| « Examiner les références concernées » | Vue d'ensemble | Assortiment filtré |
| « Examiner » (ligne de la liste courte) | Vue d'ensemble | Assortiment, référence dépliée |
| « Simuler une commande » | Assortiment (ligne, détail), liste courte | Simulateur prérempli |
| « Retirer le filtre » | Assortiment | tableau complet |
| « Choisir une référence » | Simulateur (accès direct sans référence) | Assortiment |
| « Voir le calcul », (i) | cartes et graphique | panneau et bulle (PA-4) |

Aucun autre bouton n'est ajouté. Les orientations (Conserver, Développer, Ajuster, Étudier, Retrait proposé, Test) n'ont ni bouton, ni libellé, ni filtre.

## 11. États

| État | Comportement |
|---|---|
| Chargement | Squelette des cartes de navigation dès le premier rendu (les cartes sont statiques, donc visibles tout de suite), squelette de l'espace actif ; CLS à 0 à l'ouverture et au changement d'espace. |
| Aucune référence | Message dans l'espace actif ; les cartes restent actives ; « Examiner » n'est pas proposé. |
| Erreur de chargement du jeu | Message écrit une fois ; navigation encore utilisable. |
| Filtre sans résultat | Message « Aucune référence ne correspond à ce filtre. » et « Retirer le filtre ». |
| Référence absente (accès direct au Simulateur) | Section 5.4. |
| Valeur non disponible | Motif écrit une fois, jamais zéro. |
| Mouvement réduit | Aucune transition de carte ; changement d'espace immédiat. |

## 12. Épreuves et mutants (règle 12.10)

Toutes dans un nouveau `test_achats_pa6_<date>.js` (arbre construit, navigateur sans réseau), avec la charte (`test_charte_interface.js`, 0 écart). Tests PA-4 et PA-1 réancrés quand ils lisent le tableau dans la Vue d'ensemble.

| # | Règle | Épreuve | Mutant |
|---|---|---|---|
| N1 | Trois cartes : pictogramme, intention en titre, question, finalité ; une seule active (`aria-selected`, `aria-current`) ; cible 44 px | Contenu, nombre d'actives, taille de cible mesurés à 1280, 390, 320 | deux cartes actives ; carte sans pictogramme ; titre = nom d'espace |
| N2 | Espace actif évident par trois signaux non chromatiques | Contour, poids de police, marque « Vous êtes ici » lus par `getComputedStyle` ; contraste de l'inactif ≥ AA en Jour et Sombre | style actif supprimé ; marque supprimée |
| N3 | Le tableau exhaustif n'existe qu'en Assortiment | Lignes en Vue d'ensemble = 0 ; en Assortiment = périmètre | tableau aussi rendu en Vue d'ensemble |
| N4 | « Examiner les références concernées » ouvre Assortiment filtré | Espace actif, filtre actif, nombre de lignes égal au nombre annoncé | ouvre sans filtre ; filtre erroné |
| N5 | « Simuler une commande » préremplit avec fiabilité | Référence sélectionnée, valeurs égales au jeu, une pastille par champ, motif pour champ vide | pas de préremplissage ; fiabilité absente ; zéro pour manquant |
| N6 | Contexte conservé | Période, catégorie, recherche, filtre, tri, référence, lignes dépliées, position de défilement identiques après un aller-retour | réinitialisation à chaque changement |
| N7 | Accès direct | Chaque hash ouvre l'espace et un premier écran complet ; retour arrière | hash ignoré |
| N8 | Phrases composées | Changer le jeu change la phrase ; aucune phrase ni nombre de diagnostic dans le code source de la page ; état non disponible donne le motif | phrase en dur ; zéro par défaut |
| N9 | Vocabulaire par mode | Mode 2 : « échéance fournisseur » présent, « horizon » absent des textes de la page | mot de l'autre mode écrit en dur |
| N10 | Navigation indépendante du mode | Texte des cartes identique avec le mode 2 et un mode simulé de test | mot de mode dans une carte |
| N11 | Aucun bouton sans destination | Chaque contrôle visible produit un effet vérifié ; aucun libellé d'orientation dans la page | bouton « Conserver » ajouté sans destination |
| N12 | Mobile | 320 et 390 : trois cartes sur une ligne, aucun débord horizontal, aucun mot coupé, texte ≥ 12 px, cible ≥ 44 px | débord provoqué par un `min-width` |
| N13 | Clavier et lecteur d'écran | Flèches, Home, Fin ; focus sur le titre de l'espace à l'arrivée ; ordre de tabulation | flèches supprimées ; focus perdu |
| N14 | Aucun calcul ne change | Valeurs des cartes, du tableau et du simulateur identiques avant et après (comparaison à l'arbre de production) | une valeur modifiée dans le moteur |
| N15 | Performance et CLS | CLS 0 à l'ouverture et au changement d'espace ; changement d'espace ≤ 100 ms à 3 000 références générées ; rendu des 200 lignes inchangé | rendu du tableau recalculé à chaque changement |
| N16 | Jour et Sombre | Pas de couleur en dur ; `test_charte_interface.js` 0 écart ; contrastes | couleur en dur dans une carte |

Mutants listés dans le corps de la PR de code, comme en PA-4.

## 13. Livrables prévus

### 13.1 Maquettes sur le banc

À livrer avec le code, **en données fictives**, bureau 1280 x 800 et mobile 390 x 844 (320 en contrôle), Jour et Sombre : Vue d'ensemble, Assortiment (arrivée par l'action, filtre actif), Simulateur (arrivée par « Simuler une commande »), plus Simulateur en accès direct sans référence. Soit 4 écrans x 2 largeurs x 2 thèmes = 16 captures. Le banc de captures est le banc existant ; aucune capture n'est faite dans ce lot de documentation.

### 13.2 Parcours capturé de bout en bout

Les sept étapes de la section 7.1, capturées en bureau puis en mobile, en Jour, avec la liste des événements (clics) et du contexte relevé à chaque étape.

### 13.3 Grille du « test des deux minutes »

La CI ne remplace pas ce test : il sera conduit auprès d'au moins cinq utilisateurs qui **découvrent l'interface** (jamais vue, aucune explication préalable, aucune aide pendant le test). Consigne : « Vous gérez la station. Dites-moi à voix haute ce que vous comprenez et ce que vous feriez. » Un chronomètre ; le même observateur note chaque palier.

| Palier | Critère observable | Réussi si |
|---|---|---|
| 10 s | Sait où il est et à quoi sert l'espace | Il désigne la carte active **ou** répète la question de l'espace (« où j'en suis ») sans avoir cliqué |
| 30 s | Comprend l'état général | Il énonce en une phrase si les achats sont couverts et combien de références demandent un regard, sans toucher la souris |
| 60 s | Passe du constat au choix | Il déclenche « Examiner les références concernées » sans aide et dit pourquoi la liste affichée est celle-là (il lit le filtre actif) |
| 90 s | Identifie un produit à privilégier ou examiner | Il ouvre le détail d'une référence et en cite une valeur avec son état (mesuré ou estimé), puis déclenche « Simuler une commande » |
| 120 s | Anticipe | Dans le Simulateur, il dit quelle référence est simulée, quelles valeurs viennent de la référence (préremplies) et lesquelles sont estimées, modifie la quantité, lit un résultat, et revient à « Constater » en retrouvant le même contexte |

Seuil proposé : au moins quatre utilisateurs sur cinq à chaque palier ; en dessous, la hiérarchie est reprise avant fusion. Le résultat est consigné (palier, durée réelle, aide demandée oui ou non) dans le corps de la PR et revient à Guardian.

## 14. Impact sur l'existant

- `NEXUS-Achats-v1.html` seulement (barre d'onglets, `rendreVue`, rendu d'Assortiment, `examiner`, `simulerRef`, bandeau de contexte, cartes de navigation). Aucun fichier partagé (`nexus-reveal.js`, `nexus-skeleton.js`, `nexus-montant.js`) : si l'un d'eux devait bouger, arrêt et demande sur #409.
- Moteur (`nexus-achats-moteur.js`) et jeu fictif : inchangés ; seule exception possible, un **champ de désignation** des références à examiner si Guardian le demande (question Q2), dans un autre lot.
- `test_achats_pa1_20261215.js` et `test_achats_pa4_20261216.js` lisent le tableau dans `#pan-vue` : réancrage vers `#pan-assortiment` et nouveau mutant « tableau aussi en Vue d'ensemble ». Les épreuves de PA-4 sur les cartes, le graphique et les bulles ne bougent pas.
- `?v=` relevé sur chaque page qui charge un script ou une feuille modifiée ; pas de nouveau script externe prévu.
- Performance : le changement d'espace ne réécrit que le panneau concerné (comportement actuel) ; la Vue d'ensemble s'allège (plus de tableau).

## 15. Questions pour Guardian

| # | Question | Proposition de la fiche |
|---|---|---|
| Q1 | Le graphique et la synthèse de la référence prioritaire restent-ils en Vue d'ensemble, ou passent-ils en Assortiment (fiche référence) ? | Restent en Vue d'ensemble (ils constatent). À confirmer, car ils sont longs et repoussent la liste. |
| Q2 | Qui désigne les « références à examiner » et leur ordre ? Le moteur n'a que cinq filtres, sans notion de priorité, et le jeu fictif désigne une référence à la main. | Liste = union des filtres « partiellement couverts », « ruptures identifiées », « données à compléter », « sans vente observée », triée par une colonne **mesurée** (valeur immobilisée décroissante), jamais par un score. À valider ; sinon la liste courte se réduit à la référence désignée. |
| Q3 | Pastille de compteur sur la carte Assortiment (nombre de références à examiner) : oui ou non ? | Oui si le nombre vient du moteur (source unique avec la liste), sinon absente. |
| Q4 | Pictogrammes : `mod-resultats`, `mod-produits`, `act-calculatrice`, ou autre sujet à demander ? | Ces trois, à valider avec le gérant. |
| Q5 | Textes de finalité (section 4.1) : formulation à valider. | Courts, sans chiffre, valables dans les deux modes. |
| Q6 | Seuil du test des deux minutes (4 sur 5 par palier) et profil des cinq utilisateurs. | Proposition de la section 13.3. |

## 16. Lu et non vérifié

- **Lu** : la page `NEXUS-Achats-v1.html` à la base ci-dessus (barre d'onglets, `rendreVue`, `aller`, `examiner`, `simulerRef`, `zoneAction`, `zoneSimulateur`), le moteur (`FILTRES`, `classerReference`), les icônes disponibles, le comm. 7778890386 de #409.
- **Non vérifié** : aucun rendu, aucune capture, aucune mesure de hauteur ou de contraste (pas d'aperçu côté CC pour ce lot) ; les dimensions des cartes de navigation (88 px) et les tailles de texte sont des cibles de conception, à mesurer au code. Le mode 1 n'est pas conçu.
- **Hors fiche** : aucune lecture de base, aucune donnée réelle, aucune migration, rien en Production.
