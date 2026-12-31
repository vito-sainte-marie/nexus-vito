'use strict';
// LOT D, décision du gérant (30/12, 19:58) : le stock de GNR d'avant NEXUS est valorisé EN TOTALITÉ au coût de la dernière facture, comme coût CONFIRMÉ (aucune part estimée), lu du point zéro.
// Règle 12.10 : une règle, un mutant. Données FICTIVES (recette du dépôt, « Station A »). Aucune base : lecteur éprouvé contre un client en mémoire.
//   1  un carburant avec valeur initiale n'est plus « sans coût » : valorisé au coût initial, sans `stock_initial_sans_cout` ni `aucun_cout` ; CONFIRMÉ : aucune estimation du fait du stock initial
//   2  la livraison suivante PONDÈRE le stock initial (vrai coût moyen), au lieu de le remplacer
//   3  le GO et le SP95 sont identiques octet pour octet avec ou sans valeur initiale du GNR (aucune correction)
//   4  une valeur initiale incohérente est ignorée : jamais un coût inventé
//   5  le lecteur du point zéro : la plus récente par carburant, filtré par site ; colonnes absentes (migration non posée) = « indisponible », sans casser
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { clientLecture } = require('./outils/client-lecture-memoire.js');
const { M, Q } = O.chargerMoteurEtQualification();
const NOYAU = O.SRC.noyau, DONNEES = O.SRC.donnees;

const SEED = { cout: 0.8, litresStock: 3500, dateRef: '2026-11-01' };
const run = (src, s) => O.chargerModule(src, {}).analyserMarge(O.entreesRecette(M, Q, Object.assign({ cles: ['gnr'], livraisons: { go: [], sp95: [], gnr: [] }, aujourdhui: '2026-12-29' }, s)));
function epreuves(src) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('1 : valeur initiale et AUCUNE livraison : le GNR est valorisé au coût initial, CONFIRMÉ, sans « stock_initial_sans_cout » ni « aucun_cout »', () => {
    const r = run(src, { stocksInitiaux: { gnr: SEED } }); const g = r.parCarburant.gnr;
    assert.strictEqual(g.disponible, true); assert.ok(!('stock_initial_sans_cout' in g.litresParCas));
    const A = r.analyse.parCarburant.gnr.per; assert.ok(A.C.egal(new (O.chargerModule(src, {}).Fr)(80000n)), 'coût moyen = 0,8 €/L à 5 décimales');
    assert.deepStrictEqual(g.litresParCas, {}, 'aucun cas d\'estimation du fait du stock initial'); assert.strictEqual(r.analyse.etats.totalEstime, false); assert.strictEqual(r.analyse.etats.referenceEstimee, false);
    assert.strictEqual(String(A.V), String(A.litresConfirmes), 'tous les litres de la période sont confirmés');
    assert.strictEqual(g.quartsEstimes, 0, 'aucun quart estimé du fait du stock initial');
    const sans = run(src, {}); assert.strictEqual(sans.parCarburant.gnr.disponible, false); assert.strictEqual(sans.parCarburant.gnr.motifIndisponible, 'aucun_cout');
  });
  t('2 : la livraison suivante PONDÈRE le stock initial (vrai coût moyen) au lieu de le remplacer', () => {
    const MG = O.chargerModule(src, {});
    const liv = O.livraison('2026-12-10', 1.3, { stockAvantL: 1000, quantiteL: 1000, override: true });
    const r = run(src, { stocksInitiaux: { gnr: SEED }, livraisons: { go: [], sp95: [], gnr: [liv] } });
    const sans = run(src, { stocksInitiaux: { gnr: SEED } });
    assert.ok(!r.analyse.parCarburant.gnr.per.C.egal(sans.analyse.parCarburant.gnr.per.C));
    const Cper = Number(r.analyse.parCarburant.gnr.per.C.n) / Number(r.analyse.parCarburant.gnr.per.C.d) / MG.UNITE;
    assert.ok(Cper > 0.8 && Cper < 1.05 + 1e-9, 'coût moyen de la période entre 0,8 et 1,05 : ' + Cper);
  });
  t('3 : GO et SP95 identiques avec ou sans valeur initiale du GNR (aucune correction)', () => {
    const e = { cles: ['go', 'sp95', 'gnr'], livraisons: O.livraisonsRecette() };
    const a = O.serEuros(run(src, Object.assign({}, e)), O.chargerModule(src, {}).UNITE), b = O.serEuros(run(src, Object.assign({}, e, { stocksInitiaux: { gnr: SEED } })), O.chargerModule(src, {}).UNITE);
    assert.deepStrictEqual(b.parCarburant.go, a.parCarburant.go); assert.deepStrictEqual(b.parCarburant.sp95, a.parCarburant.sp95);
  });
  t('4 : une valeur initiale incohérente est ignorée (coût absent ou négatif, stock nul, date absente)', () => {
    [{ ...SEED, cout: null }, { ...SEED, cout: -1 }, { ...SEED, litresStock: 0 }, { ...SEED, dateRef: null }].forEach((s) => { const r = run(src, { stocksInitiaux: { gnr: s } }); assert.strictEqual(r.parCarburant.gnr.disponible, false, JSON.stringify(s)); });
  });
  return L;
}

