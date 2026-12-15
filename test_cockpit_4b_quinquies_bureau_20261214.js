// Cockpit, lot 4b-quinquies (request-27) : vue bureau sans décalage au premier rendu, lectures de la fiche employé partagées, cases d'attente et titre de synthèse à hauteur stable.
// Limite assumée : aucun navigateur ici. Aucun temps, aucun px, aucun CLS n'est mesuré ; la bascule bureau/mobile et le décompte des lectures sont prouvés sur des mondes simulés.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');

// ---------- monde 1 : le script d'en-tête et le script de début de corps, joués sur un faux document
function classes() { const s = new Set(); return { s, add: (c) => s.add(c), contains: (c) => s.has(c) }; }
function scriptsInline(CK) {
  const tete = CK.slice(0, CK.indexOf('</head>'));
  const m = [...tete.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).filter((x) => /nexus_vue_bureau/.test(x));
  const corps = CK.slice(CK.indexOf('<body>'), CK.indexOf('<div class="phone">'));
  const b = [...corps.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
  return { entete: m[0] || '', debutCorps: b[0] || '' };
}
function jouer(CK, stockage, lever) {
  const { entete, debutCorps } = scriptsInline(CK);
  const html = classes(), body = classes();
  const ls = lever ? { getItem() { throw new Error('bloqué'); } } : { getItem: (k) => (k in stockage ? stockage[k] : null) };
  const ctx = vm.createContext({ document: { documentElement: { classList: html }, body: { classList: body } }, localStorage: ls });
  let leve = false; try { vm.runInContext(entete, ctx); vm.runInContext(debutCorps, ctx); } catch (e) { leve = true; }
  return { html: [...html.s], body: [...body.s], leve };
}

// ---------- monde 2 : nexus-desktop.js chargé tel quel, client simulé qui compte les lectures
function monde(DJ, employeDeLaPage, ligne, options) {
  options = options || {};
  const lectures = [];
  const constructeur = (table) => {
    const q = { table, filtres: {}, head: false };
    const b = {
      select(c, o) { q.cols = c; q.head = !!(o && o.head); return b; },
      eq(k, v) { q.filtres[k] = v; return b; },
      gte() { return b; },
      maybeSingle() { lectures.push(table); return Promise.resolve({ data: table === 'employees' ? ligne : null, error: null }); },
      then(res, rej) {
        lectures.push(table);
        const data = table === 'campagnes_nexus' ? (options.campagnes || []) : [];
        return Promise.resolve({ data, count: 0, error: null }).then(res, rej);
      },
    };
    return b;
  };
  const noeud = () => ({ appendChild() {}, querySelector: () => null, querySelectorAll: () => [], classList: classes(), style: {}, setAttribute() {}, addEventListener() {} });
  const document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: noeud, body: noeud(), head: noeud(), documentElement: noeud() };
  const ctx = vm.createContext({ console: { error() {}, log() {}, warn() {} }, document, Promise, Date, Math, JSON, Number, String, Array, Object, Set, Map, setTimeout, clearTimeout, URLSearchParams,
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    nexusClient: { auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) }, from: constructeur } });
  ctx.window = ctx; ctx.globalThis = ctx; ctx.location = { pathname: '/NEXUS-Cockpit-v2.html', search: '', reload() {} };
  if (employeDeLaPage !== undefined) ctx.NEXUS_EMPLOYE_PAGE = employeDeLaPage;
  vm.runInContext(DJ, ctx);
  return { ctx, lectures };
}
const emp = (p) => Object.assign({ id: 'u1', role: 'gerant', role_reel: 'gerant', est_createur: false, site_id: 'site-fictif', consultation_externe: false }, p || {});
const compte = (l, t) => l.filter((x) => x === t).length;
const duMenu = async (DJ, page, ligne, options) => {
  const { ctx, lectures } = monde(DJ, page, ligne, options);
  const gestion = await vm.runInContext('nexusRoleGestion()', ctx);
  await vm.runInContext('nexusVerifierAlertesFdj()', ctx);
  // le doc simulé n'a pas le lien « Achats » : la fonction s'arrête avant de lire les campagnes ; on la rejoue avec un lien présent
  ctx.document.querySelector = (sel) => (/NEXUS-Campagne-v2\.html/.test(sel) ? { querySelector: () => null, appendChild() {} } : null);
  await vm.runInContext('nexusVerifierAlerteAchats()', ctx);
  return { gestion, lectures };
};

