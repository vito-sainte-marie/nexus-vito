'use strict';
// OPTIMA-CONTROLE-STOCK, incrément 1 (fiche #674, §7.4 et §9.3) : UNE règle « produit à contrôler avant réassort », dans le moteur de stock.
// Aucune base, aucun navigateur : le moteur et le réassort sont chargés dans un bac à sable avec un faux client.
// Ce que cette épreuve NE prouve PAS : le rendu, la ligne d'Optima (incrément 2), la performance, aucune donnée réelle (sur le site pilote,
// le nombre de produits à contrôler est 0 aujourd'hui : la preuve passe par les jeux simulés ci-dessous).
// Règle 12.10 : chaque règle a son épreuve et ses mutants. Les jeux diffèrent exprès : casse, espaces, états absents ou partiels, produit inactif,
// plus de dix produits, entrée invalide, entrée gelée ou modifiée après coup.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { moteur: lire('nexus-stock-moteur.js'), reappro: lire('nexus-reappro-stock-v1.js') };
let n = 0, echecs = 0;
function ok(c, m) { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } }

function bac(src) {
  const w = { console, setTimeout, Date, Promise, Number, Math, Array, String, Object, Set, Map, JSON, Error, Intl, Symbol, Boolean, RegExp, parseFloat, isFinite };
  w.window = w; w.globalThis = w; w.document = { readyState: 'complete', addEventListener() {}, querySelector() { return null; } }; w.location = { pathname: '/x' };
  vm.createContext(w);
  vm.runInContext(src.moteur, w);
  if (src.reappro) vm.runInContext(src.reappro, w);
  return w;
}
const E = (id, nature, extra) => Object.assign({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon ' + (id % 2 ? 'A' : 'B'), actif: true, stock_reference_nature: nature,
  stock_reference: nature === 'indisponible' ? null : 4, stock_reference_le: null, stock_reel_observe: nature === 'reel' ? 4 : null, stock_reel_observe_le: null, stock_theorique: nature === 'theorique' ? 4 : null }, extra || {});
const ids = r => r.produits.map(p => p.produit_id).join(',');

// Jeux de données qui diffèrent.
const JEUX = {
  simple: [E(1, 'theorique'), E(2, 'reel'), E(3, 'theorique'), E(4, 'indisponible'), E(5, 'theorique')],
  casse_espaces: [E(1, 'Theorique'), E(2, ' theorique'), E(3, 'THEORIQUE'), E(4, 'theorique '), E(5, 'theorique', { designation: '  Éclair  ', categorie: null })],
  partiels: [null, undefined, {}, E(1, undefined), E(2, null), E(3, 'theorique', { actif: undefined }), E(4, 'theorique', { designation: undefined }), E(5, 'theorique')],
  inactifs: [E(1, 'theorique', { actif: false }), E(2, 'theorique', { actif: 'true' }), E(3, 'theorique', { actif: 1 }), E(4, 'theorique')],
  douze: Array.from({ length: 12 }, (_, i) => E(i + 1, i % 3 === 0 ? 'reel' : 'theorique')),
  aucun: [E(1, 'reel'), E(2, 'indisponible')],
};
const ATTENDU = { simple: '1,3,5', casse_espaces: '5', partiels: '4,5', inactifs: '4', douze: '2,3,5,6,8,9,11,12', aucun: '' };

