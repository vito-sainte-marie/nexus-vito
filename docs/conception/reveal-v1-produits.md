# NEXUS Reveal, V1 Produits : fiche avant code

Document seul. Aucune ligne de code V1 n'est écrite avant la relecture de Guardian. Branche de départ : `production` (3980e84d). Couche de présentation seulement : mêmes requêtes, mêmes calculs, mêmes valeurs affichées.

## 1. Ce que fait la page aujourd'hui

`NEXUS-Produits-v1.html` pose un squelette `#syntheseAccueil` (ligne 468) et lance `SK_CHARGE` par `NexusSkeleton.charge(SK_ACCUEIL, SK_CHARGE, {page:true, relancer})` (lignes 1072 à 1081). Une seule section de page attend donc tout `SK_CHARGE`. Ensuite `afficherSyntheseAccueil()` (ligne 2313) remplit la synthèse.

`SK_CHARGE` fait, dans cet ordre :

1. `construireProduitsLive()` (ligne 730) :
   - attend `nexusFuseauSite` ;
   - lance `listerPeriodes()` et, sans attendre, `prechargerAnnexes()` (ligne 1005), qui amorce en parallèle `lireStockRecent`, `lireComptagesInventaire`, `lirePromotionsCampagne`, `chargerPhotosProduits` et `lireTablesSite` (tous en cache et tolérants à l'erreur) ;
   - attend la liste des périodes, puis `Promise.all` sur `lirePeriode` des périodes utiles, puis `lireStockRecent`, puis construit les produits.
2. `attacherMesures()` (ligne 933), en séquence :
   - `lirePeriode(per)` : déjà en cache ;
   - `listerPeriodes()` : déjà en cache ;
   - **`lirePeriode(prec)`, la période précédente : requête propre, non amorcée, c'est la seule attente en série réelle** ;
   - `lireStockRecent`, `lireTablesSite`, `lireComptagesInventaire`, `lirePromotionsCampagne` : déjà en vol, ils se résolvent aussitôt ;
   - `NexusProduitsMesure.mesurer`, puis les affectations (`LIGNES_PRECEDENTES`, `DECLARATIONS_PRODUITS`, `LECTURES_MARGE`, `COMPTAGES_PRODUITS`, `PROMOTIONS_BRUTES`, `SYNTHESE_PRODUITS`, `RESUME_PRODUITS`, `SYNTHESE_STOCK_DATE`, `MESURES_PRODUITS`, `p.mesure`).
3. `chargerPhotosProduits()` : déjà amorcée, quasi sans attente.

## 2. Sections et vraies dépendances

| Section | Besoin réel | Attend aujourd'hui | Attente inutile |
|---|---|---|---|
| Synthèse d'accueil (`#syntheseAccueil`, seule section de page) | périodes (courante et précédente), stock, tables du site, mesures. `indicateursAccueil()` (ligne 2229) lit `SYNTHESE_PRODUITS`, `MESURES_PRODUITS`, les produits dormants, `vuesDisponibles` et `scannerResultat()` | tout `SK_CHARGE` | comptages, promotions, photos |
| Vue stock | `COMPTAGES_PRODUITS` (ligne 2190) | déjà lus avant l'accueil | oui pour l'accueil, non pour cette vue |
| Fiche produit et vue promotions | `promotionsCourantes()` (ligne 1055, badge ligne 1115), `PRODUCT_PHOTOS` (lignes 2683, 2940) | déjà lus avant l'accueil | idem |

Ce qui attend réellement quoi : l'accueil dépend des périodes, du stock et des mesures, donc des deux lectures de période. Les comptages, les promotions et les photos n'entrent dans aucun chiffre de l'accueil.

Attentes inutiles repérées :

- `await chargerPhotosProduits()` dans `SK_CHARGE`, ainsi que les `await` des comptages et des promotions dans `attacherMesures` : pour l'accueil, ils ne conditionnent rien. Ils sont déjà amorcés, leur coût est faible quand tout répond vite, mais ils tiennent l'accueil si l'une de ces lectures est lente.
- `lirePeriode(prec)` part trop tard : on connaît la période précédente dès que la liste des périodes est lue, mais la requête ne part qu'après les lectures de `per`. C'est la seule attente en série réelle.

## 3. Pistes (sans code avant relecture)

Toutes gardent la même requête, le même calcul et la même valeur.

- A. Amorcer `lirePeriode(prec)` en même temps que les périodes affichées, dans le même `Promise.all` de `construireProduitsLive`. Même appel, parti plus tôt, déjà en cache à l'arrivée dans `attacherMesures`.
- B. Sortir de `SK_CHARGE` les attentes de comptages, promotions et photos : les affectations `COMPTAGES_PRODUITS`, `PROMOTIONS_BRUTES` et `PRODUCT_PHOTOS` se font quand la promesse déjà amorcée répond, avant le premier affichage d'une vue qui s'en sert. Une section vraiment dépendante (stock, promotions, fiche produit) continue d'attendre sa donnée.
- C. Brancher la révélation V0 (`nexus-reveal.js`, `nexus-mouvement.css`) et marquer les chiffres de la synthèse (`data-count`, `data-dec`, `data-bar`, `data-ind`), le marqueur portant déjà le chiffre formaté au premier rendu (cause du seul décalage de V0).

Le risque de B : une vue ouverte avant l'arrivée d'une annexe doit attendre cette annexe, pas afficher une valeur vide. À l'ouverture de la vue, on reprend `await` sur la promesse déjà en cache. Jamais de valeur par défaut qui change de sens.

## 4. Test de non-régression des valeurs affichées

Avant et après, sur les mêmes données de Test (mode APERCU exclu, il fabrique ses propres produits) :

1. Relever, par section, le texte de `#syntheseAccueil` et la sortie sérialisée de `indicateursAccueil()`.
2. Relever `SYNTHESE_PRODUITS`, `MESURES_PRODUITS`, `COMPTAGES_PRODUITS`, `PROMOTIONS_BRUTES` et la liste `PRODUCT_PHOTOS` (clés seulement).
3. Comparer champ à champ ; toute différence fait échouer le test.
4. Cas d'attente réelle : vue stock et vue promotions ouvertes avant l'arrivée de l'annexe, valeur identique à la lecture de référence.
5. Cas d'erreur : une annexe en échec (lecture tolérante, donc vide comme aujourd'hui) donne le même affichage qu'avant.

