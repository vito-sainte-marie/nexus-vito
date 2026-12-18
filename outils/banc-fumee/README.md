# Banc de fumée NEXUS

Lecture seule. Visite chaque page de l'arbre **construit** avec Chromium (Playwright) et rougit sur ce
qu'une page cassée laisse passer : #448 (`document.write` sous `defer`) et #410 (config absente après `defer`).

    node outils/banc-fumee/banc-fumee.js --dir <arbre construit> [--base <url>] [--port <n>] [--sans-parcours] [--sha <sha>] [--sortie <dossier>]

- Construire l'arbre : `bash outils/build-isole.sh <dossier vide>` (jamais `build.sh` sur place).
- Playwright 1.48.2 doit être résolvable (`NODE_PATH` ou module global).
- `--base` : visiter un déploiement (aperçu du commit) au lieu du serveur local.
- `--port` : port fixe du serveur local (le workflow utilise 4173, origine `http://127.0.0.1:4173` à inscrire dans `ORIGINES_AUTORISEES` de Test). `--sans-parcours` : ne pas jouer les parcours (volet 2).
- `reference.json` : erreurs JS connues. Une nouvelle erreur rougit ; une entrée périmée est signalée.
  `--ecrire-reference` la régénère (à relire avant de commiter).
- Sortie : 0 vert, 1 rouge, 2 plantage. Une reprise par page, puis rouge. Captures et journal console
  dans `--sortie` en cas d'échec.

