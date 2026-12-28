# Carburants : « Jours en baisse », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : CARBURANT-JOURS-EN-BAISSE. Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra après l'inventaire, sur GO écrit du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit donc le référentiel et la Constitution lus dans le dépôt, sans ce skill.

Toutes les références de ligne ci-dessous sont relues sur `origin/production` au `c154630a`, jamais de mémoire. Toutes les valeurs chiffrées de la maquette et de la section 5 sont fictives (« Station A »).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : gérant et manager de station. Pas l'employé de quart.
2. **Besoin principal** : voir quels jours de la période choisie ont vendu nettement moins de carburant que d'habitude pour ce jour de la semaine, et sur quel carburant, sans avoir à comparer à la main.
3. **Trois informations à comprendre en premier** :
   1. combien de jours sont en baisse sur la période et lesquels ;
   2. pour chacun : le litrage vendu, le litrage habituel (référence) et l'écart ;
   3. quel carburant est concerné (Gasoil, SP95, GNR), et ce que NEXUS ne peut pas dire (jours sans verdict et pourquoi).
4. **Actions possibles** : changer la période (semaine, mois, dates libres) ; ouvrir le détail d'un jour (par carburant, référence, jours comparés) ; ouvrir « Journal Piste » ou « Verify » pour compléter un quart manquant quand c'est la cause du « sans verdict » (destination réelle : les pages existantes, à confirmer en recette). Aucune action de correction : la vue ne propose ni cause ni consigne.
5. **Canevas** : carte « Jours en baisse » dans la section « Ventes et analyse » de `NEXUS-Carburants-Pilotage-v1.html` (l.852-855), à la suite de la carte « Ventes ». Pas de nouvelle page. Blocs retenus : résumé (A), liste des jours (B), détail au toucher (E). Écartés : tout graphique, tout classement.
6. **Composants réutilisés** : barre de période `.periode-bar`, `.periode-btn` (l.114-120, 44 px de haut à l.623), dates libres `.libre-bar` (l.130-133), `.periode-label` (l.134), `.accordion-card` (l.466-480), `.kpi-card` et `.kpi-row` (l.315-319), `.kpi-evol` (l.320-327), `.badge` (l.148), `.controle-vide` (l.138), `.section-note` (l.137). Jetons `:root` l.63-71, thème Jour l.556. Aucune couleur nouvelle.
7. **Réservé aux détails** : les dates des semaines de référence, la médiane et le nombre de semaines retenues, les jours écartés de la référence (férié, vacances, jour exceptionnel), le seuil appliqué. Visibles au toucher d'un jour, jamais sur le premier écran.
8. **Premier écran** : à 375 × 812, le titre de la carte, la barre de période, la phrase de synthèse (« 3 jours en baisse sur 14 jours analysés ») et les deux ou trois premiers jours en baisse. À 1280 × 800, la même chose, avec la liste des jours à gauche et le détail du jour ouvert à droite (mêmes gabarits que `.grille-analyse`, l.618-622).
9. **États** : chargement ; « données insuffisantes » ; « quart manquant » ; jour férié ; jour de vacances ; jour fermé ; aucune donnée ; erreur de lecture ; carburant sans vente. Détail section 4.
10. **Exceptions à la charte** : aucune. Pas de couleur nouvelle, pas de composant nouveau.
11. **Maquette** : `docs/conception/maquettes/carburant-jours-en-baisse-2026-12-28.html` (390 et 1280 px, Jour et Nuit).

## 2. Ce que fait déjà Tempo, ce qui se réutilise, ce qui reste à extraire

Principe : un seul calcul, une seule voix (référentiel 12.4). Tempo n'est pas modifié par ce lot.

**Déjà fourni, réutilisable tel quel** (exports `nexus-tempo.js` l.3226-3250) :

