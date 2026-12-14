-- =====================================================================================================
-- Correction de l'historique R2 de journal_decisions (montant impact_eur, formule 4a-0)
-- Guardian #409, 7715509320 ; request-20, branche claude/journal-decisions-correction-r2
--
-- NE PAS EXÉCUTER sans le GO correspondant : GO d'essai sur Test (donné, exécuté par Guardian) ;
-- GO Production à demander au gérant APRÈS l'essai. Ce fichier n'est PAS une migration : il n'est
-- pas dans supabase/migrations, rien ne part avec `supabase db push` ni avec le déploiement.
-- Prérequis : la migration 20261214180000_journal_decisions_corrections.sql appliquée sur la base.
--
-- Ce que fait le script, en UNE transaction (begin ... commit), pour la liste d'identifiants :
--   1. refuse si la liste n'a pas exactement 4 identifiants distincts, si une ligne manque, si les
--      lignes ne sont pas toutes R2-BAISSE ni toutes du même site, si une correction active existe ;
--   2. pour chaque ligne, relit dans products (site, catégorie, article) le CA de la période
--      précédente T1 (01/01 au 31/03/2026, 90 jours) et de la période actuelle T2 (01/04 au
--      30/06/2026, 91 jours), en sommant les lignes dont la période est exactement T1 ou T2 ;
--      vérifie que impact_eur actuel = CA T1 − CA T2 à 0,01 près, sinon abandon complet ;
--   3. prend l'empreinte (md5) des autres colonnes des 4 lignes (tout sauf impact_eur) et de tout
--      le reste de journal_decisions du site, plus le nombre total de lignes de la table ;
--   4. pour chaque ligne : écrit la trace dans journal_decisions_corrections, PUIS
--        update journal_decisions set impact_eur = round(CA T1 × 91 / 90 − CA T2, 2)
--         where id = <id> and impact_eur = <valeur lue>
--      et exige exactement 1 ligne modifiée ;
--   5. exige exactement 4 lignes modifiées au total, des empreintes identiques après, 4 traces
--      actives ; sinon abandon complet.
-- Formule écrite dans la trace : baisseCAMemeDuree (4a-0), nexus-conseiller.js. Le script ne remplit
-- ni periode_reference_debut/fin ni ca_reference (vides sur ces lignes, à laisser vides : ils
-- entrent dans l'empreinte, toute écriture serait un abandon).
--
-- Aucun montant ni nom d'article dans ce fichier : tout est relu dans products.
--
-- ARRÊT SUR ERREUR : un `raise exception` SQL n'arrête pas un script psql à lui seul ; sans
-- ON_ERROR_STOP, psql continuerait et le `commit` final validerait une transaction abandonnée
-- (psql l'annule alors, mais en affichant une suite trompeuse). Le script pose donc lui-même
-- \set ON_ERROR_STOP on, et l'invocation le répète (-v ON_ERROR_STOP=1).
--
-- Paramètres (variables psql, toutes facultatives) :
--   ids      tableau Postgres des identifiants, ex. -v ids='{uuid1,uuid2,uuid3,uuid4}'.
--            Par défaut : les 4 lignes de Production constatées par Guardian (7715509320).
--            L'essai sur Test passe les identifiants FICTIFS du jeu d'essai.
--   auteur   nom de l'opérateur écrit dans la trace (défaut : current_user).
--   a_blanc  true pour tout exécuter puis annuler (rollback) : contrôle sans écriture.
--
-- Invocation :
--   psql "$URL" -X -v ON_ERROR_STOP=1 -v auteur=guardian -f supabase/repairs/20261214_journal_decisions_correction_r2.sql
--   psql "$URL_TEST" -X -v ON_ERROR_STOP=1 -v auteur=guardian -v ids='{...}' -f ...   (essai, voir le mode d'emploi)
--
-- Retour arrière : supabase/repairs/20261214_journal_decisions_correction_r2_annulation.sql
-- Mode d'emploi : docs/conception/cockpit/essai-correction-historique-r2.md
-- =====================================================================================================

\set ON_ERROR_STOP on

\if :{?ids}
\else
\set ids '{52b34008-ac5e-41b9-9525-320385225970,289caed8-a87f-4a1a-89b7-0fc9eb5278a2,5bc40198-23d6-469a-8927-34d6ae68ea75,479f99e2-1709-4b54-a6b5-205e96a2fdb2}'
\endif
\if :{?auteur}
\else
\set auteur ''
\endif
\if :{?a_blanc}
\else
\set a_blanc false
\endif

begin;

-- psql ne substitue pas ses variables dans un bloc $$ ... $$ : on les passe par des réglages
-- locaux à la transaction.
select set_config('nexus.correction_r2.ids', :'ids', true),
       set_config('nexus.correction_r2.auteur', :'auteur', true);

do $$
declare
  c_t1_debut   constant date := date '2026-01-01';
  c_t1_fin     constant date := date '2026-03-31';
  c_t2_debut   constant date := date '2026-04-01';
  c_t2_fin     constant date := date '2026-06-30';
  c_nb_attendu constant int  := 4;
  c_formule    constant text := 'baisseCAMemeDuree (4a-0) : round(ca_precedent * duree_actuelle / duree_precedente - ca_actuel, 2), durées 90 et 91 jours';
  c_motif      constant text := 'Correction de l''historique R2 : montant brut (CA T1 - CA T2) remplacé par la formule 4a-0 (Guardian #409, 7715509320)';
  v_ids        uuid[] := current_setting('nexus.correction_r2.ids')::uuid[];
  v_auteur     text   := coalesce(nullif(btrim(current_setting('nexus.correction_r2.auteur')), ''), current_user);
  v_d1         int    := c_t1_fin - c_t1_debut + 1;
  v_d2         int    := c_t2_fin - c_t2_debut + 1;
  v_site       text;
  v_nb         int;
  v_nb_sites   int;
  v_total      int := 0;
  v_ca1        numeric;
  v_ca2        numeric;
  v_n1         int;
  v_n2         int;
  v_nouvelle   numeric;
  v_emp_lignes_avant text;
  v_emp_lignes_apres text;
  v_emp_reste_avant  text;
  v_emp_reste_apres  text;
  v_nb_reste_avant   int;
  v_nb_reste_apres   int;
  v_nb_table_avant   bigint;
  v_nb_table_apres   bigint;
  r record;
begin
  -- 1. Contrôles de la liste et des lignes
  if v_d1 <> 90 or v_d2 <> 91 then
    raise exception 'Refus : durées de période inattendues (% et % jours au lieu de 90 et 91)', v_d1, v_d2;
  end if;
  if coalesce(cardinality(v_ids), 0) <> c_nb_attendu
     or (select count(distinct x) from unnest(v_ids) x) <> c_nb_attendu then
    raise exception 'Refus : la liste doit compter exactement % identifiants distincts', c_nb_attendu;
  end if;

  -- Verrou des lignes visées pour toute la transaction.
  perform 1 from public.journal_decisions where id = any (v_ids) for update;

  select count(*), count(distinct site), min(site)
    into v_nb, v_nb_sites, v_site
    from public.journal_decisions where id = any (v_ids);
  if v_nb <> c_nb_attendu then
    raise exception 'Refus : % lignes trouvées dans journal_decisions sur % identifiants', v_nb, c_nb_attendu;
  end if;
  if v_nb_sites <> 1 then
    raise exception 'Refus : les lignes appartiennent à % sites, un seul est attendu', v_nb_sites;
  end if;
  if exists (select 1 from public.journal_decisions
              where id = any (v_ids) and rule_id is distinct from 'R2-BAISSE') then
    raise exception 'Refus : une ligne visée n''est pas une décision R2-BAISSE';
  end if;
  if exists (select 1 from public.journal_decisions_corrections
              where decision_id = any (v_ids) and champ = 'impact_eur' and annule_le is null) then
    raise exception 'Refus : une correction active existe déjà pour une ligne visée (annuler d''abord)';
  end if;

  -- 3. Empreintes avant
  select md5(string_agg((to_jsonb(j) - 'impact_eur')::text, '|' order by j.id))
    into v_emp_lignes_avant
    from public.journal_decisions j where j.id = any (v_ids);
  select count(*), md5(coalesce(string_agg(to_jsonb(j)::text, '|' order by j.id), ''))
    into v_nb_reste_avant, v_emp_reste_avant
    from public.journal_decisions j where j.site = v_site and j.id <> all (v_ids);
  select count(*) into v_nb_table_avant from public.journal_decisions;

  -- 2 et 4. Relecture des CA, contrôle du montant actuel, trace puis mise à jour
  for r in
    select j.id, j.impact_eur, j.categorie, j.article
      from public.journal_decisions j where j.id = any (v_ids) order by j.id
  loop
    if r.impact_eur is null or r.categorie is null or r.article is null then
      raise exception 'Refus : ligne % sans impact_eur, catégorie ou article', r.id;
    end if;

    select count(*), sum(p.ca) into v_n1, v_ca1
      from public.products p
     where p.site = v_site and p.categorie = r.categorie and p.article = r.article
       and p.periode_debut = c_t1_debut and p.periode_fin = c_t1_fin;
    select count(*), sum(p.ca) into v_n2, v_ca2
      from public.products p
     where p.site = v_site and p.categorie = r.categorie and p.article = r.article
       and p.periode_debut = c_t2_debut and p.periode_fin = c_t2_fin;
    if v_n1 = 0 or v_n2 = 0 then
      raise exception 'Refus : ligne % sans ventes dans products pour T1 (% lignes) ou T2 (% lignes)', r.id, v_n1, v_n2;
    end if;

    if abs(r.impact_eur - (v_ca1 - v_ca2)) > 0.01 then
      raise exception 'Refus : ligne %, impact_eur actuel ne vaut pas CA T1 - CA T2 à 0,01 près', r.id;
    end if;

    v_nouvelle := round(v_ca1 * v_d2 / v_d1 - v_ca2, 2);
    if v_nouvelle <= 0 then
      -- baisseCAMemeDuree rend null quand la baisse ramenée à durée égale n'est pas positive.
      raise exception 'Refus : ligne %, la formule 4a-0 ne donne pas une baisse positive', r.id;
    end if;

    insert into public.journal_decisions_corrections
      (site, decision_id, champ, valeur_avant, valeur_apres, formule,
       periode_precedente_debut, periode_precedente_fin, periode_actuelle_debut, periode_actuelle_fin,
       ca_precedent, ca_actuel, motif, auteur)
    values
      (v_site, r.id, 'impact_eur', r.impact_eur, v_nouvelle, c_formule,
       c_t1_debut, c_t1_fin, c_t2_debut, c_t2_fin,
       v_ca1, v_ca2, c_motif, v_auteur);

    update public.journal_decisions
       set impact_eur = v_nouvelle
     where id = r.id and impact_eur = r.impact_eur;
    get diagnostics v_nb = row_count;
    if v_nb <> 1 then
      raise exception 'Refus : ligne %, % ligne(s) modifiée(s) au lieu de 1', r.id, v_nb;
    end if;
    v_total := v_total + v_nb;
  end loop;

  -- 5. Contrôles après
  if v_total <> c_nb_attendu then
    raise exception 'Refus : % lignes modifiées au lieu de %', v_total, c_nb_attendu;
  end if;

  select md5(string_agg((to_jsonb(j) - 'impact_eur')::text, '|' order by j.id))
    into v_emp_lignes_apres
    from public.journal_decisions j where j.id = any (v_ids);
  select count(*), md5(coalesce(string_agg(to_jsonb(j)::text, '|' order by j.id), ''))
    into v_nb_reste_apres, v_emp_reste_apres
    from public.journal_decisions j where j.site = v_site and j.id <> all (v_ids);
  select count(*) into v_nb_table_apres from public.journal_decisions;

  if v_emp_lignes_apres is distinct from v_emp_lignes_avant then
    raise exception 'Refus : une autre colonne que impact_eur a changé sur les lignes visées';
  end if;
  if v_emp_reste_apres is distinct from v_emp_reste_avant or v_nb_reste_apres <> v_nb_reste_avant then
    raise exception 'Refus : le reste de journal_decisions du site a changé';
  end if;
  if v_nb_table_apres <> v_nb_table_avant then
    raise exception 'Refus : le nombre de lignes de journal_decisions a changé';
  end if;

  select count(*) into v_nb
    from public.journal_decisions_corrections c
    join public.journal_decisions j on j.id = c.decision_id
   where c.decision_id = any (v_ids) and c.champ = 'impact_eur' and c.annule_le is null
     and j.impact_eur = c.valeur_apres;
  if v_nb <> c_nb_attendu then
    raise exception 'Refus : % traces actives cohérentes au lieu de %', v_nb, c_nb_attendu;
  end if;

  raise notice 'Correction R2 : site %, % lignes modifiées, % traces, empreinte des lignes % (inchangée), empreinte du reste du site % sur % lignes (inchangée)',
    v_site, v_total, v_nb, v_emp_lignes_apres, v_emp_reste_apres, v_nb_reste_apres;
end
$$;

\if :a_blanc
\echo 'Essai à blanc : rollback, rien n''est écrit.'
rollback;
\else
commit;
\endif
