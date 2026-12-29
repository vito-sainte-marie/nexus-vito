# DIR-1 : « Le Brief ne modifie pas le diagnostic », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-1 du plan « Direction d'exploitation ». Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant.

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel et la Constitution lus dans le dépôt, sans ce skill.

Les références de ligne ont été relues sur `origin/production` au `13edc267` (branche fusionnée avec `origin/production` avant cette révision), pas de mémoire. Toutes les valeurs de la maquette sont fictives (« Station A (fictive) »).

**Révision 2 du 29/12/2026** (commentaire 8183703313, arbitrage du gérant) : le bandeau ne date plus l'état des signaux d'après le plus récent ; le « Ancien » se juge par carte ; « Signaux mis à jour » n'est annoncé qu'après relecture réussie des observations enregistrées (sections 4 et 5, R3 tranché).

**Révision 1 du 29/12/2026** : la fiche intègre la revue de Guardian et les arbitrages du gérant (commentaire 8183060590). Résumé : A1 retenue (le Brief lit, bouton réservé au manager et au gérant) ; A2 écartée ; Q1 oui ; Q2 dans le Brief ; Q3 non ; Q4 laissées et listées ; Q5 dette notée ; Q6 bandeau sans bouton. Textes de la section 4 acceptés, avec la précision sur « Ancien ». Aucun code, toujours.

Arbitrage du gérant : **option A**. Le Brief est en lecture seule à l'ouverture. L'enregistrement des observations quitte l'ouverture de page et passe par un déclencheur métier ou un travail planifié existant, sans nouveau privilège. Le gérant a ensuite retenu **A1** (section 3) : le Brief lit, et un geste explicite du manager ou du gérant enregistre.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le directeur (gérant, manager) qui ouvre le Brief pour lire un diagnostic. Pas l'employé de quart.
2. **Problème** : ouvrir le Brief fait calculer puis enregistrer les signaux de risque. Le diagnostic change donc parce qu'on le regarde, et la date de dernière observation avance à chaque ouverture.
3. **Règle** : consulter ne modifie rien de ce qui sert à décider (signaux, dates de détection, historique de transitions).
4. **Ce que l'écran dit** : les signaux déjà enregistrés, chacun avec sa propre date d'observation, un bandeau qui dit seulement quand la dernière observation a été enregistrée, et un « Ancien » sur chaque carte concernée. Jamais un recalcul silencieux, jamais une date globale qui fasse passer un vieux signal pour récent.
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

**Ce que dit la donnée (VÉRIFIÉ, `nexus-risques-donnees.js`).** `derniere_detection_le` (timestamptz, `20260812123535_nexus_risk_signals.sql` l.64) est réécrite à `maintenant` pour chaque signal présent dans un cycle d'enregistrement (`construireLigneSignal`, l.202), y compris pour les signaux « mesure absente » d'un domaine évalué (l.887 à 899). Mais un cycle n'évalue que les domaines pour lesquels la page a fourni des données (`domainesEvalues`, l.765 à 770). Un domaine non évalué garde sa date. Conséquence : le signal le plus récent peut dater d'aujourd'hui (une caisse revue) pendant qu'un autre, la marge, date d'il y a une semaine. **Une date globale tirée du signal le plus récent ferait donc passer la marge pour vérifiée aujourd'hui.** C'est le défaut que la révision 2 écarte.

Règles d'affichage :