Le test est un fichier `test_*.js` propre à V1, lu par `run-tests.js`. Base de la suite : 8 échecs préexistants, inchangés.

## 5. Recouvrement avec #410 et #412

Vérifié sur la liste des fichiers des deux PR ouvertes :

- #410 (signaux en parallèle, scripts différés, pdf-lib à la demande) touche `NEXUS-App-v1.html`, `NEXUS-Brief-v1.html`, `nexus-charger-pdf.js`, `nexus-demarrer-principal.js` et d'autres pages. Pas `NEXUS-Produits-v1.html`. Recouvrement avec V1 : aucun. Il concerne V2 (Brief) : les scripts différés de #410 et le mouvement de V2 toucheront les mêmes en-têtes.
- #412 (ventes du Stock calculées côté base) touche `NEXUS-App-v1.html`, `NEXUS-Brief-v1.html`, `NEXUS-Cockpit-v2.html`, `nexus-conseiller-donnees.js`, une migration. `NEXUS-Produits-v1.html` ne charge ni `nexus-conseiller-donnees.js` ni `nexus-charger-pdf.js` ni `nexus-demarrer-principal.js`. Recouvrement avec V1 : aucun. Avec V2 (Brief, Cockpit) : oui, à traiter à ce moment.

V1 ne reprend aucune ligne de #410 ni de #412.

## 6. En-tête de Produits

