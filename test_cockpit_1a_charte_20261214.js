// Cockpit, lot 1, incrément 1a : même charte que Brief, Tempo, Pulse et Produits (Guardian 7704660846 et 7704857700).
// nexus-theme.js chargé, toutes les couleurs de la page et de ses rendus en jetons --t-/--*, Jour et Nuit définis, valeurs Nuit affichées inchangées.
// « Aucune écriture à l'ouverture » reste couverte par test_cockpit_lot0bis_20261214.js (rejouée par la suite complète).
// Le test ne fige aucun ?v= : le build les réécrit.
'use strict';
const fs = require('fs'), path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const T = require('./nexus-theme.js');
const JOURS = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT);
const FIXTURE = JSON.parse(lire('test_cockpit_1a_charte_20261214.avant.json'));
// Lot R1 : valeurs de Nuit de 12 jetons changées exprès (refonte UX). Les règles de la page restent comparées à l'empreinte d'avant 1a en résolvant ces jetons avec leur ancienne valeur ; leurs nouvelles valeurs sont prouvées par test_cockpit_r1_jetons_20261215.js.
const AVANT_R1 = (() => { const o = JSON.parse(lire('test_cockpit_r1_jetons_20261215.avant.json')); delete o._; return o; })();

const LIT = /(?<![&\w])#[0-9A-Fa-f]{3,8}\b|rgba?\(\s*\d|\b(?:white|black|red|blue|green|gold|orange|yellow|gray|grey)\s*[;}'"]/;
const sansMeta = (s) => s.replace(/<meta name="theme-color"[^>]*>/g, '');
const sansRoot = (s) => s.replace(/:root(?:\[data-theme="jour"\])?\s*\{[^}]*\}/g, '');
const sansRepli = (s) => s.replace(/var\(\s*--[a-z0-9-]+\s*,\s*[^)]*\)/gi, 'var(--x)');
const sansCommentaires = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const racine = (s, jour) => { const o = {}; for (const m of s.matchAll(jour ? /:root\[data-theme="jour"\]\s*\{([^}]*)\}/g : /:root\s*\{([^}]*)\}/g)) for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (i > 0 && d.trim().startsWith('--')) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); } return o; };
const estCouleur = (v) => /#[0-9a-f]{3,8}\b|rgba?\(|^\d+,\s*\d+,\s*\d+$/i.test(v);

