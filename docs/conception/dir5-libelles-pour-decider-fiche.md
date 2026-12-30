# DIR-5 : libellés pour décider (fiche de conception)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7 fiche courte, section 11 mouvement et définitions, 12.4 un calcul une voix, 12.10 un mutant par épreuve de garde).
Lot : DIR-5 du plan du gérant (commentaire 8169622738 de Guardian, section « DIR-5. Libellés pour décider »), demandé par Guardian (8191180709). Cette PR ne contient que cette fiche, son annexe d'inventaire et une maquette. Aucun code applicatif, aucune migration, aucun outil Supabase, aucune lecture de donnée, aucun calcul modifié. Le sujet des titres carburant, des périodes et de la couverture appartient à la fiche DIR-3 du Brief (autre agent) : je n'y touche pas.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit le référentiel lu dans le dépôt.

Toutes les lignes citées sont relues sur `origin/production` au `a329d0bf`. Valeurs de la maquette fictives (« Station A (fictive) »). Aucun texte du dépôt n'est modifié par cette PR.

Documents liés : `docs/conception/dir5-libelles-inventaire.md` (inventaire exhaustif ligne à ligne, généré par recherche de motifs, avec le texte actuel de chaque ligne) ; maquette `docs/conception/maquettes/dir5-definitions-tactiles-2026-12-29.html` (Nuit et Jour, 390 et 1 280 px).

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le gérant et le manager, devant un chiffre ou un statut qu'ils doivent comprendre pour décider.
2. **Besoin principal** : lire une phrase ou un libellé sans connaître l'intérieur de NEXUS, sans doute sur ce que le chiffre veut dire, sans lecture fausse (« perte » là où il y a seulement un stock à vérifier).
3. **Trois choses à comprendre en premier** : un libellé dit ce qu'il mesure et par rapport à quoi ; un chiffre s'écrit à la française, toujours ; une définition s'ouvre au doigt, au clavier et au lecteur d'écran, pas seulement à la souris.
4. **Actions** : une seule, déjà connue : ouvrir et refermer une définition (bouton ⓘ).
5. **Canevas, composants, premier écran** : aucun écran nouveau, aucun élément ajouté au premier écran. Seuls des textes changent, et des définitions deviennent accessibles.
6. **Composants réutilisés** : le bouton ⓘ de 44 px de Verify (`.coh-info`, #770), `nexus-definitions.js` (textes validés mot pour mot), `nexus-vocabulaire.js` (lexique), `nexus-moteurs-registre.js` (`nomPublic`).
7. **États** : fermé, ouvert, focus clavier, lecteur d'écran, mouvement réduit (aucun mouvement de toute façon).
8. **Exceptions à la charte** : aucune.
9. **Maquette** : voir ci-dessus.

## 2. Périmètre, gel et ce qui ne change PAS

**Gelées, listées à part dans chaque tableau de l'annexe (« après le gel »), jamais touchées, aucun `?v=` modifié** : `NEXUS-Inventaire-Manager-v1.html`, `NEXUS-Catalogue-Anomalies-v1.html`, `NEXUS-Controle-Catalogue-v1.html`, `NEXUS-Dates-Courtes-v1.html`, `NEXUS-Dates-Courtes-Releve-v1.html`, `nexus-lecture-code.js`. Elles portent des défauts de ce lot (par exemple « vs » et des « (s) » dans l'Inventaire Manager, « Pertes constatées » dans Dates courtes, section 7) : ils sont NOTÉS, pas corrigés.

**Ne change PAS** : aucun calcul, aucun seuil, aucun statut, aucune règle d'un moteur, aucune donnée lue ou écrite, aucune migration. Les textes de `nexus-definitions.js` (validés mot pour mot par le gérant, empreinte contrôlée par une épreuve) ne sont pas réécrits sans une nouvelle validation (Q5). Les noms techniques restent dans le code, les journaux et les identifiants ; seul ce que l'écran affiche change.

## 3. Une règle, un emplacement (proposition)

**Constat** : il n'existe aujourd'hui aucun module commun de formats ni d'accords. Onze fichiers redéfinissent `fmtPct` ; cinq redéfinissent un `pl(n, un, plusieurs)` ; des centaines de chaînes écrivent `${n} jour${n > 1 ? 's' : ''}` à la main ; `nexus-vocabulaire.js` (1 269 lignes, chargé par 14 pages) porte des mots mais appelle lui-même `.toFixed(1)` (`NexusVocab.partCA`, l.104), qui donne « 31.3 » avec un point. `nexus-moteurs-registre.js` pose déjà la bonne règle pour les noms (« aucun nom de moteur métier ne doit être écrit en dur dans Brief, APP ou Rapport », `nomPublic`) mais seul le Brief le charge.

