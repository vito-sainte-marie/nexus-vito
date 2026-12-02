# Fiche défauts : Tempo et Missions (DEFAUTS-TEMPO-MISSIONS-20261202)

Défauts existants, constatés par le banc de fumée pendant #466 et déclarés tolérés dans `outils/banc-fumee/reference.json`. Hors périmètre de #466. Lot à part. Aucun code dans cette fiche.

Urgences arbitrées par Guardian (défauts 1 et 2 : U3 ; défaut 3 : U2 provisoire, voir ci-dessous). Les effets 3 à 7 ont été **observés sur Test par le banc** (PR brouillon #470, Manager et Gérant de Test, 02/12/2026). Les effets 1 et 2 (Tempo v1) restent lus dans le code : page hors menu, U3, aucun correctif.

| # | Page | Défaut | Effet pour l'utilisateur (lecture du code) | Urgence proposée |
|---|------|--------|------------------------------------------|------------------|
| 1 | Tempo v1 | `Cannot set properties of null (setting 'value')` | Les champs de comparaison `compDebutA/FinA/DebutB/FinB` (ligne 587 à 590) sont écrits sans que l'élément existe. Dégradé : la comparaison de périodes ne se préremplit pas. Le reste de la page est à vérifier. | U3 |
| 2 | Tempo v1 | `fuseauStation is not defined` | `fuseauStation` est déclaré en portée locale (ligne 336) et relu hors de cette portée (ligne 821) : le calcul des prochains ponts échoue. Dégradé : bloc « ponts ». | U3 |
| 3 | Tempo v2 | `SITE_ACTUEL is not defined` | **Observé** (Manager de Test) : erreur de page levée, `NexusProduitsMesure` présent, `SITE_ACTUEL` absent. La carte Boutique affiche l'état vide honnête « NON QUALIFIÉ · Donnée en cours de branchement · Tendance non déterminée » : pas de chiffre faux, mais la marge Boutique par nature n'est jamais calculée. Correctif : PR #471 (brouillon). | U2 (à Guardian : vide, pas faux, donc pas U1) |
| 4 à 7 | Missions | `NexusConseiller`, `NexusEtatsConseiller`, `NexusPeriodes`, `NexusPointageRegles` absents | **Confirmé** : sans service du jour, renvoi vers Prise-De-Poste (0 erreur console) ; avec un service du jour, les 9 globaux attendus sont présents et la page se charge sans erreur. Aucun effet utilisateur. | banc seul |

## Tempo v1 : atteignable seulement par URL

Aucun menu ne pointe vers `NEXUS-Tempo-v1.html`. Il apparaît dans `nexus-auth.js` et `nexus-forfait.js` (listes d'accès, pas de navigation), et `NEXUS-App-v1.html` ligne 2095 redirige les raccourcis enregistrés vers `NEXUS-Tempo-v2.html`. L'épreuve `test_tempo_v2_confiance_menu_20261112.js` interdit tout autre lien vers v1. Les défauts 1 et 2 passent donc en **U3** (page remplacée partout). À confirmer sur le menu réel de Production avant de classer.

## Missions : le renvoi est voulu (par la lecture du code)

`NEXUS-Missions-v1.html` (vers la ligne 2521) : sans service courant (`nexusServiceCourant`), la page renvoie vers `NEXUS-Prise-De-Poste-v1.html` avant de charger la suite. Ce renvoi est une règle de conception (la coche est rattachée à la prise de poste), pas un défaut. Le correctif porte donc sur le banc, pas sur la page : créer un service du jour pour le Manager de Test dans le jeu de Test, ou exclure la vérification des globaux après renvoi.

**Essai fait sur Test (PR #470, brouillon, exécuté en CI)** :
- (a) Manager de Test sans service du jour : page finale `NEXUS-Prise-De-Poste-v1.html`, 0 erreur console. *Limite* : la liste des requêtes de données est cumulative et inclut celles de Prise-De-Poste après le renvoi ; l'absence d'appel de données propre à Missions n'est donc pas prouvée strictement par cet essai.
- (b) Prise de poste Manager (carte `manager`) puis Missions : page chargée, 9 globaux présents sur 9 (dont les 4 absents en (a)), 0 erreur console.
- Le service créé pour l'essai a été supprimé de Test après coup.
- Run CI de l'essai (PR #470) : 46794674718, succès. La PR #470 est fermée sans fusion ; l'essai reste cité ici.
- Le constat annexe sur `.role-card` est classé dans « Hors périmètre » ci-dessous.

## Menu et Tempo v2 observés

- Menu Manager et Gérant (`NEXUS-App-v1.html`, 50 liens `.html`) : aucun lien vers `NEXUS-Tempo-v1.html`. Le DOM rendu mentionne Tempo v1 (script de remappage des raccourcis, ligne 2095), sans lien de navigation.
- Tempo v2 en Manager : voir défaut 3.

## Hors périmètre : sélecteur `.role-card` périmé (U3)

`outils/recette-navigateur-test.js` (fonction `prendreLePoste`, ligne 571) vise `.role-card`. Les cartes de rôle de la prise de poste sont `button.pdp-carte[data-role]`. Constat : sélecteur périmé, la recette navigateur ne peut pas choisir de rôle par cette voie. Classement proposé : **U3** (outil de recette, aucun effet utilisateur). Non corrigé ici : hors du périmètre de cette fiche, à traiter dans un lot séparé si Guardian l'arbitre ainsi.

## Calcul de la marge Boutique dans Tempo v2 : provisoire (U2)

Tempo v2 recalcule la marge Boutique côté page, hors du socle des résultats. C'est accepté comme correctif, car S2 ne couvre aujourd'hui qu'un article et ne peut pas encore servir la carte. Ce calcul est **provisoire** : quand S2 couvrira toute la boutique, la carte devra lire le résultat officiel (`resultats_lire_courant`) et ce calcul sera retiré. Classement : **U2**, à rattacher à la suite du Brief v4 (décision de Guardian, relecture de #471).

## Règle de sortie

Quand un défaut est corrigé, retirer son entrée de `reference.json` : le banc signale déjà les références périmées.
