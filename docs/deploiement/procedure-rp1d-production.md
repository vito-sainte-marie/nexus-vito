# Procédure Production : RP-1d, bons clients en compte (piste) dans le moteur `produits` (#409)

Rien de ce document n'a été exécuté en Production. Chaque étape suppose un GO du gérant, relayé par Guardian, **après** RP-1a
(migration `20261212100000`, déjà appliquée, version 20261212193416). Les lectures de la partie 3 ne se jouent qu'après ce GO et
toujours **filtrées par site** (`:site`), jamais de comptage global.

## 1. Ordre proposé
1. **Avant** : vérifier que `20261212100000` est inscrite, que `20261212200000` ne l'est pas, et que le job tourne :
   ```sql
   select jobname, schedule, active from cron.job where jobname = 'produits-traiter';
   ```
2. **GO migration** : appliquer `supabase/migrations/20261212200000_rp1d_bons_clients_compte_piste.sql` sur le projet Production
   (`uzhjpqpctpvxytxpxoqz`), en une transaction. Elle crée `produits_controles_bons` (RLS forcée, aucun droit client),
   `produits_mesurer_bons`, `produits_controler_bons`, et redéfinit `produits_traiter`, `produits_empreinte_etat` et
   `produits_demander_si_change`. Elle ne planifie aucun job et ne crée aucune demande elle-même.
3. **Attendre le premier passage du job** (une minute). Il contrôle chaque site une fois (six derniers mois civils) et ne demande
   que les mois dont l'empreinte a changé, c'est-à-dire ceux qui ont des quarts à zone piste validée. Les autres mois gardent
   l'empreinte de RP-1a : aucune redemande. Puis lectures 3.1 à 3.4.
4. **GO fusion** du code de lecture de la ligne du rapport (PR à part), ensuite seulement.
5. **Mesure du coût** (3.5), par site, après application.

## 2. Retour
`supabase/retours/20261212200000_retour_rp1d.sql` rétablit `produits_traiter` et `produits_empreinte_etat` de RP-1a,
`produits_demander_si_change` de S2-Boutique, et retire les deux fonctions et la table. Les lignes de bons déjà publiées sont en
ajout seul : elles restent, sans lecteur. Le retour ne touche aucune donnée de caisse ni de vente. Sur décision du gérant seulement.

## 3. Lectures de contrôle (lecture seule, sous GO, par site)
3.1 **Lignes de bons publiées par mois** :
```sql
select c.periode, l.indicateur, l.etat, l.valeur from public.resultats_courant c
  join public.resultats_lignes l on l.lot_id = c.lot_id
 where c.moteur = 'produits' and c.site_id = :site and l.dimension = '@station'
   and l.indicateur in ('bons_clients_compte_piste','quarts_valides_piste','quarts_piste')
 order by 1, 2;
```
3.2 **Contrôle horaire** (une ligne par site, un compteur) :
```sql
select site_id, controle_le, controles_n from public.produits_controles_bons where site_id = :site;
```
Relue dix minutes plus tard : `controles_n` n'a pas bougé (au plus un contrôle par heure).
3.3 **Aucun trigger du moteur sur `audits_caisse`** (catalogue, aucune donnée) :
```sql
select t.tgname, p.proname from pg_trigger t join pg_proc p on p.oid = t.tgfoid
 where t.tgrelid = 'public.audits_caisse'::regclass and not t.tgisinternal;
```
Attendu : les quatre triggers d'avant, aucun `produits_` ni `resultats_`.
3.4 **Droits** (aucune valeur lue) :
```sql
select has_function_privilege('anon','public.produits_mesurer_bons(text,text)','execute') as anon_fn,
       has_function_privilege('authenticated','public.produits_controler_bons(text)','execute') as auth_fn,
       has_table_privilege('anon','public.produits_controles_bons','select') as anon_table,
       has_table_privilege('authenticated','public.produits_controles_bons','select') as auth_table;
```
Attendu : quatre `false`.
3.5 **Coût de l'empreinte** d'un mois, pour le site visé seulement :
```sql
explain (analyze, buffers) select md5(string_agg(concat_ws('|', a.date, a.quart, a.clients_compte_piste, a.valide_le_piste), E'\n'))
  from public.audits_caisse a
 where a.site = :site and a.date >= date_trunc('month', now())::date - interval '5 months'
   and a.valide_le_piste is not null and a.revalidation_requise_piste_le is null;
```
Un index `(site, date)` n'est ajouté que si cette mesure l'exige. Toute autre lecture est hors procédure.

## 4. Épreuve et mutants (Test seulement)
`supabase/epreuves/rp1d_bons_clients_compte.sql` : 18 contrôles, valeurs écrites à la main, tout annulé en fin de transaction.
Jouée sur Test avec la migration dans la même transaction, puis avec sept mutants de la migration, chacun doit rougir :
| Mutant | Contrôles rougis |
|---|---|
| lire les bons de la boutique | 1, 2, 4, 5, 7, 9 |
| compter les quarts non validés | 2, 4 |
| supprimer la limite d'une heure | 8, 9 |
| ignorer la revalidation en attente | 4 |
| empreinte sans le segment des bons | 9 |
| demande refusée pour un mois sans vente | 7, 8, 9 |
| trigger sur `audits_caisse` | 10 |

Non éprouvé ici : le refus de lecture à un employé. La lecture passe par `resultats_lire_courant`, inchangée (managers et gérant,
décision du 01/12) ; les nouvelles lignes n'ont aucune autre voie de lecture.

## 5. RP-1d-bis : jours couverts (migration 20261213100000)
Défaut constaté en Production (#409, Guardian 7662649024, contrôle 3.1) : RP-1d jugeait « mesure » un mois dont tous les quarts existants sont validés, même si la caisse ne couvre pas tout le mois (juillet : 14 jours). Règle corrigée : « mesure » seulement si le mois est terminé (fuseau du site), si `jours_piste` = jours du mois et si tous les quarts sont validés ; sinon « partiel » (au moins un quart validé) ou « non_mesure ».
- **Application** : une seule migration, deux fonctions remplacées (`produits_mesurer_bons`, `produits_empreinte_etat`), aucun objet créé. Les mois portant des bons sont redemandés au prochain contrôle horaire du site (`produits_controler_bons`, au plus un par heure et par site), pas au passage suivant du job : c'est là que la nouvelle empreinte est vue. Les lignes `jours_piste` et `jours_du_mois_piste` s'ajoutent ; `jours_du_mois_piste` et non `jours_du_mois` pour ne pas entrer en collision avec la ligne de couverture des ventes, déjà publiée sous `@station`.
- **Épreuve** : `supabase/epreuves/rp1d_bis_bons_jours.sql`, 10 contrôles (31 jours = mesure ; 14 jours = partiel ; 30 jours = partiel ; un quart non validé = partiel ; mois en cours = partiel ; aucun quart validé = non mesuré ; empreinte ; cinq lignes ; droits fermés).
- **Mutants** (Test, chacun doit rougir) : sans le contrôle des jours (contrôles 2 et 3) ; sans le contrôle de fin de mois (5) ; sans le contrôle des quarts validés (4 et 7) ; empreinte sans le segment RP-1d-bis (7).
- **Contrôle Production après application** (lecture seule, filtré sur le site) : `resultats_lire_courant('produits', '2026-07')` doit donner les bons en « partiel » avec `jours_piste` = 14 ; un mois terminé et entièrement couvert reste « mesure ». Empreintes md5 des deux fonctions comparées au fichier.
- **Retour** : `supabase/retours/20261213100000_retour_rp1d_bis.sql`.
