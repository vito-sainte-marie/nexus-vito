# Banc de fumée Playwright : fiche de conception (doc seule)

Statut : proposition, aucun code. Auteur : CC. Jugement : Guardian, puis gérant.

## Pourquoi
Les suites actuelles lisent des fichiers. #410 (30/11) a passé la CI puis cassé Brief et Accueil en ligne (« Configuration absente ») ; #448 a corrigé et laissé un `document.write` sous `defer` que seul un navigateur voit. Il manque une épreuve qui charge les pages réelles.

## Ce que le banc contrôle, page par page
1. **Chargement réel** de chaque écran publié (liste tirée de l'arbre construit, pas écrite à la main).
2. **Globales `Nexus*` essentielles** : par page, une liste attendue (config, auth, version). Une globale absente = rouge.
3. **Erreurs JS** : toute erreur console ou `pageerror` est comparée à une liste de référence versionnée (dont `nexus-carburants-p0-ui.js:151`). Nouvelle erreur = rouge ; erreur de la liste disparue = signal à nettoyer.
4. **Requêtes critiques** : les appels de config et d'auth aboutissent, aucun 4xx/5xx sur les ressources locales.
5. **Destinations** des liens et boutons de navigation : cible existante dans l'arbre construit.
6. **Rôles** : un parcours court par rôle ; ce qu'un rôle ne doit pas voir est absent.
7. **Version servie** : `nexus-build.js` correspond au commit testé.

## Enseignements de #410 et #448 (à encoder comme épreuves)
- La configuration se charge avant `nexus-auth.js`, même sous `defer`.
- Aucun `document.write` sous `defer`.
- Globaux attendus par page, vérifiés dans le navigateur.
- Contrôle de la page **connectée** (la page non connectée ne montrait pas l'incident).

## Où et quand
- Avant tout merge : exécution sur l'aperçu Test (jamais Production).
- Après déploiement : passe en **lecture seule** sur la page en ligne (chargement, globales, erreurs, version), sans écriture ni compte privilégié.
- Règle de Guardian : pas de nouvelle fusion de #410 sans épreuve verte et contrôle de la page en ligne juste après déploiement.

## Comptes de test
Un compte par rôle, créé sur Test. Identifiants dans les secrets CI uniquement, jamais dans le dépôt ni dans un commentaire ; Guardian ne saisit aucun identifiant. Création et secrets : GO du gérant.

## Hors périmètre
Code du banc, nouvelle boucle automatique, toute lecture ou écriture en Production.

## Critère de réussite
Rejouer #410 sur une branche jetable : le banc doit rougir avant le merge.
