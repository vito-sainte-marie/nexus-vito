# SUIVI-PAGES-CONSULTEES : fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7), skill `nexus-design-experience`.

Statut : **fiche de conception seule. Aucun code, aucune migration, aucune base, aucune lecture de Production, aucune donnée réelle.** Tous les sites, comptes et chiffres de ce document sont fictifs ou posés comme hypothèses nommées. La fiche attend la relecture de Guardian ; la migration, sur Test, ne vient qu'après GO du gérant.

Origine : demande du gérant relayée par Guardian (commentaire 7888936678). Aujourd'hui NEXUS ne garde aucune trace des pages ouvertes : l'usage ne se mesure qu'à partir des actions enregistrées, et un employé qui consulte sans rien saisir n'apparaît nulle part.

## 0. En une page

- **Quoi** : une table `pages_consultees`, une ligne par ouverture de page (dédoublonnée sur 5 minutes), qui garde quatre choses : le site, l'employé, le nom de la page, l'heure. Rien d'autre.
- **Comment on écrit** : un point d'entrée unique dans `nexus-auth.js` (déjà chargé par les 71 pages), appelé à la fin de `nexusRequireAuth`, en tâche de fond, sans attendre et sans jamais gêner la page. Aucune des 71 pages n'est modifiée à la main : seul le `?v=` de `nexus-auth.js` change, par script, comme pour #681 et #682.
- **Où se fait le dédoublonnage** : recommandation en deux étages. Le client n'envoie pas deux fois la même page dans les 5 minutes (économie de requêtes). La base garantit « au plus un événement par tranche de 5 minutes » par un index unique et `on conflict do nothing`. Pas de RPC, donc **aucun privilège nouveau**. Le coût et le défaut de cette garantie (tranches fixes, pas fenêtre glissante) sont exposés en 3.2 et soumis à arbitrage (A2).
- **Sécurité** : insertion par l'employé connecté, pour lui-même et pour son site, sans pouvoir fixer l'heure ; lecture par le gérant du site et le créateur autorisé ; ni mise à jour ni suppression par l'application ; TRUNCATE fermé ; `anon` fermé.
- **Conservation** : 90 jours proposés, purge quotidienne par `pg_cron` (déjà utilisé dans le dépôt) sous le rôle propriétaire, sans `DELETE` ouvert à l'application. À arbitrer par le gérant.
- **Volume** : de l'ordre de quelques centaines d'événements par jour et par station, une centaine de milliers de lignes au plus sur 90 jours, 30 Mo au plus (calcul visible en 5).
- **Écran** : une page dédiée du gérant, atteinte par un lien depuis la section « Équipe et horaires » de Paramètres Station. Résumé par personne d'abord, détail à la demande.
- **Point hors compétence technique** : un suivi des consultations par employé est une donnée personnelle. La section 9 pose ce qui est à décider par le gérant (information des employés, finalité écrite, ce qu'on a le droit d'en faire). Elle ne prétend pas que le dispositif est conforme à une règle juridique.

## 1. Fiche de conception (gabarit de la section 7)

