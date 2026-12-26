# Fiche de conception : refonte du Journal

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION (section 7, fiche de conception ; sections 3, 12.3, 12.4, 12.6 et 12.10 citées plus bas).
Page concernée : `NEXUS-Journal-v1.html` (372 lignes, lue sur `origin/production` au commit `056209e6`).
Statut : décisions de Guardian intégrées (revue 8094440777 et mesures sur Test 8094446704, 26/12/2026). Aucun code de page n'est écrit. Cette fiche est suivie d'une maquette (autre PR).

## 0. Ce que cette fiche ne fait pas

- Elle ne change ni les six sources, ni le sens des événements, ni l'écriture du Brief ou du Centre d'intelligence dans `journal_decisions`.
- Elle ne répond pas à la question des politiques RLS (quelles politiques protègent chacune des six tables, un simple employé peut-il les lire par un autre chemin). Cette question est confiée à l'agent des données. RLS : voir l'annexe de l'agent des données.
- Elle ne touche à aucune base. Les seules lectures faites ici sont des lectures de fichiers du dépôt.

## 1. Les six sources, telles que la page les lit aujourd'hui

| Source | Table | Filtre de jour | Ligne |
| --- | --- | --- | --- |
| Décisions | `journal_decisions` | `.eq('date', AUJOURD_ISO)` | 157 |
| Missions | `mission_completions` | `.eq('date', AUJOURD_ISO)` | 151 |
| Pointages | `pointages` | `.eq('date', AUJOURD_ISO)` | 167 |
| Écarts de caisse justifiés | `audits_caisse` | `commentaire_le` entre deux bornes sans fuseau | 190 à 191 |
| Rappels faits | `rappels` | `fait_le` entre deux bornes sans fuseau | 200 à 201 |
| Équipe (noms seulement) | `employees` | `actif = true` | 135 |

Les signaux traités (caisse et rappels) forment une seule rubrique, « Signaux traités ». Cela fait quatre catégories visibles : Décisions, Missions, Pointages, Signaux traités.

## 2. Vérification des sept constats de Guardian

Chaque constat a été relu dans le fichier. « Exact » veut dire que la ligne dit bien ce que le constat affirme.

### 2.1 Jour calculé en UTC. Exact.

- `NEXUS-Journal-v1.html:131` : `const AUJOURD_ISO = new Date().toISOString().slice(0,10);`. `toISOString` rend toujours l'heure UTC. Le jour affiché bascule donc au lendemain à 20 h en Martinique (UTC moins 4), alors que la station n'a pas fini sa journée.
- Les lignes 186 et 196 recalculent « demain » de la même façon (`Date.now() + 86400000`, puis `toISOString`).
- Les bornes des lignes 190, 191, 200 et 201 sont des chaînes `AAAA-MM-JJT00:00:00` sans décalage. Pour une colonne `timestamptz`, la base les lit en UTC (si le fuseau de session est UTC, ce que je n'ai pas vérifié). Une justification faite à 21 h locale tombe donc dans le jour suivant.
- La bonne source existe déjà : `nexus-auth.js:1020` (`nexusFuseauSite`, lit `sites.timezone`), `nexus-auth.js:997` (`nexusJourDansFuseau`) et `nexus-auth.js:1061` (`nexusDecalerJour`). `NEXUS-Cockpit-v2.html` s'en sert pour la porte d'arrivée.
- Ce qui manque : aucune fonction partagée ne fabrique les bornes d'un jour de station pour une colonne `timestamptz`. `nexusJourDansFuseau` rend un jour, pas deux instants.

Décision proposée :
- Le jour de la station vient de `nexusAujourdhuiStation(siteId)`. S'il rend `null`, la page ne devine pas (même règle que la porte d'arrivée) : état « Non disponible », avec le motif écrit « Le fuseau de la station est introuvable ».
- Une petite fonction pure `bornesJourStation(jourISO, fuseau)` rend deux instants UTC (début inclus, fin exclue) en ISO avec `Z`. Elle est calculée avec `Intl`, sans décalage écrit en dur, donc valable pour tout fuseau et tout site. Elle vit dans un petit module à part (`nexus-journal-jour.js`) pour être éprouvée seule.
- Épreuve : un site de fuseau `America/Martinique` à 23 h locale rend le jour local, pas le jour UTC ; un site `Europe/Paris` en changement d'heure rend un jour de 23 ou 25 heures ; mutant « retour à `toISOString().slice(0,10)` ».
- Rien de propre à la Martinique n'est écrit dans le code.

### 2.2 Créateur refusé. Exact.

