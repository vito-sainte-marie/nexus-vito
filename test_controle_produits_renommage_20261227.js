'use strict';
// CONTROLE-PRODUITS-RENFORT, PR 2 (Guardian 8130406546) : le nom AFFICHÉ de la fonction devient « Contrôle produits ». Aucun nom technique ne change.
// Ce que ce test NE prouve PAS : le rendu (aucun navigateur). Il lit les textes des endroits listés dans la PR. Les libellés techniques laissés volontairement
// (registre d'icônes, commentaires, noms de fichiers, RPC, clés) ne sont pas contrôlés ici. Jeux fictifs. Règle 12.10 : règle, épreuve, mutants.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const charger = src => { const m = { exports: {} }; new Function('module', 'self', src)(m, undefined); return m.exports; };
const SRC = { vocab: lire('nexus-vocabulaire-controle-catalogue.js'), page: lire('NEXUS-Controle-Catalogue-v1.html'), produits: lire('NEXUS-Produits-v1.html'),
  consultees: lire('nexus-vocabulaire-pages-consultees.js'), pc: lire('NEXUS-Pages-Consultees-v1.html'), ps: lire('NEXUS-Parametres-Station-v1.html') };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const ANCIEN = /Contrôle catalogue/i;
function epreuve(S) {
  const f = [];
  const V = charger(S.vocab);
  if (V.page.titre !== 'Contrôle produits' || V.page.surtitre !== 'Produits') f.push('titre ou surtitre de la page');
  if (ANCIEN.test(JSON.stringify(V))) f.push('ancien libellé dans le lexique de la page');
  if (!/<title>NEXUS : Contrôle produits<\/title>/.test(S.page) || ANCIEN.test(S.page.replace(/<!--[\s\S]*?-->/g, ''))) f.push('titre du document de la page');
  if (!/<span class="t-titre">Contrôle produits<\/span>/.test(S.produits) || /<span class="t-titre">Contrôle catalogue<\/span>/.test(S.produits)) f.push('tuile de Produits');
  if (!/'Controle-Catalogue-v1': 'Contrôle produits'/.test(S.consultees)) f.push('libellé des pages consultées');
  // Les pages qui chargent un script modifié changent son ?v= (garde de cache) : chaque page voit la même version que les autres.
  const v = h => (/nexus-vocabulaire-pages-consultees\.js\?v=([^"]+)"/.exec(h) || [])[1];
  if (!v(S.pc) || v(S.pc) !== v(S.ps)) f.push('?v= du libellé des pages consultées différent entre les deux pages');
  if (!/nexus-vocabulaire-controle-catalogue\.js\?v=[^"]+"/.test(S.page)) f.push('?v= du lexique de la page');
  // Noms techniques inchangés.
  if (!/data-controle-catalogue="1"/.test(S.produits) || !/href="NEXUS-Controle-Catalogue-v1\.html"/.test(S.produits)) f.push('nom technique de la tuile de Produits');
  if (!/NexusVocabControleCatalogue/.test(S.vocab) || !/'Controle-Catalogue-v1'/.test(S.consultees)) f.push('nom technique du lexique ou de la clé');
  return f;
}
const rep = (s, a, b) => { if (s.split(a).length < 2) throw new Error('ancre absente : ' + a.slice(0, 60)); return s.split(a).join(b); };
const M = (cle, a, b) => Object.assign({}, SRC, { [cle]: rep(SRC[cle], a, b) });
const base = epreuve(SRC);
ok(base.length === 0, 'le code réel passe toute l\'épreuve' + (base.length ? ' : ' + base.join(' ; ') : ''));
const mutants = {
  'ancien libellé dans le lexique': M('vocab', "page: { titre: 'Contrôle produits'", "page: { titre: 'Contrôle catalogue'"),
  'ancien libellé dans une règle du lexique': M('vocab', 'Un scan de contrôle produits ne vaut pas comptage.', 'Un scan de contrôle catalogue ne vaut pas comptage.'),
  'ancien titre du document': M('page', '<title>NEXUS : Contrôle produits</title>', '<title>NEXUS : Contrôle catalogue</title>'),
  'ancienne tuile de Produits': M('produits', '<span class="t-titre">Contrôle produits</span>', '<span class="t-titre">Contrôle catalogue</span>'),
  'ancien libellé des pages consultées': M('consultees', "'Controle-Catalogue-v1': 'Contrôle produits'", "'Controle-Catalogue-v1': 'Contrôle catalogue'"),
  'nom technique renommé (tuile)': M('produits', 'data-controle-catalogue="1"', 'data-controle-produits="1"'),
  'nom technique renommé (clé)': M('consultees', "'Controle-Catalogue-v1': 'Contrôle produits'", "'Controle-Produits-v1': 'Contrôle produits'"),
  '?v= non aligné entre les deux pages': Object.assign({}, SRC, { ps: SRC.ps.replace(/(nexus-vocabulaire-pages-consultees\.js\?v=)[^"]+/, '$1autre') }),
};
for (const [nom, S] of Object.entries(mutants)) { let r; try { r = epreuve(S); } catch (e) { r = ['exception : ' + e.message]; } ok(r.length > 0 && !r.some(x => x.startsWith('exception')), 'mutant tué : ' + nom); }
console.log('\n' + n + ' vérifications, ' + echecs + ' échec(s).');
process.exit(echecs ? 1 : 0);
