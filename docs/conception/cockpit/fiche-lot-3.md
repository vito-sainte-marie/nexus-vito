# Fiche de conception : Cockpit, lot 3 (action et suivi, sans persistance nouvelle)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.2, sections 3, 5, 6, 7 et 11. Skill `nexus-design-experience` chargé. Établie le 14/12/2026 par CC à la demande de Guardian (409 7711455328, cadre d'origine 7704660846), **documentation seulement : aucun code, aucune migration, aucune lecture de la base de Production**. Tout ce qui suit est lu dans les migrations et les fichiers du dépôt. Ce que le dépôt ne peut pas dire (ce qui est réellement appliqué en Production) est marqué « à confirmer par Guardian ».

Cadre posé par Guardian pour ce lot : un cycle à **quatre états** (Vu, Pris en charge, Converti en action, Résolu) **lu sur des colonnes existantes** ; **aucune persistance nouvelle**, aucune migration, **aucune écriture à l'ouverture** ; toute lecture ou écriture filtrée par le site (`SITE_ACTUEL`, RLS, ou fonction qui contrôle le site). Deux reprises de 2-bis sont à faire dans ce lot (arbitrages 1 et 3 de Guardian) : la ligne repliée « À venir (N) » et « Sans échéance » pour un rappel sans date. Elles ouvrent le premier incrément.

## Les 11 points du référentiel (section 7)

