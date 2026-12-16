---
name: nexus-design-experience
description: Référentiel obligatoire de conception NEXUS (v1.3). À charger avant de créer ou de modifier une page, un écran, une carte ou un composant d'interface NEXUS (HTML, CSS, rendu JS), et avant de rédiger le compte rendu d'un lot qui touche l'interface.
---

# NEXUS : conception et expérience (v1.3)

Référence complète, à relire en version courante : docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md (v1.3 ; le skill renvoie, il ne duplique pas, et en cas de divergence le référentiel fait foi, section 13). Références visuelles : NEXUS-Tempo-v2.html, puis NEXUS-Paye-v1.html.

## Avant de coder
- Lot significatif (page, espace, carte, structure A-E) : publier la fiche de conception du référentiel (section 7), en citant "NEXUS-REFERENTIEL-CONCEPTION v1.3" sur #409 (canal des fiches, section 12.9), et attendre la revue de Guardian.
- Lot mineur (libellé, couleur d'état, alignement, correction de recette) : pas de fiche ; citer la règle appliquée dans la PR.

## Concevoir
- Canevas A identité, B synthèse, C Conseiller, D navigation et actions, E détails et preuves. Garder seulement les blocs utiles : employé = action, manager = contrôles, gérant = résultats et décisions.
- Premier écran à 375 x 812 et 1280 x 800 : fonction, situation principale et action visibles sans défiler. Sous-page : identité compacte.
- Un seul niveau de chevron. Un tableau seulement s'il est l'outil de travail.

## Charte
- nexus-theme.js dans le head ; jetons --t-* pour l'environnement ; aucune couleur en dur ; Jour et Nuit.
- États métier : nexus-badge-etat.js. Gravité, activité et action restent distinctes. Aucun emoji d'état ; le sens toujours écrit.
- IBM Plex Sans et Plex Mono. Rayons : 12 px cartes, 8 px boutons et badges, sauf exceptions justifiées.
- Icônes : nexus-icones.js et assets/icones ; icône manquante = la demander sur #409.
- Conseiller : avatar officiel, nexus-vocabulaire.js, Constitution art. 12 ; aucune tendance, urgence ou causalité inventée.
- Une carte = une question ; chiffre principal avec unité en Plex Sans à chiffres tabulaires, montants par `montantHtml`, autres chiffres de même (12.1) ; Plex Mono seulement pour rangs et données techniques ; jamais de total de grandeurs différentes.
- Liste > 10 lignes : recherche, tri, filtres, 10 premières visibles.
- Aucun bouton sans destination réelle ; aucune donnée supprimée, elle descend au niveau 3.
- Lot de présentation : aucun calcul, droit ou isolation multisite modifié.

## Mouvement (référentiel section 11)
- Mouvement détaillé : référentiel section 11 et 12.5. Utiliser nexus-mouvement.css, nexus-reveal.js et les états .nsk-sec ; aucune animation écrite à la main dans une page.
- Squelette dès le premier rendu ; révélation 300 ms ; compteur de 90 % à 100 %, 450 ms au plus ; ligne cyan d'en-tête (`.ch-ligne`, `data-racine`) et lueur cyan pendant le chargement, durées en jetons `--m-*` (référentiel v1.2, décision du gérant du 14/12/2026).
- Un mouvement par indicateur : barre ou arc et chiffre dans la même boucle, même départ (90 %), même durée, même courbe ; jamais une transition CSS d’un côté et un compteur de l’autre.
- Survol 1/2/3 px, appui 0,98 ; ni rebond ni halo ; mouvement réduit respecté.
- Mesurer avec nexus-mesure-reveal.js, avant et après. Plus de 600 ms ajoutées à la page complète : refusé.

## Règles arbitrées le 15/12/2026 (une ligne chacune, détail et sources dans le référentiel, section 12)
- Montants (12.1) : `montantHtml` de `nexus-montant.js` et `.css` ; centimes plus petits, jamais d'abréviation dans une carte, absent ≠ 0,00 €, couleur selon le sens et non le signe, valeur exacte au survol.
- Cartes opérationnelles (12.2) : classe `.carte-op`, contour de 1 px, aucune bordure latérale colorée, couleurs réservées à la gravité, au statut et à l'échéance, survol de 180 ms.
- Quatre états de donnée (12.3) : Mesuré, Estimé, Simulé, Non disponible ; un motif et une explication écrite par « Non disponible », dits une fois là où ils sont lus.
- Un seul calcul, une seule voix (12.4) : aucune formule dans une page, aucun chiffre lu dans une phrase de moteur.
- Mouvement (12.5) : NEXUS Reveal (Count, Motion, Transition), jetons `--m-*`, rien d'animé sur une urgence ni sur son compteur, « Nouveau » fixe, CLS à 0 mesuré.
- En-tête (12.6) : `nexus-entete.css`, titre Manrope comme Tempo, aucune surcharge locale, rien ne recouvre le titre de 320 à 1024 px.
- Bulles d'aide (12.7) : icône (i) discrète, zone tactile de 44 px, textes de `nexus-definitions.js` (à venir au lot R5), sans seuil chiffré.
- Hypothèses par défaut (12.8) : valeur lue dans le moteur, pastille « Estimé » et icône (i) qui explique.
- Canal des fiches (12.9) : #409. Recette (12.10) : 320 à 1440 px, Jour et Nuit, charge (12 contextes, processeur ralenti six fois), CLS, mutants.
- Épreuves (12.10) : toute épreuve qui garde une règle du référentiel est accompagnée d'au moins un mutant qui la fait échouer, joint au compte rendu de livraison.
- Évolution (section 13) : toute décision du gérant entre dans le référentiel au lot suivant, avec date et source ; ne pas la dupliquer ici.

## Avant d'annoncer une tête
- Tests de non-régression des valeurs affichées et de chaque cible cliquable.
- Rapport de test_charte_interface.js joint (bloquant seulement pour les pages listées).
- Compte rendu : référentiel et version, composants réutilisés, composants nouveaux, exceptions et leur raison, états gérés.
- La recette visuelle et cognitive (captures, test de compréhension) revient à Guardian. Une CI verte ne valide pas une interface.
