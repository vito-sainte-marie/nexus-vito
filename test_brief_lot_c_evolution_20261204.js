// Lot C du Brief v4 (fiche #392 § 11.7 et § 18.3 ; GO du gérant 04/12/2026, décision Q15) : trois petits graphiques sur 40 jours,
// direction sur 6 mois en indice base 100. Vrais modules (NexusTempo, NexusMargeOfficielle), données fictives, aucun réseau.
// Les mutants réécrivent la source du module et doivent faire rougir au moins une épreuve.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let echecs = 0, ok = 0;
const lireDisque = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const t = (nom, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('  ok   ' + nom); }, e => { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); });

function monter(lire) {
  const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
  g.nexusJourDansFuseau = () => EXCLU; // nexus-auth.js : le jour de la station (fixé pour l'épreuve)
  ['nexus-tempo.js', 'nexus-marge-officielle.js', 'nexus-brief-evolution.js'].forEach(f => vm.runInContext(lire(f), g, { filename: f }));
  return g;
}
const EXCLU = '2026-12-04';
const lignesMarge = (taux, jc, jm) => ({ lignes: [
  { dimension: '@station', indicateur: 'marge_estimee_pmp', valeur: 100, etat: 'mesure' }, { dimension: '@station', indicateur: 'ca_commercial_ht', valeur: 300, etat: 'mesure' },
  { dimension: '@station', indicateur: 'taux_marge', valeur: taux, etat: 'mesure' }, { dimension: '@station', indicateur: 'jours_couverts', valeur: jc, etat: 'mesure' },
  { dimension: '@station', indicateur: 'jours_du_mois', valeur: jm, etat: 'mesure' }] });

