'use strict';
// MARGE CARBURANT, #814 : SÉPARATION DES CAUSES et HÉRITAGE DE LA CONFIRMATION (décision du gérant, relayée par Guardian le 02/01/2027). Valeurs FICTIVES (Station A, fictive).
//  (1) Le coût d'achat CONFIRMÉ ne dépend que de l'ORIGINE du prix, couche par couche : une couche couverte par une facture vérifiée est confirmée ; un barème, une saisie du manager ou un tarif sans trace ne confirment JAMAIS (Q16).
//      Les causes de QUANTITÉ ou de STOCK (écart de jauge d'origine inconnue, relevé pris pendant un quart, ventes manquantes) rendent le mois « estimé » (état et libellé conservés),
//      sont portées à part (synthese.causesQuantite, info.causesQuantite) et NE TOUCHENT PAS la part confirmée.
//  (2) Chaque couche GARDE son origine d'un mois sur l'autre : le stock du 1er hérite la confirmation de la facture de la livraison du mois précédent tant que la chaîne des coûts n'est pas interrompue.
//      Chaîne interrompue (Q18), stock de départ incohérent, couche venue d'un barème ou d'un tarif sans facture : NON confirmée.
//  (3) GNR (prix moyen pondéré) : la confirmation est la part des litres du stock venue de couches confirmées ; une vente en confirme autant, le stock garde la même part.
// Écran (analyserMarge) = outil (calculer, ligneTableau) = oracle indépendant (marge-cout-oracle-independant.js), sur les litres confirmés, à la fraction exacte, pour GO, SP95 et GNR.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
const OR = require('./marge-cout-oracle-independant.js');
const { M, Q } = O.chargerMoteurEtQualification();
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { couches: lire('nexus-carburant-cout-couches.js'), marge: lire('nexus-carburant-marge.js'), instantane: lire('nexus-carburant-cout-instantane.js'), outil: lire('outils/tableau-cout-stock-debut-mois.js') };
const CLES = ['go', 'sp95', 'gnr'];

