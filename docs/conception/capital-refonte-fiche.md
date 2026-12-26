# Capital NEXUS : fiche de refonte

Statut : fiche de conception, sans code de page, sans migration, rien exécuté contre une base. Demande de Guardian, commentaire 8101171330 sur #409 (lot CAPITAL-REFONTE, demande du gérant du 26/12 à 15 h 16 : « même chose pour Capital NEXUS »). Cette fiche vient avant la maquette (PR séparée) ; le code de la page n'est écrit qu'après la revue de Guardian et l'accord du gérant.

Base de lecture : `origin/production`, tête `0da37bdd` (le Journal refondu, PR 728, y est fusionné). Les numéros de ligne sont ceux de `NEXUS-Capital-v1.html` sur cette tête, sauf mention contraire.

Référentiel : `docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md`, version 1.3 du 15/12/2026, section 7 (fiche de conception) et sections 12.3 (états), 12.4 (un calcul, une voix), 12.6 (en-tête), 12.10 (un mutant par garde). Skills appliqués : `nexus-design-experience` et `ecriture-naturelle`. Constitution : `NEXUS-Constitution-v1.md`, article 5 « La vérité avant la certitude » (l.72 à 81) et article 12 « Le langage NEXUS » (l.144 à 152 : calme, précis, honnête).

## 0. Résultat en dix lignes

