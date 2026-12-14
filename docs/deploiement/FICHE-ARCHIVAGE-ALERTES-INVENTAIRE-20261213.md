### Fiche : archivage des 325 alertes d'inventaire critiques anciennes (décision du gérant du 13/12/2026)

Données seulement : un script SQL (`archivage-alertes-inventaire-critiques-20261213.sql`) et son retour arrière exact (`retour-arriere-archivage-alertes-inventaire-critiques-20261213.sql`), exécutés par Guardian, Test puis Production. Aucune migration, aucune suppression.

#### Ce que l'archivage déclenche, et ne déclenche pas

**Aucun trigger** sur `inventaire_alertes` (catalogue de Test et migrations du dépôt) : un UPDATE de statut ne déclenche ni régularisation, ni journal, ni compteur, ni notification. Les compteurs sont lus à la demande.

Le statut `archivee` existe déjà dans la contrainte de la table (migration du 30/08/2026). **Aucun code applicatif ne l'écrit** : le script est le seul à le faire.

| Lecteur | Statuts lus | Effet de l'archivage |
|---|---|---|
| Pulse et Brief : décomptes « alertes d'inventaire » et « critiques » (`nexus-brief-donnees.js`) | `ouverte`, `controle_manager_requis` | Les 325 ne sont plus comptées : c'est l'effet voulu. |
| Inventaire manager : alertes à traiter du quart et de la période (`nexus-inventaire-manager-donnees.js`), plan d'inventaire (`nexus-inventaire-plan-donnees.js`), qualification du domaine Inventaire de Pulse (`nexus-risques-donnees.js`, 30 jours) | `ouverte`, `en_cours`, `sous_observation`, `controle_manager_requis` | Elles disparaissent des listes à traiter. |
| Inventaire manager : historique des décisions de la période | `resolue`, `archivee`, `ignoree` | Elles y apparaîtront comme décisions, avec la phrase du gérant. |
| Revue d'inventaire générée (`_generate_inventory_review_core`, base) | `archivee` rangée parmi les « résolues » | Pour les périodes qui contiennent ces alertes, elles passent de « ouvertes » à « résolues » dans les totaux de la revue. |

Deux effets à connaître :
- **Cycle d'observation** : les 3 alertes `controle_manager_requis` archivées ne sont plus retrouvées comme « alerte existante » (`NEXUS-Inventaire-v1.html`, statuts `sous_observation` et `controle_manager_requis`). Un nouvel écart sur ces produits repartira à la première observation au lieu de rester escalé.
- **Récurrence** : l'historique des écarts récents (14 jours, `type_alerte = 'ecart_ouverture'`) ne filtre pas le statut : les alertes archivées de ces 14 jours y comptent encore. Sans conséquence au-delà.

Les gardes de doublon de la base (`cloture_incomplete`, `cloture_en_retard`, `anomalie_repetee`) ne regardent que `ouverte` et `en_cours` : une alerte archivée ne bloque pas la création d'une nouvelle alerte si la situation se reproduit.

#### Convention retenue
Comme pour une alerte `resolue` : `resolue_le = now()`, et la phrase « Archivée sur décision du gérant du 13/12/2026 (stock ancien jamais traité) » dans `resolution`, suivie de l'ancienne résolution s'il y en avait une (aucune information perdue). `assignee_a` n'est pas renseigné : personne n'a traité ces alertes. Aucune ligne de journal n'est écrite (l'écran d'inventaire en écrit une à chaque résolution manuelle ; ici la traçabilité est portée par la ligne elle-même) : à dire si un journal est souhaité.

#### Garde-fous du script
- Périmètre : `site = 'vito-sainte-marie'`, `gravite = 'critique'`, `statut in ('ouverte','controle_manager_requis')`, `cree_le` avant le 13/12/2026 à 00 h (heure de Paris). Les 125 alertes « attention » et les 22 « sous_observation » ne sont jamais ciblées.
- Une seule instruction atomique, gardée : elle ne modifie **rien** si le nombre de lignes de la portée n'est pas exactement 325 (valeur `attendu`, à changer seulement si Guardian constate un autre nombre). Donc sans effet sur Test (portée : 0 ligne) et **idempotente** (une 2e exécution trouve 0 ligne).
- Contrôle avant, contrôle après (restant dans la portée = 0, archivées par ce script = 325, comptes par statut et gravité inchangés pour le reste).
- Retour arrière exact : le script rend un instantané JSON (identifiant, statut, résolution, commentaire, date de résolution d'avant) à conserver ; le script de retour arrière le rejoue et ne touche que les lignes encore archivées avec la phrase du gérant.

#### Vérifié
- Syntaxe du script exécutée sur Test (portée 0 : sans effet, comme attendu).
- Comportement éprouvé sur une **table temporaire** de Test (annulée, rien conservé) avec 8 lignes factices : 3 archivées (dont une avec ancienne résolution rappelée), les 5 autres intactes (« attention », « sous_observation », créée après la date, déjà résolue, autre site) ; 2e exécution sans effet ; retour arrière avec l'instantané : table identique à l'origine.
- 22 épreuves de texte et de lecteurs (`test_archivage_alertes_inventaire_critiques_20261213.js`), mutants inclus.

Rien n'a été lu ni modifié en Production.
