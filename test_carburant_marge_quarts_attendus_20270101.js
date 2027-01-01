'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : L'OUTIL ET L'ÉCRAN APPLIQUENT LA MÊME RÈGLE DE QUARTS ATTENDUS (décision du gérant du 01/01, recette de Guardian).
// « Marge partielle » tant que le quart n'est pas justifié : la journée est exclue, le premier quart bien saisi est signalé comme saisi mais HORS marge, et aucune vente n'est reconstituée sans pièce.
// La règle est celle de l'écran, par le MÊME code (qualifierJourVentes de nexus-carburants-p0-fixes.js), donné à l'outil : ses litres, son coût et son effet des tarifs portent sur les mêmes ventes que l'écran.
// Données FICTIVES (recette du dépôt). Un mutant par règle.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

const F_MARGE = path.join(__dirname, 'nexus-carburant-marge.js'), F_INST = path.join(__dirname, 'nexus-carburant-cout-instantane.js');
const SRC = { marge: fs.readFileSync(F_MARGE, 'utf8'), inst: fs.readFileSync(F_INST, 'utf8') };
function charger(fichier, texte) { const m = new Module(fichier, module); m.filename = fichier; m.paths = Module._nodeModulePaths(path.dirname(fichier)); m._compile(texte, fichier); return m.exports; }
const CLES = ['go', 'sp95', 'gnr'];

// Décembre : le 10/12 seul le PREMIER quart est saisi (le second, celui du soir, n'est pas justifié par une pièce)
function scene(src, { attendus = ['1', '2'] } = {}) {
  const q = O.quartsRecette().filter((x) => !(x.date === '2026-12-10' && x.quart === '2'));
  const inst = O.instantaneRecette({}, { quarts: q }); if (attendus) inst.quarts_attendus = attendus;
  const I = charger(F_INST, src.inst), MG = O.chargerModule(src.marge, {});
  const r = MG.analyserMarge(Object.assign(O.entreesRecette(M, Q, { quarts: q, instantane: inst }), { I }));
  const outil = I.calculer(inst, attendus ? { qualifier: Q.qualifierJourVentes } : undefined);
  return { r, inst, I, MG, outil, q };
}
const moisOutil = (outil, c) => outil.lignes.find((l) => l.mois === '2026-12' && l.carburant === c).resultat;

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : l\'OUTIL exclut la journée dont seul le premier quart est saisi : « Marge partielle », ventes manquantes, mois estimé ; GO, SP95, GNR', (src) => {
  const { outil, I } = scene(src);
  CLES.forEach((c) => {
    const d = moisOutil(outil, c).synthese;
    assert.deepStrictEqual(d.ventesManquantes, { jours: ['2026-12-10'], marginePartielle: true }, c);
    assert.strictEqual(d.etat, 'estime', c);
    assert.ok(d.libellesCauses.some((x) => /Marge partielle/.test(x)), c + ' : le libellé existant « Marge partielle » est porté');
    const pv = scene(src).MG.coutsParVente(outil, c).parVente;
    assert.ok(!('2026-12-10#1' in pv), c + ' : le premier quart du 10/12 n\'entre pas dans le coût (saisi mais hors marge)');
    assert.ok('2026-12-11#1' in pv && '2026-12-09#2' in pv, c + ' : les journées complètes voisines restent');
  });
  assert.strictEqual(typeof I.calculer, 'function');
});
ep('2 : ÉCRAN ET OUTIL SUR LES MÊMES JOURS : litres, coût et écran identiques au centime ; la journée exclue porte le premier quart comme saisi mais hors marge', (src) => {
  const { r, outil, MG } = scene(src);
  CLES.forEach((c) => {
    const info = r.parCarburant[c], out = moisOutil(outil, c).synthese;
    assert.deepStrictEqual(info.joursEcartes, [{ date: '2026-12-10', quarts: ['2'], motif: 'quart_manquant', quartsSaisis: ['1'], journeeEntiere: true }], c + ' : l\'écran exclut la journée et dit quel quart est saisi');
    assert.strictEqual(Math.round(info.valorise.K.euros() * 100), Math.round(out.coutCalcule * 100), c + ' : coût de l\'écran = coût de l\'outil au centime');
    const pv = MG.coutsParVente(outil, c).parVente, ventesOutil = Object.keys(pv).filter((k) => k >= '2026-12-01' && k <= '2026-12-28#9').sort();
    const champ = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' }[c];
    const retenus = scene(src).q.filter((x) => x.date >= '2026-12-01' && x.date <= '2026-12-28' && x.date !== '2026-12-10').map((x) => x.date + '#' + x.quart).sort();
    assert.deepStrictEqual(ventesOutil, retenus, c + ' : l\'outil coûte exactement les quarts que l\'écran retient');
    assert.ok(champ);
  });
});
ep('3 : sans `quarts_attendus` (instantané ancien), rien ne change pour l\'outil ; le champ est validé ; sans qualification fournie, l\'outil refuse au lieu de deviner', (src) => {
  const { I, inst } = scene(src);
  assert.deepStrictEqual(I.validerInstantane(inst), []);
  ['x', [], [1], ['a']].forEach((v) => assert.ok(I.validerInstantane(Object.assign({}, inst, { quarts_attendus: v })).length > 0, JSON.stringify(v)));
  const sans = Object.assign({}, inst); delete sans.quarts_attendus;
  assert.ok(moisOutil(I.calculer(sans), 'go').synthese.ventesManquantes.jours.length === 0, 'sans le champ : le 10/12 reste compté (comportement d\'avant)');
  assert.throws(() => I.calculer(inst), /qualification des journées/, 'champ présent et qualification absente : refus explicite');
});

function jouer(src) { const e = []; for (const [nom, f] of EPREUVES) { try { f(src); } catch (x) { e.push([nom, x]); } } return e; }
const MUTANTS = [
  ['outil et écran sur des jours différents (l\'outil ignore la qualification des journées)', "if (qualifier(parDate[d], o.quarts_attendus).ventes[c] == null) jourEcarte[d] = true;", "void 0;", 'inst', [1, 2]],
  ['l\'outil écarte seulement le quart manquant, pas la journée', "litres: jourEcarte[r.date] || r[COLONNE_VENTES[c]] == null ? null", "litres: r[COLONNE_VENTES[c]] == null ? null", 'inst', [1, 2]],
  ['l\'écran calcule le coût sans la qualification', "I.calculer(instantane, { qualifier: Q.qualifierJourVentes })", "I.calculer(Object.assign({}, instantane, { quarts_attendus: undefined }))", 'marge', [2]],
  ['l\'outil devine sans qualification', "if (!q) throw new Error('quarts_attendus présent", "if (!q) return null; if (!q) throw new Error('quarts_attendus présent", 'inst', [3]],
  ['format : quarts_attendus non validé', "!o.quarts_attendus.every((q) => typeof q === 'string' && /^\\d+$/.test(q))", "false", 'inst', [3]],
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
