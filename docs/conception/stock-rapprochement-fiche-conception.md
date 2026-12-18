# STOCK-RAPPROCHEMENT : fiche de conception

Statut : fiche de conception, aucune ligne de code ni migration exécutable dans ce tour.
Source : décision métier du gérant relayée par Guardian (commentaire 7849859903 du 18/12), « priorité : avant C2 ».
Nature des constats : lecture d'agent sur banc, à partir du dépôt à `origin/production` (ef7d5125). Aucune base n'a été lue, aucun outil Supabase n'a servi. Les seuls chiffres de Production cités ici sont ceux de Guardian, en agrégats, et ils restent sa mesure.
Site : « le site pilote ». Aucun identifiant réel n'est écrit dans cette fiche.

## 0. Le problème en une phrase

Sur le site pilote, l'export de stock (`stock_releves`) ne porte aucun code-barres (0 sur 27 865 relevés selon Guardian), et une seule désignation d'inventaire coïncide avec un nom d'article. Le moteur de stock ne rapproche donc presque aucun produit suivi de son stock théorique importé. La page Produits, elle, rapproche 822 articles sur 848, parce qu'elle part des articles vendus (`products`) et non des désignations d'inventaire. Le gérant décide que le moteur emprunte le même chemin : code-barres du produit suivi, article(s) vendus sous ce code-barres sur le même site, puis relevé portant ce nom d'article. Selon la mesure de Guardian, la chaîne retrouve 94 des 111 produits suivis actifs, 95 avec le repli par nom, et un code-barres mène à deux articles distincts.

Deux corrections de l'énoncé, avant tout :

- **La fonction n'est pas SECURITY INVOKER.** `nexus_stock_lire_etat_donnees` est déclarée `security definer`, avec `set search_path=public`, `set row_security=off` et `set statement_timeout='8s'` (supabase/migrations/20260831134506_stock_rpc_optimisee_sans_vue_lente.sql:10-15, renommée en `_donnees` par 20260904175723_verrouiller_rpc_stock_par_site.sql:88-89). La migration future conserve SECURITY DEFINER et ces trois réglages. Elle n'introduit pas INVOKER : ce serait un autre lot, avec ses propres épreuves RLS.
- **Le JSON du moteur n'a pas de champ `parDefaut`.** Les 35 clés de chaque objet produit sont listées dans 20260831134506:69-84 (`produit_id` … `calcule_le`) ; `parDefaut` appartient au code des cuves, pas au stock. La garantie demandée devient donc : pour un produit sans rapprochement, les 35 clés existantes restent strictement identiques ; seule la clé nouvelle `rapprochement` s'ajoute.

## 1. La règle de la page Produits (état actuel)

La page Produits rapproche un article vendu de son dernier relevé de stock théorique dans un module pur, `nexus-produits-mesure.js` :

| Élément | Fichier et ligne | Ce qu'il fait |
| --- | --- | --- |
| Normalisation du nom | nexus-produits-mesure.js:34 | `normaliserNom(n)` : chaîne, `trim`, espaces multiples réduits à un seul. **Pas de passage en minuscules.** |
| Rapprochement | nexus-produits-mesure.js:157-169 | `dernierReleve(releves, row)` : « par code-barres, sinon par nom normalisé ». Un relevé convient si son code-barres nettoyé égale celui de l'article, OU si `normaliserNom(s.article) === normaliserNom(row.article)`. Le relevé de `releve_le` le plus récent l'emporte ; en cas d'égalité, le premier rencontré. |
| Appel | nexus-produits-mesure.js:365 | `mesurer` : `dernierReleve(a.stockReleves, r)` donne le stock affiché, source « Stock théorique Decenium ». |
| Index par nom | nexus-produits-mesure.js:140-151 | `indexerParNom` n'accepte un nom que s'il désigne une seule référence. |
| Lecture des relevés | NEXUS-Produits-v1.html:737-748 | `lireStockRecentBrut` : `stock_releves` filtré `.eq('site', SITE_ACTUEL)` et par date. |
| Lecture des articles | NEXUS-Produits-v1.html:722-728 | `lirePeriodeBrute` : `products` filtré `.eq('site', SITE_ACTUEL)`, par période. |
| Constat écrit dans la page | NEXUS-Produits-v1.html:2594-2600 | Rapprochement par nom exact, 822/848, aucun code-barres côté stock. |

Le jumeau SQL de `normaliserNom` existe : `produits_norm_nom(p text)` (supabase/migrations/20261201100000_produits_s2.sql:136-140), `language sql immutable`, corps `btrim(regexp_replace(coalesce(p,''),'\s+',' ','g'))`. Il est **réellement `immutable`** dans la migration, donc indexable. Trois remarques pour la suite :

