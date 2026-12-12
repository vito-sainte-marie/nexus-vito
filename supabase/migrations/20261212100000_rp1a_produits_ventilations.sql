-- RP-1a, migration 1 : le moteur « produits » publie aussi la ventilation mensuelle du rapport de direction.
-- Fiche : #409, commentaire 7657516776 (RP-1) ; arbitrages et ordre du gérant relayés par Guardian (7657623023, 12/12/2026) :
--   « TVA par taux, catégories par mois civil, articles vendus : publie un résultat mensuel, par le socle des résultats
--   officiels existant, avec son épreuve. Pas de table parallèle. »
-- Test seulement : rien n'est appliqué en Production sans un GO distinct du gérant.
--
-- Contenu :
--   A. produits_mesurer_ventilations(site, période) : trois lectures du mois civil, sur les MÊMES lignes commerciales que
--      produits_mesurer_station (ni ACOMPTE, ni opération de caisse, ni démarque, périmés et casse) :
--        - ca_ht_par_taux_tva   dimension « tva:<taux> » (« tva:inconnu » si l'import n'a pas de taux), et la somme
--                               ca_ht_total_tva sous « @station » ;
--        - ca_ht_par_categorie  dimension « categorie:<libellé de l'import> » (libellé tel qu'importé, espaces normalisés,
--                               aucun regroupement inventé) ;
--        - articles_vendus      somme de la quantité vendue, sous « @station ».
--      Mêmes états que la station : mois couvert à moins de 100 % = « partiel » (jamais clos), imports qui se chevauchent =
--      aucune somme (« non_mesure », sans valeur). Aucune ligne n'est répartie au prorata.
--   B. produits_traiter publie ces lignes avec celles de la station et du périmètre.
--   C. produits_empreinte_etat porte un marqueur de version : les mois déjà publiés sont redemandés une fois et reçoivent
--      leurs lignes de ventilation (rattrapage idempotent, il ne PLANIFIE rien).
-- Droits inchangés : écriture service_role seulement ; la lecture réservée aux managers et au gérant est celle du moteur.

