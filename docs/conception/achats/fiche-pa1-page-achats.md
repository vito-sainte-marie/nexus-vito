# Fiche de conception PA-1 : page « Pilotage des achats » (données fictives)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.2 (skill `nexus-design-experience`).
Lot : `ACHATS-20261215`, étape PA-1. Branche de cette fiche : `claude/achats-pa1-fiche`. Branche du code, après revue de Guardian : `claude/achats-pa1-page`.
Statut : **fiche seule, aucun code**. Aucune lecture Supabase, aucune lecture Production, aucune migration. Valeurs fictives uniquement (dépôt public).

Base de lecture : `origin/production` à 497f9f5f. Les chemins et lignes cités sont ceux de ce commit.

---

## 1. Ce que la fiche décide, en une page

| Sujet | Proposition |
|---|---|
| Nom de la page | `NEXUS-Achats-v1.html` (convention `NEXUS-<Nom>-v<n>.html`, § 2) |
| Identifiant de registre | `mod-achats`, libellé de menu et titre de page : « Pilotage des achats » |
| Structure | trois onglets (Vue d'ensemble, Assortiment, Simulateur) ; quatre zones sur la Vue d'ensemble |
| Données | un jeu local nommé `JEU_FICTIF_ACHATS_V1`, bandeau permanent « Données fictives » |
| Menu | une entrée dans `nexus-navigation.js`, groupe Performer, juste après Produits (`rangMenu` 8,5) |
| Accès pendant la phase fictive | **gérant et créateur seulement**. Aucun mécanisme existant ne dit exactement cela ; le plus petit est une garde de page de deux lignes, § 6 |
| Classement d'accès | `NEXUS_PAGES_CONSULTATION` (pilotage de gérant, aucun service à ouvrir), à confirmer, § 6.4 |
| Réutilisé | en-tête photographique, `.carte-op`, `montantHtml`, patron CLS de R4, jetons Jour/Nuit, squelette `.nsk-sec` |
| Nouveau (déclaré) | pastille de fiabilité Mesuré / Estimé / Non disponible, graphique de couverture, tableau en cartes sous 700 px |
| Reporté | tout branchement de données (PA-3), moteur (PA-2), textes d'aide (R5), seuils d'orientation, décisions et mesure avant/après |

---

## 2. Nom de la page

Conventions relevées sur les pages existantes (`ls NEXUS-*.html`) :

- **Page principale d'un module** : `NEXUS-<Module>-v<n>.html` (`NEXUS-Produits-v1.html`, `NEXUS-Rayon-v1.html`, `NEXUS-Capital-v1.html`, `NEXUS-Paye-v1.html`).
- **Sous-pages** : `NEXUS-<Module>-v<n>-<Sujet>.html` (`NEXUS-Campagne-v2-Achats.html`, `NEXUS-Tempo-v2-Jours.html`).
- Mots composés avec tiret, première lettre en capitale, sans accent, version `-v1` pour une première livraison.

Proposition : **`NEXUS-Achats-v1.html`**. Aucune collision : le seul fichier voisin est `NEXUS-Campagne-v2-Achats.html` (« Campagnes : opportunités d'achat », `mod-campagnes-achats`), qui est une sous-page des campagnes et garde son identifiant. Le registre exige des `href` et des `id` uniques (`test_navigation_registre_20261213.js`, ligne 50) : `mod-achats` est libre.

**Décidé (Guardian 7753928842, point 8)** : le libellé est « Pilotage des achats » partout, au menu et en titre, jamais « Achats » seul (confusion avec Campagnes : opportunités d'achat).

---

## 3. Fiche au format du référentiel (§ 7)

1. **Utilisateur cible** : gérant (et créateur). Pas le manager tant que la page est fictive ; il y viendra au branchement (PA-3).
2. **Besoin principal** : comprendre ce qu'un achat coûte, immobilise et rapporte, simuler une commande avant de la passer, puis décider. Formule du cahier : comprendre, simuler, décider, mesurer.
3. **Trois informations à comprendre en premier** : (1) la couverture des achats par les ventes HT avant l'échéance fournisseur, (2) le besoin de financement qui reste, (3) la marge brute et la valeur du stock immobilisé, lues séparément.
4. **Actions possibles** : ouvrir le simulateur sur une référence (destination réelle : onglet Simulateur, paramètres préremplis) ; filtrer et trier le tableau ; ouvrir le détail d'une ligne ; réinitialiser le simulateur. Aucune action qui écrit.
5. **Canevas** : page d'analyse. Blocs retenus : A identité (en-tête photographique), B synthèse (Zone 2), C conseiller sous la forme d'une action prioritaire (Zone 3), D navigation (onglets, filtres), E détails (tableau, graphique, simulateur). Aucun bloc écarté ; le Conseiller (avatar, phrases du vocabulaire) n'est pas utilisé en PA-1 : l'action prioritaire est une phrase écrite en dur dans le jeu fictif, pas un texte de moteur.
6. **Composants réutilisés** : § 4.
7. **Réservé aux détails (niveau 3)** : formule de chaque indicateur, hypothèses du simulateur, source et période de chaque valeur. Dans PA-1 ils sont annoncés par des icônes d'information **sans texte** (§ 9) ; ils ne s'écrivent pas dans la page.
8. **Premier écran** : § 5.4.
9. **États** : § 5.7.
10. **Exceptions à la charte** : § 10.
11. **Maquette** : wireframe textuel (§ 5), aucune maquette visuelle. Pas de jugement d'apparence dans cette fiche.

---

## 4. Patrons déployés réutilisés (aucun recalcul, aucune réécriture)

| Besoin | Patron | Où |
|---|---|---|
| En-tête photographique | `header.nx-entete.nx-entete--grand` + `NexusBanniereStation.html(site, { photos: {jour, nuit} })`, photo posée avant toute lecture | `NEXUS-Tempo-v2.html` ligne 261 ; `NEXUS-Cockpit-v2.html` lignes 2548 à 2566 ; `nexus-banniere-station.js` |
| Photo par défaut jusqu'à la livraison du gérant | `assets/produits/produits-banniere-{800,1200,1600}.webp` (existent, même univers), une image par thème. À la livraison de la photo du gérant : un fichier remplacé, aucun code | `assets/produits/` |
| Carte opérationnelle | `.carte-op` : contour 1 px (`--carte-op-contour`), fond `--carte-op-fond`, aucune bordure latérale colorée, survol 180 ms (`--carte-op-duree`) | `NEXUS-Cockpit-v2.html` lignes 528 à 535 |
| Montants | `montantHtml(v, { decimales })` : centimes plus petits, aucune abréviation, absent rendu « — » avec `aria-label` | `NEXUS-Cockpit-v2.html` ligne 1333 (voir réserve ci-dessous) |
| Squelette et chargement | `.nsk-sec`, `data-state`, `NexusSkeleton` ; révélation 300 ms | `nexus-skeleton.js`, `nexus-mouvement.css`, `nexus-reveal.js` |
| CLS à 0 | patron R4 : rien de visible sous la synthèse avant son rendu ; places d'attente à la hauteur **mesurée** (jamais estimée) ; mesure mémorisée par largeur | `NEXUS-Cockpit-v2.html` (`--urg-attente-h`, clé `nexus.cockpit.urgences`) ; `outils/recette/cockpit-cls/mesure-cls.js` |
| Thème | `nexus-theme.js` dans le `<head>`, jetons `--t-*`, aucune couleur en dur | référentiel § 5 |
| Polices | IBM Plex Sans (texte), IBM Plex Mono (chiffres), Manrope (identité) | `nexus-entete.css` |
| Mouvement | survol 180 ms, `prefers-reduced-motion` respecté | `nexus-mouvement.css` lignes 68 et 73 |
| Icônes | `nexus-icones.js`, `assets/icones/v2/mod-<id>` | un identifiant `mod-achats` demande une icône v2 : voir § 6.3 |

**Réserve : `montantHtml` n'est pas partagé.** Il est écrit une seule fois, dans `NEXUS-Cockpit-v2.html` (ligne 1333), et une épreuve (`test_cockpit_r3b_action_urgences_20261215.js`, lignes 13 et 69) vérifie qu'il y reste unique. L'utiliser dans une autre page oblige à choisir :
- (a) l'extraire dans un module partagé `nexus-montant.js`, que Cockpit et Achats chargent (un script de plus, `?v=` à incrémenter partout, épreuve R3b à adapter) ;
- (b) le copier, ce que l'épreuve R3b interdit dans son esprit (« une seconde fonction de montant » est un de ses mutants).

**Décidé (Guardian, point 3) : (a)**, dans un commit séparé et en premier, sans changement de comportement de Cockpit, rendu prouvé identique avant et après sur le banc ; l'épreuve R3b devient « une seule définition, dans `nexus-montant.js`, chargée par Cockpit et Achats », avec un mutant « copie locale ».

---

## 5. Structure de la page

### 5.1 Squelette général

```
[ Bandeau permanent : « Données fictives. Aucune donnée de la station n'est lue. » ]   (sous l'en-tête, jamais masquable)
[ En-tête photographique : NEXUS · Comprendre / Pilotage des achats / signature ]
[ Onglets :  Vue d'ensemble | Assortiment | Simulateur ]
  Vue d'ensemble : Zone 1, Zone 2, Zone 3, graphique de couverture, Zone 4
  Assortiment    : tableau unique (Zone 4 pleine page) + filtres
  Simulateur     : paramètres, résultats, graphique
```

Les onglets sont des boutons `role="tab"` d'un `role="tablist"` ; l'onglet actif est dans l'adresse (`#vue`, `#assortiment`, `#simulateur`) pour le retour arrière. Un seul niveau de chevron (référentiel § 3).

Le bandeau « Données fictives » est un élément de la structure, pas un habillage : il est présent dès le premier rendu (sans lui, le CLS bougerait), n'a pas de bouton de fermeture, et reste lisible en Jour et en Nuit (texte écrit, jetons `--t-*`, pas de couleur d'alerte réservée à la gravité).

### 5.2 Zones de la Vue d'ensemble

**Zone 1, contexte** (une ligne de champs dans l'en-tête, comme `nx-champs` de Tempo) :
Station · Période · Catégorie · Dernière actualisation · Fiabilité d'ensemble.
- Station : lue de la configuration (valeur fictive « Station exemple » dans le jeu ; **aucune station en dur dans le code**). Identifiant de site : `vito-sainte-marie` n'apparaît que comme valeur de configuration future (`site` du jeu), jamais dans la page.
- Période : sélecteur à valeurs fixes du jeu (« Mois en cours », « 30 derniers jours », « Année en cours »), libellé écrit.
- Catégorie : « Toutes » ou une catégorie du jeu.
- Dernière actualisation : date fictive du jeu, écrite « Jeu fictif du 15/12/2026 » ; en PA-3 elle viendra de la date de lecture.
- Fiabilité d'ensemble : la **moins fiable** des fiabilités des quatre indicateurs, écrite en toutes lettres (jamais un score).

**Zone 2, quatre indicateurs** (quatre `.carte-op`, une question chacune ; 2 × 2 sous 700 px, 4 × 1 dès 1100 px) :

| Carte | Dimension (écrite sur la carte) | Question | Valeur principale | Fiabilité du jeu fictif |
|---|---|---|---|---|
| Marge brute | Rentabilité | Combien ai-je gagné sur les ventes de la période ? | montant HT, `montantHtml`, avec la période | Mesuré |
| Valeur du stock | Immobilisation | Combien d'argent dort en stock, au prix d'achat HT ? | montant HT | Estimé (stock théorique) |
| Couverture des achats | Financement | Les ventes HT couvrent-elles l'achat avant l'échéance fournisseur ? | taux en %, **non plafonné** (140 % s'écrit 140 %) | Estimé (délai fournisseur supposé, hypothèse affichée) |
| Besoin de financement | Financement | Que reste-t-il à financer à l'échéance ? | montant HT, `max(0, …)` | Estimé |

Règles de lecture portées par les cartes :
- **Quatre dimensions jamais confondues** : chaque carte écrit sa dimension. La rotation (autonomie en jours) n'a pas de carte dans le cahier : elle vit dans le tableau et le détail d'une référence, jamais fondue dans un autre indicateur. Aucune carte ne somme deux dimensions, aucun total de grandeurs différentes.
- **La marge potentielle n'est jamais additionnée à la marge réalisée** : elle n'apparaît que dans le simulateur, sur sa propre ligne.
- **La couverture n'est jamais une trésorerie** : la carte porte la mention écrite « Couverture commerciale (ventes HT), pas la trésorerie de la station ». Le mot « trésorerie » n'est jamais l'intitulé d'un chiffre.
- **Donnée absente** : valeur « Non disponible » écrite dans la carte ; jamais « 0 », jamais un graphique à zéro. Le jeu fictif contient volontairement une référence sans prix d'achat pour montrer ce rendu (§ 7).

**Zone 3, une action prioritaire** (une seule carte, en dessous des indicateurs) :
une phrase et un bouton dont la destination est réelle (« Simuler cette commande », qui ouvre l'onglet Simulateur préparé sur la référence). La règle de choix est **écrite sur la carte** (« Choisie parce que c'est la référence qui immobilise le plus de stock dans la sélection ») : aucun score opaque. L'action est **toujours une étude ou une simulation**, jamais « retirer » ni « supprimer » : aucun indicateur isolé ne déclenche un retrait et toute proposition de retrait passe par une décision humaine, dans un lot ultérieur. Question 5, § 13 : la règle de choix est-elle acceptable avant tout arbitrage de seuil ?

**Graphique de couverture** (sous la Zone 3, § 5.5) puis **Zone 4, tableau** (§ 5.3).

### 5.3 Zone 4 : un tableau unique, filtrable et triable

Un seul tableau (« un tableau seulement s'il est l'outil de travail », référentiel § 3), identique dans la Vue d'ensemble (10 premières lignes) et dans l'onglet Assortiment (toutes les lignes).

Colonnes (bureau) : Référence · Catégorie · Marge unitaire · Taux de marge (sur coût) · Taux de marque (sur prix de vente HT) · Autonomie (jours) · Valeur du stock · Couverture · Fiabilité.
Filtres : recherche texte, catégorie, fiabilité (Mesuré / Estimé / Non disponible). Tri : une colonne et un sens, annoncés par `aria-sort`. Plus de 10 lignes : recherche, tri, filtres, 10 premières visibles, « Voir les suivantes » (référentiel § 6).

**Format mobile sans défilement horizontal** (de 320 à 699 px) : le tableau cesse d'être un tableau visuel. Chaque ligne devient une `.carte-op` empilée :
```
[ Référence                         ] [ pastille de fiabilité ]
  Catégorie
  Marge unitaire        0,00 €  (montantHtml)
  Autonomie             00 jours
  Valeur du stock       0,00 €
  Couverture            000 %
  [ Détail ▸ ]  (un seul niveau de chevron, ouvre les colonnes restantes)
```
- Le tri et les filtres restent : un `<select>` « Trier par » + un bouton de sens, et les filtres en une rangée repliable. Le défilement horizontal est interdit à toute largeur (épreuve § 8).
- Aucune colonne n'est coupée : ce qui n'est pas dans la carte est dans le détail de la ligne (niveau 3), rien n'est supprimé.
- Les marques d'en-tête restent accessibles aux lecteurs d'écran (structure `role="table"` conservée, ou liste avec libellés associés ; choix d'implémentation, annoncé dans la PR).

### 5.4 Premier écran (référentiel § 8, point 8)

- **375 × 812** : bandeau fictif, en-tête compact (photo, titre, ligne de contexte), onglets, **Zone 2 sur deux rangs** (quatre cartes en 2 × 2) ; la Zone 3 démarre sous la ligne de flottaison ou juste dessus. Le tableau et le graphique sont sous le pli.
- **1280 × 800** : bandeau, en-tête, onglets, Zone 1, **Zone 2 sur une rangée de quatre**, Zone 3 visible ; le graphique commence sous le pli.
Fonction (piloter les achats), situation principale (couverture et besoin de financement) et action (simuler) sont visibles sans défiler. À mesurer sur la page livrée ; ce n'est pas un jugement d'apparence.

### 5.5 Graphique de couverture

Un seul axe vertical, **en euros HT** ; l'axe horizontal est le temps (jours depuis la commande). Aucun deuxième axe, aucune unité mélangée.

Éléments, tous nommés dans une légende écrite :
1. **Ligne d'achat** : horizontale au montant de la commande HT.
2. **Ventes cumulées HT** : courbe en **trait plein** pour le réalisé (jusqu'au jour courant), en **pointillé** pour la projection (au-delà). Le pointillé est aussi décrit dans la légende en toutes lettres (« Projection, hypothèse de rythme de vente affiché »).
3. **Échéance fournisseur** : repère vertical, libellé « Échéance (délai supposé : 30 jours) » dans le cas d'un délai supposé.
4. **Point de couverture** : croisement de la courbe de ventes et de la ligne d'achat, étiqueté avec sa date. S'il n'y a pas de croisement avant l'échéance, aucun point n'est dessiné et le texte dit « Non couvert à l'échéance, reste X € » (valeur de la Zone 2).

Contraintes :
- Pas d'information portée par la couleur seule (trait plein ou pointillé, étiquettes écrites) ; couleurs réservées au sens métier ; jetons Jour et Nuit.
- Alternative textuelle : un résumé écrit sous le graphique (« À l'échéance, les ventes cumulées atteignent 000 % de l'achat ») et le tableau de points accessible par un bouton. Le graphique est en SVG ; `role="img"` avec `<title>` et `<desc>`.
- Le taux **n'est pas plafonné** : au-delà de 100 % la courbe dépasse la ligne d'achat et le chiffre le dit.
- Réalisé et projection ne sont **jamais** le même trait : une projection n'est jamais présentée comme un mesuré.
- CLS : le cadre du graphique a sa hauteur dès le premier rendu (voir § 5.6).

### 5.6 CLS à 0 (patron R4)

Les données fictives sont locales, donc connues au premier rendu ; la page est pourtant écrite **comme si** elles pouvaient arriver tard, pour que PA-3 ne casse rien :
- Aucun bloc visible sous la synthèse tant que la synthèse n'est pas rendue (`visibility:hidden` sur le corps, comme `data-synthese="attente"` de Cockpit).
- Les places d'attente prennent une hauteur **mesurée** : la plus haute carte rendue, mémorisée avec la largeur du viewport (clé locale `nexus.achats.hauteurs`, sur le patron de `nexus.cockpit.urgences`). **Sans mesure, aucune réserve, jamais une estimation en pixels.**
- Le cadre du graphique est dimensionné par `aspect-ratio` fixé en CSS (donc par une règle, pas par une estimation de contenu) ; le tableau en cartes mobile n'ajoute rien après le premier rendu.
- Titre d'en-tête, ligne de contexte et libellés : une ligne, ou une réserve de deux lignes sous 700 px (leçon de R4).
- Le bandeau de l'environnement de test est posé avant le premier rendu (R4, `nexus-bandeau-environnement.js`) : aucun décalage de 46 px.
- Les changements d'onglet n'ont pas à être sans décalage (l'utilisateur les déclenche) ; la mesure de CLS porte sur le chargement et sur la relecture, comme pour Cockpit, avec `hadRecentInput` ignoré.

### 5.7 États (référentiel § 7, point 9)

| État | Rendu | Dans PA-1 |
|---|---|---|
| Chargement | squelette `.nsk-sec`, places d'attente mesurées | présent (jeu local lu tout de suite) ; sert de patron à PA-3 |
| Aucune donnée | « Aucun achat à afficher avec ces filtres. » + bouton « Effacer les filtres » | présent (filtre vide) |
| Erreur | « Les données n'ont pas pu être lues. » + « Réessayer » | prévu dans le composant, non déclenché en PA-1 (aucune lecture) ; testé par un jeu d'erreur interne |
| Donnée non fiable | pastille « Estimé » ou « Non disponible » écrite sur la valeur | présent, voir § 7 |
| Partiel | source manquante **nommée** (comme R4) | prévu, utilisé en PA-3 |

---

## 6. Menu, page, accès

### 6.1 Entrée de menu (`nexus-navigation.js`)

Entrée proposée dans `MODULES` (lignes 28 à 87 environ), juste après `mod-produits` (ligne 40, `rangMenu:8`) :
```js
{id:'mod-achats', libelle:'Pilotage des achats', desc:'Comprendre, simuler et décider vos achats.',
 href:'NEXUS-Achats-v1.html', acces:'gestion', forfait:null, groupe:'Performer',
 icon:'assets/icons/icon-produits.png' /* temporaire ; icône v2 dédiée à demander sur #409 */, iconeV2:true, rangMenu:8.5}
```
- Groupe `Performer` (`ORDRE_GROUPES`, ligne de `ORDRE_GROUPES`).
- **Pas de `recherche`, pas de `raccourci`, pas d'`explorer`** en PA-1. Raison : `recherche:'manager'` exposerait la page aux managers dans l'index, ce que la phase fictive interdit ; `explorer` doit correspondre champ par champ à un bloc HTML écrit à la main dans `NEXUS-App-v1.html` (`test_navigation_registre_20261213.js`, lignes 38 et 41). Ils s'ajoutent à PA-3, avec l'ouverture aux managers. Les mots-clés de recherche (`MOTS_CLES`) idem.
- L'épreuve du registre exige déjà : `id` de forme `mod-[a-z0-9-]+` unique, `href` unique, fichier présent (ligne 57), garde `nexusRequireGestion` dans la page pour `acces:'gestion'` (ligne 68). Notre page l'a (§ 6.2). Le fichier `test_navigation_reference_20261213.json` (« production identique, aux écarts nommés près ») devra recevoir le nouvel élément de menu : c'est une mise à jour prévue, pas une régression.

### 6.2 Page dans `nexus-auth.js` (classement d'accès)

`test_acces_hors_service_20260916.js` exige que **tout écran du dépôt soit classé** (commentaire de `nexus-auth.js` lignes 225 à 231). La page est ajoutée à une des listes de `nexus-auth.js` (bloc `NEXUS-ACCES-REGLE`, lignes 233 à 345).

### 6.3 Icône

Le contrat du registre dit : « icône manquante = la demander sur #383 » (skill). **Décidé** : pas d'emoji (le référentiel les proscrit) ; `assets/icons/icon-produits.png` avec `iconeV2:true`, temporairement. L'icône v2 dédiée est demandée par Guardian sur #409.

### 6.4 Accès « gérant et créateur seulement » : lecture du code

**Ce qui existe** (lu dans `origin/production` 497f9f5f) :

| Mécanisme | Fichier : lignes | Qui passe | Convient ? |
|---|---|---|---|
| `nexusEstManager(employee)` | `nexus-auth.js` 421 à 423 | `manager` **et** `gerant` | non : laisse passer le manager |
| `nexusRequireGestion(employee, { createur })` | `nexus-auth.js` 428 à 433 | manager, gérant ; créateur si l'option est passée ; sinon renvoi vers `NEXUS-App-v1.html?garde=gestion` | non seul : laisse passer le manager. Mais c'est la garde que l'épreuve du registre exige pour `acces:'gestion'` |
| Garde créateur directe : `if (!employee.est_createur) { … '.locked' … return; }` | `NEXUS-Admin-Sites-v1.html` 447 à 450 ; `NEXUS-Debug-Createur-v1.html` 454 | créateur seul | patron d'affichage du refus, pas la règle voulue |
| `acces:'createur'` du registre | `nexus-navigation.js` (en-tête et `mod-admin`) ; consommé par `nexus-recherche.js` ligne 56 et `nexus-favoris.js` lignes 10 à 12 | créateur | décrit sans autoriser (le commentaire d'en-tête le dit : « Ce module DÉCRIT, il n'AUTORISE rien ») |
| `employee.role_reel` | `nexus-auth.js` ligne 121 | valeur d'origine du rôle (`role` peut être simulé sur l'Inventaire, lignes 125 à 130) | à utiliser plutôt que `role` pour une règle de rôle |
| `peutVoirOnglet(role, estCreateur)` / `peutVerifier` | `nexus-politique-tarifaire-ecran.js` 313 et 479 | gérant, manager, créateur / gérant, manager hors créateur | locaux à un écran, mauvaises règles |

**Conclusion : aucun mécanisme existant ne dit « gérant ou créateur, pas manager ».** Le plus petit à proposer, sans toucher au code partagé :

```js
// dans NEXUS-Achats-v1.html, juste après nexusRequireAuth()
if (!nexusRequireGestion(employee, { createur: true })) return;          // employé : renvoyé à l'Accueil (garde existante, exigée par l'épreuve du registre)
const gerantOuCreateur = employee.role_reel === 'gerant' || employee.est_createur === true;
if (!gerantOuCreateur) { /* manager : écran refusé, texte écrit, aucune donnée chargée */ return; }
```
- Le manager voit un texte écrit et calme (« Pilotage des achats est en préparation. Il s'ouvrira aux managers avec les données de la station. »), **avant tout chargement du jeu** ; le jeu est local mais le principe (« garde avant données ») est celui de la garde des écrans de gestion (commentaire de `nexus-auth.js` ligne 426).
- La règle tient dans une petite fonction **pure de la page** (`peutVoirAchats(employee)`), testable sans navigateur, qui deviendra `nexusEstManager(employee)` quand les managers y seront admis (PA-3) : une ligne à changer.
- **Ce n'est pas une habilitation** : la RLS reste la seule vraie porte (commentaire de `nexus-auth.js` 417 à 419). En PA-1 la page ne lit rien, donc rien n'est à protéger côté base ; en PA-3 les lectures passeront par les politiques existantes.

**Visibilité de l'entrée de menu pour un manager.** Aucun mécanisme existant ne filtre le menu par rôle : `groupesMenu()` (`nexus-navigation.js`) ne reçoit aucun rôle, et le seul filtre du menu latéral est le forfait (`nexus-desktop.js` lignes 1167 et 1195). Deux options :
- **A (retenue)** : l'entrée est visible de tout manager ; le clic mène à l'écran refusé (texte écrit). Zéro changement de code partagé. Défaut : une entrée qui refuse.
- **B** : champ de registre optionnel `reserve:'gerant'`, lu par `groupesMenu()` et par `nexus-desktop.js` pour masquer l'entrée. Plus propre, mais touche trois fichiers partagés (menu, desktop, épreuve du registre) pour un état provisoire.
Question 2, § 13.

**Classement d'accès (`nexus-auth.js`).** **Décidé : consultation.** `NEXUS_PAGES_OPERATIONNELLES` (ligne 293, défaut ; Produits y est, ligne 302) exige un service ouvert et le pointage du jour ; `NEXUS_PAGES_CONSULTATION` (ligne 238 ; Capital ligne 261, Paye, Campagnes) ne l'exige pas. Un écran de pilotage de gérant qui ne crée ni service ni shift ni pointage relève de la **consultation** : proposition `NEXUS_PAGES_CONSULTATION`. À confirmer (question 1, § 13) ; c'est un choix de gérant, pas un détail.

---

## 7. Jeu fictif nommé

Un objet `JEU_FICTIF_ACHATS_V1` dans un fichier à part, `nexus-achats-jeu-fictif.js`, **sans réseau, sans lecture du client Supabase, sans identifiant de station** : le site n'y figure que comme valeur de configuration (`site: null` en PA-1 ; `'vito-sainte-marie'` ne sera qu'une donnée de PA-3). Le fichier est chargé par la page seule.

Contenu (valeurs fictives, pseudonymes génériques, aucun nom d'article ou de personne réel) :
- **Références** : 12 lignes « Référence fictive 01 » à « 12 », réparties en 3 catégories fictives (« Catégorie A », « B », « C »). Douze, pour dépasser dix et exercer « 10 premières lignes + voir les suivantes ».
- Pour chaque référence : prix d'achat HT, prix de vente HT, TVA, quantité vendue sur la période, stock, conditionnement.
- **Cas limites voulus** (pour que les rendus d'états existent et soient éprouvés) :
  - une référence **sans prix d'achat** → marge, taux, valeur de stock en « Non disponible » (jamais 0) ;
  - une référence **à prix de vente nul** → taux de marque « Non disponible » ;
  - une référence **à couverture supérieure à 100 %** (140 %, non plafonnée) ;
  - une référence **non couverte à l'échéance** (besoin de financement positif) ;
  - une référence au **délai fournisseur supposé** (hypothèse affichée) ;
  - une référence **à stock initial écoulé d'abord** (affectera le délai d'autofinancement en PA-2).
- Une commande simulée de départ (quantité, conditionnement, échéance) pour le graphique.
- Étiquette de fiabilité portée **par valeur** (`mesure | estime | non_disponible`), avec ses hypothèses : le jeu est écrit dans la forme que le moteur PA-2 rendra (`{ valeur, fiabilite, hypotheses }`), pour que le branchement ne change pas la page.

**Calculs en PA-1 : aucun moteur.** Les formules sont celles du cahier (PA-2). Pour ne pas bâtir un calcul parallèle, la page de PA-1 **ne calcule pas** : les résultats du jeu sont des **valeurs écrites dans le jeu** (cohérentes entre elles, vérifiées par une épreuve d'arithmétique dans la PR), y compris pour le simulateur, où les scénarios sont des tables pré-calculées (voir § 7.1). Quand PA-2 sera livré, la page l'appellera ; c'est le seul changement. Question 6, § 13 : acceptable, ou PA-1 doit-il attendre le moteur ?

**Alignement sur le cahier (extraits exacts, Guardian, commentaire 7753733823 sur #409).** Le jeu fictif porte les témoins du cahier :
- **Exemple de la section 2** : 100 unités commandées, prix d'achat HT 1,50 €, prix de vente HT 3,00 €, commande 150,00 € HT, délai fournisseur 30 jours (hypothèse), 70 unités vendues à 30 jours, CA HT 210,00 €, coût des marchandises vendues 105,00 €, marge brute réalisée 105,00 €, stock restant 30, valeur du stock restant 45,00 €, marge potentielle restante 45,00 € (non additionnée à la marge réalisée), seuil de couverture atteint à la 50e unité, couverture 140 %. La date de couverture « J22 » de la maquette du gérant n'est pas dans le cahier : elle n'est pas utilisée.
- **Scénarios de la section 12** (prix d'achat 1,50 €, prix de vente 3,00 €, 60 ventes prévisionnelles sur 30 jours, stock initial nul) :

| Indicateur | 60 unités | 100 unités | 150 unités |
|---|---|---|---|
| Achat HT | 90,00 € | 150,00 € | 225,00 € |
| CA HT à 30 jours | 180,00 € | 180,00 € | 180,00 € |
| Couverture | 200 % | 120 % | 80 % |
| Marge réalisée | 90,00 € | 90,00 € | 90,00 € |
| Stock restant | 0 | 40 | 90 |
| Valeur restante | 0,00 € | 60,00 € | 135,00 € |
| Besoin résiduel | 0,00 € | 0,00 € | 45,00 € |

Vocabulaire retenu pour les textes de la page, tiré de la section 10 du cahier : « Achat couvert par les ventes », « Couverture commerciale atteinte », « Besoin de financement commercial estimé », « Échéance fournisseur couverte en projection ». La page n'annonce jamais une trésorerie disponible ni un bénéfice net.

**Arbitrages de Guardian (commentaire 7753928842), appliqués par cette mise à jour et par le code** : classement d'accès consultation ; menu option A avec texte écrit calme pour un manager ; `montantHtml` extrait dans `nexus-montant.js` en commit séparé et en premier ; icône `assets/icons/icon-produits.png` (`iconeV2:true`), pas d'emoji ; action prioritaire au libellé neutre « à examiner » ; trois scénarios pré-calculés, ailleurs « Non disponible en PA-1 » ; libellé « Pilotage des achats » partout ; trois périodes ; photo par défaut = bannière Produits ; pastille de fiabilité locale à la page, `nexus-badge-etat.js` non modifié ; canal #409.

### 7.1 Simulateur (onglet)

Deux colonnes sur bureau, une sous 700 px : paramètres, puis résultats.

- **Paramètres** (champs `<input>` écrits, avec unité) : quantité commandée, conditionnement, prix d'achat HT, prix de vente HT, ventes par jour, stock initial, délai fournisseur (jours), variation de prix de vente (%, hypothèse).
- **Résultats immédiats** : ils se recalculent à chaque saisie, sans bouton « Calculer » (aucun appel réseau). Montant de commande, seuil d'autofinancement, taux de couverture, besoin résiduel, marge réalisée et potentielle (sur deux lignes séparées), stock et valeur résiduels, graphique de couverture.
- **Saisie exacte toujours possible** : chaque paramètre est un champ numérique libre (`inputmode="decimal"`, virgule décimale acceptée) ; un curseur éventuel est **un complément**, jamais le seul moyen, et se synchronise avec le champ. Les valeurs hors plage sont acceptées et signalées en texte, pas rabotées en silence.
- **Réinitialiser** : un bouton qui rend les paramètres **aux données d'origine du jeu** et le dit (« Valeurs d'origine rétablies »). Un second libellé distingue « Réinitialiser » (retour au jeu) de « Effacer » (champs vides, résultats « Non disponible »).
- **Rien n'est enregistré** : aucun `localStorage`, aucun envoi, aucun brouillon. Une ligne écrite en permanence : « Simulation non enregistrée. Elle disparaît quand vous quittez la page. » (La mesure de hauteur du § 5.6 est un repère de rendu, pas une donnée de simulation.)
- **Un délai fournisseur supposé est une hypothèse affichée** : le champ porte la mention écrite « Hypothèse » tant qu'il ne vient pas d'une condition fournisseur lue.
- **Aucune hausse de ventes n'est supposée après une baisse de prix** : la variation de volume est une hypothèse saisie par l'utilisateur, jamais calculée par la page.
- Pour PA-1, **trois scénarios** (60, 100 et 150 unités ; témoins du cahier ci-dessus) sont des tables pré-calculées ; une saisie hors de ces trois valeurs affiche un résultat **« Non disponible en PA-1 » écrit**, pas un calcul inventé. C'est la conséquence directe de ne pas calculer avant PA-2 (question 6).

---

## 8. Règles du cahier : où chacune apparaît

| Règle | Où elle se voit | Épreuve |
|---|---|---|
| Quatre dimensions jamais confondues | Zone 2 : dimension écrite sur chaque carte ; aucun total de grandeurs différentes ; rotation dans le tableau | pas de carte sans libellé de dimension ; aucun texte « total » entre dimensions |
| Base HT cohérente | « HT » écrit dans chaque libellé de montant ; aucun montant TTC | tout libellé de montant porte « HT » |
| Trois niveaux de fiabilité, toujours écrits | pastille « Mesuré » / « Estimé » / « Non disponible » sur chaque valeur ; texte, jamais couleur seule | aucune valeur sans pastille |
| Donnée absente jamais zéro | « Non disponible » (« — » via `montantHtml`) ; jamais « 0 » | une absence ne se rend jamais « 0 » |
| Délai fournisseur supposé = hypothèse affichée | mention « Hypothèse » sur le délai, la couverture et l'échéance qui en dépendent | mutant : mention retirée |
| Couverture commerciale ≠ trésorerie | mention écrite sur la carte et le graphique ; le mot « trésorerie » n'est jamais un intitulé de chiffre | mutant : mention retirée |
| Taux de couverture non plafonné | 140 % s'écrit 140 % ; la courbe dépasse la ligne d'achat | mutant : plafonnement à 100 % |
| Aucun indicateur isolé ne déclenche un retrait | aucune action de retrait ; la Zone 3 est une étude | recherche textuelle : aucun libellé « retirer » ; mutant : bouton retrait |
| Aucun score opaque | pas de note globale ; la fiabilité d'ensemble est la moins fiable des fiabilités, écrite | aucune valeur « score » ni note chiffrée sans règle |
| Aucun seuil validé | aucun seuil dans la page ; aucune couleur d'alerte déclenchée par un seuil ; aucun « Conserver / Étudier / Retrait » | aucune table de seuils dans la page ni dans le jeu |

---

## 9. Icônes d'information (R5)

Chaque libellé d'indicateur, de colonne et de paramètre porte un emplacement d'icône d'information :
- un `<button type="button" class="info" data-definition="<cle>" aria-label="Définition : <libellé>">` ;
- **sans texte** en PA-1 : la clé est prévue, la définition n'est pas écrite. Le bouton ouvre, en PA-1, **rien** (état désactivé annoncé : `aria-disabled="true"`, libellé « Définition à venir »). Aucun bouton sans destination réelle (skill) est respecté en le **désactivant et en le disant**, pas en le cachant ;
- les clés (`taux_de_marque`, `taux_de_marge`, `autonomie`, `seuil_autofinancement`, `taux_de_couverture`, etc.) sont celles que R5 déposera dans `nexus-definitions.js` (fiche #633). **Ce fichier n'existe pas dans `origin/production`** ; la page ne l'invente pas ;
- **Rien n'est écrit en dur dans la page** : ni définition, ni formule, ni exemple.

---

## 10. Composants nouveaux et exceptions à la charte

Composants nouveaux (à déclarer dans la PR du code) :
1. **Pastille de fiabilité** (Mesuré / Estimé / Non disponible) : `nexus-badge-etat.js` n'a pas ce vocabulaire (lecture du fichier : aucun de ces états). Sémantique : texte toujours écrit, icône décorative, jetons `--t-*` ; ne réutilise pas les couleurs de gravité.
2. **Graphique de couverture** (SVG) : aucun graphique n'existe dans le dépôt qui convienne à ce cas ; sa construction est un module à part, pur, testable.
3. **Tableau en cartes sous 700 px** : composant propre à Achats, sur la base de `.carte-op`.
4. **Onglets** : `role="tablist"` écrit pour la page ; si un composant d'onglets existe déjà dans une page de référence, il est préféré (à vérifier à l'écriture du code et annoncé).

Exceptions à la charte : **aucune demandée** (icône de Produits reprise temporairement, § 6.3).

---

## 11. Épreuves prévues (avec mutants)

Toutes sur l'arbre construit (`outils/build-isole.sh`) ; aucune lecture réseau ; aucune valeur réelle.

**Charte** : `test_charte_interface.js` : 0 écart ; `test_theme_jour_pages_20261102` : aucun `#hex` dans la page ; aucune couleur en dur ; polices Plex et Manrope ; aucun emoji d'état ; aucune bordure latérale colorée sur `.carte-op`.
- Mutants : couleur `#hex` ajoutée ; `border-left` coloré ; emoji d'état ; police système.

**Géométrie** (Playwright, 320, 375, 390, 768, 1024, 1280, 1440 px, Jour et Nuit) : aucun chevauchement entre cartes (`getBoundingClientRect`), aucun débordement horizontal (`scrollWidth ≤ clientWidth`) ni dans le tableau mobile, cibles tactiles ≥ 44 px, pas de texte tronqué dans les cartes de la Zone 2.
- Mutants : `min-width` forçant un défilement horizontal ; carte à largeur fixe ; ligne de tableau sans retour à la ligne.

**CLS** (`PerformanceObserver`, `layout-shift`, `hadRecentInput` ignoré) : valeur **0** à 320, 390, 1280 px, Jour et Nuit, jeu complet et jeu filtré à vide, sous processeur ralenti ×6. Tolérance proposée : **0,001**, justifiée par la plus petite ligne de texte qui bouge (R4 : 0,0049, cinq fois la tolérance) ; si la mesure reste à 0 exact, aucune tolérance n'est utilisée. Mesure réutilisant `outils/recette/cockpit-cls/mesure-cls.js` (ou sa généralisation, à annoncer). On ne mesure que la valeur lue, jamais l'apparence.
- Mutants : bandeau d'environnement reposé en retard ; réserve estimée en pixels au lieu de mesurée ; corps visible avant la synthèse ; graphique sans `aspect-ratio`.

**Menu** : l'entrée `mod-achats` existe, groupe Performer, juste après Produits, `href` = `NEXUS-Achats-v1.html`, la page existe ; `test_navigation_registre_20261213.js` et sa référence mises à jour au même commit ; aucune entrée `recherche`, `raccourci` ni `explorer` en PA-1.
- Mutants : `href` erroné ; entrée retirée ; groupe changé ; page absente.

**Accès** : la fonction pure `peutVoirAchats` est éprouvée : gérant passe, créateur passe, **manager refusé**, employé refusé, `role_reel` prioritaire sur `role`, employé nul refusé ; la page, chargée dans le navigateur avec un faux client (jamais Supabase), montre l'écran de refus à un manager **sans charger le jeu** (le script du jeu n'est pas évalué, mesuré par un compteur) ; l'épreuve du registre (garde `nexusRequireGestion` présente) et `test_acces_hors_service_20260916.js` (page classée) passent.
- Mutants : garde retirée ; manager admis (`nexusEstManager` au lieu de la règle) ; ordre inversé (jeu chargé avant la garde) ; page non classée.

**Règles du cahier** : celles du § 8, par lecture du DOM rendu : montants « HT », pastilles présentes, « Non disponible » jamais « 0 », mention de couverture, hypothèse de délai, taux non plafonné (jeu à 140 %), aucun libellé de retrait, aucun seuil.
- Mutants : plafonnement à 100 % ; absence rendue « 0 » ; mention « trésorerie » comme intitulé ; hypothèse non marquée.

**Jeu fictif** : aucun appel `fetch`, aucune adresse Supabase, aucun identifiant de station, aucun nom d'article ou de personne ; cohérence arithmétique des valeurs entre elles ; cas limites présents (§ 7).
- Mutants : une adresse réseau dans le jeu ; un identifiant de site écrit.

**Simulateur** : saisie exacte (virgule), réinitialisation (retour au jeu), rien d'écrit dans `localStorage` (hors la clé de hauteur du § 5.6), hors des trois scénarios, « Non disponible en PA-1 ».
- Mutants : valeur arrondie à la saisie ; `localStorage` écrit ; réinitialisation sans effet.

**Mouvement** : survol 180 ms ; `prefers-reduced-motion` : aucun déplacement.

---

## 12. Reporté à PA-3 (et au-delà)

- Toute lecture de données (`products`, `stock_releves`, `product_locations`), le filtrage par site, la fiabilité calculée.
- L'appel au moteur PA-2 ; les formules du cahier ne sont pas réécrites dans la page.
- L'ouverture aux managers (une ligne de garde) ; `recherche`, `raccourci`, `explorer`, mots-clés ; icône v2.
- Les textes d'aide (R5, `nexus-definitions.js`).
- Les données d'achat réelles : réceptions, factures, conditions de règlement (aucune aujourd'hui : `campagne_livraisons`, `campagne_commandes`, `fournisseurs_conditions` sont vides). La **couverture réelle d'un achat n'est donc pas mesurable** : en PA-3 la carte « Couverture des achats » affichera « Non disponible » pour du réel, et « Estimé » seulement pour une simulation.
- Assortiment et Pareto, seuils d'orientation (Conserver, Étudier, Retrait), décisions et mesure avant/après, Dates courtes, remontées vers Cockpit et Brief, facings.
- La photo d'en-tête du gérant (remplacement de fichier).

---

## 13. Points ouverts et questions pour le gérant

**Réponses de Guardian (commentaire 7753928842) : points 1 à 10 tranchés ; la fiche est acceptée.** Le texte ci-dessous est conservé tel que revu ; les réponses sont reportées aux endroits concernés (§ 1, § 2, § 4, § 6, § 7).

1. **Classement d'accès** : `NEXUS_PAGES_CONSULTATION` (recommandé : gérant sans service ouvert) ou `NEXUS_PAGES_OPERATIONNELLES` (comme Produits : service ouvert et pointage exigés) ?
2. **Menu pour un manager** : option A (entrée visible, écran refusé, aucun code partagé) ou option B (entrée masquée par un champ de registre, trois fichiers partagés touchés pour un état provisoire) ?
3. **`montantHtml`** : l'extraire d'abord dans `nexus-montant.js` partagé (commit séparé, épreuves de Cockpit rejouées) ou accepter une exception ? (Copier est exclu : l'épreuve R3b l'interdit.)
4. **Icône du menu** : emoji de repli en PA-1, icône v2 à demander sur #383 ?
5. **Règle de choix de l'action prioritaire** (Zone 3) : « la référence qui immobilise le plus de stock » est-elle acceptable avant tout arbitrage de seuil, sachant qu'elle ne propose jamais un retrait ?
6. **Moteur** : PA-1 sans calcul (valeurs écrites dans le jeu, simulateur à trois scénarios pré-calculés) ou PA-1 qui attend le moteur PA-2 pour un simulateur libre ?
7. **Passage du cahier** : le détail de l'exemple chiffré (100 unités, scénarios 60, 100, 150) et les libellés exacts des quatre dimensions, pour que le jeu fictif porte les mêmes témoins que PA-2.
8. **Libellés de menu et de page** : « Achats » (menu) et « Pilotage des achats » (titre) ?
9. **Période et catégorie du jeu fictif** : les trois périodes proposées (§ 5.2) suffisent-elles ?
10. **Où publier cette fiche** : elle est un fichier du dépôt (`docs/conception/achats/`), à publier sur #409 par Guardian ou le coordinateur (je ne publie rien sur #409). Le skill cite #383 pour les fiches de conception, la consigne cite #409 : la destination retenue est #409.

---

## 14. Ce que cette fiche ne fait pas

Pas de code, pas de maquette visuelle jugée, pas de lecture Production, pas d'outil Supabase, pas de migration, pas de seuil, pas de texte de définition. Les valeurs ci-dessus sont fictives ou des exemples de forme ; aucun nom de personne ou d'article réel.

## 15. Arbitrages du gérant sur PA-2 (Guardian 7754847334) : quatre états, motifs expliqués, stock initial

Cette section prime sur tout ce qui précède quand il y a divergence (en particulier sur « trois niveaux de fiabilité » et sur « Non disponible en PA-1 »).

**Quatre états, toujours écrits.** `mesure`, `estime`, `simule`, `non_disponible`, affichés « Mesuré », « Estimé », « Simulé », « Non disponible » dans la pastille locale à la page (jetons seulement ; le texte est toujours écrit, la forme du trait double la couleur : plein, tireté, double, pointillé). `nexus-badge-etat.js` n'est pas touché. Tout résultat de scénario ou de simulateur est « Simulé » et la page affiche l'étiquette « Simulation ».

**Chaque « Non disponible » est expliqué.** Il est toujours suivi de son motif et d'une explication lisible : ce qui manque, et comment l'obtenir (principe du gérant : « NEXUS doit être capable d'expliquer un résultat autant que son impossibilité à le calculer »). Dictionnaire de motifs de la page : `prix_achat_absent`, `prix_vente_nul`, `prix_vente_absent`, `aucune_vente_observee`, `stock_initial_absent`, `quantite_absente`, `ventes_absentes`, `calcul_libre_non_branche`. Un motif inconnu s'affiche « Motif non documenté » et rougit l'épreuve. Épreuve : aucun « Non disponible » (valeur ou pastille) sans explication affichée, avec mutants.

**Simulateur et stock initial.**
- Le stock initial est prérempli depuis le dernier relevé disponible (en PA-1, un relevé daté du jeu fictif), avec la mention « Estimé », sa date et son ancienneté en jours ; la quantité reste modifiable. La modifier passe le résultat en « Simulé » ; « Réinitialiser » rétablit le relevé.
- Restent affichés sans stock initial : marge unitaire, taux de marge, taux de marque, ventes par jour, montant de commande, seuil d'autofinancement en unités, plafond simple (ventes prévues sur 30 jours divisées par le prix d'achat, arrondi à l'unité inférieure). Ce sont de simples rapports de la saisie, calculés par la page ; le moteur complet reste PA-2.
- Sans stock initial : le délai et la couverture propres à une livraison sont « Non disponible », motif `stock_initial_absent`.
- Les trois scénarios (60, 100, 150 unités) restent pré-calculés dans le jeu (« Simulé ») ; toute autre combinaison est « Non disponible », motif `calcul_libre_non_branche`.

**Vocabulaire de la méthode.** « Attribution économique FIFO » (le stock présent avant la livraison s'écoule en premier ; seules les ventes au-delà sont attribuées à la commande). Jamais « rotation physique ». Épreuve et mutant.

**Réponse à la question « moteur dans la page » (coût de l'empilement sur PA-2).** Non retenu pour PA-1 : le moteur exige trois modules supplémentaires et une mise à jour (`simule`) est en cours dans #637. La concordance moteur / cahier est éprouvée dans #637 ; l'empilement sera refait sur la tête à jour au moment de fusionner.

## 16. Corrections de la recette de Guardian (7755320062)

Cette section prime sur les §§ 5 et 15 en cas de divergence.

1. **Une explication par ligne ou par bloc.** Dans le tableau, les cellules disent seulement « Non disponible » ; le motif est expliqué UNE fois sous la référence. Même règle sur une carte et dans un bloc de résultats du simulateur.
2. **Hypothèse dite une fois.** L'hypothèse commune d'une colonne (couverture : délai fournisseur supposé ; autonomie : rythme observé) est écrite dans la légende du tableau ; en cellule ne restent que la valeur et la pastille d'état. Une cellule dont l'hypothèse diffère la dit.
3. **Une pastille par bloc de simulation** (« Simulation », état « Simulé »). Aucune pastille sous chaque valeur ; une valeur n'en porte une que si son état diffère de celui du bloc.
4. **Tableau principal à six colonnes** : Référence, Marge unitaire HT, Autonomie, Valeur du stock HT, Couverture, Fiabilité. Marge unitaire plutôt que marge de la période : c'est la seule marge comparable d'une référence à l'autre ; la marge de la période est la carte « Rentabilité ». Catégorie, taux de marge, taux de marque et note : dans le détail de la ligne (bouton « Détail »). Le tri reste possible sur ces trois champs. Mobile : cinq lignes d'abord, puis « Voir les suivantes ».
5. **Graphique de la vue d'ensemble** : 240 px de haut au bureau (hauteur réservée), 640 x 280 au téléphone.
6. **En-tête mobile** : le bouton Menu a sa propre ligne au-dessus du titre (même principe que la sous-page compacte) ; épreuve sur les rectangles du texte de 320 à 430 px.
7. **Manager** : les trois onglets sont masqués au-dessus du message de préparation.
8. **Surtitre** : « NEXUS · PRODUITS ».
9. **Un seul calcul, une seule voix** (à venir) : la page ne gardera aucune formule ; tout viendra du moteur PA-2, empilé sur sa tête à jour.

## 17. Nom affiché : Optima (décision du gérant, Guardian 7755968173)

La fonctionnalité s'appelle **Optima**. « Pilotage des achats » reste sa description fonctionnelle. Ce paragraphe prime sur « Pilotage des achats partout » (§ 1, § 6, arbitrage 8).
- Titre : « Optima » ; phrase sous le titre : « Acheter juste. Vendre mieux. » ; surtitre : « NEXUS · PRODUITS ».
- Menu : libellé « Optima », description « Pilotage des achats : acheter juste, vendre mieux. », rang 9,5 inchangé.
- Onglet du navigateur : « Optima · Pilotage des achats ».
- Texte du manager : « Optima est en préparation. Il s'ouvrira aux managers avec les données de la station. »
- Inchangés : fichier `NEXUS-Achats-v1.html`, identifiant `mod-achats`, liens, noms d'épreuves.
- Typographie du titre : traitement partagé de `nexus-entete.css`, variante `nx-entete--grand` comme Tempo (Manrope 500, 52 px au bureau, 38 px sous 641 px), aucune surcharge locale ; même balise Google Fonts que Tempo.
- Photo d'en-tête fournie par le gérant (`assets/achats/`, 3:1, aplat sombre à gauche) : au bureau, texte sur l'aplat ; sous 900 px, la photo devient une bande au-dessus et le texte se pose dessous.

## 18. Alignement sur NEXUS-REFERENTIEL-CONCEPTION v1.3

La page applique la v1.3 : montants 12.1 (`montantHtml`, un seul composant), cartes 12.2, quatre états 12.3, un seul calcul 12.4 (point 8, après la tête à jour de #637), mouvement 12.5, en-tête 12.6 (photo, titre au traitement partagé), bulles 12.7, hypothèses 12.8, recette et mutants 12.10.

### Délai fournisseur (décisions 7756082518 et 7756116372)
- Défaut : `DELAI_FOURNISSEUR_SUPPOSE` du moteur, jamais recopié dans la page (tant que la page ne charge pas le moteur, elle lit `delai_fournisseur_defaut_jours` du jeu fictif ; point 8 le remplace).
- Icône (i) active partout où le délai entre dans un résultat (deux cartes, graphique, légende, paramètre, trois résultats, deux lignes de comparaison) : survol, focus, toucher ; texte exact de la décision. C'est la seule icône (i) active avant R5. Le texte de la bulle est local à la page, à migrer au référentiel au lot R5.
- Simulateur : champ modifiable, prérempli au défaut du moteur (« Estimé ») ; toute autre valeur : « Simulé » et l'icône disparaît des résultats ; Réinitialiser rétablit le défaut du moteur.
- Un délai réel connu (import ou condition fournisseur) remplace le défaut : l'icône disparaît, résultat « Mesuré ».
- Paramétrage par station ou par fournisseur : hors PA-1 à PA-3 (il demande un stockage). Options à lister en fiche PA-3 : `fournisseurs_conditions` (délai par fournisseur) et le réglage par site existant dans d'autres modules ; choix et migration soumis au gérant.

### Reveal (7756140600)
Skeleton et Reveal chargés, déclenchement par `nsk-ready`, durées lues dans les jetons `--m-*`. Count sur les quatre indicateurs : `data-count` porte la valeur officielle, le chiffre est déjà formaté au premier rendu. Montage avec `montantHtml` : seule la partie entière (`.mnt-ent`) devient compteur, les centimes restent ceux du composant ; valeur négative : pas de compteur. Motion : cinq sections de la vue d'ensemble, décalage plafonné par les jetons. Transition : ancienne vers nouvelle valeur dans le simulateur. Mouvement réduit : tout est coupé.

### Chiffres (7756524410)
Aucune police mono sur un chiffre de la page : Plex Sans à chiffres tabulaires pour les montants et les autres chiffres.

### Un seul calcul (12.4), point 8
La page est empilée sur #637 : le simulateur et la comparaison des trois commandes passent par `analyserCommande` et `comparerScenarios`, le délai par défaut et la méthode FIFO sont lus du moteur, chaque « Non disponible » affiche le libellé du moteur. Aucune formule dans la page. Chaque saisie est transmise qualifiée (`simule`, `estime` pour le relevé), jamais en nombre nu. Le simulateur devient libre (toute quantité) ; le graphique de simulation est retiré (le moteur ne fournit pas de série). Concordance au centime avec les témoins du cahier (90, 150, 225 € ; 200, 120, 80 % ; besoin 0, 0, 45 €).

