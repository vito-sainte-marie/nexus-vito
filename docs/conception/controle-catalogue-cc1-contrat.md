# CONTROLE-CATALOGUE, CC-1 : contrat des RPC et des tables

Pour l'agent des pages (CC-3 mobile, CC-4 bureau). Migration : `supabase/migrations/20261222120000_controle_catalogue_base.sql`. Fiche : `docs/conception/controle-catalogue-audit-fiche.md` (sections 4 et 6.0). Rien n'a tourné en base à la rédaction de ce contrat : il décrit ce que la migration déclare, pas ce que Test a mesuré.

## Règles communes

- Les quatre RPC sont `SECURITY INVOKER`, `search_path` fixé, `authenticated` seul (jamais `anon`). Elles n'écrivent que dans les trois tables du contrôle catalogue.
- Appel : `rpc('controle_catalogue_...', { p_site, ... })`. Le site est **toujours** un paramètre (le créateur autorisé n'a pas de site propre).
- Erreurs : toutes en SQLSTATE `P0001`, le **code lisible est le début du message** avant « : ». Codes : `non_authentifie`, `droit_refuse`, `valeur_invalide`, `introuvable`, `transition_refusee`. Un 42501 ne devrait jamais sortir d'une RPC ; s'il sort, c'est un défaut à signaler.
- Droits : **bureau** = manager, gérant, créateur autorisé du site. **signaler** = bureau OU **le renfort du jour** : le compte qui a pris le poste de renfort aujourd'hui (service en cours, `shifts.role = 'renfort'`), lu par la fonction existante `dates_courtes_poste_du_jour()` (décision du gérant du 23/11 : `employees.role` n'est que le poste préféré et ne donne aucun droit de renfort). Une caissière ou un pompiste de fiche qui prend le renfort peut donc scanner ; un compte « renfort » de fiche sans service en cours est refusé ; un pompiste du jour est refusé ; la caissière du jour, même avec l'accès caissier ouvert, est refusée au lot 1. **gérant** = gérant et créateur autorisé seuls. Le droit est donc **lié au service du jour** : la page mobile doit prévoir le refus `droit_refuse` d'un compte sans service en cours et le dire en clair (« Prenez votre poste de renfort pour scanner »).
- Vocabulaire : « catégorie de l'import » (`categorie_import`) et « catégorie proposée » (`categorie_proposee`) sont deux champs distincts. Aucun libellé ne doit annoncer une correction faite dans Decenium : « correction déclarée appliquée » est la déclaration du gérant.

## Clé d'article (`cle_article`)

Texte fourni par le client, forme `gtin14:<14 chiffres>`, ou `code:<code lu tel quel>` (code non EAN), ou `nom:<désignation normalisée>` (produit sans code). 1 à 110 caractères après le préfixe. Le serveur ne calcule pas le `gtin14` : le client utilise le calcul existant du relevé (une seule voix). Elle sert au dédoublonnage ; ce n'est pas une clé de produit.

## `controle_catalogue_signaler`

`controle_catalogue_signaler(p_site text, p_tournee uuid, p_cas text, p_cle_article text, p_code_lu text, p_designation text, p_categorie_import text, p_categorie_proposee text, p_motif text) returns jsonb`

