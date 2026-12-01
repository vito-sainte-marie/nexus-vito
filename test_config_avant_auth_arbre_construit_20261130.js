'use strict';
// Incident du 30/11/2026 : config absente en Production après #410 (balises defer).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { verifier } = require('./outils/verifier-config-arbre.js');
let n = 0;
const t = (nom, f) => { f(); n++; console.log('OK ' + nom); };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cfgarbre-'));
const page = (d, nom, h) => fs.writeFileSync(path.join(d, nom), h);
const ok = '<script src="nexus-config.js"></script>\n<script defer src="nexus-auth.js?v=1"></script>';
const login = '<script src="nexus-config.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>';

t('arbre correct (defer ou non) : aucune erreur', () => {
  const d = tmp(); page(d, 'A.html', ok); page(d, 'B.html', ok.replace(' defer', '')); page(d, 'NEXUS-Login-v1.html', login);
  assert.deepStrictEqual(verifier(d).erreurs, []);
});
t('config absente sur une page défer : refus', () => {
  const d = tmp(); page(d, 'A.html', '<script defer src="nexus-auth.js?v=1"></script>');
  assert.ok(verifier(d).erreurs.some(e => /0 balise/.test(e)));
});
t('config après nexus-auth.js : refus', () => {
  const d = tmp(); page(d, 'A.html', '<script defer src="nexus-auth.js"></script><script src="nexus-config.js"></script>');
  assert.ok(verifier(d).erreurs.some(e => /APRÈS/.test(e)));
});
t('config différée : refus', () => {
  const d = tmp(); page(d, 'A.html', ok.replace('<script src="nexus-config', '<script defer src="nexus-config'));
  assert.ok(verifier(d).erreurs.some(e => /synchrone/.test(e)));
});
t('login sans config : refus ; racine sans page : refus', () => {
  const d = tmp(); page(d, 'NEXUS-Login-v1.html', login.split('\n')[1]);
  assert.ok(verifier(d).erreurs.length > 0);
  assert.ok(verifier(tmp()).erreurs.length > 0);
});
function generer(html) {
  const d = tmp();
  fs.mkdirSync(path.join(d, 'outils'));
  fs.copyFileSync(path.join(__dirname, 'outils/generer-config.js'), path.join(d, 'outils/generer-config.js'));
  fs.writeFileSync(path.join(d, '_headers'), '/nexus-config.js\n  Cache-Control: no-store\n');
  page(d, 'robots.txt', 'User-agent: *\nAllow: /\n');
  page(d, 'A.html', html);
  const env = { ...process.env, NEXUS_ENV: 'test', NEXUS_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co', NEXUS_SUPABASE_ANON_KEY: 'k'.repeat(60) };
  let code = 0;
  try { execFileSync('node', ['outils/generer-config.js'], { cwd: d, env, stdio: 'pipe' }); } catch (e) { code = e.status; }
  return { code, h: fs.readFileSync(path.join(d, 'A.html'), 'utf8') };
}
t('le générateur pose la config avant une balise defer, puis le vérificateur l’accepte', () => {
  const r = generer('<script defer src="nexus-auth.js?v=1"></script>');
  assert.strictEqual(r.code, 0);
  assert.ok(r.h.indexOf('nexus-config.js') > -1 && r.h.indexOf('nexus-config.js') < r.h.indexOf('nexus-auth.js'));
  assert.ok(!/<script defer src="nexus-config/.test(r.h));
});
t('le générateur échoue (au lieu de sauter) sur une balise nexus-auth.js qu’il ne reconnaît pas', () => {
  assert.notStrictEqual(generer("<script src='nexus-auth.js'></script>").code, 0);
});
console.log(n + ' épreuves passées');
