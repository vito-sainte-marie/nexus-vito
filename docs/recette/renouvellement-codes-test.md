# Renouveler les codes des 4 comptes de Test — procédure du gérant

Contexte : sur Test, les secrets `NEXUS_TEST_EMPLOYEE_A_PIN` et `NEXUS_TEST_EMPLOYEE_B_PIN` ne correspondent plus aux comptes (le banc de fumée reçoit un 401). Le workflow **Renouvellement des codes de Test** remet les quatre comptes (Manager, Créateur, Employé A, Employé B) sur un code que vous choisissez. Il ne touche que Test : aucun accès à Production, aucune table ni fonction modifiée. Le code n'est écrit dans aucun journal, fichier ni artefact.

## Avant de commencer
Les codes sont des **numéros à 6 chiffres**, différents de l'ancien code, ni tous identiques (111111), ni une suite (123456, 654321). Choisissez-en quatre, de préférence distincts. Gardez-les le temps de la procédure seulement.

## Écran par écran
1. GitHub, dépôt `nexus-vito` → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Créez ces **4 secrets temporaires** (un par un : nom, valeur, « Add secret ») :
   - `NEXUS_TEST_MANAGER_PIN_NOUVEAU`
   - `NEXUS_TEST_CREATEUR_PIN_NOUVEAU`
   - `NEXUS_TEST_EMPLOYEE_A_PIN_NOUVEAU`
   - `NEXUS_TEST_EMPLOYEE_B_PIN_NOUVEAU`
3. Ouvrez la PR brouillon #456 → colonne de droite **Labels** → posez l'étiquette **renouveler-codes-test** (si elle n'existe pas encore : Issues → Labels → New label, nom exact). C'est le seul geste de lancement : aucune adresse à saisir (le workflow vise `https://nexus-test-ddf.pages.dev`, en dur). L'étiquette est **retirée automatiquement** à la fin, réussite ou échec ; pour relancer, il faut la reposer.
4. Onglet **Actions** → **Renouvellement des codes de Test** → ouvrez l'exécution. Le journal se termine par un **récapitulatif compte par compte** : « renouvelé » ou « inchangé ». Rouge : arrêt au premier refus, sans reprise ; lisez la ligne d'erreur, ne relancez pas à l'aveugle, prévenez Guardian.
5. Dans les secrets définitifs, mettez à jour **uniquement les comptes marqués « renouvelé »** (vert ou rouge), avec la valeur du secret `…_PIN_NOUVEAU` correspondant : `NEXUS_TEST_MANAGER_PIN`, `NEXUS_TEST_CREATEUR_PIN`, `NEXUS_TEST_EMPLOYEE_A_PIN`, `NEXUS_TEST_EMPLOYEE_B_PIN`. Un compte « inchangé » garde son ancien secret. Un employé signalé « EN CODE TEMPORAIRE » ne se recopie pas : reposez l'étiquette.
6. Quand les 4 comptes sont « renouvelé » (éventuellement en plusieurs passages), passez à la suite.
7. **Supprimez** les 4 secrets `…_PIN_NOUVEAU`.
8. Prévenez Guardian : il relance le banc de fumée et publie les quatre parcours.

## Ce que fait le workflow (et ce qu'il refuse)
- Il vérifie que l'adresse fixe sert bien Test et jamais Production, et que les quatre codes sont valides **avant** tout appel.
- Il lit l'état des comptes en lecture seule. Un compte verrouillé n'est pas touché : tout s'arrête, déverrouillez-le d'abord.
- Ordre : Employé A, Employé B (réinitialisés par le Créateur, qui voit leur code temporaire une seule fois, masqué), Manager, puis Créateur en dernier.
- Au premier refus il s'arrête, sans reprise. Si l'arrêt tombe entre la réinitialisation et le changement d'un employé, ce compte reste en « code temporaire » (le code temporaire n'est pas conservé) : relancer le workflow le remet d'aplomb.
- Les employés A et B ne sont atteints que si le Créateur a le droit d'agir sur eux (site avec accès créateur). Sinon le workflow s'arrête avant toute modification.

## Origine `rebuild-carburants-65-202609`
Cette origine n'est **pas** réinscrite dans `ORIGINES_AUTORISEES`. La recette du candidat #65 n'a plus à tourner ; `recette-candidat-65.yml` reste en place, inutilisée, rien n'est supprimé.
