# B3 : matrice métier de l'ancienneté des signaux de risque

Document de conception, **sans code et sans aucune modification de règle**. Il répond à la décision 3 du gérant sur R0 ([409#issuecomment-7734807966](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7734807966), relayée par la demande rail request-35 du lot COCKPIT-REFONTE-20261214) : le principe d'alignement de Cockpit sur le moteur Risques est validé, mais **aucune réalisation n'a lieu avant la validation de cette matrice**.

Constats relevés sur la base `production` du dépôt, au commit `dbd88a3b96715552ad51d8546cfb004b67461497`. Aucune lecture de Production, aucun outil Supabase, aucun navigateur. Les exemples sont fictifs ; aucun montant réel, aucun nom de personne ni d'article.

Convention de lecture. Chaque cellule sépare :

- **Fait** : ce que dit le code, avec `fichier:ligne` ;
- **Hypothèse** : ce qu'on en déduit sans l'avoir mesuré ;
- **Non établi** : ce qui n'a pas pu être établi, avec ce qui a été cherché.

---

## 1. Principe et vocabulaire

**Principe à tenir.** L'expiration d'un délai ne prouve jamais une résolution. Un problème avéré et non résolu reste ouvert, visible et traçable. L'historique, la date de première observation et les récurrences sont préservés. Cockpit ne fait aucun calcul parallèle : il lit ce que le moteur Risques dit. La délégation manager / gérant et les règles de clôture sont celles du moteur.

**Quatre notions à ne jamais confondre.**

| Notion | Question à laquelle elle répond | Où elle vit aujourd'hui (fait) |
|---|---|---|
| **Ancienneté de l'observation** | Quand le risque a-t-il été mesuré pour la dernière fois ? | `derniereObservationLe`, `joursDepuisObservation` (`nexus-risques-moteur.js:860`) ; colonnes `observation_le`, `derniere_mesure_le`, `derniere_detection_le` ; `premiere_detection_le` ne change jamais à la mise à jour (migration `20261204150000`, instruction `update` de `risque_enregistrer_observations`, qui ne l'écrit pas) |
| **Validité actuelle** | La dernière mesure est-elle encore assez récente pour dire quoi que ce soit aujourd'hui ? | `nonActualise` et `delaiSansMesureJours` (`:839`, `:860`) ; statut `non_evalue`, libellé « Sans mesure récente » (`:726-729`) |
| **Persistance du risque** | Le problème est-il toujours ouvert, qu'il soit mesuré ou non ? | `statut` = `surveille` tant que non résolu ; niveau, mesure et compteurs conservés au passage en « sans mesure récente » (migration `20261204150000`, boucle finale « Sans mesure récente ») |
| **Résolution effective** | Une preuve a-t-elle fermé le risque ? | `statut = 'resolu'`, `resolution_mode` = `mesure` ou `decision_manager` (migration `20261204150000`, CHECK sur `resolution_mode`) ; jamais par le seul passage du temps |

**Fait central du moteur.** Le commentaire du moteur le dit en toutes lettres : « aucune mesure dans le délai du domaine : jamais une résolution » (`nexus-risques-moteur.js:723-725`), et à la lecture : « l'absence de mesure ne le résout jamais » (`:849-851`).

**Où est écrite la décision du gérant du 04/12/2026 sur les délais.** Seulement dans les commentaires du code (`nexus-risques-moteur.js:737`, en-tête de `supabase/migrations/20261204150000_risques_lot_d_etats_et_delais.sql`). La recherche de « Sans mesure récente » dans `docs/` ne trouve aucune ligne : la décision n'est pas écrite dans `docs/conception/`. Elle n'est citée que par ces deux commentaires et les épreuves (`test_risques_lot_d_etats_delais_20261204.js`, `test_risques_rq_c1_moteur_20261129.js`).

---

## 2. Règles communes du moteur Risques (valables pour les domaines qu'il porte)

Le moteur ne porte que six domaines : marge, caisse, carburant, inventaire, FDJ, équipe (`LABEL_DOMAINE`, `nexus-risques-moteur.js:961`). Le serveur n'accepte que cinq couples domaine / type / clé en écriture : caisse, FDJ, inventaire, marge, carburant (`risque_enregistrer_observations`, migration `20261204150000`, bloc « domaine/type/clé incohérents »). **Stock, Piste et Dates courtes n'en font pas partie** (voir leurs matrices).

| Règle commune | Fait (fichier:ligne) |
|---|---|
| Statuts d'un risque | `actif`, `en_traitement`, `sous_surveillance`, `non_evalue`, `resolu` (`nexus-risques-moteur.js:713`). Libellés : Actif ; À vérifier (`en_traitement` et `sous_surveillance`) ; Résolu ; Sans mesure récente (`:726-729`). |
| États d'observation | `cause_presente`, `aggravation`, `amelioration`, `normale_observee`, `donnees_insuffisantes`, `mesure_absente` (`:714`). |
| Délais « sans mesure récente » | Caisse 3, FDJ 3, carburant 3, marge 45 jours (`:740`) ; inventaire = max(3, 2 × délai propre du produit, 7 jours par défaut) (`:741-748`) ; équipe : aucun délai. Dupliqués côté serveur dans `risque_delai_sans_mesure_jours` (migration `20261204150000`), gardés par un test d'identité (commentaire `:737-739`). |
| Point de départ du délai, à la lecture | `observation_le`, sinon `derniere_detection_le`, sinon `updated_at` (`:833`) ; pour la marge, la fin de la dernière période mesurée `preuve.periode_fin` (`:835-838`). Passé le délai : `statut = non_evalue` à la lecture, sans écrire (`:849-851`). |
| Point de départ du délai, côté serveur | Jour de la station de `derniere_mesure_le`, sinon `derniere_detection_le`, sinon `updated_at` ; marge : `periode_fin`. Le passage à `non_evalue` n'est écrit que lors d'un appel de `risque_enregistrer_observations`, qui ajoute une trace `sans_mesure_recente` à `historique_transitions` (migration `20261204150000`, boucle finale). |
| L'absence de mesure | Ne fait ni progresser ni reculer le compteur de mesures conformes (même migration, commentaire d'en-tête et bloc `v_nb`). |
| Résolution par mesure | Nombre de mesures conformes consécutives, de **jours de station distincts** : 10 pour la caisse et la FDJ, 2 pour les autres (`:754-757`, migration `risque_seuil_mesures_consecutives`). Une cause observée remet le compteur à zéro. |
| Résolution par décision du manager | **FDJ seulement** : `risque_traiter(..., 'resoudre')` refuse tout autre domaine (« la résolution par décision du manager n'existe que pour la FDJ », migration `20261204150000`) et exige 0 écart FDJ non régularisé et la série de contrôles conformes atteinte. Tracée « décision du manager » (`resolution_mode = decision_manager`). |
| Droits | `risque_enregistrer_observations` et `risque_traiter` sont réservées au manager et au gérant, du même site (migration `20261204150000`, contrôles `current_employee_role()` et `current_employee_site_id()`). |
| Récidive | Un risque `resolu` dont la cause réapparaît repasse `surveille`, `resolu_le` est remis à nul, `recidive_count` augmente, et une entrée « Récidive après résolution » (avec `resolu_le` et `delai_jours`) est ajoutée à `historique_transitions` (même migration). `calculerRecidive` relit cet historique (`nexus-risques-moteur.js:813`). |
| Rien n'est supprimé | `requalifierSignalExistant` : « jamais supprimé » ; un signal sans observation de moins de 30 jours devient `non_evalue` / `mesure_absente`, daté de sa dernière détection (`:876-899`). Ce `30` est un paramètre de lecture du premier cycle, pas un seuil de risque (`:882`). |
| Écrivains des observations | Cockpit **n'écrit plus** (lot 0 bis, `NEXUS-Cockpit-v2.html:952-953`). Les appels de `qualifierEtEnregistrerRisquesPilote` sont dans le Brief, Carburants Pilotage, FDJ Analyse et Inventaire Manager (recherche dans le dépôt). **Hypothèse** : tant qu'aucune de ces pages n'est ouverte, la colonne `statut_risque` en base peut rester `actif` alors que la lecture dit `non_evalue`. |

**Mise en garde sur le déploiement.** L'en-tête de la migration `20261204150000` dit « TEST UNIQUEMENT. Production : séparément, sur GO du gérant ». L'état réel de Production n'a pas été lu (voir section 6).

---

## 3. Matrices par domaine

Légende : les huit colonnes demandées par le gérant sont les huit lignes de chaque tableau. Les sept domaines sont ceux de la décision 3 : Caisse, Piste, FDJ, Stock, Inventaire, Dates courtes, Carburants.

### 3.1 Caisse

Deux circuits existent et ne sont pas la même chose. Ce sont le **signal de risque** `caisse:quart:<quart>` (domaine du moteur) et le **plan d'écart de caisse** `R-CAISSE-ECART` (lu dans une vue d'audits). Les deux sont dans Cockpit.

