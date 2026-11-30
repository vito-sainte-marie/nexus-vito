<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/160 -->
# HANDOFF-RECONCILIATION-20261130 : réconciliation du Handoff

Lot ouvert par l'ordre arrêté du gérant relayé par Guardian (#409, commentaire 7280677704, 30/11/2026). Il passe par la file d'attente parce qu'un lot actif existe (DATES-COURTES-LOT5-PREVENTION-PERTES-20261122, request-1 en attente d'arbitrage). `lot_actif` n'est pas forcé.

## Constats
- VERIFIED : entre le 22/11 et le 30/11/2026, 81 PR (#352 à #450 ; la demande en annonçait 70, la mesure en donne 81) ont été fusionnées vers `production` sans que le registre du rail les suive.
- VERIFIED : la request-1 de DATES-COURTES-LOT5 attend un arbitrage alors que des livraisons (#354, #356 et suivantes) ont eu lieu.
- DECLARED : les incidents #410 et #448 ne sont pas encore au journal des incidents.

## Demande
1. E1 : déposer la request-2 de DATES-COURTES-LOT5 (preuves de livraison, critères de recette repris de sa request-1, proposition de clôture, réveil vers #28). La clôture appartient à l'arbitre indépendant.
2. E2 : relevé daté des 81 PR (numéro, titre, commit de fusion, date, lot, migrations, environnement), avec trois statuts distincts : livraison prouvée, autorisation retrouvée, non démontré. Aucune demande, décision ni GO rétroactif fabriqué (règle A18).
3. E3 : montrer que la request-2 réveille #28 par le mécanisme du rail, sans modifier `CANAUX.json`.
4. Incidents #410 et #448 : une entrée chacun dans `docs/learning/INCIDENTS.jsonl` et la règle correspondante dans `RULES.json`.
5. Fiches de reprise `docs/handoff/lots/<LOT>/reprise.md` (huit rubriques) pour les lots ouverts.
6. Note d'étude, sans code, sur une garde de cohérence registre, PR, preuves, autorisations et déploiements.

## Contrat attendu
- OWNER_NEXT : Claude Code, sous revue Guardian sur #409.
- Hors périmètre : registre des migrations Production, `CANAUX.json`, toute fusion vers une branche protégée, la Production, toute nouvelle boucle automatique.
- STOP : aucune écriture en Production ni fusion sans GO distinct du gérant.
- Preuve finale : une session neuve de CC reprend le lot depuis le dépôt seul ; Guardian juge.
