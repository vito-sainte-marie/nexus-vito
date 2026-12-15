# Fiche de migration : `v_caisse_ecart_a_traiter`, « résolu » côté par côté

**Demande** : request-41, reprise après les arbitrages du gérant (request-45). **Branche du lot** : `claude/cockpit-b3-fiche-migration-vue-caisse`.
**Nature** : document seul. Aucun code, aucune migration appliquée, aucune lecture de Production pour cette fiche.
Le SQL de l'annexe A est un **projet, non exécuté**.

**Sources lues**

- Gérant, arbitrages D1 à D6 de la fiche 1 et audit D4, relayés par Guardian dans le commentaire 7738290087. C'est la référence de cette version.
- Guardian, commentaires 7735793845 (D4, D5), 7735809139 (règle métier), 7735736071 (audit en lecture seule de Production) et 7738025454 (contrôle de la garde de rôle). Cette fiche n'en reprend que des **comptes**, jamais un montant ni un nom.
- Fiche « droits de validation » (#623, request-45 A) : règles R1 à R6, déclencheur `trg_audits_caisse_droits_validation`, conflits C1 à C12.
- Fiche de dédoublonnage (#619, request-42) : regroupement « Audits du quart » et retrait du masquage du Brief.
- Fiche B3 (#615) : §3 (borne de 14 jours), §4 famille A, §6.1 B3-4 et B3-4bis, points 8.4, 8.6, 8.7 et 8.8.
- Fiche du lot moteur des dépendances (#613) : ligne `ecart_caisse` de §1.
- Le dépôt à `origin/production` dbd88a3b96715552ad51d8546cfb004b67461497.

---

## 0. Le principe : cinq gestes distincts

Le gérant pose un principe (7738290087) que toute la fiche applique. Un écart de caisse passe par cinq gestes, qui ne se confondent pas :

| Geste | Qui | Où il s'écrit | Ce qu'il change dans cette vue |
|---|---|---|---|
| **Constatation** | le contrôle de caisse (saisie, calcul de l'écart, `statut`) | `audits_caisse.ecart_*`, `statut` | il fait **entrer** la ligne |
| **Justification** | tout acteur du quart, y compris un employé : il déclare, explique, justifie | `commentaire`, explications, justificatifs | **rien**, selon la proposition P7 (b). Elle répond à `v_caisse_ecart_non_justifie` (§1.2) |
| **Validation** | un manager ou un gérant **habilité** (#623, R1 et R3), jamais un employé | `valide_le_<côté>`, `valide_par_<côté>` | elle **ferme un côté** |
| **Résolution** | conséquence, pas un geste : tous les côtés qui portent un écart sont fermés par une validation habilitée | aucune écriture | la ligne **sort** de la vue |
| **Régularisation** | chemin financier séparé (versement, retenue) | `regularisations_*` | **rien**. Une validation n'est jamais une récupération financière |

La vue ne lit que la constatation et la validation. Elle ne supprime rien : une ligne résolue sort de la liste « à traiter », mais la ligne d'`audits_caisse`, ses montants, son commentaire et ses validations restent tels quels.

---

## 1. Les deux vues de caisse aujourd'hui

### 1.1 `v_caisse_ecart_a_traiter`

Définition en vigueur : `supabase/migrations/20260731174437_remote_schema.sql:11-40`. La création d'origine est `20260728222354_creer_vue_caisse_ecart_a_traiter.sql`.

Une ligne d'`audits_caisse` sort de la vue si **trois conditions** sont réunies :

1. `statut` vaut `anomalie` ou `critique` ;
2. `commentaire` est nul ou blanc ;
3. `date >= current_date - 14 jours`.

La vue ne lit **aucune colonne de validation**. Un écart validé par le manager ou le gérant dans Verify reste donc « à traiter » tant que personne n'a écrit de commentaire. Guardian le constate en Production : 2 lignes visibles aujourd'hui, dont **1 déjà validée** (7738290087).

Colonnes exposées, dans cet ordre : `audit_id`, `site`, `date`, `quart`, `statut`, `ecart_piste`, `ecart_boutique`, `ecart_total`, `cote_dominant`, `montant_dominant`, `employee_id`, `employee_nom`.

- `cote_dominant` vaut `piste` si `abs(ecart_piste) >= abs(ecart_boutique)`, sinon `boutique`.
- `employee_*` vient d'un `left join employees` sur l'unique employé du côté dominant. S'il y en a plusieurs, ces colonnes sont nulles.

Propriétés à conserver :

- `security_invoker = true` (`20261125180000_rls_lot3_vues_security_invoker.sql:31`). La vue applique la RLS d'`audits_caisse` et d'`employees` de la personne qui lit.
- Aucun accès `anon` (`20260904105148_urgence_revoquer_acces_anonyme_vues_security_definer.sql:13` et `:33`).
- La vue est une **jointure** (`audits_caisse` × `employees`). Elle n'est donc **pas modifiable automatiquement** par Postgres. Elle ne sert qu'en lecture.
- Guardian : **aucune autre vue SQL** ne lit cette vue.

Lecteurs applicatifs : Cockpit, Brief et Accueil, par un seul chargeur (§6). **Finalité : la résolution.** Elle répond à la question « quels écarts n'ont pas encore été certifiés par une personne habilitée ? ».

### 1.2 `v_caisse_ecart_non_justifie` : finalité et différence (D5)

**Décision D5 : cette vue n'est pas modifiée.** Ce paragraphe la documente.

Définition : `20260731174437_remote_schema.sql:41-53`, `security_invoker` depuis `20260904130000`.

- **Ce qu'elle retient** : `statut` renseigné et différent de `conforme`, `commentaire` nul ou blanc, `date >= current_date - 14 jours`.
- **Ce qu'elle expose** : `audit_id`, `site`, `date`, `quart`, `ecart_total`, `statut`, une `priorite_calculee` (`haute` si critique, `a_surveiller` sinon) et une `confiance` fixe à `'A'`. Ni côté, ni employé, ni validation.
- **Son seul lecteur** dans le dépôt est la fonction SQL `generer_message_caisse_ecart_non_justifie(p_site)` (`20260101000000_baseline_pre_existing_schema.sql:208-281`). Elle compte les lignes de la vue pour le site, et crée un message du Conseiller (`advisor_messages`, empreinte `caisse_ecart_non_justifie:<site>`, avec délai de répétition) avec une preuve par ligne (`advisor_message_evidence`). Elle remplit la période du message avec « 14 ».
- **Qui déclenche ce générateur** : `NEXUS-Centre-Intelligence-v1.html:636` (liste `GENERATEURS_ADVISOR`). Le message peut ensuite être distribué en missions de justification par `assigner_justifications_caisse_depuis_message`.
- **Aucune page** Cockpit, Brief ou Accueil ne la lit.

**Ce qui la distingue de `v_caisse_ecart_a_traiter`**

| | `v_caisse_ecart_non_justifie` | `v_caisse_ecart_a_traiter` (après ce lot) |
|---|---|---|
| Geste attendu | **justification** : une explication manque | **validation** : une certification habilitée manque |
| Qui y répond | toute personne qui peut écrire le commentaire, en pratique par une mission de justification | un manager ou un gérant habilité, absent du quart (#623) |
| Ce qui fait sortir la ligne | un commentaire non vide | tous les côtés à écart fermés par une validation habilitée |
| Statuts retenus | tout statut renseigné non conforme | `anomalie` et `critique` |
| Borne d'âge | **14 jours**, gardée (D5) ; elle est aussi le texte du message | **aucune** (D1) |
| Grain | la ligne d'audit, sans côté | la ligne d'audit, avec l'état de chaque côté |
| Lecteur | générateur de messages du Conseiller | Cockpit, Brief, Accueil |

Les deux vues ne se contredisent pas : un écart peut être justifié et pas encore validé (il sort de la première, reste dans la seconde), ou validé sans commentaire (il reste dans la première tant qu'il a moins de 14 jours, sort de la seconde). C'est exactement la séparation du §0.

**Non vérifié** : que `NEXUS-Centre-Intelligence-v1.html` soit encore servi et utilisé, et l'état des droits `anon` sur ces fonctions après les révocations postérieures au socle. Je n'ai relu que le socle.

---

## 2. Les colonnes de validation, telles que le code les écrit

| Colonne | Créée par | Écrite par |
|---|---|---|
| `valide_le`, `valide_par`, `ecart_*_valide`, `commentaire_validation` | `20260803152742_audits_caisse_validation_mes_caisses.sql:15` | Verify, **seulement** quand l'autre côté est validé ou absent (`NEXUS-Verify-v1.html:3989-3999`, `!autreExiste \|\| autreValidee`) |
| `valide_le_piste`, `valide_le_boutique` (et `premiere_validation_le_*`, `valide_par_*`, `commentaire_validation_*`) | `20260824131251_split_validation_piste_boutique_audits_caisse.sql`, avec recopie de `valide_le` et `valide_par` dans les deux côtés pour les lignes déjà validées (`:42-44`) | Verify, à chaque validation d'un côté (`NEXUS-Verify-v1.html:3975-3984`, `valide_par_<côté>` = identifiant de la personne connectée) |
| `revalidation_requise_piste_le`, `revalidation_requise_boutique_le` | `20261008150000_audits_caisse_revalidation_si_resultat_change.sql:34-35` | **Seulement** le déclencheur `trg_audits_caisse_revalidation` (`:45-87`) |

Règles du déclencheur de revalidation, lues dans `:52-83` :

- À l'insertion, les deux colonnes de revalidation sont nulles.
- Si `valide_le_<côté>` change (nouvelle validation ou retrait), la revalidation de ce côté est effacée.
- Sinon, si le côté était validé, sans revalidation en cours, et que son écart retenu change au centime, la revalidation reçoit `now()`.

Verify montre un bloc de validation par côté **dès que la colonne `ecart_<côté>` n'est pas nulle**, zéro compris (`renderBlocValidationCaisse`, `NEXUS-Verify-v1.html:3804`).

**Trois conséquences pour la vue :**

1. **Une revalidation non nulle est toujours postérieure à la validation de son côté.** Le projet SQL écrit quand même la comparaison explicite : elle reste juste si une écriture hors déclencheur apparaissait un jour.
2. **Le déclencheur ne touche pas `valide_le` global.** Une règle qui accepterait le global comme preuve suffisante **masquerait une revalidation**. La validation globale n'est donc prise qu'en secours, dans les conditions étroites du §3.3.
3. **Précédent dans la base** : la même définition d'un côté clos existe déjà.
   - `_ecarts_regul_origine` : `valide_le_piste is not null and revalidation_requise_piste_le is null` (`20261008150000_…:135`).
   - RP-1d : `20261212200000_rp1d_bons_clients_compte_piste.sql:58`, `:98`, `:131` ; `20261213100000_rp1d_bis_bons_jours_couverts.sql:35`, `:79`, `:87`.
   - Le repli `coalesce(valide_le_<côté>, valide_le)` existe aussi : `20260914210000_mes_ecarts_caisse_projection_employe.sql:90` et `:101`.

La vue n'invente donc pas la notion de côté clos. Elle y ajoute deux exigences du gérant : **les deux côtés** comptent (D2), et **seule une validation habilitée** ferme un côté (D4).

---

## 3. Nouvelle définition de « résolu »

### 3.1 La règle

> Une ligne d'`audits_caisse` de statut `anomalie` ou `critique` est **résolue** quand **chaque côté qui porte un écart** est fermé par une **validation habilitée**, sans revalidation demandée après cette validation, **et** qu'au moins une validation habilitée existe sur la ligne.
> Sinon, elle est **à traiter**, quel que soit son âge (D1) et que la ligne ait un commentaire ou non (P7 b).
> La résolution **ne supprime** ni l'écart ni son historique. **Aucune clôture automatique du passif** : la migration n'écrit aucune ligne, ne valide rien et ne commente rien.

Écrit côté par côté, pour `c` dans { `piste`, `boutique` } :

```
porte_ecart(c)      := ecart_<c> non nul et arrondi au centime différent de 0
habilite(x)         := x désigne un employé de rôle manager ou gerant, du site de la ligne,
                       absent de employes_piste, employes_boutique et employes_renfort de la ligne
                       (R1 et R3 de #623)
ferme_par_cote(c)   := valide_le_<c> non nul et habilite(valide_par_<c>)
                       et (revalidation_requise_<c>_le nulle ou <= valide_le_<c>)
ferme_par_global    := secours D3, voir 3.3
cote_ferme(c)       := non porte_ecart(c) ou ferme_par_cote(c) ou ferme_par_global

RÉSOLU     := cote_ferme(piste) et cote_ferme(boutique)
              et (ferme_par_cote(piste) ou ferme_par_cote(boutique) ou ferme_par_global)
À TRAITER  := statut in ('anomalie','critique') et non RÉSOLU
```

**Pourquoi « au moins une validation »** : une ligne `critique` dont les deux écarts sont nuls ou absents n'a aucun côté à fermer. Sans cette clause, elle sortirait sans que personne ne l'ait regardée. Elle reste à traiter jusqu'à une validation (cas F21 et F22).

**Pourquoi un écart nul ne demande pas de validation** : il n'y a rien de constaté de ce côté. Verify, lui, présente un bloc de validation pour un côté à zéro (§2). La vue ne l'attend pas : un côté à zéro jamais validé ne retient pas la ligne (cas F3b). C'est un écart assumé entre l'écran et la vue, à confirmer au point P2.

### 3.2 Qualification principale et résolution complète (D2)

Le gérant valide le côté dominant **pour la qualification principale** et demande de conserver les deux côtés.

- **Qualification principale** : `cote_dominant`, `montant_dominant` et l'employé désigné restent calculés comme aujourd'hui, à l'identique. C'est ce que le Cockpit et le Brief affichent comme titre de la carte (`normaliserCaissePersonne`, `nexus-conseiller.js:921-965`, qui ne lit que des champs nommés).
- **Résolution complète** : elle exige les deux côtés (§3.1). Une validation du côté dominant **ne fait pas sortir** une ligne dont le côté secondaire porte un écart distinct non validé. Le jeu dédié F14 le prouve, et l'épreuve 7.1 doit rougir si l'on revient à une règle sur le seul côté dominant.
- **Ce qui se voit** : la vue ajoute **à la fin** deux colonnes d'état, `etat_piste` et `etat_boutique` (proposition P8). Une ligne visible dont un côté vaut `valide` et l'autre `non_valide` est **partiellement résolue** : l'écran peut dire « côté piste validé, côté boutique à traiter » au lieu de laisser croire que rien n'a été fait.

Valeurs d'état d'un côté :

| `etat_<c>` | Sens |
|---|---|
| `sans_ecart` | `ecart_<c>` nul ou absent : rien à valider |
| `non_valide` | un écart, aucune validation |
| `valide` | fermé par une validation habilitée du côté |
| `valide_global` | fermé par la validation globale en secours (D3) |
| `revalidation_requise` | validé, puis l'écart retenu a changé |
| `a_examiner` | une validation existe mais **n'est pas reconnue** : validateur non habilité, présent sur le quart, signature absente, ou validation globale ambiguë |

**Quand `cote_dominant` change.** Si un écart retenu est corrigé, le côté dominant peut basculer. La qualification suit le nouveau côté dominant ; la résolution, elle, n'en dépend pas, puisqu'elle exige déjà les deux côtés.

### 3.3 La validation globale en secours (D3)

Le gérant accepte la validation globale **en secours, sous condition de recette sur Test**. Elle doit être pertinente pour cet écart, faite par une personne habilitée, et sans ambiguïté. Sa provenance est conservée et affichée. En cas d'ambiguïté, l'écart reste à examiner.

Traduction proposée :

```
ferme_par_global := valide_le non nul
                    et habilite(valide_par)
                    et valide_le_piste nul et valide_le_boutique nul      -- aucune validation de côté : rien à arbitrer entre elles
                    et revalidation_requise_piste_le nulle
                    et revalidation_requise_boutique_le nulle
```

- **Pertinente** : la validation globale est la seule validation de la ligne. Si une validation de côté existe, c'est elle qui parle pour son côté, et le global ne comble pas l'autre côté.
- **Habilitée** : `valide_par` passe le même contrôle que les côtés. Une validation globale **sans signature** (`valide_par` nul, les validations rétroactives de `20260803152742`, conflit C12 de #623) n'est pas reconnue.
- **Ambiguë** : toute autre combinaison avec un `valide_le` global non nul. Le côté concerné prend l'état `a_examiner`, et la ligne reste à traiter (cas F17 et F18).
- **Provenance** : elle reste dans `audits_caisse` (rien n'est écrit). Dans la vue, l'état `valide_global` la nomme. Mais une ligne résolue **sort** de la vue : c'est donc **Verify** qui doit afficher « validé globalement » sur la ligne. Aujourd'hui, Verify montre un côté dont la colonne est nulle comme « en attente », même si le global est rempli. **Cette correction d'affichage appartient au lot Verify** de l'étape 2 (#623 §4), pas à cette migration.
- **Effectif attendu** : Verify écrit toujours le côté avant le global, et la recopie de `20260824131251` a rempli les côtés des lignes anciennes. Le secours ne devrait donc s'appliquer à **aucune ligne**. Sur Test, son effectif se compte (requête R3, §5.3) ; s'il n'est pas nul, les lignes sont montrées au gérant avant d'appliquer.

### 3.4 Qui a validé (D4, remplace l'ancien P4)

**L'ancienne proposition « toute validation présente compte » est refusée par le gérant (D4).** Seule la validation d'un manager ou d'un gérant habilité participe à la résolution. Un employé déclare, explique et justifie, il ne certifie jamais. Un manager qui a travaillé sur le quart ne certifie pas son propre écart.

Deux couches, qui ne se remplacent pas :

1. **La garde d'écriture** est dans la base : RLS d'`audits_caisse` (UPDATE et INSERT réservés au manager et au gérant du site) et, à l'étape 2, le déclencheur `trg_audits_caisse_droits_validation` de #623 (R1 à R6). C'est elle qui empêche **désormais** une validation non habilitée.
2. **La lecture** est dans la vue : elle reconnaît une validation seulement si `valide_par_<c>` passe `habilite()` (§3.1). C'est elle qui décide **ce qui compte** pour la résolution, y compris pour les validations posées avant le déclencheur.

**Les anciennes validations ne sont pas invalidées.** Aucune ligne n'est écrite. Une ancienne validation qui ne passe pas `habilite()` reste dans `audits_caisse`, reste visible dans Verify, mais ne ferme pas le côté : la ligne revient « à traiter », état `a_examiner`. **Leur sort est arbitré par le gérant** (#623 §6) : avant d'appliquer la vue, leur effectif est compté (requête R5) et montré. Selon Guardian, en Production, **0** validation n'a été faite par un rôle autre que `manager`, **0** par une personne présente sur le quart (7738290087). L'effectif attendu est donc nul, hors validations sans signature (C12), à compter.

**Dépendance de lecture.** La vue est `security_invoker` : le contrôle `habilite()` lit `employees` avec la RLS de la personne qui lit. Si un manager ne voyait pas la fiche du validateur, la validation ne serait pas reconnue et la ligne resterait visible. C'est le sens sûr (un écart de trop, jamais un écart caché), mais il faut le vérifier sur Test (§8).

### 3.5 Le motif « Justifié » (P7, conflit C8 de #623)

Le Cockpit et le Brief ont une case « Justifié » (`marquerCaisseJustifiee`, `NEXUS-Cockpit-v2.html:2013-2015`). Elle écrit `commentaire` (« Justifié depuis le Cockpit par … ») et `commentaire_le`. Aujourd'hui, un commentaire non vide fait sortir la ligne de la vue, selon la règle de Guardian (7735809139).

Ce motif heurte le principe du §0 et D4 :

- un commentaire est une **justification**, pas une **validation** ;
- **il n'y a pas de colonne `commentaire_par`** : la base ne sait pas qui l'a écrit. On ne peut donc pas lui appliquer R3. Un manager présent sur le quart pourrait faire sortir son propre écart en cochant « Justifié ».

Deux options, à trancher par le gérant **avant réalisation** :

- **(a)** garder le commentaire comme motif de sortie (règle 7735809139). Simple, sans effet visible ; mais la séparation des responsabilités a un trou que la garde serveur ne peut pas fermer.
- **(b)** le commentaire devient une justification seulement : la ligne reste « à traiter » jusqu'à une validation habilitée. La case « Justifié » du Cockpit devient « justifié, en attente de validation ». C'est la proposition, cohérente avec D4 et avec la finalité de `v_caisse_ecart_non_justifie` (§1.2), qui reste, elle, la vue de la justification.

**Effet de (b)** : les lignes commentées mais jamais validées **reviennent** dans la vue. Leur nombre n'est pas connu (requête R6, §5.3) ; il doit être mesuré sur Test, puis en Production avec un GO et filtré par site, et montré au gérant. (b) demande aussi un changement du Cockpit et du Brief (libellé de la case), dans le lot de l'étape 3 de #619.

---

## 4. La borne de 14 jours (D1 : retirée)

**Décision D1 : la borne est retirée**, selon la nouvelle règle de traitement. Aucun écart non résolu ne disparaît par le seul passage du temps. « Aucun écart en plus » est **à confirmer en recette**.

Comptes de Guardian (7735736071, 7735793845, 7738290087) sur le site audité :

| Mesure | Ancienne règle (commentaire seul) | Règle du côté dominant (version précédente de cette fiche) |
|---|---|---|
| Visibles aujourd'hui, borne de 14 jours | 2 (dont 1 déjà validé) | **1** |
| Ajoutés si l'on retire la borne | **+33**, tous validés (27 anomalie, 6 critique) ; ancienneté : 9 entre 15 et 30 jours, 17 entre 31 et 90, 7 au-delà de 90 | **+0**, plus **1 cas** : la seule ligne des 33 dont la revalidation est postérieure à la validation |
| Doublons (site, date, quart) | 0 | 0 |

**Ce que ces comptes ne disent pas encore**, sous la règle de cette version :

1. **Le côté secondaire.** Les comptes ont été pris avec une règle sur le seul côté dominant. Une ligne ancienne validée sur son côté dominant, dont l'autre côté porte un écart non validé, **entre** désormais. Guardian compte 105 validations pour 35 audits validés (global, piste et boutique) ; 105 = 35 × 3 laisse penser que chaque audit validé l'est des deux côtés, mais le commentaire ne le dit pas. **À mesurer** (requête R7).
2. **Le cas de revalidation.** Il entre, **quel que soit son côté**, si ce côté porte un écart non nul.
3. **Les validations non reconnues** (§3.4, requête R5) et **les lignes commentées non validées** (§3.5, requête R6) : attendues à 0 pour les premières, inconnues pour les secondes.

**Lecture.** Avec la borne, un écart validé puis modifié, redevenu à traiter, disparaît après 14 jours. Sans la borne, il reste. C'est l'effet recherché par D1. Le classement par âge (le non-grave ancien dans « Suivre », section « À recontrôler », D1 de Guardian 7735793845) appartient à l'écran (B3-4), pas à la vue.

**Ordre** (D3 de #619) : la borne est retirée à l'**étape 4**, après la garde des droits (étape 2) et le regroupement « Audits du quart » qui supprime le masquage du Brief (étape 3). L'ancienne réserve de cette fiche sur le filtre de dédoublonnage du Brief (un écart ancien masqué à tort par un signal qui ne le concerne pas) tombe donc avec l'étape 3.

**Lien avec B3 §3 et 8.4** : la borne de la vue et le délai sans mesure des signaux caisse (3 jours, validé en D3 de B3) sont **deux choses différentes**. Ce lot ne touche pas aux 3 jours.

---

## 5. Simulation avant/après, à jouer sur Test

**Rien n'est joué pour cette fiche.** C'est la méthode proposée pour B3-4bis, après revue de Guardian et sur **Test uniquement**.

### 5.1 Méthode

1. Sur Test, créer **un site fictif dédié**, par exemple `recette-vue-caisse`, ou réutiliser un site de recette existant. Montants fictifs ronds, aucun employé réel. Il faut **trois comptes de recette** dans `employees` sur ce site : un manager « M » (le validateur habilité, jamais placé dans les équipes du jeu), un manager « P » (placé dans `employes_boutique` des lignes F19), un caissier « K ».
2. Insérer les lignes du jeu 5.2 **par le chemin normal**, des `insert` sur `audits_caisse` en rôle `postgres` de Test. Ensuite, mettre à jour pour produire les validations et les revalidations, comme Verify le ferait. La revalidation doit naître du **déclencheur**, en modifiant `ecart_<c>_valide` après validation, jamais par écriture directe de la colonne. En rôle `postgres`, `auth.uid()` est nul : le déclencheur de #623 laisse passer (R5), ce qui permet d'écrire les validations non reconnues de F18 à F20, qui imitent des validations anciennes.
3. Lire `v_caisse_ecart_a_traiter` filtrée sur le site fictif **avant** la migration : c'est le résultat « avant ».
4. Appliquer le projet de l'annexe A **dans une transaction**, relire la vue (résultat « après »), puis **`rollback`**. La migration n'est appliquée sur Test pour de bon qu'après accord explicite (B3-4bis).
5. Supprimer les lignes fictives. Ces suppressions portent sur un site de recette ; elles sont autorisées seulement pour ces données.
6. Contrôler `security_invoker` après la transaction : `select reloptions from pg_class where relname = 'v_caisse_ecart_a_traiter'` doit contenir `security_invoker=true`. Contrôler aussi les privilèges (`information_schema.role_table_grants`, qui ment par omission, donc compléter par `has_table_privilege('anon', …, 'select')` = faux).
7. Lire la vue **en se faisant passer pour le manager M** (`set local role authenticated` et `request.jwt.claims`), pas seulement en `postgres`, pour éprouver la dépendance de lecture du §3.4. Cela demande un compte Auth pour M sur Test, non vérifié.

### 5.2 Jeu fictif et résultat attendu

« Récent » veut dire daté d'hier, « ancien » de 40 jours. Sauf mention contraire : piste dominante avec un écart non nul, `ecart_boutique` **nul (absent)**, validations faites par M, aucun commentaire.

| # | Cas | Avant (règle actuelle) | Après (proposition : P2, P7 b, P8) | États attendus (piste / boutique) |
|---|---|---|---|---|
| F1 | critique, récent, rien de validé | visible | **visible** | non_valide / sans_ecart |
| F2 | anomalie, récent, **commentaire rempli**, rien de validé | absent | **visible** (P7 b) ; absent si P7 a | non_valide / sans_ecart |
| F2b | anomalie, récent, commentaire rempli, piste validée | absent | absent | — |
| F3 | anomalie, récent, piste validée | visible | **absent** | — |
| F3b | F3 avec `ecart_boutique` = 0 (présent, nul), boutique jamais validée | visible | **absent** (un écart nul ne retient pas la ligne) | — |
| F4 | anomalie, récent, piste validée puis écart piste modifié (revalidation posée par le déclencheur) | visible | **visible** | revalidation_requise / sans_ecart |
| F5 | anomalie, récent, boutique non nulle et **seule** validée | visible | **visible** | non_valide / valide |
| F6 | anomalie, récent, boutique non nulle ; piste validée, boutique validée puis modifiée | visible | **visible** (le côté secondaire compte) | valide / revalidation_requise |
| F7 | critique, **ancien**, rien de validé | absent | **visible** | non_valide / sans_ecart |
| F8 | critique, ancien, piste validée | absent | absent | — |
| F9 | anomalie, ancien, piste validée puis modifiée | absent | **visible** | revalidation_requise / sans_ecart |
| F10 | conforme, récent | absent | absent | — |
| F11 | anomalie, récent, boutique dominante validée, `ecart_piste` nul | visible | **absent** | — |
| F12 | anomalie, récent, **validation globale seule** (`valide_le`, `valide_par` = M), colonnes de côté nulles | visible | **absent** (secours D3, sous condition de recette) | — |
| F13 | F3 puis piste revalidée après la modification | visible | **absent** | — |
| **F14** | **jeu dédié D2** : anomalie, récent, piste dominante validée ; boutique porte un **écart distinct, non nul, plus petit, non validé** | visible | **visible** | valide / non_valide |
| F15 | F14 avec la boutique validée aussi | visible | **absent** | — |
| F16 | critique, ancien, F14 | absent | **visible** | valide / non_valide |
| F17 | anomalie, récent, boutique non nulle ; piste validée, **global rempli**, boutique nulle (global ambigu) | visible | **visible** | valide / a_examiner |
| F18 | anomalie, récent, validation globale seule **sans signature** (`valide_par` nul) | visible | **visible** | a_examiner / sans_ecart |
| F19 | anomalie, récent, piste validée par **P, présent en boutique** sur ce quart | visible | **visible** | a_examiner / sans_ecart |
| F20 | anomalie, récent, piste validée par **K, caissier** | visible | **visible** | a_examiner / sans_ecart |
| F21 | critique, récent, `ecart_piste` et `ecart_boutique` nuls ou à zéro, rien de validé | visible | **visible** (aucune validation) | sans_ecart / sans_ecart |
| F22 | F21 avec la piste validée par M | visible | **absent** | — |

Totaux attendus sur le site fictif (F13 est un état ultérieur de F3 et ne s'ajoute pas) :

- **Avant** : 16 (F1, F3, F3b, F4, F5, F6, F11, F12, F14, F15, F17, F18, F19, F20, F21, F22).
- **Après, proposition (P7 b)** : 14 (F1, F2, F4, F5, F6, F7, F9, F14, F16, F17, F18, F19, F20, F21).
- **Après, si P7 (a)** : 13 (F2 sort).

Pour chaque variante refusée, l'épreuve doit voir la différence (§7.1) :

- règle du **seul côté dominant** (version précédente) : F6, F14 et F16 disparaissent à tort ;
- **toute validation compte** (ancien P4 a) : F18, F19 et F20 disparaissent à tort ;
- **global accepté même ambigu** : F17 disparaît à tort ;
- **borne de 14 jours remise** : F7, F9 et F16 disparaissent à tort ;
- clause « au moins une validation » oubliée : F21 disparaît à tort.

F12, F18, F19 et F20 demandent des écritures que Verify ne fait plus (global sans côté, validation sans signature, validateur non habilité). Ce sont les seuls cas qui contournent le chemin normal. Ils existent pour éprouver le secours D3 et la reconnaissance D4.

### 5.3 Requêtes de contrôle (lecture seule sur Test)

- **R1**, la liste : `select audit_id, date, quart, statut, cote_dominant, etat_piste, etat_boutique from v_caisse_ecart_a_traiter where site = '<site fictif>' order by date, quart`.
- **R2**, sur un site de Test réel, en lecture seule : comptes avant/après dans la transaction (`count(*)`, et `count(*) filter (where date < current_date - 14)`).
- **R3**, l'effectif du secours global : `count(*) filter (where valide_le is not null and valide_le_piste is null and valide_le_boutique is null)` sur `audits_caisse`, et le même compte avec `valide_par is null`. Attendu : 0.
- **R4**, la revalidation : `count(*) filter (where revalidation_requise_piste_le is not null or revalidation_requise_boutique_le is not null)`, puis la même chose avec `<= valide_le_<c>`. Attendu : 0 pour la seconde.
- **R5**, les validations non reconnues : nombre de lignes `anomalie` ou `critique` dont un `valide_le_<c>` est non nul et dont `valide_par_<c>` est nul, ou ne désigne pas un manager ou un gérant du site, ou figure dans l'une des trois équipes de la ligne. Attendu : 0 (Guardian, Production).
- **R6**, les lignes commentées non validées : nombre de lignes `anomalie` ou `critique` avec un commentaire non vide et qui ne sont pas résolues au sens du §3.1. **Inconnu.** C'est l'effet de P7 (b).
- **R7**, le côté secondaire : nombre de lignes dont le côté dominant est fermé et dont l'autre côté porte un écart non nul non fermé. **Inconnu.** C'est l'effet de D2.

R5, R6 et R7 sont les trois mesures qui confirment ou infirment « aucun écart en plus » (D1). Elles se jouent sur Test, puis en Production avec un GO et filtrées par site, avant toute application.

### 5.4 Attendu en Production (selon l'audit de Guardian, non vérifié par cette fiche)

- Guardian (7738290087) : Cockpit, 2 écarts visibles aujourd'hui puis **1** (le critique non validé) ; Brief et Accueil, `nbCritiquesCaisse` = **1** avant comme après.
- Sans la borne : le cas de revalidation entre si son côté porte un écart non nul (total 2).
- Plus R6 (P7 b) et R7 (D2) : **inconnus**. Le total après application n'est donc pas encore prévisible. Il faut ces deux mesures avant de présenter le GO de Production.

---

## 6. Effets sur Cockpit, Brief et Accueil

Les trois pages lisent la vue par un seul chargeur : `NexusConseillerDonnees.chargerCandidatsCaisse` (`nexus-conseiller-donnees.js:157-161`, `select('*').eq('site', …)`, rend `{ raw, normalises }`). Le Brief et l'Accueil y passent par `nexus-brief-donnees.js:117-118`. Aucun autre fichier applicatif ne nomme la vue.

**La forme de la liste change peu** : les douze colonnes actuelles gardent leur nom, leur ordre et leur type. Deux colonnes s'ajoutent **à la fin** (`etat_piste`, `etat_boutique`, P8). Le normaliseur ne lit que des champs nommés (`audit_id`, `date`, `quart`, `statut`, `ecart_total`, `cote_dominant`, `montant_dominant`, `employee_nom`) ; les colonnes ajoutées sont ignorées tant qu'un écran ne les lit pas. Aucun écran n'a besoin d'être modifié pour lire la nouvelle vue. Les afficher (« côté piste validé, côté boutique à traiter ») est une évolution d'écran, dans le lot de l'étape 3 de #619.

### 6.1 Cockpit (`NEXUS-Cockpit-v2.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:838` | lit `caisse` avec `signalerErreur: true` | aucun |
| `:946-949` | `candidatsCaisse = normalises` : une carte « Contrôler cet écart » par ligne, urgence « Maintenant » si critique, « Aujourd'hui » sinon | les écarts résolus disparaissent. Les écarts anciens non résolus, partiellement résolus ou à examiner apparaissent |
| `:950`, `:1554` | `DATE_CAISSE` = date la plus récente de `raw` | sans la borne, la date peut être ancienne : la fraîcheur affichée dira la vérité |
| `:965` | `NexusClassement.ordonnerPlans` | rang inchangé pour les lignes restantes |
| `:1995-2015` | la case « Justifié » écrit `commentaire` | **P7** : (a) inchangée ; (b) la ligne reste, le libellé doit changer (étape 3 de #619) |

**Les écarts anciens** : sans la borne, un écart de plus de 14 jours devient une carte du jour. Le rangement par âge (« À recontrôler », hors total) appartient à B3-4. L'ordre D3 de #619 place le retrait de la borne en étape 4, après le regroupement de l'étape 3.

### 6.2 Brief (`NEXUS-Brief-v1.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:762` | charge la vue | aucun |
| `:909` (et `:804` pour la version enregistrée) | `nbCritiquesCaisse` = nombre de lignes `critique` dans `raw` | il compte les critiques **non résolus**, de tout âge (D6) |
| `:1041-1043` | masque les lignes dont le numéro de quart porte un signal caisse qualifié | **supprimé** par l'étape 3 de #619 (regroupement « Audits du quart »), avant ce lot |
| `:1067` | `signauxDecisionsMoteurs.caisse` | inchangé |
| `:1089` | listes Décision et Watchlist | les écarts résolus n'y apparaissent plus |

**Secteur Opérations et boussole** (D6, compteurs de risques actifs) :

- `nexus-secteurs-moteur.js:594` : « Sous contrôle » devient « À corriger » dès que `nbCritiquesCaisse > 0`.
- `:629` et `:660` : phrase de risque « N écart(s) de caisse critique(s) ».
- `nexus-boussole-moteur.js:85` : pénalité de `min(40, nbCritiquesCaisse × 15)` dans `scoreRisques`.

**Décision D6** : ces compteurs comptent les risques **actifs**. Un critique valablement résolu n'y compte plus ; un critique non résolu y compte quel que soit son âge. Les montants historiques, les observations, les justificatifs et les décisions restent dans `audits_caisse`. **Ni les règles de paie ni les agrégats financiers historiques ne sont touchés** : ils ne lisent pas la vue (§6.4).

### 6.3 Accueil (`NEXUS-App-v1.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:2435` | charge la vue. Une panne donne `null` | aucun |
| `:2484` | `nbCritiquesCaisse` depuis `raw`, envoyé à `construireEtatsDomaines` (`:2024`, `:2035`) puis au secteur Opérations | même effet que dans le Brief (D6) |
| — | les candidats normalisés ne sont pas utilisés par le Conseiller de l'Accueil | aucun |

### 6.4 Ce qui ne bouge pas

- `nexus-risques-donnees.js` (agrégation des signaux) lit `audits_caisse` directement, **pas** la vue. Les signaux `caisse:quart:N` ne changent pas.
- Verify, Mes caisses, régularisations, paie et RP-1 ne lisent pas la vue.
- `v_caisse_ecart_non_justifie` et son générateur de messages (D5, §1.2).
- Le lot moteur des dépendances (#613) décrit la ligne `ecart_caisse` avec `source: v_caisse_ecart_a_traiter` et `date_donnee` = `c.date`. Le nom et la colonne `date` restent identiques. **Aucune reprise** de #613 n'est nécessaire.

---

## 7. Plan de test et épreuve de la définition

### 7.1 Épreuve SQL de la définition (Test, transaction annulée)

Outil proposé : `outils/epreuve-vue-caisse-a-traiter/executer.sh`, sur le modèle de `outils/epreuve-revalidation-20261008/executer.sh`.

- Il joue le jeu 5.2 dans une transaction et applique le projet de l'annexe A.
- Il **affirme ligne par ligne** la présence ou l'absence de chaque F*n*, et les deux colonnes d'état. Un simple total ne suffit pas : un total juste peut cacher deux erreurs qui se compensent.
- Il affirme `security_invoker=true`, l'absence de `select` pour `anon`, et le nombre et l'ordre des colonnes (douze inchangées, puis les deux ajoutées).
- Il se termine par `rollback`, et rend une ligne de verdict lisible (`VUE_CAISSE_OK` ou `VUE_CAISSE_ROUGE`), jamais un `raise` seul.
- **Il doit rougir** pour chacune des variantes refusées de §5.2 : seul côté dominant, toute validation compte, global ambigu accepté, borne remise, clause « au moins une validation » oubliée. Chaque variante se joue en mutant de la définition dans la même transaction.

### 7.2 Épreuve de dépôt (Node, sans base)

`test_vue_caisse_a_traiter_definition_<date>.js` lit le fichier de migration et affirme :

- la présence de `security_invoker = true` dans la clause `with` ;
- la condition sur `revalidation_requise_<c>_le` pour **les deux** côtés ;
- le contrôle de rôle, de site et des trois équipes (`employes_piste`, `employes_boutique`, `employes_renfort`) pour `valide_par_piste`, `valide_par_boutique` et `valide_par` ;
- l'absence de `14 days` ;
- l'absence de tout `update`, `insert` ou `delete` (aucune clôture du passif).

C'est une épreuve de texte, pas une preuve de comportement. Elle complète 7.1.

### 7.3 Ce que la migration rougira sans être un défaut

Ajouter une migration rougit les épreuves de **manifeste et d'empreinte** des migrations. C'est connu et attendu pour tout lot de migrations. Il faut le dire dans la PR, pas le contourner. **Pas de réconciliation** dans ce lot.

### 7.4 Tests applicatifs existants

Ils simulent la vue par des doubles et **ne doivent pas être retouchés** :

- `test_cockpit_2b_lectures_20261214.js` (liste blanche des tables `:90`, qui ne liste pas les colonnes), `test_cockpit_2c_rupture_stock_20261214.js`, `test_cockpit_2d_dates_courtes_20261214.js`, `test_cockpit_3b_etat_20261214.js`, `test_cockpit_3c_gestes_20261214.js`, `test_cockpit_4b_quater_chargement_20261214.js`, `test_cockpit_lot0bis_20261214.js` ;
- `test_pulse_etats_20261213.js:122` ;
- `test_conseiller_donnees_signaler_erreur_20261214.js` ;
- `test_conseiller_precharge_contexte_v2229.js:24`.

Les douze colonnes étant inchangées et les deux nouvelles ajoutées à la fin, ils doivent rester verts sans modification. **S'ils rougissent, c'est un défaut de la migration.**

### 7.5 Recette navigateur croisée (rail, après application sur Test ; étape 5 de #619)

Verify, Cockpit, Brief et Accueil, en Jour et en Nuit, sur mobile et sur bureau :

1. Valider le côté dominant d'un écart qui n'a qu'un côté : la carte disparaît du Cockpit et du Brief ; `nbCritiquesCaisse` baisse si l'écart était critique.
2. Même geste sur un écart à deux côtés non nuls : la carte **reste** (partiellement résolue) ; valider l'autre côté la fait disparaître.
3. Modifier l'écart retenu d'un côté validé : la carte revient, Verify affiche « nouvelle validation requise ».
4. Revalider : la carte disparaît.
5. Avec le compte d'un manager présent sur le quart : Verify refuse (garde de #623), la carte reste.
6. Cocher « Justifié » : selon P7, la carte disparaît (a) ou reste avec la mention « justifié, en attente de validation » (b).

### 7.6 La garde de rôle

L'épreuve de forme sur la RLS d'écriture et les déclencheurs d'`audits_caisse`, qui doit rougir si cette RLS change, est désormais **dans la fiche des droits de validation** (#623, §7.1, verdict `DROITS_VALIDATION_OK` ou `DROITS_VALIDATION_ROUGE`). Elle n'est pas répétée ici.

Cette vue ajoute sa propre défense, de lecture : même si la RLS s'ouvrait, une validation non habilitée ne ferait pas sortir la ligne (F19, F20). L'épreuve 7.1 le vérifie.

---

## 8. Ce que cette fiche n'a pas vérifié

- **Aucune donnée réelle.** Tous les comptes de Production viennent de Guardian (7735736071, 7735793845, 7738025454, 7738290087). Je ne les ai pas relus.
- **R5, R6 et R7** : non mesurés. R6 et R7 sont inconnus et décident du total après application.
- **Le côté de la ligne en revalidation** : inconnu.
- **R3, l'effectif du secours global** : non mesuré, attendu 0.
- **La visibilité d'`employees` pour le contrôle `habilite()`** sous la RLS de la personne qui lit (`security_invoker`). Non vérifiée. Le sens d'échec est sûr (une ligne de trop).
- **Le type de `audits_caisse.site` face à `employees.site_id`** : le projet les compare directement, comme les politiques RLS existantes (`site = current_employee_site_id()`). À confirmer par l'épreuve 7.1.
- **Le comportement de `create or replace view` sur les `reloptions`** : d'après la documentation de Postgres, les options absentes de la clause `with` sont remises à zéro. Le projet répète donc `with (security_invoker = true)`. À confirmer par 7.1.
- **L'ajout de colonnes à la fin par `create or replace view`** : permis par Postgres tant que les colonnes existantes gardent nom, ordre et type. À confirmer par 7.1.
- **Les privilèges après remplacement** : conservés par `create or replace view`. À confirmer par 7.1.
- **`NEXUS-Centre-Intelligence-v1.html`** : je n'ai pas vérifié qu'il est encore servi, ni l'état des droits `anon` des fonctions du générateur après le socle.
- **Aucun compte Auth de recette** (M, P, K) n'a été vérifié sur Test.
- **Aucune suite applicative** n'a été jouée contre une vraie vue. Seuls les doubles existent.

---

## 9. Décisions et points à arbitrer

### 9.1 Décidé par le gérant (7738290087)

| # | Sujet | Décision | Où dans la fiche |
|---|---|---|---|
| D1 | Borne de 14 jours | retirée ; « aucun écart en plus » à confirmer en recette | §4, R5 à R7 |
| D2 | Côté dominant | qualification principale ; les deux côtés comptent pour la résolution ; jeu dédié | §3.2, F14 à F16 |
| D3 | Validation globale | secours, sous condition de recette, habilitée, sans ambiguïté, provenance affichée | §3.3, F12, F17, F18 |
| D4 | Autorité | « toute validation compte » refusé ; garde serveur (#623) ; aucune invalidation automatique | §3.4, F19, F20 |
| D5 | `v_caisse_ecart_non_justifie` | non modifiée, finalité documentée | §1.2 |
| D6 | Brief et Accueil | compteurs de risques actifs ; historique, paie et agrégats intacts | §6.2, §6.3 |

Les anciens P1 (borne), P4 (rôle), P5 (vue sœur) et P6 (Opérations) sont tranchés par D1, D4, D5 et D6. L'ancien P3 (repli global) est remplacé par D3.

### 9.2 Restant à arbitrer

| # | Question | Options | Proposition |
|---|---|---|---|
| P2 | Un côté à **écart nul** doit-il être validé pour que la ligne soit résolue ? | (a) non, rien n'y est constaté ; (b) oui, comme Verify le présente | **(a)**, avec la clause « au moins une validation » (F21, F22) |
| P7 | Le motif « Justifié » (commentaire) fait-il sortir la ligne ? (conflit C8 de #623) | (a) oui, règle 7735809139 ; (b) non, c'est une justification, la validation reste due | **(b)**, après mesure de R6 et présentation au gérant |
| P8 | Afficher l'état de chaque côté | (a) ajouter `etat_piste` et `etat_boutique` à la fin de la vue ; (b) vue strictement identique en forme | **(a)** : sans elles, une ligne partiellement résolue ressemble à une ligne intacte |
| P9 | Les anciennes validations non reconnues (R5 non nul, validations sans signature) | (a) la ligne revient « à examiner », la validation reste écrite ; (b) les reconnaître par exception, nommément | à arbitrer **après** mesure. Attendu : 0 ligne, hors validations sans signature |

---

## Annexe A : texte SQL proposé

> **PROJET, NON EXÉCUTÉ.** Ce texte n'est appliqué nulle part : ni sur Test, ni en Production. Il ne doit pas être copié dans `supabase/migrations/` avant l'arbitrage de P2, P7, P8 et P9, la recette du secours global (D3) et l'étape 2 (#623). Il implémente les propositions : P2 (a), P7 (b), P8 (a), borne retirée (D1).

```sql
-- PROJET, NON EXÉCUTÉ — fiche request-41 / request-45, docs/conception/cockpit/refonte-ux/fiche-migration-vue-caisse.md
-- « Résolu » côté par côté : chaque côté qui porte un écart est fermé par une
-- validation habilitée (manager ou gérant du site, absent du quart), sans
-- revalidation postérieure ; validation globale en secours seulement.
-- Aucune ligne d'audits_caisse n'est écrite.
-- Les douze colonnes existantes gardent nom, ordre et type ; deux colonnes
-- d'état sont ajoutées à la fin. security_invoker est répété : les options
-- absentes de la clause WITH sont remises à zéro par create or replace.

create or replace view public.v_caisse_ecart_a_traiter
with (security_invoker = true)
as
with base as (
  select ac.*,
         case when abs(ac.ecart_piste) >= abs(ac.ecart_boutique) then 'piste' else 'boutique' end as cote_dom,
         (ac.ecart_piste    is not null and round(ac.ecart_piste::numeric, 2)    <> 0) as ecart_p,
         (ac.ecart_boutique is not null and round(ac.ecart_boutique::numeric, 2) <> 0) as ecart_b,
         coalesce(ac.employes_piste,    '[]'::jsonb)
           || coalesce(ac.employes_boutique, '[]'::jsonb)
           || coalesce(ac.employes_renfort,  '[]'::jsonb) as presents
    from public.audits_caisse ac
   where ac.statut in ('anomalie', 'critique')
),
reconnu as (
  -- R1 et R3 de la fiche droits de validation (#623), relus à la lecture.
  select b.*,
         exists (select 1 from public.employees v
                  where v.id = b.valide_par_piste and v.role in ('manager', 'gerant')
                    and v.site_id = b.site and not (b.presents ? v.id::text)) as hab_p,
         exists (select 1 from public.employees v
                  where v.id = b.valide_par_boutique and v.role in ('manager', 'gerant')
                    and v.site_id = b.site and not (b.presents ? v.id::text)) as hab_b,
         exists (select 1 from public.employees v
                  where v.id = b.valide_par and v.role in ('manager', 'gerant')
                    and v.site_id = b.site and not (b.presents ? v.id::text)) as hab_g
    from base b
),
fermeture as (
  select r.*,
         (r.valide_le_piste is not null and r.hab_p
          and (r.revalidation_requise_piste_le is null
               or r.revalidation_requise_piste_le <= r.valide_le_piste))       as ferme_p,
         (r.valide_le_boutique is not null and r.hab_b
          and (r.revalidation_requise_boutique_le is null
               or r.revalidation_requise_boutique_le <= r.valide_le_boutique)) as ferme_b,
         -- Secours D3 : la validation globale est la seule de la ligne, signée,
         -- habilitée, et aucune revalidation n'est en cours.
         (r.valide_le is not null and r.hab_g
          and r.valide_le_piste is null and r.valide_le_boutique is null
          and r.revalidation_requise_piste_le is null
          and r.revalidation_requise_boutique_le is null)                       as ferme_g
    from reconnu r
),
etat as (
  select f.*,
         case
           when f.ferme_p then 'valide'
           when f.ferme_g then 'valide_global'
           when f.valide_le_piste is not null and f.hab_p then 'revalidation_requise'
           when f.valide_le_piste is not null or f.valide_le is not null then
             case when f.ecart_p or f.valide_le_piste is not null then 'a_examiner' else 'sans_ecart' end
           when not f.ecart_p then 'sans_ecart'
           else 'non_valide'
         end as etat_p,
         case
           when f.ferme_b then 'valide'
           when f.ferme_g then 'valide_global'
           when f.valide_le_boutique is not null and f.hab_b then 'revalidation_requise'
           when f.valide_le_boutique is not null or f.valide_le is not null then
             case when f.ecart_b or f.valide_le_boutique is not null then 'a_examiner' else 'sans_ecart' end
           when not f.ecart_b then 'sans_ecart'
           else 'non_valide'
         end as etat_b
    from fermeture f
)
select t.id as audit_id,
       t.site,
       t.date,
       t.quart,
       t.statut,
       t.ecart_piste,
       t.ecart_boutique,
       t.ecart_total,
       t.cote_dom as cote_dominant,
       greatest(abs(t.ecart_piste), abs(t.ecart_boutique)) as montant_dominant,
       e.id as employee_id,
       e.nom as employee_nom,
       t.etat_p as etat_piste,
       t.etat_b as etat_boutique
  from etat t
  left join public.employees e on e.id =
       case
         when t.cote_dom = 'piste' then
           case when jsonb_array_length(coalesce(t.employes_piste, '[]'::jsonb)) = 1
                then (t.employes_piste ->> 0)::uuid end
         else
           case when jsonb_array_length(coalesce(t.employes_boutique, '[]'::jsonb)) = 1
                then (t.employes_boutique ->> 0)::uuid end
       end
 where not (
         (not t.ecart_p or t.ferme_p or t.ferme_g)          -- côté piste fermé
     and (not t.ecart_b or t.ferme_b or t.ferme_g)          -- côté boutique fermé
     and (t.ferme_p or t.ferme_b or t.ferme_g)              -- au moins une validation reconnue
       );
-- P7 (b) : le commentaire ne fait plus sortir la ligne.
-- Pour P7 (a), ajouter :  and (t.commentaire is null or btrim(t.commentaire) = '')
-- Borne de 14 jours retirée (D1).

comment on view public.v_caisse_ecart_a_traiter is
  'Écarts anomalie/critique non résolus : un côté qui porte un écart n''est pas fermé par une '
  'validation habilitée (manager ou gérant du site, absent du quart) sans revalidation postérieure ; '
  'validation globale en secours seulement. Résolution, pas justification (voir v_caisse_ecart_non_justifie). '
  'Lecture seule (jointure), security_invoker.';

-- Retour arrière : recréer la définition de 20260731174437_remote_schema.sql:11-40
-- avec la même clause with (security_invoker = true). Les deux colonnes ajoutées
-- imposent alors un drop view puis create view, et la reprise des privilèges
-- (create or replace ne retire pas de colonne) : à écrire dans la migration de retour.
```

**Justification, clause par clause**

- **`base`** : `cote_dom` est la même formule qu'aujourd'hui, `>=` compris : à égalité, piste l'emporte. Le filtre de statut est descendu ici pour ne contrôler les validations que des lignes utiles. `presents` réunit les trois équipes de la ligne (R3).
- **`reconnu`** : trois `exists` sur `employees`, un par signature. Une signature nulle ne trouve rien et n'est donc jamais reconnue. Le contrôle reprend exactement R1 (rôle et site) et R3 (absent des trois équipes) de #623.
- **`fermeture`** : un côté est fermé par sa propre validation reconnue, sans revalidation postérieure. Le global ne ferme rien s'il existe une validation de côté (D3, « sans ambiguïté »).
- **`etat`** : les deux colonnes ajoutées. Une validation présente mais non reconnue, ou un global ambigu, donne `a_examiner`. Un global sur une ligne sans écart de ce côté n'est pas une ambiguïté pour ce côté (`sans_ecart`).
- **`where not (…)`** : « à traiter » est la négation de « résolu » (§3.1). La clause « au moins une validation » retient une ligne critique sans écart chiffré.
- **`left join employees`** : la jointure de l'employé désigné est inchangée. La vue reste une jointure, donc non modifiable automatiquement.
- **Aucun `update`, `grant` ni `revoke`** : la migration ne valide, ne commente et ne clôt rien ; les privilèges sont conservés (à confirmer en 7.1).
- **Le commentaire de vue** décrit la nouvelle règle et renvoie à la vue de justification. L'ancien disait « 14 derniers jours ».