| Besoin | Fonction Tempo | Ligne | Remarque |
| --- | --- | --- | --- |
| Total par jour et par carburant | `agregerParJour` | l.155 | un litrage nul masque tout le jour, voir plus bas |
| Journée en cours exclue, date station | `filtrerJoursClos`, `dateStationISO` | l.231, l.1422 | fuseau de la station, jamais un défaut |
| Valeur d'un carburant sur les jours complets | `joursLitresCarburant` | l.1970 | exige les trois carburants non nuls |
| Carburant hors service (0 L sur 31 jours) | `horsServiceCarburant` | l.1989 | un carburant hors service n'est jamais « en baisse » |
| Jours exceptionnels (médiane et MAD) | `joursExceptionnels`, seuil `SEUIL_JOUR_EXCEPTIONNEL = 3,5` | l.1760, l.1660 | sert à écarter un jour aberrant de la référence |
| Férié, pont, vacances | `estJourFerie`, `estJourFerieMartinique`, `estVacancesScolaires` (+ `definirVacances` pour le calendrier du site) | l.746 et suivantes | vacances : signalées, pas corrigées |
| Fenêtre 8 semaines, minimum 4 occurrences | `FENETRE_SEMAINES = 8`, `OCCURRENCES_MIN_JOUR = 4` | l.1408, l.1411 | à reprendre, pas à redéfinir |
| Férié contre jour ordinaire | `analyseFeries` | l.1868 | compare un férié à la moyenne des mêmes jours de semaine, fériés et ponts exclus ; minimum 4 (`FERIES_REFERENCE_MIN`) |

**À extraire ou à ajouter (sans toucher au comportement existant)** :

- `medianeTab` (l.1754) n'est pas exporté. Il faut l'exporter, ou lire la médiane de `nexus-carburant-commande-moteur.js` (`median`, l.1788-1793). Un export en plus, aucune ligne modifiée.
- Le jour « complet » de Tempo (`joursLitresCompletsPiste`, l.1474) fige les quarts `'1'` et `'2'` et exige les trois litrages. Un GNR laissé vide masque donc un jour de Gasoil pourtant complet, et un site avec un autre nombre de quarts n'est pas servi. La qualification par jour qui existe déjà côté Carburants lit les quarts attendus dans `station_config.horaires` (clés `quartN`, défaut `['1','2']`, `nexus-carburants-p0-fixes.js` l.158-162 et `chargerHistoriqueVentesQualifie` l.143-195) et rend une valeur par carburant, `null` si un quart attendu n'a pas ce litrage. **Recommandation** : extraire cette qualification d'un jour en fonction pure, utilisée par `chargerHistoriqueVentesQualifie` et par la nouvelle vue, sans recopie.
- `prevoirConsommationJour` (`nexus-carburant-commande-moteur.js` l.314-340) ne sert **pas** de référence de baisse. Hors férié, il prend `moyenneHauteDeuxMeilleures` (l.243) des huit derniers mêmes jours après `exclureJoursAtypiques` (l.227) : c'est une prévision volontairement haute, faite pour ne pas manquer de stock. Utilisée comme référence de baisse, elle signalerait trop de jours. Seule sa branche férié (l.315-319, `moyenneJoursFeries` l.292-298) est reprise dans son principe, voir règle 2.

**Écart de nature entre les deux sources de lecture** : `chargerHistoriqueVentesParJour` (`nexus-carburant-commande-donnees-core.js` l.96-116) additionne les litrages sans aucun contrôle de complétude. Un jour avec un seul quart y ressemble à un jour de faible vente. La vue ne doit pas lire cette fonction.

## 3. Les règles métier, une par une

Chaque règle donne : la règle de Guardian (8152977579), ce que le code fait aujourd'hui (VÉRIFIÉ, fichier et ligne), la proposition.

### Règle 1. Une source, un calcul, réutiliser Tempo
Voir section 2. Le moteur de la vue est une fonction pure nouvelle (`nexus-carburant-jours-baisse.js`, à créer dans le lot de code) qui reçoit des jours déjà qualifiés. Elle appelle les fonctions de Tempo listées. Elle ne recopie ni la détection des jours exceptionnels, ni le calendrier, ni la date station.