// Monte les trois modules à partir de textes (éventuellement mutés) : l'instantané appelle la fonction pure mutée.
function monter(src) {
  src = Object.assign({}, SRC, src || {});
  const C = (() => { const m = { exports: {} }; new Function('module', 'require', 'window', src.couches)(m, require, {}); return m.exports; })();
  const I = (() => { const m = { exports: {} }; new Function('module', 'require', 'window', src.instantane)(m, (f) => (f === './nexus-carburant-cout-couches.js' ? C : require(f)), {}); return m.exports; })();
  const MG = O.chargerModule(src.marge, {});
  const T = (() => { const m = { exports: {} }; new Function('module', 'require', 'process', '__dirname', src.outil.replace(/^#!.*\n/, ''))(m, (f) => require(f.replace(/^\.\.\//, './')), { argv: [], exit() {} }, path.join(__dirname, 'outils')); return m.exports; })();
  return { C, I, MG, T };
}
const egalFr = (x, y) => x.n * y.d === y.n * x.d;
const enFr = (f) => OR.fr(f.n, f.d);

// ---------- scènes de chaîne (recette de la station A fictive, trois mois, trois carburants) ----------
const idNov = (c) => 'rec-' + c + '-2026-11-30', idDec = (c) => 'rec-' + c + '-2026-12-10';
// Décembre vend le stock du 1er (livraison du 30/11) puis une livraison du 10/12 : des litres de deux origines dans le même mois.
function scene(opt) {
  opt = opt || {};
  const quarts = O.quartsRecette(), l20 = quarts.find((q) => q.date === '2026-12-20' && String(q.quart) === '1');
  l20.litrage_gazole += 40000; l20.litrage_sp95 += 20000; l20.litrage_gnr = (l20.litrage_gnr || 0) + 6000;
  const i = O.instantaneRecette({}, { quarts });
  const qte = { go: 20000, sp95: 20000, gnr: 6000 }, cout = { go: 1.62, sp95: 1.64, gnr: 1.2 };
  CLES.forEach((c) => i.receptions.push({ id: 'rec-' + c + '-2026-12-10', date_visite: '2026-12-10', heure_debut: '14:00', carburant: c, quantite_mesuree_l: qte[c], cout_achat_par_litre: cout[c], jaugeage_avant_l: null }));
  // la recette porte une facture sur chaque ligne (tarif d'une lettre) ; les livraisons du 10/12 ajoutées ici aussi, sauf demande contraire
  CLES.forEach((c) => i.traces.push({ cible_type: 'ligne_reception', ligne_id: idDec(c), source: 'facture', created_at: '2026-12-01T09:00:00Z' }));
  if (opt.lettreSansFacture) i.traces = i.traces.filter((t) => t.cible_type !== 'ligne_reception');
  if (opt.bareme) { i.tarifs.forEach((t) => { t.source_type = 'bareme'; }); i.traces = []; }
  (opt.facture || []).forEach((id) => i.traces.push({ cible_type: 'ligne_reception', ligne_id: id, source: 'facture', created_at: '2026-12-01T10:00:00Z' }));
  if (opt.joursManquants) i.jusqu_au = '2026-12-31';
  if (opt.sansReleveNov) i.releves = i.releves.filter((r) => r.date !== '2026-11-01');
  if (opt.incoherent) i.pointZero.lignes[opt.incoherent].litres = -1;
  return { inst: i, quarts };
}
const D1 = '2026-12-01', D2 = '2026-12-28';

function jeu(mod) {
  const { C, I, MG, T } = mod; const CAS = []; const cas = (nom, f) => CAS.push([nom, f]);
  const ecran = (s) => MG.analyserMarge(Object.assign(O.entreesRecette(M, Q, { instantane: s.inst, quarts: s.quarts }), { I }));
  const ligneDec = (s, cle) => I.calculer(s.inst).lignes.find((l) => l.mois === '2026-12' && l.carburant === cle);
  // écran = outil = oracle, sur les litres confirmés (fraction exacte) ; rend { ecran, outil, oracle }
  const trois = (s, cle) => {
    const r = ecran(s), a = r.analyse.parCarburant[cle].per;
    const l = ligneDec(s, cle); const synt = l.resultat.synthese;
    const oracle = OR.litresConfirmesEntre(s.inst, cle, D1, D2);
    assert.ok(egalFr(a.litresConfirmes, oracle), cle + ' écran : ' + a.litresConfirmes.n + '/' + a.litresConfirmes.d + ' attendu (oracle) ' + oracle.n + '/' + oracle.d);
    assert.ok(egalFr(enFr(synt.confirmationCout.exact.litresConfirmes), oracle), cle + ' outil (calculer) : ' + JSON.stringify(synt.confirmationCout.exact.litresConfirmes) + ' attendu ' + oracle.n + '/' + oracle.d);
    return { r, a, synt, oracle, ligne: l };
  };
  const litresDec = (s, cle) => { const o = OR.coutEntre(s.inst, cle, D1, D2).litres; return o; };
  const unites = (f) => Number(f.n) / Number(f.d);

  cas('une ligne au tarif d\'une LETTRE du fournisseur, sans facture, n\'est PAS confirmée (décision du gérant, fiche #813, réponse 4) : rien de confirmé, mois estimé par l\'origine du prix (GO, SP95)', () => {
    const s = scene({ lettreSansFacture: true });
    CLES.forEach((c) => { const t = trois(s, c); assert.strictEqual(unites(t.oracle), 0, c + ' oracle'); assert.strictEqual(t.synt.confirmationCout.litresConfirmes, 0, c + ' outil'); if (c !== 'gnr') { assert.strictEqual(t.synt.etat, 'estime', c); assert.ok(t.synt.causesOrigineCout.indexOf('origine_prix_a_confirmer') >= 0, c); } });
  });
  cas('facture sur chaque ligne (tarif d\'une lettre) : toute la période est confirmée, mois calculé, aucune cause', () => {
    const s = scene();
    // GNR : les ventes du jour de la livraison du 10/12 restent « estimées » (ordre inconnu, règle validée d'avant) : elles ne comptent pas comme confirmées
    const jourLivraison = s.inst.ventes.filter((v) => v.date === '2026-12-10').reduce((x, v) => x + (v.litrage_gnr || 0), 0);
    CLES.forEach((c) => { const t = trois(s, c); assert.strictEqual(unites(t.oracle), unites(litresDec(s, c)) - (c === 'gnr' ? jourLivraison : 0), c + ' tout confirmé'); assert.strictEqual(t.synt.etat, c === 'gnr' ? 'estime' : 'calcule', c + ' état'); assert.deepStrictEqual(t.synt.causesQuantite, [], c); });
  });
  cas('(d) barème partout, aucune facture : RIEN n\'est confirmé (un barème ne confirme jamais), mois estimé par l\'origine du prix, aucune cause de quantité', () => {
    const s = scene({ bareme: true });
    // GNR : au prix moyen, la cause d'origine n'existait pas (comportement d'avant) ; seule la part confirmée le dit
    CLES.forEach((c) => {
      const t = trois(s, c); assert.strictEqual(unites(t.oracle), 0, c + ' oracle'); assert.strictEqual(t.synt.confirmationCout.litresConfirmes, 0, c + ' outil');
      if (c !== 'gnr') { assert.strictEqual(t.synt.etat, 'estime'); assert.ok(t.synt.causesOrigineCout.indexOf('origine_prix_a_confirmer') >= 0, c + ' cause d\'origine'); }
      assert.deepStrictEqual(t.synt.causesQuantite, [], c);
    });
  });
  cas('(b) héritage : la facture de la livraison du 30/11 confirme, en décembre, les litres du stock du 1er qui en viennent (et seulement ceux-là)', () => {
    const s = scene({ bareme: true, facture: CLES.map(idNov) });
    CLES.forEach((c) => {
      const t = trois(s, c), tot = unites(litresDec(s, c)), conf = unites(t.oracle);
      assert.ok(conf > 0 && conf < tot, c + ' : confirmé ' + conf + ' sur ' + tot + ' (ni tout, ni rien)');
      if (c !== 'gnr') assert.strictEqual(conf, { go: 100000, sp95: 100000 }[c], c + ' : les 100 000 L de la livraison du 30/11');
    });
  });
  cas('l\'OUTIL (tableau) écrit la part confirmée et les causes de quantité à part, avec les mêmes litres que l\'écran', () => {
    const s = scene({ bareme: true, facture: CLES.map(idNov), joursManquants: true }), t = T.ligneTableau(ligneDec(s, 'go'));
    assert.strictEqual(t.confirmation, '100 000 L sur 110 000 L'); assert.ok(t.causesQuantite.indexOf('des jours de ventes manquent') >= 0, t.causesQuantite);
    assert.strictEqual(t.etat, 'estimé'); assert.strictEqual(T.ligneTableau(ligneDec(scene(), 'go')).causesQuantite, 'aucune');
    assert.ok(T.tableau(I.calculer(s.inst)).indexOf('Part confirmée du coût d\'achat : 100 000 L sur 110 000 L') >= 0);
  });
  cas('la facture de la livraison du 10/12 ne confirme que cette ligne (jamais une autre ligne, jamais le tarif)', () => {
    const s = scene({ bareme: true, facture: CLES.map(idDec) });
    CLES.forEach((c) => { const t = trois(s, c), conf = unites(t.oracle); assert.ok(conf > 0, c); if (c !== 'gnr') assert.strictEqual(conf, { go: 10000, sp95: 8000 }[c], c + ' : les litres de la livraison du 10/12 seulement'); });
  });
  cas('une facture sur une AUTRE ligne ne confirme rien', () => {
    const s = scene({ bareme: true, facture: ['rec-go-autre-ligne'] });
    CLES.forEach((c) => { const t = trois(s, c); assert.strictEqual(unites(t.oracle), 0, c); assert.strictEqual(t.synt.confirmationCout.litresConfirmes, 0, c); });
  });
  cas('(a) une cause de QUANTITÉ (ventes manquantes) rend le mois estimé SANS effacer la confirmation : état conservé, cause dite à part, part confirmée égale à celle du mois sans cause', () => {
    const s = scene({ bareme: true, facture: CLES.map(idNov) }), s2 = scene({ bareme: true, facture: CLES.map(idNov), joursManquants: true });
    CLES.forEach((c) => {
      const avant = trois(s, c), t = trois(s2, c);
      assert.strictEqual(t.synt.etat, 'estime', c + ' : le mois reste estimé'); assert.ok(t.synt.causesQuantite.indexOf('ventes_manquantes') >= 0, c + ' : cause de quantité à part');
      assert.ok(t.synt.libellesCauses.indexOf(C.LIBELLES_CAUSES.ventes_manquantes) >= 0, c + ' : libellé conservé');
      assert.ok(t.ecranCauses === undefined);
      assert.ok(egalFr(t.a.litresConfirmes, avant.a.litresConfirmes), c + ' : la part confirmée ne bouge pas');
      assert.ok(unites(t.a.litresConfirmes) > 0, c + ' : pas zéro');
      assert.ok(t.r.parCarburant[c].causesQuantite.indexOf('ventes_manquantes') >= 0, c + ' : info.causesQuantite');
      assert.strictEqual(t.r.analyse.etats.totalEstime, true, c + ' : Marge estimée conservée');
    });
  });
  cas('(c) chaîne interrompue (relevé du 1er novembre absent) : la couche du stock du 1er repart du relevé au tarif du mois précédent, NON confirmée, même si la livraison du 30/11 est facturée', () => {
    const s = scene({ bareme: true, facture: CLES.map(idNov), sansReleveNov: true });
    CLES.forEach((c) => {
      const l = ligneDec(s, c), syn = l.resultat.synthese;
      assert.ok(syn.causesOrigineCout.indexOf('chaine_interrompue') >= 0, c + ' : chaîne interrompue'); assert.strictEqual(syn.confirmationCout.litresConfirmes, 0, c + ' : rien de confirmé');
      assert.strictEqual(unites(ecran(s).analyse.parCarburant[c].per.litresConfirmes), 0, c + ' écran');
    });
  });
  cas('stock de départ incohérent : ce carburant seul est non calculable au mois du point zéro, motif nommé ; la reprise qui suit n\'est PAS confirmée', () => {
    const s = scene({ bareme: true, facture: CLES.map(idNov), incoherent: 'go' });
    const calc = I.calculer(s.inst), oct = calc.lignes.find((l) => l.mois === '2026-10' && l.carburant === 'go');
    assert.strictEqual(oct.resultat.statut, 'non_calculable'); assert.strictEqual(oct.resultat.motif, 'stock_depart_incoherent');
    assert.strictEqual(calc.lignes.find((l) => l.mois === '2026-10' && l.carburant === 'sp95').resultat.statut, 'ok', 'les autres carburants ne sont pas touchés');
    const dec = calc.lignes.find((l) => l.mois === '2026-12' && l.carburant === 'go').resultat.synthese;
    assert.strictEqual(dec.confirmationCout.litresConfirmes, 0, 'aucune confirmation héritée à travers un stock de départ incohérent');
  });
  cas('(e) au prix moyen pondéré (GNR) : la confirmation est la part des litres du stock venue de couches confirmées, arithmétique exacte', () => {
    const P = (x) => OR.decimal(x);
    // stock du 1er : 8 000 L sans facture (part 0) ; livraison du 03/12 de 15 000 L facturée ; vente du 10/12 de 17 000 L
    const run = (releve) => C.coutDesVentesDuMois({ carburant: 'gnr', mois: '2026-12', methode: C.METHODES_COUT_CARBURANT.gnr, couchesAttendues: [{ litres: 2000, cout: 1.0, partConfirmee: 0 }, { litres: 6000, cout: 1.1, partConfirmee: 0 }],
      releveDu1er: { litres: releve, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'd1' }],
      ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 17000, position: 'apres' }], tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, tracesLignes: { d1: 'facture' } });
    const a = run(8000), c = run(8300);
    const attendu = (stock) => OR.fois(P(17000), OR.sur(P(15000), OR.plus(P(stock), P(15000))));   // 17 000 x 15 000 / (stock + 15 000)
    assert.ok(egalFr(enFr(a.ventes[0].exact.litresConfirmes), attendu(8000)), 'niveau mesuré 8 000');
    assert.ok(egalFr(enFr(c.ventes[0].exact.litresConfirmes), attendu(8300)), 'niveau mesuré 8 300 (écart de jauge) : le stock de départ pèse autrement, la part facturée est la même');
    assert.strictEqual(c.synthese.etat, 'estime'); assert.deepStrictEqual(c.synthese.causesQuantite, ['ecart_jaugeage']); assert.ok(c.synthese.confirmationCout.litresConfirmes > 0);
    // couche de fin de mois : la part est transmise au mois suivant
    assert.ok(c.couchesFin.length === 1 && c.couchesFin[0].partConfirmee.n > 0n, 'la part confirmée passe au mois suivant');
  });
  cas('l\'agrégat de l\'écran : seuls les litres venus de couches confirmées sont confirmés, le prix de vente estimé les annule, jamais plus que les litres vendus', () => {
    const fr = (x) => new MG.Fr(BigInt(x)), iv = (o) => Object.assign({ litres: 100, prixVente: 150000, coutExact: fr(10000000) }, o);
    const a = MG.agregerExact([iv({ coutEstime: true, litresConfirmesCout: 60 }), iv({ coutEstime: true, prixEstime: true, litresConfirmesCout: 100 }), iv({ litresConfirmesCout: 500 })]);
    assert.strictEqual(Number(a.litresConfirmes), 160, 'confirmés : 60, 0 (prix estimé), 100 (plafonné aux litres vendus)'); assert.strictEqual(a.estimee, true);
    const b = MG.agregerExact([iv({ coutEstime: true })]); assert.strictEqual(Number(b.litresConfirmes), 0, 'sans donnée d\'origine : règle d\'avant (estimé = non confirmé)');
  });
  cas('la fusion de couches voisines de même coût garde leur origine : deux livraisons au même coût, une facturée et une non, restent deux couches', () => {
    const r = C.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: C.METHODES_COUT_CARBURANT.go, couchesAttendues: [{ litres: 1000, cout: 1.0, partConfirmee: 1 }], releveDu1er: { litres: 1000, date: '2026-12-01', dateMesure: '2026-12-01' },
      livraisons: [{ date: '2026-12-03', litres: 5000, cout: 1.2, ligneId: 'd1' }, { date: '2026-12-04', litres: 5000, cout: 1.2, ligneId: 'd2' }], ventes: [], tarifDuMois: { prix: 1.2, sourceType: 'bareme' }, tracesLignes: { d1: 'facture' } });
    assert.deepStrictEqual(r.couchesFin.map((c) => [c.litres.nombre(), unites(c.partConfirmee)]), [[1000, 1], [5000, 1], [5000, 0]]);
  });
  // ---------- le cas C du brief, sur les trois carburants ----------
  const prix = { go: [1.0, 1.1, 1.2], sp95: [1.05, 1.15, 1.25], gnr: [1.0, 1.1, 1.2] };
  CLES.forEach((cle) => cas('(a) cas C, ' + cle.toUpperCase() + ' : stock du 1er 2 000 L et 6 000 L sans facture, livraison du 03/12 de 15 000 L facturée, vente du 10/12 de 17 000 L, relevé +300 L : écart de jauge, mois estimé, les litres facturés restent confirmés', () => {
    const [p0, p1, p2] = prix[cle];
    const run = (releve) => C.coutDesVentesDuMois({ carburant: cle, mois: '2026-12', methode: C.METHODES_COUT_CARBURANT[cle], couchesAttendues: [{ litres: 2000, cout: p0, partConfirmee: 0 }, { litres: 6000, cout: p1, partConfirmee: 0 }],
      releveDu1er: { litres: releve, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: p2, ligneId: 'd1' }],
      ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 17000, position: 'apres' }], tarifDuMois: { prix: p2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, tracesLignes: { d1: 'facture' } });
    const a = run(8000), c = run(8300), ca = MG.coutsParVente({ lignes: [{ mois: '2026-12', carburant: cle, resultat: a }] }, cle).parVente.v, cc = MG.coutsParVente({ lignes: [{ mois: '2026-12', carburant: cle, resultat: c }] }, cle).parVente.v;
    assert.strictEqual(a.synthese.etat, 'calcule'); assert.strictEqual(c.synthese.etat, 'estime'); assert.deepStrictEqual(c.synthese.causesQuantite, ['ecart_jaugeage']); assert.deepStrictEqual(c.synthese.causesOrigineCout, []);
    assert.strictEqual(c.synthese.libellesCauses[0], 'Marge estimée : écart de jauge d\'origine inconnue', 'libellé conservé');
    assert.strictEqual(cc.estime, true, 'la vente reste estimée (mention)'); assert.deepStrictEqual(cc.causesQuantite, ['ecart_jaugeage']);
    // la part confirmée passe par l'agrégat de l'écran : 17 000 L vendus
    const iv = (x, cf) => ({ litres: 17000, prixVente: 150000, coutExact: x.coutExact, coutEstime: x.estime, litresConfirmesCout: cf });
    const ag = MG.agregerExact([iv(cc, cc.litresConfirmes)]);
    const attendu = cle === 'gnr' ? OR.fois(OR.decimal(17000), OR.sur(OR.decimal(15000), OR.decimal(23300))) : OR.decimal(9000);
    assert.ok(egalFr(ag.litresConfirmes, attendu), cle + ' : part confirmée ' + ag.litresConfirmes.n + '/' + ag.litresConfirmes.d + ' attendu ' + attendu.n + '/' + attendu.d);
    assert.ok(ag.litresConfirmes > 0 && ag.estimee, cle + ' : confirmée ET estimée');
  }));
  return CAS;
}
function executer(mod) { const e = []; jeu(mod).forEach(([nom, f]) => { try { f(); } catch (x) { e.push(nom + ' : ' + String(x.message).split('\n')[0]); } }); return e; }

