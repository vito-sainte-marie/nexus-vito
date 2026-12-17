-- =====================================================================================================
-- MULTISITE-TRINITE, lot a1 + a2 + a6 : fermer les lectures et appels qui traversent les sites
-- (GO Test du gérant, Guardian 7812341008). Une migration, une épreuve :
-- test_multisite_a1_a2_a6_20261217.js.
--
-- a1 (E1) Bucket `preuves-missions` (storage.objects).
--    Retire les deux politiques larges `select_preuves_missions` et `upload_preuves_missions`
--    (bucket seul, sans dossier) : tout compte connecté lisait et déposait dans le dossier de
--    n'importe quel employé, de n'importe quel site. Restent les politiques par dossier
--    `lecture_preuve_propre_dossier` et `upload_preuve_propre_dossier` (dossier = auth.uid()).
--    Ajoute une lecture manager/gérant limitée aux dossiers des employés de SON site.
--    Audit du code avant retrait : les quatre écrivains (Pointage, Produits, Missions, réception
--    carburant) déposent sous `<employee.id>/…`, et employee.id = auth.uid() (nexus-auth.js).
--    Aucun list(), getPublicUrl() ni download() sur ce bucket ; aucune fonction Edge ni worker.
--    Les écrans qui montrent la photo d'un autre employé lisent une URL signée déjà stockée
--    (pointages.photo_url, preuve de mission, justificatif de réception) : une URL signée ne
--    repasse pas par la RLS, ces écrans continuent de fonctionner.
--
-- a2 (E3) `role_changes` : la lecture manager/gérant se limite aux employés de son site ; chacun
--    garde la lecture de ses propres lignes. La politique passe de `public` à `authenticated`.
--    (E4) `nexus_stock_reappro_config` : `using (true)` remplacé par le site du compte, plus la
--    lecture créateur des sites dont l'accès est autorisé (même prédicat que station_config,
--    sinon un créateur en consultation lirait une configuration absente, donc « inactive »).
--    Aucune politique d'écriture n'existe sur cette table : seuls service_role et postgres y
--    écrivent (amorçage de 20260831114705). Aucun écran n'y écrit.
--
-- a6 (E5) `source_planning_applicable` et `fdj_date_metier` appellent `nexus_site_autorise`,
--    de façon CONDITIONNELLE : seulement si un compte est authentifié (auth.uid() non nul).
--    Pourquoi conditionnelle : `nexus_site_autorise` lève 42501 sans compte ; or ces deux
--    fonctions sont aussi appelées sans JWT (service_role, outils de recette en postgres,
--    outils/epreuve-bascule-source-planning.sql). Les appelants avec compte passent tous le
--    site du compte :
--      - fdj_date_metier : fdj_ouvrir_quart (20261005180000), avec shifts.site_id de la prise
--        de poste de l'appelant, que nexus_site_de_reference force au site du compte ;
--      - source_planning_applicable : vue v_planning_officiel (security_invoker, la RLS de
--        planning_shifts ne laisse passer que le site du compte avant le prédicat, qui n'est pas
--        leakproof), déclencheurs de planning_source_periodes et de station_config (politiques
--        d'écriture limitées au site du compte), fonctions de bascule (20260919280000 et 20260920140000),
--        écran Paramètres Station (rpc avec le site consulté ; créateur admis par la garde si
--        l'accès au site est autorisé, comme la lecture de station_config).
--    (E7) `est_pompiste_du_jour` et `est_receptionniste_livraison_du_jour` : EXECUTE retiré à
--    anon ET à public (revoke from anon seul ne ferme rien si l'accès vient de public),
--    rendu explicitement à authenticated et service_role. Aucune page non connectée ne les
--    appelle (seul appel front : Relevés Piste, après nexusRequireAuth). Effet de bord : les
--    politiques d'écriture carburant qui les appellent sont déclarées sans `to` (donc aussi pour
--    anon) ; une écriture anonyme, déjà refusée, échouera par une erreur de droit au lieu de ne
--    toucher aucune ligne.
--
-- Données : aucune ligne touchée. Idempotente : drop if exists / create or replace / revoke.
-- Ordre : Test d'abord (Guardian applique et mesure), Production sur un GO distinct du gérant.
-- Retour arrière : recréer les deux politiques larges (20260731172849 l.230-265), recréer
-- reappro_config_select_authenticated using (true), l'ancienne select_role_changes
-- (20260728140338), et les deux corps sans garde (20260919180000, 20260916220000).
-- =====================================================================================================

begin;
set local lock_timeout = '5s';

-- -----------------------------------------------------------------------------------------------------
-- Aide : l'employé désigné (identifiant texte, nom de dossier) appartient-il au site du compte ?
-- SECURITY DEFINER pour ne pas dépendre de la RLS de `employees` à l'intérieur d'une politique.
-- -----------------------------------------------------------------------------------------------------
create or replace function public.nexus_employe_du_meme_site(p_employee text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_employee is not null
     and public.current_employee_site_id() is not null
     and exists (
       select 1 from public.employees e
        where e.id::text = p_employee
          and e.site_id = public.current_employee_site_id()
     );
$$;

comment on function public.nexus_employe_du_meme_site(text) is
  'MULTISITE a1/a2 : vrai si l''employé (identifiant texte) est du site du compte appelant.';

revoke all on function public.nexus_employe_du_meme_site(text) from public;
revoke all on function public.nexus_employe_du_meme_site(text) from anon;
grant execute on function public.nexus_employe_du_meme_site(text) to authenticated;
grant execute on function public.nexus_employe_du_meme_site(text) to service_role;

-- -----------------------------------------------------------------------------------------------------
-- a1 (E1) : bucket preuves-missions
-- -----------------------------------------------------------------------------------------------------
drop policy if exists "select_preuves_missions" on storage.objects;
drop policy if exists "upload_preuves_missions" on storage.objects;

drop policy if exists "lecture_preuves_missions_manager_meme_site" on storage.objects;
create policy "lecture_preuves_missions_manager_meme_site" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'preuves-missions'
    and (select public.current_employee_role()) in ('manager', 'gerant')
    and public.nexus_employe_du_meme_site((storage.foldername(name))[1])
  );

-- -----------------------------------------------------------------------------------------------------
-- a2 (E3) : role_changes
-- -----------------------------------------------------------------------------------------------------
drop policy if exists select_role_changes on public.role_changes;
create policy select_role_changes on public.role_changes
  for select to authenticated
  using (
    employee_id = (select auth.uid())
    or (
      (select public.current_employee_role()) in ('manager', 'gerant')
      and public.nexus_employe_du_meme_site(employee_id::text)
    )
  );

-- -----------------------------------------------------------------------------------------------------
-- a2 (E4) : nexus_stock_reappro_config
-- -----------------------------------------------------------------------------------------------------
drop policy if exists reappro_config_select_authenticated on public.nexus_stock_reappro_config;
drop policy if exists reappro_config_select_site on public.nexus_stock_reappro_config;
create policy reappro_config_select_site on public.nexus_stock_reappro_config
  for select to authenticated
  using (
    site = (select public.current_employee_site_id())
    or (
      (select public.je_suis_createur())
      and exists (
        select 1 from public.sites s
         where s.site_id = nexus_stock_reappro_config.site
           and s.acces_createur_autorise = true
      )
    )
  );

-- -----------------------------------------------------------------------------------------------------
-- a6 (E5) : garde de site conditionnelle
-- -----------------------------------------------------------------------------------------------------
create or replace function public.source_planning_applicable(p_site text, p_date date)
  returns text
  language plpgsql
  stable
  security definer
  set search_path to 'public'
as $fn$
begin
  -- Garde conditionnelle : un compte authentifié ne lit que son site (ou un site autorisé au
  -- créateur). Sans compte (service_role, postgres), la résolution reste ouverte.
  if auth.uid() is not null then
    perform public.nexus_site_autorise(p_site);
  end if;

  return coalesce(
    (
      select p.source
        from public.planning_source_periodes p
       where p.site = p_site
         and p.date_effet <= p_date
       order by p.date_effet desc
       limit 1
    ),
    'nexus'
  );
end;
$fn$;

revoke all on function public.source_planning_applicable(text, date) from public;
revoke all on function public.source_planning_applicable(text, date) from anon;
grant execute on function public.source_planning_applicable(text, date) to authenticated;
grant execute on function public.source_planning_applicable(text, date) to service_role;

create or replace function public.fdj_date_metier(p_site text, p_instant timestamptz)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $fn$
begin
  -- Garde conditionnelle, même règle que source_planning_applicable.
  if auth.uid() is not null then
    perform public.nexus_site_autorise(p_site);
  end if;

  return (p_instant at time zone coalesce(
            (select sc.fuseau_horaire from public.station_config sc where sc.site = p_site),
            (select s.timezone        from public.sites s          where s.site_id = p_site),
            'UTC'
          ))::date;
end;
$fn$;

revoke all on function public.fdj_date_metier(text, timestamptz) from public;
revoke all on function public.fdj_date_metier(text, timestamptz) from anon;
grant execute on function public.fdj_date_metier(text, timestamptz) to authenticated;
grant execute on function public.fdj_date_metier(text, timestamptz) to service_role;

-- -----------------------------------------------------------------------------------------------------
-- a6 (E7) : plus d'EXECUTE anonyme sur les deux prédicats de rôle du jour
-- -----------------------------------------------------------------------------------------------------
revoke execute on function public.est_pompiste_du_jour(text) from public;
revoke execute on function public.est_pompiste_du_jour(text) from anon;
grant execute on function public.est_pompiste_du_jour(text) to authenticated;
grant execute on function public.est_pompiste_du_jour(text) to service_role;

revoke execute on function public.est_receptionniste_livraison_du_jour(text, date) from public;
revoke execute on function public.est_receptionniste_livraison_du_jour(text, date) from anon;
grant execute on function public.est_receptionniste_livraison_du_jour(text, date) to authenticated;
grant execute on function public.est_receptionniste_livraison_du_jour(text, date) to service_role;

commit;