### Règle 2. Référence : même jour de semaine, 8 semaines, médiane
- **Choix proposé** : médiane des mêmes jours de semaine sur les 8 semaines précédentes, semaines comparables seulement (jour complet, ni férié, ni fermé, ni jour exceptionnel au sens de `joursExceptionnels`). Au moins 4 points, sinon « données insuffisantes » (même seuil que `OCCURRENCES_MIN_JOUR`, l.1411).
- **Pourquoi la médiane** : un jour exceptionnel isolé (livraison tardive, panne de pistolet) tire la moyenne et pas la médiane. Tempo détecte déjà ses jours exceptionnels par médiane (l.1754-1760). Sur les données fictives de la section 5, médiane et moyenne donnent presque les mêmes écarts habituels (Gasoil, 10e centile : moins 8,7 % contre moins 9,1 %), la médiane est donc choisie pour sa robustesse, pas pour un gain mesuré.
- **Pourquoi pas `prevoirConsommationJour`** : voir section 2 (moyenne des deux plus hautes, prudente pour la commande).
- **Férié** : un férié est comparé aux fériés connus du site, comme `prevoirConsommationJour` (l.315-319), avec la même source : `inventaire_calendrier_site` type `ferie` (`nexus-carburant-commande-donnees-core.js` l.82-87) complétée par `estJourFerieMartinique`. Différence assumée : la commande accepte un seul férié passé (`moyenneJoursFeries`, l.292-298, aucun minimum). Pour un verdict de baisse, la fiche propose **au moins 2 fériés passés comparables**, sinon « pas de férié comparable » sans verdict et sans retomber sur un jour ordinaire.
- **Vacances scolaires** : signalées par une étiquette sur le jour (`estVacancesScolaires`, l.746 ; calendrier du site lu à `nexus-carburant-marqueur-calendrier.js` l.142-151, types `ferie` et `vacances`). La référence n'est pas corrigée, le verdict n'est pas supprimé : le gérant lit « en baisse, jour de vacances ». La vue ne dit jamais que les vacances expliquent la baisse.

### Règle 3. Jour incomplet : pas d'écart, pas de verdict
- Le jour est complet quand chaque quart attendu (`station_config.horaires`) a exactement une ligne avec le litrage du carburant. Sinon l'état est « quart manquant », sans écart ni verdict, avec le quart nommé.
- Un litrage absent n'est jamais un zéro. Le code existant le respecte pour le total : `sommerVentesPeriode` rend `null` si aucune ligne n'a de litrage (`nexus-carburant-moteur.js` l.89-100).
- **Zéro réel et champ laissé vide ne sont pas distinguables dans la donnée.** À la saisie, `lireLitragesVente` transforme un champ vide en 0 (`NEXUS-Verify-v1.html` l.2612-2618, `numFR(...) || 0`), et le litrage est enregistré tel quel dès qu'il est saisi (l.3458-3461). Un « GNR 0 L » peut donc être une vente nulle ou un champ non rempli. Conséquence pour la vue : un carburant dont la référence vaut 0 est « sans vente sur la période de référence », sans verdict ; un carburant dont la référence est suffisante et dont le jour vaut 0 est signalé « 0 L enregistré », avec la mention que le champ a pu rester vide. La vue n'affirme jamais l'une des deux hypothèses.
- Quart en double ou deux quarts strictement identiques : « donnée non fiable », sans verdict (`suspicionDuplication`, `nexus-carburants-p0-fixes.js` l.44 et l.143-195).

