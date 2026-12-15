# Fiche de migration : `v_caisse_ecart_a_traiter`, « traité » côte par côte

**Demande** : request-41. **Branche du lot** : `claude/cockpit-b3-fiche-migration-vue-caisse`.
**Nature** : document seul. Aucun code, aucune migration appliquée, aucune lecture de Production pour cette fiche.
Le SQL de l'annexe A est un **projet, non exécuté**.

**Sources lues**

- Guardian, commentaires 7735793845 (D4, D5), 7735809139 (règle métier confirmée), 7735736071 (audit en lecture seule de Production) et 7738025454 (contrôle de la garde de rôle, P4). Cette fiche n'en reprend que des **comptes**, jamais un montant ni un nom.
- Fiche B3 (#615) : §3 (borne de 14 jours), §4 famille A, §6.1 B3-4 et B3-4bis, points 8.4, 8.6, 8.7 et 8.8.
- Fiche du lot moteur des dépendances (#613) : ligne `ecart_caisse` de §1.
- Le dépôt à `origin/production` dbd88a3b96715552ad51d8546cfb004b67461497.

---

## 1. Ce que fait la vue aujourd'hui

Définition en vigueur : `supabase/migrations/20260731174437_remote_schema.sql:11-40`. La création d'origine est `20260728222354_creer_vue_caisse_ecart_a_traiter.sql`.

Une ligne d'`audits_caisse` sort de la vue si **trois conditions** sont réunies :

1. `statut` vaut `anomalie` ou `critique` ;
2. `commentaire` est nul ou blanc ;
3. `date >= current_date - 14 jours`.

La vue ne lit **aucune colonne de validation**. Un écart validé par le manager ou le gérant dans Verify reste donc « à traiter » tant que personne n'a écrit de commentaire. Guardian le constate en Production : sur 2 lignes visibles aujourd'hui, **1 est déjà validée**.

Colonnes exposées, dans cet ordre : `audit_id`, `site`, `date`, `quart`, `statut`, `ecart_piste`, `ecart_boutique`, `ecart_total`, `cote_dominant`, `montant_dominant`, `employee_id`, `employee_nom`.

- `cote_dominant` vaut `piste` si `abs(ecart_piste) >= abs(ecart_boutique)`, sinon `boutique`.
- `employee_*` vient d'un `left join employees` sur l'unique employé du côté dominant. S'il y en a plusieurs, ces colonnes sont nulles.

Propriétés à conserver :

- `security_invoker = true` (`20261125180000_rls_lot3_vues_security_invoker.sql:31`). La vue applique la RLS d'`audits_caisse` et d'`employees` de la personne qui lit.
- Aucun accès `anon` (`20260904105148_urgence_revoquer_acces_anonyme_vues_security_definer.sql:13` et `:33`).
- La vue est une **jointure** (`audits_caisse` × `employees`). Elle n'est donc **pas modifiable automatiquement** par Postgres, même si l'audit montre des privilèges d'écriture accordés. Elle ne sert qu'en lecture.
- Guardian : **aucune autre vue SQL** ne lit cette vue.

La vue sœur `v_caisse_ecart_non_justifie` (`20260731174437_remote_schema.sql:41-53`) porte la même borne de 14 jours et la même absence de validation. Elle **n'est pas dans le périmètre** de cette fiche (voir point P5).

---

## 2. Les colonnes de validation, telles que le code les écrit

| Colonne | Créée par | Écrite par |
|---|---|---|
| `valide_le`, `valide_par`, `ecart_*_valide`, `commentaire_validation` | `20260803152742_audits_caisse_validation_mes_caisses.sql:15` | Verify, **seulement** quand l'autre côté est validé ou absent (`NEXUS-Verify-v1.html:3989-3999`, `!autreExiste \|\| autreValidee`) |
| `valide_le_piste`, `valide_le_boutique` (et `premiere_validation_le_*`, `valide_par_*`, `commentaire_validation_*`) | `20260824131251_split_validation_piste_boutique_audits_caisse.sql`, avec recopie depuis `valide_le` pour les lignes déjà validées | Verify, à chaque validation d'un côté (`NEXUS-Verify-v1.html:3975-3984`) |
| `revalidation_requise_piste_le`, `revalidation_requise_boutique_le` | `20261008150000_audits_caisse_revalidation_si_resultat_change.sql:34-35` | **Seulement** le déclencheur `trg_audits_caisse_revalidation` (`:45-87`) |

Règles du déclencheur, lues dans `:52-83` :

- À l'insertion, les deux colonnes de revalidation sont nulles.
- Si `valide_le_<côté>` change (nouvelle validation ou retrait), la revalidation de ce côté est effacée.
- Sinon, si le côté était validé, sans revalidation en cours, et que son écart retenu change au centime, la revalidation reçoit `now()`.

**Trois conséquences pour la vue :**

1. **Une revalidation non nulle est toujours postérieure à la validation de son côté.** Elle n'est posée que sur un côté déjà validé, et toute nouvelle validation l'efface. Dans les données écrites par ce déclencheur, « `revalidation_requise_*_le` > `valide_le_*` » et « `revalidation_requise_*_le` non nulle » sont équivalents. Le projet SQL écrit quand même la comparaison explicite demandée par la règle : elle reste juste si une écriture hors déclencheur apparaissait un jour.
2. **Le déclencheur ne touche pas `valide_le` global.** Une règle qui accepterait `valide_le` global comme preuve suffisante **masquerait une revalidation** : le côté redemandé resterait « traité » par le global. La règle proposée donne donc la priorité aux colonnes du côté, et ne prend `valide_le` global qu'en repli, quand la colonne du côté est nulle.
3. **Précédent dans la base** : la même définition d'un côté clos existe déjà.
   - `_ecarts_regul_origine` : `valide_le_piste is not null and revalidation_requise_piste_le is null` (`20261008150000_…:135`).
   - RP-1d : `20261212200000_rp1d_bons_clients_compte_piste.sql:58`, `:98`, `:131` ; `20261213100000_rp1d_bis_bons_jours_couverts.sql:35`, `:79`, `:87`.
   - Le repli `coalesce(valide_le_<côté>, valide_le)` existe aussi : `20260914210000_mes_ecarts_caisse_projection_employe.sql:90` et `:101`, repris par `20260916210000_…:87` et `:103`.

La vue n'invente donc pas de nouvelle notion. Elle aligne « à traiter » sur ce que la régularisation et RP-1d appellent déjà « clos ».

---

## 3. Nouvelle définition de « traité »

Règle métier confirmée par Guardian (7735809139), reformulée par côté :

> Un écart est **traité** si le **commentaire** n'est pas vide **ou** si le **côté concerné** est validé par le manager ou le gérant **et** qu'aucune revalidation n'a été demandée après cette validation.
> La validation **ne supprime** ni l'écart ni son historique : la ligne d'`audits_caisse` est inchangée, elle sort seulement de la liste « à traiter ».
> **Aucune clôture automatique du passif** : la migration n'écrit aucune ligne, ne valide rien et ne commente rien.

Écrit en conditions sur une ligne d'`audits_caisse`, pour `c` = côté dominant :

```
valide_c  := coalesce(valide_le_<c>, valide_le)      -- côté d'abord, global en repli
reval_c   := revalidation_requise_<c>_le
cote_traite := valide_c is not null and (reval_c is null or reval_c <= valide_c)

À TRAITER si :
  statut in ('anomalie','critique')
  et commentaire nul ou blanc
  et non cote_traite
```

**Pourquoi le côté dominant.** Toute la vue est déjà construite autour de lui : `cote_dominant`, `montant_dominant`, et l'employé désigné. Le Cockpit et le Brief affichent l'écart du côté dominant (`normaliserCaissePersonne`, `nexus-conseiller.js:921-965`). Si l'on retirait la ligne parce que le côté **non** dominant est validé, on afficherait comme « traité » un écart dont le montant affiché n'a pas été revu.

**Le cas d'un côté non dominant en revalidation.** Le côté dominant est validé et stable, mais l'autre côté a été modifié après validation. La règle proposée fait sortir la ligne, car le côté qui compte est traité. Verify affiche déjà l'invitation à revalider sur le bon côté (`NEXUS-Verify-v1.html:3812-3825`). **Point à arbitrer P2.**

**Quand `cote_dominant` change.** Si un écart retenu est corrigé, le côté dominant peut basculer de l'un à l'autre. La règle s'applique alors au nouveau côté dominant. Un nouveau côté dominant jamais validé fait revenir la ligne. C'est voulu.

**Le repli sur `valide_le` global** ne s'applique qu'aux lignes où la colonne du côté est nulle alors que le global ne l'est pas. Verify ne produit pas cette combinaison : il écrit toujours le côté avant le global. La recopie de `20260824131251` l'a comblée pour le passé. Le repli est une ceinture de sécurité, pas un chemin normal. Sur Test, son effectif doit être compté (§5.3, requête R3) et doit valoir 0. **Point à arbitrer P3** : garder le repli ou le retirer.

**Qui a validé.** La règle dit « validé par le manager ou le gérant ». La vue ne contrôle pas le rôle de `valide_par_<c>`. Elle se fie au fait qu'une validation existe, comme `_ecarts_regul_origine` et RP-1d.

La garde est dans la base, pas dans Verify. Guardian l'a contrôlée en lecture seule de Production (7738025454) :

- sur `audits_caisse`, la politique UPDATE `modification_manager_meme_site` n'autorise que `current_employee_role()` dans (`manager`, `gerant`) **et** le même site ;
- l'INSERT (`ecriture_manager_meme_site`) est restreint de la même façon ;
- le SELECT est réservé au manager et au gérant du site, ou au créateur sur un site qui l'autorise.

Un employé ne peut donc ni lire ni valider un écart, quel que soit le bouton affiché. Les comptes vont dans le même sens : 38 audits validés sur le site, tous par des comptes `manager`, aucun validateur d'un autre rôle ni inconnu. **P4 (a), « toute validation présente compte », est donc acceptable.** Cette confiance dans la RLS d'écriture est une dépendance : l'épreuve 7.6 la rend visible, et doit rougir si cette RLS change.

---

## 4. La borne de 14 jours

Comptes de Guardian (7735736071, 7735793845) sur le site audité, qui a 297 audits :

| Mesure | Ancienne règle (commentaire seul) | Nouvelle règle (commentaire ou côté validé) |
|---|---|---|
| Visibles aujourd'hui, borne de 14 jours | 2 (dont 1 déjà validé) | **1** |
| Ajoutés si l'on retire la borne | **+33**, tous validés (27 anomalie, 6 critique) ; ancienneté : 9 entre 15 et 30 jours, 17 entre 31 et 90, 7 au-delà de 90 | **+0**, plus **1 cas à vérifier** : la seule ligne des 33 dont la revalidation est postérieure à la validation |
| Réellement non traités | 1 (critique, moins de 14 jours) | 1 |
| Doublons (site, date, quart) | 0 | 0 |

**Lecture.**

- Sous l'ancienne règle, la borne était **nécessaire** : la retirer aurait fait entrer 33 écarts validés comme « à traiter ».
- Sous la nouvelle règle, elle **ne masque plus rien de traité**. Sur le site audité, elle ne masquerait qu'un écart **non traité** de plus de 14 jours. Aujourd'hui, aucun n'existe, sauf peut-être le cas de revalidation.
- Le cas de revalidation montre ce que la borne cache : un écart validé puis modifié, donc redevenu à traiter, mais plus vieux que 14 jours. Avec la borne, il reste invisible. Sans la borne, il apparaît.

**Proposition** : retirer la borne de 14 jours dans `v_caisse_ecart_a_traiter`. Ce qui n'est pas traité reste à traiter, quel que soit son âge. C'est cohérent avec D1 de Guardian (7735793845) : le non-grave ancien va dans « Suivre », section « À recontrôler », sans compter dans le total. Cela suppose que l'écran sache classer par âge, ce qui est le travail de B3-4, pas de la vue. **Point à arbitrer P1.**

Deux réserves conditionnent ce retrait :

1. **Le 1 cas de revalidation doit être vu sur Test** avant de conclure (§5). Sans la borne, il apparaîtra dans le Cockpit et le Brief. C'est l'effet recherché, mais il faut le dire au gérant avant qu'il le découvre.
2. **Le filtre de dédoublonnage du Brief change de portée** (§6.2 et fiche de dédoublonnage, request-42). Il compare le seul numéro de quart. Sans la borne, un écart ancien hors de la fenêtre de 30 jours du signal pourrait être masqué par un signal qui ne le concerne pas. Ce risque existe déjà pour les écarts de moins de 14 jours, mais il s'élargit.

L'autre option est de **garder la borne** et de traiter le cas de revalidation à part. C'est plus étroit, mais cela reconduit l'angle mort. L'option intermédiaire est une **borne plus large** (90 jours), qui ne repose sur aucune règle métier écrite. Les trois options sont dans P1.

**Lien avec B3 §3 et 8.4** : la borne de la vue (14 jours) et le délai sans mesure des signaux caisse (3 jours, validé en D3) sont **deux choses différentes**. Le premier dit quels écarts lire. Le second dit quand un signal est trop ancien. Ce lot ne touche pas aux 3 jours.

---

## 5. Simulation avant/après, à jouer sur Test

**Rien n'est joué pour cette fiche.** C'est la méthode proposée pour B3-4bis, après revue de Guardian et sur **Test uniquement**.

### 5.1 Méthode

1. Sur Test, créer **un site fictif dédié**, par exemple `recette-vue-caisse`, ou réutiliser un site de recette existant, pour ne pas polluer les sites de Test réels. Montants fictifs ronds, aucun employé réel : `employes_piste` et `employes_boutique` sont vides ou désignent un employé de recette.
2. Insérer les lignes du jeu 5.2 **par le chemin normal**, des `insert` sur `audits_caisse` en rôle `postgres` de Test. Le déclencheur pose les revalidations à nul. Ensuite, mettre à jour pour produire les validations et les revalidations, comme Verify le ferait. La revalidation doit naître du **déclencheur**, en modifiant `ecart_<c>_valide` après validation, jamais par écriture directe de la colonne.
3. Lire `v_caisse_ecart_a_traiter` filtrée sur le site fictif **avant** la migration : c'est le résultat « avant ».
4. Appliquer le projet de l'annexe A **dans une transaction**, relire la vue (résultat « après »), puis **`rollback`**. La migration n'est appliquée sur Test pour de bon qu'après accord explicite (B3-4bis).
5. Supprimer les lignes fictives. Ces suppressions portent sur un site de recette ; elles sont autorisées seulement pour ces données.
6. Contrôler `security_invoker` après la transaction : `select reloptions from pg_class where relname = 'v_caisse_ecart_a_traiter'` doit contenir `security_invoker=true`. Contrôler aussi les privilèges (`information_schema.role_table_grants`, en se rappelant que cette vue ment par omission, donc compléter par `has_table_privilege('anon', …, 'select')` = faux).

### 5.2 Jeu fictif et résultat attendu

« Récent » veut dire daté d'hier, « ancien » de 40 jours. Le côté dominant est piste sauf mention contraire.

| # | Cas | Avant (règle actuelle) | Après, borne retirée (proposition) | Après, borne gardée |
|---|---|---|---|---|
| F1 | critique, récent, sans commentaire, rien de validé | visible | **visible** | visible |
| F2 | anomalie, récent, commentaire rempli | absent | absent | absent |
| F3 | anomalie, récent, sans commentaire, piste (dominant) validée | **visible** | **absent** | absent |
| F4 | anomalie, récent, sans commentaire, piste validée puis écart piste modifié (revalidation posée par le déclencheur) | visible | **visible** | visible |
| F5 | anomalie, récent, sans commentaire, **boutique seule** validée, piste dominante | visible | **visible** | visible |
| F6 | anomalie, récent, sans commentaire, piste validée, boutique validée puis modifiée (revalidation côté non dominant) | visible | **absent** (règle P2 proposée) | absent |
| F7 | critique, ancien, sans commentaire, rien de validé | absent | **visible** | absent |
| F8 | critique, ancien, sans commentaire, piste validée | absent | absent | absent |
| F9 | anomalie, ancien, sans commentaire, piste validée puis modifiée | absent | **visible** | absent |
| F10 | conforme, récent, sans commentaire | absent | absent | absent |
| F11 | anomalie, récent, sans commentaire, boutique dominante validée | visible | **absent** | absent |
| F12 | anomalie, récent, sans commentaire, `valide_le` global rempli et colonnes de côté nulles (repli) | visible | **absent** (si repli gardé, P3) | absent |
| F13 | F3 puis piste revalidée (nouvelle validation après la modification) | visible | **absent** | absent |

Totaux attendus sur le site fictif :

- **Avant** : 7 (F1, F3, F4, F5, F6, F11, F12).
- **Après, borne retirée** : 5 (F1, F4, F5, F7, F9).
- **Après, borne gardée** : 3 (F1, F4, F5).
- F13 est un état ultérieur de la ligne F3 : il ne s'ajoute pas au total, il confirme que la ligne reste dehors après revalidation.

F13 se joue sur la ligne F3, après la mesure de F3. F12 demande une écriture directe de `valide_le` sans côté, ce que Verify ne fait pas. C'est le seul cas qui contourne le chemin normal, et il n'existe que pour éprouver le repli.

### 5.3 Requêtes de contrôle (lecture seule sur Test)

- **R1**, la liste : `select audit_id, date, quart, statut, cote_dominant from v_caisse_ecart_a_traiter where site = '<site fictif>' order by date, quart`.
- **R2**, sur un site de Test réel, en lecture seule : comptes avant/après dans la transaction (`count(*)`, et `count(*) filter (where date < current_date - 14)`). Cela vérifie que les proportions ressemblent à celles de Guardian.
- **R3**, l'effectif du repli : `count(*) filter (where valide_le is not null and valide_le_piste is null and valide_le_boutique is null)` sur `audits_caisse`. Attendu : 0.
- **R4**, la revalidation : `count(*) filter (where revalidation_requise_piste_le is not null or revalidation_requise_boutique_le is not null)`, puis la même chose avec `<= valide_le_<c>`. Attendu : 0, ce qui confirme §2, conséquence 1.

### 5.4 Attendu en Production (selon l'audit de Guardian, non vérifié par cette fiche)

- Aujourd'hui, **2** lignes visibles. Après la règle, **1** : la ligne déjà validée sort, la critique non traitée reste.
- Si la borne est retirée : **+0** parmi les 33 anciens validés, **plus 1 cas à vérifier**, la seule ligne dont la revalidation est postérieure à la validation. Si cette revalidation porte sur le **côté dominant**, la ligne entre (total 2). Si elle porte sur l'autre côté, elle reste dehors (total 1) avec la règle P2 proposée. L'audit de Guardian ne dit pas de quel côté il s'agit. Il faudra le mesurer, avec un GO et filtré par site, avant l'application en Production.

---

## 6. Effets sur Cockpit, Brief et Accueil

Les trois pages lisent la vue par un seul chargeur : `NexusConseillerDonnees.chargerCandidatsCaisse` (`nexus-conseiller-donnees.js:157-161`, `select('*').eq('site', …)`, rend `{ raw, normalises }`). Le Brief et l'Accueil y passent par `nexus-brief-donnees.js:117-118`. Aucun autre fichier applicatif ne nomme la vue. Les tests qui la simulent sont listés en §7.4.

**La forme de la liste ne change pas** : mêmes colonnes, même ordre, mêmes types. Seul le **nombre** de lignes change. Aucun écran n'a besoin d'être modifié pour lire la nouvelle vue.

### 6.1 Cockpit (`NEXUS-Cockpit-v2.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:838` | lit `caisse` avec `signalerErreur: true`. Une panne est nommée, jamais rendue comme une liste vide | aucun |
| `:946-949` | `candidatsCaisse = normalises` : une carte « Contrôler cet écart » par ligne, urgence « Maintenant » si critique, « Aujourd'hui » sinon | **les écarts validés disparaissent** des plans. Sur le site audité, une carte de moins aujourd'hui. Sans la borne, les écarts anciens non traités apparaissent, au rang de leur statut |
| `:950`, `:1554` | `DATE_CAISSE` = date la plus récente de `raw`, affichée comme fraîcheur de la source caisse | si la liste devient vide, `DATE_CAISSE` passe à `null`. Sans la borne, la date peut être ancienne : la fraîcheur affichée dira alors la vérité, « l'écart non traité le plus récent date de … » |
| `:965` | `NexusClassement.ordonnerPlans`, mélangé aux autres plans | rang inchangé pour les lignes restantes |
| `:1995-2015` | la case « Justifié » écrit `commentaire` (et `commentaire_le`) dans `audits_caisse` | inchangée. Le commentaire reste un motif de traitement |
| — | **aucun filtre** contre les signaux de risque (B3 §4 famille A) | inchangé. Le double affichage possible entre signal et plan reste le sujet de la fiche de dédoublonnage (request-42) |

**Le cas des écarts anciens est le point d'attention.** Sans la borne, un écart de plus de 14 jours devient une carte du jour (« Maintenant » s'il est critique). D1 de Guardian dit que le non-grave ancien doit aller dans « Suivre », section « À recontrôler », hors total. Ce classement par âge n'existe pas encore dans le Cockpit. Il appartient à B3-4. **Ordre conseillé** : appliquer la migration sans la borne **après** B3-4, ou en même temps, pour qu'un écart ancien ne soit jamais rangé comme une urgence du jour. Sur le site audité, il n'y en aurait aucun ou un seul (le cas de revalidation).

### 6.2 Brief (`NEXUS-Brief-v1.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:762` | charge la vue | aucun |
| `:909` (et `:804` pour la version enregistrée) | `nbCritiquesCaisse` = nombre de lignes `critique` dans `raw`, **avant** le dédoublonnage | baisse quand un critique validé sort. Ce nombre alimente le secteur Opérations et la boussole (ci-dessous) |
| `:1041-1043` | `candidatsCaisseNormalisesDedupliques` : retire les lignes dont le **numéro de quart** porte un signal caisse qualifié (`risqueCaisseQuartsQualifies`, `:881` et `:902`) | moins de lignes entrent dans le filtre. Sans la borne, des lignes plus anciennes que la fenêtre de 30 jours du signal peuvent y être **masquées à tort** (fiche request-42) |
| `:1067` | `signauxDecisionsMoteurs.caisse` | inchangé |
| `:1089` | listes Décision et Watchlist | les écarts validés n'y apparaissent plus |

**Secteur Opérations et boussole** :

- `nexus-secteurs-moteur.js:594` : « Sous contrôle » devient « À corriger » dès que `nbCritiquesCaisse > 0`.
- `:629` et `:660` : phrase de risque « N écart(s) de caisse critique(s) ».
- `nexus-boussole-moteur.js:85` : pénalité de `min(40, nbCritiquesCaisse × 15)` dans `scoreRisques`.

**Effet attendu** : un critique validé ne fait plus basculer le secteur en « À corriger » et ne pénalise plus le score. Sans la borne, un critique **non traité** ancien le ferait. C'est cohérent avec D1 (le grave va dans Urgences), mais c'est un changement visible du score. **Point à arbitrer P6.**

### 6.3 Accueil (`NEXUS-App-v1.html`)

| Lieu | Ce qu'il fait de la liste | Effet attendu |
|---|---|---|
| `:2435` | charge la vue. Une panne donne `null` | aucun |
| `:2484` | `nbCritiquesCaisse` depuis `raw`, envoyé à `construireEtatsDomaines` (`:2024`, `:2035`) puis au secteur Opérations | même effet que dans le Brief : le statut et la phrase de risque d'Opérations suivent le nombre de critiques **non traités** |
| — | les candidats normalisés **ne sont pas** utilisés par le Conseiller de l'Accueil | aucun |

### 6.4 Ce qui ne bouge pas

- `nexus-risques-donnees.js` (agrégation des signaux) lit `audits_caisse` directement, **pas** la vue. Les signaux `caisse:quart:N` ne changent pas.
- Verify, Mes caisses, régularisations et RP-1 ne lisent pas la vue.
- Le lot moteur des dépendances (#613) décrit la ligne `ecart_caisse` avec `source: v_caisse_ecart_a_traiter` et `date_donnee` = `c.date`. Le nom et la colonne `date` restent identiques. **Aucune reprise** de #613 n'est nécessaire. La date structurée de l'audit (`audit_date`, B3 point 8.8) ne doit pas être créée deux fois.

---

## 7. Plan de test et épreuve de la définition

### 7.1 Épreuve SQL de la définition (Test, transaction annulée)

Outil proposé : `outils/epreuve-vue-caisse-a-traiter/executer.sh`, sur le modèle de `outils/epreuve-revalidation-20261008/executer.sh`.

- Il joue le jeu 5.2 dans une transaction et applique le projet de l'annexe A.
- Il **affirme ligne par ligne** la colonne « Après » attendue (présence ou absence de chaque F*n*). Un simple total ne suffit pas : un total juste peut cacher deux erreurs qui se compensent.
- Il affirme `security_invoker=true`, l'absence de `select` pour `anon`, et le nombre et l'ordre des colonnes.
- Il se termine par `rollback`.
- **Il doit rougir si l'on remet l'ancienne définition** (F3, F11 et F13 réapparaissent), et **s'il prend `valide_le` global en priorité** sur le côté. Pour l'éprouver, on joue la variante `coalesce(valide_le, valide_le_<c>)` : F4 doit alors disparaître à tort, et l'épreuve doit le signaler.

### 7.2 Épreuve de dépôt (Node, sans base)

`test_vue_caisse_a_traiter_definition_<date>.js` lit le fichier de migration et affirme :

- la présence de `security_invoker = true` dans la clause `with` ;
- la condition sur `revalidation_requise_<c>_le` ;
- l'ordre `coalesce(valide_le_<c>, valide_le)`, jamais l'inverse ;
- l'absence de `14 days` (ou sa présence, selon P1) ;
- l'absence de tout `update`, `insert` ou `delete` dans la migration (aucune clôture du passif).

C'est une épreuve de texte, pas une preuve de comportement. Elle complète 7.1, elle ne le remplace pas.

### 7.3 Ce que la migration rougira sans être un défaut

Ajouter une migration rougit les épreuves de **manifeste et d'empreinte** des migrations. C'est connu et attendu pour tout lot de migrations. Il faut le dire dans la PR, pas le contourner.

**Pas de réconciliation** dans ce lot : la migration est un fichier neuf, horodaté, appliqué d'abord sur Test, puis en Production sur GO.

### 7.4 Tests applicatifs existants

Ils simulent la vue par des doubles et **ne doivent pas être retouchés** :

- `test_cockpit_2b_lectures_20261214.js` (liste blanche `:90`), `test_cockpit_2c_rupture_stock_20261214.js`, `test_cockpit_2d_dates_courtes_20261214.js`, `test_cockpit_3b_etat_20261214.js`, `test_cockpit_3c_gestes_20261214.js`, `test_cockpit_4b_quater_chargement_20261214.js`, `test_cockpit_lot0bis_20261214.js` ;
- `test_pulse_etats_20261213.js:122` ;
- `test_conseiller_donnees_signaler_erreur_20261214.js` ;
- `test_conseiller_precharge_contexte_v2229.js:24`.

La forme de la vue étant inchangée, ils doivent rester verts sans modification. **S'ils rougissent, c'est un défaut de la migration.**

### 7.5 Recette navigateur (rail, après application sur Test)

1. Valider un écart du côté dominant dans Verify : la carte disparaît du Cockpit et du Brief.
2. Modifier l'écart retenu de ce même côté : la carte revient, Verify affiche « nouvelle validation requise ».
3. Revalider : la carte disparaît.
4. Cocher « Justifié » dans le Cockpit : la carte disparaît, comme aujourd'hui.

### 7.6 Épreuve de la garde de rôle : la vue s'appuie sur la RLS d'écriture

La vue ne vérifie pas le rôle de `valide_par_<c>` (P4 a). Elle tient pour vrai que seul un manager ou un gérant du site a pu écrire une validation. Cette vérité ne vit que dans la RLS d'écriture d'`audits_caisse`. L'épreuve ci-dessous le rappelle et **doit rougir si cette RLS change** : une politique d'écriture ajoutée, retirée, rendue plus large, ou une RLS désactivée.

Outil proposé : `outils/epreuve-vue-caisse-a-traiter/garde-role.sql`, joué par le même `executer.sh` que 7.1, **sur Test seulement**. Lecture du catalogue, aucune écriture.

> **PROJET, NON EXÉCUTÉ.** Ni sur Test, ni en Production. Le texte est écrit d'après les migrations du dépôt (`20260728140338`, `20260914210000`, `20261125140000`), pas d'après une lecture de la base.

```sql
\set ON_ERROR_STOP on
begin transaction read only;

-- Chaque ligne est un contrôle nommé ; le verdict final est une ligne lisible, jamais un raise seul.
with ecriture as (
  select polname, polcmd, polpermissive,
         array(select rolname from pg_roles r where r.oid = any(p.polroles) order by 1) as roles,
         coalesce(pg_get_expr(polqual, polrelid), '')      as using_,
         coalesce(pg_get_expr(polwithcheck, polrelid), '') as check_
    from pg_policy p
   where polrelid = 'public.audits_caisse'::regclass
     and polcmd in ('a', 'w', '*')            -- INSERT, UPDATE, ALL
     and polname <> 'recette_ci_site_test'    -- rôle nexus_ci_recette, Test seulement (contrôlé à part, G5)
),
garde as (
  select polname,
         (case polcmd when 'a' then check_ else using_ end) as expr
    from ecriture
),
controles as (
  select 'G1 RLS active sur audits_caisse' as controle,
         (select relrowsecurity from pg_class where oid = 'public.audits_caisse'::regclass) as ok
  union all
  select 'G2 exactement deux politiques d''écriture, nommées',
         (select array_agg(polname || ':' || polcmd order by polname) from ecriture)
           = array['ecriture_manager_meme_site:a', 'modification_manager_meme_site:w']
  union all
  select 'G3 aucune politique d''écriture permissive sans garde de rôle',
         not exists (select 1 from garde
                      where expr not like '%current_employee_role()%'
                         or expr not like '%manager%' or expr not like '%gerant%')
  union all
  select 'G4 aucune politique d''écriture sans garde de site',
         not exists (select 1 from garde where expr not like '%current_employee_site_id()%')
  union all
  select 'G5 recette_ci_site_test réservée à nexus_ci_recette',
         not exists (select 1 from pg_policy p
                      where polrelid = 'public.audits_caisse'::regclass and polname = 'recette_ci_site_test'
                        and exists (select 1 from pg_roles r where r.oid = any(p.polroles) and r.rolname <> 'nexus_ci_recette'))
  union all
  select 'G6 aucune politique d''écriture ouverte à public, anon ou authenticated sans garde',
         not exists (select 1 from ecriture e join garde g using (polname)
                      where e.polpermissive and g.expr = '')
)
select controle, ok from controles
union all
select 'VERDICT ' || case when bool_and(ok) then 'GARDE_ROLE_OK' else 'GARDE_ROLE_ROUGE' end, bool_and(ok) from controles;

rollback;
```

- **Il doit rougir** si l'on ajoute une politique d'INSERT ou d'UPDATE (G2), si l'on retire la condition de rôle ou de site d'une des deux (G3, G4), si l'on désactive la RLS (G1), ou si la politique de recette de Test s'ouvre à un autre rôle (G5).
- **Pour l'éprouver**, dans la même transaction (qu'il faut alors ouvrir en écriture, puis annuler) : `create policy essai on public.audits_caisse for update to authenticated using (true);` doit faire passer G2 et G3 au rouge, et le verdict à `GARDE_ROLE_ROUGE`.
- **Ce qu'il ne couvre pas** : le contenu de `current_employee_role()` lui-même, les fonctions `security definer` qui écriraient dans `audits_caisse` sans passer par la RLS, et les déclencheurs de revalidation et de régularisations (Guardian les dit gardés par le rôle ; cette fiche ne les a pas relus). Une comparaison de texte sur `pg_get_expr` est une épreuve de forme : elle complète la recette 7.5, elle ne prouve pas qu'un employé est refusé.
- **Variante de comportement, plus forte** (à décider) : sur Test, se faire passer pour un compte `employe` du site de recette (`set local role authenticated` et `request.jwt.claims`), tenter `update audits_caisse set valide_le_piste = now() where …` et affirmer **0 ligne** modifiée. Elle demande un compte Auth `employe` sur Test, que je n'ai pas vérifié.

---

## 8. Ce que cette fiche n'a pas vérifié

- **Aucune donnée réelle.** Tous les comptes de Production viennent de Guardian (7735736071, 7735793845, 7738025454). Je ne les ai pas relus.
- **Le côté de la ligne en revalidation** (dominant ou non) : inconnu, et décisif pour §5.4.
- **R3, l'effectif du repli global** : non mesuré, attendu 0.
- **La garde de rôle de la validation** : levée par Guardian (7738025454, lecture seule de Production, comptes seulement). La garde est dans la RLS d'écriture d'`audits_caisse` (§3). Je n'ai relu ni la base ni les déclencheurs de revalidation et de régularisations ; l'épreuve 7.6 n'a été jouée nulle part.
- **Le comportement de `create or replace view` sur les `reloptions`** : d'après la documentation de Postgres, les options absentes de la clause `with` sont **remises à zéro**. Le projet répète donc `with (security_invoker = true)`. À confirmer par l'épreuve 7.1, qui lit `pg_class.reloptions`.
- **Les privilèges après remplacement** : ils sont conservés par `create or replace view`. Le projet n'en accorde ni n'en retire aucun. À confirmer par 7.1.
- **Aucune suite applicative** n'a été jouée contre une vraie vue. Seuls les doubles existent.

---

## 9. Points à arbitrer

| # | Question | Options | Proposition |
|---|---|---|---|
| P1 | Borne de 14 jours | (a) retirer ; (b) garder ; (c) élargir à 90 jours | **(a)**, appliquée avec ou après B3-4, pour que l'ancien non-grave aille dans « À recontrôler » (D1) |
| P2 | Revalidation sur le côté **non** dominant | (a) ne compte pas, seul le côté dominant décide ; (b) compte, toute revalidation rend la ligne à traiter | **(a)**, la vue affiche le côté dominant |
| P3 | Repli sur `valide_le` global | (a) garder en repli seulement ; (b) retirer | **(a)** si R3 = 0 sur Test ; sinon, regarder les lignes avant de choisir |
| P4 | Rôle de la personne qui valide | (a) toute validation présente compte ; (b) jointure sur le rôle de `valide_par_<c>` | **(a)**, acceptable selon Guardian (7738025454) : la garde est dans la RLS d'écriture d'`audits_caisse`. L'épreuve 7.6 doit rougir si cette RLS change |
| P5 | Vue sœur `v_caisse_ecart_non_justifie` | (a) hors lot ; (b) même règle dans le même lot | **(a)** : aucune page applicative ne la lit dans les fichiers relus. À confirmer avant de la toucher |
| P6 | Effet sur Opérations et la boussole | (a) accepter que `nbCritiquesCaisse` compte les critiques non traités de tout âge ; (b) borner ce compte à l'écran | **(a)**, cohérent avec D1 (le grave va dans Urgences) |

---

### Défaut d'ergonomie, hors lot

Verify montre le bouton « Valider » à un employé qui ne peut pas l'utiliser : la RLS refuse son écriture (§3). Ce n'est pas une faille, la base tient la garde. Mais un employé ne devrait pas voir un bouton qu'il ne peut pas utiliser. À traiter dans un lot de Verify, pas dans celui-ci.

---

## Annexe A : texte SQL proposé

> **PROJET, NON EXÉCUTÉ.** Ce texte n'est appliqué nulle part : ni sur Test, ni en Production. Il ne doit pas être copié dans `supabase/migrations/` avant l'accord sur P1 à P3 (P4 est levé par Guardian, 7738025454). Il retire la borne de 14 jours (P1 a) et garde le repli global (P3 a).

```sql
-- PROJET, NON EXÉCUTÉ — fiche request-41, docs/conception/cockpit/refonte-ux/fiche-migration-vue-caisse.md
-- « Traité » côté par côté : commentaire non vide, OU côté dominant validé
-- sans revalidation postérieure. Aucune ligne d'audits_caisse n'est écrite.
-- Colonnes identiques (nom, ordre, type) : create or replace suffit, les
-- privilèges sont conservés. security_invoker est répété : les options
-- absentes de la clause WITH sont remises à zéro par create or replace.

create or replace view public.v_caisse_ecart_a_traiter
with (security_invoker = true)
as
with base as (
  select ac.*,
         case when abs(ac.ecart_piste) >= abs(ac.ecart_boutique) then 'piste' else 'boutique' end as cote_dom
    from public.audits_caisse ac
)
select b.id as audit_id,
       b.site,
       b.date,
       b.quart,
       b.statut,
       b.ecart_piste,
       b.ecart_boutique,
       b.ecart_total,
       b.cote_dom as cote_dominant,
       greatest(abs(b.ecart_piste), abs(b.ecart_boutique)) as montant_dominant,
       e.id as employee_id,
       e.nom as employee_nom
  from base b
  left join public.employees e on e.id =
       case
         when b.cote_dom = 'piste' then
           case when jsonb_array_length(coalesce(b.employes_piste, '[]'::jsonb)) = 1
                then (b.employes_piste ->> 0)::uuid end
         else
           case when jsonb_array_length(coalesce(b.employes_boutique, '[]'::jsonb)) = 1
                then (b.employes_boutique ->> 0)::uuid end
       end
 where b.statut in ('anomalie', 'critique')
   and (b.commentaire is null or btrim(b.commentaire) = '')
   and not (
     case b.cote_dom
       when 'piste' then
         coalesce(b.valide_le_piste, b.valide_le) is not null
         and (b.revalidation_requise_piste_le is null
              or b.revalidation_requise_piste_le <= coalesce(b.valide_le_piste, b.valide_le))
       else
         coalesce(b.valide_le_boutique, b.valide_le) is not null
         and (b.revalidation_requise_boutique_le is null
              or b.revalidation_requise_boutique_le <= coalesce(b.valide_le_boutique, b.valide_le))
     end
   );
-- Borne de 14 jours retirée (P1 a). Pour la garder (P1 b), ajouter :
--   and b.date >= current_date - interval '14 days'

comment on view public.v_caisse_ecart_a_traiter is
  'Écarts anomalie/critique non traités : sans commentaire, et côté dominant non validé ou revalidation demandée après sa validation. Lecture seule (jointure), security_invoker.';

-- Retour arrière : recréer la définition de 20260731174437_remote_schema.sql:11-40
-- avec la même clause with (security_invoker = true).
```

**Justification, clause par clause**

- **`with base as (…)`** : `cote_dom` est calculé une fois et sert trois fois (colonne, jointure, règle). C'est la même formule que la définition actuelle, `>=` compris : à égalité, piste l'emporte. Le résultat est identique ligne pour ligne pour les colonnes exposées.
- **`left join employees`** : il est conservé tel quel, la jointure ne change pas. La vue reste une jointure, donc non modifiable automatiquement.
- **`coalesce(valide_le_<c>, valide_le)`** : le côté d'abord, le global en repli. C'est le même ordre que `20260914210000_mes_ecarts_caisse_projection_employe.sql:90`. L'inverse masquerait une revalidation (§2, conséquence 2).
- **`revalidation_requise_<c>_le <= valide`** : c'est la comparaison explicite demandée. Avec le déclencheur actuel, elle équivaut à « revalidation nulle » (§2, conséquence 1). On l'écrit quand même : si une écriture hors déclencheur laissait un jour une revalidation datée d'**avant** la dernière validation, la ligne ne resterait pas « à traiter » à tort.
- **`not (…)`** plutôt qu'un `or` sur le commentaire : on lit « à traiter » comme « sans commentaire ET côté non traité ». C'est la règle de Guardian, où les deux motifs de traitement sont indépendants.
- **Aucun `update`** : la migration ne valide, ne commente et ne clôt rien. Le passif reste tel quel dans `audits_caisse`.
- **Aucun `grant` ni `revoke`** : les privilèges en place sont conservés (§8, à confirmer en 7.1).
- **Le commentaire de vue** décrit la nouvelle règle. L'ancien disait « 14 derniers jours ».
