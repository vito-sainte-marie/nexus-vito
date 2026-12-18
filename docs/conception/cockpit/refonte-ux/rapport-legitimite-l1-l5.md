# Rapport de légitimité L1 à L5 du Cockpit

Livrable 9 de la refonte UX du Cockpit (commentaire Guardian 7732171497).

Il s'agit d'une lecture du code seulement. Rien n'est corrigé ici : les anomalies sont rapportées pour être arbitrées.

## Cadre

- **Base lue :** branche `production` au commit `dbd88a3b96715552ad51d8546cfb004b67461497`.
- **Fichiers lus :**
  - `NEXUS-Cockpit-v2.html`
  - `nexus-conseiller-classement.js`
  - `nexus-conseiller.js`
  - `nexus-conseiller-cycle.js`
  - `nexus-dates-courtes-donnees.js`
  - `nexus-risques-donnees.js`
  - `nexus-risques-moteur.js`
  - `nexus-verify-moteur.js`
  - `nexus-reveal.js`
  - les migrations `supabase/migrations/20261129160000_import_cadence.sql` et `supabase/migrations/20261204150000_risques_lot_d_etats_et_delais.sql`
- **Ce qui n'a pas été fait :** aucune lecture de base, aucune exécution de l'écran.

Les numéros de ligne renvoient à ce commit.

Conventions :

- **FAIT** : ce que le code contient, cité `fichier:ligne`.
- **HYPOTHÈSE** : une déduction ou un effet probable, non vérifié en exécution.
- **Classement** :
  - **conforme** : le code fait ce que l'écran dit ;
  - **ambigu** : il le fait, mais l'écran peut être mal compris ;
  - **anomalie** : l'écran affirme quelque chose que le code ne fait pas, ou deux parties se contredisent.

Les exemples sont fictifs.

---

## L1 — Retard d'import et âge des données

### FAIT

1. **Une seule définition de `import_cadence_etat`** : `supabase/migrations/20261129160000_import_cadence.sql`.
   - **Échéance hebdomadaire.** Jour `import_rappel_jour` (défaut 1, lundi) à l'heure `import_rappel_heure` (défaut 9), dans le fuseau `sites.timezone` (l. 13, 22, 103-116). Avant l'heure, c'est l'échéance de la semaine précédente qui s'applique.
   - **Fuseau absent ou invalide** : `evaluable: false` (l. 109-111).
2. **Date de référence : la date d'import, pas la période des données.**
   - Ventes : `max(imported_at)` de `products` (l. 123).
   - Stock : `max(importe_le)` de `stock_releves` (l. 125).
   - `max(periode_fin)` ne sert qu'à proposer la période à importer, `periode_debut`/`periode_fin` (l. 123, 138).
3. **États par source** (l. 134-137, 146-149) :
   - `jamais` : aucun import ;
   - `a_jour` : import fait à l'échéance ou après ;
   - `a_faire` : jour d'échéance, avec un import de moins de 7 jours ;
   - `en_retard` : tous les autres cas.
4. **État global : le pire des deux sources**, dans l'ordre `en_retard`, puis `a_faire`, puis `jamais` (l. 152-154).
5. **`retard_jours`** = aujourd'hui moins la première échéance manquée après le plus ancien `dernier_import` en défaut, **ventes ou stock** (l. 157-169, 174).
6. **Synthèse du Cockpit** (`NEXUS-Cockpit-v2.html:1609-1613`) :
   - quand `IMPORT_CADENCE.etat === 'en_retard'` (état **global**), elle écrit « Ventes au JJ/MM, import en retard de N jours. » ;
   - « Ventes au » est `PERIODE_AFFICHEE_FIN` (`:883`, `:1552`) ;
   - quand l'état est `jamais` ou `a_faire`, la synthèse ne dit rien.
7. **Âge des données dans la synthèse** : « Donnée la plus ancienne : JJ/MM (source). », ou « Date inconnue : … » (`:1606-1608`). Les dates par source viennent de `datesSources()` (`:1552-1555`) :
   - ventes : fin de période affichée ;
   - caisse : `DATE_CAISSE` ;
   - stock : `DATE_STOCK` ;
   - risques : dernière détection.
