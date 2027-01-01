# Carte Marge carburant : le coût des ventes calculé depuis le stock du 1er (fiche de conception, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 3, 5, 6, 7, 8, 11, 12.1, 12.3, 12.4, 12.7, 12.10). **Skill `nexus-design-experience` : SKILL.md v1.3, blob `2ea7c011`, lu en fichier** (`.claude/skills/nexus-design-experience/SKILL.md`, imposé par `CLAUDE.md`) ; le référentiel NEXUS-REFERENTIEL-CONCEPTION v1.3 a été lu en entier et appliqué à la lettre. Les règles du SKILL.md ont été rapprochées de cette fiche point par point (section 8, « Rapprochement avec le SKILL.md ») ; les écarts sont listés comme exceptions demandées avec leur raison.

Auteur : CC. Date : 01/01/2027. **Version 2 : corrections de la revue de Guardian (8286939681), précision sur le skill (8287078770) et réponses du gérant aux neuf questions (8287120978, 13 h 46 heure de Martinique).** Consigne : Guardian, commentaire 8286592542 (incrément 2, GO CODE du gérant du 01/01 à 13 h 20) : « La carte Marge change de contenu : publie d'abord la fiche de conception (section 7 du référentiel) ici sur #409. Attends ma revue avant de coder l'interface. » Le calcul lui-même est décrit par `marge-cout-stock-debut-mois-fiche.md` (section 3 et 7.2) et `marge-cout-stock-debut-mois-instantane.md` ; **cette fiche n'en change aucune règle**, elle dit comment l'écran les montre.

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration, aucun fichier existant modifié, aucune base lue ni écrite. **Aucune valeur réelle** : tous les montants, litres, dates et prix de cette page sont **fictifs** (« Station A (fictive) » quand un site doit être nommé). Les pages gelées ne sont pas touchées.

Légende : **VÉRIFIÉ** = lu dans le dépôt au `9691001c` de `production`. **DÉCLARÉ** = dit par le gérant ou Guardian, non vérifiable ici. **PROPOSÉ** = ma recommandation. **NON LU** = je n'ai pas lu ou pas pu lire.

## 0. Décisions du gérant du 01/01 (13 h 46), statut VALIDÉ

Reprises **mot pour mot** du commentaire 8287120978 de #409 (relayées par Guardian : « Chaque point écrit ici est une décision »). Les neuf questions de la première version sont **tranchées** ; la colonne de droite dit où la décision s'applique dans cette fiche.

| N° | Décision du gérant (validée) | Dans la fiche |
| --- | --- | --- |
| 1 | **Provisoire** : sous la carte, sans pastille. Texte exact : **« GO et SP95 : méthode de calcul provisoire. »** C'est la méthode de valorisation du stock qui reste à valider, pas nécessairement les prix d'achat. La phrase disparaît après la validation du tableau réel par le gérant, pilotée par une seule constante. | 3, 4, 5, 7, 11 |
| 2 | **Jaugeage** : dès le premier écran si l'écart dépasse 3 %, sur une ligne distincte, avec le carburant, la date et l'écart. Exemple : **« GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). »** Ne jamais parler de perte tant que l'origine n'est pas établie. | 3, 4, 5, 7 |
| 3 | **Effet des changements de tarif sur la première carte** : il remplace « Écart à 14 ct/L » à cet emplacement. Texte : **« Effet des changements de tarif sur la marge : −X € »** ou « +X € ». Au détail : le résultat par carburant et par mois, calculé par rapport au tarif d'achat du mois de vente. L'écart à 14 ct/L reste, comme repère de gestion distinct (ce ne doit pas être la même ligne). Si l'effet n'est pas calculable : **« Indisponible »**, jamais 0 €. | 3, 4, 5, 7 |
| 4 | **« Estimée » et « confirmée » restent**, avec la règle de la Q16 : une lettre du fournisseur, ou une saisie manager conforme au barème, ne confirme pas le coût d'une livraison ; une facture vérifiée ne confirme que les lignes qu'elle couvre. | 7, 8 |
| 5 | **Période incomplète : total partiel.** Au-dessus du montant : **« Marge partielle · 5 mois sur 6 · Novembre non calculable »**. Les litres, la marge par litre et l'effet des tarifs portent sur les mêmes mois. Aucun mois calculable : « Marge indisponible ». Ne jamais comparer un total partiel à une période complète (vaut pour la carte Variation). | 3, 5, 6 |
| 6 | **Arrondis** : euros entiers sur la carte, centimes au détail. Les totaux sont calculés avant l'arrondi de l'affichage. | 8, 11 |
| 7 | **Pied de Pilotage** : limité aux tarifs en cours, renommé **« Tarifs en vigueur »** ; par carburant, le prix d'achat, le prix de vente, la date d'effet et la source. L'ancien calcul du coût moyen est retiré. Le stock du jour reviendra si le même moteur le fournit. | 2, 9.1 |
| 8 | **Brief et Rapport PDF** : la ligne s'appelle **« Effet des changements de tarif sur la marge »**. Elle reprend le montant, la période et le statut de la carte, et n'est plus présentée comme une prévision sur le stock en cuve. La case « Marge carburant » du Rapport mensuel passe au lot suivant. | 2, 9.2 |
| 9 | **Bulles (i)** : plus tard, avec des textes validés par le gérant avant intégration. Les mentions « provisoire », « à vérifier » et « marge partielle » doivent se comprendre sans ouvrir de bulle. | 8, 10, 12 |

Suite décidée : le code d'interface va dans **une PR distincte de #812** (section 14) ; le gérant veut voir **la recette et le tableau réel** avant de valider la méthode GO et SP95 et avant toute mise en production ; **aucune fusion sans son GO** ; les décisions seront consolidées dans le référentiel au lot suivant.

**Ce que j'ai dû proposer moi-même** (donc NON validé, à relire par Guardian) : l'emplacement de l'écart à 14 ct/L (3 et 5), ce que la carte Variation affiche sur un total partiel (6), la formulation de « Marge partielle » quand plusieurs mois ou des jours manquent, la règle d'affichage de la mention provisoire quand seul le GNR est dans le total, le contenu exact du pied « Tarifs en vigueur » (9.1), la forme de la ligne du Brief (9.2), les libellés marqués PROPOSÉ de la section 7. Liste des points restés ouverts : section 12.

## 0 bis. En bref

1. **Un seul écran porte la marge carburant : la rubrique « Marge et stock carburant » de `NEXUS-Carburants-Pilotage-v1.html`** (deux cartes : « Marge brute sur les ventes » et « Variation de la marge »). Le Brief et le Rapport de direction ne montrent **pas** la marge : ils montrent une ligne dont le sens change (section 2).
2. **Aucune carte nouvelle, aucun composant nouveau.** Le premier niveau garde ses deux cartes ; l'effet des changements de tarif prend la place de l'écart à 14 ct/L, qui descend sous le tableau.
3. **Trois mentions de premier niveau, toutes lisibles sans bulle** : « GO et SP95 : méthode de calcul provisoire. » (sous la carte, sans pastille), la ligne « Jaugeage … à vérifier » (si écart de plus de 3 %), « Marge partielle · N mois sur M · … » (au-dessus du montant).
4. **Tout le reste descend dans « Détail des marges »** (un seul chevron, déjà présent).
5. **Exceptions demandées : 5**, section 8 ; rapprochement avec le SKILL.md v1.3 en fin de section 8.
6. **Rien n'est plus « question ouverte » sur les neuf points de la première version** ; restent les points de la section 12.

