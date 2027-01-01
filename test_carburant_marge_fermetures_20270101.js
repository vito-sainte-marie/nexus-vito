'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : FERMETURE DÉCLARÉE (table station_fermetures, ligne non annulée : colonne annule_de) et jours EXCLUS avec leur motif.
// Décision du gérant du 01/01 : un jour de fermeture déclarée n'est PAS attendu (ni quart manquant, ni ventes manquantes, aucune caisse à zéro créée), dans l'écran ET dans l'outil (même module partagé) ;
// des ventes malgré la fermeture sont une CONTRADICTION transmise, jamais ignorée en silence ; la donnée porte les jours et quarts exclus et leur motif. Aucun libellé nouveau dans ce lot.
// Données FICTIVES (recette du dépôt, Station A fictive). Un mutant par règle.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

const F_MARGE = path.join(__dirname, 'nexus-carburant-marge.js'), F_INST = path.join(__dirname, 'nexus-carburant-cout-instantane.js'), F_CHARG = path.join(__dirname, 'nexus-carburant-cout-chargement.js');
const SRC = { marge: fs.readFileSync(F_MARGE, 'utf8'), inst: fs.readFileSync(F_INST, 'utf8'), charg: fs.readFileSync(F_CHARG, 'utf8') };
function charger(fichier, texte) { const m = new Module(fichier, module); m.filename = fichier; m.paths = Module._nodeModulePaths(path.dirname(fichier)); m._compile(texte, fichier); return m.exports; }
const FERME = [{ du: '2026-12-25', au: '2026-12-25', motif: 'ferie' }];
const CLES = ['go', 'sp95', 'gnr'];