- il ne met pas en minuscules : comme la page, il est sensible à la casse ;
- `coalesce(p,'')` transforme `null` en chaîne vide : toute égalité de noms doit exclure `''`, sinon deux noms absents se « rapprochent » ;
- il n'a pas de `set search_path` ; c'est sans conséquence ici (il n'appelle que `btrim`, `regexp_replace`, `coalesce` du catalogue), et une fonction SQL simple sans `set` reste « inlinable » par le planificateur, ce qui aide l'index d'expression. Ne pas lui ajouter de `set search_path` dans ce lot : cela empêcherait l'inlining et changerait l'expression indexée.

Il sert déjà côté base aux règles Produits : 20261201100000:152-165 (`produits_nature_de`, code-barres puis nom), :189-196 (`produits_confirmation_tva`), :402 (déclencheur, `pp.site_id = n.site and produits_norm_nom(pp.article)=produits_norm_nom(n.article)`), ainsi que 20261203110000:60-61 qui exclut déjà `''`.

Écart déjà présent dans la page, hors lot : `chargerStockGap` (NEXUS-Produits-v1.html:2626-2631) lit `.eq('article', p.article)` sans normalisation. On le signale, on n'y touche pas.

Une troisième règle existe : `nexus-rapprochement.js` (Optima, mode 1, appelée par nexus-achats-import.js:27). Elle passe par les chiffres du code-barres, puis le code-barres des ventes pour un libellé unique, puis un libellé sans accents, en minuscules, sans ponctuation et sans suffixe de contenance, avec des classes `certain` / `ambigu` / `absent` (nexus-rapprochement.js:25-31). Son en-tête annonce que Produits et Inventaire y viendront « plus tard ». Le gérant a tranché pour la règle de Produits ; voir l'arbitrage A6.

## 2. Le moteur aujourd'hui et le nouveau `lateral si`

### 2.1 État actuel

Fichier unique du corps : supabase/migrations/20260831134506_stock_rpc_optimisee_sans_vue_lente.sql (aucune migration ultérieure ne redéfinit le corps ; 20260904175723 le renomme et retire `execute`, 20260914210000:137 rejoue ces retraits, 20261216120000 n'ajoute que des index).

- CTE `produits`, l.17-20 : `inventaire_zone_produit` du site, avec `code_barres` et `designation`.
- `lateral si`, l.45-51 :

```sql
left join lateral (
  select s.quantite_theorique,s.releve_le,s.id from stock_releves s
  where s.site=p_site and s.quantite_theorique is not null and (
    (p.code_barres is not null and nullif(btrim(s.code_barres),'')=p.code_barres) or
    (p.code_barres is null and nullif(btrim(s.code_barres),'') is null and lower(btrim(s.article))=lower(btrim(p.designation)))
  ) order by s.releve_le desc,s.importe_le desc limit 1
) si on true
```

  Deux branches : (a) code-barres direct, `p.code_barres` comparé **brut** ; (n) nom, **seulement pour un produit sans code-barres**, en `lower(btrim())`, insensible à la casse, sans réduction des espaces intérieurs.
- l.39 : `si.quantite_theorique imp_stock, si.releve_le imp_le, si.id imp_id`.
- CTE `n`, l.64-66 : le théorique retenu est l'instantané Decenium s'il est au moins aussi récent que l'import, sinon l'import ; `theo_source` vaut `decenium_snapshot` ou `import_stock`.
- `jsonb_build_object`, l.69-84 : 35 clés, donc 70 arguments ; en ajouter une porte le total à 72, sous la limite de 100 arguments d'une fonction PostgreSQL.

### 2.2 Règle cible, dans l'ordre exigé

Pour chaque produit suivi `p` du site `p_site`, on cherche le dernier relevé (`releve_le desc, importe_le desc`, inchangé) dans cet ordre, et on s'arrête à la première branche qui conclut :

- **a. Code-barres direct (gardée telle quelle).** Relevé du site dont `nullif(btrim(s.code_barres),'')` égale `p.code_barres`. Résultat : `rapprochement = "code_barres"`.
- **b. Code-barres par les ventes (nouvelle).** Si `nullif(btrim(p.code_barres),'')` n'est pas nul et que (a) n'a rien trouvé :
  1. prendre les articles de `products` **du même site** (`pr.site = p_site`) dont `nullif(btrim(pr.code_barres),'')` égale ce code ;
  2. garder les noms distincts `produits_norm_nom(pr.article)`, différents de `''`, **présents dans l'export** : il existe un relevé du site, `quantite_theorique` non nulle, de même nom normalisé ;
  3. exactement un nom : dernier relevé de ce nom, `rapprochement = "code_barres_ventes"` ;
  4. deux noms ou plus : **aucun stock importé n'est rendu**, `rapprochement = "ambigu"` ; on ne descend pas en (c) (arbitrage A3) ;
  5. aucun nom : on passe à (c).
- **c. Nom (existante, réécrite).** `produits_norm_nom(s.article) = produits_norm_nom(p.designation)`, nom différent de `''`. Résultat : `rapprochement = "nom"`. Portée : voir l'arbitrage A1 (recommandé : tout produit que (a) et (b) n'ont pas rapproché, avec ou sans code-barres).
- Sinon : `rapprochement = "aucun"`.

**`lower()` n'est pas conservé** (arbitrage A2, recommandé). Conséquences, à lire avant de trancher :

- la règle devient sensible à la casse, comme Produits : « Eau minérale » et « EAU MINERALE » ne se rapprochent plus ; en contrepartie, « Eau  minérale » (deux espaces) et « Eau minérale » se rapprochent, ce que `lower(btrim())` ne faisait pas ;
- l'unique rapprochement par désignation qui existe aujourd'hui sur le site pilote peut se perdre s'il ne tenait qu'à la casse : la mesure de Guardian (95 avec le repli) dira s'il survit ; s'il se perd, c'est un signal pour A2 ;
- l'index I2 de #653, `(site, (lower(btrim(article))))` partiel `where nullif(btrim(code_barres),'') is null` (20261216120000_stock_etat_index.sql:63-65), ne sert plus aucune requête : le planificateur n'utilise un index d'expression que si l'expression de la requête est identique (même en-tête, 20261216120000:13). Il est remplacé (section 4) ;
- `nexus-achats-import.js:121-137` (`indexerStock` / `trouverStock`) continue d'associer une ligne d'achat à un état du moteur par `trim().toLowerCase()` de la désignation. Ce n'est pas le même rapprochement (ligne d'achat vers produit suivi, pas produit suivi vers relevé), il reste hors lot, mais la divergence de casse est notée.

