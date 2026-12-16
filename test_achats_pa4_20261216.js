// PA-4 : Optima, vue d'ensemble (lots A et B du cahier du gérant ; fiche #643 acceptée par Guardian, comm. 7769198220 et 7770021741).
// Règle → épreuve → mutants (règle 12.10). Partie A : sources (page, moteur, jeu) ; partie B : navigateur sur l'arbre construit (320 à 1920 px, Jour et Sombre), jeux générés de 10 à 3 000 références.
// Aucune valeur réelle, aucune lecture de base (Supabase bouchonné). Sans Playwright ou sans arbre construit, la partie B est SAUTÉE et le dit.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const N = (t) => String(t).replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
const PAGE = L('NEXUS-Achats-v1.html'), MOTSRC = L('nexus-achats-moteur.js'), JEUSRC = L('nexus-achats-jeu-fictif.js'), AUTH = L('nexus-auth.js');
const chargerJeu = (src) => { const g = vm.createContext({}); vm.runInContext(src, g); return g.JEU_FICTIF_ACHATS_V1; };
const JEU = chargerJeu(JEUSRC), M = require('./nexus-achats-moteur.js');
const { generer } = require('./outils/generer-jeu-achats.js');
const sansComm = (h) => h.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
const fonction = (h, nom) => { const i = h.indexOf('function ' + nom + '('); if (i < 0) return ''; const j = h.indexOf('\n  }\n', i); return h.slice(i, j < 0 ? i + 4000 : j + 4); };
const entreeRef = (r) => { const a = r.analyse; return { quantite: r.commande.quantite, pa_ht: r.prix_achat_ht, pv_ht: r.prix_vente_ht, stock_initial: a.stock_initial, ventes_observees: a.ventes_observees, jours_periode: a.jours_ecoules, date_livraison: a.date_livraison, delai_fournisseur_jours: r.delai_fournisseur_jours }; };
const analyseTest = (r) => { const e = entreeRef(r), base = M.analyserCommande(e), a = r.analyse;
  const proj = M.analyserCommande(Object.assign({}, e, { ventes_observees: { valeur: a.ventes_echeance, fiabilite: 'estime', hypotheses: ['x'] }, jours_periode: base.echeance_fournisseur.delai_jours }));
  return { base, proj, serie: M.serieCouverture(e, { jours_ecoules: a.jours_ecoules }) }; };
