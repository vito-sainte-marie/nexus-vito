### Fiche de conception : PULSE-03a, registre canonique, recherche universelle, menu accordéon
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 ; skill `nexus-design-experience`. Lot sans décision ouverte du gérant. Aucune migration, aucun droit, aucune garde modifiés. **Aucun code avant la revue de Guardian.** Hors lot : barre inférieure, favoris, table `preferences_utilisateur`, rubrique Personnalisation.

1. **Utilisateur cible** : manager et gérant (le créateur voit en plus ses entrées). Le menu et la recherche de l'employé ne sont pas touchés (liste L5 hors registre dans ce lot, voir 5.5).
2. **Besoin principal** : atteindre n'importe quel module autorisé en moins de trois actions, au clavier comme au toucher, depuis n'importe quelle page, sans parcourir une liste de 38 entrées.
3. **Trois informations à comprendre en premier** : (1) où je suis (catégorie et entrée actives mises en évidence) ; (2) comment chercher (champ ou ⌘ K) ; (3) ce qui m'est interdit (forfait ou rôle) est visible et expliqué, jamais un clic sans effet.
4. **Actions possibles** : ouvrir un module (lien réel) ; ouvrir la recherche (⌘ K, Ctrl K, champ), choisir par flèches, valider par Entrée, fermer par Échap ; ouvrir ou replier une catégorie ; réduire ou masquer le menu (existant, Ctrl+\ et Maj+Ctrl+\ conservés).
5. **Canevas** : D navigation et actions. Le contenu des pages n'est pas modifié ; seule la page Pulse perd les cartes « Que voulez-vous faire ? » et le bloc de recherche du bas (la recherche devient l'en-tête et ⌘ K).
6. **Composants réutilisés** : `nexus-desktop.js` (coquille, états rail et masqué, infobulles `data-tooltip`, mémorisation `nexus_menu_etat_v1`), `nexus-icones.js` (`NexusIcones.img`), `nexus-recherche.js` (normalisation sans accent, habilitations de la page, badge Professional), `nexus-badge-etat.js`, `nexus-page.js` (`NexusPage.identifiant`, identification de la page courante sans extension), jetons `--t-*`. Nouveau : `nexus-navigation.js` (module pur) et la fenêtre de recherche (composant unique, monté par `nexus-desktop.js`).
7. **Réservé aux détails** : description et mots-clés d'un module (infobulle, résultat de recherche), jamais dans le menu lui-même.
8. **Premier écran** : 1280 x 800 : en-tête avec champ « Rechercher (⌘ K) », menu accordéon avec la catégorie active ouverte et les autres repliées (sept titres visibles sans défiler), contenu inchangé. 375 x 812 : le menu et la recherche sont accessibles depuis le bouton ☰ existant (la barre inférieure est hors lot) ; la fenêtre de recherche occupe l'écran, champ en haut, résultats en liste de lignes de 48 px.
9. **États** : recherche sans résultat (« Aucun module ne correspond à « … » », texte échappé, avec la liste des catégories), requête vide (modules récents ou rien, jamais de données inventées), résultat verrouillé (forfait ou brief : ligne grisée, motif nommé, clic = explication, comme aujourd'hui), module non disponible pour le rôle (masqué, comme aujourd'hui, jamais un 403 en clic), registre illisible (repli sur le rendu actuel, voir risques).
10. **Exceptions à la charte** : aucune prévue.
11. **Maquette** : `maquette-pulse.html` (menu déployé, menu réduit) à compléter pour la fenêtre de recherche avant le code, si Guardian le demande.

## 1. Registre canonique `nexus-navigation.js` (B10)

Module pur, sans accès réseau (même discipline que `nexus-raccourcis-catalogue.js` et `nexus-menu-accueil.js`). Une entrée par module :
`{ id:'mod-…', libelle, desc, href, groupe, icone, acces:'gestion'|'createur'|'tous', forfait:'professional'|null, brief:bool, exigeService:bool, motsCles:[…], anciensHref:[…], ordre }`.
Les identifiants `mod-*` existants (`nexus-icones.js`, 45) sont repris tels quels. Les vues dérivées : L1 `NEXUS_SIDEBAR_GROUPES` (menu latéral), L2 « Explorer NEXUS », L3 `PAGES_INDEX`, L4 `RACCOURCIS_CATALOGUE`. Les gardes d'accès (`nexusRequireGestion`, `nexusRequireProfessional`, RLS) ne changent pas : le registre décrit, il n'autorise rien.

