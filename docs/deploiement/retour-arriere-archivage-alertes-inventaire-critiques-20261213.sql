-- ============================================================================
-- Retour arrière EXACT de l'archivage des alertes d'inventaire critiques (13/12/2026)
-- Rétablit, pour chaque alerte archivée par le script, le statut, la résolution, le commentaire et la date de résolution d'avant.
-- À exécuter avec la ligne « instantane » (JSON) rendue par le bloc 2 du script d'archivage : la coller à la place de [] ci-dessous.
-- Ne touche que les lignes encore « archivee » portant la phrase du gérant : une alerte archivée autrement n'est jamais modifiée.
-- ============================================================================
with instantane as (
  select * from jsonb_to_recordset('[]'::jsonb)   -- <== coller ici le JSON « instantane »
    as x(id uuid, statut text, resolution text, commentaire_manager text, resolue_le timestamptz)
), maj as (
  update public.inventaire_alertes a
  set statut = i.statut, resolution = i.resolution, commentaire_manager = i.commentaire_manager, resolue_le = i.resolue_le
  from instantane i
  where a.id = i.id and a.statut = 'archivee' and a.resolution like 'Archivée sur décision du gérant du 13/12/2026%'
  returning a.id
)
select (select count(*) from instantane) as dans_l_instantane, (select count(*) from maj) as retablies;
