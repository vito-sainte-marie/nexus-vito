# Grille de recette : Cockpit (lot 4)

Établie le 14/12/2026 par CC à la demande de Guardian (409, 7713571205). **Documentation seule** : aucun code, aucune donnée réelle, aucun identifiant. **Aucun aperçu navigateur n'a été ouvert pour la rédiger** : rien de visuel n'a été vu ni mesuré par CC. Chaque résultat attendu est tiré du code et des épreuves du dépôt (lots 0 bis à 3c) et reste à constater à l'exécution.

Page : `NEXUS-Cockpit-v2.html`. Exécutant de toute la grille : **Guardian**. Cases : Conforme / Non conforme (à cocher à l'exécution, avec la capture ou la ligne de réseau qui le prouve).

## 0. Règles d'exécution

- **Écriture réelle : GO écrit du gérant obligatoire.** Aucun cas de cette grille n'exige d'écrire. Les cas G (gestes) s'arrêtent **avant** « Confirmer ». Le premier geste réel est fait par le gérant ou sur son GO écrit, hors de cette grille.
- **Production** : aucune lecture hors GO, toujours filtrée par site (règle en vigueur). Les cas qui demandent un compte réel nomment le profil (`<COMPTE_MANAGER>`, etc.), jamais un identifiant.
- **Placeholders** utilisés ci-dessous : `<SITE_A>` (station de recette), `<SITE_B>` (seconde station), `<COMPTE_GERANT>`, `<COMPTE_MANAGER_A>`, `<COMPTE_EMPLOYE_A>`, `<COMPTE_MANAGER_B>`, `<SIGNAL_FDJ>` (un signal du domaine FDJ), `<SIGNAL_AUTRE>` (un signal hors FDJ), `<RAPPEL_SERIE>` (une série de rappels), `<REF_COMPTEE_ZERO>`. Les valeurs réelles restent chez Guardian.
- **Viewports** : 375 × 812 (mobile), 768 × 1024 (tablette, quand « 768 » est indiqué), 1280 × 800 (bureau). **Thèmes** : Jour et Nuit (et Auto une fois, cas E2). Chaque cas visuel se joue dans les deux thèmes ; la colonne « Jeu » dit lesquels sont obligatoires.
- **Constat réseau** : onglet Réseau des outils de développement, filtre sur l'hôte de la base, « Conserver le journal » activé, rechargement forcé. Les méthodes se lisent dans la colonne Méthode ; les RPC sont des POST vers `/rest/v1/rpc/<nom>` (voir cas M3).
- Un cas sans case cochée n'est pas exécuté ; il n'est jamais réputé conforme.

## 1. Lot 0 bis : l'ouverture ne touche à rien

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| A1 | Ouvrir Cockpit avec `<COMPTE_MANAGER_A>`, journal réseau vidé avant. | Aucune requête POST, PATCH, PUT, DELETE ; aucune RPC d'écriture (cas M3). | Réseau, filtre méthode : seules des lectures (GET, et POST de RPC de lecture listées en M3). | 375 et 1280, Jour | Guardian, `<COMPTE_MANAGER_A>` | ☐ Oui ☐ Non |
| A2 | Rester 60 s sur la page sans rien toucher. | Toujours aucune écriture (pas de requalification automatique des risques à l'ouverture). | Même journal, après 60 s. | 1280, Nuit | Guardian | ☐ Oui ☐ Non |
| A3 | Couper la lecture d'une source (blocage de l'hôte d'une table dans les outils réseau, ou compte sans droit de lecture) puis recharger. | La source est **nommée** (« Signaux de risque non lus », « Stock non lu », etc.), le groupe concerné n'affiche jamais « aucune action » comme si la source était vide ; les autres groupes restent lisibles. | Texte de la page ; la ligne de la table bloquée est en erreur au réseau. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| A4 | Ouvrir sur un jour sans donnée (station sans import récent). | États « non lu » ou « à jour » nommés, jamais un zéro inventé. | Texte de la page. | 1280, Jour | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| A5 | Cliquer « Noter cette décision » sur une carte (cas **bloqué** : s'arrêter, ne pas valider si l'écriture n'est pas autorisée par le GO du gérant). | Le bouton existe, nommé ainsi, sur les cartes qui portent une décision ; sa présence n'écrit rien. | Réseau : aucune requête avant le clic. | 375 et 1280 | Guardian ; écriture réelle = GO gérant | ☐ Oui ☐ Non |
| A6 | Relire les libellés d'une carte de chaque groupe. | Français naturel, accents, espaces insécables avant `:` `%` `€`, virgule décimale, aucun tiret long. | Lecture. | 375, Jour | Guardian | ☐ Oui ☐ Non |

## 2. En-tête et menu

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| E1 | Cliquer « ☰ Menu » en haut. | Le même menu que l'onglet « Menu » de la barre du bas s'ouvre, sans changer de page. | Menu ouvert, URL inchangée. | 375, 768, 1280 | Guardian | ☐ Oui ☐ Non |
| E2 | Choisir successivement Jour, Nuit, Auto dans le sélecteur de thème. | Le thème change aussitôt et le choix survit à un rechargement ; Auto suit le thème du système. | Attribut `data-theme` de la racine (`jour` ou `nuit`) ; rechargement. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| E3 | Comparer la photo d'en-tête en Jour et en Nuit. | Une photo de jour en thème Jour, celle de nuit en thème Nuit ; le texte reste lisible dessus (voir contraste, cas Q1). Dette connue : la photo n'est pas propre à chaque site (section 14). | Capture dans chaque thème. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| E4 | Toutes les informations d'avant sont là : logo, « Bonjour », poste, titre. | Rien n'a disparu de l'en-tête ; hauteur stable au chargement (CLS, cas M2). | Capture. | 375 | Guardian | ☐ Oui ☐ Non |

## 3. Synthèse d'une phrase

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| S1 | Lire la synthèse sous l'en-tête. | **Une phrase** : « Commencez par : … » (la première action), ou « Aucune action à engager en premier. » | Texte. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| S2 | Lire les comptes par groupe (tuiles Agir, Organiser, Développer, Suivre). | Chaque compte égale le nombre de cartes de son groupe, « À venir » exclu. Compter à la main dans l'onglet ouvert. | Comparer tuile et cartes. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| S3 | Lire la ligne de méta. | « Donnée la plus ancienne : JJ/MM (source). » nomme la source ; si l'import de ventes est en retard : « Ventes au JJ/MM, import en retard de N jour(s). » | Comparer à la date réelle du dernier import (`<SITE_A>`). | 1280, Jour | Guardian | ☐ Oui ☐ Non |
| S4 | Même lecture en Nuit. | Même texte ; contraste suffisant (Q1). | Capture. | 375, Nuit | Guardian | ☐ Oui ☐ Non |

## 4. Urgences

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| U1 | Lire le bloc Urgences. | Une urgence est : caisse critique, rupture réelle, ou signal « anomalie » / « risque avéré » en confiance A ou B **dont la dernière détection a moins de 30 jours**. Rien d'autre (ni rappel en retard, ni signal C ou D). | Pour chaque urgence, vérifier type, confiance et date. | 1280 | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| U2 | Frontière des 30 jours : repérer ou faire constater un signal détecté il y a 29 jours et un autre il y a 30 jours. | 29 jours : urgence ; 30 jours : plus une urgence (il retombe en Agir ou ailleurs selon son rang). | Date de dernière détection du signal. | 1280 | Guardian ; données réelles du site, lecture filtrée par site | ☐ Oui ☐ Non |
| U3 | Compter les cartes visibles du bloc. | Au plus **3 cartes**. Au-delà : bouton « Voir les N autres » ; N = total moins 3 ; un clic déplie le reste, le libellé devient « Voir moins ». | Compter, cliquer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| U4 | Pour une carte avec un montant, comparer le montant et la phrase de justification dépliée. | Le montant de la carte **est** celui de la justification (par exemple « 64 € sur 7 occurrences ») ; sans montant dans la phrase, la carte n'affiche pas d'impact. | Lire les deux. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| U5 | Repérer la pastille de chaque urgence. | Même repère partout (pastille rouge), pour signaux et plans, non reposant sur la couleur seule (libellé présent). | Capture, Jour et Nuit. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| U6 | Aucune urgence sur le site. | Le bloc ne réserve pas de hauteur inutile après chargement ; aucun message d'erreur à la place. | Capture, CLS (M2). | 375 | Guardian, site sans urgence | ☐ Oui ☐ Non |

## 5. Les quatre groupes

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| G1 | Ouvrir la page. | **Agir** est ouvert par défaut ; les trois autres sont repliés. | Capture. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G2 | Ouvrir Organiser, puis Développer, puis Suivre. | **Un seul groupe ouvert à la fois** ; le précédent se replie. Les tuiles et le clavier (Entrée, Espace) font la même chose. | Observer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G3 | Dans un groupe de plus de 5 actions, compter. | **5 actions** visibles, puis « Voir les N autres » (N = reste). Rien n'est retiré : le déplier les montre toutes. | Compter. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G4 | Sur une carte, déplier « justification » et « preuve ». | Les deux se déplient et se replient, au clic et au clavier ; contenu cohérent avec le signal ; texte échappé (aucun code affiché). | Observer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G5 | Chaque carte porte un état de source nommé quand sa source n'est pas lue. | Pas de carte « fantôme » : une source en panne est nommée dans le groupe concerné (A3). | Lecture. | 375 | Guardian | ☐ Oui ☐ Non |

## 6. Rupture réelle

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| R1 | Repérer la carte de rupture. | **Une seule carte agrégée**, pas une par référence, avec le nombre de références. | Compter les cartes de rupture. | 375 et 1280 | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| R2 | Lire la date. | « N références comptées à zéro le JJ/MM : à recompter. » avec la date du comptage. | Comparer à la date réelle de comptage de `<REF_COMPTEE_ZERO>`. | 1280 | Guardian | ☐ Oui ☐ Non |
| R3 | Frontière J-7 / J-8. | Comptage de 7 jours ou moins : rupture réelle ; de 8 jours : plus une rupture réelle. Sans date : jamais une rupture réelle. | Date de comptage de la référence. | 1280 | Guardian ; données réelles filtrées par site | ☐ Oui ☐ Non |
| R4 | Suivre le lien de la carte. | Mène à la page Stock-Localise sur le bon site, sans erreur. | Navigation. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |

## 7. Dates courtes

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| D1 | Lire les alertes Dates courtes. | **Trois alertes au plus** : périmés (priorité Agir), échéance à 14 jours, contrôle ancien (priorité Organiser). | Texte. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| D2 | Suivre le lien « périmés ». | Ouvre `NEXUS-Dates-Courtes-v1.html?filtre=perimes` filtrée sur les périmés. | URL et liste. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| D3 | Suivre le lien « 14 jours ». | Ouvre `NEXUS-Dates-Courtes-v1.html?filtre=14j` filtrée sur l'échéance à 14 jours. | URL et liste. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| D4 | Comparer chaque compte de la carte au compte de la page Dates courtes ouverte par le lien. | **Mêmes comptes.** | Comparer. | 1280 | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| D5 | Source Dates courtes en panne (A3 appliqué à la RPC `dates_courtes_prevention_pertes`). | « Dates courtes non lues » nommé ; aucune alerte inventée ; reste de la page lisible. | Texte. | 375 | Guardian | ☐ Oui ☐ Non |

## 8. Rappels

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| P1 | Repérer une série de rappels de même texte (`<RAPPEL_SERIE>`). | La série n'affiche que **la prochaine échéance** ; le reste en « Puis le JJ/MM… ». | Lire la carte. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| P2 | Lire l'urgence d'un rappel. | « Aujourd'hui », « En retard depuis le JJ/MM », « Cette semaine » (1 à 7 jours), ou « Le JJ/MM ». | Comparer à l'échéance. | 1280 | Guardian | ☐ Oui ☐ Non |
| P3 | Ouvrir « À venir (N) » en fin d'Organiser. | Hors compte du groupe ; **10 lignes** puis « Voir les autres » ; rappels à plus de 14 jours sans retard. | Compter, comparer N à la liste. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| P4 | Repérer un rappel sans date. | Libellé « Sans échéance ». | Lecture. | 375 | Guardian, rappel sans date | ☐ Oui ☐ Non |
| P5 | Présence de « ✓ Marquer comme fait » sur une carte et sur une ligne « À venir ». | Bouton présent et nommé ; **ne pas cliquer sans GO** (écriture réelle) ; sa présence n'écrit rien. | Réseau : aucune requête avant clic. | 375 et 1280 | Guardian ; clic réel = GO gérant | ☐ Oui ☐ Non |

## 9. Pastilles d'état et « Traité aujourd'hui »

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| T1 | Repérer les pastilles d'état. | Seulement là où une colonne existe : « Pris en charge », « Converti en action », « Résolu ». **Jamais « Vu »** pour un signal. Pas de pastille inventée sur les ruptures, Dates courtes, comptages. | Lecture, signal par signal avec l'état en base (lecture filtrée par site). | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| T2 | La pastille ne repose pas sur la couleur seule. | Le libellé est écrit ; contraste OK en Jour et Nuit (Q1). | Capture. | 375, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| T3 | Ouvrir « Traité aujourd'hui (N) » dans Suivre. | Lecture seule ; N = éléments résolus **dans le jour de la station** (pas la veille, même à 23 h locale) ; un résolu d'il y a 3 jours est absent. | Comparer à la date de résolution. | 1280 | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| T4 | Aucun bouton d'écriture dans « Traité aujourd'hui ». | Aucun bouton, aucune requête d'écriture. | Lecture, réseau. | 375 | Guardian | ☐ Oui ☐ Non |

## 10. Gestes sur un signal (`risque_traiter`) : on s'arrête avant « Confirmer »

**Aucun de ces cas ne clique « Confirmer ».** Tout geste confirmé est une écriture réelle : GO écrit du gérant obligatoire, hors grille.

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| X1 | Sur un signal non pris, lire les boutons. | « Prendre en charge » et « Déclarer une action ». **Pas** « Résoudre » hors FDJ (`<SIGNAL_AUTRE>`). | Lecture. | 375 et 1280 | Guardian, `<COMPTE_MANAGER_A>` | ☐ Oui ☐ Non |
| X2 | Sur `<SIGNAL_FDJ>`, lire les boutons. | « Résoudre » est proposé en plus. | Lecture. | 1280 | Guardian | ☐ Oui ☐ Non |
| X3 | Sur un signal déjà pris, converti, ou résolu. | Pris : plus de « Prendre en charge » ; converti : ni l'un ni l'autre ; résolu : aucun bouton. | Lecture. | 1280 | Guardian | ☐ Oui ☐ Non |
| X4 | Cliquer un bouton de geste. | Une boîte (« alertdialog ») s'ouvre avec titre, explication, champ **Motif (obligatoire)** ; **aucune requête** n'est partie. Le focus est dans le champ motif. | Réseau : rien depuis le clic. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| X5 | Motif vide, puis motif d'espaces. | « Confirmer » est **désactivé** dans les deux cas. | Observer. | 375 | Guardian | ☐ Oui ☐ Non |
| X6 | Saisir un motif fictif (« test »), **ne pas confirmer**. | « Confirmer » devient actif ; toujours aucune requête. | Réseau. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| X7 | Annuler (bouton), puis rouvrir et fermer par Échap, puis par un clic sur le fond. | Les trois ferment sans écrire ; le focus revient au bouton d'origine. | Réseau et focus. | 1280 | Guardian | ☐ Oui ☐ Non |
| X8 | Tab et Maj+Tab dans la boîte. | Le focus reste dans la boîte (piège de focus). | Clavier. | 1280 | Guardian | ☐ Oui ☐ Non |
| X9 | Cibles : hauteur des boutons de geste et de la boîte. | **44 px au moins**. | Mesure de l'élément (outils de développement). | 375 | Guardian | ☐ Oui ☐ Non |
| X10 | Avec `<COMPTE_EMPLOYE_A>`. | Cockpit refuse l'accès (cas I3) ; aucun bouton de geste visible. | Page. | 375 | Guardian | ☐ Oui ☐ Non |
| X11 | **Hors grille, sur GO écrit du gérant seulement** : confirmer un geste sur un signal désigné par le gérant. | Succès : message « Signal pris en charge. » (ou équivalent), relecture, la pastille change d'après la base. Refus de la base : message nommé, boîte ouverte. | Une seule requête `risque_traiter` au réseau ; état en base relu. | 1280 | **Gérant ou GO gérant** ; non exécuté sans GO | ☐ Oui ☐ Non ☐ Non exécuté (pas de GO) |

## 11. États de chargement, partiel, erreur

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| L1 | Recharger avec réseau limité (profil « 3G rapide »). | Des squelettes réservent la place ; Reveal révèle les sections au fil de l'eau ; **aucun saut de mise en page**. | Capture et CLS (M2). | 375, 768, 1280 | Guardian | ☐ Oui ☐ Non |
| L2 | Chargement partiel : bloquer **une** source. | Les autres sections s'affichent ; la source bloquée est nommée (A3). | Observer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| L3 | Erreur totale : bloquer tout l'hôte de la base. | Message d'erreur nommé, aucun écran blanc, aucun « tout va bien » ; la page ne boucle pas. | Observer. | 375 | Guardian | ☐ Oui ☐ Non |
| L4 | Mouvement réduit demandé par le système. | Pas d'animation sur les urgences et les alertes de groupe. | Réglage système « réduire les animations ». | 1280 | Guardian | ☐ Oui ☐ Non |

## 12. Isolation par site et droits

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| I1 | Ouvrir Cockpit avec `<COMPTE_MANAGER_A>`, relever les cartes ; puis avec `<COMPTE_MANAGER_B>` (**deuxième station**). | Aucune carte, aucun signal, aucun rappel, aucune décision de `<SITE_B>` chez A et inversement. | Comparer les deux ouvertures (identifiants de cartes). | 1280 | Guardian ; deux comptes de deux stations | ☐ Oui ☐ Non |
| I2 | Réseau : chaque lecture porte le filtre de site, ou passe par une table à RLS ou une fonction qui vérifie le site. | Aucune requête sans filtre de site, hors RPC qui dérivent le site du compte. | Lire les paramètres des requêtes (valeurs masquées à la capture). | 1280 | Guardian | ☐ Oui ☐ Non |
| I3 | Ouvrir Cockpit avec `<COMPTE_EMPLOYE_A>`. | Accès **refusé** (garde de gestion), aucune donnée de gestion affichée. | Page et réseau. | 375 | Guardian | ☐ Oui ☐ Non |
| I4 | Ouvrir avec `<COMPTE_GERANT>`. | Accès accordé, mêmes lectures que le manager de son site. | Page. | 1280 | Guardian | ☐ Oui ☐ Non |

## 13. Cibles cliquables, clavier, contraste

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| K1 | Mesurer chaque bouton et lien d'action (menu, tuiles, cartes, « Voir les autres », « Marquer comme fait », gestes). | **44 px** de haut au moins. | Outils de développement, taille de l'élément. | 375 | Guardian | ☐ Oui ☐ Non |
| K2 | Parcourir toute la page à la touche Tab. | Ordre logique ; **focus visible** à chaque arrêt ; aucun piège hors de la boîte de geste. | Clavier. | 1280 | Guardian | ☐ Oui ☐ Non |
| K3 | Cliquer **chaque** cible de la page. | Chaque cible mène quelque part ou fait une action nommée ; aucun lien mort, aucune erreur 404. | Liste des cibles avec destination constatée. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| K4 | Valider le tiroir de menu au clavier. | Entrée/Espace ouvrent, Échap ferme, focus rendu. | Clavier. | 1280 | Guardian | ☐ Oui ☐ Non |
| Q1 | Contraste Jour et Nuit du texte courant, des libellés de pastille, du texte sur la photo d'en-tête, des boutons. | Rapport d'au moins 4,5:1 (texte courant) et 3:1 (grands textes, éléments d'interface). | Outil de contraste des outils de développement, valeur relevée dans la grille. | 375 et 1280, Jour **et** Nuit | Guardian | ☐ Oui ☐ Non |

## 14. Mesures

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| M1 | Ouvrir Cockpit, journal réseau vidé, relever le nombre de requêtes de données et la liste des tables. | Même liste de tables qu'après 2d : **14 tables**, **27 requêtes réelles** (variation admise : lectures de garde). **Aucune table nouvelle** par rapport à la liste de référence ; les lots 2e (non codé) et 3d (non codé) n'y ajoutent rien. | Réseau : compter les requêtes `/rest/v1/<table>` et `/rpc/`, dédoublonner les tables. | 1280, Jour | Guardian ; liste de référence tenue par Guardian | ☐ Oui ☐ Non |
| M2 | **CLS** : charger `nexus-mesure-reveal.js` (collé dans la console ou injecté), lancer `NexusMesure.demarrer({})` au début du chargement, puis `m.rapport()` page complète. | **CLS 0** (ou sous le seuil fixé par Guardian) à 375, 768 et 1280 ; relever aussi `structure`, `complete`, `taches_longues`. | Valeur `cls` du rapport, une mesure neuve par rejeu. | 375, 768, 1280, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| M3 | **Aucune écriture à l'ouverture.** Filtrer le journal : méthodes POST, PATCH, PUT, DELETE. | Vide, **sauf** les POST de RPC **de lecture** (par exemple `dates_courtes_prevention_pertes`, `nexus_stock_lire_etat`). Aucun appel à `risque_traiter` ni à une autre RPC d'écriture avant un geste confirmé. | Réseau : méthode et nom de la RPC. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| M4 | Rejouer M1 après avoir ouvert puis fermé un groupe, une justification, « À venir », une boîte de geste sans confirmer. | **Aucune requête de plus** : tout se déplie sur des données déjà lues. | Réseau, avant et après. | 1280 | Guardian | ☐ Oui ☐ Non |
| M5 | Mesurer l'ouverture sur un site à gros volume (si disponible). | Temps de complétude relevé et consigné ; pas de tâche longue de plus de 200 ms non expliquée. | Rapport Reveal. | 1280 | Guardian, site volumineux (placeholder `<SITE_GROS>`) | ☐ Oui ☐ Non |

## 15. Dettes connues (hors recette, à ne pas rouvrir ici)

| Dette | Où | Effet | Ce que la grille en dit |
|---|---|---|---|
| 19 requêtes de stock par rayon | Brief et Pulse | Lourdeur à l'ouverture de ces deux pages (Cockpit lit le stock par la lecture partagée). | Hors Cockpit ; mesurer seulement si Guardian ouvre Brief ou Pulse. |
| Erreurs de signaux non nommées | Brief et Pulse | Une panne de lecture n'y est pas signalée comme dans Cockpit (lot 2b). | Hors Cockpit. |
| Photo d'en-tête non propre à chaque site | Cockpit et autres pages | Même photo de jour / nuit pour toutes les stations. | Cas E3 : constater, ne pas rejeter. |
| `nexus-build.js` sans `?v=` | Pages qui le chargent | Cache non invalidé automatiquement à sa modification. | Non testé ici. |
| RPC Dates courtes lourde, fuseau en dur | `dates_courtes_prevention_pertes` | Coût serveur et jour calculé sur un fuseau fixe. | M1, M5 : constater le coût ; ne pas rejeter. |
| 2e (RPC légère) | En attente de GO du gérant | Le coût ci-dessus demeure. | Non codé, hors grille. |
| Rappel avant passation non codé | Cockpit | Le rappel de fin de poste n'existe pas. | Absent par construction. |
| Écarts de caisse résolus non comptés | « Traité aujourd'hui » | Un écart de caisse résolu dans la journée n'y figure pas. | T3 : ne pas s'attendre à les voir. |
| Alertes et `advisor_messages` (3d) | Non lus | Pas de pastille pour ces sources. | Hors lot 3, non codé. |

## 16. Tableau de synthèse de l'exécution

| Section | Cas | Conformes | Non conformes | Non exécutés | Remarque |
|---|---|---|---|---|---|
| Ouverture (A) | 6 | | | | |
| En-tête et menu (E) | 4 | | | | |
| Synthèse (S) | 4 | | | | |
| Urgences (U) | 6 | | | | |
| Groupes (G) | 5 | | | | |
| Rupture (R) | 4 | | | | |
| Dates courtes (D) | 5 | | | | |
| Rappels (P) | 5 | | | | |
| Pastilles (T) | 4 | | | | |
| Gestes (X) | 11 | | | | X11 : GO gérant |
| États (L) | 4 | | | | |
| Isolation et droits (I) | 4 | | | | |
| Cibles et contraste (K, Q) | 5 | | | | |
| Mesures (M) | 5 | | | | |

Décision de clôture : la recette est jugée par Guardian ; un cas non conforme ouvre un correctif en son propre lot. Rien n'est déployé sans l'approbation écrite du gérant.
