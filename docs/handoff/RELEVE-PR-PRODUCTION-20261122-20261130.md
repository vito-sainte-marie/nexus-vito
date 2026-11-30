# Relevé des PR fusionnées vers `production`, du 22/11 au 30/11/2026

Établi le 30/11/2026 par CC dans le lot HANDOFF-RECONCILIATION-20261130 (demande E2). Lecture seule : API GitHub (PR, commits, runs de déploiement) et commentaires [Guardian] de #160, #383 et #409. Aucune lecture de la base de Production. Aucune demande, décision ni GO n’est créé par ce relevé (règle A18).

## Comment lire les trois statuts

- **Livraison prouvée** : le commit de fusion est dans `origin/production` et un run « Déploiement Production (GitHub Pages) » a réussi sur ce commit, ou sur un descendant (mentionné « via descendant »).
- **Autorisation retrouvée** : un commentaire [Guardian] sur #160, #383 ou #409 relaie, dans la même phrase que le numéro de la PR, un GO de fusion ou de mise en ligne. Le lien est donné. Le texte dit « pilote » ou « gérant » selon la date ; il est repris tel quel.
- **Non démontré** : aucune phrase de ce type n’a été retrouvée par cette recherche. Cela ne dit pas qu’il n’y a pas eu de GO ; cela dit que ce relevé ne peut pas le prouver. À instruire par Guardian, sans reconstitution rétroactive.

## Limites

