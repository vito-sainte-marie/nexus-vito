# Annexe A5 : lots de réalisation, fichiers touchés, risques, mesures de référence, anomalies hors périmètre

Aucun code n est écrit en phase A. Chaque lot = une PR brouillon, base `production`, recette sur Test, contre-audit avant toute demande Production, GO écrit du gérant.

## 1. Lots proposés

| Lot | Contenu | Fichiers touchés (prévus) | Mesure cible | Risques de régression |
|---|---|---|---|---|
| R1 Jetons | Cockpit prend les valeurs Nuit de Tempo ; `--text-dim` retiré du texte lu ; Jour inchangé | `NEXUS-Cockpit-v2.html` (:root, CK:28-49, 137), `nexus-theme.js` (TH:44-60 : aucune valeur Jour à changer) ; `?v=` sur les pages qui chargent un fichier modifié | contrastes A3 respectés ; CLS inchangé (0 desktop, 0,062 mobile 390 mesuré par Guardian) | `test_charte_interface.js`, `test_theme_jour_pages_20261102` (pas de `#hex` ajouté en page : les valeurs sont des jetons) |
| R2 Typographie | Mono réservé au technique, chiffres Plex Sans `tabular-nums`, 14 règles « majuscules + interlettrage » retirées, emoji remplacés par `NexusIcones`, titre : charger Manrope comme Tempo | `NEXUS-Cockpit-v2.html` (CSS et JS : CK:1216, 1719, 1767, 1908), `nexus-entete.css` non touché | poids de police à mesurer par Guardian (Manrope ajoute un chargement) | texte d état en majuscules testé par des épreuves existantes (à inventorier) |
| R3 Structure | synthèse à trois compteurs alignés, première action + « Pourquoi cette priorité ? », urgences en cartes pleine largeur sans troncature, piliers à deux colonnes | `NEXUS-Cockpit-v2.html` (`renderBriefMini`, `renderGroupes`, `carteAction`), tests 4b-quater/quinquies/sexies à adapter | temps de première information utile, CLS 0, tuiles ≤ valeurs de A5 section 2 | **forte** : ces gabarits ont des gardes de hauteur fixe (CK:427-428, 168/136 px) ; les épreuves 4b-* encodent l ancien rendu |
| R4 Chargement | quatre états de la maquette `etats-chargement-*.html`, squelettes de hauteur réelle, **et les deux résidus de CLS mobile (A4, section 2 bis)** | `NEXUS-Cockpit-v2.html`, `nexus-skeleton.css` (si besoin, `?v=` partout) | CLS 0 | `nexus-skeleton.css` est partagé : toute modification touche d autres pages (à éviter, préférer une règle locale) |
| R5 Mouvement et infobulles | survol -2 px, appui 0,98, bouton « i » avec `popover` ; définitions ajoutées à `nexus-vocabulaire.js` | `NEXUS-Cockpit-v2.html`, `nexus-vocabulaire.js` (module partagé : `?v=` sur toutes ses pages) | aucune | `nexus-vocabulaire.js` est chargé partout ; une épreuve ne doit jamais figer un `?v=` |

Largeurs de recette : 320, 375, 390, 402, 430, 440 px puis 1280, 1440, 1920 px et MacBook Air ; zones sûres iOS et barres Safari. Recette visuelle : Guardian.

## 2. Mesures de référence avant intervention (données par Guardian sur #409, je n en invente aucune)

| Situation | Prêt | Stock lu | Requêtes | CLS | Bas des tuiles |
|---|---|---|---|---|---|
| Bureau 1280 × 800, après 4b-quinquies (d6e0633e) | 3,99 s puis 3,10 s | 6,11 s | 31 | 0 | 711 px |
| Bureau 1440 × 900 | 3,50 s | 5,58 s | 29 | 0 | 711 px |
| Mobile 390 × 844 | 2,36 s | 4,13 s | 27 | 0,062 | 1181 px |
| Mobile en 1280 × 800 | 2,40 à 2,45 s | 4,12 s | 27 | 0 | 941 px (797 px avant 4b-quinquies) |
| Avant (4b-quater, 6fb8b9b2) bureau | 3,07 s | n.d. | 33 | 0,125 | n.d. |

Mise à jour Guardian (4b-sexies, Production, dbd88a3b, comment 7732446339) : bureau 1280 prêt 2,26 s, 29 requêtes, CLS 0, bas de `groupes-wrap` 711 px ; mobile 1280 prêt 3,79 s, 28 requêtes, CLS 0,011, 941 px ; mobile 390 prêt 2,21 s, 27 requêtes, CLS 0,016, 1181 px. Guardian retire son ancien relevé de 797 px (mauvais sélecteur) : la ligne « 941 px (797 px avant 4b-quinquies) » ci-dessus est caduque, la géométrie n a pas changé. Série 4b close.

Ces mesures sont pessimistes (cadre masqué). À mesurer par Guardian : temps jusqu à la première information utile, poids graphique (polices, icônes), mesures après 4b-sexies (déploiement en attente du gérant), mesures des largeurs 320, 375, 402, 430, 440, 1920.

## 3. Anomalies hors périmètre (signalées, NON corrigées)

| # | Constat | Où | Nature |
|---|---|---|---|
| 1 | `--text-dim` (#57626F) échoue le contraste en Nuit (2,58 à 3,10:1) et reste utilisé pour du texte | CK:28-49, A3 | accessibilité, pas une anomalie de calcul |
| 2 | Titre « Cockpit » en Manrope déclaré mais Manrope non chargée par Cockpit (Tempo la charge, T:18) : repli Plex Sans | `nexus-entete.css:19`, CK `<head>` | divergence visuelle |
| 3 | Emoji en dur (📉 BAISSE, 🔎 CONSEILLER, etc.) | CK:1719, 1767, 1908 | contraire au référentiel (icônes via `nexus-icones.js`) |
| 4 | `.plan-etat` passé en majuscules par le JS, hors CSS | CK:1216 | style dans le code, pas dans la feuille |
| 5 | `nexus-vocabulaire.js` emploie `occurrences` pour des « jours complets » (autre sens que « occurrence » d un signal) | `nexus-vocabulaire.js:1034` | risque de confusion de définition |
| 6 | Résidus de CLS mobile (0,016 en 390 ; 0,011 en 1280) : causes probables et corrections dans A4 section 2 bis ; l ancien écart de 144 px est clos (mauvais sélecteur de Guardian) | A4 | traité en conception (lot R4) |
| 7 | Troncatures actuelles (1 ligne sur l intitulé d urgence, ellipses sur domaine, occurrences, titre de synthèse en bureau) | CK:440, 446, 449, 450, 419 | à lever en lot R3, pas un défaut de calcul |

Rien de ceci ne touche un moteur, un seuil, un classement ou un calcul.

| 8 | Les raisons de « Pourquoi cette action en premier ? » ne correspondent pas au tri réel : « la plus grave d abord, puis le montant » (CK:1561), « la plus grave d abord » (CK:1564), « la plus proche de son échéance d abord » (CK:1565). Le tri réel est palier, rang, impact, identifiant, sans gravité, sans échéance, sans fraîcheur pour les plans (`nexus-conseiller-classement.js:119-122` ; rapport L2, PR #608). L en-tête du module (`:10`) annonce aussi une fraîcheur absente du code | CK:1561-1566 | à arbitrer par le gérant ; non corrigé |
