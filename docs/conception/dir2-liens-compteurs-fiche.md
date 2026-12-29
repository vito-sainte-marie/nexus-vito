# DIR-2 : « Liens et compteurs : une ligne, une destination », fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7, fiche courte).
Lot : DIR-2 du plan « Direction d'exploitation ». Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base. Le code viendra sur « go code » du gérant.

**Mise à jour du 29/12 (version 2)**, après les arbitrages du gérant relayés par Guardian (commentaires 8182407445 et 8184247879) : **Q1 = a1** : le favori Cockpit de Pulse n'affiche aucun chiffre et aucun badge, seulement la description fixe « Urgences et interventions du jour », identique dans tous les états ; les tests de compteur du favori sont retirés et remplacés par un test de description fixe avec mutant. **Q2 = b1 maintenant** (un lien qui dit la vérité) ; **b2, la liste filtrée, n'est plus un livrable de ce lot** : c'est un lot à part, avec sa propre fiche, après le gel de l'inventaire ; la carte 2b de la maquette est retirée. **Q3** : le compteur n'est pas borné, il s'écrit « tous jours confondus ». **Q4** : oui, aligner « À organiser » et « Organiser » comme « Interventions ». **Q5** : le comportement au retour est mesuré en recette navigateur. Les points (c) et (d), et la voie a2 (module partagé), sont tranchés : (c) et (d) restent dans le lot, a2 est écartée. Les sections 3 (a et b), 4, 5, 6, 7, 8 et la maquette sont mises à jour ; les lignes de code n'ont pas bougé (spot-check à la fin de la section 9).

Le skill `nexus-design-experience` est introuvable dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt, sans ce skill.

Les références de ligne ont été relues sur `origin/production` au `ea09360a`, puis revérifiées le 29/12 sur la branche fusionnée avec `origin/production` à jour (`77361d99`) : trois lignes avaient bougé de un à trois rangs (nexus-brief-donnees.js, nexus-secteurs-moteur.js, relireAuRetour du Cockpit), elles sont corrigées ici. Les valeurs de la maquette sont fictives (« Station A (fictive) »). Les pages gelées (Contrôle inventaire `NEXUS-Inventaire-Manager-v1.html`, Contrôle catalogue, Anomalies, Dates courtes, `nexus-lecture-code.js`) ne sont pas touchées, et la fiche n'en propose aucune modification.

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

**Correction retenue (a1, arbitrage du gérant).** Le favori Cockpit de Pulse ne compte rien.
- Aucun chiffre, aucun badge (ni « URGENT », ni « NON LU ») : seulement la description fixe « Urgences et interventions du jour », **identique dans tous les états** (urgences présentes, aucune urgence, lecture en échec). Rien à calculer, rien de faux, aucun risque de divergence avec le Cockpit. Le chiffre reste dans le Cockpit, qui est son seul endroit.
- La répartition du Cockpit (`repartition()`, l.1382) vit dans la page : Pulse ne peut pas la rappeler sans la dupliquer, ce que l'Article 11 interdit. La voie a2 (module partagé) est écartée pour janvier.
- Le défaut « un échec de lecture s'affiche comme tout va bien » disparaît par construction : le favori n'a plus de texte qui dépende d'une lecture. Il n'y a donc plus d'état « compteurs indisponibles » à écrire.

### (b) Alertes d'inventaire critiques depuis Brief ou Pulse

**Constat : confirmé pour Pulse, à nuancer pour Brief.**
- Pulse : `nexus-pulse-priorites.js` l.51, la ligne « N alertes d'inventaire critiques ouvertes » a pour lien `LIENS.inventaire` (l.23), soit `NEXUS-Inventaire-Manager-v1.html` **sans paramètre**.
- Brief : il lit le même nombre (`NEXUS-Brief-v1.html` l.780, `alertesInvCritiquesOuvertes`) et le mêle au titre de frein « Écarts de caisse à corriger », qui mène à Verify (voir (c)). Il n'y a pas, dans le Brief, de lien propre vers les alertes d'inventaire.
- Le nombre est celui de **toutes** les alertes critiques ouvertes, sans borne de date : `nexus-brief-donnees.js` l.813, `.in('statut', ['ouverte', 'controle_manager_requis']).eq('gravite', 'critique')`.
- La destination, elle, ne sait rien filtrer : `NEXUS-Inventaire-Manager-v1.html` ne lit ni `location.search`, ni `location.hash`, ni `URLSearchParams` (recherche faite, aucune occurrence) ; elle s'ouvre sur un jour et un quart (`selDate` l.504). Sa vue « période » existe (`chargerAlertesOuvertesPeriode`, `nexus-inventaire-manager-donnees.js` l.177) mais n'est pas joignable par adresse.
- Aucune autre page ne liste les alertes d'inventaire : seules `NEXUS-Inventaire-Manager-v1.html` et `NEXUS-Inventaire-v1.html` lisent `inventaire_alertes` côté pages.

