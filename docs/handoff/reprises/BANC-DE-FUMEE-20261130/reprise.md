# Reprise : BANC-DE-FUMEE-20261130

1. **État mesuré.** Fiche de conception validée par Guardian (#409, 7281193616) avec compléments : `docs/handoff/propositions/BANC-DE-FUMEE-PLAYWRIGHT-20261130.md`. Aucun code, aucun compte de test, aucune exécution. Lot suivant dans l'ordre arrêté, avant #451.
2. **Dernière action.** Intégration des compléments de Guardian dans la fiche ; liste des secrets de comptes de test préparée pour le gérant.
3. **Dernier commit et preuves.** `git log -1 -- docs/handoff/propositions/BANC-DE-FUMEE-PLAYWRIGHT-20261130.md`. Preuves : incidents CONFIG_ABSENTE_APRES_DEFER et DOCUMENT_WRITE_SOUS_DEFER_ET_BUILD_SILENCIEUX, règle BUILD-002.
4. **Travail restant.** Ouvrir le lot dans le registre selon le protocole (file d'attente tant qu'un lot actif existe) ; implémenter le banc ; rejouer #410 et #448 sur une branche jetable (le banc doit rougir avant fusion dans les deux cas) ; exécution dans la CI de la PR après l'aperçu Cloudflare de ce commit (URL du commit, pas l'alias de branche) ; une nouvelle tentative au plus, puis rouge ; captures et journal console en artefact en cas d'échec ; pages tirées de l'arbre construit, avec celles qui exigent une session séparées.
5. **Blocages.** Les secrets des comptes de test (un par rôle) sont à créer par le gérant dans GitHub ; CC prépare seulement la création des comptes sur Test (préautorisée) et la liste des noms de secrets.
6. **Autorisations requises.** Comptes sur Test : préautorisés. Secrets GitHub : gérant. Aucune lecture Production. Merge : gérant.
7. **Prochaine action précise.** Déposer la demande d'ouverture du lot (`outils/handoff.js demande`), puis écrire le banc sur une branche issue de `origin`.
8. **Commentaires.** #409 : lu jusqu'à 7281193616, accusé 7281204429.
