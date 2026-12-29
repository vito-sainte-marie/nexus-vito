# DIR-1 : « Le Brief ne modifie pas le diagnostic », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-1 du plan « Direction d'exploitation ». Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant.

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel et la Constitution lus dans le dépôt, sans ce skill.

Les références de ligne ont été relues sur `origin/production` au `13edc267` (branche fusionnée avec `origin/production` avant cette révision), pas de mémoire. Toutes les valeurs de la maquette sont fictives (« Station A (fictive) »).

**Révision du 29/12/2026** : la fiche intègre la revue de Guardian et les arbitrages du gérant (commentaire 8183060590). Résumé : A1 retenue (le Brief lit, bouton réservé au manager et au gérant) ; A2 écartée ; Q1 oui ; Q2 dans le Brief ; Q3 non ; Q4 laissées et listées ; Q5 dette notée ; Q6 bandeau sans bouton. Textes de la section 4 acceptés, avec la précision sur « Ancien ». Aucun code, toujours.

Arbitrage du gérant : **option A**. Le Brief est en lecture seule à l'ouverture. L'enregistrement des observations quitte l'ouverture de page et passe par un déclencheur métier ou un travail planifié existant, sans nouveau privilège. Le gérant a ensuite retenu **A1** (section 3) : le Brief lit, et un geste explicite du manager ou du gérant enregistre.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le directeur (gérant, manager) qui ouvre le Brief pour lire un diagnostic. Pas l'employé de quart.
2. **Problème** : ouvrir le Brief fait calculer puis enregistrer les signaux de risque. Le diagnostic change donc parce qu'on le regarde, et la date de dernière observation avance à chaque ouverture.
3. **Règle** : consulter ne modifie rien de ce qui sert à décider (signaux, dates de détection, historique de transitions).
4. **Ce que l'écran dit** : les signaux déjà enregistrés, avec la date d'enregistrement, jamais un recalcul silencieux.
5. **Preuve** : un banc compte les écritures émises à l'ouverture (zéro attendu), deux ouvertures successives, et un mutant qui remet l'écriture.
6. **Hors périmètre** : aucune règle de risque ne change (seuils, niveaux, classification). Les pages gelées ne sont pas touchées.

## 2. Ce que l'ouverture écrit aujourd'hui, page par page

Chaque écriture ci-dessous se produit sans geste de l'utilisateur. Les écritures sur clic sont listées section 2.4 pour mémoire.

### 2.1 Brief (`NEXUS-Brief-v1.html`)

| # | Écriture à l'ouverture | Preuve | Change le diagnostic ? |
|---|---|---|---|
| B1 | Qualification des risques : rpc `risque_enregistrer_observations` (upsert idempotent dans `nexus_risk_signals` sur `site_id,cle_signal`) | `NEXUS-Brief-v1.html` l.841 `const qualificationPromise = NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(...)`, écriture réelle `nexus-risques-donnees.js` l.902 `enregistrerObservationsEnLot(client, siteId, candidats)`, définie l.248, rpc l.251 | **Oui** : `derniere_detection_le`, `recurrence_count`, niveau, historique (l.176-206) |
| B2 | Journal de fraîcheur Carburants et FDJ (`journal_fraicheur_secteurs`, insert puis update) | `nexus-brief-donnees.js` l.375 `enregistrerFraicheurSecteur(client, siteId, 'carburants', ...)` et l.605 (`'fdj'`), écriture l.273 (insert/update l.288 et l.324) | Oui, en partie : la ligne dit « depuis quand » le secteur est en repli ; la consultation peut la créer ou la déplacer |
| B3 | Journal de recommandation carburant (`carburant_recommandation_journal`, insert puis update, historique qui grandit) | `NEXUS-Brief-v1.html` l.798 `chargerCandidatCommandeCarburant`, qui appelle `evaluerCommandeCarburantSite` (`nexus-brief-donnees.js` l.698), qui écrit en arrière-plan `nexus-carburant-commande-donnees-core.js` l.855 `enregistrerRecommandationCarburant(...)` | Oui, en partie : l'historique des recommandations reçoit une entrée par consultation |
| B4 | Note de page consultée (`pages_consultees`, insert, dédoublonné par tranche de 5 minutes) | `nexus-auth.js` l.165 `nexusNoterPageConsultee(employee)`, insert l.199 | Non : suivi d'usage décidé par le gérant (fiche #684, arbitrage A9) |
| B5 | Fermeture des services obsolètes (`shifts`, update `clos_sans_pointage`), seulement si un service ouvert d'un autre jour existe | `NEXUS-Brief-v1.html` l.587 `nexusServiceCourant(employee)`, `nexus-auth.js` l.1188 `nexusCloturerServicesObsoletes`, update l.670 | Non pour les signaux : c'est la règle de clôture du 16/09, cas normal zéro écriture |

