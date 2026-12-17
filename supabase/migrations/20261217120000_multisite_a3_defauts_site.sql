-- =====================================================================================================
-- MULTISITE-TRINITE, lot a3 : retirer les 54 défauts de site et refuser une ligne sans site ou d'un
-- autre site (GO Test du gérant). Une migration, une épreuve : test_multisite_a3_defauts_site_20261217.js.
--
-- LISTE. Les 54 colonnes (table, colonne) sont celles de la liste de référence mesurée en Production
-- par Guardian (commentaire 7812442469) : ni plus, ni moins. Les quatre défauts déjà retirés en
-- 20260904190027 (shifts.site, shifts.site_id, mission_catalog.site, mission_catalog.site_id) ne
-- sont pas dans la liste et ne sont pas touchés.
--
-- RECENSEMENT DU CODE (lecture d'agent sur banc, détail dans le corps de la PR). Un seul écrivain
-- omettait le site : NEXUS-Assignations-v1.html (insertion dans mission_assignments sans site_id),
-- corrigé dans le même lot. Tous les autres écrans, modules `nexus-*.js`, fonctions Edge et
-- fonctions SQL qui insèrent dans ces tables passent le site.
--
-- 1. DÉFAUTS. Boucle idempotente sur les 54 colonnes : `drop default` seulement si un défaut existe.
--    Une table ou une colonne absente fait échouer la migration (échec fermé : la liste vient de
--    Production, un écart veut dire que la base n'est pas celle qu'on croit).
--
-- 2. GARDE. Un déclencheur BEFORE INSERT OR UPDATE par table, `zz_nexus_site_garde`, appelle une
--    fonction générique qui reçoit le nom de la colonne de site en argument. Le préfixe `zz_` le fait
--    passer APRÈS les autres déclencheurs BEFORE de la table (ordre alphabétique de PostgreSQL) :
--    un déclencheur existant qui dérive ou recopie le site a déjà agi quand la garde regarde la ligne.
--    Règle :
--      a. site nul ou vide : refusé (23502), quel que soit l'appelant ;
--      b. sans compte (auth.uid() nul : service_role, postgres, tâches planifiées) ou rôle
--         service_role : un site non nul suffit (ces écrivains portent eux-mêmes le site) ;
--      c. avec un compte : le site doit être celui du compte (current_employee_site_id()), ou bien
--         le compte est créateur ET le site a donné son accord (sites.acces_createur_autorise),
--         la même règle que nexus_site_autorise ; sinon refusé (42501) ;
--      d. en UPDATE, une ligne dont le site ne change pas n'est pas rejugée sur (c) : seul (a)
--         s'applique. Une fonction SECURITY DEFINER qui met à jour une ligne existante n'est donc
--         pas cassée ; déplacer une ligne vers un autre site reste jugé par (b) et (c).
--    La fonction est SECURITY DEFINER, search_path fixé, EXECUTE retiré à public, anon et
--    authenticated (un déclencheur n'a pas besoin de ce droit pour se déclencher).
--
-- RISQUES (à mesurer par Guardian sur Test avant Production, requêtes dans le corps de la PR) :
--    * lignes existantes à site nul : une mise à jour de ces lignes sera refusée par (a) ;
--    * file hors ligne d'Inventaire : une entrée ancienne sans site serait refusée à la synchronisation ;
--    * current_employee_site_id() et je_suis_createur() n'ont pas de fichier dans le dépôt (définis
--      hors bande) : la garde les appelle comme nexus_site_autorise le fait déjà.
-- =====================================================================================================

begin;

set local lock_timeout = '5s';

-- ── La fonction de garde ──────────────────────────────────────────────────────────────────────────
create or replace function public.nexus_garde_site_ligne()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_colonne text := TG_ARGV[0];
  v_site    text;
  v_ancien  text;
  v_compte  text;
begin
  v_site := nullif(btrim(to_jsonb(NEW) ->> v_colonne), '');

  if v_site is null then
    raise exception 'Écriture refusée sur % : la ligne ne porte pas de site (%).', TG_TABLE_NAME, v_colonne
      using errcode = '23502';
  end if;

  if TG_OP = 'UPDATE' then
    v_ancien := to_jsonb(OLD) ->> v_colonne;
    if v_ancien is not distinct from v_site then
      return NEW;
    end if;
  end if;

  if auth.uid() is null or auth.role() = 'service_role' then
    return NEW;
  end if;

  v_compte := public.current_employee_site_id();

  if v_compte is not null and v_compte = v_site then
    return NEW;
  end if;

  if public.je_suis_createur()
     and exists (select 1 from public.sites s
                 where s.site_id = v_site and s.acces_createur_autorise = true) then
    return NEW;
  end if;

  raise exception 'Écriture refusée sur % : le site « % » n''est pas celui de votre compte.', TG_TABLE_NAME, v_site
    using errcode = '42501';
end;
$$;

comment on function public.nexus_garde_site_ligne() is
  'MULTISITE a3 : refuse une ligne sans site, ou d''un autre site que celui du compte (sauf créateur sur un site qui a donné son accord). Argument : nom de la colonne de site.';

revoke execute on function public.nexus_garde_site_ligne() from public, anon, authenticated;

-- ── Les 54 colonnes : défaut retiré, garde posée ──────────────────────────────────────────────────
do $$
declare
  v_ligne   record;
  v_defaut  text;
  v_retires int := 0;
  v_gardes  int := 0;
begin
  for v_ligne in
    select * from (values
      ('employees', 'site_id'),
      ('employee_contraintes', 'site_id'),
      ('employee_indisponibilites', 'site_id'),
      ('pointages', 'site'),
      ('planning_shifts', 'site_id'),
      ('planning_regles_effectif', 'site_id'),
      ('mission_progress', 'site_id'),
      ('mission_progress_archive_2026_09', 'site_id'),
      ('mission_completions', 'site_id'),
      ('mission_assignments', 'site_id'),
      ('products', 'site'),
      ('produits_appel', 'site'),
      ('stock_releves', 'site'),
      ('marge_exceptions', 'site'),
      ('controles_stock', 'site'),
      ('stock_sante_historique', 'site'),
      ('inventaire_ventes_import', 'site'),
      ('inventaire_corrections', 'site'),
      ('inventaire_lots', 'site'),
      ('inventaire_zones', 'site'),
      ('inventaire_quarts', 'site'),
      ('inventaire_audit_log', 'site'),
      ('inventaire_seuils', 'site'),
      ('inventaire_modes_controle', 'site'),
      ('inventaire_rapprochements', 'site'),
      ('inventaire_zone_produit', 'site'),
      ('inventaire_mouvements', 'site'),
      ('inventaire_comptages', 'site'),
      ('inventaire_plan_items', 'site'),
      ('inventaire_plans_comptage', 'site'),
      ('inventaire_regles_produit', 'site'),
      ('inventaire_categories', 'site'),
      ('inventaire_alertes', 'site'),
      ('fdj_shift_counts', 'site'),
      ('fdj_games', 'site'),
      ('fdj_booklets', 'site'),
      ('fdj_discrepancies', 'site'),
      ('fdj_corrections', 'site'),
      ('fdj_recall_alerts', 'site'),
      ('fdj_imported_history', 'site'),
      ('fdj_reports', 'site'),
      ('fdj_locations', 'site'),
      ('fdj_stock_movements', 'site'),
      ('fdj_audit_log', 'site'),
      ('fdj_alertes', 'site'),
      ('fdj_stock_references', 'site'),
      ('fdj_stock_reference_lignes', 'site'),
      ('fdj_releves_cloture', 'site'),
      ('fdj_cash_controls', 'site'),
      ('fdj_shifts', 'site'),
      ('coach_rules', 'site'),
      ('coach_daily_recommendations', 'site'),
      ('coach_recommendation_events', 'site'),
      ('carburant_releves', 'site')
    ) as l(table_nom, colonne)
  loop
    select pg_get_expr(d.adbin, d.adrelid)
      into v_defaut
      from pg_attribute a
      left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
     where a.attrelid = to_regclass(format('public.%I', v_ligne.table_nom))
       and a.attname = v_ligne.colonne
       and not a.attisdropped;

    if not found then
      raise exception 'MULTISITE a3 : colonne public.%.% introuvable, la base n''est pas celle de la liste de référence.',
        v_ligne.table_nom, v_ligne.colonne;
    end if;

    if v_defaut is not null then
      execute format('alter table public.%I alter column %I drop default', v_ligne.table_nom, v_ligne.colonne);
      v_retires := v_retires + 1;
    end if;

    execute format('drop trigger if exists zz_nexus_site_garde on public.%I', v_ligne.table_nom);
    execute format(
      'create trigger zz_nexus_site_garde before insert or update on public.%I '
      'for each row execute function public.nexus_garde_site_ligne(%L)',
      v_ligne.table_nom, v_ligne.colonne);
    v_gardes := v_gardes + 1;
  end loop;

  if v_gardes <> 54 then
    raise exception 'MULTISITE a3 : % gardes posées, 54 attendues.', v_gardes;
  end if;

  raise notice 'MULTISITE a3 : % défaut(s) retiré(s), % garde(s) posée(s).', v_retires, v_gardes;
end;
$$;

commit;
