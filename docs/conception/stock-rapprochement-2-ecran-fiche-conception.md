# STOCK-RAPPROCHEMENT-2, incrément « écran » : fiche de conception

Statut : brouillon de conception, **aucun code**. Base : `origin/production` à `c372cf5a` (migration `20261219130000` appliquée, table `stock_rapprochement_articles` vide).
Fiche de données de référence : `docs/conception/stock-rapprochement-2-fiche-conception.md` (arbitrages A1 à A10, tranchés par Guardian).

## 0. Le problème en une phrase

Aujourd'hui, la table `stock_rapprochement_articles` est en Production et vide : aucun écran ne permet au gérant de dire « cet article du fichier de stock est ce produit sans code-barres ». Sans lui, la règle L du moteur ne sert à rien et les 26 produits sans code-barres ni nom commun restent sans stock importé.

Cette fiche conçoit l'écran de saisie de ces liens, rien d'autre : **aucun code, aucune migration, aucune lecture de base** dans ce tour. Elle suit la section 7 du référentiel v1.3 et les décisions déjà tranchées par Guardian (7854806268, 7856870987, 7871414297). Le chiffre « 26 » vient du commentaire de Guardian 7871414297 (mesure faite par lui) ; je ne l'ai pas vérifié.

Ce que le gérant doit pouvoir faire, en une phrase : **ouvrir un produit sans code-barres, toucher l'article du dernier export qui lui correspond, et voir tout de suite que le produit a un stock importé.**

## 1. Décisions déjà tranchées

Ces points ne sont pas rediscutés ici ; la fiche s'y conforme.

| Décision | Source |
|---|---|
| Écran dans Paramètres Inventaire, onglet Produits, fiche produit, **seulement pour un produit sans code-barres** | A6, 7856870987 |
| Choix **parmi les articles du dernier lot** (règle L : dernier lot publié du site, intention `stock_theorique`, lignes valides `nouvelle`, `connue_modifiee`, `connue_identique`) | A1, 7856870987 |
| **Recherche, sans suggestion ni présélection** : aucune ressemblance de nom | 7854806268 |
| Cas courant en **une action** ; second article = action secondaire, jamais avant le premier lien | A7 |
| **Le gérant du site écrit** (et le créateur autorisé employé du site, correction de Guardian 7871767303) ; un manager qui n'y est pas autorisé voit les liens en lecture avec la phrase « Seul le gérant modifie les liens », jamais un bouton inactif sans explication | A4 |
| Un article lié absent du dernier export est signalé, sans bloquer | A8 |
| Somme brute, aucune conversion de conditionnement | A9 |
| Aucune RPC nouvelle sauf démonstration de nécessité, à présenter comme arbitrage | 7871414297 (relais) |
| Fiche de conception avant le code, recette visuelle par Guardian avant Production | 7856870987 |

Pas d'amorçage, pas de script de pré-remplissage, pas d'import de liens : les liens se saisissent à la main, produit par produit (7854806268).

## 2. État actuel du code (lu, avec fichiers et lignes)

Tout ce qui suit est lu dans le dépôt à `c372cf5a`. Les numéros de ligne sont ceux de `NEXUS-Parametres-Inventaire-v1.html` (2986 lignes) sauf mention contraire.

### 2.1 La page et son accès

- Garde : `nexusRequireGestion(employee)` l.2952, **sans** l'option `{ createur: true }` (nexus-auth.js:443-448). Passent le manager et le gérant ; le créateur est renvoyé vers l'Accueil. Puis `NexusForfait.nexusRequireProfessional` l.2958.
- Le site est celui de l'employé (`siteId = employee.site_id`, l.2957). `managerCourant.role` vaut `manager` ou `gerant` (`nexusEstManager`, nexus-auth.js:436).
- Chargement initial : un `Promise.all` de quatorze lectures l.2960-2965. Le rendu est une réécriture complète du `innerHTML` (`render()`), ce qui impose de protéger un champ de saisie pendant la frappe (voir §5.4).
- Les onglets autres qu'Accueil et Avancé ne sont pas dans la barre (`ONGLETS_BARRE` l.2493) : on y arrive par les cartes de l'Accueil.

### 2.2 Où est « la fiche produit »

**Correction de la fiche de données.** Sa section 7 cite `ouvrirFormulaireProfil` (l.952) et `enregistrerProfilProduit` (l.1004). Ces fonctions appartiennent à l'onglet **Règles** (carte de règle d'un produit, `toggleFicheProduit` l.938, `renderLigneProfilProduit` l.1236) : elles éditent la règle de comptage, pas le produit.

La fiche du produit de l'**onglet Produits** est la ligne `renderLigneProduitInventaire` (l.630-660) : au clic (handler l.2605-2611, état `ligneProduitOuverte` l.355) elle ouvre le panneau `produit-edit-panel` (l.647-658) qui porte la catégorie, la zone et « Dupliquer ces réglages… ». **C'est là que va le bloc.** Il y a une seule ligne ouverte à la fois, et la liste de l'onglet est celle de `produitsInventaire` (tous les produits, actifs ou non), filtrée par une recherche de désignation (l.662-675).

### 2.3 Comment la page lit les produits et le stock

- Produits : `chargerProduitsInventaire` l.364-370, `select('*', ...)` sur `inventaire_zone_produit` filtré par site. La colonne `code_barres` est donc déjà dans chaque objet produit ; **aucune lecture nouvelle pour savoir si le produit a un code-barres.**
- Stock : la page ne lit pas le moteur de stock aujourd'hui (aucune occurrence de `NexusStock` dans la page). Le moteur expose `chargerProduit(site, produitId)` et `invaliderCache(site)` (nexus-stock-moteur.js:53-56, :58), via la RPC `nexus_stock_lire_etat`. Depuis la migration `20261219130000`, l'état d'un produit lié porte `articles_lies_nb`, `articles_lies_presents`, `articles_lies_absents` (tableau de noms), `dernier_export_date`, `rapprochement` et `stock_theorique` (migration l.248-263).

### 2.4 Comment la page écrit

- Les écritures du panneau produit sont des `.update().eq('id')` **sans** `.select()` (l.544-564) : un refus de la base y passe inaperçu. Elles ne servent pas de modèle.
- Les erreurs sont dites par `alert('Erreur — réessayez.')` (23 occurrences) et quatre `confirm()` natifs. Une alerte native est invisible au DOM et le browser pane refuse `prompt()`. Le modèle de confirmation **dans la page** existe : `renderConfirmationDupliquerCategorie` (l.617).
- La trace se fait par un second `insert` dans `inventaire_audit_log` après l'écriture (par exemple l.478-481, `action: 'ajout_produit_inventaire'`). Les deux écritures ne sont pas atomiques. Policy d'insertion : site de l'employé seulement (migration 20260802144312:302).

