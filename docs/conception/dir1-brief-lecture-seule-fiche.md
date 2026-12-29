# DIR-1 : « Le Brief ne modifie pas le diagnostic », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-1 du plan « Direction d'exploitation ». Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant.

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel et la Constitution lus dans le dépôt, sans ce skill.

Les références de ligne sont relues sur la copie de travail de `origin/production` au `ea09360a`, pas de mémoire. Toutes les valeurs de la maquette sont fictives (« Station A (fictive) »).

Arbitrage du gérant : **option A**. Le Brief est en lecture seule à l'ouverture. L'enregistrement des observations quitte l'ouverture de page et passe par un déclencheur métier ou un travail planifié existant, sans nouveau privilège.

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
| B1 | Qualification des risques : rpc `risque_enregistrer_observations` (upsert idempotent dans `nexus_risk_signals` sur `site_id,cle_signal`) | `NEXUS-Brief-v1.html` l.841 `const qualificationPromise = NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(...)`, écriture réelle `nexus-risques-donnees.js` l.902 `enregistrerObservationsEnLot(client, siteId, candidats)` puis l.248 rpc | **Oui** : `derniere_detection_le`, `recurrence_count`, niveau, historique (l.176-206) |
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

- **A1 (recommandée).** Le Brief lit. L'enregistrement passe par un **geste explicite du manager ou du gérant** : un bouton « Mettre à jour les signaux » dans le Brief, qui appelle la même rpc, avec le même rôle (manager, gérant), le même contrôle de site. Aucun privilège nouveau, aucune migration. Et le Brief affiche la date du dernier enregistrement (section 4). Le déclencheur est « le directeur décide de rafraîchir », ce qui est cohérent avec « consulter ne modifie pas ».
- **A2.** Port du calcul en SQL et travail `pg_cron` : respecte la lettre de l'option A mais exige une migration, un nouveau privilège de travail planifié et une réécriture du moteur de risques. Non recommandé pour janvier.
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

La date du bandeau est la plus récente `derniere_detection_le` des signaux lus. Réserve : tant qu'aucune table ne porte « date du dernier enregistrement » indépendante des signaux, un site sans signal n'a pas de date à afficher (message « Aucun signal enregistré »). Une table de dernier enregistrement serait une migration, donc hors périmètre sans arbitrage (question Q3).

## 5. Comment le prouver

Banc à écrire dans le lot de code (listé, non écrit), sur le modèle de `test_risques_batching_nexus_risk_signals.js`, qui compte déjà les appels rpc d'un client simulé.

1. **Client simulé qui consigne toute écriture** : `from(t).insert/update/upsert/delete` et toute `rpc(nom)` hors liste blanche de lectures (`resultats_lire_courant`, `stock_releves_derniers`, `calculer_horaires_quart`, `import_cadence_etat`, `dates_courtes_prevention_pertes`, `poste_le_plus_frequent`, toutes `stable` ou lectures).
2. **Ouverture du Brief avec ce client** : le nombre d'écritures sur `nexus_risk_signals` (donc rpc `risque_enregistrer_observations`) doit être **0**.
3. **Deux ouvertures successives** sur le même état : aucun signal, aucune `premiere_detection_le`, aucune `derniere_detection_le`, aucune `historique_transitions` ne bouge (comparaison profonde avant et après).
4. **Lecture de la source** : la page `NEXUS-Brief-v1.html` ne contient plus `qualifierEtEnregistrerRisquesPilote` ni `requalification`, et le bouton appelle la rpc **uniquement** dans un gestionnaire de clic.
5. **Mutants** (règle 12.10), au moins quatre :
   - M1 : remettre l'appel `qualifierEtEnregistrerRisquesPilote` à l'ouverture (le banc doit rougir) ;
   - M2 : remettre `requalification` (rougir) ;
   - M3 : appeler la rpc dans le chargeur de signaux (rougir) ;
   - M4 : retirer le garde « clic » du bouton, donc écriture sans geste (rougir).
