# Reprise : S2-PRODUITS (moteur Produits sur le socle S1)

1. **État mesuré.** Fiche validée (ordre 7308258574). Migration `20261201100000_produits_s2.sql` appliquée sur Test seulement. Épreuves SQL 1 à 7 : 34 contrôles, 0 KO. Garde statique `test_produits_s2_20261201.js` : 13 règles, 13 mutants. Épreuve de course et pg_cron : 4 OK, résidu 0.
2. **Dernière action.** Rapport de volume écrit, PR brouillon à ouvrir.
3. **Livrables.** Migration, `supabase/epreuves/produits_s2.sql`, `supabase/epreuves/produits_s2_course.sh`, garde statique, `docs/conception/s2-produits-rapport-volume.md`.
4. **Travail restant.** Revue de Guardian ; décision du gérant sur la planification pg_cron ; GO séparé pour toute migration en Production.
5. **Blocages.** Effectif réel des références en Production non lu (pas de GO).
6. **Autorisations requises.** Production et merge : gérant / Guardian. pg_cron : activé puis retiré sur Test pour l'épreuve ; rien de planifié.
7. **Prochaine action précise.** Lire la réponse de Guardian sur la PR brouillon.
8. **Commentaires.** #409 : lu jusqu'à 7308258574.

## Retour arrière (demande Guardian 7308258574)

`supabase/retours/20261201100000_retour_produits_s2.sql` : refus (exception) s'il existe des lots, tâches ou demandes du moteur
produits ; sinon retire déclencheur, fonctions, table de périmètre, rétablit les trois politiques S1 et `resultats_lire_courant`
d'origine. Joué dans une transaction annulée sur Test : 0 fonction `produits_*` restante, état de Test intact après annulation.
Le refus sur lots existants n'a pas été exercé avec un lot réel. La version de registre 20261201102846 (S1) relève de E4, hors périmètre.
