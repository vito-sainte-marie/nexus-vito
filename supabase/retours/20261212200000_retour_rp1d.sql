-- Retour de RP-1d (20261212200000_rp1d_bons_clients_compte_piste.sql) : rétablit produits_traiter et produits_empreinte_etat tels que
-- définis par RP-1a (20261212100000), produits_demander_si_change tel que défini par S2-BOUTIQUE (20261203100000), et retire les
-- fonctions et la table de RP-1d. Les lignes de bons déjà publiées dans resultats_lignes sont en ajout seul : elles restent, sans
-- lecteur, et ne sont pas supprimées. Les empreintes redeviennent celles de RP-1a : les mois portant des bons seront redemandés une
-- fois par un import. À n'exécuter que sur décision du gérant.

begin;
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

drop function if exists public.produits_controler_bons(text);
drop function if exists public.produits_mesurer_bons(text, text);
drop table if exists public.produits_controles_bons;
commit;
