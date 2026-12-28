# Commande carburant : dernier créneau avant un pont, et fermetures exceptionnelles

Fiche de conception du 28/12/2026. Lot COMMANDE-CARBURANT-PONTS. Accord du gérant pour changer la règle du moteur de commande, donné par Guardian (commentaire 8152379887).

**Mise à jour du code (28/12, lot de code COMMANDE-CARBURANT-PONTS) :** cette branche porte maintenant aussi le code. Le besoin de pont réutilise les fonctions déjà fusionnées avec #747, `ecartLivraisonOrdinaireMaxJours` et `besoinCouvrantLivraisonSuivante`, sans les dupliquer ; la fiche en dessous reste la conception d'origine. Le code ne crée que `creneauAvantPont` (détection d'un pont à venir et jour conseillé), la liste facultative `joursFermesISO`, la table `station_fermetures` et ses deux fonctions. Les passages de la fiche qui décrivent une logique de besoin propre sont remplacés par ce renvoi. Guardian ferme #745 sans fusion ; fiche et maquette voyagent avec la PR de code.

**Texte d'origine de la fiche, sans code :** aucun code applicatif, aucune migration écrite ni appliquée. Le code et la migration viennent après la fin de l'inventaire, sur GO du gérant. Aucune base n'a été interrogée (ni Production, ni Test) : tout ce qui touche la structure vient des migrations et du code du dépôt, et les requêtes de la section 10 sont à lancer par Guardian.

Les données du rejeu sont fictives : Station A, stocks et ventes inventés, seules les dates du calendrier sont réelles. Le skill `nexus-design-experience` n'est pas disponible dans cette session : la maquette reprend les composants et les jetons relus dans le code, et je le dis ici plutôt que de le laisser croire.

## 1. Le constat, en une page

Le cas du lundi 28 décembre : la carte « Prochaine commande » dit « À surveiller. À anticiper : GO et SP95, commande probable dans 2 j ». Le moteur prévoit de commander le mercredi 30 pour une livraison le jeudi 31, qui est le dernier créneau avant le lundi 4 janvier (le vendredi 1er janvier est férié). Trois défauts :

1. **Aucune marge avant le pont.** Si la commande du mercredi est oubliée ou si la livraison du jeudi échoue, il n'existe plus de créneau de rattrapage : le prochain camion arrive le lundi 4.
2. **Une fermeture exceptionnelle est inconnue.** Le gérant ferme le 1er janvier, mais NEXUS prévoit des ventes ce jour-là (moyenne des jours fériés passés).
3. **Le message ne dit pas l'enjeu.** « Commande probable dans 2 j » n'explique ni le pont, ni la date limite réelle.

Ma proposition tient en trois morceaux : détecter le dernier créneau avant un pont à partir des paramètres du site (section 3), saisir les fermetures dans Paramètres Station (section 4), et dire les choses en clair sur la carte (section 5). Tout est paramétré, une seule règle pour toutes les stations (article 12.4).

## 2. Ce que le dépôt prouve, et ce que seule la base pourrait contredire

### VÉRIFIÉ (fichier et ligne, au commit `c154630a` de `origin/production`)