| Colonne | Signal de risque caisse | Plan d'écart de caisse (audit) |
|---|---|---|
| (1) Règle du moteur Risques | Délai 3 jours (`nexus-risques-moteur.js:740`) ; fermeture à 10 audits conformes consécutifs (`:754`, `:777-780`) ; lecture `:829-865`. | **Hors moteur Risques.** Normaliseur `normaliserCaissePersonne` (`nexus-conseiller.js:922-967`), vue `v_caisse_ecart_a_traiter`. |
| (2) Délai et point de départ | 3 jours. Départ : dernière observation (`observation_le` à la lecture, `derniere_mesure_le` au serveur). Les écarts sont agrégés sur 30 jours (`nexus-risques-donnees.js:339`, `:357`). | **Fait** : la vue ne montre que les audits `anomalie` ou `critique` sans commentaire et de **moins de 14 jours** (`supabase/migrations/20260731174437_remote_schema.sql:40`, `date >= CURRENT_DATE - 14 jours`). Le point de départ est la date de l'audit, pas une observation. |
| (3) Qualification avant expiration | Statut actif, à vérifier ou en traitement selon les gestes ; état d'observation lu ; `nonActualise = false`. | `CRITIQUE` ou `À VÉRIFIER` selon le statut de l'audit (`nexus-conseiller.js:935`). |
| (4) Qualification après expiration | `non_evalue`, « Sans mesure récente » ; niveau, preuve et compteurs conservés. | **Fait** : après 14 jours, la ligne **sort de la vue**. Elle n'est plus un plan, sans avoir été justifiée. Aucune qualification « sans mesure récente » n'existe pour ce circuit. |
| (5) Risque non résolu | Reste `statut = surveille`, visible, historique conservé. | **Hypothèse** : l'audit existe toujours (la vue filtre, elle ne supprime pas), mais Cockpit ne le montre plus. Il reste visible dans Verify, qui n'a pas été relu pour ce document. Voir le point à arbitrer 6. |
| (6) Requalification après contrôle | Nouvelle observation : cause présente ou aggravation ramène `actif` et remet le compteur à zéro ; mesure conforme donne `sous_surveillance` et ajoute 1 par jour distinct ; absence de mesure conserve le statut. | Un nouvel audit crée un nouvel écart ; l'ancien n'est pas requalifié. |
| (7) Résolution | Par mesure : 10 audits conformes consécutifs, de jours distincts. Pas de décision du manager pour la caisse. | Le commentaire de l'audit (`commentaire` non vide) le fait sortir de la vue (même ligne `:40`) ; c'est la justification ; `etatCaisse` la lit comme « Résolu » (`nexus-conseiller-cycle.js:21`). |
| (8) Compteurs de Cockpit | Voir la section 4.1 (même règle pour tous les signaux). | `critique` = urgence P1 (`nexus-conseiller-classement.js:26`) ; autre état = Agir, P2 (`:27`). Aucun âge n'intervient autrement que par la fenêtre de 14 jours de la vue. |

