# Fiche de conception : remplacement d'une période d'import

Statut : conception seulement. Aucun code, aucune migration, aucune écriture en Production. Demandée par Guardian sur #409 (comment 7313989031), à relire avant tout développement.

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1

## Pourquoi

L'import des ventes ne remplace que les lignes de la même station et de la même période exacte (`periode_debut`, `periode_fin`). Une période qui en recoupe une autre sans lui être identique s'ajoute. L'écran d'import (`NEXUS-Import-v1.html`, `detecterChevauchement`) prévient mais ne bloque jamais. Résultat observé en Production : un premier lot S2 (10/11 au 30/11) a été publié « constaté » à 21 jours sur 30.

Règle provisoire, sans code : à partir de décembre, le gérant importe par mois civil (1er au dernier jour) et ne réimporte rien d'ancien. Cette fiche décrit l'outil qui permet de corriger un import ancien le jour où il le faudra.

## Audit en lecture seule : qui additionne des périodes qui se recoupent

Lecture du code seulement, aucune lecture de données de Production.

| Page ou module | Lecture de `products` | Additionne des périodes qui se recoupent ? |
|---|---|---|
| Rapport Direction, trajectoire (`regrouperParMoisCalendaire`, `chargerTrajectoire`) | toutes les lignes, regroupées par mois du début de période | **Oui.** 10/11–30/11 et 01/11–30/11 donnent deux blocs du même mois, CA et marge sommés. Seuls les blocs à cheval sur deux mois sont comptés comme partiels. |
| Stock, Scanner stock, candidats stock du Brief et du Conseiller (`calculerAnalyseStock`, `chargerCandidatsStock`) | toutes les lignes, sans filtre de période | **Oui.** `quantiteVendueTotale` somme les quantités de tous les imports de l'article. |
| Risques (`chargerMargeCategoriePeriode`) | filtre sur `periode_debut` seul | **Partiellement.** Deux périodes de même début et de fin différente sont sommées. |
| Scanner (`analyserPeriodes`) | période d'affichage et paire exactes | Non. Le chevauchement de la paire est signalé (`qualiteComparaison`), pas corrigé. |
| Produits (`listerPeriodesBrutes`, `lirePeriodeBrute`) | une période exacte et sa paire | Non. |
| Rayon (`construireRayonsDepuisLignes`) | `analyserPeriodes`, mode « dernières » | Non, mais la paire de comparaison peut se recouper : distorsion signalée, non corrigée. |
| Rapport (CA et marge par période) | période exacte | Non. |
| Brief, marge (`chargerProduitsLignes`) | toutes les lignes puis `analyserPeriodes` | Non. |
| Marge+ de l'accueil (`chargerMargePlusHome`, `resumerMargeImport`) | `analyserPeriodes`, une période d'affichage | Non. |
| Tempo (`calculerPeriodesProduitsAppel`) | une clé `debut|fin` par période | Non. |
| S2 Produits, résultats officiels (S2.1) | union des jours couverts, refus si chevauchement | Non. Les lignes de vente sont « non mesuré » tant que deux imports se recoupent. |

Conclusion : deux lecteurs additionnent à tort (Rapport Direction, analyse de stock) et un troisième de façon partielle (Risques). Le remplacement ne les corrige pas, il supprime la cause. Les corriger à la lecture est un lot distinct, à arbitrer.

## 1. Utilisateur cible

Gérant. Droit réservé : ni employé ni manager.

## 2. Besoin principal

Remplacer une ou plusieurs périodes d'import existantes par un import mensuel propre, en voyant ce qui disparaît avant de confirmer.

## 3. Trois informations à comprendre en premier

1. Les périodes d'import de la station, avec les dates, le nombre de lignes et le CA de chacune.
2. Celles qui se recoupent, signalées en état « à corriger ».
3. Ce que la confirmation supprime, ligne à ligne, avant qu'elle ne soit possible.

## 4. Actions possibles

