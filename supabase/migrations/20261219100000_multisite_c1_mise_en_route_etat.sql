-- MULTISITE-C1 étape B : état de mise en route d'un site, en lecture seule.
-- Découpage : Guardian 7827995016 (étape A validée ; C2 et C3 sont des lots à venir).
-- Procédure associée : docs/deploiement/procedure-mise-en-route-station.md (les 12 gestes).
--
-- Ce que fait la fonction : pour un site, une ligne par élément de mise en route
-- (clé, thème, classe, état, détail). Elle relit les contrôles de l'inventaire de l'étape A
-- (lecture d'agent sur banc) et ne fait rien d'autre.
--
-- Règles :
--   1. Lecture seule : stable, aucune écriture, aucun DDL dans le corps.
--   2. SECURITY INVOKER : la RLS de l'appelant filtre. Le gérant voit son site ; le créateur
--      ne voit un site que si acces_createur_autorise est vrai (politique select_sites).
--   3. Chaque requête porte le filtre du site (p_site).
--   4. Un élément illisible rend « inconnu », jamais « a_faire » :
--        - site non visible pour l'appelant : tout est « inconnu » ;
--        - lecture refusée (droit, table ou colonne absente) : « inconnu » ;
--        - absence de ligne : « a_faire » seulement si l'absence est concluante, c'est-à-dire si
--          l'appelant est manager ou gérant du site, ou créateur autorisé sur une table dont la
--          politique de lecture du dépôt l'ouvre au créateur (sites, station_config, employees,
--          mission_catalog, nexus_stock_reappro_config). Sinon « inconnu ».
--   5. Ce qui ne se contrôle pas en lecture seule (comptes Auth, worker OCR, partage Sheets,
--      workflows de calendrier, référentiel de supervision fermé à authenticated) rend
--      « inconnu » avec « à vérifier par le créateur ».
--   6. Les détails sont des textes fixes : aucun nombre, aucun montant, aucune donnée commerciale.
--   7. Ni schéma auth, ni pg_cron, ni table que l'appelant ne lit pas déjà.
--
-- Additive : une fonction nouvelle, aucune table, aucune colonne, aucune politique, aucune donnée.
-- Retour arrière : drop function if exists public.mise_en_route_etat(text);
-- Ordre : la migration peut précéder le code (aucun écran ne l'appelle encore).

create or replace function public.mise_en_route_etat(p_site text)
returns table (cle text, theme text, classe text, etat text, detail text)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $fn$
#variable_conflict use_column
declare
  v_site_lisible boolean := false;
  v_gestion      boolean := false;
  v_createur     boolean := false;
  v_n            bigint;
  v_m            bigint;
  v_b            boolean;
begin
  -- Contexte de l'appelant. Les fonctions de rôle sont celles des politiques RLS.
  begin
    select exists (select 1 from public.sites s where s.site_id = p_site) into v_site_lisible;
  exception when insufficient_privilege or undefined_table or undefined_column then
    v_site_lisible := false;
  end;
  begin
    v_gestion := coalesce(public.current_employee_site_id() = p_site
                          and public.current_employee_role() in ('manager', 'gerant'), false);
  exception when insufficient_privilege or undefined_function then
    v_gestion := false;
  end;
  begin
    v_createur := coalesce(public.je_suis_createur(), false) and v_site_lisible;
  exception when insufficient_privilege or undefined_function then
    v_createur := false;
  end;

  -- ===================================================================== Identité
  -- Fiche site (geste préalable du créateur).
  cle := 'site_fiche'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_site_lisible then 'fait' else 'inconnu' end;
  detail := case when v_site_lisible then 'Fiche site présente'
                 else 'Site non visible pour ce compte' end;
  return next;

  -- Fuseau du site.
  v_b := null;
  if v_site_lisible then
    begin
      select s.timezone is not null into v_b from public.sites s where s.site_id = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_b := null;
    end;
  end if;
  cle := 'site_fuseau'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_b is null then 'inconnu' when v_b then 'fait' else 'a_faire' end;
  detail := case when v_b is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Fuseau renseigné'
                 else 'Fuseau à renseigner sur la fiche site' end;
  return next;

  -- Geste 12 : consentement du créateur.
  v_b := null;
  if v_site_lisible then
    begin
      select s.acces_createur_autorise into v_b from public.sites s where s.site_id = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_b := null;
    end;
  end if;
  cle := 'acces_createur'; theme := 'Identité'; classe := 'dégradé';
  etat := case when v_b is null then 'inconnu' when v_b then 'fait' else 'a_faire' end;
  detail := case when v_b is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Le créateur peut intervenir sur le site'
                 else 'Le gérant n''a pas ouvert l''accès au créateur' end;
  return next;

  -- Geste 2 : ligne station créée par le premier enregistrement des horaires.
  v_n := null; v_m := null;
  if v_site_lisible then
    begin
      select count(*), count(*) filter (where c.horaires -> 'quart2' is not null)
        into v_n, v_m
        from public.station_config c where c.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null; v_m := null;
    end;
  end if;
  cle := 'station_ligne'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Ligne Paramètres Station présente'
                 when v_gestion or v_createur then 'Enregistrer d''abord les horaires dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  cle := 'station_horaires'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_m is null then 'inconnu' when v_m > 0 then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_m is null then 'Lecture impossible pour ce compte'
                 when v_m > 0 then 'Horaires des quarts enregistrés'
                 when v_gestion or v_createur then 'Horaires des quarts à enregistrer dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- ===================================================================== Équipe
  -- Geste 1 : comptes et encadrement.
  v_n := null; v_m := null;
  if v_site_lisible then
    begin
      select count(*), count(*) filter (where e.role in ('manager', 'gerant'))
        into v_n, v_m
        from public.employees e where e.site_id = p_site and e.actif;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null; v_m := null;
    end;
  end if;
  cle := 'equipe_comptes'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu'
               when not (v_gestion or v_createur) then 'inconnu'
               when v_n > 0 then 'fait' else 'a_faire' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when not (v_gestion or v_createur) then 'Liste des comptes non lisible pour ce compte'
                 when v_n > 0 then 'Comptes actifs présents'
                 else 'Aucun compte actif sur le site' end;
  return next;

  cle := 'equipe_encadrement'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_m is null then 'inconnu' when v_m > 0 then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_m is null then 'Lecture impossible pour ce compte'
                 when v_m > 0 then 'Un manager ou un gérant actif'
                 when v_gestion or v_createur then 'Aucun manager ni gérant actif'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';
  etat := 'inconnu';
  detail := 'Comptes de connexion : à vérifier par le créateur';
  return next;

  -- Geste 8 : premier droit valider des objectifs. La politique oh_lecture ne montre toutes
  -- les lignes qu'à un titulaire de valider : l'absence n'est jamais concluante.
  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n
        from public.objectif_habilitation h where h.site = p_site and h.droit = 'valider';
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'objectifs_valider'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_n is not null and v_n > 0 then 'fait' else 'inconnu' end;
  detail := case when v_n is not null and v_n > 0 then 'Un droit valider est accordé'
                 else 'Premier droit valider : à vérifier par le créateur' end;
  return next;

  -- Geste 9 : référentiel de supervision. Tables fermées à authenticated : non lues.
  cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';
  etat := 'inconnu';
  detail := 'Référentiel de supervision : à vérifier par le créateur';
  return next;

  -- ===================================================================== Carburants
  v_b := null; v_n := null; v_m := null;
  if v_site_lisible then
    begin
      select count(*),
             count(*) filter (where c.cuves_carburants is not null
                                and c.cuves_carburants <> '{}'::jsonb),
             coalesce(bool_or(c.carburant_commande_config ? 'jours_commande_iso'), false)
        into v_n, v_m, v_b
        from public.station_config c where c.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null; v_m := null; v_b := null;
    end;
  end if;
  cle := 'carburant_cuves'; theme := 'Carburants'; classe := 'bloquant';
  etat := case when v_m is null then 'inconnu' when v_m > 0 then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_m is null then 'Lecture impossible pour ce compte'
                 when v_m > 0 then 'Cuves configurées'
                 when v_gestion or v_createur then 'Cuves à configurer dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- Geste 6 : configuration de commande (jours de commande).
  cle := 'carburant_commande'; theme := 'Carburants'; classe := 'dégradé';
  etat := case when v_n is null then 'inconnu'
               when v_b then 'fait'
               when v_n > 0 and (v_gestion or v_createur) then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Jours de commande renseignés'
                 when v_n > 0 and (v_gestion or v_createur) then 'Configuration par défaut, jours de commande à renseigner'
                 when v_gestion or v_createur then 'Ligne station absente'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- ===================================================================== Boutique et stock
  -- Geste 3 : zones (piste et boutique) et catégories. Tables lisibles du seul site de l'appelant.
  v_n := null;
  if v_site_lisible then
    begin
      select count(distinct z.code) into v_n
        from public.inventaire_zones z where z.site = p_site and z.code in ('piste', 'boutique');
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'inventaire_zones'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu' when v_n >= 2 then 'fait'
               when v_n = 1 then 'partiel'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n >= 2 then 'Zones piste et boutique présentes'
                 when v_n = 1 then 'Une des zones piste ou boutique manque'
                 when v_gestion then 'Zones d''inventaire à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n
        from public.inventaire_categories k where k.site = p_site and k.actif;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'inventaire_categories'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Catégories actives présentes'
                 when v_gestion then 'Catégories d''inventaire à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- Geste 4 : catalogue des missions récurrentes.
  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n
        from public.mission_catalog m where m.site_id = p_site and m.actif and not m.ponctuelle;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'missions_catalogue'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Missions récurrentes présentes'
                 when v_gestion or v_createur then 'Catalogue des missions récurrentes à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- Geste 7 : configuration du réappro.
  v_n := null; v_m := null;
  if v_site_lisible then
    begin
      select count(*), count(*) filter (where r.actif)
        into v_n, v_m
        from public.nexus_stock_reappro_config r where r.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null; v_m := null;
    end;
  end if;
  cle := 'reappro_config'; theme := 'Boutique et stock'; classe := 'dégradé';
  etat := case when v_n is null then 'inconnu' when v_m > 0 then 'fait'
               when v_n > 0 then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_m > 0 then 'Réappro configuré et actif'
                 when v_n > 0 then 'Réappro configuré mais inactif'
                 when v_gestion or v_createur then 'Configuration du réappro à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- ===================================================================== FDJ
  -- Geste 5 : réglages FDJ. Table lisible du seul site de l'appelant.
  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n from public.fdj_site_settings f where f.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'fdj_reglages'; theme := 'FDJ'; classe := 'dégradé';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Réglages FDJ présents'
                 when v_gestion then 'Ligne de réglages FDJ à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- Geste 4 : règles du coach FDJ. Table lisible du seul site de l'appelant.
  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n from public.coach_rules r where r.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'fdj_coach'; theme := 'FDJ'; classe := 'dégradé';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Règles du coach présentes'
                 when v_gestion then 'Règles du coach à créer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- ===================================================================== Imports
  -- Premier import : lots visibles des seuls manager et gérant du site.
  v_n := null;
  if v_site_lisible then
    begin
      select count(*) into v_n from public.import_batches i where i.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'import_premier'; theme := 'Imports'; classe := 'bloquant';
  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n > 0 then 'Un import a été déposé'
                 when v_gestion then 'Premier import à déposer'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- Geste 10 : worker OCR dédié. Processus hors base.
  cle := 'import_worker_ocr'; theme := 'Imports'; classe := 'bloquant';
  etat := 'inconnu';
  detail := 'Worker OCR du site : à vérifier par le créateur';
  return next;

  -- Classeur des recettes : l'identifiant se lit, le partage non.
  v_b := null;
  if v_site_lisible then
    begin
      select coalesce(bool_or(c.google_sheet_id is not null), false) into v_b
        from public.station_config c where c.site = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_b := null;
    end;
  end if;
  cle := 'import_sheets'; theme := 'Imports'; classe := 'optionnel';
  etat := case when v_b is null or v_b then 'inconnu'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_b then 'Classeur renseigné, partage : à vérifier par le créateur'
                 when v_b is null then 'Partage du classeur : à vérifier par le créateur'
                 when v_gestion or v_createur then 'Classeur des recettes non renseigné'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  -- ===================================================================== Automatismes
  -- Geste 11 : fériés et vacances.
  v_n := null;
  if v_site_lisible then
    begin
      select count(distinct k.type) into v_n
        from public.inventaire_calendrier_site k
       where k.site = p_site and k.type in ('ferie', 'vacances');
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_n := null;
    end;
  end if;
  cle := 'calendrier_site'; theme := 'Automatismes'; classe := 'dégradé';
  etat := case when v_n is null then 'inconnu' when v_n >= 2 then 'fait'
               when v_n = 1 then 'partiel'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_n is null then 'Lecture impossible pour ce compte'
                 when v_n >= 2 then 'Fériés et vacances présents'
                 when v_n = 1 then 'Fériés ou vacances manquants'
                 when v_gestion then 'Fériés et vacances à charger'
                 else 'Absence non concluante pour ce compte' end;
  return next;

  cle := 'calendrier_workflows'; theme := 'Automatismes'; classe := 'dégradé';
  etat := 'inconnu';
  detail := 'Workflows de calendrier : à vérifier par le créateur';
  return next;

  return;
end;
$fn$;

comment on function public.mise_en_route_etat(text) is
  'MULTISITE-C1 : état de mise en route d''un site, une ligne par élément (clé, thème, classe, état, détail). Lecture seule, SECURITY INVOKER : la RLS de l''appelant filtre. Un élément illisible rend inconnu, jamais a_faire.';

-- Droits. revoke from anon seul ne ferme pas l'accès hérité de public : les deux sont nécessaires.
-- Les default privileges du projet accordent aussi EXECUTE à anon sur toute fonction nouvelle :
-- le revoke explicite d'anon le retire. Aucun grant n'est ajouté à service_role.
revoke all on function public.mise_en_route_etat(text) from public;
revoke all on function public.mise_en_route_etat(text) from anon;
grant execute on function public.mise_en_route_etat(text) to authenticated;
