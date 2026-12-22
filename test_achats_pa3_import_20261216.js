// PA-3 « Branchement d'Optima aux imports » : épreuves de l'adaptateur nexus-achats-import.js (fiche #639, sections 2 à 7).
// Client Supabase simulé en mémoire : aucune lecture de base, aucun outil Supabase. Écritures et RPC lèvent une erreur.
// Deux sites fictifs A et B : mêmes articles et mêmes code-barres, quantités et prix différents, lots sur les mêmes périodes.
// Le compte manager de A (RLS simulée sur A) et le compte créateur (voit A et B) doivent rendre le même résultat pour A.
// Valeurs fictives uniquement : aucun montant réel, aucun nom réel.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const D = __dirname;
const lireFichier = f => fs.readFileSync(path.join(D, f), 'utf8');
const SOURCE = lireFichier('nexus-achats-import.js');
const MOTEUR = require(path.join(D, 'nexus-achats-moteur.js'));

// NexusProduitsMesure et NexusStock chargés comme dans la page (même motif que test_produits_pa3a).
function chargerPage() {
  const sb = { console };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  ['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js', 'nexus-stock-moteur.js']
    .forEach(f => vm.runInContext(lireFichier(f), sb, { filename: f }));
  return { mesure: sb.NexusProduitsMesure, stock: sb.NexusStock };
}
const PAGE = chargerPage();

function chargerAdaptateur(src, moteur) {
  const m = { exports: {} };
  const w = { NexusAchatsMoteur: moteur || MOTEUR };
  new Function('module', 'exports', 'require', 'window', src)(m, m.exports, p => require(path.join(D, p)), w);
  return m.exports;
}

const eq = (a, b, m) => assert.strictEqual(a, b, m);
const deq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);

// ---------- jeu fictif ----------
const A = 'site-fictif-a', B = 'site-fictif-b';
const DEB = '2026-11-01', FIN = '2026-11-10';             // 10 jours, bornes incluses
const DEB0 = '2026-10-22', FIN0 = '2026-10-31';           // période publiée précédente, jointive
const CB1 = '0000000000017';
let nId = 0;
const ligne = (site, article, cb, qte, pa, pv, extra) => Object.assign({ id: ++nId, site, categorie: 'Rayon fictif', article, code_barres: cb,
  ca: qte === null ? 10 : qte * pv, marge: qte === null ? 3 : qte * (pv - pa), prix_achat: pa, prix_vente: pv, tva: 20, quantite: qte,
  periode_debut: DEB, periode_fin: FIN }, extra || {});