1. **Utilisateur cible** : gérant (lecture). Les employés de tous rôles sont les personnes observées ; ils n'ont aucun écran.
2. **Besoin principal** : savoir qui a ouvert quelles pages de NEXUS, et quand, sur une période, y compris sans rien saisir.
3. **Trois informations à comprendre en premier** : (a) combien de personnes ont consulté NEXUS sur la période, (b) qui n'a rien ouvert, (c) la dernière consultation de chacun.
4. **Actions possibles** : choisir la période (7, 30, 90 jours) ; ouvrir le détail d'une personne (« Voir ») ; revenir à Paramètres Station. Aucune action d'écriture, aucune exportation dans ce lot.
5. **Canevas** : page de suivi à un seul bloc de lecture. Blocs retenus : A (question et période), B (résumé par personne). Détail en dépli sur place (même motif que la ligne d'Optima, #682). Écartés : graphique, classement, score, carte d'indicateurs.
6. **Composants réutilisés** : `.carte-op`, `.ach-btn`, jetons `--t-*`, coquille de page des pages de gestion, `nexusRequireGestion(employee, { createur: true })` pour le garde d'accès, `nexus-theme.js` (Jour et Nuit).
7. **Réservé aux détails** : la liste des pages ouvertes par une personne, avec l'heure ; la méthode de dédoublonnage ; la durée de conservation.
8. **Premier écran à 375 × 812 et 1280 × 800** : le titre, la période, la phrase de portée (« Les 30 derniers jours, N personnes ont ouvert NEXUS »), puis la liste des personnes avec nombre de jours de présence et dernière consultation. Sans défiler à 375 : la phrase de portée et les premières personnes.
9. **États** : chargement (rien, pas de squelette inventé), aucune donnée (phrase claire : le suivi démarre à telle date), erreur (phrase discrète, la page reste utilisable), donnée non fiable (voir 7.4 : un site dont le suivi n'est pas encore actif ne se présente jamais comme « personne n'a consulté »).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : schéma textuel en 7.3 ; pas de prototype dans cette fiche.

## 2. La donnée minimale

### 2.1 Table `public.pages_consultees` (proposée, non écrite)

| Colonne | Type | Règle |
|---|---|---|
| `id` | `uuid` clé primaire, `gen_random_uuid()` | identifiant technique |
| `site` | `text not null references sites(site_id)` | site de l'employé au moment de l'ouverture ; même nom de colonne que `stock_rapprochement_articles` |
| `employee_id` | `uuid not null default auth.uid() references employees(id) on delete cascade` | l'employé connecté, jamais une valeur choisie librement (voir 4.1) |
| `page` | `text not null` avec `check (page ~ '^[A-Za-z0-9._-]{1,80}$')` | nom du fichier **sans extension**, tel que le rend `NexusPage.identifiant()` (`NEXUS-Cockpit-v2`), donc sans `?`, sans `#`, sans `/`, sans espace |
| `vue_le` | `timestamptz not null default now()` | heure **du serveur**, jamais fournie par le client (voir 4.2) |
| `tranche` | `bigint generated always as (floor(extract(epoch from vue_le) / 300)) stored` | numéro de tranche de 5 minutes, sert uniquement à l'index unique de dédoublonnage (3.2) |

C'est tout : quatre données utiles (site, employé, page, heure) et deux colonnes techniques.

### 2.2 Ce qu'on ne garde pas, et pourquoi la table ne peut pas le porter

- **Ni adresse IP, ni appareil, ni navigateur, ni langue, ni taille d'écran** : aucune colonne ne les reçoit, et l'insertion par colonnes (4.2) refuse toute autre colonne.
- **Ni contenu** : pas de paramètre d'URL (`?retour=...`, `?test_role=...`, identifiants de produit), pas de fragment (`#simulateur`), pas de titre, pas de données affichées. L'expression régulière de la colonne `page` empêche physiquement un `?` ou un `#` d'entrer : si un client défectueux envoie une URL entière, l'insertion est refusée, pas nettoyée en silence.
- **Pas de durée de consultation, pas de position de défilement, pas de clic** : un événement dit « cette personne a ouvert cette page à cette heure », et rien de plus. Les durées demanderaient un suivi continu, hors du cadre posé par le gérant.
- **Pas de nom ni de rôle dans la table** : le nom vient de `employees` au moment de l'affichage (jointure à la lecture). Un employé supprimé emporte ses lignes (`on delete cascade`).

### 2.3 Ce qui est une « page »

`NexusPage.identifiant()` (`nexus-page.js`) retire déjà fragment, paramètres et dossier, puis `.html`. L'identifiant est donc celui que les gardes de séquence utilisent déjà : une page reste la même page avec `?retour=...`. Le suivi réutilise cette fonction, il n'en écrit pas une seconde (une seule définition de « quelle page est-ce »).

Pages qui n'écrivent rien : celles qui n'appellent pas `nexusRequireAuth` (connexion, pages publiques) puisque personne n'est connecté ; les consultations d'un site par le créateur (voir 3.4).

## 3. L'écriture

### 3.1 Un seul point d'entrée, sans toucher 71 pages une à une

Constat dans le dépôt : 71 pages `NEXUS-*.html` chargent `nexus-auth.js` et appellent `nexusRequireAuth()` avant tout rendu. C'est le seul code qu'elles ont en commun, et il contient déjà ce qu'il faut : l'employé (`id`, `site_id`, `role`, `est_createur`, `consultation_externe`), la page courante (`NexusPage.identifiant()`), le client (`nexusClient`).

Branchement proposé : une petite fonction `nexusNoterPageConsultee(employee)` dans `nexus-auth.js`, appelée **une seule fois, à la fin de `nexusRequireAuth`, juste avant `return employee`**, c'est-à-dire seulement quand l'employé est authentifié et ne vient pas d'être redirigé (connexion, prise de poste, pointage : ces redirections renvoient `null` plus haut, la page d'origine n'est pas comptée, la page de destination l'est quand elle s'ouvre).

Ce que cela coûte sur les pages : **rien à éditer à la main**. Le seul geste est le `?v=` de `nexus-auth.js` sur les 71 pages (exigé par `test_versions_scripts_20261121.js` : un script modifié doit changer d'épingle sur chaque page qui le charge). C'est un script de remplacement, déjà fait pour #681 (`20261221o1`) et #682 (`20261222o2`), vérifié par l'épreuve existante. Aucune page n'acquiert de balise `<script>` ou `<link>` de plus.

Variante écartée : un fichier `nexus-suivi-pages.js` chargé par `nexus-auth.js` via `NexusBuild.versionner`. Il faudrait quand même modifier `nexus-auth.js` (une ligne) donc le même `?v=` sur 71 pages, plus une requête réseau supplémentaire au chargement de chaque page. À écarter tant que la fonction tient en une vingtaine de lignes.

### 3.2 Dédoublonnage : où, et ce que coûte chaque option (arbitrage A2)

Règle voulue par le gérant : même employé, même page, moins de 5 minutes = un seul événement.

| Option | Principe | Avantages | Défauts et coûts |
|---|---|---|---|
| **Client seul** | `localStorage` : on n'envoie pas si la même page a été notée il y a moins de 5 minutes | aucune requête inutile, aucun coût base | non garanti : deux onglets, deux appareils, stockage vidé, client modifié ; l'application peut être contournée par n'importe quel script qui appelle l'API avec sa session |
| **Contrainte en base** (recommandée, avec le client) | index unique `(site, employee_id, page, tranche)` ; l'application insère avec `on conflict do nothing` (PostgREST : `Prefer: resolution=ignore-duplicates`) | garantie côté serveur, aucune fonction, aucun `SECURITY DEFINER`, aucun privilège de plus ; course entre deux onglets impossible | **tranches fixes de 5 minutes en UTC, pas fenêtre glissante** : deux ouvertures à 12:04:50 et 12:05:10 donnent deux lignes (20 secondes d'écart, deux tranches). La garantie exacte est « au plus un événement par page, par employé et par tranche de 5 minutes ». Le nombre de lignes reste borné (au plus 288 par page et par jour) |
| **RPC** `enregistrer_page_consultee(p_page)` | une fonction qui calcule site et employé elle-même et refuse si une ligne de moins de 5 minutes existe | fenêtre glissante exacte, une seule voie d'écriture, la table peut même ne plus accorder `INSERT` | **un privilège nouveau** : `SECURITY DEFINER` donc `row_security`, `search_path` fixé, filtre `site` obligatoires, `grant execute` à `authenticated` seul, `revoke` de `public` et `anon` ; une course entre deux appels simultanés exige un verrou (`pg_advisory_xact_lock`) ou, de toute façon, l'index unique ; une requête de lecture de plus à chaque écriture |

**Recommandation** : client (confort, économie) **plus** contrainte en base (garantie), sans RPC. Elle ne demande aucun privilège nouveau, ce que Guardian a posé comme règle. Le prix, à arbitrer par le gérant : « moins de 5 minutes » devient « une fois par tranche de 5 minutes ». Si la fenêtre glissante stricte est exigée, la RPC ci-dessus est proposée **sans être écrite**, avec ses garde-fous : `security definer`, `set search_path = public`, `set row_security = off` avec `site = (select current_employee_site_id())` et `employee_id = auth.uid()` écrits dans la requête, `revoke all on function ... from public, anon`, `grant execute ... to authenticated`, et épreuves de RLS identiques à celles de 12.

### 3.3 Écriture non bloquante

- Appel **sans `await`** : `nexusRequireAuth` rend la main sans attendre l'insertion.
- Tout dans un `try/catch` et un `.then(() => {}, () => {})` : une erreur réseau, de droit ou de contrainte est avalée. Elle est écrite dans la console de développement seulement (pas d'alerte, pas de bandeau, pas de journal d'erreur de plus).
- Aucune relance, aucune file d'attente hors ligne : un événement perdu est perdu. Le suivi dit « au moins », jamais « exactement » (voir 7.4).
- L'insertion démarre après le premier rendu possible : `setTimeout(..., 0)` ou `requestIdleCallback` quand il existe. Elle ne retarde ni le chargement, ni un `await` de la page.
- Si l'onglet s'ouvre en arrière-plan (`document.visibilityState === 'hidden'`), l'événement attend le premier passage au premier plan : une page préchargée mais jamais vue n'est pas une consultation. À arbitrer (A5).
- Pas de `await` sur la lecture de l'état de dédoublonnage ; la comparaison `localStorage` est synchrone.

### 3.4 Qui écrit, qui n'écrit pas

- Tous les rôles connectés écrivent sur leur propre compte (caissier, pompiste, renfort, manager, gérant). C'est précisément ce que le gérant demande de mesurer. La section 9 en tire les conséquences.
- **Le créateur en consultation d'un autre site n'écrit rien** (`employee.consultation_externe === true`, où `nexusRequireAuth` remplace `site_id` par le site consulté). Sans cette règle, le créateur apparaîtrait comme employé d'un site qui n'est pas le sien, et la politique d'insertion (4.1) le refuserait de toute façon. Sur son propre site, il écrit comme les autres.
- Un compte sans `site_id` est déjà déconnecté plus haut : aucun cas à traiter.

## 4. Sécurité

Référence de motif : la RLS de `stock_rapprochement_articles` (migration `20261219130000`), avec les pièges déjà appris, repris un par un en 4.4.

### 4.1 Politiques (proposées)

| Droit | Qui | Condition |
|---|---|---|
| `insert` | `authenticated` | `employee_id = (select auth.uid())` **et** `site = (select current_employee_site_id())` |
| `select` | `authenticated` | `((select current_employee_role()) = 'gerant' and site = (select current_employee_site_id()))` **ou** `((select je_suis_createur()) and exists (select 1 from sites s where s.site_id = pages_consultees.site and s.acces_createur_autorise = true))` |
| `update` | personne | aucune politique, aucun grant |
| `delete` | personne (application) | aucune politique, aucun grant ; la purge passe par `pg_cron` (5) |

Écart volontaire avec le motif de `stock_rapprochement_articles` : **le manager n'a pas la lecture** (la table de référence l'accorde au manager et au gérant). La demande du gérant dit « gérant du site et créateur autorisé » : un manager lirait les consultations de ses collègues et de son propre gérant, ce que la demande n'a pas écrit. Arbitrage A3.

