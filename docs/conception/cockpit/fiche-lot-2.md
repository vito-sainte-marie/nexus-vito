# Fiche de conception : Cockpit, lot 2 (classement, lectures, ruptures, Dates courtes)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.2, sections 3, 5, 6, 7 et 11. Skill `nexus-design-experience` chargé. Établie le 14/12/2026 par CC à la demande de Guardian (409 7708131443), **documentation seulement : aucun code, aucune migration, aucun aperçu navigateur** (refusé dans ce fil : rien de ce qui suit n'a été vu ni mesuré dans un navigateur ; le décalage de mise en page et les durées réseau restent à la mesure de Guardian). Le code a été lu à la tête `54e2004a` de `production` (lot 1 entier fusionné : #579, #580, #582, #581).

Ce lot change **ce qui est lu et comment c'est classé**, pas l'apparence. Les valeurs affichées restent celles des moteurs, sauf trois changements voulus et annoncés : les ruptures réelles de stock deviennent visibles (c), trois alertes Dates courtes apparaissent (d), et quelques actions changent de rang ou de groupe selon la règle unique (a), chacune listée dans la PR qui la porte.

Règles de sécurité tenues par tout le lot : toute lecture nouvelle est filtrée par `SITE_ACTUEL` et porte sur une table sous RLS ou sur une fonction qui contrôle le site elle-même ; aucune fonction `SECURITY DEFINER` sans contrôle de site ; aucune migration sans GO écrit du gérant transmis par Guardian ; **aucune écriture à l'ouverture** (épreuve du lot 0 bis conservée) ; `test_cockpit_isolation_site_20261214.js` couvre chaque nouvel appel (il scanne `.from(` et `.rpc(` dans la page et les modules et exige un filtre de site ; chaque lecture nouvelle entre dans sa liste blanche commentée ou la PR est rouge).

## Les 11 points du référentiel (section 7)

1. **Utilisateur cible** : manager et gérant (garde `nexusRequireGestion` inchangée).
2. **Besoin principal** : que la première chose dite soit juste et à jour, et que la page s'ouvre vite : une seule règle de classement, moins de lectures, aucune urgence périmée, aucune alerte invisible.
3. **Trois informations à comprendre en premier** : (1) la première action (synthèse), (2) les urgences qualifiées, fraîches et bornées à trois, (3) le compte par groupe. Inchangé par rapport au lot 1 ; ce lot fiabilise le contenu.
4. **Actions possibles** : celles du lot 1. S'ajoutent des destinations déjà existantes : l'écran de stock pour une rupture réelle, la liste Dates courtes filtrée (périmés, date limite sous 14 jours), l'écran de relevé Dates courtes pour le contrôle. Aucune action d'écriture nouvelle ; « Décider une action » de Dates courtes reste désactivé jusqu'à son lot 6.
5. **Canevas** : celui du lot 1 (blocs A à E). Rien n'est ajouté à l'écran : de nouveaux candidats entrent dans les groupes existants, les urgences restent à trois cartes au plus.
6. **Composants réutilisés** : `NexusConseiller` (normaliseurs, `nexus-conseiller.js`), `NexusEtatsConseiller`, `NexusStock` (Stock Engine), `NexusConseillerStock`, `NexusConseillerDonnees`, `NexusRisquesDonnees`, `nexus-dates-courtes-liste.js` (horizons et groupes du CDC v4), cartes `.plan-card` et cartes d'urgence du lot 1b-bis. Un module nouveau : `nexus-conseiller-classement.js` (a), pur, sans lecture.
7. **Réservé aux détails** : la justification et la preuve de chaque alerte (date du relevé, source, nombre de produits), le détail des références en rupture, la liste Dates courtes derrière le lien.
8. **Premier écran à 375 × 812 et 1280 × 800** : celui du lot 1. Ce lot le garde court : trois urgences au plus, quel que soit le nombre de candidats.
9. **États** : par source, comme au lot 1. Le lot ajoute deux sources nommables, « Stock réel non lu » et « Dates courtes non lues », et corrige un manque : « Signaux de risque non lus » ne s'affiche jamais aujourd'hui (voir b, dette 1).
10. **Exceptions à la charte et leur raison** : aucune. Les urgences restent hors accordéon et non animées.
11. **Maquette** : aucune nouvelle maquette ; les cartes existent déjà. Un tableau de règles (a) tient lieu de spécification.

