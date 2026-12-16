// Épreuves de la règle unique de rapprochement des noms (nexus-rapprochement.js), un mutant par point.
// Données fictives seulement.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const FICHIER = path.join(__dirname, 'nexus-rapprochement.js');
const SOURCE = fs.readFileSync(FICHIER, 'utf8');

function charger(src) {
  const m = { exports: {} };
  const bac = {};
  new Function('module', 'globalThis', 'window', src)(m, bac, undefined);
  return m.exports;
}

// Chaque épreuve lève une exception si la règle n'est pas tenue.
const EPREUVES = {
  '1 code-barres normalisé (chiffres seuls) quand les deux côtés en ont un': R => {
    assert.strictEqual(R.normaliserCode(' 3 017-620.422003 '), '3017620422003');
    assert.strictEqual(R.normaliserCode('sans code'), null);
    const r = R.rapprocher([{ libelle: 'Nom du stock', code_barres: '3017 6204 22003' }],
      [{ article: 'Autre nom en caisse', code_barres: '3017620422003' }, { article: 'Nom du stock', code_barres: '1111111111111' }]);
    assert.strictEqual(r.gauche[0].classe, 'certain');
    assert.strictEqual(r.gauche[0].par, 'code_barres');
    assert.deepStrictEqual(r.gauche[0].droite, [0]);
  },
  '2 code-barres emprunté à la ligne Ventes de même libellé, si ce libellé est unique': R => {
    // Deux périodes de ventes : une ligne porte le code, l'autre (renommée) aussi ; le stock n'a pas de code.
    // Trois lignes de ventes : une période sans code-barres, deux avec le même code (dont une renommée).
    const ventes = [{ article: 'Biscuit Fictif 200G', code_barres: '2000000000017' }, { article: 'Biscuit fictif 200g' },
      { article: 'BISCUIT FICTIF NOUVEAU 200G', code_barres: '2000000000017' }];
    const r = R.rapprocher([{ article: 'Biscuit fictif 200g' }], ventes);
    assert.strictEqual(r.gauche[0].classe, 'certain');
    assert.strictEqual(r.gauche[0].par, 'code_barres_ventes');
    assert.deepStrictEqual(r.gauche[0].droite, [0, 1, 2]);
    // Le libellé porte deux codes différents côté Ventes : pas d'emprunt, ambigu.
    const r2 = R.rapprocher([{ article: 'Biscuit fictif 200g' }],
      [{ article: 'Biscuit Fictif 200G', code_barres: '2000000000017' }, { article: 'Biscuit Fictif 200G', code_barres: '2000000000024' }, { article: 'Biscuit Fictif 200G' }]);
    assert.strictEqual(r2.gauche[0].classe, 'ambigu');
    // La ligne sans code ne rejoint aucun des deux codes.
    const r3 = R.rapprocher([{ article: 'Stock codé', code_barres: '2000000000017' }],
      [{ article: 'Biscuit Fictif 200G', code_barres: '2000000000017' }, { article: 'Biscuit Fictif 200G', code_barres: '2000000000024' }, { article: 'Biscuit Fictif 200G' }]);
    assert.deepStrictEqual(r3.gauche[0].droite, [0]);
  },
  '3a libellé normalisé : accents, casse, ponctuation, espaces': R => {
    assert.strictEqual(R.normaliserLibelle('  Café  CRÈME, «moulu»  '), 'cafe creme moulu');
    const r = R.rapprocher([{ article: 'CAFE CREME MOULU' }], [{ article: 'Café crème-moulu' }]);
    assert.strictEqual(r.gauche[0].classe, 'certain');
    assert.strictEqual(r.gauche[0].par, 'libelle');
  },
  '3b suffixe de conditionnement -NNP retiré': R => {
    assert.strictEqual(R.normaliserLibelle('EAU FICTIVE 50CL-24P'), 'eau fictive 50cl');
    const r = R.rapprocher([{ article: 'EAU FICTIVE 50CL-24P' }], [{ article: 'Eau fictive 50cl' }]);
    assert.strictEqual(r.gauche[0].classe, 'certain');
  },
  '3c poids, volume et barre oblique conservés': R => {
    assert.strictEqual(R.normaliserLibelle('Gaz fictif 13 KG'), 'gaz fictif 13 kg');
    assert.strictEqual(R.normaliserLibelle('Huile 5W/30 1L'), 'huile 5w/30 1l');
    const r = R.rapprocher([{ article: 'Gaz fictif 13 KG' }], [{ article: 'Gaz fictif 6 KG' }, { article: 'Gaz fictif 13 KG' }]);
    assert.deepStrictEqual(r.gauche[0].droite, [1]);
    const r2 = R.rapprocher([{ article: 'Huile 5W/30' }], [{ article: 'Huile 5W 30' }, { article: 'Huile 5W/30' }]);
    assert.deepStrictEqual(r2.gauche[0].droite, [1]);
  },
  '3d la catégorie n\'entre pas dans la clé': R => {
    const r = R.rapprocher([{ article: 'Chips fictives 45g', categorie: 'EPICERIE SALEE' }], [{ article: 'Chips fictives 45g', rayon: 'Snacking' }]);
    assert.strictEqual(r.gauche[0].classe, 'certain');
  },
  '3e la catégorie départage un libellé ambigu': R => {
    const ventes = [{ article: 'Lot fictif', rayon: 'Boissons', code_barres: '3000000000014' }, { article: 'Lot fictif', rayon: 'Hygiène', code_barres: '3000000000021' }];
    const r = R.rapprocher([{ article: 'Lot fictif', categorie: 'HYGIENE' }], ventes);
    assert.strictEqual(r.gauche[0].classe, 'certain');
    assert.strictEqual(r.gauche[0].par, 'categorie');
    assert.deepStrictEqual(r.gauche[0].droite, [1]);
    // Deux lignes de stock pour le même article de ventes : la catégorie départage aussi de ce côté.
    const r2 = R.rapprocher([{ article: 'Sac fictif', categorie: 'Divers' }, { article: 'Sac fictif', categorie: 'Bazar' }], [{ article: 'Sac fictif', rayon: 'Bazar' }]);
    assert.deepStrictEqual(r2.gauche.map(l => l.classe), ['ambigu', 'certain']);
  },
  '4a classes certain, ambigu, absent ; un ambigu n\'est jamais rapproché': R => {
    const ventes = [{ article: 'Bonbon fictif', code_barres: '4000000000013' }, { article: 'Bonbon fictif', code_barres: '4000000000020' }, { article: 'Gomme fictive' }];
    const r = R.rapprocher([{ article: 'Bonbon fictif' }, { article: 'Gomme fictive' }, { article: 'Inconnu fictif' }], ventes);
    assert.deepStrictEqual(r.gauche.map(l => l.classe), ['ambigu', 'certain', 'absent']);
    assert.deepStrictEqual(r.gauche[0].droite, []);
    assert.deepStrictEqual(r.droite.map(l => l.classe), ['ambigu', 'ambigu', 'certain']);
    assert.deepStrictEqual(r.bilan.gauche, { certain: 1, ambigu: 1, absent: 1 });
    // Deux lignes de stock identiques pour un seul article vendu : ambigu des deux côtés.
    const r2 = R.rapprocher([{ article: 'Gomme fictive' }, { article: 'GOMME FICTIVE' }], [{ article: 'Gomme fictive' }]);
    assert.deepStrictEqual(r2.gauche.map(l => l.classe), ['ambigu', 'ambigu']);
  },
  '4b un alias manuel vérifié donne certain ; non vérifié, il est ignoré': R => {
    const ventes = [{ article: 'Bougie fictive parfum A' }];
    const alias = [{ gauche: 'BOUGIE FICT. A', droite: { libelle: 'Bougie fictive parfum A' }, verifie: true }];
    const r = R.rapprocher([{ article: 'BOUGIE FICT. A' }], ventes, { alias });
    assert.strictEqual(r.gauche[0].classe, 'certain');
    assert.strictEqual(r.gauche[0].par, 'alias');
    const r2 = R.rapprocher([{ article: 'BOUGIE FICT. A' }], ventes, { alias: [Object.assign({}, alias[0], { verifie: false })] });
    assert.strictEqual(r2.gauche[0].classe, 'absent');
  },
  '5 jamais de similarité approchée (inclusion, préfixe, distance d\'édition)': R => {
    const ventes = [{ article: 'Soda fictif 33cl zero' }, { article: 'Jus fictif orange' }, { article: 'Thé fictif vertt' }];
    const r = R.rapprocher([{ article: 'Soda fictif 33cl' }, { article: 'Jus fictif orange pressée' }, { article: 'The fictif vert' }], ventes);
    assert.deepStrictEqual(r.gauche.map(l => l.classe), ['absent', 'absent', 'absent']);
  },
  '6 le préfixe de date n\'est pas retiré': R => {
    assert.strictEqual(R.normaliserLibelle('15/11 Café fictif'), '15/11 cafe fictif');
    const r = R.rapprocher([{ article: 'Café fictif' }], [{ article: '15/11 Café fictif' }, { article: '15.11.26 - Café fictif' }]);
    assert.strictEqual(r.gauche[0].classe, 'absent');
  },
  'équivalence avec normaliserTexteVentes de l\'Inventaire': R => {
    const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Inventaire-Manager-v1.html'), 'utf8');
    const m = /function normaliserTexteVentes\(v\) \{[\s\S]*?\n  \}/.exec(html);
    assert.ok(m, 'normaliserTexteVentes introuvable');
    const inv = new Function(m[0] + '; return normaliserTexteVentes;')();
    ['Café CRÈME-24P', 'Gaz fictif 13 KG', 'Huile 5W/30', '15/11 Démarque', '  a  b ', '', null, 'Œuf fictif x6', 'EAU-6P 1,5L'].forEach(v =>
      assert.strictEqual(R.normaliserLibelle(v), inv(v), 'écart sur ' + JSON.stringify(v)));
  },
};

