# MARGE-COUT-STOCK-DEBUT-MOIS : format de l'instantané lu par l'outil de tableau (incrément 1)

Cette page décrit le fichier JSON que lit `outils/tableau-cout-stock-debut-mois.js`. Elle complète la fiche `marge-cout-stock-debut-mois-fiche.md` (sections 3.12 et 8.2). Un exemple **fictif** (Station A, fictive, aucune valeur réelle) est dans `marge-cout-stock-debut-mois-exemple-fictif.json`.

## Principes

- **L'outil n'a aucune connexion** : ni base, ni client Supabase, ni réseau, ni commande exécutée. Il lit un fichier et écrit un tableau.
- **L'instantané est produit par Guardian**, par des requêtes de **lecture seule, filtrées par site**, et gardé **hors du dépôt** (il contient des valeurs réelles). Le dépôt ne contient que l'exemple fictif.
- **Un instantané mal formé est refusé en entier** (code de sortie 2, un message par erreur, rien n'est calculé). Une ligne qui porte un champ `site` différent du site de l'instantané est refusée : c'est le signe d'une extraction non filtrée.
- Les nombres peuvent être des nombres JSON ou des textes (`"1,10000"` et `"1.10000"` sont lus de la même façon). Les **coûts et les prix sont en euros par litre** (5 décimales au plus dans les données du lot D), les **litres sont des litres**, sans unité ajoutée. Les calculs sont des fractions exactes ; l'arrondi au centime n'a lieu qu'à l'affichage.
- Une valeur **absente est `null`**, jamais `0` : un litrage `null` est un litrage non renseigné (jour manquant), un `0` est une vente nulle.

## Les champs

| Champ | Type | Obligatoire | Sens, origine |
| --- | --- | --- | --- |
| `format` | texte | oui | exactement `nexus-cout-stock-debut-mois/1` |
| `site` | texte | oui | code du site de l'extraction (un seul site par fichier) |
| `fuseau` | texte | oui | fuseau horaire IANA du site (par exemple `America/Martinique`) ; sert à lire `mesure_le` (UTC) en heure locale |
| `mois` | liste de `AAAA-MM` | oui | mois à calculer, strictement croissants, consécutifs si l'on veut le chaînage des couches |
| `carburants` | sous-liste de `go`, `sp95`, `gnr` | non | défaut : les trois. Un carburant listé sans données donne « non calculable », jamais un zéro |
| `jusqu_au` | `AAAA-MM-JJ` | non | dernier jour attendu (pour un mois en cours). Défaut : fin du mois. Les jours après cette date ne sont pas « manquants » |
| `quarts` | objet | non | `{ "1": { "debut": "HH:MM", "fin": "HH:MM" }, ... }`, heures locales, d'après les quarts de `station_config.horaires` **si cette valeur porte les heures** (non lu dans cet incrément). Sans heures, les ventes du jour de la mesure sont classées « inconnue » : l'écart devient un intervalle, jamais un chiffre unique |
| `quarts_attendus` | liste | non | `["1", "2"]` : les quarts attendus chaque jour, tirés de `station_config.horaires` par la MÊME fonction que l'écran (`quartsAttendusDepuisHoraires`). Présent : la qualification des journées de l'écran (`qualifierJourVentes`, donnée à `calculer` par le paramètre `qualifier`) s'applique aussi à l'outil : un jour dont un quart attendu manque (ou est en double, ou sans litrage) n'apporte AUCUNE vente du carburant concerné, il devient « ventes manquantes » (« Marge partielle »), le quart saisi reste hors marge, rien n'est reconstitué sans pièce. Absent : aucune qualification (comportement d'avant) |
| `fermetures` | liste | non | `[ { "du": "AAAA-MM-JJ", "au": "AAAA-MM-JJ", "motif": "ferie" } ]` : les fermetures déclarées de la station (table `station_fermetures`, lignes NON annulées : une ligne dont `annule_de` désigne une autre l'annule, les deux sortent ; seules les lignes du site comptent). Un jour de fermeture n'a ni caisse, ni shift, ni relevé : il n'est pas attendu (ni quart manquant, ni ventes manquantes) et aucune caisse à zéro n'est créée. Des ventes ce jour-là sont une contradiction, transmise dans le résultat (`contradictions`), jamais ignorée en silence. Champ absent : aucun jour fermé |
| `pointZero` | objet ou `null` | non | `{ "date": "AAAA-MM-JJ", "mesure_le": "instant ISO UTC" (facultatif), "lignes": { "go": { "litres": nombre, "cout": nombre }, ... } }`, d'après `carburant_stock_references` et `carburant_stock_reference_lignes` (stock mesuré, coût initial du lot D). Les mois antérieurs au mois du point zéro sont ignorés ; le mois du point zéro n'exige aucun relevé du 1er. **`mesure_le`** est l'instant où le point zéro a été mesuré ; source côté extraction, dans cet ordre : `carburant_stock_references.heure` avec sa date, sinon `created_at`, sinon le `mesure_le` du relevé du même jour. En heure locale du `fuseau`, il doit tomber le jour de `pointZero.date` (sinon l'instantané est refusé). **Avec `mesure_le`** : la règle du relevé du 1er s'applique au jour du point zéro : les ventes d'un quart terminé avant la mesure sont déjà dans le stock mesuré (hors coût), celles d'un quart commencé à la mesure ou après comptent, un quart en cours donne un **intervalle** de coût (`quartDuPointZero`) ; une livraison dont `heure_debut` est postérieure ou égale à la mesure est **comptée**, une livraison antérieure est déjà dans le stock mesuré. **Sans `mesure_le`** : comportement inchangé, la livraison et les ventes du jour du point zéro sont écartées et signalées par la cause « Point zéro sans heure de mesure » (le mois est « estimé ») |
| `releves` | liste | oui (peut être vide) | lignes de `carburant_releves` : `date`, `mesure_le`, `created_at` (instants ISO en UTC, ou `null`), `stock_reel_go_cuve1`, `stock_reel_go_cuve2`, `stock_reel_sp95`, `stock_reel_gnr` (litres ou `null`). Le relevé pris le 1er de chaque mois est utilisé ; GO exige **les deux cuves** |
| `niveaux_derives` | liste | non | pour un 1er non travaillé : `{ "date": "AAAA-MM-JJ", "go": nombre, "sp95": nombre, "gnr": nombre }`, valeurs **déjà dérivées** du relevé du lendemain par la règle du jour fermé (`NexusCarburantJourFerme.deriverJours`, état `derive`). L'outil ne dérive rien lui-même |
| `ventes` | liste | oui | lignes de `audits_caisse` (une par date et par quart) : `date`, `quart`, `litrage_gazole`, `litrage_sp95`, `litrage_gnr` (litres ou `null`) |
| `receptions` | liste | oui | une ligne par ligne de réception, jointe à sa visite : `id` (identifiant de la ligne), `date_visite`, `statut`, `carburant`, `quantite_mesuree_l`, `jaugeage_avant_l` (facultatif : le niveau de la cuve de GNR mesuré juste avant la livraison, en litres, ou `null` ; sert au seul contrôle du GNR, jamais au coût), `cout_achat_par_litre` (ou `null` : livraison sans coût), `heure_debut` (facultatif, `HH:MM` locale de la visite ; n'est lue que pour une livraison du jour du point zéro), `cas` (facultatif : cas d'estimation de la ligne, par exemple `cout_non_revalorise`, voir ci-dessous). Les visites `en_cours` et `annulee_doublon` sont écartées |
| `tarifs` | liste | oui | lignes de `carburant_tarifs_achat` : `id`, `carburant`, `date_effet`, `date_fin` (ou `null`), `prix_achat_par_litre`, `source_type` (`facture_fournisseur`, `bareme`, `saisie_manager`, `autre`), `created_at`, `reference_tarif` (facultatif). Le tarif **du mois** est le plus récent par `date_effet` parmi ceux en vigueur dans le mois |
| `traces` | liste | oui (peut être vide) | lignes de la trace immuable `carburant_cout_revalorisations` (lot D) : `cible_type` (`tarif_achat` ou `ligne_reception`), `tarif_id` (pour un tarif) ou `ligne_id` (pour une ligne), `source` (`facture`, `tarif`, `lettre_fournisseur`, `correction_tarif`, `retour`, `non_precise`), `reference_tarif` (facultatif), `created_at`. La dernière trace de chaque tarif ou ligne fait foi. La jointure se fait par `tarif_id` ou `ligne_id` |

Toute ligne peut porter un champ `site` (s'il est présent, il doit égaler celui de l'instantané).

**Origine de `jaugeage_avant_l`** : la table `carburant_reception_mesures` (colonnes `visite_id`, `carburant`, `jaugeage_avant_l`) : une ligne par visite et par carburant ; l'extraction la joint à la réception par `visite_id` et `carburant` (le GNR n'a qu'une cuve ; pour le GO, qui n'est pas contrôlé, la valeur est ignorée).

## Les heures : deux formats à ne pas confondre

- **`heure_debut`** (réceptions) est une **heure locale du site, au format `HH:MM`** (par exemple `13:30`), celle que la personne a saisie à l'écran. **Ce n'est pas un instant.** La base stocke pourtant un instant (UTC) : l'extraction doit donc le **convertir en heure locale avec le `fuseau` de l'instantané** avant de l'écrire. L'outil **refuse** un instant ISO (par exemple `2026-12-01T17:30:00Z`) à cet endroit, volontairement : le lire tel quel décalerait la livraison de plusieurs heures.
- **`mesure_le`** (relevés et `pointZero.mesure_le`) est au contraire un **instant ISO en UTC** (se terminant par `Z`). L'outil le convertit lui-même en heure locale avec le `fuseau`.

Exemple fictif (Station A, `fuseau` = `America/Martinique`, soit UTC moins 4 h toute l'année) : la base porte une livraison démarrée à l'instant `2026-12-01T17:30:00Z`. Dans l'instantané, on écrit `"heure_debut": "13:30"` (17:30 moins 4 h), et la date de la visite reste le 1er décembre. Dans un fuseau qui change d'heure, on convertit avec la règle du fuseau à la date de la livraison, jamais avec un décalage fixe. Un relevé mesuré au même instant garde sa forme d'instant : `"mesure_le": "2026-12-01T17:30:00Z"`.

## Chaîne des coûts interrompue

Quand un mois est non calculable (par exemple relevé du 1er absent), la chaîne des coûts est interrompue. Le mois suivant repart du **relevé mesuré de son 1er**, valorisé au **tarif d'achat du mois précédent**, et reste **estimé** avec le motif « Chaîne des coûts interrompue au MM/AAAA » (le mois où la chaîne s'est rompue). Un 1er non travaillé fournit sa valeur dérivée par `niveaux_derives`. Sans relevé ni valeur dérivée, ce mois reste non calculable : l'absence n'est jamais lue comme un niveau nul.

## Ce que la trace change à l'affichage (décision du gérant du 01/01, question 16)

La trace `traces` sert à nommer l'origine d'un prix, jamais à le retirer du calcul : **le montant reste toujours dans le calcul**.

- Trace du tarif qui identifie la lettre du fournisseur (ou correction avec une référence de pièce), ou tarif de source `bareme` : **« Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût »**.
- Trace d'une **ligne de réception** dont la source est `facture` : **« Facture fournisseur » pour cette ligne uniquement**. La facture d'une ligne ne confirme jamais une autre ligne ni le tarif.
- Tarif enregistré par défaut comme `facture_fournisseur` **sans trace**, ou correction dont la référence ne permet pas d'identifier la pièce : **« Origine du prix à confirmer »**. Le mois passe à **« estimé »** (cause « Origine du prix à confirmer ») quand l'effet de tarif n'est pas nul. Un tarif n'affiche donc plus jamais « Facture fournisseur » : ce libellé est réservé à une ligne.
- Un tarif de source `saisie_manager` sans lettre reste « Saisie manager : source non établie » (jamais un prix de gros maximal).

**GNR (question 19)** : le calcul part du niveau mesuré du 1er, ajoute les réceptions précédentes et déduit les ventes depuis le relevé. La colonne de l'écart ajoute « stock attendu X L pour un niveau mesuré de Y L », à côté de la phrase qui dit l'effet de la différence sur la marge. Le **jaugeage fait juste avant la livraison** (`jaugeage_avant_l`, facultatif dans l'instantané) sert au **contrôle** : la ligne du GNR affiche l'écart entre ce jaugeage et le stock de la chaîne.

## Ce que l'instantané ne porte pas (et donc ce que le tableau ne dit pas)

- **Les déclarations d'origine d'un écart** : le bouton appartient au lot suivant. Le tableau calcule avec `E = 0` : le « solde à expliquer » reste entier.
- **La mesure à la livraison** (`jaugeage_avant_l`) est **facultative** : quand elle est fournie pour une réception de GNR, la synthèse porte `controleJaugeAvantLivraison` (stock de la chaîne, jaugeage, écart signé ; « approximatif » si des ventes ont lieu le jour de la livraison). Elle **contrôle** la chaîne, elle n'entre **jamais** dans le coût. Absente, aucun contrôle n'est calculé et elle n'est jamais lue comme zéro.
- **L'heure de la mesure du point zéro** : inconnue ; les ventes du quart du jour du point zéro, et celles des quarts dont l'heure est inconnue, sont écartées du coût et signalées.
- **L'état d'estimation d'une ligne de réception** (`etatCoutLigne`, coût non revalorisé, repli sur le prix de référence) : il se calcule dans le code de la marge, pas dans la base. Guardian peut le fournir dans `cas` ; sans lui, le tableau ne dira pas « coût non revalorisé ».

## Ce que le tableau donne

Une ligne par mois et par carburant : état (calculé, estimé, non calculable), motifs, dates couvertes, source du tarif, effet des changements de tarif (sur le coût et sur la marge), écart de jauge et phrase de borne avec les deux scénarios, litres à vérifier, solde à expliquer, dates manquantes ; puis le cumul de l'effet des changements de tarif par carburant (addition des mois, chacun au tarif de son mois). Options : `--sortie <fichier>` écrit le même texte, `--json <fichier>` écrit le détail complet par mois et par carburant.
