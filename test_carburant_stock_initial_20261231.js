'use strict';
// LOT D, décision 4 du gérant (30/12) : le stock de GNR d'avant NEXUS a une valeur initiale à DEUX parts de même coût (part confirmée par la facture du dernier achat, part estimée),
// lue du point zéro. Règle 12.10 : une règle, un mutant. Données FICTIVES (recette du dépôt, « Station A »). Aucune base : lecteur éprouvé contre un client en mémoire.
//   1  un carburant avec valeur initiale n'est plus « sans coût » : il est valorisé au coût initial, sans `stock_initial_sans_cout`
//   2  la part estimée est consommée D'ABORD, litre pour litre, par les ventes depuis le point zéro (règle PROPOSÉE, à confirmer) : litres estimés = calcul indépendant
//   3  une fois la part estimée épuisée, plus aucun litre n'est estimé du fait du stock initial (la règle `chaine` ne voit pas la graine)
//   4  le montant de la marge ne dépend PAS du partage (même coût pour les deux parts) : seule la mention change
//   5  la livraison suivante pondère le stock initial (vrai coût moyen), au lieu de le remplacer
//   6  le GO et le SP95 sont identiques octet pour octet avec ou sans valeur initiale du GNR (décision 4 : aucune correction)
//   7  une valeur initiale incohérente (part confirmée > stock) est ignorée : jamais un coût inventé
//   8  le lecteur du point zéro : la plus récente par carburant, filtré par site, quarts lus depuis la date du point zéro ; colonnes absentes (migration non posée) = « indisponible », sans casser
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { clientLecture } = require('./outils/client-lecture-memoire.js');
const { M, Q } = O.chargerMoteurEtQualification();
const NOYAU = O.SRC.noyau, DONNEES = O.SRC.donnees;

const SEED = { cout: 0.8, litresStock: 3500, litresConfirmes: 1000, dateRef: '2026-11-01' };   // estimée = 2 500 L
const run = (src, s) => O.chargerModule(src, {}).analyserMarge(O.entreesRecette(M, Q, Object.assign({ cles: ['gnr'], livraisons: { go: [], sp95: [], gnr: [] }, aujourdhui: '2026-12-29' }, s)));
// Calcul INDÉPENDANT des litres estimés par côté : on parcourt les quarts dans l'ordre et on consomme la part estimée.
function estimesAttendus(seed, litresParQuartGnr) {
  let restant = seed.litresStock - seed.litresConfirmes; const out = { per: 0, ref: 0 };
  litresParQuartGnr.filter((q) => q.date >= seed.dateRef).forEach((q) => { const l = Math.min(restant, q.litres); restant -= l; if (q.date >= '2026-12-01') out.per += l; else if (q.date <= '2026-11-28') out.ref += l; });
  return out;
}
const gnrQuarts = () => O.quartsRecette().map((q) => ({ date: q.date, quart: Number(q.quart), litres: q.litrage_gnr })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.quart - b.quart));
const litresEstimes = (r, cote) => (r.analyse.parCarburant.gnr[cote].V - r.analyse.parCarburant.gnr[cote].litresConfirmes);