function epreuves(lire, nom) {
  const g = monter(lire), E = g.NexusBriefEvolution, T = g.NexusTempo, M = g.NexusMargeOfficielle;
  const jours = (sauf, base) => { const r = []; for (let i = 1; i <= 200; i++) if (!sauf.includes(i)) r.push({ date: E.decaler(EXCLU, -i), valeur: (base || 1000) + i }); return r; };
  const L = [];
  const p = (n, f) => L.push(t(nom + n, f));

  p('40 jours : du 25/10 au 03/12, le jour en cours (04/12) est exclu, 40 points', () => {
    const s = E.serieQuotidienne('litres', jours([]), EXCLU);
    assert.strictEqual(s.points.length, 40); assert.strictEqual(s.debut, '2026-10-25'); assert.strictEqual(s.fin, '2026-12-03');
    assert.ok(!s.points.some(x => x.date === EXCLU), 'le jour en cours ne figure pas');
  });
  p('40 jours : les jours sans donnée sont des trous (null), jamais zéro ni interpolation', () => {
    const s = E.serieQuotidienne('litres', jours([3, 4, 10]), EXCLU);
    assert.strictEqual(s.nbMesures, 37);
    assert.deepStrictEqual(Array.from(s.points).filter(x => x.valeur === null).map(x => x.date), ['2026-11-24', '2026-11-30', '2026-12-01']);
    assert.ok(s.points.every(x => x.valeur === null || x.valeur > 0));
    assert.strictEqual(s.min, 1001); assert.strictEqual(s.max, 1040);
  });
  p('40 jours : aucune donnée = « non mesuré », jamais une courbe à zéro', () => {
    const s = E.serieQuotidienne('fdj', [], EXCLU);
    assert.strictEqual(s.etat, 'non_mesure'); assert.strictEqual(s.min, null);
    assert.ok(/Non mesuré/.test(E.svgCourbe(s)) && !/<polyline/.test(E.svgCourbe(s)));
  });
  p('trois graphiques seulement (litres, boutique, FDJ) : aucune marge dans les courbes sur 40 jours', () => {
    const q = E.seriesQuotidiennes({ litres: jours([]), boutique: jours([]), fdj: jours([]) }, EXCLU);
    assert.deepStrictEqual(Array.from(q).map(s => s.grandeur), ['litres', 'boutique', 'fdj']);
    assert.ok(!/marge/i.test(E.rendre({ litres: jours([]), boutique: jours([]), fdj: jours([]), marge: [] }, EXCLU, T).split('evo-carte-mois')[0]), 'pas de marge avant le graphique mensuel');
  });
  p('rendu 40 jours : trou = trait coupé, axe des dates (début, milieu, fin), échelle et unité, tableau à la demande', () => {
    const q = E.seriesQuotidiennes({ litres: jours([5, 6, 20]), boutique: [], fdj: [] }, EXCLU)[0];
    const h = E.carteQuotidienne(q);
    assert.strictEqual((h.match(/<polyline/g) || []).length, 3, 'trois traits : deux trous, donc trois séries de jours consécutifs');
    assert.ok(/<span>25\/10<\/span><span>14\/11<\/span><span>03\/12<\/span>/.test(h), 'dates de début, du milieu et de fin');
    assert.ok(/max [\d\s\u00a0\u202f]+ L/.test(h) && /min [\d\s\u00a0\u202f]+ L/.test(h) && /litres par jour/.test(h), 'échelle propre à la grandeur, avec son unité');
    assert.ok(/<details class="evo-tableau"><summary>Tableau des valeurs<\/summary>/.test(h) && (h.match(/<tr>/g) || []).length === 41, 'tableau des 40 jours à la demande');
    assert.ok(/non mesuré/.test(h), 'le trou se lit aussi dans le tableau');
    assert.ok(/role="img" aria-label="[^"]*sans mesure/.test(h), 'alternative texte du graphique');
  });
  p('jour complet boutique : quarts 1 et 2 avec vente_boutique renseignée (même exigence que le litrage)', () => {
    const rows = [{ date: '2026-12-01', quart: 1, vente_boutique: 500 }, { date: '2026-12-01', quart: 2, vente_boutique: 300 },
      { date: '2026-12-02', quart: 1, vente_boutique: 500 }, { date: '2026-12-03', quart: 1, vente_boutique: 100 }, { date: '2026-12-03', quart: 2, vente_boutique: null }];
    assert.deepStrictEqual(Array.from(T.joursBoutiqueCompletsAudits(rows)).map(j => j.date + ':' + j.valeur), ['2026-12-01:800']);
  });
  const mensuel = () => E.mensuel(T, {
    litres: jours([]), fdj: jours([], 5000).filter(j => j.date >= '2026-09-01'),
    marge: M.serieMensuelle([{ mois: '2026-12', data: lignesMarge(40, 3, 31) }, { mois: '2026-11', data: lignesMarge(45.7, 30, 30) }, { mois: '2026-10', data: null }, { mois: '2026-09', data: lignesMarge(44, 30, 30) }]),
  }, EXCLU, 6);
  p('6 mois civils, le mois en cours compris, du plus ancien au plus récent', () => {
    assert.deepStrictEqual(Array.from(mensuel().cles), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  });
  p('indice base 100 sur le premier mois disponible de CHAQUE série, dit dans la légende', () => {
    const m = mensuel();
    const par = id => m.series.find(s => s.id === id);
    assert.strictEqual(par('litres').base, '2026-07'); assert.strictEqual(par('fdj').base, '2026-09'); assert.strictEqual(par('marge').base, '2026-09');
    assert.strictEqual(Math.round(par('fdj').mois.find(x => x.cle === '2026-09').indice), 100);
    assert.strictEqual(par('marge').mois.find(x => x.cle === '2026-09').indice, 100);
    assert.ok(/litres piste : juillet 2026/.test(E.carteMensuelle(m)) && /marge boutique : septembre 2026/.test(E.carteMensuelle(m)));
    // Retouche U3 (Guardian 7415798743) : le sigle s'écrit « CA FDJ » dans la phrase d'indice aussi.
    assert.ok(/CA FDJ : septembre 2026/.test(E.carteMensuelle(m)) && !/ca fdj/.test(E.carteMensuelle(m)));
  });
  p('mois sans résultat : barre absente, « non mesuré » au tableau, aucune interpolation', () => {
    const m = mensuel(); const marge = m.series.find(s => s.id === 'marge');
    const oct = marge.mois.find(x => x.cle === '2026-10');
    assert.strictEqual(oct.etat, 'non_mesure'); assert.strictEqual(oct.indice, null); assert.strictEqual(oct.valeur, null);
    const h = E.carteMensuelle(m);
    assert.ok(/<td>non mesuré<\/td>/.test(h));
    assert.strictEqual((E.svgBarresIndice(m).match(/class="evo-barre evo-marge/g) || []).length, 3, 'une barre par mois mesuré (sept., nov., déc.)');
  });
  p('mois partiel dit « partiel, N jours sur M » (marge officielle et jours complets), jamais présenté comme un mois entier', () => {
    const h = E.carteMensuelle(mensuel());
    assert.ok(/40,0 % \(partiel, 3 jours sur 31\)/.test(h), 'marge du mois en cours : 3 jours sur 31');
    assert.ok(/evo-partiel/.test(E.svgBarresIndice(mensuel())), 'la barre d\'un mois partiel est marquée');
  });
  p('le tableau donne la valeur réelle, l\'unité et le nombre de jours', () => {
    const h = E.carteMensuelle(mensuel());
    assert.ok(/L\/jour/.test(h) && /€\/jour/.test(h) && /taux de marge/.test(h));
    assert.ok(/45,7 %/.test(h), 'la marge affichée est exactement le taux officiel');
    assert.ok(/ L · 31 jours/.test(h), 'nombre de jours à côté de la valeur');
  });
  p('moins de 4 jours dans un mois (règle de Tempo) : « insuffisant », jamais une moyenne présentée comme fiable', () => {
    const m = E.mensuel(T, { litres: jours([]).filter(j => j.date >= '2026-12-01' || j.date < '2026-12-01'), fdj: [], marge: [] }, EXCLU, 6);
    const dec = m.series.find(s => s.id === 'litres').mois.find(x => x.cle === '2026-12');
    assert.strictEqual(dec.etat, 'insuffisant'); assert.strictEqual(dec.indice, null);
  });
  p('mois en cours sans barre : la carte le dit (retouche U3), jamais une colonne vide sans explication', () => {
    const troisJours = ['2026-12-01', '2026-12-02', '2026-12-03'].map((date, i) => ({ date, valeur: 1000 + i }));
    const m = E.mensuel(T, { litres: troisJours, fdj: troisJours, marge: [] }, EXCLU, 6);
    const h = E.carteMensuelle(m);
    assert.ok(/décembre 2026 : mois en cours, trop peu de jours complets pour une moyenne \(litres piste : 3 jours complets ; CA FDJ : 3 jours complets\)/i.test(h), 'note du mois en cours');
    assert.ok(/Aucune barre n'est tracée/.test(h));
    const huit = Array.from({ length: 8 }, (_, i) => ({ date: '2026-12-0' + (i + 1), valeur: 1000 + i }));
    const plein = E.mensuel(T, { litres: huit, fdj: huit, marge: [] }, '2026-12-09', 6);
    assert.ok(!/mois en cours, trop peu/.test(E.carteMensuelle(plein)), 'pas de note quand le mois en cours est mesuré');
  });
  p('marge : lue sur les résultats officiels mensuels, aucun second calcul (resumerMargeParPeriode n\'existe pas)', () => {
    const src = lire('nexus-brief-evolution.js').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/resumerMargeParPeriode|resumerMargeImport|from\('products'\)/.test(src + lire('nexus-tempo.js').replace(/^\s*\/\/.*$/gm, '').replace(/resumerMargeImport/g, '')), 'aucune marge recalculée depuis products');
    assert.ok(/chargerSerie/.test(src) && /resultats_lire_courant/.test(lire('nexus-marge-officielle.js')));
    const serie = M.serieMensuelle([{ mois: '2026-11', data: lignesMarge(45.7, 30, 30) }]);
    assert.strictEqual(serie[0].taux, M.taux(M.carteBoutiqueOfficielle([{ mois: '2026-11', data: lignesMarge(45.7, 30, 30) }])), 'même voix que la carte Marge');
  });
  p('lecture : six mois, un appel resultats_lire_courant par mois (moteur produits), une lecture en échec = non mesuré', async () => {
    const appels = [];
    const client = {
      rpc: (nomRpc, args) => { appels.push(nomRpc + ':' + args.p_moteur + ':' + args.p_periode); return args.p_periode === '2026-10' ? Promise.reject(new Error('panne')) : Promise.resolve({ data: lignesMarge(44, 30, 30), error: null }); },
      from: () => { throw new Error('non appelé ici'); },
    };
    const serie = await M.chargerSerie(client, { nbMois: 6, fin: '2026-12-04' });
    assert.strictEqual(appels.length, 6); assert.ok(appels.every(a => /^resultats_lire_courant:produits:\d{4}-\d{2}$/.test(a)));
    assert.strictEqual(serie.length, 6); assert.strictEqual(serie.find(x => x.mois === '2026-10').taux, null);
  });
  p('lecture : une erreur de lecture audits ou FDJ donne des séries vides (non mesurées), jamais zéro', async () => {
    const q = res => ({ select: () => q(res), eq: () => q(res), gte: () => q(res), lte: () => q(res), order: () => q(res), range: () => Promise.resolve(res) });
    const client = { from: nomT => q(nomT === 'audits_caisse' ? { data: null, error: { message: 'x' } } : { data: [], error: null }), rpc: () => Promise.resolve({ data: lignesMarge(44, 30, 30), error: null }) };
    const d = await E.charger(client, 'site-fictif', 'America/Martinique', T, M);
    assert.strictEqual(d.erreurs.audits, true); assert.deepStrictEqual(Array.from(d.litres), []); assert.deepStrictEqual(Array.from(d.boutique), []);
  });
  return Promise.all(L);
}

const mutants = [
  ['trous comblés par zéro', s => s.replace("points.push({ date, valeur: parDate.has(date) ? parDate.get(date) : null });", "points.push({ date, valeur: parDate.has(date) ? parDate.get(date) : 0 });")],
  ['jour en cours inclus', s => s.replace("const fin = decaler(exclu, -1), debut = decaler(exclu, -NB_JOURS);", "const fin = exclu, debut = decaler(exclu, -NB_JOURS + 1);")],
  ['trous reliés (interpolation)', s => s.replace("if (p.valeur === null) { if (courant.length) traits.push(courant); courant = []; } else courant.push", "if (p.valeur === null) { /* relié */ } else courant.push")],
  ['indice base 100 sur le dernier mois', s => s.replace("const base = s.mois.find(m => m.valeur !== null && m.valeur > 0) || null;", "const base = s.mois.slice().reverse().find(m => m.valeur !== null && m.valeur > 0) || null;")],
  ['mois partiel présenté comme entier', s => s.replace("return v + (m.etat === 'partiel' ? ` (partiel, ${m.nbJours} jours sur ${m.joursDuMois})` : jours);", "return v + jours;")],
  ['mois sans résultat de marge interpolé', s => s.replace("if (!x || x.taux === null || x.taux === undefined) return { cle, etat: 'non_mesure', valeur: null, nbJours: null, joursDuMois: m };", "if (!x || x.taux === null || x.taux === undefined) return { cle, etat: 'mesure', valeur: 0.4, nbJours: 30, joursDuMois: m };")],
  ['moyenne d\'un mois à moins de 4 jours présentée comme fiable', s => s.replace("if (r.etat === 'insuffisant') return { cle, etat: 'insuffisant', valeur: null, nbJours: r.jours, joursDuMois: m };", "if (r.etat === 'insuffisant') return { cle, etat: 'mesure', valeur: r.moyenne, nbJours: r.jours, joursDuMois: m };")],
  ['marge dans les courbes sur 40 jours', s => s.replace("return [serieQuotidienne('litres', donnees.litres, exclu), serieQuotidienne('boutique', donnees.boutique, exclu), serieQuotidienne('fdj', donnees.fdj, exclu)];", "return [serieQuotidienne('litres', donnees.litres, exclu), serieQuotidienne('boutique', donnees.boutique, exclu), serieQuotidienne('fdj', donnees.fdj, exclu), { ...serieQuotidienne('fdj', [], exclu), titre: 'Marge' }];")],
  ['mois en cours sans explication', s => s.replace('${noteMoisEnCours(men)}', '')],
  ['axe des dates sans milieu', s => s.replace('<span>${jj(s.milieu)}</span>', '')],
];

(async () => {
  await epreuves(lireDisque, '');
  for (const [nom, fab] of mutants) {
    const src = lireDisque('nexus-brief-evolution.js');
    const mute = fab(src);
    assert.notStrictEqual(mute, src, 'mutant « ' + nom + ' » sans effet sur la source');
    const lireMute = f => f === 'nexus-brief-evolution.js' ? mute : lireDisque(f);
    const sauve = [echecs, ok]; const log = console.log; console.log = () => {};
    let rouge = false;
    try { await epreuves(lireMute, ''); rouge = echecs > sauve[0]; } catch (e) { rouge = true; }
    console.log = log; echecs = sauve[0]; ok = sauve[1]; process.exitCode = echecs ? 1 : 0;
    await t('mutant rougit : ' + nom, () => assert.ok(rouge, 'aucune épreuve n\'a rougi'));
  }
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est vert (' + ok + ' épreuves)');
})();
