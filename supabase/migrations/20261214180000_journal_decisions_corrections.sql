-- =====================================================================================================
-- journal_decisions_corrections : trace des corrections de l'historique de journal_decisions
-- (Guardian #409, 7715509320 ; request-20, branche claude/journal-decisions-correction-r2)
--
-- Pourquoi : 4a-0 a corrigé le montant des décisions R2-BAISSE (formule baisseCAMemeDuree :
-- CA précédent ramené à la durée de la période actuelle, moins le CA actuel). Les lignes R2 déjà
-- notées portent le montant brut (CA précédent moins CA actuel, sur des durées inégales). Leur
-- correction est faite par un script de données SÉPARÉ (supabase/repairs/20261214_journal_decisions_
-- correction_r2.sql), jamais par cette migration. Cette migration crée seulement la table qui garde
-- la preuve de chaque correction : valeur avant, valeur après, formule, périodes et CA relus.
--
-- Modèle : carburant_index_corrections (20261016230000). Preuve append-only :
--   - aucune écriture depuis l'application : AUCUNE politique INSERT, UPDATE ni DELETE ;
--     les droits d'écriture sont retirés à anon et à authenticated (révocations explicites, une
--     par rôle : revoke from public ne ferme pas anon, que les default privileges servent à part) ;
--   - seuls les scripts de correction et d'annulation, lancés par l'opérateur (rôle postgres),
--     écrivent ici ;
--   - lecture : manager et gérant du site de la ligne (current_employee_site_id / _role).
--
-- Annulation : le script inverse ne supprime pas la trace, il la marque (annule_le, annule_motif,
-- annule_par). La table garde ainsi l'historique complet : correction, puis annulation.
--
-- Données : aucune. Table neuve et vide. Aucune ligne existante touchée.
-- Ordre : Test d'abord (essai de Guardian), Production sur un GO distinct du gérant.
-- Retour arrière : drop table public.journal_decisions_corrections;  (seulement si aucune
-- correction n'a été appliquée, ou après annulation de toutes : la trace est la seule mémoire de
-- la valeur avant).
-- =====================================================================================================

create table if not exists public.journal_decisions_corrections (
  id                        uuid primary key default gen_random_uuid(),
  site                      text not null,
  decision_id               uuid not null references public.journal_decisions(id),
  champ                     text not null check (champ = 'impact_eur'),
  valeur_avant              numeric not null,
  valeur_apres              numeric not null,
  formule                   text not null check (btrim(formule) <> ''),
  periode_precedente_debut  date not null,
  periode_precedente_fin    date not null,
  periode_actuelle_debut    date not null,
  periode_actuelle_fin      date not null,
  ca_precedent              numeric not null,
  ca_actuel                 numeric not null,
  motif                     text not null check (btrim(motif) <> ''),
  auteur                    text not null check (btrim(auteur) <> ''),
  cree_le                   timestamptz not null default now(),
  annule_le                 timestamptz,
  annule_motif              text,
  annule_par                text,
  constraint journal_decisions_corrections_periodes_ordonnees
    check (periode_precedente_debut <= periode_precedente_fin
           and periode_precedente_fin < periode_actuelle_debut
           and periode_actuelle_debut <= periode_actuelle_fin),
  constraint journal_decisions_corrections_annulation_complete
    check ((annule_le is null and annule_motif is null and annule_par is null)
        or (annule_le is not null and btrim(coalesce(annule_motif, '')) <> '' and btrim(coalesce(annule_par, '')) <> ''))
);

comment on table public.journal_decisions_corrections is
  'Preuve append-only des corrections de journal_decisions (historique R2, 4a-0). Écrite uniquement par les scripts '
  'supabase/repairs/20261214_journal_decisions_correction_r2*.sql (opérateur). Aucune écriture depuis l''application. '
  'Une annulation marque la ligne (annule_le), elle ne la supprime pas.';
comment on column public.journal_decisions_corrections.auteur is
  'Opérateur qui a lancé le script (psql -v auteur=..., sinon current_user) : pas un employé, d''où text et non uuid.';

-- Une seule correction active par décision et par champ : interdit une double correction.
create unique index if not exists journal_decisions_corrections_une_active
  on public.journal_decisions_corrections (decision_id, champ)
  where annule_le is null;
create index if not exists journal_decisions_corrections_site
  on public.journal_decisions_corrections (site);

alter table public.journal_decisions_corrections enable row level security;

revoke all on table public.journal_decisions_corrections from public;
revoke all on table public.journal_decisions_corrections from anon;
revoke all on table public.journal_decisions_corrections from authenticated;
grant select on table public.journal_decisions_corrections to authenticated;

drop policy if exists lecture_manager_gerant_meme_site on public.journal_decisions_corrections;
create policy lecture_manager_gerant_meme_site on public.journal_decisions_corrections
  for select to authenticated
  using (
    site = (select current_employee_site_id())
    and (select current_employee_role()) = any (array['manager', 'gerant'])
  );

-- Pas de politique INSERT, UPDATE ni DELETE : aucune écriture depuis l'application.
