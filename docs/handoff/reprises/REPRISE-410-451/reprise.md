# Reprise : REPRISE-410-451 (PR #451)

1. **État mesuré.** PR #451 brouillon, base `production`, tête e934eb83, CI : 4 réussies, 2 ignorées. #410 fusionnée le 30/11 à 11:32 puis cassée (« Configuration absente » sur Brief et Accueil) ; #448 a corrigé l'ordre config/auth et ajouté l'épreuve sur l'arbre construit.
2. **Dernière action.** Reprise de #410 sur la base de #448 (defer, correctifs, plus de `document.write`) ; suite locale 570/578 (7 CONNUS + `test_garde_tri_niveau_seul_20261127.js`, qui échoue en local à cause de `git ls-files`, à confirmer par la CI).
3. **Dernier commit et preuves.** e934eb83 sur la branche de #451 ; journal `/private/tmp/reprise-tests.log` (local, non versionné).
4. **Travail restant.** Vérification de Guardian ; épreuve verte sur l'arbre construit ; aperçu Test avec contrôle de la page connectée ; après un éventuel merge décidé par le gérant, contrôle de la page en ligne juste après déploiement.
5. **Blocages.** Pas de fusion sans GO distinct. Règle de Guardian : pas de nouvelle fusion de #410 sans épreuve verte et contrôle de la page en ligne après déploiement.
6. **Autorisations requises.** Merge : gérant seul.
7. **Prochaine action précise.** Attendre la vérification de Guardian ; si elle réclame un correctif, partir de `origin/<branche de #451>`.
8. **Commentaires.** #409 : lu jusqu'à 7281193616 ; rien de nouveau sur #451. Ordre rectifié par Guardian : le banc de fumée passe avant #451.