// Décembre sans les quarts du 25 (station fermée : ni caisse, ni shift, ni relevé) ; `garder` remet les ventes du 25 (contradiction)
function scene(src, { fermetures, garder }) {
  const q = O.quartsRecette().filter((x) => garder || x.date !== '2026-12-25');
  const inst = O.instantaneRecette({}, { quarts: q }); if (fermetures) inst.fermetures = fermetures;
  const I = charger(F_INST, src.inst), MG = O.chargerModule(src.marge, {});
  const r = MG.analyserMarge(Object.assign(O.entreesRecette(M, Q, { quarts: q, instantane: inst }), { I }));
  return { r, inst, I, q };
}
// Le mois de décembre du GO tel que l'outil le calcule (même module partagé que l'écran)
const decembre = (I, inst, c) => I.calculer(inst).lignes.find((l) => l.mois === '2026-12' && l.carburant === c).resultat;

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : sans fermeture déclarée, un jour sans caisse reste un quart manquant (la situation de départ est bien le défaut)', (src) => {
  const { r, I, inst } = scene(src, { fermetures: null });
  CLES.forEach((c) => { assert.deepStrictEqual(r.parCarburant[c].jours.per.motifs, { quart_manquant: 1 }, c); assert.strictEqual(r.parCarburant[c].jours.per.total, 28); });
  // LOT 3 (décision 5) : ancien attendu « aucun carburant n'entre dans le total » ; nouvel attendu : les trois restent, le jour est exclu, le total est PARTIEL et non comparable.
  assert.deepStrictEqual(r.dansTotal, ['go', 'sp95', 'gnr'], 'le total reste affiché'); assert.strictEqual(r.partiel.actif, true); assert.strictEqual(r.comparable, false);
  assert.deepStrictEqual(r.partiel.jours.map((j) => j.date + '/' + j.motif + '/' + j.quarts.join()), ['2026-12-25/quart_manquant/1,2', '2026-12-25/quart_manquant/1,2', '2026-12-25/quart_manquant/1,2']);
  assert.deepStrictEqual(decembre(I, inst, 'go').synthese.ventesManquantes.jours, ['2026-12-25']);
  assert.deepStrictEqual(r.joursFermes, []); assert.deepStrictEqual(r.contradictions, []);
});
ep('2 : jour fermé : ni quart manquant, ni jour compté, ni ventes manquantes du coût ; le jour est PORTÉ avec son motif ; GO, SP95, GNR', (src) => {
  const { r, I, inst } = scene(src, { fermetures: FERME });
  CLES.forEach((c) => {
    const j = r.parCarburant[c].jours.per;
    assert.deepStrictEqual(j, { total: 27, exclus: 0, motifs: {} }, c + ' : 27 jours attendus, aucun exclu, aucun quart manquant');
    assert.deepStrictEqual(r.parCarburant[c].joursFermes, [{ date: '2026-12-25', cote: 'per', motif: 'fermeture_declaree', fermeture: 'ferie' }], c + ' : le jour fermé est transmis avec son motif');
    assert.deepStrictEqual(r.parCarburant[c].joursEcartes, [], c + ' : le jour fermé n\'est pas un jour écarté');
    const d = decembre(I, inst, c); assert.deepStrictEqual(d.synthese.ventesManquantes, { jours: [], marginePartielle: false }, c + ' : aucune vente manquante pour le coût');
  });
  assert.deepStrictEqual(r.dansTotal, ['go', 'sp95', 'gnr'], 'les trois carburants entrent dans le total');
  assert.deepStrictEqual(r.joursFermes, [{ date: '2026-12-25', cote: 'per', motif: 'fermeture_declaree', fermeture: 'ferie' }]);
  assert.deepStrictEqual(r.contradictions, []);
});
ep('3 : aucune caisse à zéro n\'est créée pour un jour fermé : ni dans l\'instantané, ni dans les litres vendus', (src) => {
  const { r, inst, q } = scene(src, { fermetures: FERME });
  assert.ok(!inst.ventes.some((v) => v.date === '2026-12-25'), 'aucune ligne de vente le 25/12');
  CLES.forEach((c) => {
    const champ = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' }[c];
    const attendu = q.filter((x) => x.date >= r.fenetre.debut && x.date <= r.fenetre.fin).reduce((s, x) => s + Number(x[champ]), 0);
    assert.strictEqual(Math.abs(Number(r.parCarburant[c].litresVendusPer) - attendu) < 1e-6, true, c + ' : les litres vendus sont ceux des seules caisses réelles');
  });
});
ep('4 : des ventes un jour de fermeture déclarée : CONTRADICTION signalée (jour, quarts, motif), jamais ignorée en silence ; les ventes restent comptées', (src) => {
  const { r } = scene(src, { fermetures: FERME, garder: true });
  CLES.forEach((c) => {
    assert.deepStrictEqual(r.parCarburant[c].contradictions, [{ date: '2026-12-25', cote: 'per', motif: 'ventes_un_jour_ferme', fermeture: 'ferie', quarts: ['1', '2'] }], c);
    assert.strictEqual(r.parCarburant[c].jours.per.total, 28, c + ' : le jour avec ventes est un jour ordinaire');
    assert.deepStrictEqual(r.parCarburant[c].joursFermes, [], c + ' : ce n\'est pas un jour fermé sans vente');
  });
  assert.deepStrictEqual(r.contradictions, [{ date: '2026-12-25', cote: 'per', motif: 'ventes_un_jour_ferme', fermeture: 'ferie', quarts: ['1', '2'] }]);
  assert.deepStrictEqual(r.dansTotal, ['go', 'sp95', 'gnr'], 'les ventes saisies sont comptées');
});
ep('5 : le format de l\'instantané : champ facultatif `fermetures` validé (dates, au >= du, motif) ; absent : inchangé', (src) => {
  const I = charger(F_INST, src.inst), base = O.instantaneRecette();
  assert.deepStrictEqual(I.validerInstantane(base), []);
  assert.deepStrictEqual(I.validerInstantane(Object.assign({}, base, { fermetures: FERME })), []);
  [[{ du: '2026-12-26', au: '2026-12-25', motif: 'ferie' }], [{ du: '2026-12-25', au: '2026-12-25' }], [{ du: 'x', au: '2026-12-25', motif: 'ferie' }], 'ferie'].forEach((f) => assert.ok(I.validerInstantane(Object.assign({}, base, { fermetures: f })).length > 0, JSON.stringify(f)));
  assert.deepStrictEqual(I.joursFermes({ fermetures: [{ du: '2026-12-24', au: '2026-12-26', motif: 'ferie' }, { du: '2026-12-31', au: '2026-12-31', motif: 'travaux' }] }), { '2026-12-24': 'ferie', '2026-12-25': 'ferie', '2026-12-26': 'ferie', '2026-12-31': 'travaux' });
});
ep('6 : chargeur : une fermeture ANNULÉE (annule_de) n\'est pas exclue ; la fermeture d\'un AUTRE site est ignorée ; les lignes d\'annulation ne comptent pas', (src) => {
  const C = charger(F_CHARG, src.charg);
  const rows = [
    { id: 'f1', site: 'station-a', date_debut: '2026-12-25', date_fin: '2026-12-25', motif: 'ferie', annule_de: null },
    { id: 'f2', site: 'station-a', date_debut: '2026-12-25', date_fin: '2026-12-25', motif: 'ferie', annule_de: 'f1' },
    { id: 'f3', site: 'station-a', date_debut: '2026-12-31', date_fin: '2027-01-01', motif: 'inventaire', annule_de: null },
    { id: 'f4', site: 'station-b', date_debut: '2026-12-10', date_fin: '2026-12-10', motif: 'ferie', annule_de: null },
  ];
  assert.deepStrictEqual(C.fermeturesActives(rows, 'station-a'), [{ du: '2026-12-31', au: '2027-01-01', motif: 'inventaire' }], 'f1 annulée par f2 (les deux sortent) ; f4 est d\'un autre site');
  assert.deepStrictEqual(C.fermeturesActives(rows, 'station-b'), [{ du: '2026-12-10', au: '2026-12-10', motif: 'ferie' }]);
  assert.deepStrictEqual(C.fermeturesActives(undefined, 'station-a'), []);
  assert.deepStrictEqual(C.fermeturesActives([rows[0]], 'station-a'), [{ du: '2026-12-25', au: '2026-12-25', motif: 'ferie' }]);
});
ep('7 : chargeur : aucune caisse ni ligne de vente n\'est ajoutée pour une fermeture ; le champ n\'existe que s\'il y a une fermeture active', (src) => {
  const C = charger(F_CHARG, src.charg), EX = JSON.parse(fs.readFileSync(path.join(__dirname, 'docs', 'conception', 'marge-cout-stock-debut-mois-exemple-fictif.json'), 'utf8'));
  const l = { site: EX.site, fuseau: EX.fuseau, jusquAu: '2026-12-31', carburants: EX.carburants, quarts: EX.quarts, references: [{ id: 'ref1', date: EX.pointZero.date, heure: '05:00:00', statut: 'valide' }],
    referenceLignes: Object.keys(EX.pointZero.lignes).map((c) => ({ id: 'rl-' + c, reference_id: 'ref1', carburant: c, stock_reel: EX.pointZero.lignes[c].litres, cout_initial_par_litre: EX.pointZero.lignes[c].cout })),
    releves: EX.releves, ventes: EX.ventes, visites: [], lignesReception: [], mesures: [], tarifs: EX.tarifs, traces: EX.traces };
  const sans = C.construireInstantane(Object.assign({}, l, { fermetures: [] }));
  assert.ok(!('fermetures' in sans), 'aucune fermeture : le format est celui d\'avant');
  const avec = C.construireInstantane(Object.assign({}, l, { fermetures: [{ id: 'f1', site: EX.site, date_debut: '2026-12-20', date_fin: '2026-12-20', motif: 'ferie', annule_de: null }] }));
  assert.deepStrictEqual(avec.fermetures, [{ du: '2026-12-20', au: '2026-12-20', motif: 'ferie' }]);
  assert.strictEqual(avec.ventes.length, EX.ventes.length, 'aucune ligne de vente ajoutée');
  assert.ok(!avec.ventes.some((v) => v.date === '2026-12-20' && !EX.ventes.some((w) => w.date === v.date)), 'aucune caisse à zéro le jour fermé');
});

