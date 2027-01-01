# Cockpit : refonte UX/UI et convergence visuelle avec Tempo, phase A

Statut : conception, à valider par le gérant avant toute réalisation. Aucun code, aucune migration, aucune lecture de Production. Aucun aperçu navigateur n a servi : **rien n a été vu à l écran ni mesuré par moi** ; les mesures citées sont celles de Guardian sur #409.

Règles appliquées : référentiel de conception v1.2 (`docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`) et skill `nexus-design-experience`. Tempo est la référence de qualité visuelle, pas un modèle à copier : Cockpit reste « Piloter » (Pulse observe, Tempo fait comprendre, Brief évalue) et plus concis que Tempo. Principe : en moins de dix secondes, le manager comprend quoi faire, pourquoi, et par quoi commencer.

## 1. Ce que dit l audit (A1, A2)

1. **Les surfaces de Nuit divergent.** Tempo : fond #07131E, carte #0D202E (bleu nuit). Cockpit : fond #0B0F14, carte #141B22 (gris), cyan, ambre et textes atténués différents. Le Jour est identique entre les deux pages (valeurs de `nexus-theme.js`).
2. **Cockpit parle en monospace.** 61 occurrences de Plex Mono (chiffres, titres, étiquettes), 14 règles combinant majuscules et interlettrage, trois emoji en dur. Tempo reste en Plex Sans et réserve le mono à la période.
3. **Cockpit tronque.** Carte d urgence à hauteur fixe 168 px (136 px dès 700 px), intitulé sur une ligne, ellipses sur le domaine et les occurrences.
4. **Cockpit a des squelettes, Tempo non** ; le texte de chargement de Cockpit est technique (« Lecture du stock en cours »).
5. **Le mouvement est déjà proche** (survol de 3 px à 0,2 s des deux côtés) ; la différence est le `scale` de Tempo et la garde `(hover: hover)` de Cockpit.

## 2. Les cinq décisions principales à valider

**D1. Cockpit adopte les surfaces bleu nuit de Tempo (Jour inchangé).** Argument : les deux pages se lisent comme un même produit ; le Jour l est déjà. Coût : redéfinir des jetons, aucun fichier partagé touché, Tempo intacte (référentiel section 5 : les jetons `--t-*` sont la référence). Les contrastes sont conservés (A3).

**D2. Le monospace est réservé au technique ; les chiffres passent en Plex Sans à chiffres tabulaires ; fin des majuscules espacées.** Argument : le référentiel prévoit Mono pour « chiffres et rangs », mais Tempo montre qu une lecture en Sans est plus calme ; les chiffres tabulaires gardent l alignement. Les identifiants, SHA et diagnostics restent en Mono, au second niveau. À arbitrer par le gérant : le référentiel dit Mono pour les chiffres, la direction proposée y déroge pour Cockpit et le mentionnera comme **exception à acter**.