## (a) Règle unique de classement du Conseiller

### Ce que le code fait aujourd'hui

Le classement est **décidé à cinq endroits différents**, aucun ne connaît les autres :

1. **Rang par moteur, dans chaque normaliseur** (`nexus-conseiller.js`) : produits `RANG_PRODUIT`, `rang()` d'`NexusEtatsConseiller` (l. 697, 763 ; 0 pour « à agir », 2 sinon) ; caisse `RANG_CAISSE = { critique: 0, anomalie: 1 }` (l. 909, 921) ; rappel `enRetard ? 1 : 3` (l. 1020) ; stock par rayon `2` (l. 969) ; rupture réelle `1` et les deux autres règles de stock `2` (`nexus-conseiller-stock-v3.js`, l. 28, 41, 54) ; FDJ `RANG_FDJ` (l. 1054, 1058), coach `RANG_COACH` (l. 1083), commande carburant (l. 1115), Tempo, marge, scanner tarifaire : tous `2`. **Un rang n'est comparable qu'à l'intérieur de son moteur** : « 1 » veut dire « rappel en retard » ici, « rupture réelle » là.
2. **Ordre dans la liste** : `fusionnerEtSelectionner` (l. 1187) prend un candidat par moteur et par tour, le moteur au meilleur rang d'abord, puis `ordonnerPriorites` (l. 1163) mélange **à rang égal avec une graine du jour** (`genererGraineJour`, l. 1137). Cockpit l'appelle avec `n = total` (`NEXUS-Cockpit-v2.html` l. 796) : il ne sélectionne rien, il entrelace. L'ordre affiché dans un groupe est donc partiellement aléatoire (stable dans la journée, différent demain).
3. **Groupe** : `GROUPE_PAR_MOTEUR = { caisse: 'agir', stock: 'organiser', rappel: 'organiser', produits: 'developper' }` et `groupePlan` (Cockpit l. 892 à 893), `groupeSignal` (l. 907) ; les services ouverts (Organiser) et le bouclage et le succès (Suivre) sont comptés à part dans `repartition` (l. 933 et suivantes).
4. **Urgence** : le « périmètre provisoire » du lot 1, `planUrgent = estCaisseCritique || estRuptureStock` (l. 889 à 891), `signalUrgent = signalGraveAB && signalFrais` (l. 904 à 906, règle de fraîcheur de 30 jours du lot 1b-bis), `MAX_URGENCES = 3` (l. 908). `NexusEtatsConseiller.urgent(etat)` ne reconnaît que « à agir » et « critique » et **exclut par construction les états de stock** (`stock: true`, `nexus-etats-conseiller.js` l. 94 à 97), d'où le test par `ruleId` pour la rupture.
5. **Les autres pages décident encore à leur façon** : Pulse (`NEXUS-App-v1.html` l. 2464, `n = 3`), Brief (`NEXUS-Brief-v1.html` l. 1088, par secteur). Elles ne sont pas touchées par ce lot.

Normalisation des candidats (schéma commun `decision / pourquoi / impactAttendu / preuve / limites / cible / libelleAction / urgence / nature`, `nexus-conseiller.js` l. 734 à 1115) : **`caisse`** `normaliserCaissePersonne` (`v_caisse_ecart_a_traiter`), **`stock`** `normaliserStockRayon` (rayons) et `candidatDepuisEtat` (références, voir c), **`produits`** `normaliserProduit` (R2, R3, R4), **`rappel`** `normaliserRappel`, **risques** : pas normalisés, lus en lignes de signaux (`RISQUES_QUALIFIES_SITE`) avec leur propre grammaire (`niveau`, `niveau_confiance`, `derniere_detection_le`), **`dates_courtes`** : n'existe pas encore comme moteur.

