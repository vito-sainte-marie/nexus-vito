# Fiche défauts : Tempo et Missions (DEFAUTS-TEMPO-MISSIONS-20261202)

Défauts existants, constatés par le banc de fumée pendant #466 et déclarés tolérés dans `outils/banc-fumee/reference.json`. Hors périmètre de #466. Lot à part. Aucun code dans cette fiche.

Les urgences U0 à U3 sont **proposées** (grille du réconciliateur appliquée de mémoire, à confirmer par Guardian). Les effets viennent de la lecture du code, **pas** d'une observation navigateur : à confirmer sur Test.

| # | Page | Défaut | Effet pour l'utilisateur (lecture du code) | Urgence proposée |
|---|------|--------|------------------------------------------|------------------|
| 1 | Tempo v1 | `Cannot set properties of null (setting 'value')` | Les champs de comparaison `compDebutA/FinA/DebutB/FinB` (ligne 587 à 590) sont écrits sans que l'élément existe. Dégradé : la comparaison de périodes ne se préremplit pas. Le reste de la page est à vérifier. | U3 |
| 2 | Tempo v1 | `fuseauStation is not defined` | `fuseauStation` est déclaré en portée locale (ligne 336) et relu hors de cette portée (ligne 821) : le calcul des prochains ponts échoue. Dégradé : bloc « ponts ». | U3 |
| 3 | Tempo v2 | `SITE_ACTUEL is not defined` | Utilisé ligne 830 pour charger les natures de produits sans être défini dans la page. Dégradé : bloc des natures. | U2 |
| 4 à 7 | Missions | `NexusConseiller`, `NexusEtatsConseiller`, `NexusPeriodes`, `NexusPointageRegles` absents | Voir la section Missions : aucun effet utilisateur, c'est le banc qui est renvoyé avant le chargement. | banc seul |

## Tempo v1 : atteignable seulement par URL

Aucun menu ne pointe vers `NEXUS-Tempo-v1.html`. Il apparaît dans `nexus-auth.js` et `nexus-forfait.js` (listes d'accès, pas de navigation), et `NEXUS-App-v1.html` ligne 2095 redirige les raccourcis enregistrés vers `NEXUS-Tempo-v2.html`. L'épreuve `test_tempo_v2_confiance_menu_20261112.js` interdit tout autre lien vers v1. Les défauts 1 et 2 passent donc en **U3** (page remplacée partout). À confirmer sur le menu réel de Production avant de classer.

## Missions : le renvoi est voulu (par la lecture du code)

`NEXUS-Missions-v1.html` (vers la ligne 2521) : sans service courant (`nexusServiceCourant`), la page renvoie vers `NEXUS-Prise-De-Poste-v1.html` avant de charger la suite. Ce renvoi est une règle de conception (la coche est rattachée à la prise de poste), pas un défaut. Le correctif porte donc sur le banc, pas sur la page : créer un service du jour pour le Manager de Test dans le jeu de Test, ou exclure la vérification des globaux après renvoi.

**Non fait :** l'essai sur Test, Manager avec puis sans service du jour, que Guardian demande pour trancher. La conclusion ci-dessus repose sur la lecture du code seule.

## Règle de sortie

Quand un défaut est corrigé, retirer son entrée de `reference.json` : le banc signale déjà les références périmées.
