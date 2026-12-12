# RP-1d : bons clients en compte (piste), fiche avant code

Statut : fiche, aucun code. Demandée par Guardian (7657995727, 7658106482) après RP-1a (#527). Rien n'est lu en Production, rien n'est appliqué.

## 1. Ce qui est mesuré, et ce qui ne l'est pas
- **Source** : `audits_caisse.clients_compte_piste`, saisi dans Verify à partir des bons clients signés (« justificatifs physiques »). Verify n'en saisit que pour la **piste** ; `clients_compte_boutique` est écrit à 0. Le libellé reste « Bons clients en compte (piste) » ; aucun chiffre de boutique.
- **Total par mois civil** : somme de `clients_compte_piste` sur les quarts du mois.
- **Quarts retenus** : ceux dont la **zone piste est validée** (`valide_le_piste` non nul) et sans revalidation en attente (`revalidation_requise_piste_le` nul). La validation est par zone (piste, boutique) dans cette table ; la colonne `statut` n'est pas la validation (sur Test : `conforme` ou nul, jamais lié à `valide_le_piste`). Un mois où des quarts existent mais ne sont pas tous validés est « partiel » avec « n quarts validés sur N ».
- **Sans quart validé** : « non mesuré », jamais zéro. Un zéro saisi sur un quart validé reste zéro.

## 2. Où ça se publie
Dans le moteur `produits`, dimension `@station`, indicateur `bons_clients_compte_piste` (€) plus `quarts_valides_piste` et `quarts_piste` pour dire la couverture. Raisons :
- même lecture réservée aux managers et au gérant (décision du 01/12), aucune politique nouvelle ;
- même job `produits-traiter` (chaque minute en Production), aucun job neuf ;
- même socle : une ligne publiée, versionnée, datée.
`produits_mesurer_station` n'est pas touchée : une nouvelle fonction `produits_mesurer_bons(site, période)` est ajoutée à l'union de `produits_traiter`, comme `produits_mesurer_ventilations` en RP-1a.

## 3. Le point dur : demander le mois sans import de ventes
Aujourd'hui une tâche `produits` naît de l'import des ventes (trigger sur `products`). Un mois qui n'a que des bons, ou dont les bons changent après l'import, n'a aucune demande. Décision de Guardian (7658106482) : **pas de trigger sur `audits_caisse`** ; les mois sont redemandés par le passage du job, **au plus un contrôle d'empreinte par site et par heure**.

Conception :
1. Une fonction `produits_controler_bons(p_site)` (service_role seulement), appelée au début de `produits_traiter`.
2. Pour chacun des 6 derniers mois civils du site, elle calcule l'empreinte des quarts validés (date, quart, bons, validation) et la compare à celle du dernier lot publié pour ce mois (`empreinte_entrees` de la tâche publiée). Différente : `resultats_demander` avec une clé d'idempotence qui nomme l'empreinte (deux passages donnent une seule tâche).
3. **Limite d'une fois par heure et par site** : il faut garder l'heure du dernier contrôle. C'est le seul état nouveau : **une table minuscule** `produits_controles_bons (site_id text primary key references sites, controle_le timestamptz not null)`, RLS forcée, aucun droit client, écriture par la fonction. Alternative sans table : lire `resultats_taches.maj_le` du dernier passage, mais un contrôle sans changement ne laisse aucune trace ; elle ne tient donc pas la limite. À valider par Guardian.
4. L'empreinte des ventes (`produits_empreinte_etat`) reste celle de RP-1a ; l'empreinte d'un mois devient la concaténation ventes + bons. Un mois sans ventes publie quand même ses bons ; son résultat porte alors `ca_commercial_ht` « non mesuré ».
5. Au premier passage après l'application : un rattrapage naturel (aucun lot ne porte l'empreinte des bons), donc une demande par mois et par site ayant des bons validés, traitées par le job existant.

## 4. Coût, mesuré sur Test (163 quarts, un site)
Empreinte des 6 derniers mois, une requête agrégée : **7,8 ms** d'exécution, 16 pages en cache, balayage séquentiel de 163 lignes (`EXPLAIN ANALYZE`). Rien ne permet d'extrapoler à Production sans la lire : la mesure se refera sur Production **avec GO, filtrée par site**, après application. Avec la limite d'une fois par heure, le coût en régime est une requête de cet ordre par site et par heure, contre une par minute sans la limite (60 fois plus). Un index `(site, date)` n'est ajouté que si la mesure Production l'exige ; il n'est pas prévu.

## 5. Épreuves (écrites avant le code, valeurs à la main)
1. Trois quarts validés d'un mois (120, 80, 0 €) : 200 €, « mesure », trois quarts sur trois.
2. Un quart non validé dans le mois : exclu du total ; « partiel », « 3 quarts validés sur 4 ».
3. Aucun quart validé : « non mesuré », sans valeur ; jamais zéro.
4. Quart avec revalidation en attente : exclu.
5. `clients_compte_boutique` non nul : ignoré (la portée est la piste).
6. Un employé (non manager) lit 0 ligne et reçoit le refus déjà en place ; un manager lit.
7. Un mois sans import de ventes : les bons sont publiés, `ca_commercial_ht` « non mesuré ».
8. Idempotence : deux passages rapprochés ne créent qu'une tâche ; le second passage, dans l'heure, ne lit pas `audits_caisse` (compteur de contrôles de la table).
9. Un changement de bon sur un quart validé après publication : une nouvelle demande au passage suivant, hors limite d'une heure si le contrôle précédent date de plus d'une heure.
10. Statique : aucun trigger sur `audits_caisse` (la liste des triggers de la table est identique avant et après).
Chaque épreuve doit pouvoir rougir par un mutant (zone boutique lue, quart non validé compté, limite supprimée).

## 6. Hors lot
Lecture de Production sans GO ; planification d'un job (le job existant suffit) ; bons de la boutique ; rattachement des bons aux clients ; tout écran autre que la ligne du rapport de direction.

## 7. Questions
- La table `produits_controles_bons` est-elle acceptée ? (sans elle, la limite d'une fois par heure ne tient pas.)
- La validation retenue est bien `valide_le_piste` non nul et sans revalidation en attente ? Sur Test aucun quart n'est validé : je ne peux pas l'éprouver sur des données réelles, seulement sur un jeu fictif.
