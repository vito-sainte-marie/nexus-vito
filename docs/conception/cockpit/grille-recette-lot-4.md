# Grille de recette : Cockpit (lot 4)

Établie le 14/12/2026 par CC à la demande de Guardian (409, 7713571205) et **ajustée le 15/12/2026 (lot 4c)** aux règles livrées de 4a à 4b-ter (PR #592 à #602). Elle remplace la version de la PR #593. **Documentation seule** : aucun code, aucune donnée réelle, aucun identifiant, aucun montant ni nom d'article. **Aucun aperçu navigateur n'a été ouvert pour la rédiger** : rien de visuel n'a été vu ni mesuré par CC. Chaque résultat attendu est tiré du code et des épreuves du dépôt et reste à constater à l'exécution. Les seules valeurs mesurées citées (797 px, 823 px) viennent de la recette de Guardian en Production, pas de CC.

Page : `NEXUS-Cockpit-v2.html`. Exécutant de toute la grille : **Guardian**. Cases : Conforme / Non conforme (à cocher à l'exécution, avec la capture ou la ligne de réseau qui le prouve).

## 0. Règles d'exécution

- **Écriture réelle : GO écrit du gérant obligatoire.** Aucun cas de cette grille n'exige d'écrire. Les cas X (gestes) s'arrêtent **avant** « Confirmer ». Aucun geste réel sans GO écrit du gérant ; le premier est fait par le gérant ou sur son GO écrit, hors de cette grille.
- **Production** : aucune lecture hors GO, toujours filtrée par site (règle en vigueur). Les cas qui demandent un compte réel nomment le profil (`<COMPTE_MANAGER>`, etc.), jamais un identifiant.
- **Placeholders** : `<SITE_A>` (station de recette), `<SITE_B>` (seconde station), `<COMPTE_GERANT>`, `<COMPTE_MANAGER_A>`, `<COMPTE_EMPLOYE_A>`, `<COMPTE_MANAGER_B>`, `<SIGNAL_FDJ>`, `<SIGNAL_AUTRE>`, `<RAPPEL_SERIE>`, `<REF_COMPTEE_ZERO>`, `<N_URGENCES>` (nombre d'urgences du jour, relevé à l'exécution), `<PERIODE_VENTES>` (JJ/MM au JJ/MM), `<DECISION_ANCIENNE>` (décision dont la mesure date de plus de 21 jours). Les valeurs réelles restent chez Guardian ; la grille n'en contient aucune.
- **Largeurs** : 375 × 812 et 390 × 844 (2 colonnes d'urgences), 768 × 1024 et 1024 × 768 (3 colonnes), 1280 × 800 et 1440 × 900 (une rangée de 4). La colonne « Jeu » dit lesquelles sont obligatoires pour chaque cas ; « six largeurs » = ces six.
- **Thèmes** : Jour et Nuit (et Auto une fois, cas E2). Chaque cas visuel se joue dans les deux thèmes sauf indication.
- **Mesure « page chargée »** (toute mesure de position, de hauteur ou de CLS) : attendre le **rendu complet**. Critère : les `<N_URGENCES>` cartes d'urgence sont rendues, la racine `#cockpitGroupes` n'est plus en attente (`data-state` à `ready` ou `partial`), les quatre tuiles affichent un chiffre (plus de tiret), **puis attendre 25 s** avant de mesurer. Une mesure trop tôt a donné 823 px au lieu de 797 px au bas des tuiles (recette de 4b-ter) : une mesure sans ce critère n'est pas recevable.
- **Constat réseau** : onglet Réseau, filtre sur l'hôte de la base, « Conserver le journal », rechargement forcé. Les RPC sont des POST vers `/rest/v1/rpc/<nom>` (voir cas M3).
- **Survol** : se constate à la souris réelle (appareil avec survol et pointeur précis), jamais au doigt.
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

## 3. Synthèse (lots 4a, 4b-bis, 4b-ter)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| S1 | Lire la synthèse sous l'en-tête. | Le titre « Vos priorités opérationnelles : N (a urgences, b interventions, c actions à organiser) » en **casse normale**, puis « Première action recommandée : … » (ou « Aucune action à engager en premier. » / « Aucune priorité à traiter sur les lectures disponibles. » selon l'état). Les groupes à zéro ne sont pas écrits ; singulier respecté (« 1 urgence »). | Texte. | six largeurs | Guardian | ☐ Oui ☐ Non |
| S2 | Comparer les comptes de la synthèse à ceux des tuiles et du bloc Urgences. | N = **urgences + interventions (Agir) + actions à organiser (Organiser)**. **Développer et Suivre n'y sont pas comptés.** Le total n'est écrit qu'une fois (pas de second compteur, pas de paragraphe « Elles regroupent… »). Chaque compte de tuile égale le nombre de cartes de son groupe, « À venir » exclu. | Compter à la main : cartes d'urgence, cartes d'Agir, cartes d'Organiser. | 375, 768, 1280 | Guardian | ☐ Oui ☐ Non |
| S3 | Lire la ligne de fraîcheur des données. | « Donnée la plus ancienne : JJ/MM (source). » nomme la source ; si l'import de ventes est en retard : « Ventes au JJ/MM, import en retard de N jour(s). » **Au bureau (1024 et plus) elle tient sur une ligne** (texte complet en infobulle si coupé). | Comparer à la date réelle du dernier import (`<SITE_A>`) ; compter les lignes. | 375, 1280 | Guardian | ☐ Oui ☐ Non |
| S4 | Même lecture en Nuit. | Même texte ; contraste suffisant (Q1). | Capture. | 375 et 1280, Nuit | Guardian | ☐ Oui ☐ Non |
| S5 | Titre de synthèse : une ligne. | Au bureau (1024, 1280, 1440), le titre tient sur **une seule ligne**, en minuscules (pas de capitales espacées) ; sur téléphone il peut passer à la ligne. | Compter les lignes ; capture. | six largeurs | Guardian | ☐ Oui ☐ Non |
| S6 | Lire la première action, puis le lien « Pourquoi cette action en premier ? ». | Le lien est **dans la ligne de la première action**, souligné, **sans encadré**. Au clic ou au clavier (Entrée, Espace) il déplie la justification **sous** la ligne ; un second clic la replie. Aucune requête de plus au dépliage (M4). | Capture avant et après ; réseau. | 375, 1280 | Guardian | ☐ Oui ☐ Non |
| S7 | Cible tactile du lien « Pourquoi… ». | **44 px de haut au moins** de zone cliquable, sans élargir la ligne de la première action ; focus visible (contour 2 px). | Mesure de l'élément (zone cliquable) ; clavier. | 375 | Guardian | ☐ Oui ☐ Non |
| S8 | Synthèse sans urgence ni action (jour calme) et synthèse avec une seule urgence. | « Aucune priorité… » nommé sans nombre inventé ; avec une urgence : « 1 urgence » au singulier. | Texte. | 1280 | Guardian, jour calme ou compte de recette | ☐ Oui ☐ Non |

## 4. Urgences (lots 4a, 4b, 4b-bis)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| U1 | Lire le bloc Urgences. | Une urgence est : caisse critique, rupture réelle, ou signal « anomalie » / « risque avéré » en confiance A ou B **dont la dernière détection a moins de 30 jours**. Rien d'autre (ni rappel en retard, ni signal C ou D, ni baisse de CA). **Une urgence n'est comptée qu'une fois** : dans le bloc, pas dans Agir. | Pour chaque urgence, vérifier type, confiance et date ; comparer au compte d'Agir. | 1280 | Guardian, `<SITE_A>` | ☐ Oui ☐ Non |
| U2 | Frontière des 30 jours : signal détecté il y a 29 jours et un autre il y a 30 jours. | 29 jours : urgence ; 30 jours : plus une urgence (il retombe dans un autre groupe ou en observation selon son rang). | Date de dernière détection du signal. | 1280 | Guardian ; données réelles du site, lecture filtrée par site | ☐ Oui ☐ Non |
| U3 | Compter les cartes d'urgence et lire la grille. | **Toutes les urgences sont visibles** (`<N_URGENCES>` cartes), sans « Voir les autres », sans repli et **jamais de carrousel** (aucun défilement horizontal). Colonnes : **2** à 375 et 390 px ; **3** à 768 et 1024 px ; **une rangée de 4** à 1280 et 1440 px (3 colonnes seulement si 3 urgences, 2 si 2). | Compter, observer la grille. | six largeurs | Guardian | ☐ Oui ☐ Non |
| U4 | Pour une carte avec un montant, comparer le montant et la phrase de justification du volet. | Le montant de la carte **est** celui de la justification ; sans montant dans la phrase, la carte n'écrit pas d'impact. Montant **en grand** (le plus grand texte de la carte, police à chasse fixe), occurrences à côté ou dessous (« N occurrences »). | Lire les deux. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| U5 | Lire la qualification de chaque carte. | Un **badge de qualification écrit** (par exemple « risque avéré », « anomalie »), couleur **et** mot ; jamais la couleur seule. Même repère pour signaux et plans. | Capture, Jour et Nuit. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| U6 | Aucune urgence sur le site. | Le bloc disparaît ; aucune hauteur réservée en trop après chargement ; aucun message d'erreur à la place. | Capture, CLS (M2). | 375 | Guardian, site sans urgence | ☐ Oui ☐ Non |
| U7 | Lire une carte d'urgence complète. | **Sans doublon** : le domaine (icône NEXUS décorative + nom) **une fois**, le badge **une fois**, un **titre court** (par exemple « Quart 1 », pas la phrase « risque avéré — domaine / Quart 1 »), le montant, les occurrences, l'intervention recommandée. Aucun texte ne se répète d'une ligne à l'autre. | Lire chaque carte. | 375, 768, 1280 | Guardian | ☐ Oui ☐ Non |
| U8 | Hauteur des cartes. | **168 px** à 375 et 390 px (2 colonnes) ; **136 px** à 768, 1024, 1280 et 1440 px. Rien ne déborde ni n'est coupé : titre sur une ligne, intervention sur deux lignes au plus. | Mesure de l'élément `urg-carte`, page chargée (critère section 0). | six largeurs | Guardian | ☐ Oui ☐ Non |
| U9 | Cliquer une carte (souris, puis clavier Entrée et Espace). | La **carte entière** est un bouton ; elle porte `aria-expanded` (faux, puis vrai à l'ouverture) ; son volet s'ouvre sous la grille. **Un seul volet ouvert à la fois** : ouvrir une seconde carte ferme la première. Un second clic referme. | Attribut `aria-expanded` ; observer. | 375, 1280 | Guardian | ☐ Oui ☐ Non |
| U10 | Lire le volet d'une urgence. | Le **titre n'est écrit qu'une fois** (pas redoublé dans le corps) ; la justification, les gestes de 3c (cas X) et les liens s'y trouvent ; texte échappé. | Lire. | 375, 1280 | Guardian | ☐ Oui ☐ Non |
| U11 | Charger la page avec `<N_URGENCES>` urgences et regarder la place des urgences pendant le chargement. | La place est **réservée** (hauteur selon le nombre d'urgences mémorisé au dernier chargement) ; aucun saut quand les cartes apparaissent. Première visite : aucune réserve, donc aucun trou. | Capture avant/après ; CLS (M2). | 375, 1280 | Guardian | ☐ Oui ☐ Non |

## 5. Les quatre groupes

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| G1 | Ouvrir la page. | Le **premier groupe qui a des actions** est ouvert (Agir s'il en a, sinon le suivant non vide, sinon Agir) ; les trois autres sont repliés. | Capture. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G2 | Ouvrir Organiser, puis Développer, puis Suivre. | **Un seul groupe ouvert à la fois** ; le précédent se replie. Tuiles et clavier (Entrée, Espace) font la même chose ; `aria-expanded` suit. | Observer, attribut. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G3 | Dans un groupe de plus de 5 actions, compter. | **5 actions** visibles, puis « Voir les N autres » (N = reste). Rien n'est retiré : le déplier les montre toutes. (Développer est limité à 5 par la règle B5 : ce cas se joue dans Agir ou Organiser.) | Compter. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G4 | Sur une carte, déplier « justification » et « preuve ». | Les deux se déplient et se replient, au clic et au clavier ; contenu cohérent avec le signal ; texte échappé. | Observer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| G5 | Chaque carte porte un état de source nommé quand sa source n'est pas lue. | Pas de carte « fantôme » : une source en panne est nommée dans le groupe concerné (A3). | Lecture. | 375 | Guardian | ☐ Oui ☐ Non |
| G6 | Lignes d'action (cartes des groupes) : lire une ligne. | Bande de gauche à la couleur du groupe ; badge d'état ; échéance et source ; chevron. Rien ne déborde à 375 px. | Capture. | 375, 768, 1280 | Guardian | ☐ Oui ☐ Non |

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

**Aucun de ces cas ne clique « Confirmer ».** Tout geste confirmé est une écriture réelle : **aucun geste réel sans GO écrit du gérant**, hors grille. Les gestes (« Prendre en charge », « Déclarer une action ») vivent dans le **volet de détail** d'une urgence ou d'un signal (lot 4b).

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| X1 | Ouvrir le volet d'une urgence ou d'un signal non pris, lire les boutons. | « Prendre en charge » et « Déclarer une action ». **Pas** « Résoudre » hors FDJ (`<SIGNAL_AUTRE>`). | Lecture. | 375 et 1280 | Guardian, `<COMPTE_MANAGER_A>` | ☐ Oui ☐ Non |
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

## 10 bis. Pictogrammes, tuiles et vie (lots 4b, 4b-bis, 4b-ter)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| V1 | Regarder les pictogrammes des quatre tuiles. | Agir : `mod-missions` ; Organiser : `mod-planning` ; Développer : `mod-evolution` ; Suivre : `mod-radar`. **Tous illustrés et encadrés, du même style** (aucun tracé au trait). 48 px, décoratifs (le nom du groupe est écrit à côté). | Capture ; l'attribut de l'image porte le nom du module. | 375, 768, 1280, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| V2 | Lire une tuile. | Pictogramme, **nom** en capitales à chasse fixe, **grand chiffre**, **ligne d'aide** : Agir « à traiter aujourd'hui » ; Organiser « cette semaine » ; Développer « ventes du JJ/MM au JJ/MM » (`<PERIODE_VENTES>`, ou « baisses de chiffre d'affaires » sans période) ; Suivre « à réexaminer ». Une source non lue est nommée sous le chiffre. | Lire les quatre tuiles. | 375, 1280 | Guardian | ☐ Oui ☐ Non |
| V3 | Tuile ouverte. | La tuile du groupe ouvert est **marquée** : fond légèrement teinté et bordure de **la couleur de son groupe** (Agir ambre, Organiser cyan, Développer vert, Suivre doré) ; une seule tuile marquée à la fois. | Capture dans chaque thème. | 375, 1280, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| V4 | Survol à la souris d'une carte d'urgence, d'une tuile, d'une ligne d'action. | La carte monte de 3 px et grossit un peu (`translateY(-3px) scale(1.015)`), ombre légère, **bordure de la couleur de l'élément** (rouge pour une urgence, couleur du groupe pour une tuile, cyan pour une ligne), **chevron qui s'allume** (celui d'une ligne d'action avance de 2 px) ; transition de 0,2 s. **Rien ne bouge dans la page autour** (CLS 0). | Souris réelle ; capture ; CLS (M2) pendant le survol. | 1280, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| V5 | Même geste au doigt (tablette ou téléphone). | **Aucun effet de survol** (souris seulement) ; au toucher, `:active` rétrécit à 99 % puis revient. | Appareil tactile. | 375, 768 | Guardian | ☐ Oui ☐ Non |
| V6 | Mouvement réduit demandé par le système, puis survol et clic. | **Aucune transition ni transformation** au survol ni au clic ; la bordure et l'état restent corrects. | Réglage système « réduire les animations ». | 1280 | Guardian | ☐ Oui ☐ Non |
| V7 | Clavier : Tab sur une tuile, une carte, une ligne. | Focus **visible** (contour cyan 2 px) ; Entrée et Espace ouvrent ; la tuile fait au moins 76 px et la carte 136 px de haut (cibles de 44 px au moins). | Clavier ; mesure. | 1280 | Guardian | ☐ Oui ☐ Non |
| V8 | Lire le contraste du texte des tuiles, des lignes d'aide et du badge, en Jour et en Nuit. | 4,5:1 au moins pour le texte courant, 3:1 pour les grands textes ; les pictogrammes restent distincts du fond dans les deux thèmes. | Outil de contraste ; capture. | 375 et 1280, Jour et Nuit | Guardian | ☐ Oui ☐ Non |

## 10 ter. Développer, bandeau A6, échéances (lots 4a, 4a-bis)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| B1 | Ouvrir Développer quand l'import de ventes est **en retard ou jamais fait** (`ventes.etat` à `en_retard` ou `jamais`). | Le **bandeau** « Recommandations issues des ventes du JJ/MM au JJ/MM, à vérifier sur la situation actuelle. » est présent en tête du groupe, **au premier chargement** (sans rechargement, sans ouvrir un autre groupe d'abord). | Texte ; réseau : la réponse d'état d'import est lue une seule fois. | 375 et 1280 | Guardian, état d'import de `<SITE_A>` | ☐ Oui ☐ Non |
| B2 | Comparer les dates du bandeau à la période des cartes de Développer. | Les dates sont la **période des ventes** des cartes (`<PERIODE_VENTES>`, du plus ancien début à la plus récente fin), pas celle d'un autre bloc. Sans période connue : « …dont la période est inconnue… ». | Comparer. | 1280 | Guardian | ☐ Oui ☐ Non |
| B3 | Quand l'import de ventes est **à jour**. | **Aucun bandeau.** | Texte. | 1280 | Guardian | ☐ Oui ☐ Non |
| B4 | Lire une carte de Développer. | Étiquette « CETTE SEMAINE · Vérifier » et ligne « Échéance : cette semaine · Source : ventes du JJ/MM au JJ/MM » (`<PERIODE_VENTES>`). | Lire. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| B5 | Compter les cartes de Développer et lire leur nature. | **5 au plus**. Chaque carte est une **baisse de chiffre d'affaires de 100 € ou plus à durée égale** (règle R2 ; aucun montant réel dans la grille) ; libellé « Baisse de chiffre d'affaires ». Ce sont les plus fortes baisses. | Compter ; vérifier montant et durée dans le volet. | 1280 | Guardian ; données filtrées par site | ☐ Oui ☐ Non |
| B6 | Chercher des cartes R3 ou R4 dans Cockpit. | **Aucune carte R3 ni R4** dans Cockpit (elles restent dans leur écran d'origine) ; aucune urgence tirée de R2. | Lecture. | 1280 | Guardian | ☐ Oui ☐ Non |

## 10 quater. Suivre : quatre états (lot 4a)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| Y1 | Ouvrir Suivre. | Les décisions mesurables sont classées en **quatre états** : « À réexaminer » (affichées d'emblée), « Favorables », « En observation », « En attente de mesure » (les trois derniers **repliés et hors compte**). | Lire. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| Y2 | Comparer le compteur de la tuile Suivre. | Il est **égal au nombre de décisions à réexaminer** (pas le total des décisions, pas les signaux en observation, pas « Traité aujourd'hui »). | Compter. | 1280 | Guardian | ☐ Oui ☐ Non |
| Y3 | Seuil : lire l'évolution observée d'une décision. | Une décision est « à réexaminer » quand l'évolution est **−30 % ou moins** ; au-dessus : favorable ou en observation selon la mesure ; sans mesure : en attente. La carte écrit l'évolution (« évolution observée : −N % ») et sa période. | Comparer valeur et état (valeurs relevées à l'exécution, non figées ici). | 1280 | Guardian | ☐ Oui ☐ Non |
| Y4 | Lire une décision dont la mesure est ancienne (`<DECISION_ANCIENNE>`). | La carte **dit que la mesure est ancienne** (phrase de mesure explicite) ; elle n'est pas présentée comme récente. | Lire. | 1280 | Guardian | ☐ Oui ☐ Non |
| Y5 | Ouvrir « Signaux en observation (N), hors compte ». | Replié, **par domaine**, **hors compte** : N n'entre ni dans la tuile ni dans la synthèse ; confiance C ou D, ou signaux anciens ; lecture seule. | Compter, comparer à la tuile. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |

## 10 quinquies. Comptes de référence et premier écran (lots 4a, 4b-ter)

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| C1 | Relever les comptes du jour : urgences, Agir, Organiser, Développer, Suivre, total de la synthèse. Les noter dans la colonne Constat. | Relation vérifiable : **total = urgences + Agir + Organiser** ; Développer et Suivre hors total. Valeurs de référence à **remplir à l'exécution** : urgences `<N_URG>`, Agir `<N_AGIR>`, Organiser `<N_ORG>`, Développer `<N_DEV>` (au plus 5), Suivre `<N_SUIVRE>`, total `<N_TOTAL>`. À titre d'orientation seulement : à la recette du 14/12 Guardian a vu quatre urgences, Agir à 2 et un total de 9 ; **Agir varie de 2 à 4 selon la donnée du jour**, ces chiffres ne sont pas figés ici. | Relevé écrit ; vérifier l'égalité. | 1280 | Guardian | ☐ Oui ☐ Non |
| F1 | **Premier écran 1280 × 800, page chargée** (critère section 0 : urgences rendues puis 25 s). | Le **bas des tuiles est à 800 px au plus** (valeur de référence mesurée à la recette de 4b-ter : 797 px, haut des tuiles à 587 px, soit 3 px de marge). Relever la valeur obtenue. | Outils de développement : bas du conteneur des quatre tuiles depuis le haut de la fenêtre, sans défilement. | 1280 × 800, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
| F2 | Mesure trop tôt (contre-épreuve de méthode, une seule fois). | Une mesure prise avant le rendu complet donne une valeur plus haute (823 px relevés une fois) : **ne pas la retenir** ; confirmer que l'écart disparaît page chargée. | Deux relevés, avant et après le critère d'attente. | 1280 | Guardian | ☐ Oui ☐ Non |
| F3 | Les quatre tuiles sont visibles sans défilement à 1280 × 800 ; relever aussi le bas des tuiles à 1440 × 900 et 1024 × 768. | Quatre tuiles entières à 1280 × 800 ; relevés notés pour 1440 et 1024 (pas de seuil imposé ici). | Capture ; valeurs notées. | 1280, 1440, 1024 | Guardian | ☐ Oui ☐ Non |
| F4 | Largeurs étroites : 375 et 390 px. | Aucun débordement horizontal ; synthèse, cartes et tuiles lisibles ; pas de texte coupé hors des cas prévus (intervention de carte limitée à deux lignes). | Capture ; défilement horizontal absent. | 375, 390 | Guardian | ☐ Oui ☐ Non |

## 11. États de chargement, partiel, erreur

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| L1 | Recharger avec réseau limité (profil « 3G rapide »). | Des squelettes réservent la place (synthèse, urgences, tuiles) ; Reveal révèle les sections au fil de l'eau ; **aucun saut de mise en page**. | Capture et CLS (M2). | six largeurs | Guardian | ☐ Oui ☐ Non |
| L2 | Chargement partiel : bloquer **une** source. | Les autres sections s'affichent ; la source bloquée est nommée (A3). | Observer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| L3 | Erreur totale : bloquer tout l'hôte de la base. | Message d'erreur nommé, aucun écran blanc, aucun « tout va bien » ; la page ne boucle pas. | Observer. | 375 | Guardian | ☐ Oui ☐ Non |
| L4 | Mouvement réduit demandé par le système. | Pas d'animation sur les urgences et les alertes de groupe ; aucune transition de survol (voir V6). | Réglage système « réduire les animations ». | 1280 | Guardian | ☐ Oui ☐ Non |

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
| K1 | Mesurer chaque bouton et lien d'action (menu, tuiles, cartes d'urgence, lien « Pourquoi… », « Voir les autres », « Marquer comme fait », gestes). | **44 px** de haut au moins (zone cliquable). | Outils de développement, taille de l'élément. | 375 | Guardian | ☐ Oui ☐ Non |
| K2 | Parcourir toute la page à la touche Tab. | Ordre logique ; **focus visible** à chaque arrêt ; aucun piège hors de la boîte de geste. | Clavier. | 1280 | Guardian | ☐ Oui ☐ Non |
| K3 | Cliquer **chaque** cible de la page. | Chaque cible mène quelque part ou fait une action nommée ; aucun lien mort, aucune erreur 404. | Liste des cibles avec destination constatée. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| K4 | Valider le tiroir de menu au clavier. | Entrée/Espace ouvrent, Échap ferme, focus rendu. | Clavier. | 1280 | Guardian | ☐ Oui ☐ Non |
| Q1 | Contraste Jour et Nuit du texte courant, des libellés de pastille, du texte sur la photo d'en-tête, des boutons. | Rapport d'au moins 4,5:1 (texte courant) et 3:1 (grands textes, éléments d'interface). | Outil de contraste des outils de développement, valeur relevée dans la grille. | 375 et 1280, Jour **et** Nuit | Guardian | ☐ Oui ☐ Non |

## 14. Mesures

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| M1 | Ouvrir Cockpit, journal réseau vidé, relever le nombre de requêtes de données et la liste des tables. | Même liste de tables qu'après 2d : **14 tables**, **27 requêtes réelles** (variation admise : lectures de garde). **Aucune table nouvelle** ; les lots 4a à 4b-ter n'ajoutent **aucune requête** (présentation et règles de classement seulement). | Réseau : compter les requêtes `/rest/v1/<table>` et `/rpc/`, dédoublonner les tables. | 1280, Jour | Guardian ; liste de référence tenue par Guardian | ☐ Oui ☐ Non |
| M2 | **CLS** : charger `nexus-mesure-reveal.js` (collé dans la console ou injecté), lancer `NexusMesure.demarrer({})` au début du chargement, puis `m.rapport()` page complète. | **CLS 0** (ou sous le seuil fixé par Guardian) aux **six largeurs** ; relever aussi `structure`, `complete`, `taches_longues`. | Valeur `cls` du rapport, une mesure neuve par rejeu. | six largeurs, Jour et Nuit | Guardian | ☐ Oui ☐ Non |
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

## 15 bis. Non-régression des chemins déjà recettés

| N° | Étapes | Résultat attendu | Constat | Jeu | Qui / données | Conforme |
|---|---|---|---|---|---|---|
| N1 | Rejouer X1 à X10 (gestes de 3c) après 4b-ter. | Résultats identiques à la recette de 3c ; on s'arrête avant « Confirmer ». Aucune requête d'écriture. | Réseau. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| N2 | Rejouer D1 à D5 (Dates courtes, 2d). | Mêmes alertes, mêmes liens (`?filtre=perimes`, `?filtre=14j`), mêmes comptes que la page Dates courtes. | Comparer. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| N3 | Rejouer I1 à I4 (droits et isolation par site). | Aucune donnée d'un autre site ; employé refusé ; gérant accepté. **Toute nouvelle lecture porte le filtre de site** ou passe par une table à RLS ou une fonction qui vérifie le site. | Réseau. | 1280 | Guardian, deux comptes de deux stations | ☐ Oui ☐ Non |
| N4 | Rejouer A1 et A2, puis M1 et M3. | **Aucune écriture à l'ouverture** ni après 60 s ; **27 requêtes** réelles, mêmes tables. | Réseau. | 375 et 1280 | Guardian | ☐ Oui ☐ Non |
| N5 | Rejouer R1 à R4 et P1 à P5 (ruptures, rappels). | Inchangés ; aucune carte R3 ni R4 (B6). | Comparer. | 1280 | Guardian | ☐ Oui ☐ Non |

## 16. Tableau de synthèse de l'exécution

| Section | Cas | Conformes | Non conformes | Non exécutés | Remarque |
|---|---|---|---|---|---|
| Ouverture (A) | 6 | | | |  |
| En-tête et menu (E) | 4 | | | |  |
| Synthèse (S) | 8 | | | |  |
| Urgences (U) | 11 | | | |  |
| Groupes (G) | 6 | | | |  |
| Rupture (R) | 4 | | | |  |
| Dates courtes (D) | 5 | | | |  |
| Rappels (P) | 5 | | | |  |
| Pastilles (T) | 4 | | | |  |
| Gestes (X) | 11 | | | | X11 : GO gérant |
| Pictogrammes, tuiles, vie (V) | 8 | | | |  |
| Développer et bandeau (B) | 6 | | | |  |
| Suivre (Y) | 5 | | | |  |
| Comptes et premier écran (C, F) | 5 | | | |  |
| États (L) | 4 | | | |  |
| Isolation et droits (I) | 4 | | | |  |
| Cibles et contraste (K, Q) | 5 | | | |  |
| Mesures (M) | 5 | | | |  |
| Non-régression (N) | 5 | | | |  |
| **Total** | **111** | | | | |

Décision de clôture : la recette est jugée par Guardian ; un cas non conforme ouvre un correctif en son propre lot. Rien n'est déployé sans l'approbation écrite du gérant.