- Google Fonts : un `preconnect` et une feuille de style bloquante au rendu (IBM Plex Mono et Sans, `display=swap`), lignes 17 et 18. La feuille bloque le premier rendu tant que la réponse n'est pas là ; `display=swap` n'évite que l'invisibilité du texte. Piste : charger la feuille hors chemin critique (`media="print"` puis bascule) ou héberger les polices. C'est un changement de chargement, pas de valeur : à proposer à part, à ta décision.
- Scripts : environ 29 scripts synchrones dans l'en-tête (lignes 400 à 428), dont `supabase-js` depuis le CDN jsdelivr, `nexus-skeleton.js?v=20261129-2200` et les `nexus-*.js`. Chacun retarde le premier rendu. #410 diffère déjà une partie de ceux des autres pages ; pour Produits, je ne touche pas l'ordre en V1 sans ton feu vert, parce que `nexus-skeleton.js` doit rester prêt avant le premier squelette.
- `nexus-reveal.js` et `nexus-mouvement.css` ne sont pas encore dans l'en-tête : V1 les ajoute (avec le relèvement de `?v=` exigé par `test_versions_scripts_20261121.js`).

## 7. Mesures avant et après

Protocole demandé : Chrome réel, 375 px, médiane de 5 passes, CPU ×4 et 4G lente, relevés `NexusMesure` (structure ≤ 200 ms après `responseEnd`, premier chiffre utile, page complète, CLS 0, aucune tâche longue ajoutée, indicateur < 1 s, allongement ≤ 600 ms).

- Chrome réel : oui, par l'extension. Le navigateur intégré à l'app est masqué, sa boucle d'images est ralentie, ses relevés sont invalides.
- CPU ×4 et 4G lente (`Emulation.setCPUThrottlingRate`, `Network.emulateNetworkConditions`) : **les outils dont je dispose exécutent du JavaScript dans la page, sans accès à CDP.** Je ne peux donc pas poser ces deux limites. Je mesurerai sans bridage (5 passes, 375 px) et je le dirai en tête des relevés. **Guardian mesure avec bridage** ; le script de mesure est celui de V0.
- Livraison à Guardian : SHA de tête, URL d'aperçu Cloudflare, relevés bruts avant et après, captures à 375 et 1280 px en Jour et Nuit. Test et aperçu seulement, rien en Production.

## 8. `demarrerSequenceFinale()` dans Brief (pour la fiche V2, sans conclusion)

Constat, `NEXUS-Brief-v1.html` :

- `demarrerAnimationChargement()` (autour de la ligne 2020) renvoie `{tickSecteur, demarrerSequenceFinale}`, ou `null` si l'écran de chargement a déjà été remplacé (chargement rapide). Appel à la ligne 691.
- `demarrerSequenceFinale()` (lignes 2059 à 2063) : `changerMessage('Croisement des signaux')` aussitôt, `changerMessage('Hiérarchisation des priorités')` par `setTimeout` à 500 ms, `changerMessage('Préparation du Brief')` à 1000 ms.
- `changerMessage(texte)` ajoute la classe `fade`, change le texte après 250 ms, retire `fade`.
- Conditions : appelée après le `Promise.all` des chargeurs, donc une fois les données arrivées, et seulement si `ANIMATION_CHARGEMENT` n'est pas `null` ; l'écran de chargement est ensuite remplacé par le premier `renderBrief`. Ce que je n'ai pas encore établi : s'il reste une attente entre cet appel et `renderBrief` (à vérifier pour V2, `construireBrief` après la ligne 691).
- Test existant : `test_brief_chargement_dynamique.js` (ligne 95) exige le retour `{tickSecteur, demarrerSequenceFinale}`.

## 9. Ce qui est demandé à Guardian

Relire ce document. Sans objection, je code A, B et C sur la branche `claude/reveal-v1-produits` (départ `production`), puis je livre le SHA, l'aperçu et les relevés.
