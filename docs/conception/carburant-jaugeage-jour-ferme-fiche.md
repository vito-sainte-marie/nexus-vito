# CARBURANT-JAUGEAGE-JOUR-FERME : fiche de conception (30/12/2026)

Fiche et maquette SEULEMENT. Aucun code, aucune migration écrite, aucune lecture de Production, aucun outil Supabase, aucune page gelée. **Arbitrage du gérant reçu (Guardian 8198636732) : option (a) retenue, valeur dérivée, rien d'enregistré.** Le « go code » reste à confirmer : pas de code tant que le gérant n'a pas dit à quoi il s'applique. Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3. Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session : je ne l'ai pas appliqué.

Demande du gérant (Guardian 8196649448) : « Si le 1er est un jour non travaillé, le jaugeage du 2 au matin doit aussi être renseigné automatiquement pour le 1er, puisqu'il n'y a aucune vente ce jour-là. »

Le moteur de commande et la règle des ponts ne sont pas touchés (l'agent des données traite DIR-4b).

## 0. Fiche courte (gabarit de la section 7)

1. Utilisateur cible : manager et gérant (page Carburants Performance). Le pompiste n'est concerné que par l'absence de relance un jour fermé.
2. Besoin principal : ne plus voir « 1 jaugeage en attente » pour un jour où la station n'a rien vendu, et lire quand même un niveau pour ce jour.
3. Trois informations à comprendre en premier : le jour est non travaillé ; le niveau affiché vient du relevé du lendemain matin (jour, heure) ; il n'y a eu aucune vente ce jour. L'écart se lit une seule fois, le lendemain.
4. Actions possibles : ouvrir le relevé du lendemain (lien réel vers `NEXUS-Carburants-v1.html?date=`), annuler la fermeture si elle est fausse (Paramètres station).
5. Canevas : cartes existantes de Carburants Performance ; blocs retenus : la puce de rattrapage et la carte du jour, avec un bandeau d'explication ; aucun bloc nouveau.
6. Composants réutilisés : `a-traiter`, `rattrapage-chip`, carte par carburant, mêmes jetons.
7. Réservé aux détails : la règle de dérivation, ses sources de fermeture et ses garde-fous (ce document).
8. Premier écran à 375 et 1 280 px : le bandeau « Jour non travaillé : niveau repris du relevé du 02/01 à 06:10 », les trois niveaux, « aucune vente ce jour ».
9. États : dérivé ; en attente du relevé du lendemain ; ventes ou livraison malgré la fermeture (rien dérivé, l'écran le dit) ; erreur de lecture (comportement actuel conservé).
10. Exceptions à la charte : aucune.
11. Maquette : `docs/conception/maquettes/carburant-jaugeage-jour-ferme-2026-12-30.html`.

## 1. Constat en lecture sur `production` (au `f9d383d2`)

Convention de base, lue dans `nexus-carburant-donnees.js` l.318 à 330 et 396 : un relevé du jour D est le stock à l'OUVERTURE de D ; les ventes comptées entre deux relevés vont de l'ancre incluse au jour cible exclu. Donc le niveau d'ouverture du 01/01 est celui du 02/01, diminué des ventes et augmenté des livraisons du 01/01. Sans vente ni livraison le 01/01, les deux niveaux sont égaux : c'est exactement ce que demande le gérant.

| Partie de Carburants Performance | Ce qu'elle fait aujourd'hui d'un jour sans relevé ou fermé | Source de fermeture lue | Lignes |
| --- | --- | --- | --- |
| « N jaugeages en attente » (puces de rattrapage) | Liste tout jour des 14 derniers jours (avant le premier relevé : jamais) sans ligne `carburant_releves`. Un jour fermé y figure, comme un oubli. | AUCUNE | `nexus-carburant-donnees.js` l.638 à 662 ; affichage `NEXUS-Carburants-Pilotage-v1.html` l.1599 à 1615 |
| Contrôle du jour (écart, théorique) | Ne lit jamais une fermeture. Pour une date sans relevé, la borne de fin de fenêtre est « maintenant » (l.396). Un jour fermé d'aujourd'hui n'a pas de relevé du jour : « jaugeage du jour non fait ». | AUCUNE | `nexus-carburant-donnees.js` l.299 à 560 |
| Écart du lendemain d'un jour fermé | Déjà juste : la fenêtre de ventes court de l'ancre incluse au jour cible exclu, le jour fermé n'a aucune ligne `audits_caisse`, il ajoute 0. Le trou ne fausse pas l'écart. | AUCUNE (inutile) | l.329 à 400 |
| Historique des relevés | Une ligne par relevé existant : un jour fermé n'y figure pas. | AUCUNE | l.1046 à 1075 |
| Moyenne vendue (base de l'autonomie) | Moyenne sur les jours qui ont une ligne de ventes, « jamais diluée » : un jour fermé sans ligne ne compte pas. Un jour fermé qui aurait une ligne à 0 L compterait comme 0. | AUCUNE | l.604 à 628 |
| Accueil, « jaugeage du jour fait » | Fait = statut fait ou impossible, ou relevé du jour. Un jour fermé reste « à faire » pour un pompiste en service. | AUCUNE | `nexus-carburant-donnees.js` l.818 ; `NEXUS-App-v1.html` l.3313 |
| « Jours en baisse » | Écarte les jours fermés de la référence ; affiche le motif. | `station_config.jours_fermes` (dates récurrentes `MM-JJ`) | `nexus-carburant-jours-baisse-vue.js` l.43 à 51 (fonction), l.72 (lecture), l.93 (`joursFermes`) ; `nexus-carburant-jours-baisse.js` l.73, 89, 94 |
| Moteur de commande carburant | Lit les fermetures à venir, jusqu'à 31 jours passés en lecture seule. | `station_fermetures` (motif `ferie` = « Jour non travaillé », `travaux`, `inventaire`, `autre`) | `nexus-carburant-commande-donnees-core.js` l.89 à 120, 617, 729, 831, 895 |
| Saisie des deux sources | Fermetures : poser et annuler, manager et gérant, passé jusqu'à 31 jours. `jours_fermes` : liste récurrente annuelle, une date « 01-01 » vaut chaque année. | les deux | `NEXUS-Parametres-Station-v1.html` l.746 à 763 et 2735 à 2769 (fermetures) ; l.581 et 2577 à 2633 (`jours_fermes`) ; migration `20261228160000_station_fermetures.sql` |

**Double source confirmée par les lignes** : « Jours en baisse » ne lit QUE `jours_fermes` ; le moteur de commande ne lit QUE `station_fermetures` ; les jaugeages en attente et le contrôle du jour ne lisent AUCUNE des deux. Une fermeture posée dans l'une n'existe pas pour l'autre. Le motif « Jour non travaillé » existe seulement dans `station_fermetures` (`ferie`).

**Doctrine déjà écrite dans le code** : quand un jaugeage est impossible, `enregistrerJaugeageImpossible` « n'écrit JAMAIS de valeur dans `carburant_releves` (Article 5, jamais une fausse précision) » et pose seulement un statut (`nexus-carburant-donnees.js` l.1022 à 1034). Un relevé est une mesure physique ; le recalcul en cascade « ne réécrit JAMAIS `carburant_releves` pour un autre jour que celui corrigé » (`NEXUS-Carburants-v1.html` l.811 à 830).

## 2. Deux options

### Option (a), RETENUE par le gérant : valeur DÉRIVÉE, rien d'enregistré

**Texte exact et emplacement (décidé).** Sur la carte du jour fermé de Carburants Performance, et sur la fiche du jour dans `NEXUS-Carburants-v1.html?date=`, un bandeau en tête de carte : « **Jour non travaillé : niveau repris du relevé du 02/01 à 06:10** » (jour et heure du relevé du lendemain, heure de la station ; sans zéro initial de jour si la page l'écrit ainsi ailleurs). Pour chaque carburant : la ligne « Niveau » reprend la valeur du relevé du lendemain ; la ligne « Ventes du jour » porte « **aucune vente ce jour** » ; il n'y a NI ligne « Écart » NI statut. Le jour sort de la liste « N jaugeages en attente ». L'écart de la période se lit une seule fois, sur le relevé du lendemain (carte du 02/01).


La page calcule, pour un jour fermé, le niveau du relevé du lendemain et l'affiche avec le bandeau ci-dessus. L'écart reste calculé par le MÊME moteur (`calculerCarburant`) sur le relevé du lendemain, et n'est montré que là. Aucune ligne n'est créée. Une fonction pure unique (nouveau fichier, à écrire au lot de code) prend les faits déjà lus et rend un état parmi `derive`, `attente_releve`, `refus_activite`, `non_ferme`.

Règle de décision (prototype dans le générateur de la maquette) :

| Jour fermé ? | Ventes ou livraison ce jour ? | Relevé du lendemain ? | État | Affichage |
| --- | --- | --- | --- | --- |
| non | sans objet | sans objet | `non_ferme` | comportement actuel, inchangé |
| oui | oui | sans objet | `refus_activite` | rien dérivé, alerte « ventes enregistrées un jour non travaillé » |
| oui | non | non | `attente_releve` | « le niveau sera repris du relevé du 02/01, pas encore saisi » ; le jour reste « en attente » |
| oui | non | oui | `derive` | niveau repris, « aucune vente ce jour », aucun écart ; le jour sort des jaugeages en attente |

### Option (b), ÉCARTÉE par le gérant : LIGNE DE JAUGEAGE ENREGISTRÉE pour le jour fermé

Raison de l'écart : une ligne copiée devient une ancre de calcul, exige une migration et ne suit pas un relevé corrigé ensuite (détail ci-dessous). Elle reste décrite pour mémoire.

Une ligne `carburant_releves` du 01/01 est écrite (origine, auteur, motif). Ce que la lecture du dépôt montre :

- la colonne `origine` a une contrainte `CHECK (origine IN ('manager', 'terrain_pompiste', 'reception_livraison'))` sur `carburant_releves` ET `carburant_releve_versions` (migration `20260821191944_pont_reception_carburant_releves.sql` l.8 à 14) : une origine « jour_non_travaille » exige une MIGRATION. C'est une question pour le gérant, pas une décision ;
- une ligne `carburant_releves` est une ancre de calcul pour tout le reste : écart, commande, autonomie, point zéro, réception. 26 occurrences dans `nexus-carburant-donnees.js`, 16 dans `NEXUS-Carburants-v1.html`, 10 dans Pilotage, plus le moteur, le Brief, le rapport de direction, la réception et les lectures partagées. Une ligne copiée du lendemain deviendrait l'ancre du 02/01 : le jour même qui a fourni la valeur, donc un écart du 02/01 égal à zéro par construction, et l'écart réel de la veille déplacé sur le 01/01. Pour l'éviter il faudrait qu'AUCUN lecteur ne la prenne pour une mesure : une exclusion à ajouter dans chacun des lecteurs ;
- le relevé du 02/01 corrigé ensuite : la cascade ne touche jamais les relevés d'un autre jour. La ligne du 01/01 resterait à l'ancienne valeur, fausse, tant qu'une seconde mécanique ne la réécrit pas, ce qui contredit la règle citée plus haut ;
- une ligne `carburant_releves` ne se supprime pas : aucune politique DELETE dans les migrations du dépôt (insertion et modification seulement, manager et gérant du site, `20260811015350_creer_carburant_releves.sql`). Annuler une fermeture ne retirerait donc pas la ligne ; une fonction d'annulation serait à écrire. Si la base diffère du dépôt, c'est à vérifier : je n'ai lu aucune base.

### Effets comparés

| Sujet | (a) dérivée | (b) enregistrée |
| --- | --- | --- |
| Écart de stock | Inchangé pour le 02/01, qui le montre seul. Le 01/01 ne montre aucun écart (« aucune vente ce jour ») : jamais deux écarts à lire, jamais compté deux fois. | L'écart de la veille migre sur le 01/01 ; celui du 02/01 devient 0 par construction, sauf exclusion de la ligne comme ancre. |
| Contrôle du jour | Aujourd'hui = jour fermé : le relevé du lendemain n'existe pas encore, on affiche « en attente ». Rien d'écrit. | Il faudrait écrire une ligne sans mesure à l'ouverture d'un jour que personne n'a mesuré. |
| Autonomie | Inchangée (stock et moyenne inchangés). | Peut changer si la ligne devient « dernier niveau connu » à un autre instant. |
| Moyenne vendue | Inchangée : le jour fermé n'a pas de ligne de ventes ; la mention « aucune vente ce jour » n'entre JAMAIS dans la moyenne comme un 0 (épreuve T9). | Même règle à imposer au lecteur. |
| Commande | Inchangée, le moteur n'est pas touché. | La ligne pourrait être prise pour « dernier jaugeage fiable » avec un instant qui n'est pas une mesure. |
| Rapprochement (`carburant_controles`) | Aucun contrôle écrit pour le 01/01. | Un contrôle serait écrit et recalculé en cascade. |
| Droits de voir | Ceux qui lisent déjà les relevés et les fermetures : employés du site (et gestionnaires habilités). | Ceux du relevé. |
| Droits d'annuler | Annuler la fermeture (`carburant_fermeture_annuler`, manager et gérant, motif de 3 à 60 caractères) : la dérivation disparaît seule. Une fermeture venue de `jours_fermes` s'enlève dans Paramètres station. | Manager et gérant pour modifier ; aucune suppression prévue. |
| Relevé du 02/01 corrigé | La valeur affichée suit aussitôt, rien à recalculer. | La ligne du 01/01 devient fausse sans mécanique supplémentaire. |
| Migration | Aucune. | Oui (origine, et un moyen d'annuler). |
| Traçabilité | La page dit d'où vient le niveau (jour et heure du relevé) et quelle fermeture s'applique. | Origine, auteur et motif dans la ligne. |

Ce qui dépend de la base et que je n'ai pas prouvé : les politiques réelles de `audits_caisse`, `station_config` (lecture de `jours_fermes` par un pompiste), et l'éventuelle présence d'une politique DELETE sur `carburant_releves`.

### Recommandation, suivie par le gérant

Option (a). Elle donne au gérant ce qu'il demande (le 01/01 est renseigné, plus « en attente », niveau lisible) sans créer de fausse mesure, sans migration, sans toucher une ancre de calcul ni le moteur de commande, et elle suit seule une correction du relevé du 02/01. L'option (b) ne se justifierait que si le gérant veut une ligne comptable qu'un autre écran peut interroger : elle exige alors une migration, une exclusion dans tous les lecteurs de relevés et une mécanique de réécriture.

## 3. Cas limites

| Cas | Comportement proposé |
| --- | --- |
| Plusieurs jours fermés d'affilée (01/01 et 02/01, relevé le 03/01) | Chacun reprend le niveau du premier relevé qui SUIT la suite de jours fermés (03/01) ; le bandeau le dit pour chaque jour. Pas de chaînage de valeurs dérivées. Plafond : la fermeture posée au plus 31 jours, comme la règle existante. |
| Fermeture saisie après coup | La dérivation est calculée à chaque affichage : le jour sort de la liste des jaugeages en attente dès que la fermeture existe. La fermeture se pose jusqu'à 31 jours en arrière (`date_trop_ancienne` au-delà) : plus ancien, le jour reste « en attente » et c'est un choix à confirmer (Q4). |
| Relevé du lendemain absent | `attente_releve`, le jour reste en attente et le dit. Aujourd'hui = jour fermé : même état, car le relevé de demain n'existe pas. |
| Relevé du lendemain incohérent (niveau supérieur à la capacité, valeur vide pour un carburant, relevé marqué non fiable) | Ce carburant n'est pas dérivé (« non repris : relevé du 02/01 incomplet »), les autres le sont. Aucune valeur inventée. |
| Ventes (lignes `audits_caisse`) ou livraison (réception, relevé) enregistrées malgré la fermeture | `refus_activite` : rien n'est dérivé, l'écran signale « ventes enregistrées un jour non travaillé » avec le lien du relevé à saisir. C'est la protection contre une fermeture oubliée ou fausse. |
| Fermeture de motif `travaux`, `inventaire`, `autre` | Pas de dérivation tant que le gérant ne l'a pas décidé (Q2) : la station a pu vendre. |
| Fermeture lue seulement dans `jours_fermes` (`01-01` chaque année) | Dérivation permise si la garde « aucune vente ni livraison » est vraie ; sinon `refus_activite`. Une date récurrente ne s'annule pas pour une seule année : c'est la limite de cette source. |
| Point zéro certifié le jour fermé ou le lendemain | Pas de dérivation (le point zéro est une ancre à part) : le jour reste en attente. |
| Lecture d'une source en erreur | Repli : aucune dérivation, comportement actuel. Jamais d'exception. |

## 4. Tests prévus (listés, non écrits), un mutant chacun

| Id | Épreuve | Mutant |
| --- | --- | --- |
| T1 | Jour fermé, relevé du lendemain présent, aucune vente : état `derive`, niveaux égaux au relevé du lendemain, ventes 0 | niveau pris du relevé de la veille |
| T2 | L'écart du lendemain (moteur) couvre la fenêtre ancre incluse, jour cible exclu, jour fermé compris à 0 : même valeur avec ou sans la dérivation | ventes du jour fermé comptées deux fois |
| T3 | Ventes au jour fermé : `refus_activite`, aucune valeur | garde sur les ventes retirée |
| T4 | Livraison au jour fermé : `refus_activite` | garde sur la livraison retirée |
| T5 | Relevé du lendemain absent : `attente_releve`, le jour reste dans les jaugeages en attente | jour dérivé sans relevé |
| T6 | Plusieurs jours fermés : tous reprennent le premier relevé qui suit | chaînage d'un jour dérivé sur un autre |
| T7 | Source `station_fermetures` (motif `ferie`) reconnue | motif `ferie` oublié |
| T8 | Source `jours_fermes` reconnue (date `MM-JJ`), annuler la fermeture dans `station_fermetures` fait disparaître la dérivation | annulation ignorée |
| T9 | Le jour dérivé n'entre jamais dans la moyenne vendue ni dans l'autonomie | jour fermé ajouté à la moyenne comme un 0 |
| T10 | **Le 01/01 ne montre aucun écart ni statut, il porte « aucune vente ce jour » ; le 02/01 montre l'écart une seule fois ; un total d'écarts le compte une fois** | écart affiché aussi le 01/01 ; écart compté sur les deux jours ; mention « aucune vente ce jour » absente |
| T11 | Relevé du lendemain corrigé : la valeur dérivée suit, sans rien écrire | valeur mémorisée |
| T12 | Aucune écriture : aucun appel `insert`, `update`, `upsert`, `rpc` dans le chemin de dérivation | écriture ajoutée |
| T13 | Motifs `travaux`, `inventaire`, `autre` : pas de dérivation (selon Q2) | motif élargi |
| T14 | Relevé du lendemain incomplet : le carburant concerné n'est pas dérivé, les autres le sont | valeur vide traitée comme 0 |
| T15 | Source en erreur : comportement actuel, aucune exception | exception propagée |
| T16 | Texte exact du bandeau « Jour non travaillé : niveau repris du relevé du JJ/MM à HH:MM » (jour et heure du relevé du lendemain) et « aucune vente ce jour » ; aucun texte « vs », aucun « (s) » littéral, aucun caractère insécable dans le fichier | chaînes écrites à la main |
| T17 | Pages gelées intactes, moteur de commande et fichiers de la règle des ponts inchangés (empreinte) | fichier touché |

## 5. Maquette

`docs/conception/maquettes/carburant-jaugeage-jour-ferme-2026-12-30.html`, générée par `carburant-jaugeage-jour-ferme-generer.js` : les écarts et statuts sortent du vrai `NexusCarburantMoteur.calculerCarburant`, la règle de décision est un prototype. Station A (fictive), valeurs inventées, Nuit et Jour, 390 et 1 280 px, cas nominal et deux cas de refus. Régénérée après l'arbitrage du gérant : la carte du 01/01 porte le bandeau et « aucune vente ce jour » sans écart ni statut ; la carte du 02/01 montre l'écart une seule fois (-30, -30 et -10 L, calculés par le moteur). Mesuré (Chromium) : aucun débordement horizontal dans les huit cadres. Je ne juge pas l'apparence.

## 6. Contraintes tenues

Aucune page gelée, aucune migration écrite, Production non lue, aucun outil Supabase, moteur de commande et règle des ponts non touchés.

## 7. VÉRIFIÉ, DÉCLARÉ, non prouvé

**VÉRIFIÉ** (lecture du dépôt à `f9d383d2`, lignes citées en section 1) : les lectures de fermeture de « Jours en baisse » (`jours_fermes` seul) et du moteur de commande (`station_fermetures` seul) ; l'absence de toute lecture de fermeture dans les jaugeages en attente, le contrôle du jour et l'historique ; la convention « relevé = ouverture du jour » ; la contrainte `origine` ; l'absence de politique DELETE dans les migrations du dépôt ; les droits d'insertion et d'annulation des fermetures ; le calcul des écarts de la maquette par le moteur (écarts de -30, -30 et -10 L du 02/01).

**DÉCLARÉ** : le comportement des fonctions du moteur hors de ce que j'ai lu ; les droits côté base (RLS réelles) sont déduits des fichiers de migration, pas d'une lecture de la base.

**Non prouvé** : aucune exécution de la page ; aucun essai de la dérivation (c'est un prototype de maquette) ; le comportement réel de `audits_caisse` (peut-il porter une ligne à 0 L un jour fermé ?) ; les politiques de lecture de `station_config` pour un pompiste ; l'existence d'un DELETE en base ; l'impact sur le Brief, le rapport de direction et les lectures partagées, que je n'ai pas relus en détail et qui lisent aussi `carburant_releves`.

## 8. Questions : retenues, changées, restantes

- **Q1, RETENUE (gérant, Guardian 8198636732)** : option (a), valeur dérivée, rien d'enregistré. L'option (b) est écartée, raison en section 2.
- **Q2, retenue en attendant un avis contraire** : on ne dérive que pour le motif « Jour non travaillé » ; `travaux`, `inventaire` et `autre` ne dérivent pas.
- **Q3, retenue en attendant un avis contraire** : UNE seule fonction lit les deux sources de fermeture (`station_fermetures` `ferie` et `jours_fermes`) ; garde : rien n'est dérivé si des ventes ou une livraison sont enregistrées ce jour-là, et l'écran le signale (« ventes enregistrées un jour non travaillé »). La vraie correction de la double source (une seule saisie) est un autre lot.
- **Q4, retenue en attendant un avis contraire** : au-delà de 31 jours, que la fermeture ne peut plus couvrir, le jour reste « en attente ».
- **Q5, CHANGÉE par le gérant** : l'écart s'affiche le 02/01 SEULEMENT ; le 01/01 porte « aucune vente ce jour » à la place de l'écart, pour qu'on ne lise pas deux écarts. Ma recommandation d'origine (écart montré aussi le 01/01) est abandonnée ; la maquette et les épreuves T2 et T10 suivent.
- **Q6, hors lot** : relancer ou non le pompiste pour le jaugeage d'un jour fermé (accueil, `jaugeageDuJourFait`). Changement distinct, à décider à part.
- **Restant** : à quoi s'applique le « go code » du gérant. Pas de code tant que Guardian ne l'a pas confirmé.
