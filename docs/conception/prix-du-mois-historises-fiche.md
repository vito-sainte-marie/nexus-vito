# PRIX-DU-MOIS-HISTORISES : un seul prix pour tout NEXUS, avec son historique

Fiche de conception, **sans code, sans migration, sans lecture de base**. Commande : Guardian 8202552511 (le gérant valide). Branche `claude/prix-du-mois-historises-fiche`, base `origin/production` `427e9340`. Aucun nom de personne, aucune donnée réelle : « Station A (fictive) », valeurs inventées.

Le correctif urgent VERIFY-COHERENCE-PRIX-DU-MOIS (autre agent, autre branche) passe avant et reste indépendant : je n'y touche pas. Cette fiche dit seulement, en section 3.4, comment il s'articule avec la suite.

Compétence `nexus-design-experience` : **non disponible** dans cette session. La maquette suit la charte à la main : le CSS de la carte et les jetons Nuit sont lus dans `NEXUS-App-v1.html` par le générateur, les jetons Jour dans `nexus-theme.js` (`cssJour`).

Légende : **VÉRIFIÉ** = lu dans le dépôt, fichier et ligne donnés. **DÉCLARÉ** = dit par Guardian ou le gérant, que je n'ai pas pu vérifier (je ne lis aucune base). **PROPOSÉ** = ma recommandation.

## 0. En bref

1. Aujourd'hui NEXUS a **deux sources de prix** qui ne se parlent pas : `station_config.prix_carburants` (un objet écrasé chaque mois, vente seule) et `carburant_tarifs_achat` (versionnée, achat et vente, saisie dans Carburants Pilotage).
2. Proposition : la saisie mensuelle de Pulse **ajoute trois lignes** (une par carburant) dans `carburant_tarifs_achat`, `date_effet` au 1er du mois, avec vente **et** achat. Tous les lecteurs lisent « le tarif actif à la date ». `station_config.prix_carburants` est alimentée en parallèle pendant la transition, puis n'est plus écrite.
3. Aucune nouvelle table dans ce lot. Aucune migration n'est nécessaire pour la saisie ni pour la lecture. Une seule migration est **recommandée mais non demandée** : rendre `carburant_tarifs_achat` non modifiable (section 4.3) : **tranchée par le gérant (Q7), lot E séparé**.
4. La reprise de septembre à décembre et la revalorisation des réceptions sont **deux lots séparés** (section 6), la seconde avec une table de trace à arbitrer.

**Décisions du gérant (Guardian 8205997089 et 8205982720) : les recommandations de Q1 à Q10 sont RETENUES.** Chaque décision est marquée « tranchée par le gérant » plus bas (sections 2, 3, 4, 5 et 9). Le gérant n'a **pas** donné le « go code » du lot A : cette fiche reste sans code. Reste ouvert : le **prix d'achat du mois proposé à partir du tarif de référence** (option, section 2.6, non tranchée) et, plus largement, tout ce qui touche au rapprochement avec les factures.

## 1. Ce que le dépôt dit aujourd'hui (VÉRIFIÉ)

### 1.1 Les deux sources

| | `station_config.prix_carburants` | `carburant_tarifs_achat` |
|---|---|---|
| Forme | un objet `{ mois, sp, go, gnr, maj_par, maj_le }`, **écrasé** à chaque saisie (`NEXUS-App-v1.html` l.4510, `NEXUS-Parametres-Station-v1.html` l.3088) | une ligne par carburant et par période, jamais écrasée par le code (`nexus-carburant-donnees.js` l.1437) |
| Contenu | prix de vente seulement | `prix_achat_par_litre` NOT NULL, `prix_vente_par_litre` nullable (migration `20260818005346`, l.22-23) |
| Clés carburant | `sp`, `go`, `gnr` | `sp95`, `go`, `gnr` (CHECK l.20) : **la saisie doit traduire `sp` en `sp95`** |
| Historique | aucun | oui |
| Qui écrit | Accueil (Pulse) et Paramètres Station, deux écrivains | Carburants Pilotage seul, panneau « Tarifs carburants » (`NEXUS-Carburants-Pilotage-v1.html` l.5466 et l.5509) |

DÉCLARÉ (Guardian, lecture en Production sur GO du gérant) : `carburant_tarifs_achat` ne contient qu'une ligne par carburant, d'août. Je n'ai pas pu le confirmer.

### 1.2 La saisie actuelle de Pulse

