# Procédure Production : S2-Boutique M1 et M2 (#409, PR #473)

Rien de ce document n'a été exécuté en Production. Chaque étape suppose un GO du gérant, relayé par Guardian, pour la migration
concernée. Les lectures de la partie 3 ne se jouent qu'après ce GO et toujours **filtrées par site** (`:site` = le site visé ;
jamais de comptage global sans filtre).

## 1. Ordre d'application (Guardian applique)
1. **Avant** : relire la base (les migrations appliquées ne se déduisent pas du dépôt). Vérifier que `20261201100000` (S2) et
   `20261201150000` (S2.1) sont inscrites, que `20261203100000` et `20261203110000` ne le sont pas, et que le job
   `produits-traiter` tourne bien chaque minute (`cron.job`). Noter le nombre de tâches `produits` par statut, pour le site visé.
2. **M1 `20261203100000`** d'abord. Elle corrige un défaut déjà présent en Production : S2.1 y publie `jours_couverts` à 0 avec
   `non_mesure`, ce que le contrôle de `resultats_lignes` refuse (le recalcul d'un mois vidé échoue). Elle crée le résultat de
   station (`@station`, 15 lignes par site et mois) et son bloc de rattrapage crée **une demande par site et par mois ayant des
   lignes contenues** (aucun planning n'est ajouté). Le job tournant chaque minute, **tout est traité dans les minutes qui suivent**.
3. **Attendre** que les tâches du rattrapage soient publiées (lecture 3.1) avant d'appliquer M2.
4. **M2 `20261203110000`** ensuite (elle dépend de `produits_demander_si_change` de M1). Elle ne crée aucune demande à
   l'application ; elle en créera à chaque retrait de lignes ou déclaration de nature qui change l'état d'un mois, et le job les
   traitera aussitôt.
5. Le code de la carte Boutique n'est pas touché tant que la lecture de contrôle n'est pas faite et jugée concordante.

## 2. Retour (si la lecture de contrôle ne concorde pas)
M2 d'abord (`supabase/retours/20261203110000_…`, rend toutes ses fonctions et triggers, sans toucher aux données), puis M1.
Le retour M1 est **refusé** tant que des lignes `@station` sont publiées (journal append-only) : leur retrait est une décision du
gérant. En pratique, après M1, le retour de M2 seul est le geste sûr ; M1 reste en place.

## 3. Lecture de contrôle (lecture seule, sous GO, par site)
3.1 **Demandes du rattrapage** (nombre attendu : un par mois ayant des lignes contenues pour le site) :
```sql
select statut, count(*) from public.resultats_taches
 where moteur = 'produits' and site_id = :site and cle_idempotence like '%|rattrapage|%'
 group by 1;
select count(distinct to_char(periode_debut,'YYYY-MM')) as mois_attendus from public.products
 where site = :site and periode_fin < (date_trunc('month', periode_debut) + interval '1 month')::date;
```
3.2 **Lots publiés et lignes `@station`** (15 lignes par mois ; 1 lot par tâche publiée) :
```sql
select c.periode, count(*) as lignes from public.resultats_courant c
  join public.resultats_lignes l on l.lot_id = c.lot_id
 where c.moteur = 'produits' and c.site_id = :site and l.dimension = '@station'
 group by 1 order by 1;
select statut, count(*) from public.resultats_taches where moteur = 'produits' and site_id = :site group by 1;
select type, count(*) from public.resultats_incidents where site_id = :site and created_at > :debut_application group by 1;
```
Attendu : aucune tâche `echec` ni incident `demande produits en échec` ; chaque mois courant porte 15 lignes `@station`.
3.3 **Comparaison au calcul provisoire pour le dernier mois mesuré** : lire `marge_estimee_pmp`, `ca_commercial_ht` et `taux_marge`
sous `@station` (états `mesure` ou `partiel`, avec `jours_couverts` et `jours_du_mois`), puis les rapprocher des chiffres que la
carte affiche pour le même mois (`NexusTempo.resumerMargeImport`, même station). Écrire l'écart ; il doit être nul sauf cause
nommée (par exemple : la carte intègre les produits d'appel, ce que la station fait aussi depuis MP-C2 ; une nature déclarée
sous un nom en double n'est pas appliquée par le résultat officiel).
3.4 **Absence d'effet de bord** : le nombre de jobs `cron.job` et les tâches des autres moteurs sont inchangés.

## 4. Après la lecture
Seulement si 3.3 concorde : lot suivant (carte Boutique branchée sur `resultats_lire_courant`, avec le correctif du libellé
« hors produits d'appel »), puis retrait de `resumerMargeImport` après une dernière lecture de contrôle. Rien de cela n'est
dans #473.
