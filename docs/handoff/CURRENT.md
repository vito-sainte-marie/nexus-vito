<!-- MIROIR v1 — NE PAS ÉDITER. Source canonique : docs/handoff/lots/COCKPIT-REFONTE-20261214/request-48.md
     Régénéré par outils/handoff.js. Le protocole v2 lit le registre, pas ce fichier. -->
---
protocol: nexus-handoff/2
kind: request
lot_id: COCKPIT-REFONTE-20261214
seq: 48
author: Claude
branch: handoff-continuite-20260920
status: AWAITING_DECISION
token_mode: STANDARD
wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/409
preuves:
  - id: refs-protegees
    classe: VERIFIED
    valeur: main=659af077 production=dbd88a3b
  - id: merge-base-production
    classe: VERIFIED
    valeur: 501c0c744c3327dd5693a2bddc45d064045ca474
  - id: diff-applicatif-production
    classe: VERIFIED
    valeur: 375-fichiers
  - id: arbitrage
    classe: VERIFIED
    valeur: 409#issuecomment-7739892748
  - id: inc1-accepte
    classe: VERIFIED
    valeur: 409#issuecomment-7739760176
---
# COCKPIT-REFONTE-20261214 : mise à jour des fiches #623, #618 et #619 selon l'arbitrage du gérant (quatre exigences), documents seuls

Déposée le 15/12/2026 par CC, sur l'arbitrage du gérant relayé par Guardian ([409#issuecomment-7739892748](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7739892748)). **Instruction sur Test seulement, aucun GO Production ni migration en Production, aucun code avant mise à jour des fiches.**

## Périmètre
- **#623** : Q1 déclencheur ; C1 le gérant, sinon « à examiner » ; C2 R3 vaut aussi pour le gérant ; C3 le créateur ne valide que s'il est manager ou gérant du site ; C5 l'auteur de l'audit est autorisé ; C10 FDJ lot séparé. **Exigence 1** : habilitations vérifiées côté base au moment de la validation, signature issue de `auth.uid()` jamais d'une valeur transmise (le déclencheur écrase ou refuse une valeur différente), épreuve de refus d'une signature au nom d'un autre. **Exigence 4** : restaurer une ancienne version d'un audit fait perdre leur effet aux validations précédentes, qui restent consultables dans l'historique (qui, quand, quel côté) ; décrire où l'historique est conservé ; toute table ou colonne nouvelle est une migration à justifier.
- **#618** : P2 (a) côté à écart nul non validé, clause « au moins une validation » ; P7 (b) « Justifié » ne vaut pas résolution ; P8 (a) colonnes `etat_piste` et `etat_boutique`. **Exigence 2** : présenter sur Test, une par une (date, quart, côté, statut, état), les six anciennes validations sans signature pour statuer individuellement ; rien n'est effacé ni régularisé, aucune signature attribuée après coup ; état explicite « validation sans signature, à statuer », jamais comptées silencieusement comme traitées.
- **#619** : Q1 un événement est un audit ; Q5 compté une seule fois seulement sur un lien par identifiant ; Q7 signal récent exigé pour « lien établi », sans masquage. **Exigence 3** : distinguer le rapprochement visuel par quart (« Audits du quart ») du rattachement formel par identifiant (après le lot moteur) ; **aucun libellé, total ni compteur ne présente le rapprochement comme preuve d'appartenance** ; épreuve correspondante.

## Preuve des conditions de decision-26
Rapport L1 à L5 livré (PR #608, tête `80556a99b7617a431b6835d0769120507591b843`, CI verte) ; aucune correction hors périmètre dans cette demande.

## Preuve des conditions de decision-25 et antérieures
Décisions 2 à 25 livrées ou clôturées comme déclaré ; le CLS 0 mobile n'est pas démontré (cible du lot R4) ; les request-29, 31 à 42 n'ont pas encore de decision matérialisée sur le rail. Livrés et acceptés par Guardian sur la voie Test, sans fusion de ma part : R1 (#614, `a9784f5eb7ac617b370d28151395df5a66203cb2`), R2 (#617, `cd992d4eb881022124cca08e3ea8017d45f22b93`, accepté sous réserve de deux corrections, [409#issuecomment-7737693174](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7737693174)), incrément 0 du lot moteur (#616, `0bc74cd062fae174069830e51b7bb0593883fe0c`, [409#issuecomment-7735971418](https://github.com/vito-sainte-marie/nexus-vito/issues/409#issuecomment-7735971418)). Aucune lecture ni écriture Production de ma part.

## Branche de travail
BRANCHE_DU_LOT: claude/cockpit-b3-fiches-arbitrage-20261215

## Contrat attendu
- OWNER_NEXT : Guardian (relecture des fiches mises à jour, puis étape 2 de l'ordre D3 sur Test).
- STOP : aucun code, migration ni écriture en Production sans GO écrit distinct du gérant.
