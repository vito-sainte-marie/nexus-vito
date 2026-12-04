// Brief v4 lot E, étape 1 : scripts d'habilitation et preuve de droits. Dépôt public : aucun identifiant de compte.
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
const fichiers = ['outils/designer-habilitations-objectifs-test.sql', 'outils/designer-habilitation-objectifs-production.sql', 'outils/preuves/objectifs_lot_e_habilitation.sql'];
fichiers.forEach((f) => {
  const t = lire(f);
  assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(t), f + ' : aucun uuid de compte');
  assert.ok(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(t.replace(/@station/g, '')), f + ' : aucun courriel');
});
const test = lire(fichiers[0]); const prod = lire(fichiers[1]); const preuve = lire(fichiers[2]);
assert.ok(/site_id = 'nexus-station-test'/.test(test) && !/vito-sainte-marie/.test(test), 'script Test : station de recette seulement');
assert.ok(/when 'gerant' then 'valider' else 'lire'/.test(test) && /role in \('gerant', 'manager'\)/.test(test), 'script Test : gérant valide, manager lit');
assert.ok(/:'compte'::uuid/.test(prod) && /:'site'/.test(prod) && /:'droit'/.test(prod) && !/vito-sainte-marie/.test(prod), 'script Production : compte, station et droit passés à l\'exécution');
assert.ok(/from public\.objectif_habilitation|into public\.objectif_habilitation/.test(prod) && /accorde_par\) *\n?select|, null/.test(prod), 'trace « posé par script » (accorde_par nul)');
['R1 ', 'R3 ', 'R5 ', 'R6 ', 'R7 ', 'R8 ', 'R9 ', 'R10 ', 'R11 ', 'R12 '].forEach((c) => assert.ok(preuve.includes("'" + c), 'preuve : cas ' + c));
assert.ok(/rollback;\s*$/.test(preuve.trim() + '\n'), 'la preuve annule sa transaction');
console.log('OK — scripts d\'habilitation sans identifiant ; preuve de droits complète\n5/5');
