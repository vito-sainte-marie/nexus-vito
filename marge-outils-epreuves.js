'use strict';
// Outils communs aux épreuves de MARGE-STOCK-CARBURANT (pas une épreuve : le nom ne commence pas par test_). Aucune donnée réelle : « Station A (fictive) ».
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { noyau: lire('nexus-carburant-marge.js'), donnees: lire('nexus-carburant-marge-donnees.js'), affichage: lire('nexus-carburant-marge-affichage.js') };

// Charge un module « fenêtre » depuis son texte (permet les mutants : on charge un texte modifié).
function chargerModule(src, fenetre) {
  const w = fenetre || {}; const m = { exports: {} };
  new Function('module', 'window', src)(m, w);
  return m.exports;
}

// Vrai moteur carburant et vraie qualification (nexus-carburants-p0-fixes.js), chargés tels quels.
function chargerMoteurEtQualification() {
  const ctx = { console, setInterval() { return 0; }, clearInterval() {}, setTimeout() { return 0; }, clearTimeout() {} }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(lire('nexus-carburant-moteur.js'), ctx);
  vm.runInContext(lire('nexus-carburants-p0-fixes.js'), ctx);
  return { M: ctx.NexusCarburantMoteur, Q: ctx.NexusCarburantsQualification };
}

// Sérialisation canonique (BigInt, fractions) pour comparer deux résultats.
function normaliser(x) {
  if (typeof x === 'bigint') return 'b' + x.toString();
  if (x && typeof x === 'object' && typeof x.n === 'bigint' && typeof x.d === 'bigint') return 'f' + x.n + '/' + x.d;
  if (Array.isArray(x)) return x.map(normaliser);
  if (x && typeof x === 'object') { const o = {}; Object.keys(x).sort().forEach(k => { o[k] = normaliser(x[k]); }); return o; }
  return x;
}

// Données fictives du cas de recette (fiche 4) : 28 jours de novembre et de décembre, deux quarts par jour, litres entiers et DISTINCTS d'un quart à l'autre.
function repartir(total, n) { const out = []; let reste = total; for (let i = 0; i < n; i++) { const v = Math.floor(reste / (n - i)); out.push(v); reste -= v; } return out; }
function quartsRecette() {
  const vol = { '2026-11': { go: 70000, sp: 80000, gnr: 2000 }, '2026-12': { go: 70000, sp: 88000, gnr: 2000 } };
  const out = [];
  Object.keys(vol).forEach(m => {
    const go = repartir(vol[m].go, 56), sp = repartir(vol[m].sp, 56), gn = repartir(vol[m].gnr, 56);
    for (let j = 0; j < 28; j++) for (let q = 0; q < 2; q++) {
      const i = j * 2 + q, d = (q ? -1 : 1) * (10 + j);
      out.push({ date: m + '-' + String(j + 1).padStart(2, '0'), quart: String(q + 1), litrage_gazole: go[i] + d, litrage_sp95: sp[i] + d, litrage_gnr: gn[i] + (q ? -1 : 1), vente_piste: 0 });
    }
  });
  return out;
}
const tarifVente = (id, date, pv, source) => ({ id, date_effet: date, source_type: source || 'facture_fournisseur', prix_vente_par_litre: pv });
function tarifsRecette() {
  return { go: [tarifVente('go1', '2026-11-01', 1.764), tarifVente('go2', '2026-12-01', 1.754)], sp95: [tarifVente('sp1', '2026-11-01', 1.775), tarifVente('sp2', '2026-12-01', 1.765)], gnr: [tarifVente('gn1', '2026-11-01', 1.2), tarifVente('gn2', '2026-12-01', 1.2)] };
}
const livraison = (date, cout, extra) => Object.assign({ date, stockAvantL: 0, quantiteL: 10000, cout, override: true, sourceId: null }, extra || {});
function livraisonsRecette() {
  return { go: [livraison('2026-10-31', 1.6), livraison('2026-11-30', 1.61)], sp95: [livraison('2026-10-31', 1.65), livraison('2026-11-30', 1.63)], gnr: [livraison('2026-10-31', 1.06), livraison('2026-11-30', 1.1)] };
}
function entreesRecette(M, Q, surcharge) {
  return Object.assign({ aujourdhui: '2026-12-29', type: 'mois', quarts: quartsRecette(), quartsAttendus: ['1', '2'], livraisons: livraisonsRecette(), tarifs: tarifsRecette(), cles: ['go', 'sp95', 'gnr'], M, Q }, surcharge || {});
}

// Sérialisation en EUROS EXACTS (fractions réduites), indépendante de l'échelle du noyau (millièmes d'avant le LOT D, cent-millièmes depuis) :
// c'est elle qui permet de comparer un résultat du noyau d'avant à un résultat du noyau d'après. `unite` = nombre d'unités du noyau par euro et par litre
// (1000 avant, 100000 après). Les entiers à l'échelle du noyau (R et K des agrégats, prix retrouvés) et toutes les fractions sont convertis en euros.
const pgcdB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a || 1n; };
function euroExact(n, d, unite) { const den = d * BigInt(unite); const g = pgcdB(n, den); let nn = n / g, dd = den / g; if (dd < 0n) { nn = -nn; dd = -dd; } return '#e' + nn + '/' + dd; }
function serEuros(r, unite) {
  const c = JSON.stringify(r, function (k, v) {
    if (typeof v === 'bigint') return (k === 'R' || k === 'K') ? euroExact(v, 1n, unite) : '#' + v.toString();
    if (v && typeof v === 'object' && typeof v.n === 'bigint' && typeof v.d === 'bigint') return euroExact(v.n, v.d, unite);
    return v;
  });
  const o = JSON.parse(c);
  if (o && o.retrouves) Object.keys(o.retrouves).forEach((m) => ['go', 'sp95'].forEach((cle) => { if (o.retrouves[m][cle] != null) o.retrouves[m][cle] = euroExact(BigInt(o.retrouves[m][cle]), 1n, unite); }));
  return o;
}

module.exports = { serEuros, euroExact, lire, SRC, chargerModule, chargerMoteurEtQualification, normaliser, quartsRecette, tarifsRecette, livraisonsRecette, entreesRecette, tarifVente, livraison, repartir };
