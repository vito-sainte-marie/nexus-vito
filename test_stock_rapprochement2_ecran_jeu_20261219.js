'use strict';

// Épreuve de FORME de outils/stock-rapprochement2-ecran-jeu-test.sql et -jeu-retrait.sql (incrément E0 de
// l'écran SR-2). Aucune base : l'épreuve ne dit pas que le script s'exécute, seulement qu'il garde sa forme.
//   J1. Marqueur VOLUME-SR2-ECRAN dans les deux fichiers ; le jeu dit en tête qu'il n'est PAS annulé.
//   J2. Gardes G1, G2, G3, G5, G6 présentes AVANT la première écriture du jeu ; seuils 500 et 10 000.
//   J3. Le jeu finit par commit (il reste en place), le retrait aussi ; aucun rollback.
//   J4. Chaque suppression du retrait exige le site ET le marqueur.
//   J5. Le jeu pose tout ce que la fiche demande : statuts nouvelle, connue_modifiee, connue_identique,
//       rejetee, doublon_fichier, un lot superseded, un lot de rattrapage, un lien, des produits avec et sans
//       code-barres, trois noms qui ne diffèrent que par l'accent ou la casse.
//   J6. Aucun nom réel, aucun identifiant : pas de site réel, de uuid littéral ni d'adresse.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const lire = n => fs.readFileSync(path.join(__dirname, 'outils', n), 'utf8');
const JEU = lire('stock-rapprochement2-ecran-jeu-test.sql');
const RETRAIT = lire('stock-rapprochement2-ecran-jeu-retrait.sql');

let ok = 0, ko = 0;
function cas(nom, f) {
  try { f(); ok++; } catch (e) { ko++; console.error('ECHEC ' + nom + '\n  ' + String(e.message).split('\n')[0]); }
}
const nu = s => s.replace(/--[^\n]*/g, '');

function verifier(jeu, retrait) {
  const e = [];
  const j = nu(jeu), r = nu(retrait);
  for (const [n, t] of [['jeu', jeu], ['retrait', retrait]]) {
    if (!t.includes("c_marque constant text := 'VOLUME-SR2-ECRAN'") && !nu(t).includes("'VOLUME-SR2-ECRAN'")) e.push('J1 marqueur absent du ' + n);
  }
  if (!/N'EST PAS UNE TRANSACTION ANNUL/.test(jeu)) e.push('J1 le jeu ne dit pas qu\'il n\'est pas annule');
  const premiere = j.search(/insert\s+into/i);
  for (const g of ['ARRET G1', 'ARRET G2', 'ARRET G3', 'ARRET G5', 'ARRET G6']) {
    const p = j.indexOf(g);
    if (p < 0 || p > premiere) e.push('J2 garde absente ou apres la premiere ecriture : ' + g);
  }
  if (!/v_nb_produits > 500\b/.test(j) || !/v_nb_lignes > 10000\b/.test(j)) e.push('J2 seuils G6');
  if (!/position\('test' in lower\(v_site\)\)/.test(j) || !/position\('test' in lower\(v_site\)\)/.test(r)) e.push('J2 garde « test » absente');
  if (!/commit;\s*$/.test(j.trim()) || /\brollback\b/i.test(j)) e.push('J3 le jeu doit finir par commit, sans rollback');
  if (!/commit;\s*$/.test(r.trim()) || /\brollback\b/i.test(r)) e.push('J3 le retrait doit finir par commit, sans rollback');
  const dels = [...r.matchAll(/delete\s+from[^;]*;/gi)].map(m => m[0]);
  if (dels.length < 6) e.push('J4 moins de six suppressions dans le retrait');
  for (const d of dels) if (!/c_marque/.test(d) || !/v_site/.test(d)) e.push('J4 suppression sans site ou sans marqueur : ' + d.slice(0, 50));
  for (const s of ["'nouvelle'", "'connue_modifiee'", "'connue_identique'", "'rejetee'", "'doublon_fichier'", "'superseded'", "'published'", 'lot de rattrapage', 'stock_rapprochement_articles', 'Éclair', 'Eclair', 'eclair', '0719SR2E000001']) {
    if (!j.includes(s)) e.push('J5 le jeu ne pose pas : ' + s);
  }
  if (!/\(2, 'Produit lié', null::text\)/.test(j)) e.push('J5 produit sans code-barres lie absent');
  if (/vito|sainte-marie|@[a-z]+\.[a-z]|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(jeu + retrait)) e.push('J6 nom reel ou identifiant');
  return e;
}

cas('jeu et retrait respectent J1 a J6', () => assert.deepStrictEqual(verifier(JEU, RETRAIT), []));

const rem = (t, a, b) => { assert.ok(t.includes(a), 'ancre de mutant absente : ' + a); return t.replace(a, b); };
[
  ['marqueur du retrait change', () => verifier(JEU, RETRAIT.split("c_marque constant text := 'VOLUME-SR2-ECRAN'").join("c_marque constant text := 'AUTRE'"))],
  ['garde G2 retiree du jeu', () => verifier(rem(JEU, "if position('test' in lower(v_site)) = 0 then", "if false then"), RETRAIT)],
  ['garde G5 retiree du jeu', () => verifier(rem(JEU, 'ARRET G5', 'ARRET Gx'), RETRAIT)],
  ['garde G6 retiree du jeu', () => verifier(rem(JEU, 'v_nb_produits > 500', 'v_nb_produits > 5000000'), RETRAIT)],
  ['jeu qui finit par rollback', () => verifier(JEU.replace(/commit;\s*$/, 'rollback;\n'), RETRAIT)],
  ['avertissement « non annule » retire', () => verifier(rem(JEU, "N'EST PAS UNE TRANSACTION ANNUL", 'EST UNE TRANSACTION ANNUL'), RETRAIT)],
  ['suppression du retrait sans site', () => verifier(JEU, rem(RETRAIT, 'delete from public.inventaire_categories c where c.site = v_site and c.nom = c_marque;', 'delete from public.inventaire_categories c where c.nom = c_marque;'))],
  ['suppression du retrait sans marqueur', () => verifier(JEU, rem(RETRAIT, 'delete from public.stock_releves s where s.site = v_site and s.categorie = c_marque and s.article like c_marque || \' %\';', 'delete from public.stock_releves s where s.site = v_site;'))],
  ['lot remplace retire du jeu', () => verifier(rem(JEU, "'superseded'", "'published'"), RETRAIT)],
  ['lignes rejetee retirees', () => verifier(rem(JEU, "'rejetee'", "'nouvelle'").split("'rejetee'").join("'nouvelle'"), RETRAIT)],
  ['nom reel ajoute', () => verifier(JEU + "\n-- site vito-sainte-marie\n", RETRAIT)],
].forEach(([nom, fn]) => cas('mutant refuse : ' + nom, () => assert.ok(fn().length > 0, 'le mutant passe')));

console.log(ok + '/' + (ok + ko) + ' controles passent.');
process.exit(ko ? 1 : 0);
