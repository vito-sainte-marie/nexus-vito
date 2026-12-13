### Fiche de conception : PULSE-07, Pulse en vue bureau (aucun code avant réponse de Guardian)

Origine : recette de Guardian sur la capture du gérant (Mac, Safari, Nuit), commentaire 7681162738. Périmètre : **présentation seule**, vue bureau uniquement (`body.nexus-desktop`). Aucun moteur, droit ni donnée. La vue mobile n'est pas touchée. Mêmes jetons en Jour et en Nuit, aucune couleur en dur.

#### Relevé du code (13/12, `origin/production` c4d24299)

- **Rangée du haut en bureau** : c'est le même `.header` que sur mobile. La règle F5 est réservée à `:not(.nexus-desktop)`, donc en bureau la rangée garde l'ancienne composition : loupe `.pulse-loupe` (carré à bord), `.header-wordmark` (« NEXUS » espacé), `.header-mark` avec halo, logo ViTO, nom. Elle commence à `padding-left:52px` (`body.nexus-desktop:has(.am-marqueur) .header-brandrow`, réservé au ☰ de l'employé) alors que le bandeau a une marge de 12 px : d'où le décalage. Le logo NEXUS est aussi porté par la barre latérale (`.nexus-sidebar-brand` : avatar et mot « NEXUS »).
- **Recherche** : deux entrées ouvrent la même fenêtre (`nexusOuvrirRecherche`) : la loupe de la rangée (Pulse seulement) et `.nexus-sb-recherche` dans la barre latérale (toutes les pages de la gestion).
- **Disposition bureau** : `body.nexus-desktop .app{max-width:1180px; padding:0 28px}`, une seule colonne : bandeau, carte « Votre entreprise aujourd'hui » (synthèse, six états, **priorités puis opérations en cours dans la même carte**), favoris (4 colonnes). **L'espace Pilotage n'existe nulle part** : Cockpit, Brief NEXUS, Rapport NEXUS et Tempo ne sont joignables que par la barre latérale, la feuille « Menu », la recherche, le lien « Voir tout dans Brief → » et les favoris que l'utilisateur a choisis.
- **Barre latérale** : titres de catégories `.nexus-sidebar-group` en IBM Plex Mono 9,5 px, majuscules, interlettrage 0,08 em, `#57626F` (Nuit) / `#56657A` (Jour). Composant partagé (`nexus-desktop.js`, posé sur les pages de la gestion) ; variantes : bouton replié `.nexus-sidebar-groupe-bouton`, rail (`body.nexus-menu-rail`, titre réduit à un filet), Jour.

#### Propositions

**D1, rangée du haut en bureau** (une seule rangée de 52 px, bords alignés sur le bandeau : 12 px de chaque côté).
- *Retiré de la rangée* : loupe carrée, mot « NEXUS » espacé, symbole NEXUS avec halo (la barre latérale porte le logo), décalage de 52 px.
- *À gauche* : zone de recherche d'environ 360 px, bouton fantôme au style du champ du référentiel (bord fin `--t-hairline`, fond translucide, rayon des cartes) : loupe, « Rechercher un module… », puis « ⌘ K » ou « Ctrl K » (déjà détecté : `#pulseRechercheTouche`). Un seul élément `#pulseRecherche`, qui ouvre la fenêtre existante : **aucune nouvelle recherche**.
- *À droite* : identité de la station, logo ViTO 24 px, filet, nom de la station (Plex Sans 600, 15 px), alignée sur le bord droit du bandeau.
- *Doublon de la recherche* : les deux entrées ne sont pas un doublon strict dans l'application (la barre latérale est la seule entrée des autres pages de la gestion). **Proposition : garder la loupe de la barre latérale partout, et la masquer sur Pulse seulement** (règle `body.pulse-gestion .nexus-sb-recherche{display:none}`, sans toucher au composant), puisque le champ de la rangée la remplace sur cette page. **Question 1.**
- *Épreuves* : alignement gauche et droit de la rangée sur le bandeau (géométrie lue dans le CSS), absence du logo NEXUS et du mot espacé dans la rangée, largeur du champ de 360 px, un seul `#pulseRecherche`, mutant « carré de la loupe rétabli », mutant « décalage de 52 px rétabli », vue mobile non touchée.

**D2, disposition bureau et espace Pilotage** (plan 5.5 et 5.7).
- *Ajouté* : un panneau **Pilotage** à droite, liens seulement, **tirés du registre** (`NexusNavigation.parId`) : Cockpit, Brief NEXUS, Rapport NEXUS, Tempo ; icône du registre, libellé, chevron. Même filtrage que la barre mobile : accès (`gestion`), forfait (entrée verrouillée avec la mention de forfait, comme `nexusBarreMobileEntrees`), Brief seulement si le Brief NEXUS est inclus. Aucun contenu de ces écrans reproduit, aucune donnée lue.
- *Composition* : à partir de 1000 px de large de fenêtre, en vue bureau, la zone sous les six états passe en **deux colonnes** : priorités et opérations en cours à gauche (1 fr), Pilotage à droite (environ 320 px). Sous 1000 px, ou en vue mobile : l'ordre actuel, sans le panneau (la barre inférieure et la feuille « Menu » portent déjà ces accès). Les favoris restent dessous, pleine largeur, 4 colonnes.
- *Restructuration* : les priorités sont dans la carte des états ; je les place dans une grille interne à la carte (synthèse et états pleine largeur, puis priorités et Pilotage en colonnes). Aucun identifiant ni ordre de rendu ne change (`entreprisePriorites`, `entrepriseReprise`).
- *Épreuves* : destinations du panneau = destinations du registre (aucun lien écrit en dur), filtrage par accès et forfait (verrouillé ou absent, jamais cliquable à tort), deux colonnes au-dessus de 1000 px et une seule dessous (estimation depuis le CSS), identifiants conservés, mutant « lien codé en dur », mutant « Pilotage visible sur mobile ».

**D3, titres de la barre latérale** (plan 12). *Changé* : Plex Sans, 600, casse normale (pas de majuscules), 12 px, interlettrage normal ; couleur : le jeton de texte secondaire de la barre, **avec un contraste d'au moins 4,5:1** sur le fond de la barre en Nuit et en Jour (vérifié par épreuve). Même règle sur le bouton replié et en Jour ; le rail (titre réduit à un filet) est inchangé. Composant partagé : un seul endroit modifié, toutes les pages de la gestion suivent. *Épreuves* : règle unique pour les titres, aucune déclaration de monospace sur les titres, contraste calculé (Nuit, Jour), épreuve de non-régression du menu (liens, groupes repliables, rail, thème Jour : `test_nexus_desktop_theme_jour_20261104.js` et les épreuves du registre de navigation), mutants.

#### Questions pour Guardian

1. **Recherche** : masquer la loupe de la barre latérale sur Pulse seulement (proposé), ou la garder partout ?
2. **Couleur des titres de la barre** : vous nommez `--t-text-dim`. En Nuit, `--text-dim` (#57626F) donne environ 3,0:1 sur le fond de la barre (#0d131a), sous le seuil de 4,5:1 du référentiel. Je propose le jeton de texte secondaire (`--text-mid`, #8A96A5 en Nuit, #475569 en Jour) ; sinon, `--text-dim` avec le seuil non tenu. Lequel ?
3. **Le mot « NEXUS » de la barre latérale** (`.nexus-sidebar-brand span`) est aussi en IBM Plex Mono : je ne le touche pas, sauf demande, puisque vous ne le citez pas.
4. **Découpage** : une PR par point (D1, D2, D3), dans cet ordre, chacune courte ; D3 touche un composant partagé et se relit à part.

#### Risques

- D2 déplace des blocs existants dans une grille : risque de régression de l'ordre de rendu mobile ; épreuves sur les identifiants et sur l'absence de changement sous 1000 px.
- D3 est partagé : toute page de la gestion change ; épreuves de non-régression du menu en CI.
- Rien n'est vérifiable dans un navigateur de mon côté : les largeurs sont des estimations depuis le CSS, la mesure réelle est celle de Guardian.
