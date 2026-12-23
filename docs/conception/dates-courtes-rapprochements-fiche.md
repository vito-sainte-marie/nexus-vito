# Dates courtes : proposer des rapprochements sur « Produit non identifié »

Fiche de conception, 23/12/2026, mise à jour après les décisions de Guardian (commentaire 7997357806). Aucun code de l'écran, aucune migration appliquée, rien en Production (inventaire en cours). Demande du gérant relayée par Guardian (commentaires 7996607188 et 7996701999). Référentiel NEXUS-REFERENTIEL-CONCEPTION v1.3. Valeurs d'exemple fictives, aucun nom de personne.

Chaque affirmation sur le dépôt cite `fichier:ligne`, tête `5640fb30` de `production`. Ce qui n'a pas pu être lu est dit en section 8.

## 1. Le besoin

Sur l'écran de saisie du relevé Dates courtes, quand le code lu (12 chiffres, un UPC-A) n'est porté par aucun article, l'entrée est « Produit non identifié », marquée provisoire, avec un nom facultatif (`NEXUS-Dates-Courtes-Releve-v1.html:479-495`, bandeau `prov` ligne 486). Le gérant veut que NEXUS propose des articles du même fabricant, comme Contrôle catalogue depuis #710.

Décisions déjà prises (Guardian, 23/12) : aucun élargissement de droit ; les suggestions viennent de `controle_catalogue_identifier` sans copie de la règle ; l'employé propose, le manager ou le gérant confirme ou refuse ; sans suggestion, l'écran actuel ne change pas et rien n'annonce l'absence de suggestion.

## 2. Une seule règle, deux écrans (règle 12.4)

**Où est la règle.** Une seule place : `controle_catalogue_identifier`, migration `supabase/migrations/20261223140000_controle_catalogue_identifier_prefixe.sql:116-137`. Condition : code EAN-13 non porté, ni directement ni par rattachement (ligne 117). Préfixe commun d'au moins 7 chiffres sur la forme à 13 chiffres (lignes 118 et 128 à 131), 5 articles au plus (ligne 131), tri par préfixe décroissant puis libellé puis gencode. La réponse porte la clé `suggestions`, avec `libelle`, `ean`, `categorie_import`, `prefixe_commun` (lignes 133 et 139). Ni prix, ni stock.

**Comment Dates courtes la lit : en appelant la même fonction, pas en la copiant.** Options étudiées :

| Option | Ce que c'est | Verdict |
|---|---|---|
| A | Le relevé appelle `controle_catalogue_identifier` par le module client existant `nexus-controle-catalogue.js` (`chercherProduits`, lignes 58 à 65, qui rend déjà `suggestions`) | **Recommandée.** Zéro SQL nouveau, zéro droit nouveau, la règle reste là où elle est |
| B | Extraire la règle dans une fonction commune appelée par `controle_catalogue_identifier` et par `dates_courtes_rechercher_produit` | Écartée. `dates_courtes_rechercher_produit` rend un tableau `(libelle, ean, rayon)` (`20261123100000_dates_courtes_gtin14.sql:42`) et la page lit `rows.length > 1` comme « plusieurs articles » (`NEXUS-Dates-Courtes-Releve-v1.html:434-436`) : y mêler des suggestions casse ce contrat. Toucher une fonction `SECURITY DEFINER` existante pour rien |
| C | Nouvelle fonction dédiée à Dates courtes | Écartée : nouveau `SECURITY DEFINER`, interdit sans arbitrage de sécurité |

