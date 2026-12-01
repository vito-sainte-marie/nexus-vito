# S2 Produits : fiche technique de la première livraison

Statut : **fiche pour revue, avant tout code** (ordre Guardian 7306946969 sur #409, 01/12/2026).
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
- Choix à trancher en revue (je recommande A) :
  - **A. Fonction SQL** `produits_mesurer(site, article, periode)` en security definer, qui lit les ventes importées et le PMP. Un seul langage côté base, testable avec les épreuves SQL du dépôt.
  - **B. Edge Function** appelant le même module JavaScript. Garantit la parité par construction, mais ajoute un déploiement et un secret.
- Cas limites (cités, non modélisés) : remises, prix administrés et packs suivent la section « Cas limites » de l'audit. Pour un pack : ventes mesurées telles qu'exportées, **stock et couverture `non_mesure`**, sans décomposition.

## 3. Déclenchement

- L'événement est l'**import des ventes** par un site. Une fonction security definer côté serveur, appelée par le chemin d'import existant, appelle `resultats_demander('produits', période, site…)`. **Jamais le navigateur** (note § 10 a du socle).
- `resultats_demander` est idempotente : un second import de la même période ne crée pas de seconde tâche en cours.
- L'exécution passe par `pg_net` vers l'Edge, ou directement par la fonction SQL si l'option A est retenue (dans ce cas `pg_net` n'est pas nécessaire en première livraison).
- `resultats_recuperer` (reprise des tâches perdues) reste **non planifiée** : l'activation est une décision distincte du gérant, comme pour DC5.
- Le graphe de dépendances est vide dans la migration S1 ; S2 y inscrit uniquement le moteur `produits`.

## 4. Lecture réservée (décision du gérant, 01/12/2026, 05:40, heure de Martinique)

Synthèse **et** détail de Produits : managers et gérant seulement. Rien n'est ouvert aux employés.

- Côté serveur, par moteur, sans toucher au comportement des autres moteurs :
  - la politique RLS de lecture de `resultats_courant` et `resultats_lignes` pour le moteur `produits` ;
  - `resultats_lire_courant(moteur, période)` : refus (`42501`) pour un employé actif qui n'est ni manager ni gérant, quand le moteur est `produits`.
- On **réutilise `public.current_employee_role()`** (déjà employée par les politiques `audits_caisse`, FDJ et les écarts de caisse) : `in ('manager', 'gerant')`. Aucune fonction concurrente.
- Le créateur ne lit que dans le cadre existant du consentement : `acces_createur_autorise` (migration `20260906100000_garde_createur_sites`). Point à vérifier à l'implémentation : la valeur que `current_employee_role()` renvoie pour un créateur, afin que la règle ne l'ouvre pas par défaut.
- Ce resserrement modifie la migration S1, non appliquée en Production. Je le porte dans la migration S2, comme un changement distinct et nommé, pour ne pas réécrire S1.

## 5. Épreuves (Test seulement, jeu fictif)

Chacune doit pouvoir **rougir** sur un défaut injecté (mutant).

1. **Parité** : sur un jeu de ventes fictif couvrant ACOMPTE, démarque datée, TVA des trois états, prix à 1 €, prix administré, pack, le serveur donne les mêmes valeurs que `mesurer` côté navigateur, ligne par ligne.
2. **Exactitude métier indépendante** : valeurs attendues écrites à la main dans l'épreuve, pas recalculées par le même code (note § 10 c).
3. **Lecture** : un manager et le gérant du site lisent ; **un employé actif du site obtient 0 ligne et un refus** ; un employé d'un autre site n'obtient rien ; le créateur ne lit que consentement donné.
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

## 8. Questions à trancher par la revue

- Option A (SQL) ou B (Edge) du § 2.
- Le chemin d'import qui appellera `resultats_demander` : l'import actuel des ventes est-il déjà un point serveur unique ? À confirmer avant d'écrire, et sans lecture Production.