### 2.2 Pulse (`NEXUS-App-v1.html`)

| # | Écriture à l'ouverture | Preuve | Change le diagnostic ? |
|---|---|---|---|
| P1 | Journal de fraîcheur Carburants, par la même fonction que le Brief | `nexus-app-donnees.js` l.160 `chargerCarburantsBriefAvecFallback(...)`, qui exécute `nexus-brief-donnees.js` l.375 | Oui, en partie (comme B2) |
| P2 | Note de page consultée | `nexus-auth.js` l.165 | Non (comme B4) |
| P3 | Fermeture des services obsolètes | `NEXUS-App-v1.html` l.4267 `nexusServiceCourant(employee)` | Non (comme B5) |
| P4 | Qualification des risques | **Aucune.** `test_pulse_voix_unique_20261214.js` l.80 épingle l'absence de l'appel ; Pulse lit les signaux déjà enregistrés | Non |

Lectures seules vérifiées, pour écarter un faux positif : `import_cadence_etat` (`NEXUS-App-v1.html` l.4602) est `language plpgsql stable` (`20261129160000_import_cadence.sql` l.73-74). L'écriture `station_config` de l'écran Pulse (l.4520) est dans un gestionnaire de clic (`addEventListener('click', ...)` l.4510), donc sur geste.

### 2.3 Cockpit (`NEXUS-Cockpit-v2.html`)

| # | Écriture à l'ouverture | Preuve | Change le diagnostic ? |
|---|---|---|---|
| C1 | Note de page consultée | `nexus-auth.js` l.165 | Non |
| C2 | Fermeture des services obsolètes | `NEXUS-Cockpit-v2.html` l.909 `nexusServiceCourant(employee)` | Non |
| C3 | Qualification des risques | **Aucune.** Commentaires l.1137 et l.2188 : le Cockpit « lit les signaux déjà enregistrés, comme Pulse depuis la PR 564 » ; `test_cockpit_lot0bis_20261214.js` l'épingle | Non |
| C4 | Aucune écriture au retour d'onglet : la relecture au retour (`visibilitychange` l.2797, `pageshow`) est déclarée « Lecture seule (aucune écriture) » l.2763 et ne rappelle que `chargerJournalDecisions`, `construirePlansAction`, `lireImportCadence` (l.2775-2777) | `NEXUS-Cockpit-v2.html` l.2763-2799 | Non |

`import_cadence_etat` (Cockpit l.2008) est la même lecture seule que ci-dessus.

Le Cockpit et Pulse sont donc déjà conformes pour les signaux. **Le Brief est le seul écran du parcours directeur qui écrit les signaux à l'ouverture.** Les journaux B2 et B3 sont écrits aussi par Pulse (P1) pour B2.

### 2.4 Écritures sur clic, pour mémoire (hors périmètre)