### Proposition : une règle de paliers, un module, un tableau

Un module pur **`nexus-conseiller-classement.js`** (aucune lecture, aucune écriture, testable en VM comme `test_cockpit_1b_groupes`), une seule fonction `classer(candidat) -> { palier, groupe, ordre }`, pilotée par **un tableau de règles** lisible par le gérant, clé `moteur + ruleId (+ état ou niveau)`.

| Palier | Sens | Ce qui y entre (proposé) | Affichage |
|---|---|---|---|
| **P1, urgence qualifiée** | à traiter maintenant, la donnée est fraîche | caisse « critique » ; rupture réelle observée (c) ; signal anomalie ou risque avéré, confiance A ou B, dernière détection < 30 jours | hors accordéon, 3 cartes compactes au plus, puis « Voir les N autres urgences » (existant) |
| **P2, à traiter aujourd'hui** | dans Agir, sans être une urgence | caisse « à vérifier » ; signaux A ou B non graves ; produits périmés (d) | groupe Agir |
| **P3, à planifier** | dans Organiser ou Développer | comptages de rayon ; rappels (en retard avant les autres) ; services restés ouverts ; Dates courtes sous 14 jours et contrôle ancien (d) ; produits R2, R3, R4 | groupes Organiser et Développer |
| **P4, à suivre** | dans Suivre | signaux C et D ; signaux A ou B périmés (> 30 jours) ; évolution observée, succès, stock | groupe Suivre |

