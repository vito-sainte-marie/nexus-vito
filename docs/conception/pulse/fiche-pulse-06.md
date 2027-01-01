### Fiche de conception : PULSE-06, correction ergonomique de la version mobile
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 ; skill `nexus-design-experience`. Cahier des charges du gérant du 13/12/2026 : `plan-pulse-06-ergonomie-mobile.md` (recopié tel quel). Lot **exclusivement de présentation** : aucun moteur, droit ni donnée modifiés. Fiche courte : **aucun code avant l'accord de Guardian**. PULSE-06 absorbe F1 (hauteur du bandeau), F2 (doublons de l'en-tête) et F3 (décompte des requêtes). F4 (bascule vue bureau) est dans sa propre PR (#547).

1. **Utilisateur cible** : manager et gérant sur téléphone (375, 390, 430 px de largeur CSS) ; vue mobile forcée sur ordinateur ; le bureau ne doit pas régresser. L'employé n'est pas touché.
2. **Besoin principal** : voir l'état de la station et les premières priorités sans défiler. Mesure de départ relevée par Guardian en Production : bandeau de **567 px** à 375 px, qui repousse la synthèse et les six états sous la ligne de flottaison.
3. **Trois informations à comprendre en premier** : (1) l'état de la station (six domaines) ; (2) ce qui demande une action (Mes priorités) ; (3) mes accès (favoris, service).
4. **Actions possibles** : ouvrir une priorité ; ouvrir un favori ; la loupe ; le service opérationnel ; le profil (déconnexion, Ma progression, bascule de vue, informations techniques).
5. **Canevas** : B lecture et décision, avec le profil en C. Une seule vue.
6. **Composants réutilisés** : `nexus-entete.css` (typographie de Brief et Tempo, strictement conservée) ; `NexusBanniereStation` ; `NexusIcones` (icônes officielles) ; `NexusNavigation` (registre) ; `NexusPulseEtats`, `NexusPulsePriorites`, `NexusPulseReprise` (sorties inchangées).
7. **Réservé aux détails** : informations techniques (build, génération, fraîcheur), statut de connexion, Ma progression, bascule de vue.
8. **Premier écran** : bandeau compact, puis état de la station, puis Mes priorités ; favoris et service dessous.
9. **États** : inchangés (chargement, indisponible, vide). Aucun état nouveau.
10. **Exceptions à la charte** : aucune prévue.

### Réponse point par point au cahier des charges

**Section 1, en-tête.** Existe aujourd'hui (`NEXUS-App-v1.html`, `.header`) : rangée de marque (☰, mot NEXUS, logo cyan, logo du site, nom de la station), ligne « Connecté », `#sessionInfo` (« Bonjour Fred · Se déconnecter »), `#headerLive`. Pulse ajoute dans le bandeau : « Bonjour Fred. » (`#pulseSignature`), recherche, profil.
- *Retiré* : `#sessionInfo` (doublon de la salutation du bandeau, et sa déconnexion) ; la ligne « Connecté » (déplacée) ; l'indication ⌘ K sur les écrans tactiles (`@media (pointer: coarse)` ; elle n'existe que sur Mac et iPad avec clavier).
- *Déplacé* : le statut de connexion et « Se déconnecter » vont dans le menu du profil (déjà présent : « Profil et informations techniques »). La recherche devient une **loupe** dans l'en-tête (même fonction `pulseRecherche`).
- *Conservé, resserré* : logos NEXUS et ViTO, sans marges verticales superflues.
- **Hamburger ☰ : ce qu'il contient et que la barre ne couvre pas** (relevé par exécution du module `nexus-menu-accueil.js` pour le manager, comparé au registre `nexus-navigation.js`, dont la feuille « Menu » de la barre est issue) :

| Entrée du ☰ (manager) | Dans le registre, donc dans la feuille Menu ? |
|---|---|
| Réception carburant, Inventaire, Missions, Pointage, FDJ, Coach FDJ, Ma progression et mes séries | oui |
| **Jaugeage** (`NEXUS-Releves-Piste-v1.html?ecran=jauge`) | **non** |
| **Relevés d'index** (`NEXUS-Releves-Piste-v1.html`) | **non** |
| **Changer de poste** (`NEXUS-Prise-De-Poste-v1.html`) | **non** |
| **Se déconnecter** | non (fonction, pas un module) |

  Le ☰ n'est donc **pas** un doublon complet. Proposition : le retirer seulement après avoir déplacé ces quatre accès : Jaugeage et Relevés d'index dans la feuille « Menu » (section « Terrain », gestion seulement, liens inchangés), « Changer de poste » et « Se déconnecter » dans le profil, « Ma progression et mes séries » dans le profil (section 5). Épreuve : chaque entrée du ☰ pour la gestion garde un accès (couverture lue dans les modules, pas recopiée). **Question 1 pour Guardian : validez-vous ces destinations ?**