- Cocher une ou plusieurs périodes à remplacer.
- Importer le fichier mensuel qui les remplace (destination : l'écran d'import existant).
- Voir les lignes touchées (destination : la liste détaillée de la sélection).
- Confirmer le remplacement (bouton actif seulement après lecture du récapitulatif).
- Annuler (retour à la liste, rien n'est écrit).

## 5. Canevas

Page de contrôle avec action, sous Import. Blocs retenus : A identité (station, rôle), B synthèse (n périodes, n chevauchements), D actions (sélection, confirmation), E détails (lignes touchées, journal). Bloc C Conseiller écarté : l'écran ne conseille pas, il exécute une décision du gérant.

## 6. Composants réutilisés

`nexus-theme.js` (jetons `--t-*`), `nexus-badge-etat.js` pour les états, la liste de périodes de l'écran d'import, `NexusPeriodes` pour le calcul des chevauchements (une seule règle, pas de copie).

## 7. Réservé aux détails

Liste des lignes supprimées, empreinte du lot remplaçant, journal des remplacements passés, lots S2 déjà publiés qui référencent la période.

## 8. Premier écran à 375 × 812 et 1280 × 800

Sans défiler : le titre, le nombre de périodes et de chevauchements, la liste des périodes (une carte par période sur mobile, un tableau sur bureau) et le bouton « Remplacer » désactivé tant que rien n'est coché. La liste dépasse dix lignes : recherche et tri par date.

## 9. États

- Chargement : squelette de la liste.
- Aucune donnée : « Aucune période importée pour cette station » et lien vers l'import.
- Erreur : message et nouvelle tentative, aucune écriture.
- Donnée non fiable : une période dont les lignes ne se rattachent à aucune station connue est signalée, non remplaçable.

## 10. Exceptions à la charte

Aucune. Pas d'emoji pour les états, pas de bouton sans destination réelle.

## 11. Comportement et garanties (à porter par la base, pas par l'écran)

| Exigence | Conception |
|---|---|
| Une seule transaction | Une fonction `import_remplacer_periodes` en SECURITY DEFINER : suppression des périodes choisies et insertion du lot mensuel dans la même transaction. Échec = rien n'a changé. |
| Droit réservé au gérant et au manager de la station (décision du gérant du 01/12 à 22:47 et 22:49 : « Consulter et remplacer », car c'est lui qui pilote la station ; migration 20261202120000) | Contrôle du rôle dans la fonction (jamais seulement à l'écran), `search_path` fixé, droits révoqués à `public` et `anon`, accordés à `authenticated` seulement. |
| Aperçu avant écriture | Mode lecture qui renvoie les lignes touchées et le nombre de périodes ; la confirmation passe l'empreinte de cet aperçu, la fonction refuse si les données ont changé entre-temps. |
| Journal | Table append-only `import_remplacements` : qui, quand, station, périodes retirées, nombre de lignes, empreinte du lot remplaçant. Lecture gérant et manager de la station ; l'audit nomme le rôle de l'auteur (`role_auteur`). |
| Pas de recalcul automatique d'une période close | Si un lot S2 « constaté » (`periode_close`) référence une période remplacée, il n'est ni modifié ni recalculé : l'aperçu l'affiche, et le gérant décide de redemander une mesure. Les lots S1 restent append-only. |
| Pas de chevauchement résiduel | La fonction refuse un lot qui recoupe une période conservée. |
| Portée | Une station par appel, filtrée par `site`. Aucune opération sur plusieurs stations. |

## Ce qui manque avant le code

- Arbitrage du gérant sur le libellé et l'emplacement dans la navigation.
- Décision sur la correction à la lecture des deux lecteurs additifs (lot distinct).
- Épreuve sur Test : station fictive, deux périodes qui se recoupent, remplacement, vérification du journal et de l'absence de recalcul. Rien en Production sans GO distinct.

## Réalisation (lot « remplacement d'une période d'import »)

Complément Guardian 7314227540 : le remplacement accepte M périodes retirées contre N imports mensuels.

- Fonction `import_remplacer_periodes(site, periodes, batch_ids, apercu, empreinte, confirme_jours_perdus)`, migration `20261202090000`, journal append-only `import_remplacements`.
- La fonction calcule l'union des jours retirés moins l'union des mois importés. S'il reste des jours perdus, l'aperçu les affiche (nombre et plages) et la confirmation est refusée tant que la case « Je retire ces jours sans les remplacer » n'est pas cochée.
- Refus : lot hors mois civil complet, deux lots qui se recoupent, lot qui recoupe une période conservée, station différente de celle de l'auteur, rôle autre que gérant ou manager (employé, créateur seul).
- Aucun recalcul des lots S2 : ils sont listés dans l'aperçu.
- Épreuve Test : `supabase/epreuves/import_remplacer_periodes.sql`, 30 contrôles, 0 échec.
- Écran : `NEXUS-Import-Remplacement-v1.html`, sous Import, lien « Remplacer des périodes » depuis `NEXUS-Import-v1.html`. Libellé et emplacement à confirmer par le gérant via Guardian.
- Hors lot : la correction à la lecture des deux lecteurs additifs (Rapport Direction, analyse de stock) et du lecteur partiel (Risques), à inscrire au portefeuille.
