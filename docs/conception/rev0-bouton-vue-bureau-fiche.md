# REV-0 : le bouton flottant « Vue bureau » recouvre des valeurs, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 budget du premier écran, section 7 fiche courte, 12.10 un mutant par épreuve de garde).
Lot : REV-0 du second audit « graphisme et Reveal » (commentaire 8169921578 de Guardian, transmis par le gérant le 28/12 à 21 h 02). Cette PR ne contient que cette fiche et sa maquette. Aucun code, aucune migration, aucun outil Supabase, aucune lecture de donnée. Le code viendra après la revue de Guardian, sur « go code » du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Toutes les lignes citées sont relues sur `origin/production` au `ea09360a`. Valeurs de la maquette fictives (« Station A (fictive) »).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, sur un écran large resté en vue mobile (tablette en paysage, fenêtre d'ordinateur non basculée).
2. **Besoin principal** : lire les valeurs en bas à droite de l'écran sans qu'un bouton les cache.
3. **Trois choses à comprendre en premier** : aucune ne change pour la lecture ; la bascule reste disponible dans le menu et dans le profil de Pulse ; la préférence retenue est la même.
4. **Action possible** : basculer entre vue mobile et vue bureau, par les chemins qui restent (section 4).
5. **Canevas** : aucun écran nouveau. On retire un élément superposé.
6. **Composants réutilisés** : la feuille « Menu » (`nexusOuvrirMenuMobile`), le menu du profil de Pulse, le pied de la barre latérale en vue bureau. Aucun composant nouveau.
7. **Réservé aux détails** : rien.
8. **Premier écran** : le retrait libère le coin bas droit de chaque page. Il ajoute zéro élément.
9. **États** : vue mobile et vue bureau, avec ou sans barre inférieure, rôle de gestion ou employé (section 3).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : `docs/conception/maquettes/rev0-bouton-vue-bureau-2026-12-29.html` (zone de lecture avant et après, Nuit et Jour, 390 et 1 280 px).

## 2. Comment le bouton existe aujourd'hui (VÉRIFIÉ, fichier et ligne)

**Création** : `nexus-desktop.js` l.1262-1274. Dans `nexusInitVueBureau`, branche `else` (vue mobile seulement, donc jamais en vue bureau), la fonction `poserBoutonVueBureau` crée un `<button type="button" class="nexus-vue-bureau-flottant">` de texte `🖥️ Vue bureau`, branché sur `nexusBasculerVueBureau`, ajouté à `document.body`. Il est posé après la barre mobile (commentaire l.1262 : pour ne pas créer de décalage de mise en page sur Pulse).

**Style et position** :
- l.312 : `display:none` par défaut ;
- l.313-322 : à partir de 900 px de large, `display:flex; position:fixed; right:18px; bottom:18px; z-index:80`, fond `#141B22`, bordure cyan, police `IBM Plex Mono` 11,5 px, `padding:10px 16px`, ombre ;
- l.395-396 : thème Jour, fond blanc, texte `#0B7285` ;
- l.1130 : quand la barre inférieure est présente (`body.nexus-barre-mobile`), `bottom:calc(64px + env(safe-area-inset-bottom) + 12px); z-index:8100` : il se pose au-dessus de la barre (recette du 13/12, F4).
Sous 900 px il n'est jamais visible : un téléphone ne le voit pas.

**Action** : `nexusBasculerVueBureau` (l.27-33) lit `nexus_vue_bureau` dans `localStorage` (clé l.21, valeurs `on` et `off`), l'inverse, puis recharge la page (`window.location.reload()`). La préférence est par appareil, pas en base.

**Pages concernées** : `nexus-desktop.js` est chargé par 64 pages `NEXUS-*.html`, toutes avec `?v=20261221-suivi-menu`. Le bouton apparaît sur chacune d'elles, en vue mobile et à partir de 900 px. Les pages qui ne chargent pas le fichier, donc sans bouton : API, CGU, Centre Intelligence, Confidentialité, Contrôle catalogue, Debug créateur, Debug, FAQ, Feuille de route, Home Concept, Import Remplacement, Login, Mentions légales, Mon Évolution, Mon Planning, Paramètres Rappels, À propos, Rayon, Relevés Piste, et `index.html`.
Pages gelées qui chargent le fichier (liste de Guardian, vérifiée par grep) : Contrôle inventaire (`NEXUS-Inventaire-Manager-v1.html`), Anomalies (`NEXUS-Catalogue-Anomalies-v1.html`), Dates courtes (`NEXUS-Dates-Courtes-v1.html`) et son Relevé (`NEXUS-Dates-Courtes-Releve-v1.html`). « Contrôle produits » : je n'ai pas identifié avec certitude sa page ; `NEXUS-Produits-v1.html` charge le fichier (question Q4). « Lecture code » est le script `nexus-lecture-code.js`, pas une page.

**Autres chemins vers la même bascule** (même fonction, aucun mécanisme en plus) :
1. feuille « Menu » de la barre inférieure : `nexus-desktop.js` l.1177-1182, bouton `#nexus-menu-vue-bureau`, texte `Passer en vue bureau` ou `Passer en vue mobile` selon l'état. Cette feuille n'existe que si la barre inférieure existe ;
2. menu du profil de Pulse : `NEXUS-App-v1.html` l.1189 (`#pulseVueBureau`, libellé « Vue bureau »), clic branché l.2462, libellé qui devient « Vue mobile » en vue bureau l.2464 ;
3. en vue bureau, pied de la barre latérale : `nexus-desktop.js` l.112, « 📱 Repasser en vue mobile », `onclick="nexusBasculerVueBureau()"`.

## 3. Ce qui se passe si on retire le bouton

**La barre inférieure** (`nexusInstallerBarreMobile`, l.1107) n'est posée que pour un rôle de gestion (`nexusRoleGestion`, l.1273) et sur les pages où `nexusBarreMobileVisible` (l.1062-1067) le permet : elle est absente des pages que l'employé utilise (accès « tous » du registre) et de cinq modules de saisie (`NEXUS_BARRE_SANS_BARRE`, l.1054 : Inventaire, FDJ, Réception carburant, Missions, Relevé des dates courtes).

Accès à la bascule en vue mobile, à partir de 900 px, après retrait :

| Situation | Avant | Après |
| --- | --- | --- |
| rôle de gestion, page avec barre | bouton, feuille « Menu », profil de Pulse | feuille « Menu », profil de Pulse |
| rôle de gestion, page sans barre | bouton, profil de Pulse | profil de Pulse seulement |
| employé, toute page | bouton, profil de Pulse | profil de Pulse seulement |
| vue bureau, toute page | pied de la barre latérale, profil de Pulse | inchangé |
| téléphone (moins de 900 px) | rien (bouton masqué), feuille « Menu » ou profil de Pulse | inchangé |

**Ce qu'on perd** : sur les pages sans barre (Coach FDJ, Pointage, Progression, Apprentissage, FDJ, Réception carburant, Missions, Inventaire, Relevé des dates courtes) et sur toute page pour un employé, la bascule n'est plus qu'à un endroit : le menu du profil de Pulse. L'accès existe encore, à un retour sur Pulse de distance. Je n'ai pas vérifié que le menu du profil de Pulse est atteignable sur chaque rôle et chaque largeur : je n'ai lu que son code (`NEXUS-App-v1.html` l.1180-1190). Question Q1.

**Pages gelées** : `nexus-desktop.js` est le même fichier pour elles et pour les autres pages. Une modification du fichier retirerait donc aussi le bouton sur les quatre pages gelées : leur comportement visible changerait, même si leur HTML n'est pas modifié. Un changement de `?v=` n'y change rien : l'adresse du script porte une version, mais le fichier servi est unique (le dernier changement du fichier, `d62214e2`, a bumpé le `?v=` de 63 pages, y compris les pages gelées : à ne pas refaire pour elles). Trois options :
- **A.** retirer le bouton partout, y compris sur les pages gelées. Conforme à la proposition de Guardian, au prix d'un changement visible sur des pages gelées ; à arbitrer par le gérant ;
- **B (recommandée).** retirer le bouton partout sauf sur une liste explicite de pages gelées dans le code (quatre noms de fichier), avec un test qui la fige et un mutant. Aucune page gelée ne change de comportement, ni son HTML. Le bouton existe encore sur ces quatre pages tant qu'elles sont gelées ; la liste se vide au dégel ;
- **C.** laisser le bouton dans une copie du script réservée aux pages gelées : demanderait de modifier le HTML de ces pages (adresse du script), donc les toucher. Écartée.

**Phone et bureau** : sous 900 px rien ne change (le bouton n'est déjà jamais visible). En vue bureau le bouton n'existe déjà pas. Le changement ne touche donc que la vue mobile sur un écran d'au moins 900 px.

**Autres `position: fixed` dans le fichier** (à ne pas confondre) : la barre inférieure l.1120 (z-index 8000), le menu feuille l.1162 (9000), la pastille de la barre latérale l.262 et son filament l.264, l'info-bulle l.362, le toast l.1233. Aucun n'est touché.

## 4. Proposition de Guardian, et ce que la fiche en retient

- Garder la bascule dans le menu et le profil de Pulse : **retenu**, inchangé.
- Retirer le bouton flottant de la zone de lecture, sur toutes les pages : **retenu avec l'option B** pour les quatre pages gelées (Q2).
- Préférence `nexus_vue_bureau` inchangée : **retenu**. Clé, valeurs `on` et `off`, rechargement, lecture avant premier rendu dans `NEXUS-Achats-v1.html` l.27 et `NEXUS-Cockpit-v2.html` l.27 : rien ne bouge.

À titre de contrôle de la proposition : les pages sans barre et les employés gardent un seul accès. Pas d'accès supplémentaire inventé dans cette fiche. Les pages sans barre pourraient accueillir un lien discret en pied de page, mais ce serait un élément nouveau : proposé en question Q3, pas retenu d'office.

## 5. Textes exacts

Aucun texte nouveau. Les libellés conservés :
- feuille « Menu » : « Passer en vue bureau » (vue mobile), « Passer en vue mobile » (vue bureau) ;
- profil de Pulse : « Vue bureau » (vue mobile), « Vue mobile » (vue bureau) ;
- pied de la barre latérale : « Repasser en vue mobile » (avec son pictogramme actuel).
Le libellé du bouton retiré (« Vue bureau ») disparaît avec lui.

## 6. Mesures et maquette (Chromium headless, valeurs fictives)

Maquette : `docs/conception/maquettes/rev0-bouton-vue-bureau-2026-12-29.html`, huit cadres (avant et après, Nuit et Jour, 390 et 1 280 px). Les règles CSS du bouton sont recopiées de `nexus-desktop.js`. Une tuile de lecture est placée volontairement au coin bas droit pour montrer le cas que Guardian décrit : c'est une mise en scène, pas une mesure sur une vraie page.
- bouton à 1 280 px : 124 px de large, 40 px de haut (police de repli, car `IBM Plex Mono` n'est pas chargée dans la maquette) : sous la cible de 44 px du référentiel, constat sur le bouton actuel, sans lien avec ce lot de retrait ;
- recouvrement dans la mise en scène : 124 × 40 px sur la tuile « Marge », soit 41 % de la tuile (Nuit comme Jour) ; après retrait : zéro ;
- contraste du texte du bouton : 8,38 en Nuit, 5,59 en Jour. Contraste minimum du texte de lecture : 8,35 en Nuit, 7,73 en Jour ;
- aucun débordement horizontal dans les huit cadres ; à 390 px le bouton n'apparaît pas, avant comme après.

## 7. Tests à écrire dans le lot de code (listés, non écrits)

Fichier prévu : `test_rev0_bouton_vue_bureau_<date>.js`. Un mutant par cas.
1. aucun bouton flottant n'est créé en vue mobile, à 1 280 px, rôle de gestion : zéro élément `.nexus-vue-bureau-flottant` dans le DOM. (mutant : `poserBoutonVueBureau` rétablie)
2. même résultat pour un employé, avec et sans barre inférieure. (mutant : bouton posé seulement si pas de barre)
3. aucun bouton sur les 60 pages non gelées qui chargent `nexus-desktop.js`, lues par balayage des fichiers. (mutant : une page recharge un second script de bascule)
4. option B : le bouton reste sur les quatre pages gelées nommées, rien d'autre ; le test lit leurs noms dans la liste figée et compare. (mutant : une page gelée ajoutée ou retirée de la liste)
5. la feuille « Menu » propose toujours la bascule, libellé exact selon l'état, et un clic bascule `nexus_vue_bureau`. (mutant : bouton de la feuille retiré)
6. le menu du profil de Pulse propose toujours la bascule, « Vue bureau » puis « Vue mobile ». (mutant : `#pulseVueBureau` retiré)
7. le pied de la barre latérale garde « Repasser en vue mobile ». (mutant : bouton retiré du pied)
8. préférence inchangée : même clé, valeurs `on` et `off`, une seule fonction de bascule, rechargement. (mutant : clé renommée)
9. aucun nouveau `position: fixed` : le nombre de `position:fixed` du fichier ne dépasse pas le nombre actuel moins celui du bouton, sans ajout ailleurs. (mutant : un `position:fixed` ajouté)
10. la règle CSS du bouton et sa règle de relèvement au-dessus de la barre sont retirées ensemble : aucun sélecteur `.nexus-vue-bureau-flottant` orphelin. (mutant : seule la règle l.1130 retirée)
11. le thème Jour ne garde pas de règle morte pour le bouton. (mutant : règles l.395-396 conservées)
12. `?v=` du script bumpé sur les pages non gelées seulement ; les pages gelées gardent leur adresse actuelle. (mutant : `?v=` d'une page gelée bumpé)
13. aucune page gelée modifiée : `git diff --name-only` ne liste aucun des quatre noms. (mutant : une page gelée touchée)
Les tests existants qui figent le bouton seront à adapter dans le même lot : `test_pulse_bascule_vue_bureau_20261213.js`, `test_pulse_06d_barre_mobile_20261213.js` (l.25), `test_menu_bureau_survol_20261107.js` (l.74), `test_nexus_desktop_theme_jour_20261104.js` (l.28 et 93), `test_pulse_profil_safari_20261221.js` (l.47). Ils ne sont pas modifiés par cette PR de fiche.

## 8. Plan du code futur (non écrit)

`nexus-desktop.js` : retirer `poserBoutonVueBureau`, les règles CSS du bouton (l.312-322, 395-396, 1129-1130) et ajouter la liste figée des pages gelées (option B) avec le seul cas qui garde le bouton. `?v=` bumpé sur les pages non gelées. Mise à jour des tests existants listés ci-dessus et nouveau test. Aucune migration. Aucune page gelée modifiée.

## 9. Questions ouvertes

- **Q1.** Le menu du profil de Pulse est-il atteignable pour chaque rôle et chaque largeur ? Recommandation : le vérifier par un test navigateur dans le lot de code, avant de retirer le bouton ; sinon garder le bouton pour le rôle employé.
- **Q2.** Option A, B ou C pour les quatre pages gelées ? Recommandation : B.
- **Q3.** Ajouter un accès à la bascule en pied de page pour les pages sans barre ? Recommandation : non dans ce lot, la demande est un retrait.
- **Q4.** Quelle page est « Contrôle produits » ? Si c'est `NEXUS-Produits-v1.html`, elle entre dans la liste gelée de l'option B (cinq noms). À confirmer par Guardian.
- **Q5.** Faut-il garder le bouton quand aucune autre bascule n'est atteignable (jamais le cas aujourd'hui, si Q1 est confirmée) ? Recommandation : non.

## 10. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu dans le dépôt) : création, style, position et z-index du bouton ; fonction et clé de bascule ; les trois autres chemins ; les conditions de la barre inférieure ; la liste des 64 pages qui chargent le script et des 19 pages (et `index.html`) qui ne le chargent pas ; le partage du fichier avec les pages gelées ; les tests existants qui figent le bouton ; mesures de la maquette.
- **DÉCLARÉ, non vérifié** : le recouvrement sur les vraies pages (je n'ai pas vu les captures de Guardian, la mise en scène de la maquette ne les remplace pas) ; l'atteignabilité du menu du profil de Pulse par rôle et par largeur ; la hauteur réelle du bouton avec `IBM Plex Mono` chargée ; l'identité de la page « Contrôle produits ».
- Aucune donnée réelle, aucun nom de station ni d'employé dans cette fiche ni dans la maquette.