- Chaque carte garde sa date : « Surveillé depuis » (`premiere_detection_le`) et « Dernière observation enregistrée » (`derniere_detection_le`, avec l'heure).
- Le bandeau dit un fait, pas un verdict : « Dernière observation enregistrée le 28/12 à 06 h 10. » C'est la date et l'heure de la dernière observation enregistrée, tous signaux confondus. Il ne dit jamais « à jour » ni « les signaux sont à jour ».
- **Le « Ancien » est un jugement par carte.** Un signal est « Ancien » quand sa propre `derniere_detection_le` date de plus d'un jour de station, compté dans le fuseau du site : on compare le jour de station de cette date au jour de station d'aujourd'hui, tous deux calculés par `nexusJourDansFuseau(instant, fuseau)` (`nexus-auth.js` l.997) avec le `FUSEAU_STATION` que le Brief lit déjà (`NEXUS-Brief-v1.html` l.594 et l.2427). Plus d'un jour d'écart = Ancien ; un jour ou moins = pas Ancien. Jamais l'heure du navigateur, jamais l'UTC. Sans fuseau lisible (`nexusJourDansFuseau` rend `null`), aucune carte n'est marquée et le bandeau ne conclut pas.
- La carte « Ancien » le dit **sur elle-même** : une pastille « Ancien » et la phrase « Pas observé depuis le 21/12. »
- Pour un manager ou un gérant, le bouton « Mettre à jour les signaux » apparaît dans le bandeau dès qu'au moins une carte est « Ancien », ou qu'il n'y a aucun signal, ou après un échec. Pour un employé, aucun bouton et une phrase qui dit qui peut le faire.
- Si aucun signal n'est enregistré : message qui le dit, jamais un écran vide muet.
- Si la lecture échoue : le Brief n'affiche aucun signal et le dit, plutôt que d'en recalculer.
- **Succès annoncé seulement après relecture.** « Signaux mis à jour le … » s'affiche si, et seulement si, (1) l'appel `risque_enregistrer_observations` a réussi, (2) le Brief a relu les observations enregistrées, (3) cette relecture n'est pas vide et n'est pas en erreur, et (4) sa dernière observation est postérieure au début du clic. La date et l'heure du message sont celles lues dans la relecture, jamais l'horloge de l'appareil. Dans tous les autres cas, état Échec, avec ses deux variantes (appel en échec ; appel réussi mais relecture vide, en erreur ou sans observation plus récente).

Textes exacts (écriture naturelle, sans tiret cadratin, virgule décimale). Les neuf messages ont été revus pour la révision 2 :

| # | État | Texte |
|---|---|---|
| 1 | Bandeau, signaux présents | `Dernière observation enregistrée le 28/12 à 06 h 10. Ouvrir le Brief ne modifie pas les signaux.` |
| 2 | Bandeau, au moins une carte Ancien, manager ou gérant | `Dernière observation enregistrée le 28/12 à 06 h 10. Au moins un signal est ancien : voir sa carte.` puis le bouton |
| 3 | Idem, employé | `Seul un manager ou le gérant peut mettre à jour les signaux.` (même bandeau que 2, sans bouton) |
| 4 | Carte « Ancien » | pastille `Ancien` et `Pas observé depuis le 21/12.` |
| 5 | Aucun signal | `Aucun signal enregistré pour cette station pour l'instant.` |
| 6 | Lecture impossible | `Les signaux enregistrés n'ont pas pu être lus. Le Brief n'en affiche aucun plutôt que d'en recalculer.` |
| 7 | En cours (accepté) | `Mise à jour en cours…` |
| 8 | Succès, après relecture | `Signaux mis à jour le 28/12 à 10 h 42.` |
| 9a | Échec, appel en erreur | `La mise à jour n'a pas abouti. La dernière observation enregistrée date du 24/12 à 06 h 10.` |
| 9b | Échec, appel réussi mais relecture vide, en erreur ou sans observation plus récente | `La mise à jour n'a pas pu être confirmée : les signaux enregistrés n'ont pas été relus. Réessayez.` |
| | Boutons | `Mettre à jour les signaux`, `Réessayer` |

Le message 9b est ma rédaction (le gérant a demandé l'état Échec, pas son texte) : voir R4. Réessayer est sans risque : l'écriture est un upsert idempotent sur `site_id,cle_signal` (B1, section 2.1).

Une table « date du dernier enregistrement » serait une migration : le gérant a répondu non pour janvier (Q3). Le bandeau tire donc sa date des signaux eux-mêmes, avec les limites ci-dessus, d'où le libellé « dernière observation enregistrée » et le verdict déplacé sur chaque carte.

## 5. Comment le prouver

Banc à écrire dans le lot de code (listé, non écrit), sur le modèle de `test_risques_batching_nexus_risk_signals.js`, qui compte déjà les appels rpc d'un client simulé.

1. **Client simulé qui consigne toute écriture** : `from(t).insert/update/upsert/delete` et toute `rpc(nom)` hors liste blanche de lectures (`resultats_lire_courant`, `stock_releves_derniers`, `calculer_horaires_quart`, `import_cadence_etat`, `dates_courtes_prevention_pertes`, `poste_le_plus_frequent`, toutes `stable` ou lectures).
2. **Ouverture du Brief ET de Pulse avec ce client** : le nombre d'écritures émises est compté par table. À l'ouverture du Brief : **0** sur `nexus_risk_signals` (rpc `risque_enregistrer_observations`), **0** sur `journal_fraicheur_secteurs`, **0** sur `carburant_recommandation_journal`. À l'ouverture de Pulse : **0** sur `journal_fraicheur_secteurs` et `carburant_recommandation_journal`. Restent attendues, et listées dans le banc, les écritures que le gérant a laissées (Q4) : `pages_consultees` et `shifts` (fermeture des services). Le banc les nomme dans une liste blanche explicite, pour qu'une écriture nouvelle fasse rougir.
3. **Deux ouvertures successives** sur le même état : aucun signal, aucune `premiere_detection_le`, aucune `derniere_detection_le`, aucune `historique_transitions` ne bouge (comparaison profonde avant et après).
4. **Le bouton écrit UNE fois** : un clic de manager (ou de gérant) émet exactement un appel `risque_enregistrer_observations`, puis le bandeau affiche l'état « Après le clic ». Un employé n'a pas de bouton (aucun appel possible depuis l'écran).
5. **Un double clic ne fait qu'un appel** : deux clics rapprochés (le deuxième avant la fin du premier appel, simulé par une promesse en attente) émettent **un seul** appel. Le moteur du bandeau pose un verrou « en cours » qui désactive le bouton (`disabled`, `aria-busy`) jusqu'à la fin de l'appel, succès ou échec. Un nouveau clic après un échec est permis (« Réessayer »).
6. **Lecture de la source** : la page `NEXUS-Brief-v1.html` ne contient plus `qualifierEtEnregistrerRisquesPilote` à l'ouverture ni `requalification`, et le bouton appelle la rpc **uniquement** dans un gestionnaire de clic.
7. **Règle « Ancien », par carte** : tests unitaires du moteur du bandeau avec une horloge et un fuseau injectés, sur des signaux de dates différentes. 0 jour d'écart = pas Ancien ; 1 jour = pas Ancien ; 2 jours = Ancien ; passage de minuit dans le fuseau du site (même instant UTC, deux jours de station différents selon le fuseau) ; fuseau absent = aucune carte marquée et pas de verdict. Cas clé de la révision 2 : un signal observé aujourd'hui et un signal observé il y a sept jours : **la carte de sept jours est « Ancien », celle d'aujourd'hui ne l'est pas, et le texte du bandeau est la date et l'heure de la plus récente sans le mot « à jour »**. Aucun test ne lit l'horloge réelle.
7b. **Texte du bandeau** : « Dernière observation enregistrée le 28/12 à 06 h 10. » est formaté dans le fuseau du site (même instant, deux fuseaux, deux textes) ; aucune occurrence de « à jour » dans le bandeau.
7c. **Succès seulement après relecture** : (i) appel réussi, relecture réussie avec observation postérieure au clic : message 8 ; (ii) **appel réussi mais relecture vide : pas d'annonce de succès**, état 9b ; (iii) **appel réussi mais relecture en erreur : pas d'annonce de succès**, état 9b ; (iv) appel réussi, relecture sans observation postérieure au début du clic : état 9b ; (v) appel en erreur : état 9a, la relecture n'est pas tentée. L'horloge du clic et la relecture sont simulées.
8. **Mutants** (règle 12.10), un mutant par cas :
   - M1 : remettre l'appel `qualifierEtEnregistrerRisquesPilote` à l'ouverture du Brief (le banc rougit) ;
   - M2 : remettre `requalification` (rougit) ;
   - M3 : appeler la rpc dans le chargeur de signaux (rougit) ;
   - M4 : retirer le garde « clic » du bouton, donc écriture sans geste (rougit) ;
   - M5 : retirer le verrou « en cours » : un double clic émet deux appels (rougit) ;
   - M6 : remettre l'écriture du journal de fraîcheur à l'ouverture du Brief, puis de Pulse (rougit, un mutant chacun) ;
   - M7 : remettre l'écriture du journal de recommandation carburant à l'ouverture du Brief (rougit) ;
   - M8 : mettre `ecrire: false` par défaut aussi pour Carburants Pilotage (le test de non-régression « Pilotage écrit toujours » rougit) ;
   - M9 : compter « Ancien » à plus de deux jours, ou en UTC au lieu du fuseau du site (rougit) ;
   - M10 : juger « Ancien » d'après le signal le plus récent (verdict global au lieu de par carte) : le cas « aujourd'hui et il y a sept jours » rougit ;
   - M11 : annoncer le succès dès que l'appel réussit, sans relecture (7c ii, iii et iv rougissent) ;
   - M12 : accepter une relecture vide comme un succès (7c ii rougit) ;
   - M13 : accepter une relecture en erreur comme un succès (7c iii rougit) ;
   - M14 : afficher l'heure de l'appareil dans le message de succès au lieu de celle de la relecture (rougit) ;
   - M15 : écrire « à jour » dans le bandeau (rougit).
9. **`ecrire: false`** : le paramètre est testé des deux côtés. Brief et Pulse passent `ecrire: false` et n'émettent aucune écriture ; Carburants Pilotage (appelant de `evaluerCommandeCarburantSite`, `NEXUS-Carburants-Pilotage-v1.html`) ne le passe pas et écrit comme aujourd'hui. Par défaut, la valeur reste « écrire » : un appelant que le lot n'a pas touché ne change pas de comportement.
10. **Épinglage de non-régression** : les tests existants qui épinglent l'absence d'écriture côté Pulse et Cockpit restent verts ; un test épingle l'absence de la qualification à l'ouverture du Brief, comme celui de Pulse.
11. **Navigateur** (recette par le rail, pas en local) : ouvrir le Brief deux fois, puis Pulse, relever les requêtes réseau, aucune écriture sur les tables listées.

Tout script modifié voit son `?v=` changé dans **toutes** les pages qui le chargent (`test_versions_scripts_20261121`) ; la CI éprouve l'arbre construit.

## 6. Aucun changement de règle de risque

Ni seuil, ni niveau, ni classification, ni action recommandée ne change. `qualifierEtEnregistrerRisquesPilote` n'est pas modifiée : elle n'est plus appelée à l'ouverture du Brief, elle reste appelée par Carburants Pilotage, FDJ Analyse et l'Inventaire Manager (gelé) et par le nouveau bouton. Les journaux B2 et B3 ne changent pas de contenu non plus : seul leur déclencheur change (paramètre `ecrire`). Une seule voix pour le calcul des signaux (Article 11).

## 7. Maquette

`docs/conception/maquettes/dir1-brief-lecture-seule-2026-12-28.html` (révision 2 du 29/12) : neuf états. 1 signaux présents, aucun ancien ; 2 une carte Ancien, manager ou gérant ; 3 idem, employé ; 4 aucun signal ; 5 lecture impossible ; 6 pendant l'appel ; 7 succès, après appel et relecture ; 8 échec, appel en erreur ; 9 échec, appel réussi mais relecture vide ou en erreur. En Nuit et en Jour, à 390 et 1 280 px, valeurs fictives. Elle se limite à ce que l'écran change : un bandeau, une pastille et une phrase sur la carte Ancien, un bouton. Mise en page des cartes existantes inchangée. Cible tactile de 44 px. Mesures en section 10.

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

**Fermées par la revue de Guardian (commentaire 8183703313) :**

- Le principe de la mise à jour manuelle, le bouton réservé au manager et au gérant : validés.
- **R1** : « Mise à jour en cours… » accepté.
- **R2** : vérifié par Guardian, `NEXUS-Carburants-Pilotage-v1.html` est Carburants Performance.
- **R3** : tranché, la relecture en base est obligatoire avant d'annoncer un succès (section 4 et test 7c).

**Reste ouvert (petit, à trancher au « go code ») :**

- **R4. Texte de l'état Échec, variante 9b.** « La mise à jour n'a pas pu être confirmée : les signaux enregistrés n'ont pas été relus. Réessayez. » est ma rédaction. Recommandation : le garder.
- **R5. Seconde phrase du bandeau.** « Ouvrir le Brief ne modifie pas les signaux. » rassure sur le principe du lot ; elle n'était pas dans le texte demandé (« Dernière observation enregistrée le 28/12 à 06 h 10. »). Recommandation : la garder, sinon le bandeau est muet sur ce qui a changé. Facile à retirer.
- **R6. Bouton toujours visible ou seulement utile.** Je l'affiche quand une carte est Ancien, qu'il n'y a aucun signal, ou après un échec. Un manager devant des cartes toutes récentes n'a pas de bouton. Recommandation : garder, la mise à jour reste possible dès que le moindre signal vieillit d'un jour de station.
- **R7. Libellé de la pastille et de la phrase « Ancien ».** « Ancien » et « Pas observé depuis le 21/12. » sont mes textes de carte, à valider.

## 9. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt (fichier et ligne ci-dessus, relus au `13edc267`)** : `derniere_detection_le` réécrite à chaque cycle pour tout candidat, y compris « mesure absente » (l.202, l.887 à 899), type timestamptz donc heure disponible ; domaines évalués par cycle (l.765 à 770) ; `nexusJourDansFuseau` et `FUSEAU_STATION` du Brief (pour la règle « Ancien ») ; les lignes d'appel de B2 et B3 ; l'appel de qualification l.841 du Brief et son écriture l.902 ; les écritures de journaux B2 et B3 ; la note de page consultée ; l'absence de qualification dans Pulse et Cockpit ; la restriction manager et gérant de la rpc ; l'absence de travail planifié qui qualifie ; `import_cadence_etat` en lecture seule.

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

**Ce que je n'ai pas pu prouver** : (a) que la base de Production porte exactement ce que les migrations du dépôt décrivent pour cette rpc (aucune lecture de base) ; (b) le comportement réseau réel du Cockpit au retour d'onglet (C4 est lu au code, pas mesuré), à mesurer avec le banc du lot de code ; (c) qu'aucun autre module chargé par le Brief n'écrit à l'ouverture : la liste vient d'un balayage de `.from(...).insert/update/upsert` et `rpc(...)` des trois pages et des scripts qu'elles chargent, un appel construit dynamiquement m'aurait échappé ; (d) que l'ajout de `ecrire: false` suffit à couper B2 et B3 : j'ai lu les appels (`nexus-brief-donnees.js` l.375 et l.605 pour B2, `nexus-carburant-commande-donnees-core.js` l.855 pour B3), pas exécuté ; B2 est lancé sans `await` en « best-effort », donc le banc devra attendre la fin des promesses en vol avant de compter ; (e) que la règle « Ancien » se comporte comme prévu au changement d'heure : `nexusJourDansFuseau` utilise `Intl.DateTimeFormat`, je n'ai pas testé les nuits de changement d'heure ; (f) le rendu réel du bandeau dans la vraie page : la maquette est un fichier statique avec des polices de repli, sans lecteur d'écran ni téléphone ; (g) quels domaines un cycle d'enregistrement évalue en pratique à chaque ouverture de Pilotage, FDJ Analyse ou Inventaire : `domainesEvalues` dépend des données fournies par la page (l.765 à 770), donc l'écart réel entre cartes d'un même site n'est pas mesuré, seulement prouvé possible par le code ; (h) la relecture « postérieure au début du clic » suppose que l'horodatage de base et l'horloge de l'appareil soient assez proches pour comparer : la comparaison est faite sur l'horodatage de la relecture avec une marge, à fixer au « go code » (aucune mesure d'écart d'horloge n'a été faite).

## 10. Mesures de la maquette (Playwright, Chromium sans écran)

| Critère | Résultat |
| --- | --- |
| États présentés | 9 par cadre, 4 cadres : 390 et 1 280 px, Nuit et Jour |
| Cibles tactiles | Tous les boutons (Mettre à jour les signaux, Réessayer, Mise à jour en cours), pastille Ancien non cliquable exclue : 44 px au minimum en largeur et en hauteur, dans les 4 cadres |
| Contraste minimal | Nuit 4,52 (badge « Confirmé », limite 4,5 tenue de peu) ; Jour 6,73 |
| Police minimale | Bandeau et cartes : 11 px et plus. Le seul texte de 10 px est l'étiquette du cadre de la maquette (« BRIEF DE LA STATION A (FICTIVE) »), qui n'existe pas dans la page |
| Débordement horizontal | Aucun, dans les 4 cadres |

Le contraste Nuit du badge « Confirmé » (4,52) est celui de la maquette de la veille, composant existant du Brief, non modifié par ce lot.
