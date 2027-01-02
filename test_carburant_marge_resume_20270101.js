'use strict';
// MARGE-STOCK-CARBURANT (lot 3c, décision 8 du gérant, 01/01/2027) : la ligne « Effet des changements de tarif sur la marge » du Brief et du Rapport PDF.
//  - le résumé (nexus-carburant-marge-resume.js) lit comme la carte Marge : rôle vérifié AVANT toute lecture, session du compte, aucune formule ; montant = effetTarif d'analyserMarge (le même que la carte) ;
//  - « Indisponible » (jamais 0 €, jamais un silence) si refus de rôle, lecture échouée, effet non calculable, marge indisponible ;
//  - l'affichage (ligneEffetTarifResume) écrit montant signé arrondi UNE fois, période, « Marge partielle » et « Marge estimée » comme la carte.
// Valeurs FICTIVES. UN MUTANT PAR RÈGLE.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();
const SRC_R = O.lire('nexus-carburant-marge-resume.js');
const fen = {}; const MG = O.chargerModule(O.SRC.noyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
const A0 = O.chargerModule(O.SRC.affichage, fen);
const I = require('./nexus-carburant-cout-instantane.js'), CH = require('./nexus-carburant-cout-chargement.js');
const COMPTE = { id: 'm1', role: 'manager', site_id: 'station-a-fictive', consultation_externe: false };
function charger(src) { const m = { exports: {} }; new Function('module', 'window', 'globalThis', src)(m, {}, {}); return m.exports; }
function deps(surcharge, journal) {
  const e = O.entreesRecette(M, Q, surcharge || {});
  return { CH: Object.assign({}, CH, { chargerInstantane: async (...a) => { journal && journal.push('instantane'); assert.ok(a[2].compte && a[2].compte.role === 'manager', 'le compte est transmis au chargeur'); return { instantane: e.instantane, erreurs: [], tronque: false }; } }),
    MD: { chargerDonneesMarge: async () => { journal && journal.push('donnees'); return { quarts: e.quarts, tarifs: e.tarifs, quartsAttendus: e.quartsAttendus, erreurs: [], tronque: false }; } }, MG, I, M, Q };
}
const opts = (d, c) => ({ compte: c === undefined ? COMPTE : c, aujourdhui: '2026-12-29', deps: d });
function epreuves(R, A) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('le montant est celui de la carte : effetTarif d\'analyserMarge, période et état de la carte', async () => {
    const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps())); const carte = MG.analyserMarge(O.entreesRecette(M, Q));
    assert.strictEqual(r.disponible, true); assert.strictEqual(String(r.marge.n) + '/' + String(r.marge.d), String(carte.effetTarif.marge.n) + '/' + String(carte.effetTarif.marge.d));
    assert.deepStrictEqual(r.periode.debut, carte.fenetre.debut); assert.strictEqual(r.partiel, false); assert.strictEqual(r.estime, !!carte.analyse.etats.totalEstime);
    const l = A.ligneEffetTarifResume(r); assert.ok(/^Effet des changements de tarif sur la marge : \+[\d\s\u00a0\u202f]+€ · Du 1er au /.test(l), l);
  });
  t('montant exact transmis (aucun arrondi avant l\'affichage) ; effet non calculable ou marge indisponible : « Indisponible », motif propre', async () => {
    const d = deps(); const frac = new MG.Fr(1n, 3n);   // un tiers de cent-millième : un arrondi précoce le perdrait
    d.MG = Object.assign({}, MG, { analyserMarge: (x) => { const r = MG.analyserMarge(x); return Object.assign({}, r, { effetTarif: Object.assign({}, r.effetTarif, { marge: r.effetTarif.marge.plus(frac) }) }); } });
    const base = MG.analyserMarge(O.entreesRecette(M, Q)).effetTarif.marge.plus(frac); const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(d)); assert.ok(r.marge.egal(base), 'montant exact');
    const d2 = deps(); d2.MG = Object.assign({}, MG, { analyserMarge: (x) => Object.assign({}, MG.analyserMarge(x), { effetTarif: { disponible: false, marge: null, parCarburant: {} } }) });
    const r2 = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(d2)); assert.strictEqual(r2.disponible, false); assert.strictEqual(r2.motif, 'effet_non_calculable'); assert.ok(r2.periode && A.ligneEffetTarifResume(r2).includes(': Indisponible ·'));
    const d3 = deps(); d3.MG = Object.assign({}, MG, { analyserMarge: (x) => Object.assign({}, MG.analyserMarge(x), { analyse: null }) });
    assert.strictEqual((await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(d3))).motif, 'marge_indisponible');
  });
  t('refus de rôle : « Indisponible », AUCUNE lecture, jamais 0 €', async () => {
    const j = []; for (const c of [null, { role: 'employe', site_id: 'station-a-fictive' }, { role: 'manager', site_id: 'autre-site' }, Object.assign({}, COMPTE, { consultation_externe: true })]) {
      const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps({}, j), c)); assert.strictEqual(r.disponible, false); assert.strictEqual(r.motif, 'lecture_non_autorisee');
      const l = A.ligneEffetTarifResume(r); assert.ok(l.includes(': Indisponible (lecture non autorisée pour ce compte)') && !/0\s?€/.test(l), l);
    } assert.deepStrictEqual(j, [], 'aucune lecture avant le verdict du rôle');
  });
  t('lecture échouée ou instantané absent : « Indisponible »', async () => {
    const d = deps(); d.MD = { chargerDonneesMarge: async () => ({ quarts: [], tarifs: {}, quartsAttendus: [], erreurs: ['quarts'], tronque: false }) };
    const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(d)); assert.strictEqual(r.disponible, false); assert.strictEqual(r.motif, 'lecture_echouee');
    const d2 = deps(); d2.CH = Object.assign({}, CH, { chargerInstantane: async () => ({ instantane: null, erreurs: ['x'], tronque: false }) }); assert.strictEqual((await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(d2))).motif, 'lecture_echouee');
    assert.ok(A.ligneEffetTarifResume(r).endsWith(': Indisponible'));
  });
  t('aucun jour exploitable (tous quarts absents) : « Indisponible », jamais 0 €', async () => {
    const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps({ quarts: O.quartsRecette().filter((x) => x.date < '2026-12-01') }))); assert.strictEqual(r.disponible, false); assert.notStrictEqual(r.motif, 'lecture_non_autorisee', 'refusé pour la bonne raison'); assert.ok(/Indisponible/.test(A.ligneEffetTarifResume(r))); assert.ok(!/0\s?€/.test(A.ligneEffetTarifResume(r)));
  });
  t('total partiel : « Marge partielle » écrit, comme la carte', async () => {
    const q = O.quartsRecette().filter((x) => !(x.date === '2026-12-10' && x.quart === '2')); const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps({ quarts: q })));
    assert.strictEqual(r.disponible, true, r.motif); assert.strictEqual(r.partiel, true); assert.ok(A.ligneEffetTarifResume(r).includes('Marge partielle'));
  });
  t('un carburant sans vente (GNR à zéro en décembre) ne rend pas l\'effet indisponible ; un carburant vendu non calculable est nommé et le total est « Marge partielle » (libellé PROPOSÉ)', async () => {
    const qs = O.quartsRecette(); qs.forEach((x) => { if (x.date >= '2026-12-01') x.litrage_gnr = 0; });
    const r = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps({ quarts: qs, instantane: O.instantaneRecette({}, { quarts: qs }) })));
    assert.strictEqual(r.disponible, true, r.motif); assert.strictEqual(JSON.stringify(r.nonCalculables), '[]'); assert.ok(!A.ligneEffetTarifResume(r).includes('Indisponible') && !A.ligneEffetTarifResume(r).includes('Marge partielle'), A.ligneEffetTarifResume(r));
    const i = O.instantaneRecette(); i.tarifs = i.tarifs.filter((x) => x.carburant !== 'go'); i.traces = i.traces.filter((x) => !String(x.tarif_id || '').startsWith('ta-go'));
    const r2 = await R.chargerResumeEffetTarif({}, 'station-a-fictive', opts(deps({ instantane: i })));
    assert.strictEqual(r2.disponible, true); assert.strictEqual(r2.partiel, true); assert.strictEqual(JSON.stringify(r2.nonCalculables), '["GO"]'); assert.ok(A.ligneEffetTarifResume(r2).includes('Marge partielle : GO non calculable'), A.ligneEffetTarifResume(r2));
  });
  t('jour inconnu ou modules absents : « Indisponible »', async () => {
    assert.strictEqual((await R.chargerResumeEffetTarif({}, 'station-a-fictive', { compte: COMPTE, deps: deps() })).motif, 'jour_inconnu');
    assert.strictEqual((await R.chargerResumeEffetTarif({}, 'station-a-fictive', { compte: COMPTE, aujourdhui: '2026-12-29', deps: { CH: null } })).motif, 'modules_absents');
  });
  t('affichage : signe moins, somme exacte arrondie une fois, état estimé', () => {
    const f = (n) => new MG.Fr(BigInt(n), 1n); const base = { disponible: true, periode: { libelle: 'du 1er au 15 déc. 2026' }, partiel: false, estime: false };
    assert.ok(A.ligneEffetTarifResume(Object.assign({}, base, { marge: f(-300000) })).includes(': −3 €'.replace(' €', '\u00a0€')) || A.ligneEffetTarifResume(Object.assign({}, base, { marge: f(-300000) })).replace(/\u00a0/g, ' ').includes(': −3 € · Du 1er'));
    assert.ok(A.ligneEffetTarifResume(Object.assign({}, base, { marge: f(150000), estime: true })).endsWith('Marge estimée'));
    assert.ok(!A.ligneEffetTarifResume(Object.assign({}, base, { marge: f(150000) })).includes('estimée'));
  });
  return L;
}
async function executer(R, Aff) { const e = []; for (const [n, f] of epreuves(R, Aff || A0)) { try { await f(); } catch (x) { e.push(n + ' : ' + String(x.message).replace(/\n/g, ' ').slice(0, 400)); } } return e; }
(async () => {
  const R0 = charger(SRC_R); const e0 = await executer(R0); assert.deepStrictEqual(e0, [], e0.join('\n')); epreuves(R0, A0).forEach(([n]) => console.log('OK ' + n));
  const MUT_R = [
    ['rôle non vérifié avant la lecture', "if (!CH.lectureAutorisee(opts.compte, siteId)) return { disponible: false, motif: 'lecture_non_autorisee' };", ""],
    ['compte non transmis au chargeur', "moteur: M, compte: opts.compte }", "moteur: M }"],
    ['effet non calculable affiché 0', "if (!r.analyse || !r.effetTarif || !r.effetTarif.disponible) return { disponible: false,", "if (!r.analyse || !r.effetTarif) return { disponible: false,"],
    ['marge indisponible affichée disponible', "if (!r.analyse || !r.effetTarif", "if (false && !r.effetTarif"],
    ['lecture échouée ignorée', "if (d.erreurs.length) {", "if (false) {"],
    ['état partiel perdu', "partiel: !!((r.partiel && r.partiel.actif) || r.effetTarif.partiel)", "partiel: false"],
    ['le partiel de l\'effet (carburant vendu non calculable) est perdu', " || r.effetTarif.partiel)", ")"],
    ['le carburant non calculable n\'est pas nommé', "(r.effetTarif.nonCalculables || []).map((x) => x.nom)", "[]"],
    ['montant recalculé (arrondi avant la somme)', "marge: r.effetTarif.marge,", "marge: new MG.Fr(BigInt(MG.arrondirEuros(r.effetTarif.marge)) * BigInt(MG.UNITE), 1n),"],
  ];
  const MUT_A = [
    ['indisponible écrit 0 €', "return 'Indisponible' + (refus", "return '0\\u00a0\\u20ac' + (refus"],
    ['refus non dit', " (lecture non autorisée pour ce compte)' : '')", " (lecture non autorisée pour ce compte)' : '').replace(/ \\(.*\\)/, '')"],
    ['partiel non dit', "(res.partiel ? ' \\u00b7 Marge partielle' + (res.nonCalculables", "(false ? ' \\u00b7 Marge partielle' + (res.nonCalculables"],
    ['carburant non calculable non nommé à l\'affichage', "(res.nonCalculables && res.nonCalculables.length ? ' : '", "(false ? ' : '"],
    ['estimé non dit', "(res.estime ? ' \\u00b7 Marge estimée' : '')", "''"],
  ];
  const surv = [];
  for (const [nom, a, b] of MUT_R) { const n = SRC_R.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif ' + n + ' fois'); let tue; try { const src = SRC_R.replace(a, b); const Rm = new Function('module', 'window', 'globalThis', 'MG', src.replace(/^'use strict';/, '')); const m = { exports: {} }; Rm(m, {}, {}, MG); tue = (await executer(m.exports)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); }
  for (const [nom, a, b] of MUT_A) { const n = O.SRC.affichage.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif ' + n + ' fois'); let tue; try { const A2 = O.chargerModule(O.SRC.affichage.replace(a, b), { NexusCarburantMarge: MG, NexusFormats: fen.NexusFormats }); tue = (await executer(R0, A2)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | ')); console.log('OK ' + (MUT_R.length + MUT_A.length) + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
