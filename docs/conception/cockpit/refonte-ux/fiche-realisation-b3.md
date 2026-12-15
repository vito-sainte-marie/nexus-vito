# Lot B3 : fiche de réalisation (persistance et ancienneté des risques dans Cockpit)

**Document seul.** Aucun code, aucune migration, aucune lecture Production, aucun outil Supabase. Revue de Guardian avant tout code. Lot B3 **séparé** de R3 (UX) et du lot moteur des dépendances (fiche #613) : demande, branche et PR distinctes.

Spécification : arbitrage définitif du gérant sur la matrice B3 ([409#issuecomment-7735267249](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735267249)), demande rail `request-37`. Matrice de départ : PR #612 (`docs/conception/cockpit/refonte-ux/matrice-b3-anciennete-risques.md`). Constats relevés sur `production` au commit `dbd88a3b96715552ad51d8546cfb004b67461497`. Les exemples sont fictifs.

Convention : **fait** (fichier:ligne) séparé de **hypothèse** et de **non établi**.

---

## 0. PRÉREQUIS : LEVÉ pour la migration du lot D, un point reste ouvert

1. **Levé.** L'en-tête du fichier du dépôt `20261204150000_risques_lot_d_etats_et_delais.sql` dit « TEST UNIQUEMENT », mais une **lecture seule de Production**, faite par Guardian sur GO du gérant ([409#issuecomment-7735318340](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735318340), définitions de fonctions et registre des migrations, aucune ligne de données), établit que la migration est **appliquée en Production** sous la version `20261204163018` (même migration, autre horodatage). `risque_delai_sans_mesure_jours` et `risque_seuil_mesures_consecutives` y sont identiques au dépôt ; `risque_enregistrer_observations` (avec la mise en « Sans mesure récente »), `risque_traiter`, `risque_jour_station` et `risque_fdj_ecarts_ouverts` y sont présentes. **Les délais de la matrice #612 et de cette fiche (caisse 3, FDJ 3, carburant 3, marge 45, inventaire max(3, 2 × délai produit, 7 par défaut)) sont donc ceux qui tournent en Production.** Je n'ai fait moi-même aucune lecture Production.
2. **Reste ouvert (non couvert par cette lecture).** Les données : volume des écarts de caisse de plus de 14 jours, nombre de signaux graves non résolus, existence de signaux `expire`. Toute lecture de ce type exige un GO explicite du gérant, filtrée par site.
3. **Aucun passage en Production sans GO distinct.** Réalisation sur Test, selon les autorisations accordées.

---

## 1. Les règles arbitrées et leur traduction en changements de code

Source canonique unique : **`s.lecture`**, déjà calculé pour chaque ligne par `chargerSignauxSite` (`nexus-risques-donnees.js:78-80`, appel de `qualifierSignalPourLecture`). Champs lus : `lecture.nonActualise`, `lecture.statut`, `lecture.delaiSansMesureJours`, `lecture.joursDepuisObservation`, `lecture.derniereObservationLe`, `lecture.etatObservation`. Cockpit ne lit aujourd'hui **aucun** de ces champs (aucune occurrence de `lecture`, `nonActualise` ou `non_evalue` dans `NEXUS-Cockpit-v2.html`).

Définition de « grave » : **inchangée**. Niveau `anomalie` ou `risque_avere`, confiance A ou B (`signalGraveAB`, `nexus-conseiller-classement.js:74`). **Aucun nouveau seuil de gravité**, ni pour les signaux ni pour la caisse.

### R1. Un risque grave non résolu reste en Urgences, quel que soit son âge

- **Fait actuel** : `classerSignal` n'envoie en P1 que les signaux graves « frais », c'est-à-dire de moins de 30 jours (`nexus-conseiller-classement.js:105-110`, `signalFrais` `:72`, `FRAICHEUR_JOURS = 30` `:21`). Au-delà, P4 Suivre « hors compte » (`NEXUS-Cockpit-v2.html:1250-1258`).
- **Règle** : grave A ou B et non résolu → P1, toujours. Si `lecture.nonActualise` est vrai, la carte porte la mention « **Mesure ancienne, à recontrôler** ». La gravité n'est jamais abaissée.
- **Changements prévus** :
  1. `nexus-conseiller-classement.js:105-110` : remplacer `signalGraveAB(s) && signalFrais(s, aujourdhui)` par `signalGraveAB(s)`. Ajouter à l'objet rendu un champ `ancien` (booléen, lu de `s.lecture.nonActualise`, jamais recalculé).
  2. `nexus-conseiller-classement.js:72` : `signalFrais` n'est plus utilisé pour les signaux. Remplacé par un lecteur `signalAncien = s => !!(s && s.lecture && s.lecture.nonActualise)`. **Aucun calcul de jours** dans ce module pour les signaux.
  3. `nexus-conseiller-classement.js:21` et `:152` : `FRAICHEUR_JOURS` n'a plus d'usage signal. Voir R2.
  4. `NEXUS-Cockpit-v2.html:1337-1360` (`carteUrgence`) et `:1274-1303` (`ligneSignal`) : afficher la mention quand `ancien`, avec « dernière observation il y a N jours (délai applicable : D jours) » lus dans `s.lecture.joursDepuisObservation` et `s.lecture.delaiSansMesureJours`. Première observation déjà affichée (« suivi depuis le… » et « dernière détection le… », `:1295`).

### R2. Le délai autonome de 30 jours est abandonné pour les domaines du moteur

- **Fait actuel** : trois constantes d'ancienneté coexistent pour les signaux : 30 jours (`classement.js:21`), délais par domaine (`risques-moteur.js:740-748`), et 30 jours de `FENETRE_REQUALIFICATION_JOURS` (`risques-moteur.js:882`, paramètre du premier cycle, **non touché**).
- **Règle** : Cockpit n'a plus de délai propre pour un signal. Il consomme `s.lecture`.
- **Changements prévus** : suppression de `FRAICHEUR_JOURS` dans `classement.js:21` et de son export `:152` (avec `signalFrais`). Les épreuves qui le mutent sont à réécrire (section 5.4).
- **Domaines sans délai** (équipe, stock, tout domaine absent de `DELAIS_SANS_MESURE_JOURS`) : `delaiSansMesureJours` rend `null` et `nonActualise` vaut toujours `false` (`risques-moteur.js:839`). Après R1, un signal grave de ces domaines **ne vieillit donc jamais** dans Cockpit : il reste en Urgences sans mention. C'est la conséquence directe de « aucune règle, aucun domaine créé ». **Point à arbitrer 8.3.**

### R3. Un risque non grave devenu ancien rejoint Suivre, statut « À recontrôler »

- **Fait actuel** : un signal A ou B non grave est en P2 Agir **sans limite d'âge** (`classement.js:107`) ; un signal C ou D est en P4 Suivre (`:108`).
- **Règle** : non grave et `nonActualise` → P4 Suivre, avec le statut affiché « **À recontrôler** ». Non grave et à jour : inchangé (P2 pour A et B, P4 pour C et D).
- **Changements prévus** : `classement.js:105-110` (une branche de plus, avant `REGLES_SIGNAL.agir`) ; `REGLES_SIGNAL` (`:56-60`) : le commentaire de `suivre` décrit la nouvelle règle ; `NEXUS-Cockpit-v2.html:1250-1258` (`signauxObservationHtml`) : chaque ligne ancienne porte « À recontrôler » ; le titre « hors compte » est à revoir selon l'arbitrage 8.1.
- **Libellé** : « À recontrôler » est un libellé d'affichage de Cockpit. Il **ne crée aucun statut dans le moteur** : `statut_risque` reste `non_evalue` côté moteur, libellé « Sans mesure récente » (`risques-moteur.js:726-729`). **Point à arbitrer 8.2** : un seul libellé pour le lecteur ou deux ?

### R4. L'ancienneté ne prouve jamais une résolution

- **Fait** : déjà garanti par le moteur (`nexus-risques-moteur.js:849-851` : passé le délai, `non_evalue`, jamais `resolu`) et par le serveur (la boucle « Sans mesure récente » conserve niveau, mesure et compteurs, migration `20261204150000`).
- **Changements prévus** : **aucun dans le moteur ni dans la base**. Dans Cockpit : ne jamais ranger un signal ancien dans « Traité aujourd'hui » (`nexus-conseiller-cycle.js:33`, qui ne retient que `etatSignal(s).code === 'resolu'`) : à garder par épreuve.
- **Conservation** : première observation (`premiere_detection_le`, jamais réécrite par `risque_enregistrer_observations`), dernière observation, historique des transitions et des contrôles (`historique_transitions`), décisions de résolution (`resolu_le`, `resolu_note`, `resolution_mode`) : **déjà conservés par le serveur, aucun changement**. Épreuve de non-régression en 5.

### R5. Caisse après 14 jours

- **Fait actuel** : le plan d'écart de caisse (`R-CAISSE-ECART`) vient de la vue `v_caisse_ecart_a_traiter`, qui ne montre que les audits `anomalie` ou `critique`, **sans commentaire**, de **moins de 14 jours** (`supabase/migrations/20260731174437_remote_schema.sql:40`, `date >= CURRENT_DATE - 14 jours`). Chargée par `chargerCandidatsCaisse` (`nexus-conseiller-donnees.js:157-161`). Au-delà de 14 jours, l'écart non justifié **sort de la vue** et donc de Cockpit.
- **Règle** : l'écart ne disparaît plus. Grave (état `CRITIQUE`, `nexus-conseiller.js:935`, reconnu par `NexusEtatsConseiller.urgent`) et non résolu → Urgences. Non grave et ancien → Suivre « À recontrôler ». Résolu (commentaire non vide, `etatCaisse`, `nexus-conseiller-cycle.js:21`) : règles de clôture existantes, **inchangées**. Ancienneté initiale affichée. Aucun nouveau seuil de gravité : `critique` / `anomalie` restent ceux de l'audit.
- **Seuil d'ancienneté du plan** : la règle dit « après 14 jours ». Je le lis comme **la durée de la fenêtre actuelle de la vue réutilisée comme seuil d'ancienneté**, pas comme un seuil de gravité. **Point à arbitrer 8.4** : 14 jours, ou le délai caisse du moteur (3 jours) ?
- **Changements prévus** (hors base, voir la section 3 pour la vue) :
  1. `nexus-conseiller.js:966` : ajouter au candidat le champ `audit_date` (jour de l'audit, `c.date`), à côté de `auditId`. **Ajout de champ seul**, aucune valeur existante modifiée. (Le candidat ne porte aujourd'hui que le texte du jour dans `decision`, `pourquoi`, `preuve`, R0 B/(b).) Ce champ est **aussi** touché par le lot moteur des dépendances (#613) : voir 6.3.
  2. `nexus-conseiller-classement.js:26-27` (lignes caisse du `TABLEAU`) : une condition `quand: 'ancien-caisse'` lue sur `audit_date` et sur le jour de la station (`condition()`, `:77-85`) : un plan non critique et ancien → P4 Suivre, groupe `suivre`. Un plan critique reste P1 (ligne `:26` inchangée).
  3. `NEXUS-Cockpit-v2.html` (carte du plan, `carteAction`, `corpsPlan`) : afficher « écart du JJ/MM, N jours » à partir de `audit_date`.
- **Nouveau cas du TABLEAU** : le `TABLEAU` n'a pas de groupe `suivre` pour la caisse aujourd'hui ; l'épreuve d'exhaustivité (`connu()`, `:150`) doit rester verte.

### R6. Stock et Dates courtes : hors moteur Risques pour ce lot

- **Fait** : règles propres, plans calculés à la lecture, non persistés. Stock : 7 jours (`classement.js:17`, `:76`, `:29-30`), comptage ancien = « À COMPTER » en Organiser, la carte reste visible. Dates courtes : 7, 14, 15 jours (`nexus-dates-courtes-donnees.js:27`, `:39-73`), l'ancienneté change le texte, pas la présence.
- **Règle** : sources et règles actuelles **inchangées**. Aucune disparition silencieuse.
- **Changements prévus** : **aucun code de règle**. Une épreuve de conservation (5.9) garantit qu'aucun de leurs plans non résolus ne disparaît ; les lectures en échec restent nommées (`SOURCES_NON_LUES`, `NEXUS-Cockpit-v2.html:783-786`), jamais rendues comme « rien à signaler ».
- **Hypothèse à ne pas oublier** : pour Dates courtes, la persistance (première observation, récurrences) **n'existe pas** et n'est pas créée ici ; chantier séparé (matrice #612, 3.6).

### R7. Piste, en trois familles

Voir la section 4 (écarts avec l'architecture). **Aucune règle, aucun domaine créé.**

### R8. « Piliers »

Les quatre axes **Agir, Organiser, Développer, Suivre** (`GROUPES`, `nexus-conseiller-classement.js:16`). Les « compteurs » concernés : `r.comptes` (`NEXUS-Cockpit-v2.html:1176-1181`), le nombre d'urgences, la phrase de synthèse (`phraseTotal`, `:1577`).

### R9. Le statut `expire`

- **Fait** : autorisé par la contrainte `nexus_risk_signals_statut_check` (`supabase/migrations/20260812123535_nexus_risk_signals.sql:80`). **Aucun écrivain** dans le dépôt (recherche de `'expire'` dans les migrations et les moteurs de risques : seuls des `advisor_messages` écrivent `expire`, table distincte). Existence de lignes `expire` : **non établie** (données de Production non lues).
- **Fait de lecture** : un signal `expire` n'est jamais lu par Cockpit. La requête serveur ne retient que `surveille` (`nexus-risques-donnees.js:59` et `:62`, `.or('statut.eq.surveille,resolu_le.gte.…')`) et la page filtre `statut === 'surveille'` (`NEXUS-Cockpit-v2.html:959`). Un tel risque non résolu **disparaîtrait**.
- **Règle** : n'ajouter aucun écrivain ; s'il apparaît, il ne doit pas faire disparaître un risque non résolu.
- **Changements prévus (lecture seule)** : `nexus-risques-donnees.js:59-62` : lire les signaux `statut <> 'resolu'` (plus `resolu_le` récent) au lieu de `statut = 'surveille'` ; `NEXUS-Cockpit-v2.html:959` : `statut !== 'resolu'`. Un signal `expire` est alors traité comme tout non-résolu, grave ou non, et la mention de son statut est affichée (« Statut expiré sans résolution »). **Aucune écriture, aucun changement de contrainte.** Cette lecture est partagée avec le Brief, Pulse et le Rapport (même fonction) : effet à mesurer (6.2).

---

## 2. Effet sur le classement, les compteurs et la synthèse

### 2.1 Ce qui est touché, et ce qui ne l'est pas

| Élément | Touché ? | Fait / précision |
|---|---|---|
| Palier d'un signal (P1 / P2 / P4) | **Oui** | `classerSignal`, `classement.js:105-110` : seule affectation du palier change |
| Rang du tableau, ordre dans un palier | **Non** | `comparerSignaux` (`:123-127`), `comparerPlans` (`:119-122`), `ordonnerSignaux`, `ordonnerPlans` : **non modifiés**. Ordre : palier, rang, dernière détection décroissante (signaux), impact, identifiant |
| Impact en euros, libellés des moteurs | **Non** | aucune modification de `nexus-conseiller.js` hors l'ajout du champ `audit_date` |
| Compteur d'urgences | **Oui, à la hausse** | un signal grave ancien reste P1 (`repartition()`, `NEXUS-Cockpit-v2.html:1155-1162`) |
| Compteur Agir (interventions) | **Oui, à la baisse** | un signal A ou B non grave ancien sort d'Agir pour Suivre (`:1177`) |
| Compteur Organiser, Développer | **Non** | `:1178-1179` |
| Compteur Suivre | **Dépend de 8.1** | aujourd'hui seulement les décisions à réexaminer (`:1180`) ; les signaux de Suivre sont « hors compte » (`:1250-1258`) |
| Total de la synthèse | **Oui** | urgences + Agir + Organiser (`phraseTotal`, `:1577`, `:1590`) |
| « Donnée la plus ancienne » de la synthèse | **Non** | `datesSources()` (`:1552-1555`) prend la plus récente `derniere_detection_le` parmi les signaux lus, sans lien avec le palier |

### 2.2 Effet sur les comptes, avant et après, sur les jeux de test

Les nombres du banc (#611, `outils/recette/cockpit-banc/donnees.js`) sont ceux que la **vraie page** calcule ; ci-dessous, ce que la règle donne. Calculés ici par lecture du jeu et par appel de `qualifierSignalPourLecture` sur les mêmes lignes dans un script jetable (non versionné) : ce **n'est pas** une mesure de la page, aucun banc n'a été lancé pour ce document.

| Jeu du banc | Contenu pertinent | Urgences avant | Urgences après | Agir (hors urgences) | Suivre |
|---|---|---|---|---|---|
| `cinq` | 3 signaux graves, détectés il y a 1 heure | 5 | **5** | inchangé | inchangé |
| `quinze`, `quarante` | signaux graves frais | inchangé | **inchangé** | inchangé | inchangé |
| `zero`, `un` | pas de signal | inchangé | **inchangé** | inchangé | inchangé |
| `donnees-anciennes` | 3 signaux graves A (FDJ, marge, carburant), détectés il y a 40 jours | **2** (caisse, stock) | **5** | inchangé | les 3 signaux ne sont plus dans Suivre |

Détail du jeu `donnees-anciennes` après la règle (calcul de `lecture` sur les mêmes lignes) : FDJ à 40 jours : `nonActualise = true` (délai 3 jours) → **Urgence avec « Mesure ancienne, à recontrôler »** ; carburant à 40 jours : idem ; marge à 40 jours : `nonActualise = false` (délai 45 jours, `preuve.periode_fin` absente donc départ à la dernière détection) → **Urgence sans mention**. Effet : **2 → 5 urgences**, dont 2 portant la mention. Le champ `attendu: 2` du jeu (`donnees.js`, définition de `donnees-anciennes`) et son test sont donc à mettre à jour, **explicitement**, dans la PR du banc.

**Bord de jour (fait mesuré par appel du moteur)** : `qualifierSignalPourLecture` compte des jours **entiers** (`Math.floor`, `nexus-risques-moteur.js:834`). Une observation vieille de 3 jours et 23 heures n'est **pas** ancienne pour la caisse (délai 3) ; à 4 jours entiers, elle l'est. Marge : `periode_fin` il y a 46 jours donne `nonActualise = true`. Inventaire : 13 jours non, 15 jours oui (délai 14 par défaut).

### 2.3 Preuve que l'ordre du moteur n'est pas modifié au-delà de la règle

La règle ne change que **l'appartenance** d'un signal à un palier. Preuves exigées (détail en 5) :

1. **Identité sur données fraîches** : sur un jeu où aucun signal n'est `nonActualise` et aucun statut `expire`, la liste ordonnée (`ordonnerSignaux`, `ordonnerPlans`), les paliers, les groupes et tous les compteurs sont **identiques, octet pour octet**, avant et après (sortie sérialisée de l'ancienne version rejouée par l'épreuve contre la nouvelle).
2. **Sous-suite conservée** : sur un jeu mixte, la sous-liste des éléments **déjà classés avant** le lot est dans le **même ordre relatif** après ; seuls des éléments s'insèrent (signaux graves anciens, en fin de P1 signaux, car triés par dernière détection décroissante).
3. **Mutations** : modifier un comparateur, un rang du tableau ou un montant doit faire rougir l'épreuve (même technique que `test_cockpit_2a_classement_20261214.js`).
4. **Aucun calcul de jours sur un signal** dans `nexus-conseiller-classement.js` et `NEXUS-Cockpit-v2.html` : épreuve statique (pas de `ageJours(` appliqué à `derniere_detection_le` d'un signal, pas de `86400000` sur un signal).

### 2.4 Écart connu entre `lecture` et le jour de la station (fait)

`chargerSignauxSite` appelle `qualifierSignalPourLecture(row, new Date())` : l'**instant** du navigateur (`nexus-risques-donnees.js:79`), alors que le classement utilise le **jour de la station** (`jourDuClassement`, `NEXUS-Cockpit-v2.html:1125`). Aucune lecture n'est nommée « faux » ici : les deux sont des jours entiers, ils ne divergent qu'aux bords (navigateur hors fuseau). La règle « Cockpit lit uniquement `s.lecture` » les rend **solidaires** : Cockpit héritera donc de cette précision. **Point à arbitrer 8.5.**

---

## 3. La fenêtre de 14 jours de `v_caisse_ecart_a_traiter` : migration, oui ou non ?

**Réponse : oui, lever la fenêtre demande une migration.** Aucune n'est écrite ici.

**Justification (faits).**

- La fenêtre est **dans la définition SQL de la vue** : `ac.date >= (CURRENT_DATE - '14 days'::interval)` (`supabase/migrations/20260731174437_remote_schema.sql:40`, vue créée `:11`, première occurrence dans `20260731172849_remote_schema.sql:33`). Le client ne fait que `select('*').eq('site', siteId)` (`nexus-conseiller-donnees.js:158`) : **il ne peut pas élargir une fenêtre appliquée dans la vue**.
- Les migrations ultérieures ne la modifient pas : `20260904105148_urgence_revoquer_acces_anonyme_vues_security_definer.sql` (droits `anon` et `public`) et `20261125180000_rls_lot3_vues_security_invoker.sql` (`security_invoker = true`, `:31`) ne touchent ni la définition ni la fenêtre.
- Une vue sœur porte la même fenêtre : `v_caisse_ecart_non_justifie` (`20260731174437_remote_schema.sql:41-53`, même `14 days`). **Non établi** : qui la lit (aucune lecture trouvée par recherche textuelle dans le dépôt).

**Ce qu'une migration devrait traiter (à instruire, pas à écrire).**

1. `create or replace view` (ou une vue supplémentaire) sans la borne de 14 jours, en conservant `security_invoker`, la jointure `employees` et les droits actuels (les révocations `anon`/`public` portent sur l'objet).
2. **Trois pages lisent la même vue** par la même fonction : Cockpit, le Brief (`NEXUS-Brief-v1.html:762`, `nexus-brief-donnees.js:117`) et l'Accueil (`NEXUS-App-v1.html:2435`). Lever la fenêtre **change aussi leurs données**. Le Brief a déjà son propre filtre « quart non déjà qualifié » (`NEXUS-Brief-v1.html:1035-1040`). Effet à mesurer avant : voir 6.2.
3. Volume : la fenêtre servait aussi de borne de taille. Sans elle, tout audit `anomalie` ou `critique` jamais commenté, **depuis l'origine**, remonte. Un `critique` ancien est alors une urgence (règle R5) : **risque de saturation des Urgences le jour du déploiement**. Le nombre n'est pas connu (données de Production non lues). **Point à arbitrer 8.6.**

**Alternatives sans migration, et pourquoi elles ne sont pas retenues ici.**

- Lire `audits_caisse` directement depuis le client : contourne la vue, sa jointure d'attribution à l'employé et son contrôle d'accès ; ce serait **une deuxième définition de « écart à traiter »** (le principe « une seule source » est contredit) et une règle de lecture nouvelle. Non proposé.
- Lire les écarts du moteur consolidé `NexusEcartsDonnees.chargerEcartsConsolides` : source officielle des séries de conformité (`nexus-risques-donnees.js:544-560`) mais autre grain (lignes d'écart, pas audits à traiter). Non proposé sans arbitrage.

**Preuve exigée si une migration est un jour décidée** : rejouée sur Test avec une vue fictive de test, comparaison avant/après sur le même jeu (mêmes lignes de moins de 14 jours, mêmes valeurs ; lignes de plus de 14 jours seules ajoutées), épreuve d'empreinte des migrations rougie et traitée (comme tout lot de migrations). **Aucune migration sans revue de Guardian.**

---

## 4. Piste en trois familles : écarts avec l'architecture actuelle

La classification fixe le **périmètre voulu**, pas une autorisation de créer des règles ni des domaines dans le moteur.

| Famille | Ce que dit l'architecture (fait) | Écart | Statut |
|---|---|---|---|
| **A. Caisse, origine Piste** (écarts financiers côté piste dans Verify) | Attribut du domaine Caisse : `ecart_piste` agrégé par `qualifierEcartCaisse` (`nexus-risques-moteur.js:312-315`, `:325`), `cote_dominant` et `montant_dominant` de la vue (`remote_schema.sql:20-24`), `côté piste` dans le texte du plan (`nexus-conseiller.js:927`). | Aucun domaine « piste » nécessaire : couvert par Caisse. **Mais un même événement peut apparaître deux fois dans Cockpit** : le plan d'audit (une carte par audit) et le signal `caisse:quart:<quart>` (une ligne par quart sur 30 jours). **Fait** : le Brief écarte du plan les quarts déjà qualifiés (`NEXUS-Brief-v1.html:1035-1040`), **Cockpit non** (aucun filtre équivalent, recherche de `quartsQualifi` / `dejaQualifi` dans `NEXUS-Cockpit-v2.html` : aucune occurrence). | **Écart établi** (double comptage possible) |
| **B. Piste, relevés et index** (relevés, incohérences d'index, litrages, continuité entre quarts) | Contrôles **à la saisie** dans `nexus-releves-piste.js` : `classerEcartNuit` (seuils 1 et 10, `:56-66`), `comparerQ1Q2` (continuité fin Q1 / début Q2, `:155-166`), `revueAnomalies` (`:168`). Écriture dans `carburant_index_releves` et `carburant_index_valeurs` (`NEXUS-Releves-Piste-v1.html`), colonne `ecart_nuit` (`supabase/migrations/20261017130000_releves_piste_debut_q1_et_ecart_nuit.sql:28`). | **Aucun lien avec le moteur Risques** (aucun domaine, `LABEL_DOMAINE` `risques-moteur.js:961`) **ni avec Cockpit** (aucune lecture de `carburant_index_*` dans `NEXUS-Cockpit-v2.html`, `nexus-conseiller-donnees.js` ou `nexus-risques-donnees.js`). Le carburant n'utilise les relevés que pour l'autonomie (`nexus-risques-donnees.js:389-418`). | **Écart établi** : famille sans présence dans Cockpit |
| **C. Équipe, organisation et ponctualité** | Domaine `equipe` présent en libellé (`risques-moteur.js:961`), sans délai (`:749`), qualification `qualifierPonctualiteCollaborateur` (`:932`) ; **jamais émise** : le serveur n'accepte pas `equipe` en écriture (liste des couples, migration `20261204150000`) et `nexus-risques-donnees.js:759` le dit ; les signaux nominatifs sont exclus de la lecture (`:77`, décision du gérant du 27/11/2026). Règle de taux : `nexus-ponctualite.js` (fenêtre de 30 jours). | Absente de Cockpit comme risque. Absences et prises de poste : **non établi** (recherche dans `nexus-risques-*.js` et `nexus-conseiller*.js` : aucune règle). | **Écart établi** et **non établi** pour absences et prises de poste |

**Pas de double comptage (exigence).** Définition proposée, à confirmer en 8.7 : un **événement** est identifié par son origine (audit, quart, relevé), et **un événement n'est compté qu'une fois dans les compteurs de Cockpit**. Les familles B et C n'étant pas dans Cockpit, le risque de double comptage ne vient aujourd'hui que de la famille A (plan et signal). Aucune règle nouvelle n'est créée pour B et C.

---

## 5. Plan de recette

Banc #611 (`claude/cockpit-refonte-banc-recette`, `outils/recette/cockpit-banc/` : `donnees.js`, `amorce.js`, `serveur.js`). Le banc simule le client Supabase : il **ne prouve pas** le SQL (voir 5.3). Chaque jeu ci-dessous est à ajouter dans `donnees.js` (définitions de `construire`, paramètre `?jeu=`), dates relatives au jour d'ouverture, valeurs fictives.

| # | Jeu proposé | Contenu | Résultat attendu |
|---|---|---|---|
| 5.1 | `graves-3j` | 5 signaux graves A, domaines caisse (2 jours), caisse (4 jours), carburant (4 jours), FDJ (10 jours), FDJ (3 jours et 23 h) | Les 5 en Urgences. Mention « Mesure ancienne, à recontrôler » sur **caisse 4 j, carburant 4 j, FDJ 10 j** (3 cartes) ; **aucune** sur caisse 2 j et FDJ 3 j 23 h (jours entiers). Compteur d'urgences = 5 |
| 5.2 | `graves-45j` | Marge `periode_fin` il y a 44 j (grave) ; marge `periode_fin` il y a 46 j (grave) ; inventaire 13 j et 15 j (grave, délai par défaut 14 j) | Les 4 en Urgences ; mention sur marge 46 j et inventaire 15 j seulement |
| 5.3 | `non-graves-anciens` | exposition A caisse 1 j ; exposition A caisse 10 j ; signal faible B marge `periode_fin` 50 j ; anomalie C carburant 10 j ; exposition C carburant 1 j | Agir : **1** (caisse 1 j). Suivre : les 4 autres ; statut « À recontrôler » sur caisse 10 j, marge 50 j, carburant 10 j. Aucun en Urgences. L'exposition C 1 j est en Suivre sans « À recontrôler » |
| 5.4 | `caisse-14j` | Écart `critique` de 20 j ; `anomalie` de 20 j ; `anomalie` de 5 j ; écart de 20 j **justifié** (commentaire non vide) | `critique` 20 j : Urgences, ancienneté affichée (« 20 jours »). `anomalie` 20 j : Suivre « À recontrôler ». `anomalie` 5 j : Agir. L'écart justifié : absent (clôture inchangée). **Précision** : la fenêtre de la vue n'est pas simulée par le client du banc ; la preuve du SQL se fait sur Test (3) |
| 5.5 | `recontrole-avant` / `recontrole-apres` | Un même signal (même `id`, `premiere_detection_le` il y a 60 jours, 2 transitions) à 10 jours, puis après une nouvelle observation `cause_presente` | Avant : Urgence avec mention. Après : Urgence **sans** mention. **Première observation identique**, historique de longueur **supérieure ou égale**, `recidive_count` inchangé |
| 5.6 | `compteurs-egaux` | Mélange des jeux 5.1 à 5.3 | Épreuve : les compteurs affichés (urgences, Agir, Suivre, total de la synthèse) sont égaux à un **oracle indépendant** qui interroge `NexusRisques.qualifierSignalPourLecture` sur les mêmes lignes ; **aucun** calcul de jours dans la page (épreuve statique de 2.3) |
| 5.7 | `caisse-piste-sans-double` | Un audit `critique` côté piste du quart Q1 et un signal grave `caisse:quart:Q1` | Résultat **à fixer après l'arbitrage 8.7** ; provisoire : le même événement n'est compté qu'une fois ; un identifiant d'audit n'apparaît pas à la fois comme plan et comme élément de famille « origine Piste » |
| 5.8 | `cloture-et-droits` | rôles `manager`, `gerant`, `employe`, `createur` (paramètre `role=` existant du banc) ; signaux caisse, FDJ, inventaire | `manager`, `gerant`, `createur` : la page s'affiche ; `employe` : renvoyé vers `NEXUS-App-v1.html`. Le bouton « Résoudre » n'existe que pour la FDJ (`NEXUS-Cockpit-v2.html:1272`) ; une résolution d'un autre domaine est refusée (erreur `55000` simulée par le banc, message affiché). **Seuils de clôture inchangés** : 10 conformes (caisse, FDJ), 2 (autres) ; épreuve d'identité client / serveur existante (`test_risques_lot_d_etats_delais_20261204.js`) toujours verte ; aucun `.rpc(` ni `.update(` ajouté dans le diff |
| 5.9 | `aucune-disparition` | Pour **chaque** jeu : l'ensemble des signaux et plans non résolus en entrée, y compris statut `expire`, `mesure_absente`, date absente, `lecture` absente, source non lue | Propriété de conservation : `non résolus en entrée = rendus (Urgences + groupes + Suivre) + sources nommées non lues`. Un élément absent de la sortie fait rougir. Stock et Dates courtes compris |
| 5.10 | `expire` | Un signal `statut = 'expire'`, grave A, non résolu | Affiché en Urgences avec la mention de son statut ; jamais absent |

### 5.11 Épreuves existantes à adapter (explicitement, pas par accident)

- `test_cockpit_2a_classement_20261214.js:49-58` (signaux à J-29, J-30, J-31, sans date : P4 attendu pour J-30 et plus) et `:99`, `:123-126` (mutations sur `FRAICHEUR_JOURS` et `signalFrais`).
- `test_cockpit_1b_groupes_20261214.js:288-291` (mutations de fraîcheur).
- `test_cockpit_2c_rupture_stock_20261214.js` : **non touchée** (7 jours du stock, hors périmètre).
- Banc : `donnees-anciennes`, `attendu: 2` devient **5** (2.2).

### 5.12 Ce que la recette navigateur ne prouvera pas

Le banc sert la page avec un client simulé : il ne prouve ni le SQL, ni les délais serveur, ni le contenu de Production. La preuve SQL (vue sans fenêtre, délais serveur) se fait sur **Test** après revue ; la preuve en Production est hors de cette fiche et exige un GO.

---

## 6. Découpage en incréments, risques, ordre

### 6.1 Incréments (une PR chacun, jamais deux lots à la fois)

| Incrément | Contenu | Dépend de |
|---|---|---|
| **B3-0** | Prérequis de la section 0 : migration du lot D levée ; reste le décompte des données (GO du gérant) | GO du gérant pour toute lecture de données |
| **B3-1** | **Jeux de banc d'abord** (5.1 à 5.3, 5.5, 5.6, 5.9, 5.10), écrits pour **rougir avant** et verdir après (sur la branche du banc #611) | #611 fusionnée ou rebasée |
| **B3-2** | Lecture seule des signaux : `classement.js` (R1, R2, R3), `NEXUS-Cockpit-v2.html` (mention, « À recontrôler », compteurs), épreuves 5.11, bascule du banc `donnees-anciennes` | B3-1 |
| **B3-3** | `expire` (R9) : `nexus-risques-donnees.js:59-62`, `NEXUS-Cockpit-v2.html:959`, épreuve 5.10. Effet partagé avec Brief, Pulse, Rapport | B3-2 |
| **B3-4** | Caisse (R5) : `audit_date`, ancienneté du plan, Suivre « À recontrôler ». **Sans migration**, il ne sert à rien tant que la vue coupe à 14 jours : à livrer **après** la décision de la section 3 | décision migration, 8.4, 8.6 |
| **B3-4bis** | Migration de la vue (**uniquement après décision et revue de Guardian**) : demande distincte, Test seulement | B3-4 conçu, 8.6 |
| **B3-5** | Double comptage Caisse / Piste (5.7), selon 8.7 | B3-4 |

Ordre recommandé : B3-0, B3-1, B3-2, B3-3, puis (après arbitrage) B3-4, B3-4bis, B3-5. Piste B et C : **aucun incrément** (aucune règle ni domaine à créer).

### 6.2 Risques

1. **Saturation des Urgences** (R1 et R5) : la règle fait **monter** le nombre d'urgences (jeu `donnees-anciennes`, 2 → 5). Sur Production, l'ampleur est **inconnue** : aucune lecture faite. Un seul signal grave jamais traité reste en Urgences indéfiniment. C'est voulu par le gérant, mais l'effet le jour de la mise en ligne doit être **mesuré sur Test d'abord**, puis, sur GO, par un décompte en lecture seule filtré par site.
2. **Effet partagé** : `chargerSignauxSite` est la lecture du Brief, de Pulse et du Rapport ; la vue de caisse est lue par le Brief et l'Accueil. B3-3 et B3-4bis changent leurs entrées. À couvrir par leurs épreuves de non-régression.
3. **Seuil mort** : supprimer `FRAICHEUR_JOURS` casse deux fichiers d'épreuves (5.11) ; à faire dans la même PR.
4. **Signal grave d'un domaine sans délai** (R2) : il ne vieillira jamais. Voir 8.3.
5. **Divergence instant / jour de station** (2.4).

### 6.3 Interactions avec R3 et avec le lot moteur des dépendances (#613)

- **R3 (UX)** (décision 2 du gérant : C1, A3, heure de lecture, constante de 21 jours) touche `renderBriefMini` (`NEXUS-Cockpit-v2.html:1585-1621`), `noteVentesAnciennes` (`:1239-1248`) et des libellés. B3 touche `ligneSignal`, `carteUrgence`, `signauxObservationHtml`, `repartition`. **Fonctions distinctes, même fichier** : conflits de fusion textuels possibles, pas de conflit de logique. **A3** impose de ne jamais présenter « donnée non datée » comme « inexistante » : B3 le respecte déjà (un signal sans date ne disparaît pas, 5.9).
- **Lot moteur des dépendances (#613, `docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md`)** ajoute un champ de dépendances aux candidats, avec preuve « mêmes candidats, mêmes paliers, même ordre, mêmes libellés avant et après ». B3 **modifie volontairement** des paliers (signaux anciens). Si #613 est livré **avant** B3-2, sa référence « avant » devient celle de B3 (régénérée **uniquement** sur les cas touchés, documentée). Si B3-2 est livré avant, la preuve de #613 doit être rejouée sur la sortie de B3. **Ordre recommandé : #613 avant B3-2**, car il n'altère aucun palier. Le champ `audit_date` (R5) est de même nature qu'un champ de dépendance de #613 (date de la donnée) : à **ne pas créer deux fois** (**point 8.8**).
- **Lot moteur des dépendances et `s.lecture`** : B3 n'ajoute aucun champ au moteur de risques ; il consomme `s.lecture` tel qu'il est.

---

## 7. Écarts avec la fiche de la matrice #612

La matrice #612 supposait que Cockpit « n'appelait pas » `qualifierSignalPourLecture` ; la précision (déjà dans #612, 4.1) est que la lecture est **déjà calculée** et **jamais lue** par Cockpit. Le B3 ne demande donc **aucune** modification du moteur ni du module de données pour les signaux (hors `expire`, R9).

---

## 8. Points à arbitrer restants

1. **Compteur de Suivre.** Un non grave ancien rejoint Suivre. Son compteur aujourd'hui ne compte que les décisions à réexaminer (`NEXUS-Cockpit-v2.html:1180`), et les signaux de Suivre sont « hors compte » (`:1250-1258`). Les signaux « À recontrôler » sont-ils comptés (dans le compteur de Suivre, dans la synthèse, ou dans un compteur propre) ? Principe du gérant : un problème non résolu ne sort pas de la vue ; la sortie **du compte** n'est pas tranchée.
2. **Libellé.** « À recontrôler » (affichage Cockpit) et « Sans mesure récente » (moteur, Brief) désignent la même situation : un seul libellé pour le lecteur, ou deux ?
3. **Domaines du moteur sans délai** (équipe, stock) : leurs signaux graves restent en Urgences sans jamais être « anciens ». Acceptable, ou faut-il décider d'un délai (qui est une règle du moteur, donc hors de ce lot) ?
4. **Seuil d'ancienneté du plan de caisse** : 14 jours (la fenêtre de la vue) ou le délai caisse du moteur (3 jours) ? Le gérant a écrit « après 14 jours ».
5. **Jour de la station** : accepter que `s.lecture` calcule l'ancienneté sur l'instant du navigateur (2.4), ou faire passer le jour de la station à `qualifierSignalPourLecture` (modification de `nexus-risques-donnees.js:79`, sans changer le moteur) ?
6. **Migration de la vue** : décision de principe d'ouvrir une demande distincte, et **borne éventuelle de volume** le jour du déploiement (la règle actuelle n'en prévoit aucune). Mesure préalable en lecture seule sur Production : exige un GO.
7. **Double comptage Caisse / Piste** : définition d'« un même événement » (un audit, un quart, une journée ?) et règle de préséance entre le plan d'audit et le signal du quart dans Cockpit.
8. **Champ `audit_date`** : à porter par B3 ou par le lot moteur des dépendances (#613) ?
9. **Signal `expire`** : confirmer la lecture seule de R9 (lire `statut <> 'resolu'`), sans toucher ni à l'écriture ni à la contrainte.
10. **Famille B (relevés et index)** et **absences / prises de poste** (famille C) : confirmer qu'elles restent **hors Cockpit** pour ce lot (aucune règle n'existe), avec une date pour le chantier séparé.

---

## 9. Ce qui n'a pas pu être vérifié

- **Production** : aucune lecture de ma part. Fonctions serveur du lot D : établies par Guardian (section 0). Non lus : volume des écarts de caisse de plus de 14 jours, existence de signaux `expire`, nombre de signaux graves non résolus.
- **Les nombres d'urgences après règle** sont **calculés par lecture du banc et par appel du moteur**, pas mesurés dans la page : le banc n'a pas été lancé pour ce document, aucun navigateur n'a été utilisé.
- **Qui lit `v_caisse_ecart_non_justifie`** : non établi.
- **Absences et prises de poste** : aucune règle trouvée, rien d'inventé.
- **#611 et #613** lues par leur contenu de branche (`donnees.js`) et leur titre de fiche ; l'intégration de leurs prochaines révisions n'est pas prévue ici.
