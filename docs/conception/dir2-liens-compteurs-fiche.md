# DIR-2 : « Liens et compteurs : une ligne, une destination », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-2 du plan « Direction d'exploitation ». Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant.

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt, sans ce skill.

Les références de ligne sont relues sur `origin/production` au `ea09360a`. Les valeurs de la maquette sont fictives (« Station A (fictive) »). Les pages gelées (Contrôle inventaire `NEXUS-Inventaire-Manager-v1.html`, Contrôle catalogue, Anomalies, Dates courtes, `nexus-lecture-code.js`) ne sont pas touchées, et la fiche n'en propose aucune modification.

## 1. Résultat point par point

| Point | Verdict | En une phrase |
|---|---|---|
| (a) Favori Cockpit de Pulse | **Confirmé** | Il affiche le chiffre qui sert aussi à la carte Produits, et pas les urgences du Cockpit ; si la lecture échoue il dit « Rien à analyser ». |
| (b) Alertes d'inventaire critiques | **Confirmé, avec une limite** | Le lien ne porte aucun paramètre et la page de destination n'en lit aucun : on ne peut pas filtrer depuis Brief ou Pulse seuls. |
| (c) « Écarts de caisse à corriger » | **Confirmé** | Le titre regroupe caisse et alertes d'inventaire, et mène à Verify. |
| (d) Cockpit, deux lignes pour les mêmes actions | **Confirmé en partie** | Ce n'est pas un double comptage : la même variable est affichée trois fois sous deux noms (« Interventions » et « Agir »). |
| (e) Retour : filtre et position | **Non prouvé au code, probable** | Aucune des trois pages ne mémorise son état ; le retour est un `history.back()`. À mesurer en recette navigateur. |

## 2. Fiche (gabarit section 7)

1. **Utilisateur cible** : gérant et manager qui lisent Pulse, Cockpit et Brief pour décider.
2. **Problème** : un chiffre ou un lien promet autre chose que ce qu'il montre. Le directeur perd confiance dans le chiffre suivant.
3. **Règle** : une ligne, une destination, un seul nom pour un même chiffre, et un chiffre calculé une seule fois (Article 11).
4. **Ce que l'écran dit** : voir section 4, textes exacts par point.
5. **Preuve** : un test par point, et un mutant qui remet le défaut (section 5).
6. **Hors périmètre** : toute page gelée ; toute règle de risque.

## 3. Point par point, avec preuves

### (a) Le favori Cockpit de Pulse

**Constat : confirmé.**
- Le favori Cockpit prend sa description à `descriptionRaccourci` : `NEXUS-App-v1.html` l.2270 `if (href === 'NEXUS-Cockpit-v2.html') return descriptionCockpitHome(ctx.nbPriorites, ctx.nbASurveiller, ctx.meilleureOpportunite)`.
- Le favori Produits prend `ctx.nbRecommandations` (l.2273), et ce champ est rempli par la même variable : `NEXUS-App-v1.html` l.2660 `nbRecommandations: nbPriorites`. Le commentaire l.2647-2651 l'assume : « le même chiffre est légitime aux deux endroits ».
- `nbPriorites` (l.2653) compte les candidats du Conseiller à l'état « agir ». Ce n'est pas ce que compte le Cockpit : lui compte des plans et des signaux qualifiés, répartis en urgences et groupes (`NEXUS-Cockpit-v2.html` l.1382-1416, `nombreUrgences` l.1639). Deux calculs différents sous le même mot « priorités ».
- Si la lecture échoue : `calculerCandidatsHome` rend une liste vide sans le dire à l'écran (`nexus-app-donnees.js` l.48 : simple `console.error` quand aucune ligne n'est exploitable ; le cas d'une erreur de lecture plus en amont n'est pas relu, voir section 9), et `descriptionCockpitHome` répond alors `Rien à analyser pour l'instant` (`NEXUS-App-v1.html` l.2248). **Un échec de lecture s'affiche comme « tout va bien ».**

**Correction proposée.** Le favori Cockpit compte ses propres urgences, ou ne compte rien.
- La répartition du Cockpit (`repartition()`, l.1382) vit dans la page. Pulse ne peut pas la rappeler sans la dupliquer, ce que l'Article 11 interdit. Deux voies :
  - **a1 (recommandée pour janvier).** Pulse n'affiche **aucun chiffre** sur le favori Cockpit : une description fixe, « Urgences et interventions du jour », sans nombre. Rien à calculer, rien de faux, aucun risque de divergence. Le chiffre reste dans le Cockpit.
  - **a2.** Extraire `repartition()` dans un module partagé (`nexus-cockpit-repartition.js`), lu par le Cockpit et par Pulse. Chiffre juste dans Pulse, mais lot plus lourd : le module dépend de plans, de signaux, du classement et du cycle de décision, que Pulse ne charge pas tous.
