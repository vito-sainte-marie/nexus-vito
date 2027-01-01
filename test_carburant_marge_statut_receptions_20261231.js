'use strict';
// MARGE-STATUT-RECEPTIONS : la lecture des livraisons de la rubrique Marge exclut les visites `en_cours` et `annulee_doublon`, comme tous les autres lecteurs de réceptions.
// Client FICTIF (aucune base, aucune donnée de station). Un mutant par garde. Aucune règle de calcul changée : la marge sans visite annulée est comparée à celle des livraisons de la recette (référence de l'épreuve d'identité).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

// ---- faux client : from().select().eq().lte().neq().order().range() / .in(), filtres réellement appliqués ----
function faux(tables) {
  return {
    from(nom) {
      const f = { eq: [], lte: [], neq: [], in: [], ordre: [], plage: null };
      const b = {
        select() { return b; },
        eq(c, v) { f.eq.push([c, v]); return b; }, lte(c, v) { f.lte.push([c, v]); return b; }, neq(c, v) { f.neq.push([c, v]); return b; },
        in(c, v) { f.in.push([c, v]); return b; }, order(c) { f.ordre.push(c); return b; },
        range(a, z) { f.plage = [a, z]; return Promise.resolve(b._rendre()); },
        then(ok, ko) { return Promise.resolve(b._rendre()).then(ok, ko); },
        _rendre() {
          let l = (tables[nom] || []).filter((r) => f.eq.every(([c, v]) => r[c] === v) && f.lte.every(([c, v]) => r[c] <= v) && f.neq.every(([c, v]) => r[c] !== v) && f.in.every(([c, v]) => v.indexOf(r[c]) >= 0));
          f.ordre.slice().reverse().forEach((c) => { l = l.slice().sort((x, y) => (x[c] < y[c] ? -1 : x[c] > y[c] ? 1 : 0)); });
          if (f.plage) l = l.slice(f.plage[0], f.plage[1] + 1);
          return { data: l, error: null };
        },
      };
      return b;
    },
  };
}
const SITE = 'station-a-fictive';
// Les livraisons de la recette du dépôt (3 carburants, 2 dates), posées comme des visites terminées.
function tablesRecette() {
  const visites = [], lignes = [], mesures = [];
  const L = O.livraisonsRecette(); const dates = {};
  ['go', 'sp95', 'gnr'].forEach((c) => L[c].forEach((l) => { const id = 'v-' + l.date; if (!dates[id]) { dates[id] = 1; visites.push({ id, site: SITE, date_visite: l.date, statut: 'terminee' }); }
    lignes.push({ visite_id: id, carburant: c, quantite_mesuree_l: l.quantiteL, cout_achat_par_litre: l.cout, prix_achat_override: true, prix_achat_source_id: null }); mesures.push({ visite_id: id, carburant: c, jaugeage_avant_l: l.stockAvantL }); }));
  return { carburant_reception_visites: visites, carburant_reception_visite_lignes: lignes, carburant_reception_mesures: mesures };
}
// Une visite de plus, le MÊME jour qu'une visite terminée, mêmes volumes (coût différent : elle ferait bouger le coût moyen si elle était comptée).
function avecVisite(t, statut, date, coutPlus) {
  const id = 'v-extra-' + statut; const c = JSON.parse(JSON.stringify(t));
  c.carburant_reception_visites.push({ id, site: SITE, date_visite: date, statut });
  ['go', 'sp95', 'gnr'].forEach((k) => { const ref = O.livraisonsRecette()[k].find((l) => l.date === date); c.carburant_reception_visite_lignes.push({ visite_id: id, carburant: k, quantite_mesuree_l: ref.quantiteL, cout_achat_par_litre: ref.cout + coutPlus, prix_achat_override: true, prix_achat_source_id: null }); c.carburant_reception_mesures.push({ visite_id: id, carburant: k, jaugeage_avant_l: ref.stockAvantL }); });
  return c;
}
const ser = (x) => JSON.stringify(x, (k, v) => (typeof v === 'bigint' ? '#' + v.toString() : (v && typeof v === 'object' && typeof v.n === 'bigint' && typeof v.d === 'bigint' ? '#' + v.n + '/' + v.d : v)));

