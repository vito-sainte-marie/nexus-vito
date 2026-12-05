-- Brief v4 lot E, suite (decision du gerant du 05/12/2026 08:51, revue favorable de Guardian 7438439589) :
-- jours d'ouverture parametrables par site. station_config.jours_fermes = liste de dates recurrentes « MM-JJ » ou la station est fermee.
-- null = non renseigne (la prevision compte au calendrier, et le dit) ; liste vide = ouverte tous les jours.
-- Le 29 fevrier est accepte ; un jour de mois inexistant (02-30, 04-31) est refuse par la contrainte.
-- Aucune valeur n'est ecrite ici : la valeur pilote (25 decembre, 1er janvier) est un script a part, soumis au gerant.
-- Aucune fonction dans le CHECK (un CHECK exige EXECUTE de l'ecrivain) : une expression reguliere sur la liste jointe.
-- Retour arriere : supabase/retours/20261205140000_retour_station_config_jours_fermes.sql
-- Test d'abord ; Production apres fusion, sur GO distinct du gerant.

alter table public.station_config add column if not exists jours_fermes text[];

alter table public.station_config drop constraint if exists station_config_jours_fermes_check;
alter table public.station_config add constraint station_config_jours_fermes_check
  check (
    jours_fermes is null
    or (
      cardinality(jours_fermes) <= 40
      and array_to_string(jours_fermes, ',') ~ '^$|^((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])|(0[469]|11)-(0[1-9]|[12][0-9]|30)|02-(0[1-9]|[12][0-9]))(,((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])|(0[469]|11)-(0[1-9]|[12][0-9]|30)|02-(0[1-9]|[12][0-9])))*$'
    )
  );

comment on column public.station_config.jours_fermes is 'Dates recurrentes (MM-JJ) ou la station est fermee ; null = non renseigne (prevision au calendrier), liste vide = ouverte tous les jours. Lue par l''ecran Objectifs (jours d''ouverture restants). Parametrable depuis NEXUS-Parametres-Station-v1.html.';
