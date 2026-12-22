-- MULTISITE lot T (23/12/2026) : le territoire d'une station, et la TVA liée au territoire.
-- Décisions du gérant du 22/12 : règles de TVA dans le code tant qu'il n'y a qu'un territoire ;
-- les deux copies (JavaScript et SQL) portent sur le territoire Martinique, plus sur le site pilote.
--
-- Avant : produits_confirmation_tva applique les règles de rayon au seul site pilote
-- (comparaison à son identifiant) ; un second site de la même collectivité n'en hérite pas.
-- Après : station_config.territoire (liste fermée, nullable). La règle s'applique à tout site
-- dont le territoire vaut « martinique ». Aucun taux ni aucune règle de rayon ne change.
--
-- Objets : une colonne nullable, une contrainte CHECK, la reprise des lignes existantes, et la
-- fonction produits_confirmation_tva (create or replace, même signature, même ACL, même
-- SECURITY DEFINER, même search_path ; seule la condition d'application change).
-- Reprise : au jour de cette migration, toutes les lignes de station_config appartiennent au site
-- pilote, en Martinique : elles reçoivent « martinique ». Un site sans ligne de configuration ne
-- reçoit aucune règle (comme tout site qui n'est pas du territoire).
-- Idempotente : add column if not exists, contrainte posée seulement si absente, reprise limitée
-- aux lignes encore nulles.
-- Ordre : la migration d'abord, le code ensuite (le code lit station_config.territoire ; avec
-- l'ancien code, la colonne est ignorée et le site pilote garde ses règles par son identifiant).
-- Retour arrière : supabase/retours/20261223100000_retour_multisite_t_territoire.sql

alter table public.station_config add column if not exists territoire text null;

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'station_config_territoire_check'
                    and conrelid = 'public.station_config'::regclass) then
    alter table public.station_config
      add constraint station_config_territoire_check check (territoire is null or territoire in ('martinique'));
  end if;
end
$$;

update public.station_config set territoire = 'martinique' where territoire is null;

create or replace function public.produits_confirmation_tva(p_site text, p_article text, p_code text, p_categorie text,
                                                           out taux numeric, out confirme_le date)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_nom text := public.produits_norm_nom(p_article);
  v_territoire text;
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
  -- Règles de rayon : par territoire, plus par site (MULTISITE lot T). Site sans ligne de configuration ou territoire nul : aucune règle.
  select lower(btrim(c.territoire)) into v_territoire from public.station_config c where c.site = p_site;
  if v_territoire is distinct from 'martinique' then return; end if;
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