6. **Journaux B2 et B3** (si Q1 est tranchée « oui ») : même client simulé, zéro écriture sur `journal_fraicheur_secteurs` et `carburant_recommandation_journal` à l'ouverture du Brief et de Pulse ; mutants qui les remettent.
7. **Épinglage de non-régression** : les tests existants qui épinglent l'absence d'écriture côté Pulse et Cockpit restent verts ; un test épingle l'absence de la qualification dans le Brief, comme celui de Pulse.
8. **Navigateur** (recette par le rail, pas en local) : ouvrir le Brief deux fois, relever les requêtes réseau, aucune écriture sur les tables listées.

Tout script modifié voit son `?v=` changé dans **toutes** les pages qui le chargent (`test_versions_scripts_20261121`) ; la CI éprouve l'arbre construit.

## 6. Aucun changement de règle de risque

Ni seuil, ni niveau, ni classification, ni action recommandée ne change. `qualifierEtEnregistrerRisquesPilote` n'est pas modifiée : elle n'est plus appelée à l'ouverture du Brief, elle reste appelée par Carburants Pilotage, FDJ Analyse et l'Inventaire Manager (gelé) et par le nouveau bouton. Une seule voix pour le calcul des signaux (Article 11).

## 7. Maquette

`docs/conception/maquettes/dir1-brief-lecture-seule-2026-12-28.html` : sept états du bandeau et des cartes de signal, en Jour et Nuit, à 390 et 1 280 px, valeurs fictives. Elle se limite à ce que l'écran change : un bandeau, un bouton. Mise en page des cartes existantes inchangée. Cible tactile de 44 px.

## 8. Arbitrages restants, avec recommandation

- **Q1. Les journaux B2 et B3 suivent-ils la même règle ?** Ils sont écrits à l'ouverture par le Brief (et B2 par Pulse), et font avancer des dates de repli ou un historique de recommandations. Recommandation : **oui**, même règle, car « depuis quand » et « historique » sont du diagnostic. Moyen : un paramètre `ecrire: false` pour le Brief et Pulse, Carburants Pilotage garde l'écriture. Sinon le Brief serait « lecture seule » en trompe-l'œil.
- **Q2. Le geste d'enregistrement vit où ?** Recommandation A1 : un bouton dans le Brief, manager et gérant seulement. Alternative : un seul bouton dans le Cockpit, qui lit déjà les signaux. Le Brief est la bonne place : c'est lui qui annonce « signaux à mettre à jour ».
- **Q3. Faut-il une date « dernier enregistrement » indépendante des signaux ?** Recommandation : pas pour janvier. La date du plus récent signal suffit ; un site sans signal affiche « Aucun signal enregistré ».
- **Q4. Notes de page consultée (B4, P2, C1) et fermeture des services obsolètes (B5, P3, C2).** Ce sont des écritures à l'ouverture, mais pas des écritures de diagnostic. Recommandation : **les laisser**, elles ont leurs propres arbitrages (A9 de #684 ; décision du 16/09). Elles sont listées pour que rien ne soit caché.
- **Q5. Les trois pages qui qualifient à l'ouverture (Pilotage, FDJ Analyse, Inventaire Manager gelée)** : hors parcours directeur, et l'Inventaire Manager est gelé. Recommandation : ne rien changer maintenant, noter la dette ; si la vue directeur ouvre ensuite ces pages, ses signaux de domaine peuvent encore avancer.
- **Q6. Employé qui ouvre le Brief.** La rpc lui répond déjà 42501 en silence aujourd'hui. Recommandation : bandeau de lecture sans bouton (état 3 de la maquette).

## 9. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt (fichier et ligne ci-dessus)** : l'appel de qualification l.841 du Brief et son écriture l.902 ; les écritures de journaux B2 et B3 ; la note de page consultée ; l'absence de qualification dans Pulse et Cockpit ; la restriction manager et gérant de la rpc ; l'absence de travail planifié qui qualifie ; `import_cadence_etat` en lecture seule.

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

**Ce que je n'ai pas pu prouver** : (a) que la base de Production porte exactement ce que les migrations du dépôt décrivent pour cette rpc (aucune lecture de base) ; (b) le comportement réseau réel du Cockpit au retour d'onglet (C4 est lu au code, pas mesuré), à mesurer avec le banc du lot de code ; (c) qu'aucun autre module chargé par le Brief n'écrit à l'ouverture : la liste vient d'un balayage de `.from(...).insert/update/upsert` et `rpc(...)` des trois pages et des scripts qu'elles chargent, un appel construit dynamiquement m'aurait échappé.
