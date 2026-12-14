# Fiche de conception : Cockpit, lot 1 (architecture UX)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.2, sections 3, 5, 6, 7 et 11. Skill `nexus-design-experience` chargé. Établie le 14/12/2026 par CC sur décision du gérant relayée par Guardian ([409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846) et [7704614915](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704614915)). Aucun code avant la relecture de Guardian.

Lot de présentation : aucun calcul déplacé ni recalculé, aucun droit ni isolation multisite modifié, aucune écriture à l'ouverture (l'épreuve du lot 0 bis est conservée), gestion seulement. Les valeurs affichées restent celles des moteurs.

1. **Utilisateur cible** : manager et gérant (page réservée à la gestion, garde `nexusRequireGestion` inchangée).
2. **Besoin principal** : savoir quoi faire, au bon moment, sans lire une page entière : la première action est dite en une phrase, le reste est rangé en quatre groupes dont un seul est ouvert.
3. **Trois informations à comprendre en premier** : (1) la première action à faire, (2) combien d'actions dans chaque groupe (Agir, Organiser, Développer, Suivre), (3) la date de la donnée la plus ancienne utilisée.
4. **Actions possibles** (destinations réelles, toutes déjà câblées) : ouvrir un groupe ; voir les N autres ; déplier la justification et la preuve d'une action ; suivre le lien d'une action vers son écran ; « Noter cette décision » ; « Marquer comme fait » (rappel) ; « Ajouter un rappel » ; clore des services restés ouverts ; menu. Aucune action ajoutée, aucune retirée.
5. **Canevas** : page de décision du manager, blocs A identité (en-tête de #572 : titre « Cockpit », signature « Savoir quoi faire, au bon moment », identité, Menu), B synthèse (une phrase), C Conseiller (les actions, dans les quatre groupes), D navigation et actions (les quatre tuiles, le menu), E détails et preuves (justification et preuve dépliables, signaux, évolution observée). Blocs écartés : aucun ; le « Top ventes » et les pensées sont déjà sortis ou rangés au niveau 3.
6. **Composants réutilisés** : `nexus-theme.js` et jetons `--t-*` (comme Brief, Tempo, Pulse, Produits) ; `nexus-entete.css` et `NexusBanniereStation` (#572, déjà là) ; `nexus-mouvement.css`, `nexus-skeleton.css` et `.js`, `nexus-reveal.js`, ligne cyan `.ch-ligne` et `data-racine` (CH-1, référentiel section 11) ; `nexus-badge-etat.js` ; `nexus-icones.js` ; les tuiles de groupe suivent le patron des axes de Pulse (grille 2 par 2 sur mobile, 4 en ligne sur bureau, requêtes de conteneur comme les favoris de #568). Composants nouveaux : la tuile de groupe avec son compte, et l'accordéon « un seul groupe ouvert » (un petit composant de page, sans moteur).
7. **Réservé aux détails** : justification (« pourquoi »), limites, preuve et impact attendu de chaque action (déjà dépliés par `.plan-card`), signaux de risque C et D, évolution observée depuis les décisions, succès, état du stock en une ligne.
8. **Premier écran à 375 × 812 et 1280 × 800** : en-tête compact (titre, signature, identité, Menu), la synthèse d'une phrase, les quatre tuiles avec leur compte (2 par 2 sur mobile, 4 en ligne sur bureau), puis les urgences qualifiées s'il y en a, puis le groupe ouvert avec ses cinq premières actions. Rien à faire défiler pour savoir par où commencer.
9. **États** (par section, `nexus-skeleton.js`) : chargement (squelettes à la forme finale dès le HTML, ligne cyan, plus de logo tournant ni de phrase de préparation) ; prêt ; partiel (une source en échec : sa tuile dit « Caisse non lue », « Stock non lu », etc., jamais « Rien ne nécessite votre attention », option `signalerErreur` du lot 0 bis) ; aucune donnée (tuile à 0, groupe vide dit « Rien à faire ici ») ; donnée non fiable (libellé de la source, jamais un faux zéro).
10. **Exceptions à la charte et leur raison** : une seule prévue, **les urgences qualifiées ne sont pas animées et restent hors de l'accordéon** (référentiel règle 2 : une alerte critique apparaît sans mouvement). Aucune couleur en dur ne subsiste : toutes celles de la page passent aux jetons `--t-*`.
11. **Maquette** : le schéma ci-dessous suffit ; pas de prototype séparé pour ce lot.

```
[ En-tête compact : Cockpit · Savoir quoi faire, au bon moment · Bonjour X · Menu ]
[ Synthèse : « Commencez par <première action>. Agir 3 · Organiser 4 · Développer 5 · Suivre 2. Donnée la plus ancienne : 12/12. » ]
[ URGENCES QUALIFIÉES (palier 1), toujours visibles, sans animation ]
[ Agir 3 ] [ Organiser 4 ] [ Développer 5 ] [ Suivre 2 ]     <- 4 en ligne (bureau) / 2 x 2 (mobile)
[ Groupe ouvert : 5 actions d'une ligne (intitulé · échéance · source), « Voir les N autres », détail dépliable ]
[ Ajouter un rappel (formulaire fermé) ]
```

## Répartition des composants actuels (décision du gérant) et ce que je propose pour le reste

| Groupe | Composants actuels | Source dans la page |
|---|---|---|
| **Agir** | écarts de caisse, ruptures du Stock Engine, signaux de risque niveaux A et B | candidats `caisse` et `stock` de `PLANS_ACTION` ; `RISQUES_QUALIFIES_SITE` niveaux A et B |
| **Organiser** | services restés ouverts, comptages de rayon, rappels, lien assignations | `#servicesOuvertsSection` ; candidats `rappel` ; lien « Assignations » |
| **Développer** | cartes Produits R2, R3 et R4, Regard du Conseiller résumé | candidats `produits` de `PLANS_ACTION` ; `#carteConseiller` |
| **Suivre** | signaux C et D, évolution observée depuis les décisions, succès, état du stock en une ligne | `RISQUES_QUALIFIES_SITE` niveaux C et D ; `#bouclageSection`, `#succesSection` ; ligne de stock |

**Hors table du gérant, à valider par Guardian** (je propose, je ne tranche pas) :
- le pire produit en baisse (`#risqueSection`) et la vue d'ensemble des produits en baisse (`#baisseSection`) : **Développer**, à côté des cartes Produits ;
- le « Top ventes » (`#topVentesSection`) : **Développer** (lecture secondaire, sous les actions) ;
- la ligne d'état « N priorités identifiées » (`#briefMini`) : **remplacée** par la synthèse d'une phrase, qui garde la même règle de comptage (R4 non urgente).

## Questions ouvertes pour la relecture
1. **Palier 1 / urgences qualifiées** : je prends « urgent » tel que le porte `NexusEtatsConseiller.urgent(etat)` et les signaux de niveau A ; confirmez que c'est le périmètre voulu (sinon donnez la définition).
2. **Groupe par défaut** : Agir ouvert s'il n'est pas vide ; sinon le premier groupe non vide dans l'ordre Agir, Organiser, Développer, Suivre.
3. **Date de la donnée la plus ancienne** : lue sur les sources déjà chargées (période de ventes, relevé de caisse, relevé de stock, derniers signaux) ; une source sans date est nommée « date inconnue », jamais ignorée.
4. **Rappel** : le formulaire reste fermé ; « Ajouter un rappel » l'ouvre. La destination d'écriture (`rappels`) est inchangée.

## Découpage proposé (une PR par incrément, un seul lot actif)
1. **1a, charte** : `nexus-theme.js`, jetons `--t-*`, couleurs en dur retirées, Jour et Nuit (la photo de jour de l'en-tête s'active). Le sélecteur Jour / Nuit du menu arrive par la PR séparée demandée en 7704698553.
2. **1b, groupes** : synthèse d'une phrase, quatre tuiles, accordéon, urgences, cinq actions puis « Voir les N autres », formulaire de rappel fermé.
3. **1c, Reveal** : squelettes à la forme finale dès le HTML, ligne cyan, retrait du logo tournant et de la phrase de préparation ; décalage 0 mesuré avec `nexus-mesure-reveal.js`, avant et après (mesures à faire par Guardian en Production : je ne peux pas ouvrir d'aperçu).

## Épreuves prévues
Chaque composant actuel dans son groupe, sans perte ni doublon (liste exhaustive des identifiants de la page) ; un seul groupe ouvert ; les urgences restent visibles quel que soit le groupe ouvert ; jetons seulement (rapport `test_charte_interface.js`) ; réserve de hauteur dès le HTML ; « aucune écriture à l'ouverture » conservée ; valeurs affichées identiques avant et après (non-régression) ; mutants sur le rangement par groupe et sur l'accordéon.

## Ce que je ne peux pas faire
Aucun aperçu navigateur (refusé dans ce fil) : le rendu 375 et 1280 px, Jour et Nuit, et le décalage 0 sont à la recette de Guardian. Je le dirai dans chaque PR.