- `p_tournee` : un uuid généré par le client au début de la tournée de scan (conservé jusqu'à « Fin des scans »).
- `p_cas` : `A`, `B`, `C`, `D` ou `E` (cas du gérant, audit 6.0). A : observation seule, **aucune anomalie**. B, C, D, E : une anomalie par (site, type, `cle_article`).
- `p_code_lu` (1 à 48 caractères), `p_designation` (1 à 200), `p_categorie_import` (1 à 80), `p_motif` (1 à 200) : facultatifs (`null`).
- `p_categorie_proposee` : facultatif, **cas B ou C seulement**, différente de `p_categorie_import`. Pour D et E, `null`. **Source : posée par le serveur dans `identifier` de façon déterministe (D8 b), jamais par ressemblance de nom ; le client ne l'envoie que pour le cas C.** Le client ne propose une catégorie que si le code n'a vu qu'une seule autre catégorie que « Non classé » sur les imports du site et que la plus récente est « Non classé » ou différente ; sinon `null`. La même règle est rendue par `controle_catalogue_identifier` (section suivante) : une seule voix.
- Retour : `{ site, tournee, cas, cle_article, observation_id, observation_neuve (bool), deja_dans_tournee (bool), anomalie_id (uuid ou null), anomalie_neuve (bool), deja_signalee (bool), statut (texte ou null) }`.
  - Premier scan du produit dans la tournée : `observation_neuve = true`, `deja_dans_tournee = false`.
  - Second scan du même produit dans la tournée : `deja_dans_tournee = true`, aucune ligne de plus ; l'écran dit « déjà signalé dans cette tournée ».
  - `deja_signalee = true` : l'anomalie existait déjà (autre tournée, autre personne) ; `anomalie_neuve = false`, `statut` = son statut courant.
  - Cas A : `anomalie_id = null`, `statut = null`.
- Erreurs : `non_authentifie`, `droit_refuse` (rôle hors signaler, ou autre site), `valeur_invalide` (cas inconnu, clé mal formée, longueurs, proposition hors B ou C ou égale à la catégorie de l'import).

## `controle_catalogue_changer_statut`

`controle_catalogue_changer_statut(p_site text, p_anomalie uuid, p_statut text, p_note text default null) returns jsonb`

- `p_statut` : `proposition_a_examiner` (niveau bureau), `correction_approuvee` et `correction_declaree_appliquee` (**gérant et créateur autorisé seuls ; le manager reçoit `droit_refuse`**). `detecte` ne se pose jamais depuis le client (`valeur_invalide`).
- Ordre : detecte, puis proposition (facultative), puis approuvée, puis déclarée appliquée. Une déclaration sans approbation : `transition_refusee`.
- Idempotent : poser deux fois le même statut rend `deja = true` sans erreur.
- Retour : `{ site, anomalie_id, statut, deja }`. Erreurs : `non_authentifie`, `droit_refuse`, `valeur_invalide`, `introuvable` (anomalie d'un autre site ou inconnue), `transition_refusee`.

## `controle_catalogue_lister`

`controle_catalogue_lister(p_site text, p_statut text default null, p_type text default null) returns jsonb` (bureau)

- Filtres facultatifs : `p_statut` parmi les quatre statuts, `p_type` parmi `B`, `C`, `D`, `E`.
- Retour : `{ site, statut, type, total, tronque, anomalies: [ { id, type, cle_article, code_lu, designation, categorie_import, categorie_proposee, motif, cree_le, statut, statut_le, observations } ] }`. Tri : plus récentes d'abord ; 500 au plus (`tronque = true` au-delà). `statut` est le statut courant, **calculé ici**, jamais par la page. `observations` : nombre de scans de ce produit sur le site (sans quantité).
- Erreurs : `non_authentifie`, `droit_refuse` (renfort, caissier, autres), `valeur_invalide`.
- « Doublon possible » n'est pas rendu par ce lot : ce n'est pas un type d'anomalie de scan.

## `controle_catalogue_tournee`

`controle_catalogue_tournee(p_site text, p_tournee uuid) returns jsonb` (signaler)

- Retour : `{ site, tournee, observations, anomalies, par_cas: { A, B, C, D, E } }` (nombres). C'est le « compteur de la tournée » : aucun écran de plus. Le renfort ne voit que ses propres observations ; le bureau voit toute la tournée du site.
- Erreurs : `non_authentifie`, `droit_refuse`, `valeur_invalide` (tournée absente).

## Tables (lecture directe déconseillée, passer par les RPC)

`catalogue_observations` (un fait de scan par produit et par tournée, **aucune quantité**), `catalogue_anomalies` (une par site, type, clé), `catalogue_anomalie_evenements` (statuts, ajout seul). Aucune politique update ni delete. Conservation 90 jours (purge pg_cron `nexus_purge_controle_catalogue`).

## Ce que le contrat ne couvre pas

Les cas F et G, « vérifiée par import » et la catégorie « doublon possible » (lots 2 et 3). Le calcul de `gtin14` et l'identification d'un code lu contre le catalogue (CC-2 et CC-3, côté lecture). Aucune mesure en base à cette heure.

## `controle_catalogue_identifier` (migration `20261222130000`, lecture du catalogue pour le scan)

`controle_catalogue_identifier(p_site text, p_requete text, p_limite integer default 20) returns jsonb`

- **Droit : le même que `signaler`** (bureau ou renfort du jour). **C'est le seul `SECURITY DEFINER` du lot** (lecture seule de `products`). Raison : `gtin14(text)` est fermé à `authenticated` ; une fonction INVOKER ne pourrait pas l'appeler, et ouvrir une politique de lecture sur `products` ou `gtin14` serait plus large. Le droit et le site sont vérifiés **avant** toute lecture, le filtre de site est dans la requête, la limite est bornée à 50, aucune écriture, aucune colonne de prix, de stock, de marge ou de quantité.
- `p_requete` : de 2 à 80 caractères. Un code (GTIN ou EAN valide) est cherché par code ; sinon la requête est une **sous-chaîne de désignation** saisie par la personne, **sans aucun score de ressemblance**.
- Retour : `{ site, articles: [ { libelle, ean, par_rattachement, categorie_import, categories_vues, categorie_proposee } ] }` (six clés par article, rien d'autre).
  - `par_rattachement` : `true` si le code lu est un code secondaire rattaché à l'article principal par un manager ou le gérant (Dates courtes) (`dates_courtes_correspondances`, « même produit que… »). Ce n'est **pas une anomalie** : le produit est reconnu (cas A, ou B et C selon la catégorie de l'article principal), avec l'article principal. Le serveur résout le code **par la fonction existante `dates_courtes_resolution`** (jusqu'à 20 maillons, rattachements annulés ignorés, site du paramètre) avant de lire `products` ; il ne la recopie pas et n'écrit jamais dans cette table. **Le lot 1 ne crée aucun rattachement** : il se pose par le geste existant de Dates courtes. Un code ni rattaché ni connu rend `articles: []` : cas D.
  - `categorie_import` : la catégorie de l'import la plus récente (peut être « Non classé » ou `null`).
  - `categories_vues` : les catégories distinctes vues pour cet article sur les imports du site, hors vides (« Non classé » y figure s'il a été vu).
  - Une ligne par article, période la plus récente. Plusieurs lignes pour un même code seulement s'il y a plusieurs articles distincts **dans la même période** (cas E). Des périodes qui se recouvrent ou un libellé renommé d'une période à l'autre ne créent pas de doublon.
  - `categorie_proposee` : posée par le serveur **seulement** si le code n'a vu qu'**une seule** catégorie autre que « Non classé » et que la plus récente est « Non classé », vide ou différente de cette catégorie ; sinon `null`. Règle déterministe (D8 b), **jamais par ressemblance de nom**.
- Erreurs P0001 : `non_authentifie`, `droit_refuse` (rôle, service du jour ou site), `valeur_invalide` (requête vide, d'un caractère, de plus de 80).
- **Cas A à E à partir de ce retour** (règle du gérant et de la décision D11, validée par Guardian le 21/12 ; **le serveur ne change pas, seule la règle du client change**) :
  - **C** : produit reconnu dont `categorie_import` est vide ou « Non classé », **quoi qu'il en soit de `categories_vues`** (un article « Non classé » dont `categories_vues` compte plusieurs catégories est donc **C**, pas B). La catégorie existante proposée est la `categorie_proposee` de ce retour **si le serveur en rend une**, sinon aucune proposition. C'est la définition du gérant (« sans catégorie, catégorie existante proposée si possible »).
  - **B** : `categorie_import` est une catégorie réelle, mais **une autre catégorie réelle** (ni vide, ni « Non classé », ni la catégorie de l'import) figure dans `categories_vues`. **Aucune proposition** : le client envoie `p_categorie_proposee = null` pour B. Motif : « Le même code porte plusieurs catégories dans les imports. »
  - **A** : produit reconnu, catégorie réelle, aucune autre catégorie réelle vue.
  - **D** : code inconnu. **E** : plusieurs articles pour le code.
  - La `categorie_proposee` à passer à `controle_catalogue_signaler` n'est celle de ce retour que pour **C** ; pour B, D et E, `null`.
- Hors portée : il n'y a **pas d'historique au-delà des imports du site** ; un classement fautif constant sur tous les imports reste invisible.

### Recherche par désignation : la clé est l'article (correctif de la mesure de Test)
Hors code, la ligne rendue est **un article** (libellé normalisé et code), jamais le code seul : deux articles de même code dans la même période restent deux lignes, le cas E reste visible quand on cherche par nom. Mesure de Test : cas 3l.

### Dette préexistante, hors du lot
`current_employee_role()`, `current_employee_site_id()` et `je_suis_createur()` sont exécutables par `anon` sur Test (ACL préexistante) ; elles rendent nul pour `anon`. Le lot ne touche pas à leurs ACL. Le script de Test limite leur attendu à `authenticated` et exige `anon` refusé pour toutes les fonctions du lot et pour `dates_courtes_poste_du_jour()`.
