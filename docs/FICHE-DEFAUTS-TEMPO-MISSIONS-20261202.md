# Fiche défauts : Tempo et Missions (DEFAUTS-TEMPO-MISSIONS-20261202)

Défauts existants, constatés par le banc de fumée pendant #466 et déclarés tolérés dans `outils/banc-fumee/reference.json`. Hors périmètre de #466. Lot à part, à corriger. Aucun code dans cette fiche.

## Tempo : 3 erreurs de console

- `NEXUS-Tempo-v1.html` : `Cannot set properties of null (setting 'value')`
- `NEXUS-Tempo-v1.html` : `fuseauStation is not defined`
- `NEXUS-Tempo-v2.html` : `SITE_ACTUEL is not defined`

## Missions : 4 globaux absents

Sur `NEXUS-Missions-v1.html` : `NexusConseiller`, `NexusEtatsConseiller`, `NexusPeriodes`, `NexusPointageRegles`.

Cause connue : Missions exige un shift du jour. Sans lui, le Manager de Test est renvoyé avant le chargement des scripts, d'où l'absence des globaux. À confirmer avant de corriger : défaut de la page, ou comportement voulu à mieux isoler dans le banc.

## Règle de sortie

Quand un défaut est corrigé, retirer son entrée de `reference.json` : le banc signale déjà les références périmées.
