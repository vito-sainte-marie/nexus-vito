'use strict';
// LOT D, simulation en mémoire : la marge AVANT et APRÈS revalorisation des coûts d'achat, par mois et par carburant.
// DONNÉES ENTIÈREMENT FICTIVES (Station A, valeurs rondes et irréalistes : aucun prix, aucun volume, aucune date de livraison d'une vraie station).
// AUCUNE base, AUCUN réseau, AUCUNE écriture : le script rejoue le vrai noyau de marge `nexus-carburant-marge.js` (donc le vrai moteur CMP `calculerCmpApresLivraison`)
// sur deux jeux d'entrées qui ne diffèrent QUE par le coût et la source des livraisons. Le prix de vente n'est pas modifié (règle 5 du gérant).
//
// Lancer : node docs/conception/lot-d-simulation-fictive.js   (ajouter --json pour la sortie brute)
// Sur Test, Guardian le rejoue avec des données de même forme ; ce script n'y lit rien.
const path = require('path');
const O = require(path.join(__dirname, '..', '..', 'marge-outils-epreuves.js'));
const { M, Q } = O.chargerMoteurEtQualification();
const N = O.chargerModule(O.SRC.noyau, {});

const CLES = ['go', 'sp95', 'gnr'];
const NOM = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
// Coûts d'achat FICTIFS par mois (€/L) : le tarif d'août est celui que portent TOUTES les réceptions « avant » ; les mois suivants sont ceux de « après ».
const COUT = { go: { '08': 1.000, '09': 1.100, '10': 1.150, '11': 1.200, '12': 1.150 }, sp95: { '08': 1.100, '09': 1.200, '10': 1.250, '11': 1.300, '12': 1.250 }, gnr: { '08': 0.900, '09': 0.950, '10': 1.000, '11': 1.050, '12': 1.000 } };
const VENTE = { go: { '08': 1.400, '09': 1.400, '10': 1.450, '11': 1.500, '12': 1.450 }, sp95: { '08': 1.500, '09': 1.500, '10': 1.550, '11': 1.600, '12': 1.550 }, gnr: { '08': 1.200, '09': 1.200, '10': 1.250, '11': 1.300, '12': 1.250 } };
const LITRES_JOUR = { go: [900, 700], sp95: [700, 600], gnr: [0, 40] };       // [quart 1, quart 2] fictifs ; le GNR ne se vend que le soir, en petites quantités
const STOCK_INITIAL_GNR_L = 3000;                                              // litres fictifs de GNR présents avant NEXUS
const COUT_STOCK_INITIAL_GNR = 0.800;                                          // coût fictif du « dernier achat avant NEXUS » (règle 4)

const jours = []; for (let d = new Date(Date.UTC(2026, 7, 20)); d <= new Date(Date.UTC(2026, 11, 31)); d.setUTCDate(d.getUTCDate() + 1)) jours.push(d.toISOString().slice(0, 10));
const mois = (d) => d.slice(5, 7);

function quarts() {
  return jours.reduce((o, d) => o.concat(['1', '2'].map((k, i) => ({ date: d, quart: k, litrage_gazole: LITRES_JOUR.go[i], litrage_sp95: LITRES_JOUR.sp95[i], litrage_gnr: LITRES_JOUR.gnr[i], vente_piste: 0 }))), []);
}
// Un tarif par carburant et par mois ; « facture_fournisseur » : le gérant confirme que le prix facturé égale le tarif du mois (question 3 de la fiche).
function tarifs() {
  const t = {}; CLES.forEach((c) => { t[c] = Object.keys(COUT[c]).map((m) => ({ id: 't-' + c + '-' + m, date_effet: '2026-' + m + '-01', source_type: 'facture_fournisseur', prix_vente_par_litre: VENTE[c][m], prix_achat_par_litre: COUT[c][m] })); }); return t;
}
// Livraisons fictives : une tous les 9 jours par carburant (litres = 9 jours de vente), stock avant livraison tenu jour par jour. `apres` : coût et source du mois ; `avant` : tarif d'août partout.
function livraisons(apres) {
  const L = { go: [], sp95: [], gnr: [] };
  CLES.forEach((c) => {
    const parJour = LITRES_JOUR[c][0] + LITRES_JOUR[c][1]; if (!parJour) return;
    let stock = parJour * 4;
    jours.forEach((d, i) => {
      if (i % 9 === 0) { const q = parJour * 9; const m = apres ? mois(d) : '08'; L[c].push({ date: d, stockAvantL: stock, quantiteL: q, cout: COUT[c][m], override: false, sourceId: 't-' + c + '-' + m }); stock += q; }
      stock -= parJour;
    });
  });
  // GNR : peu de ventes, livraisons rares (une tous les 90 jours) ; le stock d'avant NEXUS n'a de coût que dans « après » (règle 4 : coût du dernier achat d'avant NEXUS).
  const g = []; let stockG = STOCK_INITIAL_GNR_L; const parJourG = LITRES_JOUR.gnr[1];
  jours.forEach((d, i) => { if (i === 40) { g.push({ date: d, stockAvantL: Math.max(0, stockG), quantiteL: 3000, cout: apres ? COUT.gnr[mois(d)] : COUT.gnr['08'], override: false, sourceId: 't-gnr-' + (apres ? mois(d) : '08') }); stockG += 3000; } stockG -= parJourG; });
  L.gnr = g;
  if (apres) L.gnr.unshift({ date: '2026-08-19', stockAvantL: 0, quantiteL: STOCK_INITIAL_GNR_L, cout: COUT_STOCK_INITIAL_GNR, override: true, sourceId: null });   // stock initial lu comme une première livraison coûtée (équivalent de la lecture proposée au chapitre c)
  return L;
}
function run(liv, debutMois) {
  return N.analyserMarge({ aujourdhui: debutMois, type: 'mois', M, Q, quarts: quarts(), quartsAttendus: ['1', '2'], livraisons: liv, tarifs: tarifs(), cles: CLES });
}