## 1. Fiche de conception (gabarit de la section 7 du référentiel)

```
### Fiche de conception : Pilotage carburants, rubrique Marge et stock carburant
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3
1. Utilisateur cible : gérant (lecture de la décision), manager (lecture et contrôle des écarts). Employé : aucun accès, inchangé.
2. Besoin principal : savoir combien le carburant a réellement rapporté, et si ce chiffre est sûr ou provisoire.
3. Trois informations à comprendre en premier : (1) la marge brute de la période en euros et en ct/L, avec l'effet
   des changements de tarif ; (2) si elle est complète ou partielle ; (3) si la méthode est provisoire ou le jaugeage à vérifier.
4. Actions possibles : changer de période (Mois, 3 mois, 6 mois, 12 mois, Année civile) ; « Détail des marges ›» ;
   « Expliquer l'écart ›». Aucune action nouvelle : la déclaration d'origine d'un écart est un lot suivant.
5. Canevas : espace d'analyse. Blocs retenus : B (deux cartes) et E (détails, un chevron par carte). Blocs écartés : A (l'en-tête
   de la page Pilotage existe), C (pas de Conseiller ajouté : les trois mentions de premier niveau portent l'avertissement), D (pas de carte de navigation).
6. Composants réutilisés : voir section 8.
7. Réservé aux détails : méthode, stock du 1er, écart de jauge et bornes, autre scénario, solde à expliquer, effet des changements de
   tarif par mois et cumulé, source du tarif, dates couvertes, causes de l'estimation.
8. Premier écran à 375 × 812 et 1280 × 800 : section 5.
9. États : chargement, aucune donnée, erreur, non calculable, partiel, estimé, refusé par le rôle : section 6.
10. Exceptions à la charte : cinq, section 8.
11. Maquette : schémas de la section 5 (pas de HTML : le changement ajoute du texte à une carte existante, il ne crée aucune structure).
```

## 2. État actuel et ce qui change, écran par écran (VÉRIFIÉ)

| Écran | Ce qu'il montre aujourd'hui | Source de calcul aujourd'hui | Ce qui change |
| --- | --- | --- | --- |
| **Pilotage, rubrique Marge**, carte « Marge brute sur les ventes » (`nexus-carburant-marge-affichage.js`, `carteMarge`) | Marge de la période, ct/L, litres vendus, écart à 14 ct/L, tableau par carburant (ventes, marge/L, marge), lien « Détail des marges » | `analyserMarge` puis `cmpAuxVentes` (coût moyen par livraison, repli sur le coût de la livraison seule) | **Valeurs** (nouveau coût des ventes). **Contenu** : l'effet des changements de tarif remplace « Écart à 14 ct/L » à sa place (l'écart descend sous le tableau), trois mentions de premier niveau, un détail enrichi |
| **Pilotage, rubrique Marge**, carte « Variation de la marge » | Variation, marge de référence, effets Vente, Achat, Volume par carburant, lien « Expliquer l'écart » | idem, sur la période et la période de référence | **Valeurs** (la période de référence passe par la même fonction). Structure et libellés inchangés ; **nouveau cas : total partiel, la carte ne compare pas** (section 6) |
| **Pilotage, pied « Tarifs et coût moyen du stock »** (`economieZone`, `renderEconomie`) | Tarifs actifs, « Coût moyen pondéré (CMP) », dernier coût d'achat, valeur du stock, marge réelle du stock, effet prix | `calculerCmpProgressif` puis `calculerEffetPrixStockHerite` : **une seconde voix** | **Renommé « Tarifs en vigueur », limité aux tarifs, ancien coût moyen retiré** (décision 7, section 9.1) |
| **Brief**, carte « Carburants », ligne « Économie carburant » (`nexus-brief-donnees.js` l.211 à 215 ; `NEXUS-Brief-v1.html` l.1691) | **Pas la marge** : une ligne, un seul carburant, effet prix du stock hérité (« Pression potentielle sur marge estimée … ») | idem `calculerCmpProgressif` | Ligne renommée **« Effet des changements de tarif sur la marge »**, sens changé (décision 8, section 9.2) |
| **Rapport de direction**, PDF (`NEXUS-Rapport-v1.html` l.727 ; `nexus-rapport-direction-moteur.js` l.321 à 332) | Même ligne, même source | idem | Même changement que le Brief |
| **Rapport mensuel** (`nexus-rapport-mensuel.js`) | **Aucun calcul de coût** : des litres par produit et par mois, et un champ `margeCarburant` fixé à « non disponible » (l.290). **NON LU côté page** : aucun lecteur de `margeCarburant` trouvé dans les `.html` ni les `.js` hors épreuves | aucune | Rien à rediriger pour le coût. **La case « Marge carburant » passe au lot suivant** (décision 8) : ce lot n'y touche pas |

**Correction d'une hypothèse de la consigne** : le vieux calcul de coût que la consigne cite dans `nexus-rapport-mensuel.js` n'existe pas dans ce fichier (il ne porte que des litres et un marqueur « non disponible »). Le coût moyen par livraison vit dans `nexus-carburant-moteur.js` (`calculerCmpApresLivraison`, `calculerCmpProgressif`) et `nexus-carburant-marge.js` (`cmpAuxVentes`).

Ce qui ne change pas : rôles, isolation par site, période par défaut, sélecteur de période, règle de jour (jour de la station), lecture seule.

## 3. Parcours et hiérarchie d'information

Le gérant ouvre Pilotage, déplie « Marge et stock carburant ». Il veut, dans cet ordre :

1. **Combien** : marge brute de la période (le plus grand texte de la carte, règle 6.2), son ct/L, les litres.
2. **Ce que les changements de tarif y ont fait** : l'effet sur la marge, à la place de l'écart à 14 ct/L (décision 3).
3. **Sur quoi je peux compter** : complet ou partiel, jaugeage à vérifier, méthode provisoire : trois mentions courtes, chacune lisible seule (décision 9).
4. **Pourquoi** : dans le détail seulement (règles 3 et 6.8).

Règles appliquées : une carte répond à une seule question (6.1) ; le chiffre principal est le plus grand (6.2) ; un même chiffre n'apparaît qu'une fois au niveau 1 (6.3) ; une donnée incertaine le dit (6.11, 12.3) ; un seul niveau de chevron (3).

### Niveau 1, carte « Marge brute sur les ventes », de haut en bas

