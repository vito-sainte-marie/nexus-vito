<!-- Cahier des charges du gérant (13/12/2026), recopié tel quel depuis le commentaire 7677257684 de #409, relayé par Guardian. Ne pas modifier : la fiche fiche-pulse-06.md y répond point par point. -->

# NEXUS Pulse : Correction ergonomique de la version mobile

La première version de Pulse présente des améliorations fonctionnelles, mais la densité de l'information et la hiérarchie visuelle restent insuffisantes.

La refonte doit désormais privilégier la visibilité des informations opérationnelles dès le premier écran.

## 1. En-tête

- Supprimer le doublon « Bonjour Fred ».
- Conserver uniquement la salutation sous le titre Pulse.
- Réduire la hauteur de l'en-tête global.
- Conserver les logos NEXUS et ViTO dans des proportions discrètes.
- Supprimer les espaces verticaux inutiles autour des logos.
- Intégrer le statut de connexion au profil utilisateur.
- Déplacer la déconnexion dans le profil.
- Déplacer la recherche dans l'en-tête sous forme de loupe.
- Masquer l'indication Commande + K sur les interfaces tactiles.
- Supprimer le doublon du menu hamburger si la navigation inférieure couvre les mêmes fonctionnalités.

## 2. Bandeau Pulse

Conserver strictement la typographie actuelle de Pulse, identique à Brief et Tempo.

Recomposer le bandeau :

- Intégrer la photographie de la station en arrière-plan ou sur une partie du bandeau.
- Ne plus afficher la photographie dans un grand cadre indépendant.
- Supprimer le cadre Station, puisque la station est déjà identifiée dans l'en-tête.
- Supprimer le cadre Aujourd'hui.
- Afficher la date directement sous la salutation.
- Remplacer le cadre Fraîcheur par une ligne d'information compacte.
- Déplacer les informations techniques dans le profil.

Viser une hauteur de bandeau de 140 à 180 pixels CSS sur mobile, à ajuster selon la lisibilité et la largeur disponible.

Ne pas réduire artificiellement la taille des caractères pour atteindre cette cible.

## 3. État de la station

Reconcevoir les six indicateurs métier.

Actuellement, les noms des domaines et leurs états sont tronqués.

Afficher chaque domaine sur plusieurs lignes :

- Icône officielle NEXUS.
- Nom complet du domaine.
- État métier explicite.

Utiliser trois colonnes lorsque la largeur le permet et deux colonnes lorsque cela est nécessaire.

Aucune troncature des informations métier essentielles.

Ne modifier aucun calcul ni aucune qualification produite par les moteurs existants.

## 4. Mes priorités

Séparer visuellement l'état général de la station et la liste des priorités.

Présenter les priorités sous forme de lignes compactes comprenant :

- Une indication colorée du niveau de priorité.
- Une icône NEXUS.
- Le nom du domaine.
- L'action ou l'information métier.
- Un chevron lorsque la ligne dispose d'une destination valide.

Réduire l'utilisation des badges encadrés et de la police monospace.

Vérifier en lecture seule la légitimité des volumes affichés, notamment les 325 alertes critiques d'inventaire et les 132 missions non réalisées.

Documenter leur périmètre, leur ancienneté, leur source et leur éventuelle duplication.

Ne pas corriger les moteurs dans ce lot UX.

## 5. Service opérationnel

Réduire la hauteur du bouton de service opérationnel.

Le conserver immédiatement accessible, avec un libellé adapté à l'état réel du service.

Ne modifier aucune règle de prise de poste.

Déplacer Ma progression dans le profil personnel.

## 6. Favoris

Supprimer les grandes cartes individuelles.

Afficher les favoris configurés dans les Paramètres sous forme de grille compacte, inspirée de la présentation des applications mobiles :

- Icône officielle NEXUS.
- Libellé lisible.
- Trois ou quatre colonnes selon la largeur disponible.
- Zones tactiles suffisantes.

En l'absence de favoris, afficher un bandeau compact sur toute la largeur avec un accès direct aux Paramètres.

Ne coder aucun favori en dur.

Conserver le mécanisme de configuration et de persistance existant.

## 7. Suppression des redondances

Supprimer le bandeau « Vous ne savez pas où commencer ? » après vérification de sa destination et de l'existence d'un accès équivalent.

Repositionner Explorer NEXUS dans le menu si son contenu est déjà accessible par cette navigation.

Déplacer les informations de build et de génération dans les informations techniques.

Conserver les alertes d'import lorsqu'elles nécessitent une intervention, dans l'emplacement fonctionnel approprié.

## 8. Navigation mobile

La capture réalisée sur Mac en vue mobile montre une barre de navigation inférieure occupant toute la largeur du navigateur, alors que le contenu mobile est centré dans un conteneur beaucoup plus étroit.

Corriger cette incohérence.

En mode mobile forcé sur ordinateur, la navigation inférieure doit être alignée sur la largeur du conteneur mobile.

Sur un véritable smartphone, elle doit occuper la largeur disponible et respecter les zones de sécurité iOS.

Conserver les destinations actuelles de la navigation, sauf arbitrage distinct.

## 9. Recette

Fournir des captures avant/après :

- iPhone, largeur CSS 375 et 390 pixels.
- Grand smartphone, largeur CSS 430 pixels.
- Vue mobile forcée sur Mac.
- Version bureau.
- Mode clair et sombre.

Vérifier l'absence de régression sur la version bureau et les autres modules utilisant des composants partagés.

Mesurer la hauteur occupée avant l'apparition de l'état de la station et des premières priorités.

L'objectif est de réduire sensiblement cette hauteur, sans sacrifier la lisibilité.

Respecter les procédures Test, Guardian, Handoff et validation avant Production.

Ce lot est exclusivement ergonomique. Aucune modification des moteurs métier, des habilitations ou des données sans arbitrage préalable.
