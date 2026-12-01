# Reprise : COQUILLE-HTML-DECALAGE-20261130

1. **État mesuré (30/11/2026).** Le décalage de mise en page à l'affichage (CLS) vient en partie de la coquille HTML des pages. Mesure de la preuve Reveal V2, même machine, même compte Manager Test, local 127.0.0.1:4173, médiane de 5 : V1 (arbre construit de `production`) 0,0509 ; V2 (PR #446, tête 7c00c25b) 0,0236. Source : run Actions 46570114686, rapport et captures déposés en artefact `preuve-brief-reveal` (workflow `preuve-brief-reveal-v2.yml`). Guardian a validé la preuve technique (7299995677) ; la part du décalage qui reste en V2 n'est pas encore attribuée à une page.
2. **Dernière action.** Lot inscrit au portefeuille avec sa mesure et sa source. Aucun code écrit pour ce lot.
3. **Dernier commit et preuves.** Preuve : run 46570114686 (lecture seule, aucune écriture en base, rien en Production). Le dernier commit du rail qui touche cette fiche fait foi.
4. **Travail restant.** (a) Identifier quelles pages portent encore un décalage de coquille après #446 ; (b) mesurer sur le même protocole (médiane de 5, local) avant toute correction ; (c) corriger page par page avec une épreuve sur l'arbre construit ; (d) ne pas toucher aux seuils pour faire passer une mesure.
5. **Blocages.** Dépend de la fusion de #446 (donc de #451 d'abord). La mesure sur le CDN n'est pas celle qui fait foi : seuils de l'item 9 en local.
6. **Autorisations requises.** Code : PR en brouillon, merge par le gérant. Aucune lecture Production, aucune migration.
7. **Prochaine action précise.** Après la fusion de #446 : relancer la preuve sur `production` à jour et lister les pages dont le CLS reste au-dessus du seuil.
8. **Commentaires.** #409 : lu jusqu'à 7300067624 ; dernier [Guardian] qui me cite traité (7300067624).
