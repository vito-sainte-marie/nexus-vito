#!/bin/bash
# S2 Produits : épreuve de course et d'exécution planifiée, TEST uniquement.
# Station fictive « s2-course ». Deux vraies sessions psql simultanées importent le même lot : une seule tâche,
# une seule génération. Puis pg_cron est ACTIVÉ le temps de l'épreuve pour que le job exécute produits_traiter,
# et RETIRÉ aussitôt (le script vérifie que cron.job ne contient plus le job). Le journal des demandes est purgé
# avec ses triggers suspendus, le temps du nettoyage, sur Test seulement.
set -u
export PGPASSWORD="$(security find-generic-password -a nexus -s nexus-test-db -w)"
URL="postgresql://postgres@db.udljdqxerrbbbajxubfn.supabase.co:5432/postgres?sslmode=require&connect_timeout=12"
P=/opt/homebrew/opt/libpq/bin/psql
Q() { "$P" "$URL" -At -c "$1" 2>&1 | sed -E 's#postgres[^:]*:[^@]*@#postgres:***@#g'; }
S=s2-course
JOB=s2_course_essai
NET="select cron.unschedule(jobid) from cron.job where jobname='$JOB'; alter table public.resultats_demandes disable trigger user; delete from public.resultats_demandes where site_id='$S'; alter table public.resultats_demandes enable trigger user; alter table public.resultats_lignes disable trigger user; alter table public.resultats_lots disable trigger user; delete from public.resultats_courant where site_id='$S'; delete from public.resultats_lignes where site_id='$S'; delete from public.resultats_lots where site_id='$S'; alter table public.resultats_lots enable trigger user; alter table public.resultats_lignes enable trigger user; delete from public.resultats_taches where site_id='$S'; delete from public.resultats_generations where site_id='$S'; delete from public.products where site='$S'; delete from public.produits_perimetre where site_id='$S'; delete from public.sites where site_id='$S';"
Q "$NET" >/dev/null
Q "insert into public.sites (site_id, nom_entreprise, timezone) values ('$S','S2 course','America/Martinique')" >/dev/null
Q "insert into public.produits_perimetre (site_id, article) values ('$S','CAFE 250G')" >/dev/null
# 1) deux imports simultanés du même lot (une instruction chacun, mêmes lignes) : une tâche, une génération
IMP="insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, prix_achat, prix_vente, tva, ca, marge) values ('$S','2026-10-01','2026-10-31','EPICERIE','CAFE 250G',10,2.00,3.00,2.1,30.00,10.00)"
( Q "$IMP" > /tmp/s2c1.out ) & ( Q "$IMP" > /tmp/s2c2.out ) & wait
N=$(Q "select count(*) from public.resultats_taches where site_id='$S'")
G=$(Q "select coalesce(max(derniere),0) from public.resultats_generations where site_id='$S'")
# Deux imports simultanés d'un lot identique peuvent aussi donner deux empreintes si les lignes diffèrent ; ici
# elles sont identiques, donc une seule clé.
if [ "$N" = 1 ] && [ "$G" = 1 ]; then echo "OK course 1 : deux imports simultanés du même lot, une tâche, génération 1"; else echo "KO course 1 : tâches=$N génération=$G ($(cat /tmp/s2c1.out /tmp/s2c2.out | tr '\n' ' '))"; fi
# 2) pg_cron activé pour l'épreuve : le job exécute produits_traiter ; on attend la publication, puis on retire le job
Q "select cron.schedule('$JOB','2 seconds','select public.produits_traiter(10)')" >/dev/null
OKPUB=0
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
  sleep 5
  PUB=$(Q "select count(*) from public.resultats_lots where site_id='$S' and moteur='produits'")
  if [ "$PUB" = 1 ]; then OKPUB=1; break; fi
done
Q "select cron.unschedule(jobid) from cron.job where jobname='$JOB'" >/dev/null
RESTE=$(Q "select count(*) from cron.job where jobname='$JOB'")
if [ "$OKPUB" = 1 ]; then echo "OK course 2 : le job planifié a publié un lot (cron activé le temps de l'épreuve)"; else echo "KO course 2 : aucun lot publié (état tâche : $(Q "select statut from public.resultats_taches where site_id='$S'"))"; fi
if [ "$RESTE" = 0 ]; then echo "OK course 3 : le job pg_cron est retiré de cron.job"; else echo "KO course 3 : job encore présent ($RESTE)"; fi
# 3) un seul lot après plusieurs passages du job : idempotence de l'exécution
sleep 6
L=$(Q "select count(*) from public.resultats_lots where site_id='$S' and moteur='produits'")
if [ "$L" = 1 ]; then echo "OK course 4 : plusieurs passages du job, un seul lot publié"; else echo "KO course 4 : lots=$L"; fi
LIG=$(Q "select count(*) from public.resultats_lignes where site_id='$S'")
echo "lignes publiées pour la référence (site $S, 2026-10) : $LIG"
Q "$NET" >/dev/null
echo "résidu s2-course : $(Q "select (select count(*) from public.resultats_taches where site_id='$S')+(select count(*) from public.resultats_generations where site_id='$S')+(select count(*) from public.resultats_demandes where site_id='$S')+(select count(*) from public.resultats_lots where site_id='$S')+(select count(*) from public.resultats_lignes where site_id='$S')+(select count(*) from public.products where site='$S')+(select count(*) from public.produits_perimetre where site_id='$S')+(select count(*) from public.sites where site_id='$S')+(select count(*) from cron.job where jobname='$JOB')")"
