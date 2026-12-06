// AUTH-1 (Guardian 7467007759, GO du gérant 06/12/2026) : nexusRequireAuth ferme la session de l'onglet en erreur, pas celle des autres.
// Un signOut() sans portée est GLOBAL dans supabase-js : il révoque les jetons de tous les onglets et appareils. Une erreur de lecture
// passagère dans un onglet ne doit donc pas déconnecter les autres. Le bouton « Se déconnecter » garde le comportement global.
// Le banc exécute le VRAI nexusRequireAuth extrait de nexus-auth.js, sur deux onglets simulés qui partagent le même « serveur ».
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = __dirname;
const AUTH = fs.readFileSync(path.join(RACINE, 'nexus-auth.js'), 'utf8');

function extraire(nom) {
  const debut = AUTH.indexOf(`async function ${nom}(`);
  assert.ok(debut !== -1, `fonction ${nom} introuvable`);
  let j = AUTH.indexOf('{', debut) + 1, p = 1;
  while (p > 0) { if (AUTH[j] === '{') p++; else if (AUTH[j] === '}') p--; j++; }
  return AUTH.slice(debut, j);
}

let n = 0;
function cas(nom, f) { return Promise.resolve().then(f).then(() => { n++; }, e => { console.error('ÉCHEC : ' + nom); throw e; }); }

// Serveur d'authentification partagé : une session valide tant que son jeton est dans `valides`.
function serveur() { return { valides: new Set(['jeton-1']), appels: [] }; }
function onglet(srv, lecture) {
  const etat = { session: { access_token: 'jeton-1', user: { id: 'u-1' } }, href: null };
  const client = {
    auth: {
      getSession: async () => ({ data: { session: etat.session && srv.valides.has(etat.session.access_token) ? etat.session : null } }),
      signOut: async (opts) => {
        srv.appels.push(opts === undefined ? 'global' : opts.scope);
        const portee = opts && opts.scope ? opts.scope : 'global';
        if (portee === 'global') srv.valides.clear();   // révocation côté serveur : tous les onglets perdent leur jeton
        etat.session = null;                             // dans tous les cas, cet onglet perd sa session
        return { error: null };
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => lecture }) }) }),
  };
  const ctx = { window: { location: { get href() { return etat.href; }, set href(v) { etat.href = v; } }, localStorage: { getItem: () => null } }, nexusClient: client, console: { error() {}, log() {}, warn() {} } };
  vm.createContext(ctx);
  vm.runInContext(extraire('nexusRequireAuth') + '\nthis.nexusRequireAuth = nexusRequireAuth;', ctx);
  return { ctx, etat, appeler: () => ctx.nexusRequireAuth() };
}

(async () => {
  await cas('une erreur de lecture dans un onglet ne vide pas la session du second onglet', async () => {
    const srv = serveur();
    const enErreur = onglet(srv, { data: null, error: { message: 'timeout' } });
    const sain = onglet(srv, { data: { id: 'u-1', site_id: 's-1' }, error: null });
    assert.strictEqual(await enErreur.appeler(), null, 'l\'onglet en erreur est refusé');
    assert.ok(srv.valides.has('jeton-1'), 'le jeton partagé reste valide côté serveur');
    const { data: { session } } = await sain.ctx.nexusClient.auth.getSession();
    assert.ok(session, 'le second onglet a toujours sa session');
    assert.strictEqual(sain.etat.href, null, 'le second onglet n\'est pas redirigé');
  });
  await cas('la redirection vers la connexion reste en place dans l\'onglet en erreur', async () => {
    const srv = serveur();
    const t = onglet(srv, { data: null, error: { message: 'erreur' } });
    assert.strictEqual(await t.appeler(), null);
    assert.strictEqual(t.etat.href, 'NEXUS-Login-v1.html');
    assert.deepStrictEqual(srv.appels, ['local'], 'fermeture locale seulement');
  });
  await cas('une fiche vide (aucune ligne) est refusée et fermée en local', async () => {
    const srv = serveur();
    const t = onglet(srv, { data: null, error: null });
    assert.strictEqual(await t.appeler(), null);
    assert.strictEqual(t.etat.href, 'NEXUS-Login-v1.html');
    assert.deepStrictEqual(srv.appels, ['local']);
    assert.ok(srv.valides.has('jeton-1'));
  });
  await cas('une session sans fiche employé exploitable (sans site_id) reste refusée, fermée en local', async () => {
    const srv = serveur();
    const t = onglet(srv, { data: { id: 'u-1', site_id: null }, error: null });
    assert.strictEqual(await t.appeler(), null);
    assert.strictEqual(t.etat.href, 'NEXUS-Login-v1.html?erreur=site_manquant');
    assert.deepStrictEqual(srv.appels, ['local']);
    assert.ok(srv.valides.has('jeton-1'));
  });
  await cas('sans session : redirection vers la connexion, aucun signOut', async () => {
    const srv = serveur(); srv.valides.clear();
    const t = onglet(srv, { data: null, error: null });
    assert.strictEqual(await t.appeler(), null);
    assert.strictEqual(t.etat.href, 'NEXUS-Login-v1.html');
    assert.deepStrictEqual(srv.appels, []);
  });
  await cas('témoin : sans la portée locale, le même scénario viderait bien la session du second onglet', async () => {
    const srv = serveur();
    const sain = onglet(srv, { data: { id: 'u-1', site_id: 's-1' }, error: null });
    await sain.ctx.nexusClient.auth.signOut();   // ancien comportement
    const { data: { session } } = await sain.ctx.nexusClient.auth.getSession();
    assert.strictEqual(session, null, 'le banc sait détecter une révocation globale');
    assert.strictEqual(srv.valides.size, 0);
  });
  await cas('inventaire : tous les signOut du code servi, avec leur portée', () => {
    const fichiers = fs.readdirSync(RACINE).filter(f => /\.(js|html)$/.test(f) && !f.startsWith('test_'));
    const trouves = [];
    fichiers.forEach(f => {
      const t = fs.readFileSync(path.join(RACINE, f), 'utf8');
      (t.match(/\.signOut\([^)]*\)/g) || []).forEach(m => trouves.push(f + ' ' + m));
    });
    assert.deepStrictEqual(trouves.sort(), [
      "nexus-auth.js .signOut()",
      "nexus-auth.js .signOut({ scope: 'local' })",
      "nexus-auth.js .signOut({ scope: 'local' })",
    ].sort(), 'seuls trois appels existent : deux locaux (nexusRequireAuth), un global (nexusLogout)');
    assert.ok(/async function nexusLogout\(\)\{await nexusClient\.auth\.signOut\(\);/.test(AUTH), 'le bouton « Se déconnecter » garde le signOut global');
  });
  console.log(`test_auth1_signout_local_20261206 : ${n} cas OK`);
})().catch(e => { console.error(e); process.exit(1); });
