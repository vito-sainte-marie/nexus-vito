# Dette connue : CI du rail rouge sur quatre épreuves antérieures

Relevé du 30/11/2026, sans correction (décision de Guardian sur #409, 7281193616).

L'étape `non-regression` du workflow « Tests » signale quatre échecs hors liste connue :
- `test_garde_revoke_fonction_roles_nommes_20261001.js`
- `test_manifeste_migrations_append_only_20260921.js`
- `test_manifeste_migrations_complet_20260909.js`
- `test_securite_anon_quatre_fonctions_20261004.js`

Ils figuraient déjà au run 45042190795 (22/11/2026, commit `1e4074f5`), avant le lot du 30/11. Le run 46436603727 (30/11, commit `8f454885`) les montre à l'identique. Le dernier run vert du rail est 41729822887 (03/11, commit `1438f528`). Les commits du 30/11 n'ajoutent que de la documentation, des fiches, un journal et une demande en file.

Ne pas corriger sans décision : deux de ces épreuves touchent le registre des migrations (E4), réservé au gérant.
