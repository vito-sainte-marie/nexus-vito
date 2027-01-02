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
function entreesRecetteAncienne(M, Q, surcharge) {   // les entrées d'AVANT le lot 2 (livraisons, coût moyen) : lues seulement par marge-assemblage-ancien-reference.js
  return Object.assign({ aujourdhui: '2026-12-29', type: 'mois', quarts: quartsRecette(), quartsAttendus: ['1', '2'], livraisons: livraisonsRecette(), tarifs: tarifsRecette(), cles: ['go', 'sp95', 'gnr'], M, Q }, surcharge || {});
}

// ---------- LOT 2 : le cas de recette sous la forme de l'INSTANTANÉ (stock du 1er, réceptions, relevés, tarifs d'achat) ----------
// Les DONNÉES sont choisies pour que la règle validée (premier entré, premier sorti pour GO et SP95, prix moyen pondéré pour le GNR) redonne les montants de la maquette #795 :
// point zéro le 31/10 = exactement les litres vendus en novembre (GO 74 000 L à 1,60 €, SP95 86 000 L à 1,65 €, GNR 2 000 L à 1,06 €) ; une livraison le 30/11 couvre décembre
// (GO 100 000 L à 1,61 €, SP95 100 000 L à 1,63 €, GNR 5 000 L à 1,10 €, livrée quand le stock de GNR est à zéro : le prix moyen devient 1,10 €). Novembre se vend donc à 1,60 / 1,65 / 1,06 €,
// décembre à 1,61 / 1,63 / 1,10 €. Ce ne sont que des données : le calcul, lui, vient de la fonction pure, et l'oracle indépendant le confirme (test_carburant_marge_cout_oracle_20270101.js).
// Relevés du 1er novembre et du 1er décembre mesurés à 05:00 (heure de la station), égaux au stock théorique (aucun écart). Les ventes sont celles de quartsRecette() ; le 29 et le 30 novembre,
// hors de toute fenêtre, portent des ventes fixes (GNR à zéro) pour que la chaîne des couches soit continue jusqu'en décembre. Les niveaux sont de la simple arithmétique de litres.
const LIVRAISONS_RECETTE = { go: [['2026-11-30', 100000, 1.61]], sp95: [['2026-11-30', 100000, 1.63]], gnr: [['2026-11-30', 5000, 1.1]] };
// options : { quarts, livraisons (à la place de LIVRAISONS_RECETTE), depart (litres du point zéro), couts (coûts du point zéro) } ; les relevés restent égaux au stock théorique.
function instantaneRecette(surcharge, options) {
  options = options || {};
  const LIV = options.livraisons || LIVRAISONS_RECETTE;
  const quarts = options.quarts || quartsRecette();   // options.quarts : un jeu de quarts modifié (quart absent ou sans litrage) : l'instantané le suit, les relevés restent le stock théorique
  const ventes = quarts.map((q) => ({ date: q.date, quart: q.quart, litrage_gazole: q.litrage_gazole, litrage_sp95: q.litrage_sp95, litrage_gnr: q.litrage_gnr }));
  ['2026-11-29', '2026-11-30'].forEach((d) => ['1', '2'].forEach((q) => ventes.push({ date: d, quart: q, litrage_gazole: 1000, litrage_sp95: 1500, litrage_gnr: 0 })));
  const col = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
  const depart = Object.assign({ go: 74000, sp95: 86000, gnr: 2000 }, options.depart || {});
  const avant = (cle, date) => depart[cle] - ventes.filter((v) => v.date < date && v[col[cle]] != null).reduce((s, v) => s + v[col[cle]], 0) + LIV[cle].filter((l) => l[0] < date).reduce((s, l) => s + l[1], 0);
  const releve = (date) => ({ date, mesure_le: date + 'T09:00:00Z', created_at: date + 'T09:05:00Z', stock_reel_go_cuve1: avant('go', date) / 2, stock_reel_go_cuve2: avant('go', date) / 2, stock_reel_sp95: avant('sp95', date), stock_reel_gnr: avant('gnr', date) });
  const achat = { go: [1.6, 1.62], sp95: [1.65, 1.64], gnr: [1.06, 1.12] };   // tarifs d'achat des mois (différents du coût des couches : l'effet du tarif existe, son origine se confirme ou non)
  const tarifs = [], traces = [];
  Object.keys(achat).forEach((c) => [['2026-11-01', 0], ['2026-12-01', 1]].forEach(([d, i]) => { const id = 'ta-' + c + '-' + d; tarifs.push({ id, carburant: c, date_effet: d, prix_achat_par_litre: achat[c][i], source_type: 'facture_fournisseur' }); traces.push({ cible_type: 'tarif_achat', tarif_id: id, source: 'lettre_fournisseur', created_at: '2026-10-30T12:00:00Z' }); }));
  const receptions = [];
  Object.keys(LIV).forEach((c) => LIV[c].forEach(([date, l, cout]) => receptions.push({ id: 'rec-' + c + '-' + date, date_visite: date, heure_debut: '14:00', carburant: c, quantite_mesuree_l: l, cout_achat_par_litre: cout, jaugeage_avant_l: null })));
  // Décision du gérant (fiche #813, réponse 4) : seule une facture vérifiée confirme ses lignes ; la recette « entièrement confirmée » porte donc une trace `facture` sur chaque ligne de livraison (le tarif reste celui d'une lettre du fournisseur).
  receptions.forEach((r) => traces.push({ cible_type: 'ligne_reception', ligne_id: r.id, source: 'facture', created_at: '2026-10-30T13:00:00Z' }));
  const o = {
    format: 'nexus-cout-stock-debut-mois/1', site: 'station-a-fictive', fuseau: 'America/Martinique', mois: ['2026-10', '2026-11', '2026-12'], jusqu_au: '2026-12-28',
    quarts: { '1': { debut: '05:00', fin: '13:00' }, '2': { debut: '13:00', fin: '21:00' } },
    pointZero: { date: '2026-10-31', mesure_le: '2026-10-31T23:00:00Z', lignes: { go: { litres: depart.go, cout: (options.couts || {}).go || 1.6 }, sp95: { litres: depart.sp95, cout: (options.couts || {}).sp95 || 1.65 }, gnr: { litres: depart.gnr, cout: (options.couts || {}).gnr || 1.06 } } },
    releves: [releve('2026-11-01'), releve('2026-12-01')], ventes, receptions, tarifs, traces,
  };
  return Object.assign(o, surcharge || {});
}
function entreesRecette(M, Q, surcharge) {
  const { instantane, ...reste } = surcharge || {};
  return Object.assign({ aujourdhui: '2026-12-29', type: 'mois', quarts: quartsRecette(), quartsAttendus: ['1', '2'], instantane: instantane || instantaneRecette(), I: require('./nexus-carburant-cout-instantane.js'), tarifs: tarifsRecette(), cles: ['go', 'sp95', 'gnr'], M, Q }, reste);
}