// Valeurs Nuit affichées : chaque var() est remplacée par sa valeur de :root, rgba(var(--x-rgb),a) devient rgba(r,g,b,a).
function resolu(css, R) {
  let t = css, i = 0;
  while (/var\(/.test(t) && i++ < 6) t = t.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/gi, (m, k, repli) => (k in R ? R[k] : (repli !== undefined ? repli : m)));
  return t.replace(/\s+/g, '').toLowerCase();
}
function regles(src, R) {
  const css = (src.match(/<style[^>]*>([\s\S]*?)<\/style>/) || [, src])[1];
  return [...sansRoot(css.replace(/\/\*[\s\S]*?\*\//g, '')).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => resolu(m[1] + '{' + m[2] + '}', R)).sort();
}
function gabaritStock(src) { return (src.match(/s\.textContent=`([\s\S]*?)`;/) || [, ''])[1]; }

function verifier(CK, ST, TH) {
  const R = racine(CK); const J = Object.assign({}, TH.JOUR, TH.JOUR_COMPLEMENT, racine(CK, true)); const res = [];
  const i = CK.search(/<script src="nexus-theme\.js(\?v=[0-9A-Za-z_-]+)?"><\/script>/), e = CK.search(/<link rel="stylesheet" href="nexus-entete\.css/);
  res.push(['nexus-theme.js chargé dans le <head>, avant les styles', i > 0 && i < CK.indexOf('<style') && i > e]);
  const reste = sansRepli(sansMeta(sansRoot(sansCommentaires(CK)))).split('\n').filter((l) => LIT.test(l));
  res.push(['aucune couleur en dur dans la page hors :root et repli de var()', reste.length === 0]);
  const reste2 = sansRepli(sansCommentaires(ST)).split('\n').filter((l) => LIT.test(l));
  res.push(['aucune couleur en dur dans les rendus JS (nexus-cockpit-stock-v3.js)', reste2.length === 0]);
  res.push(['jeton utilisé défini dans :root (valeur Nuit) ou par l\'en-tête', [...(CK + gabaritStock(ST)).matchAll(/var\(\s*(--[a-z0-9-]+)\s*\)/gi)].every((m) => m[1] in R || /^--(m|t-service|h)-/.test(m[1]))]);
  res.push(['chaque jeton couleur de :root a sa valeur Jour', Object.keys(R).filter((k) => estCouleur(R[k])).every((k) => k in J)]);
  res.push(['les jetons Nuit de base sont ceux du thème (Sombre)', Object.keys(TH.SOMBRE || {}).filter((k) => k in R && !(k in AVANT_R1)).every((k) => R[k].toLowerCase() === TH.SOMBRE[k].toLowerCase())]);
  return res;
}

console.log('Cockpit 1a : charte et thème');
const CK = lire('NEXUS-Cockpit-v2.html'), ST = lire('nexus-cockpit-stock-v3.js');
verifier(CK, ST, T).forEach(([m, c]) => ok(c, m));

// Jour et Nuit.
ok(['--on-green', '--on-amber', '--on-gold', '--cyan-rgb', '--red-rgb', '--green-rgb', '--amber-rgb', '--gold-rgb', '--shadow-rgb', '--ghost-faint', '--red-dim', '--green-dim', '--amber-dim', '--gold-dim'].every((k) => k in JOURS), 'Jour : chaque jeton utilisé par Cockpit a une valeur Jour');
ok(/:root\[data-theme="jour"\]/.test(T.cssJour ? T.cssJour() : '') && /--on-gold:#FFFFFF/.test(T.cssJour()), 'le CSS Jour du thème redéfinit --on-gold (seul jeton ajouté, annoncé dans la PR)');
ok(/<meta name="theme-color" content="#0B0F14">/.test(CK), 'meta theme-color conservée (le thème la met à jour)');

// Valeurs Nuit inchangées : chaque règle de la page et du rendu Stock, jetons remplacés, égale celle d'avant 1a (empreinte figée).
const R = Object.assign(racine(CK), AVANT_R1);
const A = regles(CK, R), AS = regles(gabaritStock(ST), R);
const contient = (liste, ref) => { const reste = liste.slice(); return ref.every((x) => { const i = reste.indexOf(x); if (i < 0) return false; reste.splice(i, 1); return true; }); };
// Lot 1b ajoute des règles ; aucune règle d'avant 1a ne change de valeur Nuit (chacune est retrouvée à l'identique).
// Lot 1c retire le logo tournant et les points de chargement : ces six règles et les trois étapes de leurs deux animations (rotation, points), et elles seules, disparaissent (le squelette les remplace).
const ETAPES_1C = ['0%,80%,100%{opacity:0;}', '40%{opacity:1;}', 'to{transform:rotate(360deg);}'];
const RETIREES_1C = FIXTURE.page.filter((r) => /plans-loading|loading-dots/.test(r) || ETAPES_1C.includes(r));
ok(RETIREES_1C.length === 9, 'lot 1c : exactement neuf règles d\'avant 1a sont retirées (logo tournant, texte, points de chargement et leurs animations) : ' + RETIREES_1C.length);
ok(contient(A, FIXTURE.page.filter((r) => !RETIREES_1C.includes(r))), 'valeurs Nuit affichées inchangées : les ' + (FIXTURE.page.length - RETIREES_1C.length) + ' autres règles de la page d\'avant 1a sont retrouvées à l\'identique');
ok(AS.length === FIXTURE.stock.length && AS.every((x, i) => x === FIXTURE.stock[i]), 'valeurs Nuit affichées inchangées : ' + AS.length + ' règles du rendu Stock identiques');
const etats = (src) => ['agir', 'opportunite', 'surveiller', 'decider', 'recommandation'].map((k) => (src.match(new RegExp('\\.etat-' + k + ' \\.plan-etat\\{([^}]*)\\}')) || [, ''])[1]);
ok(etats(CK).every((x) => /var\(--/.test(x)), 'les cinq états (agir, opportunité, surveiller, décider, recommandation) passent aux jetons');
ok(/\.role-badge\{[^}]*color:var\(--text-dim\)/.test(CK) && /\.risque-dot\.niveau-risque_avere\{background:var\(--red\); box-shadow:0 0 8px rgba\(var\(--red-rgb\),0\.6\)/.test(CK), 'role-badge et risque-dot sur jetons');

// Étiquette ?v= de nexus-theme.js (Guardian 7705174950) : sur toutes les pages qui le chargent, jamais figée ici.
const pagesTheme = fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f)).filter((f) => /<script src="nexus-theme\.js/.test(lire(f)));
ok(pagesTheme.length >= 28 && pagesTheme.every((f) => /<script src="nexus-theme\.js\?v=[0-9A-Za-z_-]+"><\/script>/.test(lire(f))), 'nexus-theme.js porte une étiquette ?v= sur ses ' + pagesTheme.length + ' pages');
// REV-0 (option B) : les pages gelées gardent l'ancien ?v= (aucune n'est modifiée) ; une seule version sur toutes les autres.
const GELEES_THEME = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'NEXUS-Controle-Catalogue-v1.html'];
ok(new Set(pagesTheme.filter((f) => GELEES_THEME.indexOf(f) === -1).map((f) => (lire(f).match(/nexus-theme\.js\?v=([0-9A-Za-z_-]+)/) || [])[1])).size === 1, 'une seule version déclarée pour nexus-theme.js dans toutes les pages');

// Mutants.
const MUT = [
  ['thème non chargé', (c) => c.replace(/<script src="nexus-theme\.js[^"]*"><\/script>/, '')],
  ['thème chargé après les styles', (c) => c.replace(/<script src="nexus-theme\.js[^"]*"><\/script>/, '').replace('</style>', '</style>\n<script src="nexus-theme.js"></script>')],
  ['couleur hexadécimale en dur', (c) => c.replace('.plan-impact b{color:var(--green);}', '.plan-impact b{color:#34D399;}')],
  ['rgba en dur', (c) => c.replace('rgba(var(--cyan-rgb),0.12)', 'rgba(79,195,217,0.12)')],
  ['jeton sans définition', (c) => c.replace('--on-gold:#241d0c;', '')],
  ['jeton sans valeur Jour', (c) => c.replace('--on-gold:#241d0c;', '--on-gold:#241d0c; --sans-jour:#123456;')],
];
MUT.forEach(([nom, f]) => { const c2 = f(CK); if (c2 === CK) throw new Error('mutant sans effet : ' + nom); ok(verifier(c2, ST, T).some(([, v]) => !v), 'mutant « ' + nom + ' » : détecté'); });
const st2 = ST.replace('rgba(var(--cyan-rgb),.06)', 'rgba(79,195,217,.06)'); if (st2 === ST) throw new Error('mutant Stock sans effet');
ok(verifier(CK, st2, T).some(([, v]) => !v), 'mutant « couleur en dur dans le rendu Stock » : détecté');
const c3 = CK.replace('--red:#F0575A;', '--red:#F0575B;'); ok(!contient(regles(c3, racine(c3)), FIXTURE.page), 'mutant « valeur Nuit modifiée » : détecté par l\'empreinte');
console.log('\n' + n + ' épreuves');
