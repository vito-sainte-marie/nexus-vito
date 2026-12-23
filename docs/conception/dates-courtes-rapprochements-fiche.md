# Dates courtes : proposer des rapprochements sur « Produit non identifié »

Fiche de conception, 23/12/2026. Aucun code de l'écran, aucune migration, rien en Production (inventaire en cours). Demande du gérant relayée par Guardian (commentaires 7996607188 et 7996701999). Référentiel NEXUS-REFERENTIEL-CONCEPTION v1.3. Valeurs d'exemple fictives, aucun nom de personne.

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

Un point voisin, hors de cette fiche : `dates_courtes_rechercher_produit` ne passe pas par `dates_courtes_resolution` (aucune occurrence dans `20261122140000` ni `20261123100000`), alors que `controle_catalogue_identifier` le fait (`20261223140000_...prefixe.sql:56-66`). Un code déjà rattaché reste donc « produit non identifié » à la saisie du relevé, même si les listes le regroupent sous son article par la clé canonique (`20261121120000_dates_courtes_lot1.sql:286-289`). À signaler à Guardian, pas à corriger ici.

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
| Compte inactif | non établi : le corps de `current_employee_role()` n'est pas versionné | non (`e.actif`) |

Aucun de ces écarts ne change le comportement des trois profils concernés (renfort, manager, gérant).

## 4. Codes de 12 chiffres (UPC-A) : l'épreuve

**Lecture du code.** `gtin14` accepte 8, 12, 13 ou 14 chiffres, complète à gauche à 14, contrôle la clé (`20261123100000_dates_courtes_gtin14.sql:24-36`). Pour un UPC-A, `gtin14` vaut `00` suivi des 12 chiffres. La règle des suggestions n'est active que si ce gtin14 commence par `0` sans commencer par `000000` (ligne 117 de la migration #710) et compare les 13 derniers chiffres (ligne 118), soit `0` suivi de l'UPC-A. Côté page, `classerCode` range le même code en `ean` à 13 chiffres avec le zéro de tête (`nexus-lecture-code.js:20-27`, commentaire lignes 10-12). Le catalogue est lu sous la même forme (lignes 124 et 120 de la migration).

**Conséquence sur le seuil.** Le zéro de tête compte comme le premier des 7 chiffres communs : pour un UPC-A, 7 chiffres communs en forme à 13 valent 6 chiffres communs de l'UPC-A. C'est le préfixe d'entreprise le plus court d'un UPC-A, cohérent avec le choix GS1 de #710, mais plus tolérant qu'un EAN européen qui compare 7 chiffres « vrais ». À faire connaître au gérant.

**Limite connue.** Un UPC-A dont les quatre premiers chiffres sont nuls donne un gtin14 en `000000` : la règle le lit comme un EAN-8 et ne propose rien (ligne 117, même garde que pour un EAN-8). Cas rare, sans erreur, constaté par l'épreuve (S5).

**Épreuve livrée avec la fiche :** `test_dates_courtes_rapprochements_upc_20261223.js`. Elle exécute la vraie lecture de code de la page, lit les lignes de la migration comme du texte, et rejoue la règle sur un modèle JavaScript avec un UPC-A fictif, un article du même fabricant en 12 chiffres, un autre en 13 chiffres avec zéro de tête, un article à exactement 7 chiffres communs (retenu), un à 6 (écarté), un EAN-13, un EAN-8 et un gtin14 de conditionnement (aucune suggestion). Neuf mutants (préfixe sur 12 chiffres, catalogue sur 12 chiffres, seuil 6 ou 8, gtin14 sans 12 chiffres, sans complément à 14, page sans zéro de tête, modèle sur 12 chiffres) la font tous rougir. Résultat au moment de la rédaction : tous tués, aucune survie.

**Ce que l'épreuve ne prouve pas.** PostgreSQL n'a pas été interrogé : rien n'a été exécuté contre une base, ni la migration ni la fonction. Le modèle est ma lecture de la règle, vérifiée contre le texte SQL par des motifs, pas contre un résultat de base. Les fonctions `current_employee_role` et `je_suis_createur` ne sont pas lues. Une recette sur Test avec un vrai UPC-A reste à faire par qui a le droit d'ouvrir Test.

## 5. Le geste de l'employé, ce qui est enregistré, ce que voit le manager