// Sérialisation en EUROS EXACTS (fractions réduites), indépendante de l'échelle du noyau (millièmes d'avant le LOT D, cent-millièmes depuis) :
// c'est elle qui permet de comparer un résultat du noyau d'avant à un résultat du noyau d'après. `unite` = nombre d'unités du noyau par euro et par litre
// (1000 avant, 100000 après). Les entiers à l'échelle du noyau (R et K des agrégats, prix retrouvés) et toutes les fractions sont convertis en euros.
const pgcdB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a || 1n; };
function euroExact(n, d, unite) { const den = d * BigInt(unite); const g = pgcdB(n, den); let nn = n / g, dd = den / g; if (dd < 0n) { nn = -nn; dd = -dd; } return '#e' + nn + '/' + dd; }
function serEuros(r, unite) {
  const c = JSON.stringify(r, function (k, v) {
    if (typeof v === 'bigint') return (k === 'R' || k === 'K') ? euroExact(v, 1n, unite) : '#' + v.toString();
    if (v && typeof v === 'object' && v.constructor && v.constructor.name === 'FrL' && typeof v.n === 'bigint') return v.d === 1n ? '#' + v.n.toString() : '#l' + v.n + '/' + v.d;   // LITRES exacts (décision du gérant du 01/01) : entiers comme avant, fraction sinon
    if (v && typeof v === 'object' && typeof v.n === 'bigint' && typeof v.d === 'bigint') return euroExact(v.n, v.d, unite);
    return v;
  });
  const o = JSON.parse(c);
  if (o && o.retrouves) Object.keys(o.retrouves).forEach((m) => ['go', 'sp95'].forEach((cle) => { if (o.retrouves[m][cle] != null) o.retrouves[m][cle] = euroExact(BigInt(o.retrouves[m][cle]), 1n, unite); }));
  return o;
}

module.exports = { serEuros, euroExact, lire, SRC, chargerModule, chargerMoteurEtQualification, normaliser, quartsRecette, tarifsRecette, livraisonsRecette, entreesRecette, entreesRecetteAncienne, instantaneRecette, tarifVente, livraison, repartir };