Option A, concrètement : le relevé appelle déjà `dates_courtes_rechercher_produit` avec le code (`NEXUS-Dates-Courtes-Releve-v1.html:432`). Seulement quand cet appel rend zéro ligne et que le code a une forme EAN-13 (`classerCode` rend `ean`, `nexus-lecture-code.js:20-27`), la page appelle en plus `chercherProduits(rpc, employee.site_id, r.g14, 20)` et ne lit que `suggestions`. La page ne calcule aucun préfixe (le module le dit, `nexus-controle-catalogue.js:61-64`, et une épreuve du lot #710 le garde : `test_controle_catalogue_code_absent_20261223.js`, S8).

**Condition de l'appel, et correctif A.** La suggestion n'est appelée que lorsque `dates_courtes_rechercher_produit` rend **0 ligne**. Or cette fonction ne passe pas par `dates_courtes_resolution` (aucune occurrence dans `20261122140000_dates_courtes_lot2_recherche.sql` ni `20261123100000_dates_courtes_gtin14.sql`), alors que `controle_catalogue_identifier` le fait (`20261223140000_controle_catalogue_identifier_prefixe.sql:56-66`) : un code rattaché reste « Produit non identifié » à la saisie. Le correctif A, confié à l'agent des données (hors de cette fiche), fera rendre une ligne (l'article principal) pour un code rattaché. **Ce 0 changera donc pour les codes rattachés : la suggestion ne se déclenchera plus pour eux**, ce qui est voulu (un code rattaché est identifié, il n'a pas besoin d'une proposition). La page n'a rien à ajouter pour cela : elle ne rappelle `identifier` que sur un 0.

**Quel code le relevé enregistre-t-il : le code rendu, et c'est voulu.** Après la recherche, la page fixe `produit.ean = row.ean` (`NEXUS-Dates-Courtes-Releve-v1.html:437`), puis envoie `ean: produit.ean` à l'enregistrement (lignes 536-537, `empiler('releve', …)` ligne 552-553), et `dates_courtes_enregistrer` normalise et insère cet `ean` (`20261121120000_dates_courtes_lot1.sql:847` et 861). Aujourd'hui rendu et lu sont la même clé. **Avec le correctif A, un relevé sur un code rattaché est enregistré sous le code principal rendu. Le code scanné n'est pas conservé : décision de Guardian (7997696152), sans objet pour cette fiche.** Le regroupement et les retraits portent sur l'article, et le rattachement reste tracé dans `dates_courtes_correspondances` ; aucun champ nouveau, aucune modification de la page pour A. Le texte « Code lu : … » des entrées provisoires (ligne 552) n'est pas concerné.

## 3. Qui fait le relevé, avec quel droit, et comment l'écran sait qu'il a le droit « signaler »

**Qui fait le relevé Dates courtes.** `dates_courtes_operer()` (`20261124140000_dates_courtes_poste_du_jour.sql:26-33`, rôles ligne 29, créateur ligne 30, renfort ligne 31, caissière ligne 32) : manager, gérant, créateur autorisé, OU renfort du jour, OU caissière du jour quand l'accès caissier est ouvert (`caissier_autorise`, lignes 36-39). Le poste du jour est celui du service en cours (`shifts.role`, lignes 9-16). Le pompiste n'opère jamais. `dates_courtes_enregistrer` l'exige (`20261121120000_dates_courtes_lot1.sql:752-780`, droit lignes 769 à 772, `v_autorise := v_operer or (…caissier_autorise())`).

**Le droit « signaler »** (`catalogue_droit(site, 'signaler')`, `20261222120000_controle_catalogue_base.sql:34-53`) : rôle manager ou gérant (ligne 46), OU renfort du jour par la même fonction `dates_courtes_poste_du_jour()` (ligne 47), OU créateur autorisé (ligne 44). La caissière avec accès ouvert est exclue. L'employé de la capture tenait le poste de renfort : il a le droit. Décision prise : on n'élargit pas.

**Comment l'écran le sait : il ne le sait pas, il essaie, le serveur tranche.** Même principe que le rattachement dans `nexus-controle-catalogue.js:9-15` (« le droit est inconnu de la page »). L'appel `controle_catalogue_identifier` vérifie le droit avant toute lecture (`20261223140000_...prefixe.sql:46-48`) et répond `droit_refuse : …` si l'utilisateur ne l'a pas. Le module range cette erreur en `{ok:false, code:'droit_refuse'}` (`nexus-controle-catalogue.js:35-49`). La page traite tout échec de la même façon : **silence**. Pas de message, pas d'espace réservé, l'écran actuel tel quel. Pour éviter un aller-retour inutile à chaque code inconnu, la page retient `droit_refuse` pour la session et ne rappelle plus.

