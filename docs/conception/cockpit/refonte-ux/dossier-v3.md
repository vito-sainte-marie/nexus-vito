# Cockpit : refonte UX/UI, optimisation ergonomique (maquettes v3)

Statut : conception et maquettes, **aucun code de production**. La direction artistique de la V2 est validée par le gérant et **conservée sans changement** (bandeaux photo, logos, pictogrammes, palette, typographie, surfaces, bordures, compteurs, navigation réelle, couleurs de secteur, « Pourquoi » replié, Jour et Nuit). `maquettes-v2/` est la référence de comparaison : seuls des attributs `data-info` y ont été ajoutés (voir section 6). Cockpit reste plus concis que Tempo.

**Je n ai pas de navigateur** : rien n a été vu ni mesuré. Tous les chiffres de hauteur de ce dossier sont des estimations par calcul (marge d erreur de l ordre de 15 %), à remplacer par la mesure de Guardian.

## 1. Fichiers et URL

| Fichier | URL de paramètres |
|---|---|
| `maquettes-v3/cockpit-mobile.html` | `?theme=jour\|nuit` `&etat=replie\|deplie` `&ordre=actuel\|variante` |
| `maquettes-v3/cockpit-bureau.html` | `?theme=jour\|nuit` `&etat=replie\|deplie` `&cadre=macbook` |

Exemples : `cockpit-mobile.html?theme=jour&etat=replie&ordre=variante`, `cockpit-bureau.html?theme=nuit&etat=deplie&cadre=macbook`. `maquette-v3.css` et `maquette-v3.js` sont propres à la v3 ; les copies verbatim (`tempo-reel.css`, `cockpit-entete-reel.css`, `sidebar-bureau-reelle.css`, `barre-mobile-reelle.css`) sont celles de `maquettes-v2/`, référencées par chemin relatif. `?ordre=` n a d effet qu en mobile.

## 2. Changements, un par un, avec la règle du référentiel v1.2

| # | Changement | Règle (réf. = référentiel v1.2) |
|---|---|---|
| 1 | **Action prioritaire en cinq éléments** : action brève (« Recompter la caisse », 20 px), contexte (« Poste Exemple 2 · Quart de clôture »), indicateur (« 120 € », 30 px, le plus grand texte), échéance (« Écart constaté · À traiter aujourd hui »), accès « Voir le détail » et « Pourquoi cette priorité ? » (les deux repliés). Source, rang, identifiant, impact, action complète passent dans « Voir le détail ». L avertissement qui pèse sur la décision (ventes lues au 10/12) reste visible, sur une ligne. Le sens métier ne change pas : même action, même urgence, même tri | réf. § 6 règle 1 (une carte, une question), règle 2 (chiffre principal = plus grand texte), règle 8 (rien n est supprimé, cela descend d un niveau), règle 10 (pas de paragraphe de plus de 3 lignes), règle 11 (donnée incertaine dite sur la carte), § 3 budget du premier écran |
| 2 | **Urgences façon indicateurs Tempo** : par carte, domaine + pictogramme, qualification (badge réel), **chiffre principal** (28 px, `valeur` + `unité` de Tempo), contexte court (une ligne), action attendue (verbe), « Voir le détail ». Le texte long, la source et la qualification complète sont dans le détail : rien n est perdu ni tronqué, les éléments nécessaires à la décision restent visibles. Au bureau, les cartes d une même rangée partagent leurs lignes (grille `subgrid`) : les chiffres sont à la même hauteur ; sans `subgrid`, repli par hauteur minimale | réf. § 6 règle 1, 2, 4 (action = verbe : « Recompter », « Confirmer », « Contrôler »), règle 8, règle 9 (ordre de lecture), règle 10 (quatre données par carte) |
| 3 | **Variante d ordre mobile, À VALIDER** (`?ordre=variante`) : bandeau, synthèse, action prioritaire, Pilotage opérationnel, urgences, actions et détails. Les urgences y sont en **version compacte** : cinq lignes (domaine, qualification, chiffre), chacune s ouvre sur son contexte, son action et son texte long ; les cinq sont listées, aucune n est masquée. Ordre du moteur inchangé. L ordre « actuel » (`?ordre=actuel`) est celui de la v2 | réf. § 3 niveaux de lecture (1 : où en suis-je, 2 : que faire), règle 9 (grave avant secondaire) : voir le risque ci-dessous |
| 4 | **320 px**, sans réduire la taille des caractères : bandeau de test sur une ou deux lignes, en-tête à 132 px au lieu de 176 (marges, bouton Menu à 8 px du bord, surtitre moins décalé), rôle déplacé sur la ligne de la station (plus de retour à la ligne de la salutation), date fondue dans la ligne de fraîcheur, compteurs en une seule bande de trois cellules (libellés entiers sur une ligne, picto de 20 px), marges verticales réduites, barre inférieure à 48 px au lieu de 56 px avec `env(safe-area-inset-bottom)` conservé | réf. § 3 budget du premier écran ; skill `nexus-design-experience` (cibles tactiles de 44 px conservées : Menu, boutons, lignes) ; réf. § 6 règle 10 |
| 5 | **Format** : espace insécable avant « € » et avant les unités, séparateur de milliers insécable fin (« 1 850 L », « 1 240 € »), virgule décimale (« 1,8 jour »), chiffres tabulaires, chiffres alignés par rangée, cadres qui épousent leur contenu (aucune hauteur fixe) | réf. § 5 charte et Tempo (`toLocaleString('fr-FR')`, `NEXUS-Tempo-v2.html` valeur/unité lignes 97-98) |

