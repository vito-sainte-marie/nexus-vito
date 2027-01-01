# Banc de recette du Cockpit

Sert la **vraie page** `NEXUS-Cockpit-v2.html` de la branche, avec un **client Supabase simulé** qui répond depuis des jeux de **données de test** fictives.
Aucune requête ne part vers Supabase, aucune clé n'est nécessaire, aucune donnée réelle n'est lue. La page n'est pas modifiée : ni sur le disque, ni dans le code qu'elle exécute.

## Lancer (une commande)

Depuis la racine du dépôt, sur la branche à recetter :

```bash
bash outils/build-isole.sh /tmp/banc-cockpit && node /tmp/banc-cockpit/outils/recette/cockpit-banc/serveur.js --dir /tmp/banc-cockpit
```

(`/tmp/banc-cockpit` doit être vide ou absent. `build-isole.sh` construit une copie : le dépôt de travail reste intact, et la copie porte une clé factice.)
Puis ouvrir l'adresse affichée, par exemple `http://127.0.0.1:4180/NEXUS-Cockpit-v2.html?jeu=cinq&role=manager`.
`--port <n>` change le port (4180 par défaut) ; `--hors-ligne` retire les polices Google (aucun appel externe, mais les polices de secours changent la mise en page : à éviter pour mesurer).

## Paramètres d'adresse

| Paramètre | Valeurs | Défaut | Effet |
|---|---|---|---|
| `jeu` | `0`, `1`, `5`, `15`, `40`, `montants`, `libelles`, `source-indisponible`, `donnees-anciennes`, `erreur-lecture`, `stock-lent` | `5` | choisit le jeu de données |
| `role` | `manager`, `gerant`, `employe`, `createur` | `manager` | choisit la fiche `employees` que la page lit |
| `lent` | millisecondes | selon le jeu | retarde la lecture du stock réel (`stock-lent` : 5000) |
| `marque` | `0` | étiquette visible | `marque=0` retire l'étiquette « Données de test » (à utiliser pour mesurer le décalage de mise en page) |

Les paramètres sont gardés pour la session de l'onglet : en ouvrant une autre page de NEXUS depuis le banc (le menu, l'Accueil), le même jeu et le même rôle restent actifs.
Un paramètre inconnu est **refusé par un message nommé** (erreur console « jeu inconnu » ou « rôle inconnu ») : le banc ne retombe jamais sur un jeu par défaut sans le dire.
L'onglet porte le préfixe `[BANC]` et l'élément `<html>` l'attribut `data-banc-recette="jeu:rôle"`.

## Jeux

| Jeu | Contenu | Urgences annoncées par la page |
|---|---|---|
| `0` | aucune urgence ; quelques écarts de caisse non critiques et 2 rappels. Les sources sont lues et vides : **l'absence d'urgence n'est pas une absence de risque** | 0 |
| `1` | un écart de caisse critique | 1 |
| `5` | **cinq urgences de cinq domaines** : caisse (critique), stock (rupture comptée), FDJ, marge, carburant (signaux graves) ; plus rappels, dates courtes (périmés, échéances), écarts non critiques | 5 |
| `15`, `40` | même composition, davantage d'écarts de caisse critiques et de signaux graves : la liste complète doit rester accessible | 15, 40 |
| `montants` | `5` avec des écarts de 1 234 567,891 €, 0,5 €, 98 765,4321 €, 12,05 € | 5 |
| `libelles` | `5` avec des rappels, des articles de ventes et une rupture dont le libellé dépasse 120 caractères | 5 |
| `source-indisponible` | dates courtes et stock réel répondent par une erreur : la page doit nommer « Dates courtes non lues » et « Stock réel non lu » | 4 |
| `donnees-anciennes` | import des ventes en retard de 9 jours, ventes de plus de 60 jours, signaux détectés il y a 40 jours : le moteur les sort des urgences | 2 |
| `erreur-lecture` | le journal des décisions et la caisse répondent par une erreur : état « Lecture impossible » ou « partiel » selon la page | 4 |
| `stock-lent` | le stock réel répond après 5 s : la section de stock reste en chargement, le reste s'affiche | 5 (après 5 s) |

