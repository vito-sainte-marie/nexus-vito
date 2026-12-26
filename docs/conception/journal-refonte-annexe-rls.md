# JOURNAL-REFONTE, annexe RLS : qui peut lire les six tables du Journal

Statut : constat de lecture du dépôt, rien n'est exécuté, aucun outil de base de données n'a été utilisé. Aucune politique n'est proposée ici : les risques vus sont notés comme dette, à la fin.

Réponse au point 2 du commentaire 8093917967 de Guardian sur #409. Source de la page : `NEXUS-Journal-v1.html` sur `origin/production` (tête `056209e6`).

## 0. Limite de méthode, à lire d'abord

Ce document dit ce que les fichiers de `supabase/migrations/` prouvent, dans l'ordre des horodatages. Il ne dit pas ce que la base réelle contient. Les fichiers de migration ne sont pas l'état de la base : le dépôt a déjà connu des écarts (migrations appliquées hors bande, objets créés à la main, par exemple `employees_public` dont la migration `20261217110000_multisite_a7_rattrapage_employees_public.sql` l.4 à 12 dit que la base portait deux réglages qu'aucun fichier ne décrivait). Chaque affirmation ci-dessous est donc "établie par le dépôt" ; la vérification sur la base est listée au paragraphe 6.

Les corps de `current_employee_role()` et de `current_employee_site_id()` ne sont versionnés qu'à la baseline (`20260101000000_baseline_pre_existing_schema.sql` l.201 à 206 pour le site) ; les migrations ultérieures ne touchent qu'à leur `search_path` (`20260728135643`, `20261018200000`). Si la base les a modifiées hors bande, le dépôt ne le dirait pas.

## 1. Les six tables lues par la page

Lecture de la page (`.from(...)`), avec les colonnes réellement demandées :

| Ligne | Table | Colonnes lues | Filtres |
|---|---|---|---|
| 135 | `employees` | `id, nom` | site, `actif = true` |
| 148 à 151 | `mission_completions` | `*` | site, date |
| 157 | `journal_decisions` | `*` | site, date |
| 167 | `pointages` | `employee_id, type, heure, retard_min, anomalie_signalee` | site, date |
| 187 à 191 | `audits_caisse` | `id, date, quart, ecart_total, commentaire, commentaire_le` | site, `commentaire_le` entre deux bornes |
| 197 à 201 | `rappels` | `id, texte, fait_le` | site, `fait = true`, `fait_le` entre deux bornes |

Aucune fonction RPC n'est appelée par la page (aucun `.rpc(` dans le fichier).

Les trois fonctions d'aide des politiques : `je_suis_createur()` (baseline l.449 à 454) renvoie `est_createur` de la ligne `employees` de l'appelant, faux sinon, en SECURITY DEFINER ; `current_employee_site_id()` (baseline l.201 à 206) renvoie le site de l'appelant, NULL si pas de ligne ; `current_employee_role()` renvoie le rôle. Pour un appelant sans ligne `employees` (ou `anon`), le site est NULL : toute comparaison `site = ...` est fausse, donc aucune ligne (comportement décrit dans `20260906020000_garde_ecriture_site.sql` l.28 à 33).

Le volet "créateur" des politiques est identique partout : un créateur lit les lignes de tout site dont `sites.acces_createur_autorise = true`, et seulement celles-là. Ce n'est pas "son site" : c'est tous les sites qui l'autorisent, et c'est la page qui choisit lequel afficher par son filtre `.eq('site', ...)`.

## 2. Politiques SELECT en vigueur, table par table

Rôles : "gestion" = manager et gérant du site. "Employé simple" = tout autre rôle actif du même site. `anon` = requête sans connexion.

### 2.1 `journal_decisions`

- Politique en vigueur : `select_journal_decisions`, `for select to authenticated`, `20260728140338_rls_cleanup_merge_duplicate_policies_and_initplan.sql` l.189 à 193. Condition : `site = current_employee_site_id()` OU (créateur ET site à `acces_createur_autorise`).
- Aucune condition de rôle : tout compte connecté du site la lit, y compris l'employé simple.
- Écriture : `ecriture_manager_meme_site` (insert, gestion du site), même fichier l.194 à 195. Aucune politique UPDATE ni DELETE dans le dépôt : la RLS refuse donc toute modification et suppression par l'API.
- Droits de table : `GRANT ALL ... TO anon, authenticated, service_role` à la baseline (l.1647 à 1649), jamais révoqués dans le dépôt pour cette table (aucun `revoke` ne la nomme). Aucun droit de colonne propre à cette table.
- Colonne `date` : type `text` (baseline l.725 environ, bloc `CREATE TABLE` l.716 à 733), alors que `pointages.date`, `audits_caisse.date` et `mission_completions.date` sont de type `date`. La page compare `date` à une chaîne ISO : c'est cohérent, mais une chaîne "jour" n'a pas de fuseau.

### 2.2 `rappels`

- Politique en vigueur : `select_rappels`, `20260728222338_creer_table_rappels.sql` l.20 à 27. Elle est écrite sans clause `to` : elle vise donc le rôle `public`. Condition : `site = current_employee_site_id()` OU (créateur ET site autorisé).
- Aucune condition de rôle : l'employé simple du site lit les rappels, faits ou non.
- Écriture : insert, update et delete réservés à la gestion du site (même fichier l.28 à 45).
- Droits de table : la migration `20260731172849_remote_schema.sql` l.198 à 209 accorde delete, insert, select, update à `anon`, `authenticated` et `service_role`. Aucune révocation pour `anon` trouvée dans le dépôt. `anon` n'a pas de ligne `employees`, donc la politique ne lui rend rien.
- `fait_le` : `timestamptz` (`20260728222338_creer_table_rappels.sql` l.15). `date_echeance` : `date`.

### 2.3 `audits_caisse`

- Politique en vigueur : `select_audits_caisse`, redéfinie par `20260914210000_mes_ecarts_caisse_projection_employe.sql` l.160 à 176 (elle remplace celle de `20260728140338` l.71 à 75). Condition : (site de l'appelant ET rôle manager ou gérant) OU (créateur ET site autorisé). **L'employé simple n'a plus aucun accès direct.**
- Aucune autre migration ne redéfinit cette politique SELECT. `20261125140000_rls_lot2_lectures_gestion_inventaire_lots.sql` l.121 ne retire que la politique de recette `recette_ci_site_test` sur cette table.
- Écriture : insert et update par la gestion du site (baseline l.1452 et l.1504, reprises par `20260728140338` l.76 à 80). Pas de politique DELETE dans le dépôt.
- Droits de table : `GRANT ALL` à `anon`, `authenticated`, `service_role` (baseline l.1620 à 1622), jamais révoqués dans le dépôt.
- `commentaire_le` : `timestamptz null` (`20260824121026_ajouter_commentaire_le_audits_caisse.sql` l.23). Aucune migration ne change son type.

### 2.4 `pointages`

- Politique en vigueur : `select_pointages`, `for select to authenticated`, `20260728140338` l.349 à 354. Condition : `employee_id = auth.uid()` (ses propres pointages) OU (gestion du site) OU (créateur ET site autorisé).
- L'employé simple ne lit donc que ses propres pointages, pas ceux des autres.
- Écriture : `insert_own_pointage`, redéfinie par `20260906020000_garde_ecriture_site.sql` l.34 à 41 (employé = lui-même et site = son site). Pas d'UPDATE ni de DELETE par politique.
- Droits de table : `GRANT ALL` à `anon`, `authenticated`, `service_role` (baseline l.1677 à 1679), non révoqués dans le dépôt.
- Types : `date` de type `date`, `heure` de type `time without time zone` (baseline l.889 et l.891).

### 2.5 `mission_completions`

- Politique en vigueur : `select_mission_completions`, `for select to public`, `20260728140338` l.253 à 258. Condition : `employee_id = auth.uid()` OU (gestion du site, par `site_id`) OU (créateur ET site autorisé). L'employé simple ne lit que ses propres validations.
- Écriture : insert par l'employé pour lui-même et sur son site (`20260906020000_garde_ecriture_site.sql` l.53 à 61) ; update des points par la gestion du site (`20260728140338` l.261 à 264, d'origine `20260728125948_mission_completions_ajustement_points.sql`). Pas de DELETE par politique.
- Droits de table : `GRANT ALL` à `anon`, `authenticated`, `service_role` (baseline l.1659 à 1661), non révoqués.
- La colonne `titre` (texte libre) est lue par la page avec `select('*')`. La page affiche donc tout ce que la table contient, y compris `ajuste_par` et `ajuste_le` (colonnes ajoutées par `20260728125948` l.16 à 17).

### 2.6 `employees`

- Politique en vigueur : `select_employees`, `for select to public`, `20260728140338` l.168 à 173. Condition : `id = auth.uid()` (sa propre ligne) OU (gestion du site) OU (créateur ET site autorisé).
- Aucun filtre sur `actif` : la gestion du site lit aussi les comptes désactivés. C'est la page qui ajoute `actif = true` (l.135). Lire les inactifs pour afficher leur nom (constat 4 de Guardian) ne demande donc aucun droit nouveau, selon le dépôt.
- Écriture : une politique INSERT pour la gestion du site (`20260801170529_add_insert_policy_employees_manager_gerant.sql` l.16 à 22).
- Droits de table : `GRANT ALL` à `anon`, `authenticated`, `service_role` (baseline l.1638 à 1640).
- La RLS ne masque pas les colonnes : toute ligne lisible l'est avec toutes ses colonnes. La page n'en demande que deux, mais un appelant gestion peut lire les autres.

## 3. Réponses aux questions de Guardian

### (a) Qui peut lire ces lignes, et sur quel périmètre

D'après le dépôt (politiques SELECT ci-dessus) :

| Table | Gérant | Manager | Créateur | Employé simple | `anon` |
|---|---|---|---|---|---|
| `journal_decisions` | son site | son site | sites `acces_createur_autorise` | **son site** (toutes les lignes) | rien |
| `rappels` | son site | son site | sites autorisés | **son site** (toutes les lignes) | rien |
| `audits_caisse` | son site | son site | sites autorisés | rien en direct | rien |
| `pointages` | son site | son site | sites autorisés | ses seules lignes | rien |
| `mission_completions` | son site | son site | sites autorisés | ses seules lignes | rien |
| `employees` | son site (actifs et inactifs) | son site | sites autorisés | sa seule ligne | rien |

Pour `anon` : les politiques de ces six tables s'appuient sur `auth.uid()`, `current_employee_site_id()` ou `je_suis_createur()`, qui valent NULL ou faux sans connexion ; les politiques de `journal_decisions`, `audits_caisse` et `pointages` sont de plus limitées au rôle `authenticated`. Le dépôt ne montre pourtant aucune révocation des droits de table de `anon` sur ces six tables (voir dette 3).

Le créateur lit un site seulement si `sites.acces_createur_autorise = true` pour ce site : ce n'est pas un droit global.

### (b) Un employé simple peut-il lire ces données par une autre voie que la page ?

Oui pour deux tables, et c'est la voie directe, sans page :

- `journal_decisions` et `rappels` : un employé simple connecté peut les interroger directement par l'API de la base sur son site (politiques 2.1 et 2.2, sans condition de rôle). La page Journal réserve l'écran à la gestion, la base ne le fait pas. Le Journal n'est donc protégé que par la page. D'autres écrans lisent déjà ces tables côté client : `NEXUS-Brief-v1.html`, `NEXUS-Centre-Intelligence-v1.html`, `NEXUS-Cockpit-v2.html`, `NEXUS-Capital-v1.html`, `NEXUS-Parametres-Rappels-v1.html`, `nexus-brief-donnees.js`, `nexus-app-donnees.js`, etc. (recherche de `from('journal_decisions')` et `from('rappels')` dans le dépôt). Je n'ai pas relevé quelle page est ouverte à quel rôle.

Pour les autres tables, l'employé simple n'a que ses propres lignes (`pointages`, `mission_completions`, `employees`) ou rien (`audits_caisse`). Il reste des voies indirectes vers `audits_caisse`, toutes bornées à l'appelant :

- `public.mes_ecarts_caisse()` : SECURITY DEFINER, redéfinie par `20260916210000_mes_ecarts_caisse_masque_le_provisoire.sql` l.53 à 75, filtre sur `auth.uid()` uniquement, droits `authenticated` et `service_role` (l.166 à 169). Elle rend à l'employé ses propres écarts, avec masquage du provisoire.
- `public.mes_regularisations()` : SECURITY DEFINER, `20261009120000_mes_regularisations_projection_employe.sql` l.60 à 71, filtre sur `auth.uid()`, droits l.177 à 180.
- `public.v_caisse_ecart_a_traiter` : vue passée en `security_invoker` par `20261125180000_rls_lot3_vues_security_invoker.sql` (l.1 à 4 de l'en-tête, `alter view` plus bas) : la RLS de `audits_caisse` s'applique, l'employé simple tombe à zéro ligne.
- `public.produits_mesurer_bons` et `public.produits_empreinte_etat` (SECURITY DEFINER, lisent `audits_caisse` par site) : leurs droits d'exécution sont retirés à `public`, `anon` et `authenticated` (`20261213100000_rp1d_bis_bons_jours_couverts.sql` l.90 à 94) ; seul `service_role` les exécute. Pas de voie pour l'employé simple, selon le dépôt.
- `public.stats_fondateur()` lit `journal_decisions` et `mission_completions` en agrégat, réservée au créateur (`je_suis_createur()` testé en tête, baseline l.456 à 463).

Je n'ai pas inventorié toutes les fonctions SECURITY DEFINER du dépôt qui touchent `pointages`, `employees` ou `mission_completions` : les fonctions de changement de quart et de prise de poste (`20261016090000_changement_de_quart_atomique.sql`, `20260916193000_prise_de_poste_ninvente_plus_la_fin.sql`) lisent `pointages` pour contrôler l'enchaînement, sans rendre de ligne à l'appelant d'après ce que j'ai lu ; je ne l'ai pas prouvé fonction par fonction. À vérifier par Guardian sur Test (paragraphe 6).

### (c) Rétention réelle de chaque table

Le dépôt n'établit aucune purge, aucune tâche planifiée et aucun déclencheur de suppression pour ces six tables :

- Les sept migrations qui planifient une tâche (`cron.schedule`) sont `20260731122041`, `20260803021549`, `20261126230000`, `20261130110000`, `20261130180000`, `20261221100000` et `20261222120000` ; aucune ne nomme l'une des six tables.
- Aucune politique DELETE n'existe sur `journal_decisions`, `audits_caisse`, `pointages`, `mission_completions` ni `employees` ; la RLS interdit donc leur suppression par l'API. Seule `rappels` a une politique DELETE pour la gestion du site (`20260728222338` l.42 à 45).
- Aucun déclencheur ne supprime de lignes de ces tables (les déclencheurs trouvés : normalisation des écarts, clôture de shift au départ, exigence de service au pointage ; aucun ne supprime).

Conclusion : pour `journal_decisions`, `audits_caisse`, `pointages`, `mission_completions` et `employees`, rien dans le dépôt n'établit une rétention bornée ; les lignes y sont conservées sans limite tant que personne ne les supprime avec un rôle qui contourne la RLS (propriétaire, `service_role`). Pour `rappels`, la gestion peut supprimer à la main. **La rétention réelle est "non établie par le dépôt"** : une purge faite hors bande ou un réglage de la base ne se verrait pas ici. Une limite de navigation de 90 jours dans la page serait une décision d'affichage, sans lien avec une rétention prouvée.

Un point de lecture : la table `journal_decisions_corrections` (`20261214180000_journal_decisions_corrections.sql`) garde la trace des corrections de l'historique, append-only ; elle n'est pas lue par la page.

### (d) Types exacts des colonnes d'horodatage

- `audits_caisse.commentaire_le` : `timestamptz` (`20260824121026_ajouter_commentaire_le_audits_caisse.sql` l.23, `add column if not exists commentaire_le timestamptz null`). Aucune migration ultérieure ne change son type.
- `rappels.fait_le` : `timestamptz` (`20260728222338_creer_table_rappels.sql` l.15). Aucune migration ultérieure ne change son type.

Conséquence pour la crainte de Guardian : les deux colonnes portent un fuseau, ce sont des instants. Une borne envoyée sans décalage (`...T00:00:00`, page l.190, 191, 200, 201) est interprétée par PostgreSQL dans le fuseau de la session de la connexion (réglage `TimeZone` du rôle, très probablement UTC pour l'API), pas dans celui de la station. Le dépôt ne fixe pas ce réglage de session (je n'ai pas trouvé d'`alter role ... set timezone` pour les rôles de l'API) : le fuseau effectif de la comparaison est non établi par le dépôt. La crainte est donc fondée sur le type : la bonne borne est un instant avec son décalage.

À côté, trois colonnes sont de vraies dates ou chaînes de jour, sans fuseau : `pointages.date`, `audits_caisse.date`, `mission_completions.date` (type `date`) et `journal_decisions.date` (type `text`). Pour elles, le "jour" est celui qui a été écrit par l'application au moment de l'enregistrement ; la page doit donc comparer avec le jour de la station, pas le jour UTC (constat 1 de Guardian). Le fuseau de la station existe en base : `sites.timezone` est lu par des fonctions du dépôt, par exemple `20261008120000_ecarts_versements_regularisation.sql` l.511, l.683 et l.833 (`now() at time zone s.timezone`).

## 4. Ce que le dépôt prouve, ce qu'il ne prouve pas

Prouvé par les fichiers (ordre des horodatages, dernière définition) : les politiques SELECT et leurs conditions, les types de `commentaire_le` et `fait_le`, l'absence de purge et de politique DELETE, les droits d'exécution des fonctions citées.

Non prouvé par les fichiers :

- l'état réel de la base : des politiques ou droits ont pu être changés hors bande ;
- les corps actuels de `current_employee_role()` et de `je_suis_createur()` sur la base ;
- le réglage de fuseau de session de l'API ;
- les droits de table de `anon` (la baseline accorde tout ; une révocation hors fichier est possible) ;
- l'absence de tâches planifiées créées dans la base sans fichier (le dépôt compte des migrations sans fichier connues par ailleurs) ;
- les corps de fonctions SECURITY DEFINER qui pourraient rendre des lignes de ces tables : je n'ai lu que celles citées.

## 5. Dettes vues (constat seulement, aucun changement proposé ici)

1. `journal_decisions` et `rappels` sont lisibles par tout compte connecté du site, sans condition de rôle (2.1, 2.2). La gestion seule est attendue par la page. Les décisions de la gestion et les rappels de la gestion sont donc lisibles par un employé simple qui interroge l'API directement.
2. `select_employees`, `select_pointages` et `select_mission_completions` sont écrites `to public` plutôt que `to authenticated` : sans effet tant que les fonctions d'aide rendent NULL pour `anon`, mais la protection repose sur ce seul comportement.
3. `GRANT ALL` à `anon` et `authenticated` sur les six tables à la baseline, sans révocation trouvée : la RLS est la seule barrière. Un droit `truncate` ou `delete` accordé est hors RLS pour `truncate`. À vérifier sur la base.
4. Fuseau : bornes sans décalage dans la page (déjà au constat 1 de Guardian) et `journal_decisions.date` en texte.
5. Pas de rétention établie pour cinq des six tables, donc pas de base pour une limite de navigation "égale à la rétention".

## 6. À mesurer par Guardian sur Test (rien n'est exécuté ici)

1. Politiques réelles : `pg_policy` pour les six tables (commande, rôles, expression), à comparer au paragraphe 2.
2. Lecture en tant qu'employé simple du site : `select` direct sur `journal_decisions` et `rappels` (attendu d'après le dépôt : des lignes) ; sur `audits_caisse` (attendu : zéro) ; sur `pointages`, `mission_completions`, `employees` (attendu : ses seules lignes).
3. Lecture en tant que gérant, manager et créateur (avec et sans `acces_createur_autorise`) sur les six tables : périmètre de site.
4. `anon` : les droits de table réels sur les six tables (`has_table_privilege`), et un `select` sans connexion.
5. Types de `audits_caisse.commentaire_le`, `rappels.fait_le` et de `journal_decisions.date` (`information_schema.columns`, à croiser avec `pg_attribute` : `information_schema` omet certains objets).
6. Réglage `TimeZone` de la session des rôles de l'API : comparer `select current_setting('TimeZone')` sous le rôle de l'API et le résultat d'un filtre `commentaire_le >= '2026-01-01T00:00:00'`.
7. Tâches planifiées de la base (`cron.job`) et déclencheurs réels sur ces six tables.
8. Les corps réels de `current_employee_role()`, `current_employee_site_id()` et `je_suis_createur()`.
9. Inventaire des fonctions SECURITY DEFINER qui lisent ces tables et les rendent à `authenticated`.