- Le nombre de PR est 81. La demande en annonçait 70 (#352 à #450) ; la mesure donne 81, toutes fusionnées vers `production` entre le 22/11 et le 30/11.
- Le « lot de rattachement » est déduit du titre et du nom de branche ; ce n’est pas un champ du registre.
- « Migrations » liste les fichiers `supabase/migrations/` du diff de la PR. Leur application en Production n’est ni lue ni démontrée ici (hors périmètre : registre des migrations Production, E4).
- Environnement : toutes les PR visent `production` (site servi par GitHub Pages). Une base Test n’est pas concernée par une fusion.

## Relevé

| PR | Titre | Commit de fusion | Date | Lot (déduit) | Migrations (diff) | Livraison | Autorisation |
|---|---|---|---|---|---|---|---|
| #352 | Dates courtes Lot 1 : tables, fonction d'écriture, recette (brouillon) | `7e78868d` | 2026-11-22 | DATES-COURTES | 20261121120000 | prouvée (run 45032180911) | retrouvée : [160#issuecomment-7080462896](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7080462896) |
| #354 | Dates courtes lot 5 : Prévention des pertes | `d7736d9f` | 2026-11-22 | DATES-COURTES | aucune | prouvée (run 45055224638) | retrouvée : [160#issuecomment-7083622971](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7083622971) |
| #356 | Prévention des pertes : quantité en chiffre principal | `e824d0fe` | 2026-11-22 | DATES-COURTES | aucune | prouvée (run 45058618236) | retrouvée : [160#issuecomment-7084087339](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7084087339) |
| #357 | Dates courtes : entrée de menu manager (Performer) | `68cf6934` | 2026-11-22 | DATES-COURTES | aucune | prouvée (run 45060537219) | retrouvée : [160#issuecomment-7084370383](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7084370383) |
| #358 | Dates courtes lot 2 : relevé employé | `b50e3a1c` | 2026-11-22 | DATES-COURTES | 20261122140000 | prouvée (run 45068442550) | retrouvée : [160#issuecomment-7085551766](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7085551766) |
| #359 | Dates courtes lot 2.1 : nom de tournée généré, Renommer | `cff21c00` | 2026-11-22 | DATES-COURTES | 20261122180000 | prouvée (run 45073778498) | retrouvée : [160#issuecomment-7086279731](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7086279731) |
| #360 | Dates courtes lot 2.2 : scan caméra iPhone (ZXing en lecture continue) | `f04d84f6` | 2026-11-22 | DATES-COURTES | aucune | prouvée (run 45077952327) | retrouvée : [160#issuecomment-7086849757](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7086849757) |
| #361 | Dates courtes : menu latéral bureau, recherche, raccourcis (lot 2.3) | `6f64f54f` | 2026-11-22 | DATES-COURTES | aucune | prouvée (run 45086133902) | retrouvée : [160#issuecomment-7087975527](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7087975527) |
| #362 | Dates courtes : normalisation GTIN-14 (étape 2, Test) | `c6d74e7b` | 2026-11-23 | DATES-COURTES | 20261123100000 | prouvée (run 45095470213) | retrouvée : [160#issuecomment-7089268573](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7089268573) |
| #363 | Versions de scripts : source du Relevé restaurée, garde contre un arbre construit | `5a8f1ad0` | 2026-11-23 | non déduit du titre ni de la branche | aucune | prouvée (run 45145654684) | retrouvée : [160#issuecomment-7096463547](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7096463547) |
| #364 | Dates courtes lot 3 : Suivi des contrôles DLC (lecture seule + certifier / demander une correction) | `cc329132` | 2026-11-23 | DATES-COURTES | 20261123140000 | prouvée (run 45235635606) | retrouvée : [160#issuecomment-7109790111](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7109790111) |
| #365 | Relevé : correction de la saisie sur iPhone (débordement, date vide, code lu) | `6f95feac` | 2026-11-23 | non déduit du titre ni de la branche | aucune | prouvée (run 45273226324) | retrouvée : [160#issuecomment-7114931320](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7114931320) |
| #366 | Dates courtes lot B : annuler une tournée | `f51907ff` | 2026-11-24 | DATES-COURTES | 20261124100000 | prouvée (run 45303550796) | retrouvée : [160#issuecomment-7118911883](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7118911883) |
| #367 | Accueil Renfort comme Caissière ; Dates courtes selon le poste du jour | `3026932d` | 2026-11-24 | DATES-COURTES | 20261124140000 | prouvée (run 45399620500) | retrouvée : [160#issuecomment-7132313340](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7132313340) |
| #368 | Accueil caissière : bouton FDJ à compter | `27db9c73` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45405189457) | retrouvée : [160#issuecomment-7133086391](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7133086391) |
| #369 | Prise de poste : retour à l'accueil pour caissière et renfort | `2afc9b69` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45405189457, via descendant 27db9c73) | retrouvée : [160#issuecomment-7133086391](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7133086391) |
| #370 | Relevé dates courtes : le droit vient du poste du jour (serveur) | `e3e8810f` | 2026-11-24 | DATES-COURTES | aucune | prouvée (run 45405189457, via descendant 27db9c73) | retrouvée : [160#issuecomment-7133086391](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7133086391) |
| #371 | Inventaire : scripts injectés versionnés, bouton Calc. | `7aa710de` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45424514513) | retrouvée : [160#issuecomment-7135892208](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7135892208) |
| #372 | Lot 2 : prise de poste simplifiée | `9ea6c7b1` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45441634862) | retrouvée : [160#issuecomment-7138277985](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7138277985) |
| #373 | Icône de la calculatrice de comptage | `f62e7e0f` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45442942386) | retrouvée : [160#issuecomment-7138453744](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7138453744) |
| #374 | Lot 3 mobile : accueil employé | `ca61448a` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45448989530) | retrouvée : [160#issuecomment-7139261440](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7139261440) |
| #375 | Lot 3 bureau : accueil employé sur deux colonnes (vue bureau activée) | `b0c1557c` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45453322984) | retrouvée : [160#issuecomment-7139834695](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7139834695) |
| #376 | Garde de gestion partagée et menu latéral filtré par rôle | `8917f389` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45464817957) | retrouvée : [160#issuecomment-7141364403](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7141364403) |
| #377 | RLS-1 : vues FDJ security_invoker, évaluations et tenue limitées à l'employé | `076f7b46` | 2026-11-24 | RLS-3 | 20261125100000 | prouvée (run 45472004888) | retrouvée : [160#issuecomment-7142347035](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7142347035) |
| #378 | Menu latéral employé : faits réels du jour | `e135d630` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45472873752) | retrouvée : [160#issuecomment-7142460643](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7142460643) |
| #379 | RLS lot 2 : lectures gestion et écritures inventaire_lots par rôle | `8c4b71a4` | 2026-11-24 | RLS-3 | 20261125140000 | prouvée (run 45480152835) | retrouvée : [160#issuecomment-7143459213](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7143459213) |
| #380 | RLS lot 3 : quatre vues en security_invoker | `15308601` | 2026-11-24 | RLS-3 | 20261125180000 | prouvée (run 45502552900) | retrouvée : [160#issuecomment-7146446545](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7146446545) |
| #381 | Sécurité de la connexion, étape 2 (phase A : rapport, aucun code) | `b7a7d3f8` | 2026-11-26 | RLS-3 | 20261126090000, 20261126120000, 20261126130000, 20261126140000, 20261126150000, 20261126160000, 20261126170000, 20261126180000, 20261126190000, 20261126200000, 20261126210000, 20261126220000, 20261126230000, 20261127090000 | prouvée (run 45829158862) | non démontré |
| #382 | Inventaire : icônes SVG à la place des emojis (lot 2) | `4d9abca6` | 2026-11-24 | non déduit du titre ni de la branche | aucune | prouvée (run 45509579505) | retrouvée : [160#issuecomment-7147353844](https://github.com/vito-sainte-marie/nexus-vito/issues/160#issuecomment-7147353844) |
| #384 | Canal Guardian : #383, suite de #160 | `c9617c1c` | 2026-11-25 | non déduit du titre ni de la branche | aucune | prouvée (run 45622436694) | retrouvée : [383#issuecomment-7163526420](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7163526420) |
| #385 | Paye : dossier PDF, libellé « aucun élément » pour les heures sup. en attente | `c73f0cfc` | 2026-11-29 | REFONTE-PAYE (#383) | aucune | prouvée (run 46297868288) | non démontré |
| #386 | Paye : refonte du dossier comptable PDF et du panneau (#383) | `843437f9` | 2026-11-26 | REFONTE-PAYE (#383) | 20261125200000 | prouvée (run 45743338408) | non démontré |
| #387 | Paye : finition graphique du dossier comptable PDF | `5d29c931` | 2026-11-26 | REFONTE-PAYE (#383) | aucune | prouvée (run 45752013956) | retrouvée : [383#issuecomment-7182093695](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7182093695) |
| #388 | Procédure connexion : déroulé réel de la bascule et correction expires_in | `bdeca9ff` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45831745570, via descendant 23b9a7dd) | non démontré |
| #389 | test(accueil): tests C2b indépendants de l'heure réelle | `23b9a7dd` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45831745570) | non démontré |
| #391 | Brief en mode Jour (lot 3) | `fe836efc` | 2026-11-26 | REVEAL | aucune | prouvée (run 45840203795) | retrouvée : [383#issuecomment-7195008126](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7195008126) |
| #395 | A1 : autorité unique de l'écart de caisse (somme /piste/ + /boutique/) | `39d67a41` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45905449959) | retrouvée : [383#issuecomment-7204777926](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7204777926) |
| #396 | Lot A2 : filtre de station obligatoire sur les lecteurs | `e5e0d433` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45909374718) | retrouvée : [383#issuecomment-7205328107](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7205328107) |
| #397 | A3 : autorité unique du jour de la station (fuseau) | `7fb848bd` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45910226996) | retrouvée : [383#issuecomment-7205444562](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7205444562) |
| #398 | A2b — garde de station sur cinq pages | `036d2ef4` | 2026-11-26 | non déduit du titre ni de la branche | aucune | prouvée (run 45911561058) | non démontré |
| #399 | B0-perf : Brief, repli carburant et pagination parallèles, connexion non bloquante | `f8928dce` | 2026-11-27 | B0-perf | aucune | prouvée (run 45915906325) | retrouvée : [383#issuecomment-7206373497](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7206373497) |
| #401 | B0-perf-2 : chaîne carburant et mesure précise | `0ba62a0b` | 2026-11-27 | B0-perf | aucune | prouvée (run 45918328442) | retrouvée : [383#issuecomment-7206805587](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7206805587) |
| #402 | B0-perf-3 : Brief, stock parallele et risques non bloquants | `c84df095` | 2026-11-27 | B0-perf | aucune | prouvée (run 45920055679) | retrouvée : [383#issuecomment-7206936359](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7206936359) |
| #404 | B0-perf-4b : repli carburant en une seule vague | `f3f89f7f` | 2026-11-27 | B0-perf | aucune | prouvée (run 45924772710) | retrouvée : [383#issuecomment-7207610351](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7207610351) |
| #405 | Brief B0-perf-4a : démarrage en parallèle, garde avant tout rendu | `d3a7e762` | 2026-11-27 | B0-perf | aucune | prouvée (run 45925059979) | retrouvée : [383#issuecomment-7207650683](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7207650683) |
| #407 | Brief perf 4c : diagnostic du repli carburant (?diag=perf) | `f938a009` | 2026-11-27 | B0-perf | aucune | prouvée (run 45926220695) | retrouvée : [383#issuecomment-7207893051](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7207893051) |
| #408 | Brief B0-perf-5 : jour courant en plage unique, alerte connexion non bloquante | `5a5243a9` | 2026-11-27 | B0-perf | aucune | prouvée (run 45979467706) | retrouvée : [383#issuecomment-7215512826](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7215512826) |
| #410 | perf(B0-perf-6): signaux en parallèle, scripts différés, pdf-lib à la demande | `ec73aba6` | 2026-11-30 | B0-perf | aucune | prouvée (run 46410352815) | retrouvée : [409#issuecomment-7277188011](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7277188011) |
| #411 | perf(B0-perf-6a): signaux avant la grande vague | `fd0ac0dc` | 2026-11-27 | B0-perf | aucune | prouvée (run 45990516522) | retrouvée : [409#issuecomment-7217082739](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7217082739) |
| #413 | perf-8 : stock_releves_derniers(p_site) (brouillon, Test d'abord) | `613c7e8b` | 2026-11-27 | B0-perf | 20261127150000 | prouvée (run 46006701941) | non démontré |
| #414 | Lot A4 étape 1 : doublons de calcul, état réel (document) | `8d1caca7` | 2026-11-27 | A4 | aucune | prouvée (run 46052389849, via descendant 73b7fe5c) | non démontré |
| #415 | A4-2 : source unique du rang de niveau (garde + parité) | `8d1caca7` | 2026-11-27 | A4 | aucune | prouvée (run 46052389849, via descendant 73b7fe5c) | retrouvée : [409#issuecomment-7226121464](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7226121464) |
| #416 | A4-1 : cible de marge lue dans tarif_seuils | `7c5ed99c` | 2026-11-28 | A4 | 20261128100000, 20261128140000 | prouvée (run 46164275989, via descendant 1b75cd62) | non démontré |
| #417 | A4-4 : une seule règle de ponctualité | `73b7fe5c` | 2026-11-27 | A4 | aucune | prouvée (run 46052389849) | retrouvée : [409#issuecomment-7226121464](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7226121464) |
| #418 | A4-3 : ordonnerPriorites (ordre inchangé) | `bb9ffc86` | 2026-11-27 | A4 | aucune | prouvée (run 46052389849, via descendant 73b7fe5c) | retrouvée : [409#issuecomment-7226121464](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7226121464) |
| #419 | Objectifs de station R1 (#394) : schéma et habilitation (Test) | `ff0e9942` | 2026-11-28 | non déduit du titre ni de la branche | 20261127160000 | prouvée (run 46087660234) | non démontré |
| #420 | Objectifs de station R2 (#394) : RPC de proposition, validation, retrait, habilitation (Test) | `ff0e9942` | 2026-11-28 | non déduit du titre ni de la branche | 20261127160000, 20261127170000 | prouvée (run 46087660234) | non démontré |
| #421 | Lot correctif : mention Indice, tiret Radar, séries de ponctualité suspendues | `e332c679` | 2026-11-27 | A4 | aucune | prouvée (run 46059071727) | retrouvée : [409#issuecomment-7227118271](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7227118271) |
| #424 | Objectifs : chaîne R1, R2, garde, A4-1b, R2b vers production | `ff0e9942` | 2026-11-28 | A4 | 20261127160000, 20261127170000, 20261127170500, 20261127171000, 20261127172000 | prouvée (run 46087660234) | non démontré |
| #425 | A4-1c : carte Objectif de marge de la station (interface) | `0102c2e0` | 2026-11-28 | A4 | aucune | prouvée (run 46108918959) | retrouvée : [409#issuecomment-7234234996](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7234234996) |
| #426 | A4-1d : périmètre exclu et objectif calculé (Test) | `7c5ed99c` | 2026-11-28 | A4 | 20261128100000, 20261128140000 | prouvée (run 46164275989, via descendant 1b75cd62) | non démontré |
| #427 | A4-1f : carte Objectifs de marge par famille | `1b75cd62` | 2026-11-28 | A4 | 20261128100000, 20261128140000 | prouvée (run 46164275989) | non démontré |
| #428 | A4-1f-bis : carte Objectifs de marge repliable, repliée par défaut | `98870d1b` | 2026-11-28 | A4 | aucune | prouvée (run 46184278337) | retrouvée : [409#issuecomment-7245000600](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7245000600) |
| #429 | S1 : NEXUS Skeleton, composant partagé et pilote Produits (dépend de #428) | `421ad3e4` | 2026-11-28 | REVEAL | aucune | prouvée (run 46191779295) | retrouvée : [409#issuecomment-7246048201](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7246048201) |
| #430 | H1 : l'accueil gérant ne lit plus la cible de marge | `c31270e5` | 2026-11-28 | non déduit du titre ni de la branche | aucune | prouvée (run 46190456827) | retrouvée : [409#issuecomment-7245863179](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7245863179) |
| #431 | M0 : mesure de performance partagée (?diag=perf) | `0955825a` | 2026-11-28 | B0-perf | aucune | prouvée (run 46203701198, via descendant 2e0ec842) | retrouvée : [409#issuecomment-7247731557](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7247731557) |
| #432 | P1 Produits : lectures en parallèle (Test) | `2e0ec842` | 2026-11-28 | REVEAL | aucune | prouvée (run 46203701198) | retrouvée : [409#issuecomment-7247731557](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7247731557) |
| #433 | MP-C1 Mesure Produits (Test, sans migration) | `9e0a3c1e` | 2026-11-29 | REVEAL | aucune | prouvée (run 46208410750) | non démontré |
| #434 | MP-C2 : une seule marge de station (produits d'appel compris) | `1992cac5` | 2026-11-29 | REVEAL | aucune | prouvée (run 46211898310) | non démontré |
| #435 | RQ-S0 : écriture des signaux de risque réservée à deux fonctions serveur (Test) | `d65ded7d` | 2026-11-29 | RQ (risques) | 20261128150000 | prouvée (run 46222547028) | non démontré |
| #436 | RQ-C1 : moteur Risques, états et traitement (Test) | `631aa776` | 2026-11-29 | RQ (risques) | 20261129120000, 20261129130000 | prouvée (run 46278580632) | non démontré |
| #438 | Risques : « À réévaluer », search_path du seuil, versions Production consignées | `5d5ef7a6` | 2026-11-29 | RQ (risques) | 20261129150000 | prouvée (run 46284805747) | non démontré |
| #439 | IMPORT-CADENCE : rappel d'import Decenium (Test seulement) | `e0139d0e` | 2026-11-29 | IMPORT-CADENCE | 20261129160000 | prouvée (run 46298800245) | retrouvée : [409#issuecomment-7259918150](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7259918150), [409#issuecomment-7261029402](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7261029402) |
| #440 | GOUV-D1 : base de supervision et de délégation (Test uniquement) | `2b61045e` | 2026-11-29 | non déduit du titre ni de la branche | 20261130100000 | prouvée (run 46307779210) | non démontré |
| #441 | NEXUS Reveal, vague V0 (socle) | `3980e84d` | 2026-11-29 | REVEAL | aucune | prouvée (run 46318054636) | non démontré |
| #442 | Reveal V0 : structure comptée depuis responseEnd (définitions) | `ec70cc8d` | 2026-11-29 | REVEAL | aucune | prouvée (run 46318681122) | non démontré |
| #444 | Reveal V1 Produits : A, B, C + polices | `5f3897d0` | 2026-11-29 | REVEAL | aucune | prouvée (run 46324885573) | retrouvée : [409#issuecomment-7264717904](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7264717904) |
| #445 | Produits : bannière d'import jamais vide + suppression de --m-tard (#409) | `dd25a595` | 2026-11-30 | REVEAL | aucune | prouvée (run 46396038354) | non démontré |
| #447 | Revert #410 : nexus-config.js absent en Production (urgence) | `6a19f14c` | 2026-11-30 | non déduit du titre ni de la branche | aucune | prouvée (run 46416626400) | retrouvée : [409#issuecomment-7278206639](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7278206639) |
| #448 | Build : config avant auth même différé + épreuve sur l'arbre construit (reprise de #410) | `5d43d79b` | 2026-11-30 | non déduit du titre ni de la branche | aucune | prouvée (run 46419312874) | non démontré |
| #450 | Revert #448 : document.write ignoré, commande carburant absente (urgence) | `5c490c5f` | 2026-11-30 | non déduit du titre ni de la branche | aucune | prouvée (run 46424358747) | non démontré |

## Totaux

- Livraison prouvée : 81 sur 81.
- Autorisation retrouvée : 56 sur 81.
- Non démontré : 25 sur 81.

## Annexe E2 — Instruction Guardian du 30/11/2026

Ajout seul, daté du 30/11/2026, à la demande de Guardian (commentaire 7287012673 de #409). Aucune ligne du relevé ci-dessus n'est modifiée : les 25 « non démontré » y restent tels quels, et cette annexe les complète.

### Ce que l'annexe ajoute

Une colonne « mise en ligne approuvée » : pour chacune des 25 PR, le run de déploiement Production qui porte (ou précède) son commit, et son état d'approbation. Les 25 runs sont approuvés par le compte `vito-sainte-marie`. Niveau de preuve : **HUMAN** (approbation par ce compte), et non **VERIFIED** (l'identité de la personne derrière le compte n'est pas établie par ce relevé).

Sous-catégorie du constat 2 (« non démontré ») :

- **2a — GO de fusion retrouvé hors du critère « même phrase »** : 5 PR (#386, #441, #445, #448, #450). Le critère du relevé exige le numéro de la PR et le GO dans la même phrase ; ces cinq GO se trouvent ailleurs dans le fil.
- **2b — aucun GO retrouvé** : les 20 autres. Elles restent « non démontré ».

### Les 25 PR

| PR | Run de déploiement | État | Approuvé par | Niveau | Sous-catégorie | GO de fusion retrouvé |
|---|---|---|---|---|---|---|
| #381 | 45829158862 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #385 | 46297868288 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #386 | 45743338408 | approuvé | `vito-sainte-marie` | HUMAN | 2a | [383#issuecomment-7180877873](https://github.com/vito-sainte-marie/nexus-vito/issues/383#issuecomment-7180877873) |
| #388 | 45831745570 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #389 | 45831745570 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #398 | 45911561058 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #413 | 46006701941 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #414 | 46052389849 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #416 | 46164275989 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #419 | 46087660234 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #420 | 46087660234 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #424 | 46087660234 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #426 | 46164275989 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #427 | 46164275989 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #433 | 46208410750 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #434 | 46211898310 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #435 | 46222547028 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #436 | 46278580632 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #438 | 46284805747 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #440 | 46307779210 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #441 | 46318054636 | approuvé | `vito-sainte-marie` | HUMAN | 2a | [409#issuecomment-7263749774](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7263749774) |
| #442 | 46318681122 | approuvé | `vito-sainte-marie` | HUMAN | 2b | non démontré |
| #445 | 46396038354 | approuvé | `vito-sainte-marie` | HUMAN | 2a | [409#issuecomment-7275060521](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7275060521) |
| #448 | 46419312874 | approuvé | `vito-sainte-marie` | HUMAN | 2a | demande [409#issuecomment-7278337030](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7278337030) ; le GO lui-même n'est pas écrit sur GitHub |
| #450 | 46424358747 | approuvé | `vito-sainte-marie` | HUMAN | 2a | demande [409#issuecomment-7279230173](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7279230173) ; le GO lui-même n'est pas écrit sur GitHub |

### Totaux de l'annexe

- Mise en ligne approuvée, niveau HUMAN : 25 sur 25.
- Sous-catégorie 2a (GO retrouvé hors « même phrase ») : 5. Pour #448 et #450, seule la demande est écrite ; le GO a été donné hors GitHub.
- Sous-catégorie 2b (aucun GO retrouvé) : 20, qui restent « non démontré ». Aucune reconstitution rétroactive.

### Règle pour la suite

Tout GO donné en conversation est relayé sur #409 au moment de la fusion, avec l'heure. Sans ce relais, la PR sera « non démontrée » au prochain relevé.