// Un mutant par point de la règle. Chaque mutant doit faire échouer au moins l'épreuve désignée.
const MUTANTS = [
  ['1 code-barres non normalisé', "const c = String(v).replace(/\\D+/g, '');", "const c = String(v).trim();", '1 code-barres normalisé (chiffres seuls) quand les deux côtés en ont un'],
  ['1 code-barres ignoré', "if (l.code && D.groupes.has('cb:' + l.code)) return", "if (false && l.code) return", '1 code-barres normalisé (chiffres seuls) quand les deux côtés en ont un'],
  ['2 pas d\'emprunt du code des Ventes', "cle = codes && codes.size === 1 ?", "cle = false ?", '2 code-barres emprunté à la ligne Ventes de même libellé, si ce libellé est unique'],
  ['2 emprunt même si le libellé porte plusieurs codes', "codes && codes.size === 1 ?", "codes && codes.size >= 1 ?", '2 code-barres emprunté à la ligne Ventes de même libellé, si ce libellé est unique'],
  ['3a accents conservés', ".normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')", ".normalize('NFC')", '3a libellé normalisé : accents, casse, ponctuation, espaces'],
  ['3a casse conservée', "      .toLowerCase()\n", "\n", '3a libellé normalisé : accents, casse, ponctuation, espaces'],
  ['3b suffixe -NNP conservé', "      .replace(/-\\s*\\d+p\\b/g, '')\n", "\n", '3b suffixe de conditionnement -NNP retiré'],
  ['3c barre oblique effacée', ".replace(/[^a-z0-9/]+/g, ' ')", ".replace(/[^a-z0-9]+/g, ' ')", '3c poids, volume et barre oblique conservés'],
  ['3c poids retiré', ".trim().replace(/\\s+/g, ' ');\n  }", ".replace(/\\b\\d+ ?(kg|g|l|cl|ml)\\b/g, '').trim().replace(/\\s+/g, ' ');\n  }", '3c poids, volume et barre oblique conservés'],
  ['3d catégorie dans la clé', "const lireLibelle = o => champ(o, ['libelle', 'article', 'designation']);", "const lireLibelle = o => [champ(o, ['categorie', 'rayon']), champ(o, ['libelle', 'article', 'designation'])].filter(Boolean).join(' ');", '3d la catégorie n\'entre pas dans la clé'],
  ['3e pas de départage par catégorie', "if (memeCat.length === 1) return { groupes: memeCat", "if (false) return { groupes: memeCat", '3e la catégorie départage un libellé ambigu'],
  ['4a ambigu rapproché au premier candidat', "if (gs.length === 1) return { groupes: gs,", "if (gs.length >= 1) return { groupes: gs.slice(0, 1),", '4a classes certain, ambigu, absent ; un ambigu n\'est jamais rapproché'],
  ['4a doublon côté stock non détecté', "      rs.forEach(r => { r.ambiguGauche = true; });\n", "\n", '4a classes certain, ambigu, absent ; un ambigu n\'est jamais rapproché'],
  ['4b alias ignoré', "const cible = alias.get(l.lib);", "const cible = null;", '4b un alias manuel vérifié donne certain ; non vérifié, il est ignoré'],
  ['4b alias non vérifié accepté', "if (!a || a.verifie !== true) return;", "if (!a) return;", '4b un alias manuel vérifié donne certain ; non vérifié, il est ignoré'],
  ['5 inclusion acceptée', "let gs = D.parLibelle.get(l.lib) || [];", "let gs = D.parLibelle.get(l.lib) || Array.from(D.parLibelle.entries()).filter(([k]) => k.includes(l.lib) || l.lib.includes(k)).map(e => e[1][0]);", '5 jamais de similarité approchée (inclusion, préfixe, distance d\'édition)'],
  ['5 distance d\'édition de 1 acceptée', "let gs = D.parLibelle.get(l.lib) || [];", "let gs = D.parLibelle.get(l.lib) || Array.from(D.parLibelle.entries()).filter(([k]) => k.length === l.lib.length + 1 && Array.from(k).some((_, i) => k.slice(0, i) + k.slice(i + 1) === l.lib)).map(e => e[1][0]);", '5 jamais de similarité approchée (inclusion, préfixe, distance d\'édition)'],
  ['6 préfixe de date retiré', ".normalize('NFD')", ".replace(/^\\s*[0-9]{1,2}[/.-][0-9]{1,2}([/.-][0-9]{2,4})?\\s*[-:]?\\s*/, '').normalize('NFD')", '6 le préfixe de date n\'est pas retiré'],
];

