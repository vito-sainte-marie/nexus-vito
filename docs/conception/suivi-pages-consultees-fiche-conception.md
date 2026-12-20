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
| **Contrainte en base** (recommandée, avec le client) | index unique `(site, employee_id, page, tranche)` ; l'application insère avec `on conflict do nothing` (PostgREST : `Prefer: resolution=ignore-duplicates`) | garantie côté serveur, aucune fonction, aucun `SECURITY DEFINER`, aucun privilège de plus ; course entre deux onglets impossible | **tranches fixes de 5 minutes en UTC, pas fenêtre glissante** : deux ouvertures à 12:04:50 et 12:05:10 donnent deux lignes (20 secondes d'écart, deux tranches). Le garantie exacte est « au plus un événement par page, par employé et par tranche de 5 minutes ». Le nombre de lignes reste borné (au plus 288 par page et par jour) |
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