function epreuves(srcDonnees) {
  const D = O.chargerModule(srcDonnees, {});
  const marge = O.chargerModule(O.SRC.noyau, {});
  // LOT 2 : la marge se calcule sur l'instantané. Les livraisons LUES (du 30/11, une ou plusieurs par carburant) remplacent celles du 30/11 de l'instantané de recette ; les livraisons du 05/12 restent.
  const analyse = (livraisons, s) => {
    const base = O.instantaneRecette(), lues = [];
    ['go', 'sp95', 'gnr'].forEach((c) => livraisons[c].filter((l) => l.date === '2026-11-30').forEach((l, i) => lues.push({ id: 'lu-' + c + '-' + i, date_visite: l.date, heure_debut: '14:00', carburant: c, quantite_mesuree_l: l.quantiteL, cout_achat_par_litre: l.cout, jaugeage_avant_l: null })));
    const receptions = base.receptions.filter((r) => r.date_visite !== '2026-11-30').concat(lues);
    return marge.analyserMarge(O.entreesRecette(M, Q, Object.assign({ instantane: Object.assign(base, { receptions }) }, s || {})));
  };
  const lire = async (t) => (await D.chargerLivraisonsJusquA(faux(t), SITE, '2026-12-29')).livraisons;
  const L = []; const t = (n, f) => L.push([n, f]);

  t('base : sans visite annulée ni en cours, la lecture rend exactement les livraisons de la recette', async () => {
    assert.deepStrictEqual(await lire(tablesRecette()), O.livraisonsRecette());
  });
  t('une visite annulee_doublon le MÊME jour qu\'une visite terminée, mêmes volumes : livraisons, stock, coût moyen et marge IDENTIQUES au cas sans doublon', async () => {
    const sans = await lire(tablesRecette()), avec = await lire(avecVisite(tablesRecette(), 'annulee_doublon', '2026-11-30', 0.5));
    assert.deepStrictEqual(avec, sans, 'livraisons');
    assert.strictEqual(ser(analyse(avec)), ser(analyse(sans)), 'analyse de marge (stock, coût moyen, marge)');
    assert.strictEqual(ser(analyse(avec, { type: '3m', aujourdhui: '2026-12-15' })), ser(analyse(sans, { type: '3m', aujourdhui: '2026-12-15' })));
  });
  t('une visite en_cours est exclue (livraisons et marge identiques)', async () => {
    const sans = await lire(tablesRecette()), avec = await lire(avecVisite(tablesRecette(), 'en_cours', '2026-11-30', 0.5));
    assert.deepStrictEqual(avec, sans); assert.strictEqual(ser(analyse(avec)), ser(analyse(sans)));
  });
  t('contre-épreuve : COMPTÉE, la même visite change le résultat (l\'épreuve est donc capable de voir le défaut)', async () => {
    const t0 = tablesRecette(), sans = await lire(t0);
    const compte = await lire(avecVisite(t0, 'terminee', '2026-11-30', 0.5));
    assert.notDeepStrictEqual(compte, sans); assert.notStrictEqual(ser(analyse(compte)), ser(analyse(sans)));
  });
  t('une visite terminee et une visite d\'un autre statut (valide) restent lues : seuls en_cours et annulee_doublon sortent', async () => {
    const c = avecVisite(tablesRecette(), 'terminee', '2026-11-30', 0.5); assert.strictEqual((await lire(c)).go.length, 3);
    const d = avecVisite(tablesRecette(), 'a_verifier', '2026-11-30', 0.5); assert.strictEqual((await lire(d)).go.length, 3, 'un statut inconnu n\'est pas exclu : même règle que les autres lecteurs');
  });
  t('la requête pose bien les deux filtres de statut sur carburant_reception_visites, et sur elle seule', async () => {
    const vus = []; const cl = faux(tablesRecette()); const from = cl.from.bind(cl);
    cl.from = (nom) => { const b = from(nom); const n = b.neq; b.neq = (c, v) => { vus.push(nom + ':' + c + '!=' + v); return n(c, v); }; return b; };
    await D.chargerLivraisonsJusquA(cl, SITE, '2026-12-29');
    assert.deepStrictEqual(vus.sort(), ['carburant_reception_visites:statut!=annulee_doublon', 'carburant_reception_visites:statut!=en_cours']);
  });
  t('aucune écriture, aucune migration, aucune autre table lue : lecture seule', () => {
    assert.ok(!/\.(insert|update|upsert|delete|rpc)\s*\(/.test(srcDonnees));
    assert.ok(/STATUTS_VISITE_EXCLUS = \['en_cours', 'annulee_doublon'\]/.test(srcDonnees));
  });
  t('les autres lecteurs de réceptions citent la même liste (alignement vérifié dans les sources)', () => {
    const lit = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
    assert.ok(/neq\('statut', 'en_cours'\)\.neq\('statut', 'annulee_doublon'\)/.test(lit('nexus-carburant-donnees.js')));
    assert.ok(/neq\('statut', 'en_cours'\)\.neq\('statut', 'annulee_doublon'\)/.test(lit('nexus-reception-donnees.js')));
    assert.ok(/neq\('statut', 'en_cours'\)[\s\S]{0,40}neq\('statut', 'annulee_doublon'\)/.test(lit('nexus-carburants-p0-fixes.js')));
  });
  return L;
}
async function jouer(src) { const E = []; for (const [n, f] of epreuves(src)) { try { await f(); } catch (e) { E.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } } return E; }

const SRC = O.lire('nexus-carburant-marge-donnees.js');
const MUTANTS = [
  ['filtre retiré (visite annulée comptée)', "STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), ", "((q) => q)("],
  ['seul en_cours exclu', "['en_cours', 'annulee_doublon']", "['en_cours']"],
  ['seul annulee_doublon exclu', "['en_cours', 'annulee_doublon']", "['annulee_doublon']"],
  ['filtre posé sur les lignes au lieu des visites', "STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites')", "((q) => q)(client.from('carburant_reception_visites')"],
];

(async () => {
  const e0 = await jouer(SRC); assert.deepStrictEqual(e0, [], e0.join('\n'));
  console.log('OK ' + epreuves(SRC).length + ' épreuves de statut des réceptions');
  const surv = [];
  for (const [nom, a, b] of MUTANTS) { const n = SRC.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); if (!(await jouer(SRC.replace(a, b))).length) surv.push(nom); }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
  // Aucun résultat existant ne change : le noyau n'est pas touché ; l'épreuve « base » prouve que la lecture rend les livraisons de la recette, donc la même marge qu'avant ce lot.
})().catch((e) => { console.error(e); process.exit(1); });