8. **Lecture de la cadence** : `lireImportCadence()` se tait en cas d'erreur ou si `evaluable` vaut false (`:1622-1631`).
9. **Bandeau A6 de Développer.**
   - `ventesEnRetard()` lit l'état de la source **ventes** (`en_retard` ou `jamais`), pas l'état global (`:1230-1238`).
   - `noteVentesAnciennes()` écrit « Recommandations issues des ventes du JJ/MM au JJ/MM, à vérifier sur la situation actuelle. » (`:1239-1248`).
   - Les dates sont le minimum et le maximum de `periode_reference_debut/fin` des plans affichés.
   - Le bandeau n'affiche ni nombre de jours ni `dernier_import`.
10. **4a-bis, période affichée sur les cartes et la tuile Développer.**
    - Sur les cartes (`:1186-1190`) et dans l'aide de la tuile Développer (`:1491-1499`), « ventes du … au … » vient de `periode_reference_*`.
    - Aucune de ces trois zones ne lit `ventes.periode_*`.
    - Le commentaire `:1230-1238` précise que la période attendue de la cadence n'est jamais lue ici.
11. **Une troisième source de période** : le bloc « Nouvelles » de Suivre, « Sur la dernière période de ventes du … au … », lit `PERIODE_AFFICHEE` (`:1936-1938`), et non `periode_reference_*`.
12. **Formatage des dates** : le formateur JJ/MM est redéfini localement cinq fois (`:1188`, `:1242`, `:1495`, `:1551`, `:1936`).

### HYPOTHÈSE

- **La synthèse peut imputer aux ventes un retard qui vient du stock.** Ventes `a_jour` et stock `en_retard` donnent un état global `en_retard` (fait 4). La phrase colle alors « Ventes au JJ/MM » à « import en retard de N jours » (fait 6). Un lecteur comprend que les ventes sont en retard.
- **Retard et âge sont deux grandeurs distinctes, et l'écran ne le dit pas.**
  - Un import fait à l'heure, mais qui contient une période ancienne, donne `a_jour` : aucun retard affiché, alors que la donnée est vieille. Seule la ligne « Donnée la plus ancienne » le laisse voir.
  - À l'inverse, un retard de N jours ne veut pas dire que la donnée a N jours.
- **Le cas `jamais` est traité de façon incohérente.** Développer affiche son bandeau (fait 9), la synthèse se tait (fait 6).
- **Trois zones peuvent afficher trois périodes différentes** pour « les ventes » : `PERIODE_AFFICHEE_FIN`, `periode_reference_*` et `PERIODE_AFFICHEE`. Cela arrive si les plans portent une période de référence autre que la période affichée.

### Classement

| Point | Classement |
| --- | --- |
| Date de référence et fréquence attendue (hebdomadaire, fuseau du site) | conforme |
| Labels 4a-bis tirés de `periode_reference_*`, jamais de `ventes.periode_*` | conforme |
| Distinction entre ancienneté et retard dans l'écran | ambigu |
| Synthèse qui utilise l'état global avec la formulation « Ventes au … import en retard » | **anomalie** |
| `jamais` signalé dans Développer mais pas dans la synthèse | ambigu |
| Trois sources de période pour les ventes | ambigu |

---

## L2 — Ce qui met une rupture en tête

### FAIT

1. **Paliers** (`nexus-conseiller-classement.js:5-8`) :
   - P1 : urgence qualifiée ;
   - P2 : Agir ;
   - P3 : Organiser ou Développer ;
   - P4 : Suivre.
2. **Tableau des règles** (`nexus-conseiller-classement.js:25-54`).
   - `R-STOCK-REEL-RUPTURE` (`:29`) : quand la condition `recent7` est vraie, P1 Agir rang 0 ; sinon P3 Organiser rang 0.
   - `recent7` est vraie si l'âge de `stock_date` va de 0 à 7 jours (`:79`, constante `RUPTURE_FRAICHEUR_JOURS = 7` à `:17`).
3. **La carte rupture est agrégée** (`nexus-conseiller.js:1016-1040`).
   - Il y a une carte par groupe de fraîcheur.
   - `impact_eur: 0` (`:1028`).
   - Le titre dit « N références comptées à zéro le JJ/MM ».
   - Les limites disent « Un comptage à zéro n'est pas une vente perdue mesurée. »
   - Le champ `rang: 1` de l'objet n'est pas celui du classement : le classement prend le rang du tableau.
