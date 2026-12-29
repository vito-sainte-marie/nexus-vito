# DIR-3 : « Brief : périodes et titres justes », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-3 du plan « Direction d'exploitation » (plan du gérant, commentaire 8169622738, section « DIR-3. Brief : périodes et titres justes »). Cette PR ne contient que cette fiche, sa maquette et le générateur de la maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant, après revue de Guardian.

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt, sans ce skill.

Toutes les références de ligne ont été relues le 29/12 sur `origin/production` au `a329d0bf`, c'est-à-dire après DIR-1 (#767) et DIR-2 (#772), qui ont touché le Brief et `nexus-secteurs-moteur.js`. Les valeurs de la maquette sont fictives (« Station A (fictive) »). Chaque texte « Aujourd'hui » de la maquette est la sortie réelle des moteurs de l'arbre de travail, alimentés par des entrées fictives ; les textes « Proposé » sortent des fonctions pures du générateur, qui écrivent la règle de la fiche.

## 1. Résultat point par point

| Point | Verdict | En une phrase |
|---|---|---|
| (1) Aucune baisse sur des périodes de couverture différente | **Confirmé** | Carburants et FDJ comparent des sommes sans regarder le nombre de quarts de chaque fenêtre ; la Boutique compare des moyennes par jour sans voir les jours sans vente. |
| (2) Période, couverture et dernière donnée sur chaque carte ; en-tête « Situation au … · ventes boutique arrêtées au … » | **Confirmé en partie** | Les quatre cartes de la Zone 2 portent déjà période et « Données au » ; la couverture n'est dite que pour Carburants (et sans la fenêtre de référence) ; l'en-tête ne dit qu'une date, la plus récente, qui cache l'arrêt des ventes boutique. |
| (3) « N secteurs sur N » devient « N secteurs renseignés » | **Confirmé** | Cinq endroits écrivent « N sur N » (en-tête de page, badge, Zone 1, résumé de fiabilité, résumé de performance), le résumé de fiabilité alimente aussi le PDF. |
| (4) Le titre carburant dit le motif réel | **Confirmé, et pire** | Un seul titre « Écart carburant à traiter » sert trois motifs, et dans le cas des ventes en recul le détail dessous dit « Les 3 carburants sont sous contrôle » : le titre contredit sa propre phrase. |
| (5) Pas de verdict que les éléments ne justifient pas | **Confirmé** | Deux phrases le font : « globalement stable » alors qu'Opérations est à corriger, et « évolue normalement sur l'ensemble des secteurs mesurés » alors qu'un seul secteur sur cinq est renseigné. |
| (6) « Confiance élevée » seulement si la preuve le justifie | **Confirmé, d'une autre façon** | Le niveau ne vient pas du rang mais de `validable` (la décision peut être acceptée d'un clic), qui n'est pas un niveau de preuve ; « À vérifier sur place » n'existe nulle part. |

## 2. Fiche (gabarit section 7)

1. **Utilisateur cible** : gérant (lecteur du Brief) et manager.
2. **Besoin principal** : lire le Brief sans qu'un titre, une comparaison ou un verdict affirme plus que ce que les données prouvent.
3. **Trois informations à comprendre en premier** : (1) à quelle date et sur quelle couverture repose chaque chiffre ; (2) quels secteurs sont renseignés et lesquels ne le sont pas ; (3) pour chaque point à traiter, son motif réel et la force de sa preuve.
4. **Actions possibles** : aucune action nouvelle. Les liens existants (Ouvrir la page du secteur, Détails, Voir les preuves) ne changent pas.
5. **Canevas** : Brief, canevas existant (Zone 1 en-tête, Zone 2 quatre indicateurs, lectures, Vos secteurs, freins, lecture du directeur, décisions). Aucun bloc ajouté, aucun écarté : seuls des textes, une ligne de couverture par carte et une ligne dans l'en-tête sont ajoutés.
6. **Composants réutilisés** : cartes `z2-carte` et `secteur-carte`, `NexusBadgeEtat` (chips), `NexusDateDonnees` (format de date), `NexusLecturesBrief`.
7. **Réservé aux détails** : la phrase de couverture complète (les deux volumes) va dans le détail de la carte quand elle ne tient pas sur la ligne ; la méthode (« jours sans vente non détectés » pour la Boutique) va dans « Détails ».
8. **Premier écran à 375 × 812 et 1280 × 800** : l'en-tête gagne une ligne (« Situation au … · ventes boutique arrêtées au … ») ; chaque carte de la Zone 2 gagne une ligne de couverture. Mesure de la maquette : voir section 11.
9. **États** : chargement (squelettes inchangés) ; aucune donnée (« non renseigné », jamais zéro) ; erreur (inchangé) ; donnée non fiable (couvertures différentes : « évolution non établie », avec les deux volumes).
10. **Exceptions à la charte et leur raison** : aucune.
11. **Maquette** : `docs/conception/maquettes/dir3-brief-periodes-titres-2026-12-29.html`, générée par `docs/conception/maquettes/dir3-generer-maquette.js`.