**D3. Une seule action recommandée, visible, avec « Pourquoi cette priorité ? » tiré des critères réels du moteur.** La première action est la PREMIÈRE URGENCE du moteur (`premiereAction`, CK:1558-1574), et les maquettes alignent les deux. Le tri réel (rapport L2, PR #608, `nexus-conseiller-classement.js:119-122`) est : palier, rang du tableau, impact en euros décroissant, identifiant, **sans critère de fraîcheur pour les plans** ; les signaux sont triés par palier, rang, détection la plus récente, impact, identifiant. « Pourquoi cette priorité ? » devra dire ce tri-là. **Les raisons que la page affiche aujourd hui (« la plus grave d abord », « la plus proche de son échéance d abord », CK:1561, 1564-1565) ne correspondent pas à ce tri** ; rien n est corrigé en phase A (A5, anomalie 8). Conséquence à connaître du gérant : une rupture récente vaut 0 € et passe derrière toute urgence chiffrée.

**D4. Urgences en cartes horizontales pleine largeur sur mobile, sans aucune troncature ; grille sur bureau, ordre du moteur.** Argument : lever les ellipses et les hauteurs fixes (168/136 px) supprime les textes coupés et rend le CLS prévisible ; la hauteur réservée vient de la carte réelle, pas d une constante.

**D5. Quatre états de chargement distincts et jamais de « 0 » inconnu.** En cours (squelette de la hauteur réelle), aucune urgence, indisponible, erreur (A4 section 2). Le « 0 » n apparaît que lorsque la lecture a abouti. Les infobulles « risque avéré / occurrence / rupture observée » sont prévues (bouton « i », toucher et survol) mais **les définitions canoniques n existent pas** dans `nexus-vocabulaire.js` : le gérant doit les fournir (A4 section 4).

## 3. Direction proposée, argumentée

| Sujet | Décision | Justification |
|---|---|---|
| Surfaces | valeurs Nuit de Tempo | D1 |
| Typographie | Sans partout, Mono pour technique, `tabular-nums`, titres de section en Sans 14/600 | D2 ; référentiel section 6 |
| Contrastes | AA vérifié, calculé (A3) ; `--text-dim` retiré du texte lu (2,58 à 3,10:1) ; ambre Jour à éviter sur `--t-raised` (4,46:1) | WCAG 2.2 : 4,5:1 texte, 3:1 grand texte et composants |
| Secteurs | couleurs EXACTES de Tempo : piste #22C7B8 (Jour #0F766E), boutique #C47A55 (Jour #7A4A3A), FDJ #A18BF2 (Jour #6246C9) ; distinctes des couleurs de statut ; qualifications du moteur de risques inchangées | A3 : toutes passent 4,5:1 sur panel |
| Pictogrammes | `NexusIcones` : Agir `mod-missions`, Organiser `mod-planning`, Développer `mod-evolution`, Suivre `mod-radar` ; emoji supprimés | référentiel section 5 |
| Carte | rayon 12 px, badges et boutons 8 px, une carte = une question | référentiel section 5 et 6 |
| Chiffre + unité | chiffre 30/600 (22 en carte d urgence) avec unité en 12,5 px atténué | Tempo T:97-98 |
| Technique | repliée au second niveau (« Informations techniques ») | référentiel : aucune donnée supprimée, elle descend d un niveau |

## 4. Structure cible (maquettes `maquettes/cockpit-*.html`)

1. **Bandeau photographique conservé** (immersif, cahier section 7) : NEXUS · PILOTER, titre, salutation, station plus lisible (13,5 px au lieu de Mono 11,5), Menu (44 px), aux proportions de Tempo (rayon 16, titre 38 puis 52 px). Hauteurs lues dans le code déployé : bandeau `min-height:176px` (`NEXUS-Cockpit-v2.html:353`), photo mobile de 170 px collée en haut avec fondu vers le bas (`nexus-banniere-station.js:128`), photo bureau à droite, largeur `clamp(560px,55%,900px)` sur toute la hauteur du bandeau, fondu à gauche (`nexus-banniere-station.js:126`). La règle `body.nexus-desktop .header{min-height:260px}` (`nexus-banniere-station.js:125`) est moins spécifique que celle de Cockpit (sélecteur d identifiant, `:353`) : la hauteur effective au bureau serait donc 176 px, **à confirmer par Guardian en navigateur**. Les maquettes posent un aplat rayé marqué « Photo de la station » (aucune photo réelle dans le dépôt public) à ces dimensions.
2. **Synthèse** : trois compteurs alignés (urgences, interventions, à organiser), jamais codés en dur, jamais « 0 » inconnu ; ligne de fraîcheur compacte ; première action recommandée avec « Pourquoi cette priorité ? ».
3. **Urgences** : cartes pleine largeur (mobile), grille de trois (bureau), lien englobant la carte, bouton « i » séparé de 44 px.
4. **Quatre piliers** (Agir, Organiser, Développer, Suivre) : deux colonnes sur mobile, quatre sur bureau, cartes entièrement cliquables.
5. **Actions** : chaque carte découpée en action attendue, fait constaté, contexte, échéance, source, statut ; une hypothèse n est jamais présentée comme un fait ; aucune responsabilité individuelle non établie ; l avertissement de donnée fragile reste visible sur l action qu il affaiblit.
6. **Niveau 2** : informations techniques repliées.

## 5. Chargement, mouvement, vocabulaire

Voir A4 (dont la section 2 bis : les deux résidus de CLS mobile mesurés par Guardian, causes probables et corrections, cible CLS 0) : quatre états (planche `etats-chargement-*.html`), survol bureau -2 px en 150 à 220 ms, appui mobile 0,98, `prefers-reduced-motion` respecté, infobulles au survol et au toucher.

## 6. Lots, mesures, risques

Voir A5 : cinq lots (R1 jetons, R2 typographie, R3 structure, R4 chargement, R5 mouvement et infobulles), une PR par lot, recette sur Test, contre-audit avant Production. Risque le plus fort : R3, car les épreuves 4b-* encodent l ancien rendu.

## 7. Ce qui reste à décider (gérant)

1. Valider D1 à D5, notamment l **exception au Mono pour les chiffres** (D2).
2. Fournir les trois définitions canoniques (risque avéré, occurrence, rupture observée).
3. Décider si les raisons affichées par la page doivent être alignées sur le tri réel (A5, anomalie 8 ; points L2 de la PR #608).
4. Valider le texte proposé pour l état « indisponible » (A4).
5. Accorder le GO du lot R1 (aucune réalisation avant).

## 8. Limites de cette phase

Aucun navigateur n a servi : la lisibilité réelle, les largeurs 320 à 1920 px, le CLS et le poids graphique ne sont pas vérifiés. Les maquettes, écrites à la main, doivent être regardées par Guardian. Le rapport L1 à L5 n est pas dans ce dossier. Les lignes marquées « ~ » des annexes A1 et A2 sont approximatives.
