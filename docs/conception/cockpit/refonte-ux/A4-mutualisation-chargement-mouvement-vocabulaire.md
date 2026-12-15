# Annexe A4 : mutualisation, états de chargement, mouvement, vocabulaire

Règle générale : on RÉUTILISE ce qui existe, on ne touche aucune autre page, on ne dégrade pas Tempo. Tempo n est modifiée par aucune proposition ci-dessous.

## 1. Carte de mutualisation

| Élément | Aujourd hui Tempo | Aujourd hui Cockpit | Proposition | Réutilisation |
|---|---|---|---|---|
| Jetons de couleur | `--t-*` définis dans la page (T:27-41) | `--bg`, `--panel`… propres, `--t-*` en alias (CK:137) | Cockpit redéfinit ses valeurs Nuit sur celles de Tempo ; Jour inchangé (identique) | valeurs de T:27-35 copiées dans les jetons de Cockpit, aucun fichier partagé nouveau |
| Typographie | Plex Sans, Mono pour la période seule | Plex Mono sur 61 occurrences | Mono réservé au technique ; chiffres en Plex Sans `tabular-nums` | `font-variant-numeric` déjà prévu par `nexus-mouvement.css:65` (`.m-count`) |
| Surface / carte | `.carte` 14 px, `.colonne` 12 px | 12 px | 12 px pour les cartes (référentiel section 5), 8 px badges et boutons | classes de Cockpit existantes, valeurs de jetons |
| Nombre + unité | `.valeur .nb` 30/600 + `.unite` 12,5 | `.urg-montant` Mono 22/700 | même gabarit pour les chiffres de synthèse et d urgence | à écrire une fois dans la feuille de Cockpit ; pas de nouveau module |
| Titre de section | `.titre-section` 11 px, majuscules, .1em | `.section-title` Mono 11 px, .12em | titre en Sans 14/600 sans majuscules espacées (voir direction) | feuille de Cockpit |
| Badge | `.niveau`, `.pastille` | `NexusBadgeEtat` | garder `NexusBadgeEtat` (moteur de qualification inchangé) | `nexus-badge-etat.js` tel quel |
| Lien de détail | `.detail-btn` 13/600, 44 × 44 | `.plan-lien` Mono 11,5 | 13/600 Sans, zone 44 px | feuille de Cockpit |
| Pictogramme | aucun module | `NexusIcones` (tuiles 48 px, urgences 20 px) + emoji en dur | pictogrammes `NexusIcones` partout, emoji supprimés | `nexus-icones.js` (ids ci-dessous) |
| Squelette | aucun | `nexus-skeleton.js/.css` | garder, rendre stable (section 2) | `nexus-skeleton.*` |
| État vide | « Donnée absente » | `.groupe-vide`, `.nsk-msg` | quatre états (section 2) | `nexus-skeleton.*` |
| Mouvement | translateY(-3px) scale(1,015) .2 s (T:177) | idem sous `(hover: hover) and (pointer: fine)` | translateY(-2px) 150 à 220 ms, sans scale, sur Cockpit seulement | jetons `--m-*` de `nexus-mouvement.css` |
| Infobulle | aucune | attribut `title` seul (CK:1616, 1618) | bouton « i » + `popover` (survol ET toucher) | HTML natif, pas de module |

Pictogrammes retenus (ids de `nexus-icones.js`, fichiers sous `assets/icones/v2/<id>/<id>@1x.webp`, jamais dessinés) : Agir = `mod-missions`, Organiser = `mod-planning`, Développer = `mod-evolution`, Suivre = `mod-radar` (déjà ceux de Cockpit). Urgences : `mod-scanner-stock` (Stock), `mod-dates-courtes`, et pour la caisse l existant. Aucune icône manquante identifiée pour la synthèse ; si l une manque en réalisation, elle est demandée sur #383.

## 2. États de chargement du bloc Urgences (quatre états distincts)

Constat : `.urg-attente` montre aujourd hui « Lecture du stock en cours » (texte technique) dans une case de 168 px (136 px à partir de 700 px). 

| État | Quoi montrer | Dimensions | Texte |
|---|---|---|---|
| 1. En cours | cases squelette (`nexus-skeleton`), nombre = celui des cartes attendues si connu, sinon une | hauteur égale à une carte d urgence réelle (valeur de la carte, pas 168 fixe) | aucun texte technique ; `aria-busy` + libellé accessible « Lecture en cours » |
| 2. Aucune urgence | un message d une ligne | hauteur d un message | « Aucune urgence qualifiée pour le moment. » |
| 3. Indisponible | message + les blocs voisins restent lisibles | hauteur d un message | « Les urgences ne peuvent pas être établies : une des lectures nécessaires est indisponible. » (texte PROPOSÉ, à valider) |
| 4. Erreur | message + « Réessayer » | hauteur d un message | « Lecture impossible pour le moment. » (texte déjà en place) |

Les compteurs de synthèse n affichent JAMAIS « 0 » tant que la valeur est inconnue : un tiret ou un squelette de même largeur. CLS visé : 0 ; la réserve (`#urgencesReserve`) est conservée et dimensionnée sur la carte réelle. Rien de ceci n est mesuré ici.

## 3. Mouvement

| Cas | Règle proposée | Référence |
|---|---|---|
| Survol bureau (cartes d urgence, piliers) | translateY(-2px), 150 à 220 ms (`.18s`), ombre légère ; seulement sous `(hover: hover) and (pointer: fine)` | référentiel section 11 (carte 2 px) ; Cockpit CK:488-490 |
| Appui mobile | `:active` scale(0,98), 100 ms, sans autre effet | référentiel section 11 (appui 0,98) |
| Chiffres | apparaissent seulement quand la donnée est réelle ; compteur de 90 % à 100 % en 450 ms max | référentiel section 11 |
| Animation | jamais de rebond ni de halo ; rien qui allonge la page de plus de 600 ms | référentiel section 11 |
| `prefers-reduced-motion` | toutes transitions et animations coupées (déjà en CK:499-502, conservé) | CK:499 |
| Urgences | aujourd hui `animation:none !important` (CK:402) : conservé pour ne pas créer de décalage | CK:402 |

## 4. Vocabulaire : infobulles « risque avéré », « occurrence », « rupture observée »

Consigne : définitions canoniques de `nexus-vocabulaire.js`, n en inventer aucune. **Constat : aucune des trois n y figure.**

| Terme | Où il existe | Ce qui manque |
|---|---|---|
| risque avéré | libellé `Risque avéré` (`nexus-risques-moteur.js:71`) et règle A du moteur (`:178-186`, impact mesuré ou récurrence d au moins 5 : `:134`) | pas de définition destinée au lecteur dans `nexus-vocabulaire.js` |
| occurrence | commentaire du moteur (`:87`, « nombre d occurrences du signal dans la fenêtre ») ; **attention** : `nexus-vocabulaire.js:1034` utilise `occurrences` pour des « jours complets », autre sens | aucune définition lecteur ; risque de confusion de sens |
| rupture observée | `ruptureObservee` du moteur (preuve d un risque avéré, test `test_risques_rq_c1_moteur_20261129.js:62`), règle `R-STOCK-REEL-RUPTURE` | aucune définition lecteur (`nexus-vocabulaire.js:129` ne connaît que « Rupture imminente » et « Risque de rupture ») |

Décision à prendre : le gérant (ou son arbitre) fournit les trois définitions ; elles sont ajoutées à `nexus-vocabulaire.js` en réalisation, puis lues par l infobulle. La maquette montre le mécanisme (bouton « i », `popover` natif, 44 px, utilisable au toucher et au clavier) avec un texte explicitement provisoire.