Pourquoi ne pas interroger `dates_courtes_poste_du_jour()` côté page : ce serait recopier « qui a le droit signaler » dans l'écran, deux voix pour une règle (12.4). La voix unique est `catalogue_droit`, jugée par le serveur au moment de l'appel.

**Les deux fonctions disent-elles la même chose ?** Pour les cas décidés, oui. Écarts constatés :

| Cas | `catalogue_droit(…,'signaler')` | `dates_courtes_operer()` |
|---|---|---|
| Renfort du jour | oui (ligne 47) | oui (ligne 31) |
| Manager, gérant | oui, par `current_employee_role()` (ligne 46) | oui, par `employees.role` et `actif` (lignes 28 et 29 du poste du jour) |
| Caissière avec accès ouvert | non | oui. C'est l'écart voulu |
| Pompiste | non | non |
| Créateur autorisé | oui pour tout site qui autorise le créateur (ligne 44, avant le contrôle de site) | oui pour son propre site seulement |
| Compte inactif | le corps de `current_employee_role()` n'est pas versionné, non lu | non (`e.actif`, lignes 28-29) |

Aucun de ces écarts ne change le comportement des trois profils concernés (renfort, manager, gérant). Deux précisions de Guardian, vérifiées dans le code. Le créateur d'un autre site peut « signaler » sans pouvoir opérer : sans effet ici, puisque l'écran de relevé exige déjà `operer` pour enregistrer (`lot1.sql:769-772`). Le compte inactif est déjà écarté **en tête de `dates_courtes_rechercher_produit`** : `select e.site_id … where e.id = auth.uid() and e.actif`, puis `compte_inactif` si rien n'est trouvé (`20261123100000_dates_courtes_gtin14.sql:50-53`) ; l'appel de suggestion ne vient qu'après ce premier appel, un compte inactif n'y arrive donc jamais. Les nouvelles écritures de la section 5 sont de plus couvertes par la politique restrictive de compte actif, comme les autres tables (`lot1.sql:522`).

## 4. Codes de 12 chiffres (UPC-A) : l'épreuve

**Lecture du code.** `gtin14` accepte 8, 12, 13 ou 14 chiffres, complète à gauche à 14, contrôle la clé (`20261123100000_dates_courtes_gtin14.sql:24-36`). Pour un UPC-A, `gtin14` vaut `00` suivi des 12 chiffres. La règle des suggestions n'est active que si ce gtin14 commence par `0` sans commencer par `000000` (ligne 117 de la migration #710) et compare les 13 derniers chiffres (ligne 118), soit `0` suivi de l'UPC-A. Côté page, `classerCode` range le même code en `ean` à 13 chiffres avec le zéro de tête (`nexus-lecture-code.js:20-27`, commentaire lignes 10-12). Le catalogue est lu sous la même forme (lignes 124 et 120 de la migration).

**Conséquence sur le seuil.** Le zéro de tête compte comme le premier des 7 chiffres communs : pour un UPC-A, 7 chiffres communs en forme à 13 valent 6 chiffres communs de l'UPC-A. C'est le préfixe d'entreprise le plus court d'un UPC-A, cohérent avec le choix GS1 de #710, mais plus tolérant qu'un EAN européen qui compare 7 chiffres « vrais ». Accepté par Guardian (les préfixes d'entreprise GS1 américains font 6 chiffres et plus).

**Limite connue.** Un UPC-A dont les quatre premiers chiffres sont nuls donne un gtin14 en `000000` : la règle le lit comme un EAN-8 et ne propose rien (ligne 117, même garde que pour un EAN-8). Cas rare, sans erreur, constaté par l'épreuve (S5) ; accepté et documenté par Guardian.

**Épreuve livrée avec la fiche :** `test_dates_courtes_rapprochements_upc_20261223.js`. Elle exécute la vraie lecture de code de la page, lit les lignes de la migration comme du texte, et rejoue la règle sur un modèle JavaScript avec un UPC-A fictif, un article du même fabricant en 12 chiffres, un autre en 13 chiffres avec zéro de tête, un article à exactement 7 chiffres communs (retenu), un à 6 (écarté), un EAN-13, un EAN-8 et un gtin14 de conditionnement (aucune suggestion). Neuf mutants (préfixe sur 12 chiffres, catalogue sur 12 chiffres, seuil 6 ou 8, gtin14 sans 12 chiffres, sans complément à 14, page sans zéro de tête, modèle sur 12 chiffres) la font tous rougir. Résultat au moment de la rédaction : tous tués, aucune survie.