Brief : `carburant_sonde_alertes` update « Vu » (l.2361), `journal_decisions` insert (l.2379), `rappels` update (l.2386), `audits_caisse` update (l.2396). Pulse : prix du mois (l.4520). Cockpit : `journal_decisions` (l.1205), `rappels` (l.2435, l.2442), `audits_caisse` (l.2467). Ce sont des gestes de l'utilisateur, ils restent.

## 3. Quel déclencheur existant reprendre

Recherche faite dans le dépôt, résultat honnête : **rien n'existe qui puisse enregistrer les signaux sans nouveau privilège ni nouveau code.**

- **Travail planifié.** Il existe sept migrations qui planifient avec `cron.schedule` (par exemple `20261221100000_suivi_pages_consultees.sql` l.76, `20261222120000_controle_catalogue_base.sql` l.439), mais toutes sont des purges. Aucune n'appelle `risque_enregistrer_observations`. Et un travail planifié ne peut pas le faire seul : les candidats sont calculés en JavaScript (`nexus-risques-donnees.js` l.611 et suivantes), pas en SQL. Planifier l'enregistrement exigerait de porter le calcul des signaux en base, un chantier à part.
- **Clôture de quart.** `nexus_changer_de_quart` (`nexus-prise-de-poste.js` l.394) est un geste d'employé. La rpc `risque_enregistrer_observations` est réservée au manager et au gérant (`20261128150000_risques_rq_s0_ecriture_reservee.sql` l.58-60, erreur 42501 sinon) et refuse un autre site (l.62-64). L'y brancher donnerait un privilège d'écriture de signaux à l'employé : exactement ce que l'arbitrage interdit.
- **Validation d'une lecture.** Aucun point de validation de lecture ne déclenche aujourd'hui une qualification.
- **Pages qui qualifient déjà, sur ouverture, pour des managers :** `NEXUS-Carburants-Pilotage-v1.html` l.1758, `NEXUS-FDJ-Analyse-v1.html` l.1936, `NEXUS-Inventaire-Manager-v1.html` l.3875 (gelée, intouchable). Elles enregistrent donc déjà les signaux de leur domaine quand un manager les ouvre. Ce sont des écritures à l'ouverture, elles aussi : les reprendre comme « déclencheur » ne ferait que déplacer le défaut, et elles couvrent des domaines partiels.

**Conclusion à arbitrer.** Aucun déclencheur existant ne tient l'option A telle qu'écrite. Proposition, sans coder et sans nouveau privilège :

- **A1 (RETENUE par le gérant le 29/12).** Le Brief lit. L'enregistrement passe par un **geste explicite du manager ou du gérant** : un bouton « Mettre à jour les signaux » dans le Brief, qui appelle la même rpc, avec le même rôle (manager, gérant), le même contrôle de site. Aucun privilège nouveau, aucune migration. Et le Brief affiche la date du dernier enregistrement (section 4). Le déclencheur est « le directeur décide de rafraîchir », ce qui est cohérent avec « consulter ne modifie pas ».
- **A2 (ÉCARTÉE pour janvier).** Port du calcul en SQL et travail `pg_cron` : respecte la lettre de l'option A mais exige une migration, un nouveau privilège de travail planifié et une réécriture du moteur de risques.
- **Option B (rejetée par le gérant).** Garder l'écriture à l'ouverture, mais distincte et annoncée. Présentée pour mémoire : elle préserve le diagnostic à jour sans geste, au prix de l'écriture par consultation.

## 4. Ce que le Brief affiche tant que l'enregistrement n'a pas eu lieu

Le Brief assemble déjà sa première image à partir des signaux enregistrés (`NEXUS-Brief-v1.html` l.760 `chargerSignauxSite(nexusClient, SITE_ACTUEL, { statut: 'surveille' })`, l.1209 `assemblerBrief(signauxPersistes)`). Le code de lot supprime seulement la suite : l'appel l.841 et la re-livraison `brief.requalification` (l.1209-1212, l.2283-2285), qui rafraîchit l'écran avec le résultat recalculé.