function epreuve(src) {
  const f = [];
  const w = bac(src), S = w.NexusStock;
  for (const [nom, jeu] of Object.entries(JEUX)) {
    const r = S.aControlerAvantReassort(jeu);
    if (ids(r) !== ATTENDU[nom]) f.push('population « ' + nom + ' » : ' + ids(r) + ' au lieu de ' + ATTENDU[nom]);
    if (r.nombre !== r.produits.length) f.push('nombre incoherent « ' + nom + ' »');
  }
  const ordre = S.aControlerAvantReassort([E(9, 'theorique'), E(2, 'theorique'), E(5, 'theorique')]);
  if (ids(ordre) !== '9,2,5') f.push('ordre reçu non conservé');
  for (const x of [null, undefined, {}, 'x', 7, [], [null]]) { const r = S.aControlerAvantReassort(x); if (r.nombre !== 0 || r.produits.length !== 0) f.push('entrée invalide ' + JSON.stringify(x)); }
  const inc = S.aControlerAvantReassort([E(1, 'theorique', { actif: false }), E(2, 'theorique')], { actifsSeulement: false });
  if (ids(inc) !== '1,2') f.push('option actifsSeulement:false');
  const gele = JEUX.simple.map(e => Object.freeze(Object.assign({}, e))); Object.freeze(gele);
  const rg = S.aControlerAvantReassort(gele); if (ids(rg) !== '1,3,5') f.push('entrée gelée');
  const jeu = JEUX.simple.map(e => Object.assign({}, e)); const rj = S.aControlerAvantReassort(jeu); jeu[0].designation = 'MODIFIE'; jeu.push(E(99, 'theorique'));
  if (rj.produits[0].article !== 'Article 1' || rj.nombre !== 3) f.push('résultat lié à l’entrée modifiée après coup (lecture qui finit pendant un appui)');
  const un = S.aControlerAvantReassort([E(7, 'theorique')]).produits[0];
  if (!(un.produit_id === 7 && un.article === 'Article 7' && un.categorie === 'Rayon A' && Object.keys(un).join() === 'produit_id,article,categorie')) f.push('forme du produit');
  if (S.estAControlerAvantReassort(null) !== false || S.estAControlerAvantReassort(E(1, 'theorique')) !== true || S.estAControlerAvantReassort(E(1, 'reel')) !== false) f.push('estAControlerAvantReassort');
  return f;
}

// Une seule voix : analyserLigne (statut theorique_seul) et le moteur rendent la même population sur les mêmes états.
function uneVoix(src) {
  const f = [];
  const w = bac(src), S = w.NexusStock, R = w.NexusReappro;
  for (const [nom, jeu] of Object.entries(JEUX)) {
    const actifs = jeu.filter(e => e && e.actif === true);
    let analyses;
    try { analyses = actifs.map(e => R.analyserLigne(e, null, 30, {})); } catch (e) { f.push('analyserLigne a levé sur « ' + nom + ' » : ' + e.message); continue; }
    const voixLigne = analyses.filter(a => a.statut === 'theorique_seul').map(a => a.produit_id).join(',');
    const voixMoteur = ids(S.aControlerAvantReassort(jeu));
    if (voixLigne !== voixMoteur) f.push('deux voix sur « ' + nom + ' » : ' + voixLigne + ' contre ' + voixMoteur);
  }
  return f;
}

