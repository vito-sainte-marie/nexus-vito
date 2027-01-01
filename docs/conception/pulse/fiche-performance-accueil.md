### Fiche : performance de l'accueil, lectures en double de `station_config` et `audits_caisse` (décision du gérant du 13/12/2026, lot 4)

Aucun code avant la réponse de Guardian. Objectif du gérant : supprimer les lectures en double (`station_config` 7 ou 8 fois, `audits_caisse` anciennes) en réutilisant **une lecture partagée par page**, avec un décompte avant et après, par table, dans la PR. Aucun résultat ne doit changer : mêmes valeurs par défaut en cas d'erreur, mêmes écrans.

#### Relevé du code (appels `from('...')` sur le chemin de Pulse en gestion)
**`station_config`** : six lectures de **la même ligne** (`eq('site', …)`, une colonne chacune) dans `NEXUS-App-v1.html` : `manager_pointage_requis` (l. 2409), `pointage_actif` (2424), `reception_carburant_role` (2435), `parametres_inventaire` (2443), `horaires` (2451), `jaugeage_carburant_actif` (2461). S'y ajoutent des lectures faites par des modules partagés quand ils s'exécutent : `horaires` (`nexus-station.js`), pointage (`nexus-auth.js`), une lecture **par colonne** dans `nexus-menu-faits.js` (trois à quatre appels), `parametres_inventaire` et `horaires` (`nexus-inventaire-manager-donnees.js`, `nexus-fil-caisse-lecture.js`). C'est le « 7 ou 8 » du gérant ; le nombre exact dépend du rôle et de l'heure, il se **mesure** (voir plus bas). `prix_carburants` (l. 4190) et l'écriture (l. 4232) sont à la demande : hors périmètre.

**`audits_caisse`** : sur le chemin de Pulse, `nexus-conseiller-donnees.js` (l. 212) lit **toutes les lignes du site sans borne de date**, 1000 par page (`chargerConstatTempo`, 7 colonnes) ; s'y ajoutent des lectures bornées à 30 jours (`nexus-risques-donnees.js` l. 317 et 335 : quart, écarts) et à l'agrégation du domaine Caisse (l. 537), ainsi que l'historique d'évolution (`nexus-brief-evolution.js`). Le constat Tempo lit l'historique complet alors que son calcul de régularité par jour de semaine porte sur une fenêtre de **huit semaines** (`FENETRE_SEMAINES`, `nexus-tempo.js` l. 1389) : c'est très probablement la lecture « ancienne » visée, et la plus coûteuse. Elle est à **prouver** avant d'être bornée (voir questions).

#### Méthode : une lecture partagée par page
- Nouveau module `nexus-station-config-lecture.js` : `lire(client, site)` rend **une seule promesse mémorisée par page et par station**, qui lit une fois la ligne `station_config` avec l'union des colonnes dont Pulse a besoin (les six ci-dessus + `fuseau_horaire`), puis chaque appelant en extrait sa colonne. Même résultat qu'avant pour chaque appelant, y compris ses valeurs par défaut en cas d'erreur ou de colonne absente (les six fonctions gardent leur contrat). Aucune colonne lourde ou sensible n'est ajoutée (ni `paye_config`, ni `prix_carburants`).
- Les modules partagés (`nexus-menu-faits.js`, `nexus-station.js`, `nexus-auth.js`, …) utilisent la lecture partagée **si le module est chargé sur la page**, sinon leur propre lecture comme aujourd'hui : les autres pages ne changent pas.
- Cache : durée de la page seulement (mémoire), jamais de stockage persistant ; il est vidé si la page écrit `station_config`.
- `audits_caisse` : une fois les lectures mesurées, rassembler celles qui portent sur les mêmes lignes en **une lecture par fenêtre** (colonnes en union), partagée par les consommateurs de la page ; et **borner** la lecture du constat Tempo à ce que son calcul lit réellement, **si** une épreuve prouve que le résultat est identique sur un jeu de lignes plus long que la fenêtre.

#### Décompte avant et après (par table)
Je ne peux pas mesurer dans un navigateur. Proposition : Guardian relève l'**avant** avec `?diag=perf` (`nexus-diag-perf.js`, déjà en place : nombre d'appels par table) en Production, sur Pulse, en gestion ; je fournis l'**après attendu** par comptage des sites d'appel et par une épreuve qui compte les appels d'un faux client sur le chemin partagé (N lectures de colonnes ⇒ 1 requête) ; Guardian mesure l'**après** réel.

#### Questions pour Guardian
1. Pouvez-vous relever l'**avant** (`?diag=perf`, nombre d'appels par table sur Pulse) ? Il fixe la liste exacte des lectures `audits_caisse` à regrouper.
2. **Borner le constat Tempo** à ses 8 semaines utiles est-il accepté, sous réserve d'une épreuve d'égalité des résultats sur un historique plus long ? Sinon, la lecture reste complète mais partagée.
3. Le lot ne modifie pas les pages hors Pulse (Brief, Cockpit, Tempo) : accepté ? Elles pourront adopter la lecture partagée ensuite.

#### Épreuves prévues
Faux client compté : six extractions de colonnes = **une** requête ; une erreur de lecture donne à chaque appelant son ancienne valeur par défaut ; deuxième station = nouvelle lecture ; écriture de la page vide le cache ; modules partagés : lecture partagée si présente, sinon propre lecture ; bornage du constat Tempo : résultat identique sur un historique de 6 mois avec fenêtre de 8 semaines ; mutants (cache global entre stations, valeur par défaut perdue, colonne manquante, borne trop courte).

#### Risques
La lecture partagée change l'ordre des appels (elle part au premier appelant) : un appelant qui s'exécutait avant que le site soit connu doit attendre le même `site` ; l'épreuve couvre le cas. Le bornage du constat Tempo est le seul changement susceptible de modifier un chiffre : il n'est fait que sur preuve.
