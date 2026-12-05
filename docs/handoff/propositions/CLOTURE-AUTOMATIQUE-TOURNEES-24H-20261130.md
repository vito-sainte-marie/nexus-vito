# Clôture automatique des tournées Dates courtes après 24 h — fiche courte

Lot : DATES-COURTES-LOT5-PREVENTION-PERTES-20261122. Date : 30/11/2026. Statut : proposition, aucun code serveur écrit. Revue Guardian demandée avant toute migration.

## Règle décidée par le gérant (30/11)
Une tournée ouverte depuis 24 h passe à `TERMINEE_A_CERTIFIER`, avec le motif journalisé « clôture automatique après 24 h ». Les relevés sont conservés. La certification reste celle de C1 (manager, gérant, créateur). La dernière tournée certifiée reste la référence ; la tournée suivante suit le FIFO et les seuils du 29/11. Éviter qu'une lecture déclenche une écriture.

## Constat dans le code (migration 20261121120000, lot 1)
- `dates_courtes_tournees` : la contrainte `dates_courtes_tournees_cloture` exige, hors `EN_COURS`, `terminee_par`, `terminee_le` et `version_empreinte` non nuls.
- `dates_courtes_terminer_tournee(uuid)` exige `auth.uid()`, un droit d'opérer et que l'appelant soit le créateur : elle ne sert pas à une clôture système.
- `dates_courtes_courant_station(site, instant)` est `stable` : elle lit `t.etat` et n'écrit rien. C'est la contrainte à préserver.
- Aucune colonne ni table ne porte aujourd'hui un motif de clôture.

## Les deux options

### Option 1 — `pg_cron` horaire (recommandée)
Une fonction `dates_courtes_cloturer_tournees_echues()` (security definer, EXECUTE retiré à public, anon et authenticated, réservé au rôle `postgres`, comme `nexus-inventaire-reviews`) est planifiée toutes les heures. Elle clôture les tournées `EN_COURS` dont `saisi_le < now() - interval '24 hours'` :
- `etat = 'TERMINEE_A_CERTIFIER'` ; `terminee_le = now()` ; `terminee_par = saisi_par` (le créateur, seul auteur connu) ; `version_empreinte` et `version_derniere_operation` calculées par `dates_courtes_version_tournee`, pour que la certification juge la même empreinte qu'après une fin manuelle ;
- motif « clôture automatique après 24 h » écrit dans une colonne dédiée `motif_cloture text` (nullable, NULL pour une fin manuelle) et dans le journal d'opérations existant s'il en existe un, sinon dans une table d'événements en ajout seul ;
- verrou de ligne `for update skip locked`, pour ne pas heurter un utilisateur en train de terminer la même tournée ; une tournée déjà terminée n'est pas touchée (idempotent) ;
- relevés, corrections, retraits : intacts. Le déclencheur de rectification existant continue de s'appliquer à un geste postérieur.

Avantages : aucune écriture dans une lecture ; la valeur de `etat` en base est la vérité unique, donc `dates_courtes_courant_station`, la certification et les écrans lisent la même chose ; le retard maximal est d'une heure.
Coûts : une extension et un job à surveiller ; si le job s'arrête, les tournées restent ouvertes (à contrôler par une garde de santé : aucune tournée `EN_COURS` de plus de 26 h).

### Option 2 — clôture à la lecture dans `dates_courtes_courant_station`
Traiter comme terminée toute tournée ouverte depuis plus de 24 h au moment de la lecture, sans job.
- Soit la fonction reste `stable` et calcule un état virtuel : la base garde `EN_COURS`, la certification, les droits et la version d'empreinte ne la voient pas, et deux lecteurs à des instants différents voient des états différents. Il faudrait dupliquer la règle partout.
- Soit la fonction écrit : elle devient `volatile`, prend des verrous en lecture, et une consultation modifie les données (contraire à la règle du gérant).
Écartée.

## Recommandation
Option 1. Elle respecte la règle (pas d'écriture déclenchée par une lecture), garde un état unique en base et reste réversible (désactiver le job).

## Points à trancher avant code (Guardian)
1. Journal : colonne `motif_cloture` seule, ou aussi une ligne d'événement ? Je propose la colonne, plus un événement si le lot 1 a un journal d'opérations (à vérifier).
2. `terminee_par = saisi_par` : accepté comme auteur formel d'une clôture système, ou colonne `cloture_auto boolean` pour la distinguer sans ambiguïté ? Je propose `motif_cloture` non nul comme marqueur.
3. Le délai de 24 h se compte depuis `saisi_le` (ouverture), pas depuis la dernière saisie : la tournée vue « En cours depuis 4 jours » est clôturée au prochain passage du job. Confirmer que les tournées déjà ouvertes depuis plus de 24 h à la mise en service sont clôturées d'un coup (Test d'abord).

## Épreuves prévues (Test uniquement, préautorisé)
- tournée ouverte à 23 h 59 : intacte ; à 24 h 01 : clôturée, motif présent, empreinte égale à celle d'une fin manuelle ;
- tournée déjà terminée ou certifiée : inchangée ; deuxième passage : sans effet ;
- relevés conservés, `courant_station` inchangé hors état, certification possible par manager, gérant et créateur ;
- appelant `authenticated` ou `anon` : EXECUTE refusé ;
- garde de santé : aucune tournée `EN_COURS` de plus de 26 h.

## Autorisations
Aucun code serveur avant la revue de Guardian. Épreuve sur Test : préautorisée. Production : GO distinct du gérant ; aucune fusion.

## Retour arrière (décision Guardian, #409)

- Job non planifié, aucune tournée close automatiquement : le fichier de retour `supabase/retours/20261130180000_retour_dates_courtes_cloture_auto_24h.sql` s'applique en entier.
- Job actif et tournées déjà closes automatiquement : le retour est `select cron.unschedule('dates_courtes_cloture_auto_24h');`, données conservées. On ne rejoue pas le fichier de retour : sa garde le refuse tant que `motif_cloture` est renseigné.
- Production : GO distinct du gérant pour la migration et pour l'activation du job. La tournée ouverte depuis le 26/11 se fermera à la mise en service.