### Règle 4. Fermeture exceptionnelle (coordination avec COMMANDE-CARBURANT-PONTS)
- **Aujourd'hui** : `station_config.jours_fermes` existe (migration `20261205140000_station_config_jours_fermes.sql`), liste de dates récurrentes `MM-JJ`, écrite par `NEXUS-Parametres-Station-v1.html` (l.581, l.2521-2565), lue par `nexus-objectifs-ecran.js` (l.265) et `nexus-objectifs-simulation.js` (l.103). `NULL` signifie non renseigné, `[]` signifie ouverte tous les jours. Elle couvre les fermetures récurrentes (par exemple le 25 décembre), pas une fermeture ponctuelle.
- **Demain** : la fiche de la PR #745 (`commande-carburant-ponts-fiche.md`, recommandation non arbitrée) propose une table `station_fermetures` (début, fin, motif, annulation, journal sans suppression) et une entrée optionnelle du moteur de commande, `joursFermesISO` (absente : comportement inchangé). Son arbitrage 7 exclut les jours fermés des moyennes d'historique.
- **Proposition pour la vue** : le moteur de la vue prend la même entrée optionnelle `joursFermesISO`, et ne lit rien d'autre pour décider qu'un jour est fermé. Tant que le lot Ponts n'existe pas, la liste est dérivée de `jours_fermes` pour les dates de la période. Quand `station_fermetures` existera, une seule fonction de lecture fusionne les deux. Un jour fermé n'est jamais « en baisse », n'entre pas dans une référence, et s'affiche « fermé ».
- **Jamais déduit** : la vue ne conclut jamais « fermé » d'un litrage nul ou d'une absence de ligne. Un jour sans aucune ligne d'audit et non déclaré fermé s'affiche « aucune donnée », ni baisse, ni zéro.
- **Un conflit à arbitrer** : l'arbitrage 10 de la fiche Ponts recommande de refuser une fermeture datée dans le passé. Or la vue analyse des jours passés et en a besoin pour ne pas qualifier de « baisse » une fermeture oubliée. Voir arbitrage A3.
- **Férié n'est pas fermé** : un férié travaillé reste comparé aux fériés connus (règle 2).

### Règle 5. Seuil de baisse réglable par station, défaut justifié par l'historique
- **Défaut proposé** : 20 % sous la référence, par carburant. **Méthode** (rejouable, voir section 5) : choisir le seuil pour que moins de 1 % des jours ordinaires soient signalés tout en repérant plus de 90 % d'une vraie baisse de 30 %. Sur les données fictives : Gasoil 0,8 % de jours ordinaires sous moins 20 %, baisse de 30 % repérée à 97 % ; SP95 0,8 % et 95 %. À 15 %, les jours ordinaires signalés montent à 2,0 % et 3,6 %.
- **Pas de verdict quand le carburant est trop irrégulier** : à volume faible, l'écart ordinaire est large. Sur les données fictives, le GNR (volume faible) sort sous moins 20 % sur 19,9 % des jours ordinaires, et une baisse de 30 % n'est repérée qu'à 69 %. Au lieu d'un volume minimal fixe, la fiche propose une règle qui s'adapte à la station : **pas de verdict si la dispersion relative des semaines de référence (MAD divisée par la médiane) dépasse la moitié du seuil**, avec en plus un plancher de volume de référence arbitré (A5). Le jour reste affiché, avec « variations habituelles trop larges pour conclure ».
- **Réglage par station** : le seuil se règle dans « Paramètres station », comme `jours_fermes`. Le lieu de stockage (une colonne de `station_config`, donc une migration, ou un réglage existant) est un arbitrage (A4). Aucune migration n'est écrite ici.
- Aucune des valeurs de la section 5 ne vient d'une station réelle.