**Proposition**, un emplacement par nature de libellé :
- **Mots et phrases partagés** (comparaisons, états, définitions courtes) : `nexus-vocabulaire.js`, qui existe, avec son principe « ce fichier ne calcule rien ». Textes de définition : `nexus-definitions.js`, qui existe. Noms publics des moteurs : `nexus-moteurs-registre.js`, qui existe. Aucun nouveau lexique.
- **Formes des nombres, des dates et des accords** : UN module nouveau, minuscule et pur (aucun DOM, aucun réseau), `nexus-formats-fr.js`, avec `NexusFormats.pourcent(x, decimales)`, `euros(x)`, `litres(x)`, `dateFr(iso)`, `pluriel(n, un, plusieurs)`. Tout passe par `Intl` en `fr-FR` : virgule décimale, espace insécable avant « % », « € » et « L », séparateur de milliers français. Les helpers locaux (`fmtPct`, `pl`, `fmtEuro`) sont remplacés par des appels, pas dupliqués.
- **Règle d'accord** : le singulier vaut pour 0 et pour tout nombre strictement inférieur à 2 (« 0 jour », « 1 jour », « 1,5 jour »), le pluriel à partir de 2. Le code actuel écrit `n > 1`, ce qui met « 1,5 jours » au pluriel : c'est une erreur de français, relevée ici et corrigée par `pluriel`. Plus aucun « (s) » littéral : une phrase qui ne sait pas compter est réécrite pour que le nombre soit en tête (« Opérations de régularisation : 3 »).

Pourquoi un module et non « une correction page par page » : le même défaut (point au lieu de virgule) est écrit à 47 endroits de 15 fichiers, dont des moteurs partagés par plusieurs pages (`nexus-secteurs-moteur.js`, `nexus-rapport-moteur.js`, `nexus-vocabulaire.js`). Une garde de source qui interdit `.toFixed(` suivi de `%` ou `€` hors du module garde le résultat. Revers : le module doit être chargé AVANT les moteurs sur chaque page qui les charge, ce qui touche des pages ; c'est le point de risque du lot de fondation (section 8). Q1.

## 4. Point 1 : plus de nom de moteur à l'écran

### 4.1 Ce qui s'affiche vraiment (lu dans le code)

| Texte actuel | Où | Proposé |
|---|---|---|
| « confirmée(s) par NexusRisques » | `nexus-secteurs-moteur.js` l.403 et l.440 : texte de cartes secteur lu par App, Brief et Rapport | « confirmée(s) par le contrôle des risques » |
| (rustine) `s.replace(/NexusRisques/g, 'le contrôle des risques')` | `NEXUS-Brief-v1.html` l.1759 : preuve que le défaut est connu ; seul le Brief est protégé, App et Rapport affichent le texte brut | corriger à la source (ligne ci-dessus), puis retirer la rustine : un filtre à l'affichage cache le défaut au lieu de l'ôter |
| « Jeu moteur » | `NEXUS-FDJ-Analyse-v1.html` l.730 et l.1723 ; `nexus-rapport-moteur.js` l.188 (« Jeu moteur : X ») ; `nexus-secteurs-moteur.js` l.537 (texte voisin) | « Jeu en tête des ventes » (le libellé désigne le jeu qui a le plus rapporté, `topJeux[0]`) |
| « Stock Engine NEXUS » (pastille), « Stock Engine non chargé » | `nexus-cockpit-stock-v3.js` l.60, 88, 125, 126 (chargé par `nexus-auth.js` l.91 sur Cockpit v2) | « Stock NEXUS » ; erreur : « Le stock n'a pas pu être lu : réessayez » |
| « Stock Engine » (pastille) | `nexus-scanner-stock-v3.js` l.37, l.42 (Scanner, `nexus-auth.js` l.92) | « Stock NEXUS » |
| « Stock Engine connecté · données distinguées réel / théorique », « Le Stock Engine est maintenant connecté au Radar » | `nexus-radar-stock-v3.js` l.45, l.84 (Radar Manager, `nexus-auth.js` l.93) | « Stock lu en direct : réel et théorique distingués » ; la phrase de la l.84 se réécrit sans « maintenant connecté » (un état de chantier, pas une information de décision) |
| « Détecté par le moteur {nom} à partir de … » | `NEXUS-Brief-v1.html` l.1160 : le nom vient bien de `nomPublic` | « Détecté par {nom} à partir de … » (le mot « moteur » n'apporte rien) |
| « (le moteur lit le grattage) » | `NEXUS-Brief-v1.html` l.2071 | « (NEXUS lit le grattage) » |
| « délai par défaut du moteur » | `NEXUS-Achats-v1.html` l.1254 et l.1255 | « délai par défaut de NEXUS » |
| « somme du moteur carburant » | `nexus-rapport-direction-pdf.js` l.319 | « somme des litrages captés à la clôture de caisse » (déjà dit dans la même cellule) |
| « moteur de calcul dédié » ; « moteur de rapprochement » | `NEXUS-Parametres-Inventaire-v1.html` l.2344 ; `NEXUS-Parametres-Comptes-Clients-v1.html` l.352 | « calcul dédié » ; « rapprochement automatique » |
| « moteur OCR de l'iMac », « moteur documentaire » | `NEXUS-Boite-Reception-v1.html` l.436, 586, 611, 676 ; `NEXUS-Documentation-v1.html` l.502 | « lecture automatique des documents (iMac) » : à arbitrer, c'est du vocabulaire d'infrastructure destiné au gérant technique (Q4) |
| « Moteur de clairvoyance manager » (pied de page) | `NEXUS-FDJ-Analyse-v1.html` l.210 | à arbitrer : signature de produit, pas un nom de moteur de calcul (Q4) |
| « NEXUS RECONCILE » | `NEXUS-Comptes-Clients-v1.html` l.821 ; `NEXUS-Parametres-Comptes-Clients-v1.html` l.352 | nom d'un module futur annoncé à l'utilisateur : conservé, à confirmer (Q4) |
| « retenue par le moteur » | `nexus-definitions.js` l.82 et l.89 | NON touché : texte validé mot pour mot (Q5) |

L'annexe donne toutes les lignes (52 sur les pages et fichiers concernés, aucune gelée) : une grande partie sont des commentaires de code qui ne s'affichent pas, ou des pages publiques de présentation (`NEXUS-API-v1.html`, `NEXUS-CGU-v1.html`, `NEXUS-FAQ-v1.html`) dont le « moteur décisionnel » est un argument commercial et non un identifiant technique : à ne pas retoucher sans le gérant (Q4).

### 4.2 Règle

Aucun identifiant de code ne s'affiche : ni `Nexus` suivi d'un nom collé (`NexusRisques`, `NexusStock`), ni « Engine », ni « jeu moteur », ni un nom de fichier. Un nom de moteur affiché vient de `NexusMoteursRegistre.nomPublic(id)`, jamais d'une chaîne écrite dans un moteur de texte. Les messages d'erreur destinés au développeur restent dans `console.*` (hors périmètre).

## 5. Point 2 : accords singulier et pluriel

**Constat** : 132 lignes de 53 fichiers (hors pages de débogage et pages gelées) écrivent un « (s) » littéral ; 131 lignes de 53 fichiers écrivent un nombre suivi d'un pluriel écrit en dur (exemples : « ${n} produits », « ${n} jours »), dont une partie est juste parce que le nombre est toujours supérieur à un, ce que seule la lecture du code distingue (l'annexe les liste toutes ; la classification se fait au lot de code, page par page). Exemples relus : « ${n} opération(s) de régularisation rattachée(s) » (`NEXUS-Analyse-Ecarts-v1.html` l.1019), « ${n} jour(s) sans contrôle » (`NEXUS-Centre-Intelligence-v1.html` l.827), « ${n} compartiment(s) non réceptionné(s) » (`NEXUS-Carburants-Pilotage-v1.html` l.4286 et l.4464, aussi dans le PDF), « ${n} service(s) n'ont pas pu être refermés » (`NEXUS-Cockpit-v2.html` l.2637, avec un verbe déjà au pluriel).

