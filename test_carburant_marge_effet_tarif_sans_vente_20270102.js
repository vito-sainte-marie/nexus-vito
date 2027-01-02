'use strict';
// MARGE CARBURANT, #816 : un carburant SANS VENTE sur la période sort du total de l'effet des changements de tarif comme des litres, est NOMMÉ au détail et ne rend JAMAIS le total indisponible
// (défaut relevé par Guardian sur #817 : au milieu d'un mois, le GNR sans vente rendait « Indisponible » tout l'effet). « Indisponible » reste réservé au cas où AUCUN carburant vendu n'a d'effet calculable ;
// un carburant VENDU dont l'effet n'est pas calculable est nommé et le total est « Marge partielle ». Données FICTIVES (Station A, fictive). Libellés nouveaux : PROPOSÉS.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();
const texte = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/[\u00a0\u202f]/g, ' ');
function monter(srcNoyau, srcAff) {
  const fen = {}; const MG = O.chargerModule(srcNoyau, fen); fen.NexusCarburantMarge = MG;
  fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAff, fen);
  return { MG, A };
}
const CHAMPS = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
function scene(sansVente, tarifAbsent) {
  const quarts = O.quartsRecette(); quarts.forEach((q) => { if (q.date >= '2026-12-01') sansVente.forEach((c) => { q[CHAMPS[c]] = 0; }); });
  const i = O.instantaneRecette({}, { quarts });
  (tarifAbsent || []).forEach((c) => { i.tarifs = i.tarifs.filter((t) => t.carburant !== c); i.traces = i.traces.filter((t) => !String(t.tarif_id || '').startsWith('ta-' + c)); });
  return { quarts, instantane: i };
}
function jeu(mod) {
  const { MG, A } = mod; const CAS = []; const cas = (n, f) => CAS.push([n, f]);
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  const rendu = (r) => texte(A.rendre({ type: 'mois', resultat: r }));
  cas('GO et SP95 vendus, GNR sans vente : le total de l\'effet est calculé sur GO et SP95, GNR nommé, jamais « Indisponible »', () => {
    const r = run(scene(['gnr'])), e = r.effetTarif;
    assert.strictEqual(e.disponible, true); assert.strictEqual(e.partiel, false); assert.deepStrictEqual(e.sansVente.map((x) => x.cle), ['gnr']); assert.deepStrictEqual(e.nonCalculables, []);
    assert.ok(e.marge.egal(e.parCarburant.go.marge.plus(e.parCarburant.sp95.marge)), 'total = GO + SP95');
    const t = rendu(r); assert.ok(t.includes('GNR : aucune vente sur la période.'), 'GNR nommé au détail'); assert.ok(!/Effet des changements de tarif sur la marge : Indisponible/.test(t), 'carte : pas indisponible'); assert.ok(!t.includes('Marge partielle : GNR'), 'pas partiel');
  });
  cas('aucun carburant vendu n\'a d\'effet calculable : le total reste « Indisponible » (jamais 0 €)', () => {
    const r = run(scene(['go', 'sp95', 'gnr'])), e = r.effetTarif;
    assert.strictEqual(e.disponible, false); assert.strictEqual(e.marge, null);
  });
  cas('un carburant VENDU dont l\'effet n\'est pas calculable (tarif du mois absent) est nommé ; le total est celui des autres, « Marge partielle »', () => {
    const r = run(scene([], ['go'])), e = r.effetTarif;
    assert.strictEqual(e.disponible, true); assert.strictEqual(e.partiel, true); assert.deepStrictEqual(e.nonCalculables.map((x) => x.cle), ['go']);
    assert.ok(e.marge.egal(e.parCarburant.sp95.marge.plus(e.parCarburant.gnr.marge)), 'total = SP95 + GNR');
    const t = rendu(r); assert.ok(t.includes('Effet des changements de tarif sur la marge : ') && t.includes('Marge partielle : GO non calculable'), 'carte : carburant nommé, Marge partielle'); assert.ok(t.includes('(Marge partielle)') && t.includes('GO : effet des changements de tarif non calculable'), 'détail : carburant nommé');
  });
  cas('le résumé du Brief et du Rapport lit le même effet : un carburant sans vente ne l\'invalide pas', () => {
    const r = run(scene(['gnr'])); assert.strictEqual(r.effetTarif.disponible, true);
  });
  return CAS;
}
const executer = (mod) => { const e = []; jeu(mod).forEach(([n, f]) => { try { f(); } catch (x) { e.push(n + ' : ' + String(x.message).split('\n')[0]); } }); return e; };
const NOY = O.lire('nexus-carburant-marge.js'), AFF = O.lire('nexus-carburant-marge-affichage.js');
const e0 = executer(monter(NOY, AFF)); assert.deepStrictEqual(e0, [], e0.join('\n'));
jeu(monter(NOY, AFF)).forEach(([n]) => console.log('OK ' + n));
const MUT = [
  ['un carburant sans vente rend le total indisponible', 'n', "const effetOk = calculables.length > 0;", "const effetOk = calculables.length > 0 && sansVente.length === 0;"],
  ['un carburant vendu dont l\'effet n\'est pas calculable est ignoré en silence', 'n', "const nonCalculables = vendus.filter(c => !parCarbEffet[c].disponible).map(", "const nonCalculables = vendus.filter(c => false).map("],
  ['tous les carburants sans vente : le total devient 0 € au lieu d\'indisponible', 'n', "const effetOk = calculables.length > 0;", "const effetOk = true;"],
  ['un carburant vendu dont l\'effet n\'est pas calculable rend le total indisponible', 'n', "const effetOk = calculables.length > 0;", "const effetOk = calculables.length > 0 && nonCalculables.length === 0;"],
  ['le total compte le carburant sans vente comme calculable', 'n', "const calculables = vendus.filter(c => parCarbEffet[c].disponible);", "const calculables = dansTotal.filter(c => parCarbEffet[c].disponible || parCarbEffet[c].parMois.length === 0);"],
  ['le carburant sans vente n\'est pas nommé', 'a', "(e.sansVente || []).forEach(x => out.push(x.nom + ' : aucune vente sur la période.'));", ""],
  ['la carte ne dit pas « Marge partielle »', 'a', "' \\u00b7 Marge partielle : ' + e.nonCalculables.map(x => x.nom).join(', ')", "''"],
  ['le détail ne nomme pas le carburant vendu non calculable', 'a', "(e.nonCalculables || []).forEach(x => out.push(", "([]).forEach(x => out.push("],
];
const surv = [];
MUT.forEach(([nom, f, avant, apres]) => {
  const src = f === 'n' ? NOY : AFF, n = src.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  let tue; try { tue = (f === 'n' ? executer(monter(NOY.replace(avant, apres), AFF)) : executer(monter(NOY, AFF.replace(avant, apres)))).length > 0; } catch (e) { tue = true; }
  if (!tue) surv.push(nom);
});
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + CAS_N() + ' épreuves, ' + MUT.length + ' mutants tués');
function CAS_N() { return jeu(monter(NOY, AFF)).length; }