**Distinction demandée.** Ancienneté de l'observation : date de dernière détection. Validité actuelle : `nonActualise`. Persistance : `statut = surveille`. Résolution : 10 conformes. Les quatre sont portées par des champs différents pour le signal ; pour le plan d'écart, l'ancienneté (14 jours) et la sortie de la vue se confondent, ce qui est le point de fragilité.

### 3.2 Piste

**Non établi.** Le moteur Risques n'a aucun domaine « piste » (`LABEL_DOMAINE`, `nexus-risques-moteur.js:961` ; contrainte `nexus_risk_signals_domaine_check`, migration `20260830132237` ; liste des couples acceptés en écriture, migration `20261204150000`).

Recherches faites : `piste` dans `nexus-risques-moteur.js` (une seule occurrence, `:312`, le côté piste d'un écart de caisse, c'est-à-dire un attribut du domaine Caisse) ; `nexus-releves-piste.js` et `nexus-accueil-piste.js` (aucune notion de risque, de statut ni de délai : la seule recherche « risk / fraîcheur / jours » ne trouve qu'un calcul de jour de la semaine) ; `docs/conception/` (mentions sans règle d'ancienneté).

Trois lectures possibles de « Piste », **à faire trancher par le gérant** (aucune n'est supposée vraie) :

1. le **côté piste d'un écart de caisse** (`cote_dominant`, `ecart_piste`) : couvert par la matrice Caisse ;
2. les **relevés d'index pompiste** (`NEXUS-Releves-Piste-v1.html`) : alimentent les carburants, donc la matrice Carburants ;
3. la **ponctualité des équipes Piste** : domaine `equipe` du moteur, sans aucun délai (« hors lot », `nexus-risques-moteur.js:723-724`, `:749`) ; les signaux nominatifs de ponctualité sont exclus de la lecture (`nexus-risques-donnees.js:79`, décision du gérant du 27/11/2026).

| Colonne | Contenu |
|---|---|
| (1) à (7) | **Non établi.** |
| (8) Compteurs de Cockpit | **Non établi** pour « Piste » comme domaine. Pour la lecture 1, voir Caisse. Pour la lecture 3, un signal `equipe` n'a pas de délai, donc `nonActualise` y vaut toujours `false` (`:839`, `delai == null`). **Hypothèse** : la règle de 30 jours de Cockpit s'y applique seule. |

### 3.3 FDJ

| Colonne | Contenu |
|---|---|
| (1) Règle du moteur Risques | Délai 3 jours (`nexus-risques-moteur.js:740`) ; fermeture : 10 contrôles conformes consécutifs **et** écarts régularisés (`:781-786`) ; qualification `qualifierEcartFdj` (`:365`). |
| (2) Délai et point de départ | 3 jours après la dernière observation (mêmes points de départ que la règle commune). Série de conformité calculée sur 90 jours (`nexus-risques-donnees.js:544-560`). |
| (3) Avant expiration | Actif, à vérifier ou en traitement ; niveau conservé. |
| (4) Après expiration | `non_evalue`, « Sans mesure récente ». Niveau, preuve, compteurs conservés ; trace `sans_mesure_recente` côté serveur. |
| (5) Risque non résolu | Reste `surveille`. Un écart FDJ non régularisé **empêche** la résolution (`risque_fdj_ecarts_ouverts`, migration `20261204150000`). |
| (6) Requalification | Nouveau contrôle validé : écart observé ramène `actif` ; conforme compte +1 par jour de station distinct. Un contrôle `a_regulariser` portant un manque est non conforme (`nexus-risques-donnees.js:531-533`). |
| (7) Résolution | **Deux voies, tracées différemment** : par mesure (10 conformes et aucun écart ouvert), ou par décision du manager via `risque_traiter('resoudre')`, qui exige **les mêmes preuves** (série et zéro écart ouvert) et un motif (migration `20261204150000`). Manager et gérant seulement. |
| (8) Compteurs de Cockpit | Comme tout signal (section 4.1). La FDJ n'entre dans Cockpit **que** par ses signaux : le moteur FDJ du Conseiller est rangé « Suivre » mais Cockpit ne le charge pas (R0, section (b) ; `NEXUS-Cockpit-v2.html:983`). Cockpit propose le geste « Résoudre » pour la FDJ seulement (`:1272`). |

### 3.4 Stock

Le Stock n'est **pas** un domaine du moteur Risques en écriture : la contrainte de base l'autorise (`'stock'` figure dans `nexus_risk_signals_domaine_check`), mais aucun couple domaine / type / clé « stock » n'est accepté par `risque_enregistrer_observations`, et `risque_delai_sans_mesure_jours` rend `null` pour lui (migration `20261204150000`). **Hypothèse** : aucune ligne `stock` ne peut être créée par le circuit actuel ; non vérifiable sans lire la base.

La règle qui s'applique à Cockpit pour le stock est celle du **Conseiller** (plan calculé à la lecture, non persisté).

| Colonne | Contenu |
|---|---|
| (1) Règle du moteur Risques | **Aucune** (domaine absent, délai nul). Règle réelle : `R-STOCK-REEL-RUPTURE`, comptage physique du Stock Engine (`nexus-conseiller.js:1016-1040`, `nexus-conseiller-donnees.js:215-232`). |
| (2) Délai et point de départ | 7 jours (`RUPTURE_FRAICHEUR_JOURS`, `nexus-conseiller-classement.js:17`), « J-7 oui, J-8 non », depuis la **date du comptage** le plus récent (`stock_date`) ; sans date ou sans jour de station : jamais une urgence (`:17`, `:76`). |
| (3) Avant expiration | « RUPTURE OBSERVÉE », P1, urgence (`nexus-conseiller.js:1028` ; `nexus-conseiller-classement.js:29`). |
| (4) Après expiration | « À COMPTER », P3, Organiser, sans urgence ; le texte dit « ce comptage est à refaire » et « la situation a pu changer » (`nexus-conseiller.js:1033-1036`). |
| (5) Risque non résolu | **Fait** : la carte « à recompter » reste visible dans Organiser. Elle n'est pas présentée comme résolue. **Non établi** : historique, date de première observation et récurrences, car le plan est recalculé à chaque lecture et rien ne le persiste (aucune table lue ni écrite pour lui dans `chargerCandidatsRuptureReelle`). |
| (6) Requalification | **Hypothèse** : un nouveau comptage change `stock_date` ou le stock observé ; la carte se recalcule. Aucune règle de requalification n'est écrite ailleurs. |
| (7) Résolution | **Non établi** comme état : aucun état « Résolu » pour un plan de stock (`nexus-conseiller-cycle.js` ne connaît que signaux, rappels, écarts de caisse et décisions). La carte disparaît quand la donnée source ne dit plus « zéro ». |
| (8) Compteurs de Cockpit | Comptage récent : urgences. Comptage ancien : « à organiser » (`organiser`). La rupture ne passe jamais par `nonActualise`. |

### 3.5 Inventaire

| Colonne | Contenu |
|---|---|
| (1) Règle du moteur Risques | Délai propre au produit : `max(3, 2 × délai de la fiche)`, 7 jours par défaut donc **14 jours** (`nexus-risques-moteur.js:741-748`) ; fermeture : recomptage conforme, ou écart expliqué et régularisation vérifiée ; `erreur_comptage` ne ferme jamais un problème récurrent (`:791-800`). |
| (2) Délai et point de départ | 14 jours par défaut (3 mini ; 0 → 3, 7 → 14, 21 → 42, selon le commentaire de la migration `20261204150000`), depuis la dernière observation. Alertes ouvertes lues sur 30 jours, récurrence sur 14 jours (`nexus-risques-donnees.js:986-989`). |
| (3) Avant expiration | Niveau de la gravité de l'alerte (`critique`, `attention`) ; une estimation ne baisse jamais un niveau (`nexus-risques-moteur.js:663-669`). |
| (4) Après expiration | `non_evalue`, « Sans mesure récente ». |
| (5) Risque non résolu | Reste `surveille`. Un `erreur_comptage` est une régularisation ponctuelle, pas une résolution (`:792-795`). |
| (6) Requalification | Même mécanique que la règle commune ; confirmation physique par `nature_confirmee = 'ecart_stock_reel'` uniquement (`:662-663`). |
| (7) Résolution | Par mesure, 2 mesures conformes consécutives de jours distincts (seuil par défaut, `:757`). **Fait à noter** : côté client, `evaluerConditionFermeture` décrit une autre condition (recomptage conforme ou régularisation vérifiée, `:791-800`), tandis que côté serveur c'est le compteur de mesures qui décide `resolu` (migration `20261204150000`, `v_resout`). **Hypothèse** : les deux sont censées coïncider (un recomptage conforme est une mesure conforme) ; ce n'est pas démontré ici. Pas de résolution par décision du manager. |
| (8) Compteurs de Cockpit | Comme tout signal (section 4.1). Cockpit connaît l'icône de l'inventaire (`NEXUS-Cockpit-v2.html:1324`), donc ces signaux y arrivent. |

### 3.6 Dates courtes

Dates courtes **n'est pas un domaine du moteur Risques** : absent de la contrainte, du libellé et de la liste d'écriture. La règle réelle est dans `nexus-dates-courtes-donnees.js`, calculée à la lecture, non persistée, sans statut ni historique.

| Colonne | Contenu |
|---|---|
| (1) Règle du moteur Risques | **Aucune** (domaine absent). Règle réelle : `nexus-dates-courtes-donnees.js:20`, `:27`, `:39-73`. |
| (2) Délai et point de départ | Trois seuils distincts : relevé de plus de 7 jours (`SEUIL_RELEVE_JOURS`, départ `age_jours` du relevé) ; date limite à 14 jours ; contrôle de 15 jours ou plus (départ `terminee_le` de la dernière tournée terminée, jour de la station). |
| (3) Avant expiration | Relevé de 7 jours ou moins : « à retirer ». Contrôle de moins de 15 jours : aucune alerte. |
| (4) Après expiration | Relevé de plus de 7 jours, ou d'âge inconnu : « présence à vérifier », **jamais** un retrait. Contrôle de 15 jours ou plus : alerte « contrôle à refaire ». |
| (5) Risque non résolu | **Fait** : les périmés restent dans Agir (P2, jamais urgence) tant que le relevé les montre (`nexus-conseiller-classement.js:43`). **Non établi** : historique, première observation et récurrence (aucune persistance). |
| (6) Requalification | Un nouveau relevé met à jour `age_jours` et `dernier_releve` du RPC. Pas d'autre règle écrite. |
| (7) Résolution | **Non établi** comme état : aucune colonne ni module d'état pour ces alertes. Elles disparaissent quand le relevé ne les contient plus. |
| (8) Compteurs de Cockpit | Périmés : Agir (compteur « interventions »), jamais urgences. Échéance proche et contrôle ancien : « à organiser ». |

**Fait important pour B3.** Pour les dates courtes, la règle de 7 jours est déjà contextuelle et ne présente jamais une donnée vieille comme une résolution. C'est le seul domaine où l'ancienneté change le **texte** de l'action sans la faire sortir des compteurs.

### 3.7 Carburants

| Colonne | Contenu |
|---|---|
| (1) Règle du moteur Risques | Délai 3 jours (`nexus-risques-moteur.js:740`) ; qualification `qualifierAutonomieCarburant` (`:586`) ; fermeture : autonomie suffisante **et** données fiables (`:787-790`). |
| (2) Délai et point de départ | 3 jours après la dernière observation. Historique des relevés lu sur 7 jours (`nexus-risques-donnees.js:389`). |
| (3) Avant expiration | Niveau selon l'autonomie (seuils d'alerte et de vigilance fournis par `nexus-carburant-moteur.js`, `nexus-risques-moteur.js:564-568`). Une rupture **observée** (stock réel relevé du jour ≤ 0) se distingue d'une rupture seulement prévue (`nexus-risques-donnees.js:410-418`). |
| (4) Après expiration | `non_evalue`, « Sans mesure récente ». Aucun relevé : niveau `anomalie`, confiance D, état `mesure_absente` (`nexus-risques-moteur.js:589-592`). |
| (5) Risque non résolu | Reste `surveille`. |
| (6) Requalification | Même mécanique commune ; l'autonomie est recalculée par le relevé du jour. |
| (7) Résolution | Par mesure, 2 mesures conformes consécutives de jours distincts. Le serveur décide ; la « condition de fermeture » client (`:787-790`) est une description de lecture. **Pas** de résolution par décision du manager. |
| (8) Compteurs de Cockpit | Comme tout signal (section 4.1). Le moteur « commande carburant » du Conseiller (`nexus-conseiller.js:1192-1215`) est rangé « Suivre » mais **Cockpit ne le charge pas** (`NEXUS-Cockpit-v2.html:983`). |

