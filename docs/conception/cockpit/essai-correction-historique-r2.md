# Essai de la correction de l'historique R2 sur NEXUS Test

Mode d'emploi de l'essai demandé par Guardian (#409, commentaire 7715509320), lot `claude/journal-decisions-correction-r2` (request-20).

Ce document ne contient que des valeurs fictives. Les montants réels et les noms d'articles ne figurent ni ici, ni dans le dépôt.

## 1. Les quatre fichiers

| Fichier | Rôle | Joué par la CI de migration ? |
|---|---|---|
| `supabase/migrations/20261214180000_journal_decisions_corrections.sql` | Crée la table de traces `journal_decisions_corrections` (RLS, lecture manager et gérant du site, aucune écriture applicative) | Oui, c'est une migration |
| `supabase/recette-jeux/20261214_jeu_essai_correction_r2.sql` | Jeu d'essai fictif sur le site `nexus-station-test` : 5 décisions R2 et leurs ventes T1/T2 | Non |
| `supabase/repairs/20261214_journal_decisions_correction_r2.sql` | Correction : relit les CA, vérifie le montant actuel, écrit la trace puis met à jour `impact_eur` | Non |
| `supabase/repairs/20261214_journal_decisions_correction_r2_annulation.sql` | Script inverse : remet `valeur_avant` et marque la trace annulée | Non |

Les scripts de données ne sont pas dans `supabase/migrations/` : aucun outil ne les joue avec les migrations. Ils se lancent à la main, avec `psql`.

### Paramètres

| Variable psql | Correction | Annulation | Jeu d'essai |
|---|---|---|---|
| `ids` | Tableau de 4 uuid. Par défaut, les 4 décisions réelles visées par Guardian | **Obligatoire**, pas de défaut | Sans objet |
| `auteur` | Nom de l'opérateur, `current_user` par défaut | Idem | Sans objet |
| `motif` | Fixe (formule 4a-0) | Texte libre, un motif par défaut | Sans objet |
| `a_blanc` | `true` : tout est fait puis `rollback` | Idem | Sans objet |

Le site n'est pas un paramètre : il est lu sur les lignes visées, qui doivent toutes appartenir au même site.

### `ON_ERROR_STOP`

Chaque script commence par `\set ON_ERROR_STOP on`. Sans cette ligne, `psql` continue après une erreur. Il pourrait alors exécuter le `commit` final sur une transaction en échec. Postgres la refuserait, mais le code de sortie serait 0 et l'essai paraîtrait réussi. Avec `ON_ERROR_STOP`, le premier `raise exception` arrête `psql` avec le code 3, et rien n'est écrit.

## 2. Valeurs fictives du jeu d'essai

Périodes : T1 = 01/01/2026 – 31/03/2026 (90 jours), T2 = 01/04/2026 – 30/06/2026 (91 jours). Formule `baisseCAMemeDuree` (4a-0) : `round(CA T1 × 91 / 90 − CA T2, 2)`.

| Décision fictive | CA T1 | CA T2 | `impact_eur` actuel | Attendu après correction |
|---|---|---|---|---|
| `00000000-e55a-4000-8000-0000000000a1` (ESSAI R2 A) | 1000 | 900 | 100 | 111.11 |
| `00000000-e55a-4000-8000-0000000000a2` (ESSAI R2 B) | 2000 | 1500 | 500 | 522.22 |
| `00000000-e55a-4000-8000-0000000000a3` (ESSAI R2 C) | 1800 + 1200, deux lignes | 2700 | 300 | 333.33 |
| `00000000-e55a-4000-8000-0000000000a4` (ESSAI R2 D) | 900 | 400 | 500 | 510.00 |
| `00000000-e55a-4000-8000-0000000000a5` (ESSAI R2 E, piège) | 1000 | 800 | 250, alors que l'écart vaut 200 | refus |

La ligne C vérifie que les CA sont **sommés** sur toutes les lignes `products` de la période, comme le fait le moteur. La ligne E vérifie le refus quand `impact_eur` ne vaut plus CA T1 − CA T2.

Pour alléger les commandes :

```sh
IDS_OK='{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a4}'
IDS_PIEGE='{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a5}'
```

`$TEST_DB_URL` désigne la chaîne de connexion de NEXUS Test, jamais celle de Production.

## 3. Ordre de l'essai

1. **Migration sur Test** : appliquer `20261214180000_journal_decisions_corrections.sql` par le chemin habituel des migrations de Test.
2. **Preuve des droits** : section 5. À faire avant toute donnée.
3. **Jeu d'essai** :
   `psql "$TEST_DB_URL" -f supabase/recette-jeux/20261214_jeu_essai_correction_r2.sql`
   Le script vérifie lui-même qu'il obtient 4 décisions conformes et 1 piège. Il est rejouable : il remet les 5 décisions à leurs valeurs initiales, et n'ajoute pas deux fois les ventes.
4. **Photo avant** : requête C1 (section 4), à noter.
5. **Essai du refus (piège)** :
   `psql "$TEST_DB_URL" -v ids="$IDS_PIEGE" -f supabase/repairs/20261214_journal_decisions_correction_r2.sql`
   Attendu : code de sortie 3. Le message nomme la ligne `…a5` (« impact_eur actuel ne vaut pas CA T1 - CA T2 »). C1 et C3 sont inchangées : A, B et C n'ont pas été corrigées, bien que traitées avant E dans la boucle.
6. **Essai à blanc** (facultatif) :
   `psql "$TEST_DB_URL" -v ids="$IDS_OK" -v a_blanc=true -f supabase/repairs/20261214_journal_decisions_correction_r2.sql`
   Attendu : la notice « 4 lignes modifiées, 4 traces », puis `rollback`. C1 et C3 sont inchangées.
7. **Correction** :
   `psql "$TEST_DB_URL" -v ids="$IDS_OK" -v auteur=guardian-essai -f supabase/repairs/20261214_journal_decisions_correction_r2.sql`
   Attendus :
   - code 0, notice « 4 lignes modifiées, 4 traces » ;
   - C2 donne 111.11, 522.22, 333.33 et 510.00 ;
   - C3 montre 4 traces actives ;
   - C4 donne les mêmes empreintes qu'avant ;
   - `periode_reference_*` et `ca_reference` restent nulles.
8. **Second passage refusé** : relancer la commande 7. Attendu : code 3, « une correction active existe déjà ». Rien ne change.
9. **Annulation** :
   `psql "$TEST_DB_URL" -v ids="$IDS_OK" -v auteur=guardian-essai -f supabase/repairs/20261214_journal_decisions_correction_r2_annulation.sql`
   Attendus :
   - code 0 ;
   - C1 identique à la photo avant (retour arrière exact, empreinte de la ligne entière) ;
   - C3 montre 4 traces, toutes annulées (`annule_le`, `annule_motif`, `annule_par` remplis).
10. **Annulation rejouée** : relancer la commande 9. Attendu : code 3, « 0 traces actives trouvées au lieu de 4 ». Rien ne change.
11. **Rejeu** (facultatif) : la commande 7 repasse, puisque l'index unique ne porte que sur les traces actives. Annuler ensuite avec la commande 9.

Le script inverse n'accepte que des décisions dont la valeur actuelle est encore la `valeur_apres` de leur trace active. Si une décision a été modifiée entre-temps, il refuse, sans rien écraser.

## 4. Requêtes de contrôle

Lecture seule, à jouer sur Test. Remplacer la liste par les identifiants réels pour le passage en Production, après GO.

**C1 – Photo complète des lignes visées.** Cette empreinte inclut `impact_eur` : elle doit être identique avant la correction et après l'annulation.

```sql
select md5(string_agg(to_jsonb(j)::text, '|' order by j.id)) as empreinte_complete,
       count(*) as nb
  from public.journal_decisions j
 where j.id = any ('{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a4}'::uuid[]);
```

**C2 – Valeurs ligne par ligne.**

```sql
select id, impact_eur, ca_reference, periode_reference_debut, periode_reference_fin
  from public.journal_decisions
 where id = any ('{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a4}'::uuid[])
 order by id;
```

**C3 – Traces.**

```sql
select decision_id, valeur_avant, valeur_apres, ca_precedent, ca_actuel,
       periode_precedente_debut, periode_precedente_fin, periode_actuelle_debut, periode_actuelle_fin,
       auteur, cree_le, annule_le, annule_par
  from public.journal_decisions_corrections
 where decision_id::text like '00000000-e55a-4000-8000-%'
 order by decision_id, cree_le;
```

**C4 – Empreintes calculées par les scripts.** Ce sont les mêmes expressions que dans les scripts. À relever avant et après chaque passage : elles ne doivent pas bouger.

```sql
-- lignes visées, hors impact_eur
select md5(string_agg((to_jsonb(j) - 'impact_eur')::text, '|' order by j.id))
  from public.journal_decisions j
 where j.id = any ('{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a4}'::uuid[]);

-- reste du site
select count(*), md5(coalesce(string_agg(to_jsonb(j)::text, '|' order by j.id), ''))
  from public.journal_decisions j
 where j.site = 'nexus-station-test'
   and j.id <> all ('{00000000-e55a-4000-8000-0000000000a1,00000000-e55a-4000-8000-0000000000a2,00000000-e55a-4000-8000-0000000000a3,00000000-e55a-4000-8000-0000000000a4}'::uuid[]);
```

Lors de l'essai du piège, le reste du site inclut la ligne E. Celle-ci ne doit pas bouger non plus.

## 5. Preuve que l'application ne peut pas écrire la table de traces

**D1 – Privilèges.** Attendu : seul `authenticated / SELECT` vaut `true`.

```sql
select r.rolname, p.priv,
       has_table_privilege(r.rolname, 'public.journal_decisions_corrections', p.priv) as accorde
  from (values ('anon'), ('authenticated')) r(rolname)
 cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(priv)
 order by 1, 2;
```

**D2 – Politiques.** Attendu : une seule ligne, `lecture_manager_gerant_meme_site`, `cmd = SELECT`, `roles = {authenticated}`, et `rowsecurity = true`.

```sql
select policyname, cmd, roles, qual, with_check
  from pg_policies
 where schemaname = 'public' and tablename = 'journal_decisions_corrections';
select relrowsecurity as rowsecurity from pg_class where oid = 'public.journal_decisions_corrections'::regclass;
```

**D3 – Épreuve en rôle `authenticated`.** Elle se fait comme un manager du site de Test, puis comme un rôle non manager. Le bloc finit par une exception : tout est annulé, et le message `RESULTAT (annule)` porte le verdict. Il suppose une trace sur le site de Test, donc il se joue juste après l'étape 7. Il faut remplacer `<uuid manager>` et `<uuid pompiste>` par deux comptes du site `nexus-station-test`.

```sql
do $$
declare
  v_manager  uuid := '<uuid manager>';
  v_pompiste uuid := '<uuid pompiste>';
  v_trace    uuid;
  n int;
  r text := '';
begin
  select id into v_trace from public.journal_decisions_corrections
   where site = 'nexus-station-test' limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', v_manager, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.journal_decisions_corrections;
  r := r || 'manager lit ' || n || ' ; ';
  begin
    insert into public.journal_decisions_corrections
      (site, decision_id, champ, valeur_avant, valeur_apres, formule,
       periode_precedente_debut, periode_precedente_fin, periode_actuelle_debut, periode_actuelle_fin,
       ca_precedent, ca_actuel, motif, auteur)
    values ('nexus-station-test', '00000000-e55a-4000-8000-0000000000a5', 'impact_eur', 0, 0, 'x',
            date '2026-01-01', date '2026-03-31', date '2026-04-01', date '2026-06-30', 0, 0, 'x', 'x');
    r := r || 'INSERT ACCEPTE (ECHEC) ; ';
  exception when insufficient_privilege then r := r || 'insert refuse ; ';
  end;
  begin
    update public.journal_decisions_corrections set motif = 'x' where id = v_trace;
    r := r || 'UPDATE ACCEPTE (ECHEC) ; ';
  exception when insufficient_privilege then r := r || 'update refuse ; ';
  end;
  begin
    delete from public.journal_decisions_corrections where id = v_trace;
    r := r || 'DELETE ACCEPTE (ECHEC) ; ';
  exception when insufficient_privilege then r := r || 'delete refuse ; ';
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_pompiste, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.journal_decisions_corrections;
  r := r || 'non-manager lit ' || n;
  reset role;

  raise exception 'RESULTAT (annule) : %', r;
end $$;
```

Attendu :

```
manager lit 4 ; insert refuse ; update refuse ; delete refuse ; non-manager lit 0
```

`manager lit 4` vaut si seules les 4 traces fictives existent sur le site de Test.

Les trois refus viennent du privilège (`revoke` puis `grant select` seul) : l'erreur est levée avant même la RLS. Retirer le `revoke` ne suffirait pas à ouvrir l'écriture : faute de politique `INSERT`, `UPDATE` ou `DELETE`, la RLS refuserait encore. La table a donc deux verrous.

`anon` n'a aucun privilège (D1). Il ne peut ni lire ni écrire.

## 6. Passage en Production (sans GO à ce jour)

Pour mémoire seulement. Rien ne se joue en Production sans GO explicite.

1. La migration `20261214180000` est appliquée par le chemin des migrations de Production, après qualification.
2. Photo C1 et C4 sur les 4 identifiants réels, filtrée par site.
3. `psql "$PROD_DB_URL" -v a_blanc=true -f supabase/repairs/20261214_journal_decisions_correction_r2.sql` : la liste par défaut est celle des 4 décisions réelles. Il faut lire la notice.
4. Le même appel sans `a_blanc`, puis C2 et C3.
5. En cas de retour arrière : le script d'annulation, avec `-v ids=` donnant explicitement les 4 identifiants réels.
