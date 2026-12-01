// Renouvellement des codes de Test : chaque compte est indépendant. Un NOUVEAU absent = « inchangé, ignoré »,
// sans appel ni échec. Aucun réseau : fetch est simulé par un module préchargé. Valeurs factices, jamais de vrai code.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
let n = 0;
const ok = (nom, f) => { f(); n++; };

const stub = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'renouv-')), 'stub.js');
fs.writeFileSync(stub, `
const URL = 'https://udljdqxerrbbbajxubfn.supabase.co';
const actions = [];
global.fetch = async (u, o) => {
  if (String(u).endsWith('/nexus-config.js')) return { text: async () => 'environnement: "test"; ' + URL };
  const c = JSON.parse(o.body); const a = c.action || (c.code ? 'connexion' : '?');
  actions.push(a + (c.prenom ? ':' + c.prenom : ''));
  const rep = j => ({ status: 200, json: async () => j });
  if (a === 'connexion') return rep({ session: { access_token: 'jwt' + actions.length } });
  if (a === 'lister_equipe') return rep({ equipe: ['Manager Test','Créateur Test','Employé Test A','Employé Test B','Gérant Test'].map((nom, i) => ({ nom, user_id: 'u' + i, etat: 'actif' })) });
  if (a === 'reinitialiser_code') return rep({ code_temporaire: 'T' + actions.length });
  return rep({ ok: true });
};
process.on('exit', () => console.log('APPELS=' + JSON.stringify(actions)));
`);

const lancer = extra => {
  const env = { PATH: process.env.PATH, PIN_CREATEUR: '482915', PIN_MANAGER: '739104', ...extra };
  const r = spawnSync(process.execPath, ['-r', stub, path.join(__dirname, 'outils/renouvellement-codes/renouveler.js')], { env, encoding: 'utf8' });
  const appels = JSON.parse((r.stdout.match(/APPELS=(.*)/) || [, '[]'])[1]);
  return { code: r.status, out: r.stdout, appels };
};

ok('seul le Gérant : 1 renouvelé, 4 ignorés, aucun échec', () => {
  const r = lancer({ NOUVEAU_GERANT: '591847' });
  assert.strictEqual(r.code, 0, r.out);
  assert(/TERMINÉ : 1 renouvelé, 4 ignorés\./.test(r.out), r.out);
  assert(/Gérant Test : renouvelé/.test(r.out));
  assert(/Manager Test : inchangé, ignoré/.test(r.out));
  assert(!r.appels.some(a => a.startsWith('changer_code') && /Employé/.test(a)));
  assert.strictEqual(r.appels.filter(a => a === 'reinitialiser_code').length, 1, 'une seule réinitialisation');
});
ok('aucun NOUVEAU : rien à faire, aucun appel, pas d\'échec', () => {
  const r = lancer({});
  assert.strictEqual(r.code, 0, r.out);
  assert.deepStrictEqual(r.appels, []);
});
ok('NOUVEAU invalide : arrêt avant tout appel', () => {
  const r = lancer({ NOUVEAU_GERANT: '123456' });
  assert.strictEqual(r.code, 1);
  assert.deepStrictEqual(r.appels, []);
});
ok('un code ne fuit jamais dans la sortie', () => {
  const r = lancer({ NOUVEAU_GERANT: '591847' });
  // ::add-mask:: est la commande du runner GitHub qui masque la valeur : elle est voulue, le reste ne doit rien contenir.
  const reste = r.out.split('\n').filter(l => !l.startsWith('::add-mask::')).join('\n');
  assert(!reste.includes('591847') && !reste.includes('482915') && !reste.includes('739104'), reste);
});
console.log('test_renouvellement_codes_independance : ' + n + ' épreuves OK');
