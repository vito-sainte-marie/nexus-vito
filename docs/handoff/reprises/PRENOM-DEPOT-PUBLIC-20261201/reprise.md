# Reprise : PRENOM-DEPOT-PUBLIC-20261201 (inventaire seul)

Lot : le prénom réel du gérant figure dans des fichiers source d'un dépôt public. Cette fiche ne contient que des décomptes : aucun prénom, aucune liste nominative, aucun extrait. Aucune source n'a été modifiée.

1. **État mesuré.** Recherche insensible à la casse et aux accents, fichiers texte suivis seulement, au 01/12/2026.
   - Arbre `production` : 23 fichiers, 91 lignes. Par famille : 6 pages `NEXUS-*.html`, 5 `test_*.js`, 4 sous `supabase/`, 4 sous `docs/handoff/`, 2 sous `outils/`, 1 autre fichier sous `docs/`, 1 `.md` à la racine.
   - Arbre de la branche rail de #459 : 133 fichiers, 287 lignes. Par famille : 67 sous `docs/handoff/lots/`, 19 `test_*.js`, 18 autres sous `docs/`, 9 sous `outils/`, 6 sous `docs/handoff/` hors `lots/`, 6 pages `NEXUS-*.html`, 3 sous `supabase/`, 2 `nexus-*.js`, 2 `.md` à la racine, 1 sous `.github/`.
   - Non mesuré : l'historique git (commits passés contenant le prénom, y compris dans des fichiers aujourd'hui nettoyés), les binaires, les descriptions de PR et les commentaires d'issues.
   - Un décompte antérieur, plus élevé, avait été annoncé : il n'est pas reproductible depuis ces arbres et ne doit pas être repris.
2. **Dernière action.** Inventaire en lecture seule. Rien d'autre n'a été touché.
3. **Dernier commit et preuves.** Le dernier commit du rail qui touche cette fiche fait foi (`git log -1 -- docs/handoff/reprises/PRENOM-DEPOT-PUBLIC-20261201`). Preuve : la recherche ci-dessus, rejouable sur chaque arbre.
4. **Travail restant.** Décision du gérant sur le traitement, puis exécution du traitement retenu. Aucune des deux n'est commencée.
5. **Blocages.** Le traitement relève du gérant, avec ses conséquences. Pistes connues, sans recommandation : remplacer le prénom par un pseudonyme dans les sources (réversible, mais l'historique le conserve) ; réécrire l'historique (efface les traces, mais change tous les SHA, invalide les PR ouvertes et les références des fiches, et ne retire pas les copies déjà prises du dépôt public).
6. **Autorisations requises.** Toute modification des sources, toute réécriture d'historique, tout changement de visibilité du dépôt : le gérant. Rien d'irréversible n'est proposé ici.
7. **Prochaine action précise.** Attendre la décision du gérant. Si elle ne concerne que les sources, ouvrir une PR brouillon par famille de fichiers, sans toucher à l'historique.
8. **Commentaires.** #409 : lu jusqu'à 7304858513.
