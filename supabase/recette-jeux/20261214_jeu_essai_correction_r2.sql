-- ============================================================================
-- Jeu d'essai — correction de l'historique R2 de journal_decisions
-- Guardian #409, 7715509320 ; request-20, branche claude/journal-decisions-correction-r2
--
-- NEXUS TEST UNIQUEMENT, site `nexus-station-test`.
-- Ce n'est PAS une migration : rien ici n'est inscrit dans schema_migrations
-- et rien ne part avec `supabase db push`.
-- Gardé : s'arrête sans rien écrire si le site `nexus-station-test` n'existe
-- pas (cas de la Production) ou si la table journal_decisions_corrections
-- manque (migration 20261214180000 non appliquée).
--
-- Valeurs FICTIVES (montants ronds inventés, articles « ESSAI R2 x »,
-- catégorie « ESSAI R2 ») et identifiants FICTIFS, tous de la forme
-- 00000000-e55a-4000-8000-0000000000aN, distincts des lignes de Production.
--
-- Contenu :
--   A, B, C, D : 4 décisions R2-BAISSE dont impact_eur = CA T1 − CA T2 exact
--                (C a deux lignes products en T1 : le script doit les sommer) ;
--   E (piège)  : une décision R2-BAISSE dont impact_eur NE vaut PAS CA T1 − CA T2 ;
--                sert à l'épreuve de refus (le script doit tout abandonner).
--   T1 = 01/01 au 31/03/2026 (90 jours), T2 = 01/04 au 30/06/2026 (91 jours).
--
-- Rejouable : remet les 5 décisions à leurs valeurs initiales (upsert sur id)
-- et n'ajoute une ligne products que si elle manque. Refuse si une correction
-- ACTIVE existe pour une décision fictive : lancer d'abord le script
-- d'annulation, sinon la trace ne correspondrait plus à la ligne.
--
--   psql "$URL_TEST" -X -v ON_ERROR_STOP=1 -f supabase/recette-jeux/20261214_jeu_essai_correction_r2.sql
-- ============================================================================
\set ON_ERROR_STOP on

begin;

do $$
begin
  if not exists (select 1 from public.sites where site_id = 'nexus-station-test') then
    raise exception 'site nexus-station-test absent : ce jeu d''essai ne se joue que sur NEXUS Test';
  end if;
  if to_regclass('public.journal_decisions_corrections') is null then
    raise exception 'table journal_decisions_corrections absente : appliquer d''abord la migration 20261214180000';
  end if;
  if exists (select 1 from public.journal_decisions_corrections
              where decision_id in ('00000000-e55a-4000-8000-0000000000a1', '00000000-e55a-4000-8000-0000000000a2',
                                    '00000000-e55a-4000-8000-0000000000a3', '00000000-e55a-4000-8000-0000000000a4',
                                    '00000000-e55a-4000-8000-0000000000a5')
                and annule_le is null) then
    raise exception 'correction active sur une décision fictive : lancer d''abord le script d''annulation';
  end if;
end $$;

insert into public.journal_decisions
  (id, site, candidate_id, rule_id, etat, recommandation, impact_eur, article, categorie, date, heure,
   employee_id, ca_reference, periode_reference_debut, periode_reference_fin)
values
  ('00000000-e55a-4000-8000-0000000000a1', 'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 A', 'R2-BAISSE', 'À SURVEILLER', 'Essai correction R2', 100, 'ESSAI R2 A', 'ESSAI R2', '2026-07-25', '09:00', null, null, null, null),
  ('00000000-e55a-4000-8000-0000000000a2', 'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 B', 'R2-BAISSE', 'À SURVEILLER', 'Essai correction R2', 500, 'ESSAI R2 B', 'ESSAI R2', '2026-07-25', '09:05', null, null, null, null),
  ('00000000-e55a-4000-8000-0000000000a3', 'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 C', 'R2-BAISSE', 'À SURVEILLER', 'Essai correction R2', 300, 'ESSAI R2 C', 'ESSAI R2', '2026-07-26', '09:00', null, null, null, null),
  ('00000000-e55a-4000-8000-0000000000a4', 'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 D', 'R2-BAISSE', 'À SURVEILLER', 'Essai correction R2', 500, 'ESSAI R2 D', 'ESSAI R2', '2026-07-26', '09:05', null, null, null, null),
  ('00000000-e55a-4000-8000-0000000000a5', 'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 E', 'R2-BAISSE', 'À SURVEILLER', 'Essai correction R2 (piège)', 250, 'ESSAI R2 E', 'ESSAI R2', '2026-07-26', '09:10', null, null, null, null)
