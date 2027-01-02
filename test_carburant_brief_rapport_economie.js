// Test — Task #480 "Brancher Brief/Rapport sur les indicateurs économiques
// carburant validés" (18/08/2026). Couvre les deux briques pures ajoutées :
//
// 1. NexusCarburantMoteur.resumerEffetPrixCarburants (nexus-carburant-moteur.js)
//    — réduit un map {cle: effetPrixStockHerite} à UN SEUL carburant à
//    mettre en avant (Brief/Rapport n'ont la place que pour une ligne,
//    contrairement au détail complet de Carburants Pilotage).
//
// 2. NexusRapportDirectionMoteur.construireChapitreCarburants (nexus-rapport-
//    direction-moteur.js) — economieDisponible bascule sur du réel au lieu
//    d'être toujours false.
//
// Chemin relatif à __dirname (convention établie), require() direct des
// vrais fichiers moteur, jamais réécrits ici.

const assert = require('assert');

require(__dirname + '/nexus-carburant-moteur.js');
const M = global.NexusCarburantMoteur;
require(__dirname + '/nexus-rapport-direction-moteur.js');
const R = global.NexusRapportDirectionMoteur;

function effet(sens, effetTotal, suffisant = true) {
  return { suffisant, sens, effetTotal, effetParLitre: null, margeReelleStockHerite: null, margeReference: null };
}

// ------------------------------------------------------------
// resumerEffetPrixCarburants
// ------------------------------------------------------------
(() => {
  assert.strictEqual(M.resumerEffetPrixCarburants({}), null, 'Map vide -> null');
  assert.strictEqual(M.resumerEffetPrixCarburants(null), null, 'null en entrée -> null, jamais une exception');
  assert.strictEqual(M.resumerEffetPrixCarburants(undefined), null, 'undefined en entrée -> null');
})();

(() => {
  // Aucun carburant suffisant (aucun coût d'achat saisi nulle part) -> null.
  const r = M.resumerEffetPrixCarburants({ go: effet('neutre', 0, false), sp95: effet('favorable', 100, false) });
  assert.strictEqual(r, null, 'Aucun carburant avec suffisant=true -> null');
})();

(() => {
  // Un défavorable et un favorable en même temps -> le défavorable gagne
  // toujours (le risque à signaler prime), jamais une moyenne/somme qui les
  // ferait s'annuler silencieusement (Article 5).
  const effets = { go: effet('favorable', 500), sp95: effet('defavorable', 200) };
  const r = M.resumerEffetPrixCarburants(effets);
  assert.strictEqual(r.cle, 'sp95', 'Le défavorable doit toujours primer sur un favorable, même de montant inférieur');
})();

(() => {
  // Deux défavorables -> le plus significatif en valeur absolue gagne.
  const effets = { go: effet('defavorable', -150), sp95: effet('defavorable', -600), gnr: effet('defavorable', -80) };
  const r = M.resumerEffetPrixCarburants(effets);
  assert.strictEqual(r.cle, 'sp95', 'Parmi plusieurs défavorables, le plus significatif (valeur absolue) doit être retenu');
})();

(() => {
  // Uniquement des favorables -> le plus significatif gagne (pas de risque
  // à signaler, mais toujours le chiffre le plus parlant).
  const effets = { go: effet('favorable', 90), gnr: effet('favorable', 340) };
  const r = M.resumerEffetPrixCarburants(effets);
  assert.strictEqual(r.cle, 'gnr', 'Parmi plusieurs favorables, le plus significatif doit être retenu');
})();

(() => {
  // Tous neutres (coût moyen aligné avec le dernier coût d'achat) -> repli
  // sur le premier carburant disponible, jamais null (il y a bien une
  // donnée, juste rien de notable).
  const effets = { go: effet('neutre', 0), sp95: effet('neutre', 0) };
  const r = M.resumerEffetPrixCarburants(effets);
  assert.ok(r && (r.cle === 'go' || r.cle === 'sp95'), 'Tous neutres mais suffisants -> un carburant est quand même retenu, jamais null');
})();

console.log('OK — resumerEffetPrixCarburants : 6/6 scénarios passent.');