- Carte « Rappel du 1ᵉʳ du mois », `NEXUS-App-v1.html` l.4461 à 4552. Affichée si `estNiveauManager` (rôle `manager` ou `gerant`, l.4204) et pas `consultation_externe` (l.4461).
- Bouton « Enregistrer les prix du mois » : l.4499 (balisage) et l.4503 à 4529 (écouteur). Trois champs texte, `numFR` (l.4466) accepte virgule et point.
- Écriture : un `upsert` de `station_config` avec `onConflict: 'site'` (l.4514-4517), le mois pris par `new Date().toISOString().slice(0, 7)` (l.4535).
- **Défaut relevé** : ce mois est calculé en UTC. À 20 h le dernier jour du mois, en Martinique (UTC moins 4), l'Accueil croit déjà être le mois suivant. **Le mois est calculé de cinq façons dans le dépôt** :

  | Écran | Fichier : ligne | Façon de calculer |
  |---|---|---|
  | Accueil (carte de rappel) | `NEXUS-App-v1.html` l.4535 | UTC : `new Date().toISOString().slice(0, 7)` |
  | Verify | `NEXUS-Verify-v1.html` l.2599 (`moisCourantLocal`) | heure de l'**appareil**, alors que la page charge déjà le fuseau de la station (`FUSEAU_STATION`, l.955 et l.1693) |
  | Paramètres Station | `NEXUS-Parametres-Station-v1.html` l.3037 (`moisCourantISO`) | heure de l'appareil |
  | Économie du stock (Pilotage) | `NEXUS-Carburants-Pilotage-v1.html` l.1311 (`todayISO`), utilisé l.5413 et l.5474 | heure de l'appareil |
  | Rapport de direction | `NEXUS-Rapport-v1.html` l.376 | UTC : `new Date().toISOString().slice(0, 10)` |
  | Brief | `nexus-brief-donnees.js` l.156, l.339, l.833 | **jour de la station** (`nexusAujourdhuiStation`), le seul juste |

  La source du fuseau est la colonne `sites.timezone`, lue par `nexusFuseauSite` (`nexus-auth.js` l.1020) et `NexusStation.fuseauDeLaStation` (`nexus-station.js` l.94). `station_config.fuseau_horaire` est dépréciée (migration `20260905131500`, et l'épreuve `test_fuseau_parametres_station_20260920.js` interdit de la relire dans Paramètres Station). Le jour de la station existe déjà : `nexusAujourdhuiStation(siteId)` (`nexus-auth.js` l.1055), qui rend `null` quand le fuseau manque (`nexusJourDansFuseau` l.998).
- **Défaut relevé** : `numFR` utilise `parseFloat`, donc « 1,45abc » devient 1,45 sans erreur.
- `maj_par: employee.nom` écrit un nom de personne dans la base (l.4510 et Paramètres Station l.3088). **Aucun lecteur ne l'affiche** (recherche exhaustive de `maj_par` hors tests : seuls ces deux écrivains).

### 1.3 La règle de la table `carburant_tarifs_achat`

Lue dans `supabase/migrations/20260818005346_carburant_tarifs_achat_prix_snapshot.sql` :

- **Aucune unicité.** Le seul index est `idx_carburant_tarifs_achat_resolution (site, carburant, date_effet desc)`, non unique (l.32). Deux lignes de même `date_effet` sont acceptées.
- **Aucune fermeture de la ligne précédente.** `date_fin` est une colonne libre (l.21) : aucun trigger ne l'écrit, aucun code ne la lit pour résoudre un tarif (recherche exhaustive, hors fiches : seule l'écriture facultative de `enregistrerTarifAchat`, l.1437). Le commentaire de la migration le dit : la résolution ne s'appuie que sur `date_effet`.
- **Tarif actif à une date** = la ligne de `date_effet` la plus récente `<=` la date. Côté SQL (trigger l.95-98) : `order by date_effet desc, created_at desc limit 1`, donc **à date d'effet égale, la ligne créée en dernier gagne**.
- Côté JavaScript, `resoudreTarifActifParmi` (`nexus-carburant-moteur.js` l.1496) ne compare que `date_effet` avec `>` strict : à date égale, **elle garde la première ligne rencontrée du tableau**. Les deux lecteurs (`chargerHistoriqueTarifsAchat` l.1411, `chargerTarifsVenteALaDate` de `nexus-verify-tarifs-donnees.js` l.30) trient `date_effet` puis `created_at` décroissants, donc le résultat est juste, **mais par la grâce de l'appelant, pas de la fonction**. Rejoué avec le vrai moteur (`prix-du-mois-calculs.js`) : trois lignes dont deux au 1er décembre, tableau trié du plus récent au plus ancien, la ligne de correction gagne ; même tableau trié à l'envers, c'est la ligne d'origine qui gagne.
- Contrainte `source_type` (l.25) : `facture_fournisseur`, `bareme`, `saisie_manager`, `autre`, défaut `saisie_manager`. Un `check`, donc toute autre valeur exige une migration.
- `prix_achat_par_litre` : `numeric not null check (>= 0)`. **Zéro est accepté.** `prix_vente_par_litre` : nullable, `>= 0`.
- `created_by uuid` nullable ; `site text not null`.

## 2. Saisie Pulse (point 1)

### 2.1 Ce qui est écrit

À l'appui du bouton, **un seul `insert` de trois lignes** (une instruction, donc atomique : les trois passent ou aucune), via la fonction existante `enregistrerTarifAchat` étendue pour accepter un tableau, ou un appel `insert([...])` équivalent :

| colonne | valeur |
|---|---|
| `site` | site de l'employé |
| `carburant` | `sp95`, `go`, `gnr` (le champ « SP » de la carte devient `sp95`) |
| `date_effet` | le **1er du mois courant** (heure locale), même si la saisie a lieu le 10 |
| `date_fin` | **null**, jamais écrite (inutile, personne ne la lit) |
| `prix_achat_par_litre` | le prix d'achat saisi |
| `prix_vente_par_litre` | le prix de vente saisi |
| `source_type` | voir 2.2 |
| `source_reference` | `prix-du-mois:2026-12` (convention PROPOSÉE, texte libre déjà prévu l.26) |
| `created_by` | l'identifiant de l'employé (uuid), **jamais affiché** |

Aucune ligne n'est mise à jour, aucune n'est supprimée. La première saisie du mois écrit les trois carburants, même si un prix n'a pas bougé . « Le mois est saisi » se décide ensuite **par carburant** (section 3.3), pas sur la date de création commune de ces trois lignes.

### 2.2 Valeur de `source_type` (Q2, tranchée par le gérant)

**Tranché par le gérant (Q2)** : `saisie_manager` pour la saisie de Pulse ; `facture_fournisseur` seulement à la reprise, avec la pièce.

Valeurs existantes : `facture_fournisseur`, `bareme`, `saisie_manager`, `autre`. **Recommandation : `saisie_manager`** pour la saisie de Pulse. Raison : c'est le défaut de la table et le geste réel (un manager tape des prix). `bareme` affirmerait une origine que l'écran ne vérifie pas ; `facture_fournisseur` est réservée à une saisie faite d'après une facture, ce que la reprise (section 6) utilisera quand le gérant a la pièce. Aucune migration, donc aucune nouvelle valeur. Pour distinguer les lignes de Pulse de celles du panneau de Pilotage, la convention de `source_reference` suffit.

### 2.3 Correction dans le même mois

Selon la règle existante : **une nouvelle ligne, même `date_effet`**, créée plus tard, qui gagne par `created_at` (SQL et JavaScript trié). Ce qui se passe exactement quand deux lignes ont la même `date_effet` : rien n'est refusé, rien n'est fermé, la plus récente à la création est lue, l'ancienne reste en base comme preuve. Rejoué : `egalite.sql = T-dec-2`.

Deux garde-fous PROPOSÉS pour le lot de code :
1. Rendre `resoudreTarifActifParmi` indifférente à l'ordre (départage par `created_at`, puis `id`). Modifie `nexus-carburant-moteur.js`, donc `?v=` sur toutes les pages qui le chargent.
2. Une correction n'écrit que les carburants **dont un prix a changé** par rapport au tarif actif ; la première saisie du mois écrit les trois. Évite les doublons inutiles.

