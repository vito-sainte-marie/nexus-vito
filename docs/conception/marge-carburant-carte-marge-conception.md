# Carte Marge carburant : le coût des ventes calculé depuis le stock du 1er (fiche de conception, sans code)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (sections 3, 5, 6, 7, 8, 11, 12.1, 12.3, 12.4, 12.7, 12.10). **Skill `nexus-design-experience` : SKILL.md v1.3, blob `2ea7c011`, lu en fichier** (`.claude/skills/nexus-design-experience/SKILL.md`, imposé par `CLAUDE.md`) ; le référentiel NEXUS-REFERENTIEL-CONCEPTION v1.3 a été lu en entier et appliqué à la lettre. Les règles du SKILL.md ont été rapprochées de cette fiche point par point (section 8, « Rapprochement avec le SKILL.md ») ; les écarts sont listés comme exceptions demandées avec leur raison.

Auteur : CC. Date : 01/01/2027. Consigne : Guardian, commentaire 8286592542 (incrément 2, GO CODE du gérant du 01/01 à 13 h 20) : « La carte Marge change de contenu : publie d'abord la fiche de conception (section 7 du référentiel) ici sur #409. Attends ma revue avant de coder l'interface. » Le calcul lui-même est décrit par `marge-cout-stock-debut-mois-fiche.md` (section 3 et 7.2) et `marge-cout-stock-debut-mois-instantane.md` ; **cette fiche n'en change aucune règle**, elle dit comment l'écran les montre.

**Cette fiche ne fait QUE décrire.** Aucun code, aucune migration, aucun fichier existant modifié, aucune base lue ni écrite. **Aucune valeur réelle** : tous les montants, litres, dates et prix de cette page sont **fictifs** (« Station A (fictive) » quand un site doit être nommé). Les pages gelées ne sont pas touchées.

Légende : **VÉRIFIÉ** = lu dans le dépôt au `9691001c` de `production`. **DÉCLARÉ** = dit par le gérant ou Guardian, non vérifiable ici. **PROPOSÉ** = ma recommandation. **NON LU** = je n'ai pas lu ou pas pu lire.

## 0. En bref