### 1.1 Écarts actuels et résolution proposée

| # | Écart constaté (audit partie B, 1.2 et 1.4) | Résolution proposée | Nature |
|---|---|---|---|
| E1 | Boîte de réception et Objectifs de la station : dans le menu latéral, absents de « Explorer NEXUS » et de la recherche | Présents partout : une entrée du registre est visible dans toutes les vues dérivées | [PS] |
| E2 | Centre d'Intelligence, Rayon, Administration multi-site, Debug créateur : dans L2 et L3, absents du menu latéral | Présents partout (Debug créateur et Administration réservés `acces:'createur'`) | [PS] |
| E3 | Traçabilité, Relevé des dates courtes, trois sous-pages Campagnes, Pointage, Mon Planning, Ma Progression, Apprentissage : dans L3 seulement | Entrées du registre ; celles qui ne sont pas des modules de menu (sous-pages, pages employé) portent `menu:false` : trouvables par la recherche, absentes de l'accordéon | [PS] |
| E4 | Comptes Clients : groupe propre dans le menu latéral, dans « Piloter » dans « Explorer NEXUS » | Le groupe du registre est celui du menu latéral actuel ; « Explorer NEXUS » suit | [AM] mineur : à valider avec le gérant si un doute subsiste |
| E5 | Jaugeage et Relevés d'index : dans le menu ☰ employé seulement | Identifiants `mod-jaugeage` et `mod-releves-index` créés, entrées `acces:'tous'`, `menu:false` côté gestion (trouvables par la recherche, déjà accessibles au manager) | [EF] |
| E6 | Cinq pages de paramètres sans identifiant commun (trois sans `module`) | Identifiants créés (`mod-parametres-inventaire`, `mod-parametres-fdj`, `mod-parametres-comptes-clients`, `mod-parametres-rappels`) ; icônes à demander (liste #409) | [EF] |
| E7 | `mod-objectifs-station` déclaré sans dossier d'assets : 404 puis repli en puce | Défaut existant, pas une divergence du registre : l'icône est demandée (liste #409). En attendant, le registre porte `icone:null` et le rendu garde la puce actuelle ; une épreuve refuse tout identifiant sans asset sauf liste d'exceptions nommée | [PS] |
| E8 | Paye : marquée Professional dans le menu et la recherche, gardée gestion seulement dans la page | Le registre dit ce que la garde fait : `forfait:null`. La pastille « Professional » disparaît de Paye. **Je ne modifie pas la garde.** Si le gérant veut un forfait sur Paye, c'est une décision et un lot de garde | [AM] |
| E9 | FDJ Performance, Paramètres FDJ, Coach FDJ : gardées Professional dans la page mais absentes de `PAGES_PROFESSIONAL` (`nexus-forfait.js:39`, liste documentaire) | Le registre porte `forfait:'professional'` (conforme aux gardes de page). `PAGES_PROFESSIONAL` n'est pas touchée dans ce lot ; l'épreuve de cohérence signale l'écart tant qu'il existe, en avertissement | [EF] |
| E10 | Boîte de réception : exige Professional dans la page, sans pastille dans les menus | `forfait:'professional'` : la pastille apparaît, conforme à la garde | [PS] |
| E11 | Identité persistée = nom de fichier (`station_config.raccourcis`, alias `Tempo-v1` → `Tempo-v2`) | `anciensHref` du registre ; `station_config.raccourcis` n'est pas migrée dans ce lot (sort décidé avec les favoris) | [DO] hors lot |
| E12 | Page active non reconnue sur un hébergeur sans extension (`nexus-desktop.js` compare `pathname` à `href.html`) | Identification par `NexusPage.identifiant` | [EF] |

### 1.2 Épreuves du registre

- Chaque `href` est classé dans `nexus-auth.js` (catégorie d'accès) ; chaque module `acces:'gestion'` appelle `nexusRequireGestion` ; chaque `forfait:'professional'` appelle `nexusRequireProfessional` dans sa page ; chaque `id` a ses assets ou figure dans la liste d'exceptions nommée. Les écarts E8 et E9 y sont visibles tant qu'ils existent.
- Équivalence avant/après : pour chaque rôle (manager, gérant, créateur) et chaque forfait, la liste des entrées visibles du menu latéral généré est identique, au libellé et à l'ordre près, à celle de production, aux écarts E1 à E10 près, listés dans l'épreuve (une épreuve qui encode l'écart doit le nommer).
- Aucune seconde liste : `NEXUS_SIDEBAR_GROUPES`, `PAGES_INDEX`, `RACCOURCIS_CATALOGUE` sont générés ; le test lit le code et refuse un tableau d'`href` en dur dans ces fichiers.
- Les cinq épreuves qui lisent `NEXUS_SIDEBAR_GROUPES` et les trente qui chargent `nexus-desktop.js` sont adaptées sans affaiblir leurs gardes.

## 2. Recherche universelle

- **Déclenchement** : ⌘ K (macOS) et Ctrl K (autres), y compris depuis un champ de saisie (`preventDefault`), champ de l'en-tête de page, bouton de recherche du menu réduit. Sur les pages sans `nexus-desktop.js` : le champ de la page Pulse seulement (liste des 18 pages dans l'audit, 2). Aucun raccourci sur la page de connexion.
- **Clavier** : flèches haut et bas, Entrée, Échap (ferme et rend le focus), tabulation piégée dans la fenêtre, `role="combobox"` et `listbox`, résultat actif annoncé (`aria-activedescendant`). Cibles tactiles de 44 px, lignes de 48 px.
- **Algorithme** : déterministe, sans IA. Normalisation existante (minuscules, sans accent). Classement par pertinence : correspondance exacte d'un mot-clé ou du libellé, puis début de mot, puis mot entier dans la description ; fin des sous-chaînes parasites (« ean » dans « référence »). Plafond d'affichage relevé de 8 à 10, avec « Voir tout » inutile : le registre compte moins de 60 entrées.
- **Mots-clés métier** (portés par le registre, un seul endroit) : les six exemples du plan doivent aboutir :

| Requête | Cible attendue | Mots-clés à porter |
|---|---|---|
| caisse | Verify | caisse, écart de caisse, contrôle caisse |
| marge | Produits (puis Scanner, Rapport) | marge, prix de vente, rentabilité |
| dlc | Dates courtes | dlc, ddm, péremption, date limite |
| litrage | Carburants Performance | litrage, litres, volume, cuve |
| stock | Inventaire, Contrôle inventaire, Scanner Stock | stock, inventaire, rupture |
| retard | modules habilités concernés | retard, retards, ponctualité (Pointage, Évaluations, Résultats Équipe) |

  Les intentions des six cartes « Que voulez-vous faire ? » (`INTENTIONS` de `NEXUS-App-v1.html`) deviennent des mots-clés de la recherche : une intention renvoie vers son module de destination, jamais vers une page intermédiaire. Le détail (libellé de chaque intention et module visé) est relevé dans le code avant d'écrire les mots-clés : **je n'invente aucun mot-clé qui n'a pas de module réel derrière**. Le mot « retard » aboutit sur les modules dont la description mentionne réellement un retard ; si aucun module habilité ne correspond, l'état « aucun résultat » le dit.
- **Habilitations** : mêmes règles que le menu, calculées par la même fonction du registre (rôle, créateur, forfait, brief, pointage actif, renfort). Un module Professional sur un site Essential reste proposé verrouillé avec son motif, comme aujourd'hui. Aucun résultat n'apparaît pour un module interdit au rôle.
- **Correction de sécurité** : le message « Aucun module ne correspond à « … » » insère aujourd'hui la requête sans échappement (`nexus-recherche.js`, message « aucune page »). Tout texte injecté est échappé ; une épreuve soumet `<img src=x onerror=…>` et vérifie qu'aucun nœud n'est créé, avec un mutant (retrait de l'échappement) qui doit rougir.
- **Retrait de Pulse** : les cartes « Que voulez-vous faire ? » et le bloc de recherche du bas de l'accueil sont retirés dans le même lot, après que leurs intentions aboutissent par la recherche (épreuve : chaque intention supprimée a au moins un mot-clé qui mène à la même destination). Les destinations Documentation (`?intention=…`) restent accessibles par la recherche (entrée « Comprendre NEXUS »).

## 3. Menu latéral en accordéon

- Catégories repliables (`<button aria-expanded aria-controls>`), une seule ouverte à la fois ? **Proposition : plusieurs peuvent être ouvertes** (un manager compare souvent Piloter et Exécuter), la catégorie contenant la page active est ouverte à l'arrivée sur la page.
- Mode réduit existant conservé (icônes seules, infobulles `data-tooltip` avec la description) ; en mode réduit, l'icône d'une catégorie ouvre un survol à entrées ; masquage complet existant conservé.
- Défilement indépendant de la zone de menu (`.nexus-sidebar-scroll`, déjà isolée), pied de menu fixe.
- Mémorisation **par appareil** : `nexus_menu_etat_v1` étendue (catégories ouvertes) ou clé voisine ; purge à la déconnexion non requise (aucune donnée personnelle). Décision de Guardian sur B12 et B13 respectée.
- Accessibilité : focus visible, navigation clavier (Tab, Entrée, Espace, flèches entre catégories), `aria-current="page"` sur l'entrée active, mouvement réduit respecté.
- Lien « Pulse » (ex Accueil) toujours en tête, hors accordéon.

## 4. Critères de recette de PULSE-03a

- Équivalence des entrées visibles par rôle et par forfait (épreuve citée en 1.2) ; aucune entrée de production perdue sans écart nommé.
- Les six exemples du plan et les six intentions de cartes aboutissent, par épreuve, avec les bons modules et seulement les modules habilités ; `litrage`, `dlc`, `retard`, `stock`, `marge`, `caisse` ne renvoient plus « aucun résultat ».
- ⌘ K et Ctrl K, flèches, Entrée, Échap, focus rendu, `innerHTML` échappé (mutant tué).
- Menu : catégorie active ouverte, états mémorisés par appareil, réduit et masqué inchangés, 375 et 1280 sans débordement horizontal, Jour et Nuit.
- Mesure `?diag=perf` avant et après (Guardian, Production) ; aucune lecture réseau ajoutée par le registre ni par la recherche ; poids ajouté de `nexus-navigation.js` mesuré (cible : moins de 12 Ko non compressés).
- `test_charte_interface.js`, versions de scripts (`?v=`) bumpées pour chaque script modifié, ordre des scripts : exception documentée pour le nouveau script.

## 5. Risques et points de vigilance

1. **Registre illisible** : si `nexus-navigation.js` n'est pas chargé (réseau, erreur), le menu et la recherche doivent se replier sur un rendu minimal (Pulse, Cockpit, Paramètres) et le dire, jamais un menu vide muet.
2. **Pages sans `nexus-desktop.js`** (18) : elles ne reçoivent pas ⌘ K dans ce lot (liste dans l'audit partie B, 2), sauf si Guardian demande de charger le module partout.
3. **L2 « Explorer NEXUS »** : 450 lignes de HTML statique à remplacer par un rendu généré, la partie la plus lourde. Elle est bornée par l'épreuve d'équivalence ; sans rendu visuel de ma part, la recette visuelle est celle de Guardian.
4. **Tests qui ancrent les listes** (5 + 30) : adaptés avec l'équivalence, jamais supprimés.
5. **L5 (menu employé)** : hors registre dans ce lot. Le registre le permettra ensuite sans renommer d'identifiant.
6. **E4 et E8** : seules entorses où le registre tranche un écart entre listes ; E8 ne modifie aucune garde et E4 suit le menu latéral actuel. Si Guardian veut les soumettre au gérant, elles sortent du lot sans bloquer le reste.
7. **Découpage** : proposé en trois PR brouillon dans cet ordre, chacune avec son rapport de recette : (a) registre et épreuves, vues dérivées L1 à L4 sans changement visible hors E1 à E10 ; (b) recherche universelle et retrait des cartes de Pulse ; (c) menu accordéon.

## 6. Points à valider par Guardian avant le code

1. E4 et E8 : tranchés dans le registre comme indiqué, ou renvoyés au gérant.
2. Accordéon à ouvertures multiples (proposition) ou une seule catégorie ouverte.
3. Chargement de `nexus-desktop.js` sur les pages qui ne l'ont pas : non (proposition).
4. Découpage en trois PR (7) ou une seule.