4. **Tri des plans** (`nexus-conseiller-classement.js:119-122`) : palier, puis rang du tableau, puis `impact_eur` décroissant (`impactPlan`, `:112`), puis identifiant.
5. **Tri des signaux** (`:123-127`) : palier, puis rang, puis `derniere_detection_le` décroissante, puis impact (mesuré, sinon potentiel, `:113`), puis identifiant.
6. **Données lues pour classer**, et rien d'autre :
   - `moteur`, `ruleId` ;
   - `etat` (urgence via `NexusEtatsConseiller.urgent`, retard des rappels) ;
   - `stock_date` ;
   - `impact_eur`, avec un seuil de 100 € pour Développer (`:17-21`) ;
   - les champs gravité, confiance, date et impact des signaux (`:105-110`).
7. **Données non lues pour classer** : la marge, la rotation, la quantité et le poids commercial de la référence.
   - Le module marge n'est pas chargé par le Cockpit (commentaire `NEXUS-Cockpit-v2.html:744-747`).
8. **Commentaires contredits par le code.**
   - L'en-tête annonce un ordre « rang du tableau, puis fraîcheur…, puis impact » (`:10`). `comparerPlans` n'a **aucun critère de fraîcheur** (`:119-122`).
   - L'en-tête annonce P1 « bornée à trois cartes par la page » (`:5`). Le Cockpit affiche toutes les urgences, sans plafond (`NEXUS-Cockpit-v2.html:1320`).
9. **Répartition dans la page** : `repartition()` (`NEXUS-Cockpit-v2.html:1150-1171`) trie avec ces fonctions. Les plans P1 vont dans leur groupe et dans les urgences.
10. **« Pourquoi cette action en premier ? »** (`<details>` à `:1598-1600`). Les raisons sont des **chaînes écrites en dur dans la page**, dans `premiereAction()` (`:1558-1574`). Elles ne viennent pas du moteur. Les plans passent toujours avant les signaux.

Ce que chaque raison affirme, confronté au tri réel :

| Cas | Ce que la raison affirme | Ce que fait le code |
| --- | --- | --- |
| Plan urgent (`:1561`) | « la plus grave vient d'abord, puis le montant le plus élevé » | Tous les plans P1 ont le rang 0. Aucun critère de gravité ne les départage, seul l'impact le fait. |
| Signal urgent (`:1562`) | « détection la plus récente, puis impact mesuré » | Conforme à `comparerSignaux`. L'impact potentiel sert aussi de repli. |
| Agir (`:1564`) | « la plus grave d'abord » | Rang du tableau, puis impact. Pas de gravité. |
| Organiser (`:1565`) | « la plus proche de son échéance d'abord » | Rang du tableau, puis impact. **Aucun critère d'échéance.** |
| Développer (`:1566`) | « la baisse de chiffre d'affaires la plus forte à durée égale » | `impact_eur` décroissant. |

### HYPOTHÈSE

- **Une rupture n'est jamais prioritaire sur une urgence chiffrée.** La carte rupture vaut 0 €. Une rupture récente passe donc toujours **après** un écart de caisse urgent qui a un impact positif : les deux sont en P1 au rang 0, et l'impact les départage.
- **Une rupture récente est toujours une urgence**, quel que soit son poids commercial. Le code ne fait aucune différence entre une référence qui se vend beaucoup et une qui se vend peu.
- **« À durée égale » (Développer) n'est pas vérifiable dans le classement.** Cela dépend de la façon dont le moteur produits calcule `impact_eur`, non relu ici en détail.

### Classement

| Point | Classement |
| --- | --- |
| Ordre réel : palier, rang, impact, identifiant | conforme au code, mais n'utilise ni marge, ni rotation, ni poids commercial |
| Rupture à 0 € derrière toute urgence chiffrée | ambigu (choix de conception à confirmer) |
| Raisons « la plus grave » et « la plus proche de son échéance » | **anomalie** (critères inexistants) |
| Raisons écrites dans la page, pas fournies par le moteur | **anomalie** (deux sources de vérité) |
| Commentaires « fraîcheur » et « trois cartes » contredits par le code | **anomalie** (documentation du module) |

---

## L3 — Total de la synthèse et somme des quatre piliers

### FAIT

1. **Compteurs des tuiles**, dans `r.comptes` (`NEXUS-Cockpit-v2.html:1175-1181`) :
   - **Agir** : plans et signaux non urgents.
   - **Organiser** : plans Organiser, **plus 1** si des services obsolètes existent. Ce bloc est affiché à part, dans `#servicesOuvertsSection` (`:2136-2141`).
   - **Développer** : les plans retenus, 5 au plus (`nexus-conseiller-classement.js:137`).
   - **Suivre** : le nombre de **décisions « À réexaminer »** (`mesuresDecisions().filter(estAReexaminer)`, voir `nexus-conseiller-cycle.js:44`, `:71`). Ce ne sont pas les cartes listées dans Suivre.