**Règle** : `NexusFormats.pluriel(n, un, plusieurs)` pour tout mot qui suit un nombre ; l'accord du participe et du verbe suit le même appel (« 1 service n'a pas pu être refermé », « 2 services n'ont pas pu être refermés »). Zéro est au singulier (« 0 jour »). Le texte partagé d'un état au pluriel indéterminé (« écart(s) actif(s) ») se réécrit avec le nombre en tête.

**Remarque sur les fichiers de moteur** : une partie de ces lignes est dans des moteurs (`nexus-secteurs-moteur.js` écrit déjà `pl(n)` localement) : ils changent seulement leur aide locale pour l'appel commun, sans toucher à ce qu'ils calculent.

## 6. Point 3 : « vs » devient « par rapport à »

39 lignes de 16 fichiers (2 lignes gelées dans l'Inventaire Manager). Règle : le mot « vs » n'apparaît plus à l'écran ; on écrit « par rapport à » suivi de la base, et la base est NOMMÉE : « par rapport aux 7 jours précédents », « par rapport au mois précédent », « par rapport à la moyenne des 4 dernières semaines ». Le nombre de jours vient de la même constante que le calcul (aujourd'hui `nexus-secteurs-moteur.js` l.537 écrit « sur 7 jours » à la main alors que l.750 lit `fenetrePointageJours()`) : un libellé dont la base ne vient pas du calcul est un risque de mensonge, il est relevé ici.

| Texte actuel (extrait) | Fichier, ligne | Proposé |
|---|---|---|
| « (+x,x % vs 7 jours précédents) » | `nexus-secteurs-moteur.js` l.537 (aussi l.331 « vs période précédente comparable ») | « (+x,x % par rapport aux 7 jours précédents) » ; l.331 : « par rapport à la période précédente comparable » |
| « sens vs taux sur les N jours précédents » | `nexus-secteurs-moteur.js` l.750 | « sens par rapport à taux sur les N jours précédents », N lu de `fenetrePointageJours()` |
| « vs ${labelComp} », « Tickets vs … », « vs moyenne glissante 4 semaines », « vs même jour de semaine », « vs moyenne antérieure » | `NEXUS-FDJ-Analyse-v1.html` l.599, 800 à 803, 930, 931, 1331, 1897 | « par rapport à ${labelComp} », « Tickets par rapport à … », « par rapport à la moyenne glissante de 4 semaines », « par rapport au même jour de la semaine », « par rapport à la moyenne antérieure » ; l.968 « Matin (quart 1) vs soir (quart 2) » : « Matin (quart 1) comparé au soir (quart 2) » |
| « Évolution vs mois précédent », « vs moyenne récente », « vs même mois N-1 » | `NEXUS-Rapport-v1.html` l.655 à 657 | « Évolution par rapport au mois précédent », « … à la moyenne récente », « … au même mois de l'an dernier » |
| « vs ${labelComp} » | `nexus-fdj-moteur.js` l.377 ; `nexus-coach-fdj-moteur.js` l.606 | « par rapport à ${labelComp} » |
| « pt vs ${…} » | `nexus-rapport-moteur.js` l.81, l.89 | « pt par rapport à ${…} » |
| « Caisse piste (vs pupitre) », « Caisse boutique (vs Decenium) » | `NEXUS-Verify-v1.html` l.3663, 3673, 3771, 3772 | « Caisse piste, comparée au pupitre » ; « Caisse boutique, comparée à Decenium » |
| « vs votre dernier service comparable » | `NEXUS-Missions-v1.html` l.701 | « par rapport à votre dernier service comparable » |
| « Marge vs habituel » | `nexus-vocabulaire.js` l.575 | « Marge par rapport à l'habituel » |
| « vs historique » ; « Écart pluie vs sec » ; « N vs M jours » | `NEXUS-Tempo-v1.html` l.523, 865, 1055 ; `nexus-tempo.js` l.1064, 1173 | « par rapport à l'historique » ; « Écart entre pluie et sec » ; « N jours de pluie, M jours secs » |
| « Réalité vs instinct » ; « vs. » (définition d'un objet d'API) | `NEXUS-Rayon-v1.html` l.613 ; `NEXUS-API-v1.html` l.381 | « Réalité et instinct » ; « théorique et réellement comptée » |
| « compartiments vs BL » (commentaire) | `NEXUS-Carburant-Reception-v1.html` l.354 | commentaire, non affiché : hors lot |
| « constaté vs vendu », « Démarque potentielle (vs Decenium) » | `NEXUS-Inventaire-Manager-v1.html` l.1719, 2108 | GELÉ : noté, après le gel |

