-- CONTROLE-CATALOGUE-CODE-ABSENT : suggestions par préfixe fabricant dans controle_catalogue_identifier (Guardian 7970639924 et 7970726145).
-- Un article vendu sous un seul article du catalogue porte parfois plusieurs gencodes (un par parfum, par exemple) : seul l'un d'eux y figure. Au scan d'un autre, la page
-- disait « produit inconnu ». Quand un code EAN-13 valide n'est trouvé par AUCUN article (ni directement, ni par un rattachement de Dates courtes), la fonction rend en plus
-- une clé `suggestions` : les articles du MÊME SITE dont le gencode partage le préfixe d'entreprise du code lu.
--
-- RÈGLE (déterministe, posée ICI et nulle part ailleurs : la page et son module affichent ce que la fonction rend, règle 12.4 du référentiel) :
--   - le code lu est un EAN-13 (gtin14 commençant par 0 mais pas par 000000, soit 13 chiffres) ; aucun préfixe pour un EAN-8, un gtin14 de conditionnement, un code interne ou invalide ;
--   - préfixe commun = nombre de chiffres de tête identiques entre le code lu et le gencode EAN-13 de l'article ; il faut AU MOINS 7 chiffres (préfixe d'entreprise GS1) ;
--   - un article n'est compté qu'une fois (libellé normalisé + gencode, période d'import la plus récente) ;
--   - tri : longueur de préfixe commun décroissante, puis libellé, puis gencode ; AU PLUS 5 suggestions (et jamais plus que p_limite) ;
--   - chaque suggestion : libelle, ean, categorie_import, prefixe_commun. Rien d'autre : ni prix, ni stock, ni marge, ni quantité.
--   - aucune suggestion quand le code est déjà reconnu (directement ou par rattachement) : la clé est alors un tableau vide.
-- Signature, droit signaler vérifié avant toute lecture, filtre de site, limite de 50 lignes, colonnes des articles, search_path fixé et ACL : INCHANGÉS. Aucune écriture, aucune nouvelle fonction.
-- ORDRE : migration avant code. L'ancienne page ignore la clé `suggestions` ; la nouvelle page sur l'ancienne fonction n'a pas la clé et retombe sur la recherche par nom, sans erreur.
-- RÉTRO-COMPATIBILITÉ : un appel de l'ancienne page reçoit la même réponse qu'avant, plus la clé `suggestions` qu'elle ignore. Le retour arrière remet le corps de 20261222130000 à l'identique.
-- Retour arrière : supabase/retours/20261223140000_retour_controle_catalogue_identifier_prefixe.sql.

begin;
set local lock_timeout = '3s';

create or replace function public.controle_catalogue_identifier(p_site text, p_requete text, p_limite integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_q      text;
  v_g      text;
  v_ean    text;
  v_forme  text;
  v_princ  text;
  v_ratt   boolean := false;
  v_code   boolean;
  v_motif  text;
  v_lim    integer;
  v_res    jsonb;
  v_sugg   jsonb := '[]'::jsonb;
  v_13     text;
begin
  if auth.uid() is null then
    raise exception 'non_authentifie : connexion requise' using errcode = 'P0001';
  end if;
  -- Le droit est contrôlé AVANT toute lecture de products.
  if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then
    raise exception 'droit_refuse : l''identification d''un produit est reservee au renfort du jour, au manager, au gerant et au createur autorise du site' using errcode = 'P0001';
  end if;
  v_q := btrim(coalesce(p_requete, ''));
  if char_length(v_q) < 2 or char_length(v_q) > 80 then
    raise exception 'valeur_invalide : la requete fait de 2 a 80 caracteres' using errcode = 'P0001';
  end if;
  v_lim := greatest(1, least(coalesce(p_limite, 20), 50));
  v_g := gtin14(v_q);
  v_ean := dates_courtes_normaliser_ean(v_q);
  -- Un code secondaire rattaché (« même produit que… » posé par la gestion de Dates courtes) est d'abord résolu par la fonction EXISTANTE dates_courtes_resolution
  -- (jusqu'à 20 maillons, rattachements annulés ignorés, site fixé par le paramètre déjà contrôlé) : lue, jamais copiée ni écrite. Aucun rattachement n'est créé ici.
  v_forme := coalesce(case when v_g like '000000%' then right(v_g, 8) when v_g like '0%' then right(v_g, 13) end, v_ean);
  if v_forme is not null then
    v_princ := dates_courtes_resolution(p_site, 'ean', v_forme);
    if v_princ is distinct from v_forme then
      v_ratt := true;
      v_g := gtin14(v_princ);
      v_ean := dates_courtes_normaliser_ean(v_princ);
    end if;
  end if;
  v_code := v_ratt or v_g is not null or v_ean is not null;
  v_motif := '%' || replace(replace(replace(dates_courtes_normaliser_libelle(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  with c as (
    select btrim(p.article) as libelle,
           dates_courtes_normaliser_libelle(p.article) as lib_norm,
           nullif(btrim(p.categorie), '') as categorie,
           p.periode_debut, p.periode_fin, p.imported_at,
           coalesce(case when gtin14(p.code_barres) like '000000%' then right(gtin14(p.code_barres), 8)
                         when gtin14(p.code_barres) like '0%' then right(gtin14(p.code_barres), 13) end,
                    dates_courtes_normaliser_ean(p.code_barres)) as ean,
           case when v_code then dates_courtes_normaliser_libelle(p.article)
                else dates_courtes_normaliser_libelle(p.article) || '|' || coalesce(dates_courtes_normaliser_ean(p.code_barres), '') end as cle
    from products p
    where p.site = p_site and nullif(btrim(p.article), '') is not null
      and ((v_code and ((v_g is not null and gtin14(p.code_barres) = v_g) or (v_ean is not null and dates_courtes_normaliser_ean(p.code_barres) = v_ean)))
        or (not v_code and dates_courtes_normaliser_libelle(p.article) like v_motif))
  ), amb as (
    -- Ambiguité réelle : plusieurs articles distincts pour ce code DANS LA MEME PERIODE. Les périodes d'import qui se recouvrent ou un libellé renommé d'une période à l'autre
    -- ne créent pas de doublon : une seule ligne par article, la période la plus récente.
    select c.periode_debut, c.periode_fin from c where v_code
    group by c.periode_debut, c.periode_fin having count(distinct c.lib_norm) > 1
    order by c.periode_fin desc, c.periode_debut desc limit 1
  ), gardes as (
    select c.cle from c where not v_code
    union
    select c.cle from c where v_code and exists (select 1 from amb) and (c.periode_debut, c.periode_fin) = (select a.periode_debut, a.periode_fin from amb a)
    union
    select (select x.cle from c x where v_code and not exists (select 1 from amb) order by x.periode_fin desc, x.periode_debut desc, x.imported_at desc nulls last limit 1)
  ), dernier as (
    select distinct on (c.cle) c.cle, c.libelle, c.ean, c.categorie
    from c where c.cle in (select g.cle from gardes g where g.cle is not null)
    order by c.cle, c.periode_fin desc, c.periode_debut desc, c.imported_at desc nulls last
  ), vues as (
    select c.cle, array_agg(distinct c.categorie order by c.categorie) filter (where c.categorie is not null) as vues
    from c where c.cle in (select g.cle from gardes g where g.cle is not null) group by c.cle
  ), fin as (
    select d.libelle, d.ean, d.categorie as categorie_import, coalesce(v.vues, array[]::text[]) as categories_vues,
           (select array_agg(x) from unnest(coalesce(v.vues, array[]::text[])) x where lower(x) <> 'non classé') as autres
    from dernier d left join vues v on v.cle = d.cle
    order by d.libelle limit v_lim
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'libelle', f.libelle, 'ean', f.ean, 'par_rattachement', v_ratt, 'categorie_import', f.categorie_import, 'categories_vues', to_jsonb(f.categories_vues),
           'categorie_proposee', case when cardinality(f.autres) = 1 and (f.categorie_import is null or lower(f.categorie_import) = 'non classé' or f.categorie_import <> f.autres[1]) then f.autres[1] end)
           order by f.libelle), '[]'::jsonb)
    into v_res
  from fin f;

  -- Suggestions par préfixe fabricant : seulement si le code lu est un EAN-13 que personne ne porte (ni directement, ni par rattachement).
  if not v_ratt and v_g like '0%' and v_g not like '000000%' and jsonb_array_length(v_res) = 0 then
    v_13 := right(v_g, 13);
    with a as (
      select distinct on (dates_courtes_normaliser_libelle(p.article), right(gtin14(p.code_barres), 13))
             btrim(p.article) as libelle, right(gtin14(p.code_barres), 13) as ean13, nullif(btrim(p.categorie), '') as categorie
      from products p
      where p.site = p_site and nullif(btrim(p.article), '') is not null
        and gtin14(p.code_barres) like '0%' and gtin14(p.code_barres) not like '000000%'
      order by dates_courtes_normaliser_libelle(p.article), right(gtin14(p.code_barres), 13), p.periode_fin desc, p.periode_debut desc, p.imported_at desc nulls last
    ), l as (
      select a.libelle, a.ean13, a.categorie,
             (select coalesce(max(i), 0) from generate_series(1, 13) i where left(a.ean13, i) = left(v_13, i)) as prefixe
      from a
    ), t as (
      select l.* from l where l.prefixe >= 7 order by l.prefixe desc, l.libelle, l.ean13 limit least(5, v_lim)
    )
    select coalesce(jsonb_agg(jsonb_build_object('libelle', t.libelle, 'ean', t.ean13, 'categorie_import', t.categorie, 'prefixe_commun', t.prefixe)
                              order by t.prefixe desc, t.libelle, t.ean13), '[]'::jsonb)
      into v_sugg
    from t;
  end if;

  return jsonb_build_object('site', p_site, 'articles', v_res, 'suggestions', v_sugg);
end
$fn$;

revoke all on function public.controle_catalogue_identifier(text, text, integer) from public;
revoke all on function public.controle_catalogue_identifier(text, text, integer) from anon;
revoke all on function public.controle_catalogue_identifier(text, text, integer) from authenticated;
grant execute on function public.controle_catalogue_identifier(text, text, integer) to authenticated;

comment on function public.controle_catalogue_identifier(text, text, integer) is
  'CONTROLE-CATALOGUE : identifie un code lu ou cherche une designation saisie dans les imports du site (products). Le SEUL SECURITY DEFINER du lot : lecture seule, droit signaler verifie avant toute lecture, filtre de site, 50 lignes au plus, colonnes libelle, ean, categorie_import, categories_vues, categorie_proposee. Categorie proposee deterministe (une seule autre categorie que Non classe), jamais par ressemblance de nom. Cle suggestions : pour un EAN-13 inconnu, 5 articles du site au plus qui partagent au moins 7 chiffres de prefixe fabricant (libelle, ean, categorie_import, prefixe_commun).';

do $ctrl$
begin
  if to_regprocedure('public.catalogue_droit(text, text)') is null or to_regprocedure('public.gtin14(text)') is null
     or to_regprocedure('public.dates_courtes_resolution(text, text, text)') is null or to_regprocedure('public.dates_courtes_normaliser_ean(text)') is null or to_regprocedure('public.dates_courtes_normaliser_libelle(text)') is null then
    raise exception 'CONTROLE-CATALOGUE : prerequis absents (catalogue_droit, gtin14, dates_courtes_normaliser_ean, dates_courtes_normaliser_libelle)';
  end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and (p.proname like 'controle\_catalogue\_%' or p.proname in ('catalogue_droit', 'catalogue_evenement_ordre')) and p.prosecdef) <> 1
     or not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'controle_catalogue_identifier' and p.prosecdef and p.provolatile = 's'
        and exists (select 1 from unnest(p.proconfig) cfg where cfg like 'search_path=%')) then
    raise exception 'CONTROLE-CATALOGUE : exactement un SECURITY DEFINER attendu dans le lot (controle_catalogue_identifier), stable, search_path fixe';
  end if;
  if has_function_privilege('anon', 'public.controle_catalogue_identifier(text, text, integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.controle_catalogue_identifier(text, text, integer)', 'execute') then
    raise exception 'CONTROLE-CATALOGUE : controle_catalogue_identifier doit etre executable par authenticated seul';
  end if;
end
$ctrl$;

commit;
