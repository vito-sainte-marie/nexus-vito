'use strict';
// MER-HOTFIX-1 (Guardian 7847664297) : chaque colonne que le code NOMME en lisant, écrivant ou filtrant `sites` doit exister dans le schéma
// reconstitué des migrations (outils/schema-sites.js). Le défaut de Production : lireClos sélectionnait `fuseau_horaire`, qui n'existe pas
// sur sites (la colonne est `timezone`) ; PostgREST refuse alors TOUTE la requête.
// Couverture : tout fichier .js et .html de la racine (hors test_*) qui contient `.from('sites')`. Pour chaque chaîne d'appels (jusqu'au « ; ») :
// colonnes de .select('...') (littéraux et constantes `const X = '...'` du même fichier), clés de .update({...}), colonnes de .eq/.is/.in/.order/.neq/.gt/.lt.
// Non couvert : `select('*')`, les colonnes d'une requête construite dynamiquement (variable non résolue : listée, jamais ignorée en silence),
// les `insert` passés par une fonction (couverts à part : ligneSite), les lectures de sites faites côté SQL (migrations, fonctions).
const fs = require('fs'), path = require('path');
const { colonnesSites } = require('./outils/schema-sites.js');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const SCHEMA = colonnesSites();

function colonnesNommees(src) {
  const trouvees = [], nonResolues = [];
  const constantes = {}; for (const m of src.matchAll(/const\s+([A-Z_a-z0-9]+)\s*=\s*(['"`])([^'"`\n]*)\2\s*;/g)) constantes[m[1]] = m[3];
  for (const m of src.matchAll(/from\(\s*['"]sites['"]\s*\)/g)) {
    let chaine = src.slice(m.index, m.index + 900); const fin = chaine.indexOf(';'); if (fin > 0) chaine = chaine.slice(0, fin);
    const autre = chaine.slice(8).search(/\.from\(|\bfrom\(/); if (autre >= 0) chaine = chaine.slice(0, autre + 8); // la chaîne s'arrête au prochain from() : jamais les filtres d'une autre table
    const s = chaine.match(/\.select\(\s*([^)]*?)\s*\)/);
    if (s) {
      const expr = s[1]; let cols = [], resolu = true;
      for (const part of expr.split('+')) { const p = part.trim(); const lit = p.match(/^(['"`])([\s\S]*)\1$/); if (lit) cols = cols.concat(lit[2].split(',')); else if (constantes[p] !== undefined) cols = cols.concat(constantes[p].split(',')); else resolu = false; }
      if (!resolu) nonResolues.push(expr);
      cols.map(c => c.trim()).filter(c => c && c !== '*' && !/[()]/.test(c)).forEach(c => trouvees.push(['select', c]));
    }
    const u = chaine.match(/\.update\(\s*\{([^}]*)\}/);
    if (u) for (const k of u[1].matchAll(/(?:^|,)\s*(?:\[\s*([A-Z_a-z0-9]+)\s*\]|([a-z_0-9]+))\s*:/g)) { const c = k[2] || constantes[k[1]]; if (c) trouvees.push(['update', c]); else nonResolues.push('update ' + k[1]); }
    for (const f of chaine.matchAll(/\.(?:eq|neq|is|in|order|gt|gte|lt|lte)\(\s*(?:['"]([a-z_0-9]+)['"]|([A-Z_]+))/g)) { const c = f[1] || constantes[f[2]]; if (c) trouvees.push(['filtre', c]); else nonResolues.push('filtre ' + f[2]); }
  }
  return { trouvees, nonResolues };
}
const inconnues = (src) => colonnesNommees(src).trouvees.filter(([, c]) => !SCHEMA.has(c));

const fichiers = fs.readdirSync(__dirname).filter(f => /\.(js|html)$/.test(f) && !/^test_/.test(f));
const lecteurs = fichiers.filter(f => /from\(\s*['"]sites['"]\s*\)/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
console.log('Colonnes de sites nommées par le code, contre le schéma des migrations');
ok(['timezone', 'mise_en_route_close_le', 'brief_nexus_inclus', 'forfait', 'site_id', 'nom_entreprise'].every(c => SCHEMA.has(c)) && !SCHEMA.has('fuseau_horaire'), 'schéma reconstitué : timezone et mise_en_route_close_le présentes, fuseau_horaire absente');
ok(lecteurs.includes('nexus-mise-en-route.js') && lecteurs.includes('NEXUS-Admin-Sites-v1.html') && lecteurs.length >= 8, 'fichiers qui lisent sites : ' + lecteurs.length + ' (dont nexus-mise-en-route.js et Admin Sites)');
let nonRes = [];
for (const f of lecteurs) {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8'); const r = colonnesNommees(src);
  nonRes = nonRes.concat(r.nonResolues.map(x => f + ' : ' + x));
  const mauvaises = r.trouvees.filter(([, c]) => !SCHEMA.has(c));
  ok(mauvaises.length === 0, f + ' : ' + r.trouvees.length + ' colonne(s) nommée(s), toutes au schéma' + (mauvaises.length ? ' (inconnues : ' + mauvaises.map(x => x.join(' ')).join(', ') + ')' : ''));
}
ok(nonRes.length === 0, 'aucune requête construite dynamiquement non résolue' + (nonRes.length ? ' : ' + nonRes.join(' ; ') : ''));
const creation = fs.readFileSync(path.join(__dirname, 'nexus-site-creation.js'), 'utf8');
const ligne = (creation.match(/function ligneSite\([^)]*\)\s*\{\s*return\s*\{([^}]*)\}/) || [])[1] || '';
ok(ligne && [...ligne.matchAll(/([a-z_]+)\s*:/g)].every(m => SCHEMA.has(m[1])), 'création d’un site (ligneSite) : colonnes toutes au schéma');
// Mutants sur le vrai fichier
const MER = fs.readFileSync(path.join(__dirname, 'nexus-mise-en-route.js'), 'utf8');
const mut = [
  ['colonne inexistante dans le select (fuseau_horaire)', MER.replace("select(COLONNE_CLOS + ', timezone')", "select(COLONNE_CLOS + ', fuseau_horaire')")],
  ['colonne inexistante dans un filtre', MER.replace(".eq('site_id', site);", ".eq('site', site);")],
  ['colonne inexistante dans l’update', MER.replace('.update({ [COLONNE_CLOS]: maintenant })', ".update({ ferme_le: maintenant })")],
  ['constante de colonne renommée', MER.replace("const COLONNE_CLOS = 'mise_en_route_close_le'", "const COLONNE_CLOS = 'mise_en_route_close'")],
];
for (const [nom, src] of mut) { ok(src !== MER, 'ancre du mutant « ' + nom + ' »'); ok(inconnues(src).length > 0, 'mutant tué : ' + nom); }
const ADMIN = fs.readFileSync(path.join(__dirname, 'NEXUS-Admin-Sites-v1.html'), 'utf8');
ok(inconnues(ADMIN.replace(".update({ forfait: forfaitChoisi })", ".update({ forfait_x: forfaitChoisi })")).length > 0, 'mutant tué : colonne inexistante dans un update d’Admin Sites');
console.log('\n' + n + ' vérifications');