function epreuves(src) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('1 : valeur initiale et AUCUNE livraison : le GNR est valorisé au coût initial, sans « stock_initial_sans_cout » ni « aucun_cout »', () => {
    const r = run(src, { stocksInitiaux: { gnr: SEED } }); const g = r.parCarburant.gnr;
    assert.strictEqual(g.disponible, true); assert.ok(!('stock_initial_sans_cout' in g.litresParCas));
    const A = r.analyse.parCarburant.gnr.per; assert.ok(A.C.egal(new (O.chargerModule(src, {}).Fr)(80000n)), 'coût moyen = 0,8 €/L à 5 décimales');
    const sans = run(src, {}); assert.strictEqual(sans.parCarburant.gnr.disponible, false); assert.strictEqual(sans.parCarburant.gnr.motifIndisponible, 'aucun_cout');
  });
  t('2 : la part estimée est consommée d\'abord : litres estimés = calcul indépendant, côté période et côté référence', () => {
    const r = run(src, { stocksInitiaux: { gnr: SEED } }), att = estimesAttendus(SEED, gnrQuarts());
    assert.ok(att.ref > 0 && att.per > 0, 'la scène traverse la fin de la part estimée : ' + JSON.stringify(att));
    assert.strictEqual(String(litresEstimes(r, 'per')), String(att.per)); assert.strictEqual(String(litresEstimes(r, 'ref')), String(att.ref));
    assert.strictEqual(r.parCarburant.gnr.litresParCas.stock_initial_part_estimee, att.ref + att.per);
  });
  t('3 : part estimée épuisée : plus aucun litre estimé du fait du stock initial (et la mention disparaît de la période)', () => {
    const petit = { cout: 0.8, litresStock: 3500, litresConfirmes: 3000, dateRef: '2026-11-01' };   // estimée = 500 L, épuisée avant décembre
    const r = run(src, { stocksInitiaux: { gnr: petit } }); assert.strictEqual(String(litresEstimes(r, 'per')), '0');
    assert.strictEqual(r.analyse.etats.totalEstime, false, 'la période n\'est plus estimée : ' + String(r.analyse.etats.totalEstime));
    assert.strictEqual(r.analyse.etats.referenceEstimee, true, 'la référence (novembre) l\'est encore : la part estimée y est consommée');
  });
  t('4 : le montant de la marge ne dépend pas du partage : mêmes valeurs, seule la mention change', () => {
    const a = run(src, { stocksInitiaux: { gnr: SEED } }), b = run(src, { stocksInitiaux: { gnr: Object.assign({}, SEED, { litresConfirmes: SEED.litresStock }) } });
    assert.ok(a.analyse.margePer.egal(b.analyse.margePer) && a.analyse.margeRef.egal(b.analyse.margeRef));
    assert.strictEqual(b.analyse.etats.totalEstime, false); assert.strictEqual(b.analyse.etats.referenceEstimee, false); assert.strictEqual(a.analyse.etats.totalEstime, true);
  });
  t('5 : la livraison suivante PONDÈRE le stock initial (vrai coût moyen) au lieu de le remplacer', () => {
    const MG = O.chargerModule(src, {});
    const liv = O.livraison('2026-12-10', 1.3, { stockAvantL: 1000, quantiteL: 1000, override: true });
    const r = run(src, { stocksInitiaux: { gnr: SEED }, livraisons: { go: [], sp95: [], gnr: [liv] } });
    // coût moyen après le 10/12 = (1000 x 0,8 + 1000 x 1,3) / 2000 = 1,05 ; avant : 0,8 ; la période mélange les deux
    const sans = run(src, { stocksInitiaux: { gnr: SEED } });
    assert.ok(r.analyse.parCarburant.gnr.per.C.n * 1n !== sans.analyse.parCarburant.gnr.per.C.n * 1n || !r.analyse.parCarburant.gnr.per.C.egal(sans.analyse.parCarburant.gnr.per.C));
    const Cper = Number(r.analyse.parCarburant.gnr.per.C.n) / Number(r.analyse.parCarburant.gnr.per.C.d) / MG.UNITE;
    assert.ok(Cper > 0.8 && Cper < 1.05 + 1e-9, 'coût moyen de la période entre 0,8 et 1,05 : ' + Cper);
    // et jamais le coût de la livraison (1,3) seul : aucun quart de la période ne vaut plus que 1,05
    assert.ok(Cper < 1.3);
  });
  t('6 : GO et SP95 identiques avec ou sans valeur initiale du GNR (décision 4 : aucune correction)', () => {
    const e = { cles: ['go', 'sp95', 'gnr'], livraisons: O.livraisonsRecette() };
    const a = O.serEuros(run(src, Object.assign({}, e)), O.chargerModule(src, {}).UNITE), b = O.serEuros(run(src, Object.assign({}, e, { stocksInitiaux: { gnr: SEED } })), O.chargerModule(src, {}).UNITE);
    assert.deepStrictEqual(b.parCarburant.go, a.parCarburant.go); assert.deepStrictEqual(b.parCarburant.sp95, a.parCarburant.sp95);
  });
  t('7 : une valeur initiale incohérente est ignorée (part confirmée plus grande que le stock, coût absent, stock nul)', () => {
    [{ ...SEED, litresConfirmes: 4000 }, { ...SEED, cout: null }, { ...SEED, litresStock: 0 }, { ...SEED, dateRef: null }].forEach((s) => { const r = run(src, { stocksInitiaux: { gnr: s } }); assert.strictEqual(r.parCarburant.gnr.disponible, false, JSON.stringify(s)); });
  });
  t('10 : les litres vendus AVANT le point zéro ne consomment pas la part estimée', () => {
    const avant = O.quartsRecette(); const extra = ['1', '2'].map((k) => ({ date: '2026-10-20', quart: k, litrage_gazole: 10, litrage_sp95: 10, litrage_gnr: 900, vente_piste: 0 }));
    const a = run(src, { stocksInitiaux: { gnr: SEED } }), b = run(src, { stocksInitiaux: { gnr: SEED }, quarts: extra.concat(avant) });
    assert.strictEqual(String(litresEstimes(b, 'ref')), String(litresEstimes(a, 'ref'))); assert.strictEqual(String(litresEstimes(b, 'per')), String(litresEstimes(a, 'per')));
  });
  t('9 : aucun litre perdu par le partage : litres valorisés = litres vendus', () => {
    const r = run(src, { stocksInitiaux: { gnr: SEED } });
    assert.strictEqual(String(r.analyse.parCarburant.gnr.per.V), String(r.parCarburant.gnr.litresVendusPer));
  });
  return L;
}