**Conséquence : « corriger seulement le lien côté Brief et Pulse » ne suffit pas.** Un paramètre ajouté au lien serait ignoré par la page gelée. Voies :
- **b1 (RETENUE, livrable de ce lot).** Dire la vérité sur le lien : le texte annonce « tous jours confondus », le bouton dit « Ouvrir le contrôle inventaire », une note précise que la page s'ouvre sur le quart du jour. Aucune page gelée touchée.
- **Liste filtrée (ex-b2) : HORS DE CE LOT.** Une page de liste en lecture seule, filtrée par gravité, statut et dates, demanderait sa propre fiche et sa propre maquette, et ne se fera qu'après le gel. Elle n'est ni proposée ni livrée ici.
- **Lever le gel de la page d'inventaire** pour qu'elle lise un paramètre : refusé d'avance par la règle des pages gelées.

### (c) « Écarts de caisse à corriger »

**Constat : confirmé.**
- Le titre est posé par `nexus-secteurs-moteur.js` l.650 : `titre: !sansEcart ? 'Écarts de caisse à corriger' : 'Risques opérationnels ouverts', detail: risques.join(' ')`.
- Le détail regroupe, dans la même liste `risques` : les alertes d'inventaire (l.639-644, « N alertes inventaire ouvertes dont M critiques »), le risque stock (l.646) et les phrases de caisse (l.647).
- La cible est celle du secteur Opérations : `nexus-secteurs-catalogue.js` l.49 `cible: 'NEXUS-Verify-v1.html'` ; côté Pulse `nexus-pulse-etats.js` l.33 `operations: { href: 'NEXUS-Verify-v1.html', libelle: 'Voir Verify' }`.
- Donc un directeur qui lit « Écarts de caisse à corriger », voit une alerte d'inventaire, clique et arrive sur Verify (la caisse).

**Correction proposée.** Une ligne, une destination : deux lignes distinctes.
- « Écarts de caisse à corriger » : ne porte que les phrases de caisse, lien Verify.
- « Alertes d'inventaire ouvertes » : ne porte que les alertes d'inventaire (et le risque stock), lien contrôle inventaire (b1).
- Le titre « Écarts de caisse à corriger » ne s'affiche que s'il y a un écart de caisse constaté ; sinon la ligne n'existe pas (règle déjà posée l.648 pour « Maîtrise non mesurée »).
- Le calcul du statut du secteur Opérations ne change pas (aucune règle de risque touchée) : seule la présentation éclate une ligne en deux.

### (d) Cockpit : « Interventions » et « Agir »

**Constat : confirmé en partie, et la nuance compte.** Ce n'est **pas** un double comptage.
- Le compteur est unique : `r.comptes.agir` (`NEXUS-Cockpit-v2.html` l.1408-1411, calculé une fois). Le commentaire l.1782 le dit : « la tuile Agir et la carte Interventions (idem Organiser) lisent la MÊME variable ».
- Mais il est écrit **trois fois sous deux noms** : la carte « Interventions » (`cartesCompteurs`, l.1878), la tuile « Agir » (l.780 `groupe-nom`, l.1782 `compte-agir`) et le titre de section « Agir N intervention(s) » (l.811, l.1781). La synthèse dit que ces trois cartes sont « seul endroit où… Interventions… sont écrits » (l.1873), ce que la tuile contredit.
- L'effet pour le lecteur : deux rangées qui semblent compter deux fois les mêmes actions.

**Correction proposée.** Un seul nom, « Interventions », pour la carte, la tuile et le titre de section (`aria-label` compris, l.1783). Un seul endroit où le chiffre est affiché en grand, les autres renvoient à lui. **Q4 tranchée (oui)** : « À organiser » (carte) et « Organiser » (tuile) sont alignés de la même façon, un nom par chiffre. Les noms `Développer` et `Suivre` ne bougent pas. Aucun calcul ne change.

### (e) Au retour, garder le filtre et la position

