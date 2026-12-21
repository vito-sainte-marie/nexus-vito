# Fiche de conception : écran « Pages consultées » (SUIVI-PAGES-CONSULTEES, incrément 3)

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3. Complète la section 7 de la fiche générale (#684, `suivi-pages-consultees-fiche-conception.md`), qui décrit l'emplacement, la lecture et les états, mais pas la forme exigée par la section 7 du référentiel. Cette fiche la donne point par point, et fige ce que la fiche générale laissait ouvert (fonction de synthèse, vocabulaire). Arbitrages tenus : A1 page dédiée avec un seul lien depuis « Équipe et horaires » de Paramètres Station, A3 lecture du gérant du site et du créateur autorisé, A7 aucun export, A8 l'employé ne lit pas ses consultations, A9 tranché (mention sur l'écran de connexion), A12 noms.

## Fiche (forme du référentiel, section 7)

1. Utilisateur cible : gérant (et créateur dont l'accès au site est autorisé). Ni manager, ni employé.
2. Besoin principal : savoir qui a ouvert NEXUS sur une période, et quand.
3. Trois informations à comprendre en premier : combien de personnes ont ouvert NEXUS sur la période (« 11 sur 14 ») ; la période regardée (7, 30 ou 90 jours) ; pour chaque personne, le nombre de jours avec une page ouverte et la dernière ouverture.
4. Actions possibles : changer la période (7, 30, 90 jours, trois choix, aucun bouton sans effet) ; « Voir » les pages ouvertes par une personne (dépli sur place). Aucune écriture, aucun export, aucune suppression.
5. Canevas : saisie ou lecture de gestion, sous-page. Blocs A (identité compacte : titre, station, période) et B (une seule carte : « Qui a ouvert NEXUS, et quand ? »). Écartés : C (pas de Conseiller : aucun signal à conseiller, et tout signal serait un jugement sur une personne), D (pas de cartes d'espaces), E (le détail d'une personne est le dépli, un seul niveau).
6. Composants réutilisés : en-tête compact `nx-entete--compact` et `nexus-entete.css` (modèle de Mes objectifs), jetons `--t-*` Nuit et Jour du bloc de page (modèle de Mise en route), carte `.card`, ligne de chargement et squelette (`nexus-skeleton.js`, `nexus-reveal.js`), dépli sur place comme le dépli d'Optima (`aria-expanded`, `aria-controls`, région nommée), lexique à part (`nexus-vocabulaire-pages-consultees.js`, sur le modèle de `nexus-vocabulaire-stock-controle.js`). Composants nouveaux : aucun composant visuel nouveau, un module de lecture et de rendu `nexus-pages-consultees.js`.
7. Réservé aux détails : la liste des pages ouvertes par une personne (les 100 plus récentes de la période), derrière « Voir ».
8. Premier écran à 375 x 812 et 1280 x 800 : titre et station, choix de période, phrase de portée, phrase de conservation, début de la liste des personnes, sans défiler pour les premières lignes. À 1280 : une colonne de lecture de largeur limitée, jamais étirée.
9. États : chargement (squelette de la maison, titre et période déjà là) ; aucune donnée (« Le suivi a commencé le ... », jamais « personne n'a rien ouvert » avant la mise en service) ; erreur (phrase discrète `role="status"`, bouton « Réessayer ») ; donnée non fiable (« au moins » : une ouverture dont l'écriture a échoué n'est pas comptée, écrit une fois en tête). Accès réservé : phrase, aucune donnée lue.
10. Exceptions à la charte : aucune carte d'indicateur, aucun graphique, aucun Conseiller (écartés ci-dessus, raison écrite) ; liste de lignes, pas de tableau (le référentiel permet le tableau quand il est l'outil de travail : ici ce n'est pas le cas).
11. Maquette : schéma de la section 7.3 de la fiche générale, adapté ci-dessous. Aucune capture : aucun navigateur côté auteur, la recette visuelle Jour et Nuit à 375 et 1280 revient à Guardian.

## Ce que la fiche générale laissait ouvert, et ce que cette fiche retient

### Une fonction de synthèse, parce que la règle 12.4 l'exige

Le résumé par personne compte des jours distincts dans le fuseau de la station, des pages distinctes et une dernière ouverture. Le faire côté page serait un calcul dans une page, et un `select` agrégé côté client en est un. Une fonction de base est donc le seul chemin : `suivi_pages_resume(p_site text, p_jours integer)`, une seule voix.

- `SECURITY INVOKER` (modèle : `dates_courtes_suivi_controles`) : la RLS de l'appelant s'applique, la fonction ne contourne rien. Elle refuse en plus, explicitement, quiconque n'est ni gérant du site demandé ni créateur autorisé sur ce site (même condition que la politique de lecture), pour ne pas dépendre de la seule RLS de `employees`, qui laisse lire le manager.
- `p_jours` vaut 7, 30 ou 90 : la période est calculée une seule fois, par la fonction, dans le fuseau de la station (`sites.timezone`, source unique du découpage des journées, migration `20260905131500`). Aucun repli sur un fuseau écrit en dur : un site sans fuseau fait échouer la fonction, visiblement, au lieu de compter des jours faux.
- La fonction rend aussi les bornes de la période (instants) : le détail d'une personne les passe telles quelles, la page ne calcule aucune date.
- Pas de colonne générée ni d'index sur expression : aucune volatilité à discuter.
- Droits : `revoke` de `public`, `anon` et `authenticated`, puis `grant execute` à `authenticated` seul. Fonctions appelées par la fonction ou par la politique : `current_employee_role()`, `current_employee_site_id()`, `je_suis_createur()`, `EXECUTE` listé pour `authenticated` dans l'épreuve.

### Le détail d'une personne est une lecture simple, pas un calcul

`select page, vue_le from pages_consultees where employee_id = ... and vue_le >= borne_du and vue_le < borne_au order by vue_le desc limit 100`, au clic sur « Voir ». Lecture de lignes, sans agrégat ni opération : la RLS de la table suffit. Les bornes viennent de la fonction. Les dates sont mises en forme dans le fuseau de la station (présentation), jamais comparées ni soustraites dans la page.

### Vocabulaire et ton

Tout le texte visible vit dans `nexus-vocabulaire-pages-consultees.js`. Principes (section 9.3 de la fiche générale) : aucune interprétation, aucun mot qui juge. Le libellé « Jours de présence » de la fiche générale est remplacé par **« Jours avec une page ouverte »** : la règle d'accès du 16/09/2026 dit que l'authentification n'est jamais une preuve de présence, et ouvrir une page n'en est pas non plus une. Liste dans l'ordre alphabétique, jamais par activité, aucune couleur d'état sur une personne, aucun mot « actif » ou « inactif ». La ligne d'une personne sans ouverture dit « Aucune page ouverte sur la période », fait et non reproche.

### Qui compte comme « personne »

Les comptes actifs du site, hors comptes de test (`compte_test`). La phrase de portée dit « personnes » et la page ne liste jamais un compte désactivé. Point à confirmer par le gérant (voir le compte rendu).

### Schéma

```
Pages consultées                                   Menu
Station
[7 jours] [30 jours] [90 jours]
11 personnes sur 14 ont ouvert NEXUS sur les 30 derniers jours.
Le suivi garde 90 jours. Il ne dit pas combien de temps une page reste ouverte.
Une ouverture dont l'écriture échoue n'est pas comptée : les chiffres sont des minimums.

Employé test A    18 jours avec une page ouverte    dernière ouverture 21/12, 07:42    [Voir]
Employé test B     9 jours avec une page ouverte    dernière ouverture 18/12, 13:05    [Voir]
Employé test C    Aucune page ouverte sur la période
```

## Ce que cette fiche ne prouve pas

Aucune apparence ni mesure de défilement (aucun navigateur côté auteur) : recette de Guardian, Jour et Nuit, 375 et 1280. Aucune lecture réelle : aucune base. Le comportement de la fonction sur de vraies données (fuseau, nombre de jours, personnes sans ligne) se mesure sur Test.
