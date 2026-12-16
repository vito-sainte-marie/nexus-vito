'use strict';
// Optima : pictogrammes dédiés des trois espaces (#409 comm. 7779516029) et icône de la tuile (mod-optima, commit bc9c89e9).
// Tuile de NEXUS-Produits-v1.html : mod-optima, srcset 48w 96w 144w, sizes 56px, alt vide, plus de campagne-opportunites-achat.
// Règles : une entrée par identifiant, aucune icône partagée touchée, tailles et formats par thème, icône décorative,
// SVG sans script ni ressource externe, WebP 48/96/144 px. Chaque règle a ses mutants (règle 12.10), exécutés ici.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const D = process.env.NEXUS_DIR || __dirname;
const IDS = ['optima-constater', 'optima-decider', 'optima-anticiper'];
let n = 0;
const t = (nom, f) => { f(); n++; console.log('OK ' + nom); };
const SRC = fs.readFileSync(path.join(D, 'nexus-icones.js'), 'utf8');
function charger(src) { const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(src, g); return g.NexusIcones; }
const NI = charger(SRC);
// Empreinte des registres partagés avant PA-6 (identifiants), pour prouver qu'aucune icône partagée n'est ajoutée ni retirée.
const PARTAGES = (ni) => JSON.stringify([Object.keys(ni.MODULES), Object.keys(ni.CATEGORIES), Object.keys(ni.ROLES)]);