- `NEXUS-Journal-v1.html:360` : `nexusRequireGestion(employee)` sans option. Le message de la ligne 361 (`locked`) dit « Cet écran est réservé aux managers » (mais la garde redirige avant, voir ci-dessous).
- `nexus-auth.js:505` à `nexus-auth.js:510` : sans `{ createur: true }`, seul `nexusEstManager` passe. Le créateur est renvoyé à l'Accueil. La ligne 361 est donc en pratique inatteignable : `nexusRequireGestion` redirige déjà (`window.location.replace`). Le message en dur est mort, il sera retiré.
- Le mécanisme utilisé par les autres pages de création est le même partout : `nexusRequireGestion(employee, { createur: true })`. Exemples lus : `NEXUS-Cockpit-v2.html:2632`, `NEXUS-Achats-v1.html:1567`, `NEXUS-Boite-Reception-v1.html:174`, `NEXUS-Comptes-Clients-v1.html:231`.
- Le site vu par le créateur : `nexus-auth.js:122` remplace `employee.site_id` par le site consulté (`localStorage nexus_site_consulte_createur`) et pose `consultation_externe`. Ce site est choisi dans `NEXUS-Admin-Sites-v1.html:433` et 444, et seulement quand `sites.acces_createur_autorise` est vrai (`NEXUS-Admin-Sites-v1.html:428` et 439). La page n'a donc rien à lire elle-même : elle reçoit déjà le bon `site_id`.

Décision proposée : `nexusRequireGestion(employee, { createur: true })`, comme le Cockpit. Aucun droit serveur nouveau. Deux précisions :
- La garde est un affichage, pas un droit (commentaire de `nexus-auth.js:497`). Ce que le créateur peut réellement lire est décidé par la RLS. Renvoi : annexe de l'agent des données.
- Le créateur en consultation externe n'écrit rien dans le Journal (la page est en lecture seule, aucun changement).

### 2.3 Site actuel et garde de site. Partiellement exact.

- Exact : `NEXUS-Journal-v1.html:364` : `SITE_ACTUEL = employee.site_id;` après la garde, comme le Cockpit.
- Exact : `chargerDecisionsDuJour` (lignes 156 à 160) n'appelle pas `NexusSiteRequis.exiger`, alors que les trois voisines le font (lignes 134, 146, 166). `chargerCaisseJustifieeDuJour` (185) et `chargerRappelsFaitsDuJour` (195) ne l'appellent pas non plus.
- Nuance : `.eq('site', undefined)` ne lirait pas toute la table, mais une lecture sans station ne doit pas partir. La garde est la règle de la page (`nexus-site-requis.js:11`).

Décision proposée : un seul point d'entrée `exiger` posé une fois au début du chargement, plus un appel dans chacune des six fonctions de lecture. Épreuve : chaque fonction de lecture, appelée sans site, lève l'erreur ; mutant « garde retirée d'une fonction ».

### 2.4 Équipe : comptes inactifs inconnus. Exact.

- `NEXUS-Journal-v1.html:135` : `.eq('actif', true)`. Un employé désactivé depuis a pourtant pointé ou terminé des missions ce jour-là ; la carte dit « Employé » (lignes 248 et 254).
- Le Journal est un registre. Un fait ne perd pas son auteur parce que le compte a été fermé après.

Décision proposée :
- Lire aussi les comptes inactifs, pour les noms seulement. Colonnes lues : `id, nom, actif`.
- Les inactifs ne comptent pas dans l'équipe. La synthèse n'a plus de chiffre « employés actifs » (voir 3) : les inactifs n'entrent donc dans aucun compte.
- Décision de Guardian (Q5) : un compte n'est jamais supprimé, seulement désactivé. Un compte inactif s'affiche avec son nom suivi de « (compte désactivé) » en texte discret. « Compte inconnu » n'apparaît que si aucune ligne `employees` ne correspond à l'identifiant. Jamais « Employé supprimé ». Épreuve avec mutant sur ces deux libellés.
- Limite : la fiche ne sait pas si la RLS laisse lire les comptes inactifs. À confirmer par l'agent des données.

### 2.5 Titre de mission non échappé. Exact, et un second oubli.

- `NEXUS-Journal-v1.html:247` : `<b>${m.titre}</b>` sans `echapperHtml`.
- Même défaut :
  - `NEXUS-Journal-v1.html:231` et 232 : `d.article` (décisions).
  - `NEXUS-Journal-v1.html:234` : `d.recommandation` (texte libre, sert de `meta` et part ensuite dans le HTML de la chronologie (ligne 354, `e.meta`)).
  - `NEXUS-Journal-v1.html:243` : `m.photo_url` placé dans un attribut `href` sans contrôle (une adresse `javascript:` serait suivie).
  - `NEXUS-Journal-v1.html:282` : `c.date` et `c.quart`.
  - `NEXUS-Journal-v1.html:265` : `nom` d'employé et `p.type` insérés sans échappement.
