-- S2-BOUTIQUE, migration M1 : le résultat de station du moteur « produits ».
-- Fiche : #409, commentaire 7380620294 (acceptée) ; arbitrages du gérant relayés par Guardian le 03/12/2026 (7381961924) :
--   A1 la carte lit le mois le plus récent mesuré, en partiel s'il l'est ; B1 le lot publie d'abord le résultat de station,
--   les lignes par référence restent limitées au périmètre inscrit ; D pas de repli sur le calcul navigateur.
-- Test seulement : rien n'est appliqué en Production sans un GO distinct du gérant.
--
-- Contenu, en quatre parties nommées :
--   A. produits_nature_ligne : nature d'une ligne, avec la règle « nom en double : aucune déclaration par le nom »
--      que margeDirectrice applique et que produits_nature_de (par référence) ne porte pas.
--   B. produits_mesurer_station : même calcul que NexusProduitsMesure.margeDirectrice, sommé sur les lignes commerciales
--      du mois civil, publié sous la dimension « @station » (aucun article ne peut porter ce nom : produits_norm_nom
--      ne fabrique pas d'arobase en tête, et la dimension d'une référence est son nom).
--   C. Demande de recalcul : produits_empreinte_etat, produits_demander_si_change, trigger d'import élargi à tous les
--      mois touchés (plus seulement les références du périmètre), produits_traiter publie station + périmètre.
--   D. Rattrapage : une demande par (site, mois) qui a déjà des imports contenus dans le mois. Il ne PLANIFIE rien : en
--      Production, le job produits-traiter existant (chaque minute) traitera ces demandes aussitôt.
--
-- Règles reprises telles quelles (audit § 2) : ACOMPTE et libellé daté hors commerce ; une ligne négative sans nature est
-- signalée « à qualifier », jamais exclue en silence ; marge = estimation au PMP, jamais certifiée ; mois civil ; un mois
-- couvert à moins de 100 % par des imports contenus est partiel et jamais clos ; deux imports contenus qui se chevauchent :
-- aucune somme. Aucun droit élargi : écriture service_role seulement, la lecture réservée aux managers et au gérant est
-- celle de S2, portée par le moteur (la dimension « @station » est lue comme le reste).

-- =====================================================================================================
-- A. NATURE D'UNE LIGNE, AVEC LA RÈGLE DU NOM EN DOUBLE
-- =====================================================================================================
-- Même ordre que produits_nature_de : déclaration active du gérant > ACOMPTE > libellé daté > null.
-- Différence voulue (parité avec trouverDeclaration du navigateur) : la déclaration par le NOM n'est appliquée que si
-- le nom normalisé est unique dans l'import (p_nom_unique) ; la déclaration par code-barres l'est toujours.
create or replace function public.produits_nature_ligne(p_site text, p_article text, p_code text, p_nom_unique boolean)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_nom text := public.produits_norm_nom(p_article);
  v_decl text;
  v_reste text;
  v_prefixe constant text := '^\s*[0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{2,4}\s*[-:]?\s*';
  v_acompte boolean;
begin
  select n.nature into v_decl
    from public.produits_nature_reference n
   where n.site = p_site and n.annule_le is null
     and n.nature in ('produit_commercial','service_commercial','operation_caisse','a_identifier')
     and not exists (select 1 from public.produits_nature_reference r where r.remplace_id = n.id and r.annule_le is null)
     and ((n.code_barres is not null and p_code is not null and btrim(n.code_barres) = btrim(p_code))
          or (coalesce(p_nom_unique, false) and public.produits_norm_nom(n.article) = v_nom and v_nom <> ''))
   order by (n.code_barres is not null and p_code is not null and btrim(n.code_barres) = btrim(p_code)) desc,
            (n.code_barres is null) desc, n.declare_le desc
   limit 1;
  if v_decl is not null then return v_decl; end if;

  v_reste := upper(btrim(regexp_replace(v_nom, v_prefixe, '')));
  v_acompte := v_reste = 'ACOMPTE' or v_reste ~ '^ACOMPTE([^[:alnum:]_]|$)';
  if v_acompte then return 'operation_caisse'; end if;
  if v_nom ~ v_prefixe and regexp_replace(v_nom, v_prefixe, '') ~ '[[:alnum:]]' then
    return 'demarque_perime_casse';
  end if;
  return null;
