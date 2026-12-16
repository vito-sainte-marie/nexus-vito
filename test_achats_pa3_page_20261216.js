// PA-3 « Branchement d'Optima aux imports » : épreuve de la page branchée (fiche #639).
// La page est servie depuis l'arbre construit avec le VRAI adaptateur nexus-achats-import.js. Seul le client Supabase est simulé :
// un magasin en mémoire (deux sites fictifs A et B), une RLS simulée (le manager ne voit que son site, le créateur voit tout),
// et un journal de chaque requête (table, filtres) lu par l'épreuve. Aucune lecture de base, aucun outil Supabase, valeurs fictives.
// Vérifié : filtre de site sur chaque requête ; nom de station du site du compte seulement (créateur compris), repli sur l'identifiant ;
// une lecture par source à l'ouverture ; nombre de requêtes indépendant du nombre de références ; changement de période ;
// relecture au retour sur l'onglet seulement si un import a été publié ; manager admis ; cas sans période ; échec des natures écrit.
// Chaque règle a son mutant (adaptateur ou page modifiés), qui doit être détecté. Sans Playwright ou sans arbre construit : SAUTÉE et dit.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0, echecs = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; echecs++; return false; } n++; console.log('  ok  ' + m); return true; }
const fin = (saute) => { console.log((saute ? 'SAUTÉE ' : '') + 'test_achats_pa3_page : ' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); };

const PAGE = L('NEXUS-Achats-v1.html'), IMPORT = L('nexus-achats-import.js');
const A = 'site-fictif-a', B = 'site-fictif-b';
const DEB = '2026-11-01', FIN = '2026-11-10', DEB0 = '2026-10-22', FIN0 = '2026-10-31';
const NOM_A = 'Station fictive Alpha', NOM_B = 'Station fictive Beta';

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
    if (/import_batches!inner\\(site\\)/.test(sel)) rows = rows.filter((r) => lotDe(r.batch_id)).map((r) => Object.assign(r, { import_batches: { site: lotDe(r.batch_id).site } }));
    let de = 0, a = Infinity;
    q.ops.forEach(([op, k, v]) => {
      if (op === 'eq') rows = rows.filter((r) => champ(r, k) === v);
      else if (op === 'in') rows = rows.filter((r) => v.includes(r[k]));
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
        is(k, v) { q.ops.push(['is', k, v]); return b; }, gte(k, v) { q.ops.push(['gte', k, v]); return b; }, lte(k, v) { q.ops.push(['lte', k, v]); return b; },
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
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
    const m = store(o.n || 12, o.mag);
    await ctx.addInitScript((a) => { window.__EMP = a.emp; window.__MAG = a.mag; window.__RLS = a.rls; window.__PANNES = a.pannes || {}; try { localStorage.setItem('nexus_theme', 'sombre'); } catch (e) { /* sans stockage */ } },
      { emp: EMP[o.role || 'manager'], mag: m, rls: o.role === 'createur' ? null : A, pannes: o.pannes });
    const p = await ctx.newPage(); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.port + '/NEXUS-Achats-v1.html', { waitUntil: 'load' });
    await p.waitForFunction(() => { const c = document.getElementById('achCorps'); return c && c.getAttribute('data-synthese') === 'pret'; }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(400);
    return { ctx, p, erreurs };
  };
  const etat = (p) => p.evaluate(() => ({ req: JSON.parse(JSON.stringify(window.__REQ || [])), station: (document.querySelector('[data-station]') || {}).textContent || null,
    texte: document.body.innerText, alerte: (document.querySelector('#achCorps [role="alert"]') || {}).textContent || null, kpi: [...document.querySelectorAll('.ach-kpi-val')].map((e) => e.innerText.trim()),
    periodes: [...document.querySelectorAll('#achPeriode option')].map((e) => e.value), lignes: document.querySelectorAll('#pan-vue .ach-lg[data-ref]').length }));
  const filtreSite = (q, site) => q.table === 'employees' || (q.table.indexOf('rpc:') === 0 ? q.ops.some((o) => o[0] === 'args' && o[1] && o[1].p_site === site)
    : q.ops.some((o) => o[0] === 'eq' && ['site', 'site_id', 'import_batches.site'].indexOf(o[1]) >= 0 && o[2] === site));
  const compte = (req, t) => req.filter((q) => q.table === t).length;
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
    ctxFiab: async (srv) => { const { ctx, p } = await ouvrir(srv, { role: 'manager' }); const t = await p.evaluate(() => { const e = document.querySelector('.ach-contexte [data-ctx-fiab]'); return e ? e.getAttribute('data-ctx-fiab') + '|' + e.innerText.trim() : ''; }); await ctx.close(); return { ok: /^periode\|Fiabilité de l'import de la période : \S/.test(t), detail: t || 'aucun badge nommé' }; },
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
      retour: 'retour sur l\'onglet : seule la fraîcheur est lue sans nouvel import ; après publication, la vue est relue', couvertureAbsente: 'couverture non calculable : tiret sur sa carte, la page reste lisible', ctxFiab: 'zone de contexte : le badge nomme la fiabilité de l\'import de la période', natures: 'lecture des natures en échec : message écrit, aucun indicateur calculé à moitié' };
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
      ['lots lus deux fois', 'uneLecture', { 'nexus-achats-import.js': mut(IMPORT, 'await Promise.all([lireLots(), lireRemplacements()', 'await Promise.all([lireLots().then(() => lireLots()), lireRemplacements()') }],
      ['pages d\'une ligne (une requête par référence)', 'parReference', { 'nexus-achats-import.js': mut(IMPORT, 'const TAILLE_PAGE = 1000;', 'const TAILLE_PAGE = 1;') }],
      ['période choisie ignorée', 'periode', { 'NEXUS-Achats-v1.html': mut(PAGE, 'return p ? { debut: p.debut, fin: p.fin } : null; };', 'return null; };') }],
      ['pourcentage absent mis en forme comme un nombre', 'couvertureAbsente', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (!Number.isFinite(v)) return tiret('inconnu'); if (v < 0) return pct(v);", "if (!Number.isFinite(v) || v < 0) return pct(v);") }],
      ['relecture au retour retirée', 'retour', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (f !== FRAICHEUR) { FRAICHEUR = f; relire(true); }', 'if (f !== FRAICHEUR) { FRAICHEUR = f; }') }],
      ['relecture à chaque retour', 'retour', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (f !== FRAICHEUR) { FRAICHEUR = f; relire(true); }', '{ FRAICHEUR = f; relire(true); }') }],
      ['badge de contexte anonyme (C2)', 'ctxFiab', { 'NEXUS-Achats-v1.html': mut(PAGE, "' · ' + badgeContexte(a) + (delai", "' · ' + fiab(fiabilitePerimetre(a)) + (delai") }],
      ['natures en échec ignorées', 'natures', { 'nexus-achats-import.js': mut(IMPORT, "if (n === null) throw new Error('NexusAchatsImport : lecture des natures en échec');", 'if (n === null) return [];') }],
    ];
    // La page est servie telle que construite (?v= estampillés) : un mutant de page part de l'arbre construit, jamais de la source.
    for (const [nom, regle, over] of MUTANTS) { const s = await serveur(over); let v; try { v = await R[regle](s); } catch (e) { v = { ok: false, detail: e.message }; } await s.fermer();
      ok(!v.ok, 'mutant détecté : ' + nom + ' (' + v.detail + ')'); }
  } catch (e) { ok(false, 'exception : ' + (e && e.stack || e)); }
  finally { await nav.close(); fin(false); }
})();
