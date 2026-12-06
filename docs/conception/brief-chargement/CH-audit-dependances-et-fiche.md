# Lot CH : refonte de l'expérience de chargement du Brief

Audit des dépendances et fiche de conception, **sans code**. Demande du gérant du 06/12/2026 (Guardian 7463944986). Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 (skill `nexus-design-experience`, présent dans `.claude/skills/`, absent de la liste des skills de la session : je l'ai lu dans le dépôt). Base : `production` à 967b045. Lecture seule du code ; aucune mesure faite pour ce document (les mesures de référence sont celles de R0).

## 1. Ce que le Brief fait aujourd'hui

**Un seul rendu, à la toute fin.** `construireBrief()` (NEXUS-Brief-v1.html:691) enchaîne ses lectures, assemble un objet unique `BRIEF`, puis `renderBrief()` (l.1927) remplace tout le contenu d'un seul `root.innerHTML`. Aucune section n'apparaît avant que tout soit prêt. Mesure R0 : premier affichage 600 à 770 ms, rendu complet (qui est aussi la première section) 1,9 à 3,5 s, 137 requêtes, 44 doublons, une tâche longue de 54 ms à froid.

**Ce qui est affiché pendant l'attente** (à supprimer) :
- `.plans-loading` (l.112, 414-418) : avatar `nexus-avatar.png` en rotation continue (`nexusSpin` 1,3 s, l.113-114), « NEXUS interroge votre activité » avec points animés, `#briefLoadingChecklist`.
- `demarrerAnimationChargement()` (l.2227) : changements de message en fondu, coches par secteur (`tickSecteur`), et une séquence finale à **délais fixes** (« Croisement des signaux », +500 ms « Hiérarchisation des priorités », +1000 ms « Préparation du Brief ») qui ne reflète aucune étape mesurée. C'est le « délai ajouté pour prolonger une animation » que la demande interdit. Elle disparaît avec l'écran.

**Ce qui existe déjà et qu'on garde** (le lot évolue, il ne repart pas de zéro) :
- `nexus-skeleton.js` : états `wait, loading, ready, refresh, error, empty, unavailable`, `charge(el, fournisseur, {page, relancer})`, zone vivante pour lecteurs d'écran, bouton « Réessayer », sortie longue après 5 s.
- `nexus-reveal.js` : compteurs (départ 90 %), apparition des sections (`nsk-ready`), transition de valeur, jetons `--m-*`.
- `nexus-mesure-reveal.js` : instrument (structure, chiffre, complet, allongement, CLS, tâches longues).
- `#nexus-header` à hauteur réservée (min-height 120/148 px) et `#briefRoot` à `min-height:70vh` : CLS du Brief déjà mesuré à 0 en V2 Reveal. Le squelette actuel est **un bloc vide avec l'écran d'attente dedans**, pas des squelettes à la forme des composants.
- Deux sections déjà asynchrones et indépendantes : `chargerEvolution()` et `chargerObjectifsPotentiel()` (lancées après le rendu, l.2009-2010), plus l'alerte de connexion et la sonde.
- **Un rendu partiel qui existe déjà sans être dit** : le Brief s'assemble d'abord sur les signaux de risque déjà enregistrés (B0-perf-3), puis `brief.requalification` ré-assemble et ré-affiche (l.2078) si la qualification du jour change quelque chose de visible. Donc Décisions, Vigilance, Risques, Impact et lectures peuvent changer après un premier affichage présenté comme complet. La règle « un agrégat incomplet n'est jamais présenté comme définitif » s'applique déjà aujourd'hui à ce cas.

## 2. Audit des dépendances : qui attend quoi

Étage 0 = disponible sans lecture de données du Brief. Étages suivants = chaînes de lecture existantes de `construireBrief` (l.691-1235).

| Étage | Lectures (chargeurs) | Arrive |
|---|---|---|
| 0 | Identité de la station (`STATION_CONFIG`), rôle, thème, titres de sections | dès l'authentification |
| 1 | Lignes produits (`chargerProductsLignes`), natures, cible de marge, fuseau, marge officielle (`pMargeOfficielle`) : 4 à 5 lectures qui partent ensemble | ~premières centaines de ms |
| 2 | `calculerFacteurs` (Indice : évolution, marge réelle, paire de périodes) et `analyserPeriodes` : calcul local sur l'étage 1 | juste après l'étage 1 |
| 3 | Grande vague de 16 chargeurs en parallèle : Marge+, constat Tempo, Advisor, caisse, stock, rappels, candidats FDJ (+ résumé FDJ), Coach, alertes d'inventaire (2), contrôles Verify, missions, **Carburants avec repli (3 vagues internes)**, agrégation caisse 30 j, commande carburant | la plus longue : fixe la fin du chargement |
| 3 bis | Signaux de risque enregistrés et jour de la station : partis avant la grande vague, attendus à l'assemblage | |
| 4 | Assemblage (`assemblerBrief`) : secteurs, lectures, Boussole, décisions, vigilance, risques, impact, synthèse | immédiat après 3 |
| 5 | Requalification des risques (écrit en base) : peut ré-assembler | après le premier rendu |

Correspondance sections du Brief → données (d'après `renderBrief`, l.1943-1965) :

| Section | Rendue par | Données réellement nécessaires | Peut s'afficher dès |
|---|---|---|---|
| En-tête : visuel, station, navigation | `majEnteteZ1` (gabarit déjà posé) | station : étage 0 ; période : étage 2 ; « Données au » : max des dates des 4 secteurs RÉEL | structure à l'étage 0 ; date quand les 4 cartes sont prêtes |
| Carte Boutique | `renderZ2` + secteur Commerce | `facteurs` (étages 1-2) | étage 2 |
| Carte Marge boutique | idem | `facteurs.margeOfficielle` + Marge+ (étage 3, une lecture) + signaux Marge qualifiés (étage 5) | étage 2 pour taux et marge brute ; badge de maîtrise **pas définitif avant l'étage 5** |
| Carte Carburants + bloc Carburants du bas | `renderZ2`, `renderCarburants` | `chargerCarburantsBriefAvecFallback` seul (3 vagues internes) | dès que cette lecture rend, indépendamment des 15 autres |
| Carte FDJ | `renderZ2` | `chargerCandidatsFdj` (résumé) + Coach | dès que ces deux lectures rendent |
| Trois lectures, Brief du jour (hero, synthèse), Boussole | `renderHeroEtSynthese`, `renderBoussole` | **les cinq secteurs**, donc toute la grande vague (Opérations : 7 chargeurs) | étage 4 |
| Ce qui a changé, Forces, Freins, Lecture du directeur | `renderCeQuiAChange` etc. | dérivés des secteurs (étage 4) | étage 4 |
| Décisions, Vigilance, Risques | `renderDecisions`, `renderWatchlist`, `renderRisques` | candidats de tous les moteurs (produits, marge, caisse, stock, rappels, FDJ, Coach, commande carburant, scanner) + signaux de risque | étage 4, **provisoires jusqu'à l'étage 5** |
| Impact | `renderImpact` | les décisions | étage 4, provisoire jusqu'à l'étage 5 |
| Évolution, Objectifs/potentiel | `chargerEvolution`, `chargerObjectifsPotentiel` | lectures propres, déjà indépendantes | à leur arrivée (déjà le cas) |
| Alerte de connexion, sonde d'alertes | `renderAlerteConnexion`, `renderSondeAlertes` | lectures propres | à leur arrivée |
| Rapport PDF | `renderRapportBrief` | rien (le PDF lit le Brief au clic) | étage 0, bouton désactivé tant que le Brief n'est pas complet |

**Conséquence.** Quatre cartes de Z2 peuvent apparaître avant la fin de la grande vague (Boutique et Marge à l'étage 2 ; Carburants et FDJ dès que leur propre lecture rend). Tout ce qui est **agrégé** (Trois lectures, Brief du jour, Boussole, Impact, Décisions) dépend des cinq secteurs et doit rester en squelette, puis passer en « partielle » ou « disponible ». Aujourd'hui le premier rendu attend le maximum de l'étage 3, y compris la lecture Carburants en trois vagues : c'est la vraie source de lenteur, que le lot ne doit pas masquer (voir § 5).

Point de vigilance : `construireSecteurs` (moteur) construit les cinq secteurs en une passe sur un objet de données unique. Le chargement progressif exige de pouvoir appeler le constructeur d'un secteur avec **ses seules entrées** (les constructeurs par secteur existent déjà, `CONSTRUCTEURS_SECTEUR`). Cela ne change aucun calcul, mais c'est la seule modification de moteur envisagée, à confirmer avec Guardian car elle touche `nexus-secteurs-moteur.js` (exposition d'un appel par secteur, sans changement de formule).

## 3. Fiche de conception (référentiel § 7)

### Fiche de conception : Brief, chargement (lot CH)
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1

1. **Utilisateur cible** : gérant (et manager qui lit le Brief).
2. **Besoin principal** : voir arriver les informations naturellement, comme dans un logiciel professionnel, sans impression d'attendre une analyse.
3. **Trois informations à comprendre en premier** : la structure de la page est là tout de suite ; chaque indicateur apparaît dès que sa donnée est validée ; ce qui n'est pas encore sûr est dit comme tel.
4. **Actions possibles** : Réessayer (section en panne) ; ouvrir la page d'un secteur (liens existants) ; générer le rapport (actif quand le Brief est complet). Aucun bouton sans destination.
5. **Canevas** : page Brief inchangée (A identité, B synthèse, C Conseiller, D navigation, E détails). Seul l'état de chargement change.
6. **Composants réutilisés** : `nexus-skeleton.js` (états, `charge`, zone vivante, Réessayer), `nexus-reveal.js` (apparition, compteur), `nexus-mouvement.css` (jetons `--m-*`), `nexus-mesure-reveal.js`, `nexus-badge-etat.js`. **Nouveau** : squelettes à la forme finale pour Z2, Trois lectures, Boussole, Impact, Décisions (classes `nsk` à dimensions réservées) ; état « partielle ».
7. **Réservé aux détails** : le détail de ce qui a chargé et de ce qui manque (section « Fiabilité » existante), pas de journal technique à l'écran.
8. **Premier écran** (375 × 812 et 1280 × 800) : en-tête complet (visuel, station, navigation), titre « Performance de la station », quatre emplacements de cartes à leur taille finale, titres des sections suivantes. Zéro valeur inventée.
9. **États** : six états visibles (§ 4).
10. **Exceptions à la charte** : voir § 6, **trois durées demandées sont différentes de la doctrine actuelle** (§ 11 du référentiel) ; elles exigent la décision du gérant, déjà exprimée dans la demande, à inscrire dans le référentiel.
11. **Maquette** : à produire après revue (squelettes à l'échelle, une ligne cyan d'en-tête, trois états d'une carte), pas avant.

## 4. Les six états

Mapping avec `nexus-skeleton.js` (qui en a sept) :

| État demandé | État Skeleton | Affichage |
|---|---|---|
| Chargement | `wait` / `loading` | squelette à la forme finale, reflet discret, ligne cyan d'en-tête |
| Actualisation | `refresh` | **données valides conservées**, indication discrète (petit repère d'état dans l'en-tête de la section), pas de squelette |
| Disponible | `ready` | contenu, apparition douce, compteur |
| Partielle | **nouveau** `partial` | contenu partiel affiché, mention explicite de ce qui manque ; jamais présenté comme définitif |
| Indisponible | `unavailable` | message dans la section + Réessayer si possible |
| Erreur | `error` | message dans la section + Réessayer |

L'état `empty` existant (« Aucune donnée à afficher ») est conservé pour une section réellement vide ; une donnée absente n'est jamais rendue par un « 0 » (règle déjà en vigueur pour les cartes : « non mesuré »). Le passage à `partial` est nécessaire pour : Trois lectures et Brief du jour quand un secteur manque, Décisions/Impact/Vigilance tant que la requalification (étage 5) n'est pas revenue, Z2 quand une carte seulement est prête.

Changement de station ou de période : au changement de contexte, vider **toutes** les sections et repasser en squelette (aucune donnée de l'ancien contexte). Le sélecteur de station attend D8 : ce comportement est prévu dans le composant et prouvé par fixtures, pas par l'interface.

## 5. Mesures (avant et après, publiées telles quelles)

Instrument existant, sans requête ajoutée :
- `nexus-mesure-reveal.js` : structure, premier chiffre, complet, allongement, CLS, tâches longues ; `?diag=perf` (`NexusDiagPerf`) pour les requêtes et doublons. Base R0 : 600-770 ms de premier affichage, 1,9-3,5 s de rendu complet, 137 requêtes, 44 doublons, une tâche longue de 54 ms à froid ; CLS du Brief à 0 d'après le commentaire de la page (V2 Reveal), à remesurer.
- Temps d'affichage de la **structure**, du **premier indicateur** (première carte Z2), des **résultats complets**.
- CLS (cible : 0 conservé ; les squelettes à dimensions finales doivent le tenir).
- Fluidité mobile : images perdues et tâches longues pendant l'apparition, sous bridage CPU ×4.
- Connexion lente : bridage 3G via Playwright (Chromium CDP), pour que les nouvelles apparitions ne masquent pas le gain ou la perte.
- Aucune requête ajoutée : vérifié par comparaison des 137 requêtes et des 44 doublons ; l'ordre des départs pourra changer (lectures lancées plus tôt), pas leur nombre.

**Ce que le lot ne corrige pas, et qu'il faut dire** : la fin du chargement complet reste fixée par la plus longue chaîne (étage 3, dont Carburants en trois vagues). Le gain attendu est sur le **premier indicateur** et la **perception**, pas sur le temps complet. Si le temps complet est inchangé, la publication le dit. C'est la raison de la demande de ne pas masquer les lenteurs ; l'optimisation de la chaîne Carburants est un autre lot.

## 6. Conflits avec la doctrine actuelle, à trancher (décision du gérant)

Le référentiel § 11 dit : « Toute modification de ces règles est un changement de doctrine : elle passe par le gérant ». La demande vient du gérant ; il reste à l'inscrire et à choisir les valeurs.

| Sujet | Doctrine actuelle (§ 11, `nexus-mouvement.css`, skill) | Demande CH | Proposition |
|---|---|---|---|
| Apparition d'une section | 600 ms (`--m-d-reveal`), fondu jusqu'à 900 ms | 200 à 350 ms | 300 ms ; nouveau jeton `--m-d-reveal-fast` pour Brief, jeton 600 ms conservé ailleurs |
| Compteur | 600 ms au plus, départ à 90 % | 300 à 500 ms | 450 ms pour Brief |
| Reflet des squelettes | `--m-d-sweep` 2200 ms | 1,5 à 2 s | 1 800 ms |
| Attente avant le balayage | 300 ms | non précisé | inchangé |
| `MIN` du Skeleton | 320 ms minimum d'affichage une fois le balayage parti (`nexus-skeleton.js`, `T.MIN`) | « aucun délai ajouté pour prolonger une animation » | **à retirer pour Brief** : c'est un délai ajouté ; seul le moment où une donnée arrive compte. Décision à valider (le Skeleton est partagé avec Produits) |
| Règle « > 600 ms ajoutées à la page complète : refusé » | en vigueur | cohérente | conservée comme seuil de refus |
| Ligne cyan d'en-tête pendant le chargement | n'existe pas | demandée | nouveau composant : fine ligne (1 à 2 px) intégrée au bas de l'en-tête, visible seulement tant qu'une section charge ; arrêt immédiat à la fin, ni boucle permanente ni pourcentage |

Aucune de ces valeurs ne change pour les autres pages avant leur propre lot : le lot CH ne touche que Brief (jetons dédiés ou option par page).

## 7. Plan de livraison proposé (PR brouillons séparées, base `production`)

Le lot est large pour une seule PR. Découpage proposé, chacun avec ses mesures :
1. **CH-1 Structure et squelettes** : retrait de l'écran d'attente, de la checklist et de ses délais ; structure affichée tout de suite ; squelettes à dimensions finales ; ligne cyan ; états `partial` et `refresh` dans le Skeleton ; jetons de durée Brief. Contenu toujours rendu d'un bloc à la fin (comportement inchangé), mais sans l'écran d'attente. Mesure CLS et structure.
2. **CH-2 Chargement progressif** : rendu de chaque section dès que ses données sont prêtes (carte par carte pour Z2, agrégats après les cinq secteurs), état « partielle » et provisoire jusqu'à la requalification. Exposition d'un appel par secteur dans le moteur (sans changement de calcul). Mesure du premier indicateur.
3. **CH-3 Actualisation et erreurs** : actualisation sans squelette (données valides conservées + repère), erreur localisée par section avec Réessayer, changement de contexte par fixtures.
4. **CH-4 Composant commun** : extraction de la signature visuelle dans `nexus-skeleton.js`/`nexus-reveal.js`/`nexus-mouvement.css` (sans duplication) pour la généralisation ultérieure ; aucune autre page touchée.

Recette (par Guardian, sur Test) : bureau, mobile, Safari iOS (WebKit : Playwright WebKit est installé sur ma machine, les tests automatiques le couvriront ; la recette sur appareil réel revient à Guardian), Jour et Nuit, 3G, panne simulée d'un moteur (un chargeur qui échoue par fixture : la section concernée seule passe en erreur), changement de station et de période par fixtures.

## 8. Questions pour la revue

1. Valeurs de durée du § 6 : retenues ? Retrait de `T.MIN` pour Brief (et à terme partout) ?
2. Autorisation de toucher `nexus-secteurs-moteur.js` pour exposer l'appel par secteur (aucun calcul modifié) ? Sans cela, la carte Marge et la carte FDJ ne peuvent pas apparaître avant les cinq secteurs.
3. Boutique et Marge s'affichent à l'étage 2 : acceptable que le badge de maîtrise de Marge soit marqué « partielle » jusqu'à la requalification des risques (étage 5), ou préfères-tu garder cette carte en squelette jusque-là ?
4. Découpage en quatre PR (CH-1 à CH-4) validé, ou une seule PR ?
5. Les Trois lectures et le Brief du jour : pendant l'attente des cinq secteurs, squelette seul (proposé), ou lecture « partielle » dès que trois secteurs sur cinq sont prêts ?
