-- S2 Produits : première livraison du moteur « produits » sur le socle Résultats officiels (S1).
-- Fiche : docs/conception/s2-produits-fiche-technique.md (validée, ordres Guardian 7306946969 puis 7308018199, #409).
-- Périmètre : une référence × une période AAAA-MM × un site. Aucun écran. Test seulement : ni S1 ni S2 ne sont
-- appliquées en Production (GO distinct).
--
-- Contenu, en trois parties nommées :
--   A. CHANGEMENT DISTINCT : lecture de « produits » réservée aux managers et au gérant (décision du gérant,
--      01/12/2026, 05:40). Il resserre la lecture posée par la migration S1 (non appliquée en Production), moteur par
--      moteur, sans changer le comportement des autres moteurs.
--   B. Moteur : fonction SQL produits_mesurer (option A), table de données produits_perimetre, exécuteur
--      produits_traiter (service_role seulement).
--   C. Déclenchement : trigger par instruction sur products, qui met en file sans rien calculer.
--
-- Graphe de dépendances : le moteur « produits » n'a aucun amont dans cette livraison. Le graphe de S1 ne porte que
-- des arêtes ; une arête sans amont n'existerait pas. Rien n'y est inscrit (voir §3 de la fiche).

-- =====================================================================================================
-- A. LECTURE RÉSERVÉE AUX MANAGERS ET AU GÉRANT (pour le moteur « produits » uniquement)
-- =====================================================================================================

-- Règle : employé actif du site, rôle manager ou gerant. Le créateur est une ligne employees ordinaire dont
-- current_employee_role() renvoie « manager » : il est exclu sauf consentement du site (acces_createur_autorise).
create or replace function public.produits_lecture_autorisee(p_site text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    p_site is not null
    and auth.uid() is not null
    and coalesce((select e.actif from public.employees e where e.id = auth.uid()), false)
    and public.current_employee_site_id() = p_site
    and public.current_employee_role() in ('manager', 'gerant')
    and ( not public.je_suis_createur()
          or coalesce((select s.acces_createur_autorise from public.sites s where s.site_id = p_site), false) ),
    false)
$$;

-- Aiguillage par moteur : « produits » suit la règle réservée, tout autre moteur garde la règle de S1.
create or replace function public.resultats_lecture_moteur(p_site text, p_moteur text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case when p_moteur = 'produits' then public.produits_lecture_autorisee(p_site)
              else p_site is not null and p_site = public.current_employee_site_id() end
$$;

-- resultats_lignes n'a pas de colonne moteur : on remonte au lot.
create or replace function public.resultats_lecture_lot(p_lot uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select public.resultats_lecture_moteur(l.site_id, l.moteur)
                     from public.resultats_lots l where l.id = p_lot), false)
$$;

drop policy if exists resultats_lots_lecture_station on public.resultats_lots;
create policy resultats_lots_lecture_station on public.resultats_lots
  for select to authenticated using (public.resultats_lecture_moteur(site_id, moteur));

drop policy if exists resultats_courant_lecture_station on public.resultats_courant;
create policy resultats_courant_lecture_station on public.resultats_courant
  for select to authenticated using (public.resultats_lecture_moteur(site_id, moteur));

drop policy if exists resultats_lignes_lecture_station on public.resultats_lignes;
create policy resultats_lignes_lecture_station on public.resultats_lignes
  for select to authenticated using (public.resultats_lecture_lot(lot_id));

-- resultats_instantanes ne porte que des identifiants de lots (aucune valeur) : politique S1 inchangée.

-- Même corps que S1 ; ajout : refus 42501 pour « produits » si l'appelant n'est pas autorisé.
create or replace function public.resultats_lire_courant(p_moteur text, p_periode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_actif boolean;
  v_lot public.resultats_lots%rowtype;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true then
    raise exception 'resultats_lire_courant : employé actif requis' using errcode = '42501';
  end if;
  if p_moteur = 'produits' and not public.produits_lecture_autorisee(v_site) then
    raise exception 'resultats_lire_courant : lecture de produits réservée aux managers et au gérant' using errcode = '42501';
  end if;
  select l.* into v_lot
    from public.resultats_courant c join public.resultats_lots l on l.id = c.lot_id
   where c.site_id = v_site and c.moteur = p_moteur and c.periode = p_periode;
  if not found then return null; end if;
  return jsonb_build_object(
    'lot_id', v_lot.id, 'generation', v_lot.generation, 'periode_close', v_lot.periode_close,
    'publie_le', v_lot.publie_le, 'somme_controle', v_lot.somme_controle,
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('indicateur', g.indicateur, 'dimension', g.dimension,
                'valeur', g.valeur, 'unite', g.unite, 'etat', g.etat, 'constat', g.constat)
                order by g.indicateur, g.dimension)
              from public.resultats_lignes g where g.lot_id = v_lot.id), '[]'::jsonb));
