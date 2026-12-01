// Banc de fumée — réserve de Guardian sur #451 (#409, 7298477234) : la copie mutée #448 (document.write sous defer)
// doit faire rougir, EN PARCOURS CONNECTÉ, le contrôle de contenu `#commandeCarburantZone` de NEXUS-Carburants-Pilotage-v1.html,
// et pas seulement le contrôle statique DOCUMENT_WRITE_SOUS_DEFER.
// Pourquoi : le contrôle statique peut rater une variante ; la zone vide, elle, se voit à l'écran. Les deux gardes sont indépendantes.
// Exige : un arbre construit (--dir), le secret NEXUS_TEST_MANAGER_PIN (CI seulement), et le parcours « pages modifiées » de #451
// (--pages-modifiees + contenuAttendu de reference.json). Sans l'un d'eux : SAUTÉ, dit en toutes lettres, jamais présenté comme vert.
// Usage : node test_banc_fumee_rejeu_448_zone_commande_20261130.js --dir <arbre> [--port 4173]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), cp = require('child_process');
const arg = (n, d) => { const k = process.argv.indexOf('--' + n); return k > -1 ? process.argv[k + 1] : d; };
const PAGE = 'NEXUS-Carburants-Pilotage-v1.html', ZONE = '#commandeCarburantZone';
const dirArg = arg('dir', null);
if (!dirArg) { console.log('SAUTÉ — NON EXÉCUTÉ : pas d\'arbre construit (--dir). Ce contrôle n\'est pas vert, il n\'a pas eu lieu.'); process.exit(0); }
if (!process.env.NEXUS_TEST_MANAGER_PIN) { console.log('SAUTÉ — NON EXÉCUTÉ : secret NEXUS_TEST_MANAGER_PIN absent (parcours connecté impossible). Ce contrôle n\'est pas vert, il n\'a pas eu lieu.'); process.exit(0); }
const src = path.resolve(dirArg), port = arg('port', '4173');
function copie() { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rejeu448-')); cp.execSync(`cp -R "${src}/." "${d}"`); return d; }
function banc(d) {
  const r = cp.spawnSync('node', [path.join(__dirname, 'outils/banc-fumee/banc-fumee.js'), '--dir', d, '--port', port, '--pages', '^' + PAGE.replace('.', '\\.') + '$', '--pages-modifiees', PAGE, '--sortie', path.join(d, '_art')], { encoding: 'utf8', env: process.env });
  return { code: r.status, sortie: String(r.stdout) + String(r.stderr) };
}
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };

const intact = copie(); const r0 = banc(intact);
ok('copie intacte : le parcours connecté voit ' + ZONE + ' (vert)', () => { assert.strictEqual(r0.code, 0, r0.sortie); assert.ok(r0.sortie.includes(PAGE), 'la page modifiée doit être visitée : ' + r0.sortie); });

const muté = copie(); let h = fs.readFileSync(path.join(muté, PAGE), 'utf8');
fs.writeFileSync(path.join(muté, 'banc-ecriture.js'), "document.write('<script src=\"nexus-config.js\"><\\/script>');");
assert.ok(h.includes('</head>'), 'ancre </head> introuvable dans ' + PAGE);
h = h.replace('</head>', '<script defer src="banc-ecriture.js"></script></head>'); fs.writeFileSync(path.join(muté, PAGE), h);
const r448 = banc(muté);
ok('#448 (document.write sous defer) : rouge', () => assert.strictEqual(r448.code, 1, r448.sortie));
ok('#448 : le contrôle statique nomme DOCUMENT_WRITE_SOUS_DEFER', () => assert.match(r448.sortie, /DOCUMENT_WRITE_SOUS_DEFER/));
ok('#448 : le parcours connecté nomme ' + ZONE + ' (PAGE_MODIFIEE_CONTENU_ABSENT), indépendamment du statique', () => {
  assert.match(r448.sortie, /PAGE_MODIFIEE_CONTENU_ABSENT/, r448.sortie);
  assert.ok(r448.sortie.includes(ZONE), 'le sélecteur ' + ZONE + ' doit être nommé : ' + r448.sortie);
});
console.log(n + ' épreuves passées'); for (const d of [intact, muté]) fs.rmSync(d, { recursive: true, force: true });
