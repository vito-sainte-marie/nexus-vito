-- Retour de RP-1a M1 (20261212100000_rp1a_produits_ventilations.sql) : rétablit produits_traiter et produits_empreinte_etat tels que
-- définis par S2-BOUTIQUE (20261203100000) et retire produits_mesurer_ventilations. Les lignes de ventilation déjà publiées dans
-- resultats_lignes sont en ajout seul : elles restent, sans lecteur, et ne sont pas supprimées. À n'exécuter que sur décision du gérant.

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

drop function if exists public.produits_mesurer_ventilations(text, text);