### 2.5 Ce que la base accorde déjà

- `stock_rapprochement_articles` (migration `20261219130000`) : lecture manager ou gérant du site, **insertion et suppression gérant du site**, ou créateur si `sites.acces_createur_autorise` ; aucune mise à jour ; `grant select, insert, delete` à `authenticated`, rien à `anon`. Un déclencheur refuse un produit d'un autre site (`23514`), un produit inconnu (`23503`) et **un produit qui a un code-barres** (`23514`, règle `nullif(btrim(code_barres), '')`). L'unicité `(site, produits_norm_nom(article))` refuse un article déjà lié (`23505`).
- `import_batches` et `import_row_results` : lecture **manager ou gérant du site seulement**, sans clause créateur (migration 20260821222502:153-175 ; aucune migration plus récente ne les modifie, vérifié par recherche des `create policy` sur ces deux tables). `import_row_results.valeurs` porte `article` et `quantite_theorique` (nexus-import-moteur.js:163-169). Index `(batch_id, statut)` et `(site, intention, cree_le desc)`.

### 2.6 Ce qui manque à la page pour ce bloc

- Aucun jeton `--t-*` (0 occurrence) : la page a sa propre palette `:root` (l.32-39, `--cyan`, `--amber`…). Elle ne charge ni `nexus-theme.js` (0 occurrence : mode sombre seul) ni `nexus-vocabulaire.js` (0 occurrence). Ses libellés portent des emoji (onglets, « ➕ Ajouter », « 🔍 »).
- Aucune épreuve ne garde ce panneau : les tests voisins sont `test_parametres_inventaire_fiche_produit_s3.js` (règle) et `test_parametres_inventaire_reorganisation_ux_20260821.js` ; ils devront être relus au moment du code, pas modifiés ici.

## 3. Où vit l'écran et ce que voit chaque rôle

### 3.1 Emplacement

Dans le panneau `produit-edit-panel` de l'onglet Produits, **sous** la catégorie, la zone et « Dupliquer ces réglages… », un bloc nommé « Article de l'export ». Il n'est rendu que si le produit n'a pas de code-barres. Règle unique : `aUnCodeBarres(produit)` vaut `String(produit.code_barres || '').trim() !== ''`, la même que `nullif(btrim(code_barres), '')` du déclencheur. Un code-barres fait d'espaces ne compte pas.

Un produit inactif reste lié et liable : l'activité d'un produit n'est pas la question de ce bloc.

### 3.2 Ce que voit chaque rôle

| Rôle | Bloc | Écriture |
|---|---|---|
| Gérant du site | liens existants, bouton principal, retrait | oui |
| Manager créateur autorisé (créateur employé du site, `je_suis_createur()` vrai et `acces_createur_autorise` vrai) | idem gérant | oui |
| Manager non créateur, ou créateur sans accord du site | liens existants en lecture, phrase « Seul le gérant modifie les liens. » | non : **aucun bouton d'écriture dans le DOM** |
| Créateur qui n'est pas employé du site (garde créateur seule, consultation externe) | n'atteint pas la page (garde l.2952) | non, hors de cet écran (B4) |
| Employé | renvoyé par la garde | non |

**Qui voit l'écriture (B5 remplacé, Guardian 7871767303).** L'écran propose l'écriture si `managerCourant.role === 'gerant'` **ou** si `je_suis_createur()` est vrai **et** `sites.acces_createur_autorise` est vrai pour le site. Ces deux valeurs sont lues **une seule fois**, au chargement du bloc : la première par la RPC `je_suis_createur` (déjà accordée à `authenticated`), la seconde par `select acces_createur_autorise from sites where site_id = <site>` (la politique `select_sites` laisse un employé lire la ligne de son site, migration 20260904130807:26-30). C'est un choix d'affichage ; **la barrière réelle est la RLS** (insertion et suppression : gérant du site, ou créateur si l'accord est donné). Si l'écran se trompait, la base refuserait et l'écran le dirait (§6.3).

**Ce que la page sait déjà, lu dans le code.** `managerCourant` est l'employé rendu par `nexusRequireAuth()` (NEXUS-Parametres-Inventaire-v1.html:2950 et :2956), dont la ligne vient de `employees` avec `id, username, nom, role, est_createur, site_id` (nexus-auth.js:116). Le **rôle** est donc déjà connu sans lecture nouvelle. `est_createur` aussi, mais c'est la colonne de l'employé, pas l'appel `je_suis_createur()` que la RLS utilise : je ne m'appuie pas sur elle. **Aucun** appel à `je_suis_createur` ni lecture de `acces_createur_autorise` n'existe dans les `.js` et `.html` du dépôt (recherche faite) : ces deux lectures sont nouvelles, deux requêtes légères, à faire à la première ouverture d'un produit sans code-barres, avec la lecture des liens (B7), et gardées en mémoire. Si l'une échoue, le bloc retombe en **lecture seule** avec sa phrase, et ne propose jamais l'écriture sur un doute.

Pour le gérant de NEXUS : son compte sur le site a le rôle `manager` et `je_suis_createur()` vrai. Il entre par la garde de gestion comme manager (nexus-auth.js:443-447), pas par la garde créateur, et ses lectures sur `import_batches` et `import_row_results` passent par le rôle `manager` de son site : il peut donc lister les articles.

La phrase pour le manager remplace les boutons ; elle n'est pas un bouton grisé. Elle apparaît **une fois** par bloc, sous la liste des liens (ou seule, sans lien : « Aucun article lié. Seul le gérant modifie les liens. »).

### 3.3 Ce que ce bloc ne montre pas

