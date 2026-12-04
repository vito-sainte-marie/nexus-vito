# Brief v4, simulations du § 17.4 (lot A)

Cinq situations **fictives**, rejouées avec le moteur actuel (`origin/production`) et avec les trois lectures du lot A. Aucune donnée réelle. Script : `outils/simulations-brief-v4.js` (`avant` / `apres`), données écrites dans le script. Cible de marge fictive : 28 % (autre valeur que l'ancienne référence fixe retirée au § 0).

Le calcul « actuel » est exécuté, pas recopié : notes par dimension (0 à 100), note du secteur, moyenne des secteurs mesurés, bandeau de l'Indice Boussole (seuils 90 / 75 / 60 du Brief actuel) et verdict de direction. Les trois lectures n'ont ni note ni bandeau.

## Règle des statuts de performance (point 3 du 7409676378)

Aucun seuil nouveau. Les statuts « À relancer », « Sous contrôle » et « En progression » viennent du moteur actuel, `nexus-boussole-moteur.js` : `performanceBucket` classe la contribution de performance en « négative » ou « positive » dès qu'elle atteint 40 % du budget de la dimension (`FRACTION_PERFORMANCE_MARQUEE = 0.4`), puis `statutMetier` donne « À relancer » (négative), « En progression » (positive) ou « Sous contrôle » (entre les deux). Pour Commerce, dimension unique (budget ±50, note = 50 + évolution × 250), cela fait ±8 % d'évolution du chiffre d'affaires ; pour Carburants et FDJ, deux dimensions (budget ±25), ±10 points de contribution. Le moteur marque ces seuils « provisoires, à ajuster avec l'usage » : ils sont inchangés par le lot A, qui ne les touche pas. Dans la situation 2, Commerce à −10 % dépasse −8 % : « À relancer ». Dans la situation 1, +1 % reste entre les deux : « Sous contrôle ».

## Marge : statut de cible (§ 21.bis)

« Cible atteinte » ou « Sous la cible » seulement si une cible est validée dans les seuils tarifaires du site ; sinon le taux est montré seul avec « objectif à définir » et le statut reste « Non évaluée ». Les anomalies de Marge+ ne changent jamais ce statut : elles sont comptées à part, en nombre et en euros, dans la lecture Maîtrise. La lecture 2 (évolution) du § 19.2 est « non mesurée » : aucun moteur existant ne la fournit. La lecture 4 (potentiel) est le gain estimé de Marge+, étiqueté « estimé » avec son moteur et sa date, jamais dans le texte des anomalies.

## Commerce, maîtrise

Elle reste « non mesurée », comme dans le moteur actuel (point 2 du 7409676378) : aucune preuve que la maîtrise n'existe pas par nature pour Commerce. La couverture de la lecture Maîtrise le dit : « contrôles faits sur 4 des 5 secteurs concernés ».

### 1. Station stable

**Calcul actuel (moyenne unique)**

*cinq secteurs mesurés, performances proches de 0, maîtrise bonne.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 53 | 65 | 68 | Sous contrôle |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | 52 | 60 | 62 | Sous contrôle |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 67/100**, bandeau « À surveiller », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'entreprise est globalement sous contrôle sur les 5 secteurs mesurés aujourd'hui.

**Trois lectures (lot A)**

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | +1,0 % en volume sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Commerce | +1,0 % de chiffre d'affaires par rapport à la période comparable | non mesurée | Sous contrôle |
| Marge | 30,0 % (novembre 2026) pour un objectif de 28 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants +1,0 % en volume sur 7 jours ; Commerce +1,0 % de chiffre d'affaires par rapport à la période comparable ; Marge 30,0 % (novembre 2026) pour un objectif de 28 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 4 des 5 secteurs concernés. Non contrôlé : Commerce.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 22/11, Marge au 30/11, FDJ au 03/12, Opérations au 02/12. Commerce : maîtrise non mesurée.

### 2. Baisse d'activité

**Calcul actuel (moyenne unique)**

*carburants −12 % et commerce −10 % sur la période, maîtrise bonne.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 25 | 65 | 40 | À relancer |
| Commerce | 25 | non mesurée | 25 | À relancer |
| Marge | 52 | 60 | 62 | Sous contrôle |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 55/100**, bandeau « Priorité élevée », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'activité progresse de façon inégale : Carburants, Commerce sont à surveiller. Priorité : écart carburant à traiter et activité commerciale en repli.

**Trois lectures (lot A)**

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | −12,0 % en volume sur 7 jours | aucune anomalie confirmée | À relancer |
| Commerce | −10,0 % de chiffre d'affaires par rapport à la période comparable | non mesurée | À relancer |
| Marge | 30,0 % (novembre 2026) pour un objectif de 28 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants −12,0 % en volume sur 7 jours ; Commerce −10,0 % de chiffre d'affaires par rapport à la période comparable ; Marge 30,0 % (novembre 2026) pour un objectif de 28 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 4 des 5 secteurs concernés. Non contrôlé : Commerce.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 22/11, Marge au 30/11, FDJ au 03/12, Opérations au 02/12. Commerce : maîtrise non mesurée.

### 3. Problème de contrôle confirmé

**Calcul actuel (moyenne unique)**

*écart de caisse récurrent (30 €/jour) et 2 écarts critiques en Opérations, performances correctes ailleurs.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 53 | 65 | 68 | Sous contrôle |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | 52 | 60 | 62 | Sous contrôle |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 0 | 0 | À corriger |

**Indice Boussole : 49/100**, bandeau « Priorité élevée », 5 secteurs sur 5 mesurés.

*Verdict actuel :* L'activité progresse de façon inégale : Opérations nécessite une correction. Priorité : écarts de caisse à corriger.

**Trois lectures (lot A)**

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | +1,0 % en volume sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Commerce | +1,0 % de chiffre d'affaires par rapport à la période comparable | non mesurée | Sous contrôle |
| Marge | 30,0 % (novembre 2026) pour un objectif de 28 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | écart de caisse moyen 30 €/jour ; 2 écarts de caisse critiques | À corriger |

1. **Maîtrise opérationnelle** : 2 anomalies confirmées : Opérations : écart de caisse moyen 30 €/jour ; Opérations : 2 écarts de caisse critiques. Non contrôlé : Commerce.
2. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants +1,0 % en volume sur 7 jours ; Commerce +1,0 % de chiffre d'affaires par rapport à la période comparable ; Marge 30,0 % (novembre 2026) pour un objectif de 28 % ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 22/11, Marge au 30/11, FDJ au 03/12, Opérations au 02/12. Commerce : maîtrise non mesurée.

### 4. Couverture partielle

**Calcul actuel (moyenne unique)**

*FDJ sans quart contrôlé et Carburants sans relevé : deux secteurs sans aucune dimension mesurée.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | non mesurée | non mesurée | non calculée | Données insuffisantes |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | 52 | 60 | 62 | Sous contrôle |
| FDJ | non mesurée | non mesurée | non calculée | Données insuffisantes |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 67/100**, bandeau « À surveiller », 3 secteurs sur 5 mesurés.

*Verdict actuel :* L'entreprise est globalement sous contrôle sur les 3 secteurs mesurés aujourd'hui.

**Trois lectures (lot A)**

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | non mesurée | non mesurée | Données insuffisantes |
| Commerce | +1,0 % de chiffre d'affaires par rapport à la période comparable | non mesurée | Sous contrôle |
| Marge | 30,0 % (novembre 2026) pour un objectif de 28 % | aucune anomalie confirmée | Cible atteinte |
| FDJ | non mesurée | non mesurée | Données insuffisantes |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 2 secteurs sur 4 mesurés : Commerce +1,0 % de chiffre d'affaires par rapport à la période comparable ; Marge 30,0 % (novembre 2026) pour un objectif de 28 %. Non mesurée : Carburants et FDJ.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 2 des 5 secteurs concernés. Non contrôlé : Carburants, Commerce et FDJ.
3. **Fiabilité des données** : 3 secteurs sur 5 mesurés. Données : Commerce au 22/11, Marge au 30/11, Opérations au 02/12. Carburants : performance non mesurée ; Carburants : maîtrise non mesurée ; Commerce : maîtrise non mesurée ; FDJ : performance non mesurée ; FDJ : maîtrise non mesurée.

### 5. Marge sans cible validée

**Calcul actuel (moyenne unique)**

*taux de marge mesuré, aucune cible validée dans les seuils tarifaires du site : le taux est montré seul, sans statut de cible.*

| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |
|---|---|---|---|---|
| Carburants | 53 | 65 | 68 | Sous contrôle |
| Commerce | 53 | non mesurée | 53 | Sous contrôle |
| Marge | non mesurée | non mesurée | non calculée | Non évaluée |
| FDJ | 53 | 60 | 63 | Sous contrôle |
| Opérations | non mesurée | 87 | 87 | Sous contrôle |

**Indice Boussole : 68/100**, bandeau « À surveiller », 4 secteurs sur 5 mesurés.

*Verdict actuel :* L'entreprise est globalement sous contrôle sur les 4 secteurs mesurés aujourd'hui.

**Trois lectures (lot A)**

| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |
|---|---|---|---|
| Carburants | +1,0 % en volume sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Commerce | +1,0 % de chiffre d'affaires par rapport à la période comparable | non mesurée | Sous contrôle |
| Marge | 30,0 % (novembre 2026), objectif à définir | aucune anomalie confirmée | Non évaluée |
| FDJ | +1,0 % de chiffre d'affaires sur 7 jours | aucune anomalie confirmée | Sous contrôle |
| Opérations | sans objet | aucune anomalie confirmée | Sous contrôle |

1. **Performance économique** : 4 secteurs sur 4 mesurés : Carburants +1,0 % en volume sur 7 jours ; Commerce +1,0 % de chiffre d'affaires par rapport à la période comparable ; Marge 30,0 % (novembre 2026), objectif à définir ; FDJ +1,0 % de chiffre d'affaires sur 7 jours.
2. **Maîtrise opérationnelle** : Aucune anomalie confirmée, contrôles faits sur 4 des 5 secteurs concernés. Non contrôlé : Commerce.
3. **Fiabilité des données** : 5 secteurs sur 5 mesurés. Données : Carburants au 03/12, Commerce au 22/11, Marge au 30/11, FDJ au 03/12, Opérations au 02/12. Commerce : maîtrise non mesurée.

## Ce que les simulations montrent

- **Station stable** : le calcul actuel affiche 67 sur 100 et le bandeau « À surveiller » alors que les cinq secteurs sont « Sous contrôle ». Les trois lectures disent : quatre performances proches de zéro, aucune anomalie, cinq secteurs sur cinq mesurés, Commerce non contrôlé.
- **Baisse d'activité** : le bandeau passe à « Priorité élevée » alors qu'aucun contrôle n'est en défaut. Les trois lectures nomment Carburants et Commerce en baisse et ne déclarent aucune anomalie.
- **Problème de contrôle confirmé** : la cause (Opérations) est noyée dans une moyenne de cinq notes. Les trois lectures la mettent en première ligne : la Maîtrise passe avant la Performance (§ 17.2).
- **Couverture partielle** : le calcul actuel affiche une note sur 3 secteurs sans dire quelles dimensions manquent. Les trois lectures nomment les secteurs non mesurés.
- **Marge sans cible validée** : le taux est montré seul, « objectif à définir », statut « Non évaluée », aucune note.

Les chiffres sont inventés ; seul le mécanisme est montré.
