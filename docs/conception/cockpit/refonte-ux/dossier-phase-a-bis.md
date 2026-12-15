# Cockpit : refonte UX/UI, phase A bis (réponse au contre-audit du gérant)

Statut : conception et maquettes, **aucun code de production**, aucune migration, aucune lecture de Production. GO de réalisation non accordé. Cette PR se lit seule : l audit (A1 à A5) et le dossier de la phase A (`00-dossier-de-conception.md`) y sont repris tels qu ils sont dans la PR #607 ; ce dossier-ci les complète et les corrige.

**Ce que je n ai pas pu faire : ouvrir un navigateur.** Rien de ce qui suit n a été vu à l écran ni mesuré. Les maquettes sont vérifiées par lecture (chemins relatifs résolus, HTML bien formé, absence de `#hex` et de `?v=`) ; le rendu, les largeurs 390, 1280 et 1440 px, les contrastes en situation et le CLS restent à la recette de Guardian.

Règles de référence : référentiel v1.2 (`docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, abrégé « réf. » : § 3 niveaux de lecture, § 5 charte, § 6 règles de lisibilité numérotées 1 à 11, § 11 mouvement) et skill `nexus-design-experience`.

## 1. Les maquettes (`maquettes-v2/`)

| Fichier | Contenu | Paramètres d URL |
|---|---|---|
| `cockpit-mobile.html` | page complète en vue mobile (390 px visé, colonne de 430 px au plus) | `?theme=jour\|nuit` `?etat=replie\|deplie` |
| `cockpit-bureau.html` | vue bureau avec la barre latérale réelle (1280 et 1440 px visés) | idem, plus `?cadre=macbook` : trace la fin de la zone utile 1440 × 900 |
| `cockpit-chargement.html` | planche des sept situations de chargement | `?theme=jour\|nuit` |

Exemples : `cockpit-mobile.html?theme=nuit&etat=replie`, `cockpit-bureau.html?theme=jour&etat=deplie&cadre=macbook`. `etat=deplie` ouvre : « Pourquoi cette priorité ? », le détail de la première intervention, l axe Agir et l infobulle de la deuxième urgence ; `replie` laisse tout fermé. Les composants restent cliquables dans les deux états.

**Ressources réelles, aucune feuille approximative** :
- photo d en-tête : `assets/cockpit/cockpit-entete-{jour,nuit}-1200.webp`, celles que Cockpit charge (`NEXUS-Cockpit-v2.html:2182`) ; logo : `assets/vito-logo.png` (le logo réel vient de la base, il est remplacé ici par celui du dépôt) ;
- scripts et feuilles réels chargés tels quels : `nexus-theme.js`, `nexus-entete.css`, `nexus-mouvement.css`, `nexus-skeleton.css`, `nexus-banniere-station.js` (il injecte les règles réelles du bandeau photographique), `nexus-badge-etat.js` (badges réels), `nexus-navigation.js` (registre réel de la navigation) ;
- `tempo-reel.css` : copie verbatim de la feuille de `NEXUS-Tempo-v2.html` (lignes 24 à 228), jetons `--t-*` compris ; `cockpit-entete-reel.css` : copie verbatim des règles d en-tête de Cockpit (`NEXUS-Cockpit-v2.html:353-359`) ; `sidebar-bureau-reelle.css` : copie verbatim de la feuille de `nexus-desktop.js` (lignes 121 à 401) ;
- icônes : `assets/icones/v2/<module>/` (`@1x`, `@2x`, `@3x`, `-24.svg`), les mêmes ids que `nexus-icones.js` ; vérifiés un par un.

**`#hex` : inévitables dans exactement deux fichiers**, tous deux des copies verbatim générées par script : `tempo-reel.css` (Tempo n expose ses jetons dans aucun fichier partagé) et `sidebar-bureau-reelle.css` (la barre latérale réelle est codée en littéraux dans `nexus-desktop.js`, voir anomalie 3). Aucun autre fichier de maquette n en contient (contrôle fait). Aucun `?v=`.

Le petit script `maquette-v2.js` est de la maquette : thème, état, et reconstruction de la barre latérale à partir du registre réel. Il ne lit aucune donnée.

## 2. Les dix points du contre-audit, un par un

**1. Identité.** Bandeau photographique réel (photo Cockpit par thème, fondu et masque réels du bandeau), logo, surtitre NEXUS · PILOTER, titre, salutation, station, Menu. Hauteurs réelles : bandeau `min-height:176px` (`NEXUS-Cockpit-v2.html:353`), photo mobile 170 px en haut (`nexus-banniere-station.js:128`), photo bureau à droite `clamp(560px,55%,900px)` (`:126`). Règle : réf. § 3 bloc A (identité : illustration, titre, station), et la photo ne porte aucune information (décorative, `alt` vide). Non vérifié : la hauteur effective au bureau (176 ou 260 px selon la spécificité des deux règles).

**2. Vraie finition Tempo.** Les composants de Tempo sont réutilisés sous leurs classes réelles : `.carte`, `.titre-section`, `.valeur .nb` et `.unite` (30/600 et 12,5 px, `NEXUS-Tempo-v2.html:97-98`), `.pill`, `.detail-btn` (13/600, 44 px, :211), `.act.a-piste|a-boutique|a-fdj` (cadre de 1,5 px à 85 %, :93), rayons 12 et 14 px, bordures `--t-line`. Chiffres en Plex Sans à chiffres tabulaires (`tabular-nums`). Règle : réf. § 5 charte (jetons `--t-*` de référence) ; exception demandée au gérant : réf. § 6 règle 2 prévoit du Plex Mono pour le chiffre principal, la direction l en écarte (**D2, en attente du gérant**, non tranchée ici). Contrastes : A3 (calculés ; `--text-dim` retiré du texte lu).

**3. Compteurs.** Trois indicateurs cliquables, pictogramme et chiffre sur une seule ligne, 72 px de haut au plus (mobile) : Urgences (`mod-cockpit`), Interventions (`mod-missions`, comme l axe Agir), À organiser (`mod-planning`, comme l axe Organiser). La cohérence tient à ce que les interventions sont le compte d Agir et les actions à organiser celui d Organiser dans le calcul existant (`phraseTotal`) : on ne recalcule rien. Règle : réf. § 3 bloc B (3 ou 4 cartes, unité visible) et § 6 règle 3 (un même chiffre une seule fois au niveau 1). Un compteur inconnu s affiche en attente, jamais « 0 » (point 9).

**4. Action prioritaire courte.** Action (17 px/600), indicateur principal (« 120 € d écart », valeur de test), échéance (pastille), source et statut visibles tout de suite ; « Pourquoi cette priorité ? » replié par défaut. Le texte déplié dit le **tri réel du rapport L2** (PR #608) : palier, rang du tableau, impact en euros décroissant, identifiant, **sans critère de fraîcheur pour les plans**, et signale que les raisons affichées aujourd hui par la page (« la plus grave d abord », « la plus proche de son échéance d abord ») ne correspondent pas à ce tri. Texte provisoire, **L2 en attente du gérant**. Règles : réf. § 6 règles 5 et 10 (explication derrière un chevron, pas de paragraphe de plus de 3 lignes), règle 9 (décision avant preuve). La première action est la première urgence du moteur (cohérent avec l ordre des urgences de la maquette).

**5. Urgences.** Cinq urgences de domaines différents (Caisse, Stock, Carburant, FDJ, Inventaire), cartes horizontales pleine largeur en mobile, aucune troncature (`overflow-wrap:anywhere`, pas de `line-clamp`). Le chiffre (montant, quantité, jours, comptages) est mis en valeur dans le gabarit « valeur + unité » de Tempo (24 px). Couleurs de secteur : Carburant `a-piste`, Stock et Inventaire `a-boutique`, FDJ `a-fdj` (cadre de 1,5 px, couleurs exactes de Tempo) ; **la Caisse n a pas de secteur** dans la maquette (hypothèse à valider). Qualifications : « Risque avéré », « Rupture observée », « Écart critique », « Anomalie à expliquer » sont les libellés des moteurs, rendus par les badges réels (`nexus-badge-etat.js`) ; le texte porte le sens, jamais la couleur seule (réf. § 6 règle 11 et § 5). Les infobulles (« i », 44 px, `popover`) servent au toucher et au clavier ; leur texte est un renvoi explicite : **aucune définition canonique n existe** (en attente du gérant).

**6. « Pilotage opérationnel ».** Le titre remplace « Mes quatre piliers ». Les quatre axes gardent leurs pictogrammes NEXUS (`mod-missions`, `mod-planning`, `mod-evolution`, `mod-radar`), chiffre 28/600, intitulé 14/600, aide d une ligne ; carte entièrement cliquable (`button`, `aria-expanded`), deux colonnes en mobile, quatre en bureau. Survol de 2 px, appui à 0,98 (réf. § 11 règle 5). Un seul niveau de chevron (réf. § 3).

**7. Interventions.** La page principale montre, par intervention : intitulé, gravité, échéance, statut et, quand il pèse sur la décision, l avertissement (« ventes lues au 10/12 : à vérifier sur la situation actuelle »). Les six champs (action attendue, fait constaté, contexte, échéance, source, statut) sont dans « Voir le détail ». Règles : réf. § 6 règles 8 (rien n est supprimé, cela descend au niveau 3) et 11 (la donnée incertaine le dit sur la carte). Un fait n est jamais mêlé à une hypothèse : le contexte dit « aucune cause supposée ».

**8. Bureau.** Pas un mobile étiré : synthèse en deux colonnes (action prioritaire à gauche, trois indicateurs à droite), cinq urgences sur une grille de six colonnes (trois puis deux, aucune case vide), quatre axes en une rangée, panneau des interventions sur deux colonnes. La barre latérale est la barre réelle : classes, CSS et registre (`nexus-navigation.js`, 7 groupes, 40 entrées) de `nexus-desktop.js` ; liens neutralisés (`#`). Les entrées sans pictogramme v2 gardent l emoji comme en production. Le bouton Menu du bandeau est masqué en bureau (règle réelle `nexus-desktop.js`).

**9. Chargement.** Sept situations dans `cockpit-chargement.html` : lecture en cours, aucune urgence, indisponible, erreur, premier chargement, changement de station, changement d utilisateur. Règle commune : **« Aucune urgence » n apparaît que si toutes les lectures nécessaires ont abouti** ; en cas d évaluation incomplète, de lecture indisponible ou d erreur, c est un état distinct. Squelettes réels (`nexus-skeleton.css`), hauteur d une carte réelle (CLS 0 visé). Rien de la station ou de l utilisateur précédent n est montré pendant un changement. Les causes probables des résidus de CLS mobile mesurés sur #409 restent dans A4, section 2 bis.

**10. Maquettes fidèles.** Mobile et bureau, Jour et Nuit, repère 1440 × 900 ; états repliés et dépliés ; données de test de la densité de Cockpit (5 urgences de domaines différents, six interventions de libellés longs, plusieurs actions par axe), fictives, bandeau « DONNÉES DE TEST ».

## 3. Anomalies observées (rapportées, non corrigées)

1. `--text-dim` Cockpit Nuit sous 3:1 (A3). 2. Manrope non chargée par Cockpit (A5). 3. La barre latérale réelle est codée en littéraux (`nexus-desktop.js:121-401`) : elle ne suit pas les jetons `--t-*`. 4. Un module du registre (« Objectifs de la station ») n a pas de `mod-objectifs-station-24.svg` dans `assets/icones/v2/` : vérifier si la barre réelle retombe sur l emoji. 5. Voir A5 pour les autres (emoji en dur, raisons « Pourquoi » ne correspondant pas au tri réel).

## 4. À faire valider

D1 à D5 de `00-dossier-de-conception.md` sont inchangés, sauf D3 aligné sur le rapport L2. **En attente du gérant, non tranchés ici** : D2 (exception au Mono), les trois définitions canoniques (risque avéré, occurrence, rupture observée), L2. Nouvelles décisions de conception à valider : trois indicateurs liés aux axes (point 3), la Caisse sans couleur de secteur (point 5), « Aucune urgence » réservé à une évaluation complète (point 9), le texte des états 3, 6 et 7.
