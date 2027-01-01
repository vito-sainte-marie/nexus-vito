# Marge carburant : liste exacte des lecteurs du coût des ventes (incrément 2, relevé du 01/01)

Relevé fait dans `origin/production` (tête `9691001c`), par recherche de `calculerCmpApresLivraison`, `calculerCmpProgressif`, `cmpAuxVentes`, `analyserMarge`, `'0000-01-01'`, `jaugeage_avant_l`, `coutDesVentesDuMois`. Fiches : #807 (règles), #809 (fonction pure, fusionnée).

| Lecteur | Ce qu'il fait | Décision | Raison |
| --- | --- | --- | --- |
| `nexus-carburant-marge.js`, `analyserMarge` (graine `'0000-01-01'`, `cmpAuxVentes`) | **calcule le coût des ventes** de la carte Marge par un coût moyen à chaque vente | **À REDIRIGER** vers `coutDesVentesDuMois` (lot 2) | seul ancien calcul du coût des ventes ; fenêtres jour et semaine, intervalles, prix de vente du jour |
| `nexus-carburant-marge.js`, `cmpAuxVentes` | appelle `calculerCmpApresLivraison` à chaque vente | **À RETIRER** avec `analyserMarge` (lot 2) | n'a pas d'autre lecteur |
| `nexus-carburant-marge-donnees.js` (chargement) | lit les visites, lignes, tarifs, stocks de référence, `carburant_reception_mesures`, horaires, ventes (`audits_caisse`) avec la session du compte | **À COMPLÉTER** (lot 2) : relevés (`carburant_releves`), traces du lot D, heures de début de réception | fournit l'équivalent en mémoire de l'instantané ; droits et isolation par site inchangés |
| `nexus-carburant-marge-affichage.js` | arrondit et rend le résultat d'`analyserMarge` | **À ADAPTER** (lot 2), sans nouvel élément ni libellé | ne calcule aucune marge ; consomme la structure d'`analyserMarge` |
| `NEXUS-Carburants-Pilotage-v1.html` l. ~5784 | appelle `analyserMarge` puis le rendu | **À REDIRIGER** (lot 2) | branchement de la carte Marge |
| `NEXUS-Carburants-Pilotage-v1.html` l. ~5693, `nexus-brief-donnees.js` l. ~211, `NEXUS-Rapport-v1.html` l. ~386 | `calculerCmpProgressif` : coût moyen **du stock** et effet du prix sur le stock hérité | **LAISSÉS** | ne calculent **pas** un coût des ventes : ils valorisent le stock restant face au coût de remplacement. Les changer exige une décision métier (ils restent sur le coût moyen) ; à confirmer par Guardian |
| `nexus-rapport-mensuel.js` | `margeCarburant` renvoie `non_disponible` (« étude de la marge carburant non tranchée ») | **LAISSÉ** en lot 1, **à BRANCHER** en lot 3 | aucun ancien calcul de coût à retirer ; afficher la marge serait un **changement visible** : il suit la fiche de conception de la carte Marge |
| `nexus-carburant-moteur.js` : `calculerCmpApresLivraison`, `calculerCmpProgressif`, `libelleCmp` | règles de commande et coût moyen du stock | **LAISSÉ INTACT** | ne sert plus à aucun coût de vente une fois `cmpAuxVentes` retiré ; les lecteurs du stock (ci-dessus) l'utilisent encore |
| `nexus-brief-donnees.js`, autres modules qui lisent `jaugeage_avant_l` | contrôle de la chaîne de stock (commande) | **LAISSÉS** | pas un coût de vente |

## Précisions de la revue (01/01)
- `nexus-rapport-mensuel.js` ne contient **aucun calcul de coût** (taux de marge boutique et marqueur `margeCarburant` non disponible) : rien à retirer, rien à alimenter ici (question n° 8 de la fiche de conception).
- La ligne « Économie carburant » du Rapport de direction et du Brief (`NEXUS-Rapport-v1.html`, `nexus-rapport-direction-moteur.js`) est un **effet potentiel sur le stock en cuve**, pas la marge : **laissée**, son sens changerait (arbitrage du gérant).
- Le pied de Pilotage « Tarifs et coût moyen du stock » (`calculerCmpProgressif`, l. ~5693) est une seconde voix : sa refonte est la question n° 7 de la fiche de conception, **non tranchée ici**. Retirer `cmpAuxVentes` et `analyserMarge` **ne l'oblige pas à y toucher** : `calculerCmpProgressif` reste dans le moteur.
- **Limite de la fonction pure** : elle rend les couches de **fin de mois**, pas celles du **jour en cours**. Un écran qui voudrait les couches d'aujourd'hui (pied de Pilotage refondu) ne les a pas : à dire au moment de la refonte, rien n'est inventé ici.

## Découpage proposé
1. **Lot 1 (cette PR)** : `jaugeage_avant_l` dans l'instantané et l'outil (contrôle GNR, épreuve, mutants), documentation, procédure et script du test de rôles, ce relevé. Aucun écran touché.
2. **Lot 2** : module de chargement en mémoire (instantané construit dans le navigateur avec la session du compte, filtré par site), `analyserMarge` reconstruit sur `coutDesVentesDuMois` **avec la même forme de résultat** pour le rendu, retrait de `cmpAuxVentes` et de la graine `'0000-01-01'`, épreuve de non-régression (écran = outil sur le même instantané) et épreuve « aucun ancien chemin ne subsiste ».
3. **Lot 3** : Brief et Rapport mensuel (marge du mois), après la fiche de conception de la carte Marge.