1. Titre : « Marge brute sur les ventes » (inchangé).
2. **Période partielle seulement**, **au-dessus du montant** : **« Marge partielle · 5 mois sur 6 · Novembre non calculable »** (validé, décision 5). Les litres, la marge par litre, l'effet des tarifs et le tableau portent **sur les mêmes 5 mois**.
3. Montant et ct/L (inchangés).
4. Ligne des litres : « N L vendus » (à gauche) ; à droite, **à la place de « Écart à 14 ct/L »** : **« Effet des changements de tarif sur la marge : +1 800 € »**, ou « −X € », ou **« Indisponible »** quand il n'est pas calculable, **jamais 0 €** (validé, décision 3).
5. **Si l'écart de jauge d'un carburant dépasse 3 % du stock attendu**, **une ligne distincte par carburant** : **« GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). »** (validé, décision 2). Jamais le mot « perte ».
6. Tableau par carburant (inchangé : ventes, marge/L, marge).
7. **Repère de gestion, PROPOSÉ** : la ligne **« −80 € par rapport à 14 ct/L »** (texte actuel, inchangé) **sous le tableau**, en `.marge-ligne` grise, **sur sa propre ligne** (décision 3 : pas la même ligne que l'effet des tarifs). Il reste aussi au détail.
8. **« GO et SP95 : méthode de calcul provisoire. »** (validé, décision 1) : **sous la carte, sans pastille**, en `.marge-note`, juste au-dessus de « Détail des marges ›». Montrée tant que `METHODE_A_PROVISOIRE` est vraie et qu'**au moins un** des deux carburants est dans le total (PROPOSÉ : GNR seul, aucune phrase).
9. « Détail des marges ›» (inchangé).

**La note générale actuelle** (`TXT_ESTIMEE`, « Une part est estimée … ») reste **sous les deux cartes** comme aujourd'hui quand une part est estimée, **inchangée**, plus la note « Prix sans taxe … ». Aucune nouvelle note n'est ajoutée au-delà des trois mentions ci-dessus.

**Les quatre données de la carte (règle 6.10)** : le montant avec son ct/L, les litres, l'effet des tarifs, le tableau. L'écart à 14 ct/L est un **repère** sous le tableau (PROPOSÉ, point 12.a).

### Niveau 2

Sélecteur de période et lien « Détail des marges ›». Aucun Conseiller, aucune carte de navigation.

### Niveau 3 : « Détail des marges » (un seul chevron)

Par carburant, **dans cet ordre** (pas de second chevron, des sous-titres simples) :

1. **Résultat** (existant) : jours valorisés, marge, ct/L, état « estimée » ou « confirmée ».
2. **Pourquoi estimée** (si elle l'est) : une ligne par cause.
3. **Écart de jauge** (si non nul) : écart, effet, phrase de borne, autre scénario, litres à vérifier, solde à expliquer.
4. **Effet des changements de tarif** : cumulé, **par mois**, source du tarif, calculé par rapport au tarif d'achat du mois de vente (décision 3).
5. **Méthode et départ** : méthode de coût, stock du 1er, relevé. **Écart à 14 ct/L** (repère, rappel).
6. **Dates couvertes** et dates manquantes.

Règle « donné une fois » (12.3) : la méthode se dit **une fois par carburant** ; un « non calculable » se dit une fois par carburant.

## 4. Les trois mentions de premier niveau (résumé)

| Mention | Quand | Texte exact | Statut |
| --- | --- | --- | --- |
| Provisoire | GO ou SP95 dans le total et `METHODE_A_PROVISOIRE` vraie | « GO et SP95 : méthode de calcul provisoire. » | **validé** (1) |
| Jaugeage | écart de jauge supérieur à 3 % du stock attendu | « GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). » (une ligne par carburant, carburant, date et écart) | **validé** (2) |
| Partiel | période où un ou plusieurs mois ne sont pas calculables | « Marge partielle · 5 mois sur 6 · Novembre non calculable » | **validé** (5) |

- **Lisibles sans bulle** (décision 9) : chaque mention se comprend seule ; aucun `(i)` n'est ajouté.
- **Jamais le mot « perte »** tant que l'origine de l'écart n'est pas établie (décision 2) ; le détail dit « écart de jauge d'origine inconnue ».
- Le mot « provisoire » ne désigne que la **méthode de valorisation du stock**, pas les prix d'achat (décision 1) ; la ligne ne dit donc pas « coût provisoire ».
- Le texte et la date sont générés : « 1er déc. » = jour et mois abrégé du relevé du 1er ; le signe de l'écart est celui du calcul.

## 5. Premier écran et schémas

### 375 × 812 (téléphone, Nuit ou Jour), carte « Marge brute sur les ventes » (valeurs fictives)

```
MARGE BRUTE SUR LES VENTES
Marge partielle · 5 mois sur 6 · Novembre non calculable
  4 120 €      13,7 ct/L
  30 000 L vendus
  Effet des changements de tarif sur la marge : +1 800 €
  GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %).
  Carburant   Ventes    Marge/L   Marge
  ● GO        17 000 L  13,0 ct   2 210 €
  ● SP95      13 000 L  14,7 ct   1 910 €
  −80 € par rapport à 14 ct/L
  GO et SP95 : méthode de calcul provisoire.
  Détail des marges ›
```

Ce qui est visible sans défiler à 375 px : le titre, la partialité, le montant, l'effet des tarifs, la ligne de jaugeage ; le tableau et la mention provisoire sont à un défilement court. Chaque ligne est un bloc séparé (pas de ligne qui en porte deux) ; le texte passe à la ligne (`white-space:normal`), les montants ne se coupent pas.

### 1280 × 800 (bureau)

```
+--------------------------------------------+  +--------------------------------------------+
| MARGE BRUTE SUR LES VENTES                 |  | VARIATION DE LA MARGE                      |
| Marge partielle · 5 mois sur 6 · Nov. ...  |  | Comparaison indisponible                   |
| 4 120 €   13,7 ct/L                        |  | Total partiel : novembre non calculable.   |
| 30 000 L vendus     Effet ... sur la marge  |  | La variation n'est pas calculée.           |
|                     : +1 800 €             |  |                                            |
| GO · Jaugeage du 1er déc. à vérifier : ... |  |                                            |
| tableau par carburant                      |  |                                            |
| −80 € par rapport à 14 ct/L                |  |                                            |
| GO et SP95 : méthode de calcul provisoire. |  |                                            |
| Détail des marges ›                        |  | Expliquer l'écart ›                        |
+--------------------------------------------+  +--------------------------------------------+
```

Deux cartes côte à côte (règle existante `@container (min-width:640px)`), l'effet des tarifs **à droite de la ligne des litres** comme l'écart à 14 ct/L aujourd'hui. Le détail se déplie dans sa carte.

### Détail déplié d'un carburant (schéma, valeurs fictives)

```
● GO
  Marge sur les ventes valorisées : 2 210 €  estimée · 13,0 ct/L  estimé
  Pourquoi estimée
   · Marge estimée : écart de jauge d'origine inconnue.
   · Origine du prix à confirmer.
  Écart de jauge
   · Écart de jauge au 1er décembre : −300 L (−3,75 %) par rapport au niveau attendu à l'heure du relevé (10 h 00).
   · Jaugeage à vérifier : l'écart dépasse 3 % du stock attendu.
   · Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus.
   · 300 L restent à vérifier : aucun prix ne leur est attribué. Stock mesuré : 7 700 L ; stock attendu : 8 000 L.
   · Solde à expliquer : −300 L (stock mesuré moins stock calculé depuis le point zéro). Le mois précédent : 0 L. Écart nouveau ce mois : −300 L.
  Effet des changements de tarif sur la marge
   · Cumulé : +1 800,00 € (novembre et décembre), par rapport au tarif d'achat du mois de vente.
   · Novembre : +1 000,00 € · Décembre : +800,00 €
   · Source du tarif : Origine du prix à confirmer
  Méthode et départ
   · Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12 à 10 h 00) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois.
   · Écart à 14 ct/L : −80 €.
  Dates couvertes : du 01/12 au 31/12.
```

Chaque ligne est un `<li>` ou un `<p class="marge-detail-ligne">` existant : le détail actuel est **une liste plate**, il le reste.

## 6. États

| État | Ce que l'écran montre | Libellé exact |
| --- | --- | --- |
| **Chargement** | Barre de période + `.loading` existant. La ligne cyan d'en-tête et la lueur de squelette de la section 11 (7b) ne s'appliquent que si la page adopte Reveal : **elle ne l'est pas aujourd'hui** (VÉRIFIÉ : ni `nexus-skeleton` ni `nexus-reveal` dans la page), hors de ce lot | « Chargement… » (existant) |
| **Aucune donnée** (aucune vente exploitable) | État vide existant + ligne de motif | « Marge indisponible » puis « aucune vente exploitable sur la période. » (existant) |
| **Erreur de lecture** | Barre de période + message existant | « Marge indisponible : lecture impossible (…), réessayez plus tard. » (existant) |
| **Refusé par le rôle** (RLS : employé, autre site, anonyme) | Aucun chiffre. **Jamais un zéro, jamais « confirmé »** | « Marge indisponible : lecture non autorisée pour ce compte. » (PROPOSÉ). Pour la **seule trace d'origine du prix** (lisible par gérant et manager du site seulement) : « origine non lisible », **aucun prix présenté comme confirmé** (fiche de calcul 3.12) |
| **Partiel** (mois non calculable dans la période) | Mention au-dessus du montant ; litres, marge/L, effet des tarifs et tableau sur **les mêmes mois** ; aucun montant inventé | **« Marge partielle · 5 mois sur 6 · Novembre non calculable »** (**validé**). Plusieurs mois : « Marge partielle · 4 mois sur 6 · Novembre et janvier non calculables » (PROPOSÉ) |
| **Partiel (jours de ventes manquants dans un mois)** | Même emplacement (PROPOSÉ) ; le détail garde la phrase et les dates couvertes | « Marge partielle · ventes manquantes : 12/12 et 13/12 » (PROPOSÉ) ; détail : « Marge partielle : ventes du 12/12 et du 13/12 manquantes. Le total du mois n'est pas complet. Dates couvertes : du 01/12 au 11/12 et du 14/12 au 31/12. » (PROPOSÉ) |
| **Aucun mois calculable** | État existant, aucun chiffre ; motif par carburant | **« Marge indisponible »** (**validé**) |
| **Estimé** | Note générale existante (`TXT_ESTIMEE`, inchangée) ; cause(s) au détail | section 7 |
| **Provisoire** | Ligne sous la carte, **sans pastille** ; au détail, même constante | « GO et SP95 : méthode de calcul provisoire. » (**validé**) |
| **Jaugeage à vérifier** | Ligne distincte au premier niveau, par carburant | « GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). » (**validé**) |
| **Non calculable (un carburant)** | Le carburant sort du total (comme « écarté du total » aujourd'hui) ; la ligne du détail dit pourquoi, **une fois** | « Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. » (et les trois autres motifs de la section 7) |
| **Non calculable (tous)** | État existant « Marge indisponible » + ligne de motif par groupe de carburants ; détail par carburant accessible | existant, motifs étendus |
| **Effet tarif non disponible** | Au premier niveau, à la place du montant, **jamais 0 €** ; au détail, le motif par mois | **« Indisponible »** (**validé**) ; détail : « Effet des changements de tarif : non disponible en novembre (tarif d'achat du mois absent). » (PROPOSÉ) |
| **Mois sans livraison de GNR** | Calculable : le GNR garde son coût ; aucune alerte | aucune |

**Période de plusieurs mois (3 mois, 6 mois, 12 mois, Année civile)** : la fonction calcule **par mois**. **Décision 5 (validée)** : le total est la **somme des mois calculables** ; les litres, la marge par litre, l'effet des tarifs et le tableau portent **sur ces mêmes mois** ; le mois non calculable est nommé au-dessus du montant ; aucun mois calculable : « Marge indisponible ».

**Carte « Variation de la marge » quand le total est partiel (PROPOSÉ, décision 5 : jamais comparer un total partiel à une période complète)** : elle n'affiche **aucun montant de variation**. Elle montre l'état existant **« Comparaison indisponible »** (déjà géré par `r.comparable`, `data-etat="indisponible"`) et une ligne de motif : **« Total partiel : novembre non calculable. La variation n'est pas calculée. »** Même règle si c'est la **période de référence** qui est partielle : « Période de référence partielle : octobre non calculable. La variation n'est pas calculée. » Les effets Vente, Achat et Volume ne sont pas affichés non plus (ils sont des décompositions de cette variation). « Expliquer l'écart ›» reste accessible et dit quels mois manquent. Autre choix écarté : comparer les seuls mois calculables des deux périodes (il exige un second calcul de fenêtre et risque de faire passer une comparaison restreinte pour la comparaison demandée).

## 7. Libellés exacts

Tous en français, virgule décimale, aucun tiret long. **Validé** = décision du gérant du 01/01 (section 0) ou libellé de la fiche de calcul validé, repris mot pour mot ; **PROPOSÉ** = rédigé ici, à relire.

| Où | Libellé | Statut |
| --- | --- | --- |
| Sous la carte | « GO et SP95 : méthode de calcul provisoire. » (sans pastille ; disparaît après validation du tableau réel par le gérant ; constante `METHODE_A_PROVISOIRE`) | **validé** (1) |
| Premier écran, jaugeage | « GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). » (une ligne par carburant ; jamais « perte ») | **validé** (2) |
| Première carte, à la place de l'écart à 14 ct/L | « Effet des changements de tarif sur la marge : −X € » ou « +X € » ; « Indisponible » si non calculable, jamais 0 € | **validé** (3) |
| Au-dessus du montant | « Marge partielle · 5 mois sur 6 · Novembre non calculable » ; « Marge indisponible » si aucun mois calculable | **validé** (5) |
| Carte Variation, total partiel | « Comparaison indisponible » puis « Total partiel : novembre non calculable. La variation n'est pas calculée. » | « Comparaison indisponible » existant ; phrase PROPOSÉ |
| Repère de gestion | « −80 € par rapport à 14 ct/L » (sur sa propre ligne, sous le tableau) | texte existant ; emplacement PROPOSÉ |
| Pied de Pilotage | « Tarifs en vigueur » ; par carburant : prix d'achat, prix de vente, date d'effet, source | **validé** (7) ; mise en page PROPOSÉ |
| Brief et Rapport PDF | « Effet des changements de tarif sur la marge » | **validé** (8) |
| Détail, méthode GO et SP95 | « Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12 à 10 h 00) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois. » | PROPOSÉ (fiche de calcul 7.2) |
| Détail, méthode GNR | « Méthode de coût : prix moyen pondéré. À chaque livraison, le stock restant et la livraison sont mélangés au prorata des litres. » | PROPOSÉ |
| Détail, méthode provisoire (GO, SP95), **porté par la même constante** | « Méthode provisoire : le stock du 1er est valorisé sur le stock attendu, sans affecter l'écart de jauge à un prix. » | PROPOSÉ (même portée que la décision 1 : la méthode, pas les prix d'achat) |
| Cause, écart < 3 % | « Marge estimée : écart de jauge d'origine inconnue. » puis « Il modifie le coût de 8,00 € à 16,00 €. » | **validé** |
| Cause, écart > 3 % | « Jaugeage à vérifier : l'écart dépasse 3 % du stock attendu. » | libellé « Jaugeage à vérifier » **validé** ; phrase PROPOSÉ |
| Écart connu | « Écart de jauge au 1er décembre : +300 L (+3,75 %) par rapport au niveau attendu à l'heure du relevé (10 h 00). » | PROPOSÉ |
| Écart pris pendant un quart | « Écart de jauge au 1er décembre : entre −200 L (−2,5 %) et +400 L (+5,4 %). Le relevé a été pris pendant un quart de vente. » | PROPOSÉ |
| Phrase de borne, excédent, tarif en hausse | « Si les 300 L proviennent de l'ancien stock, la marge serait supérieure de 30 €. » puis « Selon la couche d'origine : de 30 € à 60 €. » | **validé** |
| Phrase de borne, excédent, tarif en baisse | « Si les 300 L proviennent de l'ancien stock, la marge serait inférieure de 30 €. » puis « Selon la couche d'origine : de 30 € à 60 € de moins. » | PROPOSÉ (symétrique) |
| Phrase de borne, manque | « Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus. » (hausse) ; « … supérieure de 30 € au plus. » (baisse) | PROPOSÉ |
| Autre scénario (manque), **porté par la même constante** (constante fausse : « Hypothèse retenue : … », PROPOSÉ) | « Hypothèse provisoire : le manque de 300 L est retiré des couches les plus récentes. Autre scénario : s'il provenait des couches les plus anciennes, le coût serait de 19 460,00 € au lieu de 19 430,00 € et la marge inférieure de 30,00 €. » | PROPOSÉ |
| Litres à vérifier | « 300 L restent à vérifier : aucun prix ne leur est attribué. Stock mesuré : 6 300 L ; stock attendu : 6 000 L. » | PROPOSÉ |
| Solde | « Solde à expliquer : +300 L (stock mesuré moins stock calculé depuis le point zéro). Le mois précédent : +300 L. Aucun écart nouveau ce mois. » | libellé « Solde à expliquer » **validé** ; phrase PROPOSÉ |
| Effet tarif, par mois | « Effet des changements de tarif sur la marge : +1 000,00 € en novembre (10 000 L du stock d'octobre, achetés 0,10000 € par litre de moins que le tarif du mois). » | PROPOSÉ |
| Effet tarif, cumulé | « Effet cumulé des changements de tarif sur la marge : +1 800,00 € (novembre et décembre), par rapport au tarif d'achat du mois de vente. » | PROPOSÉ |
| Source du tarif, libellés courts | « Prix de gros maximal » (lettre du fournisseur ou barème) ; « Facture fournisseur » (une ligne de réception confirmée, cette ligne seulement) ; « Origine du prix à confirmer » (sinon) | **validé** (le gérant a validé ces trois libellés, sans suite) |
| Source du tarif, suite explicative | « Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût » | **PROPOSÉ** (la suite n'est pas validée) |
| Source du tarif, autres sources | « Saisie manager : source non établie » ; « Source non établie » | **PROPOSÉ** (non validés) |
| Prix d'achat manquant | « Prix d'achat manquant. Calcul estimé à partir du coût du stock avant livraison. » | **validé** |
| Chaîne interrompue | « Estimé : chaîne des coûts interrompue au 11/2026. Le 1er décembre est valorisé au tarif de novembre. » | motif « Chaîne des coûts interrompue au <mois> » **validé** ; phrase PROPOSÉ |
| Ventes dont la répartition est estimée | « Estimé : un jour de ventes manque, la part vendue sur l'ancien et sur le nouveau stock est estimée. » | PROPOSÉ (fiche de calcul 7.2) |
| Non calculable, relevé absent | « Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. » | PROPOSÉ |
| Non calculable, méthode absente | « Coût non calculable : aucune méthode de coût n'est définie pour le GNR. » | PROPOSÉ |
| Non calculable, ventes > stock | « Coût non calculable pour 1 200 L : les ventes du mois dépassent le stock connu (stock du 1er et livraisons). » | PROPOSÉ |
| Non calculable, GNR | « Coût non calculable : le stock de GNR avant la livraison du 10 décembre n'est pas connu. Saisissez le relevé du 1er décembre ou complétez les ventes de GNR du 1er au 10. » | PROPOSÉ |
| GNR, stock attendu | « Stock attendu : 2 600 L pour un niveau mesuré de 2 500 L. Effet de la différence sur la marge : 0,54 €. » | format **validé** (décision du 01/01), phrase PROPOSÉ |
| GNR, jaugeage avant livraison (contrôle) | « Contrôle : jaugeage avant la livraison du 10/12 : 2 390 L, soit 10 L d'écart avec le stock calculé (0,4 %). » Affiché **seulement** quand `jaugeage_avant_l` existe ; jamais simulé | PROPOSÉ |

**Règle « estimée » et « confirmée » (décision 4, validée, règle de la Q16)** : un coût de livraison est **confirmé** seulement par une **facture vérifiée, pour les lignes qu'elle couvre** ; une **lettre du fournisseur** ou une **saisie manager conforme au barème** **ne confirme pas** (le coût reste « estimé », le libellé de source dit l'origine). La facture d'une ligne ne confirme jamais une autre ligne, ni le tarif.

**Règle d'écriture** : un montant dans une phrase garde une seule taille (12.1). Les chiffres d'un même libellé suivent la même police tabulaire que la page (`font-variant-numeric:tabular-nums`, existant).

## 8. Composants : réutilisés, nouveaux, exceptions

### Réutilisés (tous existent, VÉRIFIÉ)

| Besoin | Composant |
| --- | --- |
| Carte, montant, ct/L, tableau par carburant | `carteMarge` et `.marge-carte`, `.marge-gros`, `.marge-table` de `nexus-carburant-marge-affichage.js` |
| Carte de variation | `carteVariation` (structure et libellés inchangés) |
| Mentions de premier niveau | `.marge-note` (provisoire, sous la carte), `.marge-ligne` (jaugeage, repère 14 ct/L, effet des tarifs) ; `TXT_ESTIMEE` conservé tel quel |
| Détail à un seul chevron | `lienDetail` (`<details class="marge-detail">`, `summary` de 44 px) |
| Lignes du détail | `.marge-detail-ligne`, `.marge-detail-titre-liste`, `.marge-liste`, `.marge-detail-note` |
| État « estimée » et « confirmée » | `etatMontant` et `.marge-mention`, `.marge-confirme` |
| Puce de carburant | `.marge-puce`, jetons `--carb-id-go`, `--carb-id-sp95`, `--carb-id-gnr` |
| Motifs et écartés | `ligneMotifs`, `phraseEcartes`, `.marge-motif-ligne` |
| Sélecteur de période | `barrePeriodes` |
| Aide des colonnes Vente, Achat, Volume | `enteteAide` (inchangée) |
| Formats | `NexusFormats.nombre`, `arrondirEuros` du noyau |

### Nouveaux composants : **aucun**

Tout le contenu ajouté est du **texte dans des lignes existantes**. Aucune carte, aucun badge, aucune icône, aucune bulle d'aide nouvelle.

- **Pas de bulle (i)** (décision 9, validée) : `nexus-definitions.js` existe mais n'a **aucune entrée** pour « Solde à expliquer », « provisoire », « à vérifier » ni « marge partielle » ; les bulles viendront plus tard avec des textes validés par le gérant avant intégration. **« Provisoire », « à vérifier » et « marge partielle » se comprennent sans bulle** : chacune est une phrase complète au premier niveau.
- **Aucune pastille** pour « provisoire » (décision 1) ni pour « Jaugeage à vérifier » (décision 2, ligne distincte) : la décision du 30/12 sur les pastilles est respectée.

### Exceptions à la charte, avec leur raison

1. **Montants en euros entiers au premier niveau** (12.1 demande les centimes pour les marges). Raison : la carte est ainsi depuis #789 (arrondi UNE fois, `arrondirEuros`), et les phrases de borne validées sont en euros entiers (« 30 € »). Au **détail**, les montants de coût et d'effet de tarif gardent leurs **centimes** (« 19 430,00 € »). **La page ne charge pas `nexus-montant.js` (VÉRIFIÉ)** : le SKILL.md impose `montantHtml` pour les montants, il **n'est donc pas utilisé** ici ; le rendu reste celui de `eurosTexte` et `eurosSignes` de la carte, aucun composant concurrent n'est créé. Passer la carte à `montantHtml` est un lot distinct. **Décision 6 (validée) : euros entiers sur la carte, centimes au détail, totaux calculés avant l'arrondi d'affichage.** Règle « absent ≠ 0,00 € » : un montant absent n'affiche aucun chiffre (motif écrit) ; les seuls « 0 € » de la carte sont de vraies ventes nulles (`V = 0`, déjà écrites « 0 L » et « sans vente »), comme aujourd'hui.
2. **Liste des mois de l'effet des changements de tarif** : la règle « liste de plus de 10 lignes : recherche, tri, filtres, 10 premières visibles » du SKILL.md est **appliquée pour les 10 premières visibles** : au plus 10 mois sont affichés, **« Afficher les autres mois »** (bouton de 44 px, destination réelle) montre les 2 restants d'une période de 12 mois. **Exception demandée : ni recherche, ni tri, ni filtres.** Raison écrite : liste chronologique de 12 mois au plus, ordre fixe, une recherche n'aide pas à lire douze lignes ; le **cumul** est écrit avant la liste, le lecteur n'a pas besoin de la parcourir.
3. **Jetons propres à la page Pilotage** (`--panel`, `--text`, `--text-mid`, `--amber`, `--green`, `--red-texte`, `--cyan`, `--hairline`) au lieu de `--t-*` : la page définit déjà des alias (`--t-panel`, `--t-raised`, `--t-line`, l.574) et le référentiel interdit seulement les couleurs **en dur**. Aucune couleur nouvelle.

4. **Pastilles d'état locales** : « estimée » et « confirmée » restent la pastille `.marge-mention` de la page (existante, un seul niveau, au détail). Le SKILL.md demande `nexus-badge-etat.js` pour les états métier. Raison : ce module ne porte que l'axe « qualification » (12.12, point ouvert 1), la page le charge déjà mais la pastille existante est celle de la décision du 30/12 ; aucune pastille nouvelle n'est ajoutée, **rien ne se crée à côté**. Décision 4 validée : « estimée » et « confirmée » restent. Le sens est écrit, jamais la couleur seule.
5. **Vocabulaire des états** : la page dit « estimée », « confirmée », « Marge indisponible », « non calculable ». Le SKILL.md et 12.3 demandent Mesuré, Estimé, Simulé, Non disponible. Raison : décision du gérant du 30/12 à 19 h 58 (mots du Détail inchangés), et alignement renvoyé à un autre arbitrage (fiche de calcul 7.3). Chaque « non calculable » porte bien **un motif et une explication écrite, dits une fois** (12.3). **Décision 4 (validée) : ces mots restent.**

### Rapprochement avec le SKILL.md v1.3 (blob `2ea7c011`)

| Règle du SKILL.md | Cette fiche |
| --- | --- |
| Un seul niveau de chevron | Respecté : « Détail des marges » seul ; le détail est une liste plate, aucun chevron imbriqué |
| Liste > 10 lignes : recherche, tri, filtres, 10 premières visibles | 10 premières visibles appliquées ; recherche, tri, filtres : exception 2 |
| Aucune couleur en dur, jetons, Jour et Nuit | Respecté (aucune couleur ajoutée) ; jetons de la page : exception 3 |
| États métier par `nexus-badge-etat.js`, sens écrit, aucun emoji d'état | Sens écrit, aucun emoji ajouté ; pastille locale : exception 4 |
| Chiffres et montants par `montantHtml` | Non chargé par la page : exception 1 |
| Quatre états de donnée (12.3) | Exception 5 ; motif et explication écrite par « non calculable », une fois |
| Absent ≠ 0,00 € | Respecté (section 6 : jamais un zéro) |
| Une carte = une question, pas de total de grandeurs différentes | Respecté : l'effet de tarif et l'effet de l'écart ne s'additionnent jamais (fiche de calcul 3.12) |
| Un seul calcul, une seule voix (12.4) | La page affiche, le moteur calcule ; le pied de Pilotage, seconde voix, est traité en 9.1 |
| Aucun bouton sans destination réelle ; donnée supprimée : elle descend au niveau 3 | Respecté : aucun bouton nouveau hors « Afficher les autres mois » (destination réelle) |
| Lot de présentation : aucun calcul, droit ou isolation multisite modifié | Respecté : cette fiche ne change aucune règle de calcul (branchement par un autre lot, sans changement visuel), aucun droit, aucun filtre de site |
| Mouvement (section 11 et 12.5) | Aucun ajout ; la page n'est pas Reveal, hors de ce lot |
| Bulles d'aide (12.7) | Aucune nouvelle (décision 9) ; `nexus-definitions.js` sans entrée |

## 9. Pied de Pilotage, Brief et Rapport

### 9.1 Pied « Tarifs en vigueur » (décision 7, validée)

**Avant** : « Tarifs et coût moyen du stock » : tarifs actifs, coût moyen pondéré, dernier coût d'achat, valeur du stock, marge réelle du stock, effet prix (une seconde voix, règle 12.4).

**Après** : **« Tarifs en vigueur »**, **limité aux tarifs en cours**. **Par carburant**, quatre lignes (PROPOSÉ, réutilise `.controle-ligne` et `M.resoudreTarifActifParmi`, déjà dans la page) :

```
GO
  Prix d'achat : 1,10000 €/L
  Prix de vente : 1,500 €/L
  Date d'effet : 01/12/2026
  Source : Origine du prix à confirmer
```

- **Source** : libellés de la section 7 (« Prix de gros maximal », « Facture fournisseur » seulement pour une ligne de réception, « Origine du prix à confirmer », et les libellés PROPOSÉ « Saisie manager : source non établie », « Source non établie »).
- Pas de tarif en vigueur : « Aucun tarif saisi pour l'instant. » (texte existant). Jamais un zéro.
- **L'ancien calcul du coût moyen est retiré** : plus de « Coût moyen pondéré (CMP) », « Dernier coût d'achat connu », « Valeur du stock actuel », « Marge réelle du stock actuel », « Marge de référence » ni effet prix. Le sous-titre « Marge potentielle du stock en cuve, non réalisée » disparaît avec eux.
- **Le stock du jour reviendra si le même moteur le fournit.** État de la question (VÉRIFIÉ dans `nexus-carburant-cout-couches.js` et `outils/tableau-cout-stock-debut-mois.js`, au `9691001c`) : **NON pour le jour, OUI à la fin du dernier jour clos fourni**, sous conditions.
  - `coutDesVentesDuMois` est **pure, sans horloge** (l.281) ; la couverture vient de `e.joursAttendus` (l.305), fourni par l'appelant ; pour un mois en cours l'outil passe `jusqu_au` (outil l.140 et l.141).
  - `couchesFin = restant(pileAffichee, litresVendusConnus)` (l.578 à 581) : la pile attendue moins **les litres vendus connus des jours fournis**, donc les couches à la fin du dernier jour dont les ventes sont fournies, pas le stock d'un instant. Les ventes du jour en cours ne sont pas là avant la fin du quart (la page prend déjà la veille : `fenetres`, `nexus-carburant-marge.js` l.172).
  - **Piège** : les livraisons ne sont pas bornées par `jusqu_au` ; l'outil les filtre par **mois** (l.157) et `litresLivres` les additionne toutes (l.394). Il faudrait borner livraisons **et** ventes à la même date.
  - **Jours manquants** : couches rendues mais `chaineEnregistreeComplete` faux (l.578), donc non fiables. Mois non calculable : `couchesFin` est `null` (l.325).
  - **Pour l'afficher plus tard** : (1) borner livraisons et ventes à la même date ; (2) écrire la date (« Stock valorisé au 31/12, dernier jour clos »), jamais « stock actuel » ; (3) « Indisponible » si la chaîne n'est pas complète ; (4) ne pas le rapprocher du stock mesuré du jour (`stockPhysiqueAffiche`), qui diffère par l'écart de jauge ; (5) charger relevés, ventes et tarifs comme l'outil (lecture nouvelle dans le pied). **Hors de ce lot.**

### 9.2 Brief et Rapport de direction (PDF) : « Effet des changements de tarif sur la marge » (décision 8, validée)

**Avant** : ligne « Économie carburant » (un carburant, le plus défavorable d'abord, jamais de somme), effet potentiel **(dernier coût d'achat moins coût moyen) × stock physique**, présenté comme « Pression potentielle sur marge » ou « Avantage économique temporaire ».

**Après** : la ligne s'appelle **« Effet des changements de tarif sur la marge »**. Elle **reprend le montant, la période et le statut de la carte**, et **n'est plus présentée comme une prévision sur le stock en cuve** : c'est un effet **réalisé** sur la période. Elle vient de la **même fonction** que la carte (pas de copie de `libelleEffetPrixStockHerite`).

PROPOSÉ (forme, non validée) : un seul carburant (même règle de réduction, jamais de somme entre carburants), et le texte « GO : −800 € en décembre (estimé). » ; période = celle de la carte (ou le dernier mois clos) ; statut « estimé » quand la carte l'est ; « Indisponible » si non calculable, **jamais 0 €** (au lieu de la ligne silencieuse actuelle du Brief : écart assumé avec la décision 3 ; à confirmer en 12.d). Le Brief n'affiche ni la mention provisoire ni le jaugeage (une ligne de carte n'a pas la place). Les ancres (`force-detail`, paragraphe du PDF) sont conservées.

**Rapport mensuel** : la case « Marge carburant » (`margeCarburant`, aujourd'hui « non disponible », sans lecteur) **passe au lot suivant** (décision 8). Ce lot n'y touche pas.

## 10. Mobile, desktop, Jour et Nuit, accessibilité

- **Largeurs** : recette à 320, 375, 390, 430, 768, 1024, 1280 et 1440 px (12.10). Aucun débordement : les lignes du détail sont en `white-space:normal` (existant), les montants et ct/L en `nowrap` (existant, une ligne de montant ne coupe pas).
- **Mobile** : cartes empilées, tableau à 4 colonnes en 11 px (existant, `@media`) ; une mention par ligne, jamais deux sur la même ligne ; paragraphes de trois lignes au plus au niveau 1.
- **Bureau** : deux cartes côte à côte (`@container (min-width:640px)`), le détail s'ouvre dans sa carte.
- **Jour et Nuit** : **uniquement les jetons existants** de la page (`--text`, `--text-mid`, `--amber`, `--green`, `--red-texte`, `--cyan`, `--hairline`, `--carb-id-*` avec leurs valeurs Jour, l.708 et l.710). **Aucune couleur en dur** dans l'ajout. Le sens est toujours écrit : le signe (+ ou −), « provisoire », « estimée » ; la couleur ne porte jamais seule l'information (règle 5).
- **Cibles** : `summary` « Détail des marges » et « Expliquer l'écart » à 44 px minimum (existant, `.marge-lien`) ; boutons de période à 44 px (`.periode-btn`). **Aucune cible nouvelle.**
- **Clavier** : ordre de tabulation inchangé (période, détail, variation, bulles Vente, Achat, Volume) ; focus visible ; Échap ferme les bulles (existant).
- **Lecteur d'écran** : la note est un bloc de texte (`.marge-note`), lue dans l'ordre ; chaque carte garde son `aria-labelledby`. Les trois mentions (provisoire, jaugeage, marge partielle) sont du texte, pas des icônes ni des bulles. Les états « estimée » et « confirmée » restent écrits (`data-etat`).
- **Mouvement** : aucun ajout. La page n'est pas Reveal ; mouvement réduit respecté comme aujourd'hui.
- **Droits et isolation** (DÉCLARÉ côté code, à prouver sur Test) : l'écran lit avec la session du compte connecté. Gérant et manager du site voient la marge ; employé, autre site et anonyme sont refusés. La lecture de la trace d'origine du prix suit la politique `lecture_manager_gerant_meme_site` de `carburant_cout_revalorisations` (fiche de calcul 3.12). **Épreuve par rôle sur Test avec de vrais comptes : exigée du lot de code**, pas prouvée ici.

## 11. Ce que le lot de code devra prouver (pour mémoire, rien n'est fait)

Non-régression des valeurs contre `outils/tableau-cout-stock-debut-mois.js` ; une épreuve par cible cliquable ; `test_charte_interface.js` ; épreuves par rôle sur Test avec de vrais comptes (gérant et manager du site voient la marge ; employé, autre site et anonyme refusés) ; compte rendu des composants réutilisés, nouveaux et des exceptions (cette fiche sert de base) ; épreuve : chaque motif a un libellé ; captures Jour et Nuit aux huit largeurs ; test de compréhension (cinq questions) sur les trois mentions et le détail.

**Mutants** (règle 12.10, au moins un par épreuve) : « formule de coût dans la page » (12.4) ; « zéro affiché à la place d'Indisponible » ; « estimée affichée confirmée » ; « une lettre du fournisseur confirme » (décision 4) ; « carburant non calculable compté dans le total » ; « effet des tarifs calculé sur d'autres mois que le total » (décision 5) ; « total partiel comparé à une période complète » (carte Variation) ; « le mot perte apparaît » (décision 2) ; « écart à 14 ct/L sur la même ligne que l'effet des tarifs » (décision 3).

**Arrondis (décision 6)** : épreuve « totaux calculés avant l'arrondi d'affichage » : trois lignes dont les arrondis individuels diffèrent de l'arrondi de la somme ; le total affiché est l'arrondi de la somme exacte ; mutant « somme des montants arrondis ».

**Épreuve « la mention provisoire disparaît quand la méthode A est validée »** (décision 1) : une seule constante exportée, `METHODE_A_PROVISOIRE`, décide de **tous** les textes « provisoire » de l'écran (la ligne sous la carte, la ligne de méthode du détail, « Hypothèse provisoire » de l'autre scénario). L'épreuve la passe à faux et vérifie qu'aucun texte « provisoire » ne reste dans la carte ni dans le détail rendus, puis à vrai et vérifie qu'ils reviennent ; une seconde épreuve lit le source de la page et des modules d'affichage et vérifie que le mot « provisoire » n'y figure **qu'à l'intérieur du générateur gardé par la constante**. Mutants : « texte provisoire en dur dans le détail », « constante lue mais ligne jamais retirée », « constante inversée ».

**Mentions comprises sans bulle (décision 9)** : épreuve « aucun `(i)` ni `aria-describedby` sur les trois mentions » ; mutant « mention réduite à un mot renvoyant à une bulle ».

## 12. Points restés ouverts après les décisions du 01/01

Les neuf questions de la première version sont **tranchées** (section 0). Ce qui reste, parce que les décisions ne le couvrent pas ou que je l'ai proposé :

- **a. Emplacement de l'écart à 14 ct/L** : proposé **sous le tableau**, sur sa propre ligne, et au détail (section 3, point 7). Le gérant n'a pas choisi l'emplacement (« Propose son emplacement »).
- **b. Carte Variation sur un total partiel** : proposé « Comparaison indisponible » et aucun montant (section 6).
- **c. Formulation de « Marge partielle »** quand plusieurs mois manquent ou quand des jours de ventes manquent dans un mois (section 6, PROPOSÉ).
- **d. Ligne du Brief et du Rapport PDF quand l'effet n'est pas calculable** : « Indisponible » (cohérent avec la décision 3) ou silence comme aujourd'hui au Brief ? Proposé : « Indisponible » (section 9.2).
- **e. Mention provisoire quand seul le GNR est dans le total** : proposé aucune phrase.
- **f. Date du jaugeage** : « 1er déc. » est la date du relevé du 1er ; pour un relevé pris un autre jour (GNR avant livraison, contrôle), le libellé garde la date réelle (PROPOSÉ).

## 13. Ce qui est vérifié et ce qui ne l'est pas

**VÉRIFIÉ** (lu dans le dépôt, `9691001c`) : les écrans qui affichent de la marge ou de l'effet prix carburant (section 2) ; le contenu, les classes et les libellés de `nexus-carburant-marge-affichage.js` ; la structure de la rubrique dans `NEXUS-Carburants-Pilotage-v1.html` ; les jetons de la page ; les fenêtres de période (`fenetres`) ; l'absence de `nexus-montant.js`, `nexus-skeleton` et `nexus-reveal` dans la page ; l'existence de `nexus-definitions.js` sans entrée pour ces termes ; l'absence de calcul de coût dans `nexus-rapport-mensuel.js` ; le comportement de `coutDesVentesDuMois` pour un mois en cours (9.1) ; le SKILL.md v1.3, blob `2ea7c011`, lu en fichier.

**DÉCLARÉ** (relayé, non vérifiable ici) : les décisions du gérant du 01/01 à 13 h 46 telles que Guardian les a recopiées dans le commentaire 8287120978 ; le GO CODE ; les droits réels des comptes.

**NON FAIT, NON LU** : aucune recette navigateur, aucune capture, aucun test de compréhension ; rendu Jour et Nuit non mesuré ; rôles non éprouvés sur Test ; Safari iOS non vérifié ; `NEXUS-Brief-v1.html` lu seulement autour de la ligne concernée ; aucun instantané de mois en cours exécuté.

## 14. Découpage du code d'interface et recette

- **Le code d'interface ira dans une PR distincte de #812** (choix retenu). Raison : #812 branche le calcul **sans changement visuel** et doit rester relisable comme tel ; l'interface change le contenu de la carte. La PR d'interface est un **brouillon** ouvert depuis `production` après la fusion de #812, ou empilé sur la branche de #812 si Guardian préfère relire avant (à dire ; dans les deux cas une PR à part). Aucune migration.
- **Étapes** : (1) fusion de #812 sur GO du gérant, après sa recette ; (2) PR d'interface en brouillon, sept lignes de CI vertes ; (3) recette de Guardian sur Test : captures Jour et Nuit à 320, 375, 390, 430, 768, 1024, 1280 et 1440 px, valeurs avant et après, cibles cliquées, épreuves par rôle avec de vrais comptes, test de compréhension ; (4) le **gérant voit la recette ET le tableau réel** (lecture filtrée par site faite par Guardian avec `outils/tableau-cout-stock-debut-mois.js`) **avant de valider la méthode GO et SP95** ; (5) **aucune fusion sans son GO** ; mise en production seulement après ce GO ; (6) quand il valide la méthode, `METHODE_A_PROVISOIRE` passe à faux dans une PR minuscule (la mention disparaît, rien d'autre).
- Les décisions seront **consolidées dans le référentiel au lot suivant** (décision du gérant du 15/12, section 13 du référentiel).
