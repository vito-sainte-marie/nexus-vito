-- MULTISITE-C1 étape B : état de mise en route d'un site, en lecture seule.
-- Découpage : Guardian 7827995016 (étape A validée ; C2 et C3 sont des lots à venir).
-- Fiche de l'écran : 7828091553, validée par Guardian (7828638476). La fonction porte la synthèse :
-- la page ne compte rien, ne trie rien et ne décide d'aucun droit.
-- Procédure associée : docs/deploiement/procedure-mise-en-route-station.md.
--
-- Ce que fait la fonction : pour un site, une ligne par élément de mise en route (clé, thème,
-- classe, état, détail), précédée d'une ligne réservée acces_site, avec sur chaque ligne :
--   - rang : ordre d'affichage (acces_site, bloquants non faits, dégradés non faits, faits,
--     optionnels) ;
--   - theme_n_fait, theme_n_total : décompte du thème ;
--   - cinq colonnes constantes de synthèse : n_fait, n_total, n_bloquants_restants,
--     n_inconnus_bloquants, prete.
--
-- Règles :
--   1. Lecture seule : stable, aucune écriture, aucun DDL dans le corps.
--   2. SECURITY INVOKER : la RLS de l'appelant filtre. Le gérant voit son site ; le créateur
--      ne voit un site que si acces_createur_autorise est vrai (politique select_sites).
--   3. Chaque requête porte le filtre du site (p_site) et ne demande qu'une existence :
--      exists (select 1 ...) ou lecture de la ligne du site par sa clé primaire. Aucun count(*),
--      aucune lecture ligne à ligne. La fonction ne lit pas stock_releves.
--   4. Un élément illisible rend « inconnu », jamais « a_faire » :
--        - site non visible pour l'appelant : tout est « inconnu » ;
--        - lecture refusée (droit, table ou colonne absente) : « inconnu » ;
--        - absence de ligne : « a_faire » seulement si l'absence est concluante, c'est-à-dire si
--          l'appelant est manager ou gérant du site, ou créateur autorisé sur une table dont la
--          politique de lecture du dépôt l'ouvre au créateur (sites, station_config, employees,
--          mission_catalog, nexus_stock_reappro_config, shifts, moteur_documentaire_etat). Sinon
--          « inconnu ».
--   5. Ce qui ne se contrôle pas en lecture seule (partage Sheets, référentiel de supervision
--      fermé à authenticated, optionnel tant qu'aucun écran ne l'appelle) rend « inconnu » avec
--      « à vérifier par le créateur ». Les comptes de connexion et le worker OCR se prouvent
--      indirectement (Guardian 7829161495) : une prise de poste d'un manager ou d'un gérant du site,
--      le battement du worker de moins de quarante-huit heures. Les workflows de calendrier se
--      lisent dans la donnée qu'ils produisent (Guardian 7829573878) : fériés et vacances du site.
--      Le schéma auth n'est pas lu.
--   6. Les détails sont des textes fixes : aucun nombre, aucun montant, aucune donnée commerciale,
--      aucun nom ni prénom, aucune date.
--   7. Ni schéma auth, ni pg_cron, ni table que l'appelant ne lit pas déjà.
--   8. Synthèse : n et N ne comptent que les éléments bloquants et dégradés ; les optionnels
--      (affichés sous « Facultatif ») et la ligne acces_site sont hors compte. Un inconnu compte
--      dans N, jamais dans n. prete est vrai seulement si le site est lisible, si N > 0 et si aucun
--      élément bloquant n'est a_faire, partiel ou inconnu (règle « Presque prête » : un bloquant
--      inconnu empêche « Station prête »). Un dégradé compte dans N sans peser sur prete.
--      Chaque bloquant peut être « fait » : prete est atteignable.
--
-- Additive : une fonction nouvelle, aucune table, aucune colonne, aucune politique, aucune donnée.
-- Retour arrière : drop function if exists public.mise_en_route_etat(text);
-- Ordre : la migration peut précéder le code (aucun écran ne l'appelle encore).

create or replace function public.mise_en_route_etat(p_site text)
returns table (
  cle text, theme text, classe text, etat text, detail text,
  rang integer, theme_n_fait integer, theme_n_total integer,
  n_fait integer, n_total integer, n_bloquants_restants integer, n_inconnus_bloquants integer,
  prete boolean
)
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
  v_est_createur boolean := false;
  v_a            boolean;
  v_b            boolean;
  v_c            boolean;
  v_l            text[] := '{}';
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
    v_est_createur := coalesce(public.je_suis_createur(), false);
  exception when insufficient_privilege or undefined_function then
    v_est_createur := false;
  end;
  v_createur := v_est_createur and v_site_lisible;

  -- ===================================================================== Accès (ligne réservée)
  -- Hors compte. Pour le créateur, un site illisible signifie que l'accord du site manque.
  cle := 'acces_site'; theme := 'Accès'; classe := 'bloquant';
  etat := case when v_site_lisible then 'fait' else 'inconnu' end;
  detail := case when v_site_lisible then 'Site lisible pour ce compte'
                 when v_est_createur then 'Accord du site requis'
                 else 'Site non visible pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Identité
  -- Fiche site (geste préalable du créateur).
  cle := 'site_fiche'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_site_lisible then 'fait' else 'inconnu' end;
  detail := case when v_site_lisible then 'Fiche site présente'
                 else 'Site non visible pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Fuseau du site : ligne du site lue par sa clé primaire.
  v_a := null;
  if v_site_lisible then
    begin
      select s.timezone is not null into v_a from public.sites s where s.site_id = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'site_fuseau'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait' else 'a_faire' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Fuseau renseigné'
                 else 'Fuseau à renseigner sur la fiche site' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Accord d'accès du créateur : informatif et optionnel, sans bouton (Guardian 7828638476, point 9).
  -- Seul le créateur coche acces_createur_autorise (politique createur_update_sites).
  v_a := null;
  if v_site_lisible then
    begin
      select s.acces_createur_autorise into v_a from public.sites s where s.site_id = p_site;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'acces_createur'; theme := 'Identité'; classe := 'optionnel';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait' else 'a_faire' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'accordé'
                 else 'non accordé' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 2 : ligne station créée par le premier enregistrement des horaires.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.station_config c where c.site = p_site),
             exists (select 1 from public.station_config c where c.site = p_site
                                                          and c.horaires -> 'quart2' is not null)
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'station_ligne'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Ligne Paramètres Station présente'
                 when v_gestion or v_createur then 'Enregistrer d''abord les horaires dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  cle := 'station_horaires'; theme := 'Identité'; classe := 'bloquant';
  etat := case when v_b is null then 'inconnu' when v_b then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_b is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Horaires des quarts enregistrés'
                 when v_gestion or v_createur then 'Horaires des quarts à enregistrer dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Équipe
  -- Geste 1 : comptes et encadrement.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.employees e where e.site_id = p_site and e.actif),
             exists (select 1 from public.employees e where e.site_id = p_site and e.actif
                                                       and e.role in ('manager', 'gerant'))
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'equipe_comptes'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu'
               when not (v_gestion or v_createur) then 'inconnu'
               when v_a then 'fait' else 'a_faire' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when not (v_gestion or v_createur) then 'Liste des comptes non lisible pour ce compte'
                 when v_a then 'Comptes actifs présents'
                 else 'Aucun compte actif sur le site' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  cle := 'equipe_encadrement'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_b is null then 'inconnu' when v_b then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_b is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Un manager ou un gérant actif'
                 when v_gestion or v_createur then 'Aucun manager ni gérant actif'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Comptes de connexion : preuve indirecte (Guardian 7829161495). Le schéma auth n'est pas lu ;
  -- une prise de poste (shifts) ouverte sur le site par un manager ou un gérant actif du site prouve
  -- qu'un compte de gestion s'est connecté. Deux existences, conduites par employees (peu de lignes,
  -- index idx_shifts_employee_id). Aucun nom n'est lu ni rendu.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.employees e where e.site_id = p_site and e.actif
                                                       and e.role in ('manager', 'gerant')
                                                       and exists (select 1 from public.shifts s where s.site_id = p_site
                                                                                                and s.employee_id = e.id)),
             exists (select 1 from public.employees e where e.site_id = p_site and e.actif
                                                       and e.role in ('manager', 'gerant'))
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when (v_gestion or v_createur) and v_b then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Connexion d''un compte de gestion constatée'
                 when (v_gestion or v_createur) and v_b then 'Aucune connexion constatée'
                 when v_gestion or v_createur then 'Aucun compte de gestion sur le site'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 8 : premier droit valider des objectifs. La politique oh_lecture ne montre toutes
  -- les lignes qu'à un titulaire de valider : l'absence n'est jamais concluante.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.objectif_habilitation h
                      where h.site = p_site and h.droit = 'valider') into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'objectifs_valider'; theme := 'Équipe'; classe := 'bloquant';
  etat := case when v_a then 'fait' else 'inconnu' end;
  detail := case when v_a then 'Un droit valider est accordé'
                 else 'Premier droit valider : à vérifier par le créateur' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 9 : référentiel de supervision. Tables fermées à authenticated : non lues. Optionnel
  -- (Guardian 7829573878) : aucun écran n'appelle le référentiel aujourd'hui ; il passera bloquant
  -- dans le lot où un écran l'appellera.
  cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';
  etat := 'inconnu';
  detail := 'Référentiel de supervision : à vérifier par le créateur';
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Carburants
  v_a := null; v_b := null; v_c := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.station_config c where c.site = p_site),
             exists (select 1 from public.station_config c where c.site = p_site
                                                          and c.cuves_carburants is not null
                                                          and c.cuves_carburants <> '{}'::jsonb),
             exists (select 1 from public.station_config c where c.site = p_site
                                                          and c.carburant_commande_config ? 'jours_commande_iso')
        into v_a, v_b, v_c;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null; v_c := null;
    end;
  end if;
  cle := 'carburant_cuves'; theme := 'Carburants'; classe := 'bloquant';
  etat := case when v_b is null then 'inconnu' when v_b then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_b is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Cuves configurées'
                 when v_gestion or v_createur then 'Cuves à configurer dans Paramètres Station'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 6 : configuration de commande (jours de commande).
  cle := 'carburant_commande'; theme := 'Carburants'; classe := 'dégradé';
  etat := case when v_c is null then 'inconnu'
               when v_c then 'fait'
               when v_a and (v_gestion or v_createur) then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_c is null then 'Lecture impossible pour ce compte'
                 when v_c then 'Jours de commande renseignés'
                 when v_a and (v_gestion or v_createur) then 'Configuration par défaut, jours de commande à renseigner'
                 when v_gestion or v_createur then 'Ligne station absente'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Boutique et stock
  -- Geste 3 : zones (piste et boutique) et catégories. Tables lisibles du seul site de l'appelant.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.inventaire_zones z where z.site = p_site and z.code = 'piste'),
             exists (select 1 from public.inventaire_zones z where z.site = p_site and z.code = 'boutique')
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'inventaire_zones'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a and v_b then 'fait'
               when v_a or v_b then 'partiel'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a and v_b then 'Zones piste et boutique présentes'
                 when v_a or v_b then 'Une des zones piste ou boutique manque'
                 when v_gestion then 'Zones d''inventaire à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.inventaire_categories k where k.site = p_site and k.actif)
        into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'inventaire_categories'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Catégories actives présentes'
                 when v_gestion then 'Catégories d''inventaire à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 4 : catalogue des missions récurrentes.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.mission_catalog m
                      where m.site_id = p_site and m.actif and not m.ponctuelle) into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'missions_catalogue'; theme := 'Boutique et stock'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Missions récurrentes présentes'
                 when v_gestion or v_createur then 'Catalogue des missions récurrentes à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 7 : configuration du réappro.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.nexus_stock_reappro_config r where r.site = p_site),
             exists (select 1 from public.nexus_stock_reappro_config r where r.site = p_site and r.actif)
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'reappro_config'; theme := 'Boutique et stock'; classe := 'dégradé';
  etat := case when v_a is null then 'inconnu' when v_b then 'fait'
               when v_a then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Réappro configuré et actif'
                 when v_a then 'Réappro configuré mais inactif'
                 when v_gestion or v_createur then 'Configuration du réappro à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== FDJ
  -- Geste 5 : réglages FDJ. Table lisible du seul site de l'appelant.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.fdj_site_settings f where f.site = p_site) into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'fdj_reglages'; theme := 'FDJ'; classe := 'dégradé';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Réglages FDJ présents'
                 when v_gestion then 'Ligne de réglages FDJ à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 4 : règles du coach FDJ. Table lisible du seul site de l'appelant.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.coach_rules r where r.site = p_site) into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'fdj_coach'; theme := 'FDJ'; classe := 'dégradé';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Règles du coach présentes'
                 when v_gestion then 'Règles du coach à créer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Imports
  -- Premier import : lots visibles des seuls manager et gérant du site.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.import_batches i where i.site = p_site) into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'import_premier'; theme := 'Imports'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_a then 'fait'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a then 'Un import a été déposé'
                 when v_gestion then 'Premier import à déposer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Geste 10 : worker OCR dédié. Preuve indirecte (Guardian 7829161495) : son battement dans
  -- moteur_documentaire_etat.dernier_battement (colonne créée en 20260807152513, distincte de
  -- dernier_traitement selon 20260807165957). Politique select_gestion_moteur_documentaire_etat :
  -- manager et gérant du site, créateur autorisé. Seuil : quarante-huit heures. Le détail reste un
  -- texte fixe (règle 6) : la date du dernier battement n'est pas rendue.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.moteur_documentaire_etat m where m.site = p_site),
             exists (select 1 from public.moteur_documentaire_etat m where m.site = p_site
                                                                    and m.dernier_battement >= now() - interval '48 hours')
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'import_worker_ocr'; theme := 'Imports'; classe := 'bloquant';
  etat := case when v_a is null then 'inconnu' when v_b then 'fait'
               when v_a then 'partiel'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_b then 'Worker OCR actif depuis moins de deux jours'
                 when v_a then 'Dernier signe de vie il y a plus de deux jours'
                 when v_gestion or v_createur then 'Aucun signe de vie du worker OCR'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Classeur des recettes : l'identifiant se lit, le partage non.
  v_a := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.station_config c
                      where c.site = p_site and c.google_sheet_id is not null) into v_a;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null;
    end;
  end if;
  cle := 'import_sheets'; theme := 'Imports'; classe := 'optionnel';
  etat := case when v_a is null or v_a then 'inconnu'
               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;
  detail := case when v_a then 'Classeur renseigné, partage : à vérifier par le créateur'
                 when v_a is null then 'Partage du classeur : à vérifier par le créateur'
                 when v_gestion or v_createur then 'Classeur des recettes non renseigné'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Automatismes
  -- Geste 11 : fériés et vacances.
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'ferie'),
             exists (select 1 from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'vacances')
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'calendrier_site'; theme := 'Automatismes'; classe := 'dégradé';
  etat := case when v_a is null then 'inconnu' when v_a and v_b then 'fait'
               when v_a or v_b then 'partiel'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a and v_b then 'Fériés et vacances présents'
                 when v_a or v_b then 'Fériés ou vacances manquants'
                 when v_gestion then 'Fériés et vacances à charger'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- Workflows de calendrier (Guardian 7829573878) : dégradé, sans effet sur prete. On lit la donnée
  -- qu'ils produisent, les lignes inventaire_calendrier_site du site, par type : 'ferie' et 'vacances'
  -- (contrainte de 20260819022828, ligne 66 ; écrites par outils/calendrier-site-cli.js).
  v_a := null; v_b := null;
  if v_site_lisible then
    begin
      select exists (select 1 from public.inventaire_calendrier_site w where w.site = p_site and w.type = 'ferie'),
             exists (select 1 from public.inventaire_calendrier_site w where w.site = p_site and w.type = 'vacances')
        into v_a, v_b;
    exception when insufficient_privilege or undefined_table or undefined_column then
      v_a := null; v_b := null;
    end;
  end if;
  cle := 'calendrier_workflows'; theme := 'Automatismes'; classe := 'dégradé';
  etat := case when v_a is null then 'inconnu' when v_a and v_b then 'fait'
               when v_a then 'partiel' when v_b then 'partiel'
               when v_gestion then 'a_faire' else 'inconnu' end;
  detail := case when v_a is null then 'Lecture impossible pour ce compte'
                 when v_a and v_b then 'Fériés et vacances chargés par les workflows'
                 when v_a then 'Vacances absentes : workflow des vacances à vérifier'
                 when v_b then 'Fériés absents : workflow des fériés à vérifier'
                 when v_gestion then 'Aucun férié ni vacances : workflows à lancer'
                 else 'Absence non concluante pour ce compte' end;
  v_l := v_l || array[[cle, theme, classe, etat, detail]];

  -- ===================================================================== Synthèse
  -- Calculée ici, sur les lignes déjà établies (aucune table relue) : la page ne compte rien.
  -- compte : élément bloquant ou dégradé, hors acces_site. Les optionnels sont hors compte.
  -- groupe : 0 acces_site, 1 bloquant non fait, 2 dégradé non fait, 3 fait, 4 optionnel.
  return query
  with l as (
    select v_l[g.i][1] as k, v_l[g.i][2] as t, v_l[g.i][3] as c, v_l[g.i][4] as e,
           v_l[g.i][5] as d, g.i as o
      from generate_subscripts(v_l, 1) as g(i)
  ), x as (
    select l.*,
           (l.k <> 'acces_site' and l.c in ('bloquant', 'dégradé')) as compte,
           case when l.k = 'acces_site' then 0
                when l.c = 'optionnel' then 4
                when l.e = 'fait' then 3
                when l.c = 'bloquant' then 1
                else 2 end as groupe
      from l
  ), y as (
    select x.*,
           count(*) filter (where x.compte and x.e = 'fait') over () as s_fait,
           count(*) filter (where x.compte) over () as s_total,
           count(*) filter (where x.compte and x.c = 'bloquant' and x.e in ('a_faire', 'partiel')) over () as s_restants,
           count(*) filter (where x.compte and x.c = 'bloquant' and x.e = 'inconnu') over () as s_inconnus,
           bool_or(x.k = 'acces_site' and x.e = 'fait') over () as s_lisible
      from x
  )
  select y.k, y.t, y.c, y.e, y.d,
         (row_number() over (order by y.groupe, y.o) - 1)::integer,
         (count(*) filter (where y.compte and y.e = 'fait') over (partition by y.t))::integer,
         (count(*) filter (where y.compte) over (partition by y.t))::integer,
         y.s_fait::integer, y.s_total::integer, y.s_restants::integer, y.s_inconnus::integer,
         (y.s_lisible and y.s_total > 0 and y.s_restants = 0 and y.s_inconnus = 0)
    from y
   order by y.groupe, y.o;
end;
$fn$;

comment on function public.mise_en_route_etat(text) is
  'MULTISITE-C1 : état de mise en route d''un site, une ligne par élément (clé, thème, classe, état, détail), une ligne réservée acces_site, le rang d''affichage et la synthèse (n_fait, n_total, n_bloquants_restants, n_inconnus_bloquants, prete). Lecture seule, SECURITY INVOKER : la RLS de l''appelant filtre. Un élément illisible rend inconnu, jamais a_faire. Les optionnels sont hors compte ; un bloquant inconnu empêche prete.';

-- Droits. revoke from anon seul ne ferme pas l'accès hérité de public : les deux sont nécessaires.
-- Les default privileges du projet accordent aussi EXECUTE à anon sur toute fonction nouvelle :
-- le revoke explicite d'anon le retire. Aucun grant n'est ajouté à service_role.
revoke all on function public.mise_en_route_etat(text) from public;
revoke all on function public.mise_en_route_etat(text) from anon;
grant execute on function public.mise_en_route_etat(text) to authenticated;
