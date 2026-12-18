# STOCK-RAPPROCHEMENT-2 : fiche de conception

Statut : fiche de conception, aucune ligne de code ni migration exécutable dans ce tour.
Source : demande de Guardian (commentaire 7854585725 du 18/12), précisions du gérant relayées en 7854806268 (amorçage retiré, lien d'un pour un dans le cas courant), règle de date validée par le gérant et relayée en 7854975536.
Nature des constats : lecture d'agent sur banc, à partir du dépôt à `origin/production` (93d30239). Aucune base n'a été lue, aucun outil Supabase n'a servi, aucune donnée réelle n'est citée.
Site : « le site pilote ». Aucun identifiant réel de site, de produit ou d'article n'est écrit dans cette fiche ; les exemples utilisent « Article X - NNNP » et « Article X - MMMP ».

## 0. Le problème en une phrase

STOCK-RAPPROCHEMENT (#669, #670, en Production à 93d30239) rapproche un produit suivi de son stock théorique importé par code-barres, puis par code-barres des ventes, puis par nom identique. Un produit suivi **sans code-barres** dont aucun article de l'export ne porte exactement la même désignation reste sans stock importé. Sur le site pilote, plusieurs de ces produits correspondent pourtant à un ou deux articles de l'export, sous un autre nom. Le gérant veut pouvoir dire, à la main et produit par produit : « ce produit, c'est cet article » (cas courant), ou plus rarement « ce produit, c'est la somme de ces deux articles qui ne diffèrent que par le conditionnement ».

Trois décisions du gérant cadrent la fiche :

- **Aucun amorçage, aucun rapprochement par ressemblance de nom** (7854806268). Un article au nom voisin est souvent un autre article. Les liens se saisissent uniquement à la main, dans l'écran prévu. Sans lien, le produit reste sans stock importé, comme aujourd'hui.
- **Le modèle reste « plusieurs articles par produit »** (7854806268), mais seuls deux produits regroupent deux articles ; tous les autres liens seront d'un pour un. L'écran traite donc le cas courant en une action : choisir un article.
- **Règle de date validée** (7854975536) : la référence est le dernier export de stock importé du site ; on additionne les articles liés présents dans cet export ; un article lié absent compte pour zéro, avec la mention « 1 article lié absent du dernier export » ; si aucun article lié n'y figure, il n'y a pas de stock importé (`liste_absente`). Le §2.3 traduit « dernier export » en données.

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

### 1.2 Ce qu'est un export dans les données

- **Un export importé est un lot `import_batches`** (supabase/migrations/20260821222502_import_pipeline_fondations.sql:21-42) : `site`, `intention` (`stock_theorique` pour le stock, l.24), `statut` (`published` une fois publié, l.25), `date_releve` (l.32), `publie_le` (l.40), `remplace_batch_id` (l.35). Index `(site, intention, cree_le desc)` (l.45).
- **Le contenu exact de l'export est dans `import_row_results`** (même fichier, l.79-87) : une ligne par ligne du fichier, `batch_id`, `statut` parmi `nouvelle`, `connue_identique`, `connue_modifiee`, `doublon_fichier`, `rejetee` (l.83), et `valeurs` (jsonb, l.86) qui porte l'article et la quantité. Index `(batch_id, statut)` (l.91). Aucune purge de cette table n'existe dans le dépôt ; elle ne disparaît qu'avec son lot (`on delete cascade`, l.81).
- **`stock_releves` ne porte aucun identifiant de lot** (ligne de base, supabase/migrations/20260101000000_baseline_pre_existing_schema.sql:1010-1021 : `releve_le`, `article`, `quantite_theorique`, `importe_par`, `importe_le`). Son seul écrivain est `import_publier_stock` (supabase/migrations/20260821223005_import_publier_stock_exclure_identiques.sql:15-51 ; aucun `insert`, `upsert` ou `update` sur `stock_releves` dans le code JS ou HTML du dépôt).
- l.33 : `releve_le = date_releve::timestamptz + now()::time`. Tous les relevés d'un même lot partagent donc le même `releve_le` et le même `importe_le` (`now()` est figé dans la transaction), mais le transtypage dépend du fuseau de la session.
- l.35 : la quantité est un `coalesce` numérique, **sans facteur** de conditionnement.
- l.38 : les lignes `rejetee`, `doublon_fichier` et **`connue_identique`** ne sont pas recopiées dans `stock_releves`. Une ligne est `connue_identique` quand un relevé de **la même date de relevé** porte déjà la même valeur (nexus-import-donnees.js:135-149, fenêtre d'un jour UTC sur `date_releve` ; nexus-import-moteur.js:148-152 pour la clé date + article, :214-221 pour la comparaison). Un second export du même jour ne recopie donc que les articles qui ont changé.

Conséquence : dans `stock_releves`, on ne peut pas retrouver le contenu d'un export par son horodatage. Les articles inchangés d'un second export du même jour n'y sont pas sous l'horodatage de ce second export. Le contenu exact d'un export ne se lit que dans `import_row_results`.

Les alias (nexus-import-donnees.js:100-116) s'appliquent avant l'analyse : l'article de `valeurs` et l'article stocké sont le même nom, après alias. Lecture du fichier : NEXUS-Import-v1.html:1002-1017.

### 1.3 Le facteur de conditionnement

La colonne `facteur_conditionnement` existe sur `inventaire_zone_produit` (20260831131315:8-36). Un déclencheur (20260831141635:8-61) la renseigne à partir d'un suffixe de désignation de la forme `([0-9]{1,3})\s*P$`. Un produit **sans code-barres** peut donc porter un facteur non nul : « Article X - 12P » reçoit 12.

Le facteur n'apparaît nulle part sur le chemin du stock théorique : 0 occurrence dans la migration du moteur, ni dans nexus-reappro-stock-v1.js, nexus-conseiller-stock-v3.js, nexus-stock-moteur.js, nexus-cockpit-stock-v3.js, nexus-scanner-stock-v3.js, nexus-radar-stock-v3.js, nexus-produits-mesure.js et nexus-stock.js. Il ne sert qu'aux modules d'inventaire (nexus-inventaire-cigarettes-conditionnement-v1.js, nexus-inventaire-stock-controle-cible-v2.js, NEXUS-Stock-Localise-v1.html, modules de réassort cigarettes v1 à v3, transferts internes, fluidité, réassort boutique, conditionnement du stock localisé). La chaîne de valeur est : import, `import_publier_stock` l.35, `quantite_theorique`, l.67 `imp_stock`, l.111 `theo`, l.118 JSON. Aucun maillon ne multiplie : le lien ne doit pas commencer.

### 1.4 Les tables voisines

- `inventaire_zone_produit` (20260802144918:37-52) : `id uuid` clé primaire, `site` non nul référençant `sites(site_id)`, `designation` non nulle, `code_barres` nullable, `unique(site, designation)`. Politiques l.150-155 : lecture par site, écriture `for all` par le manager ou le gérant du site.
- `stock_releves` : `GRANT ALL` à `anon`, `authenticated`, `service_role` (ligne de base l.1707-1709). Politique de lecture `select_gestion_stock_releves` (20261125140000_rls_lot2_lectures_gestion_inventaire_lots.sql:77-81) : manager ou gérant du site, ou créateur si `sites.acces_createur_autorise`.
- `import_batches` et `import_row_results` : lecture par le manager ou le gérant du site (20260821222502:153-154 et :173-175).
- Index de `stock_releves` : `idx_stock_releves_lookup (site, article, releve_le)` (ligne de base vers l.1341), deux index de 20260831134402:8-9, I4.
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

Ordre exigé : après `sa` (code-barres) et `cv` (code-barres des ventes), avant `sn` (nom). Texte seul, non exécutable. Définition du dernier export : §2.3.

```sql
-- TEXTE SEUL, NON EXÉCUTABLE
with dernier_export as materialized (
  select b.id, b.date_releve
  from public.import_batches b
  where b.site = p_site
    and b.intention = 'stock_theorique'
    and b.statut = 'published'
  order by b.date_releve desc, b.publie_le desc
  limit 1
),
articles_exportes as materialized (     -- contenu exact du dernier export, réduit aux articles liés
  select distinct public.produits_norm_nom(r.valeurs->>'article') as nom
  from dernier_export d
  join public.import_row_results r on r.batch_id = d.id
  where r.statut in ('nouvelle', 'connue_modifiee', 'connue_identique')
    and public.produits_norm_nom(r.valeurs->>'article') in (
      select public.produits_norm_nom(a.article)
      from public.stock_rapprochement_articles a
      where a.site = p_site)
)
...
left join lateral (
  select count(*)                                   as nb_liens,
         count(v.id)                                as nb_presents,
         sum(v.quantite_theorique)                  as somme,          -- aucun facteur ; un absent ne compte pas
         max(v.releve_le)                           as releve_le,
         (array_agg(v.id order by v.releve_le desc, v.importe_le desc)
            filter (where v.id is not null))[1]     as releve_id,
         array_agg(a.article order by a.article)
            filter (where v.id is null)             as absents
  from public.stock_rapprochement_articles a
  cross join dernier_export d
  left join articles_exportes e on e.nom = public.produits_norm_nom(a.article)
  left join lateral (                    -- valeur : relevé le plus récent de cette date de relevé
    select s.id, s.quantite_theorique, s.releve_le, s.importe_le
    from public.stock_releves s
    where e.nom is not null
      and s.site = p_site
      and public.produits_norm_nom(s.article) = e.nom
      and s.releve_le >= d.date_releve::timestamptz
      and s.releve_le <  (d.date_releve + 1)::timestamptz
    order by s.releve_le desc, s.importe_le desc
    limit 1
  ) v on true
  where nullif(btrim(p.code_barres), '') is null
    and a.site = p_site
    and a.produit_id = p.produit_id
) sl on true
```

Lecture de l'esquisse :

- **Présence** : un article lié est présent s'il figure dans les lignes valides du dernier lot (`nouvelle`, `connue_modifiee`, `connue_identique`). `doublon_fichier` n'ajoute rien (la première occurrence du même article est déjà comptée) ; `rejetee` n'a pas de valeur exploitable et ne rend pas l'article présent.
- **Valeur** : pour un article présent, le relevé le plus récent de `stock_releves` à la date de relevé du lot. Pour une ligne `connue_identique`, ce relevé porte la même valeur par construction (§1.2) ; pour `nouvelle` et `connue_modifiee`, c'est le relevé que le lot vient d'écrire. On garde ainsi un `stock_theorique_import_id` qui est un relevé du même site, comme l'exige test_stock_rapprochement_volume_20261219.js:244.
- **Fuseau** : les bornes `d.date_releve::timestamptz` reprennent le transtypage de `import_publier_stock` l.33. La fonction et la publication ne tournent pas dans la même session : la mesure 3 du §4.3 vérifie qu'elles donnent le même jour.

Puis, dans `base` :

- `sn` reçoit la condition supplémentaire `and coalesce(sl.nb_liens, 0) = 0` : un produit lié ne retombe jamais sur le nom.
- `imp_stock = coalesce(sa.quantite_theorique, case when sl.nb_presents > 0 then sl.somme end, sn.quantite_theorique)` ; de même `imp_le` (avec `sl.releve_le`) et `imp_id` (avec `sl.releve_id`).
- `rapprochement` : après les branches `code_barres`, `ambigu` et `code_barres_ventes`, `liste_articles` si `sl.nb_presents > 0`, `liste_absente` si `sl.nb_liens > 0`, puis `nom`, puis `aucun`.
- Clés nouvelles, ajoutées **seulement si `sl.nb_liens > 0`** (concaténation `||` d'un objet conditionnel) : `articles_lies_nb`, `articles_lies_presents`, `articles_lies_absents` (liste des noms absents), `dernier_export_date`. Pour un produit sans lien, l'objet JSON est identique, clé par clé, à celui de 20261219120000.
- L'égalité de nom utilise exactement l'expression de I4 ; aucune comparaison partielle, aucun motif.

**Unité.** La somme est celle des `quantite_theorique` publiées, telles qu'importées, sans `facteur_conditionnement`. Si « Article X - NNNP » et « Article X - MMMP » sont liés au même produit, le moteur additionne leurs deux quantités, et le suffixe ne multiplie rien. Si le gérant veut un jour compter en unités, ce sera un autre lot (§10).

### 2.3 Règle de date validée et définition du « dernier export »

Règle du gérant (7854975536) : la référence est le dernier export de stock importé du site ; on additionne les articles liés présents dans cet export ; un article lié absent compte pour zéro, avec la mention « 1 article lié absent du dernier export » (au pluriel s'il y en a plusieurs) ; si aucun article lié n'y figure, pas de stock importé (`liste_absente`).

Trois traductions possibles en données, comparées sur le code du dépôt :

| Définition | Ce qu'elle lit | Verdict |
|---|---|---|
| **L (retenue)** : le dernier lot `import_batches` publié du site, d'intention `stock_theorique`, et ses lignes `import_row_results` valides | le contenu exact du fichier importé | fidèle à la décision |
| J : le jour UTC du dernier `releve_le` du site, dernier relevé de chaque article dans ce jour (ma proposition précédente) | l'union de tous les lots publiés pour cette date | écartée, voir ci-dessous |
| H : l'horodatage exact du dernier `releve_le` ou `importe_le` | les seules lignes recopiées par le dernier lot | écartée : un second export du même jour ne recopie pas les articles inchangés (20260821223005:38), qui seraient comptés absents à tort |

**Où L et J divergent.** Les deux donnent le même résultat quand chaque date de relevé n'a qu'un seul lot publié, que tous les relevés du site viennent d'un lot, et que la session de publication est en UTC. Elles divergent dans quatre cas, que le dépôt ne permet pas de compter puisqu'il ne contient aucune donnée :

1. **Deux exports de même date, le second sans un article.** J voit encore l'article, avec la valeur du premier export ; L le déclare absent. La décision du gérant (« absent du dernier export ») donne raison à L.
2. **Relevés antérieurs au circuit d'import** (lignes de la ligne de base, sans lot) : J peut les prendre pour référence, L les ignore.
3. **Fuseau** : J coupe le jour en UTC sur `releve_le`, qui dépend du fuseau de la session de publication (20260821223005:33) ; L part de `date_releve`, qui est la date saisie.
4. **Lot de remplacement** (`remplace_batch_id`, statut `superseded` du lot remplacé, 20261202090000:191-193 pour les ventes) : L suit le statut, J ne le voit pas.

**Ordre des lots.** L trie par `date_releve`, de la plus récente à la plus ancienne, puis par `publie_le` dans le même ordre. Un export importé plus tard mais daté d'un jour plus ancien (rattrapage) ne devient donc pas la référence : le stock le plus récent reste celui de la date de relevé la plus récente. Trier sur `publie_le` seul ferait d'un rattrapage la référence et ferait reculer le stock affiché.

**Coût de L.** Deux tables de plus dans une fonction `security definer` : `import_batches` (index `(site, intention, cree_le desc)`) et `import_row_results` (index `(batch_id, statut)`). La lecture se limite aux lignes d'un seul lot, filtrées sur les noms liés du site. Mesure en §4.3.

**Question unique pour Guardian (A1)** : la référence est-elle le dernier lot de stock publié et son contenu exact (L), ou le dernier jour de relevé du site (J) ? Ma recommandation : **L**, parce qu'elle est la seule à dire « absent » quand l'article manque au dernier fichier, ce qui est la phrase du gérant.

Risque connu, commun à L et J : un export daté dans le futur deviendrait la référence. L'import ne le refuse pas aujourd'hui ; la fiche le signale sans le traiter.

## 3. Valeurs de `rapprochement`

| Valeur | Condition | Stock importé |
|---|---|---|
| `code_barres` | relevé de même code-barres | ce relevé |
| `ambigu` | le code-barres mène à plusieurs articles vendus | aucun |
| `code_barres_ventes` | article vendu sous ce code-barres, relevé à ce nom | ce relevé |
| `liste_articles` (nouveau) | produit sans code-barres, au moins un article lié présent dans le dernier export | somme des présents, absents à zéro |
| `liste_absente` (nouveau) | produit sans code-barres, des liens, aucun présent dans le dernier export | aucun |
| `nom` | désignation identique, produit non lié | ce relevé |
| `aucun` | rien de ce qui précède | aucun |

Vocabulaire proposé pour l'écran (A5), à poser dans nexus-vocabulaire.js : « Stock de l'export (articles liés) », « 1 article lié absent du dernier export » (« N articles liés absents du dernier export » au pluriel), et pour `liste_absente` « Aucun article lié dans le dernier export ». Aucun module JS ne lit encore la clé `rapprochement` ; l'agent de page ajoute l'étiquette `ambigu` en parallèle (§6).

## 4. Index

### 4.1 Ce qui existe

- I4 `(site, produits_norm_nom(article))` sert l'égalité de nom sur `stock_releves`.
- `import_batches (site, intention, cree_le desc)` sert le filtre du dernier lot, sans couvrir le tri `date_releve, publie_le`.
- `import_row_results (batch_id, statut)` sert la lecture du contenu d'un lot.

### 4.2 Proposition

- **Aucun index nouveau sur `stock_releves`.** L'index I6 `(site, releve_le desc)` que je proposais ne servait que la définition J, qui est écartée.
- I7, conditionnel : `import_batches (site, intention, date_releve desc, publie_le desc) where statut = 'published'`, seulement si la mesure montre que le tri du dernier lot coûte.
- Les deux index de la table de correspondance (§2.1), sur une table de quelques dizaines de lignes.

### 4.3 Protocole de mesure pour Guardian (je ne mesure rien)

Sur Test, valeurs en agrégats seulement :

1. **Dernier lot** : `explain (analyze, buffers)` de la requête `dernier_export` pour le site pilote, trois exécutions, médiane ; nombre de lots `stock_theorique` du site.
2. **Contenu** : `explain (analyze, buffers)` de `articles_exportes` sur le dernier lot, avec 0, 1 et 2 liens ; nombre de lignes du lot.
3. **Concordance de jour** : pour le dernier lot publié, compter les relevés de `stock_releves` dont `releve_le` tombe hors de `[date_releve::timestamptz, (date_releve + 1)::timestamptz)` dans la session de la fonction. Attendu : 0.
4. **Divergence L / J** : nombre de dates de relevé du site qui portent plus d'un lot publié, et, pour la plus récente, nombre d'articles vus par J et absents de L. Si ces deux nombres sont nuls sur Test et en Production, L et J donnent aujourd'hui le même résultat ; L reste retenue pour les cas futurs.
5. **Appel complet** de `nexus_stock_lire_etat_donnees` pour le site pilote avant et après la migration, trois exécutions, médiane et maximum, avec 0, 1 et 2 liens.
6. **Seuil** : I7 n'est posé que si la mesure 1 dépasse le bruit, et l'appel complet doit rester sous le `statement_timeout` de 8 s avec une marge confortable. Sinon la migration part sans I7.

## 5. Épreuves et mutants (règle 12.10)

Règle 12.10 de docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md:368 : chaque épreuve doit rougir sur son mutant, et chaque mutant est nommé.

### 5.1 Épreuve statique (Node, dans la suite)

Fichier prévu : `test_stock_rapprochement_articles_20261220.js` (nom à ajuster à la date de la migration).

- S1 : la migration crée `stock_rapprochement_articles` avec l'unicité `(site, produits_norm_nom(article))`, le déclencheur de cohérence de site, le déclencheur `zz_nexus_site_garde` hors boucle, aucune politique `update`, et `revoke ... from public, anon, authenticated`.
- S2 : la fonction réécrite garde `security definer`, `search_path=public`, `row_security=off`, `statement_timeout` ; `sl` apparaît après `cv` et avant `sn` ; `sn` porte `coalesce(sl.nb_liens,0)=0` ; `dernier_export` filtre `site = p_site`, `intention = 'stock_theorique'` et `statut = 'published'`.
- S3 : **aucune logique de ressemblance de nom.** Dans la migration, dans le module pur de l'écran et dans le code de saisie de l'écran : aucune occurrence de `ilike`, `like '%`, `similarity`, `word_similarity`, `levenshtein`, `soundex`, `difference(`, `pg_trgm`, `%>`, `<%`, ni de motif `%...%` passé à PostgREST. Le texte est lu commentaires retirés, pour qu'une mention en commentaire ne masque ni ne déclenche rien.
- S4 : aucune occurrence de `facteur` dans la migration et dans le module pur.
- S5 : la page charge nexus-vocabulaire.js et n'appelle pas `.from('sites')` (garde de colonnes test_sites_colonnes_lues_20261220.js et outils/schema-sites.js).

### 5.2 Épreuves sur banc (Test, transaction annulée)

Données fictives seulement, toutes créées dans la transaction, puis `rollback`. Chaque export fictif est un lot `import_batches` publié avec ses lignes `import_row_results` et les relevés que `import_publier_stock` aurait écrits. Le produit P1 n'a pas de code-barres ; « Article X - NNNP » et « Article X - MMMP » sont deux articles de l'export.

| Épreuve | Mise en place | Attendu |
|---|---|---|
| E1 un pour un | P1 lié à un seul article présent dans le dernier lot | `rapprochement = liste_articles`, stock = sa quantité, `stock_theorique_import_id` = ce relevé |
| E2 somme de deux articles | P1 lié aux deux articles, tous deux dans le dernier lot | stock = somme exacte |
| E3 absent compte pour zéro | P1 lié aux deux ; lot 1 (date J-1) les porte tous les deux ; dernier lot (date J) ne porte que « Article X - NNNP » | stock = quantité de « Article X - NNNP » au jour J ; `articles_lies_absents` nomme « Article X - MMMP » ; sa valeur de J-1 n'entre pas dans la somme |
| E4 aucun présent | P1 lié aux deux, aucun dans le dernier lot | `liste_absente`, pas de stock importé, pas de repli `nom` même si la désignation coïncide |
| E5 dernier export d'un autre site | un lot plus récent publié sur un second site fictif, qui porte les deux articles | ignoré ; la référence est le dernier lot du site |
| E6 code-barres prioritaire | P2 avec code-barres et un lien forcé (déclencheur désactivé dans la transaction) | `code_barres` ou `code_barres_ventes`, la liste n'est jamais lue |
| E7 pas de multiplication | P1 désigné « Article X - 12P » (facteur 12), lié à un article de quantité q | stock = q |
| E8 JSON inchangé sans lien | tous les produits sans lien, avant et après migration | objets JSON identiques clé par clé |
| E9 unicité | deux liens du même article sur deux produits du site | refus 23505 |
| E10 cohérence de site | lien vers un produit d'un autre site | refus |
| E11 droits | `anon` : 0 ligne et refus d'écriture ; employé non gérant : refus d'insertion ; `truncate` refusé à `authenticated` | conforme |
| E12 second export du même jour | lot A (date J) porte les deux articles ; lot B (date J, publié après) porte « Article X - NNNP » modifié et « Article X - MMMP » `connue_identique` | les deux présents ; somme = valeur de B pour NNNP + valeur de A pour MMMP |
| E13 second export du même jour sans un article | lot A (date J) porte les deux ; lot B (date J, publié après) ne porte que « Article X - NNNP » | « Article X - MMMP » absent, compté à zéro, mention « 1 article lié absent du dernier export » |
| E14 rattrapage | dernier lot publié daté J-3, lot précédent daté J | la référence reste le lot daté J |
| E15 lignes non valides | « Article X - MMMP » n'apparaît dans le dernier lot qu'en `rejetee` | absent |

Mutants (chacun doit rougir au moins une épreuve) :

| Mutant | Rougit |
|---|---|
| M1 somme qui inclut un ancien relevé d'un article absent (valeur lue sans condition de présence dans le dernier lot) | E3, E13 |
| M2 dernier export d'un autre site (`site = p_site` retiré de `dernier_export`) | E5 |
| M3 liste prioritaire sur le code-barres (`sl` placé avant `sa`) | E6 |
| M4 multiplication par le facteur | E7 |
| M5 repli `nom` quand la liste est absente | E4 |
| M6 clés nouvelles toujours émises | E8 |
| M7 `ilike` dans la saisie ou la fonction | S3 |
| M8 présélection par ressemblance à la désignation dans le module de l'écran | S3 |
| M9 unicité retirée | E9 |
| M10 présence lue dans `stock_releves` à l'horodatage du dernier lot (définition H) | E12 |
| M11 présence lue sur le jour de relevé au lieu du lot (définition J) | E13 |
| M12 tri du dernier lot sur `publie_le` seul | E14 |
| M13 `rejetee` compté comme présent | E15 |

## 6. Consommateurs et points de contact

- nexus-stock-moteur.js:69-88 lit `stock_theorique*` ; `normaliserEtat` recopie `...etat`, les clés nouvelles passent sans effet.
- nexus-reappro-stock-v1.js : l.88-91 rapproche les ventes par `code_barres` ou `designation_exacte` ; l.109-127, l.135, l.138-151, l.153-172 lisent le stock. Point de contact seulement : le lien ne touche pas au rapprochement des ventes (§10).
- nexus-conseiller-stock-v3.js:79-99 : point de contact pour la carte regroupée A7.
- nexus-vocabulaire.js : nouvelle section pour l'écran de liens et la mention des absents.

L'agent de page travaille en parallèle sur l'incrément « écran » de STOCK-RAPPROCHEMENT (carte regroupée A7, étiquette `ambigu`), qui passe avant. Cette fiche ne touche pas ses fichiers ; elle note seulement que `liste_articles` et `liste_absente` lui demanderont deux libellés de plus, après sa livraison.

## 7. L'écran de saisie

Emplacement proposé (A6) : NEXUS-Parametres-Inventaire-v1.html, onglet « Produits » (ONGLETS l.2474-2484, barre l.2493), dans la fiche du produit (ouvrirFormulaireProfil l.952, enregistrerProfilProduit l.1004). La page est déjà réservée à la gestion (`nexusRequireGestion`, l.2950-2955 ; `nexusRequireProfessional`, l.2958) et lit le site de l'employé.

Le bloc « Article de l'export » n'apparaît que pour un produit **sans code-barres**.

**Cas courant, une action.** Le bloc affiche un bouton principal « Choisir l'article ». Il ouvre la liste des articles du dernier export du site ; un clic sur un article crée le lien et ferme la liste. Le bloc affiche alors l'article lié et sa quantité du dernier export.

**Cas rare, action secondaire explicite.** Une fois un article lié, un lien discret « Ajouter un second article » rouvre la même liste. Il n'est jamais proposé avant le premier lien. Chaque article lié a son « Retirer le lien ». Un article lié absent du dernier export reste affiché, avec la mention « absent du dernier export ».

**Source de la liste.** Les articles du dernier export, selon la même définition que le moteur : le dernier lot `stock_theorique` publié du site (`import_batches`, tri `date_releve` puis `publie_le`), et ses lignes valides dans `import_row_results`. Ces deux tables sont déjà lisibles par le manager et le gérant du site (20260821222502:153-154, :173-175) : ni RPC, ni privilège nouveau. Lecture paginée par `.range` (plafond PostgREST de 1000 lignes), dédoublonnée par nom normalisé, triée par ordre alphabétique.

**Recherche.** Un champ filtre la liste déjà chargée par sous-chaîne, côté client, sur ce que tape le gérant. Pas d'`ilike` côté serveur, pas de tri par ressemblance avec la désignation du produit, aucune présélection, aucune suggestion. La recherche existante `rechercherCatalogue` (l.429-445, `.ilike('article', ...)`) est exactement ce que cet écran ne reprend pas.

**États.**

- Chargement : « Chargement des articles du dernier export… ».
- Vide : « Aucun article dans le dernier export de ce site. »
- Erreur de lecture : message lisible, bouton « Réessayer ».
- Article déjà lié à un autre produit (refus 23505) : « Cet article est déjà lié au produit … » avec le nom du produit, pas de lien créé.
- Écriture : `insert` et `delete` suivis de `.select('id')` ; si aucune ligne n'est touchée, message d'échec. Les mises à jour muettes de la page (l.544-563, `.update().eq('id')` sans `.select()`) ne servent pas de modèle.
- Trace : une ligne dans `inventaire_audit_log`, comme l'ajout de produit (l.479-482).

**Code.** Les fonctions pures (choix du dernier lot, dédoublonnage, filtre) vivent dans un module nouveau, par exemple `nexus-stock-liens-articles.js`, pour que l'épreuve S3 puisse le lire. Les libellés vont dans nexus-vocabulaire.js, que la page devra charger (0 occurrence aujourd'hui). Relecture visuelle par Guardian avant Production.

## 8. Qualification, ordre, retour

### 8.1 Qualification

Table nouvelle et changement de comportement du moteur : lot de migration avec épreuves sur banc, mesure Guardian sur Test, GO explicite avant Production. Aucun GRANT ni GO Production implicite.

### 8.2 Ordre et incréments

1. **Base** : migration (table, déclencheurs, RLS, privilèges, fonction réécrite, I7 si la mesure le retient), fichier de retour, épreuve statique, script de banc. Le timestamp de migration est postérieur à 20261219120000 (garde d'ordre #70).
2. **Mesure et Test** : Guardian applique sur Test, exécute le banc et le protocole §4.3 ; puis Production sur GO.
3. **Écran** : après la livraison de l'agent de page, pour éviter tout conflit sur nexus-vocabulaire.js.
4. **Saisie** : le gérant saisit ses liens, produit par produit. Il n'y a ni amorçage ni import de liens.

Migration avant code : sans lien saisi, la fonction réécrite rend le même JSON qu'avant (E8). L'écran n'arrive qu'une fois la table en place.

### 8.3 Ce que l'ajout d'une migration rougira

Les épreuves de manifeste et d'empreinte qui listent les migrations, et le décompte de migrations attendu ; à mettre à jour dans la même PR. La garde a3 (54) ne bouge pas, puisque le déclencheur de la nouvelle table est posé hors de la boucle.

### 8.4 Retour arrière

Fichier `supabase/retours/<horodatage>_retour_stock_rapprochement_articles.sql` : remettre la fonction de 20261219120000 telle quelle, `drop table stock_rapprochement_articles` (les liens saisis sont perdus ; les exporter avant si le gérant en a saisi), retirer I7 s'il a été posé. Le code de l'écran se retire par simple retour de la page.

## 9. Arbitrages, avec ma recommandation

| # | Question | Recommandation |
|---|---|---|
| A1 | Définition du « dernier export » (seule question ouverte, §2.3) | L : dernier lot `stock_theorique` publié du site, trié par `date_releve` puis `publie_le`, et son contenu exact ; J (dernier jour de relevé) écartée |
| A2 | Unicité du lien | Un article lié à au plus un produit par site, `(site, produits_norm_nom(article))` ; variante `(site, produit_id, article)` qui autorise le double compte |
| A3 | Produit avec code-barres | Lien refusé par le déclencheur, la liste n'est lue que sans code-barres |
| A4 | Qui écrit | Gérant du site seulement ; le manager lit |
| A5 | Vocabulaire des états | `liste_articles`, `liste_absente` ; libellés §3, dont « 1 article lié absent du dernier export » |
| A6 | Emplacement de l'écran | Paramètres Inventaire, onglet Produits, fiche du produit |
| A7 | Cas courant | Une action « Choisir l'article » ; « Ajouter un second article » secondaire, après le premier lien |
| A8 | Absents (décidé par le gérant) | Comptés à zéro et signalés ; aucun présent donne `liste_absente`, sans repli sur le nom |
| A9 | Unité | Somme brute, aucun facteur |
| A10 | Index | Aucun sur `stock_releves` (I6 abandonné avec J) ; I7 sur `import_batches` seulement si la mesure §4.3 le justifie |

## 10. Ce qu'on ne fait pas

- **Aucun rapprochement par ressemblance de nom, aucun amorçage.** Pas de distance d'édition, pas d'`ilike`, pas de `similarity`, pas de motif `%`, pas de suggestion, pas de script de pré-remplissage, pas d'import de liens. Les liens se saisissent à la main, un par un.
- Pas de facteur de conditionnement dans la somme.
- Pas de liste pour un produit qui a un code-barres.
- Pas d'identifiant de lot ajouté à `stock_releves` : le contenu d'un export se lit dans `import_row_results`, qui existe déjà.
- Pas de refus des exports datés dans le futur dans ce lot.
- Pas de changement des alias d'import ni de la table `products`.
- Pas de rapprochement des ventes dans nexus-reappro-stock-v1.js.
- Pas de correction de la dette globale `TRUNCATE`.
- Pas de lecture de base, pas de donnée réelle dans ce dépôt public, pas de SQL exécuté dans ce tour.