| Fait | Source |
| --- | --- |
| Un jour de livraison possible est un jour de `jours_livraison_iso` qui n'est pas dans `joursFeriesISO`. | `nexus-carburant-commande-moteur.js` l.81 |
| `prochainJourLivraisonPossible` donne le premier jour de livraison strictement après la date, recherche bornée à 21 jours. | même fichier, l.94 |
| Le jour de commande suit `jours_commande_iso` (absent : comportement historique) et l'heure limite `cutoff_heure` (11:00 par défaut). | l.114, l.125, l.178 |
| Un jour férié est prévu par la moyenne des jours fériés passés, confiance « à confirmer ». Aucune notion de fermeture. | l.314 à l.318 |
| La réserve cible est de 2 jours (1 jour en fin de mois), lue dans `stock_securite_jours_normal` et `stock_securite_jours_fin_mois`. | l.496 à l.508 |
| Un pont de mois (commande et livraison dans deux mois différents) mesure le stock en fin de jour de livraison avec une marge de 25 % de la prévision de ce jour. | l.524, l.539 |
| L'état « moment idéal » vient du scénario « j'attends » : si attendre rend la marge négative, c'est le moment. | l.704 à l.760 |
| « Commande probable dans N j » est le premier jour futur où l'état devient « moment idéal » ou « sécurité ». | l.1292 |
| Plafond de surstock : 20 jours de ventes après réception. Camion : minimum 10 000 L, maximum 36 000 L, arrondi à 1 000 L. | l.797 à l.816, l.1442 |
| Les jours fériés viennent de `inventaire_calendrier_site`, `type = 'ferie'` uniquement. | `nexus-carburant-commande-donnees-core.js` l.74 à l.88 |
| `inventaire_calendrier_site` : une ligne par jour, `type` limité à `vacances` ou `ferie` par un CHECK, unicité (site, date, type). | migration `20260819022828` l.62 à l.71, `20261110100000` |
| Lecture : tout employé du site et les gestionnaires. Écriture : `nexus_clients_ecriture_ok(site)`, c'est-à-dire manager ou gérant de ce site. | `20260819022828` l.102 à l.113, `20260807152929` l.36 à l.45 |
| Un jour de cette table hors `ferie` est traité comme « vacances » par le moteur de production de l'inventaire, et affiché « Vacances » dans Paramètres Inventaire. | `nexus-inventaire-moteur.js` l.748 à l.749, `nexus-inventaire-production-donnees.js` l.39 et l.62 à l.64, `NEXUS-Parametres-Inventaire-v1.html` l.2126 |
| Autres lecteurs de la table : marqueur calendrier (filtre `ferie`, `vacances`), Tempo (filtre par type), état de mise en route (compte `ferie` et `vacances`). | `nexus-carburant-marqueur-calendrier.js` l.147, `nexus-tempo.js` l.741 et l.1832, migration `20261219100000` l.490 |
| La carte « Prochaine commande » a trois paliers (confortable, à anticiper, moment idéal ou sécurité) et affiche « À commander <jour> avant <heure> » et « Livraison prévue <jour> » depuis `dateEffective` et `livraisonISO` du scénario. | `NEXUS-Carburants-Pilotage-v1.html` l.2475 à l.2580 |
| « Rejouer la recommandation pour une autre date » appelle `evaluerCommandeCarburantSite` avec une date et une heure, sans écriture. | `NEXUS-Carburants-Pilotage-v1.html` l.810 et l.3236 |
| Le Brief lit l'état par `calculerCandidatCommande`, un seul élément, relu depuis la même évaluation. | `nexus-brief-donnees.js` l.694 à l.699, moteur l.1712 |
| Paramètres Station a déjà un bloc « Jours d'ouverture » (`station_config.jours_fermes`, dates récurrentes MM-JJ) lu par la page Objectifs, pas par le moteur de commande. | `NEXUS-Parametres-Station-v1.html` l.581 à l.600, migration `20261205140000` |
| Modèle de table d'ajout seul avec fonctions `SECURITY INVOKER` : `dates_courtes_rapprochements` (RLS forcée, `revoke all` puis grants ciblés, contrôle du rôle dans la fonction). | migration `20261223180000` l.28 à l.65 et l.183 à l.187 |

### DÉCLARÉ (seule la base peut contredire)

- Que la base de Production porte bien la contrainte, les politiques et les grants lus dans les migrations. Les migrations disent ce qui a été écrit, pas ce qui est appliqué (22 migrations ont déjà été appliquées hors bande). Requêtes de la section 10.
- Que la configuration réelle du site pilote est celle décrite dans le cas du 28/12 (jours Lundi à Vendredi, heure limite 11:00). Je prends Guardian au mot, je n'ai rien lu.
- Qu'aucun autre écran ne lit `inventaire_calendrier_site` que ceux trouvés par recherche dans le dépôt (les pages HTML et les scripts listés plus haut). Une vue, une fonction ou un workflow hors dépôt échapperait à ma recherche : requête Q9.

## 3. Règle d'anticipation : le dernier créneau avant un pont

### 3.1 Détecter

Définitions, avec un seul paramètre nouveau par station, `jours_sans_livraison_pont_min` (noté N), dans `station_config.carburant_commande_config`. **Absent ou nul : la règle est éteinte et le moteur se comporte exactement comme aujourd'hui.**

1. Les jours sans livraison sont les jours qui ne sont pas dans `jours_livraison_iso`, plus les jours fériés, plus les fermetures saisies.
2. Pour un jour de livraison L, la **durée sans livraison après L** est le nombre de jours entiers entre L et la livraison possible suivante L2 : `joursEntre(L, L2) - 1`. Jeudi 31 : le prochain camion est le lundi 4, donc 3 jours sans livraison (vendredi, samedi, dimanche). Un week-end ordinaire (vendredi à lundi) fait 2.
3. Un créneau de livraison L est **dernier avant un pont** si cette durée est supérieure ou égale à N.
4. Le **dernier jour de commande** d\* est le dernier jour de commande possible dont la livraison est L. Ici : mercredi 30 (avant 11 h) pour une livraison le jeudi 31.
5. Le **jour de commande conseillé** d\_ant est le jour de commande possible juste avant d\*. Ici : mardi 29.

