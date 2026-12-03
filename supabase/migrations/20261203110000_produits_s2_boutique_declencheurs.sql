-- S2-BOUTIQUE, migration M2 : le résultat officiel suit les déclarations de nature et les retraits de lignes.
-- Fiche : #409, commentaire 7380620294 ; arbitrage C1 du gérant (relais Guardian 7381961924) : recalcul automatique du mois
-- concerné à la déclaration, à l'annulation ou au remplacement d'une nature, et au retrait de lignes. Test seulement.
-- Dépend de M1 (20261203100000) : produits_demander_si_change.
--
-- Constat qui motive cette migration, joué sur Test le 03/12/2026 : un mois importé, publié (CA 30), puis ses lignes retirées
-- sans remplaçant : aucune tâche n'est créée, le résultat courant reste « mesure, CA 30 » alors que la base n'a plus rien.
-- Même défaut pour une nature déclarée : la marge de la boutique change, le résultat officiel garde l'ancienne valeur.
--
-- IMPORTANT, à lire avant tout GO de Production : en Production le job produits-traiter tourne chaque minute. Chaque
-- déclaration ou retrait de lignes qui change l'état d'un mois créera une tâche que ce job traitera aussitôt. Cette migration
-- ne planifie rien : elle ne crée que des demandes, et seulement quand l'état du mois diffère de celui du dernier résultat
-- publié (produits_demander_si_change). Une demande en échec ne fait jamais échouer l'écriture : elle est journalisée.

-- Retrait de lignes de products (delete) : un recalcul par (site, mois de début) touché.
create or replace function public.produits_trigger_retrait()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  for r in
    select distinct a.site as site, to_char(a.periode_debut, 'YYYY-MM') as periode
      from anciennes a where a.site is not null and a.periode_debut is not null
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'retrait');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'retrait ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
  return null;
end;
$$;

drop trigger if exists produits_retrait_demande on public.products;
create trigger produits_retrait_demande
  after delete on public.products
  referencing old table as anciennes
  for each statement execute function public.produits_trigger_retrait();

-- Mois contenant la référence visée par une nature : un mois n'est lu que par les lignes qu'il CONTIENT (début et fin dans le
-- mois, comme produits_mesurer, produits_jours_couverts et produits_chevauchements). Une ligne à cheval sur deux mois n'est
-- lue par aucun, et son mois de début est le seul où une ligne contenue peut se trouver : c'est donc le seul à demander.
-- La nature se rattache au code-barres exact, sinon au nom normalisé (même rattachement que produits_nature_ligne).
create or replace function public.produits_mois_de_reference(p_site text, p_code text, p_article text)
returns table (site text, periode text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select distinct p.site, to_char(p.periode_debut, 'YYYY-MM')
    from public.products p
   where p.site = p_site and p.periode_debut is not null
     and ((p_code is not null and p.code_barres is not null and btrim(p.code_barres) = btrim(p_code))
          or (p_article is not null and public.produits_norm_nom(p_article) <> ''
              and public.produits_norm_nom(p.article) = public.produits_norm_nom(p_article)))
$$;

-- Nature déclarée (insert) : un recalcul par (site, mois) où la référence visée figure dans les imports.
create or replace function public.produits_trigger_nature()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  for r in
    select distinct m.site, m.periode from nouvelles n
      cross join lateral public.produits_mois_de_reference(n.site, n.code_barres, n.article) m
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'nature');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'nature ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
  return null;
end;
$$;

-- Nature annulée ou remplacée (update) : la référence visée peut avoir CHANGÉ (code-barres, article, site). Les mois de
-- l'ancienne cible et ceux de la nouvelle sont tous demandés.
create or replace function public.produits_trigger_nature_maj()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  for r in
    select m.site, m.periode from nouvelles n
      cross join lateral public.produits_mois_de_reference(n.site, n.code_barres, n.article) m
    union
    select m.site, m.periode from anciennes o
      cross join lateral public.produits_mois_de_reference(o.site, o.code_barres, o.article) m
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'nature');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'nature ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
  return null;
end;
$$;

-- Nature supprimée (delete) : l'annulation normale passe par annule_le (update), mais rien en base n'interdit un delete ;
-- sans ce déclencheur, la référence redevenait commerciale dans le calcul sans qu'aucun recalcul ne soit demandé.
create or replace function public.produits_trigger_nature_suppr()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  for r in
    select distinct m.site, m.periode from anciennes o
      cross join lateral public.produits_mois_de_reference(o.site, o.code_barres, o.article) m
  loop
    begin
      perform public.produits_demander_si_change(r.site, r.periode, 'nature');
    exception when others then
      insert into public.resultats_incidents (site_id, tache_id, type, detail)
      values (r.site, null, 'demande produits en échec', 'nature suppression ' || r.periode || ' : ' || sqlerrm);
    end;
  end loop;
  return null;
end;
$$;

drop trigger if exists produits_nature_demande_insert on public.produits_nature_reference;
create trigger produits_nature_demande_insert
  after insert on public.produits_nature_reference
  referencing new table as nouvelles
  for each statement execute function public.produits_trigger_nature();

drop trigger if exists produits_nature_demande_update on public.produits_nature_reference;
create trigger produits_nature_demande_update
  after update on public.produits_nature_reference
  referencing old table as anciennes new table as nouvelles
  for each statement execute function public.produits_trigger_nature_maj();

drop trigger if exists produits_nature_demande_delete on public.produits_nature_reference;
create trigger produits_nature_demande_delete
  after delete on public.produits_nature_reference
  referencing old table as anciennes
  for each statement execute function public.produits_trigger_nature_suppr();

do $$
declare s text;
begin
  foreach s in array array['produits_trigger_retrait()', 'produits_trigger_nature()', 'produits_trigger_nature_maj()',
                          'produits_trigger_nature_suppr()', 'produits_mois_de_reference(text, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
end $$;