// 8 : lecteur du point zéro, client en mémoire
async function lecteur(src) {
  const W = { NexusCarburantsQualification: Q }; const D = O.chargerModule(src, W);
  const lignes = [
    { id: 'l1', reference_id: 'r1', carburant: 'gnr', site: 'station-a', stock_reel: 3500, cout_initial_par_litre: 0.8, cout_initial_litres_confirmes: 1000, cout_initial_date: '2023-01-01', cout_initial_reference_piece: 'FACT-FICTIVE-1' },
    { id: 'l2', reference_id: 'r2', carburant: 'gnr', site: 'station-a', stock_reel: 3000, cout_initial_par_litre: 0.9, cout_initial_litres_confirmes: 500, cout_initial_date: '2023-01-01', cout_initial_reference_piece: 'FACT-FICTIVE-2' },
    { id: 'l3', reference_id: 'r1', carburant: 'go', site: 'station-b', stock_reel: 100, cout_initial_par_litre: 1, cout_initial_litres_confirmes: 100, cout_initial_date: null, cout_initial_reference_piece: null },
    { id: 'l4', reference_id: 'r1', carburant: 'sp95', site: 'station-a', stock_reel: 100, cout_initial_par_litre: null, cout_initial_litres_confirmes: null, cout_initial_date: null, cout_initial_reference_piece: null },
  ];
  const refs = [{ id: 'r1', date: '2026-10-01' }, { id: 'r2', date: '2026-11-01' }];
  const tables = { carburant_stock_reference_lignes: lignes, carburant_stock_references: refs, audits_caisse: [], carburant_reception_visites: [], carburant_reception_visite_lignes: [], carburant_reception_mesures: [], carburant_tarifs_achat: [], station_config: [] };
  const r = await D.chargerStocksInitiaux(clientLecture(tables), 'station-a');
  assert.strictEqual(r.indisponible, false);
  assert.deepStrictEqual(Object.keys(r.stocksInitiaux), ['gnr'], 'seul le GNR du site demandé, ni le GO de l\'autre site ni le SP95 sans valeur');
  assert.strictEqual(r.stocksInitiaux.gnr.cout, 0.9, 'la plus récente par date de point zéro'); assert.strictEqual(r.stocksInitiaux.gnr.dateRef, '2026-11-01'); assert.strictEqual(r.stocksInitiaux.gnr.litresConfirmes, 500);
  // les quarts sont lus depuis la date du point zéro quand elle précède la référence
  const lus = []; const cl = clientLecture(Object.assign({}, tables, { audits_caisse: [{ site: 'station-a', date: '2026-10-15', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }, { site: 'station-a', date: '2026-11-05', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }, { site: 'station-a', date: '2026-11-15', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }] }), { journal: lus });
  const d = await D.chargerDonneesMarge(cl, 'station-a', { refDebut: '2026-11-10', fin: '2026-11-30' });
  assert.deepStrictEqual(d.quarts.map((q) => q.date), ['2026-11-05', '2026-11-15'], 'point zéro du 01/11 : la lecture démarre au 01/11 (et non au 10/11), le quart du 15/10 est avant le point zéro');
  assert.strictEqual(d.stocksInitiaux.gnr.cout, 0.9);
  // migration non posée : les colonnes cout_initial_* n'existent pas
  const sansColonnes = Object.assign({}, tables, { carburant_stock_reference_lignes: [{ id: 'l1', reference_id: 'r1', carburant: 'gnr', site: 'station-a', stock_reel: 3500 }] });
  const r2 = await D.chargerStocksInitiaux(clientLecture(sansColonnes), 'station-a');
  assert.strictEqual(r2.indisponible, true); assert.deepStrictEqual(r2.stocksInitiaux, {});
  const d2 = await D.chargerDonneesMarge(clientLecture(sansColonnes), 'station-a', { refDebut: '2026-11-10', fin: '2026-11-30' });
  assert.deepStrictEqual(d2.stocksInitiaux, {}); assert.strictEqual(d2.stocksInitiauxIndisponibles, true); assert.deepStrictEqual(d2.erreurs, [], 'la marge garde son comportement d\'avant : aucune erreur de page');
  // l'autre site n'est pas lu
  const r3 = await D.chargerStocksInitiaux(clientLecture(tables), 'station-c'); assert.deepStrictEqual(r3.stocksInitiaux, {});
}

