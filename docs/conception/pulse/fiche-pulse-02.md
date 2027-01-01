### Fiche de conception : PULSE-02, socle de Pulse (en-tête, bandeau, typographie, interactions, libellé)
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 ; skill `nexus-design-experience`. Lot de présentation : aucun calcul, droit ni isolation multisite modifié. Aucun code avant la revue de Guardian.

**Périmètre.** Seulement ce qui ne dépend d'aucun arbitrage ouvert du gérant. Hors périmètre, en attente : les six cartes d'état (voix unique, A3), la phrase de synthèse et le compteur (A1, A2), les priorités (PULSE-04), les favoris et la table `preferences_utilisateur` (PULSE-03), la barre inférieure (cibles B5 à B7), la reprise d'activité (PULSE-05). Les cartes d'état actuelles restent donc en place, inchangées, sous le nouveau bandeau.

1. **Utilisateur cible** : manager et gérant (même code, `estNiveauManager`, `NEXUS-App-v1.html:3737`). L'accueil Employé n'est pas touché : toutes les modifications sont derrière la branche manager et gérant, et les épreuves existantes de la zone Employé restent vertes.
2. **Besoin principal** : voir en quelques secondes où l'on est (Pulse, station, date), si les données sont fraîches, et reprendre son service, sans qu'un en-tête surdimensionné repousse les informations sous la ligne de flottaison.
3. **Trois informations à comprendre en premier** : (1) c'est Pulse, pour quelle station et quel jour ; (2) les données sont-elles à jour, date réelle de la dernière donnée ; (3) l'état de mon service et le bouton pour y accéder.
4. **Actions possibles** : « Commencer mon service » (aucun service) et « Accéder à mon service en cours » (service ouvert), vers la page de prise de poste existante ; ouvrir le menu du profil (Paramètres, informations techniques, bascule mobile ou bureau, déconnexion) ; revenir à Pulse depuis le menu. « Reprendre mon service » n'est pas proposé : aucun état d'interruption n'existe dans `shifts` (question A10, hors périmètre).
5. **Canevas** : A identité (bandeau) et D navigation et actions (en-tête, profil, service). B synthèse, C Conseiller et E détails restent à leur place actuelle, non modifiés par ce lot.
6. **Composants réutilisés** (aucun nouveau composant de titre) :
   - Bandeau : `header.nx-entete.nx-entete--standard`, `.nx-surtitre`, `h1.nx-titre`, `.nx-signature`, `.nx-champs` et `.nx-champ` de `nexus-entete.css` (feuille partagée ; erratum : Brief porte `--direction` et Tempo `--grand`, la classe de titre `.nx-titre` est commune, voir `audit-pulse-00.md`). Aucune classe de titre ajoutée, aucun logo ni pictogramme propre à Pulse.
   - Photo : `NexusBanniereStation` (module partagé déjà utilisé par Paye), mécanisme actuel conservé : la bannière ne s'affiche que si le site en a une (décision de Guardian sur A13).
   - Mouvement : `nexus-mouvement.css`, `nexus-reveal.js`, états `.nsk-sec`, `nexus-mesure-reveal.js` pour la mesure.
   - Thème : `nexus-theme.js`, jetons `--t-*` (décision B15 et B16), Jour et Nuit.
   - Icônes : `nexus-icones.js`, `mod-accueil` (maison conservée). Aucune icône produite dans ce lot (liste des icônes à produire publiée séparément sur #409).
   - États : `nexus-badge-etat.js` pour l'indicateur de fraîcheur.
7. **Réservé aux détails** : informations techniques (heure de connexion, dernier recalcul, génération), déplacées dans le menu du profil pour les rôles de gestion (décision A14) ; elles ne sont plus affichées en permanence. Sources et méthodes restent dans les pages de détail existantes.
8. **Premier écran** :
   - 1280 x 800 : en-tête permanent (station, profil), bandeau de 148 px au plus (hauteur minimale de `.nx-entete--standard`, cible du plan 110 à 150 px), puis le début des cartes d'état actuelles : la ligne « Votre entreprise aujourd'hui » et ses six pastilles visibles sans défiler.
   - 375 x 812 : en-tête compact (station, profil), bandeau (Pulse, salutation, date, fraîcheur, bouton de service au pouce, 44 px minimum), puis le début des cartes d'état actuelles au-dessus de la ligne de flottaison.
   - Le texte promotionnel permanent (« Le Centre d'Intelligence NEXUS analyse votre commerce… ») est retiré. Les cartes « Que voulez-vous faire ? » restent jusqu'à PULSE-03, où leurs intentions deviennent des mots-clés de la recherche (décision A15) : les retirer avant priverait l'utilisateur d'un accès.
9. **États** : chargement (squelette aux dimensions du bandeau, aucune valeur fictive, section tardive en fondu simple), fraîcheur inconnue (« Fraîcheur inconnue », gris, jamais « à jour »), aucune donnée (date non calculable : l'indicateur le dit), erreur de lecture (message explicite, bouton de service non bloqué), service en cours illisible (le bouton propose « Commencer mon service » seulement si l'état est connu ; sinon un libellé neutre « Mon service »), site sans bannière (bandeau sans photo, hauteur inchangée). Réduction des animations respectée.
10. **Exceptions à la charte** : aucune prévue. Le titre « Pulse » suit exactement `.nx-titre` de la variante standard (Manrope 500, -0,035 em) ; la variante `--direction` du Brief (graisse 700, 56 px) n'est pas reprise.
11. **Maquette** : `maquette-pulse.html` (écrans Pulse, formats 375 x 812 et 1280 x 720, Jour et Nuit). Recette visuelle sur l'aperçu Cloudflare de la branche, par le gérant (décision de Guardian).

#### Décisions de Guardian intégrées
- Photo (A13) : mécanisme actuel, aucune nouvelle donnée.
- Informations techniques (A14) : menu du profil, rôles de gestion ; « Décisions recalculées à » remplacé par la date réelle des dernières données.
- Nom de la station (A16) : celui du commerce courant (`STATION_CONFIG.station_nom`) ; le nom codé en dur du pied de page est une correction de défaut (`NEXUS-App-v1.html:1616`).
- Jetons `--t-*`, état du menu et thème par appareil (B12, B13, B15, B16).

#### Point à trancher avant le code (question à Guardian)
La **date réelle des dernières données** exige une source légitime : aujourd'hui, seul Brief en calcule une (`dateDonneesRecente(BRIEF)`, à partir des lectures des axes). L'accueil ne la possède pas. Trois pistes, sans nouveau moteur : (a) réutiliser la même fonction avec les lectures que l'accueil fait déjà (date des ventes et de la marge officielle) ; (b) afficher la date de la plus ancienne des sources déjà lues, nommée ; (c) afficher la fraîcheur par domaine seulement dans le menu du profil et « Fraîcheur inconnue » dans le bandeau tant qu'aucune source commune n'existe. Recommandation : (a) si la fonction est extractible sans dupliquer la règle, sinon (c). À confirmer avant de coder.

#### Plan de réalisation (présentation uniquement)
1. Bandeau Pulse : remplacer l'en-tête actuel par `nx-entete--standard` (classes existantes), salutation et date en fuseau de la station (`FUSEAU_STATION`), nom de station du commerce courant, indicateur de fraîcheur, photo selon le mécanisme actuel.
2. Bouton de service compact : mêmes règles de prise de poste (`nexus-fil-*`, polyvalence et changement de rôle inchangés), deux libellés déductibles de l'état réel.
3. En-tête permanent : station, profil avec menu (informations techniques, bascule mobile et bureau, thème, Paramètres, déconnexion) ; suppression des informations techniques permanentes ; pas de logo en double avec le menu latéral.
4. Libellé « Pulse » : menu latéral (`nexus-desktop.js:229-236`), libellé accessible de `mod-accueil` (`nexus-icones.js:51`), « Retour à Pulse » (Documentation `:702`, FDJ Manager `:7180`). **Inchangés** : routes et fichiers, fils de sortie de l'employé, pages publiques, accueil FDJ Opérations, métaphore du Cockpit. Mise à jour des tests qui citent « Accueil ».
5. Interactions : survol 1 à 2 px, bordure éclaircie, transition 150 à 220 ms, focus clavier visible, appui 0,98 ; aucun survol requis sur mobile, zones tactiles de 44 x 44 px.
6. Chargement : squelettes `.nsk-sec`, dimensions stables, aucun chiffre fictif ; retrait des messages successifs simulant une analyse seulement s'ils appartiennent à l'en-tête (le reste de la page n'est pas touché par ce lot).

#### Critères de recette de PULSE-02
- Valeurs affichées identiques avant et après (cartes d'état et compteurs inchangés) : épreuve de non-régression des valeurs.
- Chaque cible cliquable du bandeau et de l'en-tête a une destination réelle (épreuve).
- Aucune route ni URL changée ; `NEXUS-App-v1.html` reste l'entrée ; zone Employé inchangée (épreuves existantes vertes).
- Titre : mêmes classes que Brief et Tempo (épreuve de lecture du code : `nx-entete--standard`, `nx-titre`, aucune règle ajoutée dans la page pour le titre).
- Bandeau de 110 à 150 px CSS à 1280 x 800 et 1440 x 900 ; aucun débordement horizontal à 320, 375, 390, 430, 768, 1024.
- Jour et Nuit, mouvement réduit, focus visible, zones tactiles de 44 px.
- Mesure avant et après avec `?diag=perf` et `nexus-mesure-reveal.js`, mêmes conditions : refusé si plus de 600 ms ajoutées à la page complète (référentiel section 11). Les lectures de l'accueil ne sont ni ajoutées ni supprimées par ce lot.
- `test_charte_interface.js` joint ; compte rendu avec référentiel et version, composants réutilisés, composants nouveaux (aucun attendu), exceptions (aucune), états gérés.
- Retour arrière : un seul commit de présentation, revert sans migration ; aucune donnée touchée.

#### Risques
- Les tests qui lisent le code de l'accueil (`test_accueil_dirigeant_v1_20261103.js`, `test_badge_etat_vague2_20261109.js`, `test_icones_modules_v2_20261107.js`, `test_menu_bureau_survol_20261107.js`) ancrent des textes et des blocs ; ils seront mis à jour dans le même lot, sans affaiblir leurs gardes.
- `nexus-desktop.js` est chargé par une soixantaine de pages : le changement de libellé du menu se répercute partout ; il doit rester derrière le profil de gestion.
- L'accueil écrit en base dans trois cas (rappel des prix carburants, clôture automatique de services obsolètes, journal de fraîcheur) : le lot ne les déplace pas.