### 3.8 Hors des sept domaines : marge

Pour mémoire, car le délai de 45 jours est dans la décision du 04/12 : délai de 45 jours après la fin de la dernière période mesurée (`nexus-risques-moteur.js:740`, `:835-838`), résolution par 2 périodes comparables conformes (`:801-804`). Le moteur « marge » du Conseiller est rangé « Suivre » (`nexus-conseiller-classement.js:47`), mais Cockpit ne le charge pas ; seuls les **signaux** de marge y arrivent.

---

## 4. Écart Cockpit actuel / moteur Risques, domaine par domaine

### 4.1 Ce que fait Cockpit pour tout signal de risque (fait)

Cockpit lit les signaux par `NexusRisquesDonnees.chargerSignauxSite` (`NEXUS-Cockpit-v2.html:845-847`). Cette fonction **appelle déjà** `qualifierSignalPourLecture` pour chaque ligne et rattache le résultat à `s.lecture` (`nexus-risques-donnees.js:78-80`). **Cockpit ne lit jamais `s.lecture`** : aucune occurrence de `lecture`, `nonActualise`, `labelStatut` ou `non_evalue` dans `NEXUS-Cockpit-v2.html` (recherche faite). Le Brief, lui, recopie `statut`, `labelStatut` et `nonActualise` (`NEXUS-Brief-v1.html:1189-1190`). La précision à apporter au constat de R0 : Cockpit n'appelle pas la fonction lui-même, mais la reçoit et ne l'utilise pas.