1. **Utilisateur cible** : manager et gérant (garde `nexusRequireGestion` inchangée). Qui peut faire quoi, par action, est une question ouverte (Q1) : les droits réels sont ceux du serveur, la page ne les élargit jamais.
2. **Besoin principal** : savoir, pour chaque action proposée, **où elle en est** (déjà vue, prise en charge, convertie en action, résolue) et ne plus voir revenir comme neuf ce qui est déjà traité, sans que NEXUS écrive quoi que ce soit en base de lui-même.
3. **Trois informations à comprendre en premier** : (1) la première action à faire (synthèse du lot 1), (2) les urgences, (3) pour chaque carte, **un état lisible en un mot** (« Vu », « Pris en charge », « Converti en action », « Résolu »), jamais plus d'un.
4. **Actions possibles** : celles qui existent déjà (voir section « Les écritures qui existent ») ; le lot ne crée aucune écriture nouvelle d'un type inconnu. Il peut **brancher** dans Cockpit des écritures qui existent déjà ailleurs (Q3, Q4).
5. **Canevas** : celui des lots 1 et 2 (blocs A à E). Un seul ajout visible : la ligne repliée « À venir (N) » en fin d'Organiser. Une pastille d'état et, dans le détail dépliable, une ligne « Historique » par carte.
6. **Composants réutilisés** : `NexusClassement` (2a), `NexusConseiller` (normaliseurs), `NexusRisquesDonnees` (`resoudreSignalDetail`, RPC `risque_traiter` déjà écrites), `NexusConseillerDonnees`, les écritures de Cockpit (`enregistrerJournalDecision`, `marquerRappelFait`, `marquerCaisseJustifiee`), la carte `carteAction` et sa zone dépliable, `NexusBadgeEtat` pour la pastille.
7. **Réservé aux détails** : l'historique daté d'une carte (« Vu le JJ/MM, pris en charge le JJ/MM par ... »), le motif saisi, la suite d'une série de rappels, la liste « À venir ».
8. **Premier écran à 375 × 812 et 1280 × 800** : inchangé. L'état tient dans la pastille existante de la carte (pas de ligne de plus). Les urgences restent à trois cartes au plus.
9. **États** : par source, comme aux lots 1 et 2, plus un nouvel état **« État non lu »** par source quand la colonne d'état ne peut pas être lue (jamais un état inventé, jamais « Nouveau » par défaut quand la lecture a échoué). Une carte dont l'état n'a pas de colonne affiche **aucun état** plutôt qu'un faux (Q2).
10. **Exceptions à la charte et leur raison** : aucune prévue. Jetons seulement, cibles de 44 px pour tout bouton d'action, la pastille d'état ne repose jamais sur la couleur seule.
11. **Maquette** : à produire pour 3b (la pastille et l'historique dépliable) avant le code, si Guardian valide le découpage. Le tableau de correspondance ci-dessous tient lieu de spécification pour 3a.

## Ce que le dépôt établit

### Les colonnes d'état qui existent vraiment (lues dans les migrations)

| Source | Colonnes | Où | Écrites par quoi aujourd'hui (dans le dépôt) |
|---|---|---|---|
| `advisor_messages` | `displayed_at`, `acknowledged_at`, `converted_to_action_at`, `resolved_at`, et `status` (`nouveau`, `affiche`, `acquitte`, `converti_action`, `resolu`, `expire`) | `20260101000000_baseline_pre_existing_schema.sql` l. 525 à 548 ; RLS par site (`20260728140338`, lecture, insertion et modification par `site_id` de l'employé) | `converted_to_action_at` + `status = 'converti_action'` : les fonctions SQL `assigner_controles_tenue_depuis_message` et `assigner_justifications_caisse_depuis_message` (baseline l. 67 et 108). `resolved_at` + `status = 'resolu'` : `NEXUS-Centre-Intelligence-v1.html` l. 905. **`displayed_at` et `acknowledged_at` ne sont écrites par aucun code du dépôt** (ni page, ni module, ni fonction SQL). |
| `nexus_risk_signals` (signaux de risque, ce que Cockpit lit) | `statut` (`surveille`, `resolu`, `expire`), `statut_risque` (`actif`, `en_traitement`, `sous_surveillance`, `non_evalue`, `resolu`), `action_declaree_le`, `regularisation_ponctuelle_le`, `resolu_le`, `resolu_note`, `resolution_mode`, `historique_transitions` (jsonb), `derniere_detection_le`, `etat_observation`, `observation_le` | `20260812123535`, `20261129120000` (RQ-C1, en-tête « TEST UNIQUEMENT »), `20261204150000` (lot D) | RPC `risque_traiter(p_id, p_action, p_motif)` : `prendre_en_charge` donne `en_traitement` ; `surveiller` donne `sous_surveillance` ; `declarer_action_ponctuelle` et `declarer_action_de_fond` posent `action_declaree_le` ; `resoudre` pose `resolu_le`. Réservée manager et gérant du site, refuse un signal d'un autre site. **Aucune page du dépôt n'appelle `risque_traiter`** : seul `nexus-risques-donnees.js` (`resoudreSignalDetail`) l'enveloppe, et ni Cockpit ni une autre page ne l'utilise. Aucune colonne « vu » n'existe sur cette table. |
| Alertes `fdj_alertes`, `inventaire_alertes`, `carburant_sonde_alertes` | `vue`, `vue_par`, `vue_le` ; `fdj_alertes` ajoute `resolue_automatiquement` et `resolue_le` (posés par un recalcul, jamais par un clic) ; `inventaire_alertes` a `statut`, `resolution`, `resolue_le`, `assignee_a` ; `carburant_sonde_alertes` a `vue*` seulement (le manager ne peut modifier que ces trois colonnes) | `20260809134116`, `20260815213225`, `20260803015407`, `20261105190000` | « Vu » par les écrans FDJ, Inventaire et Carburant du manager. **Cockpit ne lit aucune de ces tables aujourd'hui.** |
| `rappels` | `fait`, `fait_le` | `20260728222338` | `marquerRappelFait` (Cockpit), Brief, Paramètres > Rappels |
| `audits_caisse` | `commentaire`, `commentaire_le` | baseline | `marquerCaisseJustifiee` (Cockpit) : la justification vaut résolution pour l'écart |
| `journal_decisions` | aucune colonne d'état : une ligne par décision notée (`candidate_id`, `rule_id`, `recommandation`, `date`, `employee_id`, `created_at`, `ca_reference`, `periode_reference_debut`, `periode_reference_fin`) | baseline | `enregistrerJournalDecision` (« Noter cette décision »), insertion seulement |

À confirmer par Guardian (je n'ai pas lu la Production) : que `20261129120000` (statut_risque, TEST UNIQUEMENT en en-tête) et `20261204150000` soient bien appliquées en Production ; sinon, `statut_risque` n'existe pas là-bas et l'état des signaux ne peut se lire que sur `statut`.

### Les écritures qui existent déjà dans Cockpit

| Écriture | Où | Ce qu'elle fait | Garde de site |
|---|---|---|---|
| « Noter cette décision » | `enregistrerJournalDecision` (page, l. 853) | insère une ligne `journal_decisions` pour un candidat validable (produits R2, R3, R4, stock rayon) ; alimente `VALIDEES_SITE`, donc la carte disparaît de la liste | la ligne porte `site: SITE_ACTUEL` ; RLS d'insertion |
| « Marquer comme fait » | `marquerRappelFait` (l. 1638) | `rappels.update({ fait: true, fait_le })` par `id` | RLS manager ou gérant du site |
| « Justifié » (caisse) | `marquerCaisseJustifiee` (l. 1664) | `audits_caisse.update({ commentaire, commentaire_le })` par `id` | RLS du site |
| « Ajouter un rappel » | `ajouterRappel` (l. 1631) | insère un rappel avec `site: SITE_ACTUEL` | RLS |
| `import_cadence_etat` | l. 1264 | lecture seule (RPC), pas une écriture | fonction qui lit le site du compte |

Aucune de ces écritures ne se déclenche à l'ouverture (`test_cockpit_lot0bis_20261214.js` le garde). **Aucune carte Stock, Dates courtes, Signal de risque ni Produits R1 n'a d'écriture dans Cockpit** : elles renvoient vers un écran (stock, liste Dates courtes) ou n'ont pas de geste.

## Du groupe d'action à un état du cycle

« Le cycle » veut dire ici : **quel état peut-on lire, aujourd'hui, sans rien créer**. Une case vide est un manque réel du schéma, pas un oubli (Q2).

| Groupe | Carte | Vu | Pris en charge | Converti en action | Résolu |
|---|---|---|---|---|---|
| **Agir** | Écart de caisse | aucune colonne | aucune colonne | aucune colonne | `audits_caisse.commentaire_le` renseigné (la carte sort déjà de la liste) |
| **Agir** | Signal de risque A ou B | aucune colonne (`nexus_risk_signals`) | `statut_risque = 'en_traitement'` | `action_declaree_le` renseigné | `statut_risque = 'resolu'` / `resolu_le` |
| **Agir** | Rupture réelle, Dates courtes périmés | aucune colonne | aucune colonne | aucune colonne | aucune : l'état se constate dans l'écran de stock ou de Dates courtes (la carte disparaît quand la donnée change) |
| **Organiser** | Rappel | aucune colonne | aucune | aucune | `rappels.fait` / `fait_le` |
| **Organiser** | Comptage de rayon, échéance 14 jours, contrôle ancien | aucune | aucune | aucune | aucune (même raison) |
| **Développer** | Produits R2, R3, R4 | aucune | `journal_decisions` : une ligne existe pour ce `candidate_id` (déjà lue, c'est `VALIDEES_SITE`) | aucune | aucune ; l'évolution observée (ci-dessous) est une mesure, pas un état |
| **Suivre** | Signaux C et D | aucune colonne | idem signaux | idem signaux | idem signaux |
| (hors Cockpit aujourd'hui) | Messages du Conseiller `advisor_messages` | `displayed_at` (jamais écrite) | `acknowledged_at` (jamais écrite) | `converted_to_action_at` (écrite par les fonctions d'assignation) | `resolved_at` (écrite par Centre d'Intelligence) |
| (hors Cockpit aujourd'hui) | Alertes FDJ, Inventaire, Carburant | `vue_le` | aucune (Inventaire : `assignee_a`) | aucune | `resolue_le` (FDJ, Inventaire) |

**Lecture honnête de ce tableau** : sans colonne nouvelle, le cycle complet à quatre états n'existe que pour **les signaux de risque** (trois états sur quatre, sans « Vu ») et pour **`advisor_messages`** (trois états lisibles, deux jamais écrits). Pour les écarts de caisse et les rappels, seul « Résolu » est lisible. Pour les ruptures, Dates courtes et comptages, aucun état n'est lisible. C'est la contrainte « aucune persistance nouvelle » qui le dit, pas une négligence de conception. Le lot doit donc **afficher moins qu'un cycle complet là où il manque une colonne**, et le dire.

### L'évolution observée et les décisions notées

- **Décisions notées** : chaque « Noter cette décision » est une ligne de `journal_decisions`. Dans le cycle, elle correspond à « Pris en charge » pour les cartes Produits (le manager a décidé), pas à « Résolu » : rien ne dit que le geste a été fait.
- **Évolution observée (lot 0 bis)** : `renderBouclage` (l. 1300 à 1345) joint chaque décision notée avec chiffre d'affaires de référence (`ca_reference`, `periode_reference_*`) à la première période comparable qui la suit, et affiche « Décision du JJ/MM : évolution observée : +x % ». C'est une **mesure**, calculée à la lecture, qui n'écrit rien. Dans le lot 3, elle se rattache à la carte de la décision : « Pris en charge le JJ/MM » puis, dès qu'une période comparable existe, « Évolution observée : +x % » dans l'historique dépliable de la même carte. Elle **ne devient jamais « Résolu »** : mesurer un effet n'est pas constater qu'un geste a été fait.
- Les décisions sans `ca_reference` (caisse, rappels) n'ont pas d'évolution observée ; leur historique s'arrête au dernier état lisible.

## Ce qui est visible au manager

- **Une pastille d'état par carte, un mot** : « Vu », « Pris en charge », « Converti en action », « Résolu ». Seul le dernier état atteint s'affiche, avec la date dans le détail. Une carte sans colonne d'état n'affiche **aucune** pastille (pas de « Nouveau » inventé).
- **Les cartes résolues ne reviennent pas** dans les groupes (c'est déjà le cas pour rappels, caisse et signaux résolus) ; elles restent consultables dans l'historique dépliable de leur source, pas dans Cockpit. Q5 : un compteur « Traité aujourd'hui (N) » en Suivre ?
- **Pas de « Vu » sans écriture** : « Vu » demande d'écrire `displayed_at` ou `vue_le`, donc un geste explicite (ouvrir la carte, ou un bouton « Marquer comme vu »), **jamais l'ouverture de la page**. Q3.
- Le texte de l'état est celui du schéma, sans reformulation qui promette plus qu'il ne sait (par exemple « Pris en charge » pour `en_traitement`, jamais « En cours de résolution »).

## Incréments, branches et ordre

Un lot actif à la fois, une PR par incrément, brouillon, base `production`, CI verte avant annonce. Chaque incrément garde verts : l'isolation par site (`test_cockpit_isolation_site_20261214.js`, avec ses nouvelles lectures inscrites), l'absence d'écriture à l'ouverture (`test_cockpit_lot0bis_20261214.js`), les jetons (`test_charte_interface.js`), le rejeu dans l'arbre construit.

| Incrément | Branche | Contenu | Migration |
|---|---|---|---|
| **3a, reprises de 2-bis** | `claude/cockpit-3a-a-venir-sans-echeance` | (1) ligne repliée **« À venir (N) »** en fin d'Organiser, **hors compte**, listant texte et date des rappels isolés à plus de 14 jours sans retard (aujourd'hui ils disparaissent de Cockpit) ; chaque ligne garde « Marquer comme fait » ; (3) rappel sans date : libellé **« Sans échéance »** à la place de « Cette semaine » (le test `test_conseiller_grammaire_dedup_v2227.js`, qui fige l'ancien libellé, est adapté). Aucune requête de plus : les rappels sont déjà lus. | non |
| **3b, lecture de l'état** | `claude/cockpit-3b-etats-lus` | module pur `nexus-conseiller-cycle.js` : `etatDuCycle(source, ligne)` selon le tableau ci-dessus (une seule table de correspondance, un `ruleId` ou une source inconnue donne « aucun état » avec avertissement) ; pastille et historique dans `carteAction` ; sources d'état non lues nommées. Les colonnes d'état viennent des lectures **déjà faites** (rappels, caisse, signaux, journal) : on ajoute des colonnes au `select`, pas de requête. Maquette d'abord. | non |
| **3c, gestes déjà écrits** | `claude/cockpit-3c-gestes` | brancher dans Cockpit les écritures qui existent déjà et ne sont pas appelées : `risque_traiter` (prendre en charge, résoudre avec motif) sur les cartes de signaux, via `NexusRisquesDonnees.resoudreSignalDetail` et une fonction sœur pour `prendre_en_charge`. Avec confirmation et motif obligatoire (le serveur l'exige). Après succès, relecture comme pour les rappels. | non, la RPC existe, **à confirmer en Production (Q2)** |
| **3d, alertes et messages** (conditionnel) | `claude/cockpit-3d-alertes` | seulement si Guardian répond oui à Q4 : lire les alertes `vue_le` / `resolue_le` et `advisor_messages` dans Cockpit comme sources de cartes | non, mais **lectures nouvelles** : à compter par la trace de Guardian |

Ordre : 3a (indépendant, petit, corrige deux écarts constatés), puis 3b (aucune écriture, sûr), puis 3c (premier geste nouveau dans Cockpit, donc après que l'état se lit), puis 3d si décidé.

## Épreuves prévues

- **3a** : rappel isolé à J+15 : dans « À venir », hors compte d'Organiser (le compte du groupe ne change pas) ; J+14 : carte ordinaire ; retard : jamais dans « À venir » ; chaque ligne porte son identifiant et un « Marquer comme fait » qui agit sur son rappel ; ordre stable ; sans date : « Sans échéance », jamais « Cette semaine » ; ligne repliée par défaut, absente si N = 0 ; mutants (« À venir » compté, rappel en retard relégué, texte ou date manquants, ancien libellé).
- **3b** : table de correspondance exhaustive (chaque source × chaque valeur de colonne donne un état ou « aucun », jamais un état inventé) ; une colonne `NULL` ne donne jamais « Vu » ; plusieurs colonnes renseignées : le dernier état atteint gagne ; lecture d'état en échec : « État non lu » et pas d'état par défaut ; **aucune requête de plus** (comparaison avec la trace de 2d : 17) ; aucune écriture à l'ouverture ; mutants (état décalé, `NULL` lu comme atteint, ordre des états inversé).
- **3c** : un seul appel par clic, jamais à l'ouverture ; motif obligatoire (refus affiché tel que renvoyé par le serveur) ; refus de site (`42501`) affiché sans planter ; double clic sans double appel ; la carte se relit après succès ; mutants (appel à l'ouverture, motif vide accepté, mauvais identifiant).
- **Toujours** : isolation par site, aucune écriture à l'ouverture, jetons, `?v=` bumpés sur toutes les pages chargeant un fichier modifié, rejeu dans l'arbre construit, suite complète contre la liste de référence.

## Questions ouvertes pour Guardian

1. **Qui peut faire quoi.** Les gestes d'écriture (`risque_traiter`, rappels, justification de caisse) sont réservés au manager et au gérant du site par le serveur. Le gérant seul pourrait-il résoudre un signal de risque ? Un manager peut-il résoudre un signal qu'il n'a pas pris en charge ? Je propose de ne rien ajouter à ce que la RPC permet déjà.
2. **États sans colonne existante.** Le tableau montre que le « Vu » n'existe sur aucune carte de Cockpit, et que caisse, rupture, Dates courtes et comptages n'ont aucun état lisible. Acceptez-vous d'**afficher moins** (pastille seulement là où une colonne existe, rien ailleurs), ou voulez-vous une migration (hors du cadre actuel) ? Et confirmez-vous que `statut_risque` et `action_declaree_le` sont bien appliquées en Production (leur en-tête dit « TEST UNIQUEMENT »).
3. **Le « Vu ».** Il exige une écriture, donc un geste (ouvrir la carte ou bouton « Marquer comme vu »), jamais l'ouverture de la page. Pour les signaux de risque il n'y a **aucune colonne** : « Vu » y est-il simplement absent ? Pour `advisor_messages`, `displayed_at` et `acknowledged_at` ne sont écrites par rien aujourd'hui : on les écrit depuis Cockpit (une écriture nouvelle, sans migration), ou on ne montre que « Converti » et « Résolu » ?
4. **Périmètre des sources.** Le lot 3 reste-t-il sur ce que Cockpit lit déjà (caisse, signaux, rappels, journal, produits, stock, Dates courtes), ou ajoute-t-il les alertes (`vue_le`, `resolue_le`) et `advisor_messages` (incrément 3d, donc des lectures nouvelles) ? Je recommande de ne pas le faire dans ce lot.
5. **Cartes résolues.** Elles sortent des groupes (comportement actuel). Voulez-vous un compteur « Traité aujourd'hui (N) » en Suivre, calculé sur les colonnes `fait_le`, `commentaire_le`, `resolu_le` du jour (lecture seule, déjà lues) ?
6. **Écrans.** Maquette de la pastille et de l'historique dépliable avant 3b : sur la carte et dans son détail seulement, ou aussi une vue « Suivi » séparée ? Je recommande la carte seulement (rien de plus à l'écran, la hauteur des groupes ne change pas).
7. **Mesure de réussite.** Proposition : (i) aucune carte résolue ne revient ; (ii) aucune écriture à l'ouverture (épreuve) ; (iii) nombre de requêtes à l'ouverture inchangé par rapport à 17 ; (iv) à la recette de Guardian en Production, la pastille d'une carte de chaque source réelle correspond à la colonne lue en base (par vous, sur identifiants). Y a-t-il une mesure d'usage que vous voulez ajouter ?
8. **« À venir (N) »** : à 14 jours ou plus, ou au-delà d'un autre seuil ? Je garde 14 (le seuil de 2-bis) et je liste date croissante, dix lignes au plus puis « Voir les autres ».

## Ce que je ne peux pas faire

- **Aucun aperçu navigateur** dans ce fil : je n'ai ni vu ni mesuré le rendu, et le dépôt ne me dit pas ce qui est réellement appliqué en Production. Tout le tableau ci-dessus vient des migrations et du code, pas de la base.
- **Aucune lecture de Production**, aucune écriture, aucune migration : la fiche n'en demande pas. Les questions 2 et 3 sont celles où un manque de colonne ne peut être levé que par une décision de Guardian ou du gérant.
- Je ne peux pas dire, sans lecture de la base par Guardian, combien de lignes `advisor_messages` ont `displayed_at` ou `acknowledged_at` renseignés (le code n'en écrit aucun, donc probablement zéro, mais c'est une déduction).
