# SUIVI-PAGES-CONSULTEES : fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 7), skill `nexus-design-experience`.

Statut : **fiche de conception seule. Aucun code, aucune migration, aucune base, aucune lecture de Production, aucune donnée réelle.** Tous les sites, comptes et chiffres de ce document sont fictifs ou posés comme hypothèses nommées. La fiche attend la relecture de Guardian ; la migration, sur Test, ne vient qu'après GO du gérant.

Origine : demande du gérant relayée par Guardian (commentaire 7888936678). Aujourd'hui NEXUS ne garde aucune trace des pages ouvertes : l'usage ne se mesure qu'à partir des actions enregistrées, et un employé qui consulte sans rien saisir n'apparaît nulle part.

## 0. En une page

- **Quoi** : une table `pages_consultees`, une ligne par ouverture de page (dédoublonnée sur 5 minutes), qui garde quatre choses : le site, l'employé, le nom de la page, l'heure. Rien d'autre.
- **Comment on écrit** : un point d'entrée unique dans `nexus-auth.js` (déjà chargé par les 71 pages), appelé à la fin de `nexusRequireAuth`, en tâche de fond, sans attendre et sans jamais gêner la page. Aucune des 71 pages n'est modifiée à la main : seul le `?v=` de `nexus-auth.js` change, par script, comme pour #681 et #682.
- **Où se fait le dédoublonnage** : recommandation en deux étages. Le client n'envoie pas deux fois la même page dans les 5 minutes (économie de requêtes). La base garantit « au plus un événement par tranche de 5 minutes » par un index unique et `on conflict do nothing`. Pas de RPC, donc **aucun privilège nouveau**. Le coût et le défaut de cette garantie (tranches fixes, pas fenêtre glissante) sont exposés en 3.2 et soumis à arbitrage (A2).
- **Sécurité** : insertion par l'employé connecté, pour lui-même et pour son site, sans pouvoir fixer l'heure ; lecture par le gérant du site et le créateur autorisé ; ni mise à jour ni suppression par l'application ; TRUNCATE fermé ; `anon` fermé.
- **Conservation** : 90 jours proposés, purge quotidienne par `pg_cron` (déjà utilisé dans le dépôt) sous le rôle propriétaire, sans `DELETE` ouvert à l'application. À arbitrer par le gérant.
- **Volume** : de l'ordre de quelques centaines d'événements par jour et par station, une centaine de milliers de lignes au plus sur 90 jours, 30 Mo au plus (calcul visible en 5).
- **Écran** : une page dédiée du gérant, atteinte par un lien depuis la section « Équipe et horaires » de Paramètres Station. Résumé par personne d'abord, détail à la demande.
- **Point hors compétence technique** : un suivi des consultations par employé est une donnée personnelle. La section 9 pose ce qui est à décider par le gérant (information des employés, finalité écrite, ce qu'on a le droit d'en faire). Elle ne prétend pas que le dispositif est conforme à une règle juridique.

## 1. Fiche de conception (gabarit de la section 7)

1. **Utilisateur cible** : gérant (lecture). Les employés de tous rôles sont les personnes observées ; ils n'ont aucun écran.
2. **Besoin principal** : savoir qui a ouvert quelles pages de NEXUS, et quand, sur une période, y compris sans rien saisir.
3. **Trois informations à comprendre en premier** : (a) combien de personnes ont consulté NEXUS sur la période, (b) qui n'a rien ouvert, (c) la dernière consultation de chacun.
4. **Actions possibles** : choisir la période (7, 30, 90 jours) ; ouvrir le détail d'une personne (« Voir ») ; revenir à Paramètres Station. Aucune action d'écriture, aucune exportation dans ce lot.
5. **Canevas** : page de suivi à un seul bloc de lecture. Blocs retenus : A (question et période), B (résumé par personne). Détail en dépli sur place (même motif que la ligne d'Optima, #682). Écartés : graphique, classement, score, carte d'indicateurs.
6. **Composants réutilisés** : `.carte-op`, `.ach-btn`, jetons `--t-*`, coquille de page des pages de gestion, `nexusRequireGestion(employee, { createur: true })` pour le garde d'accès, `nexus-theme.js` (Jour et Nuit).
7. **Réservé aux détails** : la liste des pages ouvertes par une personne, avec l'heure ; la méthode de dédoublonnage ; la durée de conservation.
8. **Premier écran à 375 × 812 et 1280 × 800** : le titre, la période, la phrase de portée (« Les 30 derniers jours, N personnes ont ouvert NEXUS »), puis la liste des personnes avec nombre de jours de présence et dernière consultation. Sans défiler à 375 : la phrase de portée et les premières personnes.
9. **États** : chargement (rien, pas de squelette inventé), aucune donnée (phrase claire : le suivi démarre à telle date), erreur (phrase discrète, la page reste utilisable), donnée non fiable (voir 7.4 : un site dont le suivi n'est pas encore actif ne se présente jamais comme « personne n'a consulté »).
10. **Exceptions à la charte** : aucune.
11. **Maquette** : schéma textuel en 7.3 ; pas de prototype dans cette fiche.
