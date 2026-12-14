-- =====================================================================================================
-- Annulation de la correction de l'historique R2 (script inverse de
-- 20261214_journal_decisions_correction_r2.sql). Guardian #409, 7715509320 ; request-20.
--
-- NE PAS EXÉCUTER sans le GO correspondant. Ce fichier n'est PAS une migration.
--
-- Ce que fait le script, en UNE transaction, pour la liste d'identifiants (obligatoire) :
--   1. refuse si la liste n'a pas exactement 4 identifiants distincts, s'il n'y a pas exactement
--      4 traces actives (annule_le vide) pour ces lignes, toutes du même site que les lignes ;
--   2. prend l'empreinte (md5) des autres colonnes des 4 lignes (tout sauf impact_eur), du reste de
--      journal_decisions du site et le nombre total de lignes de la table ;
--   3. pour chaque trace :
--        update journal_decisions set impact_eur = <valeur_avant de la trace>
--         where id = <decision_id> and impact_eur = <valeur_apres de la trace>
--      exige exactement 1 ligne modifiée, puis MARQUE la trace annulée (annule_le, annule_motif,
--      annule_par) et exige exactement 1 trace marquée ;
--   4. exige 4 lignes rétablies, des empreintes identiques, chaque impact_eur égal à valeur_avant,
--      aucune trace active restante ; sinon abandon complet.
--
-- Pourquoi marquer et non supprimer la trace : la table est une preuve append-only. Supprimer
-- effacerait la preuve qu'une correction a eu lieu, puis qu'elle a été annulée ; marquer garde les
-- deux, et l'index unique partiel (une seule trace active par décision) permet de rejouer la
-- correction ensuite. La trace marquée garde valeur_avant, valeur_apres et les CA relus.
--
-- ARRÊT SUR ERREUR : comme le script de correction, \set ON_ERROR_STOP on est posé ici et
-- l'invocation répète -v ON_ERROR_STOP=1 (un `raise exception` seul n'arrête pas psql).
--
-- Paramètres (variables psql) :
--   ids      OBLIGATOIRE, tableau Postgres des 4 identifiants, ex. -v ids='{uuid1,uuid2,uuid3,uuid4}'.
--            Pas de valeur par défaut : on ne défait que ce qu'on nomme.
--   auteur   opérateur écrit dans annule_par (défaut : current_user).
--   motif    motif d'annulation (défaut : texte générique ci-dessous).
--   a_blanc  true pour tout exécuter puis annuler (rollback).
--
-- Invocation :
--   psql "$URL" -X -v ON_ERROR_STOP=1 -v auteur=guardian -v ids='{...}' -f supabase/repairs/20261214_journal_decisions_correction_r2_annulation.sql
-- =====================================================================================================

\set ON_ERROR_STOP on

\if :{?ids}
\else
\set ids ''
\endif
\if :{?auteur}
\else
\set auteur ''
\endif
\if :{?motif}
\else
\set motif 'Annulation de la correction de l''historique R2 (script inverse)'
\endif
\if :{?a_blanc}
\else
\set a_blanc false
\endif

begin;

select set_config('nexus.correction_r2.ids', :'ids', true),
       set_config('nexus.correction_r2.auteur', :'auteur', true),
       set_config('nexus.correction_r2.motif', :'motif', true);

do $$
declare
  c_nb_attendu constant int := 4;
  v_ids_texte  text := btrim(current_setting('nexus.correction_r2.ids'));
  v_ids        uuid[];
  v_auteur     text := coalesce(nullif(btrim(current_setting('nexus.correction_r2.auteur')), ''), current_user);
  v_motif      text := nullif(btrim(current_setting('nexus.correction_r2.motif')), '');
  v_site       text;
  v_nb         int;
  v_nb_sites   int;
  v_total      int := 0;
  v_emp_lignes_avant text;
  v_emp_lignes_apres text;
  v_emp_reste_avant  text;
  v_emp_reste_apres  text;
  v_nb_reste_avant   int;
  v_nb_reste_apres   int;
  v_nb_table_avant   bigint;
  v_nb_table_apres   bigint;
  t record;