end;
$$;

-- =====================================================================================================
-- B. MOTEUR « produits »
-- =====================================================================================================

-- Périmètre : liste des références mesurées, en données. S'élargit par insert, sans nouvelle migration.
create table if not exists public.produits_perimetre (
  site_id text not null references public.sites(site_id),
  article text not null check (length(btrim(article)) > 0),
  cree_le timestamptz not null default now(),
  primary key (site_id, article)
);
alter table public.produits_perimetre enable row level security;
alter table public.produits_perimetre force row level security;
revoke all on public.produits_perimetre from public, anon, authenticated;

-- Arrondi à 2 décimales identique à Math.round(v * 100) / 100 (demi vers +∞).
create or replace function public.produits_arrondi(v numeric)
returns numeric
language sql
immutable
as $$ select case when v is null then null else floor(v * 100 + 0.5) / 100 end $$;

create or replace function public.produits_norm_nom(p text)
returns text
language sql
immutable
as $$ select btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')) $$;

-- Nature d'une ligne : déclaration active du gérant > ACOMPTE > libellé daté > null (commerciale).
-- Retourne la clé de nature ; operation_caisse et demarque_perime_casse sont hors commerce.
create or replace function public.produits_nature_de(p_site text, p_article text, p_code text)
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
     and ((n.code_barres is not null and n.code_barres = p_code)
          or public.produits_norm_nom(n.article) = v_nom)
   order by (n.code_barres is not null and n.code_barres = p_code) desc, n.declare_le desc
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

-- Confirmation de TVA applicable : registre du gérant d'abord (code-barres exact, sinon nom normalisé),
-- puis règles de rayon du pilote (site vito-sainte-marie, confirmées le 18/11/2026). Premier élément qui correspond.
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

-- État de la TVA (même logique que etatTva du navigateur, sans période précédente : tvaPrecedente = null).
create or replace function public.produits_etat_tva(p_tva numeric, p_rayon_taxe boolean, p_conf numeric,
                                                    p_conf_le date, p_export_le date,
                                                    out etat text, out taux numeric)
language plpgsql
immutable
as $$
begin
  if p_conf is not null then
    if p_tva is not null and p_tva <> p_conf then
      if p_conf_le is not null and p_export_le is not null and p_export_le <= p_conf_le then
        etat := 'confirmee'; taux := p_conf;
      else
        etat := 'incoherente'; taux := null;
      end if;
    else
      etat := 'confirmee'; taux := p_conf;
    end if;
    return;
  end if;
  if p_tva is null or (p_tva = 0 and coalesce(p_rayon_taxe, false)) then
    etat := 'incoherente'; taux := null;
  else
    etat := 'importee'; taux := p_tva;
  end if;
end;
$$;

-- Mesure d'une référence pour (site, période AAAA-MM). Retourne un tableau jsonb de lignes
-- {indicateur, dimension, valeur, unite, etat}. Le constat est imposé par resultats_publier.
-- Jamais zéro par défaut : sans vente mesurable, ou marge non calculable, la ligne est non_mesure (valeur null).
-- Un zéro connu reste zéro. L'état de la TVA est porté par l'unité de tva_taux (« %:confirmee » etc.).
-- Stock et couverture ne sont pas mesurés dans cette livraison : non_mesure, pour toute référence (pack compris).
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
begin
  if p_periode !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or v_debut is null then
    raise exception 'produits_mesurer : seule la période AAAA-MM est mesurée (%)', p_periode using errcode = '22023';
  end if;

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
  return v_lines;
