# S2 — Audit de légitimité du moteur Produits (avant tout code)

Ordre : Guardian, #409, commentaire 7306741717. Lecture seule : aucun code applicatif, aucune lecture de Production, aucune migration. Arbre lu : `production` dc24556d. Tout ce qui n'a pas été vérifié est marqué **À VÉRIFIER**.

## 1. Inventaire du calcul actuel (côté navigateur)

| Élément | Fichier | Rôle |
|---|---|---|
| Moteur pur | `nexus-produits-mesure.js` (535 l., `global.NexusProduitsMesure`) | `mesurer(args, opts)` : classement, marge, TVA, démarques, stock, observation. `margeDirectrice(rows, natures, opts)` : une seule voix pour la marge. |
| Écran | `NEXUS-Produits-v1.html` | Charge `products` (l.719), `stock_releves` (l.736), natures et déclarations (`chargerNatures`), confirmations TVA ; appelle `mesurer` (l.975). |
| Vues | `nexus-produits-vues.js`, `nexus-produits-securite.js` | Présentation ; réutilisent normaliseur, `actives`, `etatTva`, `horsCommerce` du moteur. |
| Scanner | `nexus-scanner-tarifaire.js`, `nexus-politique-tarifaire.js` | Réutilisent les mêmes fonctions du moteur (pas de registre parallèle). |
| Règle TVA | `nexus-tva-regles-pilote.js` (`SRC_PILOTE = 'pilote, 18/11/2026'`) | TVA par rayon, partagée Scanner et Produits. |