- Dans les deux cas : si la lecture échoue, le texte dit « Compteurs indisponibles pour le moment. Ouvrez le Cockpit. » et jamais « Rien à analyser ».

### (b) Alertes d'inventaire critiques depuis Brief ou Pulse

**Constat : confirmé pour Pulse, à nuancer pour Brief.**
- Pulse : `nexus-pulse-priorites.js` l.51, la ligne « N alertes d'inventaire critiques ouvertes » a pour lien `LIENS.inventaire` (l.23), soit `NEXUS-Inventaire-Manager-v1.html` **sans paramètre**.
- Brief : il lit le même nombre (`NEXUS-Brief-v1.html` l.780, `alertesInvCritiquesOuvertes`) et le mêle au titre de frein « Écarts de caisse à corriger », qui mène à Verify (voir (c)). Il n'y a pas, dans le Brief, de lien propre vers les alertes d'inventaire.
- Le nombre est celui de **toutes** les alertes critiques ouvertes, sans borne de date : `nexus-brief-donnees.js` l.812-813, `.in('statut', ['ouverte', 'controle_manager_requis']).eq('gravite', 'critique')`.
- La destination, elle, ne sait rien filtrer : `NEXUS-Inventaire-Manager-v1.html` ne lit ni `location.search`, ni `location.hash`, ni `URLSearchParams` (recherche faite, aucune occurrence) ; elle s'ouvre sur un jour et un quart (`selDate` l.504). Sa vue « période » existe (`chargerAlertesOuvertesPeriode`, `nexus-inventaire-manager-donnees.js` l.177) mais n'est pas joignable par adresse.
- Aucune autre page ne liste les alertes d'inventaire : seules `NEXUS-Inventaire-Manager-v1.html` et `NEXUS-Inventaire-v1.html` lisent `inventaire_alertes` côté pages.

**Conséquence : « corriger seulement le lien côté Brief et Pulse » ne suffit pas.** Un paramètre ajouté au lien serait ignoré par la page gelée. Trois voies :
- **b1 (recommandée maintenant).** Dire la vérité sur le lien : le texte annonce « tous jours confondus », le bouton dit « Ouvrir le contrôle inventaire », une note précise que la page s'ouvre sur le quart du jour. Aucune page gelée touchée.
- **b2 (recommandée ensuite, lot à part).** Une **nouvelle** page de liste en lecture seule, « Alertes d'inventaire », filtrée par gravité, statut et dates, que Brief et Pulse ciblent. Elle n'est pas gelée puisqu'elle n'existe pas ; elle réutilise `inventaire_alertes` avec le même filtre que le compteur (une seule voix). À concevoir sur fiche, avec maquette.
- **b3.** Lever le gel de la page d'inventaire pour qu'elle lise un paramètre : refusé d'avance par la règle des pages gelées.

### (c) « Écarts de caisse à corriger »

**Constat : confirmé.**
- Le titre est posé par `nexus-secteurs-moteur.js` l.649-650 : `titre: !sansEcart ? 'Écarts de caisse à corriger' : 'Risques opérationnels ouverts', detail: risques.join(' ')`.
- Le détail regroupe, dans la même liste `risques` : les alertes d'inventaire (l.639-644, « N alertes inventaire ouvertes dont M critiques »), le risque stock (l.646) et les phrases de caisse (l.647).
- La cible est celle du secteur Opérations : `nexus-secteurs-catalogue.js` l.49 `cible: 'NEXUS-Verify-v1.html'` ; côté Pulse `nexus-pulse-etats.js` l.33 `operations: { href: 'NEXUS-Verify-v1.html', libelle: 'Voir Verify' }`.
- Donc un directeur qui lit « Écarts de caisse à corriger », voit une alerte d'inventaire, clique et arrive sur Verify (la caisse).