end;
$$;

-- Exécuteur : réserve, calcule, publie. Une tâche en échec est signalée à S1 sans arrêter les autres.
-- Sa planification (pg_cron) est une décision distincte du gérant : cette migration ne planifie rien.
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
      v_close := (public.resultats_periode_fin(v_res->>'periode')::timestamp at time zone coalesce(v_tz, 'UTC')) <= now();
      v_pub := public.resultats_publier(
        (v_res->>'tache_id')::uuid, (v_res->>'jeton')::uuid,
        (select coalesce(jsonb_agg(e.ligne), '[]'::jsonb)
           from public.produits_perimetre pr,
                lateral jsonb_array_elements(public.produits_mesurer(pr.site_id, pr.article, v_res->>'periode')) as e(ligne)
          where pr.site_id = v_res->>'site_id'),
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
-- C. DÉCLENCHEMENT : met en file, ne calcule rien
-- =====================================================================================================

-- Enveloppeur : seul chemin du déclencheur vers resultats_demander (jamais appelé par le navigateur).
create or replace function public.produits_demander_depuis_import(p_site text, p_periode text, p_empreinte text)
returns uuid
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.resultats_demander(p_site, 'produits', 'produits-s2-1', p_periode, 'import', p_empreinte,
                                   p_site || '|' || p_periode || '|' || p_empreinte)
$$;

create or replace function public.produits_trigger_import()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record;
begin
  -- Une demande par (site, mois) touchés, uniquement pour les références du périmètre.
  -- Empreinte = contenu du lot (sans identifiants) : deux imports identiques donnent la même clé.
  for r in
    select n.site as site, to_char(n.periode_debut, 'YYYY-MM') as periode,
           md5(string_agg(concat_ws('|', n.periode_debut, n.periode_fin, n.categorie, n.article, n.code_barres,
                                    n.quantite, n.prix_achat, n.prix_vente, n.tva, n.ca, n.marge),
                          E'\n' order by n.periode_debut, n.periode_fin, n.categorie, n.article, n.code_barres,
                          n.quantite, n.ca)) as empreinte
      from nouvelles n
     where exists (select 1 from public.produits_perimetre pp
                    where pp.site_id = n.site and public.produits_norm_nom(pp.article) = public.produits_norm_nom(n.article))
     group by n.site, to_char(n.periode_debut, 'YYYY-MM')
  loop
    perform public.produits_demander_depuis_import(r.site, r.periode, r.empreinte);
  end loop;
  return null;
end;
$$;

drop trigger if exists produits_import_demande on public.products;
create trigger produits_import_demande
  after insert on public.products
  referencing new table as nouvelles
  for each statement execute function public.produits_trigger_import();

-- =====================================================================================================
-- Droits : écriture service_role seulement ; les aides de lecture sont exécutables par les connectés
-- =====================================================================================================
do $$
declare s text;
begin
  foreach s in array array[
    'produits_arrondi(numeric)', 'produits_norm_nom(text)', 'produits_nature_de(text,text,text)',
    'produits_confirmation_tva(text,text,text,text)', 'produits_etat_tva(numeric,boolean,numeric,date,date)',
    'produits_mesurer(text,text,text)', 'produits_traiter(int)', 'produits_demander_depuis_import(text,text,text)',
    'produits_trigger_import()', 'produits_lecture_autorisee(text)', 'resultats_lecture_moteur(text,text)',
    'resultats_lecture_lot(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', s);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.produits_traiter(int) to service_role';
    execute 'grant execute on function public.produits_mesurer(text,text,text) to service_role';
  end if;
end $$;

-- Les politiques appellent ces aides au nom de l'appelant connecté.
grant execute on function public.produits_lecture_autorisee(text) to authenticated;
grant execute on function public.resultats_lecture_moteur(text, text) to authenticated;
grant execute on function public.resultats_lecture_lot(uuid) to authenticated;
-- resultats_lire_courant : droits de S1 conservés (create or replace ne les change pas).
