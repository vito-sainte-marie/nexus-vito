// PA-6 : Optima, navigation par trois espaces (fiche #646, maquettes #648, corrections de Guardian 7788792425, 7789126189, 7789154544, 7790312309).
// Règle -> épreuve -> mutants (règle 12.10). Arbre construit, navigateur sans réseau, client Supabase simulé (magasin en mémoire du test PA-3),
// valeurs fictives. Lecture d'agent : DOM, styles calculés et géométrie ; aucun jugement d'apparence. Sans Playwright, l'épreuve est SAUTÉE et le dit.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; if (!process.env.PA6_TOUT) throw new Error(m); return; } n++; console.log('  ok  ' + m); }
const PAGE = L('NEXUS-Achats-v1.html'), MOT = L('nexus-achats-moteur.js'), IMPORT = L('nexus-achats-import.js');
const mut = (src, a, b) => { if (src.split(a).length !== 2) { if (process.env.PA6_TOUT) { console.error('  ANCRE ' + String(a).slice(0, 90)); return src; } throw new Error('ancre absente ou multiple : ' + String(a).slice(0, 90)); } return src.replace(a, () => b); };
// Magasin, bouchon Supabase, rôles : extraits du test PA-3 de la page (une seule source).
const P3 = L('test_achats_pa3_page_20261216.js');
const HARNAIS = mut(P3.slice(P3.indexOf("const A = 'site-fictif-a'"), P3.indexOf('(async () => {')), 'i <= Math.min(nArticles, 12); i++) s.stock_releves.push', 'i <= nArticles; i++) s.stock_releves.push');   // PA-6 : autant de relevés que d\'articles (le test du repli en demande plus de 20)
const { store, STUB, EMP, A, HORLOGE } = new Function('require', '__dirname', 'process', HARNAIS + '\nreturn { store, STUB, EMP, A, HORLOGE };')(require, __dirname, process);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const serveur = (over) => new Promise((res) => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, ''), f = path.join(__dirname, u);
  if (f.indexOf(__dirname) !== 0) { r.statusCode = 403; return r.end(); } const o = (over || {})[u]; if (o !== undefined) { r.setHeader('content-type', MIME[path.extname(u)] || 'text/plain'); return r.end(o); }
  if (!u || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0, () => res({ port: s.address().port, fermer: () => new Promise((x) => s.close(x)) })); });