La règle de Cockpit (`nexus-conseiller-classement.js:104-110`) :

- **urgence P1** : niveau `anomalie` ou `risque_avere`, confiance A ou B, **et** dernière détection de moins de 30 jours (`FRAICHEUR_JOURS = 30`, `:21` ; `signalFrais`, `:72`) ;
- **Agir P2** : confiance A ou B et niveau moins grave, **sans aucune condition d'âge** ;
- **Suivre P4** : confiance C ou D, ou signal grave A ou B de 30 jours ou plus, ou sans date.

Cockpit ne montre que les signaux `statut = 'surveille'` dans ses groupes (`NEXUS-Cockpit-v2.html:959`) ; les `resolu` servent à « Traité aujourd'hui » seulement (`:960`).

Compteurs (fait) : une urgence est comptée une fois dans le bloc des urgences ; Agir ne compte que ce qui n'est pas une urgence (`:1177`) ; le total de la synthèse est urgences + interventions (Agir) + actions à organiser (Organiser) (`:1576`, `:1590`). Les signaux rangés en Suivre sont affichés dans « Signaux en observation (N), hors compte » (`:1250-1258`) : **ils ne comptent pour aucun compteur**. Le compteur de Suivre ne compte que les décisions à réexaminer (`:1180`).

### 4.2 Écarts par domaine