- Le Brief montre les signaux enregistrés, chacun avec sa date : « Surveillé depuis » (`premiere_detection_le`) et « Dernière observation enregistrée » (`derniere_detection_le`).
- Un bandeau dit quand l'enregistrement a eu lieu. Aucun recalcul silencieux, aucune valeur « corrigée » à l'écran.
- Si l'enregistrement date de plus d'un jour de station : bandeau d'avertissement et, pour un manager ou un gérant, le bouton « Mettre à jour les signaux ». Pour un employé, aucun bouton et une phrase qui dit qui peut le faire.
- Si aucun signal n'est enregistré : message qui le dit, jamais un écran vide muet.
- Si la lecture échoue : le Brief n'affiche aucun signal et le dit, plutôt que d'en recalculer (principe « un état qui refuse de conclure doit le dire »).

Textes exacts (écriture naturelle, sans tiret cadratin, virgule décimale) :

| État | Texte |
|---|---|
| À jour | `Signaux enregistrés le 28/12/2026 à 06 h 10. Ouvrir le Brief ne les modifie pas.` |
| Ancien | `Derniers signaux enregistrés le 24/12/2026. Ils ne tiennent pas compte de ce qui s'est passé depuis.` |
| Ancien, employé | `Seul un manager ou le gérant peut mettre à jour les signaux.` |
| Aucun signal | `Aucun signal enregistré pour cette station pour l'instant.` |
| Lecture impossible | `Les signaux enregistrés n'ont pas pu être lus. Le Brief n'en affiche aucun plutôt que d'en recalculer.` |
| Après le clic | `Signaux mis à jour le 28/12/2026 à 10 h 42.` |
| Mise à jour en échec | `La mise à jour n'a pas abouti. Les signaux affichés sont ceux du 24/12/2026.` |
| Bouton | `Mettre à jour les signaux` |
| Bouton de relance | `Réessayer` |

**Définition d'« Ancien » (précision du gérant).** Un enregistrement est « Ancien » quand il date de plus d'un jour de station, compté dans le fuseau du site. Concrètement : on compare le jour de station de la date du plus récent signal au jour de station d'aujourd'hui, tous deux calculés dans le fuseau de la station par `nexusJourDansFuseau(instant, fuseau)` (`nexus-auth.js` l.997), avec le `FUSEAU_STATION` que le Brief lit déjà (`NEXUS-Brief-v1.html` l.594 et l.2427). Plus d'un jour d'écart entre ces deux jours de station = Ancien ; un jour d'écart ou moins = À jour. Jamais l'heure du navigateur, jamais l'UTC. Sans fuseau lisible, `nexusJourDansFuseau` rend `null` : le bandeau n'affirme alors ni « à jour » ni « ancien » (état qui refuse de conclure : il écrit la date seule, sans verdict). Cette règle est écrite dans le moteur du bandeau et testée avec une horloge et un fuseau injectés (section 5).

La date du bandeau est la plus récente `derniere_detection_le` des signaux lus. Un site sans signal n'a pas de date à afficher (message « Aucun signal enregistré »). Une table « date du dernier enregistrement » serait une migration : le gérant a répondu non pour janvier (Q3).

État intermédiaire **proposé, hors des textes acceptés** : pendant l'appel, le bouton est désactivé et dit « Mise à jour en cours… » (`aria-busy`). Il sert la preuve du double clic (section 5) ; le texte est à confirmer.

## 5. Comment le prouver

Banc à écrire dans le lot de code (listé, non écrit), sur le modèle de `test_risques_batching_nexus_risk_signals.js`, qui compte déjà les appels rpc d'un client simulé.