end;
$$;

-- =====================================================================================================
-- B. RÉSULTAT DE STATION
-- =====================================================================================================
create or replace function public.produits_ligne_resultat(p_ind text, p_dim text, p_val numeric, p_unite text, p_etat text)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object('indicateur', p_ind, 'dimension', p_dim, 'unite', p_unite,
    'valeur', case when p_etat = 'non_mesure' then null else p_val end,
    'etat', case when p_val is null then 'non_mesure' else p_etat end)
$$;

create or replace function public.produits_mesurer_station(p_site text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_debut date := public.resultats_periode_debut(p_periode);
  v_fin date := public.resultats_periode_fin(p_periode);
  v_dim constant text := '@station';
  r record;
  v_total int := 0;
  v_n int := 0; v_ca numeric := 0; v_n_ca int := 0;
  v_marge numeric := 0; v_n_marge int := 0; v_ca_marge numeric := 0; v_sans_marge int := 0;
  v_neg int := 0;
  v_caisse_n int := 0; v_caisse_ca numeric := 0;
  v_dem_n int := 0; v_dem_ca numeric := 0; v_dem_cout numeric := 0; v_dem_n_cout int := 0;
  v_jours int; v_couv int; v_chev int;
  v_calc boolean; v_et text; v_lines jsonb;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer_station : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;

  v_jours := v_fin - v_debut;
  v_couv := public.produits_jours_couverts(p_site, p_periode);
  v_chev := public.produits_chevauchements(p_site, p_periode);

  -- Une déclaration par le nom ne s'applique que si le nom est unique DANS L'IMPORT (même période d'import), comme
  -- indexerParNom le fait côté navigateur, qui reçoit une période d'import à la fois.
  for r in
    with lignes as (
      select p.*, public.produits_norm_nom(p.article) as nom
        from public.products p
       where p.site = p_site and p.periode_debut >= v_debut and p.periode_fin < v_fin
    ), nb as (
      select periode_debut, periode_fin, nom, count(*) as c from lignes group by periode_debut, periode_fin, nom
    )
    select l.*, public.produits_nature_ligne(l.site, l.article, l.code_barres, (nb.c = 1 and l.nom <> '')) as nature_ligne
      from lignes l
      join nb on nb.periode_debut = l.periode_debut and nb.periode_fin = l.periode_fin and nb.nom = l.nom
  loop
    v_total := v_total + 1;
    if r.nature_ligne = 'demarque_perime_casse' then
      v_dem_n := v_dem_n + 1; v_dem_ca := v_dem_ca + coalesce(r.ca, 0);
      if r.quantite is not null and r.prix_achat is not null then
        v_dem_n_cout := v_dem_n_cout + 1; v_dem_cout := v_dem_cout + public.produits_arrondi(abs(r.quantite) * r.prix_achat);
      end if;
    elsif r.nature_ligne = 'operation_caisse' then
      v_caisse_n := v_caisse_n + 1; v_caisse_ca := v_caisse_ca + coalesce(r.ca, 0);
    else
      v_n := v_n + 1;
      if r.ca is not null then v_ca := v_ca + r.ca; v_n_ca := v_n_ca + 1; end if;
      if r.marge is not null then
        v_marge := v_marge + r.marge; v_n_marge := v_n_marge + 1;
        if r.ca is not null then v_ca_marge := v_ca_marge + r.ca; end if;
      else
        v_sans_marge := v_sans_marge + 1;
      end if;
      -- Ligne négative sans aucune nature : à qualifier, jamais exclue en silence.
      if ((r.ca is not null and r.ca < 0) or (r.quantite is not null and r.quantite < 0)) and r.nature_ligne is null then
        v_neg := v_neg + 1;
      end if;
    end if;
  end loop;

  v_calc := v_n_marge > 0 and v_ca_marge > 0;
  v_et := case when v_sans_marge > 0 then 'partiel' else 'mesure' end;

  -- Sans aucune ligne dans le mois : tout est non_mesure et sans valeur (jamais zéro par défaut). Un zéro connu reste zéro.
  v_lines := jsonb_build_array(
    public.produits_ligne_resultat('marge_estimee_pmp', v_dim,
      case when v_total > 0 and v_calc then public.produits_arrondi(v_marge) end, '€', v_et),
    public.produits_ligne_resultat('ca_commercial_ht', v_dim,
      case when v_total > 0 and v_n_ca > 0 then public.produits_arrondi(v_ca) end, '€', 'mesure'),
    public.produits_ligne_resultat('taux_marge', v_dim,
      case when v_total > 0 and v_calc then public.produits_arrondi(v_marge / v_ca_marge * 100) end, '%', v_et),
    public.produits_ligne_resultat('couverture_marge', v_dim,
      case when v_total > 0 and v_n_ca > 0 and v_ca > 0 then public.produits_arrondi(v_ca_marge / v_ca * 100) end, '%', 'mesure'),
    public.produits_ligne_resultat('lignes_commerciales', v_dim, case when v_total > 0 then v_n::numeric end, 'lignes', 'mesure'),
    public.produits_ligne_resultat('lignes_sans_marge', v_dim, case when v_total > 0 then v_sans_marge::numeric end, 'lignes', 'mesure'),
    public.produits_ligne_resultat('lignes_a_qualifier', v_dim, case when v_total > 0 then v_neg::numeric end, 'lignes', 'mesure'),
    public.produits_ligne_resultat('operations_caisse_lignes', v_dim, case when v_total > 0 then v_caisse_n::numeric end, 'lignes', 'mesure'),
    public.produits_ligne_resultat('operations_caisse_ca', v_dim, case when v_total > 0 then public.produits_arrondi(v_caisse_ca) end, '€', 'mesure'),
    public.produits_ligne_resultat('demarques_lignes', v_dim, case when v_total > 0 then v_dem_n::numeric end, 'lignes', 'mesure'),
    public.produits_ligne_resultat('demarques_ca', v_dim, case when v_total > 0 then public.produits_arrondi(v_dem_ca) end, '€', 'mesure'),
    public.produits_ligne_resultat('demarques_perte_cout', v_dim,
      case when v_total > 0 and v_dem_n_cout > 0 then public.produits_arrondi(v_dem_cout) end, '€',
      case when v_dem_n_cout < v_dem_n then 'partiel' else 'mesure' end));

  -- Un mois couvert à moins de 100 % par des imports contenus dans le mois n'est jamais « mesure » (S2.1).
  if v_couv < v_jours then
    select jsonb_agg(case when e->>'etat' = 'mesure' then jsonb_set(e, '{etat}', '"partiel"') else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  -- Imports contenus qui se chevauchent : aucune somme (elle compterait deux fois).
  if v_chev > 0 then
    select jsonb_agg(jsonb_set(jsonb_set(e, '{etat}', '"non_mesure"'), '{valeur}', 'null'::jsonb) order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  v_lines := v_lines || jsonb_build_array(
    jsonb_build_object('indicateur', 'chevauchements_imports', 'dimension', v_dim, 'unite', 'paires',
      'valeur', v_chev, 'etat', case when v_chev > 0 then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'jours_couverts', 'dimension', v_dim, 'unite', 'jours',
      'valeur', case when v_couv > 0 then v_couv end, 'etat', case when v_couv > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'jours_du_mois', 'dimension', v_dim, 'unite', 'jours',
      'valeur', v_jours, 'etat', 'mesure'));
  return v_lines;
end;
$$;

-- =====================================================================================================
-- C. DEMANDE DE RECALCUL
-- =====================================================================================================
-- Empreinte de l'état d'un mois : lignes d'import contenues dans le mois, natures du site, périmètre. Ce qui change le
-- résultat change l'empreinte ; ce qui ne le change pas (un import à cheval, un doublon identique) la laisse intacte.
create or replace function public.produits_empreinte_etat(p_site text, p_periode text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select md5(
    coalesce((select string_agg(l.t, E'\n' order by l.t)
                from (select concat_ws('|', p.periode_debut, p.periode_fin, p.categorie, p.article, p.code_barres,
                                       p.quantite, p.prix_achat, p.prix_vente, p.tva, p.ca, p.marge) as t
                        from public.products p
                       where p.site = p_site
                         and p.periode_debut >= public.resultats_periode_debut(p_periode)
                         and p.periode_fin < public.resultats_periode_fin(p_periode)) l), '')
    || '#' ||
    coalesce((select string_agg(concat_ws('|', n.id, n.nature, n.article, n.code_barres, n.annule_le, n.remplace_id), E'\n' order by n.id)
                from public.produits_nature_reference n where n.site = p_site), '')
    || '#' ||
    coalesce((select string_agg(pr.article, '|' order by pr.article) from public.produits_perimetre pr where pr.site_id = p_site), ''))
$$;

-- Demande un recalcul du mois SEULEMENT si l'état a changé depuis le dernier résultat publié.
--  - état identique au dernier publié : rien à recalculer ; une tâche en attente créée entre-temps (par exemple par le
--    retrait d'un import remplacé à l'identique) n'a plus d'objet, elle est marquée obsolète ;
--  - une tâche active porte déjà cette empreinte : on la rend ;
--  - sinon une demande, dont la clé nomme l'empreinte ET le dernier résultat publié : deux sessions simultanées qui voient le
--    même état donnent la même clé (une seule tâche, une seule génération) ; un retour à un état déjà vu, après un résultat
--    publié entre-temps, donne une clé neuve (sinon le retrait suivi d'un ré-import identique ne recalculerait jamais).
create or replace function public.produits_demander_si_change(p_site text, p_periode text, p_cause text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_f text;
  v_pub_id uuid; v_pub_f text;
  v_act_id uuid; v_act_f text;
begin
  -- Un site sans fiche station ne peut porter ni tâche ni résultat (clé étrangère) : ses imports ne sont pas touchés.
  if p_site is null or not exists (select 1 from public.sites s where s.site_id = p_site) then return null; end if;
  v_f := public.produits_empreinte_etat(p_site, p_periode);
  select t.id, t.empreinte_entrees into v_pub_id, v_pub_f from public.resultats_taches t
   where t.site_id = p_site and t.moteur = 'produits' and t.periode = p_periode and t.statut = 'publiee'
   order by t.generation desc limit 1;
  select t.id, t.empreinte_entrees into v_act_id, v_act_f from public.resultats_taches t
   where t.site_id = p_site and t.moteur = 'produits' and t.periode = p_periode and t.statut in ('attente', 'en_cours')
   order by t.generation desc limit 1;
  -- Aucun résultat publié et aucune ligne contenue dans le mois (par exemple un import à cheval) : rien à calculer.
  if v_pub_f is null and not exists (
       select 1 from public.products p
        where p.site = p_site and p.periode_debut >= public.resultats_periode_debut(p_periode)
          and p.periode_fin < public.resultats_periode_fin(p_periode)) then
    return null;
  end if;
  if v_pub_f = v_f then
    if v_act_id is not null then
      update public.resultats_taches set statut = 'obsolete', maj_le = now() where id = v_act_id and statut = 'attente';
    end if;
    return null;
  end if;
  if v_act_id is not null and v_act_f = v_f then return v_act_id; end if;
  return public.resultats_demander(p_site, 'produits', 'produits-s2-boutique', p_periode, p_cause, v_f,
    p_site || '|' || p_periode || '|' || p_cause || '|' || v_f || '|' || coalesce(v_pub_id::text, 'aucun'));
end;
$$;

-- Le trigger d'import ne se limite plus aux références du périmètre : le résultat de station concerne tout mois touché.
-- Il ne calcule rien, il met en file. Une demande en échec ne doit JAMAIS faire échouer l'import : elle est journalisée.
create or replace function public.produits_trigger_import()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  for r in
    select distinct n.site as site, to_char(n.periode_debut, 'YYYY-MM') as periode
      from nouvelles n where n.site is not null and n.periode_debut is not null
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'import');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'import ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
  return null;
end;
$$;

-- Exécuteur : réserve, calcule, publie. Station + références du périmètre. Même clôture que S2.1.
create or replace function public.produits_traiter(p_max int default 50)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_res jsonb; v_tz text; v_close boolean; v_pub jsonb;
  v_ok int := 0; v_ko int := 0; i int := 0;
begin
  while i < greatest(coalesce(p_max, 1), 1) loop
    i := i + 1;
    v_res := public.resultats_reserver('produits');
    exit when v_res is null;
    begin
      select coalesce(timezone, 'UTC') into v_tz from public.sites where site_id = v_res->>'site_id';
      -- Un mois n'est constaté que s'il est terminé ET entièrement couvert par des imports contenus dans le mois.
      v_close := (public.resultats_periode_fin(v_res->>'periode')::timestamp at time zone coalesce(v_tz, 'UTC')) <= now()
                 and public.produits_jours_couverts(v_res->>'site_id', v_res->>'periode')
                     >= public.resultats_periode_fin(v_res->>'periode') - public.resultats_periode_debut(v_res->>'periode')
                 and public.produits_chevauchements(v_res->>'site_id', v_res->>'periode') = 0;
      if public.produits_chevauchements(v_res->>'site_id', v_res->>'periode') > 0 then
        insert into public.resultats_incidents (site_id, tache_id, type, detail)
        values (v_res->>'site_id', (v_res->>'tache_id')::uuid, 'chevauchement d''imports',
                'mois ' || (v_res->>'periode') || ' : imports contenus qui se chevauchent, aucune somme publiée');
      end if;
      v_pub := public.resultats_publier(
        (v_res->>'tache_id')::uuid, (v_res->>'jeton')::uuid,
        (select coalesce(jsonb_agg(x.ligne), '[]'::jsonb) from (
           select e.ligne
             from public.produits_perimetre pr,
                  lateral jsonb_array_elements(public.produits_mesurer(pr.site_id, pr.article, v_res->>'periode')) as e(ligne)
            where pr.site_id = v_res->>'site_id'
           union all
           select s.ligne
             from jsonb_array_elements(public.produits_mesurer_station(v_res->>'site_id', v_res->>'periode')) as s(ligne)) x),
        '{}'::uuid[], v_close);
      v_ok := v_ok + 1;
    exception when others then
      perform public.resultats_echouer((v_res->>'tache_id')::uuid, (v_res->>'jeton')::uuid, sqlerrm);
      v_ko := v_ko + 1;
    end;
  end loop;
  return jsonb_build_object('publiees', v_ok, 'echecs', v_ko);
end;
$$;

-- =====================================================================================================
-- E. CORRECTIF DE S2.1 : une ligne non_mesure ne porte jamais de valeur
-- =====================================================================================================
-- produits_mesurer (S2.1) publiait jours_couverts = 0 avec l'état non_mesure ; resultats_lignes refuse cette ligne
-- (check : etat <> 'non_mesure' ou valeur nulle). Le cas se présente dès qu'un mois publié n'a plus aucune donnée
-- contenue (retrait d'un import) et que le périmètre n'est pas vide : la publication échouait. Une seule expression change :
-- la valeur de jours_couverts est nulle quand aucun jour n'est couvert. Le reste du corps est celui de S2.1.
create or replace function public.produits_mesurer(p_site text, p_article text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_debut date := public.resultats_periode_debut(p_periode);
  v_fin date := public.resultats_periode_fin(p_periode);
  v_nom text := public.produits_norm_nom(p_article);
  r record;
  v_conf record;
  v_et record;
  v_n int := 0; v_n_cout int := 0; v_n_marge int := 0;
  v_qte numeric := 0; v_ca numeric := 0; v_cout numeric := 0; v_marge numeric := 0;
  v_ca_marge numeric := 0; v_ca_cout numeric := 0;
  v_tva_incoh boolean := false; v_tva_conf boolean := false; v_taux numeric;
  v_out jsonb := '[]'::jsonb;
  v_lines jsonb;
  v_jours int; v_couv int; v_chev int;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;

  v_jours := v_fin - v_debut;
  v_couv := public.produits_jours_couverts(p_site, p_periode);
  v_chev := public.produits_chevauchements(p_site, p_periode);

  for r in
    with lignes as (
      select p.*, public.produits_nature_de(p.site, p.article, p.code_barres) as nature
        from public.products p
       where p.site = p_site and p.periode_debut >= v_debut and p.periode_fin < v_fin
    )
    select l.*,
           exists (select 1 from lignes o
                    where o.id <> l.id
                      and coalesce(o.categorie, '') = coalesce(l.categorie, '')
                      and o.tva > 0
                      and coalesce(o.nature, '') not in ('operation_caisse', 'demarque_perime_casse')) as rayon_taxe
      from lignes l
     where public.produits_norm_nom(l.article) = v_nom
       and coalesce(l.nature, '') not in ('operation_caisse', 'demarque_perime_casse')
  loop
    v_n := v_n + 1;
    v_qte := v_qte + coalesce(r.quantite, 0);
    v_ca := v_ca + coalesce(r.ca, 0);
    if r.prix_achat is not null and r.quantite is not null then
      v_n_cout := v_n_cout + 1; v_cout := v_cout + r.quantite * r.prix_achat; v_ca_cout := v_ca_cout + coalesce(r.ca, 0);
    end if;
    if r.marge is not null then
      v_n_marge := v_n_marge + 1; v_marge := v_marge + r.marge; v_ca_marge := v_ca_marge + coalesce(r.ca, 0);
    end if;
    select * into v_conf from public.produits_confirmation_tva(r.site, r.article, r.code_barres, r.categorie);
    select * into v_et from public.produits_etat_tva(r.tva, r.rayon_taxe, v_conf.taux, v_conf.confirme_le, r.periode_fin);
    if v_et.etat = 'incoherente' then v_tva_incoh := true;
    else
      v_taux := v_et.taux;
      if v_et.etat = 'confirmee' then v_tva_conf := true; end if;
    end if;
  end loop;

  v_lines := jsonb_build_array(
    jsonb_build_object('indicateur', 'quantite_vendue', 'dimension', v_nom, 'unite', 'unités',
      'valeur', case when v_n > 0 then public.produits_arrondi(v_qte) end,
      'etat', case when v_n > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'ca_ht', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n > 0 then public.produits_arrondi(v_ca) end,
      'etat', case when v_n > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'cout_pmp', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n_cout > 0 then public.produits_arrondi(v_cout) end,
      'etat', case when v_n_cout = 0 then 'non_mesure' when v_n_cout < v_n then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'marge_estimee_pmp', 'dimension', v_nom, 'unite', '€',
      'valeur', case when v_n_marge > 0 and v_ca_marge > 0 then public.produits_arrondi(v_marge) end,
      'etat', case when v_n_marge = 0 or v_ca_marge <= 0 then 'non_mesure' when v_n_marge < v_n then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'tva_taux', 'dimension', v_nom,
      'unite', case when v_n = 0 then '%'
                    when v_tva_incoh then '%:incoherente'
                    when v_tva_conf then '%:confirmee' else '%:importee' end,
      'valeur', case when v_n > 0 and not v_tva_incoh then v_taux end,
      'etat', case when v_n > 0 and not v_tva_incoh and v_taux is not null then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'stock_unites', 'dimension', v_nom, 'unite', 'unités', 'valeur', null, 'etat', 'non_mesure'),
    jsonb_build_object('indicateur', 'couverture_jours', 'dimension', v_nom, 'unite', 'jours', 'valeur', null, 'etat', 'non_mesure'));
  -- Un mois couvert à moins de 100 % par des imports contenus dans le mois n'est jamais « mesure » : ses lignes
  -- mesurées passent en « partiel ». Aucune vente n'est répartie sur des jours sans donnée.
  if v_couv < v_jours then
    select jsonb_agg(case when e->>'etat' = 'mesure' then jsonb_set(e, '{etat}', '"partiel"') else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  -- Imports contenus qui se chevauchent : aucune somme (elle compterait deux fois), valeur nulle, état « non_mesure » (S1 interdit « partiel » sans valeur). Le mois reste « partiel » par la ligne chevauchements_imports.
  if v_chev > 0 then
    select jsonb_agg(case when e->>'indicateur' in ('quantite_vendue', 'ca_ht', 'cout_pmp', 'marge_estimee_pmp', 'tva_taux')
                          then jsonb_set(jsonb_set(e, '{etat}', '"non_mesure"'), '{valeur}', 'null'::jsonb) else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  v_lines := v_lines || jsonb_build_array(
    jsonb_build_object('indicateur', 'chevauchements_imports', 'dimension', v_nom, 'unite', 'paires',
      'valeur', v_chev, 'etat', case when v_chev > 0 then 'partiel' else 'mesure' end),
    jsonb_build_object('indicateur', 'jours_couverts', 'dimension', v_nom, 'unite', 'jours',
      'valeur', case when v_couv > 0 then v_couv end, 'etat', case when v_couv > 0 then 'mesure' else 'non_mesure' end),
    jsonb_build_object('indicateur', 'jours_du_mois', 'dimension', v_nom, 'unite', 'jours',
      'valeur', v_jours, 'etat', 'mesure'));
  return v_lines;
end;
$$;

-- =====================================================================================================
-- Droits : écriture service_role seulement, aucun droit à anon ni authenticated
-- =====================================================================================================
do $$
declare s text;
begin
  foreach s in array array[
    'produits_nature_ligne(text,text,text,boolean)', 'produits_ligne_resultat(text,text,numeric,text,text)',
    'produits_mesurer_station(text,text)', 'produits_empreinte_etat(text,text)',
    'produits_demander_si_change(text,text,text)', 'produits_trigger_import()', 'produits_traiter(int)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_mesurer_station(text,text) to service_role';
    execute 'grant execute on function public.produits_traiter(int) to service_role';
  end if;
end $$;

-- =====================================================================================================
-- D. RATTRAPAGE : une demande par (site, mois) qui a des imports contenus dans le mois
-- =====================================================================================================
-- Ne planifie rien, ne touche ni le périmètre ni les jobs. Idempotent : un mois dont le dernier résultat publié porte déjà
-- l'état courant n'est pas redemandé. Les résultats déjà publiés avant cette migration portent une empreinte d'une autre
-- forme : ils sont donc redemandés une fois, pour recevoir leurs lignes de station.
do $rattrapage$
declare r record;
begin
  for r in
    select distinct p.site as site, to_char(p.periode_debut, 'YYYY-MM') as periode
      from public.products p
     where p.site is not null and p.periode_debut is not null and p.periode_fin is not null
       and p.periode_fin < (date_trunc('month', p.periode_debut) + interval '1 month')::date
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'rattrapage');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'rattrapage ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
end $rattrapage$;