const MOIS = [['2026-09', '2026-10-01'], ['2026-10', '2026-11-01'], ['2026-11', '2026-12-01'], ['2026-12', '2027-01-01']];
const avant = livraisons(false), apres = livraisons(true);
const lignes = [];
MOIS.forEach(([m, auj]) => {
  const rA = run(avant, auj), rB = run(apres, auj);
  CLES.forEach((c) => {
    const a = rA.parCarburant[c], b = rB.parCarburant[c];
    const va = a.valorise, vb = b.valorise;
    lignes.push({
      mois: m, carburant: NOM[c],
      litres: vb ? Number(vb.V) : null,
      margeAvant: va ? va.marge.euros() : null, etatAvant: !va ? 'non calculable' : (va.estimee ? 'estimée' : 'confirmée'), confAvant: va ? Number(va.litresConfirmes) : null,
      margeApres: vb ? vb.marge.euros() : null, etatApres: !vb ? 'non calculable' : (vb.estimee ? 'estimée' : 'confirmée'), confApres: vb ? Number(vb.litresConfirmes) : null,
    });
  });
});

const f = (x) => (x == null ? 'n.c.' : x.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €');
if (process.argv.includes('--json')) { console.log(JSON.stringify(lignes, null, 1)); process.exit(0); }
console.log('LOT D, SIMULATION FICTIVE (Station A) : marge sur les ventes valorisées, avant et après revalorisation des coûts d\'achat\n');
console.log(['Mois', 'Carburant', 'Litres', 'Avant', 'L confirmés', 'Après', 'L confirmés', 'Écart'].map((x, i) => (i < 2 ? x.padEnd(10) : x.padStart(14))).join(' '));
lignes.forEach((l) => console.log([l.mois.padEnd(10), l.carburant.padEnd(10), String(l.litres == null ? 'n.c.' : l.litres).padStart(14), f(l.margeAvant).padStart(14), String(l.confAvant == null ? 'n.c.' : l.confAvant).padStart(14), f(l.margeApres).padStart(14), String(l.confApres == null ? 'n.c.' : l.confApres).padStart(14), f(l.margeApres == null || l.margeAvant == null ? null : l.margeApres - l.margeAvant).padStart(14)].join(' ')));
const tot = (cle) => lignes.filter((l) => cle(l)).reduce((s, l) => s + (l.margeApres - l.margeAvant), 0);
console.log('\nÉcart cumulé septembre à novembre, GO et SP95 : ' + f(tot((l) => l.mois < '2026-12' && l.carburant !== 'GNR' && l.margeAvant != null && l.margeApres != null)));
console.log('Lecture : « L confirmés » = litres dont le coût ET le prix sont confirmés. Après revalorisation, seuls restent estimés les quarts d\'un jour de livraison (règle existante « livraison dans le quart », indépendante du lot D).');
console.log('Le prix de vente est identique dans les deux jeux ; seuls le coût et la source des livraisons changent. Aucune écriture, aucune base.');
