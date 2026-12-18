# STOCK-RAPPROCHEMENT-2 : fiche de conception

Statut : fiche de conception, aucune ligne de code ni migration exécutable dans ce tour.
Source : demande de Guardian (commentaire 7854585725 du 18/12), règle de date proposée en 7854620873, précisions du gérant relayées en 7854806268 (amorçage retiré, lien d'un pour un dans le cas courant, règle de date à confirmer).
Nature des constats : lecture d'agent sur banc, à partir du dépôt à `origin/production` (93d30239). Aucune base n'a été lue, aucun outil Supabase n'a servi, aucune donnée réelle n'est citée.
Site : « le site pilote ». Aucun identifiant réel de site, de produit ou d'article n'est écrit dans cette fiche ; les exemples utilisent « Article X - NNNP » et « Article X - MMMP ».

## 0. Le problème en une phrase

STOCK-RAPPROCHEMENT (#669, #670, en Production à 93d30239) rapproche un produit suivi de son stock théorique importé par code-barres, puis par code-barres des ventes, puis par nom identique. Un produit suivi **sans code-barres** dont aucun article de l'export ne porte exactement la même désignation reste sans stock importé. Sur le site pilote, plusieurs de ces produits correspondent pourtant à un ou deux articles de l'export, sous un autre nom. Le gérant veut pouvoir dire, à la main et produit par produit : « ce produit, c'est cet article » (cas courant), ou plus rarement « ce produit, c'est la somme de ces deux articles qui ne diffèrent que par le conditionnement ».

Trois décisions du gérant cadrent la fiche (7854806268) :

- **Aucun amorçage, aucun rapprochement par ressemblance de nom.** Un article au nom voisin est souvent un autre article. Les liens se saisissent uniquement à la main, dans l'écran prévu. Sans lien, le produit reste sans stock importé, comme aujourd'hui.
- **Le modèle reste « plusieurs articles par produit »**, mais seuls deux produits regroupent deux articles ; tous les autres liens seront d'un pour un. L'écran traite donc le cas courant en une action : choisir un article.
- **La règle de date reste à confirmer** par le gérant (§2.3).

## 1. État actuel

### 1.1 Le moteur

`nexus_stock_lire_etat_donnees` est réécrite par supabase/migrations/20261219120000_stock_rapprochement.sql (149 lignes) :

- l.34 : `lock_timeout` de 3 s ; l.36-44 : `security definer`, `search_path=public`, `row_security=off`, `statement_timeout` de 8 s.
- l.45-48 : CTE `produits`, filtrée sur `p.site=p_site`, code-barres brut.
- l.65-69 : sélection `base` ; l.67 : `coalesce(sa.quantite_theorique, sn.quantite_theorique) imp_stock`, de même pour `imp_le` et `imp_id` ; l.68 : `case` qui produit `rapprochement` (`code_barres`, `ambigu` si `cv.nb_noms>1`, `code_barres_ventes`, `nom`, `aucun`).
- l.74-79 : `lateral sa`, relevé de même code-barres nettoyé.
- l.80-92 : `lateral cv`, articles vendus sous le même code-barres sur le même site ; `nb_noms` vaut 0 pour un produit sans code-barres.
- l.93-98 : `lateral sn`, gardé par `sa.id is null and cv.nb_noms<=1`, égalité `produits_norm_nom(article)` avec `cv.nom` ou avec la désignation.
- l.99-104 : `lateral ss`, dernier relevé manuel ; l.105-114 : `theo` vaut le relevé manuel s'il est plus récent que l'import, sinon l'import, et `theo_source` le dit.
- l.116-134 : `jsonb_build_object` d'environ 35 clés, dont `'stock_theorique_import_id', imp_id` et `'rapprochement', rapprochement` (l.131).
- l.136-145 : index I4 `idx_stock_releves_site_article_norm_nom` sur `(site, produits_norm_nom(article))` ; I2 retiré (l.139) ; I5 sur `products` (l.143).
- l.147-149 : `revoke` à `public`, `anon`, `authenticated`.
- Retour : supabase/retours/20261219120000_retour_stock_rapprochement.sql.

`produits_norm_nom` (supabase/migrations/20261201100000_produits_s2.sql:136-140) retire les espaces de bord et réduit les espaces multiples ; elle est sensible à la casse et `immutable`. C'est l'égalité qu'utilisera le lien, pour profiter de I4.

### 1.2 La publication de l'export

`import_publier_stock` (supabase/migrations/20260821223005_import_publier_stock_exclure_identiques.sql:15-51) :

- l.34 : `releve_le = date_releve::timestamptz + now()::time`. Le transtypage dépend du fuseau de la session : deux relevés d'un même export portent la même date, mais l'heure est celle de la publication.
- l.36 : la quantité est un `coalesce` numérique, **sans facteur** de conditionnement.
- l.39 : les lignes `rejetee`, `doublon_fichier` et `connue_identique` ne sont pas publiées. Un second import du même jour ne publie donc que les articles qui ont changé.

Les relevés connus sont chargés sur une fenêtre d'un jour UTC (nexus-import-donnees.js:136-149) ; la classification est dans nexus-import-moteur.js:148-152 et :192-226. Les alias (nexus-import-donnees.js:100-116) s'appliquent avant l'écriture : l'article stocké est le nom après alias. Lecture du fichier : NEXUS-Import-v1.html:1002-1017.

### 1.3 Le facteur de conditionnement

La colonne `facteur_conditionnement` existe sur `inventaire_zone_produit` (20260831131315:8-36). Un déclencheur (20260831141635:8-61) la renseigne à partir d'un suffixe de désignation de la forme `([0-9]{1,3})\s*P$`. Un produit **sans code-barres** peut donc porter un facteur non nul : « Article X - 12P » reçoit 12.

Le facteur n'apparaît nulle part sur le chemin du stock théorique : 0 occurrence dans la migration du moteur, ni dans nexus-reappro-stock-v1.js, nexus-conseiller-stock-v3.js, nexus-stock-moteur.js, nexus-cockpit-stock-v3.js, nexus-scanner-stock-v3.js, nexus-radar-stock-v3.js, nexus-produits-mesure.js et nexus-stock.js. Il ne sert qu'aux modules d'inventaire (nexus-inventaire-cigarettes-conditionnement-v1.js, nexus-inventaire-stock-controle-cible-v2.js, NEXUS-Stock-Localise-v1.html, modules de réassort cigarettes v1 à v3, transferts internes, fluidité, réassort boutique, conditionnement du stock localisé). La chaîne de valeur est : import, `import_publier_stock` l.36, `quantite_theorique`, l.67 `imp_stock`, l.111 `theo`, l.118 JSON. Aucun maillon ne multiplie : le lien ne doit pas commencer.

### 1.4 Les tables voisines

- `inventaire_zone_produit` (20260802144918:37-52) : `id uuid` clé primaire, `site` non nul référençant `sites(site_id)`, `designation` non nulle, `code_barres` nullable, `unique(site, designation)`. Politiques l.150-155 : lecture par site, écriture `for all` par le manager ou le gérant du site.
- `stock_releves` : table à la ligne de base l.1010-1021 ; `GRANT ALL` à `anon`, `authenticated`, `service_role` (l.1707-1709). Politique de lecture `select_gestion_stock_releves` (20261125140000_rls_lot2_lectures_gestion_inventaire_lots.sql:77-81) : manager ou gérant du site, ou créateur si `sites.acces_createur_autorise`.
- Index de `stock_releves` : `idx_stock_releves_lookup (site, article, releve_le)` (ligne de base vers l.1341), deux index de 20260831134402:8-9 (clé `lower(btrim(article))` partielle sur `quantite_theorique is not null`, et code-barres), I4. Aucun index ne commence par `(site, releve_le)`.
- Garde multisite a3 (20261217120000_multisite_a3_defauts_site.sql) : `nexus_garde_site_ligne` (l.48) refuse un site nul (23502, l.64) et un utilisateur d'un autre site (42501, l.91) ; la boucle l.184-188 pose `zz_nexus_site_garde` et lève une erreur si le total n'est pas 54 (l.192), ce que test_multisite_a3_defauts_site_20261217.js vérifie (R1).

## 2. Le modèle et le moteur

### 2.1 Table de correspondance `stock_rapprochement_articles`

Texte seul, non exécutable.

```sql
-- TEXTE SEUL, NON EXÉCUTABLE
create table public.stock_rapprochement_articles (
  id          uuid primary key default gen_random_uuid(),
  site        text not null references public.sites(site_id),
  produit_id  uuid not null references public.inventaire_zone_produit(id) on delete cascade,
  article     text not null check (public.produits_norm_nom(article) <> ''),
  cree_par    uuid,                       -- employé saisissant, renseigné par l'écran
  cree_le     timestamptz not null default now()
);
create unique index ux_stock_rapprochement_articles_site_article
  on public.stock_rapprochement_articles (site, public.produits_norm_nom(article));
create index idx_stock_rapprochement_articles_site_produit
  on public.stock_rapprochement_articles (site, produit_id);
```

- **Pas de mise à jour** : un lien se retire et se recrée. L'historique vit dans `inventaire_audit_log`.
- **Pas de colonne `origine`** : sans amorçage, tout lien vient de l'écran.
- **Unicité (A2)** : un article de l'export est lié à au plus un produit du site. C'est ce qui empêche de compter deux fois le même stock.
- **Cohérence de site** : une clé étrangère composite exigerait `unique(id, site)` sur `inventaire_zone_produit`, table existante ; je l'écarte. Un déclencheur `before insert` (sécurité invoker, `search_path` fixé) vérifie que le produit appartient à `new.site` et qu'il n'a pas de code-barres (A3).
- **Garde multisite** : la nouvelle table reçoit son propre `create trigger zz_nexus_site_garde ... execute function public.nexus_garde_site_ligne('site')`, dans la nouvelle migration, **hors** de la boucle a3. Le total de 54 de 20261217120000:192 et de son épreuve R1 ne bouge pas.
- **RLS** : lecture par le manager ou le gérant du site, et par le créateur autorisé, comme `stock_releves` ; insertion et suppression par le gérant du site seulement (A4) ; aucune politique de mise à jour.
- **Privilèges** : `revoke all ... from public, anon, authenticated`, puis `grant select, insert, delete ... to authenticated`. `TRUNCATE` reste donc fermé, sur le modèle de 20261016230000_creer_carburant_index_releves_piste.sql:403-411. La dette globale `TRUNCATE` (NEXUS-Data-Dictionary-v2.md §10.9, l.899) n'est pas traitée ici.

### 2.2 Branche du moteur

Ordre exigé : après `sa` (code-barres) et `cv` (code-barres des ventes), avant `sn` (nom). Texte seul, non exécutable.

```sql
-- TEXTE SEUL, NON EXÉCUTABLE
with dernier_export as materialized (
  select (date_trunc('day', max(s.releve_le) at time zone 'UTC')) at time zone 'UTC' as debut
  from public.stock_releves s
  where s.site = p_site and s.quantite_theorique is not null
)
...
left join lateral (
  select count(*)                                   as nb_liens,
         count(r.id)                                as nb_presents,
         sum(r.quantite_theorique)                  as somme,          -- aucun facteur
         max(r.releve_le)                           as releve_le,
         (array_agg(r.id order by r.releve_le desc, r.importe_le desc)
            filter (where r.id is not null))[1]     as releve_id
  from public.stock_rapprochement_articles a
  cross join dernier_export d
  left join lateral (
    select s.id, s.quantite_theorique, s.releve_le, s.importe_le
    from public.stock_releves s
    where s.site = p_site
      and public.produits_norm_nom(s.article) = public.produits_norm_nom(a.article)
      and s.quantite_theorique is not null
      and s.releve_le >= d.debut and s.releve_le < d.debut + interval '1 day'
    order by s.releve_le desc, s.importe_le desc
    limit 1
  ) r on true
  where nullif(btrim(p.code_barres), '') is null
    and a.site = p_site
    and a.produit_id = p.produit_id
) sl on true
```

Puis, dans `base` :

- `sn` reçoit la condition supplémentaire `and coalesce(sl.nb_liens, 0) = 0` : un produit lié ne retombe jamais sur le nom.
- `imp_stock = coalesce(sa.quantite_theorique, case when sl.nb_presents > 0 then sl.somme end, sn.quantite_theorique)` ; de même `imp_le` (avec `sl.releve_le`) et `imp_id` (avec `sl.releve_id`, le relevé présent le plus récent, ce qui garde vraie l'épreuve de test_stock_rapprochement_volume_20261219.js:244 : `stock_theorique_import_id` est un relevé du même site).
- `rapprochement` : après les branches `code_barres`, `ambigu` et `code_barres_ventes`, `liste_articles` si `sl.nb_presents > 0`, `liste_absente` si `sl.nb_liens > 0`, puis `nom`, puis `aucun`.
- Clés nouvelles, ajoutées **seulement si `sl.nb_liens > 0`** (concaténation `||` d'un objet conditionnel) : `articles_lies_nb`, `articles_lies_presents`, `articles_lies_absents` (liste des noms absents), `dernier_export_le`. Pour un produit sans lien, l'objet JSON est identique, clé par clé, à celui de 20261219120000.
- L'égalité utilise exactement l'expression de I4 ; aucune comparaison partielle, aucun motif.

**Unité.** La somme est celle des `quantite_theorique` publiées, telles qu'importées, sans `facteur_conditionnement`. Si « Article X - NNNP » et « Article X - MMMP » sont liés au même produit, le moteur additionne leurs deux quantités, et le suffixe ne multiplie rien. Si le gérant veut un jour compter en unités, ce sera un autre lot (§9).

### 2.3 Règle de date (à confirmer par le gérant)

Proposition de 7854620873, **toujours à confirmer** :

- Référence : le jour UTC du dernier relevé importé du site (`max(releve_le)` où `quantite_theorique is not null`), calculé une seule fois (CTE `materialized`).
- Fenêtre : ce jour, de `debut` inclus à `debut + 1 jour` exclu.
- Pour chaque article lié : son relevé le plus récent dans la fenêtre. Somme des articles présents ; les absents sont signalés, ils ne bloquent pas.
- Aucun article présent : `liste_absente`, pas de stock importé, pas de repli sur le nom.

Variantes écartées, avec la raison :

- **Horodatage exact du dernier export** : un second import du même jour ne publie que les lignes changées (20260821223005:39) ; les articles inchangés disparaîtraient.
- **Exiger la même date pour tous les articles liés** : le produit ne s'afficherait presque jamais, puisque les articles d'un même produit ne sont pas toujours tous dans le même export.
- **Dernier relevé de chaque article, quelle que soit sa date** : on additionnerait un stock d'aujourd'hui et un stock ancien d'un article sorti de l'export. C'est le mutant M1.

Variante à arbitrer (A1) : prendre comme référence le dernier lot `stock_theorique` publié dans `import_batches` (par `date_releve`). Plus exact sur le sens métier, mais cela fait entrer une table de plus dans une fonction `security definer`.

Risque connu : un export daté dans le futur détournerait la référence. L'import ne le refuse pas aujourd'hui ; la fiche le signale sans le traiter.

## 3. Valeurs de `rapprochement`

| Valeur | Condition | Stock importé |
|---|---|---|
| `code_barres` | relevé de même code-barres | ce relevé |
| `ambigu` | le code-barres mène à plusieurs articles vendus | aucun |
| `code_barres_ventes` | article vendu sous ce code-barres, relevé à ce nom | ce relevé |
| `liste_articles` (nouveau) | produit sans code-barres, au moins un article lié présent dans le dernier export | somme des présents |
| `liste_absente` (nouveau) | produit sans code-barres, des liens, aucun présent | aucun |
| `nom` | désignation identique, produit non lié | ce relevé |
| `aucun` | rien de ce qui précède | aucun |

Vocabulaire proposé pour l'écran (A5), à poser dans nexus-vocabulaire.js : « Stock de l'export (articles liés) » et « Articles liés absents du dernier export ». Aucun module JS ne lit encore la clé `rapprochement` ; l'agent de page ajoute l'étiquette `ambigu` en parallèle (§6).

## 4. Index

### 4.1 Ce qui existe

I4 `(site, produits_norm_nom(article))` sert l'égalité du lien. Aucun index ne sert `max(releve_le)` par site.

### 4.2 Proposition

- I6 : `create index ... on stock_releves (site, releve_le desc) where quantite_theorique is not null`, seulement si la mesure le justifie.
- Les deux index de la table de correspondance (§2.1), sur une table de quelques dizaines de lignes.

### 4.3 Protocole de mesure pour Guardian (je ne mesure rien)

1. Sur Test, avant migration : `explain (analyze, buffers)` de `select max(releve_le) from stock_releves where site = <site pilote> and quantite_theorique is not null`, trois exécutions, la médiane.
2. Même mesure après pose de I6 dans une transaction annulée.
3. Appel complet de `nexus_stock_lire_etat_donnees` pour le site pilote avant et après la migration, trois exécutions, médiane et maximum, avec 0, 1 et 2 liens saisis.
4. Seuil : I6 n'est gardé que si le gain dépasse le bruit et si l'appel complet reste sous le `statement_timeout` de 8 s avec une marge confortable. Sinon on retire I6 de la migration avant Production.

## 5. Épreuves et mutants (règle 12.10)

Règle 12.10 de docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md:368 : chaque épreuve doit rougir sur son mutant, et chaque mutant est nommé.

### 5.1 Épreuve statique (Node, dans la suite)

Fichier prévu : `test_stock_rapprochement_articles_20261220.js` (nom à ajuster à la date de la migration).

- S1 : la migration crée `stock_rapprochement_articles` avec l'unicité `(site, produits_norm_nom(article))`, le déclencheur de cohérence de site, le déclencheur `zz_nexus_site_garde` hors boucle, aucune politique `update`, et `revoke ... from public, anon, authenticated`.
- S2 : la fonction réécrite garde `security definer`, `search_path=public`, `row_security=off`, `statement_timeout` ; `sl` apparaît après `cv` et avant `sn` ; `sn` porte `coalesce(sl.nb_liens,0)=0`.
- S3 : **aucune logique de ressemblance de nom.** Dans la migration, dans le module pur de l'écran et dans le code de saisie de l'écran : aucune occurrence de `ilike`, `like '%`, `similarity`, `word_similarity`, `levenshtein`, `soundex`, `difference(`, `pg_trgm`, `%>`, `<%`, ni de motif `%...%` passé à PostgREST. Le texte est lu commentaires retirés, pour qu'une mention en commentaire ne masque ni ne déclenche rien.
- S4 : aucune occurrence de `facteur` dans la migration et dans le module pur.
- S5 : la page charge nexus-vocabulaire.js et n'appelle pas `.from('sites')` (garde de colonnes test_sites_colonnes_lues_20261220.js et outils/schema-sites.js).

### 5.2 Épreuves sur banc (Test, transaction annulée)

Données fictives seulement, toutes créées dans la transaction, puis `rollback`. Le produit P1 n'a pas de code-barres ; « Article X - NNNP » et « Article X - MMMP » sont deux articles de l'export.

| Épreuve | Mise en place | Attendu |
|---|---|---|
| E1 un pour un | P1 lié à un seul article présent | `rapprochement = liste_articles`, stock = sa quantité, `stock_theorique_import_id` = ce relevé |
| E2 somme de deux articles | P1 lié aux deux articles, tous deux présents le dernier jour | stock = somme exacte |
| E3 absent ne bloque pas | P1 lié aux deux, un seul présent le dernier jour | stock = quantité du présent, `articles_lies_absents` nomme l'autre |
| E4 aucun présent | P1 lié aux deux, aucun présent le dernier jour | `liste_absente`, pas de stock importé, pas de repli `nom` même si la désignation coïncide |
| E5 article d'un autre site | même nom d'article publié sur un second site fictif, plus récent | ignoré ; la référence de date est celle du site |
| E6 code-barres prioritaire | P2 avec code-barres et un lien forcé (déclencheur désactivé dans la transaction) | `code_barres` ou `code_barres_ventes`, la liste n'est jamais lue |
| E7 pas de multiplication | P1 désigné « Article X - 12P » (facteur 12), lié à un article de quantité q | stock = q |
| E8 JSON inchangé sans lien | tous les produits sans lien, avant et après migration | objets JSON identiques clé par clé |
| E9 unicité | deux liens du même article sur deux produits du site | refus 23505 |
| E10 cohérence de site | lien vers un produit d'un autre site | refus |
| E11 droits | `anon` : 0 ligne et refus d'écriture ; employé non gérant : refus d'insertion ; `truncate` refusé à `authenticated` | conforme |
| E12 date | un article présent la veille du dernier jour seulement | compté absent |

Mutants (chacun doit rougir au moins une épreuve) :

| Mutant | Rougit |
|---|---|
| M1 somme qui inclut un ancien relevé d'un article absent (fenêtre retirée) | E3, E12 |
| M2 dernier export d'un autre site (`p_site` retiré de `dernier_export`) | E5 |
| M3 liste prioritaire sur le code-barres (`sl` placé avant `sa`) | E6 |
| M4 multiplication par le facteur | E7 |
| M5 repli `nom` quand la liste est absente | E4 |
| M6 clés nouvelles toujours émises | E8 |
| M7 `ilike` dans la saisie ou la fonction | S3 |
| M8 présélection par ressemblance à la désignation dans le module de l'écran | S3 |
| M9 unicité retirée | E9 |

## 6. Consommateurs et points de contact

- nexus-stock-moteur.js:69-88 lit `stock_theorique*` ; `normaliserEtat` recopie `...etat`, les clés nouvelles passent sans effet.
- nexus-reappro-stock-v1.js : l.88-91 rapproche les ventes par `code_barres` ou `designation_exacte` ; l.109-127, l.135, l.138-151, l.153-172 lisent le stock. Point de contact seulement : le lien ne touche pas au rapprochement des ventes (§9).
- nexus-conseiller-stock-v3.js:79-99 : point de contact pour la carte regroupée A7.
- nexus-vocabulaire.js : nouvelle section pour l'écran de liens.

L'agent de page travaille en parallèle sur l'incrément « écran » de STOCK-RAPPROCHEMENT (carte regroupée A7, étiquette `ambigu`). Cette fiche ne touche pas ses fichiers ; elle note seulement que `liste_articles` et `liste_absente` lui demanderont deux libellés de plus, après sa livraison.

## 7. L'écran de saisie

Emplacement proposé (A6) : NEXUS-Parametres-Inventaire-v1.html, onglet « Produits » (ONGLETS l.2474-2484, barre l.2493), dans la fiche du produit (ouvrirFormulaireProfil l.952, enregistrerProfilProduit l.1004). La page est déjà réservée à la gestion (`nexusRequireGestion`, l.2950-2955 ; `nexusRequireProfessional`, l.2958) et lit le site de l'employé.

Le bloc « Article de l'export » n'apparaît que pour un produit **sans code-barres**.

**Cas courant, une action.** Le bloc affiche un bouton principal « Choisir l'article ». Il ouvre la liste des articles du dernier export du site ; un clic sur un article crée le lien et ferme la liste. Le bloc affiche alors l'article lié et sa quantité du dernier export.

**Cas rare, action secondaire explicite.** Une fois un article lié, un lien discret « Ajouter un second article » rouvre la même liste. Il n'est jamais proposé avant le premier lien. Chaque article lié a son « Retirer le lien ».

**Source de la liste.** Les articles du dernier jour d'export du site, lus dans `stock_releves` avec les droits existants (politique `select_gestion_stock_releves`), sans RPC ni privilège nouveau. Le jour est calculé côté client à partir du `releve_le` le plus récent. Lecture paginée par `.range` (plafond PostgREST de 1000 lignes), dédoublonnée par nom normalisé, triée par ordre alphabétique.

**Recherche.** Un champ filtre la liste déjà chargée par sous-chaîne, côté client, sur ce que tape le gérant. Pas d'`ilike` côté serveur, pas de tri par ressemblance avec la désignation du produit, aucune présélection, aucune suggestion. La recherche existante `rechercherCatalogue` (l.429-445, `.ilike('article', ...)`) est exactement ce que cet écran ne reprend pas.

**États.**

- Chargement : « Chargement des articles du dernier export… ».
- Vide : « Aucun article dans le dernier export de ce site. »
- Erreur de lecture : message lisible, bouton « Réessayer ».
- Article déjà lié à un autre produit (refus 23505) : « Cet article est déjà lié au produit … » avec le nom du produit, pas de lien créé.
- Écriture : `insert` et `delete` suivis de `.select('id')` ; si aucune ligne n'est touchée, message d'échec. Les mises à jour muettes de la page (l.544-563, `.update().eq('id')` sans `.select()`) ne servent pas de modèle.
- Trace : une ligne dans `inventaire_audit_log`, comme l'ajout de produit (l.479-482).

**Code.** Les fonctions pures (calcul du jour, dédoublonnage, filtre) vivent dans un module nouveau, par exemple `nexus-stock-liens-articles.js`, pour que l'épreuve S3 puisse le lire. Les libellés vont dans nexus-vocabulaire.js, que la page devra charger (0 occurrence aujourd'hui). Relecture visuelle par Guardian avant Production.

## 8. Qualification, ordre, retour

### 8.1 Qualification

Table nouvelle et changement de comportement du moteur : lot de migration avec épreuves sur banc, mesure Guardian sur Test, GO explicite avant Production. Aucun GRANT ni GO Production implicite.

### 8.2 Ordre et incréments

1. **Base** : migration (table, déclencheurs, RLS, privilèges, fonction réécrite, I6 si la mesure le retient), fichier de retour, épreuve statique, script de banc. Le timestamp de migration est postérieur à 20261219120000 (garde d'ordre #70).
2. **Mesure et Test** : Guardian applique sur Test, exécute le banc et le protocole §4.3 ; puis Production sur GO.
3. **Écran** : après la livraison de l'agent de page, pour éviter tout conflit sur nexus-vocabulaire.js.
4. **Saisie** : le gérant saisit ses liens, produit par produit. Il n'y a ni amorçage ni import de liens.

Migration avant code : sans lien saisi, la fonction réécrite rend le même JSON qu'avant (E8). L'écran n'arrive qu'une fois la table en place.

### 8.3 Ce que l'ajout d'une migration rougira

Les épreuves de manifeste et d'empreinte qui listent les migrations, et le décompte de migrations attendu ; à mettre à jour dans la même PR. La garde a3 (54) ne bouge pas, puisque le déclencheur de la nouvelle table est posé hors de la boucle.

### 8.4 Retour arrière

Fichier `supabase/retours/<horodatage>_retour_stock_rapprochement_articles.sql` : remettre la fonction de 20261219120000 telle quelle, `drop table stock_rapprochement_articles` (les liens saisis sont perdus ; les exporter avant si le gérant en a saisi), retirer I6. Le code de l'écran se retire par simple retour de la page.

## 9. Arbitrages, avec ma recommandation

| # | Question | Recommandation |
|---|---|---|
| A1 | Règle de date (à confirmer par le gérant) | Jour UTC du dernier relevé du site, dernier relevé de chaque article lié dans ce jour, somme des présents ; `import_batches` en variante |
| A2 | Unicité du lien | Un article lié à au plus un produit par site, `(site, produits_norm_nom(article))` ; variante `(site, produit_id, article)` qui autorise le double compte |
| A3 | Produit avec code-barres | Lien refusé par le déclencheur, la liste n'est lue que sans code-barres |
| A4 | Qui écrit | Gérant du site seulement ; le manager lit |
| A5 | Vocabulaire des états | `liste_articles`, `liste_absente` ; libellés §3 |
| A6 | Emplacement de l'écran | Paramètres Inventaire, onglet Produits, fiche du produit |
| A7 | Cas courant | Une action « Choisir l'article » ; « Ajouter un second article » secondaire, après le premier lien |
| A8 | Absents | Signalés, non bloquants ; aucun présent donne `liste_absente`, sans repli sur le nom |
| A9 | Unité | Somme brute, aucun facteur |
| A10 | I6 | Seulement si la mesure de Guardian le justifie |

## 10. Ce qu'on ne fait pas

- **Aucun rapprochement par ressemblance de nom, aucun amorçage.** Pas de distance d'édition, pas d'`ilike`, pas de `similarity`, pas de motif `%`, pas de suggestion, pas de script de pré-remplissage, pas d'import de liens. Les liens se saisissent à la main, un par un.
- Pas de facteur de conditionnement dans la somme.
- Pas de liste pour un produit qui a un code-barres.
- Pas de changement des alias d'import ni de la table `products`.
- Pas de rapprochement des ventes dans nexus-reappro-stock-v1.js.
- Pas de correction de la dette globale `TRUNCATE`.
- Pas de lecture de base, pas de donnée réelle dans ce dépôt public, pas de SQL exécuté dans ce tour.