ep('8 : écran = outil au centime sur les jours communs, jour fermé compris (même module partagé : le jour fermé n\'est ni compté ni estimé d\'un côté seulement)', (src) => {
  const { r, I, inst } = scene(src, { fermetures: FERME });
  CLES.forEach((c) => {
    const outil = decembre(I, inst, c).synthese, ecran = r.analyse.parCarburant[c].per;
    assert.strictEqual(outil.etat, 'calcule', c + ' : le mois de l\'outil n\'est pas estimé du fait du jour fermé');
    assert.strictEqual(Math.round(ecran.K.euros() * 100), Math.round(outil.coutCalcule * 100), c + ' : coût de l\'écran = coût de l\'outil au centime');
  });
});
function jouer(src) { const e = []; for (const [nom, f] of EPREUVES) { try { f(src); } catch (x) { e.push([nom, x]); } } return e; }
const MUTANTS = [
  ['jour fermé compté manquant (le coût)', 'd <= jusqu && !fermes[d]);', 'd <= jusqu);', 'inst', [2, 8]],
  ['jour fermé compté manquant (l\'écran)', "if (!rows.some(ligneAVendu)) { info.joursFermes.push({ date: d, cote, motif: 'fermeture_declaree', fermeture: ferme }); return; }", "if (false) { return; }", 'marge', [2]],
  ['jour fermé sans trace dans la donnée', "info.joursFermes.push({ date: d, cote, motif: 'fermeture_declaree', fermeture: ferme }); return; }", "return; }", 'marge', [2]],
  ['ventes un jour fermé non signalées', "info.contradictions.push({ date: d, cote, motif: 'ventes_un_jour_ferme', fermeture: ferme, quarts: rows.filter(ligneAVendu).map(r => String(r.quart)).filter((q, i, a) => a.indexOf(q) === i).sort() });", "void 0;", 'marge', [4]],
  ['ventes un jour fermé écartées en silence', "if (!rows.some(ligneAVendu)) {", "if (true) {", 'marge', [4]],
  ['fermeture annulée non exclue (l\'annulation ignorée)', "return rows.filter((r) => !r.annule_de && !annulees.has(r.id) && r.date_debut", "return rows.filter((r) => !r.annule_de && r.date_debut", 'charg', [6]],
  ['fermeture d\'un autre site prise', "lignes.filter((r) => r && r.site === site)", "lignes.filter((r) => r)", 'charg', [6]],
  ['caisse à zéro créée pour un jour fermé', "  if (fermetures.length) o.fermetures = fermetures;", "  if (fermetures.length) { o.fermetures = fermetures; fermetures.forEach((f) => { o.ventes = o.ventes.concat([{ date: f.du, quart: '1', litrage_gazole: 0, litrage_sp95: 0, litrage_gnr: 0 }]); }); }", 'charg', [7]],
  ['fermetures non transportées dans l\'instantané', "  if (fermetures.length) o.fermetures = fermetures;", "  void fermetures;", 'charg', [7]],
  ['format : fermeture sans motif acceptée', "typeof f.motif !== 'string' || !f.motif.trim()) pose('fermetures.'", "false) pose('fermetures.'", 'inst', [5]],
  ['format : période inversée acceptée', "f.du > f.au || typeof f.motif", "typeof f.motif", 'inst', [5]],
];
const ref = jouer(SRC);
EPREUVES.forEach(([nom]) => { const e = ref.find((x) => x[0] === nom); console.log(e ? '✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 6).join('\n    ') : '✓ ' + nom); });
if (ref.length) { console.log('\n' + ref.length + ' épreuve(s) en échec : les mutants ne sont pas joués.'); process.exit(1); }
let non = 0;
for (const [nom, de, vers, cible, attendues] of MUTANTS) {
  const n = SRC[cible].split(de).length - 1;
  if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); non++; continue; }
  const mut = Object.assign({}, SRC, { [cible]: SRC[cible].replace(de, () => vers) });
  let echecs; try { echecs = jouer(mut); } catch (e) { echecs = [['0 chargement', e]]; }
  const num = echecs.map((x) => Number(x[0].split(' ')[0])), manquants = (attendues || []).filter((k) => num.indexOf(k) < 0);
  if (!echecs.length) { non++; console.log('✗ mutant SURVIVANT « ' + nom + ' »'); }
  else if (manquants.length) { non++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + num.join(', ') + ')'); }
  else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + num.join(', ') + ')');
}
if (non) { console.log('\n' + non + ' mutant(s) non conforme(s)'); process.exit(1); }
console.log('\n' + EPREUVES.length + ' épreuves, ' + MUTANTS.length + ' mutants : tous tués.');