function productsDe(site, k) {
  return [
    ligne(site, 'Article Un', CB1, 20 * k, 1.25 * k, 2 * k),
    ligne(site, 'Article Deux', null, 10 * k, 0.5 * k, 1 * k),
    ligne(site, 'Article Trois', null, 6 * k, 2 * k, 3 * k),
    ligne(site, 'Service fictif', null, 4 * k, 1, 5),
    ligne(site, 'Ecart caisse fictif', null, 1, 1, 1),
    // Période qui recouvre la période affichée : jamais lue, jamais additionnée.
    ligne(site, 'Article Un', CB1, 99, 1.25, 2, { periode_debut: '2026-11-05', periode_fin: '2026-11-15' }),
  ];
}
const NATURES = [
  { id: 'n1', article: 'Service fictif', nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' },
  { id: 'n2', article: 'Ecart caisse fictif', nature: 'operation_caisse', declare_le: '2026-11-01T10:00:00Z' },
];
const lot = (id, site, statut, debut, fin, publie_le, intention) => ({ id, site, intention: intention || 'ventes_catalogue', statut, periode_debut: debut, periode_fin: fin, publie_le });
function store() {
  return {
    products: productsDe(A, 1).concat(productsDe(B, 3)),
    import_batches: [
      lot('a0', A, 'published', DEB0, FIN0, '2026-11-01T08:00:00Z'),
      lot('a1', A, 'published', DEB, FIN, '2026-11-11T08:00:00Z'),
      lot('as', A, 'published', '2026-11-01', '2026-11-10', '2026-11-12T09:00:00Z', 'stock_theorique'),
      lot('b0', B, 'published', DEB0, FIN0, '2026-11-01T08:00:00Z'),
      lot('bx', B, 'superseded', DEB, FIN, '2026-11-11T07:00:00Z'),
      lot('b1', B, 'published', DEB, FIN, '2026-11-14T08:00:00Z'),
    ],
    // Pas de colonne site dans import_quality_reports : le site vient du lot (jointure).
    import_quality_reports: [
      { batch_id: 'a1', decision_recommandee: 'publication_recommandee', jours_manquants: [] },
      { batch_id: 'b1', decision_recommandee: 'publication_deconseillee', jours_manquants: ['2026-11-03', '2026-11-04'] },
    ],
    produits_nature_reference: NATURES.map(n => Object.assign({ site: A }, n)).concat(NATURES.map(n => Object.assign({ site: B }, n, { id: n.id + 'b' }))),
    sites: [{ site_id: A, nom_entreprise: 'Station fictive Alpha' }, { site_id: B, nom_entreprise: 'Station fictive Beta' }],
    import_remplacements: [{ site: B, periodes_retirees: [{ debut: DEB, fin: FIN }], lots_remplacants: [{ batch_id: 'b1', debut: DEB, fin: FIN }], cree_le: '2026-11-14T08:00:00Z' }],
    stock_releves: [{ site: A, article: 'Article Un', quantite_theorique: 777, releve_le: '2026-11-09' }],
    import_rows_raw: [{ site: A, ligne: 1 }],
  };
}
const ETATS_STOCK = {
  [A]: [
    { produit_id: 'pa1', site: A, designation: 'Article Un', code_barres: CB1, actif: true, stock_theorique: 12, stock_theorique_le: '2026-11-09', stock_reel_observe: 9, stock_reel_observe_le: '2026-11-08' },
    { produit_id: 'pa2', site: A, designation: 'article deux ', code_barres: null, actif: true, stock_theorique: 5, stock_theorique_le: '2026-09-01' },
  ],
  [B]: [
    { produit_id: 'pb1', site: B, designation: 'Article Un', code_barres: CB1, actif: true, stock_theorique: 300, stock_theorique_le: '2026-11-09', stock_reel_observe: 250, stock_reel_observe_le: '2026-11-09' },
    { produit_id: 'pb2', site: B, designation: 'Article Deux', code_barres: null, actif: true, stock_theorique: 70, stock_theorique_le: '2026-11-09' },
    { produit_id: 'pb3', site: B, designation: 'Article Trois', code_barres: null, actif: true, stock_theorique: 40, stock_theorique_le: '2026-11-09' },
  ],
};

// Client simulé : enregistre chaque requête ; RLS du manager = lignes de son site seulement ; le créateur voit tout.
function fauxClient(donnees, siteRls, pannes) {
  const journal = [];
  const interdit = nom => () => { throw new Error('écriture interdite : ' + nom); };
  const lotDe = id => (donnees.import_batches || []).find(l => l.id === id);
  const siteDe = r => r.site !== undefined ? r.site : r.site_id !== undefined ? r.site_id : (lotDe(r.batch_id) || {}).site;
  const champ = (r, k) => k.split('.').reduce((o, x) => (o === null || o === undefined ? undefined : o[x]), r);
  const executer = q => {
    if (pannes && pannes[q.table]) throw new Error('panne simulée ' + q.table);
    if (!donnees[q.table]) throw new Error('table inconnue ' + q.table);
    let rows = donnees[q.table].filter(r => !siteRls || siteDe(r) === siteRls).map(r => Object.assign({}, r));
    const sel = (q.ops.find(o => o[0] === 'select') || [])[1] || '';
    if (/import_batches!inner\(site\)/.test(sel)) rows = rows.filter(r => lotDe(r.batch_id)).map(r => Object.assign(r, { import_batches: { site: lotDe(r.batch_id).site } }));
    let debut = 0, fin = Infinity;
    q.ops.forEach(([op, k, v]) => {
      if (op === 'eq') rows = rows.filter(r => champ(r, k) === v);
      else if (op === 'in') rows = rows.filter(r => v.includes(r[k]));
      else if (op === 'order') rows = rows.slice().sort((x, y) => (String(x[k]) < String(y[k]) ? -1 : String(x[k]) > String(y[k]) ? 1 : 0) * (v && v.ascending === false ? -1 : 1));
      else if (op === 'range') { debut = k; fin = v + 1; }
      else if (op === 'limit') { fin = debut + k; }
    });
    return rows.slice(debut, fin);
  };
  const reponse = (q, unique) => {
    try {
      const data = executer(q);
      if (!unique) return { data, error: null };
      return data.length > 1 ? { data: null, error: { message: 'plusieurs lignes' } } : { data: data[0] || null, error: null };
    } catch (e) { return { data: null, error: { message: e.message } }; }
  };
  return {
    journal,
    rpc: interdit('rpc'),
    from(table) {
      const q = { table, ops: [] };
      journal.push(q);
      const b = {
        select(c) { q.ops.push(['select', c]); return b; },
        eq(k, v) { q.ops.push(['eq', k, v]); return b; },
        in(k, v) { q.ops.push(['in', k, v]); return b; },
        order(k, o) { q.ops.push(['order', k, o]); return b; },
        range(x, y) { q.ops.push(['range', x, y]); return b; },
        limit(n) { q.ops.push(['limit', n]); return b; },
        maybeSingle() { q.ops.push(['maybeSingle']); return Promise.resolve(reponse(q, true)); },
        insert: interdit('insert'), update: interdit('update'), upsert: interdit('upsert'), delete: interdit('delete'),
        then(ok, ko) { return Promise.resolve(reponse(q, false)).then(ok, ko); },
      };
      return b;
    },
  };
}
function fauxStock(siteRls) {
  const appels = [];
  return { appels, invalidations: [], invaliderCache(site) { this.invalidations.push(site); }, stockPourUsage: PAGE.stock.stockPourUsage,
    chargerEtat: async site => { appels.push(site); return (ETATS_STOCK[site] || []).filter(e => !siteRls || e.site === siteRls); } };
}
async function parcours(I, siteRls, siteCompte, donnees) {
  const client = fauxClient(donnees || store(), siteRls), stock = fauxStock(siteRls);
  const lu = await I.charger(client, siteCompte, { debut: DEB, fin: FIN }, { stock, mesure: PAGE.mesure });
  const res = I.assembler(lu, { mesure: PAGE.mesure, stock, natures: lu.natures, dateReference: FIN, seuilStockAncien: 30 });
  return { client, stock, lu, res };
}
const ref = (res, article) => res.references.find(r => r.article === article);

// ---------- épreuves ----------
const EPREUVES = [
  ['1. lectures du manager : cinq tables, filtre de site explicite sur chacune, qualité en une requête in', async I => {
    const { client, stock } = await parcours(I, A, A);
    deq(client.journal.map(q => q.table).sort(), ['import_batches', 'import_quality_reports', 'import_remplacements', 'products', 'produits_nature_reference']);
    client.journal.filter(q => q.table !== 'import_quality_reports').forEach(q =>
      assert.ok(q.ops.some(([o, k, v]) => o === 'eq' && k === 'site' && v === A), q.table + ' filtré par site'));
    const qr = client.journal.find(q => q.table === 'import_quality_reports');
    assert.ok(qr.ops.some(([o, k, v]) => o === 'eq' && k === 'import_batches.site' && v === A), 'qualité filtrée par le site du lot');
    assert.ok(/import_batches!inner\(site\)/.test(qr.ops.find(o => o[0] === 'select')[1]), 'jointure interne sur le lot');
    deq(qr.ops.find(o => o[0] === 'in'), ['in', 'batch_id', ['a0', 'a1']]);
    const p = client.journal.find(q => q.table === 'products');
    assert.ok(p.ops.some(o => o[0] === 'eq' && o[1] === 'periode_debut' && o[2] === DEB));
    assert.ok(p.ops.some(o => o[0] === 'eq' && o[1] === 'periode_fin' && o[2] === FIN));
    deq(stock.appels, [A]);
  }],
  ['2. lot propre de A : état mesuré, ventes mesurées', async I => {
    const { res } = await parcours(I, A, A);
    eq(res.etat.fiabilite, 'mesure'); deq(res.etat.motifs, []); eq(res.etat.lot.id, 'a1');
    const e = ref(res, 'Article Un').entree;
    eq(e.ventes_observees.valeur, 20); eq(e.ventes_observees.fiabilite, 'mesure');
    eq(e.ventes_journalieres.valeur, 2); eq(e.ventes_journalieres.fiabilite, 'mesure');
  }],
  ['3. non-contamination : créateur (A et B visibles) = manager de A ; B garde ses propres motifs', async I => {
    const man = (await parcours(I, A, A)).res, cre = (await parcours(I, null, A)).res;
    deq(cre, man, 'résultat de A identique pour le créateur et le manager');
    const b = (await parcours(I, null, B)).res;
    deq(b.etat.motifs.slice().sort(), ['jours_manquants', 'periode_remplacee', 'qualite_degradee']);
    eq(b.etat.fiabilite, 'estime'); eq(ref(b, 'Article Un').entree.stock_initial.valeur, 300);
    eq(ref(man, 'Article Un').entree.stock_initial.valeur, 12);
  }],
  ['4. états de période (section 3)', async I => {
    const P = { debut: DEB, fin: FIN };
    const s = I.etatPeriode({ periode: P, lots: [], aLignes: false });
    eq(s.fiabilite, 'non_disponible'); eq(s.motif, 'aucun_import_ventes');
    eq(s.explication, MOTEUR.LIBELLES_MOTIFS.aucun_import_ventes); assert.ok(s.explication.length > 10);
    const l1 = lot('x1', A, 'published', DEB, FIN, '2026-11-11T08:00:00Z');
    const m = (lots, extra) => I.etatPeriode(Object.assign({ periode: P, lots, aLignes: true }, extra || {})).motifs;
    deq(m([]), ['lot_introuvable']); eq(I.etatPeriode({ periode: P, lots: [], aLignes: true }).fiabilite, 'estime');
    deq(m([l1]), []);
    deq(m([l1], { qualites: [{ batch_id: 'x1', decision_recommandee: 'publication_deconseillee', jours_manquants: 0 }] }), ['qualite_degradee']);
    deq(m([l1], { qualites: [{ batch_id: 'x1', decision_recommandee: 'bloque' }] }), ['qualite_degradee']);
    deq(m([l1], { qualites: [{ batch_id: 'x1', decision_recommandee: 'publication_recommandee', jours_manquants: 3 }] }), ['jours_manquants']);
    deq(m([l1, lot('x0', A, 'published', DEB0, FIN0, 'z')]), [], 'période jointive : aucun trou');
    deq(m([l1, lot('x0', A, 'published', '2026-10-20', '2026-10-29', 'z')]), ['jours_manquants'], 'trou de deux jours');
    deq(m([l1, lot('x2', A, 'published', '2026-11-05', '2026-11-15', 'z')]), ['lots_concurrents'], 'recouvrement partiel');
    deq(m([l1, lot('x3', A, 'published', DEB, FIN, '2026-11-01T00:00:00Z')]), ['lots_concurrents'], 'recouvrement identique');
    deq(m([l1, lot('x4', A, 'superseded', DEB, FIN, '2026-11-02T00:00:00Z')]), ['periode_remplacee'], 'lot superseded');
    deq(m([l1], { remplacements: [{ periodes_retirees: [{ debut: DEB, fin: FIN }], lots_remplacants: [] }] }), ['periode_remplacee']);
    deq(m([l1], { remplacements: [{ periodes_retirees: [], lots_remplacants: [{ batch_id: 'x1', debut: DEB, fin: FIN }] }] }), ['periode_remplacee']);
    deq(m([l1], { remplacements: [{ periodes_retirees: [{ debut: DEB, fin: '2026-11-11' }], lots_remplacants: [] }] }), [], 'autre période');
    eq(I.etatPeriode({ periode: P, lots: [l1, lot('x3', A, 'published', DEB, FIN, '2026-11-01T00:00:00Z')], aLignes: true }).lot.id, 'x1', 'le plus récent');
    const h = I.etatPeriode({ periode: P, lots: [], aLignes: true }).hypotheses;
    deq(h, [MOTEUR.LIBELLES_MOTIFS.lot_introuvable]);
  }],
  ['5. durée de période, bornes incluses', async I => {
    eq(I.joursInclusifs(DEB, FIN), 10); eq(I.joursInclusifs(FIN, FIN), 1); eq(I.joursInclusifs(FIN, DEB), null);
    const { res } = await parcours(I, A, A);
    eq(ref(res, 'Article Un').entree.jours_periode.valeur, 10);
  }],
  ['6. ventes par jour identiques à mesurer, avec et sans relevé', async I => {
    const rows = productsDe(A, 1).filter(r => r.periode_debut === DEB && r.periode_fin === FIN);
    const args = rel => ({ products: rows, site: A, periodeDebut: DEB, periodeFin: FIN, natures: NATURES, stockReleves: rel, dateReference: FIN });
    const avec = PAGE.mesure.mesurer(args([{ article: 'Article Un', code_barres: CB1, quantite_theorique: 8, releve_le: '2026-11-09' }]));
    const sans = PAGE.mesure.mesurer(args([]));
    const { res } = await parcours(I, A, A);
    ['Article Un', 'Article Deux', 'Article Trois'].forEach(a => {
      const i = rows.findIndex(r => r.article === a);
      eq(ref(res, a).entree.ventes_journalieres.valeur, avec.mesures[i].ventes_par_jour, a + ' avec relevé');
      eq(ref(res, a).entree.ventes_journalieres.valeur, sans.mesures[i].ventes_par_jour, a + ' sans relevé');
    });
  }],
  ['7. stock : théorique estimé et daté, réel à part, ancienneté, référence inconnue', async I => {
    const { res } = await parcours(I, A, A);
    const u = ref(res, 'Article Un');
    eq(u.entree.stock_initial.valeur, 12); eq(u.entree.stock_initial.fiabilite, 'estime');
    assert.ok(/09\/11\/2026/.test(u.entree.stock_initial.hypotheses[0]), 'date du théorique');
    eq(u.stock_age_jours, 1); eq(u.donnees_anciennes, false);
    eq(u.stock_reel.valeur, 9); eq(u.stock_reel.fiabilite, 'mesure');
    const d = ref(res, 'Article Deux');
    eq(d.entree.stock_initial.valeur, 5, 'rapproché par le nom'); eq(d.donnees_anciennes, true);
    assert.ok(d.entree.stock_initial.hypotheses.some(h => /données anciennes/.test(h)));
    eq(d.stock_reel, null);
    const t = ref(res, 'Article Trois');
    eq(t.entree.stock_initial.fiabilite, 'non_disponible'); eq(t.entree.stock_initial.motif, 'stock_initial_absent');
    res.references.forEach(r => assert.notStrictEqual(r.entree.stock_initial.fiabilite, 'mesure', 'théorique jamais mesuré'));
  }],
  ['8. exclusions et périodes recouvrantes', async I => {
    const { res } = await parcours(I, A, A);
    deq(res.references.map(r => r.article), ['Article Un', 'Article Deux', 'Article Trois']);
    eq(ref(res, 'Article Un').entree.ventes_observees.valeur, 20);
    // Lignes passées directement, période recouvrante comprise : elle est ignorée, jamais additionnée.
    const rows = productsDe(A, 1);
    const mes = PAGE.mesure.mesurer({ products: rows, site: A, periodeDebut: DEB, periodeFin: FIN, natures: NATURES, stockReleves: [], dateReference: FIN });
    const c = I.construire({ periode: { debut: DEB, fin: FIN }, products: rows, mesure: mes, lots: store().import_batches.filter(l => l.site === A), etatsStock: [] }, {});
    eq(c.lignes_ignorees, 1); eq(c.references.length, 3);
    eq(c.references.filter(r => r.article === 'Article Un').length, 1);
  }],
  ['9. aucune écriture : ni insert, update, upsert, delete, ni rpc', async I => {
    ['.insert(', '.update(', '.upsert(', '.delete(', '.rpc('].forEach(x => assert.ok(!SOURCE.includes(x), 'source sans ' + x));
    assert.ok(!/import_rows_raw'|raw_\w+'/.test(SOURCE.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'aucune table brute');
    await parcours(I, A, A);
  }],
  ['10. délai : constante du moteur, jamais transmise, jamais une date d\'import', async I => {
    const stub = Object.assign({}, MOTEUR, { DELAI_FOURNISSEUR_SUPPOSE: 45 });
    const I45 = chargerAdaptateur(I.__source, stub);
    const { res } = await parcours(I45, A, A);
    const u = ref(res, 'Article Un');
    eq(u.delai.valeur, 45); eq(u.delai.fiabilite, 'estime');
    const { res: r30 } = await parcours(I, A, A);
    const v = ref(r30, 'Article Un');
    eq(v.delai.valeur, MOTEUR.DELAI_FOURNISSEUR_SUPPOSE);
    ['delai_fournisseur_jours', 'date_livraison', 'date_depart', 'quantite'].forEach(k => assert.ok(!(k in v.entree), k + ' absent de l\'entrée'));
    const s = I.serie(v, { quantite: { valeur: 30, fiabilite: 'simule', hypotheses: [] } });
    eq(s.echeance_jour, MOTEUR.DELAI_FOURNISSEUR_SUPPOSE); eq(s.delai_suppose, true);
  }],
  ['11. prix et rang recopiés de la mesure', async I => {
    const { res } = await parcours(I, A, A);
    const u = ref(res, 'Article Un');
    eq(u.entree.pa_ht.valeur, 1.25); eq(u.entree.pa_ht.fiabilite, 'estime');
    assert.ok(/PMP à la date d'export du 10\/11\/2026/.test(u.entree.pa_ht.hypotheses[0]));
    eq(u.entree.pv_ht.valeur, 2); eq(u.entree.pv_ht.fiabilite, 'mesure');
    eq(u.rang.fiabilite, 'calcule'); assert.ok(u.rang.valeur >= 1);
    eq(u.lectures_ventes.motif, 'historique_insuffisant'); eq(u.entree.jours_disponibles.motif, 'disponibilite_inconnue');
  }],
  ['12. nombre de requêtes indépendant du nombre de références et de lots', async I => {
    const petit = store();
    const grand = store();
    for (let k = 0; k < 900; k++) grand.products.push(ligne(A, 'Ref fictive ' + k, null, 1 + (k % 5), 1, 2));
    for (let k = 0; k < 8; k++) grand.import_batches.push(lot('ah' + k, A, 'published', '2026-0' + (1 + (k % 8)) + '-01', '2026-0' + (1 + (k % 8)) + '-05', 'z'));
    const n1 = (await parcours(I, A, A, petit)).client.journal.length;
    const n2 = (await parcours(I, A, A, grand)).client.journal.length;
    eq(n1, 5); eq(n2, n1);
  }],
  ['13. fraîcheur : une requête, site explicite, max(publie_le) des lots publiés', async I => {
    const client = fauxClient(store(), null);
    const L = I.compteurs();
    eq(await I.fraicheur(client, A, L), '2026-11-12T09:00:00Z');
    eq(await I.fraicheur(client, B, L), '2026-11-14T08:00:00Z');
    eq(client.journal.length, 2); eq(L.fraicheur, 2);
    assert.ok(client.journal[0].ops.some(o => o[0] === 'eq' && o[1] === 'site' && o[2] === A));
    await assert.rejects(() => I.charger(client, '', { debut: DEB, fin: FIN }, {}), /site requis/);
  }],
  ['14. chaque champ de l\'entrée est qualifié, jamais un nombre nu', async I => {
    const { res } = await parcours(I, A, A);
    res.references.forEach(r => Object.keys(r.entree).forEach(k => {
      const v = r.entree[k];
      assert.ok(v && typeof v === 'object' && typeof v.fiabilite === 'string', r.article + '.' + k + ' qualifié');
    }));
    // Période sans import : ventes non disponibles avec le libellé, jamais 0.
    const vide = store(); vide.products = []; vide.import_batches = [];
    const r2 = (await parcours(I, A, A, vide)).res;
    eq(r2.etat.motif, 'aucun_import_ventes'); eq(r2.references.length, 0);
    const e = I.entreeReference({ article: 'X', pmp: { valeur: 1 }, pv_ht: { valeur: 2 }, ventes_par_jour: null }, { article: 'X', quantite: 3 }, r2.etat, null, {}).entree;
    eq(e.ventes_observees.fiabilite, 'non_disponible'); eq(e.ventes_observees.motif, 'aucun_import_ventes');
    eq(e.ventes_observees.explication, MOTEUR.LIBELLES_MOTIFS.aucun_import_ventes);
    const an = MOTEUR.analyserCommande(Object.assign({}, ref(res, 'Article Un').entree, { quantite: { valeur: 30, fiabilite: 'simule', hypotheses: [] } }));
    eq(an.ventes_journalieres.valeur, 2);
  }],
  ['15. nom de station : celui du site du compte seulement, repli sur l\'identifiant, jamais un autre site (créateur compris)', async I => {
    const L = I.compteurs();
    eq(await I.nomStation(fauxClient(store(), A), A, L), 'Station fictive Alpha', 'manager de A');
    eq(await I.nomStation(fauxClient(store(), null), A, L), 'Station fictive Alpha', 'créateur, compte rattaché à A');
    eq(await I.nomStation(fauxClient(store(), null), B, L), 'Station fictive Beta');
    eq(L.sites, 3);
    const c = fauxClient(store(), null); await I.nomStation(c, A);
    deq(c.journal.map(q => q.table), ['sites']);
    assert.ok(c.journal[0].ops.some(([o, k, v]) => o === 'eq' && k === 'site_id' && v === A), 'filtre site_id explicite');
    // Client qui ignore le filtre et rend la ligne de B : le nom de B n'est jamais affiché.
    const traitre = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { site_id: B, nom_entreprise: 'Station fictive Beta' }, error: null }) }) }) }) };
    eq(await I.nomStation(traitre, A), A);
    const vide = store(); vide.sites = [{ site_id: A, nom_entreprise: '   ' }, { site_id: B, nom_entreprise: 'Station fictive Beta' }];
    eq(await I.nomStation(fauxClient(vide, null), A), A, 'nom vide');
    const absent = store(); absent.sites = [{ site_id: B, nom_entreprise: 'Station fictive Beta' }];
    eq(await I.nomStation(fauxClient(absent, null), A), A, 'ligne absente : repli, jamais la ligne de B');
    eq(await I.nomStation(fauxClient(store(), null, { sites: true }), A), A, 'erreur');
    eq(await I.nomStation({ from: () => { throw new Error('réseau'); } }, A), A, 'exception');
  }],
  ['16. chargerVue : une lecture par source, site explicite partout, créateur identique au manager', async I => {
    const vueDe = async (rls) => {
      const client = fauxClient(store(), rls), stock = fauxStock(rls);
      const v = await I.chargerVue(client, { site_id: A, role: 'manager' }, { stock, mesure: PAGE.mesure, dateReference: FIN, seuilStockAncien: 30 });
      return { v, client, stock };
    };
    const { v, client, stock } = await vueDe(A);
    deq(v.lectures, { products: 1, import_batches: 1, import_quality_reports: 1, import_remplacements: 1, produits_nature_reference: 1, sites: 1, stock: 1, fraicheur: 0 });
    // 6 sources comptées + 1 lecture de configuration (station_config.territoire, MULTISITE lot T), hors compteurs : même filtre de site.
    eq(client.journal.length, 7); deq(stock.appels, [A]);
    eq(client.journal.filter(q => q.table === 'station_config').length, 1, 'une lecture de territoire, filtrée sur le site');
    client.journal.forEach(q => assert.ok(q.ops.some(([o, k, x]) => o === 'eq' && ['site', 'site_id', 'import_batches.site'].includes(k) && x === A), q.table + ' filtré sur A'));
    eq(v.station, 'Station fictive Alpha');
    const cre = (await vueDe(null)).v;
    deq(cre, v, 'créateur rattaché à A : même vue, même nom');
    deq(v.periodes.map(p => p.id), [DEB + '_' + FIN, DEB0 + '_' + FIN0]);
    eq(v.periodes[0].libelle, 'Du 01/11/2026 au 10/11/2026');
    deq(v.periode, { debut: DEB, fin: FIN }); eq(v.actualisation, '2026-11-11'); eq(v.lecture_seule, true);
    eq(v.historique_ventes_jours, 10);
    deq(v.categories.map(c => c.id), ['toutes', 'Rayon fictif']);
    deq(v.references.map(r => r.libelle), ['Article Un', 'Article Deux', 'Article Trois']);
    const anc = await I.chargerVue(fauxClient(store(), A), { site_id: A }, { stock: fauxStock(A), mesure: PAGE.mesure, periode: { debut: DEB0, fin: FIN0 } });
    deq(anc.periode, { debut: DEB0, fin: FIN0 }, 'période choisie');
    await assert.rejects(() => I.chargerVue(fauxClient(store(), A), {}, { stock: fauxStock(A), mesure: PAGE.mesure }), /site du compte/);
  }],
  ['17. vue : stock, prix et ventes qualifiés, jamais un nombre nu ; rien d\'inventé', async I => {
    const v = await I.chargerVue(fauxClient(store(), A), { site_id: A }, { stock: fauxStock(A), mesure: PAGE.mesure, dateReference: FIN });
    v.references.forEach(r => ['stock', 'prix_achat_ht', 'prix_vente_ht', 'ventes_fenetre', 'ventes_jour'].forEach(k =>
      assert.ok(r[k] && typeof r[k] === 'object' && typeof r[k].fiabilite === 'string', r.libelle + '.' + k + ' qualifié')));
    const u = v.references[0];
    eq(u.stock.valeur, 12); eq(u.stock.fiabilite, 'estime');
    eq(u.ventes_fenetre.valeur, 20); eq(u.ventes_fenetre.fiabilite, 'estime', '2 par jour sur 10 jours de période');
    eq(u.commande, null); eq(u.analyse, null); eq(u.delai_fournisseur_jours, null); eq(v.delai_reel_jours, null);
    eq(u.couverture.m, 'ca_attribuable_absent');
    eq(v.action.ref, u.id, 'la plus grande valeur de stock (12 x 1,25)');
    eq(v.simulateur.origine.delai_jours, MOTEUR.DELAI_FOURNISSEUR_SUPPOSE);
    eq(v.simulateur.origine.quantite, null);
    deq(v.simulateur.quantites_comparees, [10, 20, 30]);
    eq(v.references[2].stock.motif, 'stock_initial_absent');
  }],
  ['18. natures illisibles : le chargement échoue, jamais un calcul sans exclusion', async I => {
    await assert.rejects(() => I.chargerVue(fauxClient(store(), A, { produits_nature_reference: true }), { site_id: A }, { stock: fauxStock(A), mesure: PAGE.mesure }), /natures/);
  }],
  ['19. relecture : le cache du stock du site est invalidé, et lui seul', async I => {
    const stock = fauxStock(A);
    await I.chargerVue(fauxClient(store(), A), { site_id: A }, { stock, mesure: PAGE.mesure });
    deq(stock.invalidations, []);
    await I.chargerVue(fauxClient(store(), A), { site_id: A }, { stock, mesure: PAGE.mesure, relire: true });
    deq(stock.invalidations, [A]);
  }],
  ['20. aucun import de ventes : aucune référence, motif aucun_import_ventes, pas d\'action', async I => {
    const vide = store(); vide.import_batches = vide.import_batches.filter(l => l.site !== A);
    const client = fauxClient(vide, A);
    const v = await I.chargerVue(client, { site_id: A }, { stock: fauxStock(A), mesure: PAGE.mesure });
    eq(v.etat_periode.motif, 'aucun_import_ventes'); eq(v.references.length, 0); eq(v.action, null); eq(v.periode, null);
    deq(v.periodes, []); eq(v.station, 'Station fictive Alpha');
    assert.ok(!client.journal.some(q => q.table === 'products'), 'pas de lecture products sans période');
  }],
];