### 2.4 Prix d'achat non saisi (Q1, tranchée par le gérant)

**Tranché par le gérant (Q1) : le prix d'achat est obligatoire pour enregistrer le mois** (option A ci-dessous). Un bouton « vente seulement » reste disponible **pendant la transition**, puis il est **retiré** ; la maquette actuelle ne montre pas encore ce bouton de transition (elle n'est pas modifiée par cette mise à jour).

`prix_achat_par_litre` est NOT NULL : la base refuse une ligne sans achat. Trois options :

- **A (recommandée, sans migration)** : l'achat est obligatoire pour enregistrer l'historique. Refus explicite sous les champs (même modèle que #784 : `role="alert"`, `aria-invalid`, focus). Pendant la transition seulement, un second bouton « Enregistrer les prix de vente seulement » écrit `station_config` comme aujourd'hui, avec la mention « l'historique n'est pas mis à jour ». Il disparaît quand `station_config` n'est plus écrite. Rien n'est inventé.
- B : reporter le prix d'achat du mois précédent. **Refusée** : c'est exactement le défaut qu'on corrige (un ancien prix qui passe pour celui du mois), et le trigger le figerait sur les réceptions.
- C : rendre la colonne nullable. **Refusée** : le trigger copierait un `null` en le marquant « Tarif actif (auto) » (l.100-105), et `libelleTarifActif` appelle `.toFixed` sur l'achat (`nexus-carburant-moteur.js` l.1516) : plantage. Il faudrait migration, trigger et affichage.

### 2.5 Nombres, validations, garde-fous

- **Format** (précisé après la recette de Guardian, 8211382325 : le gérant conserve les cinq décimales du prix en gros) : saisie à la virgule, stockage en point. Prix de **vente** : 3 décimales au plus (« 1,712 »), lecture stricte `^\d{1,2}([.,]\d{1,3})?$`. Prix d'**achat** : jusqu'à **5 décimales** (« 1,92108 », tarif de référence au cent-millième), stocké **sans arrondi** : `^\d{1,2}([.,]\d{1,5})?$`. Jamais `parseFloat` (qui accepte « 1,45abc »). La colonne `carburant_tarifs_achat.prix_achat_par_litre` est un `numeric` sans précision imposée : aucune migration. Affichage : vente `toFixed(3)`, achat jusqu'à cinq décimales sans zéros inutiles au-delà du millième (1,712 ; 1,92108), avec virgule. Messages propres à chacun : « Cinq décimales au plus, par exemple 1,92108. » (achat) et « Trois décimales au plus, par exemple 1,712. » (vente).
- **Refus** : champ vide, non numérique, `<= 0` (la base accepte 0, l'écran non), plus de 3 décimales pour la vente ou de 5 pour l'achat, au-dessus de 5,000 €/L (faute de frappe probable).
- **Avertissement non bloquant (Q5, tranchée par le gérant : 15 %, ou vente inférieure à l'achat, confirmation requise)** : variation de plus de 15 % par rapport au tarif actif précédent (vente ou achat), ou **vente inférieure à l'achat**. Les deux se calculent sur les valeurs **exactes** (entiers au cent-millionième, sans arrondi au millième) : une vente de 1,921 sous un achat de 1,92108 avertit. Le bouton devient « Confirmer et enregistrer les prix du mois » ; un second appui enregistre. Pas de `confirm()` natif (le navigateur de recette les refuse, et une alerte native est invisible au DOM). Le seuil de 15 % est à fixer avec le gérant (question Q5).
- **Messages** sous les champs, jamais d'`alert()` ; jamais de nom de personne à l'écran. Le pied dit « enregistrés le JJ/MM », sans auteur.
- **Mois** : **une seule fonction, dans le fuseau de la station**, jamais celui de l'appareil ni UTC : le mois est les sept premiers caractères de `nexusAujourdhuiStation(siteId)`. Elle sert la carte, Paramètres Station, Verify, Économie, Rapport et Brief (qui l'utilise déjà). **Tranché par le gérant (Q10) : quand le fuseau de la station manque, l'enregistrement est REFUSÉ, avec un message visible** (convention A3 de `nexus-station.js`, l.110-114 : ne rien calculer plutôt que de calculer sur l'heure de l'appareil). L'ancienne proposition d'un repli sur l'heure locale est **caduque**.
- Paramètres Station garde le **même écrivain** : son bloc « Prix carburants » appelle la même fonction que la carte (une voix, article 11), au lieu d'un second `upsert` (l.3088).

### 2.6 Un seul fournisseur, prix indexés (Q9, tranchée par le gérant) et OPTION : proposer le prix d'achat du mois

**Tranché par le gérant (Q9)** : « je n'ai qu'un seul fournisseur pour le carburant, et les prix sont indexés ».
- Un prix d'achat **par carburant et par date d'effet** suffit. `carburant_tarifs_achat` n'a besoin d'**aucune colonne fournisseur** ni d'**aucune clé de plus** : aucune migration n'est ajoutée pour cela.
- « Indexés » : le prix d'achat suit le **tarif de référence mensuel du fournisseur**, qui prend effet **à minuit à sa date**. Le prix d'achat varie donc **par paliers datés**, sans changement en cours de mois hors nouveau tarif ; la date d'effet de la ligne est le 1er du mois (ou la date de prise d'effet du tarif du fournisseur si elle diffère).
- Le courrier du fournisseur donne des **prix maximaux**, pas les montants facturés : le **rapprochement avec les factures** reste prévu **avant de retenir un prix comme effectif** (reprise, section 6.1, `source_type = facture_fournisseur` avec la pièce).

**OPTION NON TRANCHÉE** (à soumettre au gérant, aucune recommandation arrêtée ici) : **proposer** dans la carte de saisie du mois un **prix d'achat pré-rempli à partir du tarif de référence du fournisseur**, que le gérant **confirme** (ou corrige) avant d'enregistrer. Règles qui restent fermes quelle que soit la décision : le prix proposé n'est **jamais enregistré sans confirmation** ; il n'est **jamais reconduit par défaut** d'un mois sur l'autre (un mois sans tarif de référence ne propose rien et ne reprend pas le mois précédent) ; une valeur confirmée à partir de la référence s'enregistre en `saisie_manager` (Q2) tant que la facture n'a pas été rapprochée. Questions que l'option ouvre, sans les trancher : d'où vient le tarif de référence dans NEXUS (saisie ? import ?), qui le saisit, et comment on évite de confirmer un prix maximal comme s'il était facturé. Cette option est **hors du lot A** tant que le gérant ne l'a pas choisie.

## 3. Lecture unique (point 2)

### 3.1 Tous les lecteurs actuels (VÉRIFIÉ, recherche exhaustive hors tests)

**`station_config.prix_carburants`**

| Lecteur | Fichier : ligne | Ce qu'il en fait |
|---|---|---|
| Carte de rappel | `NEXUS-App-v1.html` l.4472 (via `nexusLireConfigStation`, colonne listée dans `nexus-station-config-lecture.js` l.17) | décide si le rappel s'affiche (`prix.mois === moisCourant`, l.4538) ; grise l'ancien prix |
| Paramètres Station | `NEXUS-Parametres-Station-v1.html` l.3057, affichage l.3062-3078 | pré-remplit et dit « Prix à jour » |
| Verify (prix du mois) | `NEXUS-Verify-v1.html` l.2609, utilisé l.2641 (remise en cuve), l.2711 (estimation vente piste), l.3416 (figé dans `remise_cuve_detail`), l.3566-3568 (écrit `audits_caisse.prix_*`) | ne retient que le mois courant |
| `chargerPrixCarburantsCourant` | `nexus-carburant-donnees.js` l.1366 ; appelants : Pilotage l.5383 (`prix[cle]` l.5390 et l.5414), Rapport de direction `NEXUS-Rapport-v1.html` l.380, Brief `nexus-brief-donnees.js` l.176 et l.213 | prix de vente de l'effet prix sur le stock |

**Défaut relevé** : `chargerPrixCarburantsCourant` renvoie le champ `mois` mais **aucun appelant ne le compare** au mois courant. Économie, Brief et Rapport utilisent donc, sans le dire, le prix du dernier mois saisi, même vieux de trois mois. C'est le même défaut que celui de Verify, côté vente.

Hors lecteurs : `nexus-tempo.js` l.2262 (une étiquette de source), les migrations (`baseline` l.1005, `site-fantome` l.28), le dictionnaire de données, des commentaires.

**`carburant_tarifs_achat`**

| Lecteur | Fichier : ligne |
|---|---|
| Historique des tarifs (Économie, panneau Tarifs) | `nexus-carburant-donnees.js` l.1411, appelé Pilotage l.5384 ; tarif actif l.5413 et l.5474 |
| Verify, cohérence litrage et montant (#762) | `nexus-verify-tarifs-donnees.js` l.30, lit `prix_vente_par_litre` à la date du quart |
| Trigger de snapshot des réceptions | migration `20260818005346` l.95-98 |
| Écriture | `nexus-carburant-donnees.js` l.1437, appelée Pilotage l.5529 |

**La commande carburant ne lit aucun prix** (`nexus-carburant-commande-moteur.js` : deux occurrences de « prix », des commentaires l.9 et l.837 ; `nexus-carburant-commande-donnees-core.js` : zéro). L'énoncé du lot la range parmi les lecteurs du tarif actif : aujourd'hui elle n'en lit pas. Elle n'a rien à migrer ; si elle doit un jour chiffrer une commande, ce sera par le même lecteur.

### 3.2 Proposition : un lecteur, une règle

Une seule fonction de données `chargerPrixALaDate(client, siteId, dateISO)`, **qui étend `nexus-verify-tarifs-donnees.js`** (déjà bornée, déjà testée) pour rendre aussi l'achat : `{ sp95, go, gnr }`, chacun `{ vente, achat, dateEffet, sourceType, duMois }` ou `null`. `duMois` vaut vrai quand la `date_effet` tombe dans le mois de la date demandée (rejoué : `moisSansSaisie`). Elle appelle `resoudreTarifActifParmi`, jamais une seconde règle.

Ordre de migration PROPOSÉ (un lot de code, plusieurs PR) :
1. Écrivain : carte de Pulse et Paramètres Station écrivent l'historique **et** `station_config` (parallèle).
2. Lecteur partagé `chargerPrixALaDate`.
3. Lecteurs : Verify (vente piste, remise en cuve, cohérence), Pilotage Économie, Brief, Rapport, carte de rappel, Paramètres Station.
4. Une épreuve de garde interdit tout nouveau `prix_carburants` hors liste blanche.
5. Fin du parallèle : on cesse d'**écrire** `station_config.prix_carburants`.

**Parallèle ou retrait immédiat ?** **Tranché par le gérant (Q3) : parallèle, un cycle mensuel complet, puis on cesse d'écrire.** Retiré quand l'épreuve de garde montre qu'aucun lecteur ne reste. Raison : tant qu'un lecteur n'est pas migré, le retirer le rend muet (Verify afficherait « prix non renseignés » partout). La colonne n'est **pas supprimée** dans ce lot ; sa suppression est une migration ultérieure, à arbitrer.

### 3.3 Un mois sans saisie (Q4, tranchée par le gérant)

**Tranché par le gérant (Q4)** : un mois non saisi ne donne **jamais** de repli silencieux ; refus dans la cohérence de Verify, « dernier mois enregistré » en ambre ailleurs.

Cas : on est le 20 décembre, rien n'est saisi pour décembre ; le dernier tarif est celui d'août (rejoué : `decembreSansSaisie`, `duMois = faux`).

- **Cohérence litrage et montant de Verify** : pas de repli. Message du correctif urgent, mots identiques : « Comparaison impossible : les prix du mois ne sont pas enregistrés ». Même règle, mais écrite sur la date du quart (`duMois` faux, donc impossible).
- **Économie du stock, Brief, Rapport** : le tarif actif est utilisé **et dit** : « Prix de vente du dernier mois enregistré : août 2026 », en ambre, jamais présenté comme le prix du mois.
- **Carte de rappel** : réaffichée tant qu'**un** des trois carburants n'a pas de tarif du mois. « Le mois est saisi » se décide **carburant par carburant** : pour chacun, `chargerPrixALaDate` rend `duMois` vrai (une ligne dont la `date_effet` tombe dans le mois). Il ne se déduit **jamais** de lignes qui partageraient une même `created_at` : une correction dans le mois n'écrit que les carburants modifiés (2.3), donc les lignes d'un même mois ont des `created_at` différentes et un carburant peut n'avoir que la ligne de la première saisie.
- **Remise en cuve et estimation de Verify** : « Prix du mois non enregistrés » comme aujourd'hui (l.2789-2796), mais la condition devient `duMois`.

### 3.4 Lien avec le correctif urgent

Le correctif urgent fait lire à la cohérence `station_config.prix_carburants`. C'est un **pont** correct tant que les deux sources existent. Il ne faut pas le défaire ici. Quand le lot de code de cette fiche migre Verify (étape 3), la cohérence repasse sur l'historique, avec le **même message** et la même règle (`duMois`) ; ses mutants (lecture de `carburant_tarifs_achat`, prix d'un autre mois, repli silencieux) se retournent sans perte. À dire à l'autre agent au moment du lot de code, pas avant.

## 4. Droits (point 3)

### 4.1 Écriture de `carburant_tarifs_achat` (VÉRIFIÉ)

Migration `20260818005346` : policy `insert_carburant_tarifs_achat` (l.45-49) : rôle `manager` ou `gerant` **et** `site = current_employee_site_id()`. Policy `update_carburant_tarifs_achat` (l.51-55) : mêmes conditions. **Aucune policy DELETE** (donc refusée par la RLS). Lecture : le site de l'employé, ou le créateur si `acces_createur_autorise` (l.36-43).

### 4.2 Qui enregistre aujourd'hui les prix sur Pulse (VÉRIFIÉ)

La carte est montrée aux rôles `manager` et `gerant` (l.4204, l.4461). L'écriture dans `station_config` : policies `upsert_station_config_manager` (insert) et `update_station_config_manager` (update), `20260728140338_rls_cleanup_...sql` l.484-488 : `employees.role` dans `manager`, `gerant` et `site = current_employee_site_id()`. Paramètres Station est protégé par `nexusRequireGestion` (l.1281), Pilotage aussi (l.5561).

**C'est le même ensemble de rôles.** Aucun autre rôle ne saisit les prix, aucun privilège n'est à élargir. Le créateur n'écrit ni l'un ni l'autre (hors des deux policies).

### 4.3 Ce que la base n'impose pas (lot E séparé, tranché par le gérant : Q7)

La règle « aucune ligne réécrite » est **une discipline du code, pas une garantie de la base** : la policy UPDATE existe, aucun trigger d'immuabilité ne protège la table. Un manager pourrait, par un appel direct, corriger un prix en place et fausser l'historique sans trace. **Tranché par le gérant (Q7) : l'immuabilité de `carburant_tarifs_achat` se fait dans un lot séparé, le lot E.** Contenu du lot E (PROPOSÉ, non écrit ici) : un trigger `before update` qui refuse de modifier `carburant`, `date_effet`, `prix_*` (et une révocation de `update` aux rôles d'application). Les droits de table réels (`GRANT`, dont `TRUNCATE`) ne sont dans aucun fichier du dépôt pour cette table : DÉCLARÉ inconnu, à faire mesurer par Guardian.

## 5. Réceptions (point 4)

Le trigger `carburant_resoudre_prix_achat_snapshot` (l.76-108) s'exécute **avant l'insertion** d'une ligne de réception, seulement si `cout_achat_par_litre` est nul. Il lit `date_visite` de la visite et retient le tarif actif à cette date **parmi les lignes présentes à ce moment** ; il fige `cout_achat_par_litre`, `prix_achat_source_id`, `cout_saisi_par = 'Tarif actif (auto)'`. Il ne tourne jamais à l'update : rien de rétroactif.

Cas demandé, rejoué (`prix-du-mois-calculs.js`), tarif du 1er décembre saisi le 10 :

| Réception | Créée le | Tarif retenu |
|---|---|---|
| du 5 décembre | le 5 (avant la saisie) | **le tarif d'août**, figé pour toujours (`creeeLe5 = T-aout`) |
| du 5 décembre, saisie après coup | le 12 | **le tarif de décembre** (`creeeLe12ParRattrapage = T-dec-1`) |
| du 5 décembre, aucun tarif existant | le 5 | aucun, `cout_achat_par_litre` reste nul (`null`) |

Conséquences à dire au gérant :
- **Chaque mois**, les réceptions entre le 1er et la saisie des prix gardent le prix du mois précédent. Ce n'est pas seulement un reliquat d'août à décembre : c'est récurrent. Plus tôt dans le mois le gérant saisit, moins il y en a.
- Pour septembre à décembre, **toutes** les réceptions ont reçu le tarif d'août (le seul qui existait). C'est DÉCLARÉ par déduction de la règle ; je n'ai lu aucune ligne.
- Une ligne de **dépassement manuel** (`prix_achat_override = true`, motif, `enregistrerOverridePrixLigne` l.1456) est un prix choisi : elle ne doit jamais être touchée par une revalorisation.

PROPOSÉ pour le lot de code, **lecture seule** : après l'enregistrement, la carte dit « N réceptions de ce mois gardent le prix précédent » (compte des lignes du mois dont `prix_achat_source_id` n'est pas du mois). Aucune écriture.

### 5.1 Que faire des réceptions du début de mois (Q8, tranchée par le gérant : option (a))

**Tranché par le gérant (Q8) : option (a)**, avertissement en lecture seule « N réceptions de ce mois gardent le prix précédent » ; la revalorisation reste au **lot D**. L'option (b) ci-dessous est conservée pour mémoire, **non retenue**. (Ancienne formulation : « le gérant tranche, ma recommandation est (a), parce que (b) change une règle déjà écrite ».)

**(a) Avertissement en lecture seule (RETENUE par le gérant).** Après l'enregistrement, la carte dit « N réceptions de ce mois gardent le prix précédent ». Aucune écriture. Conséquences : aucune réception n'est modifiée, aucun litige possible sur un coût déjà exploité (CMP, effet prix, rapports déjà lus) ; le CMP du mois reste faux pour ces réceptions tant que personne ne les revalorise ; une revalorisation reste possible plus tard par le lot D, à la demande.

**(b) Proposer de revaloriser (non retenue ; reste du ressort du lot D).** Après la saisie du mois, la carte propose « Revaloriser les N réceptions du mois au nouveau prix d'achat ». Périmètre : les lignes du mois dont `cout_saisi_par = 'Tarif actif (auto)'` (posées par le trigger) ; **jamais** une ligne dont le coût a été saisi à la main ni un dépassement (`prix_achat_override = true`, `enregistrerCoutAchatLigne`). Chaque ligne modifiée écrit sa trace (ancienne valeur, nouvelle valeur, auteur, motif, lien vers le tarif), annulable. Conséquences : c'est **un changement de règle** (le trigger dit aujourd'hui « jamais recalculé », l'en-tête de `20260818005346` et le texte de l'écran Tarifs l.5484) ; il passe donc par le lot D, avec la table de trace de 6.2 et l'arbitrage Q6, **et la carte ne l'offre pas avant** ; litiges possibles : un coût déjà lu dans un rapport change après coup (la trace permet de dire quand et pourquoi) ; l'annulation remet la valeur d'avant ; la revalorisation d'un mois déjà clos (paie, marge, rapport de direction) est à interdire ou à avertir ; qui peut la lancer (manager ou gérant, mêmes droits que l'écriture du tarif) reste à arbitrer sans élargir de privilège.

## 6. Reprise d'août à décembre, puis revalorisation (point 5)

### 6.1 Le geste de reprise (lot séparé, sur GO du gérant)

1. Le gérant remplit le tableau ci-dessous, d'après ses factures et ses barèmes.
2. Guardian relit et valide le tableau.
3. Un script d'opérateur (`supabase/repairs/AAAAMMJJ_prix_du_mois_reprise.sql`, même famille que `20261214_journal_decisions_correction_r2.sql`) insère **une ligne par carburant et par mois**, en Production, sur GO explicite. Rôle opérateur : la RLS ne s'applique pas, `created_by` reste nul, `source_reference = 'reprise-2026-12'`.
4. Le script refuse de rejouer : il s'arrête s'il existe déjà une ligne `(site, carburant, date_effet, source_reference)` identique. Il tient dans une transaction ; il se défait par suppression des lignes portant cette référence (retour arrière en section 11).

Août : une ligne existe déjà (DÉCLARÉ, date d'effet inconnue de moi). Pour la corriger sans la toucher, on insère une ligne **à la même `date_effet`** : elle gagne par `created_at`. Pour couvrir le début d'août, une ligne au 1er août suffit pour les dates antérieures à la ligne existante.

Modèle du tableau (valeurs **fictives**, Station A (fictive)) :

| Mois (1er du) | Carburant | Prix de vente €/L | Prix d'achat €/L | Source | Référence |
|---|---|---|---|---|---|
| 2026-09-01 | sp95 | 1,610 | 1,280 | facture_fournisseur | facture 1 (fictive) |
| 2026-09-01 | go | 1,490 | 1,160 | facture_fournisseur | facture 1 (fictive) |
| 2026-09-01 | gnr | 1,150 | 0,940 | bareme | barème de septembre (fictif) |
| 2026-10-01 | sp95 | 1,625 | 1,295 | saisie_manager | (vide) |
| 2026-10-01 | go | 1,505 | 1,175 | saisie_manager | (vide) |
| 2026-10-01 | gnr | 1,165 | 0,950 | saisie_manager | (vide) |
| 2026-11-01 | … | … | … | … | … |
| 2026-12-01 | … | … | … | … | … |

Quinze lignes au plus (cinq mois, trois carburants). Une cellule vide refuse tout le script : jamais de prix déduit.

### 6.2 La revalorisation des réceptions de septembre à décembre (lot séparé, ne pas coder ici)

Elle **modifie des lignes de réception** (`cout_achat_par_litre`, `prix_achat_source_id`), donc le CMP et l'effet prix. C'est une écriture sensible : elle exige une trace avant d'agir.

**Périmètre** : lignes de `carburant_reception_visite_lignes` de septembre à décembre, `prix_achat_override = false`, dont la source est le tarif d'août ou nulle. Les dépassements manuels sont exclus.

**Forme de la trace (PROPOSÉE, sans créer de table dans ce lot)** : une table append-only `carburant_reception_revalorisations`, modèle exact des deux précédents du dépôt, `carburant_index_corrections` (`20261016230000`) et `journal_decisions_corrections` (`20261214180000`) : aucune policy d'écriture pour l'application, `revoke all` retiré à `anon` **et** à `authenticated` (une révocation par rôle, `public` ne suffit pas), lecture manager et gérant du site, annulation par marquage et jamais par suppression. Colonnes : `ligne_id`, `site`, `carburant`, `date_visite`, **`valeur_avant`**, **`valeur_apres`**, `source_avant_id`, `source_apres_id`, **`motif`** (non vide), **`auteur`** (texte, l'opérateur), `lot`, `cree_le`, `annule_*`. Un index unique partiel (une revalorisation active par ligne). Le script d'opérateur écrit la trace **puis** met la ligne à jour, dans une même transaction ; `cout_saisi_par` reçoit « Revalorisation » suivi du lot.

Alternatives écartées : réutiliser `prix_achat_override_motif` (écrase l'ancienne valeur, ne garde ni l'avant ni l'auteur) ; un journal générique (aucun n'existe pour le carburant : `inventaire_audit_log`, `fdj_audit_log`, `import_audit_log` sont propres à d'autres modules). **Tranché par le gérant (Q6)** : une table append-only, dans un lot séparé (lot D). Où elle vit et son nom restent à fixer au lot D.

Ordre : Test d'abord (essai de Guardian), Production sur un GO distinct du gérant.

### 6.3 Le stock de GNR d'avant NEXUS (règle du gérant, 30/12/2026, pour le lot D, PAS pour le lot MARGE-DETAIL)

**Règle validée par le gérant (relayée par Guardian, 8219055403).** Le stock de GNR présent avant NEXUS est valorisé **au coût du dernier achat de GNR**, achat antérieur à NEXUS. Ensuite, chaque livraison de GNR fait évoluer le coût moyen pondéré comme pour le GO et le SP95 (la règle du CMP ne change pas). Cette valeur est dans le **tableau privé du gérant** : **aucun prix n'est écrit dans le dépôt**, ni dans cette fiche, ni dans une épreuve, ni dans une PR.

**Pourquoi c'est nécessaire.** Tant que cette valeur n'existe pas, le GNR n'a aucune livraison coûtée connue : la rubrique Marge le classe `aucun_cout` (« coût du stock inconnu ») et le sort du total. Les ventes de GNR sont rares, mais elles bloquent le total tant que ce coût manque.

**Mise à jour du 30/12/2026 (fiche du lot D, `lot-d-revalorisation-fiche.md`, chapitre c).** La règle ci-dessus est **inchangée**. L'**emplacement** de la valeur est révisé : la fiche du lot D recommande de la porter sur le point zéro (`carburant_stock_reference_lignes`) plutôt que dans `carburant_tarifs_achat`, pour ne pas faire choisir cette ligne par le trigger de snapshot ni par les lecteurs de tarifs. Là où ce qui suit parle d'une ligne de `carburant_tarifs_achat`, lire la fiche du lot D.

**Comment la valeur est saisie (PROPOSÉ, à écrire au lot D, sur GO du gérant).**
1. Le gérant lit, dans son tableau privé, le coût du dernier achat de GNR d'avant NEXUS et **la date de cet achat** (la source datée : date de la facture ou du bon, et sa pièce).
2. Il le communique par le canal convenu avec Guardian (jamais dans le dépôt, ni dans un commentaire public). Guardian relit la ligne : un carburant (GNR), une date d'achat, un coût, une pièce.
3. Un script d'opérateur (`supabase/repairs/AAAAMMJJ_stock_initial_gnr.sql`, même famille que le script de reprise de la section 6.1) insère **une seule ligne** dans `carburant_tarifs_achat` : `carburant = 'gnr'`, `date_effet` = la date de ce dernier achat (donc antérieure à toute livraison suivie par NEXUS), `prix_achat_par_litre` = le coût du gérant, **`source_type` de type « stock initial »**, `source_reference` = `'stock-initial-gnr-AAAA-MM-JJ'` (la date de l'achat). Écrit **en Production sur GO distinct du gérant**, après un essai sur Test avec une valeur fictive.
4. Le script refuse de rejouer (une ligne `(site, 'gnr', date_effet, source_reference)` identique l'arrête), tient dans une transaction, et se défait par suppression de cette ligne.

**Le type « stock initial ».** La contrainte actuelle de `source_type` (`facture_fournisseur`, `bareme`, `saisie_manager`, `autre`) n'a pas cette valeur. Deux voies, à trancher au lot D : (a) ajouter `stock_initial` à la contrainte, dans la migration du lot D (lot qui est déjà une migration) ; (b) sans migration, `source_type = 'autre'` avec la référence `stock-initial-gnr-…`. La voie (a) est recommandée : la source se lit sans parser une référence.

**Effet attendu sur la marge (à vérifier au lot D, non prouvé ici).** Le noyau lit ce coût comme le coût du stock avant la première livraison : le GNR sort de `aucun_cout`, ses ventes sont valorisées, et ses montants restent **estimés** jusqu'au rapprochement avec la pièce (règle de la fiche marge, 3.1), jamais confirmés d'office. Le GO et le SP95 ne sont pas concernés. Aucun code n'est écrit pour cela dans ce lot.

## 7. Tests prévus (point 6), un mutant chacun (décrits, non écrits)

Fichier prévu `test_prix_du_mois_historises_<date>.js`. Mutant = remplacement de chaîne à ancre unique dans la source, l'épreuve doit rougir.

| # | Épreuve | Mutant |
|---|---|---|
| 1 | La saisie écrit une ligne par carburant dans `carburant_tarifs_achat` avec `date_effet` au 1er du mois | `date_effet` remplacée par le jour de saisie |
| 2 | `sp` de la carte devient `sp95` dans la base | clé `sp` laissée telle quelle (refusée par le CHECK) |
| 3 | Les trois lignes partent en **un seul** `insert` | trois appels séparés |
| 4 | Aucune écriture `update` ni `delete` sur `carburant_tarifs_achat` dans le code de saisie | la correction passe par `.update(` |
| 5 | Achat manquant : refus, rien n'est écrit, message sous le champ | le refus retiré (insert avec `null`) |
| 6 | Vente ou achat `<= 0`, plus de 3 décimales, « 1,45abc » refusés | `parseFloat` rétabli |
| 7 | Variation de plus de 15 % : avertissement, second appui enregistre | avertissement bloquant, ou jamais affiché |
| 8 | `source_type` vaut `saisie_manager`, `source_reference` `prix-du-mois:AAAA-MM` | `source_type` remplacé par `bareme` |
| 9 | Aucun nom de personne dans le DOM ni dans l'insert (`created_by` est un uuid) | `employee.nom` ajouté à l'insert |
| 10 | **Le mois suit le fuseau de la station** : au 31/12 à 21 h heure de la station (Martinique, soit le 01/01 à 01 h UTC), le mois est `2026-12` | mutant a : mois calculé en UTC (`toISOString().slice(0, 7)`) ; mutant b : fuseau ignoré (heure de l'appareil, épreuve jouée sous un autre fuseau d'appareil) |
| 10 bis | **Fuseau absent : l'enregistrement est refusé, message visible (tranché par le gérant, Q10)** | enregistrement avec l'heure de l'appareil, ou refus sans message |
| 11 | `resoudreTarifActifParmi` rend la même ligne quel que soit l'ordre du tableau (égalité de date) | retour à `>` seul |
| 12 | Une correction du mois ajoute une ligne et la nouvelle gagne | la correction réécrit la ligne en place |
| 13 | Un lecteur (Verify, Économie, Brief, Rapport) lit le tarif actif **à la date**, pas `station_config` | un lecteur relit `station_config.prix_carburants` |
| 14 | Mois sans saisie : « Comparaison impossible… » (Verify), « dernier mois enregistré » (Économie) | repli silencieux sur le tarif d'août |
| 15 | Garde : aucun `prix_carburants` hors liste blanche (parallèle) | un nouveau lecteur ajouté |
| 16 | Charte : pas d'`alert()`, `role="alert"` sur le refus, champs de 44 px au moins | `alert(` réintroduit |
| 16 bis | « Le mois est saisi » se décide **par carburant** : premier jour saisi pour les trois, correction du seul GO plus tard, les trois restent « du mois » ; un carburant sans ligne du mois rend la carte à nouveau visible | mutant : « mois saisi » déduit d'une `created_at` commune aux trois lignes |
| 17 | Non-régression : les réceptions déjà posées ne sont jamais réécrites par la saisie | la saisie met à jour `carburant_reception_visite_lignes` |

La reprise et la revalorisation ont leurs propres épreuves dans leurs lots (rejouabilité refusée, cellule vide refusée, trace avant écriture, lignes `override` exclues).

## 8. Maquette

`docs/conception/maquettes/prix-du-mois-carte-pulse-2026-12-30.html`, générée par `prix-du-mois-generer-maquette.js`. Trois états de la carte : avertissement de variation, refus (achat manquant), enregistré ; Nuit et Jour, 390 et 1 280 px. Mesure Chromium (script gardé hors dépôt) : aucun débordement horizontal dans les quatre cadres, champs de 44 px de haut. Vente et achat sont côte à côte, le mois précédent sous chaque champ, ce qui garde la carte lisible à 390 px sans réduire les champs sous 44 px.

## 9. Questions pour le gérant (avec recommandation)

| # | Question | Recommandation |
|---|---|---|
| Q1 | Prix d'achat obligatoire pour enregistrer le mois ? | **Tranchée par le gérant : oui** ; un bouton « vente seulement » pendant la transition, puis retiré |
| Q2 | `source_type` de la saisie de Pulse ? | **Tranchée par le gérant** : `saisie_manager` ; `facture_fournisseur` seulement à la reprise, avec la pièce |
| Q3 | Retirer `station_config.prix_carburants` tout de suite ou après un cycle ? | **Tranchée par le gérant** : écrite en parallèle un cycle mensuel complet, puis on cesse ; colonne conservée |
| Q4 | Mois sans saisie : repli sur l'ancien tarif ? | **Tranchée par le gérant** : jamais de repli silencieux ; refus dans la cohérence de Verify, « dernier mois enregistré » en ambre ailleurs |
| Q5 | Seuil d'avertissement de variation ? | **Tranchée par le gérant** : avertissement au-delà de 15 % de variation sur un prix, ou quand la vente est inférieure à l'achat ; confirmation requise pour enregistrer |
| Q6 | Où tracer la revalorisation ? | **Tranchée par le gérant** : table append-only dans un lot séparé (lot D) |
| Q7 | Rendre `carburant_tarifs_achat` non modifiable ? | **Tranchée par le gérant** : oui, lot séparé (lot E) |
| Q8 | Les réceptions du début de mois gardent le prix précédent. Que faire ? | **Tranchée par le gérant** : option (a), avertissement en lecture seule ; revalorisation au lot D |
| Q9 | Le prix d'achat est-il propre à chaque carburant et chaque mois, ou y a-t-il parfois deux fournisseurs ? | **Tranchée par le gérant** : « je n'ai qu'un seul fournisseur pour le carburant, et les prix sont indexés ». Un prix par carburant et par date d'effet suffit : **aucune colonne fournisseur, aucune clé de plus** dans `carburant_tarifs_achat`. Voir 2.6 |
| Q10 | Fuseau de la station absent : repli ou refus ? | **Tranchée par le gérant** : l'enregistrement est refusé, avec un message visible (la proposition de repli est caduque) |

## 10. Ce que je n'ai pas prouvé

- Rien en base : contenu réel de `carburant_tarifs_achat`, date d'effet de la ligne d'août, valeur des `cout_achat_par_litre` de septembre à décembre, droits de table réels (dont `TRUNCATE`), présence de triggers posés hors fichiers (des migrations ont déjà été appliquées hors dépôt, comme le dit l'en-tête de `20260818005346`). Tout cela est DÉCLARÉ ou déduit du code.
- La copie JavaScript du trigger SQL (`triggerSql`) reproduit la règle lue dans la migration ; je ne l'ai pas confrontée à la fonction réellement déployée.
- La fonction de mois dans le fuseau de la station est décrite, non écrite : je n'ai pas vérifié ce que rend `nexusAujourdhuiStation` sur chaque page au moment où la carte s'affiche (nexus-auth.js est-il chargé et le fuseau lu avant l'affichage de l'Accueil ?).
- Aucune recette navigateur de la vraie carte : la maquette est un rendu statique, pas la page.
- Je n'ai pas lu la PR du correctif urgent (autre branche) ; l'articulation de 3.4 repose sur la description de Guardian (8202459074).
- La suite de tests complète n'a pas été lancée : cette PR ne contient que de la documentation.

## 11. Risque et retour arrière

**Risque de ce lot (fiche)** : nul, des fichiers de documentation seulement.

**Risques du lot de code futur** :
- Deux écrivains pendant le parallèle qui divergent (historique à jour, `station_config` non) : l'écriture est dans la même fonction, historique d'abord, puis `station_config` ; si la seconde échoue, message explicite, et le rappel reste affiché.
- Lecteurs migrés dans le désordre : l'épreuve de garde 15 les liste.
- Un mois saisi avec une faute de frappe devient la vérité de tous les écrans : le garde-fou de variation et la correction par nouvelle ligne.

**Retour arrière** : le code se retire par revert de la PR ; les lignes ajoutées restent (elles sont des preuves, pas des états) et le tarif actif retombe sur la ligne précédente dès qu'on cesse de les lire, car aucune ligne n'a été réécrite. `station_config.prix_carburants` n'étant pas supprimée, les anciens lecteurs reprennent. Reprise : suppression des lignes portant `source_reference = 'reprise-2026-12'`. Revalorisation : script inverse qui marque la trace (`annule_*`) et remet `valeur_avant`.

## 12. Découpage proposé

1. **Cette fiche** (PR brouillon), relue par Guardian ; arbitrages Q1 à Q10 **rendus par le gérant** ; le « go code » du lot A n'est pas donné.
2. **Lot A, code** : fonction de mois dans le fuseau de la station, lecteur partagé, tie-break de `resoudreTarifActifParmi`, saisie de la carte et de Paramètres Station, parallèle. Sur « go code ».
3. **Lot B, code** : migration des lecteurs, épreuve de garde, retrait de l'écriture de `station_config` après un cycle.
4. **Lot C, données** : reprise d'août à décembre (tableau du gérant, GO Production).
5. **Lot D, migration** : table de trace puis revalorisation (Q6 tranchée : table append-only). L'option (b) de Q8 (proposer de revaloriser les réceptions du mois posées automatiquement) n'a **pas** été retenue : Q8 est tranchée en (a).
6. **Lot E, migration** : immuabilité de `carburant_tarifs_achat` (arbitrage Q7).

Aucune migration n'est écrite ni appliquée ici.