## 7. Point 4 : le stock à vérifier n'est jamais une perte constatée

**Constat** : la recherche des mots « perte », « perdu », « démarque », « manque », « disparu », « vol » dans les textes affichés (137 lignes) donne surtout « vente à perte » (un prix de vente sous le coût : légitime, c'est une constatation de prix, pas de stock). Aucune de ces lignes ne présente un stock à vérifier comme une perte constatée (voir le résultat plus bas) :

| Texte actuel | Où | Lecture | Proposé |
|---|---|---|---|
| « B · Pertes constatées », « Aucune perte constatée » | `NEXUS-Dates-Courtes-v1.html` l.345, 357 | GELÉ : noté, après le gel ; texte sur des dates courtes (produits périmés, valeur mesurée), pas sur un écart de stock : à confirmer par l'auteur du gel | non touché |
| « Manque à vérifier » / « Manque non expliqué » | `nexus-ecarts-moteur.js` l.105 | écart de caisse (argent), pas de stock ; le vocabulaire « manque » est juste pour une caisse, mais « non expliqué » côté stock ne doit pas être repris | non touché ici ; règle ci-dessous |
| « Manquant constaté », « Manquant de caisse » | `nexus-fdj-moteur.js` l.2147 à 2149 | caisse FDJ : constaté par un contrôle manager, juste | non touché |
| « Démarque potentielle (vs Decenium) » | `NEXUS-Inventaire-Manager-v1.html` l.2108 | « potentielle » est juste ; « vs » : point 3 | GELÉ |
| « 📦 À VÉRIFIER » (état de stock) | `nexus-etats-conseiller.js` l.26 | juste : ne dit pas « perte » | non touché |
| « pas une démarque confirmée » | `nexus-conseiller.js` l.1046 | déjà la bonne formule | modèle |
| « jamais une perte constatée, seulement l'effet du coût » | `nexus-carburant-moteur.js` l.1398 | déjà la bonne formule | modèle |
| « peut masquer une perte réelle » | `NEXUS-FDJ-v1.html` l.1321 ; `NEXUS-Inventaire-v1.html` l.2279 | avertissement avant comptage, pas un constat | non touché |
| « Solde négatif après compensation », « Perte de marge estimée », « Manques cumulés » | `NEXUS-Cockpit-v2.html` l.1577 | montants de caisse, de FDJ et de marge, pas de stock ; « estimée » est présent | non touché |

**Résultat, tranché** : sur les pages non gelées je ne trouve aucune ligne qui écrive « perte constatée » pour un stock à vérifier, et le gérant confirme (Guardian 8192208335) : il n'a vu aucun texte qui présente un montant de stock à vérifier comme une perte constatée ; le libellé relevé parle bien de « risque stock estimé », et la phrase de son audit était une précaution, pas un défaut. **Le point 4 ne contient donc AUCUNE correction de texte.** Il ne reste que la règle et sa garde de source G4 : un écart de stock non expliqué se dit « écart à vérifier » ou « stock à vérifier » ; « perte », « démarque » et « manque » ne s'y rattachent qu'avec « potentiel », « estimé » ou « à vérifier », jamais avec « constaté », « avéré », « confirmé » ni « réel » (sauf pour un contrôle de caisse signé par un manager). Le tableau ci-dessus est conservé comme preuve de ce qui a été lu.

## 8. Point 5 : formats français partout

**Constat** : 100 lignes de 30 fichiers relèvent d'un format non français ou non contrôlé : `toFixed` sans conversion de la virgule, `toLocaleString()` sans langue, `en-US` ou `en-GB`. Le défaut visible est le point décimal : « 31.3 % » au lieu de « 31,3 % », « 27.93 € » au lieu de « 27,93 € ».
- **Pourcentages** (47 lignes, 15 fichiers) : `NEXUS-Carburants-Pilotage-v1.html` (l.1338, 2293, 4537, 4554, 4581, 4790, 5248, 5249), `NEXUS-Carburants-v1.html` l.474, `NEXUS-Centre-Intelligence-v1.html` l.267 et 292, `NEXUS-Rapport-v1.html` (l.478, 527, 615, 633, 643, 644, 675, 676, 686, 690, 700, 753, 772, 774), `NEXUS-Rayon-v1.html` l.256 et 567 (sans espace avant « % »), et les moteurs `nexus-app-donnees.js`, `nexus-brief-donnees.js`, `nexus-carburant-moteur.js`, `nexus-conseiller.js`, `nexus-politique-tarifaire-ecran.js`, `nexus-rapport-direction-moteur.js`, `nexus-rapport-moteur.js`, `nexus-reception-moteur.js`, `nexus-secteurs-moteur.js`, `nexus-vocabulaire.js`.
- **Euros** (37 lignes, 10 fichiers) : `.toFixed(2)` suivi de « € » dans Verify, Progression, Mon-Évolution, Paye, Campagne v1, `nexus-progression.js`, `nexus-paye-moteur.js` ; prix au litre à trois décimales dans Carburants Pilotage.
- **Langue des formateurs de date** : six `Intl.DateTimeFormat('en-GB' | 'en-US', …)` (`NEXUS-App-v1.html` l.3351, `nexus-carburant-moteur.js` l.782, `nexus-journal-jour.js` l.86, `nexus-station.js` l.160 et 338, `nexus-theme.js` l.97). Ils servent à extraire heure ou jour dans un fuseau, pas à afficher : ils ne sont pas un défaut d'écran. Je les liste pour que le lot de code ne les « corrige » pas par erreur.

**Règle** : tout nombre affiché passe par `NexusFormats` (section 3). Un pourcentage s'écrit « 31,3 % » (une décimale par défaut, espace insécable avant le signe), un montant « 27,93 € », un volume « 12 400 L », une date « 28/12/2026 », une heure « 14:05 ». Garde de source : `.toFixed(` suivi d'un `%` ou d'un `€` est interdit hors du module.

**Date au format américain dans l'inventaire : NOTÉE, rien touché.** Je n'ai pas réussi à la retrouver dans le code. Recherche faite dans toutes les pages et scripts d'inventaire (gelés compris) : aucun `en-US`, aucun `toLocaleDateString()` sans langue, aucune date écrite « MM/JJ/AAAA ». Trois pistes à confirmer avec une capture du gérant : (a) les champs `<input type="date">` de `NEXUS-Inventaire-Manager-v1.html` (l.504, 2506, 2527, 2740, 2742) et de `NEXUS-Parametres-Inventaire-v1.html` (l.2144, 2181, 2556) affichent la date selon la langue du NAVIGATEUR : sur un navigateur réglé en anglais américain, « 12/28/2026 » apparaît sans qu'aucun texte de NEXUS ne l'écrive ; (b) `NEXUS-Inventaire-Manager-v1.html` l.1680 affiche `${quartRow.date}` brut (« 2026-12-28 », forme ISO, pas américaine mais pas française non plus) ; (c) `Intl.DateTimeFormat('en-CA')` à l.790, qui sert à obtenir la date au format ISO pour un calcul interne, pas pour l'affichage. Page gelée : à traiter après le gel (Q3).

## 9. Point 6 : définitions accessibles au toucher et au clavier

### 9.1 État relu

Déjà conformes (un bouton, `aria-expanded`, `aria-controls`, cible de 44 px) : `NEXUS-Verify-v1.html` (`.coh-info`, #770, avec focus visible et `aria-expanded="true"` en ambre), `NEXUS-Cockpit-v2.html` (`.aide-decl`, `aria-label="Définition : …"`, `aria-controls="aidePop"`), `NEXUS-Achats-v1.html` (`.ach-delai-info`), `nexus-regularisation-saisie.js` l.281 (`aide-info`), `NEXUS-Carburants-Pilotage-v1.html` (`.carb-info-btn`, `min-height:44px`).

Au survol seulement (attribut `title` sur un élément qui n'est ni un bouton ni un lien, donc invisible au toucher et muet au clavier) : `NEXUS-Progression-v1.html` l.892 (« ⓘ en savoir plus » : un `span` avec `title`) et l.872 ; `NEXUS-Carburants-Pilotage-v1.html` l.2008 (détail des cuves et capacité), l.2009 (référence physique), l.2015 (phrase de l'écart estimé), l.5084 ; `NEXUS-FDJ-Analyse-v1.html` l.556 ; `NEXUS-FDJ-v1.html` l.2107 ; `nexus-politique-tarifaire-ecran.js` l.1102. Relevé sur une seule ligne : les `title` écrits sur plusieurs lignes ou posés par script ne sont pas comptés (limite, section 13). `NEXUS-Home-Concept-v1.html` l.234 est une page de concept, hors lot.

### 9.2 Règle et geste (maquette)

Une définition n'est jamais portée par un attribut `title` seul. Elle s'ouvre par un bouton ⓘ :
- un vrai `<button type="button">` de 44 px par 44 px, avec `aria-expanded="false"` puis `"true"`, `aria-controls` vers l'identifiant du texte, et `aria-label="Définition : {terme}"` ;
- la définition est du TEXTE de la page (un bloc relié par `aria-controls`), pas une bulle au survol ni un attribut ;
- Entrée ou Espace ouvre et referme ; Échap referme et rend le focus au bouton ; un seul ⓘ ouvert à la fois dans une même zone ;
- le texte vient de `nexus-definitions.js` quand une entrée validée existe ; sinon, aucun ⓘ n'est posé (la règle du module : « un identifiant inconnu rend null, jamais un texte de repli ») : les `title` listés ci-dessus qui n'ont pas d'entrée validée restent à valider par le gérant avant d'être transformés (Q5) ;
- le focus visible est un contour de 2 px (déjà dans Verify).

Mesure du contour de focus (Chromium, rectangle du contour contre rectangle du texte du libellé, focus posé sur les quatre cadres, Nuit et Jour, 390 et 1 280 px) : 8 px entre le libellé et le bouton, soit 4 px de dégagement entre la fin du texte et le contour (2 px de trait plus 2 px de décalage), aucun recouvrement dans les huit cas. Une première version de la maquette, sans cette marge, laissait le contour recouvrir la fin du libellé (relevé par Guardian à 1 280 px en Jour) ; la règle `margin-left:8px` du bouton ⓘ fait désormais partie de la règle de la section 9.2.

La maquette montre les quatre états (Nuit 390 px fermé et ouvert, Jour 1 280 px fermé avec focus et ouvert) sur un exemple fictif qui porte aussi les libellés des points 3, 4 et 5. Un composant partagé unique est à écrire dans `nexus-composants-pilotage.js` ou dans un petit fichier voisin pour ne pas copier `.coh-info` trois fois : décision au lot de code (Q6).

## 10. Découpage en lots de code proposé

| Lot | Contenu | Pages et fichiers | Risque | Ordre |
|---|---|---|---|---|
| DIR-5a | Fondation : `nexus-formats-fr.js` (`pourcent`, `euros`, `litres`, `dateFr`, `pluriel`) et ses épreuves ; aucune page ne change encore ses textes | 1 fichier nouveau, 1 fichier de test | faible | 1 |
| DIR-5b | Noms de moteur (point 1) : sources de texte uniquement (`nexus-secteurs-moteur.js`, `nexus-rapport-moteur.js`, `nexus-*-stock-v3.js`, FDJ-Analyse, Brief, Achats) ; retrait de la rustine du Brief ; garde de source | 9 fichiers environ ; `?v=` : ceux des scripts modifiés et des pages qui les chargent (jamais une page gelée) | moyen : `nexus-secteurs-moteur.js` est lu par App, Brief et Rapport ; des épreuves comparent peut-être le texte | 2 |
| DIR-5c | Comparaisons (point 3) : « vs » vers « par rapport à » dans les moteurs et pages non gelées | environ 14 fichiers | moyen : textes de moteur testés par des épreuves existantes (à mettre à jour) | 3 |
| DIR-5d | Formats français (point 5) : appel du module pour les pourcentages, euros, litres, dates | 15 fichiers pour les pourcentages, 10 pour les euros ; moteurs partagés en tête | élevé : volume, et chargement du module avant les moteurs sur chaque page | 4, après 5a |
| DIR-5e | Accords (point 2) : `pluriel` à la place des « (s) » et des pluriels écrits | environ 53 fichiers, 132 lignes de « (s) » ; à traiter par groupes de pages (carburants, caisse et FDJ, produits, divers) pour des revues lisibles | moyen par groupe | 5, groupes séparés |
| DIR-5f | Définitions tactiles (point 6) : composant ⓘ commun et remplacement des `title` pour lesquels une définition validée existe | Progression, Carburants Pilotage, FDJ, politique tarifaire ; `nexus-definitions.js` si de nouvelles entrées sont validées | moyen : définitions à valider d'abord (Q5) | 6, après validation |
| DIR-5g | Règle sur le stock (point 4) : GARDE SEULEMENT (G4), aucun texte corrigé (Q2 tranchée par le gérant) | un fichier de test | faible | avec 5b |

Chaque lot ne touche aucune page gelée ; le test de versions (`test_versions_scripts_20261121.js`) doit rester vert, et la liste des gelées de ce test est reprise telle quelle.

## 11. Tests prévus (listés, non écrits), un mutant chacun

- **G1, garde de source des noms de moteur** : aucune chaîne affichable des fichiers non gelés ne contient `NexusRisques`, `Nexus` collé à un nom de moteur, `Stock Engine`, `Engine`, `Jeu moteur`. *Mutant* : « confirmée par NexusRisques » réintroduit dans `nexus-secteurs-moteur.js` ; autre mutant : « Jeu moteur » remis dans FDJ-Analyse.
- **G1b** : le Brief n'a plus de rustine `replace(/NexusRisques/…)`. *Mutant* : rustine remise.
- **G2, pluriel** : `pluriel(0)` et `pluriel(1)` et `pluriel(1,5)` rendent le singulier, `pluriel(2)` le pluriel. *Mutants* : `n > 1` au lieu de `n >= 2` ; zéro au pluriel.
- **G2b, garde de source** : aucun « (s) » littéral dans un texte affichable non gelé. *Mutant* : « (s) » réintroduit.
- **G2c, accord complet** : une phrase de service refermé au singulier et au pluriel, participe et verbe compris. *Mutant* : verbe resté au pluriel.
- **G3, comparaisons** : aucun « vs » dans une chaîne affichable non gelée ; le texte de `nexus-secteurs-moteur.js` l.537 contient « par rapport aux 7 jours précédents », avec 7 lu de la fenêtre du calcul. *Mutants* : « vs » remis ; nombre de jours écrit en dur différent de la fenêtre.
- **G4, stock** : aucune chaîne affichable non gelée ne combine « perte », « démarque » ou « manque » avec « constaté », « avéré » ou « confirmé » dans un contexte de stock, sauf liste d'exceptions signée (contrôle de caisse). *Mutant* : « Perte constatée » sur un écart de stock.
- **G5, formats** : `pourcent(0.313)` rend « 31,3 % » avec espace insécable ; `euros(27.93)` « 27,93 € » ; `dateFr('2026-12-28')` « 28/12/2026 ». *Mutants* : point décimal ; espace simple ; format JJ/MM inversé.
- **G5b, garde de source** : aucun `.toFixed(` suivi de `%` ou `€` hors du module. *Mutant* : un `.toFixed(1) + ' %'` ajouté.
- **G6, définitions** : un ⓘ est un `<button>` de 44 px minimum, avec `aria-expanded`, `aria-controls` valide et `aria-label` ; Entrée et Espace l'ouvrent ; Échap referme et rend le focus ; le texte est dans le DOM (pas un `title`). *Mutants* : `span` à la place du bouton ; `aria-expanded` figé à « false » ; Échap sans retour du focus ; définition posée seulement dans `title`.
- **G6b, garde de source** : aucun `title` de plus de 30 caractères sur un élément non interactif dans les pages non gelées. *Mutant* : un `title` long ajouté sur un `span`.
- **G7, gel** : `git diff --name-only` de chaque lot ne contient aucune page gelée ni `nexus-lecture-code.js` (lu hors test : un test ne lit pas les refs git) ; le test de versions reste vert. *Mutant* : une page gelée touchée.
- **G8, calculs inchangés** : les épreuves de moteur existantes (secteurs, rapport, FDJ, carburant) restent vertes SANS changement d'attendu numérique ; seules des attentes de texte changent. *Mutant* : une valeur numérique changée dans un moteur.
- **G9, navigateur** : les définitions tactiles se lisent en 390 et 1 280 px, Nuit et Jour, avec la police CALCULÉE et la vraie page (leçon du correctif de recette REV-B : on lit la valeur calculée, pas la règle déclarée).

## 12. Questions ouvertes (avec recommandation)

**Décisions de Guardian déjà prises** : Q1 module `nexus-formats-fr.js` ; Q4 corriger les messages des écrans de travail, pas les pages publiques ni les noms de produit ; Q5 textes existants de `nexus-definitions.js` inchangés, au plus 5 nouvelles définitions proposées mot pour mot avant 5f ; Q6 composant ⓘ partagé ; Q7 ordre 5a, puis 5b et 5g, puis 5c, 5d, 5e, 5f ; Q2 tranchée par le gérant (ci-dessous) ; Q3 en attente chez le gérant (capture de la date). Pas de code avant son « go code », lot par lot, en commençant par 5a.

- **Q1** : module `nexus-formats-fr.js` nouveau (recommandé), ou fonctions ajoutées à `nexus-vocabulaire.js` ? Le second évite un nouveau fichier mais n'est chargé que par 14 pages et mélange mots et formats ; les moteurs ne peuvent pas en dépendre. Recommandation : module nouveau, chargé avant les moteurs, et le lot DIR-5a le livre seul.
- **Q2 (tranchée)** : le gérant n'a vu aucun texte qui présente un stock à vérifier comme une perte constatée ; le libellé relevé parle de « risque stock estimé », sa phrase d'audit était une précaution (Guardian 8192208335). Le point 4 sort de la liste des corrections ; le lot 5g ne garde que la garde de source G4.
- **Q3 (tranchée par la capture du gérant)** : le sélecteur de date de Contrôle inventaire affiche `MM/JJ/AAAA` parce que le champ `type="date"` natif suit la langue du navigateur, pas le code. Voir la section 13 pour les solutions et la liste des pages concernées.
- **Q4** : les mots « moteur » qui désignent une infrastructure (OCR, iMac, « moteur décisionnel » des pages publiques, « Moteur de clairvoyance manager », « NEXUS RECONCILE ») : à corriger ou à garder ? Recommandation : corriger les messages d'écran de travail (Achats, Paramètres, Boîte de réception, rapport PDF), garder les pages publiques et les noms de produit.
- **Q5** : les textes de `nexus-definitions.js` (« retenue par le moteur ») et les définitions à écrire pour les `title` de la section 9 : leur nouvelle rédaction exige la validation écrite du gérant, mot pour mot, selon la règle du module. Recommandation : ne pas toucher aux textes existants dans DIR-5 ; proposer à Guardian une liste courte de nouvelles définitions (pas plus de 5) pour validation avant DIR-5f.
- **Q6** : un composant ⓘ partagé (une seule implémentation dans `nexus-composants-pilotage.js`) ou la copie de `.coh-info` par page ? Recommandation : composant partagé, avec son `?v=`, pour que la règle clavier et toucher n'existe qu'à un endroit.
- **Q7** : ordre de livraison. Recommandation : 5a, puis 5b et 5g, puis 5c, puis 5d par groupes de fichiers, puis 5e par groupes de pages, puis 5f après validation des textes.

## 13. VÉRIFIÉ, DÉCLARÉ

**Vérifié (lecture du code et recherches sur `origin/production` au `a329d0bf`)** : le commentaire 8169622738 (section DIR-5, six points) ; la présence et le contenu de `nexus-vocabulaire.js`, `nexus-definitions.js`, `nexus-moteurs-registre.js` ; le chargement de `nexus-vocabulaire.js` par 14 pages ; le texte « NexusRisques » produit par `nexus-secteurs-moteur.js` l.403 et l.440 et la rustine du Brief l.1759 ; les deux pages qui lisent `nexus-secteurs-moteur.js` en plus du Brief (App et Rapport) ; le chargement des scripts « Stock Engine » par `nexus-auth.js` l.91 à 93 ; le nombre de lignes par motif et par fichier de l'annexe ; l'absence de `en-US` et de `toLocaleDateString()` sans langue dans les fichiers d'inventaire ; les boutons ⓘ conformes cités en 9.1.

**Déclaré, non prouvé** :
- L'inventaire est fait par recherche de motifs : il peut surcompter (motif présent sans affichage) ou sous-compter (texte assemblé en plusieurs morceaux, accord fait par une fonction partagée, `title` posé par script ou écrit sur plusieurs lignes). Les points 1 et 3 ont été relus à la main ; les points 2, 4, 5 et 6 ne l'ont été que pour les exemples cités.
- Les 131 lignes de pluriel écrit en dur ne sont pas classées une à une (juste ou faux) : la classification se fait au lot de code.
- Je n'ai pas retrouvé la date au format américain vue dans l'inventaire (section 8) ; je ne sais pas si elle vient d'un champ de date du navigateur ou d'un autre écran.
- Je n'ai pas ouvert les pages concernées dans un navigateur : aucun libellé n'est vu à l'écran, seulement lu dans le code. Je ne sais pas lesquelles des cartes secteur affichant « NexusRisques » sont visibles aujourd'hui pour un utilisateur (selon les données).
- La maquette est statique, sans script : les gestes (clavier, Échap) sont décrits, pas démontrés.
- Aucune lecture de donnée de production, aucun outil Supabase, aucune migration.


## 13. La date américaine : cause, solutions, pages concernées (réponse à Q3)

**Constat du gérant (Guardian 8192264513, capture de Contrôle inventaire, vue bureau, aucune valeur réelle citée)** : (a) le sélecteur de date affiche `MM/JJ/AAAA` ; (b) pourcentages à point dans « Couverture physique du catalogue » (`x.x%`) et « Cible 1.5 j » sur la carte Réassort cigarettes ; (c) « référence(s) » écrit en dur ; (d) HORS DIR-5 : le bouton flottant « Vue bureau » recouvre la valeur de la ligne « 14 jours » (attendu, la page gelée garde le bouton).

**Cause de (a), établie par lecture et non par essai** : le dépôt compte 5 champs `type="date"` dans `NEXUS-Inventaire-Manager-v1.html` (gelée). Un champ natif affiche la date selon la langue du navigateur de l'appareil (réglée en anglais américain sur cet ordinateur) ; la valeur transmise reste `AAAA-MM-JJ`, donc aucun calcul n'est faux. Je ne peux pas le prouver par une capture ici ; la capture du gérant et le comportement documenté du champ convergent.

**Solutions proposées pour une date qui ne dépend pas de la langue du navigateur** (le gérant choisira au dégel) :
1. **Affichage `JJ/MM/AAAA` à côté du champ** : le champ natif reste, un texte en clair relit la date choisie (`Date retenue : 29/12/2026`) via `NexusFormatsFr.date`. Avantage : petit, sans nouvelle dépendance, accessible, le sélecteur natif tactile reste. Risque : le champ lui-même continue d'afficher `MM/JJ/AAAA`, donc deux écritures à l'écran si on ne masque pas le texte du champ ; à tester sur Safari iPhone.
2. **Sélecteur NEXUS** (champ texte `JJ/MM/AAAA` avec masque, plus calendrier maison) : écriture identique partout, quel que soit le navigateur. Risque : le plus gros (accessibilité du calendrier, clavier, tactile 44 px, validation, autant d'épreuves), un composant de plus à tenir.
3. **Trois sélecteurs jour, mois, année** : très lisible, trivial à rendre accessible ; moins rapide pour une date lointaine.
**Recommandation** : la solution 1 pour toutes les pages, parce qu'elle corrige l'ambiguïté (on lit la date en français) sans composant neuf ; la 2 seulement si le gérant veut aussi masquer la date native.

**Annexe « après le gel » (aucun code maintenant, page gelée)** : Inventaire-Manager : 5 champs de date, pourcentages `x.x%` et « Cible 1.5 j », « référence(s) » en dur, et (d) le bouton « Vue bureau » sur la valeur « 14 jours » (hors DIR-5, attendu).

**Pages NON gelées qui ont un champ `type="date"` visible (fichier, nombre de champs ; rôle à confirmer lors du lot car la carte des droits par page n'est pas dans `nexus-auth.js`)** : elles entrent dans DIR-5d :
- Pilotage et analyse (gérant, directeur, manager) : Carburants-Pilotage 7 (l. 935, 936, 1613, 3489, 3547, 4902, 5405), Analyse-Ecarts 2, Rapport 2, Tempo 2, FDJ-Analyse 3, FDJ-Manager 3, Progression 2, Cockpit-v2 1 champ de date (l. 835, rappel) ;
- Paramétrage (gérant) : Parametres-Inventaire 3, Parametres-Station 4, Parametres-Rappels 1, Planning 2, Import 3, Paye 3 ;
- Campagnes (gérant) : Campagne-v1 2, Campagne-v2 2, v2-Achats 2, v2-Livraison 2, v2-Ventes 1, nexus-objectifs-ecran.js 1 ;
- Saisie (manager et équipe) : Tracabilite 1, Verify 1, nexus-regularisation-saisie.js 1, nexus-regularisation-groupe.js 1 ;
- Outils de débogage (non visibles du gérant en usage normal) : Debug 1, Debug-Createur 1.
Au total 26 fichiers non gelés, 56 champs (57 occurrences, dont une règle de style dans Cockpit-v2). Gelée avec champ de date : Inventaire-Manager (5) et Dates-Courtes-Releve (1).
Les trois `datetime-local` (Assignations, Carburant-Reception ×2) suivent la même règle : même solution, avec l'heure.