1. **Client simulé qui consigne toute écriture** : `from(t).insert/update/upsert/delete` et toute `rpc(nom)` hors liste blanche de lectures (`resultats_lire_courant`, `stock_releves_derniers`, `calculer_horaires_quart`, `import_cadence_etat`, `dates_courtes_prevention_pertes`, `poste_le_plus_frequent`, toutes `stable` ou lectures).
2. **Ouverture du Brief ET de Pulse avec ce client** : le nombre d'écritures émises est compté par table. À l'ouverture du Brief : **0** sur `nexus_risk_signals` (rpc `risque_enregistrer_observations`), **0** sur `journal_fraicheur_secteurs`, **0** sur `carburant_recommandation_journal`. À l'ouverture de Pulse : **0** sur `journal_fraicheur_secteurs` et `carburant_recommandation_journal`. Restent attendues, et listées dans le banc, les écritures que le gérant a laissées (Q4) : `pages_consultees` et `shifts` (fermeture des services). Le banc les nomme dans une liste blanche explicite, pour qu'une écriture nouvelle fasse rougir.
3. **Deux ouvertures successives** sur le même état : aucun signal, aucune `premiere_detection_le`, aucune `derniere_detection_le`, aucune `historique_transitions` ne bouge (comparaison profonde avant et après).
4. **Le bouton écrit UNE fois** : un clic de manager (ou de gérant) émet exactement un appel `risque_enregistrer_observations`, puis le bandeau affiche l'état « Après le clic ». Un employé n'a pas de bouton (aucun appel possible depuis l'écran).
5. **Un double clic ne fait qu'un appel** : deux clics rapprochés (le deuxième avant la fin du premier appel, simulé par une promesse en attente) émettent **un seul** appel. Le moteur du bandeau pose un verrou « en cours » qui désactive le bouton (`disabled`, `aria-busy`) jusqu'à la fin de l'appel, succès ou échec. Un nouveau clic après un échec est permis (« Réessayer »).
6. **Lecture de la source** : la page `NEXUS-Brief-v1.html` ne contient plus `qualifierEtEnregistrerRisquesPilote` à l'ouverture ni `requalification`, et le bouton appelle la rpc **uniquement** dans un gestionnaire de clic.
7. **Règle « Ancien »** : tests unitaires du moteur du bandeau avec une horloge et un fuseau injectés : 0 jour d'écart = À jour ; 1 jour = À jour ; 2 jours = Ancien ; passage de minuit dans le fuseau du site (même instant UTC, deux jours de station différents selon le fuseau) ; fuseau absent = pas de verdict. Aucun test ne lit l'horloge réelle.
8. **Mutants** (règle 12.10), un mutant par cas :
   - M1 : remettre l'appel `qualifierEtEnregistrerRisquesPilote` à l'ouverture du Brief (le banc rougit) ;
   - M2 : remettre `requalification` (rougit) ;
   - M3 : appeler la rpc dans le chargeur de signaux (rougit) ;
   - M4 : retirer le garde « clic » du bouton, donc écriture sans geste (rougit) ;
   - M5 : retirer le verrou « en cours » : un double clic émet deux appels (rougit) ;
   - M6 : remettre l'écriture du journal de fraîcheur à l'ouverture du Brief, puis de Pulse (rougit, un mutant chacun) ;
   - M7 : remettre l'écriture du journal de recommandation carburant à l'ouverture du Brief (rougit) ;
   - M8 : mettre `ecrire: false` par défaut aussi pour Carburants Pilotage (le test de non-régression « Pilotage écrit toujours » rougit) ;
   - M9 : compter « Ancien » à plus de deux jours, ou en UTC au lieu du fuseau du site (rougit).
9. **`ecrire: false`** : le paramètre est testé des deux côtés. Brief et Pulse passent `ecrire: false` et n'émettent aucune écriture ; Carburants Pilotage (appelant de `evaluerCommandeCarburantSite`, `NEXUS-Carburants-Pilotage-v1.html`) ne le passe pas et écrit comme aujourd'hui. Par défaut, la valeur reste « écrire » : un appelant que le lot n'a pas touché ne change pas de comportement.
10. **Épinglage de non-régression** : les tests existants qui épinglent l'absence d'écriture côté Pulse et Cockpit restent verts ; un test épingle l'absence de la qualification à l'ouverture du Brief, comme celui de Pulse.
11. **Navigateur** (recette par le rail, pas en local) : ouvrir le Brief deux fois, puis Pulse, relever les requêtes réseau, aucune écriture sur les tables listées.

Tout script modifié voit son `?v=` changé dans **toutes** les pages qui le chargent (`test_versions_scripts_20261121`) ; la CI éprouve l'arbre construit.

## 6. Aucun changement de règle de risque

Ni seuil, ni niveau, ni classification, ni action recommandée ne change. `qualifierEtEnregistrerRisquesPilote` n'est pas modifiée : elle n'est plus appelée à l'ouverture du Brief, elle reste appelée par Carburants Pilotage, FDJ Analyse et l'Inventaire Manager (gelé) et par le nouveau bouton. Les journaux B2 et B3 ne changent pas de contenu non plus : seul leur déclencheur change (paramètre `ecrire`). Une seule voix pour le calcul des signaux (Article 11).

## 7. Maquette

`docs/conception/maquettes/dir1-brief-lecture-seule-2026-12-28.html` (mise à jour le 29/12) : les sept états demandés (À jour, Ancien, Ancien employé, Aucun signal, Lecture impossible, Après le clic, Échec) plus l'état intermédiaire « Mise à jour en cours… » proposé en section 4, en Nuit et en Jour, à 390 et 1 280 px, valeurs fictives. Elle se limite à ce que l'écran change : un bandeau, un bouton. Mise en page des cartes existantes inchangée. Cible tactile de 44 px. Les mesures (44 px, contrastes, débordement) sont en section 10.

## 8. Questions : fermées par le gérant, et ce qui reste

**Fermées (arbitrage du gérant, 29/12, commentaire 8183060590) :**

- **Déclencheur : A1 retenue.** Le Brief lit. Bouton « Mettre à jour les signaux » réservé au manager et au gérant, dans le Brief, même rpc, même contrôle de rôle et de site. Aucun nouveau privilège, aucune migration. A2 écartée pour janvier.
- **Q1 : oui.** Brief ET Pulse n'écrivent plus les journaux B2 (fraîcheur) et B3 (recommandation carburant), via un paramètre `ecrire: false`. Carburants Pilotage garde l'écriture. (Le gérant écrit « Carburants Performance » ; la page du dépôt qui appelle ces fonctions est `NEXUS-Carburants-Pilotage-v1.html`. Je suppose que c'est la même : voir « Reste ».)
- **Q2 : dans le Brief.**
- **Q3 : non.** Pas de table « dernier enregistrement » en janvier. La date du plus récent signal suffit.
- **Q4 : laissées telles quelles et listées.** Notes de page consultée (B4, P2, C1) et fermeture des services obsolètes (B5, P3, C2) : le banc de la section 5 les nomme dans une liste blanche.
- **Q5 : dette notée, rien ne change.** Carburants Pilotage, FDJ Analyse et Inventaire Manager (gelé) qualifient encore à l'ouverture, hors parcours directeur.
- **Q6 : bandeau sans bouton pour l'employé** (état 3).
- **Textes de la section 4 : acceptés**, avec « Ancien » = plus d'un jour de station, compté dans le fuseau du site (écrit en section 4, testé en section 5).

**Reste ouvert (petit, à trancher au « go code ») :**

- **R1. Texte de l'état « en cours ».** « Mise à jour en cours… » est ma proposition, hors des textes acceptés. Recommandation : le garder, car sans lui le bouton désactivé est muet.
- **R2. Nom de la page carburants.** À confirmer que « Carburants Performance » du gérant est bien `NEXUS-Carburants-Pilotage-v1.html`. Si c'est une autre page, elle est à relire avant de poser `ecrire` (un appelant oublié garde l'écriture par défaut, donc rien ne casse, mais il resterait un écrivain à l'ouverture).
- **R3. Moment du rafraîchissement du Brief après le clic.** Recommandation : relire les signaux enregistrés après l'appel (une lecture) et afficher ce qui est en base, pas le résultat calculé en mémoire.

## 9. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt (fichier et ligne ci-dessus, relus au `13edc267`)** : `nexusJourDansFuseau` et `FUSEAU_STATION` du Brief (pour la règle « Ancien ») ; les lignes d'appel de B2 et B3 ; l'appel de qualification l.841 du Brief et son écriture l.902 ; les écritures de journaux B2 et B3 ; la note de page consultée ; l'absence de qualification dans Pulse et Cockpit ; la restriction manager et gérant de la rpc ; l'absence de travail planifié qui qualifie ; `import_cadence_etat` en lecture seule.

**DÉCLARÉ, que seule la base peut contredire** (requêtes de structure en lecture seule, à passer par Guardian, `pg_catalog` uniquement) :

```sql
-- la rpc est-elle bien réservée, et en SECURITY ?
select p.proname, p.prosecdef, pg_get_userdef_acl(p.oid) is not null as acl
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'risque_enregistrer_observations';

-- aucun travail planifié ne la cite
select jobname, command from cron.job where command ilike '%risque_enregistrer%';

-- aucun déclencheur ne la cite
select tgname, tgrelid::regclass from pg_trigger
where not tgisinternal and pg_get_triggerdef(oid) ilike '%risque_enregistrer%';
```

**Ce que je n'ai pas pu prouver** : (a) que la base de Production porte exactement ce que les migrations du dépôt décrivent pour cette rpc (aucune lecture de base) ; (b) le comportement réseau réel du Cockpit au retour d'onglet (C4 est lu au code, pas mesuré), à mesurer avec le banc du lot de code ; (c) qu'aucun autre module chargé par le Brief n'écrit à l'ouverture : la liste vient d'un balayage de `.from(...).insert/update/upsert` et `rpc(...)` des trois pages et des scripts qu'elles chargent, un appel construit dynamiquement m'aurait échappé ; (d) que l'ajout de `ecrire: false` suffit à couper B2 et B3 : j'ai lu les appels (`nexus-brief-donnees.js` l.375 et l.605 pour B2, `nexus-carburant-commande-donnees-core.js` l.855 pour B3), pas exécuté ; B2 est lancé sans `await` en « best-effort », donc le banc devra attendre la fin des promesses en vol avant de compter ; (e) que la règle « Ancien » se comporte comme prévu au changement d'heure : `nexusJourDansFuseau` utilise `Intl.DateTimeFormat`, je n'ai pas testé les nuits de changement d'heure ; (f) le rendu réel du bandeau dans la vraie page : la maquette est un fichier statique avec des polices de repli, sans lecteur d'écran ni téléphone.

## 10. Mesures de la maquette (Playwright, Chromium sans écran)

| Critère | Résultat |
| --- | --- |
| États présentés | 8 par cadre (les sept demandés plus « en cours »), 4 cadres : 390 et 1 280 px, Nuit et Jour |
| Cibles tactiles | Tous les boutons (Mettre à jour les signaux, Réessayer, Mise à jour en cours) : 44 px au minimum en largeur et en hauteur, dans les 4 cadres |
| Contraste minimal | Nuit 4,52 (badge « Confirmé », limite 4,5 tenue de peu) ; Jour 6,73 |
| Police minimale | Bandeau et cartes : 11 px et plus. Le seul texte de 10 px est l'étiquette du cadre de la maquette (« BRIEF DE LA STATION A (FICTIVE) »), qui n'existe pas dans la page |
| Débordement horizontal | Aucun, dans les 4 cadres |

Le contraste Nuit du badge « Confirmé » (4,52) est celui de la maquette de la veille, composant existant du Brief, non modifié par ce lot.
