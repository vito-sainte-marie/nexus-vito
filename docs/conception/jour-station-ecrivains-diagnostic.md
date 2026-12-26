# JOUR-STATION-ECRIVAINS : diagnostic des écrivains qui datent avec l'horloge de l'appareil

Statut : diagnostic de lecture du dépôt, sans code de page, sans migration, rien exécuté contre une base, aucun outil de base de données. Aucune option n'est choisie. Demande de Guardian, commentaire 8098132813 sur #409 (section « Décisions »).

Base de lecture : `origin/production` (tête `056209e6`), plus, en lecture seule, la branche `claude/journal-refonte-page` pour le module `nexus-journal-jour.js`. Les fichiers de migration ne sont pas l'état de la base (écarts déjà constatés) : voir le paragraphe 6.

## 0. Résultat en trois lignes

1. L'hypothèse de départ ne tient que pour **une** des trois tables. Les écrivains de `mission_completions` (Missions) et de `pointages` (Pointage) posent déjà le jour de la station, pas le jour UTC de l'appareil, sur `production`. Le défaut est corrigé pour les lignes écrites après ces corrections ; il peut subsister sur des lignes plus anciennes.
2. Le défaut décrit existe bien, intact, sur **`journal_decisions`** : sept écrivains, dans six pages, posent `date = new Date().toISOString().slice(0,10)` (jour UTC de l'appareil) et `heure` en heure locale de l'appareil. La colonne `date` est de type `text`.
3. Hors des tables du Journal, un seul autre écrivain du même défaut a été trouvé (`carburant_commandes.livree_le`), et une règle de fuseau écrite en dur (UTC moins 4) existe dans un moteur de lecture (`nexus-tempo.js`). Les deux sont listés au paragraphe 2.4, sans être traités.

## 1. La fonction du jour de station qui existe déjà

Toutes dans `nexus-auth.js` (production) :

| Fonction | Ligne | Rôle |
|---|---|---|
| `nexusFuseauxSite` (cache) | 964 | Table des fuseaux déjà lus, par site |
| `nexusJourDansFuseau(instant, fuseau)` | 997 | Rend `AAAA-MM-JJ` de l'instant dans le fuseau (API `Intl.DateTimeFormat`, `en-CA`). Rend `null` si le fuseau est absent ou inconnu : jamais de jour deviné |
| `nexusFuseauSite(siteId)` | 1020 | Lit `sites.timezone` (une lecture par page, cache partagé), `null` en cas d'échec : aucun repli |
| `nexusAujourdhuiStation(siteId, instant)` | 1055 | `await` du fuseau puis `nexusJourDansFuseau` : le jour de la station maintenant |
| `nexusDecalerJour(jourISO, n)` | 1061 | Décale un jour calendaire de n jours (arithmétique UTC pure) |

Elle est déjà utilisée : `NEXUS-Missions-v1.html` l.301 à 337 (`jourMetier()` appelle `nexusJourDansFuseau(instant, FUSEAU_SITE)`, commentaire daté du 18/09/2026 qui décrit exactement le défaut), `NEXUS-Pointage-v1.html` l.712 à 770 (`jourStationDe`), `nexus-auth.js` l.551 et l.1248 (vérifications d'arrivée et de départ du jour), `nexus-brief-donnees.js` l.156 et l.336 (`nexusAujourdhuiStation`), `NEXUS-Brief-v1.html` l.719 et l.755. Les six pages écrivains de `journal_decisions` chargent toutes `nexus-auth.js` (Brief, Centre d'intelligence, Cockpit, Missions, Scanner, Tempo : `<script src="nexus-auth.js">` présent dans chacune), donc la fonction est disponible sans nouveau chargement.

Module `nexus-journal-jour.js` (branche `claude/journal-refonte-page`, PR #728, lu seulement) : logique pure du Journal. Il ne contient aucune seconde règle de fuseau : `bornesJourStation(jourISO, fuseau, outils)` demande à `nexusJourDansFuseau` (injecté) quel jour il est et cherche par bissection le premier instant de chaque jour (bornes `[début, fin[` en instants UTC), pour lire une colonne `timestamptz`. Il sert à lire par `created_at`. Il ne sert à aucun écrivain.

## 2. Inventaire des écrivains

Méthode : recherche textuelle sur `origin/production` des motifs `toISOString().slice(`, `.substring(`, `.split(`, `toLocaleDateString(`, `toTimeString(` et `toLocaleTimeString(` dans les `.html` et `.js` hors tests, outils, simulations et worker (256 occurrences), puis lecture de chacune pour garder celles dont la valeur est **écrite en base**. Les occurrences d'affichage, de calcul de période ou de nom de fichier sont écartées. Limite : un écrivain qui construit son jour avec `getFullYear()/getMonth()/getDate()` (calendrier local de l'appareil) sans passer par ces motifs n'est pas couvert par ce recensement textuel ; voir le paragraphe 6.

### 2.1 Tables du Journal : écrivains qui datent avec l'horloge de l'appareil

| Table | Écrivain (fichier:ligne) | Valeur écrite |
|---|---|---|
| `journal_decisions` | `NEXUS-Brief-v1.html:2368` (insert l.2373) | `date: new Date().toISOString().slice(0, 10)`, `heure: new Date().toTimeString().slice(0, 5)` |
| `journal_decisions` | `NEXUS-Centre-Intelligence-v1.html:196` (insert l.191, exclusion manuelle) | idem |
| `journal_decisions` | `NEXUS-Centre-Intelligence-v1.html:329` (insert l.324) | idem |
| `journal_decisions` | `NEXUS-Cockpit-v2.html:1182` (insert l.1193) | idem |
| `journal_decisions` | `NEXUS-Missions-v1.html:929` (insert l.924) | idem. **Même fichier que `jourMetier()` (l.332)** : la trace du Journal reste datée en UTC alors que la complétion l.1033 et l.2430 est datée par `jourMetier()` |
| `journal_decisions` | `NEXUS-Scanner-v1.html:279` (insert l.274) | idem |
| `journal_decisions` | `NEXUS-Tempo-v1.html:744` (insert l.740) | idem |
| `journal_decisions` | `NEXUS-Debug-v1.html:293` (insert par lot de la reprise de l'ancien journal local) | reprend les dates de l'ancien stockage local de l'appareil, pas l'horloge du moment ; hors défaut courant, noté pour mémoire |
| `mission_completions` | `NEXUS-Missions-v1.html:1033` et `:2430` (insert l.1357) | `date: jourMetier()` : **jour de la station**. `heure` : `toTimeString()` de l'appareil |
| `mission_completions` | `NEXUS-Resultats-Equipe-v1.html:158, 167, 178` | `update` de validation, pas d'écriture de jour |
| `pointages` | `NEXUS-Pointage-v1.html:1964` (insert l.1998, `pause_fin` l.1929, file l.415) | `date: today` où `today = await jourStationDe(siteId, heureRetenue)` (l.1795) : **jour de la station**. `heure` : `heureRetenue.toTimeString()` de l'appareil (l.1791) |
| `pointages` | `NEXUS-Pointage-v1.html:1687` | `anomalie_signalee_le: new Date().toISOString()` : instant complet, correct |
| `audits_caisse` | `NEXUS-Verify-v1.html:3449` (upsert) | `date` vient du champ `v_date`, rempli par défaut avec `dateDuJourStation()` (l.3245) ; saisie libre ensuite |
| `audits_caisse` | `NEXUS-Brief-v1.html:2390`, `NEXUS-Cockpit-v2.html:2455` | `commentaire_le: new Date().toISOString()` : instant complet, correct |
| `rappels` | `NEXUS-Brief-v1.html:2380`, `NEXUS-Cockpit-v2.html:2430`, `NEXUS-Parametres-Rappels-v1.html:265` | `fait_le: new Date().toISOString()` : instant complet, correct. `date_echeance` est saisie par la personne |

Conclusion du 2.1 : seul `journal_decisions` est concerné aujourd'hui.

### 2.2 Types des colonnes concernées (migrations)

| Colonne | Type | Source |
|---|---|---|
| `journal_decisions.date` | `text NOT NULL`, sans défaut | `20260101000000_baseline_pre_existing_schema.sql` l.716 à 733 (bloc `CREATE TABLE`) |
| `journal_decisions.heure` | `text`, nullable | même bloc |
| `journal_decisions.created_at` | `timestamptz NOT NULL DEFAULT now()` | même bloc |
| `mission_completions.date` | `date NOT NULL DEFAULT CURRENT_DATE` | baseline, bloc `mission_completions` |
| `mission_completions.heure` | `time without time zone NOT NULL DEFAULT CURRENT_TIME` | baseline, bloc `mission_completions` |
| `pointages.date` | `date NOT NULL DEFAULT CURRENT_DATE` | baseline l.889 |
| `pointages.heure` | `time without time zone NOT NULL` | baseline l.891 |
| `audits_caisse.date` | `date NOT NULL DEFAULT CURRENT_DATE` | baseline, bloc `audits_caisse` |
| `audits_caisse.commentaire_le` | `timestamptz` | `20260824121026_ajouter_commentaire_le_audits_caisse.sql` l.23 |
| `rappels.fait_le` | `timestamptz` | `20260728222338_creer_table_rappels.sql` l.15 |
| `carburant_commandes.livree_le` | `date` | `20260824183230_carburant_commande_schema_v1.sql` l.105 |

Remarque sur les valeurs par défaut : `CURRENT_DATE` et `CURRENT_TIME` côté base sont évalués dans le fuseau de la session de la base, pas dans celui de la station. Ce n'est pas utilisé par les écrivains ci-dessus (ils envoient toujours une valeur), mais ce serait le comportement d'une ligne écrite sans `date`.

### 2.3 Ce que les lecteurs font de la valeur, et l'effet après 20:00 en Martinique

Hypothèse de calcul : station à UTC moins 4, sans heure d'été (c'est un exemple, aucune règle ne doit en dépendre). À partir de 20:00 locale, le jour UTC est le lendemain.

`journal_decisions.date` (valeur écrite : jour UTC de l'appareil) :

| Lecteur (fichier:ligne) | Usage de `date` | Effet |
|---|---|---|
| `NEXUS-Journal-v1.html:157` (production) | `.eq('date', AUJOURD_ISO)` avec `AUJOURD_ISO` aussi en UTC (l.131) | Les deux côtés sont en UTC : la décision réapparaît le lendemain UTC, donc la mauvaise journée locale. Page vide après 20:00 locale (constat 1 de Guardian). La PR #728 passe à `created_at` entre bornes : corrige la lecture |
| `nexus-rapport-donnees.js:186 à 190` | `.gte('date', periode.debut).lte('date', periode.fin)`, tri par `date` | Une décision de la dernière soirée d'une période tombe dans la période suivante : une décision du 31 au soir est rangée au 1er. Effet sur le rapport de direction, aux bornes de période seulement |
| `NEXUS-Capital-v1.html:327 à 331` | `select date, heure`, tri par `date` puis `heure` | Tri chronologique par jour puis heure : une décision de 21:30 locale le 25 porte (26, 21:30) ; une décision de 07:00 le 26 porte (26, 07:00) et passe donc avant elle alors qu'elle est postérieure. L'ordre relatif peut être inversé autour de la frontière |
| `NEXUS-Centre-Intelligence-v1.html:374` | tri par `date` décroissant | idem, ordre seulement |
| `NEXUS-Tempo-v1.html:306 à 308` + `nexus-tempo.js` | `select date`, tri par `date` ; la date sert à regrouper des décisions par jour dans le moteur de rythme | Une décision du soir est comptée au jour suivant. Effet sur les regroupements par jour, pas sur les montants |
| `nexus-conseiller-donnees.js:161` | tri par `created_at` | Aucun effet (instant) |
| `nexus-app-donnees.js:65, 187`, `nexus-brief-donnees.js:77`, `NEXUS-Scanner-v1.html:254`, `NEXUS-Capital-v1.html:358` | ne lisent pas `date` (identifiants de candidats, périodes de référence) | Aucun effet |

`mission_completions.date` et `pointages.date` (valeur écrite : jour de la station, d'après les écrivains courants) :

| Lecteur (fichier:ligne) | Usage | Effet |
|---|---|---|
| `NEXUS-Journal-v1.html:148 à 151` (mission) et `:167` (pointage) | `.eq('date', AUJOURD_ISO)` avec jour UTC | Lecture en UTC d'une valeur écrite en jour de station : **c'est la lecture qui est fautive après 20:00**, pas l'écriture. La PR #728 doit lire par le jour de la station pour ces deux tables |
| `nexus-brief-donnees.js:832` | `.eq('date', aujourdhui)` (mission_completions) | `aujourdhui` vient de `nexusAujourdhuiStation` (l.156, l.336) : cohérent |
| `nexus-auth.js:551, 1248` | `.eq('date', today)` avec `today = nexusJourDansFuseau(...)` | Cohérent |
| `nexus-paye-donnees.js:19` | `.gte('date', debut).lt('date', fin)` sur `pointages` | Cohérent si les lignes portent le jour de station (c'est le cas des lignes récentes) |

Donc, pour Guardian : dans le lot Journal, garder `.eq('date', jour)` sur `mission_completions` et `pointages` est **correct** à condition que `jour` soit le jour de la station et non le jour UTC. Les écrivains n'ont plus besoin d'être touchés pour ces deux tables. L'effet décrit dans la décision (« après 20:00 la ligne porte la date du lendemain ») s'applique à `journal_decisions`, pas à elles, pour les lignes récentes.

Réserve sur le rattrapage : les lignes anciennes. Le commentaire de Missions (l.301 à 314) date la correction du 18/09/2026 ; celui de Pointage (l.712 à 724) dit que Missions avait été corrigé « là-bas le 18/09, pas ici » avant la correction de Pointage, dont la date n'est pas écrite dans ce que j'ai lu. Les lignes écrites avant ces dates, après 20:00 locale, portent le jour suivant : non mesuré (paragraphe 6).

### 2.4 Même défaut ou famille proche, hors tables du Journal (listé, non traité)

| Fichier:ligne | Table et colonne | Constat |
|---|---|---|
| `nexus-carburant-commande-donnees-core.js:959` | `carburant_commandes.livree_le` (type `date`) | `livree_le: dateLivraison \|\| new Date().toISOString().slice(0, 10)` : repli sur le jour UTC de l'appareil quand aucune date de livraison n'est passée |
| `nexus-tempo.js:1088 à 1090` (appelée l.1096 et l.1194) | lecture : regroupe `calcule_le` et `releve_le` par jour | Fonction `dateLocaleMartiniqueDepuisTimestamp` : décalage de moins 4 heures **écrit en dur**. Contraire à la règle « rien de Martinique en dur » pour le multisite. C'est un lecteur, pas un écrivain |
| `NEXUS-Produits-v1.html:648`, `nexus-marge-officielle.js:94` | repli de lecture | Repli sur `toISOString().slice(0,10)` quand le fuseau est indisponible : à regarder si ces replis alimentent une écriture (non vérifié) |
| `NEXUS-Parametres-Rappels-v1.html:625` | stockage local de l'appareil (`nexus_jaugeage_historique`) | `date` UTC de l'appareil dans un historique local, pas en base |
| `NEXUS-Planning-v1.html:607` | `commentaire` (texte) | Le jour UTC est écrit dans une phrase libre ; pas une colonne de jour |

## 3. Effet par écrivain, en Martinique après 20:00

- Les sept écrivains de `journal_decisions` : la ligne reçoit la date du lendemain en UTC (colonne `text`) et l'heure locale. Exemple fictif : décision à 21:30 locale le 25, ligne `date = 26`, `heure = 21:30`. `created_at` vaut l'instant exact, donc le bon jour local pour qui le lit par bornes. Les lectures par `date` voient le 26.
- `mission_completions` et `pointages` : la ligne reçoit le jour de la station (25). `heure` est l'heure locale de l'appareil. Pas d'effet pour qui lit par le jour de la station.
- `audits_caisse` : `date` est le jour de la caisse choisi dans le formulaire, par défaut le jour de la station. Pas d'effet.

Cas voisin non traité par le jour de station : `heure` est l'heure de l'appareil, pas celle de la station. Si un appareil est réglé sur un autre fuseau que la station, `heure` et `date` divergent. Pour les écrivains qui utilisent le jour de la station, `heure` reste celle de l'appareil : incohérence possible entre `date` et `heure` hors fuseau. Non mesuré.

## 4. Options de correction, chiffrées, sans choix

Comptes sur `production` ; « fichiers » = fichiers de page ou de module à modifier, hors tests.

**Option A : les écrivains utilisent le jour de la station côté client.**
- Écrivains de `journal_decisions` à modifier : 7 emplacements dans 6 fichiers (`NEXUS-Brief-v1.html`, `NEXUS-Centre-Intelligence-v1.html` (2 emplacements), `NEXUS-Cockpit-v2.html`, `NEXUS-Missions-v1.html`, `NEXUS-Scanner-v1.html`, `NEXUS-Tempo-v1.html`). Les six chargent déjà `nexus-auth.js`. Remplacer le jour par `nexusAujourdhuiStation(siteId)` (asynchrone) ou par un jour déjà lu au chargement ; `heure` à passer à l'heure de la station si l'on veut la cohérence.
- Optionnel : `nexus-carburant-commande-donnees-core.js` (1 fichier, autre table).
- Aucune migration. Tests à ajouter ou adapter : un test source par page (garde de présence de la fonction de station et d'absence de `toISOString().slice(0`), plus l'épreuve de chaque écrivain.
- Inventaire des pages : aucun des six écrans n'appartient à la liste des pages d'inventaire gelées. Chacun charge `nexus-auth.js` ; une modification d'un script impose le `?v=` sur toutes les pages qui le chargent (ici les pages seules).
- Risques : lignes déjà écrites avec la mauvaise date non corrigées ; mélange de deux conventions dans la même table sur la période de transition ; si le fuseau est indisponible, la fonction rend `null` et l'écrivain doit choisir entre refuser d'écrire (comme Missions) et écrire sans jour (la colonne est `NOT NULL`).

**Option B : valeur par défaut ou déclencheur côté base.** À noter comme conséquence, sans la proposer comme décision : elle exige une migration (donc ordre migration et code, retour arrière, qualification, mesure de Guardian). `journal_decisions.date` n'a pas de défaut et les écrivains envoient toujours une valeur : un défaut seul ne corrigerait rien ; il faudrait un déclencheur `BEFORE INSERT` qui recalcule `date` depuis `created_at` dans `sites.timezone` du site de la ligne. Fichiers de page touchés : 0 pour la correction, mais une migration et ses épreuves. Risques : un déclencheur qui écrase une valeur envoyée est une règle de plus à documenter ; les lignes existantes ne bougent pas sans un script de rattrapage séparé ; la colonne `text` ne protège pas le format.

**Option C : les lecteurs passent à `created_at`.**
- Déjà fait pour le Journal par la PR #728.
- Lecteurs restants de `journal_decisions.date` : `nexus-rapport-donnees.js` (bornes de période, 1 fichier), `NEXUS-Capital-v1.html` (tri, 1), `NEXUS-Centre-Intelligence-v1.html` (tri, 1), `NEXUS-Tempo-v1.html` et `nexus-tempo.js` (regroupement par jour, 2). Soit 5 fichiers, dont un moteur partagé (`nexus-tempo.js`, chargé par plusieurs pages). Pour les tris, `created_at` est un ordre exact et ne demande pas de jour. Pour les regroupements par jour et les bornes de période, il faut le jour de la station, donc les bornes en instants (`nexus-journal-jour.js` fait déjà ce calcul de bornes ; son déplacement dans un module commun serait un lot séparé).
- Aucune migration. Les lignes déjà écrites sont lues juste, sans rattrapage, puisque `created_at` est un instant exact et `NOT NULL DEFAULT now()` : c'est l'avantage de cette option sur A seule. Inconvénient : les écrivains continuent de poser une date fausse, que d'autres usages futurs (export, requêtes à la main) liront de travers.

Combinaisons possibles (non recommandées ici) : A seule laisse l'historique faux ; C seule laisse les écrivains faux ; A plus C couvre l'ancien et le nouveau.

Multisite, pour toutes les options : aucun fuseau ne doit être écrit en dur. `sites.timezone` est l'autorité (lue par `nexusFuseauSite`). La fonction `dateLocaleMartiniqueDepuisTimestamp` de `nexus-tempo.js` est un exemple de ce qu'il ne faut pas reproduire.

## 5. Dette notée en passant (constat, aucun changement proposé)

1. `NEXUS-Missions-v1.html` mélange deux conventions dans le même fichier : `jourMetier()` pour la complétion, jour UTC pour la trace du Journal (l.929).
2. `heure` des trois tables est l'heure de l'appareil, quel que soit le jour posé.
3. `journal_decisions.date` est un texte libre : aucune contrainte de format en base d'après le dépôt.

## 6. Ce que le dépôt ne prouve pas, et mesures proposées à Guardian

Non prouvé par le dépôt :
- l'état réel de la base (les fichiers de migration ne sont pas l'état de la base) et les données existantes ;
- combien de lignes de `journal_decisions`, `mission_completions` et `pointages` portent une date en avance sur leur `created_at` (rattrapage à chiffrer) ;
- la date de déploiement de la correction de Pointage ;
- les écrivains qui calculent leur jour avec `getFullYear()/getMonth()/getDate()` du calendrier local de l'appareil sans passer par les motifs recherchés ;
- les écrivains hors navigateur (fonctions de base, travailleurs, scripts) : non recensés ici.

Requêtes de lecture seule, **proposées et non exécutées**, à jouer par Guardian sur Test puis, sur son GO, en Production, filtrées par site. Remplacer `:site` par l'identifiant du site, `:fuseau` par `sites.timezone` de ce site.

```sql
-- 1. Décisions dont la date écrite diffère du jour de la station de leur created_at
select count(*) as total,
       count(*) filter (where date <> (created_at at time zone :fuseau)::date::text) as date_decalee
from journal_decisions where site = :site;

-- 2. Répartition des décalages par heure locale (pour voir si c'est bien le soir)
select extract(hour from (created_at at time zone :fuseau)) as heure_locale, count(*)
from journal_decisions
where site = :site and date <> (created_at at time zone :fuseau)::date::text
group by 1 order by 1;

-- 3. Même mesure sur les complétions (date de la ligne contre jour de station de created_at)
select count(*) as total,
       count(*) filter (where date <> (created_at at time zone :fuseau)::date) as date_decalee,
       min(created_at) filter (where date <> (created_at at time zone :fuseau)::date) as plus_ancienne_decalee,
       max(created_at) filter (where date <> (created_at at time zone :fuseau)::date) as plus_recente_decalee
from mission_completions where site_id = :site;

-- 4. Même mesure sur les pointages
select count(*) as total,
       count(*) filter (where date <> (created_at at time zone :fuseau)::date) as date_decalee,
       max(created_at) filter (where date <> (created_at at time zone :fuseau)::date) as plus_recente_decalee
from pointages where site = :site;
```

Si la requête 3 ou 4 ne trouve aucune ligne décalée après les dates de correction, cela confirme que les écrivains courants posent bien le jour de la station. `pointages.created_at` existe (`timestamptz NOT NULL DEFAULT now()`, baseline l.898 environ).

Autres mesures utiles : fuseau réel de session des rôles de l'API, déclencheurs réels sur `journal_decisions`, présence d'une contrainte de format sur `journal_decisions.date`.