(async () => {
  const e0 = []; for (const [n, f] of epreuves(NOYAU)) { try { await f(); console.log('OK ' + n); } catch (e) { e0.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } }
  assert.deepStrictEqual(e0, [], e0.join('\n'));
  await lecteur(DONNEES); console.log('OK 8 : lecteur du point zéro (site, plus récente, quarts depuis le point zéro, colonnes absentes = indisponible sans erreur)');
  const jouer = async (src, don) => { const E = []; for (const [n, f] of epreuves(src)) { try { await f(); } catch (e) { E.push(n); } } try { await lecteur(don); } catch (e) { E.push('8'); } return E; };
  const MUT = [
    ['noyau : part estimée ignorée (tout confirmé)', 'const estimes = si.litresStock - si.litresConfirmes;', 'const estimes = 0;', 'noyau'],
    ['noyau : tout le stock estimé', 'const estimes = si.litresStock - si.litresConfirmes;', 'const estimes = si.litresStock;', 'noyau'],
    ['noyau : graine ignorée pour « aucun coût »', 'const premiereCoutee = graine || livsNoyau.find', 'const premiereCoutee = livsNoyau.find', 'noyau'],
    ['noyau : coût moyen de départ nul (graine non transmise à cmpAuxVentes)', 'cmpAuxVentes(M, graine ? [graine].concat(livsNoyau) : livsNoyau, ventes', 'cmpAuxVentes(M, livsNoyau, ventes', 'noyau'],
    ['noyau : les litres vendus avant le point zéro comptent', "Object.keys(parDate).filter(d => d >= dateRef && d <= fin)", "Object.keys(parDate).filter(d => d <= fin)", 'noyau'],
    ['noyau : le partage perd les litres confirmés', 'if (v.litres - litresEstimesInitial > 0) intervalles', 'if (false) intervalles', 'noyau'],
    ['noyau : valeur incohérente acceptée', 'litresConfirmes > litresStock) return null;', 'litresConfirmes > litresStock * 9) return null;', 'noyau'],
    ['noyau : le GO prend aussi la valeur initiale du GNR', 'const si = stockInitialValide(entrees.stocksInitiaux && entrees.stocksInitiaux[cle]);', 'const si = stockInitialValide(entrees.stocksInitiaux && (entrees.stocksInitiaux[cle] || entrees.stocksInitiaux.gnr));', 'noyau'],
    ['lecteur : toutes les stations lues', ".eq('site', siteId).not('cout_initial_par_litre', 'is', null)", ".not('cout_initial_par_litre', 'is', null)", 'donnees'],
    ['lecteur : la plus ancienne gagne', 'if (out[x.carburant] && out[x.carburant].dateRef >= dateRef) return;', 'if (out[x.carburant] && out[x.carburant].dateRef <= dateRef) return;', 'donnees'],
    ['lecteur : quarts lus depuis la référence seulement', 'chargerQuartsPlage(client, siteId, dates[0], fenetre.fin)', 'chargerQuartsPlage(client, siteId, fenetre.refDebut, fenetre.fin)', 'donnees'],
    ['lecteur : erreur de colonnes absentes remontée en erreur de page', "if (l.erreur || l.tronque) return { stocksInitiaux: {}, indisponible: true, erreur: l.erreur || null };", "if (l.erreur || l.tronque) throw new Error('colonnes');", 'donnees'],
  ];
  const surv = [];
  for (const [nom, a, b, cible] of MUT) {
    const src = cible === 'noyau' ? NOYAU : DONNEES; const n = src.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    const mut = src.replace(a, b); const E = cible === 'noyau' ? await jouer(mut, DONNEES) : await jouer(NOYAU, mut);
    if (!E.length) surv.push(nom);
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + MUT.length + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
