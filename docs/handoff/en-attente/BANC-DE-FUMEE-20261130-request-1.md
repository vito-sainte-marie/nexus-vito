<!-- en-attente wake_to: https://github.com/vito-sainte-marie/nexus-vito/issues/28 -->
# BANC-DE-FUMEE-20261130 : banc de fumée navigateur sur l'aperçu

Lot ordonné par le gérant, relayé par Guardian (#409, 7281193616, 30/11/2026). Il passe par la file d'attente parce qu'un lot actif existe. `lot_actif` n'est pas forcé. Fiche : `docs/handoff/propositions/BANC-DE-FUMEE-PLAYWRIGHT-20261130.md`. Reprise : `docs/handoff/reprises/BANC-DE-FUMEE-20261130/reprise.md`.

## Constats
- VERIFIED : les incidents #410 (document.write sous defer) et #448 (configuration absente après defer) ont atteint Production sans qu'aucune épreuve ne charge les pages construites.
- VERIFIED : la règle BUILD-002 existe, mais aucune garde ne l'exécute dans un navigateur.

## Demande
1. Banc navigateur sur l'aperçu Cloudflare du commit de la PR (URL du commit, pas l'alias de branche).
2. Critère de succès : rejouer #410 et #448 sur une branche jetable ; le banc rougit avant fusion dans les deux cas.
3. Une nouvelle tentative au plus, puis rouge ; captures et journal console en artefact de CI à l'échec.
4. Pages tirées de l'arbre construit ; pages avec session séparées des autres.
5. Comptes de test sur Test (préautorisé). Secrets GitHub : geste du gérant, noms listés dans la fiche.

## Contrat attendu
- OWNER_NEXT : Claude Code, sous revue Guardian sur #409.
- Hors périmètre : Production, `CANAUX.json`, fusion vers une branche protégée, nouvelle boucle automatique.
- STOP : aucune fusion ni écriture en Production sans GO distinct du gérant.
