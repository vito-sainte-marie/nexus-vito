# NEXUS · Référentiel de conception et d'expérience

Version 1.3 du 15/12/2026 (ajout de la section 12, règles arbitrées le 15/12/2026, et de la section 13, évolution du référentiel ; demande du gérant, commentaire 7756198401 de #409). Les sections 1 à 11 restent en vigueur, sauf les remplacements et extensions listés en 12.11. Toute évolution de ce référentiel est un changement de doctrine : elle passe par l'arbitrage du gérant.

### Historique des versions

- Version 1.0 du 16/11/2026 : validée par le gérant le 16/11/2026.
- Version 1.1 du 29/11/2026 : ajout de la section 11, Mouvement, selon les décisions du gérant du 29/11/2026. Règle 2 de la section 11 modifiée le 30/11/2026 sur décision du gérant (suppression du seuil « arrivé tard » de 2 s, #409).
- Version 1.2 du 14/12/2026 : section 11, durées par défaut 300 ms, 450 ms et 1 800 ms, ligne cyan et lueur cyan de chargement pour toutes les pages Reveal, décision du gérant du 14/12/2026.
- Version 1.3 du 15/12/2026 : sections 12 et 13 (montants, cartes opérationnelles, quatre états de donnée, un seul calcul, mouvement, en-tête, bulles d'aide, hypothèses par défaut, canal #409, recette) ; sources : commentaires de #409 cités règle par règle. Mise à jour après revue de Guardian (7756482883) et arbitrage du gérant sur la police des montants (7756524410).

## 1. Objet

Ce référentiel rend obligatoire, pour toute nouvelle interface NEXUS et toute modification significative d'une interface existante, une conception centrée sur la décision : comprendre où l'on est, ce qui compte, ce que cela signifie et quoi faire, puis seulement les détails.

Il complète la doctrine existante sans la remplacer :

- Constitution NEXUS (`NEXUS-Constitution-v1.md`) : article 5 (la vérité avant la certitude), article 12 (le langage du Conseiller), article 13 (le test NEXUS).
- Guardian Philosophie (`docs/gouvernance/GUARDIAN-PHILOSOPHIE-NEXUS.md`).
- Lexique du Conseiller (`nexus-vocabulaire.js`) : Constat, Explication, Décision.
- Charte des états (`nexus-badge-etat.js`) et registre des icônes (`nexus-icones.js`).

Il ne crée ni palette, ni police, ni composant concurrent. Là où l'existant diverge, il désigne une référence et renvoie la mutualisation à un lot distinct.

## 2. Audit des références (commit 68753f96)

NEXUS dispose déjà de briques partagées solides, mais coexistent deux systèmes de jetons de couleur et deux palettes d'états, et les jetons Tempo sont recopiés page par page.

### Briques partagées

| Fichier | Rôle | Utilisé par |
| --- | --- | --- |
| `nexus-theme.js` | Modes Sombre, Jour, Auto posés sur `<html data-theme>` avant rendu | Tempo, Paye, Accueil, Campagne, Produits |
| `nexus-icones.js` | Registre unique des icônes de modules, catégories et rôles | toutes les pages auditées |
| `nexus-badge-etat.js` | Charte des états : gravité, traitement, action, qualification, priorité | Produits, Cockpit |
| `nexus-etats-conseiller.js` | Clé stable des états du Conseiller | Accueil, Cockpit |
| `nexus-composants-pilotage.js` | Anneau, pastilles, bouton « i », tuile d'indicateur (copie de Paye) | Contrôle inventaire |
| `nexus-banniere-station.js` | Photo de station Jour et Nuit | Accueil, Paye, Tempo |
| `nexus-vocabulaire.js` | Lexique du Conseiller | Tempo, Campagne, Produits, Cockpit |
| `nexus-desktop.js`, `nexus-header-nav.js`, `nexus-menu-accueil.js` | Vue bureau, en-tête, menu | selon les pages |
| `assets/avatar/nexus-avatar-*.png` | Avatar officiel du Conseiller | Accueil, Paye, Campagne, Produits |

### Pages de référence

| Page | Apport | Jetons | Remarque |
| --- | --- | --- | --- |
| Tempo v2 et sous-pages | Hiérarchie, cartes à bordure fine, pastilles, niveaux de preuve, détails repliés | `--t-*` | Référence visuelle principale |
| Paye | Fiches salarié claires, anneaux, bouton « i », navigation | historiques | Paye n'est pas rebranchée sur `nexus-composants-pilotage.js` |
| Accueil employé (`NEXUS-App-v1.html`, `nexus-accueil-piste.js`) | Identité, bannière station, parcours court | historiques | Police Inter en plus de Plex ; emojis d'état |
| Campagne v2 | Navigation par espaces métier | `--t-*` | Proche de Tempo |
| Produits | Fiche produit, recherche, déclarations | `--t-*` | Vues encore très textuelles |
| Scanner NEXUS, Cockpit | Contre-exemples | historiques | Emojis d'état |

### Divergences, à traiter en lots distincts

1. Jetons `--t-*` définis dans 13 pages au lieu d'un fichier partagé.
2. Deux palettes d'états : Tempo et `nexus-badge-etat.js`.
3. Paye n'utilise pas `nexus-composants-pilotage.js`, dont elle est la source.
4. Rayons de bordure dispersés (2 à 30 px).
5. Emojis d'état sur l'Accueil, le Cockpit et Scanner NEXUS.

## 3. Canevas et niveaux de lecture

Le canevas impose une logique de compréhension, pas une page type. Une page employé privilégie l'action, une page manager les contrôles, une page gérant la compréhension des résultats et la décision. Chaque bloc doit répondre à un besoin réel : une page n'a pas forcément quatre indicateurs, un Conseiller ou des chevrons.

- A. Identité : icône officielle ou illustration, titre, sous-titre d'une ligne, station et période.
- B. Synthèse : 3 ou 4 cartes d'indicateurs, unité et période visibles, limite de fiabilité écrite sur la carte concernée.
- C. Conseiller : ce que la synthèse ne dit pas déjà (priorité, explication, point de départ).
- D. Navigation et actions : cartes à destination réelle, verbe d'action explicite.
- E. Détails et preuves : sources, méthodes, rapprochements, historiques, derrière un chevron ou dans un écran dédié.

| Niveau | Question du lecteur | Blocs | Temps visé |
| --- | --- | --- | --- |
| 1 | Où en suis-je ? | A, B | quelques secondes |
| 2 | Que dois-je regarder ou faire ? | C, D | moins d'une minute |
| 3 | Pourquoi, et sur quelles données ? | E | à la demande |

Un élément du niveau 3 ne monte au niveau 1 que s'il change la décision ou touche à la sécurité. Un seul niveau de chevron par section.

### Budget du premier écran

À 375 × 812 px sur téléphone et 1280 × 800 px sur ordinateur, sans défiler, l'utilisateur voit la fonction de la page, sa situation principale et l'action attendue.

- Pas d'introduction longue, pas d'en-têtes empilés, un seul bloc Conseiller par écran.
- Une sous-page dont l'en-tête général est déjà affiché prend une identité compacte : icône, titre et période sur une ligne.
- Un tableau reste permis quand il est l'outil de travail (liste de contrôle, espace de comparaison) ; il n'est pas le premier écran d'un tableau de bord.

### Canevas par type de page

| Type | Exemple | A | B | C | D | E |
| --- | --- | --- | --- | --- | --- | --- |
| Tableau de bord de direction | Tempo, accueil Produits | oui | 3-4 cartes | oui | cartes d'espaces | chevrons |
| Espace d'analyse | Scanner tarifaire | oui | 3-5 cartes | oui | cartes de contrôle, liste complète filtrable | méthode une fois par carte |
| Fiche individuelle | fiche produit, fiche salarié | photo ou icône, nom | 3-4 chiffres | si un signal existe | actions de la fiche | historique, sources |
| Parcours employé | prise de poste, missions | court | progression | consigne d'une phrase | une action principale | aide à la demande |
| Saisie ou paramétrage | Paramètres station | oui | non | non | formulaire et confirmation | règles et historique |

## 4. Profils de conception

Le profil choisit la densité et le ton ; il ne change jamais les droits. Les permissions restent celles de la base et de `nexus-auth.js`.

| | Employé polyvalent | Manager | Gérant ou dirigeant |
| --- | --- | --- | --- |
| Support prioritaire | téléphone, 375 px | téléphone et bureau | bureau puis téléphone |
| Premier écran | la tâche du moment et sa progression | les contrôles et anomalies à traiter | la performance et ce qui la fait bouger |
| Chiffres | ceux de sa mission, sans montant financier inutile | ceux du contrôle, avec écarts | CA, marge, contribution, comparaisons fiables |
| Actions | une action principale, bouton de 44 px minimum, confirmation claire | valider, justifier, assigner, avec historique | décider, arbitrer, ouvrir la preuve |
| Ton du Conseiller | coach : consigne courte | directeur d'exploitation : priorité et raison | conseil : constat, explication, décision |
| Détails | aide à la demande | historique des actions | preuves, sources, méthodes |

## 5. Charte et composants

### Charte commune

- Thème : `nexus-theme.js` dans le `<head>`, valeurs Sombre dans `:root`, Jour dans `:root[data-theme="jour"]`. Toute page est vérifiée dans les deux modes.
- Jetons : la famille Tempo `--t-*` est la référence de l'environnement graphique des nouvelles pages (`--t-bg`, `--t-panel`, `--t-raised`, `--t-line`, `--t-text`, `--t-mid`, `--t-cyan`, `--t-green`, `--t-amber`). Aucune couleur en dur dans une nouvelle page.
- États métier : `nexus-badge-etat.js` (critique, à vérifier, information, conforme ; en attente, exclu ; agir, décider, vérifier, surveiller). Gravité, activité et action restent trois systèmes distincts ; pas de palette concurrente. La gravité et l'action sont deux badges distincts. Le sens est toujours écrit : la couleur ne porte jamais seule l'information.
- Typographie : IBM Plex Sans pour le texte, IBM Plex Sans à chiffres tabulaires pour les chiffres, y compris les montants (arbitrage du 15/12/2026, 12.1), IBM Plex Mono pour les rangs et les données techniques.
- Cartes : bordure fine complète `1px solid var(--t-line)`, fond `--t-panel`, sans lueur. Rayons des nouvelles interfaces : 12 px pour une carte, 8 px pour un badge ou un bouton. Exceptions admises : pastilles, anneaux, illustrations, composants officiels existants, contraintes d'accessibilité. Les pages existantes ne sont pas reprises pour uniformiser leurs rayons.
- Icônes : `nexus-icones.js` et `assets/icones/`. Une icône manquante est demandée sur #409 (anciennement #383, voir 12.9), jamais dessinée à la volée. Aucun emoji comme état métier.
- Conseiller : avatar officiel, lexique `nexus-vocabulaire.js`, ton de l'article 12.

### Catalogue

| Composant | Rôle | Référence actuelle | Statut |
| --- | --- | --- | --- |
| En-tête de module | Bloc A | Tempo v2, Paye (`entete-texte`) | local, à mutualiser |
| Carte d'indicateur | Un chiffre, son unité, sa période, une limite | `tuile` de `nexus-composants-pilotage.js`, `valeur` de Tempo | partagé en partie |
| Carte de navigation | Ouvre un espace | tuiles Produits, Campagne | local |
| Carte Conseiller | Avatar, synthèse, point de départ | Accueil, Campagne, Produits | local, 3 variantes |
| Carte de contrôle ou d'anomalie | Icône, titre, nombre, montant, chevron, détail replié | Scanner tarifaire (en cours) | nouveau |
| Carte de performance | Indicateur avec comparaison fiable | Tempo (`barre`, `pastilles`) | local |
| Fiche produit compacte | Photo `product_photos` ou icône, nom, famille, 3 chiffres, lien | `vp-ligne-prod` de Produits | local |
| Fiche salarié | Identité, statut, chiffres de paye | Paye | local |
| État et badge | Gravité, traitement, action, priorité | `nexus-badge-etat.js` | partagé |
| Chevron et section dépliable | Niveau 3, un seul niveau d'imbrication | `details.comprendre` Produits, `detail-btn` Tempo | deux variantes |
| Tableau de données | Liste complète ou outil de travail | Inventaire, Paye | local |
| Formulaire | Saisie, déclaration, justification | déclarations Produits, Paramètres | local |
| Recherche et filtres | Recherche, tri, filtres cumulables | Mes produits | local |
| Chargement, erreur, absence de données | Message honnête | dispersé | à normaliser |
| Confirmation d'action | Ce qui a été enregistré, par qui, annulable ou non | déclarations Produits, Paye | local |

Réutiliser avant de créer. Un composant local n'est pas recopié pour une petite différence visuelle. Une mutualisation passe par un lot borné, avec ses tests et sans changement de comportement.

## 6. Règles de lisibilité

1. Une carte répond à une seule question, écrite dans son titre.
2. Le chiffre principal est le plus grand texte de la carte, en IBM Plex Sans à chiffres tabulaires (montants : `montantHtml`, 12.1), avec son unité.
3. Un même chiffre n'apparaît qu'une fois au niveau 1. Deux montants de nature différente ne s'additionnent jamais.
4. Une action est un verbe (« Justifier », « Ouvrir la fiche »). Jamais un bouton sans effet.
5. Une explication répétée sur chaque ligne est écrite une seule fois, en tête de liste ou derrière un chevron.
6. Les termes techniques gardent leur nom exact, avec une aide « i » d'une phrase.
7. Une liste de plus de 10 lignes a une recherche, un tri, des filtres, et montre d'abord les 10 premières.
8. Simplifier un écran ne supprime pas une donnée : elle descend au niveau 3.
9. L'ordre de lecture suit l'importance : grave avant secondaire, décision avant preuve.
10. Pas de paragraphe de plus de 3 lignes aux niveaux 1 et 2. Pas de carte à plus de 4 données.
11. Une donnée incertaine le dit sur la carte (« estimée », « hypothèse à vérifier », « donnée insuffisante »).

## 7. Fiche de conception

Avant de coder un lot significatif (nouvelle page, nouvel espace, nouvelle carte, changement de la structure A à E), CC publie sur #409 (anciennement #383, voir 12.9) une fiche courte et attend la revue de Guardian. Un lot mineur (libellé, couleur d'état, alignement, correction de recette) n'a pas de fiche ; sa PR cite la règle appliquée.

```markdown
### Fiche de conception : <page ou espace>
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v<version>
1. Utilisateur cible : employé | manager | gérant
2. Besoin principal : <une phrase>
3. Trois informations à comprendre en premier : <1>, <2>, <3>
4. Actions possibles : <verbe + destination réelle>
5. Canevas : <type de page>, blocs A-E retenus et blocs écartés
6. Composants réutilisés : <fichier ou page de référence>
7. Réservé aux détails : <sources, méthodes, historiques>
8. Premier écran à 375 × 812 et 1280 × 800 : <ce qui est visible sans défiler>
9. États : chargement, aucune donnée, erreur, donnée non fiable
10. Exceptions à la charte et leur raison : <aucune | liste>
11. Maquette : <capture du prototype ou schéma, si le changement le justifie>
```

## 8. Recette

Une interface n'est validée que sur des écrans réellement exécutés avec des données représentatives. Une maquette statique ne prouve rien. Les tests automatiques protègent contre les régressions ; ils ne jugent pas la qualité cognitive. Une CI verte ne valide pas une interface.

| Critère | Contrôle | Qui |
| --- | --- | --- |
| Valeurs affichées identiques aux moteurs | test de non-régression | CI, puis Guardian sur données représentatives |
| Aucune couleur en dur, jetons `--t-*` | analyse du CSS | `test_charte_interface.js` |
| Aucun emoji d'état | recherche de caractères | `test_charte_interface.js` |
| Icônes présentes | chemins vérifiés | `test_charte_interface.js` |
| Chaque cible cliquable mène quelque part | clic dans le harnais | Guardian |
| Pas de débordement ni de chevauchement | 375, 768 et 1280 px | Guardian |
| Jour et Nuit lisibles | captures dans les deux modes | Guardian |
| Contraste des textes et chiffres | mesure sur les jetons | Guardian |
| Clavier : focus visible, ordre logique | tabulation | Guardian |
| États chargement, vide, erreur | données simulées | Guardian |
| Premier écran compris | test de compréhension | Guardian |
| Safari iOS | appareil réel si disponible ; sinon, écrit comme non fait | Guardian |
| Fonctions existantes conservées | parcours avant et après | Guardian |

### Test de compréhension NEXUS

À partir de l'interface exécutée, du point de vue du rôle cible, Guardian répond par écrit à cinq questions. Une réponse impossible ou hésitante est un écart de recette.

1. À quoi sert cette page ?
2. Quelle est l'information principale ?
3. Qu'est-ce qui mérite mon attention ?
4. Quelle action puis-je effectuer ?
5. Où trouver les preuves et les détails ?

### Données et preuves

- Données représentatives sur Test ; une lecture de Production n'a lieu que sur GO, filtrée par site, et aucune donnée personnelle n'apparaît dans une capture publiée.
- Chaque preuve indique sa nature : navigateur réellement exécuté (moteur, taille, mode) ou vérification simulée (client simulé, date figée).
- Un contrôle non fait est écrit comme tel, jamais supposé réussi.

Livrable : captures bureau et téléphone, Jour et Nuit, valeurs avant et après, cibles cliquées, test de compréhension, écarts.

## 9. Application et gouvernance

- Skill de dépôt `.claude/skills/nexus-design-experience/SKILL.md` et `CLAUDE.md` à la racine, qui impose de le charger pour tout travail d'interface.
- `test_charte_interface.js` : d'abord en mode rapport non bloquant ; il ignore les graphiques SVG, les illustrations et les exceptions déclarées dans la page. Il ne devient bloquant qu'après examen de ses faux positifs, et seulement pour les pages listées comme recettées conformes.

### Preuve d'application

La présence du skill ne prouve pas qu'il a été chargé. Un lot d'interface n'est recetté que s'il apporte :

- la fiche de conception citant le référentiel et sa version (lot significatif) ;
- dans le compte rendu, les composants réutilisés, les composants nouveaux et les exceptions justifiées ;
- la recette visuelle et cognitive de Guardian, avec ses captures.

### Gouvernance

La revue de conception se fait dans le Handoff existant : CC publie la fiche sur #409 (anciennement #383, voir 12.9), Guardian la revoit et la recette. Une nouvelle carte, une correction graphique ou un ajustement de présentation avancent sans GO du gérant. Restent soumis aux règles d'autorité établies : une décision métier nouvelle, un changement de doctrine ou de ce référentiel, la sécurité, les migrations, les fusions et la Production.

## 10. Chantier suivant

Bibliothèque de composants partagés, à préparer après les deux premiers cas (Scanner tarifaire, accueil Produits) : jetons `--t-*` dans un fichier commun, en-tête de module, carte Conseiller, carte de contrôle, carte d'indicateur, rebranchement de Paye. Dossier présenté avant tout code.

## 11. Mouvement

Le mouvement sert à lire la page, pas à la décorer. Il ne retarde jamais une donnée et ne modifie ni calcul ni droit. Réglage retenu : « Équilibrée ».

Fichiers : `nexus-mouvement.css` (jetons `--m-*`, importé par `nexus-skeleton.css`), `nexus-reveal.js` (compteurs, apparition des sections, transition d'une valeur), `nexus-mesure-reveal.js` (instrument de mesure). Galerie de référence : `Reveal-Galerie-v1.html`.

1. Squelette posé dès le premier rendu. Seul le balayage attend 300 ms. Jamais de page vide ni de zone blanche.
2. Compteur, barre et jauge se révèlent toujours, quelle que soit l’heure d’arrivée de la section (départ à 90 %, `--m-d-count`, 450 ms, `--m-ease-out`). Exceptions : mouvement réduit (valeurs finales tout de suite), onglet masqué ou section hors écran (valeur directe), actualisation (ancienne valeur vers la nouvelle), alertes critiques et écrans de saisie (jamais animés).
2b. Un mouvement par indicateur : la jauge, la barre ou l’arc et leur chiffre sont conduits par la même boucle (même départ à 90 %, même durée, même courbe). À chaque image, la longueur affichée correspond au chiffre affiché ; plusieurs jauges d’une section avancent ensemble, avec au plus le décalage --m-stagger.
3. Une section se révèle en 300 ms par défaut (`--m-d-reveal`), une seule fois. Le fondu d'un bloc peut aller jusqu'à 900 ms.
4. Un compteur part de 90 % de la valeur officielle, jamais de zéro, et dure 450 ms au plus (`--m-d-count`). La valeur officielle reste lisible par les lecteurs d'écran et s'affiche telle quelle si l'onglet est masqué, si le mouvement réduit est demandé ou s'il y a plus de 24 compteurs.
5. Survol : bouton 1 px, carte 2 px, flèche 3 px, appui à 0,98, ombre légère. Uniquement là où le survol existe. Pas de rebond, pas de halo.
6. Mouvement réduit et impression : aucune animation, la valeur finale tout de suite.
7. Une animation qui allonge la page complète de plus de 600 ms est refusée. Seuils de l'instrument : première structure peinte ≤ 200 ms après la fin de réception du HTML (responseEnd), sans compter le réseau ; au rejeu, ≤ 200 ms après le départ du rejeu, indicateur révélé < 1 s, décalage de mise en page 0, aucune tâche longue ajoutée.
7b. Chargement : pendant `wait`, `loading` et `refresh` de sa section racine (`data-racine`), une page Reveal montre la ligne cyan d'en-tête (`.ch-ligne`, composant commun de `nexus-skeleton.css`, reflet `--m-d-sweep` de 1 800 ms) et la lueur cyan de ses squelettes (`--sk-hi`). Mouvement réduit : ligne fixe, sans animation. Aucune durée ni couleur en dur dans les pages : tout passe par les jetons. Décision du gérant du 14/12/2026 ; elle étend à toutes les pages Reveal le traitement CH-1 du Brief (exception du 06/12, Guardian 7464316128, désormais sans objet). Le seuil de la règle 7 (600 ms ajoutées au plus à la page complète) ne change pas.
8. Une page n'adopte le mouvement que par une vague bornée, avec ses mesures avant et après : V0 socle, V1 Produits (pilote), V2 Brief, Cockpit, Rapport, Accueil, V3 analyse, V4 interaction, V5 entrée, V6 le reste.

Toute modification de ces règles est un changement de doctrine : elle passe par le gérant.

## 12. Règles arbitrées le 15/12/2026 (ajout de la version 1.3)

Cette section consolide les décisions de conception du gérant relayées sur l'issue #409 le 15/12/2026 (heure de Martinique), à sa demande (commentaire 7756198401). Chaque règle cite le commentaire qui l'arbitre et le composant ou le fichier partagé qui l'applique. Tous les numéros sont des identifiants de commentaires de #409. Les commentaires signés [Guardian] relaient les décisions du gérant ; ceux de [CC] les acceptent ou les mettent en œuvre. Quand une source est un compte rendu de CC et non une décision, c'est écrit.

Fichiers encore en PR à la rédaction (mention à retirer à la fusion) : `nexus-montant.js` et `nexus-montant.css` (en cours de livraison, PR #638), `nexus-achats-moteur.js` (en cours de livraison, PR #637), fiche `docs/conception/cockpit/fiche-referentiel-definitions-metier.md` (en cours de livraison, PR #633). `nexus-definitions.js` : prévu, lot R5. Source : 7756482883.

### 12.1 Montants

Composant : `montantHtml` dans `nexus-montant.js` (module pur, sans accès au DOM ni à la base), mise en forme `.mnt` dans `nexus-montant.css`. Aucune page n'en écrit de copie ; l'épreuve `test_cockpit_r3b_action_urgences_20261215.js` le fige.

| Règle | Source |
| --- | --- |
| Partie entière en taille et graisse principales, centimes plus petits à contraste AA, symbole € solidaire et insécable, même ligne de base, chiffres tabulaires, conventions françaises. | 7738965501, 7740158572 (A) |
| Centimes toujours conservés pour les écarts, prix, marges, valeurs de stock et montants opérationnels (`120,00 €`). | 7738965501, 7740158572 (A) |
| Dans une phrase de moteur, le montant garde une seule taille, au format français (`120,00 €`). La hiérarchie typographique est réservée aux chiffres principaux (compteurs, action prioritaire, chiffre d'une urgence, tuiles). | 7739231150, 7740158572 (A) |
| Jamais d'abréviation dans les cartes. Les formats abrégés (k€, M€, `≈ 1,23 M€`) ne servent qu'aux grands indicateurs de synthèse et aux graphiques, et la valeur exacte reste accessible. | 7738965501, 7740158572 (A4), 7746809779 |
| Absent n'est pas 0,00 € : une valeur absente n'affiche aucun chiffre et aucun espace vide. Absent (rien reçu) et invalide (reçu, mais pas un nombre) sont deux états distincts de l'API (`data-etat`), au rendu identique. | 7746809779, 7740158572 (A7), 7752117029 (solde nul = valeur disponible) |
| La couleur suit la signification métier fournie par l'appelant (paramètre `sens`), jamais le signe. Un négatif n'est pas rouge par défaut. | 7740158572 (A1) |
| Précision par paramètre, sans valeur cachée (`decimales`, par exemple 3 pour un prix au litre). Un non nul inférieur au centime s'affiche `< 0,01 €` sur demande (`infraCentime`). | 7740158572 (A2, A3) |
| Valeur exacte accessible au survol, au clavier et au toucher dès que l'affichage diffère de la valeur. | 7738965501, 7740158572 (A5) |
| Jamais d'arrondi de la source. L'arrondi d'affichage n'intervient ni dans les qualifications, ni dans les seuils, ni dans les agrégations. | 7738965501 |
| Tests des montants négatifs, nuls, décimaux et de grande amplitude, y compris à 320 et 390 px. | 7738965501, 7740158572 (A6) |

Police du chiffre : les montants sont en IBM Plex Sans à chiffres tabulaires, comme le composant `nexus-montant.js`. Source : 7756524410 (arbitrage du gérant). Cette règle remplace « Plex Mono » pour les montants dans la section 6 (règle 2) et dans la convention des cartes opérationnelles. Plex Mono reste réservé à ce que la section 5 lui attribue hors montants (rangs, surtitres, données techniques). Règle étendue : les autres chiffres (pourcentages, jours, unités) suivent la même règle typographique que les montants, pour qu'un indicateur ne change pas de police selon son unité. Source : 7756524410.

### 12.2 Cartes opérationnelles

Composant : classe `.carte-op` et jetons `--carte-op-*` (bloc « CONVENTION DES CARTES OPÉRATIONNELLES » de `NEXUS-Cockpit-v2.html`), documentés dans `docs/conception/cockpit/convention-cartes-operationnelles.md`.

- Contour uniforme de 1 px (`--t-line`), fond `--t-panel`, fond actif `--t-raised`, rayon de 12 px, aucune couleur en dur. Source : 7746698523 (C).
- Aucune bordure latérale colorée décorative : ni l'or des cartes Agir, ni les couleurs de secteur des urgences. Source : 7746698523 (C).
- Les couleurs sémantiques sont réservées à la gravité, au statut et à l'échéance, toujours doublées d'un texte écrit. Les pastilles ambrées laissent place à une indication plus légère. Source : 7746698523 (C).
- Survol à la souris : légère surélévation (`-2px`), transition de 180 ms, une seule valeur, celle du jeton `--carte-op-duree`, dans la plage de 150 à 200 ms validée par le gérant ; sans halo, sans ombre prononcée, sans dégradé. Toucher : retour discret par le fond. `prefers-reduced-motion` : aucun déplacement. Sources : 7746698523 (C), 7752077591, 7756482883.
- Urgences au bureau : largeur minimale de carte de 240 px, colonnes selon la largeur du bloc (requête de conteneur). Source : 7746698523 (B), valeurs dans la convention citée.

### 12.3 Quatre états de donnée

Identifiants du moteur et libellés : `mesure` (Mesuré), `estime` (Estimé), `simule` (Simulé), `non_disponible` (Non disponible). Source : 7754847334 (« quatre états, partout »).

| État | Sens | Source |
| --- | --- | --- |
| Mesuré | Résultat calculé à partir de données réelles suffisamment complètes. | 7753733823 (cahier du gérant) |
| Estimé | Projection fondée sur un historique ou des hypothèses identifiées. | 7753733823 |
| Simulé | Toute valeur qui dépend d'une entrée saisie ou d'une quantité hypothétique. Une simulation est toujours identifiée comme telle. Modifier une valeur préremplie fait passer le résultat en Simulé. | 7754847334, 7753733823 |
| Non disponible | Données insuffisantes pour produire un résultat fiable. Jamais un zéro. | 7753733823, 7753620282, 7746809779 |

- Chaque « Non disponible » porte un motif lisible par le moteur (par exemple `stock_initial_absent`) et une explication écrite : ce qui manque et comment l'obtenir. Une épreuve vérifie qu'aucun motif n'est sans libellé. Source : 7754847334.
- Principe du gérant : « NEXUS doit être capable d'expliquer un résultat autant que son impossibilité à le calculer. » Un indicateur calculable sans l'entrée manquante reste affiché. Source : 7754847334.
- Donné une fois, là où c'est lu : une seule explication « Non disponible » par ligne ou par bloc (les cellules disent seulement « Non disponible ») ; une hypothèse dite une fois, en en-tête de colonne ou en légende, avec la seule pastille dans la cellule ; une seule pastille « Simulé » par bloc, une pastille propre à une valeur seulement quand son état diffère de celui du bloc. Source : 7755320062 (points 1 à 3).
- Application : `nexus-achats-moteur.js` (états et motifs du moteur) ; la pastille d'affichage est aujourd'hui locale à la page Pilotage des achats (compte rendu de CC, 7755292136 : la forme du trait double la couleur) ; `nexus-badge-etat.js` n'est pas modifié. Il n'existe pas encore de composant partagé : voir 12.12.

### 12.4 Un seul calcul, une seule voix

- Aucune formule dans une page : la page affiche, le moteur calcule. Une épreuve cherche les opérateurs de calcul sur les montants dans la page, avec un mutant « formule locale ». Source : 7755320062 (point 8). Application : `nexus-achats-moteur.js` (`NexusAchatsMoteur`).
- Aucune lecture de chiffre dans une phrase de moteur : le montant et le nombre d'occurrences viennent des champs structurés (`impact_mesure_eur`, `montant_dominant` ou `impact_eur` pour la caisse, `recurrence_count`). Champ non exposé : rien n'est affiché, le manque est documenté (moteur, signal, champ attendu) et proposé en lot moteur nommé, sans extraction textuelle de contournement. Sources : 7746809779, 7745189134 (correction 2).
- Un second calcul ne se crée pas à côté du premier : si deux calculs divergent, arrêt et signalement. Sources : 7756043557 (PA-3), 7735267249 (Cockpit abandonne son délai autonome et consomme la lecture du moteur Risques), 7738290087 (principe).
- Les valeurs par défaut se lisent dans le moteur, jamais recopiées dans la page (voir 12.8).

### 12.5 Mouvement

Prolonge la section 11, qui reste en vigueur pour tout ce qui n'est pas dit ici. Composants : `nexus-reveal.js`, `nexus-skeleton.js`, `nexus-mouvement.css`.

- NEXUS Reveal : Count (compteur), Motion (apparition progressive des sections, décalage plafonné par les jetons), Transition (de l'ancienne valeur à la nouvelle). Déclenchement par l'événement `nsk-ready`, durées lues dans les jetons `--m-*`, sans valeur propre à la page. Source : 7756140600.
- Count : `data-count` porte la valeur officielle venue du moteur et le chiffre formaté est présent dès le premier rendu, sinon le texte voisin se décale. Avec `montantHtml`, la valeur affichée reste celle du composant, centimes compris. Source : 7756140600.
- Transition : passage de l'ancienne à la nouvelle valeur d'un simulateur quand une hypothèse change, environ 200 ms (validé R5). Les valeurs temporaires d'une animation ne sont jamais lues, copiées ni exportées comme des données. Source : 7756140600.
- Rien d'animé qui soit une alerte. Aucune animation sur les urgences ni sur leur compteur. Une urgence nouvelle porte la mention « Nouveau », fixe, seulement si elle est réellement détectée depuis la lecture précédente (comparaison des identifiants entre deux lectures, jamais une supposition). Sources : 7752117029, 7752077591.
- Mouvement réduit : tout mouvement coupé. Reveal ne retarde jamais l'affichage d'une donnée. Onglet caché : pas d'animation. CLS toujours à 0. Source : 7756140600.
- CLS mesuré, pas supposé : valeur lue par `PerformanceObserver`, avec processeur ralenti, hauteurs réservées (patron de R4). Sources : 7753620282 (consigne PA-1, « CLS à 0, avec le patron de R4 »), 7753056056 (compte rendu de CC sur R4).
- Le seuil de la règle 7 de la section 11 (600 ms ajoutées au plus à la page complète) ne change pas.

### 12.6 En-tête

Fichier : `nexus-entete.css` (variantes `.nx-entete--grand`, `--standard`, `--compact`, titre `.nx-titre`).

- Le titre prend le traitement partagé : Manrope 500, interlettrage et taille de la variante partagée choisie, comme Tempo. Aucune surcharge locale de taille, de graisse ou d'interlettrage. Si la variante grande est trop haute, prendre la variante standard sans valeur propre à la page, et le dire. Source : 7755869143.
- Manrope est chargée en 500 exactement comme Tempo (même balise Google Fonts, `display=swap`) et son application est vérifiée (`document.fonts.check('500 40px Manrope')`). Épreuve : famille, graisse et interlettrage calculés identiques à ceux de Tempo, avec un mutant « police ou taille surchargée localement ». Source : 7755869143.
- Rien ne recouvre le titre de 320 à 1024 px (bouton Menu, « Précédent », image). Épreuve de géométrie sur les rectangles du texte à 320, 375, 390, 430, 768 et 1024 px. Sources : 7748978631 (point 4), 7755320062 (point 6).
- Le surtitre dit l'univers où l'on est (« NEXUS · PRODUITS » et non « NEXUS · COMPRENDRE »). Source : 7755320062.
- Manrope reste une exception de la charte limitée au titre (section 5 : Plex Sans et Plex Mono ailleurs). Sources : 7753620282 (« Manrope pour l'identité »), commentaire d'en-tête de `nexus-entete.css`.

### 12.7 Bulles d'aide

- Icône (i) discrète et homogène, sans fond décoratif ; texte d'une à deux phrases ; jetons Jour et Nuit, contraste suffisant. Source : 7752077591.
- Zone tactile d'au moins 44 px sans agrandir l'icône. Ouverture au survol et au focus clavier au bureau, au toucher en mobile, fermeture par appui extérieur. Aucun déplacement des cartes à l'ouverture, aucun débordement hors de l'écran. L'ouverture ne déclenche pas la navigation de la carte. `prefers-reduced-motion` respecté. Sources : 7752077591, 7756082518.
- Les textes viennent du référentiel de définitions : `NexusDefinitions.definition(id, contexte)` dans `nexus-definitions.js` (fiche `docs/conception/cockpit/fiche-referentiel-definitions-metier.md`). Une bulle explique une règle existante et n'en crée aucune ; aucun seuil chiffré dans les textes ; rien d'écrit en dur dans la page. Sources : 7752077591, 7752117029, 7753620282 (consigne 6).
- Tant que `nexus-definitions.js` n'existe pas (lot R5), les icônes d'information sont désactivées, à une exception : l'hypothèse par défaut de 12.8. Sources : 7755320062, 7756082518.

### 12.8 Hypothèses par défaut

Exemple arbitré : le délai fournisseur de 30 jours. Sources : 7756082518, 7756116372, 7755320062 (point 2).

- La valeur est lue dans le moteur (`DELAI_FOURNISSEUR_SUPPOSE` de `nexus-achats-moteur.js`), jamais recopiée dans la page. Le texte de la bulle suit la valeur.
- Les résultats qui en dépendent portent la pastille « Estimé » ; une icône (i), à côté de la mention du délai ou de l'échéance, explique pourquoi : « Délai fournisseur estimé à 30 jours par défaut : aucune condition de règlement n'est enregistrée pour ce fournisseur. Vous pouvez le modifier dans le simulateur. » Le nombre vient du moteur.
- L'hypothèse se dit une fois (en-tête de colonne ou légende), la cellule garde seulement la pastille.
- Quand un délai réel est connu, il remplace le défaut, l'icône disparaît et le résultat devient « Mesuré ».
- Simulateur : 30 jours par défaut, champ modifiable ; toute autre valeur passe les résultats concernés en « Simulé » ; « Réinitialiser » rétablit le défaut du moteur.
- Le paramétrage par station ou par fournisseur est prévu mais n'est pas décidé (il demande un stockage).
- Épreuves : texte exact avec la valeur du moteur, icône présente partout où le délai est utilisé, accessible au clavier ; mutants « 30 écrit en dur dans la page » et « icône absente ».

### 12.9 Canal des fiches

Les fiches de conception de la section 7 se publient sur l'issue #409, qui remplace #160 (fermé aux commentaires). Sources : 7752500397 (décision du gérant), 7752414770 (#160 refuse les commentaires), 7753620282 (« #160 est fermé »). `CLAUDE.md` décrit #409 comme la suite de #383 et de #160 (décision du gérant du 27/11/2026) : là où les sections 5, 7 et 9 disent #383, lire #409. Une demande d'icône se pose aussi sur #409 (7755320062 : « Demandez l'icône v2 ici »).

### 12.10 Recette

Complète la section 8, qui reste en vigueur.

- Géométrie : largeurs 320, 375, 390, 430, 768, 1024, 1280 et 1440 px (la section 8 citait 375, 768 et 1280), Jour et Nuit, jeux de données nommés de la page (0, 1, 5, 15, `montants`, `libelles` pour Cockpit). Aucun chevauchement ni débordement, épreuve sur les rectangles. Navigation fixe vérifiée en défilement réel, pas sur une capture pleine page. Sources : 7745189134 (correction 4), 7746698523 (F), 7753620282 (consigne 7).
- Appareils : Guardian recette sous Chromium ; Safari iOS et le MacBook Air reviennent au gérant sur ses appareils. Sources : 7745189134, 7746698523 (F).
- Charge : 12 contextes ouverts en parallèle, processeur ralenti six fois (comparable à un téléphone d'entrée de gamme), jeu 5, lecture 40 s après le chargement. Une page n'est pas recettée si elle perd un résultat dans ces conditions. Sources : 7749705555 (protocole), 7750797934 (recette validée).
- CLS : mesuré par `PerformanceObserver`, à 0, avec processeur ralenti (voir 12.5).
- Mutants : toute épreuve qui garde une règle de ce référentiel est accompagnée d'au moins un mutant qui la fait échouer, joint au compte rendu de livraison. Règle de recette de Guardian, applicable dès maintenant. Source : 7756482883.

### 12.11 Remplacements et extensions de la version 1.2

| Règle de la v1.2 | Effet de la v1.3 | Source |
| --- | --- | --- |
| Section 11, règle 2 : les alertes critiques et les écrans de saisie ne sont jamais animés. | Étendue : aucune animation sur une urgence ni sur son compteur ; « Nouveau » fixe. Le reste de la règle est inchangé. | 7752117029, 7752077591 |
| Section 8 : captures à 375, 768 et 1280 px. | Étendue : 320 à 1440 px, plus charge et CLS mesuré (12.10). | 7745189134, 7746698523 |
| Sections 5, 7 et 9 : fiches et demandes d'icône sur #383. | Remplacée : #409. | 7752500397, `CLAUDE.md` |
| Section 6, règle 11 : une donnée incertaine le dit (« estimée », « hypothèse à vérifier », « donnée insuffisante »). | Précisée : quand une page porte un résultat calculé, elle emploie les quatre états de 12.3. | 7754847334 |
| Section 5 et section 6, règle 2 : chiffres et chiffre principal en Plex Mono. | Remplacée pour les montants et les autres chiffres : IBM Plex Sans à chiffres tabulaires (12.1). La convention des cartes opérationnelles est corrigée de même. La section 24 du cahier Optima (« Données chiffrées : IBM Plex Mono ») est remplacée par cet arbitrage pour les montants. | 7756524410 |
| Skill : « section tardive (> 2 s) en simple fondu ». | Retirée du skill : la règle 2 de la section 11 a supprimé le seuil de 2 s le 30/11/2026. | source : cohérence avec la section 11, règle 2 ; numéro de commentaire non retrouvé (7756482883 confirme) |

### 12.12 Points ouverts et dette

Dette :

- `nexus-badge-etat.js` définit encore des classes `.nbe-carte-*` à bordure gauche colorée. Elles se retirent page par page quand la page est retouchée, sans lot dédié. Source : 7756482883.

Points ouverts :

1. Pas de composant partagé pour les quatre états : la pastille est locale à la page Pilotage des achats et `nexus-badge-etat.js` ne porte que l'axe « qualification » (estimation, non calculable). Mutualisation à arbitrer.
2. Compatibilité de Count avec `montantHtml` : la consigne demande de la vérifier et de décrire le montage ; aucun commentaire lu ne dit que c'est fait.
3. `nexus-definitions.js` et les bulles : prévus au lot R5.
4. Les autres chiffres de la page Pilotage des achats (pourcentages, jours, unités) doivent suivre la règle typographique de 12.1 : à vérifier à la livraison de #638 (7756524410).
5. Le test `test_chargement_ch1_commun_20261214.js` fige la ligne d'historique de la version 1.2 du référentiel et la mention de la version 1.2 dans le skill : l'historique des versions doit garder ces textes.

## 13. Comment le référentiel évolue

- Toute décision de conception du gérant entre dans ce référentiel au lot suivant, avec sa date et sa source (numéro de commentaire de #409), le composant ou le fichier partagé qui l'applique, et un renvoi vers la section concernée. Une décision ne reste pas dans un commentaire.
- Le lot est une PR documentaire en brouillon, revue par Guardian puis validée par le gérant. Elle incrémente la version, ajoute une ligne à l'historique ci-dessus et ne contredit aucune règle sans le dire explicitement avec sa source (modèle : 12.11).
- Le skill `.claude/skills/nexus-design-experience/SKILL.md` ne duplique pas les règles : il renvoie à la version courante de ce fichier, ou les résume en une ligne avec renvoi. Quand les deux divergent, ce fichier fait foi.
- Dans l'intervalle, une décision pas encore consolidée est citée dans la PR du lot d'interface par son numéro de commentaire.
- Toute modification de ce référentiel reste un changement de doctrine : elle passe par le gérant.
