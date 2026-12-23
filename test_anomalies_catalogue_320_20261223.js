// Contre-audit #711, recette de Guardian 7998367483 : à 320 px le bouton « Filtrer » ne doit pas sortir du champ de recherche, et l'en-tête se compacte sous 360 px.
// CALCUL sur les règles CSS, pas une mesure : aucun navigateur ici. La mesure sur banc reste celle de Guardian.
const fs = require('fs'); const assert = require('assert');
const SRC = fs.readFileSync(`${__dirname}/NEXUS-Catalogue-Anomalies-v1.html`, 'utf-8');
function regle(src, sel) { const i = src.indexOf(sel + '{'); if (i < 0) return null; return src.slice(i + sel.length + 1, src.indexOf('}', i)); }
function batterie(src) {
  const ko = [], t = (n, f) => { try { f(); } catch (e) { ko.push(n + ' : ' + e.message); } };
  t('la zone de recherche peut se contracter (flex:1 1 0, min-width:0)', () => { const r = regle(src, '.cb-recherche-zone'); assert(r && /flex:\s*1 1 0/.test(r) && /min-width:\s*0/.test(r), String(r)); });
  t('le champ remplit sa zone sans largeur intrinsèque (width:100%, border-box)', () => { const r = regle(src, '.cb-recherche-zone input'); assert(r && /width:\s*100%/.test(r) && /box-sizing:\s*border-box/.test(r), String(r)); });
  t('largeur : à 320 le champ garde au moins 120 px à côté du bouton (calcul)', () => {
    // 320 - 2 x 12 (carte) - 10 (espace) - bouton : texte de 11 caractères à 13 px x 0,6 + 2 x 14 de marge + 2 de bordure.
    const bouton = Math.ceil(11 * 13 * 0.6) + 28 + 2, champ = 320 - 24 - 10 - bouton;
    assert(champ >= 120, 'champ ' + champ);
    assert(/\.card\{padding:12px;\}/.test(src), 'marge de carte à 12 px sous 760');
  });
  t('sous 360 px l\'en-tête se compacte avec une spécificité qui l\'emporte sur la feuille partagée', () => { assert(/@media \(max-width:359px\)\{\.header\.nx-entete--compact\{padding:10px 14px 8px;/.test(src)); });
  return ko;
}
const base = batterie(SRC); let ok = 0, ko = 0;
const dit = (b, n) => { console.log((b ? '  ok  ' : '  KO  ') + n); b ? ok++ : ko++; };
dit(base.length === 0, 'batterie : ' + (base.join(' | ') || 'aucune épreuve en échec'));
const mut = (de, vers) => { assert.strictEqual(SRC.split(de).length, 2, de); return SRC.replace(de, vers); };
[['retour à flex:1 1 auto sans min-width', mut('.cb-recherche-zone{flex:1 1 0; min-width:0;}', '.cb-recherche-zone{flex:1 1 auto;}')],
 ['champ sans width:100%', mut('.cb-recherche-zone input{width:100%; box-sizing:border-box;}', '.cb-recherche-zone input{}')],
 ['en-tête non compacté', mut('@media (max-width:359px){.header.nx-entete--compact{padding', '@media (max-width:359px){.header.autre{padding')],
 ['compactage sans spécificité', mut('.header.nx-entete--compact{padding:10px', '.nx-entete--compact{padding:10px')]
].forEach(([n, s]) => dit(batterie(s).length > 0, 'mutant tué : ' + n));
console.log(`\n${ok} réussis, ${ko} échec(s)`); process.exit(ko ? 1 : 0);