Ordre **dans** un palier : rang du tableau (pas celui du moteur), puis fraîcheur de la donnée (la plus récente d'abord), puis impact en euros décroissant, puis identifiant (ordre stable, **sans graine du jour pour P1 et P2** ; la rotation du jour ne subsiste, si le gérant la garde, que dans P3, voir question 2).

Ce que la règle unique **remplace** : `planUrgent`, `signalUrgent`, `groupePlan`, `groupeSignal`, `MAX_URGENCES` et l'appel à `fusionnerEtSelectionner` dans Cockpit ; les rangs des normaliseurs restent, mais ne servent plus qu'au départage final à l'intérieur d'un palier. **Un candidat dont le `ruleId` n'est pas dans le tableau tombe dans P4 (Suivre) avec un `console.warn`, et une épreuve rougit si un `ruleId` connu des normaliseurs manque au tableau** : on ne laisse plus un nouveau moteur choisir son groupe tout seul.

Ce qui reste décidé page par page tant que leur lot n'est pas ouvert : Pulse (3 candidats) et Brief (par secteur). Le module est conçu pour qu'ils l'adoptent plus tard sans changer de règle ; ce n'est pas dans le lot 2.

## (b) Dédoublonnage et performance

### Constat (lu dans le code ; Guardian a mesuré 44 requêtes, dont 18 sur `products` et 9 appels `stock_releves_derniers`)

La décomposition ci-dessous est **lue dans le code, pas mesurée par moi** (pas de navigateur). Un indice qu'elle est juste : 18 = 2 lectures de `products` × 9 requêtes, et 9 = une lecture paginée du RPC ; `fetchAllRowsParallele` (`nexus-conseiller-donnees.js` l. 61) envoie 1 requête puis des lots de 4 (1 + 4 + 4 = 9 pour une table de 8 001 à 9 000 lignes). **27 des 44 requêtes viennent donc de trois lectures paginées.**

| # | Lecture actuelle | Où | Requêtes | Cible |
|---|---|---|---|---|
| 1 | `products` complet, tri par période (candidats Produits) | `chargerProduitsLignes` l. 120 à 127, appelé en Cockpit l. 687, **sans** `partage` | 9 | **une seule lecture partagée** (`chargerProduitsPartage`, l. 86, déjà utilisée par Pulse) |
| 2 | `products` complet une seconde fois (ventes pour le stock par rayon) | `chargerCandidatsStock` l. 196 | 9 | supprimée : la lecture partagée (1) fournit les mêmes colonnes ; il faut y ajouter `prix_vente` (voir plus bas) |
| 3 | `stock_releves_derniers(p_site)` paginé | `chargerRelevesStock` l. 173 à 176 | 9 | voir « R-STOCK-RAYON » plus bas : 1 appel, ou 0 |
| 4 | `controles_stock` paginé | l. 198 | 1 ou plus | idem |
| 5 | `produits_appel` | l. 103 | 1 | inchangée (petite table) |
| 6 | `journal_decisions` paginé séquentiel | l. 137 à 139 | 1 ou plus | inchangée |
| 7 | `v_caisse_ecart_a_traiter` | l. 152 à 153 | 1 | inchangée |
| 8 | `rappels` | l. 209 à 210 | 1 | inchangée |
| 9 | `nexus_risk_signals` | `nexus-risques-donnees.js` l. 57 à 59, appelé Cockpit l. 792 | 1 | inchangée (une seule lecture : la ligne 1372 de la page n'est qu'un commentaire) |
| 10 | `nexus_stock_lire_etat` (Stock Engine) | `nexus-stock-moteur.js` l. 31, mémoire 15 s partagée | 1 | inchangée ; c'est la source de la rupture réelle (c) |
| 11 | `import_cadence_etat` | Cockpit l. 1252 | 1 | inchangée |
| 12 | `sites` : fuseau (mémorisé), nom d'entreprise | `nexus-auth.js` l. 943 (mémorisé), l. 173 ; Cockpit l. 1842 | 1 de trop | une seule lecture du nom (réutiliser celle de la garde) |
| 13 | `employees` relu | `nexus-auth.js` l. 116 ; `nexus-desktop.js` l. 419, 451, 826, 839 (barre de navigation) | jusqu'à 4 de trop | passer l'employé déjà lu ; **hors Cockpit, à proposer à part** |

Les lectures de la porte d'accès (`pointages`, `shifts`, `station_config`, `nexus-auth.js` l. 456 à 474, 592, 703, 743, 1018) et de la barre (`fdj_alertes`, `campagnes_nexus`, `campagne_achats_reglages`, `nexus-desktop.js` l. 421 à 459) font partie des 44 mais **ne sont pas des lectures du Cockpit** : je les liste pour mémoire, je ne les touche pas dans ce lot.

### Plan de réduction (sans migration)

1. **`products` lu une fois** (gain attendu : 9 requêtes). Passer `{ partage: true }` à `chargerProduitsBrut` et faire lire la lecture partagée par `chargerCandidatsStock`. La lecture partagée garde son contrat : colonnes en union, une promesse mémorisée par station et par page, **chaque lecteur projette ses colonnes** (`projeter`, l. 96). Il faut ajouter `prix_vente` à `COLONNES_PRODUITS_PARTAGEES` (l. 85) pour le stock ; cette colonne change la requête de Pulse (une colonne de plus, mêmes lignes). Épreuve : mêmes lignes, mêmes objets, avant et après (comme `test_stock_releves_derniers_equivalence_20261127.js`).
2. **Constat à vérifier avant d'optimiser le stock par rayon** : `nexus-stock.js` (chargé en tête de page) et `nexus-stock-moteur.js` (injecté par `nexus-auth.js` l. 86, sur Cockpit) **définissent tous deux `window.NexusStock`** (l. 180 et l. 125). Quand le moteur est chargé, `chargerCandidatsStock` appelle sa `calculerAnalyseStock` (qui attend des états du moteur, pas des relevés bruts) puis sa `calculerRisqueParRayon` (qui exige `comparaison_fiable === true`) : **d'après ma lecture, la liste de candidats « stock par rayon » est alors toujours vide**, alors que les lectures 2 à 4 (9 + 9 + 1 ou plus requêtes) sont bien envoyées. À confirmer par Guardian avec une trace réelle (nombre de candidats rendus par `chargerCandidatsStock` sur un site). Si c'est confirmé : supprimer ces lectures ne change aucune valeur affichée (gain attendu : 9 pour les relevés, 1 ou plus pour les contrôles, et la seconde lecture de `products` disparaît d'elle-même) ; la question produit « veut-on des comptages de rayon, et lesquels ? » est posée à Guardian (question 4), pas tranchée ici.
3. **Un seul appel du RPC `stock_releves_derniers` si on le garde** : il rend au plus deux relevés par article et par catégorie, donc plusieurs milliers de lignes ; la pagination de PostgREST (1 000 par page) fait les 9 appels. Sans migration, on ne peut pas réduire ; avec une migration (fonction agrégée par rayon, `security invoker`, filtrée par `p_site`), on tomberait à 1 appel. **Pas proposée dans ce lot** : elle exige un GO.
4. **Stock Engine déjà partagé** : `NexusStock.chargerEtat` mémorise 15 s ; le module de stock de la page et la rupture réelle (c) lisent la même réponse : 1 requête pour les deux.

