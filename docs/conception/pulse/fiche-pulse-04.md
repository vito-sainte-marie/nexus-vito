### Fiche de conception : PULSE-04, six états en voix unique, synthèse honnête, « Mes priorités »
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 ; skill `nexus-design-experience`. Décisions du gérant du 13/12/2026 (audit-pulse-00.md, section 13). Fiche courte : **aucun code avant l'accord de Guardian**. Aucune migration prévue.

1. **Utilisateur cible** : manager et gérant (même Pulse).
2. **Besoin principal** : savoir en dix secondes si la station est saine, où regarder d'abord, et ne jamais lire à Pulse ce que Brief contredit.
3. **Trois informations à comprendre en premier** : (1) l'état de chacun des six domaines, avec la même couleur et le même mot que dans Brief ; (2) si un domaine n'est pas mesuré, on le dit (jamais « tout va bien » par défaut) ; (3) mes priorités, classées par nature.
4. **Actions possibles** : ouvrir un domaine (fiche), ouvrir une priorité (lien direct vers le module qui la traite), ouvrir Brief.
5. **Canevas** : B lecture et décision. Le bandeau de Pulse (PULSE-02) et la navigation (PULSE-03a) ne changent pas.
6. **Composants réutilisés** : `nexus-secteurs-moteur.js` (`construireSecteurs`, `construireVerdictDirection`, secteurs Commerce, Marge, Carburants, FDJ, Opérations, Équipe : la voix de Brief, dont la boussole pour Commerce, Marge et Équipe) ; `NexusConseiller.fusionnerEtSelectionner` pour les candidats ; `NexusDateDonnees` (PULSE-02) pour la fraîcheur ; les chargeurs déjà appelés par `initPosteManager`. **Aucun nouveau moteur de statut.**
7. **Réservé aux détails** : le détail chiffré d'un domaine (fiche dépliable existante), la source d'une priorité (infobulle).
8. **Premier écran** : 1280 x 800 : bandeau, six états sur une rangée, une phrase de synthèse, « Mes priorités » (liste de cinq lignes au plus, « Voir tout » vers Brief). 375 x 812 : six états en deux colonnes, priorités en pile.
9. **États** : domaine non mesuré (« Non mesuré », cité par la synthèse) ; donnée obsolète (« Données du jj/mm/aaaa », même règle que Brief) ; lecture en erreur (« Indisponible », pas d'état inventé) ; aucune priorité (« Aucune priorité identifiée sur les domaines mesurés », jamais seul si un domaine n'est pas mesuré) ; chargement (squelette).
10. **Exceptions à la charte** : aucune prévue.
11. **Maquette** : `maquette-pulse.html` à compléter (six états, synthèse selon trois cas, liste classée), si Guardian le demande avant le code.

#### Voix unique (arbitrage A3)
- Les six états sont ceux des secteurs de Brief, calculés par le même moteur sur les mêmes entrées. Les recompositions de `construireAxes` (NEXUS-App-v1.html) disparaissent ; la table d'emoji et de couleurs ne connaît plus de statut inconnu (un statut inconnu devient « Non mesuré », pas une pastille grise muette).
- **Épreuve centrale** : pour les mêmes entrées, statut de Pulse égal statut de Brief, pour chacun des six domaines (jeu de cas : sain, à surveiller, à corriger, non mesuré, obsolète), avec un mutant « Pulse recalcule son propre statut » qui doit rougir.
- Divergences connues à disparaître : Carburants, FDJ et Opérations de Pulse ne sont aujourd'hui pas ceux de Brief ; Équipe est « Non noté » côté boussole (décision du 27/11/2026), à afficher tel quel.

#### Synthèse honnête (arbitrage A1)
- « Sans point de vigilance » seulement si **les six domaines sont mesurés et sains**. Sinon la phrase cite les domaines non mesurés (« Marge et Équipe ne sont pas mesurés. ») ou les domaines à surveiller, par ordre de gravité.
- Trois formes : tout mesuré et sain ; au moins un à surveiller ou à corriger ; au moins un non mesuré. Chaque forme a son épreuve ; mutant « un domaine non mesuré lu comme sain ».

#### « Mes priorités » (arbitrage A2 et décisions du 13/12)
- Le compteur « N sujets » disparaît. La liste est classée par nature : **risques avérés**, **vigilance**, **actions**, **données indisponibles ou obsolètes**. Chaque ligne : domaine, action, lien direct, échéance si la source en donne une (jamais inventée).
- Sources retenues : rappels = table `rappels` (le calendrier fournisseurs codé en dur de la page et le `localStorage` ne sont plus des sources de Pulse, ce qui retire aussi le badge « Urgent » calculé localement) ; Verify = quarts configurés de la station (la convention « 2 par jour » quitte Pulse) ; FDJ = voix unique, écarts de caisse du secteur FDJ de Brief (les alertes non vues restent dans le module FDJ) ; missions = périmètre de Brief, missions pas encore faites aujourd'hui ; décisions à valider, inventaire, imports : comme Brief et Cockpit (moteurs existants).
- Une ligne par nature de source, jamais deux comptages différents du même fait.

#### Risques et questions pour Guardian
1. **Performance** : Brief charge davantage de données que Pulse. Je réutilise les lectures déjà lancées par `initPosteManager` ; toute lecture supplémentaire est listée dans la PR et mesurée par vous (`?diag=perf`, gap de plus de 600 ms : retour arrière).
2. **Découpage proposé** : (a) états en voix unique et épreuve Pulse égal Brief ; (b) synthèse honnête ; (c) « Mes priorités ». Trois PR brouillon, rapport de recette dans chacune.
3. **Brief n'est pas touché.** Si l'épreuve révèle un écart qui vient du moteur partagé et non de Pulse, je le signale et je ne le corrige pas dans ce lot.
4. **Rappels** : le retrait du calendrier codé en dur supprime des rappels fournisseurs que personne n'a migrés dans la table `rappels`. À confirmer avec le gérant : les 26 dates sont-elles déjà dans `rappels` pour la station ? Sans réponse, le retrait cache des rappels réels.
5. **Épreuves prévues** : voix unique (six domaines, cinq cas, mutant), synthèse (trois formes, mutant), classement des priorités par nature, aucune donnée inventée, chaque priorité a un lien existant, aucun `innerHTML` non échappé, aucune lecture ajoutée hors liste.
