# Banc de fumée NEXUS

Lecture seule. Visite chaque page de l'arbre **construit** avec Chromium (Playwright) et rougit sur ce
qu'une page cassée laisse passer : #410 (`document.write` sous `defer`) et #448 (config absente après `defer`).

    node outils/banc-fumee/banc-fumee.js --dir <arbre construit> [--base <url>] [--sha <sha>] [--sortie <dossier>]

- Construire l'arbre : `bash outils/build-isole.sh <dossier vide>` (jamais `build.sh` sur place).
- Playwright 1.48.2 doit être résolvable (`NODE_PATH` ou module global).
- `--base` : visiter un déploiement (aperçu du commit) au lieu du serveur local.
- `reference.json` : erreurs JS connues. Une nouvelle erreur rougit ; une entrée périmée est signalée.
  `--ecrire-reference` la régénère (à relire avant de commiter).
- Sortie : 0 vert, 1 rouge, 2 plantage. Une reprise par page, puis rouge. Captures et journal console
  dans `--sortie` en cas d'échec.

Épreuves : `test_banc_fumee_statique_20261130.js` (mutants sur arbre synthétique),
`test_banc_fumee_rejeu_incidents_20261130.js --dir <arbre>` (rejoue #410 et #448 : le banc doit rougir).

## Ce qui n'est PAS couvert (et dépend du gérant)
- Parcours par rôle et pages de session après connexion : exigent les secrets `SMOKE_TEST_EMAIL_*` /
  `SMOKE_TEST_PASSWORD_*` (GERANT, RESPONSABLE, EMPLOYE, CAISSIERE). Le banc écrit « SAUTÉ », jamais vert.
  Sans session, 66 pages sur 80 redirigent vers la connexion : on y vérifie la redirection, pas le contenu.
- Aperçu Cloudflare du commit : exige `SMOKE_TEST_URL_BASE` (domaine du projet). Sans lui : « SAUTÉ ».
- Aucune lecture Production.