**Correction proposée.** Une ligne, une destination : deux lignes distinctes.
- « Écarts de caisse à corriger » : ne porte que les phrases de caisse, lien Verify.
- « Alertes d'inventaire ouvertes » : ne porte que les alertes d'inventaire (et le risque stock), lien contrôle inventaire (b1 ou b2).
- Le titre « Écarts de caisse à corriger » ne s'affiche que s'il y a un écart de caisse constaté ; sinon la ligne n'existe pas (règle déjà posée l.648 pour « Maîtrise non mesurée »).
- Le calcul du statut du secteur Opérations ne change pas (aucune règle de risque touchée) : seule la présentation éclate une ligne en deux.

### (d) Cockpit : « Interventions » et « Agir »

**Constat : confirmé en partie, et la nuance compte.** Ce n'est **pas** un double comptage.
- Le compteur est unique : `r.comptes.agir` (`NEXUS-Cockpit-v2.html` l.1408-1411, calculé une fois). Le commentaire l.1782 le dit : « la tuile Agir et la carte Interventions (idem Organiser) lisent la MÊME variable ».
- Mais il est écrit **trois fois sous deux noms** : la carte « Interventions » (`cartesCompteurs`, l.1878), la tuile « Agir » (l.780 `groupe-nom`, l.1782 `compte-agir`) et le titre de section « Agir N intervention(s) » (l.811, l.1781). La synthèse dit que ces trois cartes sont « seul endroit où… Interventions… sont écrits » (l.1873), ce que la tuile contredit.
- L'effet pour le lecteur : deux rangées qui semblent compter deux fois les mêmes actions.

**Correction proposée.** Un seul nom, « Interventions », pour la carte, la tuile et le titre de section (`aria-label` compris, l.1783). Un seul endroit où le chiffre est affiché en grand, les autres renvoient à lui. Le nom des groupes `Organiser`, `Développer`, `Suivre` reste, sauf si le gérant veut aligner « À organiser » (carte) et « Organiser » (tuile) de la même façon : voir Q4. Aucun calcul ne change.

### (e) Au retour, garder le filtre et la position

**Constat : non prouvé au code, probable.**
- Le bouton Retour est un vrai retour navigateur : `nexus-header-nav.js` l.92-93 `window.history.back()`.
- Brief, Pulse et Cockpit ne mémorisent ni filtre ni position : aucun `sessionStorage`, aucun `scrollRestoration`, aucun `replaceState` dans Brief et Cockpit (recherche faite) ; Pulse n'utilise `replaceState` que pour effacer ses paramètres de bandeau (l.3964, l.3978).
- L'état d'écran est en mémoire : Cockpit `GROUPE_CHOISI` (l.1367), groupe ouvert, carte ouverte. Le Cockpit sait conserver la position à la **relecture** (`relireAuRetour`, l.2765-2790, défilement et carte conservés), pas à la navigation.
- Au retour, tout dépend donc du cache arrière du navigateur (bfcache) : s'il restitue la page, la position revient ; sinon la page se recharge au haut et sans filtre. Le comportement dépend du navigateur et d'en-têtes que je n'ai pas mesurés.

**Correction proposée (à confirmer par la recette navigateur du lot de code).** Mémoriser, par page, trois choses seulement : le groupe ouvert du Cockpit, la période choisie du Brief et le défilement, dans `sessionStorage` (jamais dans une adresse), restitués au retour et effacés à la fermeture de l'onglet. Rien de personnel n'est écrit. Pour une future liste filtrée (b2), le filtre vit dans l'adresse (lien partageable) et la position en `sessionStorage`.

## 4. Textes exacts de ce qui change

Écriture naturelle, sans tiret cadratin, virgule décimale.

| Où | Texte |
|---|---|
| Favori Cockpit de Pulse, chiffres (voie a2) | `3 urgences, 2 interventions` |
| Favori Cockpit, rien à traiter (a2) | `Aucune urgence, aucune intervention` |
| Favori Cockpit, voie a1 | `Urgences et interventions du jour` |
| Favori Cockpit, lecture impossible | `Compteurs indisponibles pour le moment. Ouvrez le Cockpit.` |
| Alerte d'inventaire (b1), ligne | `2 alertes d'inventaire critiques ouvertes, tous jours confondus.` |
| Alerte d'inventaire (b1), bouton | `Ouvrir le contrôle inventaire` |
| Alerte d'inventaire (b1), note | `Le contrôle s'ouvre sur le quart du jour. Une alerte peut dater d'un autre jour.` |
| Alerte d'inventaire (b2), bouton | `Voir les alertes critiques ouvertes` |
| Opérations, caisse | `Écarts de caisse à corriger : 1 écart de 12,00 € au quart du matin.` avec bouton `Ouvrir Verify` |
| Opérations, inventaire | `Alertes d'inventaire ouvertes : 2, dont 2 critiques.` avec bouton `Ouvrir le contrôle inventaire` |
| Cockpit, nom unique | `Interventions` (carte, tuile, titre de section) |
| Retour, liste filtrée (b2) | `Filtre conservé : critique, ouvertes.` |

