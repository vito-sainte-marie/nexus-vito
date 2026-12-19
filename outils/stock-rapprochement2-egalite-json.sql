-- STOCK-RAPPROCHEMENT-2 base : égalité du JSON des produits SANS LIEN. Marqueur de série : VOLUME-SR2.
--
-- À jouer sur NEXUS Test uniquement, par Guardian, APRÈS application de
-- 20261219130000_stock_rapprochement_articles.sql :
--
--   psql "$URL_TEST" -v site_test=<site de test A> -v confirmer_site=<le même> \
--        -f outils/stock-rapprochement2-egalite-json.sql
--
-- Une transaction ANNULÉE (rollback). Elle compare, produit par produit, l'objet JSON :
--   J1 : état du site avec ses liens ; J2 : mêmes données, liens du site retirés (dans la transaction) ;
--   J3 : liens retirés, parcours d'index interdits (plan séquentiel de référence).
-- Verdicts (exception, tout est annulé de toute façon) :
--   EGALITE_ROMPUE_SANS_LIEN   un produit sans lien a un objet différent entre J1 et J2 ou J3 (clé
--                              `calcule_le` exclue : now() est figé dans la transaction, mais soyons stricts) ;
--   CLES_SANS_LIEN             un produit sans lien porte une clé articles_lies_* ou n'a pas 36 clés ;
--   LIEN_SANS_CLES             un produit lié n'a pas les quatre clés ajoutées.
-- Si le site n'a aucun lien, un lien est posé dans la transaction (premier produit sans code-barres, premier
-- article du dernier lot publié) ; s'il n'y a ni produit ni lot, le script le dit : rien n'est prouvé.
-- Gardes : G1 (fourni et confirmé), G2 (« test »), G3 (site connu).

\set ON_ERROR_STOP on
\if :{?site_test}
\else
  do $$ begin raise exception 'ARRET G1 : -v site_test est obligatoire.'; end $$;
\endif
\if :{?confirmer_site}
\else
  do $$ begin raise exception 'ARRET G1 : -v confirmer_site est obligatoire.'; end $$;
\endif

begin;
set local lock_timeout = '3s';
select set_config('volumesr2.site', :'site_test', true), set_config('volumesr2.confirmer', :'confirmer_site', true);

create temp table sr2_j (jeu text not null, produit_id text not null, obj jsonb not null) on commit drop;

do $$
declare
  v_site text := current_setting('volumesr2.site');
  v_produit uuid; v_article text; v_nb_liens bigint; v_ko bigint;
begin
  if coalesce(btrim(v_site), '') = '' or current_setting('volumesr2.confirmer') is distinct from v_site then
    raise exception 'ARRET G1 : site vide ou confirmation differente.'; end if;
  if position('test' in lower(v_site)) = 0 then raise exception 'ARRET G2 : « test » absent de l''identifiant.'; end if;
  if not exists (select 1 from public.sites where site_id = v_site) then raise exception 'ARRET G3 : site inconnu.'; end if;

  select count(*) into v_nb_liens from public.stock_rapprochement_articles where site = v_site;
  if v_nb_liens = 0 then
    select p.id into v_produit from public.inventaire_zone_produit p
     where p.site = v_site and nullif(btrim(p.code_barres), '') is null order by p.designation limit 1;
    select public.produits_norm_nom(r.valeurs->>'article') into v_article
      from public.import_row_results r
     where r.batch_id = (select b.id from public.import_batches b where b.site = v_site and b.intention = 'stock_theorique'
                          and b.statut = 'published' order by b.date_releve desc, b.publie_le desc limit 1)
       and r.statut in ('nouvelle', 'connue_modifiee', 'connue_identique')
       and public.produits_norm_nom(r.valeurs->>'article') <> '' order by 1 limit 1;
    if v_produit is not null and v_article is not null then
      insert into public.stock_rapprochement_articles (site, produit_id, article) values (v_site, v_produit, v_article);
    else
      raise notice 'VOLUME-SR2 egalite : aucun lien, aucun produit ou lot pour en poser un : rien n''est prouve.';
    end if;
  end if;

  insert into sr2_j select 'J1', e->>'produit_id', e from jsonb_array_elements(public.nexus_stock_lire_etat_donnees(v_site)) e;
  create temp table sr2_liens on commit drop as select produit_id from public.stock_rapprochement_articles where site = v_site;
  delete from public.stock_rapprochement_articles where site = v_site;
  insert into sr2_j select 'J2', e->>'produit_id', e from jsonb_array_elements(public.nexus_stock_lire_etat_donnees(v_site)) e;
  set local enable_indexscan = off; set local enable_bitmapscan = off; set local enable_indexonlyscan = off;
  insert into sr2_j select 'J3', e->>'produit_id', e from jsonb_array_elements(public.nexus_stock_lire_etat_donnees(v_site)) e;

  select count(*) into v_ko from sr2_j a join sr2_j b on b.produit_id = a.produit_id and b.jeu in ('J2', 'J3')
   where a.jeu = 'J1' and a.produit_id not in (select produit_id::text from sr2_liens)
     and (a.obj - 'calcule_le') is distinct from (b.obj - 'calcule_le');
  if v_ko > 0 then raise exception 'EGALITE_ROMPUE_SANS_LIEN : % comparaison(s) differentes.', v_ko; end if;
  select count(*) into v_ko from sr2_j a where a.jeu = 'J1' and a.produit_id not in (select produit_id::text from sr2_liens)
     and (a.obj ? 'articles_lies_nb' or (select count(*) from jsonb_object_keys(a.obj)) <> 36);
  if v_ko > 0 then raise exception 'CLES_SANS_LIEN : % produit(s).', v_ko; end if;
  select count(*) into v_ko from sr2_j a where a.jeu = 'J1' and a.produit_id in (select produit_id::text from sr2_liens)
     and not (a.obj ? 'articles_lies_nb' and a.obj ? 'articles_lies_presents' and a.obj ? 'articles_lies_absents' and a.obj ? 'dernier_export_date');
  if v_ko > 0 then raise exception 'LIEN_SANS_CLES : % produit(s).', v_ko; end if;
  raise notice 'EGALITE_OK : % produit(s) sans lien identiques (J1, J2, J3), % produit(s) lie(s) controle(s).',
    (select count(*) from sr2_j where jeu = 'J1' and produit_id not in (select produit_id::text from sr2_liens)),
    (select count(*) from sr2_liens);
end $$;

rollback;
