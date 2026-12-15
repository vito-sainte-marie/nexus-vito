# Fiche de dédoublonnage : signal Caisse et plan d'audit

**Demande** : request-42, reprise après les arbitrages du gérant (request-45). **Branche** : `claude/cockpit-b3-fiche-dedoublonnage`.
**Nature** : document seul. Pas de code, pas de migration, pas de lecture de Production, pas de modification du moteur.
**Sources** : arbitrages définitifs du gérant sur cette fiche (D1 à D3 de la fiche 2, relayés par Guardian dans le commentaire 7738290087) ; arbitrages D5 et constat de Production antérieurs (7735793845 et 7735736071, comptes seulement) ; fiche B3 (#615, §4 famille A, §5.7, B3-5, points 8.7 et 8.8) ; lot moteur des dépendances (#613) ; fiche de migration de la vue (#618) ; fiche des droits de validation (#623).

Toutes les lignes citées renvoient à `origin/production` (`dbd88a3b`).

**Ce que change cette version.** Le gérant a tranché (7738290087). Le §A ci-dessous en donne la traduction et **prime** sur les propositions des §4, §6 et §9, qui restent comme trace de l'instruction. En bref :

- le **regroupement visuel « Audits du quart »** (l'ancienne option (e)) est retenu, dans le Cockpit **et** le Brief ;
- le masquage du Brief est **supprimé** ;
- l'enrichissement du moteur Risques (l'ancienne option d1) devient un **lot moteur séparé**, déjà inscrit en file d'attente du Handoff ; rien n'est fait ici ;
- l'ordre de livraison suit les **six étapes** de D3 (§A.4).

---

## A. Arbitrages du gérant (7738290087) et traduction

### A.1 Principe

Un seul calcul, une seule voix. La **constatation** d'un écart (l'audit), sa **justification**, sa **validation** par une personne habilitée, la **résolution** du risque et la **régularisation** financière sont distinctes (fiche #618 §0). Le signal du moteur est une **analyse** d'un motif ; un audit est une **constatation**. Le regroupement ne fait pas de l'un la preuve de l'autre.

### A.2 D1, regroupement immédiat : « Audits du quart »

**Règle d'affichage, Cockpit et Brief.**

1. **Aucun audit n'est masqué parce qu'un signal existe.** Le filtre `NEXUS-Brief-v1.html:1041-1043` est supprimé. Tout audit à traiter rendu par `v_caisse_ecart_a_traiter` est affiché.
2. **Regroupement par quart.** Quand un signal caisse qualifié existe pour un quart, les audits à traiter de ce quart s'affichent **dans un même bloc**, sous un intitulé neutre : **« Audits du quart »**. Chaque audit garde sa propre ligne, avec :
   - sa **date** ;
   - son **montant** (le montant dominant de la vue, au format de l'écran) ;
   - son **état de traitement** : « à valider », « côté piste validé, côté boutique à traiter », « nouvelle validation requise », « à examiner » (colonnes `etat_piste` et `etat_boutique` de #618, P8) ;
   - son lien vers Verify.
3. **Formulation neutre.** Le bloc ne dit ni « preuves du signal », ni « à l'origine de », ni « causes ». Il dit « Audits du quart *N* ». Un audit peut appartenir au même quart sans avoir fondé le signal (§1, §2.3), et la base ne le sait pas tant que le lot moteur (A.3) n'est pas livré.
4. **Pas de quart sans signal ?** Les audits d'un quart sans signal qualifié restent des plans autonomes, à leur place actuelle (R6). On ne crée pas de bloc vide ni de bloc pour un seul audit sans signal.
5. **Trois nombres distincts, jamais mélangés** :
   - **risques** : les signaux qualifiés (un par quart touché) ;
   - **audits** : les lignes d'audit à traiter ;
   - **actions** : les gestes proposés (« Contrôler cet écart », un par audit à traiter ; « Ouvrir le suivi » pour le signal).
   Le bloc affiche par exemple « 1 risque · 2 audits · 3 actions ». Un même nombre ne sert jamais pour deux de ces notions.
6. **Jamais d'addition de montants potentiellement redondants.** Le bloc n'affiche **aucun total** qui ajouterait le montant du signal (`ecartCumule`, `manquesNonJustifiesEur`, `pireManqueEur` de la preuve) à ceux des audits, ni la somme des montants des audits sous le signal : le signal compte déjà ces audits, traités ou non (§1). Chaque montant reste à sa ligne, avec sa nature (« cumul 30 jours du signal », « écart de l'audit du *date* »).
7. **Compteurs de l'écran.** Les urgences et l'Agir comptent les **actions** comme aujourd'hui ; le regroupement ne retire aucune action. Le double compte du Cockpit (une carte d'audit et une ligne de risque pour un même quart, B3-5) devient **visible et nommé** : les deux sont dans le même bloc, comptées à part, sous leurs noms. Le compte unique (R4) n'est possible qu'avec un lien par identifiant, donc après le lot moteur.
8. **`nbCritiquesCaisse`** (Brief `:909`, Accueil `:2484`) compte les critiques **non résolus** de la vue (D6 de #618). Le regroupement n'y change rien ; il supprime l'incohérence du §2.3 (un audit compté mais masqué).
9. **Solution transitoire.** Ce n'est **pas** un dédoublonnage comptable. Elle cesse d'être nécessaire, pour le compte, quand le lot moteur livre les identifiants (A.3).

**Âge.** Sous le regroupement, chaque audit garde **son propre** classement d'âge (D1 de B3 : grave ancien en Urgences, non-grave ancien dans Suivre « À recontrôler »). Il n'hérite pas de celui du signal.

### A.3 D2, enrichissement du moteur Risques : lot séparé

**Hors de ce lot et de cette fiche.** Le lot est inscrit en file d'attente du Handoff (traçabilité des signaux de récurrence). Le gérant en fixe le contenu ; cette fiche ne fait que le reporter pour que l'écran sache ce qu'il consommera.

Chaque signal exposera, quand c'est applicable :

- un **identifiant canonique** ;
- les **identifiants des audits ou observations constitutifs** ;
- la **période** ;
- la **règle de qualification** ;
- les **montants retenus** ;
- le **nombre d'occurrences** ;
- l'**état de traitement** ;
- les **sources** et les **dates**.

Exigences :

- Cockpit, Brief et Accueil **consomment sans reconstruire** : aucun écran ne recalcule le lien signal-audit par le quart ou la date.
- Un audit peut appartenir à **plusieurs analyses** sans être compté deux fois dans **un même agrégat**.
- **Seuils et règles inchangés** : le lot enrichit la preuve, il ne requalifie rien.

Ce lot répond aux anciennes questions Q3 et Q4 (§9) : d1 au sens large, contenu fixé par le gérant. La question « tous les audits ou les seuls non traités » (Q4) se règle par l'état de traitement exposé avec chaque identifiant.

### A.4 D3, ordre de livraison

Livraison coordonnée, modifications et recettes distinctes :

| Étape | Contenu | Où | État |
|---|---|---|---|
| 1 | Audit des droits de validation de Verify | Guardian (7738290087) et lecture du code et des RPC de Verify, fiche #623 §1 | fait, à arbitrer |
| 2 | Correction des autorisations si nécessaire, **après validation du périmètre par le gérant** : garde serveur de séparation des responsabilités et garde d'interface | fiche #623 (déclencheur et `peutValiderEcart`) | fiche en revue, aucun code |
| 3 | **Regroupement visuel des audits** dans Cockpit et Brief (A.2) | **cette fiche** | à réaliser après l'étape 2 |
| 4 | Retrait de la borne de 14 jours | fiche #618 (migration de la vue) | à réaliser après l'étape 3 |
| 5 | Recette croisée Verify, Cockpit, Brief et Accueil | #618 §7.5 et §7 ci-dessous | après l'étape 4, sur Test |
| 6 | Arbitrage de mise en Production | le gérant | — |

**Pourquoi l'étape 3 avant l'étape 4.** Retirer la borne alors que le filtre du Brief existe encore ferait masquer des audits anciens par un signal qui ne les a jamais vus (§2.3). Le regroupement supprime le filtre d'abord.

### A.5 UX

- **Direction V3, qualité de Tempo.** L'essentiel au premier niveau : le quart, le niveau du risque, « *n* audits à traiter », l'action principale. Les audits, leurs justificatifs et leurs preuves sont dans des **détails repliables** du bloc.
- **Pas de cartes répétées** pour un même sujet : un quart à signal donne **un** bloc, qui contient la ligne du risque et les lignes d'audit. Aucune information métier n'est supprimée (date, montant, état, lien vers Verify restent à un clic).
- **Rendus à vérifier** : Jour et Nuit, mobile et bureau, sur iPhone et MacBook Air.

### A.6 Hors périmètre

Relevés et index, Ponctualité.

---

## 0. Ce que le gérant a fixé (D5)

1. **Le signal du moteur prime.** Le plan d'audit devient une action ou un détail **du même événement**.
2. **L'identifiant canonique d'abord.**
3. La clé station, date, quart et poste **est à vérifier, ce n'est pas une garantie**.
4. **On ne fusionne jamais deux événements distincts du même quart.**
5. Si le moteur doit exposer les identifiants d'audit, **c'est un arbitrage du gérant**. Cette fiche formule cet arbitrage (§6). Elle ne touche pas au moteur.

---

## 1. Les deux objets n'ont pas la même granularité

| | Signal Caisse (moteur Risques) | Plan d'audit (Cockpit, Brief) |
|---|---|---|
| Source | `audits_caisse` lu directement, fenêtre glissante de **30 jours** (`nexus-risques-donnees.js:356-369`) | `v_caisse_ecart_a_traiter`, une ligne par audit à traiter |
| Unité | **un quart** (`caisse:quart:${quart}`, `nexus-risques-donnees.js:637-648`), type `ecart_caisse_recurrent` | **un audit daté** (`id`, `date`, `quart`) |
| Identifiant | `cle_signal` + `id` du signal persistant (`nexus_risk_signals`) | `audit_id`, et `CAISSE-${audit_id}` dans le plan normalisé |
| Ce qu'il compte | tous les audits `anomalie` + `critique` de la fenêtre, **y compris ceux déjà commentés ou validés** (`qualifierEcartCaisse`, `nexus-risques-moteur.js:326`) | les audits non traités seulement |
| Preuve | `ecartCumule`, `manquesNonJustifiesEur`, `excedentsEur`, `pireManqueEur`, `evenementGrave`, `nbNonConformes`, `totalAudits`, `pireEcart {date, quart, montant}`, `composantePlusTouchee` (`:345-355`) | la ligne d'audit elle-même |
| Lien vers les audits | **aucun identifiant d'audit**. `agregerAudits` (`nexus-verify-moteur.js:45-61`) est appelé sur des lignes chargées **sans `id`** (`nexus-risques-donnees.js:362`, colonnes `date, quart, ecart_piste, ecart_boutique, statut, commentaire`) | sans objet |

**Conséquence.** Le signal est un **motif récurrent** : « ce quart dérive ». Le plan est un **événement daté** : « cet audit est à contrôler ». Un signal regroupe plusieurs audits. Un audit peut nourrir un signal sans en être la cause, par exemple un audit ancien validé alors que le signal est déclenché par d'autres audits. **Aucune égalité de clé ne peut dire « c'est le même événement »** tant que le signal ne nomme pas ses audits.

**Constat de Production (Guardian, comptes seulement).**
- Deux signaux caisse non résolus, `caisse:quart:1` et `caisse:quart:2`, de récurrence 5 et 6. Tous deux sont risque avéré A et ont moins de 30 jours.
- Leur `preuve` ne contient aucun identifiant d'audit.
- `audits_caisse` ne contient **aucun** doublon sur (site, date, quart). Ce zéro est un constat du jour, **pas une contrainte** : la table n'a pas d'unicité sur cette clé dans les fichiers relus (point 8).

---

## 2. Audit du mécanisme du Brief (`NEXUS-Brief-v1.html:1035-1043`)

### 2.1 Ce qu'il fait, ligne par ligne

1. `:754` charge les signaux **persistés** de statut `surveille` (`chargerSignauxSite(…, { statut: 'surveille' })`). Ils ne sont pas requalifiés à la lecture.
2. `:881` `qualifierSignauxRisque` délègue à `NexusRisques.qualifierSignauxPourSecteurs` (`nexus-risques-moteur.js:981-995`). Ce calcul :
   - garde les signaux `domaine = 'caisse'` de niveau **différent d'`anomalie`** ;
   - les réduit à `{ quart: cle_signal.replace('caisse:quart:', ''), niveau }`.
3. `:902` construit l'ensemble `risqueCaisseQuartsQualifies`, qui ne contient **que des numéros de quart**.
4. `:1041-1043` retire de `candidatsCaisseObj.raw` toute ligne dont `String(c.quart)` est dans cet ensemble. Il renormalise ensuite le reste.
5. La phrase du bloc Risques est « *niveau* — Quart *N* » (`nexus-risques-moteur.js:992`). Elle ne contient ni date, ni audit, ni lien.

### 2.2 Ce qu'il compare exactement

**Une seule chose : le numéro de quart, en chaîne.** Il ne compare ni la date de l'audit, ni la fenêtre de 30 jours du signal, ni sa fraîcheur (`derniere_detection_le`), ni un identifiant d'audit, ni le côté (piste ou boutique).

### 2.3 Est-il fiable ?

| Question | Réponse | Pourquoi |
|---|---|---|
| Évite-t-il le **double affichage** d'un même quart ? | **Oui** | Le filtre est total sur le quart |
| Le format de clé est-il cohérent ? | **Oui aujourd'hui, par construction** | Les deux côtés lisent `audits_caisse.quart`. Le signal en fait `caisse:quart:${quart}`, le Brief compare `String(c.quart)`. Une évolution du format d'un seul côté (`1` contre `Q1`) **casserait le filtre sans bruit** |
| Ne masque-t-il **que le même événement** ? | **Non** | Il masque **tout audit non traité du quart**, quelle que soit sa date. C'est une fusion par clé de motif, pas par événement. D5.4 l'interdit |
| Masque-t-il un audit **hors** de la fenêtre du signal ? | **Possible, et plus fréquent si la borne de 14 jours est retirée** (request-41) | Aujourd'hui, la vue ne remonte que 14 jours, et la fenêtre du signal en couvre 30. Sans la borne, un audit non traité de 60 jours serait masqué par un signal qui ne l'a jamais vu |
| Masque-t-il un audit **qui n'a pas déclenché** le signal ? | **Possible** | Le signal compte aussi les audits validés ou commentés (§1). Un nouvel audit critique peut donc être masqué par un signal déclenché par d'anciens audits déjà traités |
| Le masquage est-il **complet** ? | **Non** | `nbCritiquesCaisse` (`:909`) compte `raw` **avant** le filtre. L'audit masqué pèse encore dans Opérations et la boussole, alors que le lecteur ne le voit pas dans les décisions |
| L'information de l'audit est-elle **conservée** ? | **Non** | La date de l'audit et son lien vers Verify disparaissent. Il ne reste que « Quart N » |
| Le signal est-il **frais** ? | **Non vérifié** | Un signal `surveille` dont `derniere_detection_le` est ancienne continue de masquer |

**Effet attendu sur le site audité (déduction, non mesurée).** Les deux quarts portent un signal qualifié. Si les audits visibles appartiennent aux quarts 1 et 2, le Brief **ne montre aucun** plan d'audit caisse en Décision ou Watchlist : 0 sur 2 aujourd'hui, 0 sur 1 après la règle de request-41. L'audit critique non traité n'est alors visible qu'à travers « risque avéré — Quart N ». Le quart de ces deux audits n'a pas été vérifié (point 8).

**Verdict.** Le mécanisme est **fiable contre le doublon d'affichage** mais **pas contre la fusion abusive**. Il applique la préséance du signal (D5.1) en **supprimant** le plan au lieu d'en faire un détail. C'est l'inverse de D5.1 (« le plan devient une action ou un détail »), et cela contredit D5.4.

### 2.4 Cockpit

`NEXUS-Cockpit-v2.html` **n'a aucun filtre équivalent** : B3 §4 famille A le constate déjà, et une recherche de `quartsQualifi` ou `dejaQualifi` ne donne aucune occurrence. Les plans d'audit (`:946-949`) et les signaux `surveille` (`RISQUES_QUALIFIES_SITE`, `:959`, placés en `:1160-1162`) sont rangés **séparément**. **Le même sujet apparaît deux fois** : une carte « Contrôler cet écart » et une ligne « risque avéré — quart N ». Il est aussi **compté deux fois** dans les urgences lorsque les deux sont urgents. C'est le cas B3-5 et le test 5.7.

---

## 3. Règles proposées

**R1. Identifiant canonique d'abord.**
- L'événement d'un plan d'audit est `audit_id`.
- L'événement d'un signal est son `id` de `nexus_risk_signals`. Sa clé de motif est `cle_signal`.
- Deux objets ne sont « le même événement » que si **un identifiant les relie explicitement**.

**R2. La clé station/date/quart/poste n'est qu'un indice.** Elle peut servir à **proposer** un lien, jamais à **décider** une fusion. Le zéro doublon de Guardian est un constat, pas une garantie.

**R3. Jamais de suppression d'un audit non traité.** Un audit à traiter reste visible, au pire **sous** le signal, comme détail ou action. On applique la propriété de conservation de B3 5.9 : « non résolus en entrée = rendus ».

**R4. Préséance du signal pour le compte.** Quand un audit est **rattaché** à un signal, le compteur d'urgences ou d'Agir compte **l'événement une fois**, au titre du signal. L'audit rattaché n'ajoute rien au compte.

**R5. Deux audits du même quart restent deux détails distincts** sous le même signal. Ils ne sont jamais fusionnés en une seule ligne (D5.4).

**R6. Un audit non rattachable reste un plan autonome.** Cela couvre l'audit hors fenêtre, le signal absent, ancien ou de niveau `anomalie`, et le lien incertain. Il est alors compté normalement.

---

## 4. Options pour relier un signal à ses audits

Les compteurs utilisent le constat de Guardian : 2 signaux caisse A, 2 audits visibles aujourd'hui, 1 après la règle de request-41.

| Option | Lien utilisé | Moteur touché | Fusion abusive possible | Audit masqué possible | Coût estimé | Effet sur le site audité |
|---|---|---|---|---|---|---|
| **(a) Statu quo** (Brief seul, Cockpit rien) | numéro de quart | non | **oui** | **oui**, tout le quart | 0 | Brief : 0 plan affiché. Cockpit : jusqu'à 2 lignes pour 1 sujet (1 signal + 1 carte) |
| **(b) Quart + fenêtre** | quart, et date d'audit dans les 30 jours avant `derniere_detection_le` du signal | non | **oui**, réduite à la fenêtre | oui, dans la fenêtre | 1 incrément d'affichage dans Brief et Cockpit, plus 1 épreuve | identique à (a) tant que l'audit est récent. Diffère dès qu'un audit ancien apparaît (borne retirée) |
| **(c) Lien par `pireEcart`** | `preuve.pireEcart.date` et `.quart` égaux à ceux de l'audit | non | non, un seul audit | non, mais **un seul** audit rattaché par signal ; les autres restent autonomes (R6) | 1 incrément + 1 épreuve | rattache au plus 2 audits sur le site (1 par signal), si le pire écart est l'audit visible. Le lien repose sur (date, quart), donc sur R2 : **indice, pas identité** |
| **(d) Le moteur nomme ses audits** | `preuve.auditIds` (ou équivalent, §6) | **oui** : arbitrage du gérant | non | non | lecture de `id` dans `nexus-risques-donnees.js:362`, ajout dans `agregerAudits` ou la preuve, épreuve moteur, puis incrément d'affichage | rattachement exact. L'audit visible est un détail du signal de son quart **si et seulement si** son `id` est dans la preuve |
| **(e) Rattachement à l'affichage seul** | aucun, l'audit est **montré** sous le signal du même quart, avec sa date, et marqué « lien non établi » | non | non, il n'y a pas de fusion | non | 1 incrément d'affichage | aucun masquage. Compte : l'audit reste compté comme plan (R6), donc le double compte du Cockpit **subsiste** |

**Lecture.**
- (a) contredit D5.4 et B3 5.9.
- (b) et (c) n'utilisent que des indices (R2) et ne résolvent pas la granularité.
- (e) supprime la perte d'information sans régler le double compte.
- **Seule (d) donne un identifiant canonique** (R1). Elle touche le moteur et demande donc un arbitrage.

**Décision du gérant (D1 et D2, 7738290087).** (e) est retenue sous le nom « Audits du quart » (§A.2). (d) devient un lot moteur séparé (§A.3). La proposition ci-dessous reste comme trace de l'instruction.

**Proposition (avant arbitrage).**
1. **Tout de suite (sans moteur) : (e)** dans Brief et Cockpit. Elle remplace le filtre du Brief :1041-1043 : plus aucun audit n'est masqué, et chaque audit est rendu sous le signal de son quart avec sa date. Le double compte du Cockpit reste visible et nommé.
2. **Ensuite, si le gérant retient (d1) ou (d2) au §6** : on passe à R4. L'audit dont l'`id` figure dans la preuve est compté au titre du signal. Les autres restent des plans autonomes (R6).
3. **Pas de (b) ni de (c)** comme règle de compte : ce sont des indices, que R2 interdit d'employer pour décider.

---

## 5. Cohérence avec les autres lots

- **Fiche B3 (#615).**
  - §4 famille A : le constat est le même.
  - 5.7 `caisse-piste-sans-double` : le résultat provisoire (« le même événement n'est compté qu'une fois ») n'est atteignable proprement qu'avec (d). Avec (e), le test doit attendre « aucun audit masqué, double compte nommé ».
  - B3-5 dépend de cette fiche et de l'arbitrage 8.7, qui reçoit ici une réponse : **un événement = un audit**, le signal = un motif qui en regroupe.
  - 8.8 (`audit_date`) : le rattachement (b), (c) ou (e) a besoin de la date de l'audit structurée. Elle doit être **portée une seule fois**, par #613 ou par B3, pas par ce lot.
- **Lot moteur des dépendances (#613).**
  - La ligne `ecart_caisse` y a pour source `v_caisse_ecart_a_traiter`.
  - #613 **ne crée pas** de `sources` pour les signaux. Son arbitrage A3 dit que ce lien naîtrait dans le module de risques.
  - (d) est exactement ce lien. Il doit naître **dans le moteur Risques**, pas dans les dépendances. Pas de conflit tant que #613 ne déduit aucune relation signal-audit.
- **Migration de la vue (#618).**
  - Retirer la borne de 14 jours **aggrave** le défaut du filtre actuel (§2.3) : des audits plus anciens que la fenêtre du signal seraient masqués.
  - **Ordre décidé** (D3, §A.4) : le regroupement (étape 3) **avant** la migration sans borne (étape 4).
  - #618 ajoute à la vue `etat_piste` et `etat_boutique` (P8). Le regroupement les lit pour l'état de traitement de chaque audit (§A.2). Si P8 est refusé, l'état se réduit à « à traiter ».
- **Droits de validation (#623).** L'étape 2 précède le regroupement. Un audit « à examiner » (validation non reconnue) s'affiche comme tel dans le bloc, sans être masqué.
- **D1 (B3).** Un audit grave ancien va en Urgences, un non-grave ancien en Suivre « À recontrôler ». Sous (e), l'audit rendu sous un signal garde **son propre** classement d'âge. Il n'hérite pas de celui du signal.

---

## 6. Arbitrage du gérant : le moteur doit-il exposer les identifiants d'audit ?

> **Tranché (D2, 7738290087)** : oui, dans un lot moteur séparé dont le gérant a fixé le contenu (§A.3). Le tableau ci-dessous reste comme trace de l'instruction.

| | Option | Ce qui change | Avantage | Limite |
|---|---|---|---|---|
| **d1** | Ajouter `auditIds` (audits `anomalie` + `critique` de la fenêtre) à `preuve` | lecture de `id` en `nexus-risques-donnees.js:362`, transport dans `agregerAudits` ou dans `qualifierEcartCaisse`, épreuve moteur | lien exact, sans table neuve. La preuve dit enfin **quels** audits fondent le signal | la preuve grossit (au plus quelques dizaines d'id par quart sur 30 jours). Les signaux persistés avant le changement n'ont pas le champ, et R6 s'applique à eux jusqu'à la détection suivante |
| **d2** | Table de liens signal-audit, écrite par le moteur | migration, droits, écriture côté moteur | interrogeable en SQL, historisable | un lot de migration complet, plus lourd que d1 |
| **d3** | Ne rien exposer | aucun | aucun risque moteur | le dédoublonnage reste par indices. B3 5.7 ne peut pas être tenu au sens strict. (e) reste la règle définitive, avec un double compte nommé |

**Proposition de la fiche : d1**, dans un lot moteur distinct, après R2 et B3. **Rien n'est fait ici.**

**Précision à trancher avec d1.** Faut-il exposer **tous** les audits non conformes de la fenêtre, ou seulement ceux **non traités** ? Le niveau du signal compte les traités (§1). Exposer tous les audits est fidèle à la preuve ; exposer les seuls non traités est plus utile à l'écran. Proposition : **tous**, avec leur statut de traitement lu à l'affichage depuis la vue.

---

## 7. Plan de test (pour l'incrément qui suivra, non écrit ici)

1. **`sans-masquage`.** Données : un signal `caisse:quart:1` de niveau A et deux audits non traités du quart 1, l'un dans la fenêtre, l'autre de 60 jours.
   - Attendu : les deux audits sont rendus, sous le signal ou en plan.
   - Ce test rougit sur le filtre actuel du Brief.
2. **`deux-audits-meme-quart`.** Données : deux audits critiques non traités du même quart et du même jour.
   - Attendu : deux détails distincts (R5), jamais une ligne fusionnée.
3. **`signal-anomalie`.** Données : un signal de niveau `anomalie` et un audit du quart.
   - Attendu : l'audit est un plan autonome (R6), car le signal n'est pas qualifié.
4. **`signal-perime`.** Données : un signal `surveille` dont `derniere_detection_le` a plus de 30 jours.
   - Attendu : sous (e), l'audit est rendu avec la mention « lien non établi ».
5. **`compte-une-fois`** (seulement sous d1). Données : l'`id` de l'audit figure dans `preuve.auditIds`.
   - Attendu : l'urgence est comptée 1 fois. Sans l'`id`, elle est comptée 2 fois et nommée comme telle.
6. **Propriété de conservation (B3 5.9).** Pour chaque jeu : le nombre d'audits non traités en entrée est égal au nombre d'audits rendus.
7. **Oracle indépendant.** Les compteurs sont recalculés à partir des identifiants, jamais à partir des libellés.
8. **`audits-du-quart`** (D1). Données : un signal `caisse:quart:1` de niveau A, trois audits à traiter du quart 1 (deux récents, un de 60 jours, montants fictifs distincts), un audit à traiter du quart 2 sans signal.
   - Attendu, Cockpit **et** Brief : un bloc « Audits du quart 1 » qui contient la ligne du risque et trois lignes d'audit, chacune avec sa date, son montant et son état ; l'audit du quart 2 reste un plan autonome.
   - Attendu : le libellé du bloc ne contient ni « preuve », ni « cause », ni « à l'origine ».
   - Attendu : « 1 risque », « 3 audits » dans le bloc, et le nombre d'actions égal au nombre de gestes proposés.
9. **`aucun-total-redondant`** (D1). Même jeu, avec une preuve de signal qui porte un `ecartCumule`.
   - Attendu : aucun texte du bloc n'affiche une somme des montants des audits, ni une somme du cumul du signal et d'un montant d'audit. Le test cherche tout montant affiché qui n'est pas exactement l'un des montants d'entrée.
10. **`etat-de-traitement`** (#618 P8). Un audit dont `etat_piste` vaut `valide` et `etat_boutique` vaut `non_valide`.
   - Attendu : la ligne dit que le côté piste est validé et que le côté boutique reste à traiter. Elle n'est ni masquée ni marquée résolue.
11. **Recette navigateur** (étape 5) : Jour et Nuit, mobile et bureau, iPhone et MacBook Air ; détails repliables ouverts et fermés ; aucune carte répétée pour un même quart.

---

## 8. Ce que cette fiche n'a pas vérifié

- **Le quart des deux audits visibles en Production.** S'ils appartiennent aux quarts 1 et 2, le Brief les masque tous (§2.3). C'est une déduction, pas une mesure.
- **L'absence d'unicité** sur (site, date, quart) dans `audits_caisse` : non relue dans le schéma de base. Seul le zéro doublon de Guardian est connu.
- **Le cycle de vie du signal persistant** : à quel moment `surveille` passe à `resolu` quand les audits sont validés, et à quelle fréquence `derniere_detection_le` est rafraîchie. Le filtre en dépend.
- **Les valeurs réelles de `quart`** (`1`/`2` ou autre) dans la vue et dans `cle_signal` : non lues en base.
- **Le poids d'une `preuve` avec `auditIds`** (d1) : non mesuré.
- **Pulse et l'Accueil.** Ils lisent `qualifierSignauxPourSecteurs`, mais je ne les ai pas audités pour un filtre équivalent. Selon la fiche de request-41, l'Accueil n'utilise pas les candidats normalisés.

---

## 9. Points à arbitrer

> **État après 7738290087.** Q2 : (e) retenue, sous le nom « Audits du quart » (D1). Q3 et Q4 : lot moteur séparé, contenu fixé par le gérant (D2). Q6 : **avant** (D3, étape 3 avant étape 4). Q1, Q5 et Q7 restent ouvertes, mais Q5 ne se pose qu'après le lot moteur. Proposition pour Q7 : sous le regroupement transitoire, la fraîcheur du signal ne conditionne que la présence de la ligne de risque dans le bloc, jamais l'affichage des audits.

| # | Question | Options | Proposition |
|---|---|---|---|
| Q1 | Définition d'« un même événement » (B3 8.7) | un audit ; un quart ; une journée | **un audit**. Le signal est un motif qui regroupe des audits |
| Q2 | Remplacement du filtre du Brief `:1041-1043` | garder ; (b) ; (c) ; (e) | **(e)** : aucun audit masqué, chaque audit est rendu sous le signal de son quart avec sa date |
| Q3 | Le moteur expose-t-il les identifiants d'audit ? | d1 ; d2 ; d3 | **d1**, dans un lot moteur distinct |
| Q4 | Avec d1 : quels audits exposer ? | tous les non conformes de la fenêtre ; les non traités seulement | **tous** |
| Q5 | Compte d'un audit rattaché | une fois au titre du signal (R4) ; deux fois | **une fois**, mais **seulement** sur un lien par identifiant |
| Q6 | Ordre par rapport à la migration sans borne (request-41) | avant ; avec ; après | **avant ou avec** |
| Q7 | Fraîcheur du signal comme condition de rattachement | exiger `derniere_detection_le` récente ; ne pas l'exiger | **l'exiger** sous (e) pour l'étiquette « lien établi », sans masquage dans aucun cas |
