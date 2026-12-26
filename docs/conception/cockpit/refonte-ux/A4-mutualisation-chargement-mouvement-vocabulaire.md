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

### 2 bis. Résidus de CLS mobile mesurés par Guardian (#409, 7732446339) : causes probables et corrections à prévoir

Mesures de Guardian en Production (4b-sexies, dbd88a3b) : mobile 390 CLS 0,016 ; mobile 1280 CLS 0,011. Ces résidus entrent dans cette phase ; cible : **CLS 0** aux deux largeurs. Lecture seule du code : les causes ci-dessous sont des hypothèses fondées sur le code, **non vérifiées en navigateur**.

| Résidu (rectangles de Guardian) | Cause probable dans le code | Correction à prévoir en réalisation (lot R4) | Cible mesurable |
|---|---|---|---|
| (a) Mobile 390 : deux décalages de 0,008 sur `urgencesSection`, haut 396 puis 411 (à 3,3 s) puis 396 (à 4,1 s), hauteur 444, 429, 444 : un bloc AU-DESSUS prend 15 px pendant la lecture du stock puis les rend | La synthèse (`#briefMini`) est re-rendue par `renderBriefMini()` (CK:1585-1621) à chaque étape, et son contenu change de longueur : titre d attente « Vos priorités opérationnelles : en cours, N pour l instant (stock en lecture) » (CK:1590) puis titre final ; ligne `synthese-meta` (CK:1594-1606, 15 px de hauteur de ligne, CK:418) qui apparaît, change ou disparaît selon les dates connues (« Date inconnue : … », import en retard). Au bureau ces lignes sont forcées sur une seule ligne (CK:419) ; **sur mobile elles passent à la ligne** et le nombre de lignes varie. 15 px correspond à la ligne de méta (15 px) ; le titre, lui, a une ligne de 17 px (CK:410) : le candidat le plus proche est donc la méta, sans que le code le prouve | (1) réserver la hauteur de la synthèse sur mobile : titre et méta chacun à une hauteur stable (nombre de lignes de la forme FINALE du dernier chargement, ou deux lignes maximum) tant que le stock est en lecture ; (2) ne pas écrire la méta avant que toutes les sources soient lues, ou la garder à nombre de lignes constant ; (3) un seul rendu final de la synthèse plutôt que des rendus intermédiaires qui changent le texte d attente. Aucun calcul touché : seul l affichage du même texte est retardé ou réservé | haut de `urgencesSection` identique (±0 px) entre « prêt » et « stock lu » en 390, 375, 320 ; CLS 0 |
| (b) Mobile 1280 : CLS 0,010 à 649 ms, `entete-texte` de 31 à 71 px de haut, `nsk-body` de 188 à 217 (l en-tête grandit de 29 px au premier rendu) | Le bandeau est un squelette (`#nexus-header`, `min-height:176px`, CK:351-355) dont le contenu est remplacé par `header.innerHTML` (CK:2241-2255). Les cases du squelette `ck-sq-greet` et `ck-sq-station` n ont **aucune hauteur propre** (CK:381-382 : largeur seulement) et contiennent `&nbsp;` ; la ligne réelle a `greet` à 16 px/1,3 (CK:360) avec, en plus, le badge de poste (`role-badge`, CK:82-85) et la ligne `station` : leur hauteur cumulée diffère de celle du squelette. La rangée `cockpit-id` n est protégée que par `min-height:44px` (CK:356). Le chiffre « 31 px » ne correspond à aucun bloc que le code connaît pour `entete-texte` (le surtitre et le titre dépassent déjà 31 px) : **le sélecteur de la mesure est peut-être un autre `.entete-texte`** (celui de la bannière photo, `nexus-banniere-station.js:122-131`) ; à confirmer par Guardian | donner aux deux cases du squelette la hauteur EXACTE des lignes réelles (greet à 20,8 px, station à sa ligne), réserver la largeur du badge de poste, et fixer `min-height` sur `.id` ; vérifier que `nexus-banniere-station.js` n ajoute pas sa propre hauteur au premier rendu (`min-height` 150/260 px dans son CSS) | rectangle de `#nexus-header` et de `.entete-texte` identique entre le premier rendu et « prêt » (±0 px), CLS 0 en 1280 mobile et en 390 |

Lecture : aucun de ces deux résidus ne vient d un moteur ; ils sont de pure mise en page. Ils sont rattachés au lot R4 (A5), avec un contrôle de rectangles en recette, à mesurer par Guardian.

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