L'insertion n'a pas de branche « créateur » : le créateur en consultation d'un autre site n'écrit pas (3.4), et sur son site il écrit comme employé.

### 4.2 Droits de table

```
revoke all on public.pages_consultees from public;
revoke all on public.pages_consultees from anon;
revoke all on public.pages_consultees from authenticated;
grant select on public.pages_consultees to authenticated;
grant insert (site, employee_id, page) on public.pages_consultees to authenticated;
```

- `anon` et `public` fermés **tous les deux** (un `revoke from public` seul ne ferme pas `anon`, leçon déjà apprise).
- `insert` accordé **par colonnes** : le client ne peut pas écrire `vue_le` ni `tranche` ni `id`. L'heure est celle du serveur, donc une consultation ne peut être ni antidatée ni postdatée. Le test de RLS vérifie qu'un `insert` qui nomme `vue_le` est refusé (`42501`).
- `TRUNCATE` fermé par le `revoke all` (technique de `20261016230000` l.403-411 déjà employée) ; l'épreuve interroge `has_table_privilege` pour chaque droit, un appel par droit.
- Pas de séquence (clé `uuid`), donc rien à fermer de ce côté.
- `select` accordé par table entière : les colonnes (`site`, `employee_id`, `page`, `vue_le`) sont toutes destinées au gérant ; **la RLS filtre les lignes, jamais les colonnes** : il n'y a aucune colonne confidentielle à cacher, c'est précisément pourquoi la table n'en porte pas d'autre (2.2).
- Garde multisite : `zz_nexus_site_garde` (`nexus_garde_site_ligne('site')`) posé comme sur `stock_rapprochement_articles`, en plus de la politique.