const e0 = executer(monter());
assert.deepStrictEqual(e0, [], e0.join('\n'));
const CAS_NOMS = jeu(monter()).map((x) => x[0]); CAS_NOMS.forEach((n) => console.log('OK ' + n));

const MUTANTS = [
  ['une cause de quantité efface la confirmation (l\'agrégat retombe sur la règle d\'avant)', 'marge', "if (i.litresConfirmesCout !== undefined && i.litresConfirmesCout !== null) {", "if (false) {"],
  ['la part confirmée de la vente n\'est pas transmise à l\'écran', 'marge', "if (c && c.litresConfirmes) iv.litresConfirmesCout = c.litresConfirmes;", ""],
  ['le moteur ne transmet pas les litres confirmés', 'marge', "litresConfirmes: confirmes };", "litresConfirmes: null };"],
  ['le prix de vente estimé n\'annule plus la confirmation', 'marge', "if (!estimePrix) { const c = litresExacts(i.litresConfirmesCout);", "if (true) { const c = litresExacts(i.litresConfirmesCout);"],
  ['l\'héritage passe une chaîne interrompue (la couche de reprise est confirmée)', 'couches', "cas: 'chaine_interrompue:' + e.chaineInterrompue.mois, origine: 'stock_du_1er', ligneId: null, partConfirmee: ZERO }];", "cas: 'chaine_interrompue:' + e.chaineInterrompue.mois, origine: 'stock_du_1er', ligneId: null, partConfirmee: UN }];"],
  ['une ligne au tarif d\'une lettre, sans facture, est comptée confirmée', 'couches', "confirmee: !estNul(l.cout) && !!l.ligneId && traces[l.ligneId] === 'facture', position", "confirmee: !estNul(l.cout) && ((!!l.ligneId && traces[l.ligneId] === 'facture') || (!!tarif && sourceDuTarif(tarif).code === 'gros_maximal_lettre')), position"],
  ['la lettre du fournisseur ne rend plus le mois estimé', 'couches', "'saisie_non_etablie', 'gros_maximal_lettre'];", "'saisie_non_etablie'];"],
  ['un barème confirme (toute livraison est confirmée)', 'couches', "&& !!l.ligneId && traces[l.ligneId] === 'facture', position", "&& (!!tarif || (!!l.ligneId && traces[l.ligneId] === 'facture')), position"],
  ['un tarif sans trace ni lettre confirme, un barème aussi, mais la facture ne compte plus', 'couches', "&& !!l.ligneId && traces[l.ligneId] === 'facture', position", "&& !!l.ligneId && traces[l.ligneId] === 'x', position"],
  ['la facture d\'une autre ligne confirme', 'couches', "&& !!l.ligneId && traces[l.ligneId] === 'facture', position", "&& Object.keys(traces).some((k) => traces[k] === 'facture'), position"],
  ['la couche de fin de mois perd son origine (tout redevient non confirmé)', 'couches', "cas: c.cas || null, partConfirmee: partDe(c) }));", "cas: c.cas || null, partConfirmee: ZERO }));"],
  ['la couche de fin de mois devient confirmée (l\'héritage confirme tout)', 'couches', "cas: c.cas || null, partConfirmee: partDe(c) }));", "cas: c.cas || null, partConfirmee: UN }));"],
  ['la fusion de couches voisines ignore leur origine', 'couches', " && l.partConfirmee.egal(partDe(c))) { l.litres", ") { l.litres"],
  ['GNR : la livraison facturée n\'entre pas dans la part confirmée du stock', 'couches', "confirmesApres = confirmesAvant.plus(l.confirmee ? l.litres : ZERO);", "confirmesApres = confirmesAvant.plus(ZERO);"],
  ['GNR : la part confirmée du stock de départ est oubliée', 'couches', "const chaine = chaineGnr(ctxGnr, depart, coutInit, partInit);", "const chaine = chaineGnr(ctxGnr, depart, coutInit, UN);"],
  ['GNR : la part de fin de mois n\'est pas transmise', 'couches', "partConfirmee: partFinalePmp }];\n    couchesFinEnr", "partConfirmee: UN }];\n    couchesFinEnr"],
  ['le stock de départ incohérent n\'est plus refusé', 'couches', "if (e.stockDepartIncoherent) return refus('stock_depart_incoherent');", ""],
  ['une cause de quantité est rangée parmi les causes d\'origine', 'couches', "const causesQuantite = causesListe.filter((c) => CAUSES_QUANTITE.indexOf(c) >= 0), causesOrigineCout = causesListe.filter((c) => CAUSES_QUANTITE.indexOf(c) < 0);", "const causesQuantite = [], causesOrigineCout = causesListe;"],
  ['l\'outil n\'écrit plus la part confirmée', 'outil', "confirmation: s.confirmationCout ?", "confirmation: false ?"],
  ['l\'outil mêle les causes de quantité aux autres', 'outil', "causesQuantite: (s.causesQuantite || []).length ?", "causesQuantite: false ?"],
  ['les causes de quantité ne sont pas transmises à l\'écran', 'marge', "info.causesQuantite = Array.from(causesQte).sort();", "info.causesQuantite = [];"],
];
const survivants = [];
MUTANTS.forEach(([nom, f, avant, apres]) => {
  const n = SRC[f].split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  let tue; try { tue = executer(monter({ [f]: SRC[f].replace(avant, apres) })).length > 0; } catch (err) { tue = true; }
  if (!tue) survivants.push(nom);
});
assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' | '));
console.log('OK ' + CAS_NOMS.length + ' épreuves, ' + MUTANTS.length + ' mutants tués');
