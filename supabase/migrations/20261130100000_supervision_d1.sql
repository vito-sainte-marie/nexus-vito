-- GOUV-D1 — socle de supervision managériale (#409).
--
-- Un référentiel de délégation versionné par station (quels gestes un manager
-- peut poser seul, lesquels exigent une justification, lesquels remontent au
-- gérant et à quelle échéance), un journal append-only des décisions humaines,
-- et les seules voies d'accès : fonctions SECURITY DEFINER. Aucune table n'est
-- accessible en écriture ni, hors fonctions, en lecture à un rôle client.
--
-- Règles tenues ici :
--   * site et rôle viennent de current_employee_site_id() / current_employee_role(),
--     jamais d'un paramètre ; l'appelant doit être un employé actif ;
--   * le référentiel est versionné, non rétroactif : un réglage crée une nouvelle
--     version par copie ; une station sans référentiel refuse tout geste ;
--   * l'escalade ne bloque jamais un geste permis : elle s'ajoute à
--     l'enregistrement ; seuil non défini (NULL) => toujours atteint, effet
--     plafonné à « revue » ; mesure absente => seuil considéré atteint ;
--   * l'échéance est figée à l'enregistrement (historique : aucune ; revue :
--     délai de la priorité ; immédiat : l'instant même) ;
--   * « à rappeler » = revue ou immédiat sans ligne dans supervision_rappels.

-- ===== Utilitaire : journal sans modification =====
create or replace function public.supervision_journal_immuable()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception '% : journal en ajout seul (% interdit)', tg_table_name, tg_op using errcode = '55000';
end;
$$;
revoke all on function public.supervision_journal_immuable() from public;
revoke all on function public.supervision_journal_immuable() from anon;

-- ===== Référentiel =====
create table public.delegation_versions (
  site_id text not null references public.sites(site_id),
  version int not null check (version >= 1),
  cree_le timestamptz not null default now(),
  cree_par uuid,
  motif text not null,
  primary key (site_id, version)
);

create table public.delegation_gestes (
  site_id text not null,
  version int not null,
  geste text not null,
  droit text not null check (droit in ('manager', 'gerant')),
  justification boolean not null,
  remontee text not null check (remontee in ('historique', 'revue')),
  priorite text check (priorite in ('prioritaire', 'courant')),
  primary key (site_id, version, geste),
  foreign key (site_id, version) references public.delegation_versions(site_id, version)
);

create table public.delegation_criteres (
  site_id text not null,
  version int not null,
  geste text not null,
  critere text not null,
  nature text not null check (nature in ('seuil', 'etat')),
  effet text not null check (effet in ('revue', 'immediate')),
  valeur numeric,
  primary key (site_id, version, geste, critere),
  foreign key (site_id, version, geste) references public.delegation_gestes(site_id, version, geste),
  check (nature = 'seuil' or valeur is null)
);

-- Bornes globales de réglage d'un critère. Les deux bornes à NULL : le réglage
-- n'est pas ouvert, delegation_regler refuse toute valeur pour ce critère.
create table public.delegation_bornes (
  geste text not null,
  critere text not null,
  borne_min numeric,
  borne_max numeric,
  primary key (geste, critere)
);

create table public.supervision_delais (
  site_id text not null references public.sites(site_id),
  version int not null check (version >= 1),
  delai_prioritaire_h int not null check (delai_prioritaire_h between 1 and 48),
  delai_courant_h int not null check (delai_courant_h between 24 and 168),
  jour_synthese smallint not null check (jour_synthese between 1 and 7),
  cree_le timestamptz not null default now(),
  cree_par uuid,
  primary key (site_id, version)
);

-- Références métier autorisées à figurer sur une décision (liste blanche,
-- vide en D-1 : alimentée par les lots qui câblent un geste).
create table public.supervision_references_autorisees (
  site_id text not null references public.sites(site_id),
  reference text not null,
  primary key (site_id, reference)
);

-- ===== Journal des décisions =====
create table public.supervision_decisions (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references public.sites(site_id),
  geste text not null,
  auteur uuid not null,
  role_auteur text not null,
  cle_idempotence text not null,
  reference text,
  nature text not null default 'decision_humaine' check (nature = 'decision_humaine'),
  version_referentiel int not null,
  remontee text not null check (remontee in ('historique', 'revue', 'immediate')),
  criteres_declencheurs jsonb not null default '[]'::jsonb,
  etat_avant jsonb,
  etat_apres jsonb,
  justification text,
  echeance_le timestamptz,
  cree_le timestamptz not null default now(),
  unique (site_id, cle_idempotence)
);
create index supervision_decisions_site_cree on public.supervision_decisions (site_id, cree_le desc);

create table public.supervision_rappels (
  decision_id uuid not null references public.supervision_decisions(id),
  site_id text not null,
  type text not null check (type in ('revue', 'immediate')),
  cree_le timestamptz not null default now(),
  primary key (decision_id, type)
);

create table public.supervision_reponses (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid not null references public.supervision_decisions(id),
  site_id text not null,
  auteur uuid not null,
  role_auteur text not null,
  type text not null check (type in ('validee', 'contestee', 'complement_demande', 'complement_repondu')),
  texte text,
  cree_le timestamptz not null default now(),
  rang bigint generated always as identity
);
create index supervision_reponses_decision on public.supervision_reponses (decision_id, rang);

-- ===== Append-only + RLS fermée =====
do $$
declare t text;
begin
  foreach t in array array['delegation_versions','delegation_gestes','delegation_criteres',
    'supervision_delais','supervision_decisions','supervision_rappels','supervision_reponses']
  loop
    execute format('create trigger %I before update or delete on public.%I for each row execute function public.supervision_journal_immuable()', t || '_immuable', t);
    execute format('create trigger %I before truncate on public.%I for each statement execute function public.supervision_journal_immuable()', t || '_immuable_trunc', t);
  end loop;
  foreach t in array array['delegation_versions','delegation_gestes','delegation_criteres','delegation_bornes',
    'supervision_delais','supervision_references_autorisees','supervision_decisions','supervision_rappels','supervision_reponses']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ===== Référentiel initial (doctrine validée le 29/11/2026) =====
-- Toutes les valeurs de seuil sont NULL : seuil non défini = toujours atteint,
-- effet plafonné à « revue ».
insert into public.delegation_bornes (geste, critere, borne_min, borne_max)
select g, c, null, null from (values
  ('verify.traiter_ecart_courant','impact'),('verify.traiter_ecart_courant','recurrence'),
  ('fdj.traiter_ecart_periode_ouverte','montant'),('fdj.traiter_ecart_periode_ouverte','cumul_periode'),('fdj.traiter_ecart_periode_ouverte','recurrence_quart'),
  ('inventaire.justifier_ecart','valeur'),('inventaire.justifier_ecart','quantite'),('inventaire.justifier_ecart','recurrence_article'),
  ('inventaire.engager_action_corrective','valeur'),('inventaire.engager_action_corrective','recurrence_article'),
  ('carburants.traiter_anomalie_courante','ecart_litres'),('carburants.traiter_anomalie_courante','valeur'),
  ('produits.action_commerciale','valeur'),('produits.modifier_prix_dans_limites','variation'),
  ('dates_courtes.traiter_demarque','valeur'),('dates_courtes.traiter_demarque','recurrence_reference'),
  ('dates_courtes.action_commerciale','remise'),('dates_courtes.action_commerciale','valeur'),
  ('risques.engager_action_corrective','gravite'),('risques.engager_action_corrective','impact'),
  ('risques.apporter_preuve','gravite'),('risques.apporter_preuve','impact'),
  ('planning.modifier_planning_publie','heures_modifiees'),('planning.modifier_planning_publie','cumul'),
  ('paye.saisir_elements_variables','montant'),('paye.saisir_elements_variables','cumul')
) v(g, c);

create or replace function public.supervision_referentiel_initial(p_site text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.delegation_versions (site_id, version, cree_par, motif)
  values (p_site, 1, null, 'référentiel initial, doctrine validée le 29/11/2026');

  insert into public.delegation_gestes (site_id, version, geste, droit, justification, remontee, priorite)
  select p_site, 1, geste, droit, justif, remontee, priorite from (values
    ('verify.audit_sans_ecart','manager',false,'historique',null),
    ('verify.traiter_ecart_courant','manager',true,'historique','courant'),
    ('verify.corriger_cloture_par_ajout','manager',true,'revue','courant'),
    ('fdj.controle_conforme','manager',false,'historique',null),
    ('fdj.traiter_ecart_periode_ouverte','manager',true,'historique','prioritaire'),
    ('fdj.corriger_periode_cloturee_par_ajout','manager',true,'revue','prioritaire'),
    ('inventaire.organiser_comptage','manager',false,'historique',null),
    ('inventaire.demander_recomptage','manager',false,'historique',null),
    ('inventaire.justifier_ecart','manager',true,'historique','courant'),
    ('inventaire.engager_action_corrective','manager',true,'historique','courant'),
    ('inventaire.ajustement_exceptionnel','manager',true,'revue','courant'),
    ('carburants.controler_releve_livraison','manager',false,'historique',null),
    ('carburants.traiter_anomalie_courante','manager',true,'historique','prioritaire'),
    ('carburants.corriger_saisie_par_ajout','manager',true,'revue','courant'),
    ('carburants.modifier_reference_fondamentale','gerant',true,'historique',null),
    ('produits.signaler_anomalie_prix','manager',false,'historique',null),
    ('produits.action_commerciale','manager',true,'historique','courant'),
    ('produits.modifier_prix_dans_limites','manager',true,'historique','courant'),
    ('produits.politique_commerciale','gerant',true,'historique',null),
    ('dates_courtes.organiser_certifier_controle','manager',false,'historique',null),
    ('dates_courtes.traiter_demarque','manager',true,'historique','courant'),
    ('dates_courtes.action_commerciale','manager',true,'historique','courant'),
    ('dates_courtes.regles_prevention','gerant',true,'historique',null),
    ('risques.prendre_en_charge','manager',true,'historique',null),
    ('risques.engager_action_corrective','manager',true,'historique','prioritaire'),
    ('risques.apporter_preuve','manager',true,'historique','courant'),
    ('planning.organiser_remplacer','manager',false,'historique',null),
    ('planning.modifier_planning_publie','manager',true,'historique','courant'),
    ('planning.changement_contractuel','gerant',true,'historique',null),
    ('paye.saisir_elements_variables','manager',true,'historique','courant'),
    ('paye.validation_definitive','gerant',true,'historique',null),
    ('paye.correction_apres_cloture','gerant',true,'historique',null)
  ) v(geste, droit, justif, remontee, priorite);

  insert into public.delegation_criteres (site_id, version, geste, critere, nature, effet, valeur)
  select p_site, 1, geste, critere, nature, effet, null from (values
    ('verify.traiter_ecart_courant','impact','seuil','revue'),
    ('verify.traiter_ecart_courant','recurrence','seuil','revue'),
    ('fdj.traiter_ecart_periode_ouverte','montant','seuil','revue'),
    ('fdj.traiter_ecart_periode_ouverte','cumul_periode','seuil','revue'),
    ('fdj.traiter_ecart_periode_ouverte','recurrence_quart','seuil','revue'),
    ('inventaire.justifier_ecart','valeur','seuil','revue'),
    ('inventaire.justifier_ecart','quantite','seuil','revue'),
    ('inventaire.justifier_ecart','recurrence_article','seuil','revue'),
    ('inventaire.engager_action_corrective','valeur','seuil','revue'),
    ('inventaire.engager_action_corrective','recurrence_article','seuil','revue'),
    ('carburants.traiter_anomalie_courante','ecart_litres','seuil','revue'),
    ('carburants.traiter_anomalie_courante','valeur','seuil','revue'),
    ('carburants.traiter_anomalie_courante','securite','etat','immediate'),
    ('produits.action_commerciale','valeur','seuil','revue'),
    ('produits.modifier_prix_dans_limites','variation','seuil','revue'),
    ('produits.modifier_prix_dans_limites','marge_sous_plancher','etat','revue'),
    ('dates_courtes.traiter_demarque','valeur','seuil','revue'),
    ('dates_courtes.traiter_demarque','recurrence_reference','seuil','revue'),
    ('dates_courtes.action_commerciale','remise','seuil','revue'),
    ('dates_courtes.action_commerciale','valeur','seuil','revue'),
    ('risques.prendre_en_charge','risque_critique','etat','immediate'),
    ('risques.engager_action_corrective','gravite','seuil','revue'),
    ('risques.engager_action_corrective','impact','seuil','revue'),
    ('risques.apporter_preuve','gravite','seuil','revue'),
    ('risques.apporter_preuve','impact','seuil','revue'),
    ('planning.modifier_planning_publie','heures_modifiees','seuil','revue'),
    ('planning.modifier_planning_publie','cumul','seuil','revue'),
    ('paye.saisir_elements_variables','montant','seuil','revue'),
    ('paye.saisir_elements_variables','cumul','seuil','revue')
  ) v(geste, critere, nature, effet);

  insert into public.supervision_delais (site_id, version, delai_prioritaire_h, delai_courant_h, jour_synthese)
  values (p_site, 1, 24, 72, 1);
end;
$$;
revoke all on function public.supervision_referentiel_initial(text) from public;
revoke all on function public.supervision_referentiel_initial(text) from anon;
revoke all on function public.supervision_referentiel_initial(text) from authenticated;

select public.supervision_referentiel_initial(site_id) from public.sites;

-- ===== Enregistrer une décision humaine =====
-- Appelée par les moteurs métier (DEFINER), jamais par un client : ni anon ni
-- authenticated n'ont EXECUTE. Le contexte (site, rôle) est celui de l'appelant.
create or replace function public.supervision_enregistrer(
  p_geste text, p_cle_idempotence text, p_reference text,
  p_mesures jsonb, p_etats jsonb, p_etat_avant jsonb, p_etat_apres jsonb, p_justification text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
  v_version int;
  v_g record;
  v_ex record;
  v_c record;
  v_mesure numeric;
  v_atteint boolean;
  v_effet text;
  v_decl jsonb := '[]'::jsonb;
  v_rang int;
  v_base int;
  v_final text;
  v_delai public.supervision_delais%rowtype;
  v_ech timestamptz;
  v_id uuid;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true then
    raise exception 'supervision : acteur inactif ou inconnu' using errcode = '42501';
  end if;

  select max(version) into v_version from public.delegation_versions where site_id = v_site;
  if v_version is null then
    raise exception 'supervision : aucun référentiel de délégation pour cette station' using errcode = '55000';
  end if;

  select * into v_g from public.delegation_gestes where site_id = v_site and version = v_version and geste = p_geste;
  if not found then
    raise exception 'supervision : geste inconnu (%)', p_geste using errcode = 'SD003';
  end if;

  if v_g.droit = 'gerant' and v_role <> 'gerant' then
    raise exception 'supervision : geste réservé au gérant' using errcode = '42501';
  end if;
  if v_role not in ('manager', 'gerant') then
    raise exception 'supervision : rôle non autorisé' using errcode = '42501';
  end if;

  if v_g.justification and nullif(btrim(coalesce(p_justification, '')), '') is null then
    raise exception 'supervision : justification obligatoire pour ce geste' using errcode = '22023';
  end if;

  if p_cle_idempotence is null or btrim(p_cle_idempotence) = '' then
    raise exception 'supervision : clé d''idempotence obligatoire' using errcode = '22023';
  end if;

  if p_reference is not null and not exists (
    select 1 from public.supervision_references_autorisees where site_id = v_site and reference = p_reference) then
    raise exception 'supervision : référence non autorisée' using errcode = 'SD002';
  end if;

  select * into v_ex from public.supervision_decisions where site_id = v_site and cle_idempotence = p_cle_idempotence;
  if found then
    return jsonb_build_object('decision_id', v_ex.id, 'remontee', v_ex.remontee,
      'echeance_le', v_ex.echeance_le, 'criteres', v_ex.criteres_declencheurs, 'rejouee', true);
  end if;

  v_base := case v_g.remontee when 'revue' then 1 else 0 end;
  v_rang := v_base;
  for v_c in
    select * from public.delegation_criteres
     where site_id = v_site and version = v_version and geste = p_geste order by critere
  loop
    v_atteint := false;
    v_effet := v_c.effet;
    v_mesure := null;
    if v_c.nature = 'seuil' then
      begin
        v_mesure := nullif(p_mesures ->> v_c.critere, '')::numeric;
      exception when others then
        raise exception 'supervision : mesure invalide (%)', v_c.critere using errcode = '22023';
      end;
      if v_c.valeur is null then
        v_atteint := true;
        v_effet := 'revue';
      elsif v_mesure is null then
        v_atteint := true;
      else
        v_atteint := v_mesure >= v_c.valeur;
      end if;
    else
      begin
        v_atteint := coalesce((p_etats ->> v_c.critere)::boolean, false);
      exception when others then
        raise exception 'supervision : état invalide (%)', v_c.critere using errcode = '22023';
      end;
    end if;
    if v_atteint then
      v_rang := greatest(v_rang, case v_effet when 'immediate' then 2 else 1 end);
      v_decl := v_decl || jsonb_build_array(jsonb_build_object(
        'critere', v_c.critere, 'nature', v_c.nature, 'effet', v_effet,
        'mesure', v_mesure, 'seuil', v_c.valeur));
    end if;
  end loop;
  v_final := case v_rang when 2 then 'immediate' when 1 then 'revue' else 'historique' end;

  select * into v_delai from public.supervision_delais where site_id = v_site order by version desc limit 1;
  v_ech := case v_final
    when 'immediate' then now()
    when 'revue' then now() + make_interval(hours =>
      case coalesce(v_g.priorite, 'courant') when 'prioritaire' then coalesce(v_delai.delai_prioritaire_h, 24)
                                              else coalesce(v_delai.delai_courant_h, 72) end)
    else null end;

  insert into public.supervision_decisions
    (site_id, geste, auteur, role_auteur, cle_idempotence, reference, version_referentiel,
     remontee, criteres_declencheurs, etat_avant, etat_apres, justification, echeance_le)
  values (v_site, p_geste, v_uid, v_role, p_cle_idempotence, p_reference, v_version,
     v_final, v_decl, p_etat_avant, p_etat_apres, nullif(btrim(coalesce(p_justification, '')), ''), v_ech)
  on conflict (site_id, cle_idempotence) do nothing
  returning id into v_id;

  if v_id is null then
    select * into v_ex from public.supervision_decisions where site_id = v_site and cle_idempotence = p_cle_idempotence;
    return jsonb_build_object('decision_id', v_ex.id, 'remontee', v_ex.remontee,
      'echeance_le', v_ex.echeance_le, 'criteres', v_ex.criteres_declencheurs, 'rejouee', true);
  end if;

  return jsonb_build_object('decision_id', v_id, 'remontee', v_final,
    'echeance_le', v_ech, 'criteres', v_decl, 'rejouee', false);
end;
$$;
revoke all on function public.supervision_enregistrer(text, text, text, jsonb, jsonb, jsonb, jsonb, text) from public;
revoke all on function public.supervision_enregistrer(text, text, text, jsonb, jsonb, jsonb, jsonb, text) from anon;
revoke all on function public.supervision_enregistrer(text, text, text, jsonb, jsonb, jsonb, jsonb, text) from authenticated;

-- ===== Répondre à une décision (C3) =====
create or replace function public.supervision_repondre(p_decision_id uuid, p_type text, p_texte text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
  v_d public.supervision_decisions%rowtype;
  v_dernier text;
  v_id uuid;
  v_texte text := nullif(btrim(coalesce(p_texte, '')), '');
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true then
    raise exception 'supervision : acteur inactif ou inconnu' using errcode = '42501';
  end if;
  if v_role not in ('manager', 'gerant') then
    raise exception 'supervision : rôle non autorisé' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('validee', 'contestee', 'complement_demande', 'complement_repondu') then
    raise exception 'supervision : type de réponse invalide' using errcode = '22023';
  end if;

  select * into v_d from public.supervision_decisions where id = p_decision_id and site_id = v_site for update;
  if not found then
    raise exception 'supervision : décision introuvable' using errcode = '42501';
  end if;

  -- État courant : dernière réponse par rang, sous le verrou de la décision.
  select type into v_dernier from public.supervision_reponses
   where decision_id = p_decision_id order by rang desc limit 1;
  if v_dernier in ('validee', 'contestee') then
    raise exception 'supervision : décision déjà close (%)', v_dernier using errcode = '55000';
  end if;

  if v_role = 'gerant' then
    if p_type = 'complement_repondu' then
      raise exception 'supervision : le gérant ne répond pas à sa propre demande' using errcode = '42501';
    end if;
    if v_dernier = 'complement_demande' then
      raise exception 'supervision : complément déjà demandé, réponse attendue' using errcode = '55000';
    end if;
    if p_type in ('contestee', 'complement_demande') and v_texte is null then
      raise exception 'supervision : texte obligatoire' using errcode = '22023';
    end if;
  else
    if p_type <> 'complement_repondu' or v_d.auteur <> v_uid then
      raise exception 'supervision : réponse non permise à ce rôle' using errcode = '42501';
    end if;
    if v_dernier is distinct from 'complement_demande' then
      raise exception 'supervision : aucun complément demandé' using errcode = '55000';
    end if;
    if v_texte is null then
      raise exception 'supervision : texte obligatoire' using errcode = '22023';
    end if;
  end if;

  insert into public.supervision_reponses (decision_id, site_id, auteur, role_auteur, type, texte)
  values (p_decision_id, v_site, v_uid, v_role, p_type, v_texte)
  returning id into v_id;
  return jsonb_build_object('reponse_id', v_id, 'type', p_type);
end;
$$;
revoke all on function public.supervision_repondre(uuid, text, text) from public;
revoke all on function public.supervision_repondre(uuid, text, text) from anon;
grant execute on function public.supervision_repondre(uuid, text, text) to authenticated;

-- ===== Régler un critère (gérant, sa station, nouvelle version par copie) =====
create or replace function public.delegation_regler(p_geste text, p_critere text, p_valeur numeric)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
  v_old int;
  v_new int;
  v_c public.delegation_criteres%rowtype;
  v_b public.delegation_bornes%rowtype;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true or v_role <> 'gerant' then
    raise exception 'delegation_regler : réservé au gérant actif' using errcode = '42501';
  end if;
  select max(version) into v_old from public.delegation_versions where site_id = v_site;
  if v_old is null then
    raise exception 'delegation_regler : aucun référentiel' using errcode = '55000';
  end if;
  select * into v_c from public.delegation_criteres
   where site_id = v_site and version = v_old and geste = p_geste and critere = p_critere;
  if not found then
    raise exception 'delegation_regler : critère inconnu' using errcode = 'SD003';
  end if;
  if v_c.nature <> 'seuil' then
    raise exception 'delegation_regler : un critère d''état ne se règle pas' using errcode = '22023';
  end if;
  if p_valeur is null or p_valeur < 0 then
    raise exception 'delegation_regler : valeur invalide' using errcode = '22023';
  end if;
  select * into v_b from public.delegation_bornes where geste = p_geste and critere = p_critere;
  if not found or v_b.borne_min is null or v_b.borne_max is null then
    raise exception 'delegation_regler : réglage non ouvert pour ce critère' using errcode = '22023';
  end if;
  if p_valeur < v_b.borne_min or p_valeur > v_b.borne_max then
    raise exception 'delegation_regler : valeur hors bornes' using errcode = '22023';
  end if;

  v_new := v_old + 1;
  insert into public.delegation_versions (site_id, version, cree_par, motif)
  values (v_site, v_new, v_uid, format('réglage %s / %s = %s', p_geste, p_critere, p_valeur));
  insert into public.delegation_gestes (site_id, version, geste, droit, justification, remontee, priorite)
  select site_id, v_new, geste, droit, justification, remontee, priorite
    from public.delegation_gestes where site_id = v_site and version = v_old;
  insert into public.delegation_criteres (site_id, version, geste, critere, nature, effet, valeur)
  select site_id, v_new, geste, critere, nature, effet,
         case when geste = p_geste and critere = p_critere then p_valeur else valeur end
    from public.delegation_criteres where site_id = v_site and version = v_old;
  return jsonb_build_object('version', v_new);
end;
$$;
revoke all on function public.delegation_regler(text, text, numeric) from public;
revoke all on function public.delegation_regler(text, text, numeric) from anon;
grant execute on function public.delegation_regler(text, text, numeric) to authenticated;

-- ===== Régler les délais (gérant, bornés, versionnés) =====
create or replace function public.supervision_delais_regler(p_prioritaire_h int, p_courant_h int, p_jour_synthese int)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
  v_new int;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true or v_role <> 'gerant' then
    raise exception 'supervision_delais_regler : réservé au gérant actif' using errcode = '42501';
  end if;
  if p_prioritaire_h is null or p_prioritaire_h not between 1 and 48
     or p_courant_h is null or p_courant_h not between 24 and 168
     or p_jour_synthese is null or p_jour_synthese not between 1 and 7 then
    raise exception 'supervision_delais_regler : valeur hors bornes' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_new from public.supervision_delais where site_id = v_site;
  insert into public.supervision_delais (site_id, version, delai_prioritaire_h, delai_courant_h, jour_synthese, cree_par)
  values (v_site, v_new, p_prioritaire_h, p_courant_h, p_jour_synthese, v_uid);
  return jsonb_build_object('version', v_new);
end;
$$;
revoke all on function public.supervision_delais_regler(int, int, int) from public;
revoke all on function public.supervision_delais_regler(int, int, int) from anon;
grant execute on function public.supervision_delais_regler(int, int, int) to authenticated;

-- ===== Lecture =====
-- Le gérant voit toute sa station ; le manager ses propres décisions.
create or replace function public.supervision_lire(p_limite int default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true or v_role not in ('manager', 'gerant') then
    raise exception 'supervision_lire : réservé au manager et au gérant actifs' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.cree_le desc)
      from (
        select d.id, d.geste, d.auteur, d.role_auteur, d.reference, d.version_referentiel, d.remontee,
               d.criteres_declencheurs, d.etat_avant, d.etat_apres, d.justification, d.echeance_le, d.cree_le,
               (select coalesce(jsonb_agg(jsonb_build_object('type', r.type, 'texte', r.texte,
                  'auteur', r.auteur, 'cree_le', r.cree_le) order by r.rang), '[]'::jsonb)
                  from public.supervision_reponses r where r.decision_id = d.id) as reponses
          from public.supervision_decisions d
         where d.site_id = v_site and (v_role = 'gerant' or d.auteur = v_uid)
         order by d.cree_le desc
         limit greatest(1, least(coalesce(p_limite, 100), 500))
      ) x), '[]'::jsonb);
end;
$$;
revoke all on function public.supervision_lire(int) from public;
revoke all on function public.supervision_lire(int) from anon;
grant execute on function public.supervision_lire(int) to authenticated;

-- À rappeler : revue ou immédiat, sans rappel enregistré. Le gérant voit toute
-- la station ; le manager ses décisions.
create or replace function public.supervision_a_rappeler()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_site text := public.current_employee_site_id();
  v_role text := public.current_employee_role();
  v_actif boolean;
begin
  select actif into v_actif from public.employees where id = v_uid;
  if v_uid is null or v_site is null or coalesce(v_actif, false) is not true or v_role not in ('manager', 'gerant') then
    raise exception 'supervision_a_rappeler : réservé au manager et au gérant actifs' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', d.id, 'geste', d.geste, 'remontee', d.remontee,
             'echeance_le', d.echeance_le, 'cree_le', d.cree_le) order by d.echeance_le, d.cree_le)
      from public.supervision_decisions d
     where d.site_id = v_site and d.remontee in ('revue', 'immediate')
       and (v_role = 'gerant' or d.auteur = v_uid)
       -- le gérant ne rappelle que ce qu'il doit encore traiter : ni décision
       -- close, ni complément attendu du manager
       and (v_role <> 'gerant' or coalesce((select r.type from public.supervision_reponses r
                 where r.decision_id = d.id order by r.rang desc limit 1), 'complement_repondu')
                 = 'complement_repondu')
       and not exists (select 1 from public.supervision_rappels p
                        where p.decision_id = d.id and p.type = d.remontee)), '[]'::jsonb);
end;
$$;
revoke all on function public.supervision_a_rappeler() from public;
revoke all on function public.supervision_a_rappeler() from anon;
grant execute on function public.supervision_a_rappeler() to authenticated;
