# Relevé des appels à un service externe (BANC-GERANT-TEMPO-V1, 03/12/2026)

Demandé par Guardian sur #409 (7392686407). Méthode : recherche dans toutes les pages `*.html` et tous les scripts `*.js` de la racine (hors épreuves, outils, supabase, docs, workflows) de chaque hôte externe, puis lecture de chaque usage. Les appels vers Supabase sont hors périmètre.

Question posée pour chacun : attendu ou non dans le flux principal de la page ? délai maximal ou non ?

## Appels de données (`fetch`)

| Appel | Où | Dans le flux principal | Délai maximal | Décision |
|---|---|---|---|---|
| `archive-api.open-meteo.com/v1/archive` | `NEXUS-Tempo-v1.html`, `recupererMeteo` | oui (`await`, avant le calcul de la météo, donc avant le rendu) | non, avant cette PR | **corrigé** : 8 s par `AbortController`, repli `null` puis « Météo indisponible » |

C'est le seul `fetch` de page vers un service tiers.

## Hôte présent dans le code mais sans appel depuis une page

| Hôte | Où | Constat |
|---|---|---|
| `data.education.gouv.fr` (calendrier scolaire) | `nexus-calendrier-site.js` (`SOURCE_URL`) | constante exportée, jamais appelée par une page ; lue par `outils/calendrier-site-cli.js` (workflow `calendrier-vacances.yml`, hors navigateur) |
| `docs.google.com` | Planning, Paye, Paramètres Station | liens construits et validés (protocole, hôte, chemin), ouverts par clic de l'utilisateur ; aucun appel automatique |
| `myfms.insite360.gilbarco.com` | `NEXUS-Carburants-Pilotage-v1.html` | constante de lien, ouverte par clic |
| `www.instagram.com`, `www.cnil.fr`, `www.nexusconseil.net`, `lucide.dev`, `schema.org` | vitrine, mentions, commentaires | liens ou métadonnées, aucun appel |

## Ressources chargées par la page (pas des appels de données)

| Ressource | Pages | Dans le flux principal | Délai | Décision |
|---|---|---|---|---|
| `cdn.jsdelivr.net/.../supabase-js@2` | 62 pages, `<script src>` synchrone | oui par nature (la page ne peut rien faire sans) | non applicable à une balise `script` | **listé, non modifié** : changer la stratégie de chargement est un lot à part |
| `cdnjs.cloudflare.com` pdf-lib, xlsx ; `cdn.jsdelivr.net` chart.js, pdfjs | 5 à 6 pages chacun, `<script src>` synchrone | oui | idem | listé, non modifié |
| `fonts.googleapis.com`, `fonts.gstatic.com` | presque toutes les pages, `<link rel="stylesheet">` | feuille de style (`display=swap`) | idem | listé, non modifié |
| ZXing (`cdn.jsdelivr.net/.../@zxing/library`) | `NEXUS-Dates-Courtes-Releve-v1.html`, `chargerZxing` | non : chargé au geste « scanner », `onerror` géré | non | listé : n'empêche pas la page de se terminer, la promesse reste en attente si le CDN se tait ; à traiter si un défaut est constaté |
| pdf-lib (`nexus-charger-pdf.js`) | pages qui produisent un PDF | non : chargé au geste, `onerror` géré | non | idem |

## Corrigé dans cette PR

Un seul appel bloquait le flux principal de la même façon : Open-Meteo. Les autres ne sont ni des appels de données ni bloquants pour le rendu initial au sens de ce défaut ; ils sont listés ci-dessus, non modifiés.

## Épreuve

`test_tempo_v1_meteo_delai_20261203.js` : extrait `recupererMeteo` de la page servie, lui donne un `fetch` qui ne répond jamais (sauf annulation) et une horloge simulée ; vérifie l'annulation au délai (≤ 8 s), le repli `null` et le texte « Météo indisponible ». Deux mutants (délai retiré, signal non transmis) laissent la page en attente : l'épreuve les voit.
