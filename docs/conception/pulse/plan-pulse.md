# Arbitrage du 13/12/2026 : NEXUS Pulse

Arbitrage du gérant, transmis par Guardian (#409, commentaire 7671859090). Cette section est ajoutée en tête ; le reste du plan, recopié tel quel plus bas, n'est pas réécrit.

**Nom.** La nouvelle page d'accueil Manager et Gérant s'appelle **Pulse**. Le chantier NEXUS HOME V2 devient **NEXUS PULSE**. Le dossier est `docs/conception/pulse/` ; la branche reste `claude/home-v2-audit` (le nouveau nom est indiqué dans la PR). HOME-00 et HOME-01 deviennent PULSE-00 et PULSE-01.

**Identité graphique.**
- Le titre « Pulse » reprend exactement la typographie des titres Brief et Tempo : mêmes classes CSS, composants et jetons (police, graisse, taille, espacement des lettres, couleurs), mêmes proportions, même hiérarchie.
- Aucun logo spécifique, aucun pictogramme cardiaque, aucun effet graphique supplémentaire.
- L'audit cite les classes et jetons exacts des titres Brief et Tempo ; les maquettes les réutilisent sans en créer de nouveaux.

**Navigation.**
- « Accueil » devient « Pulse » partout : barre mobile (Pulse, Cockpit, Tempo, Équipe, Menu), menu latéral bureau, en mobile et en bureau, en Jour et en Nuit.
- L'icône maison est conservée pour le point d'entrée principal.
- Les routes techniques existantes sont conservées : aucun fichier renommé, aucune URL changée. Seuls les libellés visibles changent.
- L'audit liste chaque endroit où le libellé « Accueil » apparaît (pages, menu, barre, aide, Conseiller, vocabulaire), avec la décision prise pour chacun.

**Architecture.**
- Pulse reste la page d'entrée de NEXUS. Ce n'est pas un nouveau moteur métier.
- Les favoris ne se configurent que dans les Paramètres NEXUS, sans aucune liste inscrite en dur.

---

# NEXUS HOME V2 : Refonte de l'accueil Manager et Gérant

## 1. Objet du chantier

Reconcevoir la page d'accueil de NEXUS après authentification, pour les profils Manager et Gérant, dans ses versions mobile et bureau.

L'accueil actuel présente plusieurs défauts :

- Exploitation insuffisante de la surface disponible sur ordinateur.
- Défilement trop important sur mobile.
- En-tête disproportionné.
- Photographie de la station occupant trop d'espace.
- Informations opérationnelles reléguées au second plan.
- Redondance entre les raccourcis, le menu et les cartes d'orientation.
- Manque d'homogénéité des icônes et de la typographie.
- Menu latéral devenu trop long à mesure que NEXUS s'enrichit.
- Recherche fonctionnelle insuffisamment accessible.
- Hiérarchisation insuffisante des informations nécessitant une intervention.

L'objectif est de transformer l'accueil en un véritable espace de travail quotidien, avec une identité premium, une lecture immédiate de la situation de la station et un accès rapide aux fonctionnalités.

L'utilisateur doit comprendre en quelques secondes :

- L'état de sa station.
- Les sujets nécessitant son attention.
- Les opérations restant à effectuer.
- Les outils auxquels il peut accéder.
- Les actions qu'il peut entreprendre immédiatement.

## 2. Gouvernance et audit préalable

Avant toute modification, réaliser un audit en lecture seule de l'existant.

Identifier :

- Les composants actuels de la page d'accueil.
- Les feuilles de style et composants partagés.
- Les routes et mécanismes de navigation.
- Les différences entre les profils Manager et Gérant.
- Les mécanismes de gestion des préférences utilisateur.
- Les paramètres existants.
- Les sources des indicateurs de l'accueil.
- Les moteurs alimentant les recommandations.
- Les dépendances avec Cockpit, Brief, Radar du Manager, Journal, Assignations et Rappels.
- Le fonctionnement actuel de la recherche.
- Le mécanisme de bascule entre les vues mobile et bureau.
- Les mécanismes de prise de poste et de service opérationnel.
- Les possibilités existantes de reprise d'une opération interrompue.
- Les composants graphiques et icônes NEXUS réutilisables.

Respecter le registre canonique, le Handoff, les procédures de développement et les contrôles Guardian en vigueur.

Ne pas créer de nouveau moteur métier pour alimenter l'accueil.

Principe impératif : **un seul calcul, une seule voix.**

L'accueil doit consommer les résultats des moteurs légitimes existants, sans recalcul parallèle ni duplication des règles métier.

## 3. Architecture commune mobile et bureau

Développer une architecture de présentation commune reposant sur les mêmes données, habilitations, états métier et préférences utilisateur.

Les versions mobile et bureau doivent disposer de compositions ergonomiques adaptées à leurs usages respectifs.

Ne pas simplement réduire ou agrandir une interface unique.

Ne pas créer deux implémentations métier indépendantes.

La différence entre mobile et bureau doit principalement concerner :

- La disposition des composants.
- La densité d'information.
- La navigation.
- Les interactions.
- La hiérarchie visuelle.
- Les modalités d'accès aux fonctionnalités.

Toute évolution d'un état métier doit être répercutée de manière cohérente sur les deux supports.

## 4. Distinction fonctionnelle des espaces NEXUS

Respecter les responsabilités suivantes :

| Espace | Responsabilité |
|---|---|
| Accueil | Comprendre la situation et accéder aux actions quotidiennes |
| Cockpit | Identifier les leviers d'amélioration et orienter les décisions |
| Brief NEXUS | Présenter les résultats périodiques de l'entreprise |
| Radar du Manager | Suivre les signaux relevant de son périmètre fonctionnel existant |
| Journal | Consulter l'historique selon les règles existantes |
| Tempo | Travailler sur les objectifs et projections |
| Modules opérationnels | Exécuter les contrôles et opérations métier |

Ne pas transformer l'accueil en un deuxième Cockpit ou en un deuxième Brief.

Ne pas modifier les responsabilités des modules sans arbitrage préalable.

## 5. Version bureau

### 5.1 En-tête permanent

Créer un en-tête compact comprenant :

- L'identification de la station active.
- Un sélecteur de station pour les utilisateurs disposant des habilitations nécessaires.
- Une recherche universelle NEXUS.
- Un accès aux notifications, si le mécanisme existe ou après validation de son évolution.
- Un accès au profil utilisateur.

Supprimer les espaces verticaux inutiles.

Déplacer la déconnexion dans le menu du profil.

Déplacer les informations techniques de connexion, de recalcul et de génération vers un emplacement secondaire approprié.

Ne pas confondre l'heure de recalcul des décisions avec la fraîcheur réelle des données sources.

Éviter la duplication du logo NEXUS entre le menu latéral et l'en-tête.

### 5.2 Bandeau d'accueil

Créer un bandeau horizontal compact contenant :

- La salutation personnalisée.
- La date du jour.
- La station concernée.
- Un indicateur fiable de disponibilité ou de fraîcheur des données.
- Le bouton de service opérationnel.
- La photographie de la station intégrée sur la partie droite.

La photographie doit contribuer à l'identité visuelle sans monopoliser la surface disponible.

Hauteur cible du bandeau sur ordinateur : environ 110 à 150 pixels CSS, à ajuster selon la résolution.

Supprimer le texte promotionnel permanent :

« Le Centre d'Intelligence NEXUS analyse votre commerce et hiérarchise vos priorités… »

Cette formulation n'apporte plus d'information utile à un utilisateur régulier.

### 5.3 État de la station

Présenter six domaines :

- Carburants.
- Commerce.
- Marge.
- FDJ.
- Opérations.
- Équipe.

Utiliser des cartes compactes, homogènes et cliquables.

Chaque carte doit présenter :

- Une icône NEXUS.
- Le nom du domaine.
- Un état métier explicite.
- Un indicateur quantitatif uniquement lorsqu'il est disponible et pertinent.
- Un accès direct au détail correspondant.

Les cartes doivent s'adapter à la longueur des libellés sans provoquer de désalignement des valeurs principales.

Les valeurs numériques doivent être alignées sur une même ligne de référence.

Ne pas inventer d'indicateurs pour remplir les cartes.

### 5.4 Mes priorités

Créer un panneau présentant les actions nécessitant l'attention de l'utilisateur.

Exemples illustratifs :

- Contrôles Verify restant à effectuer.
- Écarts FDJ à examiner.
- Tournées Dates courtes à certifier.
- Contrôles inventaire en attente.
- Missions non réalisées.
- Décisions nécessitant une validation.
- Imports nécessitant une intervention.

Ces exemples ne constituent pas une liste de règles métier à coder.

Identifier les sources légitimes de chaque action avant intégration.

Chaque ligne doit présenter :

- Le domaine concerné.
- L'action attendue.
- Son niveau de priorité existant.
- Une échéance lorsqu'elle existe.
- Un accès direct à l'opération concernée.

Afficher un nombre limité de priorités sur l'accueil et proposer un accès à la liste complète.

Respecter les règles de délégation Manager/Gérant, les habilitations et les périmètres de station.

Ne pas permettre de clôturer artificiellement une anomalie depuis l'accueil si le module métier ne prévoit pas cette action.

### 5.5 Pilotage

Créer un espace compact donnant accès aux outils de pilotage autorisés :

- Cockpit.
- Brief NEXUS.
- Rapport NEXUS.
- Tempo.
- Autres outils pertinents selon les habilitations et l'architecture existante.

Ne pas reproduire leurs tableaux de bord dans l'accueil.

L'objectif est de faciliter l'accès, pas de dupliquer leur contenu.

### 5.6 Mes outils

Créer une grille compacte de favoris personnels.

Utiliser exclusivement les préférences configurées par l'utilisateur dans les Paramètres NEXUS.

Afficher les icônes officielles des modules.

Les raccourcis doivent être immédiatement identifiables, avec des libellés courts et un état opérationnel lorsque celui-ci est disponible.

Ne pas afficher de longues descriptions permanentes sous chaque raccourci.

### 5.7 Composition générale du bureau

Organisation cible :

- En-tête permanent.
- Bandeau d'accueil compact.
- État de la station.
- Panneau des priorités à gauche.
- Espace de pilotage à droite.
- Grille des outils favoris.
- Éventuellement, reprise des opérations en cours.

Sur les ordinateurs de type MacBook Air, privilégier la visibilité des informations essentielles sans défilement excessif.

Ne pas imposer une hauteur fixe globale qui provoquerait des débordements ou une réduction excessive des polices.

## 6. Version mobile

La version mobile doit être pensée pour une utilisation sur le terrain, principalement à une main.

### 6.1 En-tête mobile

Créer un en-tête compact comprenant :

- Logo NEXUS.
- Identification de la station active.
- Accès à la recherche.
- Accès aux notifications si disponible.
- Accès au profil utilisateur.

Le sélecteur de station ne doit être proposé qu'aux utilisateurs habilités.

La photographie de la station peut être intégrée dans un bandeau discret, sans repousser les informations prioritaires sous la ligne de flottaison.

### 6.2 Accueil personnalisé

Afficher une salutation courte et la date.

Supprimer les informations techniques permanentes.

Conserver un indicateur discret de disponibilité ou de fraîcheur des données, avec accès au détail si nécessaire.

### 6.3 État de la station

Présenter une synthèse compacte de la situation.

Organiser les six domaines dans une grille adaptée à la largeur disponible, idéalement trois colonnes sur deux lignes lorsque les libellés restent lisibles.

Chaque domaine doit être accessible au toucher.

Ne pas utiliser uniquement la couleur pour transmettre un état métier.

Prévoir des libellés explicites ou des symboles accessibles.

### 6.4 Priorités opérationnelles

Placer les actions prioritaires immédiatement après la synthèse de la station.

Afficher une liste verticale compacte, avec :

- Icône.
- Action attendue.
- Information quantitative si disponible.
- Niveau de priorité.
- Chevron de navigation.

Chaque action doit ouvrir directement le module ou l'opération concernée.

Éviter les écrans intermédiaires inutiles.

### 6.5 Service opérationnel

Remplacer la grande carte actuelle par un bouton compact, identifiable et accessible au pouce.

Le libellé doit être adapté à l'état réel du service lorsque les mécanismes existants le permettent :

- Commencer mon service.
- Reprendre mon service.
- Accéder à mon service en cours.

Ne pas modifier les règles de prise de poste, de polyvalence ou de changement de rôle.

### 6.6 Favoris mobiles

Présenter les favoris sous forme de grille d'icônes, avec trois ou quatre colonnes selon la largeur disponible.

Les favoris doivent provenir des Paramètres NEXUS.

Ne pas coder une liste spécifique de favoris pour le mobile.

Utiliser la même configuration utilisateur que sur bureau, avec une adaptation de la disposition.

Les icônes et les libellés doivent rester lisibles sans zoom.

### 6.7 Navigation inférieure permanente

Proposer une barre de navigation inférieure comprenant cinq entrées maximum.

Composition proposée :

- Accueil.
- Cockpit.
- Tempo (décision du gérant du 13/12/2026, à la place de « Contrôles »).
- Équipe.
- Menu.

Vérifier la pertinence et les destinations réelles de ces entrées lors de l'audit préalable.

Ne pas créer de pages intermédiaires redondantes uniquement pour alimenter la barre de navigation.

Adapter les entrées aux habilitations.

Le menu doit permettre d'accéder à l'ensemble des fonctionnalités autorisées.

La barre doit respecter :

- Les zones de sécurité iOS.
- Les barres de navigation Safari et Chrome.
- Les orientations portrait et paysage.
- Le clavier virtuel.
- Les zones tactiles minimales.
- L'absence de recouvrement du contenu.

## 7. Gestion des favoris dans les Paramètres NEXUS

Cette section constitue une exigence fonctionnelle impérative.

Créer ou enrichir une rubrique :

**Paramètres → Personnalisation → Mes favoris**

La configuration des favoris doit être centralisée dans les Paramètres.

Ne pas inscrire de favoris en dur dans le code de l'accueil, du menu latéral ou de la version mobile.

### 7.1 Fonctionnalités

Permettre à chaque utilisateur de :

- Consulter les modules auxquels il est habilité.
- Rechercher un module.
- Ajouter un module à ses favoris.
- Retirer un module de ses favoris.
- Modifier l'ordre d'affichage.
- Enregistrer ses préférences.
- Réinitialiser sa configuration personnelle.

Prévoir un réordonnancement par glisser-déposer sur ordinateur et une alternative accessible par boutons de déplacement sur mobile et au clavier.

### 7.2 Persistance

Les favoris doivent être :

- Propres à chaque utilisateur.
- Persistants après déconnexion.
- Retrouvés sur les différents appareils.
- Cohérents entre mobile et bureau.
- Indépendants des préférences des autres utilisateurs.

Réutiliser le mécanisme existant de persistance des préférences s'il est adapté.

Si aucun mécanisme ne convient, soumettre une proposition technique avant toute création de table, migration ou modification de Supabase.

Ne pas utiliser exclusivement le localStorage pour une préférence devant être retrouvée sur plusieurs appareils.

### 7.3 Catalogue des modules

Les modules proposés dans les Paramètres doivent provenir du référentiel de navigation existant ou d'un registre canonique partagé.

Ne pas maintenir une seconde liste manuelle des modules uniquement pour les favoris.

Utiliser des identifiants stables de modules plutôt que leurs libellés comme identifiants techniques.

Une modification du nom d'un module ne doit pas invalider un favori.

### 7.4 Habilitations

Un utilisateur ne peut sélectionner ou consulter que les modules auxquels il est autorisé à accéder.

En cas de modification des habilitations :

- Masquer les favoris devenus inaccessibles.
- Ne jamais contourner les contrôles d'accès.
- Préserver les préférences existantes lorsque cela reste pertinent.
- Ne pas afficher d'informations provenant d'une station non autorisée.

### 7.5 Utilisateur sans favoris

Ne pas injecter automatiquement une liste de favoris arbitraires.

Afficher un état vide élégant :

« Personnalisez votre espace de travail. »

Avec un bouton :

« Configurer mes favoris »

Ce bouton ouvre directement la rubrique correspondante des Paramètres.

Les actions de personnalisation visibles sur l'accueil ou dans le menu doivent rediriger vers cette rubrique, et non ouvrir un deuxième mécanisme de configuration.

### 7.6 Synchronisation

La même configuration doit alimenter :

- Les favoris de l'accueil bureau.
- Les favoris de l'accueil mobile.
- Les favoris du menu latéral.

Une modification enregistrée dans les Paramètres doit être répercutée sur ces trois emplacements.

Éviter toute duplication de stockage ou de logique de gestion.

## 8. Refonte du menu latéral bureau

Conserver les catégories existantes :

- Piloter.
- Performer.
- Exécuter.
- Équipe.
- Comptes clients.
- Aide.
- Administrer.

Transformer le menu en accordéon.

Chaque catégorie doit pouvoir être ouverte ou fermée indépendamment.

Prévoir :

- Une entrée Accueil permanente.
- Une section Mes favoris alimentée par les Paramètres.
- L'ouverture automatique de la catégorie contenant le module actif.
- La mémorisation des préférences d'affichage.
- Un mode réduit aux icônes.
- Des infobulles en mode réduit.
- Un accès permanent au profil et aux Paramètres.
- Un défilement indépendant du menu et du contenu principal.

Le menu ne doit pas imposer le défilement de toute la page pour accéder aux dernières catégories.

Supprimer les doublons entre le bouton hamburger et les commandes de réduction du menu lorsque leur coexistence n'est pas nécessaire.

Conserver la possibilité de basculer manuellement entre les vues mobile et bureau, en la repositionnant dans les préférences d'affichage si cela ne dégrade pas les usages existants.

## 9. Recherche universelle NEXUS

Auditer et réutiliser la recherche existante située actuellement en bas de l'accueil.

La rendre accessible depuis l'en-tête permanent sur ordinateur et depuis une icône de recherche sur mobile.

Prévoir les raccourcis clavier :

- Commande + K sur macOS.
- Ctrl + K sur Windows.

La recherche doit permettre de retrouver un module par son nom, sa fonction ou des mots-clés métier.

Exemples :

- Caisse → Verify.
- Marge → Produits.
- DLC → Dates courtes.
- Litrage → Carburants Performance.
- Stock → modules inventaire concernés.
- Retard → fonctionnalités habilitées correspondantes.

Les résultats doivent respecter les habilitations.

Prévoir une navigation au clavier et une fermeture par Échap.

Ne pas ajouter d'intelligence artificielle générative si une recherche déterministe suffit.

La recherche de produits par EAN, d'employés, de clients ou de décisions constitue une extension fonctionnelle distincte à étudier après validation.

## 10. Cohérence des états métier

Auditer l'incohérence apparente observée sur l'accueil actuel :

« Votre activité reste stable, sans point de vigilance identifié aujourd'hui. »

Cette phrase peut coexister avec un indicateur de vigilance ou la mention :

« 3 sujets méritent votre attention. »

Identifier précisément la nature de ces sujets.

Distinguer :

- Les risques avérés.
- Les points de vigilance.
- Les opportunités commerciales.
- Les actions opérationnelles.
- Les données indisponibles.
- Les données obsolètes.

Ne pas assimiler automatiquement une action en attente à un risque.

Ne pas assimiler une absence de données à un état normal.

La synthèse affichée doit être compatible avec les états détaillés et les conclusions des moteurs existants.

Si une incohérence provient d'un moteur métier, la documenter et soumettre une correction séparée.

## 11. Accueil contextuel et reprise du travail

Étudier la possibilité de contextualiser les priorités selon :

- La station active.
- Ses horaires réels.
- Le quart en cours.
- Les opérations terminées.
- Les opérations en attente.
- Les habilitations de l'utilisateur.

Ne pas utiliser d'horaires universels inscrits en dur.

Les priorités critiques doivent rester visibles indépendamment du moment de la journée.

Étudier également une section « Reprendre mon activité » permettant de retrouver :

- Une opération réellement enregistrée comme inachevée.
- Un brouillon existant.
- Un module récemment consulté.

Distinguer une simple consultation récente d'une opération non terminée.

Ces évolutions doivent faire l'objet d'une validation fonctionnelle préalable si elles nécessitent de nouveaux mécanismes de persistance ou de gestion métier.

## 12. Direction artistique et design system

Conserver l'identité graphique NEXUS existante.

L'objectif est une interface professionnelle, sobre, précise et premium.

### Iconographie

- Réutiliser les icônes officielles NEXUS.
- Supprimer les emojis natifs utilisés comme icônes fonctionnelles.
- Harmoniser les dimensions et alignements.
- Ne pas créer une nouvelle famille graphique concurrente.

### Typographie

- Utiliser la famille typographique principale de NEXUS.
- Réduire l'usage de la police monospace aux informations techniques qui la justifient.
- Améliorer le contraste des textes secondaires.
- Éviter les majuscules excessives.
- Privilégier les libellés courts.

### Cartes

- Bordures fines.
- Rayons de courbure homogènes.
- Espacements cohérents.
- Hiérarchie visuelle claire.
- Alignement des valeurs numériques.
- Adaptation à la longueur des libellés.
- Absence de cadres inutilement surdimensionnés.
- Utilisation maîtrisée des ombres, halos et dégradés.

### Couleurs

Respecter la charte existante et harmoniser la sémantique des couleurs :

- Turquoise : interaction et navigation.
- Vert : état favorable confirmé.
- Orange : vigilance.
- Rouge : état critique.
- Gris neutre : état indéterminé ou information secondaire, avec libellé explicite.

Ne pas modifier la signification métier des niveaux existants sans validation.

### Interactions bureau

Appliquer aux éléments interactifs :

- Une légère élévation au survol, de 1 à 2 pixels.
- Une bordure discrètement éclaircie.
- Une transition fluide de 150 à 220 ms.
- Un état de focus clavier visible.
- Un retour visuel au clic.

Les animations ne doivent pas provoquer de déplacement des éléments voisins.

### Interactions mobiles

- Retour visuel discret au toucher.
- Zones tactiles d'au moins 44 × 44 pixels CSS pour les actions principales.
- Absence d'interactions dépendantes du survol.
- Défilement naturel.
- Conservation de la position de navigation lorsque cela est pertinent.

### Chargement

Supprimer les animations de chargement envahissantes et les messages successifs simulant une analyse.

Privilégier :

- Des skeletons discrets.
- Des dimensions de cartes stables.
- Un affichage progressif des sections.
- Des transitions numériques courtes lorsque les données réelles sont disponibles.
- Un traitement explicite des erreurs et indisponibilités.

Ne pas afficher de chiffres fictifs pendant le chargement.

Respecter la préférence système de réduction des animations.

### Thèmes

La refonte doit être compatible avec :

- Le mode sombre.
- Le mode clair.

Ne pas concevoir le mode clair comme une simple inversion des couleurs du mode sombre.

## 13. Responsive et compatibilité

Tester au minimum les dimensions de viewport CSS suivantes :

- Mobile : 320, 375, 390 et 430 pixels.
- Tablette : 768 et 1024 pixels.
- Bureau compact : 1280 × 720.
- MacBook Air : 1440 × 900.
- Bureau standard : 1536 × 864.
- Grand écran : 1920 × 1080.

Ces dimensions constituent des cibles de test et non des points de rupture imposés.

Les breakpoints doivent être déterminés selon les besoins réels des composants.

Vérifier :

- Safari macOS.
- Safari iOS.
- Chrome macOS et Windows.
- Les orientations portrait et paysage.
- Le zoom navigateur.
- Les textes longs.
- Les états vides.
- Les données indisponibles.
- Les différents volumes de favoris.
- Les différentes habilitations.

Aucun débordement horizontal non justifié ne doit apparaître.

## 14. Performance

Mesurer les performances de l'accueil actuel avant refonte.

Relever notamment :

- Le nombre de requêtes.
- Le temps d'affichage initial.
- Le temps d'apparition des informations prioritaires.
- Le temps nécessaire avant interaction.
- Les requêtes redondantes.
- Les recalculs inutiles.
- Les déplacements de mise en page pendant le chargement.

La refonte ne doit pas augmenter inutilement la charge réseau ou les sollicitations de Supabase.

Privilégier les composants partagés, les données déjà disponibles et les mécanismes de cache existants lorsque leur usage est légitime.

Ne pas charger intégralement les moteurs de tous les modules uniquement pour afficher des raccourcis.

Présenter une comparaison avant/après sur des conditions de test équivalentes.

## 15. Sécurité et non-régression

Ne modifier aucune règle métier sans validation spécifique.

Garantir notamment :

- La séparation des rôles Manager, Gérant et Employé.
- La séparation des données entre stations.
- Le respect des habilitations.
- Le maintien des politiques RLS existantes.
- La sécurité des accès directs aux modules.
- La continuité des parcours opérationnels.
- La conservation des routes existantes.
- L'absence de duplication des moteurs.
- L'absence de régression sur la prise de poste.
- L'absence de régression sur les modules accessibles depuis l'accueil.

Les préférences utilisateur ne doivent jamais constituer un mécanisme d'autorisation.

Les favoris facilitent la navigation mais ne confèrent aucun droit supplémentaire.

Ne pas modifier l'accueil Employé dans le cadre de ce chantier, sauf dépendance technique explicitement identifiée et validée.

## 16. Découpage proposé du chantier

### HOME-00 : Audit et cartographie

Audit en lecture seule, cartographie des composants, des dépendances, des préférences et des sources légitimes.

### HOME-01 : Maquettes haute fidélité

Produire des maquettes représentatives :

- Bureau grand écran.
- MacBook Air.
- iPhone.
- Tablette.
- Mode sombre.
- Mode clair.
- Menu déployé et réduit.
- Paramètres de personnalisation des favoris.

Utiliser des données clairement identifiées comme illustratives.

### HOME-02 : Socle ergonomique

Refonte de l'en-tête, du bandeau, de la disposition des composants, de la typographie et des interactions.

### HOME-03 : Navigation et personnalisation

Menu accordéon, navigation mobile, recherche universelle et gestion centralisée des favoris dans les Paramètres.

### HOME-04 : Priorités opérationnelles

Intégration des états et actions provenant des moteurs existants.

Toute nouvelle règle métier doit faire l'objet d'un arbitrage séparé.

### HOME-05 : Extensions fonctionnelles

Accueil contextuel, notifications et reprise du travail, après validation de leur légitimité et de leur architecture.

### HOME-06 : Certification Guardian

Tests fonctionnels, responsive, sécurité, habilitations, performances et non-régression.

## 17. Critères de recette

Le chantier sera considéré comme conforme si :

- L'état de la station et les premières priorités sont visibles rapidement.
- Les versions mobile et bureau disposent d'une composition adaptée à leur usage.
- Les informations métier sont cohérentes entre les deux supports.
- Le menu est compact, réductible et organisé en accordéon.
- La recherche est immédiatement accessible.
- Les favoris sont entièrement configurables depuis les Paramètres.
- Aucun favori n'est inscrit en dur.
- Les préférences sont persistantes et synchronisées entre appareils.
- Les habilitations sont respectées.
- Les accès directs fonctionnent.
- Les icônes respectent la charte NEXUS.
- Les modes clair et sombre sont cohérents.
- Les animations restent discrètes.
- Aucun contenu n'est masqué par la navigation mobile.
- Aucun moteur métier n'est dupliqué.
- Les performances ne subissent pas de régression non justifiée.
- Guardian dispose des éléments nécessaires pour certifier la réalisation.

L'objectif ergonomique est de permettre au manager d'effectuer au moins 80 % de ses opérations courantes sans parcourir le menu général. Cette cible devra être évaluée à partir de parcours représentatifs et non déclarée acquise sans mesure.

## 18. Livrable attendu avant autorisation de développement

Dans un premier temps, ne pas commencer l'implémentation.

Fournir :

1. L'audit technique de l'accueil existant.
2. La cartographie des composants et dépendances.
3. L'identification des sources légitimes des données.
4. L'analyse des mécanismes existants de préférences utilisateur.
5. La proposition d'architecture de gestion des favoris.
6. Les éventuels besoins de migration ou de modification Supabase.
7. Les risques de régression.
8. Les maquettes haute fidélité mobile et bureau.
9. Le découpage définitif des lots.
10. Les critères de recette par lot.
11. Les arbitrages nécessitant une décision du Gérant.

Distinguer explicitement :

- Ce qui existe déjà et peut être réutilisé.
- Ce qui relève uniquement de la présentation.
- Ce qui nécessite une évolution fonctionnelle.
- Ce qui nécessite une modification des données ou de leur persistance.
- Ce qui nécessite un arbitrage métier.

Soumettre l'ensemble pour contre-audit et validation avant réalisation.

Aucune modification de Production sans GO explicite.

Toute réalisation ultérieure doit respecter le processus Test, Guardian, Handoff et validation en vigueur.

**Vision finale : faire de NEXUS Home un espace de travail personnalisé, intelligent, immédiatement exploitable, sans surcharge visuelle et sans duplication des fonctionnalités existantes.**
