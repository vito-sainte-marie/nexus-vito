# MULTISITE-C2 : fiche de conception

Statut : conception seule, aucun code ni migration dans ce lot de documentation. Lecture d'agent sur banc, à la tête `origin/production` du 18/12, non rejouée contre une base.

Sources : inventaire C1 étape A (commentaire Guardian 7827977314), découpage C1 (commentaire 7827995016), périmètre C2 décidé par Guardian après la mise en Production de #653 (commentaire 7849440598). La procédure de mise en route `docs/deploiement/procedure-mise-en-route-station.md` renvoie déjà vers C2 aux lignes 9, 62, 64 et 123.

Précède : une PR par incrément, dans l'ordre de la section 9. Les migrations sont qualifiées et appliquées par Guardian (mesure sur Test, puis Production).

Règle commune : chaque incrément suit la règle 12.10 du référentiel (`docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, l. 368) : une règle, une épreuve qui la garde, au moins un mutant qui fait échouer l'épreuve.

Convention de cette fiche : « le site pilote » et « le second site » désignent les deux stations. Aucun identifiant réel, aucune capacité, aucun nom de territoire ni de fuseau n'est écrit ici ; les valeurs littérales restent dans les migrations existantes, là où elles sont déjà.

## 1. Planning : l'effectif minimum Q1/Q2 doit s'écrire sur une station neuve

### État actuel

- `NEXUS-Planning-v1.html` l. 186-193 : carte « Effectif minimum par quart ».
- l. 525-540 (`chargerRegles`) : ne retient que les règles qui couvrent les 7 jours ; sur une station neuve, `REGLE_Q1_ID` et `REGLE_Q2_ID` restent vides.
- l. 550 et 551 : `if (REGLE_Q1_ID) { … update({ effectif_min, updated_at }).eq('id', REGLE_Q1_ID) }`, idem pour Q2. Sans identifiant, rien n'est écrit.
- l. 568-570 : le message « ✓ Enregistré » s'affiche quand même. C'est un faux succès.
- l. 552-564 : le renfort, lui, fait un `insert` quand il n'a pas d'identifiant (site, quart `renfort`, 7 jours, effectif, commentaire), relit la ligne par `.select().single()` et garde son identifiant. Le modèle existe déjà dans le même gestionnaire.
- l. 547-548 : `|| 0` sur Q1 et Q2.
- Table `planning_regles_effectif` (baseline l. 850-860) : contrainte sur `quart` (quart1, quart2, renfort), aucune clé unique sur (site_id, quart), parce que les exceptions ajoutent des lignes. Un vrai `upsert … onConflict` exigerait donc une migration.
- Politiques : INSERT `ecriture_manager_meme_site` (baseline l. 1461), SELECT l. 1491, UPDATE l. 1508, DELETE l. 1555. Le manager du site peut déjà insérer.
- Générateur (`20260919180000`, l. 524-530) : prend la règle au plus petit `jours_semaine`, puis `coalesce(v_effectif_min, 2)`. Sur une station neuve, le planning se génère donc avec 2 alors que l'écran a annoncé la valeur saisie.

### Changement proposé

« UPDATE devient upsert » au sens fonctionnel, sans clé unique : pour Q1 et Q2, reprendre le chemin du renfort. Avec identifiant, `update` ; sans identifiant, `insert` (site, quart, 7 jours, effectif, commentaire « Ajouté depuis l'écran Planning ») puis `.select().single()` et mémorisation de l'identifiant. Le message de succès n'apparaît que si chaque écriture a rendu une ligne ; sinon, message d'erreur explicite.

Pas de migration.

### Risque

- Double clic avant le retour de l'insert : deux lignes 7 jours pour le même quart. Le générateur prend alors la première au tri ; même effectif, donc sans effet visible, mais la table se salit. Parade : désactiver le bouton pendant l'enregistrement, comme les autres écrans.
- `|| 0` : une saisie vide écrirait 0. Le gérant décide si 0 est admis (arbitrage 2).

### Règle, épreuve, mutants

- Règle P1 : sur une station sans règle 7 jours, enregistrer Q1 et Q2 crée une ligne par quart et l'écran ne dit « Enregistré » qu'après relecture des lignes.
- Épreuve : test unitaire sur le gestionnaire extrait (ou lecture statique du bloc l. 543-571, comme les gardes existantes), avec un client simulé sans ligne : on attend deux `insert` avec `quart` quart1 et quart2, puis l'identifiant retenu.
- Mutants : retirer la branche `insert` de Q1 (l'épreuve doit rougir) ; afficher le succès sans relecture ; inverser quart1 et quart2 dans l'insert.

### Ce qu'on ne fait pas

- Pas de clé unique (site_id, quart) : elle casserait les exceptions.
- On ne touche pas au `coalesce(…, 2)` du générateur.

## 2. Écrans qui écrivent `station_config` par UPDATE seul

### Ce qui ne tient plus de l'inventaire C1

Les deux écritures de `NEXUS-Parametres-Station-v1.html` citées par C1 sont déjà protégées (commits f7648395 et 2fe672fd) :

- l. 1419-1436 (`enregistrerCorrespondances`) : `.update(…)` suivi de `.select`, et message « Aucune configuration de station pour ce site », qui demande d'enregistrer d'abord les horaires, quand aucune ligne ne revient ;
- l. 1944-1953 (`enregistrerPlanningSheets`) : même protection, `.select('site')` puis message identique.

Toutes les autres écritures de `station_config` sont des `upsert` : Paramètres Station l. 2304, 2361, 2465, 2525, 2573, 2615, 2662, 2821, 2966, 3023, 3130, 3187, 3219, 3354, 3446 ; `NEXUS-App-v1.html` l. 4371 ; `nexus-localisation-site.js` l. 77.

### État actuel des écritures encore exposées

- `NEXUS-Parametres-Inventaire-v1.html` l. 1996-2003, `sauvegarderParametresInventaire(patch)` : `.update({ parametres_inventaire }).eq('site', siteId)` sans `.select`, puis le badge `paramEnregistre`. Appelants : l. 723, 2041, 2078, 2643, 2648, 2802, 2828, 2829. Sur une station sans ligne, chaque réglage d'inventaire est perdu en silence.
- `NEXUS-Inventaire-Manager-v1.html` l. 846-852 : même `update` sans `.select`, qui fixe `SEUIL_DEMARQUE`. Aucun appelant hors de sa définition (l. 815 et `nexus-risques-donnees.js` l. 12 ne sont que des commentaires). Code mort, à ma lecture.

### Changement proposé

- Paramètres Inventaire : reprendre le modèle de Paramètres Station, pas un `upsert`. `.select('site')` après l'`update` ; si aucune ligne ne revient, la fonction rend une erreur et l'écran affiche un message qui renvoie vers Paramètres Station pour enregistrer d'abord les horaires. Le badge « Enregistré » ne s'affiche qu'après une ligne relue.
- Pourquoi pas un `upsert` : `station_config.horaires` est NOT NULL dans le dépôt (baseline l. 1003, aucun `drop not null` depuis) et la ligne naît dans Paramètres Station avec ses horaires. Un `upsert` depuis l'inventaire échouerait sur la contrainte, ou obligerait à inventer des horaires.
- Inventaire Manager : supprimer la fonction morte (arbitrage 3), ou lui appliquer la même correction si le gérant veut la garder.

Pas de migration.

### Risque

Faible. Les appelants qui attendent un retour silencieux reçoivent désormais une erreur ; il faut vérifier que chacun des huit appelants affiche le message au lieu de l'avaler.

### Règle, épreuve, mutants

- Règle P2 : toute écriture de `station_config` est soit un `upsert`, soit un `update` suivi d'une relecture qui signale l'absence de ligne.
- Épreuve : garde statique sur les fichiers racine, qui réutilise la détection des `upsert` d'`outils/schema-station-config.js` (l. 147 et 181) et exige `.select(` dans la chaîne de tout `update` sur `station_config`. Le test existant `test_inventaire_snapshot_decenium_etape2.js` (l. 338) lit déjà cette fonction : à mettre à jour dans le même incrément.
- Mutants : retirer `.select('site')` de Paramètres Inventaire (la garde rougit) ; garder la relecture mais afficher le badge sans tester la longueur ; réintroduire un `update` nu dans un fichier jetable.

### Ce qu'on ne fait pas

On ne crée pas de ligne `station_config` depuis l'inventaire ; on ne change pas la contrainte NOT NULL des horaires.

## 3. `CUVES_PAR_DEFAUT` : sortir des capacités écrites en dur

### État actuel

- `nexus-carburant-donnees.js` l. 577-584 : commentaire d'origine (non cité ici, il nomme une station réelle).
- l. 585-589 : constante `CUVES_PAR_DEFAUT` avec les capacités du site pilote.
- l. 590-595, `chargerCuvesConfig` : en cas d'erreur ou d'absence de ligne, rend `{ config: CUVES_PAR_DEFAUT, parDefaut: true }`. Exportée l. 1729.
- Le drapeau `parDefaut` n'est lu par aucun consommateur.
- Consommateurs dans `NEXUS-Carburants-Pilotage-v1.html` : l. 1544 et 1556 posent `CUVES_CONFIG` ; l. 1652, 1955, 2038 et 2076 tolèrent déjà `null` ; l. 3545, 4738, 4828 et 4916 lisent `null` comme « toutes les cuves actives » ; l. 1714-1716 calculent la capacité totale et le taux de remplissage ; l. 4289 lit `CUVES_CONFIG[cle]` sans test de nullité, sous `if (CONTROLE_CTX && !CONTROLE_CTX.aucunReleve)`.
- Autres consommateurs : `NEXUS-Rapport-v1.html` l. 378-381 ; `nexus-brief-donnees.js` l. 175-193.
- `NEXUS-Parametres-Station-v1.html` : l. 2842-2870 (`renderCuvesCarburants`, `config[cle] || CUVES_PAR_DEFAUT[cle]`), l. 2922 (`lireConfigCuvesFormulaire`), l. 2938-2942 (`initCuvesCarburants`), l. 2949 (enregistrement). Le formulaire d'une station neuve est prérempli avec les capacités du site pilote : un clic sur « Enregistrer » les écrit pour le second site.
- Des tests simulent déjà une configuration nulle : `test_brief_perf_b0_repli.js` l. 34, `test_carburant_brief_fallback_verifie_v2248.js` l. 58, `test_brief_perf_b0_chaine_carburant.js` l. 27.
- `nexus-carburant-commande-donnees-core.js` l. 570-579 affiche déjà des messages explicites quand une donnée manque : c'est le ton à suivre.

### Changement proposé

- `chargerCuvesConfig` rend `{ config: null, parDefaut: true }` sans ligne ; la constante disparaît du module.
- Pilotage, Rapport, Brief : quand la configuration est nulle, afficher « Cuves à configurer dans Paramètres Station » à la place des capacités et du taux de remplissage, au lieu de chiffres du site pilote. Corriger l. 4289 (test de nullité).
- Paramètres Station : formulaire vide pour une station neuve, enregistrement refusé tant qu'une capacité active est vide ou nulle.

Pas de migration : la configuration vit déjà dans `station_config`, écrite par `upsert` (l. 2949).

### Risque

- Le site pilote a déjà sa ligne : rien ne change pour lui si la lecture réussit. En cas d'erreur réseau, il verra le message au lieu de chiffres faux mais plausibles ; c'est voulu, et l'arbitrage 4 le tranche.
- Les écrans qui lisaient `null` comme « toutes actives » (l. 3545, 4738, 4828, 4916) gardent ce comportement ; à vérifier un par un dans l'incrément.

### Règle, épreuve, mutants

- Règle P3 : aucune capacité de cuve n'existe dans le code ; sans configuration, l'écran le dit.
- Épreuves : garde statique qui interdit `CUVES_PAR_DEFAUT` dans les fichiers racine ; test unitaire de `chargerCuvesConfig` avec client sans ligne (on attend `config: null`) ; test du rendu Paramètres Station (champs vides) ; adaptation des trois tests qui simulent déjà `null`.
- Mutants : remettre la constante en repli ; préremplir le formulaire ; retirer le test de nullité l. 4289 (un test sur le contrôle doit rougir).

### Ce qu'on ne fait pas

Pas de valeur par défaut « générique » : une capacité inventée reste une capacité fausse.

## 4. Workflows calendrier : variable SITE et test « déjà présent » par site

### État actuel

- `.github/workflows/calendrier-feries.yml` : cron annuel `0 10 1 1 *`, checkout de `production`. l. 28 : `sortie=$(node outils/calendrier-site-cli.js feries)` dans l'étape « Calculer », sans `env: SITE`. L'`env` de la l. 34 (`GH_TOKEN`, `FICHIER`, `RESUME`) appartient à l'étape de PR, pas au calcul. l. 39 : branche `calendrier-site/feries-<date>`, sans site. l. 46-47 : PR puis commentaire sur #383. La l. 1 nomme l'heure du territoire du site pilote.
- `calendrier-vacances.yml` : identique, cron mensuel, `vacances` en l. 28.
- `outils/calendrier-site-cli.js` :
  - l. 11 : `SITE = process.env.SITE ||` le site pilote ; l. 12 : `ACADEMIE = process.env.ACADEMIE ||` le territoire du site pilote ;
  - l. 16-18 : `contenuMigrations` concatène tous les fichiers `.sql` ;
  - l. 20-21 : l'insert est enveloppé dans `if exists (select 1 from public.sites where site_id = SITE)` ;
  - l. 24 : nom de fichier `horodatage_nom.sql`, sans site ;
  - l. 32 : test « déjà présent » par `deja.indexOf("'" + date + "', 'ferie'")`, qui ignore le site ; l. 44 : idem pour les vacances.
- `nexus-calendrier-site.js` : l. 16-20 liste `ACADEMIES` ; l. 39-56 `feriesSite(annee)` contient deux jours fériés propres au territoire (l. 47 et l. 50) : les fériés dépendent donc du territoire, pas seulement les vacances ; l. 111-115 `sqlInsertCalendrier` écrit `(site, date, type, libelle)` avec `on conflict (site, date, type) do nothing`.
- Clé unique `(site, date, type)` posée par `20261110100000` l. 16. Migrations déjà générées : `20261110120000` (fériés) et `20261110130000` (vacances), pour le site pilote seulement.
- Test : `test_calendrier_site_20261110.js`.

Conséquence : lancé pour le second site, l'outil trouverait les dates du site pilote dans les migrations, les déclarerait « déjà présentes » et ne générerait rien.

### Changement proposé

- `calendrier-site-cli.js` : `SITE` obligatoire, sans défaut (sortie en erreur s'il manque) ; test « déjà présent » sur le triplet `'<site>', '<date>', '<type>'` tel que l'écrit `sqlInsertCalendrier` ; site dans le nom de fichier et dans le nom de branche.
- Académie et jeu de fériés dérivés du territoire du site (lien avec le point 5) : une table de correspondance dans `nexus-calendrier-site.js`, clé = code de territoire, valeur = académie et fériés propres. Tant que la colonne du point 5 n'existe pas, l'académie reste un paramètre explicite du workflow.
- Workflows : matrice sur une liste de sites déclarée dans le workflow, ou entrée `workflow_dispatch` (arbitrage 5). `env: SITE` posé sur l'étape « Calculer ». Retirer de la l. 1 la mention de l'heure du territoire, ou la rendre générique.

Pas de migration pour l'outil ; chaque exécution produit, comme aujourd'hui, une migration de données que Guardian qualifie.

### Risque

- Une matrice qui lit `sites` depuis la CI demanderait un accès base : exclu. La liste des sites reste donc déclarée dans le dépôt.
- L'enveloppe `if exists` protège déjà un site absent de la base ; on la garde.

### Règle, épreuve, mutants

- Règle P4 : le calendrier d'un site ne se déduit jamais du calendrier d'un autre site.
- Épreuves : dans `test_calendrier_site_20261110.js`, un dépôt jetable qui contient les fériés du site pilote ; l'outil lancé pour un second site fictif doit produire toutes les dates. Lancé sans `SITE`, il doit échouer. Garde sur les deux YAML : `SITE` présent dans l'`env` de l'étape qui appelle l'outil.
- Mutants : remettre le test `indexOf` sans site (la première épreuve rougit) ; remettre le défaut de `SITE` ; déplacer `env: SITE` vers l'étape de PR.

### Ce qu'on ne fait pas

On ne régénère pas les migrations déjà appliquées du site pilote.

## 5. TVA par territoire (validée par le gérant le 18/12)

### État actuel

- `supabase/migrations/20261201100000_produits_s2.sql` l. 181-213 : `produits_confirmation_tva(p_site, p_article, p_code, p_categorie, out taux, out confirme_le)`, SECURITY DEFINER, stable. Elle lit d'abord le registre `produits_tva_confirmations`, puis l. 202 : `if p_site <> '<site pilote>' then return; end if;`, puis les règles de rayon écrites en dur (cartes prépayées selon l'opérateur, cigarettes, cigares, tabac à rouler, gaz), avec une date de confirmation fixe. Une seule définition dans le dépôt.
- Appelants SQL : `20261201100000` l. 299, `20261201150000` l. 107, `20261203100000` l. 399.
- `nexus-tva-regles-pilote.js` (40 lignes) : l. 12 littéral `SITE_PILOTE` ; l. 16-22 `TVA_CONFIRMATIONS_PILOTE` ; l. 32-36 `regleDeRayon(row, site)` rend `null` si `site !== SITE_PILOTE` ; l. 37-38 global `NexusTvaReglesPilote`.
- Références au fichier : `NEXUS-Produits-v1.html` l. 426 et `NEXUS-Achats-v1.html` l. 414 (balise `script`) ; `outils/recette/ecran_scanner/banc.html` l. 42 ; `nexus-produits-mesure.js` l. 10 et l. 319 (`TR.regleDeRayon(r, site)`) ; `nexus-politique-tarifaire-ecran.js` l. 111-112 et l. 125 (`if (S.site === SITE_PILOTE)`) ; `test_chargement_page_tarifaire.js` l. 29, 45-46 ; `test_tva_regle_unique_20261121.js` l. 7, 9, 39, 87 ; `outils/recette/optima-mode1-recette.js` l. 53 ; `outils/tva/avant_apres_regles_rayon.js` l. 16 ; `docs/conception/s2-produits-audit-legitimite.md`. Une douzaine de fichiers.
- Les écrans Produits et Achats ne lisent pas `sites` aujourd'hui (aucun `from('sites')` dans ces écrans ni dans les modules produits).

### Changement proposé

Une colonne sur `sites` :

| Élément | Proposition |
|---|---|
| Nom | `territoire_tva` |
| Type | `text`, nullable |
| Contrainte | `check (territoire_tva is null or territoire_tva in (<liste fermée de codes>))`, nommée `sites_territoire_tva_connu` |
| Valeurs admises | un seul code au départ, celui du territoire du site pilote ; la forme du code est l'arbitrage 7 |
| `null` | « aucun territoire connu » : aucune confirmation automatique, seul le registre `produits_tva_confirmations` s'applique |

Une contrainte suffit ici, parce que la liste est fermée. Le déclencheur avec code 23514 de `20260905131500` (l. 35-58) n'était nécessaire que pour interroger `pg_timezone_names`.

Reprise du site pilote, sur le modèle de `20261218100000` (l. 49) et `20261219110000` (l. 25-30) : `update public.sites set territoire_tva = '<code>' where site_id = '<identifiant du site pilote, tel que l'écrit B1>' and territoire_tva is null`. La garde `is null` rend la reprise rejouable et ne réécrit jamais une valeur posée par le créateur. Un UPDATE sans ligne cible ne dit rien : la preuve est la relecture, faite par Guardian.

Fonction SQL : `produits_confirmation_tva` remplace le test d'identifiant de la l. 202 par la lecture de `sites.territoire_tva` pour `p_site` ; si la valeur est nulle ou inconnue, elle rend sans taux après le registre. Les règles de rayon deviennent celles du territoire. La fonction reste SECURITY DEFINER, avec la même signature et le même propriétaire : aucun privilège ne change, les trois appelants SQL sont intacts.

JavaScript : `regleDeRayon(row, territoire)` ; les règles sont rangées par code de territoire, sans liste d'identifiants de sites. Produits, Achats et la politique tarifaire lisent `sites.select('territoire_tva')` pour le site courant ; en cas d'erreur de lecture, comportement « aucun territoire connu » (modèle : la fonction C1 de `20261219100000` l. 128-136, qui tolère `insufficient_privilege`, `undefined_table` et `undefined_column`).

Renommage : `nexus-tva-regles-pilote.js` devient `nexus-tva-regles-territoire.js`, global `NexusTvaReglesTerritoire`. Coût mesuré : une douzaine de fichiers, tous listés ci-dessus, mécaniques. Je recommande de le faire dans l'incrément JavaScript (arbitrage 9).

### Migration, qualification et ordre

- Migration A (colonne, contrainte, reprise) : `additive_compatible_avant_code`. L'ancien code ne lit pas la colonne ; l'ancienne fonction SQL non plus. Retour arrière : `alter table sites drop column territoire_tva`.
- Migration B (remplacement de `produits_confirmation_tva`) : même qualification. Elle ne change que le critère d'entrée (territoire au lieu d'identifiant) ; pour le site pilote, après la reprise de A, le résultat est identique. Elle doit passer après A. Retour arrière : réappliquer la définition de `20261201100000`.
- A et B peuvent tenir dans un seul fichier si Guardian préfère une seule mesure ; je recommande deux fichiers pour mesurer la reprise avant de changer la fonction.
- Ordre : A, puis B, puis le JavaScript. La garde du point 6 impose de toute façon que la colonne existe dans le dépôt avant que le code la nomme.
- Ni GRANT, ni REVOKE, ni POLICY, ni nouvelle fonction.
- Ajouter une migration rougit les épreuves de manifeste et d'empreinte (compte actuel 407) : à mettre à jour dans la PR de migration, pas dans cette fiche.

### Risque

- Divergence SQL et JS si un seul côté change : la même épreuve doit comparer les deux jeux de règles (`test_tva_regle_unique_20261121.js` garde déjà une source unique côté écrans, sans comparer au SQL : à étendre).
- Une valeur écrite par erreur sur le second site lui appliquerait les règles du pilote : seul le créateur l'écrit (point 6).

### Règle, épreuve, mutants

- Règle P5 : une confirmation automatique de TVA ne dépend que du territoire du site ; aucun identifiant de site n'apparaît dans les règles.
- Épreuves : garde statique qui interdit un littéral d'identifiant dans `nexus-tva-regles-territoire.js` et dans la nouvelle définition SQL ; test unitaire `regleDeRayon` avec territoire connu (taux rendu), territoire `null` (rien) et territoire inconnu (rien) ; épreuve qui compare les règles de rayon du module JavaScript à celles de la nouvelle définition SQL ; épreuve de migration qui vérifie la garde `is null` de la reprise et l'absence de GRANT ou POLICY.
- Mutants : remettre le test `site !== SITE_PILOTE` ; traiter `null` comme le territoire pilote ; retirer `and territoire_tva is null` de la reprise ; élargir la contrainte à n'importe quel texte.

### Ce qu'on ne fait pas

On n'ajoute pas de règles pour un autre territoire. On ne touche pas au registre `produits_tva_confirmations`.

## 6. Qui écrit la colonne et comment les écrans la lisent

### État actuel

- Politiques sur `sites` (`20260728140338`) : `createur_insert_sites` l. 467 ; `createur_update_sites` l. 469-471, `for update to authenticated using ((select je_suis_createur())) with check ((select je_suis_createur()))` ; `createur_delete_sites` l. 472.
- Lecture : `select_sites` (`20260904130807` l. 26-31), propre site ou créateur avec `acces_createur_autorise`.
- Droits de table : GRANT ALL à `anon`, `authenticated`, `service_role` (baseline l. 1701-1703), SELECT retiré d'`anon` et `public` (`20260904130807` l. 23-24). Aucun droit par colonne : la RLS est la seule barrière, et elle ne laisse ni le gérant ni le manager modifier `sites`.
- `NEXUS-Admin-Sites-v1.html` : mises à jour l. 333-334 (forfait), 352-353 (brief), 386-390 (nom, couleur, logo, sans contrôle de ligne touchée), 407-408 (accès créateur) ; création l. 473 par `NexusSiteCreation.ligneSite(id, nom, fuseau)` (`nexus-site-creation.js` l. 41).
- Garde de lecture : `outils/schema-sites.js` reconstruit les colonnes depuis `create table` et les `alter table … sites add column` ; `test_sites_colonnes_lues_20261220.js` parcourt tous les `.js` et `.html` racine qui font `.from('sites')` et refuse une colonne absente du schéma.

### Changement proposé

- Écriture : le créateur seul, dans Admin Sites, par la politique existante `createur_update_sites`. Un sélecteur « Territoire TVA » avec les codes admis et « aucun territoire connu ». Écriture avec `.select('site_id')` et message si aucune ligne ne revient (ce qui corrige au passage le faux succès de la l. 386-390 pour ce champ).
- Création de station : `ligneSite` ne pose pas le territoire ; il reste `null` jusqu'au choix explicite du créateur. Une station neuve n'a donc aucune confirmation automatique tant que personne ne l'a décidé.
- Lecture : les écrans lisent la colonne par `.from('sites').select('territoire_tva')`, ce qui la fait entrer dans la garde de lecture. La migration A doit donc être dans le dépôt avant la PR JavaScript, ce qui rejoint l'ordre du point 5.

Aucune nouvelle politique, aucun nouveau droit.

### Risque

Le gérant ne peut pas poser lui-même le territoire. C'est voulu : la TVA appliquée relève d'une décision, pas d'un réglage d'écran (arbitrage 8).

### Règle, épreuve, mutants

- Règle P6 : seul le créateur écrit `territoire_tva`, et les écrans ne lisent que des colonnes réelles.
- Épreuves : la garde existante `test_sites_colonnes_lues_20261220.js`, étendue pour affirmer `territoire_tva` présente dans le schéma ; test statique qui vérifie qu'aucun écran hors Admin Sites ne met à jour `territoire_tva`.
- Mutants : lire `territoire_tva` dans un écran avant d'ajouter la migration (la garde rougit) ; ajouter un `update({ territoire_tva })` dans Paramètres Station.

### Ce qu'on ne fait pas

On ne relit pas la politique `createur_update_sites` ; on ne donne pas au gérant un droit d'écriture sur `sites`.

## 7. Fuseau écrit en dur : lot (d), listé sans être traité

Classé par Guardian en lot à part. Vérifié présent à la tête du 18/12.

SQL (aucune des deux fonctions n'a été redéfinie depuis) :

- `20261121120000_dates_courtes_lot1.sql` l. 677-678, dans `dates_courtes_courant_station` (en-tête l. 647 ; C1 citait « 647 », qui est l'en-tête et non une ligne écrite en dur) ;
- `20261122120000_dates_courtes_lot5.sql` l. 83 (déclencheur `capturer_prix_demarque`, l. 77), l. 140, 146, 149, 198, 206-210, 275 (`prevention_pertes`, l. 127).

Les autres lots lisent déjà `sites.timezone` avec un repli (`20261130180000` l. 98) : c'est le modèle de correction.

JavaScript :

- `nexus-carburant-donnees.js` l. 313 (commentaire), 319 ;
- `nexus-carburant-commande-donnees-core.js` l. 40, 69 ;
- `nexus-carburants-p0-performance.js` l. 19, 99 ;
- `NEXUS-Carburants-Pilotage-v1.html` l. 1030 (commentaire), 1033 ;
- `nexus-paye-dossier-pdf.js` l. 113, 115 ;
- `NEXUS-Tempo-v2.html` l. 1296 ;
- `nexus-ecarts-donnees.js` l. 255 ;
- `nexus-carburant-marqueur-calendrier.js` l. 22 ;
- `nexus-periodes.js` l. 138 ;
- `nexus-produits-securite.js` l. 5, 21 ;
- `NEXUS-Produits-v1.html` l. 647.

Tant que le second site partage le fuseau du site pilote, ces lignes ne faussent rien ; elles deviennent bloquantes dès qu'un site d'un autre fuseau ouvre (arbitrage 10).

## 8. Points de l'inventaire C1 qui ne tiennent plus

- Paramètres Station, écritures citées l. 1407 et 1932 : déjà protégées, aujourd'hui l. 1419 et 1944-1953 (point 2).
- Dates courtes lot 1, « l. 647 » : c'est l'en-tête de la fonction ; les lignes écrites en dur sont l. 677-678 (point 7).
- `CUVES_PAR_DEFAUT` : la constante est désormais l. 585-589, et le drapeau `parDefaut` n'est lu nulle part (point 3).
- Inventaire Manager : la sauvegarde l. 846-852 n'a plus d'appelant (point 2).
- Workflows calendrier : l'`env` de la l. 34 appartient à l'étape de PR ; l'étape de calcul n'a aucune variable `SITE` (point 4). Les fériés aussi dépendent du territoire, pas seulement les vacances.

## 9. Découpage en incréments

Une PR par incrément, vers `production`.

| Ordre | Incrément | Migration | Dépend de |
|---|---|---|---|
| C2-1 | Planning Q1/Q2 (point 1) | non | rien |
| C2-2 | Paramètres Inventaire et fonction morte (point 2) | non | rien |
| C2-3 | Cuves sans valeur par défaut (point 3) | non | rien |
| C2-4 | Outil et workflows calendrier, académie en paramètre (point 4) | non | rien |
| C2-5a | Colonne `territoire_tva`, contrainte, reprise (points 5 et 6) | oui, A | arbitrages 7 et 8 |
| C2-5b | Remplacement de `produits_confirmation_tva` | oui, B | C2-5a appliquée sur Test et Production |
| C2-5c | JavaScript TVA, renommage, lecture des écrans, sélecteur Admin Sites | non | C2-5b appliquée |
| C2-6 | Calendrier : académie et fériés dérivés du territoire | non | C2-4 et C2-5a |

C2-1 à C2-4 sont indépendants et peuvent passer dans n'importe quel ordre. Le lot (d) n'est pas dans ce découpage.

## 10. Arbitrages pour le gérant

1. Planning : insérer la ligne Q1/Q2 comme le renfort, plutôt qu'ajouter une clé unique par migration. Recommandation : insérer comme le renfort.
2. Planning : une saisie vide vaut-elle 0 ou est-elle refusée ? Recommandation : refuser la saisie vide, admettre 0 seulement s'il est tapé.
3. Inventaire Manager : la sauvegarde du seuil de démarque n'a plus d'appelant. Recommandation : la supprimer.
4. Cuves : formulaire vide et message « Cuves à configurer » sur une station neuve, y compris quand la lecture échoue sur le site pilote. Recommandation : oui, aucune capacité par défaut.
5. Calendrier : liste des sites déclarée dans le workflow (matrice) ou site choisi à la main à chaque lancement. Recommandation : matrice, pour que le second site ne dépende pas d'un oubli.
6. Calendrier : les fériés propres au territoire suivent le code de territoire du point 5. Recommandation : oui, une seule source de territoire.
7. Forme du code de territoire : code administratif officiel du territoire (stable, sans ambiguïté) ou libellé court maison. Recommandation : code administratif officiel, en texte.
8. Qui pose le territoire : le créateur seul dans Admin Sites, sur demande du gérant. Recommandation : oui, sans droit nouveau.
9. Renommer `nexus-tva-regles-pilote.js` en `nexus-tva-regles-territoire.js` (une douzaine de fichiers). Recommandation : oui, dans C2-5c.
10. Lot (d), fuseau écrit en dur : à traiter avant l'ouverture d'un site d'un autre fuseau, pas avant celle du second site s'il partage le fuseau du site pilote. Recommandation : le programmer juste après C2, sans le lier à l'ouverture du second site.