### Règle 6. Ce qui s'affiche, et ce qui ne s'affiche pas
Par jour : la date et le jour de la semaine, le litrage du jour, la référence (médiane), l'écart en litres et en pour cent, le carburant concerné (Gasoil (GO), Sans plomb (SP95), Gasoil non routier (GNR), noms de `NOM_CARBURANT` l.1082). Les carburants sont ceux de la station : `CUVES_CONFIG[cle].actif` (l.1039, l.1556). Aucune cause, aucune urgence, aucun mot d'alarme : pas de rouge d'alerte plein, la couleur d'écart est celle de `.kpi-evol.baisse` (l.322) et ne porte jamais seule l'information (le texte « en baisse » est écrit). Langage : calme, précis, honnête (Constitution art. 12, `NEXUS-Constitution-v1.md` l.144-154), « NEXUS ne devine jamais » (art. 5, l.72).

### Règle 7. Multisite
Rien n'est écrit en dur : le site vient de `SITE_ID = employee.site_id` (l.5011), les quarts de `station_config.horaires`, les carburants actifs de `CUVES_CONFIG`, le fuseau de `station_config.fuseau_horaire`, les fériés et vacances de `inventaire_calendrier_site` filtrée par site. Les migrations de calendrier qui amorcent un site précis ne sont pas reprises dans cette fiche.

## 4. États de la vue (référentiel 12.3, quatre états de donnée)

| État | Où il s'applique | Texte (provisoire, à valider par Guardian) |
| --- | --- | --- |
| Mesuré | jour complet, référence suffisante | « Gasoil 2 140 L, habituel 2 760 L, moins 620 L (moins 22 %) » |
| Estimé | la référence (médiane de semaines comparables) | « Habituel : médiane des 8 derniers mêmes jours comparables » |
| Simulé | aucun dans cette vue | |
| Non disponible | quart manquant, référence insuffisante, aucune donnée, variations trop larges | « Quart 2 non renseigné : pas de comparaison pour ce jour » |
| Information de calendrier | férié, vacances, fermé | « Jour férié », « Vacances scolaires », « Fermé » |
| Chargement | lecture en cours | rangées d'attente existantes |
| Erreur | échec de lecture | « Lecture impossible, réessayez », sans chiffre affiché |

Cas qui ne sont jamais des zéros : donnée absente, quart manquant, référence absente. Un zéro réel affiché porte la mention de la règle 3.

## 5. Calibrage du seuil, sur données fictives

Script de simulation (non versionné, aucune donnée réelle) : 60 semaines de ventes inventées pour la « Station A » (volumes de base 2 600 L, 2 100 L et 150 L par jour pour Gasoil, SP95 et GNR, facteur par jour de semaine, bruit relatif de 7 %, 8 % et 25 %), graine fixe, référence = médiane des 8 mêmes jours précédents après retrait des valeurs écartées de plus de 3,5 écarts MAD.

| Carburant | Jours ordinaires sous moins 15 % | sous moins 20 % | sous moins 25 % | Baisse réelle de 30 % repérée au seuil 20 % |
| --- | --- | --- | --- | --- |
| Gasoil | 2,0 % | 0,8 % | 0,0 % | 97 % |
| SP95 | 3,6 % | 0,8 % | 0,0 % | 95 % |
| GNR | 26,3 % | 19,9 % | 16,1 % | 69 % |