### 4.3 Fonctions appelées par les politiques

Les politiques appellent `current_employee_role()`, `current_employee_site_id()`, `je_suis_createur()`, et `auth.uid()`. Elles servent déjà d'autres tables au même rôle `authenticated` : l'incrément de migration **liste leur `EXECUTE`** pour `authenticated` dans l'épreuve (piège appris : une politique ou un CHECK qui appelle une fonction sans `EXECUTE` fait échouer l'écriture avec `42501`, pas la lecture). Aucune fonction nouvelle, donc aucun `grant execute` nouveau, **sauf** la fonction de résumé de l'écran (7.2), proposée en `SECURITY INVOKER`, avec un `grant execute` à `authenticated` seul et un `revoke` de `public` et `anon`.

### 4.4 Pièges connus et réponse

| Piège | Réponse dans la conception |
|---|---|
| `grant execute` manquant sur une fonction appelée par politique ou CHECK | listé et éprouvé (4.3) ; le CHECK de `page` est une expression régulière pure, sans fonction |
| `revoke from public` seul ne ferme pas `anon` | les deux `revoke`, épreuve `has_table_privilege('anon', ...)` pour chaque droit |
| `TRUNCATE` ouvert par les privilèges par défaut | `revoke all` avant `grant`, épreuve par droit |
| Une vue hérite des privilèges par défaut | pas de vue dans cette conception ; le résumé est une fonction `SECURITY INVOKER` (la RLS de l'appelant s'applique). Si une vue est préférée plus tard : `security_invoker = true`, `revoke all` de `anon` et `public`, épreuve de rôle |
| `excluded.*` exige `SELECT` | l'insertion est `on conflict do nothing` : pas d'`excluded`, pas de `do update`. `insert ... returning` n'est pas utilisé (l'employé n'a pas de droit `select` sur ses lignes, voir ci-dessous) |
| Un `upsert` valide la ligne avant le conflit | la ligne de remplacement doit déjà passer la politique et le CHECK ; elle les passe (elle est identique) |
| La RLS ne masque pas les colonnes | aucune colonne secrète (2.2) |
| Une alerte `raise exception` qui ne s'arrête pas / message de refus lu à tort | l'épreuve vérifie le code (`42501` pour un droit, `23514` pour un CHECK, `23505` jamais exposé puisque `do nothing`) et non un message |

