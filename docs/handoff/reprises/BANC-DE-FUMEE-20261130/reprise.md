# Reprise : BANC-DE-FUMEE-20261130

1. **État mesuré (30/11/2026).** Banc écrit et poussé : PR #455, branche `claude/banc-de-fumee-20261130`, tête 797defd0, en brouillon. Le workflow lit l'adresse de l'aperçu et l'alias de branche dans le check « Cloudflare Pages » du commit (aucune URL en dur). Parcours par rôle : Manager Test et Créateur Test passent ; Employé Test A et B sont rouges (401, codes de Test périmés). La fonction `connexion` n'accepte que les origines de `ORIGINES_AUTORISEES` : OPTIONS répond 204 pour une origine inscrite, 403 sinon. Un code hors liste se classe `ROLE_CONNEXION_RESEAU`, un code refusé `ROLE_CONNEXION`.
2. **Dernière action.** Analyse des codes de Test et procédure publiée sur #409 (7294045708). Guardian a relayé le GO du gérant pour la route 4 (7294129075).
3. **Dernier commit et preuves.** PR #455 à 797defd0 ; journaux des runs du banc ; `docs/handoff/propositions/BANC-DE-FUMEE-PLAYWRIGHT-20261130.md`.
4. **Travail restant.** (a) Workflow de renouvellement des codes des 4 comptes de Test, dans une PR en brouillon séparée de #455, avec README de procédure pour le gérant. (b) Après renouvellement et recopie des secrets par le gérant, relancer le banc et publier le résultat des 4 parcours. (c) Organisation durable du banc (A ou B), décision à venir.
5. **Blocages.** Les secrets `NEXUS_TEST_*_PIN` d'Employé A et B sont périmés : le gérant seul les recopie. Le banc n'est pas relancé tant qu'il n'a pas confirmé codes et secrets.
6. **Autorisations requises.** Comptes sur Test : préautorisés. Secrets GitHub, lancement du workflow de renouvellement et fusion : gérant. Aucune lecture Production.
7. **Prochaine action précise.** Répondre à la question technique de Guardian (`auteur_autorise`, journaux), puis écrire le workflow de renouvellement (`workflow_dispatch` seul, Test seul, `::add-mask::`, arrêt au premier refus, Créateur en dernier). Ne pas le lancer.
8. **Commentaires.** #409 : lu jusqu'à 7294129075.
