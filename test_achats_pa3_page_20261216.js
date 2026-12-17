// PA-3 « Branchement d'Optima aux imports » : épreuve de la page branchée (fiche #639).
// La page est servie depuis l'arbre construit avec le VRAI adaptateur nexus-achats-import.js. Seul le client Supabase est simulé :
// un magasin en mémoire (deux sites fictifs A et B), une RLS simulée (le manager ne voit que son site, le créateur voit tout),
// et un journal de chaque requête (table, filtres) lu par l'épreuve. Aucune lecture de base, aucun outil Supabase, valeurs fictives.
// Vérifié : filtre de site sur chaque requête ; nom de station du site du compte seulement (créateur compris), repli sur l'identifiant ;
// une lecture par source à l'ouverture ; nombre de requêtes indépendant du nombre de références ; changement de période ;
// relecture au retour sur l'onglet seulement si un import a été publié ; manager admis ; cas sans période ; échec des natures écrit.
// Mode 1 (Guardian 7779088042, 7780203099), horloge figée au 20/11/2026 : date du relevé et « pas le stock d'aujourd'hui », âge et
// période couverte, analyse historique selon l'horizon, horizon recalculé sans relecture, saisie libre, périmètre analysé (taux,
// comptes par motif, quantités contradictoires), marqueur de fin d'horizon, axe qui part du relevé, filtre de site des lectures du mode 1.
// Vue d'ensemble pilotée par le mode 1 (Guardian 7783579709) : quatre cartes sans carte non disponible, Immobilisation égale à l'agrégat
// du moteur, à examiner non vide, une ligne par référence du relevé (Vue et Assortiment), compteurs égaux à ceux du moteur, aucune
// « échéance », aucune section séparée, simulateur prérempli avec pastilles. Période hors circuit d'import (Guardian 7783603140) :
// référence identifiée et valorisée, prix d'achat Estimé, ligne du périmètre, aucune lecture de plus.
// Chaque règle a son mutant (adaptateur ou page modifiés), qui doit être détecté. Sans Playwright ou sans arbre construit : SAUTÉE et dit.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0, echecs = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; echecs++; return false; } n++; console.log('  ok  ' + m); return true; }
const fin = (saute) => { console.log((saute ? 'SAUTÉE ' : '') + 'test_achats_pa3_page : ' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); };

const PAGE = L('NEXUS-Achats-v1.html'), IMPORT = L('nexus-achats-import.js'), MOTEUR = L('nexus-achats-moteur.js');
const A = 'site-fictif-a', B = 'site-fictif-b';
const DEB = '2026-11-01', FIN = '2026-11-10', DEB0 = '2026-10-22', FIN0 = '2026-10-31';
const NOM_A = 'Station fictive Alpha', NOM_B = 'Station fictive Beta';
const DEB1 = '2026-11-11', DEBX = '2026-10-14', FINX = '2026-10-21', HORLOGE = '2026-11-20T10:00:00';