create or replace function public.produits_mesurer_ventilations(p_site text, p_periode text)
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
  v_couv int; v_chev int; v_jours int;
  v_lines jsonb := '[]'::jsonb;
  v_total_ca numeric; v_n_ca int; v_sans_tva int; v_sans_qte int;
  v_qte numeric; v_n_qte int; v_n int;
  v_rows jsonb;
  r record;
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer_ventilations : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;
  v_jours := v_fin - v_debut;
  v_couv := public.produits_jours_couverts(p_site, p_periode);
  v_chev := public.produits_chevauchements(p_site, p_periode);

  select coalesce(jsonb_agg(jsonb_build_object('tva', t.tva, 'categorie', t.cat, 'ca', t.ca, 'quantite', t.quantite)), '[]'::jsonb)
    into v_rows
    from (
      select l.tva, public.produits_norm_nom(l.categorie) as cat, l.ca, l.quantite,
             public.produits_nature_ligne(l.site, l.article, l.code_barres, (nb.c = 1 and l.nom <> '')) as nature
        from (
          select p.*, public.produits_norm_nom(p.article) as nom
            from public.products p
           where p.site = p_site and p.periode_debut >= v_debut and p.periode_fin < v_fin
        ) l
        join (
          select periode_debut, periode_fin, public.produits_norm_nom(article) as nom, count(*) as c
            from public.products
           where site = p_site and periode_debut >= v_debut and periode_fin < v_fin
           group by 1, 2, 3
        ) nb on nb.periode_debut = l.periode_debut and nb.periode_fin = l.periode_fin and nb.nom = l.nom
    ) t
   where t.nature is null or t.nature not in ('operation_caisse', 'demarque_perime_casse');

  select count(*), count(ca), coalesce(sum(ca), 0), count(*) filter (where ca is not null and tva is null),
         coalesce(sum(quantite), 0), count(quantite), count(*) filter (where quantite is null)
    into v_n, v_n_ca, v_total_ca, v_sans_tva, v_qte, v_n_qte, v_sans_qte
    from jsonb_to_recordset(v_rows) as x(tva numeric, categorie text, ca numeric, quantite numeric);

  -- CA HT par taux de TVA : une ligne par taux présent, plus « tva:inconnu » pour un CA sans taux.
  for r in
    select coalesce(to_char(tva, 'FM990.00'), 'inconnu') as taux, sum(ca) as ca
      from jsonb_to_recordset(v_rows) as x(tva numeric, categorie text, ca numeric, quantite numeric)
     where ca is not null group by tva order by tva nulls last
  loop
    v_lines := v_lines || jsonb_build_array(
      public.produits_ligne_resultat('ca_ht_par_taux_tva', 'tva:' || r.taux, public.produits_arrondi(r.ca), '€',
                                     case when r.taux = 'inconnu' then 'partiel' else 'mesure' end));
  end loop;
  v_lines := v_lines || jsonb_build_array(
    public.produits_ligne_resultat('ca_ht_total_tva', v_dim,
      case when v_n_ca > 0 then public.produits_arrondi(v_total_ca) end, '€', case when v_sans_tva > 0 then 'partiel' else 'mesure' end));

  -- CA HT par catégorie importée.
  for r in
    select categorie, sum(ca) as ca
      from jsonb_to_recordset(v_rows) as x(tva numeric, categorie text, ca numeric, quantite numeric)
     where ca is not null and categorie <> '' group by categorie order by categorie
  loop
    v_lines := v_lines || jsonb_build_array(
      public.produits_ligne_resultat('ca_ht_par_categorie', 'categorie:' || r.categorie, public.produits_arrondi(r.ca), '€', 'mesure'));
  end loop;
  v_lines := v_lines || jsonb_build_array(
    public.produits_ligne_resultat('ca_ht_sans_categorie', v_dim,
      case when v_n_ca > 0 then public.produits_arrondi((select coalesce(sum(y.ca), 0)
                                                         from jsonb_to_recordset(v_rows) as y(tva numeric, categorie text, ca numeric, quantite numeric)
                                                        where y.ca is not null and y.categorie = '')) end, '€', 'mesure'));

  -- Articles vendus : somme des quantités des lignes commerciales ; une quantité absente rend le total partiel.
  v_lines := v_lines || jsonb_build_array(
    public.produits_ligne_resultat('articles_vendus', v_dim,
      case when v_n_qte > 0 then v_qte end, 'articles', case when v_sans_qte > 0 then 'partiel' else 'mesure' end));

  -- Mois couvert à moins de 100 % : jamais « mesure ». Imports qui se chevauchent : aucune somme.
  if v_couv < v_jours then
    select jsonb_agg(case when e->>'etat' = 'mesure' then jsonb_set(e, '{etat}', '"partiel"') else e end order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  if v_chev > 0 then
    select jsonb_agg(jsonb_set(jsonb_set(e, '{etat}', '"non_mesure"'), '{valeur}', 'null'::jsonb) order by o)
      into v_lines from jsonb_array_elements(v_lines) with ordinality as t(e, o);
  end if;
  return v_lines;
end;
$$;

-- B. Exécuteur : station + périmètre + ventilations.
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
             from jsonb_array_elements(public.produits_mesurer_station(v_res->>'site_id', v_res->>'periode')) as s(ligne)
           union all
           select v.ligne
             from jsonb_array_elements(public.produits_mesurer_ventilations(v_res->>'site_id', v_res->>'periode')) as v(ligne)) x),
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

-- C. Marqueur de version dans l'empreinte : un mois déjà publié sans ventilation est redemandé une fois.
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
    coalesce((select string_agg(pr.article, '|' order by pr.article) from public.produits_perimetre pr where pr.site_id = p_site), '')
    || '#rp1a-ventilations')
$$;

-- Droits : écriture service_role seulement, aucun droit à anon ni authenticated.
do $$
declare s text;
begin
  foreach s in array array['produits_mesurer_ventilations(text,text)', 'produits_empreinte_etat(text,text)', 'produits_traiter(int)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_mesurer_ventilations(text,text) to service_role';
    execute 'grant execute on function public.produits_traiter(int) to service_role';
  end if;
end $$;

-- Rattrapage : une demande par (site, mois) ayant des imports contenus dans le mois (même règle que S2-BOUTIQUE D).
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
      perform public.produits_demander_si_change(r.site, r.periode, 'rattrapage-rp1a');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'rattrapage rp1a ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
end $rattrapage$;