Les nombres d'urgences sont ceux que la **vraie page** calcule avec ses vrais moteurs ; le test automatique les compare aux nombres visés.
Chaque jeu glisse aussi des lignes d'un **autre site** (caisse, rappels, signaux) : si elles apparaissent à l'écran, un filtre par site manque. Les dates sont relatives au jour d'ouverture.
Toutes les valeurs sont inventées (« Station Test Fictive », « Article test 01 », « Employé Test A »). Rien ne provient de Production ni de Test.

## Vérifier les droits par rôle, sans donnée réelle et sans secret

Ce que la page lit vraiment : la ligne `employees` du compte (`role`, `est_createur`, `site_id`), par `nexusRequireAuth`, puis `nexusRequireGestion(employee, { createur: true })` (nexus-auth.js). Le banc fournit cette ligne selon `role=`.

| `role=` | Fiche simulée | Attendu sur le Cockpit |
|---|---|---|
| `gerant` | `role: gerant` | la page s'affiche |
| `manager` | `role: manager` | la page s'affiche (identique au gérant : la garde les traite ensemble) |
| `createur` | `est_createur: true`, `role: employe` | la page s'affiche (le créateur est admis par `{ createur: true }`) |
| `employe` | `role: caissier` | **renvoyé vers `NEXUS-App-v1.html`** avec le message « Cet écran est réservé à la gestion » (le Cockpit ne charge alors aucune donnée de gestion : la garde précède les lectures) |

Procédure : ouvrir `…/NEXUS-Cockpit-v2.html?jeu=5&role=<rôle>` pour chaque rôle, et noter l'adresse finale et l'affichage. Ajouter `?role=employe` à une autre page de gestion de NEXUS vérifie sa garde de la même façon.

**Limites assumées.** Le banc prouve la garde **du navigateur** (ce que la page affiche à chaque rôle). Il ne prouve rien des droits **côté base** : la RLS, les fonctions `SECURITY DEFINER` (`risque_traiter`, `dates_courtes_prevention_pertes`…) et leurs refus de droit ne tournent pas dans le banc, puisque la base est simulée. Un refus de la base ne se recette que contre Test, avec un compte de Test, sur autorisation écrite.
Toute écriture tentée par la page (bouton, geste) est **refusée par le client simulé** et consignée dans `window.__BANC.ecritures` ; la page affiche alors son propre message d'échec.

## Comment ça marche

1. `serveur.js` sert un arbre **construit** (`outils/build-isole.sh`), pour que la page trouve `nexus-build.js` et `nexus-page.js` comme en production.
2. À la volée, sur la réponse HTTP seulement, il remplace la balise `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2">` par `donnees.js` et `amorce.js`, et sert un `nexus-config.js` sans URL ni clé (adresse `banc-recette.invalid`).
3. `nexus-auth.js` appelle `supabase.createClient(...)` comme d'habitude et reçoit le client simulé : la page crée donc son `nexusClient` par son vrai chemin.
4. Le client simulé répond aux lectures (`from`, `rpc`, filtres `eq`, `in`, `or`…, `order`, `range`, `single`) depuis le jeu, refuse les écritures, et consigne dans `window.__BANC` : `lectures` (avec ou sans filtre par site), `ecritures`, `inconnues` (table ou RPC que le jeu ne connaît pas).

Pourquoi ce mécanisme plutôt qu'une page enveloppe ou une copie de la page : une page enveloppe (`<iframe>`) change la largeur et le défilement mesurés ; une copie de la page n'est plus la vraie page. Ici le HTML et les scripts exécutés sont ceux de la branche, octet pour octet ; seule la bibliothèque réseau est remplacée.

## Le banc ne part pas en Production

Il vit sous `outils/`, dossier que `.github/deploiement/composer-artefact-public.js` exclut de l'artefact GitHub Pages (« chaîne de build et scripts d'exploitation »). Le test `test_cockpit_banc_recette_20261215.js` compose l'artefact et prouve que le banc n'y figure pas.
Risque résiduel, documenté : si l'hébergement servait un jour le dépôt **tel quel** (mode « à l'identique » du workflow, ou Pages en mode branche), les trois fichiers du banc deviendraient lisibles par adresse. Ils ne contiennent ni clé, ni donnée réelle, ni adresse Supabase, et aucune page de NEXUS ne les charge : ils resteraient inertes.

## Test automatique