Esquisse du `lateral` cible, **texte seul, non exécutable dans ce tour** ; la migration réelle sera écrite après les arbitrages :

```sql
-- a. code-barres direct : inchangé
left join lateral (
  select s.quantite_theorique, s.releve_le, s.id
    from stock_releves s
   where s.site = p_site and s.quantite_theorique is not null
     and p.code_barres is not null
     and nullif(btrim(s.code_barres), '') = p.code_barres
   order by s.releve_le desc, s.importe_le desc limit 1
) sa on true
-- b. noms d'articles vendus sous ce code-barres, sur ce site, présents dans l'export
left join lateral (
  select count(*) as nb_noms, min(x.nom) as nom
    from (
      select distinct produits_norm_nom(pr.article) as nom
        from products pr
       where sa.id is null
         and pr.site = p_site
         and nullif(btrim(pr.code_barres), '') = nullif(btrim(p.code_barres), '')
         and produits_norm_nom(pr.article) <> ''
         and exists (
           select 1 from stock_releves s2
            where s2.site = p_site and s2.quantite_theorique is not null
              and produits_norm_nom(s2.article) = produits_norm_nom(pr.article))
    ) x
) cv on true
-- b (un seul nom) ou c (nom de la désignation)
left join lateral (
  select s.quantite_theorique, s.releve_le, s.id
    from stock_releves s
   where sa.id is null and cv.nb_noms <= 1
     and s.site = p_site and s.quantite_theorique is not null
     and produits_norm_nom(s.article) =
         case when cv.nb_noms = 1 then cv.nom
              else nullif(produits_norm_nom(p.designation), '') end
   order by s.releve_le desc, s.importe_le desc limit 1
) sn on true
```

puis, dans `base` : `coalesce(sa.quantite_theorique, sn.quantite_theorique) imp_stock`, de même pour `imp_le` et `imp_id`, et

```sql
case when sa.id is not null then 'code_barres'
     when cv.nb_noms > 1     then 'ambigu'
     when cv.nb_noms = 1     then 'code_barres_ventes'
     when sn.id is not null  then 'nom'
     else 'aucun' end as rapprochement
```

Points de détail tranchés par l'esquisse, à confirmer :