1. **Un seul écran porte la marge carburant : la rubrique « Marge et stock carburant » de `NEXUS-Carburants-Pilotage-v1.html`** (deux cartes : « Marge brute sur les ventes » et « Variation de la marge »). Le Brief et le Rapport de direction ne montrent **pas** la marge : ils montrent une ligne « Économie carburant » (effet prix du stock hérité), qui **change de sens**, pas seulement de valeur (section 2).
2. **Changement minimal : aucune carte nouvelle, aucun composant nouveau.** Le premier niveau garde ses quatre données et ses deux cartes. Il gagne **une seule note** (coût provisoire du GO et du SP95, jaugeage à vérifier) et une **mention « marge partielle »** quand des ventes manquent.
3. **Tout le reste descend dans « Détail des marges »** (un seul chevron, déjà présent) : causes de l'estimation, écart de jauge, phrase de borne, autre scénario, solde à expliquer, effet des changements de tarif par mois et cumulé avec la source du tarif, méthode, dates couvertes.
4. **Résultat utile d'abord** : le chiffre de marge, son ct/L, les litres, l'écart à 14 ct/L, puis la seule chose qui change la décision (provisoire, partiel, à vérifier). Méthode et justifications restent en lecture secondaire.
5. **Exceptions demandées : 5** (montants entiers et `montantHtml` non chargé par la page ; liste des mois sans recherche ni tri ; jetons propres à Pilotage au lieu de `--t-*` ; pastilles d'état locales `.marge-mention` au lieu de `nexus-badge-etat.js` ; vocabulaire « estimée / confirmée » au lieu des quatre états de 12.3), section 8.
6. **Questions ouvertes pour le gérant : 9** (section 12). Les trois qui changent le plus l'écran : où montrer « provisoire », où montrer l'effet des changements de tarif, que devient la ligne du Brief.

## 1. Fiche de conception (gabarit de la section 7 du référentiel)

```
### Fiche de conception : Pilotage carburants, rubrique Marge et stock carburant
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3
1. Utilisateur cible : gérant (lecture de la décision), manager (lecture et contrôle des écarts). Employé : aucun accès, inchangé.
2. Besoin principal : savoir combien le carburant a réellement rapporté, et si ce chiffre est sûr ou provisoire.
3. Trois informations à comprendre en premier : (1) la marge brute de la période en euros et en ct/L ;
   (2) si elle est complète ou partielle ; (3) si son coût est provisoire ou à vérifier.
4. Actions possibles : changer de période (Mois, 3 mois, 6 mois, 12 mois, Année civile) ; « Détail des marges ›» ;
   « Expliquer l'écart ›». Aucune action nouvelle : la déclaration d'origine d'un écart est un lot suivant.
5. Canevas : espace d'analyse. Blocs retenus : B (deux cartes) et E (détails, un chevron par carte). Blocs écartés : A (l'en-tête
   de la page Pilotage existe), C (pas de Conseiller ajouté : la note de premier niveau porte l'avertissement), D (pas de carte de navigation).
6. Composants réutilisés : voir section 7.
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
| **Pilotage, rubrique Marge**, carte « Marge brute sur les ventes » (`nexus-carburant-marge-affichage.js`, `carteMarge`) | Marge de la période, ct/L, litres vendus, écart à 14 ct/L, tableau par carburant (ventes, marge/L, marge), lien « Détail des marges » | `analyserMarge` puis `cmpAuxVentes` (coût moyen par livraison, repli sur le coût de la livraison seule) | **Valeurs** (nouveau coût des ventes). **Contenu** : une note de premier niveau, une mention « partielle », un détail enrichi |
| **Pilotage, rubrique Marge**, carte « Variation de la marge » | Variation, marge de référence, effets Vente, Achat, Volume par carburant, lien « Expliquer l'écart » | idem, sur la période et la période de référence | **Valeurs seulement** (la période de référence passe par la même fonction). Structure et libellés inchangés |
| **Pilotage, pied « Tarifs et coût moyen du stock »** (`economieZone`, `renderEconomie`) | Tarifs actifs, « Coût moyen pondéré (CMP) », dernier coût d'achat, valeur du stock, marge réelle du stock, effet prix | `calculerCmpProgressif` puis `calculerEffetPrixStockHerite` : **une seconde voix** | À **rediriger** ou retirer (décision de la fiche de calcul, question 8, incrément 3). Proposition en 9.1 |
| **Brief**, carte « Carburants », ligne « Économie carburant » (`nexus-brief-donnees.js` l.211 à 215 ; `NEXUS-Brief-v1.html` l.1691) | **Pas la marge** : une ligne, un seul carburant, effet prix du stock hérité (« Pression potentielle sur marge estimée … ») | idem `calculerCmpProgressif` | **Le sens change** : voir 9.2 |
| **Rapport de direction**, PDF (`NEXUS-Rapport-v1.html` l.727 ; `nexus-rapport-direction-moteur.js` l.321 à 332) | Même ligne, même source | idem | Même changement que le Brief |
| **Rapport mensuel** (`nexus-rapport-mensuel.js`) | **Aucun calcul de coût** : des litres par produit et par mois, et un champ `margeCarburant` fixé à « non disponible » (l.290). **NON LU côté page** : aucun lecteur de `margeCarburant` trouvé dans les `.html` ni les `.js` hors épreuves | aucune | Rien à rediriger pour le coût. Le champ reste « non disponible » tant que le gérant n'a pas dit de l'alimenter (question 8) |

**Correction d'une hypothèse de la consigne** : le vieux calcul de coût que la consigne cite dans `nexus-rapport-mensuel.js` n'existe pas dans ce fichier (il ne porte que des litres et un marqueur « non disponible »). Le coût moyen par livraison vit dans `nexus-carburant-moteur.js` (`calculerCmpApresLivraison`, `calculerCmpProgressif`) et `nexus-carburant-marge.js` (`cmpAuxVentes`).

Ce qui ne change pas : rôles, isolation par site, période par défaut, sélecteur de période, règle de jour (jour de la station), lecture seule.

## 3. Parcours et hiérarchie d'information

Le gérant ouvre Pilotage, déplie « Marge et stock carburant ». Il veut, dans cet ordre :

1. **Combien** : marge brute de la période (le plus grand texte de la carte, règle 6.2), son ct/L, les litres.
2. **Sur quoi je peux compter** : la note de premier niveau dit, en une phrase, ce qui est provisoire, partiel ou à vérifier, **et pour quels carburants**.
3. **Pourquoi** : dans le détail seulement, jamais au premier niveau (règles 3 et 6.8 : la méthode ne change pas la décision).

Règles appliquées : une carte répond à une seule question (6.1) ; le chiffre principal est le plus grand (6.2) ; un même chiffre n'apparaît qu'une fois au niveau 1 (6.3) ; pas plus de quatre données par carte (6.10) ; un seul niveau de chevron (3) ; une donnée incertaine le dit (6.11, 12.3).

### Niveau 1 (premier écran de la rubrique)

Inchangé : titre, montant, ct/L, « N L vendus », « ±X € par rapport à 14 ct/L », tableau par carburant. **Ajouts, et seulement eux :**

- **Mention de partialité**, à côté des litres, seulement si des ventes manquent (elle touche la décision : le total est incomplet) : **« 17 000 L vendus · marge partielle »**.
- **Une seule note** sous les deux cartes (remplace `TXT_ESTIMEE` quand elle s'applique ; section 4).
- Rien d'autre : pas de pastille par carburant, pas de montant nouveau. La décision du gérant du 30/12 à 19 h 58 (aucune pastille « estimé » au premier niveau, un seul avis) est **respectée**.

### Niveau 2

Le sélecteur de période et le lien « Détail des marges ›». Aucun Conseiller, aucune carte de navigation.

### Niveau 3 : « Détail des marges » (un seul chevron)

Par carburant, **dans cet ordre** (du plus utile au plus technique ; pas de second chevron, des sous-titres simples) :

1. **Résultat** (existant) : jours valorisés, marge, ct/L, état « estimée » ou « confirmée ».
2. **Pourquoi estimée** (si elle l'est) : une ligne par cause.
3. **Écart de jauge** (si non nul) : écart, effet, phrase de borne, autre scénario, litres à vérifier, solde à expliquer.
4. **Effet des changements de tarif** : cumulé, par mois, source du tarif.
5. **Méthode et départ** : méthode de coût, stock du 1er, relevé.
6. **Dates couvertes** et dates manquantes.

Règle « donné une fois » (12.3) : la méthode se dit **une fois par carburant** ; un « non calculable » se dit une fois par carburant ; une hypothèse (provisoire) se dit une fois.

## 4. Les trois variantes de la note de premier niveau

Une seule note, **assemblée** à partir de phrases courtes, dans cet ordre, au plus trois phrases (règle 6.10) :

| Phrase | Quand | Texte exact |
| --- | --- | --- |
| a | un carburant du total a un écart de jauge au-delà de 3 % | **« Jaugeage à vérifier : GO. »** (les carburants concernés, séparés par « et ») |
| b | GO ou SP95 dans le total, **tant que la constante `METHODE_A_PROVISOIRE` est vraie** (section 11) | **« Coût provisoire pour le GO et le SP95. »** (ou « pour le GO », « pour le SP95 » selon ce qui est dans le total) |
| c | une part est estimée (toute cause) | **« Détail des marges donne la raison des parts estimées. »** |

- Rien d'estimé ni de provisoire (GNR seul, confirmé) : **aucune note**, comme aujourd'hui.
- Exemple à trois phrases : « Jaugeage à vérifier : GO. Coût provisoire pour le GO et le SP95. Détail des marges donne la raison des parts estimées. » Quatre lignes au plus à 375 px, dans la note existante (11 px, `--text-mid`).
- Le mot **« provisoire »** vient de la décision du gérant (méthode A provisoire, dite comme telle à l'écran) ; **le mot « estimé(e) »** reste celui de la page (« estimée » et « confirmée » au détail, décision du 30/12). Pas de mélange avec les quatre états de 12.3 dans ce lot (fiche de calcul 7.3 : autre arbitrage).
- Le texte actuel `TXT_ESTIMEE` (« Une part est estimée (coût d'achat ou prix de vente pas encore connu avec certitude) … ») reste pour les causes qui ne sont ni GO ni SP95 (prix de vente déduit, par exemple). **Question 1.**

## 5. Premier écran et schémas

### 375 × 812 (téléphone, Nuit ou Jour)

```
MARGE BRUTE SUR LES VENTES
  4 120 €      13,7 ct/L
  30 000 L vendus · marge partielle      −80 € par rapport à 14 ct/L
  Carburant   Ventes    Marge/L   Marge
  ● GO        17 000 L  13,0 ct   2 210 €
  ● SP95      13 000 L  14,7 ct   1 910 €
  Détail des marges ›

  Jaugeage à vérifier : GO. Coût provisoire pour le GO et le SP95. Détail des marges
  donne la raison des parts estimées.
  Prix sans taxe : la marge est la différence entre ...
```

(valeurs fictives). Le tableau, le titre et le montant sont ceux d'aujourd'hui. À 375 px, une carte sous l'autre (comme aujourd'hui, `grid-template-columns:1fr`) ; la note est **sous les deux cartes**, donc le premier écran montre la carte Marge entière avec son tableau sans défiler, et la note juste après. Le premier écran montre : la fonction de la rubrique (titre), sa situation (le montant), l'attention demandée (la note).

### 1280 × 800 (bureau)

Deux cartes côte à côte (règle existante `@container (min-width:640px)`), la note en dessous sur une ligne. Le détail se déplie dans sa carte (`.marge-pied-carte`), pas dans un écran dédié.

### Détail déplié d'un carburant (schéma, valeurs fictives)

```
● GO
  Marge sur les ventes valorisées : 2 210 €  estimée · 13,0 ct/L  estimé
  Pourquoi estimée
   · Marge estimée : écart de jauge d'origine inconnue.
   · Origine du prix à confirmer.
  Écart de jauge
   · Écart de jauge au 1er décembre : +300 L (+3,75 %) par rapport au niveau attendu à l'heure du relevé (10 h 00).
   · Jaugeage à vérifier : l'écart dépasse 3 % du stock attendu.
   · Si les 300 L proviennent de l'ancien stock, la marge serait supérieure de 30 €.
   · Selon la couche d'origine : de 30 € à 60 €.
   · 300 L restent à vérifier : aucun prix ne leur est attribué. Stock mesuré : 6 300 L ; stock attendu : 6 000 L.
   · Solde à expliquer : +300 L (stock mesuré moins stock calculé depuis le point zéro). Le mois précédent : +300 L. Aucun écart nouveau ce mois.
  Effet des changements de tarif
   · Cumulé : +1 800,00 € de marge (novembre et décembre).
   · Novembre : +1 000,00 € · Décembre : +800,00 €
   · Source du tarif : Origine du prix à confirmer
  Méthode et départ
   · Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12 à 10 h 00) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois.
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
| **Partiel** (ventes manquantes) | Mention « marge partielle » au premier niveau ; phrase au détail ; **aucun montant inventé** pour les jours manquants | « Marge partielle : ventes du 12/12 et du 13/12 manquantes. Le total du mois n'est pas complet. Dates couvertes : du 01/12 au 11/12 et du 14/12 au 31/12. » |
| **Estimé** | Note de premier niveau (phrase c) ; cause(s) au détail | section 7 |
| **Provisoire** | Phrase b de la note ; pastille d'état au détail seulement (`.marge-mention`, existante) | « Coût provisoire pour le GO et le SP95. » |
| **Non calculable (un carburant)** | Le carburant sort du total (comme « écarté du total » aujourd'hui) ; la ligne du détail dit pourquoi, **une fois** | « Coût non calculable : le niveau des cuves du 1er décembre n'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût. » (et les trois autres motifs de la section 7) |
| **Non calculable (tous)** | État existant « Marge indisponible » + ligne de motif par groupe de carburants ; détail par carburant accessible | existant, motifs étendus |
| **Effet tarif non disponible** | Ligne au détail, jamais zéro | « Effet des changements de tarif : non disponible en novembre (tarif d'achat du mois absent). » (PROPOSÉ) |
| **Mois sans livraison de GNR** | Calculable : le GNR garde son coût ; aucune alerte | aucune |

**Période de plusieurs mois (3 mois, 6 mois, 12 mois, Année civile)** : la fonction calcule **par mois**. PROPOSÉ : le total est la **somme des mois calculables**, un mois non calculable **sort du total en étant nommé**, dans le même schéma que « ventes manquantes » : « Marge partielle : novembre non calculable. Le total de la période n'est pas complet. » Jamais une somme silencieuse. **Question 5.**

## 7. Libellés exacts

Tous en français, virgule décimale, aucun tiret long. Ceux qui sont **validés** par le gérant sont repris de la fiche de calcul (7.2) sans un mot changé ; **PROPOSÉ** = rédigé ici, à relire.

| Où | Libellé | Statut |
| --- | --- | --- |
| Détail, méthode GO et SP95 | « Méthode de coût : premier entré, premier sorti. Le stock du 1er décembre (8 000 L, relevé du 01/12 à 10 h 00) est vendu en premier, à son coût ; ensuite les livraisons du mois, au tarif du mois. » | PROPOSÉ (fiche de calcul 7.2) |
| Détail, méthode GNR | « Méthode de coût : prix moyen pondéré. À chaque livraison, le stock restant et la livraison sont mélangés au prorata des litres. » | PROPOSÉ |
| Détail, provisoire (GO, SP95), **porté par la même constante** | « Méthode provisoire : le coût du stock du 1er est valorisé sur le stock attendu, sans affecter l'écart de jauge. » | PROPOSÉ |
| Cause, écart < 3 % | « Marge estimée : écart de jauge d'origine inconnue. » puis « Il modifie le coût de 8,00 € à 16,00 €. » | **validé** |
| Cause, écart > 3 % | « Jaugeage à vérifier : l'écart dépasse 3 % du stock attendu. » | **validé** (libellé « Jaugeage à vérifier ») |
| Écart connu | « Écart de jauge au 1er décembre : +300 L (+3,75 %) par rapport au niveau attendu à l'heure du relevé (10 h 00). » | PROPOSÉ |
| Écart pris pendant un quart | « Écart de jauge au 1er décembre : entre −200 L (−2,5 %) et +400 L (+5,4 %). Le relevé a été pris pendant un quart de vente. » | PROPOSÉ |
| Phrase de borne, excédent, tarif en hausse | « Si les 300 L proviennent de l'ancien stock, la marge serait supérieure de 30 €. » puis « Selon la couche d'origine : de 30 € à 60 €. » | **validé** |
| Phrase de borne, excédent, tarif en baisse | « Si les 300 L proviennent de l'ancien stock, la marge serait inférieure de 30 €. » puis « Selon la couche d'origine : de 30 € à 60 € de moins. » | PROPOSÉ (symétrique) |
| Phrase de borne, manque | « Si les 300 L manquants provenaient de l'ancien stock, la marge serait inférieure de 30 € au plus. » (hausse) ; « … supérieure de 30 € au plus. » (baisse) | PROPOSÉ |
| Autre scénario (manque), **porté par la même constante** (constante fausse : « Hypothèse retenue : … », PROPOSÉ) | « Hypothèse provisoire : le manque de 300 L est retiré des couches les plus récentes. Autre scénario : s'il provenait des couches les plus anciennes, le coût serait de 19 460,00 € au lieu de 19 430,00 € et la marge inférieure de 30,00 €. » | PROPOSÉ |
| Litres à vérifier | « 300 L restent à vérifier : aucun prix ne leur est attribué. Stock mesuré : 6 300 L ; stock attendu : 6 000 L. » | PROPOSÉ |
| Solde | « Solde à expliquer : +300 L (stock mesuré moins stock calculé depuis le point zéro). Le mois précédent : +300 L. Aucun écart nouveau ce mois. » | libellé « Solde à expliquer » **validé** ; phrase PROPOSÉ |
| Effet tarif, par mois | « Effet des changements de tarif : +1 000,00 € de marge en novembre (10 000 L du stock d'octobre, achetés 0,10000 € par litre de moins que le tarif du mois). » | PROPOSÉ |
| Effet tarif, cumulé | « Effet cumulé des changements de tarif : +1 800,00 € de marge (novembre et décembre). » | PROPOSÉ |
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

**Règle d'écriture** : un montant dans une phrase garde une seule taille (12.1). Les chiffres d'un même libellé suivent la même police tabulaire que la page (`font-variant-numeric:tabular-nums`, existant).

## 8. Composants : réutilisés, nouveaux, exceptions

### Réutilisés (tous existent, VÉRIFIÉ)

| Besoin | Composant |
| --- | --- |
| Carte, montant, ct/L, tableau par carburant | `carteMarge` et `.marge-carte`, `.marge-gros`, `.marge-table` de `nexus-carburant-marge-affichage.js` |
| Carte de variation | `carteVariation` (structure et libellés inchangés) |
| Note de premier niveau | `.marge-note` (existante) ; `TXT_ESTIMEE` (conservé pour les causes hors GO et SP95) |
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

- **Pas de bulle (i)** : `nexus-definitions.js` existe désormais (lot R5-1), mais **n'a aucune entrée** pour « Solde à expliquer », « provisoire » ni « jaugeage à vérifier », et ses textes exigent la validation du gérant mot pour mot (12.7). L'explication est écrite en clair au détail. **Question 9.**
- **Pas de `nexus-badge-etat.js`** pour « Jaugeage à vérifier » au premier niveau : la décision du 30/12 interdit les pastilles à ce niveau sur cette carte.

### Exceptions à la charte, avec leur raison

1. **Montants en euros entiers au premier niveau** (12.1 demande les centimes pour les marges). Raison : la carte est ainsi depuis #789 (arrondi UNE fois, `arrondirEuros`), et les phrases de borne validées sont en euros entiers (« 30 € »). Au **détail**, les montants de coût et d'effet de tarif gardent leurs **centimes** (« 19 430,00 € »). **La page ne charge pas `nexus-montant.js` (VÉRIFIÉ)** : le SKILL.md impose `montantHtml` pour les montants, il **n'est donc pas utilisé** ici ; le rendu reste celui de `eurosTexte` et `eurosSignes` de la carte, aucun composant concurrent n'est créé. Passer la carte à `montantHtml` est un lot distinct. **Question 6.** Règle « absent ≠ 0,00 € » : un montant absent n'affiche aucun chiffre (motif écrit) ; les seuls « 0 € » de la carte sont de vraies ventes nulles (`V = 0`, déjà écrites « 0 L » et « sans vente »), comme aujourd'hui.
2. **Liste des mois de l'effet des changements de tarif** : la règle « liste de plus de 10 lignes : recherche, tri, filtres, 10 premières visibles » du SKILL.md est **appliquée pour les 10 premières visibles** : au plus 10 mois sont affichés, **« Afficher les autres mois »** (bouton de 44 px, destination réelle) montre les 2 restants d'une période de 12 mois. **Exception demandée : ni recherche, ni tri, ni filtres.** Raison écrite : liste chronologique de 12 mois au plus, ordre fixe, une recherche n'aide pas à lire douze lignes ; le **cumul** est écrit avant la liste, le lecteur n'a pas besoin de la parcourir.
3. **Jetons propres à la page Pilotage** (`--panel`, `--text`, `--text-mid`, `--amber`, `--green`, `--red-texte`, `--cyan`, `--hairline`) au lieu de `--t-*` : la page définit déjà des alias (`--t-panel`, `--t-raised`, `--t-line`, l.574) et le référentiel interdit seulement les couleurs **en dur**. Aucune couleur nouvelle.

4. **Pastilles d'état locales** : « estimée » et « confirmée » restent la pastille `.marge-mention` de la page (existante, un seul niveau, au détail). Le SKILL.md demande `nexus-badge-etat.js` pour les états métier. Raison : ce module ne porte que l'axe « qualification » (12.12, point ouvert 1), la page le charge déjà mais la pastille existante est celle de la décision du 30/12 ; aucune pastille nouvelle n'est ajoutée, **rien ne se crée à côté**. Le sens est écrit, jamais la couleur seule.
5. **Vocabulaire des états** : la page dit « estimée », « confirmée », « Marge indisponible », « non calculable ». Le SKILL.md et 12.3 demandent Mesuré, Estimé, Simulé, Non disponible. Raison : décision du gérant du 30/12 à 19 h 58 (mots du Détail inchangés), et alignement renvoyé à un autre arbitrage (fiche de calcul 7.3). Chaque « non calculable » porte bien **un motif et une explication écrite, dits une fois** (12.3). **Question 4.**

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
| Bulles d'aide (12.7) | Aucune nouvelle ; `nexus-definitions.js` sans entrée : question 9 |

## 9. Brief, Rapport et pied de Pilotage

### 9.1 Pied « Tarifs et coût moyen du stock » (Pilotage)

**Problème** (règle 12.4, un seul calcul) : ce pied calcule encore un coût moyen pondéré par livraison. Après l'incrément 2, il afficherait un second coût pour le même carburant, différent de celui de la carte.

PROPOSÉ : **conserver « Tarifs actifs »** (ce n'est pas un calcul de coût) et **remplacer** « Coût moyen du stock & effet prix » par les **couches restantes du stock** que rend la fonction (« Stock en cuve : 2 000 L à 1,00000 €/L, 6 000 L à 1,10000 €/L »), sans « Marge réelle du stock », sans « Marge de référence », sans effet prix. Pour le GNR, une seule couche. **Réponse à la question « les couches du jour existent-elles ? » : NON pour le jour, OUI seulement à la fin du dernier jour clos fourni** (VÉRIFIÉ dans `nexus-carburant-cout-couches.js` et `outils/tableau-cout-stock-debut-mois.js`, au `9691001c`) :
- `coutDesVentesDuMois` est **pure, sans horloge** : elle ne connaît pas « aujourd'hui » (l.281 ; la couverture vient de `e.joursAttendus`, l.305, fourni par l'appelant). Pour un mois en cours, l'outil passe `jusqu_au` : `joursAttendus = joursDuMois(mois).filter(d <= jusqu)` (outil l.140 et l.141).
- Les couches rendues sont `couchesFin = restant(pileAffichee, litresVendusConnus)` (l.578 à 581) : la pile attendue moins **les litres vendus connus** des jours fournis. Ce sont donc les couches **à la fin du dernier jour dont les ventes sont fournies**, pas le stock d'un instant. Les ventes du **jour en cours** n'existent pas dans l'instantané avant la fin du quart (la page Marge prend déjà la veille : `fenetres`, `nexus-carburant-marge.js` l.172).
- **Piège** : les livraisons ne sont pas bornées par `jusqu_au`. L'outil les filtre par **mois** seulement (l.157), et `litresLivres` additionne toutes celles reçues (l.394). Une livraison reçue **après** le dernier jour de ventes fourni entrerait dans les couches de fin : « couches au jour J » serait faux si l'appelant ne borne pas aussi les livraisons à `jusqu_au`.
- **Jours manquants** : si des ventes manquent, les couches sont rendues mais `chaineEnregistreeComplete` est faux (l.578) : elles ne sont pas fiables. Mois non calculable : `couchesFin` est `null` (l.325).
- **Ce qu'il faudrait pour afficher « couches restantes » fiablement** (aucun n'existe aujourd'hui) : (1) que l'appelant borne livraisons **et** ventes à la même date `jusqu_au` (veille de la station) ; (2) afficher la date : « Stock valorisé au 31/12 (dernier jour clos) », jamais « stock actuel » ; (3) se taire ou dire « non disponible » si `chaineEnregistreeComplete` est faux ; (4) ne pas les rapprocher du stock mesuré du jour, qui vient du jaugeage (`stockPhysiqueAffiche`) et diffère des couches de l'écart de jauge. La page devrait, pour cela, charger relevés, ventes et tarifs comme le fait l'outil : c'est de la lecture nouvelle dans le pied, aujourd'hui alimenté par les seules livraisons coûtées.
**Question 7** pour le gérant : afficher ces couches « au dernier jour clos » (réponse OUI sous les conditions ci-dessus), ne garder que les tarifs actifs, ou retirer le pied.

### 9.2 Brief et Rapport de direction : la ligne « Économie carburant »

Aujourd'hui : un seul carburant (le plus défavorable d'abord, jamais de somme entre carburants), texte « Avantage économique temporaire estimé » ou « Pression potentielle sur marge estimée », calculé comme **(dernier coût d'achat moins coût moyen) × stock physique** : c'est un **effet potentiel sur le stock en cuve**.

Le nouvel effet, `effetTarif`, est **réalisé** : ce que l'écart entre le coût des litres vendus et le tarif du mois a fait à la marge **du mois**. **Ce n'est pas la même grandeur.** Remplacer silencieusement l'une par l'autre serait un changement de sens sous un libellé voisin.

PROPOSÉ, à arbitrer (**question 8**) :
- La ligne devient **« Effet des changements de tarif »**, un seul carburant (même règle de réduction, jamais de somme), **mois en cours ou dernier mois clos**, avec la mention « estimé » quand le mois l'est : **« GO : effet des changements de tarif en décembre : +800 € de marge (estimé). »** (fictif).
- Mois non calculable : la ligne reste **silencieuse** au Brief (comportement actuel : pas de « 0 € » fabriqué) ; le Rapport de direction garde son encadré « insuffisant » avec un texte à jour : « Effet des changements de tarif non disponible : le coût du mois n'est pas calculable. »
- Le Brief n'affiche **ni provisoire, ni écart de jauge** : une ligne de carte n'a pas la place ; le lien mène à la rubrique Marge.
- Les ancres du Brief (`force-detail`) et du PDF sont conservées. Le texte passe par la même fonction que la carte Marge, pas par une copie de `libelleEffetPrixStockHerite`.

## 10. Mobile, desktop, Jour et Nuit, accessibilité

- **Largeurs** : recette à 320, 375, 390, 430, 768, 1024, 1280 et 1440 px (12.10). Aucun débordement : les lignes du détail sont en `white-space:normal` (existant), les montants et ct/L en `nowrap` (existant, une ligne de montant ne coupe pas).
- **Mobile** : cartes empilées, tableau à 4 colonnes en 11 px (existant, `@media`) ; la note et le détail sous les cartes ; paragraphes de trois lignes au plus au niveau 1.
- **Bureau** : deux cartes côte à côte (`@container (min-width:640px)`), le détail s'ouvre dans sa carte.
- **Jour et Nuit** : **uniquement les jetons existants** de la page (`--text`, `--text-mid`, `--amber`, `--green`, `--red-texte`, `--cyan`, `--hairline`, `--carb-id-*` avec leurs valeurs Jour, l.708 et l.710). **Aucune couleur en dur** dans l'ajout. Le sens est toujours écrit : le signe (+ ou −), « provisoire », « estimée » ; la couleur ne porte jamais seule l'information (règle 5).
- **Cibles** : `summary` « Détail des marges » et « Expliquer l'écart » à 44 px minimum (existant, `.marge-lien`) ; boutons de période à 44 px (`.periode-btn`). **Aucune cible nouvelle.**
- **Clavier** : ordre de tabulation inchangé (période, détail, variation, bulles Vente, Achat, Volume) ; focus visible ; Échap ferme les bulles (existant).
- **Lecteur d'écran** : la note est un bloc de texte (`.marge-note`), lue dans l'ordre ; chaque carte garde son `aria-labelledby`. La mention « marge partielle » est du texte, pas une icône. Les états « estimée » et « confirmée » restent écrits (`data-etat`).
- **Mouvement** : aucun ajout. La page n'est pas Reveal ; mouvement réduit respecté comme aujourd'hui.
- **Droits et isolation** (DÉCLARÉ côté code, à prouver sur Test) : l'écran lit avec la session du compte connecté. Gérant et manager du site voient la marge ; employé, autre site et anonyme sont refusés. La lecture de la trace d'origine du prix suit la politique `lecture_manager_gerant_meme_site` de `carburant_cout_revalorisations` (fiche de calcul 3.12). **Épreuve par rôle sur Test avec de vrais comptes : exigée du lot de code**, pas prouvée ici.

## 11. Ce que le lot de code devra prouver (pour mémoire, rien n'est fait)

Non-régression des valeurs contre `outils/tableau-cout-stock-debut-mois.js` ; une épreuve par cible cliquable ; `test_charte_interface.js` ; épreuves par rôle sur Test ; compte rendu des composants réutilisés, nouveaux et des exceptions (cette fiche sert de base) ; **mutants** : « formule de coût dans la page » (12.4), « provisoire retiré de la note », « zéro affiché à la place de non disponible », « estimée affichée confirmée », « carburant non calculable compté dans le total » ; **épreuve « la mention provisoire disparaît quand la méthode A est validée »** : une seule constante exportée, `METHODE_A_PROVISOIRE`, décide de **tous** les textes « provisoire » de l'écran (phrase b de la note, ligne de méthode du détail, « Hypothèse provisoire » de l'autre scénario) ; l'épreuve la passe à faux et vérifie qu'aucun texte « provisoire » ne reste dans la note ni dans le détail rendus, puis à vrai et vérifie qu'ils reviennent ; une seconde épreuve lit le source de la page et des modules d'affichage et vérifie que le mot « provisoire » n'y figure **qu'à l'intérieur du générateur gardé par la constante** (aucun texte en dur ailleurs) ; **mutants** : « texte provisoire en dur dans le détail », « constante lue mais phrase b jamais retirée », « constante inversée » ; épreuve : chaque motif a un libellé ; captures Jour et Nuit aux huit largeurs. Le test de compréhension (cinq questions) porte sur la note et le détail.

## 12. Questions ouvertes pour le gérant

1. **Où dire « provisoire » ?** Recommandé : une phrase dans la note de premier niveau (section 4), rien dans le tableau. Autre choix : une pastille « Coût provisoire » à côté du montant (plus visible, plus lourd, et elle déroge à la décision du 30/12 sur les pastilles). **Et quand la mention disparaît-elle ?** Proposition : quand il aura validé la méthode A sur le tableau réel.
2. **« Jaugeage à vérifier » au premier niveau ?** Recommandé : oui, dans la note, parce que plus de 3 % peut signaler une perte (ça change la décision). Sinon, au détail seulement.
3. **L'effet des changements de tarif au premier niveau ?** Recommandé : **non**, au détail (règle : un élément de niveau 3 ne monte que s'il change la décision ; la carte a déjà ses quatre données). Autre choix : une ligne « dont effet des changements de tarif : +1 800 € » sous le montant, au prix d'une cinquième donnée. La fiche « effet du stock » (`marge-stock-carburant-fiche.md`) n'est pas arbitrée.
4. **Le mot « estimée »** reste celui de la page ; **faut-il l'aligner sur les quatre états de 12.3** (Mesuré, Estimé, Simulé, Non disponible) ? Recommandé : **pas dans ce lot** (fiche de calcul 7.3).
5. **Périodes de plusieurs mois** : un mois non calculable sort du total **en étant nommé** (section 6), ou toute la période devient « Marge indisponible » ? Recommandé : la première.
6. **Centimes** : garder les euros entiers au premier niveau et les centimes au détail (exception 1), ou passer la carte aux centimes (`montantHtml`, lot distinct) ?
7. **Pied « Tarifs et coût moyen du stock »** : couches restantes au dernier jour clos (possible, sous quatre conditions écrites en 9.1), tarifs actifs seuls, ou retrait ?
8. **Brief et Rapport** : la ligne « Économie carburant » change de sens (effet potentiel sur le stock en cuve, devenu effet réalisé sur le mois). Accepter le changement de libellé proposé en 9.2 ? Et **alimenter ou non** `margeCarburant` du Rapport mensuel (aujourd'hui « non disponible », sans lecteur) ?
9. **Bulles d'aide** (i) pour « Solde à expliquer », « provisoire » et « Jaugeage à vérifier » : à ajouter plus tard à `nexus-definitions.js`, avec textes validés mot pour mot ? Rien n'est affiché en attendant.

## 13. Ce qui est vérifié et ce qui ne l'est pas

**VÉRIFIÉ** (lu dans le dépôt, `9691001c`) : les écrans qui affichent de la marge ou de l'effet prix carburant (tableau de la section 2) ; le contenu, les classes et les libellés de `nexus-carburant-marge-affichage.js` ; la structure de la rubrique dans `NEXUS-Carburants-Pilotage-v1.html` (zones `margeZone`, `economieZone`, pied replié) ; les jetons de la page (Nuit l.80 à 83, Jour l.708 et l.710, alias `--t-*` l.574) ; les fenêtres de période (`fenetres`) ; l'absence de `nexus-montant.js`, `nexus-skeleton` et `nexus-reveal` dans la page ; l'existence de `nexus-definitions.js` sans entrée pour ces termes ; l'absence de calcul de coût dans `nexus-rapport-mensuel.js`.

**DÉCLARÉ** (relayé, non vérifiable ici) : les décisions du gérant (libellés validés, provisoire, un seul calcul) ; le GO CODE du 01/01 ; les droits réels des comptes.

**NON FAIT, NON LU** : aucune recette navigateur, aucune capture, aucun test de compréhension ; rendu Jour et Nuit non mesuré (contrastes non calculés) ; rôles non éprouvés sur Test ; Safari iOS non vérifié ; `NEXUS-Brief-v1.html` lu seulement autour de la ligne « Économie carburant » ; le comportement de `coutDesVentesDuMois` pour le mois en cours est **lu** (section 9.1), mais aucun instantané de mois en cours n'a été exécuté.
