# Fiche technique S1 — socle transversal des résultats officiels

Lot : `SOCLE-RESULTATS-OFFICIELS-S1-20261130` · branche `claude/socle-s1-resultats` · PR brouillon vers `production`
Instruction : #409, commentaire 7266137427 (gérant, 29/11/2026). Statut de cette fiche : **validée par Guardian (7278375944) avec quatre ajustements, intégrés ci-dessous (§9) ; le code suit.**
Hors périmètre : tout moteur réel (S2), toute interface, toute écriture en Production. Le registre du rail n'est pas touché.

## 1. Principe

Événement métier → file → traitement serveur → résultat officiel daté et versionné.
Composants existants seulement : Postgres, `pg_cron`, fonctions SQL. `pg_net` / Edge ne sont pas utilisés en S1 (le moteur d'essai est une fonction SQL) ; ils s'ajouteront en S2 pour le calcul réel, sans changer ce modèle.

Un résultat « officiel » n'existe que s'il a été publié par `resultats_publier`, seule fonction qui écrit un lot, ses lignes, le pointeur et le journal, en une transaction.

## 2. Modèle (tables du schéma `public`, préfixe `resultats_`)

Préfixe plutôt qu'un schéma dédié : le schéma resterait à exposer à PostgREST pour la lecture, ce qui est une permission nouvelle. **Tranché (Q1) : `public` avec préfixe.**

| Table | Rôle | Colonnes essentielles |
|---|---|---|
| `resultats_graphe` | dépendances entre moteurs, déclarées par migration, ajout seul | `moteur`, `amont_moteur`, `majeure_amont` (version majeure acceptée), `bail_minutes` (durée du bail du moteur, défaut 5 ; non utilisée en S1) |
| `resultats_taches` | file de travail | `id`, `site_id` (FK `sites`), `moteur`, `version_moteur`, `periode`, `cause`, `empreinte_entrees`, `cle_idempotence` (unique avec `site_id`), `generation`, `statut`, `tentative`, `bail_jeton`, `bail_echeance`, `erreur`, `a_relancer`, `cree_le`, `maj_le` |
| `resultats_generations` | compteur croissant | `site_id` (FK `sites`), `moteur`, `periode`, `derniere` — une ligne par triplet, incrémentée par `resultats_demander` seulement |
| `resultats_lots` | lots publiés, **ajout seul** | `id`, `site_id` (FK `sites`), `moteur`, `version_moteur`, `periode`, `tache_id`, `generation`, `lots_amont uuid[]`, `empreinte_entrees`, `periode_close` (calculée ou vérifiée par la base, jamais déclarée), `somme_controle`, `publie_le` |
| `resultats_lignes` | lignes de résultat, **ajout seul** | `lot_id`, `site_id` (FK `sites`), `indicateur`, `dimension`, `valeur numeric`, `unite`, `etat` (`mesure` / `partiel` / `non_mesure`), `constat` (`constate` / `provisoire`) |
| `resultats_courant` | pointeur du lot courant | `site_id` (FK `sites`), `moteur`, `periode` → `lot_id`; déplacé uniquement par `resultats_publier` |
| `resultats_deplacements` | journal des déplacements, **ajout seul** | `site_id`, `moteur`, `periode`, `lot_avant`, `lot_apres`, `cause`, `date` |
| `resultats_instantanes` | listes de lots citées par un rapport, **ajout seul** | `id`, `site_id`, `lots uuid[]`, `controle` (`coherent`), `somme_controle`, `cree_le` |
| `resultats_incidents` | tâches bloquées | `tache_id`, `site_id`, `cause`, `cree_le` (ajout seul) |

Statuts d'une tâche : `attente`, `en_cours`, `publiee`, `obsolete`, `echec`, `bloquee`.
`somme_controle` d'un lot : sha-256 du contenu canonique (lignes triées) ; recalculable, donc vérifiable après coup.

Contraintes d'unicité structurantes :
- `unique (site_id, cle_idempotence)` sur les tâches ;
- index unique partiel `(site_id, moteur, periode) where statut in ('attente','en_cours')` : au plus **une** tâche active par triplet ;
- `unique (site_id, moteur, periode, generation)` sur les lots ;
- `check` sur `periode` (taches, generations, lots, courant) : trois formes seulement, `AAAA-MM`, `AAAA-Www`, `AAAA-MM-JJ` ; fonction `resultats_periode_fin(periode)` (fin de période, jour exclu) utilisée par `resultats_publier`.

## 3. Fonctions (toutes `security definer`, `search_path = public, pg_temp`)

Écriture : exécutables par `service_role` seulement. `revoke all … from public, anon, authenticated`.

| Fonction | Rôle |
|---|---|
| `resultats_demander(site, moteur, version, periode, cause, empreinte, cle)` | Idempotente sur la clé : même clé → renvoie la tâche existante, aucune génération consommée. Sinon incrémente `derniere` **atomiquement** (`insert … on conflict do update set derniere = derniere + 1 … returning`) : pas de lecture puis écriture, donc aucune génération sautée ni dupliquée sous concurrence. Aucune tâche active : crée la tâche en `attente`. Tâche `attente` : la met à jour (génération, empreinte, cause). Tâche `en_cours` : note `a_relancer`, ne touche pas au calcul. |
| `resultats_reserver(moteur)` | `for update skip locked` : prend la plus ancienne tâche `attente`, passe `en_cours`, pose un jeton de bail et une échéance (5 min). |
| `resultats_publier(tache, jeton, lignes jsonb, lots_amont uuid[], periode_close bool)` | `periode_close` n'est qu'une déclaration de l'appelant, **vérifiée** : la fin de période est calculée par `resultats_periode_fin` dans le fuseau de la station ; tant qu'elle n'est pas passée le lot est toujours `provisoire`, et une période encore ouverte déclarée close est refusée, cause `periode_ouverte`. Une transaction (verrou sur la ligne `resultats_courant` du triplet). **Garde de publication tardive** : refuse et passe la tâche à `obsolete` si (a) le jeton ou l'échéance du bail ne tient plus, (b) `generation` < `derniere`, (c) un lot amont cité n'est plus le courant de son triplet. Sinon : insère lot + lignes (`constat = provisoire` si période non close), déplace le pointeur, écrit le déplacement, met la tâche `publiee`, met en file les moteurs aval du graphe (cause `amont:<lot>`), et relance une tâche si `a_relancer`. |
| `resultats_echouer(tache, jeton, erreur)` | Rien n'est publié ; tâche `echec`, erreur conservée, nouvelle tâche si `a_relancer`. |
| `resultats_recuperer()` | **Non planifiée par la migration** (règle DC5 : l'activation est une décision distincte du gérant). Activation : `select cron.schedule('resultats-recuperer', '* * * * *', 'select public.resultats_recuperer()');` Désactivation : `select cron.unschedule('resultats-recuperer');` Prévue chaque minute une fois activée. Bail expiré : `attente`, `tentative + 1` ; à la 3e tentative épuisée : `bloquee` + ligne d'incident. |
| `resultats_instantane(site, lots uuid[])` | Service seulement. Refuse avec une cause nommée si : un lot est d'une autre station ; un lot aval ne cite pas exactement les lots amont de l'instantané ; deux versions de moteur incompatibles (majeure différente du graphe). Sinon insère l'instantané et renvoie son identifiant. |

Lecture, appelable par un utilisateur : `resultats_lire_courant(moteur, periode)` — **sans paramètre de station**, site lu par `current_employee_site_id()`, employé actif exigé. Les tables `resultats_lots`, `_lignes`, `_courant`, `_instantanes` ont en plus un `select` pour `authenticated` filtré par RLS sur `site_id = current_employee_site_id()` ; `_taches`, `_generations`, `_deplacements`, `_incidents`, `_graphe` : aucun accès client.

## 4. Sécurité

- `enable` + `force row level security` sur les 9 tables ; `revoke all … from public, anon, authenticated`, puis seulement `grant select` (4 tables) à `authenticated`. Rien pour `anon`.
- Garde d'ajout seul : trigger `before update or delete` + `before truncate` sur lots, lignes, déplacements, instantanés, incidents, graphe (même fonction `…_immuable` que `supervision_journal_immuable`, erreur `55000`). `resultats_taches`, `_generations` et `_courant` sont mutables, mais seulement par les fonctions de service.
- Aucune fonction utilisateur ne prend une station en paramètre. Aucune permission nouvelle pour un rôle d'utilisateur : le `select` RLS et `resultats_lire_courant` sont les deux seules ouvertures, en lecture, sur la station de l'appelant.
- Leçons des gardes précédentes appliquées : `revoke … from anon` explicite (pas seulement `public`) ; tout `default privileges` vérifié après création ; les tables d'écriture service n'exposent aucun `grant` à `authenticated`.

## 5. Moteurs d'essai et graphe

Le graphe de la migration est **vide**. L'épreuve déclare, dans sa transaction annulée, trois moteurs d'essai : `essai_a`, `essai_b` (aval de `a`), `essai_c` (indépendant), avec `majeure_amont`. Rien ne subsiste en base après l'épreuve. Les moteurs d'essai sont des fonctions de test dans le fichier d'épreuve, jamais dans une migration (Q2).

## 6. Épreuve (écrite avant exécution)

Fichier d'épreuve SQL `supabase/epreuves/socle_s1_resultats.sql` exécuté sur **Test** dans `begin; … rollback;`, deux stations fictives `s1-a` et `s1-b` créées dans la transaction annulée (clé étrangère vers `sites`), rôles simulés par `set local role` + `request.jwt.claims`. Chaque ligne ci-dessous est le résultat attendu, fixé ici avant l'exécution ; l'épreuve échoue (`raise exception`) si un attendu diffère. Doublée côté CI d'un test Node statique qui fige la migration (RLS forcée, absence de grant `anon`, gardes présentes, aucune fonction utilisateur avec paramètre de station).

| # | Cas | Attendu |
|---|---|---|
| 1 | Même clé deux fois | 1 tâche, même `id` renvoyé, génération = 1 (non consommée la 2e fois), 0 lot créé par la 2e demande |
| 2 | Deux demandes simultanées (clés différentes), l'une pendant `en_cours` | 1 seule tâche active ; génération passe à 2 ; `a_relancer = true` ; la tâche en cours reste `en_cours` |
| 2b | Deux sessions réelles concurrentes (deux `psql`) appelant `resultats_demander` en rafale sur le même triplet | aucune génération sautée, aucun doublon de génération, aucune tâche active en double (hors transaction annulée, stations `s1-*` créées puis supprimées) |
| 3 | Échec en cours de publication (ligne invalide forcée au milieu des lignes) | transaction annulée : 0 lot, 0 ligne, pointeur inchangé, 0 déplacement ; tâche non `publiee` |
| 4 | Bail expiré pendant le calcul, puis `resultats_recuperer()` | tâche `attente`, tentative 2 ; après 3 expirations : `bloquee` + 1 incident ; publication avec l'ancien jeton refusée |
| 5 | Publication tardive après demande plus récente | tâche `obsolete`, 0 lot publié, pointeur inchangé, une tâche de génération 2 en `attente` |
| 5b | Publication dont un lot amont n'est plus courant | tâche `obsolete`, 0 lot |
| 6 | `update` / `delete` / `truncate` sur lot, ligne, déplacement, instantané, incident, graphe | 18 refus, `sqlstate 55000`, aucune ligne modifiée |
| 7 | Instantané : lots d'une même station cohérents | accepté, `controle = coherent` |
| 7b | Instantané : aval citant un autre lot amont que celui de l'instantané | refusé, cause `amont_different` |
| 7c | Instantané : versions de majeure incompatible | refusé, cause `version_incompatible` |
| 7d | Instantané : lot d'une autre station | refusé, cause `autre_station` |
| 8 | Isolation : `authenticated` de `s1-a` lit les lots de `s1-b` | 0 ligne ; `resultats_lire_courant` ne renvoie que `s1-a` |
| 8b | `authenticated` écrit une tâche, un lot, appelle `resultats_publier` | refus (permission) pour chacun |
| 8c | `anon` : lecture et écriture, toutes tables | refus, 0 ligne |
| 9 | Période non close | toutes les lignes `constat = provisoire` ; période close : `constate` |
| 9b | Période encore ouverte déclarée close | refusé, cause `periode_ouverte` ; 0 lot |
| 9c | Période mal formée (`2026-13`, `2026-W60`, `hier`) | refusée par le `check`, 0 ligne |
| 10 | Aval : publication de `essai_a` | tâche `essai_b` en `attente`, cause `amont:<lot>` ; `essai_c` non déclenché |

Preuve annulée : sortie de l'épreuve + `select count(*)` de chaque table `resultats_*` avant/après (identiques, 0 résidu) jointe à la PR.

## 7. Livrables du lot (après revue de cette fiche)

1. Migration `…_socle_resultats_s1.sql` (Test d'abord ; rien en Production sans GO du gérant).
2. `supabase/epreuves/socle_s1_resultats.sql` + `test_socle_resultats_s1_20261130.js` (statique, sans git, lancé par `run-tests.js`).
3. Mise à jour du dictionnaire de données.
4. PR brouillon, sans toucher `config-par-environnement` ni `docs/handoff/STATE.json`.

## 8. Réponses de la revue

- **Q1** `public` avec préfixe. **Q2** graphe vide en migration, moteurs d'essai dans l'épreuve annulée seulement. **Q3** colonne distincte `constat`.
- **Q4** bail 5 min et récupération chaque minute, valeurs de départ ; colonne `bail_minutes` dans `resultats_graphe`, non utilisée en S1.
- **Q5** égalité de la version majeure. **Q6** `periode text` canonique, validée en base (§9, ajustement 2).

## 9. Ajustements intégrés (Guardian 7278375944)

1. **Période close** : calculée ou vérifiée par `resultats_publier`, jamais simple déclaration. Période non échue dans le fuseau de la station : toujours `provisoire` ; déclarée close alors qu'ouverte : refus `periode_ouverte` (cas 9b).
2. **Format de période** : `check` en base sur les trois formes et fonction `resultats_periode_fin(periode)` (cas 9c).
3. **Station** : `site_id` en clé étrangère vers `sites` sur tâches, lots, lignes, pointeur et instantanés ; `s1-a` et `s1-b` créées dans la transaction annulée.
4. **Concurrence sur `resultats_generations`** : incrément atomique ; cas 2b prouvé avec deux sessions réelles.

## 10. Notes pour S2 (non traitées ici)

- (a) Sur événement métier, `resultats_demander` est appelée par une fonction `security definer` serveur existante, jamais par le navigateur.
- (b) Volume de `resultats_lignes` (ajout seul) : à mesurer après le premier moteur réel.
- (c) La condition 3 (justesse métier indépendante de la parité navigateur/serveur) est portée par la fiche S2.
- (d) **Condition d'entrée de S2** (Guardian, #449) : la lecture est aujourd'hui ouverte à tout employé actif de la station (`_lecture_station`, `resultats_lire_courant`). La restriction par rôle et par moteur doit être tranchée avant le premier moteur réel, faute de quoi un caissier lirait les résultats financiers. Pas de code en S1.
