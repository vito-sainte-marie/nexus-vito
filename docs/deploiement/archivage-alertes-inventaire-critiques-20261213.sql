-- ============================================================================
-- Archivage des alertes d'inventaire critiques anciennes (décision du gérant du 13/12/2026)
-- DONNÉES SEULEMENT : aucune migration, aucune suppression. Exécuté par Guardian : Test d'abord, puis Production.
--
-- Périmètre exact : site 'vito-sainte-marie', gravité 'critique', statut 'ouverte' ou 'controle_manager_requis', créées avant le 13/12/2026 (heure de Paris).
-- Constat attendu en Production : 325 lignes (322 ouvertes et 3 en contrôle manager). Les alertes « attention » (125) et « sous_observation » (22) ne sont pas touchées.
-- Sur Test, la portée est de 0 ligne : l'archivage est alors sans effet (il ne s'applique que si le nombre de lignes est EXACTEMENT celui attendu).
--
-- Mode d'emploi : exécuter les trois blocs dans l'ordre. Conserver la ligne « instantane » du bloc 2 : elle permet le retour arrière exact
-- (retour-arriere-archivage-alertes-inventaire-critiques-20261213.sql).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. CONTRÔLE AVANT (lecture seule)
-- ---------------------------------------------------------------------------
select statut, gravite, count(*) as nb
from public.inventaire_alertes
where site = 'vito-sainte-marie'
group by statut, gravite
order by statut, gravite;

select statut, count(*) as nb_dans_la_portee
from public.inventaire_alertes
where site = 'vito-sainte-marie' and gravite = 'critique' and statut in ('ouverte', 'controle_manager_requis')
  and cree_le < timestamptz '2026-12-13 00:00:00+01'
group by statut
order by statut;

-- ---------------------------------------------------------------------------
-- 2. ARCHIVAGE (une seule instruction, atomique ; idempotent : une 2e exécution ne trouve plus aucune ligne et ne change rien)
--    Garde : rien n'est modifié si le nombre de lignes de la portée n'est pas exactement « attendu » (modifier la valeur ci-dessous
--    seulement si Guardian a constaté un autre nombre sur la base visée).
--    Traçabilité : la phrase du gérant est portée par « resolution » (l'ancienne résolution, s'il y en avait une, y est rappelée) ;
--    « resolue_le » = maintenant, comme pour toute alerte terminée (statut « resolue »). Aucune suppression.
-- ---------------------------------------------------------------------------
with params as (
  select 325::int as attendu,
         'Archivée sur décision du gérant du 13/12/2026 (stock ancien jamais traité)'::text as phrase
), cible as (
  select a.id, a.statut, a.resolution, a.commentaire_manager, a.resolue_le
  from public.inventaire_alertes a
  where a.site = 'vito-sainte-marie' and a.gravite = 'critique' and a.statut in ('ouverte', 'controle_manager_requis')
    and a.cree_le < timestamptz '2026-12-13 00:00:00+01'
  for update
), compte as (
  select count(*)::int as n from cible
), maj as (
  update public.inventaire_alertes a
  set statut = 'archivee',
      resolution = (select phrase from params) || coalesce(' | résolution précédente : ' || cible.resolution, ''),
      resolue_le = now()
  from cible
  where a.id = cible.id and (select n from compte) = (select attendu from params)
  returning a.id
)
select (select attendu from params) as attendu,
       (select n from compte) as dans_la_portee,
       (select count(*) from maj) as archivees,
       (select jsonb_agg(jsonb_build_object('id', c.id, 'statut', c.statut, 'resolution', c.resolution,
                                            'commentaire_manager', c.commentaire_manager, 'resolue_le', c.resolue_le) order by c.id)
        from cible c where (select n from compte) = (select attendu from params)) as instantane;

-- ---------------------------------------------------------------------------
-- 3. CONTRÔLE APRÈS (lecture seule) : plus aucune alerte critique ancienne à traiter ; « attention » et « sous_observation » inchangées.
-- ---------------------------------------------------------------------------
select statut, gravite, count(*) as nb
from public.inventaire_alertes
where site = 'vito-sainte-marie'
group by statut, gravite
order by statut, gravite;

select count(*) as restant_dans_la_portee
from public.inventaire_alertes
where site = 'vito-sainte-marie' and gravite = 'critique' and statut in ('ouverte', 'controle_manager_requis')
  and cree_le < timestamptz '2026-12-13 00:00:00+01';

select count(*) as archivees_par_ce_script
from public.inventaire_alertes
where site = 'vito-sainte-marie' and statut = 'archivee' and resolution like 'Archivée sur décision du gérant du 13/12/2026%';
