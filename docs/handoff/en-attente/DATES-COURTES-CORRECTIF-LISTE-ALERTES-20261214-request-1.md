<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214 : liste de priorité courte, alerte des produits périmés, alerte de contrôle ancien

Déposée le 14/12/2026 par CC, sur demande du gérant (14/12, 11 h 30) relayée par Guardian ([409#issuecomment-7704324659](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704324659)). **Lot correctif distinct : il ne rouvre pas** `DATES-COURTES-LOT5-PREVENTION-PERTES-20261122`, clos par sa decision-1. Il passe **après** `COCKPIT-REFONTE-20261214` (lot 0 bis) et après la fusion de #575, pour éviter les conflits sur Pulse et Cockpit.

## Origine
Recette de Guardian sur la version servie, condition 1 de la decision-1 du lot 5 ([409#issuecomment-7704211838](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704211838)) : la « Liste de priorité » montre 120 produits « À vérifier », jusqu'à une DLC à 1 243 jours, sans recherche, tri ni filtre. Dernier relevé DLC le 04/12 : dix jours sans contrôle ; neuf produits périmés depuis 2 à 11 jours d'après ce relevé.

## 1. Liste de priorité (`NEXUS-Dates-Courtes-v1.html`) : courte, avec filtre d'horizon
- Filtre d'horizon de date limite, choix unique en tête de liste : « Moins de 2 mois » (60 jours, **par défaut**, règle du CDC v4, l. 60), « Moins de 3 mois », « Moins de 6 mois », « Plus de 6 mois », « Tout ». Le nombre de produits s'affiche sur chaque choix. Les périmés sont toujours inclus, sauf « Plus de 6 mois ».
- Dans « Moins de 2 mois », groupes du CDC v4 : périmés, 0 à 7 jours, 8 à 30 jours, 31 à 60 jours. Ordre : périmés, puis jours croissants, puis quantité décroissante.
- Tri au choix : date limite (par défaut), quantité, valeur, ancienneté du relevé. Recherche par nom de produit ou EAN.
- Dix premières lignes visibles, puis « Voir les N autres » (règle du référentiel pour les listes de plus de 10 lignes).
- Les compteurs « À traiter », « À vérifier » et « À certifier » restent tels quels. La lecture financière A, B, C, D ne change pas.

## 2. Alerte « produits périmés »
Quand le dernier relevé compte au moins un produit dont la date limite est dépassée, une priorité remonte dans Pulse (« Mes priorités ») et une action dans Cockpit : « N produits périmés à retirer ou vérifier ». Le lien mène à la liste filtrée sur les périmés. Règle du CDC : un relevé de plus de 7 jours donne « présence à vérifier », jamais une demande de retrait. **Une seule fonction pour Pulse et Cockpit** (une seule voix), avec la source et la date du relevé.

## 3. Alerte « contrôle ancien »
Décision du gérant ([409#issuecomment-7704501357](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704501357)) : rappel **tous les 15 jours**, à la cadence des passations de commande fournisseurs (elle remplace le seuil de 7 jours proposé d'abord). L'alerte se déclenche quand **aucune tournée n'a été terminée depuis 15 jours** : une priorité remonte, « Dernier contrôle des dates courtes le JJ/MM : à refaire ». L'alerte « produits périmés » (point 2) reste **indépendante de ce délai** : elle se calcule chaque jour sur les dates limites du dernier relevé.

Complément facultatif soumis au gérant par Guardian, **pas codé tant qu'il n'a pas répondu** : un rappel daté avant chaque passation, lu dans la table `rappels` (« passation de commande fournisseurs »).

## Cadre
- Lecture seule pour les alertes. Si une RPC de lecture est nécessaire : migration revue, `security invoker`, filtrée par site, sans privilège nouveau.
- Aucune action déclenchée automatiquement. « Décider une action » reste désactivé jusqu'au lot 6.
- Skill `nexus-design-experience`, référentiel v1.2 ; la spécification tient lieu de fiche, les règles sont citées dans la PR.
- Épreuves : filtre et nombres par horizon (bords à 59, 60, 61, 90, 180 et 181 jours) ; ordre du CDC ; dix lignes puis « Voir les autres » ; alerte présente ou absente selon les périmés et l'âge du relevé ; même texte dans Pulse et Cockpit.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
