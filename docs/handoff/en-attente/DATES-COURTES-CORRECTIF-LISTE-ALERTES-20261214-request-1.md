<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409 -->
# DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214 : liste de priorité courte, alerte des produits périmés, alerte de contrôle ancien

Déposée le 14/12/2026 par CC, sur demande du gérant (14/12, 11 h 30) relayée par Guardian ([409#issuecomment-7704324659](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704324659)). **Lot correctif distinct : il ne rouvre pas** `DATES-COURTES-LOT5-PREVENTION-PERTES-20261122`, clos par sa decision-1. La partie page seule (liste courte, filtre, tri, recherche) peut être codée en parallèle (ordre [409#issuecomment-7704660846](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704660846), point 1) ; les trois alertes relèvent du lot 2 de Cockpit.

## Origine
Recette de Guardian sur la version servie, condition 1 de la decision-1 du lot 5 ([409#issuecomment-7704211838](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704211838)) : la « Liste de priorité » montre 120 produits « À vérifier », jusqu'à une DLC à 1 243 jours, sans recherche, tri ni filtre. Dernier relevé DLC le 04/12 : dix jours sans contrôle ; neuf produits périmés depuis 2 à 11 jours d'après ce relevé.

## 1. Liste de priorité (`NEXUS-Dates-Courtes-v1.html`) : courte, avec filtre d'horizon
- Filtre d'horizon de date limite, choix unique en tête de liste : « Moins de 2 mois » (60 jours, **par défaut**, règle du CDC v4, l. 60), « Moins de 3 mois », « Moins de 6 mois », « Plus de 6 mois », « Tout ». Le nombre de produits s'affiche sur chaque choix. Les périmés sont toujours inclus, sauf « Plus de 6 mois ».
- Dans « Moins de 2 mois », groupes du CDC v4 : périmés, 0 à 7 jours, 8 à 30 jours, 31 à 60 jours. Ordre : périmés, puis jours croissants, puis quantité décroissante.
- Tri au choix : date limite (par défaut), quantité, valeur, ancienneté du relevé. Recherche par nom de produit ou EAN.
- Dix premières lignes visibles, puis « Voir les N autres » (règle du référentiel pour les listes de plus de 10 lignes).
- Les compteurs « À traiter », « À vérifier » et « À certifier » restent tels quels. La lecture financière A, B, C, D ne change pas.

## 2. Les trois alertes arrivent dans Cockpit, jamais dans Pulse
Décision du gérant ([409#issuecomment-7704567128](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704567128)) : Cockpit est le lieu de l'action ; **Pulse ne les duplique pas** (ni ligne dans « Mes priorités », ni compteur). Une seule fonction calcule les trois alertes, dans un module de données Dates courtes, en lecture seule, source et date du relevé affichées. Tant que les quatre groupes n'existent pas (lot 1 de la refonte), elles entrent dans le plan d'exploitation de Cockpit comme candidats normalisés d'un moteur `dates_courtes`, avec la règle de rang existante ; le lot 2 posera la règle de classement.
- **« N produits périmés à retirer ou vérifier »** : groupe Agir. Au moins un produit dont la date limite est dépassée dans le dernier relevé ; le lien mène à la liste filtrée sur les périmés. Calculée chaque jour, **indépendante** du délai de contrôle.
- **« N produits arrivent à date limite d'ici 14 jours »** : groupe Organiser. Au moins un produit dont la date limite tombe dans les 14 jours à venir (de 0 à 14 jours, périmés exclus) ; donne la date la plus proche ; le lien mène à la liste filtrée sur ces produits.
- **« Contrôle des dates courtes à faire »** : groupe Organiser. Décision du gérant ([409#issuecomment-7704501357](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7704501357)) : **aucune tournée terminée depuis 15 jours**, à la cadence des passations de commande fournisseurs ; « Dernier contrôle des dates courtes le JJ/MM : à refaire ».
- Règle du CDC v4 pour les deux premières : si le relevé a plus de 7 jours, le libellé dit « présence à vérifier », jamais une demande de retrait.
- Complément facultatif soumis au gérant, **pas codé tant qu'il n'a pas répondu** : un rappel daté avant chaque passation, lu dans la table `rappels` (« passation de commande fournisseurs »).

## Cadre
- Lecture seule pour les alertes. Si une RPC de lecture est nécessaire : migration revue, `security invoker`, filtrée par site, sans privilège nouveau.
- Aucune action déclenchée automatiquement. « Décider une action » reste désactivé jusqu'au lot 6.
- Skill `nexus-design-experience`, référentiel v1.2 ; la spécification tient lieu de fiche, les règles sont citées dans la PR.
- Épreuves supplémentaires : bords à 14 et 15 jours, périmés exclus de l'alerte à 2 semaines, aucune alerte Dates courtes dans Pulse. Épreuves : filtre et nombres par horizon (bords à 59, 60, 61, 90, 180 et 181 jours) ; ordre du CDC ; dix lignes puis « Voir les autres » ; alerte présente ou absente selon les périmés et l'âge du relevé ; même texte dans Pulse et Cockpit.

## Contrat attendu
- OWNER_NEXT : Guardian (revue de la PR).
- STOP : aucune fusion, migration ni écriture en Production sans autorisation distincte du gérant.