// ---------- épreuves rejouées sur les mutants
async function epreuves(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir), DJ = lire('nexus-desktop.js', dir);
  const CKs = sansComm(CK);

  // 1. la vue bureau est posée AVANT le premier rendu
  const iHead = CK.indexOf('</head>'), iPhone = CK.indexOf('<div class="phone">'), iDesk = CK.indexOf('<script src="nexus-desktop.js');
  const { entete, debutCorps } = scriptsInline(CK);
  ok(entete && CK.indexOf(entete) < iHead && CK.indexOf(entete) < iDesk && CK.indexOf(entete) < CK.indexOf('<style>'), 'la lecture de nexus_vue_bureau est un script d\'en-tête, avant les styles et avant nexus-desktop.js');
  ok(!/DOMContentLoaded|addEventListener|setTimeout|requestAnimationFrame|async|defer|type="module"/.test(entete + debutCorps), 'ce script est synchrone : aucune attente du chargement, aucun délai');
  ok(debutCorps && CK.indexOf(debutCorps) < iPhone && CK.indexOf('<body>') < CK.indexOf(debutCorps), 'la classe du corps est posée par un script placé avant tout contenu du corps');
  const m = jouer(CK, {}, false), b = jouer(CK, { nexus_vue_bureau: 'on' }, false), r = jouer(CK, { nexus_vue_bureau: 'on', nexus_menu_etat_v1: 'rail' }, false), c = jouer(CK, { nexus_vue_bureau: 'on', nexus_menu_etat_v1: 'cache' }, false), x = jouer(CK, { nexus_vue_bureau: 'on', nexus_menu_etat_v1: 'zzz' }, false), off = jouer(CK, { nexus_vue_bureau: 'off' }, false), l = jouer(CK, {}, true);
  ok(m.html.length === 0 && m.body.length === 0 && off.html.length === 0 && off.body.length === 0, 'vue mobile (par défaut ou réglage « off ») : aucune classe de bureau, aucun changement');
  ok(b.html.includes('nexus-bureau-pre') && b.body.includes('nexus-desktop') && !b.html.some((k) => /rail|cache/.test(k)), 'vue bureau : la classe est posée sur la page puis sur le corps avant le premier rendu');
  ok(r.html.includes('nexus-bureau-pre-rail') && c.html.includes('nexus-bureau-pre-cache') && !x.html.some((k) => /rail|cache/.test(k)), 'menu en rail ou masqué : sa largeur est connue d\'avance ; une valeur inconnue = menu ouvert');
  ok(l.html.length === 0 && l.body.length === 0 && !l.leve, 'stockage illisible : la page reste en vue mobile, sans erreur');

  // 2. la mise en page de départ est celle de la coquille partagée (mêmes valeurs)
  const largeurs = { ouvert: /\.nexus-sidebar\{\s*width:(\d+)px/.exec(DJ), grand: /@media \(min-width:1600px\)\{\s*\.nexus-sidebar\{width:(\d+)px/.exec(DJ), rail: /body\.nexus-menu-rail #nexus-sidebar-principal, body\.nexus-menu-rail #nexus-sidebar-principal\.nexus-sidebar\{width:(\d+)px/.exec(DJ), marge: /body\.nexus-desktop\.nexus-menu-cache > \.phone, body\.nexus-desktop\.nexus-menu-cache > \.app\{margin-left:(\d+)px/.exec(DJ) };
  const place = /::before\{content:""; flex:0 0 (\d+)px;/.exec(CK), placeGrand = /min-width:1600px\)\{ html\.nexus-bureau-pre body\.nexus-desktop:not\(:has\(#nexus-sidebar-principal\)\)::before\{flex-basis:(\d+)px;\}/.exec(CK), placeRail = /pre-rail body\.nexus-desktop:not\(:has\(#nexus-sidebar-principal\)\)::before\{flex-basis:(\d+)px;\}/.exec(CK), placeCache = /pre-cache body\.nexus-desktop:not\(:has\(#nexus-sidebar-principal\)\)::before\{flex-basis:(\d+)(?:px)?;\}/.exec(CK), margeCache = /pre-cache body\.nexus-desktop > \.phone\{margin-left:(\d+)px;\}/.exec(CK);
  ok(largeurs.ouvert && place && place[1] === largeurs.ouvert[1], 'la place réservée à la barre latérale ouverte est celle de la barre (' + (largeurs.ouvert && largeurs.ouvert[1]) + ' px)');
  ok(largeurs.grand && placeGrand && placeGrand[1] === largeurs.grand[1], 'dès 1600 px : même largeur que la barre (' + (largeurs.grand && largeurs.grand[1]) + ' px)');
  ok(largeurs.rail && placeRail && placeRail[1] === largeurs.rail[1], 'en rail : même largeur que la barre (' + (largeurs.rail && largeurs.rail[1]) + ' px)');
  ok(placeCache && placeCache[1] === '0' && largeurs.marge && margeCache && margeCache[1] === largeurs.marge[1], 'masquée : aucune place, même marge de 16 px que la coquille');
  ok(/html\.nexus-bureau-pre body\.nexus-desktop > \.phone\{max-width:none !important; flex:1; min-width:0; border-left:none !important;\}/.test(CK) && /body\.nexus-desktop > \.phone, body\.nexus-desktop > \.app\{\s*max-width:none !important; flex:1; min-width:0;\s*border-left:none !important;/.test(DJ), 'la largeur du contenu (.phone) est celle de la coquille dès le premier rendu');
  ok(/html\.nexus-bureau-pre body\.nexus-desktop\{justify-content:flex-start !important; align-items:stretch;\}/.test(CK) && /html\.nexus-bureau-pre body\.nexus-desktop \.desktop-grid\{column-count:2; column-gap:20px;/.test(CK) && /body\.nexus-desktop \.desktop-grid\{column-count:2; column-gap:20px;/.test(DJ), 'alignement du corps et deux colonnes : mêmes valeurs que la coquille');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(CK.slice(CK.indexOf('Lot 4b-quinquies : mise en page'), CK.indexOf('</style>'))), 'aucune couleur en dur dans le bloc ajouté');
  { const tag = (h) => (/nexus-desktop\.js\?v=([A-Za-z0-9._-]+)/.exec(h) || [])[1];
    const pages = fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f)).map((f) => [f, tag(lire(f, __dirname))]).filter((x) => x[1]);
    ok(tag(CK) && pages.length > 50 && pages.every((x) => x[1] === pages[0][1]), 'nexus-desktop.js est modifié : toutes les pages qui le chargent (' + pages.length + ') portent le même ?v= relevé (aucune valeur figée ici)'); }

  // 3. une seule lecture de la fiche employé (le rôle et le site viennent de la page)
  const gerant = emp(), manager = emp({ role: 'manager', role_reel: 'manager' }), employe = emp({ role: 'caissier', role_reel: 'caissier' });
  { const t = await duMenu(DJ, Promise.resolve(gerant), { role: 'gerant', est_createur: false, site_id: 'site-fictif' }, { campagnes: [] });
    ok(t.gestion === true && compte(t.lectures, 'employees') === 0, 'page qui publie sa fiche : zéro lecture de `employees` pour le menu et les deux alertes (avant : trois)');
    ok(compte(t.lectures, 'fdj_alertes') === 1 && compte(t.lectures, 'campagnes_nexus') === 1, 'les alertes FDJ et Achats sont toujours lues (même site, mêmes filtres)');
    ok(compte(t.lectures, 'campagne_achats_reglages') === 0, 'sans campagne à venir : les réglages d\'achat ne sont pas lus'); }
  { const t = await duMenu(DJ, Promise.resolve(manager), { role: 'manager', est_createur: false, site_id: 'site-fictif' }, { campagnes: [{ id: 'c1', date_debut: '2026-12-01', date_fin: '2026-12-31' }] });
    ok(compte(t.lectures, 'campagne_achats_reglages') === 1, 'avec une campagne à venir : les réglages sont lus (le délai en dépend)'); }
  { const t = await duMenu(DJ, undefined, { role: 'gerant', est_createur: false, site_id: 'site-fictif' }, { campagnes: [] });
    ok(t.gestion === true && compte(t.lectures, 'employees') === 1, 'page qui ne publie rien : une seule lecture de `employees` (la fiche est reprise par les deux alertes) au lieu de trois'); }
  { const t = await duMenu(DJ, Promise.resolve(emp({ consultation_externe: true, site_id: 'autre-site' })), { role: 'gerant', est_createur: true, site_id: 'site-fictif' }, { campagnes: [] });
    ok(compte(t.lectures, 'employees') >= 1 && t.gestion === true, 'le créateur qui consulte un autre site : la fiche propre est lue (le site de la page n\'est pas celui de la fiche)'); }
  { const w = monde(DJ, Promise.resolve(null), null, {}); const gestion = await vm.runInContext('nexusRoleGestion()', w.ctx); const t = { gestion, lectures: w.lectures };
    ok(t.gestion === false && compte(t.lectures, 'employees') === 0, 'connexion en cours de redirection (aucune fiche) : le menu n\'est pas de gestion et rien n\'est lu'); }
  { const t = await duMenu(DJ, Promise.resolve(employe), { role: 'caissier', est_createur: false, site_id: 'site-fictif' }, { campagnes: [] });
    ok(t.gestion === false && compte(t.lectures, 'campagnes_nexus') === 0, 'un employé n\'est jamais de gestion et ne déclenche aucune lecture d\'achats (droits inchangés)'); }
  { const t = await duMenu(DJ, Promise.reject(new Error('auth')), { role: 'gerant', est_createur: false, site_id: 'site-fictif' }, { campagnes: [] });
    ok(t.gestion === true && compte(t.lectures, 'employees') === 1, 'fiche de la page en erreur : repli sur la lecture directe d\'avant'); }
  ok(/const AUTH_COCKPIT = nexusRequireAuth\(\);\s*window\.NEXUS_EMPLOYE_PAGE = AUTH_COCKPIT;/.test(CKs.replace(/\s+\/\/[^\n]*/g, '')) || /window\.NEXUS_EMPLOYE_PAGE = AUTH_COCKPIT/.test(CK), 'le Cockpit publie la fiche lue par nexusRequireAuth (la même promesse, aucune lecture de plus)');

  // 4. mobile : cases d'attente, réserve et titre de synthèse à hauteur stable
  const grille = /\.urg-grille\{[^}]*grid-auto-rows:(\d+)px;/.exec(CK), grilleMoy = /@media \(min-width:700px\)\{ \.urg-grille\{grid-auto-rows:(\d+)px;/.exec(CK);
  const caseM = /\.urg-attente\{min-height:(\d+)px;\}/.exec(CK), caseL = /@media \(min-width:700px\)\{ \.urg-attente\{min-height:(\d+)px;\} \}/.exec(CK);
  ok(grille && caseM && caseM[1] === grille[1], 'une case d\'attente a la hauteur exacte d\'une carte en 2 colonnes (' + (grille && grille[1]) + ' px)');
  ok(grilleMoy && caseL && caseL[1] === grilleMoy[1], 'une case d\'attente a la hauteur exacte d\'une carte dès 700 px (' + (grilleMoy && grilleMoy[1]) + ' px)');
  const aj = /let attente = [^\n]*\n[\s\S]*?const largeurEcran = [^\n]*\n\s*const colonnes = [^\n]*\n\s*if \(colonnes && nUrg \+ attente > 0\) attente = [^\n]*\n/.exec(CK);
  ok(!!aj, 'les places attendues sont complétées jusqu\'à la rangée entière');
  const plan = (largeur, repere, nUrg) => { const c = vm.createContext({ window: { innerWidth: largeur }, STOCK_EN_COURS: true, repere, nUrg }); vm.runInContext('let ' + aj[0].replace(/^\s*let /, '').replace(/\/\/[^\n]*/g, ''), c); return vm.runInContext('attente', c); };
  if (aj) {
    ok(plan(390, 5, 2) + 2 === 6 && plan(390, 5, 5) === 1 && plan(390, 4, 4) === 0 && plan(390, 4, 1) + 1 === 4, 'mobile (2 colonnes) : 5 attendues = 3 rangées de 2 (6 places) ; une urgence de plus remplit une place libre, sans ouvrir de rangée');
    ok(plan(800, 4, 1) + 1 === 6 && plan(800, 3, 3) === 0, 'à partir de 700 px (3 colonnes) : complété à la rangée de 3');
    ok(plan(1280, 5, 2) === 3 && plan(0, 5, 2) === 3 && plan(390, 0, 0) === 0, 'dès 1100 px la grille suit le nombre d\'urgences (aucun complément) ; largeur inconnue ou rien d\'attendu : rien d\'ajouté');
  }
  ok(/\.urgences-titre\{height:16px; line-height:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;/.test(CK), 'le titre des urgences reste sur une ligne de 16 px, même avec « stock en cours de lecture » à 390 px');
  const titre = /body:not\(\.nexus-desktop\) \.synthese-titre\{height:34px; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden;\}/.test(CK), ligne = /\.synthese-titre\{[^}]*line-height:(\d+)px;/.exec(CK);
  ok(titre && ligne && Number(ligne[1]) * 2 === 34, 'hors vue bureau le titre de la synthèse mesure 2 lignes fixes (2 × ' + (ligne && ligne[1]) + ' = 34 px) : « en cours, N pour l\'instant (stock en lecture) » et le total final occupent la même hauteur');
  ok(/body\.nexus-desktop \.synthese-titre, body\.nexus-desktop \.synthese-meta\{white-space:nowrap; overflow:hidden; text-overflow:ellipsis;\}/.test(CK), 'en vue bureau le titre reste sur une ligne (inchangé)');
  const tit = /<h2 class="synthese-titre" title="\$\{pt\.texte\}">\$\{pt\.texte\}<\/h2>/.test(CK);
  ok(tit, 'le texte entier reste disponible dans le titre (title) si la deuxième ligne est coupée');
  // garde-fous : rien d'autre ne bouge
  ok(/var T = \{ APPEAR: 300, MIN: 320, LONG: 5000 \};/.test(lire('nexus-skeleton.js', dir)), 'T.LONG (5000 ms) n\'est pas touché');
  ok(!/\.(insert|update|upsert|delete)\(/.test(DJ.slice(DJ.indexOf('async function nexusEmployeDeLaPage'), DJ.indexOf('async function nexusEmployeDeLaPage') + 2500)), 'aucune écriture dans le code ajouté');
}

(async () => {
  await epreuves(__dirname);
  const MUT = [
    ['classe bureau posée après le premier rendu (dans DOMContentLoaded)', 'NEXUS-Cockpit-v2.html', "<script>try{var d=document.documentElement;if(localStorage.getItem('nexus_vue_bureau')==='on'){", "<script>try{var d=document.documentElement;document.addEventListener('DOMContentLoaded',function(){});if(localStorage.getItem('nexus_vue_bureau')==='on'){"],
    ['script d\'en-tête supprimé : la classe naît avec nexus-desktop.js', 'NEXUS-Cockpit-v2.html', "localStorage.getItem('nexus_vue_bureau')==='on'", "false"],
    ['classe du corps posée trop tard', 'NEXUS-Cockpit-v2.html', "document.body.classList.add('nexus-desktop');})();</script>\n<div class=\"phone\">", "})();</script>\n<div class=\"phone\">"],
    ['place de la barre latérale fausse', 'NEXUS-Cockpit-v2.html', '::before{content:""; flex:0 0 230px;', '::before{content:""; flex:0 0 200px;'],
    ['requête doublon revenue (alerte FDJ relit la fiche)', 'nexus-desktop.js', "let employee = nexusEmployeMenu && nexusEmployeMenu.site_id ? nexusEmployeMenu : null;", "let employee = null;"],
    ['requête doublon revenue (alerte Achats relit la fiche)', 'nexus-desktop.js', "const employee = nexusEmployeMenu && nexusEmployeMenu.site_id && nexusEmployeMenu.role\n      ? nexusEmployeMenu\n      : (await", "const employee = (await"],
    ['requête doublon revenue (le menu ignore la fiche de la page)', 'nexus-desktop.js', "const dePage = await nexusEmployeDeLaPage();", "const dePage = undefined;"],
    ['réglages d\'achat lus sans campagne', 'nexus-desktop.js', "if (!(camps || []).length) return;\n", ""],
    ['case d\'attente plus courte que la carte', 'NEXUS-Cockpit-v2.html', '.urg-attente{min-height:168px;}', '.urg-attente{min-height:100px;}'],
    ['case d\'attente plus courte que la carte dès 700 px', 'NEXUS-Cockpit-v2.html', '@media (min-width:700px){ .urg-attente{min-height:136px;} }', '@media (min-width:700px){ .urg-attente{min-height:120px;} }'],
    ['places non complétées à la rangée', 'NEXUS-Cockpit-v2.html', 'if (colonnes && nUrg + attente > 0) attente = Math.ceil((nUrg + attente) / colonnes) * colonnes - nUrg;', ''],
    ['synthèse « en cours » de hauteur différente du final', 'NEXUS-Cockpit-v2.html', 'body:not(.nexus-desktop) .synthese-titre{height:34px;', 'body:not(.nexus-desktop) .synthese-titre{min-height:17px;'],
    ['titre des urgences sur deux lignes', 'NEXUS-Cockpit-v2.html', '.urgences-titre{height:16px; line-height:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;', '.urgences-titre{height:16px; line-height:16px;'],
    ['un #hex se glisse', 'NEXUS-Cockpit-v2.html', 'html.nexus-bureau-pre body.nexus-desktop .menu-btn{display:none !important;}', 'html.nexus-bureau-pre body.nexus-desktop .menu-btn{display:none !important; color:#ff0000;}'],
  ];
  let tue = 0;
  for (const m of MUT) {
    const src = lire(m[1]); if (!src.includes(m[2])) throw new Error('motif absent : ' + m[0]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4bqq-'));
    for (const f of ['NEXUS-Cockpit-v2.html', 'nexus-desktop.js', 'nexus-skeleton.js']) fs.writeFileSync(path.join(tmp, f), f === m[1] ? src.replace(m[2], m[3]) : lire(f));
    let rouge = false; const log = console.log, err = console.error; console.log = () => {}; console.error = () => {}; const code = process.exitCode;
    try { await epreuves(tmp); } catch (e) { rouge = true; } console.log = log; console.error = err; process.exitCode = code;
    fs.rmSync(tmp, { recursive: true, force: true });
    ok(rouge, 'mutant « ' + m[0] + ' » : détecté'); tue++;
  }
  console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
})().catch((e) => { console.error(e); process.exitCode = 1; });