**Risque de la variante d ordre** : en plaçant le Pilotage opérationnel avant les urgences, une urgence peut descendre sous la ligne de flottaison. Atténuations dans la maquette : le compteur « Urgences » (bordure d alerte) et l action prioritaire, qui est la première urgence du moteur, restent au-dessus. C est à Guardian et au gérant de dire si cela suffit ; **ce n est pas un acquis**. Ordre du moteur inchangé dans les deux cas, et la section « Pilotage opérationnel » garde ses quatre axes.

## 3. Calcul raisonné de ce que v3 gagne avant le premier défilement (estimations)

Hypothèses : écrans 320 × 568, 375 × 667 et 390 × 844 ; la barre inférieure recouvre le bas de l écran (64 px, 56 px à 320 en v3) ; hauteurs de lignes tirées des CSS (en-tête 176 px + 12 px de marge ; compteurs 72 px ; carte d action v2 environ 330 px ; v3 environ 216 px à 375 et 390 et 235 px à 320). Texte « DONNÉES DE TEST » : 3 lignes (60 px) en v2 à 320, 2 lignes en v3 (40 px).

| Écran | Hauteur utile | Début de l action prioritaire v2 → v3 | Fin de l action prioritaire v2 → v3 | Éléments `data-info` entièrement visibles v2 → v3 (ordre actuel) |
|---|---|---|---|---|
| 320 × 568 | environ 504 (v2), 512 (v3) | 480 → 300 | 810 → 535 (coupée par la barre de quelques px) | 3 compteurs → 3 compteurs, action prioritaire quasi entière |
| 375 × 667 | environ 603 | 408 → 357 | 738 → 573 | 3 → 4 (l action prioritaire passe entièrement) |
| 390 × 844 | environ 780 | 408 → 357 | 738 → 573 | 4 → 5 (la première urgence, chiffre compris, apparaît) |

En ordre « variante » à 390 × 844 : compteurs, action prioritaire et deux tuiles d axe visibles, urgences sous la ligne ; en urgences compactes, les cinq lignes tiennent en environ 330 px au lieu de 950 px pour les cartes. **Ces valeurs sont des estimations de lecture de CSS** ; la mesure par `data-info` de Guardian les confirmera ou les corrigera.

## 4. `data-info` (mesure de Guardian)

Présents dans v3 (mobile et bureau, 18 éléments chacun) : `compteur : <libellé>` (3), `action prioritaire` (1), `chiffre d urgence : <domaine>` (5 cartes ; en mobile « variante », 5 lignes compactes en plus, masquées en ordre actuel), `tuile d axe : <nom>` (4).

## 5. Ce que je n ai pas pu vérifier

Rendu et hauteurs réelles à 320, 375, 390, 1280 et 1440 px ; que « Interventions » tienne dans une cellule à 320 px (estimé à 82 px pour 86 px utiles) ; le comportement de `subgrid` selon le navigateur ; l effet réel de la variante d ordre sur la visibilité des urgences ; Safari iOS (barres et zones de sécurité).

## 6. `data-info` dans la v2

Ajoutés par script à `maquettes-v2/cockpit-mobile.html` et `cockpit-bureau.html` (13 éléments chacun : 3 compteurs, 1 action, 5 chiffres d urgence, 4 tuiles d axe). Contrôle : après retrait des attributs `data-info`, le diff avec la version précédente est vide ; le rendu et la structure sont donc inchangés. `cockpit-chargement.html` n est pas touché.

## 7. À faire valider

1. La variante d ordre mobile (section 2, risque ci-dessus) et la forme compacte des urgences.
2. Le contenu des cinq éléments de l action prioritaire, notamment « Écart constaté · À traiter aujourd hui » (texte de test, à confirmer comme libellé de réalisation).
3. À 320 px, la bande de compteurs sans carte séparée (écart avec la v2 sous 360 px).
4. En attente du gérant, non tranchés ici : D2, les trois définitions canoniques, L2.