## 5. Preuves prévues au lot de code (listées, non écrites)

- (a) Test : la description du favori Cockpit ne dépend pas de `nbRecommandations` ni de `nbPriorites` ; une lecture en échec ne produit jamais « Rien à analyser ». Mutant : remettre `nbPriorites`.
- (b) Test : le lien d'alerte critique porte le texte « tous jours confondus » et la cible prévue ; le compteur et la future liste utilisent le même filtre (une voix). Mutant : retirer la mention.
- (c) Test : aucune phrase d'inventaire dans la ligne « Écarts de caisse à corriger » ; chaque ligne a une seule cible. Mutant : refusionner les deux.
- (d) Test : le mot « Agir » n'est plus affiché comme nom de compteur, un seul nom pour `r.comptes.agir`. Mutant : remettre « Agir ».
- (e) Recette navigateur par le rail : ouvrir un groupe, défiler, ouvrir un lien, revenir. Position et groupe conservés.
- Tout script modifié voit son `?v=` changé dans toutes les pages qui le chargent (`test_versions_scripts_20261121`).

## 6. Un calcul, une voix (Article 11)

Aucun nouveau calcul n'est créé : (a1) retire un chiffre, (b1) ajoute un mot, (c) éclate une ligne sans changer ce qu'elle mesure, (d) renomme. Seuls (a2) et (b2) créent du code partagé, et chacun ne fait que déplacer un calcul existant dans un module unique.

## 7. Maquette

`docs/conception/maquettes/dir2-liens-compteurs-2026-12-28.html` : neuf états (favori Cockpit, alerte critique avec lien honnête puis liste filtrée, deux lignes Opérations, nom unique, retour), en Jour et Nuit, à 390 et 1 280 px, valeurs fictives, cibles de 44 px.

## 8. Questions ouvertes, avec recommandation

- **Q1. Favori Cockpit : sans chiffre (a1) ou chiffre juste via un module partagé (a2) ?** Recommandation : a1 pour janvier, a2 si le gérant tient au chiffre dans Pulse.
- **Q2. Alertes d'inventaire : b1 maintenant, b2 ensuite ?** Recommandation : oui. b1 est sans risque et dit la vérité tout de suite. b2 demande une nouvelle page et sa fiche.
- **Q3. Le compteur d'alertes critiques doit-il se borner aux dates récentes ?** Aujourd'hui il compte toutes les alertes critiques ouvertes, sans borne. Recommandation : ne pas changer le chiffre (c'est une règle de risque) ; l'écrire « tous jours confondus ».
- **Q4. Aligner « À organiser » (carte) et « Organiser » (tuile) comme « Interventions » ?** Recommandation : oui, le même principe, un nom par chiffre.
- **Q5. Mémoriser l'état au retour : quelles pages ?** Recommandation : Cockpit (groupe et défilement) et Brief (période et défilement) ; Pulse n'a pas de filtre à conserver.

## 9. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt** : toutes les lignes citées ci-dessus, relues sur `origin/production` au `ea09360a`. En particulier le partage de `nbPriorites` entre Cockpit et Produits (l.2270, l.2273, l.2660), l'absence de paramètre lu par la page d'inventaire, la cible Verify des secteurs Opérations, la variable unique `r.comptes.agir`.

**Non prouvé** :
- (e) : le comportement réel au retour (cache arrière) n'est pas mesuré, je ne l'ai lu qu'au code ; seule la recette navigateur du rail peut le trancher.
- (a) : je n'ai pas lu tous les chemins d'erreur de `calculerCandidatsHome` ; j'ai vu qu'il rend une liste vide avec un `console.error` (l.48) et que la description répond « Rien à analyser » dans ce cas (l.2248).
- (d) : que la tuile « Agir » et la carte « Interventions » soient visibles en même temps à l'écran dépend des feuilles de style et de la taille d'écran ; je l'ai lu au code, pas vu.
- (b) : je n'ai pas relevé tous les lieux du Brief où le titre de frein est rendu avec son lien ; j'ai suivi `cible` jusqu'au catalogue des secteurs.
- Aucune lecture de base, aucun outil Supabase.