**Constat : non prouvé au code, probable.**
- Le bouton Retour est un vrai retour navigateur : `nexus-header-nav.js` l.92-93 `window.history.back()`.
- Brief, Pulse et Cockpit ne mémorisent ni filtre ni position : aucun `sessionStorage`, aucun `scrollRestoration`, aucun `replaceState` dans Brief et Cockpit (recherche faite) ; Pulse n'utilise `replaceState` que pour effacer ses paramètres de bandeau (l.3964, l.3978).
- L'état d'écran est en mémoire : Cockpit `GROUPE_CHOISI` (l.1367), groupe ouvert, carte ouverte. Le Cockpit sait conserver la position à la **relecture** (`relireAuRetour`, l.2768 à 2795, défilement et carte conservés), pas à la navigation.
- Au retour, tout dépend donc du cache arrière du navigateur (bfcache) : s'il restitue la page, la position revient ; sinon la page se recharge au haut et sans filtre. Le comportement dépend du navigateur et d'en-têtes que je n'ai pas mesurés.

**Correction proposée (à confirmer par la recette navigateur du lot de code).** Mémoriser, par page, trois choses seulement : le groupe ouvert du Cockpit, la période choisie du Brief et le défilement, dans `sessionStorage` (jamais dans une adresse), restitués au retour et effacés à la fermeture de l'onglet. Rien de personnel n'est écrit.

## 4. Textes exacts de ce qui change

Écriture naturelle, sans tiret cadratin, virgule décimale.

