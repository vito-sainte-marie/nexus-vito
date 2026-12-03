# Reprise : S2-PRODUITS (audit de légitimité du moteur Produits)

1. **État mesuré.** Audit écrit (`docs/conception/s2-produits-audit-legitimite.md`), aucun code. Lecture seule de l'arbre `production` dc24556d.
2. **Dernière action.** Intégration des réponses 7306946969 à l'audit, puis fiche technique S2 (ordre de #409).
3. **Dernier commit et preuves.** Voir la tête de la PR ; preuves : lectures de `nexus-produits-mesure.js`, de ses consommateurs et de S1 (§10).
4. **Travail restant.** Revue de Guardian ; arbitrages 1 à 3 de l'audit ; puis seulement, conception du moteur serveur et de l'épreuve de parité sur Test.
5. **Blocages.** Restriction de lecture par rôle non décidée ; sources datées à retrouver (règle ACOMPTE, seuils).
6. **Autorisations requises.** Aucune lecture de Production sans GO filtré par site ; migration : Test seulement ; Production et merge : gérant / Guardian.
7. **Prochaine action précise.** Lire la réponse de Guardian sur l'audit ; ne rien coder avant.
8. **Commentaires.** #409 : lu jusqu'à 7306946969 ; réponses intégrées à l'audit ; fiche technique S2 en rédaction.