**Entrées de `mesurer`** : `products` (export Decenium, avec `periode_debut/fin` par bloc d'import), `precedent{rows,debut,fin}`, `stockReleves`, `natures`, `tvaConfirmations`, `justifications`, `site`, `periodeDebut/Fin`, `dateReference`.
**Sorties par ligne** : nature, pmp, pv_ht, tva, pv_ttc, marge_unitaire, marge_totale (« Marge estimée au PMP »), taux_marque, rang, parts de rayon, position du taux, fort/faible/éligible, confirmation contre la période précédente, stock (théorique Decenium), couverture en jours, `a_identifier`, observation, marge négative + justification, explication. **Synthèse** : `ca_analytique`, `operations_caisse`, `ca_importe`, démarques (CA retiré + perte au coût), `marge_negative`, déstockages justifiés, `marges_a_verifier`, `references_a_identifier`.
**Dépendances globales du navigateur** (à reproduire ou injecter côté serveur) : `NexusConseiller.SEUILS_PRODUITS_MESURE`, `NexusMarge.familleMarge`, `NexusTvaReglesPilote`, `NexusPeriodes.paireValide`.

**Doublons et consommateurs de `margeDirectrice`** : `nexus-indice.js` (l.51/56), `nexus-tempo.js` (l.1564–1574), `nexus-cible-marge.js` (l.118), `NEXUS-Brief-v1.html`, `NEXUS-Radar-Manager-v1.html`. Chacun recharge `products` et les natures de son côté (Produits l.719, Tempo v2 l.724, Radar l.166, `nexus-app-donnees.js` l.174). `mesurer` n'a qu'un consommateur (Produits). Les deux chemins appellent `natureDe`, donc ils s'accordent sur le périmètre ; ils ne partagent pas le reste du code. **Écart de fond** : cinq écrans recalculent la même marge à partir de lectures séparées de `products`, sans garantie qu'elles portent sur la même période ni le même état des déclarations.

## 2. Légitimité de chaque entrée

| Entrée | Source | Fraîcheur | Cas limites | Règle validée |
|---|---|---|---|---|
| `products` (CA, quantité, PMP, marge) | Export Decenium, saisie par import | Date de l'export, `periode_debut/fin` | La marge est une estimation au PMP **à la date de l'export**, pas une marge en temps réel. Pas de modèle explicite de pack ni de prix administré. | Principe « vérité avant certitude » (Data Dictionary v2.29, 10/08/2026). `normalized_sales` jugée non fiable le 10/08/2026 ; cascade CA : `audits_caisse` puis `products`. |
| Nature de la ligne | Déclaration du gérant, sinon règle NEXUS | À la déclaration | Nom normalisé en double : ambigu, aucune déclaration appliquée (index à -1). Lecture des déclarations en échec : `margeDirectrice` rend `non_calculable`. | Déclaration d'abord, puis règle NEXUS. |
| Articles de caisse | Règle de code : `ACOMPTE` (`ARTICLES_CAISSE_HORS_CATALOGUE`) | Statique | Préfixe de date retiré avant comparaison, mot entier exigé. | **Daté** : validation du gérant le 15/11/2026 à 16:24 (« exclusion de la ligne ACOMPTE », consigne P1-B, #160, commentaire 6900806080) ; constat de départ le 04/11 (#160, 6645604573, stock −1 214) et le 15/11 (6900829461) ; codée le 15/11/2026 (`f020d723`, « règle NEXUS »), étendue au Scanner le 19/11 (`1babbb7d`, #336). Aucune autre exclusion sans arbitrage. |
| Démarque, péremption, casse | Libellé commençant par `JJ-MM-AAAA` suivi d'au moins un mot hors ACOMPTE | Date du bon de sortie | Coût = valeur absolue de la quantité × PMP ; PMP absent : « coût indisponible », sans repli. | **Pilote, 18/11/2026.** |
| TVA | Export, confirmation (`produits_tva_confirmations`), règle pilote par rayon | Date de l'export contre date de confirmation | Trois états : confirmée, importée, incohérente. Un export plus récent au taux différent annule la confirmation. TVA nulle, taux différent de la période précédente, 0 % en rayon taxé : incohérent. Le taux n'est jamais déduit du rayon. | Pilote 18/11/2026. |
| Relevés de stock | `stock_releves` (dernier par code-barres, sinon par nom normalisé) | Âge comparé à `joursStockAncien` | Stock théorique Decenium, jamais présenté comme compté. | Principe 10/08/2026. |
| Prix à 1 € | Constantes `PV_UN_EURO_MIN/MAX` 0,98–1,02 ; `QTE_A_IDENTIFIER_MIN` 100 | — | Ligne marquée « à identifier ». | **Origine datée, validation des seuils non retrouvée** : proposés le 15/11/2026 (#160, 6900829461, point 4 : PV HT entre 0,98 et 1,02 €, quantité ≥ 100, « aucune exclusion automatique »), codés le même jour (`846fbeb2`, P1-B). Le gérant a validé le 15/11 à 16:24 les quatre propositions citées par Guardian (TTC option B, exclusion ACOMPTE, Conseiller factuel, fiche) ; je n'y trouve pas ces deux seuils nommés. Signal sans effet sur le calcul. |
| Seuils de classement | `SEUILS_PRODUITS_MESURE` (parts forte/faible, jours par unité minimale, hausse 0,2, baisse −0,3) | — | Éligibilité : quantité ≥ plancher(jours / jours par unité minimale). Familles à prix imposé exclues des quartiles. | **Origine** : lot P1-A, `239cbc67` (15/11/2026), commentaire du code « GO du gérant du 15/11/2026 ». Correction de mon premier jet : MP-C1 (`85261919`) et MP-C2 (`e1d867fe`, 28/11/2026) ne fixent pas ces seuils, ils unifient la marge directrice (démarques hors CA, une nature, une seule marge de station) ; MP-C2 est aussi la source de « natures en erreur ⇒ non calculable ». **Reste sans décision écrite retrouvée** : les valeurs des seuils (20 %, 7 jours, 8 références, 3 points, 1 point, 30 jours). |

**Cas limites, tranchés par Guardian (7306946969, d'après les règles du gérant ; cités, non modélisés)** :
- **Remises** : aucune modélisation, aucune ressaisie dans NEXUS ; Decenium reste la source (orientation du 17/11/2026). La marge reste une « estimation au PMP », jamais certifiée (règle Scanner du 18/11/2026).
- **Prix administrés** (Vitogaz) : mesurés comme les autres ventes, exclus du classement, aucune alerte sur leur variation mensuelle (18/11/2026). Le contrôle du prix face au tarif officiel relève du Scanner, hors S2.
- **Packs** : articles composés sans stock propre (17/11/2026). Ventes mesurées telles que Decenium les exporte ; stock et couverture `non_mesure` ; aucune décomposition en composants dans S2.
- Produits périmés hors libellé daté : toujours sans règle écrite (voir la liste finale).

## 3. Ce que S2 migre vers le socle S1, et ce qui reste dehors

**Migre** : (a) la marge directrice par période (une valeur officielle datée, versionnée, avec `etat` mesure/partiel/non_mesure et `constat`) ; (b) la synthèse de `mesurer` (CA analytique, caisse, démarques, marge négative, références à identifier) ; (c) les lignes par référence nécessaires au Brief, à l'Indice, à la cible et au Radar, afin de supprimer les cinq lectures parallèles. Périodes : AAAA-MM, AAAA-Www, AAAA-MM-JJ. Dimensions : site, rayon, référence.
**Reste dehors** : politique tarifaire et Scanner (décision, pas mesure) ; vues et mise en page ; interface de confirmation TVA (écriture, pas mesure) ; observation de ventes en hausse/baisse et couverture en jours tant que le gérant n'a pas validé leurs seuils (**À VÉRIFIER**) ; tout recalcul rétroactif de périodes closes.
**Chiffrage** : le volume de `resultats_lignes` n'est pas mesurable avant le premier moteur réel (§10 b de S1) ; la première livraison se limite à une référence × période × site, pour mesurer avant d'élargir.

## 4. Conditions d'entrée héritées de S1

- **§10 d, lecture : décidé.** Décision du gérant du 01/12/2026 à 05:40 (heure de Martinique), transmise par Guardian (7306946969) : synthèse **et** détail de Produits sont réservés aux managers et au gérant ; rien n'est ouvert aux employés. C'est un resserrement. À réaliser côté serveur, par moteur : politique RLS et `resultats_lire_courant` filtrées par rôle, en **réutilisant la fonction de rôle existante** (aucune concurrente). Épreuve : un employé actif du site obtient 0 ligne et un refus. Le créateur ne lit que dans le cadre existant du consentement (`acces_createur_autorise`). Cela modifie le socle S1 (non appliqué en Production) : à traiter dans la fiche, comme un changement distinct de la migration S1, sans toucher au comportement des autres moteurs sans ordre.
- **§10 c, parité et justesse** : la parité navigateur/serveur prouve que le serveur recopie fidèlement ; elle ne prouve pas que le calcul est juste. Deux épreuves distinctes (voir § 5).
- **§10 a, appel** : `resultats_demander` n'est appelée que par une fonction serveur `security definer` (déclenchée à l'import), jamais par le navigateur. Les fonctions d'écriture restent `service_role` seul. Le graphe est vide dans la migration S1 et pg_net / Edge arrivent avec S2 ; `resultats_recuperer` n'est pas planifiée (activation : décision du gérant).

## 5. Jeu de contrôle sur Test

**Aucune lecture de Production.** Données : site de Test, jeu fictif construit pour l'épreuve, jamais copié de Production. Seul un GO filtré par site de Guardian autoriserait un relevé de contrôle, et seulement en lecture.

1. **Parité** : exécuter `mesurer` / `margeDirectrice` (navigateur, Node) et le moteur serveur sur le même jeu ; comparer ligne à ligne marge, taux, rang, qualification, synthèse. Écart toléré : 0 sur les entiers et les montants arrondis à la précision d'export ; tout écart d'arrondi est listé, non effacé.
2. **Justesse métier**, cas écrits d'avance avec la valeur attendue calculée à la main : ligne `ACOMPTE` ; libellé daté de démarque ; libellé daté suivi de `ACOMPTE` ; nom normalisé en double ; natures `null` (doit rendre `non_calculable`) ; TVA 0 % en rayon taxé ; export plus récent que la confirmation ; PMP absent ; marge négative avec et sans justification ; quantité négative sans nature (anomalie à qualifier) ; période précédente chevauchante ; stock de plus de `joursStockAncien` ; prix à 1 € avec quantité 100 ; période en cours (provisoire) puis close (constaté) ; publication tardive.
3. **Où le calcul actuel peut être faux** (à établir par ces épreuves, pas affirmé ici) : marge estimée au PMP d'export lue comme marge réelle ; absence de modèle de pack ; cinq lectures de `products` possiblement sur des périodes différentes ; taux calculé sur le CA avec marge (`couverture_marge` < 1 doit être affichée à côté).
4. **Lecture réservée** : un employé actif du site obtient 0 ligne et un refus (`42501`) ; un manager et le gérant lisent ; le créateur ne lit que dans le cadre de `acces_createur_autorise`. Voir la fiche technique (`s2-produits-fiche-technique.md`).
5. L'épreuve de parité s'inscrit dans le contrat de la garde du lot (mutation dans le contrat, pas en marge) ; le banc existant n'est pas affaibli.

## Arbitrages rendus et reste sans décision

Rendus par Guardian (7306946969) : (1) lecture réservée managers et gérant ; (2) packs, remises, prix administrés : cités, non modélisés (§ 2) ; (3) sources à dater, ci-dessous.

**Reste sans décision écrite retrouvée, à porter au gérant en une seule fois** (aucune question n'est posée par moi) :
1. Les valeurs des seuils de classement `SEUILS_PRODUITS_MESURE` (20 %, 7 jours par unité, 8 références, 3 points, 1 point, 30 jours) : un GO global du 15/11 est cité au code, pas de décision par valeur.
2. Les seuils « références à identifier » (0,98–1,02 € ; quantité ≥ 100) : proposés le 15/11, validation nommée non retrouvée.
3. Les seuils d'observation (hausse 0,2 ; baisse −0,3) et la couverture en jours : hors S2 tant que non validés.
4. Les produits périmés ou détruits sans libellé daté : aucune règle.