**Ce que l'épreuve ne prouve pas.** PostgreSQL n'a pas été interrogé : rien n'a été exécuté contre une base, ni la migration ni la fonction. Le modèle est ma lecture de la règle, vérifiée contre le texte SQL par des motifs, pas contre un résultat de base. Les fonctions `current_employee_role` et `je_suis_createur` ne sont pas lues. Une recette sur Test avec un vrai UPC-A reste à faire par qui a le droit d'ouvrir Test.

## 5. Le geste de l'employé, la table, les fonctions

**Geste.** Sur l'écran de saisie d'un produit non identifié, si les suggestions arrivent (au plus 5), l'employé voit « C'est peut-être… » avec le meilleur article, et un bouton pour voir les autres (section 6). Il en touche un. Il ne crée aucun rattachement. Le relevé s'enregistre sur son code, reste provisoire (`dates_courtes_est_provisoire`, `lot1.sql:743-748`, inchangé), et une **proposition** est enregistrée à côté, liée à ce relevé. S'il touche « Aucun de ces articles », l'écran est celui d'aujourd'hui, avec le nom facultatif.

**Écarté : écrire la proposition dans `nom_libre`.** Texte libre fragile, qui part dans les exports, limité à 200 caractères (un dépassement fait refuser tout le relevé, `lot1.sql:76` et 897), sans refus ni confirmation lisibles par un programme. On passe directement par une table.

### 5.1 Table `dates_courtes_rapprochements`

Une ligne par proposition. Même famille que les tables du lot (`lot1.sql:72-201`, `515-535`).

| Colonne | Type et contrainte | Rôle |
|---|---|---|
| `id` | uuid, clé, `gen_random_uuid()` | |
| `site` | text, non nul, référence `sites(site_id)` | isolation par station |
| `releve_id` | uuid, non nul ; clé étrangère `(releve_id, site)` vers `dates_courtes_releves(id, site)` (unicité existante, `lot1.sql:99`), sans cascade | relevé concerné |
| `ean_releve` | text, non nul, forme `^[0-9]{8}$` ou `^[0-9]{13}$` | code du relevé (celui à rattacher), copié pour que la décision porte sur ce qui a été proposé |
| `ean_propose` | text, non nul, même forme, différent de `ean_releve` | code principal de l'article proposé |
| `libelle_propose` | text, non nul, 1 à 200 caractères | libellé tel que l'employé l'a vu |
| `prefixe_commun` | smallint, de 7 à 13 | rang rendu par le serveur, à titre d'information |
| `propose_par` | uuid, non nul, `default auth.uid()`, référence `employees(id)` | auteur |
| `propose_le` | timestamptz, non nul, `default now()` | date |
| `cle_idempotence` | text, non nul, 1 à 100 caractères, unique par site | clé du relevé suivie de `:r` (le `:` est réservé au serveur, `lot1.sql:779-781`) |
| `statut` | text, non nul, `propose`, `confirme` ou `refuse`, défaut `propose` | état |
| `traite_par`, `traite_le` | uuid, timestamptz, nuls tant que `propose` | qui a décidé, quand |
| `motif_refus` | text, nul sauf pour `refuse` où il est **obligatoire**, de 3 à 500 caractères après suppression des espaces de bord | raison du refus, courte |
| `correspondance_id` | uuid, référence `dates_courtes_correspondances(id)`, seulement pour `confirme` | rattachement créé |

