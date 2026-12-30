'use strict';
// LOT D, simulation en mémoire : la marge AVANT et APRÈS revalorisation des coûts d'achat, par mois et par carburant.
// DONNÉES ENTIÈREMENT FICTIVES (Station A, valeurs inventées et irréalistes : aucun prix, aucun volume, aucune date de livraison, aucune pièce d'une vraie station).
// AUCUNE base, AUCUN réseau, AUCUNE écriture : le script rejoue le vrai noyau de marge `nexus-carburant-marge.js` (donc le vrai moteur CMP `calculerCmpApresLivraison`)
// sur des jeux d'entrées qui ne diffèrent QUE par le coût et la source des livraisons. Le prix de vente n'est pas modifié (règle 5 du gérant).
//
// Trois colonnes de marge :
//   « Avant »            : coûts repris du tarif d'août (et, pour le GNR, tarif d'août ERRONÉ), noyau actuel (coût au millième) ;
//   « Après 3 déc. »     : coûts revalorisés, noyau ACTUEL (coût arrondi au millième d'euro par litre) ;
//   « Après 5 déc. »     : coûts revalorisés, noyau CIBLE (coût à 5 décimales, décision 5 du gérant).
// Le noyau cible n'existe pas encore : la colonne à 5 décimales rejoue LE MÊME code sous un changement d'échelle (tous les montants en euros sont multipliés par 100 à l'entrée,
// le résultat est divisé par 100 à la sortie), ce qui revient exactement à arrondir le coût au cent-millième. Aucune seconde formule de marge n'est écrite ici.
//
// Pour le GNR : (1) le tarif d'août ERRONÉ (valeur d'un autre produit) est remplacé par le tarif d'août CORRIGÉ avant de revaloriser les réceptions d'août ;
// (2) le stock d'avant NEXUS a DEUX parts de même coût : une part confirmée par une facture, une part estimée. Le noyau actuel ne sait pas porter ce partage (voir la fiche, chapitre c) :
// la simulation lit le stock initial comme une première livraison coûtée (même coût pour les deux parts) et calcule SÉPARÉMENT, par un simple décompte de litres, la part des
// ventes de GNR qui sortent de la part estimée (règle proposée : la part estimée est réputée consommée la première, litre pour litre). Ce décompte ne contient aucune formule de marge.
//
// Lancer : node docs/conception/lot-d-simulation-fictive.js   (ajouter --json pour la sortie brute)
// Sur Test, Guardian le rejoue avec des données de même forme ; ce script n'y lit rien.
const path = require('path');
const O = require(path.join(__dirname, '..', '..', 'marge-outils-epreuves.js'));
const { M, Q } = O.chargerMoteurEtQualification();
const N = O.chargerModule(O.SRC.noyau, {});

const CLES = ['go', 'sp95', 'gnr'];
const NOM = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
// Coûts d'achat FICTIFS par mois (€/L, 5 décimales). « 08 » est le tarif d'août repris par toutes les réceptions « avant » ; les mois suivants sont ceux de « après ».
const COUT = {
  go: { '08': 1.00250, '09': 1.10375, '10': 1.15125, '11': 1.20625, '12': 1.15250 },
  sp95: { '08': 1.10250, '09': 1.20375, '10': 1.25125, '11': 1.30625, '12': 1.25250 },
  gnr: { '08': 0.90250, '09': 0.95375, '10': 1.00125, '11': 1.05625, '12': 1.00250 },
};
const COUT_GNR_AOUT_ERRONE = 1.03875;     // valeur ENREGISTRÉE à tort pour le GNR d'août dans cette simulation (valeur d'un autre produit) ; corrigée par COUT.gnr['08']
const VENTE = { go: { '08': 1.400, '09': 1.400, '10': 1.450, '11': 1.500, '12': 1.450 }, sp95: { '08': 1.500, '09': 1.500, '10': 1.550, '11': 1.600, '12': 1.550 }, gnr: { '08': 1.200, '09': 1.200, '10': 1.250, '11': 1.300, '12': 1.250 } };
const LITRES_JOUR = { go: [900, 700], sp95: [700, 600], gnr: [0, 40] };       // [quart 1, quart 2] fictifs ; le GNR ne se vend que le soir, en petites quantités
const STOCK_INITIAL_GNR_L = 3000;                                              // litres fictifs de GNR présents avant NEXUS
const PART_CONFIRMEE_L = 1200;                                                 // dont la part confirmée par une facture (fictif) ; le reste est la part estimée
const COUT_STOCK_INITIAL_GNR = 0.80125;                                        // coût fictif du « dernier achat avant NEXUS », identique pour les deux parts