| Domaine | Ce que fait Cockpit (code) | Écart avec le moteur Risques | Classement |
|---|---|---|---|
| Caisse (signal) | Règle 4.1. Une dernière détection vieille de 10 jours, grave, confiance A ou B : urgence (`classement.js:106`). | Le moteur la dit « Sans mesure récente » au-delà de 3 jours (`risques-moteur.js:740`, `:851`). **Hypothèse** (exemple fictif) : même signal, urgence dans Cockpit, « Sans mesure récente » dans le Brief. | Divergence confirmée par le code (le jeu de données n'a pas été mesuré) |
| Caisse (plan d'écart) | Fenêtre de 14 jours imposée par la vue, sans lien avec le délai de 3 jours (`remote_schema.sql:40`). | Le moteur Risques ne régit pas ce circuit. Un écart non justifié sort de Cockpit à 14 jours sans avoir été résolu. | À arbitrer (point 6) |
| Piste | Aucune règle de Cockpit propre. | Non établi côté moteur. | Non établi |
| FDJ | Règle 4.1 ; geste « Résoudre » seulement pour la FDJ (`Cockpit-v2.html:1272`), borné par le serveur. | Même divergence de délai que la caisse (3 jours contre 30). Gestes et droits conformes au moteur. | Divergence de délai ; gestes conformes |
| Stock | Règle propre du Conseiller, 7 jours (`classement.js:17`, `:76-80`). | Le moteur Risques n'a pas de règle stock. Cockpit applique déjà une ancienneté contextuelle qui ne fait pas disparaître la carte (R0 B5, conforme). | Conforme (hors périmètre moteur) |
| Inventaire | Règle 4.1. | Délai du moteur 14 jours par défaut, Cockpit 30 jours. | Divergence de délai |
| Dates courtes | Règle propre du module de données (7, 14, 15 jours). | Le moteur Risques n'a pas de règle dates courtes. Ancienneté contextuelle déjà dans le texte (R0 B4, conforme). | Conforme (hors périmètre moteur) |
| Carburants | Règle 4.1. | Délai du moteur 3 jours, Cockpit 30 jours. | Divergence de délai |
| Marge (mémoire) | Règle 4.1. | Délai du moteur 45 jours après la fin de période ; Cockpit 30 jours après la détection. **Hypothèse** : un signal de marge peut être « Sans mesure récente » après 45 jours alors que Cockpit l'a déjà sorti des urgences à 30 jours : sens inverse des autres domaines. | Divergence dans les deux sens |

### 4.3 Deux effets de la règle actuelle, au regard du principe

1. **Un signal frais mais sans mesure récente** est une urgence (`signalFrais` regarde `derniere_detection_le`, pas la validité de la mesure). Cockpit peut donc présenter comme urgence « à traiter maintenant » ce que le moteur dit ne plus mesurer. C'est l'anomalie B3 de R0.
2. **Un signal grave de 30 jours ou plus quitte les urgences et les compteurs** : il passe en « Signaux en observation, hors compte ». Il reste visible et traçable (ce n'est pas une résolution), mais il **disparaît du total des priorités**. Au regard du principe, un problème avéré, non résolu, ne devrait pas sortir du compte par le seul passage du temps. **Hypothèse** : c'est un écart à arbitrer, car la règle de 30 jours date du lot 1b-bis, antérieure à la décision du 04/12 (`docs/conception/cockpit/fiche-lot-2.md:32`).

Un troisième fait est un angle mort : le statut `expire` est autorisé par la contrainte de la table (`nexus_risk_signals_statut_check`, migration `20260812123535`), mais **aucun écrivain n'a été trouvé** dans le dépôt (recherche de `'expire'` dans les migrations et dans les fichiers du moteur). Un signal `expire` ne serait ni `surveille` ni `resolu` : **Cockpit ne l'afficherait dans aucun groupe**. Existence de telles lignes : non établie (Production non lue).

---

## 5. Points à arbitrer par le gérant

Chacun est posé comme une question, avec les options que le code rend possibles. Aucune n'est recommandée comme décision : le gérant a demandé la matrice avant toute réalisation.

1. **Que devient un signal « Sans mesure récente » dans les compteurs de Cockpit ?** Options : (a) il garde son palier mais porte une mention explicite « sans mesure récente depuis N jours » ; (b) il sort des urgences et entre dans un groupe visible et compté, par exemple « à remesurer » ; (c) il reste une urgence tant qu'il est grave, avec la mention. Contrainte du principe : il ne sort jamais **du compte et de la vue** par le seul passage du temps.
2. **Le seuil de 30 jours de Cockpit** (`classement.js:21`) : est-il remplacé par le délai du domaine (3, 3, 3, 14 par défaut, 45), ou conservé comme second critère ? Un seul référentiel d'ancienneté est le principe validé ; le sort de la constante est à dire.
3. **Signaux A ou B non graves (palier Agir) : aucune limite d'âge aujourd'hui** (`classement.js:107`). Faut-il leur appliquer le délai du domaine, et avec quelle qualification ?
4. **Signaux graves de 30 jours ou plus, rangés « hors compte »** : doivent-ils rester hors compte, ou entrer dans le compte de leur nouveau statut ? Même question que le point 1, pour le cas particulier de l'ancien.
5. **Piste** : laquelle des trois lectures du paragraphe 3.2 ? Sans cette réponse, la ligne de la matrice reste vide.
6. **Plan d'écart de caisse et fenêtre de 14 jours** : un écart non justifié de plus de 14 jours doit-il rester visible dans Cockpit, et sous quelle qualification ? Le doublon entre ce plan et le signal de risque caisse du même quart est aussi à trancher.
7. **Stock et Dates courtes** : restent-ils des plans calculés à la lecture (sans première observation ni récurrence conservées), ou le gérant veut-il qu'ils deviennent des domaines du moteur Risques ? Ce serait une migration et un lot moteur distinct : **non proposé ici**.
8. **Qui calcule le délai ?** Le délai existe en deux exemplaires, client (`DELAIS_SANS_MESURE_JOURS`) et serveur (`risque_delai_sans_mesure_jours`), gardés par un test d'identité. Les points de départ diffèrent légèrement (lecture : `observation_le` puis instant en jours entiers ; serveur : jour de la station de `derniere_mesure_le`). Le gérant veut-il que Cockpit lise **uniquement** `s.lecture` (aucun calcul dans la page), ce qui est la lecture stricte du principe ?
9. **Résolution** : la résolution par décision du manager n'existe que pour la FDJ (décision du 04/12). Rien n'est proposé pour l'étendre. À confirmer qu'aucun des autres domaines ne doit y prétendre pour B3.
10. **Signal `expire`** : s'il existe en base, doit-il apparaître dans Cockpit (comme « fermé sans preuve », donc visible) ? À instruire d'abord par un contrôle en lecture seule, sur GO.
11. **« Piliers »** : la décision 3 demande les conséquences sur les « piliers » de Cockpit. Le mot n'existe nulle part dans le dépôt ; qu'entend-on par là (les groupes Agir / Organiser / Développer / Suivre, les domaines, autre chose) ?

---

## 6. Ce qui n'a pas pu être vérifié

- **Production** : aucune lecture. L'état réel des fonctions `risque_delai_sans_mesure_jours`, `risque_enregistrer_observations`, `risque_traiter` en Production n'est pas établi ; la migration `20261204150000` porte l'en-tête « TEST UNIQUEMENT ». Les délais ci-dessus sont ceux **du dépôt**.
- **Données** : aucune mesure sur des signaux réels. Les exemples de dates sont fictifs ; « un signal à 10 jours est urgence dans Cockpit et sans mesure récente dans le Brief » est une conséquence du code, non constatée.
- **Définition de la vue `v_caisse_ecart_a_traiter` en Production** : lue dans `supabase/migrations/20260731174437_remote_schema.sql` seulement ; le fuseau de `CURRENT_DATE` côté serveur n'est pas établi.
- **Existence de lignes `expire`**, et de toute ligne de domaine `stock` dans `nexus_risk_signals` : non vérifiée.
- **Affichage réel** : aucun navigateur, aucune capture. Ce que le Brief ou Cockpit montrent à l'écran est déduit du code, jamais vu.
- **`NEXUS-Brief-v2.html`** : n'existe pas dans le dépôt ; seul `NEXUS-Brief-v1.html` a été lu (la page de Cockpit est `NEXUS-Cockpit-v2.html`).
- **Verify** : la page de justification des écarts de caisse n'a pas été relue ; la visibilité d'un écart de plus de 14 jours y est une hypothèse.
- **Texte de la décision du gérant du 04/12** : non écrit dans `docs/` ; seuls les commentaires du code la citent. La source primaire (le fil de l'issue) n'a pas été relue pour ce document.
- **Mot « piliers »** : sens non établi.
- **Alignement exact des deux exemplaires du délai** (client et serveur) en Production : seul le test d'identité du dépôt le garantit.
