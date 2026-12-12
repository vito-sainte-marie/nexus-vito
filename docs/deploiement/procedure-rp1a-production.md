# Procédure Production : RP-1a, ventilations du moteur `produits` (#409, PR #527)

Rien de ce document n'a été exécuté en Production. Chaque étape suppose un GO du gérant, relayé par Guardian. Les lectures de la
partie 3 ne se jouent qu'après ce GO et toujours **filtrées par site** (`:site` = le site visé ; jamais de comptage global).

## 1. Ordre proposé
1. **Avant** : relire la base. Vérifier que `20261203100000` (S2-Boutique M1) est inscrite et que `20261212100000` ne l'est pas ; que le
   job `produits-traiter` tourne chaque minute :
   ```sql
   select jobname, schedule, active from cron.job where jobname = 'produits-traiter';
   select statut, count(*) from public.resultats_taches where moteur = 'produits' and site_id = :site group by 1;
   ```
2. **GO migration** : appliquer `supabase/migrations/20261212100000_rp1a_produits_ventilations.sql` sur le projet Production
   (`uzhjpqpctpvxytxpxoqz`), en une transaction. Elle redéfinit `produits_traiter` et `produits_empreinte_etat`, crée
   `produits_mesurer_ventilations` (écriture `service_role` seulement) et crée **une demande par site et par mois ayant des lignes
   contenues** (cause `rattrapage-rp1a`). Elle ne planifie aucun job : le job existant traite les demandes dans les minutes qui suivent.
3. **Attendre** la fin du traitement (lecture 3.1), puis faire la lecture de contrôle (3.2 à 3.4).
4. **GO fusion de #527** seulement ensuite : le code se dégrade proprement (« non mesuré ») tant que la migration manque, mais il
   est plus simple à recetter une fois les lignes publiées.
5. **Recette du PDF** en Production, page par page.

## 2. Retour
`supabase/retours/20261212100000_retour_rp1a.sql` rétablit `produits_traiter` et `produits_empreinte_etat` d'avant et retire
`produits_mesurer_ventilations`. Les lignes de ventilation déjà publiées sont en ajout seul : elles restent, sans lecteur. Le retour
ne touche aucune donnée. À jouer sur décision du gérant seulement.

## 3. Lectures de contrôle (lecture seule, sous GO, par site)
3.1 **Demandes du rattrapage** (aucune ne doit rester en attente ou en échec) :
```sql
select statut, count(*) from public.resultats_taches
 where moteur = 'produits' and site_id = :site and cle_idempotence like '%|rattrapage-rp1a|%'
 group by 1;
```
3.2 **Lignes de ventilation publiées par mois** :
```sql
select c.periode, l.indicateur, count(*) as lignes from public.resultats_courant c
  join public.resultats_lignes l on l.lot_id = c.lot_id
 where c.moteur = 'produits' and c.site_id = :site
   and l.indicateur in ('ca_ht_par_taux_tva','ca_ht_total_tva','ca_ht_par_categorie','ca_ht_sans_categorie','articles_vendus')
 group by 1, 2 order by 1, 2;
```
3.3 **Une seule voix** : pour chaque mois, le total HT par taux doit être égal au CA commercial HT de la station :
```sql
select c.periode,
       max(l.valeur) filter (where l.indicateur = 'ca_ht_total_tva') as total_ht_par_taux,
       max(l.valeur) filter (where l.indicateur = 'ca_commercial_ht') as ca_commercial_ht
  from public.resultats_courant c join public.resultats_lignes l on l.lot_id = c.lot_id
 where c.moteur = 'produits' and c.site_id = :site and l.dimension = '@station'
 group by 1 order by 1;
```
3.4 **Droits** (aucune valeur lue) : la fonction de ventilation n'est exécutable ni par `anon` ni par `authenticated` :
```sql
select has_function_privilege('anon', 'public.produits_mesurer_ventilations(text,text)', 'execute') as anon,
       has_function_privilege('authenticated', 'public.produits_mesurer_ventilations(text,text)', 'execute') as authenticated;
```
Attendu : `false` et `false`. Toute autre lecture est hors procédure.