console.log('Règle unique dans le moteur de stock');
const f0 = epreuve(SRC);
ok(f0.length === 0, 'jeux simple, casse et espaces, partiels, inactifs, douze produits, aucun, entrées invalides, gelée, modifiée après coup' + (f0.length ? ' (' + f0.join(' ; ') + ')' : ''));
const v0 = uneVoix(SRC);
ok(v0.length === 0, 'une seule voix : analyserLigne et aControlerAvantReassort rendent la même population sur les six jeux' + (v0.length ? ' (' + v0.join(' ; ') + ')' : ''));
const nu = s => s.replace(/\/\/.*$/gm, '');
const corps = nu(SRC.moteur).slice(nu(SRC.moteur).indexOf('function estAControlerAvantReassort'), nu(SRC.moteur).indexOf('window.NexusStock=Object.freeze'));
ok(!/NexusVocab|fetch\(|supabase|document\.|Date\.now|localStorage/.test(corps), 'les deux fonctions sont pures : ni réseau, ni lexique, ni horloge, ni stockage');
ok(/NexusStock\.estAControlerAvantReassort\(etat\)/.test(nu(SRC.reappro)) && !/ref\.nature\s*===\s*['"]theorique['"]/.test(nu(SRC.reappro)), 'analyserLigne appelle la règle du moteur et ne la redéfinit pas');
ok(/controle:NexusStock\.aControlerAvantReassort\(etats\)/.test(nu(SRC.reappro)) && /nombre:controle\.nombre,\s*produits:controle\.produits/.test(nu(SRC.reappro)), 'la carte regroupée reprend nombre et produits du moteur, sans recompter');
ok(!/produits\.length|\.length\s*[;,)]*\s*\+/.test(nu(SRC.reappro).slice(nu(SRC.reappro).indexOf('function carteGroupee'), nu(SRC.reappro).indexOf('function candidatsConseiller'))), 'carteGroupee ne compte rien');
const w2 = bac({ moteur: SRC.moteur }); ok(typeof w2.NexusStock.aControlerAvantReassort === 'function' && w2.NexusReappro === undefined, 'la règle fonctionne sans le réassort chargé (A3 : indépendante du réglage du réassort)');

console.log('Mutants');
const rep = (s, a, b) => { assert.ok(s.includes(a), 'ancre de mutant absente : ' + a); return s.replace(a, b); };
const muts = [
  ['casse et espaces normalisés', s => ({ ...s, moteur: rep(s.moteur, "return stockPourUsage(etat,'reference').nature==='theorique';", "return String(stockPourUsage(etat,'reference').nature).trim().toLowerCase()==='theorique';") }), epreuve],
  ['produit inactif compté', s => ({ ...s, moteur: rep(s.moteur, "if(options.actifsSeulement!==false&&e.actif!==true) return;", "") }), epreuve],
  ['actif lu comme vrai-ish', s => ({ ...s, moteur: rep(s.moteur, "e.actif!==true) return;", "!e.actif) return;") }), epreuve],
  ['état absent déclaré à contrôler par défaut', s => ({ ...s, moteur: rep(s.moteur, "if(!etat||typeof etat!=='object') return false;", "if(!etat||typeof etat!=='object') return true;") }), epreuve],
  ['stock indisponible compté', s => ({ ...s, moteur: rep(s.moteur, ".nature==='theorique';\n  }", ".nature!=='reel';\n  }") }), epreuve],
  ['stock réel compté', s => ({ ...s, moteur: rep(s.moteur, "return stockPourUsage(etat,'reference').nature==='theorique';", "return stockPourUsage(etat,'reference').nature==='reel';") }), epreuve],
  ['nombre décalé', s => ({ ...s, moteur: rep(s.moteur, "return {nombre:produits.length,produits};", "return {nombre:produits.length+1,produits};") }), epreuve],
  ['ordre modifié par un tri', s => ({ ...s, moteur: rep(s.moteur, "return {nombre:produits.length,produits};", "return {nombre:produits.length,produits:produits.sort((a,b)=>a.produit_id-b.produit_id)};") }), epreuve],
  ['liste partagée avec l’entrée (non copiée)', s => ({ ...s, moteur: rep(s.moteur, "produits.push({produit_id:e.produit_id,article:e.designation,categorie:e.categorie});", "produits.push(e);") }), epreuve],
  ['entrée non tableau lève', s => ({ ...s, moteur: rep(s.moteur, "(Array.isArray(etats)?etats:[]).forEach", "etats.forEach") }), epreuve],
  ['règle dupliquée dans analyserLigne', s => ({ ...s, reappro: rep(s.reappro, "if(NexusStock.estAControlerAvantReassort(etat)){", "if(ref.nature==='theorique'){") }), s => uneVoix(s).concat(/ref\.nature\s*===\s*'theorique'/.test(nu(s.reappro)) ? ['règle redéfinie dans analyserLigne'] : [])],
  ['analyserLigne plus large que le moteur', s => ({ ...s, reappro: rep(s.reappro, "if(NexusStock.estAControlerAvantReassort(etat)){", "if(NexusStock.estAControlerAvantReassort(etat)||ref.nature==='indisponible'){") }), uneVoix],
  ['comptage dans la page (carte)', s => ({ ...s, reappro: rep(s.reappro, "nombre:controle.nombre,", "nombre:controle.produits.length+0,") }), s => /nombre:controle\.nombre,\s*produits:controle\.produits/.test(nu(s.reappro)) ? [] : ['carte recompte']],
  ['carte construite avec n = 0', s => ({ ...s, reappro: rep(s.reappro, "if(!V||!controle||!(controle.nombre>0)) return null;", "if(!V||!controle) return null;") }), s => { const w = bac(s); w.NexusVocab = { stockRapprochement: { carteTheoriqueSeul: { etat: 'x', titre: n => n + ' p', decision: 'd', pourquoi: 'p', impact: 'i' } } }; const c = w.NexusReappro.candidatsConseiller({ actif: true, analyses: [], controle: { nombre: 0, produits: [] } }); return c.length ? ['carte à n = 0'] : []; }],
];
for (const [nom, mut, preuve] of muts) {
  const m = mut(SRC); ok(JSON.stringify(m) !== JSON.stringify(SRC), 'ancre du mutant « ' + nom + ' » présente');
  let r; try { r = preuve(m); } catch (e) { r = ['lève : ' + e.message]; } ok(r.length > 0, 'mutant tué : ' + nom);
}

console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : ''));
process.exit(echecs ? 1 : 0);