Épreuves : `test_banc_fumee_statique_20261130.js` (mutants sur arbre synthétique),
`test_banc_fumee_rejeu_incidents_20261130.js --dir <arbre>` (rejoue #448 et #410 : le banc doit rougir).

## Parcours par rôle (aperçu Cloudflare seulement)
- `roles.js` réutilise `connecter()` de `outils/recette-navigateur-test.js` (aucune logique dupliquée) et joue, pour
  Manager Test, Créateur Test, Employé Test A (caissier) et Employé Test B (pompiste) : pages attendues ouvertes,
  pages interdites refusées, aucune erreur JS. Codes : `ROLE_ACCES_REFUSE`, `ROLE_ACCES_OUVERT`, `ROLE_CONTENU_GESTION_AFFICHE`, `ROLE_REQUETE_AVANT_RENVOI`, `ROLE_ERREUR_JS`, `ROLE_CONNEXION`, `ROLE_CONNEXION_RESEAU` (la requête vers `connexion` n'obtient aucune réponse : origine de l'aperçu hors `ORIGINES_AUTORISEES`, ni PIN ni compte en cause).
- Critère de renvoi d'une page interdite (`evaluerRenvoi`, éprouvé sans navigateur, mutant « garde retirée sur Paye » inclus) : l'URL finale
  porte `garde=gestion`, ou l'on est sur l'Accueil avec `#nexus-message-garde` (l'Accueil retire le paramètre) ; la page interdite n'est plus
  affichée (chemin, titre) ; aucune requête Supabase propre à la page (noms de table ou de fonction seulement, hors celles des pages communes)
  n'est partie avant le renvoi. Limite connue : une table aussi lue par les pages communes est masquée par la base de comparaison.
  Dates-Courtes-v1 reste interdite aux employés (`nexusRequireGestion`, ligne 697) ; le relevé employé est `NEXUS-Dates-Courtes-Releve-v1.html`
  (`nexusRequireAuth` seul). Un renvoi vers la prise de poste est une ligne « info : prise de poste requise », ni verte ni rouge.
- Secrets existants `NEXUS_TEST_MANAGER_PIN`, `NEXUS_TEST_CREATEUR_PIN`, `NEXUS_TEST_EMPLOYEE_A_PIN`, `NEXUS_TEST_EMPLOYEE_B_PIN`.
  Sans PIN ou sans `--base` : le rôle est « SAUTÉ », jamais vert. Aucun nouveau secret.
- **Gérant** : compte « Gérant Test », secret `NEXUS_TEST_GERANT_PIN`, lecture seule ; il ouvre aussi `NEXUS-Import-Remplacement-v1.html` (jamais de clic sur « Remplacer »), refusée aux employés. Le manager y a le même droit pour sa station (migration 20261202120000) ; le banc le constate déjà par la garde de gestion.
- Les pages attendues du Créateur sont une hypothèse prudente (pages communes + Cockpit-v2), à ajuster après une première exécution réelle.
- Les parcours sont joués au volet 1, depuis l'arbre construit servi sur `http://127.0.0.1:4173`, contre la connexion de Test. **Les parcours prouvent le code du commit ; le volet 2 prouve que l'aperçu sert ce commit.** Si l'origine n'est pas dans `ORIGINES_AUTORISEES`, la sonde rend 403 : VERT PARTIEL.

## Aperçu du commit
- Forme réelle : `https://<identifiant de déploiement Cloudflare, 8 hexa>.nexus-test-ddf.pages.dev`. **Ce préfixe n'est pas le SHA** (mesuré sur #455 : SHA f85dd8a, préfixe 55398858) ; l'hypothèse « SHA » de la première version était fausse.
  Le workflow lit l'URL dans le check « Cloudflare Pages » du commit (permission `checks: read`) ; le domaine `nexus-test-ddf.pages.dev` est écrit en dur dans le workflow (valeur publique, aucune variable de dépôt).
  Le banc attend 10 minutes au plus que l'aperçu réponde et que `nexus-build.js` porte le SHA testé ; au-delà : ROUGE « aperçu indisponible », jamais « SAUTÉ ».
- Verdict : tant qu'un parcours est SAUTÉ, le banc écrit « VERT PARTIEL : n parcours non exécutés », jamais « VERT » seul.

## Ce qui n'est PAS couvert
- Sans session, 66 pages sur 80 redirigent vers la connexion : on y vérifie la redirection, pas le contenu.
- Aucune lecture Production.

## Sonde d'origine (avant les parcours)

Avant de jouer les 4 parcours, le banc envoie un `OPTIONS` à la fonction `connexion` avec l'origine de l'aperçu. Si la réponse est **403**, l'origine n'est pas dans `ORIGINES_AUTORISEES` de Test : les 4 parcours sont « NON EXÉCUTÉ : origine non autorisée » et le verdict est **VERT PARTIEL**. Jamais vert seul (rien n'a été éprouvé), jamais rouge pour des droits (ce n'est pas un défaut du code). Toute autre réponse (ou aucune) laisse les parcours se jouer : un échec réseau reste classé `ROLE_CONNEXION_RESEAU`.

## Diagnostic des requêtes (lot BANC-GERANT-TEMPO-V1)

`suivi-requetes.js` observe chaque visite d'un parcours sans rien changer à l'attente, au délai ni aux pages visitées. Pour NEXUS-Tempo-v1.html (tous les rôles, pour comparer Gérant et Manager dans le même run) et pour toute visite qui laisse des requêtes en attente ou qui est abandonnée, le journal du banc porte une ligne `diagnostic requêtes …` : requêtes lancées, terminées, en échec, en attente, durée de la visite, puis chaque requête en attente (méthode, hôte + chemin, type, ancienneté, statut éventuel). Jamais de paramètre d'URL, d'en-tête, de corps, de jeton ni de PIN.

## Colonnes inconnues sur `sites` (code `SITES_COLONNE_INCONNUE`)

`colonnes-sites.js` écoute les requêtes du navigateur vers `*.supabase.co/rest/v1/sites` et rougit le banc dès qu'une colonne absente du schéma est nommée (select, order, filtres, `or`/`and`, `on_conflict`, `columns`, clés d'un corps POST/PATCH/PUT). Le détail suit PostgREST : `42703 column sites.X does not exist (où)`. Le schéma vient de `outils/schema-sites.js`, reconstruit depuis les migrations : aucune seconde liste. Les ressources embarquées (`rel(...)`), les autres tables et les rpc ne sont pas jugés. Le journal ne garde que le nom de colonne et la page, jamais une valeur, un en-tête ou un hôte.