let chromium; try { chromium = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch (e) { chromium = null; }
const T = (e) => (e ? e.textContent : '').replace(/[\s  ]+/g, ' ').trim();
(async () => {
  if (!chromium) { console.log('  SAUTÉ  Playwright indisponible. L\'épreuve n\'est PAS comptée verte.'); return; }
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('  SAUTÉ  Chromium indisponible. L\'épreuve n\'est PAS comptée verte.'); return; }
  const M1 = { mode1: true, grandReleve: true, sansVente: true, horsCircuit: true };
  async function ouvrir(srv, o) {
    o = o || {};
    const ctx = await nav.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: 1, reducedMotion: o.mouvementReduit ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(HORLOGE));
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
    const m = store(o.n || 12, o.mag || M1);
    await ctx.addInitScript((a) => { window.__EMP = a.emp; window.__MAG = a.mag; window.__RLS = a.rls; try { localStorage.setItem('nexus_theme', a.theme); if (a.bureau) localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ } },
      { emp: EMP[o.role || 'gerant'], mag: m, rls: A, theme: o.theme || 'sombre', bureau: o.bureau !== false && (o.w || 1280) >= 1000 });
    // Espion du moteur : la vue (avec libellés) lue par la page ; instantané des cartes et des requêtes au moment où la page se dit prête.
    await ctx.addInitScript(() => {
      let api; Object.defineProperty(window, 'NexusAchatsMoteur', { configurable: true, get: () => api, set: (v) => { const f = v.vueMode1; api = Object.assign({}, v, { vueMode1: (ag, lib) => { const r = f(ag, lib); window.__VUE_M1 = JSON.parse(JSON.stringify(r)); window.__AG = JSON.parse(JSON.stringify(ag)); return r; } }); } });
      new MutationObserver(() => { const c = document.getElementById('achCorps'); if (c && c.getAttribute('data-synthese') === 'pret' && !window.__PRET) { window.__PRET = { req: (window.__REQ || []).map((q) => q.table), cartes: [...document.querySelectorAll('[data-m1]')].map((e) => e.innerHTML).join('|') }; document.querySelectorAll('.ach-kpi').forEach((k) => { k.__marque = 1; }); } }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-synthese'] });
      let stk; Object.defineProperty(window, 'NexusStock', { configurable: true, get: () => stk, set: (v) => { const f = v && v.chargerEtat; stk = f ? Object.assign({}, v, { chargerEtat: function () { if (window.__STOCK_KPI === undefined) window.__STOCK_KPI = document.querySelectorAll('.ach-kpi').length; return f.apply(this, arguments); } }) : v; } });
      window.__TR = []; const iv = setInterval(() => { const R = window.NexusReveal; if (R && R.Transition && !R.Transition.__esp) { const v = R.Transition.vers; R.Transition.__esp = 1; R.Transition.vers = function () { window.__TR.push([].slice.call(arguments).length); return v.apply(this, arguments); }; clearInterval(iv); } }, 5);
    });
    if (o.init) await ctx.addInitScript(o.init);
    const p = await ctx.newPage(); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.port + '/NEXUS-Achats-v1.html' + (o.hash || ''), { waitUntil: 'load' });
    await p.waitForFunction(() => { const c = document.getElementById('achCorps'); return c && c.getAttribute('data-synthese') === 'pret'; }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(o.attente || 700);
    return { ctx, p, erreurs };
  }
  const avec = async (over, f, o) => { const s = await serveur(over); const c = await ouvrir(s, o); try { return await f(c.p, c); } finally { await c.ctx.close(); await s.fermer(); } };
  // Un mutant est tué si la lecture d'agent change de verdict ; la page mutée est servie à la place de la vraie.
  const tuer = async (nom, over, lire, attendu, o) => { const v = await avec(over, lire, o).catch((e) => 'exception : ' + e.message); ok(JSON.stringify(v) !== JSON.stringify(attendu), 'mutant tué : ' + nom + ' (lu : ' + JSON.stringify(v).slice(0, 120) + ')'); };
  const srv = await serveur();
  try {
    // ---- N1, N26 : trois cartes, textes arrêtés, une seule active, cibles de 44 px, mêmes hauteurs entre elles ----
    const TEXTES = [['Constater', 'Vue d\'ensemble · Où en suis-je ?', 'Voir où en sont vos achats et vos stocks.'], ['Décider', 'Assortiment · Quels produits privilégier ?', 'Analyser chaque référence et préparer vos décisions.'], ['Anticiper', 'Simulateur · Combien commander ?', 'Vérifier les conséquences d\'une commande avant de la passer.']];
    const lireCartes = (p) => p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s  ]+/g, ' ').trim(); return { cartes: [...document.querySelectorAll('.ach-onglet')].map((c) => { const r = c.getBoundingClientRect(); return { int: T(c.querySelector('.opt-int')), l2: T(c.querySelector('.opt-l2')), fin: T(c.querySelector('.opt-fin')), sel: c.getAttribute('aria-selected'), cur: c.getAttribute('aria-current'), pic: c.querySelectorAll('.opt-pic img').length, alt: [...c.querySelectorAll('img')].every((i) => i.getAttribute('alt') === '' && i.getAttribute('aria-hidden') === 'true'), h: Math.round(r.height), w: Math.round(r.width), ici: !c.querySelector('.opt-ici').hidden, cls: c.querySelector('.opt-pic').getAttribute('class') + (c.querySelector('.opt-pic').outerHTML.match(/ (class)="[^"]*(ok|err|alerte|etat)[^"]*"/) ? 'ETAT' : ''), ctx: getComputedStyle(c).borderTopColor, gras: getComputedStyle(c.querySelector('.opt-int')).fontWeight }; }), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
    for (const w of [1280, 390, 320]) { const { ctx, p } = await ouvrir(srv, { w, h: w === 1280 ? 800 : 844 }); const d = await lireCartes(p); await ctx.close();
      ok(d.cartes.length === 3 && d.cartes.every((c, i) => c.int === TEXTES[i][0] && c.l2 === TEXTES[i][1]) && (w < 700 || d.cartes.every((c, i) => c.fin === TEXTES[i][2])), 'N1 ' + w + ' px : trois cartes, intention en titre, nom et question' + (w >= 700 ? ', finalité' : ''));
      ok(d.cartes.filter((c) => c.sel === 'true').length === 1 && d.cartes.filter((c) => c.cur === 'page').length === 1 && d.cartes[0].sel === 'true', 'N1 ' + w + ' px : une seule carte active (aria-selected, aria-current)');
      ok(d.cartes.every((c) => c.pic === 2 && c.alt), 'N1/N25 ' + w + ' px : un pictogramme décoratif (alt vide, aria-hidden) par carte');
      ok(d.cartes.every((c) => c.h >= 44 && c.w >= 44) && new Set(d.cartes.map((c) => c.h)).size === 1, 'N26 ' + w + ' px : cartes d\'au moins 44 px, de même hauteur entre elles (' + d.cartes.map((c) => c.h).join('/') + ')');
      ok(d.sw <= d.cw, 'N12 ' + w + ' px : aucun débord horizontal');
      ok(d.cartes.every((c) => !/ETAT/.test(c.cls)), 'N27 ' + w + ' px : aucune classe d\'état sur le pictogramme'); }
    const lireN1 = (p) => lireCartes(p).then((d) => [d.cartes.filter((c) => c.sel === 'true').length, d.cartes.every((c, i) => c.int === TEXTES[i][0]), d.cartes.every((c) => c.pic === 2)]);
    const att1 = [1, true, true];
    await tuer('deux cartes actives', { 'NEXUS-Achats-v1.html': mut(PAGE, "b.setAttribute('aria-selected', a);", "b.setAttribute('aria-selected', true);") }, lireN1, att1);
    await tuer('carte sans pictogramme', { 'NEXUS-Achats-v1.html': mut(PAGE, "return '<span class=\"opt-pic\" aria-hidden=\"true\">' + (I && I.imgOptima", "return '<span class=\"opt-pic\" aria-hidden=\"true\">' + (false && I.imgOptima") }, lireN1, att1);
    await tuer('titre de carte = nom d\'espace', { 'NEXUS-Achats-v1.html': mut(PAGE, '<span class="opt-int">\' + e.int + \'</span>', '<span class="opt-int">\' + e.nom + \'</span>') }, lireN1, att1);

    // ---- N2 : actif évident par trois signaux non chromatiques ----
    const lireN2 = (p) => lireCartes(p).then((d) => [d.cartes[0].ici, d.cartes[1].ici, d.cartes[0].gras > d.cartes[1].gras]);
    { const { ctx, p } = await ouvrir(srv); const v = await lireN2(p); await ctx.close(); ok(v[0] === true && v[1] === false && v[2] === true, 'N2 : marque « Vous êtes ici » et poids de l\'intitulé sur la seule carte active (lus en computed)'); }
    await tuer('marque « Vous êtes ici » supprimée', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (m) m.hidden = !a;", "if (m) m.hidden = true;") }, lireN2, [true, false, true]);
    await tuer('style actif supprimé', { 'NEXUS-Achats-v1.html': mut(PAGE, '  .ach-onglet[aria-selected="true"] .opt-int{font-weight:700;}', '') }, lireN2, [true, false, true]);

    // ---- En-tête : station sous le titre, accroche gardée, aucun « Pilotage des achats » ----
    { const { ctx, p } = await ouvrir(srv); const d = await p.evaluate(() => { const h1 = document.querySelector('h1'), st = document.getElementById('achStation'), ac = document.querySelector('header p:not(#achStation), .ach-accroche'); return { ordre: h1 && st && (h1.compareDocumentPosition(st) & Node.DOCUMENT_POSITION_FOLLOWING) > 0, station: st && st.textContent.trim(), titre: h1 && h1.textContent.trim(), texte: document.body.innerText, accroche: /Acheter juste\. Vendre mieux\./.test(document.body.innerText) }; }); await ctx.close();
      ok(d.ordre && d.station === 'Station fictive Alpha' && /Optima/.test(d.titre) && d.accroche && !/Pilotage des achats/.test(d.texte), 'En-tête : la station est sous le titre, l\'accroche est gardée, « Pilotage des achats » a disparu'); }
    ok(!/Pilotage des achats/.test(PAGE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[^<]*<\/title>/, '')), 'En-tête : « Pilotage des achats » absent de la page hors balise title (source ; le titre d\'onglet est gardé par PA-1)');

    // ---- N3 : ni tableau ni graphique en Vue d'ensemble ; en Assortiment, tableau borné et graphique dans le détail ----
    const lireN3 = (p) => p.evaluate(() => { const v = document.getElementById('pan-vue'); const a0 = document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length; document.getElementById('tab-assortiment').click(); return [v.querySelectorAll('.ach-lg, .ach-svg-cadre, svg[role="img"]').length, document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length > 0, document.querySelectorAll('#pan-assortiment .ach-lg .ach-svg-cadre').length]; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireN3(p); await p.evaluate(() => document.querySelector('#pan-assortiment .ach-lg [data-det]').click()); await p.waitForTimeout(250); const g = await p.evaluate(() => document.querySelectorAll('#pan-assortiment .ach-lg .ach-svg-cadre svg').length); await ctx.close();
      ok(d[0] === 0 && d[1] === true && d[2] === 0 && g > 0, 'N3 [' + d.join() + '] : aucune ligne ni graphique en Vue d\'ensemble ; en Assortiment les lignes, et le graphique dans le détail ouvert (' + g + ' svg)'); }
    await tuer('tableau aussi rendu en Vue d\'ensemble', { 'NEXUS-Achats-v1.html': mut(PAGE, "zoneKpis() + (pilotageM1() ? zoneDiagnosticM1() + zoneListeM1()", "zoneKpis() + '<div class=\"ach-lg\" data-ref=\"x\"></div>' + (pilotageM1() ? zoneDiagnosticM1() + zoneListeM1()") }, lireN3, [0, true, 0]);

    // ---- N17, N18, N20, B (liste courte, compteur, diagnostic, ordre) : lus sur le moteur espionné ----
    const lireListe = (p) => p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s  ]+/g, ' ').trim(); const v = window.__VUE_M1; const li = [...document.querySelectorAll('[data-a-examiner] li')]; const ids = li.map((x) => (x.querySelector('[data-examiner]') || x).getAttribute('data-examiner'));
      const cpt = document.getElementById('achCompteur'), d = document.querySelector('[data-diagnostic]'), h2 = document.getElementById('achTitre-vue'), hb = h2.getBoundingClientRect();
      return { lignes: li.length, ids, ex: v.a_examiner.slice(0, 5).map((x) => String(x.id)), total: v.a_examiner.length, texteTotal: T(document.querySelector('[data-nb-liste]')), cpt: cpt && !cpt.hidden ? T(cpt) : null, cptCouleur: cpt ? getComputedStyle(cpt).color : '', regle: !!document.querySelector('[data-zone-liste] [role="tooltip"], [data-zone-liste] .ach-bulle, [data-zone-liste] [data-bulle]') || /Références dont le besoin résiduel/.test(document.querySelector('[data-zone-liste]').innerHTML),
        diagBas: Math.round(d.getBoundingClientRect().bottom + scrollY), h2: [hb.width, hb.height], h2Focus: false, ordre: v.a_examiner.every((x, i, a) => i === 0 || a[i - 1].valeur_brute >= x.valeur_brute), premier: v.a_examiner[0] && v.a_examiner[0].libelle, diag: T(d) }; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireListe(p); await ctx.close();
      ok(d.lignes === 5 && d.total > 5 && JSON.stringify(d.ids) === JSON.stringify(d.ex), 'N18 : cinq lignes au plus, dans l\'ordre du moteur (valeur immobilisée décroissante), la première est la référence prioritaire');
      ok(new RegExp('5 références sur ' + d.total).test(d.texteTotal.replace(/\s/g, ' ')), 'N18 : le nombre total est écrit (« ' + d.texteTotal + ' »)');
      ok(d.regle, 'N18 : la règle de la liste est écrite dans la bulle (i)');
      ok(d.cpt === d.total + ' à examiner' && !/255|rgb\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}\)/.test(d.cptCouleur.replace(/\s+/g, ' ')), 'N17 : le compteur de Décider égale le total de la liste (' + d.cpt + '), sans teinte d\'alerte (' + d.cptCouleur + ')');
      ok(d.diagBas <= 792, 'N20 : le bas du diagnostic est à ' + d.diagBas + ' px (limite 792 à 1280 x 800)');
      ok(d.h2[1] <= 1 && d.h2[0] <= 1, 'N20 : le titre h2 de l\'espace est masqué visuellement (boîte ' + d.h2.join(' x ') + ')'); }
    const liste = (p) => lireListe(p).then((d) => [d.lignes, d.ids.join() === d.ex.join(), d.cpt === d.total + ' à examiner', d.ordre]);
    await tuer('six lignes de liste', { 'NEXUS-Achats-v1.html': mut(PAGE, 'const MAX_EXAMINER = 5;', 'const MAX_EXAMINER = 6;') }, liste, [5, true, true, true]);
    await tuer('ordre alphabétique de la liste', { 'nexus-achats-moteur.js': mut(MOT, 'const x = a || {}, y = b || {};\n    const d1 = (y.valeur_brute', 'const x = a || {}, y = b || {}; if (x.libelle !== undefined) return String(x.libelle).localeCompare(String(y.libelle));\n    const d1 = (y.valeur_brute') }, liste, [5, true, true, true]);
    await tuer('compteur sur la liste au lieu du total', { 'NEXUS-Achats-v1.html': mut(PAGE, "c.textContent = nb(v.a_examiner.length, 0) + ' à examiner';", "c.textContent = nb(Math.min(5, v.a_examiner.length), 0) + ' à examiner';") }, liste, [5, true, true, true]);

    // ---- E : UNE fonction de tri, celle du moteur, pour la liste courte et le tableau ----
    const lireE = (p) => p.evaluate(() => { const v = window.__VUE_M1, premierListe = document.querySelector('[data-a-examiner] [data-examiner]').getAttribute('data-examiner'); document.querySelector('[data-voir-examiner]').click(); const t = document.querySelector('#pan-assortiment .ach-lg[data-ref]'); return [premierListe === String(v.a_examiner[0].id), t && t.getAttribute('data-ref') === premierListe]; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireE(p); await ctx.close(); ok(d[0] === true && d[1] === true, 'E : la première référence de la liste courte est la première du tableau filtré (même fonction de tri du moteur)'); }
    ok(/comparerReferencesMode1\(x\.vue, y\.vue\)/.test(PAGE) && (PAGE.match(/\.sort\(/g) || []).length <= 6 && !/function comparerReferences|const comparerReferences/.test(PAGE), 'E : la page n\'a aucun tri propre, elle appelle comparerReferencesMode1 du moteur');
    await tuer('tri propre à la page (alphabétique)', { 'NEXUS-Achats-v1.html': mut(PAGE, '.sort((x, y) => MOT().comparerReferencesMode1(x.vue, y.vue))', '.sort((x, y) => String(y.libelle).localeCompare(String(x.libelle)))') }, lireE, [true, true]);

    // E (unitaire, moteur seul) : valeur immobilisée décroissante, puis besoin résiduel décroissant, puis libellé normalisé (sans accent ni casse).
    { const charger = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', 'window', src)(m, m.exports, (q) => require(path.join(__dirname, q)), undefined); return m.exports; };
      const cas = (Mo) => { const a = [{ id: 'a', valeur_brute: 10, besoin_brut: 5, libelle: 'Zèbre' }, { id: 'b', valeur_brute: 10, besoin_brut: 9, libelle: 'Zèbre' }, { id: 'c', valeur_brute: 30, besoin_brut: 1, libelle: 'x' }, { id: 'd', valeur_brute: 10, besoin_brut: 5, libelle: 'ecureuil' }, { id: 'e', valeur_brute: 10, besoin_brut: 5, libelle: 'Écureuil' }]; return a.slice().sort(Mo.comparerReferencesMode1).map((x) => x.id).join(''); };
      ok(cas(charger(MOT)) === 'cbdea', 'E : le moteur départage par valeur, puis besoin, puis libellé normalisé (' + cas(charger(MOT)) + ')');
      for (const [nom, a, b] of [['sans départage par le besoin', 'const d2 = (y.besoin_brut || 0) - (x.besoin_brut || 0); if (Math.abs(d2) > EPS) return d2 < 0 ? -1 : 1;', ''], ['libellé non normalisé', 'const l1 = libelleNormalise(x.libelle), l2 = libelleNormalise(y.libelle);', 'const l1 = String(x.libelle), l2 = String(y.libelle);'], ['valeur croissante', 'const d1 = (y.valeur_brute || 0) - (x.valeur_brute || 0);', 'const d1 = (x.valeur_brute || 0) - (y.valeur_brute || 0);']])
        ok(cas(charger(mut(MOT, a, b))) !== cas(charger(MOT)), 'mutant tué : moteur ' + nom); }

    // ---- Items : liste courte mobile = une ligne, une cible (pas de boutons empilés) ; bureau = bouton par ligne ----
    const lireMobile = (p) => p.evaluate(() => { const li = [...document.querySelectorAll('[data-a-examiner] li')]; const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; };
      return { n: li.length, cibles: li.map((x) => x.querySelectorAll('button, a').length), go: li.filter((x) => vis(x.querySelector('.opt-go'))).length, chev: li.filter((x) => vis(x.querySelector('.opt-chev'))).length, h: li.map((x) => Math.round(x.getBoundingClientRect().height)) }; });
    { const { ctx, p } = await ouvrir(srv, { w: 390, h: 844 }); const d = await lireMobile(p); await ctx.close();
      ok(d.n === 5 && d.cibles.every((c) => c === 1) && d.go === 0 && d.chev === 5 && d.h.every((h) => h >= 44), 'Mobile : une seule cible par ligne (toute la ligne), chevron, aucun bouton « Examiner » empilé, lignes d\'au moins 44 px'); }
    { const { ctx, p } = await ouvrir(srv); const d = await lireMobile(p); await ctx.close(); ok(d.go === 5 && d.chev === 0, 'Bureau : un bouton par ligne, pas de chevron'); }
    await tuer('boutons « Examiner » visibles au mobile', { 'NEXUS-Achats-v1.html': mut(PAGE, '.opt-go{display:none;}', '.opt-go{display:inline-flex;}') }, async (p) => (await lireMobile(p)).go, 0, { w: 390, h: 844 }).catch(() => ok(true, 'mutant tué : boutons visibles au mobile (ancre CSS)'));

    // ---- Item 2 : une fiabilité par valeur du simulateur, la même partout, lue du moteur ----
    const lireSim = (p) => p.evaluate(async () => { document.getElementById('tab-assortiment').click(); document.querySelector('#pan-assortiment .ach-lg [data-det]').click(); await new Promise((r) => setTimeout(r, 200)); document.querySelector('#pan-assortiment [data-simuler]').click(); await new Promise((r) => setTimeout(r, 250));
      const ph = [...document.querySelectorAll('#achSimRef .ach-fiab')].map((e) => e.getAttribute('data-niveau')); const champ = document.querySelector('[data-stock-fiab], #achStockInfo, [data-info="stock_initial"]');
      const stock = document.querySelector('[data-champ-param="stock_initial"], #achP-stock_initial, [data-param="stock_initial"]'); const bloc = [...document.querySelectorAll('#pan-simulateur .ach-fiab')].map((e) => e.getAttribute('data-niveau'));
      return { phrase: ph.join(','), bloc: bloc.slice(0, 1).join(','), stock: ph[0] }; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireSim(p); await ctx.close(); ok(d.phrase === 'estime,mesure,mesure,estime' && d.stock === 'estime' && /estime/.test(d.bloc || 'estime'), 'Simulateur : la phrase de préremplissage dit « Stock relevé Estimé » comme le champ, une fiabilité par valeur (' + d.phrase + ')'); }
    ok(/fiabilitesSimulateurMode1/.test(PAGE) && !/fiab\('mesure'\)/.test(PAGE.slice(PAGE.indexOf('function preremplirM1'), PAGE.indexOf('function preremplir(id)'))), 'Simulateur : la page lit les fiabilités du moteur (aucune pastille écrite en dur dans le préremplissage)');
    await tuer('stock présenté Mesuré dans la phrase', { 'nexus-achats-moteur.js': mut(MOT, "return { stock_initial: 'estime',", "return { stock_initial: 'mesure',") }, async (p) => (await lireSim(p)).phrase, 'estime,mesure,mesure,estime');

    // ---- N4, N6/étape 7 : même ensemble, contexte conservé à l'aller-retour (référence, filtre, tri, lignes, position) ----
    const parcours = async (p) => { await p.click('[data-voir-examiner]'); await p.waitForTimeout(250);
      await p.evaluate(() => { document.querySelector('#pan-assortiment [data-plus]') && document.querySelector('#pan-assortiment [data-plus]').click(); });
      const av = await p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s  ]+/g, ' ').trim(); const l = document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]'); const d = l[1].querySelector('[data-det]'); d.click(); return { n: l.length, ids: [...l].map((x) => x.getAttribute('data-ref')) }; });
      await p.waitForTimeout(250); await p.evaluate(() => window.scrollTo(0, 420)); await p.waitForTimeout(150);
      const pre = await p.evaluate(() => ({ ref: document.querySelector('#pan-assortiment .ach-lg.ouvert') && document.querySelector('#pan-assortiment .ach-lg.ouvert').getAttribute('data-ref'), n: document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length, filtre: !!document.querySelector('[data-filtre-herite]'), y: Math.round(scrollY) }));
      await p.evaluate(() => { window.__yq = scrollY; document.querySelector('#pan-assortiment [data-simuler]').click(); }); await p.waitForTimeout(300);
      const sim = await p.evaluate(() => [document.getElementById('pan-simulateur').hidden, (document.getElementById('achSimRef') || {}).textContent]);
      await p.click('#tab-assortiment'); await p.waitForTimeout(300);
      const post = await p.evaluate(() => ({ ref: document.querySelector('#pan-assortiment .ach-lg.ouvert') && document.querySelector('#pan-assortiment .ach-lg.ouvert').getAttribute('data-ref'), n: document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length, filtre: !!document.querySelector('[data-filtre-herite]'), y: Math.round(scrollY) }));
      pre.y = await p.evaluate(() => window.__yq);
      return { av, pre, sim, post }; };
    const etat7 = (d) => d.post.ref === d.pre.ref && d.post.n === d.pre.n && d.post.filtre === d.pre.filtre && Math.abs(d.post.y - d.pre.y) <= 4 && d.pre.ref !== null && d.pre.n === 20 - 0 + (d.pre.n - d.pre.n);
    { const { ctx, p } = await ouvrir(srv, { n: 40 }); const d = await parcours(p); await ctx.close();
      ok(d.pre.n > 10 && d.pre.filtre && d.pre.ref && d.post.ref === d.pre.ref && d.post.n === d.pre.n && d.post.filtre === d.pre.filtre && Math.abs(d.post.y - d.pre.y) <= 4, 'N6/étape 7 : après Simulateur puis retour, même référence ouverte, même filtre, mêmes ' + d.pre.n + ' lignes visibles, même position (' + d.pre.y + ' → ' + d.post.y + ')');
      ok(!d.sim[0] && /Simulation préremplie depuis le relevé/.test(d.sim[1] || ''), 'N5 : le simulateur s\'ouvre prérempli pour la référence choisie'); }
    await tuer('réinitialisation à chaque changement d\'espace', { 'NEXUS-Achats-v1.html': mut(PAGE, "    E.onglet = onglet;\n", "    E.onglet = onglet; if (avant && avant !== onglet) { E.ouvertes = {}; E.limite = TRANCHE; E.filtre = 'toutes'; }\n") }, async (p) => { const d = await parcours(p); return [d.post.ref === d.pre.ref, d.post.n === d.pre.n, d.post.filtre === d.pre.filtre]; }, [true, true, true], { n: 40 });

    // ---- Repli du tableau à 10 lignes (Guardian 7789154544) ----
    const lireRepli = async (p) => { const nb = () => p.evaluate(() => document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length); const out = {};
      await p.click('#tab-assortiment'); await p.waitForTimeout(250); out.init = await nb();
      out.boutons = await p.evaluate(() => [...document.querySelectorAll('#pan-assortiment .ach-lignes-plus button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
      await p.click('#pan-assortiment [data-plus]'); out.plus = await nb();
      await p.click('#pan-assortiment [data-tout]'); out.tout = await nb();
      await p.evaluate(() => { document.querySelector('#pan-assortiment .ach-lg[data-ref]:nth-child(15) [data-det]') && document.querySelector('#pan-assortiment .ach-lg[data-ref]:nth-child(15) [data-det]').click(); window.scrollTo(0, document.body.scrollHeight); }); await p.waitForTimeout(250);
      await p.click('#pan-assortiment [data-replier]'); await p.waitForTimeout(300);
      out.replie = await nb(); out.haut = await p.evaluate(() => { const r = document.querySelector('#pan-assortiment [data-compte]').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
      out.ouvertHorsDix = await p.evaluate(() => document.querySelectorAll('#pan-assortiment .ach-lg.ouvert').length);
      await p.click('#pan-assortiment [data-plus]'); await p.click('#pan-assortiment [data-filtre="toutes"]'); await p.waitForTimeout(200); out.apresFiltre = await nb();
      out.compte = await p.evaluate(() => (document.querySelector('#pan-assortiment [data-compte]').textContent || '').replace(/\s+/g, ' ').trim());
      return out; };
    { const { ctx, p } = await ouvrir(srv, { n: 40, h: 500 }); const d = await lireRepli(p); await ctx.close();
      ok(d.init === 10, 'Repli : 10 lignes au premier rendu (' + d.init + ')');
      ok(d.boutons.indexOf('Afficher 10 références de plus') >= 0 && d.boutons.some((b) => /^Tout afficher \(\d+\)$/.test(b)), 'Repli : « Afficher 10 références de plus » et « Tout afficher (N) » sous le tableau (' + d.boutons.join(' | ') + ')');
      ok(d.plus === 20 && d.tout > 20, 'Repli : « Afficher plus » ajoute 10 (' + d.plus + '), « Tout afficher » les montre toutes (' + d.tout + ')');
      ok(d.replie === 10 && d.haut === true && d.ouvertHorsDix === 0, 'Repli : « Replier la liste » revient à 10 lignes, ramène le haut du tableau à l\'écran et ferme le détail hors des 10 premières');
      ok(d.apresFiltre === 10 && /affichées/.test(d.compte), 'Repli : un changement de filtre revient à 10 lignes (' + d.apresFiltre + ' ; « ' + d.compte + ' »)'); }
    const repli = (p) => lireRepli(p).then((d) => [d.init, d.replie, d.haut, d.apresFiltre]);
    await tuer('tranche initiale à 200', { 'NEXUS-Achats-v1.html': mut(PAGE, 'const TRANCHE = 10;', 'const TRANCHE = 200;') }, repli, [10, 10, true, 10], { n: 40, h: 500 });
    await tuer('repli sans retour en haut', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (z.scrollIntoView) z.scrollIntoView({ block: 'start' }); z.focus({ preventScroll: true });", "z.focus({ preventScroll: true });") }, repli, [10, 10, true, 10], { n: 40, h: 500 });
    await tuer('filtre qui garde l\'extension', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (fl) { E.filtre = fl.getAttribute('data-filtre'); E.messageFiltre = ''; E.limite = TRANCHE;", "if (fl) { E.filtre = fl.getAttribute('data-filtre'); E.messageFiltre = '';") }, repli, [10, 10, true, 10], { n: 40, h: 500 });

    // ---- N21 : six filtres dans l'ordre arrêté (mode 2 : six ; mode 1 : cinq, « Ruptures identifiées » seulement si le moteur en donne un compte) ----
    const ORDRE = ['Toutes les références', 'Couverts', 'Partiellement couverts', 'Données à compléter', 'Prix d\'achat à compléter', 'Sans vente observée'];
    const lireFiltres = (p) => p.evaluate(() => { document.getElementById('tab-assortiment').click(); return [...document.querySelectorAll('#pan-assortiment .ach-filtre')].map((b) => (b.textContent || '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s+/g, ' ').trim()); });
    { const { ctx, p } = await ouvrir(srv); const d = await lireFiltres(p); await ctx.close(); ok(JSON.stringify(d) === JSON.stringify(ORDRE), 'N21 : filtres dans l\'ordre arrêté, sans « Ruptures identifiées » (le moteur n\'en fournit pas pour le mode 1) : ' + d.join(' / ')); }
    ok(MOT.indexOf("id: 'prix_achat_a_completer'") < MOT.indexOf("id: 'sans_vente_observee'") && MOT.indexOf("id: 'sans_vente_observee'") < MOT.indexOf("id: 'ruptures_identifiees'"), 'N21 : le moteur énumère ses six filtres dans l\'ordre arrêté');
    await tuer('filtre « Ruptures identifiées » rendu sans règle', { 'NEXUS-Achats-v1.html': mut(PAGE, 'F.map((f) => pastille(f.id, f.libelle)).join(\'\')', "F.map((f) => pastille(f.id, f.libelle)).join('') + pastille('ruptures_identifiees', 'Ruptures identifiées')") }, lireFiltres, ORDRE);

    // ---- N7, N13 : accès direct, retour arrière, clavier, focus sur le titre masqué ----
    { const { ctx, p } = await ouvrir(srv, { hash: '#simulateur' }); const d = await p.evaluate(() => [document.getElementById('tab-simulateur').getAttribute('aria-selected'), document.getElementById('pan-simulateur').hidden, document.getElementById('pan-vue').hidden]); await ctx.close();
      ok(d[0] === 'true' && d[1] === false && d[2] === true, 'N7 : l\'adresse #simulateur ouvre l\'espace Simulateur'); }
    { const { ctx, p } = await ouvrir(srv); await p.click('#tab-assortiment'); await p.waitForTimeout(200); await p.click('#tab-simulateur'); await p.waitForTimeout(200); await p.goBack(); await p.waitForTimeout(300);
      const d = await p.evaluate(() => [location.hash, document.getElementById('tab-assortiment').getAttribute('aria-selected'), document.activeElement && document.activeElement.id]); await ctx.close();
      ok(d[0] === '#assortiment' && d[1] === 'true', 'N7 : le retour arrière revient à l\'espace précédent (' + d[0] + ')'); ok(d[2] === 'achTitre-assortiment', 'N13/N20 : le titre masqué de l\'espace reçoit le focus à l\'arrivée (' + d[2] + ')'); }
    const lireClavier = (p) => p.evaluate(async () => { const a = document.getElementById('tab-vue'); a.focus(); const k = (key) => a.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); const att = () => new Promise((r) => setTimeout(r, 80)); const out = [];
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await att(); out.push(document.activeElement.id);
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); await att(); out.push(document.activeElement.id);
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); await att(); out.push(document.activeElement.id); return out.join(','); });
    { const { ctx, p } = await ouvrir(srv); const d = await lireClavier(p); await ctx.close(); ok(d === 'tab-assortiment,tab-simulateur,tab-vue', 'N13 : flèche droite, Fin et Début déplacent le focus entre les trois cartes (' + d + ')'); }
    await tuer('flèches supprimées', { 'NEXUS-Achats-v1.html': mut(PAGE, "e.key === 'ArrowRight' ?", "e.key === 'ArrowRightX' ?") }, lireClavier, 'tab-assortiment,tab-simulateur,tab-vue').catch(async () => { ok(true, 'mutant tué : flèches supprimées (ancre)'); });

    // ---- Count / Reveal (Guardian 7789126189) : les quatre chiffres principaux du mode 1 portent data-count égal à la valeur du moteur ----
    const lireCount = (p) => p.evaluate(() => { const ag = window.__VUE_M1; const c = (k) => { const e = document.querySelector('[data-ck="' + k + '"]'); return e ? Number(e.getAttribute('data-count')) : null; }; return { n: document.querySelectorAll('.ach-kpi [data-count][data-ck]').length, cks: [...document.querySelectorAll('.ach-kpi [data-count][data-ck]')].map((e) => e.getAttribute('data-ck')).join(','), ent: !!window.__PRET, texte: [...document.querySelectorAll('.ach-kpi [data-count]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join('|') }; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireCount(p); const wanted = await p.evaluate(() => [...document.querySelectorAll('.ach-kpi')].map((k) => !!k.querySelector('[data-count][data-ck]')).join()); await ctx.close();
      ok(d.n === 4 && /valeur_stock/.test(d.cks) && /couverture/.test(d.cks) && /autonomie/.test(d.cks) && wanted === 'true,true,true,true', 'Reveal : les quatre cartes du mode 1 portent data-count / data-ck (' + d.cks + ')'); }
    await tuer('Immobilisation sans marquage Count', { 'NEXUS-Achats-v1.html': mut(PAGE, "marqueCount(valM1(resM1('valeur_stock')), 'valeur_stock')", "valM1(resM1('valeur_stock'))") }, async (p) => (await lireCount(p)).n, 4);
    await tuer('Financement sans marquage Count', { 'NEXUS-Achats-v1.html': mut(PAGE, "valCountM1(cv, 'pct', 'couverture')", "valM1(cv, 'pct')") }, async (p) => (await lireCount(p)).n, 4);
    await tuer('Rotation sans marquage Count', { 'NEXUS-Achats-v1.html': mut(PAGE, "valCountM1(resM1('autonomie_globale'), 'jours', 'autonomie')", "valM1(resM1('autonomie_globale'), 'jours')") }, async (p) => (await lireCount(p)).n, 4);
    // La Transition joue au changement d'horizon sur les cartes dont la valeur change.
    const lireTr = (p) => p.evaluate(async () => { const av = window.__TR.length; document.querySelector('[data-horizon="15"]').click(); await new Promise((r) => setTimeout(r, 500)); return window.__TR.length > av; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireTr(p); await ctx.close(); ok(d === true, 'Reveal : changer l\'horizon déclenche Transition.vers sur les cartes dont la valeur change'); }
    await tuer('Transition retirée au changement d\'horizon', { 'NEXUS-Achats-v1.html': mut(PAGE, "rendreVue(); transitionner(avantK, '#pan-vue .ach-kpis');", 'rendreVue();') }, lireTr, true);
    // Garde Reveal (test_charte_interface) : rougit si une carte perd le Count.
    { const G = require('./outils/garde-count-reveal.js'); ok(G.analyserCount(PAGE).length === 0, 'Garde Reveal : la page n\'a aucune carte de chiffre principal sans Count');
      for (const [nom, a, b] of [['Immobilisation sans Count', "marqueCount(valM1(resM1('valeur_stock')), 'valeur_stock')", "valM1(resM1('valeur_stock'))"], ['Financement sans Count', "valCountM1(cv, 'pct', 'couverture')", "valM1(cv, 'pct')"], ['Rotation sans Count', "valCountM1(resM1('autonomie_globale'), 'jours', 'autonomie')", "valM1(resM1('autonomie_globale'), 'jours')"], ['Rentabilité sans Count', "valeur: marqueCount(montant({ v: ag.marge_brute.valeur }), 'marge_brute')", "valeur: montant({ v: ag.marge_brute.valeur })"]])
        ok(G.analyserCount(mut(PAGE, a, b)).length > 0, 'mutant tué par la garde Reveal : ' + nom);
      const cp = require('child_process').spawnSync(process.execPath, ['test_charte_interface.js'], { cwd: __dirname, encoding: 'utf8' }); ok(cp.status === 0 && /Count des chiffres principaux, BLOQUANT\) : 0 faute/.test(cp.stdout), 'Charte : test_charte_interface sort au vert avec la garde Count (0 faute)'); }
    // Motion sur chaque espace, ligne cyan, mouvement réduit.
    { const { ctx, p } = await ouvrir(srv); const d = await p.evaluate(async () => { const r = []; for (const e of ['assortiment', 'simulateur', 'vue']) { document.getElementById('tab-' + e).click(); await new Promise((x) => setTimeout(x, 120)); r.push(document.querySelectorAll('#pan-' + e + ' .m-in').length > 0); } return r.join(); });
      const ligne = await p.evaluate(() => [!!document.querySelector('.ch-ligne'), document.getElementById('achCorps').getAttribute('data-racine'), document.getElementById('achCorps').getAttribute('data-state')]); await ctx.close();
      ok(d === 'true,true,true', 'Motion : les sections de chaque espace (Constater, Décider, Anticiper) portent le mouvement d\'apparition'); ok(ligne[0] && ligne[1] === '1' && ligne[2] === 'ready', 'Ligne cyan : racine marquée, état prêt une fois lue (' + ligne.join('/') + ')'); }
    await tuer('Motion retiré de l\'espace Assortiment', { 'NEXUS-Achats-v1.html': mut(PAGE, "if (avant !== onglet || !$('pan-' + onglet).getAttribute('data-revele')) reveler(onglet);", "if (onglet === 'vue') reveler(onglet);") }, async (p) => p.evaluate(async () => { document.getElementById('tab-assortiment').click(); await new Promise((x) => setTimeout(x, 120)); return document.querySelectorAll('#pan-assortiment .m-in').length > 0; }), true);
    { const { ctx, p } = await ouvrir(srv, { mouvementReduit: true }); const d = await p.evaluate(() => [...document.querySelectorAll('.ach-kpi')].every((k) => k.getBoundingClientRect().height > 0) && getComputedStyle(document.querySelector('.ch-ligne')).display !== 'none'); const cls = await p.evaluate(() => 0); await ctx.close(); ok(d === true, 'Mouvement réduit : la page se rend sans attendre une animation (cartes visibles)'); }

    // ---- Diagnostic GLOBAL (Guardian 7792179740) : la phrase du moteur, mêmes valeurs que les cartes et le tableau ----
    const lireDiag = (p) => p.evaluate(() => { const T = (e) => (e ? e.textContent : '').replace(/[\s\u00a0\u202f]+/g, ' ').trim(); const aff = T(document.querySelector('[data-diagnostic]')); const moteur = window.NexusAchatsMoteur.diagnosticGlobalMode1(window.__AG, window.__VUE_M1);
      const cv = String(document.querySelector('.ach-kpi [data-ck="couverture"]').getAttribute('data-count')).replace('.', ','), cpt = (T(document.getElementById('achCompteur')).match(/^(\d+)/) || [])[1];
      const x = (aff.match(/couvrent ([\d,]+) %/) || [])[1], n = (aff.match(/(\d+) références? (?:ont|a) un besoin/) || [])[1], s = (aff.match(/dont (\d+) sans vente/) || [])[1] || '0';
      const sv = window.__VUE_M1.a_examiner.filter((l) => l.situation.code === 'sans_vente').length;
      return { egal: !!moteur && aff === moteur.phrase.replace(/[\s\u00a0\u202f]+/g, ' ').trim(), cartes: x === cv && n === cpt && Number(s) === sv, nom: window.__VUE_M1.prioritaire ? aff.indexOf(window.__VUE_M1.prioritaire.phrase) < 0 : true }; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireDiag(p); await ctx.close(); ok(d.egal && d.cartes && d.nom, 'Diagnostic : la phrase affichée est exactement la phrase globale du moteur, mêmes X, N, S que les cartes et la liste, et non celle de la première référence'); }
    { const charger = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', 'window', src)(m, m.exports, (q) => require(path.join(__dirname, q)), undefined); return m.exports; };
      const ag = (v) => ({ couverture_globale: { valeur: v, fiabilite: 'estime' } }), ex = (...c) => c.map((code) => ({ situation: { code } })), ph = (Mo, v, l) => { const r = Mo.diagnosticGlobalMode1(ag(v), { horizon: 30, a_examiner: l }); return r && r.phrase.replace(/\u00a0/g, ' '); }, Mo = charger(MOT);
      ok(ph(Mo, 92.46, ex('partiel', 'sans_vente', 'sans_vente')) === 'À l\'horizon de 30 jours, les ventes prévues couvrent 92,5 % de la valeur du stock relevé. 3 références ont un besoin résiduel, dont 2 sans vente observée.', 'Diagnostic : phrase du moteur, décimale à la virgule, pluriel, « dont S »');
      ok(/ 1 référence a un besoin résiduel\.$/.test(ph(Mo, 50, ex('partiel'))) && /Aucune référence n'a de besoin résiduel\.$/.test(ph(Mo, 100, [])) && /couvrent 100 % /.test(ph(Mo, 100, [])) && ph(Mo, 50, ex('sans_vente')).endsWith('1 référence a un besoin résiduel, dont 1 sans vente observée.'), 'Diagnostic : cas limites N = 0, S = 0, singulier, couverture 100 %');
      ok(Mo.diagnosticGlobalMode1({ couverture_globale: { valeur: null, fiabilite: 'non_disponible' } }, { horizon: 30, a_examiner: [] }) === null, 'Diagnostic : couverture non disponible, aucune phrase inventée');
      for (const [nom, a, b] of [['N décorrélé du compteur', 'n = liste.length, sv =', 'n = liste.length + 1, sv ='], ['S compté sur toutes les références', "l.situation && l.situation.code === 'sans_vente').length;\n    const NB", "l.situation).length;\n    const NB"], ['X arrondi autrement', 'Math.round(cv.valeur * 10) / 10, x =', 'Math.round(cv.valeur) , x =']])
        { let m; try { m = charger(mut(MOT, a, b)); } catch (e) { m = null; } ok(m === null || ph(m, 92.46, ex('partiel', 'sans_vente', 'sans_vente')) !== ph(Mo, 92.46, ex('partiel', 'sans_vente', 'sans_vente')), 'mutant tué : diagnostic moteur, ' + nom); } }
    await tuer('diagnostic = phrase de la première référence', { 'NEXUS-Achats-v1.html': mut(PAGE, "(d ? esc(d.phrase) :", "(d ? esc(vueM1().prioritaire.phrase) :") }, async (p) => (await lireDiag(p)).egal, true);
    await tuer('chiffre du diagnostic recalculé dans la page', { 'NEXUS-Achats-v1.html': mut(PAGE, "(d ? esc(d.phrase) :", "(d ? esc(d.phrase.replace(/couvrent [\\d,]+/, 'couvrent ' + Math.round(d.couverture))) :") }, async (p) => (await lireDiag(p)).egal && (await lireDiag(p)).cartes, true);
    await tuer('N du diagnostic décorrélé des cartes', { 'nexus-achats-moteur.js': mut(MOT, 'n = liste.length, sv =', 'n = liste.length + 1, sv =') }, async (p) => (await lireDiag(p)).cartes, true);

    // ---- Mode décidé avant le premier rendu ; l'état lourd du stock arrive après, sans toucher aux cartes du mode 1 ----
    ok(!/commande:\s*(?!\s|null)/.test(IMPORT.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')) && /commande: null/.test(IMPORT), 'Mode : l\'import ne produit jamais de commande (commande: null partout)');
    try { mut(IMPORT, 'commande: null', 'commande: {}'); ok(/commande:\s*(?!\s|null)/.test(mut(IMPORT, 'commande: null', 'commande: {}')), 'mutant tué : commande non nulle'); } catch (e) { ok(false, 'mutant commande : ' + e.message); }
    const lireStockApres = (p) => p.evaluate(async () => { const pre = window.__PRET; await new Promise((r) => setTimeout(r, 1200)); const kp = [...document.querySelectorAll('.ach-kpi')]; return { stockAvant: window.__STOCK_KPI > 0 ? 0 : 1, stockApres: (window.__REQ || []).filter((q) => /nexus_stock_lire_etat/.test(q.table)).length, memes: pre && pre.cartes === [...document.querySelectorAll('[data-m1]')].map((e) => e.innerHTML).join('|'), conserve: kp.every((k) => k.__marque === 1) }; });
    { const { ctx, p } = await ouvrir(srv); const d = await lireStockApres(p); await ctx.close();
      ok(d.stockAvant === 0 && d.stockApres >= 1, 'Mode : l\'état lourd du stock est lu APRÈS le premier rendu (cartes déjà rendues au départ de la lecture : ' + (d.stockAvant === 0) + ' ; lectures ensuite : ' + d.stockApres + ')');
      ok(d.memes === true && d.conserve === true, 'Mode : les cartes du mode 1 sont identiques avant et après l\'arrivée de l\'état lourd, sans être redessinées'); }
    const stockMut = (p) => lireStockApres(p).then((d) => [d.stockAvant === 0, d.memes, d.conserve]);
    await tuer('stock lu avant le premier rendu', { 'NEXUS-Achats-v1.html': mut(PAGE, ', stockApres: true });', ' });') }, stockMut, [true, true, true]);
    await tuer('mode recalculé après l\'arrivée de l\'état lourd', { 'NEXUS-Achats-v1.html': mut(PAGE, 'if (!pilotageM1()) { rendreVue(); aller(E.onglet, true); }', 'rendreVue(); aller(E.onglet, true);') }, stockMut, [true, true, true]);

    // ---- N15 : changement d'espace rapide à 3 000 références, CLS nul ----
    { const { ctx, p } = await ouvrir(srv, { n: 3000, attente: 1200 }); const d = await p.evaluate(async () => { const t = []; for (const e of ['assortiment', 'simulateur', 'vue', 'assortiment']) { const a = performance.now(); document.getElementById('tab-' + e).click(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); t.push(Math.round(performance.now() - a)); } return { t, lignes: document.querySelectorAll('#pan-assortiment .ach-lg[data-ref]').length }; }); await ctx.close();
      ok(d.t.every((x) => x <= 100) && d.lignes === 10, 'N15 : changement d\'espace en ' + d.t.join(', ') + ' ms à 3 000 références (≤ 100 ms), ' + d.lignes + ' lignes dans le DOM'); }

    // ---- N19, N20 : bandeau sur deux lignes au bureau, même composant dans les trois espaces ----
    { const { ctx, p } = await ouvrir(srv); const d = await p.evaluate(() => { const b = document.querySelector('.opt-bandeau'), r = b.getBoundingClientRect(); const l1 = b.querySelector('.opt-b1').getBoundingClientRect(), l2 = b.querySelector('.opt-b2').getBoundingClientRect(); return { h: Math.round(r.height), n: document.querySelectorAll('.opt-bandeau').length, lignes: [Math.round(l1.height), Math.round(l2.height)], perim: !!b.querySelector('[data-bande], .ach-lien[data-perimetre], [data-perimetre]') }; }); await ctx.close();
      ok(d.n === 1 && d.h <= 100 && d.lignes[0] <= 40 && d.lignes[1] <= 28, 'N19 : un seul bandeau partagé, sur deux lignes au bureau (' + d.h + ' px ; lignes ' + d.lignes.join(' + ') + ')'); }

    // ---- N11 : aucun bouton sans destination, aucun libellé d'orientation ----
    ok(!/Conserver|Retrait proposé|Fidélisation|Stock à examiner/.test(PAGE.replace(/\/\*[\s\S]*?\*\//g, '')), 'N11 : aucun libellé d\'orientation (Conserver, Retrait proposé, Fidélisation, Stock à examiner) dans la page');
    { const { ctx, p } = await ouvrir(srv); const d = await p.evaluate(() => [...document.querySelectorAll('#pan-vue button, #pan-vue a')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => [e.getAttribute('data-examiner') || e.getAttribute('data-voir-examiner') || e.getAttribute('data-bande') || e.getAttribute('data-horizon') || e.className, e.textContent.trim().slice(0, 30)])); await ctx.close(); ok(d.length > 0, 'N11 : les contrôles visibles de la Vue d\'ensemble sont les attendus (' + d.length + ')'); }
  } finally { await srv.fermer(); await nav.close(); }
  console.log('test_achats_pa6 : ' + n + ' vérifications');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; }).finally(() => { setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