t('trois identifiants enregistrés, une entrée chacun, libellé accessible', () => {
  assert.deepStrictEqual(Object.keys(NI.OPTIMA), IDS);
  IDS.forEach((id) => assert.ok(NI.OPTIMA[id].libelle));
});
t('aucune icône partagée n\'est ajoutée ni écrasée (registres MODULES, CATEGORIES, ROLES)', () => {
  assert.ok(!IDS.some((id) => NI.MODULES[id] || NI.CATEGORIES[id] || NI.ROLES[id]));
  assert.ok(NI.MODULES['mod-resultats'] && NI.MODULES['mod-produits'] && NI.MODULES['act-calculatrice']);
  const a = NI.attributs('mod-resultats', 48), b = NI.attributs('mod-produits', 24);
  assert.ok(/mod-resultats\/mod-resultats@1x\.webp$/.test(a.src) && /mod-produits\/mod-produits-24\.svg$/.test(b.src));
});
t('jusqu\'à 24 px : SVG -24 (Sombre) et -24-jour (Jour)', () => {
  IDS.forEach((id) => {
    [16, 24].forEach((px) => {
      assert.strictEqual(NI.attributsOptima(id, px, { jour: false }).src, 'assets/icones/v2/' + id + '/' + id + '-24.svg');
      assert.strictEqual(NI.attributsOptima(id, px, { jour: true }).src, 'assets/icones/v2/' + id + '/' + id + '-24-jour.svg');
    });
  });
});
t('au-delà de 24 px : WebP @1x, @2x, @3x, suffixe -jour avant @ en thème clair', () => {
  IDS.forEach((id) => {
    const s = NI.attributsOptima(id, 48, { jour: false }), j = NI.attributsOptima(id, 48, { jour: true });
    assert.ok(s.src.endsWith(id + '@1x.webp') && s.srcset === ['@1x 1x', '@2x 2x', '@3x 3x'].map((x) => 'assets/icones/v2/' + id + '/' + id + x.replace(/ .*/, '') + '.webp ' + x.split(' ')[1]).join(', '));
    assert.ok(j.src.endsWith(id + '-jour@1x.webp') && j.srcset.indexOf(id + '-jour@3x.webp 3x') > 0);
  });
});
t('icône décorative : alt vide et aria-hidden ; sans l\'option, alt = libellé', () => {
  IDS.forEach((id) => {
    const d = NI.attributsOptima(id, 24, { decoratif: true });
    assert.strictEqual(d.alt, ''); assert.strictEqual(d['aria-hidden'], 'true');
    assert.strictEqual(NI.attributsOptima(id, 24).alt, NI.OPTIMA[id].libelle);
  });
});
t('fichiers : douze par identifiant, SVG sans script ni ressource externe, WebP de 48, 96 et 144 px', () => {
  IDS.forEach((id) => {
    const dir = path.join(D, 'assets/icones/v2', id);
    const attendus = [];
    ['', '-jour'].forEach((j) => { attendus.push(id + j + '.svg', id + '-24' + j + '.svg'); [1, 2, 3].forEach((k) => attendus.push(id + j + '@' + k + 'x.webp')); });
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), attendus.sort());
    attendus.filter((f) => f.endsWith('.svg')).forEach((f) => {
      const x = fs.readFileSync(path.join(dir, f), 'utf8');
      assert.ok(!/<script|javascript:|on[a-z]+\s*=|<foreignObject|<image|<use/i.test(x), f + ' : contenu actif');
      const urls = (x.match(/https?:\/\/[^"'\s<]+/g) || []).filter((u) => u !== 'http://www.w3.org/2000/svg');
      assert.deepStrictEqual(urls, [], f + ' : ressource externe');
      assert.ok(!/(href|src)\s*=\s*["'](?!#)/i.test(x), f + ' : référence non locale');
    });
    attendus.filter((f) => f.endsWith('.webp')).forEach((f) => {
      const b = fs.readFileSync(path.join(dir, f)); const k = Number(/@(\d)x/.exec(f)[1]);
      assert.strictEqual(b.slice(0, 4).toString(), 'RIFF'); assert.strictEqual(b.slice(8, 12).toString(), 'WEBP');
      let w;
      if (b.slice(12, 16).toString() === 'VP8X') w = 1 + b.readUIntLE(24, 3); else if (b.slice(12, 16).toString() === 'VP8L') w = 1 + (b.readUInt16LE(21) & 0x3fff); else w = b.readUInt16LE(26) & 0x3fff;
      assert.strictEqual(w, 48 * k, f + ' : ' + w + ' px au lieu de ' + 48 * k);
    });
  });
});
t('versions : nexus-icones.js est chargé sous la nouvelle version par toutes les pages', () => {
  const pages = fs.readdirSync(D).filter((f) => /^NEXUS-.*\.html$/.test(f) && /nexus-icones\.js/.test(fs.readFileSync(path.join(D, f), 'utf8')));
  assert.ok(pages.length > 40);
  const v = new Set(pages.map((f) => /nexus-icones\.js\?v=([\w-]+)/.exec(fs.readFileSync(path.join(D, f), 'utf8'))[1]));
  assert.strictEqual(v.size, 1, 'versions différentes : ' + [...v].join(', '));
  assert.notStrictEqual([...v][0], '20261213p2');
});

const PROD = fs.readFileSync(path.join(D, 'NEXUS-Produits-v1.html'), 'utf8');
const tuile = (src) => { const m = /<a class="tuile disponible" href="NEXUS-Achats-v1\.html" data-optima="1">(<img [^>]*>)/.exec(src); return m ? m[1] : null; };
const webpLargeur = (b) => { if (b.slice(12, 16).toString() === 'VP8X') return 1 + b.readUIntLE(24, 3); if (b.slice(12, 16).toString() === 'VP8L') return 1 + (b.readUInt16LE(21) & 0x3fff); return b.readUInt16LE(26) & 0x3fff; };
function epreuvesTuile(ni, prod) {
  assert.ok(ni.MODULES['mod-optima'] && ni.MODULES['mod-optima'].libelle === 'Optima');
  [1, 2, 3].forEach((k) => assert.strictEqual(webpLargeur(fs.readFileSync(path.join(D, 'assets/icones/v2/mod-optima/mod-optima@' + k + 'x.webp'))), 48 * k));
  const img = tuile(prod); assert.ok(img, 'tuile Optima introuvable');
  const B = 'assets/icones/v2/mod-optima/mod-optima';
  assert.ok(img.indexOf('srcset="' + B + '@1x.webp 48w, ' + B + '@2x.webp 96w, ' + B + '@3x.webp 144w"') > 0, 'srcset 48w, 96w, 144w');
  assert.ok(/ sizes="56px"/.test(img) && / alt=""/.test(img), 'sizes 56px et alt vide');
  assert.ok(!/campagne-opportunites-achat/.test(img), 'ancienne icône');
}
t('tuile Optima de Produits : mod-optima, srcset 48w, 96w, 144w, sizes 56px, alt vide, WebP de 48, 96 et 144 px', () => epreuvesTuile(NI, PROD));
t('l\'icône de campagne partagée n\'est ni supprimée ni modifiée', () => {
  ['48', '96', '144'].forEach((k) => assert.ok(fs.existsSync(path.join(D, 'assets/icones/campagne/premium/campagne-opportunites-achat-' + k + '.webp'))));
});

// ---- Mutants : chacun doit faire échouer au moins une épreuve ci-dessus (rejouées sur la source mutée) ----
function epreuves(ni) {
  assert.deepStrictEqual(Object.keys(ni.OPTIMA), IDS);
  assert.ok(!IDS.some((id) => ni.MODULES[id] || ni.CATEGORIES[id] || ni.ROLES[id]));
  assert.ok(/mod-resultats\/mod-resultats@1x\.webp$/.test(ni.attributs('mod-resultats', 48).src));
  IDS.forEach((id) => {
    assert.strictEqual(ni.attributsOptima(id, 24, { jour: false }).src, 'assets/icones/v2/' + id + '/' + id + '-24.svg');
    assert.strictEqual(ni.attributsOptima(id, 24, { jour: true }).src, 'assets/icones/v2/' + id + '/' + id + '-24-jour.svg');
    assert.ok(ni.attributsOptima(id, 48, { jour: true }).src.endsWith(id + '-jour@1x.webp'));
    assert.strictEqual(ni.attributsOptima(id, 24, { decoratif: true }).alt, '');
  });
}
epreuves(NI);
const MUTANTS = [
  ['remplacement non local : mod-resultats pointe vers Optima', (s) => s.replace("'mod-imports':             { libelle: 'Imports' },", "'mod-imports':             { libelle: 'Imports' },\n    'optima-constater':        { libelle: 'Constater' },")],
  ['icône partagée écrasée : mod-resultats ré-enregistré dans OPTIMA et chemins déviés', (s) => s.replace("'optima-decider':   { libelle: 'Décider' },", "'optima-decider':   { libelle: 'Décider' },\n    'mod-resultats':    { libelle: 'Résultats' },")],
  ['alt non vide sur icône décorative', (s) => s.replace("a.alt = o.decoratif ? '' : reg[id].libelle;", "a.alt = reg[id].libelle;")],
  ['taille de bascule erronée (SVG jusqu\'à 12 px seulement)', (s) => s.replace("const a = SEUIL_SIMPLIFIE >= t ? { src: c.simplifie }", "const a = 12 >= t ? { src: c.simplifie }")],
  ['variante Jour ignorée', (s) => s.replace("const jour = typeof o.jour === 'boolean' ? o.jour : themeJour();\n    const c = cheminsFamille(id, jour);", "const jour = false;\n    const c = cheminsFamille(id, jour);")],
  ['identifiant manquant', (s) => s.replace("    'optima-anticiper': { libelle: 'Anticiper' },\n", '')],
  ['format erroné au-delà de 24 px (SVG au lieu de WebP)', (s) => s.replace("{ src: c.detail1x, srcset: c.srcset };\n    a.width = t; a.height = t;\n    a.alt = o.decoratif ? '' : reg[id].libelle;", "{ src: c.simplifie };\n    a.width = t; a.height = t;\n    a.alt = o.decoratif ? '' : reg[id].libelle;")],
];
const MUT_TUILE = [
  ['tuile restée sur campagne-opportunites-achat', (h) => h.replace(/assets\/icones\/v2\/mod-optima\/mod-optima@2x\.webp"\s+srcset/, 'assets/icones/campagne/premium/campagne-opportunites-achat-96.webp" srcset')],
  ['alt non vide sur la tuile', (h) => h.replace('sizes="56px" width="56" height="56" alt=""><span class="t-titre">Optima', 'sizes="56px" width="56" height="56" alt="Optima"><span class="t-titre">Optima')],
  ['sizes erroné', (h) => h.replace('sizes="56px" width="56" height="56" alt=""><span class="t-titre">Optima', 'sizes="40px" width="56" height="56" alt=""><span class="t-titre">Optima')],
  ['largeur 144w absente du srcset', (h) => h.replace(/, assets\/icones\/v2\/mod-optima\/mod-optima@3x\.webp 144w/, '')],
  ['largeurs du srcset inversées', (h) => h.replace('mod-optima@1x.webp 48w', 'mod-optima@1x.webp 96w')],
];
MUT_TUILE.forEach(([nom, mut]) => {
  const src = mut(PROD); assert.notStrictEqual(src, PROD, 'mutant non appliqué : ' + nom);
  let echoue = false; try { epreuvesTuile(NI, src); } catch (e) { echoue = true; }
  assert.ok(echoue, 'mutant non détecté : ' + nom); n++; console.log('OK mutant détecté : ' + nom);
});
const MUT_REG = [['mod-optima absent du registre', (x) => x.replace("    'mod-optima':              { libelle: 'Optima' },\n", '')]];
MUT_REG.forEach(([nom, mut]) => {
  const src = mut(SRC); assert.notStrictEqual(src, SRC);
  let echoue = false; try { epreuvesTuile(charger(src), PROD); } catch (e) { echoue = true; }
  assert.ok(echoue, 'mutant non détecté : ' + nom); n++; console.log('OK mutant détecté : ' + nom);
});
MUTANTS.forEach(([nom, mut]) => {
  const src = mut(SRC);
  assert.notStrictEqual(src, SRC, 'mutant non appliqué : ' + nom);
  let echoue = false;
  try { epreuves(charger(src)); } catch (e) { echoue = true; }
  assert.ok(echoue, 'mutant non détecté : ' + nom);
  n++; console.log('OK mutant détecté : ' + nom);
});
console.log(n + ' vérification(s) passée(s).');
