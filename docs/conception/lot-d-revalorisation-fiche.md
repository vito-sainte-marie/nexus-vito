# Lot D : revalorisation des coûts d'achat carburant (fiche, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 7, 12.3, 12.4, 12.10). **Le skill `nexus-design-experience` n'est pas disponible dans cet environnement** : la fiche d'écran du chapitre d est écrite à la main, d'après le référentiel.

Auteur : CC. Date : 30/12/2026. GO fiche du gérant (30/12, 14:24), relayé par Guardian (8230525039).

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration créée, aucune écriture, aucune base lue. **Aucun prix réel, aucun nom de station, de personne ou de fournisseur** : les valeurs sont dans le tableau privé du gérant, et dans les exemples ci-dessous elles sont des lettres ou des valeurs rondes fictives, marquées comme telles. Le fournisseur est écrit « le fournisseur ».

Livrables de ce lot, tous sous `docs/conception/` :
- cette fiche ;
- `maquettes/lot-d-revalorisation-option-a-2026-12-30.html` (maquette de l'option A, valeurs fictives) ;
- `lot-d-simulation-fictive.js` (simulation en mémoire de la marge avant et après, sans base ni réseau).

## 0. En bref

1. **Le défaut.** Les réceptions retenues depuis le 20/08 portent toutes le coût du tarif d'août, posé automatiquement (`cout_saisi_par = 'Tarif actif (auto)'`). Le gérant confirme que les prix facturés de septembre à décembre sont égaux aux tarifs du fournisseur de chaque mois. La marge de septembre à novembre est donc surestimée, et chacun de ses montants est déjà dit « estimé » parce que le coût est un coût repris (règle `cout_non_revalorise` du noyau de marge, VÉRIFIÉ dans `nexus-carburant-marge.js`, fonction `etatCoutLigne`).
2. **Le correctif**, en une phrase : remplacer, réception par réception, le coût repris par le prix facturé, **avec une trace immuable de chaque remplacement**, sans jamais toucher au prix de vente ni aux litres déjà en cuve, puis laisser le moteur existant recalculer le coût moyen dans l'ordre des livraisons.
3. **Ma recommandation sur le chemin des valeurs** (chapitre d) : **option B** (un script d'opérateur qui lit un fichier fourni hors dépôt, en simulation par défaut, exécuté par Guardian sur Test puis en Production sur GO) pour ce lot ponctuel ; l'option A (écran du gérant) est conçue et maquettée, mais proposée **seulement si le besoin se répète**, parce qu'elle exige un privilège de plus (une fonction exécutable par `authenticated`) et un lot d'interface complet.
4. **Aucun privilège nouveau n'est accordé sans arbitrage de sécurité** (chapitre a). La liste exacte de ce qu'il faudrait, et pourquoi, est donnée ; la table de trace elle-même n'ouvre **aucune écriture** à l'application.
5. **Une découverte à arbitrer avant le code** : le noyau de marge convertit le coût en **millièmes** d'euro par litre (`milliemes()`, lignes 419 et 420 de `nexus-carburant-marge.js`). Or le prix facturé doit être gardé à **5 décimales** (règle 1). Sans changement, la marge affichée arrondit le coût au millième. L'écart possible est d'au plus 0,0005 €/L, soit une fraction d'euro par millier de litres ; il est dit au chapitre b et à la question 5.

## 1. Les règles du gérant, reprises telles quelles

| # | Règle validée | Où elle se retrouve dans la fiche |
|---|---|---|
| 1 | Le coût d'une réception est le prix facturé de cette réception, à 5 décimales. | chapitres a, b ; question 5 |
| 2 | Un nouveau tarif ne s'applique JAMAIS aux litres déjà en cuve. Le coût moyen se recalcule dans l'ordre chronologique des livraisons, avec le moteur existant (`calculerCmpApresLivraison`, « un seul calcul, une seule voix », référentiel 12.4). | chapitres b, e, g |
| 3 | Le tarif de décembre n'est pas reporté sur les mois précédents. | chapitres b, d |
| 4 | Le stock de GNR d'avant NEXUS est valorisé au coût du dernier achat de GNR (antérieur à NEXUS) ; la valeur et sa source datée (bon, facture) sont dans le tableau privé. Ensuite, chaque livraison de GNR fait évoluer le coût moyen. | chapitre c |
| 5 | Le prix de vente n'est PAS modifié par ce lot. | chapitre h ; la simulation garde le même prix de vente avant et après |

**Pourquoi la règle 2 ne coûte rien à garantir.** VÉRIFIÉ dans le code : le coût moyen n'est stocké nulle part dans ce périmètre. Le noyau de marge le recalcule à chaque lecture, en rejouant les livraisons triées par date (`cmpAuxVentes` appelle `M.calculerCmpApresLivraison` livraison après livraison). Corriger le coût d'UNE ligne ne peut donc affecter que les ventes postérieures à cette livraison : les litres déjà vendus avant elle gardent le coût moyen d'alors. DÉCLARÉ : je n'ai pas cherché de colonne de coût moyen stockée dans d'autres modules ; une recherche de `cmp` dans les migrations ne renvoie que la couche d'API normalisée et la migration du snapshot de prix, sans colonne qui le porte.

## a. La trace : table d'historique immuable

### a.1 Ce qu'elle contient

Une table append-only, **une ligne par correction** (proposition de nom : `carburant_cout_revalorisations`, qui **remplace** le nom provisoire `carburant_reception_revalorisations` de la section 6.2 de `prix-du-mois-historises-fiche.md`, puisque la table couvre aussi le stock initial ; ce nom restait « à fixer au lot D »).

| Colonne | Contenu |
|---|---|
| `id` | identifiant de la correction |
| `site` | site de la ligne corrigée (clé du filtrage par RLS) |
| `cible_type` | `ligne_reception` ou `stock_initial` |
| `ligne_id` | la ligne de `carburant_reception_visite_lignes`, ou nulle |
| `stock_reference_ligne_id` | la ligne de `carburant_stock_reference_lignes` (chapitre c), ou nulle ; **un CHECK impose exactement l'une des deux** (comparaison de nullité seulement, sans fonction : « un CHECK exige EXECUTE de l'écrivain ») |
| `visite_id`, `date_visite`, `carburant` | recopiés à l'écriture pour que la trace se lise seule |
| `cout_avant`, `cout_apres` | en €/L, **5 décimales**, jamais nuls ensemble ; `cout_avant` peut être nul (« sans coût ») |
| `source_avant_id`, `source_apres_id` | le tarif d'origine et le tarif retenu (`carburant_tarifs_achat.id`), ou nuls |
| `source` | `facture`, `tarif`, `stock_initial` ou `retour` (retour arrière) |
| `reference_document` | numéro de la facture ou du bon : une **donnée de la base**, jamais du dépôt ; nulle seulement pour `source = 'tarif'` (bon manquant) |
| `motif` | texte non vide (CHECK `motif <> ''`) |
| `auteur_id` | `auth.uid()` quand il existe (écran), nul pour un script d'opérateur |
| `auteur_libelle` | texte non vide : le nom affiché, ou « Opérateur : Guardian » pour un script |
| `lot` | nom du lot de revalorisation (clé d'idempotence, chapitre d) |
| `annule_la_correction_id` | pour une ligne `source = 'retour'` : la correction qu'elle défait |
| `cree_le` | horodatage, `default now()` |

**Idempotence.** Un index **unique** sur `(lot, cible_type, coalesce(ligne_id, stock_reference_ligne_id))` : rejouer le même lot ne crée aucune seconde ligne. Une correction dont le nouveau coût est **égal** à l'ancien n'écrit rien (aucune trace de non-événement).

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
| P0 | **Aucun** nouveau droit pour `anon` ni `authenticated` sur la table de trace, hors lecture. | La trace s'écrit seulement par des fonctions du propriétaire. | options A et B |
| P1 | `EXECUTE` sur une fonction `SECURITY DEFINER` « revaloriser une ligne » **à `authenticated`**, avec `revoke … from public` **et** `revoke … from anon` explicites (puis vérifier `proacl` : attendu `postgres`, `authenticated`, `service_role`). La fonction contrôle elle-même le site et le rôle (`manager` ou `gerant`), comme `carburant_index_corriger_valeur`, refuse une visite `en_cours` ou `annulee_doublon`, un coût nul ou négatif, un motif vide. | Sans elle, l'écran du gérant ne peut ni écrire la ligne ni la trace en une seule transaction (aucune policy d'écriture sur la trace). | **option A seulement** |
| P2 | Un trigger `after update of cout_achat_par_litre, prix_achat_source_id, prix_achat_override` sur `carburant_reception_visite_lignes`, fonction `SECURITY DEFINER` (propriétaire), `search_path` figé à `public`, `EXECUTE` retiré à `public`, `anon`, `authenticated`. Il écrit la trace quand le coût change **par n'importe quel chemin**. | **Aujourd'hui, la policy `update_carburant_reception_visite_lignes` laisse un manager, un gérant ou le pompiste du jour réécrire le coût sans trace**, et `enregistrerCoutAchatLigne` (`nexus-carburant-donnees.js`, vers la ligne 1387) le fait déjà sans motif ni ancienne valeur. Sans P2, la trace serait contournable. | recommandé dans les deux options ; **arbitrage requis** |
| P3 | Retirer `update (cout_achat_par_litre, cout_saisi_par, prix_achat_source_id, prix_achat_override)` de `authenticated` au niveau des colonnes. | Ferme l'écriture directe des colonnes de coût, ne laissant que la fonction P1. **Casserait** `enregistrerCoutAchatLigne` tant qu'il n'est pas migré vers P1. | **optionnel, hors lot D** (lot séparé) |
| P4 | Un rôle d'opérateur (celui de Guardian pour `supabase/repairs/`), **aucun nouveau rôle**. | L'option B s'exécute avec le rôle de maintenance déjà utilisé pour les scripts de reprise. | option B : **aucun privilège nouveau** |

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

### b.2 Comment le noyau décide « estimé » ou « confirmé » aujourd'hui (VÉRIFIÉ)

`etatCoutLigne(ligne, tarifSource, dateVisite)`, dans `nexus-carburant-marge.js`, décide ainsi :
1. pas de coût : « sans coût » ;
2. **`prix_achat_override = true` : confirmé** (coût choisi à la main) ;
3. tarif source de type `facture_fournisseur` **du même mois que la visite** : **confirmé** ;
4. tarif source `bareme` du même mois : estimé (`cout_repli_reference_fournisseur`) ;
5. **tout autre cas, dont tout tarif d'un mois antérieur : estimé, `cout_non_revalorise`**. C'est la situation actuelle de septembre à décembre : la ligne pointe le tarif d'août.

**Conséquence : aucune règle du noyau n'a à changer pour que la part « coût » devienne confirmée.** Il suffit que la ligne pointe le tarif facturé du **même mois** (cas 3) ou porte `override = true` avec motif (cas 2). La marge passe d'« estimée » à « confirmée » sur la part coût, réception par réception, au rythme de la revalorisation, et les réceptions pas encore revalorisées restent « estimées » : l'avancement se voit.

### b.3 Ce qui reste estimé, même après (SIMULÉ, chapitre e)

Une règle indépendante du lot D reste en vigueur : **les quarts d'un jour de livraison sont estimés** (`livraison_dans_le_quart`), parce que l'heure de livraison n'est pas rapprochée des quarts. La simulation montre donc, après revalorisation, une grande majorité de litres confirmés, mais pas tous. Ce n'est pas un défaut du lot ; la fiche le dit pour que l'écart de lecture ne surprenne pas.

### b.4 « Repris (auto) » contre « Facture » à l'écran

La distinction affichée **ne s'invente pas dans une page** : elle vient de la même fonction `etatCoutLigne` (déjà exportée par le noyau), donc d'une seule voix (référentiel 12.4). Deux pastilles : « Repris (auto) » quand le noyau dit `cout_non_revalorise`, « Facture » quand il dit confirmé par la source. Une épreuve interdit la décision locale dans la page, avec un mutant « décision recopiée dans la page ».

### b.5 Ce que le lot D code devra aussi changer dans le noyau (à écrire au lot de code, hors de cette fiche)

1. **La précision du coût** : voir question 5. Aujourd'hui `milliemes(s.cmp)` et `milliemes(premiereCoutee.cout)` arrondissent le coût au millième d'euro par litre. Pour honorer les 5 décimales, le noyau devrait porter le coût en **cent-millièmes**. Ce changement touche une unité interne partagée avec le prix de vente et la référence de la fiche (`marge-stock-carburant-calculs`) : à instruire avec l'épreuve d'identité (« aucun résultat existant ne change quand les coûts n'ont que trois décimales »).
2. **Le stock initial** : chapitre c.

## c. Le stock initial GNR

### c.1 Pourquoi il faut une valeur, et ce que le noyau fait sans elle (VÉRIFIÉ)

Pour un carburant **sans aucune livraison coûtée**, le noyau le classe `aucun_cout` : « Marge non calculable : coût du stock inconnu ». Pour un carburant dont la **première livraison coûtée** arrive après des ventes, ces ventes reçoivent le coût de cette première livraison, avec le cas `stock_initial_sans_cout` (estimé). Plus généralement, `calculerCmpApresLivraison` rend simplement le coût de la livraison quand `cmpPrecedent` est nul : **le stock présent avant la première livraison n'est pas pondéré du tout**. C'est exactement l'écart que la règle 4 corrige pour le GNR.

### c.2 Où stocker la valeur (RECOMMANDATION, qui précise la section 6.3 de `prix-du-mois-historises-fiche.md`)

La section 6.3 proposait une ligne de `carburant_tarifs_achat` de type « stock initial ». Après lecture du code, **je recommande un autre emplacement** :

| | A. Ligne de `carburant_tarifs_achat`, `source_type = 'stock_initial'` (6.3) | **B. Colonnes sur `carburant_stock_reference_lignes` (le point zéro)** (recommandé) |
|---|---|---|
| Migration | change le CHECK de `source_type` (valeurs actuelles : `facture_fournisseur`, `bareme`, `saisie_manager`, `autre`) | trois ou quatre colonnes nulles ajoutées, rien d'autre |
| Contamination | **le trigger `carburant_resoudre_prix_achat_snapshot` prend le dernier tarif dont `date_effet` est antérieure ou égale à la visite** : une ligne « stock initial » datée avant NEXUS serait choisie pour une livraison de GNR **sans tarif du mois**. Il faudrait modifier ce trigger **et** tous les lecteurs de tarifs (`resoudreTarifActifParmi`, la carte Prix du mois, le noyau de marge). | aucune : le point zéro n'est lu par aucun résolveur de tarif |
| Sens métier | le stock initial n'est pas un tarif | le point zéro porte **déjà** les litres du stock initial (`stock_reel`) et sa date : on ajoute **la valeur** à côté |
| Droits | table de tarifs, écriture manager | table de références, policy `update` déjà réservée aux managers et gérants du site ; l'écriture passe par la même fonction tracée que les réceptions (cible `stock_initial`) |

Colonnes proposées sur `carburant_stock_reference_lignes` (toutes nulles par défaut, aucune valeur réelle dans le dépôt) : `cout_initial_par_litre` (5 décimales), `cout_initial_source` (`facture` ou `bon`), `cout_initial_reference` (numéro de la pièce), `cout_initial_date` (date du dernier achat d'avant NEXUS). La date et la pièce sont **la source datée** exigée par le gérant.

**Cohérence avec la section 6.3.** La règle métier de 6.3 (« stock d'avant NEXUS valorisé au coût du dernier achat ») est **inchangée**. Seul l'emplacement change, **et 6.3 reçoit une mention** qui renvoie ici pour éviter deux vérités (cette PR ajoute cette mention, sans toucher au reste de 6.3).

### c.3 Comment le noyau le lira à la place de `stock_initial_sans_cout` (à écrire au lot de code)

- Une lecture de plus dans `nexus-carburant-marge-donnees.js` : la référence **active** d'initialisation (`type = 'initialisation'`, `statut` valide) de la station, et pour chaque carburant son `cout_initial_par_litre` et sa date. Aucune lecture de plus si aucune valeur n'est posée : le comportement actuel reste celui d'aujourd'hui.
- En entrée de `analyserMarge`, un champ `stocksInitiaux[carburant] = { cout, date, source }`. Dans `cmpAuxVentes`, **le coût moyen de départ est ce coût** (`cmp = cout_initial` au lieu de `null`) et la première livraison coûtée devient une vraie moyenne pondérée avec `stockAvantL`, par le même `calculerCmpApresLivraison` (**aucune seconde formule**).
- Le cas `stock_initial_sans_cout` ne survient alors que si le carburant n'a **pas** de valeur initiale. Le motif `aucun_cout` du GNR disparaît dès que la valeur est posée.
- État : « confirmé » si la source est une pièce (`facture` ou `bon`) **et** l'achat est antérieur au point zéro ; sinon « estimé ». C'est la règle du gérant (« valeur et source datée ») traduite dans les quatre états du référentiel.
- La simulation du chapitre e **imite** cette lecture en posant le stock initial comme une première livraison coûtée de même coût ; elle ne la prouve pas.

**Question ouverte (n° 4)** : la même règle pour le GO et le SP95 ?

## d. Le chemin des valeurs sans passer par le dépôt

Les valeurs (prix facturés, références de pièces, coût du stock initial) vivent dans le **tableau privé** du gérant. Elles ne doivent jamais apparaître dans le dépôt, une PR, #409 ou un journal de CI.

### d.1 Option A : un écran de revalorisation pour le gérant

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

### d.2 Option B : un script d'opérateur qui lit un fichier fourni hors dépôt

Famille de `supabase/repairs/` (comme le script de reprise de la section 6.1 de la fiche Prix du mois). Fichier : **hors dépôt**, jamais commité, **dont le chemin figure dans la liste d'exclusion du dépôt**, au format simple et plat (CSV, une ligne par réception ou par stock initial) :

`lot ; cible ; date_visite ; carburant ; bon_livraison_reference ; cout_facture_5_decimales ; source ; reference_document ; motif`

- **Clé de rapprochement** : `(date_visite, carburant, bon_livraison_reference)` (le bon est déjà une colonne de `carburant_reception_visites`). Le script **refuse** toute ligne qui ne désigne pas **exactement une** ligne de réception retenue (zéro ou deux correspondances : arrêt de tout le lot). C'est ce qui protège du doublon du 26/08 : deux visites le même jour, une seule retenue.
- **Simulation par défaut** (« dry-run ») : sans le drapeau d'application, le script **n'écrit rien**. Il imprime, pour chaque ligne, l'ancien coût, le nouveau, la source retenue et la différence, puis le nombre de lignes, une empreinte du fichier, et la marge avant/après par mois et par carburant (chapitre e).
- **Application** : exige le drapeau explicite **et** la saisie de l'empreinte du fichier **et** du nombre de lignes imprimés par la simulation. Tout dans **une seule transaction** : s'il y a une erreur, rien n'est écrit.
- **Idempotence** : l'index unique de la trace (chapitre a) fait qu'un second passage n'écrit rien ; le script le dit (« 0 ligne appliquée, N déjà faites »).
- **Auteur** : `auteur_libelle = 'Opérateur : Guardian'`, `auteur_id` nul, `lot` du fichier.
- Aucun secret : le script ne lit **aucune** valeur dans le dépôt ; il ne journalise **aucun** prix dans la sortie de CI (jamais lancé en CI).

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

### d.4 Ma recommandation

**Option B pour ce lot.** Raisons : (1) l'opération est **ponctuelle** (trente réceptions et une valeur initiale) ; (2) **aucun privilège nouveau** à arbitrer pour l'exécuter (P4 est le rôle déjà utilisé) ; (3) la **simulation de lot** donne au gérant l'effet complet avant la moindre écriture ; (4) l'option A coûterait un lot d'interface pour une action qui ne se reproduira peut-être pas. **L'option A reste conçue, maquettée et prête** : si, après le lot, des corrections isolées se répètent (une facture qui change), je la proposerai alors comme lot propre, avec son arbitrage de P1.

Ce que **je ne recommande pas** : écrire les valeurs dans une migration ou dans le dépôt (même chiffrées), les passer par une table de travail commitée, ou ouvrir `update` sur les colonnes de coût à plus de rôles.

## e. Simulation avant écriture

**Script** : `docs/conception/lot-d-simulation-fictive.js` (`node docs/conception/lot-d-simulation-fictive.js`). En mémoire, sans base ni réseau. Il rejoue le **vrai noyau** (`nexus-carburant-marge.js`, donc le vrai `calculerCmpApresLivraison`) sur deux jeux qui ne diffèrent que par le coût et la source des livraisons : « avant » (tarif d'août partout), « après » (tarif de chaque mois, source `facture_fournisseur` du mois). Le prix de vente est identique. Pour le GNR, « après » ajoute le stock initial comme première livraison coûtée (chapitre c).

**Données** : Station A fictive, valeurs rondes et irréalistes, livraisons toutes les neuf jours, deux quarts par jour. **Les chiffres ne décrivent aucune station.** Sortie type, par mois et par carburant : litres valorisés, marge avant, litres confirmés avant, marge après, litres confirmés après, écart.

Extrait de la sortie (FICTIF) :

```
Mois       Carburant          Litres          Avant    L confirmés          Après    L confirmés          Écart
2026-09    GO                  48000    19 200,00 €           9600    15 964,80 €          43200    -3 235,20 €
2026-10    GO                  49600    22 320,00 €              0    15 465,60 €          43200    -6 854,40 €
2026-11    GO                  48000    24 000,00 €              0    15 348,80 €          43200    -8 651,20 €
```

Trois lectures de cette sortie fictive : (1) l'écart est **négatif** (la marge baisse) et croît d'un mois à l'autre quand l'écart entre le tarif d'août et le tarif du mois croît ; (2) les litres confirmés passent de presque nuls à presque tous ; (3) le reste estimé est celui des jours de livraison (b.3). **Sur Test**, Guardian rejoue le même script avec des données de même forme ; **en Production**, la simulation de lot de l'option B donne au gérant le même tableau avec ses vraies valeurs, **avant tout GO**.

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
| 6 | **Stock initial GNR** : une valeur initiale sort le GNR de `aucun_cout`, pondère la première livraison, et reste « estimé » sans pièce. | le coût initial est ignoré |
| 7 | **Idempotence** : rejouer le lot n'ajoute aucune ligne de trace et ne change aucune ligne de réception. | l'index unique est retiré |
| 8 | **Égalité sans trace** : un nouveau coût égal à l'ancien n'écrit rien. | la comparaison est retirée |
| 9 | **Filtrage par site** : un employé d'un autre site ne lit aucune ligne de la trace ; la fonction refuse un autre site. | le filtre de site est retiré de la policy ou de la fonction |
| 10 | **Immuabilité** : `update`, `delete` et `truncate` sur la trace échouent, sous `anon`, `authenticated` et le propriétaire. | le trigger d'instruction (`truncate`) est retiré |
| 11 | **Les privilèges se mordent** : `insert` direct sous `authenticated` refusé ; l'ACL réelle de la fonction ne contient pas `anon`. | `revoke … from anon` retiré |
| 12 | **Non-contournement** : une modification directe du coût (ancien chemin) écrit quand même une trace (P2). | le trigger P2 est retiré |
| 13 | **Confirmé contre repris** : une ligne revalorisée vers le tarif facturé du **même mois** est confirmée ; vers le tarif d'août, estimée ; avec `override` et motif, confirmée. | la comparaison de mois est retirée |
| 14 | **Précision** : 5 décimales conservées de bout en bout. | arrondi au millième dans la lecture |
| 15 | **Retour arrière** : défaire un lot rend exactement l'état d'avant, et se trace. | le retour efface au lieu d'ajouter |
| 16 | **Une seule voix** : aucun calcul de coût dans une page (écran A) ; pastilles lues depuis `etatCoutLigne`. | « formule locale » dans la page |
| 17 | **Écran A** (si retenu) : 320, 375, 390, 430, 768, 1024, 1 280 et 1 440 px, Jour et Nuit, aucun mot coupé, aucun débordement ; confirmation nominative ; 44 px. | confirmation retirée |
| 18 | **Script B** : simulation par défaut (aucune écriture sans drapeau) ; une clé ambiguë arrête tout le lot ; transaction tout ou rien. | drapeau d'application ignoré |

## h. Hors périmètre

- Les **prix de vente** (règle 5).
- La remarque **`prix_non_positif`** (`deduirePrixDuMois` qui rend un prix déduit nul avec `exploitable: true`), lot à part.
- L'écran **« Nouvelle date »**.
- La réduction du droit `update` sur les colonnes de coût (P3) et la migration de `enregistrerCoutAchatLigne` vers la fonction tracée.
- La correction des **deux lecteurs sans filtre de statut** (annexe 4), lot à part en attente du GO.
- Tout accès à la Production : aucune lecture pour cette fiche.

## Annexe

### 1. Cohérence avec `prix-du-mois-historises-fiche.md`

| Section de cette fiche | Ce que dit la fiche Prix du mois | Position du lot D |
|---|---|---|
| 6.2, trace | table append-only, modèle `carburant_index_corrections` et `journal_decisions_corrections`, aucune policy d'écriture, `revoke` par rôle, annulation par marquage et jamais par suppression, colonnes `valeur_avant` et `valeur_apres`, `motif`, `auteur`, `lot`, trace écrite **avant** la ligne dans une même transaction | **reprise et étendue** : même modèle, trace écrite par la fonction tracée dans la même transaction, nom `carburant_cout_revalorisations` (le nom de 6.2 était « à fixer au lot D »), colonnes et idempotence précisées ; **l'annulation se fait par une ligne de retour** (même esprit que « marquage, jamais suppression ») |
| 6.2, périmètre | lignes de septembre à décembre, `prix_achat_override = false`, source tarif d'août ou nulle, dépassements manuels exclus | **reprise** ; les réceptions retenues seulement (doublon annulé exclu) |
| 6.3, stock initial GNR | une ligne de `carburant_tarifs_achat` de type « stock initial » | **règle reprise**, **emplacement révisé** (chapitre c.2) pour éviter la contamination du trigger de snapshot et des lecteurs de tarifs ; 6.3 reçoit une mention de renvoi |
| 4.3 et Q7, immuabilité de `carburant_tarifs_achat` | lot E séparé | non touché ; **compatible** : le lot D n'écrit pas dans `carburant_tarifs_achat` (hors la reprise mensuelle du lot C, qui lui précède) |
| 5.1 et Q8, avertissement « N réceptions gardent le prix précédent » | tranché : avertissement en lecture seule, la revalorisation relève du lot D | **cohérent** : le compte de ces réceptions diminuera au fil de la revalorisation (voir annexe 4, dépendance) |
| Découpage 12, lot C puis lot D | reprise des tarifs avant la revalorisation | **dépendance explicite** : le lot D suppose que le tarif de chaque mois existe déjà en `facture_fournisseur` (question 2) |

### 2. La règle du stock initial GNR (déjà demandée par le gérant)

« Comment cette valeur est saisie, avec sa source datée, type "stock initial" » : voir le chapitre c. Le geste : le gérant lit, dans son tableau privé, le coût du dernier achat de GNR d'avant NEXUS **et la date de cet achat avec la pièce** ; il les communique par le canal convenu avec Guardian (jamais dans le dépôt ni sur #409) ; la valeur est écrite par la fonction tracée (cible `stock_initial`), **sur GO distinct en Production, après un essai sur Test avec une valeur fictive**. Aucune valeur n'est donnée dans cette fiche.

### 3. Le doublon du 26/08 et le bon manquant du 23/11 (structure seulement, aucun chiffre)

- **Le doublon du 26/08.** Deux visites de réception le même jour ; l'une est `annulee_doublon`. La liste du lot D n'en retient **qu'une** (30 réceptions retenues). La fonction tracée et le script **refusent** la visite annulée. La visite retenue du 26/08 est une réception d'**août** : son coût, posé par le tarif d'août, est déjà celui du mois ; si le prix facturé est égal, **la correction est vide** (« égalité sans trace », épreuve 8). Dépendance : #800, déployée, fait déjà exclure ce doublon du stock et du coût moyen de la marge.
- **Le bon manquant du 23/11.** Une réception de novembre dont le bon (ou la facture) n'est pas disponible. Structure : elle ne peut pas porter `source = 'facture'` ni de `reference_document`. Deux choix (question 3) : la laisser « repris (auto) », ou lui donner le **tarif du mois** avec `source = 'tarif'`, **sans** référence de document, et un motif « bon manquant ». Elle reste alors **estimée** jusqu'à l'arrivée de la pièce ; une correction ultérieure se fait par une nouvelle revalorisation (la trace garde l'histoire). La marge de novembre reste donc « estimée » pour la seule part de cette réception.

### 4. Les deux lecteurs sans filtre de statut, comme dépendances (constat de #800, non corrigés ici)

1. `nexus-carburant-jour-ferme.js`, ligne 188 : la liste des jours de réception ne filtre pas le statut ; un jour dont la seule visite est annulée peut compter comme jour de réception.
2. `nexus-prix-du-mois.js`, ligne 194 : `compterReceptionsAuPrixPrecedent` lit les visites du mois sans filtrer le statut ; une visite annulée ou en cours gonfle le compte « réceptions au prix précédent ».

**Dépendance au lot D** : le point 2 alimente l'avertissement de la fiche Prix du mois (5.1), que la revalorisation fera baisser ; il faut qu'il compte juste **avant** de s'y fier pour suivre l'avancement. Recommandation : le corriger **avant** le code du lot D (lot à part, en attente du GO du gérant).

### 5. Ce que je n'ai pas pu prouver

- **Aucune base lue**, aucune valeur réelle vue : le nombre de lignes par réception, l'existence de plusieurs lignes d'un même carburant pour une visite, le `source_type` des tarifs de chaque mois (lot C) et les ACL réelles sont à mesurer sur Test.
- Que le trigger P2 s'exécute sans droit d'écriture de l'appelant sur la trace : conçu d'après la règle « un trigger `SECURITY DEFINER` n'exige pas l'écriture de l'appelant », **non mesuré**.
- L'impact de l'arrondi au millième sur la marge réelle : borne théorique seulement (0,0005 €/L), non chiffrée sur des données réelles.
- La simulation est **fictive** : elle prouve la **mécanique** (le moteur existant rejoue bien les coûts dans l'ordre, la part confirmée augmente), pas les montants réels.

## Questions ouvertes au gérant

Chacune avec ma recommandation et ce qui change selon la réponse.

1. **Option A (écran) ou option B (script) ?** *Recommandation : B pour ce lot, A plus tard seulement si le besoin se répète.* Si A : un privilège de plus (P1) à arbitrer, un lot d'écran complet, la saisie à la main de toutes les valeurs. Si B : aucun privilège nouveau, Guardian exécute, le fichier reste hors dépôt.
2. **Les tarifs mensuels de septembre à décembre sont-ils bien typés `facture_fournisseur` (avec les références des factures) dans la reprise du lot C ?** *Recommandation : oui, puisque le prix facturé égale le tarif de chaque mois.* Si l'un d'eux reste `bareme` : la part coût de ce mois **reste estimée** même après revalorisation (cas 4 de b.2).
3. **Une réception dont la pièce manque (le bon du 23/11) : la laisser « repris (auto) », ou lui donner le tarif du mois en `source = 'tarif'` (estimée) ?** *Recommandation : le tarif du mois, avec motif et sans référence.* Si on la laisse : sa part reste estimée avec la mention la plus sévère ; si on lui donne le tarif : même état « estimé » mais la valeur est plausible et la correction suivante est tracée.
4. **Le stock initial est-il à valoriser aussi pour le GO et le SP95 ?** *Recommandation : oui, si le tableau privé a la pièce du dernier achat d'avant NEXUS ; sinon rester « estimé ».* Si oui : le même emplacement (chapitre c) sert aux trois carburants et corrige aussi la pondération de leur première livraison ; si non : seul le GNR en bénéficie.
5. **Porter le coût du noyau à 5 décimales (au lieu du millième d'aujourd'hui) ?** *Recommandation : oui, avec une épreuve « aucun résultat ne change quand les coûts n'ont que trois décimales ».* Si non : la marge affiche un coût arrondi au millième ; l'écart reste inférieur à 0,0005 €/L, mais la règle 1 (5 décimales) n'est alors respectée que dans la base.
6. **Poser le trigger de non-contournement (P2) dans ce lot ?** *Recommandation : oui, après arbitrage de sécurité.* Sinon, `enregistrerCoutAchatLigne` et le droit `update` direct continuent de modifier un coût **sans trace**, et la trace ne documente que les corrections passées par le lot.
7. **Corriger les deux lecteurs sans filtre de statut avant le code du lot D ?** *Recommandation : oui, en lot à part.* Sinon l'avertissement « réceptions au prix précédent » peut compter une visite annulée.
8. **Qui exécute, et quand ?** *Recommandation : Guardian sur Test (essai avec des valeurs fictives et simulation), puis le gérant relit la simulation de lot, puis Production sur un GO distinct.* Si le gérant préfère exécuter lui-même : c'est l'option A.
