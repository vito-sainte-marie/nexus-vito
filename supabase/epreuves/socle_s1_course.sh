#!/bin/bash
# S1 épreuve de course : deux vraies sessions psql simultanées, TEST uniquement.
# Ne touche que les tables mutables (resultats_taches, resultats_generations) pour la station fictive « s1-course »,
# vidées avant et après. Rien dans les journaux immuables, donc aucun résidu.
set -u
export PGPASSWORD="$(security find-generic-password -a nexus -s nexus-test-db -w)"
URL="postgresql://postgres@db.udljdqxerrbbbajxubfn.supabase.co:5432/postgres?sslmode=require&connect_timeout=12"
P=/opt/homebrew/opt/libpq/bin/psql
Q() { "$P" "$URL" -At -c "$1" 2>&1 | sed -E 's#postgres[^:]*:[^@]*@#postgres:***@#g'; }
NET="delete from public.resultats_taches where site_id='s1-course'; delete from public.resultats_generations where site_id='s1-course'; delete from public.sites where site_id='s1-course';"
Q "$NET" >/dev/null
Q "insert into public.sites (site_id, nom_entreprise, timezone) values ('s1-course','S1 course','Europe/Paris')" >/dev/null
# 1) deux demandes simultanées, même clé : une seule tâche, même id
D="select public.resultats_demander('s1-course','essai_course','1.0','2026-01','cause','e1','cle-course')"
( Q "$D" > /tmp/c1.out ) & ( Q "$D" > /tmp/c2.out ) & wait
N=$(Q "select count(*) from public.resultats_taches where site_id='s1-course'")
G=$(Q "select derniere from public.resultats_generations where site_id='s1-course'")
if [ "$(cat /tmp/c1.out)" = "$(cat /tmp/c2.out)" ] && [ "$N" = 1 ] && [ "$G" = 1 ]; then echo "OK course 1 : même clé, une tâche, génération 1"; else echo "KO course 1 : $(cat /tmp/c1.out) / $(cat /tmp/c2.out) n=$N g=$G"; fi
# 2) deux réservations simultanées sur une seule tâche : une seule gagne
R="select coalesce(public.resultats_reserver('essai_course')::text,'rien')"
( Q "$R" > /tmp/r1.out ) & ( Q "$R" > /tmp/r2.out ) & wait
GAG=$(grep -c tache_id /tmp/r1.out /tmp/r2.out | awk -F: '{s+=$2} END{print s}')
if [ "$GAG" = 1 ]; then echo "OK course 2 : une seule réservation gagne, l'autre reçoit rien"; else echo "KO course 2 : gagnants=$GAG"; fi
Q "$NET" >/dev/null
echo "résidu taches/generations s1-course : $(Q "select (select count(*) from public.resultats_taches where site_id='s1-course')+(select count(*) from public.resultats_generations where site_id='s1-course')+(select count(*) from public.sites where site_id='s1-course')")"