// ---------- mutants (règle 12.10) ----------
const MUTANTS = [
  ['1 filtre de site retiré', "const duSite = (q) => q.eq('site', site);", 'const duSite = (q) => q;'],
  ['2 superseded lu comme publié', "const publies = lotsVentes.filter(l => l.statut === 'published');", "const publies = lotsVentes.filter(l => l.statut === 'published' || l.statut === 'superseded');"],
  ['3 mesure malgré trou', '|| trou) motifs.push', ') motifs.push'],
  ['4 aucun_import_ventes sans libellé', "explication: libelle('aucun_import_ventes')", "explication: ''"],
  ['5 borne exclusive', 'Math.round((b - a) / 86400000) + 1;', 'Math.round((b - a) / 86400000);'],
  ['6 réel et théorique additionnés', 'entree.stock_initial = qualifie(num(t.quantite), ESTIME, h);', 'entree.stock_initial = qualifie(num(t.quantite) + (r && num(r.quantite) !== null ? num(r.quantite) : 0), ESTIME, h);'],
  ['7 stock tiré de stock_releves', 'const pLots = lireLots();', "await duSite(client.from('stock_releves').select('*'));\n    const pLots = lireLots();"],
  ['8 périodes recouvrantes additionnées', 'const garder = lignes.map(r => jourIso(r.periode_debut) === per.debut && jourIso(r.periode_fin) === per.fin);', 'const garder = lignes.map(() => true);'],
  ['9 période sans lot rendue ND', 'if (!lot && !(a && a.aLignes)) {', 'if (!lot) {'],
  ['10 publication_deconseillee ignorée', "qualite.decision_recommandee === 'publication_deconseillee' || ", ''],
  ['11 date d\'import utilisée comme date d\'achat', "jours_disponibles: nonDisponible('disponibilite_inconnue'),", "jours_disponibles: nonDisponible('disponibilite_inconnue'), date_livraison: qualifie(per.debut, MESURE, []),"],
  ['12 requête dans la boucle', ".eq('import_batches.site', site).in('batch_id', ids));",
    ".eq('import_batches.site', site).in('batch_id', ids));\n      for (const id of ids) await lire('import_quality_reports', () => client.from('import_quality_reports').select(COLONNES_QUALITE).eq('batch_id', id));"],
  ['13 délai 30 en dur', 'const delai = MOTEUR.DELAI_FOURNISSEUR_SUPPOSE;', 'const delai = 30;'],
  ['14 lecture import_rows_raw', 'const pLots = lireLots();', "await duSite(client.from('import_rows_raw').select('*'));\n    const pLots = lireLots();"],
  ['16 nom d\'un autre site accepté', 'if (!row || row.site_id !== site) return repli;', 'if (!row) return repli;'],
  ['17 nom lu sans filtre de site', ".eq('site_id', site).maybeSingle();", '.limit(1).maybeSingle();'],
  ['18 nom vide affiché', 'return nom || repli;', 'return nom;'],
  ['19 qualité sans filtre de site', ".eq('import_batches.site', site).in('batch_id', ids));", ".in('batch_id', ids));"],
  ['20 natures en échec ignorées', "if (n === null) throw new Error('NexusAchatsImport : lecture des natures en échec');", ''],
  ['21 stock en nombre nu dans la vue', 'stock: e.stock_initial, prix_achat_ht: e.pa_ht,', 'stock: valeurDe(e.stock_initial), prix_achat_ht: e.pa_ht,'],
  ['22 période la plus ancienne par défaut', '(publiees[0] ? { debut: publiees[0].debut, fin: publiees[0].fin } : null)', '(publiees.length ? { debut: publiees[publiees.length - 1].debut, fin: publiees[publiees.length - 1].fin } : null)'],
  ['23 relecture sans invalidation', 'if (d.relire && d.stock && d.stock.invaliderCache) d.stock.invaliderCache(site);', ''],
  ['24 fenêtre de ventes en nombre nu', ": qualifie(num(vj.valeur) * fenetre, ESTIME,", ": (num(vj.valeur) * fenetre) || qualifie(0, ESTIME,"],
  ['15 entrée en nombre nu', 'pv_ht: pv === null ? nonDisponible(\'prix_vente_absent\') : qualifie(pv, MESURE, []),', 'pv_ht: pv === null ? nonDisponible(\'prix_vente_absent\') : pv,'],
];

async function jouer(src) {
  const I = chargerAdaptateur(src);
  I.__source = src;
  const echecs = [];
  for (const [nom, f] of EPREUVES) {
    try { await f(I); } catch (e) { echecs.push(nom + ' : ' + (e && e.message)); }
  }
  return echecs;
}

(async () => {
  const echecs = await jouer(SOURCE);
  if (echecs.length) { echecs.forEach(e => console.error('ÉCHEC ' + e)); process.exit(1); }
  const survivants = [];
  for (const [nom, avant, apres] of MUTANTS) {
    const n = SOURCE.split(avant).length - 1;
    if (n !== 1) { console.error('ANCRE ' + nom + ' : ' + n + ' occurrence(s)'); process.exit(1); }
    const e = await jouer(SOURCE.replace(avant, () => apres));
    if (!e.length) survivants.push(nom);
  }
  if (survivants.length) { survivants.forEach(s => console.error('MUTANT SURVIVANT ' + s)); process.exit(1); }
  console.log('PASS test_achats_pa3_import_20261216 : ' + EPREUVES.length + ' épreuves vertes, ' + MUTANTS.length + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
