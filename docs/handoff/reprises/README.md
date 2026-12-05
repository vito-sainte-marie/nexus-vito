# Fiches de reprise des lots ouverts

Une fiche par lot ouvert, `docs/handoff/reprises/<LOT>/reprise.md`. Huit rubriques, mises à jour après chaque étape :
1. état mesuré ; 2. dernière action ; 3. dernier commit et preuves ; 4. travail restant ; 5. blocages ; 6. autorisations requises ; 7. prochaine action précise ; 8. dernier commentaire lu et dernier traité, par canal et par agent.

Emplacement : ces fiches vivent hors de `docs/handoff/lots/` parce que `outils/handoff.js verifier` exige que tout répertoire de `lots/` soit dans `STATE.json.lots` ou `artefacts_hors_registre`. Un lot en file d'attente n'y est pas encore. Quand un lot devient actif, sa fiche peut migrer sous `lots/<LOT>/`.

Une fiche ne nomme pas son propre SHA : le dernier commit du rail qui la touche fait foi (`git log -1 -- <fiche>`).

Deux réserves de lecture (Guardian, #409, 7283387097) :
- lire le canal depuis le dernier commentaire **traité** indiqué dans la fiche, jusqu'au dernier existant, avant de répondre ;
- vérifier chaque blocage cité avant de le tenir pour actuel.