## 3. Point par point, avec preuves

### (1) Aucune conclusion de baisse quand la couverture diffère

**Constat : confirmé pour trois secteurs.**

- **Carburants.** `nexus-brief-donnees.js` l.191-192 charge les ventes des 7 derniers jours et des 7 jours précédents, puis l.197 `evolution = mix && mixRef ? M.calculerEvolutionVolume(mix.total, mixRef.total) : null`. Le moteur sait compter les quarts avec litrage de chaque fenêtre (`nbQuartsAvecLitrage`, `nexus-carburant-donnees.js` l.66) mais ne compare jamais le nombre de la fenêtre actuelle à celui de la fenêtre de référence. Il expose seulement le nombre de la fenêtre actuelle (`ventesFenetre.nbQuartsLitrage`, l.221) et un drapeau `comparaisonPartielle` (l.223) qui compare les carburants présents (`clesDe`), pas les quarts. Le texte part ensuite de `nexus-secteurs-moteur.js` : `totalCarburants` l.131-141 (période, quarts), `changement` l.265-268 (« Les volumes carburant reculent de X % sur 7 jours »), texte de performance l.279 (« −16,0 % en volume sur 7 jours »).
- **FDJ.** `nexus-brief-donnees.js` l.560 : `evolCa = comp.nb_quarts_controles > 0 && comp.ca_grattage > 0 ? (actuel.ca_grattage - comp.ca_grattage) / comp.ca_grattage : null`. Le nombre de quarts contrôlés de chaque côté existe (`actuel.nb_quarts_controles`, `comp.nb_quarts_controles`) mais n'est jamais comparé : 12 quarts contre 14 donnent quand même un pourcentage. Le moteur FDJ attend 2 quarts par jour (`nexus-fdj-moteur.js` l.1602, `FDJ_QUARTS_ATTENDUS_PAR_JOUR`).
- **Boutique.** `nexus-indice.js` l.79-83 : l'évolution est celle des ventes moyennes par jour (`evolutionVentesMoyennes`, `nexus-periodes.js` l.165), donc deux périodes de durée différente restent comparables. La règle existante de qualité (`qualiteComparaison`, `nexus-periodes.js` l.216-233) signale une durée trop différente (rapport supérieur à 2), une période en cours, des jours non couverts entre les deux périodes ou un chevauchement ; le Brief n'en lit aucun avertissement. Le commentaire du moteur le dit lui-même : les jours sans vente ne sont détectés que si les lignes portent un détail quotidien, ce qui n'est pas le cas de `products` (l.212-215).

**Règle de couverture existante :** aucune pour Carburants et FDJ (seulement le compte de la fenêtre actuelle) ; la durée en jours pour la Boutique. **Règle proposée :**

- Une comparaison n'est établie que si les deux fenêtres ont la même couverture : même nombre de quarts (Carburants : quarts avec litrage ; FDJ : quarts contrôlés), même durée en jours et aucune discontinuité (Boutique).
- Sinon : plus de pourcentage signé, plus de verbe « recule », « baisse », « repli » ou « progresse » ; la carte affiche les deux volumes avec leur couverture et la phrase « Couvertures différentes : aucune évolution n'est établie. » (FDJ : « Un jour manque : 12 quarts contre 14. Aucune évolution n'est établie. »).
- La couverture est un fait que le moteur expose (champ additif, voir section 8), jamais calculé dans la page (Article 11).
- Sur la Boutique, la couverture dite est la durée en jours (« 7 jours comparés à 7 jours »). Un jour sans vente à l'intérieur d'une période n'est pas détectable aujourd'hui : la fiche le déclare et ne le promet pas (question Q7).

