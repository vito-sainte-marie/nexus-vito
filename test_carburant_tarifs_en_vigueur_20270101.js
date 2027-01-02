'use strict';
// MARGE-STOCK-CARBURANT (lot 3, décision 7 du gérant, 01/01/2027) : le pied « Tarifs en vigueur » : par carburant, prix d'achat, prix de vente, date d'effet, source.
// La fonction pure `tarifsEnVigueur` choisit le tarif (le plus récent à la date, fin de validité respectée) et dit sa source (même fonction que l'effet des changements de tarif) ; le module d'affichage ne calcule rien.
// Valeurs FICTIVES. UN MUTANT PAR RÈGLE.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const SRC_I = O.lire('nexus-carburant-cout-instantane.js');
function charger(srcI) {
  const C = require('./nexus-carburant-cout-couches.js');
  const m = { exports: {} }; new Function('module', 'require', 'window', 'globalThis', srcI)(m, (x) => (x === './nexus-carburant-cout-couches.js' ? C : require('./' + x.replace(/^\.\//, ''))), {}, {});
  return m.exports;
}
const fen = {}; fen.NexusCarburantMarge = O.chargerModule(O.SRC.noyau, fen); fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
const A = O.chargerModule(O.SRC.affichage, fen);
const tarifs = [
  { id: 'a1', carburant: 'go', date_effet: '2026-11-01', date_fin: null, source_type: 'bareme', prix_achat_par_litre: 1.6 },
  { id: 'a2', carburant: 'go', date_effet: '2026-12-01', date_fin: null, source_type: 'facture_fournisseur', prix_achat_par_litre: 1.62 },
  { id: 'a3', carburant: 'go', date_effet: '2026-12-10', date_fin: '2026-12-12', source_type: 'bareme', prix_achat_par_litre: 9.99 },
  { id: 'b1', carburant: 'sp95', date_effet: '2026-12-20', date_fin: null, source_type: 'saisie_manager', prix_achat_par_litre: 1.64 },
];
const traces = [{ cible_type: 'tarif_achat', tarif_id: 'a2', source: 'lettre_fournisseur', reference_tarif: 'R', created_at: '2026-12-01T10:00:00Z' }];
function epreuves(I, Aff) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('le tarif en vigueur est le plus récent à la date, la fin de validité est respectée', () => {
    const r = I.tarifsEnVigueur({ tarifs, traces }, '2026-12-15'); const go = r.find((x) => x.cle === 'go');
    assert.strictEqual(go.prix, 1.62); assert.strictEqual(go.dateEffet, '2026-12-01');
    assert.strictEqual(I.tarifsEnVigueur({ tarifs, traces }, '2026-11-15').find((x) => x.cle === 'go').prix, 1.6, 'à une date antérieure, l\'ancien tarif');
    assert.strictEqual(r.find((x) => x.cle === 'sp95').disponible, false, 'le SP95 n\'a pas encore de tarif au 15/12 (effet le 20/12)'); assert.strictEqual(r.find((x) => x.cle === 'sp95').prix, null, 'aucun prix inventé');
    assert.strictEqual(I.tarifsEnVigueur({ tarifs, traces }, '2026-12-11').find((x) => x.cle === 'go').prix, 9.99, 'un tarif encore valide à sa date');
  });
  t('la source vient de la fonction pure : la trace « lettre du fournisseur » donne « gros maximal », jamais « facture »', () => {
    const go = I.tarifsEnVigueur({ tarifs, traces }, '2026-12-15').find((x) => x.cle === 'go'); assert.strictEqual(go.source.code, 'gros_maximal_lettre');
    const sansTrace = I.tarifsEnVigueur({ tarifs, traces: [] }, '2026-12-15').find((x) => x.cle === 'go'); assert.strictEqual(sansTrace.source.code, 'origine_a_confirmer', 'une « facture » sans pièce n\'est jamais présentée comme confirmée');
  });
  t('le pied : par carburant prix d\'achat, prix de vente, date d\'effet, source ; « Indisponible » sans tarif ; aucun coût moyen ni valeur de stock', () => {
    const lignes = I.tarifsEnVigueur({ tarifs, traces }, '2026-12-15'); const h = Aff.piedTarifs(lignes, { go: 1.754, sp95: 1.765, gnr: null }); const tt = h.replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');
    assert.ok(tt.includes('Tarifs en vigueur')); assert.ok(tt.includes('Prix d\'achat 1,62000 €/L') && tt.includes('Prix de vente 1,75400 €/L') && tt.includes('Date d\'effet 01/12/2026') && tt.includes('Source Prix de gros maximal'), tt);
    assert.ok(tt.includes('SP95 Prix d\'achat Indisponible') && tt.includes('Aucun tarif d\'achat en vigueur.'), 'jamais 0'); assert.ok(tt.includes('GNR Prix d\'achat Indisponible Prix de vente Indisponible'));
    assert.ok(!/coût moyen|Coût moyen|CMP|Valeur du stock|marge potentielle/i.test(tt), 'aucun ancien calcul');
    assert.ok(!/Source Facture fournisseur/.test(tt), 'la facture n\'est jamais affirmée sans pièce');
    const sp = Aff.piedTarifs(I.tarifsEnVigueur({ tarifs, traces: [] }, '2026-12-15'), {}).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); assert.ok(sp.includes('Source Origine du prix à confirmer'), sp);
  });
  t('refus de rôle et échec de lecture : messages métier distincts, jamais un chiffre', () => {
    const a = Aff.piedIndisponible(true), b = Aff.piedIndisponible(false);
    assert.ok(a.includes('Indisponible : lecture non autorisée pour ce compte.') && b.includes('Indisponible : la lecture des tarifs a échoué. Réessayez plus tard.')); assert.ok(a.includes('data-etat="refuse"') && b.includes('data-etat="erreur"'));
  });
  return L;
}
function executer(I, Aff) { const e = []; epreuves(I, Aff).forEach(([n, f]) => { try { f(); } catch (x) { e.push(n + ' : ' + String(x.message).split('\n')[0].slice(0, 200)); } }); return e; }
const I0 = charger(SRC_I); const e0 = executer(I0, A); assert.deepStrictEqual(e0, [], e0.join('\n'));
epreuves(I0, A).forEach(([n]) => console.log('OK ' + n));
const MUT_I = [
  ['le plus ancien tarif choisi', "y.date_effet.localeCompare(x.date_effet)))[0];", "x.date_effet.localeCompare(y.date_effet)))[0];"],
  ['fin de validité ignorée', "t.date_effet <= jour && (t.date_fin == null || t.date_fin >= jour));\n    if (!c0.length) return { cle: c, disponible: false", "t.date_effet <= jour);\n    if (!c0.length) return { cle: c, disponible: false"],
  ['tarif futur retenu', "t.carburant === c && t.date_effet <= jour &&", "t.carburant === c &&"],
  ['trace ignorée (source toujours « facture »)', "traceSource: trace ? trace.source : null, referenceTarif: (trace && trace.reference_tarif) || m.reference_tarif", "traceSource: null, referenceTarif: (trace && trace.reference_tarif) || m.reference_tarif"],
  ['prix absent inventé', "return { cle: c, disponible: false, prix: null,", "return { cle: c, disponible: false, prix: 0,"],
];
const MUT_A = [
  ['prix affichés à 3 décimales (5 attendues)', "F().nombre(Number(v), 5)", "F().nombre(Number(v), 3)"],
  ['prix de vente absent écrit 0', "pv = prixVente && prixVente[l.cle] != null ? prixLitre(prixVente[l.cle]) : 'Indisponible'", "pv = prixVente && prixVente[l.cle] != null ? prixLitre(prixVente[l.cle]) : prixLitre(0)"],
  ['date d\'effet retirée', "ligne('Date d\\'effet', dateJJMMAAAA(l.dateEffet)) + ", ""],
  ['source retirée', " + ligne('Source', esc(src))", ""],
  ['origine à confirmer présentée comme facture', "origine_a_confirmer: 'Origine du prix à confirmer'", "origine_a_confirmer: 'Facture fournisseur'"],
  ['refus présenté comme un échec technique', "(refus ? 'Indisponible : lecture non autorisée pour ce compte.' :", "(false ? 'Indisponible : lecture non autorisée pour ce compte.' :"],
];
const surv = [];
MUT_I.forEach(([nom, a, b]) => { const n = SRC_I.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); let tue; try { tue = executer(charger(SRC_I.replace(a, b)), A).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); });
MUT_A.forEach(([nom, a, b]) => { const n = O.SRC.affichage.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); let tue; try { const f2 = {}; f2.NexusCarburantMarge = fen.NexusCarburantMarge; f2.NexusFormats = fen.NexusFormats; tue = executer(I0, O.chargerModule(O.SRC.affichage.replace(a, b), f2)).length > 0; } catch (e) { tue = true; } if (!tue) surv.push(nom); });
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + (MUT_I.length + MUT_A.length) + ' mutants tués');