```bash
bash outils/build-isole.sh /tmp/bldBanc true && cd /tmp/bldBanc && node test_cockpit_banc_recette_20261215.js
```

Parties 1 à 4 (jeux, sources sans adresse ni clé, réécriture, absence de l'artefact public) : toujours jouées. Partie 5 (chargement de la vraie page avec chaque jeu, rôles) : jouée **si Playwright et un arbre construit** sont disponibles, sinon annoncée « SAUTÉ » (jamais comptée verte).
Ce banc ne mesure ni le rendu, ni le décalage de mise en page, ni les temps : il fournit la page que Guardian mesure dans son navigateur (320, 375, 390, 430 px, tablette, 1440 × 900, 1920 px, Jour et Nuit).

## Montants des cartes : concordance et écarts

```bash
node outils/recette/cockpit-banc/ecarts-montant-signaux.js [chemin de la page]
```

Depuis la décision du gérant du 15/12 (GO 7746809779), la carte d'urgence lit le champ structuré `impact_mesure_eur` (signal) ou `impact_eur` (plan), jamais une phrase du moteur. Le script rejoue la fonction réelle de la page sur des signaux fictifs et liste les écarts entre le montant affiché et le champ : il doit en rendre **0**. Un champ absent (ou nul) n'affiche aucun chiffre. La partie 7 du test automatique prouve la même égalité dans le DOM, carte par carte, aux jeux `cinq`, `quinze` et `montants` (centimes non nuls, un signal sans champ), et vérifie que deux mutants de la page (arrondi à l'euro, absent rendu « 0,00 € ») sont détectés.

## Recette responsive (préparation)

Largeurs : 320, 375, 390, 430, 768, 1024, 1280, 1440 px, Jour et Nuit (`localStorage.nexus_theme`), jeux `zero`, `un`, `cinq`, `quinze`, `montants`, `libelles`. La vue bureau se pose avec `localStorage.nexus_vue_bureau = "on"` (dès 1280 px). Navigation fixe : à vérifier en défilement réel (`scrollTo` puis position de `#nexus-barre-mobile`), jamais sur une capture pleine page.

La partie 6 du test automatique lit la géométrie (`getBoundingClientRect`) des cartes d'urgence du jeu `montants` aux huit largeurs : aucune intersection entre cartes, « Voir le détail » entièrement visible et non recouvert, aucun débordement horizontal. C'est de la géométrie lue, pas un jugement d'apparence. Elle est annoncée « SAUTÉ » tant que la page ne porte pas les cartes V3.

## Liste rejouable de la recette finale

Chaque case se rejoue avec l'adresse `…/NEXUS-Cockpit-v2.html?jeu=<nom>&role=manager&marque=0`.

| Axe | Cas |
|---|---|
| Thème | Jour et Nuit (`localStorage.nexus_theme`) |
| Mobiles | 320, 375, 390 et 430 px |
| Tablettes et bureau | 768, 1024 px (vue mobile), 1280 et 1440 px (vue bureau : `localStorage.nexus_vue_bureau = "on"`) |
| Jeux | `zero` (0), `un` (1), `cinq` (5), `quinze` (15), `montants`, `libelles` |
| Compteurs | les trois cartes-compteurs (Urgences, Interventions, À organiser) : le lien mène à la bonne section |
| Détails | « Voir le détail » d'une carte d'urgence et de l'action prioritaire : ouvre la bonne carte |
| Navigation fixe | en défilement réel (`scrollTo`, puis position de `#nexus-barre-mobile`), jamais sur une capture pleine page |
| Informations métier | rien ne disparaît : décision, justification, impact, preuve, gestes et informations techniques restent lisibles |
| Compteurs et moteurs | chaque compteur est égal au nombre produit par le moteur canonique (partie 5 du test) |
| Montants | égaux au champ source au centime près (partie 7), aucun chiffre sans champ |
| En-tête | « Précédent » ne recouvre ni le surtitre, ni le titre, ni Menu, jusqu'à 1024 px (partie 6) |
| Cartes | une position de « Voir le détail », contexte pleine largeur, pastille au-dessus du titre, contour uniforme (convention `.carte-op`) |

Le format réel du quart dans `audits_caisse.quart` est `'1'` ou `'2'` (menu « Quart 1 / Quart 2 » de Verify) : le jeu l'emploie tel quel.
