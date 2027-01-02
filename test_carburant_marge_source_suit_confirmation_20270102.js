'use strict';
// MARGE-STOCK-CARBURANT (#815, Guardian) : UNE SEULE VOIX. La mention de source de l'effet des tarifs suit la CONFIRMATION calculée couche par couche (trace `facture` de la ligne), jamais la source du tarif du mois.
// Valeurs fictives (Station A (fictive)). Libellés « Facture vérifiée », « Facture vérifiée pour une part, … pour le reste » : PROPOSÉS.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();
const sansNbsp = (t) => t.replace(/[\u00a0\u202f]/g, ' ');
const texte = (h) => sansNbsp(h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' '));
const PHRASE = /tant que la facture/, LIV = /de cette livraison/;

function jouer(srcNoyau, srcAff) {
  const fen = {}; const MG = O.chargerModule(srcNoyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAff, fen);
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  // une livraison du 10/12 (20 000 L) et, si `deux`, une seconde du 12/12 (15 000 L) ; les ventes du 20/12 les font sortir du stock
  const scene = ({ factures, deux }) => {
    const i = O.instantaneRecette(); const plus = deux ? 55000 : 40000;
    i.receptions.push({ id: 'L-A', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'go', quantite_mesuree_l: 20000, cout_achat_par_litre: 1.62, jaugeage_avant_l: null });
    if (deux) i.receptions.push({ id: 'L-B', date_visite: '2026-12-12', heure_debut: '14:00', carburant: 'go', quantite_mesuree_l: 15000, cout_achat_par_litre: 1.64, jaugeage_avant_l: null });
    i.ventes.find(v => v.date === '2026-12-20' && String(v.quart) === '1').litrage_gazole += plus;
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-20' && String(x.quart) === '1').litrage_gazole += plus;
    i.traces = i.traces.filter(t => t.cible_type !== 'ligne_reception');
    factures.forEach(id => i.traces.push({ cible_type: 'ligne_reception', ligne_id: id, source: 'facture', created_at: '2026-12-01T10:00:00Z' }));
    return run({ instantane: i, quarts: q });
  };
  const rendu = (r) => texte(A.rendre({ type: 'mois', resultat: r }));
  const etatGo = (r) => r.effetTarif.parCarburant.go.parMois[0].confirmationSource;
  const L = [], t = (n, f) => L.push([n, f]);
  t('toutes les lignes vendues ont une facture : « Facture vérifiée », AUCUNE phrase « tant que la facture… » (GO)', () => {
    const r = scene({ factures: ['L-A'] }), h = rendu(r);
    assert.strictEqual(etatGo(r).etat, 'facture'); assert.ok(/GO · Effet des changements de tarif sur la marge : [^.]*\(Facture vérifiée\)/.test(h), h.slice(0, 900));
    assert.ok(!PHRASE.test(h) && !/Prix de gros maximal/.test(h.split('Effet cumulé')[1] || ''), 'aucune phrase contradictoire');
  });
  t('confirmé en partie : la part confirmée ET la part au prix de gros maximal sont nommées toutes les deux', () => {
    const r = scene({ factures: ['L-A'], deux: true }), h = rendu(r);
    assert.strictEqual(etatGo(r).etat, 'partielle');
    assert.ok(/Facture vérifiée pour une part, prix de gros maximal pour le reste/.test(h), h.slice(0, 900)); assert.ok(!PHRASE.test(h));
  });
  t('aucune ligne facturée : le prix de gros maximal est dit, avec sa phrase (une seule fois)', () => {
    const r = scene({ factures: [] }), h = rendu(r);
    assert.strictEqual(etatGo(r).etat, 'non_confirmee'); assert.strictEqual((h.match(/tant que la facture de cette livraison ne confirme pas le coût/g) || []).length, 1); assert.ok(/\(Prix de gros maximal\)/.test(h));
  });
  t('aucune livraison vendue sur la période (GNR, SP95) : pas de « de cette livraison », aucune source dite', () => {
    const r = scene({ factures: ['L-A'] }), h = rendu(r);
    ['sp95', 'gnr'].forEach(c => { assert.strictEqual(r.effetTarif.parCarburant[c].parMois[0].confirmationSource.etat, 'aucune_livraison', c); });
    assert.ok(!LIV.test(h), h.slice(0, 900)); const base = rendu(O.chargerModule(srcNoyau, {}).analyserMarge ? run() : run()); assert.ok(!LIV.test(base) && !PHRASE.test(base));
  });
  return L;
}
const SN = O.SRC.noyau, SA = O.SRC.affichage;
const n = jouer(SN, SA).reduce((a, [nom, f]) => { f(); return a + 1; }, 0);
const MUT = [
  ['toutes les lignes ont une facture et le libellé dit encore que la facture ne confirme pas', 'aff', "if (cs && cs.etat === 'facture') { court = 'Facture vérifiée'; longueOk = false; }", "if (false) { court = 'Facture vérifiée'; longueOk = false; }"],
  ['confirmé en partie : une seule des deux parts nommée', 'aff', "court = 'Facture vérifiée pour une part, ' + (autreCourt || 'source non établie').toLowerCase() + ' pour le reste'", "court = 'Facture vérifiée'"],
  ['GNR sans livraison : dit de cette livraison', 'aff', "else if (cs && cs.etat === 'aucune_livraison') { court = null; longueOk = false; }", ""],
  ['la confirmation ignore la facture de la ligne', 'noyau', "x.source && x.source.code === 'facture_fournisseur'), autres", "false), autres"],
  ['une livraison partiellement facturée est classée confirmée', 'noyau', "!autres.length ? 'facture' : (fact.length ? 'partielle' : 'non_confirmee')", "fact.length ? 'facture' : 'non_confirmee'"],
];
const surv = [];
MUT.forEach(([nom, ou, a, b]) => {
  const src = ou === 'aff' ? SA : SN, c = src.split(a).length - 1; assert.strictEqual(c, 1, nom + ' : motif ' + c);
  let tue; try { tue = false; jouer(ou === 'noyau' ? SN.replace(a, b) : SN, ou === 'aff' ? SA.replace(a, b) : SA).forEach(([, f]) => { try { f(); } catch (e) { tue = true; } }); } catch (e) { tue = true; }
  if (!tue) surv.push(nom);
});
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + n + ' épreuves, ' + MUT.length + ' mutants tués');