Gain attendu, à confirmer par la trace de Guardian avant et après chaque incrément : de 44 à environ 35 avec le seul partage de `products` (2b-1), à environ 26 si le stock par rayon est retiré (2b-2). Je donne des ordres de grandeur, pas une promesse : le nombre de pages dépend de la taille réelle des tables.

### Dette nommée : `chargerSignauxSite` avale les erreurs

`nexus-risques-donnees.js` l. 64 : sur erreur, `chargerSignauxSite` écrit dans la console et **renvoie `[]`**. Cockpit l. 792 écrit `.catch(() => null)` puis `if (!Array.isArray(...)) SOURCES_NON_LUES.add('risques')` : cette branche **ne s'exécute donc jamais** (la fonction ne rejette jamais), et « Signaux de risque non lus » n'apparaît pas, ni la tuile, ni la synthèse. Une panne de lecture des signaux est présentée comme « aucun signal ». Proposition : option `{ signalerErreur: true }` (même contrat que les chargeurs du lot 0 bis, `erreurLecture`, `nexus-conseiller-donnees.js` l. 117), activée par Cockpit seulement ; Brief et Pulse gardent leur comportement tant qu'ils ne le demandent pas. Même dette pour `chargerJournalDecisions` (l. 139 : erreur avalée, `validees` vide, des actions déjà notées réapparaîtraient). À traiter en 2b, avec épreuve et mutant.

## (c) Brancher `R-STOCK-REEL-RUPTURE`

**Où est la source.** Le candidat est produit par `candidatDepuisEtat` dans `nexus-conseiller-stock-v3.js` (l. 19 à 33) : référence dont le stock de référence est de nature `reel` et la quantité ≤ 0, `ruleId: 'R-STOCK-REEL-RUPTURE'`, rang 1, état « 📦 RUPTURE OBSERVÉE », confiance A. Il lit les états du Stock Engine (`NexusStock.chargerEtat`, RPC `nexus_stock_lire_etat`, protégé par `nexus_site_autorise(p_site)` : la garde de site est dans la base, `20260904175723_verrouiller_rpc_stock_par_site.sql`).

**Pourquoi il n'arrive nulle part aujourd'hui.** Le module est chargé sur Cockpit (`nexus-auth.js` l. 88) et publie `NexusConseillerStock.chargerCandidats` et l'alias `NexusConseiller.chargerCandidatsStock` (l. 111 à 117), **mais `construirePlansAction` n'appelle ni l'un ni l'autre** : elle appelle `NexusConseillerDonnees.chargerCandidatsStock` (le stock par rayon, voir b). Le test du lot 1b prouve donc l'urgence sur un candidat fabriqué, pas sur la page.