L'employé ordinaire n'a **aucun droit de lecture** sur la table : il ne peut pas relire son propre historique. C'est cohérent avec la finalité (9) et évite qu'un compte compromis serve à lire l'activité des autres ; la question de lui offrir une lecture de ses propres lignes est posée en A8.

### 4.5 Aucune RPC `SECURITY DEFINER` n'est nécessaire

Ni pour l'écriture (3.2, contrainte en base), ni pour la lecture (7.2, `SECURITY INVOKER`), ni pour la purge (5.2, tâche `pg_cron` sous le rôle propriétaire de la base, pas de fonction appelable). La seule RPC `SECURITY DEFINER` possible est celle de 3.2, si la fenêtre glissante stricte est exigée. Dans ce cas, c'est un **privilège nouveau soumis à Guardian**, avec les garde-fous listés.

## 5. Conservation

### 5.1 Durée proposée : 90 jours (arbitrage A4, gérant)

- 90 jours couvrent un trimestre : assez pour voir une tendance d'usage, pas assez pour constituer l'historique d'une personne sur l'année.
- Plus long : plus de données personnelles sans question métier qui l'exige. Plus court (30 jours) : l'écran 90 jours ne tiendrait plus.
- La durée est écrite **une seule fois**, dans la tâche de purge (5.2) et dans la phrase d'information de l'écran (7.3), lue de la même constante côté page.

