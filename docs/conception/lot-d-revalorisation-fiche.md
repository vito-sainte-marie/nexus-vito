# Lot D : revalorisation des coûts d'achat carburant (fiche, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 7, 12.3, 12.4, 12.10). **Le skill `nexus-design-experience` n'est pas disponible dans cet environnement** : la fiche d'écran du chapitre d est écrite à la main, d'après le référentiel.

Auteur : CC. Date : 30/12/2026. GO fiche du gérant (30/12, 14:24), relayé par Guardian (8230525039). **Mise à jour du même jour après la décision du gérant de 19:58 (stock entier confirmé, variante B d'affichage, section « g bis ») et l'arbitrage du gérant (19:04 et 19:05, commentaires 8237461186 et 8237478169)** : les huit questions d'origine sont devenues des décisions (section « Décisions du gérant », en bas) et les chapitres en tiennent compte. **Aucun code avant le GO code du gérant.**

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration créée, aucune écriture, aucune base lue. **Aucun prix réel, aucun nom de station, de personne ou de fournisseur** : les valeurs sont dans le tableau privé du gérant, et dans les exemples ci-dessous elles sont des lettres ou des valeurs rondes fictives, marquées comme telles. Le fournisseur est écrit « le fournisseur ».

Livrables de ce lot, tous sous `docs/conception/` :
- cette fiche ;
- `maquettes/lot-d-revalorisation-option-a-2026-12-30.html` (maquette de l'option A, valeurs fictives ; **l'option A est remise à plus tard** par la décision 1, la maquette n'est pas modifiée) ;
- `lot-d-simulation-fictive.js` (simulation en mémoire de la marge avant et après, sans base ni réseau).

## 0. En bref

1. **Le défaut.** Les réceptions retenues depuis le 20/08 portent toutes le coût du tarif d'août, posé automatiquement (`cout_saisi_par = 'Tarif actif (auto)'`). Le gérant confirme que les prix facturés de septembre à décembre sont égaux aux tarifs du fournisseur de chaque mois. La marge de septembre à novembre est donc surestimée, et chacun de ses montants est déjà dit « estimé » parce que le coût est un coût repris (règle `cout_non_revalorise` du noyau de marge, VÉRIFIÉ dans `nexus-carburant-marge.js`, fonction `etatCoutLigne`). **S'y ajoute une erreur de donnée** : le tarif d'août du GNR enregistré dans NEXUS est la valeur d'un autre produit (le fuel domestique, ligne voisine de la lettre du fournisseur).
2. **Le correctif**, en une phrase : corriger d'abord le tarif d'août du GNR, puis remplacer, réception par réception, le coût repris par le prix facturé, **avec une trace immuable de chaque remplacement**, sans jamais toucher au prix de vente ni aux litres déjà en cuve, puis laisser le moteur existant recalculer le coût moyen dans l'ordre des livraisons. Le stock de GNR d'avant NEXUS reçoit sa valeur sur le point zéro, en une seule part confirmée, au coût de la dernière facture (décision du 30/12, 19:58).
3. **Chemin des valeurs : option B RETENUE** (décision 1) : un script d'opérateur qui lit un fichier fourni hors dépôt, simulation par défaut, empreinte du fichier, transaction unique, idempotent, exécuté par Guardian sur Test puis en Production sur GO distinct. L'option A (écran) reste pour plus tard.
4. **Sécurité** (chapitre a) : la table de trace n'ouvre **aucune écriture** à l'application. Le **trigger de non-contournement P2 est DANS ce lot** (décision 6, avis de sécurité favorable : il restreint et n'accorde aucun droit). P1 (fonction exécutable par `authenticated`) n'existe que pour l'option A, donc **hors lot** ; P3 et P4 restent **hors lot**.
5. **Le noyau de marge passe à 5 décimales** (décision 5) : il remplace `milliemes()` ; l'épreuve qui prouve qu'**aucun résultat ne change quand les coûts n'ont que trois décimales** est décrite au chapitre b.5 et au chapitre g.
6. **Prérequis** (décision 7) : les deux lecteurs sans filtre de statut sont corrigés **avant** le code du lot D, dans un lot à part (annexe 4). Ce lot-ci ne les corrige pas.
7. **Ce qui contredit ou complète le code, dit sans l'arrondir** (chapitres b.2, c.3 et c.5) : (i) la règle « confirmé » du noyau lit le **type du tarif**, pas la facture de la réception ; (ii) le noyau actuel ne portait **aucun stock initial** : le lot D ajoute une graine **confirmée** (décision du 30/12, 19:58 : stock entier au coût de la dernière facture, aucune part estimée) ; (iii) le tarif du GNR d'août se corrige par **une nouvelle ligne** (règle 2.3 de la fiche Prix du mois), **mais les réceptions d'août déjà posées gardent l'ancienne valeur tant qu'elles ne sont pas revalorisées**.

## 1. Les règles du gérant, reprises telles quelles

| # | Règle validée | Où elle se retrouve dans la fiche |
|---|---|---|
| 1 | Le coût d'une réception est le prix facturé de cette réception, à 5 décimales. | chapitres a, b ; question 5 |
| 2 | Un nouveau tarif ne s'applique JAMAIS aux litres déjà en cuve. Le coût moyen se recalcule dans l'ordre chronologique des livraisons, avec le moteur existant (`calculerCmpApresLivraison`, « un seul calcul, une seule voix », référentiel 12.4). | chapitres b, e, g |
| 3 | Le tarif de décembre n'est pas reporté sur les mois précédents. | chapitres b, d |
| 4 | Le stock de GNR d'avant NEXUS est valorisé au coût du dernier achat de GNR (antérieur à NEXUS) ; la valeur et sa source datée (bon, facture) sont dans le tableau privé. Ensuite, chaque livraison de GNR fait évoluer le coût moyen. | chapitre c |
| 5 | Le prix de vente n'est PAS modifié par ce lot. | chapitre h ; la simulation garde le même prix de vente avant et après |

**Précisions de l'arbitrage (19:04 et 19:05).** Règle 1 : l'arbitrage rappelle qu'une facture vérifiée affiche son prix à 4 décimales alors que son total tombe juste à 5 décimales ; le coût de la réception est donc bien celui à 5 décimales. Règle 4 (**remplacée le 30/12 à 19:58**, voir la mise à jour ci-dessous) : pour le GNR, la valeur initiale avait deux parts de même coût ; elle est désormais **une seule part confirmée, au coût de la dernière facture** ; le gérant confirme qu'il n'y a eu aucun achat de GNR depuis. Pour le GO et le SP95 : **aucune correction du stock d'avant NEXUS** (décision 4 : selon le gérant, l'écart avec le coût actuel est négligeable ; cette fiche ne reprend aucun chiffre à son compte).

**Pourquoi la règle 2 ne coûte rien à garantir.** VÉRIFIÉ dans le code : le coût moyen n'est stocké nulle part dans ce périmètre. Le noyau de marge le recalcule à chaque lecture, en rejouant les livraisons triées par date (`cmpAuxVentes` appelle `M.calculerCmpApresLivraison` livraison après livraison). Corriger le coût d'UNE ligne ne peut donc affecter que les ventes postérieures à cette livraison : les litres déjà vendus avant elle gardent le coût moyen d'alors. DÉCLARÉ : je n'ai pas cherché de colonne de coût moyen stockée dans d'autres modules ; une recherche de `cmp` dans les migrations ne renvoie que la couche d'API normalisée et la migration du snapshot de prix, sans colonne qui le porte.

## a. La trace : table d'historique immuable

### a.1 Ce qu'elle contient

Une table append-only, **une ligne par correction** (proposition de nom : `carburant_cout_revalorisations`, qui **remplace** le nom provisoire `carburant_reception_revalorisations` de la section 6.2 de `prix-du-mois-historises-fiche.md`, puisque la table couvre aussi le stock initial ; ce nom restait « à fixer au lot D »).

| Colonne | Contenu |
|---|---|
| `id` | identifiant de la correction |
| `site` | site de la ligne corrigée (clé du filtrage par RLS) |
| `cible_type` | `ligne_reception`, `stock_initial` ou `tarif_achat` (correction du tarif GNR d'août, chapitre c.5) |
| `ligne_id` | la ligne de `carburant_reception_visite_lignes`, ou nulle |
| `stock_reference_ligne_id` | la ligne de `carburant_stock_reference_lignes` (chapitre c), ou nulle |
| `tarif_id` | la ligne de `carburant_tarifs_achat` **posée** par une correction de tarif, ou nulle ; **un CHECK impose exactement l'un des trois identifiants** (comparaison de nullité seulement, sans fonction : « un CHECK exige EXECUTE de l'écrivain ») |
| `visite_id`, `date_visite`, `carburant` | recopiés à l'écriture pour que la trace se lise seule |
| `cout_avant`, `cout_apres` | en €/L, **5 décimales**, jamais nuls ensemble ; `cout_avant` peut être nul (« sans coût ») |
| `source_avant_id`, `source_apres_id` | le tarif d'origine et le tarif retenu (`carburant_tarifs_achat.id`), ou nuls |
| `source` | `facture` (coût d'une réception confirmé par sa facture), `tarif` (tarif du mois), `stock_initial`, `correction_tarif` ou `retour` (retour arrière) |
| `reference_piece` | **référence de la pièce de la RÉCEPTION** : le numéro de la facture (ou du bon) qui confirme le coût de cette réception ; **donnée de la base, jamais du dépôt** ; **obligatoire** pour `source = 'facture'` (le script refuse la ligne sinon) |
| `reference_tarif` | **référence du TARIF** appliqué : **le numéro de l'arrêté préfectoral du mois accompagné de la date de la lettre mensuelle du fournisseur** qui le reprend (décision 2, précision du 19:05) ; copiée de `carburant_tarifs_achat.source_reference` à l'écriture, pour que la trace se lise seule ; **donnée de la base, jamais du dépôt** |
| `motif` | texte non vide (CHECK `motif <> ''`) |
| `auteur_id` | `auth.uid()` quand il existe (écran), nul pour un script d'opérateur |
| `auteur_libelle` | texte non vide : le nom affiché, ou « Opérateur : Guardian » pour un script |
| `lot` | nom du lot de revalorisation (clé d'idempotence, chapitre d) |
| `annule_la_correction_id` | pour une ligne `source = 'retour'` : la correction qu'elle défait |
| `cree_le` | horodatage, `default now()` |

**Idempotence.** Un index **unique** sur `(lot, cible_type, coalesce(ligne_id, stock_reference_ligne_id, tarif_id))` : rejouer le même lot ne crée aucune seconde ligne. Une correction dont le nouveau coût est **égal** à l'ancien n'écrit rien (aucune trace de non-événement).

**Une ligne de retour n'est pas une suppression** : défaire une correction en ajoute une, `source = 'retour'`, qui pointe vers la première et restaure `cout_avant` (chapitre f). La précédente unicité ne la gêne pas car elle porte un autre `lot` (`retour-<lot>`).

### a.2 Droits : ce que la table accorde, et ce qu'elle n'accorde pas

Modèle exact des deux précédents du dépôt, `carburant_index_corrections` (`20261016230000`) et `journal_decisions_corrections` (`20261214180000`).

1. **RLS activée**, une seule policy `select` : lecture réservée aux rôles `manager` et `gerant` **du même site** (`site = current_employee_site_id()` et rôle dans la liste), avec la variante « créateur » déjà utilisée par `select_carburant_index_corrections` (`je_suis_createur()` et `sites.acces_createur_autorise`). C'est le **filtrage par site par RLS** demandé.
2. **Aucune policy INSERT, UPDATE, DELETE** pour l'application : aucune écriture par `authenticated`.
3. **Les privilèges de table sont retirés rôle par rôle** : `revoke all … from public`, `… from anon`, `… from authenticated`, puis seulement `grant select … to authenticated`. Il faut **nommer chaque rôle** (leçon « `revoke from public` ne ferme pas `anon` » et leçon « une vue hérite aussi des default privileges » : les droits arrivent par des `default privileges` en grants nommés, y compris pour `service_role`). Après application, **lire `relacl` de la table et mordre** : tenter réellement un `insert`, un `update`, un `delete` et un `truncate` sous `anon` puis `authenticated`, dans un bloc qui attrape `insufficient_privilege`, sur Test.
4. **Immuabilité par trigger** : `before update or delete` qui lève une exception, **et** `before truncate` (instruction) qui lève aussi. Le `revoke truncate` ne suffit pas à lui seul à cause de la dette connue « `TRUNCATE` ouvert à `anon` et `authenticated` » (la politique de ligne ne protège pas contre `TRUNCATE`) : on ferme le droit **et** on pose le trigger d'instruction.
5. **Leçon « la cascade déclenche l'immuabilité »** (appliquée dès la conception) : la clé étrangère `ligne_id` est posée **sans `on delete cascade`** (`no action`). Conséquence assumée et à écrire dans le commentaire de la table : une ligne de réception qui porte une trace **ne peut pas être supprimée**, pas plus que sa visite. C'est le sens de « historique immuable » ; aucun nettoyage de données de test ne doit reposer sur `delete` pour ces lignes (sur Test, cloisonner par site ou par date, comme pour le journal FDJ).
6. **Pas de colonne générée** (piège 42P17), **pas d'`upsert`** côté application (piège « un upsert valide la ligne avant le conflit » et « `excluded.*` exige SELECT ») : l'idempotence se fait par `insert … on conflict (index unique) do nothing`, **à l'intérieur d'une fonction qui appartient au propriétaire**, donc sans dépendre d'un droit de l'écrivain ; je le **prouverai sous les vrais rôles sur Test** (aucune lecture de la base n'a été faite pour cette fiche).

### a.3 Les privilèges qu'il faudrait, et pourquoi (à arbitrer par la sécurité, aucun n'est pris)

| Réf. | Privilège | Pourquoi il faudrait | Nécessaire pour |
|---|---|---|---|
| P0 | **Aucun** nouveau droit pour `anon` ni `authenticated` sur la table de trace, hors lecture. | La trace s'écrit seulement par des fonctions du propriétaire. | **dans le lot** |
| P2 | Un trigger `after update of cout_achat_par_litre, prix_achat_source_id, prix_achat_override` sur `carburant_reception_visite_lignes`, fonction `SECURITY DEFINER` (propriétaire), `search_path` figé à `public`, `EXECUTE` retiré à `public`, `anon`, `authenticated`. Il écrit la trace quand le coût change **par n'importe quel chemin**. | **Aujourd'hui, la policy `update_carburant_reception_visite_lignes` laisse un manager, un gérant ou le pompiste du jour réécrire le coût sans trace**, et `enregistrerCoutAchatLigne` (`nexus-carburant-donnees.js`, vers la ligne 1387) le fait déjà sans motif ni ancienne valeur. Sans P2, la trace serait contournable. | **DANS CE LOT** (décision 6 : avis de sécurité favorable, il restreint et n'accorde aucun droit) |
| P1 | `EXECUTE` sur une fonction `SECURITY DEFINER` « revaloriser une ligne » **à `authenticated`**, avec `revoke … from public` **et** `revoke … from anon` explicites (puis vérifier `proacl` : attendu `postgres`, `authenticated`, `service_role`). | L'écran du gérant (option A) ne peut pas écrire la ligne et la trace en une transaction sans elle. | **option A seulement : hors lot** (A est remise à plus tard, décision 1) |
| P3 | Retirer `update (cout_achat_par_litre, cout_saisi_par, prix_achat_source_id, prix_achat_override)` de `authenticated` au niveau des colonnes. | Ferme l'écriture directe des colonnes de coût. **Casserait** `enregistrerCoutAchatLigne` tant qu'il n'est pas migré vers une fonction tracée. | **hors lot** (décision 6) |
| P4 | Un rôle d'opérateur dédié. | Inutile : l'option B s'exécute avec le rôle de maintenance déjà utilisé pour les scripts de reprise. | **hors lot** (décision 6) ; l'option B n'exige **aucun privilège nouveau** |

**Ce qui change pour le trigger P2 maintenant que l'option B est retenue.** **Le trigger est le SEUL écrivain de la trace des lignes de réception** (et un jumeau, mêmes règles, couvre les colonnes de coût du point zéro). Le script (option B) ne l'écrit pas lui-même : il pose, dans sa transaction, des variables de session locales (`nexus.revalorisation_auteur`, `_motif`, `_lot`, `_source`, `_reference_piece`, `_reference_tarif`) puis met la ligne à jour ; le trigger lit ces variables **comme libellés seulement**. Conséquence voulue : **aucune variable ne peut faire disparaître une trace** (un rôle qui en poserait ne ferait que mal étiqueter la sienne, ce qui reste visible : `auth.uid()` est toujours enregistré quand il existe). Toute modification du coût **sans** variables est tracée avec le motif « non précisé (modification directe) ». Le trigger ne s'exécute que si le coût, la source ou l'`override` **changent réellement** (`when (old … is distinct from new …)`), ce qui donne l'égalité sans trace. L'index unique d'idempotence est **partiel** (`where lot is not null`) : deux modifications directes successives de la même ligne, sans lot, restent possibles et toutes deux tracées. La seule trace écrite hors trigger est celle de la **correction du tarif** (nouvelle ligne de tarif, chapitre c.5), par le script, dans la même transaction.

**Lecture de P2 sur un point à prouver, non à supposer.** Un trigger `SECURITY DEFINER` s'exécute avec les droits de son propriétaire ; il ne dépend donc ni de l'`EXECUTE` de l'écrivain ni d'une policy `insert` (c'est la différence avec un CHECK, qui s'évalue avec les droits de l'écrivain). Je ne l'ai pas prouvé sur la vraie base : l'épreuve de Test doit le mesurer avec les rôles réels.

**Le trigger ne doit pas croire une variable de session pour décider d'une autorisation.** Un script d'opérateur donne l'auteur et le motif par des variables de session (`set_config('nexus.revalorisation_auteur', …, true)`) ; n'importe quel rôle peut en poser une. Le trigger s'en sert **comme libellé uniquement**, enregistre toujours `auth.uid()` quand il existe, et un coût modifié sans motif fourni est tracé avec le motif « non précisé (modification directe) », jamais refusé silencieusement ni accepté sans trace.

## b. L'application : ce qui est écrit, et comment NEXUS distingue « confirmé » de « repris »

### b.1 Ce qui est écrit dans `carburant_reception_visite_lignes`

Pour chaque réception corrigée, **une seule mise à jour de la ligne retenue** (jamais la ligne d'une visite `annulee_doublon` ou `en_cours`, jamais une ligne sans coût à créer) :

| Colonne | Valeur écrite |
|---|---|
| `cout_achat_par_litre` | le prix facturé, **5 décimales** (règle 1) |
| `cout_saisi_par` | « Revalorisation » suivi du lot (script) ou du nom de l'auteur suivi de « (revalorisation) » (écran) |
| `cout_saisi_le` | l'instant de l'écriture |
| `prix_achat_source_id` | **le tarif du MÊME mois que la visite**, source `facture_fournisseur` (voir b.2) ; le tarif de décembre n'est donc **jamais** lu pour une réception de septembre (règle 3) |
| `prix_achat_override` | `false` dans le cas normal ; `true` seulement si le prix facturé de cette réception **diffère** du tarif de son mois (motif obligatoire dans `prix_achat_override_motif`) |

Le prix de vente n'est lu ni écrit (règle 5). Aucune autre colonne n'est touchée. La ligne et sa trace sont écrites **dans la même transaction** (chapitre a).

**Les deux références distinctes** (décision 2, précision du 19:05). La source des tarifs mensuels est **la lettre mensuelle du fournisseur, qui reprend l'arrêté préfectoral du mois** ; les factures appliquent ensuite ce tarif. Il y a donc deux références, qui ne se confondent jamais :
- **la référence du tarif** : le numéro de l'arrêté du mois **et** la date de la lettre. Elle vit sur la ligne de tarif (`carburant_tarifs_achat.source_reference`, déjà existante) et est copiée dans la trace (`reference_tarif`) ;
- **la référence de la pièce de la réception** : le numéro de la **facture** qui confirme le coût de CETTE réception. Elle n'a aujourd'hui **aucune colonne** sur la ligne de réception : elle vit dans la trace (`reference_piece`), obligatoire pour `source = 'facture'`.
Aucun numéro d'arrêté, aucune date de lettre, aucun numéro de facture n'est écrit dans le dépôt : ils sont dans le tableau privé du gérant et ne passent que par le fichier hors dépôt de l'option B.

### b.2 Comment le noyau décide « estimé » ou « confirmé » aujourd'hui (VÉRIFIÉ)

`etatCoutLigne(ligne, tarifSource, dateVisite)`, dans `nexus-carburant-marge.js`, décide ainsi :
1. pas de coût : « sans coût » ;
2. **`prix_achat_override = true` : confirmé** (coût choisi à la main) ;
3. tarif source de type `facture_fournisseur` **du même mois que la visite** : **confirmé** ;
4. tarif source `bareme` du même mois : estimé (`cout_repli_reference_fournisseur`) ;
5. **tout autre cas, dont tout tarif d'un mois antérieur : estimé, `cout_non_revalorise`**. C'est la situation actuelle de septembre à décembre : la ligne pointe le tarif d'août.

**Ce que la règle lit, et ce qu'elle ne lit pas (constat à dire sans l'arrondir).** Le cas 3 décide sur le **type du tarif** (`facture_fournisseur`) et sur le mois. Or, d'après l'arbitrage, la source du tarif est la lettre du fournisseur et c'est la **facture de la réception** qui confirme le coût de chaque réception. Le noyau **ne lit pas** cette facture : sa référence est dans la trace, que le noyau ne lit pas. **Aujourd'hui les deux coïncident** : le gérant confirme que le prix facturé égale le tarif du mois, et les trente réceptions retenues ont chacune leur pièce (décision 3 : y compris celle du 23/11). Le risque est **futur** : une réception sans facture pointant le tarif du mois serait lue « confirmée » à tort. Mesure retenue pour ce lot, sans changer la règle du noyau : **le script refuse une ligne `source = 'facture'` sans `reference_piece`** (épreuve du chapitre g) ; la règle du noyau et son éventuel durcissement (lire la trace) restent hors lot et sont notés au chapitre h.

**Conséquence : aucune règle du noyau n'a à changer pour que la part « coût » devienne confirmée.** Il suffit que la ligne pointe le tarif facturé du **même mois** (cas 3) ou porte `override = true` avec motif (cas 2). La marge passe d'« estimée » à « confirmée » sur la part coût, réception par réception, au rythme de la revalorisation, et les réceptions pas encore revalorisées restent « estimées » : l'avancement se voit.

### b.3 Ce qui reste estimé, même après (SIMULÉ, chapitre e)

Une règle indépendante du lot D reste en vigueur : **les quarts d'un jour de livraison sont estimés** (`livraison_dans_le_quart`), parce que l'heure de livraison n'est pas rapprochée des quarts. La simulation montre donc, après revalorisation, une grande majorité de litres confirmés, mais pas tous. Ce n'est pas un défaut du lot ; la fiche le dit pour que l'écart de lecture ne surprenne pas.

### b.4 « Repris (auto) » contre « Facture » à l'écran

La distinction affichée **ne s'invente pas dans une page** : elle vient de la même fonction `etatCoutLigne` (déjà exportée par le noyau), donc d'une seule voix (référentiel 12.4). Deux pastilles : « Repris (auto) » quand le noyau dit `cout_non_revalorise`, « Facture » quand il dit confirmé par la source. Une épreuve interdit la décision locale dans la page, avec un mutant « décision recopiée dans la page ».

### b.5 Le noyau passe à 5 décimales (décision 5)

**Constat (VÉRIFIÉ).** Le coût est converti en **millièmes** d'euro par litre par `milliemes()` (`nexus-carburant-marge.js`, ligne 325, utilisée aux lignes 419 et 420 pour le coût moyen et le coût de la première livraison coûtée), et toute l'arithmétique exacte du noyau est construite sur cette échelle : `Fr.euros()` divise par 1000 (ligne 24), l'arrondi du montant passe par `d * 1000n` (ligne 97), et les entrées de `analyser` sont des prix et des coûts en millièmes.

**Changement à écrire au lot de code.** Une **seule constante d'échelle** (100 000 au lieu de 1 000) remplace ces trois endroits ; `milliemes()` devient une conversion en cent-millièmes (`Math.round(euros * 100000)`) ; le prix de vente, saisi à trois décimales, devient exact par un facteur 100. Aucune seconde formule : c'est le même code, à une autre échelle. L'unité est exportée pour que les épreuves qui construisent des intervalles à la main (`test_carburant_marge_identique_reference.js`) multiplient leurs entrées au lieu de recopier des constantes.

**L'épreuve qui prouve « aucun résultat ne change quand les coûts n'ont que trois décimales ».** Un jeu de scénarios (au moins les 13 scénarios de la référence avant/après, `marge-resultats-avant-detail-20261231.json`, **plus** deux jeux de coûts à trois décimales : sans livraison dans le quart, avec livraison dans le quart) est rejoué avec le noyau cible. La comparaison se fait **en euros exacts** (fraction réduite), et non sur les nombres sérialisés en millièmes, qui changeront d'échelle : la référence est donc **régénérée en euros** par le noyau de `production` AVANT le changement, puis committée ; l'épreuve vérifie ensuite l'égalité exacte des totaux, des marges, des compteurs et de `dansTotal`. **Mutants** : (1) le coût est encore arrondi au millième après la conversion (`Math.round(x * 1000) * 100`) : l'épreuve « un coût à 5 décimales est conservé » échoue ; (2) l'échelle d'`euros()` n'est pas changée (résultats ×100) : l'épreuve d'égalité échoue ; (3) le prix de vente n'est pas multiplié par 100 : l'égalité échoue ; (4) l'arrondi du montant en euros reste à `d * 1000n` : l'égalité échoue.

**Autres épreuves touchées par le changement d'échelle** : `test_carburant_marge_identique_reference.js` (entrées en millièmes, 24 mutants à rejouer, aucun mutant perdu) ; `test_carburant_marge_assemblage.js` ; `test_carburant_marge_detail_20261231.js` (sa référence sérialisée en millièmes, d'où la régénération en euros ci-dessus) ; `test_carburant_marge_statut_receptions_20261231.js` (compare deux sorties du même noyau : inchangée en principe) ; `test_carburant_marge_affichage.js` et `test_carburant_marge_page_reelle.js` (ce qui s'affiche ne change pas à trois décimales : à confirmer par le rejeu). La référence de la fiche marge (`marge-stock-carburant-calculs`) reste la référence : l'épreuve d'identité doit continuer à la retrouver à l'échelle près.

**Effet attendu (DÉCLARÉ, non mesuré sur des données réelles).** Un arrondi au millième fait au plus 0,0005 €/L d'erreur sur le coût d'une vente ; au cent-millième, au plus 0,000005 €/L. La simulation fictive du chapitre e montre l'ordre de grandeur de l'écart entre les deux sur ses données inventées.

### b.6 Ce que le lot D code changera encore dans le noyau

La lecture du stock initial en une part confirmée (chapitre c.3), sous forme de graine. Rien d'autre.

## c. Le stock initial GNR et le tarif GNR d'août

### c.1 Pourquoi il faut une valeur, et ce que le noyau fait sans elle (VÉRIFIÉ)

Pour un carburant **sans aucune livraison coûtée**, le noyau le classe `aucun_cout` : « Marge non calculable : coût du stock inconnu ». Pour un carburant dont la **première livraison coûtée** arrive après des ventes, ces ventes reçoivent le coût de cette première livraison, avec le cas `stock_initial_sans_cout` (estimé). Plus généralement, `calculerCmpApresLivraison` rend simplement le coût de la livraison quand `cmpPrecedent` est nul : **le stock présent avant la première livraison n'est pas pondéré du tout**. C'est exactement l'écart que la règle 4 corrige pour le GNR. Pour le GO et le SP95, le gérant a tranché de **ne rien corriger** (décision 4) : leur comportement actuel reste celui d'aujourd'hui.

### c.2 Où stocker la valeur (décision 4 : le point zéro)

Le gérant retient l'emplacement recommandé par cette fiche : **le point zéro `carburant_stock_reference_lignes`**, et non une ligne de `carburant_tarifs_achat` comme le proposait la section 6.3 de `prix-du-mois-historises-fiche.md` (qui reçoit une mention de renvoi).

| | A. Ligne de `carburant_tarifs_achat`, `source_type = 'stock_initial'` (6.3) | **B. Colonnes sur `carburant_stock_reference_lignes` (le point zéro)** (retenu) |
|---|---|---|
| Migration | change le CHECK de `source_type` | quelques colonnes nulles ajoutées, rien d'autre |
| Contamination | le trigger `carburant_resoudre_prix_achat_snapshot` prend le dernier tarif dont `date_effet` est antérieure ou égale à la visite : une ligne « stock initial » serait choisie pour une livraison de GNR sans tarif du mois ; il faudrait modifier ce trigger et tous les lecteurs de tarifs | aucune : le point zéro n'est lu par aucun résolveur de tarif |
| Sens métier | le stock initial n'est pas un tarif | le point zéro porte **déjà** les litres du stock initial (`stock_reel`) et sa date |

### c.3 La valeur initiale du GNR : UNE seule part confirmée (décision 4, précisée le 30/12 à 19:58)

**Règle du gérant (30/12, 19:58, relayée par Guardian).** Le stock de GNR d'avant NEXUS est valorisé **ENTIÈREMENT au coût de la dernière facture**, comme coût **confirmé**, la source étant cette facture. Il n'y a **aucune part estimée**, aucune part « confirmée » et « estimée » côte à côte, aucune règle « part estimée consommée d'abord ». Cette décision **remplace** la version du 30/12 matin (deux parts), qui n'est plus décrite que pour mémoire dans l'historique du dépôt.

**Structure de données (sans chiffre).** Sur la ligne du point zéro du GNR (`carburant_stock_reference_lignes`), trois colonnes nulles par défaut :

| Colonne | Contenu |
|---|---|
| `cout_initial_par_litre` | le coût de la dernière facture, **5 décimales**, pour **tout** le stock |
| `cout_initial_date` | la date de cette dernière facture |
| `cout_initial_reference_piece` | la référence de la **facture** |

Un CHECK impose : les trois colonnes toutes nulles, ou toutes renseignées (coût positif ou nul, date, référence non vide). L'écriture se fait par **une seule ligne de trace** (cible `stock_initial`, `source = 'facture'`, motif « décision du gérant : stock entier au prix de la dernière facture »). Les litres sont ceux de `stock_reel`, déjà portés par le point zéro.

**Comment le noyau les lit.** En entrée de `analyserMarge`, `stocksInitiaux[carburant] = { cout, litresStock, dateRef }`. Le noyau en fait une **graine** (une première livraison coûtée, de quantité `stock_reel`, antérieure à tout) : le coût moyen de départ est `cout`, pondéré avec le stock par `calculerCmpApresLivraison` à la première livraison, **aucune seconde formule**. La graine est **confirmée** : elle ne crée **aucun cas d'estimation** nouveau. Le cas `stock_initial_sans_cout` ne reste que pour un carburant **sans** valeur initiale (le GO et le SP95, inchangés).

**VÉRIFIÉ en test (mémoire, sans base) : la règle `chaine` n'est pas touchée par la graine** (c.4). La première livraison coûtée est la graine ; le montant est identique, et ne porte rien d'estimé du fait du stock initial.

### c.4 La règle `chaine` et la graine (VÉRIFIÉ, constat de code)

Dans `analyserMarge`, pour chaque vente, `chaine = livsNoyau.find(l => l.cout != null && l.date <= v.date && l._etat.estime)` : dès qu'une livraison **estimée** existe dans le passé, toutes les ventes suivantes sont marquées estimées. La graine du stock initial étant **confirmée** (c.3), elle n'entre pas dans cette recherche : **aucun changement de la règle `chaine` n'est nécessaire**. Si, plus tard, une part estimée devait exister (réception sans facture, prix de vente déduit), le suivi des litres restants de cette part serait à concevoir à ce moment ; il n'est pas livré ici.

### c.5 La correction du tarif GNR d'août enregistré dans NEXUS (décision 4)

**Le constat.** La valeur enregistrée pour le GNR d'août est celle du fuel domestique (la ligne voisine de la lettre du fournisseur), pas celle du GNR. Aucune valeur n'est écrite ici.

**Comment elle se corrige.** Par **une nouvelle ligne** de `carburant_tarifs_achat`, de **même `date_effet`** que la ligne erronée, avec le prix d'achat du GNR, `source_type = 'facture_fournisseur'` et `source_reference` = la référence du tarif (arrêté du mois et date de la lettre, dans le tableau privé). C'est la **règle 2.3** de la fiche Prix du mois : à même `date_effet`, la plus récente à la création gagne (`order by date_effet desc, created_at desc` du trigger de snapshot ; départage au `created_at`, puis `id`, à garantir dans `resoudreTarifActifParmi`, garde-fou 1 de 2.3). **L'ancienne ligne reste en base** comme preuve.
- **Pourquoi pas la mise à jour de la ligne.** La policy `update_carburant_tarifs_achat` l'autoriserait, mais le **lot E** (immuabilité de `carburant_tarifs_achat`, section 4.3 et Q7 de la fiche Prix du mois) refusera de modifier `carburant`, `date_effet` et `prix_*`. Une **insertion** reste compatible avec le lot E ; c'est aussi la façon dont toute correction de tarif est déjà prévue.
- **Le prix de vente n'est pas touché (règle 5)** : la ligne de correction **recopie telle quelle** le prix de vente de la ligne erronée (une ligne porte les deux prix ; une valeur de vente absente ou différente changerait la résolution du prix de vente d'août). L'épreuve compare les deux.
- **Qui l'écrit.** Le **même script** (option B), **première étape** de sa transaction, avec une ligne de fichier de cible `tarif_achat` ; trace : cible `tarif_achat`, `source = 'correction_tarif'`, `source_avant_id` la ligne erronée, `tarif_id` la ligne posée, `cout_avant` l'ancien prix d'achat, `cout_apres` le nouveau. Idempotence : `(site, carburant, date_effet, source_reference)` identique arrête le script. Retour arrière : une ligne `retour` ne supprime pas la ligne de tarif ; **elle en pose une troisième** qui recopie l'ancienne valeur (même règle 2.3).

**Ce que cela change pour les réceptions d'août.** **Corriger le tarif ne corrige AUCUNE réception déjà posée** : le trigger de snapshot fige le coût à la création de la ligne (`cout_achat_par_litre` et `prix_achat_source_id`) et ne le recalcule jamais. Les réceptions de GNR retenues depuis le 20/08 (celles d'août comprises) portent donc encore l'ancienne valeur et **pointent encore la ligne erronée**. Elles sont revalorisées par le même script, **après** la correction du tarif, avec la nouvelle ligne pour source (même mois que la visite : « confirmé » par la règle du noyau). Une réception d'août dont le prix facturé égale le tarif **corrigé** est donc **modifiée** (l'ancien coût était faux), contrairement à une réception d'août de GO ou de SP95, dont le tarif d'août était le bon (aucune trace, égalité). Le coût moyen du GNR est ensuite recalculé à la lecture dans l'ordre des livraisons.

## d. Le chemin des valeurs sans passer par le dépôt

Les valeurs (prix facturés, références de pièces, coût du stock initial) vivent dans le **tableau privé** du gérant. Elles ne doivent jamais apparaître dans le dépôt, une PR, #409 ou un journal de CI.

### d.1 Option A : un écran de revalorisation pour le gérant (POUR PLUS TARD, décision 1)

**Remise à plus tard par le gérant.** Rien de cette section n'est dans le lot D. Elle est gardée pour le jour où des corrections isolées se répéteraient ; elle exigerait alors P1 et son arbitrage de sécurité. La maquette est conservée telle quelle.

Une réception à la fois, avec confirmation visible. Maquette : `maquettes/lot-d-revalorisation-option-a-2026-12-30.html` (Nuit et Jour, 390 et 1 280 px, valeurs fictives).

Fiche de conception de l'écran (référentiel, section 7) :
1. Utilisateur cible : gérant (manager en lecture).
2. Besoin principal : remplacer le coût repris d'une réception par le prix facturé, sans erreur de saisie.
3. Trois informations à comprendre en premier : combien de réceptions restent à revaloriser ; le coût actuel et son origine ; ce que va changer la confirmation.
4. Actions : « Revaloriser la première », « Confirmer la revalorisation », « Annuler cette correction », « Réception suivante ».
5. Canevas : liste puis fiche d'une réception ; pas de graphique.
6. Composants réutilisés : cartes, lignes et pastilles de `Carburants Performance` (comme la maquette de décision d'écart de réception).
7. Réservé aux détails : l'historique de la trace d'une ligne.
8. Premier écran à 375 × 812 et 1 280 × 800 : l'avancement et la première réception à traiter.
9. États : chargement, aucune réception à revaloriser, erreur de lecture, valeur refusée (prix non positif, plus de 5 décimales, motif vide), écriture refusée (visite non retenue).
10. Exceptions à la charte : aucune prévue.
11. Maquette : le fichier ci-dessus.

**Garde-fous de l'écran** : champ à 5 décimales (virgule décimale), confirmation qui **nomme l'ancien et le nouveau coût**, motif obligatoire, bouton 44 px, aucune saisie de masse, aucune mise à jour sans la fonction tracée P1.

### d.2 Option B : un script d'opérateur qui lit un fichier fourni hors dépôt (RETENUE, décision 1)

Famille de `supabase/repairs/` (comme le script de reprise de la section 6.1 de la fiche Prix du mois). Fichier : **hors dépôt**, jamais commité, **dont le chemin figure dans la liste d'exclusion du dépôt**, au format simple et plat (CSV, une ligne par réception ou par stock initial) :

`lot ; cible ; date_visite ; carburant ; bon_livraison_reference ; cout_5_decimales ; source ; reference_piece ; reference_tarif ; litres_confirmes ; motif`

Trois sortes de lignes (colonne `cible`), traitées **dans cet ordre** dans la transaction : (1) `tarif_achat` : la **correction du tarif GNR d'août** (chapitre c.5) ; (2) `ligne_reception` : le prix facturé de chaque réception retenue, avec la **référence de la facture** (`reference_piece`) et la **référence du tarif** (`reference_tarif` : arrêté du mois et date de la lettre) ; (3) `stock_initial` : la valeur initiale du GNR (chapitre c.3), avec `cout_5_decimales`, la facture du dernier achat en `reference_piece`, sa date et `litres_confirmes`. Les colonnes inutiles à une sorte de ligne sont vides.

- **Clé de rapprochement** : `(date_visite, carburant, bon_livraison_reference)` (le bon est déjà une colonne de `carburant_reception_visites`). Le script **refuse** toute ligne qui ne désigne pas **exactement une** ligne de réception retenue (zéro ou deux correspondances : arrêt de tout le lot). C'est ce qui protège du doublon du 26/08 : deux visites le même jour, une seule retenue.
- **Simulation par défaut** (« dry-run ») : sans le drapeau d'application, le script **n'écrit rien**. Il imprime, pour chaque ligne, l'ancien coût, le nouveau, la source retenue et la différence, puis le nombre de lignes, une empreinte du fichier, et la marge avant/après par mois et par carburant (chapitre e).
- **Application** : exige le drapeau explicite **et** la saisie de l'empreinte du fichier **et** du nombre de lignes imprimés par la simulation. Tout dans **une seule transaction** : s'il y a une erreur, rien n'est écrit.
- **Idempotence** : l'index unique de la trace (chapitre a) fait qu'un second passage n'écrit rien ; le script le dit (« 0 ligne appliquée, N déjà faites »). Une ligne `ligne_reception` de `source = 'facture'` **sans `reference_piece` est refusée** (chapitre b.2).
- **Variables de session** : le script pose `nexus.revalorisation_*` (auteur, motif, lot, source, références) avant chaque mise à jour ; le trigger P2 écrit la trace à partir d'elles (chapitre a.3).
- **Auteur** : `auteur_libelle = 'Opérateur : Guardian'`, `auteur_id` nul, `lot` du fichier.
- Aucun secret : le script ne lit **aucune** valeur dans le dépôt ; il ne journalise **aucun** prix dans la sortie de CI (jamais lancé en CI).

### d.2 bis Mode `--sql` : le script GÉNÈRE le SQL, Guardian l'exécute (ajouté le 01/01, GO du gérant)

Il n'existe pas de document de procédure de déploiement propre au lot D dans `docs/deploiement/` : cette section, dans la fiche du lot qui décrit déjà le script (d.2), en tient lieu. Aucun nouveau document n'a été créé.

**Pourquoi.** Guardian n'a pas, et ne doit pas avoir, le secret `NEXUS_REVALORISATION_DATABASE_URL`. L'écriture réelle passe par un SQL généré par l'outil, que Guardian lit, essaie sur Test, puis exécute en Production sur GO écrit du gérant (comme les outils de reprise).

**Usage** (aucune connexion : ni `pg`, ni client Supabase, ni réseau, ni commande ; lecture de deux fichiers, impression d'un texte) :

```
node outils/revaloriser-couts-carburant.js --sql --fichier <csv hors dépôt> --instantane <json hors dépôt> --site <site_id> [--essai]
node outils/revaloriser-couts-carburant.js --sql --retour <lot> --instantane <json hors dépôt> --site <site_id> [--essai]
```

- Le CSV est celui du script. L'**instantané** est un JSON `{ "<table>": [lignes] }`, même format que `lireTables(site)`, produit par Guardian en lecture filtrée par site : `carburant_reception_visites`, `carburant_reception_visite_lignes`, `carburant_tarifs_achat`, `carburant_stock_references`, `carburant_stock_reference_lignes` et `carburant_cout_revalorisations` (les autres tables sont facultatives). Une ligne d'un autre site est refusée. Les `numeric` rendus en texte et les dates en date-heure ISO sont normalisés.
- Planification : exactement celle du script (`lireCsv`, `planifier`, mêmes refus, même empreinte du CSV). Les arguments des appels sont ceux que reçoit le port en mémoire pour le même plan : l'outil rejoue `appliquer()` sur le port en mémoire avec un enregistreur. Un seul lot par fichier.
- Sortie : par défaut le SQL sur la sortie standard et le plan sur la sortie d'erreur ; `--essai` donne le **plan en clair SANS SQL**. `--ecrire`, `--empreinte` et `--lignes` n'existent pas dans ce mode (refusés). CSV et instantané restent hors du dépôt.

**Ce que fait le SQL** (un seul bloc `begin` ... `commit`, aucune écriture directe dans une table : seuls écrivains, les trois fonctions d'opérateur et les déclencheurs de trace) :
1. Contrôles AVANT (lecture seule, à rejouer) : traces du lot, lignes, tarifs et points zéro visés.
2. Gardes en tête : le site existe ; aucune trace du lot (idempotence par identifiant de lot) ; chaque ligne visée existe encore avec la MÊME référence de bon, le MÊME coût, la même source et la même surcharge qu'à l'instantané ; chaque couple (carburant, date d'effet) visé a le même nombre de tarifs et le même tarif courant ; chaque ligne du point zéro a la même valeur. Sinon exception avec un message clair, rien n'est écrit.
3. Les appels `carburant_poser_tarif_lot`, `carburant_revaloriser_ligne`, `carburant_poser_stock_initial`, dans l'ordre du script (tarifs, lignes, stocks), arguments positionnels dans l'ordre de `PARAMETRES` (celui de l'adaptateur réel). Après chaque appel, le statut rendu doit être celui que prévoit le plan (`applique` ou `egal`).
4. L'identifiant du tarif auquel une ligne se lie ne peut pas être écrit en dur quand le tarif est posé par le lot lui-même : il est résolu à l'exécution par la règle du script (tarif applicable à la date de la visite, lié seulement si son prix égale le coût) puis COMPARÉ à ce que le plan attend ; écart = arrêt.
5. Vérification en fin : nombre de traces du lot égal au nombre de changements du plan (un appel `egal` n'écrit pas de trace), coûts, tarifs et valeurs de point zéro posés égaux au plan.
6. Contrôles APRÈS (les mêmes requêtes).

**Deux formes du même SQL : verbeuse (lecture) et compacte (exécution).**
- Par défaut l'outil écrit la forme **verbeuse** (une instruction par garde, par appel et par vérification) : c'est celle que Guardian a relue et essayée sur Test, elle ne change pas. Pour 69 appels elle fait environ 175 Ko, trop pour être saisie dans un exécuteur SQL.
- `--compact` écrit la forme **compacte** : les valeurs du plan sont dans UNE liste JSON (`v_p`, une ligne par appel : type, statut attendu, numéro de ligne CSV, valeurs à poser, valeurs de l'instantané), et trois boucles plpgsql la parcourent (gardes, appels, vérifications). Mesuré sur un plan fictif de 69 appels (6 tarifs, 60 lignes, 3 points zéro, 5 lignes déjà à la valeur visée) : environ 22 Ko. Le choix du défaut : on ne change pas en silence la forme déjà relue ; Guardian demande `--compact` pour exécuter et garde la verbeuse pour lire. Les deux formes portent les mêmes empreintes (CSV et instantané) dans leur en-tête et sont générées du même plan.
- **Même sémantique** : mêmes gardes, mêmes arguments dans le même ordre, mêmes statuts attendus, mêmes vérifications finales. L'épreuve compare les deux formes à l'enregistreur du port en mémoire (même journal d'appels). Les messages d'erreur du compact sont courts, en ASCII, préfixés `rev:` (`site inconnu`, `lot deja trace`, `tarif csv N : nombre change`, `tarif csv N : courant change`, `ligne csv N a change`, `point zero csv N a change`, `tarif applicable csv N change`, `csv N statut X au lieu de Y`, `traces X au lieu de N`, `verif tarif csv N`, `verif ligne csv N`, `verif point zero csv N`). `N` est le numéro de ligne du CSV.
- Les contrôles avant et après du compact sont resserrés (par lot et par dates de visite, sans lister chaque identifiant) ; ceux de la verbeuse restent par identifiant.
- `--compact` vaut aussi pour `--retour` ; `--essai` reste sans SQL dans les deux cas.

**Comment exécuter la forme compacte (Guardian).**
1. Générer avec le même CSV, le même instantané et le même site : `--sql --compact ...` (et, pour relire, la même commande sans `--compact`).
2. Rejouer les contrôles AVANT (lecture seule, en tête du fichier).
3. Envoyer le fichier ENTIER, du `begin;` au `commit;`, en UN SEUL appel de l'exécuteur SQL, sous le rôle propriétaire. Ne pas le découper : le bloc `do` et la transaction doivent rester ensemble ; un découpage ferait exécuter le `commit` sans les gardes.
4. Lecture du résultat : une erreur `rev: ...` annule tout : le bloc `do` échoue, la transaction est abandonnée et le `commit` qui suit ne valide rien (sur une transaction en erreur il agit comme un `rollback`). Rien n'est écrit ; le confirmer avec les contrôles. Sans erreur, rejouer les contrôles APRÈS : une trace par changement du plan, coûts égaux au plan.

**Ce que vérifie le compact, garde par garde** : le site existe ; aucune trace du lot ; pour chaque tarif, le nombre de tarifs de la date et le tarif courant sont ceux de l'instantané ; pour chaque ligne, le bon, la date, le carburant, le coût, la source, la surcharge et le statut de visite sont ceux de l'instantané ; pour chaque point zéro, coût, date et pièce sont ceux de l'instantané ; le tarif auquel une ligne se lie à l'exécution est celui du plan ; chaque appel rend le statut attendu ; en fin, le nombre de traces du lot est celui du plan, et les coûts des tarifs, des lignes (avec leur source) et des points zéro sont ceux du plan.

**Non prouvé pour le compact** (aucune base ici) : la syntaxe plpgsql de la forme pilotée par les données. Guardian doit l'essayer sur Test : le `for e in select value from jsonb_array_elements(v_p) with ordinality as t(value, o) order by o loop` (variable `e` de type `jsonb`), les lectures `e->>N` avec transtypage (`(e->>4)::numeric`, `(e->>15)::boolean`, `(e->>14)::uuid` sur une valeur JSON nulle), l'égalité `e->>0 = 't'`, la comparaison `v_r ->> 'statut' is distinct from e->>1`, et que l'ordre des éléments du tableau est conservé. Mesurer aussi le rôle (`select current_user`) comme pour la verbeuse.

**Libellé du plan en `--essai`** : une ligne au statut attendu `egal` affiche « coût inchangé : X (déjà à la valeur visée) » (et non plus « coût vide -> X »).

**`--retour <lot>`** est possible, parce que le retour existant rejoue la trace du lot à l'envers par les mêmes fonctions (lot `retour-<lot>`, source `retour`) : le SQL reprend les opérations de `operationsDeRetour` calculées sur l'instantané (qui doit donc contenir les traces du lot). Gardes : les traces du lot à défaire sont toujours aussi nombreuses qu'à l'instantané, le lot de retour est absent, chaque cible est inchangée. Comme dans le script, un tarif NEUF (sans prédécesseur) ne se retire pas : il est rappelé en commentaire `RESTE` et n'est pas défait par ce SQL ; s'il ne reste aucune opération, l'outil refuse.

**Rôle d'exécution et identité de service (lu dans `20261230200000_carburant_cout_revalorisations.sql`).**
- Les trois fonctions d'opérateur sont `security invoker` : elles n'ajoutent aucun droit à l'appelant. Le SQL doit donc tourner sous un rôle qui a `EXECUTE` sur elles ET les droits `UPDATE` / `INSERT` sur les tables touchées.
- `EXECUTE` est révoqué par rôle pour `public`, `anon`, `authenticated` et `service_role` (aucun `grant`) : seul le **propriétaire** (le rôle `postgres`, comme `psql`) les appelle. Le SQL doit tourner sous le rôle propriétaire, celui que l'exécuteur SQL de Guardian utilise s'il se connecte en `postgres` (à confirmer par Guardian avec `select current_user, session_user` avant de lancer ; l'outil ne peut pas le savoir).
- **Aucune identité de service n'est nécessaire, et elle n'aiderait pas.** Les trois fonctions ne lisent ni `auth.role()` ni `request.jwt.claims` (aucune garde de rôle interne : leurs gardes portent sur les valeurs, le lot, l'auteur, le motif, la source). Poser `request.jwt.claims` à `service_role` ne donnerait aucun droit d'exécution, puisque `service_role` est révoqué : il ne changerait que `auth.uid()` / `auth.role()`, jamais le rôle SQL. Le SQL généré ne pose donc aucune identité de service.
- La trace est écrite par des déclencheurs `security definer` : `auth.uid()` reste vide sans session authentifiée, `session_user` est enregistré ; l'auteur du lot (`Opérateur : Guardian`) est celui du script, posé par la fonction dans `nexus.revalorisation_*`.
- Lu : aucun déclencheur des trois tables ne teste un rôle ou un JWT (les déclencheurs existants sont le snapshot de prix à l'insertion d'une ligne, non déclenché par un `update`, et les trois déclencheurs de trace). Je ne peux pas prouver sans base que l'exécuteur de Guardian se connecte bien en propriétaire, ni que PostgreSQL accepte les gardes telles qu'écrites (comparaison `is not distinct from` sur `numeric` depuis des littéraux, `select ... into` sans ligne qui rend NULL) : c'est la mesure sur Test.

**Limites déclarées.** L'instantané est une photo : le SQL refuse si l'état a bougé, il ne réconcilie rien. L'ordre de départage de deux tarifs créés dans la même transaction n'est pas garanti identique à celui du port (même `created_at`) : la comparaison à l'exécution du tarif applicable l'arrête si un écart apparaît.

### d.3 Comparaison

| | Option A (écran) | Option B (script) |
|---|---|---|
| Qui exécute | le gérant, seul | Guardian, sur Test puis sur GO en Production |
| Nouveau privilège | **P1** (fonction `SECURITY DEFINER` exécutable par `authenticated`) | **aucun** |
| Travail | une page complète, recette à huit largeurs, Jour et Nuit (référentiel 12.10), épreuves de rôle | un script, une simulation, une épreuve de transaction |
| Erreur de saisie | une valeur à la fois, vue par le gérant, confirmation nominative ; **mais** soixante valeurs à taper à 5 décimales | le fichier vient du tableau du gérant sans ressaisie ; **mais** l'erreur d'un fichier est vue **après** la simulation, par un tiers |
| Volume | pénible pour une opération ponctuelle | adapté (trente réceptions et une valeur initiale) |
| Valeurs sorties du tableau | passent par le clavier du gérant | passent par un fichier que Guardian manipule : **risque de fuite hors du dépôt**, donc chemin d'exclusion, aucune copie en CI, fichier détruit après le lot |
| Preuve avant écriture | la confirmation par réception | la simulation de lot (marge avant/après) vue par le gérant **avant** tout GO |
| Réutilisable | oui (toute facture corrigée plus tard) | non, sauf à rejouer un nouveau fichier |

### d.4 Décision : option B retenue

**Option B retenue par le gérant (décision 1, 30/12 19:04).** Raisons de ma recommandation, que le gérant a suivie : opération **ponctuelle** (trente réceptions retenues, une valeur initiale du GNR, une correction de tarif) ; **aucun privilège nouveau** pour l'exécuter ; la **simulation de lot** donne au gérant l'effet complet avant la moindre écriture. L'option A reste **conçue et maquettée**, pour plus tard.

Exécution (décision 8) : **Guardian sur Test** (d'abord avec des valeurs fictives, puis la simulation), **relecture de la simulation par le gérant**, puis **Production sur un GO distinct**.

Ce que **je ne fais pas** : écrire les valeurs dans une migration ou dans le dépôt (même chiffrées), les passer par une table de travail commitée, ou ouvrir `update` sur les colonnes de coût à plus de rôles.

## e. Simulation avant écriture

**Script** : `docs/conception/lot-d-simulation-fictive.js` (`node docs/conception/lot-d-simulation-fictive.js`). En mémoire, sans base ni réseau. Il rejoue le **vrai noyau** (`nexus-carburant-marge.js`, donc le vrai `calculerCmpApresLivraison`) sur des jeux qui ne diffèrent que par le coût et la source des livraisons ; le prix de vente est identique partout.

Trois colonnes de marge, pour que le gérant voie chaque effet :
- **Avant** : tous les coûts repris du tarif d'août, **dont le tarif d'août ERRONÉ du GNR** (valeur d'un autre produit) ;
- **Après 3 déc.** : coûts revalorisés (tarif de chaque mois, **tarif GNR d'août corrigé**), noyau actuel, coût arrondi au millième ;
- **Après 5 déc.** : mêmes coûts, **noyau cible à 5 décimales** (décision 5). Le noyau cible n'existe pas encore : la colonne rejoue **le même code sous un changement d'échelle** (montants multipliés par 100 à l'entrée, résultat divisé par 100 à la sortie), ce qui revient exactement à arrondir le coût au cent-millième. Aucune seconde formule de marge n'est écrite.

**Le stock initial du GNR** est valorisé en entier au coût de la dernière facture, en une seule part confirmée (chapitre c.3, décision du 30/12, 19:58). La simulation le lit comme une première livraison coûtée ; il n'y a plus de tableau des parts.

**Données** : Station A fictive, valeurs **inventées et irréalistes**, coûts à 5 décimales fictifs, livraisons toutes les neuf jours, deux quarts par jour. **Les chiffres ne décrivent aucune station.**

Extrait de la sortie (FICTIF) :

```
Mois       Carburant          Litres          Avant        L conf.   Après 3 déc.   Après 5 déc.        L conf.   Écart 5 déc.
2026-09    GO                  48000    19 080,00 €           9600    15 791,04 €    15 806,98 €          43200    -3 273,02 €
2026-09    SP95                39000    15 502,50 €           7800    12 830,22 €    12 843,17 €          35100    -2 659,33 €
2026-09    GNR                  1200       193,50 €           1120       414,29 €       414,44 €           1160       220,94 €
2026-10    GO                  49600    22 196,00 €              0    15 381,15 €    15 374,37 €          43200    -6 821,63 €
2026-10    SP95                40300    18 034,25 €              0    12 497,19 €    12 491,67 €          35100    -5 542,58 €
2026-10    GNR                  1240       261,95 €              0       442,25 €       442,46 €           1240       180,51 €
2026-11    GO                  48000    23 880,00 €              0    15 153,39 €    15 141,39 €          43200    -8 738,61 €
2026-11    SP95                39000    19 402,50 €              0    12 312,13 €    12 302,38 €          35100    -7 100,12 €
2026-11    GNR                  1200       313,50 €              0       487,98 €       488,18 €           1200       174,68 €
2026-12    GO                  49600    22 196,00 €              0    14 003,31 €    14 017,39 €          44800    -8 178,61 €
2026-12    SP95                40300    18 034,25 €              0    11 377,69 €    11 389,13 €          36400    -6 645,12 €
2026-12    GNR                  1240       261,95 €              0       442,25 €       442,46 €           1240       180,51 €

Écart cumulé septembre à novembre, GO et SP95 (5 décimales) : -34 135,29 €
Effet de l'arrondi au millième sur « Après » (5 décimales moins 3 décimales), cumulé sur la période : 21,1316 €

GNR, stock d'avant NEXUS (3000 L) : une seule part, entièrement valorisée au coût de la dernière facture (confirmée).
```

Lectures de cette sortie fictive : (1) l'écart est **négatif** (la marge baisse) et croît quand l'écart entre le tarif d'août et le tarif du mois croît ; (2) les litres confirmés passent de presque nuls à presque tous ; le reste estimé est celui des jours de livraison (b.3) ; (3) **le GNR bouge dans le sens inverse** dans cette simulation, parce que la valeur erronée qui y est posée est plus haute que la bonne ; **le sens réel dépend des vraies valeurs, que cette fiche ne connaît pas** ; (4) l'arrondi au millième, au cumul de la période, pèse peu devant les écarts de coût, mais il est **réel et systématique** : c'est la raison de la décision 5 ; (5) le stock initial du GNR est une **seule part confirmée** : il ne crée aucune part estimée (décision du 30/12, 19:58). **Sur Test**, Guardian rejoue le même script avec des données de même forme ; **en Production**, la simulation de lot de l'option B donne au gérant le même tableau avec ses vraies valeurs, **avant tout GO**.

## f. Retour arrière

1. **Rien n'est supprimé** : la trace garde l'ancien coût (`cout_avant`) de chaque ligne.
2. Défaire un lot = **rejouer la trace à l'envers** : pour chaque correction du lot sans retour, écrire une correction `source = 'retour'`, `annule_la_correction_id` renseigné, qui remet `cout_avant` (et `source_avant_id`) sur la ligne, par la même fonction tracée. **Le retour est lui-même tracé** et se défait de la même façon.
3. Aucune donnée dérivée à réparer : le coût moyen est recalculé à la lecture (règle 2 et son encadré). Après un retour, la marge repasse à l'état d'avant, « estimée ».
4. **Retour partiel** possible par réception.
5. L'option B fournit un mode `--retour <lot>` avec les mêmes garde-fous que l'application (simulation par défaut, empreinte, transaction).
6. Conséquence de la leçon de cascade : on ne défait jamais en supprimant une ligne de réception.

## g. Épreuves prévues, un mutant chacune (référentiel 12.10)

Toutes avec des données fictives, sans base de production. Les épreuves de base (privilèges, trigger, RLS réelle) tournent sur **Test**, sous les rôles réels, avec **un témoin** qui prouve que l'épreuve sait voir le défaut.

| # | Épreuve | Mutant qui doit la faire échouer |
|---|---|---|
| 1 | **Ordre chronologique et coût moyen** : des livraisons fournies dans le désordre donnent le même coût moyen qu'en ordre. | le tri par date est retiré |
| 2 | **Aucun report sur le stock déjà en cuve** : après revalorisation d'une livraison, les ventes antérieures à elle gardent leur coût moyen d'avant. | le nouveau coût est appliqué à toutes les ventes |
| 3 | **Le tarif de décembre ne remonte pas** sur septembre (règle 3). | la source choisie est « le tarif le plus récent » |
| 4 | **Doublon annulé exclu** : une visite `annulee_doublon` (même jour, mêmes volumes) ne change ni la liste à corriger ni le résultat, et la fonction **refuse** de l'écrire. | le filtre de statut est retiré (déjà couvert côté lecture de marge par #800) |
| 5 | **Visite `en_cours` refusée**. | idem |
| 6 | **Stock initial GNR en une part confirmée** : une valeur initiale (coût, date, référence de facture) sort le GNR de `aucun_cout` et pondère la première livraison par `calculerCmpApresLivraison` ; rien d'estimé du fait du stock initial ; la valeur s'écrit en **une seule ligne de trace**, `source = 'facture'`, motif « décision du gérant : stock entier au prix de la dernière facture ». | (a) le stock initial est ignoré ; (b) il est marqué « estimé » ; (c) la graine passe par la règle `chaine` ; (d) la source de la ligne de trace n'est pas `facture` |
| 7 | **Idempotence** : rejouer le lot n'ajoute aucune ligne de trace et ne change aucune ligne de réception. | l'index unique est retiré |
| 8 | **Égalité sans trace** : un nouveau coût égal à l'ancien n'écrit rien. | la comparaison est retirée |
| 9 | **Filtrage par site** : un employé d'un autre site ne lit aucune ligne de la trace ; la fonction refuse un autre site. | le filtre de site est retiré de la policy ou de la fonction |
| 10 | **Immuabilité** : `update`, `delete` et `truncate` sur la trace échouent, sous `anon`, `authenticated` et le propriétaire. | le trigger d'instruction (`truncate`) est retiré |
| 11 | **Les privilèges se mordent** : `insert` direct sous `authenticated` refusé ; l'ACL réelle de la fonction ne contient pas `anon`. | `revoke … from anon` retiré |
| 12 | **Non-contournement (P2, dans le lot)** : une modification directe du coût (ancien chemin, `enregistrerCoutAchatLigne` compris) écrit quand même une trace « non précisée (modification directe) » ; une variable de session ne peut **pas** supprimer la trace ; `auth.uid()` est enregistré ; une mise à jour qui ne change rien n'écrit rien. | le trigger P2 est retiré ; ou : il lit la variable pour **omettre** la trace |
| 13 | **Confirmé contre repris** : une ligne revalorisée vers le tarif facturé du **même mois** est confirmée ; vers le tarif d'août, estimée ; avec `override` et motif, confirmée. | la comparaison de mois est retirée |
| 14 | **Précision** : 5 décimales conservées de bout en bout (colonne, trace, noyau, affichage). | arrondi au millième dans la lecture |
| 15 | **Retour arrière** : défaire un lot rend exactement l'état d'avant, et se trace. | le retour efface au lieu d'ajouter |
| 16 | **Une seule voix** : aucun calcul de coût dans une page (écran A) ; pastilles lues depuis `etatCoutLigne`. | « formule locale » dans la page |
| 17 | **Écran A** (si retenu) : 320, 375, 390, 430, 768, 1024, 1 280 et 1 440 px, Jour et Nuit, aucun mot coupé, aucun débordement ; confirmation nominative ; 44 px. | confirmation retirée |
| 18 | **Script B** : simulation par défaut (aucune écriture sans drapeau) ; une clé ambiguë arrête tout le lot ; transaction tout ou rien ; l'empreinte et le nombre de lignes retapés sont exigés ; une ligne `facture` sans `reference_piece` est refusée. | drapeau d'application ignoré ; empreinte non vérifiée |
| 19 | **Noyau à 5 décimales, identité à trois décimales** : avec des coûts qui n'ont que trois décimales, **aucun résultat ne change** (totaux, marges, compteurs, `dansTotal`, états) sur les 13 scénarios de la référence et deux jeux de plus ; un coût à 5 décimales est conservé (b.5). | (1) arrondi au millième conservé après conversion ; (2) échelle d'`euros()` non changée ; (3) prix de vente non mis à l'échelle ; (4) arrondi du montant resté à `d * 1000n` |
| 20 | **Correction du tarif GNR d'août** : la nouvelle ligne de même `date_effet` l'emporte (création la plus récente) ; son **prix de vente est identique** à celui de la ligne erronée ; l'ancienne ligne est conservée ; les réceptions d'août de GNR sont revalorisées vers la nouvelle ligne ; rejouer ne pose pas une seconde ligne. | (1) mise à jour sur place de la ligne erronée ; (2) prix de vente perdu ou modifié ; (3) l'ancienne ligne supprimée ; (4) réceptions d'août laissées sur la ligne erronée |
| 21 | **Deux références distinctes** : la facture de la réception (`reference_piece`) et le tarif (arrêté et date de la lettre, `reference_tarif`) sont deux colonnes qui ne se remplacent pas ; la référence du tarif est celle de `carburant_tarifs_achat.source_reference`. | une seule référence pour les deux ; `reference_tarif` lue de `reference_piece` |
| 22 | **La graine du stock initial est sans effet sur le GO et le SP95** (décision 4) : sans valeur initiale, leur résultat est identique octet pour octet à celui d'avant. | la graine est posée aussi sans valeur initiale |
| 23 | **Prérequis** : le lot D ne démarre que si les deux lecteurs de statut sont corrigés (annexe 4) ; épreuve de garde de séquence dans la fiche de lot, pas dans le code. | (n'est pas un mutant de code) |

## g bis. Décision du gérant du 30/12, 19:58 : stock entier confirmé, et variante B d'affichage

**(1) Stock initial du GNR.** Valorisé en entier au coût de la dernière facture, confirmé, source = cette facture ; **aucune part estimée** (chapitre c.3). Une seule épreuve prouve le comportement (épreuve 6) ; les épreuves de parts sont retirées.

**(2) Variante B d'affichage, retenue pour les parts estimées FUTURES** (réception sans facture, prix de vente déduit). Sur le **premier niveau** de la carte « Marge et stock carburant », **une seule note d'aide discrète** quand une part est estimée, qui renvoie au détail ; **l'état de chaque chiffre** (« estimé(e) » ou « confirmé(e) ») n'est écrit que dans **« Détail des marges »** et **« Expliquer l'écart »**. La scène complète et confirmée reste **identique** à la maquette #795, sans aucune mention.

**Exception à la règle 3.1 du référentiel, décidée par le gérant et limitée à cette carte.** Le référentiel (`NEXUS-REFERENTIEL-CONCEPTION.md`) n'est **pas modifié dans ce lot** ; le libellé proposé pour le lot suivant est dans le corps de la demande de fusion.

**Épreuves** (un mutant chacune) : `test_carburant_marge_maquette_795_20261231.js` (scène confirmée identique à la maquette ; scènes estimées construites **sans** stock initial : une mention au premier niveau, aucune pastille, états dans le détail), `test_carburant_marge_affichage.js`, `test_carburant_marge_page_reelle.js`.

## h. Hors périmètre

- Les **prix de vente** (règle 5).
- La remarque **`prix_non_positif`** (`deduirePrixDuMois` qui rend un prix déduit nul avec `exploitable: true`), lot à part.
- L'écran **« Nouvelle date »**.
- La réduction du droit `update` sur les colonnes de coût (P3), la migration de `enregistrerCoutAchatLigne` vers une fonction tracée, **P1** (option A) et **P4**.
- **L'option A** (écran) : pour plus tard, maquette conservée sans modification.
- Le **durcissement de la règle « confirmé »** du noyau (lire la trace de la facture au lieu du seul type de tarif, b.2).
- La correction des **deux lecteurs sans filtre de statut** : **prérequis, lot à part, avant le code du lot D** (annexe 4).
- Tout accès à la Production : aucune lecture pour cette fiche.

## Annexe

### 1. Cohérence avec `prix-du-mois-historises-fiche.md`

| Section de cette fiche | Ce que dit la fiche Prix du mois | Position du lot D |
|---|---|---|
| 6.2, trace | table append-only, modèle `carburant_index_corrections` et `journal_decisions_corrections`, aucune policy d'écriture, `revoke` par rôle, annulation par marquage et jamais par suppression, colonnes `valeur_avant` et `valeur_apres`, `motif`, `auteur`, `lot`, trace écrite **avant** la ligne dans une même transaction | **reprise et étendue** : même modèle, trace écrite par la fonction tracée dans la même transaction, nom `carburant_cout_revalorisations` (le nom de 6.2 était « à fixer au lot D »), colonnes et idempotence précisées ; **l'annulation se fait par une ligne de retour** (même esprit que « marquage, jamais suppression ») |
| 6.2, périmètre | lignes de septembre à décembre, `prix_achat_override = false`, source tarif d'août ou nulle, dépassements manuels exclus | **reprise** ; les réceptions retenues seulement (doublon annulé exclu) |
| 6.3, stock initial GNR | une ligne de `carburant_tarifs_achat` de type « stock initial » | **règle reprise**, **emplacement révisé** (chapitre c.2) pour éviter la contamination du trigger de snapshot et des lecteurs de tarifs ; 6.3 reçoit une mention de renvoi |
| 4.3 et Q7, immuabilité de `carburant_tarifs_achat` | lot E séparé | non touché ; **compatible** : la seule écriture du lot D dans `carburant_tarifs_achat` est **l'insertion** de la ligne corrigeant le GNR d'août (c.5), jamais une mise à jour ; elle ne gêne pas le trigger du lot E |
| 5.1 et Q8, avertissement « N réceptions gardent le prix précédent » | tranché : avertissement en lecture seule, la revalorisation relève du lot D | **cohérent** : le compte de ces réceptions diminuera au fil de la revalorisation (voir annexe 4, dépendance) |
| Découpage 12, lot C puis lot D | reprise des tarifs avant la revalorisation | **dépendance explicite** : le lot D suppose que le tarif de chaque mois existe déjà en `facture_fournisseur` (décision 2) |

### 2. La règle du stock initial GNR (demandée par le gérant, précisée le 30/12)

« Comment cette valeur est saisie, avec sa source datée, type "stock initial" » : voir le chapitre c. Le geste : le gérant lit, dans son tableau privé, le coût du dernier achat de GNR d'avant NEXUS **et la date de cet achat avec la pièce** ; il les communique par le canal convenu avec Guardian (jamais dans le dépôt ni sur #409) ; la valeur est écrite par la fonctio## Décisions du gérant (30/12, 19:04 et 19:05)

Les huit questions de la première version sont reproduites telles quelles, chacune avec la décision et ce qu'elle change dans cette fiche. Commentaires de Guardian 8237461186 et 8237478169. **Aucun code, aucune migration avant le GO code.**

### Décision 1

- **Question d'origine** : **Option A (écran) ou option B (script) ?** *Recommandation : B pour ce lot, A plus tard seulement si le besoin se répète.* Si A : un privilège de plus (P1) à arbitrer, un lot d'écran complet, la saisie à la main de toutes les valeurs. Si B : aucun privilège nouveau, Guardian exécute, le fichier reste hors dépôt.
- **Décision** : **Option B retenue** : script d'opérateur lisant un fichier hors dépôt, simulation par défaut, empreinte du fichier, transaction unique, idempotent. L'option A reste pour plus tard.
- **Ce que cela change dans la fiche** : chapitre d (d.1 marquée « pour plus tard », d.2 « retenue », d.4 devient une décision), « En bref », chapitre h. **La maquette n'est pas modifiée.** P1 sort du lot.

### Décision 2

- **Question d'origine** : **Les tarifs mensuels de septembre à décembre sont-ils bien typés `facture_fournisseur` (avec les références des factures) dans la reprise du lot C ?** *Recommandation : oui, puisque le prix facturé égale le tarif de chaque mois.* Si l'un d'eux reste `bareme` : la part coût de ce mois **reste estimée** même après revalorisation (cas 4 de b.2).
- **Décision** : **Tarifs mensuels typés `facture_fournisseur`, avec références.** Précision : la source des tarifs est la lettre mensuelle du fournisseur, qui reprend l'arrêté préfectoral du mois ; les factures appliquent ce tarif. **Deux références distinctes** dans la trace : celle de la pièce de la réception (la facture) et celle du tarif (arrêté du mois et date de la lettre).
- **Ce que cela change dans la fiche** : chapitres a.1 (colonnes `reference_piece` et `reference_tarif`), b.1 (explication des deux références), b.2 (ce que `etatCoutLigne` lit : le type du tarif et le mois, **pas** la référence), d.2 (colonnes du fichier), épreuve 21. **Point à connaître, dit sans l'arrondir** : le noyau ne lit pas la facture de la réception ; aujourd'hui les deux coïncident, le script refuse une ligne `facture` sans `reference_piece`, et le durcissement de la règle est hors lot.

### Décision 3

- **Question d'origine** : **Une réception dont la pièce manque (le bon du 23/11) : la laisser « repris (auto) », ou lui donner le tarif du mois en `source = 'tarif'` (estimée) ?** *Recommandation : le tarif du mois, avec motif et sans référence.* Si on la laisse : sa part reste estimée avec la mention la plus sévère ; si on lui donne le tarif : même état « estimé » mais la valeur est plausible et la correction suivante est tracée.
- **Décision** : **La réception du 23/11 a sa facture** : revalorisée « confirmé (facture) » comme les autres. Question close.
- **Ce que cela change dans la fiche** : annexe 3 réécrite, l'hypothèse « bon manquant » et la question d'origine 3 retirées, `reference_piece` obligatoire pour toutes les lignes `facture`.

### Décision 4

- **Question d'origine** : **Le stock initial est-il à valoriser aussi pour le GO et le SP95 ?** *Recommandation : oui, si le tableau privé a la pièce du dernier achat d'avant NEXUS ; sinon rester « estimé ».* Si oui : le même emplacement (chapitre c) sert aux trois carburants et corrige aussi la pondération de leur première livraison ; si non : seul le GNR en bénéficie.
- **Décision** : **GO et SP95 : aucune correction du stock d'avant NEXUS** (écart sous un seuil « selon le gérant », non reproduit ici). **GNR** : valorisé au coût du dernier achat d'avant NEXUS ; **précision du 30/12, 19:58 : le stock ENTIER est valorisé au coût de la dernière facture, en coût confirmé, sans aucune part estimée** (elle remplace la version « deux parts » du matin) ; aucun achat de GNR depuis. Valeur sur le point zéro. **Corriger aussi le tarif d'août du GNR enregistré** : c'est la valeur du fuel domestique.
- **Ce que cela change dans la fiche** : chapitre c réécrit : c.2 (point zéro), **c.3 (UNE part confirmée, décision du 30/12, 19:58)**, **c.4 (règle `chaine`, inchangée)**, **c.5 (correction du tarif GNR d'août par une nouvelle ligne, compatible avec le lot E, prix de vente recopié, réceptions d'août à revalorisation)**, annexe 2, épreuves 6, 20, 22. **Contradiction à signaler** : la décision dit « comme le recommande la section 6.3 » ; la section 6.3 recommandait `carburant_tarifs_achat`, et c'est **cette fiche** qui a recommandé le point zéro, que le gérant retient. 6.3 porte une mention de renvoi.

### Décision 5

- **Question d'origine** : **Porter le coût du noyau à 5 décimales (au lieu du millième d'aujourd'hui) ?** *Recommandation : oui, avec une épreuve « aucun résultat ne change quand les coûts n'ont que trois décimales ».* Si non : la marge affiche un coût arrondi au millième ; l'écart reste inférieur à 0,0005 €/L, mais la règle 1 (5 décimales) n'est alors respectée que dans la base.
- **Décision** : **Le noyau passe à 5 décimales** (remplace `milliemes()`).
- **Ce que cela change dans la fiche** : nouvelle section b.5 : changement d'échelle, épreuve d'identité à trois décimales (4 mutants), liste des épreuves touchées (référence avant/après de 13 scénarios à régénérer **en euros**, `test_carburant_marge_identique_reference`, détail, affichage, assemblage, page réelle, statut des réceptions), épreuve 19. **Contradiction à signaler** : la référence `marge-resultats-avant-detail-20261231.json` est en millièmes ; elle doit être régénérée par le noyau d'avant, et non « rejouée telle quelle ».

### Décision 6

- **Question d'origine** : **Poser le trigger de non-contournement (P2) dans ce lot ?** *Recommandation : oui, après arbitrage de sécurité.* Sinon, `enregistrerCoutAchatLigne` et le droit `update` direct continuent de modifier un coût **sans trace**, et la trace ne documente que les corrections passées par le lot.
- **Décision** : **Le trigger P2 est DANS ce lot** (avis de sécurité favorable : il restreint, n'accorde aucun droit). P3 et P4 hors lot.
- **Ce que cela change dans la fiche** : chapitre a.3 (tableau, P2 dans le lot, P1 hors lot, P3 et P4 hors lot), rôle du trigger comme seul écrivain de la trace des lignes, épreuve 12, chapitre h.

### Décision 7

- **Question d'origine** : **Corriger les deux lecteurs sans filtre de statut avant le code du lot D ?** *Recommandation : oui, en lot à part.* Sinon l'avertissement « réceptions au prix précédent » peut compter une visite annulée.
- **Décision** : **Les deux lecteurs sans filtre de statut sont corrigés AVANT le code du lot D, dans un lot à part.**
- **Ce que cela change dans la fiche** : annexe 4 : prérequis, ordre des GO code (prérequis d'abord, puis lot D), épreuve 23, chapitre h.

### Décision 8

- **Question d'origine** : **Qui exécute, et quand ?** *Recommandation : Guardian sur Test (essai avec des valeurs fictives et simulation), puis le gérant relit la simulation de lot, puis Production sur un GO distinct.* Si le gérant préfère exécuter lui-même : c'est l'option A.
- **Décision** : **Exécution** : Guardian sur Test (valeurs fictives, puis simulation), le gérant relit la simulation, puis Production sur un GO distinct.
- **Ce que cela change dans la fiche** : chapitre d.4 et chapitre e (la simulation est un livrable du lot, rejouée sur Test puis donnée au gérant avec ses vraies valeurs avant tout GO).