2. **Total de la synthèse** : `phraseTotal` = urgences + Agir + Organiser (`:1576-1584`). Le commentaire `:1576` dit explicitement que Développer et Suivre sont exclus. La phrase affichée : « Vos priorités opérationnelles : N (x urgences, y interventions, z actions à organiser) ».
3. **Pendant la lecture du stock**, la phrase devient « en cours, N pour l'instant (stock en lecture) » (`:1590`). Le total complet, urgences plus quatre comptes, ne sert qu'à l'état vide (`:1590`).
4. **Urgences comptées une seule fois.** Un plan P1 figure dans son groupe et dans les urgences (`:1150-1171`), mais il est exclu des comptes non urgents (`:1175-1181`). Quand tout Agir est urgent, le texte vide d'Agir renvoie aux urgences : « Les actions de ce groupe sont affichées dans les urgences, en haut de page » (`:1393-1411`).
5. **Le groupe Suivre affiche des éléments que son compteur ne compte pas** (`:1393-1411`) :
   - des plans : moteurs non chargés, candidats inconnus classés en P4 (`nexus-conseiller-classement.js:96-101`) ;
   - des signaux d'observation, marqués « hors compte » ;
   - les éléments « Traité aujourd'hui (N) ».
6. **Le bouclage** (`:1662-1690`) montre 3 décisions, puis « + N autres décisions à réexaminer ». Les rubriques « Favorables », « En observation » et « En attente de mesure » sont marquées « hors compte ».
7. **Tuiles** (`:1500-1510`) : l'aria-label est de la forme « Agir : N actions », et chaque tuile porte une aide fixe (« à traiter aujourd'hui », « cette semaine », « à réexaminer »). Le bloc « À venir » est hors compte (`:1307`).

### HYPOTHÈSE

- **Le total de la synthèse n'est pas la somme des tuiles.** Il ajoute les urgences, qui n'ont pas de tuile, et retire Développer et Suivre. Exemple fictif :
  - 2 urgences, Agir 3, Organiser 4, Développer 5, Suivre 1 ;
  - la synthèse affiche 9 ;
  - la somme des quatre tuiles fait 13.
- **La synthèse ne dit pas pourquoi le total diffère des tuiles.** La phrase détaille bien ses trois termes, mais ne mentionne ni Développer ni Suivre.
- **Le compteur Organiser peut dépasser le nombre de cartes du groupe d'une unité** : le +1 des services obsolètes correspond à un bloc affiché ailleurs dans la page.
- **Le compteur Suivre peut valoir 0 alors que le groupe liste des cartes**, ou l'inverse, puisqu'il compte des décisions et non les cartes.

### Classement

| Point | Classement |
| --- | --- |
| Urgences comptées une fois (A1) | conforme |
| Total = urgences + Agir + Organiser, choix documenté | conforme au code |
| L'écran n'explique pas l'écart entre le total et les tuiles | ambigu |
| Organiser +1 pour un bloc affiché hors du groupe | ambigu |
| Compteur Suivre (décisions) et contenu listé (cartes) de natures différentes | ambigu |

---

## L4 — Quatre cas à distinguer

Les quatre cas demandés :

- **(a)** périmé confirmé ;
- **(b)** date dépassée à confirmer ;
- **(c)** déjà résolu ;
- **(d)** donnée ancienne à recontrôler.

### FAIT

**Dates courtes** (`nexus-dates-courtes-donnees.js`). Les seuils (`:20`) : date proche à 14 jours, contrôle à 15 jours, relevé ancien au-delà de 7 jours. Un relevé dont l'âge est inconnu compte comme ancien (`:27`).

- **Périmés : jours restants < 0**, groupe Agir, palier P2, jamais une urgence (`:13`, `:44-51`).
  - Si tous les relevés ont plus de 7 jours : « N produits périmés : présence à vérifier. » La justification ajoute « la présence en rayon est à vérifier avant tout retrait ». C'est le cas **(b)**.
  - Sinon : « N produits périmés à retirer ou vérifier. », avec le nombre de relevés de 7 jours ou moins à retirer. C'est le cas **(a)**, mêlé à **(b)** dans une seule carte.