Contrainte de cohérence : `propose` sans décision ; `confirme` avec décideur, date et correspondance ; `refuse` avec décideur, date et motif d'au moins 3 caractères (`char_length(btrim(motif_refus)) between 3 and 500`, expression simple), `motif_refus` nul dans les autres états. **Une seule table, décision posée une fois** (décidé par Guardian, 7997696152) : pas de table de décisions séparée. Les contrôles de forme sont des expressions simples, pas des appels de fonction (un `CHECK` qui appelle une fonction exige l'exécution de celle-ci par l'écrivain). Index : unique `(site, cle_idempotence)`, unique `(site, releve_id)` (une seule proposition par relevé), et `(site, statut, propose_le desc)` pour la liste de la gestion.

**Droits (même schéma que les autres tables, `lot1.sql:515-535`).** RLS activée et forcée ; politique restrictive de compte actif ; tout retiré à `anon`, `public`, `authenticated`, `service_role` puis `select, insert` rendus à `authenticated` et `service_role`, plus `update (statut, traite_par, traite_le, motif_refus, correspondance_id)` seulement. Aucun `delete`, aucun `truncate`. Politiques :
- **qui écrit** : insertion si `site` est celui du compte, `propose_par = auth.uid()` et `catalogue_droit(site, 'signaler')` (une seule voix sur « qui peut signaler », section 3) ;
- **qui lit** : la gestion de la station (`dates_courtes_gestion()`) ; l'employé ne relit pas sa proposition ;
- **qui confirme ou refuse** : mise à jour réservée à la gestion, et seulement d'une ligne `propose` vers `confirme` ou `refuse` (`using` sur l'ancien état, `with check` sur le nouveau).

Ajout seul au sens de la maison : la proposition n'est jamais modifiée ni supprimée, seule la décision est posée une fois, comme l'annulation sur les autres tables (colonnes limitées, `lot1.sql:533`). Si Guardian préfère une table de décisions séparée, strictement en insertion, le prix est une jointure de plus ; à trancher à la mesure.

### 5.2 Fonctions (toutes `SECURITY INVOKER`, `search_path = public, pg_temp`, aucune ne `SECURITY DEFINER`)

La migration se termine par un contrôle qui échoue si l'une des fonctions nouvelles est `SECURITY DEFINER`, comme le fait déjà celle du lot #710.