- Pas de pastille ni de compteur dans la liste des produits : une carte, une question (« quel article de l'export est ce produit ? »), posée seulement quand on ouvre un produit.
- Pas de bloc pour un produit qui a un code-barres. Seule exception, B6 : des liens **déjà existants** sur un produit qui a ensuite reçu un code-barres, signalés pour pouvoir être retirés.
- Aucune ligne « Suggéré », « Probable », « Plus proche ».

## 4. Le cas courant en une action

Premier écran, produit ouvert, **gérant, produit sans lien** (375x812 comme 1280x800, le bloc est sous le panneau, à portée de défilement court) :

1. Titre du bloc : « Article de l'export ».
2. Une phrase : « Ce produit n'a pas de code-barres : dites quel article du dernier export lui correspond. »
3. Un seul bouton principal : **« Choisir l'article »**.

Le geste, du début à la fin :

1. Toucher « Choisir l'article » : la liste des articles du dernier export s'ouvre sous le bouton (§5).
2. Toucher un article : le lien est créé, la liste se ferme, le bloc affiche l'article lié et, en dessous, ce que le moteur en tire.

**Une décision, deux touches, aucune confirmation.** Le choix d'un article est annulable (« Retirer le lien »), donc il n'est pas confirmé ; seul le retrait l'est (§6.2). Aucune case à cocher, aucun bouton « Valider » après le choix.

Après le premier lien, le bloc montre :

- l'article lié, son nom tel qu'il est dans l'export ;
- une ligne d'effet lue du moteur, pas calculée par la page : « Stock de l'export : 12 » (valeur fictive), avec la date du dernier export (`dernier_export_date`) ;
- « Retirer le lien » (secondaire) ;
- « Ajouter un second article » (lien discret, **absent tant qu'il n'y a pas de premier lien**).

Le second article rouvre la même liste, où l'article déjà lié à ce produit n'apparaît plus comme choix (§5.3). La somme est brute (A9) ; la ligne d'effet dit « somme des articles liés » seulement quand il y en a plusieurs.

Aucun nom de produit, d'article ou de quantité réelle n'apparaît dans cette fiche ; les exemples sont fictifs.

## 5. La liste des articles du dernier lot

### 5.1 Quel lot, et comment le trouver

Même définition que le moteur (migration `20261219130000`, règle L) : le lot `import_batches` du site, `intention = 'stock_theorique'`, `statut = 'published'`, trié par `date_releve` décroissant puis `publie_le` décroissant, premier résultat. Une requête, `limit(1)`. Un lot `superseded` n'est pas publié, donc écarté, comme dans le moteur.

Puis ses lignes dans `import_row_results` : `batch_id` du lot, `statut` dans (`nouvelle`, `connue_modifiee`, `connue_identique`), colonnes lues `valeurs->>article` et `valeurs->>quantite_theorique` seulement. `rejetee` et `doublon_fichier` sont exclus.

**Une seule voix (12.4).** Le tri et les statuts sont écrits à deux endroits : le SQL du moteur et la requête de l'écran. L'épreuve (§10, R12) compare les deux textes : si l'un change sans l'autre, elle rougit. Le choix du lot est une fonction pure du module `nexus-stock-liens-articles.js`, qui ne contient aucun appel réseau.

### 5.2 Aucune RPC nouvelle (arbitrage B2)

Deux lectures directes suffisent, et les deux tables sont déjà lisibles par le manager et le gérant. Une RPC ne se justifierait que si la mesure de Guardian sur le lot réel montrait un lot trop gros pour deux requêtes de 1000 lignes ou une latence visible. **Je ne demande pas de RPC.** Si la mesure la rend nécessaire, ce sera un arbitrage et une migration à part.

### 5.3 La liste affichée

- **Dix lignes visibles au plus**, jamais plus, quel que soit le lot. Chaque ligne : le nom de l'article, rien d'autre (la quantité du lot n'est pas montrée dans la liste : elle n'aide pas à reconnaître l'article et ajoute une voix concurrente à celle du moteur).
- Le nombre `n` d'articles du lot vient **du serveur** : `select(..., { count: 'exact' })` sur la même requête. Il n'est **pas** compté dans la page. Libellé : « 10 premiers articles sur 214 » (valeurs fictives). Si `n` ≤ 10 : « 7 articles » et ni recherche ni tri.
- Au-delà de dix : un champ de recherche et un tri. Tri A à Z par défaut ; second tri « Nouveaux d'abord » (statut `nouvelle` en tête, utile quand le gérant vient d'importer l'article qu'il veut lier). Pas d'autre tri.
- **Un article déjà lié** (à ce produit ou à un autre) n'est pas un bouton. Il reste visible en texte, avec sa raison : « Déjà lié à ce produit » ou « Déjà lié au produit … » (désignation lue dans `produitsInventaire`). Ainsi aucun bouton inactif sans explication, et le gérant qui cherche un article pris comprend pourquoi.
- Les articles absents du dernier export mais encore liés ne sont pas dans cette liste ; ils sont dans le bloc (§7.4).

### 5.4 La recherche

- Champ texte. Il filtre la liste **déjà chargée** par sous-chaîne sur le nom normalisé (minuscules, sans accents, espaces réduits, comme le fait `produits_norm_nom` côté base). Pas d'`ilike` côté serveur : sans accents, `ilike` rate « Éclair » pour « eclair », et il oblige à fabriquer un motif `%` que l'épreuve interdit (fiche de données, §10).
- **Aucune présélection, aucun tri par ressemblance avec la désignation du produit, aucune suggestion.** La désignation du produit n'entre jamais dans le chemin qui construit, trie ou filtre la liste. C'est le mutant M8 du §10.
- Le champ ne doit pas perdre le focus pendant la frappe : la page réécrit tout son `innerHTML` à chaque `render()`. Le bloc met à jour seulement le conteneur de la liste (pas la page entière) et garde la valeur du champ dans son état.
- Avec un filtre, si plus de dix articles correspondent : « 10 premiers résultats, précisez la recherche » **sans nombre** (le nombre serait compté dans la page). Entre un et dix : les lignes. Zéro : « Aucun article ne correspond. »

### 5.5 Taille de la liste et pagination (arbitrage B3)

PostgREST plafonne une réponse à 1000 lignes. L'écran lit le lot par pages de 1000 lignes (`.range`) jusqu'à avoir `n` lignes, avec un plafond de 5 pages (5000). Si `n` dépasse 5000, l'écran le dit (« La recherche porte sur les 5 000 premiers articles sur n ») au lieu de laisser croire qu'elle est complète. **Mesure de Guardian (7871767303)** : le dernier lot du site pilote compte 2 882 lignes, toutes lignes confondues, soit trois pages de 1000 : sous le plafond, la lecture complète tient (B3).

## 6. Écriture, retrait, confirmation

### 6.1 Créer un lien

Un `insert` dans `stock_rapprochement_articles` : `site`, `produit_id`, `article` (le nom tel qu'il est dans le lot, non normalisé). `cree_par` est renseigné par la base (`default auth.uid()`, migration 20261219130000, définition de la table). L'insert est suivi de `.select('id')` ; **si aucune ligne n'est renvoyée, l'écran dit l'échec** au lieu d'afficher un succès. Pendant l'écriture, la ligne choisie porte « Enregistrement… » et la liste ne réagit plus à un second toucher (pas de double lien).

Puis, dans cet ordre : trace dans `inventaire_audit_log` (`entite_type: 'stock_rapprochement_articles'`, `action: 'ajout_lien_article'`, `nouvelle_valeur: { produit_id, article }`, `acteur_id`), invalidation du cache du moteur pour le site, relecture de l'état de **ce** produit par `chargerProduit`, et nouveau rendu du bloc.

La trace est un second `insert`, comme partout sur la page (§2.4) ; elle n'est pas atomique avec le lien. Un échec de trace n'annule pas le lien et n'affiche pas d'erreur au gérant ; il est écrit dans la console. C'est l'arbitrage B9 : alternative (déclencheur de base) écartée, car elle demande une migration, hors de ce lot.

### 6.2 Retirer un lien : confirmation dans la page

« Retirer le lien » ouvre, **dans le bloc**, une confirmation sur le modèle de `renderConfirmationDupliquerCategorie` (l.617), pas un `confirm()` natif (invisible au DOM, refusé par le browser pane). Texte : « Retirer le lien avec l'article « … » ? Le produit n'aura plus ce stock importé. » ; si c'est le **dernier** lien : « … Le produit n'aura plus de stock importé. » Deux boutons : « Retirer » et « Garder le lien ». Le focus va sur « Garder le lien » (action la moins destructrice).

L'écriture : `delete().eq('id', lien.id).select('id')`, même vérification d'une ligne touchée ; trace `retrait_lien_article` avec `ancienne_valeur: { produit_id, article }` ; puis cache, relecture du produit, rendu.

### 6.3 Écritures refusées

| Cas | Signal | Phrase |
|---|---|---|
| Un manager (ou autre) force l'écriture | aucune ligne renvoyée, ou code `42501` | « Seul le gérant modifie les liens. » |
| Article déjà lié à un autre produit | `23505` | « Cet article est déjà lié au produit … » (désignation lue côté page, sans second appel) |
| Le produit a reçu un code-barres entre-temps | `23514` | « Ce produit a un code-barres : il ne se lie pas à une liste d'articles. » |
| Produit supprimé | `23503` | « Ce produit n'existe plus. Rechargez la page. » |
| Réseau ou autre | erreur sans code connu | « Le lien n'a pas été enregistré. Réessayez. » avec un bouton « Réessayer » qui relance la même écriture |

Aucune phrase ne contient « Erreur — réessayez. » seul, ni un nom de colonne, ni un code. Les phrases passent par le vocabulaire (§8). `alert()` n'est pas utilisé.

### 6.4 Pas de mise à jour, pas de remplacement

Un lien ne se modifie pas (aucune politique de mise à jour). Pour changer d'article : retirer, puis choisir. Pas de bouton « Remplacer » : il masquerait deux écritures dans un geste.

## 7. États de l'écran

Le bloc a quatre familles d'états, dites en français, chacune avec sa raison (12.3 : « Non disponible » n'est jamais un zéro).

### 7.1 Chargement

- Lecture des liens du site : « Chargement des liens… ».
- Ouverture de la liste : « Chargement des articles du dernier export… ».
- Le bloc a une hauteur réservée pendant le chargement (pas de décalage de mise en page à l'arrivée de la liste, CLS 0).

### 7.2 Aucune donnée

| Situation | Phrase |
|---|---|
| Aucun lot de stock publié pour ce site | « Aucun export de stock n'a encore été importé pour ce site. » (pas de bouton « Choisir l'article » : il n'aurait rien à ouvrir) |
| Lot publié, aucune ligne valide | « Le dernier export ne contient aucun article valide. » |
| Produit sans lien | « Aucun article lié. » + bouton (gérant) ou phrase de droit (manager) |

### 7.3 Erreur lisible

Lecture des liens, du lot ou de ses lignes impossible : « Les articles du dernier export ne se sont pas chargés. » + bouton **« Réessayer »** qui relance la lecture qui a échoué. Pas de code, pas de trace technique à l'écran ; le détail va dans la console.

### 7.4 Donnée non fiable ou à signaler

- **Article lié absent du dernier export (A8)** : la ligne de l'article lié porte « absent du dernier export » ; il compte zéro, il ne bloque rien. La phrase vient du moteur (`articles_lies_absents`) : l'écran ne compare pas les noms lui-même.
- **Aucun article lié présent** (`liste_absente`) : « Aucun article lié dans le dernier export. » Le produit n'a pas de stock importé, et l'écran n'affiche pas un zéro.
- **Le moteur ne répond pas** après un lien réussi : le lien reste affiché, la ligne d'effet dit « Stock de l'export non disponible pour l'instant » (jamais 0).

### 7.5 Droit refusé

Voir §3.2 (manager) et §6.3 (refus de la base). Un seul libellé pour les deux : « Seul le gérant modifie les liens. »

## 8. Vocabulaire

Constitution article 12 : le lexique est dans `NexusVocab`. Les phrases de l'écran vivent dans un **petit fichier** `nexus-vocabulaire-stock-liens.js`, qui ajoute `NexusVocab.stockLiens` au même espace de noms (arbitrage B10). Raison : la page n'a aucune occurrence de `nexus-vocabulaire.js`, qui pèse 88 081 octets (taille lue dans #674) pour une trentaine de phrases ici. Si Guardian préfère un seul fichier, les mêmes clés vont dans `nexus-vocabulaire.js` sans autre changement.

La tournure de la consigne, « dites quel article du dernier export lui correspond », est celle que Guardian a retenue (7871767303) : elle est reprise telle quelle dans `consigne`, et dans aucun autre endroit.

Clés proposées (texte final, français naturel, sans tiret cadratin, sans emoji) :

| Clé | Phrase |
|---|---|
| `titre` | Article de l'export |
| `consigne` | Ce produit n'a pas de code-barres : dites quel article du dernier export lui correspond. |
| `choisir` | Choisir l'article |
| `second` | Ajouter un second article |
| `retirer` | Retirer le lien |
| `aucunLien` | Aucun article lié. |
| `droitManager` | Seul le gérant modifie les liens. |
| `aucunExport` | Aucun export de stock n'a encore été importé pour ce site. |
| `exportVide` | Le dernier export ne contient aucun article valide. |
| `chargementLiens` | Chargement des liens… |
| `chargementArticles` | Chargement des articles du dernier export… |
| `erreurLecture` | Les articles du dernier export ne se sont pas chargés. |
| `reessayer` | Réessayer |
| `dixSurN(n)` | 10 premiers articles sur {n} |
| `nArticles(n)` | {n} article / {n} articles |
| `dixResultats` | 10 premiers résultats, précisez la recherche. |
| `aucunResultat` | Aucun article ne correspond. |
| `dejaLieCeProduit` | Déjà lié à ce produit |
| `dejaLieAutre(nom)` | Déjà lié au produit {nom} |
| `absentExport` | absent du dernier export |
| `listeAbsente` | Aucun article lié dans le dernier export. |
| `effet(n, date)` | Stock de l'export : {n} (au {date}) |
| `effetIndisponible` | Stock de l'export non disponible pour l'instant. |
| `confirmerRetrait(article)` | Retirer le lien avec l'article « {article} » ? Le produit n'aura plus ce stock importé. |
| `confirmerRetraitDernier(article)` | Retirer le lien avec l'article « {article} » ? Le produit n'aura plus de stock importé. |
| `retraitOui` / `retraitNon` | Retirer / Garder le lien |
| `erreurDejaLie(nom)` | Cet article est déjà lié au produit {nom}. |
| `erreurCodeBarres` | Ce produit a un code-barres : il ne se lie pas à une liste d'articles. |
| `erreurProduit` | Ce produit n'existe plus. Rechargez la page. |
| `erreurEcriture` | Le lien n'a pas été enregistré. Réessayez. |
| `orphelin` (B6) | Ce produit a un code-barres : ses liens ne comptent plus. |

Décimale et espaces : les nombres passent par le formateur français existant ; l'espace insécable sépare le nombre de l'unité. La date suit le format français de la page (`fmtDateFr`, utilisée l.1208).

Le moteur dit déjà « 1 article lié absent du dernier export » côté carte de stock (fiche de données, §3) ; l'écran dit « absent du dernier export » sur la ligne de l'article. Les deux phrases viennent de la même clé dans `stockLiens` pour ne pas diverger (12.4).

## 9. Design, accessibilité, 375x812 et 1280x800

Cette section décrit le bloc et ne juge pas son apparence : aucun rendu n'a été produit dans ce tour. Les mesures seront lues dans le DOM et les styles (rectangles, contrastes calculés) à l'incrément de code.

### 9.1 Composants et jetons

- Composants existants uniquement : le panneau `produit-edit-panel`, les boutons `btn-primary` et `btn-ghost` de la page, le champ `champ-recherche`. Aucun composant nouveau. **Réserve (arbitrage B11)** : ces trois classes ont leur propre palette locale et un rayon de 10 px (l.100-104), pas les jetons `--t-*` ni les rayons 12 et 8 de la directive. Le bloc les réutilise telles quelles, pour qu'il ressemble au reste de la page, et ne met en `--t-*` que ce qu'il ajoute (cadre, ligne d'article, texte d'état). Cette différence est une exception de charte écrite au §14.
- Jetons : la page n'a aucun `--t-*` (§2.6). Le bloc a sa feuille `nexus-stock-liens-articles.css`, avec un bloc `:root` qui définit les seuls `--t-*` utilisés, et rien d'autre en dur. **Une couleur hexadécimale n'est permise que dans ce `:root`** (épreuve R11). Pas de mode Jour : la page n'en a pas (aucun `nexus-theme.js`).
- Police : IBM Plex Sans (texte), IBM Plex Mono pour les noms d'articles techniques si le gérant en voit de brefs ; la page charge déjà les deux.
- Rayons : 12 px pour la carte du bloc, 8 px pour les boutons et la ligne d'article. Durées : `--m-*` ; **aucune animation** sur un état Bloquant ou Inconnu (le bloc n'en a pas).
- Aucun emoji dans le bloc, aucune icône inventée (`nexus-icones.js` d'abord, demande sur #409 sinon).

### 9.2 375 x 812

- Le bloc est une colonne : titre, phrase, bouton. Le bouton principal fait toute la largeur ; hauteur tactile d'au moins 44 px.
- La liste ouverte est limitée à dix lignes de 44 px au moins ; elle défile **dans** la page, pas dans un conteneur à défilement propre (pas de piège de défilement).
- Premier écran sans défiler : le panneau ouvert est sous sa ligne de produit ; la consigne et le bouton sont dans la première fenêtre quand le produit est en haut de liste. Le clavier mobile ouvert (recherche) ne doit pas cacher la ligne choisie : le champ reste au-dessus de la liste.

### 9.3 1280 x 800

La page est une colonne de 460 px (`.phone`, l.44) dans la coquille desktop ; le bloc ne change pas la largeur et n'ajoute aucune seconde colonne. Il tient dans la colonne sans débordement horizontal.

### 9.4 Accessibilité

- Le bloc est une région nommée (`role="group"`, `aria-labelledby` sur le titre).
- « Choisir l'article » : `aria-expanded` et `aria-controls` vers la liste. La liste est une liste de boutons (`<ul>` de `<button>`), un bouton par article choisissable, le nom de l'article comme libellé accessible.
- Les articles déjà liés sont du texte (`<li>` sans bouton), pas des boutons `disabled`.
- Statuts : « Chargement… », les erreurs et « Enregistrement… » sont dans une zone `aria-live="polite"`. Les erreurs ont `role="alert"`.
- Retrait : le focus entre dans la confirmation sur « Garder le lien », et revient sur « Retirer le lien » à la fermeture. Échap ferme la liste et la confirmation.
- Contraste texte : au moins 4,5 contre 1 sur le fond du bloc, mesuré par calcul sur les valeurs de jetons (méthode du test de contraste de PS-ENTETE), jamais à l'œil.
- La couleur ne porte jamais seule l'information : « absent du dernier export » est écrit.

### 9.5 Recette (12.10)

Largeurs 320, 375, 390, 430, 768, 1024, 1280, 1440 ; jeux nommés : `0` lien, `1` lien, `2` liens, `absent` (un lien absent de l'export), `n=0`, `n=7`, `n=11`, `n=214`, `refuse` (manager). Aucun chevauchement ni débordement, épreuve sur les rectangles ; CLS à 0 mesuré avec `PerformanceObserver`. La recette visuelle est celle de Guardian ; Safari iOS revient au gérant (12.10).

## 10. Épreuves et mutants (règle 12.10)

Règle 12.10 : chaque règle garde une épreuve, chaque épreuve a au moins un mutant qui la fait échouer, joint au compte rendu de livraison. Les épreuves seront écrites avec le code ; cette fiche fixe lesquelles et leurs mutants. Aucune n'est écrite ni exécutée dans ce tour.

Fichiers prévus : `test_stock_liens_articles_ecran_<date>.js` (module pur et DOM de la page en banc local, sur le modèle de `test_stock_rapprochement_ecran_20261220.js` de #671) et, pour R12, une lecture du texte de la migration `20261219130000`.

| # | Règle | Épreuve | Mutants (doivent rougir) |
|---|---|---|---|
| R1 | Le bloc n'existe que pour un produit sans code-barres, même règle que le déclencheur | jeux : `null`, `''`, `'   '`, `'123'` ; bloc présent pour les trois premiers, absent pour le dernier | bloc rendu pour un produit avec code-barres ; `'   '` traité comme un code-barres |
| R2 | Aucune suggestion ni présélection par ressemblance de nom (**M8**) | produit dont la désignation est identique à un article : la liste n'est ni réordonnée, ni filtrée, ni marquée (`aria-selected`, `checked`, `autofocus`, classe de mise en avant absents) ; analyse statique : `designation` n'apparaît pas dans le chemin liste/tri/filtre ; absence de `ilike`, `similarity`, `levenshtein`, `%` | **présélection par ressemblance de nom** ; tri de la liste selon la proximité avec la désignation ; ajout d'un `ilike` dans la requête |
| R3 | Cas courant en une décision : ouvrir la liste, toucher l'article | banc DOM : un clic sur « Choisir l'article », un clic sur un article, un `insert` | bouton « Valider » ajouté après le choix ; confirmation avant création |
| R4 | Qui écrit : gérant, ou créateur autorisé ; les autres lisent, avec la phrase | quatre cas : **gérant** : boutons d'écriture présents ; **manager créateur autorisé** (`je_suis_createur` vrai, `acces_createur_autorise` vrai) : **écriture proposée** ; **manager non créateur** : **lecture seule**, aucun `button`/`[data-action]` d'écriture, phrase « Seul le gérant modifie les liens » présente une fois ; **créateur sans accord du site** : lecture seule ; une des deux lectures en échec : lecture seule ; ces deux valeurs sont lues une seule fois | **test sur le seul rôle `gerant`** (le manager créateur autorisé perd l'écriture) ; **écriture pour un manager non créateur** ; écriture proposée au créateur sans accord du site ; **bouton inactif sans explication** (`disabled` sans texte voisin) ; phrase absente ; relecture de la RPC à chaque rendu |
| R5 | Dix lignes visibles au plus | `n` = 0, 1, 10, 11, 214, 5000 : jamais plus de dix `li` | plafond retiré ; plafond à 11 ; « tout afficher » |
| R6 | Le nombre `n` vient du serveur | réponse simulée `count = 214` pour dix lignes lues : le libellé dit 214 ; avec `count` nul, la page dit l'état d'erreur de lecture, pas 10 | **comptage dans la page** (`rows.length` ou `filter().length` comme `n`) |
| R7 | Une écriture se prouve : une ligne touchée | `insert` et `delete` simulés rendant `[]` : l'écran dit l'échec | succès affiché sans lire la réponse ; `.select('id')` retiré |
| R8 | Le retrait est confirmé dans la page, jamais par un dialogue natif | clic sur « Retirer le lien » ne déclenche aucun `delete` ; la confirmation est dans le DOM ; `confirm(` et `alert(` absents du bloc | `delete` direct ; `confirm()` natif |
| R9 | Aucun bouton sans destination, aucun `disabled` sans phrase | chaque `button` du bloc porte une action câblée dont le gestionnaire existe ; chaque `disabled` a un `aria-describedby` vers un texte | bouton sans gestionnaire ; `disabled` nu |
| R10 | Tous les textes viennent du vocabulaire, français naturel | aucune chaîne française littérale dans le code du bloc ; aucune phrase de `stockLiens` ne contient un tiret cadratin ni un emoji | phrase écrite en dur dans la page ; tiret cadratin dans une phrase |
| R11 | Jetons `--t-*`, aucune couleur en dur hors `:root`, aucun emoji | analyse de `nexus-stock-liens-articles.css` et du balisage du bloc | couleur hexadécimale hors `:root` ; emoji dans un libellé |
| R12 | Même dernier lot que le moteur (12.4) | le module construit le même tri (`date_releve` desc puis `publie_le` desc), les mêmes statuts (`nouvelle`, `connue_modifiee`, `connue_identique`), `statut = 'published'` que le texte de la migration | tri sur `cree_le` ; `rejetee` inclus ; `superseded` accepté |
| R13 | La page n'additionne rien (12.4) | la quantité affichée est `stock_theorique` de l'état du moteur ; aucun opérateur `+` ni `reduce` sur des quantités dans le bloc | somme calculée dans la page |
| R14 | `?v=` changé sur tout script ou feuille modifié, et sur chaque page qui le charge | test de version existant du dépôt | version non changée |
| R15 | Recherche sans accents, sans perte de focus | « eclair » trouve « Éclair » (valeurs fictives) ; la valeur du champ survit à un rendu | recherche sensible aux accents ; rendu complet de la page à chaque frappe |
| R16 | Aucun refus de la base n'est muet | `42501`, `23505`, `23514`, `23503`, erreur réseau : chacun donne sa phrase du §6.3 | un code non traité qui n'affiche rien |

Limite assumée : ces épreuves lisent des réponses simulées et le DOM d'un banc. Elles ne prouvent ni la RLS réelle, ni le comportement du moteur sur un lot réel, ni le rendu dans le shell desktop. Ces trois preuves appartiennent à la recette de Guardian sur Test.

## 11. Découpage en incréments

**Leçon de #671** : Guardian a refusé de fusionner du code sans consommateur. Chaque incrément ci-dessous est donc consommé par la page dès sa livraison.

### Incrément E0 : jeu de lot pour Test (VOLUME-SR2 écran)

Test n'a **aucun lot `stock_theorique` avec lignes** (mesure de Guardian, 7871767303) : sans jeu, la recette de E1 ne peut ni ouvrir la liste, ni montrer « 10 premiers articles sur n », ni exercer un lien. E0 est donc **un script de CC, joué par Guardian sur Test**, et rien d'autre.

- Ce que le script devra faire (**non écrit dans ce tour**) : créer sur Test un lot publié d'intention `stock_theorique` avec des lignes fictives de statuts `nouvelle`, `connue_modifiee`, `connue_identique`, plus quelques `rejetee` et `doublon_fichier` qui ne doivent **pas** apparaître dans la liste ; un volume voisin du lot réel (de l'ordre de 2 900 lignes, pour exercer les trois pages de 1000 et le « n » du serveur) ; des noms fictifs, dont deux qui ne diffèrent que par les accents ou la casse (test de la recherche et de l'unicité normalisée) ; au moins un article déjà lié, un article absent d'un lot plus ancien, un lot `superseded` et un lot plus ancien par `date_releve` mais publié plus tard (pour prouver le tri de la règle L).
- Forme : un fichier dans `outils/`, sur le modèle de `outils/stock-rapprochement2-volume-test.sql`, avec son retour arrière (suppression des lots créés, par identifiant noté à la création). **Aucune écriture en Production, aucun nom réel.** La mesure et l'exécution appartiennent à Guardian ; le script ne contient aucun identifiant de site réel (le site de Test est passé en paramètre).
- Livré **avant** la recette de E1, et idéalement avant le code, pour qu'il serve aux deux.

### Incrément E1 : le cas courant, complet

Le gérant lie un article à un produit, le voit, le retire. C'est le plus petit incrément qui rend un service réel (un lien qu'on ne peut pas défaire serait dangereux, donc le retrait en fait partie).

- Module pur `nexus-stock-liens-articles.js` : choix du lot, statuts, normalisation de nom, filtre, tri, règle `aUnCodeBarres`, règle d'affichage par rôle.
- `nexus-vocabulaire-stock-liens.js` : les phrases du §8.
- `nexus-stock-liens-articles.css` : le bloc, avec ses `--t-*`.
- Page : bloc dans `produit-edit-panel`, lecture paresseuse des liens du site à la première ouverture d'une fiche sans code-barres, liste (dix lignes, recherche et tri au-delà), création, retrait confirmé, états du §7 sauf 7.4, phrases de refus du §6.3.
- Épreuve R1 à R16 sauf ce qui touche les absents et l'orphelin.
- Aucune migration, aucune RPC, aucune lecture de Production par le code. `?v=` de la page et de chaque script nouveau.

### Incrément E2 : second article, absents, liens orphelins

- « Ajouter un second article » après le premier lien (A7) ; somme brute annoncée par « somme des articles liés ».
- Signalement « absent du dernier export » et phrase `liste_absente` (A8), lus de l'état du moteur.
- Produit qui a reçu un code-barres alors qu'il porte des liens (B6) : phrase `orphelin` et retrait possible pour le gérant.
- Épreuves correspondantes et leurs mutants.

### Hors incrément, à demander à Guardian

- Mesure de la taille réelle d'un lot (B3) : **faite** par Guardian, 2 882 lignes, sous le plafond de 5 pages.
- Recette visuelle sur Test après chaque incrément, puis GO du gérant pour Production.
- Le câblage des cartes du Conseiller (#671) et l'incrément 1 d'OPTIMA-CONTROLE-STOCK ne sont pas dans cette fiche.

### Ordre

E0 (jeu de lot, joué par Guardian), E1, recette Guardian sur Test, E2, recette. Je ne fusionne ni ne déploie rien.

## 12. Ce qu'on ne fait pas

- **Aucun code, aucune migration, aucune lecture de base** dans ce tour (cette fiche), et aucun nom, article ou quantité réels.
- Aucun rapprochement par ressemblance de nom, aucune suggestion, aucune présélection, aucun amorçage, aucun import de liens, aucune distance d'édition (7854806268).
- Pas d'écran pour un produit qui a un code-barres, sauf le signalement des liens orphelins (B6).
- Pas de facteur de conditionnement ni de conversion d'unité : somme brute (A9).
- Pas de mise à jour d'un lien, pas de bouton « Remplacer ».
- Pas d'écriture pour un manager non autorisé, pas de bouton grisé, pas d'écriture pour un créateur qui n'est pas employé du site (B4).
- Pas de nouvelle RPC, pas de nouveau privilège de base, pas de nouvel index.
- Pas de compteur ni de pastille dans la liste des produits.
- Pas de dialogue natif (`alert`, `confirm`, `prompt`) dans le bloc.
- Pas de câblage de la carte regroupée de #671, pas de ligne de contrôle d'OPTIMA, pas de changement du moteur de stock.
- Pas de refonte de la page en `--t-*` ni de remplacement de ses emoji (lot CHARTE-EMOJIS, plus tard).
- Pas de toucher à #671, #674 ni aux autres PR.

## 13. Arbitrages, avec ma recommandation

Numérotés B pour ne pas les confondre avec A1 à A10 de la fiche de données. Chaque ligne dit ma recommandation ; aucune n'est supposée acquise.

| # | Question | Recommandation |
|---|---|---|
| B1 | Où va le bloc : panneau du produit de l'onglet **Produits** (`produit-edit-panel`) ou carte de règle de l'onglet Règles (`ouvrirFormulaireProfil`, citée par la fiche de données) ? | **Panneau de l'onglet Produits.** Les fonctions citées par la fiche de données éditent la règle de comptage, pas le produit (§2.2). Correction de référence, sans changement de décision. |
| B2 | Une RPC pour lire le dernier lot ? | **Non.** Deux lectures directes (lot, puis lignes) sur des tables déjà lisibles par le manager et le gérant. À rouvrir seulement si la mesure de B3 montre un lot trop gros. |
| B3 | Recherche : filtre côté client sur le lot chargé, ou `ilike` côté serveur ? Et taille limite ? (validé, mesure faite) | **Filtre côté client**, sans accents, sur le lot lu par pages de 1000 jusqu'à `n` (plafond 5 pages, dit à l'écran au-delà). `n` vient du serveur (`count: 'exact'`). **Mesure de Guardian (7871767303), lue le 19/12 et filtrée par site** : le dernier lot `stock_theorique` publié du site pilote compte **2 882 lignes** dans `import_row_results`, toutes lignes confondues (donc au plus 2 882 articles valides), sous le plafond de 5 pages : **B2 reste fermé**. Test n'a aucun lot avec lignes : E0 ci-dessous. |
| B4 | Le créateur écrit-il par cet écran ? (reformulé, Guardian 7871767303) | **Le créateur qui n'est pas employé du site (garde créateur seule) reste hors de l'écran** : la page le renvoie et les tables d'import ne lui sont pas lisibles. **Le créateur employé du site écrit** : c'est le cas du gérant de NEXUS, rôle `manager` avec `je_suis_createur()` vrai, qui entre par la garde de gestion. Aucune migration, aucun changement de garde. |
| B5 | Comment l'écran sait-il qui peut écrire ? (remplacé) | **Rôle `gerant`, ou `je_suis_createur()` vrai et `acces_createur_autorise` vrai pour le site**, ces deux valeurs lues une seule fois (RPC et colonne de `sites`, §3.2). Affichage seulement ; la RLS reste la barrière et un refus est dit (§6.3). En cas d'échec de lecture : lecture seule. |
| B6 | Un produit qui a reçu un code-barres après avoir été lié : montrer ses liens ? | **Oui, sans bloc de choix** : une phrase « Ce produit a un code-barres : ses liens ne comptent plus. » et « Retirer le lien » pour le gérant, sinon le lien devient invisible et impossible à nettoyer. En E2. |
| B7 | Quand lire les liens existants ? | **Paresseusement**, à la première ouverture d'un produit sans code-barres, une requête pour tout le site, gardée en mémoire et rafraîchie après chaque écriture. Pas dans le `Promise.all` initial de la page (déjà quatorze lectures). |
| B8 | Un article déjà lié apparaît-il dans la liste ? | **Oui, en texte avec sa raison**, jamais en bouton inactif (« Déjà lié au produit … »). |
| B9 | La trace d'audit est un second `insert`, non atomique avec le lien. Acceptable ? | **Oui, comme partout sur la page** ; l'échec de trace n'annule pas le lien et va dans la console. Un déclencheur de base serait plus sûr mais demande une migration ; à rouvrir si Guardian veut une trace garantie. |
| B10 | Où vivent les phrases ? | **Petit fichier `nexus-vocabulaire-stock-liens.js`** qui ajoute `NexusVocab.stockLiens`, plutôt que de faire charger à la page les 88 081 octets de `nexus-vocabulaire.js` pour une trentaine de phrases. Alternative sans autre changement : les mêmes clés dans `nexus-vocabulaire.js`. |
| B11 | Composants existants (palette locale, rayon 10) ou jetons `--t-*` et rayons 12 et 8 ? | **Réutiliser les classes existantes** de la page (`btn-primary`, `btn-ghost`, `champ-recherche`) et mettre en `--t-*` seulement ce que le bloc ajoute. Exception de charte écrite au §14. Les pages existantes ne sont pas reprises pour uniformiser leurs rayons (référentiel 5, Cartes). |
| B12 | Un incrément ou deux ? | **Deux** : E1 cas courant complet (lier, voir, retirer), E2 second article, absents et orphelins. Chacun est consommé par la page. |

Questions que cette fiche **ne pose pas** : l'ordre de tri des lots, les statuts valides, la somme brute, le droit du manager, l'absence de suggestion. Elles sont tranchées.

## 14. Compte rendu de conformité

Compte rendu de conformité au référentiel v1.3 et à la compétence `nexus-design-experience`, pour une fiche sans code. Ce que j'affirme est lu dans le dépôt ; ce que je ne prouve pas est dit.

### Fiche au format de la section 7 du référentiel

1. Utilisateur cible : gérant (écriture), manager (lecture).
2. Besoin principal : dire quel article du dernier export correspond à un produit sans code-barres.
3. Trois informations à comprendre en premier : l'article lié (ou « Aucun article lié »), l'effet sur le stock importé, la date du dernier export.
4. Actions : « Choisir l'article » (ouvre la liste du dernier export), toucher un article (crée le lien), « Retirer le lien » (ouvre la confirmation), « Ajouter un second article » (E2).
5. Canevas : bloc dans un panneau existant, pas de nouvelle page ; aucun bloc A à E ajouté.
6. Composants réutilisés : `produit-edit-panel`, `btn-primary`, `btn-ghost`, `champ-recherche`, modèle de confirmation l.617.
7. Réservé aux détails : règle L (dans la fiche de données), sources de la liste (§5).
8. Premier écran à 375 x 812 et 1280 x 800 : titre, consigne, bouton (§4, §9) ; non vérifié par un rendu.
9. États : chargement, aucune donnée, erreur, donnée à signaler, droit refusé (§7).
10. Exceptions à la charte : voir ci-dessous.
11. Maquette : aucune, le changement est un bloc de texte et de boutons dans un panneau existant ; Guardian jugera le rendu à la recette.

### Droit d'écriture

L'affichage de l'écriture suit la règle de la RLS (gérant du site, ou créateur autorisé employé du site) : il n'y a plus de réserve sur l'accord A4 à ce point. Ce que l'écran ne prouve pas : la valeur réelle de `je_suis_createur()` pour un compte donné, lue à l'exécution et jugée à la recette sur Test par Guardian.

### Exceptions à la charte

- B11 : trois classes existantes de la page à palette locale et rayon 10 px, réutilisées telles quelles.
- La page n'a pas de mode Jour ; le bloc n'en ajoute pas.
- Les emoji de la page (onglets, « Ajouter », « Rechercher ») restent ; le bloc n'en ajoute aucun. Lot CHARTE-EMOJIS à part.

### Règles appliquées

12.3 (quatre états, « Non disponible » jamais un zéro : §7.4), 12.4 (une voix : R12 et R13, la quantité vient du moteur), 12.10 (règle, épreuve, mutants : §10), référentiel 5 (jetons, rayons, aucun emoji), Constitution article 12 (vocabulaire : §8).

### Ce que je n'ai pas prouvé

- **Aucun rendu** : rien n'est écrit en code ; les mesures de largeur, de contraste et de CLS sont des intentions de recette, pas des résultats.
- **Aucune lecture de base** de ma part : la taille d'un lot réel (2 882 lignes) vient de la mesure de Guardian (7871767303), pas de moi ; je ne sais pas combien de produits sans code-barres existent par site. Le « 26 » vient de Guardian (7871414297).
- Le corps de `je_suis_createur()` n'est pas dans les migrations du dépôt (seulement des `alter function` de `search_path`) : je m'appuie sur son usage dans les politiques et sur l'affirmation de Guardian qu'il est accordé à `authenticated`.
- La RLS réelle de `stock_rapprochement_articles`, `import_batches` et `import_row_results` est lue dans les migrations du dépôt, pas sur la base.
- Les noms de colonnes de `valeurs` (`article`, `quantite_theorique`) viennent du moteur d'import (nexus-import-moteur.js:163-169), pas d'un lot réel.
- Les mutants et épreuves du §10 sont décrits, pas écrits : leur capacité à rougir n'est pas démontrée.
- La charge du bloc sur la page (quatorze lectures déjà) n'est pas mesurée.

### Fichier

Un seul fichier : `docs/conception/stock-rapprochement-2-ecran-fiche-conception.md`. Aucun autre fichier du dépôt n'est modifié.