on conflict (id) do update set
  site = excluded.site, candidate_id = excluded.candidate_id, rule_id = excluded.rule_id, etat = excluded.etat,
  recommandation = excluded.recommandation, impact_eur = excluded.impact_eur, article = excluded.article,
  categorie = excluded.categorie, date = excluded.date, heure = excluded.heure, employee_id = excluded.employee_id,
  ca_reference = excluded.ca_reference, periode_reference_debut = excluded.periode_reference_debut,
  periode_reference_fin = excluded.periode_reference_fin;

insert into public.products (site, periode_debut, periode_fin, categorie, article, quantite, ca, marge)
select 'nexus-station-test', v.debut, v.fin, 'ESSAI R2', v.article, 1, v.ca, 0
from (values
  ('ESSAI R2 A', date '2026-01-01', date '2026-03-31', 1000::numeric),
  ('ESSAI R2 A', date '2026-04-01', date '2026-06-30',  900::numeric),
  ('ESSAI R2 B', date '2026-01-01', date '2026-03-31', 2000::numeric),
  ('ESSAI R2 B', date '2026-04-01', date '2026-06-30', 1500::numeric),
  ('ESSAI R2 C', date '2026-01-01', date '2026-03-31', 1800::numeric),
  ('ESSAI R2 C', date '2026-01-01', date '2026-03-31', 1200::numeric),
  ('ESSAI R2 C', date '2026-04-01', date '2026-06-30', 2700::numeric),
  ('ESSAI R2 D', date '2026-01-01', date '2026-03-31',  900::numeric),
  ('ESSAI R2 D', date '2026-04-01', date '2026-06-30',  400::numeric),
  ('ESSAI R2 E', date '2026-01-01', date '2026-03-31', 1000::numeric),
  ('ESSAI R2 E', date '2026-04-01', date '2026-06-30',  800::numeric)
) as v(article, debut, fin, ca)
where not exists (
  select 1 from public.products p
   where p.site = 'nexus-station-test' and p.categorie = 'ESSAI R2' and p.article = v.article
     and p.periode_debut = v.debut and p.periode_fin = v.fin and p.ca = v.ca);

-- Contrôle du jeu : A à D vérifient impact_eur = CA T1 − CA T2, E ne le vérifie pas.
do $$
declare v_ok int; v_piege int;
begin
  with ca as (
    select j.id, j.impact_eur,
           (select sum(p.ca) from public.products p where p.site = j.site and p.categorie = j.categorie and p.article = j.article
              and p.periode_debut = date '2026-01-01' and p.periode_fin = date '2026-03-31') as ca1,
           (select sum(p.ca) from public.products p where p.site = j.site and p.categorie = j.categorie and p.article = j.article
              and p.periode_debut = date '2026-04-01' and p.periode_fin = date '2026-06-30') as ca2
      from public.journal_decisions j
     where j.id in ('00000000-e55a-4000-8000-0000000000a1', '00000000-e55a-4000-8000-0000000000a2',
                    '00000000-e55a-4000-8000-0000000000a3', '00000000-e55a-4000-8000-0000000000a4',
                    '00000000-e55a-4000-8000-0000000000a5')
  )
  select count(*) filter (where id <> '00000000-e55a-4000-8000-0000000000a5' and abs(impact_eur - (ca1 - ca2)) <= 0.01),
         count(*) filter (where id =  '00000000-e55a-4000-8000-0000000000a5' and abs(impact_eur - (ca1 - ca2)) >  0.01)
    into v_ok, v_piege from ca;
  if v_ok <> 4 or v_piege <> 1 then
    raise exception 'jeu d''essai incohérent : % décisions conformes sur 4, % piège sur 1 (lignes products en trop ?)', v_ok, v_piege;
  end if;
end $$;

commit;
