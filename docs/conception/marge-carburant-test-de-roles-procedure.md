# Marge carburant : test de rôles sur Test (procédure pour Guardian)

**Pourquoi.** La marge lit la trace du lot D (`carburant_cout_revalorisations`), dont la seule politique est `lecture_manager_gerant_meme_site` (`select` à `authenticated`, rôle `manager` ou `gerant`, même site). Le dépôt fige le texte de la migration, pas son effet réel. Ce test le prouve sur la base de **Test**, avec de vrais comptes. Je (l'agent de code) n'ai ni base ni identifiant : **je n'ai pas pu l'exécuter**.

**Règles.** Base de Test seulement. Lecture seule. Session du compte, jamais une clé de service. Aucune valeur réelle dans ce dépôt public : adresses, clés et mots de passe restent dans les variables d'environnement de Guardian.

## Comptes nécessaires (à créer ou à désigner sur Test)
1. un **gérant** du site A ;
2. un **manager** du site A ;
3. un **employé** du site A (`employe-test-pro` n'a pas de compte Auth : en créer un ou le remplacer) ;
4. un compte d'un **autre site** B (gérant ou manager de B) ;
5. une session **anonyme** (aucun compte).

## Script
`docs/conception/marge-carburant-test-de-roles-lecture.js` : pour chaque rôle, compte (`select count`) les lignes lues par table, pour le site A et pour le site B, puis rend un verdict. Variables d'environnement : voir l'en-tête du script.

## Résultat attendu par rôle (table `carburant_cout_revalorisations`)
| Rôle | Lignes du site A | Lignes du site B |
| --- | --- | --- |
| gérant du site A | au moins 1 (si la trace contient des lignes du site A) | 0 |
| manager du site A | au moins 1 | 0 |
| employé du site A | 0 (ou refus de droit) | 0 |
| compte du site B | 0 | ses propres lignes, sans rapport avec A |
| anonyme | 0 ou refus de droit | 0 ou refus de droit |

Une erreur de droit (« permission denied ») pour l'employé, l'autre site ou l'anonyme est un **refus conforme**. Pour les autres tables lues par la page (tarifs, visites de réception, références de stock, configuration de la station, ventes), le script rend les comptes sans verdict : Guardian fixe l'attendu d'après les politiques réellement déployées, que je n'ai pas relues.

## Ce que le test ne prouve pas
- l'état de la Production (la procédure vise Test) ;
- que la page se connecte avec la session du compte : à vérifier par lecture du code de la page et par un essai navigateur avec chaque compte ;
- les écritures (aucune n'existe dans cette PR).

## À consigner
Date, base de Test utilisée (son nom, pas son adresse), verdict par rôle, et tout écart avec le tableau ci-dessus. Un écart rend la PR de branchement **bloquante**.