**Ce qui ne change pas :** le calcul de l'évolution, la note, `valeur`, le statut. Voir question Q1 : afficher « évolution non établie » à côté d'un statut qui, lui, a été déduit de cette évolution est le point que le gérant doit trancher.

### (2) Période, couverture et dernière donnée sur chaque carte ; en-tête

**Constat : confirmé en partie.**

- Zone 2 (`NEXUS-Brief-v1.html`, `carteZ2` l.2039-2087) : la période est déjà écrite (l.2059-2064, y compris « comparaison partielle »), la date aussi (« Données au », l.2081, jour du chiffre affiché), la couverture seulement pour Carburants : `petit.push("litrage de N quarts sur 7 jours")` (l.2066). Pas de couverture pour Boutique, Marge ni FDJ, et jamais la couverture de la fenêtre de référence.
- « Vos secteurs » (`renderBoussole`, l.1297-1342) : la date est écrite (« Données au », `dateTxt`), ni période ni couverture.
- En-tête (Zone 1, `majEnteteZ1` l.2010-2022, champs l.2541-2543) : « Période » (période de comparaison des produits), « Données au » = `dateDonneesRecente` (l.2009), qui est la plus récente des dates de tous les secteurs renseignés (`nexus-date-donnees.js` l.10-18, `dateVentes` d'abord, sinon `date`). Quand Carburants, FDJ et Opérations sont au 28/12 et que la Boutique s'arrête au 21/12, l'en-tête écrit « 28/12 » : l'arrêt des ventes boutique est invisible. Le détail par secteur n'apparaît que dans le texte de fiabilité (« Boutique au 21/12 »).

**Texte et règle proposés :**

- En-tête : une ligne « Situation au 28/12/2026 · ventes boutique arrêtées au 21/12/2026 ». « Situation au » reprend la règle existante (`NexusDateDonnees.recente`, inchangée). « Ventes boutique arrêtées au » lit la date du secteur Boutique (`lecture.donnees.date`, déjà exposée). La partie boutique est écrite même quand les deux dates sont égales (consigne du plan). Sans date : « ventes boutique : date non disponible ». Site sans Boutique : la partie boutique n'est pas écrite. Les dates passent au format jj/mm/aaaa.
- Chaque carte de la Zone 2 : une ligne « Couverture » ajoutée entre la période et la date. Carburants : « 18 quarts, contre 21 les 7 jours précédents ». Boutique : « 7 jours comparés à 7 jours ». FDJ : « 12 quarts contrôlés, contre 14 ». Marge : la phrase de période déjà produite par `NexusMargeOfficielle.phrasePeriode` (mois, partiel, « N jours sur M »), reprise telle quelle.
- Chaque carte de « Vos secteurs » : période et couverture en tête de la ligne de pied, avant « Données au ».

### (3) « N secteurs sur N » devient « N secteurs renseignés »

**Constat : confirmé, cinq endroits.**

| Endroit | Fichier et ligne | Texte actuel |
|---|---|---|
| En-tête de page | `NEXUS-Brief-v1.html` l.1271 | « 4 secteurs sur 5 mesurés · 3 dimensions non mesurées » |
| Badge de la carte Fiabilité | `NEXUS-Brief-v1.html` l.1257 | « 4 sur 5 mesurés » |
| Zone 1 | `NEXUS-Brief-v1.html` l.2018 (anneau l.2019) | « Données : 4 secteurs sur 5 » |
| Résumé de fiabilité (écran et PDF l.1796) | `nexus-lectures-brief.js` l.65 | « 4 secteurs sur 5 mesurés. Données : … » |
| Résumé de performance | `nexus-lectures-brief.js` l.26-27 | « 3 secteurs sur 4 mesurés : … Non mesurée : Marge. » |

« Renseigné » désigne un secteur dont la confiance est « RÉEL » (`mesures = tous.filter(s => s.confiance === 'RÉEL')`, `nexus-lectures-brief.js` l.52) : la règle de comptage ne change pas, seul le mot change.

**Texte proposé :** « 4 secteurs renseignés. Non renseigné : Marge. » (le dénominateur est remplacé par le nom des secteurs absents, plus utile qu'un total) ; badge « 4 secteurs renseignés » ; Zone 1 « 4 secteurs renseignés » ; performance « 3 secteurs renseignés : … Non renseigné : Marge. ». L'anneau de la Zone 1 garde son rapport (4 sur 5) : c'est un dessin, pas un texte. Accord : « 1 secteur renseigné ».

### (4) Le titre carburant dit le motif réel

**Constat : confirmé.**

- `nexus-secteurs-moteur.js` l.271 : `frein = (statut === 'À corriger' || statut === 'À confirmer' || statut === 'À relancer') ? { titre: 'Écart carburant à traiter', detail, cible } : null`. Trois statuts, un titre.
- Les trois statuts viennent de `statutMetier` (`nexus-boussole-moteur.js` l.252-263) : maîtrise mauvaise donne « À corriger » (écart confirmé sur au moins un carburant) ; maîtrise mitigée donne « À confirmer » (relevé en attente ou écart à surveiller, contribution de maîtrise de -10 posée l.240-247 du moteur de secteurs) ; performance négative donne « À relancer » (volumes en recul).
- Mesuré avec le vrai moteur (maquette, bloc 4) : le cas « ventes en recul, les 3 carburants sous contrôle » écrit le titre « Écart carburant à traiter » au-dessus du détail « Les 3 carburants sont sous contrôle. » Le titre dit un écart, la phrase dit qu'il n'y en a pas.
- Le titre sert aussi ailleurs : `construirePrioriteDirection` (l.932-937) le met dans le verdict (« Priorité : écart carburant à traiter et activité commerciale en repli ») et `renderFreins` (`NEXUS-Brief-v1.html` l.1444) l'affiche. Le titre est lu aussi par la page Rapport, qui charge le même moteur.
- Mêmes défauts, plus petits, pour les deux autres secteurs : Boutique « Activité commerciale en repli » (l.337) et FDJ « CA FDJ en recul » (l.543-545) affirment une baisse quelle que soit la couverture.

**Titres proposés (le statut ne change pas) :**

| Statut | Motif | Titre | Détail |
|---|---|---|---|
| À corriger | écart confirmé sur un carburant | « Écart carburant à corriger » | détail actuel (« GO : écart de -340 L. SP95 et GNR sous contrôle. ») |
| À confirmer | relevé du jour absent, ou écart à surveiller | « Relevé carburant à confirmer » | détail actuel (« Aucun relevé enregistré pour l'instant ... » ou l'écart) |
| À relancer, couvertures égales | ventes en recul | « Ventes carburant en recul » | les deux volumes, le pourcentage, « mêmes couvertures », puis le détail actuel |
| À relancer, couvertures différentes | baisse non établie | « Ventes carburant : périodes non comparables » | les deux volumes avec leurs quarts, puis « Couvertures différentes : aucune évolution n'est établie. » |

Pour la Boutique et FDJ : « Activité commerciale en repli » et « CA FDJ en recul » ne s'écrivent que si les couvertures sont égales ; sinon « Boutique : périodes non comparables » et « FDJ : périodes non comparables ». La phrase « Priorité : … » du verdict suit automatiquement le titre.

### (5) Pas de verdict global que les éléments ne justifient pas

**Constat : confirmé, deux phrases, mesurées avec le vrai moteur (maquette, bloc 5).**

- `nexus-secteurs-moteur.js` l.1002 : « L'exploitation reste globalement stable, mais la récurrence des écarts opérationnels fragilise la fiabilité des données remontées ... ». Elle se déclenche quand Opérations est à confirmer ou à corriger avec des risques : « globalement stable » est écrit à côté d'« À corriger : Opérations ».
- l.1004-1005 : « Aucun signal croisé ne se distingue aujourd'hui, l'exploitation évolue normalement sur l'ensemble des secteurs mesurés. » La condition (`secteurs.every(...)`) accepte aussi les statuts « Données insuffisantes », « À actualiser » et « Maîtrise non mesurée » : avec un seul secteur renseigné sur cinq, la phrase est écrite. Même cause pour `construireVerdictDirection` l.945-952 : « Aucun secteur à corriger ni à surveiller parmi les secteurs mesurés aujourd'hui » avec un secteur sur cinq.
- La phrase l.999-1000 (« la fréquentation et les ventes en magasin restent le point stable de la période ») dépend de la comparaison de la Boutique : elle est concernée par le point (1) ; je ne la modifie pas ici, voir Q8.

**Règle proposée :**

- Un constat « rien à corriger ni à surveiller » ne se dit comme verdict d'ensemble que si tous les secteurs sont renseignés. Sinon la phrase énonce les faits : « 1 secteur renseigné (Opérations) : rien à corriger ni à surveiller. Non renseignés : Carburants, Boutique, Marge et FDJ. Aucune lecture d'ensemble n'est possible. »
- « Aucun signal croisé ... évolue normalement » devient « Aucune lecture croisée possible : 1 secteur renseigné, non renseignés : … » tant qu'un secteur manque.
- La phrase l.1002 perd « reste globalement stable » : « Opérations est à corriger : la récurrence des écarts opérationnels fragilise la fiabilité des données remontées. Une correction de procédure limiterait ce bruit. »

### (6) « Confiance élevée » seulement si la preuve le justifie

**Constat : confirmé, sous une autre forme que celle du plan.**

- `NEXUS-Brief-v1.html` l.1129 : `niveauConfiance(p) = (p.validable && !p.limites) ? 'Élevé' : 'Moyen'`. Le niveau ne dépend pas du rang (aucun usage de l'index) mais de `validable`, c'est-à-dire de la possibilité d'« Accepter cette décision » d'un clic (`nexus-conseiller.js` l.787 et l.858 : seuls les candidats Produits et Marge sont validables). Un candidat peut être validable sans preuve chiffrée ; un candidat non validable n'est jamais « Élevé », même avec une preuve mesurée. Ce n'est donc pas un niveau de preuve. Je n'ai pas retrouvé dans le code le cas, vu par le gérant, d'une confiance élevée déduite du rang ; je l'indique en section 10.
- Le chip s'écrit « Confiance : Élevé » ou « Confiance : Moyen » (l.1505). Il n'existe pas de troisième valeur : une preuve absente est rendue « Moyen ». « À vérifier sur place » n'existe nulle part dans les pages ni dans les moteurs (recherche faite).
- Le rang s'écrit « ① PRIORITÉ » pour la première décision et « #2 », « #3 » ensuite (`nexus-badge-etat.js` l.108-110, appelé l.1492).
- Les cartes de risques écrivent la confiance du moteur Risques en lettre brute : « Confiance A », « B », « C », « D » (l.1600), déduite de la seule taille de l'échantillon (`nexus-risques-moteur.js` l.105-110 : A à partir de 10, B à partir de 5, C à partir de 2, D en dessous).
- Un niveau de preuve existe sur certains candidats (`confiance` A, B ou C sur les candidats Stock, `nexus-conseiller-stock-v3.js` l.33, 46 et 59 ; `preuve` et `limites` sur la plupart) mais `niveauConfiance` ne les lit pas.

**Règle proposée (fonction pure, jamais lue sur le rang ni sur `validable`) :**

- « À vérifier sur place » : pas de preuve (`preuve` vide) ou confiance C ou D.
- « Confiance moyenne » : preuve présente avec une limite écrite (`limites`), ou confiance B.
- « Confiance élevée » : preuve présente, aucune limite, confiance A ou non renseignée.
- Le rang s'écrit « Priorité 1 », « Priorité 2 », « Priorité 3 » : l'ordre, rien d'autre. La première décision peut très bien être « À vérifier sur place » (maquette, bloc 6).
- Cartes de risques : « Confiance élevée » (A), « Confiance moyenne » (B), « À vérifier sur place » (C et D), à la place de la lettre brute.

## 4. Textes exacts de ce qui change

Écriture naturelle, sans tiret cadratin, virgule décimale.

| Où | Texte |
|---|---|
| En-tête (nouvelle ligne) | `Situation au 28/12/2026 · ventes boutique arrêtées au 21/12/2026` |
| En-tête, date boutique absente | `Situation au 28/12/2026 · ventes boutique : date non disponible` |
| Zone 1, couverture | `4 secteurs renseignés` |
| Badge Fiabilité | `4 secteurs renseignés` |
| Résumé de fiabilité | `4 secteurs renseignés. Non renseigné : Marge. Données : … ` |
| Résumé de performance | `3 secteurs renseignés : … Non renseigné : Marge.` |
| Carte Carburants, couverture | `18 quarts, contre 21 les 7 jours précédents` |
| Carte Boutique, couverture | `7 jours comparés à 7 jours` |
| Carte FDJ, couverture | `12 quarts contrôlés, contre 14` |
| Évolution non établie | `évolution non établie` ; `Couvertures différentes : aucune évolution n'est établie.` |
| Deux volumes (Carburants) | `7 jours au 28/12 : 38 940 L sur 18 quarts. 7 jours précédents : 46 350 L sur 21 quarts.` |
| Titre carburant | `Écart carburant à corriger` · `Relevé carburant à confirmer` · `Ventes carburant en recul` · `Ventes carburant : périodes non comparables` |
| Verdict, un seul secteur | `1 secteur renseigné (Opérations) : rien à corriger ni à surveiller. Non renseignés : Carburants, Boutique, Marge et FDJ. Aucune lecture d'ensemble n'est possible.` |
| Lecture du directeur, Opérations à corriger | `Opérations est à corriger : la récurrence des écarts opérationnels fragilise la fiabilité des données remontées. Une correction de procédure limiterait ce bruit.` |
| Rang | `Priorité 1`, `Priorité 2`, `Priorité 3` |
| Preuve | `Confiance élevée` · `Confiance moyenne` · `À vérifier sur place` |

## 5. Ce qui ne change PAS

- Aucun calcul : l'évolution carburant, FDJ et Boutique, les notes, `valeur`, `activite`, `maitrise`, `couverture` (champ existant du secteur), `risques`, `risquesInventaire`, `fraicheur`.
- Aucun statut : « À corriger », « À confirmer », « À relancer », « Sous contrôle » et les autres restent ceux du moteur (sous réserve de Q1).
- Les pages gelées (Contrôle inventaire `NEXUS-Inventaire-Manager-v1.html`, Contrôle catalogue, Anomalies, Dates courtes, `nexus-lecture-code.js`, `nexus-risques-donnees.js`) : ni modifiées ni `?v=` changé.
- Aucune migration, aucune écriture, aucune lecture de base nouvelle en dehors de deux champs que le chargeur a déjà en main (section 8).
- DIR-1 (Brief en lecture seule) et DIR-2 (liens et compteurs) : aucune de leurs règles n'est touchée.
- `nexus-desktop.js` n'est pas touché.

## 6. Preuves prévues au lot de code (listées, non écrites)

Chaque épreuve a son mutant (un par cas). Règle 12.10 : règle, épreuve, mutants. Les épreuves sont indépendantes d'origin/production et de l'horloge (dates injectées).

1. **Couverture Carburants.** Quarts différents (18 contre 21) : `comparable` est faux, aucun pourcentage, aucun verbe de baisse dans les textes de la carte, du frein et du verdict. Mutant : comparer sans regarder les quarts.
2. **Couverture égale.** Quarts égaux : le pourcentage et les deux volumes s'affichent. Mutant : masquer toujours l'évolution.
3. **Couverture FDJ.** 12 contre 14 quarts contrôlés : évolution non établie. Mutant : ignorer `nb_quarts_controles`.
4. **Continuité Boutique.** Jours non couverts ou chevauchement entre les deux périodes (règle `qualiteComparaison`) : évolution non établie ; deux périodes continues de 7 jours : établie. Mutant : ignorer la continuité.
5. **Statut inchangé.** Pour chaque cas, `statut`, `valeur` et `risques` sont identiques à ceux d'avant le lot. Mutant : recalculer le statut quand les couvertures diffèrent.
6. **Titre carburant par motif.** Les quatre lignes du tableau du point (4). Mutant : un seul titre pour les trois statuts.
7. **Titre Boutique et FDJ.** « Activité commerciale en repli » et « CA FDJ en recul » seulement à couverture égale. Mutant : titre toujours écrit.
8. **« Priorité : » du verdict.** Elle reprend le titre du motif réel. Mutant : l'ancien titre fixe.
9. **En-tête.** « Situation au … · ventes boutique arrêtées au … » avec date, sans date, sans secteur Boutique ; la date boutique est lue sur le secteur Boutique et non sur le maximum. Mutant : remplacer par la date la plus récente.
10. **Cartes.** Chaque carte de la Zone 2 et chaque carte de « Vos secteurs » porte période, couverture et date. Mutant : retirer la couverture d'une carte.
11. **« Renseignés ».** Aucune des cinq sorties ne contient « sur N mesuré » ; accord singulier et pluriel. Mutant : rétablir « sur » dans une sortie (une par sortie).
12. **Verdict d'ensemble.** Aucune phrase « rien à corriger » comme verdict si un secteur n'est pas renseigné. Mutant : retirer la condition.
13. **Lecture du directeur.** « globalement stable » absent quand Opérations est à corriger ; « évolue normalement » absent quand un secteur manque. Mutants : rétablir chacune des deux phrases.
14. **Preuve indépendante du rang.** Permuter l'ordre des décisions ne change aucun niveau de preuve. Mutant : niveau déduit de l'index.
15. **Trois niveaux.** Preuve absente donne « À vérifier sur place » ; limite écrite donne « Confiance moyenne » ; preuve complète donne « Confiance élevée ». Mutant : niveau déduit de `validable`.
16. **Cartes de risques.** A donne « Confiance élevée », B « Confiance moyenne », C et D « À vérifier sur place ». Mutant : lettre brute.
17. **Versions.** `test_versions_scripts_20261121` : chaque script modifié a un nouveau `?v=` sur toutes les pages qui le chargent, sauf pages gelées (aucune ne le charge). Mutant : script modifié sans changement de version.
18. **Pages gelées.** Aucun fichier de la liste des pages gelées dans le diff. Mutant : toucher un fichier gelé.
19. **Mesure au navigateur (Chromium).** À 390 et 1 280 px, Nuit et Jour : aucune ligne de couverture ou d'en-tête coupée au milieu d'une valeur, aucun débordement horizontal. Mutant : retirer `white-space: nowrap` sur les valeurs.
20. **Charte.** `node test_charte_interface.js` (mode rapport) : sortie donnée dans la PR.

## 7. Maquette

`docs/conception/maquettes/dir3-brief-periodes-titres-2026-12-29.html`, générée par `docs/conception/maquettes/dir3-generer-maquette.js`. Six blocs (un par point), chacun en paires « Aujourd'hui (moteur réel) » et « Proposé », en Nuit et Jour, à 390 et 1 280 px. Valeurs fictives (Station A (fictive), litrages, euros et dates inventés). Tout texte « Aujourd'hui » est la sortie réelle de `nexus-secteurs-moteur.js`, `nexus-lectures-brief.js` et `nexus-date-donnees.js` (le générateur vérifie qu'il ne contient aucun tiret cadratin ni espace insécable ; les tirets des anciens textes sont transcrits par une virgule). Les paires « Proposé » sortent des fonctions pures du générateur (`couvertureCarburants`, `titreCarburantPropose`, `fiabiliteProposee`, `verdictPropose`, `lectureDirecteurPropose`, `niveauPreuvePropose`), que le lot de code reprendra dans les moteurs.

## 8. Ce que le lot de code touchera (plan, aucune modification ici)

- `nexus-brief-donnees.js` : exposer deux faits déjà en main, la couverture et le volume de la fenêtre de référence (`reference.nbQuartsAvecLitrage`, `mixRef.total`) pour Carburants, et `comp.nb_quarts_controles` et `comp.ca_grattage` pour FDJ (champs additifs de `ventesFenetre` et du résumé FDJ).
- `nexus-indice.js` : exposer `caPairePrecedenteTotal` et la durée de la paire précédente (champs additifs).
- `nexus-secteurs-moteur.js` : champ additif `couverture` sur `total`, titres des freins, verdict et lecture du directeur.
- `nexus-lectures-brief.js` : « renseignés ».
- `NEXUS-Brief-v1.html` : en-tête, une ligne de couverture par carte, chips, cartes de risques.
- `nexus-badge-etat.js` n'est PAS modifié : il est chargé par quinze pages, dont deux sont gelées (Contrôle catalogue et Dates courtes). Le Brief écrit lui-même « Priorité n » dans sa carte de décision, sans appeler `priorite()` pour ce libellé.
- `?v=` : un nouveau `?v=` pour chaque script modifié, sur toutes les pages qui le chargent : `nexus-secteurs-moteur.js` (App, Brief, Rapport), `nexus-lectures-brief.js` (Brief), `nexus-brief-donnees.js` (App, Brief), `nexus-indice.js` (App, Brief, Cockpit, Radar Manager), Aucune page gelée ne charge ces scripts (`nexus-badge-etat.js`, que deux pages gelées chargent, n'est pas modifié).

## 9. Questions ouvertes

**Pour le gérant**
- **Q1. Que devient le statut quand l'évolution n'est pas établie ?** Option A (recommandée pour ce lot) : présentation seule, le statut reste celui du moteur (par exemple « À relancer ») mais la carte dit « évolution non établie » et le titre « périodes non comparables ». Option B : l'évolution n'est plus calculée quand les couvertures diffèrent, la performance devient « non mesurée » et le statut et la note changent. B est plus juste, mais change des calculs et des statuts : lot séparé, avec son propre GO. Recommandation : A maintenant, B ensuite.
- **Q2. Faut-il tolérer un petit écart de couverture ?** Par exemple 20 quarts contre 21. Option : égalité stricte (consigne du plan : « nombre de quarts différent »). Recommandation : égalité stricte.
- **Q3. Le dénominateur disparaît-il partout ?** « N secteurs renseignés » remplace « N sur N », et les secteurs absents sont nommés. Même traitement pour « contrôles faits sur 3 des 4 secteurs concernés » (Maîtrise) ? Recommandation : oui, pour garder une seule façon de compter.
- **Q4. L'en-tête écrit-il « ventes boutique arrêtées au » même quand la date est celle de la situation ?** Recommandation : oui, comme le plan l'écrit.
- **Q5. Verdict d'ensemble.** Autoriser « rien à corriger ni à surveiller » comme verdict seulement si tous les secteurs sont renseignés. Recommandation : oui.

**Pour Guardian**
- **Q6. Niveau de preuve des décisions.** Valider la règle des trois niveaux (preuve, limite, confiance A à D) et la correspondance A, B, C et D des cartes de risques. Je n'ai pas relu la `preuve` de chacun des neuf moteurs de candidats : la règle doit être confirmée sur la liste réelle avant le code. Recommandation : accepter la règle, relire la liste dans le lot de code.
- **Q7. Jours manquants de la Boutique.** Existe-t-il une source quotidienne des ventes boutique (la table `products` est agrégée par période) ? Sans elle, la couverture dite est la durée en jours et un jour sans vente n'est pas détecté. Je n'ai lu aucune base : la question reste à trancher par la lecture de Guardian. Recommandation : dire la durée en jours, écrire « jours sans vente non détectés » dans « Détails », et ouvrir un lot si une source quotidienne existe.
- **Q8. La phrase « le point stable de la période » (commerce positif, carburant à surveiller).** Elle affirme une stabilité de la Boutique qui dépend d'une comparaison. Recommandation : la reprendre dans le lot de code pour qu'elle ne s'écrive que si la Boutique est comparable ; sinon la supprimer.
- **Q9. Titre « Ventes carburant : périodes non comparables ».** Le deux-points et la formulation conviennent-ils, ou « Ventes carburant : comparaison impossible » ? Recommandation : « périodes non comparables », plus précis.

## 10. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt** (`origin/production` au `a329d0bf`) : toutes les lignes citées ci-dessus, relues dans les fichiers ; les textes « Aujourd'hui » de la maquette, produits par les vrais moteurs. Lancés avec le vrai moteur : les trois motifs carburant sous un même titre, le titre « Écart carburant à traiter » au-dessus de « Les 3 carburants sont sous contrôle », le verdict et la lecture du directeur avec un secteur renseigné sur cinq, « globalement stable » avec Opérations à corriger, « 4 secteurs sur 5 mesurés », « Boutique au 21/12 ».

**Non prouvé**
- Aucune lecture de base, aucun outil Supabase : le nombre de quarts par jour d'un site carburant n'est pas connu du code lu (seul FDJ en attend 2) ; la fiche compare donc les deux fenêtres entre elles, sans promettre un « attendu ».
- Le cas du gérant « confiance élevée déduite du rang » n'est pas retrouvé au code : la cause trouvée est `validable` (point 6).
- La `preuve` et les `limites` de chaque moteur de candidats n'ont pas été relues une à une ; seuls ceux cités (l.787, 855, 889, 916, 944, 988, 1046, 1085) l'ont été.
- Les « jours sans vente » de la Boutique ne sont pas détectables au code lu (Q7).
- Le libellé « Priorité n » est écrit dans le Brief seul ; l'ancien libellé du composant partagé reste utilisé par les autres pages et n'est pas harmonisé ici (DIR-5 ou lot Design System).
- Le rendu réel du Brief (pas de page rendue avec un site réel) : la maquette est une reconstruction, mesurée sans débordement, pas une capture du Brief.
- La fusion de la fiche : les lignes citées peuvent bouger avec les PR concurrentes (DIR-4 et DIR-5 touchent aussi les libellés).

## 11. Mesures de la maquette (Playwright, Chromium sans écran, polices de repli)

Quatre cadres (390 et 1 280 px, Nuit et Jour), six blocs chacun : aucun élément ne sort de son cadre, aucun débordement horizontal de la page. Hauteur : 6 214 px à 390 px, 2 051 px à 1 280 px. La maquette ne contient aucun contrôle interactif.
