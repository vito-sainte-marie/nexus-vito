# Brief v4, simulations du § 17.4 (lot A)

Quatre situations **fictives**, rejouées avec le moteur actuel (`origin/production` à `764654c4`) et avec les trois lectures du lot A. Aucune donnée réelle. Script : `outils/simulations-brief-v4.js` (`avant` / `apres`), données écrites dans le script.

Le calcul « actuel » est exécuté, pas recopié : notes par dimension (0 à 100), note du secteur, moyenne des secteurs mesurés, bandeau de l'Indice Boussole (seuils 90 / 75 / 60 du Brief actuel) et verdict de direction. Les trois lectures n'ont ni note ni bandeau.

## 1. Station stable

**Calcul actuel (moyenne unique)**

*cinq secteurs mesurés, performances proches de 0, maîtrise bonne.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 53 | 65 | 68 | Sous contrôle |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | non mesurée | non mesurée | — | Cible atteinte |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 54/100**, bandeau « À corriger », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'entreprise est globalement sous contrôle sur les 5 secteurs mesurés aujourd'hui.

**Trois lectures (lot A)**

*cinq secteurs mesurés, performances proches de 0, maîtrise bonne.*

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | +1,0 % en volume sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Commerce | +1,0 % de chiffre d'affaires vs période comparable | sans objet | Sous contrôle |
| Marge | 27,0 % (novembre 2026) pour un objectif de 25 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants +1,0 % en volume sur 7 jours ; Commerce +1,0 % de chiffre d'affaires vs période comparable ; Marge 27,0 % (novembre 2026) pour un objectif de 25 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 4 des 4 secteurs concernés.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 03/12, Marge au 03/12, FDJ au 03/12, Opérations au 02/12. Toutes les dimensions applicables sont mesurées.

## 2. Baisse d'activité

**Calcul actuel (moyenne unique)**

*carburants −12 % et commerce −10 % sur la période, maîtrise bonne.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 25 | 65 | 40 | À relancer |
| Commerce | 25 | non mesurée | 25 | À relancer |
| Marge | non mesurée | non mesurée | — | Cible atteinte |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 43/100**, bandeau « À corriger », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'activité progresse de façon inégale : Carburants, Commerce sont à surveiller. Priorité : écart carburant à traiter et activité commerciale en repli.

**Trois lectures (lot A)**

*carburants −12 % et commerce −10 % sur la période, maîtrise bonne.*

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | −12,0 % en volume sur 7 jours | aucune anomalie confirmée | À relancer |
| Commerce | −10,0 % de chiffre d'affaires vs période comparable | sans objet | À relancer |
| Marge | 27,0 % (novembre 2026) pour un objectif de 25 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants −12,0 % en volume sur 7 jours ; Commerce −10,0 % de chiffre d'affaires vs période comparable ; Marge 27,0 % (novembre 2026) pour un objectif de 25 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 4 des 4 secteurs concernés.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 03/12, Marge au 03/12, FDJ au 03/12, Opérations au 02/12. Toutes les dimensions applicables sont mesurées.

## 3. Problème de contrôle confirmé

**Calcul actuel (moyenne unique)**

*écart de caisse récurrent (30 €/jour) et 2 écarts critiques en Opérations, performances correctes ailleurs.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 53 | 65 | 68 | Sous contrôle |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | non mesurée | non mesurée | — | Cible atteinte |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 0 | 0 | À corriger |

**Indice Boussole : 37/100**, bandeau « À corriger », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'activité progresse de façon inégale : Opérations nécessite une correction. Priorité : écarts de caisse à corriger.

**Trois lectures (lot A)**

*écart de caisse récurrent (30 €/jour) et 2 écarts critiques en Opérations, performances correctes ailleurs.*

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | +1,0 % en volume sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Commerce | +1,0 % de chiffre d'affaires vs période comparable | sans objet | Sous contrôle |
| Marge | 27,0 % (novembre 2026) pour un objectif de 25 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | écart de caisse moyen 30 €/jour ; 2 écarts de caisse critiques | À corriger |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants +1,0 % en volume sur 7 jours ; Commerce +1,0 % de chiffre d'affaires vs période comparable ; Marge 27,0 % (novembre 2026) pour un objectif de 25 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : 2 anomalies confirmées : Opérations : écart de caisse moyen 30 €/jour ; Opérations : 2 écarts de caisse critiques.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 03/12, Marge au 03/12, FDJ au 03/12, Opérations au 02/12. Toutes les dimensions applicables sont mesurées.

## 4. Couverture partielle

**Calcul actuel (moyenne unique)**

*FDJ sans quart contrôlé et Carburants sans relevé : deux secteurs sans aucune dimension mesurée.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | non mesurée | non mesurée | — | Données insuffisantes |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | non mesurée | non mesurée | — | Cible atteinte |
| FDJ | non mesurée | non mesurée | — | Données insuffisantes |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 47/100**, bandeau « À corriger », 3 secteurs sur 5 mesurés.

*Verdict actuel :* L'entreprise est globalement sous contrôle sur les 3 secteurs mesurés aujourd'hui.

**Trois lectures (lot A)**

*FDJ sans quart contrôlé et Carburants sans relevé : deux secteurs sans aucune dimension mesurée.*

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | non mesurée | non mesurée | Données insuffisantes |
| Commerce | +1,0 % de chiffre d'affaires vs période comparable | sans objet | Sous contrôle |
| Marge | 27,0 % (novembre 2026) pour un objectif de 25 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | non mesurée | non mesurée | Données insuffisantes |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 2 secteurs sur 4 mesurés : Commerce +1,0 % de chiffre d'affaires vs période comparable ; Marge 27,0 % (novembre 2026) pour un objectif de 25 %. Non mesurée : Carburants et FDJ.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 2 des 4 secteurs concernés. Non contrôlé : Carburants et FDJ.
3. **Fiabilité des données** : 3 secteurs sur 5 mesurés. Données : Commerce au 03/12, Marge au 03/12, Opérations au 02/12. Carburants : performance non mesurée ; Carburants : maîtrise non mesurée ; FDJ : performance non mesurée ; FDJ : maîtrise non mesurée.