1. Sur les sept constats de Guardian, **six sont exacts** et un est **exact avec une correction de ligne** : `capitalTotal` est à la ligne 496, pas 507 (la ligne 507 est le filtre de « ce mois-ci »). Détail au paragraphe 2.
2. Le constat 3 (ce qui compose le Capital) est le plus lourd. Le « Capital » additionne **quatre natures de montant que le dépôt a déjà refusé d'additionner ailleurs** (`nexus-impact-natures.js`, décision R2-b du gérant du 06/12/2026) : un chiffre d'affaires déjà généré (R4), une hausse de CA (R3), une **baisse** de CA (R2, montant positif d'une perte) et une marge hypothétique (R5). Le total ne vaut pas la somme des quatre leviers affichés. **Je ne change aucune règle de calcul** : le paragraphe 4 pose les faits et quatre options, le gérant arbitre.
3. Le découpage par jour et par mois peut se faire **sans extension lourde** : `nexusJourDansFuseau` et `nexusFuseauSite` de `nexus-auth.js` suffisent pour le jour ; le module `nexus-journal-jour.js` fournit déjà `heureStation`, `libelleJour` et `libelleRelatif`. Il manque trois petites fonctions pures de mois (clé du mois, mois précédent, nom du mois) : extension **additive** proposée au paragraphe 5.
4. Constats que Guardian n'avait pas listés et que j'ai trouvés en lisant la page (paragraphe 3) : un panneau « ROI » qui porte en dur le prix d'abonnement d'un seul client (399 € HT par mois, début au 1er juillet 2026), des erreurs de lecture avalées en « aucune décision », une page sans Jour ni Nuit (`nexus-theme.js` n'est pas chargé), et un calcul du mois précédent qui est faux dans tout fuseau en avance sur UTC.
5. La page n'a aucune garde de site (`NexusSiteRequis` n'est pas chargé) : un créateur sans site choisi lirait avec `site = null`.
6. Charte : 8 hexadécimaux en dur hors `:root` (dont le `theme-color`), 14 `rgba()` en dur, 8 pictogrammes (`●`, `☰`, `💎`, `🏆`, `✅`, `🏠`, `▦`, `📅`), l'ancienne icône, une barre d'onglets bas écrite à la main.
7. L'icône v2 `mod-capital` existe (`assets/icones/v2/mod-capital/mod-capital@1x.webp`, `@2x`, `@3x`).
8. Le texte du Conseiller (l.473 à 484) affirme un gain (« Vos gains proviennent principalement… ») alors que la valeur est estimée à la validation : réécriture au paragraphe 7.
9. La maquette suit la structure du Journal validée par le gérant : bandeau, chiffre, leviers en rectangles égaux qui filtrent, courbe, opportunités, registre groupé par jour de station. Elle ne reprend ni le panneau ROI, ni le Top 3, ni l'avis du conseiller, ni le bandeau d'appel au Journal : ce choix est une question au gérant (paragraphe 12).
10. Le bandeau est **fourni** (`assets/capital/capital-banniere-{jour,nuit}-{800,1200,1600}.webp`, branche `claude/asset-bandeau-capital` `2d4d2ae4`, six fichiers seuls), même mécanisme (1600 par thème, repli) et même limite multisite (`siteAvecBanniere` jusqu'au lot E) que le Journal.

## 1. Ce que la page fait aujourd'hui

- Lit toutes les lignes de `journal_decisions` du site (`select candidate_id, rule_id, etat, recommandation, impact_eur, article, categorie, date, heure`, tri par `date` puis `heure`, pagination par blocs de 1000) : `chargerJournalDecisions`, l.325 à 335.
- Calcule : `capitalTotal` (l.496), `calculerLeviers` (l.419 à 427, quatre leviers fixes par `rule_id`), `calculerSparkline` (l.429 à 440, cumul par mois de la colonne `date`), `calculerDelta` (l.457 à 471, mois courant contre mois précédent), le Top 3 (l.499), le registre des dix dernières décisions groupées par `date` (l.501 à 504).
- Lit en plus les opportunités en attente : `chargerOpportunitesNonAppliquees` (l.346 à 393) : `products`, `produits_appel`, `marge_exceptions`, `journal_decisions`, puis `NexusConseiller.calculerCandidatsProduits` (l.370) et `NexusMarge.ecartsMargeDeLaPeriode` (l.376). Ce calcul est **gardé tel quel** (Guardian, et article 11 : le commentaire de la page l.339 à 345 rappelle qu'il a été centralisé le 11/08/2026).
- Affiche : un panneau « Capital NEXUS™ » (l.514 à 527), un panneau ROI (l.257 à 306 et l.529), quatre cartes de leviers (l.531 à 541), un Top 3 (l.543), une courbe et les opportunités (l.558 à 573), un avis du conseiller (l.575 à 582), le registre (l.584 à 600), un bandeau d'appel au Journal (l.602 à 608), l'avertissement (l.494), une barre d'onglets en bas (l.192 à 198).

## 2. Vérification des sept constats de Guardian

### Constat 1 : dates UTC partout. EXACT

- `labelJour` (l.400 à 407) : `new Date().toISOString().slice(0, 10)` pour « aujourd'hui » (l.401) et pour « hier » (l.403). Après 20 h en Martinique, « Aujourd'hui » devient le lendemain UTC.
- `calculerDelta` (l.457 à 471) : mois courant par `maintenant.toISOString().slice(0, 7)` (l.459), mois précédent par `new Date(an, mois - 1, 1).toISOString().slice(0, 7)` (l.460 et 461). **Pire que décrit** : cette seconde ligne construit un minuit **local** puis le lit en UTC. Dans tout fuseau en avance sur UTC (par exemple Paris, UTC+1), le 1er du mois précédent à minuit local est la veille à 23 h UTC, donc le mois d'avant. Le mois précédent affiché est alors **deux mois en arrière**. En Martinique (UTC-4) le minuit local est plus tard que minuit UTC et l'erreur ne se voit pas : elle apparaîtrait chez un site hors Amériques.
- « Ce mois-ci » (l.506 et 507) : même `toISOString().slice(0, 7)`, appliqué à `d.date`.
- `calculerSparkline` (l.429 à 440) : `(d.date || '').slice(0, 7)`, donc le mois de la colonne `date` texte.
- ROI (l.253 à 255) : `(d.date || '') >= '2026-07-01'` et `DEBUT_ABONNEMENT_PRO = new Date(2026, 6, 1)` (l.237) comparé à `new Date()` de l'appareil (l.241).
- La colonne `journal_decisions.date` est un texte écrit en **jour UTC de l'appareil** par sept écrivains (diagnostic JOUR-STATION-ECRIVAINS, PR 729, `docs/conception/jour-station-ecrivains-diagnostic.md`, paragraphes 2.1 et 2.3 ; le diagnostic range `NEXUS-Capital-v1.html:327 à 331` parmi les lecteurs dont l'ordre peut s'inverser autour de la frontière du soir).

**Décision proposée.** Le jour, le mois et les regroupements se calculent sur **`created_at`** (colonne `timestamptz NOT NULL DEFAULT now()`, baseline l.716 à 733, mesurée sur Test par Guardian), **dans le fuseau de la station**, comme le Journal (PR 728). Détail au paragraphe 5. La colonne `date` n'est plus lue pour dater ; l'ordre se fait par `created_at`.

### Constat 2 : créateur refusé. EXACT

`nexusRequireGestion(employee)` sans option (l.612), puis un message mort « Cet écran est réservé aux managers » écrit avec `document.body.innerHTML` (l.613) et des couleurs en dur. `nexusRequireGestion` (`nexus-auth.js:505 à 510`) n'admet le créateur que si l'option `createur` est vraie, et redirige vers `NEXUS-App-v1.html?garde=gestion` sinon : le message de la ligne 613 ne s'affiche jamais.

**Décision proposée.** Même mécanisme que le Journal (PR 728, `NEXUS-Journal-v1.html`, bloc de démarrage) : `nexusRequireGestion(employee, { createur: true })`, suppression du message mort, site lu dans `employee.site_id` (pour le créateur, `nexus-auth.js:122` y a déjà posé le site consulté). Le menu admet déjà le créateur (`nexus-desktop.js:852` ouvre le menu de gestion pour `manager`, `gerant` ou `est_createur`, et `nexus-navigation.js:117` ne filtre que l'accès `gerant`). L'entrée du registre garde `acces:'gestion'` et `forfait:'professional'` (`nexus-navigation.js:26`).

### Constat 3 : ce qui compose le Capital. EXACT, ligne corrigée

`capitalTotal` est à la ligne **496** : `decisions.reduce((s, d) => s + (d.impact_eur || 0), 0)`. La ligne 507 est le filtre `decisionsCeMois`. Aucun filtre sur `etat` ni sur `rule_id`. Le paragraphe 4 est consacré à ce constat.

### Constat 4 : échappement. EXACT, et plus large

Non échappés, insérés dans `innerHTML` :

- `d.article || d.categorie || 'Décision'` (l.548), et `labelRegle(d.rule_id)` (l.549) qui rend le `rule_id` brut s'il est inconnu (l.410) ;
- `(d.recommandation || d.article || 'Décision validée').slice(0, 90)` (l.592) ;
- `opportunites.topCategorie` (l.479 à 482, dans le texte du conseiller, rendu à la ligne 580) : valeur de la colonne `products.categorie` ;
- `l.label` et `opportunites.nb` sont des constantes ou des nombres : sans risque.

**Décision proposée.** Tout champ venu de la base passe par un échappement unique, comme `esc()` du module du Journal (`nexus-journal-jour.js`, fonction `esc`, à réutiliser et non recopier). Épreuve avec mutant champ par champ.

### Constat 5 : charte. EXACT, avec des chiffres

- 27 occurrences d'un hexadécimal dans le fichier, dont **16 dans les jetons de `:root`** (l.21 à 28) et **8 hors `:root`** : `theme-color` (l.15), `#D98A85` (l.115), `#06181C` (l.152), `#242E38` (l.285, rond du ROI), `#34D399` deux fois (l.454, courbe et point), `#8A96A5` et `#0B0F14` (l.613, message mort). Plus **14 `rgba()`** en dur (dorés, bleus de l'ancienne palette).
- `nexus-theme.js` n'est **pas chargé** : la page n'a pas de Jour/Nuit, elle est toujours sombre. Les jetons sont ceux de l'ancienne palette (`--bg #0B0F14`), pas ceux de Tempo.
- Pictogrammes : `●` devant « Capital NEXUS™ » (l.516), `☰ Menu` (l.183), `💎` dans le ROI (l.276) et dans l'onglet (l.196), `🏆` (l.543), `✅` dans chaque ligne du registre (l.590), `🏠`, `✅`, `▦` dans la barre d'onglets (l.193, 194, 197).
- Ancienne icône : la page n'affiche pas d'icône d'en-tête, mais son entrée de registre garde `icon:'assets/icons/icon-capital.png'` à côté de `iconeV2:true` (`nexus-navigation.js:26`).
- Marque « ™ » : « Capital NEXUS™ » (l.182, 516) et « Registre de la Valeur™ » (l.585).
- Barre d'onglets du bas écrite à la main (l.192 à 198) : « Cockpit, Actions, Produits, Capital, Plus ». Elle double la barre de Pulse que `nexus-desktop.js` pose pour la gestion et pointe « Cockpit » vers l'Accueil (`NEXUS-App-v1.html`).

**Décision proposée.** Jetons `--t-*` de Tempo (mêmes valeurs que la page Tempo V2 et que le Journal), `nexus-theme.js` chargé (Jour et Nuit), Plex Sans et Mono, aucun emoji, aucune marque « ™ », icône v2 `mod-capital` (déjà branchée par `iconeV2:true`), barre d'onglets du bas retirée (la navigation passe par le menu et la barre de Pulse, comme le Journal). Le registre des modules garde son entrée ; seule sa description change si le gérant l'arbitre (paragraphe 12, question 7).

### Constat 6 : texte du Conseiller. EXACT

`texteConseillerCapital` (l.473 à 484) : « Vos gains proviennent principalement de vos décisions "…" (… €). Le levier avec le plus de potentiel non exploité concerne actuellement … ». Le premier verbe affirme une cause et un gain constaté. Le commentaire de la page elle-même dit le contraire (l.213 à 217 : « Le vocabulaire de cette page doit donc toujours parler de "valeur identifiée" ou "estimée", jamais "d'argent gagné" »), et le bandeau de la ligne 494 aussi. Autres libellés du même défaut : « Valeur créée » (l.560, « Évolution de la valeur créée »), « Impact économique estimé (IEE) » mais « Pour chaque euro investi… votre commerce a identifié … € de valeur potentielle » (l.299 à 301, qui reste prudent), « NEXUS coûte moins qu'une seule mauvaise décision » (l.304, promesse), « NEXUS estime avoir identifié … de valeur supplémentaire grâce à » (l.597, causalité), et la description du registre de modules « Valeur économique générée ou sécurisée par vos décisions » (`nexus-navigation.js:26`, « générée »). Tableau de réécriture au paragraphe 7.

La tendance « ↑ +x % vs mois précédent » (l.466) compare deux sommes de valeurs estimées ; elle n'est juste que si les deux mois sont des mois de station (constat 1) et si les natures sont comparables (constat 3). Proposition : la garder, avec le libellé « Valeur estimée du mois, par rapport au mois précédent », seulement quand le mois précédent est un mois complet de données ; sinon, rien.

### Constat 7 : multisite. EXACT, avec trois précisions

- Site = `employee.site_id` (l.616), forfait `professional` contrôlé (l.617) : conforme.
- `nexusFuseauSite` n'est utilisé qu'**une fois** (l.368, gardé par `typeof`), pour le calcul des candidats de produits. Aucun autre calcul de jour ni de mois ne l'utilise.
- Aucune valeur propre à un site n'est écrite en dur pour le fuseau : pas de `-4 h`, pas de `Martinique` (recherche faite sur le fichier). **Mais une valeur propre à un client subsiste** : le prix d'abonnement 399 € HT par mois et la date de début 1er juillet 2026 (l.237 et 238), commentés « pour Vito Sainte-Marie Usine » (l.220 et 233), affichés à **tous** les sites. C'est le constat 8 ci-dessous.
- `NexusSiteRequis` n'est pas chargé : aucune garde « site obligatoire » (article 11 de l'audit #393) sur les trois lectures de `journal_decisions`, `products`, `produits_appel`, `marge_exceptions`. Un créateur sans site consulté lirait avec `site = null`.

## 3. Constats que je n'avais pas dans la liste de Guardian

8. **Le panneau ROI est écrit pour un seul client.** `COUT_MENSUEL_PRO = 399` et `DEBUT_ABONNEMENT_PRO = new Date(2026, 6, 1)` (l.237 et 238) sont les données d'un contrat précis (commentaire l.218 à 223). Tout autre site avec le forfait Professional verrait « Investissement 399 €/mois, N mois depuis le 1er juillet » et un ROI en pourcentage calculé contre un prix qui n'est pas le sien. Le calcul compte les mois avec l'horloge de l'appareil (l.241 à 245). Le texte de la l.299 (« votre commerce a identifié … € de valeur potentielle ») compare une valeur estimée à un coût réel. **À arbitrer par le gérant** : retirer, rendre propre à chaque site (donnée par site, écran de réglage, migration : hors de ce lot), ou réserver au site concerné. La maquette ne le montre pas (question 3).
9. **Une erreur de lecture est affichée comme « aucune décision ».** `chargerJournalDecisions` renvoie `[]` sur erreur (l.331), `chargerOpportunitesNonAppliquees` renvoie `{ nb: 0, potentiel: 0 }` sur erreur ou sur absence de données (l.360 et suivantes). La page affiche alors « Aucune décision validée pour l'instant » (l.598 à 600) et « 0 recommandation en attente » : le contraire de l'article 5. À corriger comme dans le Journal : chaque lecture rend `{ ok, rows }`, « Source indisponible » jamais « aucune ».
10. **Le total n'est pas la somme des leviers.** Les quatre leviers sont les seuls `rule_id` R4, R3, R2, R5 (`DEF_LEVIERS`, l.411 à 416). Le total additionne toutes les lignes, donc aussi les lignes d'autres règles. Aujourd'hui les autres règles écrites par le dépôt (exclusion manuelle, rythme Tempo) portent `impact_eur: 0`, donc la différence est nulle, mais rien ne l'impose (paragraphe 4).
11. **Le registre ne montre que dix lignes** (`slice(0, 10)`, l.501), triées par `date` + `heure` en texte, et la phrase « Ce mois-ci… » (l.597) porte sur toutes les décisions du mois, pas sur les dix. Aucune indication ne dit au lecteur que le registre est tronqué.
12. **« i » d'information** : une pastille dont le seul contenu est un `title` (l.517) : invisible au tactile.

## 4. Constat 3 en détail : ce qui compose le Capital

### 4.1 Ce qui entre dans la somme aujourd'hui

`capitalTotal` = somme de `impact_eur` de **chaque ligne** de `journal_decisions` du site, sans autre condition. Les écrivains de la table dans le dépôt (lecture de chacun, ligne et valeur) :

| Écrivain | `rule_id` | `etat` | `impact_eur` écrit | Nature (selon `nexus-impact-natures.js`) |
|---|---|---|---|---|
| Cockpit `NEXUS-Cockpit-v2.html:1182`, Brief `:2368`, Centre d'intelligence `:329`, Missions `:929` (plan issu du moteur Produits) | `R4-RENFORT-A` | À AGIR | `p.ca` : le **chiffre d'affaires déjà réalisé** de la référence (`nexus-conseiller.js:362`, texte « Vous sécurisez environ X € de chiffre d'affaires déjà généré ») | CA à sécuriser, qualifié « constaté » |
| idem | `R3-HAUSSE` | OPPORTUNITÉ | `gain` : hausse du CA entre deux périodes (`nexus-conseiller.js:405`, texte « Vous avez gagné environ X € ») ; calcul brut, « dette nommée » (`nexus-conseiller.js:314`) | Hausse de CA constatée |
| idem | `R2-BAISSE` | À SURVEILLER | `perte` : **montant positif d'une baisse** de CA à durée égale (`baisseCAMemeDuree`, `nexus-conseiller.js:315 à 320`, « pour une évolution négative le résultat est strictement positif ») | Baisse de chiffre d'affaires (une perte) |
| Scanner `NEXUS-Scanner-v1.html:276 et :331` | `R5-MARGE-ECART` | `candidat.etat` ou RECOMMANDATION | `gainPotentiel` : marge qu'on pourrait récupérer | Marge récupérable (hypothèse) |
| Centre d'intelligence `:193` (exclusion manuelle) | `EXCLUSION-MANUELLE` | EXCLU | `0` (`:195`) | aucune |
| Tempo `NEXUS-Tempo-v1.html:741` | `R6-TEMPO-JOUR` | TEMPO | `0` (`:742`) | aucune |
| Brief, Cockpit, Missions, Centre d'intelligence : toute autre `rule_id` d'un plan | selon le plan | selon le plan | `plan.impact_eur` tel quel | selon `nexus-impact-natures.js` |

Autres faits utiles :

- **Aucun refus, aucune annulation n'est écrit.** Refuser ou ignorer une recommandation n'écrit rien dans `journal_decisions` (aucun `update` ni `delete` de cette table dans le dépôt : recherche faite sur les pages et les modules). Seule l'exclusion manuelle d'un produit écrit une ligne, à zéro.
- **Aucune contrainte d'unicité.** La table n'a qu'un index non unique sur `(site, candidate_id)` (baseline l.1310). Une même décision enregistrée deux fois (deux appareils, deux pages) compterait deux fois dans le Capital. Les pages mémorisent les validations côté client (`VALIDEES_SITE`), ce qui limite le cas sans l'exclure. Non mesuré sur données.
- **Corrections de l'historique R2** (migration `20261214180000_journal_decisions_corrections.sql`, script `supabase/repairs/20261214_journal_decisions_correction_r2.sql`) : le script **modifie `impact_eur` en place** pour quatre lignes R2, et la table `journal_decisions_corrections` garde la valeur avant et après. Le Capital lit donc la valeur corrigée si le script a été appliqué, l'ancienne sinon. Je ne sais pas si le script a été appliqué en Production (le fichier dit « Production sur un GO distinct du gérant ») : question à Guardian.
- **Décisions sans impact** (`impact_eur` nul ou absent) entrent à zéro ; elles ne changent pas le total mais comptent dans « N décisions » du registre.
- **Un seul état** de chaque ligne existe : « validée ». Il n'y a pas de notion de décision exécutée, annulée ou vérifiée (la page le dit l.209 à 212 : « NEXUS n'a aujourd'hui aucune boucle de retour »).

### 4.2 Pourquoi certaines lignes ne devraient peut-être pas y entrer

Je pose les faits, je ne tranche pas :

1. **R2 est une perte.** Une baisse de chiffre d'affaires est un fait à surveiller, pas une valeur créée. Dans le Capital, la décision « vérifier une baisse » **ajoute** le montant de la baisse. Un gérant qui valide trois vérifications de baisse voit son « Capital » monter du montant de ce qu'il a perdu. `nexus-impact-natures.js` la range sous « Baisse de chiffre d'affaires » et ne l'additionne jamais avec les autres.
2. **R4 est du chiffre d'affaires déjà réalisé**, pas un gain : « sécuriser » le CA d'une référence ajoute le CA entier de cette référence sur la période, et non ce que la décision change.
3. **R5 est une hypothèse** de marge récupérable (« qualifié estimé »).
4. **R3 est un écart de CA entre deux périodes**, constaté mais pas attribuable à la décision.
5. Les quatre natures ne sont pas de même type (CA, perte, marge) : leur somme n'a pas d'unité commune (décision du gérant du 06/12/2026, lot R2-b, citée en tête de `nexus-impact-natures.js`).

### 4.3 Options pour le gérant (aucune n'est appliquée)

- **A. Garder la somme telle quelle**, avec une mention claire sur la page : « somme de valeurs estimées de natures différentes ». Aucun calcul ne change. Le risque de lecture (R2 qui fait monter le Capital) reste.
- **B. Garder un total, en retirer des natures** (par exemple R2, ou R2 et R4). Le total est plus juste, mais change de valeur : une règle de calcul, donc un arbitrage et une explication aux gérants qui suivent déjà le chiffre.
- **C. Pas de total unique : un montant par levier**, sans somme (même principe que le bloc « Impact des décisions affichées », `NexusImpactNatures.ventiler`, déjà utilisé par le Brief `NEXUS-Brief-v1.html:1192`). Les quatre rectangles de leviers portent chacun leur montant estimé ; le chiffre principal devient « le levier le plus important » ou disparaît. C'est la lecture la plus fidèle à la décision R2-b. Elle change la forme de la page.
- **D. Garder le total mais l'accompagner de sa composition** (« dont R4 …, R3 …, R2 …, R5 … ») : le total reste, la page dit de quoi il est fait. Moins radical que C, plus honnête que A.

Ma lecture, pour la revue : D est le meilleur compromis (le gérant retrouve son chiffre, la page ne le cache plus) ; C est le plus conforme à l'article 5. **La maquette montre D**, parce que Guardian demande « le chiffre principal » puis « ce mois-ci ». Le choix est au gérant (question 1).

## 5. Le jour de la station : réutilisation, rien de recopié

### 5.1 Ce qui existe

- `nexus-auth.js` : `nexusJourDansFuseau(instant, fuseau)` (l.997, rend `AAAA-MM-JJ` ou `null`), `nexusFuseauSite(siteId)` (l.1020, lit `sites.timezone`), `nexusDecalerJour(jourISO, n)` (l.1061), `nexusAujourdhuiStation(siteId, instant)` (l.1055).
- `nexus-journal-jour.js` (module pur du Journal, `0da37bdd`) : `bornesJourStation`, `heureStation(instant, fuseau)` (`HH:MM` dans le fuseau), `libelleJour(jourISO)` (long et court), `libelleRelatif(aujourdhui, jour)` (« Aujourd'hui », « Hier », « Il y a N jours »), `esc`, `urlSure`.

### 5.2 Ce dont Capital a besoin

| Besoin | Réponse | Où |
|---|---|---|
| Le jour de station d'une décision | `nexusJourDansFuseau(created_at, fuseau)` | `nexus-auth.js:997`, existant |
| « Aujourd'hui » de la station | `nexusJourDansFuseau(new Date(), fuseau)` | existant |
| Le mois d'un jour de station | les sept premiers caractères du jour (`AAAA-MM`) | trivial, pur |
| Le mois précédent | arithmétique sur `AAAA-MM` : **nouveau** | à ajouter |
| Le nom d'un mois (« déc. », « décembre 2026 ») | `Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC' })` sur le 15 du mois : **nouveau** | à ajouter |
| Titre d'un groupe du registre (« Aujourd'hui », « Hier », « Samedi 26 décembre ») | `libelleRelatif` et `libelleJour` | existants |
| Heure d'une ligne | `heureStation(created_at, fuseau)` | existant |
| Échappement | `esc` | existant |

Les bornes timestamptz (`bornesJourStation`) ne sont **pas nécessaires** : Capital lit toutes les décisions du site, puis les range en mémoire. Elles le deviendraient si on voulait ne lire que le mois courant côté base ; je ne le propose pas dans ce lot (la lecture complète existe déjà et la courbe cumulée en a besoin).

### 5.3 Le module doit-il être étendu ? Oui, de façon additive

Le Journal et Capital partagent le même besoin de « jour de station » et d'étiquettes de jour : c'est le **même** module, par règle 12.4. Capital y ajoute seulement trois fonctions pures, sans toucher aux existantes :

- `moisDuJour(jourISO)` : `AAAA-MM`.
- `moisPrecedent(moisISO)` : `AAAA-MM` du mois d'avant (arithmétique pure, sans objet `Date` local, donc juste à tous les fuseaux, contrairement à l'actuelle ligne 460).
- `libelleMois(moisISO)` : « décembre 2026 » et la forme courte « déc. ».

Le nom du fichier reste `nexus-journal-jour.js` (renommer toucherait la PR 728 et ses tests : hors lot) ; si Guardian préfère un nom neutre (`nexus-jour-station.js`) avec un alias, c'est la question 6.

### 5.4 Ce que la colonne `date` devient

Capital cesse de lire `date` et `heure` pour dater (diagnostic 729, paragraphe 2.3 : le tri par `date` puis `heure` inverse l'ordre autour de la frontière du soir). Il lit `created_at` et trie par `created_at` décroissant. Pas de normalisation côté base. Les lignes reprises par la migration de Debug (juillet 2026) ont un `created_at` de migration : leur jour de station est celui de la migration, non celui de la décision d'origine. Elles pèsent dans le total et la courbe au mois de juillet 2026 ; **non mesuré**, question 5.

### 5.5 Le mois, en jour de station

« Ce mois-ci » = les décisions dont le jour de station a pour mois celui d'« aujourd'hui » de la station. Un mois est donc un mois de calendrier **de la station**, pas du navigateur et pas UTC. Une décision du 31 à 21 h 30 locale reste dans son mois. La courbe cumulée range les décisions par mois de station.

## 6. Garde, site et rôles

- `nexusRequireGestion(employee, { createur: true })` ; le simple employé est renvoyé à l'Accueil avant toute lecture.
- `NexusSiteRequis.exiger(SITE_ACTUEL, …)` avant chacune des lectures (`journal_decisions`, `products`, `produits_appel`, `marge_exceptions`), chaque lecture dans un `try` : site absent = « Non disponible », jamais une page vide.
- Forfait `professional` : inchangé (`NexusForfait.nexusRequireProfessional`).
- Fuseau introuvable : « Non disponible : le fuseau de la station est introuvable. Les jours et le mois ne peuvent pas être affichés. » Aucun jour deviné. Le total est affiché ? **Non** : sans fuseau, le total « ce mois-ci » et la courbe ne sont pas calculables ; le total général pourrait l'être (somme sans date). Proposition : tout est non disponible, comme le Journal, par simplicité et par honnêteté (un chiffre partiel à côté d'un message d'erreur se lit mal). Question 4.
- Dette de droits, hors lot : le simple employé peut lire `journal_decisions` de son site par l'API (même constat que pour le Journal, dette de sécurité du gérant), la page ne la ferme pas.

## 7. Vocabulaire : valeur estimée, jamais un gain affirmé

Règle : la page dit ce que la base contient (**une valeur estimée au moment de la validation**), jamais un gain constaté ni une cause (Constitution, article 5, l.72 à 81 ; article 12, l.144 à 152 : honnête, précis, calme). Le commentaire de tête de la page (l.213 à 217) pose déjà la règle ; le texte à l'écran ne la respecte pas partout.

| Aujourd'hui | Proposé |
|---|---|
| « Capital NEXUS™ » (eyebrow et titre) | « Capital NEXUS » |
| « Valeur identifiée par vos décisions validées » | « Valeur estimée de vos décisions validées » (sous-titre fixé par Guardian) |
| « Vos gains proviennent principalement de vos décisions "Renforts appliqués" (X €) » | « Parmi vos décisions validées, la plus lourde en valeur estimée : Renforts appliqués (X € estimés). » |
| « Le levier avec le plus de potentiel non exploité concerne actuellement … » | « Opportunités en attente : N, pour un potentiel estimé de X €. Le plus gros potentiel est dans : … » (catégorie échappée) |
| « Évolution de la valeur créée » | « Valeur estimée cumulée » |
| « Ce mois-ci, NEXUS estime avoir identifié X de valeur supplémentaire grâce à N décisions » | « Ce mois-ci : X € estimés, N décisions validées. » (aucune cause) |
| « ↑ +x % vs mois précédent » | « Valeur estimée du mois : +x % par rapport au mois précédent » (seulement si le mois précédent existe et si le gérant garde la somme, paragraphe 12) |
| « Top 3 des décisions les plus rentables » (avec 🏆) | non repris dans la maquette (question 3) ; sinon « Les trois décisions de plus forte valeur estimée » |
| « Registre de la Valeur™ » | « Registre des décisions » |
| « NEXUS coûte moins qu'une seule mauvaise décision » | retiré avec le panneau ROI si le gérant le retire |
| Description de menu « Valeur économique générée ou sécurisée par vos décisions » (`nexus-navigation.js:26`) | « Valeur estimée de vos décisions validées » (changement de registre, arbitrage question 7) |
| Avertissement (l.494) « Capital NEXUS estime la valeur potentielle identifiée par vos décisions validées, au moment de leur validation, ce n'est pas un chiffre d'affaires vérifié après coup. » | Gardé sur le fond, en aide discrète « Comment lire ce Capital » : « Ce montant est une estimation faite au moment où chaque décision a été validée. Ce n'est pas un chiffre d'affaires vérifié après coup. » |

Les libellés de leviers : « Renforts », « Opportunités saisies », « Baisses traitées », « Écarts de marge » (Guardian). « Baisses traitées » pose la question du paragraphe 4 (R2 est une perte) : la maquette affiche le montant avec la mention « baisse constatée » plutôt qu'un gain.

## 8. Charte : correspondances

| Aujourd'hui | Demain |
|---|---|
| `--bg #0B0F14`, `--panel #141B22`, `--cyan #4FC3D9`, `--gold #D4AF37`… | `--t-bg #07131E`, `--t-panel #0D202E`, `--t-raised #0F2433`, `--t-line #254354`, `--t-text`, `--t-mid`, `--t-cyan` ; Jour et Nuit par `nexus-theme.js` |
| Or (`--gold`) pour le montant | `--t-text` (le montant n'est pas un titre d'or) ; accent d'état par les jetons `--nbe-*` de `nexus-badge-etat.js` (comme le Journal) |
| Courbe `stroke="#34D399"` | `stroke="var(--nbe-accent, var(--t-cyan))"` |
| Rond du ROI `#242E38` | sans objet si le ROI est retiré ; sinon `var(--t-line)` |
| Bords gauches colorés des cartes de leviers (vert, cyan, ambre, violet) | rectangles réguliers du Journal, bord de la couleur de ligne ; l'état actif teinté par `--nbe-accent` |
| `rgba(…)` dorés et bleus | jetons ou `color-mix` sur les jetons |
| Police | IBM Plex Sans et Mono (déjà chargées) |
| `● Capital NEXUS™`, `💎`, `🏆`, `✅`, `☰ Menu`, `🏠 ▦` | aucun pictogramme ; l'icône du module est l'icône v2 `mod-capital` |
| Barre d'onglets du bas | retirée |
| En-tête | en-tête de la charte comme le Journal (`.eh`, bandeau, surtitre « NEXUS · PILOTER », titre « Capital NEXUS », sous-titre « Valeur estimée de vos décisions validées », titre limité à 50 % de la largeur, sous-titre sous le bandeau sous 360 px) |

Survol et focus : les mêmes valeurs que le Journal, lues dans `NEXUS-App-v1.html` (base l.573, survol l.585, focus l.597, Jour l.614 et l.619, mouvement réduit l.628), l'état actif exclu par `:not([aria-pressed="true"])`. Aucun effet nouveau.

## 9. Le bandeau

**Fourni par le gérant le 26/12 à 15 h 50** (Guardian, commentaire 8101826506). Branche `claude/asset-bandeau-capital`, tête `2d4d2ae443b4898745d3ab86843d010b7a489297`. Vérifié : `git diff --stat origin/production...origin/claude/asset-bandeau-capital` ne montre que six fichiers, aucune ligne de texte : `assets/capital/capital-banniere-{jour,nuit}-{800,1200,1600}.webp`. Ratio 3:1 comme le Journal. Le sujet (une station miniature sur un socle, des piles de pièces, un arc cyan de la boutique vers les pièces) occupe la moitié droite ; la moitié gauche est un fond uni pour le titre (information de Guardian, non jugée par moi : je n'ai pas de navigateur).

Même mécanisme que le Journal : `NexusBanniereStation.html(siteId, { photos: { jour, nuit } })` (branche « photos » de `nexus-banniere-station.js`, module **non étendu**), **une image 1600 par thème** dans la page, repli sans image si l'image manque (le bloc est retiré, l'en-tête garde la couleur du panneau). Les fichiers 800 et 1200 sont fournis ; la maquette embarque le 800 (320 et 390) et le 1200 (bureau). **Limite multisite rappelée** : `siteAvecBanniere` n'accepte que `SITES_BANNIERE_VITO` (un seul site) ou le site de Test avec `?apercu_banniere=1` ; tout autre site voit le repli jusqu'au lot E (donnée par site, réglage, migration). Le titre occupe au plus 50 % de la largeur, le sous-titre passe sous le bandeau sous 360 px, comme le Journal.

## 10. La maquette (PR séparée)

`docs/conception/maquettes/capital-refonte-2026-12-26.html` : autonome, sans script ni adresse externe, données fictives (Station A, Produit exemple 1 à 4), aucun emoji, aucun tiret cadratin. Cadres : mobile 390 et 320, bureau 1280, Jour et Nuit. Blocs :

- **A** en-tête et bandeau (images fournies, embarquées en base 64 : 800 pour 320 et 390, 1200 pour le bureau ; cadre « Bandeau absent » documenté pour le repli), titre « Capital NEXUS », sous-titre « Valeur estimée de vos décisions validées ».
- **B** chiffre principal (total estimé, Plex Mono, unité « € estimés »), puis « Ce mois-ci » en jour de station, l'un sous l'autre, **sans les additionner**. Le « dont » de l'option D est une ligne discrète sous le chiffre.
- **Leviers** : quatre rectangles réguliers (grille à colonnes égales, rayon 12, hauteur minimale 56 px, mêmes règles que les catégories du Journal), chacun avec son montant estimé, boutons à état `aria-pressed`, actif teinté ; cliquer filtre le registre.
- **Courbe cumulée** sobre, en jetons, par mois de station, sans axe des ordonnées. La **dernière valeur cumulée** (Plex Mono, jeton texte, avec « estimés ») est écrite au bout de la ligne et égale au total des leviers du même cadre. **Pour le code** : une info-bulle par mois (mois et valeur cumulée), accessible au clavier (focus sur chaque point, flèches pour passer d'un mois à l'autre) et au toucher (un toucher la montre, un autre toucher ailleurs la ferme), sans effet collant : elle ne reste jamais ouverte après le départ du pointeur ou du focus.
- **Opportunités en attente** : nombre et potentiel, chiffres de `NexusConseiller.calculerCandidatsProduits` et `NexusMarge.ecartsMargeDeLaPeriode` **gardés tels quels** (`NEXUS-Capital-v1.html:370 à 383`), avec un lien vers l'endroit où agir (Produits : `NEXUS-Produits-v1.html`).
- **Registre** : les plus récentes en haut, groupé par jour de station, titres « Aujourd'hui », « Hier », « Jeudi 24 décembre ». **Ligne** : l'heure, puis le titre (« Renfort appliqué : Produit exemple 1 ») en première ligne et le montant en seconde, dès 390 et à 320 ; colonne montant à droite au bureau seulement. **Aucune étiquette de levier** sur la ligne (le titre le dit déjà). **Aucun signe « + »** devant un montant (il se lirait comme un gain) : « 450 € estimés » ; une ligne Baisses traitées dit « baisse constatée 160 € », conformément à la note sous les leviers. La variation du mois (« +12,3 % par rapport à novembre ») est un pourcentage de valeurs estimées, nommé comme tel.
- **Aide discrète** « Comment lire ce Capital » (l'avertissement).
- **États** : chargement, aucune décision, source indisponible (jamais « aucune »), fuseau introuvable, bandeau absent.

L'épreuve de la maquette (style du Journal) comprend un **calcul CSS de la hauteur avant le registre** à 390 et à 320, qui dit expressément qu'il s'agit d'un calcul sur la feuille de style et non d'un rendu : je n'ai pas de navigateur, les captures sont à Guardian.

## 11. Épreuves prévues pour le code (après revue)

Style du Journal : module et page entière dans un contexte vm, client enregistreur, bloc réel de `nexus-auth.js`, horloge figée. Chaque garde a au moins un mutant (12.10) :

- les tables et les filtres de station inchangés (`journal_decisions`, `products`, `produits_appel`, `marge_exceptions`) ;
- le jour et le mois de station à 23 h 30 locale après minuit UTC (cas Martinique) **et** dans un fuseau en avance sur UTC (cas qui casse la ligne 460 aujourd'hui, par exemple Paris et UTC+12) ; dernier soir d'un mois ; mois précédent en janvier ;
- la garde créateur, le refus de l'employé simple avant toute lecture, `NexusSiteRequis.exiger` avant chaque lecture ;
- l'échappement champ par champ (`article`, `categorie`, `recommandation`, `rule_id`, catégorie des opportunités) ;
- « Source indisponible » jamais « aucune décision » ni « 0 en attente » ;
- le total, les montants de leviers et la composition : le total garde exactement sa valeur d'aujourd'hui tant que le gérant n'a pas arbitré (non-régression sur un jeu fixe) ;
- le vocabulaire : aucune occurrence de « gains », « gagné », « créée », « ™ », « générée » dans la page et le module ;
- les valeurs de survol égales à celles de Pulse (lues dans `NEXUS-App-v1.html`), l'actif exclu ;
- `test_charte_interface.js` : la page entre dans la liste contrôlée.
- le registre : aucun « + » devant un montant, « baisse constatée » sur Baisses traitées, aucune étiquette de levier, montant sous le titre à 390 et à 320, colonne à droite au bureau ;
- la courbe : la valeur au bout de la ligne égale au total des leviers ; l'info-bulle par mois s'ouvre au focus clavier et au toucher, se ferme au départ du focus ou à un second toucher, et ne reste jamais ouverte (épreuve avec mutant « effet collant »).

## 12. Questions ouvertes et décisions (revue de Guardian, commentaire 8102110927)

Décisions retenues par Guardian sur mes propositions :

- **Q2, registre** : les dix derniers jours de station qui ont des décisions, avec « Afficher plus ». RETENU.
- **Q4, fuseau introuvable** : tout non disponible, aucun total partiel. RETENU.
- **Q6, module** : extension additive de `nexus-journal-jour.js` (trois fonctions de mois). RETENU.
- **Q7, description du registre de modules** : « Valeur estimée de vos décisions validées », avec un écart nommé dans `test_navigation_registre_20261213.js`, comme pour le Journal. RETENU.

Au gérant, en attente (Guardian transmet) :

- **Q1, composition du Capital** (paragraphe 4.3) : A, B, C ou D ? La maquette montre D ; aucun calcul ne change avant l'arbitrage. AU GÉRANT, EN ATTENTE.
- **Q3, panneau ROI, Top 3, avis du conseiller, bandeau d'appel au Journal** : non repris dans la maquette. Pour le ROI, le prix de 399 € est celui d'un client (constat 8). AU GÉRANT, EN ATTENTE.

Mesures de Guardian :

- **Q5, lignes reprises par la migration de Debug** (juillet 2026) : `created_at` de la reprise. Mesure sur Test par Guardian.
- **Q8, script de correction R2 en Production** : mesure sur Test par Guardian ; en Production seulement sur un GO de lecture du gérant, filtré par site.

Hors lot :

- **Q9, `nexus-rapport-donnees.js:186 à 190`** : lecture par `date` aux bornes de période. Notée pour la liste d'après inventaire, avec la PR 729. Hors lot.

## 13. Ce que je n'ai pas vu

- Aucun rendu : pas de navigateur de mon côté. Les mesures de hauteur de la maquette sont des calculs CSS.
- Aucune lecture de base : je ne sais pas combien de décisions, ni de quelles règles, contient `journal_decisions` en Production ou sur Test, ni si des doublons existent.
- L'état du script de correction R2 en Production (question 8).
- La valeur réelle de `sites.timezone` des sites autres que Test.
- Le rendu du bandeau : fourni, non vu par moi.

## 14. Vérifié et déclaré

**Vérifié, fichier et ligne** (lecture de `origin/production` `0da37bdd`) : tous les numéros du paragraphe 2 et du paragraphe 3 ; les écrivains et leurs `impact_eur` du paragraphe 4.1 (`nexus-conseiller.js:362, 405, 426` pour les montants des plans, `:315 à 320` pour la baisse, `NEXUS-Centre-Intelligence-v1.html:195`, `NEXUS-Tempo-v1.html:742`) ; l'absence de refus et d'annulation écrits ; l'index non unique `(site, candidate_id)` (baseline l.1310) ; les icônes v2 ; la Constitution article 5 et article 12.

**Déclaré** : le choix de D comme option montrée, les libellés proposés (à valider par Guardian et le gérant), la lecture « non mesuré » de tout ce qui dépend de données réelles, l'absence de rendu.