Lecture : ces chiffres prouvent la **méthode** (compromis fausses alertes contre baisses repérées, et besoin d'une règle pour les carburants à faible volume). Ils ne prouvent pas la valeur 20 % pour une station réelle. La valeur par défaut doit être confirmée sur l'historique réel de chaque station, après GO et avec un filtre de site, au moment du lot de code.

## 5 bis. Mesures de la maquette (Chromium sans écran, Playwright)

Mesurées sur le DOM, quatre cadres : 390 et 1280 px de large, Nuit et Jour. Aucun jugement d'apparence, c'est à Guardian de regarder.

- Largeurs des cadres : 390 et 1280 px. Aucun défilement horizontal dans les cadres (largeur de contenu égale à la largeur affichée). Aucune erreur de console.
- Cibles tactiles : tous les boutons mesurés font au moins 44 px de haut et de large (boutons de période, lignes de jour, bouton d'action du jour sans quart). Hauteur des lignes de jour : 44 px au minimum.
- Contrastes de texte, sur fond composé : Nuit, minimum 4,69 sur 23 styles à 390 px et 21 styles à 1280 px. Jour, minimum 3,0 à 390 px et 3,38 à 1280 px, uniquement pour le pourcentage d'écart en rouge (`.kpi-evol.baisse`, 11 px). Tous les autres styles mesurés atteignent 4,5 ou plus dans les deux thèmes. Voir A10.
- Taille de police minimale : 11 px (comme le reste de Pilotage).
- Hauteur du cadre 390 px : 1 390 px pour la liste complète de 14 jours avec un détail ouvert. Le premier écran à 375 × 812 n'est pas mesuré à cette largeur (le cadre mesure 390 px) : à lire sur la maquette par Guardian.

## 6. Tests à écrire dans le lot de code (listés, non écrits)

Chaque garde a au moins un mutant (référentiel 12.10). Fichier prévu : `test_carburant_jours_baisse_<date>.js`.

1. **Semaine complète normale** : aucun jour en baisse. Mutant : seuil à 0 %, tous les jours sont signalés, le test échoue.
2. **Jour en baisse sur un seul carburant** : seul ce carburant est signalé, les deux autres non. Mutant : signalement au niveau du total des trois carburants.
3. **Jour avec un quart manquant** : « quart manquant », aucun écart, aucun verdict. Mutant : le quart manquant compté comme 0 L, le jour est faussement en baisse.
4. **Férié** : comparé aux fériés connus ; moins de 2 fériés comparables : « pas de férié comparable ». Mutant : retour à la comparaison avec un jour ordinaire.
5. **Vacances** : le jour est étiqueté, le verdict n'est ni supprimé ni modifié. Mutant : les jours de vacances écartés de la référence sans le dire.
6. **Historique de moins de 8 semaines** : 5 semaines donnent une référence ; 3 semaines donnent « données insuffisantes ». Mutant : minimum à 1.
7. **GNR sans vente** : référence 0, « sans vente », aucun verdict ; un zéro isolé sur référence suffisante : « 0 L enregistré » avec la mention. Mutant : le null lu comme 0.
8. **Deux sites** : carburants actifs, quarts et fuseau propres à chaque site, aucun mélange. Mutant : lecture sans filtre de site.
9. **Fermeture** : un jour de `joursFermesISO` n'est jamais en baisse et n'entre pas dans la référence ; absent de la liste, un jour sans ligne est « aucune donnée ». Mutant : fermeture déduite d'un litrage nul.
10. **Médiane contre moyenne** : un jour exceptionnel dans la référence ne déplace pas la référence. Mutant : moyenne.
11. **Seuil réglable et dispersion** : le seuil de station est appliqué ; dispersion supérieure à la moitié du seuil : « variations trop larges ». Mutants : seuil codé en dur ; garde de dispersion retirée.
12. **Volume minimal** : référence sous le plancher : pas de verdict. Mutant : plancher à 0.
13. **Un seul calcul** : le moteur de la vue appelle `NexusTempo` pour le calendrier et les jours exceptionnels (épreuve de source qui échoue si ces fonctions sont recopiées). Mutant : copie locale de `estJourFerie`.
14. **Fichiers figés** : aucun fichier de la liste figée n'est modifié.

## 7. Plan du code futur (non écrit)

- `nexus-carburant-jours-baisse.js` (nouveau, fonctions pures, exposé comme les autres modules) : qualification d'un jour, référence, verdict, états.
- Extraction de la qualification d'un jour hors de `nexus-carburants-p0-fixes.js` (comportement identique, test existant inchangé).
- Export de `medianeTab` dans `nexus-tempo.js` (une ligne d'export, aucune autre modification).
- `NEXUS-Carburants-Pilotage-v1.html` : carte « Jours en baisse » dans `#sec-ventes`, branchée sur `chargerEtRendrePeriode` (période déjà résolue).
- Lecture de `station_config.jours_fermes` pour les fermetures récurrentes ; lecture de `station_fermetures` seulement après le lot Ponts.
- Épreuve : section 6. Jeu de données de test : fictif.
- Un lot par PR, tests d'abord, GO écrit du gérant pour la fusion.

## 8. Arbitrages restants (avec recommandation)

- **A1. Médiane ou moyenne pour la référence.** Recommandation : médiane (section 3, règle 2). Tempo utilise la moyenne pour comparer un férié (`analyseFeries`, l.1868) : accepter cette différence, la vue détecte une baisse, `analyseFeries` mesure un effet moyen.
- **A2. Minimum de fériés comparables pour comparer un férié.** Recommandation : 2. Contre 1 dans la commande, 4 dans `analyseFeries`.
- **A3. Fermeture ponctuelle passée.** La fiche Ponts (arbitrage 10) recommande de la refuser. Recommandation : l'autoriser pour la lecture (déclarer a posteriori qu'un jour était fermé, avec le motif et l'auteur dans le journal), sinon la vue classe un jour de fermeture oubliée en « aucune donnée », ce qui est honnête mais moins utile. À trancher avec le lot Ponts.
- **A4. Stockage du seuil par station.** Recommandation : une colonne nullable de `station_config` (NULL signifie le défaut), saisie dans « Paramètres station » comme `jours_fermes`. Cela exige une migration dans le lot de code, à passer par la procédure habituelle.
- **A5. Plancher de volume de référence.** Recommandation : ne pas fixer de valeur ici ; la règle de dispersion (règle 5) protège déjà. Un plancher en litres se mesurera sur l'historique réel, avec GO et filtre de site.
- **A6. Zéro réel contre champ vide.** Recommandation : ne pas toucher à la saisie dans ce lot. À signaler à Guardian : une case « aucune vente de ce carburant » dans Verify lèverait l'ambiguïté (lot séparé, sur Verify).
- **A7. Valeur par défaut du seuil.** Recommandation : 20 % comme point de départ, à confirmer sur l'historique réel d'une station après GO.
- **A8. Vacances.** Recommandation : signaler sans modifier la référence ni le verdict. Alternative : référence séparée « en vacances », écartée faute d'historique suffisant (une période de vacances donne rarement 4 occurrences comparables).
- **A9. Emplacement.** Recommandation : carte dans la section « Ventes et analyse » de Pilotage, pas de nouvelle page.
- **A10. Rouge de l'écart en thème Jour.** `.kpi-evol.baisse` reprend `--red` (`#F0575A`), que le thème Jour de Pilotage ne redéfinit pas (l.556). Mesuré dans la maquette : 3,38 sur fond de carte (cadre 1280 px) et 3,0 sur fond du détail (cadre 390 px). Le sens est aussi écrit en toutes lettres, mais le chiffre d'écart n'atteint pas 4,5. Recommandation : décision de Guardian, soit garder le composant réel tel quel, soit un rouge Jour plus foncé défini une fois dans le jeu de jetons de Pilotage (hors de ce lot).

## 9. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu dans le dépôt, section 2 et 3 pour chaque ligne) : fonctions et lignes de Tempo, du moteur de commande, de `nexus-carburants-p0-fixes.js`, de `nexus-carburant-donnees.js`, du moteur Carburants, de Verify, de Pilotage, de la migration `jours_fermes`.
- **VÉRIFIÉ** (lu dans la branche) : la fiche Ponts de la PR #745.
- **DÉCLARÉ, non vérifié ici** : le contenu réel de `audits_caisse` en production (aucune lecture, aucune base interrogée) ; le comportement des quarts d'une station à plus de deux quarts ; la valeur réelle de la dispersion d'un carburant réel ; la correspondance de « Journal Piste » et « Verify » comme destinations d'action.
- Aucun chiffre réel, aucun nom de station, aucun nom d'employé dans cette fiche ni dans la maquette.
