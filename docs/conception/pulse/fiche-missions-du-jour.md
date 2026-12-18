### Fiche : missions du jour dues à la station (décision du gérant du 13/12/2026, lot 2)

Aucun code avant la réponse de Guardian. Aucune migration, aucune donnée touchée. Le gérant demande de ne compter que les missions **réellement dues aujourd'hui pour la station**, selon les règles existantes (`time_window`, `disponibilite`, `role_required`) et celles de la page Missions, avec **une voix unique** pour Brief et Pulse.

#### Ce qui existe

**Page Missions (`NEXUS-Missions-v1.html`), pour un employé :**
- Catalogue : `mission_catalog` du site, `actif`, `ponctuelle = false`, puis fenêtre horaire : `time_window = 'avant-HH:MM'` n'est visible que strictement avant cette heure locale ; toute autre valeur, dont `null`, laisse la mission visible (`missionDansSaFenetreHoraire`, l. 372).
- Rôle : les missions dont `role_required` contient le **rôle du jour** de la personne (`shifts.role` de son quart du jour, l. 2528 ; `missionsDuRoleAujourdhui`, l. 597).
- Disponibilité (l. 612) : `obligatoire` = à faire à chaque service concerné, seule catégorie comptée en « obligatoires restantes » ; `disponible` = recommandée, flexible, comptée dans le potentiel de points ; `conditionnelle` = seulement si la situation survient, **jamais comptée**.

**Brief et Pulse aujourd'hui (`chargerMissionsRestantes`, `nexus-brief-donnees.js` l. 820)** : toutes les missions actives non ponctuelles du site, **tous rôles, toutes disponibilités, sans fenêtre horaire**, moins le nombre de complétions du jour (`mission_completions`, jour de la station). Les deux écrans le lisent, donc la ligne de Pulse « N missions pas encore faites » compte aussi les conditionnelles et les missions de rôles absents. Structure du catalogue (lue sur Test, qui n'a pas forcément les chiffres de Production) : 20 `obligatoire`, 171 `disponible`, 20 `conditionnelle`, rôles `caissiere`, `pompiste`, `manager`, `polyvalent`, `renfort`, aucune `time_window` renseignée.

#### Règle proposée (une fonction pure, un seul module)

Une mission est **due aujourd'hui pour la station** si :
1. elle est `actif`, non `ponctuelle`, du site ;
2. `disponibilite = 'obligatoire'` (les `disponible` sont recommandées, les `conditionnelle` ne sont jamais dues) ;
3. un de ses `role_required` est tenu aujourd'hui : il existe un quart (`shifts`) du **jour de la station** avec ce rôle ;
4. sa fenêtre horaire n'est pas close, comme sur la page (`avant-HH:MM` passé : non due) ;
5. elle n'a pas de complétion (`mission_completions`) à la date du jour de la station.

« Restantes » = dues, moins faites. Une complétion d'une mission qui n'est pas due ne diminue plus le décompte (aujourd'hui, un nombre de complétions est retranché au total, même hors catalogue).

**Voix unique** : nouveau module pur `nexus-missions-dues.js` (catalogue, rôles du jour, complétions, heure → missions dues et restantes), lu par Brief (`chargerMissionsRestantes`) et par Pulse (même appel). La page Missions garde sa logique par employé, mais la fonction de fenêtre horaire est déplacée dans le module et appelée par la page : **une seule copie** de la règle de fenêtre. Épreuve : la fonction du module égale l'ancienne sur les cas de la page.

**Lectures** : `shifts` du jour (une lecture de plus), et `mission_catalog` lu avec `role_required`, `disponibilite`, `time_window` (aujourd'hui un simple comptage). Elles seront partagées avec le lot de performance (une lecture par page).

#### Questions pour Guardian
1. **Seulement les obligatoires**, ou aussi les `disponible` (recommandées) ? Je propose les obligatoires : c'est le décompte « obligatoires restantes » de la page.
2. **Fenêtre horaire close** : non due (comme la page), ou due et en retard ? Je propose non due, pour ne pas compter ce que la page ne propose plus.
3. **Aucun quart aujourd'hui** : décompte 0 (personne n'a de mission), ou « non mesuré » (Pulse écrit alors « Missions indisponible ») ? Je propose 0 si la lecture des quarts a réussi, « non mesuré » si elle échoue.
4. **Libellé de Pulse** : « N missions pas encore faites » devient « N missions obligatoires pas encore faites ».

#### Épreuves prévues
Fonction pure sur des jeux factices : obligatoire due ; disponible et conditionnelle exclues ; rôle non tenu exclu ; fenêtre close exclue, `null` et valeur mal formée visibles ; complétion du jour retranchée, complétion d'une mission non due ignorée ; sans quart : 0 ; lecture échouée : `null` ; égalité avec la fonction de fenêtre de la page ; mutants (disponibles comptées, rôle ignoré, fenêtre ignorée, total moins complétions rétabli).

#### Risques
Le chiffre baisse fortement (ce qui est voulu) : les écrans qui l'affichent changent ; Brief et Pulse restent d'accord puisqu'ils lisent la même fonction.
