# Réception carburant : décider sur une ligne à rapprocher (fiche de conception)

Fiche du 28/12/2026, demande du gérant relayée par Guardian (commentaire 8152002967 de #409). Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3.

**Cette PR ne contient que cette fiche et la maquette `docs/conception/maquettes/reception-ecart-decision-2026-12-28.html`.** Aucun code applicatif, aucune migration (aucun fichier sous `supabase/migrations/`). Le code et la migration viennent après l'inventaire, sur GO du gérant. Je n'ai exécuté aucune requête contre une base et je n'ai utilisé aucun outil Supabase, même sur Test : tout ce qui suit sur la structure vient des fichiers du dépôt. Ce que seule la base pourrait contredire est marqué DÉCLARÉ et une requête de lecture est donnée à la fin pour Guardian.

La compétence `nexus-design-experience` n'est pas disponible dans cette session. J'ai appliqué le référentiel v1.3 à la main (sections 5, 6, 7, 12.3, 12.4) et les composants réels de la page.

## 1. Ce qu'il y a aujourd'hui, et ce qui était prévu

**Le constat.** Le moteur calcule, par carburant et par visite, trois quantités (BL, compartiments, jaugeage) et propose un statut : `a_completer` tant que le jaugeage manque, sinon `coherente` si l'écart mesuré par rapport au BL est dans le seuil, `a_rapprocher` au-delà (`nexus-reception-moteur.js` l.226-237). Le seuil par défaut est `SEUIL_ECART_MESURE_PCT_DEFAUT = 2` (l.40), remplacé par `station_config.reception_carburant_config.seuil_ecart_mesure_pct` quand il est configuré (migration `20260815114849`, l.172 : valeur par défaut 2). Le statut est stocké sur la ligne de réception au moment de la soumission, jamais recalculé ensuite (commentaire de la migration, l.62-69 ; et la page « relit les statuts stockés, elle ne les recalcule jamais », `NEXUS-Carburants-Pilotage-v1.html` l.3441-3451).

**Ce qui était prévu et n'a jamais été construit.** Le moteur dit (l.14-21) : « l'employé ne doit jamais devoir décider lui-même si un écart est normal », il ne retourne jamais `anomalie_confirmee` (« décision manager exclusive », l.225), et propose « un statut que le manager peut requalifier ailleurs ». La migration d'origine (l.16-23) reprend le principe : « le document annonce, le pompiste constate, NEXUS rapproche, une anomalie est signalée (`carburant_reception_anomalies`), le manager décide (déverrouillage tracé) ». Le « ailleurs » n'existe pas : aucun fichier du dépôt n'écrit une décision sur un écart (recherche `anomalie_confirmee` et `a_rapprocher` dans les `.js` et `.html` hors tests : aucune écriture de décision). VÉRIFIÉ.

## 2. Ce que le dépôt prouve de la structure (VÉRIFIÉ, fichier et ligne)

| Table | Colonnes utiles | Source |
| --- | --- | --- |
| `carburant_reception_visites` | `id`, `site`, `date_visite`, `heure_fin`, `statut` (`en_cours`, `terminee`, `terminee_avec_derogation`, plus `annulee_doublon`), `bon_livraison_reference`, `employe_id`, `mode_saisie`, régularisation | `20260815114849` l.34-52 ; `20260817172242` ; `20260901144522` ; `20260919103000` |
| `carburant_reception_visite_lignes` | `id`, `visite_id`, `site`, `carburant` (`go`, `sp95`, `gnr`), `quantite_bl_l`, `quantite_compartiments_l`, `quantite_mesuree_l`, `delta_l`, `delta_ratio`, `statut` (`a_completer`, `coherente`, `a_rapprocher`), `created_at`, plus coût d'achat | `20260815114849` l.57-71 ; `20260817185027` ; `20260818005346` |
| `carburant_reception_mesures` | `visite_id`, `cuve_id`, `carburant`, jaugeage avant et après, `delta_mesure_l`, `source` | `20260815114849` l.99-111 ; `20260919103000` l.96-102 |
| `carburant_reception_anomalies` | `visite_id`, `site`, `type` (`compartiments_vs_bl`, `compartiment_non_receptionne`, `jaugeage_vs_prevu`), `carburant`, `details` jsonb, `statut` (`bloquante`, `derogation_manager`, `informative`), `derogation_manager_nom`, `derogation_motif`, `derogation_le` | `20260815114849` l.120-132 |

**Droits (VÉRIFIÉ dans les migrations, DÉCLARÉ pour l'état réel de la base).**
- SELECT : tout employé du site (`site = current_employee_site_id()`), pour les cinq tables (`20260815114849` l.158). Le créateur n'y a pas de clause propre (contrairement à `carburant_sonde_alertes`, `20261105190000` l.40-46).
- INSERT : tout employé du site, y compris le pompiste (l.159), pour que la saisie du jour fonctionne ; la régularisation d'une réception passée est gardée par un déclencheur (`20260919103000` l.120-141).
- UPDATE sur `carburant_reception_visite_lignes` : manager et gérant du site, **ou le pompiste du jour** (`20260820161613` l.15-24). **Point à faire lire par Guardian :** si les droits de colonne ne l'interdisent pas, le pompiste du jour peut aujourd'hui modifier `statut`, `delta_l` ou `quantite_mesuree_l` d'une ligne. Je ne le corrige pas ici, mais c'est une raison de plus de ne pas stocker une décision sur la ligne : une décision écrite dans une colonne de `carburant_reception_visite_lignes` serait modifiable par un rôle qui n'a pas le droit de décider.
- Aucune politique DELETE sur ces tables (`20260817172242` l.15 et l.30-31 : « append-only par absence de policy UPDATE/DELETE » pour les tables du lot, `nettoyer()` ne pouvait pas fonctionner).

**Ce que les déclencheurs font déjà.**
- `trg_journaliser_anomalie_reception_mesuree` (`20260831215225`, SECURITY DEFINER) : quand une ligne passe ou naît `a_rapprocher`, il insère une ligne `carburant_reception_anomalies` de type `jaugeage_vs_prevu`, statut `informative`, avec `details` contenant BL, compartiments, mesure, écart, ratio, et `cause_etablie: false`. Un index unique `(visite_id, type, carburant)` limite à une ligne par visite et carburant ; `on conflict do nothing`.
- `trg_detecter_sonde_a_verifier` (`20261105190000` l.138-143, SECURITY DEFINER) : se déclenche sur insertion ou mise à jour de `delta_l` et `delta_ratio` d'une ligne. Il lit `delta_ratio` des cinq dernières lignes du carburant, jamais `statut`.

### `carburant_reception_anomalies` couvre-t-elle le besoin ?

**Elle couvre le côté constat, pas la décision.** Elle porte déjà, pour chaque `a_rapprocher`, une ligne « anomalie signalée » créée automatiquement, avec `cause_etablie: false`, ce qui montre que la cause était prévue pour être établie plus tard. Mais, pour y loger la décision :
1. Ses colonnes de levée (`derogation_manager_nom`, `derogation_motif`, `derogation_le`) sont du texte libre sans auteur identifié (`20260815114849` l.110-118 : « déclaratif, non ré-authentifié ») et servent à déverrouiller un blocage à la saisie, pas à expliquer un écart a posteriori.
2. Son `statut` et ses colonnes se modifient en place (UPDATE manager et gérant, l.160) : écraser serait possible, donc « rien ne s'écrase » ne tiendrait pas.
3. Une seule ligne `jaugeage_vs_prevu` par visite et carburant (index unique, `do nothing` au conflit) : pas d'historique de décisions ni d'annulation.
4. Aucune page ne la lit (recherche : seule la soumission l'écrit, `nexus-reception-donnees.js` l.159-163). VÉRIFIÉ.
5. Le champ `type` est borné à trois valeurs (l.126) ; ajouter un type exigerait de modifier la contrainte.

**Recommandation : une table neuve de décisions, en ajout seul, qui référence la ligne de réception et ne touche pas `carburant_reception_anomalies`.** Option écartée : des colonnes de décision sur `carburant_reception_visite_lignes` (modifiables par le pompiste du jour, voir plus haut, et un UPDATE écrase). Option écartée : réutiliser `journal_decisions` (c'est la table des recommandations des règles du Brief, avec `rule_id` et `impact_eur`, lue par le Journal ; autre sens).

## 3. Fiche courte (référentiel, section 7)

1. Utilisateur cible : manager et gérant de la station décident ; le créateur consulte ; le pompiste voit le résultat sans décider.
2. Besoin principal : clore un écart de réception par une décision datée, signée et motivée, sans perdre le constat.
3. Trois informations à comprendre en premier : l'écart (BL, mesure, écart), la décision prise (ou « à rapprocher »), qui l'a prise et quand.
4. Actions possibles : « Écart expliqué », « Anomalie confirmée », « Corriger un relevé » (renvoi), « Corriger cette décision ».
5. Canevas : détail de page (niveau 2 et 3). Pas de nouvelle page : mêmes cartes que « Qualité des réceptions » (`.qualite-reception-carte`), sous « Dernière livraison », et la fiche de réception ouverte depuis l'historique (`renderReleveReceptionModal`, `NEXUS-Carburants-Pilotage-v1.html` l.3784).
6. Composants réutilisés : `.qualite-reception-carte`, `.qualite-reception-ligne`, `.qualite-reception-badge`, `.btn-sec` (44 px, rayon 12 px), jetons `nexus-theme.js`.
7. Réservé aux détails : historique des décisions d'une ligne.
8. Premier écran : inchangé. Le changement vit dans l'accordéon replié « Dernière livraison » : à 390 px la carte occupe la largeur ; à 1 280 px, la colonne de 1 180 px (`body.nexus-desktop .phone`, l.558).
9. États : chargement (la ligne reste affichée « À rapprocher » comme aujourd'hui), aucune décision, erreur d'écriture (message dit, la ligne reste à rapprocher), table absente (repli silencieux vers le comportement actuel), décision annulée.
10. Exceptions à la charte : aucune. Pas d'emoji comme état. Libellé court en majuscules du badge existant conservé (`.qualite-reception-badge` est en capitales, composant réel).
11. Maquette : `docs/conception/maquettes/reception-ecart-decision-2026-12-28.html`.

## 4. Les deux décisions (point 1 de la demande)

**Écart expliqué.** Motif à choisir parmi quatre : « Sonde ou jauge », « Température ou dilatation », « Erreur du bon de livraison », « Autre » (précision de 140 caractères au plus, obligatoire). La cinquième entrée de la demande, « Erreur de jaugeage », n'est **pas un motif** : l'écran la montre comme un renvoi « Erreur de jaugeage ? Corrigez le relevé » avec le bouton « Corriger un relevé › » (celui qui existe déjà, `btnCorrigerReleve`, l.745 et l.1523, qui ouvre le rattrapage de `NEXUS-Carburants-v1.html`). Voir l'arbitrage 6 : ce renvoi corrige un relevé de stock, pas la mesure de la réception.

**Anomalie confirmée** (livraison incomplète). Commentaire obligatoire (300 caractères au plus).

**Conservé pour chaque décision :** auteur (identifiant de l'employé, nom lu à l'affichage), date et heure (horloge de la base), type, motif, commentaire, et un instantané du constat au moment de la décision (BL, mesuré, écart en litres et en ratio, seuil appliqué, statut calculé). L'instantané prouve ce sur quoi la décision a porté, même si une ligne est corrigée plus tard.

## 5. Rien ne s'écrase (point 2)

**Le constat n'est jamais modifié** : la décision vit dans une table à part, `carburant_reception_decisions` (nom proposé), une ligne par décision, en ajout seul.

Colonnes proposées (non rédigées en migration) :

| Colonne | Rôle |
| --- | --- |
| `id` uuid | identifiant |
| `site` text, référence `sites(site_id)` | garde du site |
| `ligne_id` uuid, référence `carburant_reception_visite_lignes(id)`, sans cascade | la ligne décidée |
| `visite_id` uuid | lecture de l'historique d'une visite en une requête |
| `type` | `ecart_explique`, `anomalie_confirmee`, `annulation` |
| `motif` | `sonde_jauge`, `temperature`, `erreur_bl`, `autre` ; null hors `ecart_explique` |
| `commentaire` text, 1 à 300 caractères | obligatoire pour `anomalie_confirmee`, pour `autre` et pour `annulation` (contrôle de forme sans appel de fonction) |
| `annule_id` uuid, référence `carburant_reception_decisions(id)` | pour `annulation` seulement ; unique (une décision ne s'annule qu'une fois) |
| `constat` jsonb | instantané du constat et du seuil |
| `decide_par` uuid, défaut `auth.uid()`, référence `employees(id)` | auteur |
| `decide_le` timestamptz, défaut `now()` | date et heure |
| `cle_idempotence` text | double envoi |

**Une décision ne se modifie pas** : aucun droit UPDATE ni DELETE, aucune politique correspondante, TRUNCATE retiré explicitement (dette connue, `TRUNCATE` ouvert à `anon` et `authenticated` sur les tables neuves de ce dépôt).

**Corriger une décision** : une ligne `annulation` (avec motif obligatoire, `annule_id` vers la décision), puis, si besoin, une nouvelle décision. La décision en vigueur d'une ligne est la dernière décision non annulée ; une ligne annulée redevient « à rapprocher ». Pas de vue SQL (une vue hérite des privilèges par défaut) : la fonction de lecture ou le moteur calcule « décision en vigueur » à partir des lignes. Règle de cohérence imposée par la fonction d'écriture, sous verrou sur la ligne : une seule décision en vigueur par ligne, et seulement pour une ligne au statut `a_rapprocher`. C'est la doctrine « corrections par ajout, sans réécriture » citée par Guardian ; je n'ai pas retrouvé ce texte dans le dépôt (recherche dans les fichiers de documentation), je m'en tiens à la formule du commentaire.

## 6. Droits et sécurité (point 3), décrits, non rédigés

- **Qui décide :** manager et gérant du site, même règle que les politiques UPDATE des tables de réception (`current_employee_role() in ('manager','gerant')` et `site = current_employee_site_id()`). Le pompiste du jour ne décide pas, même s'il peut aujourd'hui modifier une ligne (point à lire, section 2). Le créateur consulte : clause de lecture sur le modèle de `select_carburant_sonde_alertes` (`je_suis_createur()` et `sites.acces_createur_autorise`).
- **Politiques RLS :** RLS activée et forcée ; SELECT (site, ou créateur autorisé) ; INSERT (manager ou gérant, du site, `decide_par = auth.uid()`) ; aucune politique UPDATE ni DELETE. Droits de table : `revoke all` à `public`, `anon`, `authenticated` ; `grant select, insert` à `authenticated` ; `revoke truncate` explicite.
- **Fonctions serveur, trois, SECURITY INVOKER** (comme `dates_courtes_*_rapprochement`, `20261223180000`) : `reception_decider_ecart(ligne, type, motif, commentaire, cle)`, `reception_annuler_decision(decision, motif)`, et une lecture groupée par visite. Chacune : contrôle du rôle côté serveur (message d'erreur sans fuite), garde du site, verrou sur la ligne (`for update`, qui exige le droit UPDATE du manager, qu'il a), contrôle du statut de la ligne, instantané du constat copié depuis la ligne par la fonction (jamais fourni par l'appelant). **Aucun SECURITY DEFINER nouveau.**
- **Aucun privilège nouveau** : aucune colonne ajoutée aux tables existantes, aucun droit élargi, aucun déclencheur sur les tables existantes. La migration est additive. Arbitrage de sécurité à demander tout de même à Guardian avant le code (arbitrage 9).

## 7. Où l'on décide (point 4)

Deux endroits, un seul composant de ligne (12.4 : une seule voix) :
1. **Détail « Dernière livraison › »**, sous-accordéon « Qualité des réceptions » : chaque carte carburant (`chargerEtRendreQualiteReceptions`, l.3461-3510) gagne, pour un manager ou un gérant et une ligne `a_rapprocher`, les deux boutons sous « Écart mesuré / prévu ».
2. **Historique des réceptions** : la carte d'une visite ouvre la fiche de réception (`ouvrirReleveReceptionParId`, l.3768, `renderReleveReceptionModal`, l.3784) ; chaque ligne y porte les mêmes boutons, plus la liste des décisions de la ligne. La liste de l'historique est un en-tête de visite (`chargerHistoriqueVisites`, l.3763) : elle peut ajouter une mention « à rapprocher » par visite, à lire en un seul appel groupé.

Après décision, la ligne affiche « Écart expliqué : sonde (Employé A, 28/12) » ou « Anomalie confirmée : livraison incomplète (Employé A, 28/12) ». Le badge « À rapprocher » est remplacé par « Écart expliqué » (vert) ou « Anomalie confirmée » (rouge) ; le constat d'origine reste lisible sur la même carte (« Constat d'origine conservé : à rapprocher, −3,0 % pour un seuil de 2 % »). Un pompiste ou un créateur voit la décision sans bouton.

Les libellés vivent dans le moteur de réception (à côté de `LIBELLES_STATUT`, l.55-59), pas dans les pages, avec leur test.

## 8. Effets, sans en ajouter (point 5)

**Lecture NEXUS et « Dernière livraison » (VÉRIFIÉ, lignes).**
- `qualiteReceptionDuJour` (Pilotage l.1373-1384) renvoie « À rapprocher (écart) » pour `a_rapprocher` ; `ligneLectureRapprochement` (l.2062-2073) renvoie « Réception à rapprocher : … » ; le sous-titre de « Dernière livraison » ajoute « · à rapprocher » (`nexus-carburants-p0-coherence-ui.js` l.64 et l.80). La fiche de saisie (`NEXUS-Carburant-Reception-v1.html` l.1543 et l.1609) affiche l'écart au moment de la saisie, avant toute décision : non concernée.
- Changement : ces trois lectures passent par une seule fonction pure du moteur de réception, `statutAffiche(ligne, decisionEnVigueur)`. Une ligne décidée n'est plus comptée « à rapprocher » ; « Réception à rapprocher » ne liste que les lignes sans décision ; s'il n'en reste aucune mais qu'une anomalie est confirmée, la lecture dit « Anomalie confirmée : » et reste au niveau attention. Aucun statut stocké ne change.

**Moteur de commande, `nexus-carburants-p0-fixes.js` (VÉRIFIÉ).**
- Aujourd'hui : `chargerLivraisonsDocumentaires` lit les lignes des visites du jour demandé (`select visite_id, carburant, quantite_bl_l, statut`, l.80-82) et pose `aRapprocher[carburant] = true` dès qu'une ligne a `statut === 'a_rapprocher'` (l.118). Le seul consommateur est l.418 : `anomalieReception = !!docsAujourdhui.aRapprocher[cle]`, qui entre dans `anomalieMajeure: anomalieExistante || anomalieReception || ambigu` (l.436). Dans `nexus-carburant-commande-moteur.js`, `anomalieMajeure` devient `aucune_anomalie_majeure: false` (l.1087), donc le niveau de confiance de la recommandation passe à `a_confirmer`, cause `anomalie_majeure`, raison « jaugeage à vérifier avant de suivre cette recommandation » (l.1109-1110), avec l'action « Vérifier les écarts » vers Verify (l.1144). C'est la seule utilisation du drapeau (recherche de `aRapprocher` : définitions l.59-131, usage l.418).
- Ce qui changerait : la lecture ajoute les décisions (une requête de plus, dans le même `Promise.all` que les lignes et mesures) et ne pose le drapeau que pour une ligne `a_rapprocher` **sans décision qui le lève**. Une seule ligne de logique change, dans ce fichier ; `nexus-carburant-commande-moteur.js` n'est pas touché. Recommandation sur quelles décisions lèvent le drapeau : arbitrage 2.
- Point d'attention, hors périmètre : les volumes documentaires du même moteur additionnent `quantite_bl_l` (l.123-128). Une « Anomalie confirmée : livraison incomplète » ne corrige pas ce volume. Je ne l'ajoute pas ; je le signale (arbitrage 3).

**Alerte « sonde à vérifier » (`carburant_sonde_alertes`).**
- Aujourd'hui (VÉRIFIÉ, `20261105190000` l.64-134) : le déclencheur lit `delta_ratio` des `sonde_fenetre` (5) dernières lignes d'un carburant, compte celles dont l'écart dépasse le seuil dans le même sens, et ouvre une alerte à partir de `sonde_nb_min` (3). Il ne lit pas `statut`. Une table de décisions n'écrit rien dans les lignes : **l'alerte n'est pas modifiée, par construction**, y compris quand une décision est « sonde ou jauge » ou « anomalie confirmée ».
- Proposition, sans changer la règle : ne rien brancher en v1. Option ultérieure, en lecture seule, dans le détail de l'alerte (le cadre posé par la PR #740, classe `.sonde-alerte`, texte « … (N sur 5). Sonde à faire vérifier. ») : une ligne « dont N déjà expliquées par la sonde » en comptant les décisions `sonde_jauge` des `visite_ids` de l'alerte. Utile au gérant (« la sonde est déjà suspectée ») sans éteindre l'alerte. Arbitrage 4.

**Journal du jour.**
- Sources actuelles (VÉRIFIÉ, `NEXUS-Journal-v1.html` l.199-205) : `journal_decisions`, `mission_completions`, `pointages`, `audits_caisse` (commentaires), `rappels` (faits), `employees`. Les « signaux traités » sont les commentaires d'écarts de caisse et les rappels faits. Aucune de ces sources ne porte une décision de réception.
- Conclusion : ce n'est **pas cohérent avec les sources actuelles** sans ajouter une septième lecture. Recommandation : pas en v1 ; la décision est tracée sur la ligne et dans l'historique des réceptions. Si le gérant la veut au Journal, ce sera un lot séparé qui lit `carburant_reception_decisions` du jour sous « Signaux traités » (heure de la base, comme pointages et missions). Arbitrage 5.

## 9. Le seuil ne change pas (point 6)

Le calcul `calculerReceptionCarburant` n'est pas modifié (l.225-237) ; le seuil reste 2 % ou la valeur de `station_config`. La décision ne recalcule rien : elle copie le constat et le seuil appliqué dans `constat`. Aucun second calcul (12.4). Aucun seuil écrit dans la page ni dans la table.

## 10. Multisite (point 7)

Aucune station écrite en dur. La colonne `site` suit le modèle des tables de réception ; les motifs sont communs (liste fermée dans le moteur de réception et dans le contrôle de la table). Les noms affichés viennent de `employees`. La maquette utilise « Station A », « Employé A », « Employé B » et des litres fictifs.

## 11. Maquette et mesures (VÉRIFIÉ au navigateur sans tête, je mesure sans juger l'apparence)

Fichier : `docs/conception/maquettes/reception-ecart-decision-2026-12-28.html`. Quatre cadres (Nuit et Jour, 390 et 1 280 px), chacun avec six blocs : ligne à rapprocher ; choix « Écart expliqué » ; choix « Anomalie confirmée » ; ligne décidée (deux cas) ; historique de la ligne. Les couleurs sont les jetons de `nexus-theme.js` (Nuit et Jour) ; les cartes, lignes, pastilles et boutons reprennent les règles de Carburants Performance (`.qualite-reception-carte` l.284, `.qualite-reception-ligne` l.285, `.qualite-reception-badge` l.287, `.btn-sec` l.571-574).

Mesures sur la maquette, Chromium sans tête, même banc pour les quatre cadres :

| Cadre | Cibles tactiles (boutons, liens, lignes de choix) | Plus petite cible | Contraste du texte le plus faible (71 textes) | Débordement horizontal |
| --- | --- | --- | --- | --- |
| Nuit, 390 | 13 | 44 x 44 | 4,52 : 1 (badge « Anomalie confirmée ») | non |
| Jour, 390 | 13 | 44 x 44 | 4,96 : 1 (lien « Corriger un relevé ») | non |
| Nuit, 1 280 | 13 | 44 x 44 | 4,52 : 1 | non |
| Jour, 1 280 | 13 | 44 x 44 | 4,96 : 1 | non |

Aucun texte sous 4,5 : 1. Limites : le texte saisi dans les zones de texte n'est pas inclus ; le contraste du contour de focus n'est pas mesuré ; la maquette ne contient ni police chargée du réseau ni données réelles.

## 12. Arbitrages qui restent (gérant et Guardian), avec ma recommandation

1. **Où stocker la décision.** Recommandation : table neuve en ajout seul (section 2 et 5), pas de colonne sur la ligne ni sur `carburant_reception_anomalies`.
2. **Quelles décisions lèvent le drapeau du moteur de commande.** Recommandation : « Écart expliqué » avec motif température, erreur du BL ou autre le lève (le stock mesuré n'est plus mis en doute) ; « Écart expliqué : sonde » et « Anomalie confirmée » le gardent (la mesure est mise en doute, ou la livraison est vraiment courte). Décision de produit : c'est une règle qu'on choisit ici.
3. **Anomalie confirmée et volume documentaire.** Le moteur de commande additionne le BL. Recommandation : ne rien changer dans ce lot, ouvrir un point séparé si le gérant veut que « livraison incomplète » corrige le volume attendu.
4. **Alerte sonde.** Recommandation : aucune liaison en v1 ; option de la ligne « dont N déjà expliquées par la sonde » plus tard. La règle de l'alerte ne change pas.
5. **Journal.** Recommandation : pas en v1 (aucune source actuelle ne le porte). À rouvrir comme lot séparé si voulu.
6. **« Erreur de jaugeage ».** Le renvoi « Corriger un relevé » ouvre le rattrapage d'un relevé de stock ; il ne modifie pas la mesure de la visite (aucun code du dépôt ne met à jour `carburant_reception_mesures`). Recommandation : garder le renvoi tel que demandé, et dire à l'écran que la ligne de réception reste à rapprocher tant qu'une décision n'est pas prise. Le gérant dit s'il faut un jour corriger la mesure de la réception elle-même (lot séparé).
7. **Rôle.** Manager et gérant de la station, sans notion de « du jour » (comme les politiques de réception). Recommandation : oui. La dette connue (le rôle du jour n'est filtré que par l'écran) ne s'applique pas puisque le rôle réel est contrôlé côté serveur.
8. **Réceptions anciennes déjà « à rapprocher ».** Recommandation : décidables sans limite d'âge depuis l'historique ; pas de reprise automatique. Le nombre de lignes concernées sur Test est à faire compter par Guardian (requête 8).
9. **Arbitrage de sécurité avant le code** : table à ajout seul, trois fonctions INVOKER, politique de lecture créateur, et le point lu en section 2 (le pompiste du jour peut-il modifier une ligne ?). Recommandation : Guardian lit les requêtes ci-dessous avant la migration.

## 13. Plan du code à venir (non écrit, après l'inventaire et le GO du gérant)

**Migration** `supabase/migrations/2026…_carburant_reception_decisions.sql` : table, index, RLS, droits, trois fonctions INVOKER, contrôle des prérequis (fonctions `current_employee_role`, `current_employee_site_id`, `je_suis_createur`, tables de réception) ; retour arrière `supabase/retours/…` qui refuse s'il y a des lignes ; entrée de qualification (additive, compatible avant code) ; constantes d'empreinte (nombre et empreinte, lues dans le journal de la CI) ; les épreuves de manifeste suivent. Ordre : **migration avant code** ; sans la table, les lectures échouent et les pages gardent le comportement actuel.

**Code :**
- `nexus-reception-moteur.js` : motifs, libellés, `statutAffiche`, `decisionEnVigueur` (fonctions pures, testables).
- `nexus-reception-donnees.js` : lecture groupée des décisions par visite, appels des deux fonctions.
- `NEXUS-Carburants-Pilotage-v1.html` : lignes l.1373, l.2062, cartes l.3461, fiche l.3784 ; boutons et panneau de choix.
- `nexus-carburants-p0-coherence-ui.js` : l.64 et l.80 (sous-titre).
- `nexus-carburants-p0-fixes.js` : l.80-82, l.118 (une condition).
- Montée des `?v=` de chaque script modifié sur toutes les pages qui le chargent.

**Épreuves (règle 12.10) :** migration (lecture statique : colonnes, contrôles, politiques, droits, fonctions INVOKER, absence de SECURITY DEFINER, absence d'UPDATE et de DELETE) ; moteur (statut affiché selon décision, annulation, seuil inchangé, plusieurs carburants) ; pages (boutons seulement pour manager et gérant et pour `a_rapprocher`, texte après décision, repli table absente, aucune formule locale) ; mesure au navigateur des cibles de 44 px. **Mutants :** décision écrite dans la ligne ; pompiste autorisé ; créateur autorisé à décider ; motif « erreur de jaugeage » accepté ; « autre » sans précision ; anomalie sans commentaire ; annulation sans motif ; décision annulée comptée en vigueur ; drapeau du moteur de commande non levé ; drapeau levé pour une anomalie confirmée ; seuil recopié dans la page ; libellé en dur dans la page ; station écrite en dur ; un SECURITY DEFINER ajouté.

## 14. À faire lire par Guardian sur Test (lecture seule, aucune écriture)

Je n'ai pas exécuté ces requêtes. Elles ne lisent que la structure et des comptages, aucun contenu de réception. Utiliser le catalogue système (`pg_catalog`), pas `information_schema` (qui omet des droits).

```sql
-- 1. Colonnes (nom, type, nullabilité, défaut) des quatre tables
select c.relname, a.attnum, a.attname, format_type(a.atttypid, a.atttypmod) as type, a.attnotnull, pg_get_expr(d.adbin, d.adrelid) as defaut
from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
where n.nspname = 'public' and a.attnum > 0 and not a.attisdropped
  and c.relname in ('carburant_reception_visites','carburant_reception_visite_lignes','carburant_reception_mesures','carburant_reception_anomalies')
order by c.relname, a.attnum;

-- 2. Contraintes (check, clés, uniques)
select conrelid::regclass as table_, conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid in ('public.carburant_reception_visites'::regclass,'public.carburant_reception_visite_lignes'::regclass,'public.carburant_reception_mesures'::regclass,'public.carburant_reception_anomalies'::regclass)
order by 1, 2;

-- 3. RLS (activée, forcée) et politiques
select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('carburant_reception_visites','carburant_reception_visite_lignes','carburant_reception_mesures','carburant_reception_anomalies');
select tablename, policyname, cmd, roles, qual, with_check from pg_policies
where schemaname = 'public' and tablename in ('carburant_reception_visites','carburant_reception_visite_lignes','carburant_reception_mesures','carburant_reception_anomalies')
order by tablename, cmd, policyname;

-- 4. Droits de table et de colonne (qui peut UPDATE quelle colonne de la ligne de réception ?)
select c.relname, c.relacl::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('carburant_reception_visites','carburant_reception_visite_lignes','carburant_reception_mesures','carburant_reception_anomalies');
select c.relname, a.attname, a.attacl::text from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'carburant_reception_visite_lignes' and a.attacl is not null;

-- 5. Déclencheurs (non internes) sur ces tables
select tgrelid::regclass as table_, tgname, pg_get_triggerdef(oid) as definition
from pg_trigger where not tgisinternal
  and tgrelid in ('public.carburant_reception_visites'::regclass,'public.carburant_reception_visite_lignes'::regclass,'public.carburant_reception_mesures'::regclass,'public.carburant_reception_anomalies'::regclass);

-- 6. Fonctions utiles : sécurité (prosecdef) et corps
select p.proname, p.prosecdef, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('current_employee_role','current_employee_site_id','je_suis_createur','est_pompiste_du_jour','nexus_journaliser_anomalie_reception_mesuree','nexus_detecter_sonde_a_verifier');

-- 7. Employés : le nom d'un collègue du même site est-il lisible par un manager ? (politiques de la table)
select policyname, cmd, qual from pg_policies where schemaname = 'public' and tablename = 'employees' order by cmd, policyname;

-- 8. Comptages seulement : lignes par statut, et lignes 'a_rapprocher' par ancienneté
select statut, count(*) from public.carburant_reception_visite_lignes group by statut order by 1;
select date_trunc('month', created_at) as mois, count(*) from public.carburant_reception_visite_lignes where statut = 'a_rapprocher' group by 1 order by 1 desc;
```

## 15. VÉRIFIÉ et DÉCLARÉ

- VÉRIFIÉ (fichier et ligne, lus aujourd'hui sur `origin/production` `c154630a`) : structure et politiques déclarées par les migrations citées ; moteur de réception (l.14-21, l.40, l.55-59, l.225-237) ; usage du drapeau `aRapprocher` (`nexus-carburants-p0-fixes.js` l.59-131 et l.418-436) et de `anomalie_majeure` (`nexus-carburant-commande-moteur.js` l.1087, l.1109-1110, l.1144) ; lectures d'affichage (Pilotage l.1373-1384, l.2062-2073, l.3461-3510, l.3768-3784 ; `nexus-carburants-p0-coherence-ui.js` l.64 et l.80) ; sources du Journal (`NEXUS-Journal-v1.html` l.199-205) ; mesures de la maquette (section 11).
- DÉCLARÉ (non lu en base) : l'état réel de Test (colonnes, contraintes, politiques, droits de colonne, déclencheurs, existence d'autres objets appliqués hors dépôt) ; la possibilité réelle pour le pompiste du jour de modifier une ligne ; la lisibilité des noms d'employés par un manager ; le nombre de lignes déjà à rapprocher ; l'aspect réel de la maquette sur appareil (je mesure, je ne juge pas).
- Périmètre de la PR : `git diff --name-only origin/production...HEAD` = `docs/conception/reception-ecart-decision-fiche.md` et `docs/conception/maquettes/reception-ecart-decision-2026-12-28.html`. Aucune page de l'inventaire n'a été lue pour modification ni touchée.