**Geste.** Sur l'écran de saisie d'un produit non identifié, si les suggestions arrivent (au plus 5), l'employé voit « C'est peut-être… » avec le premier article, et un bouton pour voir les autres. Il en touche un. Il ne crée aucun rattachement. Le relevé s'enregistre sur son code, reste provisoire (`dates_courtes_est_provisoire`, `20261121120000_dates_courtes_lot1.sql:743-748`, inchangé) et porte la mention « rapprochement proposé : <article> ». S'il touche « Aucun de ces articles », l'écran est celui d'aujourd'hui, avec le nom facultatif.

**Où est stockée la proposition.** Deux voies :

| Voie | Stockage | Migration |
|---|---|---|
| 1 | Dans `nom_libre` (texte, 200 caractères au plus, `20261121120000_dates_courtes_lot1.sql:76`), déjà accepté par `dates_courtes_enregistrer` (liste des champs, ligne 785-787 environ ; insertion ligne 861). Format fixe : `Code lu : <code> · Rapprochement proposé : <article> (<ean13>)`, article coupé à 100 caractères | **Aucune** |
| 2 | Table dédiée `dates_courtes_rapprochements` (relevé, article proposé, statut `propose`, `confirme`, `refuse`, qui, quand, motif), fonctions `SECURITY INVOKER` seulement, politiques de même site, droit de proposer par `catalogue_droit(…,'signaler')`, droit de traiter par `dates_courtes_gestion()` | Oui, lot 2 |

La voie 1 s'appuie sur ce qui existe : le suivi des tournées affiche déjà `nom_libre` comme libellé du produit (`20261123140000_dates_courtes_lot3_suivi.sql:81`) et marque l'anomalie « Article saisi en texte libre » (ligne 41). Le manager voit donc la proposition dans le détail de la tournée sans rien changer. Ses limites : pas de bouton, pas de refus enregistré, et l'article proposé n'est pas un champ lisible par un programme. Le relevé lui-même ne peut pas être modifié après coup (le déclencheur `dates_courtes_avant_annulation` ne laisse passer que l'annulation, `20261121120000_dates_courtes_lot1.sql:433-447` et 503), donc la proposition doit naître avec le relevé : la voie 2 passe par `dates_courtes_enregistrer` ou par un second geste mis en file derrière le relevé (clé d'idempotence du relevé, `lot1.sql:98`).

**Confirmation.** Le manager ou le gérant confirme dans la gestion de Dates courtes. Le geste appelle la fonction existante `dates_courtes_poser_correspondance(p_type 'ean', p_ancienne <code du relevé>, p_nouvelle <ean proposé>)` (`20261121120000_dates_courtes_lot1.sql:1123-1148`, droit gestion ligne 1128), qui crée la correspondance dans `dates_courtes_correspondances` (lignes 187-201). Ce rattachement vaut pour toute la station : `dates_courtes_cle_canonique` le résout à la lecture (lignes 286-289), les relevés passés se regroupent sous l'article sans être réécrits. C'est pourquoi la confirmation reste au manager. Le même appel existe déjà côté Contrôle catalogue (`nexus-controle-catalogue.js:125-127`).

**Refus.** Voie 1 : le manager ne fait rien, la mention reste (aucun refus enregistré). Voie 2 : statut `refuse` avec motif, aucune correspondance, le relevé reste provisoire et la mention disparaît des listes à traiter.

**Effet sur les listes de gestion.** Voie 1 : aucun changement de code, la ligne porte le texte de la proposition. Voie 2 : un compteur « rapprochements proposés » et deux boutons « Confirmer » et « Refuser » dans le détail de tournée, réservés à la gestion.

**États de l'écran employé.**

| État | Ce que voit l'employé |
|---|---|
| Aucune suggestion | L'écran actuel, rien d'autre |
| Droit refusé (caissière, pompiste) | L'écran actuel, rien d'autre, pas de nouvel appel pendant la session |
| Erreur réseau ou serveur | L'écran actuel, rien d'autre. Le relevé s'enregistre comme aujourd'hui |
| Hors ligne | Aujourd'hui la recherche du code échoue déjà avec le message existant (`NEXUS-Dates-Courtes-Releve-v1.html:433`) ; pas de changement |
| Suggestions qui arrivent après la frappe d'un nom | Rien n'est remplacé : si le champ « Nom du produit » est rempli ou actif, on n'affiche pas les suggestions |
| Après le choix | Le bouton affiche « Proposé : <article> » avec « Changer » |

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