Point à confirmer avec Guardian : le commentaire dit « la livraison suivante est à N jours calendaires ou plus ». Avec N = 3 lu en jours calendaires (jeudi à lundi = 4, vendredi à lundi = 3), **chaque vendredi deviendrait un dernier créneau** et le comportement d'une semaine sans férié changerait. J'ai donc défini N comme un nombre de jours **sans livraison**, qui laisse un week-end ordinaire (2) hors de la règle. Le rejeu le confirme : le vendredi 8 janvier, hors pont, donne 2 et ne déclenche rien.

### 3.2 Recommander

À partir de d\_ant, **si et seulement si** un carburant a un besoin réel pour tenir jusqu'à L2, l'état devient « moment idéal » (ou « sécurité » s'il l'était déjà) et la commande conseillée est celle qui couvre toute la période sans livraison.

- **Besoin de pont** : calculé par `besoinCouvrantLivraisonSuivante` (déjà en production avec #747) : ventes prévues de L (jour de livraison du scénario) jusqu'à la livraison suivante exclue, plus la réserve, moins le stock prévu au début du jour de livraison, jamais négatif. Passe ensuite par les mêmes règles de volume : arrondi à 1 000 L, minimum camion, maximum camion, complétion (section 3.3), et plafond de la capacité disponible.
- **Si le besoin de pont est nul** (stock confortable), rien ne change : l'état reste celui du moteur et la carte n'invente rien. Elle peut seulement afficher l'information « Dernier créneau avant lundi 4 : aucun besoin avant ce pont ».
- **Jours suivants** : si le mardi est passé sans commande, le mercredi (d\*) reste « moment idéal » avec la même quantité, calculée avec une journée de moins. Si le mercredi est aussi passé, le moteur retombe sur son comportement actuel (état « sécurité » le jeudi, livraison le lundi 4).

Point d'entrée de code, tel que livré : la fonction pure `creneauAvantPont` (détection du prochain pont à venir, dans les cinq prochains jours de commande, jour conseillé et livraison de repli), un champ `avantPont` ajouté à l'évaluation de chaque carburant, et la fonction `besoinCouvrantLivraisonSuivante` de #747, réutilisée avec un paramètre facultatif `livraisonSuivanteForceeISO` qui impose la livraison d'après le pont. Aucune seconde formule de besoin n'existe : sans le paramètre `jours_sans_livraison_pont_min`, le comportement est celui de la production.

### 3.3 Interactions

- **Fin de mois** : la réserve cible est lue à la date L2 par `reserveCibleJours(L2, config)`. Dans le cas du 28/12, L2 = 4 janvier n'est pas en fin de mois : réserve normale. Si L2 tombait dans les 5 derniers jours d'un mois, la réserve d'un jour s'appliquerait, comme aujourd'hui.
- **Pont de mois** : le 28/12, commande dans le mois de décembre et livraison L2 en janvier, donc `estPontDeMois` est vrai et la marge de 25 % de la prévision du jour L2 reste la référence (c'est ce qui donne une réserve de 1 013 L pour le gazole dans le rejeu). Aucune règle de pont de mois n'est modifiée.
- **Plafond de surstock** : inchangé. Le volume de pont ne peut pas faire dépasser 20 jours de ventes après réception ni la capacité disponible de la cuve ni 36 000 L par camion. Si le besoin dépasse ces limites, le moteur garde son chemin « insuffisant même optimisé » et la carte le dit, sans arrondir à la hausse pour faire joli.
- **Complétion « camion complet »** : inchangée, appliquée après le besoin de pont.

### 3.4 Rejeu du 28/12, avant et après (Station A, données fictives)

Rejeu fait hors dépôt avec un script jetable qui charge les fichiers réels du moteur (`nexus-carburant-moteur.js`, `nexus-carburant-commande-moteur.js`) et appelle `evaluerCarburant`, `evaluerScenarioCommande`, `construireEvaluationGlobale`. La règle « après » n'existe pas dans le dépôt : je l'ai calculée dans le script avec les mêmes fonctions et un livraison cible forcée au lundi 4 janvier. Entrées inventées : stock du lundi 28 au matin 20 000 L de gazole et 15 000 L de SP95 ; ventes de semaine environ 4 000 L et 3 000 L, samedi 3 000 L et 2 600 L, dimanche 2 200 L et 2 000 L ; configuration lundi à vendredi, heure limite 11:00, réserve de 2 jours (1 en fin de mois), camion de 10 000 à 36 000 L. La prévision du 1er janvier par le moteur est de 2 500 L de gazole et 2 200 L de SP95 (moyenne des jours fériés passés, « à confirmer »).

**Avant (règle actuelle)**

| Jour | État du moteur | Ce que dit la carte |
| --- | --- | --- |
| Lundi 28 | à anticiper | commande probable dans 2 j |
| Mardi 29 | à anticiper | commande probable dans 1 j |
| Mercredi 30 | moment idéal | action « simuler », aucun volume : la livraison du jeudi garde le stock au-dessus de la réserve, le besoin du pont n'est pas chiffré |
| Jeudi 31 | sécurité | 9 000 L de gazole et 8 000 L de SP95, livraison lundi 4 |

Si la commande est faite le jeudi 31 (fermeture du 1er janvier saisie, donc ventes nulles ce jour), les stocks de fin de journée sont : vendredi 1er 4 100 et 3 100 L ; samedi 2 : 1 100 et 500 L ; **dimanche 3 : moins 1 100 et moins 1 500 L, soit une rupture**. C'est le constat de Guardian (stock épuisé autour du samedi 2).

**Après (règle proposée, fermeture du 1er janvier saisie)**

| Jour | État | Commande conseillée |
| --- | --- | --- |
| Lundi 28 | à anticiper | rien ; la carte annonce « Dernier créneau avant lundi 4 : commander au plus tard mercredi 30 avant 11 h, conseillé mardi 29 » |
| Mardi 29 | moment idéal | gazole 7 000 L (besoin 6 663 L), SP95 6 000 L (besoin 5 813 L), livraison mercredi 30 |
| Mercredi 30 | moment idéal si le mardi a été manqué | même besoin calculé un jour plus tard : 7 000 L et 6 000 L, livraison jeudi 31 |

Stocks de fin de journée avec la commande du mardi (livrée le mercredi 30) : mercredi 15 100 et 12 100 L ; jeudi 11 100 et 9 100 L ; vendredi 1er 11 100 et 9 100 L ; samedi 8 100 et 6 500 L ; dimanche 5 900 et 4 500 L ; **lundi 4 (jour de livraison suivant, avant son camion) 1 900 et 1 500 L, au-dessus de la réserve de 1 013 et 763 L**. Aucune rupture.

Rattrapage : si la livraison du mercredi échoue, la commande du mercredi (7 000 L et 6 000 L, livraison jeudi 31) donne les mêmes stocks à partir du jeudi, et le stock du mercredi soir (8 100 et 6 100 L) reste positif. C'est la marge que la règle achète.

**Effet de la fermeture seule** : sans la saisie, la prévision du 1er janvier (2 500 et 2 200 L) fait monter le besoin de 2 500 et 2 200 L : gazole 9 163 L soit 10 000 L, SP95 8 013 L soit 9 000 L. La fermeture évite donc 3 000 L de gazole et 3 000 L de SP95 commandés pour rien.

**Coût de l'anticipation** : commander le mardi plutôt que le mercredi ajoute une journée de ventes à couvrir (environ 4 000 L et 3 000 L de ventes avant la livraison, absorbés par le volume de pont). Le stock après réception est de 19 000 L de gazole, soit environ 4,9 jours de ventes, loin du plafond de 20 jours et de la capacité de 40 000 L. Rien de surstocké.

## 4. Fermetures exceptionnelles

### 4.1 Ce qui change dans le calcul

Pendant une fermeture saisie pour la station :

- prévision de ventes de la journée : 0 L (méthode `fermeture`, confiance « déclarée »), pour tous les carburants ;
- le jour n'est ni un jour de commande ni un jour de livraison possible ;
- le jour est ignoré dans les moyennes d'historique (sinon un vendredi fermé à 0 L fausserait les moyennes des vendredis suivants, voir arbitrage 7).

Côté code, tel que livré : `evaluerCarburant`, `evaluerScenarioCommande`, `calculerFenetreLivraison`, `prevoirConsommationFenetre` et `besoinCouvrantLivraisonSuivante` reçoivent une liste facultative `joursFermesISO` ; les fermetures s'ajoutent aux fériés pour décider des jours de commande et de livraison, et un jour fermé vaut 0 L dans la prévision. Liste absente : comportement identique à aujourd'hui. Liste absente : comportement identique à aujourd'hui.

### 4.2 Où les ranger : une table dédiée, pas `inventaire_calendrier_site`

Guardian demande de réutiliser `inventaire_calendrier_site` avec un type `fermeture` si la structure et la RLS le permettent. **Je recommande de ne pas le faire**, pour trois raisons vérifiées dans le dépôt :

1. La structure le permet, mais il faudrait élargir le CHECK `type = any (array['vacances','ferie'])` d'une table que lit l'inventaire figé. Rien d'interdit en soi, mais c'est un changement de contrat sur une table partagée.
2. **Un `fermeture` serait mal lu par l'inventaire.** `nexus-inventaire-production-donnees.js` lit toutes les lignes du jour (`select('*')`) puis retient `ferie` ou, à défaut, la première ligne ; `calculerRecommandationPreparation` range alors tout ce qui n'est pas `ferie` dans le contexte « vacances » (`nexus-inventaire-moteur.js` l.748 et l.749). Une fermeture du 1er janvier déclenchée pendant un jour déjà férié serait masquée, mais une fermeture de travaux un mardi ordinaire changerait la recommandation de production de ce jour en « vacances ». Paramètres Inventaire l'afficherait aussi « Vacances » (l.2126). Pour l'éviter il faudrait modifier l'inventaire, ce qui est exclu avant sa fin.
3. Une ligne par jour : une fermeture de 5 jours serait 5 lignes à saisir et à retirer, sans lien entre elles ni motif commun.

Table proposée, à décrire seulement : `station_fermetures` (id, site, date_debut, date_fin, motif parmi une liste courte, précision de 60 caractères au plus, created_by, created_at, annulee_le, annulee_par). Ajout seul : une fermeture ne se modifie pas, on l'annule (même modèle que `dates_courtes_rapprochements`).

Si Guardian préfère la réutilisation malgré tout, la seule voie propre est d'attendre la fin de l'inventaire pour que son code lise le type explicitement. Je ne la recommande pas.

### 4.3 Droits (à arbitrer par Guardian, rien n'est écrit)

- RLS activée et forcée. Lecture : employés du site, plus les gestionnaires et le créateur autorisé par `sites.acces_createur_autorise`, par la même formule que `inventaire_calendrier_site` (`site = current_employee_site_id()` ou `nexus_clients_lecture_ok(site)`). La carte Carburants lit sous la session de l'employé, elle doit donc voir les fermetures.
- Aucune politique d'écriture directe pour les rôles de l'application. `revoke all` puis `grant select` seul à `authenticated`.
- Deux fonctions `SECURITY INVOKER`, `search_path = public, pg_temp`, comme dans la migration des dates courtes : `carburant_fermeture_poser(p_debut, p_fin, p_motif, p_precision)` et `carburant_fermeture_annuler(p_id, p_motif)`. Chacune vérifie `auth.uid()`, vérifie le rôle côté serveur (manager, gérant, créateur, comme `dates_courtes_gestion()`), force `site = current_employee_site_id()`, refuse les dates passées, une période de plus de 31 jours et les chevauchements, et reste idempotente. Le grant d'exécution va à `authenticated` seul, après `revoke` de `public`, `anon` et `service_role`.
- Ainsi la saisie passe par une fonction, jamais par une écriture directe, et **aucun privilège nouveau n'est créé** : le contrôle de rôle est celui qui existe déjà. Le grant `INSERT` de la table est nécessaire à la fonction invoker et tombe sous la RLS, voir arbitrage 4.
- Écran : bloc « Fermetures exceptionnelles » dans la section Carburants de Paramètres Station, en frère du bloc « Jours d'ouverture » existant. Ce dernier alimente la page Objectifs par des dates récurrentes ; il n'est pas touché et je ne propose pas de les fusionner (arbitrage 6).

### 4.4 Les autres écrans

Aucun autre écran ne lit cette table, puisqu'elle est nouvelle. Ce que je vérifie : l'inventaire figé n'est ni lu pour modification ni touché, le marqueur calendrier de l'en-tête ne change pas (il lit `inventaire_calendrier_site`), Tempo non plus. Une fermeture n'apparaît donc ni dans le calendrier de Tempo ni dans le marqueur d'en-tête : c'est un manque assumé, à tracer comme suite possible (arbitrage 6), pas un oubli.

## 5. Le message sur la carte

Trois situations, vues dans la maquette.

1. **Ordinaire** : la carte actuelle ne change pas d'un mot.
2. **Dernier créneau avant un pont** : un badge « Dernier créneau avant lundi 4 janvier », la phrase de décision « Commander mardi 29 décembre avant 11 h », la ligne « Au plus tard mercredi 30 décembre avant 11 h. Livraison prévue mercredi 30 décembre (jeudi 31 si vous commandez mercredi) », les volumes par carburant, et une seule phrase de raison : « Aucune livraison possible du vendredi 1er au dimanche 3 janvier. Commander mardi laisse le créneau de mercredi en rattrapage. »
3. **Fermeture saisie** : même carte avec le bandeau « Fermeture saisie : vendredi 1er janvier, jour férié. Ventes prévues ce jour : 0 L. Aucune commande ni livraison ce jour. »

Règles de texte : des dates et des volumes, aucun mot d'urgence (« urgent », « critique ») que le moteur n'a pas établi, les mêmes libellés de dates que la carte actuelle (`formaterDateFrAvecJour`). Avant d'être « moment idéal » (lundi 28), l'information tient dans le bandeau « à anticiper » : « Dernier créneau avant lundi 4 : commander au plus tard mercredi 30 avant 11 h ».

## 6. Effets, sans rien ajouter

- **Notification de commande, Brief, Conseiller** : ils relisent l'évaluation par `calculerCandidatCommande` (un seul élément). L'état et les volumes changent le mardi 29 au lieu du mercredi 30 : le texte « Préparez la commande carburant : ... » sort un jour plus tôt, avec le volume du pont. Aucune notification nouvelle, aucun format changé. Un champ `avantPont` ajouté à l'évaluation n'est lu par personne tant que le code d'affichage ne le lit pas.
- **Pulse** : je n'ai trouvé aucune lecture de l'état de commande dans les sources de Pulse du dépôt (recherche sur `calculerCandidatCommande` et `evaluerCommandeCarburantSite`, qui ne remonte que le Brief, le Conseiller et les pages Carburants). DÉCLARÉ : à confirmer par Guardian si Pulse lit autrement.
- **Journal** : la table de journal des recommandations (`resoudreEntreeJournalRecommandation`) enregistre déjà l'état et les volumes ; les entrées gardent leur forme. Le Journal n'a pas de source « fermeture » : la création et l'annulation d'une fermeture seraient à tracer par l'historique de la table elle-même, sans nouvelle source dans le Journal (arbitrage 8).

## 7. Ce qui ne change pas

- le calcul de consommation en dehors des fermetures (moyennes, jour de semaine, atypiques, jours fériés) ;
- les seuils de sécurité ordinaires (2 jours, 1 jour en fin de mois, 5 jours de marge confortable) ;
- la logique camion plein et minimum camion (10 000 L, 36 000 L, arrondi 1 000 L, plafond de 20 jours) ;
- toutes les autres stations : tout est paramétré, `jours_sans_livraison_pont_min` absent veut dire règle éteinte, et une station sans fermeture saisie calcule comme aujourd'hui ;
- l'inventaire figé, Anomalies, Dates courtes et `nexus-lecture-code.js` : non lus pour modification, non touchés.

## 8. Épreuves prévues (non écrites)

Fichier prévu : `test_commande_carburant_ponts_<date>.js`, sur le modèle des épreuves du moteur, avec mutants (règle 12.10).

1. **Cas du 28/12** : créneau d\* = mercredi 30, d\_ant = mardi 29, durée sans livraison après jeudi 31 = 3, L2 = lundi 4. Le mardi 29 : « moment idéal », volumes 10 000 L et 9 000 L sans fermeture, 7 000 L et 6 000 L avec. Aucune rupture sur la trajectoire jusqu'au lundi 4.
2. **Semaine sans férié** : résultats strictement identiques à l'ancien moteur, comparés champ par champ sur 14 jours glissants (le vendredi donne 2 jours sans livraison, sous N).
3. **Fermeture d'un jour** (un mardi ordinaire) : prévision 0 L, jour ni commandable ni livrable, histoire des mêmes jours de semaine non faussée.
4. **Fermeture le jour de livraison prévu** : la livraison glisse au créneau suivant, d\* et d\_ant sont recalculés, la carte nomme la nouvelle date.
5. **Paramètre absent** : règle éteinte, y compris avec un férié, résultat identique à l'ancien moteur.
6. **Besoin de pont nul** : stock confortable, l'état n'est pas forcé, aucun volume inventé.
7. **Plafonds** : besoin supérieur à la capacité ou à 36 000 L, le chemin « insuffisant même optimisé » est conservé.
8. **Pont de mois et fin de mois** : la réserve et la marge de 25 % se lisent à L2.
9. **Droits des fonctions** (dans l'épreuve SQL du lot, sur Test, sur GO) : refus pour un employé non gestionnaire, refus d'une autre station, refus des dates passées, idempotence.
10. **Garde de pages** : toute page qui charge le moteur passe à la nouvelle version du script (`?v=`), page figée non modifiée.

**Mutants** : N lu en jours calendaires (le vendredi devient un pont, l'épreuve 2 rougit) ; d\_ant calculé deux jours avant au lieu d'un ; fermeture oubliée dans l'ensemble des jours sans livraison ; fermeture non appliquée à la prévision (ventes de jour férié conservées) ; réserve lue à la date de commande au lieu de L2 ; besoin de pont forcé même quand il est nul ; fermeture comptée dans les moyennes d'historique ; chemin « paramètre absent » qui exécute la règle ; plafond de 36 000 L retiré.

## 9. La maquette

`docs/conception/maquettes/commande-carburant-ponts-2026-12-28.html`, générée par un script jetable hors dépôt. Quatre blocs par cadre : carte ordinaire, dernier créneau avant un pont, même cas avec fermeture saisie, écran de saisie des fermetures dans Paramètres Station. Quatre cadres : Nuit et Jour, 390 et 1 280 px. Composants et jetons relus dans la carte « Prochaine commande » de Carburants et le bloc « Jours d'ouverture » de Paramètres Station, jetons de `nexus-theme.js`.

Mesures faites en navigateur sans tête (Playwright) :

| Cadre | Cibles tactiles | Plus petite | Contraste minimal | Débordement |
| --- | --- | --- | --- | --- |
| Nuit 390 | 12 | 44 x 44 | 5,34 | non |
| Jour 390 | 12 | 44 x 44 | 5,59 | non |
| Nuit 1 280 | 12 | 44 x 44 | 5,34 | non |
| Jour 1 280 | 12 | 44 x 44 | 5,59 | non |

Ce sont des mesures de géométrie et de contraste, pas un avis sur l'apparence : je n'ai pas relu les captures à l'oeil dans cette PR. Le Jour utilise les teintes de texte foncées (jetons `*-text`) pour les badges.

## 10. Requêtes de structure pour Guardian (lecture seule, `pg_catalog`)

À lancer sur Production et sur Test, pas `information_schema` (il omet des droits). Aucune ne lit de donnée métier, sauf Q7 et Q8 qui sont marquées.

```sql
-- Q1 colonnes
select a.attnum, a.attname, format_type(a.atttypid, a.atttypmod) as type, a.attnotnull, pg_get_expr(d.adbin, d.adrelid) as defaut
from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
where a.attrelid = 'public.inventaire_calendrier_site'::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum;

-- Q2 contraintes, dont le CHECK sur type et l'unicité
select conname, contype, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.inventaire_calendrier_site'::regclass;

-- Q3 RLS et politiques
select relrowsecurity, relforcerowsecurity from pg_class where oid = 'public.inventaire_calendrier_site'::regclass;
select polname, polcmd, polroles::regrole[] as roles, pg_get_expr(polqual, polrelid) as using_expr, pg_get_expr(polwithcheck, polrelid) as check_expr
from pg_policy where polrelid = 'public.inventaire_calendrier_site'::regclass;

-- Q4 droits de table et de colonnes
select (aclexplode(relacl)).grantee::regrole as grantee, (aclexplode(relacl)).privilege_type as privilege
from pg_class where oid = 'public.inventaire_calendrier_site'::regclass;
select attname, attacl from pg_attribute where attrelid = 'public.inventaire_calendrier_site'::regclass and attacl is not null;

-- Q5 déclencheurs
select tgname, pg_get_triggerdef(oid) from pg_trigger where tgrelid = 'public.inventaire_calendrier_site'::regclass and not tgisinternal;

-- Q6 fonctions d'aide aux droits : SECURITY DEFINER ou non, search_path
select proname, prosecdef, proconfig from pg_proc
where pronamespace = 'public'::regnamespace and proname in ('nexus_clients_lecture_ok','nexus_clients_ecriture_ok','current_employee_role','current_employee_site_id','je_suis_createur');

-- Q7 (Test seulement) répartition des types, pour savoir si une valeur hors CHECK existe
select type, count(*) from public.inventaire_calendrier_site group by 1;

-- Q8 clés de configuration de commande (noms seulement, pas de valeur)
select s.site, jsonb_object_keys(s.carburant_commande_config) as cle from public.station_config s;

-- Q9 qui dépend de la table : vues, fonctions, politiques d'autres tables
select distinct c.relname as vue from pg_rewrite r join pg_depend d on d.objid = r.oid join pg_class c on c.oid = r.ev_class
where d.refobjid = 'public.inventaire_calendrier_site'::regclass and c.relname <> 'inventaire_calendrier_site';
select proname from pg_proc where pronamespace = 'public'::regnamespace and prosrc ilike '%inventaire_calendrier_site%';
```

## 11. Arbitrages restants, avec ma recommandation

1. **Valeur de N et sens du paramètre.** Je recommande N = 3 jours sans livraison (week-end ordinaire = 2, pont de trois jours = 3) pour le site pilote, par `jours_sans_livraison_pont_min`, absent veut dire éteint. À confirmer par Guardian et le gérant, vu la lecture « jours calendaires » du commentaire.
2. **Profondeur de l'anticipation.** Un jour de commande avant d\* (recommandé) ou deux. Un jour suffit à laisser un créneau de rattrapage ; deux immobilisent un jour de stock de plus.
3. **Où ranger les fermetures.** Table dédiée `station_fermetures` (recommandé, section 4.2) contre un nouveau type de `inventaire_calendrier_site` (déconseillé tant que l'inventaire n'est pas fini).
4. **Écriture de la table.** Fonctions seules, sans politique d'écriture directe (recommandé) ; décider si le grant `INSERT` reste nécessaire pour des fonctions invoker. Alternative : fonctions `SECURITY DEFINER` à garde de site, que je déconseille parce qu'elles créent un privilège que la RLS n'a pas.
5. **Qui saisit.** Manager et gérant, plus le créateur comme pour les dates courtes (recommandé), ou manager et gérant seulement.
6. **Périmètre.** Une fermeture n'apparaît pas dans Tempo, ni dans le marqueur d'en-tête, ni dans la prévision des Objectifs (qui garde ses `jours_fermes`). Je recommande de ne pas les fusionner dans ce lot et de noter la suite.
7. **Historique.** Exclure les jours fermés des moyennes d'historique (recommandé), faute de quoi un vendredi fermé à 0 L fausse les vendredis suivants. C'est un changement de calcul, limité aux jours fermés, à faire valider.
8. **Journal.** Aucune nouvelle source « fermeture » dans le Journal (recommandé) ; l'historique de la table suffit.
9. **Lendemain de fermeture.** Pas de rattrapage de ventes modélisé le jour de réouverture (recommandé : 0 invention, on corrige quand l'historique montrera l'effet).
10. **Dates passées.** Refuser la saisie d'une fermeture dans le passé (recommandé), pour ne pas réécrire un historique.

## 12. Plan du code à venir (non écrit)

Rien de ceci n'est écrit. À lancer après la fin de l'inventaire, sur GO du gérant.

- **Migration** `<horodatage>_station_fermetures.sql` : table, RLS forcée, `revoke all` puis `grant select`, deux fonctions invoker, commentaires, plus `retours/` correspondant. Garde de la migration sur l'ordre des horodatages et épreuve d'empreinte à relire (toute migration les rougit).
- **Moteur** `nexus-carburant-commande-moteur.js` : `creneauAvantPont`, paramètre `livraisonCibleISO`, listes facultatives `joursFermesISO`, champ `avantPont`. Version `?v=` relevée sur toutes les pages qui le chargent (Carburants Pilotage, Brief, Réception carburant, Conseiller et les autres pages listées par recherche).
- **Données** `nexus-carburant-commande-donnees-core.js` : chargeur des fermetures (même fenêtre que les fériés), filtrage de l'historique.
- **Affichage** `NEXUS-Carburants-Pilotage-v1.html` : bandeau et carte de la section 5.
- **Paramètres Station** : bloc « Fermetures exceptionnelles ».
- **Épreuves** : section 8, avec mutants, et banc de navigateur si une page change.
- **Hors périmètre** : inventaire figé, Anomalies, Dates courtes, `nexus-lecture-code.js`.
