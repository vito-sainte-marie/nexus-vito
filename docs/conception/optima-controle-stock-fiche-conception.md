# OPTIMA-CONTROLE-STOCK : fiche de conception

Statut : fiche de conception, aucune ligne de code dans ce tour. Squelette poussé d'abord, complété par petits commits.
Source : décision du gérant relayée par Guardian (commentaire 7857951473, 18/12/2026) : la carte regroupée « théorique seul » (A7) vit dans Optima, à la condition « je ne veux pas que cette page soit surchargée ».
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 et skill `nexus-design-experience`.
Site : « le site pilote ». Aucun nom réel, aucun chiffre inventé, aucune lecture de base.

## 1. Fiche au format du référentiel (section 7)

```markdown
### Fiche de conception : Optima, ligne « produits à contrôler avant réassort »
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3
```

1. **Utilisateur cible** : gérant et manager (la page est ouverte à ces deux rôles et au créateur, `peutVoirAchats`, `NEXUS-Achats-v1.html:451-456`).
2. **Besoin principal** : savoir, au moment où l'on prépare une commande, que le stock de certains produits n'est connu que par un chiffre importé et n'a pas été contrôlé physiquement, pour ne pas décider d'un réassort sur cette base.
3. **Trois informations à comprendre en premier** : le nombre de produits concernés ; qu'il faut les contrôler avant de commander ; où voir lesquels.
4. **Actions possibles** : « Voir » (ouvre la liste des produits au niveau 3, sur place). Aucune autre action : pas de commande, pas de saisie, pas de validation (le contrôle physique se fait dans Inventaire, hors de ce lot).
5. **Canevas** : l'espace « Simulateur » d'Optima (la préparation de commande), une seule ligne compacte au-dessus des paramètres. Blocs écartés : en-tête (inchangé), cartes d'indicateurs de la Vue d'ensemble (aucune), bloc Conseiller.
6. **Composants réutilisés** : `.carte-op` (`NEXUS-Achats-v1.html`), bouton `.ach-btn` ou `.ach-lien` déjà présents dans le Simulateur, moteur de stock `nexus-stock-moteur.js` (déjà chargé par Optima, ligne 416), liste `nexus-reappro-carte-liste.js` et son `.css` de #671 (voir 7), `nexus-vocabulaire.js` (voir 2.5 et 5).
7. **Réservé aux détails** : la liste des produits, sa recherche et son tri (niveau 3, dépli).
8. **Premier écran à 375 x 812 et 1280 x 800** : **identique à aujourd'hui**. Le premier écran d'Optima est la Vue d'ensemble (en-tête photo, trois cartes de navigation, bande, panneau « Où en suis-je ? »). La ligne n'est pas dans ce panneau : elle est dans le Simulateur, qui n'est affiché qu'après un clic sur la carte « Anticiper ». Quand n = 0, rien n'existe nulle part.
9. **États** : chargement (rien, pas de squelette), aucune donnée ou n = 0 (rien), erreur (une phrase lisible, sans bloquer la préparation), donnée non fiable (voir 4).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : schéma en texte en 3.3 ; pas de capture, aucun code dans ce tour.

## 2. État actuel d'Optima, lu dans le code
## 3. Emplacement exact de la ligne
## 4. États
## 5. Vocabulaire
## 6. Niveau 3 : dépli ou panneau
## 7. Lecture de la carte regroupée : ce qui est réutilisable
## 8. Accessibilité, jetons, mouvement
## 9. Les cinq règles de non-surcharge, et la règle 12.10
## 10. Épreuve de non-régression du premier écran
## 11. Protocole de mesure des performances (pour Guardian)
## 12. Découpage en incréments
## 13. Arbitrages pour le gérant
## 14. Ce qu'on ne fait pas
## 15. Compte rendu de conformité
