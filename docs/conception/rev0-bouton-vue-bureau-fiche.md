# REV-0 : la bascule « Vue bureau » rangée dans le bloc « Affichage », fiche de conception (version 2)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 budget du premier écran, section 7 fiche courte, 12.10 un mutant par épreuve de garde).
Lot : REV-0 du second audit « graphisme et Reveal » (commentaire 8169921578 de Guardian). **Mise à jour du 29/12** après les décisions du gérant relayées par Guardian (commentaires 8182508234 et 8182407445) : la bascule est **maintenue**, mais rangée comme une ligne du bloc « Affichage » (Sombre, Jour, Auto), partout où ce bloc existe. Le bouton flottant disparaît de la zone de lecture. Cette PR ne contient que cette fiche et sa maquette. Aucun code, aucune migration, aucun outil Supabase, aucune lecture de donnée. Le code viendra sur « go code » du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Lignes citées relues sur `origin/production` au `a941e408` (aucune ligne de ce lot n'a bougé depuis la version 1). Valeurs de la maquette fictives (« Station A (fictive) »).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, qui choisissent leur vue (mobile ou bureau) et leur thème.
2. **Besoin principal** : lire les valeurs en bas à droite de l'écran sans qu'un bouton les cache, et changer de vue au même endroit que de thème.
3. **Trois choses à comprendre en premier** : la zone de lecture est libre ; la vue se choisit dans « Affichage », à côté du thème ; la préférence retenue est la même qu'avant.
4. **Action possible** : une ligne « Vue bureau » ou « Vue mobile » dans le bloc « Affichage ».
5. **Canevas** : le bloc « Affichage » existant (une seule implémentation, `NexusTheme.menuHtml`), avec une ligne de plus.
6. **Composants réutilisés** : `NexusTheme.menuHtml` et `brancherMenu`, `nexusBasculerVueBureau`. Aucun composant nouveau.
7. **Réservé aux détails** : rien.
8. **Premier écran** : le bouton flottant disparaît de chaque page ; le bloc « Affichage » gagne une ligne de 44 px dans des menus qui ne sont pas le premier écran.
9. **États** : vue mobile et vue bureau ; avec et sans bloc « Affichage » (section 5).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : `docs/conception/maquettes/rev0-bouton-vue-bureau-2026-12-29.html` (zone de lecture avant et après ; bloc « Affichage » avec sa ligne sur les trois surfaces ; Nuit et Jour ; 390 et 1 280 px).

## 2. Comment la bascule existe aujourd'hui (VÉRIFIÉ, fichier et ligne)

**Bouton flottant** : créé par `poserBoutonVueBureau`, vue mobile seulement (`nexus-desktop.js` l.1262-1274), `position:fixed; right:18px; bottom:18px; z-index:80` à partir de 900 px (l.312-322), relevé à `z-index:8100` au-dessus de la barre inférieure (l.1130), thème Jour l.395-396. Il appelle `nexusBasculerVueBureau` (l.27-33) : inverse la clé `localStorage` `nexus_vue_bureau` (`on` ou `off`) et recharge la page. 64 pages chargent `nexus-desktop.js`.

**Les quatre emplacements de la bascule aujourd'hui, tous hors du bloc « Affichage »** :
1. le bouton flottant ;
2. le pied de la barre latérale en vue bureau : `<button class="nexus-sidebar-toggle">📱 Repasser en vue mobile</button>` (l.111-113) ;
3. la feuille « Menu » de la barre inférieure : bouton `#nexus-menu-vue-bureau`, « Passer en vue bureau » ou « Passer en vue mobile », posé **avant** le bloc de thème (l.1177-1184) ;
4. le profil de Pulse : entrée `#pulseVueBureau`, « Vue bureau » (« Vue mobile » en vue bureau), parmi les liens du profil, **après** la section « Apparence » (`NEXUS-App-v1.html` l.1184 et l.1189, clic l.2462, libellé l.2464).
Le menu hamburger de Pulse (`monterMenuAccueil`, l.3230-3231) porte le bloc de thème mais aucune bascule.

**Le bloc « Affichage »** : une seule implémentation, `NexusTheme.menuHtml()` (`nexus-theme.js`, titre « Affichage » l.207) : trois boutons « Sombre », « Jour », « Auto » de 44 px, branchés par `brancherMenu` (l.213). Appelants (recherche dans le dépôt, hors tests) : la barre latérale (`nexusSelecteurThemeHtml`, `nexus-desktop.js` l.964-974), la feuille « Menu » (l.1183-1184), le profil de Pulse (`#pulseAffichage`, `NEXUS-App-v1.html` l.2448-2450 ; le titre « Affichage » y est masqué l.1104 et la section s'intitule « Apparence » l.1184), le menu hamburger de Pulse (l.3230-3231). Une page sans `nexus-theme.js` n'a pas de bloc : `nexusSelecteurThemeHtml` renvoie une chaîne vide (« on ne montre jamais un réglage sans effet », commentaire de `nexus-theme.js`).
En rail (barre latérale réduite) le bloc de thème et le pied sont masqués (`nexus-theme.js` : `body.nexus-menu-rail .nexus-selecteur-theme{display:none}` ; `nexus-desktop.js` l.257). Ni le rail ni le menu masqué ne changent avec ce lot.

## 3. Ce qui change

**La bascule devient une ligne du bloc « Affichage », sous les boutons de thème, sur chaque surface où le bloc existe :**

| Surface | Aujourd'hui | Après |
| --- | --- | --- |
| Pied de la barre latérale (vue bureau) | bouton « 📱 Repasser en vue mobile » à part | ligne « Vue mobile » du bloc ; le bouton à part disparaît (pas de doublon) |
| Feuille « Menu » de la barre inférieure (vue mobile) | bouton « Passer en vue bureau » avant le bloc | ligne « Vue bureau » dans le bloc ; le bouton à part disparaît |
| Profil de Pulse | entrée « Vue bureau » parmi les liens | ligne dans la section « Apparence » ; l'entrée à part disparaît |
| Menu hamburger de Pulse | rien | ligne dans le bloc (qui y existe déjà) |
| Bouton flottant | présent à partir de 900 px, vue mobile | supprimé (sauf pages gelées, section 4) |

**Libellés** : « Vue bureau » (vue mobile active, l'action mène au bureau) et « Vue mobile » (vue bureau active). Ils nomment la destination, comme l'entrée actuelle du profil de Pulse. Le libellé accessible complet reste « Passer en vue bureau » ou « Passer en vue mobile » (`aria-label`, Q3). Le pictogramme emoji du pied disparaît.

**Une seule implémentation** : `NexusTheme.menuHtml(options)` reçoit une option facultative (`vue: true`). Sans l'option, la sortie reste **identique à l'actuelle** (surfaces non modifiées et pages gelées). Avec l'option, la ligne n'est rendue que si `nexusBasculerVueBureau` existe sur la page (jamais un réglage sans effet), et son clic appelle cette fonction. Fonction, clé et rechargement ne changent pas : **la préférence `nexus_vue_bureau` est inchangée**.

## 4. Pages gelées : option B, aucun `?v=` bumpé

`nexus-desktop.js` et `nexus-theme.js` sont partagés avec les pages gelées. Quatre pages gelées chargent les deux scripts (vérifié) : `NEXUS-Inventaire-Manager-v1.html`, `NEXUS-Catalogue-Anomalies-v1.html`, `NEXUS-Dates-Courtes-v1.html`, `NEXUS-Dates-Courtes-Releve-v1.html`. Option B, retenue par Guardian :
- le retrait du bouton flottant et le déplacement de la ligne s'appliquent partout **sauf** sur une liste figée de ces quatre noms, dans `nexus-desktop.js`, avec un test qui la fige ; sur ces pages, bouton flottant, pied et feuille gardent leur comportement actuel jusqu'à la fin du gel ;
- aucune de ces quatre pages n'est modifiée, aucun `?v=` n'est bumpé sur elles ; les pages non gelées en reçoivent un nouveau ;
- **« Contrôle produits » (Q4 de la version 1, résolue)** : c'est le contrôle catalogue renommé le 27/12 (`NEXUS-Controle-Catalogue-v1.html`, titre « NEXUS : Contrôle produits »), gelé. Cette page ne charge pas `nexus-desktop.js` (vérifié) : elle n'est pas concernée par ce lot. `NEXUS-Produits-v1.html`, qui charge `nexus-desktop.js`, n'est donc **pas** gelée ;
- `nexus-lecture-code.js` est un script, pas une page : il n'est pas touché.

## 5. Quelles pages n'ont pas de bloc « Affichage », et ce qu'on perd

1. **Vue bureau, 30 pages sans `nexus-theme.js`** (elles chargent `nexus-desktop.js`, donc ont la barre latérale et son pied, mais pas de bloc de thème) : Admin API, Admin Sites, Analyse écarts, Apprentissage, Assignations, Boîte de réception, Campagne, Carburants (relevé), Coach FDJ, Comptes clients, Documentation, Évaluation employé, FDJ Analyse, FDJ Manager, FDJ Paramètres, FDJ, Import, Paramètres comptes clients, Paramètres inventaire, Planning, Pointage, Progression, Radar manager, Rapport, Résultats équipe, Scanner stock, Scanner, Stock localisé, Traçabilité, Verify. Si la ligne n'existe que dans le bloc, **ces 30 pages perdent le retour de la vue bureau vers la vue mobile** (il resterait le profil de Pulse, donc un détour par Pulse). Proposition de la fiche : sur ces pages, la barre latérale montre un bloc « Affichage » réduit à son titre et à la ligne « Vue mobile », sans Sombre, Jour ni Auto qui n'auraient aucun effet. Rien n'est perdu, aucun réglage sans effet n'apparaît (Q1).
2. **Vue mobile à partir de 900 px, sans barre inférieure** (pages de l'employé : Coach FDJ, Pointage, Progression, Apprentissage ; modules de saisie : Inventaire, FDJ, Réception carburant, Missions, Relevé des dates courtes ; toute page pour un employé) : pas de feuille « Menu », et le bouton flottant disparaît. Il reste le profil de Pulse et le menu hamburger de Pulse. On perd l'accès direct depuis la page : il faut repasser par Pulse. À prouver par le test de la section 7 (Q2).
3. **Rail et menu masqué** (vue bureau) : bloc masqué dans les deux états, comme aujourd'hui.
4. **Pages qui ne chargent pas `nexus-desktop.js`** (19 pages `NEXUS-*.html` et `index.html`, listées en version 1) : n'ont jamais eu de bascule. Rien ne change.
5. **Pulse** : le bloc s'y présente sous « Apparence » (titre « Affichage » masqué). La ligne y entre sous ce titre (Q4).

## 6. Textes exacts

- Ligne de bascule : « Vue bureau » (vue mobile active) et « Vue mobile » (vue bureau active). `aria-label` : « Passer en vue bureau » et « Passer en vue mobile ».
- Titre du bloc : « Affichage ». Boutons : « Sombre », « Jour », « Auto » (inchangés).
- Supprimés : « 🖥️ Vue bureau » (bouton flottant), « 📱 Repasser en vue mobile » (pied), « Passer en vue bureau » et « Passer en vue mobile » comme textes visibles de la feuille.

## 7. Tests à écrire dans le lot de code (listés, non écrits)

Fichier prévu : `test_rev0_vue_bureau_affichage_<date>.js`, plus un test navigateur. Un mutant par cas.
1. **Bouton flottant absent partout** : zéro élément `.nexus-vue-bureau-flottant` en vue mobile à 1 280 px, rôle de gestion et employé, avec et sans barre inférieure ; aucune règle CSS correspondante hors liste gelée. *Mutant* : `poserBoutonVueBureau` rétablie.
2. **Balayage des pages** : sur les 60 pages non gelées qui chargent `nexus-desktop.js`, aucun second bouton de bascule ni second texte « Vue bureau » hors du bloc. *Mutant* : une page remet son bouton.
3. **Option B** : sur les quatre pages gelées, bouton flottant, pied et feuille gardent leur comportement actuel ; un cinquième nom dans la liste fait rougir le test. *Mutant* : une page gelée retirée de la liste.
4. **Pied de la barre latérale** : en vue bureau, la ligne « Vue mobile » est dans le bloc, `.nexus-sidebar-toggle` n'existe plus (pas de doublon). *Mutant* : bouton à part conservé.
5. **Feuille « Menu »** : « Vue bureau » est une ligne du bloc ; `#nexus-menu-vue-bureau` hors du bloc n'existe plus. *Mutant* : bouton à part conservé.
6. **Profil de Pulse** : la ligne est dans la section « Apparence » ; `#pulseVueBureau` n'est plus parmi les liens. *Mutant* : entrée conservée parmi les liens.
7. **Menu hamburger de Pulse** : la ligne est présente. *Mutant* : option `vue` non passée.
8. **Libellés** : « Vue bureau » en vue mobile, « Vue mobile » en vue bureau, sur les quatre surfaces ; `aria-label` exact. *Mutant* : libellé inversé.
9. **Préférence inchangée** : même clé `nexus_vue_bureau`, valeurs `on` et `off`, une seule fonction de bascule ; un clic inverse la valeur. *Mutant* : clé renommée.
10. **`menuHtml()` sans option identique à l'actuel** (sortie figée). *Mutant* : la ligne apparaît sans l'option.
11. **Pas de réglage sans effet** : sans `nexusBasculerVueBureau`, la ligne n'est pas rendue ; sans `nexus-theme.js`, le bloc réduit contient le titre et la seule ligne, sans bouton de thème. *Mutant* : boutons de thème rendus sans module de thème.
12. **Aucun nouveau `position: fixed`** : le nombre de `position:fixed` de `nexus-desktop.js` diminue du seul bouton. *Mutant* : un `position:fixed` ajouté.
13. **Règles CSS orphelines** : plus de sélecteur du bouton flottant hors liste gelée, Jour compris (l.395-396) et règle de relèvement (l.1130) retirés ensemble. *Mutant* : seule la règle l.1130 retirée.
14. **Cibles et mise en page** : la ligne mesure au moins 44 px de haut à 320, 390 et 1 280 px ; aucun débordement horizontal ; contraste du libellé d'au moins 4,5:1 en Nuit et en Jour. *Mutant* : hauteur 32 px.
15. **Rail** : le bloc reste masqué en rail. *Mutant* : bloc affiché en rail.
16. **Aucune page gelée modifiée** : `git diff --name-only` ne liste aucun des quatre noms, aucun `?v=` bumpé sur eux. *Mutant* : une page gelée touchée.
Tests existants à adapter dans le même lot : `test_pulse_bascule_vue_bureau_20261213.js`, `test_pulse_06d_barre_mobile_20261213.js` (l.25), `test_menu_bureau_survol_20261107.js` (l.74), `test_nexus_desktop_theme_jour_20261104.js` (l.28 et 93), `test_pulse_profil_safari_20261221.js` (l.47). Cette PR de fiche ne les modifie pas.

### Test navigateur de Q2 (obligatoire avant le retrait)

Objectif : prouver qu'on atteint la bascule pour chaque rôle et chaque largeur avant de retirer le bouton flottant.
- **Montage** : le dépôt servi en statique, Chromium (et WebKit si disponible : le panneau du profil a déjà été coupé par Safari, voir `test_pulse_profil_safari_20261221.js`), appels au service de données interceptés par des réponses fictives (session, rôle, employé), aucune base réelle.
- **Matrice** : rôles gérant, manager, employé ; largeurs 320, 390, 768, 900, 1 280 et 1 600 px ; vue mobile et vue bureau ; page Pulse, et une page de gestion pour la feuille « Menu ».
- **Étapes** : ouvrir le profil de Pulse (ou la feuille « Menu ») ; relever le rectangle de la ligne : entièrement dans la fenêtre, 44 px de haut, non recouverte (`elementFromPoint` au centre renvoie la ligne) ; cliquer ; vérifier que `nexus_vue_bureau` change et que le libellé s'inverse après rechargement ; refaire le chemin retour.
- **Critère** : sur chaque cellule de la matrice, au moins un chemin atteint la ligne. Une cellule sans chemin bloque le retrait pour ce rôle ou cette largeur et se liste dans la PR de code.
- **Limite** : un écran réel (Safari sur iPhone) n'est pas couvert ; un contrôle manuel du gérant reste nécessaire.

## 8. Plan du code futur (non écrit)

1. `nexus-theme.js` : option `vue` de `menuHtml`, branchement du clic dans `brancherMenu`, CSS de la ligne (jetons, 44 px). Sortie par défaut inchangée.
2. `nexus-desktop.js` : retirer `poserBoutonVueBureau`, le pied `.nexus-sidebar-toggle`, le bouton `#nexus-menu-vue-bureau` et les règles CSS du bouton flottant ; passer `vue: true` aux surfaces ; bloc réduit pour les pages sans `nexus-theme.js` ; liste figée des quatre pages gelées.
3. `NEXUS-App-v1.html` : retirer l'entrée `#pulseVueBureau` des liens, passer `vue: true` à `menuHtml` (profil et hamburger), retirer le branchement spécifique (l.2462 et l.2464, repris par `brancherMenu`).
4. `?v=` bumpés sur les pages non gelées. Aucune migration.

## 9. Mesures (Chromium headless, valeurs fictives)

Maquette `docs/conception/maquettes/rev0-bouton-vue-bureau-2026-12-29.html`, 24 cadres. Règles du bouton recopiées de `nexus-desktop.js`, règles du bloc recopiées de `nexus-theme.js`.
- **Avant, bouton flottant** (mise en scène : tuiles de lecture sous le bouton, pas une mesure sur une vraie page) : 124 × 40 px à 1 280 px, sous la cible de 44 px ; contraste 8,38:1 en Nuit et 5,59:1 en Jour ; absent à 390 px.
- **Après, zone de lecture** : aucun bouton, aucun débordement horizontal.
- **Ligne de bascule dans le bloc** : 44 px de haut ; largeur 366 px (feuille à 390 px), 336 px (profil), 206 px (barre latérale de 230 px), 456 px (feuille à 1 280 px). Contraste du libellé : 15,3:1 en Nuit, 17,85:1 en Jour. Bouton de thème actif : 8,38:1 en Nuit, 5,59:1 en Jour. Les trois boutons de thème gardent 44 px de haut et au moins 65 px de large dans la barre latérale de 230 px.
- Aucun débordement horizontal dans les 24 cadres. Les polices IBM Plex ne sont pas chargées dans la maquette : les largeurs de texte sont celles de la police de repli.

## 10. Questions ouvertes (avec recommandation)

- **Q1.** Pages sans `nexus-theme.js` (30 pages, section 5) : bloc « Affichage » réduit à la ligne de bascule, ou bascule seulement dans le profil de Pulse ? Recommandation : bloc réduit.
- **Q2.** Le profil de Pulse est-il atteignable pour chaque rôle et chaque largeur ? À **prouver** par le test navigateur de la section 7, avant le retrait.
- **Q3.** `aria-label` complet (« Passer en vue bureau ») avec libellé visible court (« Vue bureau ») : accepté ? Recommandation : oui.
- **Q4.** Le titre visible du bloc dans Pulse est « Apparence », alors que le gérant parle du bloc « Affichage » : unifier sur « Affichage » ? Recommandation : oui, dans le lot de code.
- **Q5.** Les pages gelées gardent le bouton flottant tant que le gel dure : acceptable ? Recommandation : oui, la liste se vide au dégel.
- **Q6.** En rail ou menu masqué, la bascule reste inaccessible (comme aujourd'hui) : l'accepter ? Recommandation : oui, hors périmètre.
- Résolue : ancienne Q4 « Contrôle produits » (gelé, section 4).

## 11. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (code lu au `a941e408`, mesures exécutées) : création, style et position du bouton ; les quatre emplacements actuels de la bascule ; le bloc « Affichage » unique et ses appelants ; la sortie vide sans `nexus-theme.js` ; le masquage en rail ; les 30 pages sans `nexus-theme.js` et les pages sans `nexus-desktop.js` (balayage des fichiers) ; les quatre pages gelées qui chargent les deux scripts ; l'identité de « Contrôle produits » (titre de la page, ne charge pas `nexus-desktop.js`) ; les tests existants qui figent le bouton ; les mesures de la maquette.
- **DÉCLARÉ, non vérifié** : le recouvrement du bouton sur les vraies pages (captures de Guardian non vues) ; l'atteignabilité du profil de Pulse par rôle et par largeur (code lu, test navigateur à écrire) ; l'affichage du menu hamburger de Pulse pour l'employé ; la hauteur réelle du bouton avec IBM Plex chargée ; le rendu sur un téléphone réel.
- Aucune donnée réelle, aucun nom de station ni d'employé dans cette fiche ni dans la maquette.

## 12. Mise à jour du code (29/12) : résultat du banc et décision sur le bouton flottant

Condition du gérant, relayée par Guardian : avant de retirer le bouton flottant, prouver au banc qu'un **employé** sur un écran de 900 px ou plus, sur une page sans barre inférieure, peut revenir à la vue bureau ; sinon garder un accès sur la page concernée. Banc : `test_rev0_vue_bureau_navigateur_20261229.js` (Chromium, vraies pages, client de données fictif, aucun réseau) ; balayage complet des 64 pages qui chargent `nexus-desktop.js`, à 1 280 px, vue mobile, hors du test (script de mesure jetable).

**Mesure sur le code d'avant** : l'employé n'a **aucune** barre inférieure (0 page sur 64 ; elle n'est posée que pour la gestion, `nexus-desktop.js`, `nexusInstallerBarreMobile` appelée si `gestion`). Sur Pulse, il n'a pas de profil (le bouton de session n'est pas affiché pour lui) et le menu ☰ n'existe que si l'accueil lui fournit des groupes. Un lien vers Pulse n'est visible que sur 10 pages sur 64. **Le chemin par le profil de Pulse n'est donc pas établi pour un employé** : la condition n'est pas remplie.

**Décision** : le bouton flottant est conservé partout où aucune ligne « Vue bureau » du bloc « Affichage » n'est atteignable. Il ne disparaît que dans deux cas, décidés par une fonction pure testée (`nexusBoutonFlottantInutile`) : (a) la barre inférieure est posée (sa feuille « Menu » porte la ligne) ; (b) Pulse pour la gestion (le profil porte la ligne). Il reste, sur sa page :

| Rôle | Pages | Chemin vérifié |
| --- | --- | --- |
| Employé | les 64 pages | bouton flottant atteint (dans la fenêtre, rien dessus) : 64 sur 64 au balayage (script de mesure jetable, hors dépôt) ; le test du dépôt en rejoue un échantillon de 5 cas (la suite donne 30 s à chaque épreuve) |
| Gestion, avec barre | 53 pages non gelées (mesurées une à une) | feuille « Menu » : ligne « Vue bureau » de 44 px, dans le bloc « Affichage », atteinte ; plus de bouton flottant |
| Gestion, sans barre | Apprentissage, Réception carburant, Inventaire, Missions, Pointage, Progression (6 pages, plus le Relevé des dates courtes, gelé) | bouton flottant atteint |
| Gestion, Pulse | 1 | profil, section « Apparence » : ligne de 44 px atteinte à 900, 1 280 et 1 600 px ; le clic bascule |
| Pages gelées | Inventaire (Manager), Anomalies du catalogue, Dates courtes, Relevé des dates courtes | comportement d'avant : bouton flottant, bouton de la feuille, bouton du pied |

**Ce que ce lot change donc** : la ligne entre dans le bloc « Affichage » (barre latérale en vue bureau, feuille « Menu », profil et menu ☰ de Pulse), les boutons à part (pied, feuille, entrée du profil) disparaissent hors pages gelées, le bouton flottant disparaît pour la gestion là où une ligne le remplace. **Ce qu'il ne change pas** : l'accès de l'employé, par le bouton flottant. Retirer ce bouton pour l'employé demande d'abord de lui donner un accès sur chaque page : question Q7 ci-dessous.

**Q7 (version code).** Pour supprimer le bouton flottant aussi pour l'employé, quel accès lui donner sur les 64 pages ? Recommandation : garder le bouton ; ou une ligne « Affichage » dans l'en-tête des pages d'employé, lot à part.

**Limites** : la page Inventaire (Manager), gelée, redirige vers Pulse dans le banc (client de données fictif) : elle n'est pas mesurée, sa logique gelée est couverte par le test de la liste figée. Safari sur iPhone et sur Mac n'est pas couvert (WebKit indisponible) ; contrôle manuel du gérant nécessaire. Les pages tournent sur des données fictives vides : seules les erreurs touchant la bascule sont jugées. Les pages gelées conservent leur `?v=` ; Contrôle produits (gelée, charge `nexus-theme.js` sans `nexus-desktop.js`) garde son `?v=` et la même sortie de `menuHtml()`.