- (a) compare toujours `p.code_barres` brut, comme aujourd'hui (« branche gardée ») ; (b) nettoie les deux côtés avec `nullif(btrim(), '')`. Un code-barres d'inventaire entouré d'espaces passe donc par (b) et jamais par (a) (arbitrage A5) ;
- la condition actuelle `nullif(btrim(s.code_barres),'') is null` de la branche nom disparaît : Produits ne l'exige pas (nexus-produits-mesure.js:163) et l'export n'a aucun code-barres. C'est ce qui permet un index non partiel (section 4) ;
- `products` est lu sur toutes ses périodes (arbitrage A4) ;
- en cas d'égalité de `releve_le`, Produits garde le premier rencontré (nexus-produits-mesure.js:165), le moteur départage par `importe_le desc` : divergence d'ordre conservée, sans effet mesuré (#653 : aucun ex aequo).

## 3. L'ambiguïté et les valeurs de `rapprochement`

| Valeur | Quand | `stock_theorique_import_id` et stock importé |
| --- | --- | --- |
| `"code_barres"` | (a) a trouvé un relevé par code-barres direct | le relevé trouvé |
| `"code_barres_ventes"` | (b) : un seul nom d'article vendu sous ce code-barres, présent dans l'export | le dernier relevé de ce nom |
| `"nom"` | (c) : nom normalisé de la désignation = nom normalisé de l'article relevé | le dernier relevé de ce nom |
| `"ambigu"` | (b) : au moins deux noms distincts, chacun présent dans l'export | **aucun** (null) |
| `"aucun"` | rien de ce qui précède | aucun (null) |

Le moteur tranche, pas la page : la valeur est calculée dans la fonction SQL, les écrans la lisent telle quelle.

Interaction avec les champs existants :

- le stock importé n'entre dans le JSON qu'à travers `imp_stock`, `imp_le`, `imp_id` (l.39) ; pour `"ambigu"` et `"aucun"`, ces trois valeurs sont nulles, exactement comme aujourd'hui pour un produit qui ne trouvait rien ;
- l'instantané Decenium (`lateral ss`, l.52-57) n'est pas touché : un produit ambigu peut donc toujours avoir un `stock_theorique` venu de l'instantané, avec `stock_theorique_source = "decenium_snapshot"`. C'est voulu : l'ambiguïté porte sur l'export, pas sur l'instantané ;
- **pour un produit qui ne trouvait déjà rien et qui reste `"aucun"` ou devient `"ambigu"`, les 35 clés existantes sont identiques octet pour octet ; seule `rapprochement` s'ajoute.** Même garantie pour un produit `"code_barres"` (branche inchangée) ;
- un produit qui passe de rien à `"code_barres_ventes"` ou `"nom"` change par construction : `stock_theorique`, `stock_theorique_le`, `stock_theorique_source`, `stock_theorique_import_id`, les écarts, `stock_reference*` et `comparaison_fiable` en découlent. C'est le changement voulu par le gérant ;
- un produit sans code-barres qui était rapproché par nom en `lower(btrim())` peut changer si A2 retire `lower()` : c'est précisément ce que l'épreuve E7 mesure.

## 4. Index

### 4.1 Ce que #653 a posé (supabase/migrations/20261216120000_stock_etat_index.sql)

- I1, l.59-60 : `stock_releves (site, (nullif(btrim(code_barres),''))) where nullif(btrim(code_barres),'') is not null`. Sert la branche (a). Indexe 0 ligne sur le site pilote.
- I2, l.63-65 : `stock_releves (site, (lower(btrim(article)))) where nullif(btrim(code_barres),'') is null`. Porte le gain mesuré de #653 sur la branche nom.
- I3 : `inventaire_decenium_snapshot_lignes (site, produit_id …)`. Sert `lateral ss`.
- `test_stock_etat_index_20261216.js` (racine du dépôt) affirme ces expressions exactes.

### 4.2 Proposition

- **I4, nouveau, remplace I2** : `create index if not exists idx_stock_releves_site_article_norm_nom on public.stock_releves (site, (public.produits_norm_nom(article)));`. Non partiel, puisque la branche (c) ne filtre plus sur le code-barres du relevé. Il sert trois accès : l'`exists` de (b), le relevé de (b) et le relevé de (c). Variante à mesurer : `(site, (produits_norm_nom(article)), releve_le desc, importe_le desc)`, qui permet de lire directement le dernier relevé au lieu de trier les relevés d'un même article (en moyenne une dizaine par article selon les valeurs par défaut de #653 : 28 000 relevés pour 2 926 articles). La forme retenue est celle que la mesure départage.
- **I2 : supprimé dans la même migration**, après la création d'I4, puisqu'aucune requête ne le lit plus. Si A2 garde `lower()`, I2 est conservé et I4 prend l'expression `lower(produits_norm_nom(article))`.
- **I1 et I3 : conservés**, inchangés. I1 ne coûte presque rien (index partiel vide) et redeviendra utile le jour où l'export portera des codes-barres.
- **I5, retenu après mesure** : `products (site, (nullif(btrim(code_barres),''))) where nullif(btrim(code_barres),'') is not null`. Aujourd'hui `products` n'a que `idx_products_lookup (site, categorie, article, periode_debut)` (supabase/migrations/20260101000000_baseline_pre_existing_schema.sql:1333) : la branche (b) parcourrait toutes les lignes du site pour chaque produit suivi. La mesure de Guardian sur Test (commentaire 7853912748, PR #670) l'a tranché : exactitude conforme, mais 4 503 / 4 721 / 4 283 ms sans I5 pour un plafond de 100 ms ; avec I5, dans une transaction annulée, 31 / 21 / 21 ms. I5 entre donc dans la migration 20261219120000, l'expression et le prédicat recopiés de la jointure de cv.

La requête doit écrire `produits_norm_nom(article)` à l'identique de l'index (même fonction, même schéma résolu par `search_path=public`) : c'est la leçon d'I2 (20261216120000:13).

Objectif : sous 100 ms sur le volume qui reproduit le site pilote, sans perdre le gain de #653.

### 4.3 Protocole de mesure pour Guardian (je ne mesure rien)

Sur NEXUS Test uniquement, sur GO, en réutilisant les outils de #653 et leurs gardes G1 à G5 (outils/stock-etat-volume-test.sql, en-tête) :

1. **Volume.** Étendre `outils/stock-etat-volume-test.sql` (incrément suivant, pas ce tour) pour qu'il écrive aussi, sous un marqueur propre (`categorie = 'VOLUME-SR'`, article préfixé `VOLUME-SR `), la chaîne complète :
   - les `nb_produits` produits suivis (défaut 123), dont 111 actifs ; une majorité avec code-barres ;
   - pour chaque code-barres, une ou plusieurs lignes `products` **du site de test** portant ce code et un article, sur plusieurs périodes ;
   - des relevés `stock_releves` sans code-barres dont l'article est le nom normalisé de ces articles, écrit avec des variations d'espaces (pour éprouver `produits_norm_nom`) et des variations de casse (pour éprouver l'absence de `lower()`) ;
   - **un cas ambigu** : un code-barres porté par deux articles distincts, tous deux relevés ;
   - **un cas faussement ambigu** : un code-barres porté par deux articles dont un seul est relevé (attendu `code_barres_ventes`) ;
   - des produits suivis **sans code-barres**, dont un seul retrouve son relevé par nom ;
   - des produits dont le code-barres n'apparaît dans aucune vente ;
   - des lignes `products` d'un **autre site de test** portant les mêmes codes-barres et d'autres articles relevés sur le site de test (attendu : sans effet) ;
   - le reste des relevés hors produits suivis, jusqu'aux 28 000 relevés et 2 926 articles de #653, puis un second passage à 56 000.
   Le deuxième site doit lui aussi satisfaire G2 (identifiant contenant « test ») ; `outils/stock-etat-volume-retrait.sql` est étendu au nouveau marqueur.
2. **Égalité.** `outils/stock-etat-egalite-json.sql` compare aujourd'hui J0 = J1 = J2 sur un corps constant. Pour ce lot, il faut une variante qui compare avant et après le nouveau corps, **en retirant la clé `rapprochement`**, et qui n'exige l'égalité que pour les produits `"aucun"`, `"ambigu"` et `"code_barres"` (et, si A2 garde `lower()`, pour les `"nom"` déjà rapprochés). J1 (index) et J2 (parcours séquentiel forcé) doivent rester égaux entre eux sur le nouveau corps : les index ne changent pas le résultat.
3. **Plan et durée.** `outils/stock-etat-explain.sql` : empreinte md5 du corps en base, `explain (analyze, buffers)` du corps et de l'appel, médiane de trois passages. Attendu : I4 visible sur les accès par nom ; durée de l'appel sous 100 ms. Une fois sans I5, une fois avec I5, et les deux formes d'I4.
4. **Retrait.** `outils/stock-etat-volume-retrait.sql`, puis vérifier que les deux sites de test ne portent plus aucune ligne marquée.

En Production, après GO du gérant, Guardian relève lui-même les comptes par valeur de `rapprochement` (il attend 94 `code_barres_ventes`, 1 `ambigu`, 1 `nom`). C'est sa mesure ; cette fiche ne la relit pas et ne la compose pas.

## 5. Épreuves et mutants (règle 12.10)

Règle 12.10 (docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md:368) : chaque épreuve a au moins un mutant qui la fait rougir. Deux étages.

### 5.1 Épreuve statique (Node, dans la suite)

`test_stock_rapprochement_<date>.js` (racine du dépôt) lit le fichier de migration et affirme :

- S1 : `create or replace function public.nexus_stock_lire_etat_donnees(p_site text) returns jsonb`, `security definer`, `set search_path`, `set row_security=off`, `set statement_timeout='8s'` ;
- S2 : `set local lock_timeout` présent avant le premier `create` ;
- S3 : les trois `revoke all … from public / anon / authenticated` réaffirmés, aucun `grant` sur `_donnees` ;
- S4 : l'ordre des branches a, b, c dans le texte, `pr.site = p_site` présent, `produits_norm_nom` des deux côtés, `<> ''` présent ;
- S5 : absence de `lower(` dans le rapprochement (ou présence, selon A2) ;
- S6 : l'index I4 avec l'expression exacte que la requête utilise, I2 supprimé après la création d'I4 ;
- S7 : la clé `'rapprochement'` dans le `jsonb_build_object`, avec ses cinq valeurs.

Mutants statiques : retirer `pr.site = p_site` (S4), ajouter `lower(` (S5), passer à `security invoker` (S1), écrire l'index en `btrim(article)` au lieu de `produits_norm_nom(article)` (S6), retirer `lock_timeout` (S2). Chacun doit rougir au moins une assertion.

### 5.2 Épreuves sur banc (Test, transaction annulée)

Un script `outils/stock-rapprochement-epreuves.sql`, à jouer par Guardian sur Test, crée dans une transaction annulée un petit jeu marqué sur deux sites de test, applique le corps cible, appelle la fonction, affirme, puis rejoue chaque mutant (corps muté par `create or replace` dans la même transaction) et exige l'échec.

| Épreuve | Jeu | Attendu |
| --- | --- | --- |
| E1 code-barres direct | relevé portant le code-barres du produit suivi | `"code_barres"`, `stock_theorique_import_id` = ce relevé |
| E2 code-barres par les ventes | produit suivi avec code X ; `products` du site : X → article A ; relevé A (casse identique, espaces variés) | `"code_barres_ventes"`, relevé A le plus récent |
| E3 nom | produit suivi sans code-barres ; relevé dont le nom normalisé égale la désignation | `"nom"` |
| E4 ambigu | X → articles A et B, tous deux relevés | `"ambigu"`, `stock_theorique_import_id` nul, stock importé absent |
| E5 aucun | produit suivi dont le code n'apparaît dans aucune vente et sans nom correspondant | `"aucun"` |
| E6 autre site | X → article C dans `products` d'un autre site ; C relevé sur le site testé | `"aucun"` (ou `"nom"` si la désignation coïncide), jamais `"code_barres_ventes"` |
| E7 casse | relevé dont l'article ne diffère de la désignation que par la casse | `"aucun"` si A2 retire `lower()`, `"nom"` sinon |
| E8 champs inchangés | tout produit `"aucun"`, `"ambigu"` ou `"code_barres"` | les 35 clés égales à celles de l'ancien corps sur le même jeu, dans la même transaction (même `now()`) |
| E9 faux ambigu | X → A (relevé) et B (non relevé) | `"code_barres_ventes"` vers A |
| E10 nom vide | désignation ou article réduit à des espaces | jamais rapproché |

Mutants, chacun doit rougir l'épreuve indiquée :

- **M1 « premier article pris en cas d'ambiguïté »** : `min(x.nom)` utilisé même quand `nb_noms > 1` → E4 rouge ;
- **M2 « ventes d'un autre site »** : `pr.site = p_site` retiré → E6 rouge ;
- **M3a « `lower()` ajouté sans le dire »** : `lower()` des deux côtés de l'égalité de noms → E7 rouge (si A2 retire `lower()`) ;
- **M3b « `lower()` retiré sans le dire »** : symétrique, si A2 garde `lower()` → E7 rouge ;
- **M4 « un autre champ change pour un produit sans rapprochement »** : pour `"ambigu"`, rendre quand même le relevé de A ; ou forcer `stock_theorique_source` à `'import_stock'` quand rien n'est trouvé → E8 rouge ;
- **M5 « ordre inversé »** : (c) avant (b), sur un produit où (b) et (c) mènent à deux relevés différents → E2 rouge ;
- **M6 « `''` non exclu »** → E10 rouge ;
- **M7 « présence dans l'export ignorée »** : `exists` retiré de (b) → E9 rouge.

E8 est la garantie demandée : « aucun autre champ du JSON ne change pour un produit sans rapprochement ». Elle se mesure sur banc, pas en relisant le code.

## 6. Écrans et modules qui lisent la sortie du moteur

Tous passent par le module `nexus-stock-moteur.js`, qui appelle la RPC publique `nexus_stock_lire_etat` (l.7, l.31), laquelle appelle `_donnees` après la garde de site (20260904175723:96-107). `normaliserEtat` (l.34, l.60-74) recopie l'objet avec `...etat` : une clé inconnue comme `rapprochement` traverse sans rien casser.

| Consommateur | Fichier et ligne | Usage | Afficher `rapprochement` ? |
| --- | --- | --- | --- |
| Module moteur | nexus-stock-moteur.js:76-82 (`stockPourUsage`), :91-100 (`expliquer`) | choisit la quantité, explique l'état | **Oui, ici et seulement ici d'abord** : `expliquer` dit aujourd'hui « Ni inventaire physique ni stock théorique rapproché. » (l.95). Pour `"ambigu"`, un détail propre est nécessaire. `expliquer` n'est appelée par aucun écran aujourd'hui : l'écrire ne change rien de visible tant qu'un écran ne l'appelle pas. |
| Chargement des pages | nexus-auth.js:85-86 | injecte le moteur dans App, Cockpit, Scanner, Radar-Manager, Centre-Intelligence | non concerné |
| Décisions de stock | nexus-auth.js:87-88 → nexus-reappro-stock-v1.js:98-111, :144, :155-170 ; nexus-conseiller-stock-v3.js:17-18, :33-67, :105-107 | réassort, cartes Conseiller | non, mais **effet de bord majeur** : voir section 7 |
| Cockpit, section stock | nexus-auth.js:89 → nexus-cockpit-stock-v3.js:68-70, :101, :119 | stock théorique, comparaison | oui, en mention discrète pour `"ambigu"` |
| Scanner | nexus-auth.js:90 → nexus-scanner-stock-v3.js:32-36 | état d'un produit scanné | oui pour `"ambigu"` : c'est l'écran où le pompiste peut lever le doute |
| Radar manager | nexus-auth.js:91 → nexus-radar-stock-v3.js:71-74, :93-99 | compteur « références avec stock théorique disponible » | possible : un compteur « ambigus » ; recommandé plus tard |
| Conseiller, rupture réelle | nexus-conseiller-donnees.js:251-262 | `lireRuptureReelle`, stock réel | non (stock réel, pas théorique) |
| Conseiller, source | nexus-conseiller.js:1109 | nomme la source `nexus_stock_lire_etat` | non |
| Achats | NEXUS-Achats-v1.html:416 (chargement), :1486 ; nexus-achats-import.js:162, :209-216, :269-271, :712, :730 | stock courant de la fiche d'achat | oui pour `"ambigu"`, dans la fiche |
| Conseiller, carte regroupée « théorique seul » (A7 tranché) | nexus-reappro-stock-v1.js:110-111 (état), :155-172 (cartes) ; nexus-conseiller-stock-v3.js:85-94 | une seule carte pour tous les produits en `theorique_seul` | non ; voir 6.1 |

Ne lisent pas le moteur : la page Produits (sa propre règle, section 1), NEXUS-Scanner-Stock-v1.html:301, :336, :475 et le Brief, qui passent par `nexus-stock.js` (`calculerAnalyseStock`).

Épreuves existantes qui citent le moteur et qu'il faudra relire au moment du code : test_achats_pa3_*, test_achats_pa6, test_cockpit_2b, 2c, 4b_quater, isolation_site, r3b, test_moteur_date_lecture, test_moteur_rupture_sources, test_stock_etat_index_20261216.js (I2 y est affirmé : il rougira, voir 7.3), test_stock_etat_volume_20261218.js.

### 6.1 Carte Conseiller regroupée « théorique seul » (A7, tranché par le gérant le 18/12)

Décision : une seule carte Conseiller, « *n* produits à contrôler physiquement avant de décider d'un réassort ». La liste des produits se lit dans la carte, au niveau du détail (niveau 3), avec au plus 10 lignes visibles, une recherche et un tri au-delà de 10. La carte disparaît quand *n* = 0. Aucune urgence ni tendance inventée ; vocabulaire de `nexus-vocabulaire.js`. Cela relève de l'incrément « écran », pas de l'incrément « base ».

Où la carte lit son état aujourd'hui :

- l'état naît dans `analyserLigne` : `ref.nature === 'theorique'` donne `statut = 'theorique_seul'` (nexus-reappro-stock-v1.js:110-111) ;
- `candidatsConseiller` émet aujourd'hui une carte par produit : filtre sur le statut (l.158), puis un `map` qui fabrique `candidate_id = REAPPRO-theorique_seul-<produit_id>` et `ruleId = R-REAPPRO-THEORIQUE_SEUL` pour chaque analyse (l.159-172), avec le texte de l.166-167 ;
- le Conseiller stock concatène ces cartes et retire ses propres cartes produit pour les produits déjà couverts par le réassort, en lisant `produit_id` de chaque carte (nexus-conseiller-stock-v3.js:87-94).

Ce que le moteur rend aujourd'hui : **pas *n***. `analyserSite` rend `{site, actif, config, periode, jours, analyses}` (nexus-reappro-stock-v1.js:152) ; *n* n'existe qu'en comptant `analyses`, ce que la page ne doit pas faire.

Comment le moteur le fournirait, sans que la page compte quoi que ce soit :

- dans `candidatsConseiller`, séparer les analyses `theorique_seul` (même champ `statut`, donc le même état que le réassort) des autres statuts ; les autres statuts gardent une carte par produit, inchangée ;
- si ce groupe n'est pas vide, émettre **une** carte `ruleId = R-REAPPRO-THEORIQUE_SEUL`, `candidate_id = REAPPRO-theorique_seul` (sans `produit_id`), qui porte `nombre`, la taille du groupe calculée dans le moteur, et `produits`, la liste `{produit_id, article, categorie}` du groupe ; si le groupe est vide, n'émettre aucune carte ;
- la page affiche `nombre` tel quel et rend `produits` au niveau 3 (10 lignes visibles, recherche et tri au-delà) : elle ne filtre, ne compte ni ne déduit rien ;
- nexus-conseiller-stock-v3.js:89 construit l'ensemble des produits couverts à partir de `c.produit_id` : il devra aussi lire `c.produits` de la carte regroupée, sinon les cartes `R-STOCK-THEORIQUE-VERIFIER` par produit (l.37-46) réapparaîtraient pour ces mêmes produits, ce qui reviendrait à une carte par produit par un autre chemin.

Épreuve, à écrire dans l'incrément « écran » (Node, sans base) : charger nexus-reappro-stock-v1.js dans un bac à sable avec un faux `NexusStock`, construire un résultat `actif` de trois analyses `theorique_seul` et une `couverture_critique`, puis affirmer :

1. exactement une carte `R-REAPPRO-THEORIQUE_SEUL`, avec `nombre = 3` et trois entrées dans `produits` ;
2. la carte `couverture_critique` reste une carte par produit ;
3. avec zéro analyse `theorique_seul`, aucune carte `R-REAPPRO-THEORIQUE_SEUL` ;
4. au travers de nexus-conseiller-stock-v3.js, aucune carte `R-STOCK-THEORIQUE-VERIFIER` pour un produit du groupe ;
5. statiquement, le code de la carte côté page ne fabrique pas *n* (ni `.length` ni `filter` sur les produits).

Mutants, chacun doit rougir l'épreuve indiquée :

- **« une carte par produit »** : remettre le `map` par produit pour `theorique_seul` → affirmations 1 et 4 rouges ;
- **« carte affichée avec *n* = 0 »** : émettre la carte regroupée sans vérifier que le groupe n'est pas vide → affirmation 3 rouge.

Recette visuelle : celle de Guardian, comme pour le reste de l'incrément « écran ». Aucun code d'écran avant la mesure de Guardian sur l'incrément « base ».

Libellé : oui, un libellé pour l'état ambigu est nécessaire, et un seul. Il entre dans `nexus-vocabulaire.js` (pas en dur dans un écran), par exemple « Stock théorique non rapproché : ce code-barres correspond à plusieurs articles vendus ». La formulation existante de nexus-rapprochement.js:29 (« Rapprochement ambigu : plusieurs articles possibles ») et la clé `departReleveCodeBarres` (nexus-vocabulaire.js:627) servent de modèle. Les autres valeurs n'ont pas besoin de libellé visible. Le passage à l'écran se fait par la recette visuelle de Guardian.

## 7. Qualification, ordre, retour arrière

### 7.1 Qualification

**Changement de comportement de fonction, pas une migration additive.** La signature et le type de retour restent les mêmes, une clé s'ajoute, mais les valeurs rendues changent pour environ 95 produits du site pilote. La catégorie `additive_compatible_avant_code` de docs/deploiement/qualification-ordre-migration-code.json ne suffit pas à elle seule ; la qualification proposée est « changement de comportement, compatible avant code », justifiée ainsi :

- `create or replace` sur la même signature conserve propriétaire et droits : `execute` reste retiré à `public`, `anon` et `authenticated` (20260904175723:91-93) ; la migration réaffirme quand même les trois `revoke` (idempotents) et n'émet aucun `grant` ;
- SECURITY DEFINER, `search_path=public`, `row_security=off`, `statement_timeout='8s'` conservés à l'identique ; le corps n'est pas passé en INVOKER (correction de l'énoncé) ;
- la RPC publique `nexus_stock_lire_etat` et sa garde `nexus_site_autorise` ne sont pas touchées ;
- `set local lock_timeout = '3s'` en tête, comme #653 : `create index` (non concurrent, car une migration est transactionnelle) prend un verrou `share` sur `stock_releves` le temps de la construction ; si un import tient la table, la migration échoue proprement au lieu de bloquer les écritures ;
- aucune table, aucune colonne, aucune donnée modifiée.

Effet métier à faire valider par le gérant **avant** le GO Production : les produits nouvellement rapprochés sans stock réel passent en `stock_reference_nature = 'theorique'`, ce qui place chacun d'eux en `theorique_seul` dans le réassort (nexus-reappro-stock-v1.js:110-111) et produit une carte Conseiller `R-REAPPRO-THEORIQUE_SEUL` « Contrôler physiquement le stock avant de décider d'un réassort » (l.155-170). Avec le code actuel, jusqu'à environ 94 cartes de plus apparaîtraient d'un coup ; l'arbitrage A7, tranché le 18/12, les remplace par une seule carte regroupée, dans l'incrément « écran » (section 6.1).

### 7.2 Ordre migration et code

1. Cette fiche, arbitrages rendus.
2. Incrément « base » : migration (corps + I4 + retrait d'I2 + I5), épreuve statique, script d'épreuves sur banc, extension du volume. Migration avant code : le front ignore la clé nouvelle (`normaliserEtat` la recopie), donc l'ordre migration puis code est sûr.
3. Guardian : volume, égalité, plan et épreuves sur Test ; puis Production sur GO du gérant, et sa propre mesure des comptes par valeur.
4. Incrément « écran » : libellé dans `nexus-vocabulaire.js`, `expliquer`, puis Scanner, Cockpit, Achats ; recette visuelle de Guardian.

### 7.3 Ce que l'ajout d'une migration rougira

- les épreuves de manifeste et d'empreinte (.github/deploiement/test_empreinte_artefact_20260915.js et voisines) : attendu pour tout lot de migrations, à mettre à jour dans le même incrément ;
- test_stock_etat_index_20261216.js, qui affirme I2 : à amender dans le même incrément, en le disant dans la PR ;
- la garde d'ordre des migrations (#70) : l'horodatage doit suivre 20261216120000.

### 7.4 Retour arrière

Une migration de retour, prête dans le même incrément et non appliquée :

- recréer le corps actuel à l'identique (texte de 20260831134506:16-85, sous le nom `_donnees`), avec les mêmes `set` et les trois `revoke` ;
- `drop index if exists` I4 et I5 ;
- recréer I2 à l'identique (20261216120000:63-65), avec `lock_timeout`.

Le retour supprime la clé `rapprochement` : aucun écran ne doit en dépendre de façon bloquante, ce que l'incrément « écran » respecte en traitant l'absence de la clé comme `"aucun"`.

## 8. Arbitrages, avec ma recommandation

- **A1. Portée de la branche nom (c).** Aujourd'hui, réservée aux produits sans code-barres. Recommandation : l'ouvrir à tout produit que (a) et (b) n'ont pas rapproché, y compris un produit dont le code-barres n'apparaît dans aucune vente. Le « 95 avec le repli » de Guardian le suggère, et c'est la règle de Produits (« par code-barres, sinon par nom »).
- **A2. `lower()`.** Recommandation : le retirer, pour que le moteur dise la même chose que la page Produits (`produits_norm_nom`, sensible à la casse). Conséquences en 2.2 ; E7 et la mesure de Guardian sur le rapprochement par nom existant décident si l'on revient en arrière.
- **A3. Ambigu, puis nom ?** Recommandation : non, un code-barres ambigu s'arrête à `"ambigu"`, sans essayer (c). Le code-barres est le signal le plus fort ; le contredire par un nom risquerait un faux rapprochement silencieux.
- **A4. Périodes de `products`.** Recommandation : toutes les périodes du site, l'ambiguïté se comptant sur les noms normalisés distincts présents dans l'export. Alternative : la dernière période seulement (moins d'ambiguïtés dues aux renommages, mais perte des articles non vendus récemment). La mesure de Guardian sur Test départage.
- **A5. Nettoyage du code-barres d'inventaire en (a).** Recommandation : (a) reste strictement inchangée (`p.code_barres` brut) ; (b) nettoie. Aligner (a) serait un changement de plus, sans effet aujourd'hui (export sans code-barres).
- **A6. Règle concurrente `nexus-rapprochement.js`.** Recommandation : suivre la décision du gérant (règle de Produits) et ne pas aligner le moteur sur Optima (accents, minuscules, suffixes) dans ce lot ; consigner la divergence pour un lot ultérieur d'unification.
- **A7. Cartes Conseiller « théorique seul ».** Tranché par le gérant le 18/12 : une seule carte Conseiller regroupée, *n* fourni par le moteur, liste au niveau 3, carte absente à *n* = 0. Incrément « écran » ; détail, épreuve et mutants en section 6.1.
- **A8. Index.** Tranché par la mesure : I4 non partiel sur `produits_norm_nom(article)` remplace I2 dans la même migration ; I1 et I3 inchangés ; I5 ajouté sur `products` (mesure de Guardian 7853912748) ; plafond de 100 ms. La forme longue d'I4 seulement si une mesure ultérieure la justifie.
- **A9. Libellé.** Recommandation : un seul libellé, pour `"ambigu"`, dans `nexus-vocabulaire.js`, d'abord dans `expliquer` et le Scanner ; recette visuelle de Guardian.
- **A10. Nom de la clé et valeur directe.** Recommandation : `rapprochement`, valeurs `"code_barres"`, `"code_barres_ventes"`, `"nom"`, `"ambigu"`, `"aucun"`.

## 9. Ce qu'on ne fait pas

- Pas de passage en SECURITY INVOKER, pas de changement de `search_path`, `row_security` ni `statement_timeout`.
- Pas de modification de la RPC publique, de sa garde de site ni des droits.
- Pas de `gtin14()` (20261123100000) ni de normalisation des chiffres du code-barres : Produits ne le fait pas.
- Pas d'alignement sur `nexus-rapprochement.js` (A6), ni de correction de `chargerStockGap` (NEXUS-Produits-v1.html:2626-2631), ni de `nexus-achats-import.js:121-137`.
- Pas de `set search_path` ajouté à `produits_norm_nom`.
- Pas d'écriture dans `stock_releves`, `products` ou `inventaire_zone_produit` : aucun code-barres n'est recopié d'une table à l'autre ; le rapprochement est calculé à la lecture.
- Pas de lecture de base, pas de mesure, pas d'application de migration par l'agent ; aucune donnée réelle dans le dépôt.
