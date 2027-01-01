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
global.NexusCarburantsQualification = O.chargerMoteurEtQualification().Q;   // le chargeur lit la qualification des journées sur l'objet global, comme la page
const { clientLecture } = require('./outils/client-lecture-memoire.js');
const { M, Q } = O.chargerMoteurEtQualification();
const NOYAU = O.SRC.noyau, DONNEES = O.SRC.donnees;
const OR = require('./marge-cout-oracle-independant.js');
const I = require('./nexus-carburant-cout-instantane.js');
const INSTANTANE = O.lire('nexus-carburant-cout-instantane.js');
// LOT 2 : le « stock d'avant NEXUS » est le POINT ZÉRO de l'instantané (litres et coût de la dernière facture) ; les attentes viennent de l'oracle indépendant.
const egalFr = (f, x) => f.n * x.d === x.n * f.d;
const enEuros = (f) => OR.sur(OR.fr(f.n), OR.fr(f.d * 100000n));
const SEED = { cout: 0.8, litresStock: 20000 };
const instSeed = (s) => O.instantaneRecette({}, { livraisons: { go: [], sp95: [], gnr: [] }, depart: { gnr: s.litresStock }, couts: { gnr: s.cout } });
const INCOHERENTS = [{ litres: 20000, cout: null }, { litres: 20000, cout: -1 }, { litres: 0, cout: 0.8 }, { litres: null, cout: 0.8 }];
const sansSeed = () => { const i = instSeed(SEED); delete i.pointZero.lignes.gnr; i.releves.forEach((r) => { delete r.stock_reel_gnr; }); return i; };
const run = (src, s) => O.chargerModule(src, {}).analyserMarge(O.entreesRecette(M, Q, Object.assign({ cles: ['gnr'], aujourdhui: '2026-12-29' }, s)));
function epreuves(src) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('1 : valeur initiale et AUCUNE livraison : le GNR est valorisé au coût initial, CONFIRMÉ, sans cas d\'estimation ni « aucun_cout »', () => {
    const i = instSeed(SEED), r = run(src, { instantane: i }), g = r.parCarburant.gnr;
    assert.strictEqual(g.disponible, true); assert.ok(!('stock_initial_sans_cout' in g.litresParCas));
    const A = r.analyse.parCarburant.gnr.per; assert.ok(A.C.egal(new (O.chargerModule(src, {}).Fr)(80000n)), 'coût moyen = 0,8 €/L à 5 décimales');
    assert.ok(egalFr(enEuros(A.K), OR.coutEntre(i, 'gnr', '2026-12-01', '2026-12-28').cout), 'coût de la période = oracle');
    assert.deepStrictEqual(g.litresParCas, {}, 'aucun cas d\'estimation du fait du stock initial'); assert.strictEqual(r.analyse.etats.totalEstime, false); assert.strictEqual(r.analyse.etats.referenceEstimee, false);
    assert.strictEqual(String(A.V), String(A.litresConfirmes), 'tous les litres de la période sont confirmés');
    assert.strictEqual(g.quartsEstimes, 0, 'aucun quart estimé du fait du stock initial');
    const sans = run(src, { instantane: sansSeed() }); assert.strictEqual(sans.parCarburant.gnr.disponible, false); assert.strictEqual(sans.parCarburant.gnr.motifIndisponible, 'aucun_cout');
    const q0 = O.quartsRecette(); q0.forEach((x) => { x.litrage_gnr = null; });
    assert.strictEqual(run(src, { instantane: sansSeed(), quarts: q0 }).parCarburant.gnr.motifIndisponible, 'aucun_cout', 'sans stock de départ et sans vente retenue : toujours « aucun_cout »');
  });
  t('2 : la livraison suivante PONDÈRE le stock initial (vrai coût moyen) au lieu de le remplacer', () => {
    const MG = O.chargerModule(src, {});
    // livraison de 6 000 L à 1,3 le 14/12, jour où aucun GNR n'est vendu (sinon le GNR serait « estimé ») ; la vente du GNR de ce jour est mise à zéro
    const i = O.instantaneRecette({}, { livraisons: { go: [], sp95: [], gnr: [['2026-12-14', 6000, 1.3]] }, depart: { gnr: SEED.litresStock }, couts: { gnr: SEED.cout } });
    i.ventes.forEach((v) => { if (v.date === '2026-12-14') v.litrage_gnr = 0; }); const q = O.quartsRecette(); q.forEach((x) => { if (x.date === '2026-12-14') x.litrage_gnr = 0; });
    i.releves.forEach((r) => { if (r.date === '2026-12-01') r.stock_reel_gnr = r.stock_reel_gnr; });
    const r = run(src, { instantane: i, quarts: q }), sans = run(src, { instantane: instSeed(SEED), quarts: q });
    assert.ok(!r.analyse.parCarburant.gnr.per.C.egal(sans.analyse.parCarburant.gnr.per.C));
    assert.ok(egalFr(enEuros(r.analyse.parCarburant.gnr.per.K), OR.coutEntre(i, 'gnr', '2026-12-01', '2026-12-28').cout), 'coût de la période = oracle (prix moyen pondéré)');
    const Cper = Number(r.analyse.parCarburant.gnr.per.C.n) / Number(r.analyse.parCarburant.gnr.per.C.d) / MG.UNITE;
    assert.ok(Cper > 0.8 && Cper < 1.3 + 1e-9, 'coût moyen de la période entre 0,8 et 1,3 : ' + Cper);
  });
  t('3 : GO et SP95 identiques avec ou sans valeur initiale du GNR (aucune correction)', () => {
    const e = { cles: ['go', 'sp95', 'gnr'] };
    const a = O.serEuros(run(src, Object.assign({}, e, { instantane: sansSeed() })), O.chargerModule(src, {}).UNITE), b = O.serEuros(run(src, Object.assign({}, e, { instantane: instSeed(SEED) })), O.chargerModule(src, {}).UNITE);
    assert.deepStrictEqual(b.parCarburant.go, a.parCarburant.go); assert.deepStrictEqual(b.parCarburant.sp95, a.parCarburant.sp95);
  });
  t('4 : une valeur initiale incohérente (coût absent ou négatif, stock nul ou absent) : SEUL ce carburant est non calculable, avec un motif nommé ; ni ignorée en silence, ni refus de tout l\'instantané ; les autres carburants restent calculés', () => {
    INCOHERENTS.forEach((sg) => {
      const i = instSeed(SEED); i.pointZero.lignes.gnr = sg;
      assert.deepStrictEqual(I.validerInstantane(i), [], 'l\'instantané n\'est pas refusé : ' + JSON.stringify(sg));
      const calc = I.calculer(i), gnr = calc.lignes.filter((l) => l.carburant === 'gnr'), autres = calc.lignes.filter((l) => l.carburant !== 'gnr');
      assert.ok(gnr.length > 1 && gnr[0].resultat.statut === 'non_calculable' && gnr[0].resultat.motif === 'stock_depart_incoherent', 'le PREMIER mois (celui du point zéro) est non calculable, motif nommé : ' + JSON.stringify(sg));
      assert.ok(gnr.slice(1).every((l) => l.resultat.motif !== 'stock_depart_incoherent'), 'un stock de départ incohérent ne rend PAS tous les mois non calculables : la chaîne est interrompue au premier mois, la Q18 reprend ensuite : ' + JSON.stringify(sg));
      const repris = gnr.slice(1).filter((l) => l.resultat.statut === 'ok'); assert.ok(repris.length > 0 && repris.every((l) => l.resultat.synthese.libellesCauses.indexOf('Chaîne des coûts interrompue au ' + gnr[0].mois.slice(5, 7) + '/' + gnr[0].mois.slice(0, 4)) >= 0), 'mois repris : estimé, « Chaîne des coûts interrompue au <mois de rupture> » : ' + JSON.stringify(sg));
      assert.strictEqual(gnr[0].resultat.synthese.libelleMotif, 'Coût non calculable : le stock de départ du GNR est incohérent.', 'libellé porté par la donnée (affiché par la PR d\'interface, pas dans ce lot)');
      const ref = I.calculer(instSeed(SEED)).lignes.filter((l) => l.carburant !== 'gnr');
      assert.ok(autres.length > 0 && JSON.stringify(autres.map((l) => [l.mois, l.carburant, l.resultat.statut, l.resultat.motif || null])) === JSON.stringify(ref.map((l) => [l.mois, l.carburant, l.resultat.statut, l.resultat.motif || null])), 'le GO et le SP95 sont calculés exactement comme sans l\'incohérence');
      const TROIS = ['go', 'sp95', 'gnr'], r = run(src, { instantane: i, cles: TROIS }), g = r.parCarburant.gnr;
      assert.strictEqual(g.disponible, true, 'les mois repris (Q18) donnent un coût : le GNR est présenté'); assert.strictEqual(g.quartsEstimes, g.quartsTotal, 'tous les quarts du GNR sont ESTIMÉS (la chaîne interrompue rend le mois estimé ; aucun libellé nouveau dans ce lot)');
      assert.strictEqual(g.moisNonCalculables[gnr[0].mois], 'stock_depart_incoherent', 'motif nommé dans les données pour le mois de rupture : ' + JSON.stringify(g.moisNonCalculables));
      assert.ok(!('stockInitial' in g), 'le stock incohérent n\'est pas présenté comme un stock de départ');
      const sain = run(src, { instantane: instSeed(SEED), cles: TROIS }); assert.strictEqual(r.parCarburant.go.disponible, sain.parCarburant.go.disponible); assert.strictEqual(r.parCarburant.sp95.disponible, sain.parCarburant.sp95.disponible, 'les autres carburants ne changent pas');
      assert.ok(!r.ecartes.some((x) => x.cle === 'gnr'), 'le GNR repris n\'est pas écarté'); assert.ok(r.dansTotal.indexOf('gnr') >= 0, 'le GNR repris est dans le total, estimé');
    });
    assert.deepStrictEqual(I.validerInstantane(instSeed(SEED)), [], 'la valeur cohérente est acceptée');
    const ok = I.calculer(instSeed(SEED)); assert.ok(ok.lignes.filter((l) => l.carburant === 'gnr').every((l) => l.resultat.statut === 'ok'), 'cohérent : le GNR se calcule');
    const mal = instSeed(SEED); mal.pointZero.lignes.gnr = 'abc'; assert.ok(I.validerInstantane(mal).length > 0, 'une ligne qui n\'est pas un objet reste une erreur de format');
  });
  t('4b : un stock de départ incohérent rend non calculable le SEUL premier mois ; la Q18 reprend ensuite (relevé du 1er au tarif du mois précédent, estimé) ; relevé du 1er absent ou tarif absent : le mois reste non calculable, avec son motif', () => {
    const gnrDe = (i) => I.calculer(i).lignes.filter((l) => l.carburant === 'gnr').map((l) => [l.mois, l.resultat.statut, l.resultat.motif || null]);
    const inco = () => { const i = instSeed(SEED); i.pointZero.lignes.gnr = { litres: 20000, cout: null }; return i; };
    assert.deepStrictEqual(gnrDe(inco()), [['2026-10', 'non_calculable', 'stock_depart_incoherent'], ['2026-11', 'non_calculable', 'tarif_mois_precedent_absent'], ['2026-12', 'ok', null]], 'octobre : rupture ; novembre : pas de tarif d\'octobre ; décembre : repris (tarif de novembre)');
    const ok = I.calculer(inco()).lignes.find((l) => l.carburant === 'gnr' && l.mois === '2026-12').resultat;
    assert.deepStrictEqual(ok.synthese.libellesCauses, ['Chaîne des coûts interrompue au 10/2026'], 'mois repris : estimé, libellé Q18 avec le MOIS DE RUPTURE');
    // tarif d'octobre présent : novembre est repris au tarif du mois précédent
    const a = inco(); a.tarifs.push({ id: 't-gnr-10', carburant: 'gnr', date_effet: '2026-10-01', date_fin: '2026-10-31', prix_achat_par_litre: 0.9, source_type: 'facture_fournisseur', created_at: '2026-10-01T08:00:00Z' });
    const ga = gnrDe(a); assert.deepStrictEqual(ga.map((x) => x.slice(0, 2)), [['2026-10', 'non_calculable'], ['2026-11', 'ok'], ['2026-12', 'ok']], 'dès le mois suivant le calcul repart');
    assert.strictEqual(ga[0][2], 'stock_depart_incoherent'); assert.ok(ga.slice(1).every((x) => x[2] === null), 'aucun mois suivant n\'est refusé pour stock incohérent');
    assert.deepStrictEqual(I.calculer(a).lignes.find((l) => l.carburant === 'gnr' && l.mois === '2026-11').resultat.synthese.libellesCauses, ['Chaîne des coûts interrompue au 10/2026']);
    // relevé du 1er absent : le mois suivant reste non calculable
    const b = a; b.releves = b.releves.filter((r) => r.date !== '2026-11-01');
    assert.deepStrictEqual(gnrDe(b).slice(0, 2), [['2026-10', 'non_calculable', 'stock_depart_incoherent'], ['2026-11', 'non_calculable', 'stock_du_1er_absent']], 'relevé du 1er absent : le mois reste non calculable');
    // les autres carburants ne changent pas
    const ref = I.calculer(instSeed(SEED)).lignes.filter((l) => l.carburant !== 'gnr'), act = I.calculer(inco()).lignes.filter((l) => l.carburant !== 'gnr');
    assert.deepStrictEqual(act.map((l) => [l.mois, l.carburant, l.resultat.statut, l.resultat.motif || null]), ref.map((l) => [l.mois, l.carburant, l.resultat.statut, l.resultat.motif || null]));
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
  assert.ok(!('stocksInitiaux' in d) && !('livraisons' in d), 'chargerDonneesMarge ne lit plus les livraisons ni les stocks initiaux de l\'ancien chemin (lot 2)');
  // LOT 2 : le point zéro vient maintenant du chargement de l'instantané (même règle : la plus récente par date, filtrée par site)
  const Ch = require('./nexus-carburant-cout-chargement.js');
  const tablesI = Object.assign({}, tables, { station_config: [{ site: 'station-a', horaires: null, fuseau_horaire: 'America/Martinique' }, { site: 'station-c', horaires: null, fuseau_horaire: 'America/Martinique' }], carburant_releves: [], carburant_cout_revalorisations: [], station_fermetures: [], carburant_stock_references: tables.carburant_stock_references.map((r) => Object.assign({ site: 'station-a', heure: '05:00:00', statut: 'valide', created_at: '2026-01-01T00:00:00Z' }, r)) });
  const opt = { compte: { role: 'manager', site_id: 'station-a', consultation_externe: false }, jusquAu: '2026-11-30', quarts: { '1': { debut: '05:00', fin: '13:00' }, '2': { debut: '13:00', fin: '21:00' } } };
  const ia = await Ch.chargerInstantane(clientLecture(tablesI), 'station-a', opt);
  assert.deepStrictEqual(ia.erreurs, []); assert.deepStrictEqual(Object.keys(ia.instantane.pointZero.lignes), ['gnr'], 'seul le GNR du site demandé, ni le GO de l\'autre site ni le SP95 sans valeur');
  assert.strictEqual(ia.instantane.pointZero.lignes.gnr.cout, 0.9, 'la plus récente par date de point zéro'); assert.strictEqual(ia.instantane.pointZero.date, '2026-11-01');
  // décision 5 du gérant : un stock de départ incohérent ne fait JAMAIS refuser l'instantané entier (seul ce carburant devient non calculable : épreuve 4)
  const tablesMal = Object.assign({}, tablesI, { carburant_stock_reference_lignes: tablesI.carburant_stock_reference_lignes.map((x) => (x.id === 'l2' ? Object.assign({}, x, { stock_reel: 0 }) : x)) });
  const ib = await Ch.chargerInstantane(clientLecture(tablesMal), 'station-a', opt); assert.deepStrictEqual(ib.erreurs, []); assert.ok(ib.instantane, 'le chargeur ne refuse pas tout pour un stock de départ incohérent');
  const ic = await Ch.chargerInstantane(clientLecture(tablesI), 'station-c', Object.assign({}, opt, { compte: { role: 'manager', site_id: 'station-c', consultation_externe: false } })); assert.ok(!ic.instantane || !ic.instantane.pointZero, 'l\'autre site n\'est pas lu');
  // migration non posée : les colonnes cout_initial_* n'existent pas
  const sansColonnes = Object.assign({}, tables, { carburant_stock_reference_lignes: [{ id: 'l1', reference_id: 'r1', carburant: 'gnr', site: 'station-a', stock_reel: 3500 }] });
  const r2 = await D.chargerStocksInitiaux(clientLecture(sansColonnes), 'station-a');
  assert.strictEqual(r2.indisponible, true); assert.deepStrictEqual(r2.stocksInitiaux, {});
  const d2 = await D.chargerDonneesMarge(clientLecture(sansColonnes), 'station-a', { refDebut: '2026-11-10', fin: '2026-11-30' });
  assert.deepStrictEqual(d2.erreurs, [], 'les quarts et les prix de vente se lisent sans les colonnes du point zéro');
  // CHANGEMENT (lot 2) : sans les colonnes du point zéro, l'instantané n'est plus « indisponible sans erreur » : il est refusé, avec sa cause, et la page dit « lecture impossible »
  const i2 = await Ch.chargerInstantane(clientLecture(Object.assign({}, sansColonnes, { station_config: tablesI.station_config, carburant_releves: [], carburant_cout_revalorisations: [] })), 'station-a', opt);
  assert.strictEqual(i2.instantane, null); assert.ok(i2.erreurs.indexOf('lignes_references') >= 0, 'cause nommée : ' + i2.erreurs.join(','));
  // l'autre site n'est pas lu
  const r3 = await D.chargerStocksInitiaux(clientLecture(tables), 'station-c'); assert.deepStrictEqual(r3.stocksInitiaux, {});
}

(async () => {
  const e0 = []; for (const [n, f] of epreuves(NOYAU)) { try { await f(); console.log('OK ' + n); } catch (e) { e0.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } }
  assert.deepStrictEqual(e0, [], e0.join('\n'));
  await lecteur(DONNEES); console.log('OK 5 : lecteur du point zéro (site, plus récente, colonnes absentes : instantané refusé avec sa cause, quarts lus)');
  const jouer = async (src, don) => { const E = []; for (const [n, f] of epreuves(src)) { try { await f(); } catch (e) { E.push(n); } } try { await lecteur(don); } catch (e) { E.push('8'); } return E; };
  const MUT = [
    ['noyau : coût ignoré (marge = ventes)', "coutExact: c ? c.coutExact : null };", "coutExact: ZERO };", 'noyau'],
    ['noyau : aucun coût non détecté (un carburant sans stock de départ reçoit une marge)', "if (!Object.keys(cp.parVente).length) {", "if (false) {", 'noyau'],
    ['noyau : le GO prend aussi le coût du GNR', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle === 'go' ? 'gnr' : cle);", 'noyau'],
    ['noyau : le stock initial est compté comme estimé', "if ((uniques.length || iv.coutEstime) && v.litres.n > 0n) {", "if (v.litres.n > 0n) {", 'noyau'],
    ['instantané : coût négatif accepté comme cohérent', "|| C.fr(l.cout).signe() < 0;", ";", 'instantane'],
    ['instantané : un seul carburant incohérent rend tout l\'écran indisponible (refus de l\'instantané entier)', "typeof l !== 'object') pose('pointZero.lignes.'", "typeof l !== 'object' || stockDepartIncoherentLigne(l)) pose('pointZero.lignes.'", 'instantane'],
    ['instantané : stock de départ incohérent traité comme cohérent (ignoré en silence)', 'const stockDepartIncoherent = !!pzBrut && stockDepartIncoherentLigne(pzBrut) && !!o.pointZero.date && o.pointZero.date.slice(0, 7) === mois;', 'const stockDepartIncoherent = false;', 'instantane'],
    ['instantané : un stock de départ incohérent rend TOUS les mois non calculables', ' && !!o.pointZero.date && o.pointZero.date.slice(0, 7) === mois;', ';', 'instantane'],
    ['instantané : stock nul accepté comme cohérent', "|| C.fr(l.litres).signe() <= 0 ", " ", 'instantane'],
    ['lecteur : toutes les stations lues', ".eq('site', siteId).not('cout_initial_par_litre', 'is', null)", ".not('cout_initial_par_litre', 'is', null)", 'donnees'],
    ['lecteur : la plus ancienne gagne', 'if (out[x.carburant] && out[x.carburant].dateRef >= dateRef) return;', 'if (out[x.carburant] && out[x.carburant].dateRef <= dateRef) return;', 'donnees'],
    ['lecteur : erreur de colonnes absentes remontée en erreur de page', "if (l.erreur || l.tronque) return { stocksInitiaux: {}, indisponible: true, erreur: l.erreur || null };", "if (l.erreur || l.tronque) throw new Error('colonnes');", 'donnees'],
  ];
  const surv = [];
  for (const [nom, a, b, cible] of MUT) {
    const src = cible === 'noyau' ? NOYAU : cible === 'instantane' ? INSTANTANE : DONNEES; const n = src.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    const mut = src.replace(a, b); let E;
    if (cible === 'instantane') {
      E = [];
      try {
        const M2 = { exports: {} }; new Function('module', 'require', 'window', mut)(M2, (f) => require(f), {});
        // le mutant est TUÉ si l'un des quatre cas incohérents n'est plus « instantané accepté ET premier mois de ce carburant non calculable, les suivants repris par la Q18 »
        for (const sg of INCOHERENTS) {
          const i = instSeed(SEED); i.pointZero.lignes.gnr = sg;
          if (M2.exports.validerInstantane(i).length !== 0) { E.push(nom); break; }
          const gnr = M2.exports.calculer(i).lignes.filter((l) => l.carburant === 'gnr');
          if (!(gnr[0].resultat.statut === 'non_calculable' && gnr[0].resultat.motif === 'stock_depart_incoherent' && gnr.slice(1).every((l) => l.resultat.motif !== 'stock_depart_incoherent'))) { E.push(nom); break; }
        }
      } catch (e) { E.push(nom); }
    }
    else E = cible === 'noyau' ? await jouer(mut, DONNEES) : await jouer(NOYAU, mut);
    if (!E.length) surv.push(nom);
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + MUT.length + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