**Repli retenu, qui rend le point sans objet : la proposition prend la place du champ « Nom du produit ».** Le champ pèse 80 px ; la proposition (étiquette « C'est peut-être… » de 16 px, bouton de 48 px sur une ligne tronquée par des points de suspension, marges identiques) pèse aussi 80 px. La date limite et le pavé ne bougent donc pas d'un pixel. Les 5 articles s'ouvrent dans la boîte de dialogue déjà présente dans la page (`<dialog id="fiche">`, ligne 220, ouverte par `showModal` comme aux lignes 564 et 584), qui n'occupe pas l'écran de saisie. « Enregistrer » reste dans la barre collante (`position:sticky; bottom:0`, ligne 195). « Aucun de ces articles » ferme la boîte et remet le champ du nom.

Non établi : les retours à la ligne réels (le texte du bandeau et de la ligne « Code lu » peuvent passer à 3 lignes), la zone de sécurité de l'appareil, la barre du navigateur. Les captures aux 4 combinaisons restent à Guardian.

## 7. Découpage, risques, décisions

**Lots**
1. **Lot 1, sans migration.** Dans `NEXUS-Dates-Courtes-Releve-v1.html` : chargement de `nexus-controle-catalogue.js`, appel conditionnel, proposition dans la place du nom, boîte de choix, enregistrement du texte dans `nom_libre`. Textes dans un lexique dédié. Épreuves : celle de la section 4, une épreuve de page avec client simulé (aucune suggestion, droit refusé, erreur réseau, 5 suggestions, nom déjà saisi, choix puis « Changer »), mutants pour chaque garde, calcul de hauteur relu par un test statique. Aucun changement de `nexus-controle-catalogue.js` ni de `nexus-lecture-code.js`.
2. **Lot 2, avec migration (après revue de sécurité de Guardian).** Table `dates_courtes_rapprochements`, fonctions `SECURITY INVOKER` de proposition et de traitement, boutons « Confirmer » et « Refuser » dans le détail de tournée. Aucun nouveau `SECURITY DEFINER`, aucun droit élargi. La migration rougit les épreuves d'empreinte et de manifeste (attendu pour tout lot de migrations).

**Risques**
- Une proposition mal choisie par l'employé n'a aucun effet tant qu'on ne confirme pas ; une confirmation vaut pour toute la station (section 5). C'est la raison du circuit à deux personnes.
- `nom_libre` est limité à 200 caractères et refuse tout le relevé au-delà (`check_violation` devient `valeur_invalide`, `lot1.sql:76` et 897). Le libellé de l'article doit être coupé avant l'envoi (lot 1).
- Le relevé dépend alors du module `nexus-controle-catalogue.js`, qui sert aussi la page Contrôle catalogue : toute modification de ce module doit passer par les épreuves des deux pages.
- La migration #710 doit être appliquée avant le code : sinon la clé `suggestions` est absente et l'écran reste inchangé (`nexus-controle-catalogue.js:62-64`), sans erreur.
- Le préfixe d'un UPC-A est plus tolérant que celui d'un EAN européen (section 4).

**Aucune page d'inventaire touchée.** Le lot 1 modifie `NEXUS-Dates-Courtes-Releve-v1.html` et un lexique neuf ; le lot 2 ajoute une migration et touche `NEXUS-Dates-Courtes-v1.html`. Ni l'une ni l'autre n'est une page d'inventaire. Rien en Production aujourd'hui : code après la revue de Guardian, mise en ligne après l'inventaire.

**Décisions à fermer (gérant, par Guardian)**
1. Lot 1 d'abord avec la proposition écrite dans `nom_libre` (le manager la lit, sans bouton), puis lot 2 avec Confirmer et Refuser ? Recommandé : oui, parce que le lot 1 n'ouvre aucun droit et aucune migration.
2. Montrer d'emblée le meilleur article avec « voir les autres » dans une boîte, plutôt que les 5 à la suite ? Recommandé : oui (section 6).
3. Le seuil de 6 chiffres communs pour un UPC-A, plus tolérant qu'un EAN européen, est-il acceptable en l'état ? Recommandé : oui, puisque ce n'est que la règle de #710.

## 8. Ce que je n'ai pas pu établir

- Le comportement réel de PostgreSQL sur un UPC-A (rien exécuté).
- Le corps de `current_employee_role()` et `je_suis_createur()` : non versionnés dans les migrations lues. Je ne peux pas dire si `catalogue_droit` filtre les comptes inactifs.
- Le rendu de l'écran : hauteurs calculées sur le CSS, pas mesurées. Le nombre de lignes du bandeau et de la ligne « Code lu » est supposé.
- La forme exacte du code de la capture : je n'ai pas la capture, je suis parti d'un UPC-A fictif valide.
- Si la migration #710 est appliquée en Production : non vérifié, aucune lecture de Production.
