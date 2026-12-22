-- Retour de MULTISITE lot T (20261223100000_multisite_t_territoire.sql).
-- Restaure produits_confirmation_tva(text,text,text,text) tel que livré par 20261201100000 (règles au site pilote par son
-- identifiant), puis retire la contrainte et la colonne station_config.territoire. La colonne ne porte que le territoire
-- posé par la migration : rien d'autre à restaurer. À jouer avec le code du lot T retiré ou avant lui : le code du lot lit la colonne.
begin;
set local lock_timeout = '3s';

create or replace function public.produits_confirmation_tva(p_site text, p_article text, p_code text, p_categorie text,
                                                           out taux numeric, out confirme_le date)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_nom text := public.produits_norm_nom(p_article);
  v_cat text := btrim(regexp_replace(regexp_replace(coalesce(p_categorie, ''), 'Ã\s+', 'à ', 'g'), '\s+', ' ', 'g'));
begin
  select c.taux_confirme, c.confirme_le::date into taux, confirme_le
    from public.produits_tva_confirmations c
   where c.site = p_site and c.annule_le is null
     and not exists (select 1 from public.produits_tva_confirmations r where r.remplace_id = c.id and r.annule_le is null)
     and ((c.code_barres is not null and c.code_barres = p_code) or public.produits_norm_nom(c.article) = v_nom)
   order by (c.code_barres is not null and c.code_barres = p_code) desc, c.confirme_le desc
   limit 1;
  if found then return; end if;

  confirme_le := null; taux := null;
  if p_site <> 'vito-sainte-marie' then return; end if;
  confirme_le := date '2026-11-18';
  if v_cat = 'Cartes prépayées' then
    if v_nom ~* 'ha[iïí]ti' then taux := 0;
    elsif v_nom ~* 'digicel|orange|sfr' then taux := 8.5;
    else taux := 0; end if;
  elsif v_cat in ('Cigarettes', 'Cigares', 'Tabac à rouler - 30g', 'Gaz') then
    taux := 0;
  else
    confirme_le := null;
  end if;
end;
$$;

alter table public.station_config drop constraint if exists station_config_territoire_check;
alter table public.station_config drop column if exists territoire;
commit;