1. **`dates_courtes_proposer_rapprochement(p_cle_releve text, p_ean_propose text, p_libelle text, p_prefixe integer) returns jsonb`**
   - Droit : `catalogue_droit(current_employee_site_id(), 'signaler')`, sinon `droit_refuse`. Le relevé doit être celui de l'appelant (`saisi_par = auth.uid()`) et non annulé.
   - Effets : retrouve le relevé par `(site, cle_idempotence = p_cle_releve)` ; refuse si son `ean` est nul (code logistique, aucune proposition) ou égal à `p_ean_propose` ; valide `p_ean_propose` par `dates_courtes_normaliser_ean` ; si le code du relevé est déjà rattaché (correspondance active), répond `sans_objet` sans rien écrire ; sinon insère la proposition.
   - Idempotence : clé `p_cle_releve || ':r'` ; un rejeu rend `deja_enregistre` avec la même ligne, comme `dates_courtes_enregistrer` (`lot1.sql:831-838`).
   - Mise en file : la page ajoute cette opération **derrière** le relevé dans sa file locale (la file se vide dans l'ordre, `NEXUS-Dates-Courtes-Releve-v1.html:272-290`). Si le relevé est refusé, la proposition échoue sur `introuvable` et la page l'abandonne sans rien dire. Aucune modification de `dates_courtes_enregistrer`.
2. **`dates_courtes_confirmer_rapprochement(p_id uuid) returns jsonb`**
   - Droit : `dates_courtes_gestion()` (manager, gérant, créateur autorisé), sinon `droit_refuse`.
   - Effets : verrouille la ligne ; refuse si le relevé est annulé (`releve_annule`) ; appelle `dates_courtes_poser_correspondance('ean', ean_releve, ean_propose)` (`lot1.sql:1123-1148`), qui crée la correspondance et reste soumise à son propre droit ; pose `confirme`, décideur, date, `correspondance_id`. Tout dans la même transaction.
   - Idempotence : une ligne déjà `confirme` rend `deja_confirme` avec le même `correspondance_id` ; une ligne `refuse` rend `deja_refuse`.
3. **`dates_courtes_refuser_rapprochement(p_id uuid, p_motif text) returns jsonb`**
   - Droit : gestion. Motif obligatoire, court : au moins 3 caractères après suppression des espaces de bord, 500 au plus, sinon erreur `motif_requis` (même schéma que `dates_courtes_annuler_correspondance`, `lot1.sql:1150-1160`) et rien n'est écrit. Pose `refuse`. Aucune correspondance, le relevé reste provisoire. Idempotence : même principe que Confirmer.

Aucune fonction ne lit `products` : le libellé de l'article est celui que le serveur a rendu à l'employé ; au moment de confirmer, la gestion le voit **relu** par `controle_catalogue_identifier(site, ean_propose)` (qu'elle a le droit d'appeler), et la page signale tout écart avec `libelle_propose`. Une proposition forgée n'a donc aucun effet tant qu'un manager n'a pas confirmé.

### 5.3 Ce que devient la proposition

| Événement | Effet |
|---|---|
| Le relevé est annulé (`annule_le` posé, seule modification permise, `lot1.sql:433-447` et 503) | La proposition reste en base, intacte. Elle sort de la liste de la gestion (la lecture joint les relevés non annulés). Confirmer répond `releve_annule`. Rien n'est écrit en cascade |
| Le relevé est supprimé | Impossible par l'application : aucun `delete` n'est accordé sur les relevés (`lot1.sql:523-533`) et la clé étrangère sans cascade le refuserait même pour un rôle privilégié |
| Le code est rattaché entre-temps (par Contrôle catalogue ou par un autre manager) | La proposition devient sans objet. Elle sort de la liste (la lecture écarte toute proposition dont `ean_releve` a une correspondance active). Si l'on confirme quand même, `dates_courtes_poser_correspondance` répond `deja_rattache` (`lot1.sql:1144`) : si le rattachement existant mène au même code, la ligne est marquée `confirme` avec cette correspondance ; sinon l'erreur `deja_rattache_autrement` est rendue et la ligne reste, à refuser |
| Le rattachement confirmé est annulé plus tard (`dates_courtes_annuler_correspondance`, `lot1.sql:1150`) | La proposition reste `confirme`, historique intact ; le relevé redevient non identifié |
| Le code est rattaché avant même la saisie | Avec le correctif A, la recherche rend une ligne : aucune suggestion, aucune proposition |

**Ce que voit le manager.** Dans le détail de la tournée (déjà alimenté par `dates_courtes_suivi_controles`, qui n'est pas modifiée), une rubrique « Rapprochements proposés » : le code du relevé, l'article proposé relu, l'auteur, la date, et deux boutons « Confirmer le rapprochement » et « Refuser ». La page lit la table (lecture réservée à la gestion), les relevés et les correspondances, que la gestion sait déjà lire, et ne garde que les propositions `propose` dont le relevé n'est pas annulé et dont le code n'a pas de rattachement actif : c'est ce filtre qui donne les sorties de liste de la section 5.3. Rien d'autre ne change dans les listes.

**États de l'écran gestion pour le refus.**

| État | Ce que voit le manager |
|---|---|
| Clic sur « Refuser » | Un champ « Motif du refus » s'ouvre sous la proposition, avec « Confirmer le refus » et « Annuler » ; rien n'est envoyé avant la confirmation |
| Refus sans motif, ou de moins de 3 caractères | « Confirmer le refus » reste actif mais la page affiche le message du lexique sous le champ (en français naturel, dans le fichier de lexique, pas dans la page) et n'envoie rien ; si l'envoi part quand même, le serveur répond `motif_requis` et la page affiche le même message |
| Motif valide | La proposition sort de la liste ; le relevé reste provisoire |
| Proposition déjà décidée par un autre manager | Message du lexique, la liste se recharge |

**États de l'écran employé.**

| État | Ce que voit l'employé |
|---|---|
| Aucune suggestion | L'écran actuel, rien d'autre |
| Droit refusé (caissière, pompiste) | L'écran actuel, rien d'autre, pas de nouvel appel pendant la session |
| Erreur réseau ou serveur sur les suggestions | L'écran actuel, rien d'autre. Le relevé s'enregistre comme aujourd'hui |
| Hors ligne | La recherche du code échoue déjà avec le message existant (`NEXUS-Dates-Courtes-Releve-v1.html:433`) ; pas de changement |
| Suggestions qui arrivent après la frappe d'un nom | Rien n'est remplacé : si le champ « Nom du produit » est rempli ou actif, on n'affiche pas les suggestions |
| Après le choix | Le bouton affiche « Proposé : <article> » avec « Changer » ; au « Enregistrer », la proposition part derrière le relevé |
| Proposition refusée par le serveur à la synchronisation | Silence : le relevé est déjà enregistré |

Le droit se tait proprement : aucune erreur de droit n'est montrée à l'employé.

## 6. La date limite et le pavé ne bougent pas : calcul

C'est un **calcul** sur les hauteurs du fichier, pas un rendu (aucun navigateur ici). Écran de saisie d'un produit non identifié, en tournée, 390 de large, 812 de haut, sans zone de sécurité du haut de l'écran.

| Élément | Source | Hauteur |
|---|---|---|
| Bande de la tournée (en-tête de page masqué) | `.bande` ligne 185 et 187 : 8 + 8 de marge, ligne de 13 px, filet | 34 |
| Titre de l'écran | `.ecran-titre` ligne 136 : 18 + ligne de 17 px + 8 | 48 |
| Ligne « Code lu … Identification à vérifier » | `.meta` sans règle propre, corps de 16 px, 2 lignes supposées | 42 |
| Bandeau provisoire | `.prov` ligne 165 : 10 + 12 + 12 + 2 lignes + filets | 74 |
| Champ « Nom du produit (facultatif) » | `.champ` lignes 147-148 : 12 + 16 + 4 + 48 | 80 |
| Champ « Date limite » | idem | 80 |
| Quantité affichée | `.qte-aff` lignes 166 et 196 : 12 + 56 | 68 |
| Pavé | `.clavier` lignes 167 et 197 : 10 + 4 x 48 + 3 x 8 | 226 |
| Barre « Enregistrer / Annuler » | `.rang.fixe` ligne 195 : 8 + 8 + 48 + 8 | 72 |
| Message de champ | marge de 8 | 8 |
| **Total** | | **732** |

Il reste environ 80 px à 812. Cinq suggestions à plein format (`.resultats li button`, 52 px chacune plus 6 de marge, ligne 163) font 290 px : elles **ne tiennent pas** au-dessus du pavé. Ajouter même une seule ligne de 58 px porte le total à 790, soit 22 px de marge, trop fragile (une ligne de plus dans le bandeau suffit à la perdre).

**Repli retenu (accepté par Guardian), qui rend le point sans objet : la proposition prend la place du champ « Nom du produit ».** Le champ pèse 80 px ; la proposition (étiquette « C'est peut-être… » de 16 px, bouton de 48 px sur une ligne tronquée par des points de suspension, marges identiques) pèse aussi 80 px. La date limite et le pavé ne bougent donc pas d'un pixel. Les 5 articles s'ouvrent dans la boîte de dialogue déjà présente dans la page (`<dialog id="fiche">`, ligne 220, ouverte par `showModal` comme aux lignes 564 et 584), qui n'occupe pas l'écran de saisie. « Enregistrer » reste dans la barre collante (`position:sticky; bottom:0`, ligne 195). « Aucun de ces articles » ferme la boîte et remet le champ du nom.

Non établi : les retours à la ligne réels (le texte du bandeau et de la ligne « Code lu » peuvent passer à 3 lignes), la zone de sécurité de l'appareil, la barre du navigateur. Les captures aux 4 combinaisons restent à Guardian.

## 7. Découpage, risques, décisions

**Lots** (le lot « nom_libre » est supprimé : on fait directement la table). Rien n'est mis en ligne aujourd'hui.
1. **Lot M : migration écrite, non appliquée.** Table `dates_courtes_rapprochements`, ses politiques et droits, les trois fonctions `SECURITY INVOKER`, le contrôle final « aucun `SECURITY DEFINER` nouveau », le fichier de retour arrière dans `supabase/retours/`, la qualification d'ordre migration puis code. Épreuves de fichier : droits, absence de `SECURITY DEFINER`, contraintes, idempotence, annulation du relevé, rattachement entre-temps, avec au moins un mutant par garde. Guardian la mesure ; je n'exécute rien. Elle rougit les épreuves d'empreinte et de manifeste, comme tout lot de migrations.
2. **Lot P : la page du relevé**, après la migration. Chargement de `nexus-controle-catalogue.js`, appel conditionnel, proposition à la place du champ « Nom du produit », boîte de choix, mise en file de la proposition derrière le relevé, lexique dédié. Épreuve de page avec client simulé (aucune suggestion, droit refusé, erreur réseau, 5 suggestions, nom déjà saisi, choix puis « Changer », relevé refusé), mutants, calcul de hauteur relu par un test statique. `nexus-controle-catalogue.js` et `nexus-lecture-code.js` ne changent pas.
3. **Lot G : la gestion**, `NEXUS-Dates-Courtes-v1.html` : rubrique « Rapprochements proposés », Confirmer et Refuser.

Ordre : M, puis P et G. Sans la migration, la page P n'appelle rien qui existe : l'opération de proposition échoue et se tait, le relevé est enregistré comme aujourd'hui.

**Risques**
- Une confirmation vaut pour toute la station (rattachement par `dates_courtes_correspondances`) : elle reste à la gestion, jamais à l'employé.
- Le libellé proposé vient du client : il n'est jamais un fait ; la gestion le voit relu par le serveur avant de confirmer.
- La proposition naît après le relevé, par un second envoi : un relevé peut exister sans sa proposition (hors ligne coupé, refus), sans conséquence, la proposition étant facultative.
- Le relevé dépend du module `nexus-controle-catalogue.js`, qui sert aussi Contrôle catalogue : toute modification de ce module doit passer par les épreuves des deux pages.
- La migration #710 doit être appliquée avant la page : sinon la clé `suggestions` est absente et l'écran reste inchangé (`nexus-controle-catalogue.js:62-64`).
- Le correctif A change le 0 de `dates_courtes_rechercher_produit` pour les codes rattachés ; le relevé est alors enregistré sous le code principal (voulu, section 2).

**Aucune page d'inventaire touchée** : la page de relevé (`NEXUS-Dates-Courtes-Releve-v1.html`) et la gestion Dates courtes (`NEXUS-Dates-Courtes-v1.html`) ne sont pas des pages d'inventaire. Rien en Production aujourd'hui.

**Décidé par Guardian (7997357806)** : pas de proposition dans `nom_libre`, directement la table ; affichage « meilleur article + voir les autres » avec le repli de la section 6 ; seuil UPC de 6 chiffres communs, zéro de tête compris ; un UPC en `0000…` ne donne aucune suggestion ; une seule voix sur « qui peut signaler » ; pas de mise en ligne aujourd'hui.

**Décidé par Guardian (7997696152)** : une seule table, décision posée une fois (colonnes limitées en mise à jour, transition unique) ; motif de refus obligatoire, court (au moins 3 caractères) ; code scanné non conservé, sans objet.

**À fermer à la mesure de la migration (Guardian)** : plus de point ouvert dans cette fiche.

## 8. Ce que je n'ai pas pu établir

- Le comportement réel de PostgreSQL sur un UPC-A (rien exécuté).
- Le corps de `current_employee_role()` et `je_suis_createur()` : non versionnés dans les migrations lues. Je ne peux pas dire si `catalogue_droit` filtre lui-même les comptes inactifs ; le chemin de l'écran les écarte avant (section 3).
- La table et les fonctions de la section 5 sont décrites, pas écrites ni essayées : aucune migration dans cette PR, aucune ligne SQL exécutée.
- Le rendu de l'écran : hauteurs calculées sur le CSS, pas mesurées. Le nombre de lignes du bandeau et de la ligne « Code lu » est supposé.
- La forme exacte du code de la capture : je n'ai pas la capture, je suis parti d'un UPC-A fictif valide.
- Si la migration #710 est appliquée en Production : non vérifié, aucune lecture de Production.