**Comment il entre dans les urgences qualifiées (proposition).**
1. Une fonction de lecture seule `chargerCandidatsRuptureReelle(site)` dans `nexus-conseiller-donnees.js` : `NexusStock.chargerEtat(site)` (la réponse déjà en mémoire pour le module de stock : **0 requête de plus**), filtre les états à `candidatDepuisEtat(...).ruleId === 'R-STOCK-REEL-RUPTURE'`. On **n'appelle pas** `chargerCandidats` en entier : il charge aussi `nexus_stock_reappro_config` et, si le réappro est actif, relit `products` deux fois (`nexus-reappro-stock-v1.js` l. 40, 48, 63), ce qui annulerait le gain de (b).
2. Normalisation au schéma Cockpit, qui manque au candidat brut : `cible` (écran de stock à fixer, question 3), `libelleAction`, `urgence: 'Maintenant'`, `nature: 'Vérifier'`, `impactAttendu`, `preuve` (date et nature du comptage), `limites`.
3. Classement par la règle (a) : P1, **à condition qu'une règle de fraîcheur s'applique aussi** (un comptage vieux de plusieurs semaines n'est pas une urgence, comme les signaux). Sans elle, 18 ruptures réelles anciennes recréeraient le bloc de 2 530 px du lot 1b. Question 3.
4. Source nommée : « Stock réel non lu » si le Stock Engine échoue, au lieu de l'état vide actuel.
5. Compte et synthèse : inchangés (une urgence est comptée une fois, dans Agir).

## (d) Les trois alertes Dates courtes (Cockpit seulement)

Décisions du gérant (409 7704567128, 7704501357) reprises du dépôt `DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214-request-1.md` (branche `handoff-continuite-20260920`). **Aucune alerte dans Pulse** (ni ligne dans « Mes priorités », ni compteur) ; l'épreuve « aucune alerte Dates courtes dans Pulse » est reprise telle quelle.

| Alerte | Règle | Groupe | Libellé |
|---|---|---|---|
| **Périmés** | au moins un produit dont la date limite est dépassée dans le dernier relevé ; indépendante du délai de contrôle | Agir | « N produits périmés à retirer ou vérifier » ; si le relevé a plus de 7 jours : « présence à vérifier », jamais une demande de retrait |
| **Date limite proche** | date limite dans 14 jours ou moins, **périmés exclus** (de 0 à 14 jours) | Organiser | « N produits arrivent à date limite d'ici 14 jours », avec la date la plus proche ; même règle des 7 jours |
| **Contrôle ancien** | aucune tournée terminée depuis 15 jours | Organiser | « Dernier contrôle des dates courtes le JJ/MM : à refaire » |

**Source et module.** Une seule fonction, `chargerAlertesDatesCourtes(client, siteId)`, en **lecture seule**, dans un module de données Dates courtes (nouveau, `nexus-dates-courtes-donnees.js`), qui rend les trois candidats déjà normalisés (`moteur: 'dates_courtes'`, `ruleId` propres, `cible` vers `NEXUS-Dates-Courtes-v1.html` filtrée, source et date du relevé affichées). Les bords sont ceux de la demande : 14 et 15 jours, périmés exclus de l'alerte à 14 jours.

Deux lectures :
- **Produits** : le RPC existant `dates_courtes_prevention_pertes()` (`20261122120000_dates_courtes_lot5.sql` l. 127). Il est `SECURITY DEFINER` mais **dérive le site de l'appelant (`auth.uid()` puis `employees`) et refuse hors gestion** (`dates_courtes_gestion()`, l. 133 à 138) : il ne prend aucun site en argument, donc le test d'isolation le range en « site dérivé du compte ». Il rend `jours_restants`, `age_jours`, `dernier_releve` par article. **Limite** : il calcule aussi prix, valeurs et démarques, il est lourd, et fixe le fuseau `America/Martinique` en dur (l. 140), alors que Cockpit lit `sites.timezone`. C'est acceptable pour un premier incrément (aucune migration), pas pour un appel à chaque ouverture si la mesure le montre coûteux.
- **Contrôle** : lecture directe de `dates_courtes_tournees` filtrée `.eq('site', SITE_ACTUEL)`, `terminee_le` le plus récent, hors état `ANNULEE` (RLS `lecture_meme_site`, `20261121120000_dates_courtes_lot1.sql` l. 539). Colonnes lues : `etat, terminee_le`. Question 6 : ce que « terminée » veut dire.
- **Variante légère, avec migration** : un RPC `dates_courtes_alertes_cockpit()` `SECURITY INVOKER`, site via `current_employee_site_id()` (comme `dates_courtes_suivi_controles`, `20261123140000_dates_courtes_lot3_suivi.sql` l. 8 à 17), qui ne rend que les trois nombres, la date la plus proche et la date du dernier contrôle. **Migration revue, sans privilège nouveau, uniquement après GO.** Proposée en 2e, pas en 2d.

## Incréments, branches et ordre

Un lot actif à la fois, une PR par incrément, brouillon, base `production`, CI verte avant annonce. Chaque incrément garde l'épreuve d'isolation du lot 1 verte et y inscrit ses lectures.

| Incrément | Branche | Contenu | Migration |
|---|---|---|---|
| **2a, règle de classement** | `claude/cockpit-2a-classement` | module `nexus-conseiller-classement.js`, tableau de règles, paliers P1 à P4, tri stable, remplace `planUrgent` / `signalUrgent` / `groupePlan` / `groupeSignal`, épreuve d'exhaustivité des `ruleId`, valeurs inchangées sauf reclassements listés | non |
| **2b, lectures** | `claude/cockpit-2b-lectures` | 2b-1 `products` partagé (−9) ; 2b-2 stock par rayon (retrait ou rebranchement selon la question 4) ; erreurs nommées pour les signaux et le journal ; un seul nom d'entreprise ; trace avant et après de Guardian | non |
| **2c, rupture réelle** | `claude/cockpit-2c-rupture-stock` | `chargerCandidatsRuptureReelle`, normalisation, fraîcheur, source nommée | non |
| **2d, Dates courtes** | `claude/cockpit-2d-dates-courtes` | module de données, fonction unique, trois alertes, libellés, aucune alerte Pulse | non (RPC existant) |
| **2e, RPC légère (facultatif)** | `claude/cockpit-2e-dates-courtes-rpc` | RPC en lecture seule, plus rapide | **oui, GO requis** |

Ordre : 2a, puis 2b, 2c, 2d. 2a d'abord parce que 2c et 2d entrent par ses paliers ; 2b est indépendant et peut passer avant si Guardian préfère gagner du temps sur le chargement.

## Épreuves prévues

- **2a** : chaque `ruleId` produit par un normaliseur est dans le tableau ; un `ruleId` inconnu tombe en P4 avec avertissement ; matrice complète moteur × état × palier × groupe ; ordre stable et indépendant de la graine en P1 et P2 ; J-29 et J-31 conservés ; 4 urgences = 3 cartes + « Voir 1 autre urgence » conservés ; le compte de la synthèse égale celui des urgences affichées ; mutants sur chaque ligne du tableau.
- **2b** : deux lecteurs de `products` obtiennent les mêmes lignes qu'avant (équivalence) ; **une seule requête `products`** par ouverture dans le banc ; chaque erreur de lecture nomme sa source (« Signaux non lus », « Journal non lu ») au lieu de rendre une liste vide ; Brief et Pulse inchangés quand ils n'activent pas l'option ; isolation : les lectures retirées disparaissent de la liste blanche, la lecture partagée reste filtrée par site.
- **2c** : `quantité ≤ 0` et nature `reel` : rupture ; `theorique` : jamais une rupture ; comptage périmé hors urgences ; aucun appel au réappro ; « Stock réel non lu » sur panne du moteur ; mutant « rupture théorique traitée comme réelle ».
- **2d** : bords à 13, 14 et 15 jours, périmés exclus de l'alerte à 14 jours, relevé de 7 et 8 jours (« présence à vérifier »), contrôle à 14 et 15 jours, tournée annulée non comptée, aucune alerte Dates courtes dans Pulse (la page et ses modules ne mentionnent pas le moteur), même texte à l'identique, lecture seule (aucun `.insert`, `.update`, `.upsert`, `.delete`), site dérivé du compte ou filtré par `SITE_ACTUEL`.
- **Toujours** : isolation par site (`test_cockpit_isolation_site_20261214.js`), aucune écriture à l'ouverture (`test_cockpit_lot0bis_20261214.js`), jetons seulement (`test_charte_interface.js`), `?v=` relevés, rejeu dans l'arbre construit, suite complète sous verrou (seuls les 11 rouges connus).

## Questions ouvertes pour Guardian

1. **Paliers** : les quatre paliers P1 à P4 du tableau (a) conviennent-ils ? En particulier, **les produits périmés sont-ils une urgence qualifiée (P1) ou « Agir » sans urgence (P2)** ? La demande dit « Agir » ; je les mets en P2 pour ne pas surcharger les urgences.
2. **Rotation du jour** : garde-t-on le mélange à graine à rang égal, ou un ordre stable partout ? Je propose stable en P1 et P2 (une urgence ne doit pas changer de place d'un jour à l'autre sans raison) et, si vous y tenez, la rotation en P3 seulement.
3. **Rupture réelle** : (i) une carte par référence ou **une carte agrégée** « N références en rupture observée » avec le détail dépliable ; (ii) quelle fraîcheur du comptage pour entrer en P1 (30 jours comme les signaux, ou plus court) ; (iii) quel écran reçoit le lien (Scanner Stock, Stock localisé, Inventaire) ; (iv) périmètre : références actives seulement (défaut du moteur), hors produits non rayon ?
4. **Stock par rayon** : si votre trace confirme que `chargerCandidatsStock` rend une liste vide, supprime-t-on ces lectures (9 + 1 ou plus requêtes, aucune valeur affichée ne change) ou rebranche-t-on les comptages de rayon sur le Stock Engine ? Je recommande de les retirer et de rouvrir le besoin à part si le manager le réclame.
5. **`products`** : on se limite au partage d'une lecture complète (sûr, 9 requêtes de moins) ou on vise aussi la réduction de la lecture elle-même (filtrer côté serveur sur les périodes utiles, ce qui change la requête et demande une preuve d'équivalence) ?
6. **Dates courtes** : (i) RPC existant en premier (sans migration, lourd) puis RPC légère après GO, ou tout de suite la RPC légère ; (ii) « tournée terminée » = `terminee_le` renseigné et état différent de `ANNULEE` (donc `TERMINEE_A_CERTIFIER`, `CERTIFIEE`, `CORRECTION_DEMANDEE`) ? (iii) le seuil de 7 jours se lit sur le relevé de chaque produit (`age_jours`) ou sur le dernier relevé global ; (iv) le fuseau `America/Martinique` en dur dans le RPC est-il acceptable pour ce lot ? (v) le rappel daté avant chaque passation reste **non codé** tant que le gérant n'a pas répondu.
7. **Signaux et journal en erreur** : option activée seulement pour Cockpit (proposé) ou comportement changé aussi pour Brief et Pulse dans un lot à part ?
8. **Hauteur des urgences** : le repère de la dernière visite (lot 1c) reste tel quel ; la mesure de Guardian doit confirmer les 112 px par carte compacte avant d'être figés.

## Ce que je ne peux pas faire

Aucun aperçu navigateur ni trace réseau dans ce fil : je n'ai **ni vu** ni **mesuré** le rendu, les 44 requêtes, leur durée ou le nombre réel de pages de `products` ; la décomposition de (b) est lue dans le code et recoupée avec vos chiffres (18 et 9), et le constat « stock par rayon toujours vide » est une **lecture de code à confirmer**, pas une mesure. Aucune lecture Production (sans GO ni filtre de site), aucune migration, aucune fusion, aucun déploiement. Aucun commentaire sur #409 : je rends compte au coordinateur.