- **Date proche, de 0 à 14 jours**, groupe Organiser (`:54-60`). Si le relevé a plus de 7 jours, la carte ajoute « présence à vérifier ».
- **Contrôle** (`:65-67`) : « Contrôle des dates courtes à faire. Dernier contrôle … le JJ/MM : à refaire. », ou « Aucun contrôle enregistré : à faire. » C'est le cas **(d)**.
- **Pas de cas « déjà résolu »** pour les dates courtes : aucun état n'est lu après retrait. C'est le cas **(c)**.

**Rupture** (`nexus-conseiller.js:1028-1039`) :

- comptage à zéro de 7 jours ou moins : « RUPTURE OBSERVÉE », geste « Vérifier ces références » ;
- comptage plus ancien : « À COMPTER », « … : à recompter », geste « Recompter ces références ». C'est le cas **(d)**.

**Rappels et signaux, état « Résolu »** (`nexus-conseiller-cycle.js:3-22`) :

- signal : `statut` ou `statut_risque` vaut `resolu`, ou `resolu_le` est rempli ;
- rappel : `fait` ou `fait_le` ;
- écart de caisse : `commentaire_le`.

Les éléments résolus le jour même s'affichent « Rappel · Résolu » ou « Signal de risque · Résolu » (`NEXUS-Cockpit-v2.html:1259-1264`). C'est le cas **(c)**.

**Geste « Résoudre »** :

- proposé seulement si `s.domaine === 'fdj'`, et jamais sur un signal déjà résolu (`NEXUS-Cockpit-v2.html:1266-1273`) ;
- motif obligatoire (`:1086-1091`) ;
- appel à la RPC `risque_traiter` (`nexus-risques-donnees.js:294-308`). La RPC refuse l'action `resoudre` hors FDJ (commentaire `:295` ; définition `supabase/migrations/20261204150000_risques_lot_d_etats_et_delais.sql:360-395`).

**Méta d'un signal** (`NEXUS-Cockpit-v2.html:1287-1295`) : « Confiance X · suivi depuis le … · dernière détection le JJ/MM · Source : … ». Aucune mention « à recontrôler » quand la dernière détection est ancienne.

**Décisions** (`nexus-conseiller-cycle.js:45`, `:74`) : une mesure ancienne est marquée « (mesure ancienne : à vérifier sur la période actuelle) ».

### HYPOTHÈSE

- **Les cas (a) et (b) sont bien séparés quand tous les relevés sont d'un même côté du seuil.** Quand ils sont mélangés, une seule carte dit « à retirer ou vérifier ». Seule la justification donne le sous-compte à retirer.
- **Le cas (c) n'existe pas pour les dates courtes ni pour la rupture.** Une rupture recomptée ou un produit retiré disparaît au prochain calcul, sans trace « résolu ».
- **Pour un signal non FDJ, le manager n'a aucun geste « Résoudre »**, alors que l'état « Résolu » est affiché quand le moteur le pose. Cela peut paraître incohérent à l'usage.
- **Le cas (d) est signalé pour les dates courtes, la rupture et les mesures de décision, mais pas pour les signaux de risque** : la date de dernière détection est affichée sans qualification.

### Classement

| Point | Classement |
| --- | --- |
| Dates courtes : « à retirer » / « présence à vérifier » / « contrôle à refaire » | conforme |
| Carte mixte « à retirer ou vérifier » quand les relevés sont mélangés | ambigu |
| Rupture : récente / à recompter | conforme |
| « Résolu » limité aux rappels, signaux et caisse ; absent des dates courtes et de la rupture | ambigu |
| « Résoudre » proposé pour FDJ seulement | conforme au contrat de la RPC, ambigu pour l'utilisateur |
| Signal de risque ancien non qualifié « à recontrôler » | ambigu |

---

## L5 — Formatage français des montants

### FAIT

1. **Aucun formateur commun d'euros.**
   - Le seul formateur partagé est `NexusReveal.format(v, dec)` (`nexus-reveal.js:30-33`) : `Intl.NumberFormat('fr-FR')`, sans symbole €.
   - Il est chargé par le Cockpit, mais **jamais appelé** dans la page (aucune occurrence de `NexusReveal.`).
2. **Formateur local du Cockpit** : `const euros = v => Math.round(v).toLocaleString('fr-FR') + ' €'` (`NEXUS-Cockpit-v2.html:1134`). Il arrondit à l'euro et met une espace insécable avant €.
3. **Montants formatés à la main dans le Cockpit, avec une espace ordinaire avant €** :
   - `:1644` : gain du meilleur succès ;
   - `:1674` : chiffre d'affaires de référence et chiffre d'affaires après, dans le bouclage ;
   - `:1812` : chiffre d'affaires du top des ventes.