// 8 : lecteur du point zéro, client en mémoire
async function lecteur(src) {
  const W = { NexusCarburantsQualification: Q }; const D = O.chargerModule(src, W);
  const lignes = [
    { id: 'l1', reference_id: 'r1', carburant: 'gnr', site: 'station-a', stock_reel: 3500, cout_initial_par_litre: 0.8, cout_initial_date: '2026-10-20', cout_initial_reference_piece: 'FACT-FICTIVE-1' },
    { id: 'l2', reference_id: 'r2', carburant: 'gnr', site: 'station-a', stock_reel: 3000, cout_initial_par_litre: 0.9, cout_initial_date: '2026-10-20', cout_initial_reference_piece: 'FACT-FICTIVE-2' },
    { id: 'l3', reference_id: 'r1', carburant: 'go', site: 'station-b', stock_reel: 100, cout_initial_par_litre: 1, cout_initial_date: null, cout_initial_reference_piece: null },
    { id: 'l4', reference_id: 'r1', carburant: 'sp95', site: 'station-a', stock_reel: 100, cout_initial_par_litre: null, cout_initial_date: null, cout_initial_reference_piece: null },
  ];
  const refs = [{ id: 'r1', date: '2026-10-01' }, { id: 'r2', date: '2026-11-01' }];
  const tables = { carburant_stock_reference_lignes: lignes, carburant_stock_references: refs, audits_caisse: [], carburant_reception_visites: [], carburant_reception_visite_lignes: [], carburant_reception_mesures: [], carburant_tarifs_achat: [], station_config: [] };
  const r = await D.chargerStocksInitiaux(clientLecture(tables), 'station-a');
  assert.strictEqual(r.indisponible, false);
  assert.deepStrictEqual(Object.keys(r.stocksInitiaux), ['gnr'], 'seul le GNR du site demandé, ni le GO de l\'autre site ni le SP95 sans valeur');
  assert.strictEqual(r.stocksInitiaux.gnr.cout, 0.9, 'la plus récente par date de point zéro'); assert.strictEqual(r.stocksInitiaux.gnr.dateRef, '2026-11-01');
  // les quarts sont lus depuis le début de la référence seulement
  const lus = []; const cl = clientLecture(Object.assign({}, tables, { audits_caisse: [{ site: 'station-a', date: '2026-10-15', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }, { site: 'station-a', date: '2026-11-05', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }, { site: 'station-a', date: '2026-11-15', quart: 1, litrage_gazole: 1, litrage_sp95: 1, litrage_gnr: 1, vente_piste: 0 }] }), { journal: lus });
  const d = await D.chargerDonneesMarge(cl, 'station-a', { refDebut: '2026-11-10', fin: '2026-11-30' });
  assert.deepStrictEqual(d.quarts.map((q) => q.date), ['2026-11-15'], 'la lecture démarre au début de la référence (10/11), comme avant le LOT D');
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
  await lecteur(DONNEES); console.log('OK 5 : lecteur du point zéro (site, plus récente, colonnes absentes = indisponible sans erreur)');
  const jouer = async (src, don) => { const E = []; for (const [n, f] of epreuves(src)) { try { await f(); } catch (e) { E.push(n); } } try { await lecteur(don); } catch (e) { E.push('8'); } return E; };
  const MUT = [
    ['noyau : graine ignorée pour « aucun coût »', 'const premiereCoutee = graine || livsNoyau.find', 'const premiereCoutee = livsNoyau.find', 'noyau'],
    ['noyau : coût moyen de départ nul (graine non transmise à cmpAuxVentes)', 'cmpAuxVentes(M, graine ? [graine].concat(livsNoyau) : livsNoyau, ventes', 'cmpAuxVentes(M, livsNoyau, ventes', 'noyau'],
    ['noyau : coût incohérent accepté', 'if (!(cout >= 0) || !(litresStock > 0)) return null;', 'if (!(litresStock > 0)) return null;', 'noyau'],
    ['noyau : le GO prend aussi la valeur initiale du GNR', 'const si = stockInitialValide(entrees.stocksInitiaux && entrees.stocksInitiaux[cle]);', 'const si = stockInitialValide(entrees.stocksInitiaux && (entrees.stocksInitiaux[cle] || entrees.stocksInitiaux.gnr));', 'noyau'],
    ['noyau : le stock initial est compté comme estimé', "if (uniques.length && v.litres > 0) { info.quartsEstimes++;", "if (v.litres > 0 && (uniques.length || si)) { info.quartsEstimes++;", 'noyau'],
    ['lecteur : toutes les stations lues', ".eq('site', siteId).not('cout_initial_par_litre', 'is', null)", ".not('cout_initial_par_litre', 'is', null)", 'donnees'],
    ['lecteur : la plus ancienne gagne', 'if (out[x.carburant] && out[x.carburant].dateRef >= dateRef) return;', 'if (out[x.carburant] && out[x.carburant].dateRef <= dateRef) return;', 'donnees'],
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