- Ce qui est déjà échappé : `p.anomalie_signalee` (262), `c.commentaire` (283), `r.texte` (293).

Décision proposée : une seule porte. Toute chaîne venue de la base passe par `echapperHtml` au moment où l'événement est construit, jamais à l'affichage ; `photo_url` n'est suivi que s'il commence par `https://`. Épreuve : pour chacune des six sources, un enregistrement fictif contenant `<img onerror=...>` ne produit aucun élément dans le DOM de l'épreuve (mutant : un champ non échappé par catégorie).

### 2.6 « Historique » avec le seul jour courant. Exact.

- Le sous-titre de la page parle de mémoire et d'historique (pied de page, ligne 127 : « Mémoire, historique et traçabilité »). Chaque requête est bornée au jour courant (lignes 151, 157, 167, 190 à 191, 200 à 201). Il n'y a aucun moyen de voir hier.

Décision : navigation par jour, une seule ligne, « ‹ date › », avec « Aujourd'hui » par défaut.
- Une ligne à 320 px : la date prend la place restante (`flex:1; min-width:0`), les deux flèches font 44 px (leçon de #716 sur le contrôle de date). Sous 360 px, la date prend sa forme courte (« Sam. 26 déc. ») et « Aujourd'hui » passe sous la date ou en puce séparée (revue 8094440777, point 2).
- Flèche « › » désactivée sur le jour courant de la station (jamais de demain).
- Limite de recul : 90 jours, voir 2.6.1.

#### 2.6.1 Limite d'écran de 90 jours, et rétention

Décision de Guardian (Q2) : 90 jours de navigation, présentés comme une limite d'écran, pas comme une rétention. À la limite, le texte est « Le Journal remonte jusqu'au JJ/MM. » (la date réelle de la limite, par exemple « Le Journal remonte jusqu'au 28/09. »). La valeur 90 est écrite une fois dans un module, pas dans la page. La rétention réelle des tables est mesurée par Guardian ; elle ne bloque pas ce lot.

Ce que je sais :
- Le dépôt ne contient aucune purge des six tables (recherche dans `supabase/migrations/*.sql`).
- Mesure de Guardian sur Test (8094446704) : `cron.job` ne contient aucune tâche qui touche ces six tables. Aucune purge. Production reste à mesurer.
- La limite de 90 jours n'est donc pas dictée par les données, mais par le coût de lecture (six requêtes par jour affiché) et la lisibilité.

### 2.7 Charte : ancien gabarit, emoji, icône ancienne. Exact.

- Ancien gabarit : `NEXUS-Journal-v1.html:40` (`.phone`, 460 px max, bordures latérales) et `:29` (palette locale `--bg`, `--panel`, etc., pas `--t-*`).
- Emoji dans les filtres : `NEXUS-Journal-v1.html:215` (`🥇 ✓ ⏱ 📋`) et le tableau `TYPE_PAR_FILTRE` qui reprend les mêmes libellés ; appareil photo `📷` ligne 243 ; « 🗒 » dans le bandeau ligne 119.
- Icône : `NEXUS-Journal-v1.html:110` charge `assets/icons/icon-journal-nexus.png`. L'icône du kit v2 existe : `assets/icones/v2/mod-journal/mod-journal@1x.webp`, `@2x`, `@3x` (aussi `mod-journal.svg`, `mod-journal-24.png`). Elle est déjà utilisée dans l'accueil (`NEXUS-App-v1.html:1505`). Rien à demander au gérant pour l'icône.
- Pas de `nexus-entete.css` ici (voir 12.6) ni de `nexus-theme.js`, donc pas de mode Jour.

Décision proposée : le canevas A à E de Tempo (`NEXUS-Tempo-v2.html`), jetons `--t-*`, Plex Sans et Plex Mono, titre au traitement partagé de `nexus-entete.css` (12.6 : Manrope 500, aucune surcharge locale). Détail en 4. Aucun emoji : les catégories se distinguent par un mot, pas par un pictogramme.

## 3. Un calcul, une seule voix (12.4)

- Les quatre chiffres de la synthèse sont des comptages d'événements (nombre de décisions, de missions, de pointages, de signaux traités du jour). Aucun n'est un montant calculé.
- Ces comptages ne sont recalculés nulle part ailleurs : j'ai cherché « Valeur décidée », « Missions faites » et « Employés actifs » dans les pages et modules du dépôt. Les trois libellés n'existent que dans `NEXUS-Journal-v1.html`. Il n'y a donc aucun compteur existant à réutiliser, ni dans Résultats équipe ni ailleurs (Résultats équipe lit `mission_completions`, `NEXUS-Resultats-Equipe-v1.html:134`, mais pour les points, pas pour un compteur du jour).
- La page ne contient aucune formule : les comptages sont la longueur des listes déjà chargées, calculés au même endroit que les événements. Épreuve de l'absence de formule locale avec un mutant (même schéma que 12.4).
- Écarté de la synthèse : « Valeur décidée » (somme de `impact_eur`, `NEXUS-Journal-v1.html:304`). C'est la somme d'impacts estimés de décisions ; la mettre à côté de comptages de faits, c'est mélanger des catégories. Décision de Guardian (Q3) : retirée de la synthèse. Sur chaque décision, la valeur s'affiche avec son unité et le mot « estimé » : « +120 € estimés », parce que `impact_eur` est un impact estimé. Une baisse ne porte pas de « + » (règle R2-BAISSE de `NEXUS-Journal-v1.html:237`). Épreuve avec mutant : valeur sans « estimé ».
- Écarté : tout total qui additionnerait décisions, missions, pointages et signaux.

## 4. La fiche en onze points

1. Utilisateur cible : gérant, manager et créateur (avec `{ createur: true }`). Un employé simple n'y entre pas (la garde redirige).
2. Besoin principal : savoir ce qui s'est réellement passé à la station un jour donné, fait par fait, sans interprétation.
3. Trois informations à comprendre en premier : le jour affiché, le nombre de faits par catégorie, le dernier fait enregistré.
4. Actions possibles : changer de jour (jour précédent, jour suivant, aujourd'hui), filtrer par catégorie (un rectangle), ouvrir la photo d'une mission quand il y en a une. Aucune écriture.
5. Canevas : Tempo A à E.
   - A : identité (icône `mod-journal`, titre « Journal », sous-titre « Ce qui s'est passé à la station », date en clair, station).
   - B : synthèse du jour = cinq rectangles avec leur chiffre (« Tout 10 », « Décisions 2 », « Missions 2 », « Pointages 4 », « Signaux traités 2 »), une seule commande qui est aussi le filtre (retour du gérant, 8095804927 : des rectangles bien rangés, pas des puces de largeurs inégales). Grille à colonnes égales (`repeat(2,minmax(0,1fr))`) : à 390 et 320, « Tout » sur toute la largeur, puis 2 x 2 (Décisions, Missions, Pointages, Signaux traités) ; à 1280, une seule rangée de cinq colonnes égales (`repeat(5,minmax(0,1fr))`). Chaque rectangle : coins de 12 px, hauteur minimale 56 px (cible de 44 px conservée), libellé en haut à gauche, chiffre en Plex Mono dessous. Lecture choisie : le chiffre dessous laisse au libellé toute la largeur de la case, sur deux lignes si besoin (« Signaux traités » n'est jamais coupé), et aligne les chiffres à gauche d'une case à l'autre. Chaque rectangle est un bouton à état (`aria-pressed`) ; l'actif a un fond teinté et une bordure accentuée, en Jour comme en Nuit. Une catégorie en erreur affiche « Indisponible » dans son propre rectangle. Chaque chiffre de catégorie est le nombre de faits listés de cette catégorie ; « Tout » est le nombre de faits listés ; aucun total n'additionne des catégories ailleurs. Rayon : la charte donne 12 px pour une carte (`NEXUS-REFERENTIEL-CONCEPTION.md:119`) et Tempo l'écrit en dur (`NEXUS-Tempo-v2.html:133`) ; il n'existe aucun jeton de rayon, la valeur est donc écrite 12 px.
   - C : Conseiller, écarté (le Journal n'analyse rien et ne juge rien ; un Conseiller le contredirait).
   - D : la navigation par jour (« ‹ date › », forme courte sous 360 px, libellé relatif sous la date). Le filtre n'est plus un second bloc : ce sont les rectangles du bloc B.
   - E : chronologie, avec la phrase « Le Journal n'analyse rien et ne juge rien » en aide discrète (pas de bandeau).
6. Composants réutilisés : `nexus-entete.css` (en-tête), `nexus-icones.js` (icône `mod-journal`), `nexus-banniere-station.js` (bannière, voir 5), `nexus-badge-etat.js` seulement si un état de donnée s'affiche (voir 7), `nexusAujourdhuiStation` et `nexusDecalerJour` (`nexus-auth.js`), `NexusSiteRequis` (`nexus-site-requis.js`).
7. Réservé aux détails : la note de source (aujourd'hui la ligne 322 et son texte sur la migration Pointage du 15/07/2026, qui est un historique de chantier et ne concerne plus le gérant, à retirer), les valeurs de décision, le commentaire d'un écart de caisse.
8. Premier écran à 375 par 812 et 1280 par 800 : la date, les cinq rectangles, puis la chronologie. Estimation de la hauteur occupée avant la première ligne de la chronologie, **calculée sur la feuille de style de la maquette, pas mesurée sur un rendu** : bandeau 130 px à 390 (ratio 3 pour 1) et 112 px à 320 (hauteur minimale), plus 25 px à 320 pour le sous-titre sous le bandeau ; ligne de station 26 px ; marge haute 8 px ; navigation 44 px ; libellé relatif 17 px ; rectangles : « Tout » 59 px (marges de 8 px, libellé de 17 px, chiffre de 24 px, donc au-dessus du minimum de 56), puis deux rangées 2 x 2 de 59 px, avec 8 px d'écart : 193 px, plus 4 px de marge, soit environ 197 px ; ligne « Du plus récent au plus ancien » 17 px ; espacements de 10 px entre blocs. Si « Signaux traités » passe sur deux lignes dans sa case à 320 (largeur de case d'environ 140 px, texte estimé à 105 px sur 114 disponibles, donc probablement une seule ligne), la seconde rangée passe à 76 px (environ 214 px au total pour les rectangles). Résultat : la première ligne de la chronologie commence vers 492 px à 390 et vers 499 px à 320 (516 px dans le cas à deux lignes), sur 812 px de hauteur d'écran. Les largeurs de texte sont estimées, pas mesurées. À vérifier sur la capture de Guardian.
9. États : voir 7.
10. Exceptions à la charte : aucune demandée. Le titre garde Manrope 500 (12.6).
11. Maquette : PR séparée (`docs/conception/maquettes/journal-refonte-<date>.html`).

## 5. Bannière

- Fichiers fournis par le gérant (branche `claude/asset-bandeau-journal`, tête `534a064169f1b89d42f2109c08bc8f5e1cf50075`, relue : six fichiers sous `assets/journal/`, rien d'autre dans la différence avec `production`) : `journal-banniere-{jour,nuit}-{800,1200,1600}.webp`, ratio 3 pour 1. Le sujet est dans la moitié droite, la moitié gauche est un fond uni : le titre se pose à gauche, comme sur Contrôle inventaire. Ces fichiers ne sont pas sur `production` tant que la branche n'est pas fusionnée ; le code de la page ne doit donc pas être mis en ligne avant elle.
- Mécanisme de Contrôle inventaire, relu : c'est `nexus-banniere-station.js`, appelé par `NEXUS-Inventaire-v1.html:1444` (`NexusBanniereStation.html(site, { photos: { jour, nuit }, alt })`, script chargé ligne 17). Il n'y a pas d'autre mécanisme. Mais cet appel passe par la branche `photos` (`nexus-banniere-station.js:98` à `103`) : UNE image par thème, balise `<img src=... width="1600" height="533">`, sans `srcset`. Le `srcset` 800, 1200 et 1600 existe seulement dans la branche de l'Accueil (`nexus-banniere-station.js:104` à `110`, fonction `srcsetDe` ligne 21), qui impose les photos de l'Accueil (`base()`, ligne 18).
- Conséquence, décision de Guardian (8094681492) : le Journal prend UNE image de 1600 px par thème, comme Contrôle inventaire. Le `srcset` n'est pas ajouté et le module partagé (Accueil, Paye, Inventaire) n'est pas étendu. Les images de 800 et 1200 px fournies par le gérant restent dans le dépôt sans être servies par le Journal.
- Repli propre quand l'image ne charge pas (fichier absent ou réseau) : `onerror` retire déjà le bloc de bannière (`nexus-banniere-station.js:102` à `103`). L'en-tête garde sa hauteur de contenu ; rien ne s'affiche de cassé. Épreuve : image absente, l'en-tête reste lisible, aucun lien d'image brisé dans le DOM.
- Attention multisite : `siteAvecBanniere` (`nexus-banniere-station.js:29` à `31`) n'accepte que la liste `SITES_BANNIERE_VITO` (ligne 10, un seul site) et le site de Test avec `?apercu_banniere=1`. Le Journal d'un autre site s'affiche donc sans bandeau, avec l'en-tête de repli. C'est le comportement de Contrôle inventaire aujourd'hui ; l'ouverture à tous les sites est un lot futur noté dans ce module (lignes 6 à 9).

## 6. Ordre de la chronologie

Aujourd'hui : du plus récent au plus ancien (`NEXUS-Journal-v1.html:299`, tri décroissant sur `heure`).

Décision de Guardian (Q1) : un seul ordre, le plus récent en haut, tous les jours, y compris un jour passé. Deux ordres seraient une règle de plus à apprendre. L'ordre reste dit en une ligne sous le titre de la chronologie (« Du plus récent au plus ancien »).

Limites du tri actuel à corriger :
- Le tri compare des chaînes `HH:MM`. Les signaux traités (caisse, rappels) reçoivent une heure locale de l'appareil (`toLocaleTimeString`, lignes 279 et 290), alors que pointages et missions portent une heure de la base. Selon l'appareil, l'heure d'un signal peut dériver de celle de la station. Proposition : l'heure d'un signal est écrite dans le fuseau de la station (`Intl` avec `sites.timezone`), comme le jour.
- Égalité d'heure : tri stable, à égalité l'ordre de lecture des sources reste le même (décisions, missions, pointages, signaux).

## 7. États (12.3)

| Situation | Ce que la page dit |
| --- | --- |
| Chargement | « Chargement du Journal du jour », sans chiffre ni zéro tant que rien n'est revenu. |
| Aucune donnée, jour sans fait | Par catégorie : « Aucune décision enregistrée ce jour », « Aucune mission terminée ce jour », « Aucun pointage enregistré ce jour », « Aucun signal traité ce jour ». Pour un jour entier sans fait : « Aucun fait enregistré ce jour ». |
| Erreur de lecture d'une source | Aujourd'hui la page avale l'erreur (`console.error` puis `return []`, lignes 136, 152, 158, 168, 192, 202) : la page affichera « Aucun pointage » alors que la lecture a échoué. C'est un zéro faux. Décision : une source qui échoue affiche « Source indisponible » dans sa catégorie (dans son rectangle, « Indisponible », et dans la chronologie), jamais « aucun ». Le message dit de recharger la page, et les autres catégories restent affichées. |
| Fuseau introuvable | « Non disponible : le fuseau de la station est introuvable ». Aucune requête de jour n'est envoyée. |
| Donnée non fiable | Une heure absente est écrite « Heure inconnue » et classée en fin de liste, jamais « 00:00 ». |
| Accès refusé | La garde redirige vers l'Accueil avec son message (`nexus-auth.js:528`). |

`nexus-badge-etat.js` n'est utile que si une pastille d'état de donnée apparaît ; la proposition ci-dessus n'en met que pour « Non disponible ». Si Guardian préfère un simple texte, le module n'est pas chargé.

## 8. Épreuves prévues (12.10 : chaque épreuve de garde porte au moins un mutant)

- Jour et bornes dans le fuseau de la station, pas en UTC (mutant : retour à `toISOString`).
- Créateur admis (mutant : garde sans l'option).
- `exiger` dans les six lectures (mutant : une lecture sans garde).
- Équipe : inactifs lus pour les noms et non comptés (mutant : filtre `actif` remis).
- Échappement de chaque champ venu de la base, six sources (mutant : un champ non échappé).
- Navigation par jour : bornes à 90 jours, pas de jour futur (mutant : flèche suivante active sur aujourd'hui).
- Aucun emoji, aucun gabarit `.phone`, aucune couleur codée en dur hors `--t-*` (mutant : un emoji réintroduit).
- Une ligne à 320 px : rectangles de la date et des deux flèches sur la même ligne, flèches de 44 px, date sans débordement (épreuve de géométrie dans un faux DOM ; je n'ai pas de navigateur, la mesure réelle est celle de Guardian).
- Aucune formule locale de comptage (12.4).
- Maquette : épreuve séparée dans la PR de la maquette.

## 9. Ce que je n'ai pas vu

- L'affichage réel de la page, à aucune largeur. Je n'ai pas de navigateur ; les captures sont celles de Guardian.
- La base : fuseau réel des sites, contenu des tables, rétention hors dépôt, droits RLS.
- Le fuseau de session de la base pour les colonnes `timestamptz` (utilisé seulement pour dire que le constat 2.1 est plausible, pas prouvé).

## 10. Décisions prises (revue de Guardian 8094440777)

- Q1. Un seul ordre, le plus récent en haut, tous les jours.
- Q2. 90 jours de navigation, limite d'écran et non rétention ; à la limite « Le Journal remonte jusqu'au JJ/MM. » ; rétention réelle mesurée par Guardian, sans bloquer le lot.
- Q3. « Valeur décidée » retirée de la synthèse ; sur chaque décision, valeur avec unité et le mot « estimé » (« +120 € estimés »).
- Q4. Acceptée (revue 8094681492) : même mécanisme que Contrôle inventaire, `nexus-banniere-station.js`, branche `photos`, UNE image de 1600 px par thème, sans `srcset` (voir section 5) ; le module partagé n'est pas étendu. Multisite : `siteAvecBanniere` limite le bandeau au site pilote ; le Journal suivra le lot E (bandeaux par enseigne) déjà prévu, et d'ici là les autres sites ont le repli sans image.
- Q5. Compte désactivé : nom suivi de « (compte désactivé) » en texte discret ; « Compte inconnu » seulement sans ligne `employees` ; jamais « Employé supprimé ».
- Constats retenus : une source en erreur affiche « Source indisponible » dans sa catégorie ; l'échappement porte sur tous les champs cités en 2.5 ; l'heure d'un signal traité est celle de la station.

## 11. Constats de Guardian sur Test (8094446704, projet de Test, catalogue système, aucune donnée lue)

- `TimeZone` de session = UTC : des bornes sans décalage sont lues en UTC. Le constat 2.1 est confirmé.
- `journal_decisions.date` et `journal_decisions.heure` sont de type `text`. `pointages.date` et `mission_completions.date` sont `date`. `rappels.fait_le` et `audits_caisse.commentaire_le` sont `timestamptz`. Conséquence pour la page : le jour envoyé à `journal_decisions` est une chaîne `AAAA-MM-JJ` du jour de la station, et son tri par heure compare des chaînes ; le format exact de `heure` dans cette table n'est pas vérifié ici.
- `cron.job` : aucune tâche ne touche ces six tables. Aucune purge.
- Politiques SELECT conformes à l'annexe. Point (b) RLS : un employé simple peut lire `journal_decisions` et `rappels` de son site par l'API. Cela va au gérant comme dette de sécurité séparée, hors de ce lot, que la refonte de la page ne corrige pas (la garde de la page n'est pas un droit, voir 2.2).
- Privilèges `anon` : `select` et `truncate` vrais sur les six tables. Dette d'hygiène pour le lot S, hors de ce lot.
- Restent à mesurer par Guardian : essais en rôle et fonctions DEFINER qui rendent des lignes de ces tables.

## 12. Survol et focus des rectangles et des lignes (retour du gérant, 8096560660)

Demande du gérant : « le passage de la souris comme la page Pulse ». Source de vérité : les cartes de `NEXUS-App-v1.html` (`.intention-card`, `.outil-card`, `.outil-quart-card`). Aucun nouvel effet n'est créé.

Règles reprises, relues sur `origin/production` (les numéros sont ceux de la première ligne de chaque règle) :
- Base : `position:relative; cursor:pointer` et transitions de 160 ms `ease-out` sur `transform`, `box-shadow`, `border-color`, `background-color` : `NEXUS-App-v1.html:573`.
- Survol, sous `@media (hover:hover)` : `transform:translateY(-3px)`, `border-color:rgba(var(--cyan-rgb),0.55)`, `box-shadow:0 10px 24px rgba(var(--shadow-rgb),0.35), inset 0 0 0 1px rgba(var(--cyan-rgb),0.25)`, fond `color-mix(in srgb, var(--text) 4%, var(--panel))` : `NEXUS-App-v1.html:585`.
- Focus clavier : même rendu plus `outline:2px solid var(--cyan); outline-offset:3px` : `NEXUS-App-v1.html:597`.
- Thème Jour : ombre `0 8px 18px rgba(var(--shadow-rgb),0.14)` avec le même liseré, fond `color-mix(in srgb, var(--cyan) 6%, var(--panel))` : `NEXUS-App-v1.html:614` (focus) et `:619` (survol).
- Mouvement réduit : transitions ramenées à 0 ms sur bordure, ombre et fond, `transform:none` au survol et au focus : `NEXUS-App-v1.html:628`.

Ce que je n'ai pas repris : la flèche `::after`, l'agrandissement de l'icône, la couleur du titre et l'état `:active` (pression), qui sont propres aux cartes de l'accueil. L'état `:active` de Pulse (retour à plat et réduction à 98,5 %) n'est pas reproduit : le gérant n'en a pas parlé et il ajouterait un mouvement sur le rectangle actif. À confirmer par Guardian si on le veut.

Règles propres au Journal :
- Le rectangle actif (`aria-pressed="true"`) garde son fond teinté et ne bouge pas au survol ni au focus : il est exclu par `:not([aria-pressed="true"])` de toutes les règles de translation, de fond, de bordure et d'ombre. Le contour de focus clavier reste visible sur lui.
- Au toucher aucun effet collant : le survol n'existe que sous `hover:hover`, comme Pulse.
- Lignes de la chronologie : survol plus léger, fond `color-mix(in srgb, var(--text) 4%, var(--panel))` seul, sans translation ni ombre, sous `hover:hover`, avec la même transition de fond de 160 ms. Pourquoi : une liste de dix lignes qui bougeraient fatiguerait l'œil, et les lignes ne sont pas cliquables. Si une ligne devient un lien, elle prendra le survol complet des rectangles.

Jetons et classes partagées :
- Il n'existe aucune classe ou feuille de style partagée pour ce survol : les règles ci-dessus sont locales à `NEXUS-App-v1.html` (aucune occurrence de `outil-card` dans un `.css` ou un `.js` de `production`, seulement dans une épreuve). La règle 12.4 s'applique alors à la maquette : un seul bloc de règles, avec les mêmes déclarations que Pulse.
- Jetons de Pulse trouvés : `--panel` (`NEXUS-App-v1.html:28`), `--text` (`:29`), `--cyan`, `--cyan-rgb` (`:36`), `--shadow-rgb` (`:37`) en thème sombre ; pour le thème Jour, `nexus-theme.js:54` (`--cyan-rgb` 11,114,133) et `:60` (`--shadow-rgb` 15,23,42). Ces jetons sont définis page par page, pas dans un fichier partagé.
- La maquette n'a que la famille Tempo `--t-*`. Je ramène ces jetons dans le bloc de variables de chaque thème, sans valeur inventée : `--text`, `--panel` et `--cyan` pointent vers `--t-text`, `--t-panel` et `--t-cyan` ; `--cyan-rgb` vaut 36,216,227 en Nuit (le `#24D8E3` de `--t-cyan`, déjà utilisé comme `--cyan-rgb` par `NEXUS-Cockpit-v2.html:49` et `NEXUS-Achats-v1.html:33`) et 11,114,133 en Jour (le `#0B7285` de `--t-cyan`, identique à `nexus-theme.js:54`) ; `--shadow-rgb` vaut 0,0,0 en Nuit et 15,23,42 en Jour (`nexus-theme.js:60`). L'épreuve vérifie ces correspondances.
- Pour la page réelle : si elle n'a pas ces jetons, elle les définira de la même façon, ou reprendra le bloc de la page Pulse.

États dans la maquette : un cadre à 1280 en Jour et un en Nuit montrent un rectangle en survol (Décisions), un en focus clavier (Pointages, avec le contour cyan) et une ligne de chronologie survolée. Ces états sont forcés par les classes `demo-survol`, `demo-focus` et `demo-ligne`. Choix : ces classes sont des sélecteurs supplémentaires de la règle du focus (et de la règle de la ligne) ; la règle du survol répète les mêmes déclarations, comme Pulse le fait entre son survol et son focus, et l'épreuve vérifie par calcul que les jeux de déclarations sont identiques entre eux et à ceux lus dans `NEXUS-App-v1.html`.

Limite : tout ceci est vérifié par lecture de la feuille de style, aucun rendu n'a été vu.

## 13. Ce que la recette de la PR 728 a établi sur le jour des faits

Le Journal range les décisions, les écarts de caisse justifiés et les rappels au jour de la station, d'après l'instant où la base les a enregistrés (`created_at`, `commentaire_le`, `fait_le`). Une décision prise à 21 h 30 heure locale reste donc au bon jour, même si elle est déjà au lendemain en UTC. C'est la seule source dont l'écrivain posait le jour UTC de l'appareil (colonne `date` de `journal_decisions`, en texte) : le Journal ne la compare plus.

Les pointages et les missions terminées sont lus par leur colonne `date`. La recette avait supposé que leurs écrivains posent le jour UTC de l'appareil, et demandé de le dire dans l'aide. La lecture du code montre le contraire : Pointage écrit le jour de la station (`jourStationDe`, `NEXUS-Pointage-v1.html:754` et `:1964`) et Missions aussi (`jourMetier()`, `NEXUS-Missions-v1.html:332`, `:1033` et `:2430`, appuyé sur `nexusJourDansFuseau`). Une mission ou un pointage de fin de soirée est donc rangé au bon jour : il n'y a pas de limite à annoncer, et l'aide de la page n'en annonce pas.

Une réserve reste, sur les lignes anciennes : un fait écrit avant que ces écrans passent au jour de la station (lot A3 du 26/11/2026, d'après le commentaire de `nexus-auth.js`) a pu recevoir le jour UTC. Je ne l'ai pas mesuré sur des données ; c'est une question pour le diagnostic du lot JOUR-STATION-ECRIVAINS, sans code.