### 5.2 Méthode de purge

- **Qui la lance** : `pg_cron`, une tâche quotidienne (`cron.schedule`), exécutée par le rôle propriétaire de la base, déjà utilisé dans le dépôt (`20260731122041`). **Aucun `DELETE` n'est accordé à l'application.**
- **Quoi** : `delete from public.pages_consultees where vue_le < now() - interval '90 days'`, en une instruction. Au volume de 6, cela ne demande ni lot ni fenêtre de maintenance. Pas de fonction publique appelable : la commande est dans la définition de la tâche.
- **Avec quel droit** : celui du rôle qui crée la tâche (propriétaire). Ni `authenticated`, ni `anon`, ni `service_role` côté application.
- **Preuve** : l'épreuve de migration contrôle que la tâche existe (`cron.job`), que sa commande contient `interval '90 days'` et que `has_table_privilege('authenticated', 'pages_consultees', 'delete')` est faux.
- **Hors purge** : la suppression d'un employé efface ses lignes (`on delete cascade`). Pas d'effacement à la demande par l'application ; une demande d'effacement se traite côté base, par le créateur, hors de l'application, et relève de la section 9.
- **Alternative écartée** : partitions mensuelles supprimées en bloc. Plus rapide à purger, mais complexité (partitions à créer à l'avance, index unique par partition) sans bénéfice à ce volume.
- **Alternative écartée** : purge à la demande du gérant par un bouton. Elle exigerait un `DELETE` ou une RPC ouverts à l'application, donc un privilège nouveau.

## 6. Volume et performance

### 6.1 Calcul, hypothèses nommées (aucun chiffre réel)

| Hypothèse | Valeur basse | Valeur haute |
|---|---|---|
| H1 : comptes actifs sur la station | 8 | 20 |
| H2 : part de ces comptes qui ouvrent NEXUS un jour donné | 60 % | 100 % |
| H3 : pages distinctes ouvertes par personne et par jour, après dédoublonnage | 8 | 60 |
| H4 : jours de conservation | 90 | 90 |

- Événements par jour = H1 × H2 × H3. Bas : 8 × 0,6 × 8 = **38**. Haut : 20 × 1,0 × 60 = **1 200**. Valeur centrale : 12 comptes × 0,8 × 25 pages = **240**.
- Plafond théorique par employé, dédoublonnage 3.2 compris : au plus une ligne par page et par tranche de 5 minutes, soit 288 par page et par jour ; avec 71 pages, 20 448 par employé et par jour. Ce plafond ne se rencontre pas en usage ; il borne seulement un client défectueux (A6 : faut-il un second garde-fou ?).
- Lignes conservées à 90 jours : bas 3 420 ; central 21 600 ; haut **108 000**.
- Taille de ligne : environ 100 octets de données, trois index (clé, `(site, vue_le)`, `(site, employee_id, vue_le)`, plus l'index unique du dédoublonnage), soit au plus 300 octets par ligne tout compris. Haut : 108 000 × 300 ≈ **32 Mo**. Central : environ 6,5 Mo.
- Cette estimation vaut **par station**. Le nombre de stations multiplie, il ne change pas la forme (8).

### 6.2 Index

- `(site, vue_le)` : la période d'un site (résumé, 7.2) et la purge.
- `(site, employee_id, vue_le)` : le détail d'une personne sur une période.
- Unique `(site, employee_id, page, tranche)` : le dédoublonnage (3.2). Son préfixe recoupe l'index précédent ; on garde les deux, le second sert un tri par date que l'unique ne sert pas.
- L'épreuve de forme vérifie leur présence et leur ordre de colonnes. La mesure de plan (`explain`) est un script de `outils/`, joué par Guardian seul, comme pour STOCK-RAPPROCHEMENT-2.

### 6.3 Aucune requête lourde au chargement

- **Écriture** : une insertion par page et par tranche, en tâche de fond. Pas de lecture préalable (le dédoublonnage est dans `localStorage` puis dans l'index).
- **Lecture** : uniquement sur la page de suivi, et jamais au chargement des autres pages. Aucune page existante ne lit `pages_consultees`.
- **Pas de compteur mis à jour à chaque écriture**, pas de déclencheur d'agrégation : le résumé se calcule à la lecture (7.2), sur au plus 108 000 lignes d'un site, avec index.

## 7. L'écran du gérant

### 7.1 Emplacement : trois options comparées (arbitrage A1)

| Option | Pour | Contre |
|---|---|---|
| **A. Un bloc dans Paramètres Station** (section « Équipe et horaires », `secEquipe`) | le gérant y va déjà pour son équipe ; aucun nouveau lien de navigation | la page fait déjà 3 600 lignes et dix sections de réglage : mélanger **observation** et **réglage** dans une page de configuration la surcharge et brouille son sens ; un résumé par personne y serait long ; le premier écran de la section est déjà occupé |
| **B. La page « Résultats Équipe »** (`NEXUS-Resultats-Equipe-v1.html`) | c'est « l'équipe » pour un gérant | cette page parle de résultats et de performance ; y poser les consultations par personne les placerait à côté d'une évaluation, ce qui est exactement le classement individuel que la section 9 écarte par défaut |
| **C. Une page dédiée** `NEXUS-Pages-Consultees-v1.html` (**recommandée**) | une seule question par page (« qui a ouvert quoi, et quand ? »), premier écran lisible, aucun poids ajouté aux deux autres pages ; chargée seulement par qui la demande ; garde d'accès propre (`nexusRequireGestion`, gérant et créateur autorisé) | un lien de plus : un lien discret dans la section « Équipe et horaires » de Paramètres Station, sans autre changement de cette page, le suffit |

Recommandation : **C**, avec un seul lien de Paramètres Station. Nom de page provisoire.

### 7.2 Lecture : deux demandes, aucune lourde

1. **Résumé par personne** sur la période : pour chaque employé du site, nombre de jours avec au moins une consultation, nombre de pages différentes, dernière consultation. Proposé comme une fonction SQL `SECURITY INVOKER` (la RLS de 4.1 s'applique à l'appelant, elle ne contourne rien) : `suivi_pages_resume(p_site text, p_du timestamptz, p_au timestamptz)`. `grant execute` à `authenticated` seul, `revoke` de `public` et `anon`. Les employés sans aucune ligne sont rendus par la jointure avec `employees` du site (« n'a rien ouvert »). Épreuve de forme et de rôle comme les autres.
2. **Détail d'une personne** à la demande : un `select page, vue_le ... where site = ... and employee_id = ... and vue_le between ... order by vue_le desc limit 200`, déclenché par « Voir », avec pagination par curseur sur `vue_le`. Rien n'est lu pour les personnes dont le dépli reste fermé.

Aucune des deux ne tourne au chargement d'une autre page.

### 7.3 Premier écran et détail (schéma)

```
Pages consultées                           [7 jours] [30 jours] [90 jours]
Sur les 30 derniers jours, 11 personnes sur 14 ont ouvert NEXUS.
Le suivi garde 90 jours. Il ne dit pas combien de temps une page est restée ouverte.

Personne          Jours de présence    Dernière consultation
Employé test A         18               hier, 07:42            [Voir]
Employé test B          9               il y a 3 jours         [Voir]
Employé test C          0               aucune                  
...
(dépli sur place, sous la ligne choisie)
  Pages ouvertes : NEXUS-Cockpit-v2 · aujourd'hui 07:42 ...
```

- **Une carte, une question** : « qui a ouvert NEXUS, et quand ? ». Pas de carte d'indicateur, pas de graphique, pas de tableau de bord.
- **Pas de tableau au sens HTML** pour la liste des personnes : une liste de lignes (`li`) compactes, comme la liste du détail d'Optima, avec trois valeurs par ligne et un bouton « Voir » (dépli sur place, `aria-expanded`, `aria-controls`, région nommée, Échap rend le focus, comme #682). **Le tri par défaut est alphabétique**, pas par activité (9.3).
- Cibles de 44 px, jetons `--t-*`, rayons 12 et 8, IBM Plex, aucun emoji, Jour et Nuit par `nexus-theme.js`, mouvement de la maison (`--m-d-micro`) seulement pour le dépli, et rien d'animé pour un état « inconnu ».
- **Premier écran à 375 × 812** : titre, période, phrase de portée, début de liste, sans défiler. À 1280 × 800 : même contenu sur une colonne lisible (largeur de lecture limitée, pas d'étirement).
- Phrase de conservation toujours visible : le gérant comme la personne observée savent que 90 jours sont gardés.

### 7.4 États

| État | Ce que voit le gérant |
|---|---|
| Chargement | rien, pas de squelette inventé ; le titre et la période sont déjà là |
| Aucune donnée | « Le suivi a commencé le (date). Aucune consultation n'est enregistrée avant cette date. » La date est la plus ancienne ligne du site, ou la date de mise en service si le site n'a encore aucune ligne. **Jamais « personne n'a consulté »** pour une période qui précède la mise en service |
| Erreur de lecture | une phrase discrète (`role="status"`), la page reste utilisable : « Les consultations n'ont pas pu être lues. » |
| Donnée non fiable | le suivi est « au moins » : une ouverture n'est pas notée si l'écriture a échoué (3.3) ; la page le dit en une ligne de portée, pas en alerte |
| Accès refusé | un manager ou un employé qui ouvre l'adresse directement est renvoyé par `nexusRequireGestion`, comme les autres pages de gestion ; la RLS refuse de toute façon la lecture |

### 7.5 Non-surcharge

Rien n'est ajouté aux autres pages : ni pastille, ni compteur, ni ligne. Le lot « écran » ne touche ni Cockpit, ni Optima, ni Paramètres Station au-delà d'un lien. L'écran n'exporte rien (pas de CSV) : une exportation est une décision à part (A7).

## 8. Multisite

Rien n'est propre à une station : la table porte `site` ; les politiques filtrent par `current_employee_site_id()` ; l'index commence par `site` ; la garde multisite `nexus_garde_site_ligne('site')` est posée ; la page n'a aucune liste de sites écrite en dur. Une nouvelle station n'exige ni migration, ni configuration : le suivi s'y met en route dès le déploiement du point d'entrée. Les épreuves de RLS utilisent **deux sites fictifs** (`site-test-a`, `site-test-b`) pour prouver qu'un gérant ne lit pas l'autre site et qu'un employé ne peut pas écrire pour l'autre. Le créateur n'écrit rien en consultation externe (3.4) et lit uniquement les sites dont `acces_createur_autorise` est vrai.