const jours = []; for (let d = new Date(Date.UTC(2026, 7, 20)); d <= new Date(Date.UTC(2026, 11, 31)); d.setUTCDate(d.getUTCDate() + 1)) jours.push(d.toISOString().slice(0, 10));
const mois = (d) => d.slice(5, 7);

function quarts() {
  return jours.reduce((o, d) => o.concat(['1', '2'].map((k, i) => ({ date: d, quart: k, litrage_gazole: LITRES_JOUR.go[i], litrage_sp95: LITRES_JOUR.sp95[i], litrage_gnr: LITRES_JOUR.gnr[i], vente_piste: 0 }))), []);
}
// Un tarif par carburant et par mois, typé « facture_fournisseur » (décision 2 : le prix facturé égale le tarif du mois). Pour le GNR d'août : deux lignes de même date d'effet,
// l'erronée puis la CORRIGÉE posée plus tard (règle 2.3 de la fiche Prix du mois : la plus récente à la création gagne). Les deux portent le MÊME prix de vente.
function tarifs(corrige) {
  const t = {};
  CLES.forEach((c) => {
    t[c] = Object.keys(COUT[c]).map((m) => ({ id: 't-' + c + '-' + m, date_effet: '2026-' + m + '-01', source_type: 'facture_fournisseur', prix_vente_par_litre: VENTE[c][m], prix_achat_par_litre: (c === 'gnr' && m === '08') ? COUT_GNR_AOUT_ERRONE : COUT[c][m] }));
  });
  if (corrige) t.gnr.push({ id: 't-gnr-08-corrige', date_effet: '2026-08-01', source_type: 'facture_fournisseur', prix_vente_par_litre: VENTE.gnr['08'], prix_achat_par_litre: COUT.gnr['08'] });
  return t;
}
const coutAvant = (c, m) => (c === 'gnr' && m === '08' ? COUT_GNR_AOUT_ERRONE : COUT[c][m]);
// Livraisons fictives : une tous les 9 jours pour GO et SP95 (litres = 9 jours de vente), stock avant livraison tenu jour par jour.
// `apres` : coût et source du mois ; `avant` : tarif d'août partout (erroné pour le GNR).
function livraisons(apres) {
  const L = { go: [], sp95: [], gnr: [] };
  ['go', 'sp95'].forEach((c) => {
    const parJour = LITRES_JOUR[c][0] + LITRES_JOUR[c][1];
    let stock = parJour * 4;
    jours.forEach((d, i) => {
      if (i % 9 === 0) { const q = parJour * 9; const m = apres ? mois(d) : '08'; L[c].push({ date: d, stockAvantL: stock, quantiteL: q, cout: apres ? COUT[c][m] : coutAvant(c, m), override: false, sourceId: 't-' + c + '-' + m }); stock += q; }
      stock -= parJour;
    });
  });
  // GNR : une livraison le 20/08 (tarif d'août) et une autre quarante jours plus tard (tarif du mois).
  let stockG = STOCK_INITIAL_GNR_L; const parJourG = LITRES_JOUR.gnr[1];
  jours.forEach((d, i) => {
    if (i === 0 || i === 40) {
      const m = apres ? mois(d) : '08'; const aout = mois(d) === '08';
      L.gnr.push({ date: d, stockAvantL: Math.max(0, stockG), quantiteL: 3000, cout: apres ? COUT.gnr[mois(d)] : coutAvant('gnr', '08'), override: false, sourceId: 't-gnr-' + (apres && aout ? '08-corrige' : m) });
      stockG += 3000;
    }
    stockG -= parJourG;
  });
  if (apres) L.gnr.unshift({ date: '2026-08-19', stockAvantL: 0, quantiteL: STOCK_INITIAL_GNR_L, cout: COUT_STOCK_INITIAL_GNR, override: true, sourceId: null });   // stock initial lu comme une première livraison coûtée (équivalent de la lecture proposée au chapitre c)
  return L;
}
// Échelle : 1 pour le noyau actuel, 100 pour imiter le coût à 5 décimales avec le MÊME code (voir l'en-tête).
function run(liv, tar, debutMois, ech) {
  const E = ech || 1;
  const livE = {}; CLES.forEach((c) => { livE[c] = liv[c].map((l) => Object.assign({}, l, { cout: l.cout == null ? null : l.cout * E })); });
  const tarE = {}; CLES.forEach((c) => { tarE[c] = tar[c].map((t) => Object.assign({}, t, { prix_vente_par_litre: t.prix_vente_par_litre * E, prix_achat_par_litre: t.prix_achat_par_litre * E })); });
  const r = N.analyserMarge({ aujourdhui: debutMois, type: 'mois', M, Q, quarts: quarts(), quartsAttendus: ['1', '2'], livraisons: livE, tarifs: tarE, cles: CLES });
  return { r, E };
}
const marge = (x, c) => { const v = x.r.parCarburant[c].valorise; return v ? { eur: v.marge.euros() / x.E, litres: Number(v.V), conf: Number(v.litresConfirmes) } : null; };

