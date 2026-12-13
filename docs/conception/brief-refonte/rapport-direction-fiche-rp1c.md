# RP-1c : conclusion, pistes, projection, plan d'actions du rapport de direction, fiche avant code

Statut : fiche, aucun code. Demandée par Guardian (#409, 7671267421) après le déploiement de RP-1a et RP-1d. Rien n'est lu en Production, rien n'est appliqué. Cartographie faite en lecture seule sur `origin/production`.

## 1. Règle : le rapport ne dit rien que l'écran du Brief ne dise pas
Une seule voix. Le rapport ne reprend ni `nexus-rapport-direction-moteur.js` (conclusion par comptage d'axes, pistes et causes écrites à la main, seuils en dur, projection linéaire `/30`), ni aucun texte causal propre. Chaque phrase du PDF vient d'un champ déjà produit par un moteur et affiché par le Brief ; sinon elle n'est pas écrite. `NEXUS-Rapport-v1` reste intact.

## 2. Source de chaque bloc
| Bloc du rapport | Source (déjà dans `BRIEF`, sauf mention) | Passage par |
|---|---|---|
| Conclusion | `synthese` (verdict : À corriger, À surveiller, anomalie confirmée, priorité) puis `lectureDirecteur` | `textePdf` + `sansEvolution` (déjà en place : aucune évolution chiffrée) |
| Pistes | `decisions` (3) puis `watchlist` (3) : `ceQueJeRecommande`, `pourquoiCelaCompte`, `niveauDeConfiance`, `impact_eur` avec sa nature, objectif servi | mêmes filtres |
| Plan d'actions, par horizon | `decisions` et `watchlist` classées par `quandAgir`, plus `risquesQualifies[].urgence` | aucun calcul : un classement par champ existant |
| Projection | cartes d'objectifs : `phrase.projection` et `projection.projete`, jamais une extrapolation du rapport | phrase citée telle quelle |
| Potentiel | `NexusBriefObjectifs.potentielDepuisMarge` | texte du module, avec sa réserve « hypothèse à vérifier, pas un gain » |

## 3. Les horizons : ceux du moteur, aucune échéance inventée
Les signaux ne portent qu'un horizon par décision (`quandAgir` : Aujourd'hui, Dans les 48 heures, Cette semaine, Dès que possible) et une urgence par risque (immédiate, moyenne, faible). Il n'existe ni horizon « mois » ni « trimestre » ; les objectifs n'ont que la fin d'année civile. Proposition : trois rubriques qui reprennent les mots du moteur.
1. **Aujourd'hui et sous 48 heures** : `quandAgir` Aujourd'hui ou Dans les 48 heures ; risques à urgence immédiate.
2. **Cette semaine** : `quandAgir` Cette semaine ; risques à urgence moyenne.
3. **Dès que possible** : `quandAgir` Dès que possible ; risques à urgence faible.
La projection des objectifs est une section à part, « à la fin de l'année ». Pas de découpage du plan par mois : cela supposerait une échéance que personne ne produit.

## 4. Ce qu'il faut ajouter au Brief (sans calcul)
- **Garder la vue des objectifs** : `chargerObjectifsPotentiel` ne conserve que le HTML ; la vue structurée est jetée. Elle sera gardée dans une variable de module (comme `MARGE_PLUS_BRIEF`) pour que le PDF la relise.
- **Exposer le statut des risques** : `risquesQualifies` ne passe pas `statut` (actif, à vérifier, sans mesure récente, résolu), `nonActualise` ni `joursDepuisObservation`. Sans eux, un signal « sans mesure récente » serait présenté comme actif. Le champ est copié, rien n'est calculé.
- **Droit et fuseau** : `vue.droits.lire` faux, ou fuseau indéterminé, ou échec du chargement : le bloc objectifs et projection n'est pas écrit du tout, pas même « non mesuré ».

## 5. Cas limites
- Aucune décision : la phrase de l'écran, rien d'autre. Aucune conclusion inventée.
- « Trop tôt pour dire » (moins de la moitié de l'année écoulée ou moins de 10 jours mesurés) : cité tel quel, jamais remplacé par une projection.
- Objectif sans cible, ou réalisé absent : « sans objectif », « non mesuré », comme à l'écran.
- Risque « sans mesure récente » : dit comme tel, rangé à part des risques actifs.

## 6. À ne pas reprendre (défauts relevés)
`impact.delai` « Cette semaine » écrit en dur ; `ceQuiAChange` (déjà retiré par `sansEvolution`, ce sont des évolutions) ; `ceQuiSembleLExpliquer` et `teaserPrecis` (texte générique ou coupé) ; la rotation du jour entre décisions de même rang ; le texte causal de `lectureDirecteur` quand il affirme une cause (« fragilise la fiabilité… ») : il passe tel quel s'il est affiché à l'écran, sinon rien ; la signature « Propulsé par le Conseiller NEXUS » ; `GRAVITE_RISQUE` du Brief (n'a pas `anomalie`), réutiliser `NexusBadgeEtat`.

## 7. Arbitrages demandés
- **A. Horizons.** (a) par défaut : les trois rubriques de la section 3, avec les mots du moteur. (b) un lot d'amont qui fournit une échéance par décision, puis RP-1c. Je retiens (a).
- **B. Ordre stable.** À rang égal, les décisions tournent d'un jour à l'autre : deux PDF du même jour peuvent différer. Je propose que le rapport imprime la date de génération et prenne l'ordre tel qu'affiché à l'écran à cet instant, sans changer le moteur. Si vous voulez un ordre fixe, c'est un changement du Conseiller, hors RP-1c.
- **C. Statut des risques.** Exposer `statut` et `nonActualise` dans `risquesQualifies` (copie, aucun calcul), nécessaire pour ne pas présenter un signal périmé comme actif. Je retiens oui.
- **D. Temps forts.** `prochainsPonts` est le seul signal calendaire daté dans le futur. Je propose de ne pas l'inclure : c'est un repère, pas une prévision, et il alourdirait la conclusion.
- **E. Taille.** Trois pages avant les annexes : (1) conclusion et pistes, (2) plan d'actions par horizon, (3) projection et potentiel. Sans objectif lisible, la page 3 disparaît.
- **F. Les deux retouches en attente** (« quarts » en entier dans la cellule, règle complète en annexe B) partent dans la même PR.

## 8. Épreuves écrites avant le code
1. Toute phrase des pages RP-1c se retrouve dans les champs sources du jeu de données fictif (test de provenance : aucune phrase orpheline).
2. Aucun nombre d'évolution (%, hausse, baisse) dans ces pages.
3. Aucune échéance inventée : seuls les mots `quandAgir` et les urgences des risques sont des titres de rubrique.
4. Sans droit de lecture des objectifs : aucune trace d'objectif ni de projection dans le PDF.
5. « Trop tôt pour dire » cité tel quel ; aucune valeur projetée n'est écrite dans ce cas.
6. Risque « sans mesure récente » non rangé parmi les actifs.
7. Aucune décision : aucune piste, aucun plan, la phrase de l'écran.
8. Deux générations du même jeu de données : même texte, sauf la date de génération.
9. Le Brief à l'écran est inchangé (test de non-régression sur les cartes, la liste des décisions, les risques).
Mutants : phrase du plan modifiée en dur ; horizon fabriqué ; projection recalculée ; droit ignoré ; `statut` du risque ignoré.