begin
  -- 1. Contrôles de la liste et des traces
  if v_ids_texte = '' then
    raise exception 'Refus : liste d''identifiants absente (-v ids=''{...}'' obligatoire)';
  end if;
  if v_motif is null then
    raise exception 'Refus : motif d''annulation vide';
  end if;
  v_ids := v_ids_texte::uuid[];
  if coalesce(cardinality(v_ids), 0) <> c_nb_attendu
     or (select count(distinct x) from unnest(v_ids) x) <> c_nb_attendu then
    raise exception 'Refus : la liste doit compter exactement % identifiants distincts', c_nb_attendu;
  end if;

  perform 1 from public.journal_decisions where id = any (v_ids) for update;
  perform 1 from public.journal_decisions_corrections
   where decision_id = any (v_ids) and champ = 'impact_eur' and annule_le is null for update;

  select count(*), count(distinct j.site), min(j.site)
    into v_nb, v_nb_sites, v_site
    from public.journal_decisions j where j.id = any (v_ids);
  if v_nb <> c_nb_attendu or v_nb_sites <> 1 then
    raise exception 'Refus : % lignes sur % sites dans journal_decisions (attendu : % lignes, 1 site)', v_nb, v_nb_sites, c_nb_attendu;
  end if;

  select count(*) into v_nb
    from public.journal_decisions_corrections c
    join public.journal_decisions j on j.id = c.decision_id and j.site = c.site
   where c.decision_id = any (v_ids) and c.champ = 'impact_eur' and c.annule_le is null;
  if v_nb <> c_nb_attendu then
    raise exception 'Refus : % traces actives trouvées au lieu de %', v_nb, c_nb_attendu;
  end if;

  -- 2. Empreintes avant
  select md5(string_agg((to_jsonb(j) - 'impact_eur')::text, '|' order by j.id))
    into v_emp_lignes_avant
    from public.journal_decisions j where j.id = any (v_ids);
  select count(*), md5(coalesce(string_agg(to_jsonb(j)::text, '|' order by j.id), ''))
    into v_nb_reste_avant, v_emp_reste_avant
    from public.journal_decisions j where j.site = v_site and j.id <> all (v_ids);
  select count(*) into v_nb_table_avant from public.journal_decisions;

  -- 3. Rétablissement de valeur_avant, puis marquage de la trace
  for t in
    select c.id, c.decision_id, c.valeur_avant, c.valeur_apres
      from public.journal_decisions_corrections c
     where c.decision_id = any (v_ids) and c.champ = 'impact_eur' and c.annule_le is null
     order by c.decision_id
  loop
    update public.journal_decisions
       set impact_eur = t.valeur_avant
     where id = t.decision_id and impact_eur = t.valeur_apres;
    get diagnostics v_nb = row_count;
    if v_nb <> 1 then
      raise exception 'Refus : ligne %, % ligne(s) rétablie(s) au lieu de 1 (impact_eur n''est plus la valeur corrigée)', t.decision_id, v_nb;
    end if;

    update public.journal_decisions_corrections
       set annule_le = now(), annule_motif = v_motif, annule_par = v_auteur
     where id = t.id and annule_le is null;
    get diagnostics v_nb = row_count;
    if v_nb <> 1 then
      raise exception 'Refus : trace %, % trace(s) marquée(s) au lieu de 1', t.id, v_nb;
    end if;
    v_total := v_total + 1;
  end loop;

  -- 4. Contrôles après
  if v_total <> c_nb_attendu then
    raise exception 'Refus : % lignes rétablies au lieu de %', v_total, c_nb_attendu;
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

  if exists (select 1 from public.journal_decisions_corrections
              where decision_id = any (v_ids) and champ = 'impact_eur' and annule_le is null) then
    raise exception 'Refus : une trace active subsiste';
  end if;
  -- Retour arrière exact : chaque ligne porte la valeur_avant de sa dernière trace annulée.
  select count(*) into v_nb
    from public.journal_decisions j
    join lateral (select c.valeur_avant from public.journal_decisions_corrections c
                   where c.decision_id = j.id and c.champ = 'impact_eur'
                   order by c.annule_le desc nulls last, c.cree_le desc limit 1) d on true
   where j.id = any (v_ids) and j.impact_eur = d.valeur_avant;
  if v_nb <> c_nb_attendu then
    raise exception 'Refus : % lignes portent valeur_avant au lieu de %', v_nb, c_nb_attendu;
  end if;

  raise notice 'Annulation R2 : site %, % lignes rétablies, % traces marquées, empreinte des lignes % (inchangée), empreinte du reste du site % sur % lignes (inchangée)',
    v_site, v_total, v_total, v_emp_lignes_apres, v_emp_reste_apres, v_nb_reste_apres;
end
$$;

\if :a_blanc
\echo 'Essai à blanc : rollback, rien n''est écrit.'
rollback;
\else
commit;
\endif