// ------------------------------------------------------------
// construireChapitreCarburants : LOT 3c (décision 8 du gérant). Ancien attendu : economieDisponible / economieCle / economieEffet / economieNote reflétaient effetPrixResume (coût moyen).
// Nouvel attendu : le chapitre transmet `effetTarifMarge` (résumé de la marge) TEL QUEL ; absent = « non lu », jamais un 0 € ; l'ancien effet prix du stock n'est plus lu.
// ------------------------------------------------------------
const base = { disponible: true, mix: { go: { litres: 1000, pct: 1 }, total: 1000 }, evolution: 0.05, produitMoteur: null, moteurEvolution: null, couvertureIncertaine: false };
function epreuves(R) {
  const E = []; const t = (n, f) => E.push([n, f]);
  t('résumé présent : transmis tel quel (même objet), aucun champ d\'économie ancien', () => {
    const res = { disponible: true, marge: { n: 1620n, d: 1n }, periode: { libelle: 'du 1er au 15 déc. 2026' }, partiel: false, estime: true };
    const c = R.construireChapitreCarburants(Object.assign({}, base, { effetTarifMarge: res }));
    assert.strictEqual(c.effetTarifMarge, res); ['economieDisponible', 'economieCle', 'economieEffet', 'economieNote'].forEach((k) => assert.ok(!(k in c), k + ' supprimé'));
  });
  t('résumé absent : « non lu », jamais disponible ni 0 €', () => {
    const c = R.construireChapitreCarburants(Object.assign({}, base)); assert.strictEqual(c.effetTarifMarge.disponible, false); assert.ok(!('marge' in c.effetTarifMarge));
  });
  t('l\'ancien effet prix du stock n\'est plus lu : effetPrixResume donné, ignoré', () => {
    const c = R.construireChapitreCarburants(Object.assign({}, base, { effetPrixResume: { cle: 'go', effet: effet('defavorable', -420) } })); assert.strictEqual(c.effetTarifMarge.disponible, false); assert.ok(!JSON.stringify(c).includes('defavorable'));
  });
  t('le reste du chapitre est inchangé (mix, évolution, stock non construit) ; chapitre indisponible : court-circuit', () => {
    const c = R.construireChapitreCarburants(base); assert.strictEqual(c.stockDisponible, false); assert.ok(c.stockNote.includes('Phase 2')); assert.strictEqual(c.evolution, 0.05);
    const x = R.construireChapitreCarburants({ disponible: false, raison: 'Aucune vente.' }); assert.strictEqual(x.disponible, false); assert.strictEqual(x.effetTarifMarge, undefined);
  });
  return E;
}
const fs = require('fs'), SRC = fs.readFileSync(__dirname + '/nexus-rapport-direction-moteur.js', 'utf8');
function jouer(src) { const g = {}; new Function('window', 'globalThis', 'module', src)(g, g, { exports: {} }); const R2 = g.NexusRapportDirectionMoteur || (g.window && g.window.NexusRapportDirectionMoteur); return epreuves(R2).map(([n, f]) => { try { f(); return null; } catch (e) { return n; } }).filter(Boolean); }
const e0 = epreuves(R).map(([n, f]) => { f(); return n; }); e0.forEach((n) => console.log('OK ' + n));
const MUT = [
  ['résumé recalculé (ré-enveloppé)', "      effetTarifMarge,\n", "      effetTarifMarge: Object.assign({}, effetTarifMarge),\n"],
  ['absent devient disponible', "{ disponible: false, motif: 'non_lu' }", "{ disponible: true, motif: 'non_lu' }"],
  ['ancien effet prix relu', "const effetTarifMarge = carburantsDetail.effetTarifMarge ||", "const effetTarifMarge = (carburantsDetail.effetPrixResume ? { disponible: true } : null) || carburantsDetail.effetTarifMarge ||"],
];
const surv = [];
MUT.forEach(([nom, a, b]) => { const n = SRC.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif ' + n + ' fois'); let tue; try { tue = jouer(SRC.replace(a, b)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); });
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + MUT.length + ' mutants tués');
console.log('\nTous les tests « Brief/Rapport : effet des changements de tarif sur la marge » passent.');