// ---------- magasin fictif ----------
function store(nArticles, opt) {
  const o = opt || {}; let id = 0; const products = [];
  const ligne = (site, i, k, deb, fin) => ({ id: ++id, site, categorie: 'Rayon fictif', article: 'Article fictif ' + String(i).padStart(3, '0'), code_barres: null,
    ca: 10 * k * (1 + i % 3) * 2, marge: 10 * k * (1 + i % 3) * 0.75, prix_achat: 1.25, prix_vente: 2, tva: 20, quantite: 10 * k * (1 + i % 3), periode_debut: deb, periode_fin: fin });
  for (const [site, k] of [[A, 1], [B, 3]]) for (let i = 1; i <= nArticles; i++) { products.push(ligne(site, i, k, DEB, FIN)); products.push(ligne(site, i, k, DEB0, FIN0)); }
  for (const site of [A, B]) products.push(Object.assign(ligne(site, 999, 1, DEB, FIN), { article: 'Service fictif' }));
  const lot = (lid, site, statut, debut, fin, publie_le, intention) => ({ id: lid, site, intention: intention || 'ventes_catalogue', statut, periode_debut: debut, periode_fin: fin, publie_le });
  const s = {
    products,
    import_batches: o.sansLot ? [] : [lot('a0', A, 'published', DEB0, FIN0, '2026-11-01T08:00:00Z'), lot('a1', A, 'published', DEB, FIN, '2026-11-11T08:00:00Z'),
      lot('b0', B, 'published', DEB0, FIN0, '2026-11-01T08:00:00Z'), lot('b1', B, 'published', DEB, FIN, '2026-11-20T08:00:00Z')],
    import_quality_reports: [{ batch_id: 'a1', decision_recommandee: 'publication_recommandee', jours_manquants: [] }, { batch_id: 'b1', decision_recommandee: 'publication_deconseillee', jours_manquants: ['2026-11-03'] }],
    produits_nature_reference: [A, B].map((site) => ({ id: 'n-' + site, site, article: 'Service fictif', nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' })),
    // L'autre site vient en premier : une lecture sans filtre de site le rencontre d'abord.
    sites: [{ site_id: B, nom_entreprise: NOM_B }, { site_id: A, nom_entreprise: NOM_A }].filter((r) => !(o.sansNomA && r.site_id === A)),
    import_remplacements: [],
  };
  // Mode 1 : relevé du 11/11 (quantités fictives), une période de plus (14/10 au 21/10 : 28 jours jointifs avant le relevé),
  // un lot de stock publié par site et un doublon du fichier dont la quantité contredit la ligne gardée (site A, article 002).
  if (o.mode1) {
    const R1 = DEB1;
    for (const [site, k] of [[A, 1], [B, 3]]) for (let i = 1; i <= nArticles; i++) products.push(ligne(site, i, k, DEBX, FINX));
    s.import_batches.push(lot('a00', A, 'published', DEBX, FINX, '2026-10-22T08:00:00Z'), lot('b00', B, 'published', DEBX, FINX, '2026-10-22T08:00:00Z'),
      Object.assign(lot('sA', A, 'published', null, null, R1 + 'T09:00:00Z', 'stock_theorique'), { date_releve: R1 }),
      Object.assign(lot('sB', B, 'published', null, null, R1 + 'T09:00:00Z', 'stock_theorique'), { date_releve: R1 }));
    s.stock_releves = [];
    // Guardian 7787424248 (B1) : un relevé du site A assez lourd pour que plus de cinq références restent à examiner.
    for (const [site, q] of [[A, o.grandReleve ? 2000 : 20], [B, 500]]) for (let i = 1; i <= Math.min(nArticles, 12); i++) s.stock_releves.push({ id: site + '-r' + i, site, releve_le: R1 + 'T07:00:00Z', importe_le: R1 + 'T09:00:00Z',
      categorie: 'Rayon fictif', article: 'Article fictif ' + String(i).padStart(3, '0'), code_barres: null, quantite_theorique: q });
    // B2/B3 : une référence à stock nul et une à stock négatif (site A), écartées avant le rapprochement et hors du dénominateur du taux.
    for (const [n, q] of [['900', 0], ['901', -3]]) s.stock_releves.push({ id: A + '-r' + n, site: A, releve_le: R1 + 'T07:00:00Z', importe_le: R1 + 'T09:00:00Z',
      categorie: 'Rayon fictif', article: 'Article fictif ' + n, code_barres: null, quantite_theorique: q });
    // Guardian 7783579709 : une référence relevée, au prix connu par une période publiée, sans aucune vente observée (besoin égal à sa valeur).
    if (o.sansVente) { products.push(Object.assign(ligne(A, 960, 1, DEB, FIN), { ca: 0, marge: 0, quantite: 0 }));
      s.stock_releves.push({ id: A + '-r960', site: A, releve_le: R1 + 'T07:00:00Z', importe_le: R1 + 'T09:00:00Z', categorie: 'Rayon fictif', article: 'Article fictif 960', code_barres: null, quantite_theorique: 20 }); }
    // Guardian 7783603140 : une période products sans aucun lot (hors circuit d'import, close avant le relevé) identifie l'article 950.
    if (o.horsCircuit) { products.push(ligne(A, 950, 1, '2026-09-01', '2026-09-30'));
      s.stock_releves.push({ id: A + '-r950', site: A, releve_le: R1 + 'T07:00:00Z', importe_le: R1 + 'T09:00:00Z', categorie: 'Rayon fictif', article: 'Article fictif 950', code_barres: null, quantite_theorique: 4 }); }
    s.import_row_results = [{ batch_id: 'sA', numero_ligne: 14, statut: 'doublon_fichier', cle_metier: 'x', valeurs: { article: 'Article fictif 002', code_barres: null, quantite_theorique: '7' } },
      { batch_id: 'sB', numero_ligne: 3, statut: 'doublon_fichier', cle_metier: 'y', valeurs: { article: 'Article fictif 003', code_barres: null, quantite_theorique: '1' } }];
  }
  const etats = {};
  for (const [site, q] of [[A, 12], [B, 300]]) etats[site] = Array.from({ length: nArticles }, (_, i) => ({ produit_id: site + '-' + (i + 1), site, designation: 'Article fictif ' + String(i + 1).padStart(3, '0'), code_barres: null, actif: true, stock_theorique: q, stock_theorique_le: '2026-11-09' }));
  return { s, etats };
}

// ---------- client simulé (injecté à la place de supabase-js) ----------
// window.__MAG = { s, etats }, window.__RLS = site vu par la RLS (null : créateur), window.__PANNES = { table: true }. Journal : window.__REQ.
const STUB = `(() => {
  const REQ = window.__REQ = [];
  const mag = () => window.__MAG, rls = () => window.__RLS || null;
  const lotDe = (id) => (mag().s.import_batches || []).find((l) => l.id === id);
  const siteDe = (r) => r.site !== undefined ? r.site : r.site_id !== undefined ? r.site_id : (lotDe(r.batch_id) || {}).site;
  const champ = (r, k) => k.split('.').reduce((o, x) => (o === null || o === undefined ? undefined : o[x]), r);
  const executer = (q) => {
    if (q.table === 'employees') return [window.__EMP];
    if ((window.__PANNES || {})[q.table]) throw new Error('panne simulée ' + q.table);
    const src = mag().s[q.table]; if (!src) return [];
    let rows = src.filter((r) => !rls() || siteDe(r) === rls()).map((r) => Object.assign({}, r));
    const sel = (q.ops.find((o) => o[0] === 'select') || [])[1] || '';
    if (/import_batches!inner\\(/.test(sel)) rows = rows.filter((r) => lotDe(r.batch_id)).map((r) => { const l = lotDe(r.batch_id); return Object.assign(r, { import_batches: { site: l.site, intention: l.intention, statut: l.statut, date_releve: l.date_releve || null } }); });
    let de = 0, a = Infinity;
    q.ops.forEach(([op, k, v]) => {
      if (op === 'eq') rows = rows.filter((r) => champ(r, k) === v);
      else if (op === 'in') rows = rows.filter((r) => v.includes(r[k]));
      else if (op === 'gte') rows = rows.filter((r) => champ(r, k) !== null && champ(r, k) !== undefined && String(champ(r, k)) >= String(v));
      else if (op === 'lte') rows = rows.filter((r) => champ(r, k) !== null && champ(r, k) !== undefined && String(champ(r, k)) <= String(v));
      else if (op === 'order') rows = rows.slice().sort((x, y) => (String(x[k]) < String(y[k]) ? -1 : String(x[k]) > String(y[k]) ? 1 : 0) * (v && v.ascending === false ? -1 : 1));
      else if (op === 'range') { de = k; a = v + 1; } else if (op === 'limit') { a = de + k; }
    });
    return rows.slice(de, a);
  };
  const reponse = (q, unique) => { try { const d = executer(q); if (!unique) return { data: d, error: null }; return d.length > 1 ? { data: null, error: { message: 'plusieurs lignes' } } : { data: d[0] || null, error: null }; } catch (e) { return { data: null, error: { message: e.message } }; } };
  const interdit = (nom) => () => { throw new Error('écriture interdite : ' + nom); };
  window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({}) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
    rpc: async (nom, args) => { REQ.push({ table: 'rpc:' + nom, ops: [['args', args]] });
      if (nom === 'nexus_stock_lire_etat') { const site = args && args.p_site; return { data: (rls() && rls() !== site) ? [] : (mag().etats[site] || []), error: null }; }
      return { data: null, error: null }; },
    from(table) {
      const q = { table, ops: [] }; REQ.push(q);
      const b = { select(c) { q.ops.push(['select', c]); return b; }, eq(k, v) { q.ops.push(['eq', k, v]); return b; }, in(k, v) { q.ops.push(['in', k, v]); return b; },
        order(k, o) { q.ops.push(['order', k, o]); return b; }, range(x, y) { q.ops.push(['range', x, y]); return b; }, limit(x) { q.ops.push(['limit', x]); return b; },
        is(k, v) { q.ops.push(['is', k, v]); return b; }, or(f) { q.ops.push(['or', f]); return b; }, gte(k, v) { q.ops.push(['gte', k, v]); return b; }, lte(k, v) { q.ops.push(['lte', k, v]); return b; },
        single() { q.ops.push(['single']); return Promise.resolve(reponse(q, true)); }, maybeSingle() { q.ops.push(['maybeSingle']); return Promise.resolve(reponse(q, true)); },
        insert: interdit('insert'), update: interdit('update'), upsert: interdit('upsert'), delete: interdit('delete'),
        then(ok, ko) { return Promise.resolve(reponse(q, false)).then(ok, ko); } };
      return b;
    } }) };
})();`;

const EMP = { manager: { id: 'u2', username: 'm', nom: 'Manager fictif', role: 'manager', est_createur: false, site_id: A },
  createur: { id: 'u1', username: 'c', nom: 'Créateur fictif', role: 'manager', est_createur: true, site_id: A },
  gerant: { id: 'u3', username: 'g', nom: 'Gérant fictif', role: 'gerant', est_createur: false, site_id: A } };
const SOURCES = ['import_batches', 'import_remplacements', 'produits_nature_reference', 'products', 'import_quality_reports', 'rpc:nexus_stock_lire_etat'];

(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('  SAUTÉ  Playwright indisponible. L\'épreuve n\'est PAS comptée verte.'); fin(true); return; } }
  if (!fs.existsSync(path.join(__dirname, 'nexus-config.js'))) { console.log('  SAUTÉ  arbre non construit (nexus-config.js absent). L\'épreuve n\'est PAS comptée verte.'); fin(true); return; }
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const serveur = (over) => new Promise((res) => { const journal = []; const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, ''); journal.push(u); const f = path.join(__dirname, u); if (f.indexOf(__dirname) !== 0) { r.statusCode = 403; return r.end(); }
    const o = (over || {})[u]; if (o !== undefined) { r.setHeader('content-type', MIME[path.extname(u)] || 'text/plain'); return r.end(o); }
    if (!u || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0, () => res({ port: s.address().port, journal, fermer: () => new Promise((ff) => s.close(ff)) })); });
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('  SAUTÉ  Chromium indisponible. L\'épreuve n\'est PAS comptée verte.'); fin(true); return; }

  // Ouvre la page ; rend l'état lu : journal des requêtes, nom de station, textes, erreurs.
  const ouvrir = async (srv, o) => {
    const ctx = await nav.newContext({ viewport: { width: 1280, height: 900 } });
    if (o.horloge) await ctx.clock.setFixedTime(new Date(o.horloge));
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
    const m = store(o.n || 12, o.mag);
    await ctx.addInitScript((a) => { window.__EMP = a.emp; window.__MAG = a.mag; window.__RLS = a.rls; window.__PANNES = a.pannes || {}; try { localStorage.setItem('nexus_theme', 'sombre'); } catch (e) { /* sans stockage */ } },
      { emp: EMP[o.role || 'manager'], mag: m, rls: o.role === 'createur' ? null : A, pannes: o.pannes });
    // Espion : la dernière vue du moteur (vueMode1) et l'agrégat qu'elle lit, pour comparer la page au moteur sans rien recalculer.
    if (o.espion) await ctx.addInitScript(() => { let api; Object.defineProperty(window, 'NexusAchatsMoteur', { configurable: true, get: () => api, set: (v) => {
      const f = v.vueMode1; api = Object.assign({}, v, { vueMode1: (ag, lib) => { const r = f(ag, lib); window.__VUE_M1 = { ag: JSON.parse(JSON.stringify(ag)), vue: JSON.parse(JSON.stringify(r)) }; return r; } }); } }); });
    const p = await ctx.newPage(); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.port + '/NEXUS-Achats-v1.html', { waitUntil: 'load' });
    await p.waitForFunction(() => { const c = document.getElementById('achCorps'); return c && c.getAttribute('data-synthese') === 'pret'; }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(400);
    // PA-6 : le tableau vit dans Assortiment et affiche 10 lignes ; ces épreuves lisent toutes les lignes (le repli est éprouvé dans test_achats_pa6).
    await p.evaluate(() => { const t = document.getElementById('tab-assortiment'); if (t) { t.click(); const b = document.querySelector('#pan-assortiment [data-tout]'); if (b) b.click(); document.getElementById('tab-vue').click(); } }).catch(() => {});
    await p.waitForTimeout(100);
    return { ctx, p, erreurs };
  };
  const etat = (p) => p.evaluate(() => ({ req: JSON.parse(JSON.stringify(window.__REQ || [])), station: (document.querySelector('[data-station]') || {}).textContent || null,
    texte: document.body.innerText, alerte: (document.querySelector('#achCorps [role="alert"]') || {}).textContent || null, kpi: [...document.querySelectorAll('.ach-kpi-val')].map((e) => e.innerText.trim()),
    periodes: [...document.querySelectorAll('#achPeriode option')].map((e) => e.value), lignes: document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length }));
  const filtreSite = (q, site) => q.table === 'employees' || (q.table.indexOf('rpc:') === 0 ? q.ops.some((o) => o[0] === 'args' && o[1] && o[1].p_site === site)
    : q.ops.some((o) => o[0] === 'eq' && ['site', 'site_id', 'import_batches.site'].indexOf(o[1]) >= 0 && o[2] === site));
  const compte = (req, t) => req.filter((q) => q.table === t).length;
  const M1 = { role: 'manager', mag: { mode1: true }, horloge: HORLOGE };
  // Valeur du stock relevé du site A : 12 références × 20 unités × 1,25 € de prix d'achat (fictif), la référence contradictoire écartée : 11 × 25 €.
  const VALEUR_A = '275,00 €';
  const m1 = (p) => p.evaluate(() => { const q = (s) => document.querySelector(s); const t = (s) => ((q(s) || {}).textContent || '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
    const fin = q('[data-marqueur-fin]'); const pr = [...document.querySelectorAll('[data-horizon][aria-pressed="true"]')].map((b) => b.getAttribute('data-horizon')).join(',');
    const axe = [...document.querySelectorAll('[data-graphe-m1] text.ach-g-axe')].filter((e) => e.getAttribute('text-anchor') === 'middle');
    return { req: JSON.parse(JSON.stringify(window.__REQ || [])), releve: t('[data-releve]'), age: t('[data-age]'), historique: !!q('[data-historique]'), observation: t('[data-observation]'),
      marqueur: fin && fin.nextElementSibling ? fin.nextElementSibling.textContent : null, axe0: axe[0] ? axe[0].textContent : null, pressed: pr,
      valeur: (() => { const e = q('[data-m1="valeur_stock"] .mnt'); return e ? e.getAttribute('aria-label').replace(/[\u00a0\u202f]/g, ' ').trim() : t('[data-m1="valeur_stock"]'); })(), ca: t('[data-m1="ca_prevu"]') }; });
  const ME = Object.assign({}, M1, { espion: true }), MSV = Object.assign({}, ME, { mag: { mode1: true, sansVente: true } });
  const montant = (t) => Number(String(t || '').replace(/[^\d,-]/g, '').replace(',', '.'));
  // Lecture de la vue pilotée : cartes, à examiner, lignes et compteurs du tableau, sections, périmètre ; la vue du moteur à côté.
  const vueM1Page = (p) => p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s  ]+/g, ' ').trim();
    const kpis = [...document.querySelectorAll('#pan-vue .ach-kpi')];
    const pills = {}; document.querySelectorAll('#pan-assortiment [data-zone-tableau] [data-filtre]').forEach((b) => { const m = /\((\d+)\)/.exec(T(b.querySelector('.ach-filtre-n'))); pills[b.getAttribute('data-filtre')] = m ? Number(m[1]) : null; });
    const action = document.querySelector('#pan-vue [aria-label="Action prioritaire"]');
    return { kpis: kpis.length, kpiNd: kpis.filter((k) => k.querySelector('.ach-kpi-val [data-nd]') || /Non disponible/.test(T(k.querySelector('.ach-kpi-val')))).length,
      valeur: (() => { const e = document.querySelector('[data-m1="valeur_stock"] .mnt'); return e ? e.getAttribute('aria-label').replace(/[\u00a0\u202f]/g, ' ').trim() : T(document.querySelector('[data-m1="valeur_stock"]')); })(), examiner: document.querySelectorAll('[data-a-examiner] li').length, faits: action ? [...action.querySelectorAll('.ach-fait-lib')].map(T) : [],
      lignes: document.querySelectorAll('#pan-assortiment .ach-lg[data-ligne-m1]').length, lignesVente: document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]:not([data-ligne-m1])').length,
      nd: [...document.querySelectorAll('#pan-assortiment .ach-lg[data-ligne-m1] [data-situation="non_determinee"]')].map((e) => T(e)).filter((t) => /Non déterminée : /.test(t)).length,
      pills, echeance: /[ée]ch[ée]ance/i.test(document.getElementById('pan-vue').innerText), section: !!document.querySelector('section#achMode1, section[aria-label="Stock relevé"]'),
      anomalie: T(document.querySelector('[data-stock-negatif]')), hors: T(document.querySelector('[data-hors-circuit]')), spy: window.__VUE_M1 || null }; });
  const lectureNom = (req) => req.filter((q) => q.table === 'sites' && q.ops.some((o) => o[0] === 'select' && /nom_entreprise/.test(o[1])));

  // Règles, sous forme de fonctions qui rendent un verdict (pour être rejouées sur les mutants).
  const R = {
    filtre: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'createur' }); const d = await etat(p); await ctx.close(); const sans = d.req.filter((q) => !filtreSite(q, A)); return { ok: d.req.length > 5 && sans.length === 0, detail: sans.map((q) => q.table).join(', ') || d.req.length + ' requêtes' }; },
    // Sans montant d'achat, la couverture n'est pas calculable : la carte porte un tiret et le reste de la page s'affiche.
    couvertureAbsente: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' }); const d = await etat(p); const nd = await p.evaluate(() => !!document.querySelector('[data-carte="couverture"] .ach-kpi-val [data-nd]')); await ctx.close(); return { ok: d.kpi.length === 4 && nd && !d.alerte, detail: d.kpi.length + ' indicateur(s), tiret ' + (nd ? 'présent' : 'absent') }; },
    nomCreateur: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'createur' }); const d = await etat(p); await ctx.close(); return { ok: d.station === NOM_A && d.texte.indexOf(NOM_B) < 0, detail: d.station }; },
    nomRepli: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'createur', mag: { sansNomA: true } }); const d = await etat(p); await ctx.close(); return { ok: d.station === A && d.texte.indexOf(NOM_B) < 0, detail: d.station }; },
    uneLecture: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' }); const d = await etat(p); await ctx.close(); const c = SOURCES.map((t) => compte(d.req, t)); return { ok: c.every((x) => x === 1) && lectureNom(d.req).length >= 1 && compte(d.req, 'import_batches') === 1, detail: SOURCES.map((t, i) => t + '=' + c[i]).join(' ') }; },
    parReference: async (srv) => { const r = []; for (const nArt of [5, 1500]) { const { ctx, p } = await ouvrir(srv, { role: 'manager', n: nArt }); const d = await etat(p); await ctx.close(); r.push(d.req.filter((q) => q.table !== 'products').length, compte(d.req, 'products')); }
      return { ok: r[0] === r[2] && r[1] === 1 && r[3] === 2, detail: 'hors products ' + r[0] + ' puis ' + r[2] + ' ; products ' + r[1] + ' puis ' + r[3] + ' (pages de 1000)' }; },
    periode: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' }); const d0 = await etat(p); await p.selectOption('#achPeriode', DEB0 + '_' + FIN0); await p.waitForTimeout(700); const d1 = await etat(p); await ctx.close();
      const nouv = d1.req.slice(d0.req.length).filter((q) => q.table === 'products'); return { ok: d0.periodes.indexOf(DEB0 + '_' + FIN0) >= 0 && nouv.length === 1 && nouv[0].ops.some((o) => o[0] === 'eq' && o[1] === 'periode_debut' && o[2] === DEB0) && nouv.every((q) => filtreSite(q, A)), detail: nouv.length + ' lecture(s) products' }; },
    retour: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' });
      const bascule = (v) => p.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, v);
      const n0 = (await etat(p)).req.length; await bascule('hidden'); await p.waitForTimeout(200); await bascule('visible'); await p.waitForTimeout(500);
      const d1 = await etat(p); const sansPub = d1.req.slice(n0); await bascule('hidden'); await p.waitForTimeout(200);
      await p.evaluate(() => { window.__MAG.s.import_batches.push({ id: 'a2', site: 'site-fictif-a', intention: 'ventes_catalogue', statut: 'published', periode_debut: '2026-11-11', periode_fin: '2026-11-20', publie_le: '2026-11-21T08:00:00Z' }); });
      await bascule('visible'); await p.waitForTimeout(800); const d2 = await etat(p); await ctx.close(); const apres = d2.req.slice(d1.req.length);
      return { ok: sansPub.every((q) => q.table === 'import_batches') && compte(sansPub, 'products') === 0 && compte(apres, 'products') === 1 && compte(apres, 'rpc:nexus_stock_lire_etat') === 1 && apres.every((q) => filtreSite(q, A)) && d2.periodes.indexOf('2026-11-11_2026-11-20') >= 0,
        detail: 'sans publication : ' + sansPub.map((q) => q.table).join(', ') + ' ; après publication : ' + compte(apres, 'products') + ' lecture products, ' + compte(apres, 'rpc:nexus_stock_lire_etat') + ' lecture stock' }; },
    // C2 (revue de Guardian sur PA-3) : le badge de la zone de contexte dit de quoi il parle, la fiabilité de l'import de la période.
    ctxFiab: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' }); const t = await p.evaluate(() => { const e = document.querySelector('.opt-bandeau [data-ctx-fiab]'); return e ? e.getAttribute('data-ctx-fiab') + '|' + e.innerText.trim() : ''; }); await ctx.close(); return { ok: /^periode\|Fiabilité de l'import de la période : \S/.test(t), detail: t || 'aucun badge nommé' }; },
    // Mode 1 : le relevé est daté, n'est jamais présenté comme le stock du jour ; âge, période couverte, observation des ventes, marqueur, axe.
    m1Releve: async (srv) => { const { ctx, p, erreurs } = await ouvrir(srv, M1); const d = await m1(p); await ctx.close();
      return { ok: erreurs.length === 0 && /Stock relevé le 11\/11\/2026, il y a 9 jours : ce n'est pas le stock d'aujourd'hui/.test(d.releve) && /il y a 9 jours|9\s*jours/.test(d.age) && /Période couverte : du 11\/11\/2026 au 11\/12\/2026/.test(d.age)
        && !d.historique && /du 14\/10\/2026 au 10\/11\/2026 \(28\s*jours\)/.test(d.observation) && d.marqueur === 'Horizon de 30 jours (hypothèse)' && d.axe0 === '11/11' && d.valeur && d.pressed === '30',
        detail: [d.releve, d.age, d.observation, d.marqueur, 'axe ' + d.axe0, 'valeur ' + d.valeur, 'bouton ' + d.pressed, erreurs[0] || ''].join(' | ') }; },
    // Horizon : raccourci et saisie libre recalculent tout ensemble, sans aucune lecture ; un horizon court rend l'analyse historique.
    m1Horizon: async (srv) => { const { ctx, p } = await ouvrir(srv, M1); const d0 = await m1(p); await p.click('[data-horizon="15"]'); await p.waitForTimeout(150); const d1 = await m1(p);
      await p.fill('#achHorizon', '5'); await p.waitForTimeout(150); const d2 = await m1(p); await ctx.close(); const nouv = d2.req.slice(d0.req.length);
      return { ok: nouv.length === 0 && d1.marqueur === 'Horizon de 15 jours (hypothèse)' && d1.pressed === '15' && d1.ca !== d0.ca && !d1.historique && d2.marqueur === 'Horizon de 5 jours (hypothèse)' && d2.historique && d2.pressed === '' && /au 16\/11\/2026/.test(d2.age),
        detail: nouv.length + ' lecture(s) ; ' + [d0.ca, d1.ca, d2.ca].join(' / ') + ' ; ' + d1.marqueur + ' ; ' + d2.marqueur + ' ; historique ' + d1.historique + '/' + d2.historique }; },
    // Périmètre : masqué par défaut ; ouvert, il le reste quand l'horizon change, et montre les deux taux et un compte par motif, dont les quantités contradictoires.
    m1Perimetre: async (srv) => { const { ctx, p } = await ouvrir(srv, M1); const cache = await p.evaluate(() => document.getElementById('achPerimetre').hidden); await p.click('[data-perimetre]'); await p.waitForTimeout(100);
      const ouvert = await p.evaluate(() => !document.getElementById('achPerimetre').hidden); await p.click('[data-horizon="45"]'); await p.waitForTimeout(150);
      const v = await p.evaluate(() => { const e = document.getElementById('achPerimetre'); const lig = (m) => { const t = e.querySelector('tr[data-motif-m1="' + m + '"] [data-nombre]'); return t ? t.textContent.trim() : null; };
        return { cache: e.hidden, exp: document.querySelector('[data-perimetre]').getAttribute('aria-expanded'), tv: (e.querySelector('[data-taux="valorisation"]') || {}).textContent || '', tr: (e.querySelector('[data-taux="rapprochement"]') || {}).textContent || '',
          contra: lig('quantites_contradictoires'), sr: (e.querySelector('[data-stock-releve]') || {}).textContent || '', contraTexte: (e.querySelector('[data-contradictions]') || {}).textContent || '', texte: e.innerText }; }); await ctx.close();
      const decompte = /Références du relevé : 14, dont 12 références à stock positif, 1 à stock nul et 1 à stock négatif/.test(v.sr.replace(/\s+/g, ' '));
      const regle = /catalogue de toutes vos périodes de ventes publiées closes au plus tard le jour du relevé/.test(v.texte) && /jamais celui d'une période postérieure au relevé/.test(v.texte) && /Seule une référence introuvable dans tout ce catalogue est dite absente/.test(v.texte);
      const mp = /dont (\d+) références? à stock positif/.exec(v.sr), mt = /sur (\d+) références à stock positif/.exec(v.tv);
      return { ok: decompte && regle && mp && mt && mp[1] === mt[1] && cache && ouvert && !v.cache && v.exp === 'true' && /%/.test(v.tv) && /%/.test(v.tr) && v.contra === '1' && /1 référence aux quantités contradictoires/.test(v.contraTexte) && /Quantités contradictoires dans le relevé importé/.test(v.texte),
        detail: 'règle ' + regle + ' ; ' + v.sr.trim() + ' ; masqué ' + cache + ', ouvert ' + ouvert + ', après horizon ' + !v.cache + ' ; ' + v.tv.trim() + ' ; ' + v.tr.trim() + ' ; contradictoires ' + v.contra }; },
    // Lectures du mode 1 : filtre de site explicite (créateur, qui voit tout), une seule lecture des doublons, aucune relecture à l'ouverture.
    m1Filtre: async (srv) => { const { ctx, p } = await ouvrir(srv, Object.assign({}, M1, { role: 'createur' })); const d = await etat(p); const val = (await m1(p)).valeur; await ctx.close();
      const m1q = d.req.filter((q) => ['stock_releves', 'import_row_results'].indexOf(q.table) >= 0 || (q.table === 'products' && q.ops.some((o) => o[0] === 'lte' && o[1] === 'periode_fin')));
      const sans = m1q.filter((q) => !filtreSite(q, A));
      return { ok: m1q.length === 4 && sans.length === 0 && compte(d.req, 'import_row_results') === 1 && val === VALEUR_A, detail: m1q.length + ' lectures du mode 1, ' + (sans.map((q) => q.table).join(', ') || 'toutes filtrées') + ' ; valeur ' + val }; },
    // Guardian 7783579709 : sans livraison, la vue d'ensemble est le mode 1 ; chaque nombre et chaque compte vient de la vue du moteur.
    m1Vue: async (srv) => { const { ctx, p, erreurs } = await ouvrir(srv, MSV); const v = await vueM1Page(p);
      await p.click('#tab-assortiment'); await p.waitForTimeout(200); const assort = await p.evaluate(() => document.querySelectorAll('#pan-assortiment .ach-lg[data-ligne-m1]').length);
      await p.evaluate(() => document.querySelector('#pan-assortiment .ach-lg [data-det]').click()); await p.waitForTimeout(150); await p.click('#pan-assortiment [data-simuler]'); await p.waitForTimeout(200);
      const sim = await p.evaluate(() => { const s = document.querySelector('#pan-simulateur [data-pastilles-m1]'); return s && !document.getElementById('pan-simulateur').hidden ? [...s.querySelectorAll('.ach-fiab')].map((e) => e.getAttribute('data-niveau')).join(',') : ''; });
      await ctx.close();
      const vu = v.spy && v.spy.vue, F = ['couverts', 'partiellement_couverts', 'donnees_a_completer', 'prix_achat_a_completer', 'sans_vente_observee'];
      const cptOk = !!vu && F.every((f) => v.pills[f] === vu.compteurs[f]) && Object.keys(v.pills).every((k) => k === 'toutes' || F.indexOf(k) >= 0);
      const besoin = !!vu && vu.lignes.some((l) => l.besoin && l.besoin.valeur > 0);
      const immo = !!v.spy && v.spy.ag.valeur_stock && v.spy.ag.valeur_stock.valeur === 300 && montant(v.valeur) === 300;
      const exclues = vu ? vu.lignes.filter((l) => l.exclusion).length : -1;
      return { ok: erreurs.length === 0 && v.kpis === 4 && v.kpiNd === 0 && immo && besoin && v.examiner > 0 && v.examiner === Math.min(5, vu.a_examiner.length)
        && v.lignes === 15 && v.lignes === vu.lignes.length && v.lignesVente === 0 && assort === 15 && v.nd === 3 && v.nd === exclues && cptOk && v.pills.sans_vente_observee === 1 && !('ruptures_identifiees' in v.pills)
        && !v.echeance && !v.section && /1 référence à stock négatif : anomalie de stock à examiner/.test(v.anomalie) && /hors circuit d'import : 0,/.test(v.hors) && sim === 'estime,mesure,mesure,estime',
        detail: [v.kpis + ' cartes (' + v.kpiNd + ' ND)', 'valeur ' + v.valeur, 'à examiner ' + v.examiner + '/' + (vu ? vu.a_examiner.length : '?'), 'faits ' + v.faits.join('/'),
          'lignes ' + v.lignes + '/' + (vu ? vu.lignes.length : '?') + ' (ventes ' + v.lignesVente + ', assortiment ' + assort + ', non déterminées ' + v.nd + ')', 'filtres ' + JSON.stringify(v.pills) + ' moteur ' + (vu ? JSON.stringify(vu.compteurs) : '?'),
          'échéance ' + v.echeance, 'section ' + v.section, v.anomalie, 'simulateur ' + sim, erreurs[0] || ''].join(' | ') }; },
    // Guardian 7783603140 : une période hors circuit d'import identifie et valorise une référence (prix Estimé), sans lecture de plus.
    m1HorsCircuit: async (srv) => { const { ctx, p, erreurs } = await ouvrir(srv, Object.assign({}, ME, { mag: { mode1: true, horsCircuit: true } })); const v = await vueM1Page(p); const d = await etat(p);
      const id = await p.evaluate(() => { const l = [...document.querySelectorAll('#pan-assortiment .ach-lg[data-ligne-m1]')].find((e) => /Article fictif 950/.test(e.textContent)); return l ? l.getAttribute('data-ref') : null; });
      const niv = id ? await p.evaluate((x) => { const l = document.querySelector('#pan-assortiment .ach-lg[data-ref="' + x + '"]'); const f = l.querySelectorAll('.ach-fiab'); return f.length ? f[f.length - 1].getAttribute('data-niveau') : null; }, id) : null;
      if (id) { await p.evaluate((x) => { const b = document.createElement('button'); b.setAttribute('data-simuler', x); document.getElementById('pan-vue').appendChild(b); b.click(); }, id); await p.waitForTimeout(200); }
      const sim = await p.evaluate(() => { const s = document.querySelector('#pan-simulateur [data-pastilles-m1]'); return s ? [...s.querySelectorAll('.ach-fiab')].map((e) => e.getAttribute('data-niveau')).join(',') : ''; });
      await ctx.close();
      const ref = v.spy && v.spy.ag.references ? v.spy.ag.references.find((r) => r && r.hors_circuit) : null;
      const prod = d.req.filter((q) => q.table === 'products' && q.ops.some((o) => o[0] === 'lte' && o[1] === 'periode_fin')).length;
      return { ok: erreurs.length === 0 && /hors circuit d'import : 1, valeur 5,00 €/.test(v.hors) && v.valeur === '280,00 €' && v.lignes === 15 && !!id && niv === 'estime' && sim === 'estime,estime,mesure,estime' && prod === 1,
        detail: [v.hors, 'valeur ' + v.valeur, 'lignes ' + v.lignes, 'ligne 950 ' + (id ? 'présente' : 'absente') + ', fiabilité ' + niv, 'simulateur ' + sim, prod + ' lecture(s) products du mode 1', ref ? 'moteur : hors circuit' : '', erreurs[0] || ''].join(' | ') }; },
    // Guardian 7787424248 : à examiner borné à cinq références puis le total, qui mène au tableau filtré sur la liste du moteur (besoin
    // résiduel positif) ; tri par défaut sur la valeur du stock relevé décroissante, exclusions en dernier ; notes dans le périmètre ;
    // valeur immobilisée sans retour à la ligne.
    m1Examiner: async (srv) => { const { ctx, p, erreurs } = await ouvrir(srv, Object.assign({}, ME, { mag: { mode1: true, sansVente: true, grandReleve: true } }));
      const lire = () => p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s\u00a0\u202f]+/g, ' ').trim(); const vu = window.__VUE_M1 && window.__VUE_M1.vue;
        const val = {}; (vu ? vu.lignes : []).forEach((l) => { val[l.id] = l.valeur && Number.isFinite(l.valeur.valeur) ? l.valeur.valeur : null; });
        const refs = [...document.querySelectorAll('#pan-assortiment .ach-lg[data-ligne-m1]')].map((e) => e.getAttribute('data-ref'));
        const fv = document.querySelector('#pan-vue .ach-action .ach-fait-val');
        return { li: document.querySelectorAll('#pan-vue [data-a-examiner] li').length, ex: vu ? vu.a_examiner.map((x) => x.id) : [], refs, vals: refs.map((r) => (r in val ? val[r] : 'absente')),
          bouton: T(document.querySelector('#pan-vue [data-voir-examiner]')), compte: T(document.querySelector('#pan-assortiment [data-compte]')),
          notesDans: document.querySelectorAll('#achPerimetre [data-sans-vente-m1]').length, notesTout: document.querySelectorAll('[data-sans-vente-m1]').length,
          nowrap: fv ? getComputedStyle(fv).whiteSpace : '' }; });
      const d0 = await lire(); await p.click('#pan-vue [data-voir-examiner]'); await p.waitForTimeout(200); const d1 = await lire(); await ctx.close();
      const decroissant = (vs) => { let nul = false, prec = Infinity; for (const x of vs) { if (x === 'absente') return false; if (x === null) { nul = true; continue; } if (nul || x > prec + 1e-9) return false; prec = x; } return true; };
      const n = d0.ex.length, total = /Examiner les références concernées/;
      const filtre = d1.refs.length === Math.min(10, n) && d1.refs.every((r) => d0.ex.indexOf(r) >= 0) && new RegExp('^' + n + ' références(, 10 affichées)?\\.').test(d1.compte) && /besoin résiduel positif/.test(d1.compte);
      return { ok: erreurs.length === 0 && n > 5 && d0.li === 5 && total.test(d0.bouton) && filtre && decroissant(d0.vals) && decroissant(d1.vals) && d0.refs.length > n
        && d0.notesDans === 1 && d0.notesTout === 1,
        detail: ['à examiner ' + d0.li + ' rendues sur ' + n, d0.bouton, 'après clic : ' + d1.refs.length + ' lignes, « ' + d1.compte + ' »', 'tri ' + decroissant(d0.vals) + '/' + decroissant(d1.vals),
          'notes ' + d0.notesDans + '/' + d0.notesTout, 'valeur ' + d0.nowrap, erreurs[0] || ''].join(' | ') }; },
    natures: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager', pannes: { produits_nature_reference: true } }); const d = await etat(p); await ctx.close(); return { ok: /n'ont pas pu être lues/.test(d.alerte || '') && d.kpi.length === 0, detail: (d.alerte || 'aucun message').trim() }; },
  };

  try {
    const srv = await serveur();
    // 1. Ouverture : manager admis, gérant et créateur aussi ; le jeu fictif n'est jamais chargé ; aucun nombre nu dans les indicateurs.
    for (const role of ['manager', 'gerant', 'createur']) { const { ctx, p, erreurs } = await ouvrir(srv, { role }); const d = await etat(p); await ctx.close();
      ok(d.kpi.length === 4 && d.lignes === 12 && erreurs.length === 0, role + ' : la page branchée s\'ouvre (4 indicateurs, 12 références du site A)' + (erreurs[0] ? ' ; erreur : ' + erreurs[0] : ''));
      ok(d.kpi.every((t) => /€|%|\bj\b|jours?|—/.test(t)), role + ' : chaque indicateur porte son unité ou un tiret, aucun nombre nu (' + d.kpi.join(' | ').replace(/\s+/g, ' ') + ')'); }
    ok(!srv.journal.some((u) => /jeu-fictif/.test(u)), 'le jeu fictif n\'est jamais servi à la page branchée (il reste pour les épreuves)');
    // 2. Règles.
    const NOMS = { filtre: 'filtre de site explicite sur chaque requête (créateur, qui voit tous les sites)', nomCreateur: 'nom de station : celui du site du compte, jamais celui de l\'autre site (créateur)',
      nomRepli: 'nom de station absent : repli sur l\'identifiant du site, jamais le nom de l\'autre site (créateur)', uneLecture: 'une lecture par source à l\'ouverture',
      parReference: 'aucune requête par référence : le nombre de requêtes ne dépend pas du nombre de références', periode: 'changement de période : une lecture products sur la période choisie, filtrée sur le site',
      retour: 'retour sur l\'onglet : seule la fraîcheur est lue sans nouvel import ; après publication, la vue est relue', couvertureAbsente: 'couverture non calculable : tiret sur sa carte, la page reste lisible',
      m1Releve: 'mode 1 : stock relevé daté et jamais présenté comme celui du jour, âge, période couverte, observation des ventes, marqueur de fin, axe depuis le relevé',
      m1Horizon: 'mode 1 : raccourci et saisie libre recalculent sans lecture ; horizon court : analyse historique', m1Perimetre: 'mode 1 : périmètre analysé (B1 règle du catalogue, B2 stock nul et négatif écartés, B3 taux sur le stock positif), deux taux et comptes par motif, quantités contradictoires',
      m1Filtre: 'mode 1 : lectures filtrées sur le site, doublons lus une fois, valeur du seul site A', ctxFiab: 'zone de contexte : le badge nomme la fiabilité de l\'import de la période',
      m1Vue: 'mode 1 sans livraison (7783579709) : 4 cartes sans ND, Immobilisation égale à l\'agrégat, à examiner non vide, une ligne par référence du relevé (Vue et Assortiment), compteurs du moteur, aucune échéance, aucune section séparée, simulateur prérempli',
      m1Examiner: 'à examiner (7787424248) : cinq références au plus puis le total, qui filtre le tableau sur la liste du moteur ; tri par défaut sur la valeur du stock relevé décroissante, exclusions en dernier ; notes dans le périmètre ; valeur sans retour à la ligne',
      m1HorsCircuit: 'période hors circuit d\'import (7783603140) : référence identifiée et valorisée, prix d\'achat Estimé, ligne du périmètre, une seule lecture products', natures: 'lecture des natures en échec : message écrit, aucun indicateur calculé à moitié' };
    for (const k of Object.keys(R)) { const v = await R[k](srv); ok(v.ok, NOMS[k] + ' (' + v.detail + ')'); }
    // 3. Cas sans période publiée : page calme, aucune lecture products.
    { const { ctx, p, erreurs } = await ouvrir(srv, { role: 'manager', mag: { sansLot: true } }); const d = await etat(p); await ctx.close();
      ok(compte(d.req, 'products') === 0 && erreurs.length === 0 && d.lignes === 0 && !/NaN|undefined/.test(d.texte), 'aucune période publiée : aucune lecture products, aucune erreur, aucun NaN' + (erreurs[0] ? ' (' + erreurs[0] + ')' : '')); }
    await srv.fermer();

    // 4. Mutants : chacun doit faire échouer la règle qu'il vise.
    const mut = (src, a, b) => { const r = src.replace(a, b); if (r === src) throw new Error('ancre absente : ' + a); return r; };
    const MUTANTS = [
      ['filtre de site retiré des lots', 'filtre', { 'nexus-achats-import.js': mut(IMPORT, "duSite(client.from('import_batches').select(COLONNES_LOTS))", "(client.from('import_batches').select(COLONNES_LOTS))") }],
      ['filtre de site retiré du nom de station', 'nomCreateur', { 'nexus-achats-import.js': mut(IMPORT, ".select('site_id, nom_entreprise').eq('site_id', site).maybeSingle()", ".select('site_id, nom_entreprise').limit(1).maybeSingle()") }],
      ['nom d\'un autre site accepté', 'nomRepli', { 'nexus-achats-import.js': mut(mut(IMPORT, ".select('site_id, nom_entreprise').eq('site_id', site).maybeSingle()", ".select('site_id, nom_entreprise').maybeSingle()"), 'if (!row || row.site_id !== site) return repli;', 'if (!row) return repli;') }],
      ['lots lus deux fois', 'uneLecture', { 'nexus-achats-import.js': mut(IMPORT, 'const pLots = lireLots();', 'const pLots = lireLots().then(() => lireLots());') }],
      ['pages d\'une ligne (une requête par référence)', 'parReference', { 'nexus-achats-import.js': mut(IMPORT, 'const TAILLE_PAGE = 1000;', 'const TAILLE_PAGE = 1;') }],
      ['période choisie ignorée', 'periode', { 'NEXUS-Achats-v1.html': mut(PAGE, 'return p ? { debut: p.debut, fin: p.fin } : null; };', 'return null; };') }],
      ['pourcentage absent mis en forme comme un nombre', 'couvertureAbsente', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (!Number.isFinite(v)) return tiret('inconnu'); if (v < 0) return pct(v);", "if (!Number.isFinite(v) || v < 0) return pct(v);") }],
      ['relecture au retour retirée', 'retour', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (f !== FRAICHEUR) { FRAICHEUR = f; relire(true); }', 'if (f !== FRAICHEUR) { FRAICHEUR = f; }') }],
      ['relecture à chaque retour', 'retour', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (f !== FRAICHEUR) { FRAICHEUR = f; relire(true); }', '{ FRAICHEUR = f; relire(true); }') }],
      ['badge de contexte anonyme (C2)', 'ctxFiab', { 'NEXUS-Achats-v1.html': mut(PAGE, "badgeContexte(a) + '</span>'", "fiab(fiabilitePerimetre(a)) + '</span>'") }],
      ['relevé présenté sans sa date', 'm1Releve', { 'nexus-achats-moteur.js': mut(MOTEUR, "? 'Stock relevé le ' + jj + ', il y a '", "? 'Stock relevé, il y a '") }],
      ['relevé ancien présenté sans son âge (B5)', 'm1Releve', { 'nexus-achats-moteur.js': mut(MOTEUR, "', il y a ' + age + ' jour' + (age > 1 ? 's' : '') + ' : ce n", "', ce n") }],
      ['analyse historique jamais signalée', 'm1Horizon', { 'NEXUS-Achats-v1.html': mut(PAGE, "l1 += (ctx.historique ? '<span class=\"ach-m1-hist\"", "l1 += (false ? '<span class=\"ach-m1-hist\"") }],
      ['horizon ignoré au recalcul', 'm1Horizon', { 'NEXUS-Achats-v1.html': mut(PAGE, 'JEU.mode1 = NexusAchatsImport.projeterMode1(JEU.mode1, h, jourLocal());', 'JEU.mode1 = NexusAchatsImport.projeterMode1(JEU.mode1, 30, jourLocal());') }],
      ['horizon relu en base', 'm1Horizon', { 'NEXUS-Achats-v1.html': mut(PAGE, 'JEU.mode1 = NexusAchatsImport.projeterMode1(JEU.mode1, h, jourLocal());', 'relire(true); return;') }],
      ['marqueur de fin sans libellé', 'm1Releve', { 'NEXUS-Achats-v1.html': mut(PAGE, "text-anchor=\"end\">' + esc(mf.libelle) + '</text>'", "text-anchor=\"end\"></text>'") }],
      ['doublons contradictoires ignorés', 'm1Perimetre', { 'nexus-achats-import.js': mut(IMPORT, 'if (q !== gardees.get(k)) cles.add(k);', '') }],
      ['périmètre qui ne s\'ouvre pas', 'm1Perimetre', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (pn) pn.hidden = !E.perimetre;', '') }],
      ['périmètre refermé au changement d\'horizon', 'm1Perimetre', { 'NEXUS-Achats-v1.html': mut(PAGE, "E.perimetre ? '' : ' hidden'", "' hidden'") }],
      ['catalogue du mode 1 lu sans filtre de site (B1)', 'm1Filtre', { 'nexus-achats-import.js': mut(IMPORT, "select(COLONNES_CATALOGUE_MODE1, option).eq('site', site)", 'select(COLONNES_CATALOGUE_MODE1, option)') }],
      ['taux rapporté à tout le relevé (B3)', 'm1Perimetre', { 'NEXUS-Achats-v1.html': mut(PAGE, "' sur ' + nb(p.references_stock_positif, 0) + ' références à stock positif ('", "' sur ' + nb(p.references_releve, 0) + ' références à stock positif ('") }],
      ['règle du catalogue absente du périmètre (B1)', 'm1Perimetre', { 'NEXUS-Achats-v1.html': mut(PAGE, "'<p data-regle-catalogue=\"1\">", "'<p hidden data-regle-catalogue=\"1\">") }],
      ['doublons lus sans filtre de site', 'm1Filtre', { 'nexus-achats-import.js': mut(IMPORT, ".eq('statut', 'doublon_fichier').eq('import_batches.site', site)", ".eq('statut', 'doublon_fichier')") }],
      ['section séparée du stock relevé réintroduite', 'm1Vue', { 'NEXUS-Achats-v1.html': mut(mut(PAGE, "if (!JEU || !JEU.mode1 || pilotageM1()) return '';", "if (!JEU || !JEU.mode1) return '';"), "(pilotageM1() ? zoneDiagnosticM1() + zoneListeM1() : zoneMode1() + zoneAction())", "(zoneMode1() + (pilotageM1() ? zoneDiagnosticM1() + zoneListeM1() : zoneAction()))") }],
      ['cartes du haut nourries par le mode 2', 'm1Vue', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (pilotageM1()) return zoneKpisM1();', '') }],
      ['filtres comptés sur les lignes de ventes', 'm1Vue', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (pilotageM1()) {\n      const v = vueM1();", "if (false) {\n      const v = vueM1();") }],
      ['filtres du mode 2 (Ruptures) en mode 1', 'm1Vue', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (!pilotageM1()) return F;', 'return F;') }],
      ['liste complète rendue (PA-6 Q2)', 'm1Examiner', { 'NEXUS-Achats-v1.html': mut(PAGE, 'const aff = v.a_examiner.slice(0, MAX_EXAMINER);', 'const aff = v.a_examiner;') }],
      ['total qui ne filtre pas le tableau', 'm1Examiner', { 'NEXUS-Achats-v1.html': mut(PAGE, 'E.filtre = FILTRE_EXAMINER; E.recherche', "E.filtre = 'toutes'; E.recherche") }],
      ['tri par défaut sur le libellé', 'm1Examiner', { 'NEXUS-Achats-v1.html': mut(PAGE, "E.tri = m ? 'valeur_stock' : 'libelle'; E.sens = m ? 'desc' : 'asc';", "E.tri = 'libelle'; E.sens = 'asc';") }],
      ['notes laissées sous les cartes', 'm1Examiner', { 'NEXUS-Achats-v1.html': mut(PAGE, "    ]) + '</div></section>';", "    ]) + '</div>' + notesM1() + '</section>';") }],
      ['période hors circuit ignorée', 'm1HorsCircuit', { 'nexus-achats-import.js': mut(IMPORT, '&& (publiees.has(cleP(r)) || !avecLot.has(cleP(r))));', '&& publiees.has(cleP(r)));') }],
      ['prix hors circuit présenté comme mesuré au simulateur', 'm1HorsCircuit', { 'nexus-achats-moteur.js': mut(MOTEUR, "prix_achat_ht: l.hors_circuit ? 'estime' : 'mesure'", "prix_achat_ht: 'mesure'") }],
      ['natures en échec ignorées', 'natures', { 'nexus-achats-import.js': mut(IMPORT, "if (n === null) throw new Error('NexusAchatsImport : lecture des natures en échec');", 'if (n === null) return [];') }],
    ];
    // La page est servie telle que construite (?v= estampillés) : un mutant de page part de l'arbre construit, jamais de la source.
    for (const [nom, regle, over] of MUTANTS) { const s = await serveur(over); let v; try { v = await R[regle](s); } catch (e) { v = { ok: false, detail: e.message }; } await s.fermer();
      ok(!v.ok, 'mutant détecté : ' + nom + ' (' + v.detail + ')'); }
  } catch (e) { ok(false, 'exception : ' + (e && e.stack || e)); }
  finally { await nav.close(); fin(false); }
})();
