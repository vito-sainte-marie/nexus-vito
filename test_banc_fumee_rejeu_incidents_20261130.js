// Banc de fumée — critère de réussite : rejouer #448 et #410 sur une copie de l'arbre construit ;
// le banc doit passer au ROUGE dans les deux cas, et rester VERT sur la copie intacte.
// Exige un arbre construit (--dir) : node test_banc_fumee_rejeu_incidents_20261130.js --dir <arbre>
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), cp = require('child_process');
const i = process.argv.indexOf('--dir'); if (i < 0) { console.log('SAUTÉ : pas d\'arbre construit (--dir)'); process.exit(0); }
const src = path.resolve(process.argv[i + 1]);
const PAGE = 'NEXUS-Brief-v1.html';
function copie() { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rejeu-')); cp.execSync(`cp -R "${src}/." "${d}"`); return d; }
function banc(d) { const r = cp.spawnSync('node', [path.join(__dirname, 'outils/banc-fumee/banc-fumee.js'), '--dir', d, '--pages', '^' + PAGE.replace('.', '\\.') + '$', '--sortie', path.join(d, '_art')], { encoding: 'utf8' }); return { code: r.status, sortie: r.stdout + r.stderr }; }
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };

const intact = copie(); const r0 = banc(intact);
ok('copie intacte : vert', () => assert.strictEqual(r0.code, 0, r0.sortie));

const d410 = copie(); let h = fs.readFileSync(path.join(d410, PAGE), 'utf8');
h = h.replace(/<script src="nexus-config\.js"/, '<script defer src="nexus-config.js"').replace(/<script defer src="nexus-auth\.js/, '<script src="nexus-auth.js'); fs.writeFileSync(path.join(d410, PAGE), h);
const r410 = banc(d410);
ok('#410 (config en defer, auth synchrone) : rouge', () => { assert.strictEqual(r410.code, 1, r410.sortie); assert.match(r410.sortie, /CONFIG_DEFER_AUTH_SYNC/); });
ok('#410 : captures et journal déposés', () => assert.ok(fs.existsSync(path.join(d410, '_art', 'NEXUS-Brief-v1.console.log'))));

const d448 = copie(); h = fs.readFileSync(path.join(d448, PAGE), 'utf8');
fs.writeFileSync(path.join(d448, 'banc-ecriture.js'), "document.write('<script src=\"nexus-config.js\"><\\/script>');");
h = h.replace('</head>', '<script defer src="banc-ecriture.js"></script></head>'); fs.writeFileSync(path.join(d448, PAGE), h);
const r448 = banc(d448);
ok('#448 (document.write sous defer) : rouge', () => { assert.strictEqual(r448.code, 1, r448.sortie); assert.match(r448.sortie, /DOCUMENT_WRITE_SOUS_DEFER/); });
console.log(n + ' épreuves passées'); for (const d of [intact, d410, d448]) fs.rmSync(d, { recursive: true, force: true });
