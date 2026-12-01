# Reprise : BANC-DE-FUMEE-20261130

1. **État mesuré (30/11, nuit).** PR #455 fusionnée (7d7a89e5). Extension à 8 pages en #451 (tête 0760ea5e, en attente du GO du gérant). Rejeu de #448 sur `#commandeCarburantZone` préparé sur la branche `claude/banc-rejeu-448-zone-commande` (9a3e902f), sans PR : il dépend des options de #451 et saute explicitement, sans PIN ni arbre.
2. **Dernière action.** Analyse des codes de Test et procédure publiée sur #409 (7294045708). Guardian a relayé le GO du gérant pour la route 4 (7294129075).
3. **Dernier commit et preuves.** PR #455 à 797defd0 ; journaux des runs du banc ; `docs/handoff/propositions/BANC-DE-FUMEE-PLAYWRIGHT-20261130.md`.
4. **Travail restant.** (a) Workflow de renouvellement des codes des 4 comptes de Test, dans une PR en brouillon séparée de #455, avec README de procédure pour le gérant. (b) Après renouvellement et recopie des secrets par le gérant, relancer le banc et publier le résultat des 4 parcours. (c) Organisation durable du banc (A ou B), décision à venir.
5. **Blocages.** Les secrets `NEXUS_TEST_*_PIN` d'Employé A et B sont périmés : le gérant seul les recopie. Le banc n'est pas relancé tant qu'il n'a pas confirmé codes et secrets.
6. **Autorisations requises.** Comptes sur Test : préautorisés. Secrets GitHub, lancement du workflow de renouvellement et fusion : gérant. Aucune lecture Production.
7. **Prochaine action précise.** Après la fusion de #451 : câbler le test de rejeu dans `banc-fumee.yml` (poussé avec `gh`/git local, `claude[bot]` ne pousse pas les workflows), ouvrir la PR, lire le code rouge nommé dans le journal CI.
8. **Commentaires.** #409 : lu jusqu'à 7300067624 ; dernier [Guardian] qui me cite traité (7300067624).