| Où | Texte |
|---|---|
| Favori Cockpit de Pulse (a1), tous les états | `Urgences et interventions du jour` |
| Alerte d'inventaire (b1), ligne | `2 alertes d'inventaire critiques ouvertes, tous jours confondus.` |
| Alerte d'inventaire (b1), bouton | `Ouvrir le contrôle inventaire` |
| Alerte d'inventaire (b1), note | `Le contrôle s'ouvre sur le quart du jour. Une alerte peut dater d'un autre jour.` |
| Opérations, caisse | `Écarts de caisse à corriger : 1 écart de 12,00 € au quart du matin.` avec bouton `Ouvrir Verify` |
| Opérations, inventaire | `Alertes d'inventaire ouvertes : 2, dont 2 critiques.` avec bouton `Ouvrir le contrôle inventaire` |
| Cockpit, nom unique | `Interventions` (carte, tuile, titre de section) |
| Cockpit, groupe d'organisation | `Organiser` (même mot dans la carte « À organiser » et dans la tuile) |
| Retour, Cockpit | `Groupe « Interventions » ouvert, position conservée au retour.` (état, pas un texte affiché : la page se rouvre comme on l'a quittée) |

## 5. Preuves prévues au lot de code (listées, non écrites)

- (a) **Test de description fixe** (remplace les tests de compteur du favori, qui disparaissent) : la description du favori Cockpit est exactement « Urgences et interventions du jour » pour toute entrée : plusieurs combinaisons de `nbPriorites`, `nbASurveiller`, `meilleureOpportunite`, `nbRecommandations`, liste de candidats vide, lecture en échec. Le favori ne porte aucun badge. Mutants (un par cas) : remettre `nbPriorites` dans la description ; remettre « Rien à analyser pour l'instant » en cas de liste vide ; remettre un badge URGENT ; remettre un badge NON LU. Aucun test de compteur du favori n'est écrit.
- (b) Test : le lien d'alerte critique porte le texte « tous jours confondus » et la cible prévue ; le compteur garde son filtre actuel (aucune règle de risque modifiée). Mutant : retirer la mention « tous jours confondus ».
- (c) Test : aucune phrase d'inventaire dans la ligne « Écarts de caisse à corriger » ; chaque ligne a une seule cible. Mutant : refusionner les deux.
- (d) Test : le mot « Agir » n'est plus affiché comme nom de compteur, un seul nom pour `r.comptes.agir`. Mutant : remettre « Agir ». Même test pour « À organiser » et « Organiser » (Q4) : un seul mot pour `r.comptes.organiser`. Mutant : remettre « À organiser » dans la carte.
- (e) Recette navigateur par le rail (Q5) : ouvrir un groupe, défiler, ouvrir un lien, revenir. Position et groupe conservés. C'est la seule mesure possible du comportement au retour.
- Tout script modifié voit son `?v=` changé dans toutes les pages qui le chargent (`test_versions_scripts_20261121`).

## 6. Un calcul, une voix (Article 11)

Aucun nouveau calcul n'est créé : (a1) retire un chiffre et un badge, (b1) ajoute un mot, (c) éclate une ligne sans changer ce qu'elle mesure, (d) renomme. Aucun code partagé n'est créé : la voie a2 et la liste filtrée ne font pas partie du lot.

## 7. Maquette

`docs/conception/maquettes/dir2-liens-compteurs-2026-12-28.html` (révision du 29/12) : six états. 1 favori Cockpit, description fixe, identique dans tous les états, sans chiffre ni badge (remplace les anciens états 1a, 1b, 1c) ; 2 alerte d'inventaire avec lien honnête (b1) ; 3a Opérations, caisse ; 3b Opérations, inventaire ; 4 Cockpit, nom unique ; 5 retour, Cockpit. La carte 2b (liste filtrée) est retirée. En Jour et Nuit, à 390 et 1 280 px, valeurs fictives, cibles de 44 px. Le texte de l'état 5 est ajusté (« Groupe « Interventions » ouvert, position conservée au retour. ») parce que l'ancien texte parlait de la liste filtrée, qui n'est plus dans le lot.

## 8. Questions : toutes tranchées par le gérant (29/12)

- **Q1 : a1.** Favori Cockpit sans chiffre ni badge, description fixe. (a2 écartée.)
- **Q2 : b1 maintenant.** Un lien qui dit la vérité. La liste filtrée (b2) est un lot à part, après le gel, avec sa propre fiche : elle n'est pas dans ce lot.
- **Q3 : ne pas borner le compteur.** Il s'écrit « tous jours confondus ». Aucune règle de risque ne change.
- **Q4 : oui.** « À organiser » (carte) et « Organiser » (tuile) alignés.
- **Q5 : recette navigateur.** Le comportement au retour est mesuré par la recette du rail, pas deviné.

Aucune question ouverte restante dans cette fiche.

## 9. VÉRIFIÉ, DÉCLARÉ

**VÉRIFIÉ au dépôt** : toutes les lignes citées ci-dessus, relues au `ea09360a`, puis revérifiées au `77361d99` pour les plus citées (App l.2248, 2270, 2273, 2660 ; pulse-priorites l.23 et l.51 ; secteurs-catalogue l.49 ; pulse-etats l.33 ; Cockpit l.780, 811, 1367, 1382, 1408, 1639, 1782, 1873, 1878 ; header-nav l.93 ; inventaire-manager l.504 et l.177 : inchangées ; trois corrigées ci-dessus). Les autres citations n'ont pas été revérifiées une à une. En particulier le partage de `nbPriorites` entre Cockpit et Produits (l.2270, l.2273, l.2660), l'absence de paramètre lu par la page d'inventaire, la cible Verify des secteurs Opérations, la variable unique `r.comptes.agir`.

**Non prouvé** :
- (e) : le comportement réel au retour (cache arrière) n'est pas mesuré, je ne l'ai lu qu'au code ; seule la recette navigateur du rail peut le trancher.
- (a) : je n'ai pas lu tous les chemins d'erreur de `calculerCandidatsHome` ; j'ai vu qu'il rend une liste vide avec un `console.error` (l.48) et que la description répond « Rien à analyser » dans ce cas (l.2248).
- (d) : que la tuile « Agir » et la carte « Interventions » soient visibles en même temps à l'écran dépend des feuilles de style et de la taille d'écran ; je l'ai lu au code, pas vu.
- (b) : je n'ai pas relevé tous les lieux du Brief où le titre de frein est rendu avec son lien ; j'ai suivi `cible` jusqu'au catalogue des secteurs.
- Aucune lecture de base, aucun outil Supabase.
- Version 2 : spot-check des lignes les plus citées sur `origin/production` à jour (voir le rapport de la PR) ; les lignes non revérifiées une à une restent celles du `ea09360a`.

## 10. Mesures de la maquette (Playwright, Chromium sans écran, polices de repli)

Six états, quatre cadres (390 et 1 280 px, Nuit et Jour). Boutons et liens-boutons : 44 px de haut au minimum dans les quatre cadres (203 × 44, 107 × 44, 203 × 44). Contraste minimal : 5,34 en Nuit, 4,96 en Jour (lien « Ouvrir le contrôle inventaire »). Aucun débordement horizontal. Le favori Cockpit n'a ni chiffre ni badge : un seul texte fixe.
