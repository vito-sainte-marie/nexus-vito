# S2 Produits : fiche technique de la première livraison

Statut : **fiche validée, code en cours** (ordres Guardian 7306946969 puis 7308018199 sur #409, 01/12/2026).
Précède : `docs/conception/s2-produits-audit-legitimite.md` (réponses intégrées). Rien de ce document n'est appliqué en Production.

## 1. Périmètre : mesurer avant d'élargir

**Une référence × une période × un site.** Le premier moteur serveur calcule, pour un article, une période (`AAAA-MM`) et un site, les indicateurs que `NexusProduitsMesure.mesurer` calcule aujourd'hui dans le navigateur, et rien d'autre.

Dans la première livraison :
- un seul `moteur` : `produits` ;
- une seule forme de période : `AAAA-MM` (les formes `AAAA-Www` et `AAAA-MM-JJ` du socle restent inutilisées) ;
- indicateurs de la mesure : quantité vendue, chiffre d'affaires HT, coût au PMP, marge estimée au PMP (jamais certifiée, règle Scanner du 18/11/2026), TVA avec son état (`confirmee` / `importee` / `incoherente`) ;
- exclusions déjà écrites : ligne ACOMPTE (15/11/2026), démarque par préfixe de date (18/11/2026) ;
- états portés par le socle : `etat` (`mesure` / `partiel` / `non_mesure`) et `constat` (`constate` / `provisoire`).

Hors de la première livraison : classement, seuils de classement, signal « prix à 1 € », observation hausse/baisse, couverture en jours, élargissement à toutes les références ou à plusieurs sites, tout écran. Ils restent dans le navigateur, inchangés.

## 2. Moteur et formule

- La source de vérité du calcul est `nexus-produits-mesure.js`. Le moteur serveur doit donner **le même résultat**, sans réécrire une règle métier : toute règle déjà datée (audit § 2) est reprise telle quelle, aucune nouvelle n'est inventée.
- **Option A retenue (ordre Guardian 7308018199)** : fonction SQL `produits_mesurer(site, article, periode)`. Elle n'ajoute ni secret, ni déploiement, ni permission. L'épreuve de parité JS/SQL fait partie du contrat de la garde. L'option B (Edge Function) ne redevient une alternative que si la parité se révèle impossible.
- Cas limites (cités, non modélisés) : remises, prix administrés et packs suivent la section « Cas limites » de l'audit. Pour un pack : ventes mesurées telles qu'exportées, **stock et couverture `non_mesure`**, sans décomposition.

## 3. Déclenchement et exécution

- **Chemin d'import établi** : l'import écrit depuis le navigateur par la RPC atomique `import_publier_ventes` (security invoker), qui supprime puis insère dans `products` pour (site, début, fin). C'est le seul chemin de publication.
- **Déclencheur serveur** : un trigger `after insert` **par instruction** sur `products` (table de transition), qui déduit les (site, période `AAAA-MM`) distincts et une empreinte du lot importé, puis appelle un enveloppeur security definer qui appelle `resultats_demander`. Le navigateur n'appelle rien. Le trigger ne calcule rien : il met en file.
- **Clé d'idempotence** : `site + période + empreinte du lot importé`. Un import en plusieurs requêtes ne crée qu'une seule tâche active.
- **Exécuteur** : `produits_traiter()` réserve (`resultats_reserver`), calcule (`produits_mesurer`) et publie (`resultats_publier`). Droits `service_role` seulement. **Sa planification (pg_cron) est une décision distincte du gérant**, comme pour DC5 et le job S1. Sur Test, je l'active le temps de l'épreuve, puis je le retire, et je le dis.
- `resultats_recuperer` reste **non planifiée**.
- **Périmètre « une référence »** : la liste des références mesurées est un paramètre de données (table `produits_perimetre(site_id, article)`), pas du code. La première livraison y inscrit une seule référence. L'élargir se fait par `insert` dans cette table, **sans nouvelle migration**.
- Le graphe de dépendances est vide dans la migration S1 ; S2 y inscrit uniquement le moteur `produits`.

## 4. Lecture réservée (décision du gérant, 01/12/2026, 05:40, heure de Martinique)

Synthèse **et** détail de Produits : managers et gérant seulement. Rien n'est ouvert aux employés.

- Côté serveur, par moteur, sans toucher au comportement des autres moteurs : la politique RLS de lecture de `resultats_courant`, `resultats_lots` et `resultats_lignes` pour `produits`, et `resultats_lire_courant` (refus `42501`).
- On **réutilise `public.current_employee_role()`** : `in ('manager', 'gerant')`.
- **Vérifié** : le créateur est une ligne `employees` ordinaire avec `est_createur = true` ; `current_employee_role()` lui renvoie donc `manager`. Une règle `in ('manager','gerant')` seule **l'ouvrirait par défaut**. La règle exclut donc `est_createur` sauf consentement du site (`je_suis_createur()` et `sites.acces_createur_autorise`).
- Ce resserrement modifie la migration S1, non appliquée en Production. Je le porte dans la migration S2, comme un changement distinct et nommé.

## 5. Épreuves (Test seulement, jeu fictif)

Chacune doit pouvoir **rougir** sur un défaut injecté (mutant).

1. **Parité** : sur un jeu de ventes fictif couvrant ACOMPTE, démarque datée, TVA des trois états, prix à 1 €, prix administré, pack, le serveur donne les mêmes valeurs que `mesurer` côté navigateur, ligne par ligne.
2. **Exactitude métier indépendante** : valeurs attendues écrites à la main dans l'épreuve, pas recalculées par le même code (note § 10 c).
3. **Lecture** : un manager et le gérant du site lisent ; **un employé actif du site obtient 0 ligne et un refus** ; un employé d'un autre site n'obtient rien ; le créateur lit avec consentement donné et **n'obtient rien sans consentement** (deux cas testés).
4. **Idempotence** : deux imports de la même période ne produisent qu'une génération.
5. **États** : un pack renvoie `non_mesure` pour stock et couverture ; une période sans vente renvoie `non_mesure`, jamais zéro.
6. **Écriture** : les fonctions d'écriture restent `service_role` seulement ; `anon` et `authenticated` sont refusés.
7. **Volume** : mesurer le nombre de lignes de `resultats_lignes` pour la première référence × une période × un site, puis le projeter sur le catalogue complet. Rapport chiffré joint, avant tout élargissement (note § 10 b).

## 6. Hors périmètre, rappel

- Rien en Production : la migration S1 n'y est pas appliquée (GO distinct) ; la migration S2 ne le sera pas avant le sien.
- Aucun écran, aucun changement des cinq consommateurs de `margeDirectrice`.
- Aucune décision sur les seuils sans écrit : ils sont listés à la fin de l'audit pour le gérant, et ne conditionnent pas cette livraison.

## 7. Livrables après revue

1. Migration S2 (fonction de mesure, inscription du moteur au graphe, politique de lecture réservée) ;
2. épreuves ci-dessus, branchées dans la suite existante ;
3. rapport de volume ;
4. fiche de reprise `S2-PRODUITS` mise à jour.

## 8. Décisions prises

- Option A (SQL) retenue. Chemin d'import établi (§ 3). Aucune question ouverte pour la revue.