**Section 2, bandeau.** Typographie de `nexus-entete.css` strictement conservée (aucune taille de caractère réduite). *Retirés* : les cadres Station et Aujourd'hui (la station est dans l'en-tête, la date passe sous la salutation) ; le cadre Fraîcheur, remplacé par **une ligne compacte** (même texte, calculé comme aujourd'hui). *Déplacé* : les informations techniques restent dans le profil. *Photo* : en arrière-plan d'une partie du bandeau, et non plus en bloc indépendant. Aujourd'hui (PR #546) elle est posée par le mécanisme de Tempo dans `#pulseBandeau` avec les règles `.am-banniere` de la page (bloc de 140 px au-dessus du texte), ce qui explique la hauteur. Les règles de Tempo (`.header>.am-banniere`) supposent la classe `header`, qui entre en conflit avec les règles `.header` de l'accueil (relevé en #546). **Proposition** : un seul jeu de règles, portées par `#pulseBandeau`, qui place la photo en fond du bandeau (masque en dégradé pour la lisibilité du texte, jeu Jour et Nuit conservé). Ce sont des règles nouvelles pour la photo : elles sont l'objet de ce lot et seront signalées comme telles. Cible : **140 à 180 px** à 375 px, mesurée par épreuve (voir section 9).

**Section 3, état de la station.** Aujourd'hui : six cartes en grille, nom et état tronqués. *Retiré* : toute troncature des noms de domaine et des états. *Ajouté* : par domaine, **icône officielle NEXUS** (registre), **nom complet**, **état métier** tel que produit par le moteur (`NexusPulseEtats`, mot du moteur conservé) sur plusieurs lignes. Trois colonnes quand le conteneur le permet, deux sinon (requête de conteneur, pas de largeur de fenêtre : la vue mobile forcée sur ordinateur est étroite dans une fenêtre large). Aucun calcul ni qualification modifié.

**Section 4, Mes priorités.** *Ajouté* : séparation visuelle nette entre l'état général et la liste. Lignes compactes : repère coloré du niveau, icône NEXUS, nom du domaine, action ou information, chevron seulement quand la ligne a une destination valide. *Retiré* : les badges encadrés et la police monospace des lignes. **Volumes (relevé de Guardian, 7677268129)** : aucun chiffre ne change. Précisions de lecture en fin de ligne, sans calcul nouveau :
- missions : « (catalogue du jour) » ;
- inventaire : « depuis le jj/mm » **seulement si la date de la plus ancienne alerte est déjà lue par la page. Elle ne l'est pas** : `chargerAlertesInventaireOuvertes` ne fait que compter (`head: true`). Donc, sans ajout de lecture, **rien n'est affiché**. **Question 2 pour Guardian : voulez-vous une lecture de plus (plus ancienne alerte critique, une ligne) pour afficher la date, ou rien ?** Je ne l'ajoute pas sans votre réponse (budget de requêtes).

**Section 5, service opérationnel.** Aujourd'hui `.ap-poste` : 104 px de haut. *Changé* : hauteur réduite (cible de 56 à 64 px, zone tactile conservée), libellé de l'état réel du service **conservé tel que le calcule la prise de poste** (aucune règle de prise de poste touchée). *Déplacé* : le teaser « Ma progression » dans le profil personnel (entrée « Ma progression et mes séries », lien existant `NEXUS-Progression-v1.html`).

**Section 6, favoris.** Aujourd'hui : `#outilsGrid`, grandes cartes sur deux colonnes (`.outils-grid`). *Retiré* : les grandes cartes individuelles. *Ajouté* : grille compacte de 3 ou 4 colonnes (requête de conteneur) : icône officielle du registre, libellé lisible, zone tactile d'au moins 44 px. Sans favori : bandeau compact pleine largeur avec accès direct aux Paramètres (« Mes favoris »). Aucun favori en dur. *Conservé* : lecture et persistance (`preferences_utilisateur`, `nexus-favoris.js`), états de chargement et d'erreur existants.

**Section 7, redondances.**
- « **Vous ne savez pas où commencer ?** » : destination vérifiée : `NEXUS-Brief-v1.html` (balise `data-brief-nexus`). Accès équivalent existant : le lien « Voir tout dans Brief → » de la synthèse de Pulse, Brief dans la feuille Menu, et la recherche (⌘ K) ; les intentions du bandeau retiré sont des mots-clés de la recherche (`INTENTIONS`, PULSE-03a). *Retiré*.
- « **Explorer NEXUS** » (`#plusToggle`) : son contenu est le registre complet, déjà offert par la feuille « Menu » de la barre. *Retiré de Pulse* pour la gestion, après épreuve de couverture (chaque module d'Explorer figure dans la feuille Menu). **Attention** : la pastille « Import Decenium » est posée sur ce bouton (`#plusToggleBadge`). Elle migre vers un emplacement qui reste visible : l'entrée « Menu » de la barre (pastille) et la ligne d'alerte d'import de la feuille, **seulement quand une intervention est nécessaire** (règle existante `IMPORT_DECENIUM_RAPPEL`).
- *Déplacé* : l'estampille « NEXUS build … · commit … » (posée dans le pied de page par `nexus-build.js`, fichier généré à ne pas éditer) devient une ligne des informations techniques du profil, lue dans `window.NEXUS_BUILD` ; le pied de page de Pulse ne l'affiche plus pour la gestion.

**Section 8, navigation mobile.** Relevé : `#nexus-barre-mobile` est en `position:fixed; left:0; right:0` (pleine largeur du navigateur) alors que le contenu est dans `.app{max-width:520px}`, centré. *Corrigé* : en vue mobile forcée sur ordinateur (fenêtre plus large que le conteneur), la barre prend la largeur du conteneur (520 px, centrée) ; sur un vrai téléphone (fenêtre ≤ 520 px), pleine largeur, avec `env(safe-area-inset-bottom)` (déjà présent) et `viewport-fit=cover` (déjà dans la page). Le bouton flottant « Vue bureau » (F4) suit la barre. Destinations inchangées (Pulse, Cockpit, Tempo, Équipe, Menu).

**Section 9, recette et épreuves.** Je ne peux pas produire de captures (pas de session ni de navigateur sur l'aperçu) : Guardian les fait en Production (375, 390, 430, vue mobile forcée sur Mac, bureau, Jour et Nuit). Dans la PR, **mesure par épreuve, sans données réelles** : un rendu de la page avec des données fictives dans un navigateur sans tête, à 375, 390 et 430 px, qui mesure (a) la hauteur occupée avant « État de la station », (b) la hauteur avant la première priorité, et les compare à 567 px (avant), cible 140 à 180 px pour le bandeau. Si aucun navigateur sans tête n'est utilisable dans la CI, je le dis et la mesure reste à Guardian. Épreuves de non-régression : bureau (colonnes, barre latérale), composants partagés (en-tête commun, bannière, barre), tous les modules du ☰ atteignables.

**F3, requêtes (joint à PULSE-06).** Guardian mesure 103 requêtes après #546 (102 avant) : le gain annoncé en C2 n'apparaît pas à la mesure. Je **ne peux pas** mesurer en navigateur (pas de session) : je livrerai le décompte par table **tiré du code** (appels distincts par table sur le chemin du manager, avec les lectures du module FDJ, qui n'étaient pas comptées dans mon estimation), et la mesure `?diag=perf` reste à vous. Pistes sans effet sur les chiffres affichés : (a) `chargerCandidatsFdj` fait 6 lectures FDJ pour un résumé de 5 nombres ; (b) six `select` de `station_config` d'une même ligne, antérieurs à Pulse (lot de performance distinct noté par Guardian).

### Questions pour Guardian
1. Destinations des quatre accès du ☰ (Jaugeage, Relevés d'index dans la feuille Menu ; Changer de poste, Se déconnecter dans le profil) : validées ?
2. Date « depuis le jj/mm » pour l'inventaire : une lecture de plus, ou rien ?
3. Photo du bandeau : règles nouvelles portées par `#pulseBandeau` (au lieu de la classe `header` de Tempo). Acceptable ?
4. Mesure de hauteur : un navigateur sans tête est-il disponible dans la CI, ou la mesure reste-t-elle à vous ?
5. Découpage : une PR par lot (A : en-tête, bandeau, profil, ☰ ; B : état de la station et priorités ; C : favoris, service, redondances ; D : barre mobile) ou une seule ? Je propose quatre PR courtes, dans cet ordre, pour une relecture plus sûre.