const MOIS = [['2026-09', '2026-10-01'], ['2026-10', '2026-11-01'], ['2026-11', '2026-12-01'], ['2026-12', '2027-01-01']];
const avant = livraisons(false), apres = livraisons(true);
const lignes = [];
MOIS.forEach(([m, auj]) => {
  const A = run(avant, tarifs(false), auj, 1), B3 = run(apres, tarifs(true), auj, 1), B5 = run(apres, tarifs(true), auj, 100);
  CLES.forEach((c) => {
    const a = marge(A, c), b3 = marge(B3, c), b5 = marge(B5, c);
    lignes.push({ mois: m, carburant: NOM[c], litres: b5 ? b5.litres : null, avant: a && a.eur, confAvant: a && a.conf, apres3: b3 && b3.eur, apres5: b5 && b5.eur, confApres: b5 && b5.conf });
  });
});

// Part estimée du stock GNR d'avant NEXUS (règle proposée : consommée la première, litre pour litre ; décompte de litres, aucune formule de marge).
const estimeeL = STOCK_INITIAL_GNR_L - PART_CONFIRMEE_L;
let cumul = 0; const gnrParts = [];
MOIS.forEach(([m]) => {
  const vendus = jours.filter((d) => d.slice(0, 7) === m).length * (LITRES_JOUR.gnr[0] + LITRES_JOUR.gnr[1]);
  const sortisEstimee = Math.max(0, Math.min(vendus, estimeeL - cumul)); cumul += vendus;
  gnrParts.push({ mois: m, vendus, dontPartEstimee: sortisEstimee });
});

const f = (x, d) => (x == null ? 'n.c.' : x.toLocaleString('fr-FR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) + ' €');
if (process.argv.includes('--json')) { console.log(JSON.stringify({ lignes, gnrParts }, null, 1)); process.exit(0); }
console.log('LOT D, SIMULATION FICTIVE (Station A) : marge sur les ventes valorisées, avant et après revalorisation des coûts d\'achat\n');
console.log(['Mois', 'Carburant', 'Litres', 'Avant', 'L conf.', 'Après 3 déc.', 'Après 5 déc.', 'L conf.', 'Écart 5 déc.'].map((x, i) => (i < 2 ? x.padEnd(10) : x.padStart(14))).join(' '));
lignes.forEach((l) => console.log([l.mois.padEnd(10), l.carburant.padEnd(10), String(l.litres == null ? 'n.c.' : l.litres).padStart(14), f(l.avant).padStart(14), String(l.confAvant == null ? 'n.c.' : l.confAvant).padStart(14), f(l.apres3).padStart(14), f(l.apres5).padStart(14), String(l.confApres == null ? 'n.c.' : l.confApres).padStart(14), f(l.apres5 == null || l.avant == null ? null : l.apres5 - l.avant).padStart(14)].join(' ')));
const tot = lignes.filter((l) => l.mois < '2026-12' && l.carburant !== 'GNR' && l.avant != null && l.apres5 != null).reduce((s, l) => s + (l.apres5 - l.avant), 0);
console.log('\nÉcart cumulé septembre à novembre, GO et SP95 (5 décimales) : ' + f(tot));
console.log('Effet de l\'arrondi au millième sur « Après » (5 décimales moins 3 décimales), cumulé sur la période : ' + f(lignes.filter((l) => l.apres3 != null && l.apres5 != null).reduce((s, l) => s + (l.apres5 - l.apres3), 0), 4));
console.log('\nGNR, stock d\'avant NEXUS (' + STOCK_INITIAL_GNR_L + ' L, dont ' + PART_CONFIRMEE_L + ' L confirmés par facture et ' + estimeeL + ' L estimés, même coût) : ventes de GNR par mois et part sortant de la part estimée');
gnrParts.forEach((g) => console.log('  ' + g.mois + '  vendus ' + String(g.vendus).padStart(6) + ' L   dont de la part estimée ' + String(g.dontPartEstimee).padStart(6) + ' L'));
console.log('\nLecture : « L conf. » = litres dont le coût ET le prix sont confirmés (noyau actuel). Après revalorisation, seuls restent estimés les quarts d\'un jour de livraison (règle existante « livraison dans le quart »).');
console.log('Le GNR d\'août est revalorisé avec le tarif corrigé (ligne de même date d\'effet, posée plus tard). Le prix de vente est identique dans tous les jeux. Aucune écriture, aucune base.');
