### Fiche de conception : PULSE-05, « Reprendre mon activité » (opérations enregistrées comme inachevées)
Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.1 ; skill `nexus-design-experience`. Décision du gérant du 13/12/2026 (audit-pulse-00.md, section 13) : **seulement** les opérations enregistrées comme inachevées (brouillon FDJ, inventaire en cours, tournée Dates courtes). Pas de « modules récents ». Fiche courte : **aucun code avant l'accord de Guardian**. Aucune migration prévue (les trois états existent déjà côté serveur).

Les faits ci-dessous viennent d'une lecture du code et des migrations du dépôt (chemins et lignes dans le relevé joint plus bas). Je n'ai relu aucune base : l'état d'application en Production de deux mécanismes de clôture automatique est **à confirmer par Guardian** (questions 3 et 4).

1. **Utilisateur cible** : manager et gérant (même Pulse). L'employé n'est pas touché (son brouillon local reste dans son écran).
2. **Besoin principal** : ne pas laisser dormir une opération commencée : un quart FDJ jamais transmis, un inventaire resté ouvert, une tournée de dates courtes en cours.
3. **Trois informations à comprendre en premier** : (1) ce qui est inachevé (nature, jour, quart) ; (2) depuis quand ; (3) où la terminer (un lien).
4. **Actions possibles** : ouvrir la page qui permet de terminer. Aucune écriture depuis Pulse.
5. **Canevas** : B lecture et décision (un bloc court sous « Mes priorités », trois lignes au plus, une par nature).
6. **Composants réutilisés** : lectures simples sur les tables existantes, `NexusSiteRequis`, le jour de la station (`nexusAujourdhuiStation`), le registre `nexus-navigation.js` pour les liens (`mod-fdj`, `mod-inventaire`, `mod-dates-courtes-releve`). Même style de liste et de pastille que « Mes priorités ».
7. **Réservé aux détails** : l'identité de l'auteur du brouillon (jamais affichée sur Pulse), le détail des saisies.
8. **Premier écran** : bloc « Reprendre » de trois lignes au plus sous « Mes priorités » ; absent (aucun titre vide) quand rien n'est inachevé.
9. **États** : rien d'inachevé (le bloc n'apparaît pas) ; lecture en erreur (« Reprise indisponible », jamais « rien à reprendre ») ; chargement (squelette) ; opération ancienne (date citée, jamais présentée comme du jour).
10. **Exceptions à la charte** : aucune prévue.

#### Ce que le code enregistre déjà (relevé)
| Domaine | État inachevé enregistré | Lisible par un manager de la même station | Lien de reprise existant |
|---|---|---|---|
| FDJ | serveur : `fdj_shifts.statut = 'brouillon'` (défaut à la création du quart) ; passe à `valide` à la confirmation de caisse. Appareil : brouillon de saisie en `localStorage` (illisible depuis Pulse). | oui (`select_fdj_shifts` : même site, tous rôles) | non : le manager a déjà une zone « Brouillons FDJ à terminer » dans NEXUS-FDJ-Manager-v1.html, sans paramètre d'URL |
| Inventaire | serveur : `inventaire_quarts.statut` en `ouverture_en_cours`, `ouvert` ou `cloture_en_cours` (le code crée en `ouverture_en_cours`, jamais en `brouillon`). Appareil : brouillon en `localStorage`. | oui (`select_inventaire_quarts` : même site) | non : NEXUS-Inventaire-v1.html recharge le quart du jour ; aucun lien dédié |
| Dates courtes | serveur : `dates_courtes_tournees.etat = 'EN_COURS'` (autres états : terminée à certifier, certifiée, correction demandée, annulée) ; la file locale n'est que de la saisie non envoyée | oui pour la gestion (`lecture_meme_site` + `dates_courtes_gestion()`) | non : écran « Mes tournées », bouton « Reprendre » |

#### Parti pris proposé
- **Une ligne par domaine**, comptage sur le serveur uniquement (jamais le `localStorage` : un appareil n'est pas une source de vérité de la station). Libellé « Opérations inachevées de la station », pas « mon » activité : ce qu'un manager peut terminer n'est pas ce qu'il a lui-même commencé.
- **Fenêtre** : FDJ = brouillons des jours **précédents** (celui du jour est une saisie normale en cours) ; Inventaire = quarts du jour et de la veille en `ouverture_en_cours`, `ouvert` ou `cloture_en_cours` ; Dates courtes = tournées `EN_COURS` saisies depuis moins de 24 h. Au-delà : exclu de Pulse, cité nulle part (pas d'ancienneté inventée).
- Les quarts `is_simulation` de l'inventaire sont exclus.
- **Pas de lien de reprise inventé** : le lien mène à la page du module, où l'utilisateur reprend comme aujourd'hui. Créer des paramètres d'URL de reprise toucherait trois pages de saisie : lot distinct, seulement si vous le demandez.

#### Risques et questions pour Guardian
1. **Lectures ajoutées** : trois, comptage seul (`head: true` quand possible), même `Promise.all`, chacune `null` en cas d'échec. Mesure `?diag=perf` : à vous.
2. **Périmètre « mon activité »** : station entière ou ce que j'ai commencé moi-même ? Je propose la station (la reprise d'un brouillon FDJ ou d'un inventaire est un geste de manager sur l'opération d'un autre).
3. **Clôture automatique de l'inventaire** : la migration « clôture honnête » (20261107100000) est marquée non appliquée dans le dépôt ; un quart resté en `ouverture_en_cours` n'est traité par aucune règle serveur trouvée. Sans clôture, Pulse affichera des quarts « en cours » de la veille indéfiniment (d'où la fenêtre jour et veille). Pouvez-vous confirmer l'état en Production ?
4. **Clôture automatique des tournées** : `dates_courtes_cloturer_tournees_echues` existe, mais son `cron.schedule` est en commentaire (« non planifié, en attente du GO du gérant »). Sans elle, une tournée oubliée reste `EN_COURS` ; ma fenêtre de 24 h la masque côté Pulse sans la clôturer. Hors lot, à ne pas confondre avec la reprise.
5. **Droit de lecture** : la lecture directe de `dates_courtes_tournees` repose sur la politique de gestion ; je n'ai pas trouvé de `grant select` explicite. L'épreuve se jouera sur Test avec un compte de gestion et un compte sans droit. Sinon, repli sur la RPC de suivi (plus lourde, période de 31 jours).
6. **Découpage proposé** : une seule PR (trois lignes, un module pur, une épreuve par domaine avec mutant « brouillon du jour compté comme à reprendre » et « lecture en échec lue comme rien à reprendre »).
7. **Épreuves prévues** : fenêtres de dates, états exclus (valide, clôturé, simulation, annulé), lecture en échec, aucune écriture, aucun `localStorage`, texte échappé, chaque lien vers une page existante.