let echecs = 0;
const R = require(FICHIER);
for (const [nom, f] of Object.entries(EPREUVES)) {
  try { f(R); console.log('  ok  ' + nom); } catch (e) { echecs++; console.log('  ÉCHEC ' + nom + ' : ' + e.message); }
}
for (const [nom, avant, apres, cible] of MUTANTS) {
  const n = SOURCE.split(avant).length - 1;
  if (n !== 1) { echecs++; console.log('  ÉCHEC mutant « ' + nom + ' » : ancre trouvée ' + n + ' fois'); continue; }
  let M;
  try { M = charger(SOURCE.replace(avant, () => apres)); } catch (e) { console.log('  ok  mutant « ' + nom + ' » détecté (module illisible)'); continue; }
  let tue = false;
  try { EPREUVES[cible](M); } catch (e) { tue = true; }
  if (tue) console.log('  ok  mutant « ' + nom + ' » détecté par « ' + cible + ' »');
  else { echecs++; console.log('  ÉCHEC mutant « ' + nom + ' » survivant'); }
}
// Chaque point de la règle a au moins un mutant.
['1 ', '2 ', '3a', '3b', '3c', '3d', '3e', '4a', '4b', '5 ', '6 '].forEach(p => {
  if (!MUTANTS.some(m => m[0].startsWith(p))) { echecs++; console.log('  ÉCHEC point ' + p.trim() + ' sans mutant'); }
});
console.log(echecs ? echecs + ' échec(s).' : Object.keys(EPREUVES).length + ' épreuves, ' + MUTANTS.length + ' mutants détectés.');
process.exit(echecs ? 1 : 0);
