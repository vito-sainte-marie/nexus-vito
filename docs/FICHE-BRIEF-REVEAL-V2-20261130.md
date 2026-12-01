# Fiche — Reveal V2 du Brief (#446)

Lecture arbitrée par Guardian (#409, 7299623973). Aucun seuil n'est déplacé.

## CLS
- **CLS dû au Brief** : décalages dont la source est `#briefRoot`, `#briefFooter` ou un de leurs descendants. Seuil **0**, absolu (non relatif à V1).
  V2 réserve la hauteur de l'en-tête (`#nexus-header`) avant son remplissage, et garde `#briefFooter` invisible tant que le Brief charge.
- **Décalage de la coque `HTML`** (~150 ms, commun à V1 et V2) : mesuré et rapporté à part, sans verdict. Il sort de ce lot : lot à part, à inscrire au portefeuille.

## Indicateur, en deux temps
- (a) **Indicateur de chargement visible** (squelette et liste de contrôle) : absolu, **< 1000 ms**.
- (b) **Arrivée de la première valeur** : V1 et V2 rapportés ; seule exigence, V2 pas plus lent que V1.

## Autres seuils (item 9)
Premier rendu à responseEnd + 200 ms ; aucune tâche longue ajoutée ; ≤ 600 ms ajoutées à la page pleine. Identité de `BRIEF` (SHA-256, V1 contre V2, même compte).

## Preuve
Workflow « Preuve Brief Reveal V2 » : médiane de 5, local (`http://127.0.0.1:4173`, pas le CDN), captures 375×812 et 1280×800 en Jour et Nuit, en artefact. Si (a) ou le CLS du Brief n'est pas à 0, le lot reste refusé.

## Hors lot
Le ⚪ de la branche `configurationIncomplete` de `renderBrief()` contredit le référentiel : prochain petit lot (`nexus-badge-etat.js`, sens écrit en toutes lettres).

## Composant partagé : `nexus-header-nav.js`
Le lot ajoute `line-height:14px` sur `.nexus-retour-btn` (2 lignes). Le composant est chargé par 23 pages : Analyse-Ecarts, Brief, Carburant-Reception, Carburants-Pilotage, Carburants, Cockpit-v2, Documentation, FDJ-Parametres, FDJ, FDJ-Manager, Journal, FDJ-Analyse, Inventaire-Manager, Inventaire, Import, Parametres-Inventaire, Rapport, Paye, Parametres-Station, Scanner-Stock, Progression, Stock-Localise, Verify.
Le bouton est masqué en bureau (`body.nexus-desktop .nexus-retour-btn{display:none !important}`) : l'effet ne concerne que le mobile. Le banc de fumée (référence de 69 entrées) charge ces pages sans régression ; il contrôle le chargement et le contenu attendu, pas la géométrie du bouton. Cette géométrie n'a été mesurée que sur le Brief (CLS du bouton : 0).

## Outils de preuve
Le workflow et le script de preuve de ce lot ne sont plus dans la PR : ils restent sur la branche de mesure. Les exécutions déjà faites gardent leur valeur de preuve.