const eur = (v) => N(v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €');

// ---------- A0. Moteur : un coût de ventes nul parce que les ventes sont sans prix d'achat n'est pas une absence de vente ----------
const motifAutonomie = (moteur, lignes) => moteur.autonomieGlobale(lignes, { jours_historique: 30 }).motif;
const CAS_MOTIF = [
  [[{ id: 'a', stock: 5, pa_ht: null, ventes_fenetre: 10 }], 'prix_achat_absent'],
  [[{ id: 'a', stock: 5, pa_ht: 2, ventes_fenetre: 0 }, { id: 'b', stock: 3, pa_ht: null, ventes_fenetre: 4 }], 'prix_achat_absent'],
  [[{ id: 'a', stock: 5, pa_ht: 2, ventes_fenetre: 0 }], 'aucune_vente_observee'],
  [[{ id: 'a', stock: 5, pa_ht: null, ventes_fenetre: 0 }], 'aucune_vente_observee'],
];
ok(CAS_MOTIF.every(([l, m]) => motifAutonomie(M, l) === m), 'autonomie globale : ventes sans prix d\'achat = motif « prix_achat_absent » ; aucune vente = « aucune_vente_observee »');
const chargerMoteur = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', 'window', src)(m, m.exports, (p) => require(path.join(__dirname, p)), undefined); return m.exports; };
const MUT_MOTEUR = [['le motif ne distingue plus les deux cas', ["nonDisponible(ventesSansPrix ? 'prix_achat_absent' : 'aucune_vente_observee', [hypFenetre], extra)", "nonDisponible('aucune_vente_observee', [hypFenetre], extra)"]],
  ['les ventes sans prix ne sont pas repérées', ["if ((m === 'prix_achat_absent' || m === 'prix_achat_negatif') && ve.v !== null && ve.v > 0) ventesSansPrix = true;", '']]];
MUT_MOTEUR.forEach(([nom, [a, b]]) => { ok(MOTSRC.split(a).length === 2, 'mutant du moteur appliqué : ' + nom); const mod = chargerMoteur(MOTSRC.replace(a, () => b)); ok(!CAS_MOTIF.every(([l, mo]) => motifAutonomie(mod, l) === mo), 'mutant du moteur tué : ' + nom); });

// ---------- A1. Jeu : la sélection prioritaire et les séries concordent avec le moteur ----------
{ let best = null; JEU.references.forEach((r) => { const v = M.valeurStock({ stock: r.stock, pa_ht: r.prix_achat_ht }); if (v.valeur !== null && (best === null || v.valeur > best.v)) best = { id: r.id, v: v.valeur }; });
  ok(best.id === JEU.action.ref, 'référence prioritaire du jeu = plus forte valeur immobilisée parmi les prix d\'achat connus (' + best.id + ')'); }
{ const J = [JEU, generer(120, 3)]; let pb = 0, tot = 0;
  J.forEach((j) => j.references.filter((r) => r.analyse).forEach((r) => { const a = analyseTest(r), der = a.serie.projection[a.serie.projection.length - 1]; tot++;
    if (Math.round(der.ca * 100) !== Math.round(a.proj.ca_attribuable.valeur * 100) || (a.serie.point_couverture && a.serie.point_couverture.j !== a.base.delai_autofinancement.jour_de_couverture)) pb++; }));
  ok(tot > 90 && pb === 0, 'séries : dernier point de la courbe = CA attribuable de l\'analyse à l\'échéance, point de couverture = jour_de_couverture (' + tot + ' références contrôlées)'); }
{ const r1 = analyseTest(JEU.references[0]); ok(r1.base.delai_autofinancement.jour_de_couverture === 22 && r1.base.avance_retard.jours === 8, 'REF-01 : J22 et 8 jours d\'avance (le J19 de l\'ancien jeu était faux ; seul le moteur fait foi)'); }

// ---------- A2. Page : règles ----------
const regles = (h) => {
  const r = [], c = sansComm(h);
  if (/vito|sainte-marie/i.test(h) || !/const afficherStation = \(nom\) =>/.test(h) || !/afficherStation\(JEU\.station\)/.test(h)) r.push('station : aucun nom en dur, fonction d\'affichage qui reçoit le nom');
  if (/vito|sainte-marie/i.test(MOTSRC) || /vito|sainte-marie/i.test(JEUSRC) || JEU.station !== 'Station exemple') r.push('station : ni le moteur ni le jeu ne portent un nom de station (« Station exemple »)');
  if (/Quatre indicateurs/.test(h) || ['Rentabilité', 'Immobilisation', 'Financement', 'Rotation'].some((d) => (h.match(new RegExp("dim: '" + d + "'", 'g')) || []).length !== 1)) r.push('quatre dimensions distinctes, titre intermédiaire supprimé');
  if (/[<>]=?\s*100\b|[!=]==?\s*100\b|\b100\s*[<>]=?/.test(c)) r.push('aucune comparaison à 100 dans la page : le statut vient du moteur');
  if (!/achat_couvert_par_les_ventes/.test(h) || !/M\.classerReference\(/.test(h) || !/MOT\(\)\.FILTRES/.test(h)) r.push('Couvert / Partiel, filtres : lus dans le moteur');
  { const lec = (h.match(/function lireRefMemorisee\(\) \{[^\n]*\}/) || [''])[0], ecr = (h.match(/function memoriserRef\(id\) \{[^\n]*\}/) || [''])[0];
    if (!/try \{ return window\.sessionStorage\.getItem\(CLE_REF\); \} catch \(e\) \{ return null; \}/.test(lec) || !/try \{ window\.sessionStorage\.setItem\(CLE_REF, id\); \} catch \(e\)/.test(ecr) || (c.match(/sessionStorage/g) || []).length !== 2) r.push('sessionStorage : chaque lecture et chaque écriture dans un try/catch'); }
  if (!/VOCABULAIRE\.definitions/.test(h) || /Somme des montants restant|divisée par le coût d'achat des ventes/.test(h)) r.push('définitions : lues dans le VOCABULAIRE du moteur, aucune chaîne locale');
  if (/surstock|anomalie|risque avéré|opportunité|à risque/i.test(c.replace(/aucun risque/gi, ''))) r.push('bloc prioritaire : aucune qualification « surstock », « risque », « anomalie » ou « opportunité »');
  { const f = fonction(h, 'phrasesPrioritaires'); if (!f || (f.match(/const p\d = /g) || []).length !== 2 || /mois|\/ 30\b|Math\./.test(f) || !/return \[p1, p2\]/.test(f)) r.push('bloc prioritaire : deux phrases, construites depuis les champs du moteur, sans conversion en mois'); }
  { const f = fonction(h, 'examiner'); if (!/if \(masquee\) \{ E\.filtre = 'toutes'/.test(f) || !/Filtre retiré pour afficher la référence\./.test(f) || !/lignesFiltrees\(\)\.some/.test(f)) r.push('« Examiner la référence » retire le filtre qui masque la ligne et le dit'); }
  { const f = fonction(h, 'choisirRef'); if (!/\$\('achAnalyseCorps'\)\.innerHTML = corpsAnalyse\(id\)/.test(f) || /setTimeout|requestAnimationFrame|await |\.then\(/.test(f)) r.push('une seule référence par bloc : désignation et valeurs remplacées par une seule écriture'); }
  if (!/const TRANCHE = 200;/.test(h) || !/L\.slice\(0, E\.limite\)/.test(h) || /fetch\(|XMLHttpRequest|\.from\(/.test(c)) r.push('rendu progressif par tranches de 200, aucune requête par référence');
  if (/Stock à examiner|Conserver|Retrait proposé|Fidélisation/.test(c)) r.push('filtres : aucun filtre sans règle validée (« Stock à examiner », recommandations)');
  { const css = (h.match(/<style>[\s\S]*?<\/style>/) || [''])[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/:root\{[^}]*\}/g, '');
    if (/var\(--t-red\)|var\(--red\)/.test(css) || /border-(left|right|inline-start)\s*:[^;}]*var\(--(?:t-)?(green|amber|red|cyan)/.test(css) || /\.ach-lg[^{]*\{[^}]*background:\s*var\(--t-(green|amber|red)/.test(css)) r.push('couleurs : aucun rouge, aucune bordure latérale colorée, aucune ligne entière colorée'); }
  { const m = (h.match(/\.retour\{[^}]*\}/) || [''])[0]; if (!/display:inline-flex/.test(m) || !/align-self:flex-start/.test(m) || !/width:fit-content/.test(m) || !/min-height:44px/.test(m) || /(?<!max-)width:100%|display:block/.test(m)) r.push('.retour : cible réduite au libellé, au moins 44 px de haut'); }
  if (!/@media \(max-width:599px\)\{[^@]*\.ach-c-opt\{display:none;\}/.test(h) || !/\.ach-outils \.ach-tri-mobile\{display:block;\}/.test(h)) r.push('tableau mobile : colonnes secondaires masquées sous 600 px, « Trier par » affiché');
  if (!/data-label="Situation"/.test(h) || !/data-label="Fiabilité"/.test(h)) r.push('situation et fiabilité : deux colonnes distinctes');
  if (!/const tiret = \(code\) => '<span class="ach-tiret" data-nd="1" data-motif="'[^\n]*non disponible : '/.test(h)) r.push('tiret accessible : « non disponible : motif »');
  if (/function carteKpi[\s\S]{0,200}rgba?\(/.test(h)) r.push('aucune couleur en dur');
  return r;
};
ok(regles(PAGE).length === 0, 'règles PA-4 dans la page : ' + regles(PAGE).join(' | '));
const MUTP = [
  ['nom de station en dur', (h) => h.replace('afficherStation(JEU.station)', "afficherStation('Station Sainte-Marie')")],
  ['titre « Quatre indicateurs » rétabli', (h) => h.replace('<h2 class="m-sr">Indicateurs</h2>', '<h2>Quatre indicateurs, quatre dimensions</h2>')],
  ['quatrième carte = second Financement', (h) => h.replace("dim: 'Rotation'", "dim: 'Financement'")],
  ['comparaison à 100 dans la page', (h) => h.replace('const statut = cell.couverture.achat_couvert_par_les_ventes;', 'const statut = cell.couverture.valeur >= 100;')],
  ['filtre « Stock à examiner » ajouté', (h) => h.replace("const pastille = (id, lib)", "const __f = 'Stock à examiner'; const pastille = (id, lib)")],
  ['lecture du stockage hors try/catch', (h) => h.replace("try { return window.sessionStorage.getItem(CLE_REF); } catch (e) { return null; }", "return window.sessionStorage.getItem(CLE_REF);")],
  ['écriture du stockage hors try/catch', (h) => h.replace("try { window.sessionStorage.setItem(CLE_REF, id); } catch (e) { /* stockage indisponible : sélection par défaut au retour */ }", "window.sessionStorage.setItem(CLE_REF, id);")],
  ['définition écrite dans la page', (h) => h.replace("const DEF = () =>", "const __d = 'Somme des montants restant à couvrir'; const DEF = () =>")],
  ['mot « surstock » dans le bloc prioritaire', (h) => h.replace("'Le stock couvre environ '", "'Surstock : le stock couvre environ '")],
  ['conversion en mois', (h) => h.replace("nb(au.valeur, 0) + NB + 'jours de ventes.'", "nb(au.valeur / 30, 0) + NB + 'mois de ventes.'")],
  ['troisième phrase', (h) => h.replace("return [p1, p2];", "const p3 = 'x'; return [p1, p2, p3];")],
  ['« Examiner la référence » sans retrait du filtre', (h) => h.replace("if (masquee) { E.filtre = 'toutes';", "if (false) { E.filtre = 'toutes';")],
  ['remplacement en deux temps', (h) => h.replace("$('achAnalyseCorps').innerHTML = corpsAnalyse(id);", "setTimeout(() => { $('achAnalyseCorps').innerHTML = corpsAnalyse(id); }, 50);")],
  ['tout le tableau rendu d\'un coup', (h) => h.replace('L.slice(0, E.limite)', 'L.slice(0, 99999)')],
  ['rouge utilisé', (h) => h.replace('.ach-couv[data-couvert="non"]{color:var(--t-amber);}', '.ach-couv[data-couvert="non"]{color:var(--t-red);}')],
  ['bordure latérale colorée', (h) => h.replace('.ach-lg{border-bottom:1px solid var(--t-line);}', '.ach-lg{border-bottom:1px solid var(--t-line); border-left:3px solid var(--t-amber);}')],
  ['retour sur toute la largeur', (h) => h.replace('align-self:flex-start; width:fit-content; max-width:100%; min-height:44px;', 'width:100%; min-height:44px;')],
  ['retour trop bas', (h) => h.replace('align-self:flex-start; width:fit-content; max-width:100%; min-height:44px;', 'align-self:flex-start; width:fit-content; max-width:100%; min-height:30px;')],
  ['colonnes secondaires visibles en mobile', (h) => h.replace('.ach-c-opt{display:none;}', '.ach-c-opt{display:block;}')],
  ['tiret sans texte accessible', (h) => h.replace('<span class="m-sr">non disponible : \' + esc(motifLib(code)) + \'</span>', '')],
  ['fiabilité et situation fusionnées', (h) => h.replace('data-label="Fiabilité"', 'data-label="Etat"')],
];
MUTP.forEach(([nom, f]) => { const h2 = f(PAGE); ok(h2 !== PAGE, 'mutant appliqué : ' + nom); ok(regles(h2).length > 0, 'mutant détecté : ' + nom); });
ok((PAGE.match(/nexus-achats-moteur\.js\?v=([\w-]+)/) || [])[1] && !/\?v=20261216-pa2b/.test(PAGE.match(/nexus-achats-moteur\.js\?v=[\w-]+/)[0]), 'le moteur modifié est chargé sous une nouvelle version (?v= relevé)');

// ---------- B. Navigateur (arbre construit) ----------
const fin = () => { console.log('\n' + n + ' vérification(s) passée(s).'); };
const EXPL = '0';
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('  SAUTÉ  partie B : Playwright indisponible. Elle n\'est PAS comptée verte.'); fin(); return; } }
  if (!fs.existsSync(path.join(__dirname, 'nexus-config.js'))) { console.log('  SAUTÉ  partie B : arbre non construit (nexus-config.js absent). Elle n\'est PAS comptée verte.'); fin(); return; }
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const serveur = (over) => new Promise((res) => { const journal = []; const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, ''); journal.push(u); const f = path.join(__dirname, u); if (f.indexOf(__dirname) !== 0) { r.statusCode = 403; return r.end(); } const o = over && over[u];
    if (o !== undefined) { r.setHeader('content-type', MIME[path.extname(u)] || 'text/plain'); return r.end(o); } if (!u || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0, () => res({ port: s.address().port, journal, fermer: () => new Promise((x) => s.close(x)) })); });
  const STUB = "window.supabase={createClient:()=>{const emp=window.__EMP;const ch=(t)=>{const q={select(){return q},eq(){return q},in(){return q},order(){return q},limit(){return q},is(){return q},gte(){return q},lte(){return q},single:async()=>({data:t==='employees'?emp:null,error:null}),maybeSingle:async()=>({data:t==='employees'?emp:null,error:null}),then(ok){ok({data:[],error:null})}};return q};window.__LECTURES=[];return{auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:(t)=>{window.__LECTURES.push(t);return ch(t)},rpc:async()=>({data:null,error:null}),channel:()=>({on(){return this},subscribe(){return this}})}}};";
  const EMP = { gerant: { id: 'u1', username: 'g', nom: 'Gérant fictif', role: 'gerant', est_createur: false, site_id: 'site-fictif' }, createur: { id: 'u1', username: 'c', nom: 'Créateur fictif', role: 'manager', est_createur: true, site_id: 'site-fictif' }, manager: { id: 'u2', username: 'm', nom: 'Manager fictif', role: 'manager', est_createur: false, site_id: 'site-fictif' } };
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('  SAUTÉ  partie B : Chromium indisponible. Elle n\'est PAS comptée verte.'); fin(); return; }
  const ouvrir = async (srv, o) => {
    const ctx = await nav.newContext({ viewport: { width: o.w, height: o.h || (o.w >= 1280 ? 900 : 844) }, reducedMotion: o.reduit ? 'reduce' : 'no-preference' });
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (o.sans && u.indexOf(o.sans) >= 0) return rt.abort(); if (o.moteur && /nexus-achats-moteur\.js/.test(u)) return rt.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'nexus-achats-moteur.js'), 'utf8').replace(/DELAI_FOURNISSEUR_SUPPOSE = 30;/, 'DELAI_FOURNISSEUR_SUPPOSE = ' + o.moteur + ';') }); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
    await ctx.addInitScript((a) => { window.__EXPL = a.expl; window.__EMP = a.emp; try { localStorage.setItem('nexus_theme', a.theme); if (a.bureau) localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ }
      window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { window.__clsErr = String(e); } }, { moteur: o.moteur, expl: EXPL, emp: EMP[o.role || 'gerant'], theme: o.theme || 'sombre', bureau: !!o.bureau });
    if (o.init) await ctx.addInitScript(o.init);
    const p = await ctx.newPage(); if (o.cpu) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: o.cpu }); } const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.port + '/' + (o.page || 'NEXUS-Achats-v1.html') + (o.hash || ''), { waitUntil: 'load' });
    if (o.page) { await p.waitForTimeout(2500); return { ctx, p, erreurs }; }
    await p.waitForFunction(() => { const c = document.getElementById('achCorps'); return c && c.getAttribute('data-synthese') === 'pret'; }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(o.attente || 900); return { ctx, p, erreurs };
  };

  const jeuScript = (j) => '(function(g){g.JEU_FICTIF_ACHATS_V1=' + JSON.stringify(j) + ';})(window);\n';
  const attendre = (p, f, t) => p.waitForFunction(f, null, { timeout: t || 15000 });
  const initPret = () => { document.addEventListener('DOMContentLoaded', () => { new MutationObserver(() => { const c = document.getElementById('achCorps'); if (c && c.getAttribute('data-synthese') === 'pret' && !window.__pret) window.__pret = performance.now(); }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-synthese'] }); }); };
  try {
    const srv = await serveur();
    // « Avant » : arbre construit de la page de production (NEXUS_PERF_AVANT=<dossier>) ; sans lui, seules les mesures « après » sont prises.
    const AVANT = process.env.NEXUS_PERF_AVANT && fs.existsSync(path.join(process.env.NEXUS_PERF_AVANT, 'NEXUS-Achats-v1.html')) ? (f) => fs.readFileSync(path.join(process.env.NEXUS_PERF_AVANT, f), 'utf8') : null;
    // B1. Mobile 320 et 390 px : liste compacte, aucune colonne secondaire, « Trier par », aucun défilement horizontal.
    for (const w of [320, 390]) { const { ctx, p, erreurs } = await ouvrir(srv, { w });
      const d = await p.evaluate(() => { const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }; const lignes = [...document.querySelectorAll('#pan-vue .ach-lg[data-ref]')]; return { defil: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: lignes.length, opt: lignes.filter((l) => [...l.querySelectorAll('.ach-c-opt')].some(vis)).length, tri: vis(document.getElementById('achTriv')) && vis(document.getElementById('achSensv')), entete: vis(document.querySelector('#pan-vue .ach-lg-tete')), deborde: lignes.filter((l) => l.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length, haut: Math.round(lignes[0].getBoundingClientRect().height) }; });
      ok(erreurs.length === 0 && d.defil === 0 && d.n === 12 && d.opt === 0 && d.tri && !d.entete && d.deborde === 0, 'mobile ' + w + ' px : liste compacte (' + d.n + ' lignes de ' + d.haut + ' px), colonnes secondaires masquées, « Trier par » présent, aucun défilement horizontal'); await ctx.close(); }
    // B2. Bureau : table complète, en-tête collant, huit colonnes.
    { const { ctx, p } = await ouvrir(srv, { w: 1280, bureau: true });
      const d = await p.evaluate(() => ({ cols: document.querySelectorAll('#pan-vue .ach-lg-tete [role="columnheader"]').length, collant: getComputedStyle(document.querySelector('#pan-vue .ach-lg-tete')).position, defil: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      ok(d.cols === 9 && d.collant === 'sticky' && d.defil === 0, 'bureau 1280 px : huit colonnes et la colonne du détail, en-tête collant, aucun défilement horizontal'); await ctx.close(); }
    // B3. Lien « Produits » : cible réduite au libellé, au moins 44 px, un appui à côté ne navigue pas.
    for (const w of [390, 1280]) { const { ctx, p } = await ouvrir(srv, { w, bureau: w >= 1280 });
      const d = await p.evaluate(() => { const a = document.getElementById('achRetour'), r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a); const t = g.getBoundingClientRect(); return { h: r.height, w: r.width, texte: t.width, x: r.right, y: r.top + r.height / 2, href: a.getAttribute('href'), vw: document.documentElement.clientWidth }; });
      ok(d.h >= 44 && d.w <= d.texte + 24 && /NEXUS-Produits/.test(d.href), 'lien retour ' + w + ' px : ' + Math.round(d.h) + ' px de haut, ' + Math.round(d.w) + ' px de large pour un libellé de ' + Math.round(d.texte) + ' px');
      if (d.x + 100 < d.vw) { await p.mouse.click(d.x + 100, d.y); await p.waitForTimeout(300); ok(/NEXUS-Achats-v1/.test(p.url()), 'lien retour ' + w + ' px : un appui 100 px à droite du libellé ne navigue pas'); }
      await ctx.close(); }
    // B4. Une seule référence par bloc, à chaque image, y compris pendant le changement de référence.
    const initUne = () => { window.__viol = 0; window.__obs = 0; document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('pan-vue'); new MutationObserver(() => { const refs = new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref'))); window.__obs++; if (refs.size > 1) window.__viol++; }).observe(b, { childList: true, subtree: true }); }); };
    const changerRef = async (p, idx) => { await p.click('#achRefInput'); await p.waitForSelector('#achRefListe li[data-opt]'); const id = await p.evaluate((i) => { const li = document.querySelectorAll('#achRefListe li[data-opt]')[i]; const id = li.getAttribute('data-opt'); li.click(); return id; }, idx); return id; };
    const parRef = async (srv2) => { const { ctx, p, erreurs } = await ouvrir(srv2, { w: 1280, bureau: true, init: initUne }); const lu = []; for (const i of [1, 4, 6, 2]) { const id = await changerRef(p, i); await p.waitForTimeout(150); lu.push(await p.evaluate((x) => ({ id: x, vues: [...new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref')))], champ: document.getElementById('achRefInput').value }), id)); } const v = await p.evaluate(() => ({ viol: window.__viol, obs: window.__obs })); await ctx.close(); return { lu, v, erreurs }; };
    { const r = await parRef(srv); ok(r.erreurs.length === 0 && r.v.viol === 0 && r.v.obs >= 4 && r.lu.every((x) => x.vues.length === 1 && x.vues[0] === x.id), 'une seule référence par bloc : ' + r.v.obs + ' remplacements observés à chaque mutation du DOM, 0 état mixte, désignation et valeurs de la même référence'); }
    // B5. Mémoire de la sélection : conservée au rechargement ; un stockage qui lève une exception ne casse rien.
    { const { ctx, p } = await ouvrir(srv, { w: 1280, bureau: true }); const id = await changerRef(p, 3); await p.reload({ waitUntil: 'load' }); await attendre(p, () => document.getElementById('achCorps').getAttribute('data-synthese') === 'pret'); await p.waitForTimeout(300);
      const r = await p.evaluate(() => [...new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref')))]); ok(r.length === 1 && r[0] === id, 'la référence choisie est conservée au rechargement (' + id + ')'); await ctx.close(); }
    const initLeve = () => { Storage.prototype.getItem = function () { throw new Error('stockage indisponible'); }; Storage.prototype.setItem = function () { throw new Error('stockage indisponible'); }; };
    { const { ctx, p, erreurs } = await ouvrir(srv, { w: 1280, bureau: false, init: initLeve }); const id = await changerRef(p, 2).catch(() => null); await p.waitForTimeout(200);
      const r = await p.evaluate(() => ({ pret: document.getElementById('achCorps').getAttribute('data-synthese'), k: document.querySelectorAll('#pan-vue .ach-kpi').length, refs: [...new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref')))] }));
      ok(erreurs.length === 0 && r.pret === 'pret' && r.k === 4 && id && r.refs.length === 1 && r.refs[0] === id, 'stockage qui lève une exception : la page s\'ouvre, la référence se change, aucune erreur'); await ctx.close(); }
    // B6. « Examiner la référence » retire le filtre qui masque la ligne et le dit.
    { const { ctx, p } = await ouvrir(srv, { w: 1280, bureau: true }); await p.click('#pan-vue [data-filtre="couverts"]'); await p.waitForTimeout(100);
      const av = await p.evaluate(() => ({ ref: document.querySelector('#pan-vue [data-examiner]').getAttribute('data-examiner'), lignes: document.querySelectorAll('#pan-vue .ach-lg[data-ref]').length }));
      await p.click('#pan-vue [data-examiner]'); await p.waitForTimeout(200);
      const ap = await p.evaluate((ref) => ({ filtre: document.querySelector('#pan-vue [data-filtre][aria-pressed="true"]').getAttribute('data-filtre'), dit: /Filtre retiré pour afficher la référence/.test(document.querySelector('#pan-vue [data-compte]').innerText), ligne: !!document.querySelector('#pan-vue .ach-lg[data-ref="' + ref + '"]'), choisie: [...new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref')))] }), av.ref);
      ok(av.lignes < 12 && ap.filtre === 'toutes' && ap.dit && ap.ligne && ap.choisie.length === 1 && ap.choisie[0] === av.ref, '« Examiner la référence » : filtre « Couverts » retiré, message écrit, ligne ' + av.ref + ' affichée'); await ctx.close(); }
    // B7. Couvert / Partiel suivent le moteur, jamais la valeur affichée.
    { const J = JSON.parse(JSON.stringify(JEU)); const r = J.references[0]; r.commande.ca_ht = Math.round(r.commande.achat_ht * 0.9996 * 10000) / 10000; r.couverture.v = 99.96;
      const s2 = await serveur({ 'nexus-achats-jeu-fictif.js': jeuScript(J) }); const { ctx, p } = await ouvrir(s2, { w: 1280, bureau: true });
      const d = await p.evaluate(() => { const l = document.querySelector('#pan-vue .ach-lg[data-ref="REF-01"]'); return { cov: l.querySelector('[data-label="Couverture"]').innerText.replace(/[\s  ]/g, ''), sit: l.querySelector('[data-label="Situation"]').innerText.trim() }; });
      ok(/^100(,0)?%/.test(d.cov) && d.sit === 'Partiel', 'couverture de 99,96 % affichée « 100 % » mais statut « ' + d.sit + ' » : le statut vient du moteur, pas de la valeur affichée'); await ctx.close();
      const MUT = PAGE.replace('const statut = cell.couverture.achat_couvert_par_les_ventes;', 'const statut = Math.round(cell.couverture.valeur * 10) / 10 >= 100;'); ok(MUT !== PAGE, 'mutant appliqué : statut lu sur la valeur arrondie');
      const s3 = await serveur({ 'nexus-achats-jeu-fictif.js': jeuScript(J), 'NEXUS-Achats-v1.html': MUT }); const b = await ouvrir(s3, { w: 1280, bureau: true });
      const d3 = await b.p.evaluate(() => document.querySelector('#pan-vue .ach-lg[data-ref="REF-01"] [data-label="Situation"]').innerText.trim()); ok(d3 !== 'Partiel', 'mutant tué : statut lu sur la valeur arrondie (« ' + d3 + ' »)'); await b.ctx.close(); await s3.fermer(); await s2.fermer(); }
    // B8. Aucun rouge, aucune bordure latérale colorée, aucune ligne entièrement colorée.
    { const { ctx, p } = await ouvrir(srv, { w: 1280, bureau: true });
      const d = await p.evaluate(() => { const rouge = (c) => { const m = (c || '').match(/\d+(\.\d+)?/g); if (!m || m.length < 3) return false; const [r, g, b] = m.map(Number); const a = m.length > 3 ? Number(m[3]) : 1; return a > 0.3 && r > 190 && g < 90 && b < 90; }; let r = 0, bord = 0, fond = 0; document.querySelectorAll('#pan-vue *, #achAnalyse *').forEach((e) => { const cs = getComputedStyle(e); if (rouge(cs.color) || rouge(cs.backgroundColor) || rouge(cs.borderTopColor)) r++; if (parseFloat(cs.borderLeftWidth) > 1 && cs.borderLeftStyle !== 'none' && e.matches('.ach-lg, .ach-lg-main, .ach-kpi, .ach-action')) bord++; if (e.matches('.ach-lg') && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/rgba?\(\d+, \d+, \d+, 0\)/.test(cs.backgroundColor)) fond++; }); return { r, bord, fond }; });
      ok(d.r === 0 && d.bord === 0 && d.fond === 0, 'aucun rouge (' + d.r + '), aucune bordure latérale colorée (' + d.bord + '), aucune ligne entièrement colorée (' + d.fond + ')'); await ctx.close(); }
    // B9. Définitions : le texte affiché vient du moteur (VOCABULAIRE).
    { const { ctx, p } = await ouvrir(srv, { w: 1280, bureau: true }); const t = await p.evaluate(() => [...document.querySelectorAll('#pan-vue [data-bulle]')].map((b) => b.getAttribute('data-bulle')).join('\n'));
      const D = M.VOCABULAIRE.definitions; ok(t.indexOf(D.besoin_cumule.definition) >= 0 && t.indexOf(D.autonomie_globale.definition) >= 0 && t.indexOf(D.solde_apres_compensation.definition) >= 0, 'définitions : besoin cumulé, solde après compensation et autonomie globale lus dans le VOCABULAIRE du moteur'); await ctx.close(); }
    // B10. Filtres : les compteurs sont ceux du moteur ; les ruptures n'existent que dans un jeu qui en contient.
    { const J = generer(120, 5); const s2 = await serveur({ 'nexus-achats-jeu-fictif.js': jeuScript(J) }); const { ctx, p } = await ouvrir(s2, { w: 1280, bureau: true });
      const d = await p.evaluate(() => { const o = {}; document.querySelectorAll('#pan-vue [data-filtre]').forEach((b) => { o[b.getAttribute('data-filtre')] = Number(b.querySelector('.ach-filtre-n').textContent.replace(/\D/g, '')); }); return o; });
      const lignes = []; for (const id of Object.keys(d)) { await p.click('#pan-vue [data-filtre="' + id + '"]'); await p.waitForTimeout(60); lignes.push([id, await p.evaluate(() => Number(document.querySelector('#pan-vue [data-compte]').innerText.match(/^\d+/)[0]))]); }
      ok(lignes.every(([id, k]) => k === d[id]) && d.ruptures_identifiees > 0 && d.toutes === 120, 'filtres : chaque compteur égale le nombre de lignes affichées (' + lignes.map((x) => x.join('=')).join(', ') + ')'); await ctx.close(); await s2.fermer(); }
    // B11. Performance : quatre tailles de jeu, avant (page de production) et après. Lectures d'agent, aucun jugement d'apparence.
    const mesurer = async (version, taille, cpu) => { const J = generer(taille, 11); const over = { 'nexus-achats-jeu-fictif.js': jeuScript(J) };
      if (version === 'avant') { over['NEXUS-Achats-v1.html'] = AVANT('NEXUS-Achats-v1.html'); over['nexus-achats-moteur.js'] = AVANT('nexus-achats-moteur.js'); }
      const s2 = await serveur(over); const t0 = Date.now(); let r;
      try { const { ctx, p, erreurs } = await ouvrir(s2, { w: 1280, bureau: true, init: initPret, attente: 300, cpu }); const pret = await p.evaluate(() => window.__pret || null); const dom = await p.evaluate(() => document.querySelectorAll('#pan-vue [data-ref].ach-lg, #pan-vue tbody tr').length);
        const clsChargement = await p.evaluate(() => window.__cls); const req0 = s2.journal.length; const tm = (code) => p.evaluate(code);
        let filtre, tri, detail, ref = null;
        if (version === 'apres') {
          filtre = await tm(() => { const t = performance.now(); document.querySelector('#pan-vue [data-filtre="couverts"]').click(); void document.body.offsetHeight; return performance.now() - t; });
          tri = await tm(() => { const t = performance.now(); document.querySelector('#pan-vue [data-tri="valeur_stock"]').click(); void document.body.offsetHeight; return performance.now() - t; });
          detail = await tm(() => { const t = performance.now(); document.querySelector('#pan-vue [data-det]').click(); void document.body.offsetHeight; return performance.now() - t; });
          await p.click('#achRefInput'); await p.waitForSelector('#achRefListe li[data-opt]'); ref = await tm(() => { const li = document.querySelectorAll('#achRefListe li[data-opt]')[3]; const t = performance.now(); li.click(); void document.body.offsetHeight; return performance.now() - t; });
        } else {
          filtre = await tm(() => { const i = document.getElementById('achRech1'); if (!i) return null; const t = performance.now(); i.value = 'fictive 0'; i.dispatchEvent(new Event('input', { bubbles: true })); void document.body.offsetHeight; return performance.now() - t; });
          tri = await tm(() => { const s = document.getElementById('achTri1'); if (!s) return null; const t = performance.now(); s.value = 'valeur_stock'; s.dispatchEvent(new Event('change', { bubbles: true })); void document.body.offsetHeight; return performance.now() - t; });
          detail = null;
        }
        await p.waitForTimeout(200); const cls = clsChargement; const clsApres = await p.evaluate(() => window.__cls); const req1 = s2.journal.length; await ctx.close();
        r = { version, taille, cpu: cpu || 1, pret: pret === null ? null : Math.round(pret), lignesDom: dom, filtre: filtre === null ? null : Math.round(filtre), tri: tri === null ? null : Math.round(tri), detail: detail === null ? null : Math.round(detail), ref: ref === null ? null : Math.round(ref), cls: Math.round(cls * 10000) / 10000, clsInteractions: Math.round(clsApres * 10000) / 10000, requetes: req1 - req0, erreurs: erreurs.length };
      } catch (e) { r = { version, taille, cpu: cpu || 1, echec: String(e.message).split('\n')[0].slice(0, 90) }; } await s2.fermer(); return r; };
    const lignesPerf = []; const resultats = {};
    for (const taille of [10, 100, 1000, 3000]) for (const version of AVANT ? ['avant', 'apres'] : ['apres']) { const r = await mesurer(version, taille); resultats[version + taille] = r; lignesPerf.push(r); console.log('      perf ' + JSON.stringify(r)); }
    { const r = await mesurer('apres', 3000, 6); lignesPerf.push(r); console.log('      perf (processeur ×6, relevé seul) ' + JSON.stringify(r)); }
    { const a = resultats.apres3000; ok(a && !a.echec && a.erreurs === 0 && a.pret !== null && a.pret <= 2000 && a.filtre <= 200 && a.tri <= 200 && a.detail <= 100 && a.ref <= 200 && a.cls <= 0.001 && a.lignesDom <= 200 && a.requetes === 0, '3 000 références, sans ralentissement : premier rendu utile ' + (a && a.pret) + ' ms (≤ 2 000), filtre ' + (a && a.filtre) + ' ms et tri ' + (a && a.tri) + ' ms (≤ 200), détail ' + (a && a.detail) + ' ms (≤ 100), changement de référence ' + (a && a.ref) + ' ms (≤ 200), CLS ' + (a && a.cls) + ', ' + (a && a.lignesDom) + ' lignes dans le DOM (≤ 200), ' + (a && a.requetes) + ' requête'); }
    fs.writeFileSync(path.join(process.env.NEXUS_PERF_SORTIE || require('os').tmpdir(), 'perf-optima-pa4.json'), JSON.stringify(lignesPerf, null, 1));
    // B12. Mutants navigateur : un au moins par règle de comportement.
    const MUTB = [
      ['remplacement en deux temps du bloc d\'analyse', (h) => h.replace("$('achAnalyseCorps').innerHTML = corpsAnalyse(id);", "$('achAnalyseCorps').innerHTML = corpsAnalyse(id); const g0 = document.querySelector('#achAnalyse .ach-an-graphe'); if (g0) { g0.setAttribute('data-ref', 'REF-01'); setTimeout(() => { g0.setAttribute('data-ref', id); }, 40); }"), async (s) => { const r = await parRef(s); return r.v.viol > 0 || r.lu.some((x) => x.vues.length !== 1); }],
      ['lecture du stockage sans protection', (h) => h.replace('try { return window.sessionStorage.getItem(CLE_REF); } catch (e) { return null; }', 'return window.sessionStorage.getItem(CLE_REF);'), async (s) => { const { ctx, p, erreurs } = await ouvrir(s, { w: 1280, init: initLeve }); const k = await p.evaluate(() => document.querySelectorAll('#pan-vue .ach-kpi').length); await ctx.close(); return erreurs.length > 0 || k !== 4; }],
      ['écriture du stockage sans protection', (h) => h.replace('try { window.sessionStorage.setItem(CLE_REF, id); } catch (e) { /* stockage indisponible : sélection par défaut au retour */ }', 'window.sessionStorage.setItem(CLE_REF, id);'), async (s) => { const { ctx, p, erreurs } = await ouvrir(s, { w: 1280, bureau: true, init: initLeve }); await changerRef(p, 2).catch(() => null); await p.waitForTimeout(150); const r = await p.evaluate(() => [...new Set([...document.querySelectorAll('#achAnalyse [data-ref]')].map((e) => e.getAttribute('data-ref')))].length); await ctx.close(); return erreurs.length > 0 || r !== 1; }],
      ['« Examiner » ne retire plus le filtre', (h) => h.replace("if (masquee) { E.filtre = 'toutes';", "if (false) { E.filtre = 'toutes';"), async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); await p.click('#pan-vue [data-filtre="couverts"]'); await p.click('#pan-vue [data-examiner]'); await p.waitForTimeout(150); const v = await p.evaluate(() => /Filtre retiré/.test(document.querySelector('#pan-vue [data-compte]').innerText)); await ctx.close(); return !v; }],
      ['lien retour sur toute la largeur', (h) => h.replace('align-self:flex-start; width:fit-content; max-width:100%; min-height:44px;', 'width:100%; min-height:44px;'), async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const d = await p.evaluate(() => { const a = document.getElementById('achRetour'), r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a); return r.width > g.getBoundingClientRect().width + 24; }); await ctx.close(); return d; }],
      ['lien retour de 30 px', (h) => h.replace('max-width:100%; min-height:44px;', 'max-width:100%; min-height:30px;'), async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const d = await p.evaluate(() => document.getElementById('achRetour').getBoundingClientRect().height < 44); await ctx.close(); return d; }],
      ['lien retour avec un grand remplissage', (h) => h.replace('min-height:44px; padding:0 8px 0 0;', 'min-height:44px; padding:0 120px 0 0;'), async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const d = await p.evaluate(() => { const a = document.getElementById('achRetour'), r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a); return r.width > g.getBoundingClientRect().width + 24; }); await ctx.close(); return d; }],
      ['tableau mobile : colonnes secondaires visibles', (h) => h.replace('.ach-c-opt{display:none;}', '.ach-c-opt{display:block;}'), async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const d = await p.evaluate(() => [...document.querySelectorAll('#pan-vue .ach-lg[data-ref] .ach-c-opt')].some((e) => e.getBoundingClientRect().height > 0)); await ctx.close(); return d; }],
      ['définition du besoin cumulé écrite dans la page', (h) => h.replace('const defFin = D.besoin_cumule.definition + \' \'', 'const defFin = \'Somme des montants restant à couvrir. \''), async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const t = await p.evaluate(() => [...document.querySelectorAll('#pan-vue [data-bulle]')].map((b) => b.getAttribute('data-bulle')).join('\n')); await ctx.close(); return t.indexOf(M.VOCABULAIRE.definitions.besoin_cumule.definition) < 0; }],
      ['tout le tableau rendu d\'un coup (3 000 références)', (h) => h.replace('L.slice(0, E.limite)', 'L.slice(0, 99999)'), async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true, attente: 300 }); const d = await p.evaluate(() => document.querySelectorAll('#pan-vue .ach-lg[data-ref]').length); await ctx.close(); return d > 200; }, 3000],
    ];
    for (const [nom, mut, verif, taille] of MUTB) { const h2 = mut(PAGE); ok(h2 !== PAGE, 'mutant navigateur appliqué : ' + nom); const over = { 'NEXUS-Achats-v1.html': h2 }; if (taille) over['nexus-achats-jeu-fictif.js'] = jeuScript(generer(taille, 11)); const s4 = await serveur(over); let det = false; try { det = await verif(s4); } finally { await s4.fermer(); } ok(det, 'mutant navigateur détecté : ' + nom); }
    await srv.fermer();
  } finally { await nav.close(); }
  fin();
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; }).finally(() => { setTimeout(() => process.exit(process.exitCode || 0), 200).unref(); });
setTimeout(() => { console.error('  ÉCHEC délai maximal de 900 s dépassé : arrêt'); process.exit(1); }, 900000).unref();