4. **Texte du moteur affiché tel quel** : `p.impactAttendu` (`:1198`).
5. **Montants formatés par les moteurs** :
   - `nexus-conseiller.js:329`, `:358` : `toLocaleString('fr-FR')`, puis « Vous sécurisez environ X € », espace ordinaire ;
   - `nexus-conseiller.js:987`, `:989` : idem pour le Scanner Stock ;
   - `nexus-risques-moteur.js:186-198` : `toFixed(0)`, sans séparateur de milliers, espace ordinaire ;
   - `nexus-verify-moteur.js:576` : `toFixed(2).replace('.', ',') + ' €'`, virgule décimale mais pas de séparateur de milliers.
6. **Montants relus dans du texte.**
   - `montantEtOccurrences` (`NEXUS-Cockpit-v2.html:1328-1336`) extrait le montant du texte du moteur par expression régulière, puis le reformate avec `euros`.
   - `preuveAffichee` (`:1048-1057`) réécrit les phrases « Vous sécurisez environ … € ».
7. **Pourcentages** :
   - `:1774` : `(p.evolution*100).toFixed(1)} %` donne un **point décimal** ;
   - `:1788` : `toFixed(0)`.

### HYPOTHÈSE

- **Un même écran peut afficher un montant de trois façons.** Exemple fictif :
  - « 1 250 € », séparateur insécable via `euros` ;
  - « 1 250 € », espace ordinaire avant € ;
  - « 1250 € », `toFixed(0)` du moteur risques.
- **L'espace ordinaire avant € peut couper la ligne** entre le nombre et le symbole.
- **Le séparateur de milliers produit par `toLocaleString('fr-FR')`** est une espace fine insécable, ce qui dépend du moteur ICU du navigateur. Ce point n'a pas été vérifié en exécution.
- **Relire des montants dans du texte (fait 6) est fragile** : un changement de libellé dans un moteur suffit à faire disparaître le montant de la carte.

### Classement

| Point | Classement |
| --- | --- |
| Formateur local `euros` (virgule, insécable, €) | conforme, mais local |
| Absence de formateur commun | **anomalie** |
| Montants à la main avec espace ordinaire (`:1644`, `:1674`, `:1812`, moteurs) | **anomalie** |
| `toFixed(0)` sans séparateur de milliers, affiché brut (`:1198`) | **anomalie** |
| Pourcentage avec point décimal (`:1774`) | **anomalie** (adjacente) |

---

## L6 et L7 — Hors périmètre de réalisation

La cohérence FDJ dans Tempo (L6) et la marge boutique dans Tempo (L7) **n'ont pas été lues**. Aucun constat n'est donné.

---

## Anomalies à arbitrer

1. **L1** : la synthèse attribue aux ventes un retard d'import qui peut venir du stock (`NEXUS-Cockpit-v2.html:1609-1613`, état global de la migration `:152-154`).
2. **L2** : les raisons « la plus grave d'abord » et « la plus proche de son échéance d'abord » décrivent des critères que le tri n'applique pas (`NEXUS-Cockpit-v2.html:1561`, `:1564-1565` ; `nexus-conseiller-classement.js:119-122`).
3. **L2** : les raisons de « Pourquoi cette action en premier ? » sont écrites dans la page, pas fournies par le moteur de classement.
4. **L2** : l'en-tête du module annonce un critère de fraîcheur pour les plans (`:10`) et un plafond de trois urgences (`:5`), deux choses absentes du code et de la page.
5. **L2, choix à confirmer** : une rupture récente vaut 0 € et passe derrière toute urgence chiffrée. Elle est classée sans marge, sans rotation et sans poids commercial.
6. **L5** : il n'existe pas de formateur commun d'euros. Au moins six endroits formatent à la main (espace ordinaire, ou `toFixed` sans milliers), et un pourcentage a un point décimal.

## Ce qui n'a pas pu être vérifié

- **Le rendu réel à l'écran** : aucune exécution, aucune base lue.
- **La fréquence réelle des cas** : par exemple, combien de fois ventes `a_jour` et stock `en_retard` coexistent.
- **Le séparateur de milliers effectivement produit** par `toLocaleString('fr-FR')` dans le navigateur des postes.
- **Le calcul de `impact_eur` des plans Développer**, et donc l'affirmation « à durée égale ».
- **Les libellés de `nexus-etats-conseiller.js`**, lus seulement à travers leur usage.
- **L6 et L7.**
